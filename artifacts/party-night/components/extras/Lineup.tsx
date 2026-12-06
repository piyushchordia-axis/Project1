import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { C } from '@/constants/theme';
import { useLibrary } from '@/lib/library';
import { router } from 'expo-router';
import { gameLabel } from '@/lib/extras';
import { lineupHref } from '@/lib/lineupFlow';
import { Button, GlassCard, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

/** Active lineup progress card: resumable after restarts, advances from Tonight's ledger. */
export function LineupPanel({ compact }: { compact?: boolean }) {
  const x = useX(); const lib = useLibrary(); const run = lib.lineup;
  if (!run) return null;
  const cur = run.items[run.index];
  return <Animated.View entering={FadeInDown} layout={LinearTransition}>
    <GlassCard accent={run.completed ? C.green : C.amber} style={{ gap: 10 }} testID="lineup-panel">
      <View style={styles.row}>
        <Txt v="label" color={run.completed ? C.green : C.amber} style={{ flex: 1 }}>{run.completed ? x('lineupDone') : x('upNow')}</Txt>
        <Txt v="small" color={C.muted}>{x('progress', { a: Math.min(run.index, run.items.length), b: run.items.length })}</Txt>
      </View>
      <View style={styles.track}>{run.items.map((it, i) => <View key={`${it.gameId}-${i}`} style={[styles.seg, { backgroundColor: i < run.index ? C.green : i === run.index && !run.completed ? C.amber : C.glassStrong }]} />)}</View>
      {!compact ? run.items.map((it, i) => <View key={`${it.gameId}-r${i}`} style={[styles.row, { opacity: i < run.index ? 0.5 : 1 }]}>
        <Feather name={i < run.index ? 'check-circle' : i === run.index ? 'play-circle' : 'circle'} size={18} color={i < run.index ? C.green : i === run.index ? C.amber : C.faint} />
        <Txt style={{ flex: 1 }}>{gameLabel(it.gameId)}</Txt>
        <Txt v="small" color={C.faint}>{it.mode === 'room' ? x('room') : x('pass')} · {x('minutes', { n: it.minutes })}</Txt>
      </View>) : null}
      {cur && !run.completed ? <>
        <Txt v="h2">{gameLabel(cur.gameId)}</Txt>
        <Button testID="lineup-play" label={x('start')} icon="play" onPress={() => router.push(lineupHref(cur))} />
        <View style={styles.row}>
          <Button size="sm" variant="ghost" icon="skip-forward" label={cur.gameId === 'luckydraw' ? x('markDone') : x('skip')} onPress={() => lib.skipLineup()} />
          <Button size="sm" variant="ghost" icon="x" label={x('endLineup')} onPress={() => lib.setExtras({ lineup: null })} />
        </View>
        {!compact ? <Txt v="small" color={C.faint}>{x('autoAdvance')}</Txt> : null}
      </> : <Button size="sm" variant="ghost" icon="x" label={x('endLineup')} onPress={() => lib.setExtras({ lineup: null })} />}
    </GlassCard>
  </Animated.View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 6, borderRadius: 3 },
});
