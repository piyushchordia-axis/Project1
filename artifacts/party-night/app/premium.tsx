import React,{useEffect,useState} from 'react';
import {ActivityIndicator,View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {router} from 'expo-router';
import {Button,ConfirmDialog,GlassCard,Header,Screen,Txt} from '@/components/ui';
import {useParty} from '@/lib/store';
import {useAuth} from '@/lib/auth';
import {usePremium} from '@/lib/purchases';
import {premiumCopy} from '@/lib/premiumCopy';
import {analytics} from '@/lib/analytics';
import {C} from '@/constants/theme';
export default function Premium(){
  const {settings}=useParty(),u=premiumCopy(settings.appLang),auth=useAuth(),premium=usePremium();
  const [confirm,setConfirm]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
  useEffect(()=>{analytics.track('paywall_viewed',{mode:'development-mock'});},[]);
  const run=async(buy:boolean)=>{
    setConfirm(false);setMessage('');setFailed(false);
    try{const active=await (buy?premium.purchase():premium.restore());setMessage(active?(buy?u.success:u.restored):u.none);}
    catch{setFailed(true);setMessage(u.error);}
  };
  return <Screen><Header title={u.title}/><Txt color={C.muted}>{u.sub}</Txt>
    <GlassCard accent={C.amber} style={{gap:14}}>
      <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Feather name="star" size={30} color={C.amber}/><Txt v="h3" color={C.amber}>{u.mock}</Txt></View>
      <Txt>{u.explain}</Txt><Txt color={C.muted}>{u.free}</Txt>
      <Txt v="h2" color={C.amber}>{premium.premium?u.active:u.price}</Txt>
      {premium.busy?<ActivityIndicator color={C.amber}/>:null}
      {!auth.user?<><Txt>{u.optional}</Txt><Button testID="premium-signin" label={u.signin} onPress={()=>router.push('/account')}/></>:<>
        <Button testID="simulate-purchase" icon="unlock" label={u.buy} disabled={!__DEV__||premium.busy||premium.premium} onPress={()=>setConfirm(true)}/>
        <Button testID="restore-purchase" variant="ghost" icon="refresh-cw" label={u.restore} disabled={!__DEV__||premium.busy} onPress={()=>run(false)}/>
      </>}
      {premium.offline?<Txt color={C.amber}>{u.offline}</Txt>:null}
      <Txt color={C.muted}>{u.disabled}</Txt>
    </GlassCard>
    {message?<Txt accessibilityRole="alert" color={failed?C.red:C.green}>{message}</Txt>:null}
    <Button variant="ghost" label={u.privacy} onPress={()=>router.push('/privacy')}/>
    <Button variant="soft" label={u.back} onPress={()=>router.replace('/games')}/>
    <ConfirmDialog visible={confirm} title={u.confirmTitle} body={u.confirmBody} confirmLabel={u.confirm} onCancel={()=>setConfirm(false)} onConfirm={()=>run(true)}/>
  </Screen>;
}
