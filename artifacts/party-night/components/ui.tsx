import React, { useEffect, useRef, useState } from 'react';
import {
  AppState, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextStyle, type ViewStyle, type TextInputProps,type TextProps,
} from 'react-native';
import { familyForScript, mapFamily, scriptOfText, useScriptFontState } from '@/lib/fonts';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import Animated, {
  Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence,
  withSpring, withTiming,
  cancelAnimation,useReducedMotion,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router,useFocusEffect } from 'expo-router';
import {KeyboardAwareScrollViewCompat} from './KeyboardAwareScrollViewCompat';
import type { Player } from '@party-night/engine';
import { C, F, R } from '@/constants/theme';
import { fx } from '@/lib/feedback';
import { useParty } from '@/lib/store';

export type IconName = React.ComponentProps<typeof Feather>['name'];

/* ---------- Typography ---------- */
type Variant = 'hero' | 'title' | 'h2' | 'h3' | 'body' | 'small' | 'label' | 'mono';
const variants: Record<Variant, TextStyle> = {
  hero: { fontFamily: F.display, fontSize: 44, lineHeight: 54, letterSpacing: -0.5 },
  title: { fontFamily: F.display, fontSize: 32, lineHeight: 42 },
  h2: { fontFamily: F.display, fontSize: 24, lineHeight: 32 },
  h3: { fontFamily: F.display, fontSize: 19, lineHeight: 26 },
  body: { fontFamily: F.body, fontSize: 17, lineHeight: 25 },
  small: { fontFamily: F.body, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: F.display, fontSize: 13, lineHeight: 18, letterSpacing: 1.6, textTransform: 'uppercase' },
  mono: { fontFamily: F.display, fontSize: 18, lineHeight: 24, fontVariant: ['tabular-nums'] },
};
export function Txt({ v = 'body', color = C.text, style, children, center, numberOfLines,...rest }: {
  v?: Variant; color?: string; style?: StyleProp<TextStyle>; children: React.ReactNode; center?: boolean; numberOfLines?: number;
}&TextProps) {
  useScriptFontState();
  const flat = StyleSheet.flatten([variants[v], style]);
  // Content may use a different script from the UI; pick the font from the text's own script.
  const plain = typeof children === 'string' ? children : Array.isArray(children) ? children.filter(c => typeof c === 'string' || typeof c === 'number').join('') : typeof children === 'number' ? String(children) : '';
  const own = scriptOfText(plain);
  const fontFamily = own ? familyForScript(flat?.fontFamily, own) : mapFamily(flat?.fontFamily);
  return <Text {...rest} numberOfLines={numberOfLines} style={[variants[v], { color }, center && { textAlign: 'center' }, style, { fontFamily }]}>{children}</Text>;
}

/* ---------- Backdrop & screen ---------- */
export function Backdrop({ world = 'hub' }: { world?: 'hub' | 'imposter' }) {
  const a = world === 'imposter' ? C.neonMagenta : C.violet;
  const b = world === 'imposter' ? C.neonCyan : C.pink;
  const drift = useSharedValue(0);
  const reducedMotion=useReducedMotion();
  useFocusEffect(React.useCallback(()=>{
    if(reducedMotion)return;
    drift.value=withRepeat(withTiming(1,{duration:9000,easing:Easing.inOut(Easing.sin)}),-1,true);
    return()=>cancelAnimation(drift);
  },[drift,reducedMotion]));
  const s1 = useAnimatedStyle(() => ({ transform: [{ translateX: drift.value * 40 }, { translateY: drift.value * 30 }] }));
  const s2 = useAnimatedStyle(() => ({ transform: [{ translateX: -drift.value * 30 }, { scale: 1 + drift.value * 0.15 }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: world === 'imposter' ? C.imposterInk : C.bg, overflow: 'hidden' }]}>
      <Animated.View style={[styles.orb, { top: -140, left: -120, backgroundColor: a, opacity: 0.22 }, s1]} />
      <Animated.View style={[styles.orb, { top: 260, right: -170, backgroundColor: b, opacity: 0.13 }, s2]} />
      <View style={[styles.orb, { bottom: -200, left: 20, backgroundColor: C.amber, opacity: world === 'imposter' ? 0 : 0.06 }]} />
    </View>
  );
}

export function useTopPad() {
  const insets = useSafeAreaInsets();
  return (Platform.OS === 'web' ? 67 : insets.top) + 8;
}

export function Screen({ children, world = 'hub', scroll = true, tabbed = false, contentStyle }: {
  children: React.ReactNode; world?: 'hub' | 'imposter'; scroll?: boolean; tabbed?: boolean; contentStyle?: StyleProp<ViewStyle>;
}) {
  const top = useTopPad();
  const insets = useSafeAreaInsets();
  const bottom = (tabbed ? 110 : Platform.OS === 'web' ? 34 : insets.bottom) + 24;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop world={world} />
      {scroll ? (
        <KeyboardAwareScrollViewCompat bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={[{ paddingTop: top, paddingBottom: bottom, paddingHorizontal: 20, gap: 18 }, contentStyle]}>
          {children}
        </KeyboardAwareScrollViewCompat>
      ) : (
        <View style={[{ flex: 1, paddingTop: top, paddingBottom: bottom, paddingHorizontal: 20 }, contentStyle]}>{children}</View>
      )}
      <ErrorBanner />
    </View>
  );
}

export function Header({ title, kicker, back = true, right }: { title: string; kicker?: string; back?: boolean; right?: React.ReactNode }) {
  const { t } = useParty();
  return (
    <Animated.View entering={FadeInDown.springify().damping(16)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {back && (
        <IconButton icon="arrow-left" label={t.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      )}
      <View style={{ flex: 1 }}>
        {kicker ? <Txt v="label" color={C.muted}>{kicker}</Txt> : null}
        <Txt v="title" numberOfLines={2}>{title}</Txt>
      </View>
      {right}
    </Animated.View>
  );
}

/* ---------- Buttons ---------- */
type BtnVariant = 'primary' | 'ghost' | 'danger' | 'neon' | 'soft';
export function Button({ label, onPress, icon, variant = 'primary', disabled, size = 'lg', testID, style }: {
  label: string; onPress: () => void; icon?: IconName; variant?: BtnVariant; disabled?: boolean;
  size?: 'lg' | 'md' | 'sm'; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const h = size === 'lg' ? 62 : size === 'md' ? 50 : 40;
  const fg = variant === 'neon' ? C.imposterInk : C.text;
  const inner = (
    <View style={[styles.btnInner, { minHeight: h,paddingVertical:10, paddingHorizontal: size === 'sm' ? 14 : 22 }]}>
      {icon ? <Feather name={icon} size={size === 'sm' ? 16 : 20} color={fg} /> : null}
      <Txt v={size === 'lg' ? 'h3' : 'body'} color={fg} style={{ fontFamily: F.display,flexShrink:1,textAlign:'center' }}>{label}</Txt>
    </View>
  );
  return (
    <Animated.View style={[aStyle, { opacity: disabled ? 0.4 : 1 }, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{disabled:!!disabled}}
        disabled={disabled}
        onPressIn={() => { scale.value = withSpring(0.95, { damping: 14, stiffness: 400 }); }}
        onPressOut={() => { scale.value = withSpring(1, { damping: 10, stiffness: 300 }); }}
        onPress={() => { fx.tap(); onPress(); }}
        style={[styles.btn, { borderRadius: h / 2 },
          variant === 'ghost' && { borderWidth: 1.5, borderColor: C.borderStrong, backgroundColor: C.glass },
          variant === 'soft' && { backgroundColor: C.glassStrong },
          variant === 'danger' && { backgroundColor: 'rgba(240,113,137,0.18)', borderWidth: 1.5, borderColor: C.red },
          variant === 'neon' && { backgroundColor: C.neonCyan, borderWidth: 2, borderColor: C.imposterInk },
        ]}
      >
        {variant === 'primary' ? (
          <LinearGradient colors={C.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: h / 2 }}>{inner}</LinearGradient>
        ) : inner}
      </Pressable>
    </Animated.View>
  );
}

export function IconButton({ icon, onPress, label, color = C.text, active, size = 44 }: {
  icon: IconName; onPress: () => void; label: string; color?: string; active?: boolean; size?: number;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => { fx.select(); onPress(); }}
      style={({ pressed }) => [styles.iconBtn, { width: size, height: size, borderRadius: size / 2, transform: [{ scale: pressed ? 0.92 : 1 }] },
        active && { backgroundColor: C.violet, borderColor: C.violet }]}
    >
      <Feather name={icon} size={size * 0.45} color={color} />
    </Pressable>
  );
}

/* ---------- Surfaces ---------- */
export function GlassCard({ children, style, accent, onPress, delay = 0, testID }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; accent?: string; onPress?: () => void; delay?: number; testID?: string;
}) {
  const body = (
    <View style={[styles.glass, style]}>
      {accent ? <View style={[styles.accent, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(17)}>
      {onPress ? (
        <Pressable testID={testID} onPress={() => { fx.tap(); onPress(); }} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>{body}</Pressable>
      ) : body}
    </Animated.View>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
      <Txt v="label" color={C.muted}>{children}</Txt>
      {right}
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: React.ReactNode }) {
  const bob = useSharedValue(0);
  useEffect(() => { bob.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true); }, [bob]);
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * bob.value }, { rotate: `${-6 + bob.value * 6}deg` }] }));
  return (
    <GlassCard style={{ alignItems: 'center', paddingVertical: 30, gap: 10 }}>
      <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
        <View style={[styles.emptyRing, { borderColor: C.pink, transform: [{ rotate: '12deg' }] }]} />
        <View style={[styles.emptyRing, { borderColor: C.violet, transform: [{ rotate: '-8deg' }], width: 70, height: 70 }]} />
        <Animated.View style={s}><Feather name={icon} size={34} color={C.amber} /></Animated.View>
      </View>
      <Txt v="h2" center>{title}</Txt>
      <Txt color={C.muted} center style={{ maxWidth: 300 }}>{body}</Txt>
      {action}
    </GlassCard>
  );
}

/* ---------- Players ---------- */
export function Avatar({ player, size = 48, ring }: { player: Pick<Player, 'emoji' | 'color'>; size?: number; ring?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: player.color + '33', borderWidth: ring ? 3 : 2, borderColor: player.color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.5, lineHeight: size * 0.62 }}>{player.emoji}</Text>
    </View>
  );
}

export function PlayerChip({ player, selected, onPress, onLongPress, dim, size = 'md', right }: {
  player: Player; selected?: boolean; onPress?: () => void; onLongPress?: () => void; dim?: boolean; size?: 'md' | 'lg'; right?: React.ReactNode;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withSequence(withSpring(selected ? 1.06 : 0.97, { damping: 8 }), withSpring(1));
  }, [selected, scale]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const av = size === 'lg' ? 44 : 34;
  return (
    <Animated.View style={[s, { opacity: dim ? 0.35 : 1 }]}>
      <Pressable
        testID={`player-${player.id}`}
        disabled={!onPress && !onLongPress}
        onPress={() => { fx.select(); onPress?.(); }}
        onLongPress={onLongPress}
        style={[styles.chip, selected && { backgroundColor: player.color + '2E', borderColor: player.color }]}
      >
        <Avatar player={player} size={av} />
        <Txt v={size === 'lg' ? 'h3' : 'body'} style={{ fontFamily: F.display }} numberOfLines={1}>{player.name}</Txt>
        {right}
      </Pressable>
    </Animated.View>
  );
}

/* ---------- Controls ---------- */
export function Segment<T extends string | number>({ options, value, onChange, accent = C.violet }: {
  options: { value: T; label: string; disabled?: boolean; icon?: IconName }[]; value: T; onChange: (v: T) => void; accent?: string;
}) {
  return (
    <View style={styles.segment}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityState={{ selected: on, disabled: o.disabled }}
            onPress={() => { if (o.disabled) { fx.warn(); return; } fx.select(); onChange(o.value); }}
            style={[styles.segItem, on && { backgroundColor: accent }, o.disabled && { opacity: 0.4 }]}
          >
            {o.icon ? <Feather name={o.icon} size={14} color={on ? C.ink : C.muted} /> : null}
            <Txt v="small" color={on ? (accent === C.neonCyan ? C.ink : C.text) : C.muted} style={{ fontFamily: F.display }} numberOfLines={1}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, min, max, onChange, format, label }: {
  value: number; min: number; max: number; onChange: (n: number) => void; format?: (n: number) => string; label?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {label ? <Txt style={{ flex: 1 }}>{label}</Txt> : null}
      <IconButton icon="minus" label="-" onPress={() => onChange(Math.max(min, value - 1))} size={40} />
      <Txt v="h2" style={{ minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{format ? format(value) : value}</Txt>
      <IconButton icon="plus" label="+" onPress={() => onChange(Math.min(max, value + 1))} size={40} />
    </View>
  );
}

export function ToggleRow({ label, sub, value, onChange, icon }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void; icon?: IconName }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {icon ? <View style={styles.rowIcon}><Feather name={icon} size={18} color={C.amber} /></View> : null}
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.display }}>{label}</Txt>
        {sub ? <Txt v="small" color={C.muted}>{sub}</Txt> : null}
      </View>
      <Switch value={value} onValueChange={(v) => { fx.select(); onChange(v); }} trackColor={{ true: C.violet, false: C.raised }} thumbColor={C.text} />
    </View>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={C.faint} {...props} style={[styles.input, props.style]} />;
}

/* ---------- Countdown ring ---------- */
export function CountdownRing({ remainingMs, totalMs, size = 220, color = C.amber, children, stroke = 14 }: {
  remainingMs: number; totalMs: number; size?: number; color?: string; children?: React.ReactNode; stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const frac = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const urgent = remainingMs > 0 && remainingMs <= 10000;
  const ringColor = remainingMs <= 0 ? C.red : urgent ? C.pink : color;
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (urgent) pulse.value = withRepeat(withSequence(withTiming(1.06, { duration: 160 }), withTiming(1, { duration: 640 })), -1);
    else pulse.value = withSpring(1);
  }, [urgent, pulse]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, s]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={ringColor} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - frac)} rotation={-90} origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children}
    </Animated.View>
  );
}

/* ---------- Reveal card (press & hold) ---------- */
export function RevealCard({ renderSecret, holdLabel, releaseLabel, onRevealed, front = C.neonMagenta, back = C.neonCyan }: {
  renderSecret: () => React.ReactNode; holdLabel: string; releaseLabel: string; onRevealed?: () => void; front?: string; back?: string;
}) {
  const [holding, setHolding] = useState(false);
  const rot = useSharedValue(0);
  const onRevealedRef = useRef(onRevealed);
  onRevealedRef.current = onRevealed;
  const hide = () => { setHolding(false); rot.value = withSpring(0, { damping: 15, stiffness: 180 }); };
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s !== 'active') hide(); });
    return () => { sub.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const frontS = useAnimatedStyle(() => ({ opacity: rot.value < 90 ? 1 : 0, transform: [{ perspective: 900 }, { rotateY: `${rot.value}deg` }] }));
  const backS = useAnimatedStyle(() => ({ opacity: rot.value >= 90 ? 1 : 0, transform: [{ perspective: 900 }, { rotateY: `${rot.value - 180}deg` }] }));
  return (
    <Pressable
      testID="reveal-card"
      accessibilityLabel={holding ? releaseLabel : holdLabel}
      onPressIn={() => { fx.heavy(); setHolding(true); onRevealedRef.current?.(); rot.value = withSpring(180, { damping: 14, stiffness: 160 }); }}
      onPressOut={hide}
      onTouchCancel={hide}
      onBlur={hide}
      style={{ height: 320 }}
    >
      <Animated.View style={[styles.reveal, { backgroundColor: front }, frontS]}>
        <View style={[styles.chunk, { backgroundColor: back, top: -30, right: -30, transform: [{ rotate: '24deg' }] }]} />
        <View style={[styles.chunk, { backgroundColor: C.imposterInk, bottom: -40, left: -20, width: 120, height: 120, transform: [{ rotate: '-18deg' }] }]} />
        <View style={styles.fingerprint}><Feather name="eye" size={44} color={C.imposterInk} /></View>
        <Txt v="h2" color={C.imposterInk} center>{holdLabel}</Txt>
      </Animated.View>
      <Animated.View style={[styles.reveal, { backgroundColor: C.imposterInk, borderColor: back, borderWidth: 3 }, backS]}>
        {holding ? renderSecret() : null}
        <Txt v="small" color={C.muted} center style={{ position: 'absolute', bottom: 18 }}>{releaseLabel}</Txt>
      </Animated.View>
    </Pressable>
  );
}

/* ---------- Handoff ---------- */
export function HandoffScreen({ player, title, subtitle, children, footer }: {
  player: Player; title: string; subtitle?: string; children?: React.ReactNode; footer?: React.ReactNode;
}) {
  const bounce = useSharedValue(0.6);
  useEffect(() => { bounce.value = 0.6; bounce.value = withSpring(1, { damping: 9, stiffness: 140 }); }, [player.id, bounce]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));
  return (
    <View style={{ gap: 18 }}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Animated.View style={s}><Avatar player={player} size={96} ring /></Animated.View>
        <Txt v="title" center>{title}</Txt>
        {subtitle ? <Txt color={C.muted} center>{subtitle}</Txt> : null}
      </View>
      {children}
      {footer}
    </View>
  );
}

/* ---------- Confetti ---------- */
const CONF_COLORS = [C.violet, C.pink, C.amber, C.neonCyan, C.green, C.neonMagenta];
function Piece({ i }: { i: number }) {
  const y = useSharedValue(-40);
  const r = useSharedValue(0);
  const o = useSharedValue(1);
  const x0 = ((i * 37) % 100);
  const drift = ((i * 53) % 60) - 30;
  useEffect(() => {
    const d = (i % 12) * 70;
    y.value = withDelay(d, withTiming(900, { duration: 2200 + (i % 7) * 180, easing: Easing.out(Easing.quad) }));
    r.value = withDelay(d, withTiming(720 + i * 20, { duration: 2600 }));
    o.value = withDelay(d + 1900, withTiming(0, { duration: 600 }));
  }, [i, y, r, o]);
  const s = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }, { translateX: drift * (y.value / 900) * 3 }, { rotate: `${r.value}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', top: 0, left: `${x0}%`, width: i % 3 ? 10 : 7, height: i % 3 ? 16 : 7, borderRadius: i % 3 ? 3 : 4, backgroundColor: CONF_COLORS[i % CONF_COLORS.length] }, s]} />;
}
export function Confetti({ count = 24 }: { count?: number }) {
  const reducedMotion=useReducedMotion();
  if(reducedMotion)return null;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{Array.from({ length: count }, (_, i) => <Piece key={i} i={i} />)}</View>;
}

/* ---------- Confirm dialog ---------- */
export function ConfirmDialog({ visible, title, body, confirmLabel, onConfirm, onCancel, danger }: {
  visible: boolean; title: string; body: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void; danger?: boolean;
}) {
  const { t } = useParty();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.scrim}>
        <Animated.View entering={FadeIn} style={[styles.glass, { backgroundColor: C.surface, gap: 14, width: '100%', maxWidth: 420 }]}>
          <Txt v="h2">{title}</Txt>
          <Txt color={C.muted}>{body}</Txt>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <Button style={{ flex: 1 }} size="md" variant="ghost" label={t.common.cancel} onPress={onCancel} />
            <Button style={{ flex: 1 }} size="md" variant={danger ? 'danger' : 'primary'} label={confirmLabel} onPress={onConfirm} testID="confirm-yes" />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/* ---------- Errors / toast ---------- */
export function ErrorBanner() {
  const { error, clearError, retrySave, t } = useParty();
  const insets = useSafeAreaInsets();
  if (!error) return null;
  return (
    <Animated.View entering={FadeInDown.springify()} style={[styles.banner, { top: (Platform.OS === 'web' ? 67 : insets.top) + 6 }]}>
      <Feather name="alert-triangle" size={20} color={C.amber} />
      <Txt v="small" style={{ flex: 1 }}>{error}</Txt>
      <Pressable onPress={() => { retrySave(); }} hitSlop={8}><Txt v="small" color={C.amber} style={{ fontFamily: F.display }}>{t.common.retry}</Txt></Pressable>
      <Pressable onPress={clearError} hitSlop={8}><Feather name="x" size={18} color={C.muted} /></Pressable>
    </Animated.View>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (m: string) => { setMsg(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(null), 2400); };
  const node = msg ? (
    <Animated.View entering={FadeInDown.springify()} pointerEvents="none" style={[styles.banner, { top: undefined, bottom: 120, backgroundColor: C.raised }]}>
      <Feather name="info" size={18} color={C.cyan} />
      <Txt v="small" style={{ flex: 1 }}>{msg}</Txt>
    </Animated.View>
  ) : null;
  return { show, node };
}

/* ---------- Table split: readable from both sides ---------- */
export function TableSplit({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, transform: [{ rotate: '180deg' }], alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      <View style={{ height: 2, backgroundColor: C.border, marginHorizontal: 30 }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute', width: 420, height: 420, borderRadius: 210 },
  btn: { overflow: 'hidden' },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  iconBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.glass, borderWidth: 1, borderColor: C.border },
  glass: { backgroundColor: C.glass, borderRadius: R.card, borderWidth: 1, borderColor: C.border, padding: 18, overflow: 'hidden' },
  accent: { position: 'absolute', left: 0, top: 18, bottom: 18, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  emptyRing: { position: 'absolute', width: 86, height: 86, borderRadius: 26, borderWidth: 2, opacity: 0.6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: 16, paddingVertical: 6, borderRadius: R.pill, backgroundColor: C.glass, borderWidth: 1.5, borderColor: C.border },
  segment: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: R.pill, padding: 4, gap: 4, borderWidth: 1, borderColor: C.border },
  segItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 6, borderRadius: R.pill },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(245,158,11,0.12)', alignItems: 'center', justifyContent: 'center' },
  input: { fontFamily: F.body, fontSize: 18, color: C.text, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 16, borderWidth: 1, borderColor: C.border, paddingHorizontal: 16, paddingVertical: 13 },
  reveal: { ...StyleSheet.absoluteFill, borderRadius: 32, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, overflow: 'hidden', backfaceVisibility: 'hidden' },
  chunk: { position: 'absolute', width: 150, height: 150, borderRadius: 30 },
  fingerprint: { width: 92, height: 92, borderRadius: 28, borderWidth: 4, borderColor: C.imposterInk, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  scrim: { flex: 1, backgroundColor: 'rgba(5,5,12,0.78)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  banner: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: '#2A1A22', borderWidth: 1, borderColor: C.amber },
});
