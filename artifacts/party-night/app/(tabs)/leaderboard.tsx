import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import {router} from 'expo-router';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { C, F } from '@/constants/theme';
import { standings, useParty, type Standing } from '@/lib/store';
import { setLandscape, useStayAwake } from '@/lib/device';
import { Avatar, Backdrop, Button, ConfirmDialog, EmptyState, GlassCard, IconButton, Screen, SectionTitle, TableSplit, Txt, useTopPad } from '@/components/ui';
import {accountCopy} from '@/lib/accountCopy';
import{useLibrary}from'@/lib/library';
import{sessionUnfinished}from'@/lib/session';
import {recapCopy} from '@/lib/writingCopy';
import {gameName,isLegacy,nightCopy,nightDate} from '@/lib/nightCopy';
import {fx} from '@/lib/feedback';

function Podium({ list }: { list: Standing[] }) {
  const order = [list[1], list[0], list[2]];
  const heights = [96, 132, 76];
  const colors = [C.cyan, C.amber, C.pink];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, justifyContent: 'center' }}>
      {order.map((s, i) => s ? (
        <Animated.View key={s.id} entering={ZoomIn.delay(i * 120).springify()} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <Avatar player={s} size={i === 1 ? 64 : 50} ring />
          <Txt style={{ fontFamily: F.display }} numberOfLines={1}>{s.name}</Txt>
          <View style={[styles.step, { height: heights[i], backgroundColor: colors[i] + '22', borderColor: colors[i] }]}>
            <Txt v="title" color={colors[i]}>{s.points}</Txt>
            <Txt v="label" color={colors[i]}>{i === 1 ? '1st' : i === 0 ? '2nd' : '3rd'}</Txt>
          </View>
        </Animated.View>
      ) : <View key={i} style={{ flex: 1 }} />)}
    </View>
  );
}

function TableBoard({ list }: { list: Standing[] }) {
  return (
    <View style={{ width: '90%', gap: 6 }}>
      {list.slice(0, 6).map((s, i) => (
        <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt v="h2" color={i === 0 ? C.amber : C.muted} style={{ width: 28 }}>{i + 1}</Txt>
          <Avatar player={s} size={38} />
          <Txt v="h2" style={{ flex: 1 }} numberOfLines={1}>{s.name}</Txt>
          <Txt v="title" color={C.amber}>{s.points}</Txt>
        </View>
      ))}
    </View>
  );
}

export default function Leaderboard() {
  const { t, rounds: allRounds, tonightRounds, nightBook, players, resetTonight,settings, activeGame, imposterRound,roomSession } = useParty();
  const lib=useLibrary();
  const gameOpen = !!roomSession?.active||sessionUnfinished(activeGame) || (!!imposterRound && imposterRound.phase !== 'results')||!!(lib.judgement&&!lib.judgement.finished)||!!(lib.rummy&&!lib.rummy.recorded)||!!(lib.gully&&!lib.gully.recorded);
  const nc = nightCopy(settings.appLang);
  const [confirm, setConfirm] = useState(false);
  const [nightId, setNightId] = useState<string | null>(null);
  const archive = useMemo(() => nightBook.nights
    .filter(n => n.endedAt !== undefined && n.id !== nightBook.activeNightId)
    .map(n => ({ ...n, count: allRounds.filter(r => r.nightId === n.id).length }))
    .filter(n => n.count > 0)
    .sort((a, b) => b.startedAt - a.startedAt), [nightBook, allRounds]);
  const picked = nightId ? archive.find(n => n.id === nightId) ?? null : null;
  const rounds = picked ? allRounds.filter(r => r.nightId === picked.id) : tonightRounds;
  const [table, setTable] = useState(false);
  const [land, setLand] = useState(false);
  const top = useTopPad();
  useStayAwake(table);
  const list = standings(rounds, players);

  return (
    <Screen tabbed>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Txt v="title">{t.board.title}</Txt>
          <Txt color={C.muted}>{t.board.sub}</Txt>
        </View>
        {list.length > 0 && !picked && <IconButton icon="columns" label={t.common.tableMode} onPress={() => setTable(true)} />}
      </View>

      {picked && (
        <GlassCard accent={C.cyan} style={{ gap: 8, paddingLeft: 24 }} testID="archived-banner">
          <Txt v="label" color={C.cyan}>{nc.viewing}</Txt>
          <Txt v="h3">{nc.nightOf(nightDate(picked.startedAt, settings.appLang))}</Txt>
          <Txt v="small" color={C.muted}>{picked.endReason === 'idle' ? nc.idle : nc.ended} · {nc.roundsN(picked.count)}</Txt>
          <Button size="md" variant="ghost" icon="arrow-left" label={nc.backTonight} onPress={() => setNightId(null)} testID="back-tonight" />
        </GlassCard>
      )}

      {list.length === 0 ? (
        <EmptyState icon="award" title={t.board.emptyTitle} body={t.board.emptyBody} />
      ) : (
        <>
          <View accessible accessibilityLabel={`${nc.tonightPts}. ${nc.tonightPtsSub}`}>
            <Txt v="label" color={C.amber}>{picked ? nc.nightOf(nightDate(picked.startedAt, settings.appLang)) : nc.tonightPts}</Txt>
            <Txt v="small" color={C.muted}>{nc.tonightPtsSub}</Txt>
          </View>
          <GlassCard style={{ paddingTop: 22 }}><Podium list={list} /></GlassCard>
          <Button icon="share-2" label={recapCopy(settings.appLang).open} onPress={() => router.push(picked ? { pathname: '/recap', params: { night: picked.id } } : '/recap')} testID="open-recap" />
          {list.slice(3).map((s, i) => (
            <Animated.View key={s.id} entering={FadeInDown.delay(i * 40).springify()} style={styles.row}>
              <Txt v="h3" color={C.muted} style={{ width: 26 }}>{i + 4}</Txt>
              <Avatar player={s} size={38} />
              <Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{s.name}</Txt>
              <Txt v="h3" color={C.amber}>{s.points} <Txt v="small" color={C.muted}>{t.common.pts}</Txt></Txt>
            </Animated.View>
          ))}
          <SectionTitle>{t.board.history} · {rounds.length}</SectionTitle>
          {[...rounds].reverse().map(r => (
            <View key={r.roundId} style={styles.round}>
              <Feather name={r.game === 'imposter' ? 'eye-off' : 'bar-chart-2'} size={18} color={r.game === 'imposter' ? C.neonCyan : C.cyan} />
              <View style={{ flex: 1 }}>
                <Txt v="small" style={{ fontFamily: F.display }}>{gameName(r.game, settings.appLang, t.imposter.name)} · {t.board.winners(r.winner ?? '')}</Txt>
                <Txt v="small" color={C.muted} numberOfLines={1}><Txt v="small" color={C.faint}>{nc.raw}: </Txt>{r.entries.filter(e => e.points !== 0).map(e => `${e.name} ${e.points > 0 ? '+' : ''}${e.points}`).join('  ·  ') || '0'}</Txt>
                {isLegacy(r) ? <Txt v="small" color={C.amber} testID={`legacy-${r.roundId}`}>{nc.legacy}</Txt> : null}
              </View>
              <Txt v="small" color={C.faint}>{new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Txt>
            </View>
          ))}
          <Button variant="ghost" icon="save" label={accountCopy(settings.appLang).save} onPress={()=>router.push('/account')}/>
        </>
      )}

      {!picked && nightBook.activeNightId ? (
        <View style={{ gap: 6 }}>
          <Button variant="danger" icon="moon" label={nc.endNight} disabled={gameOpen} onPress={() => setConfirm(true)} testID="end-night" />
          {gameOpen ? <Txt v="small" color={C.amber} center testID="end-night-blocked" accessibilityLiveRegion="polite">{nc.finishFirst}</Txt> : null}
        </View>
      ) : null}

      <SectionTitle>{nc.archived}</SectionTitle>
      {archive.length === 0 ? <Txt v="small" color={C.faint}>{nc.archivedEmpty}</Txt> : archive.map(n => {
        const on = n.id === nightId;
        return (
          <Pressable key={n.id} testID={`night-${n.id}`} accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={`${nc.nightOf(nightDate(n.startedAt, settings.appLang))}, ${nc.roundsN(n.count)}`}
            onPress={() => { fx.select(); setNightId(on ? null : n.id); }}
            style={[styles.row, on && { borderColor: C.cyan }]}>
            <Feather name="moon" size={18} color={on ? C.cyan : C.muted} />
            <Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{nc.nightOf(nightDate(n.startedAt, settings.appLang))}</Txt>
            <Txt v="small" color={C.muted}>{nc.roundsN(n.count)}</Txt>
          </Pressable>
        );
      })}

      <ConfirmDialog visible={confirm} danger title={nc.endTitle} body={nc.endBody} confirmLabel={nc.endNight}
        onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); if (gameOpen) return; fx.warn(); void resetTonight(); }} />

      <Modal visible={table} animationType="fade" onRequestClose={() => { setTable(false); setLandscape(false); setLand(false); }} supportedOrientations={['portrait', 'landscape']}>
        <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: top }}>
          <Backdrop />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16 }}>
            <IconButton icon="rotate-cw" label={t.common.rotate} active={land} onPress={async () => { const ok = await setLandscape(!land); if (ok) setLand(!land); }} />
            <IconButton icon="x" label={t.common.close} onPress={() => { setTable(false); setLandscape(false); setLand(false); }} />
          </View>
          <TableSplit><TableBoard list={list} /></TableSplit>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { width: '100%', borderTopLeftRadius: 18, borderTopRightRadius: 18, borderWidth: 1.5, borderBottomWidth: 0, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: C.glass, borderWidth: 1, borderColor: C.border },
  round: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
});
