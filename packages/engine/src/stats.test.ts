import {it,expect} from 'vitest';
import {getGame} from './registry';
import {seededRng,type StatEvent} from './types';
import {nightRecap,firstNameForShare,emojiForShare} from './recap';
import {maskFamilyText} from './moderation';
import {isStatEvent} from './stats';
const players=['a','b'].map(id=>({id,name:`${id} Surname`,emoji:'😎',color:'#123456'}));
it('emits private correct-answer latency only when the complete quiz is finished',()=>{
  const g=getGame('quiz');let s=g.createState({roundId:'test-stats',seconds:30,rounds:1,items:[{id:'q',text:'A private test?',options:['Yes','No','Maybe','Never'],correct:0}]},players,seededRng(4));
  s=g.reduce(s,{type:'start'},{actor:'host',now:1000});
  s=g.reduce(s,{type:'answer',value:0},{actor:'a',now:1200});
  expect(g.events!(s)).toEqual([]);
  s=g.reduce(s,{type:'answer',value:1},{actor:'b',now:1500});
  s=g.reduce(s,{type:'next'},{actor:'host',now:1600});
  const events=g.events!(s);expect(events.find(e=>e.type==='fastest_answer')?.value).toBe(200);
  expect(events.find(e=>e.type==='correct_answer')?.playerId).toBe('a');
  expect(events.find(e=>e.type==='win')?.playerId).toBe('a');
  expect(JSON.stringify(events)).not.toMatch(/Surname|private test/);
  expect(events.every(isStatEvent)).toBe(true);
});
it('deduplicates rounds and events, derives evidenced awards and shares first names only',()=>{
  const event:StatEvent={id:'event',roundId:'r',gameId:'jhootha',playerId:'a',type:'successful_bluff',value:2};
  const round={roundId:'r',game:'jhootha',entries:players.map(p=>({...p,points:p.id==='a'?1000:0})),stats:[event,event]};
  const summary=nightRecap([round,round]);
  expect(summary.gamesPlayed).toBe(1);
  expect(summary.awards.find(a=>a.id==='best_liar')?.value).toBe(2);
  expect(summary.awards.some(a=>a.id==='party_mvp')).toBe(false);
  expect(JSON.stringify(summary)).not.toContain('Surname');
  expect(firstNameForShare('  Aarav Kumar ')).toBe('Aarav');
  expect(firstNameForShare('name@example.com')).toBe('');
  expect(emojiForShare('private text 😎 surname')).toBe('😎');
});
it('preserves tied awards and old nightly scores without inventing historical bluff events',()=>{
  const recap=nightRecap([{roundId:'legacy',game:'quiz',entries:players.map(p=>({...p,points:500}))}]);
  expect(recap.awards.find(a=>a.id==='party_mvp')?.winners).toHaveLength(2);
  expect(recap.awards.find(a=>a.id==='quiz_champ')?.winners).toHaveLength(2);
  expect(recap.awards.some(a=>a.id==='best_liar')).toBe(false);
});
it('masks common abusive words with Unicode boundaries, without damaging innocent words',()=>{
  expect(maskFamilyText('FUCK, shit! चूतिया chutiya')).toBe('•••, •••! ••• •••');
  expect(maskFamilyText('classic mushroom butterfly')).toBe('classic mushroom butterfly');
});
