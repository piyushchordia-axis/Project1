import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { C, F } from '@/constants/theme';
import { FAMILY_COLOR, GAMES, type Family } from '@/lib/i18n';
import { useParty } from '@/lib/store';
import { gameHref, gameUI, isPartyId } from '@/lib/gameCopy';
import { ROOM_ONLY, advHref, advUI, isAdvId, roomHref } from '@/lib/advancedCopy';
import { fx } from '@/lib/feedback';
import { writingName } from '@/lib/writingCopy';
import { M7_ACCENT, M7_ICON, M7_IDS, M7_PASS, M7_PLAYERS, isM7Id, m7Copy } from '@/lib/m7Copy';
import { m7Href } from '@/lib/m7Nav';
import { EmptyState, Input, Screen, Txt, useToast, type IconName } from '@/components/ui';

const M7_FAMILY: Record<string, Family> = { nakli: 'quiz', ulta: 'quiz', handcricket: 'table', ekminute: 'social', gunguna: 'music' };
const ALL_GAMES = [...GAMES, ...M7_IDS.map(id => ({ id, name: m7Copy('en').games[id].name, family: M7_FAMILY[id]!, players: `${M7_PLAYERS[id][0]}–${M7_PLAYERS[id][1]}`, icon: M7_ICON[id], mode: m7Copy('en').games[id].mode }))];
const FAMS: (Family | 'all')[] = ['all', 'secret', 'word', 'social', 'quiz', 'table', 'music'];

export default function Games() {
  const { t, settings, imposterRound, activeGame } = useParty();
  const gu = gameUI(settings.appLang);
  const au = advUI(settings.appLang);
  const mu = m7Copy(settings.appLang);
  const [q, setQ] = useState('');
  const [fam, setFam] = useState<Family | 'all'>('all');
  const toast = useToast();
  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase();
    return ALL_GAMES.filter(g => (fam === 'all' || g.family === fam) && (!s || g.name.toLocaleLowerCase().includes(s) || (isM7Id(g.id) ? mu.games[g.id].name : '').toLocaleLowerCase().includes(s) || (writingName(g.id, settings.appLang) ?? '').toLocaleLowerCase().includes(s) || t.games.families[g.family].toLocaleLowerCase().includes(s)));
  }, [q, fam, t, settings.appLang, mu]);

  const open = (id: string) => {
    if (isM7Id(id)) {
      const resumable = M7_PASS.includes(id) && activeGame && activeGame.gameId === id && activeGame.phase !== 'results';
      router.push(m7Href(id, resumable ? 'play' : 'howto'));
      return;
    }
    if (isPartyId(id)) {
      if (activeGame && activeGame.gameId === id && activeGame.phase !== 'results') router.push(gameHref(id, 'play'));
      else router.push(gameHref(id, 'howto'));
      return;
    }
    if (isAdvId(id)) {
      if (activeGame && activeGame.gameId === id && activeGame.phase !== 'results') router.push(advHref(id, 'play'));
      else router.push(advHref(id, 'howto'));
      return;
    }
    if (ROOM_ONLY.includes(id)) { router.push(roomHref(id)); return; }
    if (id !== 'imposter') { fx.warn(); toast.show(t.games.soonToast); return; }
    if (imposterRound && imposterRound.phase !== 'results') router.push('/imposter/play');
    else router.push(settings.imposterHowtoSeen ? '/imposter/setup' : '/imposter/howto');
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen tabbed>
        <View>
          <Txt v="title">{t.games.title}</Txt>
          <Txt color={C.muted}>{t.games.sub}</Txt>
        </View>
        <View>
          <Input value={q} onChangeText={setQ} placeholder={t.games.search} style={{ paddingLeft: 46 }} testID="game-search" />
          <Feather name="search" size={18} color={C.faint} style={{ position: 'absolute', left: 16, top: 16 }} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -20 }}>
          <View style={{ width: 12 }} />
          {FAMS.map(f => {
            const on = f === fam;
            const col = f === 'all' ? C.amber : FAMILY_COLOR[f];
            return (
              <Pressable key={f} onPress={() => { fx.select(); setFam(f); }} style={[styles.filter, on && { backgroundColor: col, borderColor: col }]}>
                <Txt v="small" color={on ? C.ink : C.muted} style={{ fontFamily: F.display }}>{f === 'all' ? t.games.all : t.games.families[f]}</Txt>
              </Pressable>
            );
          })}
          <View style={{ width: 12 }} />
        </ScrollView>

        {list.length === 0 ? <EmptyState icon="search" title={t.games.noMatch} body={q} /> : (
          <View style={styles.grid}>
            {list.map((g, i) => {
              const hero = g.id === 'imposter';
              const room = ROOM_ONLY.includes(g.id);
              const live = hero || isPartyId(g.id) || isAdvId(g.id) || room || isM7Id(g.id);
              const resume = activeGame?.gameId === g.id && activeGame.phase !== 'results';
              const col = isM7Id(g.id) ? C[M7_ACCENT[g.id]] : g.id==='jhootha'?C.amber:g.id==='punchline'?C.pink:g.id==='kitna'?C.neonCyan:FAMILY_COLOR[g.family];
              return (
                <Animated.View key={g.id} layout={LinearTransition.springify()} entering={FadeInDown.delay(Math.min(i, 10) * 30).springify()} style={hero ? { width: '100%' } : styles.cell}>
                  <Pressable testID={`game-${g.id}`} onPress={() => open(g.id)} style={({ pressed }) => [styles.tile, hero && styles.liveTile, live && !hero && { borderColor: col + '66' }, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
                    {hero && <View style={[styles.liveSlab, { backgroundColor: C.neonMagenta }]} />}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={[styles.icon, { backgroundColor: hero ? C.neonCyan : col + '22' }]}>
                        <Feather name={g.icon as IconName} size={22} color={hero ? C.imposterInk : col} />
                      </View>
                      <View style={[styles.pill, room ? { backgroundColor: C.cyan } : live ? { backgroundColor: C.green } : { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                        {!live && <Feather name="lock" size={11} color={C.muted} />}
                        <Txt v="label" color={live ? C.ink : C.muted} style={{ fontSize: 11, letterSpacing: 1 }}>{resume ? t.common.resume : room ? au.roomTag : live ? t.common.live : t.common.soon}</Txt>
                      </View>
                    </View>
                    <Txt v={hero ? 'title' : 'h3'} color={live ? C.text : '#CFCBE3'} numberOfLines={2}>{isM7Id(g.id) ? mu.games[g.id].name : isPartyId(g.id) ? gu.games[g.id].name : isAdvId(g.id) ? au.games[g.id].name : writingName(g.id, settings.appLang) ?? g.name}</Txt>
                    <Txt v="small" color={hero ? C.neonCyan : live ? col : C.faint}>{t.games.families[g.family]} · {isM7Id(g.id) ? mu.games[g.id].mode : g.players}</Txt>
                    {hero && <Txt color="#D9D4F2">{t.imposter.tagline}</Txt>}
                    {(isPartyId(g.id) || isAdvId(g.id) || isM7Id(g.id)) && <Txt v="small" color={C.muted} numberOfLines={2}>{isM7Id(g.id) ? mu.games[g.id].tag : isPartyId(g.id) ? gu.games[g.id].tag : isAdvId(g.id) ? au.games[g.id].tag : ''}</Txt>}
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        )}
      </Screen>
      {toast.node}
    </View>
  );
}

const styles = StyleSheet.create({
  filter: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.glass },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '47.5%', flexGrow: 1 },
  tile: { backgroundColor: C.glass, borderRadius: 22, borderWidth: 1, borderColor: C.border, padding: 16, gap: 8, minHeight: 150, overflow: 'hidden' },
  liveTile: { backgroundColor: '#140F2A', borderColor: 'rgba(61,242,255,0.4)', borderWidth: 2, padding: 20 },
  liveSlab: { position: 'absolute', right: -40, bottom: -60, width: 160, height: 160, borderRadius: 34, transform: [{ rotate: '24deg' }], opacity: 0.85 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
});
