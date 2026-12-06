import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, Clock, Heart, Lock, Play, RotateCcw, Send, Trash2, Trophy } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { Avatar, HoldSecret, SecretLine } from '@/components/bits';
import { m7Copy, type M7Copy } from '../../../../packages/tokens/src/m7-copy';
import { DrawBoard, StrokeSvg, type Strokes } from './draw-board';
import { advanceBracket, loadKnockout, matchConfig, openMatch, saveKnockout } from './m7-setup';
import { Btn, HostOnly, PickPlayer, Progress, Scores, TextGuess, Waiting, Winners, type Ctx, type V } from './shared';

export default function ExpansionFamily({ id, v, c }: { id: string; v: V; c: Ctx }) {
  const { lang } = useT();
  const L = m7Copy(lang);
  useHostTimeout(v, c);
  if (id === 'nakli') return <Nakli v={v} c={c} L={L} />;
  if (id === 'ulta') return <Ulta v={v} c={c} L={L} />;
  if (id === 'handcricket') return <Cricket v={v} c={c} L={L} />;
  if (id === 'ekminute') return <EkMinute v={v} c={c} L={L} />;
  return <Gunguna v={v} c={c} L={L} />;
}

const TIMED = ['draw', 'describe', 'vote', 'guess', 'pick', 'challenge', 'play'];
/** The host's device closes timed phases once the deadline passes. */
function useHostTimeout(v: V, c: Ctx) {
  const fired = useRef<number | null>(null);
  const actRef = useRef(c.act); actRef.current = c.act;
  useEffect(() => {
    if (!c.isHost || !v.deadline || !TIMED.includes(v.phase) || fired.current === v.deadline) return;
    const dl = v.deadline;
    const t = setTimeout(() => { fired.current = dl; void actRef.current({ type: 'timeout' }); }, Math.max(0, dl - Date.now()) + 350);
    return () => clearTimeout(t);
  }, [c.isHost, v.deadline, v.phase]);
}
const ids = (v: V) => v.players.map(p => p.id);
const Waits = ({ L }: { L: M7Copy }) => <span className="muted">{L.waiting}</span>;

/* ---------- Nakli Artist ---------- */
function Nakli({ v, c, L }: { v: V; c: Ctx; L: M7Copy }) {
  const strokes = (v.expansion?.strokes ?? []) as Strokes;
  const [draft, setDraft] = useState<Strokes>([]);
  useEffect(() => setDraft([]), [strokes.length, v.phase]);
  const me = c.me, player = ids(v).includes(me) && !c.readOnly;
  if (v.phase === 'briefing') {
    const mine = player && !v.revealed.includes(me);
    return (
      <div className="flex flex-col gap-4">
        <Progress players={c.snap.players.filter(p => ids(v).includes(p.id))} done={v.revealed} current={null} />
        <p className="faint text-sm" data-testid="text-briefed">{L.briefed(v.revealed.length, v.players.length)}</p>
        {mine ? (
          <>
            <HoldSecret>{() => v.secret?.role === 'fake'
              ? <div className="text-center"><div className="eyebrow" style={{ color: 'var(--pink)' }}>{L.youFake}</div><SecretLine k={L.category} v={v.secret?.text || v.category} big /><p className="muted text-sm">{L.fakeHint}</p></div>
              : <div className="text-center"><SecretLine k={L.yourWord} v={v.secret?.text} big /><p className="muted text-sm">{L.category}: {v.category}</p></div>}</HoldSecret>
            <Btn id="button-nakli-ack" onClick={() => c.act({ type: 'ack', playerId: me })}><Check size={18} /> {L.gotIt}</Btn>
          </>
        ) : <Waits L={L} />}
      </div>
    );
  }
  if (v.phase === 'draw') {
    const turn = v.currentPlayerId === me && player;
    const n = v.players.length * 2;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between"><span className="eyebrow">{L.strokeOf(strokes.length + 1, n)} · {v.category}</span></div>
        {turn ? (
          <>
            <p className="font-display text-xl font-bold" style={{ color: 'var(--pink)' }}>{L.yourStroke}</p>
            <DrawBoard base={strokes} draft={draft} setDraft={setDraft} maxStrokes={1} labels={L} />
            <Btn id="button-commit-stroke" disabled={draft.length !== 1} onClick={() => c.act({ type: 'stroke', playerId: me, text: JSON.stringify(draft) })}><Check size={18} /> {L.commit}</Btn>
          </>
        ) : (
          <>
            <StrokeSvg strokes={strokes} highlightLast testId="canvas-nakli" />
            <div className="raised p-3 flex items-center gap-3"><Avatar p={c.find(v.currentPlayerId)} size={36} /><span className="font-semibold">{L.drawTurn(c.find(v.currentPlayerId)?.name ?? '')}</span></div>
          </>
        )}
      </div>
    );
  }
  if (v.phase === 'vote') {
    const voted = !!v.votes?.[me];
    return (
      <div className="flex flex-col gap-3">
        <StrokeSvg strokes={strokes} testId="canvas-nakli" />
        <p className="faint text-sm">{L.voted(v.votesCast, v.players.length)}</p>
        {player && !voted ? <PickPlayer c={c} ids={ids(v).filter(x => x !== me)} label={L.voteTitle} id="button-nakli-vote" onPick={t => c.act({ type: 'vote', playerId: me, targetId: t })} />
          : <div className="raised p-3 flex items-center gap-2"><Lock size={16} /> {player && voted ? c.find(v.votes?.[me])?.name : ''} <Waits L={L} /></div>}
      </div>
    );
  }
  if (v.phase === 'guess') {
    const fake = v.nomineeId;
    return (
      <div className="flex flex-col gap-3">
        <StrokeSvg strokes={strokes} />
        <div className="raised p-3 flex items-center gap-3"><Avatar p={c.find(fake)} size={40} /><span className="font-display font-bold">{L.caughtFake}</span></div>
        {player && fake === me ? <TextGuess label={L.guessInput} onSend={s => c.act({ type: 'guess', playerId: me, text: s })} /> : <Waiting p={c.find(fake)} text={L.guessWord} />}
      </div>
    );
  }
  const escaped = (v.winner ?? '').split(',').includes(v.nomineeId ?? '');
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-3xl p-4 text-center pop" style={{ background: escaped ? 'rgba(236,72,153,.15)' : 'rgba(52,211,153,.14)' }} data-testid="text-nakli-result">
        <Avatar p={c.find(v.nomineeId)} size={56} />
        <div className="font-display text-2xl font-extrabold mt-2">{escaped ? L.fakeEscaped : L.fakeCaught}</div>
        <div className="muted">{L.fakeWas(c.find(v.nomineeId)?.name ?? '')} · {L.wordWas(v.prompt ?? '')}</div>
      </div>
      <StrokeSvg strokes={strokes} />
      {v.tally && <div className="grid grid-cols-2 gap-2">{v.players.map(p => <div key={p.id} className="raised px-3 py-2 flex items-center gap-2"><Avatar p={c.find(p.id)} size={26} /><span className="flex-1 truncate text-sm">{c.find(p.id)?.name}</span><span className="font-display font-bold">{v.tally?.[p.id] ?? 0}</span></div>)}</div>}
      <Scores c={c} v={v} />
    </div>
  );
}

/* ---------- Ulta Pulta ---------- */
function Ulta({ v, c, L }: { v: V; c: Ctx; L: M7Copy }) {
  const x = v.expansion ?? { kind: 'ulta' };
  const [draft, setDraft] = useState<Strokes>([]);
  const [text, setText] = useState('');
  useEffect(() => { setDraft([]); setText(''); }, [x.step, v.phase]);
  const me = c.me, player = ids(v).includes(me) && !c.readOnly;
  if (x.lost) {
    return (
      <div className="raised p-5 text-center" data-testid="status-ulta-lost">
        <AlertTriangle className="mx-auto" style={{ color: 'var(--amber)' }} />
        <div className="font-display text-xl font-bold mt-2">{L.lost}</div>
        <p className="muted mt-1">{L.lostBody}</p>
      </div>
    );
  }
  if (v.phase === 'ready') {
    return (
      <div className="flex flex-col gap-3">
        <p className="muted">{L.games.ulta.tag}</p>
        {c.isHost ? <Btn id="button-ulta-start" onClick={() => c.act({ type: 'start' })}><Play size={18} /> {L.start}</Btn> : <Waits L={L} />}
      </div>
    );
  }
  if (v.phase === 'draw' || v.phase === 'describe') {
    const a = x.assignment;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex justify-between"><span className="eyebrow">{L.stepOf(x.step ?? 1, x.steps ?? 6)}</span><span className="faint text-sm tabular-nums" data-testid="text-submitted">{L.submitted(v.submittedCount ?? 0, v.players.length)}</span></div>
        {!player || x.submitted ? (
          <div className="raised p-4 flex items-center gap-3"><Lock size={18} style={{ color: 'var(--green)' }} /> <span>{player ? L.lockedIn : L.waiting}</span></div>
        ) : v.phase === 'draw' ? (
          <>
            <div className="raised p-3"><div className="eyebrow">{L.drawThis}</div><div className="font-display text-xl font-bold" data-testid="text-ulta-prompt">{a?.text || L.blank}</div></div>
            <DrawBoard draft={draft} setDraft={setDraft} maxStrokes={24} labels={L} />
            <Btn id="button-ulta-submit-draw" disabled={!draft.length} onClick={() => c.act({ type: 'submit', playerId: me, text: JSON.stringify(draft) })}><Send size={18} /> {L.submit}</Btn>
          </>
        ) : (
          <>
            <div className="eyebrow">{L.describeThis}</div>
            {a?.strokes?.length ? <StrokeSvg strokes={a.strokes as Strokes} /> : <div className="raised p-6 text-center muted">{L.blank}</div>}
            <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (text.trim()) void c.act({ type: 'submit', playerId: me, text: text.trim() }); }}>
              <input className="input" maxLength={200} value={text} onChange={e => setText(e.target.value)} placeholder={L.describeInput} data-testid="input-ulta-describe" />
              <button className="btn btn-primary !px-4" disabled={!text.trim()} data-testid="button-ulta-submit-text" aria-label={L.submit}><Send size={18} /></button>
            </form>
          </>
        )}
        <HostOnly c={c}><Btn id="button-ulta-close" tone="ghost" onClick={() => c.act({ type: 'timeout' })}><Clock size={16} /> {L.hostTimeout}</Btn></HostOnly>
      </div>
    );
  }
  if (v.phase === 'reveal') {
    const chains = (x.chains ?? []).filter(ch => ch.steps.length);
    return (
      <div className="flex flex-col gap-4">
        <div className="eyebrow">{L.revealTitle}</div>
        {chains.map(ch => (
          <div key={ch.owner} className="raised p-3" data-testid={`chain-${ch.owner}`}>
            <div className="flex items-center gap-2 mb-2"><Avatar p={c.find(ch.owner)} size={28} /><span className="font-display font-bold">{L.chainOf(c.find(ch.owner)?.name ?? '')}</span></div>
            <div className="flex flex-col gap-2">
              {ch.steps.map((s, i) => (
                <div key={i} className="rise flex gap-2 items-start">
                  <div className="flex-1">
                    {s.author && <div className="faint text-[12px] flex items-center gap-1"><Avatar p={c.find(s.author)} size={18} /> {c.find(s.author)?.name}</div>}
                    {s.kind === 'draw' ? (s.strokes?.length ? <StrokeSvg strokes={s.strokes as Strokes} className="max-w-[260px]" /> : <span className="faint">{L.blank}</span>)
                      : <div className={`font-display ${s.kind === 'prompt' ? 'text-lg font-bold' : 'text-[17px]'}`}>{s.kind === 'prompt' ? `${L.prompt}: ` : ''}{s.text || <span className="faint">{L.blank}</span>}</div>}
                  </div>
                  {c.isHost && s.kind !== 'prompt' && s.author && <button className="btn btn-ghost btn-sm !px-2" aria-label="remove" onClick={() => void c.act({ type: 'removeAnswer', targetId: ch.owner, value: i })} data-testid={`button-remove-step-${ch.owner}-${i}`}><Trash2 size={14} /></button>}
                </div>
              ))}
            </div>
          </div>
        ))}
        <HostOnly c={c}><Btn id="button-ulta-next" onClick={() => c.act({ type: 'next' })}><ArrowRight size={18} /> {L.nextReveal}</Btn></HostOnly>
      </div>
    );
  }
  if (v.phase === 'favourite') {
    return (
      <div className="flex flex-col gap-3">
        <p className="font-display text-xl font-bold">{L.favourite}</p>
        {!player ? <Waits L={L} /> : !v.myBallot ? <PickPlayer c={c} ids={ids(v)} label={L.favourite} id="button-ulta-fav" onPick={t => c.act({ type: 'vote', playerId: me, targetId: t })} />
          : <div className="raised p-3 flex items-center gap-2"><Heart size={16} style={{ color: 'var(--pink)' }} /> {L.chainOf(c.find(v.myBallot)?.name ?? '')} <Waits L={L} /></div>}
        <HostOnly c={c}><Btn id="button-ulta-finish" tone="ghost" onClick={() => c.act({ type: 'finish' })}>{L.finishVote}</Btn></HostOnly>
      </div>
    );
  }
  const tally = v.tally ?? {};
  const top = Math.max(0, ...Object.values(tally));
  return (
    <div className="flex flex-col gap-3">
      {top > 0 && <Winners c={c} ids={Object.keys(tally).filter(k => tally[k] === top)} title={L.favourite} />}
      <div className="grid grid-cols-2 gap-2">{v.players.map(p => <div key={p.id} className="raised px-3 py-2 flex items-center gap-2"><Avatar p={c.find(p.id)} size={26} /><span className="flex-1 truncate text-sm">{c.find(p.id)?.name}</span><Heart size={14} style={{ color: 'var(--pink)' }} /><span className="font-display font-bold">{tally[p.id] ?? 0}</span></div>)}</div>
      <p className="faint text-sm text-center">{L.noScores}</p>
    </div>
  );
}

/* ---------- Hand Cricket ---------- */
function Cricket({ v, c, L }: { v: V; c: Ctx; L: M7Copy }) {
  const x = v.expansion ?? { kind: 'handcricket' };
  const name = (id?: string) => (id === '$phone' ? L.phone : c.find(id)?.name ?? '');
  const me = c.me;
  const mine = !c.readOnly && (x.batter === me || x.bowler === me);
  const board = (
    <div className="raised p-4" data-testid="section-cricket-board">
      <div className="flex justify-between"><span className="eyebrow">{L.innings(x.innings ?? 1)}</span>{x.target && <span className="eyebrow" style={{ color: 'var(--amber)' }}>{L.target(x.target)}</span>}</div>
      <div className="flex items-end gap-6 mt-2">
        {[0, 1].map(i => <div key={i}><div className="faint text-[12px]">{i === 0 ? '1st' : '2nd'}</div><div className="font-display text-4xl font-extrabold tabular-nums" data-testid={`text-runs-${i}`}>{x.runs?.[i] ?? 0}</div></div>)}
        <div className="ml-auto text-right"><div className="faint text-[12px]">{L.wickets}</div><div className="font-display text-2xl font-bold">{x.wickets ?? 0}</div></div>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        {[[L.batter, x.batter], [L.bowler, x.bowler]].map(([r, id]) => (
          <div key={r} className="flex items-center gap-2">{id === '$phone' ? <span className="w-8 h-8 rounded-full grid place-items-center raised text-[11px]">{L.phone}</span> : <Avatar p={c.find(id)} size={32} />}<div><div className="faint text-[11px]">{r}</div><div className="font-semibold text-sm">{name(id)}</div></div></div>
        ))}
      </div>
      {x.batting?.some(r => r.length) && (
        <div className="grid grid-cols-2 gap-2 mt-3" data-testid="section-cricket-sides">
          {x.batting.map((side, i) => (
            <div key={i} className="raised p-2">
              <div className="eyebrow mb-1">{L.team(i === 0 ? 'A' : 'B')}</div>
              <div className="flex flex-wrap gap-1">{side.map(pid => <span key={pid} className="flex items-center gap-1 text-[12px]" style={{ fontWeight: pid === x.batter || pid === x.bowler ? 700 : 400 }}>{pid === '$phone' ? L.phone : <><Avatar p={c.find(pid)} size={20} /> {c.find(pid)?.name}</>}</span>)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
  if (v.phase === 'results') return <><CricketResult v={v} c={c} L={L} />{board}</>;
  if (v.phase === 'pick') {
    return (
      <div className="flex flex-col gap-3">
        {board}
        {mine ? (x.ownPick !== undefined
          ? <div className="raised p-4 text-center font-display text-xl font-bold"><Lock size={16} className="inline" /> {L.locked} · {x.ownPick}</div>
          : <div><div className="eyebrow mb-2">{x.batter === me ? L.batter : L.bowler} · {L.pickNum}</div>
            <div className="grid grid-cols-3 gap-2">{[1, 2, 3, 4, 5, 6].map(n => <button key={n} className="btn btn-primary font-display text-3xl !min-h-[72px]" onClick={() => { navigator.vibrate?.(15); void c.act({ type: 'pick', playerId: me, value: n }); }} data-testid={`button-pick-${n}`}>{n}</button>)}</div></div>)
          : <Waiting p={c.find(x.batter)} text={L.pickNum} />}
        <p className="faint text-[12px]">{L.timeoutRule}</p>
      </div>
    );
  }
  const last = x.last;
  return (
    <div className="flex flex-col gap-3">
      {board}
      {last && v.phase !== 'ready' && (
        <div className="rounded-3xl p-4 text-center pop" key={`${x.runs?.join('-')}-${x.wickets}`} style={{ background: last.out ? 'rgba(248,113,113,.14)' : 'rgba(52,211,153,.14)' }} data-testid="text-last-ball">
          <div className="font-display text-3xl font-extrabold">{last.batter || '–'} <span className="faint text-lg">vs</span> {last.bowler || '–'}</div>
          <div className="font-display text-2xl font-bold mt-1" style={{ color: last.out ? 'var(--red)' : 'var(--green)' }}>{last.out ? L.out : L.scored(last.runs)}</div>
          {v.prompt && <p className="muted text-[14px] italic mt-2 leading-snug" data-testid="text-commentary">{v.prompt}</p>}
        </div>
      )}
      {v.phase === 'innings' && <div className="raised p-3 text-center font-semibold" style={{ color: 'var(--amber)' }}>{L.inningsBreak}</div>}
      {c.isHost ? <Btn id="button-bowl" onClick={() => c.act({ type: v.phase === 'ready' ? 'start' : 'next' })}><Play size={18} /> {L.bowl}</Btn> : <Waits L={L} />}
    </div>
  );
}

function CricketResult({ v, c, L }: { v: V; c: Ctx; L: M7Copy }) {
  const tie = v.winner === '';
  const winners = (v.winner ?? '').split(',').filter(id => id && id !== '$phone');
  const server=c.snap.tournament as {id:string;players:{id:string}[];bracket:import('../../../../packages/engine/src/next-games').Bracket;done:string[];currentRoundId:string}|undefined;
  const serverKo=server?.currentRoundId===v.roundId?{id:server.id,bracket:server.bracket,index:server.bracket.champion?-1:openMatch(server.bracket),ids:server.players.map(p=>p.id),done:server.done}:null;
  const [cachedKo, setKo] = useState(() => (c.isHost ? loadKnockout(c.snap.code) : null));
  const ko=c.isHost?(serverKo??cachedKo):null;
  const inKo = !!ko && (!!serverKo||(!!ko.bracket.matches[ko.index] && [ko.bracket.matches[ko.index]!.a, ko.bracket.matches[ko.index]!.b].every(id => ids(v).includes(id ?? ''))));
  // Automatic advance: record this round's winner once.
  useEffect(() => {
    if (!ko || !inKo || tie || ko.done.includes(v.roundId) || !winners[0]) return;
    const bracket = advanceBracket(ko.bracket, ko.index, winners[0]);
    const next = { ...ko, bracket, index: bracket.champion ? -1 : openMatch(bracket), done: [...ko.done, v.roundId] };
    saveKnockout(c.snap.code, next); setKo(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.roundId, tie, inKo]);
  const startMatch = async () => {
    if (!ko || ko.index < 0) return;
    await c.dispatch({ type: 'start', config: { gameId: 'handcricket', lang: localStorage.getItem('pn-content-lang') ?? 'hinglish', seconds: 60, rounds: 1, ...matchConfig(ko) } });
  };
  const champion = ko?.bracket.champion;
  return (
    <div className="flex flex-col gap-3">
      {tie ? <div className="raised p-4 text-center"><div className="font-display text-2xl font-bold">{L.draw}</div><p className="muted text-sm">{L.tieRule}</p></div>
        : winners.length ? <Winners c={c} ids={winners} title={winners.length > 1 ? L.winners : L.winner} />
          : <div className="raised p-4 text-center font-display text-2xl font-bold"><Trophy className="inline" /> {L.phone}</div>}
      <Scores c={c} v={v} />
      {c.isHost && ko && (inKo || ko.done.includes(v.roundId)) && (
        <div className="raised p-3" data-testid="section-bracket">
          <div className="eyebrow mb-2">{L.bracket} · {L.roundOf(ko.bracket.round, ko.bracket.round)}</div>
          {champion ? <Winners c={c} ids={[champion]} title={L.champion} /> : ko.bracket.matches.map((m, i) => (
            <div key={i} className="flex items-center gap-2 py-1 text-sm" style={{ fontWeight: i === ko.index ? 700 : 400 }}>
              <span className="faint w-5">{i + 1}</span>
              <span className="flex-1 truncate" style={{ opacity: m.winner && m.winner !== m.a ? .45 : 1 }}>{c.find(m.a)?.name}</span>
              <span className="faint">vs</span>
              <span className="flex-1 truncate text-right" style={{ opacity: m.winner && m.winner !== m.b ? .45 : 1 }}>{m.b ? c.find(m.b)?.name : L.bye}</span>
            </div>
          ))}
          {tie && <p className="text-sm mt-2" style={{ color: 'var(--amber)' }}>{L.tieReplay}</p>}
          <div className="mt-3 flex gap-2">
            {!champion && <Btn id="button-next-match" onClick={startMatch}>{tie ? <><RotateCcw size={16} /> {L.replay}</> : <><ArrowRight size={16} /> {L.nextMatch}</>}</Btn>}
            {champion && <Btn id="button-clear-bracket" tone="ghost" onClick={() => { saveKnockout(c.snap.code, null); setKo(null); void c.dispatch({type:'end'}); }}>{L.backHub}</Btn>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Pass-only games (read-only views if ever projected to a room) ---------- */
function EkMinute({ v, c, L }: { v: V; c: Ctx; L: M7Copy }) {
  const counts = v.expansion?.counts ?? {};
  const rows = useMemo(() => [...v.players].sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0)), [v.players, counts]);
  return (
    <div className="flex flex-col gap-3">
      <div className="raised p-4"><div className="font-display text-xl font-bold">{v.prompt}</div><div className="faint text-sm mt-1">{L.needs}: {(v.expansion?.supplies ?? []).join(', ') || L.noSupplies}</div></div>
      {Object.keys(counts).length > 0 && rows.map(p => <div key={p.id} className="flex items-center gap-2"><Avatar p={c.find(p.id)} size={28} /><span className="flex-1">{c.find(p.id)?.name}</span><span className="font-display font-bold">{counts[p.id] ?? '–'}</span></div>)}
      <Scores c={c} v={v} />
    </div>
  );
}
function Gunguna({ v, c, L }: { v: V; c: Ctx; L: M7Copy }) {
  return (
    <div className="flex flex-col gap-3">
      {v.currentPlayerId && <Waiting p={c.find(v.currentPlayerId)} text={L.hum} />}
      <p className="faint text-sm">{L.noLyrics}</p>
      <Scores c={c} v={v} />
    </div>
  );
}
