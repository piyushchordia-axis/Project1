import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Linking,Platform,Share,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {router,useLocalSearchParams} from 'expo-router';
import type {PartyRoomSnapshot} from '@workspace/api-client-react';
import {syncHostPremium} from '@workspace/api-client-react';
import {useAuth} from '@/lib/auth';
import {usePremium} from '@/lib/purchases';
import {RoomBrowser} from '@/components/RoomBrowser';
import {Button,GlassCard,Header,Screen,Txt} from '@/components/ui';
import {C} from '@/constants/theme';
import {useParty} from '@/lib/store';
import {useStayAwake} from '@/lib/device';
import{useGameExitConfirmation}from'@/lib/session';
import {analytics} from '@/lib/analytics';
import {WRITING_TEXT,isWritingId,roomExtras} from '@/lib/writingCopy';
import {useLibrary} from '@/lib/library';
import {lineupBridge,lineupRoomCode,rememberLineupRoom} from '@/lib/lineupFlow';
import {pickCopy} from '@/lib/tx';
import {occasionBridge} from '@/lib/occasionApply';
import {RoomPackPicker} from '@/components/extras/RoomPackPicker';
export default function Room(){
  const {players,addRound,settings,reportError,nightBook,registerRoomNight,roomSession,setRoomSession}=useParty();
  const {game,lineup}=useLocalSearchParams<{game?:string;lineup?:string}>();
  const lib=useLibrary();
  const run=lib.lineup&&!lib.lineup.completed?lib.lineup:null;
  const runId=run?.id??null;
  // Lineup: reuse the host's room from the previous room game (public code only).
  const [lineupCode,setLineupCode]=useState<string|null|undefined>(lineup==='1'?undefined:null);
  useEffect(()=>{if(lineup!=='1')return;let live=true;(runId?lineupRoomCode(runId):Promise.resolve(null)).then(c=>{if(live)setLineupCode(c);});return()=>{live=false;};},[lineup,runId]);
  const auth=useAuth(),premium=usePremium(),synced=useRef(new Map<string,string>());
  const [roomCode,setRoomCode]=useState('');
  const [open,setOpen]=useState(false),[failed,setFailed]=useState(false),[key,setKey]=useState(0);
  const queue=useRef(Promise.resolve());
  const insets=useSafeAreaInsets();
  const domain=process.env.EXPO_PUBLIC_DOMAIN;
  const query=[game?`game=${encodeURIComponent(game)}`:'',(lineupCode??roomSession?.code)?`code=${lineupCode??roomSession?.code}`:''].filter(Boolean).join('&');
  const url=domain?`https://${domain}/guest/${query?`?${query}`:''}`:'';
  // One tap from the lineup: open the room straight away once the saved code lookup settles.
  const autoOpened=useRef(false);
  useEffect(()=>{if(lineup==='1'&&lineupCode!==undefined&&url&&!autoOpened.current){autoOpened.current=true;setOpen(true);}},[lineup,lineupCode,url]);
  const bridge=lineupBridge(run);
  const roomPack=lib.roomPack&&(!game||lib.roomPack.gameId===game)?lib.roomPack:null;
  const occJson=useMemo(()=>occasionBridge(lib.occasion,players,roomPack),[lib.occasion,players,roomPack]);
  const partyJson=JSON.stringify({type:'pn-party',roster:players,nightId:nightBook.activeNightId,kidsMode:lib.occasion?.occasion==='kids'});
  const inject=useMemo(()=>bridge?JSON.stringify(bridge):null,[bridge?.key]);// eslint-disable-line react-hooks/exhaustive-deps
  const text=pickCopy({hi:{
    title:'दोस्तों के साथ कमरा',body:'कमरा बनाएँ या चार अक्षरों का कोड डालें। मेहमान ब्राउज़र से जुड़ेंगे; ऐप या खाते की ज़रूरत नहीं। पूरे हुए खेलों के अंक आज के स्कोर में जुड़ेंगे।',online:'कमरे के लिए इंटरनेट चाहिए। अकेले फ़ोन के खेल बिना इंटरनेट चलते हैं।',open:'कमरा खोलें',error:'कमरा नहीं खुल सका। अपना कनेक्शन जाँचें और फिर कोशिश करें।',retry:'फिर कोशिश',back:'वापस'
  },hinglish:{
    title:'Doston ka room',body:'Room banao ya chaar letters ka code daalo. Guests browser se judenge; app ya account nahi chahiye. Finished games ke points aaj ke score mein judenge.',online:'Room ke liye internet chahiye. Ek-phone games offline chalte hain.',open:'Room kholo',error:'Room nahi khula. Connection check karke phir try karo.',retry:'Phir try karo',back:'Waapas'
  },en:{title:'A room for your party',body:'Create a room or enter a four-letter code. Guests join in their browser—no app or account needed. Finished games count towards tonight’s score.',online:'Rooms need a connection. One-phone games still work offline.',open:'Open room',error:'Could not open the room. Check your connection and try again.',retry:'Try again',back:'Back'}},settings.appLang);
  useStayAwake(open);
  const confirmExit=useGameExitConfirmation(open&&!!roomSession?.active);
  const runRef=useRef(runId);runRef.current=runId;
  const onData=useCallback((raw:string)=>{
    try{
      if(raw.length>2_000_000){reportError(text.error);return;}
      const message=JSON.parse(raw);if(message.type!=='party-room')return;
      const s=message.snapshot as PartyRoomSnapshot;
      if(!Array.isArray(s?.ledger)||!Array.isArray(s.players)||s.you!==s.hostId)return;
      if(/^[A-Z0-9]{3,8}$/.test(s.code)){setRoomCode(s.code);if(runRef.current)void rememberLineupRoom(runRef.current,s.code);}
      const seat=message.seat;
      if(auth.user&&typeof seat?.token==='string'&&seat.code===s.code){
        const syncKey=`${auth.user.uid}:${premium.premium}`;
        if(synced.current.get(s.code)!==syncKey){
          synced.current.set(s.code,syncKey);
          auth.token().then(accountToken=>syncHostPremium(s.code,{accountToken},{headers:{Authorization:`Bearer ${seat.token}`}})).catch(()=>reportError(text.error));
        }
      }
      queue.current=queue.current.then(async()=>{
        const phase=(s.game as {phase?:string;roundId?:string}|null)?.phase,tournament=s.tournament as {currentRoundId?:string;bracket?:{champion?:string}}|undefined;
        const active=!!s.game&&(phase!=='results'||!!(tournament?.currentRoundId===(s.game as {roundId?:string}).roundId&&!tournament?.bracket?.champion));
        await setRoomSession({code:s.code,active,kidsMode:!!s.kidsMode,nightId:s.nightId??null,nightEnded:!!s.nightEnded,
          ...(typeof seat?.token==='string'&&seat.code===s.code&&seat.seatId===s.you?{token:seat.token,seatId:seat.seatId}:{})});
        const current=s.game as {roundId?:string}|null;
        if(s.nightId&&current?.roundId&&!nightBook.roundNights[current.roundId])await registerRoomNight(s.nightId,current.roundId,Date.now(),s.nightEnded??false);
        if(s.nightId&&s.nightEnded&&current?.roundId)await registerRoomNight(s.nightId,current.roundId,Date.now(),true);
        for(const r of s.ledger){
          if(!r.roundId||!r.scores||typeof r.scores!=='object')continue;
          const roster=Array.isArray(r.players)?r.players:s.players;
          const idMap=new Map<string,string>();
          const entries=Object.entries(r.scores).flatMap(([id,points])=>{
            if(!Number.isFinite(points))return [];
            const p=roster.find(p=>p.id===id);if(!p)return[];
            // Display names are not authentication or identity. Only the server's slot mapping joins scores.
            const personId=p.personId??p.id;
            const saved=players.find(saved=>saved.id===personId);
            const entry={...(saved??p),id:personId,points};idMap.set(id,entry.id);
            return [entry];
          });
          // Remap stat events through the same seat→saved-roster mapping so awards match entries.
          const stats=Array.isArray(r.stats)?r.stats.flatMap(e=>{const pid=idMap.get(e.playerId);return pid?[{...e,playerId:pid}]:[];}):undefined;
          const outcome=r.outcome?{...r.outcome,placements:r.outcome.placements.map(p=>({...p,playerId:idMap.get(p.playerId)??p.playerId}))}:undefined;
          await addRound({roundId:r.roundId,game:r.gameId,at:r.at??Date.now(),entries,nightId:r.nightId,outcome,rawMatches:r.rawMatches?.map(m=>({...m,scores:Object.fromEntries(Object.entries(m.scores).map(([id,n])=>[idMap.get(id)??id,n]))})),...(stats?{stats}:{})});
        }
      }).catch(()=>reportError(text.error));
    }catch{/* Ignore anything outside the documented bridge protocol. */}
  },[players,addRound,reportError,registerRoomNight,nightBook,text.error,auth.user?.uid,premium.premium]);
  const ex=roomExtras(settings.appLang);
  const tvUrl=domain&&roomCode?`https://${domain}/guest/tv/${roomCode}`:'';
  if(open&&url)return <View style={{flex:1,backgroundColor:C.bg,paddingTop:Platform.OS==='web'?67:insets.top,paddingBottom:Platform.OS==='web'?34:insets.bottom}}>
    <View style={{paddingHorizontal:16,paddingBottom:10,flexDirection:'row',alignItems:'center',gap:8}}><Button size="sm" variant="ghost" icon="arrow-left" label={text.back} onPress={()=>confirmExit(()=>setOpen(false))}/>
      {tvUrl?<><Button size="sm" variant="ghost" icon="tv" testID="open-tv" label={`${ex.tvTitle} · ${roomCode}`} onPress={()=>{analytics.track('tv_opened',{source:'native_room'});Linking.openURL(tvUrl).catch(()=>reportError(text.error));}}/>
        <Button size="sm" variant="ghost" icon="share" testID="share-tv" label={ex.tvShare} onPress={()=>{Share.share({message:tvUrl}).catch(()=>undefined);}}/></>:null}
    </View>
    {failed?<View style={{padding:24,gap:16}}><Txt>{text.error}</Txt><Button label={text.retry} onPress={()=>{setFailed(false);setKey(k=>k+1);}}/></View>:<RoomBrowser key={key} url={url} inject={inject} occasion={occJson} party={partyJson} onData={onData} onError={()=>setFailed(true)}/>}
  </View>;
  const how=game&&isWritingId(game)?WRITING_TEXT[game]:null;
  return <Screen><Header title={text.title}/>
    {how?<GlassCard style={{gap:10}} testID="writing-howto"><Txt v="h2">{how.name[settings.appLang]}</Txt><Txt color={C.muted}>{how.tag[settings.appLang]}</Txt>
      <Txt v="label" color={C.cyan}>{ex.free}</Txt><Txt v="label" color={C.faint}>{ex.howTo}</Txt>
      {how.steps.map((st,i)=><Txt key={i}>{i+1}. {st[settings.appLang]}</Txt>)}</GlassCard>:null}
    <RoomPackPicker gameId={game}/>
    <GlassCard style={{gap:16}}><Txt>{text.body}</Txt><Txt color={C.amber}>{text.online}</Txt>
    {!domain?<Txt color={C.red}>{text.error}</Txt>:<Button testID="open-room" label={text.open} icon="users" onPress={()=>{setFailed(false);setOpen(true);}}/>}
  </GlassCard><Button variant="ghost" label={text.back} onPress={()=>router.back()}/></Screen>;
}
