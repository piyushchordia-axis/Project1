import { useEffect, useRef } from 'react';
import { Moon, Sun, Vote, Volume2 } from 'lucide-react';
import { useT, useTr, triLang } from '@/lib/i18n';
import { speak } from '@/lib/speech';
import { SecretLine, HoldSecret } from '@/components/bits';
import { Btn, Handoff, HostOnly, PartyResults, PickPlayer, Waiting, type Ctx, type V } from './shared';

const ROLE: Record<string, [string, string, string]> = {
  mafia: ['Mafia', 'माफ़िया', 'Mafia'], doctor: ['Doctor', 'डॉक्टर', 'Doctor'], detective: ['Detective', 'जासूस', 'Detective'],
  jester: ['Jester', 'जोकर', 'Jester'], villager: ['Villager', 'गाँववाला', 'Gaonwala'],
};

export default function Mafia({ v, c }: { v: V; c: Ctx }) {
  const { lang } = useT();
  const tr = useTr();
  const living = v.players.map(p => p.id).filter(id => !v.out.includes(id));
  const alive = living.includes(c.me);
  const lastLog = v.log[v.log.length - 1];
  const roleName = (r?: string) => (r ? (ROLE[r] ? tr(...ROLE[r]) : r) : '');
  const secret = () => {
    const r = v.secret?.role;
    return (
      <>
        <SecretLine k={tr('Your role', 'आपकी भूमिका', 'Tumhara role')} v={roleName(r)} big />
        {r === 'mafia' && <SecretLine k={tr('Your Mafia', 'आपके साथी', 'Tumhare saathi')} v={v.secret?.text} />}
        {r === 'detective' && <SecretLine k={tr('Last check', 'पिछली जाँच', 'Last check')} v={v.secret?.text ? (() => { const [id, res] = v.secret!.text!.split(': '); return `${c.find(id)?.name ?? id}: ${res === 'mafia' ? tr('Mafia', 'माफ़िया') : tr('not Mafia', 'माफ़िया नहीं', 'Mafia nahi')}`; })() : undefined} />}
      </>
    );
  };

  // Public narration on the host's phone only. Never includes roles.
  const said = useRef('');
  useEffect(() => {
    if (!c.isHost) return;
    const k = `${v.phase}-${v.round}-${v.log.length}`;
    if (said.current === k) return; said.current = k;
    const name = (id?: string) => c.find(id)?.name ?? '';
    if (v.phase === 'night') speak(tr('Night falls. Everyone, quietly choose someone on your phone.', 'रात हो गई। सब चुपचाप अपने फ़ोन पर किसी को चुनें।', 'Raat ho gayi. Sab chupchaap phone pe kisi ko chuno.'), triLang(lang));
    else if (v.phase === 'day') speak(lastLog && lastLog !== 'nobody' ? tr(`Morning. ${name(lastLog)} did not survive the night.`, `सुबह हो गई। ${name(lastLog)} रात नहीं बच पाए।`, `Subah ho gayi. ${name(lastLog)} raat nahi bach paaye.`) : tr('Morning. Everyone survived the night.', 'सुबह हो गई। सब बच गए।', 'Subah ho gayi. Sab bach gaye.'), triLang(lang));
    else if (v.phase === 'vote') speak(tr('Time to vote.', 'वोट का समय।', 'Vote ka time.'), triLang(lang));
  }, [v.phase, v.round, v.log.length, c.isHost, lastLog, lang, tr, c]);

  if (v.phase === 'handoff') return <Handoff c={c} current={v.currentPlayerId} revealed={v.revealed} secret={secret} />;
  if (v.phase === 'results') return <PartyResults v={v} c={c} />;

  const outNote = !alive && !c.readOnly && <p className="raised p-3 text-[15px] font-semibold" style={{ color: 'var(--red)' }}>{tr('You are out. Watch quietly.', 'आप बाहर हैं। चुपचाप देखें।', 'Tum out ho. Chupchaap dekho.')}</p>;
  const pad = !c.readOnly && v.secret && <HoldSecret>{secret}</HoldSecret>;
  const outList = v.out.length > 0 && <p className="muted text-sm">{tr('Out', 'बाहर')}: {v.out.map(id => c.find(id)?.name).join(', ')}</p>;
  const narrate = c.isHost && <button className="chip" onClick={() => speak(v.phase === 'day' && lastLog && lastLog !== 'nobody' ? `${c.find(lastLog)?.name}` : tr('Night', 'रात'), triLang(lang))} data-testid="button-narrate"><Volume2 size={14} /> {tr('Narrate', 'सुनाएं', 'Sunao')}</button>;

  if (v.phase === 'night') return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 font-display text-2xl font-bold"><Moon size={22} style={{ color: 'var(--violet)' }} /> {tr('Night', 'रात', 'Raat')} {v.round}</div>
      <p className="muted">{v.votesCast}/{living.length} {tr('locked in', 'चुन चुके', 'lock ho gaye')}</p>
      {pad}{outNote}
      {alive && !c.readOnly && (v.choice ? <p className="raised p-4 font-semibold" data-testid="text-night-locked">{tr('Locked in. Keep a straight face.', 'चुन लिया। चेहरा सीधा रखें।', 'Lock ho gaya. Poker face rakho.')}</p>
        : <PickPlayer c={c} ids={living} label={tr('Choose quietly', 'चुपचाप चुनें', 'Chupchaap chuno')} id="button-night" onPick={id => c.act({ type: 'night', playerId: c.me, targetId: id })} />)}
      {outList}{narrate}
    </div>
  );
  if (v.phase === 'day') return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 font-display text-2xl font-bold"><Sun size={22} style={{ color: 'var(--amber)' }} /> {tr('Day', 'दिन', 'Din')} {v.round}</div>
      <p className="font-display text-xl" data-testid="text-night-result">{lastLog && lastLog !== 'nobody' && lastLog !== 'tie' ? tr(`${c.find(lastLog)?.name} was eliminated.`, `${c.find(lastLog)?.name} बाहर हो गए।`, `${c.find(lastLog)?.name} out ho gaye.`) : tr('Nobody was eliminated.', 'कोई बाहर नहीं हुआ।', 'Koi out nahi hua.')}</p>
      {pad}{outNote}{outList}
      <HostOnly c={c}>
        <div className="flex flex-col gap-2">
          <Btn id="button-start-vote" onClick={() => c.act({ type: 'startVote' })}><Vote size={18} /> {tr('Start voting', 'वोटिंग शुरू', 'Voting shuru')}</Btn>
          {narrate}
        </div>
      </HostOnly>
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="font-display text-2xl font-bold">{tr('Village vote', 'गाँव का वोट', 'Gaon ka vote')}</div>
      <p className="muted">{v.votesCast}/{living.length} {tr('votes in', 'वोट पड़े', 'vote pade')}</p>
      {pad}{outNote}
      {alive && !c.readOnly && (v.choice ? <p className="raised p-4 font-semibold">{tr('Vote locked.', 'वोट हो गया।', 'Vote lock.')}</p>
        : <PickPlayer c={c} ids={living.filter(id => id !== c.me)} label={tr('Vote out', 'बाहर करें', 'Out karo')} id="button-vote" onPick={id => c.act({ type: 'vote', playerId: c.me, targetId: id })} />)}
      {!alive && <Waiting text={tr('Village is voting', 'गाँव वोट कर रहा है', 'Gaon vote kar raha hai')} />}
      {outList}
    </div>
  );
}
