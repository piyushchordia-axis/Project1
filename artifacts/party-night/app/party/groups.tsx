import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { C } from '@/constants/theme';
import { makeId, useParty } from '@/lib/store';
import { useLibrary } from '@/lib/library';
import { fx } from '@/lib/feedback';
import { Avatar, Button, EmptyState, GlassCard, Header, Input, Screen, Txt } from '@/components/ui';
import { PlayerPicker, useX } from '@/components/extras/Scorers';
import { SyncBadge } from '@/components/extras/SyncBadge';

export default function Groups() {
  const x = useX(); const { players } = useParty(); const lib = useLibrary();
  const [creating, setCreating] = useState(false); const [name, setName] = useState('');
  const [chosen, setChosen] = useState<string[]>(() => players.map(p => p.id));
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true); setErr(null);
    try { await lib.saveGroup({ id: makeId('group'), name: name.trim(), players: players.filter(p => chosen.includes(p.id)), nights: [] }); fx.success(); setCreating(false); setName(''); }
    catch (e) { setErr(e instanceof Error ? e.message : x('saveFail')); } finally { setBusy(false); }
  };
  return <Screen>
    <Header kicker={x('keep')} title={x('groups')} right={<SyncBadge />} />
    {!lib.loaded ? <View style={{ gap: 10 }}>{[0, 1].map(i => <View key={i} style={styles.skel} />)}</View> : null}
    {lib.loaded && !lib.groups.length && !creating ? <EmptyState icon="users" title={x('noGroups')} body={x('noGroupsBody')} action={<Button size="md" icon="plus" label={x('newGroup')} onPress={() => setCreating(true)} />} /> : null}
    {lib.groups.map((g, i) => <GlassCard key={g.id} delay={i * 40} testID={`group-${g.id}`} onPress={() => router.push(`/party/group/${g.id}` as Href)} style={{ gap: 8 }}>
      <Txt v="h2">{g.name}</Txt>
      <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>{g.players.map(p => <Avatar key={p.id} player={p} size={28} />)}</View>
      <Txt v="small" color={C.muted}>{x('nights')}: {g.nights.length}</Txt>
    </GlassCard>)}
    {creating ? <GlassCard style={{ gap: 12 }}>
      <Input testID="group-name" value={name} maxLength={80} placeholder={x('groupName')} onChangeText={setName} />
      <PlayerPicker x={x} chosen={chosen} setChosen={setChosen} min={1} />
      {err ? <Txt color={C.red}>{err}</Txt> : null}
      <Button testID="group-create" label={x('save')} icon="check" disabled={!name.trim() || busy} onPress={create} />
      <Button variant="ghost" size="sm" label={x('cancel')} onPress={() => setCreating(false)} />
    </GlassCard> : lib.groups.length ? <Button variant="soft" icon="plus" label={x('newGroup')} onPress={() => setCreating(true)} /> : null}
  </Screen>;
}
const styles = StyleSheet.create({ skel: { height: 96, borderRadius: 24, backgroundColor: C.glass } });
