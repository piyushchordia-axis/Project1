import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { C } from '@/constants/theme';
import { roomHref } from '@/lib/advancedCopy';
import { Button, GlassCard, Header, Screen, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

export default function Mystery() {
  const x = useX();
  return <Screen>
    <Header kicker={x('bigger')} title={x('mystery')} />
    <GlassCard accent={C.cyan} style={{ gap: 10 }}>
      <Txt v="label" color={C.cyan}>{x('free')}</Txt>
      <Txt v="h2">The Missing Wedding Necklace</Txt>
      <Txt color={C.muted}>{x('myIntro')}</Txt>
    </GlassCard>
    <GlassCard style={{ gap: 10 }}>
      {[x('mySteps1'), x('mySteps2'), x('mySteps3')].map((s, i) => <View key={i} style={{ flexDirection: 'row', gap: 10 }}><Txt v="mono" color={C.cyan}>{i + 1}</Txt><Txt style={{ flex: 1 }}>{s}</Txt></View>)}
    </GlassCard>
    <Txt v="small" color={C.faint}>{x('englishOnly')}</Txt>
    <Button testID="mystery-open" label={x('openMystery')} icon="search" onPress={() => router.push(roomHref('mystery'))} />
  </Screen>;
}
