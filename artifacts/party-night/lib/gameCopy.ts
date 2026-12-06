import type { Href } from 'expo-router';
import type { Lang } from '@party-night/engine';
import type { AppLang } from '@party-night/content';
import { REGIONAL_UI_LANGS, translateFor } from '@party-night/tokens/src/regional';

/** Party games shipped in Milestone 2 (plus Imposter, which has its own routes). */
export const PARTY_IDS = ['jasoos', 'rmcs', 'wink', 'charades', 'sarpephone', 'matbolna', 'emoji', 'antakshari', 'dhamaka', 'tod', 'nhie', 'hotseat'] as const;
export type PartyId = typeof PARTY_IDS[number];
export const isPartyId = (id: string): id is PartyId => (PARTY_IDS as readonly string[]).includes(id);
export const TEAM_GAMES = ['charades', 'matbolna', 'emoji', 'antakshari'];
export const NO_PACK = ['rmcs', 'wink'];
export const gameHref = (id: string, page: 'howto' | 'setup' | 'play') => `/game/${id}/${page}` as unknown as Href;

export const DEFAULTS: Record<PartyId, { seconds: number; rounds: number; timed: boolean }> = {
  jasoos: { seconds: 300, rounds: 1, timed: true }, rmcs: { seconds: 60, rounds: 4, timed: false },
  wink: { seconds: 60, rounds: 1, timed: false }, charades: { seconds: 60, rounds: 1, timed: true },
  sarpephone: { seconds: 60, rounds: 1, timed: true }, matbolna: { seconds: 60, rounds: 1, timed: true },
  emoji: { seconds: 45, rounds: 2, timed: true }, antakshari: { seconds: 20, rounds: 3, timed: true },
  dhamaka: { seconds: 20, rounds: 8, timed: false }, tod: { seconds: 60, rounds: 2, timed: false },
  nhie: { seconds: 60, rounds: 2, timed: false }, hotseat: { seconds: 45, rounds: 1, timed: true },
};

interface GameText { name: string; tag: string; steps: [string, string, string] }
export interface GameUI {
  howto: string; skip: string; nextStep: string; toSetup: string; setup: string; players: string;
  pickPlayers: (min: number, max: number) => string; contentLang: string; langNames: Record<Lang, string>;
  seconds: string; rounds: string; teams: string; teamTap: string; team: (t: string) => string; detective: string; detectiveSub: string;
  lives: string; startGame: string; howtoLink: string; packCount: (n: number) => string; emptyPack: string; needTeams: string;
  passTo: (n: string) => string; onlyYou: string; hold: string; release: string; seenPass: string; peekFirst: string;
  turnOf: (n: string) => string; roundOf: (r: number, n: number) => string; startTurn: string; ready: string;
  correct: string; pass: string; buzz: string; timeLeft: string; timeUp: string;
  quit: string; quitBody: string; quitYes: string;
  results: string; winners: string; playAgain: string; backHub: string; addedTonight: string; pts: string;
  roles: Record<string, string>; place: string; answerWas: string;
  ask: string; guess: string; guessWho: string; guessHint: string; guessInput: string; notAllowed: string; imOutConfirm: string; submitGuess: string; notSpy: string; cancel: string;
  accuse: string; accuseWho: string; accuseBody: (n: string) => string; confirm: string;
  rajaIs: (n: string) => string; mantriPick: (n: string) => string; caught: string; missed: string; nextRound: string; seeResults: string;
  imOut: string; whoOut: string; whoAccuses: string; whoTarget: string; outTag: string; alive: (n: number) => string;
  actorHold: string; banned: string; sensorHint: string; sensorOff: string; downCorrect: string; upPass: string; forehead: string;
  holdAnswer: string; answer: string; theyGotIt: string; sangIt: string; stuck: string; fuse: string; passBomb: string; holding: string; lifeLost: (n: string) => string;
  truth: string; dare: string; choose: string; spinning: string; done: string; skipPrompt: string;
  startPrompts: string; iHave: string; whoHave: string; nobody: string; nextPrompt: string; answered: string;
  games: Record<PartyId, GameText>;
}

const en: GameUI = {
  howto: 'How to play', skip: 'Skip', nextStep: 'Next', toSetup: 'Set up the game', setup: 'Game setup', players: 'Who is playing',
  pickPlayers: (a, b) => (a === b ? `Exactly ${a} players` : `${a}–${b} players`), contentLang: 'Card language',
  langNames: { en: 'English', hi: 'हिन्दी', hinglish: 'Hinglish' }, seconds: 'Seconds per turn', rounds: 'Rounds', teams: 'Teams',
  teamTap: 'Tap a player to switch team', team: t => `Team ${t}`, detective: 'Add a detective', detectiveSub: 'Only the detective may accuse',
  lives: 'Lives each', startGame: 'Start game', howtoLink: 'Rules', packCount: n => `${n} cards in this pack`,
  emptyPack: 'No cards for this language yet. Try another.', needTeams: 'Put players on both teams',
  passTo: n => `Pass to ${n}`, onlyYou: 'Only you look. Everyone else, eyes away.', hold: 'Press & hold to peek', release: 'Let go to hide',
  seenPass: 'Seen it — pass on', peekFirst: 'Peek first', turnOf: n => `${n}'s turn`, roundOf: (r, n) => `Round ${r} of ${n}`,
  startTurn: 'Start the clock', ready: 'Get ready', correct: 'Got it', pass: 'Pass', buzz: 'Buzz! Said it', timeLeft: 'left', timeUp: 'Time!',
  quit: 'End this game?', quitBody: 'Nobody scores for an unfinished game.', quitYes: 'End game',
  results: 'Results', winners: 'Winner', playAgain: 'Play again', backHub: 'Back to hub', addedTonight: 'Added to tonight’s score', pts: 'pts',
  roles: { spy: 'Spy', visitor: 'Visitor', Raja: 'Raja', Mantri: 'Mantri', Chor: 'Chor', Sipahi: 'Sipahi', killer: 'Killer', detective: 'Detective', guest: 'Guest' },
  place: 'Place', answerWas: 'Answer', ask: 'Ask each other questions. Spy, blend in.',
  guess: 'Guess the place', guessWho: 'Who is guessing?', guessHint: 'Only the guesser looks. The app checks quietly.',
  guessInput: 'Type the place', notAllowed: 'That isn’t allowed for you. Hand the phone back.', imOutConfirm: 'Yes, I’m out', submitGuess: 'Lock guess', notSpy: 'Only the spy can guess. Hand the phone back.', cancel: 'Cancel',
  accuse: 'Accuse', accuseWho: 'Who does the table accuse?', accuseBody: n => `Accuse ${n}? This ends the game.`, confirm: 'Confirm',
  rajaIs: n => `${n} is the Raja`, mantriPick: n => `${n} is Mantri — find the Chor`, caught: 'Chor caught', missed: 'Chor escaped',
  nextRound: 'Next round', seeResults: 'See results', imOut: 'I got winked', whoOut: 'Who got winked?', whoAccuses: 'Who is accusing?',
  whoTarget: 'Who is the killer?', outTag: 'out', alive: n => `${n} still in`,
  actorHold: 'Actor: hold to see your word', banned: 'Don’t say', sensorHint: 'Tilt down = got it · Tilt up = pass',
  sensorOff: 'Motion not available — use the buttons', downCorrect: 'Down · Got it', upPass: 'Up · Pass', forehead: 'Phone on forehead, screen out',
  holdAnswer: 'Host: hold to check answer', answer: 'Answer', theyGotIt: 'They got it', sangIt: 'Sang it', stuck: 'Stuck',
  fuse: 'The fuse is hidden. Keep passing.', passBomb: 'Answered — pass it', holding: 'Holding the bomb', lifeLost: n => `${n} lost a life`,
  truth: 'Truth', dare: 'Dare', choose: 'Choose', spinning: 'Picking one…', done: 'Done it', skipPrompt: 'Skip',
  startPrompts: 'First prompt', iHave: 'Tap if you have', whoHave: 'Who has', nobody: 'Nobody yet', nextPrompt: 'Next prompt', answered: 'Answered',
  games: {
    jasoos: { name: 'Jasoos', tag: 'Everyone knows the place. Except one.', steps: ['Pass the phone. Each person privately sees the place and a role — one sees only “Spy”.', 'Ask questions, nominate a suspect, then everyone votes privately. More than half must agree; a tie or rejection resumes the original clock.', 'An approved accusation catches the spy or lets the spy win if wrong. The spy can guess the place anytime; time running out also means a spy win.'] },
    rmcs: { name: 'Raja Mantri Chor Sipahi', tag: 'Four chits. One thief.', steps: ['Four players each privately take a chit.', 'The Raja is revealed. The Mantri must find the Chor among the other two.', 'Raja 1000, Sipahi 500, Mantri 800 if right — otherwise the Chor takes 800.'] },
    wink: { name: 'Wink Murder', tag: 'One wink. You’re dead.', steps: ['Pass the phone. One secret killer, maybe a detective.', 'The killer winks at people. If winked, wait a moment, then mark yourself out.', 'Accuse the killer. Wrong guess and you’re out. Two left — killer wins.'] },
    charades: { name: 'Dumb Charades', tag: 'No talking. Big acting.', steps: ['Split into two teams.', 'The actor holds the card privately to see the movie, then acts it out.', 'Tap Got it or Pass before time runs out. Each hit is a team point.'] },
    sarpephone: { name: 'Sar Pe Phone', tag: 'Word on your head. Friends shouting.', steps: ['Hold the phone on your forehead, screen facing out.', 'Friends describe the word without saying it.', 'Tilt down when you get it, tilt up to pass.'] },
    matbolna: { name: 'Mat Bolna!', tag: 'Describe it. Don’t say those five.', steps: ['Teams take turns. The describer privately sees a word and five banned words.', 'Make your team guess without any banned word.', 'Other team hears a banned word? Hit Buzz — minus one point.'] },
    emoji: { name: 'Emoji Decode', tag: 'Read the faces. Name the film.', steps: ['An emoji puzzle shows for the whole table.', 'The team on turn shouts guesses. The host holds to check the answer.', 'Tap Got it or Pass. Next team, next puzzle.'] },
    antakshari: { name: 'Antakshari', tag: 'Last letter. Next song.', steps: ['A letter or theme appears for the team on turn.', 'Sing any song that fits before the clock ends — your own voices only.', 'The table decides: Sang it or Stuck.'] },
    dhamaka: { name: 'Dhamaka', tag: 'Answer and pass before it blows.', steps: ['A category appears. The holder names something that fits.', 'Then tap pass. The fuse is secret and the ticking speeds up.', 'Holding when it blows? Lose a life. Most lives wins.'] },
    tod: { name: 'Truth or Dare', tag: 'Pick your poison.', steps: ['On your turn, choose Truth or Dare.', 'Do it, or skip — no one is forced.', 'Each one done is a point.'] },
    nhie: { name: 'Never Have I Ever', tag: 'Confess with one tap.', steps: ['A prompt appears for everyone.', 'Anyone who has done it taps their name.', 'Laugh, ask for the story, next prompt.'] },
    hotseat: { name: 'Hot Seat', tag: 'Rapid questions. No thinking.', steps: ['One player sits in the hot seat.', 'Read questions fast. They answer instantly.', 'Answered scores a point. Clock decides the rest.'] },
  },
};

const hi: GameUI = {
  howto: 'कैसे खेलें', skip: 'छोड़ें', nextStep: 'आगे', toSetup: 'गेम सेट करें', setup: 'गेम सेटअप', players: 'कौन खेल रहा है',
  pickPlayers: (a, b) => (a === b ? `ठीक ${a} खिलाड़ी` : `${a}–${b} खिलाड़ी`), contentLang: 'कार्ड की भाषा',
  langNames: { en: 'English', hi: 'हिन्दी', hinglish: 'Hinglish' }, seconds: 'हर बारी के सेकंड', rounds: 'राउंड', teams: 'टीमें',
  teamTap: 'टीम बदलने के लिए खिलाड़ी पर टैप करें', team: t => `टीम ${t}`, detective: 'जासूस जोड़ें', detectiveSub: 'सिर्फ़ जासूस इल्ज़ाम लगा सकता है',
  lives: 'हर किसी की जानें', startGame: 'गेम शुरू करें', howtoLink: 'नियम', packCount: n => `इस पैक में ${n} कार्ड`,
  emptyPack: 'इस भाषा में अभी कार्ड नहीं हैं। दूसरी चुनें।', needTeams: 'दोनों टीमों में खिलाड़ी रखें',
  passTo: n => `${n} को दें`, onlyYou: 'सिर्फ़ आप देखें। बाकी नज़रें हटाएँ।', hold: 'देखने के लिए दबाकर रखें', release: 'छिपाने के लिए छोड़ें',
  seenPass: 'देख लिया — आगे दें', peekFirst: 'पहले देखें', turnOf: n => `${n} की बारी`, roundOf: (r, n) => `राउंड ${r} / ${n}`,
  startTurn: 'घड़ी चालू करें', ready: 'तैयार हो जाइए', correct: 'सही', pass: 'पास', buzz: 'बज़! बोल दिया', timeLeft: 'बाकी', timeUp: 'समय ख़त्म!',
  quit: 'यह गेम ख़त्म करें?', quitBody: 'अधूरे गेम के अंक नहीं मिलते।', quitYes: 'गेम ख़त्म करें',
  results: 'नतीजे', winners: 'विजेता', playAgain: 'फिर से खेलें', backHub: 'हब पर लौटें', addedTonight: 'आज रात के स्कोर में जुड़ गया', pts: 'अंक',
  roles: { spy: 'जासूस', visitor: 'मेहमान', Raja: 'राजा', Mantri: 'मंत्री', Chor: 'चोर', Sipahi: 'सिपाही', killer: 'क़ातिल', detective: 'जासूस', guest: 'मेहमान' },
  place: 'जगह', answerWas: 'जवाब', ask: 'एक-दूसरे से सवाल पूछें। जासूस, घुल-मिल जाओ।',
  guess: 'जगह का अंदाज़ा', guessWho: 'अंदाज़ा कौन लगा रहा है?', guessHint: 'सिर्फ़ वही देखें। ऐप चुपचाप जाँचेगा।',
  guessInput: 'जगह लिखें', notAllowed: 'यह आपके लिए मना है। फ़ोन वापस दें।', imOutConfirm: 'हाँ, मैं बाहर', submitGuess: 'अंदाज़ा पक्का', notSpy: 'सिर्फ़ जासूस अंदाज़ा लगा सकता है। फ़ोन वापस दें।', cancel: 'रद्द करें',
  accuse: 'इल्ज़ाम', accuseWho: 'टेबल किस पर इल्ज़ाम लगाती है?', accuseBody: n => `${n} पर इल्ज़ाम? इससे गेम ख़त्म होगा।`, confirm: 'पक्का',
  rajaIs: n => `${n} राजा है`, mantriPick: n => `${n} मंत्री है — चोर ढूँढो`, caught: 'चोर पकड़ा गया', missed: 'चोर बच निकला',
  nextRound: 'अगला राउंड', seeResults: 'नतीजे देखें', imOut: 'मुझे आँख मारी गई', whoOut: 'किसे आँख मारी गई?', whoAccuses: 'इल्ज़ाम कौन लगा रहा है?',
  whoTarget: 'क़ातिल कौन है?', outTag: 'बाहर', alive: n => `${n} अभी खेल में`,
  actorHold: 'एक्टर: शब्द देखने के लिए दबाए रखें', banned: 'मत बोलना', sensorHint: 'नीचे झुकाएँ = सही · ऊपर = पास',
  sensorOff: 'मोशन उपलब्ध नहीं — बटन इस्तेमाल करें', downCorrect: 'नीचे · सही', upPass: 'ऊपर · पास', forehead: 'फ़ोन माथे पर, स्क्रीन बाहर',
  holdAnswer: 'होस्ट: जवाब देखने के लिए दबाएँ', answer: 'जवाब', theyGotIt: 'बूझ लिया', sangIt: 'गा दिया', stuck: 'अटक गए',
  fuse: 'फ़्यूज़ छिपा है। पास करते रहो।', passBomb: 'जवाब दिया — पास', holding: 'बम इसके पास', lifeLost: n => `${n} की एक जान गई`,
  truth: 'सच', dare: 'हिम्मत', choose: 'चुनें', spinning: 'एक चुन रहे हैं…', done: 'कर दिया', skipPrompt: 'छोड़ें',
  startPrompts: 'पहला सवाल', iHave: 'किया है तो टैप करें', whoHave: 'किसने किया', nobody: 'अभी कोई नहीं', nextPrompt: 'अगला', answered: 'जवाब दिया',
  games: {
    jasoos: { name: 'जासूस', tag: 'सबको जगह पता है। एक को छोड़कर।', steps: ['फ़ोन घुमाएँ। हर कोई चुपके से जगह और किरदार देखे — एक को सिर्फ़ “जासूस” दिखेगा।', 'सवाल पूछें, संदिग्ध चुनें, फिर सभी निजी वोट दें। आधे से ज़्यादा की सहमति ज़रूरी है; बराबरी या असहमति पर पुरानी घड़ी के साथ सवाल जारी।', 'बहुमत का सही आरोप जासूस पकड़ता है; गलत आरोप पर जासूस जीतता है। जासूस कभी भी जगह बूझ सकता है। समय ख़त्म — जासूस जीता।'] },
    rmcs: { name: 'राजा मंत्री चोर सिपाही', tag: 'चार पर्चियाँ। एक चोर।', steps: ['चार खिलाड़ी चुपके से एक-एक पर्ची देखें।', 'राजा सामने आता है। मंत्री बाकी दो में से चोर ढूँढे।', 'राजा 1000, सिपाही 500, मंत्री सही तो 800 — वरना चोर को 800।'] },
    wink: { name: 'विंक मर्डर', tag: 'एक आँख मारी। आप ख़त्म।', steps: ['फ़ोन घुमाएँ। एक छिपा क़ातिल, शायद एक जासूस भी।', 'क़ातिल आँख मारता है। आँख मारी जाए तो थोड़ा रुककर ख़ुद को बाहर करें।', 'क़ातिल पर इल्ज़ाम लगाएँ। ग़लत तो आप बाहर। दो बचे — क़ातिल जीता।'] },
    charades: { name: 'डम्ब शराड्स', tag: 'बोलना मना। एक्टिंग ज़ोरदार।', steps: ['दो टीमें बनाएँ।', 'एक्टर कार्ड दबाकर फ़िल्म देखे, फिर एक्टिंग करे।', 'समय से पहले सही या पास दबाएँ। हर सही पर टीम को अंक।'] },
    sarpephone: { name: 'सर पे फ़ोन', tag: 'सिर पर शब्द। दोस्त चिल्लाएँ।', steps: ['फ़ोन माथे पर रखें, स्क्रीन बाहर की तरफ़।', 'दोस्त शब्द बोले बिना समझाएँ।', 'बूझ लिया तो नीचे झुकाएँ, पास के लिए ऊपर।'] },
    matbolna: { name: 'मत बोलना!', tag: 'समझाओ। वो पाँच मत बोलो।', steps: ['टीमें बारी-बारी खेलें। समझाने वाला चुपके से शब्द और पाँच मना शब्द देखे।', 'मना शब्द बोले बिना टीम से बुझवाएँ।', 'दूसरी टीम ने मना शब्द सुना? बज़ दबाएँ — एक अंक कटेगा।'] },
    emoji: { name: 'इमोजी पहेली', tag: 'चेहरे पढ़ो। फ़िल्म बताओ।', steps: ['पूरी टेबल को एक इमोजी पहेली दिखती है।', 'बारी वाली टीम अंदाज़े लगाए। होस्ट दबाकर जवाब जाँचे।', 'सही या पास दबाएँ। अगली टीम, अगली पहेली।'] },
    antakshari: { name: 'अंताक्षरी', tag: 'आख़िरी अक्षर। अगला गाना।', steps: ['बारी वाली टीम के लिए एक अक्षर या थीम आती है।', 'घड़ी ख़त्म होने से पहले कोई भी गाना गाएँ — अपनी आवाज़ में।', 'टेबल तय करे: गा दिया या अटक गए।'] },
    dhamaka: { name: 'धमाका', tag: 'फटने से पहले जवाब दो, आगे बढ़ाओ।', steps: ['एक श्रेणी आती है। जिसके पास फ़ोन है, वह उसमें कुछ बोले।', 'फिर पास दबाएँ। फ़्यूज़ छिपा है और टिक-टिक तेज़ होती है।', 'धमाके पर फ़ोन आपके पास? एक जान गई। सबसे ज़्यादा जानें जीतीं।'] },
    tod: { name: 'सच या हिम्मत', tag: 'अपना ज़हर चुनो।', steps: ['अपनी बारी पर सच या हिम्मत चुनें।', 'करें या छोड़ें — किसी पर ज़बरदस्ती नहीं।', 'हर पूरा किया काम एक अंक।'] },
    nhie: { name: 'मैंने कभी नहीं', tag: 'एक टैप में कबूल करो।', steps: ['सबके लिए एक वाक्य आता है।', 'जिसने किया है, अपना नाम टैप करे।', 'हँसें, किस्सा सुनें, अगला।'] },
    hotseat: { name: 'हॉट सीट', tag: 'तेज़ सवाल। सोचना मना।', steps: ['एक खिलाड़ी हॉट सीट पर बैठे।', 'सवाल तेज़ी से पढ़ें। वह तुरंत जवाब दे।', 'जवाब दिया तो अंक। बाकी घड़ी तय करेगी।'] },
  },
};

const hinglish: GameUI = {
  ...en,
  howto: 'Kaise khelein', skip: 'Skip karo', nextStep: 'Aage', toSetup: 'Game set karo', setup: 'Game setup', players: 'Kaun khel raha hai',
  pickPlayers: (a, b) => (a === b ? `Exactly ${a} log` : `${a}–${b} log`), contentLang: 'Card ki bhasha',
  seconds: 'Har turn ke seconds', rounds: 'Rounds', teams: 'Teams', teamTap: 'Team badalne ke liye player tap karo', team: t => `Team ${t}`,
  detective: 'Detective add karo', detectiveSub: 'Sirf detective accuse kar sakta hai', lives: 'Har kisi ki lives', startGame: 'Game shuru',
  howtoLink: 'Rules', packCount: n => `Is pack mein ${n} cards`, emptyPack: 'Is bhasha mein abhi cards nahi. Doosri chuno.', needTeams: 'Dono teams mein log daalo',
  passTo: n => `${n} ko do`, onlyYou: 'Sirf tum dekho. Baaki sab nazar hatao.', hold: 'Dabaa ke rakho, dekho', release: 'Chhodo toh chhup jaayega',
  seenPass: 'Dekh liya — aage do', peekFirst: 'Pehle dekho', turnOf: n => `${n} ki baari`, roundOf: (r, n) => `Round ${r} / ${n}`,
  startTurn: 'Clock chalu karo', ready: 'Ready ho jao', correct: 'Sahi', pass: 'Pass', buzz: 'Buzz! Bol diya', timeLeft: 'baaki', timeUp: 'Time khatam!',
  quit: 'Game khatam karein?', quitBody: 'Adhoore game ke points nahi milte.', quitYes: 'Khatam karo',
  results: 'Results', winners: 'Jeeta', playAgain: 'Phir se khelo', backHub: 'Hub pe wapas', addedTonight: 'Aaj raat ke score mein jud gaya', pts: 'pts',
  roles: { spy: 'Jasoos', visitor: 'Mehmaan', Raja: 'Raja', Mantri: 'Mantri', Chor: 'Chor', Sipahi: 'Sipahi', killer: 'Killer', detective: 'Detective', guest: 'Mehmaan' },
  place: 'Jagah', answerWas: 'Jawab', ask: 'Ek doosre se sawaal poochho. Jasoos, ghul-mil jao.',
  guess: 'Jagah guess karo', guessWho: 'Guess kaun kar raha hai?', guessHint: 'Sirf wahi dekhe. App chupchaap check karega.',
  guessInput: 'Jagah likho', notAllowed: 'Yeh tumhare liye allowed nahi. Phone wapas do.', imOutConfirm: 'Haan, main out', submitGuess: 'Guess lock', notSpy: 'Sirf jasoos guess kar sakta hai. Phone wapas do.', cancel: 'Cancel',
  accuse: 'Accuse', accuseWho: 'Table kisko accuse karti hai?', accuseBody: n => `${n} ko accuse karein? Game khatam ho jaayega.`, confirm: 'Pakka',
  rajaIs: n => `${n} Raja hai`, mantriPick: n => `${n} Mantri hai — Chor dhoondho`, caught: 'Chor pakda gaya', missed: 'Chor bach gaya',
  nextRound: 'Agla round', seeResults: 'Results dekho', imOut: 'Mujhe wink hua', whoOut: 'Kisko wink hua?', whoAccuses: 'Accuse kaun kar raha hai?',
  whoTarget: 'Killer kaun hai?', outTag: 'out', alive: n => `${n} abhi game mein`,
  actorHold: 'Actor: word dekhne ke liye dabaao', banned: 'Mat bolna', sensorHint: 'Neeche jhukao = sahi · Upar = pass',
  sensorOff: 'Motion nahi mila — buttons use karo', downCorrect: 'Neeche · Sahi', upPass: 'Upar · Pass', forehead: 'Phone maathe pe, screen bahar',
  holdAnswer: 'Host: jawab dekhne ke liye dabaao', answer: 'Jawab', theyGotIt: 'Bujh liya', sangIt: 'Gaa diya', stuck: 'Atak gaye',
  fuse: 'Fuse chhupa hai. Pass karte raho.', passBomb: 'Jawab diya — pass', holding: 'Bomb iske paas', lifeLost: n => `${n} ki ek life gayi`,
  truth: 'Truth', dare: 'Dare', choose: 'Chuno', spinning: 'Ek chun rahe hain…', done: 'Kar diya', skipPrompt: 'Skip',
  startPrompts: 'Pehla prompt', iHave: 'Kiya hai toh tap karo', whoHave: 'Kisne kiya', nobody: 'Abhi koi nahi', nextPrompt: 'Agla', answered: 'Jawab diya',
  games: {
    jasoos: { name: 'Jasoos', tag: 'Sabko jagah pata hai. Ek ko chhodke.', steps: ['Phone ghumao. Har koi chupke se jagah aur role dekhe — ek ko sirf “Jasoos” dikhega.', 'Sawaal poochho, suspect chuno, phir sab privately vote dein. Aadhe se zyada ki haan chahiye; tie ya rejection par purane timer ke saath sawaal jaari.', 'Majority ka sahi accusation jasoos pakdega; galat par jasoos jeetega. Jasoos kabhi bhi jagah guess kare. Time khatam — jasoos jeeta.'] },
    rmcs: { name: 'Raja Mantri Chor Sipahi', tag: 'Chaar parchiyan. Ek chor.', steps: ['Chaar log chupke se ek-ek parchi dekhein.', 'Raja reveal hota hai. Mantri baaki do mein se Chor dhoondhe.', 'Raja 1000, Sipahi 500, Mantri sahi toh 800 — warna Chor ko 800.'] },
    wink: { name: 'Wink Murder', tag: 'Ek wink. Tum gaye.', steps: ['Phone ghumao. Ek secret killer, shayad ek detective.', 'Killer wink karta hai. Wink hua toh thoda ruko, phir khud ko out karo.', 'Killer ko accuse karo. Galat toh tum out. Do bache — killer jeeta.'] },
    charades: { name: 'Dumb Charades', tag: 'Bolna mana. Acting full.', steps: ['Do teams banao.', 'Actor card dabaa ke movie dekhe, phir act kare.', 'Time se pehle Sahi ya Pass dabao. Har sahi pe team ko point.'] },
    sarpephone: { name: 'Sar Pe Phone', tag: 'Sar pe word. Dost chillayein.', steps: ['Phone maathe pe rakho, screen bahar.', 'Dost word bole bina samjhaayein.', 'Samajh aaya toh neeche jhukao, pass ke liye upar.'] },
    matbolna: { name: 'Mat Bolna!', tag: 'Samjhao. Woh paanch mat bolo.', steps: ['Teams baari-baari. Samjhaane wala chupke se word aur paanch banned words dekhe.', 'Banned word bole bina team se guess karwao.', 'Doosri team ne banned word suna? Buzz dabao — ek point minus.'] },
    emoji: { name: 'Emoji Decode', tag: 'Emojis padho. Film batao.', steps: ['Poori table ko emoji puzzle dikhta hai.', 'Baari wali team guess kare. Host dabaa ke jawab check kare.', 'Sahi ya Pass. Agli team, agla puzzle.'] },
    antakshari: { name: 'Antakshari', tag: 'Aakhri akshar. Agla gaana.', steps: ['Baari wali team ke liye ek letter ya theme aati hai.', 'Clock khatam hone se pehle koi bhi gaana gaao — apni awaaz mein.', 'Table decide kare: Gaa diya ya Atak gaye.'] },
    dhamaka: { name: 'Dhamaka', tag: 'Phatne se pehle jawab do, pass karo.', steps: ['Ek category aati hai. Jiske paas phone, woh kuch bole.', 'Phir pass dabao. Fuse chhupa hai, tick-tick tez hoti hai.', 'Dhamaka hua aur phone tumhare paas? Ek life gayi. Sabse zyada lives jeeti.'] },
    tod: { name: 'Truth or Dare', tag: 'Apna zeher chuno.', steps: ['Apni baari pe Truth ya Dare chuno.', 'Karo ya skip — koi zabardasti nahi.', 'Har complete kaam ek point.'] },
    nhie: { name: 'Never Have I Ever', tag: 'Ek tap mein confess.', steps: ['Sabke liye ek prompt aata hai.', 'Jisne kiya hai, apna naam tap kare.', 'Haso, kissa suno, agla prompt.'] },
    hotseat: { name: 'Hot Seat', tag: 'Fast sawaal. Sochna mana.', steps: ['Ek player hot seat pe.', 'Sawaal fast padho. Woh turant jawab de.', 'Jawab diya toh point. Baaki clock decide karega.'] },
  },
};

const BASE_UI: Record<Lang, GameUI> = { en, hi, hinglish };
export const GAME_UI = { ...BASE_UI, ...Object.fromEntries(REGIONAL_UI_LANGS.map(l => [l, translateFor(l, en)])) } as Record<AppLang, GameUI>;
export const gameUI = (lang: AppLang) => GAME_UI[lang] ?? en;
