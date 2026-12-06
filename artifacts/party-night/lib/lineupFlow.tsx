import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { advanceLineup, type LineupItem } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { useLibrary, type LineupRun } from '@/lib/library';
import { useParty } from '@/lib/store';
import { gameHref, isPartyId } from '@/lib/gameCopy';
import { ROOM_ONLY, advHref, isAdvId } from '@/lib/advancedCopy';
import { isM7Id, M7_PASS } from '@/lib/m7Copy';
import { m7Href } from '@/lib/m7Nav';
import { gameLabel } from '@/lib/extras';
import { fx } from '@/lib/feedback';
import { Button, Txt } from '@/components/ui';
import { isRegionalUiLang, trPhrase } from '@party-night/tokens/src/regional';

/* ---------- Copy (en / hi / hinglish) ---------- */
const COPY = {
  saved: ['Round saved to tonight’s scores', 'राउंड आज के स्कोर में जुड़ा', 'Round aaj ke score mein juda'],
  upNext: ['Up next', 'अगला खेल', 'Agla game'],
  playNow: ['Play now', 'अभी खेलें', 'Abhi khelo'],
  stay: ['Stay here', 'यहीं रहें', 'Yahin raho'],
  autoIn: ['Starting in {n}s', '{n} सेकंड में शुरू', '{n}s mein shuru'],
  done: ['Lineup complete', 'लाइनअप पूरा', 'Lineup poora'],
  board: ['See the leaderboard', 'स्कोरबोर्ड देखें', 'Leaderboard dekho'],
  step: ['Game {a} of {b}', 'खेल {a} / {b}', 'Game {a} / {b}'],
  sameRoom: ['Same room, next game is ready for the host', 'वही कमरा, अगला खेल होस्ट के लिए तैयार', 'Wahi room, agla game host ke liye ready'],
} as const;
type Key = keyof typeof COPY;
export function useLineupCopy() {
  const { settings } = useParty();
  const i = settings.appLang === 'hi' ? 1 : settings.appLang === 'hinglish' ? 2 : 0;
  const lang = settings.appLang;
  return (k: Key, vars: Record<string, string | number> = {}) => (isRegionalUiLang(lang) ? trPhrase(lang, COPY[k][0]) : COPY[k][i]).replace(/\{(\w+)\}/g, (_, v) => String(vars[v] ?? ''));
}

/* ---------- Routing ---------- */
const ROOM_KEY = 'pn.lineup.room.v1';
/** Room-mode games (or games with no native pass screen). Mirrors launchGame's special IDs. */
export function isRoomItem(it: Pick<LineupItem, 'gameId' | 'mode'>) {
  const id = it.gameId;
  if (id === 'luckydraw') return false;
  if (it.mode === 'room' || ROOM_ONLY.includes(id) || id === 'mystery' || id === 'santa' || id === 'ulta') return true;
  if (isM7Id(id)) return !M7_PASS.includes(id);
  return !(isPartyId(id) || isAdvId(id) || id === 'imposter');
}
/** Lineup href: pass games open setup directly; room games open the native room screen pre-armed for this game. */
export function lineupHref(it: Pick<LineupItem, 'gameId' | 'mode'>): Href {
  const id = it.gameId;
  if (id === 'luckydraw') return '/party/tool/lucky' as Href;
  if (isRoomItem(it)) return `/room?game=${encodeURIComponent(id)}&lineup=1` as Href;
  if (isM7Id(id)) return m7Href(id, 'setup');
  if (isPartyId(id)) return gameHref(id, 'setup');
  if (isAdvId(id)) return advHref(id, 'setup');
  return '/imposter/setup' as Href;
}
/** Remember the host's room so consecutive room games reuse it (code is public; the seat token stays in the guest's own storage). */
export async function rememberLineupRoom(lineupId: string, code: string) {
  try { await AsyncStorage.setItem(ROOM_KEY, JSON.stringify({ lineupId, code })); } catch { /* best effort */ }
}
export async function lineupRoomCode(lineupId: string): Promise<string | null> {
  try { const raw = await AsyncStorage.getItem(ROOM_KEY); const v = raw ? JSON.parse(raw) : null; return v?.lineupId === lineupId && /^[A-Z0-9]{3,8}$/.test(v.code) ? v.code : null; } catch { return null; }
}
/** Bounded, secret-free lineup message for the guest room. */
export function lineupBridge(run: LineupRun | null) {
  if (!run || run.completed) return null;
  const cur = run.items[run.index];
  if (!cur || !isRoomItem(cur)) return null;
  return { type: 'pn-lineup', gameId: cur.gameId.slice(0, 24), index: run.index, total: run.items.length, key: `${run.id}:${run.index}` };
}

/* ---------- Director: lucky-draw completion + automatic next-game transition ---------- */
const AUTO_SECONDS = 12;
export function LineupDirector() {
  const lib = useLibrary();
  const run = lib.lineup;
  const path = usePathname();
  const tx = useLineupCopy();
  const insets = useSafeAreaInsets();
  const seen = useRef<string | null>(null);
  const [card, setCard] = useState<{ key: string; next: LineupItem | null; at: number; total: number } | null>(null);
  const [left, setLeft] = useState(AUTO_SECONDS);

  // Lucky draw: a real completed draw (history grows after the step started) advances the lineup once.
  const luckyLen = useRef<number | null>(null);
  useEffect(() => {
    const cur = run && !run.completed ? run.items[run.index] : null;
    if (!run || cur?.gameId !== 'luckydraw') { luckyLen.current = null; return; }
    const len = lib.lucky.history.length;
    if (luckyLen.current === null) { luckyLen.current = len; return; }
    if (len > luckyLen.current && lib.lucky.last.length) {
      luckyLen.current = len;
      void lib.setExtras(e => {
        const r = e.lineup; if (!r || r.id !== run.id || r.index !== run.index) return {};
        const next = advanceLineup(r, `lucky-${r.id}-${r.index}`);
        return { lineup: { ...r, ...next, startedAt: [...r.startedAt.slice(0, next.index), Date.now()] } };
      });
    }
  }, [run, lib.lucky.history.length, lib.lucky.last.length, lib]);

  // Watch for the lineup moving forward (a real round just recorded). First sight after launch/restore never auto-navigates.
  useEffect(() => {
    if (!lib.loaded) return;
    const key = run ? `${run.id}:${run.index}:${run.completed ? 1 : 0}` : null;
    const prev = seen.current;
    seen.current = key;
    if (!run || !key || prev === null || prev === key) return;
    if (!prev.startsWith(`${run.id}:`) || run.index === 0) return;
    const next = run.completed ? null : run.items[run.index] ?? null;
    // Inside the room, a following room game continues in the same room (Room screen bridges it).
    if (path === '/room' && next && isRoomItem(next)) { setCard(null); return; }
    fx.success();
    setCard({ key, next, at: run.index, total: run.items.length });
    setLeft(AUTO_SECONDS);
  }, [run, lib.loaded, path]);

  // Countdown, paused when the app is backgrounded.
  useEffect(() => {
    if (!card?.next) return;
    const t = setInterval(() => { if (AppState.currentState === 'active') setLeft(s => s - 1); }, 1000);
    return () => clearInterval(t);
  }, [card]);
  const go = () => {
    const c = card; setCard(null);
    if (!c) return;
    if (!c.next) { router.push('/recap' as Href); return; }
    router.replace(lineupHref(c.next));
  };
  useEffect(() => { if (card?.next && left <= 0) go(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [left]);
  // A stale card (lineup ended/edited elsewhere) disappears.
  useEffect(() => { if (card && (!run || !card.key.startsWith(run.id))) setCard(null); }, [run, card]);

  if (!card) return null;
  return (
    <Animated.View entering={FadeInDown.springify()} exiting={FadeOutDown} style={[styles.sheet, { bottom: insets.bottom + 12 }]} testID="lineup-next-sheet">
      <View style={styles.row}>
        <Feather name="check-circle" size={16} color={C.green} />
        <Txt v="small" color={C.green} style={{ flex: 1 }}>{tx('saved')}</Txt>
        <Pressable onPress={() => setCard(null)} hitSlop={12} testID="lineup-next-stay-x"><Feather name="x" size={18} color={C.muted} /></Pressable>
      </View>
      {card.next ? <>
        <Txt v="label" color={C.amber}>{tx('upNext')} · {tx('step', { a: card.at + 1, b: card.total })}</Txt>
        <Txt v="h2" numberOfLines={1}>{gameLabel(card.next.gameId)}</Txt>
        <View style={styles.track}><View style={[styles.fill, { width: `${(Math.max(0, left) / AUTO_SECONDS) * 100}%` }]} /></View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}><Button testID="lineup-next-play" label={tx('playNow')} icon="play" onPress={go} /></View>
          <Button testID="lineup-next-stay" variant="ghost" label={tx('stay')} onPress={() => setCard(null)} />
        </View>
        <Txt v="small" color={C.faint} style={{ fontFamily: F.body }}>{tx('autoIn', { n: Math.max(0, left) })}</Txt>
      </> : <>
        <Txt v="h2">{tx('done')}</Txt>
        <Button testID="lineup-next-board" label={tx('board')} icon="award" onPress={go} />
      </>}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 12, right: 12, backgroundColor: '#17122B', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(245,158,11,0.45)', padding: 16, gap: 8, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  fill: { height: 4, backgroundColor: C.amber },
});
