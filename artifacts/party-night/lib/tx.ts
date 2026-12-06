import { trLoose, translateFor, isRegionalUiLang } from '@party-night/tokens/src/regional';
import { LANG_BCP47, type AppLang } from '@party-night/content';

/** Inline tri-lingual copy that also covers regional UI languages via the shared phrase dictionaries. */
export const txFor = (lang: string) => (en: string, hi: string, hinglish = en) =>
  lang === 'hi' ? hi : lang === 'hinglish' ? hinglish : trLoose(lang, en);

/** Choose a {en,hi,hinglish} copy object; regional languages get the deep-translated English. */
export function pickCopy<T>(copy: { en: T; hi: T; hinglish: T }, lang: string): T {
  if (lang === 'hi' || lang === 'hinglish') return copy[lang];
  return isRegionalUiLang(lang) ? translateFor(lang, copy.en) : copy.en;
}

/** Locale tag for dates/numbers in the UI language. */
export const localeTag = (lang: string) => LANG_BCP47[lang as AppLang] ?? 'en-IN';
