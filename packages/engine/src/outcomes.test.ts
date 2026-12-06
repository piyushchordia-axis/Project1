import { describe, expect, it } from 'vitest';
import { normalizeOutcome,validOutcome } from './outcomes';
import { bindRound, emptyNightBook, endNight, expireNight, NIGHT_IDLE_MS, nightActivity } from './nights';
const entries = [1000, 1000, 500, 100].map((points, i) => ({ id: `p${i}`, points }));
describe('normalized placement points', () => {
  it('uses competition ranks while leaving raw scores unchanged', () => {
    const result = normalizeOutcome({ game: 'quiz', entries, live: true });
    expect(result.placements.map(p => [p.rank, p.points])).toEqual([[1, 10], [1, 10], [3, 4], [4, 1]]);
    expect(entries[0]!.points).toBe(1000);
  });
  it('ranks teams before expanding member points', () => {
    const result = normalizeOutcome({ game: 'charades', entries, teams: { p0: 'A', p1: 'A', p2: 'B', p3: 'C' }, live: true });
    expect(result.placements.map(p => p.points)).toEqual([10, 10, 6, 4]);
  });
  it('ranks Rummy lowest first and tournament placements explicitly', () => {
    expect(normalizeOutcome({ game: 'rummy', entries, live: true }).placements.map(p => p.points)).toEqual([4, 4, 6, 10]);
    expect(normalizeOutcome({ game: 'handcricket', entries, ranks: { p0: 1, p1: 2, p2: 3, p3: 3 } }).placements.map(p => p.points)).toEqual([10, 6, 4, 4]);
  });
  it('never makes participation a win or invents legacy placements', () => {
    expect(validOutcome({version:1,basis:'participation',placements:[{playerId:'p0',rank:1,points:10,win:true}]},['p0'])).toBe(false);
    for (const game of ['tod', 'nhie', 'wyr', 'ulta', 'santa', 'parcel']) {
      expect(normalizeOutcome({ game, entries, live: true }).placements.every(p => p.points === 1 && !p.win && !p.rank)).toBe(true);
    }
    expect(normalizeOutcome({ game: 'charades', entries }).basis).toBe('legacy-participation');
    const migrated = normalizeOutcome({ game: 'quiz', entries, winner: 'p0' });
    expect(migrated.placements.map(p => p.rank)).toEqual([1, undefined, undefined, undefined]);
  });
});
describe('canonical nights', () => {
  it('starts on a game, closes after 12 idle hours, and never moves a resumed round', () => {
    let book = bindRound(emptyNightBook(), 'r1', 100, 'night1');
    book = nightActivity(book, 'r1', 200);
    expect(expireNight(book, 199 + NIGHT_IDLE_MS).activeNightId).toBe('night1');
    book = expireNight(book, 200 + NIGHT_IDLE_MS);
    expect(book.activeNightId).toBeNull();
    book = bindRound(book, 'r2', 300 + NIGHT_IDLE_MS, 'night2');
    book = bindRound(book, 'r1', 400 + NIGHT_IDLE_MS, 'never');
    expect(book.roundNights.r1).toBe('night1');
    expect(book.activeNightId).toBe('night2');
    expect(endNight(book, 500 + NIGHT_IDLE_MS).nights).toHaveLength(2);
  });
});
