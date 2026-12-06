import { M7_PLAYERS, M7_ROOM, m7Copy, type M7Id } from '../../../../packages/tokens/src/m7-copy';
import type { GameInfo, Tri } from './i18n';
// Literal list (not imported) to avoid a circular-init with i18n.ts.
const UI_LANGS = ['en', 'hi', 'hinglish', 'mr', 'gu', 'ta', 'te', 'bn'] as const;

/** Milestone 7 room games, built from the shared three-language copy. */
/** Lazy per-language getters: regional dictionaries load on demand. */
const pick = (id: M7Id, k: 'name' | 'tag' | 'rules') => {
  const o = {} as Tri;
  for (const l of UI_LANGS) Object.defineProperty(o, l, { get: () => m7Copy(l).games[id][k], enumerable: true });
  return o;
};
const TIMER: Partial<Record<M7Id, [number, number, number]>> = { nakli: [15, 120, 45], ulta: [30, 240, 90] };
export const M7_GAMES: GameInfo[] = M7_ROOM.map(id => ({
  id, family: 'expansion', min: id === 'handcricket' ? 2 : M7_PLAYERS[id][0], max: M7_PLAYERS[id][1],
  name: pick(id, 'name'), blurb: pick(id, 'tag'), rules: pick(id, 'rules'), ...(TIMER[id] ? { timer: TIMER[id] } : {}),
}));
