import React, { useEffect, useRef, useState } from 'react';
import {SessionBoundary,useGameDraft,useGameExitConfirmation} from '@/lib/session';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { imposter, type ImposterAction, type ImposterState, type Player } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { useNow } from '@/lib/tools';
import { useStayAwake } from '@/lib/device';
import { buildRound } from '@/lib/imposterRound';
import { fx } from '@/lib/feedback';
import {
  Avatar, Button, Confetti, ConfirmDialog, CountdownRing, GlassCard, HandoffScreen, IconButton, Input, PlayerChip, RevealCard, Screen, Txt,
} from '@/components/ui';

export default function PlayRoute(){return <SessionBoundary><Play/></SessionBoundary>;}
function Play() {
  const p = useParty();
  const { t, imposterRound: state } = p;
  useGameExitConfirmation(!!state&&state.phase!=='results');
  const [quit, setQuit] = useState(false);
  useStayAwake(!!state && state.phase !== 'results');

  useEffect(() => { if (p.loaded && !state) router.replace('/imposter/setup'); }, [p.loaded, state]);
  if (!state) return <Screen world="imposter"><View /></Screen>;

  const dispatch = async (action: ImposterAction) => {
    let next: ImposterState;
    try { next = imposter.reduce(state, action, { actor: 'host', now: Date.now() }); }
    catch { fx.warn(); p.reportError(t.errors.actionFailed); return; }
    await p.setImposterRound(next);
  };
  const view = imposter.viewFor(state, 'table'); // public view only
  const byId = (id: string | null | undefined) => view.players.find(x => x.id === id);
  const current = byId(view.currentPlayerId);

  return (
    <Screen world="imposter">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={styles.badge}><Feather name="eye-off" size={16} color={C.imposterInk} /></View>
        <View style={{ flex: 1 }}>
          <Txt v="label" color={C.neonCyan}>{t.imposter.name} · {t.imposter.categoryLabel}</Txt>
          <Txt v="h3" numberOfLines={1}>{view.category}</Txt>
        </View>
        {view.phase !== 'results' && <IconButton icon="x" label={t.imposter.quit} onPress={() => setQuit(true)} />}
      </View>
      <PhaseBar phase={view.phase} />

      {view.phase === 'handoff' && current && <RevealStep key={current.id} state={state} player={current} onDone={() => dispatch({ type: 'acknowledge', playerId: current.id })} />}

      {view.phase === 'clues' && current && (
        <Animated.View key={current.id} entering={FadeInDown.springify()} style={{ gap: 18 }}>
          <HandoffScreen player={current} title={t.imposter.clueSay(current.name)} subtitle={t.imposter.clueSub} />
          <GlassCard style={{ gap: 10 }}>
            <Txt v="label" color={C.muted}>{t.imposter.clueOrder}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {view.players.map((pl, i) => <PlayerChip key={pl.id} player={pl} selected={pl.id === current.id} dim={i < view.players.findIndex(x => x.id === current.id)} />)}
            </View>
          </GlassCard>
          <Button variant="neon" icon="chevrons-right" label={t.imposter.nextClue} onPress={() => dispatch({ type: 'nextClue' })} testID="next-clue" />
        </Animated.View>
      )}

      {view.phase === 'discussion' && <Discussion deadline={view.deadline} total={state.config.discussionSeconds * 1000} onVote={() => dispatch({ type: 'startVote' })} />}

      {view.phase === 'vote' && current && (
        <VoteStep key={current.id} voter={current} players={view.players} cast={view.votesCast}
          onVote={targetId => dispatch({ type: 'vote', playerId: current.id, targetId })} />
      )}

      {view.phase === 'guess' && current && (
        <GuessStep key={current.id} guesser={current} caught={(view.caughtIds ?? []).map(byId).filter(Boolean) as Player[]}
          onGuess={word => dispatch({ type: 'guess', playerId: current.id, word })} />
      )}

      {view.phase === 'results' && <Results state={state} />}

      <ConfirmDialog visible={quit} danger title={t.imposter.quit} body={t.imposter.quitConfirm} confirmLabel={t.imposter.quit}
        onCancel={() => setQuit(false)}
        onConfirm={async() => { setQuit(false); await p.setImposterRound(null); router.replace('/'); }} />
    </Screen>
  );
}

function PhaseBar({ phase }: { phase: string }) {
  const order = ['handoff', 'clues', 'discussion', 'vote', 'guess', 'results'];
  const idx = order.indexOf(phase);
  return (
    <View style={{ flexDirection: 'row', gap: 5 }}>
      {order.map((ph, i) => <View key={ph} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= idx ? (i === idx ? C.neonMagenta : C.neonCyan) : 'rgba(255,255,255,0.1)' }} />)}
    </View>
  );
}

function RevealStep({ state, player, onDone }: { state: ImposterState; player: Player; onDone: () => void }) {
  const { t } = useParty();
  const [peeked, setPeeked] = useState(false);
  return (
    <Animated.View entering={FadeInDown.springify()}>
      <HandoffScreen player={player} title={t.imposter.passTo(player.name)} subtitle={t.imposter.onlyYou}
        footer={<>
          {!peeked && <Txt v="small" color={C.faint} center>{t.imposter.mustPeek}</Txt>}
          <Button variant="neon" icon="arrow-right" label={t.imposter.seenNext} disabled={!peeked} onPress={onDone} testID="reveal-next" />
        </>}
      >
        <RevealCard holdLabel={t.imposter.hold} releaseLabel={t.imposter.release} onRevealed={() => setPeeked(true)}
          renderSecret={() => {
            // Private view computed ONLY while the card is held.
            const pv = imposter.viewFor(state, player.id);
            if (pv.role === 'imposter') return (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <Feather name="alert-octagon" size={42} color={C.neonMagenta} />
                <Txt v="title" color={C.neonMagenta} center>{t.imposter.youImposter}</Txt>
                <Txt color={C.muted} center>{t.imposter.categoryLabel}: {pv.category}</Txt>
                <Txt color={C.text} center>{pv.hint ? `${t.imposter.hintLabel}: ${pv.hint}` : t.imposter.noHint}</Txt>
                <Txt v="small" color={C.faint} center>{t.imposter.blendIn}</Txt>
              </View>
            );
            return (
              <View style={{ alignItems: 'center', gap: 6 }}>
                <Txt v="label" color={C.neonCyan}>{t.imposter.secretWord}</Txt>
                <Txt v="hero" center style={{ fontSize: 40 }}>{pv.word}</Txt>
                <Txt color={C.muted} center>{t.imposter.categoryLabel}: {pv.category}</Txt>
              </View>
            );
          }} />
      </HandoffScreen>
    </Animated.View>
  );
}

function Discussion({ deadline, total, onVote }: { deadline: number | null; total: number; onVote: () => void }) {
  const { t } = useParty();
  const now = useNow(250, !!deadline && total > 0);
  const remaining = deadline ? Math.max(0, deadline - now) : 0;
  const buzzed = useRef(false);
  useEffect(() => { if (total > 0 && remaining === 0 && !buzzed.current) { buzzed.current = true; fx.alarm(); } }, [remaining, total]);
  const secs = Math.ceil(remaining / 1000);
  return (
    <Animated.View entering={FadeIn} style={{ alignItems: 'center', gap: 18 }}>
      <Txt v="hero" center>{t.imposter.discussionTitle}</Txt>
      <Txt color={C.muted} center>{t.imposter.discussionSub}</Txt>
      {total > 0 ? (
        <CountdownRing remainingMs={remaining} totalMs={total} size={240} color={C.neonCyan}>
          <Txt v="hero" style={{ fontSize: 56, lineHeight: 66 }}>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</Txt>
        </CountdownRing>
      ) : <Feather name="message-square" size={90} color={C.neonMagenta} />}
      <Button style={{ alignSelf: 'stretch' }} variant="neon" icon="check-square" label={remaining === 0 && total > 0 ? t.imposter.timeUpVote : t.imposter.startVote} onPress={onVote} testID="start-vote" />
    </Animated.View>
  );
}

function VoteStep({ voter, players, cast, onVote }: { voter: Player; players: Player[]; cast: number; onVote: (id: string) => void }) {
  const { t } = useParty();
  const [ready, setReady] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);
  if (!ready) return (
    <Animated.View entering={FadeInDown.springify()}>
      <HandoffScreen player={voter} title={t.imposter.votePass(voter.name)} subtitle={t.imposter.voted(cast, players.length)}
        footer={<Button variant="neon" icon="lock" label={t.imposter.imReady(voter.name)} onPress={() => setReady(true)} testID="vote-ready" />} />
    </Animated.View>
  );
  return (
    <Animated.View entering={ZoomIn.springify().damping(15)} style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar player={voter} size={44} />
        <Txt v="title" style={{ flex: 1 }}>{t.imposter.whoIs}</Txt>
      </View>
      <View style={{ gap: 8 }}>
        {players.filter(x => x.id !== voter.id).map(x => (
          <Pressable key={x.id} testID={`vote-${x.id}`} onPress={() => { fx.select(); setPick(x.id); }}
            style={[styles.voteRow, pick === x.id && { borderColor: C.neonMagenta, backgroundColor: 'rgba(255,43,214,0.14)' }]}>
            <Avatar player={x} size={40} />
            <Txt v="h3" style={{ flex: 1 }}>{x.name}</Txt>
            {pick === x.id ? <Feather name="crosshair" size={22} color={C.neonMagenta} /> : null}
          </Pressable>
        ))}
      </View>
      <Button variant="neon" icon="lock" label={t.imposter.lockVote} disabled={!pick || locking}
        onPress={() => { if (pick) { setLocking(true); fx.heavy(); onVote(pick); } }} testID="lock-vote" />
    </Animated.View>
  );
}

function GuessStep({ guesser, caught, onGuess }: { guesser: Player; caught: Player[]; onGuess: (w: string) => void }) {
  const { t } = useParty();
  const [word, setWord] = useGameDraft(`${useParty().imposterRound?.config.roundId}:guess:${guesser.id}`,'');
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.View entering={FadeInDown.springify()} style={{ gap: 16 }}>
        <Txt v="hero" color={C.neonMagenta} center>{t.imposter.guessTitle}</Txt>
        <Txt color={C.muted} center>{t.imposter.guessSub}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {caught.map(c => <PlayerChip key={c.id} player={c} selected={c.id === guesser.id} />)}
        </View>
        <HandoffScreen player={guesser} title={t.imposter.guessPass(guesser.name)}
          footer={<>
            <Input value={word} onChangeText={setWord} placeholder={t.imposter.guessPh} autoCapitalize="none" autoCorrect={false} testID="guess-input" onSubmitEditing={() => word.trim() && onGuess(word)} />
            <Button variant="neon" icon="send" label={t.imposter.submitGuess} disabled={!word.trim()} onPress={() => onGuess(word)} testID="guess-submit" />
          </>} />
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

function Results({ state }: { state: ImposterState }) {
  const p = useParty();
  const { t } = p;
  const view = imposter.viewFor(state, 'table');
  const pts = imposter.result(state) ?? {};
  const impWin = view.winner === 'imposters';
  const roundId = state.config.roundId;

  useEffect(() => {
    fx.success();
    const res = imposter.result(state);
    if (!res) return;
    p.addRound({
      roundId, game: 'imposter', at: Date.now(), winner: state.winner ?? undefined,
      entries: state.players.map(pl => ({ id: pl.id, name: pl.name, emoji: pl.emoji, color: pl.color, points: res[pl.id] ?? 0 })),
      stats: imposter.events(state),
    });
    // counted once per roundId inside addRound
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId]);

  const playAgain = async () => {
    const roster = state.players.map(pl => p.players.find(x => x.id === pl.id) ?? pl);
    try {
      const next = buildRound(p.settings.imposter, roster);
      await p.setImposterRound(next);
    } catch { p.reportError(t.errors.actionFailed); router.replace('/imposter/setup'); }
  };
  const byId = (id: string) => view.players.find(x => x.id === id);

  return (
    <View style={{ gap: 16 }}>
      <Confetti />
      <Animated.View entering={ZoomIn.springify().damping(10)} style={[styles.winner, { backgroundColor: impWin ? C.neonMagenta : C.neonCyan }]}>
        <Feather name={impWin ? 'alert-octagon' : 'award'} size={40} color={C.imposterInk} />
        <Txt v="hero" color={C.imposterInk} center>{impWin ? t.imposter.impostersWin : t.imposter.playersWin}</Txt>
      </Animated.View>
      <GlassCard style={{ alignItems: 'center', gap: 4 }} delay={150}>
        <Txt v="label" color={C.muted}>{t.imposter.wordWas}</Txt>
        <Txt v="hero" center>{view.word}</Txt>
      </GlassCard>
      <GlassCard delay={250} style={{ gap: 10 }}>
        <Txt v="label" color={C.muted}>{t.imposter.impostersWere}</Txt>
        {(view.imposterIds ?? []).map(id => {
          const pl = byId(id);
          if (!pl) return null;
          const caught = view.caughtIds?.includes(id);
          return (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar player={pl} size={44} ring />
              <Txt v="h2" style={{ flex: 1 }}>{pl.name}</Txt>
              <Txt v="small" color={caught ? C.neonCyan : C.neonMagenta} style={{ fontFamily: F.display }}>{caught ? t.imposter.caught : t.imposter.escaped}</Txt>
            </View>
          );
        })}
      </GlassCard>
      <GlassCard delay={350} style={{ gap: 8 }}>
        <Txt v="label" color={C.muted}>{t.imposter.votes}</Txt>
        {Object.entries(view.votes ?? {}).map(([from, to]) => {
          const a = byId(from); const b = byId(to);
          if (!a || !b) return null;
          return (
            <View key={from} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Txt style={{ flex: 1 }} numberOfLines={1}>{a.emoji} {a.name}</Txt>
              <Feather name="arrow-right" size={16} color={C.faint} />
              <Txt style={{ flex: 1, textAlign: 'right' }} numberOfLines={1} color={view.imposterIds?.includes(to) ? C.neonCyan : C.text}>{b.name} {b.emoji}</Txt>
            </View>
          );
        })}
      </GlassCard>
      <GlassCard delay={450} style={{ gap: 10 }}>
        <Txt v="label" color={C.amber}>{t.imposter.pointsAdded}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {view.players.filter(pl => (pts[pl.id] ?? 0) > 0).map(pl => (
            <PlayerChip key={pl.id} player={pl} right={<Txt color={C.amber} style={{ fontFamily: F.display }}>+{pts[pl.id]}</Txt>} />
          ))}
        </View>
      </GlassCard>
      <Button variant="neon" icon="refresh-cw" label={t.imposter.playAgain} onPress={playAgain} testID="play-again" />
      <Button variant="ghost" icon="home" label={t.imposter.backHub} onPress={() => { router.replace('/'); p.setImposterRound(null); }} testID="back-hub" />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.neonCyan, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  voteRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, borderWidth: 2, borderColor: C.border, backgroundColor: C.glass },
  winner: { borderRadius: 30, padding: 24, alignItems: 'center', gap: 6, borderWidth: 3, borderColor: C.imposterInk, transform: [{ rotate: '-1.5deg' }] },
});
