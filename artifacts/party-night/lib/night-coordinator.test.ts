import{expect,it,vi}from'vitest';
import{emptyNightBook,registerRoomNight}from'@party-night/engine';
import{RoomCore,type Seat}from'../../../apps/server/src/room-core';
import{endRecordedNight,requestLinkedNightEnd,type RoomNightApi}from'./night-coordinator';
function fixture(){
  const seats:Seat[]=Array.from({length:4},(_,i)=>({id:`p${i}`,name:`Fixture ${i}`,emoji:'🤖',color:'#777777',tokenHash:`private-fixture-${i}`,joinedAt:1,connected:true}));
  const host=seats[0]!,core=RoomCore.create('PART',host,1);
  for(const s of seats.slice(1))core.join(s,1);
  core.start(host,{gameId:'quiz',seconds:5,rounds:1},2,123);core.action(host,{type:'start'},3);
  seats.forEach((s,i)=>core.action(s,{type:'answer',value:i},4+i));
  core.action(host,{type:'next'},8);
  expect((core.snapshot(host).game as{phase:string}).phase).toBe('results');
  const first=core.snapshot(host),id=first.nightId!,round=(first.game as{roundId:string}).roundId;
  const book=registerRoomNight(emptyNightBook(),id,round,8,false,8);
  const room={code:'PART',active:false,kidsMode:false,nightId:id,token:host.tokenHash,seatId:host.id};
  const api:RoomNightApi={
    snapshot:async(code,token)=>{expect([code,token]).toEqual(['PART',host.tokenHash]);return core.snapshot(host);},
    // The connected add-on suite separately exercises the real worker endNight route.
    end:vi.fn(async()=>{core.data.nightEnded=true;}),
  };
  return{book,room,api,core,host,first,id,round};
}
it('coordinates room result → native End night → reopen same room → fresh game, without reviving its archive',async()=>{
  const f=fixture();expect(await requestLinkedNightEnd(f.book,f.room,f.api)).toBe(true);
  expect(f.api.end).toHaveBeenCalledOnce();
  let book=endRecordedNight(f.book,f.id,9);
  // A stale queued snapshot/reopen cannot revive the ended canonical ID.
  book=registerRoomNight(book,f.id,f.round,10,false,10);
  expect(book.activeNightId).toBeNull();expect(book.nights[0]!.endedAt).toBe(9);
  f.core.start(f.host,{gameId:'quiz',seconds:5,rounds:1},11,124);
  const next=f.core.snapshot(f.host),nextRound=(next.game as{roundId:string}).roundId;
  expect(next.nightId).not.toBe(f.id);expect(f.core.data.ledger).toHaveLength(1);
  book=registerRoomNight(book,next.nightId!,nextRound,11,false,11);
  expect(book.activeNightId).toBe(next.nightId);expect(book.roundNights[f.round]).toBe(f.id);
  expect(book.roundNights[nextRound]).toBe(next.nightId);
});
it('does not silently end only the local night if the room is offline or its seat cannot act as host',async()=>{
  const f=fixture(),before=JSON.stringify(f.book);
  expect(await requestLinkedNightEnd(f.book,{...f.room,nightId:null,token:undefined},f.api)).toBe(false);
  await expect(requestLinkedNightEnd(f.book,f.room,{...f.api,end:async()=>{throw Error('Offline');}})).rejects.toThrow('Offline');
  expect(JSON.stringify(f.book)).toBe(before);
  await expect(requestLinkedNightEnd(f.book,{...f.room,token:undefined},f.api)).rejects.toThrow('Open the room');
  await expect(requestLinkedNightEnd(f.book,f.room,{...f.api,snapshot:async()=>({...f.first,hostId:'another-host'})})).rejects.toThrow('Only the room host');
  expect(f.api.end).not.toHaveBeenCalled();
});
it('closes only the captured night and preserves a newer night received while its request was in flight',async()=>{
  const f=fixture();let book=f.book;
  await requestLinkedNightEnd(book,f.room,{...f.api,end:async()=>{book=registerRoomNight(book,'new-night','new-round',10,false,10);book={...book,activeNightId:'new-night'};}});
  book=endRecordedNight(book,f.id,11);
  expect(book.activeNightId).toBe('new-night');expect(book.roundNights['new-round']).toBe('new-night');
  expect(book.nights.find(n=>n.id===f.id)!.endedAt).toBe(11);
});
