import { useMemo, useState } from 'react';
import { Crown, Heart, ShieldCheck } from 'lucide-react';
import type { RoomPlayer } from '@workspace/api-client-react';
import { useT, type UiLang } from '@/lib/i18n';
import { Avatar } from '@/components/bits';
import { seatFor, useOccasionHint, type OccasionHint } from '@/lib/occasion-bridge';

const T = {
  birthday: ['Birthday', 'जन्मदिन', 'Birthday'], sangeet: ['Sangeet', 'संगीत', 'Sangeet'], kitty: ['Kitty party', 'किटी पार्टी', 'Kitty party'], office: ['Office', 'ऑफ़िस', 'Office'], kids: ['Kids party', 'बच्चों की पार्टी', 'Kids party'],
  star: ['Birthday star', 'जन्मदिन वाले', 'Birthday star'], couple: ['The couple', 'जोड़ी', 'Jodi'],
  notJoined: ['{n} hasn’t joined under that name. Pick their seat:', '{n} इस नाम से नहीं जुड़े। उनकी सीट चुनें:', '{n} is naam se join nahi hue. Unki seat chuno:'],
  family: ['Family-only content for this occasion', 'इस मौके पर केवल परिवार सामग्री', 'Is occasion par sirf family content'],
  sides: ['Charades & Gunguna teams: bride’s side vs groom’s side', 'डम्ब शराड्स और गुनगुना: दुल्हन पक्ष बनाम दूल्हा पक्ष', 'Charades & Gunguna: ladki wale vs ladke wale'],
  kitna: ['Kitna Jaante Ho? is set up for this occasion', 'कितना जानते हो? इस मौके के लिए तैयार', 'Kitna Jaante Ho? is occasion ke liye ready'],
} as const;
const pick = (lang: UiLang, k: keyof typeof T, n = '') => T[k][lang === 'hi' ? 1 : lang === 'hinglish' ? 2 : 0].replace('{n}', n);

export interface OccasionSetup {
  hint: OccasionHint | null;
  starSeats: (string | null)[];
  crownId: string | null;
  kitna: { category: 'birthday' | 'bride-groom'; stars: string[] } | null;
  teams: Record<string, 'A' | 'B'> | null;
  familyOnly: boolean;
}

/** Resolves the host app's occasion (names) to room seats: unique name match, else an explicit host choice. */
export function useOccasionSetup(players: RoomPlayer[]) {
  const hint = useOccasionHint();
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const setup = useMemo<OccasionSetup>(() => {
    const resolve = (n: string) => { const c = chosen[n]; return c && players.some(p => p.id === c) ? c : seatFor(n, players); };
    const starSeats = hint?.stars.map(resolve) ?? [];
    const occ = hint?.occasion ?? null;
    const done = starSeats.length > 0 && starSeats.every(Boolean) && new Set(starSeats).size === starSeats.length;
    const kitna = occ === 'birthday' && done ? { category: 'birthday' as const, stars: [starSeats[0]!] }
      : occ === 'sangeet' && done && starSeats.length === 2 ? { category: 'bride-groom' as const, stars: starSeats as string[] } : null;
    let teams: Record<string, 'A' | 'B'> | null = null;
    if (occ === 'sangeet' && hint?.sides) {
      const bride = new Set(hint.sides.bride.map(resolve).filter(Boolean) as string[]);
      const groom = new Set(hint.sides.groom.map(resolve).filter(Boolean) as string[]);
      if (starSeats[0]) bride.add(starSeats[0]); if (starSeats[1]) groom.add(starSeats[1]);
      let i = 0;
      const t = Object.fromEntries(players.map(p => [p.id, bride.has(p.id) && !groom.has(p.id) ? 'A' : groom.has(p.id) && !bride.has(p.id) ? 'B' : (i++ % 2 ? 'B' : 'A')])) as Record<string, 'A' | 'B'>;
      teams = new Set(Object.values(t)).size === 2 ? t : null;
    }
    return { hint, starSeats, crownId: occ === 'birthday' ? starSeats[0] ?? null : null, kitna, teams, familyOnly: !!hint?.familyOnly };
  }, [hint, chosen, players]);
  return { setup, choose: (name: string, seat: string) => setChosen(c => ({ ...c, [name]: seat })) };
}

export function OccasionBanner({ setup, players, choose }: { setup: OccasionSetup; players: RoomPlayer[]; choose: (name: string, seat: string) => void }) {
  const { lang } = useT();
  const h = setup.hint;
  if (!h?.occasion) return h?.familyOnly ? <FamilyLine lang={lang} /> : null;
  return <div className="rise mt-3 rounded-2xl p-3" style={{ background: 'rgba(236,72,153,.1)', border: '1px solid rgba(236,72,153,.4)' }} data-testid="banner-occasion">
    <div className="eyebrow flex items-center gap-1" style={{ color: 'var(--pink)' }}>{h.occasion === 'sangeet' ? <Heart size={12} /> : <Crown size={12} />} {pick(lang, h.occasion)}</div>
    {h.stars.length > 0 && <div className="flex flex-wrap gap-3 mt-2">
      {h.stars.map((n, i) => { const seat = setup.starSeats[i]; const p = players.find(q => q.id === seat); return <div key={n} className="flex items-center gap-2">
        {p ? <span className="relative"><Avatar p={p} size={36} />{h.occasion === 'birthday' && <Crown size={16} className="absolute -top-2 -right-1" style={{ color: 'var(--amber)' }} />}</span> : null}
        <span className="font-semibold">{n}</span>
        <span className="faint text-xs">{h.occasion === 'birthday' ? pick(lang, 'star') : pick(lang, 'couple')}</span>
      </div>; })}
    </div>}
    {h.stars.map((n, i) => setup.starSeats[i] ? null : <div key={`f-${n}`} className="mt-2">
      <p className="text-sm" style={{ color: 'var(--amber)' }}>{pick(lang, 'notJoined', n)}</p>
      <div className="flex flex-wrap gap-1.5 mt-1">{players.map(p => <button key={p.id} className="chip" onClick={() => choose(n, p.id)} data-testid={`button-occ-seat-${p.id}`}>{p.name}</button>)}</div>
    </div>)}
    {setup.kitna && <p className="faint text-xs mt-2">{pick(lang, 'kitna')}</p>}
    {setup.teams && <p className="faint text-xs mt-1">{pick(lang, 'sides')}</p>}
    {setup.familyOnly && <FamilyLine lang={lang} />}
  </div>;
}
function FamilyLine({ lang }: { lang: UiLang }) {
  return <p className="text-xs mt-2 flex items-center gap-1" style={{ color: 'var(--green)' }} data-testid="text-family-only"><ShieldCheck size={13} /> {pick(lang, 'family')}</p>;
}
