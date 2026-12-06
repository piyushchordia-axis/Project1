import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { Player } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { standings, useParty } from '@/lib/store';
import { useTools } from '@/lib/tools';
import { fx } from '@/lib/feedback';
import { Avatar, Button, EmptyState, GlassCard, PlayerChip, Screen, SectionTitle, Txt } from '@/components/ui';
import { PlayerSheet } from '@/components/PlayerSheet';
import { useLibrary } from '@/lib/library';
import { gameName, nightCopy, resumeHref } from '@/lib/nightCopy';
import{sessionUnfinished}from'@/lib/session';

export default function Hub() {
  const { t, players, tonightRounds: rounds, settings, updateSettings, imposterRound, activeGame,roomSession } = useParty();
  const lib = useLibrary();
  const tools=useTools();
  const nc = nightCopy(settings.appLang);
  // Previews show only game/tool name and player count: never roles, words, drafts or hands.
  const resumes: { key: string; icon: React.ComponentProps<typeof Feather>['name']; title: string; sub: string; go: () => void }[] = [];
  if(roomSession?.active)resumes.push({key:'room',icon:'users',title:roomSession.code,sub:nc.resumeGame,go:()=>router.push('/room')});
  for(const [id,active]of [['timers',tools.timers.some(t=>!!t.endAt)],['stopwatch',!!tools.stopwatch.startAt],['turns',!!tools.turns.endAt]] as const)if(active)resumes.push({key:id,icon:'clock',title:t.toolkit.tools[id]![0],sub:nc.resumeTool,go:()=>router.push(`/tool/${id}`)});
  if(lib.santaPass)resumes.push({key:'santa',icon:'gift',title:'Secret Santa',sub:nc.resumeTool,go:()=>router.push('/party/tool/santa')});
  if (activeGame && sessionUnfinished(activeGame)) resumes.push({ key: 'game', icon: 'play-circle', title: gameName(activeGame.gameId, settings.appLang, t.imposter.name), sub: `${nc.resumeGame} · ${nc.resumePlayers(activeGame.players.length)}`, go: () => router.push(resumeHref(activeGame)) });
  if (lib.judgement && !lib.judgement.finished) resumes.push({ key: 'judgement', icon: 'award', title: nc.judgement, sub: `${nc.resumeTool} · ${nc.resumePlayers(lib.judgement.players.length)}`, go: () => router.push('/party/tool/judgement') });
  if (lib.rummy && !lib.rummy.recorded) resumes.push({ key: 'rummy', icon: 'layers', title: nc.rummy, sub: `${nc.resumeTool} · ${nc.resumePlayers(lib.rummy.players.length)}`, go: () => router.push('/party/tool/rummy') });
  if (lib.gully && !lib.gully.recorded) resumes.push({ key: 'gully', icon: 'target', title: nc.gully, sub: `${nc.resumeTool} · ${nc.resumePlayers(lib.gully.teams[0].length + lib.gully.teams[1].length)}`, go: () => router.push('/party/tool/gully') });
  if (lib.lineup && !lib.lineup.completed) resumes.push({ key: 'lineup', icon: 'compass', title: nc.resumeLineup, sub: `${Math.min(lib.lineup.index + 1, lib.lineup.items.length)}/${lib.lineup.items.length}`, go: () => router.push('/party/lineup') });
  const [sheet, setSheet] = useState<{ open: boolean; player: Player | null }>({ open: false, player: null });
  const need = Math.max(0, 3 - players.length);
  const inProgress = imposterRound && imposterRound.phase !== 'results';
  const top = standings(rounds, players).slice(0, 3);
  const running = tools.timers.filter(x => x.endAt != null).length;

  const startImposter = () => {
    if (inProgress) return router.push('/imposter/play');
    router.push(settings.imposterHowtoSeen ? '/imposter/setup' : '/imposter/howto');
  };
  const quickTimer = () => {
    const id = tools.addTimer(t.hub.quickTimerName, 60000, true);
    router.push({ pathname: '/tool/[id]', params: { id: 'timers', focus: id } });
  };

  return (
    <Screen tabbed>
      <Animated.View entering={FadeInDown.springify()} style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={styles.liveDot} />
          <Txt v="label" color={C.amber}>{t.hub.kicker}</Txt>
        </View>
        <Txt v="hero">{t.hub.title}</Txt>
      </Animated.View>

      {!settings.onboarded && (
        <GlassCard accent={C.amber} delay={60} style={{ gap: 10, paddingLeft: 24 }}>
          <Txt v="h3">{t.hub.introTitle}</Txt>
          {t.hub.introSteps.map((s, i) => (
            <View key={s} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={styles.stepNum}><Txt v="small" color={C.ink} style={{ fontFamily: F.display }}>{i + 1}</Txt></View>
              <Txt style={{ flex: 1 }}>{s}</Txt>
            </View>
          ))}
          <Pressable onPress={() => updateSettings({ onboarded: true })} style={{ alignSelf: 'flex-end' }} hitSlop={8}>
            <Txt color={C.amber} style={{ fontFamily: F.display }}>{t.hub.introDismiss}</Txt>
          </Pressable>
        </GlassCard>
      )}

      {/* Featured: Imposter world */}
      <Animated.View entering={FadeInDown.delay(100).springify().damping(15)}>
        <View style={styles.feature}>
          <View style={[styles.slab, { backgroundColor: C.neonMagenta, top: -40, right: -50, transform: [{ rotate: '22deg' }] }]} />
          <View style={[styles.slab, { backgroundColor: C.neonCyan, width: 90, height: 90, top: 70, right: 30, transform: [{ rotate: '-14deg' }] }]} />
          <View style={styles.eyeBadge}><Feather name="eye-off" size={26} color={C.imposterInk} /></View>
          <Txt v="label" color={C.neonCyan}>{t.hub.featured}</Txt>
          <Txt v="hero" style={{ fontSize: 48 }}>{t.imposter.name}</Txt>
          <Txt color="#D9D4F2" style={{ maxWidth: 240 }}>{t.hub.imposterTag}</Txt>
          <View style={{ gap: 10, marginTop: 14 }}>
            <Button variant="neon" icon={inProgress ? 'play-circle' : 'play'} label={inProgress ? t.hub.resume : t.hub.play} onPress={startImposter} disabled={!inProgress && need > 0} testID="play-imposter" />
            {need > 0 && !inProgress ? <Txt v="small" color={C.neonCyan} center>{t.hub.needMore(need)}</Txt> : (
              <Pressable onPress={() => router.push('/imposter/howto')} hitSlop={6} style={{ alignSelf: 'center' }}>
                <Txt v="small" color={C.muted} style={{ textDecorationLine: 'underline' }}>{t.hub.howTo}</Txt>
              </Pressable>
            )}
          </View>
        </View>
      </Animated.View>

      {resumes.length > 0 && (
        <GlassCard delay={130} accent={C.pink} style={{ gap: 10, paddingLeft: 24 }} testID="resume-card">
          <Txt v="label" color={C.pink}>{nc.resumeTitle}</Txt>
          {resumes.map(r => (
            <Pressable key={r.key} testID={`resume-${r.key}`} accessibilityRole="button" accessibilityLabel={`${nc.resume}: ${r.title}`}
              onPress={() => { fx.tap(); r.go(); }} style={styles.resumeRow}>
              <Feather name={r.icon} size={20} color={C.amber} />
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: F.display }} numberOfLines={1}>{r.title}</Txt>
                <Txt v="small" color={C.muted} numberOfLines={1}>{r.sub}</Txt>
              </View>
              <Txt v="small" color={C.pink} style={{ fontFamily: F.display }}>{nc.resume}</Txt>
            </Pressable>
          ))}
        </GlassCard>
      )}

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1.25 }}>
          <GlassCard delay={160} onPress={quickTimer} style={{ gap: 8, minHeight: 138 }} testID="quick-timer">
            <View style={[styles.tileIcon, { backgroundColor: C.amber }]}><Feather name="zap" size={20} color={C.ink} /></View>
            <Txt v="h3">{t.hub.quickTimer}</Txt>
            <Txt v="small" color={C.muted}>{t.hub.quickTimerSub}</Txt>
          </GlassCard>
        </View>
        <View style={{ flex: 1 }}>
          <GlassCard delay={200} onPress={() => router.push('/toolkit')} style={{ gap: 8, minHeight: 138 }}>
            <View style={[styles.tileIcon, { backgroundColor: C.violet }]}><Feather name="tool" size={20} color={C.text} /></View>
            <Txt v="h3">{t.hub.toolkitTile}</Txt>
            <Txt v="small" color={running ? C.amber : C.muted}>{running ? t.toolkit.running(running) : t.hub.toolkitSub}</Txt>
          </GlassCard>
        </View>
      </View>

      <SectionTitle right={players.length ? <Txt v="small" color={C.muted}>{players.length}/20</Txt> : null}>{t.hub.crew}</SectionTitle>
      {players.length === 0 ? (
        <EmptyState icon="user-plus" title={t.hub.emptyCrewTitle} body={t.hub.emptyCrewBody}
          action={<Button size="md" icon="plus" label={t.hub.addPlayer} onPress={() => setSheet({ open: true, player: null })} testID="add-player" />} />
      ) : (
        <GlassCard delay={240} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {players.map(p => <PlayerChip key={p.id} player={p} onPress={() => setSheet({ open: true, player: p })} />)}
            {players.length < 20 && (
              <Pressable testID="add-player" onPress={() => { fx.tap(); setSheet({ open: true, player: null }); }} style={styles.addChip}>
                <Feather name="plus" size={18} color={C.amber} />
                <Txt style={{ fontFamily: F.display }} color={C.amber}>{t.hub.addPlayer}</Txt>
              </Pressable>
            )}
          </View>
          <Txt v="small" color={C.faint}>{t.hub.crewHint}</Txt>
        </GlassCard>
      )}

      <SectionTitle>{t.hub.tonight}</SectionTitle>
      <GlassCard delay={280} onPress={() => router.push('/leaderboard')} style={{ gap: 12 }} testID="open-board">
        {top.length === 0 ? (
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <Feather name="award" size={30} color={C.violet} />
            <Txt color={C.muted} style={{ flex: 1 }}>{t.hub.noRounds}</Txt>
          </View>
        ) : (
          <>
            <Txt v="small" color={C.muted}>{t.hub.rounds(rounds.length)} · {nc.tonightPts}</Txt>
            {top.map((s, i) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Txt v="h3" color={[C.amber, C.muted, '#C98A5A'][i]} style={{ width: 22 }}>{i + 1}</Txt>
                <Avatar player={s} size={36} />
                <Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{s.name}</Txt>
                <Txt v="h3" color={C.amber}>{s.points}</Txt>
              </View>
            ))}
          </>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end' }}>
          <Txt v="small" color={C.pink} style={{ fontFamily: F.display }}>{t.hub.openBoard}</Txt>
          <Feather name="arrow-right" size={16} color={C.pink} />
        </View>
      </GlassCard>

      <PlayerSheet visible={sheet.open} player={sheet.player} onClose={() => setSheet({ open: false, player: null })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.pink },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.amber, alignItems: 'center', justifyContent: 'center' },
  feature: { backgroundColor: '#140F2A', borderRadius: 30, padding: 22, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(61,242,255,0.35)' },
  slab: { position: 'absolute', width: 170, height: 170, borderRadius: 34, opacity: 0.9 },
  eyeBadge: { position: 'absolute', top: 92, right: 52, width: 52, height: 52, borderRadius: 16, backgroundColor: C.neonCyan, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-14deg' }], zIndex: 2 },
  tileIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  resumeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border },
  addChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 999, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.amber },
});
