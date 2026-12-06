import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getGame, seededRng, type Lang, type PartyConfig } from '@party-night/engine';
import { getGamePack } from '@party-night/content';
import { C, F } from '@/constants/theme';
import { FAMILY_COLOR, GAMES } from '@/lib/i18n';
import { makeId, useParty } from '@/lib/store';
import { fx } from '@/lib/feedback';
import {useRemoteContent} from '@/lib/remote';
import { DEFAULTS, NO_PACK, TEAM_GAMES, gameHref, gameUI, isPartyId } from '@/lib/gameCopy';
import { PackPicker, usePackItems } from '@/components/extras/PackPicker';
import { useLibrary } from '@/lib/library';
import { occasionTeams } from '@/lib/occasionApply';
import { xc } from '@/lib/extrasCopy';
import { Avatar, Button, EmptyState, GlassCard, Header, PlayerChip, Screen, SectionTitle, Segment, Stepper, ToggleRow, Txt } from '@/components/ui';
import { ContentLangPicker } from '@/components/ContentLangPicker';
import { fallbackContentLang, type ContentLang } from '@party-night/content';

export default function GameSetup() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { players, settings, updateImposterSetup, setActiveGame, reportError, t } = useParty();
  const u = gameUI(settings.appLang);
  const remote=useRemoteContent();
  const valid = isPartyId(id);
  const meta = valid ? getGame(id).meta : null;
  const def = valid ? DEFAULTS[id] : DEFAULTS.jasoos;
  const [chosen, setChosen] = useState<string[]>(() => players.slice(0, meta?.maxPlayers ?? 20).map(p => p.id));
  const [lang, setLang] = useState<ContentLang>(() => fallbackContentLang(id, settings.imposter.contentLang));
  const [seconds, setSeconds] = useState(def.seconds);
  const [rounds, setRounds] = useState(def.rounds);
  const [detective, setDetective] = useState(false);
  const [lives, setLives] = useState(3);
  const [teamOverride, setTeamOverride] = useState<Record<string, 'A' | 'B'>>({});
  const busy = useRef(false);
  const [starting, setStarting] = useState(false);
  const [customPack, setCustomPack] = useState('');
  const customItems = usePackItems(customPack, id);
  const occ = useLibrary().occasion;

  const isTeam = TEAM_GAMES.includes(id);
  const sel = useMemo(() => players.filter(p => chosen.includes(p.id)), [players, chosen]);
  const sideTeams = useMemo(() => occasionTeams(occ, sel), [occ, sel]);
  const teams = useMemo(() => Object.fromEntries(sel.map((p, i) => [p.id, teamOverride[p.id] ?? sideTeams?.[p.id] ?? (i % 2 ? 'B' : 'A')])) as Record<string, 'A' | 'B'>, [sel, teamOverride, sideTeams]);
  const items = useMemo(() => (valid && !NO_PACK.includes(id) ? getGamePack(id, lang, 'family').items : []), [id, lang, valid]);

  if (!valid || !meta) return <Screen><Header title="" /><EmptyState icon="slash" title="?" body={id} /></Screen>;
  const info = GAMES.find(g => g.id === id)!;
  const col = FAMILY_COLOR[info.family];
  const g = u.games[id];
  const countOk = sel.length >= meta.minPlayers && sel.length <= meta.maxPlayers;
  const teamsOk = !isTeam || new Set(Object.values(teams)).size >= 2;
  const packOk = NO_PACK.includes(id) || items.length > 0;
  const ok = countOk && teamsOk && packOk && !starting && remote.enabled(id);

  const toggle = (pid: string) => setChosen(c => {
    if (c.includes(pid)) return c.filter(x => x !== pid);
    if (c.length >= meta.maxPlayers) { fx.warn(); return c; }
    return [...c, pid];
  });
  const pickLang = (l: ContentLang) => { setLang(l); updateImposterSetup({ contentLang: l }); };

  const start = async () => {
    if (busy.current || !ok) return;
    busy.current = true; setStarting(true);
    try {
      if(customPack&&!customItems?.length)throw new Error('Custom pack is empty');
      const selectedItems=NO_PACK.includes(id)?items:customPack?customItems!:(await remote.loadPack(id,lang,'family')).items;
      const config: PartyConfig = {
        roundId: makeId(id), items:selectedItems, seconds: Math.max(5, seconds), rounds: Math.min(30, Math.max(1, rounds)),
        ...(isTeam ? { teams } : {}), ...(id === 'wink' ? { detective } : {}), ...(id === 'dhamaka' ? { lives } : {}),
      };
      const state = getGame(id).createState(config, sel, seededRng(Math.floor(Math.random() * 2 ** 31)));
      const saved = await setActiveGame(state);
      if (saved) { fx.success(); router.replace(gameHref(id, 'play')); }
    } catch (e) {
      fx.warn(); reportError(e instanceof Error ? e.message : String(e));
    } finally { busy.current = false; setStarting(false); }
  };

  return (
    <Screen>
      <Header kicker={u.setup} title={g.name} right={<Button size="sm" variant="ghost" icon="book-open" label={u.howtoLink} onPress={() => router.push(gameHref(id, 'howto'))} />} />
      <Txt color={col} style={{ fontFamily: F.display }}>{g.tag}</Txt>

      <SectionTitle right={<Txt v="small" color={countOk ? C.green : C.amber}>{sel.length} · {u.pickPlayers(meta.minPlayers, meta.maxPlayers)}</Txt>}>{u.players}</SectionTitle>
      {players.length === 0 ? (
        <EmptyState icon="user-plus" title={u.pickPlayers(meta.minPlayers, meta.maxPlayers)} body={t.common.players}
          action={<Button size="md" label={t.common.add} icon="user-plus" onPress={() => router.replace('/')} />} />
      ) : (
        <View style={styles.wrap}>
          {players.map(p => <PlayerChip key={p.id} player={p} selected={chosen.includes(p.id)} dim={!chosen.includes(p.id)} onPress={() => toggle(p.id)} />)}
        </View>
      )}

      {isTeam && sel.length > 0 && (
        <>
          <SectionTitle right={<Txt v="small" color={teamsOk ? C.muted : C.amber}>{teamsOk ? u.teamTap : u.needTeams}</Txt>}>{u.teams}</SectionTitle>
          {sideTeams ? <Txt v="small" color={C.pink}>{xc(settings.appLang)('teamsFromSides')}</Txt> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(['A', 'B'] as const).map(team => (
              <GlassCard key={team} style={{ flex: 1, gap: 8, minHeight: 120, borderColor: team === 'A' ? C.pink : C.cyan }}>
                <Txt v="label" color={team === 'A' ? C.pink : C.cyan}>{u.team(team)}</Txt>
                {sel.filter(p => teams[p.id] === team).map(p => (
                  <Pressable key={p.id} testID={`team-${p.id}`} onPress={() => { fx.select(); setTeamOverride(o => ({ ...o, [p.id]: team === 'A' ? 'B' : 'A' })); }}
                    style={({ pressed }) => [styles.teamRow, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                    <Avatar player={p} size={28} /><Txt v="small" numberOfLines={1} style={{ flex: 1 }}>{p.name}</Txt>
                  </Pressable>
                ))}
              </GlassCard>
            ))}
          </View>
        </>
      )}

      {!NO_PACK.includes(id) && (
        <GlassCard style={{ gap: 12 }}>
          <Txt v="label" color={C.muted}>{u.contentLang}</Txt>
          <ContentLangPicker gameId={id} value={lang} onChange={pickLang} uiLang={settings.appLang} />
          <Txt v="small" color={packOk ? C.muted : C.amber}>{packOk ? u.packCount(items.length) : u.emptyPack}</Txt>
        </GlassCard>
      )}
      {!NO_PACK.includes(id) && <PackPicker gameId={id} value={customPack} onChange={setCustomPack} />}

      <GlassCard style={{ gap: 14 }}>
        {def.timed && <Stepper label={u.seconds} value={seconds} min={5} max={600} onChange={setSeconds} format={n => `${n}`} />}
        {def.timed && (
          <View style={styles.wrap}>
            {[15, 30, 45, 60, 90, 120, 300].map(n => (
              <Pressable key={n} onPress={() => { fx.select(); setSeconds(n); }} style={[styles.quick, seconds === n && { backgroundColor: col, borderColor: col }]}>
                <Txt v="small" color={seconds === n ? C.ink : C.muted} style={{ fontFamily: F.display }}>{n}s</Txt>
              </Pressable>
            ))}
          </View>
        )}
        {id !== 'wink' && id !== 'jasoos' && <Stepper label={u.rounds} value={rounds} min={1} max={30} onChange={setRounds} />}
        {id === 'dhamaka' && <Stepper label={u.lives} value={lives} min={1} max={5} onChange={setLives} />}
        {id === 'wink' && <ToggleRow icon="shield" label={u.detective} sub={u.detectiveSub} value={detective} onChange={setDetective} />}
      </GlassCard>

      <Button testID="start-game" label={u.startGame} icon="play" disabled={!ok} onPress={start} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 999, backgroundColor: C.glass },
  quick: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.border },
});
