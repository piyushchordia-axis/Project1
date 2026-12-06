import React, { useEffect } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { Easing, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { PartyAction, PartyState, PartyView, Player } from '@party-night/engine';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { advHref, type AdvId, type AdvUI, type WORLD } from '@/lib/advancedCopy';
import { Avatar, Button, Confetti, ErrorBanner, GlassCard, Header, PlayerChip, SectionTitle, Txt, useTopPad } from '@/components/ui';

export type World = typeof WORLD[keyof typeof WORLD];
export type Dispatch = (a: PartyAction, opts?: { silent?: boolean }) => Promise<string | null>;
export interface AdvCtx {
  id: AdvId; state: PartyState; tv: PartyView; u: AdvUI; w: World; dispatch: Dispatch; now: number;
  /** Private projection — only call inside a held reveal. */
  peek: (pid: string) => PartyView;
  player: (pid?: string | null) => Player | undefined; name: (pid?: string | null) => string;
}

export function AdvScreen({ world, children, scroll = true }: { world: World; children: React.ReactNode; scroll?: boolean }) {
  const top = useTopPad();
  const insets = useSafeAreaInsets();
  const bottom = (Platform.OS === 'web' ? 34 : insets.bottom) + 24;
  const drift = useSharedValue(0);
  useEffect(() => { drift.value = withRepeat(withTiming(1, { duration: 10000, easing: Easing.inOut(Easing.sin) }), -1, true); }, [drift]);
  const s1 = useAnimatedStyle(() => ({ transform: [{ translateX: drift.value * 40 }, { translateY: drift.value * 24 }] }));
  const pad = { paddingTop: top, paddingBottom: bottom, paddingHorizontal: 20, gap: 18 };
  return (
    <View style={{ flex: 1, backgroundColor: world.bg }}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <Animated.View style={[styles.orb, { top: -160, left: -120, backgroundColor: world.orbA, opacity: 0.28 }, s1]} />
        <View style={[styles.orb, { bottom: -220, right: -160, backgroundColor: world.orbB, opacity: 0.12 }]} />
      </View>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={pad}>{children}</ScrollView> : <View style={[{ flex: 1 }, pad]}>{children}</View>}
      <ErrorBanner />
    </View>
  );
}

export function PickPlayers({ c, ids, value, onPick, multi }: { c: AdvCtx; ids: string[]; value: string[]; onPick: (id: string) => void; multi?: boolean }) {
  return (
    <View style={styles.wrap} accessibilityRole={multi ? undefined : 'radiogroup'}>
      {ids.map(pid => { const p = c.player(pid); return p ? <PlayerChip key={pid} player={p} selected={value.includes(pid)} onPress={() => onPick(pid)} /> : null; })}
    </View>
  );
}

export function AdvResults({ c, extra }: { c: AdvCtx; extra?: (p: Player) => React.ReactNode }) {
  const { setActiveGame } = useParty();
  const winners = (c.tv.winner ?? '').split(',').filter(Boolean);
  const ranked = [...c.state.players].sort((a, b) => (c.tv.scores[b.id] ?? 0) - (c.tv.scores[a.id] ?? 0));
  const top = winners.length ? winners : ranked.filter(p => (c.tv.scores[p.id] ?? 0) === (c.tv.scores[ranked[0]!.id] ?? 0)).map(p => p.id);
  const leave = async (to: 'again' | 'hub') => {
    if (!(await setActiveGame(null))) return;
    router.replace(to === 'again' ? advHref(c.id, 'setup') : '/');
  };
  return (
    <View style={{ flex: 1 }}>
      <AdvScreen world={c.w}>
        <Header back={false} kicker={c.u.results} title={c.u.games[c.id].name} />
        <Animated.View entering={ZoomIn.springify().damping(12)} style={{ alignItems: 'center', gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>{top.slice(0, 4).map(id => c.player(id) ? <Avatar key={id} player={c.player(id)!} size={80} ring /> : null)}</View>
          <Txt v="label" color={c.w.accent}>{c.u.winner}</Txt>
          <Txt v="title" center>{top.map(id => c.name(id)).join(' · ')}</Txt>
        </Animated.View>
        <SectionTitle right={<Txt v="small" color={C.green}>{c.u.added}</Txt>}>{c.u.results}</SectionTitle>
        {ranked.map((p, i) => {
          const pts = c.tv.scores[p.id] ?? 0;
          return (
            <GlassCard key={p.id} delay={i * 50} accent={top.includes(p.id) ? c.w.accent : undefined} style={styles.row}>
              <Txt v="mono" color={C.muted}>{i + 1}</Txt>
              <Avatar player={p} size={40} />
              <View style={{ flex: 1 }}><Txt v="h3" numberOfLines={1}>{p.name}</Txt>{extra?.(p)}</View>
              <Txt v="mono" color={pts < 0 ? C.red : c.w.accent}>{pts > 0 && (c.id === 'poker' || c.id === 'teenpatti') ? '+' : ''}{pts} <Txt v="small" color={C.muted}>{c.u.pts}</Txt></Txt>
            </GlassCard>
          );
        })}
        <Button icon="rotate-ccw" label={c.u.playAgain} onPress={() => leave('again')} />
        <Button variant="ghost" icon="home" label={c.u.backHub} onPress={() => leave('hub')} />
      </AdvScreen>
      <Confetti />
    </View>
  );
}

export const kit = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
const styles = StyleSheet.create({
  ...kit,
  orb: { position: 'absolute', width: 440, height: 440, borderRadius: 220 },
});
