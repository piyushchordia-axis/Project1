import React, { useState } from 'react';
import {useGameDraft} from '@/lib/session';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { C, F } from '@/constants/theme';
import { fx } from '@/lib/feedback';
import { Avatar, Button, ConfirmDialog, CountdownRing, GlassCard, IconButton, Input, SectionTitle, Txt } from '@/components/ui';
import { PickPlayers, kit, type AdvCtx } from './kit';

export function TrackerPlay({ c }: { c: AdvCtx }) {
  const t = c.tv.tracker!;
  const tp = c.id === 'teenpatti';
  const [sel, setSel] = useGameDraft<string|null>(`${c.state.config.roundId}:tracker-person:${c.state.round}`,null);
  const [amount, setAmount] = useGameDraft(`${c.state.config.roundId}:amount:${c.state.round}`,0);
  const [settling, setSettling] = useState(false);
  const [winners, setWinners] = useGameDraft<string[][]>(`${c.state.config.roundId}:pots:${c.state.round}`,[]);
  const [finish, setFinish] = useState(false);
  const pots = c.tv.pots ?? [];
  const playing = c.state.phase === 'play';
  const levels = c.state.config.blindLevels ?? [];
  const lvl = levels[t.level];
  const inHand = c.state.players.filter(p => !c.tv.out.includes(p.id));
  const minFor = (pid: string) => (tp ? Math.min(t.stacks[pid] ?? 0, t.boot * (t.seen.includes(pid) ? 2 : 1)) : 1);
  const step = tp ? t.boot : lvl?.big ?? 10;

  const choose = (pid: string) => { setSel(s => (s === pid ? null : pid)); setAmount(tp ? minFor(pid) : step); };
  const act = async (a: Parameters<AdvCtx['dispatch']>[0]) => { const e = await c.dispatch(a); if (!e) fx.success(); return e; };
  const openSettle = () => { setWinners(pots.map(p => (p.eligible.length === 1 ? [...p.eligible] : []))); setSettling(true); };
  const settle = async () => { if (!(await act({ type: 'settle', text: JSON.stringify(winners) }))) { setSettling(false); setSel(null); } };

  return (
    <>
      <GlassCard accent={c.w.accent} style={[kit.row, { justifyContent: 'space-between' }]}>
        <View style={{ gap: 2 }}>
          <Txt v="label" color={c.w.accent}>{c.u.handN(c.tv.round)}</Txt>
          <Txt v="small" color={C.muted}>{tp ? `${c.u.boot} ${t.boot}` : lvl ? c.u.blindAt(lvl.small, lvl.big) : c.u.pointsOnly}</Txt>
        </View>
        {!tp && lvl && playing && c.tv.deadline ? (
          <CountdownRing remainingMs={Math.max(0, c.tv.deadline - c.now)} totalMs={lvl.seconds * 1000} size={64} stroke={6} color={c.w.accent}>
            <Txt v="small">{Math.ceil(Math.max(0, c.tv.deadline - c.now) / 1000)}</Txt>
          </CountdownRing>
        ) : !tp && lvl ? <Txt v="small" color={c.w.soft}>{c.u.levelN(t.level + 1)}</Txt> : null}
      </GlassCard>

      {playing && pots.length > 0 && (
        <View style={kit.wrap}>
          {pots.map((p, i) => (
            <View key={i} style={[styles.pot, { borderColor: c.w.accent }]}>
              <Txt v="label" color={c.w.accent}>{c.u.pot(i)}</Txt>
              <Txt v="h2" style={{ fontVariant: ['tabular-nums'] }}>{p.amount}</Txt>
              <Txt v="small" color={C.muted}>{p.eligible.length} {c.u.eligible}</Txt>
            </View>
          ))}
        </View>
      )}

      {c.state.players.map(p => {
        const folded = c.tv.out.includes(p.id);
        const open = sel === p.id && playing && !folded;
        return (
          <Animated.View key={p.id} layout={LinearTransition.springify()}>
            <Pressable onPress={() => { if (playing && !folded) { fx.select(); choose(p.id); } }} style={[styles.seat, { borderColor: open ? c.w.accent : C.border, opacity: folded ? 0.45 : 1 }]}>
              <View style={kit.row}>
                <Avatar player={p} size={42} />
                <View style={{ flex: 1 }}>
                  <Txt v="h3" numberOfLines={1}>{p.name}</Txt>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {folded && <Tag text={c.u.folded} color={C.red} />}
                    {t.seen.includes(p.id) && <Tag text={c.u.seenTag} color={c.w.accent} />}
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt v="mono" color={c.w.soft}>{t.stacks[p.id]}</Txt>
                  {(t.committed[p.id] ?? 0) > 0 && <Txt v="small" color={c.w.accent}>{c.u.inPot} {t.committed[p.id]}</Txt>}
                </View>
                {!playing && <IconButton icon="plus-circle" label={c.u.topUp} size={38} onPress={() => act({ type: 'rebuy', playerId: p.id, value: c.state.config.buyIn ?? 1000 })} />}
              </View>
              {open && (
                <Animated.View entering={FadeInDown.springify()} style={{ gap: 10, marginTop: 12 }}>
                  {tp && <Txt v="small" color={C.muted}>{c.u.chaal(minFor(p.id))}</Txt>}
                  <View style={kit.row}>
                    <IconButton icon="minus" label="-" size={40} onPress={() => setAmount(a => Math.max(1, a - step))} />
                    <Input keyboardType="number-pad" value={String(amount)} onChangeText={v => setAmount(Math.max(0, Math.floor(Number(v.replace(/\D/g, '')) || 0)))} style={{ flex: 1, textAlign: 'center' }} accessibilityLabel={c.u.amount} />
                    <IconButton icon="plus" label="+" size={40} onPress={() => setAmount(a => Math.min(t.stacks[p.id] ?? 0, a + step))} />
                  </View>
                  <View style={kit.wrap}>
                    {[minFor(p.id), minFor(p.id) * 2, step * 4, t.stacks[p.id] ?? 0].filter((v, i, arr) => v > 0 && arr.indexOf(v) === i).map(v => (
                      <Pressable key={v} onPress={() => { fx.select(); setAmount(Math.min(v, t.stacks[p.id] ?? 0)); }} style={[styles.quick, amount === v && { backgroundColor: c.w.accent }]}>
                        <Txt v="small" color={amount === v ? C.ink : C.muted} style={{ fontFamily: F.display }}>{v}</Txt>
                      </Pressable>
                    ))}
                  </View>
                  <Button size="md" icon="arrow-down-circle" label={c.u.contribute} disabled={amount <= 0}
                    onPress={async () => { if (!(await act({ type: 'contribute', playerId: p.id, value: amount }))) setSel(null); }} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button style={{ flex: 1 }} size="sm" variant="danger" icon="x" label={c.u.fold} onPress={async () => { if (!(await act({ type: 'fold', playerId: p.id }))) setSel(null); }} />
                    {tp && !t.seen.includes(p.id) && <Button style={{ flex: 1 }} size="sm" variant="ghost" icon="eye" label={c.u.markSeen} onPress={() => act({ type: 'seen', playerId: p.id })} />}
                    {tp && inHand.length === 2 && <Button style={{ flex: 1 }} size="sm" variant="soft" icon="maximize" label={c.u.show} onPress={async () => { if (!(await act({ type: 'show', playerId: p.id }))) { setSel(null); openSettle(); } }} />}
                  </View>
                </Animated.View>
              )}
            </Pressable>
          </Animated.View>
        );
      })}

      {playing && settling && (
        <GlassCard accent={c.w.accent} style={{ gap: 14 }}>
          <Txt v="h3">{c.u.pickWinners}</Txt>
          {pots.map((pot, i) => (
            <View key={i} style={{ gap: 8 }}>
              <SectionTitle right={<Txt v="small" color={c.w.soft}>{pot.amount}{(winners[i]?.length ?? 0) > 1 ? ` · ${c.u.split}` : ''}</Txt>}>{c.u.pot(i)}</SectionTitle>
              <PickPlayers c={c} multi ids={pot.eligible} value={winners[i] ?? []}
                onPick={id => setWinners(w => w.map((ids, j) => (j !== i ? ids : ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])))} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} size="md" variant="ghost" label={c.u.cancel} onPress={() => setSettling(false)} />
            <Button style={{ flex: 1 }} size="md" icon="check" label={c.u.confirmSettle} disabled={winners.some(w => w.length === 0)} onPress={settle} />
          </View>
        </GlassCard>
      )}

      {playing ? (
        !settling && <Button icon="award" label={c.u.settle} disabled={pots.length === 0} onPress={openSettle} />
      ) : (
        <>
          <Button icon="play" label={c.u.startHand} onPress={() => c.dispatch({ type: 'start' })} />
          <Button variant="ghost" icon="flag" label={c.u.endNight} onPress={() => setFinish(true)} />
        </>
      )}
      <Txt v="small" color={C.faint} center><Feather name="info" size={12} color={C.faint} /> {c.u.pointsOnly}</Txt>
      <ConfirmDialog visible={finish} title={c.u.endNight} body={c.u.endBody} confirmLabel={c.u.endYes}
        onCancel={() => setFinish(false)} onConfirm={() => { setFinish(false); c.dispatch({ type: 'finish' }); }} />
    </>
  );
}

function Tag({ text, color }: { text: string; color: string }) {
  return <View style={[styles.tag, { borderColor: color }]}><Txt v="label" color={color} style={{ fontSize: 10 }}>{text}</Txt></View>;
}

const styles = StyleSheet.create({
  seat: { backgroundColor: 'rgba(255,255,255,0.045)', borderRadius: 22, borderWidth: 1.5, padding: 12 },
  pot: { flexGrow: 1, minWidth: 130, padding: 14, borderRadius: 20, borderWidth: 1.5, backgroundColor: 'rgba(229,185,78,0.08)', gap: 2 },
  quick: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.border },
  tag: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
});
