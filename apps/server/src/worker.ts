import { DurableObject } from 'cloudflare:workers';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { RoomCore,IDLE_MS,type RoomData,type Seat } from './room-core';
import {publicRoomRequest} from './room-forward';
import {accountRoutes,webhookRoutes,repository} from './account-routes';
import {authenticate} from './auth';
import {contentRoutes} from './content-routes';
import {validateManifest} from './content-routes';
import {validateGamePack,validatePack} from '@party-night/content';
import {FeatureVault,featureRoutes,featureCall,featureLimits,privatePack} from './features';
import {peerAddress,reserveAdmission,type AdmissionState} from './admission';
import {PhoneAuthVault,phoneRoutes,phoneCall} from './phone-auth';
export interface Env { ROOMS:DurableObjectNamespace<PartyRoom>;CONFIG:KVNamespace;PACKS:R2Bucket;DEV_AUTH:string;TRUST_CF_CONNECTING_IP?:string;PHONE_SMS_APPROVED?:string;FIREBASE_OTP_PROVIDER_CONTROLS?:string;FIREBASE_AUTH_DOMAIN?:string;ALLOWED_ORIGIN?:string;NEON_DATABASE_URL?:string;FIREBASE_PROJECT_ID?:string;FIREBASE_WEB_API_KEY?:string;REVENUECAT_WEBHOOK_SECRET?:string;PACK_GENERATOR_API_KEY?:string;PACK_GENERATOR_PROVIDER?:string;PACK_GENERATOR_MODEL?:string }
const app=new Hono<{Bindings:Env}>();
app.use('*',cors({origin:(origin,c)=>c.env.ALLOWED_ORIGIN===origin?origin:c.env.DEV_AUTH==='true'?origin:'',allowMethods:['GET','POST','DELETE','OPTIONS'],allowHeaders:['Content-Type','Authorization']}));
app.route('/api/rooms-api/account',accountRoutes);
app.route('/api/rooms-api/phone',phoneRoutes);
app.get('/api/rooms-api/profile',async c=>{
  const user=await authenticate(c.req.header('Authorization')?.replace(/^Bearer /,'')??'',c.env);
  return featureCall(c.env,user.uid,'profile/read');
});
app.post('/api/rooms-api/profile',async c=>{
  const user=await authenticate(c.req.header('Authorization')?.replace(/^Bearer /,'')??'',c.env);
  const raw=await c.req.text();if(raw.length>200000)return c.json({error:'Own results are too large'},413);
  const p=JSON.parse(raw);
  if(typeof p.personId!=='string'||!/^[\w-]{1,100}$/.test(p.personId)||!Array.isArray(p.rounds)||p.rounds.some((r:any)=>r?.personId!==p.personId))throw Error('Select your own party participant');
  return featureCall(c.env,user.uid,'profile/sync',p);
});
app.route('/api/rooms-api/revenuecat-webhook',webhookRoutes);
app.route('/api/rooms-api/content',contentRoutes);
app.route('/api/rooms-api',featureRoutes);
app.get('/api/rooms-api/health',c=>c.json({ok:true,runtime:'cloudflare',mode:c.env.DEV_AUTH==='true'?'development':'production'}));
app.post('/api/rooms-api/rooms',async c=>{
  const body=await c.req.text();
  if(body.length>16384)return c.json({error:'Request is too large'},413);
  if(!await admit(c.env,c.req.raw,'create'))return c.json({error:'Too many room requests. Try later.'},429);
  const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ';
  for(let attempt=0;attempt<8;attempt++){
    const random=crypto.getRandomValues(new Uint8Array(4)),code=[...random].map(n=>alphabet[n%alphabet.length]).join('');
    const response=await c.env.ROOMS.getByName(code).fetch(new Request('https://room/create',{method:'POST',body:JSON.stringify({...JSON.parse(body),code})}));
    if(response.status!==409)return response;
  }
  return c.json({error:'Please try creating a room again'},503);
});
app.all('/api/rooms-api/rooms/:code/*',async c=>{
  const code=c.req.param('code').toUpperCase();
  if(!/^[A-HJKMNP-Z]{4}$/.test(code))return c.json({error:'Room code must have four letters'},400);
  const request=publicRoomRequest(c.req.raw);
  if(!request)return c.json({error:'Room endpoint not found'},404);
  if(new URL(request.url).pathname==='/join'&&!await admit(c.env,c.req.raw,'join'))return c.json({error:'Too many join requests. Try later.'},429);
  return c.env.ROOMS.getByName(code).fetch(request);
});
app.onError((err,c)=>c.json({error:err.message},400));
export default app;
async function hash(token:string) {return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))].map(n=>n.toString(16).padStart(2,'0')).join('');}
async function admit(env:Env,request:Request,kind:string){
  const peer=await hash(peerAddress(request,env.TRUST_CF_CONNECTING_IP==='true'));
  const settings=await env.CONFIG.get<{joinRequestsPerTenMinutes?:number}>('party-room-settings','json');
  const limit=Math.min(200,Math.max(1,Math.floor(settings?.joinRequestsPerTenMinutes??40)));
  const response=await env.ROOMS.getByName(`admission:${peer}`).fetch(new Request('https://admission/_admission/reserve',{method:'POST',body:JSON.stringify({kind,limit})}));
  return response.ok;
}
function rosterInput(value:unknown){
  if(value===undefined)return[];
  if(!Array.isArray(value)||value.length>20)throw Error('Invalid party roster');
  const roster=value.map(p=>{
    if(!p||typeof p.id!=='string'||!/^[\w-]{1,100}$/.test(p.id)||['host','table','__proto__','constructor','prototype'].includes(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>30||typeof p.emoji!=='string'||p.emoji.length>32||typeof p.color!=='string'||p.color.length>50)throw Error('Invalid party person');
    return{id:p.id,name:p.name.trim(),emoji:p.emoji,color:p.color};
  });
  if(new Set(roster.map(p=>p.id)).size!==roster.length)throw Error('Duplicate party person');
  return roster;
}
async function makeSeat(input:Record<string,unknown>):Promise<{seat:Seat;token:string}>{
  const name=typeof input.name==='string'?input.name.trim():'';
  if(!name||name.length>30)throw new Error('Choose a name of 1–30 characters');
  const token=crypto.randomUUID()+crypto.randomUUID();
  return {token,seat:{id:crypto.randomUUID(),name,emoji:typeof input.emoji==='string'?Array.from(input.emoji).slice(0,8).join(''):'●',color:'#7C3AED',tokenHash:await hash(token),joinedAt:Date.now(),connected:false}};
}
export class PartyRoom extends DurableObject<Env>{
  core:RoomCore|null=null;
  features:FeatureVault;
  phoneAuth:PhoneAuthVault;
  private transientLease:ReturnType<typeof setTimeout>|null=null;
  constructor(ctx:DurableObjectState,env:Env){super(ctx,env);this.features=new FeatureVault(ctx,env);this.phoneAuth=new PhoneAuthVault(ctx,env);ctx.blockConcurrencyWhile(async()=>{const data=await ctx.storage.get<RoomData>('room');this.core=data?new RoomCore(data):null;});}
  async save(){
    if(!this.core)return;
    this.core.data.revision=(this.core.data.revision??0)+1;
    // Hibernation discards process memory. Keep an active chain in memory for a bounded
    // session; a forced restart still restores only its honest "lost" marker.
    const round=this.core.data.round,active=round?.kind==='party'&&round.state.gameId==='ulta'&&!round.state.expansion?.lost&&!['favourite','results'].includes(round.state.phase);
    if(active&&!this.transientLease)this.transientLease=setTimeout(()=>{
      this.transientLease=null;const r=this.core?.data.round;
      if(r?.kind==='party'&&r.state.gameId==='ulta'){
        r.state.expansion={kind:'ulta',lost:true};r.state.phase='lost';r.state.deadline=null;r.state.deck=[];r.state.config.items=[];
        this.ctx.waitUntil(this.save().then(()=>this.broadcast()));
      }
    },15*60*1000);
    if(!active&&this.transientLease){clearTimeout(this.transientLease);this.transientLease=null;}
    await this.ctx.storage.put('room',this.core.persistedData());
    const now=Date.now(),idle=this.core.data.updatedAt+IDLE_MS;
    const wakes=[this.core.deadline(),this.core.reconnectDeadline(),idle].filter((v):v is number=>v!==null&&v>now);
    await this.ctx.storage.setAlarm(wakes.length?Math.min(...wakes):idle);
  }
  broadcast(){
    if(!this.core)return;
    for(const socket of this.ctx.getWebSockets()){
      const attachment=socket.deserializeAttachment() as {seatId?:string;table?:boolean;tv?:boolean};
      if(attachment.tv){try{socket.send(JSON.stringify({type:'snapshot',projection:'table',data:this.core.publicSnapshot()}));}catch{}continue;}
      const seat=this.core.data.seats.find(p=>p.id===attachment.seatId);
      if(seat)try{socket.send(JSON.stringify({type:'snapshot',projection:attachment.table?'table':'private',data:this.core.snapshot(seat,attachment.table)}));}catch{/* Closed sockets are removed by runtime. */}
    }
  }
  async fetch(req:Request):Promise<Response>{
    const entry=new URL(req.url);
    if(entry.pathname.startsWith('/_phone/')){
      if(entry.hostname!=='phone-auth'||req.method!=='POST')return Response.json({error:'Not found'},{status:404});
      return this.phoneAuth.fetch(req);
    }
    if(entry.pathname.startsWith('/_admission/')){
      if(entry.hostname!=='admission'||entry.pathname!=='/_admission/reserve'||req.method!=='POST')return Response.json({error:'Not found'},{status:404});
      const {kind,limit}=await req.json() as {kind:string;limit:number};
      if(!['create','join'].includes(kind)||!Number.isInteger(limit)||limit<1||limit>200)return new Response(null,{status:400});
      return this.ctx.blockConcurrencyWhile(async()=>{
        const state=await this.ctx.storage.get<AdmissionState>('admission')??{windows:{}};
        if(!reserveAdmission(state,[kind],Date.now(),limit,600_000))return new Response(null,{status:429});
        await this.ctx.storage.put('admission',state);return Response.json({ok:true});
      });
    }
    if(entry.pathname.startsWith('/_features/')){
      if(entry.hostname!=='features')return Response.json({error:'Not found'},{status:404});
      return this.features.fetch(req);
    }
    if(entry.pathname==='/_unlink-profile'){
      if(entry.hostname!=='room-internal'||req.method!=='POST')return Response.json({error:'Not found'},{status:404});
      const {uid}=await req.json() as {uid:string};
      if(typeof uid!=='string'||!uid||uid.length>512)return new Response(null,{status:400});
      return this.ctx.blockConcurrencyWhile(async()=>{
        if(this.core){for(const seat of this.core.data.seats)if(seat.ownerUid===uid){delete seat.ownerUid;delete seat.profileSyncPending;}await this.save();this.broadcast();}
        return Response.json({ok:true});
      });
    }
    try{
      const url=new URL(req.url),now=Date.now();
      if(url.pathname==='/create'&&req.method==='POST'){
        if(this.core&&now-this.core.data.updatedAt<IDLE_MS)return Response.json({error:'Code already used'}, {status:409});
        const body=await req.json() as Record<string,unknown>,{seat,token}=await makeSeat(body);
        const roster=rosterInput(body.roster);
        const person=typeof body.personId==='string'?roster.find(p=>p.id===body.personId):undefined;
        if(body.personId&&!person)throw Error('Choose a party roster slot');
        seat.personId=person?.id??seat.id;
        if(person){seat.name=person.name;seat.emoji=person.emoji;seat.color=person.color;}
        this.core=RoomCore.create(String(body.code),seat,now);
        this.core.data.roster=roster.some(p=>p.id===seat.personId)?roster:[...roster,{id:seat.personId,name:seat.name,emoji:seat.emoji,color:seat.color}];
        if(this.core.data.roster.length>20)throw Error('Party roster is full');
        const limits=await this.env.CONFIG.get<{maxPlayers?:number}>('party-room-settings','json');
        this.core.data.maxPlayers=Math.max(2,Math.min(20,Math.floor(limits?.maxPlayers??20)));
        if(typeof body.nightId==='string'&&/^[\w-]{1,100}$/.test(body.nightId))this.core.data.nightId=body.nightId;
        this.core.data.kidsMode=body.kidsMode===true;
        await this.save();
        return Response.json({code:this.core.data.code,token,seatId:seat.id});
      }
      if(!this.core)return Response.json({error:'Room not found'}, {status:404});
      this.core.assertActive(now);
      if(url.pathname==='/roster'&&req.method==='GET'){
        return Response.json({players:this.core.data.roster??[],occupied:this.core.data.seats.map(p=>p.personId??p.id),kidsMode:this.core.data.kidsMode??false,locked:this.core.data.locked??false,maxPlayers:this.core.data.maxPlayers??20},{headers:{'Cache-Control':'no-store'}});
      }
      if(url.pathname==='/tv-snapshot'&&req.method==='GET'){
        this.core.tick(now);await this.save();
        return Response.json(this.core.publicSnapshot(),{headers:{'Cache-Control':'no-store'}});
      }
      if(url.pathname==='/tv-socket'&&req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
        if(this.ctx.getWebSockets().filter(s=>(s.deserializeAttachment() as {tv?:boolean}).tv).length>=32)throw new Error('Too many TV screens are connected');
        const pair=new WebSocketPair(),client=pair[0],server=pair[1];
        this.ctx.acceptWebSocket(server);server.serializeAttachment({tv:true,table:true});
        this.core.tick(now);await this.save();
        server.send(JSON.stringify({type:'snapshot',projection:'table',data:this.core.publicSnapshot()}));
        return new Response(null,{status:101,webSocket:client});
      }
      if(url.pathname==='/join'&&req.method==='POST'){
        const text=await req.text();if(text.length>2048)throw new Error('Request is too large');
        const body=JSON.parse(text),{seat,token}=await makeSeat(body);
        await this.ctx.blockConcurrencyWhile(async()=>{
          if(body.personId){
            const person=this.core!.data.roster?.find(p=>p.id===body.personId);
            if(!person)throw Error('Choose a party roster slot');
            seat.personId=person.id;seat.name=person.name;seat.emoji=person.emoji;seat.color=person.color;
          }
          this.core!.join(seat,now);await this.save();
        });
        this.broadcast();
        return Response.json({code:this.core.data.code,token,seatId:seat.id});
      }
      const token=req.headers.get('Authorization')?.replace(/^Bearer /,'')??url.searchParams.get('token')??'';
      if(token.length>200||!token)throw new Error('A seat token is required');
      const seat=this.core.seat(await hash(token));
      if(url.pathname==='/premium'&&req.method==='POST'){
        if(seat.id!==this.core.data.hostId)throw new Error('Only the host can share an unlock');
        const raw=await req.text();if(raw.length>6000)throw new Error('Request is too large');
        const {accountToken}=JSON.parse(raw);if(typeof accountToken!=='string')throw new Error('Sign in to share premium');
        const user=await authenticate(accountToken,this.env),data=await repository(this.env).read(user.uid);
        this.core.data.premium=data.premium;this.core.data.premiumOwnerUid=user.uid;
        this.core.touch(now);await this.save();this.broadcast();return Response.json({ok:true});
      }
      if(url.pathname==='/socket'&&req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
        if(this.ctx.getWebSockets().filter(s=>(s.deserializeAttachment() as {seatId:string}).seatId===seat.id).length>=2)throw new Error('This seat is already open on two screens');
        const pair=new WebSocketPair(),client=pair[0],server=pair[1];
        this.ctx.acceptWebSocket(server);server.serializeAttachment({seatId:seat.id,table:url.searchParams.get('table')==='1'});
        this.core.setConnected(seat.id,true,now);this.core.touch(now);await this.save();this.broadcast();
        return new Response(null,{status:101,webSocket:client});
      }
      if(url.pathname==='/snapshot'||url.pathname==='/table-snapshot'){this.core.tick(now);await this.save();return Response.json(this.core.snapshot(seat,url.pathname==='/table-snapshot'||url.searchParams.get('table')==='1'));}
      if(req.method!=='POST')return Response.json({error:'Not found'},{status:404});
      const text=await req.text();if(text.length>65536)throw new Error('Request is too large');
      await this.dispatch(seat,JSON.parse(text),now);await this.save();this.broadcast();return Response.json({ok:true});
    }catch(err){return Response.json({error:err instanceof Error?err.message:'Room request failed'},{status:400});}
  }
  async dispatch(seat:Seat,message:{type:string;[key:string]:unknown},now:number){
    // A start may await pack/Santa storage. Do not publish an intermediate private
    // assignment or let a second action observe a half-committed round.
    const result=await this.ctx.blockConcurrencyWhile(async()=>{
      try{await this.dispatchLocked(seat,message,now);return{ok:true as const};}
      catch(error){return{ok:false as const,error};}
    });
    // Expected rejected player actions must not reset the object and its sockets.
    if(!result.ok)throw result.error;
  }
  private async dispatchLocked(seat:Seat,message:{type:string;[key:string]:unknown},now:number){
    const core=this.core!;core.assertActive(now);core.tick(now);
    const priorResults=core.data.ledger.length;
    if(message.type==='start'){
      if(seat.id!==core.data.hostId)throw new Error('Only the host can start a game');
      if(core.data.premiumOwnerUid)core.data.premium=(await repository(this.env).read(core.data.premiumOwnerUid)).premium;
      const input=message.config as Parameters<RoomCore['start']>[1];
      if(!input||typeof input.gameId!=='string')throw new Error('Choose a game');
      const featureConfig=await featureLimits(this.env);
      if(featureConfig.features[input.gameId]===false)throw Error('This feature is disabled');
      if(input.gameId==='mystery'&&(featureConfig.kitPremium['wedding-necklace']??true)&&!core.data.premium)throw Error('This kit needs premium');
      const raw=await this.env.CONFIG.get('party-manifest','json');let items;
      if(raw){
        const manifest=validateManifest(raw),flags=manifest.features.gameFlags as Record<string,boolean>|undefined;
        if(flags?.[input.gameId]===false)throw new Error('This game is temporarily disabled by the host configuration');
        const available=manifest.packs.filter(p=>p.gameId===input.gameId&&p.lang===(input.lang??'en')&&(p.level??'family')===(input.level??'family')&&(p.tier==='free'||core.data.premium)).sort((a,b)=>b.version-a.version||Number(b.tier==='premium')-Number(a.tier==='premium'));
        const selected=available[0];
        if(selected){
          const object=await this.env.PACKS.get(`${selected.id}.json`);
          if(object){
            if(object.size>500000)throw new Error('Pack is too large');
            const rawPack=await object.json();
            const pack=input.gameId==='imposter'?validatePack(rawPack):validateGamePack(rawPack);
            if(pack.id!==selected.id||pack.version!==selected.version||pack.gameId!==input.gameId||pack.lang!==(input.lang??'en')||pack.tier!==selected.tier||pack.level!==(input.level??'family'))throw new Error('Remote pack metadata does not match the manifest');
            items=pack.gameId==='imposter'?(pack as ReturnType<typeof validatePack>).items.map(i=>({id:i.id,text:i.word,answer:i.hint,category:i.category})):(pack as ReturnType<typeof validateGamePack>).items;
          }
        }
      }
      const customToken=(input as typeof input&{customPackToken?:string}).customPackToken;
      if(customToken){const pack=await privatePack(this.env,customToken);if(pack.gameId!==input.gameId||pack.lang!==(input.lang??'en')||pack.level!==(input.level??'family'))throw Error('Custom pack does not match this game/language/level');items=pack.items;}
      const previousRound=core.data.round;
      core.start(seat,input,now,crypto.getRandomValues(new Uint32Array(1))[0]!,items);
      if(input.gameId==='santa'&&core.data.round?.kind==='party'){
        try{
        const uid=core.data.premiumOwnerUid??`room:${core.data.code}:${core.data.createdAt}`;
        const response=await featureCall(this.env,uid,'internalSanta',{players:core.data.round.state.players,exclusions:input.exclusions,wishHints:input.wishHints});
        if(!response.ok)throw Error('Could not save private draw links; please try again');
        const result=await response.json() as {data:{tokens:Record<string,string>;assignments:Record<string,string>}};
        core.data.round.state.expansion!.tokens=result.data.tokens;
        core.data.round.state.expansion!.matches=result.data.assignments;
        }catch(error){core.data.round=previousRound;throw error;}
      }
    }
    else if(message.type==='action')core.action(seat,message.action as Parameters<RoomCore['action']>[1],now);
    else if(message.type==='buzz')core.buzz(seat,now);
    else if(message.type==='resetBuzzer')core.resetBuzzer(seat,now);
    else if(message.type==='handover')core.handover(seat,String(message.targetId),now);
    else if(message.type==='lock'){
      if(core.data.hostId!==seat.id||!core.data.round)throw Error('Only host can change joins after play starts');
      if(typeof message.locked!=='boolean')throw Error('Choose lock or unlock');
      core.data.locked=message.locked;core.touch(now);
    }
    else if(message.type==='endNight'){
      if(core.data.hostId!==seat.id)throw Error('Only host can end the night');
      if(core.data.round&&core.score()===null)throw Error('Finish or end the game before ending the night');
      if(core.data.round&&core.data.tournament?.currentRoundId===core.data.round.state.config.roundId&&!core.data.tournament.bracket.champion)throw Error('Finish or end the knockout before ending the night');
      core.data.nightEnded=true;core.touch(now);
    }
    else if(message.type==='linkProfile'){
      if(core.data.kidsMode)throw Error('Profile linking is hidden in Kids mode');
      if(core.data.round&&core.score()===null)throw Error('Save your profile after the game');
      if(core.data.round&&core.data.tournament?.currentRoundId===core.data.round.state.config.roundId&&!core.data.tournament.bracket.champion)throw Error('Save your profile after the knockout');
      const user=await authenticate(String(message.accountToken??''),this.env);
      const prior=seat.ownerUid;seat.ownerUid=user.uid;
      try{await this.syncProfiles(seat);}catch(e){seat.ownerUid=prior;throw e;}
    }
    else if(message.type==='removePlayer'){
      const targetId=String(message.targetId);core.removePlayer(seat,targetId,now);
      for(const socket of this.ctx.getWebSockets())if((socket.deserializeAttachment() as {seatId?:string}).seatId===targetId){
        socket.send(JSON.stringify({type:'removed'}));socket.close(1008,'Removed by host');
      }
    }
    else if(message.type==='end'){
      if(core.data.hostId!==seat.id)throw new Error('Only host can end the game');core.data.round=null;core.touch(now);
    }else throw new Error('Unknown room message');
    if(core.data.ledger.length!==priorResults)for(const player of core.data.seats)if(player.ownerUid){
      try{await this.syncProfiles(player);}catch{player.profileSyncPending=true;}
    }
  }
  private async syncProfiles(seat:Seat){
    if(!seat.ownerUid)return;
    const rounds=this.core!.data.ledger.filter(r=>(r.players??[]).some(p=>(p.personId??p.id)===(seat.personId??seat.id))).map(r=>{
      const own=r.players!.find(p=>(p.personId??p.id)===(seat.personId??seat.id))!;
      const place=r.outcome?.placements.find(p=>p.playerId===own.id);
      return{roundId:r.roundId,nightId:r.nightId,gameId:r.gameId,points:place?.points??1,win:place?.win??false,personId:seat.personId??seat.id};
    });
    for(let offset=0;offset<Math.max(1,rounds.length);offset+=200){
      const response=await featureCall(this.env,seat.ownerUid,'profile/sync',{roomCode:this.core!.data.code,name:seat.name,emoji:seat.emoji,rounds:rounds.slice(offset,offset+200)});
      if(!response.ok)throw Error('Your profile stats could not be synced. Try Save my profile after this game.');
    }
    seat.profileSyncPending=false;
  }
  async webSocketMessage(socket:WebSocket,message:string|ArrayBuffer){
    try{
      if(typeof message!=='string'||message.length>65536)throw new Error('Invalid message');
      const attachment=socket.deserializeAttachment() as {seatId?:string;tv?:boolean;table?:boolean;strokeWindow?:number;strokeCount?:number};
      if(attachment.tv)throw new Error('TV screens are read-only');
      const seat=this.core?.data.seats.find(p=>p.id===attachment.seatId);if(!seat)throw new Error('Seat not found');
      const input=JSON.parse(message);
      if(input.type==='projection'){
        this.core!.assertActive(Date.now());
        if(typeof input.table!=='boolean')throw new Error('Invalid projection');
        attachment.table=input.table;socket.serializeAttachment(attachment);
        socket.send(JSON.stringify({type:'snapshot',projection:input.table?'table':'private',data:this.core!.snapshot(seat,input.table)}));
        return;
      }
      if(input.type==='stroke'){
        this.core!.assertActive(Date.now());
        const second=Math.floor(Date.now()/1000);
        if(attachment.strokeWindow!==second){attachment.strokeWindow=second;attachment.strokeCount=0;}
        if((attachment.strokeCount??0)>=30)throw new Error('Drawing too quickly; try a slower stroke');
        attachment.strokeCount=(attachment.strokeCount??0)+1;socket.serializeAttachment(attachment);
        const r=this.core!.data.round;
        if(r?.kind!=='party'||r.state.gameId!=='draw'||r.state.phase!=='play'||r.state.players[r.state.turn%r.state.players.length]!.id!==seat.id)throw new Error('Only the current artist can draw');
        const pts=input.points;
        if(!Array.isArray(pts)||pts.length>100||pts.length<1||pts.some(p=>!Array.isArray(p)||p.length!==2||p.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)))throw new Error('Invalid stroke');
        // Transient relay only: never written to Durable Object storage or the game ledger.
        const payload=JSON.stringify({type:'stroke',points:pts,roundId:r.state.config.roundId});
        for(const other of this.ctx.getWebSockets())if(other!==socket)other.send(payload);
        return;
      }
      await this.dispatch(seat,input,Date.now());await this.save();this.broadcast();
    }catch(err){socket.send(JSON.stringify({type:'error',error:err instanceof Error?err.message:'Action failed'}));}
  }
  async webSocketClose(socket:WebSocket){
    // Hibernating sockets need an explicit close reply, including spectator sockets.
    try{socket.close(1000,'');}catch{/* A lost network connection may already be closed. */}
    const {seatId,tv}=socket.deserializeAttachment() as {seatId:string;tv?:boolean};if(!this.core||tv)return;
    const remains=this.ctx.getWebSockets().some(s=>s!==socket&&s.readyState===WebSocket.OPEN&&(s.deserializeAttachment() as {seatId:string}).seatId===seatId);
    // Keep host sponsorship through transient reconnects; the persisted alarm handles a genuine departure.
    this.core.setConnected(seatId,remains,Date.now());
    await this.save();this.broadcast();
  }
  async webSocketError(socket:WebSocket){await this.webSocketClose(socket);}
  async alarm(){
    if(!this.core){await this.features.alarm();return;}
    if(Date.now()-this.core.data.updatedAt>=IDLE_MS){
      for(const s of this.ctx.getWebSockets())s.close(1000,'Room expired');
      // Archive only the public roster/results, never private active-game roles, credentials or artwork.
      await this.ctx.storage.put(`archive:${this.core.data.createdAt}`,{nightId:this.core.data.nightId,ledger:this.core.data.ledger,roster:this.core.data.roster,rawMatches:this.core.data.matchHistory,endedAt:this.core.data.updatedAt+IDLE_MS});
      await this.ctx.storage.delete('room');await this.ctx.storage.deleteAlarm();this.core=null;return;
    }
    this.core.tick(Date.now());await this.save();this.broadcast();
  }
}
