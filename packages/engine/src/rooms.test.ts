import {it,expect} from 'vitest';
import {getGame} from './registry';
import {makeTicket} from './tambola';
import {seededRng,type Player} from './types';
import type {PartyConfig} from './party';
const players:Player[]=Array.from({length:8},(_,i)=>({id:`p${i}`,name:`Person ${i}`,emoji:'●',color:'#111111'}));
const config:PartyConfig={roundId:'r',rounds:1,seconds:30,items:[{id:'a',text:'mango',options:['A','B','C','D'],correct:2}]};
it('Tambola tickets meet every structural rule over a thousand seeds',()=>{
  for(let seed=0;seed<1000;seed++){
    const t=makeTicket(seededRng(seed)),nums=t.flat().filter((n):n is number=>n!==null);
    expect(t).toHaveLength(3);expect(nums).toHaveLength(15);expect(new Set(nums).size).toBe(15);
    for(const row of t){expect(row).toHaveLength(9);expect(row.filter(n=>n!==null)).toHaveLength(5);}
    for(let col=0;col<9;col++){
      const values=t.map(r=>r[col]).filter((n):n is number=>n!==null);expect(values.length).toBeGreaterThan(0);
      expect(values).toEqual([...values].sort((a,b)=>a-b));
      expect(values.every(n=>n>=(col===0?1:col*10)&&n<=(col===8?90:col*10+9))).toBe(true);
    }
  }
});
it('Tambola private tickets and server-validated claims',()=>{
  const g=getGame('tambola');let s=g.createState(config,players,seededRng(7));
  expect(g.viewFor(s,'host').ticket).toBeUndefined();expect(g.viewFor(s,'table').ticket).toBeUndefined();
  expect(g.viewFor(s,'p0').ticket).toBeDefined();expect(()=>g.reduce(s,{type:'claim',text:'fullhouse'},{actor:'p0',now:0})).toThrow();
  for(let i=0;i<90;i++)s=g.reduce(s,{type:'call'},{actor:'host',now:i});
  expect(new Set(s.called).size).toBe(90);
  for(const n of s.tickets!.p0!.flat().filter((n):n is number=>n!==null))s=g.reduce(s,{type:'mark',value:n},{actor:'p0',now:100});
  s=g.reduce(s,{type:'claim',text:'fullhouse'},{actor:'p0',now:101});expect(g.result(s)?.p0).toBe(50);
});
it('Mafia keeps night actions private and resolves doctor saves',()=>{
  const g=getGame('mafia');let s=g.createState(config,players,seededRng(33));
  while(s.phase==='handoff')s=g.reduce(s,{type:'acknowledge',playerId:s.players[s.turn]!.id},{actor:'host',now:0});
  expect(g.viewFor(s,'host').secret).toBeUndefined();expect(g.viewFor(s,'table').votes).toBeUndefined();
  const victim=s.players.find(p=>s.roles[p.id]==='villager')!;
  for(const p of s.players)s=g.reduce(s,{type:'night',playerId:p.id,targetId:victim.id},{actor:p.id,now:100});
  expect(s.phase).toBe('day');expect(s.out).not.toContain(victim.id);
  expect(JSON.stringify(g.viewFor(s,'table'))).not.toContain('"night"');
});
it('Quiz locks votes and hides score-based answer leaks until reveal',()=>{
  const g=getGame('quiz');let s=g.createState(config,players,seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});
  expect(g.viewFor(s,'host').choice).toBeUndefined();
  s=g.reduce(s,{type:'answer',value:2},{actor:'p0',now:100});
  s=g.reduce(s,{type:'answer',value:2},{actor:'p1',now:10000});expect(s.scores.p0).toBeGreaterThan(s.scores.p1!);
  expect(g.viewFor(s,'p2').scores).toEqual({});expect(g.viewFor(s,'p2').votes).toBeUndefined();
  expect(()=>g.reduce(s,{type:'answer',value:1},{actor:'p0',now:10001})).toThrow();
});
it('Most Likely To reveals a tally but never voter identities',()=>{
  const g=getGame('mlt');let s=g.createState(config,players,seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});
  s=g.reduce(s,{type:'vote',targetId:'p3'},{actor:'p0',now:1});expect(g.viewFor(s,'p1').tally).toBeUndefined();
  s=g.reduce(s,{type:'timeout'},{actor:'host',now:30000});expect(g.viewFor(s,'table').tally).toEqual({p3:1});expect(g.viewFor(s,'table').votes).toBeUndefined();
});
it('Two Truths & a Lie hides the lie and interim scoring',()=>{
  const g=getGame('ttal');let s=g.createState(config,players,seededRng(1));
  s=g.reduce(s,{type:'submit',text:JSON.stringify(['one','two','three']),value:1},{actor:'p0',now:0});
  s=g.reduce(s,{type:'vote',value:1},{actor:'p1',now:1});
  expect(g.viewFor(s,'p2').choice).toBeUndefined();expect(g.viewFor(s,'p2').scores).toEqual({});expect(g.viewFor(s,'p0').choice).toBe(1);
});
it('Name Place Animal Thing scores shared five, unique ten, majority-veto zero',()=>{
  const g=getGame('npat');let s=g.createState(config,players.slice(0,3),seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});
  const l=s.letter!;
  for(let i=0;i<3;i++)s=g.reduce(s,{type:'submit',text:JSON.stringify([l+'name',l+`place${i}`,l+'animal',l+'thing'])},{actor:`p${i}`,now:1});
  expect(Object.keys(g.viewFor(s,'p0').answers!)).toEqual(['p0']);
  s=g.reduce(s,{type:'timeout'},{actor:'host',now:30000});
  for(const actor of ['p1','p2'])s=g.reduce(s,{type:'veto',targetId:'p0',value:1},{actor,now:30001});
  s=g.reduce(s,{type:'score'},{actor:'host',now:30002});expect(s.scores.p0).toBe(15);expect(s.scores.p1).toBe(25);
});
it('Draw & Guess keeps target private, never stores strokes and scores correct guesses',()=>{
  const g=getGame('draw');let s=g.createState(config,players,seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});
  expect(g.viewFor(s,'host').secret).toBeUndefined();expect(g.viewFor(s,'p0').secret?.text).toBe('mango');
  s=g.reduce(s,{type:'guess',text:'Mango!'},{actor:'p1',now:1});expect(s.scores.p1).toBe(10);expect(s.scores.p0).toBe(5);
  expect(()=>g.reduce(s,{type:'stroke'},{actor:'p0',now:2})).toThrow();
});
