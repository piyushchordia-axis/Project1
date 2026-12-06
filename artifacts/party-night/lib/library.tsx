import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPartyLibrary, runPartyFeature } from '@workspace/api-client-react';
import {
  advanceLineup, validateCustomPack, validateGroup,
  type CustomPack, type GullyConfig, type CricketBall, type LineupItem, type LineupProgress, type Occasion, type Player, type RummyState, type SavedGroup,
} from '@party-night/engine';
import { useAuth } from '@/lib/auth';
import { useParty, type RoundRecord } from '@/lib/store';
import { apiError, forgetAnonKey, useFeatureAuth } from '@/lib/partyApi';

/* ---------- Device-only tool state (not account data) ---------- */
export interface JudgementRound { cards: number; trump: string; bids: number[]; tricks: number[]; scores: number[] }
export interface JudgementMatch { roundId: string; players: Player[]; bonus: number; perTrick: number; miss: number; restrict: boolean; rounds: JudgementRound[]; finished: boolean }
export interface RummyMatch { roundId: string; players: Player[]; state: RummyState; recorded: boolean }
export interface GullyMatch { roundId: string; config: GullyConfig; balls: CricketBall[]; teams: [Player[], Player[]]; recorded: boolean }
export interface SantaPass { id: string; players: Player[]; matches: Record<string, string>; hints: Record<string, string>; seen: string[] }
export interface SantaLink { id: string; expiresAt: string; players: { id: string; name: string }[]; shared: string[] }
export interface LuckyState { history: string[]; last: string[] }
export interface LineupRun extends LineupProgress { startedAt: number[]; occasion?: Occasion }
export interface OccasionCtx { occasion: Occasion; starIds: string[]; sides?: Record<string, 'bride' | 'groom'>; at: number; prevAgeGate?: 'family' | 'friends' | 'spicy' }
/** Private pack chosen for the next room game. The token is a capability: it is only injected into the room page, never put in a URL. */
export interface RoomPack { gameId: string; token: string; name: string; lang: string; level: 'family' | 'friends' }
export interface Extras {
  judgement: JudgementMatch | null; rummy: RummyMatch | null; gully: GullyMatch | null; lucky: LuckyState;
  santaPass: SantaPass | null; santaLinks: SantaLink[]; lineup: LineupRun | null; occasion: OccasionCtx | null; roomPack: RoomPack | null;
}
const EXTRAS_KEY = 'pn.extras.v1';
const defaultsExtras: Extras = { judgement: null, rummy: null, gully: null, lucky: { history: [], last: [] }, santaPass: null, santaLinks: [], lineup: null, occasion: null, roomPack: null };

/* ---------- Account-partitioned library ---------- */
interface Lib { groups: SavedGroup[]; packs: CustomPack[]; dirtyGroups: string[]; dirtyPacks: string[]; deletedGroups: string[]; deletedPacks: string[] }
const emptyLib: Lib = { groups: [], packs: [], dirtyGroups: [], dirtyPacks: [], deletedGroups: [], deletedPacks: [] };
const libKey = (owner: string) => `pn.library.v1.${owner}`;
export interface Limits { customPackFreeLimit: number; customPackMaxItems: number; customPackMaxBytes: number; aiMonthlyCap: number; reviewAllowed: boolean }
const defaultLimits: Limits = { customPackFreeLimit: 2, customPackMaxItems: 100, customPackMaxBytes: 60000, aiMonthlyCap: 10, reviewAllowed: false };
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'failed';

interface Ctx extends Extras {
  loaded: boolean; groups: SavedGroup[]; packs: CustomPack[]; limits: Limits; premium: boolean; mode: string | null;
  sync: SyncStatus; syncError: string | null; pending: number;
  refresh(): Promise<void>;
  saveGroup(g: SavedGroup): Promise<void>; deleteGroup(id: string): Promise<void>;
  savePack(p: CustomPack): Promise<void>; deletePack(id: string): Promise<void>;
  setExtras(patch: Partial<Extras> | ((e: Extras) => Partial<Extras>)): Promise<boolean>;
  startLineup(items: LineupItem[], occasion?: Occasion): Promise<boolean>;
  skipLineup(): Promise<boolean>;
  eraseAccountData(): Promise<void>;
  eraseDeviceData(): Promise<void>;
}
const LibraryContext = createContext<Ctx | null>(null);

function num(v: unknown, d: number) { return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d; }

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const party = useParty();
  const options = useFeatureAuth();
  const owner = auth.user?.uid ?? 'device';
  const [lib, setLib] = useState<Lib>(emptyLib);
  const [extras, setExtrasState] = useState<Extras>(defaultsExtras);
  const [loaded, setLoaded] = useState(false);
  const [limits, setLimits] = useState<Limits>(defaultLimits);
  const [premium, setPremium] = useState(false);
  const [mode, setMode] = useState<string | null>(null);
  const [sync, setSync] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const libRef = useRef(lib), exRef = useRef(extras), ownerRef = useRef(owner), limitsRef = useRef(limits), premiumRef = useRef(premium);
  libRef.current = lib; limitsRef.current = limits; premiumRef.current = premium;
  const optionsRef = useRef(options); optionsRef.current = options;

  // Bumped on identity change and erase: any in-flight sync/persist from an older generation is dropped,
  // so a deleted account's queued writes can never resurrect its partition or leak into another one.
  const genRef = useRef(0);
  const extrasWrites=useRef<Promise<unknown>>(Promise.resolve());
  const extrasGeneration=useRef(0);
  const persistLib = useCallback(async (next: Lib, gen = genRef.current) => {
    if (gen !== genRef.current) return;
    libRef.current = next; setLib(next);
    await AsyncStorage.setItem(libKey(ownerRef.current), JSON.stringify({ ...next }));
  }, []);
  const setExtras = useCallback(async (patch: Partial<Extras> | ((e: Extras) => Partial<Extras>)) => {
    const generation=extrasGeneration.current;
    const prior=exRef.current;
    const p = typeof patch === 'function' ? patch(prior) : patch;
    const next = { ...prior, ...p };
    const starts=(['judgement','rummy','gully'] as const).filter(key=>next[key]&&next[key]?.roundId!==prior[key]?.roundId).map(key=>party.beginSession(next[key]!.roundId));
    exRef.current = next; setExtrasState(next);
    const write=extrasWrites.current.catch(()=>undefined).then(async()=>{
      await Promise.all(starts);
      if(generation!==extrasGeneration.current)return;
      await AsyncStorage.setItem(EXTRAS_KEY,JSON.stringify({version:2,state:next}));
    });
    extrasWrites.current=write;
    try { await write; return true; } catch { party.reportError(party.t.errors.saveFailed); return false; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(()=>{
    if(!party.loaded||!loaded)return;
    for(const key of ['judgement','rummy','gully'] as const)if(extras[key])void party.recoverSession(extras[key]!.roundId);
  },[party.loaded,loaded,extras.judgement?.roundId,extras.rummy?.roundId,extras.gully?.roundId]);

  const pushDirty = useCallback(async () => {
    const l = libRef.current;
    if (!l.dirtyGroups.length && !l.dirtyPacks.length && !l.deletedGroups.length && !l.deletedPacks.length) return true;
    const gen = genRef.current;
    const opts = await optionsRef.current();
    const done = { g: [] as string[], p: [] as string[], dg: [] as string[], dp: [] as string[] };
    let failure: unknown = null;
    const live = () => gen === genRef.current;
    for (const id of l.dirtyGroups) { if (!live()) return false; const group = l.groups.find(g => g.id === id); if (!group) { done.g.push(id); continue; } try { await runPartyFeature('saveGroup', { payload: { group } as Record<string, unknown> }, opts); done.g.push(id); } catch (e) { failure = e; } }
    for (const id of l.dirtyPacks) { if (!live()) return false; const pack = l.packs.find(g => g.id === id); if (!pack) { done.p.push(id); continue; } try { await runPartyFeature('savePack', { payload: { pack } as Record<string, unknown> }, opts); done.p.push(id); } catch (e) { failure = e; } }
    for (const id of l.deletedGroups) { if (!live()) return false; try { await runPartyFeature('deleteGroup', { payload: { id } }, opts); done.dg.push(id); } catch (e) { failure = e; } }
    for (const id of l.deletedPacks) { if (!live()) return false; try { await runPartyFeature('deletePack', { payload: { id } }, opts); done.dp.push(id); } catch (e) { failure = e; } }
    if (!live()) return false;
    const cur = libRef.current;
    await persistLib({ ...cur, dirtyGroups: cur.dirtyGroups.filter(x => !done.g.includes(x)), dirtyPacks: cur.dirtyPacks.filter(x => !done.p.includes(x)), deletedGroups: cur.deletedGroups.filter(x => !done.dg.includes(x)), deletedPacks: cur.deletedPacks.filter(x => !done.dp.includes(x)) }).catch(() => undefined);
    if (failure) { setSyncError(apiError(failure, 'Sync failed')); return false; }
    return true;
  }, [persistLib]);

  const refresh = useCallback(async () => {
    setSync('syncing'); setSyncError(null);
    const gen = genRef.current;
    try {
      const remote = await getPartyLibrary(await optionsRef.current());
      if (gen !== genRef.current) return;
      const lim = remote.limits ?? {};
      const nextLimits: Limits = {
        customPackFreeLimit: num(lim.customPackFreeLimit, 2), customPackMaxItems: num(lim.customPackMaxItems, 100),
        customPackMaxBytes: num(lim.customPackMaxBytes, 60000), aiMonthlyCap: num(lim.aiMonthlyCap, 10), reviewAllowed: lim.reviewAllowed === true,
      };
      setLimits(nextLimits); setPremium(!!remote.premium); setMode(remote.mode);
      const cur = libRef.current;
      const groups = new Map(cur.groups.map(g => [g.id, g]));
      for (const raw of remote.groups ?? []) { try { const g = validateGroup(raw); if (!cur.dirtyGroups.includes(g.id) && !cur.deletedGroups.includes(g.id)) groups.set(g.id, g); } catch { /* skip invalid remote */ } }
      const packs = new Map(cur.packs.map(p => [p.id, p]));
      for (const raw of remote.packs ?? []) { try { const p = validateCustomPack(raw, nextLimits.customPackMaxItems, nextLimits.customPackMaxBytes); if (!cur.dirtyPacks.includes(p.id) && !cur.deletedPacks.includes(p.id)) packs.set(p.id, p); } catch { /* skip invalid remote */ } }
      await persistLib({ ...libRef.current, groups: [...groups.values()], packs: [...packs.values()] }, gen);
      const ok = await pushDirty();
      setSync(ok ? 'synced' : 'failed');
    } catch (e) { setSyncError(apiError(e, 'Offline')); setSync('failed'); }
  }, [persistLib, pushDirty]);

  // Load partition whenever the signed-in identity changes.
  useEffect(() => {
    let live = true; ownerRef.current = owner; genRef.current++; libRef.current = emptyLib; setLib(emptyLib); setLoaded(false);
    (async () => {
      let next = emptyLib;
      try { const raw = await AsyncStorage.getItem(libKey(owner)); if (raw) { const v = JSON.parse(raw); next = { ...emptyLib, ...v, groups: (v.groups ?? []).flatMap((g: unknown) => { try { return [validateGroup(g)]; } catch { return []; } }), packs: (v.packs ?? []).flatMap((p: unknown) => { try { return [validateCustomPack(p)]; } catch { return []; } }) }; } } catch { /* corrupt: start empty */ }
      try { const raw = await AsyncStorage.getItem(EXTRAS_KEY); if (raw && live) { const parsed=JSON.parse(raw);const v = { ...defaultsExtras, ...(parsed.version===2?parsed.state:parsed) }; exRef.current = v; setExtrasState(v); } } catch { party.reportError(party.t.errors.loadFailed); }
      if (!live) return;
      libRef.current = next; setLib(next); setLoaded(true);
      refresh().catch(() => undefined);
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);

  // Lineup progress: any newly recorded round of the current game advances it once (dedup by roundId).
  useEffect(() => {
    const run = exRef.current.lineup;
    if (!run || run.completed) return;
    const item = run.items[run.index];
    if (!item) return;
    const since = run.startedAt[run.index] ?? 0;
    const hit = party.rounds.find((r: RoundRecord) => r.game === item.gameId && r.at >= since && !run.roundIds.includes(r.roundId));
    if (!hit) return;
    const next = advanceLineup(run, hit.roundId);
    setExtras({ lineup: { ...run, ...next, startedAt: [...run.startedAt.slice(0, next.index), Date.now()] } });
  }, [party.rounds, extras.lineup, setExtras]);

  const value = useMemo<Ctx>(() => ({
    ...extras, loaded, groups: lib.groups, packs: lib.packs, limits, premium, mode, sync, syncError,
    pending: lib.dirtyGroups.length + lib.dirtyPacks.length + lib.deletedGroups.length + lib.deletedPacks.length,
    refresh, setExtras,
    saveGroup: async (raw) => {
      const g = validateGroup(raw); const cur = libRef.current;
      await persistLib({ ...cur, groups: cur.groups.some(x => x.id === g.id) ? cur.groups.map(x => (x.id === g.id ? g : x)) : [...cur.groups, g], dirtyGroups: [...new Set([...cur.dirtyGroups, g.id])], deletedGroups: cur.deletedGroups.filter(x => x !== g.id) });
      setSync((await pushDirty()) ? 'synced' : 'failed');
    },
    deleteGroup: async (id) => {
      const cur = libRef.current;
      await persistLib({ ...cur, groups: cur.groups.filter(g => g.id !== id), dirtyGroups: cur.dirtyGroups.filter(x => x !== id), deletedGroups: [...new Set([...cur.deletedGroups, id])] });
      setSync((await pushDirty()) ? 'synced' : 'failed');
    },
    savePack: async (raw) => {
      const lim = limitsRef.current; const cur = libRef.current;
      const p = validateCustomPack(raw, lim.customPackMaxItems, lim.customPackMaxBytes);
      const exists = cur.packs.some(x => x.id === p.id);
      if (!exists && !premiumRef.current && cur.packs.length >= lim.customPackFreeLimit) throw new Error('LIMIT');
      const prev = cur.packs.find(x => x.id === p.id);
      const saved = { ...p, version: prev ? prev.version + 1 : p.version };
      await persistLib({ ...cur, packs: exists ? cur.packs.map(x => (x.id === p.id ? saved : x)) : [...cur.packs, saved], dirtyPacks: [...new Set([...cur.dirtyPacks, p.id])], deletedPacks: cur.deletedPacks.filter(x => x !== p.id) });
      setSync((await pushDirty()) ? 'synced' : 'failed');
    },
    deletePack: async (id) => {
      const cur = libRef.current;
      await persistLib({ ...cur, packs: cur.packs.filter(g => g.id !== id), dirtyPacks: cur.dirtyPacks.filter(x => x !== id), deletedPacks: [...new Set([...cur.deletedPacks, id])] });
      setSync((await pushDirty()) ? 'synced' : 'failed');
    },
    startLineup: (items, occasion) => setExtras({ lineup: { id: `lineup-${Date.now().toString(36)}`, items, index: 0, roundIds: [], completed: items.length === 0, startedAt: [Date.now()], ...(occasion ? { occasion } : {}) } }),
    skipLineup: () => setExtras(e => {
      if (!e.lineup || e.lineup.completed) return {};
      const next = advanceLineup(e.lineup, `skip-${e.lineup.id}-${e.lineup.index}`);
      return { lineup: { ...e.lineup, ...next, startedAt: [...e.lineup.startedAt.slice(0, next.index), Date.now()] } };
    }),
    eraseAccountData: async () => {
      genRef.current++;
      libRef.current = emptyLib; setLib(emptyLib);
      await AsyncStorage.multiRemove([libKey(ownerRef.current)]);
      // Santa draw links and the room pack capability belong to this account's data.
      await setExtras({ santaLinks: [], roomPack: null });
    },
    eraseDeviceData: async () => {
      genRef.current++;
      extrasGeneration.current++;
      await extrasWrites.current.catch(()=>undefined);
      libRef.current = emptyLib; setLib(emptyLib);
      const all = await AsyncStorage.getAllKeys();
      await AsyncStorage.multiRemove(all.filter(k => k.startsWith('pn.library.v1.') || k === EXTRAS_KEY));
      await forgetAnonKey();
      libRef.current = emptyLib; setLib(emptyLib); exRef.current = defaultsExtras; setExtrasState(defaultsExtras);
    },
  }), [extras, loaded, lib, limits, premium, mode, sync, syncError, refresh, setExtras, persistLib, pushDirty]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const c = useContext(LibraryContext);
  if (!c) throw new Error('useLibrary outside LibraryProvider');
  return c;
}
