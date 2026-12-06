import React, { useEffect,useRef } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2';
import { Mukta_400Regular } from '@expo-google-fonts/mukta';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { PartyProvider, useParty } from '@/lib/store';
import { ToolsProvider } from '@/lib/tools';
import { LibraryProvider } from '@/lib/library';
import { LineupDirector } from '@/lib/lineupFlow';
import { C } from '@/constants/theme';
import {AuthProvider} from '@/lib/auth';
import {setBaseUrl} from '@workspace/api-client-react';
import {RemoteContentProvider} from '@/lib/remote';
import {PremiumProvider} from '@/lib/purchases';
import {NativeProfileProvider}from'@/lib/profile';
import {useLibrary}from'@/lib/library';
import {useTools}from'@/lib/tools';
import {useAuth}from'@/lib/auth';
import { useScriptFonts } from '@/lib/fonts';
import type { AppLang } from '@party-night/content';

if(process.env.EXPO_PUBLIC_DOMAIN)setBaseUrl(`https://${process.env.EXPO_PUBLIC_DOMAIN}`);

SplashScreen.preventAutoHideAsync();
// Web: the page itself is white by default; paint the night background under everything (overscroll, async route gaps).
if (Platform.OS === 'web' && typeof document !== 'undefined') { document.documentElement.style.backgroundColor = C.bg; document.body.style.backgroundColor = C.bg; }

const queryClient = new QueryClient();
// Navigator containers (and async-route placeholders on web) use the theme background; the default is light grey (#F2F2F2).
const NAV_THEME = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.bg } };

function ScriptFontSync() {
  const { settings } = useParty();
  useScriptFonts(settings.appLang as AppLang);
  return null;
}

function RootLayoutNav() {
  const party=useParty(),library=useLibrary(),tools=useTools(),auth=useAuth();
  const ready=useRef(false);
  if(party.loaded&&library.loaded&&tools.loaded&&auth.loaded)ready.current=true;
  if(!ready.current)return <View style={{flex:1,backgroundColor:C.bg,justifyContent:'center'}}><ActivityIndicator color={C.pink}/></View>;
  return (
    <ThemeProvider value={NAV_THEME}>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'fade_from_bottom' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="imposter/howto" />
      <Stack.Screen name="imposter/setup" />
      <Stack.Screen name="imposter/play" options={{ gestureEnabled: false }} />
      <Stack.Screen name="game/[id]/play" options={{gestureEnabled:false}} />
      <Stack.Screen name="advanced/[id]/play" options={{gestureEnabled:false}} />
      <Stack.Screen name="m7/[id]" options={{gestureEnabled:false}} />
      <Stack.Screen name="tool/[id]" />
      <Stack.Screen name="room" options={{gestureEnabled:false}} />
      <Stack.Screen name="recap" />
      <Stack.Screen name="account" />
      <Stack.Screen name="premium" />
      <Stack.Screen name="privacy" />
    </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Baloo2_700Bold, Mukta_400Regular });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return (
    <View style={{ flex: 1, minHeight: '100%', backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <ActivityIndicator color={C.pink} size="large" />
      <Text style={{ color: C.text, fontSize: 22 }}>Party Night</Text>
    </View>
  );

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
            <KeyboardProvider>
              <PartyProvider>
                <AuthProvider>
                <PremiumProvider>
                <RemoteContentProvider>
                <ToolsProvider>
                <LibraryProvider>
                <NativeProfileProvider>
                  <StatusBar style="light" />
                  <ScriptFontSync />
                  <RootLayoutNav />
                  <LineupDirector />
                </NativeProfileProvider>
                </LibraryProvider>
                </ToolsProvider>
                </RemoteContentProvider>
                </PremiumProvider>
                </AuthProvider>
              </PartyProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
