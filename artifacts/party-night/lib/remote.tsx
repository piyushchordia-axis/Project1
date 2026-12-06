import React,{createContext,useContext,useEffect,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getPartyManifest,getRemotePack,type ContentManifest} from '@workspace/api-client-react';
import {RemotePackCache,RemoteImposterCache,selectPack,type Pack,type GamePack} from '@party-night/content';
import type {ContentLang as Lang} from '@party-night/content';
import type {Level} from './store';
import {useAuth} from './auth';
import {usePremium} from './purchases';
interface RemoteContent{
  manifest:ContentManifest|null;source:'network'|'cache'|'bundled';notice:string|null;
  enabled(id:string):boolean;loadPack(id:string,lang:Lang,level:Level):Promise<GamePack>;
  loadImposterPack(lang:Lang,level:Level):Promise<Pack>;
}
const Context=createContext<RemoteContent|null>(null);
function validManifest(value:unknown):value is ContentManifest{
  const m=value as ContentManifest;
  return !!m&&Number.isInteger(m.version)&&m.version>0&&Array.isArray(m.packs)&&!!m.features&&typeof m.features==='object'&&m.packs.every(p=>typeof p.id==='string'&&typeof p.gameId==='string'&&['en','hi','hinglish'].includes(p.lang)&&['free','premium'].includes(p.tier)&&Number.isInteger(p.version));
}
export function RemoteContentProvider({children}:{children:React.ReactNode}){
  const auth=useAuth();
  const {premium}=usePremium();
  const [manifest,setManifest]=useState<ContentManifest|null>(null),[source,setSource]=useState<RemoteContent['source']>('bundled'),[notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{let cancelled=false;(async()=>{
    try{
      const m=await getPartyManifest();if(!validManifest(m))throw new Error('Invalid manifest');
      await AsyncStorage.setItem('pn.manifest.v1',JSON.stringify(m));
      if(!cancelled){setManifest(m);setSource('network');}
    }catch{
      try{const raw=await AsyncStorage.getItem('pn.manifest.v1'),m=raw?JSON.parse(raw):null;if(!cancelled&&validManifest(m)){setManifest(m);setSource('cache');}}catch{/* Built-in flags remain available. */}
      if(!cancelled)setNotice('Remote settings unavailable. Offline games and bundled packs are still available.');
    }
  })();return()=>{cancelled=true;};},[]);
  return <Context.Provider value={{manifest,source,notice,enabled:(id)=>{
    const flags=manifest?.features.gameFlags;return !flags||typeof flags!=='object'||(flags as Record<string,unknown>)[id]!==false;
  },loadPack:async(id,lang,level)=>{
    const remote=manifest?.packs.filter(p=>p.gameId===id&&p.lang===lang&&(p.level??'family')===level&&(p.tier==='free'||premium)).sort((a,b)=>b.version-a.version||Number(b.tier==='premium')-Number(a.tier==='premium'))[0];
    const cache=new RemotePackCache({get:key=>AsyncStorage.getItem(key),set:(key,value)=>AsyncStorage.setItem(key,value)},async packId=>{
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3000);
      try{return await getRemotePack(packId,{signal:controller.signal,...(auth.user?{headers:{Authorization:`Bearer ${await auth.token()}`}}:{})});}finally{clearTimeout(timeout);}
    });
    // Cached access is account-scoped; remote downloads are also server-gated.
    const result=await cache.load(id,lang,level,remote?.id,premium);
    if(result.warning)setNotice(result.warning);return result.pack;
  },loadImposterPack:async(lang,level)=>{
    const bundled=selectPack(lang,level);if(!bundled)throw new Error('Starter pack is missing');
    const remote=manifest?.packs.filter(p=>p.gameId==='imposter'&&p.lang===lang&&(p.level??'family')===level&&(p.tier==='free'||premium)).sort((a,b)=>b.version-a.version||Number(b.tier==='premium')-Number(a.tier==='premium'))[0];
    const cache=new RemoteImposterCache({get:key=>AsyncStorage.getItem(key),set:(key,value)=>AsyncStorage.setItem(key,value)},async id=>{
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3000);
      try{return await getRemotePack(id,{signal:controller.signal,...(auth.user?{headers:{Authorization:`Bearer ${await auth.token()}`}}:{})});}finally{clearTimeout(timeout);}
    });
    const result=await cache.load(bundled,remote?.id,premium);if(result.warning)setNotice(result.warning);return result.pack;
  }}}>{children}</Context.Provider>;
}
export function useRemoteContent(){const ctx=useContext(Context);if(!ctx)throw new Error('RemoteContentProvider missing');return ctx;}
