import React,{useCallback,useEffect,useState} from 'react';
import {router,useFocusEffect} from 'expo-router';
import {phoneCopy} from '@/lib/phoneCopy';
import{sessionUnfinished}from'@/lib/session';
import {meCopy} from '@/lib/meCopy';
import {useNativeProfile} from '@/lib/profile';
import {Avatar,PlayerChip} from '@/components/ui';
import {ActivityIndicator,View} from 'react-native';
import {deletePartyAccount,deleteSavedParty,getPartyAccount,saveParty,type PartyAccount} from '@workspace/api-client-react';
import type {Player} from '@party-night/engine';
import {Button,ConfirmDialog,GlassCard,Header,Input,Screen,SectionTitle,Txt} from '@/components/ui';
import {useAuth} from '@/lib/auth';
import {useLibrary} from '@/lib/library';
import {makeId,useParty,type RoundRecord} from '@/lib/store';
import {accountCopy} from '@/lib/accountCopy';
import {C} from '@/constants/theme';
export default function Account(){
  const auth=useAuth(),library=useLibrary(),party=useParty(),u=accountCopy(party.settings.appLang),pc=phoneCopy(party.settings.appLang);
  const kids=library.occasion?.occasion==='kids'||!!party.roomSession?.kidsMode,gameOpen=!!party.roomSession?.active||sessionUnfinished(party.activeGame)||(!!party.imposterRound&&party.imposterRound.phase!=='results')
    ||(!!library.judgement&&!library.judgement.finished)||(!!library.rummy&&!library.rummy.recorded)||(!!library.gully&&!library.gully.recorded);
  const me=useNativeProfile(),mc=meCopy(party.settings.appLang),canChoose=!kids&&!gameOpen&&!me.busy;
  const linked=party.players.find(p=>p.id===me.personId)??null;
  const addMe=async()=>{
    if(!me.profile||!canChoose||party.players.length>=20)return;
    const id=makeId('p');
    // Always a fresh participant: never merged with an existing player of the same name.
    if(await party.savePlayer({id,name:me.profile.name,emoji:me.profile.emoji,color:C.amber}))await me.choosePerson(id);
  };
  const [profile,setProfile]=useState<PartyAccount|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[name,setName]=useState(''),[erase,setErase]=useState(false),[notice,setNotice]=useState('');
  const options=useCallback(async()=>({headers:{Authorization:`Bearer ${await auth.token()}`}}),[auth]);
  const refresh=useCallback(async()=>{
    if(!auth.user){setProfile(null);return;}
    setBusy(true);setError(null);
    try{setProfile(await getPartyAccount(await options()));}catch{setError(u.error);}finally{setBusy(false);}
  },[auth.user?.uid,u.error]);
  useEffect(()=>{setProfile(null);},[auth.user?.uid]);
  useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
  const run=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError(null);setNotice('');try{await fn();}catch(e){setError(e instanceof Error?e.message:u.error);}finally{setBusy(false);}};
  return <Screen><Header title={u.title}/><Txt color={C.muted}>{u.optional}</Txt>
    {error?<GlassCard accent={C.red}><Txt>{error}</Txt></GlassCard>:null}
    {auth.error?<Txt color={C.amber}>{auth.error}</Txt>:null}
    {!auth.loaded||busy?<ActivityIndicator color={C.pink}/>:null}
    {!auth.user&&!kids?<GlassCard accent={C.cyan} style={{gap:12}} testID="phone-entry"><Txt v="h2">{pc.entry}</Txt><Txt color={C.muted}>{pc.entryBody}</Txt>{gameOpen?<Txt v="small" color={C.amber}>{pc.busyGame}</Txt>:null}<Button testID="phone-signin" icon="smartphone" label={pc.open} disabled={busy||gameOpen} onPress={()=>router.push('/phone-signin' as Parameters<typeof router.push>[0])}/></GlassCard>:null}
    {!auth.user&&kids?<Txt v="small" color={C.muted}>{pc.kids}</Txt>:null}
    {!auth.user?<GlassCard style={{gap:14}}><Txt v="h2">{u.dev}</Txt><Txt>{u.devBody}</Txt><Button testID="dev-signin" label={u.signin} disabled={busy||!__DEV__} onPress={()=>run(auth.signIn)}/></GlassCard>:<>
      <GlassCard style={{gap:12}}><Txt color={C.amber}>{profile?.mode==='neon'?u.real:u.mock}</Txt><Txt>{profile?.premium?u.premium:u.free}</Txt><Txt color={C.muted}>{u.local}</Txt>
        <Button variant="ghost" label={u.retry} disabled={busy} onPress={refresh}/></GlassCard>
      <GlassCard accent={C.amber} style={{gap:12}} testID="own-profile">
        <Txt v="h2">{mc.title}</Txt>
        {me.error?<><Txt color={C.red}>{mc.loadFailed}</Txt><Button size="sm" variant="ghost" icon="refresh-cw" label={mc.retry} onPress={me.retry} testID="own-profile-retry"/></>
          :!me.profile?(me.busy?<ActivityIndicator color={C.pink}/>:<Txt color={C.muted}>{mc.none}</Txt>):<>
          <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
            <Avatar player={{emoji:me.profile.emoji,color:C.amber}} size={48}/>
            <Txt v="h3" style={{flex:1}} numberOfLines={1}>{me.profile.name}</Txt>
          </View>
          <View style={{flexDirection:'row',gap:10}} accessible accessibilityLabel={`${me.profile.games} ${mc.games}, ${me.profile.wins} ${mc.wins}, ${me.profile.points} ${mc.points}`}>
            {([[me.profile.games,mc.games],[me.profile.wins,mc.wins],[me.profile.points,mc.points]] as const).map(([n,l])=><View key={l} style={{flex:1,alignItems:'center',padding:10,borderRadius:16,backgroundColor:C.glass,borderWidth:1,borderColor:C.border}}><Txt v="h2" color={C.amber}>{n}</Txt><Txt v="small" color={C.muted}>{l}</Txt></View>)}
          </View>
          <Txt v="small" color={C.faint}>{mc.totals}</Txt>
        </>}
      </GlassCard>
      <GlassCard style={{gap:10}} testID="this-is-me">
        <Txt v="h3">{mc.whoTitle}</Txt>
        <Txt v="small" color={C.muted}>{mc.whoBody}</Txt>
        {kids?<Txt v="small" color={C.amber}>{mc.blockedKids}</Txt>:gameOpen?<Txt v="small" color={C.amber}>{mc.blockedGame}</Txt>:null}
        {linked?<Txt v="small" color={C.green}>{mc.chosen}: {linked.name}. {mc.change}</Txt>:null}
        {party.players.length===0?<>
          <Txt v="small" color={C.faint}>{mc.emptyRoster}</Txt>
          {me.profile?<Button size="md" icon="user-plus" label={mc.addMe} disabled={!canChoose} onPress={()=>void addMe()} testID="add-me"/>:null}
        </>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}} accessibilityRole="radiogroup">
          {party.players.map(p=><PlayerChip key={p.id} player={p} selected={p.id===me.personId} dim={!canChoose&&p.id!==me.personId}
            onPress={canChoose&&p.id!==me.personId?()=>void me.choosePerson(p.id):undefined}/>)}
        </View>}
        {me.busy?<ActivityIndicator color={C.pink}/>:null}
      </GlassCard>
      <SectionTitle>{u.save}</SectionTitle><Input accessibilityLabel={u.name} value={name} onChangeText={setName} placeholder={u.name} maxLength={80}/>
      <Button testID="save-party" label={u.save} disabled={busy||!name.trim()} onPress={()=>run(async()=>{
        await saveParty({id:makeId('saved-party'),name:name.trim(),data:{players:party.players,rounds:party.rounds}},await options());
        setName('');setProfile(await getPartyAccount(await options()));setNotice(u.done);
      })}/>
      <SectionTitle>{u.saved}</SectionTitle>
      {!profile?.parties.length?<Txt color={C.muted}>{u.none}</Txt>:profile.parties.map(saved=><GlassCard key={saved.id} style={{gap:12}}><Txt v="h2">{saved.name}</Txt>
        <Button size="md" variant="soft" label={u.load} disabled={busy} onPress={()=>run(async()=>{
          const data=saved.data as {players?:Player[];rounds?:RoundRecord[]};
          if(!Array.isArray(data.players)||!Array.isArray(data.rounds))throw new Error('Saved party data is invalid');
          if(!await party.importParty(data.players,data.rounds))throw new Error('The imported party could not be saved. Retry before leaving.');
          setNotice(u.restored);
        })}/>
        <Button size="sm" variant="danger" label={u.remove} disabled={busy} onPress={()=>run(async()=>{await deleteSavedParty(saved.id,await options());setProfile(await getPartyAccount(await options()));})}/></GlassCard>)}
      <Button variant="ghost" label={u.signout} disabled={busy} onPress={()=>run(async()=>{await auth.signOut();setProfile(null);})}/>
      <Button testID="delete-account" variant="danger" label={u.delete} disabled={busy} onPress={()=>setErase(true)}/>
    </>}
    {notice?<Txt color={C.green}>{notice}</Txt>:null}
    <ConfirmDialog visible={erase} danger title={u.deleteTitle} body={u.deleteBody} confirmLabel={u.confirm} onCancel={()=>setErase(false)} onConfirm={()=>{setErase(false);run(async()=>{await deletePartyAccount(await options());await library.eraseAccountData();await auth.forgetIdentity();setProfile(null);});}}/>
  </Screen>;
}
