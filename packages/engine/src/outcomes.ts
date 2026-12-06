import type { StatEvent } from './types';

/** Tonight points are independent of the game's raw score scale. */
export const TONIGHT_POINTS = { first: 10, second: 6, third: 4, participation: 1 };
export interface Placement { playerId: string; rank?: number; points: number; win: boolean }
export interface RoundOutcome {
  version: 1;
  basis: 'individual' | 'team' | 'tournament' | 'participation' | 'legacy-evidence' | 'legacy-participation';
  placements: Placement[];
}
export interface OutcomeSource {
  game: string; entries: { id: string; points: number }[];
  stats?: StatEvent[]; winner?: string;
  teams?: Record<string, string>;
  ranks?: Record<string, number>;
  /** Only live completion adapters may infer placements from known game rules. */
  live?: boolean;
}
const NONCOMPETITIVE = new Set(['tod', 'nhie', 'wyr', 'parcel', 'ulta', 'santa', 'luckydraw']);
// These saved formats have a documented individual score ordering without missing team membership.
const LEGACY_INDIVIDUAL = new Set(['quiz','rmcs','rummy','judgement','poker','teenpatti','ttal','npat','scorekeeper']);
const SCORED = new Set(['imposter', 'jasoos', 'mafia', 'rmcs', 'wink', 'charades', 'sarpephone', 'matbolna', 'emoji', 'antakshari', 'dhamaka', 'hotseat', 'mlt', 'ttal', 'quiz', 'npat', 'draw', 'tambola', 'poker', 'teenpatti', 'freeze', 'jhootha', 'punchline', 'kitna', 'nakli', 'handcricket', 'ekminute', 'gunguna', 'mystery', 'judgement', 'rummy', 'gully', 'scorekeeper']);
const pointsAt = (rank?: number) => rank === 1 ? TONIGHT_POINTS.first : rank === 2 ? TONIGHT_POINTS.second : rank === 3 ? TONIGHT_POINTS.third : TONIGHT_POINTS.participation;

/** Competition ranking: 1,1,3, not dense ranking. Team units are ranked before expansion. */
export function normalizeOutcome(source: OutcomeSource): RoundOutcome {
  const { entries, game } = source;
  if (new Set(entries.map(p => p.id)).size !== entries.length || entries.some(p => !Number.isFinite(p.points))) throw Error('Invalid outcome participants');
  const ids = new Set(entries.map(p => p.id));
  const knownWinners = new Set([
    ...(source.stats ?? []).filter(e => e.type === 'win' && e.value > 0).map(e => e.playerId),
    ...(source.winner ?? '').split(','),
  ].filter(id => ids.has(id)));
  let basis: RoundOutcome['basis'] = 'participation';
  let ranks: Record<string, number> = Object.create(null);
  if (source.ranks) {
    for (const [id, rank] of Object.entries(source.ranks)) {
      if (!ids.has(id) || !Number.isInteger(rank) || rank < 1) throw Error('Invalid placement');
      ranks[id] = rank;
    }
    basis = 'tournament';
  } else if(!source.live&&knownWinners.size){
    for(const id of knownWinners)ranks[id]=1;
    basis='legacy-evidence';
  } else if (!NONCOMPETITIVE.has(game) && SCORED.has(game) && (source.live || source.teams || LEGACY_INDIVIDUAL.has(game))) {
    const teams = source.teams ?? (source.live && ['imposter','jasoos','mafia','nakli','wink'].includes(game)
      ? Object.fromEntries(entries.map(p=>[p.id,String(p.points)])) : undefined);
    const units = new Map<string, { ids: string[]; score: number }>();
    for (const p of entries) {
      const key = teams?.[p.id] ?? p.id;
      const unit = units.get(key);
      // Team engines retain the same team score on every teammate, not a summed score.
      if (unit) { if (unit.score !== p.points) throw Error('Inconsistent team result'); unit.ids.push(p.id); }
      else units.set(key, { ids: [p.id], score: p.points });
    }
    const ordered = [...units.values()].sort((a, b) => game === 'rummy' ? a.score - b.score : b.score - a.score);
    for (const unit of ordered) {
      const rank = 1 + ordered.filter(other => game === 'rummy' ? other.score < unit.score : other.score > unit.score).length;
      for (const id of unit.ids) ranks[id] = rank;
    }
    basis = teams ? 'team' : 'individual';
  } else if (knownWinners.size) {
    // Known winners survive migration; unknown runner-up ranks are never invented.
    for (const id of knownWinners) ranks[id] = 1;
    basis = 'legacy-evidence';
  } else if (!source.live) basis = 'legacy-participation';
  if (NONCOMPETITIVE.has(game)||(source.winner===''&&entries.every(p=>p.points===0))) { ranks = Object.create(null); basis = source.live ? 'participation' : 'legacy-participation'; }
  return {
    version: 1, basis,
    placements: entries.map(p => ({
      playerId: p.id, ...(ranks[p.id] !== undefined ? { rank: ranks[p.id] } : {}),
      points: pointsAt(ranks[p.id]),
      win: ranks[p.id] === 1 && (source.live === true || LEGACY_INDIVIDUAL.has(game) || knownWinners.has(p.id) || !!source.ranks),
    })),
  };
}

/** Reject malformed imported normalized records rather than corrupting Tonight. */
export function validOutcome(value: unknown, ids: string[]): value is RoundOutcome {
  if (!value || typeof value !== 'object') return false;
  const v = value as RoundOutcome;
  return v.version === 1 && ['individual', 'team', 'tournament', 'participation', 'legacy-evidence', 'legacy-participation'].includes(v.basis)
    && Array.isArray(v.placements) && v.placements.length === ids.length
    && new Set(v.placements.map(p => p.playerId)).size === ids.length
    && (!['participation','legacy-participation'].includes(v.basis)||v.placements.every(p=>p.rank===undefined&&!p.win))
    && v.placements.every(p => ids.includes(p.playerId) && (p.rank === undefined || (Number.isInteger(p.rank) && p.rank >= 1))
      && p.points === pointsAt(p.rank) && typeof p.win === 'boolean' && (!p.win || p.rank === 1));
}
