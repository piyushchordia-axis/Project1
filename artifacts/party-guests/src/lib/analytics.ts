/** Guest analytics adapter (mirrors the app's event names; replace the implementation, not call sites). */
export type GuestEvent = 'mode_selected' | 'pack_shared' | 'pack_imported' | 'kit_started' | 'guest_login_offered' | 'guest_login_completed' | 'guest_login_dismissed';
type Props = { gameId?: string; mode?: 'pass' | 'room'; count?: number; mock?: boolean; updated?: boolean };
/** Only bounded, non-identifying properties. Never IDs, names, pack names, tokens, wishes, roles or text. */
export function track(event: GuestEvent, p: Props) {
  const safe: Record<string, string | number | boolean> = {};
  if (p.gameId && /^[a-z0-9]{2,24}$/.test(p.gameId)) safe.gameId = p.gameId;
  if (p.mode) safe.mode = p.mode;
  if (typeof p.count === 'number' && Number.isFinite(p.count)) safe.count = Math.max(0, Math.min(9999, Math.round(p.count)));
  if (typeof p.mock === 'boolean') safe.mock = p.mock;
  if (typeof p.updated === 'boolean') safe.updated = p.updated;
  console.info('[Party Night analytics]', event, safe);
}
