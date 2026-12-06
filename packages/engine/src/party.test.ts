import { describe,it,expect } from 'vitest';
import { getGame,partyGames } from './registry';
import { seededRng,type Player } from './types';
import type { PartyConfig,PartyState } from './party';
const players:Player[]=Array.from({length:8},(_,i)=>({id:`p${i}`,name:`Player ${i}`,emoji:'●',color:'#123456'}));
const config:PartyConfig={roundId:'test',seconds:30,rounds:2,items:Array.from({length:25},(_,i)=>({id:`x${i}`,text:`secret${i}`,answer:`answer${i}`,banned:['one','two','three','four','five'],roles:['cook','visitor'],options:['A','B','C','D'],correct:i%4,category:i%2?'truth':'dare'})),teams:Object.fromEntries(players.map((p,i)=>[p.id,i%2?'A':'B']))};
function setup(id:string,n?:number) {const g=getGame(id);return {g,s:g.createState(config,players.slice(0,n??Math.max(4,g.meta.minPlayers)),seededRng(19))};}
function ackAll(id:string,s:PartyState) {const g=getGame(id);while(s.phase==='handoff')s=g.reduce(s,{type:'acknowledge',playerId:s.players[s.turn]!.id},{actor:'host',now:100});return s;}
describe('all installed game contracts',()=>{
  for(const id of Object.keys(partyGames))it(`${id} is deterministic, guarded, immutable and unfinished initially`,()=>{
    const {g,s}=setup(id);expect(g.createState(config,players.slice(0,s.players.length),seededRng(19))).toEqual(s);
    expect(g.result(s)).toBeNull();
    const before=JSON.stringify(s);
    expect(()=>g.reduce(s,{type:'anything'},{actor:'outsider',now:0})).toThrow();
    expect(JSON.stringify(s)).toBe(before);
    expect(()=>g.createState(config,[],seededRng(1))).toThrow();
  });
});
describe('private role games',()=>{
  for(const id of ['jasoos','rmcs','wink'])it(`${id} keeps every secret from host and table during handoffs`,()=>{
    const {g,s}=setup(id);
    for(const who of ['host','table',s.players[1]!.id]) {
      const v=g.viewFor(s,who);expect(v.secret).toBeUndefined();expect(v.votes).toBeUndefined();
      expect(JSON.stringify(v)).not.toContain('"roles"');
    }
    expect(g.viewFor(s,s.players[0]!.id).secret).toBeDefined();
    expect(()=>g.reduce(s,{type:'acknowledge',playerId:s.players[1]!.id},{actor:'host',now:0})).toThrow();
  });
  it('Jasoos supports private spy guessing and late timeout only',()=>{
    const {g,s:original}=setup('jasoos');let s=ackAll('jasoos',original);
    expect(()=>g.reduce(s,{type:'timeout'},{actor:'host',now:101})).toThrow();
    expect(g.viewFor(s,'table').secret).toBeUndefined();
    expect(g.viewFor(s,s.secretId).secret?.text).toBeUndefined();
    s=g.reduce(s,{type:'guess',playerId:s.secretId,text:s.deck[0]!.answer},{actor:s.secretId,now:500});
    expect(g.result(s)?.[s.secretId]).toBe(10);
  });
  for(const correct of [true,false])it(`Raja Mantri scores a ${correct?'correct':'wrong'} guess exactly`,()=>{
    const {g,s:original}=setup('rmcs',4);let s=ackAll('rmcs',original);
    const roleId=(role:string)=>s.players.find(p=>s.roles[p.id]===role)!.id;
    const ids={raja:roleId('Raja'),mantri:roleId('Mantri'),chor:roleId('Chor'),sipahi:roleId('Sipahi')};
    s=g.reduce(s,{type:'accuse',targetId:correct?ids.chor:ids.sipahi},{actor:ids.mantri,now:0});
    expect(s.scores).toEqual({[ids.raja]:1000,[ids.mantri]:correct?800:0,[ids.chor]:correct?0:800,[ids.sipahi]:500});
    expect(g.result(s)).toBeNull();
    s=g.reduce(s,{type:'next'},{actor:'host',now:0});expect(s.round).toBe(2);expect(s.phase).toBe('handoff');
  });
  it('Wink Murder cannot mark another guest out and supports accusation victory',()=>{
    const {g,s:original}=setup('wink');let s=ackAll('wink',original);const innocent=s.players.find(p=>p.id!==s.secretId)!;
    expect(()=>g.reduce(s,{type:'out',playerId:innocent.id},{actor:s.secretId,now:0})).toThrow();
    s=g.reduce(s,{type:'accuse',playerId:innocent.id,targetId:s.secretId},{actor:innocent.id,now:0});
    expect(g.result(s)?.[innocent.id]).toBe(10);
  });
});
describe('distinct timed rules',()=>{
  it('requires five banned words and two teams',()=>{
    const g=getGame('matbolna');
    expect(()=>g.createState({...config,items:[{id:'bad',text:'bad'}]},players,seededRng(0))).toThrow();
    expect(()=>getGame('charades').createState({...config,teams:{}},players,seededRng(0))).toThrow();
  });
  it('keeps actor cards private and awards the whole team',()=>{
    const {g,s:original}=setup('charades');const s=g.reduce(original,{type:'start'},{actor:'host',now:0});
    expect(g.viewFor(s,'host').secret).toBeUndefined();expect(g.viewFor(s,'table').prompt).toBeUndefined();
    expect(g.viewFor(s,s.players[0]!.id).secret?.text).toBeTruthy();
    const next=g.reduce(s,{type:'correct'},{actor:'host',now:100});
    expect(next.scores.p0).toBe(1);expect(next.scores.p2).toBe(1);expect(next.scores.p1).toBe(0);expect(s.scores.p0).toBe(0);
    expect(()=>g.reduce(s,{type:'correct'},{actor:'host',now:30000})).toThrow();
  });
  it('enforces an opposing buzzer',()=>{
    const {g,s:initial}=setup('matbolna');const s=g.reduce(initial,{type:'start'},{actor:'host',now:0});
    expect(()=>g.reduce(s,{type:'buzz'},{actor:'p2',now:20})).toThrow();
    expect(g.reduce(s,{type:'buzz'},{actor:'p1',now:20}).scores.p0).toBe(-1);
  });
  it('hides a seeded fuse, rotates holder, and loses a life',()=>{
    const {g,s:initial}=setup('dhamaka');let s=g.reduce(initial,{type:'start'},{actor:'host',now:0});
    expect(g.viewFor(s,'host').deadline).toBeNull();expect(JSON.stringify(g.viewFor(s,'p0'))).not.toContain('fuses');
    s=g.reduce(s,{type:'pass'},{actor:'host',now:1});const holder=s.players[s.turn]!.id;
    const next=g.reduce(s,{type:'timeout'},{actor:'host',now:s.deadline!});
    expect(next.lives[holder]).toBe(2);expect(next.index).toBe(1);
  });
});
describe('social games',()=>{
  it('Truth or Dare respects choice and actual player turn',()=>{
    const {g,s}=setup('tod');const id=s.players[0]!.id;
    expect(()=>g.reduce(s,{type:'choose',text:'truth'},{actor:s.players[1]!.id,now:0})).toThrow();
    const next=g.reduce(s,{type:'choose',text:'dare'},{actor:id,now:0});expect(next.deck[next.index]?.category).toBe('dare');
    expect(g.viewFor(next,'table').prompt).toBeTruthy();
  });
  it('Never Have I Ever shows who tapped and rejects repeat taps',()=>{
    const {g,s:original}=setup('nhie');let s=g.reduce(original,{type:'start'},{actor:'host',now:0});
    s=g.reduce(s,{type:'have',playerId:'p0'},{actor:'p0',now:0});
    expect(g.viewFor(s,'table').votes?.p0).toBe('have');
    expect(()=>g.reduce(s,{type:'have',playerId:'p0'},{actor:'p0',now:0})).toThrow();
  });
});
