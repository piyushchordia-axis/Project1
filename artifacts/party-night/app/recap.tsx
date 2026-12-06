import React, { useMemo, useRef, useState } from 'react';
import { Image, Linking, Platform, StyleSheet, View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { nightRecap } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { useParty } from '@/lib/store';
import { analytics } from '@/lib/analytics';
import { recapCopy } from '@/lib/writingCopy';
import { Button, EmptyState, GlassCard, Header, Input, Screen, Segment, Txt } from '@/components/ui';
import { localeTag, txFor } from '@/lib/tx';
import { useLocalSearchParams } from 'expo-router';

type Ratio = 'story' | 'square';
const W = 300;

export default function Recap() {
  const { tonightRounds, rounds: allRounds, nightBook, settings } = useParty();
  const { night } = useLocalSearchParams<{ night?: string }>();
  // Default to tonight; an ended night can be chosen from the leaderboard archive via ?night=<id>.
  const pickedNight = typeof night === 'string' ? nightBook.nights.find(n => n.id === night) : undefined;
  const rounds = useMemo(() => (pickedNight ? allRounds.filter(r => r.nightId === pickedNight.id) : tonightRounds), [pickedNight, allRounds, tonightRounds]);
  const copy = recapCopy(settings.appLang);
  const recap = useMemo(() => nightRecap(rounds.map(r => ({ roundId: r.roundId, game: r.game, entries: r.entries.map(e => ({ id: e.id, name: e.name, emoji: e.emoji, points: e.points })), stats: r.stats }))), [rounds]);
  const [ratio, setRatio] = useState<Ratio>('story');
  // Group photo and link are local component state only: never persisted, uploaded or synced.
  const [photo, setPhoto] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoReady,setPhotoReady]=useState(true),[photoBlocked,setPhotoBlocked]=useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const card = useRef<React.ComponentRef<typeof View>>(null);
  const H = ratio === 'story' ? Math.round(W * 16 / 9) : W;
  let validLink='';
  try{const url=new URL(link.trim());if(link.trim().length<=200&&url.protocol==='https:'&&url.hostname&&!url.username&&!url.password)validLink=url.href;}catch{/* The optional slot remains unconfigured until a public HTTPS URL is valid. */}
  const name = (n: string) => n || copy.player;
  const shownAwards = recap.awards;
  const square=ratio==='square';

  const pickPhoto = async () => {
    setMsg(null);
    setPhotoBlocked(false);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setPhotoBlocked(!perm.canAskAgain);setMsg({ tone: 'error', text: copy.photoDenied }); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true });
      if (!res.canceled && res.assets[0]?.uri){setPhotoReady(false);setPhoto(res.assets[0].uri);}
    } catch { setMsg({ tone: 'error', text: copy.shareFailed }); }
  };

  const share = async () => {
    setMsg(null);
    if (Platform.OS === 'web') { setMsg({ tone: 'info', text: copy.webOnly }); return; }
    let uri: string | null = null;
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) { setMsg({ tone: 'error', text: copy.shareUnavailable }); return; }
      uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile', width: ratio === 'story' ? 1080 : 1080, height: ratio === 'story' ? 1920 : 1080 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: copy.title });
      analytics.track('recap_shared', { ratio, withPhoto: !!photo, awards: recap.awards.length });
    } catch { setMsg({ tone: 'error', text: copy.shareFailed }); }
    finally { if (uri) { try { releaseCapture(uri); } catch { /* already released */ } } setBusy(false); }
  };

  if (recap.gamesPlayed === 0) return <Screen><Header title={copy.title} /><EmptyState icon="image" title={copy.emptyTitle} body={copy.emptyBody} /></Screen>;

  return (
    <Screen>
      <Header title={copy.title} />
      <Txt color={C.muted}>{copy.sub}</Txt>
      <View pointerEvents={busy?'none':'auto'}><Segment<Ratio> options={[{ value: 'story', label: copy.story }, { value: 'square', label: copy.square }]} value={ratio} onChange={setRatio} /></View>
      <View style={{ alignItems: 'center' }}>
        <View ref={card} collapsable={false} style={[s.card, { width: W, height: H }]} testID="recap-card">
          <LinearGradient colors={['#1D1036', C.bg, '#2A0E24']} style={StyleSheet.absoluteFill} />
          {photo?<><Image source={{uri:photo}} style={StyleSheet.absoluteFill} resizeMode="cover" onLoadEnd={()=>setPhotoReady(true)} onError={()=>{setPhoto(null);setPhotoReady(true);setMsg({tone:'error',text:copy.shareFailed});}}/><LinearGradient colors={['rgba(11,11,20,.65)','rgba(11,11,20,.9)']} style={StyleSheet.absoluteFill}/></>:null}
          <View style={{ flex: 1, padding: square?12:16, gap: square?6:10, overflow: 'hidden' }}>
            <View>
              <Txt v="label" style={{fontSize:square?9:12,lineHeight:square?12:16}} color={C.amber} numberOfLines={1}>{copy.party} · {new Date(pickedNight?.startedAt ?? Date.now()).toLocaleDateString(localeTag(settings.appLang))}</Txt>
              <Txt style={{ fontFamily: F.display, fontSize:square?22:28,lineHeight:square?26:32 }} numberOfLines={1}>{copy.title}</Txt>
              <Txt v="small" style={{fontSize:square?10:12,lineHeight:square?13:16}} color={C.muted}>{copy.games(recap.gamesPlayed)}</Txt>
            </View>
            <View style={{ gap:square?3:7 }}>
              {shownAwards.length === 0 ? <Txt v="small" color={C.muted}>{copy.noAwards}</Txt> : shownAwards.map(a => (
                <View key={a.id} style={[s.award,square?{flexDirection:'row',alignItems:'center',paddingHorizontal:6,paddingVertical:4,gap:5}:{}]}>
                  <Txt v="label" style={{fontSize:square?10:12,lineHeight:square?15:16,...(square?{width:102}:{})}} color={C.pink} numberOfLines={1}>{copy.awards[a.id]}</Txt>
                  <Txt style={{ fontFamily: F.display, fontSize:square?12:16,lineHeight:square?17:22,...(square?{flex:1}:{}) }} numberOfLines={1}>
                    {a.winners.slice(0, square?2:3).map(w => `${w.emoji} ${name(w.firstName)}`).join(' · ')}{a.winners.length > (square?2:3) ? ` +${a.winners.length-(square?2:3)}` : ''}
                  </Txt>
                </View>
              ))}
            </View>
            <View style={{ flex: 1 }} />
            {ratio === 'story' && (
              <View>
                <Txt v="label" color={C.faint}>{copy.crew}</Txt>
                <Txt style={{ fontSize: 20, lineHeight: 26 }} numberOfLines={1}>{recap.players.map(p => p.emoji).join(' ')}</Txt>
              </View>
            )}
            <View style={s.footer}>
              <Txt style={{ fontFamily: F.display, fontSize:square?12:15,lineHeight:square?15:20 }} color={C.amber}>{copy.footer}</Txt>
              <Txt v="small" style={{fontSize:square?9:11,lineHeight:square?12:15}} color={C.muted} numberOfLines={1}>{validLink || copy.linkUnset}</Txt>
            </View>
          </View>
        </View>
      </View>
      <GlassCard style={{ gap: 10 }}>
        <Button disabled={busy} variant="ghost" icon="image" label={photo ? copy.removePhoto : copy.addPhoto} onPress={() => (photo ? (setPhoto(null),setPhotoReady(true)) : void pickPhoto())} testID="recap-photo" />
        {photoBlocked&&Platform.OS!=='web'?<Button variant="ghost" label={txFor(settings.appLang)('Open settings','सेटिंग खोलें','Settings kholo')} onPress={()=>void Linking.openSettings().catch(()=>setMsg({tone:'error',text:copy.photoDenied}))}/>:null}
        <Txt v="small" color={C.muted}>{copy.photoNote}</Txt>
        <Txt v="label" color={C.faint}>{copy.linkLabel}</Txt>
        <Input editable={!busy} value={link} onChangeText={setLink} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" testID="recap-link" />
        <Txt v="small" color={C.faint}>{copy.linkHint}</Txt>
      </GlassCard>
      {msg ? <Txt color={msg.tone === 'error' ? C.red : C.amber} testID="recap-message">{msg.text}</Txt> : null}
      <Button icon="share-2" label={busy ? copy.sharing : copy.share} disabled={busy||!photoReady} onPress={() => void share()} testID="recap-share" />
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: C.borderStrong, backgroundColor: C.bg },
  award: { padding: 10, borderRadius: 14, backgroundColor: C.glass, borderWidth: 1, borderColor: C.border, gap: 2 },
  footer: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8 },
});
