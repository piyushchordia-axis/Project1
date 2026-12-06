import type { Player } from '@party-night/engine';
import type { OccasionCtx, RoomPack } from '@/lib/library';

/** Sangeet sides / couple → A (bride side) / B (groom side) teams for the chosen players. Others alternate. */
export function occasionTeams(occ: OccasionCtx | null, sel: Player[]): Record<string, 'A' | 'B'> | null {
  if (!occ || occ.occasion !== 'sangeet') return null;
  const [bride, groom] = occ.starIds;
  const out: Record<string, 'A' | 'B'> = {};
  sel.forEach((p, i) => {
    out[p.id] = p.id === bride ? 'A' : p.id === groom ? 'B' : occ.sides?.[p.id] === 'groom' ? 'B' : occ.sides?.[p.id] === 'bride' ? 'A' : i % 2 ? 'B' : 'A';
  });
  return new Set(Object.values(out)).size === 2 ? out : null;
}
export const familyOnly = (occ: OccasionCtx | null) => !!occ && (occ.occasion === 'kids' || occ.occasion === 'office');

/**
 * Public occasion hint for the guest room (via WebView injection, never the URL).
 * Contains display names only (no IDs, tokens or contact data) so the room can match them to seats.
 * A room pack capability is included only for the matching game.
 */
export function occasionBridge(occ: OccasionCtx | null, players: Player[], roomPack: RoomPack | null) {
  if (!occ && !roomPack) return null;
  const name = (id: string) => players.find(p => p.id === id)?.name.slice(0, 40);
  const stars = occ ? occ.starIds.map(name).filter((n): n is string => !!n) : [];
  const sides = occ?.occasion === 'sangeet' ? {
    bride: players.filter(p => p.id !== occ.starIds[1] && (p.id === occ.starIds[0] || occ.sides?.[p.id] === 'bride')).map(p => p.name.slice(0, 40)).slice(0, 30),
    groom: players.filter(p => p.id !== occ.starIds[0] && (p.id === occ.starIds[1] || occ.sides?.[p.id] === 'groom')).map(p => p.name.slice(0, 40)).slice(0, 30),
  } : undefined;
  return JSON.stringify({
    type: 'pn-occasion', occasion: occ?.occasion ?? null, stars, ...(sides ? { sides } : {}), familyOnly: familyOnly(occ),
    ...(roomPack ? { pack: { gameId: roomPack.gameId, token: roomPack.token, name: roomPack.name.slice(0, 80), lang: roomPack.lang, level: roomPack.level } } : {}),
  });
}
