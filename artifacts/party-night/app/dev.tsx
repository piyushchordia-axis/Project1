import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { meCopy } from '@/lib/meCopy';
import { C } from '@/constants/theme';
import { makeId, useParty } from '@/lib/store';
import { nightCopy } from '@/lib/nightCopy';
import { fx } from '@/lib/feedback';
import { Button, EmptyState, GlassCard, Header, Screen, Txt } from '@/components/ui';

// Local-only sample roster. Emoji avatars match the app's player avatar style.
const SAMPLE = [
  ['Aarav', '🦁', C.amber], ['Diya', '🦋', C.pink], ['Kabir', '🐯', C.cyan], ['Meera', '🌸', C.violet],
  ['Rohan', '🐼', C.green], ['Ananya', '🦚', C.red], ['Ishaan', '🐘', C.amber], ['Nani', '🌼', C.pink],
];

export default function Dev() {
  const { players, savePlayer, settings } = useParty();
  const nc = nightCopy(settings.appLang);
  const mc = meCopy(settings.appLang);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!__DEV__) return <Screen><Header title={nc.dev} /><EmptyState icon="lock" title={nc.devOnly} body="" /></Screen>;

  const fill = async () => {
    setBusy(true);
    const names = new Set(players.map(p => p.name.toLocaleLowerCase()));
    let n = 0, count = players.length;
    for (const [name, emoji, color] of SAMPLE) {
      if (count >= 20) break;
      if (names.has(name.toLocaleLowerCase())) continue;
      // New ids only: savePlayer never overwrites an existing player here.
      if (await savePlayer({ id: makeId('p'), name, emoji, color } as Parameters<typeof savePlayer>[0])) { n++; count++; }
    }
    setBusy(false); fx.success(); setMsg(nc.added(n));
  };

  return (
    <Screen>
      <Header title={nc.dev} kicker={nc.devSub} />
      <GlassCard accent={C.cyan} style={{ gap: 10, paddingLeft: 24 }}>
        <Txt v="h3">{nc.fill}</Txt>
        <Txt v="small" color={C.muted}>{nc.fillSub}</Txt>
        <Txt v="small" color={C.faint}>{players.length}/20</Txt>
        <View><Button icon="users" label={nc.fill} disabled={busy || players.length >= 20} onPress={() => void fill()} testID="dev-fill-players" /></View>
        {msg ? <Txt v="small" color={C.amber} testID="dev-message">{msg}</Txt> : null}
      </GlassCard>
      <GlassCard style={{ gap: 10 }}>
        <Txt v="h3">{mc.devViewers}</Txt>
        <Txt v="small" color={C.muted}>{mc.devViewersSub}</Txt>
        <Button variant="ghost" icon="monitor" label={mc.devViewers} testID="dev-open-viewers"
          onPress={() => { if (!__DEV__) return; Linking.openURL(`https://${process.env.EXPO_PUBLIC_DOMAIN}/guest/dev`).catch(() => setMsg(mc.devOpenFailed)); }} />
      </GlassCard>
    </Screen>
  );
}
