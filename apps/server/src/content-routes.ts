import {Hono} from 'hono';
import {getGamePack,starterGameIds,validateGamePack,imposterPacks,validatePack,APP_LANGS,contentLangsFor,type GamePack,type Pack} from '@party-night/content';
import {authenticate} from './auth';
import {repository} from './account-routes';
import type {Env} from './worker';
export interface Manifest{version:number;source:'kv'|'bundled';packs:{id:string;gameId:string;lang:string;level?:'family'|'friends'|'spicy';tier:'free'|'premium';version:number}[];features:Record<string,unknown>}
export function validateManifest(raw:unknown):Manifest{
  if(!raw||typeof raw!=='object')throw new Error('Invalid manifest');
  const m=raw as Manifest;
  if(!Number.isInteger(m.version)||m.version<1||!Array.isArray(m.packs)||!m.features||typeof m.features!=='object')throw new Error('Invalid manifest');
  const ids=new Set<string>();
  for(const p of m.packs){if(!/^[a-z0-9-]{1,100}$/.test(p.id)||ids.has(p.id)||!p.gameId||!APP_LANGS.includes(p.lang as typeof APP_LANGS[number])||(p.level!==undefined&&!['family','friends','spicy'].includes(p.level))||!['free','premium'].includes(p.tier)||!Number.isInteger(p.version)||p.version<1)throw new Error('Invalid manifest pack');ids.add(p.id);}
  return {...m,source:'kv'};
}
export const contentRoutes=new Hono<{Bindings:Env}>();
contentRoutes.get('/manifest',async c=>{
  const remote=await c.env.CONFIG.get('party-manifest','json');
  if(remote)return c.json(validateManifest(remote));
  const packs:Manifest['packs']=starterGameIds.flatMap(gameId=>contentLangsFor(gameId).map(lang=>{
    const {id,tier,version,level}=getGamePack(gameId,lang);return {id,gameId,lang,tier,version,level};
  }));
  packs.push(...imposterPacks.filter(p=>p.level!=='spicy').map(({id,gameId,lang,tier,version,level})=>({id,gameId,lang,tier,version,level})));
  return c.json({version:1,source:'bundled',packs,features:{games:true,themes:['night-out','neon','noir','felt'],voices:['device-tts']}});
});
contentRoutes.get('/packs/:id',async c=>{
  const id=c.req.param('id');if(!/^[a-z0-9-]{1,100}$/.test(id))throw new Error('Invalid pack id');
  const object=await c.env.PACKS.get(`${id}.json`);
  let pack:GamePack|Pack;
  if(object){
    if(object.size>500000)throw new Error('Pack is too large');
    const raw=await object.json<{gameId?:string}>();pack=raw.gameId==='imposter'?validatePack(raw):validateGamePack(raw);
    if(pack.id!==id)throw new Error('Pack identity mismatch');
  }else{
    const bundled:(GamePack|Pack)[]=[...starterGameIds.flatMap(gameId=>(['en','hi','hinglish'] as const).flatMap(lang=>(['family','friends'] as const).map(level=>getGamePack(gameId,lang,level)))),...imposterPacks];
    const found=bundled.find(p=>p.id===id);
    if(!found)return c.json({error:'Pack not found'},404);pack=found;
  }
  if(pack.tier==='premium'){
    const user=await authenticate(c.req.header('Authorization')?.replace(/^Bearer /,'')??'',c.env);
    if(!(await repository(c.env).read(user.uid)).premium)return c.json({error:'Premium pack requires a lifetime unlock'},403);
  }
  c.header('Cache-Control',pack.tier==='free'?'public, max-age=300':'private, no-store');return c.json(pack);
});
