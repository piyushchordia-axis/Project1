import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { exchangePhoneHandoff } from '@workspace/api-client-react';
import { C } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useLibrary } from '@/lib/library';
import{sessionUnfinished}from'@/lib/session';
import { useParty } from '@/lib/store';
import { phoneCopy } from '@/lib/phoneCopy';
import { fx } from '@/lib/feedback';
import { Button, EmptyState, GlassCard, Header, Screen, Txt } from '@/components/ui';
import { PhoneHandoff } from '@/components/PhoneHandoff';

const HEX64 = /^[0-9a-f]{64}$/;
const CODE = /^[0-9a-f]{16,128}$/;
const hex = () => Crypto.randomUUID().replace(/-/g, '') + Crypto.randomUUID().replace(/-/g, '');

function pathOk(url: string, origin: string) {
  try { const u = new URL(url); return u.origin === origin && (u.pathname === '/guest/profile' || u.pathname === '/guest/profile/'); } catch { return false; }
}

export default function PhoneSignIn() {
  const auth = useAuth();
  const { occasion,judgement,rummy,gully } = useLibrary();
  const { settings, activeGame, imposterRound,roomSession } = useParty();
  const p = phoneCopy(settings.appLang);
  const kids = occasion?.occasion === 'kids'||!!roomSession?.kidsMode;
  const gameOpen = !!roomSession?.active||sessionUnfinished(activeGame) || (!!imposterRound && imposterRound.phase !== 'results')||!!(judgement&&!judgement.finished)||!!(rummy&&!rummy.recorded)||!!(gully&&!gully.recorded);
  const origin = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
  // Session-only PKCE-style pair. Held in a ref: never persisted, never placed in a URL except the challenge.
  const session = useRef<{ state: string; verifier: string; used: boolean } | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<'prep' | 'loading' | 'ready' | 'error' | 'exchange' | 'failed'>('prep');
  const [blocked, setBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const start = useCallback(async () => {
    setPhase('prep'); setUrl(null); setBlocked(false);
    try {
      const state = hex(), verifier = hex();
      const challenge = (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier)).toLowerCase();
      session.current = { state, verifier, used: false };
      setUrl(`${origin}/guest/profile?state=${state}&challenge=${challenge}`);
      setPhase('loading');
    } catch { setPhase('error'); }
  }, [origin]);

  useEffect(() => {
    if (Platform.OS === 'web' || kids || gameOpen) return;
    void start();
    return () => { session.current = null; };
  }, [attempt, kids, gameOpen, start]);

  const onHandoff = async (data: string, fromUrl: string) => {
    const s = session.current;
    if (!s || s.used || !pathOk(fromUrl, origin) || data.length > 1024) return;
    let msg: unknown;
    try { msg = JSON.parse(data); } catch { return; }
    const m = msg as { type?: unknown; code?: unknown; state?: unknown };
    if (m?.type !== 'phone-handoff' || typeof m.code !== 'string' || typeof m.state !== 'string') return;
    if (!CODE.test(m.code) || !HEX64.test(m.state) || m.state !== s.state) return;
    s.used = true;
    setPhase('exchange');
    try {
      const login = await exchangePhoneHandoff({ code: m.code, state: s.state, verifier: s.verifier });
      await auth.acceptPhoneSession(login);
      session.current = null;
      fx.success();
      router.replace('/account');
    } catch { session.current = null; setPhase('failed'); }
  };

  const body = Platform.OS === 'web' ? <EmptyState icon="smartphone" title={p.title} body={p.web} />
    : kids ? <EmptyState icon="shield" title={p.title} body={p.kids} />
    : gameOpen ? <EmptyState icon="play-circle" title={p.title} body={p.busyGame} />
    : phase === 'error' || phase === 'failed' ? (
      <GlassCard accent={C.red} style={{ gap: 12 }} testID="phone-error">
        <Txt accessibilityLiveRegion="polite">{phase === 'failed' ? p.exchangeFailed : p.failed}</Txt>
        <Button icon="refresh-cw" label={p.retry} onPress={() => setAttempt(a => a + 1)} testID="phone-retry" />
      </GlassCard>
    ) : phase === 'exchange' || !url ? (
      <View style={{ alignItems: 'center', gap: 12, paddingVertical: 40 }}><ActivityIndicator color={C.pink} /><Txt color={C.muted}>{phase === 'exchange' ? p.exchange : p.loading}</Txt></View>
    ) : (
      <View style={{ height: 620, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: C.border }}>
        <PhoneHandoff url={url} origin={origin} title={p.title} body={p.web}
          onLoadState={s => setPhase(cur => (cur === 'exchange' || cur === 'failed' ? cur : s))}
          onBlocked={() => setBlocked(true)}
          onHandoff={(d, from) => void onHandoff(d, from)} />
        {phase === 'loading' ? <View style={{ position: 'absolute', top: 16, alignSelf: 'center' }}><ActivityIndicator color={C.pink} accessibilityLabel={p.loading} /></View> : null}
      </View>
    );

  return (
    <Screen>
      <Header title={p.title} />
      <Txt color={C.muted}>{p.entryBody}</Txt>
      {blocked ? <Txt v="small" color={C.amber} testID="phone-blocked">{p.blocked}</Txt> : null}
      {body}
    </Screen>
  );
}
