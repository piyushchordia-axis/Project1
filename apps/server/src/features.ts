import {Hono} from 'hono';
import {validateCustomPack,validateGroup,santaAssignments,seededRng,check,CUSTOM_GAMES,maskFamilyText,TONIGHT_POINTS,type CustomPack,type SavedGroup,type Player} from '@party-night/engine';
import {authenticate} from './auth';
import {repository} from './account-routes';
import {NeonFeatureRepository} from './feature-repository';
import {NeonProfileRepository,profileView,type PrivateProfile,type ConsentRecord} from './profiles';
import {MockPackGenerator,RemotePackGenerator,checkedGeneration,type GenerationInput} from './pack-generator';
import type {Env} from './worker';
const hex=(bytes:Uint8Array)=>[...bytes].map(n=>n.toString(16).padStart(2,'0')).join('');
export const digest=async(s:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const secret=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const validToken=(s:string)=>/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(s);
export interface FeatureLimits{customPackFreeLimit:number;customPackMaxItems:number;customPackMaxBytes:number;aiMonthlyCap:number;features:Record<string,boolean>;kitPremium:Record<string,boolean>}
export async function featureLimits(env:Env):Promise<FeatureLimits>{
  const raw=await env.CONFIG.get<Partial<FeatureLimits>>('party-feature-settings','json')??{};
  const n=(x:unknown,fallback:number,max:number)=>Number.isInteger(x)&&Number(x)>=0&&Number(x)<=max?Number(x):fallback;
  return{customPackFreeLimit:n(raw.customPackFreeLimit,2,100),customPackMaxItems:n(raw.customPackMaxItems,100,500),customPackMaxBytes:n(raw.customPackMaxBytes,60000,200000),aiMonthlyCap:n(raw.aiMonthlyCap,10,1000),features:raw.features??{},kitPremium:{'wedding-necklace':false,...raw.kitPremium}};
}
async function identity(req:Request,env:Env){
  const token=req.headers.get('Authorization')?.replace(/^Bearer /,'')??'';
  if(/^anon\.[a-f0-9]{64}$/.test(token))return{uid:`anonymous:${await digest(token)}`,premium:false,anonymous:true};
  const user=await authenticate(token,env);return{uid:user.uid,premium:(await repository(env).read(user.uid)).premium,anonymous:false};
}
export async function featureCall(env:Env,uid:string,path:string,body?:unknown,premium=false,anonymous=false){
  const prefix=await digest(uid);
  return env.ROOMS.getByName(`features:${prefix}`).fetch(new Request(`https://features/_features/${path}`,{method:body===undefined?'GET':'POST',headers:{'X-Owner-Uid':uid,'X-Premium':String(premium),'X-Anonymous':String(anonymous),'Content-Type':'application/json'},...(body!==undefined?{body:JSON.stringify(body)}:{})}));
}
async function publicCall(env:Env,token:string,path:string,post=false){
  if(!validToken(token))return Response.json({error:'This private link is invalid'},{status:404});
  return env.ROOMS.getByName(`features:${token.split('.')[0]}`).fetch(new Request(`https://features/_features/public/${path}/${token}`,{method:post?'POST':'GET'}));
}
export async function privatePack(env:Env,token:string):Promise<CustomPack>{
  const response=await publicCall(env,token,'pack');check(response.ok,'Custom pack link is unavailable');const body=await response.json() as {data:{pack:unknown}};const limits=await featureLimits(env);return validateCustomPack(body.data.pack,limits.customPackMaxItems,limits.customPackMaxBytes);
}
export const featureRoutes=new Hono<{Bindings:Env}>();
const PUBLIC_FEATURE_ACTIONS=new Set(['saveGroup','deleteGroup','savePack','deletePack','sharePack','createSanta','claimSanta','revokeSanta','generatePack','claimReviewOwner','listReports','reviewPack']);
featureRoutes.get('/library',async c=>{const u=await identity(c.req.raw,c.env);return featureCall(c.env,u.uid,'library',undefined,u.premium,u.anonymous);});
featureRoutes.post('/features/:action',async c=>{
  const u=await identity(c.req.raw,c.env),action=c.req.param('action');
  if(!PUBLIC_FEATURE_ACTIONS.has(action))return c.json({error:'Unknown feature action'},400);
  const text=await c.req.text();if(text.length>550000)return c.json({error:'Request is too large'},413);
  const input=JSON.parse(text);if(!input.payload||typeof input.payload!=='object')throw Error('Payload is required');
  if(action==='claimReviewOwner'){
    check(c.env.DEV_AUTH==='true'&&!u.anonymous,'Owner setup is development-only');
    // One global, serialized owner claim, not a racy KV read-then-write.
    return featureCall(c.env,'review-owner','claim',{uid:u.uid});
  }
  if(action==='listReports'||action==='reviewPack'){
    check(!u.anonymous&&await c.env.CONFIG.get('party-owner-uid')===u.uid,'Only the configured owner can review packs');
    if(action==='listReports'){const list=await c.env.CONFIG.list({prefix:'pack-report:',limit:1000}),reports=await Promise.all(list.keys.map(k=>c.env.CONFIG.get(k.name,'json')));return c.json({data:{reports:reports.filter(Boolean)},mode:'owner-review'});}
    const token=String(input.payload.token);check(validToken(token),'Invalid private link');
    return c.env.ROOMS.getByName(`features:${token.split('.')[0]}`).fetch(new Request('https://features/_features/admin-review',{method:'POST',body:JSON.stringify(input.payload)}));
  }
  return featureCall(c.env,u.uid,`action/${action}`,input.payload,u.premium,u.anonymous);
});
featureRoutes.get('/shared-packs/:token',c=>publicCall(c.env,c.req.param('token'),'pack'));
featureRoutes.post('/shared-packs/:token/report',c=>publicCall(c.env,c.req.param('token'),'report',true));
featureRoutes.get('/santa/:token',c=>publicCall(c.env,c.req.param('token'),'santa'));
interface LibraryData{groups:SavedGroup[];packs:CustomPack[]}
interface Shared{pack:CustomPack;hidden:boolean;removed?:boolean;token:string}
interface SantaDraw{id:string;expiresAt:number;claimKey?:string;players:Pick<Player,'id'|'name'>[];claims:Record<string,string>;matches:Record<string,{recipient:string;hint:string}>}
export class FeatureVault{
  constructor(private ctx:DurableObjectState,private env:Env){}
  private async deleteDraw(uid:string,id:string){
    for(const [key,receipt]of await this.ctx.storage.list<{drawId:string}>({prefix:'receipt:'}))if(receipt.drawId===id)await this.ctx.storage.delete(key);
    if(this.env.NEON_DATABASE_URL)await new NeonFeatureRepository(this.env.NEON_DATABASE_URL).removePrivate(uid,'santa',id);
    await this.ctx.storage.delete(`santa:${id}`);
  }
  private async schedule(){
    const draws=[...((await this.ctx.storage.list<SantaDraw>({prefix:'santa:'})).values())];
    if(draws.length)await this.ctx.storage.setAlarm(Math.max(Date.now()+1000,Math.min(...draws.map(d=>d.expiresAt))));
    else await this.ctx.storage.deleteAlarm();
  }
  async alarm(){
    const uid=await this.ctx.storage.get<string>('owner');if(!uid)return;
    for(const d of (await this.ctx.storage.list<SantaDraw>({prefix:'santa:'})).values())if(d.expiresAt<=Date.now())await this.deleteDraw(uid,d.id);
    await this.schedule();
  }
  async fetch(req:Request){return this.ctx.blockConcurrencyWhile(async()=>{
    try{return await this.handle(req);}catch(e){return Response.json({error:e instanceof Error?e.message:'Feature request failed'},{status:400});}
  });}
  private async handle(req:Request):Promise<Response>{
    const path=new URL(req.url).pathname.replace('/_features/',''),owner=req.headers.get('X-Owner-Uid'),storage=this.ctx.storage;
    if(path==='claim'){
      check(this.env.DEV_AUTH==='true');const {uid}=await req.json() as {uid:string};let current=await storage.get<string>('review-owner');if(!current){current=uid;await storage.put('review-owner',uid);}check(current===uid,'A development owner is already configured');await this.env.CONFIG.put('party-owner-uid',uid);return Response.json({data:{reviewAllowed:true},mode:'development-mock'});
    }
    if(path==='release'){
      const {uid}=await req.json() as {uid:string};check(owner==='review-owner');
      if(await storage.get('review-owner')===uid){await storage.delete('review-owner');if(await this.env.CONFIG.get('party-owner-uid')===uid)await this.env.CONFIG.delete('party-owner-uid');}
      return Response.json({ok:true});
    }
    if(path==='erase'){
      const input=await req.json() as {account?:boolean};check(owner,'Owner required');
      const priorFence=await storage.get<{rooms?:string[]}>('erased');
      const rooms=input.account?[...new Set([...(await storage.get<string[]>('profileRooms')??[]),...(priorFence?.rooms??[])])]:[];
      if(input.account)await repository(this.env).delete(owner);
      for(const [key]of await storage.list({prefix:'shared:'}))await this.env.CONFIG.delete(`pack-report:${key.slice(7)}`);
      if(owner&&await this.env.CONFIG.get('party-owner-uid')===owner)await featureCall(this.env,'review-owner','release',{uid:owner});
      await storage.deleteAlarm();await storage.deleteAll();if(input.account)await storage.put('erased',{rooms});return Response.json({ok:true,rooms});
    }
    // Fresh provider verification may issue a deletion-only session after a failed provider erase.
    // It must never recreate data or consents behind the deletion fence.
    if(await storage.get('erased')){
      if(path==='profile/verify')return Response.json({deleted:true});
      throw Error('This account library was deleted');
    }
    let uid=await storage.get<string>('owner');
    if(owner){if(uid)check(uid===owner,'Owner mismatch');else{uid=owner;await storage.put('owner',owner);}}
    if(!uid)return Response.json({error:'Private link is unavailable'},{status:404});
    const sql=this.env.NEON_DATABASE_URL?new NeonFeatureRepository(this.env.NEON_DATABASE_URL):null;
    const mode=sql?'neon':'development-mock',prefix=await digest(uid);
    const response=(data:Record<string,unknown>)=>Response.json({data,mode},{headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
    if(path.startsWith('public/')){
      const [,kind,token]=path.split('/');check(validToken(token!),'Invalid token');const key=await digest(token!);
      if(kind==='santa'){const receipt=await storage.get<{drawId:string;playerId:string}>(`receipt:${key}`),draw=receipt?await storage.get<SantaDraw>(`santa:${receipt.drawId}`):null;if(!draw||draw.expiresAt<=Date.now())return Response.json({error:'This draw has expired or was revoked'},{status:410});return response({...draw.matches[receipt!.playerId]!,expiresAt:draw.expiresAt});}
      const shared=await storage.get<Shared>(`shared:${key}`);if(!shared||shared.removed)return Response.json({error:'This link is unavailable'},{status:404});
      if(kind==='report'){
        shared.hidden=true;await storage.put(`shared:${key}`,shared);const report={token,status:'pending',at:Date.now()};await this.env.CONFIG.put(`pack-report:${key}`,JSON.stringify(report));await sql?.mirror(uid,'pack_reports',key,report);return Response.json({ok:true});
      }
      if(shared.hidden)return Response.json({error:'This link is hidden pending owner review'},{status:410});
      return response({pack:shared.pack});
    }
    if(path==='admin-review'){
      const p=await req.json() as {token:string;decision:string},key=await digest(p.token),shared=await storage.get<Shared>(`shared:${key}`);check(shared,'Pack not found');
      if(p.decision==='preview')return response({pack:shared.pack});
      check(['approve','remove'].includes(p.decision));shared.hidden=p.decision!=='approve';shared.removed=p.decision==='remove';
      if(shared.removed){await storage.delete(`shared:${key}`);await sql?.removePrivate(uid,'share',key);}else{await storage.put(`shared:${key}`,shared);await sql?.mirror(uid,'shared_packs',key,shared);}
      await this.env.CONFIG.delete(`pack-report:${key}`);await sql?.removePrivate(uid,'report',key);return response({ok:true});
    }
    check(owner,'Authentication is required');
    if(path==='account/save'){
      const party=await req.json() as Parameters<ReturnType<typeof repository>['save']>[1];
      await repository(this.env).save(uid,party);
      return Response.json({ok:true});
    }
    if(path==='account/purchase'){
      const event=await req.json() as Parameters<ReturnType<typeof repository>['purchaseEvent']>[1];
      await repository(this.env).purchaseEvent(uid,event);
      return Response.json({ok:true});
    }
    if(path.startsWith('profile/')){
      const repo=this.env.NEON_DATABASE_URL?new NeonProfileRepository(this.env.NEON_DATABASE_URL):null;
      let profile=repo?await repo.read(uid):await storage.get<PrivateProfile>('profile');
      if(path==='profile/read')return Response.json(profileView(profile),{headers:{'Cache-Control':'no-store'}});
      const p=await req.json() as Record<string,any>;
      if(path==='profile/sync')check(profile,'Verify and save your profile before linking results');
      check(typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=30&&typeof p.emoji==='string'&&p.emoji.length<=32,'Invalid profile');
      profile={name:p.name.trim(),emoji:p.emoji,rounds:profile?.rounds??[]};
      let records:ConsentRecord[]=[];
      if(path==='profile/verify'){
        check(p.consents?.adult===true&&p.consents.privacy===true&&typeof p.consents.marketing==='boolean'&&typeof p.consents.noticeVersion==='string','Consent is required');
        records=(['adult','privacy','marketing'] as const).map(kind=>({kind,value:p.consents[kind],noticeVersion:p.consents.noticeVersion,recordedAt:Date.now()}));
      }else if(path==='profile/sync'){
        check(Array.isArray(p.rounds)&&p.rounds.length<=1000&&p.rounds.every((r:any)=>r&&typeof r.roundId==='string'&&r.roundId.length<=512&&typeof r.personId==='string'&&typeof r.gameId==='string'&&Object.values(TONIGHT_POINTS).includes(r.points)&&typeof r.win==='boolean'),'Invalid own results');
        const rounds=new Map(profile.rounds.map(r=>[r.roundId,r]));
        for(const r of p.rounds)if(!rounds.has(r.roundId))rounds.set(r.roundId,{roundId:r.roundId,nightId:r.nightId,gameId:r.gameId,points:r.points,win:r.win,personId:r.personId});
        profile.rounds=[...rounds.values()];
        if(typeof p.roomCode==='string'&&/^[A-Z0-9]{4,8}$/.test(p.roomCode)){
          const rooms=new Set(await storage.get<string[]>('profileRooms')??[]);rooms.add(p.roomCode);await storage.put('profileRooms',[...rooms]);
        }
      }else throw Error('Unknown profile operation');
      await repo?.save(uid,profile,records);
      if(!repo){await storage.put('profile',profile);const prior=await storage.get<ConsentRecord[]>('consents')??[];await storage.put('consents',[...prior,...records]);}
      return Response.json(profileView(profile),{headers:{'Cache-Control':'no-store'}});
    }
    const premium=req.headers.get('X-Premium')==='true',anonymous=req.headers.get('X-Anonymous')==='true',limits=await featureLimits(this.env);
    const library=sql?await sql.read(uid):await storage.get<LibraryData>('library')??{groups:[],packs:[]};
    if(path==='library'){
      const santa=await storage.list<SantaDraw>({prefix:'santa:'}),draws=[...santa.values()].filter(d=>d.expiresAt>Date.now()).map(({id,expiresAt,players})=>({id,expiresAt,players}));
      return Response.json({...library,draws,mode,premium,limits:{...limits,reviewAllowed:await this.env.CONFIG.get('party-owner-uid')===uid}},{headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
    }
    const raw=await req.text();check(raw.length<=550000,'Request is too large');const p=JSON.parse(raw) as Record<string,unknown>,action=path.replace('action/','');
    if(action==='saveGroup'){check(limits.features.groups!==false,'Groups are disabled');const g=validateGroup(p.group);check(library.groups.length<50||library.groups.some(x=>x.id===g.id),'Group limit reached');await sql?.group(uid,g);library.groups=[g,...library.groups.filter(x=>x.id!==g.id)];}
    else if(action==='deleteGroup'){const id=String(p.id);await sql?.remove(uid,id,'group');library.groups=library.groups.filter(g=>g.id!==id);}
    else if(action==='savePack'){
      check(limits.features.customPacks!==false,'Custom packs are disabled');const pack=validateCustomPack(p.pack,limits.customPackMaxItems,limits.customPackMaxBytes);
      check(premium||library.packs.some(x=>x.id===pack.id)||library.packs.length<limits.customPackFreeLimit,'Custom pack limit reached');
      await sql?.pack(uid,pack);library.packs=[pack,...library.packs.filter(x=>x.id!==pack.id)];
    }else if(action==='deletePack'){
      const id=String(p.id);await sql?.remove(uid,id,'pack');library.packs=library.packs.filter(x=>x.id!==id);
      for(const [key,s]of await storage.list<Shared>({prefix:'shared:'}))if(s.pack.id===id){await storage.delete(key);await this.env.CONFIG.delete(`pack-report:${key.slice(7)}`);await sql?.removePrivate(uid,'share',key.slice(7));await sql?.removePrivate(uid,'report',key.slice(7));}
    }else if(action==='sharePack'){
      check(limits.features.customPacks!==false,'Custom packs are disabled');check((await storage.list({prefix:'shared:'})).size<200,'Private link limit reached; delete unused packs first');const pack=library.packs.find(x=>x.id===p.id);check(pack,'Save the pack before sharing');const token=`${prefix}.${secret()}`,key=await digest(token),s={pack,token,hidden:false};await storage.put(`shared:${key}`,s);await sql?.mirror(uid,'shared_packs',key,s);return response({token,pack});
    }else if(action==='createSanta'||path==='internalSanta'){
      check((await storage.list({prefix:'santa:'})).size<100,'Draw limit reached');
      const players=p.players as Player[];check(Array.isArray(players)&&players.every(p=>p&&typeof p.id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(p.id)&&!['__proto__','constructor','prototype'].includes(p.id)&&typeof p.name==='string'&&p.name.length<=30),'Invalid players');
      const matches=santaAssignments(players,(p.exclusions??{}) as Record<string,string[]>,seededRng(crypto.getRandomValues(new Uint32Array(1))[0]!)),hints=(p.wishHints??{}) as Record<string,string>;
      check(Object.values(hints).every(h=>typeof h==='string'&&h.length<=200),'Keep wish hints under 200 characters');
      const id=secret(),draw:SantaDraw={id,claimKey:secret(),expiresAt:Date.now()+45*86400000,players:players.map(({id,name})=>({id,name})),claims:{},matches:Object.fromEntries(players.map(player=>[player.id,{recipient:players.find(x=>x.id===matches[player.id])!.name,hint:maskFamilyText(hints[matches[player.id]!]??'')}]))};
      const tokens:Record<string,string>={};
      if(path==='internalSanta')for(const player of players){const token=`${prefix}.${secret()}`;tokens[player.id]=token;draw.claims[player.id]='room';await storage.put(`receipt:${await digest(token)}`,{drawId:id,playerId:player.id});}
      await storage.put(`santa:${id}`,draw);await sql?.mirror(uid,'santa_draws',id,draw);await this.schedule();
      return response({id,expiresAt:draw.expiresAt,players:draw.players,...(path==='internalSanta'?{tokens,assignments:matches}:{})});
    }else if(action==='claimSanta'){
      const draw=await storage.get<SantaDraw>(`santa:${String(p.id)}`),pid=String(p.playerId);
      check(draw&&draw.expiresAt>Date.now()&&Object.hasOwn(draw.matches,pid),'Draw is unavailable');
      check(draw.claims[pid]!=='room','Use the participant’s private room link');
      // The authenticated owner can resend after cancellation, a lost response or
      // a device-storage failure. The derivation key never enters any projection.
      if(!draw.claimKey){draw.claimKey=secret();await storage.put(`santa:${draw.id}`,draw);await sql?.mirror(uid,'santa_draws',draw.id,draw);}
      const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(draw.claimKey),{name:'HMAC',hash:'SHA-256'},false,['sign']);
      const token=`${prefix}.${hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(pid))))}`;
      await storage.put(`receipt:${await digest(token)}`,{drawId:draw.id,playerId:pid});
      draw.claims[pid]='claimed';await storage.put(`santa:${draw.id}`,draw);return response({token});
    }else if(action==='revokeSanta'){await this.deleteDraw(uid,String(p.id));await this.schedule();return response({ok:true});}
    else if(action==='generatePack'){
      check(!anonymous&&premium,'Sign in with premium to create an AI-made pack');check(limits.features.aiPacks!==false,'AI-made packs are disabled');
      check(typeof p.description==='string'&&p.description.trim().length>0&&p.description.length<=200&&['family','friends'].includes(String(p.level)),'Use a short family/friends description');check(typeof p.requestId==='string'&&/^[\w-]{8,100}$/.test(p.requestId),'A request ID is required');
      check(CUSTOM_GAMES.includes(String(p.gameId))&&['en','hi','hinglish','mr','gu','ta','te','bn'].includes(String(p.lang)),'Unsupported game or language');
      const month=new Date().toISOString().slice(0,7),key=`generation:${month}:${p.requestId}`,prior=await storage.get<{hash:string;pack:CustomPack;mock:boolean}>(key),requestHash=await digest(JSON.stringify(p));if(prior){check(prior.hash===requestHash,'Request ID already used');return response({...prior,remaining:Math.max(0,limits.aiMonthlyCap-(await storage.list({prefix:`generation:${month}:`})).size)});}
      const used=(await storage.list({prefix:`generation:${month}:`})).size;check(used<limits.aiMonthlyCap,'Monthly AI pack limit reached');
      const attempts=(await storage.get<number[]>('generation-attempts')??[]).filter(t=>t>Date.now()-3600000);check(attempts.length<30,'Too many generation attempts; try again later');await storage.put('generation-attempts',[...attempts,Date.now()]);
      const generator=this.env.PACK_GENERATOR_API_KEY?new RemotePackGenerator(this.env.PACK_GENERATOR_API_KEY,this.env.PACK_GENERATOR_PROVIDER??'',this.env.PACK_GENERATOR_MODEL??'gpt-4.1-mini'):new MockPackGenerator();
      const input={description:p.description,gameId:String(p.gameId),lang:String(p.lang),level:p.level,id:crypto.randomUUID()} as GenerationInput;
      const pack=checkedGeneration(await generator.generate(input)),record={hash:requestHash,pack,mock:generator.mock};
      await sql?.mirror(uid,'ai_generations',`${prefix}:${month}:${p.requestId}`,{...record,at:Date.now()});await storage.put(key,record);
      return response({pack,mock:generator.mock,remaining:limits.aiMonthlyCap-used-1,message:generator.mock?'DEVELOPMENT MOCK: bundled starter draft; no model was called.':'Review and edit this generated draft before saving.'});
    }else throw Error('Unknown feature action');
    if(!sql)await storage.put('library',library);return response({ok:true,...library});
  }
}
