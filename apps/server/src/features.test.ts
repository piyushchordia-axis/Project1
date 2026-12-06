import {describe,it,expect} from 'vitest';
import {featureRoutes,featureCall} from './features';
import {featureFixture} from '../test/feature-fixture';
import {checkedGeneration} from './pack-generator';
const anon=`anon.${'a'.repeat(64)}`,other=`anon.${'b'.repeat(64)}`;
const pack=(id='pack')=>({id,name:'Our pack',gameId:'punchline',lang:'en',level:'family',version:1,tier:'free',items:[{id:'one',text:'A safe original prompt'}]});
function api(){const f=featureFixture();return{...f,request:(path:string,body?:unknown,token=anon)=>featureRoutes.request(path,{method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})},f.env).catch(e=>Response.json({error:String(e)},{status:400})),action:(action:string,payload:unknown={},token=anon)=>featureRoutes.request(`/features/${action}`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({payload})},f.env).catch(e=>Response.json({error:String(e)},{status:400}))};}
describe('feature capability vault',()=>{
  it('blocks late writes from resurrecting a deleted account library',async()=>{
    const a=api(),uid=crypto.randomUUID(),token=`dev.${uid}`;
    await a.action('savePack',{pack:pack()},token);
    expect((await featureCall(a.env,uid,'erase',{account:true})).ok).toBe(true);
    expect((await a.action('savePack',{pack:pack('late-write')},token)).status).toBe(400);
    expect((await a.action('sharePack',{id:'pack'},token)).status).toBe(400);
  });
  it('rejects unsafe generated drafts but accepts compatibility-normalized safe punctuation',()=>{
    expect(checkedGeneration({...pack(),name:'Safe … draft'}).name).toBe('Safe … draft');
    for(const text of ['Use a knife for a speed challenge','<script>alert(1)</script>','shit','आग लगा कर खेलें'])expect(()=>checkedGeneration({...pack(),items:[{id:'a',text}]})).toThrow();
  });
  it('enforces pack count and owned-library isolation',async()=>{
    const a=api();expect((await a.action('savePack',{pack:pack('a')})).status).toBe(200);expect((await a.action('savePack',{pack:pack('b')})).status).toBe(200);expect((await a.action('savePack',{pack:pack('c')})).status).toBe(400);
    expect((await (await a.request('/library',undefined,other)).json()).packs).toEqual([]);
    expect((await a.action('sharePack',{id:'a'},other)).status).toBe(400);
  });
  it('private sharing is plain data, reports hide links, account erasure revokes them',async()=>{
    const a=api();await a.action('savePack',{pack:pack()});const result=await(await a.action('sharePack',{id:'pack'})).json(),token=result.data.token;
    expect(token).toMatch(/^[a-f0-9]{64}\.[a-f0-9]{64}$/);expect((await(await a.request(`/shared-packs/${token}`)).json()).data.pack.name).toBe('Our pack');
    expect((await a.request(`/shared-packs/${token}/report`,{})).status).toBe(200);expect((await a.request(`/shared-packs/${token}`)).status).toBe(410);
    await featureCall(a.env,`anonymous:${await (await import('./features')).digest(anon)}`,'erase',{});
    expect((await a.request(`/shared-packs/${token}`)).status).toBe(404);
  });
  it('only configured owner can review hidden links',async()=>{
    const a=api(),user=`dev.${crypto.randomUUID()}`;await a.action('savePack',{pack:pack()});const {data:{token}}=await(await a.action('sharePack',{id:'pack'})).json();await a.request(`/shared-packs/${token}/report`,{});
    expect((await a.action('reviewPack',{token,decision:'approve'})).status).not.toBe(200);
    expect((await a.action('claimReviewOwner',{},user)).status).toBe(200);expect((await a.action('reviewPack',{token,decision:'approve'},user)).status).toBe(200);expect((await a.request(`/shared-packs/${token}`)).status).toBe(200);
  });
  it('Santa returns no assignment map and claim links last45days independent of rooms',async()=>{
    const a=api(),players=Array.from({length:4},(_,i)=>({id:`p${i}`,name:`Player${i}`,emoji:'🎉',color:'blue'}));
    const {data}=await(await a.action('createSanta',{players,exclusions:{p0:['p1'],p1:['p0']},wishHints:{p2:'A book'}})).json();
    expect(data.matches).toBeUndefined();expect(data.tokens).toBeUndefined();expect(data.expiresAt-Date.now()).toBeGreaterThan(44*86400000);
    const {data:{token}}=await(await a.action('claimSanta',{id:data.id,playerId:'p0'})).json();const view=await(await a.request(`/santa/${token}`)).json();
    expect(['Player2','Player3']).toContain(view.data.recipient);expect(view.data.matches).toBeUndefined();
    const repeated=await Promise.all([a.action('claimSanta',{id:data.id,playerId:'p0'}),a.action('claimSanta',{id:data.id,playerId:'p0'})]);
    for(const result of repeated){expect(result.status).toBe(200);expect((await result.json()).data.token).toBe(token);}
    expect((await a.action('claimSanta',{id:data.id,playerId:'p0'},other)).status).toBe(400);
    expect((await a.action('claimSanta',{id:data.id,playerId:'constructor'})).status).toBe(400);
    expect(JSON.stringify(await(await a.request('/library')).json())).not.toContain('claimKey');
    await a.action('revokeSanta',{id:data.id});expect((await a.request(`/santa/${token}`)).status).toBe(410);
  });
  it('does not turn per-participant room links into organizer-retrievable links',async()=>{
    const a=api(),players=Array.from({length:3},(_,i)=>({id:`p${i}`,name:`Player${i}`}));
    const uid=`anonymous:${await(await import('./features')).digest(anon)}`;
    const {data}=await(await featureCall(a.env,uid,'internalSanta',{players})).json();
    expect((await a.action('claimSanta',{id:data.id,playerId:'p0'})).status).toBe(400);
  });
  it('rejects internal and encoded feature actions before dispatch',async()=>{
    const a=api();await a.action('savePack',{pack:pack()});
    for(const action of ['erase','internalSanta','claim','release','admin-review','..%2ferase','..%2faction%2fgeneratePack']){
      expect((await a.action(action,{account:true})).status).toBe(400);
    }
    expect((await(await a.request('/library')).json()).packs).toHaveLength(1);
  });
  it('enforces authenticated premium generation and atomic monthly cap with idempotency',async()=>{
    const a=api(),uid=crypto.randomUUID(),token=`dev.${uid}`,input={description:'Our college gathering',gameId:'punchline',lang:'en',level:'family',requestId:'request-one'};
    expect((await a.action('generatePack',input)).status).toBe(400);
    await a.env.CONFIG.put(`dev-account:${uid}`,JSON.stringify({parties:[],premium:true,lastEventAt:0,events:[]}));await a.env.CONFIG.put('party-feature-settings',JSON.stringify({aiMonthlyCap:1}));
    const responses=await Promise.all([a.action('generatePack',input,token),a.action('generatePack',{...input,requestId:'request-two'},token)]);
    const errors=await Promise.all(responses.map(async r=>(await r.clone().json()).error??'ok'));
    expect(responses.map(r=>r.status).sort(),errors.join('; ')).toEqual([200,400]);const first=await responses[0]!.json();expect(first.data.mock).toBe(true);
    const retry=await(await a.action('generatePack',input,token)).json();expect(retry.data.pack.id).toBe(first.data.pack.id);
  });
});
