export type Lang = 'en' | 'hi' | 'hinglish';
/** Milestone 10 regional languages. Kept separate so the original three-language APIs never change shape. */
export type RegionalLang = 'mr' | 'gu' | 'ta' | 'te' | 'bn';
/** Any language the app UI can be shown in. */
export type AppLang = Lang | RegionalLang;
/** Any language a content pack may be written in. UI language and content language stay independent. */
export type ContentLang = AppLang;
export type Level = 'family' | 'friends' | 'spicy';
export const BASE_LANGS: Lang[] = ['en', 'hi', 'hinglish'];
export const REGIONAL_LANGS: RegionalLang[] = ['mr', 'gu', 'ta', 'te', 'bn'];
export const APP_LANGS: AppLang[] = [...BASE_LANGS, ...REGIONAL_LANGS];
export const isRegionalLang = (l: unknown): l is RegionalLang => REGIONAL_LANGS.includes(l as RegionalLang);
export const isAppLang = (l: unknown): l is AppLang => APP_LANGS.includes(l as AppLang);
/** Endonyms, always shown in their own script so a reader can find their language whatever the UI is set to. */
export const LANG_ENDONYMS: Record<AppLang, string> = {
  en: 'English', hi: 'हिंदी', hinglish: 'Hinglish', mr: 'मराठी', gu: 'ગુજરાતી', ta: 'தமிழ்', te: 'తెలుగు', bn: 'বাংলা',
};
/** BCP-47 tags for speech, html lang and number formatting. */
export const LANG_BCP47: Record<AppLang, string> = {
  en: 'en-IN', hi: 'hi-IN', hinglish: 'en-IN', mr: 'mr-IN', gu: 'gu-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN',
};
/** Script families used for font selection. */
export type Script = 'latin' | 'devanagari' | 'gujarati' | 'tamil' | 'telugu' | 'bengali';
export const LANG_SCRIPT: Record<AppLang, Script> = {
  en: 'latin', hinglish: 'latin', hi: 'devanagari', mr: 'devanagari', gu: 'gujarati', ta: 'tamil', te: 'telugu', bn: 'bengali',
};
export type ReviewStatus = 'needs fact check' | 'needs native review';
export interface WordItem { id: string; word: string; hint: string; category: string; reviewStatus?: ReviewStatus }
export interface Pack {
  id: string; gameId: 'imposter'; lang: ContentLang; tier: 'free' | 'premium';
  level: Level; version: number; items: WordItem[]; reviewStatus?: ReviewStatus;
}
/** Fail loudly on malformed content; never silently ship a broken pack. */
export function validatePack(value: unknown): Pack {
  if (!value || typeof value !== 'object') throw new Error('Pack must be an object');
  const pack = value as Record<string, unknown>;
  for (const key of ['id', 'gameId', 'lang', 'tier', 'level']) {
    if (typeof pack[key] !== 'string' || !(pack[key] as string).trim()) throw new Error(`Invalid ${key}`);
  }
  if (pack.gameId !== 'imposter') throw new Error('Unsupported gameId');
  if (!isAppLang(pack.lang)) throw new Error('Invalid language');
  if (!['free', 'premium'].includes(pack.tier as string)) throw new Error('Invalid tier');
  if (!['family', 'friends', 'spicy'].includes(pack.level as string)) throw new Error('Invalid level');
  if (!Number.isInteger(pack.version) || (pack.version as number) < 1) throw new Error('Invalid version');
  if (!Array.isArray(pack.items)) throw new Error('Items must be an array');
  const regional = isRegionalLang(pack.lang);
  if (regional && pack.reviewStatus !== 'needs native review') throw new Error('Regional packs must be tagged needs native review');
  const ids = new Set<string>();
  for (const raw of pack.items) {
    if (!raw || typeof raw !== 'object') throw new Error('Invalid item');
    for (const key of ['id', 'word', 'hint', 'category']) {
      if (typeof raw[key] !== 'string' || !raw[key].trim()) throw new Error(`Invalid item ${key}`);
    }
    if (regional && raw.reviewStatus !== 'needs native review') throw new Error('Regional items must be tagged needs native review');
    if (ids.has(raw.id)) throw new Error('Duplicate item id');
    ids.add(raw.id);
  }
  if (pack.level !== 'spicy' && pack.items.length < 25) throw new Error('Starter packs need at least 25 items');
  return value as Pack;
}
