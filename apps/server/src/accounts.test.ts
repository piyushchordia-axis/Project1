import {it,expect,describe} from 'vitest';
import {DevAccountRepository} from './accounts';
import {authenticate} from './auth';
const fakeKV=()=>{
  const map=new Map<string,string>();
  return {get:async(k:string)=>{const v=map.get(k);return v?JSON.parse(v):null;},put:async(k:string,v:string)=>{map.set(k,v);},delete:async(k:string)=>{map.delete(k);}} as unknown as KVNamespace;
};
describe('Development account boundary',()=>{
  it('isolates users and fully erases the mock account',async()=>{
    const repo=new DevAccountRepository(fakeKV());
    await repo.save('first',{id:'party',name:'Test party',data:{players:[]},createdAt:'2026-12-06'});
    expect((await repo.read('second')).parties).toHaveLength(0);
    expect((await repo.read('first')).parties).toHaveLength(1);
    await repo.delete('first');expect(await repo.read('first')).toEqual({parties:[],premium:false,lastEventAt:0,events:[]});
  });
  it('deduplicates purchase events and ignores stale grants after a revocation',async()=>{
    const repo=new DevAccountRepository(fakeKV());
    await repo.purchaseEvent('test',{id:'grant',at:100,type:'NON_RENEWING_PURCHASE',premium:true});
    await repo.purchaseEvent('test',{id:'refund',at:200,type:'CANCELLATION',premium:false});
    await repo.purchaseEvent('test',{id:'old',at:50,type:'NON_RENEWING_PURCHASE',premium:true});
    await repo.purchaseEvent('test',{id:'refund',at:999,type:'INITIAL_PURCHASE',premium:true});
    const data=await repo.read('test');expect(data.premium).toBe(false);expect(data.events).toHaveLength(3);
  });
  it('rejects development tokens when development mode is off',async()=>{
    const token=`dev.${crypto.randomUUID()}`;
    expect((await authenticate(token,{DEV_AUTH:'true'})).provider).toBe('development');
    await expect(authenticate(token,{DEV_AUTH:'false'})).rejects.toThrow();
  });
});
