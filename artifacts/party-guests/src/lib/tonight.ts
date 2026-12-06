import type { PartyRoomSnapshot,RoomPlayer } from '@workspace/api-client-react';
export function leaderboardPeople(snap:PartyRoomSnapshot){
  const people=new Map<string,RoomPlayer>();
  for(const p of [...snap.ledger.flatMap(r=>r.players??[]),...snap.players]){const id=p.personId??p.id;people.set(id,{...p,id});}
  return [...people.values()];
}

export interface TonightTotals { points: Record<string, number>; wins: Record<string, number>; scored: number; participationOnly: string[]; legacy: string[] }

/** Normalized tonight totals: current night only, outcome points per game — never raw scores summed across games. */
export function tonightTotals(snap: PartyRoomSnapshot): TonightTotals {
  const points: Record<string, number> = {}, wins: Record<string, number> = {};
  const participationOnly: string[] = [];
  let scored = 0;
  for (const r of snap.ledger) {
    if (snap.nightId && r.nightId && r.nightId !== snap.nightId) continue;
    if (snap.nightId && !r.nightId) continue;
    const o = r.outcome;
    if (!o) { participationOnly.push(r.roundId); continue; }
    const participation = o.basis === 'participation' || o.basis === 'legacy-participation';
    if (participation) participationOnly.push(r.roundId);
    scored++;
    for (const p of o.placements) {
      const person=r.players?.find(person=>person.id===p.playerId);
      const id=person?.personId??p.playerId;
      points[id] = (points[id] ?? 0) + p.points;
      // Participation is +1 per member, never a victory.
      if (p.win && !participation) wins[id] = (wins[id] ?? 0) + 1;
    }
  }
  const legacy = snap.ledger.filter(r => participationOnly.includes(r.roundId) && (!r.outcome || r.outcome.basis === 'legacy-participation')).map(r => r.roundId);
  return { points, wins, scored, participationOnly, legacy };
}

export function tonightRows(snap: PartyRoomSnapshot) {
  if (!snap.nightId) return snap.ledger;
  return snap.ledger.filter(r => r.nightId === snap.nightId);
}
