import { useSyncExternalStore } from 'react';
import { M7_GAMES } from './m7-catalog';

import { REGIONAL_UI_LANGS, isRegionalUiLang, loadRegionalDict, onRegionalChange, regionalVersion, translateFor, trLoose, trPhrase } from '../../../../packages/tokens/src/regional-core';

export type UiLang = 'en' | 'hi' | 'hinglish' | 'mr' | 'gu' | 'ta' | 'te' | 'bn';
export const UI_LANGS: UiLang[] = ['en', 'hi', 'hinglish', 'mr', 'gu', 'ta', 'te', 'bn'];
export const UI_LANG_LABEL: Record<UiLang, string> = { en: 'English', hi: 'हिन्दी', hinglish: 'Hinglish', mr: 'मराठी', gu: 'ગુજરાતી', ta: 'தமிழ்', te: 'తెలుగు', bn: 'বাংলা' };
const BCP47: Record<UiLang, string> = { en: 'en-IN', hi: 'hi-IN', hinglish: 'hi-Latn', mr: 'mr-IN', gu: 'gu-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN' };
const isUiLang = (v: unknown): v is UiLang => typeof v === 'string' && (UI_LANGS as string[]).includes(v);
const KEY = 'pn-ui-lang';

export const EN_STRINGS_SRC = {
  tagline: 'Join from your phone. No account, just a room code.',
  joinRoom: 'Join a room', createRoom: 'Host a new room', roomCode: 'Room code', yourName: 'Your name',
  pickAvatar: 'Pick your face', join: 'Join', create: 'Create room', yourRooms: 'Your rooms on this phone',
  resume: 'Resume', leave: 'Leave', leaveConfirm: 'Forget this seat on this phone? The room keeps your spot, but you will need to join again.',
  cancel: 'Cancel', confirm: 'Yes, forget', or: 'or', lobby: 'Lobby', players: 'Players', host: 'Host', you: 'you',
  away: 'away', makeHost: 'Make host', handoverConfirm: 'Hand host controls to', invite: 'Invite friends',
  copyLink: 'Copy link', copied: 'Copied', share: 'Share', chooseGame: 'Pick a game', contentLang: 'Content language',
  seconds: 'Timer (sec)', rounds: 'Rounds', detective: 'Add a detective', start: 'Start game',
  needPlayers: 'Needs', playersShort: 'players', endGame: 'End game', endConfirm: 'End this game for everyone? No points are saved for unfinished games.',
  waitingHost: 'Waiting for the host to start a game', lateJoin: 'A game is on. You will be dealt into the next one.',
  buzzer: 'Buzzer', buzz: 'BUZZ', buzzedFirst: 'buzzed first', resetBuzzer: 'Reset buzzer', buzzerReady: 'First tap wins',
  leaderboard: 'Room scoreboard', noScores: 'No finished games yet. Points land here once a round ends.',
  total: 'Total', game: 'Game', holdToSee: 'Hold to see your secret', releaseHide: 'Release to hide',
  gotIt: 'Seen it, pass on', yourTurnCheck: 'Your turn to check your role', waitingFor: 'Waiting for',
  toCheck: 'to check privately', clueTurn: 'Clue from', nextClue: 'Next clue', discussion: 'Discuss',
  startVote: 'Start voting', voteFor: 'Who is it?', votesCast: 'votes in', yourVote: 'Your vote',
  guessWord: 'Guess the word', submit: 'Submit', results: 'Results', winner: 'Winner', winners: 'Winners',
  imposters: 'Imposters', thePlayers: 'Players', theWord: 'The word was', caught: 'Caught',
  accuse: 'Accuse', youAreSpy: 'Guess the place', timeUp: 'Time up', declareTimeout: 'Call time',
  mantriPick: 'Mantri, find the Chor', next: 'Next round', roles: 'Roles', imOut: 'I got winked',
  outList: 'Out', chooseTD: 'Truth or dare?', truth: 'Truth', dare: 'Dare', done: 'Done', skip: 'Skip',
  iHave: 'I have', haveCount: 'have', startRound: 'Start round', turnOf: 'Turn', round: 'Round',
  table: 'Table view', tableHint: 'Shared screen mode. Secrets never show here.', live: 'Live', reconnecting: 'Reconnecting',
  offline: 'Offline', offlineHint: 'You are offline. Your seat is saved; we will reconnect automatically.',
  retry: 'Retry', roomGone: 'This room could not be found or has expired.', seatInvalid: 'This phone’s seat is no longer valid for this room.',
  backHome: 'Back home', noSeat: 'You are not in this room yet', loadError: 'Could not reach the room',
  uiLang: 'App language', notFound: 'Nothing at this address', nameTaken: 'That name is already in use',
  secretRole: 'Your role', place: 'Place', category: 'Category', hint: 'Hint', word: 'Word', score: 'Score',
  points: 'pts', confirmGeneric: 'Confirm', nobody: 'Nobody yet', timer: 'Timer',
} as const;
const en = EN_STRINGS_SRC;
export type Key = keyof typeof en;

const hi: Partial<Record<Key, string>> = {
  tagline: 'फ़ोन से जुड़िए। कोई अकाउंट नहीं, बस रूम कोड।', joinRoom: 'रूम में जुड़ें', createRoom: 'नया रूम बनाएं', roomCode: 'रूम कोड',
  yourName: 'आपका नाम', pickAvatar: 'अपना चेहरा चुनें', join: 'जुड़ें', create: 'रूम बनाएं', yourRooms: 'इस फ़ोन पर आपके रूम',
  resume: 'वापस जाएं', leave: 'छोड़ें', leaveConfirm: 'इस फ़ोन से यह सीट भूल जाएं? दोबारा जुड़ना होगा।', cancel: 'रद्द करें', confirm: 'हाँ, भूल जाएं',
  or: 'या', lobby: 'लॉबी', players: 'खिलाड़ी', host: 'होस्ट', you: 'आप', away: 'दूर', makeHost: 'होस्ट बनाएं', handoverConfirm: 'होस्ट कंट्रोल दें',
  invite: 'दोस्तों को बुलाएं', copyLink: 'लिंक कॉपी करें', copied: 'कॉपी हुआ', share: 'शेयर', chooseGame: 'खेल चुनें', contentLang: 'खेल की भाषा',
  seconds: 'टाइमर (सेकंड)', rounds: 'राउंड', detective: 'जासूस जोड़ें', start: 'खेल शुरू करें', needPlayers: 'चाहिए', playersShort: 'खिलाड़ी',
  endGame: 'खेल खत्म करें', endConfirm: 'सबके लिए खेल खत्म करें? अधूरे खेल के अंक नहीं जुड़ते।', waitingHost: 'होस्ट के खेल शुरू करने का इंतज़ार',
  lateJoin: 'खेल चल रहा है। अगले खेल में आप शामिल होंगे।', buzzer: 'बज़र', buzz: 'बज़', buzzedFirst: 'ने पहले दबाया', resetBuzzer: 'बज़र रीसेट',
  buzzerReady: 'जो पहले दबाए, वो जीते', leaderboard: 'रूम स्कोरबोर्ड', noScores: 'अभी कोई खेल पूरा नहीं हुआ।', total: 'कुल', game: 'खेल',
  holdToSee: 'अपना राज़ देखने के लिए दबाए रखें', releaseHide: 'छोड़ते ही छिप जाएगा', gotIt: 'देख लिया, आगे बढ़ाएं', yourTurnCheck: 'आपकी बारी, चुपके से देखें',
  waitingFor: 'इंतज़ार', toCheck: 'चुपके से देख रहे हैं', clueTurn: 'सुराग', nextClue: 'अगला सुराग', discussion: 'चर्चा', startVote: 'वोटिंग शुरू',
  voteFor: 'कौन है?', votesCast: 'वोट पड़े', yourVote: 'आपका वोट', guessWord: 'शब्द बताइए', submit: 'भेजें', results: 'नतीजे', winner: 'विजेता',
  winners: 'विजेता', imposters: 'इम्पोस्टर', thePlayers: 'खिलाड़ी', theWord: 'शब्द था', caught: 'पकड़े गए', accuse: 'इल्ज़ाम लगाएं',
  youAreSpy: 'जगह का अंदाज़ा लगाएं', timeUp: 'समय खत्म', declareTimeout: 'समय घोषित करें', mantriPick: 'मंत्री, चोर को पकड़ो',
  next: 'अगला राउंड', roles: 'भूमिकाएं', imOut: 'मुझे आँख मारी गई', outList: 'बाहर', chooseTD: 'सच या हिम्मत?', truth: 'सच', dare: 'हिम्मत',
  done: 'हो गया', skip: 'छोड़ें', iHave: 'मैंने किया है', haveCount: 'ने किया है', startRound: 'राउंड शुरू', turnOf: 'बारी', round: 'राउंड',
  table: 'टेबल व्यू', tableHint: 'साझा स्क्रीन। यहाँ राज़ कभी नहीं दिखते।', live: 'लाइव', reconnecting: 'फिर से जुड़ रहे हैं', offline: 'ऑफ़लाइन',
  offlineHint: 'आप ऑफ़लाइन हैं। आपकी सीट सुरक्षित है।', retry: 'फिर कोशिश करें', roomGone: 'यह रूम नहीं मिला या खत्म हो गया।',
  seatInvalid: 'इस फ़ोन की सीट अब मान्य नहीं है।', backHome: 'होम पर जाएं', noSeat: 'आप अभी इस रूम में नहीं हैं', loadError: 'रूम तक नहीं पहुँच सके',
  uiLang: 'ऐप की भाषा', notFound: 'यहाँ कुछ नहीं है', secretRole: 'आपकी भूमिका', place: 'जगह', category: 'श्रेणी', hint: 'संकेत', word: 'शब्द',
  score: 'अंक', points: 'अंक', confirmGeneric: 'पक्का करें', nobody: 'अभी कोई नहीं', timer: 'टाइमर',
};


const hinglish: Partial<Record<Key, string>> = {
  tagline: 'Phone se join karo. Koi account nahi, bas room code.', joinRoom: 'Room join karo', createRoom: 'Naya room banao',
  yourName: 'Tumhara naam', pickAvatar: 'Apna chehra chuno', create: 'Room banao', yourRooms: 'Is phone pe tumhare rooms',
  resume: 'Wapas jao', leave: 'Chhodo', leaveConfirm: 'Is phone se seat bhool jaayein? Dobara join karna padega.', confirm: 'Haan, bhool jao',
  invite: 'Doston ko bulao', chooseGame: 'Game chuno', contentLang: 'Game ki bhasha', start: 'Game shuru karo', endGame: 'Game khatam karo',
  endConfirm: 'Sabke liye game khatam? Adhoore game ke points nahi milte.', waitingHost: 'Host ke game shuru karne ka wait',
  lateJoin: 'Game chal raha hai. Agle game mein tum shamil hoge.', buzzedFirst: 'ne pehle buzz kiya', buzzerReady: 'Pehle dabao, jeeto',
  noScores: 'Abhi koi game poora nahi hua.', holdToSee: 'Apna raaz dekhne ke liye daba ke rakho', releaseHide: 'Chhodte hi chhup jayega',
  gotIt: 'Dekh liya, aage badhao', yourTurnCheck: 'Tumhari baari, chupke se dekho', toCheck: 'chupke se dekh rahe hain',
  voteFor: 'Kaun hai?', guessWord: 'Word guess karo', youAreSpy: 'Jagah guess karo', mantriPick: 'Mantri, chor pakdo',
  imOut: 'Mujhe wink mila', chooseTD: 'Truth ya dare?', iHave: 'Maine kiya hai', offlineHint: 'Tum offline ho. Seat safe hai, hum khud reconnect karenge.',
  roomGone: 'Room nahi mila ya expire ho gaya.', seatInvalid: 'Is phone ki seat ab valid nahi hai.', noSeat: 'Tum abhi is room mein nahi ho',
  loadError: 'Room tak nahi pahunch paaye', uiLang: 'App ki bhasha', tableHint: 'Shared screen. Yahan raaz kabhi nahi dikhte.',
};

const base: Partial<Record<UiLang, Partial<Record<Key, string>>>> = { en, hi, hinglish };
const regionalMemo = new Map<UiLang, { v: number; d: Partial<Record<Key, string>> }>();
/** Core strings for a language; regional ones are derived from the lazily loaded dictionary (English until it arrives). */
function dictFor(l: UiLang): Partial<Record<Key, string>> {
  const b = base[l]; if (b) return b;
  if (!isRegionalUiLang(l)) return en;
  const v = regionalVersion(), hit = regionalMemo.get(l);
  if (hit && hit.v === v) return hit.d;
  const d = translateFor(l, en); regionalMemo.set(l, { v, d }); return d;
}
/** Fetch the selected regional dictionary only when that language is chosen (separate chunk). */
function ensureLang(l: UiLang) { if (isRegionalUiLang(l)) void loadRegionalDict(l).catch(() => undefined); }

let current: UiLang = (() => {
  try { const v = localStorage.getItem(KEY); if (isUiLang(v)) return v; } catch { /* storage blocked */ }
  return 'en';
})();
const subs = new Set<() => void>();
ensureLang(current);
onRegionalChange(() => subs.forEach(f => f()));
export function setUiLang(l: UiLang) {
  current = l; ensureLang(l); try { localStorage.setItem(KEY, l); } catch { /* storage blocked */ }
  document.documentElement.lang = BCP47[l];
  subs.forEach(f => f());
}
export function useT() {
  const snap = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => `${current}|${regionalVersion()}`);
  const lang = snap.slice(0, snap.indexOf('|')) as UiLang;
  const t = (k: Key) => dictFor(lang)[k] ?? en[k];
  return { t, lang };
}

/** Inline tri-lingual string for game UI: tr(en, hi, hinglish). */
export function useTr() {
  const { lang } = useT();
  return (en: string, hi: string, hing?: string) => (lang === 'hi' ? hi : lang === 'hinglish' ? (hing ?? en) : trLoose(lang, en));
}

/** Game info text in every UI language; regional entries come from the shared phrase dictionaries. */
export type Tri = Record<UiLang, string>;
/** Regional entries are getters so they resolve against whichever dictionary has loaded. */
export const tri = (en: string, hi: string, hinglish = en): Tri => {
  const o = { en, hi, hinglish } as Tri;
  for (const l of REGIONAL_UI_LANGS) Object.defineProperty(o, l, { get: () => trPhrase(l, en), enumerable: true });
  return o;
};
export type GameFamily = 'secret' | 'social' | 'quiz' | 'table' | 'writing' | 'expansion';
export interface GameInfo { id: string; family: GameFamily; min: number; max: number; name: Tri; blurb: Tri; rules: Tri; timer?: [number, number, number]; rounds?: [number, number, number] }
export const GAMES: GameInfo[] = [
  { id: 'imposter', family: 'secret', min: 3, max: 15, name: tri('Imposter', 'इम्पोस्टर'), blurb: tri('Everyone gets the word but one.', 'एक को छोड़ सबको शब्द मिलता है।', 'Ek ko chhod sabko word milta hai.'), rules: tri('Check your word privately. Give one clue each, discuss, then vote. If the imposter is caught, they get one guess at the word.', 'चुपके से शब्द देखें। एक-एक सुराग दें, चर्चा करें, फिर वोट। पकड़ा गया इम्पोस्टर शब्द का एक अंदाज़ा लगा सकता है।', 'Chupke se word dekho. Ek-ek clue do, discuss karo, phir vote. Pakda gaya imposter ek baar word guess kar sakta hai.'), timer: [30, 600, 120] },
  { id: 'jasoos', family: 'secret', min: 3, max: 12, name: tri('Jasoos', 'जासूस'), blurb: tri('One spy. Everyone else knows the place.', 'एक जासूस, बाकी सब जगह जानते हैं।', 'Ek jasoos, baaki sab jagah jaante hain.'), rules: tri('Ask questions, nominate a suspect, then everyone votes privately. More than half must agree; ties/rejections resume the original clock. The spy can guess anytime.', 'सवाल पूछें, संदिग्ध चुनें, फिर सभी निजी वोट दें। आधे से ज़्यादा की सहमति ज़रूरी है; बराबरी या असहमति पर पुरानी घड़ी चलती रहेगी। जासूस कभी भी जगह बूझ सकता है।', 'Sawaal poochho, suspect chuno, phir sab private vote dein. Aadhe se zyada ki haan chahiye; tie ya rejection par purana timer jaari. Jasoos kabhi bhi jagah guess kare.'), timer: [60, 900, 300] },
  { id: 'rmcs', family: 'secret', min: 4, max: 4, name: tri('Raja Mantri Chor Sipahi', 'राजा मंत्री चोर सिपाही'), blurb: tri('The chit classic for exactly four.', 'चार खिलाड़ियों का पुराना खेल।', 'Chaar logon ka chit classic.'), rules: tri('Raja shows himself. Mantri must find the Chor. Right guess keeps Mantri’s points; wrong gives them to Chor.', 'राजा सामने आता है। मंत्री को चोर पकड़ना है। सही तो अंक मंत्री के, गलत तो चोर के।', 'Raja saamne aata hai. Mantri chor pakde. Sahi toh points Mantri ke, galat toh Chor ke.'), rounds: [1, 10, 3] },
  { id: 'wink', family: 'secret', min: 6, max: 20, name: tri('Wink Murder', 'विंक मर्डर'), blurb: tri('A killer winks. Catch them first.', 'कातिल आँख मारता है। पहले पकड़ो।', 'Killer wink karta hai. Pehle pakdo.'), rules: tri('The killer winks to eliminate. If winked, tap out. A wrong accusation puts you out.', 'कातिल आँख मारकर बाहर करता है। आँख मिली तो बाहर टैप करें। गलत इल्ज़ाम पर आप बाहर।', 'Killer wink karke out karta hai. Wink mila toh out tap karo. Galat accuse pe tum out.') },
  { id: 'mafia', family: 'secret', min: 6, max: 20, name: tri('Mafia', 'माफ़िया'), blurb: tri('Night kills, day trials.', 'रात में वार, दिन में मुक़दमा।', 'Raat ko vaar, din mein trial.'), rules: tri('Every living player picks a night target so nobody can tell who acts. Mafia kill, the doctor saves, the detective checks. By day, discuss and vote someone out.', 'हर जीवित खिलाड़ी रात में किसी को चुनता है ताकि कोई पहचान न सके। माफ़िया मारते हैं, डॉक्टर बचाता है, जासूस जाँचता है। दिन में वोट से किसी को बाहर करें।', 'Har zinda player raat ko kisi ko chunta hai taaki pata na chale. Mafia maarte, doctor bachata, detective check karta. Din mein vote se out karo.'), timer: [30, 600, 180] },
  { id: 'tod', family: 'social', min: 2, max: 20, name: tri('Truth or Dare', 'सच या हिम्मत', 'Truth ya Dare'), blurb: tri('Pick your poison, one turn each.', 'हर बारी, अपना चुनाव।', 'Har baari, apni choice.'), rules: tri('On your turn choose truth or dare. Do it for a point, or skip.', 'अपनी बारी पर सच या हिम्मत चुनें। करें तो एक अंक, या छोड़ें।', 'Apni baari pe truth ya dare chuno. Karo toh ek point, ya skip.'), rounds: [1, 5, 1] },
  { id: 'nhie', family: 'social', min: 2, max: 20, name: tri('Never Have I Ever', 'मैंने कभी नहीं'), blurb: tri('Confess with a tap.', 'एक टैप में कबूल करें।', 'Ek tap mein confess karo.'), rules: tri('Read the line aloud. Everyone who has done it taps “I have”.', 'पंक्ति पढ़ें। जिसने किया है वो “मैंने किया है” दबाए।', 'Line padho. Jisne kiya hai woh “Maine kiya hai” dabaye.'), rounds: [1, 5, 1] },
  { id: 'mlt', family: 'social', min: 3, max: 20, name: tri('Most Likely To', 'सबसे ज़्यादा कौन'), blurb: tri('Anonymous votes, public roast.', 'गुप्त वोट, खुली खिंचाई।', 'Secret vote, khuli khinchai.'), rules: tri('Vote for the friend who fits. Only the totals are shown, never who voted. Top pick gets the points.', 'जो सबसे फिट हो उसे वोट दें। सिर्फ़ गिनती दिखती है, किसने दिया कभी नहीं।', 'Jo sabse fit ho usse vote do. Sirf ginti dikhti hai, kisne diya kabhi nahi.'), timer: [10, 120, 30], rounds: [1, 20, 5] },
  { id: 'wyr', family: 'social', min: 3, max: 20, name: tri('Would You Rather', 'तुम क्या चुनोगे', 'Would You Rather'), blurb: tri('Two options, live split.', 'दो विकल्प, सीधा बँटवारा।', 'Do options, live split.'), rules: tri('Pick one side before time runs out. Watch the room split live.', 'समय खत्म होने से पहले एक चुनें। कमरा कैसे बँटा, देखें।', 'Time khatam hone se pehle ek chuno. Room ka split live dekho.'), timer: [10, 120, 20], rounds: [1, 20, 5] },
  { id: 'ttal', family: 'social', min: 3, max: 20, name: tri('Two Truths and a Lie', 'दो सच एक झूठ'), blurb: tri('Spot the fib.', 'झूठ पकड़ो।', 'Jhooth pakdo.'), rules: tri('The speaker writes three lines and marks the lie. Everyone else votes. Catch it for 10; fool them for 2 each.', 'बोलने वाला तीन बातें लिखता है और झूठ चुनता है। बाकी वोट करते हैं। पकड़ो तो 10, बेवकूफ़ बनाओ तो हर एक पर 2।', 'Speaker teen lines likhta hai aur jhooth mark karta hai. Baaki vote. Pakdo toh 10, bewakoof banao toh har ek pe 2.'), timer: [15, 180, 45], rounds: [1, 20, 1] },
  { id: 'quiz', family: 'quiz', min: 2, max: 20, name: tri('Quiz', 'क्विज़'), blurb: tri('Faster right answers score more.', 'जल्दी सही जवाब, ज़्यादा अंक।', 'Jaldi sahi jawab, zyada points.'), rules: tri('Pick one of four. Answers lock instantly. Correct answers score 100 plus a speed bonus up to 900.', 'चार में से एक चुनें। जवाब तुरंत लॉक। सही पर 100 और तेज़ी पर 900 तक बोनस।', 'Chaar mein se ek chuno. Jawab turant lock. Sahi pe 100 plus speed bonus 900 tak.'), timer: [5, 60, 20], rounds: [1, 30, 10] },
  { id: 'npat', family: 'quiz', min: 2, max: 20, name: tri('Name Place Animal Thing', 'नाम जगह जानवर चीज़'), blurb: tri('One letter, four answers.', 'एक अक्षर, चार जवाब।', 'Ek akshar, chaar jawab.'), rules: tri('Fill all four with the letter. Unique answers get 10, shared 5. Majority veto removes an answer.', 'अक्षर से चारों भरें। अनोखे जवाब 10, एक जैसे 5। बहुमत का वीटो जवाब हटा देता है।', 'Akshar se chaaron bharo. Unique 10, same 5. Majority veto se jawab hat jata hai.'), timer: [30, 300, 90], rounds: [1, 10, 3] },
  { id: 'draw', family: 'quiz', min: 3, max: 20, name: tri('Draw & Guess', 'चित्र बनाओ, पहचानो', 'Draw & Guess'), blurb: tri('One artist, everyone guesses.', 'एक कलाकार, सब अंदाज़ा लगाएं।', 'Ek artist, sab guess karo.'), rules: tri('The artist draws the secret word. Type guesses; correct gets 10 and the artist 5.', 'कलाकार गुप्त शब्द बनाता है। अंदाज़ा लिखें; सही पर 10 और कलाकार को 5।', 'Artist secret word draw karta hai. Guess type karo; sahi pe 10, artist ko 5.'), timer: [20, 180, 80], rounds: [1, 20, 3] },
  { id: 'tambola', family: 'table', min: 2, max: 20, name: tri('Tambola', 'तंबोला'), blurb: tri('Housie with private tickets.', 'अपनी टिकट, साझा बोर्ड।', 'Apni ticket, shared board.'), rules: tri('Host calls numbers. Tap to mark your ticket, then claim Early 5, lines, corners or Full House. Full House ends the game.', 'होस्ट नंबर बोलता है। टिकट पर टैप करें, फिर अर्ली 5, लाइन, कॉर्नर या फुल हाउस क्लेम करें।', 'Host number bolta hai. Ticket pe tap karo, phir Early 5, line, corners ya Full House claim karo.') },
  { id: 'poker', family: 'table', min: 2, max: 20, name: tri('Poker chips', 'पोकर चिप्स', 'Poker chips'), blurb: tri('Chip tracker for real cards.', 'असली पत्तों के लिए चिप हिसाब।', 'Asli patton ke liye chip hisaab.'), rules: tri('Deal real cards at the table. Here you track points: contribute, fold, rebuy. Host settles each pot and side pot.', 'पत्ते असली बाँटें। यहाँ सिर्फ़ अंक: डालें, फोल्ड, रीबाय। होस्ट हर पॉट तय करता है।', 'Patte asli baanto. Yahan sirf points: daalo, fold, rebuy. Host har pot settle karta hai.') },
  { id: 'teenpatti', family: 'table', min: 2, max: 20, name: tri('Teen Patti chips', 'तीन पत्ती चिप्स', 'Teen Patti chips'), blurb: tri('Boot, chaal, seen, show.', 'बूट, चाल, देखी, शो।', 'Boot, chaal, seen, show.'), rules: tri('Boot is collected on start. Blind chaal is at least the boot, seen is double. Call show when two remain.', 'शुरू पर बूट जाता है। अंधी चाल कम से कम बूट, देखी हुई दोगुनी। दो बचें तो शो।', 'Start pe boot jaata hai. Blind chaal kam se kam boot, seen double. Do bache toh show.') },
  { id: 'jhootha', family: 'writing', min: 3, max: 12, name: tri('Jhootha Jawab', 'झूठा जवाब', 'Jhootha Jawab'), blurb: tri('Write a fake. Find the truth.', 'नकली लिखो, असली ढूँढो।', 'Fake likho, asli dhoondho.'), rules: tri('Read the odd fact and write a believable fake answer. Then pick the real one from everyone’s answers—you can’t pick your own. Truth found: 1000. Each friend your fake fools: 500 to each writer of a matching fake. A fake that equals the truth is rejected—write another.', 'अजीब तथ्य पढ़ें और भरोसेमंद नकली जवाब लिखें। फिर सबके जवाबों में असली चुनें—अपना नहीं चुन सकते। सच पकड़ा: 1000। आपका नकली जितनों को फँसाए, हर एक पर 500; एक जैसे नकली के हर लेखक को पूरे अंक। सच जैसा ही जवाब मान्य नहीं—दूसरा लिखें।', 'Ajeeb fact padho aur believable fake jawab likho. Phir sabke jawabon mein asli chuno—apna nahi chun sakte. Sach pakda: 1000. Tumhara fake jitno ko phansaye, har ek pe 500; same fake ke har writer ko poore points. Sach jaisa jawab reject—doosra likho.'), timer: [30, 180, 60], rounds: [1, 10, 3] },
  { id: 'punchline', family: 'writing', min: 3, max: 12, name: tri('Punchline', 'पंचलाइन', 'Punchline'), blurb: tri('Finish the line. Win the room.', 'लाइन पूरी करो, महफ़िल जीतो।', 'Line poori karo, mehfil jeeto.'), rules: tri('Everyone finishes the prompt. Answers appear anonymously; vote for your favourite (not your own). 100 per vote, 200 in the final round. Authors are shown after voting.', 'सब प्रॉम्प्ट पूरा करें। जवाब बिना नाम दिखते हैं; अपना छोड़कर पसंदीदा को वोट दें। हर वोट 100, आख़िरी राउंड में 200। वोट के बाद लेखक दिखते हैं।', 'Sab prompt poora karo. Jawab bina naam dikhte hain; apna chhod ke favourite ko vote do. Har vote 100, final round mein 200. Vote ke baad likhne wale dikhte hain.'), timer: [30, 180, 60], rounds: [1, 10, 3] },
  { id: 'kitna', family: 'writing', min: 3, max: 20, name: tri('Kitna Jaante Ho?', 'कितना जानते हो?', 'Kitna Jaante Ho?'), blurb: tri('How well do you know them?', 'आप उन्हें कितना जानते हैं?', 'Tum unhe kitna jaante ho?'), rules: tri('Pick one star, or two partners for couple and bride–groom. Stars answer privately, then everyone guesses. 100 per exact match; case, punctuation and spaces are ignored, but spelling must match. Two partners allow up to 200. No AI matching.', 'एक स्टार चुनें, या कपल और दूल्हा–दुल्हन के लिए दोनों साथी। स्टार चुपके से जवाब देते हैं, फिर सब अंदाज़ा लगाते हैं। हर सटीक मिलान पर 100; बड़े-छोटे अक्षर, विरामचिह्न और स्पेस का फ़र्क माफ़, पर वर्तनी मिलनी चाहिए। दो साथी हों तो 200 तक। AI मिलान नहीं।', 'Ek star chuno, ya couple aur dulha–dulhan ke liye dono partners. Stars chupke se jawab dete hain, phir sab guess karte hain. Har exact match pe 100; case, punctuation aur spaces maaf, par spelling match honi chahiye. Do partners toh 200 tak. AI matching nahi.'), timer: [20, 180, 45], rounds: [1, 5, 5] },
];
GAMES.push(...M7_GAMES);
/** Tri fields exist for en/hi/hinglish; regional UIs show the English (romanised) game name. */
export const triLang = (l: UiLang): UiLang => l;
/** Pick a {en,hi,hinglish} copy object; regional languages deep-translate the English. */
export function pickCopy<T>(copy: { en: T; hi: T; hinglish: T }, lang: UiLang): T {
  if (lang === 'hi' || lang === 'hinglish') return copy[lang];
  return isRegionalUiLang(lang) ? translateFor(lang, copy.en) : copy.en;
}
export function gameName(id: string, lang: UiLang) { return GAMES.find(g => g.id === id)?.name[triLang(lang)] ?? id; }
