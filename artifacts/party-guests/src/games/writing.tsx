import { useState, type ReactNode,type CSSProperties } from 'react';
import { Check, EyeOff, Info, Play, Send, ShieldOff, SkipForward, Sparkles, Trophy } from 'lucide-react';
import { useTr } from '@/lib/i18n';
import { Avatar } from '@/components/bits';
import { Btn, HostOnly, Scores, Winners, type Ctx, type V } from './shared';

type Tr = ReturnType<typeof useTr>;
const expired = (v: V) => v.deadline !== null && Date.now() >= v.deadline;

/** Jhootha, Punchline and Kitna Jaante Ho: room-only writing games. */
export default function WritingFamily({ id, v, c }: { id: string; v: V; c: Ctx }) {
  const tr = useTr();
  const kitna = id === 'kitna';
  return (
    <div className="flex flex-col gap-4" style={{'--game-accent':id==='jhootha'?'var(--amber)':id==='punchline'?'var(--pink)':'var(--cyan)'} as CSSProperties} data-testid="section-writing">
      <Notices v={v} tr={tr} />
      {v.phase === 'results' ? <Results v={v} c={c} id={id} tr={tr} /> : (
        <>
          {v.prompt && <Prompt v={v} c={c} kitna={kitna} />}
          {v.phase === 'ready' && <ReadyPanel c={c} tr={tr} id={id} />}
          {!kitna && v.phase === 'writing' && <WritePanel v={v} c={c} id={id} tr={tr} />}
          {!kitna && (v.phase === 'voting' || v.phase === 'reveal') && <Responses v={v} c={c} id={id} tr={tr} />}
          {kitna && v.phase === 'star' && <StarPanel v={v} c={c} tr={tr} />}
          {kitna && v.phase === 'guessing' && <GuessPanel v={v} c={c} tr={tr} />}
          {kitna && v.phase === 'reveal' && <KitnaReveal v={v} c={c} tr={tr} />}
          <Controls v={v} c={c} tr={tr} />
        </>
      )}
    </div>
  );
}

function Notices({ v, tr }: { v: V; tr: Tr }) {
  const last = v.log[v.log.length - 1];
  const map: Record<string, string> = {
    insufficient_answers: tr('Nobody wrote an answer in time, so there was nothing to vote on. No points this round.', 'समय पर किसी ने जवाब नहीं लिखा, इसलिए वोट के लिए कुछ नहीं था। इस राउंड कोई अंक नहीं।', 'Time pe kisi ne answer nahi likha, toh vote ke liye kuch nahi tha. Is round koi points nahi.'),
    answer_removed_round_skipped: tr('The host removed an answer, so this whole question was skipped with no points.', 'होस्ट ने एक जवाब हटाया, इसलिए पूरा सवाल बिना अंकों के छोड़ दिया गया।', 'Host ne ek jawab hataya, toh poora sawaal bina points ke skip hua.'),
    answers_removed: tr('The host removed every eligible answer, so this round was skipped without points.', 'होस्ट ने सारे योग्य जवाब हटा दिए, इसलिए यह राउंड बिना अंक के छूट गया।', 'Host ne saare eligible answers hata diye, toh yeh round bina points ke skip hua.'),
    star_did_not_answer: tr('The star didn’t answer in time, so nobody could guess. No points this round.', 'स्टार ने समय पर जवाब नहीं दिया, इसलिए कोई अंदाज़ा नहीं लगा। इस राउंड कोई अंक नहीं।', 'Star ne time pe jawab nahi diya, toh koi guess nahi hua. Is round koi points nahi.'),
    player_left: tr('A star left or fewer than 3 players remained, so the game ended. Points already earned are kept.', 'स्टार चला गया या 3 से कम खिलाड़ी बचे, इसलिए खेल ख़त्म। पहले मिले अंक बने रहेंगे।', 'Star chala gaya ya 3 se kam players bache, toh game khatam. Pehle ke points safe hain.'),
  };
  if (!last || !map[last] || (last !== 'player_left' && v.phase !== 'reveal')) return null;
  return <div className="raised p-3 flex gap-2 text-[15px]" style={{ borderColor: 'rgba(245,158,11,.45)' }} data-testid="text-round-notice"><Info size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--amber)' }} />{map[last]}</div>;
}

function Prompt({ v, c, kitna }: { v: V; c: Ctx; kitna: boolean }) {
  const tr = useTr();
  const stars = (v.starIds ?? []).map(id => c.find(id)).filter(Boolean);
  return (
    <div className="rounded-3xl p-5 rise" style={{ background:'var(--raised)', border: '1px solid var(--game-accent)' }} data-testid="text-prompt">
      {kitna && stars.length > 0 && (
        <div className="flex items-center gap-2 mb-2">
          {stars.map(p => <Avatar key={p!.id} p={p} size={30} />)}
          <span className="eyebrow">{stars.length === 2 ? tr('The couple', 'जोड़ी', 'Jodi') : tr('The star', 'स्टार', 'Star')} · {stars.map(p => p!.name).join(' & ')}</span>
        </div>
      )}
      <p className="font-display text-2xl font-bold leading-snug">{v.prompt}</p>
    </div>
  );
}

function ReadyPanel({ c, tr, id }: { c: Ctx; tr: Tr; id: string }) {
  const how = id === 'jhootha'
    ? tr('Everyone writes a believable fake answer. Then pick the real one from the mix.', 'हर कोई एक भरोसेमंद नकली जवाब लिखे। फिर मिले-जुले जवाबों में असली चुनें।', 'Sab ek believable fake jawab likho. Phir mix mein se asli wala chuno.')
    : id === 'punchline'
      ? tr('Everyone writes the funniest finish. Then vote for your favourite—not your own.', 'हर कोई सबसे मज़ेदार जवाब लिखे। फिर अपना छोड़कर पसंदीदा को वोट दें।', 'Sab sabse funny ending likho. Phir apna chhod ke favourite ko vote do.')
      : tr('The star answers privately first. Then everyone guesses what they said.', 'पहले स्टार चुपके से जवाब देता है। फिर सब अंदाज़ा लगाते हैं।', 'Pehle star chupke se jawab deta hai. Phir sab guess karte hain.');
  return (
    <div className="raised p-4">
      <p className="muted">{how}</p>
      {!c.isHost && <p className="faint text-sm mt-2">{tr('Waiting for the host to start the timer.', 'होस्ट के टाइमर शुरू करने का इंतज़ार।', 'Host ke timer start karne ka wait.')}</p>}
    </div>
  );
}

function AnswerBox({ onSend, label, tr }: { onSend: (s: string) => Promise<boolean>; label: string; tr: Tr }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const value = text.trim(); if (!value || busy) return;
    setBusy(true);
    // On rejection the dispatch toast shows the server error and the draft stays for a retry.
    const ok = await onSend(value);
    setBusy(false); if (ok) setText('');
  };
  return (
    <form className="flex flex-col gap-2" onSubmit={e => { e.preventDefault(); void send(); }}>
      <textarea className="input !py-3 min-h-[96px] resize-none" maxLength={200} value={text} onChange={e => setText(e.target.value)} placeholder={label} aria-label={label} data-testid="input-answer" />
      <div className="flex items-center justify-between gap-3">
        <span className="faint text-[12px] tabular-nums">{text.trim().length}/200</span>
        <button className="btn btn-primary" disabled={!text.trim() || busy} data-testid="button-submit-answer"><Send size={16} /> {tr('Lock it in', 'पक्का करें', 'Lock karo')}</button>
      </div>
    </form>
  );
}

function Saved({ text, tr }: { text?: string; tr: Tr }) {
  return (
    <div className="raised p-4 pop" style={{ borderColor: 'rgba(52,211,153,.45)' }} data-testid="text-my-answer">
      <div className="eyebrow flex items-center gap-1" style={{ color: 'var(--green)' }}><Check size={13} /> {tr('Saved · only you see this', 'सहेजा गया · सिर्फ़ आपको दिखता है', 'Save ho gaya · sirf tumhe dikhta hai')}</div>
      {text && <p className="mt-1 font-semibold break-words">{text}</p>}
    </div>
  );
}

function activeIds(v: V) { return v.players.filter(p => !v.out.includes(p.id)).map(p => p.id); }

function Count({ n, total, label }: { n: number; total: number; label: string }) {
  return (
    <div className="flex items-center gap-3" data-testid="text-progress">
      <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: 'var(--raised)' }}>
        <div className="h-full rounded-full origin-left" style={{ width: '100%', transform: `scaleX(${total ? Math.min(1, n / total) : 0})`, background: 'linear-gradient(90deg, var(--violet), var(--pink))', transition: 'transform .4s ease' }} />
      </div>
      <span className="font-display font-bold tabular-nums text-sm">{n}/{total} {label}</span>
    </div>
  );
}

function WritePanel({ v, c, id, tr }: { v: V; c: Ctx; id: string; tr: Tr }) {
  const total = activeIds(v).length;
  const canWrite = !c.readOnly && activeIds(v).includes(c.me);
  return (
    <div className="flex flex-col gap-3">
      {canWrite && (v.submitted ? <Saved text={v.myAnswer} tr={tr} /> : (
        <AnswerBox tr={tr} label={id === 'jhootha' ? tr('Write a fake answer that sounds true', 'सच जैसा लगने वाला नकली जवाब लिखें', 'Sach jaisa lagne wala fake jawab likho') : tr('Write your punchline', 'अपनी पंचलाइन लिखें', 'Apni punchline likho')}
          onSend={text => c.act({ type: 'submit', playerId: c.me, text })} />
      ))}
      <Count n={v.submittedCount ?? 0} total={total} label={tr('written', 'लिखे', 'likhe')} />
    </div>
  );
}

function RemovedText({ tr }: { tr: Tr }) {
  return <span className="inline-flex items-center gap-1.5 italic faint"><EyeOff size={14} /> {tr('Removed by host', 'होस्ट ने हटाया', 'Host ne hataya')}</span>;
}

function Responses({ v, c, id, tr }: { v: V; c: Ctx; id: string; tr: Tr }) {
  const [target, setTarget] = useState<string | null>(null);
  const rows = v.responses ?? [];
  const reveal = v.phase === 'reveal';
  const voter = !c.readOnly && activeIds(v).includes(c.me) && v.phase === 'voting';
  const voted = v.myBallot !== undefined;
  const voters = activeIds(v).length;
  const finalRound = id === 'punchline' && v.round === v.rounds;
  return (
    <div className="flex flex-col gap-2">
      <div className="eyebrow">{reveal ? tr('The reveal', 'खुलासा', 'Reveal') : id === 'jhootha' ? tr('Which one is real?', 'असली कौन सा है?', 'Asli kaunsa hai?') : tr('Vote for the funniest', 'सबसे मज़ेदार को वोट दें', 'Sabse funny ko vote do')}</div>
      {voter && voted && v.myBallot === '' && <p className="faint text-sm">{tr('No one else’s answer is left for you to vote on.', 'आपके वोट के लिए किसी और का जवाब नहीं बचा।', 'Tumhare vote ke liye kisi aur ka jawab nahi bacha.')}</p>}
      {rows.map((r, i) => {
        const own = r.id === v.ownResponseId;
        const picked = v.myBallot === r.id;
        const votes = v.tally?.[r.id] ?? 0;
        const authors = (r.authors ?? []).map(a => c.find(a)).filter(Boolean);
        return (
          <div key={r.id} className="raised p-3 rise" style={{ animationDelay: `${i * 50}ms`, borderColor: reveal && r.truth ? 'var(--green)' : picked ? 'var(--violet)' : undefined, background: reveal && r.truth ? 'rgba(52,211,153,.1)' : undefined }} data-testid={`card-response-${r.id}`}>
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0 break-words font-semibold text-[17px]">{r.text ? r.text : <RemovedText tr={tr} />}</div>
              {reveal && <span className="font-display font-bold tabular-nums shrink-0" data-testid={`text-votes-${r.id}`}>{votes} {tr('votes', 'वोट', 'votes')}</span>}
            </div>
            {reveal && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
                {r.truth ? <span className="chip !min-h-[26px] !text-[12px]" style={{ color: 'var(--green)', borderColor: 'var(--green)' }}><Sparkles size={12} /> {tr('The truth', 'सच', 'Sach')}</span>
                  : authors.map(p => <span key={p!.id} className="inline-flex items-center gap-1.5"><Avatar p={p} size={22} /><span className="font-semibold">{p!.name}</span></span>)}
                {!r.truth && authors.length > 1 && <span className="faint">{tr('same fake, each writer gets full credit', 'एक ही नकली, हर लेखक को पूरे अंक', 'same fake, har writer ko poore points')}</span>}
              </div>
            )}
            {voter && !voted && (
              <button className="btn btn-ghost btn-sm mt-2 w-full" disabled={own} onClick={() => void c.act({ type: 'vote', playerId: c.me, targetId: r.id })} data-testid={`button-vote-${r.id}`}>
                {own ? tr('Your answer', 'आपका जवाब', 'Tumhara jawab') : tr('Pick this', 'यह चुनें', 'Yeh chuno')}
              </button>
            )}
            {voter && picked && <div className="mt-2 text-[13px] font-bold" style={{ color: 'var(--violet)' }}><Check size={13} className="inline" /> {tr('Your vote', 'आपका वोट', 'Tumhara vote')}</div>}
            {c.isHost && !c.readOnly && r.text && (
              <button className="mt-2 text-[12px] faint inline-flex items-center gap-1 underline underline-offset-2" onClick={() => setTarget(r.id)} data-testid={`button-remove-answer-${r.id}`}><ShieldOff size={12} /> {reveal ? tr('Hide text', 'टेक्स्ट छिपाएँ', 'Text chhupao') : id === 'jhootha' ? tr('Remove & skip question', 'हटाएँ और सवाल छोड़ें', 'Hatao aur sawaal skip') : tr('Remove answer', 'जवाब हटाएँ', 'Jawab hatao')}</button>
            )}
          </div>
        );
      })}
      {v.phase === 'voting' && <Count n={v.votesCast} total={voters} label={tr('voted', 'वोट दिए', 'vote kiye')} />}
      <p className="faint text-[13px] leading-snug">{id === 'jhootha'
        ? tr('Find the truth: 1000. Each friend your fake fools: 500 (shared fakes pay every writer).', 'सच पकड़ें: 1000। आपका नकली जितनों को फँसाए, हर एक पर 500 (एक जैसे नकली में सब लेखकों को)।', 'Sach pakdo: 1000. Tumhara fake jitno ko phansaye, har ek pe 500 (same fake ho toh sab writers ko).')
        : finalRound ? tr('Final round: 200 per vote.', 'आख़िरी राउंड: हर वोट पर 200।', 'Final round: har vote pe 200.') : tr('100 per vote. The final round pays double.', 'हर वोट पर 100। आख़िरी राउंड में दोगुना।', 'Har vote pe 100. Final round mein double.')}</p>
      <RemoveConfirm c={c} target={target} reveal={reveal} skip={id === 'jhootha'} onDone={() => setTarget(null)} tr={tr} />
    </div>
  );
}

function RemoveConfirm({ c, target, reveal, onDone, tr, star, skip }: { c: Ctx; target: string | null; reveal: boolean; onDone: () => void; tr: Tr; star?: boolean; skip?: boolean }) {
  if (!target) return null;
  const body = reveal
    ? tr('The text is hidden for everyone. Points already given stay the same.', 'टेक्स्ट सबके लिए छिप जाएगा। दिए गए अंक वैसे ही रहेंगे।', 'Text sabke liye chhup jayega. Diye gaye points same rahenge.')
    : skip ? tr('To keep the true answer secret, removing any answer skips this whole question for everyone. Nobody gets points for it.', 'असली जवाब गुप्त रखने के लिए, कोई भी जवाब हटाने पर यह पूरा सवाल सबके लिए छूट जाएगा। किसी को अंक नहीं मिलेंगे।', 'Asli jawab secret rakhne ke liye, koi bhi jawab hatane se poora sawaal sabke liye skip hoga. Kisi ko points nahi milenge.')
    : star ? tr('The star’s answer is cleared and they answer again. Guesses so far are reset.', 'स्टार का जवाब हटेगा और उन्हें फिर से जवाब देना होगा। अब तक के अंदाज़े हट जाएँगे।', 'Star ka jawab hatega aur dobara dena hoga. Ab tak ke guesses reset honge.')
      : tr('This answer is removed and any votes for it are cancelled.', 'यह जवाब हटेगा और इसके वोट रद्द होंगे।', 'Yeh jawab hatega aur iske votes cancel honge.');
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-4" style={{ background: 'rgba(5,5,12,.7)' }} onClick={onDone} role="dialog" aria-modal="true">
      <div className="card pop w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
        <h3 className="font-display text-2xl font-bold leading-tight">{reveal ? tr('Hide this text?', 'यह टेक्स्ट छिपाएँ?', 'Yeh text chhupaye?') : skip ? tr('Skip this question?', 'यह सवाल छोड़ें?', 'Yeh sawaal skip karein?') : tr('Remove this answer?', 'यह जवाब हटाएँ?', 'Yeh jawab hatayein?')}</h3>
        <p className="muted mt-2 text-[15px]">{body}</p>
        <div className="mt-6 flex gap-3">
          <button className="btn btn-ghost flex-1" onClick={onDone} data-testid="button-remove-cancel">{tr('Cancel', 'रद्द', 'Cancel')}</button>
          <button className="btn btn-danger flex-1" autoFocus onClick={() => { void c.act({ type: 'removeAnswer', targetId: target }); onDone(); }} data-testid="button-remove-confirm">{tr('Remove', 'हटाएँ', 'Hatao')}</button>
        </div>
      </div>
    </div>
  );
}

function NamePick({ c, ids, onPick, tr }: { c: Ctx; ids: string[]; onPick: (id: string) => Promise<boolean>; tr: Tr }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {ids.map(id => { const p = c.find(id); return (
        <Btn key={id} tone="ghost" id={`button-pick-${id}`} onClick={() => onPick(id)}><Avatar p={p} size={28} /> {p?.name ?? tr('Player', 'खिलाड़ी', 'Player')}</Btn>
      ); })}
    </div>
  );
}

function StarPanel({ v, c, tr }: { v: V; c: Ctx; tr: Tr }) {
  const stars = v.starIds ?? [];
  const couple = stars.length === 2;
  const amStar = !c.readOnly && stars.includes(c.me);
  const shown = (a?: string) => (couple && a ? c.find(a)?.name ?? a : a);
  return (
    <div className="flex flex-col gap-3">
      {amStar ? (v.submitted ? <Saved text={shown(v.myAnswer)} tr={tr} /> : (
        <>
          <p className="font-display text-lg font-bold" style={{ color: 'var(--pink)' }}>{tr('Answer honestly—only you can see this.', 'सच बताइए—यह सिर्फ़ आपको दिखता है।', 'Sach batao—yeh sirf tumhe dikhta hai.')}</p>
          {couple ? <NamePick c={c} ids={stars} tr={tr} onPick={id => c.act({ type: 'submit', playerId: c.me, text: id })} />
            : <AnswerBox tr={tr} label={tr('Your short answer', 'आपका छोटा जवाब', 'Tumhara short jawab')} onSend={text => c.act({ type: 'submit', playerId: c.me, text })} />}
        </>
      )) : (
        <div className="raised p-4 text-center">
          <div className="flex justify-center gap-2">{stars.map(id => <Avatar key={id} p={c.find(id)} size={44} />)}</div>
          <p className="muted mt-2">{couple ? tr('The couple is answering separately…', 'जोड़ी अलग-अलग जवाब दे रही है…', 'Jodi alag-alag jawab de rahi hai…') : tr('The star is answering…', 'स्टार जवाब दे रहा है…', 'Star jawab de raha hai…')}</p>
        </div>
      )}
      <Count n={v.submittedCount ?? 0} total={stars.length} label={tr('answered', 'जवाब दिए', 'jawab diye')} />
    </div>
  );
}

function GuessPanel({ v, c, tr }: { v: V; c: Ctx; tr: Tr }) {
  const stars = v.starIds ?? [];
  const couple = stars.length === 2;
  const guesser = !c.readOnly && activeIds(v).includes(c.me) && !stars.includes(c.me);
  const mine = v.myGuesses ?? {};
  const guessers = activeIds(v).filter(id => !stars.includes(id)).length;
  return (
    <div className="flex flex-col gap-3">
      {guesser ? stars.map(star => {
        const p = c.find(star); const done = mine[star];
        return (
          <div key={star} className="raised p-4 flex flex-col gap-2" data-testid={`card-guess-${star}`}>
            <div className="flex items-center gap-2"><Avatar p={p} size={30} /><span className="font-display font-bold">{couple ? tr(`What did ${p?.name ?? 'they'} pick?`, `${p?.name ?? 'उन्होंने'} ने क्या चुना?`, `${p?.name ?? 'Unhone'} ne kya chuna?`) : tr(`What did ${p?.name ?? 'they'} say?`, `${p?.name ?? 'उन्होंने'} ने क्या कहा?`, `${p?.name ?? 'Unhone'} ne kya bola?`)}</span></div>
            {done !== undefined ? <Saved text={couple ? c.find(done)?.name ?? done : done} tr={tr} />
              : couple ? <NamePick c={c} ids={stars} tr={tr} onPick={id => c.act({ type: 'guess', playerId: c.me, targetId: star, text: id })} />
                : <AnswerBox tr={tr} label={tr('Your guess', 'आपका अंदाज़ा', 'Tumhara guess')} onSend={text => c.act({ type: 'guess', playerId: c.me, targetId: star, text })} />}
          </div>
        );
      }) : !c.readOnly && stars.includes(c.me) ? <p className="muted raised p-4">{tr('Sit back—everyone is guessing your answer.', 'आराम करें—सब आपके जवाब का अंदाज़ा लगा रहे हैं।', 'Relax karo—sab tumhara jawab guess kar rahe hain.')}</p> : null}
      <p className="faint text-[13px]">{tr('100 per exact match. Case, punctuation and spaces are ignored; spelling must match.', 'हर सटीक मिलान पर 100। बड़े-छोटे अक्षर, विरामचिह्न और स्पेस का फ़र्क माफ़; वर्तनी मिलनी चाहिए।', 'Har exact match pe 100. Case, punctuation aur spaces maaf; spelling match honi chahiye.')}{couple ? ' ' + tr('Two partners: up to 200.', 'दो साथी: 200 तक।', 'Do partners: 200 tak.') : ''}</p>
      <Count n={v.guessedCount??0} total={guessers} label={tr('finished guessing','अंदाज़े पूरे','guesses poore')}/>
    </div>
  );
}

function KitnaReveal({ v, c, tr }: { v: V; c: Ctx; tr: Tr }) {
  const [target, setTarget] = useState<string | null>(null);
  const stars = v.starIds ?? [];
  const couple = stars.length === 2;
  const answers = v.starAnswers ?? {};
  return (
    <div className="flex flex-col gap-2">
      <div className="eyebrow">{tr('The real answer', 'असली जवाब', 'Asli jawab')}</div>
      {stars.map(star => {
        const p = c.find(star); const a = answers[star];
        return (
          <div key={star} className="raised p-4 flex items-center gap-3 pop" style={{ borderColor: 'var(--green)' }} data-testid={`text-star-answer-${star}`}>
            <Avatar p={p} size={40} />
            <div className="flex-1 min-w-0">
              <div className="eyebrow">{p?.name}</div>
              <div className="font-display text-xl font-bold break-words">{a ? (couple ? c.find(a)?.name ?? a : a) : <RemovedText tr={tr} />}</div>
            </div>
            {c.isHost && !c.readOnly && a && <button className="text-[12px] faint underline inline-flex items-center gap-1" onClick={() => setTarget(star)} data-testid={`button-hide-star-${star}`}><ShieldOff size={12} /> {tr('Hide', 'छिपाएँ', 'Chhupao')}</button>}
          </div>
        );
      })}
      <Scores c={c} v={v} />
      <RemoveConfirm c={c} target={target} reveal onDone={() => setTarget(null)} tr={tr} />
    </div>
  );
}

function Controls({ v, c, tr }: { v: V; c: Ctx; tr: Tr }) {
  const [resetStar, setResetStar] = useState<string | null>(null);
  const timed = ['writing', 'voting', 'star', 'guessing'].includes(v.phase);
  return (
    <HostOnly c={c}>
      <div className="flex flex-col gap-2">
        {v.phase === 'ready' && <Btn id="button-start-round" onClick={() => c.act({ type: 'start' })}><Play size={18} /> {tr('Start the timer', 'टाइमर शुरू', 'Timer shuru')}</Btn>}
        {timed && <Btn tone="amber" id="button-timeout" disabled={!expired(v)} onClick={() => c.act({ type: 'timeout' })}>{expired(v) ? tr('Close this phase', 'यह चरण बंद करें', 'Yeh phase band karo') : tr('Closes when the timer ends', 'टाइमर ख़त्म होने पर बंद', 'Timer khatam hone pe band')}</Btn>}
        {v.phase === 'reveal' && <Btn id="button-next" onClick={() => c.act({ type: 'next' })}><SkipForward size={18} /> {v.round >= v.rounds ? tr('See results', 'नतीजे देखें', 'Results dekho') : tr('Next round', 'अगला राउंड', 'Agla round')}</Btn>}
        {v.gameId === 'kitna' && v.phase === 'guessing' && (v.starIds ?? []).map(star => (
          <button key={star} className="btn btn-ghost btn-sm" onClick={() => setResetStar(star)} data-testid={`button-reset-star-${star}`}><ShieldOff size={14} /> {tr(`Clear ${c.find(star)?.name ?? 'star'}’s answer`, `${c.find(star)?.name ?? 'स्टार'} का जवाब हटाएँ`, `${c.find(star)?.name ?? 'Star'} ka jawab hatao`)}</button>
        ))}
        <p className="faint text-[12px]">{tr('You can remove a public answer, never read private drafts.', 'आप सार्वजनिक जवाब हटा सकते हैं, निजी ड्राफ़्ट नहीं पढ़ सकते।', 'Aap public jawab hata sakte ho, private drafts nahi padh sakte.')}</p>
      </div>
      <RemoveConfirm c={c} target={resetStar} reveal={false} star onDone={() => setResetStar(null)} tr={tr} />
    </HostOnly>
  );
}

function Results({ v, c, id, tr }: { v: V; c: Ctx; id: string; tr: Tr }) {
  const winners = (v.winner ?? '').split(',').filter(Boolean);
  let note: ReactNode = null;
  if (!winners.length) note = tr('Nobody scored this time—no winner.', 'इस बार किसी ने अंक नहीं बनाए—कोई विजेता नहीं।', 'Is baar kisi ne score nahi kiya—koi winner nahi.');
  else if (winners.length > 1) note = tr('A tie! Everyone on the top score wins.', 'बराबरी! सबसे ऊँचे स्कोर वाले सभी जीते।', 'Tie! Top score wale sab jeete.');
  return (
    <div className="flex flex-col gap-3">
      {winners.length > 0 ? <Winners c={c} ids={winners} title={winners.length > 1 ? tr('Winners', 'विजेता', 'Winners') : tr('Winner', 'विजेता', 'Winner')} />
        : <div className="raised p-5 text-center"><Trophy className="mx-auto faint" /></div>}
      {note && <p className="muted text-center" data-testid="text-result-note">{note}</p>}
      <Scores c={c} v={v} />
      <p className="faint text-[12px] text-center">{id === 'kitna' ? tr('Scores come from exact matches only.', 'स्कोर सिर्फ़ सटीक मिलान से।', 'Score sirf exact match se.') : tr('Removed answers keep the points they already earned.', 'हटाए गए जवाबों के पहले मिले अंक बने रहते हैं।', 'Hataye gaye jawabon ke pehle ke points rehte hain.')}</p>
    </div>
  );
}
