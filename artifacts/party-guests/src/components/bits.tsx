import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Eye, EyeOff, Timer as TimerIcon } from 'lucide-react';
import type { RoomPlayer } from '@workspace/api-client-react';
import { useT } from '@/lib/i18n';

export function Avatar({ p, size = 44, away }: { p?: Pick<RoomPlayer, 'emoji' | 'color'>; size?: number; away?: boolean }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.52, background: `${p?.color ?? '#8B5CF6'}33`, boxShadow: `inset 0 0 0 2px ${p?.color ?? '#8B5CF6'}`, opacity: away ? 0.4 : 1 }}>
      {p?.emoji ?? '?'}
    </span>
  );
}

export function Confirm({ open, title, body, confirmLabel, danger, onCancel, onConfirm }: {
  open: boolean; title: string; body?: ReactNode; confirmLabel: string; danger?: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const { t } = useT();
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-4" style={{ background: 'rgba(5,5,12,.7)' }} onClick={onCancel} role="dialog" aria-modal="true">
      <div className="card pop w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
        <h3 className="font-display text-2xl font-bold leading-tight">{title}</h3>
        {body && <div className="muted mt-2 text-[15px]">{body}</div>}
        <div className="mt-6 flex gap-3">
          <button className="btn btn-ghost flex-1" onClick={onCancel} data-testid="button-confirm-cancel">{t('cancel')}</button>
          <button className={`btn flex-1 ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} data-testid="button-confirm-ok" autoFocus>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function Countdown({ deadline }: { deadline: number | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!deadline) return; const i = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(i); }, [deadline]);
  if (!deadline) return null;
  const s = Math.max(0, Math.ceil((deadline - now) / 1000));
  return (
    <span data-testid="text-timer" className="inline-flex items-center gap-1.5 font-display text-xl font-bold tabular-nums" style={{ color: s <= 10 ? 'var(--red)' : 'var(--amber)' }}>
      <TimerIcon size={18} /> {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </span>
  );
}

/** Secret is only mounted while pointer/keyboard is held. Any release, cancel, blur or backgrounding hides it. */
export function HoldSecret({ children, label }: { children: () => ReactNode; label?: string }) {
  const { t } = useT();
  const [held, setHeld] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const hide = () => setHeld(false);
    const vis = () => { if (document.visibilityState !== 'visible') hide(); };
    window.addEventListener('blur', hide); window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('blur', hide); window.removeEventListener('pagehide', hide); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      data-testid="button-hold-secret"
      data-held={held}
      className="hold-pad w-full card p-0 overflow-hidden text-left"
      style={{ borderColor: held ? 'var(--pink)' : 'var(--line-strong)' }}
      onContextMenu={e => e.preventDefault()}
      onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); setHeld(true); }}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onLostPointerCapture={() => setHeld(false)}
      onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); setHeld(true); } }}
      onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') setHeld(false); }}
      onBlur={() => setHeld(false)}
    >
      <div className="hold-ring min-h-[180px] grid place-items-center p-6 text-center"
        style={{ background: held ? 'linear-gradient(160deg, rgba(139,92,246,.25), rgba(236,72,153,.18))' : 'repeating-linear-gradient(135deg, rgba(255,255,255,.025) 0 12px, transparent 12px 24px)' }}>
        {held ? (
          <div className="pop">{children()}<p className="faint mt-4 text-xs inline-flex items-center gap-1"><EyeOff size={13} /> {t('releaseHide')}</p></div>
        ) : (
          <div>
            <Eye size={34} className="mx-auto" style={{ color: 'var(--violet)' }} />
            <p className="font-display text-xl font-bold mt-3">{label ?? t('holdToSee')}</p>
            <p className="faint text-sm mt-1">{t('releaseHide')}</p>
          </div>
        )}
      </div>
    </button>
  );
}

export function SecretLine({ k, v, big }: { k: string; v?: string; big?: boolean }) {
  if (!v) return null;
  return (
    <div className="mt-2 first:mt-0">
      <div className="eyebrow">{k}</div>
      <div className={`font-display font-extrabold leading-tight ${big ? 'text-4xl grad-text' : 'text-2xl'}`}>{v}</div>
    </div>
  );
}
