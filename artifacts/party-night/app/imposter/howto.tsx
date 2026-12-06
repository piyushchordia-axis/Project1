import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { Easing, FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { Button, Header, Screen, Txt, type IconName } from '@/components/ui';

const STEP_MS = 7500;
const ART: { icon: IconName; a: string; b: string }[] = [
  { icon: 'eye', a: C.neonCyan, b: C.neonMagenta },
  { icon: 'message-circle', a: C.neonMagenta, b: C.amber },
  { icon: 'check-square', a: C.amber, b: C.neonCyan },
  { icon: 'key', a: C.green, b: C.neonMagenta },
];

function Illustration({ step }: { step: number }) {
  const wob = useSharedValue(0);
  useEffect(() => { wob.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true); }, [wob]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${-8 + wob.value * 16}deg` }, { translateY: -8 * wob.value }] }));
  const art = ART[step]!;
  return (
    <Animated.View key={step} entering={ZoomIn.springify().damping(12)} style={styles.art}>
      <View style={[styles.block, { backgroundColor: art.b, transform: [{ rotate: '14deg' }], top: 18, left: 30 }]} />
      <View style={[styles.phone, { borderColor: art.a }]}>
        <Animated.View style={s}><Feather name={art.icon} size={64} color={art.a} /></Animated.View>
      </View>
      {step === 1 && [0, 1, 2].map(i => <View key={i} style={[styles.dot, { left: 40 + i * 90, backgroundColor: [C.violet, C.pink, C.amber][i] }]} />)}
    </Animated.View>
  );
}

export default function HowTo() {
  const { t, updateSettings } = useParty();
  const [step, setStep] = useState(0);
  const prog = useSharedValue(0);
  const steps = t.imposter.steps;

  useEffect(() => {
    prog.value = 0;
    prog.value = withTiming(1, { duration: STEP_MS, easing: Easing.linear });
    const to = setTimeout(() => setStep(s => Math.min(steps.length - 1, s + 1)), STEP_MS);
    return () => clearTimeout(to);
  }, [step, prog, steps.length]);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: prog.value }] }));

  const finish = async () => { await updateSettings({ imposterHowtoSeen: true }); router.replace('/imposter/setup'); };
  const [title, body] = steps[step]!;

  return (
    <Screen world="imposter">
      <Header kicker={t.imposter.name} title={t.imposter.howTitle} right={
        <Pressable onPress={finish} hitSlop={10}><Txt color={C.muted}>{t.imposter.howSkip}</Txt></Pressable>} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {steps.map((_, i) => (
          <View key={i} style={styles.track}>
            {i < step ? <View style={[StyleSheet.absoluteFill, { backgroundColor: C.neonCyan }]} /> : null}
            {i === step ? <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.neonCyan, transformOrigin: 'left' }, bar]} /> : null}
          </View>
        ))}
      </View>
      <Pressable onPress={() => setStep(s => Math.min(steps.length - 1, s + 1))} style={{ gap: 18 }}>
        <Illustration step={step} />
        <Animated.View key={`t${step}`} entering={FadeIn.duration(300)} style={{ gap: 8 }}>
          <Txt v="label" color={C.neonMagenta}>{step + 1} / {steps.length}</Txt>
          <Txt v="title">{title}</Txt>
          <Txt color="#D9D4F2">{body}</Txt>
        </Animated.View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {step > 0 && <Button variant="ghost" size="lg" icon="arrow-left" label="" onPress={() => setStep(step - 1)} />}
        <Button style={{ flex: 1 }} variant={step === steps.length - 1 ? 'neon' : 'soft'} icon={step === steps.length - 1 ? 'check' : 'arrow-right'}
          label={step === steps.length - 1 ? t.imposter.howDone : t.common.next} onPress={() => (step === steps.length - 1 ? finish() : setStep(step + 1))} testID="howto-next" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  art: { height: 260, alignItems: 'center', justifyContent: 'center' },
  block: { position: 'absolute', width: 120, height: 120, borderRadius: 28, opacity: 0.85 },
  phone: { width: 150, height: 220, borderRadius: 32, borderWidth: 5, backgroundColor: C.imposterInk, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', bottom: 6, width: 26, height: 26, borderRadius: 13 },
});
