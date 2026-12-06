import {FeatureVault} from '../src/features';
import {PhoneAuthVault} from '../src/phone-auth';
import type {Env} from '../src/worker';
export function featureFixture(){
  const kv=new Map<string,string>(),vaults=new Map<string,FeatureVault>(),phones=new Map<string,PhoneAuthVault>(),stores=new Map<string,Map<string,unknown>>();
  const env={DEV_AUTH:'true',CONFIG:{
    get:async(key:string,type?:string)=>{const raw=kv.get(key);return raw===undefined?null:type==='json'?JSON.parse(raw):raw;},
    put:async(key:string,value:string)=>{kv.set(key,value);},
    delete:async(key:string)=>{kv.delete(key);},
    list:async({prefix}:{prefix:string})=>({keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}))}),
  },ROOMS:{getByName:(key:string)=>{
    if(!vaults.has(key)){const data=new Map<string,unknown>();stores.set(key,data);let queue=Promise.resolve();
      const storage={get:async(k:string)=>data.get(k),put:async(k:string,value:unknown)=>{data.set(k,JSON.parse(JSON.stringify(value)));},delete:async(k:string)=>data.delete(k),deleteAll:async()=>data.clear(),setAlarm:async()=>{},deleteAlarm:async()=>{},list:async({prefix=''}:{prefix?:string}={})=>new Map([...data].filter(([k])=>k.startsWith(prefix)))};
      const ctx={storage,blockConcurrencyWhile:<T>(fn:()=>Promise<T>)=>{const run=queue.then(fn);queue=run.then(()=>undefined,()=>undefined);return run;}};
      vaults.set(key,new FeatureVault(ctx as unknown as DurableObjectState,env as Env));
      phones.set(key,new PhoneAuthVault(ctx as unknown as DurableObjectState,env as Env));
    }return{fetch:(req:Request)=>new URL(req.url).hostname==='phone-auth'?phones.get(key)!.fetch(req):vaults.get(key)!.fetch(req)};
  }}} as unknown as Env;
  return{env,kv,vaults,stores};
}
