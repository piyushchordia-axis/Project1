import {describe,it,expect} from 'vitest';
import {getGamePack,RemotePackCache} from './index';
describe('Validated offline content updates',()=>{
  const storage=()=>{
    const map=new Map<string,string>();return {map,get:async(k:string)=>map.get(k)??null,set:async(k:string,v:string)=>{map.set(k,v);}};
  };
  it('stores an update and uses it when offline',async()=>{
    const store=storage(),pack={...getGamePack('charades','hi'),version:2};
    const updated=await new RemotePackCache(store,async()=>pack).load('charades','hi','family');
    expect(updated.source).toBe('remote');
    const offline=await new RemotePackCache(store,async()=>{throw new Error('offline');}).load('charades','hi','family');
    expect(offline.source).toBe('cache');expect(offline.pack.version).toBe(2);
  });
  it('rejects malformed, mismatched and downgraded updates without losing its cache',async()=>{
    const store=storage(),pack={...getGamePack('charades','en'),version:3};
    await new RemotePackCache(store,async()=>pack).load('charades','en','family');
    for(const invalid of [{...pack,items:[]},{...pack,lang:'hi'},{...pack,version:2}]){
      const result=await new RemotePackCache(store,async()=>invalid).load('charades','en','family');
      expect(result.source).toBe('cache');expect(result.pack.version).toBe(3);
    }
  });
  it('never treats a login as a premium entitlement',async()=>{
    const result=await new RemotePackCache(storage(),async()=>({...getGamePack('charades','en'),tier:'premium'})).load('charades','en','family');
    expect(result.source).toBe('bundled');expect(result.pack.tier).toBe('free');
  });
  it('leaves spicy empty without fetching anything',async()=>{
    let called=false;
    const result=await new RemotePackCache(storage(),async()=>{called=true;return {};}).load('tod','hi','spicy');
    expect(called).toBe(false);expect(result.pack.items).toHaveLength(0);
  });
});
