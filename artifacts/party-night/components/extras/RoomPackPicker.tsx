import React, { useState } from 'react';
import { View } from 'react-native';
import { runPartyFeature } from '@workspace/api-client-react';
import { C } from '@/constants/theme';
import { useLibrary } from '@/lib/library';
import { gameLabel } from '@/lib/extras';
import { familyOnly } from '@/lib/occasionApply';
import { apiError, useFeatureAuth } from '@/lib/partyApi';
import { fx } from '@/lib/feedback';
import { analytics } from '@/lib/analytics';
import { Button, GlassCard, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

/** Choose one of my packs for the next room game. Creates a private share link and hands the room only that capability. */
export function RoomPackPicker({ gameId }: { gameId?: string }) {
  const x = useX(); const lib = useLibrary(); const options = useFeatureAuth();
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const lock = familyOnly(lib.occasion);
  const mine = lib.packs.filter(p => p.items.length && (!gameId || p.gameId === gameId) && (!lock || p.level === 'family'));
  if (!mine.length && !lib.roomPack) return null;
  const pick = async (id: string) => {
    const p = lib.packs.find(q => q.id === id); if (!p) return;
    setBusy(id); setErr(null);
    try {
      const res = await runPartyFeature('sharePack', { payload: { id } }, await options());
      const token = (res.data as { token?: unknown }).token;
      if (typeof token !== 'string') throw new Error(x('saveFail'));
      analytics.track('pack_shared', { gameId: p.gameId, mode: 'room' });
      await lib.setExtras({ roomPack: { gameId: p.gameId, token, name: p.name, lang: p.lang, level: p.level } }); fx.success();
    } catch (e) { setErr(apiError(e, x('saveFail'))); } finally { setBusy(null); }
  };
  return <GlassCard style={{ gap: 8 }} testID="room-pack-picker">
    <Txt v="label" color={C.muted}>{x('roomPack')}</Txt>
    {lib.roomPack ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Txt style={{ flex: 1 }} color={C.amber}>{lib.roomPack.name} · {gameLabel(lib.roomPack.gameId)}</Txt>
      <Button size="sm" variant="ghost" label={x('builtIn')} onPress={() => lib.setExtras({ roomPack: null })} />
    </View> : <Txt v="small" color={C.faint}>{x('builtIn')}</Txt>}
    {mine.filter(p => p.name !== lib.roomPack?.name).map(p => <Button key={p.id} size="sm" variant="soft" icon="layers" disabled={!!busy} label={`${p.name} · ${gameLabel(p.gameId)}`} onPress={() => pick(p.id)} />)}
    <Txt v="small" color={C.faint}>{x('roomPackNote')}</Txt>
    {err ? <Txt v="small" color={C.red}>{err}</Txt> : null}
  </GlassCard>;
}
