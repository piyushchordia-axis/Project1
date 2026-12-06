import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { ChevronLeft, Plus, Unplug } from 'lucide-react';
import type { PartyRoomSnapshot } from '@workspace/api-client-react';
import { ConnectedBot } from '@/lib/dev-bots';
import { errorText, normCode } from '@/lib/seats';

type Slot = { key: number; bot: ConnectedBot; status: string; view: PartyRoomSnapshot | null };
const MAX = 6;

/** Development-only: connected test bots, each showing only its own private projection. */
export default function DevPage() {
  const [code, setCode] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [err, setErr] = useState('');
  const bots = useRef(new Set<ConnectedBot>());
  const n = useRef(0);
  useEffect(() => () => { bots.current.forEach(b => b.disconnect()); bots.current.clear(); }, []);

  const patch = (key: number, p: Partial<Slot>) => setSlots(s => s.map(x => x.key === key ? { ...x, ...p } : x));
  const add = async () => {
    const c = normCode(code);
    if (!c || slots.length >= MAX) return;
    setErr('');
    const key = ++n.current;
    const bot = new ConnectedBot(view => patch(key, { view }), status => patch(key, { status }));
    bots.current.add(bot);
    setSlots(s => [...s, { key, bot, status: 'Joining', view: null }]);
    try { await bot.connect(c, key); } catch (e) { patch(key, { status: `Join failed: ${errorText(e)}` }); setErr(errorText(e)); }
  };
  const drop = (s: Slot) => { s.bot.disconnect(); bots.current.delete(s.bot); setSlots(x => x.filter(y => y.key !== s.key)); };

  return (
    <main className="mx-auto max-w-6xl px-4 pt-4 pb-16 min-h-[100dvh]">
      <Link href="/" className="btn btn-ghost btn-sm !px-2.5" aria-label="Back" data-testid="link-home"><ChevronLeft size={18} /></Link>
      <h1 className="font-display text-3xl font-extrabold mt-4">Developer helpers</h1>
      <p className="muted text-[15px]">Development build only. Bots join a real room with their own seat and see only their own private projection. The host still advances phases.</p>
      <div className="card p-4 mt-4 flex flex-wrap gap-2 items-end">
        <label className="flex-1 min-w-[160px]"><span className="eyebrow">Room code</span>
          <input className="input code-input mt-2" value={code} onChange={e => setCode(normCode(e.target.value).slice(0, 8))} data-testid="input-dev-code" /></label>
        <button className="btn btn-primary" disabled={!normCode(code) || slots.length >= MAX} onClick={() => void add()} data-testid="button-add-bot"><Plus size={16} /> Add connected bot · {slots.length}/{MAX}</button>
        {slots.length > 0 && <button className="btn btn-ghost" onClick={() => slots.forEach(drop)} data-testid="button-disconnect-all"><Unplug size={16} /> Disconnect all</button>}
      </div>
      {err && <p className="mt-3 font-semibold" style={{ color: 'var(--red)' }} role="alert" data-testid="text-dev-error">{err}</p>}
      {slots.length === 0 ? <p className="faint mt-6 text-center">No bots yet. Enter a room code and add one.</p> : (
        <div className="grid gap-3 mt-4 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map(s => {
            const me = s.view?.players.find(p => p.id === s.view?.you);
            return (
              <section key={s.key} className="card p-4 flex flex-col min-w-0" data-testid={`card-bot-${s.key}`}>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="eyebrow">Private test viewer</div>
                    <div className="font-display font-bold truncate">{me?.name ?? `Bot ${s.key}`}</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => drop(s)} data-testid={`button-drop-bot-${s.key}`}>Disconnect</button>
                </div>
                <div className="faint text-[13px] mt-1" data-testid={`text-bot-status-${s.key}`}>{s.status}{s.view?.game ? ` · ${String((s.view.game as { gameId?: unknown }).gameId ?? '')} / ${String((s.view.game as { phase?: unknown }).phase ?? '')}` : ''}</div>
                <pre className="raised p-2 mt-2 text-[11px] overflow-auto max-h-80 whitespace-pre-wrap break-all">{s.view ? JSON.stringify(s.view.game, null, 2) ?? 'null' : 'Waiting for first private snapshot'}</pre>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
