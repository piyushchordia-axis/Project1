import { useEffect, useRef, useState } from 'react';
import { Eye, Flag, Hand, Megaphone, Plus, Volume2 } from 'lucide-react';
import { useT, useTr, triLang } from '@/lib/i18n';
import { speak } from '@/lib/speech';
import { Avatar } from '@/components/bits';
import { Btn, HostOnly, PartyResults, Scores, type Ctx, type V } from './shared';

export default function TableFamily({ id, v, c }: { id: string; v: V; c: Ctx }) {
  if (id === 'tambola') return <Tambola v={v} c={c} />;
  return <Tracker v={v} c={c} tp={id === 'teenpatti'} />;
}

/* ---------- Tambola ---------- */
const CLAIMS = ['early5', 'line1', 'line2', 'line3', 'corners', 'fullhouse'] as const;

function Tambola({ v, c }: { v: V; c: Ctx }) {
  const tr = useTr();
  const { lang } = useT();
  const called = v.called ?? [];
  const last = called[called.length - 1];
  const marks = new Set((v.answers?.[c.me] ?? []).map(Number));
  const claimName: Record<string, string> = {
    early5: tr('Early 5', 'पहले 5', 'Early 5'), line1: tr('Top line', 'ऊपर की लाइन', 'Upar ki line'), line2: tr('Middle line', 'बीच की लाइन', 'Beech ki line'),
    line3: tr('Bottom line', 'नीचे की लाइन', 'Neeche ki line'), corners: tr('Four corners', 'चार कोने', 'Chaar kone'), fullhouse: tr('Full House', 'फुल हाउस'),
  };
  // Caller voice on the host phone only.
  const spoken = useRef(called.length);
  useEffect(() => {
    if (c.isHost && last !== undefined && called.length !== spoken.current) { spoken.current = called.length; speak(String(last), triLang(lang)); }
  }, [called.length, last, c.isHost, lang]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <div className="w-24 h-24 rounded-full grid place-items-center font-display text-5xl font-extrabold pop shrink-0" key={last ?? 0}
          style={{ background: 'radial-gradient(circle at 35% 30%, #fbbf24, var(--amber) 50%, #b45309)', color: '#1a1205' }} data-testid="text-last-called">{last ?? '–'}</div>
        <div><div className="eyebrow">{tr('Called', 'बोले गए', 'Bole gaye')}</div><div className="font-display text-2xl font-bold">{called.length}/90</div></div>
      </div>

      {v.ticket && !c.readOnly && (
        <div>
          <div className="eyebrow mb-2">{tr('Your ticket', 'आपकी टिकट', 'Tumhari ticket')}</div>
          <div className="grid grid-cols-9 gap-1 p-2 rounded-2xl" style={{ background: 'var(--amber)' }} data-testid="grid-ticket">
            {v.ticket.flatMap((row, r) => row.map((n, col) => {
              const on = n !== null && marks.has(n);
              const callable = n !== null && called.includes(n);
              return (
                <button key={`${r}-${col}`} disabled={n === null || !callable || v.phase !== 'play'} data-testid={n !== null ? `cell-ticket-${n}` : undefined}
                  onClick={() => n !== null && void c.act({ type: 'mark', value: n })}
                  className="aspect-square rounded-lg grid place-items-center font-display font-bold text-[15px] transition-transform"
                  style={{ background: n === null ? 'rgba(26,18,5,.25)' : on ? 'var(--pink)' : '#F5F5FA', color: on ? '#fff' : '#0B0B14', transform: on ? 'scale(.92)' : 'none', boxShadow: callable && !on ? 'inset 0 0 0 2px var(--violet)' : 'none' }}>
                  {n ?? ''}
                </button>
              );
            }))}
          </div>
          <p className="faint text-[12px] mt-1">{tr('Outlined numbers have been called. Tap to mark.', 'घेरे वाले नंबर बोले जा चुके हैं। टैप करें।', 'Outline wale number bol diye gaye. Tap karo.')}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {CLAIMS.map(k => {
          const by = v.claims?.[k];
          return (
            <button key={k} disabled={!!by || c.readOnly || !v.ticket || v.phase !== 'play'} onClick={() => void c.act({ type: 'claim', text: k })} data-testid={`button-claim-${k}`}
              className="raised p-3 text-left" style={{ borderColor: by ? 'var(--green)' : undefined, opacity: by && by !== c.me ? .7 : 1 }}>
              <div className="font-display font-bold">{claimName[k]}</div>
              <div className="text-[12px] flex items-center gap-1 mt-0.5">{by ? <><Avatar p={c.find(by)} size={18} /> {c.find(by)?.name}</> : <span className="faint">{k === 'fullhouse' ? '50' : '10'} {tr('pts', 'अंक')} · {tr('Claim', 'क्लेम')}</span>}</div>
            </button>
          );
        })}
      </div>

      <div>
        <div className="eyebrow mb-2">{tr('Board', 'बोर्ड')}</div>
        <div className="grid grid-cols-10 gap-1" data-testid="grid-board">
          {Array.from({ length: 90 }, (_, i) => i + 1).map(n => {
            const on = called.includes(n);
            return <span key={n} className="aspect-square rounded-md grid place-items-center text-[12px] font-bold tabular-nums" style={{ background: n === last ? 'var(--amber)' : on ? 'rgba(139,92,246,.45)' : 'var(--raised)', color: n === last ? '#1a1205' : on ? 'var(--text)' : 'var(--faint)' }}>{n}</span>;
          })}
        </div>
      </div>

      {v.phase === 'results' && <><PartyResults v={v} c={c} /><Scores c={c} v={v} /></>}
      <HostOnly c={c}>
        {v.phase === 'play' && (
          <div className="flex flex-col gap-2">
            <Btn id="button-call" disabled={called.length >= 90} onClick={() => c.act({ type: 'call' })}><Megaphone size={18} /> {tr('Call next number', 'अगला नंबर बोलें', 'Agla number bolo')}</Btn>
            {last !== undefined && <button className="chip self-start" onClick={() => speak(String(last), triLang(lang))} data-testid="button-repeat-call"><Volume2 size={14} /> {tr('Repeat', 'दोहराएं', 'Dohrao')}</button>}
            {called.length >= 90 && <Btn tone="amber" id="button-finish" onClick={() => c.act({ type: 'finish' })}>{tr('Finish game', 'खेल पूरा करें', 'Game khatam')}</Btn>}
          </div>
        )}
      </HostOnly>
    </div>
  );
}

/* ---------- Poker / Teen Patti point tracker (no cards dealt here) ---------- */
function Tracker({ v, c, tp }: { v: V; c: Ctx; tp: boolean }) {
  const tr = useTr();
  const t = v.tracker;
  const [amount, setAmount] = useState('');
  const [rebuy, setRebuy] = useState('');
  if (!t) return null;
  if (v.phase === 'results') return <><PartyResults v={v} c={c} /><Scores c={c} v={v} /></>;
  const me = c.me;
  const inHand = v.players.some(p => p.id === me) && !c.readOnly;
  const folded = v.out.includes(me);
  const seen = t.seen.includes(me);
  const minChaal = tp ? Math.min(t.stacks[me] ?? 0, t.boot * (seen ? 2 : 1)) : 1;
  const pot = Object.values(t.committed).reduce((a, b) => a + b, 0);
  const activeCount = v.players.filter(p => !v.out.includes(p.id)).length;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-4">
        <div><div className="eyebrow">{tr('Pot', 'पॉट')}</div><div className="font-display text-4xl font-extrabold grad-text tabular-nums" data-testid="text-pot">{pot}</div></div>
        <div className="faint text-sm pb-1">{tr('Hand', 'हाथ', 'Haath')} {v.round}{tp ? ` · ${tr('Boot', 'बूट')} ${t.boot}` : ''}{!tp && v.deadline ? ` · ${tr('Blind level', 'ब्लाइंड स्तर', 'Blind level')} ${t.level + 1}` : ''}</div>
      </div>
      {(v.pots ?? []).length > 1 && (
        <div className="flex flex-wrap gap-2">{v.pots!.map((p, i) => <span key={i} className="chip">{i === 0 ? tr('Main', 'मुख्य', 'Main') : `${tr('Side', 'साइड')} ${i}`}: {p.amount}</span>)}</div>
      )}
      <div className="flex flex-col gap-1.5">
        {v.players.map(p => (
          <div key={p.id} className="raised px-3 py-2 flex items-center gap-3" style={{ opacity: v.out.includes(p.id) ? .45 : 1 }} data-testid={`row-stack-${p.id}`}>
            <Avatar p={c.find(p.id)} size={32} />
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate">{c.find(p.id)?.name}{tp && t.seen.includes(p.id) && <span className="ml-2 text-[11px] font-bold" style={{ color: 'var(--cyan)' }}>{tr('SEEN', 'देखी', 'SEEN')}</span>}{v.out.includes(p.id) && <span className="ml-2 text-[11px] faint">{tr('folded', 'फोल्ड')}</span>}</div>
              <div className="text-[12px] faint">{tr('Bought in', 'खरीदे', 'Buy-in')} {t.buyIns[p.id]}</div>
            </div>
            <div className="text-right">
              <div className="font-display text-lg font-bold tabular-nums">{t.stacks[p.id]}</div>
              {(t.committed[p.id] ?? 0) > 0 && <div className="text-[12px] font-bold tabular-nums" style={{ color: 'var(--amber)' }}>+{t.committed[p.id]} {tr('in', 'डाले', 'daale')}</div>}
            </div>
          </div>
        ))}
      </div>

      {inHand && v.phase === 'play' && !folded && (
        <div className="card p-4 flex flex-col gap-3" style={{ background: 'var(--raised)' }}>
          <div className="eyebrow">{tr('Your move', 'आपकी चाल', 'Tumhari chaal')}</div>
          <form className="flex gap-2" onSubmit={async e => { e.preventDefault(); const n = Number(amount); if (n > 0 && await c.act({ type: 'contribute', playerId: me, value: n })) setAmount(''); }}>
            <input className="input" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ''))} placeholder={tp ? `${tr('Chaal', 'चाल')} ≥ ${minChaal}` : tr('Points to put in', 'कितने अंक डालें', 'Kitne points daalo')} data-testid="input-contribute" />
            <button className="btn btn-primary shrink-0" disabled={!Number(amount)} data-testid="button-contribute">{tr('Put in', 'डालें', 'Daalo')}</button>
          </form>
          {tp && <div className="flex gap-2">{[minChaal, minChaal * 2].filter(n => n > 0).map(n => <button key={n} className="chip" onClick={() => void c.act({ type: 'contribute', playerId: me, value: n })} data-testid={`button-quick-${n}`}>{n}</button>)}</div>}
          <div className="grid grid-cols-2 gap-2">
            <Btn tone="danger" id="button-fold" onClick={() => c.act({ type: 'fold', playerId: me })}><Hand size={16} /> {tr('Fold', 'पैक', 'Pack')}</Btn>
            {tp && !seen && <Btn tone="ghost" id="button-seen" onClick={() => c.act({ type: 'seen', playerId: me })}><Eye size={16} /> {tr('Go seen', 'पत्ते देखे', 'Seen')}</Btn>}
            {tp && activeCount === 2 && <Btn tone="amber" id="button-show" onClick={() => c.act({ type: 'show', playerId: me })}><Flag size={16} /> {tr('Show', 'शो')}</Btn>}
          </div>
        </div>
      )}
      {v.log[v.log.length - 1] === 'show' && v.phase === 'play' && <p className="font-display text-xl font-bold" style={{ color: 'var(--amber)' }}>{tr('Show called. Reveal cards at the table.', 'शो! पत्ते टेबल पर खोलें।', 'Show! Patte table pe kholo.')}</p>}

      {inHand && (
        <form className="flex gap-2" onSubmit={async e => { e.preventDefault(); const n = Number(rebuy); if (n > 0 && await c.act({ type: 'rebuy', playerId: me, value: n })) setRebuy(''); }}>
          <input className="input" inputMode="numeric" value={rebuy} onChange={e => setRebuy(e.target.value.replace(/\D/g, ''))} placeholder={tr('Rebuy points', 'और अंक लें', 'Rebuy points')} data-testid="input-rebuy" />
          <button className="btn btn-ghost shrink-0" disabled={!Number(rebuy)} data-testid="button-rebuy"><Plus size={16} /> {tr('Rebuy', 'रीबाय')}</button>
        </form>
      )}

      <HostOnly c={c}>
        {v.phase === 'ready' && (
          <div className="flex flex-col gap-2">
            <Btn id="button-start-hand" onClick={() => c.act({ type: 'start' })}>{tr('Start hand', 'हाथ शुरू करें', 'Haath shuru')}{tp ? ` · ${tr('boot', 'बूट')} ${t.boot}` : ''}</Btn>
            <Btn tone="ghost" id="button-finish" disabled={pot > 0} onClick={() => c.act({ type: 'finish' })}>{tr('Finish & score', 'खत्म करें, अंक जोड़ें', 'Khatam, score karo')}</Btn>
          </div>
        )}
        {v.phase === 'play' && <Settle v={v} c={c} />}
        {v.phase === 'play' && !tp && v.deadline !== null && <div className="mt-2"><Btn tone="ghost" id="button-blind-up" disabled={Date.now() < v.deadline} onClick={() => c.act({ type: 'timeout' })}>{tr('Raise blind level', 'ब्लाइंड बढ़ाएं', 'Blind badhao')}</Btn></div>}
      </HostOnly>
    </div>
  );
}

function Settle({ v, c }: { v: V; c: Ctx }) {
  const tr = useTr();
  const pots = v.pots ?? [];
  const [sel, setSel] = useState<string[][]>([]);
  const pick = (i: number, id: string) => setSel(s => { const n = pots.map((_, j) => s[j] ?? []); n[i] = n[i]!.includes(id) ? n[i]!.filter(x => x !== id) : [...n[i]!, id]; return n; });
  const winners = pots.map((p, i) => sel[i]?.length ? sel[i]! : p.eligible.length === 1 ? [p.eligible[0]!] : []);
  if (!pots.length) return <p className="faint text-sm">{tr('Nothing in the pot yet.', 'पॉट अभी खाली है।', 'Pot abhi khaali hai.')}</p>;
  return (
    <div className="flex flex-col gap-3" data-testid="section-settle">
      {pots.map((p, i) => (
        <div key={i}>
          <div className="text-sm font-semibold mb-1">{i === 0 ? tr('Main pot', 'मुख्य पॉट', 'Main pot') : `${tr('Side pot', 'साइड पॉट')} ${i}`} · {p.amount}</div>
          <div className="flex flex-wrap gap-2">
            {p.eligible.map(id => <button key={id} className="chip" data-on={winners[i]!.includes(id)} onClick={() => pick(i, id)} data-testid={`button-pot-${i}-${id}`}><Avatar p={c.find(id)} size={20} /> {c.find(id)?.name}</button>)}
          </div>
        </div>
      ))}
      <Btn id="button-settle" disabled={winners.some(w => w.length === 0)} onClick={async () => { if (await c.act({ type: 'settle', text: JSON.stringify(winners) })) setSel([]); }}>{tr('Settle hand', 'हाथ तय करें', 'Haath settle karo')}</Btn>
    </div>
  );
}
