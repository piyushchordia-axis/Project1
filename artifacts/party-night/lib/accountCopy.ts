import type {AppLang} from '@party-night/content';
import {isRegionalUiLang,translateFor} from '@party-night/tokens/src/regional';
const en={title:'Your party account',optional:'Playing never needs an account. Sign in only to save a party or manage your lifetime unlock.',
  dev:'Development sign-in',devBody:'Firebase is not connected. This creates a development identity on this device, not an OTP, Google or Apple login.',
  signin:'Use development account',signout:'Sign out',save:'Save this party',name:'Party name',saved:'Saved parties',none:'No saved parties yet.',load:'Add to tonight',remove:'Delete saved party',
  delete:'Delete account',deleteTitle:'Erase your account data?',deleteBody:'This permanently deletes saved parties, saved players, custom packs and entitlement records for this account. Your offline roster and tonight’s scores stay on this phone.',
  confirm:'Delete my account',cancel:'Cancel',retry:'Refresh',mock:'Development storage mock — not Neon',real:'Connected to external Neon',done:'Saved',restored:'Party added without duplicating rounds',premium:'Lifetime premium',free:'Free — no ads',error:'Could not reach your account. Retry when connected.',local:'Saved data is account-specific. Signing out does not erase your offline party.'};
type Copy=typeof en;
export type AccountCopy=Copy;
const hi:Copy={title:'आपका पार्टी खाता',optional:'खेलने के लिए खाता नहीं चाहिए। केवल पार्टी सहेजने या आजीवन अनलॉक सँभालने के लिए साइन इन करें।',
  dev:'विकास वाला साइन इन',devBody:'Firebase जुड़ा नहीं है। यह इसी फ़ोन पर विकास पहचान बनाता है, असली OTP, Google या Apple लॉगिन नहीं।',
  signin:'विकास खाता इस्तेमाल करें',signout:'साइन आउट',save:'यह पार्टी सहेजें',name:'पार्टी का नाम',saved:'सहेजी गई पार्टियाँ',none:'अभी कोई पार्टी सहेजी नहीं गई।',load:'आज के स्कोर में जोड़ें',remove:'सहेजी पार्टी हटाएँ',
  delete:'खाता हटाएँ',deleteTitle:'खाते का डेटा मिटाएँ?',deleteBody:'इस खाते की सहेजी पार्टियाँ, खिलाड़ी, अपने पैक और अनलॉक रिकॉर्ड हमेशा के लिए मिटेंगे। फ़ोन का ऑफ़लाइन रोस्टर और आज का स्कोर रहेंगे।',
  confirm:'मेरा खाता हटाएँ',cancel:'रद्द करें',retry:'फिर लोड करें',mock:'विकास स्टोरेज मॉक — Neon नहीं',real:'बाहरी Neon से जुड़ा',done:'सहेजा गया',restored:'दोहराए अंक जोड़े बिना पार्टी जुड़ गई',premium:'आजीवन प्रीमियम',free:'मुफ़्त — कोई विज्ञापन नहीं',error:'खाता नहीं खुला। कनेक्शन आने पर फिर कोशिश करें।',local:'डेटा हर खाते के लिए अलग है। साइन आउट करने पर ऑफ़लाइन पार्टी नहीं मिटती।'};
const hinglish:Copy={title:'Aapka party account',optional:'Khelne ke liye account nahi chahiye. Sirf party save karne ya lifetime unlock ke liye sign in karein.',
  dev:'Development sign-in',devBody:'Firebase connected nahi hai. Yeh isi phone par development identity banaata hai, asli OTP, Google ya Apple login nahi.',
  signin:'Development account use karein',signout:'Sign out',save:'Yeh party save karein',name:'Party ka naam',saved:'Saved parties',none:'Abhi koi saved party nahi.',load:'Aaj ke score mein jodein',remove:'Saved party hataayein',
  delete:'Account delete karein',deleteTitle:'Account ka data mitaayein?',deleteBody:'Is account ki saved parties, players, custom packs aur unlock records hamesha ke liye mitenge. Phone ka offline roster aur aaj ka score rahenge.',
  confirm:'Mera account delete karein',cancel:'Cancel',retry:'Refresh',mock:'Development storage mock — Neon nahi',real:'External Neon connected',done:'Save ho gaya',restored:'Duplicate rounds jode bina party jud gayi',premium:'Lifetime premium',free:'Free — ads nahi',error:'Account nahi khula. Connection aane par phir try karein.',local:'Data har account ka alag hai. Sign out se offline party nahi mit-ti.'};
export const accountCopy=(lang:AppLang):Copy=>isRegionalUiLang(lang)?translateFor(lang,en):(({en,hi,hinglish} as Record<string,Copy>)[lang]??en);
