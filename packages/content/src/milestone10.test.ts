import { it, expect, describe } from 'vitest';
import { getGamePack, validateGamePack, contentLangsFor, fallbackContentLang, REGIONAL_GAME_IDS, M7_GAME_IDS, SUPPLY_IDS } from './party';
import { NATIVE_REVIEW_LIST, NATIVE_REVIEW_CHECKLIST, regionalImposterPacks, SUPPLY_LABELS } from './regional';
import { REGIONAL_LANGS, APP_LANGS, validatePack } from './schema';
import { selectPack } from './index';

const SCRIPT = { mr: /[\u0900-\u097f]/, gu: /[\u0a80-\u0aff]/, ta: /[\u0b80-\u0bff]/, te: /[\u0c00-\u0c7f]/, bn: /[\u0980-\u09ff]/ } as const;

describe('Milestone 7 starters', () => {
  for (const id of M7_GAME_IDS) for (const lang of ['en', 'hi', 'hinglish'] as const) it(`${id} ${lang} has 25 valid entries`, () => {
    const p = getGamePack(id, lang);
    expect(p.items.length).toBeGreaterThanOrEqual(25);
    expect(validateGamePack(p)).toBe(p);
    expect(new Set(p.items.map(i => i.text)).size).toBe(p.items.length);
    if (id === 'nakli') expect(p.items.every(i => i.category && i.text)).toBe(true);
    if (id === 'gunguna') expect(p.items.every(i => i.answer)).toBe(true);
    if (id === 'ekminute') expect(p.items.every(i => i.supplies!.length > 0 && i.supplies!.every(s => (SUPPLY_IDS as readonly string[]).includes(s)))).toBe(true);
    expect(getGamePack(id, lang, 'spicy').items).toEqual([]);
  });
  it('totals 375 entries', () => {
    expect(M7_GAME_IDS.reduce((n, id) => n + ['en', 'hi', 'hinglish'].reduce((m, l) => m + getGamePack(id, l as 'en').items.length, 0), 0)).toBeGreaterThanOrEqual(375);
  });
  it('rejects unsafe Ek Minute cards and unknown supplies', () => {
    const p = getGamePack('ekminute', 'en');
    expect(() => validateGamePack({ ...p, items: [...p.items.slice(1), { ...p.items[0], id: 'x', text: 'Light a candle quickly' }] })).toThrow();
    expect(() => validateGamePack({ ...p, items: p.items.map((i, k) => k ? i : { ...i, supplies: ['knife'] }) })).toThrow();
  });
  it('every supply has eight-language labels', () => {
    for (const s of SUPPLY_IDS) for (const l of APP_LANGS) expect(SUPPLY_LABELS[s][l].trim()).not.toBe('');
  });
});

describe('Milestone 10 regional packs', () => {
  for (const lang of REGIONAL_LANGS) for (const id of REGIONAL_GAME_IDS) it(`${id} ${lang} has 25 native-script, review-tagged entries`, () => {
    if (id === 'imposter') {
      const p = selectPack(lang)!;
      expect(p.items.length).toBeGreaterThanOrEqual(25);
      expect(p.reviewStatus).toBe('needs native review');
      expect(p.items.every(i => i.reviewStatus === 'needs native review' && SCRIPT[lang].test(i.word))).toBe(true);
      return;
    }
    const p = getGamePack(id, lang);
    expect(p.items.length).toBeGreaterThanOrEqual(25);
    expect(p.reviewStatus).toBe('needs native review');
    expect(p.items.every(i => i.reviewStatus === 'needs native review')).toBe(true);
    expect(validateGamePack(p)).toBe(p);
    const scriptOk = p.items.filter(i => SCRIPT[lang].test(i.text)).length;
    expect(scriptOk).toBeGreaterThanOrEqual(id === 'charades' ? 20 : 25);
  });
  it('ships at least 750 regional entries and an exact review list', () => {
    const total = NATIVE_REVIEW_LIST.reduce((n, e) => n + e.items, 0);
    expect(total).toBeGreaterThanOrEqual(750);
    expect(NATIVE_REVIEW_LIST).toHaveLength(30);
    expect(NATIVE_REVIEW_LIST.every(e => e.status === 'needs native review' && e.items >= 25)).toBe(true);
    expect(NATIVE_REVIEW_CHECKLIST.length).toBeGreaterThan(5);
  });
  it('rejects regional packs without the review tag', () => {
    const p = getGamePack('nhie', 'ta');
    expect(() => validateGamePack({ ...p, reviewStatus: undefined })).toThrow();
    expect(() => validateGamePack({ ...p, items: p.items.map(i => ({ ...i, reviewStatus: undefined })) })).toThrow();
    const imp = regionalImposterPacks[0]!;
    expect(() => validatePack({ ...imp, reviewStatus: undefined })).toThrow();
  });
  it('reports availability honestly', () => {
    expect(contentLangsFor('charades')).toEqual(['en', 'hi', 'hinglish', 'mr', 'gu', 'ta', 'te', 'bn']);
    expect(contentLangsFor('quiz')).toEqual(['en', 'hi', 'hinglish']);
    expect(getGamePack('quiz', 'mr').items).toEqual([]);
    expect(fallbackContentLang('quiz', 'bn')).toBe('en');
    expect(fallbackContentLang('tod', 'bn')).toBe('bn');
    expect(getGamePack('tod', 'gu', 'friends').items).toEqual([]);
  });
});
