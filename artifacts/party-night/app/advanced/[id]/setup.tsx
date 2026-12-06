import { ContentLangPicker } from '@/components/ContentLangPicker';
import { fallbackContentLang, type ContentLang } from '@party-night/content';
import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getGame, seededRng, type Lang, type PartyConfig } from '@party-night/engine';
import { getGamePack } from '@party-night/content';
import { C, F } from '@/constants/theme';
import { makeId, useParty } from '@/lib/store';
import { fx } from '@/lib/feedback';
import {useRemoteContent} from '@/lib/remote';
import { advHref, advUI, isAdvId, worldOf, WORLD } from '@/lib/advancedCopy';
import { AdvScreen, kit } from '@/components/advanced/kit';
import {
  Button, EmptyState, GlassCard, Header, IconButton, Input, PlayerChip, SectionTitle, Segment, Stepper, ToggleRow, Txt,
} from '@/components/ui';

interface Blind { small: number; big: number; seconds: number }
const num = (v: string) => Math.max(0, Math.floor(Number(v.replace(/\D/g, '')) || 0));

export default function AdvancedSetup() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { players, settings, updateImposterSetup, setActiveGame, reportError, t } = useParty();
  const u = advUI(settings.appLang);
  const remote=useRemoteContent();
  const valid = isAdvId(id);
  const meta = valid ? getGame(id).meta : null;
  const [chosen, setChosen] = useState<string[]>(() => players.slice(0, meta?.maxPlayers ?? 20).map(p => p.id));
  const [lang, setLang] = useState<ContentLang>(() => fallbackContentLang(id, settings.imposter.contentLang));
  const [level, setLevel] = useState<'family' | 'friends'>('family');
  const [mafiaN, setMafiaN] = useState(1);
  const [doctor, setDoctor] = useState(true);
  const [detective, setDetective] = useState(true);
  const [jester, setJester] = useState(false);
  const [seconds, setSeconds] = useState(180);
  const [rounds, setRounds] = useState(6);
  const [buyIn, setBuyIn] = useState(1000);
  const [boot, setBoot] = useState(10);
  const [blinds, setBlinds] = useState<Blind[]>([{ small: 5, big: 10, seconds: 600 }, { small: 10, big: 20, seconds: 600 }]);
  const busy = useRef(false);
  const [starting, setStarting] = useState(false);
  const sel = useMemo(() => players.filter(p => chosen.includes(p.id)), [players, chosen]);
  const items = useMemo(() => (id === 'parcel' ? getGamePack('parcel', lang, level).items : []), [id, lang, level]);

  if (!valid || !meta) return <AdvScreen world={WORLD.disco}><Header title="" /><EmptyState icon="slash" title="?" body={id} /></AdvScreen>;
  const w = worldOf(id);
  const tracker = id === 'poker' || id === 'teenpatti';
  const n = sel.length;
  const maxMafia = Math.max(1, Math.floor(n / 2) - 1);
  const mafiaCount = Math.min(mafiaN, maxMafia);
  const rolesOk = id !== 'mafia' || (mafiaCount < Math.floor(n / 2) && mafiaCount + (doctor ? 1 : 0) + (detective ? 1 : 0) + (jester ? 1 : 0) < n);
  const countOk = n >= meta.minPlayers && n <= meta.maxPlayers;
  const packOk = id !== 'parcel' || items.length > 0;
  const blindsOk = id !== 'poker' || blinds.every(b => b.small > 0 && b.big >= b.small && b.seconds >= 5);
  const moneyOk = !tracker || (buyIn > 0 && buyIn <= 1_000_000 && boot > 0 && boot <= 1_000_000);
  const ok = countOk && rolesOk && packOk && blindsOk && moneyOk && !starting && remote.enabled(id);
  const levels: ('family' | 'friends')[] = settings.ageGate === 'family' ? ['family'] : ['family', 'friends'];

  const toggle = (pid: string) => setChosen(c => (c.includes(pid) ? c.filter(x => x !== pid) : c.length >= meta.maxPlayers ? (fx.warn(), c) : [...c, pid]));
  const setBlind = (i: number, k: keyof Blind, v: number) => setBlinds(b => b.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const start = async () => {
    if (busy.current || !ok) return;
    busy.current = true; setStarting(true);
    try {
      const config: PartyConfig = {
        roundId: makeId(id), items:id==='parcel'?(await remote.loadPack(id,lang,level)).items:items, seconds: id === 'mafia' ? Math.max(5, seconds) : 60,
        rounds: id === 'parcel' ? rounds : id === 'freeze' ? Math.min(30, n) : 30,
        ...(id === 'mafia' ? { mafia: mafiaCount, doctor, detective, jester } : {}),
        ...(tracker ? { buyIn, boot } : {}), ...(id === 'poker' ? { blindLevels: blinds } : {}),
      };
      const state = getGame(id).createState(config, sel, seededRng(Math.floor(Math.random() * 2 ** 31)));
      if (await setActiveGame(state)) { fx.success(); router.replace(advHref(id, 'play')); }
    } catch (e) { fx.warn(); reportError(e instanceof Error ? e.message : String(e)); }
    finally { busy.current = false; setStarting(false); }
  };

  return (
    <AdvScreen world={w}>
      <Header kicker={u.setup} title={u.games[id].name} right={<Button size="sm" variant="ghost" icon="book-open" label={u.rules} onPress={() => router.push(advHref(id, 'howto'))} />} />
      <Txt color={w.accent} style={{ fontFamily: F.display }}>{u.games[id].tag}</Txt>
      <SectionTitle right={<Txt v="small" color={countOk ? C.green : C.amber}>{n} · {u.range(meta.minPlayers, meta.maxPlayers)}</Txt>}>{u.players}</SectionTitle>
      {players.length === 0 ? (
        <EmptyState icon="user-plus" title={u.range(meta.minPlayers, meta.maxPlayers)} body={t.common.players}
          action={<Button size="md" icon="user-plus" label={t.common.add} onPress={() => router.replace('/')} />} />
      ) : (
        <View style={kit.wrap}>{players.map(p => <PlayerChip key={p.id} player={p} selected={chosen.includes(p.id)} dim={!chosen.includes(p.id)} onPress={() => toggle(p.id)} />)}</View>
      )}

      {id === 'mafia' && (
        <GlassCard accent={w.accent} style={{ gap: 14 }}>
          <Stepper label={u.mafiaCount} value={mafiaCount} min={1} max={maxMafia} onChange={setMafiaN} />
          <ToggleRow icon="plus-square" label={u.doctor} value={doctor} onChange={setDoctor} />
          <ToggleRow icon="search" label={u.detective} value={detective} onChange={setDetective} />
          <ToggleRow icon="smile" label={u.jester} sub={u.jesterSub} value={jester} onChange={setJester} />
          <Stepper label={u.dayLength} value={seconds} min={30} max={600} onChange={v => setSeconds(v < seconds ? Math.max(30, seconds - 30) : Math.min(600, seconds + 30))} />
          {!rolesOk && n > 0 ? <Txt v="small" color={C.amber}>{u.tooManyRoles}</Txt> : null}
        </GlassCard>
      )}

      {tracker && (
        <GlassCard accent={w.accent} style={{ gap: 12 }}>
          <Txt v="small" color={w.soft}>{u.pointsOnly}</Txt>
          <View style={kit.row}>
            <Txt style={{ flex: 1 }}>{u.buyIn}</Txt>
            <Input keyboardType="number-pad" value={String(buyIn)} onChangeText={v => setBuyIn(num(v))} style={{ width: 130, textAlign: 'center' }} accessibilityLabel={u.buyIn} />
          </View>
          {id === 'teenpatti' && (
            <View style={kit.row}>
              <Txt style={{ flex: 1 }}>{u.boot}</Txt>
              <Input keyboardType="number-pad" value={String(boot)} onChangeText={v => setBoot(num(v))} style={{ width: 130, textAlign: 'center' }} accessibilityLabel={u.boot} />
            </View>
          )}
        </GlassCard>
      )}

      {id === 'poker' && (
        <GlassCard style={{ gap: 12 }}>
          <SectionTitle right={<IconButton icon="plus" label={u.addLevel} size={36} onPress={() => setBlinds(b => { const l = b[b.length - 1] ?? { small: 5, big: 10, seconds: 600 }; return [...b, { small: l.small * 2, big: l.big * 2, seconds: l.seconds }]; })} />}>{u.blinds}</SectionTitle>
          {blinds.map((b, i) => (
            <View key={i} style={[kit.row, { gap: 8 }]}>
              <Txt v="label" color={w.accent} style={{ width: 24 }}>{i + 1}</Txt>
              <Input keyboardType="number-pad" value={String(b.small)} onChangeText={v => setBlind(i, 'small', num(v))} style={{ flex: 1, textAlign: 'center' }} accessibilityLabel={u.small} />
              <Input keyboardType="number-pad" value={String(b.big)} onChangeText={v => setBlind(i, 'big', num(v))} style={{ flex: 1, textAlign: 'center' }} accessibilityLabel={u.big} />
              <Input keyboardType="number-pad" value={String(Math.round(b.seconds / 60))} onChangeText={v => setBlind(i, 'seconds', num(v) * 60)} style={{ width: 64, textAlign: 'center' }} accessibilityLabel={u.seconds} />
              <IconButton icon="trash-2" label="-" size={34} onPress={() => setBlinds(x => (x.length > 1 ? x.filter((_, j) => j !== i) : x))} />
            </View>
          ))}
          <Txt v="small" color={C.faint}>{u.small} · {u.big} · min</Txt>
        </GlassCard>
      )}

      {id === 'parcel' && (
        <GlassCard style={{ gap: 12 }}>
          <Txt v="label" color={C.muted}>{u.contentLang}</Txt>
          <ContentLangPicker gameId={id} value={lang} onChange={l => { setLang(l); updateImposterSetup({ contentLang: l }); }} uiLang={settings.appLang} />
          <Txt v="label" color={C.muted}>{u.level}</Txt>
          <Segment<'family' | 'friends'> value={level} onChange={setLevel} options={(['family', 'friends'] as const).map(l => ({ value: l, label: u.levels[l], disabled: !levels.includes(l) }))} />
          <Txt v="small" color={packOk ? C.muted : C.amber}>{packOk ? u.packCount(items.length) : u.emptyPack}</Txt>
          <Stepper label={u.rounds} value={rounds} min={1} max={30} onChange={setRounds} />
        </GlassCard>
      )}

      <Button icon="play" label={u.start} disabled={!ok} onPress={start} />
    </AdvScreen>
  );
}
