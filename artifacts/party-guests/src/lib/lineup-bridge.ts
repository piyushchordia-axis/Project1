import { useEffect, useState } from 'react';

/** Public, bounded lineup hint from the Party Night app (no tokens). */
export interface LineupHint { gameId: string; index: number; total: number; key: string }
const W = window as unknown as { __pnLineup?: unknown };

function parse(raw: unknown): LineupHint | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.type !== undefined && r.type !== 'pn-lineup') return null;
  const { gameId, index, total, key } = r;
  if (typeof gameId !== 'string' || !/^[a-z0-9]{2,24}$/.test(gameId)) return null;
  if (!Number.isInteger(index) || !Number.isInteger(total) || (index as number) < 0 || (total as number) < 1 || (total as number) > 50 || (index as number) >= (total as number)) return null;
  if (typeof key !== 'string' || key.length > 80) return null;
  return { gameId, index: index as number, total: total as number, key };
}

/** Latest lineup hint: from the native WebView injection (`pn-lineup` event) or the same-origin web wrapper (postMessage). */
export function useLineupHint() {
  const [hint, setHint] = useState<LineupHint | null>(() => parse(W.__pnLineup));
  useEffect(() => {
    const onEvent = (e: Event) => { const h = parse((e as CustomEvent).detail); if (h) setHint(h); };
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return;
      const h = parse(e.data); if (h) { W.__pnLineup = e.data; setHint(h); }
    };
    window.addEventListener('pn-lineup', onEvent);
    window.addEventListener('message', onMsg);
    return () => { window.removeEventListener('pn-lineup', onEvent); window.removeEventListener('message', onMsg); };
  }, []);
  return hint;
}
