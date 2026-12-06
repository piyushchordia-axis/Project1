import { useState, type ReactNode } from 'react';
import { Check, Crown, Send, Trophy, Vote } from 'lucide-react';
import type { PartyRoomSnapshot, RoomPlayer } from '@workspace/api-client-react';
import type { PartyView } from '../../../../packages/engine/src/party';
import type { Dispatch, LiveLink } from '@/hooks/use-room';
import { useT } from '@/lib/i18n';
import { Avatar, HoldSecret, SecretLine } from '@/components/bits';

export type Props = { snap: PartyRoomSnapshot; dispatch: Dispatch; readOnly: boolean; isHost: boolean; live: LiveLink };
export type Ctx = Props & { me: string; find: (id?: string | null) => RoomPlayer | undefined; act: (a: Record<string, unknown>) => Promise<boolean> };
export type V = PartyView;

export function Who({ p, label, big }: { p?: RoomPlayer; label?: string; big?: boolean }) {
  if (!p) return null;
  return (
    <div className="flex items-center gap-3 pop" key={p.id}>
      <Avatar p={p} size={big ? 64 : 44} />
      <div>{label && <div className="eyebrow">{label}</div>}<div className={`font-display font-bold ${big ? 'text-3xl' : 'text-xl'}`}>{p.name}</div></div>
    </div>
  );
}
export function Btn({ children, onClick, tone = 'primary', id, disabled }: { children: ReactNode; onClick: () => Promise<unknown> | void; tone?: 'primary' | 'ghost' | 'amber' | 'danger'; id: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button className={`btn btn-${tone} w-full`} disabled={busy || disabled} data-testid={id}
      onClick={async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } }}>{children}</button>
  );
}
export function Handoff({ c, current, revealed, secret }: { c: Ctx; current: string | null; revealed: string[]; secret: () => ReactNode }) {
  const { t } = useT();
  const mine = current === c.me && !c.readOnly;
  return (
    <div className="flex flex-col gap-4">
      <Progress players={c.snap.players} done={revealed} current={current} />
      {mine ? (
        <>
          <p className="font-display text-xl font-bold" style={{ color: 'var(--pink)' }}>{t('yourTurnCheck')}</p>
          <HoldSecret>{secret}</HoldSecret>
          <Btn id="button-acknowledge" onClick={() => c.act({ type: 'acknowledge', playerId: c.me })}><Check size={18} /> {t('gotIt')}</Btn>
        </>
      ) : <Waiting p={c.find(current)} text={t('toCheck')} />}
    </div>
  );
}
export function Waiting({ p, text }: { p?: RoomPlayer; text: string }) {
  return (
    <div className="raised p-4 flex items-center gap-3">
      {p && <Avatar p={p} size={44} />}
      <div className="flex-1"><span className="font-semibold">{p?.name}</span> <span className="muted">{text}</span></div>
      <span className="flex gap-1">{[0, 1, 2].map(i => <span key={i} className="w-1.5 h-1.5 rounded-full pulse-dot" style={{ background: 'var(--violet)', animationDelay: `${i * .2}s` }} />)}</span>
    </div>
  );
}
export function Progress({ players, done, current }: { players: RoomPlayer[]; done: string[]; current: string | null }) {
  return (
    <div className="flex flex-wrap gap-2">
      {players.map(p => (
        <span key={p.id} className="relative" style={{ opacity: done.includes(p.id) || p.id === current ? 1 : .35 }}>
          <Avatar p={p} size={34} />
          {done.includes(p.id) && <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full grid place-items-center" style={{ background: 'var(--green)' }}><Check size={11} color="#0B0B14" strokeWidth={3} /></span>}
        </span>
      ))}
    </div>
  );
}
export function PickPlayer({ c, ids, onPick, label, id }: { c: Ctx; ids: string[]; onPick: (id: string) => Promise<unknown>; label: string; id: string }) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {ids.map(pid => { const p = c.find(pid); if (!p) return null; return (
          <button key={pid} onClick={() => setSel(pid)} data-testid={`button-pick-${pid}`} aria-pressed={sel === pid}
            className="raised p-3 flex items-center gap-2 text-left transition-colors" style={{ borderColor: sel === pid ? 'var(--pink)' : undefined, background: sel === pid ? 'rgba(236,72,153,.15)' : undefined }}>
            <Avatar p={p} size={34} /><span className="font-semibold truncate">{p.name}</span>
          </button>
        ); })}
      </div>
      <div className="mt-3"><Btn id={id} disabled={!sel} onClick={() => sel ? onPick(sel) : undefined}><Vote size={18} /> {label}</Btn></div>
    </div>
  );
}
export function TextGuess({ label, onSend }: { label: string; onSend: (s: string) => Promise<unknown> }) {
  const { t } = useT();
  const [v, setV] = useState('');
  return (
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (v.trim()) void onSend(v.trim()); }}>
      <input className="input" value={v} onChange={e => setV(e.target.value)} placeholder={label} autoComplete="off" data-testid="input-guess" />
      <button className="btn btn-primary !px-4" disabled={!v.trim()} data-testid="button-send-guess" aria-label={t('submit')}><Send size={18} /></button>
    </form>
  );
}
export function Winners({ c, ids, title }: { c: Ctx; ids: string[]; title: string }) {
  return (
    <div className="rounded-3xl p-5 text-center pop" style={{ background: 'linear-gradient(160deg, rgba(245,158,11,.2), rgba(236,72,153,.12))', border: '1px solid rgba(245,158,11,.4)' }} data-testid="section-winners">
      <Trophy className="mx-auto" style={{ color: 'var(--amber)' }} />
      <div className="eyebrow mt-2">{title}</div>
      <div className="flex flex-wrap justify-center gap-3 mt-3">
        {ids.map(id => { const p = c.find(id); return p ? <div key={id} className="flex flex-col items-center"><Avatar p={p} size={52} /><span className="font-semibold mt-1 text-sm">{p.name}</span></div> : null; })}
      </div>
    </div>
  );
}
export function RoleTable({ c, roles, highlight }: { c: Ctx; roles: Record<string, string>; highlight?: (r: string) => boolean }) {
  const { t } = useT();
  return (
    <div className="mt-4">
      <div className="eyebrow mb-2">{t('roles')}</div>
      <div className="flex flex-col gap-1.5">
        {Object.entries(roles).map(([id, r]) => { const p = c.find(id); return (
          <div key={id} className="flex items-center gap-3 raised px-3 py-2" data-testid={`row-role-${id}`}>
            <Avatar p={p} size={30} /><span className="flex-1 font-semibold">{p?.name}</span>
            <span className="font-display font-bold capitalize" style={{ color: highlight?.(r) ? 'var(--pink)' : 'var(--muted)' }}>{r}</span>
          </div>
        ); })}
      </div>
    </div>
  );
}
export function HostOnly({ c, children }: { c: Ctx; children: ReactNode }) {
  const { t } = useT();
  if (!c.isHost) return null;
  return <div className="mt-4 pt-4 border-t"><div className="eyebrow mb-2 flex items-center gap-1"><Crown size={12} style={{ color: 'var(--amber)' }} /> {t('host')}</div>{children}</div>;
}
export function PartyResults({ v, c }: { v: PartyView; c: Ctx }) {
  const { t } = useT();
  const winners = (v.winner ?? '').split(',').filter(Boolean);
  return (
    <div>
      {winners.length > 0 && <Winners c={c} ids={winners} title={winners.length > 1 ? t('winners') : t('winner')} />}
      {v.prompt && <SecretLine k={t('place')} v={v.prompt} big />}
      {v.votes && v.gameId !== 'nhie' && <RoleTable c={c} roles={v.votes} highlight={r => ['spy', 'killer', 'Chor', 'mafia', 'jester'].includes(r)} />}
    </div>
  );
}

export function Rules({ text }: { text: string }) {
  return <p className="faint text-[13px] leading-snug mb-3">{text}</p>;
}
export function Scores({ c, v }: { c: Ctx; v: PartyView }) {
  const ids = Object.keys(v.scores);
  if (!ids.length) return null;
  return (
    <div className="mt-4 grid grid-cols-2 gap-2">
      {v.players.map(p => <div key={p.id} className="raised px-3 py-2 flex items-center gap-2"><Avatar p={c.find(p.id)} size={28} /><span className="flex-1 truncate text-sm font-semibold">{c.find(p.id)?.name}</span><span className="font-display font-bold tabular-nums">{v.scores[p.id] ?? 0}</span></div>)}
    </div>
  );
}
