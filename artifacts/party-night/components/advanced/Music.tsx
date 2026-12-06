import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { Easing, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { C } from '@/constants/theme';
import { usePartyMusic } from '@/lib/music';
import { fx } from '@/lib/feedback';
import { Button, GlassCard, HandoffScreen, PlayerChip, Txt } from '@/components/ui';
import { PickPlayers, kit, type AdvCtx } from './kit';

function Bar({ i, color }: { i: number; color: string }) {
  const h = useSharedValue(0.3);
  useEffect(() => {
    h.value = withDelay(i * 90, withRepeat(withSequence(withTiming(1, { duration: 260 + (i % 3) * 90, easing: Easing.out(Easing.quad) }), withTiming(0.25, { duration: 300 })), -1, true));
  }, [h, i]);
  const s = useAnimatedStyle(() => ({ transform: [{ scaleY: h.value }] }));
  return <Animated.View style={[styles.bar, { backgroundColor: color }, s]} />;
}

export function MusicPlay({ c }: { c: AdvCtx }) {
  const phase = c.state.phase;
  usePartyMusic(phase === 'music');
  useEffect(() => { if (phase === 'stopped') { fx.alarm(); fx.heavy(); } }, [phase]);
  const alive = c.state.players.map(p => p.id).filter(id => !c.tv.out.includes(id));

  if (phase === 'ready') {
    const p = c.id === 'parcel' ? c.player(c.tv.currentPlayerId) : undefined;
    return (
      <>
        {p ? <HandoffScreen player={p} title={c.u.games.parcel.tag} /> : <GlassCard accent={c.w.accent}><Txt v="h2">{c.u.alive(alive.length)}</Txt><Txt color={C.muted}>{c.u.games.freeze.tag}</Txt></GlassCard>}
        {c.id === 'freeze' && <View style={kit.wrap}>{c.state.players.map(pl => <PlayerChip key={pl.id} player={pl} dim={c.tv.out.includes(pl.id)} />)}</View>}
        <Button icon="music" label={c.u.startMusic} onPress={() => c.dispatch({ type: 'start' })} />
      </>
    );
  }
  if (phase === 'music') {
    return (
      <View style={{ alignItems: 'center', gap: 22, paddingVertical: 20 }}>
        <View style={styles.eq}>{Array.from({ length: 9 }, (_, i) => <Bar key={i} i={i} color={[c.w.orbA, c.w.accent, C.cyan][i % 3]!} />)}</View>
        <Txt v="title" center>{c.u.dancing}</Txt>
        <Txt color={C.muted} center>{c.u.stopsAnytime}</Txt>
      </View>
    );
  }
  // stopped
  return <Stopped c={c} alive={alive} />;
}

function Stopped({ c, alive }: { c: AdvCtx; alive: string[] }) {
  const [pick, setPick] = React.useState<string | null>(null);
  return (
    <>
      <Animated.View entering={ZoomIn.springify().damping(10)} style={{ alignItems: 'center', gap: 8 }}>
        <View style={[styles.stop, { backgroundColor: c.w.accent }]}><Feather name="pause" size={48} color={C.ink} /></View>
        <Txt v="title" center>{c.u.stopped}</Txt>
      </Animated.View>
      {c.id === 'parcel' && c.tv.prompt ? (
        <GlassCard accent={c.w.accent} style={{ gap: 6, paddingVertical: 24 }}>
          <Txt v="label" color={c.w.accent}>{c.u.forfeit}</Txt>
          <Txt v="h2">{c.tv.prompt}</Txt>
        </GlassCard>
      ) : null}
      <Txt v="h3">{c.id === 'parcel' ? c.u.whoHeld : c.u.whoOut}</Txt>
      <PickPlayers c={c} ids={c.id === 'parcel' ? c.state.players.map(p => p.id) : alive} value={pick ? [pick] : []} onPick={setPick} />
      <Button icon={c.id === 'parcel' ? 'check' : 'user-x'} variant={c.id === 'parcel' ? 'primary' : 'danger'} label={c.id === 'parcel' ? c.u.forfeit : c.u.markOut} disabled={!pick}
        onPress={() => { if (pick) c.dispatch({ type: c.id === 'parcel' ? 'forfeit' : 'out', playerId: pick }); }} />
    </>
  );
}

const styles = StyleSheet.create({
  eq: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 160 },
  bar: { width: 18, height: 160, borderRadius: 9 },
  stop: { width: 110, height: 110, borderRadius: 34, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
});
