import {describe,it,expect} from 'vitest';
import {jasoos} from './secret';
import {seededRng,type Player} from './types';
import type {PartyAction,PartyState} from './party';
const players:Player[]=Array.from({length:4},(_,i)=>({id:`p${i}`,name:`Player ${i}`,emoji:'●',color:'#123456'}));
function ready(){
  let s=jasoos.createState({roundId:'ballot',items:[{id:'place',text:'Railway station',answer:'Railway station',roles:['cook','visitor']}],seconds:30,rounds:1},players,seededRng(42));
  for(const p of players)s=jasoos.reduce(s,{type:'acknowledge',playerId:p.id},{actor:p.id,now:100});
  return s;
}
function propose(s:PartyState,target=s.secretId){
  const accuser=players.find(p=>p.id!==target)!;
  return jasoos.reduce(s,{type:'accuse',targetId:target},{actor:accuser.id,now:200});
}
const vote=(s:PartyState,id:string,value:number,actor=id)=>jasoos.reduce(s,{type:'vote',playerId:id,value},{actor,now:300});
describe('Jasoos group accusation ballots',()=>{
  it('does not finish on one accusation; requires all ballots and a strict majority',()=>{
    let s=propose(ready());expect(s.phase).toBe('vote');expect(jasoos.result(s)).toBeNull();
    for(const p of players.slice(0,3)){s=vote(s,p.id,1);expect(jasoos.result(s)).toBeNull();}
    s=vote(s,players[3]!.id,0);expect(s.phase).toBe('results');
    for(const p of players)expect(jasoos.result(s)?.[p.id]).toBe(p.id===s.secretId?0:10);
  });
  it('awards the spy when the majority convicts an innocent player',()=>{
    let s=ready();const innocent=players.find(p=>p.id!==s.secretId)!.id;s=propose(s,innocent);
    for(const p of players)s=vote(s,p.id,1);
    expect(jasoos.result(s)?.[s.secretId]).toBe(10);
  });
  it('resumes questions after a tie/rejection without resetting the deadline',()=>{
    let s=propose(ready());const deadline=s.deadline;
    for(const [i,p] of players.entries())s=vote(s,p.id,i<2?1:0);
    expect(s.phase).toBe('questions');expect(s.deadline).toBe(deadline);expect(s.nomineeId).toBeUndefined();
    expect(jasoos.result(s)).toBeNull();s=propose(s);expect(s.votes).toEqual({});
  });
  it('keeps ballots private from host/table and every other voter',()=>{
    let s=propose(ready());s=vote(s,'p0',1);
    for(const id of ['host','table','outsider','p1','p2','p3']){
      const v=jasoos.viewFor(s,id);expect(v.votes).toBeUndefined();expect(v.choice).toBeUndefined();
      expect(v.votesCast).toBe(1);expect(v.nomineeId).toBe(s.nomineeId);
    }
    expect(jasoos.viewFor(s,'p0').choice).toBe(1);
  });
  it('rejects impersonation, repeated ballots, invalid ballots and late actions without mutation',()=>{
    const initial=propose(ready()),s=vote(initial,'p0',1),before=JSON.stringify(s);
    const invalid:[PartyAction,string,number][]=[
      [{type:'vote',playerId:'p1',value:1},'p2',300],
      [{type:'vote',playerId:'p0',value:0},'p0',300],
      [{type:'vote',playerId:'outsider',value:1},'outsider',300],
      [{type:'vote',playerId:'p1',value:2},'p1',300],
      [{type:'vote',playerId:'p1',value:1},'p1',s.deadline!],
      [{type:'accuse',targetId:s.secretId},'p1',300],
    ];
    for(const [a,actor,now] of invalid)expect(()=>jasoos.reduce(s,a,{actor,now})).toThrow();
    expect(JSON.stringify(s)).toBe(before);
    expect(()=>vote(ready(),'p0',1)).toThrow();
  });
  it('validates ordered private handoffs in native pass mode',()=>{
    let s=propose(ready());expect(()=>vote(s,'p2',1,'host')).toThrow();
    for(const p of players)s=vote(s,p.id,1,'host');
    expect(s.phase).toBe('results');
  });
  for(const correct of [true,false])it(`allows the spy's ${correct?'correct':'incorrect'} anytime guess during a ballot`,()=>{
    let s=propose(ready());s=jasoos.reduce(s,{type:'guess',playerId:s.secretId,text:correct?'Railway station':'Beach'},{actor:s.secretId,now:350});
    expect(jasoos.result(s)?.[s.secretId]).toBe(correct?10:0);
  });
  it('keeps the original timeout active during a ballot',()=>{
    let s=propose(ready());s=jasoos.reduce(s,{type:'timeout'},{actor:'host',now:s.deadline!});
    expect(jasoos.result(s)?.[s.secretId]).toBe(10);
  });
});
