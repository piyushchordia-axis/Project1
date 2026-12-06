import type { Context, GameMeta, GameModule, Player, RNG } from './types';
import { shuffled } from './types';
import {recommendationMeta} from './lineup';
export interface ImposterConfig {
  roundId: string; word: string; hint: string; category: string;
  imposters: number; showHint: boolean; discussionSeconds: number;
}
export type Phase = 'handoff' | 'clues' | 'discussion' | 'vote' | 'guess' | 'results';
export interface ImposterState {
  config: ImposterConfig; players: Player[]; imposterIds: string[];
  phase: Phase; revealed: string[]; clueIndex: number;
  votes: Record<string, string>; caughtIds: string[]; guessIndex: number;
  winner: 'players' | 'imposters' | null; deadline: number | null;
}
export type ImposterAction =
  | { type: 'acknowledge'; playerId: string }
  | { type: 'nextClue' }
  | { type: 'startVote' }
  | { type: 'vote'; playerId: string; targetId: string }
  | { type: 'guess'; playerId: string; word: string };
export interface ImposterView {
  phase: Phase; players: Player[]; currentPlayerId: string | null;
  word?: string; role?: 'player' | 'imposter'; hint?: string; category: string;
  votesCast: number; deadline: number | null; winner: ImposterState['winner'];
  imposterIds?: string[]; votes?: Record<string, string>; caughtIds?: string[];
}
export const meta: GameMeta = recommendationMeta({ id: 'imposter', family: 'secret', minPlayers: 3, maxPlayers: 15, modes: ['pass', 'room'] });
export function createState(config: ImposterConfig, players: Player[], rng: RNG): ImposterState {
  if (players.length < 3 || players.length > 15) throw new Error('Imposter needs 3–15 players');
  if (new Set(players.map(p => p.id)).size !== players.length || players.some(p => !p.id || p.id === 'host' || p.id === 'table')) throw new Error('Invalid player IDs');
  if (!Number.isInteger(config.imposters) || config.imposters < 1 || config.imposters >= players.length / 2) throw new Error('Imposters must be fewer than half the players');
  if (!config.word.trim() || !config.roundId || !Number.isFinite(config.discussionSeconds) || config.discussionSeconds < 0) throw new Error('Invalid round configuration');
  return { config: { ...config }, players: players.map(p => ({ ...p })), imposterIds: shuffled(players, rng).slice(0, config.imposters).map(p => p.id), phase: 'handoff', revealed: [], clueIndex: 0, votes: {}, caughtIds: [], guessIndex: 0, winner: null, deadline: null };
}
function requireHost(ctx: Context) { if (ctx.actor !== 'host') throw new Error('Host action only'); }
function requirePlayer(state: ImposterState, id: string, ctx: Context) {
  if (!state.players.some(p => p.id === id) || (ctx.actor !== id && ctx.actor !== 'host')) throw new Error('Invalid actor');
}
export function reduce(state: ImposterState, action: ImposterAction, ctx: Context): ImposterState {
  if (state.phase === 'results') throw new Error('Round already finished');
  switch (action.type) {
    case 'acknowledge': {
      requirePlayer(state, action.playerId, ctx);
      if (state.phase !== 'handoff' || state.players[state.revealed.length]?.id !== action.playerId) throw new Error('Not this player’s turn');
      const revealed = [...state.revealed, action.playerId];
      return { ...state, revealed, phase: revealed.length === state.players.length ? 'clues' : 'handoff' };
    }
    case 'nextClue': {
      requireHost(ctx);
      if (state.phase !== 'clues') throw new Error('Not the clue round');
      const clueIndex = state.clueIndex + 1;
      return { ...state, clueIndex, phase: clueIndex === state.players.length ? 'discussion' : 'clues', deadline: clueIndex === state.players.length ? ctx.now + state.config.discussionSeconds * 1000 : null };
    }
    case 'startVote': {
      requireHost(ctx);
      if (state.phase !== 'discussion') throw new Error('Discussion has not started');
      return { ...state, phase: 'vote', deadline: null };
    }
    case 'vote': {
      requirePlayer(state, action.playerId, ctx);
      if (state.phase !== 'vote' || state.players[Object.keys(state.votes).length]?.id !== action.playerId || state.votes[action.playerId]) throw new Error('Not this voter’s turn');
      if (!state.players.some(p => p.id === action.targetId) || action.targetId === action.playerId) throw new Error('Choose another player');
      const votes = { ...state.votes, [action.playerId]: action.targetId };
      if (Object.keys(votes).length !== state.players.length) return { ...state, votes };
      const counts = state.players.map(p => ({ id: p.id, n: Object.values(votes).filter(v => v === p.id).length }));
      const max = Math.max(...counts.map(c => c.n));
      const leaders = counts.filter(c => c.n === max);
      // A tied accusation catches nobody. Multiple imposters must all be caught
      // across the same group accusation; the top N uniquely ranked votes count.
      const ranked = counts.filter(c => c.n > 0).sort((a, b) => b.n - a.n);
      const n = state.imposterIds.length;
      const boundaryTied = n < ranked.length && ranked[n - 1]?.n === ranked[n]?.n;
      const accused = n === 1 ? (leaders.length === 1 ? [leaders[0]!.id] : []) : (boundaryTied ? [] : ranked.slice(0, n).map(c => c.id));
      const caughtIds = accused.filter(id => state.imposterIds.includes(id));
      const allCaught = caughtIds.length === n;
      return { ...state, votes, caughtIds, phase: allCaught ? 'guess' : 'results', winner: allCaught ? null : 'imposters' };
    }
    case 'guess': {
      requirePlayer(state, action.playerId, ctx);
      if (state.phase !== 'guess' || state.caughtIds[state.guessIndex] !== action.playerId) throw new Error('Not this imposter’s guess');
      const normalise = (v: string) => v.normalize('NFKC').trim().toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
      const correct = normalise(action.word) === normalise(state.config.word);
      if (!action.word.trim()) throw new Error('Enter a guess');
      const guessIndex = state.guessIndex + 1;
      const finished = correct || guessIndex === state.caughtIds.length;
      return { ...state, guessIndex, phase: finished ? 'results' : 'guess', winner: finished ? (correct ? 'imposters' : 'players') : null };
    }
    default: throw new Error('Unknown game action');
  }
}
export function viewFor(state: ImposterState, viewer: string): ImposterView {
  const currentPlayerId = state.phase === 'handoff' ? state.players[state.revealed.length]?.id
    : state.phase === 'clues' ? state.players[state.clueIndex]?.id
    : state.phase === 'vote' ? state.players[Object.keys(state.votes).length]?.id
    : state.phase === 'guess' ? state.caughtIds[state.guessIndex] : null;
  const view: ImposterView = { phase: state.phase, players: state.players.map(p => ({ ...p })), category: state.config.category, currentPlayerId: currentPlayerId ?? null, votesCast: Object.keys(state.votes).length, deadline: state.deadline, winner: state.winner };
  if (state.phase === 'handoff' && viewer === currentPlayerId) {
    const imposter = state.imposterIds.includes(viewer);
    view.role = imposter ? 'imposter' : 'player';
    if (!imposter) view.word = state.config.word;
    if (imposter && state.config.showHint) view.hint = state.config.hint;
  }
  // Guessing imposters can be named publicly only once voting has finished.
  if (state.phase === 'guess') view.caughtIds = [...state.caughtIds];
  if (state.phase === 'results') {
    view.word = state.config.word;
    view.imposterIds = [...state.imposterIds];
    view.votes = { ...state.votes };
    view.caughtIds = [...state.caughtIds];
  }
  return view;
}
export function result(state: ImposterState): Record<string, number> | null {
  if (state.phase !== 'results') return null;
  return Object.fromEntries(state.players.map(p => [p.id, (state.imposterIds.includes(p.id) === (state.winner === 'imposters')) ? 10 : 0]));
}
export const imposter: GameModule<ImposterState, ImposterAction, ImposterConfig, ImposterView> = { meta, createState, reduce, viewFor, result };
