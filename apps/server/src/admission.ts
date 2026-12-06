/** Fixed windows are reserved atomically in a dedicated Durable Object. */
export interface AdmissionState { windows: Record<string, { start: number; count: number }> }
export function reserveAdmission(state: AdmissionState, keys: string[], now: number, limit: number, windowMs: number): boolean {
  const rows = keys.map(key => {
    const old = state.windows[key];
    return { key, row: old && now - old.start < windowMs ? old : { start: now, count: 0 } };
  });
  if (rows.some(({ row }) => row.count >= limit)) return false;
  for (const { key, row } of rows) state.windows[key] = { start: row.start, count: row.count + 1 };
  for (const [key, row] of Object.entries(state.windows)) if (now - row.start >= windowMs) delete state.windows[key];
  return true;
}
/** Only opt in when the Worker is deployed behind Cloudflare's header-rewriting edge. */
export function peerAddress(request: Request, trustCloudflare: boolean): string {
  if (!trustCloudflare || !('cf' in request)) return 'unverified-edge';
  const ip = request.headers.get('CF-Connecting-IP');
  return ip && /^[a-fA-F0-9.:]{3,64}$/.test(ip) ? ip : 'unverified-edge';
}
