import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { OCCASIONS, type Occasion } from '@party-night/engine';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { useLibrary } from '@/lib/library';
import { gameLabel } from '@/lib/extras';
import { lineupHref } from '@/lib/lineupFlow';
import { fx } from '@/lib/feedback';
import { analytics } from '@/lib/analytics';
import { Avatar, Button, EmptyState, GlassCard, Header, PlayerChip, Screen, SectionTitle, Segment, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';
import type { XKey } from '@/lib/extrasCopy';

const ACCENT: Record<string, string> = { amber: C.amber, pink: C.pink, violet: C.violet, cyan: C.cyan, green: C.green };
const LABEL: Record<Occasion, XKey> = { birthday: 'birthday', sangeet: 'sangeet', kitty: 'kitty', office: 'office', kids: 'kidsOcc' };
const ICON = { birthday: 'gift', sangeet: 'music', kitty: 'coffee', office: 'briefcase', kids: 'smile' } as const;

export default function Occasions() {
  const x = useX(); const { players, settings, updateSettings, updateImposterSetup } = useParty(); const lib = useLibrary();
  const [occ, setOcc] = useState<Occasion>(lib.occasion?.occasion ?? 'birthday');
  const [stars, setStars] = useState<string[]>(lib.occasion?.starIds ?? []);
  const [sides, setSides] = useState<Record<string, 'bride' | 'groom'>>(lib.occasion?.sides ?? {});
  const o = OCCASIONS[occ], accent = ACCENT[o.accent] ?? C.amber;
  const needStars = occ === 'birthday' ? 1 : occ === 'sangeet' ? 2 : 0;
  const apply = async () => {
    const items = o.games.map(g => ({ gameId: g, minutes: 15, mode: (['kitna', 'tambola', 'punchline', 'gunguna'].includes(g) ? 'room' : 'pass') as 'room' | 'pass' }));
    const lock = o.kidsOnly || occ === 'office';
    // Restore whatever age gate was in force before any earlier occasion, then lock to family for kids/office.
    const prevAgeGate = lib.occasion?.prevAgeGate ?? settings.ageGate;
    if (lock) { await updateSettings({ ageGate: 'family' }); await updateImposterSetup({ level: 'family', category: 'all' }); }
    else if (lib.occasion?.prevAgeGate) await updateSettings({ ageGate: lib.occasion.prevAgeGate });
    await lib.setExtras({ occasion: { occasion: occ, starIds: stars.slice(0, needStars), ...(occ === 'sangeet' ? { sides } : {}), at: Date.now(), ...(lock ? { prevAgeGate } : {}) } });
    if (await lib.startLineup(items, occ)) { analytics.track('lineup_started', { count: items.length }); analytics.track('mode_selected', { gameId: items[0]!.gameId, mode: items[0]!.mode }); fx.success(); router.push(lineupHref(items[0]!)); }
  };
  return <Screen>
    <Header kicker={x('plan')} title={x('occasions')} />
    <View style={styles.wrap}>{(Object.keys(OCCASIONS) as Occasion[]).map(k => <GlassCard key={k} testID={`occ-${k}`} accent={k === occ ? ACCENT[OCCASIONS[k].accent] : undefined} onPress={() => { fx.select(); setOcc(k); setStars([]); }} style={styles.tile}>
      <Feather name={ICON[k]} size={20} color={ACCENT[OCCASIONS[k].accent]} /><Txt v="h3">{x(LABEL[k])}</Txt>
    </GlassCard>)}</View>
    <GlassCard accent={accent} style={{ gap: 10 }}>
      <SectionTitle>{x('lineup')}</SectionTitle>
      {o.games.map((g, i) => <Txt key={g}>{i + 1}. {gameLabel(g)}</Txt>)}
      {occ === 'kids' ? <Txt v="small" color={C.green}>{x('kidsLock')}</Txt> : null}
      {occ === 'sangeet' ? <Txt v="small" color={C.pink}>{x('teamsFromSides')}</Txt> : null}
      {occ === 'office' ? <Txt v="small" color={C.cyan}>{x('officeNote')}</Txt> : null}
    </GlassCard>
    {needStars ? players.length < needStars ? <EmptyState icon="user-plus" title={x('pickPlayers')} body={x('needPlayers', { n: needStars })} /> : <GlassCard style={{ gap: 10 }}>
      <SectionTitle>{occ === 'birthday' ? x('birthdayStar') : x('couple')}</SectionTitle>
      <View style={styles.wrap}>{players.map(p => <PlayerChip key={p.id} player={p} selected={stars.includes(p.id)} onPress={() => setStars(stars.includes(p.id) ? stars.filter(s => s !== p.id) : [...stars, p.id].slice(-needStars))} />)}</View>
      {stars.length ? <Txt v="small" color={C.muted}>{occ === 'birthday' ? x('kitnaAbout', { n: players.find(p => p.id === stars[0])?.name ?? '' }) : x('coupleQuiz')}</Txt> : null}
      {occ === 'sangeet' ? players.filter(p => !stars.includes(p.id)).map(p => <View key={p.id} style={styles.row}>
        <Avatar player={p} size={28} /><Txt style={{ flex: 1 }}>{p.name}</Txt>
        <View style={{ width: 200 }}><Segment options={[{ value: 'bride', label: x('bride') }, { value: 'groom', label: x('groom') }]} value={sides[p.id] ?? 'bride'} onChange={v => setSides({ ...sides, [p.id]: v })} accent={C.pink} /></View>
      </View>) : null}
    </GlassCard> : null}
    <Button testID="occ-apply" label={x('applyOcc')} icon="play" disabled={stars.length < needStars} onPress={apply} />
    {lib.occasion ? <Button variant="ghost" size="sm" icon="x" label={x('clearOcc')} onPress={async () => { if (lib.occasion?.prevAgeGate) await updateSettings({ ageGate: lib.occasion.prevAgeGate }); await lib.setExtras({ occasion: null }); }} /> : null}
    <Button variant="ghost" size="sm" icon="compass" label={x('lineup')} onPress={() => router.push('/party/lineup' as Href)} />
  </Screen>;
}
const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '47%', flexGrow: 1, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
