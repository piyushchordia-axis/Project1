import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { C } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { useTools } from '@/lib/tools';
import { xc } from '@/lib/extrasCopy';
import { GlassCard, Screen, Txt, type IconName } from '@/components/ui';

export const TOOL_LIST: { id: string; icon: IconName; color: string }[] = [
  { id: 'timers', icon: 'clock', color: C.amber },
  { id: 'stopwatch', icon: 'watch', color: C.cyan },
  { id: 'turns', icon: 'repeat', color: C.pink },
  { id: 'finger', icon: 'target', color: C.green },
  { id: 'teams', icon: 'users', color: C.violet },
  { id: 'dice', icon: 'box', color: C.amber },
  { id: 'coin', icon: 'disc', color: '#D4AF37' },
  { id: 'wheel', icon: 'aperture', color: C.pink },
  { id: 'score', icon: 'bar-chart-2', color: C.cyan },
  { id: 'buzzer', icon: 'bell', color: C.faint },
];

export default function Toolkit() {
  const { t, settings } = useParty();
  const x = xc(settings.appLang);
  const tools = useTools();
  const running = tools.timers.filter(x => x.endAt != null).length + (tools.stopwatch.startAt ? 1 : 0);
  return (
    <Screen tabbed>
      <View>
        <Txt v="title">{t.toolkit.title}</Txt>
        <Txt color={C.muted}>{t.toolkit.sub}</Txt>
      </View>
      <GlassCard accent={C.amber} testID="tool-party-extras" onPress={() => router.push('/party' as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={[styles.icon, { backgroundColor: C.amber + '24' }]}><Feather name="star" size={22} color={C.amber} /></View>
        <View style={{ flex: 1 }}><Txt v="h3">{x('extras')}</Txt><Txt v="small" color={C.muted}>{x('extrasSub')}</Txt></View>
        <Feather name="chevron-right" size={20} color={C.muted} />
      </GlassCard>
      <View style={styles.grid}>
        {TOOL_LIST.map((tool, i) => {
          const [name, sub] = t.toolkit.tools[tool.id] ?? [tool.id, ''];
          const locked = tool.id === 'buzzer';
          const wide = tool.id === 'timers' || locked;
          return (
            <View key={tool.id} style={wide ? { width: '100%' } : styles.cell}>
              <GlassCard delay={i * 35} onPress={() => router.push({ pathname: '/tool/[id]', params: { id: tool.id } })} testID={`tool-${tool.id}`}
                style={[{ gap: 8, minHeight: wide ? 0 : 132 }, wide && { flexDirection: 'row', alignItems: 'center', gap: 14 }, locked && { opacity: 0.7, borderStyle: 'dashed' }]}>
                <View style={[styles.icon, { backgroundColor: tool.color + '24' }]}><Feather name={tool.icon} size={22} color={tool.color} /></View>
                <View style={{ flex: wide ? 1 : undefined }}>
                  <Txt v="h3">{name}</Txt>
                  <Txt v="small" color={locked ? C.amber : C.muted}>{locked ? t.toolkit.locked : sub}</Txt>
                </View>
                {tool.id === 'timers' && running > 0 ? (
                  <View style={styles.badge}><Txt v="small" color={C.ink} style={{ fontFamily: 'Baloo2_700Bold' }}>{t.toolkit.running(running)}</Txt></View>
                ) : null}
                {locked ? <Feather name="lock" size={18} color={C.muted} /> : null}
              </GlassCard>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '47.5%', flexGrow: 1 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badge: { backgroundColor: C.amber, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
});
