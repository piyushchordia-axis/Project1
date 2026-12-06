import React, { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { useNavigation } from 'expo-router';
import { usePreventRemove } from '@react-navigation/native';
import { useParty } from './store';
import { txFor } from './tx';
import{advanceBracket,type PartyState}from'@party-night/engine';
import type{Knockout}from'./cricket-knockout';

export function sessionUnfinished(state:PartyState|null):boolean{
  if(!state)return false;
  if(state.phase!=='results')return true;
  const ko=(state.config as {knockout?:Knockout}).knockout;
  return !!ko&&(!state.winner||!advanceBracket(ko.bracket,ko.index,state.winner).champion);
}

/** Drafts persist through the same hydration gate and ordered writes as engine state. */
export function useGameDraft<T>(key:string,initial:T|(()=>T)):[T,Dispatch<SetStateAction<T>>]{
  const party=useParty();
  const fallback=useRef<{value:T}|null>(null);
  if(!fallback.current)fallback.current={value:typeof initial==='function'?(initial as ()=>T)():initial};
  const value=(party.drafts[key]??fallback.current.value) as T;
  return[value,update=>party.updateDraft(key,(prior:unknown)=>{
    const current=(prior??fallback.current!.value) as T;
    return typeof update==='function'?(update as (v:T)=>T)(current):update;
  })];
}
/** Backgrounding drops every local peek/reveal flag; persisted input drafts remain. */
export function useSessionEpoch(){
  const[epoch,setEpoch]=useState(0);
  useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active')setEpoch(e=>e+1);});return()=>sub.remove();},[]);
  return epoch;
}
/** Covers header/back/hardware/gesture/programmatic navigation without discarding autosaves. */
export function useGameExitConfirmation(active:boolean){
  const navigation=useNavigation();
  const{settings,activeGame}=useParty(),tr=txFor(settings.appLang);
  active=active||sessionUnfinished(activeGame);
  const title=tr('Leave this game?','इस खेल से बाहर जाएँ?','Is game se baahar jaayein?');
  const body=tr('Your progress is saved. Resume from the hub; timers keep running.','आपकी प्रगति सहेजी गई है। होम से जारी रखें; टाइमर चलते रहेंगे।','Progress save hai. Hub se resume karo; timers chalte rahenge.');
  const confirmExit=(proceed:()=>void)=>{
    if(!active){proceed();return;}
    if(Platform.OS==='web'){
      if(typeof window!=='undefined'&&window.confirm(`${title}\n${body}`))proceed();
    }else Alert.alert(title,body,[
      {text:tr('Stay','यहीं रहें','Yahin raho'),style:'cancel'},
      {text:tr('Leave','बाहर जाएँ','Baahar jaao'),onPress:proceed},
    ]);
  };
  usePreventRemove(active,({data})=>confirmExit(()=>navigation.dispatch(data.action)));
  useEffect(()=>{
    if(!active||Platform.OS!=='web')return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
  },[active]);
  return confirmExit;
}
export function SessionBoundary({children}:{children:React.ReactNode}){
  const epoch=useSessionEpoch();
  return <React.Fragment key={epoch}>{children}</React.Fragment>;
}
