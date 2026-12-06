import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ActivityIndicator,AppState,View} from 'react-native';
import {C} from '@/constants/theme';
import type { Lang, Player, ImposterState, PartyState,StatEvent } from '@party-night/engine';
import { isAppLang, type AppLang, type ContentLang } from '@party-night/content';
import {isStatEvent,normalizeOutcome,validOutcome,bindRound,emptyNightBook,expireNight,nightActivity,migrateNightBook,registerRoomNight as registerRoomNightSnapshot,type NightBook,type RoundOutcome} from '@party-night/engine';
import{getPartyRoom,sendPartyMessage}from'@workspace/api-client-react';
import{requestLinkedNightEnd,endRecordedNight,type LinkedRoomSession}from'./night-coordinator';
import { STRINGS, type Strings } from '@/lib/i18n';
import { setMuted,setHaptics,configureGameAudio } from '@/lib/feedback';
import { analytics } from '@/lib/analytics';

export type Level = 'family' | 'friends' | 'spicy';
export const LEVELS: Level[] = ['family', 'friends', 'spicy'];

export interface ImposterSetup {
  playerIds: string[] | null; contentLang: ContentLang; level: Level; category: string;
  imposters: number; showHint: boolean; discussionSeconds: number;
}
export interface Settings {
  appLang: AppLang; muted: boolean; haptics:boolean; ageGate: Level; onboarded: boolean; imposterHowtoSeen: boolean;
  imposter: ImposterSetup;
}
export interface RoundEntry { id: string; name: string; emoji: string; color: string; points: number }
export interface RoundRecord { roundId: string; game: string; at: number; winner?: string; entries: RoundEntry[];stats?:StatEvent[];outcome?:RoundOutcome;nightId?:string;rawMatches?:{roundId:string;scores:Record<string,number>;winner:string|null}[] }
function validStats(r:RoundRecord){
  return r.stats===undefined||(Array.isArray(r.stats)&&r.stats.length<=10000&&r.stats.every(e=>isStatEvent(e)&&e.roundId===r.roundId&&e.gameId===r.game&&r.entries.some(p=>p.id===e.playerId)));
}
function uniqueStats(r:RoundRecord):RoundRecord{
  return r.stats===undefined?r:{...r,stats:[...new Map(r.stats.map(e=>[e.id,{id:e.id,roundId:e.roundId,gameId:e.gameId,playerId:e.playerId,type:e.type,value:e.value}])).values()]};
}

interface Data { players: Player[]; rounds: RoundRecord[]; settings: Settings; imposterRound: ImposterState | null; activeGame: PartyState | null; nightBook:NightBook;drafts:Record<string,unknown>;roomSession:LinkedRoomSession|null }
type Key = keyof Data;
const KEYS: Record<Key, string> = {
  players: 'pn.players.v1', rounds: 'pn.rounds.v1', settings: 'pn.settings.v1', imposterRound: 'pn.imposterRound.v1', activeGame:'pn.activeGame.v1',
  nightBook:'pn.nights.v1',
  drafts:'pn.sessionDrafts.v1',
  roomSession:'pn.roomSession.v1',
};

export const defaultSettings: Settings = {
  appLang: 'en', muted: false, haptics:true, ageGate: 'family', onboarded: false, imposterHowtoSeen: false,
  imposter: { playerIds: null, contentLang: 'en', level: 'family', category: 'all', imposters: 1, showHint: true, discussionSeconds: 120 },
};
const defaults: Data = { players: [], rounds: [], settings: defaultSettings, imposterRound: null, activeGame:null,nightBook:emptyNightBook(),drafts:{},roomSession:null };

interface Ctx extends Data {
  tonightRounds:RoundRecord[];
  beginSession(roundId:string):Promise<boolean>;
  recoverSession(roundId:string):Promise<boolean>;
  setRoomSession(session:Data['roomSession']):Promise<boolean>;
  updateDraft(key:string,update:unknown|((previous:unknown)=>unknown)):void;
  registerRoomNight(id:string,roundId:string,at:number,ended:boolean):Promise<boolean>;
  loaded: boolean;
  t: Strings;
  error: string | null;
  clearError(): void;
  retrySave(): Promise<boolean>;
  savePlayer(p: Player): Promise<boolean>;
  removePlayer(id: string): Promise<boolean>;
  updateSettings(patch: Partial<Settings>): Promise<boolean>;
  updateImposterSetup(patch: Partial<ImposterSetup>): Promise<boolean>;
  setImposterRound(s: ImposterState | null): Promise<boolean>;
  setActiveGame(s: PartyState | null): Promise<boolean>;
  addRound(r: RoundRecord): Promise<boolean>;
  importParty(players:Player[],rounds:RoundRecord[]):Promise<boolean>;
  eraseDeviceParty():Promise<boolean>;
  resetTonight(): Promise<boolean>;
  reportError(msg: string): void;
}

const PartyContext = createContext<Ctx | null>(null);

export function PartyProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(defaults);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<Data>(defaults);
  const writes=useRef<Promise<unknown>>(Promise.resolve());
  const t = STRINGS[data.settings.appLang] ?? STRINGS.en;
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    (async () => {
      const next: Data = { ...defaults };
      let bad = false;
      try {
        const rows = await AsyncStorage.multiGet(Object.values(KEYS));
        const map = Object.fromEntries(rows);
        (Object.keys(KEYS) as Key[]).forEach(k => {
          const raw = map[KEYS[k]];
          if (raw == null) return;
          try {
            const v = JSON.parse(raw);
            if (k === 'settings') {
              if(!v||!isAppLang(v.appLang)||!LEVELS.includes(v.ageGate)||!isAppLang(v.imposter?.contentLang))throw new Error('Invalid saved settings');
              next.settings = { ...defaultSettings, ...v, imposter: { ...defaultSettings.imposter, ...(v?.imposter ?? {}) } };
            }
            else if (k === 'players') {
              if(!Array.isArray(v)||!v.every(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.emoji==='string'&&typeof p.color==='string'))throw new Error('Invalid saved roster');
              next.players=v;
            }
            else if (k === 'rounds') {
              if(!Array.isArray(v)||!v.every(r=>r&&typeof r.roundId==='string'&&Array.isArray(r.entries)&&r.entries.every((e:{name?:unknown;points?:unknown}|null)=>e&&typeof e.name==='string'&&Number.isFinite(e.points))))throw new Error('Invalid saved scores');
              next.rounds=v.map((r:RoundRecord)=>{if(validStats(r))return uniqueStats(r);bad=true;const {stats,...scores}=r;return scores;});
            }
            else if(k==='nightBook'){
              if(v?.version!==1||!Array.isArray(v.nights)||!v.roundNights||typeof v.roundNights!=='object')throw Error('Invalid saved nights');
              next.nightBook=v;
            }
            else if(k==='drafts'){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid session drafts');next.drafts=v;}
            else if(k==='roomSession'){if(v===null||(typeof v?.code==='string'&&/^[A-Z0-9]{4,8}$/.test(v.code)&&typeof v.active==='boolean'&&typeof v.kidsMode==='boolean'))next.roomSession=v;else throw Error('Invalid room session');}
            else if(k==='activeGame') {const s=v?.version===2?v.state:v;next.activeGame=s && typeof s==='object' && s.gameId && s.config?.roundId ? s : null;}
            else {const s=v?.version===2?v.state:v;next.imposterRound = s && typeof s === 'object' && s.phase ? s : null;}
          } catch { bad = true; }
        });
      } catch { bad = true; }
      // Append normalized metadata; never replace raw entries or discard historical rounds.
      const sessions=[next.activeGame,next.imposterRound].filter((s):s is PartyState|ImposterState=>!!s).map(s=>({roundId:(s.config as {knockout?:{id:string}}).knockout?.id??s.config.roundId,at:s.deadline??undefined}));
      const book=migrateNightBook(next.nightBook,next.rounds,sessions,Date.now());
      next.rounds=next.rounds.map(r=>({...r,nightId:r.nightId??book.roundNights[r.roundId],outcome:validOutcome(r.outcome,r.entries.map(p=>p.id))?r.outcome:normalizeOutcome(r)}));
      next.nightBook=expireNight(book,Date.now());
      ref.current = next;
      setData(next);
      setMuted(next.settings.muted);
      setHaptics(next.settings.haptics);
      configureGameAudio().catch(()=>setError('Audio settings could not be applied.'));
      setLoaded(true);
      if (bad) setError(STRINGS[next.settings.appLang]?.errors.loadFailed ?? STRINGS.en.errors.loadFailed);
    })();
  }, []);

  const commit = useCallback(async (patch: Partial<Data>) => {
    const next = { ...ref.current, ...patch };
    ref.current = next;
    setData(next);
    try {
      const rows=(Object.keys(patch) as Key[]).map(k=>[KEYS[k],JSON.stringify(k==='activeGame'||k==='imposterRound'?{version:2,state:next[k]}:next[k])] as [string,string]);
      const write=writes.current.catch(()=>undefined).then(()=>AsyncStorage.multiSet(rows));
      writes.current=write;await write;
      return true;
    } catch {
      setError(tRef.current.errors.saveFailed);
      return false;
    }
  }, []);

  useEffect(()=>{
    if(!loaded)return;
    const check=()=>{const next=expireNight(ref.current.nightBook,Date.now());if(next!==ref.current.nightBook)void commit({nightBook:next});};
    check();
    const interval=setInterval(check,60_000);
    const sub=AppState.addEventListener('change',state=>{if(state==='active')check();});
    return()=>{clearInterval(interval);sub.remove();};
  },[loaded,commit]);

  const value = useMemo<Ctx>(() => ({
    ...data, loaded, t, error,
    tonightRounds:data.rounds.filter(r=>r.nightId===data.nightBook.activeNightId),
    beginSession:(roundId)=>commit({nightBook:bindRound(ref.current.nightBook,roundId,Date.now(),makeId('night'))}),
    recoverSession:(roundId)=>ref.current.nightBook.roundNights[roundId]?Promise.resolve(true):commit({nightBook:migrateNightBook(ref.current.nightBook,[],[{roundId}],Date.now())}),
    setRoomSession:session=>{
      const next=session&&session.code===ref.current.roomSession?.code?{...ref.current.roomSession,...session}:session;
      return JSON.stringify(next)===JSON.stringify(ref.current.roomSession)?Promise.resolve(true):commit({roomSession:next});
    },
    updateDraft:(key,update)=>{
      const prior=ref.current.drafts[key],next=typeof update==='function'?update(prior):update;
      const roundId=Object.keys(ref.current.nightBook.roundNights).find(id=>key.startsWith(`${id}:`));
      void commit({drafts:{...ref.current.drafts,[key]:next},...(roundId?{nightBook:nightActivity(ref.current.nightBook,roundId,Date.now())}:{})});
    },
    registerRoomNight:async(id,roundId,at,ended)=>{
      return commit({nightBook:registerRoomNightSnapshot(ref.current.nightBook,id,roundId,at,ended,Date.now())});
    },
    clearError: () => setError(null),
    reportError: (m: string) => setError(m),
    retrySave: async () => { const ok = await commit({ ...ref.current }); if (ok) setError(null); return ok; },
    savePlayer: (p) => {
      const list = ref.current.players;
      const exists = list.some(x => x.id === p.id);
      return commit({ players: exists ? list.map(x => (x.id === p.id ? p : x)) : [...list, p] });
    },
    removePlayer: (id) => {
      const s = ref.current.settings;
      const ids = s.imposter.playerIds;
      return commit({
        players: ref.current.players.filter(p => p.id !== id),
        settings: ids ? { ...s, imposter: { ...s.imposter, playerIds: ids.filter(x => x !== id) } } : s,
      });
    },
    updateSettings: (patch) => {
      const settings = { ...ref.current.settings, ...patch };
      if (patch.muted !== undefined) setMuted(patch.muted);
      if (patch.haptics !== undefined) setHaptics(patch.haptics);
      return commit({ settings });
    },
    updateImposterSetup: (patch) => commit({ settings: { ...ref.current.settings, imposter: { ...ref.current.settings.imposter, ...patch } } }),
    setImposterRound: (s) => {
      if (s && ref.current.imposterRound?.config.roundId !== s.config.roundId) {
        analytics.track('game_started', { game: 'imposter', mode: 'pass', playerCount: s.players.length });
      }
      const now=Date.now(),book=s?nightActivity(bindRound(ref.current.nightBook,s.config.roundId,now,makeId('night')),s.config.roundId,now):ref.current.nightBook;
      return commit({ imposterRound: s,nightBook:book });
    },
    setActiveGame:(s)=>{
      if(s && ref.current.activeGame?.config.roundId!==s.config.roundId)analytics.track('game_started',{game:s.gameId,mode:'pass',playerCount:s.players.length});
       const roundId=(s?.config as {knockout?:{id:string}}|undefined)?.knockout?.id??s?.config.roundId;
       const now=Date.now(),book=roundId?nightActivity(bindRound(ref.current.nightBook,roundId,now,makeId('night')),roundId,now):ref.current.nightBook;
       return commit({activeGame:s,nightBook:book});
    },
    addRound: async (r) => {
      if (ref.current.rounds.some(x => x.roundId === r.roundId)) return true; // counted once per roundId
      if(!validStats(r))throw new Error('Round statistics are invalid');
      analytics.track('game_finished', { game: r.game, mode: 'pass', playerCount: r.entries.length });
      const state=ref.current.activeGame?.config.roundId===r.roundId?ref.current.activeGame:null;
      const outcome=r.outcome??normalizeOutcome({...r,live:true,teams:state?.config.teams});
      if(!validOutcome(outcome,r.entries.map(p=>p.id)))throw Error('Round placements are invalid');
      const book=r.nightId?migrateNightBook(ref.current.nightBook,[r],[],Date.now()):bindRound(ref.current.nightBook,r.roundId,r.at,makeId('night'));
      const roster=new Map(ref.current.players.map(p=>[p.id,p]));
      for(const {points,...person}of r.entries)if(!roster.has(person.id)&&roster.size<20)roster.set(person.id,person);
      return commit({players:[...roster.values()], rounds: [...ref.current.rounds, uniqueStats({...r,nightId:r.nightId??book.roundNights[r.roundId],outcome})],nightBook:nightActivity(book,r.roundId,Date.now()) });
    },
    importParty:(players,rounds)=>{
      const validPlayer=(p:Player)=>p&&typeof p.id==='string'&&!!p.id&&typeof p.name==='string'&&!!p.name.trim()&&typeof p.emoji==='string'&&typeof p.color==='string';
      if(!players.every(validPlayer)||!rounds.every(r=>r&&typeof r.roundId==='string'&&typeof r.game==='string'&&Number.isFinite(r.at)&&Array.isArray(r.entries)&&r.entries.every(e=>validPlayer(e)&&Number.isFinite(e.points))&&validStats(r)))return Promise.reject(new Error('Saved party data is invalid'));
      const nextPlayers=new Map(ref.current.players.map(p=>[p.id,p]));
      for(const p of players)nextPlayers.set(p.id,p);
      if(nextPlayers.size>20)return Promise.reject(new Error('A party can have at most 20 saved players'));
      const nextRounds=new Map(ref.current.rounds.map(r=>[r.roundId,r]));
      let book=migrateNightBook(ref.current.nightBook,rounds,[],Date.now());
      for(const r of rounds)if(!nextRounds.has(r.roundId)){
        book=bindRound(book,r.roundId,r.at,r.nightId??`import-${r.roundId}`);
        nextRounds.set(r.roundId,uniqueStats({...r,nightId:r.nightId??book.roundNights[r.roundId],outcome:validOutcome(r.outcome,r.entries.map(p=>p.id))?r.outcome:normalizeOutcome(r)}));
      }
      return commit({players:[...nextPlayers.values()],rounds:[...nextRounds.values()],nightBook:expireNight(book,Date.now())});
    },
    eraseDeviceParty:()=>commit({players:[],rounds:[],imposterRound:null,activeGame:null,nightBook:emptyNightBook(),drafts:{},roomSession:null}),
    resetTonight: async () => {
      const id=ref.current.nightBook.activeNightId,room=ref.current.roomSession;
      try{
        const linked=await requestLinkedNightEnd(ref.current.nightBook,room,{
          snapshot:(code,token)=>getPartyRoom(code,{headers:{Authorization:`Bearer ${token}`}}),
          end:(code,token)=>sendPartyMessage(code,{type:'endNight'},{headers:{Authorization:`Bearer ${token}`}}),
        });
        const current=ref.current;
        return commit({nightBook:endRecordedNight(current.nightBook,id,Date.now()),
          ...(linked&&current.roomSession?.code===room?.code&&(!current.roomSession?.nightId||current.roomSession.nightId===id)?{roomSession:{...current.roomSession!,nightEnded:true,active:false}}:{}),
          ...(current.imposterRound?.phase==='results'?{imposterRound:null}:{}),
          ...(current.activeGame?.phase==='results'?{activeGame:null}:{}),
        });
      }catch(e){setError(e instanceof Error?e.message:t.errors.saveFailed);return false;}
    },
  }), [data, loaded, t, error, commit]);

  return <PartyContext.Provider value={value}>{loaded?children:<View style={{flex:1,backgroundColor:C.bg,justifyContent:'center',alignItems:'center'}}><ActivityIndicator color={C.pink}/></View>}</PartyContext.Provider>;
}

export function useParty() {
  const c = useContext(PartyContext);
  if (!c) throw new Error('useParty outside PartyProvider');
  return c;
}

export interface Standing { id: string; name: string; emoji: string; color: string; points: number; wins: number }
export function standings(rounds: RoundRecord[], players: Player[]): Standing[] {
  const map = new Map<string, Standing>();
  for (const r of rounds) for (const e of r.entries) {
    const cur = map.get(e.id) ?? { id: e.id, name: e.name, emoji: e.emoji, color: e.color, points: 0, wins: 0 };
    const placement=(r.outcome??normalizeOutcome(r)).placements.find(p=>p.playerId===e.id);
    cur.points += placement?.points??1;
    if (placement?.win) cur.wins += 1;
    map.set(e.id, cur);
  }
  for (const p of players) { const s = map.get(p.id); if (s) { s.name = p.name; s.emoji = p.emoji; s.color = p.color; } }
  return [...map.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

export function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}
