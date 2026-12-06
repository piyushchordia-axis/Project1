import{expect,it}from'vitest';
import type{PartyRoomSnapshot}from'@workspace/api-client-react';
import{tonightTotals,leaderboardPeople}from'./tonight';
it('merges only canonical identities after removal/rejoin and keeps unranked points without wins',()=>{
  const person={name:'Renamed',emoji:'',color:'',personId:'person'},old={...person,id:'old-seat'},next={...person,id:'new-seat'};
  const snapshot={nightId:'night',players:[next],ledger:[
    {roundId:'a',nightId:'night',players:[old],outcome:{version:1,basis:'individual',placements:[{playerId:old.id,points:10,win:true,rank:1}]}},
    {roundId:'b',nightId:'night',players:[next],outcome:{version:1,basis:'participation',placements:[{playerId:next.id,points:1,win:false}]}},
  ]}as unknown as PartyRoomSnapshot;
  expect(tonightTotals(snapshot).points).toEqual({person:11});expect(tonightTotals(snapshot).wins).toEqual({person:1});
  expect(leaderboardPeople(snapshot)).toHaveLength(1);expect(leaderboardPeople(snapshot)[0]!.name).toBe('Renamed');
});
