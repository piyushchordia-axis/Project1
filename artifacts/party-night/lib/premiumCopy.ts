import type {AppLang} from '@party-night/content';
import {isRegionalUiLang,translateFor} from '@party-night/tokens/src/regional';
const en={title:'One unlock. Every party.',sub:'Lifetime access to all current and future premium packs. No subscriptions. No ads.',
  mock:'DEVELOPMENT PURCHASE MOCK',explain:'RevenueCat is not connected. This only simulates an account unlock on the local development server. No money is charged and no store receipt is created.',
  free:'All bundled starter games stay free.',price:'No charge — development simulation',buy:'Simulate lifetime unlock',restore:'Restore development unlock',active:'Lifetime unlock active',signin:'Sign in to continue',optional:'An account is needed only for purchase, restore or saving a party. Playing is always account-free.',
  confirmTitle:'Simulate an unlock?',confirmBody:'This saves a development-only lifetime unlock for your development account. It is not a store purchase.',confirm:'Simulate unlock',
  restored:'Your development unlock was restored from the server.',none:'No unlock was found for this account. Nothing has been charged.',success:'Development lifetime unlock activated.',
  error:'Could not complete the request. Check your connection and retry.',offline:'Offline — showing this account’s cached development entitlement.',disabled:'Real purchases are unavailable until RevenueCat and the stores are configured.',
  privacy:'Privacy & data',back:'Back to games'};
type Copy=typeof en;
export type PremiumCopy=Copy;
const hi:Copy={title:'एक अनलॉक। हर पार्टी।',sub:'आज के और भविष्य के सभी प्रीमियम पैक का आजीवन ऐक्सेस। कोई सदस्यता नहीं। कोई विज्ञापन नहीं।',
  mock:'विकास के लिए नकली ख़रीद',explain:'RevenueCat जुड़ा नहीं है। यह केवल स्थानीय विकास सर्वर पर खाते का अनलॉक आज़माता है। कोई पैसा नहीं लगता और स्टोर की रसीद नहीं बनती।',
  free:'सभी शुरुआती गेम मुफ़्त रहेंगे।',price:'कोई शुल्क नहीं — केवल विकास अभ्यास',buy:'आजीवन अनलॉक आज़माएँ',restore:'विकास अनलॉक वापस लाएँ',active:'आजीवन अनलॉक चालू है',signin:'जारी रखने के लिए साइन इन करें',optional:'केवल ख़रीद, बहाली या पार्टी सहेजने के लिए खाता चाहिए। खेलना हमेशा बिना खाते के है।',
  confirmTitle:'नकली अनलॉक आज़माएँ?',confirmBody:'आपके विकास खाते में केवल अभ्यास वाला आजीवन अनलॉक सहेजा जाएगा। यह असली स्टोर ख़रीद नहीं है।',confirm:'अनलॉक आज़माएँ',
  restored:'सर्वर से आपका विकास अनलॉक वापस आ गया।',none:'इस खाते का अनलॉक नहीं मिला। कोई पैसा नहीं लगा।',success:'विकास वाला आजीवन अनलॉक चालू हो गया।',
  error:'अनुरोध पूरा नहीं हुआ। कनेक्शन जाँचकर फिर कोशिश करें।',offline:'ऑफ़लाइन — इस खाते का सहेजा हुआ विकास अनलॉक दिख रहा है।',disabled:'RevenueCat और स्टोर जुड़ने तक असली ख़रीद उपलब्ध नहीं है।',
  privacy:'गोपनीयता और डेटा',back:'गेम पर वापस'};
const hinglish:Copy={title:'Ek unlock. Har party.',sub:'Aaj ke aur future ke saare premium packs ka lifetime access. Subscription nahi. Ads nahi.',
  mock:'DEVELOPMENT PURCHASE MOCK',explain:'RevenueCat connected nahi hai. Yeh sirf local development server par account unlock simulate karta hai. Paise nahi lagte aur store receipt nahi banti.',
  free:'Saare bundled starter games free rahenge.',price:'Koi charge nahi — development simulation',buy:'Lifetime unlock simulate karo',restore:'Development unlock restore karo',active:'Lifetime unlock active hai',signin:'Aage badhne ke liye sign in',optional:'Sirf purchase, restore ya party save karne ke liye account chahiye. Khelne ke liye kabhi nahi.',
  confirmTitle:'Unlock simulate karein?',confirmBody:'Aapke development account par sirf practice ka lifetime unlock save hoga. Yeh store purchase nahi hai.',confirm:'Unlock simulate karo',
  restored:'Server se development unlock restore ho gaya.',none:'Is account ka unlock nahi mila. Koi charge nahi hua.',success:'Development lifetime unlock active ho gaya.',
  error:'Request poori nahi hui. Connection check karke phir try karo.',offline:'Offline — is account ka cached development unlock dikh raha hai.',disabled:'RevenueCat aur stores configure hone tak real purchase available nahi hai.',
  privacy:'Privacy aur data',back:'Games par waapas'};
export const premiumCopy=(lang:AppLang):Copy=>isRegionalUiLang(lang)?translateFor(lang,en):(({en,hi,hinglish} as Record<string,Copy>)[lang]??en);
