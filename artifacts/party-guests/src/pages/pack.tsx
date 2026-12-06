import { useState } from 'react';
import { Link } from 'wouter';
import { Check, Download, Flag, Layers } from 'lucide-react';
import { errText, useBrowserPacks } from '@/lib/browser-library';
import { useGetSharedPartyPack, getGetSharedPartyPackQueryKey, reportSharedPartyPack } from '@workspace/api-client-react';
import { useT, pickCopy } from '@/lib/i18n';
import QrCode from '@/components/qr';

const COPY = {
  en: { eyebrow: 'Private party pack', items: 'cards', report: 'Report this pack', reported: 'Reported. It is hidden until reviewed.', gone: 'This pack link is not available.', add: 'Open Party Night on the host phone → Toolkit → Party extras → My packs, and paste this link.', home: 'Home', fail: 'Could not report. Try again.', addB: 'Add to my packs (this browser)', added: 'Saved in this browser.', updated: 'Already saved — updated to this version.', addFail: 'Could not save. Free accounts keep 2 packs; delete one first or try again.', sep: 'Packs saved here stay in this browser. They do not appear in the Party Night app automatically — paste the link there too.' },
  hi: { eyebrow: 'निजी पार्टी पैक', items: 'कार्ड', report: 'इस पैक की रिपोर्ट करें', reported: 'रिपोर्ट हुई। समीक्षा तक छिपा रहेगा।', gone: 'यह पैक लिंक उपलब्ध नहीं है।', add: 'होस्ट फ़ोन पर Party Night → टूलकिट → पार्टी एक्स्ट्रा → मेरे पैक में यह लिंक चिपकाएँ।', home: 'होम', fail: 'रिपोर्ट नहीं हुई। फिर कोशिश करें।', addB: 'मेरे पैक में जोड़ें (यह ब्राउज़र)', added: 'इस ब्राउज़र में सहेजा।', updated: 'पहले से सहेजा — इस संस्करण से अपडेट हुआ।', addFail: 'सहेजा नहीं गया। मुफ़्त में 2 पैक रखे जा सकते हैं; एक हटाएँ या फिर कोशिश करें।', sep: 'यहाँ सहेजे पैक इसी ब्राउज़र में रहते हैं। ये Party Night ऐप में अपने आप नहीं आते — वहाँ भी लिंक चिपकाएँ।' },
  hinglish: { eyebrow: 'Private party pack', items: 'cards', report: 'Is pack ko report karo', reported: 'Report ho gaya. Review tak chhupa rahega.', gone: 'Yeh pack link available nahi hai.', add: 'Host phone par Party Night → Toolkit → Party extras → Mere packs mein yeh link paste karo.', home: 'Home', fail: 'Report nahi hua. Phir try karo.', addB: 'Mere packs mein jodo (yeh browser)', added: 'Is browser mein save ho gaya.', updated: 'Pehle se saved — is version se update hua.', addFail: 'Save nahi hua. Free mein 2 packs; ek hatao ya phir try karo.', sep: 'Yahan saved packs isi browser mein rehte hain. Party Night app mein apne aap nahi aate — wahan bhi link paste karo.' },
};
type Pack = { name?: string; gameId?: string; lang?: string; level?: string; items?: { id?: string; text?: string }[] };

export default function PackPage({ params }: { params: { token: string } }) {
  const { lang } = useT(); const u = pickCopy(COPY, lang);
  const q = useGetSharedPartyPack(params.token, { query: { queryKey: getGetSharedPartyPackQueryKey(params.token), retry: 1 } });
  const [state, setState] = useState<'idle' | 'done' | 'fail'>('idle');
  const lib = useBrowserPacks();
  const [add, setAdd] = useState<{ busy?: boolean; ok?: string; err?: string }>({});
  const already = lib.packs.some(p => p.sourceToken === params.token);
  const pack = (q.data?.data as { pack?: Pack } | undefined)?.pack;
  return <main className="min-h-[100dvh] max-w-xl mx-auto px-5 py-10">
    {q.isLoading ? <div className="skeleton h-72" /> : !pack ? <div className="card p-8 text-center rise"><p className="font-display text-2xl font-bold">{u.gone}</p><Link href="/" className="btn btn-ghost mt-5">{u.home}</Link></div> : <div className="card p-6 rise" data-testid="card-pack">
      <div className="eyebrow flex items-center gap-1"><Layers size={12} /> {u.eyebrow}</div>
      <h1 className="font-display text-4xl font-extrabold leading-tight mt-1">{String(pack.name ?? '')}</h1>
      <p className="muted mt-1">{String(pack.gameId ?? '')} · {String(pack.lang ?? '')} · {(pack.items ?? []).length} {u.items}</p>
      <ul className="mt-4 flex flex-col gap-1.5">{(pack.items ?? []).slice(0, 100).map((it, i) => <li key={it.id ?? i} className="raised px-3 py-2 text-[15px]">{String(it.text ?? '')}</li>)}</ul>
      <div className="mt-6 grid sm:grid-cols-[160px_1fr] gap-4 items-center">
        <div className="bg-white/90 rounded-2xl p-2 w-40"><QrCode text={location.href} /></div>
        <p className="muted text-sm leading-snug">{u.add}</p>
      </div>
      <button className="btn btn-primary w-full mt-5" disabled={add.busy} data-testid="button-add-pack" onClick={async () => {
        setAdd({ busy: true });
        try {
          const items = (pack.items ?? []).map((it, i) => ({ ...(it as object), id: String(it.id ?? `item-${i}`), text: String(it.text ?? '') }));
          const r = await lib.importPack(params.token, { name: String(pack.name ?? ''), gameId: String(pack.gameId ?? ''), lang: String(pack.lang ?? 'en'), level: pack.level === 'friends' ? 'friends' : 'family', items });
          setAdd({ ok: r === 'updated' ? u.updated : u.added });
        } catch (e) { setAdd({ err: errText(e, u.addFail) }); }
      }}>{already || add.ok ? <Check size={16} /> : <Download size={16} />} {u.addB}</button>
      {add.ok && <p className="mt-2 text-sm" style={{ color: 'var(--green)' }} data-testid="text-pack-saved">{add.ok}</p>}
      {!add.ok && already && <p className="mt-2 text-sm" style={{ color: 'var(--green)' }}>{u.added}</p>}
      {add.err && <p className="mt-2 text-sm" style={{ color: 'var(--red)' }} data-testid="text-pack-save-error">{add.err}</p>}
      <p className="faint text-[13px] mt-2">{u.sep}</p>
      {state === 'done' ? <p className="mt-5" style={{ color: 'var(--green)' }}>{u.reported}</p> : <button className="btn btn-ghost w-full mt-5" data-testid="button-report-pack" onClick={async () => { try { await reportSharedPartyPack(params.token); setState('done'); } catch { setState('fail'); } }}><Flag size={16} /> {u.report}</button>}
      {state === 'fail' && <p className="mt-2 text-sm" style={{ color: 'var(--red)' }}>{u.fail}</p>}
    </div>}
  </main>;
}
