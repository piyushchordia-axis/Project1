import type { GameMeta, GameModule, Player, RNG,StatEvent } from './types';
import { shuffled } from './types';
import type {ExpansionState,ExpansionView} from './expansion-types';
import {recommendationMeta} from './lineup';

/** Common serializable boundary shared by the mobile host and room server. */
export interface GameItem {
  id: string; text: string; answer?: string; banned?: string[]; category?: string;
  options?: string[]; correct?: number; roles?: string[];
  reviewStatus?:'needs fact check'|'needs native review';supplies?:string[];
}
export interface PartyConfig {
  roundId: string; items: GameItem[]; seconds: number; rounds: number;
  teams?: Record<string, string>; detective?: boolean; lives?: number;
  lang?:'en'|'hi'|'hinglish'|'mr'|'gu'|'ta'|'te'|'bn'; mafia?:number; doctor?:boolean; jester?:boolean;
  buyIn?:number; boot?:number; blindLevels?:{small:number;big:number;seconds:number}[];
  starIds?:string[];
  solo?:boolean;steps?:number;availableItems?:string[];activeIds?:string[];
  exclusions?:Record<string,string[]>;wishHints?:Record<string,string>;
}
export interface PartyAction {
  type: string; playerId?: string; targetId?: string; text?: string; value?: number;
}
export interface PartyState {
  gameId: string; config: PartyConfig; players: Player[]; phase: string;
  deck: GameItem[]; roles: Record<string, string>; secretId: string;
  index: number; turn: number; round: number; deadline: number | null;
  revealed: string[]; out: string[]; scores: Record<string, number>;
  votes: Record<string, string>; log: string[]; winner: string | null;
  nomineeId?:string;
  writing?:WritingData;
  statEvents?:StatEvent[];
  fuses: number[]; lives: Record<string, number>;
  answers?: Record<string,string[]>; choices?: Record<string,number>; letter?: string;
  called?: number[]; tickets?: Record<string,(number|null)[][]>; claims?: Record<string,string>;
  night?: Record<string,string>; correctIds?: string[];
  tracker?:TrackerData;
  expansion?:ExpansionState;
}
export interface TrackerData {buyIns:Record<string,number>;stacks:Record<string,number>;committed:Record<string,number>;seen:string[];level:number;boot:number}
export interface PartyView {
  gameId: string; roundId: string; players: Player[]; phase: string;
  currentPlayerId: string | null; round: number; rounds: number;
  deadline: number | null; scores: Record<string, number>; out: string[];
  category?: string; prompt?: string; options?: string[];
  nomineeId?:string;
  secret?: { role?: string; text?: string; banned?: string[] };
  revealed: string[]; votesCast: number; votes?: Record<string, string>;
  log: string[]; winner: string | null; lives: Record<string, number>;
  tally?: Record<string,number>; statements?: string[]; answers?: Record<string,string[]>;
  letter?: string; called?: number[]; ticket?: (number|null)[][]; claims?: Record<string,string>;
  choice?: number; correctIds?: string[];
  responses?:{id:string;text:string;authors?:string[];truth?:boolean}[];
  submitted?:boolean;ownResponseId?:string;myBallot?:string;submittedCount?:number;guessedCount?:number;
  starIds?:string[];myAnswer?:string;myGuesses?:Record<string,string>;starAnswers?:Record<string,string>;
  tracker?:TrackerData; pots?:{amount:number;eligible:string[]}[];
  expansion?:ExpansionView;
}
export type PartyGame = GameModule<PartyState, PartyAction, PartyConfig, PartyView>;
export interface WritingData {
  submissions:Record<string,string>;ballots:Record<string,string>;voteTimes:Record<string,number>;
  responses:{id:string;text:string;authors:string[];truth:boolean}[];
  guesses:Record<string,Record<string,string>>;starIds:string[];removed:string[];
  order:number[][];anonymousIds:string[][];startedAt:number;
  roundStats:{type:'successful_bluff'|'votes_received'|'correct_answer'|'fastest_answer';playerId:string;value:number;round:number}[];
}
export function metadata(id: string, family: string, minPlayers: number, maxPlayers = 20, room = false): GameMeta {
  return recommendationMeta({ id, family, minPlayers, maxPlayers, modes: room ? ['pass', 'room'] : ['pass'] });
}
export function initial(meta: GameMeta, config: PartyConfig, players: Player[], rng: RNG): PartyState {
  if (players.length < meta.minPlayers || players.length > meta.maxPlayers) throw new Error(`Choose ${meta.minPlayers}–${meta.maxPlayers} players`);
  if (new Set(players.map(p => p.id)).size !== players.length || players.some(p => ['host','table'].includes(p.id))) throw new Error('Invalid player identities');
  if (!config.roundId || !Number.isFinite(config.seconds) || config.seconds < 5 || !Number.isInteger(config.rounds) || config.rounds < 1 || config.rounds > 30) throw new Error('Invalid round settings');
  return {
    gameId: meta.id, config: { ...config }, players: players.map(p => ({ ...p })), phase: 'ready',
    deck: shuffled(config.items, rng), roles: {}, secretId: '', index: 0, turn: 0, round: 1,
    deadline: null, revealed: [], out: [], scores: Object.fromEntries(players.map(p => [p.id, 0])),
    votes: {}, log: [], winner: null, fuses: [], lives: Object.fromEntries(players.map(p => [p.id, config.lives ?? 3])),
  };
}
export function clone(s: PartyState): PartyState {
  return { ...s, roles: { ...s.roles }, revealed: [...s.revealed], out: [...s.out], scores: { ...s.scores }, votes: { ...s.votes }, log: [...s.log], lives: { ...s.lives },
    ...(s.answers?{answers:Object.fromEntries(Object.entries(s.answers).map(([k,v])=>[k,[...v]]))}:{}),
    ...(s.choices?{choices:{...s.choices}}:{}),...(s.called?{called:[...s.called]}:{}),...(s.claims?{claims:{...s.claims}}:{}),
    ...(s.night?{night:{...s.night}}:{}),...(s.correctIds?{correctIds:[...s.correctIds]}:{}),
    ...(s.statEvents?{statEvents:s.statEvents.map(e=>({...e}))}:{}),
    ...(s.tracker?{tracker:{...s.tracker,buyIns:{...s.tracker.buyIns},stacks:{...s.tracker.stacks},committed:{...s.tracker.committed},seen:[...s.tracker.seen]}}:{}),
    ...(s.writing?{writing:{...s.writing,submissions:{...s.writing.submissions},ballots:{...s.writing.ballots},voteTimes:{...s.writing.voteTimes},responses:s.writing.responses.map(r=>({...r,authors:[...r.authors]})),guesses:Object.fromEntries(Object.entries(s.writing.guesses).map(([id,g])=>[id,{...g}])),starIds:[...s.writing.starIds],removed:[...s.writing.removed],order:s.writing.order.map(r=>[...r]),anonymousIds:s.writing.anonymousIds.map(r=>[...r]),roundStats:s.writing.roundStats.map(e=>({...e}))}}:{}) };
}
export function check(ok: unknown, message = 'Action is not allowed'): asserts ok {
  if (!ok) throw new Error(message);
}
export function isPlayer(s: PartyState, id: string) { return s.players.some(p => p.id === id); }
export function actor(s: PartyState, who: string, expected?: string) {
  check(who === 'host' || (isPlayer(s, who) && (!expected || who === expected)), 'Not your turn');
}
export function host(who: string) { check(who === 'host', 'Only the host can do that'); }
export function current(s: PartyState): Player { return s.players[s.turn % s.players.length]!; }
export function item(s: PartyState): GameItem { const i = s.deck[s.index % s.deck.length]; check(i, 'This pack is empty'); return i; }
export function normalize(text: string) { return text.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ''); }
export function baseView(s: PartyState): PartyView {
  return {
    gameId: s.gameId, roundId: s.config.roundId, players: s.players.map(p=>({...p})), phase: s.phase,
    currentPlayerId: s.phase === 'results' ? null : current(s).id, round: s.round, rounds: s.config.rounds,
    deadline: s.deadline, scores: { ...s.scores }, out: [...s.out], revealed: [...s.revealed],
    votesCast: Object.keys(s.votes).length, log: [...s.log], winner: s.winner, lives: { ...s.lives },
  };
}
export function points(s: PartyState) { return s.phase === 'results' ? { ...s.scores } : null; }
export function finish(s: PartyState, winners: string[]) {
  s.phase = 'results'; s.deadline = null; s.winner = winners.join(',');
  for (const p of s.players) s.scores[p.id] = winners.includes(p.id) ? 10 : 0;
}
export function requirePack(s: PartyState) { check(s.deck.length > 0, 'No content in this pack'); }
