export const NIGHT_IDLE_MS = 12 * 60 * 60 * 1000;
export interface PartyNight {
  id: string; startedAt: number; lastActivityAt: number;
  endedAt?: number; endReason?: 'explicit' | 'idle' | 'legacy';
}
export interface NightBook {
  version: 1; nights: PartyNight[]; activeNightId: string | null;
  /** Bind at game start, so a resumed result cannot move into a newer night. */
  roundNights: Record<string, string>;
}
export const emptyNightBook = (): NightBook => ({ version: 1, nights: [], activeNightId: null, roundNights: {} });
export function expireNight(book: NightBook, now: number): NightBook {
  const night = book.nights.find(n => n.id === book.activeNightId);
  if (!night || night.endedAt !== undefined || now - night.lastActivityAt < NIGHT_IDLE_MS) return book;
  return endNight(book, night.lastActivityAt + NIGHT_IDLE_MS, 'idle');
}
export function endNight(book: NightBook, now: number, reason: 'explicit' | 'idle' = 'explicit'): NightBook {
  return { ...book, activeNightId: null, nights: book.nights.map(n => n.id === book.activeNightId && n.endedAt === undefined ? { ...n, endedAt: now, endReason: reason } : n) };
}
export function bindRound(book: NightBook, roundId: string, now: number, newNightId: string): NightBook {
  const next = expireNight(book, now);
  if (next.roundNights[roundId]) return next;
  const id = next.activeNightId ?? newNightId;
  return {
    version: 1, activeNightId: id,
    nights: next.activeNightId ? next.nights.map(n => n.id === id ? { ...n, lastActivityAt: now } : n) : [...next.nights, { id, startedAt: now, lastActivityAt: now }],
    roundNights: { ...next.roundNights, [roundId]: id },
  };
}
export function nightActivity(book: NightBook, roundId: string, now: number): NightBook {
  const next = expireNight(book, now), id = next.roundNights[roundId];
  // Activity on an expired/ended session does not revive or extend its night.
  return id !== next.activeNightId ? next : { ...next, nights: next.nights.map(n => n.id === id ? { ...n, lastActivityAt: now } : n) };
}
/** Snapshots may arrive after local archival. They may bind historical rounds,
 * but can never reactivate an explicitly ended or idle-expired night. */
export function registerRoomNight(book:NightBook,id:string,roundId:string,at:number,ended:boolean,now:number):NightBook{
  if(!id||!roundId||!Number.isFinite(at))throw Error('Invalid room night');
  const current=expireNight(book,now);
  let nights=current.nights;
  if(!nights.some(n=>n.id===id))nights=[...nights,{id,startedAt:at,lastActivityAt:at}];
  const archived=nights.some(n=>n.id===id&&n.endedAt!==undefined);
  let next:NightBook={...current,nights,activeNightId:current.activeNightId??(!archived&&!ended?id:null),
    roundNights:{...current.roundNights,[roundId]:current.roundNights[roundId]??id}};
  if(ended)return{...next,activeNightId:next.activeNightId===id?null:next.activeNightId,
    nights:next.nights.map(n=>n.id===id&&n.endedAt===undefined?{...n,endedAt:now,endReason:'explicit'}:n)};
  return nightActivity(next,roundId,at);
}
/** Append-only migration. Missing session dates are not guessed to be a new active night. */
export function migrateNightBook(existing:NightBook,rounds:{roundId:string;at:number;nightId?:string}[],sessions:{roundId:string;at?:number}[],now:number):NightBook{
  let legacy=emptyNightBook(),book:NightBook=structuredClone(existing);
  for(const r of [...rounds].sort((a,b)=>a.at-b.at)){
    if(book.roundNights[r.roundId])continue;
    if(r.nightId){
      const found=book.nights.find(n=>n.id===r.nightId);
      if(found){found.startedAt=Math.min(found.startedAt,r.at);found.lastActivityAt=Math.max(found.lastActivityAt,r.at);}
      else book.nights.push({id:r.nightId,startedAt:r.at,lastActivityAt:r.at});
      book.roundNights[r.roundId]=r.nightId;
    }else legacy=bindRound(legacy,r.roundId,r.at,`legacy-${r.roundId}`);
  }
  book={...book,nights:[...book.nights,...legacy.nights],roundNights:{...legacy.roundNights,...book.roundNights},activeNightId:book.activeNightId??legacy.activeNightId};
  if(!existing.activeNightId)book.activeNightId=[...book.nights].filter(n=>n.endedAt===undefined).sort((a,b)=>b.lastActivityAt-a.lastActivityAt)[0]?.id??null;
  for(const s of sessions)if(!book.roundNights[s.roundId]){
    const id=`recovered-${s.roundId}`,at=Math.min(now,s.at??now);
    book.nights.push({id,startedAt:at,lastActivityAt:at,endedAt:at,endReason:'legacy'});
    book.roundNights[s.roundId]=id;
  }
  // A local book has one active party. Imported parallel histories are archives,
  // not dormant nights that can reappear after the current night is ended.
  book.nights=book.nights.map(n=>n.id!==book.activeNightId&&n.endedAt===undefined?{
    ...n,endedAt:Math.min(now,n.lastActivityAt+NIGHT_IDLE_MS),
    endReason:now-n.lastActivityAt>=NIGHT_IDLE_MS?'idle':'legacy',
  }:n);
  return expireNight(book,now);
}
