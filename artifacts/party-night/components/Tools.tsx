import React, { useEffect, useMemo, useRef, useState } from 'react';
import {router} from 'expo-router';
import { Modal, Platform, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { Easing, FadeInDown, ZoomIn, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { seededRng, shuffled, type Player } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { makeId, useParty } from '@/lib/store';
import { fmt, timerRemaining, useNow, useTools, type Timer } from '@/lib/tools';
import { fx } from '@/lib/feedback';
import{useGameDraft}from'@/lib/session';
import { setLandscape, useStayAwake } from '@/lib/device';
import {
  Avatar, Backdrop, Button, ConfirmDialog, CountdownRing, EmptyState, GlassCard, IconButton, Input, Segment, Stepper, TableSplit, Txt, useTopPad,
} from '@/components/ui';

const rng = () => seededRng(Date.now() ^ Math.floor(performance.now() * 1000))();
const countdown = (ms: number) => fmt(ms > 0 ? ms + 999 : 0);

/* ======================= TIMERS ======================= */
export function TimersTool({ focus }: { focus?: string }) {
  const { t } = useParty();
  const tools = useTools();
  const now = useNow(250);
  const [name, setName] = useGameDraft('tools.timer.name','');
  const [min, setMin] = useGameDraft('tools.timer.minutes',3);
  const [sec, setSec] = useGameDraft('tools.timer.seconds',0);
  const [full, setFull] = useState<string | null>(focus ?? null);
  useStayAwake(tools.timers.some(x => x.endAt != null));
  const add = () => {
    const ms = (min * 60 + sec) * 1000;
    if (ms <= 0) { fx.warn(); return; }
    tools.addTimer(name.trim() || t.timers.defaultName(tools.timers.length + 1), ms, true);
    setName('');
  };
  const fullTimer = tools.timers.find(x => x.id === full);
  return (
    <>
      <GlassCard style={{ gap: 12 }}>
        <Txt v="label" color={C.muted}>{t.timers.add}</Txt>
        <Input value={name} onChangeText={setName} placeholder={t.timers.namePh} maxLength={28} testID="timer-name" />
        <Stepper label={t.timers.minutes} value={min} min={0} max={180} onChange={setMin} />
        <Stepper label={t.timers.seconds} value={sec} min={0} max={55} onChange={v => setSec(v > sec ? Math.min(55, sec + 5) : Math.max(0, sec - 5))} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {[1, 2, 5, 10, 15].map(m => (
            <Pressable key={m} onPress={() => { fx.select(); setMin(m); setSec(0); }} style={[styles.preset, min === m && sec === 0 && { borderColor: C.amber }]}>
              <Txt v="small" style={{ fontFamily: F.display }}>{m}m</Txt>
            </Pressable>
          ))}
        </View>
        <Button icon="plus" label={`${t.common.start} · ${fmt((min * 60 + sec) * 1000)}`} onPress={add} testID="timer-add" />
      </GlassCard>
      {tools.timers.length === 0 ? <EmptyState icon="clock" title={t.timers.empty} body={t.timers.emptyBody} /> :
        tools.timers.map(tm => <TimerRow key={tm.id} tm={tm} now={now} onFull={() => setFull(tm.id)} />)}
      {fullTimer && <TimerFull tm={fullTimer} onClose={() => setFull(null)} />}
    </>
  );
}

function TimerRow({ tm, now, onFull }: { tm: Timer; now: number; onFull: () => void }) {
  const { t } = useParty();
  const tools = useTools();
  const rem = timerRemaining(tm, now);
  const done = tm.fired && rem <= 0;
  return (
    <Animated.View entering={FadeInDown.springify()} style={[styles.timerRow, done && { borderColor: C.red, backgroundColor: 'rgba(240,113,137,0.1)' }]}>
      <Pressable onPress={onFull} accessibilityLabel={t.timers.fullscreen}>
        <CountdownRing remainingMs={rem} totalMs={tm.durationMs} size={74} stroke={7}>
          <Feather name="maximize-2" size={16} color={C.muted} />
        </CountdownRing>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.display }} numberOfLines={1}>{tm.name}</Txt>
        <Txt v="title" color={done ? C.red : rem <= 10000 && tm.endAt ? C.pink : C.text} style={{ fontVariant: ['tabular-nums'] }}>{done ? t.timers.timeUp : countdown(rem)}</Txt>
      </View>
      <IconButton icon={tm.endAt ? 'pause' : 'play'} label={tm.endAt ? t.common.pause : t.common.resume} onPress={() => tools.toggleTimer(tm.id)} active={!!tm.endAt} />
      <IconButton icon="rotate-ccw" label={t.common.reset} onPress={() => tools.resetTimer(tm.id)} size={38} />
      <IconButton icon="trash-2" label={t.timers.delete} onPress={() => tools.removeTimer(tm.id)} size={38} color={C.red} />
    </Animated.View>
  );
}

function TimerFace({ tm, now, size }: { tm: Timer; now: number; size: number }) {
  const { t } = useParty();
  const rem = timerRemaining(tm, now);
  const done = tm.fired && rem <= 0;
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <Txt v="h2" numberOfLines={1}>{tm.name}</Txt>
      <CountdownRing remainingMs={rem} totalMs={tm.durationMs} size={size} stroke={size / 14}>
        <Txt v="hero" color={done ? C.red : C.text} style={{ fontSize: size / 4.2, lineHeight: size / 3.3, fontVariant: ['tabular-nums'] }}>{done ? t.timers.timeUp : countdown(rem)}</Txt>
      </CountdownRing>
    </View>
  );
}

function TimerFull({ tm, onClose }: { tm: Timer; onClose: () => void }) {
  const { t } = useParty();
  const tools = useTools();
  const now = useNow(200);
  const top = useTopPad();
  const [table, setTable] = useState(false);
  const [land, setLand] = useState(false);
  useStayAwake(true);
  const rem = timerRemaining(tm, now);
  const urgent = !!tm.endAt && rem <= 10000;
  const close = () => { if (land) setLandscape(false); onClose(); };
  return (
    <Modal visible animationType="fade" onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
      <View style={{ flex: 1, backgroundColor: urgent ? '#1E0C1A' : C.bg, paddingTop: top, paddingBottom: 30 }}>
        <Backdrop />
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16 }}>
          <IconButton icon="columns" label={t.common.tableMode} active={table} onPress={() => setTable(!table)} />
          <IconButton icon="rotate-cw" label={t.common.rotate} active={land} onPress={async () => { if (await setLandscape(!land)) setLand(!land); }} />
          <IconButton icon="x" label={t.common.close} onPress={close} />
        </View>
        {table ? <TableSplit><TimerFace tm={tm} now={now} size={200} /></TableSplit> : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><TimerFace tm={tm} now={now} size={300} /></View>
        )}
        <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 24 }}>
          <Button style={{ flex: 1 }} variant="ghost" icon="rotate-ccw" label={t.common.reset} onPress={() => tools.resetTimer(tm.id)} />
          <Button style={{ flex: 1.4 }} icon={tm.endAt ? 'pause' : 'play'} label={tm.endAt ? t.common.pause : t.common.start} onPress={() => tools.toggleTimer(tm.id)} />
        </View>
      </View>
    </Modal>
  );
}

/* ======================= STOPWATCH ======================= */
export function StopwatchTool() {
  const { t } = useParty();
  const { stopwatch: sw, update } = useTools();
  const now = useNow(47, !!sw.startAt);
  const elapsed = sw.acc + (sw.startAt ? now - sw.startAt : 0);
  useStayAwake(!!sw.startAt);
  const toggle = () => update(d => ({ stopwatch: d.stopwatch.startAt
    ? { ...d.stopwatch, startAt: null, acc: d.stopwatch.acc + Date.now() - d.stopwatch.startAt }
    : { ...d.stopwatch, startAt: Date.now() } }));
  const lap = () => update(d => ({ stopwatch: { ...d.stopwatch, laps: [...d.stopwatch.laps, d.stopwatch.acc + (d.stopwatch.startAt ? Date.now() - d.stopwatch.startAt : 0)] } }));
  return (
    <>
      <GlassCard style={{ alignItems: 'center', paddingVertical: 34 }}>
        <Txt v="hero" style={{ fontSize: 58, lineHeight: 70, fontVariant: ['tabular-nums'] }}>{fmt(elapsed, true)}</Txt>
      </GlassCard>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} variant="ghost" icon={sw.startAt ? 'flag' : 'rotate-ccw'} label={sw.startAt ? t.stopwatch.lap : t.common.reset}
          onPress={() => (sw.startAt ? lap() : update(() => ({ stopwatch: { startAt: null, acc: 0, laps: [] } })))} disabled={!sw.startAt && elapsed === 0} />
        <Button style={{ flex: 1.3 }} icon={sw.startAt ? 'pause' : 'play'} label={sw.startAt ? t.common.pause : elapsed ? t.common.resume : t.common.start} onPress={toggle} testID="sw-toggle" />
      </View>
      <GlassCard style={{ gap: 8 }}>
        <Txt v="label" color={C.muted}>{t.stopwatch.laps}</Txt>
        {sw.laps.length === 0 ? <Txt color={C.faint}>{t.stopwatch.noLaps}</Txt> :
          [...sw.laps].map((l, i) => ({ l, i, split: l - (sw.laps[i - 1] ?? 0) })).reverse().map(({ l, i, split }) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt color={C.muted}>{t.stopwatch.lap} {i + 1}</Txt>
              <Txt color={C.cyan} style={{ fontVariant: ['tabular-nums'] }}>+{fmt(split, true)}</Txt>
              <Txt style={{ fontVariant: ['tabular-nums'] }}>{fmt(l, true)}</Txt>
            </View>
          ))}
      </GlassCard>
    </>
  );
}

/* ======================= shared roster/seats ======================= */
function useSeats(): { list: { id: string; name: string; emoji: string; color: string }[]; fromCrew: boolean } {
  const { players, t } = useParty();
  const { seats } = useTools();
  return useMemo(() => players.length >= 2
    ? { list: players, fromCrew: true }
    : { list: Array.from({ length: seats }, (_, i) => ({ id: `seat-${i}`, name: t.turns.seat(i + 1), emoji: String(i + 1), color: C.playerColors[i % C.playerColors.length]! })), fromCrew: false },
  [players, seats, t]);
}
function SeatsControl() {
  const { t } = useParty();
  const { seats, update } = useTools();
  const { fromCrew } = useSeats();
  if (fromCrew) return <Txt v="small" color={C.muted}>{t.turns.usingCrew}</Txt>;
  return <Stepper label={t.turns.seats} value={seats} min={2} max={30} onChange={v => update(() => ({ seats: v }))} />;
}

/* ======================= TURN CLOCK ======================= */
export function TurnsTool() {
  const { t } = useParty();
  const { turns, update } = useTools();
  const { list } = useSeats();
  const now = useNow(200, !!turns.endAt);
  const total = turns.perTurnSec * 1000;
  const rem = turns.endAt ? Math.max(0, turns.endAt - now) : turns.pausedMs;
  const idx = turns.index % list.length;
  const cur = list[idx]!;
  const nxt = list[(idx + 1) % list.length]!;
  const [table, setTable] = useState(false);
  useStayAwake(!!turns.endAt);
  const buzzed = useRef<number | null>(null);
  useEffect(() => { if (turns.endAt && rem === 0 && buzzed.current !== turns.endAt) { buzzed.current = turns.endAt; fx.alarm(); } }, [rem, turns.endAt]);
  const next = () => update(d => ({ turns: { ...d.turns, index: (d.turns.index + 1) % list.length, endAt: Date.now() + d.turns.perTurnSec * 1000, pausedMs: d.turns.perTurnSec * 1000 } }));
  const toggle = () => update(d => ({ turns: d.turns.endAt
    ? { ...d.turns, endAt: null, pausedMs: Math.max(0, d.turns.endAt - Date.now()) }
    : { ...d.turns, endAt: Date.now() + (d.turns.pausedMs > 0 ? d.turns.pausedMs : d.turns.perTurnSec * 1000) } }));
  const face = (
    <Pressable onPress={() => { fx.heavy(); next(); }} style={{ alignItems: 'center', gap: 8 }}>
      <CountdownRing remainingMs={rem} totalMs={total} size={table ? 170 : 240} color={cur.color}>
        <Avatar player={cur} size={table ? 50 : 70} />
        <Txt v="title" style={{ fontVariant: ['tabular-nums'] }}>{countdown(rem)}</Txt>
      </CountdownRing>
      <Txt v="h2">{t.turns.turnOf(cur.name)}</Txt>
      <Txt v="small" color={C.muted}>{t.turns.upNext}: {nxt.name}</Txt>
    </Pressable>
  );
  return (
    <>
      <GlassCard style={{ gap: 12 }}>
        <Stepper label={t.turns.perTurn} value={turns.perTurnSec} min={5} max={600}
          onChange={v => { const s = v > turns.perTurnSec ? turns.perTurnSec + 5 : turns.perTurnSec - 5; const c = Math.max(5, Math.min(600, s)); update(d => ({ turns: { ...d.turns, perTurnSec: c, pausedMs: d.turns.endAt ? d.turns.pausedMs : c * 1000 } })); }} />
        <SeatsControl />
      </GlassCard>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <IconButton icon="columns" label={t.common.tableMode} active={table} onPress={() => setTable(!table)} />
      </View>
      {table ? <View style={{ height: 620 }}><TableSplit>{face}</TableSplit></View> : face}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} variant="ghost" icon={turns.endAt ? 'pause' : 'play'} label={turns.endAt ? t.common.pause : t.common.start} onPress={toggle} />
        <Button style={{ flex: 1.3 }} icon="skip-forward" label={t.turns.next} onPress={next} testID="turn-next" />
      </View>
    </>
  );
}

/* ======================= FINGER PICKER ======================= */
type Touch = { id: string; x: number; y: number };
const FCOLORS = [C.pink, C.cyan, C.amber, C.green, C.violet, '#FB923C', '#F472B6', '#A78BFA', '#55E3E8', '#FBBF24'];
export function FingerTool() {
  const { t } = useParty();
  const [touches, setTouches] = useState<Touch[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const colorOf = useRef<Record<string, string>>({});
  const countRef = useRef(0);
  const chosenRef = useRef<string | null>(null);

  const sync = (e: GestureResponderEvent) => {
    const list: Touch[] = (e.nativeEvent.touches ?? []).map(tc => ({ id: String(tc.identifier), x: tc.locationX, y: tc.locationY }));
    setTouches(list);
    list.forEach((tc, i) => { if (!colorOf.current[tc.id]) colorOf.current[tc.id] = FCOLORS[(Object.keys(colorOf.current).length + i) % FCOLORS.length]!; });
    if (list.length === 0) {
      chosenRef.current = null; setChosen(null); colorOf.current = {};
    }
    if (chosenRef.current) return;
    if (list.length !== countRef.current) {
      countRef.current = list.length;
      if (timer.current) clearTimeout(timer.current);
      if (list.length >= 2) {
        fx.select();
        timer.current = setTimeout(() => {
          const ids = list.map(l => l.id);
          const pick = ids[Math.floor(rng() * ids.length)]!;
          chosenRef.current = pick; setChosen(pick); fx.success(); fx.heavy();
        }, 2400);
      }
    }
  };
  const stopAll = () => { if (timer.current) clearTimeout(timer.current); countRef.current = 0; setTouches([]); chosenRef.current = null; setChosen(null); colorOf.current = {}; };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <>
      {Platform.OS === 'web' && <GlassCard accent={C.amber} style={{ paddingLeft: 22 }}><Txt v="small" color={C.amber}>{t.finger.desktop}</Txt></GlassCard>}
      <View
        style={styles.pad}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={sync}
        onResponderStart={sync}
        onResponderMove={sync}
        onResponderEnd={sync}
        onResponderRelease={stopAll}
        onResponderTerminate={stopAll}
      >
        <View pointerEvents="none" style={{ alignItems: 'center', gap: 8, padding: 20 }}>
          <Txt v="h2" center color={chosen ? C.amber : C.text}>
            {chosen ? t.finger.chosen : touches.length >= 2 ? t.finger.holding(touches.length) : touches.length === 1 ? t.finger.needTwo : t.finger.prompt}
          </Txt>
          {chosen ? <Txt v="small" color={C.muted} center>{t.finger.again}</Txt> : null}
        </View>
        {touches.map(tc => {
          const lose = chosen && chosen !== tc.id;
          const col = colorOf.current[tc.id] ?? C.pink;
          return <FingerDot key={tc.id} x={tc.x} y={tc.y} color={col} win={chosen === tc.id} lose={!!lose} />;
        })}
      </View>
    </>
  );
}
function FingerDot({ x, y, color, win, lose }: { x: number; y: number; color: string; win: boolean; lose: boolean }) {
  const s = useSharedValue(0.3);
  useEffect(() => { s.value = withSpring(win ? 1.6 : lose ? 0.4 : 1, { damping: 9 }); }, [win, lose, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: lose ? 0.3 : 1 }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 50, top: y - 50, width: 100, height: 100, borderRadius: 50, borderWidth: 6, borderColor: color, backgroundColor: color + '44', alignItems: 'center', justifyContent: 'center' }, a]}>
      {win ? <Feather name="star" size={34} color={C.text} /> : null}
    </Animated.View>
  );
}

/* ======================= TEAMS ======================= */
export function TeamsTool() {
  const { t } = useParty();
  const { list } = useSeats();
  const [count, setCount] = useGameDraft('tools.teams.count',2);
  const [teams, setTeams] = useGameDraft<(typeof list)[]>('tools:teams',[]);
  const split = () => {
    if (list.length < 2) { fx.warn(); return; }
    const sh = shuffled(list, seededRng(Date.now()));
    const n = Math.min(count, list.length);
    const out: (typeof list)[] = Array.from({ length: n }, () => []);
    sh.forEach((p, i) => out[i % n]!.push(p));
    setTeams(out); fx.success();
  };
  const tc = [C.pink, C.cyan, C.amber, C.green, C.violet, '#FB923C'];
  return (
    <>
      <GlassCard style={{ gap: 12 }}>
        <Stepper label={t.teams.count} value={count} min={2} max={6} onChange={setCount} />
        <SeatsControl />
      </GlassCard>
      <Button icon="shuffle" label={teams.length ? t.teams.reshuffle : t.teams.split} onPress={split} testID="teams-split" />
      {teams.map((team, i) => (
        <Animated.View key={`${i}-${team.map(p => p.id).join()}`} entering={FadeInDown.delay(i * 80).springify()}>
          <GlassCard accent={tc[i]} style={{ gap: 10, paddingLeft: 22 }}>
            <Txt v="h3" color={tc[i]}>{t.teams.team(i + 1)} · {team.length}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {team.map(p => (
                <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Avatar player={p as Player} size={30} />
                  <Txt>{p.name}</Txt>
                </View>
              ))}
            </View>
          </GlassCard>
        </Animated.View>
      ))}
    </>
  );
}

/* ======================= DICE ======================= */
export function DiceTool() {
  const { t } = useParty();
  const [count, setCount] = useGameDraft('tools.dice.count',2);
  const [sides, setSides] = useGameDraft('tools.dice.sides',6);
  const [vals, setVals] = useGameDraft<number[]>('tools:dice',[]);
  const [rollKey, setRollKey] = useState(0);
  const roll = () => {
    const r = seededRng(Date.now());
    setVals(Array.from({ length: count }, () => 1 + Math.floor(r() * sides)));
    setRollKey(k => k + 1); fx.heavy();
  };
  return (
    <>
      <GlassCard style={{ gap: 12 }}>
        <Stepper label={t.dice.count} value={count} min={1} max={8} onChange={setCount} />
        <Txt v="label" color={C.muted}>{t.dice.sides}</Txt>
        <Segment<number> options={[4, 6, 8, 10, 12, 20].map(s => ({ value: s, label: `d${s}` }))} value={sides} onChange={setSides} accent={C.amber} />
      </GlassCard>
      <Pressable onPress={roll} style={styles.diceArea}>
        {vals.length === 0 ? <Txt color={C.muted}>{t.dice.tapRoll}</Txt> : vals.map((v, i) => <Die key={`${rollKey}-${i}`} v={v} i={i} />)}
      </Pressable>
      {vals.length > 1 && <Txt v="h2" center>{t.dice.total}: <Txt v="h2" color={C.amber}>{vals.reduce((a, b) => a + b, 0)}</Txt></Txt>}
      <Button icon="refresh-cw" label={t.dice.roll} onPress={roll} testID="dice-roll" />
    </>
  );
}
function Die({ v, i }: { v: number; i: number }) {
  const r = useSharedValue(-200);
  useEffect(() => { r.value = withSpring(0, { damping: 9, stiffness: 120 }); }, [r]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }, { scale: 1 + Math.abs(r.value) / 400 }] }));
  return (
    <Animated.View entering={ZoomIn.delay(i * 50)} style={[styles.die, a]}>
      <Txt v="title" color={C.ink}>{v}</Txt>
    </Animated.View>
  );
}

/* ======================= COIN ======================= */
export function CoinTool() {
  const { t } = useParty();
  const [side, setSide] = useGameDraft<'heads' | 'tails' | null>('tools:coin',null);
  const [shown, setShown] = useState<'heads'|'tails'|null>(side);
  const rot = useSharedValue(0);
  const flip = () => {
    const res = rng() < 0.5 ? 'heads' : 'tails';
    setSide(res); setShown(null); fx.heavy();
    rot.value = 0;
    rot.value = withSequence(withTiming(1800 + (res === 'tails' ? 180 : 0), { duration: 1300, easing: Easing.out(Easing.cubic) }, () => { runOnJS(setShown)(res); runOnJS(fx.success)(); }));
  };
  const a = useAnimatedStyle(() => ({ transform: [{ perspective: 800 }, { rotateX: `${rot.value}deg` }] }));
  return (
    <>
      <View style={{ alignItems: 'center', paddingVertical: 30 }}>
        <Animated.View style={[styles.coin, a]}>
          <Feather name={side === 'tails' && shown ? 'moon' : 'sun'} size={64} color={C.ink} />
        </Animated.View>
      </View>
      <Txt v="hero" center color={C.amber}>{shown ? (shown === 'heads' ? t.coin.heads : t.coin.tails) : ' '}</Txt>
      <Button icon="disc" label={t.coin.flip} onPress={flip} testID="coin-flip" />
    </>
  );
}

/* ======================= WHEEL ======================= */
export function WheelTool() {
  const { t, players } = useParty();
  const { wheelEntries, wheelUseCrew, update } = useTools();
  const [entry, setEntry] = useGameDraft('tools.wheel.entry','');
  const [result, setResult] = useGameDraft<string|null>('tools:wheel',null);
  const [spinning, setSpinning] = useState(false);
  const rot = useSharedValue(0);
  const entries = wheelUseCrew ? players.map(p => p.name) : wheelEntries;
  const colors = wheelUseCrew ? players.map(p => p.color) : entries.map((_, i) => [C.violet, C.pink, C.amber, C.cyan, C.green, '#FB923C'][i % 6]!);
  const size = 300; const r = size / 2;
  const seg = entries.length ? 360 / entries.length : 360;
  const pt = (deg: number, rad: number) => { const a = (deg * Math.PI) / 180; return [r + rad * Math.sin(a), r - rad * Math.cos(a)] as const; };
  const finish = (final: number) => {
    const under = ((360 - (final % 360)) % 360);
    setResult(entries[Math.floor(under / seg)] ?? null); setSpinning(false); fx.success();
  };
  const spin = () => {
    if (entries.length < 2 || spinning) { fx.warn(); return; }
    setResult(null); setSpinning(true); fx.heavy();
    const final = rot.value + 1440 + rng() * 360;
    rot.value = withTiming(final, { duration: 3600, easing: Easing.out(Easing.cubic) }, () => runOnJS(finish)(final));
  };
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  return (
    <>
      <Segment<string> options={[{ value: 'crew', label: t.wheel.useCrew }, { value: 'custom', label: t.wheel.custom }]} value={wheelUseCrew ? 'crew' : 'custom'}
        onChange={v => { setResult(null); update(() => ({ wheelUseCrew: v === 'crew' })); }} accent={C.pink} />
      {entries.length < 2 ? <EmptyState icon="aperture" title={t.wheel.needTwo} body={wheelUseCrew ? t.hub.emptyCrewBody : t.wheel.entryPh} /> : (
        <View style={{ alignItems: 'center' }}>
          <View style={styles.pointer}><Feather name="chevron-down" size={40} color={C.text} /></View>
          <Pressable onPress={spin}>
            <Animated.View style={[{ width: size, height: size }, a]}>
              <Svg width={size} height={size}>
                {entries.map((e, i) => {
                  const [x0, y0] = pt(i * seg, r); const [x1, y1] = pt((i + 1) * seg, r);
                  const [tx, ty] = pt(i * seg + seg / 2, r * 0.62);
                  const large = seg > 180 ? 1 : 0;
                  return (
                    <React.Fragment key={i}>
                      <Path d={`M${r},${r} L${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} Z`} fill={colors[i]} stroke={C.bg} strokeWidth={3} />
                      <SvgText x={tx} y={ty} fill={C.ink} fontSize={entries.length > 10 ? 11 : 15} fontFamily={F.display} textAnchor="middle" rotation={i * seg + seg / 2} origin={`${tx}, ${ty}`}>
                        {e.length > 12 ? `${e.slice(0, 11)}…` : e}
                      </SvgText>
                    </React.Fragment>
                  );
                })}
              </Svg>
            </Animated.View>
          </Pressable>
          <View style={styles.hub} />
        </View>
      )}
      {result && <Animated.View entering={ZoomIn.springify()}><Txt v="label" color={C.muted} center>{t.wheel.landed}</Txt><Txt v="hero" center color={C.amber}>{result}</Txt></Animated.View>}
      <Button icon="aperture" label={t.wheel.spin} onPress={spin} disabled={entries.length < 2 || spinning} testID="wheel-spin" />
      {!wheelUseCrew && (
        <GlassCard style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Input style={{ flex: 1 }} value={entry} onChangeText={setEntry} placeholder={t.wheel.entryPh} maxLength={30}
              onSubmitEditing={() => { if (entry.trim()) { update(d => ({ wheelEntries: [...d.wheelEntries, entry.trim()] })); setEntry(''); } }} />
            <IconButton icon="plus" label={t.wheel.addEntry} onPress={() => { if (entry.trim()) { update(d => ({ wheelEntries: [...d.wheelEntries, entry.trim()] })); setEntry(''); } }} />
          </View>
          {wheelEntries.map((e, i) => (
            <View key={`${e}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors[i] }} />
              <Txt style={{ flex: 1 }}>{e}</Txt>
              <Pressable onPress={() => update(d => ({ wheelEntries: d.wheelEntries.filter((_, j) => j !== i) }))} hitSlop={8}><Feather name="x" size={18} color={C.muted} /></Pressable>
            </View>
          ))}
        </GlassCard>
      )}
    </>
  );
}

/* ======================= SCOREKEEPER ======================= */
export function ScoreTool() {
  const { t, players, addRound } = useParty();
  const { score, scoreStep, update } = useTools();
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<'send' | 'clear' | null>(null);
  const [sent, setSent] = useState(false);
  const bump = (id: string, d: number) => { fx.select(); setSent(false); update(s => ({ score: s.score.map(r => (r.id === id ? { ...r, points: r.points + d } : r)) })); };
  const addCrew = () => update(s => ({ score: [...s.score, ...players.filter(p => !s.score.some(r => r.playerId === p.id)).map(p => ({ id: makeId('sr'), name: p.name, points: 0, color: p.color, emoji: p.emoji, playerId: p.id }))] }));
  const addRow = () => { if (!name.trim()) return; update(s => ({ score: [...s.score, { id: makeId('sr'), name: name.trim(), points: 0, color: C.playerColors[s.score.length % 6], emoji: name.trim().slice(0, 1).toUpperCase() }] })); setName(''); };
  const send = async () => {
    const ok = await addRound({ roundId: makeId('score'), game: 'scorekeeper', at: Date.now(),
      entries: score.map(r => ({ id: r.playerId ?? `sk-${r.id}`, name: r.name, emoji: r.emoji ?? '•', color: r.color ?? C.cyan, points: r.points })) });
    if (ok) { setSent(true); fx.success(); }
  };
  return (
    <>
      <GlassCard style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Input style={{ flex: 1 }} value={name} onChangeText={setName} placeholder={t.score.rowPh} maxLength={24} onSubmitEditing={addRow} testID="score-name" />
          <IconButton icon="plus" label={t.score.addRow} onPress={addRow} />
        </View>
        {players.length > 0 && <Button size="sm" variant="soft" icon="users" label={t.score.fromCrew} onPress={addCrew} />}
        <Txt v="label" color={C.muted}>{t.score.amount}</Txt>
        <Segment<number> options={[1, 5, 10, 25, 100].map(v => ({ value: v, label: `±${v}` }))} value={scoreStep} onChange={v => update(() => ({ scoreStep: v }))} accent={C.cyan} />
      </GlassCard>
      {score.length === 0 ? <EmptyState icon="bar-chart-2" title={t.score.empty} body={t.score.emptyBody} /> : (
        <>
          {[...score].sort((a, b) => b.points - a.points).map(r => (
            <Animated.View key={r.id} entering={FadeInDown.springify()} style={styles.scoreRow}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: (r.color ?? C.cyan) + '33', borderWidth: 2, borderColor: r.color ?? C.cyan, alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="small">{r.emoji ?? '•'}</Txt>
              </View>
              <Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{r.name}</Txt>
              <IconButton icon="minus" label="-" size={38} onPress={() => bump(r.id, -scoreStep)} />
              <Txt v="h2" style={{ minWidth: 54, textAlign: 'center', fontVariant: ['tabular-nums'] }} color={r.points < 0 ? C.red : C.text}>{r.points}</Txt>
              <IconButton icon="plus" label="+" size={38} onPress={() => bump(r.id, scoreStep)} />
              <Pressable onPress={() => update(s => ({ score: s.score.filter(x => x.id !== r.id) }))} hitSlop={8}><Feather name="x" size={16} color={C.faint} /></Pressable>
            </Animated.View>
          ))}
          <Button icon={sent ? 'check' : 'send'} label={sent ? t.score.sent : t.score.send} disabled={sent} onPress={() => setConfirm('send')} />
          <Button variant="ghost" icon="trash-2" label={t.score.clear} onPress={() => setConfirm('clear')} />
        </>
      )}
      <ConfirmDialog visible={!!confirm} danger={confirm === 'clear'} title={confirm === 'send' ? t.score.send : t.score.clear}
        body={confirm === 'send' ? t.score.sendConfirm : t.score.clearConfirm} confirmLabel={t.common.confirm}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const c = confirm; setConfirm(null); if (c === 'send') send(); else { update(() => ({ score: [] })); setSent(false); } }} />
    </>
  );
}

/* ======================= BUZZER (locked) ======================= */
export function BuzzerTool() {
  const { t } = useParty();
  return (
    <View style={{ alignItems: 'center', gap: 18, paddingTop: 20 }}>
      <View style={[styles.buzz]}><Feather name="zap" size={54} color={C.amber} /></View>
      <Txt v="title" center color={C.amber}>{t.toolkit.tools.buzzer[0]}</Txt>
      <Txt color={C.muted} center>{t.toolkit.lockedBody.split('.')[0]}.</Txt>
      <Button icon="users" label={t.common.next} onPress={()=>router.push('/room')}/>
    </View>
  );
}

const styles = StyleSheet.create({
  preset: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.glass },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 22, borderWidth: 1, borderColor: C.border, backgroundColor: C.glass },
  pad: { height: 480, borderRadius: 28, borderWidth: 2, borderStyle: 'dashed', borderColor: C.borderStrong, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  diceArea: { minHeight: 180, flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 28, backgroundColor: 'rgba(0,0,0,0.25)', padding: 20, borderWidth: 1, borderColor: C.border },
  die: { width: 70, height: 70, borderRadius: 18, backgroundColor: C.text, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5, borderBottomColor: C.amber },
  coin: { width: 170, height: 170, borderRadius: 85, backgroundColor: '#D4AF37', borderWidth: 8, borderColor: '#F5D77A', alignItems: 'center', justifyContent: 'center' },
  pointer: { zIndex: 2, marginBottom: -18 },
  hub: { position: 'absolute', top: 22 + 150 - 22, width: 44, height: 44, borderRadius: 22, backgroundColor: C.bg, borderWidth: 4, borderColor: C.text },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 20, backgroundColor: C.glass, borderWidth: 1, borderColor: C.border },
  buzz: { width: 160, height: 160, borderRadius: 80, borderWidth: 3, borderStyle: 'dashed', borderColor: C.faint, alignItems: 'center', justifyContent: 'center' },
});
