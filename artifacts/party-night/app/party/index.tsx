import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { useLibrary } from '@/lib/library';
import { GlassCard, Header, Screen, SectionTitle, Txt, type IconName } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';
import { LineupPanel } from '@/components/extras/Lineup';
import type { XKey } from '@/lib/extrasCopy';

type Tile = { href: string; icon: IconName; color: string; title: XKey; sub: XKey };
const SECTIONS: { title: XKey; tiles: Tile[] }[] = [
  { title: 'plan', tiles: [
    { href: '/party/lineup', icon: 'compass', color: C.amber, title: 'lineup', sub: 'lineupSub' },
    { href: '/party/occasions', icon: 'gift', color: C.pink, title: 'occasions', sub: 'occasionsSub' },
  ] },
  { title: 'scorers', tiles: [
    { href: '/party/tool/judgement', icon: 'award', color: C.violet, title: 'judgement', sub: 'judgementSub' },
    { href: '/party/tool/rummy', icon: 'layers', color: C.green, title: 'rummy', sub: 'rummySub' },
    { href: '/party/tool/gully', icon: 'target', color: C.cyan, title: 'gully', sub: 'gullySub' },
    { href: '/party/tool/lucky', icon: 'star', color: C.amber, title: 'lucky', sub: 'luckySub' },
    { href: '/party/tool/sounds', icon: 'volume-2', color: C.pink, title: 'sounds', sub: 'soundsSub' },
    { href: '/party/tool/santa', icon: 'gift', color: C.red, title: 'santa', sub: 'santaSub' },
  ] },
  { title: 'keep', tiles: [
    { href: '/party/groups', icon: 'users', color: C.green, title: 'groups', sub: 'groupsSub' },
    { href: '/party/packs', icon: 'book', color: C.violet, title: 'packs', sub: 'packsSub' },
  ] },
  { title: 'bigger', tiles: [
    { href: '/party/mystery', icon: 'search', color: C.cyan, title: 'mystery', sub: 'mysterySub' },
    { href: '/party/transport', icon: 'cpu', color: C.faint, title: 'transport', sub: 'transportSub' },
  ] },
];

export default function PartyExtras() {
  const x = useX(); const lib = useLibrary(); const { players } = useParty();
  const occ = lib.occasion, star = occ ? players.find(p => p.id === occ.starIds[0]) : undefined;
  return <Screen>
    <Header kicker={x('extras')} title={x('extras')} />
    <Txt color={C.muted}>{x('extrasSub')}</Txt>
    {occ ? <GlassCard accent={C.amber} onPress={() => router.push('/party/occasions' as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Feather name="star" size={22} color={C.amber} />
      <View style={{ flex: 1 }}><Txt v="label" color={C.amber}>{x('activeOcc')}</Txt><Txt v="h3">{x(occ.occasion === 'kids' ? 'kidsOcc' : occ.occasion)}{star ? ` · ${star.emoji} ${star.name}` : ''}</Txt></View>
    </GlassCard> : null}
    <LineupPanel compact />
    {SECTIONS.map((s, si) => <View key={s.title} style={{ gap: 10 }}>
      <SectionTitle>{x(s.title)}</SectionTitle>
      <View style={styles.grid}>
        {s.tiles.map((t, i) => <View key={t.href} style={styles.cell}>
          <GlassCard delay={(si * 3 + i) * 30} testID={`extras-${t.title}`} onPress={() => router.push(t.href as Href)} style={{ gap: 8, minHeight: 124 }}>
            <View style={[styles.icon, { backgroundColor: t.color + '24' }]}><Feather name={t.icon} size={20} color={t.color} /></View>
            <Txt v="h3">{x(t.title)}</Txt>
            <Txt v="small" color={C.muted}>{x(t.sub)}</Txt>
          </GlassCard>
        </View>)}
      </View>
    </View>)}
  </Screen>;
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '47.5%', flexGrow: 1 },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
