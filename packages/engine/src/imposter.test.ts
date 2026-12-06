import { describe, expect, it } from 'vitest';
import { imposter, seededRng, shuffled } from './index';
import type { ImposterAction, ImposterState, Player } from './index';
const players: Player[] = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, name: `Player ${i}`, emoji: '', color: '#fff' }));
const config = { roundId: 'round-test', word: 'Pani Puri', hint: 'A snack', category: 'Food', imposters: 1, showHint: true, discussionSeconds: 90 };
const host = { actor: 'host', now: 1000 };
const step = (s: ImposterState, a: ImposterAction) => imposter.reduce(s, a, host);
const make = (seed = 123) => imposter.createState(config, players, seededRng(seed));
function toVote(initial = make()) {
  let s = initial;
  for (const p of s.players) s = step(s, { type: 'acknowledge', playerId: p.id });
  for (const p of s.players) s = step(s, { type: 'nextClue' });
  expect(s.phase).toBe('discussion');
  expect(s.deadline).toBe(91000);
  return step(s, { type: 'startVote' });
}
function accuse(s: ImposterState, target: string) {
  for (const p of s.players) {
    const alternative = s.players.find(x => x.id !== target)!.id;
    s = step(s, { type: 'vote', playerId: p.id, targetId: p.id === target ? alternative : target });
  }
  return s;
}
describe('seeded randomness', () => {
  it('is deterministic, bounded, and does not mutate source arrays', () => {
    const a = seededRng(42), b = seededRng(42);
    for (let i = 0; i < 100; i++) {
      const n = a();
      expect(n).toBe(b()); expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThan(1);
    }
    const values = [1, 2, 3, 4];
    expect(shuffled(values, seededRng(1)).sort()).toEqual(values);
    expect(values).toEqual([1, 2, 3, 4]);
  });
});
describe('Imposter engine', () => {
  it('defines the portable engine contract', () => {
    expect(imposter.meta).toEqual({ id: 'imposter', family: 'secret', minPlayers: 3, maxPlayers: 15, modes: ['pass', 'room'], duration:8,energy:'brainy',minimumAge:12,phonesNeeded:'one',internetNeeded:false });
    expect(imposter.result(make())).toBeNull();
  });
  it('assigns roles deterministically without mutating inputs', () => {
    expect(make()).toEqual(make());
    const s = make();
    expect(s.imposterIds).toHaveLength(1);
    s.players[0]!.name = 'changed';
    expect(players[0]!.name).toBe('Player 0');
  });
  it('validates player counts, IDs, and configuration', () => {
    for (const count of [0, 1, 2, 16]) expect(() => imposter.createState(config, Array.from({ length: count }, (_, i) => ({ ...players[0]!, id: `x${i}` })), seededRng(1))).toThrow();
    expect(() => imposter.createState(config, [players[0]!, players[0]!, players[1]!], seededRng(1))).toThrow();
    expect(() => imposter.createState({ ...config, imposters: 2 }, players, seededRng(1))).toThrow();
    expect(() => imposter.createState({ ...config, imposters: 0 }, players, seededRng(1))).toThrow();
    expect(() => imposter.createState({ ...config, discussionSeconds: -1 }, players, seededRng(1))).toThrow();
  });
  it('rejects illegal, repeated and out-of-order actions', () => {
    const s = make();
    expect(() => step(s, { type: 'acknowledge', playerId: 'p1' })).toThrow();
    expect(() => step(s, { type: 'nextClue' })).toThrow();
    expect(() => step(s, { type: 'startVote' })).toThrow();
    expect(() => step(s, { type: 'vote', playerId: 'p0', targetId: 'p1' })).toThrow();
    expect(() => step(s, { type: 'guess', playerId: 'p0', word: 'test' })).toThrow();
    const one = step(s, { type: 'acknowledge', playerId: 'p0' });
    expect(() => step(one, { type: 'acknowledge', playerId: 'p0' })).toThrow();
    expect(() => step(s, { type: 'nonsense' } as unknown as ImposterAction)).toThrow();
  });
  it('only permits the actor or the local host to acknowledge and vote', () => {
    expect(() => imposter.reduce(make(), { type: 'acknowledge', playerId: 'p0' }, { ...host, actor: 'p1' })).toThrow();
    const s = toVote();
    expect(() => imposter.reduce(s, { type: 'vote', playerId: 'p0', targetId: 'p1' }, { ...host, actor: 'p1' })).toThrow();
  });
  it('does not leak words, roles, hints, or unrevealed votes to host/table/other viewers', () => {
    let s = make();
    for (const p of players) {
      for (const viewer of ['host', 'table', 'outsider', ...players.filter(x => x.id !== p.id).map(x => x.id)]) {
        const v = imposter.viewFor(s, viewer);
        expect(v).not.toHaveProperty('word'); expect(v).not.toHaveProperty('role');
        expect(v).not.toHaveProperty('hint'); expect(v).not.toHaveProperty('votes');
        expect(v).not.toHaveProperty('imposterIds');
        expect(JSON.stringify(v)).not.toContain(config.word);
      }
      const own = imposter.viewFor(s, p.id);
      if (s.imposterIds.includes(p.id)) { expect(own.word).toBeUndefined(); expect(own.hint).toBe(config.hint); expect(own.role).toBe('imposter'); }
      else { expect(own.word).toBe(config.word); expect(own.role).toBe('player'); }
      s = step(s, { type: 'acknowledge', playerId: p.id });
    }
    for (const p of players) s = step(s, { type: 'nextClue' });
    s = step(s, { type: 'startVote' });
    s = step(s, { type: 'vote', playerId: 'p0', targetId: 'p1' });
    for (const viewer of ['host', 'table', ...players.map(p => p.id)]) {
      const v = imposter.viewFor(s, viewer);
      expect(v.votesCast).toBe(1);
      expect(v.votes).toBeUndefined(); expect(v.word).toBeUndefined();
      expect(v.imposterIds).toBeUndefined(); expect(v.role).toBeUndefined();
    }
  });
  it('omits hints when disabled and clones views to protect state', () => {
    let s = imposter.createState({ ...config, showHint: false }, players, seededRng(123));
    while (s.players[s.revealed.length]?.id !== s.imposterIds[0]) s = step(s, { type: 'acknowledge', playerId: s.players[s.revealed.length]!.id });
    expect(imposter.viewFor(s, s.imposterIds[0]!).hint).toBeUndefined();
    const v = imposter.viewFor(s, 'table');
    v.players[0]!.name = 'Changed';
    expect(s.players[0]!.name).not.toBe('Changed');
  });
  it('completes a round, gives a caught imposter a guess, then scores the winners', () => {
    let s = toVote();
    const imp = s.imposterIds[0]!;
    s = accuse(s, imp);
    expect(s.phase).toBe('guess');
    expect(imposter.result(s)).toBeNull();
    expect(imposter.viewFor(s, 'table').word).toBeUndefined();
    expect(() => step(s, { type: 'guess', playerId: imp, word: '' })).toThrow();
    s = step(s, { type: 'guess', playerId: imp, word: 'wrong' });
    expect(s.winner).toBe('players');
    expect(imposter.viewFor(s, 'table').word).toBe(config.word);
    const scores = imposter.result(s)!;
    for (const p of players) expect(scores[p.id]).toBe(p.id === imp ? 0 : 10);
    expect(() => step(s, { type: 'startVote' })).toThrow();
  });
  it('lets the caught imposter win by a normalised correct guess', () => {
    let s = toVote(); const imp = s.imposterIds[0]!;
    s = accuse(s, imp);
    s = step(s, { type: 'guess', playerId: imp, word: '  PANI   PURI! ' });
    expect(s.winner).toBe('imposters');
    expect(imposter.result(s)![imp]).toBe(10);
  });
  it('preserves Hindi vowel signs when matching final guesses', () => {
    const initial = imposter.createState({ ...config, word: 'दीया' }, players, seededRng(1));
    let s = toVote(initial);
    const imp = s.imposterIds[0]!;
    s = accuse(s, imp);
    s = step(s, { type: 'guess', playerId: imp, word: 'दया' });
    expect(s.winner).toBe('players');
  });
  it('gives imposters the win on an incorrect accusation or tie', () => {
    let s = toVote();
    s = accuse(s, s.players.find(p => !s.imposterIds.includes(p.id))!.id);
    expect(s.phase).toBe('results'); expect(s.winner).toBe('imposters');
    s = toVote();
    for (let i = 0; i < players.length; i++) s = step(s, { type: 'vote', playerId: players[i]!.id, targetId: players[(i + 1) % players.length]!.id });
    expect(s.winner).toBe('imposters'); expect(s.caughtIds).toEqual([]);
  });
  it('rejects self-votes and invalid targets', () => {
    const s = toVote();
    expect(() => step(s, { type: 'vote', playerId: 'p0', targetId: 'p0' })).toThrow();
    expect(() => step(s, { type: 'vote', playerId: 'p0', targetId: 'unknown' })).toThrow();
  });
  it('supports multiple imposters and one final guess per caught player', () => {
    const ps = Array.from({ length: 6 }, (_, i) => ({ ...players[0]!, id: `m${i}` }));
    let s = imposter.createState({ ...config, imposters: 2 }, ps, seededRng(5));
    for (const p of ps) s = step(s, { type: 'acknowledge', playerId: p.id });
    for (const p of ps) s = step(s, { type: 'nextClue' });
    s = step(s, { type: 'startVote' });
    const [a, b] = s.imposterIds as [string, string];
    let flip = 0;
    for (const p of ps) {
      const targetId = p.id === a ? b : p.id === b ? a : (++flip % 2 === 0 ? a : b);
      s = step(s, { type: 'vote', playerId: p.id, targetId });
    }
    expect(s.phase).toBe('guess');
    expect(s.caughtIds).toHaveLength(2);
    s = step(s, { type: 'guess', playerId: s.caughtIds[0]!, word: 'wrong' });
    expect(s.phase).toBe('guess');
    s = step(s, { type: 'guess', playerId: s.caughtIds[1]!, word: 'wrong again' });
    expect(s.winner).toBe('players');
  });
});
