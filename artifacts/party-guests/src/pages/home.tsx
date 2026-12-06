import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'wouter';
import { ArrowRight, LogOut, Play, Sparkles } from 'lucide-react';
import { getGetRoomRosterQueryKey, useCreatePartyRoom, useGetRoomRoster, useJoinPartyRoom, type RoomPlayer } from '@workspace/api-client-react';
import { errorStatus } from '@/lib/seats';
import { useTr } from '@/lib/i18n';
import { deviceId, usePartyContext } from '@/lib/party-bridge';
import { useProfileSession } from '@/lib/profile-auth';
import { useGuestProfile } from '@/components/profile-card';
import { Link } from 'wouter';
import { SeatPicker } from '@/components/seat-picker';
import { AVATARS, errorText, forgetSeat, getSeat, listSeats, normCode, saveSeat, type SavedSeat } from '@/lib/seats';
import { useT } from '@/lib/i18n';
import { Avatar, Confirm } from '@/components/bits';
import { LangSwitch } from '@/components/lang-switch';

export default function Home() {
  const { t } = useT();
  const [, go] = useLocation();
  const initialCode = normCode(new URLSearchParams(location.search).get('code') ?? '');
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState(() => localStorage.getItem('pn-name') ?? '');
  const [emoji, setEmoji] = useState(() => localStorage.getItem('pn-emoji') ?? AVATARS[0]!);
  const [mode, setMode] = useState<'join' | 'create'>(initialCode ? 'join' : 'join');
  const [error, setError] = useState('');
  const [seats, setSeats] = useState<SavedSeat[]>(listSeats);
  const [leaving, setLeaving] = useState<SavedSeat | null>(null);

  // Lineup hand-off from the app: a saved seat for ?code= resumes that room directly (same room, next game).
  useEffect(() => {
    if (!initialCode || !getSeat(initialCode)) return;
    const q = new URLSearchParams(location.search); q.delete('code');
    const rest = q.toString();
    go(`/room/${initialCode}${rest ? `?${rest}` : ''}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tr = useTr();
  const party = usePartyContext();
  const [personId, setPersonId] = useState<string | null>(null);
  const [addSelf, setAddSelf] = useState(false);
  const cNorm = normCode(code);
  const rosterQ = useGetRoomRoster(cNorm, { query: { enabled: mode === 'join' && cNorm.length >= 4 && !getSeat(cNorm), refetchInterval: 5000, retry: 0, queryKey: getGetRoomRosterQueryKey(cNorm) } });
  const joinRoster = mode === 'join' ? rosterQ.data : undefined;
  const pickList: RoomPlayer[] = mode === 'create' ? party?.roster ?? [] : joinRoster?.players ?? [];
  const occupied = mode === 'join' ? joinRoster?.occupied ?? [] : [];
  const full = !!joinRoster && joinRoster.occupied.length >= joinRoster.maxPlayers;
  const locked = !!joinRoster?.locked;
  // Drop a selection that became occupied (another phone took it first).
  useEffect(() => { if (personId && occupied.includes(personId)) { setPersonId(null); setError(tr('Someone just took that seat. Pick another or add yourself.', 'वह सीट अभी किसी ने ले ली। दूसरी चुनें या ख़ुद को जोड़ें।', 'Woh seat abhi kisi ne le li. Doosri chuno ya khud ko add karo.')); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [occupied.join(','), personId]);
  const pick = (p: RoomPlayer) => { setPersonId(p.id); setAddSelf(false); setName(p.name); if (p.emoji) setEmoji(p.emoji); setError(''); };
  const session = useProfileSession();
  const profile = useGuestProfile(party?.kidsMode||joinRoster?.kidsMode ? null : session);
  // Prefill future name/emoji from the signed-in profile, once, without overriding a seat pick.
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !profile.data) return;
    prefilled.current = true;
    if (!personId) { setName(profile.data.name); if (profile.data.emoji) setEmoji(profile.data.emoji); }
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [profile.data]);
  const create = useCreatePartyRoom();
  const join = useJoinPartyRoom();
  const busy = create.isPending || join.isPending;

  const done = (c: { code: string; token: string; seatId: string }) => {
    saveSeat({ ...c, name: name.trim(), emoji, savedAt: Date.now() });
    console.info('[Party Night analytics]',mode==='create'?'room_created':'guest_joined',{mode:'room'});
    localStorage.setItem('pn-name', name.trim()); localStorage.setItem('pn-emoji', emoji);
    const game=new URLSearchParams(location.search).get('game');
    go(`/room/${normCode(c.code)}${game?`?game=${encodeURIComponent(game)}`:''}`);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault(); setError('');
    const n = name.trim();
    if (!n || n.length > 30) { setError(t('yourName') + ': 1–30'); return; }
    const pid = personId ?? undefined;
    const dev = deviceId() || undefined;
    const seatFail = (err: unknown) => {
      const st = errorStatus(err);
      if (st === 409) { setPersonId(null); void rosterQ.refetch(); setError(tr('That seat was just taken on another phone. Pick another or add yourself.', 'वह सीट दूसरे फ़ोन पर ले ली गई। दूसरी चुनें या ख़ुद को जोड़ें।', 'Woh seat doosre phone pe le li gayi. Doosri chuno ya khud ko add karo.')); return; }
      if (st === 423) { setError(tr('The host has locked this room.', 'होस्ट ने यह रूम लॉक कर दिया है।', 'Host ne room lock kar diya hai.')); return; }
      setError(errorText(err));
    };
    if (mode === 'create') { create.mutate({ data: { name: n, emoji, personId: pid, deviceId: dev, ...(party ? { roster: party.roster, nightId: party.nightId ?? undefined, kidsMode: party.kidsMode } : {}) } }, { onSuccess: done, onError: seatFail }); return; }
    const c = normCode(code);
    if (!c) { setError(t('roomCode')); return; }
    if (getSeat(c)) { go(`/room/${c}`); return; }
    if (locked) { setError(tr('The host has locked this room.', 'होस्ट ने यह रूम लॉक कर दिया है।', 'Host ne room lock kar diya hai.')); return; }
    if (full) { setError(tr('This room is full.', 'यह रूम भर गया है।', 'Room full hai.')); return; }
    join.mutate({ code: c, data: { name: n, emoji, personId: pid, deviceId: dev } }, { onSuccess: done, onError: seatFail });
  };

  return (
    <main className="mx-auto max-w-lg px-5 pt-6 pb-16 min-h-[100dvh]">
      <header className="flex items-center justify-between rise">
        <span className="font-display text-lg font-bold">Party <span className="grad-text">Night</span></span>
        <LangSwitch />
      </header>

      <section className="mt-10 rise" style={{ animationDelay: '60ms' }}>
        <h1 className="font-display text-[52px] leading-[0.95] font-extrabold tracking-tight">
          Aaja,<br /><span className="grad-text">khel shuru.</span>
        </h1>
        <p className="muted mt-3 text-lg">{t('tagline')}</p>
      </section>

      {seats.length > 0 && (
        <section className="mt-8 rise" style={{ animationDelay: '120ms' }}>
          <div className="eyebrow mb-2">{t('yourRooms')}</div>
          <div className="flex flex-col gap-2">
            {seats.map(s => (
              <div key={s.code} className="raised flex items-center gap-3 p-3" data-testid={`card-seat-${s.code}`}>
                <Avatar p={{ emoji: s.emoji, color: '#EC4899' }} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="font-display text-xl font-bold tracking-widest">{s.code}</div>
                  <div className="faint text-sm truncate">{s.name}</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setLeaving(s)} data-testid={`button-leave-${s.code}`} aria-label={t('leave')}><LogOut size={15} /></button>
                <button className="btn btn-primary btn-sm" onClick={() => go(`/room/${s.code}`)} data-testid={`button-resume-${s.code}`}><Play size={15} /> {t('resume')}</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <form onSubmit={submit} className="card mt-8 p-5 rise" style={{ animationDelay: '180ms' }}>
        <div className="flex gap-2 p-1 rounded-full" style={{ background: 'var(--raised)' }}>
          {(['join', 'create'] as const).map(m => (
            <button type="button" key={m} onClick={() => { setMode(m); setError(''); setPersonId(null); setAddSelf(false); }} data-testid={`tab-${m}`}
              className="flex-1 min-h-[42px] rounded-full font-display font-bold transition-colors"
              style={{ background: mode === m ? 'var(--surface)' : 'transparent', color: mode === m ? 'var(--text)' : 'var(--faint)' }}>
              {m === 'join' ? t('joinRoom') : t('createRoom')}
            </button>
          ))}
        </div>

        {mode === 'join' && (
          <label className="block mt-5">
            <span className="eyebrow">{t('roomCode')}</span>
            <input className="input code-input mt-2" value={code} onChange={e => setCode(normCode(e.target.value).slice(0, 8))} autoCapitalize="characters" autoComplete="off" inputMode="text" placeholder="ABCD" data-testid="input-code" />
          </label>
        )}
        {mode === 'join' && cNorm.length >= 4 && rosterQ.isLoading && <div className="skeleton h-24 mt-5" />}
        {mode === 'join' && joinRoster && (locked || full) && <p className="mt-4 text-[15px] font-semibold" style={{ color: 'var(--amber)' }} data-testid="text-room-closed">{locked ? tr('The host has locked this room.', 'होस्ट ने यह रूम लॉक कर दिया है।', 'Host ne room lock kar diya hai.') : `${tr('This room is full.', 'यह रूम भर गया है।', 'Room full hai.')} ${joinRoster.occupied.length}/${joinRoster.maxPlayers}`}</p>}
        {mode === 'create' && !party && <p className="faint text-[13px] mt-4" data-testid="text-no-roster">{tr('No party list from the app. Just add yourself below.', 'ऐप से पार्टी सूची नहीं मिली। नीचे ख़ुद को जोड़ें।', 'App se party list nahi mili. Neeche khud ko add karo.')}</p>}
        {pickList.length > 0 && <SeatPicker players={pickList} occupied={occupied} selected={personId} addSelf={addSelf}
          onPick={pick} onAddSelf={() => { setPersonId(null); setAddSelf(true); setError(''); }} />}
        {(pickList.length === 0 || addSelf) && <>
        <label className="block mt-5">
          <span className="eyebrow">{t('yourName')}</span>
          <input className="input mt-2" value={name} maxLength={30} onChange={e => setName(e.target.value)} placeholder="Riya" autoComplete="nickname" data-testid="input-name" />
        </label>
        <div className="mt-5">
          <span className="eyebrow">{t('pickAvatar')}</span>
          <div className="grid grid-cols-8 gap-2 mt-2">
            {AVATARS.map(a => (
              <button type="button" key={a} onClick={() => setEmoji(a)} data-testid={`button-avatar-${a}`} aria-pressed={emoji === a}
                className="aspect-square rounded-2xl text-2xl grid place-items-center transition-transform"
                style={{ background: emoji === a ? 'rgba(236,72,153,.2)' : 'var(--raised)', boxShadow: emoji === a ? 'inset 0 0 0 2px var(--pink)' : 'none', transform: emoji === a ? 'scale(1.08)' : 'none' }}>
                {a}
              </button>
            ))}
          </div>
        </div>
        </>}
        {error && <p className="mt-4 text-[15px] font-semibold" style={{ color: 'var(--red)' }} data-testid="text-error">{error}</p>}
        <button className="btn btn-primary w-full mt-6" disabled={busy || (pickList.length > 0 && !personId && !addSelf) || (mode === 'join' && (locked || full))} data-testid="button-submit">
          {mode === 'join' ? <>{t('join')} <ArrowRight size={18} /></> : <><Sparkles size={18} /> {t('create')}</>}
        </button>
      </form>

      {!party?.kidsMode&&!joinRoster?.kidsMode && (
        <div className="mt-6 text-center" data-testid="section-home-profile">
          {profile.isError && <p className="text-[14px] font-semibold" style={{ color: 'var(--red)' }} role="alert">{tr('Could not load your profile. You can still join as a guest.', 'प्रोफ़ाइल लोड नहीं हुई। मेहमान की तरह जुड़ सकते हैं।', 'Profile load nahi hui. Guest ki tarah jud sakte ho.')}</p>}
          <Link href="/profile" className="btn btn-ghost btn-sm" data-testid="link-profile">{session ? tr('My profile', 'मेरी प्रोफ़ाइल', 'Meri profile') : tr('Save my profile', 'मेरी प्रोफ़ाइल सहेजें', 'Meri profile save karo')}</Link>
        </div>
      )}
      {import.meta.env.DEV && <div className="mt-3 text-center"><Link href="/dev" className="faint text-[13px] underline" data-testid="link-dev">Developer helpers</Link></div>}
      <Confirm open={!!leaving} title={`${t('leave')} ${leaving?.code ?? ''}?`} body={t('leaveConfirm')} confirmLabel={t('confirm')} danger
        onCancel={() => setLeaving(null)}
        onConfirm={() => { if (leaving) forgetSeat(leaving.code); setSeats(listSeats()); setLeaving(null); }} />
    </main>
  );
}
