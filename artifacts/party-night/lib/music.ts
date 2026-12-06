import {useCallback,useEffect,useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {useAudioPlayer} from 'expo-audio';
import {useParty} from './store';
/** Original synthesized placeholder loop. No commercial recording is bundled. */
export function usePartyMusic(playing:boolean){
  const {settings}=useParty();
  const player=useAudioPlayer(require('../assets/sounds/party-loop.wav'));
  const [focused,setFocused]=useState(true),[appState,setAppState]=useState(AppState.currentState);
  useFocusEffect(useCallback(()=>{setFocused(true);return()=>setFocused(false);},[]));
  useEffect(()=>{const sub=AppState.addEventListener('change',setAppState);return()=>sub.remove();},[]);
  useEffect(()=>{
    player.loop=true;
    if(playing&&focused&&appState==='active'&&!settings.muted)player.play();else player.pause();
    return ()=>{player.pause();};
  },[playing,focused,appState,settings.muted,player]);
}
