import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { getGame, type PartyView, type Player } from '@party-night/engine';
import { InMemoryRoomTransport, RoomHost } from '@party-night/transport';
import { C } from '@/constants/theme';
import { secureRng } from '@/lib/partyApi';
import { Button, GlassCard, Header, Screen, SectionTitle, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

const SEATS: Player[] = ['Asha', 'Rohan', 'Meena', 'Tara', 'Kabir', 'Nisha'].map((n, i) => ({ id: `seat${i + 1}`, name: n, emoji: ['🌸', '📷', '🪷', '📋', '📦', '🪞'][i]!, color: [C.pink, C.cyan, C.amber, C.violet, C.green, C.red][i]! }));
const hex = () => Array.from(Crypto.getRandomBytes(16), b => b.toString(16).padStart(2, '0')).join('');

/** Real engine + real transport classes, entirely in memory. Demo clock lets timers be skipped. */
function build() {
  const creds = Object.fromEntries(SEATS.map(p => [p.id, hex()]));
  const clock = { offset: 0 };
  const host = new RoomHost(getGame('mystery'), { roundId: `tp-${Date.now()}`, items: [], seconds: 60, rounds: 3 }, SEATS, secureRng(), SEATS[0]!.id, creds, () => Date.now() + clock.offset);
  return { host, creds, clock };
}

export default function Transport() {
  const x = useX();
  const [demo, setDemo] = useState(build);
  const [seat, setSeat] = useState<string>('table');
  const [view, setView] = useState<PartyView | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const tRef = useRef<InMemoryRoomTransport | null>(null);
  const push = (s: string) => setLog(l => [s, ...l].slice(0, 30));

  useEffect(() => {
    const token = seat === 'table' ? demo.creds[SEATS[0]!.id]! : demo.creds[seat]!;
    const t = new InMemoryRoomTransport(demo.host, token);
    t.connect({ message: f => { const m = f as { projection: string; data: PartyView }; setView(m.data); }, error: e => push(x('rejected', { e })) });
    if (seat === 'table') t.send({ type: 'projection', table: true });
    tRef.current = t;
    return () => t.disconnect();
  }, [demo, seat]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = (type: string, extra: Record<string, unknown> = {}) => {
    const ok = tRef.current?.send({ type: 'action', action: { type, ...extra } });
    if (ok) push(`${seat} · ${type} · ${x('accepted')}`);
  };
  const ex = view?.expansion as { publicClues?: string[]; character?: { name: string; briefing: string }; reveal?: string } | undefined;
  const others = useMemo(() => SEATS.filter(p => p.id !== seat), [seat]);
  return <Screen>
    <Header kicker={x('bigger')} title={x('transport')} />
    <GlassCard accent={C.faint}><Txt v="small" color={C.muted}>{x('tpNote')}</Txt></GlassCard>
    <SectionTitle>{x('viewAs')}</SectionTitle>
    <View style={styles.wrap}>
      <Seat on={seat === 'table'} label={x('table')} onPress={() => setSeat('table')} />
      {SEATS.map((p, i) => <Seat key={p.id} on={seat === p.id} label={`${p.emoji} ${p.name}${i === 0 ? ` · ${x('host')}` : ''}`} onPress={() => setSeat(p.id)} />)}
    </View>
    {view ? <GlassCard style={{ gap: 8 }} testID="tp-view">
      <Txt v="label" color={C.cyan}>{view.phase} · {x('round')} {view.round}/{view.rounds}</Txt>
      {ex?.character ? <View style={styles.secret}><Txt v="h3">{ex.character.name}</Txt><Txt v="small">{ex.character.briefing}</Txt></View> : <Txt v="small" color={C.faint}>{seat === 'table' ? 'table projection · no private sheet' : ''}</Txt>}
      {(ex?.publicClues ?? []).map((c, i) => <Txt key={i} v="small" color={C.muted}>• {c}</Txt>)}
      {ex?.reveal ? <Txt color={C.amber}>{ex.reveal}</Txt> : null}
      {view.winner ? <Txt color={C.green}>{x('winners')}: {view.winner.split(',').map(id => SEATS.find(s => s.id === id)?.name).join(', ')}</Txt> : null}
    </GlassCard> : null}
    {seat !== 'table' ? <View style={{ gap: 8 }}>
      <Button size="md" variant="soft" icon="play" label={x('actAs')} onPress={() => send('start')} />
      <Button size="md" variant="ghost" icon="fast-forward" label={x('skipTimer')} onPress={() => { demo.clock.offset += 61_000; send('next'); }} />
      {view?.phase === 'accusation' ? <View style={styles.wrap}>{others.map(p => <Seat key={p.id} on={false} label={`${x('voteAs')}: ${p.name}`} onPress={() => send('vote', { targetId: p.id })} />)}</View> : null}
    </View> : null}
    <Button size="sm" variant="ghost" icon="rotate-ccw" label={x('restart')} onPress={() => { setDemo(build()); setLog([]); }} />
    <SectionTitle>{x('log')}</SectionTitle>
    {log.map((l, i) => <Txt key={i} v="mono" color={l.includes('·') ? C.muted : C.red} style={{ fontSize: 12 }}>{l}</Txt>)}
  </Screen>;
}
function Seat({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.seat, on && { borderColor: C.cyan, backgroundColor: C.cyan + '22' }]}><Txt v="small">{label}</Txt></Pressable>;
}
const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  seat: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.glass },
  secret: { padding: 12, borderRadius: 16, backgroundColor: C.violet + '22', gap: 4 },
});
