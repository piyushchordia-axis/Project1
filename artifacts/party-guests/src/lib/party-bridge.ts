import { useEffect, useState } from 'react';
import type { RoomPlayer } from '@workspace/api-client-react';

export interface PartyContext { roster: RoomPlayer[]; nightId: string | null; kidsMode: boolean }

const clean = (raw: unknown): PartyContext | null => {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { roster?: unknown; nightId?: unknown; kidsMode?: unknown };
  if (!Array.isArray(r.roster)) return null;
  const roster = r.roster.filter((p): p is RoomPlayer => !!p && typeof p === 'object'
    && typeof (p as RoomPlayer).id === 'string' && typeof (p as RoomPlayer).name === 'string')
    .slice(0, 20)
    .map(p => ({ id: p.id.slice(0, 100), name: p.name.slice(0, 30), emoji: typeof p.emoji === 'string' ? p.emoji : '', color: typeof p.color === 'string' ? p.color : '#8B5CF6', ...(p.personId ? { personId: String(p.personId) } : {}) }));
  return { roster, nightId: typeof r.nightId === 'string' && r.nightId ? r.nightId.slice(0, 100) : null, kidsMode: r.kidsMode === true };
};

/** Party roster from the native WebView (window.__pnParty + pn-party event) or a same-origin parent frame. */
export function usePartyContext(): PartyContext | null {
  const [ctx, setCtx] = useState<PartyContext | null>(() => clean((window as unknown as { __pnParty?: unknown }).__pnParty));
  useEffect(() => {
    const onEvent = (e: Event) => {
      const next = clean((e as CustomEvent).detail) ?? clean((window as unknown as { __pnParty?: unknown }).__pnParty);
      if (next) setCtx(next);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || window.parent === window || e.source !== window.parent) return;
      const d = e.data as { type?: unknown } | null;
      if (!d || d.type !== 'pn-party') return;
      const next = clean(d);
      if (next) setCtx(next);
    };
    window.addEventListener('pn-party', onEvent);
    window.addEventListener('message', onMessage);
    return () => { window.removeEventListener('pn-party', onEvent); window.removeEventListener('message', onMessage); };
  }, []);
  return ctx;
}

export function deviceId(): string {
  try {
    let id = localStorage.getItem('pn-device');
    if (!id) { id = `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; localStorage.setItem('pn-device', id); }
    return id;
  } catch { return ''; }
}
