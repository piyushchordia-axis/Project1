import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { suggestLineup, type LineupItem, type LineupPrefs } from '@party-night/engine';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { useLibrary } from '@/lib/library';
import { gameLabel, lineupCatalog } from '@/lib/extras';
import { router } from 'expo-router';
import { lineupHref } from '@/lib/lineupFlow';
import { fx } from '@/lib/feedback';
import { analytics } from '@/lib/analytics';
import { Button, GlassCard, Header, Screen, SectionTitle, Segment, Stepper, ToggleRow, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';
import { LineupPanel } from '@/components/extras/Lineup';

export default function Lineup() {
  const x = useX(); const { players } = useParty(); const lib = useLibrary();
  const [p, setP] = useState<LineupPrefs>({ kids: false, elders: false, mood: 'loud', minutes: 45, phones: 'one', online: false, players: Math.max(players.length, 3) });
  const [items, setItems] = useState<LineupItem[] | null>(null);
  const catalog = useMemo(() => lineupCatalog(), []);
  const total = items?.reduce((a, b) => a + b.minutes, 0) ?? 0;
  const set = (patch: Partial<LineupPrefs>) => { setP({ ...p, ...patch }); setItems(null); };
  return <Screen>
    <Header kicker={x('plan')} title={x('lineup')} />
    <LineupPanel />
    <GlassCard style={{ gap: 12 }}>
      <SectionTitle>1 · {x('q1')}</SectionTitle>
      <ToggleRow label={x('kids')} icon="smile" value={p.kids} onChange={kids => set({ kids })} />
      <ToggleRow label={x('elders')} icon="coffee" value={p.elders} onChange={elders => set({ elders })} />
      <Stepper label={x('players')} value={p.players} min={1} max={20} onChange={n => set({ players: n })} />
      <SectionTitle>2 · {x('q2')}</SectionTitle>
      <Segment options={[{ value: 'chill', label: x('chill') }, { value: 'loud', label: x('loud') }, { value: 'brainy', label: x('brainy') }]} value={p.mood} onChange={mood => set({ mood })} accent={C.amber} />
      <SectionTitle>3 · {x('q3')}</SectionTitle>
      <Segment options={[20, 30, 45, 60, 90].map(n => ({ value: n, label: x('minutes', { n }) }))} value={p.minutes} onChange={minutes => set({ minutes })} accent={C.amber} />
      <SectionTitle>4 · {x('q4')}</SectionTitle>
      <Segment options={[{ value: 'one', label: x('onePhone') }, { value: 'everyone', label: x('everyone') }]} value={p.phones} onChange={phones => set({ phones, online: phones === 'everyone' ? true : p.online })} accent={C.amber} />
      <ToggleRow label={x('online')} icon="wifi" value={p.online} onChange={online => set({ online })} />
    </GlassCard>
    <Button testID="lineup-suggest" label={x('suggest')} icon="zap" onPress={() => { fx.tap(); setItems(suggestLineup(catalog, p)); }} />
    {items && !items.length ? <GlassCard accent={C.red}><Txt>{x('noMatch')}</Txt></GlassCard> : null}
    {items && items.length ? <GlassCard accent={C.amber} style={{ gap: 10 }}>
      {items.map((it, i) => <Animated.View key={it.gameId} entering={FadeInDown.delay(i * 60)} style={styles.row}>
        <Txt v="mono" color={C.amber} style={{ width: 24 }}>{i + 1}</Txt>
        <Txt v="h3" style={{ flex: 1 }}>{gameLabel(it.gameId)}</Txt>
        <Txt v="small" color={C.faint}>{it.mode === 'room' ? x('room') : x('pass')} · {x('minutes', { n: it.minutes })}</Txt>
      </Animated.View>)}
      <View style={[styles.row, { borderTopWidth: 1, borderColor: C.border, paddingTop: 8 }]}><Txt style={{ flex: 1 }} color={C.muted}>{x('total')}</Txt><Txt v="mono">{x('minutes', { n: total })}</Txt></View>
      <Button testID="lineup-run" label={x('runLineup')} icon="play" onPress={async () => { if (await lib.startLineup(items)) { analytics.track('lineup_started', { count: items.length }); analytics.track('mode_selected', { gameId: items[0]!.gameId, mode: items[0]!.mode }); fx.success(); router.push(lineupHref(items[0]!)); } }} />
    </GlassCard> : null}
  </Screen>;
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10 } });
