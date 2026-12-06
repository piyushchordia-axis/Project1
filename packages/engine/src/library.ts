import type {Player} from './types';
import type {GameItem} from './party';
import type {RecapRound} from './recap';
import {nightRecap} from './recap';
import {check} from './party';
import {maskFamilyText} from './moderation';
import {isStatEvent} from './stats';
import {normalizeOutcome,validOutcome} from './outcomes';
export interface GroupNight{id:string;at:number;rounds:RecapRound[]}
export interface SavedGroup{id:string;name:string;players:Player[];nights:GroupNight[]}
export interface CustomPack{id:string;name:string;gameId:string;lang:string;level:'family'|'friends';items:GameItem[];version:number;tier:'free'}
export const CUSTOM_GAMES=['imposter','charades','sarpephone','matbolna','tod','nhie','hotseat','draw','nakli','ulta','ekminute','gunguna','punchline'];
const safeId=(id:unknown):id is string=>typeof id==='string'&&/^[\w-]{1,100}$/.test(id)&&!['__proto__','prototype','constructor'].includes(id);
const utf8Size=(text:string)=>{let bytes=0;for(const char of text){const code=char.codePointAt(0)!;bytes+=code<=0x7f?1:code<=0x7ff?2:code<=0xffff?3:4;}return bytes;};
export function validateCustomPack(raw:unknown,maxItems=100,maxBytes=60000):CustomPack{
  check(raw&&typeof raw==='object','Invalid pack');const p=raw as CustomPack;check(utf8Size(JSON.stringify(raw))<=maxBytes,'Pack is too large');
  check(typeof p.id==='string'&&/^[\w-]{1,100}$/.test(p.id)&&typeof p.name==='string'&&p.name.trim().length>=1&&p.name.length<=80,'Invalid name or ID');
  check(CUSTOM_GAMES.includes(p.gameId)&&['en','hi','hinglish','mr','gu','ta','te','bn'].includes(p.lang)&&['family','friends'].includes(p.level),'Unsupported pack');
  check(Array.isArray(p.items)&&p.items.length>=1&&p.items.length<=maxItems,'Choose a bounded number of items');const ids=new Set<string>();
  const items=p.items.map((i,n)=>{
    check(i&&typeof i.text==='string'&&i.text.trim().length>0&&i.text.length<=500,'Invalid text');
    if(i.banned!==undefined)check(Array.isArray(i.banned)&&i.banned.length<=5&&i.banned.every(w=>typeof w==='string'&&w.length<=80),'Invalid banned words');
    if(i.supplies!==undefined)check(Array.isArray(i.supplies)&&i.supplies.length<=20&&i.supplies.every(w=>typeof w==='string'&&/^[a-z]{1,40}$/.test(w)),'Invalid supplies');
    if(p.gameId==='matbolna')check(Array.isArray(i.banned)&&i.banned.length===5&&i.banned.every(w=>typeof w==='string'&&w.trim().length>0&&w.length<=80),'Five banned words required');
    if(p.gameId==='nakli')check(typeof i.category==='string'&&i.category.trim().length>0,'Category required');
    if(p.gameId==='gunguna')check(typeof i.answer==='string'&&i.answer.trim().length>0,'Film required');
    const text=(s:string)=>p.level==='family'?maskFamilyText(s):s;
    const id=typeof i.id==='string'&&/^[\w-]{1,100}$/.test(i.id)?i.id:`item-${n+1}`;check(!ids.has(id),'Duplicate item');ids.add(id);
    return{id,text:text(i.text.trim()),...(typeof i.answer==='string'?{answer:text(i.answer.slice(0,200))}:{}),...(typeof i.category==='string'?{category:text(i.category.slice(0,80))}:{}),...(i.banned?{banned:i.banned.map(text)}:{}),...(Array.isArray(i.supplies)?{supplies:i.supplies.filter(s=>typeof s==='string'&&s.length<=40).slice(0,20)}:{})};
  });
  const pack:CustomPack={id:p.id,name:p.name.trim(),gameId:p.gameId,lang:p.lang,level:p.level,version:Math.max(1,Number.isInteger(p.version)?p.version:1),tier:'free',items};
  check(items.every(i=>i.text.length<=500&&(i.banned??[]).every(w=>w.length<=80))&&utf8Size(JSON.stringify(pack))<=maxBytes,'Normalized pack is too large');return pack;
}
export function validateGroup(raw:unknown):SavedGroup{
  check(raw&&typeof raw==='object'&&utf8Size(JSON.stringify(raw))<=500000,'Invalid group');const g=raw as SavedGroup;
  check(typeof g.id==='string'&&/^[\w-]{1,100}$/.test(g.id)&&typeof g.name==='string'&&g.name.trim().length>0&&g.name.length<=80,'Invalid group name');
  check(Array.isArray(g.players)&&g.players.length<=20&&g.players.every(p=>p&&safeId(p.id)&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=30&&typeof p.emoji==='string'&&p.emoji.length<=32&&typeof p.color==='string'&&p.color.length<=50),'Invalid players');
  check(new Set(g.players.map(p=>p.id)).size===g.players.length,'Duplicate player');
  check(Array.isArray(g.nights)&&g.nights.length<=366&&g.nights.every(n=>
    n&&typeof n.id==='string'&&Number.isFinite(n.at)&&Array.isArray(n.rounds)&&n.rounds.length<=200&&n.rounds.every(r=>
      r&&typeof r.roundId==='string'&&r.roundId.length<=512&&typeof r.game==='string'&&r.game.length<=100&&(r.stats===undefined||(Array.isArray(r.stats)&&r.stats.length<=500&&r.stats.every(isStatEvent)))&&Array.isArray(r.entries)&&r.entries.length<=20&&(r.outcome===undefined||validOutcome(r.outcome,r.entries.map(p=>p.id)))&&new Set(r.entries.map(p=>p?.id)).size===r.entries.length&&r.entries.every(p=>
        p&&safeId(p.id)&&typeof p.name==='string'&&p.name.length<=30&&typeof p.emoji==='string'&&p.emoji.length<=32&&Number.isFinite(p.points)&&Math.abs(p.points)<=1e9
      )
    )
  ),'Invalid nights');
  return JSON.parse(JSON.stringify({...g,name:g.name.trim(),nights:[...new Map(g.nights.map(n=>[n.id,n])).values()]}));
}
export function groupStats(group:SavedGroup){
  const g=validateGroup(group),nights=[...g.nights].sort((a,b)=>a.at-b.at),rows:Record<string,{wins:number;byGame:Record<string,number>;trophies:number;streak:number;bestStreak:number;headToHead:Record<string,number>}>=Object.create(null);
  const row=(id:string)=>rows[id]??=( {wins:0,byGame:Object.create(null),trophies:0,streak:0,bestStreak:0,headToHead:Object.create(null)}),seen=new Set<string>();
  let nightsPlayed=0;
  for(const night of nights){const won=new Set<string>(),rounds=night.rounds.filter(r=>{if(seen.has(r.roundId))return false;seen.add(r.roundId);return true;});if(!rounds.length)continue;nightsPlayed++;
    for(const round of rounds){
      const winEvents=round.stats?.filter(e=>e.type==='win'&&e.value>0&&e.roundId===round.roundId&&e.gameId===round.game&&round.entries.some(p=>p.id===e.playerId))??[];
      const winners=(round.outcome??normalizeOutcome(round)).placements.filter(p=>p.win).map(p=>p.playerId);
      for(const p of round.entries)row(p.id);
      for(const id of winners){const x=row(id);x.wins++;x.byGame[round.game]=(x.byGame[round.game]??0)+1;won.add(id);for(const other of round.entries)if(!winners.includes(other.id))x.headToHead[other.id]=(x.headToHead[other.id]??0)+1;}
    }
    for(const award of nightRecap(rounds).awards)for(const p of award.winners)row(p.id).trophies++;
    for(const [id,r]of Object.entries(rows)){r.streak=won.has(id)?r.streak+1:0;r.bestStreak=Math.max(r.bestStreak,r.streak);}
  }
  return{nightsPlayed,players:rows};
}
