import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fx } from '@/lib/feedback';
import { makeId, useParty } from '@/lib/store';
import { useStayAwake } from '@/lib/device';
import {AppState} from 'react-native';

export interface Timer { id: string; name: string; durationMs: number; endAt: number | null; pausedMs: number; fired: boolean }
export interface Stopwatch { startAt: number | null; acc: number; laps: number[] }
export interface TurnClock { perTurnSec: number; index: number; endAt: number | null; pausedMs: number; seats: number }
export interface ScoreRow { id: string; name: string; points: number; color?: string; emoji?: string; playerId?: string }
export interface ToolsData {
  timers: Timer[]; stopwatch: Stopwatch; turns: TurnClock; score: ScoreRow[]; scoreStep: number;
  wheelEntries: string[]; wheelUseCrew: boolean; seats: number;
}
const KEY = 'pn.tools.v1';
const defaults: ToolsData = {
  timers: [], stopwatch: { startAt: null, acc: 0, laps: [] },
  turns: { perTurnSec: 30, index: 0, endAt: null, pausedMs: 30000, seats: 4 },
  score: [], scoreStep: 10, wheelEntries: [], wheelUseCrew: true, seats: 6,
};

export function timerRemaining(t: Timer, now: number) { return t.endAt != null ? Math.max(0, t.endAt - now) : t.pausedMs; }

interface Ctx extends ToolsData {
  loaded:boolean;
  update(fn: (d: ToolsData) => Partial<ToolsData>): void;
  addTimer(name: string, ms: number, start: boolean): string;
  toggleTimer(id: string): void;
  resetTimer(id: string): void;
  removeTimer(id: string): void;
}
const ToolsContext = createContext<Ctx | null>(null);

export function ToolsProvider({ children }: { children: React.ReactNode }) {
  const { reportError, t } = useParty();
  const [data, setData] = useState<ToolsData>(defaults);
  const[loaded,setLoaded]=useState(false);
  const writes=useRef<Promise<unknown>>(Promise.resolve());
  const ref = useRef(data);
  useStayAwake(data.timers.some(timer => timer.endAt != null));
  const errRef = useRef({ reportError, msg: t.errors.saveFailed });
  errRef.current = { reportError, msg: t.errors.saveFailed };

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      if (!raw) return;
      try { const parsed=JSON.parse(raw);const v = { ...defaults, ...(parsed.version===2?parsed.state:parsed) }; ref.current = v; setData(v); }
      catch { errRef.current.reportError(errRef.current.msg); }
    }).catch(() => errRef.current.reportError(errRef.current.msg)).finally(()=>setLoaded(true));
  }, []);

  const update = useCallback((fn: (d: ToolsData) => Partial<ToolsData>) => {
    const next = { ...ref.current, ...fn(ref.current) };
    ref.current = next;
    setData(next);
    const write=writes.current.catch(()=>undefined).then(()=>AsyncStorage.setItem(KEY,JSON.stringify({version:2,state:next})));
    writes.current=write;write.catch(() => errRef.current.reportError(errRef.current.msg));
  }, []);

  // Global alarm ticker: fires once per timer even when its screen is closed.
  useEffect(() => {
    const iv = setInterval(() => {
      const now = Date.now();
      const due = ref.current.timers.filter(x => x.endAt != null && x.endAt <= now && !x.fired);
      if (due.length) {
        fx.alarm();
        update(d => ({ timers: d.timers.map(x => (due.some(y => y.id === x.id) ? { ...x, fired: true, endAt: null, pausedMs: 0 } : x)) }));
      }
    }, 300);
    return () => clearInterval(iv);
  }, [update]);

  const value = useMemo<Ctx>(() => ({
    ...data,loaded, update,
    addTimer: (name, ms, start) => {
      const id = makeId('tm');
      update(d => ({ timers: [...d.timers, { id, name, durationMs: ms, endAt: start ? Date.now() + ms : null, pausedMs: ms, fired: false }] }));
      return id;
    },
    toggleTimer: (id) => update(d => ({
      timers: d.timers.map(x => {
        if (x.id !== id) return x;
        const now = Date.now();
        if (x.endAt != null) return { ...x, endAt: null, pausedMs: Math.max(0, x.endAt - now) };
        const ms = x.pausedMs > 0 ? x.pausedMs : x.durationMs;
        return { ...x, endAt: now + ms, pausedMs: ms, fired: false };
      }),
    })),
    resetTimer: (id) => update(d => ({ timers: d.timers.map(x => (x.id === id ? { ...x, endAt: null, pausedMs: x.durationMs, fired: false } : x)) })),
    removeTimer: (id) => update(d => ({ timers: d.timers.filter(x => x.id !== id) })),
  }), [data,loaded, update]);

  return <ToolsContext.Provider value={value}>{children}</ToolsContext.Provider>;
}

export function useTools() {
  const c = useContext(ToolsContext);
  if (!c) throw new Error('useTools outside ToolsProvider');
  return c;
}

export function useNow(intervalMs = 250, active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const iv = setInterval(() => setNow(Date.now()), intervalMs);
    const sub=AppState.addEventListener('change',state=>{if(state==='active')setNow(Date.now());});
    return () => {clearInterval(iv);sub.remove();};
  }, [intervalMs, active]);
  return now;
}

export function fmt(ms: number, cs = false) {
  const total = Math.max(0, ms);
  const s = Math.floor(total / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const base = `${h ? `${h}:` : ''}${h ? String(m % 60).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`;
  return cs ? `${base}.${String(Math.floor((total % 1000) / 10)).padStart(2, '0')}` : base;
}
