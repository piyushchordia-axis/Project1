import {describe,it,expect} from 'vitest';
import {getGame,partyGames} from './registry';
import {meta as imposterMeta} from './imposter';
import {seededRng,type Player} from './types';
import {advanceBracket,createBracket,parseStrokes} from './next-games';
import {judgement,trumpForRound,createRummy,rummyRound,undoRummy,gullyScore,luckyDraw,santaAssignments} from './scorers';
import {groupStats,validateCustomPack} from './library';
import {advanceLineup,suggestLineup} from './lineup';
import {weddingNecklace,createMysteryGame,validateMysteryKit} from './mystery';
const players:Player[]=Array.from({length:6},(_,i)=>({id:`p${i}`,name:`Player ${i}`,emoji:'🎉',color:'blue'}));
const config={roundId:'public-safe-id',seconds:10,rounds:1,items:Array.from({length:25},(_,i)=>({id:`i${i}`,text:`secretword${i}`,category:'household',supplies:['cups'],answer:'Original Film'}))};
describe('Milestone 7 engines',()=>{
  it('Nakli hides the word and fake from table and lets every player draw exactly twice',()=>{
    const g=getGame('nakli');let s=g.createState(config,players.slice(0,4),seededRng(3));const fake=s.secretId,word=s.deck[0]!.text;
    expect(JSON.stringify(g.viewFor(s,'table'))).not.toContain(word);expect(g.viewFor(s,fake).secret?.text).toBe('household');
    for(const p of s.players)s=g.reduce(s,{type:'ack'},{actor:p.id,now:1});
    for(let i=0;i<8;i++){const p=s.players[i%4]!;expect(()=>g.reduce(s,{type:'stroke',text:'[[[0,0],[1,1]]]'}, {actor:s.players[(i+1)%4]!.id,now:2})).toThrow();s=g.reduce(s,{type:'stroke',text:'[[[0,0],[1,1]]]'}, {actor:p.id,now:2});}
    expect(s.phase).toBe('vote');expect(s.expansion!.strokes).toHaveLength(8);
    for(const p of s.players)s=g.reduce(s,{type:'vote',targetId:p.id===fake?s.players.find(p=>p.id!==fake)!.id:fake},{actor:p.id,now:3});
    expect(s.phase).toBe('guess');
    // Guest Nakli renders its final guess input only for the projected nominee.
    for(const viewer of [...s.players.map(p=>p.id),'table']){
      const view=g.viewFor(s,viewer);
      expect(view.nomineeId).toBe(fake);
      expect(view.phase==='guess'&&view.nomineeId===viewer).toBe(viewer===fake);
      if(viewer===fake||viewer==='table')expect(JSON.stringify(view)).not.toContain(word);
    }
    s=g.reduce(s,{type:'guess',text:word},{actor:fake,now:4});expect(s.winner).toBe(fake);
  });
  it('Ulta privately rotates chains, reveals incrementally, then deletes all drawings',()=>{
    const g=getGame('ulta');let s=g.createState({...config,steps:2},players.slice(0,4),seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});
    expect(g.viewFor(s,'table').expansion?.assignment).toBeUndefined();
    for(const p of s.players)s=g.reduce(s,{type:'submit',text:'[[[0.2,0.2],[0.8,0.8]]]'},{actor:p.id,now:1});
    expect(s.phase).toBe('describe');expect(g.viewFor(s,'p0').expansion?.assignment?.kind).toBe('draw');
    expect(g.viewFor(s,'table').expansion?.chains).toBeUndefined();
    for(const p of s.players)s=g.reduce(s,{type:'submit',text:'A carefully drawn cup'},{actor:p.id,now:2});
    expect(s.phase).toBe('reveal');expect(g.viewFor(s,'table').expansion?.chains?.flatMap(c=>c.steps)).toHaveLength(1);
    for(let i=0;i<12;i++)s=g.reduce(s,{type:'next'},{actor:'host',now:3});
    expect(s.phase).toBe('favourite');expect(s.expansion!.chains).toEqual([]);
    for(const p of s.players)s=g.reduce(s,{type:'vote',targetId:'p0'},{actor:p.id,now:4});expect(g.result(s)).toEqual({});
  });
  it('rejects overlarge or malformed drawing coordinates',()=>{expect(()=>parseStrokes('[[[2,0]]]')).toThrow();expect(()=>parseStrokes('[]')).toThrow();expect(()=>parseStrokes('[[[null,0]]]')).toThrow();});
  it('Hand Cricket hides picks, changes innings, chases, and rejects late picks',()=>{
    const g=getGame('handcricket');let s=g.createState(config,players.slice(0,2),seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});
    s=g.reduce(s,{type:'pick',value:6},{actor:'p0',now:1});expect(g.viewFor(s,'p1').expansion?.ownPick).toBeUndefined();expect(g.viewFor(s,'table').expansion?.ownPick).toBeUndefined();
    s=g.reduce(s,{type:'pick',value:6},{actor:'p1',now:2});expect(s.phase).toBe('innings');
    s=g.reduce(s,{type:'next'},{actor:'host',now:4});expect(()=>g.reduce(s,{type:'pick',value:2},{actor:'p1',now:4000})).toThrow();
    s=g.reduce(s,{type:'pick',value:3},{actor:'p1',now:5});s=g.reduce(s,{type:'pick',value:4},{actor:'p0',now:6});expect(s.phase).toBe('results');expect(s.scores.p1).toBe(10);
  });
  it('uses team-size wickets and a private seeded phone opponent',()=>{
    const g=getGame('handcricket'),solo=g.createState({...config,solo:true},players.slice(0,1),seededRng(2));expect(solo.players).toHaveLength(1);expect(JSON.stringify(g.viewFor(solo,'p0'))).not.toContain('bot');
    let s=g.createState({...config,teams:{p0:'A',p1:'A',p2:'B',p3:'B'}},players.slice(0,4),seededRng(2));s=g.reduce(s,{type:'start'},{actor:'host',now:0});s=g.reduce(s,{type:'timeout'},{actor:'host',now:3000});expect(s.expansion!.innings).toBe(1);expect(s.expansion!.wickets).toBe(1);
  });
  it('Ek Minute filters supplies, requires 60 seconds, accepts counts and ranks',()=>{
    const g=getGame('ekminute');expect(()=>g.createState({...config,availableItems:[]},players,seededRng(1))).toThrow();
    let s=g.createState({...config,availableItems:['cups']},players.slice(0,2),seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});expect(()=>g.reduce(s,{type:'timeout'},{actor:'host',now:59999})).toThrow();s=g.reduce(s,{type:'timeout'},{actor:'host',now:60000});
    for(let i=0;i<2;i++)s=g.reduce(s,{type:'count',playerId:`p${i}`,value:i+1},{actor:'host',now:60001});s=g.reduce(s,{type:'score'},{actor:'host',now:60002});expect(s.scores).toEqual({p0:0,p1:10});
  });
  it('Gunguna keeps the song and film actor-only',()=>{const g=getGame('gunguna');let s=g.createState({...config,teams:{p0:'A',p1:'B'}},players.slice(0,2),seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});expect(g.viewFor(s,'table').secret).toBeUndefined();expect(g.viewFor(s,'p0').secret?.text).toContain('Original Film');});
  it('advances a knockout bracket including byes',()=>{let b=createBracket(players.slice(0,3),seededRng(4));const i=b.matches.findIndex(m=>m.b);b=advanceBracket(b,i,b.matches[i]!.a);expect(b.round).toBe(2);b=advanceBracket(b,0,b.matches[0]!.a);expect(b.champion).toBeTruthy();});
});
describe('Milestone 8 tools and lineups',()=>{
  it('gives every game recommendation metadata and never chooses a room offline',()=>{
    for(const m of [imposterMeta,...Object.values(partyGames).map(g=>g.meta)]){expect(m.duration).toBeGreaterThan(0);expect(m.minimumAge).toBeGreaterThan(0);expect(m.energy).toBeTruthy();expect(typeof m.internetNeeded).toBe('boolean');expect(m.phonesNeeded).toBeTruthy();}
    const result=suggestLineup(Object.values(partyGames).map(g=>g.meta),{kids:false,elders:false,mood:'brainy',minutes:60,phones:'everyone',online:false,players:4});
    expect(result.length).toBeGreaterThanOrEqual(3);expect(result.every(g=>g.mode==='pass')).toBe(true);
  });
  it('Judgement enforces cards, editable rules and last bidder restriction',()=>{expect(judgement({cards:4,bids:[1,3],tricks:[1,3]})).toEqual([11,13]);expect(()=>judgement({cards:4,bids:[1,3],tricks:[1,3],restrictLast:true})).toThrow();expect(trumpForRound(5)).toBe('spades');expect(judgement({cards:3,bids:[0,3],tricks:[1,2],miss:-2})).toEqual([-2,-2]);});
  it('Rummy eliminates at pool and lowest wins; undo restores everyone',()=>{let s=createRummy(['a','b'],{mode:'101',maximum:150});s=rummyRound(s,{a:0,b:110});expect(s.winners).toEqual(['a']);expect(undoRummy(s).eliminated).toEqual([]);});
  it('Rummy fixed deals preserves drop rules and ties',()=>{const s=rummyRound(createRummy(['a','b'],{mode:'deals',deals:1}),{a:'firstDrop',b:20});expect(s.winners).toEqual(['a','b']);});
  it('Gully extras are not legal balls, target/undo are recomputed',()=>{const c={overs:1,playersPerSide:2,lastBatterAlone:false};let s=gullyScore(c,['wide',6,'wicket']);expect(s.legal).toEqual([2,0]);expect(s.target).toBe(8);s=gullyScore(c,[...s.balls,6,2]);expect(s.winner).toBe(1);expect(gullyScore(c,s.balls.slice(0,-1)).finished).toBe(false);});
  it('last batter alone permits the final wicket',()=>{const c={overs:2,playersPerSide:2,lastBatterAlone:true};expect(gullyScore(c,['wicket']).innings).toBe(1);expect(gullyScore(c,['wicket','wicket']).innings).toBe(2);});
  it('Santa respects self/couple exclusions and impossible draws fail',()=>{const p=players.slice(0,4),ex={p0:['p1'],p1:['p0']};const m=santaAssignments(p,ex,seededRng(3));expect(new Set(Object.values(m)).size).toBe(4);expect(m.p0).not.toBe('p1');expect(()=>santaAssignments(p.slice(0,2),{p0:['p1']},seededRng(1))).toThrow();});
  it('Lucky draw deduplicates names and excludes history',()=>{expect(luckyDraw(['A','a','B'],1,['a'],true,seededRng(1))).toEqual(['B']);expect(()=>luckyDraw(['A'],2,[],false,seededRng(1))).toThrow();});
  it('lineups obey audience, internet, time and minimum counts',()=>{const all=['ekminute','gunguna','sarpephone','charades','nakli'].map(id=>getGame(id).meta),p={kids:true,elders:false,mood:'loud' as const,minutes:40,phones:'one' as const,online:false,players:4};const x=suggestLineup(all,p);expect(x.length).toBeGreaterThanOrEqual(3);expect(x.reduce((s,g)=>s+g.minutes,0)).toBeLessThanOrEqual(40);expect(suggestLineup(all,{...p,minutes:2})).toEqual([]);const state={id:'x',items:x,index:0,roundIds:[],completed:false};expect(advanceLineup(advanceLineup(state,'r'),'r').index).toBe(1);});
});
describe('groups, packs and mystery',()=>{
  it('supports independently written eight-character kits and rejects invalid formats',()=>{
    const characters=[...weddingNecklace.characters,{id:'c7',name:'New guest',briefing:'An original private note'},{id:'c8',name:'New relative',briefing:'A second original note'}],kit={...weddingNecklace,id:'new-kit',characters},g=createMysteryGame(kit);
    const eight=[...players,{...players[0]!,id:'p6'},{...players[1]!,id:'p7'}],s=g.createState(config,eight,seededRng(1));expect(g.meta.minPlayers).toBe(8);expect(new Set(Object.values(s.roles)).size).toBe(8);
    expect(()=>validateMysteryKit({...kit,clues:[[]]})).toThrow();expect(()=>validateMysteryKit({...kit,culprit:'not-present'})).toThrow();
  });
  it('ends an unanswered accusation phase when its clock expires',()=>{
    const g=getGame('mystery');let s=g.createState(config,players,seededRng(1));s=g.reduce(s,{type:'start'},{actor:'host',now:0});
    for(let i=1;i<=4;i++)s=g.reduce(s,{type:'timeout'},{actor:'host',now:i*10000});expect(s.phase).toBe('results');
  });
  it('validates bounded custom content and masks family abuse',()=>{const p={id:'p',name:'Friends',gameId:'punchline',lang:'en',level:'family',items:[{id:'a',text:'shit'}],version:1,tier:'free'};expect(validateCustomPack(p).items[0]!.text).toBe('•••');expect(()=>validateCustomPack({...p,level:'spicy'})).toThrow();});
  it('counts one night/round and only evidenced wins',()=>{const round={roundId:'r',game:'rummy',entries:players.slice(0,2).map((p,i)=>({...p,points:i?80:0})),stats:[{id:'w',roundId:'r',gameId:'rummy',playerId:'p0',type:'win' as const,value:1}]};const s=groupStats({id:'g',name:'Crew',players,nights:[{id:'n',at:1,rounds:[round,round]},{id:'n',at:1,rounds:[round]}]});expect(s.nightsPlayed).toBe(1);expect(s.players.p0!.wins).toBe(1);});
  it('mystery never exposes private sheets or culprit to TV before reveal',()=>{
    const g=getGame('mystery');let s=g.createState(config,players,seededRng(1));expect(g.viewFor(s,'table').expansion?.character).toBeUndefined();expect(g.viewFor(s,'p0').expansion?.character).toBeTruthy();s=g.reduce(s,{type:'start'},{actor:'host',now:0});expect(g.viewFor(s,'table').expansion?.publicClues).toHaveLength(3);
    for(let i=1;i<=3;i++)s=g.reduce(s,{type:'timeout'},{actor:'host',now:i*10000});
    const culprit=players.find(p=>s.roles[p.id]===weddingNecklace.culprit)!.id;
    for(const p of players)s=g.reduce(s,{type:'vote',targetId:culprit},{actor:p.id,now:30001});
    expect(s.phase).toBe('results');expect(g.viewFor(s,'table').expansion?.reveal).toContain('No theft');
  });
});
