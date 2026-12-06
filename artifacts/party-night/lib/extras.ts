import { analytics } from '@/lib/analytics';
import { router } from 'expo-router';
import { AppState } from 'react-native';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { partyGames, normalizeOutcome, type GameMeta, type Player, type StatEvent } from '@party-night/engine';
import { GAMES } from '@/lib/i18n';
import type { RoundRecord } from '@/lib/store';

/** Games the lineup can recommend: everything installed except draw-only Santa. */
export function lineupCatalog(): GameMeta[] {
  return Object.values(partyGames).map(g => g.meta).filter(m => m.id !== 'santa');
}
const M7_NAMES: Record<string, string> = { nakli: 'Nakli Artist', ulta: 'Ulta Pulta', handcricket: 'Hand Cricket', ekminute: 'Ek Minute', gunguna: 'Gunguna', mystery: 'Mystery Night', santa: 'Secret Santa', luckydraw: 'Lucky Draw', judgement: 'Judgement', rummy: 'Rummy', gully: 'Gully Cricket' };
export const gameLabel = (id: string) => GAMES.find(g => g.id === id)?.name ?? M7_NAMES[id] ?? id;

/** Opens a game the same way the lineup does (single source: lineupHref). */
export function launchGame(id: string, mode: 'pass' | 'room') {
  // Lazy require avoids an import cycle (lineupFlow imports gameLabel from here).
  const { lineupHref } = require('@/lib/lineupFlow') as typeof import('@/lib/lineupFlow');
  analytics.track('mode_selected', { gameId: id.slice(0, 24), mode });
  router.push(lineupHref({ gameId: id, mode }));
}

/** Points-only round for Tonight with explicit win events (so lowest-total-wins scorers stay correct). */
export function scorerRound(game: string, roundId: string, players: Player[], points: Record<string, number>, winners: string[],teams?:Record<string,string>): RoundRecord {
  const stats: StatEvent[] = winners.map(pid => ({ id: `${roundId}:win:${pid}`, roundId, gameId: game, playerId: pid, type: 'win', value: 1 }));
  for (const p of players) if (Number.isFinite(points[p.id])) stats.push({ id: `${roundId}:score:${p.id}`, roundId, gameId: game, playerId: p.id, type: 'score', value: points[p.id]! });
  const entries=players.map(p=>({...p,points:points[p.id]??0}));
  return { roundId, game, at: Date.now(), winner: winners.join(','), entries, stats,outcome:normalizeOutcome({game,entries,stats,teams,live:true}) };
}

/* ---------- Sound board: 8 original synthesized clips (scripts/gen-soundboard.mjs) ---------- */
export const PADS = ['drumroll', 'applause', 'buzzer', 'trombone', 'airhorn', 'suspense', 'tada', 'crickets'] as const;
export type Pad = typeof PADS[number];
const SOURCES: Record<Pad, number> = {
  drumroll: require('@/assets/sounds/board/drumroll.wav'), applause: require('@/assets/sounds/board/applause.wav'),
  buzzer: require('@/assets/sounds/board/buzzer.wav'), trombone: require('@/assets/sounds/board/trombone.wav'),
  airhorn: require('@/assets/sounds/board/airhorn.wav'), suspense: require('@/assets/sounds/board/suspense.wav'),
  tada: require('@/assets/sounds/board/tada.wav'), crickets: require('@/assets/sounds/board/crickets.wav'),
};
const players: Partial<Record<Pad, AudioPlayer>> = {};
export function playPad(pad: Pad, muted: boolean) {
  if (muted) return false;
  try {
    const p = players[pad] ?? (players[pad] = createAudioPlayer(SOURCES[pad]));
    p.seekTo(0); p.play(); return true;
  } catch { return false; }
}
export function stopPads() { for (const p of Object.values(players)) { try { p?.pause(); } catch { /* ignore */ } } }
AppState.addEventListener('change', s => { if (s !== 'active') stopPads(); });

/** Unsaved pack handed from AI drafts / imports to the editor (never persisted until Save). */
export const packDraft: { current: import('@party-night/engine').CustomPack | null; mock: boolean; message: string } = { current: null, mock: false, message: '' };
export function nightIdFor(roundIds: string[]) {
  let h = 5381; for (const ch of [...roundIds].sort().join('|')) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return `night-${(h >>> 0).toString(36)}-${roundIds.length}`;
}
