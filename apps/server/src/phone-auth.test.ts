import {afterEach,describe,expect,it,vi}from'vitest';
import {Hono}from'hono';
import {phoneRoutes,phoneProvider,PHONE_NOTICE_VERSION,phoneCall}from'./phone-auth';
import {accountRoutes}from'./account-routes';
import {authenticate}from'./auth';
import{featureCall,digest}from'./features';
import{featureFixture}from'../test/feature-fixture';
import type{Env}from'./worker';
function fixture(){
  const f=featureFixture(),app=new Hono<{Bindings:Env}>().route('/phone',phoneRoutes).route('/account',accountRoutes).onError((e,c)=>c.json({error:e.message},400));
  const request=(path:string,body:unknown,token?:string)=>app.request(path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)},f.env);
  const input={phone:'+919000000001',deviceId:'test-device-fixture-01',adult:true,privacy:true,marketing:false,noticeVersion:PHONE_NOTICE_VERSION};
  const login=async()=>{
    const s=await(await request('/phone/send',input)).json();
    return await(await request('/phone/verify',{sessionId:s.sessionId,deviceId:input.deviceId,code:'123456',name:'Fixture',emoji:'🤖'})).json();
  };
  return{...f,app,request,input,login};
}
afterEach(()=>vi.useRealTimers());
describe('optional private phone profiles',()=>{
  it('requires explicit independent consents and never activates mock for a configured provider',async()=>{
    const f=fixture();
    expect(phoneProvider({DEV_AUTH:'true',FIREBASE_PROJECT_ID:'configured'})).toBe('firebase');
    for(const patch of [{adult:false},{privacy:false},{marketing:undefined},{phone:'+12025550000'},{noticeVersion:'old'}])
      expect((await f.request('/phone/send',{...f.input,...patch})).status).toBe(400);
    f.env.FIREBASE_PROJECT_ID='configured';
    expect((await f.request('/phone/send',f.input)).status).toBe(400);
  });
  it('atomically enforces device and phone limits across simultaneous session restarts',async()=>{
    const f=fixture();
    const replies=await Promise.all(Array.from({length:12},()=>f.request('/phone/send',f.input)));
    expect(replies.filter(r=>r.ok)).toHaveLength(4);
    expect(replies.filter(r=>r.status===429)).toHaveLength(8);
    expect((await f.request('/phone/send',{...f.input,deviceId:'another-fixture-device'})).status).toBe(429);
  });
  it('caps each session at three resends and five verification attempts',async()=>{
    vi.useFakeTimers();vi.setSystemTime(100000);
    const f=fixture(),s=await(await f.request('/phone/send',f.input)).json();
    for(let i=0;i<3;i++){vi.setSystemTime(131000+i*31000);expect((await f.request('/phone/send',{...f.input,sessionId:s.sessionId})).ok).toBe(true);}
    vi.setSystemTime(300000);
    expect((await f.request('/phone/send',{...f.input,sessionId:s.sessionId})).status).toBe(400);
    const verify={sessionId:s.sessionId,deviceId:f.input.deviceId,code:'999999',name:'Fixture',emoji:''};
    for(let i=0;i<5;i++)expect((await f.request('/phone/verify',verify)).status).toBe(400);
    expect((await f.request('/phone/verify',{...verify,code:'123456'})).status).toBe(400);
  });
  it('records server-timestamped separate consents and transfers accounts with one-use verifier binding',async()=>{
    const f=fixture(),login=await f.login();
    expect(login.token).toMatch(/^phone\./);expect(login.provider).toBe('development');
    const store=f.stores.get(`features:${await digest(login.uid)}`)!;
    const values=JSON.stringify([...store.values()]);
    expect(values).not.toContain(f.input.phone);
    const records=store.get('consents') as {kind:string;value:boolean;recordedAt:number;noticeVersion:string}[];
    expect(records.map(r=>[r.kind,r.value])).toEqual([['adult',true],['privacy',true],['marketing',false]]);
    expect(records.every(r=>Math.abs(Date.now()-r.recordedAt)<5000&&r.noticeVersion===PHONE_NOTICE_VERSION)).toBe(true);
    const consents=await(await featureCall(f.env,login.uid,'profile/read')).json() as Record<string,unknown>;
    expect(consents).toHaveProperty('name','Fixture');expect(consents).not.toHaveProperty('consents');
    const verifier='a'.repeat(64),state='b'.repeat(64),challenge=await digest(verifier);
    const h=await(await f.request('/phone/handoff',{state,challenge},login.token)).json();
    expect((await f.request('/phone/exchange',{code:h.code,state,verifier:'c'.repeat(64)})).status).toBe(400);
    const good=await(await f.request('/phone/exchange',{code:h.code,state,verifier})).json();
    expect(good.uid).toBe(login.uid);
    expect((await f.request('/phone/exchange',{code:h.code,state,verifier})).status).toBe(400);
  });
  it('enforces the trusted peer send limit even if caller IP and device fields rotate',async()=>{
    const f=fixture();
    const requests=Array.from({length:14},(_,i)=>f.request('/phone/send',{...f.input,phone:`+91910000${String(i).padStart(4,'0')}`,deviceId:`fixture-device-number-${i}`,ip:`spoofed-${i}`}));
    const replies=await Promise.all(requests);
    expect(replies.filter(r=>r.ok)).toHaveLength(12);expect(replies.filter(r=>r.status===429)).toHaveLength(2);
  });
  it('erases mappings, consents and sessions and fences delayed profile and account writes',async()=>{
    const f=fixture(),login=await f.login();
    const r=await f.app.request('/account',{method:'DELETE',headers:{Authorization:`Bearer ${login.token}`}},f.env);
    expect(r.status).toBe(200);
    await expect(authenticate(login.token,f.env)).rejects.toThrow();
    expect((await featureCall(f.env,login.uid,'profile/sync',{personId:'p',name:'Fixture',emoji:'',rounds:[]})).ok).toBe(false);
    expect((await featureCall(f.env,login.uid,'account/save',{id:'late',name:'late',data:{}})).ok).toBe(false);
    expect(f.stores.get(`features:${await digest(login.uid)}`)?.size).toBe(1); // deletion fence only
    const again=await f.login();expect(again.uid).not.toBe(login.uid);
    expect((await phoneCall(f.env,'authenticate',{token:again.token})).ok).toBe(true);
  });
});
