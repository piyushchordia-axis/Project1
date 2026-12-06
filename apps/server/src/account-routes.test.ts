import {describe,it,expect} from 'vitest';
import {Hono} from 'hono';
import {accountRoutes} from './account-routes';
import type {Env} from './worker';
import {featureFixture} from '../test/feature-fixture';
const fixture=()=>{
  const {env,kv:map}=featureFixture();
  const app=new Hono<{Bindings:Env}>().route('/account',accountRoutes).onError((e,c)=>c.json({error:e.message},400));
  const token=`dev.${crypto.randomUUID()}`;
  const request=(path:string,method='GET',body?:unknown,identity=token,bindings=env)=>app.request(`/account${path}`,{method,headers:{Authorization:`Bearer ${identity}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})},bindings);
  return {request,env,map,token};
};
describe('Development purchase and optional account API',()=>{
  it('restores a real mock record and never grants an unlock for free on restore',async()=>{
    const {request,map}=fixture();
    expect((await (await request('')).json()).premium).toBe(false);
    for(let i=0;i<2;i++){
      const r=await request('/development-purchase','POST',{productId:'premium_lifetime'});
      expect(r.status).toBe(200);expect((await r.json()).premium).toBe(true);
    }
    expect((await (await request('')).json()).premium).toBe(true);
    const record=JSON.parse([...map.values()][0]!);expect(record.events).toHaveLength(1);
    expect((await request('','DELETE')).status).toBe(200);
    expect((await (await request('')).json()).premium).toBe(false);
  });
  it('blocks mock purchases when development mode is disabled',async()=>{
    const {request,env}=fixture();
    expect((await request('/development-purchase','POST',{productId:'premium_lifetime'},undefined,{...env,DEV_AUTH:'false'})).status).toBe(403);
    expect((await request('/development-purchase','POST',{productId:'not-a-product'})).status).toBe(400);
  });
  it('keeps saved parties isolated between identities and deletes them',async()=>{
    const {request}=fixture(),party={id:'saved',name:'Test only',data:{players:[],rounds:[]}};
    expect((await request('/parties','POST',party)).status).toBe(200);
    expect((await (await request('')).json()).parties).toHaveLength(1);
    expect((await (await request('','GET',undefined,`dev.${crypto.randomUUID()}`)).json()).parties).toHaveLength(0);
    expect((await request('/parties/saved','DELETE')).status).toBe(200);
    expect((await (await request('')).json()).parties).toHaveLength(0);
  });
});
