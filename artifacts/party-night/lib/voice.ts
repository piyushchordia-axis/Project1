import * as Speech from 'expo-speech';
import { LANG_BCP47, type AppLang } from '@party-night/content';
/** Native TTS can be replaced with licensed voices without changing any game. */
export interface VoiceProvider {say(text:string,lang:AppLang):void;stop():void}
export const voice:VoiceProvider={
  say(text,lang){Speech.stop();Speech.speak(text,{language:LANG_BCP47[lang]??'en-IN',rate:0.85});},
  stop(){Speech.stop();},
};
