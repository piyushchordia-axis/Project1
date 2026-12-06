import { pickCopy } from '@/lib/tx';

/** Phone re-entry copy. Regional languages use machine text (review). */
const en = {
  title: 'Phone sign-in',
  entry: 'Sign in with phone',
  entryBody: 'Use the same guest profile as the web party page. Your number is verified on our page and never stored in this app.',
  open: 'Phone sign-in / Use guest profile',
  loading: 'Opening the secure sign-in page',
  failed: 'The sign-in page could not load. Check your connection and retry.',
  exchange: 'Finishing sign-in',
  exchangeFailed: 'Sign-in could not be finished. The code may have expired. Start again.',
  retry: 'Retry',
  web: 'Phone sign-in opens inside the Party Night app on your phone. On the web, use the guest profile page directly.',
  kids: 'Sign-in is hidden while Kids party is on.',
  busyGame: 'A game is still in progress. Finish or end the current game before signing in.',
  blocked: 'That link is outside Party Night and was not opened.',
};
type PhoneCopy = typeof en;
const hi: PhoneCopy = {
  title: 'फ़ोन से साइन-इन',
  entry: 'फ़ोन से साइन-इन करें',
  entryBody: 'वेब पार्टी पेज वाली ही गेस्ट प्रोफ़ाइल इस्तेमाल करें। आपका नंबर हमारे पेज पर सत्यापित होता है और इस ऐप में कभी सेव नहीं होता।',
  open: 'फ़ोन साइन-इन / गेस्ट प्रोफ़ाइल',
  loading: 'सुरक्षित साइन-इन पेज खुल रहा है',
  failed: 'साइन-इन पेज लोड नहीं हुआ। कनेक्शन जाँचें और फिर कोशिश करें।',
  exchange: 'साइन-इन पूरा हो रहा है',
  exchangeFailed: 'साइन-इन पूरा नहीं हुआ। कोड की समय-सीमा खत्म हो सकती है। फिर से शुरू करें।',
  retry: 'फिर कोशिश करें',
  web: 'फ़ोन साइन-इन आपके फ़ोन पर Party Night ऐप में खुलता है। वेब पर सीधे गेस्ट प्रोफ़ाइल पेज इस्तेमाल करें।',
  kids: 'बच्चों की पार्टी चालू होने पर साइन-इन छिपा रहता है।',
  busyGame: 'एक गेम अभी चल रहा है। साइन-इन से पहले उसे पूरा करें या खत्म करें।',
  blocked: 'यह लिंक Party Night से बाहर है, इसलिए नहीं खोला गया।',
};
const hinglish: PhoneCopy = {
  title: 'Phone sign-in',
  entry: 'Phone se sign-in karo',
  entryBody: 'Web party page wali hi guest profile use karo. Aapka number hamare page pe verify hota hai, is app mein kabhi save nahi hota.',
  open: 'Phone sign-in / Guest profile',
  loading: 'Secure sign-in page khul raha hai',
  failed: 'Sign-in page load nahi hua. Connection check karke retry karo.',
  exchange: 'Sign-in poora ho raha hai',
  exchangeFailed: 'Sign-in poora nahi hua. Code expire ho gaya hoga. Phir se shuru karo.',
  retry: 'Retry',
  web: 'Phone sign-in aapke phone pe Party Night app mein khulta hai. Web pe seedha guest profile page use karo.',
  kids: 'Kids party on hone pe sign-in chhupa rehta hai.',
  busyGame: 'Ek game abhi chal raha hai. Sign-in se pehle use poora ya khatam karo.',
  blocked: 'Ye link Party Night ke bahar hai, isliye nahi khola.',
};
export const phoneCopy = (lang: string): PhoneCopy => pickCopy({ en, hi, hinglish }, lang);
