import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { C } from '@/constants/theme';
import { DRAW_LIMITS, countPoints, round3, strokePath } from '@/lib/m7Copy';

export type Pt = [number, number];
export type Strokes = Pt[][];

/** Read-only square canvas for committed strokes. */
export function StrokeView({ strokes, size, color = C.ink, highlightLast }: { strokes: Strokes; size?: number; color?: string; highlightLast?: boolean }) {
  const [w, setW] = useState(size ?? 0);
  return (
    <View style={[styles.paper, size ? { width: size, height: size } : { width: '100%', aspectRatio: 1 }]} onLayout={size ? undefined : e => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={w}>
          {strokes.map((st, i) => (
            <Path key={i} d={strokePath(st, w, w)} stroke={highlightLast && i === strokes.length - 1 ? C.pink : color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
        </Svg>
      )}
    </View>
  );
}

/**
 * Finger drawing pad (PanResponder). Committed `base` strokes render underneath;
 * the `draft` is what this player is adding. Coordinates are normalised 0..1, rounded to 3 decimals.
 */
export function StrokePad({ base = [], draft, onDraft, maxStrokes, ink = C.violet, disabled, testID }: {
  base?: Strokes; draft: Strokes; onDraft: (s: Strokes) => void; maxStrokes: number; ink?: string; disabled?: boolean; testID?: string;
}) {
  const [w, setW] = useState(0);
  const wRef = useRef(0);
  const draftRef = useRef(draft); draftRef.current = draft;
  const cb = useRef(onDraft); cb.current = onDraft;
  const live = useRef<Pt[] | null>(null);
  const [, force] = useState(0);
  const allow = useRef({ maxStrokes, disabled }); allow.current = { maxStrokes, disabled };

  const pr = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !allow.current.disabled && draftRef.current.length < allow.current.maxStrokes && countPoints(draftRef.current) < DRAW_LIMITS.points,
    onMoveShouldSetPanResponder: () => !!live.current,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: e => {
      const s = wRef.current; if (!s) return;
      live.current = [[round3(e.nativeEvent.locationX / s), round3(e.nativeEvent.locationY / s)]]; force(n => n + 1);
    },
    onPanResponderMove: e => {
      const s = wRef.current, cur = live.current; if (!s || !cur) return;
      const budget = DRAW_LIMITS.points - countPoints(draftRef.current);
      if (cur.length >= Math.min(DRAW_LIMITS.perStroke, budget)) return;
      const p: Pt = [round3(e.nativeEvent.locationX / s), round3(e.nativeEvent.locationY / s)];
      const last = cur[cur.length - 1]!;
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.008) return;
      cur.push(p); force(n => n + 1);
    },
    onPanResponderRelease: () => { const cur = live.current; live.current = null; if (cur) cb.current([...draftRef.current, cur]); force(n => n + 1); },
    onPanResponderTerminate: () => { const cur = live.current; live.current = null; if (cur) cb.current([...draftRef.current, cur]); force(n => n + 1); },
  }), []);

  const onLayout = (e: LayoutChangeEvent) => { const s = e.nativeEvent.layout.width; wRef.current = s; setW(s); };
  return (
    <View testID={testID} style={[styles.paper, { width: '100%', aspectRatio: 1, opacity: disabled ? 0.6 : 1 }]} onLayout={onLayout} {...pr.panHandlers}>
      {w > 0 && (
        <Svg width={w} height={w} pointerEvents="none">
          {base.map((st, i) => <Path key={`b${i}`} d={strokePath(st, w, w)} stroke={C.ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
          {draft.map((st, i) => <Path key={`d${i}`} d={strokePath(st, w, w)} stroke={ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
          {live.current && <Path d={strokePath(live.current, w, w)} stroke={ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: '#F4EFE3', borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: 'rgba(255,255,255,0.18)' },
});
