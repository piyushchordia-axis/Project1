import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { seededRng, type RNG } from '@party-night/engine';
import { useAuth } from '@/lib/auth';

/** Anonymous library key: 32 cryptographic bytes, hex, kept only on this device. Never log it. */
const ANON_KEY = 'pn.anonKey.v1';
let cached: string | null = null;
export async function anonKey(): Promise<string> {
  if (cached) return cached;
  const saved = await AsyncStorage.getItem(ANON_KEY);
  if (saved && /^[0-9a-f]{64}$/.test(saved)) return (cached = saved);
  const bytes = Crypto.getRandomBytes(32);
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  await AsyncStorage.setItem(ANON_KEY, hex);
  return (cached = hex);
}
export async function forgetAnonKey() { cached = null; await AsyncStorage.removeItem(ANON_KEY); }

export type RequestOptions = { headers: { Authorization: string } };
/** Explicit Authorization per call: signed-in token, else `anon.<key>`. Overrides any global getter. */
export function useFeatureAuth() {
  const auth = useAuth();
  const uid = auth.user?.uid;
  const tokenRef = auth.token;
  return useCallback(async (): Promise<RequestOptions> => {
    if (uid) return { headers: { Authorization: `Bearer ${await tokenRef()}` } };
    return { headers: { Authorization: `Bearer anon.${await anonKey()}` } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
}

/** Unpredictable RNG for draws (seeded from the OS CSPRNG). */
export function secureRng(): RNG {
  const b = Crypto.getRandomBytes(4);
  return seededRng(((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0);
}

export function apiError(e: unknown, fallback: string) {
  if (e && typeof e === 'object') {
    const data = (e as { data?: { error?: unknown; message?: unknown } }).data;
    const msg = data?.error ?? data?.message;
    if (typeof msg === 'string' && msg.length < 300) return msg;
    if (e instanceof Error && e.message && e.message.length < 300 && !/Bearer|anon\./.test(e.message)) return e.message;
  }
  return fallback;
}

export function tokenFrom(input: string) {
  const s = input.trim();
  const m = s.match(/\/(?:pack|santa)\/([A-Za-z0-9_.-]{8,200})/);
  const t = m ? m[1]! : s;
  return /^[A-Za-z0-9_.-]{8,200}$/.test(t) ? t : null;
}
export const guestUrl = (path: string) => {
  const d = process.env.EXPO_PUBLIC_DOMAIN;
  return d ? `https://${d}/guest${path}` : '';
};
