import { ContentLangPicker } from '@/components/ContentLangPicker';
import { fallbackContentLang, type ContentLang } from '@party-night/content';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {SessionBoundary,useGameDraft,useGameExitConfirmation} from '@/lib/session';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import {
  advanceBracket, createBracket, getGame, seededRng,normalizeOutcome,
  type Bracket, type Lang, type PartyAction, type PartyConfig, type PartyState, type PartyView, type Player,
} from '@party-night/engine';
import { getGamePack } from '@party-night/content';
import { C, F } from '@/constants/theme';
import { makeId, useParty } from '@/lib/store';
import { knockoutMatchState, type Knockout as KO, type KnockoutConfig as Cfg } from '@/lib/cricket-knockout';
import { fx } from '@/lib/feedback';
import { useNow } from '@/lib/tools';
import { useStayAwake } from '@/lib/device';
import { useRemoteContent } from '@/lib/remote';
import { roomHref } from '@/lib/advancedCopy';
import { PackPicker, usePackItems } from '@/components/extras/PackPicker';
import { useLibrary } from '@/lib/library';
import { occasionTeams } from '@/lib/occasionApply';
import { m7Href } from '@/lib/m7Nav';
import { M7_ACCENT, M7_ICON, M7_PASS, M7_PLAYERS, isM7Id, m7Copy, type M7Copy, type M7Id } from '@/lib/m7Copy';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { StrokePad, StrokeView, type Strokes } from '@/components/StrokePad';
import {
  Avatar, Button, ConfirmDialog, Confetti, CountdownRing, EmptyState, GlassCard, HandoffScreen, Header, IconButton,
  Input, PlayerChip, RevealCard, Screen, SectionTitle, Segment, Stepper, Txt, type IconName,
} from '@/components/ui';

const HUB = '/(tabs)/games' as unknown as Href;

type CricketMode = 'solo' | 'duel' | 'teams' | 'knockout';
const DEF: Record<M7Id, { seconds: number; rounds: number }> = {
  nakli: { seconds: 45, rounds: 2 }, ulta: { seconds: 90, rounds: 1 }, handcricket: { seconds: 3, rounds: 1 }, ekminute: { seconds: 60, rounds: 3 }, gunguna: { seconds: 60, rounds: 2 },
};

export default function M7Screen() {
  const { id = '', page } = useLocalSearchParams<{ id: string; page?: string }>();
  const { settings } = useParty();
  const L = m7Copy(settings.appLang);
  if (!isM7Id(id)) return <Screen><Header title="" /><EmptyState icon="slash" title="?" body={id} /></Screen>;
  if (page === 'play') return <SessionBoundary><Play id={id} L={L} /></SessionBoundary>;
  if (page === 'setup') return <Setup id={id} L={L} />;
  return <Howto id={id} L={L} />;
}

/* ---------------- How to ---------------- */
function Howto({ id, L }: { id: M7Id; L: M7Copy }) {
  const [step, setStep] = useState(0);
  const col = C[M7_ACCENT[id]];
  const g = L.games[id];
  const roomOnly = !M7_PASS.includes(id);
  const last = step === 2;
  const icons: IconName[] = [M7_ICON[id] as IconName, 'users', 'award'];
  const go = () => (roomOnly ? router.replace(roomHref(id)) : router.replace(m7Href(id, 'setup')));
  return (
    <Screen>
      <Header kicker={L.howto} title={g.name} right={<Button size="sm" variant="ghost" label={L.skip} onPress={go} />} />
      <Animated.View key={step} entering={ZoomIn.springify().damping(13)} style={styles.art}>
        <View style={[styles.slab, { backgroundColor: col, transform: [{ rotate: `${12 - step * 10}deg` }] }]} />
        <View style={[styles.phone, { borderColor: col }]}><Feather name={icons[step]!} size={60} color={col} /></View>
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        {[0, 1, 2].map(i => <View key={i} style={[styles.pip, { backgroundColor: i <= step ? col : C.border, width: i === step ? 28 : 10 }]} />)}
      </View>
      <Animated.View key={`t${step}`} entering={FadeIn.duration(260)} style={{ gap: 6, minHeight: 110 }}>
        <Txt v="label" color={col}>{step + 1} / 3 · {g.mode}</Txt>
        <Txt v="h2">{g.steps[step]}</Txt>
      </Animated.View>
      <GlassCard accent={col} style={{ gap: 6 }}>
        <Txt v="label" color={col}>{L.rules}</Txt>
        <Txt v="small" color={C.muted}>{g.rules}</Txt>
        {roomOnly && <Txt v="small" color={C.amber}>{L.roomOnly}</Txt>}
      </GlassCard>
      <Button testID="m7-howto-next" label={last ? (roomOnly ? L.openRoom : L.toSetup) : L.next} icon={last ? (roomOnly ? 'wifi' : 'sliders') : 'arrow-right'}
        onPress={() => (last ? go() : setStep(step + 1))} />
    </Screen>
  );
}

/* ---------------- Setup ---------------- */
function TeamBoard({ sel, teams, onFlip, L }: { sel: Player[]; teams: Record<string, 'A' | 'B'>; onFlip: (pid: string) => void; L: M7Copy }) {
  return (
    <>
      <Txt v="small" color={C.muted}>{L.tapTeam}</Txt>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['A', 'B'] as const).map(team => (
          <GlassCard key={team} style={{ flex: 1, gap: 8, minHeight: 110, borderColor: team === 'A' ? C.pink : C.cyan }}>
            <Txt v="label" color={team === 'A' ? C.pink : C.cyan}>{L.team(team)}</Txt>
            {sel.filter(p => teams[p.id] === team).map(p => (
              <Pressable key={p.id} testID={`m7-team-${p.id}`} onPress={() => { fx.select(); onFlip(p.id); }} style={({ pressed }) => [styles.teamRow, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                <Avatar player={p} size={28} /><Txt v="small" numberOfLines={1} style={{ flex: 1 }}>{p.name}</Txt>
              </Pressable>
            ))}
          </GlassCard>
        ))}
      </View>
    </>
  );
}

function matchState(ko: KO, items: PartyConfig['items'], lang: ContentLang): PartyState {
  return knockoutMatchState(ko, items, lang, seededRng(Math.floor(Math.random() * 2 ** 31)));
}
const firstOpen = (b: Bracket) => b.matches.findIndex(m => !m.winner);

function Setup({ id, L }: { id: M7Id; L: M7Copy }) {
  const { players, settings, setActiveGame, reportError, activeGame } = useParty();
  const remote = useRemoteContent();
  const col = C[M7_ACCENT[id]];
  const g = L.games[id];
  const [min, max] = M7_PLAYERS[id];
  const [mode, setMode] = useState<CricketMode>('duel');
  const [chosen, setChosen] = useState<string[]>(() => players.slice(0, id === 'handcricket' ? 2 : max).map(p => p.id));
  const [lang, setLang] = useState<ContentLang>(() => fallbackContentLang(id, settings.imposter.contentLang));
  const [seconds, setSeconds] = useState(DEF[id].seconds);
  const [rounds, setRounds] = useState(DEF[id].rounds);
  const [flip, setFlip] = useState<Record<string, 'A' | 'B'>>({});
  const [customPack, setCustomPack] = useState('');
  const customItems = usePackItems(customPack, id);
  const occ = useLibrary().occasion;
  const [have, setHave] = useState<string[] | null>(null);
  const [starting, setStarting] = useState(false);
  const busy = useRef(false);

  const sel = useMemo(() => players.filter(p => chosen.includes(p.id)), [players, chosen]);
  const sideTeams = useMemo(() => (id === 'gunguna' ? occasionTeams(occ, sel) : null), [id, occ, sel]);
  const teams = useMemo(() => Object.fromEntries(sel.map((p, i) => [p.id, flip[p.id] ?? sideTeams?.[p.id] ?? (i % 2 ? 'B' : 'A')])) as Record<string, 'A' | 'B'>, [sel, flip, sideTeams]);
  const items = useMemo(() => getGamePack(id, lang, 'family').items, [id, lang]);
  const allSupplies = useMemo(() => [...new Set(items.flatMap(i => i.supplies ?? []))].sort(), [items]);
  const avail = have ?? allSupplies;
  const playable = id === 'ekminute' ? items.filter(i => (i.supplies ?? []).every(s => avail.includes(s))) : items;
  const useTeams = id === 'gunguna' || (id === 'handcricket' && mode === 'teams');

  const [lo, hi] = id !== 'handcricket' ? [min, max] : mode === 'solo' ? [1, 1] : mode === 'duel' ? [2, 2] : mode === 'teams' ? [2, 20] : [2, 64];
  const countOk = sel.length >= lo && sel.length <= hi;
  const teamsOk = !useTeams || new Set(Object.values(teams)).size === 2;
  const packOk = id === 'handcricket' || (customPack ? !!customItems?.length : playable.length > 0);
  const replacing = !!activeGame && activeGame.phase !== 'results';
  const ok = countOk && teamsOk && packOk && !starting && remote.enabled(id);
  const countMsg = id === 'handcricket' ? (mode === 'solo' ? L.needSolo : mode === 'duel' ? L.needTwo : mode === 'knockout' ? L.needKnock : L.pick(2, 20)) : L.pick(min, max);

  const toggle = (pid: string) => setChosen(c => {
    if (c.includes(pid)) return c.filter(x => x !== pid);
    if (c.length >= hi) { if (hi === 1 || hi === 2) return [...c.slice(c.length - hi + 1), pid]; fx.warn(); return c; }
    return [...c, pid];
  });

  const start = async () => {
    if (busy.current || !ok) return;
    busy.current = true; setStarting(true);
    try {
      let loaded = items;
      if (customPack) { if (!customItems?.length) throw new Error('Custom pack is empty'); loaded = customItems; }
      else if (id !== 'handcricket') { try { loaded = (await remote.loadPack(id, lang, 'family')).items; } catch { loaded = items; } }
      const rng = seededRng(Math.floor(Math.random() * 2 ** 31));
      let state: PartyState;
      if (id === 'handcricket' && mode === 'knockout') {
        const bracket = createBracket(sel, rng);
        const ko: KO = { id: makeId('ko'), bracket, index: firstOpen(bracket), attempt: 0, players: sel };
        state = matchState(ko, loaded, lang);
      } else {
        const config: PartyConfig = {
          roundId: makeId(id), items: loaded, seconds: Math.max(5, seconds), rounds: Math.min(30, Math.max(1, rounds)), lang,
          ...(useTeams ? { teams } : {}),
          ...(id === 'handcricket' && mode === 'solo' ? { solo: true } : {}),
          ...(id === 'handcricket' && mode === 'duel' ? { teams: { [sel[0]!.id]: 'A', [sel[1]!.id]: 'B' } } : {}),
          ...(id === 'ekminute' ? { availableItems: avail } : {}),
        };
        state = getGame(id).createState(config, sel, rng);
      }
      if (await setActiveGame(state)) { fx.success(); router.replace(m7Href(id, 'play')); }
    } catch (e) { fx.warn(); reportError(e instanceof Error ? e.message : String(e)); }
    finally { busy.current = false; setStarting(false); }
  };

  return (
    <Screen>
      <Header kicker={L.setup} title={g.name} right={<Button size="sm" variant="ghost" icon="book-open" label={L.howto} onPress={() => router.push(m7Href(id, 'howto'))} />} />
      <Txt color={col} style={{ fontFamily: F.display }}>{g.tag}</Txt>

      {id === 'handcricket' && (
        <GlassCard style={{ gap: 10 }}>
          <Txt v="label" color={C.muted}>{L.mode}</Txt>
          <Segment<CricketMode> accent={col} value={mode} onChange={m => { setMode(m); setChosen(c => c.slice(0, m === 'solo' ? 1 : m === 'duel' ? 2 : 64)); }}
            options={[{ value: 'solo', label: L.solo, icon: 'smartphone' }, { value: 'duel', label: L.oneVone }, { value: 'teams', label: L.teamsMode }, { value: 'knockout', label: L.knockout, icon: 'git-merge' }]} />
          <Txt v="small" color={C.muted}>{mode === 'solo' ? L.soloSub : mode === 'knockout' ? L.knockoutSub : `${L.tieRule} ${L.timeoutRule}`}</Txt>
        </GlassCard>
      )}

      <SectionTitle right={<Txt v="small" color={countOk ? C.green : C.amber}>{sel.length} · {countMsg}</Txt>}>{L.players}</SectionTitle>
      {players.length === 0 ? (
        <EmptyState icon="user-plus" title={L.pick(min, max)} body={L.players} action={<Button size="md" label={L.players} icon="user-plus" onPress={() => router.replace('/' as Href)} />} />
      ) : (
        <View style={styles.wrap}>{players.map(p => <PlayerChip key={p.id} player={p} selected={chosen.includes(p.id)} onPress={() => { fx.select(); toggle(p.id); }} />)}</View>
      )}

      {useTeams && sel.length > 0 && <TeamBoard sel={sel} teams={teams} L={L} onFlip={pid => setFlip(o => ({ ...o, [pid]: teams[pid] === 'A' ? 'B' : 'A' }))} />}
      {useTeams && !teamsOk && sel.length > 1 && <Txt v="small" color={C.amber}>{L.needTeams}</Txt>}

      <GlassCard style={{ gap: 12 }}>
        <Txt v="label" color={C.muted}>{L.contentLang}</Txt>
        <ContentLangPicker gameId={id} accent={col} value={lang} onChange={setLang} uiLang={settings.appLang} />
        {id !== 'handcricket' && <Txt v="small" color={packOk ? C.muted : C.amber}>{packOk ? L.cards(playable.length) : id === 'ekminute' ? L.noCards : L.emptyPack}</Txt>}
      </GlassCard>

      {id === 'ekminute' && (
        <GlassCard style={{ gap: 10 }} accent={col}>
          <Txt v="h3">{L.supplies}</Txt>
          <Txt v="small" color={C.muted}>{L.suppliesSub}</Txt>
          <View style={styles.wrap}>
            {allSupplies.map(s => {
              const on = avail.includes(s);
              return (
                <Pressable key={s} testID={`m7-supply-${s}`} onPress={() => { fx.select(); setHave(on ? avail.filter(x => x !== s) : [...avail, s]); }}
                  style={[styles.quick, on && { backgroundColor: col, borderColor: col }]}>
                  <Txt v="small" color={on ? C.ink : C.muted} style={{ fontFamily: F.display }}>{s}</Txt>
                </Pressable>
              );
            })}
          </View>
          <Txt v="small" color={C.faint}>{L.safety}</Txt>
        </GlassCard>
      )}

      {(id === 'nakli' || id === 'gunguna' || id === 'ekminute') && (
        <GlassCard style={{ gap: 14 }}>
          {id !== 'ekminute' && <Stepper label={L.seconds} value={seconds} min={10} max={180} onChange={setSeconds} format={n => `${n}s`} />}
          {id !== 'nakli' && <Stepper label={L.rounds} value={rounds} min={1} max={10} onChange={setRounds} />}
        </GlassCard>
      )}
      {replacing && <Txt v="small" color={C.amber}>{L.quitBody}</Txt>}
      {id === 'nakli' || id === 'ekminute' || id === 'gunguna' ? <PackPicker gameId={id} value={customPack} onChange={setCustomPack} /> : null}
      <Button testID="m7-start" label={starting ? L.starting : L.start} icon="play" disabled={!ok} onPress={start} />
    </Screen>
  );
}

/* ---------------- Play ---------------- */
type Dispatch = (a: PartyAction, opts?: { silent?: boolean }) => Promise<string | null>;
interface Ctx { id: M7Id; L: M7Copy; state: PartyState; tv: PartyView; dispatch: Dispatch; now: number; col: string; peek: (pid: string) => PartyView; player: (pid?: string | null) => Player | undefined; name: (pid?: string | null) => string }

function Play({ id, L }: { id: M7Id; L: M7Copy }) {
  const { activeGame, setActiveGame, addRound, reportError } = useParty();
  const state = activeGame && activeGame.gameId === id ? activeGame : null;
  useGameExitConfirmation(!!state&&state.phase!=='results');
  const stateRef = useRef(state); stateRef.current = state;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [quit, setQuit] = useState(false);
  const game = useMemo(() => getGame(id), [id]);
  const tv = useMemo(() => (state ? game.viewFor(state, 'table') : null), [state, game]);
  useStayAwake(!!state && state.phase !== 'results');
  const timed = !!state && state.deadline !== null && ['draw', 'vote', 'guess', 'pick', 'challenge', 'play'].includes(state.phase);
  const now = useNow(id === 'handcricket' ? 100 : 250, timed);

  // Serialised: simultaneous taps (two cricket pads) both land in order.
  const dispatch = useCallback<Dispatch>((a, opts) => {
    const run = async (): Promise<string | null> => {
      const cur = stateRef.current;
      if (!cur) return 'gone';
      try {
        const next = game.reduce(cur, a, { actor: 'host', now: Date.now() });
        stateRef.current = next;
        await setActiveGame(next);
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!opts?.silent) { fx.warn(); reportError(msg); }
        return msg;
      }
    };
    const p = queue.current.then(run, run);
    queue.current = p;
    return p;
  }, [game, setActiveGame, reportError]);

  const fired = useRef<number | null>(null);
  useEffect(() => {
    if (!state || !timed || state.deadline === null) return;
    if (now >= state.deadline && fired.current !== state.deadline) {
      fired.current = state.deadline;
      if (id !== 'handcricket') fx.alarm();
      void dispatch({ type: 'timeout' }, { silent: true });
    }
  }, [now, state, timed, dispatch, id]);

  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (!state) return;
    const res = game.result(state);
    if (res === null || recorded.current === state.config.roundId) return;
    recorded.current = state.config.roundId;
    fx.success();
    const knockout=(state.config as Cfg).knockout;
    if(knockout){
      const advanced=state.winner?advanceBracket(knockout.bracket,knockout.index,state.winner):null;
      if(!advanced?.champion)return;
      const loser=state.players.find(p=>p.id!==state.winner)!;
      const ranks=Object.fromEntries([...(knockout.eliminated??[]),{id:loser.id,round:knockout.bracket.round}].map(p=>[p.id,2**(knockout.bracket.round-p.round)+1]));
      ranks[state.winner!]=1;
      const rawMatches=[...(knockout.rawMatches??[]),{roundId:state.config.roundId,scores:res,winner:state.winner}];
      const entries=knockout.players.map(p=>({...p,points:rawMatches.reduce((sum,r)=>sum+(r.scores[p.id]??0),0)}));
      void addRound({roundId:knockout.id,game:id,at:Date.now(),entries,outcome:normalizeOutcome({game:id,entries,ranks}),rawMatches});
      return;
    }
    void addRound({ roundId: state.config.roundId, game: id, at: Date.now(), entries: state.players.map(p => ({ ...p, points: res[p.id] ?? 0 })), stats: game.events?.(state) });
  }, [state, game, id, addRound]);

  if (!state || !tv) {
    return (
      <Screen>
        <Header title={L.games[id].name} />
        <EmptyState icon="play-circle" title={L.start} body={L.games[id].tag} action={<Button size="md" label={L.setup} icon="sliders" onPress={() => router.replace(m7Href(id, 'setup'))} />} />
      </Screen>
    );
  }
  const c: Ctx = {
    id, L, state, tv, dispatch, now, col: C[M7_ACCENT[id]],
    peek: pid => game.viewFor(state, pid),
    player: pid => state.players.find(p => p.id === pid),
    name: pid => (pid === '$phone' ? L.phone : state.players.find(p => p.id === pid)?.name ?? ''),
  };
  const end = async () => { setQuit(false); if (await setActiveGame(null)) router.replace(m7Href(id, 'setup')); };
  const body = id === 'nakli' ? <Nakli c={c} /> : id === 'handcricket' ? <Cricket c={c} /> : id === 'ekminute' ? <EkMinute c={c} /> : id === 'gunguna' ? <Gunguna c={c} />
    : <EmptyState icon="wifi" title={L.roomOnly} body={L.games.ulta.tag} action={<Button size="md" label={L.openRoom} onPress={() => router.replace(roomHref('ulta'))} />} />;
  const ko = (state.config as Cfg).knockout;
  const kicker = ko ? L.matchOf(ko.bracket.round, ko.index + 1) : tv.rounds > 1 && state.phase !== 'results' ? L.roundOf(Math.min(tv.round, tv.rounds), tv.rounds) : L.games[id].mode;
  return (
    <Screen>
      <Header kicker={kicker} title={L.games[id].name} right={state.phase === 'results' ? undefined : <IconButton icon="x" label={L.quitYes} onPress={() => setQuit(true)} />} />
      {body}
      <ConfirmDialog visible={quit} danger title={L.quit} body={L.quitBody} confirmLabel={L.quitYes} onConfirm={end} onCancel={() => setQuit(false)} />
    </Screen>
  );
}

function Clock({ c, total, size = 120 }: { c: Ctx; total: number; size?: number }) {
  const rem = c.tv.deadline ? Math.max(0, c.tv.deadline - c.now) : 0;
  return (
    <View style={{ alignItems: 'center' }}>
      <CountdownRing remainingMs={rem} totalMs={total} size={size} color={c.col} stroke={size > 160 ? 14 : 10}>
        <Txt v={size > 160 ? 'hero' : 'title'} style={{ fontVariant: ['tabular-nums'] }}>{rem > 0 ? Math.ceil(rem / 1000) : c.L.timeUp}</Txt>
      </CountdownRing>
    </View>
  );
}

function Scoreline({ c }: { c: Ctx }) {
  return (
    <View style={styles.wrap}>
      {c.state.players.map(p => (
        <View key={p.id} style={[styles.scorePill, c.tv.currentPlayerId === p.id && { borderColor: c.col }]}>
          <Avatar player={p} size={24} /><Txt v="small" style={{ fontFamily: F.display }}>{c.tv.scores[p.id] ?? 0}</Txt>
        </View>
      ))}
    </View>
  );
}

function Results({ c, banner, children }: { c: Ctx; banner?: React.ReactNode; children?: React.ReactNode }) {
  const rows = [...c.state.players].sort((a, b) => (c.tv.scores[b.id] ?? 0) - (c.tv.scores[a.id] ?? 0));
  const winners = (c.state.winner ?? '').split(',').filter(x => c.state.players.some(p => p.id === x));
  return (
    <>
      {winners.length > 0 && <Confetti />}
      {banner}
      {children}
      <SectionTitle>{winners.length > 1 ? c.L.winners : c.L.results}</SectionTitle>
      {rows.map((p, i) => (
        <GlassCard key={p.id} delay={i * 50} style={styles.row} accent={winners.includes(p.id) ? C.amber : undefined}>
          <Txt v="h3" color={C.faint} style={{ width: 24 }}>{i + 1}</Txt>
          <Avatar player={p} size={40} ring={winners.includes(p.id)} />
          <Txt v="h3" style={{ flex: 1 }} numberOfLines={1}>{p.name}</Txt>
          <Txt v="h2" color={c.col}>{c.tv.scores[p.id] ?? 0}</Txt>
        </GlassCard>
      ))}
      <Txt v="small" color={C.green} center>{c.L.addedTonight}</Txt>
    </>
  );
}
function ResultButtons({ c }: { c: Ctx }) {
  const { setActiveGame } = useParty();
  return (
    <View style={{ gap: 10 }}>
      <Button testID="m7-again" icon="rotate-ccw" label={c.L.playAgain} onPress={async () => { if (await setActiveGame(null)) router.replace(m7Href(c.id, 'setup')); }} />
      <Button variant="ghost" icon="grid" label={c.L.backHub} onPress={async () => { if (await setActiveGame(null)) router.replace(HUB); }} />
    </View>
  );
}

/* ---------------- Nakli Artist ---------------- */
function Nakli({ c }: { c: Ctx }) {
  const { state, tv, L } = c;
  const strokes = (tv.expansion?.strokes ?? []) as Strokes;
  if (state.phase === 'briefing') {
    const next = state.players.find(p => !state.revealed.includes(p.id))!;
    return <NakliBrief key={next.id} c={c} p={next} />;
  }
  if (state.phase === 'draw') return <NakliDraw key={state.turn} c={c} strokes={strokes} />;
  if (state.phase === 'vote') {
    const voter = state.players.find(p => !state.votes[p.id]);
    if (!voter) return null;
    return <NakliVote key={voter.id} c={c} voter={voter} strokes={strokes} />;
  }
  if (state.phase === 'guess') return <NakliGuess c={c} strokes={strokes} />;
  const fake = c.player(state.secretId);
  const escaped = (state.winner ?? '').split(',').includes(state.secretId);
  return (
    <>
      <Results c={c} banner={
        <Animated.View entering={ZoomIn.springify()}>
          <GlassCard accent={escaped ? C.pink : C.green} style={{ alignItems: 'center', gap: 6 }}>
            {fake && <Avatar player={fake} size={64} ring />}
            <Txt v="h2" center>{escaped ? L.fakeEscaped : L.fakeCaught}</Txt>
            <Txt center color={C.muted}>{L.fakeWas(fake?.name ?? '')} · {L.wordWas(tv.prompt ?? '')}</Txt>
          </GlassCard>
        </Animated.View>}>
        <StrokeView strokes={strokes} />
        {tv.tally && (
          <View style={styles.wrap}>
            {state.players.map(p => <PlayerChip key={p.id} player={p} right={<Txt v="small" color={c.col}>{L.votesGot} {tv.tally?.[p.id] ?? 0}</Txt>} />)}
          </View>
        )}
      </Results>
      <ResultButtons c={c} />
    </>
  );
}

function NakliBrief({ c, p }: { c: Ctx; p: Player }) {
  const [seen, setSeen] = useState(false);
  return (
    <HandoffScreen player={p} title={c.L.passTo(p.name)} subtitle={c.L.onlyYou}
      footer={<Button testID="m7-ack" variant="neon" icon="arrow-right" disabled={!seen} label={seen ? c.L.gotIt : c.L.peekFirst} onPress={() => c.dispatch({ type: 'ack', playerId: p.id })} />}>
      <Txt v="small" color={C.muted} center>{c.L.briefed(c.state.revealed.length, c.state.players.length)}</Txt>
      <RevealCard holdLabel={c.L.hold} releaseLabel={c.L.release} onRevealed={() => setSeen(true)} front={c.col} back={C.amber} renderSecret={() => {
        const s = c.peek(p.id).secret;
        const fake = s?.role === 'fake';
        return (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Txt v="label" color={fake ? C.pink : C.neonCyan}>{fake ? c.L.youFake : c.L.yourWord}</Txt>
            <Txt v="hero" center>{fake ? s?.text || c.tv.category || '?' : s?.text ?? ''}</Txt>
            <Txt v="small" color={C.muted} center>{fake ? `${c.L.category} · ${c.L.fakeHint}` : `${c.L.category}: ${c.tv.category ?? ''}`}</Txt>
          </View>
        );
      }} />
    </HandoffScreen>
  );
}

function NakliDraw({ c, strokes }: { c: Ctx; strokes: Strokes }) {
  const p = c.player(c.tv.currentPlayerId)!;
  const [draft, setDraft] = useGameDraft<Strokes>(`${c.state.config.roundId}:stroke:${c.state.turn}`,[]);
  const n = c.state.players.length * 2;
  return (
    <>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={[styles.row, { flex: 1 }]}><Avatar player={p} size={44} ring /><View style={{ flex: 1 }}><Txt v="h3" numberOfLines={1}>{c.L.drawTurn(p.name)}</Txt><Txt v="small" color={C.muted}>{c.L.strokeOf(c.state.turn + 1, n)} · {c.tv.category}</Txt></View></View>
        <Clock c={c} total={c.state.config.seconds * 1000} size={86} />
      </View>
      <StrokePad testID="m7-pad" base={strokes} draft={draft} onDraft={setDraft} maxStrokes={1} ink={c.col} />
      <Txt v="small" color={C.muted} center>{c.L.oneStroke}</Txt>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} variant="ghost" icon="rotate-ccw" label={c.L.redo} disabled={!draft.length} onPress={() => setDraft([])} />
        <Button testID="m7-commit-stroke" style={{ flex: 1.4 }} icon="check" label={c.L.commit} disabled={draft.length !== 1}
          onPress={async () => { const e = await c.dispatch({ type: 'stroke', playerId: p.id, text: JSON.stringify(draft) }); if (!e) fx.success(); }} />
      </View>
    </>
  );
}

function NakliVote({ c, voter, strokes }: { c: Ctx; voter: Player; strokes: Strokes }) {
  const [who, setWho] = useState<string | null>(null);
  return (
    <HandoffScreen player={voter} title={c.L.passTo(voter.name)} subtitle={c.L.voteTitle}>
      <Clock c={c} total={c.state.config.seconds * 1000} size={90} />
      <StrokeView strokes={strokes} />
      <Txt v="small" color={C.muted} center>{c.L.voted(Object.keys(c.state.votes).length, c.state.players.length)}</Txt>
      <View style={styles.wrap}>{c.state.players.filter(p => p.id !== voter.id).map(p => <PlayerChip key={p.id} player={p} selected={who === p.id} onPress={() => { fx.select(); setWho(p.id); }} />)}</View>
      <Button testID="m7-vote" variant="neon" icon="check" label={who ? c.L.voteFor(c.name(who)) : c.L.voteTitle} disabled={!who}
        onPress={() => who && c.dispatch({ type: 'vote', playerId: voter.id, targetId: who })} />
    </HandoffScreen>
  );
}

function NakliGuess({ c, strokes }: { c: Ctx; strokes: Strokes }) {
  const fake = c.player(c.state.secretId)!;
  const [text, setText] = useGameDraft(`${c.state.config.roundId}:fake-guess`,'');
  return (
    <KeyboardAwareScrollViewCompat keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>
      <HandoffScreen player={fake} title={c.L.caughtFake} subtitle={c.L.passTo(fake.name)}>
        <Clock c={c} total={c.state.config.seconds * 1000} size={90} />
        <StrokeView strokes={strokes} size={180} />
        <Input testID="m7-guess" value={text} onChangeText={setText} placeholder={c.L.guessInput} maxLength={100} autoCapitalize="words" returnKeyType="done" />
        <Button variant="neon" icon="send" label={c.L.guessWord} disabled={!text.trim()} onPress={() => c.dispatch({ type: 'guess', playerId: fake.id, text: text.trim() })} />
      </HandoffScreen>
    </KeyboardAwareScrollViewCompat>
  );
}

/* ---------------- Hand Cricket ---------------- */
function Cricket({ c }: { c: Ctx }) {
  const { state, tv, L } = c;
  const { setActiveGame, reportError } = useParty();
  const x = state.expansion!;
  const v = tv.expansion!;
  const sides = x.batting ?? [[], []];
  const sideName = (i: number) => sides[i]!.map(c.name).join(' · ');
  const batSide = ((v.innings ?? 1) - 1) % 2;
  const ko = (state.config as Cfg).knockout;
  // Seeded commentary from the reducer view, only present after a resolved ball.
  const line = x.last ? tv.prompt || undefined : undefined;

  const board = (
    <GlassCard accent={c.col} style={{ gap: 10 }}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Txt v="label" color={c.col}>{L.innings(v.innings ?? 1)}</Txt>
        {v.target ? <Txt v="label" color={C.amber}>{L.target(v.target)}</Txt> : null}
      </View>
      {[0, 1].map(i => (
        <View key={i} style={[styles.row, { opacity: i === batSide || state.phase === 'results' ? 1 : 0.6 }]}>
          <Feather name={i === batSide ? 'zap' : 'disc'} size={16} color={i === batSide ? c.col : C.faint} />
          <Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{sideName(i)}</Txt>
          <Txt v="h2" style={{ fontVariant: ['tabular-nums'] }}>{v.runs?.[i] ?? 0}{i === batSide && state.phase !== 'results' ? <Txt v="small" color={C.muted}>/{v.wickets ?? 0}</Txt> : null}</Txt>
        </View>
      ))}
    </GlassCard>
  );

  if (state.phase === 'results') {
    const tie = state.winner === '';
    const ids = (state.winner ?? '').split(',').filter(Boolean);
    return (
      <>
        <Results c={c} banner={
          <Animated.View entering={ZoomIn.springify()}>
            <GlassCard accent={tie ? C.amber : C.green} style={{ alignItems: 'center', gap: 6 }}>
              <Feather name={tie ? 'minus-circle' : 'award'} size={40} color={tie ? C.amber : C.green} />
              <Txt v="title" center>{tie ? L.draw : ids.map(c.name).join(' · ') || L.phone}</Txt>
              <Txt v="small" color={C.muted} center>{tie ? L.tieRule : L.winner}</Txt>
            </GlassCard>
          </Animated.View>}>
          {board}
        </Results>
        {ko ? <KnockoutNext c={c} ko={ko} tie={tie} winner={ids[0]} onState={async s => { if (!(await setActiveGame(s))) reportError('save'); }} /> : <ResultButtons c={c} />}
      </>
    );
  }

  if (state.phase === 'pick') {
    const bat = v.batter!, bowl = v.bowler!;
    const humans = [bowl, bat].filter(pid => pid !== '$phone');
    return (
      <View style={{ gap: 12 }}>
        {humans.length === 2 && <PickPad c={c} pid={bowl} role={L.bowler} flipped />}
        <View style={[styles.row, { justifyContent: 'center' }]}><Clock c={c} total={3000} size={96} /></View>
        {humans.map(pid => (humans.length === 2 && pid === bowl ? null : <PickPad key={pid} c={c} pid={pid} role={pid === bat ? L.batter : L.bowler} />))}
        {board}
      </View>
    );
  }

  const last = x.last;
  return (
    <>
      {board}
      {last && state.phase !== 'ready' ? (
        <Animated.View key={x.ball} entering={ZoomIn.springify().damping(12)}>
          <GlassCard accent={last.out ? C.red : C.green} style={{ alignItems: 'center', gap: 6, paddingVertical: 22 }}>
            <View style={[styles.row, { gap: 22 }]}>
              <View style={{ alignItems: 'center' }}><Txt v="label" color={C.muted}>{L.batter}</Txt><Txt v="hero">{last.batter || '–'}</Txt></View>
              <Txt v="h2" color={C.faint}>vs</Txt>
              <View style={{ alignItems: 'center' }}><Txt v="label" color={C.muted}>{L.bowler}</Txt><Txt v="hero">{last.bowler || '–'}</Txt></View>
            </View>
            <Txt v="title" color={last.out ? C.red : C.green}>{last.out ? L.out : L.scored(last.runs)}</Txt>
            {line ? <Txt v="small" color={C.muted} center style={{ fontStyle: 'italic' }} testID="cricket-commentary">{line}</Txt> : null}
          </GlassCard>
        </Animated.View>
      ) : null}
      {state.phase === 'innings' && <GlassCard accent={C.amber}><Txt v="h3" center>{L.inningsBreak}</Txt>{v.target ? <Txt center color={C.amber}>{L.target(v.target)}</Txt> : null}</GlassCard>}
      <View style={[styles.row, { justifyContent: 'space-around' }]}>
        {[v.batter, v.bowler].map((pid, i) => {
          const p = c.player(pid);
          return (
            <View key={i} style={{ alignItems: 'center', gap: 4 }}>
              {p ? <Avatar player={p} size={52} ring /> : <View style={[styles.phoneDot, { borderColor: c.col }]}><Feather name="smartphone" size={24} color={c.col} /></View>}
              <Txt v="small" color={C.muted}>{i ? L.bowler : L.batter}</Txt>
              <Txt style={{ fontFamily: F.display }}>{c.name(pid)}</Txt>
            </View>
          );
        })}
      </View>
      <Button testID="m7-bowl" icon="play" label={L.bowl} onPress={() => c.dispatch({ type: state.phase === 'ready' ? 'start' : 'next' })} />
      <Txt v="small" color={C.faint} center>{L.timeoutRule}</Txt>
    </>
  );
}

function PickPad({ c, pid, role, flipped }: { c: Ctx; pid: string; role: string; flipped?: boolean }) {
  const p = c.player(pid);
  const picked = c.state.expansion?.picks?.[pid] !== undefined;
  return (
    <View style={[styles.pad, { borderColor: picked ? C.green : c.col }, flipped && { transform: [{ rotate: '180deg' }] }]}>
      <View style={styles.row}>
        {p && <Avatar player={p} size={30} />}
        <Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{p?.name} · {role}</Txt>
        {picked && <Txt v="label" color={C.green}>{c.L.locked}</Txt>}
      </View>
      <View style={styles.nums}>
        {[1, 2, 3, 4, 5, 6].map(n => (
          <Pressable key={n} testID={`m7-pick-${pid}-${n}`} disabled={picked} onPress={() => { fx.tap(); void c.dispatch({ type: 'pick', playerId: pid, value: n }, { silent: true }); }}
            style={({ pressed }) => [styles.num, { backgroundColor: picked ? C.glass : c.col, opacity: picked ? 0.35 : 1, transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
            <Txt v="h2" color={picked ? C.muted : C.ink}>{picked ? '•' : n}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function KnockoutNext({ c, ko, tie, winner, onState }: { c: Ctx; ko: KO; tie: boolean; winner?: string; onState: (s: PartyState) => Promise<void> }) {
  const lang = (c.state.config.lang ?? 'en') as Lang;
  const next = useMemo(() => (tie || !winner ? null : advanceBracket(ko.bracket, ko.index, winner)), [ko, tie, winner]);
  const shown = next ?? ko.bracket;
  const pname = (pid?: string | null) => ko.players.find(p => p.id === pid)?.name ?? c.L.bye;
  const go = () => {
    const rawMatches=[...(ko.rawMatches??[]),{roundId:c.state.config.roundId,scores:{...c.state.scores},winner:c.state.winner}];
    if (tie || !next) return onState(matchState({ ...ko,rawMatches, attempt: ko.attempt + 1 }, c.state.config.items, lang));
    const loser=c.state.players.find(p=>p.id!==winner)!;
    return onState(matchState({ ...ko,rawMatches,eliminated:[...(ko.eliminated??[]),{id:loser.id,round:ko.bracket.round}], bracket: next, index: firstOpen(next), attempt: 0 }, c.state.config.items, lang));
  };
  const champ = next?.champion ? ko.players.find(p => p.id === next.champion) : undefined;
  return (
    <>
      <SectionTitle>{c.L.bracket} · {c.L.roundOf(shown.round, shown.round)}</SectionTitle>
      {champ ? (
        <GlassCard accent={C.amber} style={{ alignItems: 'center', gap: 6 }}>
          <Avatar player={champ} size={72} ring /><Txt v="label" color={C.amber}>{c.L.champion}</Txt><Txt v="title">{champ.name}</Txt>
        </GlassCard>
      ) : (
        shown.matches.map((m, i) => (
          <GlassCard key={i} style={styles.row} accent={!next && i === ko.index ? c.col : undefined}>
            <Txt v="small" color={C.faint} style={{ width: 22 }}>{i + 1}</Txt>
            <Txt style={{ flex: 1, fontFamily: m.winner === m.a ? F.display : F.body }} color={m.winner && m.winner !== m.a ? C.faint : C.text} numberOfLines={1}>{pname(m.a)}</Txt>
            <Txt v="small" color={C.faint}>vs</Txt>
            <Txt style={{ flex: 1, textAlign: 'right', fontFamily: m.winner === m.b ? F.display : F.body }} color={m.winner && m.winner !== m.b ? C.faint : C.text} numberOfLines={1}>{m.b ? pname(m.b) : c.L.bye}</Txt>
          </GlassCard>
        ))
      )}
      {tie && <Txt color={C.amber} center>{c.L.tieReplay}</Txt>}
      {champ ? <ResultButtons c={c} /> : <Button testID="m7-next-match" icon={tie ? 'rotate-ccw' : 'arrow-right'} label={tie ? c.L.replay : c.L.nextMatch} onPress={() => void go()} />}
    </>
  );
}

/* ---------------- Ek Minute ---------------- */
function EkMinute({ c }: { c: Ctx }) {
  const { state, tv, L } = c;
  const supplies = tv.expansion?.supplies ?? [];
  const card = (
    <Animated.View key={state.index} entering={FadeInDown.springify()}>
      <GlassCard accent={c.col} style={{ gap: 10, paddingVertical: 24 }}>
        <Txt v="h2" center>{tv.prompt}</Txt>
        <View style={[styles.wrap, { justifyContent: 'center' }]}>
          <Txt v="label" color={C.muted}>{L.needs}</Txt>
          {supplies.length ? supplies.map(s => <View key={s} style={[styles.tag, { borderColor: c.col }]}><Txt v="small">{s}</Txt></View>) : <Txt v="small" color={C.muted}>{L.noSupplies}</Txt>}
        </View>
      </GlassCard>
    </Animated.View>
  );
  if (state.phase === 'ready') return <>{card}<Txt v="small" color={C.faint} center>{L.safety}</Txt><Button testID="m7-minute" icon="clock" label={L.startMinute} onPress={() => c.dispatch({ type: 'start' })} /><Scoreline c={c} /></>;
  if (state.phase === 'challenge') return <>{card}<Clock c={c} total={60000} size={240} /></>;
  if (state.phase === 'counts') return <EkCounts key={state.round} c={c} />;
  if (state.phase === 'reveal') {
    const counts = tv.expansion?.counts ?? {};
    const rows = [...state.players].sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
    const max = Math.max(...rows.map(p => counts[p.id] ?? 0));
    return (
      <>
        <SectionTitle>{L.ranking}</SectionTitle>
        {rows.map((p, i) => (
          <GlassCard key={p.id} delay={i * 60} style={styles.row} accent={max > 0 && counts[p.id] === max ? C.amber : undefined}>
            <Avatar player={p} size={36} /><Txt v="h3" style={{ flex: 1 }}>{p.name}</Txt>
            <Txt v="h2" color={c.col}>{counts[p.id] ?? 0}</Txt>
            {max > 0 && counts[p.id] === max && <Txt v="label" color={C.amber}>+10</Txt>}
          </GlassCard>
        ))}
        <Button testID="m7-next" icon="arrow-right" label={state.round >= state.config.rounds ? L.results : L.next} onPress={() => c.dispatch({ type: 'next' })} />
      </>
    );
  }
  return <><Results c={c} /><ResultButtons c={c} /></>;
}

function EkCounts({ c }: { c: Ctx }) {
  const [vals, setVals] = useGameDraft<Record<string,string>>(`${c.state.config.roundId}:counts:${c.state.round}`,{});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const parsed = c.state.players.map(p => [p.id, vals[p.id]?.trim() ?? ''] as const);
    if (parsed.some(([, v]) => !/^\d{1,7}$/.test(v))) { fx.warn(); setErr(c.L.countErr); return; }
    setErr(null); setBusy(true);
    for (const [pid, v] of parsed) { const e = await c.dispatch({ type: 'count', playerId: pid, value: Number(v) }, { silent: true }); if (e) { setErr(e); setBusy(false); return; } }
    const e = await c.dispatch({ type: 'score' });
    setBusy(false); if (e) setErr(e);
  };
  return (
    <KeyboardAwareScrollViewCompat keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
      <Txt v="h2">{c.L.countTitle}</Txt>
      <Txt v="small" color={C.muted}>{c.tv.prompt}</Txt>
      {c.state.players.map(p => (
        <View key={p.id} style={styles.row}>
          <Avatar player={p} size={36} /><Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{p.name}</Txt>
          <Input testID={`m7-count-${p.id}`} style={{ width: 110, textAlign: 'center' }} keyboardType="number-pad" maxLength={7} value={vals[p.id] ?? ''} placeholder="0"
            onChangeText={t => setVals(v => ({ ...v, [p.id]: t.replace(/\D/g, '') }))} />
        </View>
      ))}
      {err ? <Txt color={C.amber}>{err}</Txt> : <Txt v="small" color={C.faint}>{c.L.countHint}</Txt>}
      <Button testID="m7-score" icon="check" label={busy ? c.L.starting : c.L.scoreRound} disabled={busy} onPress={submit} />
    </KeyboardAwareScrollViewCompat>
  );
}

/* ---------------- Gunguna ---------------- */
function Gunguna({ c }: { c: Ctx }) {
  const { state, tv, L } = c;
  const teams = state.config.teams ?? {};
  const totals = (['A', 'B'] as const).map(t => state.players.filter(p => teams[p.id] === t).reduce((n, p) => n + (tv.scores[p.id] ?? 0), 0));
  const teamBar = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {(['A', 'B'] as const).map((t, i) => (
        <GlassCard key={t} style={{ flex: 1, alignItems: 'center', gap: 2, borderColor: t === 'A' ? C.pink : C.cyan }}>
          <Txt v="label" color={t === 'A' ? C.pink : C.cyan}>{L.team(t)}</Txt><Txt v="title">{totals[i]}</Txt>
        </GlassCard>
      ))}
    </View>
  );
  if (state.phase === 'results') {
    const win = totals[0] === totals[1] ? null : totals[0]! > totals[1]! ? 'A' : 'B';
    return <><Results c={c} banner={<GlassCard accent={C.amber} style={{ alignItems: 'center' }}><Txt v="title" center>{win ? `${L.winner}: ${L.team(win)}` : L.draw}</Txt></GlassCard>}>{teamBar}</Results><ResultButtons c={c} /></>;
  }
  const p = c.player(tv.currentPlayerId)!;
  const team = teams[p.id];
  if (state.phase === 'ready') {
    return (
      <>
        <HandoffScreen player={p} title={L.turnOf(p.name)} subtitle={L.noLyrics}>
          {team ? <View style={[styles.teamBadge, { backgroundColor: team === 'A' ? C.pink : C.cyan }]}><Txt v="label" color={C.ink}>{L.team(team)}</Txt></View> : null}
        </HandoffScreen>
        <Button testID="m7-hum" icon="music" label={L.startTurn} onPress={() => c.dispatch({ type: 'start' })} />
        {teamBar}
      </>
    );
  }
  const up = tv.deadline !== null && c.now >= tv.deadline;
  return (
    <>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.row}><Avatar player={p} size={44} ring /><View><Txt v="h3">{p.name}</Txt><Txt v="small" color={c.col}>{L.hum}</Txt></View></View>
        <Clock c={c} total={state.config.seconds * 1000} size={100} />
      </View>
      <RevealCard key={state.index} holdLabel={L.holdCard} releaseLabel={L.release} front={c.col} back={C.amber} renderSecret={() => {
        const [song, film] = (c.peek(p.id).secret?.text ?? '').split('\n');
        return (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Txt v="label" color={C.neonCyan}>{L.song}</Txt><Txt v="hero" center>{song}</Txt>
            {film ? <><Txt v="label" color={C.amber}>{L.film}</Txt><Txt v="h3" center>{film}</Txt></> : null}
          </View>
        );
      }} />
      <Txt v="small" color={C.faint} center>{L.noLyrics}</Txt>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} variant="ghost" icon="skip-forward" label={L.pass} disabled={up} onPress={() => { fx.select(); void c.dispatch({ type: 'pass' }); }} />
        <Button testID="m7-got" style={{ flex: 1.3 }} icon="check" label={L.gotSong} disabled={up} onPress={() => { fx.success(); void c.dispatch({ type: 'correct' }); }} />
      </View>
      {teamBar}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  art: { height: 240, alignItems: 'center', justifyContent: 'center' },
  slab: { position: 'absolute', width: 190, height: 190, borderRadius: 40, opacity: 0.85 },
  phone: { width: 124, height: 190, borderRadius: 28, borderWidth: 4, backgroundColor: C.imposterInk, alignItems: 'center', justifyContent: 'center' },
  pip: { height: 10, borderRadius: 5 },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 999, backgroundColor: C.glass },
  quick: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: C.border },
  scorePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.glass },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  teamBadge: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  pad: { borderWidth: 2, borderRadius: 24, padding: 12, gap: 10, backgroundColor: C.glass },
  nums: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  num: { width: '30%', height: 62, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  phoneDot: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
