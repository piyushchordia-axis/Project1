import { useCallback, useEffect, useState } from 'react';
import { runPartyFeature } from '@workspace/api-client-react';
import { track } from '@/lib/analytics';

/**
 * This browser's own pack library. It is separate from the Party Night app's library:
 * nothing syncs automatically between them (use a share link to move a pack).
 * Identity = a 32-byte random key kept only in this browser; sent as `Bearer anon.<hex64>`. Never logged.
 */
const KEY = 'pn-anon-key', PACKS = 'pn-browser-packs';
export interface BrowserPack { id: string; name: string; gameId: string; lang: string; level: 'family' | 'friends'; items: { id: string; text: string; answer?: string; category?: string; banned?: string[] }[]; version: number; tier: 'free'; sourceToken?: string; savedAt: number }

function anonKey() {
  const saved = localStorage.getItem(KEY);
  if (saved && /^[0-9a-f]{64}$/.test(saved)) return saved;
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  const hex = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(KEY, hex); return hex;
}
export const anonAuth = () => ({ headers: { Authorization: `Bearer anon.${anonKey()}` } });

function read(): BrowserPack[] { try { const v = JSON.parse(localStorage.getItem(PACKS) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function write(v: BrowserPack[]) { localStorage.setItem(PACKS, JSON.stringify(v)); window.dispatchEvent(new Event('pn-browser-packs')); }

/** Stable id per source link so importing the same link again updates instead of duplicating. */
async function idFor(token: string) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return `imp-${Array.from(d.slice(0, 12), x => x.toString(16).padStart(2, '0')).join('')}`;
}
export function errText(e: unknown, fallback: string) {
  const d = (e as { data?: { error?: unknown; message?: unknown } })?.data;
  const m = d?.error ?? d?.message ?? (e instanceof Error ? e.message : null);
  return typeof m === 'string' && m.length < 300 && !/Bearer|anon\./.test(m) ? m : fallback;
}

export function useBrowserPacks() {
  const [packs, setPacks] = useState<BrowserPack[]>(read);
  useEffect(() => { const on = () => setPacks(read()); window.addEventListener('pn-browser-packs', on); window.addEventListener('storage', on); return () => { window.removeEventListener('pn-browser-packs', on); window.removeEventListener('storage', on); }; }, []);
  /** Server save first; only a successful save is recorded locally. Returns 'updated' for a repeat import. */
  const importPack = useCallback(async (token: string, pack: Omit<BrowserPack, 'id' | 'version' | 'tier' | 'savedAt' | 'sourceToken'>) => {
    const id = await idFor(token);
    const prev = read().find(p => p.id === id);
    const next: BrowserPack = { ...pack, id, tier: 'free', version: (prev?.version ?? 0) + 1, sourceToken: token, savedAt: Date.now() };
    const { savedAt: _s, sourceToken: _t, ...wire } = next; void _s; void _t;
    await runPartyFeature('savePack', { payload: { pack: wire } }, anonAuth());
    write([...read().filter(p => p.id !== id), next]);
    track('pack_imported', { gameId: next.gameId, count: next.items.length, updated: !!prev });
    return prev ? 'updated' as const : 'added' as const;
  }, []);
  const remove = useCallback(async (id: string) => {
    await runPartyFeature('deletePack', { payload: { id } }, anonAuth());
    write(read().filter(p => p.id !== id));
  }, []);
  /** Creates a private share capability for a pack owned by this browser's anonymous identity. */
  const shareToken = useCallback(async (id: string) => {
    const res = await runPartyFeature('sharePack', { payload: { id } }, anonAuth());
    const t = (res.data as { token?: unknown }).token;
    if (typeof t !== 'string') throw new Error('Could not create a pack link');
    track('pack_shared', { gameId: read().find(p => p.id === id)?.gameId, mode: 'room' });
    return t;
  }, []);
  return { packs, importPack, remove, shareToken };
}
