import React,{createContext,useContext,useEffect,useMemo,useRef,useState}from'react';
import AsyncStorage from'@react-native-async-storage/async-storage';
import {getGuestProfile,syncOwnProfile,type GuestProfile}from'@workspace/api-client-react';
import{useAuth}from'./auth';
import{useParty}from'./store';
import{useLibrary}from'./library';
interface OwnProfile{personId:string|null;profile:GuestProfile|null;busy:boolean;error:string|null;choosePerson:(id:string)=>Promise<void>;retry:()=>void}
const Context=createContext<OwnProfile|null>(null);
/** Linking is an explicit choice of a canonical participant, never a display-name match. */
export function NativeProfileProvider({children}:{children:React.ReactNode}){
  const auth=useAuth(),party=useParty(),lib=useLibrary();
  const[personId,setPersonId]=useState<string|null>(null),[profile,setProfile]=useState<GuestProfile|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[ready,setReady]=useState(false),[retry,setRetry]=useState(0);
  const queue=useRef<Promise<unknown>>(Promise.resolve()),authRef=useRef(auth);authRef.current=auth;
  const uid=auth.user?.uid,key=uid?`pn.profile-person.${uid}`:null;
  useEffect(()=>{
    let live=true;setReady(false);setPersonId(null);setProfile(null);setError(null);
    if(!key){setReady(true);return;}
    AsyncStorage.getItem(key).then(id=>{if(live)setPersonId(id);}).catch(()=>{if(live)setError(party.t.errors.loadFailed);}).finally(()=>{if(live)setReady(true);});
    return()=>{live=false;};
  },[key]);
  const person=party.players.find(p=>p.id===personId);
  const rounds=useMemo(()=>party.rounds.flatMap(r=>{
    const p=r.outcome?.placements.find(p=>p.playerId===personId);
    return p?[{roundId:r.roundId,nightId:r.nightId,gameId:r.game,personId:personId!,points:p.points,win:p.win}]:[];
  }),[party.rounds,personId]);
  const signature=JSON.stringify([person?.name,person?.emoji,rounds]);
  useEffect(()=>{
    if(!uid||!ready||!party.loaded||!lib.loaded||lib.occasion?.occasion==='kids')return;
    let live=true;
    queue.current=queue.current.catch(()=>undefined).then(async()=>{
      if(!live||authRef.current.user?.uid!==uid)return;
      setBusy(true);setError(null);
      try{
        const opts={headers:{Authorization:`Bearer ${await authRef.current.token()}`}};
        let next:GuestProfile|null=null;
        if(person){
          for(let offset=0;offset<Math.max(1,rounds.length);offset+=200){
            if(!live||authRef.current.user?.uid!==uid)return;
            next=await syncOwnProfile({personId:person.id,name:person.name,emoji:person.emoji,rounds:rounds.slice(offset,offset+200)},opts);
          }
        }else next=await getGuestProfile(opts);
        if(live)setProfile(next);
      }catch(e){if(live)setError(e instanceof Error?e.message:party.t.errors.saveFailed);}
      finally{if(live)setBusy(false);}
    });
    return()=>{live=false;};
  },[uid,ready,party.loaded,lib.loaded,lib.occasion?.occasion,signature,retry]);
  return <Context.Provider value={{personId,profile,busy,error,retry:()=>setRetry(n=>n+1),choosePerson:async id=>{
    try{
      if(!key||!party.players.some(p=>p.id===id))throw Error('Choose a party participant');
      await AsyncStorage.setItem(key,id);setPersonId(id);setError(null);
    }catch(e){setError(e instanceof Error?e.message:party.t.errors.saveFailed);}
  }}}>{children}</Context.Provider>;
}
export function useNativeProfile(){const c=useContext(Context);if(!c)throw Error('NativeProfileProvider is missing');return c;}
