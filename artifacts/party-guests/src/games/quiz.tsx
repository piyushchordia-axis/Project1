import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Ban, Check } from 'lucide-react';
import { useTr } from '@/lib/i18n';
import { Avatar, HoldSecret, SecretLine } from '@/components/bits';
import type { StrokePoints } from '@/hooks/use-room';
import { Btn, HostOnly, PartyResults, Scores, TextGuess, Waiting, Who, type Ctx, type V } from './shared';
import { RoundControls } from './social';

export default function QuizFamily({ id, v, c }: { id: string; v: V; c: Ctx }) {
  if (v.phase === 'results') return <><PartyResults v={v} c={c} /><Scores c={c} v={v} /></>;
  if (id === 'npat') return <Npat v={v} c={c} />;
  if (id === 'draw') return <Draw v={v} c={c} />;
  return <Quiz v={v} c={c} />;
}

const LETTERS = ['A', 'B', 'C', 'D'];

function Quiz({ v, c }: { v: V; c: Ctx }) {
  const tr = useTr();
  const key = `${v.roundId}-${v.round}`;
  const [mine, setMine] = useState<{ k: string; i: number } | null>(null);
  const locked = mine?.k === key ? mine.i : (v.votes?.[c.me] !== undefined ? Number(v.votes[c.me]) : null);
  const reveal = v.phase === 'reveal';
  return (
    <div className="flex flex-col gap-3">
      {v.phase === 'ready' ? <Waiting text={tr(`Question ${v.round} is coming`, `सवाल ${v.round} आ रहा है`, `Sawaal ${v.round} aa raha hai`)} /> : (
        <>
          {v.category && <span className="eyebrow">{v.category}</span>}
          <blockquote className="font-display text-[24px] leading-tight font-bold pop" key={key} data-testid="text-question">{v.prompt}</blockquote>
          <div className="grid gap-2">
            {(v.options ?? []).map((o, i) => {
              const correct = reveal && v.choice === i;
              const wrongMine = reveal && locked === i && v.choice !== i;
              const pickers = reveal ? Object.entries(v.votes ?? {}).filter(([, x]) => x === String(i)).map(([pid]) => pid) : [];
              return (
                <button key={i} disabled={v.phase !== 'play' || locked !== null || c.readOnly} data-testid={`button-answer-${i}`}
                  onClick={async () => { setMine({ k: key, i }); if (!(await c.act({ type: 'answer', value: i }))) setMine(null); }}
                  className="raised p-3 flex items-center gap-3 text-left transition-colors"
                  style={{ borderColor: correct ? 'var(--green)' : wrongMine ? 'var(--red)' : locked === i ? 'var(--violet)' : undefined, background: correct ? 'rgba(52,211,153,.14)' : locked === i && !reveal ? 'rgba(139,92,246,.18)' : undefined }}>
                  <span className="w-8 h-8 rounded-full grid place-items-center font-display font-bold shrink-0" style={{ background: 'var(--surface)' }}>{LETTERS[i]}</span>
                  <span className="flex-1 font-semibold text-[16px]">{o}</span>
                  {correct && <Check size={18} style={{ color: 'var(--green)' }} />}
                  {pickers.length > 0 && <span className="flex -space-x-2">{pickers.slice(0, 5).map(p => <Avatar key={p} p={c.find(p)} size={22} />)}</span>}
                </button>
              );
            })}
          </div>
          {v.phase === 'play' && <p className="faint text-sm">{locked !== null ? tr('Locked. Scores appear at reveal.', 'लॉक हुआ। अंक खुलासे पर।', 'Lock. Score reveal pe.') : ''} {v.votesCast}/{v.players.length}</p>}
        </>
      )}
      {reveal && <Scores c={c} v={v} />}
      <RoundControls c={c} v={v} />
    </div>
  );
}

function Npat({ v, c }: { v: V; c: Ctx }) {
  const tr = useTr();
  const cols = [tr('Name', 'नाम'), tr('Place', 'जगह', 'Jagah'), tr('Animal', 'जानवर', 'Janwar'), tr('Thing', 'चीज़', 'Cheez')];
  const own = v.answers?.[c.me];
  const [vals, setVals] = useState<string[]>(() => own ?? ['', '', '', '']);
  const [vetoed, setVetoed] = useState<Set<string>>(new Set());
  const roundRef = useRef(v.round);
  useEffect(() => { if (roundRef.current !== v.round) { roundRef.current = v.round; setVals(['', '', '', '']); setVetoed(new Set()); } }, [v.round]);
  const half = v.players.length / 2;
  return (
    <div className="flex flex-col gap-3">
      {v.letter && <div className="flex items-center gap-3"><span className="eyebrow">{tr('Letter', 'अक्षर', 'Akshar')}</span><span className="font-display text-6xl font-extrabold grad-text leading-none pop" key={v.letter} data-testid="text-letter">{v.letter}</span></div>}
      {v.phase === 'ready' && <Waiting text={tr('Host reveals the letter', 'होस्ट अक्षर खोलेगा', 'Host akshar kholega')} />}
      {v.phase === 'play' && !c.readOnly && (
        <form className="flex flex-col gap-2" onSubmit={e => { e.preventDefault(); void c.act({ type: 'submit', text: JSON.stringify(vals.map(x => x.trim())) }); }}>
          {cols.map((label, i) => (
            <label key={i} className="block"><span className="eyebrow">{label}</span>
              <input className="input mt-1" maxLength={60} value={vals[i]} onChange={e => setVals(vs => vs.map((x, j) => j === i ? e.target.value : x))} autoComplete="off" data-testid={`input-npat-${i}`} /></label>
          ))}
          <button className="btn btn-primary" data-testid="button-submit-npat">{own ? tr('Update answers', 'जवाब बदलें', 'Update karo') : tr('Submit', 'भेजें', 'Bhejo')}</button>
          {own && <p className="faint text-sm inline-flex items-center gap-1"><Check size={14} /> {tr('Saved. You can update until time runs out.', 'सेव हुआ। समय तक बदल सकते हैं।', 'Save ho gaya. Time tak badal sakte ho.')}</p>}
        </form>
      )}
      {(v.phase === 'review' || v.phase === 'reveal') && (
        <div className="flex flex-col gap-3">
          {v.phase === 'review' && <p className="muted text-sm">{tr('Tap to veto a bad answer. More than half the room removes it.', 'गलत जवाब पर वीटो दबाएं। आधे से ज़्यादा वीटो पर हट जाएगा।', 'Galat jawab pe veto dabao. Aadhe se zyada veto pe hat jayega.')}</p>}
          {v.players.map(p => {
            const a = v.answers?.[p.id] ?? ['', '', '', ''];
            return (
              <div key={p.id} className="raised p-3" data-testid={`row-npat-${p.id}`}>
                <div className="flex items-center gap-2 mb-2"><Avatar p={c.find(p.id)} size={26} /><span className="font-semibold flex-1">{c.find(p.id)?.name}</span>{v.phase === 'reveal' && <span className="font-display font-bold">{v.scores[p.id] ?? 0}</span>}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {cols.map((label, i) => {
                    const k = `${p.id}:${i}`, n = v.tally?.[k] ?? 0, canVeto = v.phase === 'review' && p.id !== c.me && !c.readOnly && !!a[i] && !vetoed.has(k);
                    return (
                      <div key={i} className="rounded-xl px-2.5 py-1.5 flex items-center gap-1.5" style={{ background: 'var(--surface)', opacity: n > half ? 0.45 : 1 }}>
                        <div className="flex-1 min-w-0"><div className="text-[10px] faint uppercase tracking-wider">{label}</div><div className="font-semibold truncate" style={{ textDecoration: n > half ? 'line-through' : 'none' }}>{a[i] || '—'}</div></div>
                        {n > 0 && <span className="text-[11px] font-bold" style={{ color: 'var(--red)' }}>{n}</span>}
                        {canVeto && <button className="p-1" aria-label="veto" data-testid={`button-veto-${p.id}-${i}`} onClick={async () => { if (await c.act({ type: 'veto', targetId: p.id, value: i })) setVetoed(s => new Set(s).add(k)); }}><Ban size={15} style={{ color: 'var(--red)' }} /></button>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <HostOnly c={c}>
        {v.phase === 'ready' && <Btn id="button-start-round" onClick={() => c.act({ type: 'start' })}>{tr('Reveal letter', 'अक्षर खोलें', 'Akshar kholo')}</Btn>}
        {v.phase === 'play' && <Btn tone="amber" id="button-timeout" disabled={v.deadline !== null && Date.now() < v.deadline} onClick={() => c.act({ type: 'timeout' })}>{tr('Pens down', 'कलम नीचे', 'Pen neeche')}</Btn>}
        {v.phase === 'review' && <Btn id="button-score" onClick={() => c.act({ type: 'score' })}>{tr('Score answers', 'अंक दें', 'Score karo')}</Btn>}
        {v.phase === 'reveal' && <Btn id="button-next" onClick={() => c.act({ type: 'next' })}>{tr('Next letter', 'अगला अक्षर', 'Agla akshar')}</Btn>}
      </HostOnly>
    </div>
  );
}

function Draw({ v, c }: { v: V; c: Ctx }) {
  const tr = useTr();
  const artist = v.currentPlayerId;
  const isArtist = artist === c.me && !c.readOnly;
  const guessed = (v.correctIds ?? []).includes(c.me);
  return (
    <div className="flex flex-col gap-3">
      <Who p={c.find(artist)} label={tr('Artist', 'कलाकार', 'Artist')} />
      {v.phase === 'ready' && <Waiting text={tr('Host starts the sketch', 'होस्ट शुरू करेगा', 'Host shuru karega')} />}
      {v.phase === 'play' && isArtist && v.secret && <HoldSecret>{() => <SecretLine k={tr('Draw this', 'यह बनाएं', 'Yeh banao')} v={v.secret?.text} big />}</HoldSecret>}
      {v.phase !== 'ready' && <Canvas c={c} v={v} canDraw={v.phase === 'play' && isArtist} />}
      {v.phase === 'play' && !isArtist && !c.readOnly && (guessed
        ? <p className="raised p-3 font-semibold" style={{ color: 'var(--green)' }}>{tr('You got it!', 'सही पकड़ा!', 'Sahi pakda!')}</p>
        : <TextGuess label={tr('Your guess', 'आपका अंदाज़ा', 'Tumhara guess')} onSend={t => c.act({ type: 'guess', text: t })} />)}
      {(v.correctIds ?? []).length > 0 && <div className="flex items-center gap-2 flex-wrap"><span className="eyebrow">{tr('Got it', 'सही', 'Sahi')}</span>{v.correctIds!.map(id => <Avatar key={id} p={c.find(id)} size={28} />)}</div>}
      {v.phase === 'reveal' && <SecretLine k={tr('It was', 'शब्द था', 'Word tha')} v={v.prompt} big />}
      {v.phase === 'reveal' && <Scores c={c} v={v} />}
      <RoundControls c={c} v={v} startLabel={tr('Start drawing', 'ड्रॉइंग शुरू', 'Drawing shuru')} />
    </div>
  );
}

function Canvas({ c, v, canDraw }: { c: Ctx; v: V; canDraw: boolean }) {
  const tr = useTr();
  const ref = useRef<HTMLCanvasElement>(null);
  const buf = useRef<StrokePoints>([]);
  const last = useRef<[number, number] | null>(null);
  const [notice, setNotice] = useState(false);
  const firstEpoch = useRef(c.live.epoch);
  const boardKey = `${v.roundId}-${v.round}-${v.currentPlayerId}`;

  const ctx2d = () => {
    const el = ref.current; if (!el) return null;
    const g = el.getContext('2d'); if (!g) return null;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(3, el.width / 160); g.strokeStyle = '#F5F5FA';
    return { g, w: el.width, h: el.height };
  };
  const drawLine = (pts: StrokePoints) => {
    const d = ctx2d(); if (!d || pts.length === 0) return;
    d.g.beginPath(); d.g.moveTo(pts[0]![0] * d.w, pts[0]![1] * d.h);
    if (pts.length === 1) d.g.lineTo(pts[0]![0] * d.w + 0.1, pts[0]![1] * d.h);
    for (const [x, y] of pts.slice(1)) d.g.lineTo(x * d.w, y * d.h);
    d.g.stroke();
  };
  const clear = () => { const d = ctx2d(); d?.g.clearRect(0, 0, d.w, d.h); };

  useEffect(() => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(r.width * dpr); el.height = Math.round(r.height * dpr);
  }, []);
  useEffect(() => { clear(); setNotice(false); }, [boardKey]);
  useEffect(() => {
    if (c.live.epoch !== firstEpoch.current) { clear(); setNotice(true); firstEpoch.current = c.live.epoch; }
  }, [c.live.epoch]);
  const roundIdRef = useRef(v.roundId); roundIdRef.current = v.roundId;
  useEffect(() => {
    if (canDraw) return;
    return c.live.onStroke(e => { if (!e.roundId || e.roundId === roundIdRef.current) drawLine(e.points); });
  }, [canDraw, c.live]);
  useEffect(() => {
    if (!canDraw) return;
    const i = setInterval(() => {
      if (buf.current.length >= 2) { c.live.sendStroke(buf.current); buf.current = last.current ? [last.current] : []; }
    }, 60);
    return () => clearInterval(i);
  }, [canDraw, c.live]);

  const point = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    return [Math.round(clamp((e.clientX - r.left) / r.width) * 1000) / 1000, Math.round(clamp((e.clientY - r.top) / r.height) * 1000) / 1000];
  };
  return (
    <div className="relative">
      <canvas ref={ref} data-testid="canvas-draw" className="w-full aspect-[4/3] rounded-3xl block"
        style={{ background: 'radial-gradient(circle at 30% 20%, #1D1D31, #151524)', border: `1px solid ${canDraw ? 'var(--pink)' : 'var(--line-strong)'}`, touchAction: 'none', cursor: canDraw ? 'crosshair' : 'default' }}
        onPointerDown={e => { if (!canDraw) return; e.currentTarget.setPointerCapture(e.pointerId); const p = point(e); last.current = p; buf.current = [p]; drawLine([p]); }}
        onPointerMove={e => { if (!canDraw || !last.current) return; const p = point(e); drawLine([last.current, p]); last.current = p; buf.current.push(p); if (buf.current.length >= 100) { c.live.sendStroke(buf.current); buf.current = [p]; } }}
        onPointerUp={() => { if (!canDraw) return; if (buf.current.length) c.live.sendStroke(buf.current); buf.current = []; last.current = null; }}
        onPointerCancel={() => { buf.current = []; last.current = null; }}
      />
      {notice && <p className="text-[13px] mt-2" style={{ color: 'var(--amber)' }} data-testid="text-board-reset">{tr('Reconnected. Earlier lines are not saved, so the board starts blank.', 'फिर जुड़े। पुरानी लकीरें सेव नहीं होतीं, बोर्ड खाली है।', 'Reconnect hua. Purani lines save nahi hoti, board khaali hai.')}</p>}
      {c.live.status !== 'open' && canDraw && <p className="text-[13px] mt-2" style={{ color: 'var(--red)' }}>{tr('Live link down; others cannot see strokes right now.', 'लाइव कनेक्शन बंद; दूसरों को अभी नहीं दिख रहा।', 'Live link down; abhi doosron ko nahi dikh raha.')}</p>}
    </div>
  );
}
