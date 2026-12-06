import { useState } from 'react';
import { Gift, Search, Sparkles } from 'lucide-react';
import type { PartyRoomSnapshot } from '@workspace/api-client-react';
import type { Dispatch } from '@/hooks/use-room';
import { useT, type UiLang } from '@/lib/i18n';
import { Avatar, HoldSecret, SecretLine } from '@/components/bits';
import { Btn, HostOnly, PickPlayer, Waiting, Winners, type Ctx, type V } from './shared';
import { track } from '@/lib/analytics';
import { trPhrase } from '../../../../packages/tokens/src/regional-core';

type Tri = { en: string; hi: string; hinglish: string };
const tri = (en: string, hi: string, hinglish = en): Tri => ({ en, hi, hinglish });
const C = {
  mystery: tri('Mystery Night', 'रहस्य की रात', 'Mystery Night'),
  santa: tri('Secret Santa', 'सीक्रेट सांता'),
  bigger: tri('Bigger games', 'बड़े खेल', 'Bade games'),
  myBlurb: tri('The Missing Wedding Necklace · exactly 6 phones · story in English', 'शादी का गायब हार · ठीक 6 फ़ोन · कहानी अंग्रेज़ी में', 'Shaadi ka gayab haar · exactly 6 phones · kahani English mein'),
  santaBlurb: tri('Everyone privately sees who they gift. Nobody sees the full list.', 'हर किसी को निजी रूप से दिखेगा किसे तोहफ़ा देना है। पूरी सूची कोई नहीं देखता।', 'Har koi private mein dekhega kisko gift dena hai. Poori list koi nahi dekhta.'),
  need6: tri('Needs exactly 6 players in the room.', 'रूम में ठीक 6 खिलाड़ी चाहिए।', 'Room mein exactly 6 players chahiye.'),
  need2: tri('Needs at least 2 players.', 'कम से कम 2 खिलाड़ी चाहिए।', 'Kam se kam 2 players chahiye.'),
  start: tri('Start', 'शुरू करें', 'Shuru karo'),
  sheet: tri('Your private character', 'आपका निजी किरदार', 'Aapka private character'),
  holdSheet: tri('Hold to read your sheet', 'पढ़ने के लिए दबाए रखें', 'Padhne ke liye dabaao'),
  clues: tri('Public clues', 'सार्वजनिक सुराग', 'Public clues'),
  nextClue: tri('Next clue round', 'अगला सुराग', 'Agla clue round'),
  waitTimer: tri('Discuss until the timer ends.', 'टाइमर खत्म होने तक चर्चा करें।', 'Timer khatam hone tak discuss karo.'),
  accuse: tri('Accuse', 'आरोप लगाएँ', 'Ilzaam lagao'),
  accused: tri('Accusation locked. Waiting for others.', 'आरोप दर्ज। बाकी का इंतज़ार।', 'Ilzaam lock. Baaki ka wait.'),
  cast: tri('{n} of {m} accused', '{m} में से {n} ने आरोप लगाया', '{m} mein se {n} ne ilzaam lagaya'),
  reveal: tri('What really happened', 'असल में क्या हुआ', 'Asal mein kya hua'),
  solved: tri('Solved it', 'सुलझाया', 'Solve kiya'),
  nobody: tri('Nobody solved it this time.', 'इस बार कोई नहीं सुलझा पाया।', 'Is baar koi solve nahi kar paaya.'),
  finish: tri('Close accusations', 'आरोप बंद करें', 'Ilzaam band karo'),
  gift: tri('You are gifting', 'आप तोहफ़ा देंगे', 'Aap gift doge'),
  holdGift: tri('Hold to see your match', 'अपना नाम देखने के लिए दबाए रखें', 'Apna match dekhne ke liye dabaao'),
  wish: tri('Their wish hint', 'उनकी इच्छा', 'Unka wish hint'),
  keepLink: tri('Keep this private link (45 days)', 'यह निजी लिंक रखें (45 दिन)', 'Yeh private link rakho (45 din)'),
  tvSanta: tri('Matches are on each phone only.', 'नाम केवल हर किसी के फ़ोन पर हैं।', 'Match sirf har phone par hai.'),
  endDraw: tri('End the draw', 'ड्रॉ खत्म करें', 'Draw khatam karo'),
  drawDone: tri('Draw closed. Happy gifting!', 'ड्रॉ बंद। तोहफ़े मुबारक!', 'Draw band. Happy gifting!'),
  packToken: tri('Custom pack link (optional)', 'अपना पैक लिंक (वैकल्पिक)', 'Custom pack link (optional)'),
  packHint: tri('Paste a private pack link to play its cards in the next game.', 'अगले खेल में उसके कार्ड के लिए निजी पैक लिंक चिपकाएँ।', 'Agle game mein uske cards ke liye private pack link paste karo.'),
  exclusions: tri('Who must not draw whom? (tap a name)', 'कौन किसे न निकाले? (नाम दबाएँ)', 'Kaun kisko na nikaale? (naam tap karo)'),
  mustNotDraw: tri('{n} must not draw:', '{n} इन्हें न निकालें:', '{n} inko na nikaale:'),
  notCount: tri('not {n}', '{n} नहीं', '{n} nahi'),
  impossible: tri('No valid draw: {n} has nobody left to gift.', 'मान्य ड्रॉ नहीं: {n} के लिए कोई नहीं बचा।', 'Valid draw nahi: {n} ke liye koi nahi bacha.'),
  lineupStep: tri('Lineup {a}/{b}', 'लाइनअप {a}/{b}', 'Lineup {a}/{b}'),
  wishOpt: tri('Wish hint for {n} (optional)', '{n} की इच्छा (वैकल्पिक)', '{n} ka wish hint (optional)'),
};
export const bt = (lang: UiLang) => (k: keyof typeof C, vars?: Record<string, string | number>) => {
  let s = lang === 'hi' || lang === 'hinglish' ? C[k][lang] : trPhrase(lang, C[k].en);
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
};
export const BIGGER_IDS = ['mystery', 'santa'] as const;
export const biggerName = (id: string, lang: UiLang) => (id === 'mystery' || id === 'santa' ? bt(lang)(id) : null);

type MysteryX = { publicClues?: string[]; character?: { name: string; briefing: string }; reveal?: string; santaToken?: string };

export function MysteryPanel({ v, c }: { v: V; c: Ctx }) {
  const { lang } = useT(); const b = bt(lang);
  const x = (v.expansion ?? {}) as MysteryX;
  const ended = v.deadline !== null && Date.now() >= v.deadline;
  const player = !c.readOnly && v.players.some(p => p.id === c.me);
  return <div className="flex flex-col gap-4" data-testid="panel-mystery">
    {v.prompt && <p className="muted leading-snug">{v.prompt}</p>}
    {player && x.character && <div><div className="eyebrow mb-2">{b('sheet')}</div>
      <HoldSecret label={b('holdSheet')}>{() => <div><div className="font-display text-2xl font-bold">{x.character!.name}</div><p className="mt-2 leading-snug">{x.character!.briefing}</p></div>}</HoldSecret>
    </div>}
    {(x.publicClues?.length ?? 0) > 0 && <div className="raised p-4">
      <div className="eyebrow mb-2">{b('clues')} · {v.round}/3</div>
      <ol className="flex flex-col gap-2 list-decimal pl-5">{x.publicClues!.map((cl, i) => <li key={i} className="leading-snug rise" style={{ animationDelay: `${(i % 3) * 80}ms` }}>{cl}</li>)}</ol>
    </div>}
    {v.phase === 'clues' && <p className="faint text-sm">{b('waitTimer')}</p>}
    {v.phase === 'accusation' && (player && !v.myBallot
      ? <PickPlayer c={c} ids={v.players.map(p => p.id).filter(id => id !== c.me)} label={b('accuse')} id="button-accuse" onPick={id => c.act({ type: 'vote', targetId: id })} />
      : <p className="muted">{v.myBallot ? b('accused') : ''} {b('cast', { n: v.votesCast, m: v.players.length })}</p>)}
    {v.phase === 'results' && <>
      {(v.winner ?? '').split(',').filter(Boolean).length ? <Winners c={c} ids={(v.winner ?? '').split(',').filter(Boolean)} title={b('solved')} /> : <p className="muted">{b('nobody')}</p>}
      {x.reveal && <SecretLine k={b('reveal')} v={x.reveal} />}
      {v.tally && <div className="grid grid-cols-2 gap-2">{v.players.map(p => <div key={p.id} className="raised px-3 py-2 flex items-center gap-2"><Avatar p={c.find(p.id)} size={28} /><span className="flex-1 truncate text-sm font-semibold">{c.find(p.id)?.name}</span><span className="font-display font-bold">{v.tally![p.id] ?? 0}</span></div>)}</div>}
    </>}
    <HostOnly c={c}>
      {v.phase === 'ready' && <Btn id="button-mystery-start" onClick={() => c.act({ type: 'start' })}>{b('start')}</Btn>}
      {v.phase === 'clues' && <Btn id="button-next-clue" disabled={!ended} onClick={() => c.act({ type: 'next' })}>{b('nextClue')}</Btn>}
      {v.phase === 'accusation' && <Btn id="button-close-accuse" tone="ghost" disabled={!ended} onClick={() => c.act({ type: 'finish' })}>{b('finish')}</Btn>}
    </HostOnly>
  </div>;
}

export function SantaPanel({ v, c }: { v: V; c: Ctx }) {
  const { lang } = useT(); const b = bt(lang);
  const x = (v.expansion ?? {}) as MysteryX;
  const player = !c.readOnly && !!v.secret;
  const link = x.santaToken ? `${location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/santa/${x.santaToken}` : null;
  return <div className="flex flex-col gap-4" data-testid="panel-santa">
    {v.phase === 'results' ? <p className="font-display text-xl font-bold">{b('drawDone')}</p> : null}
    {player ? <>
      <HoldSecret label={b('holdGift')}>{() => <div className="text-center"><div className="eyebrow">{b('gift')}</div><div className="font-display text-4xl font-extrabold mt-1">{v.secret!.text}</div>{v.secret!.role && <p className="muted mt-2">{b('wish')}: {v.secret!.role}</p>}</div>}</HoldSecret>
      {link && <div className="raised p-3"><div className="eyebrow mb-1">{b('keepLink')}</div><input className="input text-sm" readOnly value={link} onFocus={e => e.currentTarget.select()} data-testid="input-santa-link" /></div>}
    </> : <Waiting p={undefined} text={b('tvSanta')} />}
    <HostOnly c={c}>{v.phase !== 'results' && <Btn id="button-santa-end" tone="ghost" onClick={() => c.act({ type: 'finish' })}>{b('endDraw')}</Btn>}</HostOnly>
  </div>;
}

/** Host lobby card that starts the bigger games directly (they are room-only and outside the main catalog). */
export function BiggerStart({ snap, dispatch, packToken, setPackToken, focus, lineup }: { snap: PartyRoomSnapshot; dispatch: Dispatch; packToken: string; setPackToken: (s: string) => void; focus?: 'mystery' | 'santa' | null; lineup?: { index: number; total: number } | null }) {
  const { lang } = useT(); const b = bt(lang);
  const n = snap.players.length;
  const [hints, setHints] = useState<Record<string, string>>({});
  const [excl, setExcl] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = snap.players.map(p => p.id);
  const cleanExcl = Object.fromEntries(Object.entries(excl).filter(([k]) => ids.includes(k)).map(([k, v]) => [k, v.filter(t => ids.includes(t) && t !== k)]).filter(([, v]) => (v as string[]).length));
  // Cheap feasibility check: everyone must have at least one allowed recipient.
  const blocked = snap.players.filter(p => (cleanExcl[p.id]?.length ?? 0) >= n - 1).map(p => p.name);
  const start = async (gameId: 'mystery' | 'santa') => { if (busy) return; setBusy(true); const ok = await dispatch({ type: 'start', config: gameId === 'mystery'
    ? { gameId, lang: 'en', seconds: 300, rounds: 3 }
    : { gameId, lang, seconds: 60, rounds: 1, exclusions: cleanExcl, wishHints: Object.fromEntries(Object.entries(hints).filter(([k]) => ids.includes(k)).map(([k, v]) => [k, v.trim().slice(0, 140)]).filter(([, v]) => v)) } });
    setBusy(false);
    if (ok) { track('mode_selected', { gameId, mode: 'room' }); if (gameId === 'mystery') track('kit_started', { gameId, count: n }); }
  };
  const ring = (id: string) => (focus === id ? { borderColor: 'var(--amber)', boxShadow: 'inset 0 0 0 1px var(--amber)' } : undefined);
  return <div className="card p-5 mt-4 rise" data-testid="card-bigger">
    <div className="eyebrow flex items-center gap-1"><Sparkles size={12} /> {b('bigger')}{lineup ? ` · ${b('lineupStep', { a: lineup.index + 1, b: lineup.total })}` : ''}</div>
    <div className="grid sm:grid-cols-2 gap-3 mt-3">
      {(!focus || focus === 'mystery') && <div className="raised p-4 flex flex-col gap-2" style={ring('mystery')} data-testid="card-bigger-mystery">
        <div className="flex items-center gap-2 font-display text-xl font-bold"><Search size={18} style={{ color: 'var(--cyan)' }} /> {b('mystery')}</div>
        <p className="muted text-sm leading-snug flex-1">{b('myBlurb')}</p>
        {n !== 6 && <p className="text-sm" style={{ color: 'var(--amber)' }}>{b('need6')}</p>}
        <Btn id="button-start-mystery" disabled={n !== 6 || busy} onClick={() => start('mystery')}>{b('start')}</Btn>
      </div>}
      {(!focus || focus === 'santa') && <div className="raised p-4 flex flex-col gap-2" style={ring('santa')} data-testid="card-bigger-santa">
        <div className="flex items-center gap-2 font-display text-xl font-bold"><Gift size={18} style={{ color: 'var(--pink)' }} /> {b('santa')}</div>
        <p className="muted text-sm leading-snug flex-1">{b('santaBlurb')}</p>
        {n >= 2 && <div className="flex flex-col gap-1.5">
          <div className="eyebrow">{b('exclusions')}</div>
          {snap.players.map(p => <div key={p.id} className="raised px-2 py-1.5">
            <button className="w-full flex items-center gap-2 text-left" onClick={() => setOpen(open === p.id ? null : p.id)} data-testid={`button-santa-edit-${p.id}`} aria-expanded={open === p.id}>
              <Avatar p={p} size={26} /><span className="flex-1 truncate font-semibold text-sm">{p.name}</span>
              <span className="faint text-xs">{(cleanExcl[p.id]?.length ?? 0) ? b('notCount', { n: cleanExcl[p.id]!.length }) : ''}{hints[p.id]?.trim() ? ' · ✎' : ''}</span>
            </button>
            {open === p.id && <div className="mt-2 flex flex-col gap-2">
              <div className="faint text-xs">{b('mustNotDraw', { n: p.name })}</div>
              <div className="flex flex-wrap gap-1.5">{snap.players.filter(o => o.id !== p.id).map(o => { const on = (excl[p.id] ?? []).includes(o.id); return <button key={o.id} className="chip" data-on={on} aria-pressed={on} data-testid={`chip-excl-${p.id}-${o.id}`}
                onClick={() => setExcl(e => ({ ...e, [p.id]: on ? (e[p.id] ?? []).filter(x => x !== o.id) : [...(e[p.id] ?? []), o.id] }))}>{o.name}</button>; })}</div>
              <input className="input text-sm" maxLength={140} placeholder={b('wishOpt', { n: p.name })} value={hints[p.id] ?? ''} onChange={e => setHints({ ...hints, [p.id]: e.target.value })} data-testid={`input-wish-${p.id}`} />
            </div>}
          </div>)}
        </div>}
        {blocked.length > 0 && <p className="text-sm" style={{ color: 'var(--red)' }}>{b('impossible', { n: blocked.join(', ') })}</p>}
        {n < 2 && <p className="text-sm" style={{ color: 'var(--amber)' }}>{b('need2')}</p>}
        <Btn id="button-start-santa" disabled={n < 2 || blocked.length > 0 || busy} onClick={() => start('santa')}>{b('start')}</Btn>
      </div>}
    </div>
    {!focus && <div className="mt-4">
      <label className="eyebrow" htmlFor="input-pack-token">{b('packToken')}</label>
      <input id="input-pack-token" className="input mt-1" value={packToken} onChange={e => setPackToken(e.target.value)} placeholder="…/pack/…" autoComplete="off" data-testid="input-pack-token" />
      <p className="faint text-[13px] mt-1">{b('packHint')}</p>
    </div>}
  </div>;
}
export function packTokenFrom(input: string) {
  const s = input.trim(); if (!s) return null;
  const m = s.match(/\/pack\/([A-Za-z0-9_.-]{8,200})/); const t = m ? m[1]! : s;
  return /^[A-Za-z0-9_.-]{8,200}$/.test(t) ? t : null;
}
