import { useSyncExternalStore } from 'react';
import {
  getPhoneAuthConfig, sendPhoneOtp, verifyPhoneOtp,
  type PhoneAuthConfig, type PhoneLogin, type PhoneOtpInput, type PhoneVerifyInput,
} from '@workspace/api-client-react';

const KEY = 'pn-private-profile-session-v1';
const listeners = new Set<() => void>();
let cached: PhoneLogin | null | undefined;
function read() {
  if(cached!==undefined)return cached;
  try {
    const raw=JSON.parse(localStorage.getItem(KEY)??'null') as PhoneLogin|null;
    cached=raw&&/^phone\.[a-f0-9]{64}$/.test(raw.token)&&raw.expiresAt>Date.now()?raw:null;
  }catch{cached=null;}
  return cached;
}
export function saveProfileSession(session:PhoneLogin|null){
  cached=session;
  if(session)localStorage.setItem(KEY,JSON.stringify(session));else localStorage.removeItem(KEY);
  listeners.forEach(fn=>fn());
}
export function useProfileSession(){
  return useSyncExternalStore(fn=>{listeners.add(fn);return()=>{listeners.delete(fn);};},read,()=>null);
}
window.addEventListener('storage',event=>{if(event.key===KEY){cached=undefined;listeners.forEach(fn=>fn());}});
export const profileHeaders=(token:string)=>({headers:{Authorization:`Bearer ${token}`}});

export interface PhoneAuthProviderAdapter {
  readonly mock:boolean;
  send(input:PhoneOtpInput,recaptchaElement:HTMLElement):ReturnType<typeof sendPhoneOtp>;
  verify(input:PhoneVerifyInput):ReturnType<typeof verifyPhoneOtp>;
  dispose():void;
}
/** Clearly labelled OTP mock; sends no SMS. The server owns attempts and send limits. */
export class DevAuth implements PhoneAuthProviderAdapter {
  readonly mock=true;
  send(input:PhoneOtpInput){return sendPhoneOtp(input);}
  verify(input:PhoneVerifyInput){return verifyPhoneOtp(input);}
  dispose(){}
}
/** Firebase web reCAPTCHA, lazily loaded only after an approved Send action. Never falls back. */
export class FirebaseWebPhoneAuth implements PhoneAuthProviderAdapter {
  readonly mock=false;
  private verifier?:{verify():Promise<string>;clear():void};
  constructor(private config:PhoneAuthConfig){}
  async send(input:PhoneOtpInput,element:HTMLElement){
    if(!this.config.smsEnabled)throw Error('Firebase SMS is not enabled. No SMS was sent.');
    const [{initializeApp,getApps},{getAuth,RecaptchaVerifier}]=await Promise.all([import('firebase/app'),import('firebase/auth')]);
    if(!this.config.apiKey||!this.config.projectId||!this.config.authDomain)throw Error('Firebase web verification is not fully configured');
    const app=getApps().find(a=>a.name==='party-phone')??initializeApp({apiKey:this.config.apiKey,projectId:this.config.projectId,authDomain:this.config.authDomain},'party-phone');
    this.verifier?.clear();
    const verifier=new RecaptchaVerifier(getAuth(app),element,{size:'normal'});
    this.verifier=verifier;
    const token=await verifier.verify();
    return sendPhoneOtp({...input,recaptchaToken:token});
  }
  verify(input:PhoneVerifyInput){return verifyPhoneOtp(input);}
  dispose(){this.verifier?.clear();}
}
export async function phoneAuthProvider(){
  const config=await getPhoneAuthConfig();
  if(config.provider==='unavailable')throw Error('Phone sign-in is not configured');
  return{config,adapter:config.provider==='firebase'?new FirebaseWebPhoneAuth(config):new DevAuth()};
}
