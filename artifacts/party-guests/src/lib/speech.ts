import { useSyncExternalStore } from 'react';

const KEY = 'pn-muted';
let muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
const subs = new Set<() => void>();

export function setMuted(m: boolean) {
  muted = m;
  try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* storage blocked */ }
  if (m && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  subs.forEach(f => f());
}
export function useMuted() { return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => muted); }

/** Optional browser voice for public narration only. Never call with private information. */
const BCP47: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', hinglish: 'en-IN', mr: 'mr-IN', gu: 'gu-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN' };
export function speak(text: string, lang: string = 'en') {
  if (muted || !('speechSynthesis' in window) || !text) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = BCP47[lang] ?? 'en-IN';
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch { /* speech unavailable */ }
}
