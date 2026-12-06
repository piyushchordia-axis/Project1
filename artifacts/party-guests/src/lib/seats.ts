import type { SeatCredentials } from '@workspace/api-client-react';

export interface SavedSeat extends SeatCredentials { name: string; emoji: string; savedAt: number }
const PREFIX = 'pn-seat:';

export function normCode(c: string) { return c.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); }

export function getSeat(code: string): SavedSeat | null {
  try {
    const raw=localStorage.getItem(PREFIX+normCode(code));if(!raw)return null;
    const seat=JSON.parse(raw) as SavedSeat;
    return seat&&seat.code===normCode(code)&&typeof seat.token==='string'&&!!seat.token&&typeof seat.seatId==='string'&&typeof seat.name==='string'&&typeof seat.emoji==='string'&&Number.isFinite(seat.savedAt)?seat:null;
  } catch { return null; }
}
export function saveSeat(seat: SavedSeat) {
  try { localStorage.setItem(PREFIX + normCode(seat.code), JSON.stringify(seat)); } catch { throw new Error('Your browser blocked seat storage. Allow site storage before joining.'); }
}
export function forgetSeat(code: string) {
  try { localStorage.removeItem(PREFIX + normCode(code)); } catch { /* storage blocked */ }
}
export function listSeats(): SavedSeat[] {
  const out: SavedSeat[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) { const s = getSeat(k.slice(PREFIX.length)); if (s) out.push(s); }
    }
  } catch { /* storage blocked */ }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}
export function authHeaders(token: string) { return { headers: { Authorization: `Bearer ${token}` } }; }

export function errorText(err: unknown): string {
  const e = err as { data?: unknown; message?: string } | null;
  const d = e?.data as { error?: string; message?: string } | string | null | undefined;
  if (typeof d === 'string' && d) return d;
  if (d && typeof d === 'object') return d.error ?? d.message ?? e?.message ?? 'Something went wrong';
  return e?.message ?? 'Something went wrong';
}
export function errorStatus(err: unknown): number | undefined { return (err as { status?: number } | null)?.status; }

export const AVATARS = ['😎', '🦁', '🐯', '🦊', '🐼', '🐸', '🦄', '🐙', '🦉', '🐵', '🤠', '👻', '🤖', '👽', '🐶', '🐱'];
