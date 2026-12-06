import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {SessionBoundary,useGameDraft,useGameExitConfirmation} from '@/lib/session';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, {
  Easing, FadeIn, FadeInDown, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { DeviceMotion } from 'expo-sensors';
import { getGame, type PartyAction, type PartyState, type PartyView, type Player } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { FAMILY_COLOR, GAMES } from '@/lib/i18n';
import { useParty } from '@/lib/store';
import {jasoosBallotText} from '@/lib/jasoosCopy';
import { fx } from '@/lib/feedback';
import { useNow } from '@/lib/tools';
import { setLandscape, useStayAwake } from '@/lib/device';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { gameHref, gameUI, isPartyId, type GameUI, type PartyId } from '@/lib/gameCopy';
import {
  Avatar, Button, ConfirmDialog, Confetti, CountdownRing, EmptyState, GlassCard, HandoffScreen, Header, IconButton,
  Input, PlayerChip, RevealCard, Screen, SectionTitle, Txt, useToast,
} from '@/components/ui';

type Dispatch = (a: PartyAction, opts?: { silent?: boolean }) => Promise<string | null>;
interface Ctx {
  id: PartyId; state: PartyState; tv: PartyView; u: GameUI; dispatch: Dispatch; now: number;
  /** Private projection. Only call inside a held RevealCard render. */
  peek: (pid: string) => PartyView; name: (pid?: string | null) => string; player: (pid?: string | null) => Player | undefined; col: string;
}

export default function GamePlayRoute(){return <SessionBoundary><GamePlay/></SessionBoundary>;}
function GamePlay() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { activeGame, setActiveGame, addRound, settings, reportError } = useParty();
  const u = gameUI(settings.appLang);
  const state = activeGame && activeGame.gameId === id ? activeGame : null;
  useGameExitConfirmation(!!state&&state.phase!=='results');
  const stateRef = useRef(state); stateRef.current = state;
  const busy = useRef(false);
  const [quit, setQuit] = useState(false);
  const game = isPartyId(id) ? getGame(id) : null;
  const tv = useMemo(() => (state && game ? game.viewFor(state, 'table') : null), [state, game]);
  const live = !!state && state.phase !== 'results';
  useStayAwake(live);
  const timed = !!state && state.deadline !== null && (state.phase === 'play' || state.phase === 'questions'||(id==='jasoos'&&state.phase==='vote'));
  const now = useNow(200, timed);

  const dispatch = useCallback<Dispatch>(async (a, opts) => {
    const cur = stateRef.current;
    if (busy.current || !cur || !game) return 'busy';
    busy.current = true;
    try {
      const next = game.reduce(cur, a, { actor: 'host', now: Date.now() });
      stateRef.current = next;
      await setActiveGame(next);
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!opts?.silent) { fx.warn(); reportError(msg); }
      return msg;
    } finally { busy.current = false; }
  }, [game, setActiveGame, reportError]);

  // Host-side auto timeout uses the internal deadline (Dhamaka's view hides it on purpose).
  const firedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!state || !timed || state.deadline === null) return;
    if (now >= state.deadline && firedFor.current !== state.deadline) {
      firedFor.current = state.deadline;
      fx.alarm();
      dispatch({ type: 'timeout' }, { silent: true });
    }
  }, [now, state, timed, dispatch]);

  // Record into tonight's single score exactly once.
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (!state || !game) return;
    const res = game.result(state);
    if (res === null || recorded.current === state.config.roundId) return;
    recorded.current = state.config.roundId;
    fx.success();
    addRound({ roundId: state.config.roundId, game: id, at: Date.now(), entries: state.players.map(p => ({ ...p, points: res[p.id] ?? 0 })), stats: game.events?.(state) });
  }, [state, game, id, addRound]);

  if (!isPartyId(id) || !state || !tv) {
    return (
      <Screen>
        <Header title={isPartyId(id) ? u.games[id].name : ''} />
        <EmptyState icon="play-circle" title={u.startGame} body={isPartyId(id) ? u.games[id].tag : id}
          action={isPartyId(id) ? <Button size="md" label={u.setup} icon="sliders" onPress={() => router.replace(gameHref(id, 'setup'))} /> : undefined} />
      </Screen>
    );
  }
  const info = GAMES.find(g => g.id === id)!;
  const ctx: Ctx = {
    id, state, tv, u, dispatch, now, col: FAMILY_COLOR[info.family],
    peek: pid => game!.viewFor(state, pid),
    player: pid => state.players.find(p => p.id === pid),
    name: pid => state.players.find(p => p.id === pid)?.name ?? '',
  };
  const end = async () => { setQuit(false); if (await setActiveGame(null)) router.replace(gameHref(id, 'setup')); };

  if (state.phase === 'results') return <Results c={ctx} />;
  if (id === 'sarpephone' && state.phase === 'play') return <Forehead c={ctx} />;

  const body = (() => {
    if (state.phase === 'handoff') return <SecretHandoff key={`${tv.round}-${tv.currentPlayerId}`} c={ctx} />;
    if (id === 'jasoos') return <JasoosTable c={ctx} />;
    if (id === 'rmcs') return <RmcsTable c={ctx} />;
    if (id === 'wink') return <WinkTable c={ctx} />;
    if (id === 'tod' || id === 'nhie') return <Social c={ctx} />;
    if (state.phase === 'ready') return <ReadyTurn c={ctx} />;
    if (id === 'dhamaka') return <Dhamaka c={ctx} />;
    return <TimedTurn c={ctx} />;
  })();

  return (
    <Screen world={['jasoos', 'rmcs', 'wink'].includes(id) ? 'imposter' : 'hub'}>
      <Header kicker={u.roundOf(tv.round, tv.rounds)} title={u.games[id].name}
        right={<IconButton icon="x" label={u.quitYes} onPress={() => setQuit(true)} />} />
      {body}
      <ConfirmDialog visible={quit} danger title={u.quit} body={u.quitBody} confirmLabel={u.quitYes} onConfirm={end} onCancel={() => setQuit(false)} />
    </Screen>
  );
}

/* ---------------- Shared bits ---------------- */
function Pick({ c, ids, value, onPick }: { c: Ctx; ids: string[]; value?: string | null; onPick: (id: string) => void }) {
  return (
    <View style={styles.wrap}>
      {ids.map(pid => { const p = c.player(pid)!; return <PlayerChip key={pid} player={p} selected={value === pid} onPress={() => onPick(pid)} />; })}
    </View>
  );
}

function SecretFace({ title, sub, extra }: { title: string; sub?: string; extra?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      {sub ? <Txt v="label" color={C.neonCyan}>{sub}</Txt> : null}
      <Txt v="hero" color={C.text} center>{title}</Txt>
      {extra}
    </View>
  );
}

function TurnClock({ c, size = 150 }: { c: Ctx; size?: number }) {
  const dl = c.tv.deadline;
  const rem = dl ? Math.max(0, dl - c.now) : 0;
  return (
    <View style={{ alignItems: 'center' }}>
      <CountdownRing remainingMs={rem} totalMs={c.state.config.seconds * 1000} size={size} color={c.col}>
        <Txt v="title" style={{ fontVariant: ['tabular-nums'] }}>{rem > 0 ? Math.ceil(rem / 1000) : u0(c)}</Txt>
        <Txt v="small" color={C.muted}>{rem > 0 ? c.u.timeLeft : ''}</Txt>
      </CountdownRing>
    </View>
  );
}
const u0 = (c: Ctx) => c.u.timeUp;

function Scoreline({ c }: { c: Ctx }) {
  return (
    <View style={styles.wrap}>
      {c.state.players.map(p => (
        <View key={p.id} style={[styles.scorePill, c.tv.currentPlayerId === p.id && { borderColor: p.color }]}>
          <Avatar player={p} size={24} />
          <Txt v="small" style={{ fontFamily: F.display }}>{c.tv.scores[p.id] ?? 0}</Txt>
        </View>
      ))}
    </View>
  );
}

/* ---------------- Secret games: private handoff ---------------- */
function SecretHandoff({ c }: { c: Ctx }) {
  const pid = c.tv.currentPlayerId!;
  const p = c.player(pid)!;
  const [seen, setSeen] = useState(false);
  return (
    <HandoffScreen player={p} title={c.u.passTo(p.name)} subtitle={c.u.onlyYou}
      footer={<Button testID="ack" variant="neon" icon="arrow-right" label={seen ? c.u.seenPass : c.u.peekFirst} disabled={!seen}
        onPress={() => c.dispatch({ type: 'acknowledge', playerId: pid })} />}>
      <Txt v="small" color={C.muted} center>{c.tv.revealed.length + 1} / {c.state.players.length}</Txt>
      <RevealCard holdLabel={c.u.hold} releaseLabel={c.u.release} onRevealed={() => setSeen(true)} renderSecret={() => {
        const sec = c.peek(pid).secret;
        const role = sec?.role ? c.u.roles[sec.role] ?? sec.role : '';
        return <SecretFace sub={role} title={sec?.text ?? role} extra={sec?.text && c.id === 'jasoos' ? <Txt color={C.muted}>{c.tv.category}</Txt> : null} />;
      }} />
    </HandoffScreen>
  );
}

function JasoosTable({ c }: { c: Ctx }) {
  const {settings}=useParty();const b=jasoosBallotText(settings.appLang);
  const [mode, setMode] = useState<'table' | 'guessPick' | 'guess' | 'accuse'>('table');
  const [who, setWho] = useGameDraft<string|null>(`${c.state.config.roundId}:jasoos-who:${c.state.round}`,null);
  const [text, setText] = useGameDraft(`${c.state.config.roundId}:jasoos-guess`,'');
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const ids = c.state.players.map(p => p.id);
  useEffect(()=>{setMode('table');setWho(null);setText('');setErr(null);},[c.tv.phase]);
  if (mode === 'guess' && who) {
    const p = c.player(who)!;
    return (
      <KeyboardAwareScrollViewCompat keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }}>
        <HandoffScreen player={p} title={c.u.passTo(p.name)} subtitle={c.u.guessHint}>
          {err ? (
            <GlassCard accent={C.amber}><Txt>{c.u.notSpy}</Txt></GlassCard>
          ) : (
            <>
              <Input testID="guess-input" value={text} onChangeText={setText} placeholder={c.u.guessInput} autoCapitalize="words" returnKeyType="done" />
              <Button variant="neon" icon="lock" label={c.u.submitGuess} disabled={!text.trim()} onPress={async () => {
                const e = await c.dispatch({ type: 'guess', playerId: who, text: text.trim() }, { silent: true });
                if (e) { fx.warn(); setErr(e); setText(''); }
              }} />
            </>
          )}
          <Button variant="ghost" size="md" label={c.u.cancel} onPress={() => { setMode('table'); setWho(null); setErr(null); setText(''); }} />
        </HandoffScreen>
      </KeyboardAwareScrollViewCompat>
    );
  }
  if(c.tv.phase==='vote'&&mode==='table'){
    const voter=c.player(c.tv.currentPlayerId)!;
    return <HandoffScreen key={voter.id} player={voter} title={c.u.passTo(voter.name)} subtitle={b.vote}>
      <TurnClock c={c} size={120}/>
      <GlassCard style={{gap:12}}><Txt v="h3">{b.nominee(c.name(c.tv.nomineeId))}</Txt><Txt>{b.rule}</Txt>
        <Button testID="jasoos-vote-yes" label={b.yes} onPress={()=>c.dispatch({type:'vote',playerId:voter.id,value:1})}/>
        <Button testID="jasoos-vote-no" variant="ghost" label={b.no} onPress={()=>c.dispatch({type:'vote',playerId:voter.id,value:0})}/>
        <Button variant="ghost" label={b.guess} onPress={()=>setMode('guessPick')}/>
      </GlassCard>
    </HandoffScreen>;
  }
  return (
    <>
      <TurnClock c={c} size={190} />
      <GlassCard accent={C.neonCyan} style={{ gap: 4 }}>
        <Txt v="label" color={C.neonCyan}>{c.tv.category}</Txt>
        <Txt>{c.u.ask}</Txt>
        <Txt v="small" color={C.muted}>{b.rule}</Txt>
        {c.tv.log[c.tv.log.length-1]==='accusation_rejected'&&<Txt color={C.amber}>{b.rejected}</Txt>}
      </GlassCard>
      {mode === 'table' && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} variant="ghost" icon="map-pin" label={c.u.guess} onPress={() => setMode('guessPick')} />
          <Button style={{ flex: 1 }} variant="neon" icon="crosshair" label={c.u.accuse} onPress={() => { setWho(null); setMode('accuse'); }} />
        </View>
      )}
      {mode === 'guessPick' && (
        <GlassCard style={{ gap: 12 }}>
          <Txt v="h3">{c.u.guessWho}</Txt>
          <Pick c={c} ids={ids} value={who} onPick={setWho} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} size="md" variant="ghost" label={c.u.cancel} onPress={() => setMode('table')} />
            <Button style={{ flex: 1 }} size="md" variant="neon" label={c.u.nextStep} disabled={!who} onPress={() => setMode('guess')} />
          </View>
        </GlassCard>
      )}
      {mode === 'accuse' && (
        <GlassCard style={{ gap: 12 }}>
          <Txt v="h3">{c.u.accuseWho}</Txt>
          <Pick c={c} ids={ids} value={who} onPick={setWho} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} size="md" variant="ghost" label={c.u.cancel} onPress={() => setMode('table')} />
            <Button style={{ flex: 1 }} size="md" variant="danger" label={c.u.accuse} disabled={!who} onPress={() => setConfirm(true)} />
          </View>
        </GlassCard>
      )}
      <ConfirmDialog visible={confirm} danger title={b.vote} body={`${b.nominee(c.name(who))} ${b.rule}`} confirmLabel={c.u.confirm}
        onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); if (who) c.dispatch({ type: 'accuse', targetId: who }); }} />
    </>
  );
}

function RmcsTable({ c }: { c: Ctx }) {
  const [who, setWho] = useGameDraft<string|null>(`${c.state.config.roundId}:rmcs-who:${c.state.round}`,null);
  const [confirm, setConfirm] = useState(false);
  if (c.state.phase === 'roundResult') {
    const roles = c.tv.votes ?? {};
    const caught = c.tv.log[c.tv.log.length - 1] === 'correct';
    const last = c.tv.round >= c.tv.rounds;
    return (
      <>
        <Animated.View entering={ZoomIn.springify()}>
          <GlassCard accent={caught ? C.green : C.red} style={{ alignItems: 'center', gap: 6 }}>
            <Feather name={caught ? 'check-circle' : 'x-circle'} size={40} color={caught ? C.green : C.red} />
            <Txt v="title" center>{caught ? c.u.caught : c.u.missed}</Txt>
          </GlassCard>
        </Animated.View>
        {c.state.players.map((p, i) => (
          <GlassCard key={p.id} delay={i * 60} style={styles.row}>
            <Avatar player={p} size={40} />
            <View style={{ flex: 1 }}><Txt v="h3">{p.name}</Txt><Txt v="small" color={C.neonCyan}>{c.u.roles[roles[p.id] ?? ''] ?? roles[p.id]}</Txt></View>
            <Txt v="mono">{c.tv.scores[p.id]}</Txt>
          </GlassCard>
        ))}
        <Button icon="arrow-right" label={last ? c.u.seeResults : c.u.nextRound} onPress={() => c.dispatch({ type: 'next' })} />
      </>
    );
  }
  const mantri = c.tv.currentPlayerId!;
  const raja = c.tv.revealed[0];
  const options = c.state.players.map(p => p.id).filter(x => x !== mantri && x !== raja);
  return (
    <>
      <GlassCard accent={C.amber} style={{ alignItems: 'center', gap: 8 }}>
        {raja ? <Avatar player={c.player(raja)!} size={72} ring /> : null}
        <Txt v="h2" center>{c.u.rajaIs(c.name(raja))}</Txt>
      </GlassCard>
      <Txt v="h3" center color={C.neonCyan}>{c.u.mantriPick(c.name(mantri))}</Txt>
      <Pick c={c} ids={options} value={who} onPick={setWho} />
      <Button variant="neon" icon="crosshair" label={c.u.accuse} disabled={!who} onPress={() => setConfirm(true)} />
      <Scoreline c={c} />
      <ConfirmDialog visible={confirm} title={c.u.accuse} body={c.u.accuseBody(c.name(who))} confirmLabel={c.u.confirm}
        onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); if (who) c.dispatch({ type: 'accuse', targetId: who }); setWho(null); }} />
    </>
  );
}

/** Wink: every out/accuse goes through a private handoff so rule errors never reach the shared screen. */
function WinkTable({ c }: { c: Ctx }) {
  const [mode, setMode] = useState<'table' | 'out' | 'accuser' | 'privOut' | 'privAccuse'>('table');
  const [a, setA] = useGameDraft<string|null>(`${c.state.config.roundId}:wink-a:${c.state.round}`,null);
  const [b, setB] = useGameDraft<string|null>(`${c.state.config.roundId}:wink-b:${c.state.round}`,null);
  const [err, setErr] = useState(false);
  const alive = c.state.players.map(p => p.id).filter(x => !c.tv.out.includes(x));
  const reset = () => { setMode('table'); setA(null); setB(null); setErr(false); };
  if ((mode === 'privOut' || mode === 'privAccuse') && a) {
    const p = c.player(a)!;
    const accuse = mode === 'privAccuse';
    return (
      <HandoffScreen player={p} title={c.u.passTo(p.name)} subtitle={c.u.onlyYou}>
        {err ? <GlassCard accent={C.amber}><Txt>{c.u.notAllowed}</Txt></GlassCard> : (
          <>
            {accuse && <Txt v="h3">{c.u.whoTarget}</Txt>}
            {accuse && <Pick c={c} ids={alive.filter(x => x !== a)} value={b} onPick={setB} />}
            <Button variant="danger" icon={accuse ? 'crosshair' : 'eye-off'} label={accuse ? c.u.accuse : c.u.imOutConfirm} disabled={accuse && !b}
              onPress={async () => {
                const e = await c.dispatch(accuse ? { type: 'accuse', playerId: a, targetId: b! } : { type: 'out', playerId: a }, { silent: true });
                if (e) { fx.warn(); setErr(true); } else { fx.heavy(); reset(); }
              }} />
          </>
        )}
        <Button variant="ghost" size="md" label={c.u.cancel} onPress={reset} />
      </HandoffScreen>
    );
  }
  return (
    <>
      <GlassCard accent={C.neonMagenta} style={{ gap: 10 }}>
        <Txt v="label" color={C.neonMagenta}>{c.u.alive(alive.length)}</Txt>
        <View style={styles.wrap}>
          {c.state.players.map(p => <PlayerChip key={p.id} player={p} dim={c.tv.out.includes(p.id)}
            right={c.tv.out.includes(p.id) ? <Txt v="small" color={C.red}>{c.u.outTag}</Txt> : undefined} />)}
        </View>
      </GlassCard>
      {mode === 'table' ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} variant="ghost" icon="eye-off" label={c.u.imOut} onPress={() => setMode('out')} />
          <Button style={{ flex: 1 }} variant="neon" icon="crosshair" label={c.u.accuse} onPress={() => setMode('accuser')} />
        </View>
      ) : (
        <GlassCard style={{ gap: 12 }}>
          <Txt v="h3">{mode === 'out' ? c.u.whoOut : c.u.whoAccuses}</Txt>
          <Pick c={c} ids={alive} value={a} onPick={setA} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} size="md" variant="ghost" label={c.u.cancel} onPress={reset} />
            <Button style={{ flex: 1 }} size="md" variant="neon" label={c.u.nextStep} disabled={!a}
              onPress={() => setMode(mode === 'out' ? 'privOut' : 'privAccuse')} />
          </View>
        </GlassCard>
      )}
    </>
  );
}

/* ---------------- Timed deck games ---------------- */
function teamOf(c: Ctx, pid?: string | null) { return pid ? c.state.config.teams?.[pid] : undefined; }

function ReadyTurn({ c }: { c: Ctx }) {
  const p = c.player(c.tv.currentPlayerId)!;
  const team = teamOf(c, p.id);
  const lives = c.id === 'dhamaka';
  return (
    <>
      <HandoffScreen player={p} title={c.u.turnOf(p.name)} subtitle={c.id === 'sarpephone' ? c.u.forehead : c.u.ready}>
        {team ? <View style={[styles.teamBadge, { backgroundColor: team === 'A' ? C.pink : C.cyan }]}><Txt v="label" color={C.ink}>{c.u.team(team)}</Txt></View> : null}
      </HandoffScreen>
      <Button testID="start-turn" icon="play" label={c.u.startTurn} onPress={() => c.dispatch({ type: 'start' })} />
      {lives ? <Lives c={c} /> : <Scoreline c={c} />}
    </>
  );
}

function TimedTurn({ c }: { c: Ctx }) {
  const p = c.player(c.tv.currentPlayerId)!;
  const up = c.tv.deadline !== null && c.now >= c.tv.deadline;
  const pub = ['emoji', 'antakshari', 'hotseat'].includes(c.id);
  const yes = c.id === 'antakshari' ? c.u.sangIt : c.id === 'hotseat' ? c.u.answered : c.id === 'emoji' ? c.u.theyGotIt : c.u.correct;
  const no = c.id === 'antakshari' ? c.u.stuck : c.u.pass;
  return (
    <>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.row}><Avatar player={p} size={44} ring /><Txt v="h3">{p.name}</Txt></View>
        <TurnClock c={c} size={110} />
      </View>
      {pub ? (
        <Animated.View key={c.tv.prompt} entering={ZoomIn.springify().damping(13)}>
          <GlassCard accent={c.col} style={{ alignItems: 'center', paddingVertical: 34, gap: 8 }}>
            {c.tv.category ? <Txt v="label" color={c.col}>{c.tv.category}</Txt> : null}
            <Txt v="hero" center style={c.id === 'emoji' ? { fontSize: 56, lineHeight: 72 } : undefined}>{c.tv.prompt}</Txt>
          </GlassCard>
        </Animated.View>
      ) : null}
      {c.id === 'emoji' && (
        <RevealCard key={c.state.index} holdLabel={c.u.holdAnswer} releaseLabel={c.u.release} front={C.amber} back={C.pink}
          renderSecret={() => <SecretFace sub={c.u.answer} title={c.peek(p.id).secret?.text ?? ''} />} />
      )}
      {(c.id === 'charades' || c.id === 'matbolna') && (
        <RevealCard key={c.state.index} holdLabel={c.u.actorHold} releaseLabel={c.u.release} front={c.col} back={C.amber}
          renderSecret={() => {
            const s = c.peek(p.id).secret;
            return <SecretFace title={s?.text ?? ''} extra={s?.banned ? (
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Txt v="label" color={C.red}>{c.u.banned}</Txt>
                <View style={[styles.wrap, { justifyContent: 'center' }]}>{s.banned.map(w => <View key={w} style={styles.banned}><Txt v="small">{w}</Txt></View>)}</View>
              </View>) : null} />;
          }} />
      )}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} variant="ghost" icon="skip-forward" label={no} disabled={up} onPress={() => { fx.select(); c.dispatch({ type: 'pass' }); }} />
        <Button style={{ flex: 1.3 }} icon="check" label={yes} disabled={up} onPress={() => { fx.success(); c.dispatch({ type: 'correct' }); }} />
      </View>
      {c.id === 'matbolna' && <Button variant="danger" icon="alert-octagon" label={c.u.buzz} disabled={up} onPress={() => { fx.heavy(); c.dispatch({ type: 'buzz' }); }} />}
      <Scoreline c={c} />
    </>
  );
}

function Lives({ c }: { c: Ctx }) {
  const max = c.state.config.lives ?? 3;
  return (
    <GlassCard style={{ gap: 10 }}>
      {c.state.players.map(p => (
        <View key={p.id} style={[styles.row, { opacity: (c.tv.lives[p.id] ?? 0) > 0 ? 1 : 0.35 }]}>
          <Avatar player={p} size={32} />
          <Txt style={{ flex: 1, fontFamily: F.display }} numberOfLines={1}>{p.name}</Txt>
          {Array.from({ length: max }, (_, i) => <Feather key={i} name="heart" size={16} color={i < (c.tv.lives[p.id] ?? 0) ? C.pink : C.faint} />)}
        </View>
      ))}
    </GlassCard>
  );
}

function Dhamaka({ c }: { c: Ctx }) {
  const p = c.player(c.tv.currentPlayerId)!;
  const pulse = useSharedValue(1);
  const pulseS = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  // Accelerating tick; the real fuse lives only in state and is never shown.
  useEffect(() => {
    const t0 = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      fx.tap();
      pulse.value = withSequence(withTiming(1.12, { duration: 70 }), withSpring(1, { damping: 8 }));
      const next = Math.max(110, 900 * Math.exp(-(Date.now() - t0) / 11000));
      timer = setTimeout(tick, next);
    };
    timer = setTimeout(tick, 600);
    return () => clearTimeout(timer);
  }, [pulse]);
  return (
    <>
      <GlassCard accent={c.col} style={{ alignItems: 'center', gap: 6, paddingVertical: 26 }}>
        {c.tv.category ? <Txt v="label" color={c.col}>{c.tv.category}</Txt> : null}
        <Txt v="title" center>{c.tv.prompt}</Txt>
      </GlassCard>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Animated.View style={[styles.bomb, pulseS]}><Feather name="zap" size={56} color={C.ink} /></Animated.View>
        <Txt v="label" color={C.muted}>{c.u.holding}</Txt>
        <Animated.View key={p.id} entering={ZoomIn.springify()} style={styles.row}><Avatar player={p} size={48} ring /><Txt v="h2">{p.name}</Txt></Animated.View>
        <Txt v="small" color={C.faint} center>{c.u.fuse}</Txt>
      </View>
      <Button testID="pass-bomb" icon="corner-up-right" label={c.u.passBomb} onPress={() => c.dispatch({ type: 'pass' })} />
      <Lives c={c} />
    </>
  );
}

function Forehead({ c }: { c: Ctx }) {
  const [avail, setAvail] = useState<boolean | null>(null);
  const [flash, setFlash] = useState<'correct' | 'pass' | null>(null);
  const armed = useRef(true);
  const last = useRef(0);
  const act = useRef<(t: 'correct' | 'pass') => void>(() => {});
  const up = c.tv.deadline !== null && c.now >= c.tv.deadline;
  act.current = (t) => {
    if (up) return;
    if (t === 'correct') fx.success(); else fx.warn();
    setFlash(t); setTimeout(() => setFlash(null), 500);
    c.dispatch({ type: t });
  };
  useEffect(() => { setLandscape(true); return () => { setLandscape(false); }; }, []);
  useEffect(() => {
    if (Platform.OS === 'web') { setAvail(false); return; }
    let sub: { remove: () => void } | null = null;
    let dead = false;
    DeviceMotion.isAvailableAsync().then(ok => {
      if (dead) return;
      setAvail(ok);
      if (!ok) return;
      DeviceMotion.setUpdateInterval(100);
      sub = DeviceMotion.addListener(d => {
        const g = d.accelerationIncludingGravity;
        if (!g) return;
        const z = Platform.OS === 'ios' ? -g.z : g.z;
        if (Math.abs(z) < 3) { armed.current = true; return; }
        if (!armed.current || Date.now() - last.current < 700) return;
        if (z < -6) { armed.current = false; last.current = Date.now(); act.current('correct'); }
        else if (z > 6) { armed.current = false; last.current = Date.now(); act.current('pass'); }
      });
    }).catch(() => setAvail(false));
    return () => { dead = true; sub?.remove(); };
  }, []);
  const rem = c.tv.deadline ? Math.max(0, c.tv.deadline - c.now) : 0;
  const bg = flash === 'correct' ? C.green : flash === 'pass' ? C.amber : C.violet;
  return (
    <View style={[styles.forehead, { backgroundColor: bg }]}>
      <View style={[styles.row, { justifyContent: 'space-between', width: '100%' }]}>
        <Txt v="h2" color={C.ink} style={{ fontVariant: ['tabular-nums'] }}>{rem > 0 ? Math.ceil(rem / 1000) : c.u.timeUp}</Txt>
        <Txt v="small" color={C.ink}>{avail ? c.u.sensorHint : avail === false ? c.u.sensorOff : ''}</Txt>
      </View>
      <Animated.View key={c.tv.prompt} entering={FadeIn.duration(200)} style={{ flex: 1, justifyContent: 'center' }}>
        <Txt v="hero" color={C.ink} center style={{ fontSize: 64, lineHeight: 76 }}>{c.tv.prompt}</Txt>
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={c.u.upPass} disabled={up} onPress={() => act.current('pass')} style={[styles.fhBtn, { opacity: up ? 0.4 : 1 }]}>
          <Feather name="arrow-up" size={22} color={C.text} /><Txt color={C.text} style={{ fontFamily: F.display }}>{c.u.upPass}</Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={c.u.downCorrect} disabled={up} onPress={() => act.current('correct')} style={[styles.fhBtn, { opacity: up ? 0.4 : 1 }]}>
          <Feather name="arrow-down" size={22} color={C.text} /><Txt color={C.text} style={{ fontFamily: F.display }}>{c.u.downCorrect}</Txt>
        </Pressable>
      </View>
    </View>
  );
}

/* ---------------- Social ---------------- */
function Social({ c }: { c: Ctx }) {
  const p = c.player(c.tv.currentPlayerId)!;
  const [spin, setSpin] = useState(false);
  const rot = useSharedValue(0);
  const rotS = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  const choose = (kind: 'truth' | 'dare') => {
    if (spin) return;
    setSpin(true); fx.heavy();
    rot.value = 0; rot.value = withTiming(1080, { duration: 950, easing: Easing.out(Easing.cubic) });
    setTimeout(async () => { await c.dispatch({ type: 'choose', text: kind }); setSpin(false); fx.success(); }, 950);
  };
  if (c.id === 'tod' && c.state.phase === 'choose') {
    return (
      <>
        <HandoffScreen player={p} title={c.u.turnOf(p.name)} subtitle={spin ? c.u.spinning : c.u.choose} />
        {spin ? (
          <View style={{ alignItems: 'center', paddingVertical: 20 }}>
            <Animated.View style={[styles.spinner, rotS]}><Feather name="refresh-cw" size={48} color={C.ink} /></Animated.View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable testID="tod-truth" onPress={() => choose('truth')} style={({ pressed }) => [styles.todCard, { backgroundColor: C.cyan, transform: [{ scale: pressed ? 0.95 : 1 }, { rotate: '-3deg' }] }]}>
              <Feather name="message-circle" size={34} color={C.ink} /><Txt v="title" color={C.ink}>{c.u.truth}</Txt>
            </Pressable>
            <Pressable testID="tod-dare" onPress={() => choose('dare')} style={({ pressed }) => [styles.todCard, { backgroundColor: C.pink, transform: [{ scale: pressed ? 0.95 : 1 }, { rotate: '3deg' }] }]}>
              <Feather name="zap" size={34} color={C.ink} /><Txt v="title" color={C.ink}>{c.u.dare}</Txt>
            </Pressable>
          </View>
        )}
        <Scoreline c={c} />
      </>
    );
  }
  if (c.id === 'nhie' && c.state.phase === 'choose') {
    return (
      <>
        <EmptyState icon="thumbs-up" title={c.u.games.nhie.name} body={c.u.games.nhie.tag} />
        <Button icon="play" label={c.u.startPrompts} onPress={() => c.dispatch({ type: 'start' })} />
      </>
    );
  }
  const votes = c.tv.votes ?? {};
  return (
    <>
      {c.id === 'tod' && <View style={styles.row}><Avatar player={p} size={44} ring /><Txt v="h3">{c.u.turnOf(p.name)}</Txt></View>}
      <Animated.View key={c.tv.prompt} entering={FadeInDown.springify().damping(14)}>
        <GlassCard accent={c.col} style={{ paddingVertical: 30, gap: 8 }}>
          <Txt v="h2">{c.tv.prompt}</Txt>
        </GlassCard>
      </Animated.View>
      {c.id === 'nhie' ? (
        <>
          <SectionTitle right={<Txt v="small" color={C.muted}>{Object.keys(votes).length}/{c.state.players.length}</Txt>}>{c.u.iHave}</SectionTitle>
          <View style={styles.wrap}>
            {c.state.players.map(pl => {
              const has = !!votes[pl.id];
              return <PlayerChip key={pl.id} player={pl} selected={has} right={has ? <Feather name="check" size={16} color={pl.color} /> : undefined}
                onPress={has ? undefined : () => { fx.heavy(); c.dispatch({ type: 'have', playerId: pl.id }); }} />;
            })}
          </View>
          <Txt v="small" color={C.muted}>{c.u.whoHave}: {Object.keys(votes).length ? Object.keys(votes).map(x => c.name(x)).join(', ') : c.u.nobody}</Txt>
          <Button icon="arrow-right" label={c.u.nextPrompt} onPress={() => c.dispatch({ type: 'done' })} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} variant="ghost" icon="skip-forward" label={c.u.skipPrompt} onPress={() => c.dispatch({ type: 'skip' })} />
          <Button style={{ flex: 1.3 }} icon="check" label={c.u.done} onPress={() => { fx.success(); c.dispatch({ type: 'done' }); }} />
        </View>
      )}
      {c.id === 'tod' && <Scoreline c={c} />}
    </>
  );
}

/* ---------------- Results ---------------- */
function Results({ c }: { c: Ctx }) {
  const { setActiveGame } = useParty();
  const winners = (c.tv.winner ?? '').split(',').filter(Boolean);
  const ranked = [...c.state.players].sort((a, b) => (c.tv.scores[b.id] ?? 0) - (c.tv.scores[a.id] ?? 0));
  const roles = c.tv.votes && ['jasoos', 'rmcs', 'wink'].includes(c.id) ? c.tv.votes : null;
  const bob = useSharedValue(0);
  useEffect(() => { bob.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true); }, [bob]);
  const bobS = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * bob.value }] }));
  const leave = async (to: 'again' | 'hub') => {
    if (!(await setActiveGame(null))) return;
    if (to === 'again') router.replace(gameHref(c.id, 'setup')); else router.replace('/');
  };
  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Header back={false} kicker={c.u.results} title={c.u.games[c.id].name} />
        <Animated.View entering={ZoomIn.springify().damping(12)} style={{ alignItems: 'center', gap: 10 }}>
          <Animated.View style={[{ flexDirection: 'row', gap: -10 }, bobS]}>
            {winners.slice(0, 4).map(w => c.player(w) ? <Avatar key={w} player={c.player(w)!} size={84} ring /> : null)}
          </Animated.View>
          <Txt v="label" color={C.amber}>{c.u.winners}</Txt>
          <Txt v="title" center>{winners.map(w => c.name(w)).join(' · ') || '—'}</Txt>
          {c.tv.prompt ? <Txt color={C.muted} center>{c.id === 'jasoos' ? c.u.place : c.u.answerWas}: <Txt color={C.text}>{c.tv.prompt}</Txt></Txt> : null}
        </Animated.View>
        <SectionTitle right={<Txt v="small" color={C.green}>{c.u.addedTonight}</Txt>}>{c.u.results}</SectionTitle>
        {ranked.map((p, i) => (
          <GlassCard key={p.id} delay={i * 50} accent={winners.includes(p.id) ? C.amber : undefined} style={styles.row}>
            <Txt v="mono" color={C.muted}>{i + 1}</Txt>
            <Avatar player={p} size={40} />
            <View style={{ flex: 1 }}>
              <Txt v="h3" numberOfLines={1}>{p.name}</Txt>
              {roles?.[p.id] ? <Txt v="small" color={C.neonCyan}>{c.u.roles[roles[p.id]!] ?? roles[p.id]}</Txt> : null}
            </View>
            <Txt v="mono" color={C.amber}>{c.tv.scores[p.id] ?? 0} <Txt v="small" color={C.muted}>{c.u.pts}</Txt></Txt>
          </GlassCard>
        ))}
        <Button testID="play-again" icon="rotate-ccw" label={c.u.playAgain} onPress={() => leave('again')} />
        <Button variant="ghost" icon="home" label={c.u.backHub} onPress={() => leave('hub')} />
      </Screen>
      <Confetti />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  scorePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: C.glass, borderWidth: 1.5, borderColor: C.border },
  teamBadge: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  banned: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(240,113,137,0.2)', borderWidth: 1, borderColor: C.red },
  bomb: { width: 120, height: 120, borderRadius: 40, backgroundColor: C.amber, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '8deg' }] },
  forehead: { flex: 1, padding: 24, paddingTop: 28, alignItems: 'center', gap: 12 },
  fhBtn: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 999, backgroundColor: 'rgba(8,8,15,0.55)' },
  spinner: { width: 110, height: 110, borderRadius: 34, backgroundColor: C.amber, alignItems: 'center', justifyContent: 'center' },
  todCard: { flex: 1, height: 200, borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 10 },
});
