import { SkipForward, Vote } from 'lucide-react';
import type { ImposterView } from '../../../../packages/engine/src/imposter';
import { useT, pickCopy } from '@/lib/i18n';
import { Avatar, HoldSecret, SecretLine } from '@/components/bits';
import { Btn, Handoff, HostOnly, PartyResults, PickPlayer, RoleTable, TextGuess, Waiting, Who, Winners, type Ctx, type V } from './shared';
import Mafia from './mafia';

export default function SecretFamily({ id, v, c }: { id: string; v: V; c: Ctx }) {
  if (id === 'imposter') return <Imposter v={v as unknown as ImposterView} c={c} />;
  if (id === 'jasoos') return <Jasoos v={v} c={c} />;
  if (id === 'rmcs') return <Rmcs v={v} c={c} />;
  if (id === 'mafia') return <Mafia v={v} c={c} />;
  return <Wink v={v} c={c} />;
}

function Imposter({ v, c }: { v: ImposterView; c: Ctx }) {
  const { t } = useT();
  const ids = v.players.map(p => p.id);
  if (v.phase === 'handoff') {
    const revealed = ids.slice(0, ids.indexOf(v.currentPlayerId ?? '') < 0 ? 0 : ids.indexOf(v.currentPlayerId ?? ''));
    return <Handoff c={c} current={v.currentPlayerId} revealed={revealed} secret={() => (
      <>
        <SecretLine k={t('secretRole')} v={v.role === 'imposter' ? 'Imposter' : 'Player'} />
        <SecretLine k={t('word')} v={v.word} big />
        <SecretLine k={t('hint')} v={v.hint} />
        <SecretLine k={t('category')} v={v.category} />
      </>
    )} />;
  }
  if (v.phase === 'clues') return (
    <div>
      <p className="muted">{t('category')}: <b>{v.category}</b></p>
      <div className="mt-3"><Who p={c.find(v.currentPlayerId)} label={t('clueTurn')} big /></div>
      <HostOnly c={c}><Btn id="button-next-clue" onClick={() => c.act({ type: 'nextClue' })}><SkipForward size={18} /> {t('nextClue')}</Btn></HostOnly>
    </div>
  );
  if (v.phase === 'discussion') return (
    <div>
      <p className="font-display text-2xl font-bold">{t('discussion')}</p>
      <p className="muted">{t('category')}: {v.category}</p>
      <HostOnly c={c}><Btn id="button-start-vote" onClick={() => c.act({ type: 'startVote' })}><Vote size={18} /> {t('startVote')}</Btn></HostOnly>
    </div>
  );
  if (v.phase === 'vote') {
    const mine = v.currentPlayerId === c.me && !c.readOnly;
    return (
      <div className="flex flex-col gap-3">
        <p className="muted">{v.votesCast}/{v.players.length} {t('votesCast')}</p>
        {mine ? <><p className="font-display text-2xl font-bold">{t('voteFor')}</p>
          <PickPlayer c={c} ids={ids.filter(id => id !== c.me)} label={t('yourVote')} id="button-cast-vote" onPick={id => c.act({ type: 'vote', playerId: c.me, targetId: id })} /></>
          : <Waiting p={c.find(v.currentPlayerId)} text={t('voteFor')} />}
      </div>
    );
  }
  if (v.phase === 'guess') {
    const mine = v.currentPlayerId === c.me && !c.readOnly;
    return (
      <div className="flex flex-col gap-3">
        <p className="muted">{t('caught')}: {(v.caughtIds ?? []).map(id => c.find(id)?.name).join(', ')}</p>
        {mine ? <><p className="font-display text-2xl font-bold">{t('guessWord')}</p><TextGuess label={t('word')} onSend={w => c.act({ type: 'guess', playerId: c.me, word: w })} /></>
          : <Waiting p={c.find(v.currentPlayerId)} text={t('guessWord')} />}
      </div>
    );
  }
  const imp = v.imposterIds ?? [];
  const winIds = v.winner === 'imposters' ? imp : ids.filter(id => !imp.includes(id));
  return (
    <div>
      <SecretLine k={t('theWord')} v={v.word} big />
      <div className="mt-4"><Winners c={c} ids={winIds} title={`${t('winners')} · ${v.winner === 'imposters' ? t('imposters') : t('thePlayers')}`} /></div>
      {v.votes && <RoleTable c={c} roles={Object.fromEntries(Object.entries(v.votes).map(([a, b]) => [a, `→ ${c.find(b)?.name ?? ''}`]))} />}
      <p className="muted mt-3">{t('imposters')}: <b style={{ color: 'var(--pink)' }}>{imp.map(id => c.find(id)?.name).join(', ')}</b></p>
    </div>
  );
}

function Jasoos({ v, c }: { v: V; c: Ctx }) {
  const { t,lang } = useT();
  const b=pickCopy({
    en:{vote:'Private accusation vote',yes:'Yes — accuse',no:'No — keep asking',rule:'Everyone votes privately. More than half of all players must agree. A tie or rejection resumes questions without resetting the timer.',nominee:'Proposed Jasoos',saved:'Your vote is saved. Waiting for everyone.',rejected:'No majority. Keep asking questions.'},
    hi:{vote:'निजी आरोप मतदान',yes:'हाँ — आरोप सही',no:'नहीं — सवाल जारी',rule:'सभी निजी वोट दें। कुल खिलाड़ियों में आधे से ज़्यादा की सहमति ज़रूरी है। बराबरी या असहमति पर सवाल जारी; घड़ी रीसेट नहीं होगी।',nominee:'प्रस्तावित जासूस',saved:'आपका वोट सहेजा गया। बाकी खिलाड़ियों का इंतज़ार है।',rejected:'बहुमत नहीं मिला। सवाल जारी रखें।'},
    hinglish:{vote:'Private accusation vote',yes:'Haan — accuse karo',no:'Nahi — sawaal jaari',rule:'Sab privately vote karein. Aadhe se zyada players ki haan chahiye. Tie ya rejection par sawaal jaari; timer reset nahi hoga.',nominee:'Proposed Jasoos',saved:'Vote save hua. Baaki players ka intezaar.',rejected:'Majority nahi mili. Sawaal jaari rakho.'},
  },lang);
  const secret = () => (<><SecretLine k={t('secretRole')} v={v.secret?.role} /><SecretLine k={t('place')} v={v.secret?.text} big /><SecretLine k={t('category')} v={v.category} /></>);
  if (v.phase === 'handoff') return <Handoff c={c} current={v.currentPlayerId} revealed={v.revealed} secret={secret} />;
  if (v.phase === 'results') return <PartyResults v={v} c={c} />;
  const spy = v.secret?.role === 'spy';
  const expired = v.deadline !== null && Date.now() >= v.deadline;
  return (
    <div className="flex flex-col gap-4">
      {v.category && <p className="muted">{t('category')}: <b>{v.category}</b></p>}
      {!c.readOnly && v.secret && <HoldSecret>{secret}</HoldSecret>}
      <p className="muted">{b.rule}</p>
      {v.phase==='vote'?<div className="raised p-4 flex flex-col gap-3">
        <h3>{b.vote}</h3><p>{b.nominee}: <b>{c.find(v.nomineeId)?.name}</b></p><p>{v.votesCast}/{v.players.length}</p>
        {!c.readOnly&&(v.choice===undefined?<><Btn id="jasoos-vote-yes" onClick={()=>c.act({type:'vote',playerId:c.me,value:1})}>{b.yes}</Btn><Btn tone="ghost" id="jasoos-vote-no" onClick={()=>c.act({type:'vote',playerId:c.me,value:0})}>{b.no}</Btn></>:<p>{b.saved}</p>)}
      </div>:<>
        {v.log[v.log.length-1]==='accusation_rejected'&&<p>{b.rejected}</p>}
        {!c.readOnly&&<div><p className="font-display text-xl font-bold mb-2">{t('accuse')}</p><PickPlayer c={c} ids={v.players.map(p=>p.id).filter(id=>id!==c.me)} label={t('accuse')} id="button-accuse" onPick={id=>c.act({type:'accuse',targetId:id})}/></div>}
      </>}
      {!c.readOnly&&spy&&<div><p className="font-display text-xl font-bold mb-2">{t('youAreSpy')}</p><TextGuess label={t('place')} onSend={s=>c.act({type:'guess',playerId:c.me,text:s})}/></div>}
      <HostOnly c={c}><Btn tone="amber" id="button-timeout" disabled={!expired} onClick={() => c.act({ type: 'timeout' })}>{t('declareTimeout')}</Btn></HostOnly>
    </div>
  );
}

/* ---------- Raja Mantri Chor Sipahi ---------- */
function Rmcs({ v, c }: { v: V; c: Ctx }) {
  const { t } = useT();
  if (v.phase === 'handoff') return <Handoff c={c} current={v.currentPlayerId} revealed={v.revealed} secret={() => <SecretLine k={t('secretRole')} v={v.secret?.role} big />} />;
  const scores = (
    <div className="mt-4 grid grid-cols-2 gap-2">
      {v.players.map(p => <div key={p.id} className="raised px-3 py-2 flex items-center gap-2"><Avatar p={c.find(p.id)} size={28} /><span className="flex-1 truncate text-sm font-semibold">{c.find(p.id)?.name}</span><span className="font-display font-bold tabular-nums">{v.scores[p.id] ?? 0}</span></div>)}
    </div>
  );
  if (v.phase === 'accuse') {
    const mantri = v.currentPlayerId; const raja = v.revealed;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex gap-4 flex-wrap">{raja.map(id => <Who key={id} p={c.find(id)} label="Raja" />)}<Who p={c.find(mantri)} label="Mantri" /></div>
        {mantri === c.me && !c.readOnly
          ? <><p className="font-display text-2xl font-bold">{t('mantriPick')}</p><PickPlayer c={c} ids={v.players.map(p => p.id).filter(id => id !== c.me && !raja.includes(id))} label={t('accuse')} id="button-accuse" onPick={id => c.act({ type: 'accuse', playerId: c.me, targetId: id })} /></>
          : <Waiting p={c.find(mantri)} text={t('mantriPick')} />}
        {scores}
      </div>
    );
  }
  if (v.phase === 'roundResult') return (
    <div>
      <p className="font-display text-2xl font-bold" style={{ color: v.log[v.log.length - 1] === 'correct' ? 'var(--green)' : 'var(--red)' }}>{v.log[v.log.length - 1] === 'correct' ? 'Chor pakda gaya' : 'Chor bach gaya'}</p>
      {v.votes && <RoleTable c={c} roles={v.votes} highlight={r => r === 'Chor'} />}
      {scores}
      <HostOnly c={c}><Btn id="button-next-round" onClick={() => c.act({ type: 'next' })}><SkipForward size={18} /> {t('next')}</Btn></HostOnly>
    </div>
  );
  return <><PartyResults v={v} c={c} />{scores}</>;
}

/* ---------- Wink Murder ---------- */
function Wink({ v, c }: { v: V; c: Ctx }) {
  const { t } = useT();
  const secret = () => <SecretLine k={t('secretRole')} v={v.secret?.role} big />;
  if (v.phase === 'handoff') return <Handoff c={c} current={v.currentPlayerId} revealed={v.revealed} secret={secret} />;
  if (v.phase === 'results') return <PartyResults v={v} c={c} />;
  const role = v.secret?.role; const out = v.out.includes(c.me);
  const canAccuse = !c.readOnly && !out && role !== 'killer';
  return (
    <div className="flex flex-col gap-4">
      {!c.readOnly && v.secret && <HoldSecret>{secret}</HoldSecret>}
      {v.out.length > 0 && <p className="muted">{t('outList')}: {v.out.map(id => c.find(id)?.name).join(', ')}</p>}
      {!c.readOnly && !out && role !== 'killer' && <Btn tone="danger" id="button-out" onClick={() => c.act({ type: 'out', playerId: c.me })}>{t('imOut')}</Btn>}
      {canAccuse && (
        <div>
          <p className="font-display text-xl font-bold mb-2">{t('accuse')}</p>
          <PickPlayer c={c} ids={v.players.map(p => p.id).filter(id => id !== c.me && !v.out.includes(id))} label={t('accuse')} id="button-accuse" onPick={id => c.act({ type: 'accuse', playerId: c.me, targetId: id })} />
        </div>
      )}
    </div>
  );
}
