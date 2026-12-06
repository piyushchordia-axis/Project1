import type { Href } from 'expo-router';
import type { Lang } from '@party-night/engine';
import type { AppLang } from '@party-night/content';
import { REGIONAL_UI_LANGS, translateFor } from '@party-night/tokens/src/regional';

export const ADV_IDS = ['mafia', 'poker', 'teenpatti', 'parcel', 'freeze'] as const;
export type AdvId = typeof ADV_IDS[number];
export const isAdvId = (id: string): id is AdvId => (ADV_IDS as readonly string[]).includes(id);
export const ROOM_ONLY = ['mlt', 'wyr', 'ttal', 'quiz', 'npat', 'draw', 'tambola', 'jhootha', 'punchline', 'kitna'];
export const advHref = (id: string, page: 'howto' | 'setup' | 'play') => `/advanced/${id}/${page}` as unknown as Href;
export const roomHref = (id: string) => `/room?game=${id}` as unknown as Href;

/** Theme worlds for the advanced games. */
export const WORLD = {
  noir: { bg: '#12070A', orbA: '#8E1028', orbB: '#3A0B14', accent: '#E0314F', soft: '#F2B8C2', card: 'rgba(224,49,79,0.08)' },
  felt: { bg: '#07251A', orbA: '#0F5A3C', orbB: '#E5B94E', accent: '#E5B94E', soft: '#F6E3A8', card: 'rgba(229,185,78,0.08)' },
  disco: { bg: '#100B1E', orbA: '#FF2BD6', orbB: '#F59E0B', accent: '#F59E0B', soft: '#FFD9A0', card: 'rgba(245,158,11,0.08)' },
} as const;
export const worldOf = (id: AdvId) => (id === 'mafia' ? WORLD.noir : id === 'poker' || id === 'teenpatti' ? WORLD.felt : WORLD.disco);

interface G { name: string; tag: string; steps: [string, string, string] }
export interface AdvUI {
  howto: string; skip: string; next: string; toSetup: string; setup: string; rules: string; players: string; range: (a: number, b: number) => string;
  contentLang: string; level: string; levels: Record<'family' | 'friends', string>; packCount: (n: number) => string; emptyPack: string;
  start: string; rounds: string; seconds: string; langNames: Record<Lang, string>;
  roomTag: string; openRoom: string; resume: string;
  // mafia
  mafiaCount: string; doctor: string; detective: string; jester: string; jesterSub: string; dayLength: string; tooManyRoles: string;
  passTo: (n: string) => string; onlyYou: string; hold: string; release: string; seen: string; peekFirst: string;
  roles: Record<string, string>; team: string; check: (who: string, ans: string) => string; isMafia: string; notMafia: string;
  nightTitle: string; nightPick: string; lockIn: string; lockedHold: string; locked: string; passOn: string; cancel: string;
  dayTitle: string; discuss: string; voteNow: string; voteTitle: string; votePick: string; castVote: string; castCount: (a: number, b: number) => string;
  alive: (n: number) => string; outTag: string; notAllowed: string;
  say: { night: string; killed: (n: string) => string; safe: string; voted: (n: string) => string; tie: string; vote: string };
  lastNight: string; lastVote: string;
  // tracker
  buyIn: string; boot: string; blinds: string; small: string; big: string; addLevel: string; levelN: (n: number) => string;
  pointsOnly: string; startHand: string; endNight: string; endBody: string; endYes: string; settleFirst: string;
  stack: string; inPot: string; contribute: string; fold: string; seenTag: string; markSeen: string; show: string; topUp: string;
  folded: string; pots: string; pot: (i: number) => string; settle: string; pickWinners: string; split: string; confirmSettle: string;
  eligible: string; handN: (n: number) => string; blindAt: (s: number, b: number) => string; chaal: (n: number) => string; amount: string; net: string;
  // music
  startMusic: string; dancing: string; stopsAnytime: string; stopped: string; forfeit: string; whoHeld: string; whoOut: string; markOut: string;
  // shared
  quit: string; quitBody: string; quitYes: string; results: string; winner: string; playAgain: string; backHub: string; added: string; pts: string;
  roundOf: (r: number, n: number) => string;
  games: Record<AdvId, G>;
}

const en: AdvUI = {
  howto: 'How to play', skip: 'Skip', next: 'Next', toSetup: 'Set up the game', setup: 'Game setup', rules: 'Rules', players: 'Who is playing',
  range: (a, b) => `${a}–${b} players`, contentLang: 'Card language', level: 'Card level', levels: { family: 'Family', friends: 'Friends' },
  packCount: n => `${n} cards in this pack`, emptyPack: 'No cards here yet. Try another language or level.', start: 'Start game', rounds: 'Rounds', seconds: 'Seconds',
  langNames: { en: 'English', hi: 'हिन्दी', hinglish: 'Hinglish' }, roomTag: 'Room', openRoom: 'Open a room', resume: 'Resume',
  mafiaCount: 'Mafia', doctor: 'Doctor', detective: 'Detective', jester: 'Jester', jesterSub: 'Wins only if voted out', dayLength: 'Day discussion (s)',
  tooManyRoles: 'Too many special roles for this table', passTo: n => `Pass to ${n}`, onlyYou: 'Only you look. Everyone else, eyes closed.',
  hold: 'Press & hold to peek', release: 'Let go to hide', seen: 'Seen it — pass on', peekFirst: 'Peek first',
  roles: { mafia: 'Mafia', doctor: 'Doctor', detective: 'Detective', jester: 'Jester', villager: 'Villager' }, team: 'Your crew',
  check: (w, a) => `${w}: ${a}`, isMafia: 'Mafia', notMafia: 'Not Mafia',
  nightTitle: 'Night', nightPick: 'Pick someone. Everyone taps — nobody can tell who matters.', lockIn: 'Lock in', lockedHold: 'Hold to confirm', locked: 'Locked in',
  passOn: 'Done — pass on', cancel: 'Back', dayTitle: 'Day', discuss: 'Talk it out. Who looks guilty?', voteNow: 'Vote now', voteTitle: 'Secret vote',
  votePick: 'Who should leave the village?', castVote: 'Cast vote', castCount: (a, b) => `${a} of ${b} done`, alive: n => `${n} alive`, outTag: 'out',
  notAllowed: 'That choice isn’t allowed for you. Pick again.',
  say: { night: 'Night falls. Everyone, close your eyes. Pass the phone in turn.', killed: n => `Morning. ${n} did not survive the night.`, safe: 'Morning. Everyone survived the night.', voted: n => `The village has spoken. ${n} is out.`, tie: 'The vote is tied. Nobody leaves.', vote: 'Time to vote. Pass the phone, one by one.' },
  lastNight: 'Last night', lastVote: 'Last vote',
  buyIn: 'Starting points', boot: 'Boot', blinds: 'Blind levels', small: 'Small', big: 'Big', addLevel: 'Add level', levelN: n => `Level ${n}`,
  pointsOnly: 'Tracker only — points, no cards, no money.', startHand: 'Start hand', endNight: 'Finish tracker', endBody: 'Final points become everyone’s net for tonight.', endYes: 'Finish',
  settleFirst: 'Settle the pot first', stack: 'Stack', inPot: 'In', contribute: 'Add to pot', fold: 'Fold', seenTag: 'seen', markSeen: 'Seen', show: 'Show', topUp: 'Top up',
  folded: 'folded', pots: 'Pots', pot: i => (i === 0 ? 'Main pot' : `Side pot ${i}`), settle: 'Settle hand', pickWinners: 'Who takes each pot? Tap more than one to split.',
  split: 'split', confirmSettle: 'Pay out', eligible: 'eligible', handN: n => `Hand ${n}`, blindAt: (s, b) => `Blinds ${s}/${b}`, chaal: n => `Min chaal ${n}`, amount: 'Amount', net: 'Net',
  startMusic: 'Start the music', dancing: 'Music on. Keep moving.', stopsAnytime: 'It stops when it wants.', stopped: 'Music stopped!', forfeit: 'Forfeit',
  whoHeld: 'Who was holding the parcel?', whoOut: 'Who was last to freeze?', markOut: 'Out',
  quit: 'End this game?', quitBody: 'Nobody scores for an unfinished game.', quitYes: 'End game', results: 'Results', winner: 'Winner', playAgain: 'Play again',
  backHub: 'Back to hub', added: 'Added to tonight’s score', pts: 'pts', roundOf: (r, n) => `Round ${r} of ${n}`,
  games: {
    mafia: { name: 'Mafia', tag: 'The village sleeps. Someone doesn’t.', steps: ['Pass the phone. Each player privately learns a role.', 'At night everyone picks someone in private — Mafia hunt, Doctor saves, Detective checks.', 'By day, talk, then vote in secret. Catch every Mafia, or they take over.'] },
    poker: { name: 'Poker tracker', tag: 'Your cards. Our maths.', steps: ['Use real cards. The phone tracks points only.', 'Add bets, folds and blinds as you play. Side pots are worked out for you.', 'Pick winners per pot. Finish to log everyone’s net points.'] },
    teenpatti: { name: 'Teen Patti tracker', tag: 'Boot, chaal, show — tracked.', steps: ['Use real cards. Boot goes in automatically.', 'Mark seen players — their minimum chaal doubles. Fold or call a show with two left.', 'Pick the winner, settle, and deal again. Finish to log net points.'] },
    parcel: { name: 'Passing the Parcel', tag: 'Pass it. Pray it’s not you.', steps: ['Start the music and pass something around the circle.', 'It stops at a random moment. No timer, no peeking.', 'Whoever holds it does the forfeit shown.'] },
    freeze: { name: 'Musical Freeze', tag: 'Dance. Freeze. Don’t wobble.', steps: ['Start the music and dance.', 'It stops at a random moment — freeze instantly.', 'Last to freeze is out. Last one standing wins.'] },
  },
};

const hi: AdvUI = {
  howto: 'कैसे खेलें', skip: 'छोड़ें', next: 'आगे', toSetup: 'गेम सेट करें', setup: 'गेम सेटअप', rules: 'नियम', players: 'कौन खेल रहा है',
  range: (a, b) => `${a}–${b} खिलाड़ी`, contentLang: 'कार्ड की भाषा', level: 'कार्ड का स्तर', levels: { family: 'परिवार', friends: 'दोस्त' },
  packCount: n => `इस पैक में ${n} कार्ड`, emptyPack: 'यहाँ अभी कार्ड नहीं हैं। दूसरी भाषा या स्तर चुनें।', start: 'गेम शुरू करें', rounds: 'राउंड', seconds: 'सेकंड',
  langNames: { en: 'English', hi: 'हिन्दी', hinglish: 'Hinglish' }, roomTag: 'रूम', openRoom: 'रूम खोलें', resume: 'जारी रखें',
  mafiaCount: 'माफ़िया', doctor: 'डॉक्टर', detective: 'जासूस', jester: 'जोकर', jesterSub: 'सिर्फ़ वोट से बाहर होने पर जीतता है', dayLength: 'दिन की बहस (सेकंड)',
  tooManyRoles: 'इस टेबल के लिए ख़ास किरदार ज़्यादा हैं', passTo: n => `${n} को दें`, onlyYou: 'सिर्फ़ आप देखें। बाकी आँखें बंद।',
  hold: 'देखने के लिए दबाकर रखें', release: 'छिपाने के लिए छोड़ें', seen: 'देख लिया — आगे दें', peekFirst: 'पहले देखें',
  roles: { mafia: 'माफ़िया', doctor: 'डॉक्टर', detective: 'जासूस', jester: 'जोकर', villager: 'गाँववाला' }, team: 'आपके साथी',
  check: (w, a) => `${w}: ${a}`, isMafia: 'माफ़िया', notMafia: 'माफ़िया नहीं',
  nightTitle: 'रात', nightPick: 'किसी को चुनें। सब टैप करते हैं — कोई नहीं जान पाएगा किसका चुनाव मायने रखता है।', lockIn: 'पक्का करें', lockedHold: 'पुष्टि के लिए दबाएँ', locked: 'पक्का हो गया',
  passOn: 'हो गया — आगे दें', cancel: 'वापस', dayTitle: 'दिन', discuss: 'बात करें। कौन दोषी लगता है?', voteNow: 'अब वोट', voteTitle: 'गुप्त वोट',
  votePick: 'गाँव से किसे निकालें?', castVote: 'वोट दें', castCount: (a, b) => `${b} में से ${a}`, alive: n => `${n} ज़िंदा`, outTag: 'बाहर',
  notAllowed: 'यह चुनाव आपके लिए मना है। फिर चुनें।',
  say: { night: 'रात हो गई। सब आँखें बंद करें। बारी-बारी फ़ोन आगे दें।', killed: n => `सुबह हो गई। ${n} रात नहीं बच पाए।`, safe: 'सुबह हो गई। रात में सब बच गए।', voted: n => `गाँव ने फ़ैसला किया। ${n} बाहर।`, tie: 'वोट बराबर। कोई बाहर नहीं।', vote: 'वोट का समय। एक-एक करके फ़ोन दें।' },
  lastNight: 'पिछली रात', lastVote: 'पिछला वोट',
  buyIn: 'शुरुआती अंक', boot: 'बूट', blinds: 'ब्लाइंड स्तर', small: 'छोटा', big: 'बड़ा', addLevel: 'स्तर जोड़ें', levelN: n => `स्तर ${n}`,
  pointsOnly: 'सिर्फ़ ट्रैकर — अंक, न कार्ड, न पैसे।', startHand: 'हाथ शुरू करें', endNight: 'ट्रैकर ख़त्म', endBody: 'आख़िरी अंक आज रात सबके नेट बनेंगे।', endYes: 'ख़त्म',
  settleFirst: 'पहले पॉट निपटाएँ', stack: 'स्टैक', inPot: 'पॉट में', contribute: 'पॉट में डालें', fold: 'फ़ोल्ड', seenTag: 'देखा', markSeen: 'देखा', show: 'शो', topUp: 'टॉप अप',
  folded: 'फ़ोल्ड', pots: 'पॉट', pot: i => (i === 0 ? 'मुख्य पॉट' : `साइड पॉट ${i}`), settle: 'हाथ निपटाएँ', pickWinners: 'हर पॉट कौन जीता? बाँटने के लिए कई चुनें।',
  split: 'बँटा', confirmSettle: 'बाँट दें', eligible: 'योग्य', handN: n => `हाथ ${n}`, blindAt: (s, b) => `ब्लाइंड ${s}/${b}`, chaal: n => `कम से कम चाल ${n}`, amount: 'अंक', net: 'नेट',
  startMusic: 'संगीत चालू करें', dancing: 'संगीत चालू। चलते रहो।', stopsAnytime: 'जब चाहे रुकेगा।', stopped: 'संगीत रुका!', forfeit: 'सज़ा',
  whoHeld: 'पार्सल किसके पास था?', whoOut: 'सबसे आख़िर में कौन रुका?', markOut: 'बाहर',
  quit: 'यह गेम ख़त्म करें?', quitBody: 'अधूरे गेम के अंक नहीं मिलते।', quitYes: 'गेम ख़त्म करें', results: 'नतीजे', winner: 'विजेता', playAgain: 'फिर से खेलें',
  backHub: 'हब पर लौटें', added: 'आज रात के स्कोर में जुड़ गया', pts: 'अंक', roundOf: (r, n) => `राउंड ${r} / ${n}`,
  games: {
    mafia: { name: 'माफ़िया', tag: 'गाँव सोता है। कोई नहीं सोता।', steps: ['फ़ोन घुमाएँ। हर कोई चुपके से अपना किरदार जाने।', 'रात में सब चुपके से किसी को चुनें — माफ़िया शिकार, डॉक्टर बचाव, जासूस जाँच।', 'दिन में बहस, फिर गुप्त वोट। सारे माफ़िया पकड़ो, वरना वे जीतेंगे।'] },
    poker: { name: 'पोकर ट्रैकर', tag: 'पत्ते आपके। हिसाब हमारा।', steps: ['असली पत्ते इस्तेमाल करें। फ़ोन सिर्फ़ अंक गिनता है।', 'दाँव, फ़ोल्ड और ब्लाइंड जोड़ते चलें। साइड पॉट अपने आप बनते हैं।', 'हर पॉट का विजेता चुनें। ख़त्म पर सबके नेट अंक जुड़ते हैं।'] },
    teenpatti: { name: 'तीन पत्ती ट्रैकर', tag: 'बूट, चाल, शो — सब दर्ज।', steps: ['असली पत्ते इस्तेमाल करें। बूट अपने आप पड़ता है।', 'देखे हुए खिलाड़ी चिह्नित करें — उनकी चाल दुगनी। दो बचें तो शो।', 'विजेता चुनें, निपटाएँ, फिर बाँटें। ख़त्म पर नेट अंक।'] },
    parcel: { name: 'पासिंग द पार्सल', tag: 'आगे दो। दुआ करो, तुम न हो।', steps: ['संगीत चालू करें और कुछ घेरे में घुमाएँ।', 'यह किसी भी पल रुकेगा। न टाइमर, न झाँकना।', 'जिसके पास हो, वह दिखाई गई सज़ा करे।'] },
    freeze: { name: 'म्यूज़िकल फ़्रीज़', tag: 'नाचो। रुको। हिलो मत।', steps: ['संगीत चालू करें और नाचें।', 'यह किसी भी पल रुकेगा — तुरंत जम जाएँ।', 'सबसे आख़िर में जमने वाला बाहर। आख़िरी बचा जीतेगा।'] },
  },
};

const hinglish: AdvUI = {
  ...en,
  howto: 'Kaise khelein', skip: 'Skip karo', next: 'Aage', toSetup: 'Game set karo', players: 'Kaun khel raha hai', range: (a, b) => `${a}–${b} log`,
  contentLang: 'Card ki bhasha', level: 'Card level', packCount: n => `Is pack mein ${n} cards`, emptyPack: 'Yahan abhi cards nahi. Doosri bhasha ya level chuno.',
  start: 'Game shuru', resume: 'Resume karo', openRoom: 'Room kholo', jesterSub: 'Sirf vote se bahar hone pe jeetta hai', dayLength: 'Din ki behes (s)',
  tooManyRoles: 'Is table ke liye special roles zyada hain', passTo: n => `${n} ko do`, onlyYou: 'Sirf tum dekho. Baaki aankhein band.',
  hold: 'Dabaa ke rakho, dekho', release: 'Chhodo toh chhup jaayega', seen: 'Dekh liya — aage do', peekFirst: 'Pehle dekho',
  roles: { mafia: 'Mafia', doctor: 'Doctor', detective: 'Detective', jester: 'Jester', villager: 'Gaonwala' }, team: 'Tumhare saathi',
  notMafia: 'Mafia nahi', nightTitle: 'Raat', nightPick: 'Kisi ko chuno. Sab tap karte hain — koi nahi jaanega kiska choice matter karta hai.',
  lockIn: 'Lock karo', lockedHold: 'Confirm ke liye dabao', locked: 'Lock ho gaya', passOn: 'Ho gaya — aage do', cancel: 'Wapas', dayTitle: 'Din',
  discuss: 'Baat karo. Kaun guilty lagta hai?', voteNow: 'Ab vote', voteTitle: 'Secret vote', votePick: 'Gaon se kisko nikaalein?', castVote: 'Vote do',
  castCount: (a, b) => `${a} / ${b} ho gaye`, alive: n => `${n} zinda`, notAllowed: 'Yeh choice tumhare liye allowed nahi. Phir chuno.',
  say: { night: 'Raat ho gayi. Sab aankhein band karo. Baari baari phone aage do.', killed: n => `Subah ho gayi. ${n} raat nahi bach paaye.`, safe: 'Subah ho gayi. Raat mein sab bach gaye.', voted: n => `Gaon ne faisla kiya. ${n} bahar.`, tie: 'Vote barabar. Koi bahar nahi.', vote: 'Vote ka time. Ek ek karke phone do.' },
  lastNight: 'Pichhli raat', lastVote: 'Pichhla vote', buyIn: 'Starting points', pointsOnly: 'Sirf tracker — points, na cards, na paise.',
  startHand: 'Haath shuru', endNight: 'Tracker khatam', endBody: 'Final points aaj raat sabka net banenge.', endYes: 'Khatam', settleFirst: 'Pehle pot settle karo',
  contribute: 'Pot mein daalo', pickWinners: 'Har pot kaun jeeta? Split ke liye zyada chuno.', confirmSettle: 'Baant do', chaal: n => `Min chaal ${n}`,
  startMusic: 'Music chalu karo', dancing: 'Music on. Chalte raho.', stopsAnytime: 'Jab chahe rukega.', stopped: 'Music ruka!', forfeit: 'Saza',
  whoHeld: 'Parcel kiske paas tha?', whoOut: 'Sabse last mein kaun ruka?', markOut: 'Bahar',
  quit: 'Game khatam karein?', quitBody: 'Adhoore game ke points nahi milte.', quitYes: 'Khatam karo', winner: 'Jeeta', playAgain: 'Phir se khelo',
  backHub: 'Hub pe wapas', added: 'Aaj raat ke score mein jud gaya', roundOf: (r, n) => `Round ${r} / ${n}`,
  games: {
    mafia: { name: 'Mafia', tag: 'Gaon sota hai. Koi nahi sota.', steps: ['Phone ghumao. Har koi chupke se apna role jaane.', 'Raat mein sab chupke se kisi ko chunein — Mafia shikaar, Doctor bachaav, Detective check.', 'Din mein behes, phir secret vote. Saare Mafia pakdo, warna woh jeetenge.'] },
    poker: { name: 'Poker tracker', tag: 'Patte tumhare. Hisaab humara.', steps: ['Asli patte use karo. Phone sirf points ginta hai.', 'Bets, folds, blinds add karte jao. Side pots apne aap.', 'Har pot ka winner chuno. Finish pe sabke net points.'] },
    teenpatti: { name: 'Teen Patti tracker', tag: 'Boot, chaal, show — sab track.', steps: ['Asli patte use karo. Boot apne aap padta hai.', 'Seen players mark karo — unki chaal double. Do bache toh show.', 'Winner chuno, settle karo, phir baanto. Finish pe net points.'] },
    parcel: { name: 'Passing the Parcel', tag: 'Aage do. Dua karo tum na ho.', steps: ['Music chalu karo aur kuch circle mein ghumao.', 'Kabhi bhi rukega. Na timer, na jhaankna.', 'Jiske paas ho, woh saza kare.'] },
    freeze: { name: 'Musical Freeze', tag: 'Naacho. Ruko. Hilo mat.', steps: ['Music chalu karo aur naacho.', 'Kabhi bhi rukega — turant jam jao.', 'Last mein jamne wala bahar. Aakhri bacha jeeta.'] },
  },
};

const BASE_ADV: Record<Lang, AdvUI> = { en, hi, hinglish };
export const ADV_UI = { ...BASE_ADV, ...Object.fromEntries(REGIONAL_UI_LANGS.map(l => [l, translateFor(l, en)])) } as Record<AppLang, AdvUI>;
export const advUI = (l: AppLang) => ADV_UI[l] ?? en;
