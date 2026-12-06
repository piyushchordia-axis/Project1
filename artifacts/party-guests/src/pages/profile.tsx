import { lazy, Suspense, useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { createPhoneHandoff } from '@workspace/api-client-react';
import { profileHeaders, useProfileSession } from '@/lib/profile-auth';
import { usePartyContext } from '@/lib/party-bridge';
import { errorText } from '@/lib/seats';
import { useTr } from '@/lib/i18n';
import { ProfileCard } from '@/components/profile-card';
import{useProfileTiming}from'@/lib/profile-timing';

const ProfileFlow = lazy(() => import('@/components/profile-flow'));

/** Standalone profile page. Native hand-off: /profile?state=<hex>&challenge=<sha256 hex>. Never carries credentials. */
export default function ProfilePage() {
  const tr = useTr();
  const session = useProfileSession();
  const party = usePartyContext();
  const timing=useProfileTiming();
  const q = new URLSearchParams(location.search);
  const state = q.get('state') ?? '', challenge = q.get('challenge') ?? '';
  const handoff = /^[a-f0-9]{16,128}$/.test(state) && /^[a-f0-9]{64}$/.test(challenge);
  const bridge = (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const name = localStorage.getItem('pn-name') ?? '';
  const emoji = localStorage.getItem('pn-emoji') ?? '';

  const cont = async () => {
    if (!session || !handoff || !bridge) return;
    setBusy(true); setErr('');
    try {
      const r = await createPhoneHandoff({ state, challenge }, profileHeaders(session.token));
      if (r.state !== state) throw Error(tr('Hand-off check failed. Please try again from the app.', 'हैंड-ऑफ़ जाँच विफल। ऐप से फिर कोशिश करें।', 'Hand-off check fail. App se phir try karo.'));
      bridge.postMessage(JSON.stringify({ type: 'phone-handoff', code: r.code, state: r.state }));
      setSent(true);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <main className="mx-auto max-w-lg px-5 pt-6 pb-16 min-h-[100dvh]">
      <Link href="/" className="btn btn-ghost btn-sm !px-2.5" aria-label={tr('Back', 'वापस', 'Wapas')} data-testid="link-home"><ChevronLeft size={18} /></Link>
      <h1 className="font-display text-4xl font-extrabold mt-6 rise">{tr('Save my profile', 'मेरी प्रोफ़ाइल सहेजें', 'Meri profile save karo')}</h1>
      <p className="muted mt-2">{tr('Optional. Keep your name and stats for next time. Playing as a guest always works.', 'वैकल्पिक। अगली बार के लिए नाम और आँकड़े रखें। मेहमान की तरह खेलना हमेशा चलता है।', 'Optional. Agli baar ke liye naam aur stats rakho. Guest ki tarah khelna hamesha chalta hai.')}</p>
      {party?.kidsMode||timing.kidsMode ? (
        <div className="card p-5 mt-6" data-testid="text-profile-kids">{tr('Profiles are not available during a Kids party.', 'किड्स पार्टी में प्रोफ़ाइल उपलब्ध नहीं है।', 'Kids party mein profile available nahi hai.')}</div>
      ) : session ? (
        <div className="flex flex-col gap-4 mt-6">
          <ProfileCard session={session} />
          {handoff && bridge && (
            <section className="card p-5" data-testid="section-handoff">
              {sent ? <p className="font-semibold" style={{ color: 'var(--green)' }}>{tr('Sent to the app. You can close this page.', 'ऐप को भेज दिया। यह पेज बंद कर सकते हैं।', 'App ko bhej diya. Yeh page band kar sakte ho.')}</p> : (
                <button className="btn btn-primary w-full" disabled={busy} onClick={() => void cont()} data-testid="button-continue-app">{tr('Continue to app', 'ऐप पर जारी रखें', 'App pe continue karo')} <ArrowRight size={18} /></button>
              )}
              {err && <p className="mt-3 text-[15px] font-semibold" style={{ color: 'var(--red)' }} role="alert" data-testid="text-handoff-error">{err}</p>}
            </section>
          )}
        </div>
      ) : timing.blocked ? (
        <div className="card p-5 mt-6" data-testid="text-profile-blocked">{tr('Available after this game ends.', 'इस खेल के बाद उपलब्ध।', 'Is game ke baad available.')}</div>
      ) : (
        <section className="card p-5 mt-6">
          <Suspense fallback={<div className="skeleton h-48" />}><ProfileFlow name={name} emoji={emoji} onDone={() => undefined} /></Suspense>
        </section>
      )}
    </main>
  );
}
