import { REGIONAL_GAME_IDS, regionalRows, SUPPLY_IDS, type SupplyId } from './party';
import { REGIONAL_LANGS, type AppLang, type Pack, type RegionalLang } from './schema';

/** Regional Imposter word packs (family level). Rows are `word|hint|category`. */
export const regionalImposterPacks: Pack[] = REGIONAL_LANGS.map(lang => ({
  id: `imposter-family-${lang}`, gameId: 'imposter', lang, tier: 'free', level: 'family', version: 1,
  reviewStatus: 'needs native review',
  items: regionalRows(lang, 'imposter').map((row, i) => {
    const [word, hint, category] = row.split('|');
    return { id: `${lang}-f${String(i + 1).padStart(2, '0')}`, word: word!, hint: hint!, category: category!, reviewStatus: 'needs native review' as const };
  }),
}));

export interface ReviewEntry { packId: string; gameId: string; lang: RegionalLang; items: number; status: 'needs native review' }
/**
 * Exact list of machine-written packs awaiting a native-speaker pass.
 * Nothing here has been human reviewed. Remove an entry only after sign-off.
 */
export const NATIVE_REVIEW_LIST: ReviewEntry[] = REGIONAL_LANGS.flatMap(lang =>
  REGIONAL_GAME_IDS.map(gameId => ({ packId: `${gameId}-family-${lang}`, gameId, lang, items: regionalRows(lang, gameId).length, status: 'needs native review' as const })));

/** What a native reviewer must check for every pack in NATIVE_REVIEW_LIST. */
export const NATIVE_REVIEW_CHECKLIST = [
  'Spelling, script and conjuncts render correctly in the selected font.',
  'Words are everyday vocabulary a family across ages would know.',
  'Imposter hints point at the word without giving it away; categories are correct.',
  'Mat Bolna banned words are the five most obvious clues and are not the card word itself.',
  'Truth or Dare stays kind and family-safe: no body shaming, no danger, no alcohol, nothing humiliating.',
  'Never Have I Ever lines read naturally in the negative form used by native speakers.',
  'Film titles for Dumb Charades are spelled the way local posters spell them.',
  'No item is a literal translation that sounds odd; replace it with a local equivalent.',
  'Nothing is offensive to any caste, religion, region, gender or body type.',
  'Reviewer name and date are recorded before the needs native review tag is removed.',
] as const;

type L8 = Record<AppLang, string>;
const l8 = (en: string, hi: string, hinglish: string, mr: string, gu: string, ta: string, te: string, bn: string): L8 => ({ en, hi, hinglish, mr, gu, ta, te, bn });
/** Localised names for Ek Minute supplies, used by the "what do you have at home" filter. */
export const SUPPLY_LABELS: Record<SupplyId, L8> = {
  cups: l8('Plastic or paper cups', 'प्लास्टिक/काग़ज़ के कप', 'Plastic/paper cups', 'प्लास्टिक/कागदी कप', 'પ્લાસ્ટિક/કાગળના કપ', 'பிளாஸ்டிக்/காகிதக் கோப்பைகள்', 'ప్లాస్టిక్/పేపర్ కప్పులు', 'প্লাস্টিক/কাগজের কাপ'),
  coins: l8('Coins', 'सिक्के', 'Sikke', 'नाणी', 'સિક્કા', 'நாணயங்கள்', 'నాణేలు', 'কয়েন'),
  spoon: l8('Spoon', 'चम्मच', 'Chammach', 'चमचा', 'ચમચી', 'கரண்டி', 'చెంచా', 'চামচ'),
  plates: l8('Plates', 'प्लेटें', 'Plates', 'ताटं', 'થાળી', 'தட்டுகள்', 'ప్లేట్లు', 'থালা'),
  paper: l8('Paper', 'काग़ज़', 'Kaagaz', 'कागद', 'કાગળ', 'காகிதம்', 'కాగితం', 'কাগজ'),
  balloon: l8('Balloons', 'गुब्बारे', 'Balloons', 'फुगे', 'ફુગ્ગા', 'பலூன்கள்', 'బెలూన్లు', 'বেলুন'),
  cards: l8('Playing cards', 'ताश', 'Taash', 'पत्ते', 'પત્તાં', 'சீட்டுக்கட்டு', 'పేకముక్కలు', 'তাস'),
  bottle: l8('Plastic bottle', 'प्लास्टिक की बोतल', 'Plastic bottle', 'प्लास्टिकची बाटली', 'પ્લાસ્ટિકની બોટલ', 'பிளாஸ்டிக் பாட்டில்', 'ప్లాస్టిక్ సీసా', 'প্লাস্টিকের বোতল'),
  books: l8('Books', 'किताबें', 'Kitaabein', 'पुस्तकं', 'પુસ્તકો', 'புத்தகங்கள்', 'పుస్తకాలు', 'বই'),
  straws: l8('Straws', 'स्ट्रॉ', 'Straws', 'स्ट्रॉ', 'સ્ટ્રો', 'உறிஞ்சுகுழல்', 'స్ట్రాలు', 'স্ট্র'),
  pasta: l8('Dry pasta', 'सूखा पास्ता', 'Sookha pasta', 'कोरडा पास्ता', 'સૂકા પાસ્તા', 'உலர் பாஸ்தா', 'పొడి పాస్తా', 'শুকনো পাস্তা'),
  socks: l8('Socks', 'मोज़े', 'Moze', 'मोजे', 'મોજાં', 'காலுறைகள்', 'సాక్సులు', 'মোজা'),
  pens: l8('Pens', 'पेन', 'Pen', 'पेन', 'પેન', 'பேனாக்கள்', 'పెన్నులు', 'কলম'),
  pingpong: l8('Ping-pong ball', 'पिंग-पोंग गेंद', 'Ping-pong ball', 'पिंग-पाँग चेंडू', 'પિંગ-પોંગ દડો', 'பிங்-பாங் பந்து', 'పింగ్-పాంగ్ బంతి', 'পিং-পং বল'),
  cotton: l8('Cotton balls', 'रुई के गोले', 'Rui ke gole', 'कापसाचे बोळे', 'રૂના પૂમડાં', 'பஞ்சு உருண்டைகள்', 'దూది ఉండలు', 'তুলোর বল'),
  bands: l8('Rubber or hair bands', 'रबर बैंड', 'Rubber band', 'रबर बँड', 'રબર બેન્ડ', 'ரப்பர் பேண்ட்', 'రబ్బర్ బ్యాండ్లు', 'রাবার ব্যান্ড'),
  tissue: l8('Toilet paper roll', 'टॉयलेट पेपर रोल', 'Toilet paper roll', 'टॉयलेट पेपर रोल', 'ટોઇલેટ પેપર રોલ', 'டிஷ்யூ ரோல்', 'టిష్యూ రోల్', 'টিস্যু রোল'),
  basket: l8('Basket', 'टोकरी', 'Tokri', 'टोपली', 'ટોપલી', 'கூடை', 'బుట్ట', 'ঝুড়ি'),
  pillow: l8('Pillow', 'तकिया', 'Takiya', 'उशी', 'ઓશીકું', 'தலையணை', 'దిండు', 'বালিশ'),
  clips: l8('Paper clips', 'पेपर क्लिप', 'Paper clips', 'पेपर क्लिप', 'પેપર ક્લિપ', 'காகிதக் கிளிப்', 'పేపర్ క్లిప్పులు', 'পেপার ক্লিপ'),
};
export const supplyLabel = (id: string, lang: AppLang) => SUPPLY_LABELS[id as SupplyId]?.[lang] ?? SUPPLY_LABELS[id as SupplyId]?.en ?? id;
export { SUPPLY_IDS };
