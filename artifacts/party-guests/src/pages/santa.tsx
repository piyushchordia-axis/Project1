import { Link } from 'wouter';
import { Gift } from 'lucide-react';
import { useGetPrivateSanta, getGetPrivateSantaQueryKey } from '@workspace/api-client-react';
import { useT, pickCopy } from '@/lib/i18n';
import { HoldSecret } from '@/components/bits';

const COPY = {
  en: { eyebrow: 'Secret Santa', gift: 'You are gifting', wish: 'Their wish hint', hold: 'Hold to see your match', until: 'Link works until {d}. Keep it private.', gone: 'This Santa link has expired or was revoked.', home: 'Home' },
  hi: { eyebrow: 'सीक्रेट सांता', gift: 'आप तोहफ़ा देंगे', wish: 'उनकी इच्छा', hold: 'अपना नाम देखने के लिए दबाए रखें', until: 'लिंक {d} तक चलेगा। इसे निजी रखें।', gone: 'यह सांता लिंक समाप्त या रद्द हो चुका है।', home: 'होम' },
  hinglish: { eyebrow: 'Secret Santa', gift: 'Aap gift doge', wish: 'Unka wish hint', hold: 'Apna match dekhne ke liye dabaao', until: 'Link {d} tak chalega. Private rakho.', gone: 'Yeh Santa link expire ya revoke ho chuka hai.', home: 'Home' },
};
export default function SantaPage({ params }: { params: { token: string } }) {
  const { lang } = useT(); const u = pickCopy(COPY, lang);
  const q = useGetPrivateSanta(params.token, { query: { queryKey: getGetPrivateSantaQueryKey(params.token), retry: 1 } });
  const d = q.data?.data as { recipient?: unknown; hint?: unknown; expiresAt?: unknown } | undefined;
  const name = typeof d?.recipient === 'string' ? d.recipient : typeof (d?.recipient as { name?: unknown })?.name === 'string' ? (d!.recipient as { name: string }).name : null;
  return <main className="min-h-[100dvh] max-w-md mx-auto px-5 py-12 grid place-items-center">
    {q.isLoading ? <div className="skeleton h-64 w-full" /> : !name ? <div className="card p-8 text-center rise w-full"><p className="font-display text-2xl font-bold">{u.gone}</p><Link href="/" className="btn btn-ghost mt-5">{u.home}</Link></div> : <div className="card p-6 w-full rise" data-testid="card-santa">
      <div className="eyebrow flex items-center gap-1"><Gift size={12} style={{ color: 'var(--pink)' }} /> {u.eyebrow}</div>
      <div className="mt-4"><HoldSecret label={u.hold}>{() => <div className="text-center"><div className="eyebrow">{u.gift}</div><div className="font-display text-5xl font-extrabold mt-2">{name}</div>{typeof d?.hint === 'string' && d.hint && <p className="muted mt-3">{u.wish}: {d.hint}</p>}</div>}</HoldSecret></div>
      {d?.expiresAt ? <p className="faint text-sm mt-4">{u.until.replace('{d}', new Date(String(d.expiresAt)).toLocaleDateString())}</p> : null}
    </div>}
  </main>;
}
