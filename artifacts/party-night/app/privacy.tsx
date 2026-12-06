import React,{useState} from 'react';
import {router} from 'expo-router';
import {Button,ConfirmDialog,GlassCard,Header,Screen,SectionTitle,Txt} from '@/components/ui';
import {useParty} from '@/lib/store';
import {useLibrary} from '@/lib/library';
import {useRemoteContent} from '@/lib/remote';
import {C} from '@/constants/theme';
import {pickCopy,txFor} from '@/lib/tx';
const copy={
  en:{
    title:'Privacy & data',intro:'Development privacy notice. The publisher must add their legal name, contact and final policy before release.',
    sections:[
      ['On this phone','Names, emoji, colours, scores, settings and unfinished offline games are saved on this device. Secret roles are part of the local saved game; device storage is not an encrypted vault.'],
      ['Guest rooms','Room names, seats, actions and scores are stored in the local Cloudflare development runtime. Rooms expire after 12 hours without activity. Only your seat’s private game view is sent to you; table view contains no secrets. Ulta chains and live Draw & Guess strokes are streamed, not stored; a Nakli Artist canvas is saved with its active game or room (rooms expire after 12 idle hours).'],
      ['Optional phone profile','If you choose to save a profile, your phone number is used only to verify it is you. We store your display name, avatar and totals (games, wins, points) so they carry to your next party.'],
      ['Age and consent','Profiles are for adults 18 and over. Marketing messages are separate and off unless you tick that box. Kids parties never show profile offers.'],
      ['Purchases','RevenueCat is not connected. The development unlock has no price, payment, store receipt or monetary value. A real lifetime purchase must be configured and verified separately.'],
      ['Analytics and permissions','The development console records game starts/finishes, room creation/joining and paywall/purchase simulations. Events contain no names, words or votes. Tilt uses motion sensors. Narration uses the device speech service. No microphone, contacts or location access is requested.'],
      ['Deletion','Delete saved parties or the optional account from Your party account. Account deletion removes its server data and local identity/entitlement cache, not the shared offline party. Clear the phone’s party separately below.'],
      ['Content and safety','Starter content is bundled and works offline. Optional remote updates are validated and cached. Adult packs are empty and require an 18+ confirmation. Poker, Teen Patti and Tambola use points only. No ads, deposits, wagering or payouts.'],
    ],account:'Your party account',clear:'Clear this phone’s party',clearTitle:'Erase the offline party?',clearBody:'Saved players, completed scores and unfinished offline games on this phone will be erased. Saved groups, custom packs, scorer matches and this phone’s anonymous library key are also removed from this phone only. Server copies, shared pack links and Secret Santa links are not deleted: shared packs stay until deleted, revoked or moderated, and Santa links expire after 45 days unless revoked first. Without this phone’s anonymous key, those anonymous server records can no longer be reached or deleted from this phone. Toolkit settings and optional server accounts will not change.',confirm:'Erase offline party',remote:'Remote content',cached:'Using validated cached settings',bundled:'Using bundled settings',network:'Connected to the local content service',done:'The offline party was erased.',
  },
  hi:{
    title:'गोपनीयता और डेटा',intro:'विकास के लिए गोपनीयता सूचना। जारी करने से पहले प्रकाशक को अपना कानूनी नाम, संपर्क और अंतिम नीति जोड़नी होगी।',
    sections:[
      ['इस फ़ोन पर','नाम, इमोजी, रंग, अंक, सेटिंग और अधूरे ऑफ़लाइन गेम इसी उपकरण पर सहेजे जाते हैं। गुप्त भूमिकाएँ सहेजे गए गेम का हिस्सा हैं; यह स्टोरेज एन्क्रिप्टेड तिजोरी नहीं है।'],
      ['मेहमान रूम','रूम के नाम, खिलाड़ी, चालें और अंक स्थानीय Cloudflare विकास सर्वर में रहते हैं। बिना गतिविधि के 12 घंटे बाद रूम मिटते हैं। आपको केवल अपनी गुप्त जानकारी मिलती है; टेबल दृश्य में राज़ नहीं होते। उल्टा चेन और लाइव ड्रॉ & गेस की लकीरें केवल भेजी जाती हैं, सहेजी नहीं जातीं; नकली आर्टिस्ट का कैनवस अपने चालू गेम या रूम के साथ सहेजा जाता है (रूम 12 घंटे निष्क्रिय रहने पर मिटते हैं)।'],
      ['वैकल्पिक फ़ोन प्रोफ़ाइल','अगर आप प्रोफ़ाइल सहेजते हैं, तो फ़ोन नंबर सिर्फ़ आपकी पहचान जाँचने के लिए है। हम नाम, अवतार और कुल आँकड़े (खेल, जीत, अंक) रखते हैं ताकि अगली पार्टी में साथ रहें।'],
      ['उम्र और सहमति','प्रोफ़ाइल 18+ वयस्कों के लिए है। मार्केटिंग संदेश अलग हैं और तभी आते हैं जब आप वह बॉक्स चुनें। किड्स पार्टी में प्रोफ़ाइल का सुझाव कभी नहीं आता।'],
      ['ख़रीद','RevenueCat जुड़ा नहीं है। विकास अनलॉक की कोई क़ीमत, भुगतान, स्टोर रसीद या पैसों में मूल्य नहीं है। असली आजीवन ख़रीद अलग से जोड़कर जाँची जानी चाहिए।'],
      ['आँकड़े और अनुमतियाँ','विकास कंसोल में गेम शुरू/ख़त्म होने, रूम बनने/जुड़ने और नकली ख़रीद के इवेंट आते हैं। इनमें नाम, शब्द या वोट नहीं होते। झुकाव के लिए मोशन सेंसर और आवाज़ के लिए उपकरण की स्पीच सेवा चलती है। माइक्रोफ़ोन, संपर्क या स्थान नहीं माँगे जाते।'],
      ['डेटा हटाना','सहेजी पार्टी या वैकल्पिक खाता अपने खाता पेज से हटाएँ। खाता हटाने पर उसका सर्वर डेटा और स्थानीय पहचान/अनलॉक कैश मिटता है, साझा ऑफ़लाइन पार्टी नहीं। फ़ोन की पार्टी नीचे अलग से मिटाएँ।'],
      ['सामग्री और सुरक्षा','शुरुआती सामग्री बिना इंटरनेट चलती है। वैकल्पिक अपडेट जाँचे और सहेजे जाते हैं। वयस्क पैक ख़ाली हैं और उनके लिए 18+ पुष्टि चाहिए। पोकर, तीन पत्ती और तंबोला में केवल अंक हैं। विज्ञापन, जमा, सट्टा या भुगतान नहीं।'],
    ],account:'आपका पार्टी खाता',clear:'इस फ़ोन की पार्टी मिटाएँ',clearTitle:'ऑफ़लाइन पार्टी मिटाएँ?',clearBody:'इस फ़ोन के सहेजे खिलाड़ी, पूरे स्कोर और अधूरे ऑफ़लाइन गेम मिट जाएँगे। सहेजे ग्रुप, अपने पैक, स्कोरर मैच और इस फ़ोन की अनाम लाइब्रेरी कुंजी भी केवल इस फ़ोन से हटेंगी। सर्वर की प्रतियाँ, साझा पैक लिंक और सीक्रेट सांता लिंक नहीं मिटते: साझा पैक हटाए, रद्द या मॉडरेट किए जाने तक रहते हैं, और सांता लिंक 45 दिन बाद समाप्त होते हैं (पहले रद्द न हों तो)। इस फ़ोन की अनाम कुंजी के बिना वे अनाम सर्वर रिकॉर्ड इस फ़ोन से न खुलेंगे, न मिटेंगे। टूलकिट सेटिंग और सर्वर खाते नहीं बदलेंगे।',confirm:'ऑफ़लाइन पार्टी मिटाएँ',remote:'रिमोट सामग्री',cached:'जाँची हुई सहेजी सेटिंग चल रही है',bundled:'ऐप की अपनी सेटिंग चल रही है',network:'स्थानीय सामग्री सेवा से जुड़ा',done:'ऑफ़लाइन पार्टी मिट गई।',
  },
  hinglish:{
    title:'Privacy aur data',intro:'Development privacy notice. Release se pehle publisher apna legal naam, contact aur final policy jode.',
    sections:[
      ['Is phone par','Naam, emoji, rang, points, settings aur adhure offline games isi device par save hote hain. Secret roles bhi saved game ka hissa hain; yeh encrypted vault nahi hai.'],
      ['Guest rooms','Room ke naam, seats, moves aur scores local Cloudflare development runtime mein hain. Activity na ho toh 12 ghante baad room expire hota hai. Sirf apne seat ka private view milta hai; table view mein secrets nahi. Ulta chains aur live Draw & Guess lines sirf stream hoti hain, save nahi; Nakli Artist canvas apne active game ya room ke saath save hota hai (room 12 ghante idle par expire).'],
      ['Optional phone profile','Profile save karne par phone number sirf verify karne ke liye hai. Hum naam, avatar aur totals (games, wins, points) rakhte hain taaki agli party mein saath rahein.'],
      ['Umar aur consent','Profiles 18+ adults ke liye hain. Marketing alag hai aur tabhi jab aap woh box tick karo. Kids party mein profile offer kabhi nahi aata.'],
      ['Purchases','RevenueCat connected nahi hai. Development unlock ka price, payment, receipt ya paison mein value nahi hai. Real lifetime purchase alag configure aur verify honi chahiye.'],
      ['Analytics aur permissions','Development console game start/finish, room create/join aur purchase simulation events record karta hai. Naam, words ya votes nahi aate. Tilt motion sensors se aur narration device speech service se chalti hai. Mic, contacts ya location nahi maangte.'],
      ['Deletion','Saved party ya optional account ko account page se delete karein. Account delete hone par uska server data aur local identity/unlock cache mit-ta hai, shared offline party nahi. Phone ki party neeche alag se clear karein.'],
      ['Content aur safety','Starter content offline chalta hai. Optional remote updates validate aur cache hote hain. Adult packs khaali hain aur 18+ confirmation chahiye. Poker, Teen Patti aur Tambola points-only hain. Ads, deposits, betting ya payouts nahi.'],
    ],account:'Aapka party account',clear:'Is phone ki party clear karo',clearTitle:'Offline party mitaayein?',clearBody:'Is phone ke saved players, completed scores aur adhure offline games mit jaayenge. Saved groups, custom packs, scorer matches aur is phone ki anonymous library key bhi sirf is phone se hategi. Server copies, shared pack links aur Secret Santa links delete nahi hote: shared packs delete, revoke ya moderate hone tak rehte hain, aur Santa links 45 din baad expire hote hain (agar pehle revoke na hon). Is phone ki anonymous key ke bina woh anonymous server records is phone se na khulenge, na delete honge. Toolkit settings aur server accounts nahi badlenge.',confirm:'Offline party mitaao',remote:'Remote content',cached:'Validated cached settings chal rahi hain',bundled:'Bundled settings chal rahi hain',network:'Local content service connected',done:'Offline party clear ho gayi.',
  },
};
export default function Privacy(){
  const party=useParty(),library=useLibrary(),remote=useRemoteContent(),u=pickCopy(copy,party.settings.appLang);
  const tr=txFor(party.settings.appLang);
  const [confirm,setConfirm]=useState(false),[done,setDone]=useState(false);
  return <Screen><Header title={u.title}/><Txt color={C.amber}>{u.intro}</Txt>
    {u.sections.map(([title,body])=><GlassCard key={title} style={{gap:8}}><Txt v="h3">{title}</Txt><Txt>{body}</Txt></GlassCard>)}
    <Txt color={C.muted}>{tr('No marketing messages are sent by this build.','इस बिल्ड से कोई मार्केटिंग संदेश नहीं भेजा जाता।','Is build se koi marketing message nahi jaata.')}</Txt>
    <SectionTitle>{u.remote}</SectionTitle><Txt color={C.muted}>{remote.source==='network'?u.network:remote.source==='cache'?u.cached:u.bundled}</Txt>
    <Button variant="soft" label={u.account} onPress={()=>router.push('/account')}/>
    <Button variant="danger" testID="clear-device-party" label={u.clear} onPress={()=>setConfirm(true)}/>
    {done?<Txt color={C.green}>{u.done}</Txt>:null}
    <ConfirmDialog visible={confirm} danger title={u.clearTitle} body={u.clearBody} confirmLabel={u.confirm} onCancel={()=>setConfirm(false)} onConfirm={async()=>{setConfirm(false);if(await party.eraseDeviceParty()){await library.eraseDeviceData().catch(()=>undefined);setDone(true);}}}/>
  </Screen>;
}
