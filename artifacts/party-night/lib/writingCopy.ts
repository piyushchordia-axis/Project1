import type { AwardId } from '@party-night/engine';
import { REGIONAL_LANGS, type AppLang } from '@party-night/content';
import { isRegionalUiLang, trLoose, trPhrase } from '@party-night/tokens/src/regional';

/** Room-only writing games added in Milestone 6. All free. */
export const WRITING_IDS = ['jhootha', 'punchline', 'kitna'] as const;
export type WritingId = typeof WRITING_IDS[number];
export const isWritingId = (id: string): id is WritingId => (WRITING_IDS as readonly string[]).includes(id);

type T3 = Record<AppLang, string>;
/** Regional values come from each language's phrase table, keyed by the English source. */
const t3 = (en: string, hi: string, hinglish = en): T3 => ({ en, hi, hinglish, ...Object.fromEntries(REGIONAL_LANGS.map(l => [l, trPhrase(l, en)])) } as T3);
/** Pick for the three base languages, phrase table for regional ones. */
const picker = (lang: AppLang) => (en: string, hi: string, hinglish = en) => isRegionalUiLang(lang) ? trLoose(lang, en) : lang === 'hi' ? hi : lang === 'hinglish' ? hinglish : en;

export const WRITING_TEXT: Record<WritingId, { name: T3; tag: T3; steps: [T3, T3, T3] }> = {
  jhootha: {
    name: t3('Jhootha Jawab', 'झूठा जवाब'), tag: t3('Write a fake. Find the truth.', 'नकली लिखो, असली ढूँढो।', 'Fake likho, asli dhoondho.'),
    steps: [
      t3('Everyone reads an odd fact and writes a believable fake answer on their phone.', 'सब एक अजीब तथ्य पढ़ते हैं और फ़ोन पर भरोसेमंद नकली जवाब लिखते हैं।', 'Sab ek ajeeb fact padhte hain aur phone pe believable fake jawab likhte hain.'),
      t3('All answers appear without names. Pick the real one—you can’t pick your own.', 'सारे जवाब बिना नाम दिखते हैं। असली चुनें—अपना नहीं चुन सकते।', 'Saare jawab bina naam dikhte hain. Asli chuno—apna nahi chun sakte.'),
      t3('Truth found: 1000. Each friend your fake fools: 500. Identical fakes share credit.', 'सच पकड़ा: 1000। आपका नकली जितनों को फँसाए, हर एक पर 500। एक जैसे नकली में सबको श्रेय।', 'Sach pakda: 1000. Fake jitno ko phansaye, har ek pe 500. Same fakes mein sabko credit.'),
    ],
  },
  punchline: {
    name: t3('Punchline', 'पंचलाइन'), tag: t3('Finish the line. Win the room.', 'लाइन पूरी करो, महफ़िल जीतो।', 'Line poori karo, mehfil jeeto.'),
    steps: [
      t3('Everyone finishes the same prompt in secret.', 'सब चुपके से एक ही प्रॉम्प्ट पूरा करते हैं।', 'Sab chupke se ek hi prompt poora karte hain.'),
      t3('Vote for the funniest answer—not your own. Names stay hidden until the reveal.', 'सबसे मज़ेदार जवाब को वोट दें—अपना नहीं। खुलासे तक नाम छिपे रहते हैं।', 'Sabse funny jawab ko vote do—apna nahi. Reveal tak naam chhupe rehte hain.'),
      t3('100 per vote, 200 per vote in the final round.', 'हर वोट 100, आख़िरी राउंड में हर वोट 200।', 'Har vote 100, final round mein har vote 200.'),
    ],
  },
  kitna: {
    name: t3('Kitna Jaante Ho?', 'कितना जानते हो?'), tag: t3('How well do you know them?', 'आप उन्हें कितना जानते हैं?', 'Tum unhe kitna jaante ho?'),
    steps: [
      t3('The host picks an occasion and the star—or both partners for couple and bride–groom.', 'होस्ट मौक़ा और स्टार चुनता है—कपल या दूल्हा–दुल्हन में दोनों साथी।', 'Host occasion aur star chunta hai—couple ya dulha–dulhan mein dono partners.'),
      t3('Stars answer privately, then everyone else guesses on their phones.', 'स्टार चुपके से जवाब देते हैं, फिर बाकी फ़ोन पर अंदाज़ा लगाते हैं।', 'Stars chupke se jawab dete hain, phir baaki phone pe guess karte hain.'),
      t3('100 per exact match (case and spacing forgiven). Two partners: up to 200.', 'हर सटीक मिलान पर 100 (अक्षर/स्पेस का फ़र्क माफ़)। दो साथी: 200 तक।', 'Har exact match pe 100 (case/space maaf). Do partners: 200 tak.'),
    ],
  },
};

export function writingName(id: string, lang: AppLang): string | null {
  return isWritingId(id) ? WRITING_TEXT[id].name[lang] : null;
}

export function roomExtras(lang: AppLang) {
  const pick = picker(lang);
  return {
    howTo: pick('How to play', 'कैसे खेलें', 'Kaise khelein'),
    free: pick('Free · room game · 3+ phones', 'मुफ़्त · रूम गेम · 3+ फ़ोन', 'Free · room game · 3+ phones'),
    tvTitle: pick('Show on TV', 'टीवी पर दिखाएँ', 'TV pe dikhao'),
    tvBody: pick('Open this link in the TV or laptop browser. It shows the lobby, timers, reveals and scores—never secrets. Nothing is cast automatically.', 'यह लिंक टीवी या लैपटॉप ब्राउज़र में खोलें। इसमें लॉबी, टाइमर, खुलासे और स्कोर दिखते हैं—कोई राज़ नहीं। कुछ भी अपने-आप कास्ट नहीं होता।', 'Yeh link TV ya laptop browser mein kholo. Lobby, timer, reveals aur scores dikhte hain—koi secret nahi. Kuch bhi auto-cast nahi hota.'),
    tvOpen: pick('Open TV link', 'टीवी लिंक खोलें', 'TV link kholo'),
    tvShare: pick('Share TV link', 'टीवी लिंक भेजें', 'TV link bhejo'),
    tvCode: pick('Room code', 'रूम कोड', 'Room code'),
  };
}

export function recapCopy(lang: AppLang) {
  const pick = picker(lang);
  const awards: Record<AwardId, string> = {
    party_mvp: pick('Party MVP', 'पार्टी MVP', 'Party MVP'),
    best_liar: pick('Best liar', 'सबसे बढ़िया झूठा', 'Best jhootha'),
    most_suspicious: pick('Most suspicious', 'सबसे ज़्यादा शक', 'Sabse zyada shaq'),
    quiz_champ: pick('Quiz champ', 'क्विज़ चैंपियन', 'Quiz champ'),
    charades_star: pick('Charades star', 'डम्ब शराड्स स्टार', 'Charades star'),
  };
  return {
    awards,
    title: pick('Tonight’s recap', 'आज रात की झलक', 'Aaj raat ka recap'),
    sub: pick('A share card made on this phone. Only first names and emojis appear.', 'इसी फ़ोन पर बना शेयर कार्ड। सिर्फ़ पहला नाम और इमोजी दिखते हैं।', 'Isi phone pe bana share card. Sirf first name aur emoji dikhte hain.'),
    games: (n: number) => pick(`${n} ${n === 1 ? 'game' : 'games'} played`, `${n} खेल खेले`, `${n} games khele`),
    party: pick('Party Night', 'पार्टी नाइट', 'Party Night'),
    player: pick('Player', 'खिलाड़ी', 'Player'),
    story: pick('Story 9:16', 'स्टोरी 9:16', 'Story 9:16'),
    square: pick('Square 1:1', 'चौकोर 1:1', 'Square 1:1'),
    addPhoto: pick('Add group photo', 'ग्रुप फ़ोटो जोड़ें', 'Group photo jodo'),
    removePhoto: pick('Remove photo', 'फ़ोटो हटाएँ', 'Photo hatao'),
    photoNote: pick('Your photo stays on this device until you share the recap. It is not uploaded to Party Night or synced.', 'कार्ड शेयर करने तक फ़ोटो इसी डिवाइस पर रहती है। पार्टी नाइट के सर्वर पर अपलोड या सिंक नहीं होती।', 'Recap share karne tak photo isi device pe rehti hai. Party Night par upload ya sync nahi hoti.'),
    photoDenied: pick('Photo access was denied. You can allow it in Settings, or share without a photo.', 'फ़ोटो की अनुमति नहीं मिली। सेटिंग्स में अनुमति दें, या बिना फ़ोटो शेयर करें।', 'Photo permission nahi mili. Settings mein allow karo, ya bina photo share karo.'),
    share: pick('Share image', 'इमेज शेयर करें', 'Image share karo'),
    sharing: pick('Preparing…', 'तैयार हो रहा है…', 'Taiyaar ho raha hai…'),
    shareUnavailable: pick('Sharing isn’t available on this device.', 'इस डिवाइस पर शेयर उपलब्ध नहीं है।', 'Is device pe share available nahi hai.'),
    shareFailed: pick('Couldn’t create or share the image. Please try again.', 'इमेज बनाने या शेयर करने में दिक्कत आई। फिर कोशिश करें।', 'Image banaane ya share karne mein dikkat aayi. Phir try karo.'),
    webOnly: pick('Image sharing works in the Party Night app on your phone (Expo Go). This web preview can’t create the PNG.', 'इमेज शेयर फ़ोन पर पार्टी नाइट ऐप (Expo Go) में चलता है। यह वेब प्रीव्यू PNG नहीं बना सकता।', 'Image share phone pe Party Night app (Expo Go) mein chalta hai. Yeh web preview PNG nahi bana sakta.'),
    linkLabel: pick('Download link (optional, https)', 'डाउनलोड लिंक (वैकल्पिक, https)', 'Download link (optional, https)'),
    linkHint: pick('Only kept while this screen is open.', 'सिर्फ़ इस स्क्रीन के खुले रहने तक।', 'Sirf jab tak yeh screen khuli hai.'),
    linkUnset: pick('Get Party Night · link coming soon', 'पार्टी नाइट पाएँ · लिंक जल्द', 'Party Night lo · link jald'),
    footer: pick('Made with Party Night', 'पार्टी नाइट पर बना', 'Party Night pe bana'),
    emptyTitle: pick('No games yet tonight', 'आज रात अभी कोई खेल नहीं', 'Aaj raat abhi koi game nahi'),
    emptyBody: pick('Finish a game and your recap will appear here.', 'एक खेल पूरा करें, झलक यहाँ दिखेगी।', 'Ek game khatam karo, recap yahan dikhega.'),
    noAwards: pick('No awards yet—play a round with points.', 'अभी कोई अवॉर्ड नहीं—अंकों वाला राउंड खेलें।', 'Abhi koi award nahi—points wala round khelo.'),
    open: pick('Share tonight’s recap', 'आज रात की झलक शेयर करें', 'Aaj raat ka recap share karo'),
    back: pick('Back', 'वापस', 'Waapas'),
    crew: pick('Tonight’s crew', 'आज की टोली', 'Aaj ki toli'),
  };
}
