import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { groupStats, type SavedGroup } from '@party-night/engine';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { useLibrary } from '@/lib/library';
import { gameLabel, nightIdFor } from '@/lib/extras';
import { fx } from '@/lib/feedback';
import { Avatar, Button, ConfirmDialog, EmptyState, GlassCard, Header, Input, Screen, SectionTitle, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';
import { SyncBadge } from '@/components/extras/SyncBadge';

export default function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const x = useX(); const party = useParty(); const lib = useLibrary();
  const g = lib.groups.find(q => q.id === id);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ask, setAsk] = useState(false); const [rename, setRename] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const stats = useMemo(() => { if (!g) return null; try { return groupStats(g); } catch { return null; } }, [g]);
  if (!g) return <Screen><Header title={x('groups')} /><EmptyState icon="users" title={x('noGroups')} body={x('noGroupsBody')} /></Screen>;
  const who = (pid: string) => g.players.find(p => p.id === pid) ?? g.nights.flatMap(n => n.rounds.flatMap(r => r.entries)).find(e => e.id === pid);
  const rows = Object.entries(stats?.players ?? {}).map(([pid, r]) => ({ pid, ...r })).sort((a, b) => b.wins - a.wins || b.trophies - a.trophies || b.bestStreak - a.bestStreak);
  const save = async (next: SavedGroup, ok: string) => {
    setBusy(true);
    try { await lib.saveGroup(next); fx.success(); setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : x('saveFail') }); } finally { setBusy(false); }
  };
  const saveNight = () => {
    const selectedId=party.nightBook.activeNightId??[...party.nightBook.nights].reverse().find(n=>party.rounds.some(r=>r.nightId===n.id))?.id;
    const selected=party.rounds.filter(r=>r.nightId===selectedId);
    if (!selected.length||!selectedId) { setMsg({ ok: false, text: x('noRounds') }); return; }
    if(selected.length>200||g.nights.filter(n=>n.id!==selectedId).length>=366){setMsg({ok:false,text:x('saveFail')});return;}
    const rounds = selected.slice(0, 200).map(r => ({ roundId: r.roundId, game: r.game, entries: r.entries.slice(0, 20).map(e => ({ id: e.id, name: e.name, emoji: e.emoji, points: e.points })), outcome:r.outcome,...(r.stats ? { stats: r.stats } : {}) }));
    const nid = selectedId;
    const others = g.nights.filter(n => n.id !== nid);
    save({ ...g,players:g.players.map(p=>party.players.find(current=>current.id===p.id)??p), nights: [...others, { id: nid, at: Date.now(), rounds }] }, x('nightSaved'));
  };
  return <Screen>
    <Header kicker={x('groups')} title={g.name} right={<SyncBadge />} />
    <GlassCard style={{ gap: 10 }}>
      <SectionTitle>{x('members')}</SectionTitle>
      <View style={styles.wrap}>{g.players.map(p => <View key={p.id} style={styles.row}><Avatar player={p} size={30} /><Txt v="small">{p.name}</Txt></View>)}</View>
      <Button testID="group-save-night" label={x('saveNight')} icon="moon" disabled={busy} onPress={saveNight} />
      <Button size="sm" variant="soft" icon="user-check" label={x('useRoster')} disabled={busy} onPress={async () => {
        let ok = true; for (const p of g.players) ok = (await party.savePlayer(p)) && ok;
        setMsg(ok ? { ok: true, text: x('done') } : { ok: false, text: x('saveFail') });
      }} />
      {msg ? <Txt color={msg.ok ? C.green : C.red}>{msg.text}</Txt> : null}
    </GlassCard>
    <SectionTitle right={<Txt v="small" color={C.muted}>{x('nights')}: {stats?.nightsPlayed ?? 0}</Txt>}>{x('hall')}</SectionTitle>
    {!rows.length ? <Txt color={C.muted}>{x('noRounds')}</Txt> : rows.map((r, i) => {
      const p = who(r.pid); if (!p) return null;
      const h2h = Object.entries(r.headToHead).sort((a, b) => b[1] - a[1]).slice(0, 2);
      return <Animated.View key={r.pid} entering={FadeInDown.delay(i * 50)}>
        <GlassCard accent={i === 0 ? C.amber : undefined} style={{ gap: 8 }}>
          <View style={styles.row}>
            {i === 0 ? <Feather name="award" size={20} color={C.amber} /> : <Txt v="mono" color={C.faint}>{i + 1}</Txt>}
            <Avatar player={{ emoji: p.emoji, color: 'color' in p ? p.color : C.violet }} size={36} />
            <Txt v="h3" style={{ flex: 1 }}>{p.name}</Txt>
          </View>
          <View style={styles.stats}>
            <Stat label={x('wins')} v={r.wins} /><Stat label={x('trophies')} v={r.trophies} /><Stat label={x('streak')} v={r.bestStreak} />
          </View>
          {Object.keys(r.byGame).length ? <Txt v="small" color={C.muted}>{x('byGame')}: {Object.entries(r.byGame).map(([gid, n]) => `${gameLabel(gid)} ${n}`).join(' · ')}</Txt> : null}
          {h2h.length ? <Txt v="small" color={C.faint}>{x('h2h')}: {h2h.map(([o, c]) => x('beats', { n: who(o)?.name ?? '?', c })).join(' · ')}</Txt> : null}
        </GlassCard>
      </Animated.View>;
    })}
    {rename !== null ? <GlassCard style={{ gap: 10 }}>
      <Input value={rename} maxLength={80} onChangeText={setRename} placeholder={x('groupName')} />
      <Button size="md" label={x('save')} disabled={!rename.trim() || busy} onPress={async () => { await save({ ...g, name: rename.trim() }, x('done')); setRename(null); }} />
    </GlassCard> : <Button variant="ghost" size="sm" icon="edit-2" label={x('edit')} onPress={() => setRename(g.name)} />}
    <Button variant="danger" size="sm" icon="trash-2" label={x('del')} onPress={() => setAsk(true)} />
    <ConfirmDialog visible={ask} danger title={x('del')} body={g.name} confirmLabel={x('del')} onCancel={() => setAsk(false)} onConfirm={async () => { setAsk(false); try { await lib.deleteGroup(g.id); router.back(); } catch { setMsg({ ok: false, text: x('saveFail') }); } }} />
  </Screen>;
}
function Stat({ label, v }: { label: string; v: number }) {
  return <View style={{ flex: 1 }}><Txt v="mono">{v}</Txt><Txt v="small" color={C.faint}>{label}</Txt></View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stats: { flexDirection: 'row', gap: 10 },
});
