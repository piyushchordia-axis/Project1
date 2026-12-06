import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { Lock, LockOpen, Moon, Check, ChevronLeft, Tv, UserMinus, Volume2, VolumeX, Copy, Crown, MonitorSmartphone, RefreshCw, Share2, WifiOff, Zap } from 'lucide-react';
import type { PartyRoomSnapshot, RoomPlayer } from '@workspace/api-client-react';
import { useRoom, type Dispatch, type LiveLink, type SocketStatus } from '@/hooks/use-room';
import { errorStatus, errorText, forgetSeat, getSeat, normCode } from '@/lib/seats';
import { GAMES, UI_LANGS, UI_LANG_LABEL, gameName, useT, useTr, type UiLang, triLang } from '@/lib/i18n';
import { useContentLangs } from '@/lib/content-langs';
import { setMuted, useMuted } from '@/lib/speech';
import { Avatar, Confirm } from '@/components/bits';
import { LangSwitch } from '@/components/lang-switch';
import { M7Setup, type M7Extra } from '@/games/m7-setup';
import { BiggerStart, packTokenFrom } from '@/games/bigger';
import { useLineupHint } from '@/lib/lineup-bridge';
import { OccasionBanner, useOccasionSetup } from '@/games/occasion-setup';
import { errText, useBrowserPacks } from '@/lib/browser-library';
import { track } from '@/lib/analytics';
import { RoomProfile } from '@/components/profile-room';
import { tonightRows, tonightTotals,leaderboardPeople } from '@/lib/tonight';
import { useGetSharedPartyPack, getGetSharedPartyPackQueryKey } from '@workspace/api-client-react';

const GamePanel = lazy(() => import('@/games/game-panel'));
const QrCode = lazy(() => import('@/components/qr'));

export default function Room({ params }: { params: { code: string } }) {
  const code = normCode(params.code);
  const seat = getSeat(code);
  const { t } = useT();
  if (!seat) {
    return (
      <Shell code={code}>
        <StateCard title={t('noSeat')} body={code}>
          <Link href={`/?code=${code}`} className="btn btn-primary" data-testid="link-join">{t('join')} {code}</Link>
        </StateCard>
      </Shell>
    );
  }
  return <LiveRoom code={code} token={seat.token} />;
}

function Shell({ code, status, children, right }: { code: string; status?: SocketStatus; children: ReactNode; right?: ReactNode }) {
  const { t } = useT();
  return (
    <main className="mx-auto max-w-2xl px-4 pt-4 pb-20 min-h-[100dvh]">
      <header className="flex items-center gap-2 mb-5">
        <Link href="/" className="btn btn-ghost btn-sm !px-2.5" aria-label={t('backHome')} data-testid="link-home"><ChevronLeft size={18} /></Link>
        <div className="flex-1 min-w-0">
          <div className="eyebrow">{t('roomCode')}</div>
          <div className="font-display text-2xl font-extrabold tracking-[.2em] leading-none" data-testid="text-room-code">{code}</div>
        </div>
        {status && <StatusPill status={status} />}
        {right}
      </header>
      {children}
    </main>
  );
}

function StatusPill({ status }: { status: SocketStatus }) {
  const { t } = useT();
  const map = { open: ['var(--green)', t('live')], connecting: ['var(--amber)', t('reconnecting')], reconnecting: ['var(--amber)', t('reconnecting')], offline: ['var(--red)', t('offline')] } as const;
  const [color, label] = map[status];
  return (
    <span className="chip !min-h-[30px] !text-[12px]" data-testid="status-connection">
      <span className={`w-2 h-2 rounded-full ${status === 'open' ? '' : 'pulse-dot'}`} style={{ background: color }} /> {label}
    </span>
  );
}

function StateCard({ title, body, children, tone = 'violet' }: { title: string; body?: ReactNode; children?: ReactNode; tone?: 'violet' | 'red' }) {
  return (
    <div className="card p-8 text-center rise mt-10">
      <div className="mx-auto w-16 h-16 rounded-full grid place-items-center" style={{ background: tone === 'red' ? 'rgba(248,113,113,.12)' : 'rgba(139,92,246,.15)' }}>
        {tone === 'red' ? <WifiOff style={{ color: 'var(--red)' }} /> : <Zap style={{ color: 'var(--violet)' }} />}
      </div>
      <h2 className="font-display text-2xl font-bold mt-4">{title}</h2>
      {body && <p className="muted mt-1">{body}</p>}
      <div className="mt-6 flex gap-3 justify-center flex-wrap">{children}</div>
    </div>
  );
}

function LiveRoom({ code, token }: { code: string; token: string }) {
  const { t } = useT();
  const [, go] = useLocation();
  // Private by default; ?table is ignored so a host never opens on the public projection.
  const [table, setTable] = useState(false);
  const { query, removed,status, tableSnap, dispatch, sendStroke, onStroke, epoch } = useRoom(code, token, table);
  const live = useMemo<LiveLink>(() => ({ sendStroke, onStroke, epoch, status }), [sendStroke, onStroke, epoch, status]);
  // Native wrapper bridge: only the in-app ReactNativeWebView channel, never window.postMessage to other origins.
  useEffect(() => {
    const bridge = (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView;
    const seat = getSeat(code);
    if (!query.data || !seat) return;
    try{sessionStorage.setItem('pn-active-room',code);}catch{/* The in-room entry still enforces timing if tab storage is blocked. */}
    if(bridge)try { bridge.postMessage(JSON.stringify({ type: 'party-room', snapshot: query.data, seat: { code: seat.code, token: seat.token, seatId: seat.seatId } })); } catch { /* bridge unavailable */ }
    // Browser preview embeds are same-origin. Never send credentials to a parent window.
    if(window.parent!==window)try{
      if(window.parent.location.origin===location.origin)window.parent.postMessage({type:'party-room',snapshot:query.data},location.origin);
    }catch{/* Cross-origin embeds receive nothing. */}
  }, [query.data, code]);
  // Any newly observed round (secret or not) flips back to the private view on the same socket.
  const roundKey = (() => { const g = query.data?.game as { roundId?: unknown; gameId?: unknown } | null | undefined; return g ? `${String(g.gameId ?? '')}:${String(g.roundId ?? '')}` : ''; })();
  const lastRound = useRef<string | null>(null);
  useEffect(() => {
    if (lastRound.current !== null && roundKey && roundKey !== lastRound.current) setTable(false);
    lastRound.current = roundKey;
  }, [roundKey]);
  const own = query.data;
  const snap = table ? (tableSnap ?? null) : own ?? null;

  const right = <><MuteToggle /><button className="chip" data-on={table} onClick={() => setTable(v => !v)} data-testid="button-toggle-table" aria-pressed={table} title={t('table')}><MonitorSmartphone size={15} /></button></>;
  if(removed)return <Shell code={code} right={<LangSwitch/>}><StateCard tone="red" title={t('seatInvalid')}>
    <button className="btn btn-danger" onClick={()=>{forgetSeat(code);go('/');}} data-testid="button-forget">{t('leave')}</button>
  </StateCard></Shell>;

  if (!own && query.isError) {
    const s = errorStatus(query.error);
    const fatal = s === 401 || s === 403 || s === 404;
    return (
      <Shell code={code} status={status} right={<LangSwitch />}>
        <StateCard tone="red" title={fatal ? (s === 404 ? t('roomGone') : t('seatInvalid')) : t('loadError')} body={fatal ? undefined : errorText(query.error)}>
          <button className="btn btn-ghost" onClick={() => void query.refetch()} data-testid="button-retry"><RefreshCw size={16} /> {t('retry')}</button>
          {fatal && <button className="btn btn-danger" onClick={() => { forgetSeat(code); go('/'); }} data-testid="button-forget">{t('leave')}</button>}
        </StateCard>
      </Shell>
    );
  }
  if (!snap) {
    return (
      <Shell code={code} status={status} right={right}>
        <div className="flex flex-col gap-3">
          <div className="skeleton h-40" /><div className="skeleton h-24" /><div className="skeleton h-56" />
        </div>
      </Shell>
    );
  }
  return (
    <Shell code={code} status={status} right={<>{right}</>}>
      {status === 'offline' && <Banner tone="red">{t('offlineHint')}</Banner>}
      {status === 'reconnecting' && <Banner tone="amber">{t('reconnecting')}…</Banner>}
      {table && <Banner tone="violet">{t('tableHint')}</Banner>}
      <RoomBody snap={snap} dispatch={dispatch} table={table} live={live} />
      <div className="mt-8 flex justify-center"><LangSwitch /></div>
    </Shell>
  );
}

function Banner({ tone, children }: { tone: 'red' | 'amber' | 'violet'; children: ReactNode }) {
  const c = tone === 'red' ? '248,113,113' : tone === 'amber' ? '245,158,11' : '139,92,246';
  return <div className="rise rounded-2xl px-4 py-3 mb-4 text-[15px] font-semibold" style={{ background: `rgba(${c},.12)`, border: `1px solid rgba(${c},.4)` }} data-testid={`banner-${tone}`}>{children}</div>;
}

function RoomBody({ snap, dispatch, table, live }: { snap: PartyRoomSnapshot; dispatch: Dispatch; table: boolean; live: LiveLink }) {
  const { t } = useT();
  const isHost = !table && snap.you === snap.hostId;
  const [ending, setEnding] = useState(false);
  const [endingNight, setEndingNight] = useState(false);
  const tr = useTr();
  const gameLive = !!snap.game && (snap.game as { phase?: string }).phase !== 'results';
  return (
    <div className="flex flex-col gap-5">
      {snap.lateJoin && !table && <Banner tone="amber">{t('lateJoin')}</Banner>}
      {snap.nightEnded && <Banner tone="violet">{tr('This party night has ended. Thanks for playing.', 'यह पार्टी नाइट ख़त्म हो गई। खेलने के लिए धन्यवाद।', 'Yeh party night khatam. Khelne ke liye thanks.')}</Banner>}
      {snap.locked && !isHost && <Banner tone="amber">{tr('Room locked by the host. New phones cannot join.', 'होस्ट ने रूम लॉक किया है। नए फ़ोन नहीं जुड़ सकते।', 'Host ne room lock kiya. Naye phone nahi jud sakte.')}</Banner>}
      {isHost && (snap.game || snap.ledger.length > 0) && (
        <div className="card p-4 flex flex-wrap items-center gap-2" data-testid="section-host-night">
          <div className="flex-1 min-w-[160px]">
            <div className="eyebrow">{tr('Room door', 'रूम का दरवाज़ा', 'Room ka darwaza')}</div>
            <div className="font-semibold text-[15px]">{snap.locked ? tr('Locked. Only seated players.', 'लॉक। सिर्फ़ बैठे खिलाड़ी।', 'Locked. Sirf seated players.') : tr('Open. New phones can join.', 'खुला। नए फ़ोन जुड़ सकते हैं।', 'Open. Naye phone jud sakte hain.')}</div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => void dispatch({ type: 'lock', locked: !snap.locked })} aria-pressed={!!snap.locked} data-testid="button-toggle-lock">
            {snap.locked ? <><LockOpen size={14} /> {tr('Unlock', 'अनलॉक', 'Unlock')}</> : <><Lock size={14} /> {tr('Lock room', 'रूम लॉक करें', 'Room lock karo')}</>}
          </button>
          {!gameLive && !snap.nightEnded && <button className="btn btn-danger btn-sm" onClick={() => setEndingNight(true)} data-testid="button-end-night"><Moon size={14} /> {tr('End night', 'नाइट ख़त्म करें', 'Night khatam karo')}</button>}
        </div>
      )}
      {snap.game ? (
        <section className="rise">
          <Suspense fallback={<div className="skeleton h-72" />}>
            <GamePanel snap={snap} dispatch={dispatch} readOnly={table || snap.lateJoin} isHost={isHost} live={live} />
          </Suspense>
          {isHost && (
            <div className="mt-3 flex justify-end">
              <button className="btn btn-danger btn-sm" onClick={() => setEnding(true)} data-testid="button-end-game">{gameLive ? t('endGame') : t('lobby')}</button>
            </div>
          )}
        </section>
      ) : isHost ? <HostSetup snap={snap} dispatch={dispatch} /> : (
        <div className="card p-8 text-center rise">
          <div className="flex justify-center -space-x-3">{snap.players.slice(0, 6).map(p => <Avatar key={p.id} p={p} size={48} />)}</div>
          <p className="font-display text-2xl font-bold mt-4">{t('waitingHost')}</p>
          <span className="inline-flex gap-1 mt-3">{[0, 1, 2].map(i => <span key={i} className="w-2 h-2 rounded-full pulse-dot" style={{ background: 'var(--pink)', animationDelay: `${i * 0.2}s` }} />)}</span>
        </div>
      )}
      {isHost && snap.game && !gameLive && <HostSetup snap={snap} dispatch={dispatch} />}
      <Buzzer snap={snap} dispatch={dispatch} table={table} isHost={isHost} />
      <Players snap={snap} dispatch={dispatch} isHost={isHost} />
      <Leaderboard snap={snap} />
      <RoomProfile snap={snap} dispatch={dispatch} table={table} />
      {isHost && <TvLink code={snap.code} />}
      <Invite code={snap.code} />
      <Confirm open={ending} title={t('endGame')} body={gameLive ? t('endConfirm') : undefined} confirmLabel={t('confirmGeneric')} danger
        onCancel={() => setEnding(false)} onConfirm={() => { setEnding(false); void dispatch({ type: 'end' }); }} />
      <Confirm open={endingNight && !gameLive} danger title={tr('End the party night?', 'पार्टी नाइट ख़त्म करें?', 'Party night khatam karein?')}
        body={tr("Tonight's totals are saved and the next game starts a fresh night. Seats stay.", 'आज रात के कुल अंक सेव होंगे और अगला खेल नई नाइट शुरू करेगा। सीटें रहेंगी।', 'Aaj raat ke totals save honge aur agla game nayi night shuru karega. Seats rahengi.')}
        confirmLabel={tr('End night', 'नाइट ख़त्म करें', 'Night khatam karo')}
        onCancel={() => setEndingNight(false)} onConfirm={() => { setEndingNight(false); void dispatch({ type: 'endNight' }); }} />
    </div>
  );
}

function HostSetup({ snap, dispatch }: { snap: PartyRoomSnapshot; dispatch: Dispatch }) {
  const { t, lang } = useT();
  const tr = useTr();
  const [gameId, setGameId] = useState<string>(() => {
    const requested=new URLSearchParams(location.search).get('game');
    return GAMES.some(g=>g.id===requested)?requested!:localStorage.getItem('pn-last-game')??'imposter';
  });
  const [contentLang, setContentLang] = useState<UiLang>(() => (() => { const v = localStorage.getItem('pn-content-lang'); return (UI_LANGS as string[]).includes(v ?? '') ? v as UiLang : 'hinglish'; })());
  const g = GAMES.find(x => x.id === gameId) ?? GAMES[0]!;
  const availLangs = useContentLangs(gameId);
  // Explicit fallback when the chosen card language has no pack for this game.
  const effLang: UiLang = availLangs && !availLangs.includes(contentLang) ? (availLangs.includes('en') ? 'en' : availLangs[0]!) : contentLang;
  const [seconds, setSeconds] = useState(g.timer?.[2] ?? 60);
  const [rounds, setRounds] = useState(g.rounds?.[2] ?? 1);
  const [detective, setDetective] = useState(true);
  const [doctor, setDoctor] = useState(true);
  const [jester, setJester] = useState(false);
  const n = snap.players.length;
  const [mafiaCount, setMafiaCount] = useState(Math.max(1, Math.floor(n / 4)));
  const [category, setCategory] = useState('');
  const [buyIn, setBuyIn] = useState(1000);
  const [boot, setBoot] = useState(10);
  const [useBlinds, setUseBlinds] = useState(false);
  const [blinds, setBlinds] = useState([{ small: 5, big: 10, seconds: 600 }, { small: 10, big: 20, seconds: 600 }, { small: 25, big: 50, seconds: 600 }]);
  const [occasion, setOccasion] = useState<KitnaCategory>('birthday');
  const [stars, setStars] = useState<string[]>([]);
  const starCount = occasion === 'couple' || occasion === 'bride-groom' ? 2 : 1;
  const liveStars = stars.filter(id => snap.players.some(p => p.id === id)).slice(0, starCount);
  const [busy, setBusy] = useState(false);
  const [m7, setM7] = useState<M7Extra | null>(null);
  const [packLink, setPackLink] = useState('');
  const packToken = packTokenFrom(packLink);
  const packQ = useGetSharedPartyPack(packToken ?? '', { query: { enabled: !!packToken, retry: 0, queryKey: getGetSharedPartyPackQueryKey(packToken ?? '') } });
  const packMeta = (packQ.data?.data as { pack?: { gameId?: string; lang?: string; level?: string; name?: string } } | undefined)?.pack;
  const { setup: occ, choose: occChoose } = useOccasionSetup(snap.players);
  // Occasion → Kitna star(s) (birthday star / sangeet couple), applied once seats resolve.
  useEffect(() => { if (occ.kitna) { setOccasion(occ.kitna.category); setStars(occ.kitna.stars); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [JSON.stringify(occ.kitna)]);
  // Host-app room pack: prefill only for the matching game.
  useEffect(() => { const p = occ.hint?.pack; if (p && p.gameId === gameId) setPackLink(p.token); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [occ.hint?.pack?.token, gameId]);
  const packErr = packToken ? packQ.isError ? 'pack' : packMeta && (packMeta.gameId !== gameId || (occ.familyOnly && packMeta.level !== 'family')) ? 'mismatch' : null : packLink.trim() ? 'bad' : null;
  const requested = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('game') : null;
  const isM7 = g.family === 'expansion';
  const choose = (id: string) => {
    const x = GAMES.find(y => y.id === id)!;
    setGameId(id); setSeconds(x.timer?.[2] ?? 60); setRounds(x.rounds?.[2] ?? 1);
  };
  // Back-to-back lineup: the app tells this room which game is next; preselect it so Start is one tap.
  const hint = useLineupHint();
  const lineupGame = hint && GAMES.some(x => x.id === hint.gameId) ? hint.gameId : null;
  const bigFocus = (['mystery', 'santa'] as const).find(id => id === hint?.gameId || id === requested) ?? null;
  useEffect(() => { if (lineupGame) choose(lineupGame); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [hint?.key]);
  const ok = n >= g.min && n <= g.max;
  const mafiaMax = Math.max(1, Math.ceil(n / 2) - 1);
  const mafiaRoles = Math.min(mafiaCount, mafiaMax) + (doctor ? 1 : 0) + (detective ? 1 : 0) + (jester ? 1 : 0);
  const setupOk = ok && (gameId !== 'kitna' || liveStars.length === starCount) && (gameId !== 'mafia' || mafiaRoles < n) && (!useBlinds || blinds.every(b => b.small > 0 && b.big >= b.small && b.seconds >= 5)) && (!isM7 || !m7 || m7.ok) && !packErr && (!packToken || !!packMeta);
  const start = async () => {
    setBusy(true); localStorage.setItem('pn-content-lang', contentLang); localStorage.setItem('pn-last-game', gameId);
    const config: Record<string, unknown> = { gameId, lang: effLang, seconds: g.timer ? seconds : 60, rounds: g.rounds ? rounds : 1, detective: false };
    if (gameId === 'wink') config.detective = detective;
    if (gameId === 'mafia') Object.assign(config, { mafia: Math.min(mafiaCount, mafiaMax), doctor, detective, jester });
    if (gameId === 'quiz' && category.trim()) config.category = category.trim();
    if (gameId === 'kitna') Object.assign(config, { category: occasion, starIds: liveStars });
    if (gameId === 'poker' || gameId === 'teenpatti') Object.assign(config, { buyIn, boot, ...(gameId === 'poker' && useBlinds ? { blindLevels: blinds } : {}) });
    if (isM7 && m7) { Object.assign(config, m7.config); m7.commit?.(); }
    if (occ.teams && (gameId === 'charades' || gameId === 'gunguna')) config.teams = occ.teams;
    if (occ.familyOnly) config.level = 'family';
    if (packToken && packMeta) Object.assign(config, { customPackToken: packToken, lang: packMeta.lang, level: packMeta.level });
    if (await dispatch({ type: 'start', config })) track('mode_selected', { gameId, mode: 'room' });
    setBusy(false);
  };
  const Toggle = ({ on, set, label, id }: { on: boolean; set: (b: boolean) => void; label: string; id: string }) => (
    <button className="chip" data-on={on} onClick={() => set(!on)} data-testid={`toggle-${id}`} aria-pressed={on}>{label}</button>
  );
  return (
    <section className="card p-5 rise" data-testid="section-host-setup">
      <div className="eyebrow flex items-center gap-1.5"><Crown size={13} style={{ color: 'var(--amber)' }} /> {t('host')} · {t('chooseGame')}</div>
      <OccasionBanner setup={occ} players={snap.players} choose={occChoose} />
      {bigFocus && <BiggerStart snap={snap} dispatch={dispatch} packToken={packLink} setPackToken={setPackLink} focus={bigFocus} lineup={hint && hint.gameId === bigFocus ? { index: hint.index, total: hint.total } : null} />}
      {hint && lineupGame && (
        <div className="rise mt-3 rounded-2xl p-3 flex items-center gap-3" style={{ background: 'rgba(245,158,11,.12)', border: '1px solid rgba(245,158,11,.45)' }} data-testid="banner-lineup">
          <div className="flex-1 min-w-0">
            <div className="eyebrow" style={{ color: 'var(--amber)' }}>{tr('Lineup', 'लाइनअप', 'Lineup')} · {hint.index + 1}/{hint.total}</div>
            <div className="font-display font-bold text-lg truncate">{tr('Up next', 'अगला', 'Agla')}: {gameName(hint.gameId, lang)}</div>
          </div>
          {gameId !== hint.gameId && <button className="chip" onClick={() => choose(hint.gameId)} data-testid="button-lineup-pick">{tr('Use lineup', 'लाइनअप वाला', 'Lineup wala')}</button>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 mt-3">
        {GAMES.map(x => {
          const fits = n >= x.min && n <= x.max;
          return (
            <button key={x.id} onClick={() => choose(x.id)} data-testid={`button-game-${x.id}`} aria-pressed={gameId === x.id}
              className="text-left rounded-2xl p-3 transition-colors"
              style={{ background: gameId === x.id ? 'linear-gradient(150deg, rgba(139,92,246,.3), rgba(236,72,153,.18))' : 'var(--raised)', border: `1px solid ${gameId === x.id ? 'var(--violet)' : 'var(--line)'}`, opacity: fits ? 1 : 0.55 }}>
              <div className="font-display font-bold text-[16px] leading-tight">{x.name[triLang(lang)]}</div>
              <div className="faint text-[12px] leading-snug mt-1">{x.blurb[triLang(lang)]}</div>
              <div className="text-[11px] font-bold mt-1.5" style={{ color: fits ? 'var(--green)' : 'var(--amber)' }}>{x.min === x.max ? x.min : `${x.min}–${x.max}`} {t('playersShort')}</div>
            </button>
          );
        })}
      </div>
      <p className="muted text-[14px] leading-snug mt-4 raised p-3" data-testid="text-rules">{g.rules[triLang(lang)]}</p>
      {g.family !== 'table' && (
        <div className="mt-5">
          <div className="eyebrow">{t('contentLang')}</div>
          <div className="flex flex-wrap gap-2 mt-2">
            {UI_LANGS.map(v => {
              const ok = !availLangs || availLangs.includes(v);
              return <button key={v} lang={v} className="chip" disabled={!ok} aria-disabled={!ok} style={ok ? undefined : { opacity: 0.38 }} data-on={effLang === v} onClick={() => setContentLang(v)} data-testid={`button-content-lang-${v}`}>{UI_LANG_LABEL[v]}</button>;
            })}
          </div>
          <p className="muted text-[13px] mt-2" data-testid="text-regional-family-only">{tr('Marathi, Gujarati, Tamil, Telugu and Bengali cards are Family level only.', 'मराठी, गुजराती, तमिल, तेलुगु और बांग्ला कार्ड केवल फ़ैमिली स्तर के हैं।', 'Marathi, Gujarati, Tamil, Telugu aur Bangla cards sirf Family level ke hain.')}</p>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-5">
        {g.timer && <Stepper label={t('seconds')} value={seconds} set={setSeconds} min={g.timer[0]} max={g.timer[1]} step={g.timer[1] > 300 ? 30 : 5} id="seconds" />}
        {g.rounds && <Stepper label={t('rounds')} value={rounds} set={setRounds} min={g.rounds[0]} max={g.rounds[1]} step={1} id="rounds" />}
        {gameId === 'mafia' && <Stepper label={tr('Mafia', 'माफ़िया')} value={Math.min(mafiaCount, mafiaMax)} set={setMafiaCount} min={1} max={mafiaMax} step={1} id="mafia" />}
        {(gameId === 'poker' || gameId === 'teenpatti') && <Stepper label={tr('Starting points', 'शुरुआती अंक', 'Starting points')} value={buyIn} set={setBuyIn} min={100} max={100000} step={100} id="buyin" />}
        {(gameId === 'poker' || gameId === 'teenpatti') && <Stepper label={gameId === 'teenpatti' ? tr('Boot', 'बूट') : tr('Min contribution', 'न्यूनतम', 'Min')} value={boot} set={setBoot} min={1} max={10000} step={boot >= 100 ? 50 : 5} id="boot" />}
      </div>
      {(gameId === 'wink' || gameId === 'mafia') && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Toggle on={detective} set={setDetective} label={tr('Detective', 'जासूस', 'Detective')} id="detective" />
          {gameId === 'mafia' && <Toggle on={doctor} set={setDoctor} label={tr('Doctor', 'डॉक्टर')} id="doctor" />}
          {gameId === 'mafia' && <Toggle on={jester} set={setJester} label={tr('Jester', 'जोकर')} id="jester" />}
        </div>
      )}
      {gameId === 'mafia' && mafiaRoles >= n && <p className="mt-2 text-sm" style={{ color: 'var(--amber)' }}>{tr('Leave at least one villager.', 'कम से कम एक गाँववाला रखें।', 'Kam se kam ek gaonwala rakho.')}</p>}
      {gameId === 'kitna' && (
        <div className="mt-5" data-testid="section-kitna-setup">
          <div className="eyebrow">{tr('Occasion', 'मौक़ा', 'Occasion')}</div>
          <div className="flex flex-wrap gap-2 mt-2">
            {KITNA_CATEGORIES.map(([id, en, hi, hing]) => (
              <button key={id} className="chip" data-on={occasion === id} aria-pressed={occasion === id} data-testid={`button-occasion-${id}`}
                onClick={() => { setOccasion(id); setStars(s => s.slice(0, id === 'couple' || id === 'bride-groom' ? 2 : 1)); }}>{tr(en, hi, hing)}</button>
            ))}
          </div>
          <div className="eyebrow mt-4">{starCount === 2 ? tr('Pick the two partners', 'दोनों साथी चुनें', 'Dono partners chuno') : tr('Pick the star', 'स्टार चुनें', 'Star chuno')} · {liveStars.length}/{starCount}</div>
          <div className="flex flex-wrap gap-2 mt-2">
            {snap.players.map(p => {
              const on = liveStars.includes(p.id);
              return <button key={p.id} className="chip" data-on={on} aria-pressed={on} data-testid={`button-star-${p.id}`}
                onClick={() => setStars(s => on ? s.filter(x => x !== p.id) : starCount === 1 ? [p.id] : [...s.filter(x => snap.players.some(q => q.id === x)), p.id].slice(-2))}>
                <span aria-hidden>{p.emoji}</span> {p.name}</button>;
            })}
          </div>
          <p className="faint text-[12px] mt-2">{starCount === 2 ? tr('Each partner answers separately by picking a name. Guess both for up to 200.', 'हर साथी अलग से एक नाम चुनता है। दोनों का सही अंदाज़ा = 200 तक।', 'Har partner alag se ek naam chunta hai. Dono sahi guess = 200 tak.') : tr('The star types a short answer. Everyone else guesses it.', 'स्टार छोटा जवाब लिखता है। बाकी अंदाज़ा लगाते हैं।', 'Star short jawab likhta hai. Baaki guess karte hain.')}</p>
        </div>
      )}
      {isM7 && <M7Setup gameId={gameId} snap={snap} onChange={setM7} />}
      {gameId === 'quiz' && (
        <label className="block mt-4"><span className="eyebrow">{tr('Category (optional)', 'श्रेणी (वैकल्पिक)', 'Category (optional)')}</span>
          <input className="input mt-2" value={category} onChange={e => setCategory(e.target.value)} placeholder={tr('Any', 'कोई भी', 'Koi bhi')} data-testid="input-quiz-category" /></label>
      )}
      {gameId === 'poker' && (
        <div className="mt-4">
          <Toggle on={useBlinds} set={setUseBlinds} label={tr('Blind levels', 'ब्लाइंड स्तर', 'Blind levels')} id="blinds" />
          {useBlinds && (
            <div className="mt-3 flex flex-col gap-2">
              {blinds.map((b, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <span className="faint w-5 text-sm">{i + 1}</span>
                  {(['small', 'big', 'seconds'] as const).map(k => (
                    <input key={k} className="input !min-h-[40px] !px-3 !text-[15px]" inputMode="numeric" aria-label={k} value={b[k]} data-testid={`input-blind-${i}-${k}`}
                      onChange={e => setBlinds(bs => bs.map((x, j) => j === i ? { ...x, [k]: Number(e.target.value.replace(/\D/g, '')) || 0 } : x))} />
                  ))}
                  <button className="btn btn-ghost btn-sm !px-2.5" disabled={blinds.length <= 1} onClick={() => setBlinds(bs => bs.filter((_, j) => j !== i))} data-testid={`button-remove-blind-${i}`}>−</button>
                </div>
              ))}
              <div className="faint text-[12px]">{tr('small · big · seconds', 'छोटा · बड़ा · सेकंड', 'small · big · seconds')}</div>
              <button className="chip self-start" onClick={() => setBlinds(bs => [...bs, { ...bs[bs.length - 1]!, small: bs[bs.length - 1]!.small * 2, big: bs[bs.length - 1]!.big * 2 }])} data-testid="button-add-blind">+ {tr('Level', 'स्तर')}</button>
            </div>
          )}
        </div>
      )}
      {(gameId === 'poker' || gameId === 'teenpatti') && <p className="faint text-[12px] mt-3">{tr('Points only. Use real cards at the table; nothing here is dealt.', 'सिर्फ़ अंक। पत्ते असली बाँटें; यहाँ कुछ नहीं बँटता।', 'Sirf points. Patte asli baanto; yahan kuch deal nahi hota.')}</p>}
      {!ok && <p className="mt-4 text-sm font-semibold" style={{ color: 'var(--amber)' }}>{t('needPlayers')} {g.min === g.max ? g.min : `${g.min}–${g.max}`} {t('playersShort')} · {n}</p>}
      <button className="btn btn-primary w-full mt-5" disabled={!setupOk || busy} onClick={() => void start()} data-testid="button-start-game">{t('start')} · {gameName(gameId, lang)}</button>
      {packErr && <p className="text-sm mt-2" style={{ color: 'var(--amber)' }} data-testid="text-pack-error">{packErr === 'mismatch' ? tr('This pack is for another game or level.', 'यह पैक किसी और खेल या स्तर का है।', 'Yeh pack kisi aur game ya level ka hai.') : tr('That pack link is not available.', 'यह पैक लिंक उपलब्ध नहीं।', 'Yeh pack link available nahi.')}</p>}
      <BrowserPackChoice gameId={gameId} familyOnly={occ.familyOnly} onToken={setPackLink} />
      {packMeta && !packErr && <p className="text-sm mt-2" style={{ color: 'var(--green)' }} data-testid="text-pack-ok">{String(packMeta.name ?? '')} · {String(packMeta.lang ?? '')}</p>}
      {!bigFocus && <BiggerStart snap={snap} dispatch={dispatch} packToken={packLink} setPackToken={setPackLink} />}
    </section>
  );
}

type KitnaCategory = 'birthday' | 'couple' | 'bride-groom' | 'best-friends' | 'family';
const KITNA_CATEGORIES: [KitnaCategory, string, string, string][] = [
  ['birthday', 'Birthday', 'जन्मदिन', 'Birthday'], ['couple', 'Couple', 'कपल', 'Couple'], ['bride-groom', 'Bride & groom', 'दूल्हा–दुल्हन', 'Dulha–Dulhan'],
  ['best-friends', 'Best friends', 'पक्के दोस्त', 'Best friends'], ['family', 'Family', 'परिवार', 'Family'],
];

function Stepper({ label, value, set, min, max, step, id }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step: number; id: string }) {
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <div className="flex items-center gap-2 mt-2">
        <button className="btn btn-ghost btn-sm !px-0 w-9" onClick={() => set(Math.max(min, value - step))} disabled={value <= min} data-testid={`button-${id}-down`}>−</button>
        <span className="font-display text-xl font-bold min-w-12 text-center tabular-nums" data-testid={`text-${id}`}>{value}</span>
        <button className="btn btn-ghost btn-sm !px-0 w-9" onClick={() => set(Math.min(max, value + step))} disabled={value >= max} data-testid={`button-${id}-up`}>+</button>
      </div>
    </div>
  );
}

function Buzzer({ snap, dispatch, table, isHost }: { snap: PartyRoomSnapshot; dispatch: Dispatch; table: boolean; isHost: boolean }) {
  const { t } = useT();
  const who = snap.players.find(p => p.id === snap.buzzer);
  return (
    <section className="card p-5 flex flex-col items-center text-center" data-testid="section-buzzer">
      <div className="eyebrow self-start">{t('buzzer')}</div>
      {who ? (
        <div className="pop my-3 flex flex-col items-center" key={who.id}>
          <Avatar p={who} size={84} />
          <div className="font-display text-3xl font-extrabold mt-2" data-testid="text-buzzer-winner">{who.name}</div>
          <div className="muted">{t('buzzedFirst')}</div>
        </div>
      ) : <p className="muted mt-1 mb-4">{t('buzzerReady')}</p>}
      {!table && !who && <button className="buzz font-display text-4xl font-extrabold" onClick={() => { navigator.vibrate?.(30); void dispatch({ type: 'buzz' }); }} data-testid="button-buzz">{t('buzz')}</button>}
      {isHost && who && <button className="btn btn-amber mt-2" onClick={() => void dispatch({ type: 'resetBuzzer' })} data-testid="button-reset-buzzer"><RefreshCw size={16} /> {t('resetBuzzer')}</button>}
    </section>
  );
}

function Players({ snap, dispatch, isHost }: { snap: PartyRoomSnapshot; dispatch: Dispatch; isHost: boolean }) {
  const { t } = useT();
  const tr = useTr();
  const [target, setTarget] = useState<RoomPlayer | null>(null);
  const crownId = useOccasionSetup(snap.players).setup.crownId;
  const [removing, setRemoving] = useState<RoomPlayer | null>(null);
  const game = snap.game as { gameId?: string; phase?: string } | null;
  const live = !!game && game.phase !== 'results';
  const writing = live && ['jhootha', 'punchline', 'kitna'].includes(game?.gameId ?? '');
  const removeBody = !live
    ? tr('They lose this seat now. Scores from finished rounds stay. They can rejoin with a new seat—this is not a ban.', 'उनकी सीट अभी हटेगी। पूरे हुए राउंड के अंक रहेंगे। वे नई सीट से फिर जुड़ सकते हैं—यह बैन नहीं है।', 'Unki seat abhi hategi. Finished rounds ke points rahenge. Woh nayi seat se dobara jud sakte hain—yeh ban nahi hai.')
    : writing
      ? tr('They leave this game safely and their answers and votes are dropped. If they are a star, or fewer than 3 players remain, the game ends and points already earned are kept. They can rejoin with a new seat—this is not a ban.', 'वे इस खेल से हटेंगे और उनके जवाब व वोट हटेंगे। अगर वे स्टार हैं या 3 से कम खिलाड़ी बचते हैं, तो खेल ख़त्म होगा और कमाए अंक रहेंगे। वे नई सीट से फिर जुड़ सकते हैं—यह बैन नहीं है।', 'Woh is game se hatenge aur unke jawab aur votes hatenge. Agar woh star hain ya 3 se kam players bachte hain, toh game khatam aur kamaye points rahenge. Nayi seat se dobara jud sakte hain—yeh ban nahi hai.')
      : tr('The current round ends now without scoring. Scores from finished rounds stay. They can rejoin with a new seat—this is not a ban.', 'मौजूदा राउंड अभी बिना अंक के ख़त्म होगा। पूरे हुए राउंड के अंक रहेंगे। वे नई सीट से फिर जुड़ सकते हैं—यह बैन नहीं है।', 'Current round abhi bina scoring ke khatam hoga. Finished rounds ke points rahenge. Nayi seat se dobara jud sakte hain—yeh ban nahi hai.');
  return (
    <section className="card p-5" data-testid="section-players">
      <div className="eyebrow">{t('players')} · {snap.players.length}</div>
      <ul className="mt-3 flex flex-col gap-1">
        {snap.players.map(p => {
          const on = snap.connected.includes(p.id);
          return (
            <li key={p.id} className="flex items-center gap-3 py-1.5" data-testid={`row-player-${p.id}`}>
              <span className="relative"><Avatar p={p} size={40} away={!on} />{p.id === crownId && <Crown size={16} className="absolute -top-2 -right-1" style={{ color: 'var(--amber)' }} aria-label="birthday star" data-testid={`icon-crown-${p.id}`} />}</span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate" style={{ opacity: on ? 1 : 0.55 }}>
                  {p.name}{p.id === snap.you && <span className="faint text-sm"> · {t('you')}</span>}
                </div>
                <div className="text-[12px] flex gap-2">
                  {p.id === snap.hostId && <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--amber)' }}><Crown size={12} /> {t('host')}</span>}
                  {!on && <span className="faint">{t('away')}</span>}
                </div>
              </div>
              {isHost && p.id !== snap.you && <button className="btn btn-ghost btn-sm" onClick={() => setTarget(p)} data-testid={`button-handover-${p.id}`}><Crown size={14} /> {t('makeHost')}</button>}
              {isHost && p.id !== snap.you && <button className="btn btn-danger btn-sm !px-2.5" onClick={() => setRemoving(p)} aria-label={`${tr('Remove', 'हटाएँ', 'Hatao')} ${p.name}`} data-testid={`button-remove-player-${p.id}`}><UserMinus size={14} /></button>}
            </li>
          );
        })}
      </ul>
      <Confirm open={!!target} title={`${t('handoverConfirm')} ${target?.name ?? ''}?`} confirmLabel={t('makeHost')}
        onCancel={() => setTarget(null)} onConfirm={() => { if (target) void dispatch({ type: 'handover', targetId: target.id }); setTarget(null); }} />
      <Confirm open={!!removing} danger title={`${tr('Remove', 'हटाएँ', 'Hatao')} ${removing?.name ?? ''}?`} body={removeBody} confirmLabel={tr('Remove player', 'खिलाड़ी हटाएँ', 'Player hatao')}
        onCancel={() => setRemoving(null)} onConfirm={() => { if (removing) void dispatch({ type: 'removePlayer', targetId: removing.id }); setRemoving(null); }} />
    </section>
  );
}

function Leaderboard({ snap }: { snap: PartyRoomSnapshot }) {
  const { t, lang } = useT();
  const tr = useTr();
  const[selected,setSelected]=useState('');
  const nightIds=[...new Set(snap.ledger.map(r=>r.nightId).filter((id):id is string=>!!id))];
  const viewed=useMemo(()=>({...snap,nightId:selected||snap.nightId}),[snap,selected]);
  const totals = useMemo(() => tonightTotals(viewed), [viewed]);
  const rowsLedger = useMemo(() => tonightRows(viewed), [viewed]);
  const rows = useMemo(() => leaderboardPeople(viewed).map(p => ({ p, s: totals.points[p.id] ?? 0, w: totals.wins[p.id] ?? 0 })).sort((a, b) => b.s - a.s || b.w - a.w), [viewed, totals]);
  const top = rows[0]?.s ?? 0;
  return (
    <section className="card p-5" data-testid="section-leaderboard">
      <div className="eyebrow">{tr('Tonight', 'आज रात', 'Aaj raat')} · {t('leaderboard')}</div>
      {nightIds.some(id=>id!==snap.nightId)&&<label className="block mt-3 text-sm">{tr('Past nights','पिछली रातें','Pichhli raatein')}
        <select className="input mt-1" value={selected} onChange={e=>setSelected(e.target.value)}>
          <option value="">{tr('Tonight','आज रात','Aaj raat')}</option>
          {nightIds.filter(id=>id!==snap.nightId).map((id,i)=><option key={id} value={id}>{i+1} · {new Date(snap.ledger.find(r=>r.nightId===id)?.at??0).toLocaleDateString()}</option>)}
        </select>
      </label>}
      {rowsLedger.length === 0 ? <p className="muted mt-3">{t('noScores')}</p> : (
        <>
          {totals.scored > 0 && <ol className="mt-3 flex flex-col gap-2">
            {rows.map(({ p, s, w }, i) => (
              <li key={p.id} className="flex items-center gap-3" data-testid={`row-score-${p.id}`}>
                <span className="font-display font-bold w-6 text-center" style={{ color: i === 0 && s > 0 ? 'var(--amber)' : 'var(--faint)' }}>{i + 1}</span>
                <Avatar p={p} size={34} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{p.name}{w > 0 && <span className="faint text-[12px]"> · {w} {tr('wins', 'जीत', 'wins')}</span>}</div>
                  <div className="h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: 'var(--raised)' }}>
                    <div className="h-full rounded-full origin-left" style={{ width: '100%', transform: `scaleX(${top ? Math.max(0, s) / top : 0})`, background: 'linear-gradient(90deg, var(--violet), var(--pink))', transition: 'transform .6s cubic-bezier(.2,.8,.2,1)' }} />
                  </div>
                </div>
                <span className="font-display text-xl font-bold tabular-nums">{s}</span>
              </li>
            ))}
          </ol>}
          <p className="faint text-[12px] mt-3">{tr('Tonight points per game. Raw game scores stay in each game and are not added up here.', 'हर खेल के आज रात के अंक। कच्चे स्कोर अपने खेल में रहते हैं, यहाँ नहीं जुड़ते।', 'Har game ke Tonight points. Raw game scores apne game mein rehte hain, yahan add nahi hote.')}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {rowsLedger.map((r, i) => {
              const part = totals.participationOnly.includes(r.roundId);
              const legacy = totals.legacy.includes(r.roundId);
              return <span key={r.roundId} className="chip !min-h-[26px] !text-[11px]" data-testid={`chip-round-${r.roundId}`} style={part ? { borderColor: 'var(--amber)' } : undefined}>{i + 1}. {gameName(r.gameId, lang)}{part && ` · ${legacy ? tr('Legacy', 'पुराना', 'Legacy') + ' · ' : ''}${tr('+1 participation, no victory', '+1 भागीदारी, जीत नहीं', '+1 participation, no victory')}`}</span>;
            })}
          </div>
          {totals.participationOnly.length > 0 && <p className="faint text-[12px] mt-2" data-testid="text-participation-only">{tr('Participation games give +1 Tonight point to each member who played, never a victory. Legacy marks older results saved without placements.', 'भागीदारी वाले खेल में हर खेलने वाले को आज रात +1 अंक मिलता है, जीत कभी नहीं। "पुराना" यानी पहले सेव हुए नतीजे।', 'Participation games mein har khelne wale ko Tonight +1 point milta hai, victory kabhi nahi. Legacy matlab purane saved results.')}</p>}
        </>
      )}
    </section>
  );
}

function Invite({ code }: { code: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${import.meta.env.BASE_URL}?code=${code}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard blocked */ } };
  return (
    <section className="card p-5 flex flex-col sm:flex-row gap-5 items-center" data-testid="section-invite">
      <Suspense fallback={<div className="skeleton w-[168px] h-[168px]" />}><QrCode text={link} /></Suspense>
      <div className="flex-1 min-w-0 text-center sm:text-left">
        <div className="eyebrow">{t('invite')}</div>
        <div className="font-display text-5xl font-extrabold tracking-[.15em] grad-text mt-1">{code}</div>
        <div className="faint text-sm break-all mt-1" data-testid="text-share-link">{link}</div>
        <div className="flex gap-2 mt-3 justify-center sm:justify-start">
          <button className="btn btn-ghost btn-sm" onClick={() => void copy()} data-testid="button-copy-link">{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t('copied') : t('copyLink')}</button>
          {'share' in navigator && <button className="btn btn-ghost btn-sm" onClick={() => void navigator.share({ title: 'Party Night', url: link }).catch(() => undefined)} data-testid="button-share"><Share2 size={15} /> {t('share')}</button>}
        </div>
      </div>
    </section>
  );
}

function MuteToggle() {
  const muted = useMuted();
  return <button className="chip" data-on={!muted} onClick={() => setMuted(!muted)} aria-pressed={!muted} aria-label={muted ? 'Unmute voice' : 'Mute voice'} data-testid="button-toggle-mute">{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>;
}

function TvLink({ code }: { code: string }) {
  const tr = useTr();
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${import.meta.env.BASE_URL}tv/${code}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard blocked */ } };
  return (
    <section className="card p-5" data-testid="section-tv-link">
      <div className="eyebrow flex items-center gap-1.5"><Tv size={13} style={{ color: 'var(--cyan)' }} /> {tr('Show on TV', 'टीवी पर दिखाएँ', 'TV pe dikhao')}</div>
      <p className="muted mt-2 text-[15px]">{tr('Open this link in the TV or laptop browser. It shows the lobby, timers, reveals and scores—never secret words, roles or drafts. Nothing is cast automatically.', 'यह लिंक टीवी या लैपटॉप ब्राउज़र में खोलें। इसमें लॉबी, टाइमर, खुलासे और स्कोर दिखते हैं—गुप्त शब्द, भूमिका या ड्राफ़्ट कभी नहीं। कुछ भी अपने-आप कास्ट नहीं होता।', 'Yeh link TV ya laptop browser mein kholo. Isme lobby, timer, reveals aur scores dikhte hain—secret words, roles ya drafts kabhi nahi. Kuch bhi auto-cast nahi hota.')}</p>
      <div className="faint text-sm break-all mt-2" data-testid="text-tv-link">{link}</div>
      <div className="flex gap-2 mt-3 flex-wrap">
        <a href={link} target="_blank" rel="noopener" className="btn btn-ghost btn-sm" data-testid="link-open-tv"><Tv size={14} /> {tr('Open TV view', 'टीवी व्यू खोलें', 'TV view kholo')}</a>
        <button className="btn btn-ghost btn-sm" onClick={() => void copy()} data-testid="button-copy-tv-link">{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? tr('Copied', 'कॉपी हुआ', 'Copy ho gaya') : tr('Copy link', 'लिंक कॉपी', 'Link copy')}</button>
      </div>
    </section>
  );
}

/** Packs saved in this browser (not the app): picking one creates a share capability and fills the room pack. */
function BrowserPackChoice({ gameId, familyOnly, onToken }: { gameId: string; familyOnly: boolean; onToken: (t: string) => void }) {
  const tr = useTr();
  const lib = useBrowserPacks();
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const mine = lib.packs.filter(p => p.gameId === gameId && (!familyOnly || p.level === 'family'));
  if (!mine.length) return null;
  return <div className="mt-3" data-testid="section-browser-packs">
    <div className="eyebrow">{tr('Packs saved in this browser', 'इस ब्राउज़र में सहेजे पैक', 'Is browser ke saved packs')}</div>
    <div className="flex flex-wrap gap-1.5 mt-1">{mine.map(p => <button key={p.id} className="chip" disabled={!!busy} data-testid={`button-browser-pack-${p.id}`}
      onClick={async () => { setBusy(p.id); setErr(null); try { onToken(await lib.shareToken(p.id)); } catch (e) { setErr(errText(e, tr('Could not use this pack. Try again.', 'यह पैक नहीं चला। फिर कोशिश करें।', 'Yeh pack nahi chala. Phir try karo.'))); } finally { setBusy(null); } }}>{p.name} · {p.lang}</button>)}</div>
    {err && <p className="text-sm mt-1" style={{ color: 'var(--red)' }}>{err}</p>}
  </div>;
}
