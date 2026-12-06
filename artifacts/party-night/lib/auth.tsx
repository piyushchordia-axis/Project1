import React,{createContext,useContext,useEffect,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type {PhoneLogin} from '@workspace/api-client-react';
export interface AuthUser{uid:string;provider:'development'|'firebase';sessionToken?:string;expiresAt?:number}
export interface AuthProviderAdapter{
  signIn():Promise<AuthUser>;
  token(user:AuthUser):Promise<string>;
  signOut():Promise<void>;
}
/** Expo Go development identity. It is not a phone OTP or social sign-in. */
export class DevAuth implements AuthProviderAdapter{
  async signIn(){
    if(!__DEV__)throw new Error('Development sign-in is disabled in production');
    let uid=await AsyncStorage.getItem('pn.devIdentity.v1');
    if(!uid){uid=Crypto.randomUUID();await AsyncStorage.setItem('pn.devIdentity.v1',uid);}
    return {uid,provider:'development' as const};
  }
  async token(user:AuthUser){if(!__DEV__||user.provider!=='development')throw new Error('Development sign-in is disabled');return `dev.${user.uid}`;}
  async signOut(){}
}
/** Same verified guest identity, re-entered through the one-use hosted-web exchange. */
export class PhoneSessionAuth implements AuthProviderAdapter{
  async signIn():Promise<AuthUser>{throw Error('Use Phone sign-in to verify your number');}
  async token(user:AuthUser){
    if(!user.sessionToken||!/^phone\.[a-f0-9]{64}$/.test(user.sessionToken)||(user.expiresAt??0)<=Date.now())throw Error('Phone sign-in expired. Verify again.');
    if(user.provider==='development'&&!__DEV__)throw Error('Development phone sign-in is disabled');
    return user.sessionToken;
  }
  async signOut(){}
}
export interface AuthContext{
  user:AuthUser|null;loaded:boolean;error:string|null;signIn():Promise<void>;acceptPhoneSession(login:PhoneLogin):Promise<void>;signOut():Promise<void>;forgetIdentity():Promise<void>;token():Promise<string>;
}
const Context=createContext<AuthContext|null>(null),adapter:AuthProviderAdapter=new DevAuth();
export function AuthProvider({children}:{children:React.ReactNode}){
  const [user,setUser]=useState<AuthUser|null>(null),[loaded,setLoaded]=useState(false),[error,setError]=useState<string|null>(null);
  useEffect(()=>{AsyncStorage.getItem('pn.devAuth.v1').then(raw=>{
    if(!raw)return;const parsed=JSON.parse(raw);
    if(typeof parsed.uid!=='string'||!['development','firebase'].includes(parsed.provider))throw new Error('Sign in again');
    if(parsed.sessionToken){if(!/^phone\.[a-f0-9]{64}$/.test(parsed.sessionToken)||parsed.expiresAt<=Date.now()||(parsed.provider==='development'&&!__DEV__))throw Error('Sign in again');}
    else if(!__DEV__||parsed.provider!=='development')throw Error('Sign in again');
    setUser(parsed);if(!parsed.sessionToken)AsyncStorage.setItem('pn.devIdentity.v1',parsed.uid).catch(()=>setError('Development restore storage is unavailable.'));
  }).catch(()=>setError('Saved development sign-in could not be restored.')).finally(()=>setLoaded(true));},[]);
  return <Context.Provider value={{user,loaded,error,signIn:async()=>{
    const next=await adapter.signIn();await AsyncStorage.setItem('pn.devAuth.v1',JSON.stringify(next));setUser(next);setError(null);
  },acceptPhoneSession:async(login)=>{
    const next:AuthUser={uid:login.uid,provider:login.provider,sessionToken:login.token,expiresAt:login.expiresAt};
    await new PhoneSessionAuth().token(next);
    await AsyncStorage.setItem('pn.devAuth.v1',JSON.stringify(next));setUser(next);setError(null);
  },signOut:async()=>{await adapter.signOut();await AsyncStorage.removeItem('pn.devAuth.v1');setUser(null);},forgetIdentity:async()=>{
    await AsyncStorage.multiRemove(['pn.devAuth.v1','pn.devIdentity.v1',...(user?[`pn.premium.v1.${user.uid}`,`pn.profile-person.${user.uid}`]:[])]);setUser(null);
  },token:async()=>{if(!user)throw new Error('Sign in to continue');return user.sessionToken?new PhoneSessionAuth().token(user):adapter.token(user);}}}>{children}</Context.Provider>;
}
export function useAuth(){const ctx=useContext(Context);if(!ctx)throw new Error('AuthProvider is missing');return ctx;}
