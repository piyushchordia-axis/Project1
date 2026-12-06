import React, { useMemo, useState } from 'react';
import {useGameDraft} from '@/lib/session';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import {
  createRummy, gullyScore, judgement, luckyDraw, rummyRound, santaAssignments, trumpForRound, undoRummy,
  type CricketBall, type Player,
} from '@party-night/engine';
import { runPartyFeature } from '@workspace/api-client-react';
import { C } from '@/constants/theme';
import { makeId, useParty } from '@/lib/store';
import { fx } from '@/lib/feedback';
import { useLibrary, type SantaPass } from '@/lib/library';
import { PADS, playPad, scorerRound } from '@/lib/extras';
import { apiError, guestUrl, secureRng, useFeatureAuth } from '@/lib/partyApi';
import {shareSantaLink} from '@/lib/santa-share';
import { xc, type X } from '@/lib/extrasCopy';
import { Avatar, Button, ConfirmDialog, EmptyState, GlassCard, HandoffScreen, Input, PlayerChip, RevealCard, SectionTitle, Segment, Stepper, ToggleRow, Txt } from '@/components/ui';

export function useX() { const { settings } = useParty(); return xc(settings.appLang); }

function Err({ msg }: { msg: string | null }) {
  return msg ? <Animated.View entering={FadeIn}><GlassCard accent={C.red}><Txt v="small">{msg}</Txt></GlassCard></Animated.View> : null;
}
function Note({ children }: { children: React.ReactNode }) { return <Txt v="small" color={C.faint}>{children}</Txt>; }

export function PlayerPicker({ x, chosen, setChosen, min, max = 20 }: { x: X; chosen: string[]; setChosen: (ids: string[]) => void; min: number; max?: number }) {
  const { players } = useParty();
  if (players.length < min) return <EmptyState icon="user-plus" title={x('pickPlayers')} body={x('needPlayers', { n: min })} />;
  return (
    <View style={{ gap: 8 }}>
      <SectionTitle right={<Txt v="small" color={C.muted}>{chosen.length}</Txt>}>{x('pickPlayers')}</SectionTitle>
      <View style={styles.wrap}>
        {players.map(p => <PlayerChip key={p.id} player={p} selected={chosen.includes(p.id)} onPress={() => {
          fx.select();
          setChosen(chosen.includes(p.id) ? chosen.filter(i => i !== p.id) : chosen.length >= max ? chosen : [...chosen, p.id]);
        }} />)}
      </View>
    </View>
  );
}

/* ======================= JUDGEMENT ======================= */
const SUIT_COLOR: Record<string, string> = { spades: C.text, clubs: C.text, diamonds: C.red, hearts: C.pink };
export function JudgementTool() {
  const x = useX(); const { players, addRound } = useParty(); const lib = useLibrary();
  const m = lib.judgement;
  const [chosen, setChosen] = useState<string[]>(() => players.map(p => p.id).slice(0, 8));
  const [cfg, setCfg] = useState({ bonus: 10, perTrick: 1, miss: 0, restrict: false });
  const [cards, setCards] = useGameDraft(`${m?.roundId??'setup'}:cards`,5);
  const [bids, setBids] = useGameDraft<number[]>(`${m?.roundId??'setup'}:bids:${m?.rounds.length??0}`,[]); const [tricks, setTricks] = useGameDraft<number[]>(`${m?.roundId??'setup'}:tricks:${m?.rounds.length??0}`,[]);
  const [err, setErr] = useState<string | null>(null); const [notice, setNotice] = useState('');
  if (!m) {
    const sel = players.filter(p => chosen.includes(p.id));
    return <>
      <PlayerPicker x={x} chosen={chosen} setChosen={setChosen} min={2} />
      <GlassCard style={{ gap: 12 }}>
        <Stepper label={x('bonus')} value={cfg.bonus} min={0} max={100} onChange={bonus => setCfg({ ...cfg, bonus })} />
        <Stepper label={x('perTrick')} value={cfg.perTrick} min={0} max={20} onChange={perTrick => setCfg({ ...cfg, perTrick })} />
        <Stepper label={x('miss')} value={cfg.miss} min={-50} max={0} onChange={miss => setCfg({ ...cfg, miss })} />
        <ToggleRow label={x('restrict')} value={cfg.restrict} onChange={restrict => setCfg({ ...cfg, restrict })} />
      </GlassCard>
      <Note>{x('pointsOnly')}</Note>
      <Button testID="judgement-start" label={x('start')} icon="play" disabled={sel.length < 2} onPress={() => {
        lib.setExtras({ judgement: { roundId: makeId('judgement'), players: sel, ...cfg, rounds: [], finished: false } });
        setBids(sel.map(() => 0)); setTricks(sel.map(() => 0)); setCards(Math.min(7, Math.floor(52 / sel.length)));
      }} />
    </>;
  }
  const n = m.players.length, roundNo = m.rounds.length + 1, trump = trumpForRound(roundNo), maxCards = Math.floor(52 / n);
  const b = bids.length === n ? bids : m.players.map(() => 0), tr = tricks.length === n ? tricks : m.players.map(() => 0);
  const totals = m.players.map((_, i) => m.rounds.reduce((a, r) => a + (r.scores[i] ?? 0), 0));
  const record = () => {
    try {
      const scores = judgement({ cards, bids: b, tricks: tr, bonus: m.bonus, perTrick: m.perTrick, miss: m.miss, restrictLast: m.restrict });
      setErr(null); fx.success();
      lib.setExtras({ judgement: { ...m, rounds: [...m.rounds, { cards, trump, bids: b, tricks: tr, scores }] } });
      setBids(m.players.map(() => 0)); setTricks(m.players.map(() => 0));
    } catch (e) { fx.warn(); setErr(e instanceof Error ? e.message : String(e)); }
  };
  const finish = async () => {
    const pts = Object.fromEntries(m.players.map((p, i) => [p.id, totals[i]!]));
    const high = Math.max(...totals), winners = m.players.filter((_, i) => totals[i] === high).map(p => p.id);
    try { if (await addRound(scorerRound('judgement', m.roundId, m.players, pts, winners))) { await lib.setExtras({ judgement: { ...m, finished: true } }); setNotice(x('savedTonight')); } else setErr(x('saveFail')); }
    catch (e) { setErr(e instanceof Error ? e.message : x('saveFail')); }
  };
  return <>
    <ScoreTable x={x} players={m.players} totals={totals} best="high" />
    {!m.finished ? <GlassCard style={{ gap: 12 }} accent={SUIT_COLOR[trump]}>
      <View style={styles.row}><Txt v="h2">{x('round')} {roundNo}</Txt><Txt v="h3" color={SUIT_COLOR[trump]}>{x('trump')}: {x(trump as 'spades')}</Txt></View>
      <Stepper label={x('cards')} value={Math.min(cards, maxCards)} min={1} max={maxCards} onChange={setCards} />
      {m.players.map((p, i) => <View key={p.id} style={{ gap: 6, paddingVertical: 6, borderTopWidth: 1, borderColor: C.border }}>
        <View style={styles.row}><Avatar player={p} size={30} /><Txt v="h3" style={{ flex: 1 }}>{p.name}</Txt></View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}><Stepper label={x('bids')} value={b[i]!} min={0} max={cards} onChange={v => setBids(b.map((o, j) => (j === i ? v : o)))} /></View>
          <View style={{ flex: 1 }}><Stepper label={x('tricks')} value={tr[i]!} min={0} max={cards} onChange={v => setTricks(tr.map((o, j) => (j === i ? v : o)))} /></View>
        </View>
      </View>)}
      <Err msg={err} />
      <Button testID="judgement-record" label={x('recordRound')} icon="check" onPress={record} />
      <View style={styles.row}>
        <Button size="sm" variant="ghost" icon="corner-up-left" label={x('undo')} disabled={!m.rounds.length} onPress={() => lib.setExtras({ judgement: { ...m, rounds: m.rounds.slice(0, -1) } })} />
        <Button size="sm" variant="soft" icon="flag" label={x('finishMatch')} disabled={!m.rounds.length} onPress={finish} />
      </View>
    </GlassCard> : <Winners x={x} players={m.players} totals={totals} best="high" />}
    {m.rounds.length ? <GlassCard style={{ gap: 6 }}>{m.rounds.map((r, i) => <Txt key={i} v="small" color={C.muted}>{x('round')} {i + 1} · {r.cards} · {x(r.trump as 'spades')} · {r.scores.join(' / ')}</Txt>)}</GlassCard> : null}
    {notice ? <Txt color={C.green}>{notice}</Txt> : null}
    <ResetButton x={x} onReset={() => lib.setExtras({ judgement: null })} />
  </>;
}

function ScoreTable({ x, players, totals, best, out = [] }: { x: X; players: Player[]; totals: number[]; best: 'high' | 'low'; out?: string[] }) {
  const order = players.map((p, i) => ({ p, t: totals[i]! })).sort((a, b) => (best === 'high' ? b.t - a.t : a.t - b.t));
  return <GlassCard style={{ gap: 8 }}>
    <SectionTitle>{x('total')}</SectionTitle>
    {order.map(({ p, t }, i) => <Animated.View key={p.id} entering={FadeIn.delay(i * 30)} style={[styles.row, out.includes(p.id) && { opacity: 0.45 }]}>
      <Txt v="mono" color={i === 0 ? C.amber : C.faint} style={{ width: 26 }}>{i + 1}</Txt>
      <Avatar player={p} size={32} /><Txt style={{ flex: 1 }}>{p.name}{out.includes(p.id) ? ` · ${x('out')}` : ''}</Txt>
      <Txt v="mono">{t}</Txt>
    </Animated.View>)}
  </GlassCard>;
}
function Winners({ x, players, totals, best }: { x: X; players: Player[]; totals: number[]; best: 'high' | 'low' }) {
  const target = best === 'high' ? Math.max(...totals) : Math.min(...totals);
  const w = players.filter((_, i) => totals[i] === target);
  return <Animated.View entering={ZoomIn.springify()}><GlassCard accent={C.amber} style={{ gap: 10, alignItems: 'center' }}>
    <Txt v="label" color={C.amber}>{w.length > 1 ? x('winners') : x('winner')}</Txt>
    <View style={styles.wrap}>{w.map(p => <View key={p.id} style={{ alignItems: 'center', gap: 4 }}><Avatar player={p} size={56} ring /><Txt v="h3">{p.name}</Txt></View>)}</View>
  </GlassCard></Animated.View>;
}
function ResetButton({ x, onReset }: { x: X; onReset: () => void }) {
  const [ask, setAsk] = useState(false);
  return <>
    <Button variant="ghost" size="md" icon="rotate-ccw" label={x('reset')} onPress={() => setAsk(true)} />
    <ConfirmDialog visible={ask} danger title={x('reset')} body={x('pointsOnly')} confirmLabel={x('reset')} onCancel={() => setAsk(false)} onConfirm={() => { setAsk(false); onReset(); }} />
  </>;
}

/* ======================= RUMMY ======================= */
export function RummyTool() {
  const x = useX(); const { players, addRound } = useParty(); const lib = useLibrary(); const m = lib.rummy;
  const [chosen, setChosen] = useState<string[]>(() => players.map(p => p.id).slice(0, 6));
  const [cfg, setCfg] = useState({ mode: '101' as '101' | '201' | 'deals', deals: 6, firstDrop: 20, middleDrop: 40, maximum: 80 });
  const [entry, setEntry] = useGameDraft<Record<string,string>>(`${m?.roundId??'setup'}:rummy-entry:${m?.state.rounds.length??0}`,{});
  const [err, setErr] = useState<string | null>(null); const [notice, setNotice] = useState('');
  if (!m) {
    const sel = players.filter(p => chosen.includes(p.id));
    return <>
      <PlayerPicker x={x} chosen={chosen} setChosen={setChosen} min={2} />
      <GlassCard style={{ gap: 12 }}>
        <Txt v="label" color={C.muted}>{x('mode')}</Txt>
        <Segment options={[{ value: '101', label: 'Pool 101' }, { value: '201', label: 'Pool 201' }, { value: 'deals', label: x('deals') }]} value={cfg.mode} onChange={mode => setCfg({ ...cfg, mode, maximum: mode === '201' ? 80 : cfg.maximum })} />
        {cfg.mode === 'deals' ? <Stepper label={x('deals')} value={cfg.deals} min={1} max={50} onChange={deals => setCfg({ ...cfg, deals })} /> : null}
        <Stepper label={x('firstDrop')} value={cfg.firstDrop} min={0} max={cfg.maximum} onChange={firstDrop => setCfg({ ...cfg, firstDrop })} />
        <Stepper label={x('middleDrop')} value={cfg.middleDrop} min={0} max={cfg.maximum} onChange={middleDrop => setCfg({ ...cfg, middleDrop })} />
        <Stepper label={x('maximum')} value={cfg.maximum} min={10} max={200} onChange={maximum => setCfg({ ...cfg, maximum, firstDrop: Math.min(cfg.firstDrop, maximum), middleDrop: Math.min(cfg.middleDrop, maximum) })} />
      </GlassCard>
      <Note>{x('lowestWins')} {x('pointsOnly')}</Note>
      <Button testID="rummy-start" label={x('start')} icon="play" disabled={sel.length < 2} onPress={() => {
        try { lib.setExtras({ rummy: { roundId: makeId('rummy'), players: sel, state: createRummy(sel.map(p => p.id), cfg), recorded: false } }); }
        catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
      }} />
      <Err msg={err} />
    </>;
  }
  const s = m.state, active = m.players.filter(p => !s.eliminated.includes(p.id));
  const totals = m.players.map(p => s.totals[p.id] ?? 0);
  const submit = () => {
    try {
      const entries: Record<string, number | 'firstDrop' | 'middleDrop'> = {};
      for (const p of active) { const v = entry[p.id] ?? ''; entries[p.id] = v === 'firstDrop' || v === 'middleDrop' ? v : v.trim() === '' ? NaN : Number(v); }
      const next = rummyRound(s, entries);
      setErr(null); setEntry({}); fx.success();
      lib.setExtras({ rummy: { ...m, state: next } });
    } catch (e) { fx.warn(); setErr(e instanceof Error ? e.message : String(e)); }
  };
  const record = async () => {
    const pts = Object.fromEntries(m.players.map(p => [p.id, s.winners.includes(p.id) ? 10 : 0]));
    try { if (await addRound(scorerRound('rummy', m.roundId, m.players, pts, s.winners))) { await lib.setExtras({ rummy: { ...m, recorded: true } }); setNotice(x('savedTonight')); } else setErr(x('saveFail')); }
    catch (e) { setErr(e instanceof Error ? e.message : x('saveFail')); }
  };
  return <>
    <ScoreTable x={x} players={m.players} totals={totals} best="low" out={s.eliminated} />
    {s.finished ? <>
      <Winners x={x} players={m.players.filter(p => s.winners.includes(p.id))} totals={m.players.filter(p => s.winners.includes(p.id)).map(() => 0)} best="low" />
      {!m.recorded ? <Button testID="rummy-record" label={x('finishMatch')} icon="flag" onPress={record} /> : null}
    </> : <GlassCard style={{ gap: 10 }}>
      <Txt v="h2">{x('round')} {s.rounds.length + 1}{s.config.mode === 'deals' ? ` / ${s.config.deals}` : ` · Pool ${s.config.mode}`}</Txt>
      {active.map(p => <View key={p.id} style={{ gap: 6 }}>
        <View style={styles.row}><Avatar player={p} size={28} /><Txt style={{ flex: 1 }}>{p.name}</Txt></View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}><Input testID={`rummy-pts-${p.id}`} keyboardType="number-pad" value={entry[p.id] === 'firstDrop' || entry[p.id] === 'middleDrop' ? '' : entry[p.id] ?? ''} placeholder={`0–${s.config.maximum}`} onChangeText={v => setEntry({ ...entry, [p.id]: v.replace(/[^0-9]/g, '') })} /></View>
          <Chip on={entry[p.id] === 'firstDrop'} label={`${x('firstDrop')} ${s.config.firstDrop}`} onPress={() => setEntry({ ...entry, [p.id]: 'firstDrop' })} />
          <Chip on={entry[p.id] === 'middleDrop'} label={`${x('middleDrop')} ${s.config.middleDrop}`} onPress={() => setEntry({ ...entry, [p.id]: 'middleDrop' })} />
        </View>
      </View>)}
      <Err msg={err} />
      <Button testID="rummy-submit" label={x('recordRound')} icon="check" onPress={submit} />
    </GlassCard>}
    <Button size="sm" variant="ghost" icon="corner-up-left" label={x('undo')} disabled={!s.rounds.length || m.recorded} onPress={() => { try { lib.setExtras({ rummy: { ...m, state: undoRummy(s) } }); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } }} />
    {notice ? <Txt color={C.green}>{notice}</Txt> : null}
    <ResetButton x={x} onReset={() => lib.setExtras({ rummy: null })} />
  </>;
}
function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return <Pressable onPress={() => { fx.select(); onPress(); }} style={[styles.chip, on && { backgroundColor: C.violet + '33', borderColor: C.violet }]}><Txt v="small" color={on ? C.text : C.muted}>{label}</Txt></Pressable>;
}

/* ======================= GULLY CRICKET ======================= */
const BALLS: CricketBall[] = [0, 1, 2, 3, 4, 5, 6, 'wide', 'no-ball', 'wicket'];
export function GullyTool() {
  const x = useX(); const { players, addRound } = useParty(); const lib = useLibrary(); const m = lib.gully;
  const [teamOf, setTeamOf] = useState<Record<string, 0 | 1>>(() => Object.fromEntries(players.map((p, i) => [p.id, (i % 2) as 0 | 1])));
  const [overs, setOvers] = useState(2); const [lastAlone, setLastAlone] = useState(true);
  const [err, setErr] = useState<string | null>(null); const [notice, setNotice] = useState('');
  const state = useMemo(() => { if (!m) return null; try { return gullyScore(m.config, m.balls); } catch { return null; } }, [m]);
  if (!m) {
    const teams: [Player[], Player[]] = [players.filter(p => teamOf[p.id] === 0), players.filter(p => teamOf[p.id] === 1)];
    const per = Math.max(teams[0].length, teams[1].length, 1);
    if (players.length < 2) return <EmptyState icon="user-plus" title={x('gully')} body={x('needPlayers', { n: 2 })} />;
    return <>
      <Note>{x('tapTeams')}</Note>
      {([0, 1] as const).map(ti => <GlassCard key={ti} accent={ti ? C.cyan : C.pink} style={{ gap: 8 }}>
        <Txt v="h3">{ti ? x('teamB') : x('teamA')}</Txt>
        <View style={styles.wrap}>{teams[ti].map(p => <PlayerChip key={p.id} player={p} selected onPress={() => setTeamOf({ ...teamOf, [p.id]: ti ? 0 : 1 })} />)}</View>
      </GlassCard>)}
      <GlassCard style={{ gap: 12 }}>
        <Stepper label={x('overs')} value={overs} min={1} max={20} onChange={setOvers} />
        <ToggleRow label={x('lastAlone')} value={lastAlone} onChange={setLastAlone} />
        <Note>{x('perSide')}: {per}</Note>
      </GlassCard>
      <Button testID="gully-start" label={x('start')} icon="play" disabled={!teams[0].length || !teams[1].length} onPress={() => lib.setExtras({ gully: { roundId: makeId('gully'), config: { overs, playersPerSide: per, lastBatterAlone: lastAlone }, balls: [], teams, recorded: false } })} />
    </>;
  }
  if (!state) return <><Err msg={x('saveFail')} /><ResetButton x={x} onReset={() => lib.setExtras({ gully: null })} /></>;
  const i = state.innings - 1, legal = state.legal[i]!, overTxt = (l: number) => `${Math.floor(l / 6)}.${l % 6}`;
  const add = (b: CricketBall) => { try { gullyScore(m.config, [...m.balls, b]); fx.tap(); setErr(null); lib.setExtras({ gully: { ...m, balls: [...m.balls, b] } }); } catch (e) { fx.warn(); setErr(e instanceof Error ? e.message : String(e)); } };
  const record = async () => {
    const win = state.winner, everyone = [...m.teams[0], ...m.teams[1]];
    const winners = win === null ? [] : m.teams[win].map(p => p.id);
    const pts = Object.fromEntries(everyone.map(p => [p.id, winners.includes(p.id) ? 10 : 0]));
    try { if (await addRound(scorerRound('gully', m.roundId, everyone, pts, winners,Object.fromEntries(m.teams.flatMap((team,i)=>team.map(p=>[p.id,String(i)])))))) { await lib.setExtras({ gully: { ...m, recorded: true } }); setNotice(x('savedTonight')); } else setErr(x('saveFail')); }
    catch (e) { setErr(e instanceof Error ? e.message : x('saveFail')); }
  };
  return <>
    <View style={styles.row}>
      {([0, 1] as const).map(t => <GlassCard key={t} accent={t ? C.cyan : C.pink} style={{ flex: 1, gap: 2, opacity: state.innings - 1 === t || state.finished ? 1 : 0.6 }}>
        <Txt v="label" color={C.muted}>{t ? x('teamB') : x('teamA')}</Txt>
        <Txt v="title">{state.runs[t]}/{state.wickets[t]}</Txt>
        <Txt v="small" color={C.faint}>{overTxt(state.legal[t]!)} / {m.config.overs}</Txt>
      </GlassCard>)}
    </View>
    {state.target !== null && !state.finished ? <Txt v="h3" color={C.amber}>{x('target')} {state.target} · {x('need', { r: state.required ?? 0 })}</Txt> : null}
    {state.finished ? <Animated.View entering={ZoomIn}><GlassCard accent={C.amber} style={{ alignItems: 'center', gap: 6 }}>
      <Txt v="h2">{state.winner === null ? x('tie') : `${state.winner ? x('teamB') : x('teamA')} · ${x('winner')}`}</Txt>
      {!m.recorded ? <Button testID="gully-record" label={x('finishMatch')} icon="flag" onPress={record} /> : null}
    </GlassCard></Animated.View> : <GlassCard style={{ gap: 10 }}>
      <Txt v="label" color={C.muted}>{x('innings')} {state.innings}</Txt>
      <View style={styles.wrap}>{BALLS.map(b => <Pressable key={String(b)} testID={`ball-${b}`} onPress={() => add(b)} style={[styles.ball, typeof b !== 'number' && { width: 96, backgroundColor: b === 'wicket' ? C.red + '33' : C.amber + '22' }, (b === 4 || b === 6) && { backgroundColor: C.green + '33' }]}>
        <Txt v="h3">{typeof b === 'number' ? b : b === 'wide' ? x('wide') : b === 'no-ball' ? x('noball') : x('wicket')}</Txt>
      </Pressable>)}</View>
    </GlassCard>}
    <Txt v="small" color={C.faint}>{m.balls.slice(-18).map(b => (b === 'wicket' ? 'W' : b === 'wide' ? 'wd' : b === 'no-ball' ? 'nb' : b)).join(' · ')}</Txt>
    <Err msg={err} />
    <Button size="sm" variant="ghost" icon="corner-up-left" label={x('undo')} disabled={!m.balls.length || m.recorded} onPress={() => lib.setExtras({ gully: { ...m, balls: m.balls.slice(0, -1) } })} />
    {notice ? <Txt color={C.green}>{notice}</Txt> : null}
    <ResetButton x={x} onReset={() => lib.setExtras({ gully: null })} />
  </>;
}

/* ======================= LUCKY DRAW ======================= */
export function LuckyTool() {
  const x = useX(); const { players, settings } = useParty(); const lib = useLibrary();
  const [src, setSrc] = useGameDraft<'roster'|'names'|'range'>('tools.lucky.source',players.length ? 'roster' : 'names');
  const [names, setNames] = useGameDraft('tools.lucky.names',''); const [from, setFrom] = useGameDraft('tools.lucky.from','1'); const [to, setTo] = useGameDraft('tools.lucky.to','90');
  const [count, setCount] = useGameDraft('tools.lucky.count',1); const [noRepeat, setNoRepeat] = useGameDraft('tools.lucky.noRepeat',true);
  const [rolling, setRolling] = useState(false); const [err, setErr] = useState<string | null>(null);
  const pool = (): string[] => {
    if (src === 'roster') return players.map(p => p.name);
    if (src === 'names') return names.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10000);
    const a = Math.floor(Number(from)), b = Math.floor(Number(to));
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || b - a >= 10000) return [];
    return Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
  };
  const draw = () => {
    setErr(null);
    try {
      const winners = luckyDraw(pool(), count, lib.lucky.history, noRepeat, secureRng());
      // Commit the draw before its decorative animation, not in a delayed write
      // that could be lost on process death or recreate erased device history.
      lib.setExtras(e => ({ lucky: { history: [...e.lucky.history, ...winners], last: winners } }));
      setRolling(true); playPad('drumroll', settings.muted); fx.heavy();
      setTimeout(() => { setRolling(false); fx.success(); playPad('tada', settings.muted); }, 1700);
    } catch (e) { fx.warn(); setErr(e instanceof Error ? e.message : String(e)); }
  };
  return <>
    <Segment options={[{ value: 'roster', label: x('roster') }, { value: 'names', label: x('names') }, { value: 'range', label: x('range') }]} value={src} onChange={setSrc} />
    <GlassCard style={{ gap: 12 }}>
      {src === 'roster' ? <View style={styles.wrap}>{players.map(p => <View key={p.id} style={styles.row}><Avatar player={p} size={26} /><Txt v="small">{p.name}</Txt></View>)}</View> : null}
      {src === 'names' ? <Input testID="lucky-names" multiline value={names} onChangeText={setNames} placeholder={x('namesPh')} style={{ minHeight: 120, textAlignVertical: 'top' }} /> : null}
      {src === 'range' ? <View style={styles.row}><View style={{ flex: 1 }}><Input keyboardType="number-pad" value={from} onChangeText={setFrom} placeholder={x('from')} /></View><View style={{ flex: 1 }}><Input keyboardType="number-pad" value={to} onChangeText={setTo} placeholder={x('to')} /></View></View> : null}
      <Stepper label={x('howMany')} value={count} min={1} max={20} onChange={setCount} />
      <ToggleRow label={x('noRepeat')} value={noRepeat} onChange={setNoRepeat} />
    </GlassCard>
    <Err msg={err} />
    <Button testID="lucky-draw" label={rolling ? x('drumroll') : x('draw')} icon="gift" disabled={rolling} onPress={draw} />
    {!rolling && lib.lucky.last.length ? <Animated.View entering={ZoomIn.springify()} key={lib.lucky.history.length}><GlassCard accent={C.amber} style={{ alignItems: 'center', gap: 6 }}>
      <Txt v="label" color={C.amber}>{lib.lucky.last.length > 1 ? x('winners') : x('winner')}</Txt>
      {lib.lucky.last.map(w => <Txt key={w} v="title" center>{w}</Txt>)}
    </GlassCard></Animated.View> : null}
    {lib.lucky.history.length ? <GlassCard style={{ gap: 6 }}>
      <SectionTitle right={<Button size="sm" variant="ghost" label={x('clearHistory')} onPress={() => lib.setExtras({ lucky: { history: [], last: [] } })} />}>{x('history')}</SectionTitle>
      <Txt v="small" color={C.muted}>{[...lib.lucky.history].reverse().slice(0, 60).join(' · ')}</Txt>
    </GlassCard> : null}
  </>;
}

/* ======================= SOUND BOARD ======================= */
const PAD_COLORS = [C.amber, C.green, C.red, C.violet, C.pink, C.cyan, C.amber, C.green];
export function SoundBoardTool() {
  const x = useX(); const { settings } = useParty(); const [hit, setHit] = useState<string | null>(null);
  return <>
    {settings.muted ? <GlassCard accent={C.amber}><Txt v="small">{x('mutedNote')}</Txt></GlassCard> : null}
    <View style={styles.pads}>
      {PADS.map((p, i) => <Pressable key={p} testID={`pad-${p}`} accessibilityRole="button" accessibilityLabel={x(`sb_${p}` as 'sb_tada')}
        onPress={() => { fx.tap(); playPad(p, settings.muted); setHit(`${p}${Date.now()}`); }}
        style={({ pressed }) => [styles.pad, { borderColor: PAD_COLORS[i] + '88', backgroundColor: PAD_COLORS[i] + (pressed ? '44' : '1c'), transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
        <Txt v="h3" center>{x(`sb_${p}` as 'sb_tada')}</Txt>
        {hit?.startsWith(p) ? <Animated.View key={hit} entering={ZoomIn} style={[styles.dot, { backgroundColor: PAD_COLORS[i] }]} /> : null}
      </Pressable>)}
    </View>
    <Note>{x('sbProvenance')}</Note>
  </>;
}

/* ======================= SECRET SANTA ======================= */
export function SantaTool() {
  const x = useX(); const { players } = useParty(); const lib = useLibrary(); const options = useFeatureAuth();
  const [mode, setMode] = useGameDraft<'links'|'handoff'>('tools.santa.mode','links');
  const [chosen, setChosen] = useState<string[]>(() => players.map(p => p.id));
  const [excl, setExcl] = useState<Record<string, string[]>>({});
  const [hints, setHints] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const sel = players.filter(p => chosen.includes(p.id));
  const cleanExcl = Object.fromEntries(Object.entries(excl).filter(([k]) => chosen.includes(k)).map(([k, v]) => [k, v.filter(t => chosen.includes(t))]));
  const cleanHints = Object.fromEntries(Object.entries(hints).filter(([k, v]) => chosen.includes(k) && v.trim()).map(([k, v]) => [k, v.trim().slice(0, 140)]));
  const pass = lib.santaPass;

  if (pass && viewing) {
    const p = pass.players.find(q => q.id === viewing)!, to = pass.players.find(q => q.id === pass.matches[viewing]);
    return <HandoffScreen player={p} title={x('passTo', { n: p.name })} subtitle={x('trust')}
      footer={<Button label={x('done')} icon="check" onPress={() => { lib.setExtras({ santaPass: { ...pass, seen: [...new Set([...pass.seen, viewing])] } }); setViewing(null); }} />}>
      <RevealCard holdLabel={x('hold')} releaseLabel={x('release')} renderSecret={() => <View style={{ alignItems: 'center', gap: 8 }}>
        <Txt v="label" color={C.ink}>{x('giftFor')}</Txt>
        {to ? <Avatar player={to} size={64} /> : null}<Txt v="title" color={C.ink}>{to?.name}</Txt>
        {pass.hints[to?.id ?? ''] ? <Txt v="small" color={C.ink} center>{pass.hints[to!.id]}</Txt> : null}
      </View>} />
    </HandoffScreen>;
  }

  const createLinks = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await runPartyFeature('createSanta', { payload: { players: sel.map(p => ({ id: p.id, name: p.name, emoji: p.emoji, color: p.color })), exclusions: cleanExcl, wishHints: cleanHints } }, await options());
      const d = res.data as { id?: string; expiresAt?: string; players?: { id: string; name: string }[] };
      if (typeof d.id !== 'string' || !Array.isArray(d.players)) throw new Error(x('saveFail'));
      await lib.setExtras(e => ({ santaLinks: [{ id: d.id!, expiresAt: String(d.expiresAt ?? ''), players: d.players!, shared: [] }, ...e.santaLinks].slice(0, 20) }));
      fx.success();
    } catch (e) { fx.warn(); setErr(apiError(e, x('impossible'))); } finally { setBusy(false); }
  };
  const sendLink = async (drawId: string, pid: string, name: string) => {
    setBusy(true); setErr(null);
    try {
      await shareSantaLink(async()=>{
        const res = await runPartyFeature('claimSanta', { payload: { id: drawId, playerId: pid } }, await options());
        const token = (res.data as { token?: string }).token;
        if (typeof token !== 'string') throw new Error(x('saveFail'));
        return token;
      },async token=>(await Share.share({message:`${name}: ${guestUrl(`/santa/${token}`)}`})).action===Share.sharedAction,
      async()=>{if(!await lib.setExtras(e => ({ santaLinks: e.santaLinks.map(l => (l.id === drawId ? { ...l, shared: [...new Set([...l.shared, pid])] } : l)) })))throw Error(x('saveFail'));});
    } catch (e) { setErr(apiError(e, x('needSignin'))); } finally { setBusy(false); }
  };
  const revoke = async (drawId: string) => {
    setBusy(true); setErr(null);
    try { await runPartyFeature('revokeSanta', { payload: { id: drawId } }, await options()); await lib.setExtras(e => ({ santaLinks: e.santaLinks.filter(l => l.id !== drawId) })); }
    catch (e) { setErr(apiError(e, x('saveFail'))); } finally { setBusy(false); }
  };
  const makePass = () => {
    try {
      const matches = santaAssignments(sel, cleanExcl, secureRng());
      const sp: SantaPass = { id: makeId('santa'), players: sel, matches, hints: cleanHints, seen: [] };
      lib.setExtras({ santaPass: sp }); fx.success(); setErr(null);
    } catch { fx.warn(); setErr(x('impossible')); }
  };

  return <>
    <Segment options={[{ value: 'links', label: x('privateLinks'), icon: 'link' }, { value: 'handoff', label: x('handoff'), icon: 'smartphone' }]} value={mode} onChange={setMode} />
    <Note>{mode === 'links' ? x('organiserNote') : x('trust')}</Note>
    {mode === 'handoff' && pass ? <GlassCard style={{ gap: 10 }}>
      {pass.players.map(p => <Pressable key={p.id} testID={`santa-pass-${p.id}`} onPress={() => setViewing(p.id)} style={styles.row}>
        <Avatar player={p} size={36} /><Txt style={{ flex: 1 }}>{p.name}</Txt>
        <Txt v="small" color={pass.seen.includes(p.id) ? C.green : C.amber}>{pass.seen.includes(p.id) ? x('done') : x('hold')}</Txt>
      </Pressable>)}
      {pass.seen.length === pass.players.length ? <Txt color={C.green}>{x('seenAll')}</Txt> : null}
      <ResetButton x={x} onReset={() => lib.setExtras({ santaPass: null })} />
    </GlassCard> : <>
      <PlayerPicker x={x} chosen={chosen} setChosen={setChosen} min={2} />
      {sel.length >= 2 ? <GlassCard style={{ gap: 10 }}>
        <Txt v="label" color={C.muted}>{x('exclusions')}</Txt>
        {sel.map(p => <View key={p.id} style={{ gap: 6 }}>
          <Pressable onPress={() => setFocus(focus === p.id ? null : p.id)} style={styles.row}><Avatar player={p} size={28} /><Txt style={{ flex: 1 }}>{p.name}</Txt><Txt v="small" color={C.faint}>{(cleanExcl[p.id] ?? []).length || ''}</Txt></Pressable>
          {focus === p.id ? <>
            <View style={styles.wrap}>{sel.filter(o => o.id !== p.id).map(o => <Chip key={o.id} on={(excl[p.id] ?? []).includes(o.id)} label={o.name} onPress={() => setExcl({ ...excl, [p.id]: (excl[p.id] ?? []).includes(o.id) ? excl[p.id]!.filter(i => i !== o.id) : [...(excl[p.id] ?? []), o.id] })} />)}</View>
            <Input value={hints[p.id] ?? ''} maxLength={140} placeholder={x('wish')} onChangeText={v => setHints({ ...hints, [p.id]: v })} />
          </> : null}
        </View>)}
      </GlassCard> : null}
      <Err msg={err} />
      <Button testID="santa-make" label={x('makeDraw')} icon="gift" disabled={sel.length < 2 || busy} onPress={mode === 'links' ? createLinks : makePass} />
    </>}
    {mode === 'links' ? lib.santaLinks.map(l => <GlassCard key={l.id} accent={C.red} style={{ gap: 8 }}>
      <Txt v="small" color={C.faint}>{l.expiresAt ? new Date(l.expiresAt).toLocaleDateString() : ''}</Txt>
      {l.players.map(p => <View key={p.id} style={styles.row}>
        <Txt style={{ flex: 1 }}>{p.name}</Txt>
        <Button size="sm" variant={l.shared.includes(p.id) ? 'ghost' : 'soft'} icon="share" disabled={busy} label={l.shared.includes(p.id) ? x('linkSent') : x('shareLink', { n: p.name })} onPress={() => sendLink(l.id, p.id, p.name)} />
      </View>)}
      <Button size="sm" variant="danger" label={x('revoke')} disabled={busy} onPress={() => revoke(l.id)} />
    </GlassCard>) : null}
  </>;
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.glass },
  ball: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassStrong, borderWidth: 1, borderColor: C.border },
  pads: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  pad: { width: '47%', flexGrow: 1, aspectRatio: 1.25, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', padding: 12 },
  dot: { position: 'absolute', top: 12, right: 12, width: 10, height: 10, borderRadius: 5 },
});
