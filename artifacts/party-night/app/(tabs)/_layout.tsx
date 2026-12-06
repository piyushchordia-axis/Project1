import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { C, F } from '@/constants/theme';
import { useParty } from '@/lib/store';

type TabDef = { name: string; key: 'hub' | 'games' | 'toolkit' | 'tonight' | 'settings'; sf: string; sfOn: string; icon: React.ComponentProps<typeof Feather>['name'] };
const TABS: TabDef[] = [
  { name: 'index', key: 'hub', sf: 'house', sfOn: 'house.fill', icon: 'home' },
  { name: 'games', key: 'games', sf: 'gamecontroller', sfOn: 'gamecontroller.fill', icon: 'grid' },
  { name: 'toolkit', key: 'toolkit', sf: 'timer', sfOn: 'timer', icon: 'clock' },
  { name: 'leaderboard', key: 'tonight', sf: 'trophy', sfOn: 'trophy.fill', icon: 'award' },
  { name: 'settings', key: 'settings', sf: 'gearshape', sfOn: 'gearshape.fill', icon: 'sliders' },
];

// iOS 26: NativeTabs with system liquid glass (system appearance, not brand tokens).
function NativeTabLayout() {
  const { t } = useParty();
  return (
    <NativeTabs tintColor="#EC4899">
      {TABS.map(tab => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={{ default: tab.sf, selected: tab.sfOn } as never} />
          <NativeTabs.Trigger.Label>{t.tabs[tab.key]}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const { t } = useParty();
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle:{backgroundColor:C.bg},
        tabBarActiveTintColor: C.amber,
        tabBarInactiveTintColor: C.faint,
        tabBarLabelStyle: { fontFamily: F.display, fontSize: 12 },
        tabBarStyle: {
          position: 'absolute', backgroundColor: isIOS ? 'transparent' : 'rgba(11,11,20,0.96)',
          borderTopWidth: 1, borderTopColor: C.border, elevation: 0, ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
            : <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(11,11,20,0.96)' }]} />,
      }}
    >
      {TABS.map(tab => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t.tabs[tab.key],
            tabBarIcon: ({ color, focused }) => (
              <View style={{ alignItems: 'center' }}>
                <Feather name={tab.icon} size={22} color={color as string} />
                {focused ? <View style={{ position: 'absolute', bottom: -7, width: 4, height: 4, borderRadius: 2, backgroundColor: C.pink }} /> : null}
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) return <NativeTabLayout />;
  return <ClassicTabLayout />;
}
