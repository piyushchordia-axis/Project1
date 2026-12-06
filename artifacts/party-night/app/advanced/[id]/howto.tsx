import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { Easing, FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { advHref, advUI, isAdvId, worldOf, WORLD, type AdvId } from '@/lib/advancedCopy';
import { AdvScreen } from '@/components/advanced/kit';
import { Button, EmptyState, Header, Txt, type IconName } from '@/components/ui';

const ICONS: Record<AdvId, [IconName, IconName, IconName]> = {
  mafia: ['eye-off', 'moon', 'check-square'], poker: ['layers', 'pie-chart', 'award'], teenpatti: ['copy', 'eye', 'award'],
  parcel: ['gift', 'music', 'pause-circle'], freeze: ['music', 'pause', 'user-check'],
};

export default function AdvancedHowto() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { settings } = useParty();
  const u = advUI(settings.appLang);
  const [step, setStep] = useState(0);
  const wob = useSharedValue(0);
  useEffect(() => { wob.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true); }, [wob]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${-8 + wob.value * 16}deg` }, { translateY: -8 * wob.value }] }));
  if (!isAdvId(id)) return <AdvScreen world={WORLD.disco}><Header title="" /><EmptyState icon="slash" title="?" body={id} /></AdvScreen>;
  const w = worldOf(id);
  const last = step === 2;
  return (
    <AdvScreen world={w}>
      <Header kicker={u.howto} title={u.games[id].name} right={<Button size="sm" variant="ghost" label={u.skip} onPress={() => router.replace(advHref(id, 'setup'))} />} />
      <Animated.View key={step} entering={ZoomIn.springify().damping(12)} style={styles.art}>
        <View style={[styles.block, { backgroundColor: w.orbA, transform: [{ rotate: `${12 - step * 10}deg` }] }]} />
        <View style={[styles.chip, { backgroundColor: w.accent }]} />
        <View style={[styles.phone, { borderColor: w.accent }]}><Animated.View style={s}><Feather name={ICONS[id][step]} size={64} color={w.accent} /></Animated.View></View>
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        {[0, 1, 2].map(i => <View key={i} style={{ height: 10, borderRadius: 5, width: i === step ? 28 : 10, backgroundColor: i <= step ? w.accent : C.border }} />)}
      </View>
      <Animated.View key={`t${step}`} entering={FadeIn.duration(300)} style={{ gap: 6, minHeight: 120 }}>
        <Txt v="label" color={w.accent}>{step + 1} / 3</Txt>
        <Txt v="h2">{u.games[id].steps[step]}</Txt>
      </Animated.View>
      <Button label={last ? u.toSetup : u.next} icon={last ? 'sliders' : 'arrow-right'} onPress={() => (last ? router.replace(advHref(id, 'setup')) : setStep(step + 1))} />
    </AdvScreen>
  );
}

const styles = StyleSheet.create({
  art: { height: 260, alignItems: 'center', justifyContent: 'center' },
  block: { position: 'absolute', width: 190, height: 190, borderRadius: 40, opacity: 0.8, top: 20 },
  chip: { position: 'absolute', width: 64, height: 64, borderRadius: 32, right: 50, bottom: 14, opacity: 0.85 },
  phone: { width: 130, height: 200, borderRadius: 28, borderWidth: 4, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
