import {it,expect} from 'vitest';
import {getGame,seededRng,type Player} from '@party-night/engine';
import {RoomHost,InMemoryRoomTransport,newestSnapshot} from './index';
it('does not replace a new game frame with a delayed lobby response',()=>{
  const live:{revision:number;game:string|null}={revision:7,game:'ready'},lobby:{revision:number;game:string|null}={revision:6,game:null};expect(newestSnapshot(live,lobby)).toBe(live);expect(newestSnapshot(lobby,live)).toBe(live);
});
it('in-memory host isolates seats/table and rejects impersonation and guest controls',()=>{
  const players:Player[]=Array.from({length:4},(_,i)=>({id:`p${i}`,name:`Player${i}`,emoji:'🎉',color:'blue'})),credentials=Object.fromEntries(players.map(p=>[p.id,`private-seat-token-${p.id}`]));
  const host=new RoomHost(getGame('nakli'),{roundId:'r',items:[{id:'a',text:'PRIVATE WORD',category:'thing'}],seconds:10,rounds:1},players,seededRng(2),'p0',credentials,()=>1);
  let frame:unknown;const t=new InMemoryRoomTransport(host,credentials.p1!);t.connect({message:f=>frame=f});expect(frame).toBeTruthy();
  t.send({type:'projection',table:true});expect(JSON.stringify(frame)).not.toContain('PRIVATE WORD');
  expect(t.send({type:'action',action:{type:'ack',playerId:'p0'}})).toBe(false);
  expect(()=>host.act(credentials.p1!,{type:'timeout'})).toThrow();
  expect(()=>host.view('invalid')).toThrow();t.disconnect();
});
