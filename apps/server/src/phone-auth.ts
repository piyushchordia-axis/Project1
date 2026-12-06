import { Hono } from 'hono';
import { peerAddress, reserveAdmission, type AdmissionState } from './admission';
import { authenticate } from './auth';
import { featureCall, digest } from './features';
import type { Env } from './worker';

export const PHONE_NOTICE_VERSION = 'profile-2026-12-06';
const HOUR = 3_600_000, SESSION_MS = 10 * 60_000;
type Provider = 'development' | 'firebase';
interface Login { token: string; uid: string; provider: Provider; expiresAt: number }
interface Verification {
  device: string; phoneHash: string; provider: Provider; providerSession?: string;
  expiresAt: number; sentAt: number; resends: number; attempts: number; used: boolean;
  consents: { adult: boolean; privacy: boolean; marketing: boolean; noticeVersion: string };
  uid?:string;
}
const random = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
export function phoneProvider(env: Pick<Env, 'FIREBASE_PROJECT_ID' | 'FIREBASE_WEB_API_KEY' | 'DEV_AUTH'>) {
  if (env.FIREBASE_PROJECT_ID || env.FIREBASE_WEB_API_KEY) return 'firebase' as const;
  return env.DEV_AUTH === 'true' ? 'development' as const : 'unavailable' as const;
}
export function validatePhoneSend(p: Record<string, unknown>) {
  if (typeof p.phone !== 'string' || !/^\+91[6-9]\d{9}$/.test(p.phone)) throw Error('Use an Indian mobile number with +91');
  if (typeof p.deviceId !== 'string' || !/^[\w-]{16,100}$/.test(p.deviceId)) throw Error('A device verification key is required');
  if (p.adult !== true || p.privacy !== true || typeof p.marketing !== 'boolean' || p.noticeVersion !== PHONE_NOTICE_VERSION) throw Error('Confirm age and read the current privacy notice');
}
export function reserveOtpSend(state: AdmissionState, device: string, ip: string, phone: string, now: number) {
  // Atomic within one object, including all session restarts and concurrent sends.
  const next = structuredClone(state);
  if (!reserveAdmission(next, [`device:${device}`, `phone:${phone}`], now, 4, HOUR)
      || !reserveAdmission(next, [`ip:${ip}`], now, 12, HOUR)) return false;
  state.windows = next.windows; return true;
}
export async function phoneCall(env: Env, path: string, body: unknown) {
  return env.ROOMS.getByName('private-phone-auth').fetch(new Request(`https://phone-auth/_phone/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }));
}
export const phoneRoutes = new Hono<{ Bindings: Env }>();
phoneRoutes.get('/config', c => {
  const provider = phoneProvider(c.env);
  return c.json({ provider, smsEnabled: provider === 'firebase' && c.env.PHONE_SMS_APPROVED === 'true' && c.env.FIREBASE_OTP_PROVIDER_CONTROLS === 'enforced',
    noticeVersion: PHONE_NOTICE_VERSION,
    ...(provider === 'firebase' ? { apiKey: c.env.FIREBASE_WEB_API_KEY, projectId: c.env.FIREBASE_PROJECT_ID, authDomain: c.env.FIREBASE_AUTH_DOMAIN } : {}),
  }, 200, { 'Cache-Control': 'no-store' });
});
phoneRoutes.post('/send', async c => {
  const raw = await c.req.text(); if (raw.length > 10000) return c.json({ error: 'Request too large' }, 413);
  const input = JSON.parse(raw); validatePhoneSend(input);
  // Body/header IP values are deliberately ignored.
  return phoneCall(c.env, 'send', { ...input, ip: await digest(peerAddress(c.req.raw, c.env.TRUST_CF_CONNECTING_IP === 'true')) });
});
phoneRoutes.post('/verify', async c => {
  const raw = await c.req.text(); if (raw.length > 3000) return c.json({ error: 'Request too large' }, 413);
  return phoneCall(c.env, 'verify', JSON.parse(raw));
});
phoneRoutes.post('/handoff', async c => {
  const raw=await c.req.text();if(raw.length>1000)return c.json({error:'Request too large'},413);
  const user = await authenticate(c.req.header('Authorization')?.replace(/^Bearer /, '') ?? '', c.env);
  return phoneCall(c.env, 'handoff', { ...JSON.parse(raw), user });
});
phoneRoutes.post('/exchange', async c => {
  const raw = await c.req.text(); if (raw.length > 1000) return c.json({ error: 'Request too large' }, 413);
  return phoneCall(c.env, 'exchange', JSON.parse(raw));
});

/** Private object only; no phone, OTP, UID or consent is ever a public room projection. */
export class PhoneAuthVault {
  constructor(private ctx: DurableObjectState, private env: Env) {}
  async fetch(req: Request): Promise<Response> {
    return this.ctx.blockConcurrencyWhile(async () => {
      try {
        const path = new URL(req.url).pathname.slice('/_phone/'.length), p = await req.json() as Record<string, any>;
        const storage = this.ctx.storage, now = Date.now();
        const reply = (v: unknown) => Response.json(v, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
        const login = async (uid: string, provider: Provider): Promise<Login> => {
          const providerToken=provider==='firebase'?await storage.get<{uid:string;token:string;expiresAt:number}>(`firebase-token:${uid}`):undefined;
          if(provider==='firebase'&&(!providerToken||providerToken.expiresAt<=now))throw Error('Verify your phone again');
          const token = `phone.${random()}`, expiresAt = providerToken?providerToken.expiresAt:now+30*24*HOUR;
          await storage.put(`login:${await digest(token)}`, { uid, provider, expiresAt,...(providerToken?{firebaseIdToken:providerToken.token}:{}) });
          return { token, uid, provider, expiresAt };
        };
        if (path === 'authenticate') {
          const session = await storage.get<Omit<Login, 'token'>>(`login:${await digest(String(p.token))}`);
          if (!session || session.expiresAt <= now) throw Error('Sign in again');
          if (session.provider === 'development' && (this.env.DEV_AUTH !== 'true' || phoneProvider(this.env) !== 'development')) throw Error('Development phone sessions are disabled');
          return reply(session);
        }
        if (path === 'erase') {
          for (const [key, value] of await storage.list<{ uid?: string }>()) if (value?.uid === p.uid) await storage.delete(key);
          return reply({ ok: true });
        }
        if(path==='deleteIdentity'){
          const session=await storage.get<{uid:string;provider:Provider;firebaseIdToken?:string;expiresAt:number}>(`login:${await digest(String(p.token))}`);
          if(!session||session.expiresAt<=now||session.provider!=='firebase'||!session.firebaseIdToken||!this.env.FIREBASE_WEB_API_KEY)throw Error('Verify your phone again before deleting this Firebase account');
          const response=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${this.env.FIREBASE_WEB_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:session.firebaseIdToken})});
          if(!response.ok)throw Error('Saved data was erased, but Firebase identity deletion failed. Verify again and retry.');
          return reply({ok:true});
        }
        if (path === 'send') {
          validatePhoneSend(p);
          const provider = phoneProvider(this.env);
          if (provider === 'unavailable') throw Error('Phone verification is unavailable');
          if (provider === 'firebase' && (this.env.PHONE_SMS_APPROVED !== 'true' || this.env.FIREBASE_OTP_PROVIDER_CONTROLS !== 'enforced' || !this.env.FIREBASE_PROJECT_ID || !this.env.FIREBASE_WEB_API_KEY)) throw Error('Firebase SMS has not been approved and secured. No SMS was sent.');
          const phoneHash = await this.phoneHash(p.phone);
          let session = p.sessionId ? await storage.get<Verification>(`verify:${p.sessionId}`) : undefined;
          if (p.sessionId && (!session || session.used || session.expiresAt <= now || session.device !== p.deviceId || session.phoneHash !== phoneHash)) throw Error('Start a new verification session');
          if (session && (session.resends >= 3 || now - session.sentAt < 30_000)) throw Error('Wait before resending, or try again later');
          const rates = await storage.get<AdmissionState>('rates') ?? { windows: {} };
          if (!reserveOtpSend(rates, p.deviceId, p.ip, phoneHash, now)) return Response.json({ error: 'Too many OTP sends. Try again in one hour.' }, { status: 429 });
          await storage.put('rates', rates); // Reserve before an external send; failures do not bypass limits.
          let providerSession: string | undefined;
          if (provider === 'firebase') {
            if (typeof p.recaptchaToken !== 'string' || !p.recaptchaToken) throw Error('Complete verification first');
            const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=${this.env.FIREBASE_WEB_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phoneNumber: p.phone, recaptchaToken: p.recaptchaToken }) });
            if (!response.ok) throw Error('Firebase could not send a verification code. No development fallback was used.');
            providerSession = (await response.json() as { sessionInfo: string }).sessionInfo;
            if (!providerSession) throw Error('Firebase returned no verification session');
          }
          const sessionId = session ? String(p.sessionId) : random();
          session = { device: p.deviceId, phoneHash, provider, providerSession, expiresAt: session?.expiresAt ?? now + SESSION_MS, sentAt: now, resends: session ? session.resends + 1 : 0, attempts: session?.attempts ?? 0, used: false, consents: { adult: true, privacy: true, marketing: p.marketing, noticeVersion: PHONE_NOTICE_VERSION } };
          await storage.put(`verify:${sessionId}`, session);
          return reply({ sessionId, expiresAt: session.expiresAt, resendsRemaining: 3 - session.resends, mock: provider === 'development' });
        }
        if (path === 'verify') {
          if (typeof p.sessionId !== 'string' || typeof p.code !== 'string' || !/^\d{6}$/.test(p.code) || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 30 || typeof p.emoji !== 'string' || p.emoji.length > 32) throw Error('Enter your name and the six-digit code');
          const session = await storage.get<Verification>(`verify:${p.sessionId}`);
          if (!session || session.device !== p.deviceId || session.used || session.expiresAt <= now || session.attempts >= 5) throw Error('Verification session expired or locked');
          session.attempts++; await storage.put(`verify:${p.sessionId}`, session);
          let uid: string;
          if (session.provider === 'development') {
            if (phoneProvider(this.env) !== 'development' || p.code !== '123456') throw Error('Incorrect development code');
            const identity = await storage.get<{ uid: string }>(`identity:${session.phoneHash}`);
            uid = identity?.uid ?? crypto.randomUUID();
            await storage.put(`identity:${session.phoneHash}`, { uid });
          } else {
            const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPhoneNumber?key=${this.env.FIREBASE_WEB_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionInfo: session.providerSession, code: p.code }) });
            if (!response.ok) throw Error('Firebase verification failed. No development fallback was used.');
            const result = await response.json() as { idToken: string };
            uid = (await authenticate(result.idToken, this.env)).uid;
            // Provider token is private, bounded by its one-hour validity; no phone copy is retained.
            await storage.put(`firebase-token:${uid}`,{uid,token:result.idToken,expiresAt:now+HOUR});
          }
          // Consent timestamps are server-owned. Serialised with all account-owned writes/deletion.
          const saved = await featureCall(this.env, uid, 'profile/verify', { name: p.name.trim(), emoji: p.emoji, consents: session.consents });
          if (!saved.ok) throw Error('Profile could not be saved. Retry or delete the account.');
          session.used = true;session.uid=uid; delete session.providerSession; await storage.put(`verify:${p.sessionId}`, session);
          return reply(await login(uid, session.provider));
        }
        if (path === 'handoff') {
          if (!/^[a-f0-9]{64}$/.test(p.challenge) || !/^[a-f0-9]{32,128}$/.test(p.state) || !p.user?.uid) throw Error('Invalid native handoff');
          const code = random();
          await storage.put(`handoff:${await digest(code)}`, { uid: p.user.uid, provider: p.user.provider, state: p.state, challenge: p.challenge, expiresAt: now + 120_000 });
          return reply({ code, state: p.state });
        }
        if (path === 'exchange') {
          const key = `handoff:${await digest(String(p.code))}`;
          const exchange = await storage.get<{ uid: string; provider: Provider; state: string; challenge: string; expiresAt: number }>(key);
          if (!exchange || exchange.expiresAt <= now || exchange.state !== p.state || typeof p.verifier !== 'string' || p.verifier.length > 128 || await digest(p.verifier) !== exchange.challenge) throw Error('Native handoff expired or invalid');
          await storage.delete(key);
          return reply(await login(exchange.uid, exchange.provider));
        }
        return Response.json({ error: 'Not found' }, { status: 404 });
      } catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Verification failed' }, { status: 400 }); }
    });
  }
  private async phoneHash(phone: string) {
    let key = await this.ctx.storage.get<string>('phone-hmac-key');
    if (!key) { key = random(); await this.ctx.storage.put('phone-hmac-key', key); }
    const cryptoKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return [...new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(phone)))].map(n => n.toString(16).padStart(2, '0')).join('');
  }
}
