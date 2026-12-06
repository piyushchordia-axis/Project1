import {check} from './party';
import {shuffled,type Player,type RNG} from './types';
export function judgement(input:{cards:number;bids:number[];tricks:number[];bonus?:number;perTrick?:number;miss?:number;restrictLast?:boolean}){
  const {cards,bids,tricks}=input;check(Number.isInteger(cards)&&cards>=1&&cards<=52&&bids.length>=2&&bids.length===tricks.length,'Invalid round');
  check([...bids,...tricks].every(n=>Number.isInteger(n)&&n>=0&&n<=cards),'Enter valid bids and tricks');
  check(tricks.reduce((a,b)=>a+b,0)===cards,'Tricks must add up to cards dealt');
  if(input.restrictLast)check(bids.reduce((a,b)=>a+b,0)!==cards,'Last bidder cannot make the total equal cards');
  const bonus=input.bonus??10,per=input.perTrick??1,miss=input.miss??0;
  check([bonus,per,miss].every(n=>Number.isInteger(n)&&Math.abs(n)<=1000),'Scoring rule is out of range');
  return bids.map((bid,i)=>bid===tricks[i]?bonus+bid*per:miss);
}
export const trumpForRound=(round:number)=>['spades','diamonds','clubs','hearts'][Math.max(0,round-1)%4]!;
export interface RummyConfig{mode:'101'|'201'|'deals';deals:number;firstDrop:number;middleDrop:number;maximum:number}
export interface RummyState{players:string[];config:RummyConfig;rounds:Record<string,number>[];totals:Record<string,number>;eliminated:string[];winners:string[];finished:boolean}
export function createRummy(players:string[],config:Partial<RummyConfig>={}):RummyState{
  check(players.length>=2&&players.length<=20&&new Set(players).size===players.length);const c={mode:'101' as RummyConfig['mode'],deals:6,firstDrop:20,middleDrop:40,maximum:80,...config};
  check(['101','201','deals'].includes(c.mode)&&[c.deals,c.firstDrop,c.middleDrop,c.maximum].every(n=>Number.isInteger(n)&&n>=0&&n<=1000)&&c.deals>=1&&c.maximum>0&&c.firstDrop<=c.maximum&&c.middleDrop<=c.maximum,'Invalid Rummy settings');
  return{players:[...players],config:c,rounds:[],totals:Object.fromEntries(players.map(p=>[p,0])),eliminated:[],winners:[],finished:false};
}
export function rummyRound(state:RummyState,entries:Record<string,number|'firstDrop'|'middleDrop'>):RummyState{
  check(!state.finished&&state.rounds.length<500,'Match finished');const s: RummyState=JSON.parse(JSON.stringify(state)),active=s.players.filter(p=>!s.eliminated.includes(p)),row:Record<string,number>={};
  check(Object.keys(entries).every(p=>active.includes(p)),'Unknown or eliminated player');
  for(const p of active){const raw=entries[p],n=raw==='firstDrop'?s.config.firstDrop:raw==='middleDrop'?s.config.middleDrop:raw;check(typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=s.config.maximum,'Enter every active player’s points');row[p]=n;s.totals[p]!+=n;}
  s.rounds.push(row);if(s.config.mode!=='deals')s.eliminated=s.players.filter(p=>s.totals[p]!>=Number(s.config.mode));
  s.finished=s.config.mode==='deals'?s.rounds.length>=s.config.deals:s.players.length-s.eliminated.length<=1;
  if(s.finished){const eligible=s.players.filter(p=>!s.eliminated.includes(p)),pool=eligible.length?eligible:s.players,min=Math.min(...pool.map(p=>s.totals[p]!));s.winners=pool.filter(p=>s.totals[p]===min);}return s;
}
export function undoRummy(s:RummyState){return s.rounds.slice(0,-1).reduce((state,row)=>rummyRound(state,row),createRummy(s.players,s.config));}
export type CricketBall=0|1|2|3|4|5|6|'wide'|'no-ball'|'wicket';
export interface GullyConfig{overs:number;playersPerSide:number;lastBatterAlone:boolean}
export interface GullyState{config:GullyConfig;balls:CricketBall[];innings:number;runs:number[];wickets:number[];legal:number[];target:number|null;required:number|null;finished:boolean;winner:number|null}
export function gullyScore(config:GullyConfig,balls:CricketBall[]):GullyState{
  check(Number.isInteger(config.overs)&&config.overs>=1&&config.overs<=50&&Number.isInteger(config.playersPerSide)&&config.playersPerSide>=1&&config.playersPerSide<=20&&balls.length<=1200,'Invalid cricket settings');
  const s:GullyState={config:{...config},balls:[],innings:1,runs:[0,0],wickets:[0,0],legal:[0,0],target:null,required:null,finished:false,winner:null};
  const max=Math.max(1,config.playersPerSide-(config.lastBatterAlone?0:1));
  for(const b of balls){check(!s.finished,'The match has finished');check([0,1,2,3,4,5,6,'wide','no-ball','wicket'].includes(b),'Invalid ball');const i=s.innings-1;s.balls.push(b);
    if(b==='wide'||b==='no-ball')s.runs[i]!++;else{s.legal[i]!++;if(b==='wicket')s.wickets[i]!++;else s.runs[i]!+=b;}
    const over=s.legal[i]!>=config.overs*6||s.wickets[i]!>=max;
    if(i===1&&(s.runs[1]!>s.runs[0]!||over)){s.finished=true;s.winner=s.runs[0]===s.runs[1]?null:s.runs[1]!>s.runs[0]!?1:0;}
    else if(i===0&&over){s.innings=2;s.target=s.runs[0]!+1;}
  }
  if(s.innings===2)s.required=Math.max(0,s.target!-s.runs[1]!);return s;
}
export function santaAssignments(players:Player[],exclusions:Record<string,string[]>,rng:RNG):Record<string,string>{
  check(players.length>=2&&players.length<=20&&new Set(players.map(p=>p.id)).size===players.length,'Choose 2–20 people');
  const ids=players.map(p=>p.id);check(Object.entries(exclusions).every(([id,list])=>ids.includes(id)&&Array.isArray(list)&&list.every(p=>ids.includes(p))),'Invalid exclusion');
  const candidates=new Map(ids.map(id=>[id,shuffled(ids.filter(to=>to!==id&&!exclusions[id]?.includes(to)),rng)])),order=[...ids].sort((a,b)=>candidates.get(a)!.length-candidates.get(b)!.length),taken=new Set<string>(),matches:Record<string,string>={};let visits=0;
  function search(i:number):boolean{if(i===order.length)return true;if(++visits>100000)return false;const id=order[i]!;for(const to of candidates.get(id)!){if(taken.has(to))continue;taken.add(to);matches[id]=to;if(search(i+1))return true;taken.delete(to);delete matches[id];}return false;}
  check(search(0),'Could not make a valid draw; simplify exclusions');return matches;
}
export function luckyDraw(pool:string[],count:number,history:string[],noRepeats:boolean,rng:RNG):string[]{
  check(pool.length>=1&&pool.length<=10000,'Choose 1–10000 entries');const unique=[...new Map(pool.map(s=>{check(typeof s==='string'&&s.trim().length>0&&s.trim().length<=80);return[s.normalize('NFKC').trim().toLocaleLowerCase(),s.trim()] as const;})).values()];
  const available=unique.filter(s=>!noRepeats||!history.some(h=>h.normalize('NFKC').toLocaleLowerCase()===s.normalize('NFKC').toLocaleLowerCase()));check(Number.isInteger(count)&&count>=1&&count<=available.length,'Not enough entries remain');return shuffled(available,rng).slice(0,count);
}
