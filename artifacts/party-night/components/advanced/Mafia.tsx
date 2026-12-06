import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import{useGameDraft}from'@/lib/session';
import { voice } from '@/lib/voice';
import { fx } from '@/lib/feedback';
import { Button, CountdownRing, GlassCard, HandoffScreen, PlayerChip, RevealCard, Txt } from '@/components/ui';
import { PickPlayers, kit, type AdvCtx } from './kit';

function RoleFace({ c, pid, extra }: { c: AdvCtx; pid: string; extra?: React.ReactNode }) {
  const sec = c.peek(pid).secret;
  const role = sec?.role ?? 'villager';
  let info: string | null = null;
  if (role === 'mafia' && sec?.text) info = `${c.u.team}: ${sec.text}`;
  if (role === 'detective' && sec?.text) {
    const [who, ans] = sec.text.split(': ');
    info = c.u.check(c.name(who), ans === 'mafia' ? c.u.isMafia : c.u.notMafia);
  }
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <Txt v="label" color={c.w.accent}>{c.name(pid)}</Txt>
      <Txt v="hero" center>{c.u.roles[role] ?? role}</Txt>
      {info ? <Txt color={c.w.soft} center>{info}</Txt> : null}
      {extra}
    </View>
  );
}

function useNarration(c: AdvCtx) {
  const { settings } = useParty();
  const key = `${c.state.phase}-${c.tv.round}`;
  useEffect(() => {
    if (settings.muted) return;
    const last = c.tv.log[c.tv.log.length - 1];
    let line = '';
    if (c.state.phase === 'night') line = (c.tv.round > 1 && last ? (last === 'tie' ? c.u.say.tie : c.u.say.voted(c.name(last))) + ' ' : '') + c.u.say.night;
    else if (c.state.phase === 'day') line = last && last !== 'nobody' ? c.u.say.killed(c.name(last)) : c.u.say.safe;
    else if (c.state.phase === 'vote') line = c.u.say.vote;
    if (line) voice.say(line, settings.appLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, settings.muted]);
  useEffect(() => () => { voice.stop(); }, []);
}

export function MafiaPlay({ c }: { c: AdvCtx }) {
  useNarration(c);
  const [confirmFor, setConfirmFor] = useState<string | null>(null);
  const alive = c.state.players.map(p => p.id).filter(id => !c.tv.out.includes(id));
  if (confirmFor) return <Confirm c={c} pid={confirmFor} onDone={() => setConfirmFor(null)} />;
  if (c.state.phase === 'handoff') return <RoleHandoff key={c.tv.currentPlayerId} c={c} />;
  if (c.state.phase === 'night') {
    const pid = alive[c.tv.votesCast];
    return (
      <>
        <LastEvent c={c} />
        {pid ? <PrivatePick key={`n${c.tv.round}-${pid}`} c={c} pid={pid} night alive={alive} onLocked={() => setConfirmFor(pid)} /> : null}
      </>
    );
  }
  if (c.state.phase === 'day') return <Day c={c} alive={alive} />;
  if (c.state.phase === 'vote') {
    const pid = alive[c.tv.votesCast];
    return pid ? <PrivatePick key={`v${c.tv.round}-${pid}`} c={c} pid={pid} alive={alive} onLocked={() => fx.success()} /> : null;
  }
  return null;
}

function RoleHandoff({ c }: { c: AdvCtx }) {
  const pid = c.tv.currentPlayerId!;
  const p = c.player(pid)!;
  const [seen, setSeen] = useState(false);
  return (
    <HandoffScreen player={p} title={c.u.passTo(p.name)} subtitle={c.u.onlyYou}
      footer={<Button variant="danger" icon="arrow-right" label={seen ? c.u.seen : c.u.peekFirst} disabled={!seen} onPress={() => c.dispatch({ type: 'acknowledge', playerId: pid })} />}>
      <Txt v="small" color={C.muted} center>{c.tv.revealed.length + 1} / {c.state.players.length}</Txt>
      <RevealCard front={c.w.accent} back={c.w.soft} holdLabel={c.u.hold} releaseLabel={c.u.release} onRevealed={() => setSeen(true)} renderSecret={() => <RoleFace c={c} pid={pid} />} />
    </HandoffScreen>
  );
}

function LastEvent({ c }: { c: AdvCtx }) {
  const last = c.tv.log[c.tv.log.length - 1];
  if (c.tv.round <= 1 || !last) return null;
  return (
    <GlassCard accent={c.w.accent} style={kit.row}>
      <Feather name="volume-2" size={18} color={c.w.accent} />
      <Txt style={{ flex: 1 }}>{last === 'tie' ? c.u.say.tie : c.u.say.voted(c.name(last))}</Txt>
    </GlassCard>
  );
}

/** Same screen for every role so nobody can read the table from posture or timing. */
function PrivatePick({ c, pid, alive, night, onLocked }: { c: AdvCtx; pid: string; alive: string[]; night?: boolean; onLocked: () => void }) {
  const p = c.player(pid)!;
  const [seen, setSeen] = useState(!night);
  const [target, setTarget] = useGameDraft<string|null>(`${c.state.config.roundId}:mafia-target:${c.state.round}:${night?'night':'vote'}:${pid}`,null);
  const [err, setErr] = useState(false);
  const lock = async () => {
    if (!target) return;
    const e = await c.dispatch({ type: night ? 'night' : 'vote', playerId: pid, targetId: target }, { silent: true });
    if (e) { fx.warn(); setErr(true); setTarget(null); return; }
    fx.heavy(); onLocked();
  };
  return (
    <HandoffScreen player={p} title={c.u.passTo(p.name)} subtitle={`${night ? c.u.nightTitle : c.u.voteTitle} · ${c.u.castCount(c.tv.votesCast, alive.length)}`}>
      {night && <RevealCard front={c.w.accent} back={c.w.soft} holdLabel={c.u.hold} releaseLabel={c.u.release} onRevealed={() => setSeen(true)} renderSecret={() => <RoleFace c={c} pid={pid} />} />}
      {seen && (
        <Animated.View entering={FadeInDown.springify()} style={{ gap: 12 }}>
          <Txt v="h3">{night ? c.u.nightPick : c.u.votePick}</Txt>
          {err ? <GlassCard accent={C.amber}><Txt v="small">{c.u.notAllowed}</Txt></GlassCard> : null}
          <PickPlayers c={c} ids={alive} value={target ? [target] : []} onPick={id => { setErr(false); setTarget(id); }} />
          <Button variant="danger" icon="lock" label={night ? c.u.lockIn : c.u.castVote} disabled={!target} onPress={lock} />
        </Animated.View>
      )}
    </HandoffScreen>
  );
}

function Confirm({ c, pid, onDone }: { c: AdvCtx; pid: string; onDone: () => void }) {
  const p = c.player(pid)!;
  const [seen, setSeen] = useState(false);
  return (
    <HandoffScreen player={p} title={c.u.locked} subtitle={c.u.onlyYou}
      footer={<Button variant="danger" icon="arrow-right" label={c.u.passOn} disabled={!seen} onPress={onDone} />}>
      <RevealCard front={c.w.accent} back={c.w.soft} holdLabel={c.u.lockedHold} releaseLabel={c.u.release} onRevealed={() => setSeen(true)}
        renderSecret={() => <RoleFace c={c} pid={pid} extra={<Feather name="check-circle" size={28} color={C.green} />} />} />
    </HandoffScreen>
  );
}

function Day({ c, alive }: { c: AdvCtx; alive: string[] }) {
  const last = c.tv.log[c.tv.log.length - 1];
  const rem = c.tv.deadline ? Math.max(0, c.tv.deadline - c.now) : 0;
  return (
    <>
      <Animated.View entering={FadeInDown.springify()}>
        <GlassCard accent={c.w.accent} style={{ alignItems: 'center', gap: 8 }}>
          <Feather name="sun" size={34} color={C.amber} />
          <Txt v="h2" center>{last && last !== 'nobody' ? c.u.say.killed(c.name(last)) : c.u.say.safe}</Txt>
        </GlassCard>
      </Animated.View>
      <View style={{ alignItems: 'center' }}>
        <CountdownRing remainingMs={rem} totalMs={c.state.config.seconds * 1000} size={170} color={c.w.accent}>
          <Txt v="title">{Math.ceil(rem / 1000)}</Txt>
          <Txt v="small" color={C.muted}>{c.u.discuss}</Txt>
        </CountdownRing>
      </View>
      <Txt v="label" color={c.w.soft}>{c.u.alive(alive.length)}</Txt>
      <View style={kit.wrap}>
        {c.state.players.map(p => <PlayerChip key={p.id} player={p} dim={c.tv.out.includes(p.id)} right={c.tv.out.includes(p.id) ? <Txt v="small" color={C.red}>{c.u.outTag}</Txt> : undefined} />)}
      </View>
      <Button variant="danger" icon="check-square" label={c.u.voteNow} onPress={() => c.dispatch({ type: 'startVote' })} />
    </>
  );
}
