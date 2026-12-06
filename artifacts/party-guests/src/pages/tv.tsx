import { lazy, Suspense, useCallback,useEffect, useMemo,useRef, useState } from 'react';
import { Crown, RefreshCw, Tv } from 'lucide-react';
import { useGetTvRoom, getGetTvRoomQueryKey, type PartyRoomSnapshot } from '@workspace/api-client-react';
import type { Dispatch, LiveLink, SocketStatus,StrokeEvent } from '@/hooks/use-room';
import { normCode } from '@/lib/seats';
import { gameName, useT, useTr } from '@/lib/i18n';
import{tonightTotals,leaderboardPeople}from'@/lib/tonight';
import { Avatar } from '@/components/bits';

const GamePanel = lazy(() => import('@/games/game-panel'));
const QrCode = lazy(() => import('@/components/qr'));

/** TV never acts: every dispatch is refused locally. */
const noDispatch: Dispatch = async () => false;

/** Read-only public socket. Ignores any frame that is not a table-projection snapshot. */
function useTvSocket(code: string) {
  const subs=useRef(new Set<(e:StrokeEvent)=>void>());
  const [epoch,setEpoch]=useState(0);
  const onStroke=useCallback((callback:(e:StrokeEvent)=>void)=>{subs.current.add(callback);return()=>{subs.current.delete(callback);};},[]);
  const [snap, setSnap] = useState<PartyRoomSnapshot | null>(null);
  const [status, setStatus] = useState<SocketStatus>('connecting');
  useEffect(() => {
    let ws: WebSocket | null = null, attempt = 0, dead = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const connect = () => {
      if (dead) return;
      try { ws = new WebSocket(`${proto}//${location.host}/api/rooms-api/rooms/${encodeURIComponent(code)}/tv-socket`); } catch { schedule(); return; }
      ws.onopen = () => { attempt = 0; setStatus('open');setEpoch(n=>n+1); };
      ws.onmessage = ev => {
        try {
          if (typeof ev.data !== 'string' || ev.data.length > 2_000_000) return;
          const m = JSON.parse(ev.data) as { type?: string; projection?: string; data?: PartyRoomSnapshot;points?:StrokeEvent['points'];roundId?:string };
          if(m.type==='stroke'&&typeof m.roundId==='string'&&Array.isArray(m.points)&&m.points.length<=100&&m.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1))){
            for(const listener of subs.current)listener({roundId:m.roundId,points:m.points});return;
          }
          if (m.type !== 'snapshot' || m.projection !== 'table' || !m.data || !Array.isArray(m.data.players)) return;
          setSnap({ ...m.data, you: '' });
        } catch { /* ignore malformed frames */ }
      };
      ws.onclose = () => { ws = null; if (!dead) schedule(); };
      ws.onerror = () => { try { ws?.close(); } catch { /* noop */ } };
    };
    const schedule = () => {
      setStatus(navigator.onLine ? 'reconnecting' : 'offline');
      const delay = Math.min(15000, 600 * 2 ** attempt++) + Math.random() * 400;
      timer = setTimeout(connect, delay);
    };
    connect();
    return () => { dead = true; clearTimeout(timer); if (ws) { ws.onclose = null; ws.close(); } };
  }, [code]);
  return { snap, status,onStroke,epoch };
}

export default function TvPage({ params }: { params: { code: string } }) {
  const code = normCode(params.code);
  const { t, lang } = useT();
  const tr = useTr();
  const { snap: wsSnap, status,onStroke,epoch } = useTvSocket(code);
  const query = useGetTvRoom(code, { query: { queryKey: getGetTvRoomQueryKey(code), refetchInterval: status === 'open' ? false : 4000, retry: 1 } });
  const snap = useMemo<PartyRoomSnapshot | null>(() => {
    const s = (status==='open'?wsSnap??query.data:query.data??wsSnap)??null;
    return s ? { ...s, you: '' } : null;
  }, [wsSnap, query.data,status]);
  const live = useMemo<LiveLink>(() => ({ sendStroke: () => false,onStroke,epoch,status }), [status,onStroke,epoch]);
  const joinUrl = `${location.origin}${import.meta.env.BASE_URL}?code=${code}`;

  useEffect(() => { document.title = `Party Night TV · ${code}`; }, [code]);

  if (!snap) {
    if (query.isError) {
      const missing = (query.error as { status?: number } | null)?.status === 404;
      return (
        <main className="min-h-[100dvh] grid place-items-center p-8 text-center">
          <div className="card p-10 max-w-lg rise">
            <Tv className="mx-auto" size={40} style={{ color: 'var(--red)' }} />
            <h1 className="font-display text-3xl font-extrabold mt-4">{missing ? t('roomGone') : t('loadError')}</h1>
            <p className="muted mt-2">{code}</p>
            <button className="btn btn-ghost mt-6" onClick={() => void query.refetch()} data-testid="button-tv-retry"><RefreshCw size={16} /> {t('retry')}</button>
          </div>
        </main>
      );
    }
    return <main className="min-h-[100dvh] p-8 grid gap-6 lg:grid-cols-[1fr_380px]"><div className="skeleton min-h-[60vh]" /><div className="skeleton min-h-[60vh]" /></main>;
  }

  const totals=tonightTotals(snap).points;
  const board = leaderboardPeople(snap).map(p => ({ p, s: totals[p.id] ?? 0 })).sort((a, b) => b.s - a.s);
  const gameId = (snap.game as { gameId?: string } | null)?.gameId;

  return (
    <main className="min-h-[100dvh] px-6 py-6 lg:px-10 lg:py-8" data-testid="page-tv">
      <header className="flex items-center gap-4 mb-6">
        <div className="font-display text-2xl font-extrabold grad-text">Party Night</div>
        <span className="chip !min-h-[30px]"><Tv size={14} /> {tr('TV view · read-only', 'टीवी व्यू · सिर्फ़ देखने के लिए', 'TV view · sirf dekhne ke liye')}</span>
        <div className="flex-1" />
        <span className="chip !min-h-[30px]" data-testid="status-tv">
          <span className={`w-2 h-2 rounded-full ${status === 'open' ? '' : 'pulse-dot'}`} style={{ background: status === 'open' ? 'var(--green)' : status === 'offline' ? 'var(--red)' : 'var(--amber)' }} />
          {status === 'open' ? t('live') : status === 'offline' ? t('offline') : t('reconnecting')}
        </span>
      </header>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px] items-start">
        <section className="min-w-0">
          {snap.game ? (
            <Suspense fallback={<div className="skeleton h-[50vh]" />}>
              <div className="text-[1.08rem]"><GamePanel snap={snap} dispatch={noDispatch} readOnly isHost={false} live={live} /></div>
            </Suspense>
          ) : (
            <div className="card p-10 text-center rise">
              <div className="eyebrow">{tr('Scan to join', 'जुड़ने के लिए स्कैन करें', 'Join karne ke liye scan karo')}</div>
              <div className="font-display text-[clamp(64px,12vw,160px)] font-extrabold tracking-[.18em] grad-text leading-none mt-2" data-testid="text-tv-code">{code}</div>
              <div className="flex justify-center mt-6"><Suspense fallback={<div className="skeleton w-[168px] h-[168px]" />}><div className="scale-125 origin-top"><QrCode text={joinUrl} /></div></Suspense></div>
              <p className="muted mt-12 break-all" data-testid="text-tv-join-url">{joinUrl}</p>
              <p className="font-display text-2xl font-bold mt-4">{t('waitingHost')}</p>
            </div>
          )}
        </section>
        <aside className="flex flex-col gap-5">
          {snap.game && (
            <div className="card p-5 flex items-center gap-4">
              <Suspense fallback={<div className="skeleton w-[168px] h-[168px]" />}><QrCode text={joinUrl} /></Suspense>
              <div className="min-w-0"><div className="eyebrow">{t('roomCode')}</div><div className="font-display text-4xl font-extrabold tracking-[.15em] grad-text">{code}</div>
                {gameId && <div className="muted text-sm mt-1">{gameName(gameId, lang)}</div>}</div>
            </div>
          )}
          <div className="card p-5" data-testid="section-tv-players">
            <div className="eyebrow">{t('players')} · {snap.players.length}</div>
            <ul className="mt-3 flex flex-col gap-2">
              {board.map(({ p, s }, i) => (
                <li key={p.id} className="flex items-center gap-3 rise" style={{ animationDelay: `${i * 40}ms` }} data-testid={`row-tv-player-${p.id}`}>
                  <Avatar p={p} size={40} away={!snap.connected.includes(p.id)} />
                  <span className="flex-1 min-w-0 truncate font-semibold text-lg">{p.name}</span>
                  {p.id === snap.hostId && <Crown size={14} style={{ color: 'var(--amber)' }} aria-label={t('host')} />}
                  {snap.ledger.length > 0 && <span className="font-display text-2xl font-bold tabular-nums" style={{ color: i === 0 && s > 0 ? 'var(--amber)' : undefined }}>{s}</span>}
                </li>
              ))}
            </ul>
            {snap.ledger.length > 0 && <div className="faint text-[12px] mt-3">{snap.ledger.length} {tr('games played tonight', 'खेल खेले गए', 'games khele')}</div>}
          </div>
        </aside>
      </div>
    </main>
  );
}
