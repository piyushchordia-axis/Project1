import { describe, expect, it } from 'vitest';
import { REGIONAL_DICTS, REGIONAL_REVIEW_STATUS, REGIONAL_UI_LANGS } from '../../tokens/src/regional';
import { REGIONAL_EN_SOURCES } from '../../tokens/src/regional/en-sources';
import { m7Copy } from '../../tokens/src/m7-copy';
import { collectSources } from '../../tokens/src/regional';

const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
describe('regional UI coverage', () => {
  it('is tagged for native review', () => expect(REGIONAL_REVIEW_STATUS).toBe('needs native review'));
  it('covers the live M7 copy', () => {
    const src = new Set(REGIONAL_EN_SOURCES);
    expect([...collectSources(m7Copy('en'))].filter(s => !src.has(s))).toEqual([]);
  });
  for (const l of REGIONAL_UI_LANGS) it(`${l} translates every source with matching placeholders`, () => {
    const d = REGIONAL_DICTS[l];
    expect(REGIONAL_EN_SOURCES.filter(s => !d[s])).toEqual([]);
    expect(REGIONAL_EN_SOURCES.filter(s => ph(s) !== ph(d[s]))).toEqual([]);
  });
});
