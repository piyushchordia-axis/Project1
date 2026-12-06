import { useEffect } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Platform } from 'react-native';

export function useStayAwake(active = true) {
  useEffect(() => {
    if (!active) return;
    const tag = `pn-${Math.random().toString(36).slice(2)}`;
    activateKeepAwakeAsync(tag).catch(() => {});
    return () => { try { deactivateKeepAwake(tag); } catch { /* noop */ } };
  }, [active]);
}

export async function setLandscape(on: boolean) {
  if (Platform.OS === 'web') return false;
  try {
    await ScreenOrientation.lockAsync(on ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP);
    return true;
  } catch { return false; }
}
