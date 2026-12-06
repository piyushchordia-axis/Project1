import {Hono} from 'hono';
import {authenticate} from './auth';
import {DevAccountRepository,NeonAccountRepository,type AccountRepository} from './accounts';
import type {Env} from './worker';
import {featureCall} from './features';
import {phoneCall} from './phone-auth';
export function repository(env:Env):AccountRepository{
  if(env.NEON_DATABASE_URL)return new NeonAccountRepository(env.NEON_DATABASE_URL);
  if(env.DEV_AUTH==='true')return new DevAccountRepository(env.CONFIG);
  throw new Error('External Neon database is not configured');
}
export const accountRoutes=new Hono<{Bindings:Env}>();
accountRoutes.get('/',async c=>{
  const token=c.req.header('Authorization')?.replace(/^Bearer /,'')??'',user=await authenticate(token,c.env),repo=repository(c.env);
  const data=await repo.read(user.uid);
  return c.json({uid:user.uid,provider:user.provider,mode:repo.mode,premium:data.premium,parties:data.parties});
});
accountRoutes.post('/development-purchase',async c=>{
  // There is deliberately no live-store fallback and no price or payment processing.
  if(c.env.DEV_AUTH!=='true')return c.json({error:'Development purchases are disabled'},403);
  const user=await authenticate(c.req.header('Authorization')?.replace(/^Bearer /,'')??'',c.env);
  if(user.provider!=='development')return c.json({error:'Use a development identity for this mock'},403);
  const raw=await c.req.text();if(raw.length>1000)return c.json({error:'Request is too large'},413);
  if(JSON.parse(raw).productId!=='premium_lifetime')return c.json({error:'Unknown development product'},400);
  const repo=repository(c.env);
  const saved=await featureCall(c.env,user.uid,'account/purchase',{id:`development-lifetime:${user.uid}`,type:'DEVELOPMENT_SIMULATION',at:Date.now(),premium:true});
  if(!saved.ok)throw Error('This account was deleted');
  const data=await repo.read(user.uid);
  return c.json({uid:user.uid,provider:user.provider,mode:repo.mode,premium:data.premium,parties:data.parties});
});
accountRoutes.post('/parties',async c=>{
  const token=c.req.header('Authorization')?.replace(/^Bearer /,'')??'',user=await authenticate(token,c.env),repo=repository(c.env);
  const raw=await c.req.text();if(raw.length>200000)return c.json({error:'Party is too large'},413);
  const body=JSON.parse(raw);
  if(typeof body.id!=='string'||body.id.length>100||!body.id||typeof body.name!=='string'||!body.name.trim()||body.name.length>80||!body.data||typeof body.data!=='object')throw new Error('Invalid party');
  return featureCall(c.env,user.uid,'account/save',{id:body.id,name:body.name,data:body.data,createdAt:new Date().toISOString()});
});
accountRoutes.delete('/parties/:id',async c=>{
  const user=await authenticate(c.req.header('Authorization')?.replace(/^Bearer /,'')??'',c.env);
  await repository(c.env).removeParty(user.uid,c.req.param('id'));return c.json({ok:true});
});
accountRoutes.delete('/',async c=>{
  const token=c.req.header('Authorization')?.replace(/^Bearer /,'')??'',user=await authenticate(token,c.env);
  if(user.provider==='firebase'&&!c.env.FIREBASE_WEB_API_KEY)throw new Error('Firebase account deletion is not configured');
  // Serialize account erasure behind any already-running group/pack write.
  const erased=await featureCall(c.env,user.uid,'erase',{account:true});
  if(!erased.ok)throw Error('Could not erase saved groups, packs and private links; retry deletion');
  const {rooms=[]}=await erased.json() as {rooms?:string[]};
  // The account fence has been committed and released before contacting room objects.
  for(const code of rooms){
    const response=await c.env.ROOMS.getByName(code).fetch(new Request('https://room-internal/_unlink-profile',{method:'POST',body:JSON.stringify({uid:user.uid})}));
    if(!response.ok)throw Error('Saved data was erased but a room profile link could not be removed. Retry deletion.');
  }
  if(user.provider==='firebase'){
    const response=token.startsWith('phone.')?await phoneCall(c.env,'deleteIdentity',{token}):await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${c.env.FIREBASE_WEB_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
    if(!response.ok)throw new Error('Your saved data was erased, but identity deletion failed. Sign in again and retry deletion.');
  }
  if(token.startsWith('phone.')||user.provider==='firebase'){
    const identityErased=await phoneCall(c.env,'erase',{uid:user.uid});
    if(!identityErased.ok)throw Error('Saved data was erased but phone sessions could not be removed. Retry deletion.');
  }
  return c.json({ok:true});
});
/** Authenticated, idempotent and timestamp-ordered RevenueCat event handler. */
export const webhookRoutes=new Hono<{Bindings:Env}>();
webhookRoutes.post('/',async c=>{
  if(!c.env.REVENUECAT_WEBHOOK_SECRET)return c.json({error:'Webhook not configured'},503);
  const incoming=c.req.header('Authorization')??'',expected=`Bearer ${c.env.REVENUECAT_WEBHOOK_SECRET}`;
  const digest=async(s:string)=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const [a,b]=await Promise.all([digest(incoming),digest(expected)]);let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]!^b[i]!;
  if(diff!==0)return c.json({error:'Unauthorized'},401);
  const raw=await c.req.text();if(raw.length>20000)return c.json({error:'Event is too large'},413);
  const {event}=JSON.parse(raw);
  if(!event||typeof event.id!=='string'||typeof event.app_user_id!=='string'||!Number.isFinite(event.event_timestamp_ms))throw new Error('Invalid event');
  if(c.env.DEV_AUTH!=='true'&&event.environment!=='PRODUCTION')return c.json({ok:true});
  if(event.product_id!=='premium_lifetime'||!Array.isArray(event.entitlement_ids)||!event.entitlement_ids.includes('premium'))return c.json({ok:true});
  const grant=['NON_RENEWING_PURCHASE','INITIAL_PURCHASE'].includes(event.type),revoke=['CANCELLATION','EXPIRATION'].includes(event.type);
  if(!grant&&!revoke)return c.json({ok:true});
  return featureCall(c.env,event.app_user_id,'account/purchase',{id:event.id,type:event.type,at:event.event_timestamp_ms,premium:grant});
});
