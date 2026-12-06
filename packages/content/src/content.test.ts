import { describe, expect, it } from 'vitest';
import { imposterPacks, selectPack, validatePack } from './index';
describe('bundled Imposter content', () => {
  it('ships native family and friends packs in each language', () => {
    for (const lang of ['en', 'hi', 'hinglish'] as const) {
      for (const level of ['family', 'friends'] as const) {
        const pack = selectPack(lang, level)!;
        expect(pack.items.length).toBeGreaterThanOrEqual(25);
        expect(new Set(pack.items.map(i => i.word)).size).toBe(pack.items.length);
        expect(validatePack(pack)).toEqual(pack);
      }
    }
  });
  it('leaves all spicy content empty', () => {
    expect(imposterPacks.filter(p => p.level === 'spicy')).toHaveLength(3);
    expect(imposterPacks.filter(p => p.level === 'spicy').every(p => p.items.length === 0)).toBe(true);
  });
  it('rejects malformed packs', () => {
    expect(() => validatePack(null)).toThrow();
    expect(() => validatePack({ ...imposterPacks[0], lang: 'unknown' })).toThrow();
    expect(() => validatePack({ ...imposterPacks[0], items: [{ id: 'x' }] })).toThrow();
    expect(() => validatePack({ ...imposterPacks[0], version: 0 })).toThrow();
    expect(() => validatePack({ ...imposterPacks[0], items: [] })).toThrow();
  });
});
