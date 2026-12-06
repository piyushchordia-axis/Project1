import type {GameMeta} from './types';
export interface LineupPrefs{kids:boolean;elders:boolean;mood:'chill'|'loud'|'brainy';minutes:number;phones:'one'|'everyone';online:boolean;players:number}
export interface LineupItem{gameId:string;minutes:number;mode:'pass'|'room'}
export interface LineupProgress{id:string;items:LineupItem[];index:number;roundIds:string[];completed:boolean}
const loud=['charades','gunguna','ekminute','freeze','parcel','sarpephone','dhamaka'];
const brainy=['quiz','imposter','jasoos','nakli','jhootha','npat','mystery','judgement'];
const kids=['ekminute','freeze','sarpephone','charades','draw','nakli','gunguna'];
export function recommendationMeta(meta:GameMeta):GameMeta{return{...meta,duration:meta.duration??(meta.id==='mystery'?25:['mafia','poker','teenpatti'].includes(meta.id)?20:meta.id==='ekminute'?5:8),energy:meta.energy??(loud.includes(meta.id)?'loud':brainy.includes(meta.id)?'brainy':'chill'),minimumAge:meta.minimumAge??(kids.includes(meta.id)?8:['tod','nhie','poker','teenpatti'].includes(meta.id)?16:12),phonesNeeded:meta.modes.includes('pass')?'one':'everyone',internetNeeded:!meta.modes.includes('pass')};}
export function suggestLineup(input:GameMeta[],p:LineupPrefs):LineupItem[]{
  if(!Number.isFinite(p.minutes)||p.minutes<1||p.players<1)return[];
  const eligible=input.map(recommendationMeta).filter(m=>p.players>=m.minPlayers&&p.players<=m.maxPlayers&&(!p.kids||(kids.includes(m.id)&&m.minimumAge!<=8))&&(!p.elders||!['freeze','dhamaka'].includes(m.id))&&(p.phones==='everyone'||m.modes.includes('pass'))&&(p.online||m.modes.includes('pass')));
  const sorted=eligible.sort((a,b)=>Number(b.energy===p.mood)-Number(a.energy===p.mood)||a.duration!-b.duration!||a.id.localeCompare(b.id));
  const chosen:LineupItem[]=[];let total=0;
  for(const g of sorted){if(chosen.length>=5)break;if(total+g.duration!>p.minutes)continue;const mode=p.online&&p.phones==='everyone'&&g.modes.includes('room')&&!(g.id==='handcricket'&&p.players<2)?'room':'pass';chosen.push({gameId:g.id,minutes:g.duration!,mode});total+=g.duration!;}
  return chosen.length>=3?chosen:[];
}
export function advanceLineup(s:LineupProgress,roundId:string):LineupProgress{if(s.completed||s.roundIds.includes(roundId))return s;const index=s.index+1;return{...s,index,roundIds:[...s.roundIds,roundId],completed:index>=s.items.length};}
export type Occasion='birthday'|'sangeet'|'kitty'|'office'|'kids';
export const OCCASIONS:Record<Occasion,{accent:string;games:string[];level:'family';kidsOnly:boolean}>={
  birthday:{accent:'amber',games:['kitna','punchline','charades'],level:'family',kidsOnly:false},
  sangeet:{accent:'pink',games:['kitna','gunguna','charades'],level:'family',kidsOnly:false},
  kitty:{accent:'violet',games:['tambola','ekminute','luckydraw'],level:'family',kidsOnly:false},
  office:{accent:'cyan',games:['ttal','mlt','ekminute'],level:'family',kidsOnly:false},
  kids:{accent:'green',games:['ekminute','freeze','sarpephone'],level:'family',kidsOnly:true},
};
