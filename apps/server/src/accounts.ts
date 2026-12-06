import {neon} from '@neondatabase/serverless';
import {drizzle} from 'drizzle-orm/neon-http';
import {eq,and} from 'drizzle-orm';
import * as tables from './schema';
export interface SavedParty {id:string;name:string;data:unknown;createdAt:string}
export interface AccountData {parties:SavedParty[];premium:boolean;lastEventAt:number;events:string[]}
export interface AccountRepository {
  readonly mode:'neon'|'development-mock';
  read(uid:string):Promise<AccountData>;
  save(uid:string,party:SavedParty):Promise<void>;
  removeParty(uid:string,id:string):Promise<void>;
  delete(uid:string):Promise<void>;
  purchaseEvent(uid:string,event:{id:string;type:string;at:number;premium:boolean}):Promise<void>;
}
/** A real KV-backed DEVELOPMENT mock, explicitly not Neon or a purchase receipt. */
export class DevAccountRepository implements AccountRepository{
  readonly mode='development-mock' as const;
  constructor(private kv:KVNamespace){}
  async read(uid:string):Promise<AccountData>{return await this.kv.get<AccountData>(`dev-account:${uid}`,'json')??{parties:[],premium:false,lastEventAt:0,events:[]};}
  async save(uid:string,party:SavedParty){const data=await this.read(uid);data.parties=[party,...data.parties.filter(p=>p.id!==party.id)].slice(0,50);await this.kv.put(`dev-account:${uid}`,JSON.stringify(data));}
  async removeParty(uid:string,id:string){const data=await this.read(uid);data.parties=data.parties.filter(p=>p.id!==id);await this.kv.put(`dev-account:${uid}`,JSON.stringify(data));}
  async delete(uid:string){await this.kv.delete(`dev-account:${uid}`);}
  async purchaseEvent(uid:string,event:{id:string;type:string;at:number;premium:boolean}){
    const data=await this.read(uid);if(data.events.includes(event.id))return;data.events.push(event.id);
    if(event.at>=data.lastEventAt){data.lastEventAt=event.at;data.premium=event.premium;}await this.kv.put(`dev-account:${uid}`,JSON.stringify(data));
  }
}
export class NeonAccountRepository implements AccountRepository{
  readonly mode='neon' as const;
  private db;
  private client:ReturnType<typeof neon>;
  constructor(connection:string){this.client=neon(connection);this.db=drizzle(this.client,{schema:tables});}
  async read(uid:string):Promise<AccountData>{
    const [parties,ent]=await Promise.all([this.db.select().from(tables.parties).where(eq(tables.parties.userId,uid)),this.db.select().from(tables.entitlements).where(eq(tables.entitlements.userId,uid))]);
    return {parties:parties.map(p=>({id:p.id,name:p.name,data:p.data,createdAt:p.createdAt.toISOString()})),premium:ent[0]?.premium??false,lastEventAt:ent[0]?.updatedAt.getTime()??0,events:[]};
  }
  async save(uid:string,party:SavedParty){
    // Owner-qualified upsert prevents stealing a saved party by guessing its id.
    await this.db.batch([
      this.db.insert(tables.users).values({id:uid}).onConflictDoNothing(),
      this.db.insert(tables.parties).values({id:party.id,userId:uid,name:party.name,data:party.data}).onConflictDoUpdate({target:tables.parties.id,set:{name:party.name,data:party.data},setWhere:eq(tables.parties.userId,uid)}),
    ]);
  }
  async removeParty(uid:string,id:string){await this.db.delete(tables.parties).where(and(eq(tables.parties.id,id),eq(tables.parties.userId,uid)));}
  async delete(uid:string){await this.db.delete(tables.users).where(eq(tables.users.id,uid));}
  async purchaseEvent(uid:string,event:{id:string;type:string;at:number;premium:boolean}){
    // Event insertion and entitlement update must be one database transaction.
    // A duplicate event is a no-op; older deliveries cannot revoke a newer grant.
    const at=new Date(event.at).toISOString();
    await this.client`
      WITH new_user AS (
        INSERT INTO users (id) VALUES (${uid}) ON CONFLICT DO NOTHING RETURNING id
      ), owner AS (
        SELECT id FROM new_user UNION SELECT id FROM users WHERE id=${uid}
      ), new_event AS (
        INSERT INTO purchase_events (id,user_id,type,occurred_at)
        SELECT ${event.id},id,${event.type},${at}::timestamptz FROM owner
        ON CONFLICT (id) DO NOTHING RETURNING user_id
      )
      INSERT INTO entitlements (user_id,premium,updated_at)
      SELECT user_id,${event.premium},${at}::timestamptz FROM new_event
      ON CONFLICT (user_id) DO UPDATE
      SET premium=EXCLUDED.premium,updated_at=EXCLUDED.updated_at
      WHERE entitlements.updated_at<=EXCLUDED.updated_at
    `;
  }
}
