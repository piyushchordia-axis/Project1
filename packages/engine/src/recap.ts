import type {StatEvent} from './types';
import {normalizeOutcome,type RoundOutcome} from './outcomes';
export interface RecapRound {roundId:string;game:string;entries:{id:string;name:string;emoji:string;points:number}[];stats?:StatEvent[];outcome?:RoundOutcome;winner?:string}
export interface RecapPerson {id:string;firstName:string;emoji:string}
export type AwardId='party_mvp'|'best_liar'|'most_suspicious'|'quiz_champ'|'charades_star';
export interface NightRecap {gamesPlayed:number;players:RecapPerson[];awards:{id:AwardId;winners:RecapPerson[];value:number}[]}
export function firstNameForShare(name:string):string{
  if(/@|:\/\/|\d{5}/u.test(name))return'';
  return (name.normalize('NFKC').trim().split(/\s+/u)[0]??'').replace(/[^\p{L}\p{M}'’\-]/gu,'').slice(0,24);
}
export function emojiForShare(emoji:string):string{
  return emoji.match(/(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\uFE0F|\u200D)+/u)?.[0]??'🎉';
}
/** Deduplicate rounds and stable engine event IDs before deriving any nightly award. */
export function nightRecap(input:RecapRound[]):NightRecap{
  const rounds=[...new Map(input.map(r=>[r.roundId,r])).values()],people=new Map<string,RecapPerson>(),seen=new Set<string>();
  const counts:Record<AwardId,Map<string,number>>={party_mvp:new Map(),best_liar:new Map(),most_suspicious:new Map(),quiz_champ:new Map(),charades_star:new Map()};
  const add=(award:AwardId,pid:string,n:number)=>{if(Number.isFinite(n)&&n>0)counts[award].set(pid,(counts[award].get(pid)??0)+n);};
  for(const round of rounds){
    for(const p of round.entries)people.set(p.id,{id:p.id,firstName:firstNameForShare(p.name),emoji:emojiForShare(p.emoji)});
    const events=(round.stats??[]).filter(e=>e.roundId===round.roundId&&e.gameId===round.game&&round.entries.some(p=>p.id===e.playerId)&&Number.isFinite(e.value)&&!seen.has(e.id));
    const unique=events.filter(e=>{if(seen.has(e.id))return false;seen.add(e.id);return true;});
    for(const e of unique){
      if(e.type==='successful_bluff')add('best_liar',e.playerId,e.value);
      if(e.type==='votes_received')add('most_suspicious',e.playerId,e.value);
      if(e.gameId==='quiz'&&e.type==='score')add('quiz_champ',e.playerId,e.value);
      if(e.gameId==='charades'&&e.type==='performance_score')add('charades_star',e.playerId,e.value);
    }
    // Saved nights from before stat events remain useful, without inventing bluff/vote counts.
    for(const p of (round.outcome??normalizeOutcome(round)).placements)if(p.win)add('party_mvp',p.playerId,1);
    if(round.game==='quiz'&&!unique.some(e=>e.type==='score'))for(const p of round.entries)add('quiz_champ',p.id,p.points);
    if(round.game==='charades'&&!unique.some(e=>e.type==='performance_score'))for(const p of round.entries)add('charades_star',p.id,p.points);
  }
  const awards=(Object.keys(counts) as AwardId[]).flatMap(id=>{
    const entries=[...counts[id]],max=Math.max(0,...entries.map(([,v])=>v));
    return max>0?[{id,value:max,winners:entries.filter(([,v])=>v===max).map(([pid])=>people.get(pid)!).filter(Boolean)}]:[];
  });
  return {gamesPlayed:rounds.length,players:[...people.values()],awards};
}
