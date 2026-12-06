import { imposter, seededRng, type ImposterState, type Player } from '@party-night/engine';
import type { ContentLang as Lang } from '@party-night/content';
import { selectPack,type Pack } from '@party-night/content';
import type { ImposterSetup, Level } from '@/lib/store';

export function categoriesFor(lang: Lang, level: Level): string[] {
  const pack = selectPack(lang, level);
  if (!pack) return [];
  return [...new Set(pack.items.map(i => i.category))];
}

export function packSize(lang: Lang, level: Level, category: string) {
  const pack = selectPack(lang, level);
  if (!pack) return 0;
  return category === 'all' ? pack.items.length : pack.items.filter(i => i.category === category).length;
}

export function maxImposters(n: number) { return Math.max(1, Math.ceil(n / 2) - 1); }

/** Picks a word outside the engine with a seeded RNG, then hands it to the engine. */
export function buildRound(setup: ImposterSetup, players: Player[],remotePack?:Pack): ImposterState {
  const pack = remotePack??selectPack(setup.contentLang, setup.level);
  if (!pack || pack.items.length === 0) throw new Error('EMPTY_PACK');
  let pool = setup.category === 'all' ? pack.items : pack.items.filter(i => i.category === setup.category);
  if (pool.length === 0) pool = pack.items;
  const seed = Date.now();
  const rng = seededRng(seed);
  const item = pool[Math.floor(rng() * pool.length)]!;
  const roundId = `imp-${seed.toString(36)}-${Math.floor(rng() * 1e9).toString(36)}`;
  const imposters = Math.min(setup.imposters, maxImposters(players.length));
  return imposter.createState(
    { roundId, word: item.word, hint: item.hint, category: item.category, imposters, showHint: setup.showHint, discussionSeconds: setup.discussionSeconds },
    players,
    seededRng(seed ^ 0x5bd1e995),
  );
}
