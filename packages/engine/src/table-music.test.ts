import {describe,it,expect} from 'vitest';
import {getGame,seededRng,type PartyState} from './index';
import {sidePots} from './table';
const players=Array.from({length:6},(_,i)=>({id:`p${i}`,name:`Player ${i}`,emoji:'🙂',color:'#123456'}));
const items=Array.from({length:25},(_,i)=>({id:`f${i}`,text:`Original forfeit ${i}`}));
const create=(id:string,n=3)=>getGame(id).createState({roundId:id,items,seconds:5,rounds:2,buyIn:1000,boot:10},players.slice(0,n),seededRng(42));
const act=(s:PartyState,a:Parameters<ReturnType<typeof getGame>['reduce']>[1],now=100)=>getGame(s.gameId).reduce(s,a,{actor:'host',now});
describe('Point-only card trackers',()=>{
  it('makes main and side pots with eligible players',()=>{
    expect(sidePots({a:100,b:200,c:300},['b'])).toEqual([{amount:300,eligible:['a','c']},{amount:200,eligible:['c']},{amount:100,eligible:['c']}]);
  });
  it('conserves points when settling split pots and counts only net results',()=>{
    let s=act(create('poker'),{type:'start'});
    for(const p of s.players)s=act(s,{type:'contribute',playerId:p.id,value:101});
    s=act(s,{type:'settle',text:JSON.stringify([['p1','p0']])});
    expect(s.tracker!.stacks).toEqual({p0:1051,p1:1050,p2:899});
    expect(Object.values(s.tracker!.stacks).reduce((a,b)=>a+b,0)).toBe(3000);
    s=act(s,{type:'finish'});expect(getGame('poker').result(s)).toEqual({p0:51,p1:50,p2:-101});
  });
  it('rejects a fold which would make an unresolvable side pot',()=>{
    let s=act(create('poker'),{type:'start'});
    s=act(s,{type:'contribute',playerId:'p0',value:100});
    expect(()=>act(s,{type:'fold',playerId:'p0'})).toThrow();
  });
  it('requires double chaal after seen and cannot finish with a live pot',()=>{
    let s=act(create('teenpatti'),{type:'start'});
    expect(s.tracker!.committed.p0).toBe(10);
    s=act(s,{type:'seen',playerId:'p0'});
    expect(()=>act(s,{type:'contribute',playerId:'p0',value:10})).toThrow();
    expect(()=>act(s,{type:'finish'})).toThrow();
    expect(act(s,{type:'contribute',playerId:'p0',value:20}).tracker!.committed.p0).toBe(30);
  });
});
describe('Music and Mafia privacy',()=>{
  it.each(['parcel','freeze'])('%s has a deterministic hidden stop',id=>{
    let s=act(create(id),{type:'start'});
    expect(getGame(id).viewFor(s,'table').deadline).toBeNull();
    expect(()=>act(s,{type:'timeout'},s.deadline!-1)).toThrow();
    s=act(s,{type:'timeout'},s.deadline!);expect(s.phase).toBe('stopped');
  });
  it('keeps Mafia targets and roles out of public and unrelated views',()=>{
    const game=getGame('mafia');let s=create('mafia',6);
    for(const p of players)s=act(s,{type:'acknowledge',playerId:p.id});
    expect(s.phase).toBe('night');
    const mafia=players.find(p=>s.roles[p.id]==='mafia')!,target=players.find(p=>s.roles[p.id]!=='mafia')!;
    s=act(s,{type:'night',playerId:mafia.id,targetId:target.id});
    for(const viewer of ['host','table',target.id]){
      const view=game.viewFor(s,viewer);
      expect(view).not.toHaveProperty('night');expect(view).not.toHaveProperty('roles');
      if(viewer==='host'||viewer==='table')expect(view.secret).toBeUndefined();
    }
    expect(game.viewFor(s,mafia.id).secret?.role).toBe('mafia');
  });
});
