import { useEffect, useState } from 'react';
import type { RoomPlayer } from '@workspace/api-client-react';

/** Public occasion hint injected by the Party Night host app (display names only; never in the URL). */
export interface OccasionHint {
  occasion: 'birthday' | 'sangeet' | 'kitty' | 'office' | 'kids' | null;
  stars: string[]; sides?: { bride: string[]; groom: string[] }; familyOnly: boolean;
  pack?: { gameId: string; token: string; name: string; lang: string; level: 'family' | 'friends' };
}
const W = window as unknown as { __pnOccasion?: unknown };
const OCC = ['birthday', 'sangeet', 'kitty', 'office', 'kids'];
const names = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 40).slice(0, 30) : []);

export function parseOccasion(raw: unknown): OccasionHint | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.type !== 'pn-occasion') return null;
  const occasion = typeof r.occasion === 'string' && OCC.includes(r.occasion) ? r.occasion as OccasionHint['occasion'] : null;
  const s = r.sides as Record<string, unknown> | undefined;
  const p = r.pack as Record<string, unknown> | undefined;
  const pack = p && typeof p.gameId === 'string' && /^[a-z0-9]{2,24}$/.test(p.gameId) && typeof p.token === 'string' && /^[A-Za-z0-9_.-]{8,200}$/.test(p.token)
    && typeof p.lang === 'string' && p.lang.length <= 10 && (p.level === 'family' || p.level === 'friends')
    ? { gameId: p.gameId, token: p.token, name: typeof p.name === 'string' ? p.name.slice(0, 80) : '', lang: p.lang, level: p.level as 'family' | 'friends' } : undefined;
  return { occasion, stars: names(r.stars).slice(0, 2), ...(s ? { sides: { bride: names(s.bride), groom: names(s.groom) } } : {}), familyOnly: r.familyOnly === true, ...(pack ? { pack } : {}) };
}

export function useOccasionHint() {
  const [hint, setHint] = useState<OccasionHint | null>(() => parseOccasion(W.__pnOccasion));
  useEffect(() => {
    const onEvent = (e: Event) => setHint(parseOccasion((e as CustomEvent).detail));
    const onMsg = (e: MessageEvent) => { if (e.origin !== location.origin || e.source !== window.parent) return; const h = parseOccasion(e.data); if (h) { W.__pnOccasion = e.data; setHint(h); } };
    window.addEventListener('pn-occasion', onEvent); window.addEventListener('message', onMsg);
    return () => { window.removeEventListener('pn-occasion', onEvent); window.removeEventListener('message', onMsg); };
  }, []);
  return hint;
}

const norm = (s: string) => s.normalize('NFKC').trim().toLowerCase();
/** Map a host-app name to a seat only when exactly one joined seat has that name. */
export function seatFor(name: string, players: RoomPlayer[]) {
  const m = players.filter(p => norm(p.name) === norm(name));
  return m.length === 1 ? m[0]!.id : null;
}
