import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { ShieldCheck } from 'lucide-react';
import type { PhoneAuthConfig, PhoneLogin, PhoneOtpSession } from '@workspace/api-client-react';
import { phoneAuthProvider, saveProfileSession, type PhoneAuthProviderAdapter } from '@/lib/profile-auth';
import { deviceId } from '@/lib/party-bridge';
import { errorText } from '@/lib/seats';
import { useTr,useT } from '@/lib/i18n';
import{localizeRoomError}from'@/lib/room-errors';
import { track } from '@/lib/analytics';

/** Optional phone profile sign-in. Lazily imported only when the guest opens it. */
export default function ProfileFlow({ name, emoji, onDone }: { name: string; emoji: string; onDone: (login: PhoneLogin) => void }) {
  const tr = useTr();
  const{lang}=useT();
  const [cfg, setCfg] = useState<{ config: PhoneAuthConfig; adapter: PhoneAuthProviderAdapter } | null>(null);
  const [rawCfgErr, setCfgErr] = useState('');
  const cfgErr=localizeRoomError(rawCfgErr,lang);
  const [phone, setPhone] = useState('+91');
  const [adult, setAdult] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [otp, setOtp] = useState<PhoneOtpSession | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [rawErr, setErr] = useState('');
  const err=localizeRoomError(rawErr,lang);
  const captcha = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true; let made: PhoneAuthProviderAdapter | null = null;
    phoneAuthProvider().then(r => { made = r.adapter; if (alive) setCfg(r); else r.adapter.dispose(); })
      .catch(e => { if (alive) setCfgErr(errorText(e)); });
    return () => { alive = false; made?.dispose(); };
  }, []);

  const phoneOk = /^\+[1-9]\d{7,14}$/.test(phone.replace(/[\s-]/g, ''));
  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!cfg || !captcha.current || !phoneOk || !adult || !privacy) return;
    setBusy(true); setErr('');
    try {
      const s = await cfg.adapter.send({ phone: phone.replace(/[\s-]/g, ''), deviceId: deviceId(), adult, privacy, marketing, noticeVersion: cfg.config.noticeVersion, sessionId: otp?.sessionId }, captcha.current);
      setOtp(s); setCode('');
    } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (!cfg || !otp || !/^\d{6}$/.test(code)) return;
    setBusy(true); setErr('');
    try {
      const login = await cfg.adapter.verify({ sessionId: otp.sessionId, code, deviceId: deviceId(), name: name.trim().slice(0, 30) || 'Guest', emoji: emoji.slice(0, 32) });
      saveProfileSession(login);
      track('guest_login_completed', { mock: cfg.adapter.mock });
      onDone(login);
    } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };

  if (cfgErr) return <p className="text-[15px] font-semibold" style={{ color: 'var(--red)' }} role="alert" data-testid="text-profile-config-error">{tr('Phone sign-in is not available right now. You can keep playing as a guest.', 'फ़ोन साइन-इन अभी उपलब्ध नहीं। आप मेहमान की तरह खेलते रहें।', 'Phone sign-in abhi available nahi. Guest ki tarah khelte raho.')} ({cfgErr})</p>;
  if (!cfg) return <div className="skeleton h-48" />;
  const mock = cfg.adapter.mock;
  const smsOff = !mock && !cfg.config.smsEnabled;

  return (
    <div data-testid="section-profile-flow">
      <div className="raised p-3 text-[14px] leading-snug" data-testid="text-profile-notice">
        <div className="font-semibold flex items-center gap-1.5"><ShieldCheck size={15} style={{ color: 'var(--green)' }} /> {tr('What we store and why', 'हम क्या रखते हैं और क्यों', 'Hum kya rakhte hain aur kyun')}</div>
        <p className="muted text-[14px] mt-1">{tr('Your phone number is used only to sign you in. We keep your display name, avatar and your game totals (games, wins, points) so they follow you to the next party. Anonymous play stays available. You can delete this profile at any time.', 'आपका फ़ोन नंबर सिर्फ़ साइन-इन के लिए है। हम आपका नाम, अवतार और खेल के कुल आँकड़े (खेल, जीत, अंक) रखते हैं ताकि अगली पार्टी में साथ रहें। बिना नाम खेलना हमेशा संभव है। आप कभी भी यह प्रोफ़ाइल मिटा सकते हैं।', 'Phone number sirf sign-in ke liye hai. Hum naam, avatar aur game totals (games, wins, points) rakhte hain taaki agli party mein saath rahein. Anonymous khelna hamesha possible hai. Profile kabhi bhi delete kar sakte ho.')}</p>
        <Link href="/privacy" className="underline text-[14px]" style={{ color: 'var(--cyan)' }} data-testid="link-privacy">{tr('Read the privacy policy', 'गोपनीयता नीति पढ़ें', 'Privacy policy padho')}</Link>
      </div>
      {mock && <p className="mt-3 text-[14px] font-semibold" style={{ color: 'var(--amber)' }} data-testid="text-dev-otp">{tr('Development mode: no SMS is sent. The code is 123456.', 'डेवलपमेंट मोड: कोई SMS नहीं भेजा जाता। कोड 123456 है।', 'Development mode: koi SMS nahi jaata. Code 123456 hai.')}</p>}
      {smsOff && <p className="mt-3 text-[14px] font-semibold" style={{ color: 'var(--amber)' }}>{tr('SMS sign-in is not switched on yet. No SMS will be sent.', 'SMS साइन-इन अभी चालू नहीं है। कोई SMS नहीं जाएगा।', 'SMS sign-in abhi on nahi hai. Koi SMS nahi jayega.')}</p>}

      <div ref={captcha} className="mt-3" data-testid="phone-captcha" />
      {!otp ? (
        <form onSubmit={send}>
          <label className="block mt-4"><span className="eyebrow">{tr('Phone number', 'फ़ोन नंबर', 'Phone number')}</span>
            <input className="input mt-2" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value.slice(0, 20))} aria-invalid={!phoneOk} data-testid="input-phone" /></label>
          {[
            [adult, setAdult, tr('I am 18 or older (required)', 'मेरी उम्र 18 या अधिक है (ज़रूरी)', 'Meri umar 18 ya zyada hai (zaroori)'), 'adult'],
            [privacy, setPrivacy, tr('I have read the storage notice and privacy policy (required)', 'मैंने डेटा सूचना और गोपनीयता नीति पढ़ ली है (ज़रूरी)', 'Maine notice aur privacy policy padh li (zaroori)'), 'privacy'],
            [marketing, setMarketing, tr('Send me occasional Party Night news (optional)', 'कभी-कभी Party Night की ख़बरें भेजें (वैकल्पिक)', 'Kabhi-kabhi Party Night news bhejo (optional)'), 'marketing'],
          ].map(([on, set, label, id]) => (
            <label key={id as string} className="flex items-start gap-3 mt-3 text-[15px]">
              <input type="checkbox" className="mt-1 w-5 h-5 accent-[#8B5CF6]" checked={on as boolean} onChange={e => (set as (b: boolean) => void)(e.target.checked)} data-testid={`check-${id as string}`} />
              <span>{label as string}</span>
            </label>
          ))}
          {err && <p className="mt-3 text-[15px] font-semibold" style={{ color: 'var(--red)' }} role="alert" data-testid="text-profile-error">{err}</p>}
          <button className="btn btn-primary w-full mt-4" disabled={busy || smsOff || !phoneOk || !adult || !privacy} data-testid="button-send-otp">{tr('Send code', 'कोड भेजें', 'Code bhejo')}</button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <label className="block mt-4"><span className="eyebrow">{tr('6-digit code', '6 अंकों का कोड', '6-digit code')}</span>
            <input className="input code-input mt-2" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-label={tr('6-digit code', '6 अंकों का कोड', '6-digit code')} data-testid="input-otp" /></label>
          {err && <p className="mt-3 text-[15px] font-semibold" style={{ color: 'var(--red)' }} role="alert" data-testid="text-profile-error">{err}</p>}
          <button className="btn btn-primary w-full mt-4" disabled={busy || code.length !== 6} data-testid="button-verify-otp">{tr('Verify and save', 'जाँचें और सहेजें', 'Verify karke save karo')}</button>
          <div className="flex justify-between mt-3">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOtp(null); setErr(''); }} data-testid="button-change-phone">{tr('Change number', 'नंबर बदलें', 'Number badlo')}</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy || otp.resendsRemaining <= 0} onClick={() => void send()} data-testid="button-resend-otp">{tr('Resend', 'फिर भेजें', 'Phir bhejo')} · {otp.resendsRemaining}</button>
          </div>
        </form>
      )}
    </div>
  );
}
