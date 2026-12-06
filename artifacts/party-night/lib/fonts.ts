import { useEffect, useSyncExternalStore } from 'react';
import * as Font from 'expo-font';
import { LANG_SCRIPT, type AppLang, type Script } from '@party-night/content';
import { F } from '@/constants/theme';

/** Display + body family per script. Devanagari/Latin reuse the root-loaded Baloo 2 + Mukta. */
export const SCRIPT_FONTS: Record<Script, { display: string; body: string }> = {
  latin: F, devanagari: F,
  gujarati: { display: 'BalooBhai2_700Bold', body: 'NotoSansGujarati_400Regular' },
  tamil: { display: 'BalooThambi2_700Bold', body: 'NotoSansTamil_400Regular' },
  telugu: { display: 'BalooTammudu2_700Bold', body: 'NotoSansTelugu_400Regular' },
  bengali: { display: 'BalooDa2_700Bold', body: 'NotoSansBengali_400Regular' },
} as Record<Script, { display: string; body: string }>;

/** Lazy loaders so only the selected language's script ships into memory. Fonts are bundled assets (offline). */
const LOADERS: Partial<Record<Script, () => Promise<Record<string, number>>>> = {
  gujarati: async () => ({ BalooBhai2_700Bold: (await import('@expo-google-fonts/baloo-bhai-2')).BalooBhai2_700Bold, NotoSansGujarati_400Regular: (await import('@expo-google-fonts/noto-sans-gujarati')).NotoSansGujarati_400Regular }),
  tamil: async () => ({ BalooThambi2_700Bold: (await import('@expo-google-fonts/baloo-thambi-2')).BalooThambi2_700Bold, NotoSansTamil_400Regular: (await import('@expo-google-fonts/noto-sans-tamil')).NotoSansTamil_400Regular }),
  telugu: async () => ({ BalooTammudu2_700Bold: (await import('@expo-google-fonts/baloo-tammudu-2')).BalooTammudu2_700Bold, NotoSansTelugu_400Regular: (await import('@expo-google-fonts/noto-sans-telugu')).NotoSansTelugu_400Regular }),
  bengali: async () => ({ BalooDa2_700Bold: (await import('@expo-google-fonts/baloo-da-2')).BalooDa2_700Bold, NotoSansBengali_400Regular: (await import('@expo-google-fonts/noto-sans-bengali')).NotoSansBengali_400Regular }),
};

type State = { script: Script; ready: boolean; failed: boolean };
let state: State = { script: 'latin', ready: true, failed: false };
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach(f => f()); };
const loaded = new Set<Script>(['latin', 'devanagari']);

/** Load the fonts for a language's script. Failure keeps system fonts (still legible) and is reported. */
export async function loadScriptFonts(lang: AppLang): Promise<void> {
  const script = LANG_SCRIPT[lang];
  if (loaded.has(script)) return set({ script, ready: true, failed: false });
  set({ script, ready: false, failed: false });
  try {
    await Font.loadAsync(await LOADERS[script]!());
    loaded.add(script);
    if (state.script === script) set({ script, ready: true, failed: false });
  } catch {
    if (state.script === script) set({ script, ready: true, failed: true });
  }
}

export const useScriptFontState = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => state);

/** Families to use right now. Falls back to undefined (system font) while a regional script is loading or failed. */
export function currentFonts(): { display?: string; body?: string } {
  if (state.script === 'latin' || state.script === 'devanagari') return F;
  return state.ready && !state.failed ? SCRIPT_FONTS[state.script] : {};
}

/** Keep fonts in sync with the UI language. Call once near the root. */
export function useScriptFonts(lang: AppLang) {
  useEffect(() => { void loadScriptFonts(lang); }, [lang]);
  return useScriptFontState();
}

/** Map a Baloo2/Mukta family to the active script's equivalent. Used by Txt. */
export function mapFamily(family: unknown): string | undefined {
  if (typeof family !== 'string') return undefined;
  const cur = currentFonts();
  if (family === F.display) return cur.display;
  if (family === F.body) return cur.body;
  return family;
}

/* ---------- Content-script fonts (independent of the UI language) ---------- */
// Card text can be in a different script from the UI (e.g. English UI, Tamil cards). Text is
// tagged by its own script so Tamil never silently renders through Baloo 2/Mukta (Devanagari/Latin).
const SCRIPT_RANGES: [Script, number, number][] = [
  ['bengali', 0x0980, 0x09ff], ['gujarati', 0x0a80, 0x0aff], ['tamil', 0x0b80, 0x0bff], ['telugu', 0x0c00, 0x0c7f],
];
/** First regional (non-Latin, non-Devanagari) script found in a string, if any. */
export function scriptOfText(text: string): Script | null {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x0980 || c > 0x0c7f) continue;
    for (const [s, lo, hi] of SCRIPT_RANGES) if (c >= lo && c <= hi) return s;
  }
  return null;
}
const pending = new Set<Script>();
const failedScripts = new Set<Script>();
/** Load one script's fonts for content without touching the UI-script state. */
export function ensureContentScript(script: Script): void {
  if (loaded.has(script) || pending.has(script) || failedScripts.has(script) || !LOADERS[script]) return;
  pending.add(script);
  void (async () => {
    try { await Font.loadAsync(await LOADERS[script]!()); loaded.add(script); }
    catch { failedScripts.add(script); }
    finally { pending.delete(script); set({ ...state }); }
  })();
}
/** Family for text in a specific script: bundled script font when loaded, else system font (never Mukta/Baloo). */
export function familyForScript(family: unknown, script: Script): string | undefined {
  if (!loaded.has(script)) { ensureContentScript(script); return undefined; }
  const f = SCRIPT_FONTS[script];
  if (family === F.display) return f.display;
  if (family === F.body || family === undefined) return f.body;
  return typeof family === 'string' ? family : undefined;
}
/** Preload the script for a selected content language (call from setup screens; UI fonts unchanged). */
export function useContentScriptFonts(lang: AppLang) {
  useEffect(() => { const s = LANG_SCRIPT[lang]; if (s !== 'latin' && s !== 'devanagari') ensureContentScript(s); }, [lang]);
}
