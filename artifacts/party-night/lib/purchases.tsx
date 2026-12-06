import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getPartyAccount,simulateLifetimePurchase} from '@workspace/api-client-react';
import {useAuth} from './auth';
import {analytics} from './analytics';
export const LIFETIME_PRODUCT='premium_lifetime',PREMIUM_ENTITLEMENT='premium';
export interface PurchaseOffering{productId:string;entitlementId:string;priceLabel:string|null;mode:'development-mock'}
export interface PurchaseProvider{
  offering():Promise<PurchaseOffering>;
  purchase(token:string):Promise<boolean>;
  restore(token:string):Promise<boolean>;
}
/** User-approved mock. Never calls a store, charges a price, or fabricates a receipt. */
export class DevelopmentPurchases implements PurchaseProvider{
  async offering():Promise<PurchaseOffering>{return {productId:LIFETIME_PRODUCT,entitlementId:PREMIUM_ENTITLEMENT,priceLabel:null,mode:'development-mock'};}
  async purchase(token:string){
    if(!__DEV__)throw new Error('Development purchases are disabled in production');
    return (await simulateLifetimePurchase({productId:LIFETIME_PRODUCT},{headers:{Authorization:`Bearer ${token}`}})).premium;
  }
  async restore(token:string){
    if(!__DEV__)throw new Error('Development purchases are disabled in production');
    return (await getPartyAccount({headers:{Authorization:`Bearer ${token}`}})).premium;
  }
}
const provider:PurchaseProvider=new DevelopmentPurchases();
interface PremiumContext{
  premium:boolean;busy:boolean;offline:boolean;offering:PurchaseOffering|null;
  purchase():Promise<boolean>;restore():Promise<boolean>;
}
const Context=createContext<PremiumContext|null>(null);
export function PremiumProvider({children}:{children:React.ReactNode}){
  const auth=useAuth(),uid=auth.user?.uid??null,currentUid=useRef(uid);currentUid.current=uid;
  const [state,setState]=useState<{uid:string;premium:boolean}|null>(null),[busy,setBusy]=useState(false),[offline,setOffline]=useState(false);
  const [offering,setOffering]=useState<PurchaseOffering|null>(null),locked=useRef(false);
  const update=async(id:string,premium:boolean)=>{
    if(currentUid.current!==id)return;
    await AsyncStorage.setItem(`pn.premium.v1.${id}`,JSON.stringify({premium,provider:'development-mock'}));
    if(currentUid.current===id){setState({uid:id,premium});setOffline(false);}
  };
  const refresh=async()=>{
    if(!uid||locked.current)return;
    locked.current=true;setBusy(true);
    try{await update(uid,await provider.restore(await auth.token()));}
    catch{if(currentUid.current===uid)setOffline(true);}
    finally{locked.current=false;setBusy(false);}
  };
  useEffect(()=>{
    provider.offering().then(setOffering);
    if(uid){
      AsyncStorage.getItem(`pn.premium.v1.${uid}`).then(raw=>{
        if(!raw||currentUid.current!==uid)return;const cached=JSON.parse(raw);
        if(__DEV__&&cached.provider==='development-mock'&&typeof cached.premium==='boolean')setState({uid,premium:cached.premium});
      }).catch(()=>setOffline(true)).finally(refresh);
    }
    const sub=AppState.addEventListener('change',next=>{if(next==='active')void refresh();});
    return()=>sub.remove();
  },[uid]);
  const run=async(purchase:boolean)=>{
    if(!uid)throw new Error('Sign in to continue');
    if(locked.current)throw new Error('Please wait for the current request');
    locked.current=true;setBusy(true);
    try{
      const token=await auth.token(),premium=await (purchase?provider.purchase(token):provider.restore(token));
      await update(uid,premium);
      if(purchase&&premium)analytics.track('purchase_completed',{mode:'development-mock',product:LIFETIME_PRODUCT});
      return premium;
    }finally{locked.current=false;setBusy(false);}
  };
  return <Context.Provider value={{premium:!!uid&&state?.uid===uid&&state.premium,busy,offline,offering,purchase:()=>run(true),restore:()=>run(false)}}>{children}</Context.Provider>;
}
export function usePremium(){const ctx=useContext(Context);if(!ctx)throw new Error('PremiumProvider missing');return ctx;}
