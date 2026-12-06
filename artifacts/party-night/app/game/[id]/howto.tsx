import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { Easing, FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { C } from '@/constants/theme';
import { FAMILY_COLOR, GAMES } from '@/lib/i18n';
import { useParty } from '@/lib/store';
import { gameHref, gameUI, isPartyId } from '@/lib/gameCopy';
import { Button, EmptyState, Header, Screen, Txt, type IconName } from '@/components/ui';

const STEP_ICONS: IconName[] = ['smartphone', 'message-circle', 'award'];

export default function GameHowto() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { settings } = useParty();
  const u = gameUI(settings.appLang);
  const [step, setStep] = useState(0);
  const wob = useSharedValue(0);
  useEffect(() => { wob.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true); }, [wob]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${-8 + wob.value * 16}deg` }, { translateY: -8 * wob.value }] }));
  if (!isPartyId(id)) return <Screen><Header title="" /><EmptyState icon="slash" title="?" body={id} /></Screen>;
  const info = GAMES.find(g => g.id === id)!;
  const g = u.games[id];
  const col = FAMILY_COLOR[info.family];
  const icon = step === 0 ? (info.icon as IconName) : STEP_ICONS[step]!;
  const last = step === 2;
  return (
    <Screen>
      <Header kicker={u.howto} title={g.name} right={<Button size="sm" variant="ghost" label={u.skip} onPress={() => router.replace(gameHref(id, 'setup'))} />} />
      <Animated.View key={step} entering={ZoomIn.springify().damping(12)} style={styles.art}>
        <View style={[styles.block, { backgroundColor: col, transform: [{ rotate: `${14 - step * 12}deg` }] }]} />
        <View style={[styles.block2, { backgroundColor: C.amber }]} />
        <View style={[styles.phone, { borderColor: col }]}>
          <Animated.View style={s}><Feather name={icon} size={64} color={col} /></Animated.View>
        </View>
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        {[0, 1, 2].map(i => <View key={i} style={[styles.pip, { backgroundColor: i <= step ? col : C.border, width: i === step ? 28 : 10 }]} />)}
      </View>
      <Animated.View key={`t${step}`} entering={FadeIn.duration(300)} style={{ gap: 6, minHeight: 120 }}>
        <Txt v="label" color={col}>{step + 1} / 3</Txt>
        <Txt v="h2">{g.steps[step]}</Txt>
      </Animated.View>
      <Button testID="howto-next" label={last ? u.toSetup : u.nextStep} icon={last ? 'sliders' : 'arrow-right'}
        onPress={() => (last ? router.replace(gameHref(id, 'setup')) : setStep(step + 1))} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  art: { height: 260, alignItems: 'center', justifyContent: 'center' },
  block: { position: 'absolute', width: 190, height: 190, borderRadius: 40, opacity: 0.85, top: 20 },
  block2: { position: 'absolute', width: 70, height: 70, borderRadius: 20, right: 40, bottom: 10, opacity: 0.8, transform: [{ rotate: '-18deg' }] },
  phone: { width: 130, height: 200, borderRadius: 28, borderWidth: 4, backgroundColor: C.imposterInk, alignItems: 'center', justifyContent: 'center' },
  pip: { height: 10, borderRadius: 5 },
});
