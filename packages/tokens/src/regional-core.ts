/**
 * Regional UI translation runtime shared by the native app, the guest web app and M7 copy.
 * Each regional language has a phrase dictionary keyed by the exact English source string.
 * Interpolating copy functions are translated through templates: the English output with
 * every argument replaced by {0}, {1}, ... (see templatize). All entries are machine-written
 * and need native review before launch.
 */

export const REGIONAL_UI_LANGS = ['mr', 'gu', 'ta', 'te', 'bn'] as const;
export type RegionalUiLang = typeof REGIONAL_UI_LANGS[number];
export const isRegionalUiLang = (l: unknown): l is RegionalUiLang => typeof l === 'string' && (REGIONAL_UI_LANGS as readonly string[]).includes(l);
export type PhraseDict = Record<string, string>;
/** Live dictionaries. Empty until registered: native registers all synchronously (./regional),
 * the guest web app loads one language on demand (loadRegionalDict) to keep its initial bundle small. */
export const REGIONAL_DICTS: Record<RegionalUiLang, PhraseDict> = { mr: {}, gu: {}, ta: {}, te: {}, bn: {} };
let version = 0;
const listeners = new Set<() => void>();
export const regionalVersion = () => version;
export function onRegionalChange(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
export const isRegionalLoaded = (l: RegionalUiLang) => Object.keys(REGIONAL_DICTS[l]).length > 0;
export function registerRegionalDict(lang: RegionalUiLang, dict: PhraseDict) {
  Object.assign(REGIONAL_DICTS[lang], dict); compiled.delete(lang); version++; listeners.forEach(f => f());
}
const LOADERS: Record<RegionalUiLang, () => Promise<PhraseDict>> = {
  mr: () => import('./regional/mr').then(m => m.mr), gu: () => import('./regional/gu').then(m => m.gu),
  ta: () => import('./regional/ta').then(m => m.ta), te: () => import('./regional/te').then(m => m.te),
  bn: () => import('./regional/bn').then(m => m.bn),
};
const inflight = new Map<RegionalUiLang, Promise<void>>();
/** Lazily fetch one language's dictionary (separate chunk). Safe to call repeatedly. */
export function loadRegionalDict(lang: RegionalUiLang): Promise<void> {
  if (isRegionalLoaded(lang)) return Promise.resolve();
  let p = inflight.get(lang);
  if (!p) { p = LOADERS[lang]().then(d => registerRegionalDict(lang, d)).finally(() => inflight.delete(lang)); inflight.set(lang, p); }
  return p;
}
export const REGIONAL_REVIEW_STATUS = 'needs native review' as const;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Replace argument values in an English output with {i} placeholders. */
export function templatize(out: string, args: readonly unknown[]): string {
  const order = args.map((a, i) => ({ s: String(a), i })).filter(x => (typeof args[x.i] === 'string' || typeof args[x.i] === 'number') && x.s.length > 0)
    .sort((a, b) => b.s.length - a.s.length);
  let t = out;
  for (const { s, i } of order) {
    const isNum = typeof args[i] === 'number';
    // Manual boundary check (no regex lookbehind, for older JS engines).
    t = t.replace(new RegExp(esc(s), 'g'), (m, at: number, whole: string) => {
      if (!isNum) return `{${i}}`;
      const b = whole[at - 1] ?? '', a = whole[at + m.length] ?? '';
      return /[\d{]/.test(b) || /[\d}]/.test(a) ? m : `{${i}}`;
    });
  }
  return t;
}
export const fillTemplate = (tpl: string, args: readonly unknown[]) => tpl.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < args.length ? String(args[Number(i)]) : m));

/** Translate one English string. Unknown strings return unchanged (coverage tests guarantee none ship). */
export function trPhrase(lang: string, en: string): string {
  return isRegionalUiLang(lang) ? REGIONAL_DICTS[lang][en] ?? en : en;
}

const compiled = new Map<string, { re: RegExp; tr: string }[]>();
function templatesOf(lang: RegionalUiLang) {
  let list = compiled.get(lang);
  if (!list) {
    list = Object.entries(REGIONAL_DICTS[lang])
      .filter(([k]) => /\{\d+\}/.test(k) && /\p{L}/u.test(k.replace(/\{\d+\}/g, '')))
      .map(([k, tr]) => ({ re: new RegExp('^' + k.split(/\{\d+\}/).map(esc).join('([\\s\\S]+?)') + '$'), tr, k }))
      .map(({ re, tr, k }) => ({ re, tr: tr.replace(/\{(\d+)\}/g, (_m, i) => `{${(k.match(/\{\d+\}/g) ?? ([] as string[])).indexOf(`{${i}}`)}}`) }));
    compiled.set(lang, list);
  }
  return list;
}
/**
 * Translate an already-interpolated English string (e.g. from a template literal).
 * Tries the exact phrase first, then {n}-templates (placeholders match any text).
 */
export function trLoose(lang: string, en: string): string {
  if (!isRegionalUiLang(lang)) return en;
  const d = REGIONAL_DICTS[lang];
  if (d[en]) return d[en];
  for (const { re, tr } of templatesOf(lang)) {
    const m = re.exec(en);
    if (m) return tr.replace(/\{(\d+)\}/g, (_x, i) => m[Number(i) + 1] ?? '');
  }
  return en;
}

/** Deep-translate a copy object: strings via the dictionary, functions via templates. */
export function translateDeep<T>(en: T, dict: PhraseDict): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return dict[v] ?? v;
    if (typeof v === 'function') {
      const fn = v as (...a: unknown[]) => unknown;
      return (...args: unknown[]) => {
        const out = fn(...args);
        if (typeof out !== 'string') return out;
        if (dict[out]) return dict[out];
        const tpl = dict[templatize(out, args)];
        return tpl ? fillTemplate(tpl, args) : out;
      };
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(en) as T;
}
export const translateFor = <T>(lang: RegionalUiLang, en: T): T => translateDeep(en, REGIONAL_DICTS[lang]);

/** Sample argument sets used to enumerate function templates (tests + extraction). */
export const SAMPLE_ARGS: unknown[][] = [['Asha', 'Ravi', 'Meera'], [3, 8, 12], [1, 1, 1], [5, 5, 5]];
/** Every English source string (and function template) reachable in a copy object. */
export function collectSources(en: unknown, out = new Set<string>()): Set<string> {
  const walk = (v: unknown) => {
    if (typeof v === 'string') { if (/\p{L}/u.test(v)) out.add(v); return; }
    if (typeof v === 'function') {
      for (const args of SAMPLE_ARGS) {
        let o: unknown; try { o = (v as (...a: unknown[]) => unknown)(...args); } catch { continue; }
        if (typeof o === 'string' && !/NaN|undefined|\[object/.test(o) && /\p{L}/u.test(o)) out.add(templatize(o, args));
      }
      return;
    }
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(en);
  return out;
}
