import { describe, expect, it } from 'vitest';
import { advanceBracket, createBracket, getGame, seededRng } from '@party-night/engine';
import { knockoutMatchState, type Knockout } from './cricket-knockout';

describe('native knockout configuration factory', () => {
  it('creates initial, retried and subsequent matches with valid settings and a separate 3s deadline', () => {
    const players = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, emoji: '', color: '' }));
    let ko: Knockout = { id: 'tournament', players, bracket: createBracket(players, seededRng(3)), index: 0, attempt: 0 };
    const game = getGame('handcricket');
    for (let i = 0; i < 3; i++) {
      const state = knockoutMatchState(ko, [], 'en', seededRng(4));
      expect(state.config.seconds).toBeGreaterThanOrEqual(5);
      expect(game.reduce(state, { type: 'start' }, { actor: 'host', now: 100 }).deadline).toBe(3100);
      expect(knockoutMatchState({ ...ko, attempt: 1 }, [], 'en', seededRng(4)).config.roundId).toContain('-x1');
      const match = ko.bracket.matches[ko.index]!;
      const bracket = advanceBracket(ko.bracket, ko.index, match.a);
      if (!bracket.champion) ko = { ...ko, bracket, index: bracket.matches.findIndex(m => !m.winner) };
    }
  });
});
