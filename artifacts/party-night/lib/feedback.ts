import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

let muted = false;
export function setMuted(m: boolean) { muted = m; }
let haptics = true;
export function setHaptics(enabled:boolean){haptics=enabled;}
/** Expo Go supported; still pause music/pads on background and honour in-app mute. */
export function configureGameAudio(){
  return setAudioModeAsync({playsInSilentMode:true,shouldPlayInBackground:false,interruptionMode:'doNotMix'});
}

const sources = {
  tap: require('@/assets/sounds/tap.wav'),
  timer: require('@/assets/sounds/timer.wav'),
};
const cache: Partial<Record<keyof typeof sources, AudioPlayer>> = {};

function play(k: keyof typeof sources) {
  if (muted) return;
  try {
    const p = cache[k] ?? (cache[k] = createAudioPlayer(sources[k]));
    p.seekTo(0);
    p.play();
  } catch { /* audio is a nicety; never break the UI */ }
}
function safe(fn: () => Promise<unknown>) {
  if (Platform.OS === 'web'||!haptics) return;
  fn().catch(() => {});
}

export const fx = {
  tap() { safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)); play('tap'); },
  select() { safe(() => Haptics.selectionAsync()); },
  heavy() { safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)); },
  success() { safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)); play('tap'); },
  warn() { safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)); },
  alarm() { safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)); play('timer'); },
};
