import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {SessionBoundary,useGameExitConfirmation} from '@/lib/session';
import { router, useLocalSearchParams } from 'expo-router';
import { getGame, type PartyState } from '@party-night/engine';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { fx } from '@/lib/feedback';
import { useNow } from '@/lib/tools';
import { useStayAwake } from '@/lib/device';
import { advHref, advUI, isAdvId, worldOf, WORLD } from '@/lib/advancedCopy';
import { AdvResults, AdvScreen, type AdvCtx, type Dispatch } from '@/components/advanced/kit';
import { MafiaPlay } from '@/components/advanced/Mafia';
import { TrackerPlay } from '@/components/advanced/Tracker';
import { MusicPlay } from '@/components/advanced/Music';
import { Button, ConfirmDialog, EmptyState, Header, IconButton, Txt } from '@/components/ui';

export default function AdvancedPlayRoute(){return <SessionBoundary><AdvancedPlay/></SessionBoundary>;}
function AdvancedPlay() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { activeGame, setActiveGame, addRound, settings, reportError } = useParty();
  const u = advUI(settings.appLang);
  const valid = isAdvId(id);
  const game = valid ? getGame(id) : null;
  const state: PartyState | null = activeGame && activeGame.gameId === id ? activeGame : null;
  useGameExitConfirmation(!!state&&state.phase!=='results');
  const stateRef = useRef(state); stateRef.current = state;
  const busy = useRef(false);
  const [quit, setQuit] = useState(false);
  const tv = useMemo(() => (state && game ? game.viewFor(state, 'table') : null), [state, game]);
  useStayAwake(!!state && state.phase !== 'results');
  const timed = !!state && state.deadline !== null && state.phase !== 'results';
  const now = useNow(250, timed);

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

  // Internal deadline only (music stop and Mafia day end are driven here; music never shows it).
  const firedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!state || !timed || state.deadline === null) return;
    if (now >= state.deadline && firedFor.current !== state.deadline) {
      firedFor.current = state.deadline;
      dispatch({ type: 'timeout' }, { silent: true });
    }
  }, [now, state, timed, dispatch]);

  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (!state || !game) return;
    const res = game.result(state);
    if (res === null || recorded.current === state.config.roundId) return;
    recorded.current = state.config.roundId;
    fx.success();
    addRound({ roundId: state.config.roundId, game: id, at: Date.now(), entries: state.players.map(p => ({ ...p, points: res[p.id] ?? 0 })), stats: game.events?.(state) });
  }, [state, game, id, addRound]);

  if (!valid || !state || !tv) {
    return (
      <AdvScreen world={valid ? worldOf(id) : WORLD.disco}>
        <Header title={valid ? u.games[id].name : ''} />
        <EmptyState icon="play-circle" title={u.start} body={valid ? u.games[id].tag : id}
          action={valid ? <Button size="md" icon="sliders" label={u.setup} onPress={() => router.replace(advHref(id, 'setup'))} /> : undefined} />
      </AdvScreen>
    );
  }
  const w = worldOf(id);
  const c: AdvCtx = {
    id, state, tv, u, w, dispatch, now,
    peek: pid => game!.viewFor(state, pid),
    player: pid => state.players.find(p => p.id === pid),
    name: pid => state.players.find(p => p.id === pid)?.name ?? '',
  };
  if (state.phase === 'results') {
    return <AdvResults c={c} extra={p => (id === 'mafia' && tv.votes?.[p.id] ? <Txt v="small" color={w.soft}>{u.roles[tv.votes[p.id]!] ?? tv.votes[p.id]}</Txt> : null)} />;
  }
  const end = async () => { setQuit(false); if (await setActiveGame(null)) router.replace(advHref(id, 'setup')); };
  const kicker = id === 'mafia'
    ? `${state.phase === 'night' ? u.nightTitle : state.phase === 'day' ? u.dayTitle : state.phase === 'vote' ? u.voteTitle : u.setup} · ${tv.round}`
    : id === 'parcel' ? u.roundOf(tv.round, tv.rounds) : id === 'freeze' ? u.alive(state.players.length - tv.out.length) : u.handN(tv.round);
  return (
    <AdvScreen world={w}>
      <Header kicker={kicker} title={u.games[id].name} right={<IconButton icon="x" label={u.quitYes} color={C.text} onPress={() => setQuit(true)} />} />
      {id === 'mafia' ? <MafiaPlay c={c} /> : id === 'poker' || id === 'teenpatti' ? <TrackerPlay c={c} /> : <MusicPlay c={c} />}
      <ConfirmDialog visible={quit} danger title={u.quit} body={u.quitBody} confirmLabel={u.quitYes} onConfirm={end} onCancel={() => setQuit(false)} />
    </AdvScreen>
  );
}
