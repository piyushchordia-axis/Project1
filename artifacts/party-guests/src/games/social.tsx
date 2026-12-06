import { useState } from 'react';
import type { ReactNode } from 'react';
import { Check, Play, SkipForward } from 'lucide-react';
import { useT, useTr } from '@/lib/i18n';
import { Avatar } from '@/components/bits';
import { Btn, HostOnly, PartyResults, PickPlayer, Scores, Waiting, Who, type Ctx, type V } from './shared';

export default function SocialFamily({ id, v, c }: { id: string; v: V; c: Ctx }) {
  if (id === 'tod' || id === 'nhie') return <TodNhie v={v} c={c} id={id} />;
  if (v.phase === 'results') return <><PartyResults v={v} c={c} /><Scores c={c} v={v} /></>;
  if (id === 'ttal') return <Ttal v={v} c={c} />;
  return <Poll v={v} c={c} id={id as 'mlt' | 'wyr'} />;
}

function expired(v: V) { return v.deadline !== null && Date.now() >= v.deadline; }

export function RoundControls({ c, v, startLabel }: { c: Ctx; v: V; startLabel?: string }) {
  const tr = useTr();
  return (
    <HostOnly c={c}>
      {v.phase === 'ready' && <Btn id="button-start-round" onClick={() => c.act({ type: 'start' })}><Play size={18} /> {startLabel ?? tr('Start round', 'राउंड शुरू', 'Round shuru')}</Btn>}
      {v.phase === 'play' && <Btn tone="amber" id="button-timeout" disabled={!expired(v)} onClick={() => c.act({ type: 'timeout' })}>{tr('Close round', 'राउंड बंद करें', 'Round band karo')}</Btn>}
      {v.phase === 'reveal' && <Btn id="button-next" onClick={() => c.act({ type: 'next' })}><SkipForward size={18} /> {tr('Next', 'अगला', 'Agla')}</Btn>}
    </HostOnly>
  );
}

function Bar({ label, n, total, hot, left }: { label: ReactNode; n: number; total: number; hot?: boolean; left?: ReactNode }) {
  return (
    <div className="raised p-3 flex items-center gap-3 relative overflow-hidden" style={{ borderColor: hot ? 'var(--amber)' : undefined }}>
      <div className="absolute inset-0 origin-left" style={{ transform: `scaleX(${total ? n / total : 0})`, background: hot ? 'rgba(245,158,11,.18)' : 'rgba(139,92,246,.18)', transition: 'transform .5s cubic-bezier(.2,.8,.2,1)' }} />
      {left}<span className="relative flex-1 font-semibold">{label}</span><span className="relative font-display text-xl font-bold tabular-nums">{n}</span>
    </div>
  );
}

function Poll({ v, c, id }: { v: V; c: Ctx; id: 'mlt' | 'wyr' }) {
  const tr = useTr();
  const voted = v.choice !== undefined;
  const total = Object.values(v.tally ?? {}).reduce((a, b) => a + b, 0);
  const max = Math.max(0, ...Object.values(v.tally ?? {}));
  return (
    <div className="flex flex-col gap-3">
      {v.phase === 'ready' ? <Waiting text={tr('Host opens the next question', 'होस्ट अगला सवाल खोलेगा', 'Host agla sawaal kholega')} />
        : <blockquote className="font-display text-[26px] leading-tight font-bold pop" key={v.prompt} data-testid="text-prompt">{v.prompt}</blockquote>}
      {id === 'wyr' && v.phase !== 'ready' && (v.options ?? []).slice(0, 2).map((o, i) => (
        v.phase === 'play' && !voted && !c.readOnly
          ? <Btn key={i} tone={i ? 'amber' : 'primary'} id={`button-option-${i}`} onClick={() => c.act({ type: 'vote', value: i })}>{o}</Btn>
          : <Bar key={i} label={o} n={v.tally?.[String(i)] ?? 0} total={total} hot={v.choice === i} left={v.choice === i ? <Check size={16} className="relative" /> : undefined} />
      ))}
      {id === 'mlt' && v.phase === 'play' && !voted && !c.readOnly && <PickPlayer c={c} ids={v.players.map(p => p.id)} label={tr('Vote anonymously', 'गुप्त वोट', 'Secret vote')} id="button-vote" onPick={t => c.act({ type: 'vote', targetId: t })} />}
      {id === 'mlt' && v.phase === 'play' && voted && <p className="raised p-3 font-semibold">{tr('Vote locked. Nobody sees who you picked.', 'वोट हो गया। किसी को नहीं दिखेगा।', 'Vote lock. Kisi ko nahi dikhega.')}</p>}
      {id === 'mlt' && v.phase === 'reveal' && v.players.map(p => p.id).filter(pid => (v.tally?.[pid] ?? 0) > 0).sort((a, b) => (v.tally![b] ?? 0) - (v.tally![a] ?? 0)).map(pid => (
        <Bar key={pid} label={c.find(pid)?.name} n={v.tally![pid]!} total={total} hot={v.tally![pid] === max} left={<span className="relative"><Avatar p={c.find(pid)} size={30} /></span>} />
      ))}
      {v.phase === 'play' && <p className="faint text-sm">{v.votesCast}/{v.players.length} {tr('voted', 'वोट पड़े', 'vote pade')}</p>}
      <RoundControls c={c} v={v} />
    </div>
  );
}

function Ttal({ v, c }: { v: V; c: Ctx }) {
  const tr = useTr();
  const speaker = v.currentPlayerId;
  const isSpeaker = speaker === c.me && !c.readOnly;
  const [lines, setLines] = useState(['', '', '']);
  const [lie, setLie] = useState<number | null>(null);
  const myVote = v.votes?.[c.me];
  const [picked, setPicked] = useState<{ k: string; i: number } | null>(null);
  const roundKey = `${v.round}-${speaker}`;
  return (
    <div className="flex flex-col gap-3">
      <Who p={c.find(speaker)} label={tr('Speaker', 'बोलने वाला', 'Speaker')} />
      {v.phase === 'write' && (isSpeaker ? (
        <form className="flex flex-col gap-2" onSubmit={e => { e.preventDefault(); if (lie !== null) void c.act({ type: 'submit', text: JSON.stringify(lines.map(l => l.trim())), value: lie }); }}>
          {lines.map((l, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input className="input" maxLength={160} value={l} placeholder={`${tr('Statement', 'बात', 'Baat')} ${i + 1}`} onChange={e => setLines(ls => ls.map((x, j) => j === i ? e.target.value : x))} data-testid={`input-statement-${i}`} />
              <button type="button" className="chip shrink-0" data-on={lie === i} onClick={() => setLie(i)} data-testid={`button-lie-${i}`}>{tr('Lie', 'झूठ', 'Jhooth')}</button>
            </div>
          ))}
          <button className="btn btn-primary" disabled={lie === null || lines.some(l => !l.trim())} data-testid="button-submit-statements">{tr('Lock statements', 'बातें लॉक करें', 'Lock karo')}</button>
        </form>
      ) : <Waiting p={c.find(speaker)} text={tr('is writing', 'लिख रहे हैं', 'likh rahe hain')} />)}
      {v.phase !== 'write' && (v.statements ?? []).map((s, i) => {
        const reveal = v.phase === 'reveal';
        const isLie = reveal && v.choice === i;
        const votesFor = reveal ? Object.values(v.votes ?? {}).filter(x => x === String(i)).length : 0;
        const canVote = v.phase === 'play' && !isSpeaker && !c.readOnly && myVote === undefined && picked?.k !== roundKey;
        const mine = picked?.k === roundKey && picked.i === i;
        return (
          <button key={i} disabled={!canVote} data-testid={`button-statement-${i}`}
            onClick={async () => { if (await c.act({ type: 'vote', value: i })) setPicked({ k: roundKey, i }); }}
            className="raised p-4 text-left flex gap-3 items-start" style={{ borderColor: isLie ? 'var(--pink)' : mine ? 'var(--violet)' : undefined, background: isLie ? 'rgba(236,72,153,.14)' : undefined }}>
            <span className="font-display font-bold" style={{ color: 'var(--faint)' }}>{i + 1}</span>
            <span className="flex-1 text-[17px]">{s}</span>
            {isLie && <span className="font-display font-bold" style={{ color: 'var(--pink)' }}>{tr('LIE', 'झूठ', 'JHOOTH')}</span>}
            {reveal && <span className="font-display tabular-nums faint">{votesFor}</span>}
          </button>
        );
      })}
      {v.phase === 'play' && isSpeaker && <p className="faint text-sm">{tr('Your lie is', 'आपका झूठ', 'Tumhara jhooth')} #{(v.choice ?? 0) + 1} · {v.votesCast}/{v.players.length - 1}</p>}
      {v.phase === 'reveal' && <Scores c={c} v={v} />}
      <RoundControls c={c} v={v} />
    </div>
  );
}

function TodNhie({ v, c, id }: { v: V; c: Ctx; id: 'tod' | 'nhie' }) {
  const { t } = useT();
  if (v.phase === 'results') return <PartyResults v={v} c={c} />;
  const mine = v.currentPlayerId === c.me && !c.readOnly;
  const have = Object.keys(v.votes ?? {});
  return (
    <div className="flex flex-col gap-4">
      <Who p={c.find(v.currentPlayerId)} label={t('turnOf')} big />
      {v.phase === 'choose' && id === 'tod' && (mine ? (
        <div><p className="font-display text-2xl font-bold mb-3">{t('chooseTD')}</p>
          <div className="grid grid-cols-2 gap-3">
            <Btn id="button-truth" onClick={() => c.act({ type: 'choose', text: 'truth' })}>{t('truth')}</Btn>
            <Btn id="button-dare" tone="amber" onClick={() => c.act({ type: 'choose', text: 'dare' })}>{t('dare')}</Btn>
          </div></div>
      ) : <Waiting p={c.find(v.currentPlayerId)} text={t('chooseTD')} />)}
      {v.phase === 'choose' && id === 'nhie' && (c.isHost
        ? <Btn id="button-start-round" onClick={() => c.act({ type: 'start' })}>{t('startRound')}</Btn>
        : <p className="muted">{t('waitingHost')}</p>)}
      {v.phase === 'prompt' && (
        <>
          <blockquote className="font-display text-[28px] leading-tight font-bold pop rounded-3xl p-5" key={v.prompt} style={{ background: 'var(--raised)', borderLeft: '4px solid var(--pink)' }} data-testid="text-prompt">{v.prompt}</blockquote>
          {id === 'nhie' && (
            <div>
              {!c.readOnly && !have.includes(c.me) && <Btn tone="amber" id="button-have" onClick={() => c.act({ type: 'have', playerId: c.me })}>{t('iHave')}</Btn>}
              <div className="flex flex-wrap gap-2 mt-3">{have.map(pid => <Avatar key={pid} p={c.find(pid)} size={36} />)}</div>
              <p className="faint text-sm mt-1">{have.length} {t('haveCount')}</p>
            </div>
          )}
          {mine && (
            <div className="grid grid-cols-2 gap-3">
              <Btn id="button-done" onClick={() => c.act({ type: 'done' })}><Check size={18} /> {t('done')}</Btn>
              <Btn id="button-skip" tone="ghost" onClick={() => c.act({ type: 'skip' })}><SkipForward size={18} /> {t('skip')}</Btn>
            </div>
          )}
        </>
      )}
    </div>
  );
}
