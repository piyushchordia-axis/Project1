export type Lang = 'en' | 'hi' | 'hinglish';
export type RNG = () => number;
export interface Player { id: string; name: string; emoji: string; color: string }
export type Viewer = string;
export interface Context { actor: Viewer; now: number }
export interface StatEvent {
  id:string;roundId:string;gameId:string;playerId:string;
  type:'win'|'votes_received'|'fastest_answer'|'successful_bluff'|'correct_answer'|'score'|'performance_score';
  value:number;
}
export interface GameMeta {
  id: string; family: string; minPlayers: number; maxPlayers: number;
  modes: ('pass' | 'room')[];
  duration?:number;energy?:'chill'|'loud'|'brainy';minimumAge?:number;
  phonesNeeded?:'one'|'everyone';internetNeeded?:boolean;
}
export interface GameModule<S, A, C, V> {
  meta: GameMeta;
  createState(config: C, players: Player[], rng: RNG): S;
  reduce(state: S, action: A, ctx: Context): S;
  viewFor(state: S, viewer: Viewer): V;
  result(state: S): Record<string, number> | null;
  events?(state:S):StatEvent[];
}
export function seededRng(seed: number): RNG {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(items: readonly T[], rng: RNG): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}
