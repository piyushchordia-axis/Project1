import {neon} from '@neondatabase/serverless';
import type {CustomPack,SavedGroup} from '@party-night/engine';
import {groupStats} from '@party-night/engine';
/** Production adapter: only the separate external Neon connection is accepted. */
export class NeonFeatureRepository{
  private sql:ReturnType<typeof neon>;
  constructor(url:string){this.sql=neon(url);}
  async read(uid:string):Promise<{groups:SavedGroup[];packs:CustomPack[]}>{
    const [g,p]=await Promise.all([this.sql`SELECT data FROM groups WHERE user_id=${uid}`,this.sql`SELECT data FROM custom_packs WHERE user_id=${uid}`]);
    return{groups:(g as {data:SavedGroup}[]).map(r=>r.data),packs:(p as {data:CustomPack}[]).map(r=>r.data)};
  }
  async group(uid:string,g:SavedGroup){
    const id=`${uid}:${g.id}`,stats=groupStats(g);
    await this.sql.transaction([
      this.sql`INSERT INTO users(id) VALUES(${uid}) ON CONFLICT DO NOTHING`,
      this.sql`INSERT INTO groups(id,user_id,data) VALUES(${id},${uid},${JSON.stringify(g)}::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE groups.user_id=${uid}`,
      this.sql`DELETE FROM group_members WHERE group_id=${id} AND user_id=${uid}`,
      ...g.players.map(p=>this.sql`INSERT INTO group_members(id,group_id,user_id,data) VALUES(${id+':'+p.id},${id},${uid},${JSON.stringify(p)}::jsonb)`),
      this.sql`INSERT INTO group_stats(id,group_id,user_id,data) VALUES(${id},${id},${uid},${JSON.stringify(stats)}::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE group_stats.user_id=${uid}`,
    ]);
  }
  async pack(uid:string,p:CustomPack){const id=`${uid}:${p.id}`;await this.sql.transaction([this.sql`INSERT INTO users(id) VALUES(${uid}) ON CONFLICT DO NOTHING`,this.sql`INSERT INTO custom_packs(id,user_id,data) VALUES(${id},${uid},${JSON.stringify(p)}::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE custom_packs.user_id=${uid}`]);}
  async remove(uid:string,id:string,kind:'group'|'pack'){
    if(kind==='group')await this.sql`DELETE FROM groups WHERE id=${uid+':'+id} AND user_id=${uid}`;
    else await this.sql`DELETE FROM custom_packs WHERE id=${uid+':'+id} AND user_id=${uid}`;
  }
  async removePrivate(uid:string,kind:'santa'|'report'|'share',id:string){
    if(kind==='santa')await this.sql`DELETE FROM santa_draws WHERE id=${id} AND user_id=${uid}`;
    else if(kind==='report')await this.sql`DELETE FROM pack_reports WHERE id=${id} AND user_id=${uid}`;
    else await this.sql`DELETE FROM shared_packs WHERE id=${id} AND user_id=${uid}`;
  }
  async mirror(uid:string,kind:'shared_packs'|'pack_reports'|'ai_generations'|'santa_draws',id:string,data:unknown){
    const insertUser=this.sql`INSERT INTO users(id) VALUES(${uid}) ON CONFLICT DO NOTHING`;
    // Identifiers are fixed code paths, never interpolated user input.
    const value=JSON.stringify(data);
    const q=kind==='shared_packs'?this.sql`INSERT INTO shared_packs(id,user_id,data) VALUES(${id},${uid},${value}::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE shared_packs.user_id=${uid}`:
      kind==='pack_reports'?this.sql`INSERT INTO pack_reports(id,user_id,data) VALUES(${id},${uid},${value}::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE pack_reports.user_id=${uid}`:
      kind==='ai_generations'?this.sql`INSERT INTO ai_generations(id,user_id,data) VALUES(${id},${uid},${value}::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE ai_generations.user_id=${uid}`:
      this.sql`INSERT INTO santa_draws(id,user_id,data) VALUES(${id},${uid},${value}::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE santa_draws.user_id=${uid}`;
    await this.sql.transaction([insertUser,q]);
  }
}
