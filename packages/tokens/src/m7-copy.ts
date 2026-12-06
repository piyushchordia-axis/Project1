import { isRegionalUiLang, regionalVersion, translateFor } from './regional-core';
/**
 * Milestone 7 UI copy (Nakli Artist, Ulta Pulta, Hand Cricket, Ek Minute, Gunguna).
 * Pure TS, shared by the native app and the guest web app. Lives in @party-night/tokens.
 * Keyed by language code; any missing language (e.g. the 8 regional languages
 * added later by the content team) falls back to English per-key.
 */
export const M7_IDS = ['nakli', 'ulta', 'handcricket', 'ekminute', 'gunguna'] as const;
export type M7Id = typeof M7_IDS[number];
export const isM7Id = (id: string): id is M7Id => (M7_IDS as readonly string[]).includes(id);
/** Pass-and-play support on one phone. Ulta Pulta is room-only. */
export const M7_PASS: M7Id[] = ['nakli', 'handcricket', 'ekminute', 'gunguna'];
export const M7_ROOM: M7Id[] = ['nakli', 'ulta', 'handcricket'];
/** Accents drawn from existing Night Out tokens. */
export const M7_ACCENT: Record<M7Id, 'pink' | 'violet' | 'green' | 'amber' | 'cyan'> = {
  nakli: 'pink', ulta: 'violet', handcricket: 'green', ekminute: 'amber', gunguna: 'cyan',
};
export const M7_ICON: Record<M7Id, string> = { nakli: 'pen-tool', ulta: 'repeat', handcricket: 'target', ekminute: 'clock', gunguna: 'music' };
export const M7_PLAYERS: Record<M7Id, [number, number]> = { nakli: [4, 10], ulta: [4, 10], handcricket: [1, 20], ekminute: [2, 20], gunguna: [2, 20] };

export interface M7Game { name: string; tag: string; mode: string; rules: string; steps: [string, string, string] }
export interface M7Copy {
  games: Record<M7Id, M7Game>;
  howto: string; setup: string; rules: string; skip: string; next: string; toSetup: string; start: string; starting: string;
  players: string; pick: (a: number, b: number) => string; teams: string; team: (t: string) => string; tapTeam: string; needTeams: string;
  contentLang: string; seconds: string; rounds: string; steps: string; emptyPack: string; roomOnly: string; openRoom: string;
  quit: string; quitBody: string; quitYes: string; cancel: string; confirm: string; submit: string;
  results: string; winner: string; winners: string; draw: string; playAgain: string; backHub: string; addedTonight: string; pts: string;
  timeUp: string; timeLeft: string; roundOf: (r: number, n: number) => string; waiting: string; host: string; hostTimeout: string;
  passTo: (n: string) => string; onlyYou: string; hold: string; release: string; gotIt: string; peekFirst: string;
  // Nakli
  briefed: (a: number, b: number) => string; yourWord: string; youFake: string; category: string; fakeHint: string;
  drawTurn: (n: string) => string; yourStroke: string; oneStroke: string; redo: string; commit: string; strokeOf: (a: number, b: number) => string;
  voteTitle: string; voteFor: (n: string) => string; voted: (a: number, b: number) => string; caughtFake: string; guessWord: string; guessInput: string;
  fakeEscaped: string; fakeCaught: string; fakeWas: (n: string) => string; wordWas: (w: string) => string; votesGot: string;
  // Ulta
  drawThis: string; describeThis: string; describeInput: string; submitted: (a: number, b: number) => string; lockedIn: string;
  revealTitle: string; nextReveal: string; chainOf: (n: string) => string; prompt: string; favourite: string; finishVote: string;
  lost: string; lostBody: string; strokesLeft: (n: number) => string; pointsLeft: (n: number) => string; clear: string; undo: string; emptyDraft: string;
  stepOf: (a: number, b: number) => string; noScores: string; blank: string;
  // Cricket
  mode: string; solo: string; soloSub: string; oneVone: string; teamsMode: string; knockout: string; knockoutSub: string;
  needSolo: string; needTwo: string; needKnock: string;
  bowl: string; pickNum: string; batter: string; bowler: string; phone: string; innings: (n: number) => string; target: (n: number) => string;
  runs: string; wickets: string; out: string; scored: (n: number) => string; locked: string; inningsBreak: string; tieRule: string; timeoutRule: string;
  bracket: string; champion: string; nextMatch: string; replay: string; bye: string; matchOf: (r: number, m: number) => string; tieReplay: string;
  // Ek Minute
  supplies: string; suppliesSub: string; cards: (n: number) => string; noCards: string; needs: string; noSupplies: string; startMinute: string;
  countTitle: string; countHint: string; countErr: string; scoreRound: string; ranking: string; safety: string;
  // Gunguna
  hum: string; song: string; film: string; startTurn: string; turnOf: (n: string) => string; gotSong: string; pass: string; noLyrics: string; holdCard: string;
}

const en: M7Copy = {
  games: {
    nakli: { name: 'Nakli Artist', tag: 'Everyone draws the word. One of you is faking it.', mode: 'Pass · Room',
      rules: 'Everyone privately sees the word — except the Nakli Artist, who only sees the category. Over two rounds each player adds exactly one stroke to a shared drawing. Then vote for the fake. If the fake is caught alone they get one guess at the word to escape.',
      steps: ['Hold to peek privately. One of you only sees the category.', 'Two rounds, one stroke each. Draw enough to prove you know — not enough to give it away.', 'Vote for the fake. A caught fake can still steal the win by guessing the word.'] },
    ulta: { name: 'Ulta Pulta', tag: 'Draw it, describe it, watch it go wrong.', mode: 'Room',
      rules: 'Every seat starts a chain with a prompt. Steps alternate: draw what you read, describe what you see. You only ever see the step right before yours. At the end the chains are revealed one step at a time and everyone votes a favourite. No scores, only laughs. Drawings live in room memory only and vanish after the reveal.',
      steps: ['Join on your own phones. Each of you gets a different prompt.', 'Draw what you read, then describe the drawing you are handed. Up to six steps.', 'Reveal every chain step by step on the TV, then vote your favourite.'] },
    handcricket: { name: 'Hand Cricket', tag: 'Odd-even, gully rules, three seconds a ball.', mode: 'Solo · Pass · Room',
      rules: 'Batter and bowler secretly pick 1–6 within three seconds. Different numbers: the batter scores their number. Same number: OUT. Each side bats until every player is out, then the other side chases the target. A batter who does not pick is out; a bowler who does not pick gives away the batter’s runs. A tie is a draw: 5 points each.',
      steps: ['Pick solo vs the phone, 1v1, two teams or a quick knockout.', 'Both pick 1–6 at the same time. Match the batter and they are out.', 'Swap innings and chase the target. Win the match for 10 points.'] },
    ekminute: { name: 'Ek Minute', tag: 'Sixty seconds. Household chaos. Count it up.', mode: 'Pass',
      rules: 'Each round reveals a household challenge and the supplies it needs. Everyone attempts it at once for 60 seconds. When time is up, enter how many each player managed. The highest count wins 10 points that round. Filter cards by what you actually have at home. Nothing involves fire, sharp objects, speed-eating or alcohol.',
      steps: ['Tick the supplies you have — only playable cards are dealt.', 'Start the minute. Everyone attempts the challenge at the same time.', 'Enter each count. Highest score takes the round.'] },
    gunguna: { name: 'Gunguna', tag: 'Hum the song. No lyrics. Your team guesses.', mode: 'Pass · Teams',
      rules: 'Two teams take turns. The hummer privately sees a song title and its film, then hums or whistles the tune — no words, no lyrics, no film hints. Teammates shout guesses. Tap Got it for a point or Pass to skip. When the clock runs out, the phone goes to the other team.',
      steps: ['Split into two teams and pass the phone to the first hummer.', 'Hold to see the song and film. Hum or whistle only — no lyrics.', 'Got it scores, Pass skips. Most songs when time runs out wins.'] },
  },
  howto: 'How to play', setup: 'Setup', rules: 'Rules', skip: 'Skip', next: 'Next', toSetup: 'Set up game', start: 'Start game', starting: 'Starting…',
  players: 'Players', pick: (a, b) => (a === b ? `Pick ${a}` : `Pick ${a}–${b}`), teams: 'Teams', team: t => `Team ${t}`, tapTeam: 'Tap a player to switch team', needTeams: 'Both teams need at least one player',
  contentLang: 'Content language', seconds: 'Seconds per turn', rounds: 'Rounds', steps: 'Chain steps', emptyPack: 'No cards in this pack yet.', roomOnly: 'Ulta Pulta needs everyone on their own phone.', openRoom: 'Open a room',
  quit: 'End this game?', quitBody: 'Progress in this game is lost. Finished rounds stay on tonight’s score.', quitYes: 'End game', cancel: 'Cancel', confirm: 'Confirm', submit: 'Submit',
  results: 'Results', winner: 'Winner', winners: 'Winners', draw: 'Draw', playAgain: 'Play again', backHub: 'Back to games', addedTonight: 'Added to tonight’s score', pts: 'pts',
  timeUp: 'Time!', timeLeft: 'left', roundOf: (r, n) => `Round ${r} of ${n}`, waiting: 'Waiting for others…', host: 'Host', hostTimeout: 'Close this turn',
  passTo: n => `Pass to ${n}`, onlyYou: 'Only you should see the next screen.', hold: 'Hold to peek', release: 'Release to hide', gotIt: 'Got it — next', peekFirst: 'Peek first',
  briefed: (a, b) => `${a} of ${b} briefed`, yourWord: 'Your word', youFake: 'You are the Nakli Artist', category: 'Category', fakeHint: 'Blend in. Draw like you know.',
  drawTurn: n => `${n}’s stroke`, yourStroke: 'Add exactly one stroke', oneStroke: 'One stroke only. Lift your finger to finish it.', redo: 'Redo', commit: 'Lock stroke', strokeOf: (a, b) => `Stroke ${a} of ${b}`,
  voteTitle: 'Who is the Nakli Artist?', voteFor: n => `Vote ${n}`, voted: (a, b) => `${a} of ${b} voted`, caughtFake: 'Caught! One guess to escape', guessWord: 'Guess the word', guessInput: 'Your guess',
  fakeEscaped: 'The Nakli Artist got away', fakeCaught: 'The artists caught the fake', fakeWas: n => `${n} was faking it`, wordWas: w => `The word was ${w}`, votesGot: 'Votes',
  drawThis: 'Draw this', describeThis: 'Describe this drawing', describeInput: 'What is happening here?', submitted: (a, b) => `${a} of ${b} locked in`, lockedIn: 'Locked in. Waiting for the others.',
  revealTitle: 'The reveal', nextReveal: 'Reveal next', chainOf: n => `${n}’s chain`, prompt: 'Prompt', favourite: 'Vote your favourite chain', finishVote: 'Close voting',
  lost: 'This chain was lost', lostBody: 'The room restarted and drawings are never saved. End this game and start a fresh chain.', strokesLeft: n => `${n} strokes left`, pointsLeft: n => `${n} ink left`, clear: 'Clear', undo: 'Undo', emptyDraft: 'Draw something first',
  stepOf: (a, b) => `Step ${a} of ${b}`, noScores: 'No scores — just bragging rights.', blank: 'Skipped',
  mode: 'Mode', solo: 'Solo vs phone', soloSub: 'One player against the phone', oneVone: '1 v 1', teamsMode: 'Two teams', knockout: 'Knockout', knockoutSub: 'Quick 1v1 bracket, winners advance',
  needSolo: 'Solo needs exactly one player', needTwo: 'Pick exactly two players', needKnock: 'Knockout needs at least two players',
  bowl: 'Bowl', pickNum: 'Pick 1–6', batter: 'Batting', bowler: 'Bowling', phone: 'Phone', innings: n => `Innings ${n}`, target: n => `Target ${n}`,
  runs: 'Runs', wickets: 'Wkts', out: 'OUT!', scored: n => `${n} run${n === 1 ? '' : 's'}`, locked: 'Locked', inningsBreak: 'Innings break — swap sides', tieRule: 'Tie = draw, 5 points each.', timeoutRule: 'No pick: batter is out, bowler gives away the runs.',
  bracket: 'Bracket', champion: 'Champion', nextMatch: 'Next match', replay: 'Replay match', bye: 'Bye', matchOf: (r, m) => `Round ${r} · Match ${m}`, tieReplay: 'Tied! Knockouts need a winner — replay it.',
  supplies: 'What do you have?', suppliesSub: 'Cards needing anything unticked are skipped', cards: n => `${n} cards playable`, noCards: 'No cards match these supplies. Tick a few more.', needs: 'Needs', noSupplies: 'Nothing needed', startMinute: 'Start the minute',
  countTitle: 'How many did each player get?', countHint: 'Whole numbers only', countErr: 'Enter a whole number for every player', scoreRound: 'Score the round', ranking: 'This round', safety: 'No fire, sharp objects, speed-eating or alcohol.',
  hum: 'Hum or whistle only', song: 'Song', film: 'Film', startTurn: 'Start humming', turnOf: n => `${n} hums`, gotSong: 'Got it', pass: 'Pass', noLyrics: 'No lyrics, no words, no film hints.', holdCard: 'Hummer: hold to see the song',
};

const hi: M7Copy = {
  games: {
    nakli: { name: 'नकली आर्टिस्ट', tag: 'सब शब्द बनाते हैं। एक नाटक कर रहा है।', mode: 'पास · रूम',
      rules: 'सबको चुपके से शब्द दिखता है — सिवाय नकली आर्टिस्ट के, जिसे सिर्फ़ श्रेणी दिखती है। दो राउंड में हर खिलाड़ी साझा चित्र में ठीक एक लकीर जोड़ता है। फिर नकली को वोट करें। अकेला पकड़ा गया नकली शब्द बूझकर बच सकता है।',
      steps: ['दबाकर चुपके से देखें। एक को सिर्फ़ श्रेणी दिखेगी।', 'दो राउंड, हर बार एक लकीर। इतना बनाएँ कि लगे आप जानते हैं।', 'नकली को वोट दें। पकड़ा गया नकली शब्द बूझकर जीत सकता है।'] },
    ulta: { name: 'उल्टा पुल्टा', tag: 'बनाओ, बताओ, बिगड़ते देखो।', mode: 'रूम',
      rules: 'हर सीट एक संकेत से चेन शुरू करती है। बारी-बारी: पढ़ा हुआ बनाएँ, देखा हुआ लिखें। आपको सिर्फ़ ठीक पिछला कदम दिखता है। अंत में हर चेन कदम-दर-कदम खुलती है और सब पसंदीदा चुनते हैं। अंक नहीं, सिर्फ़ हँसी। चित्र सिर्फ़ रूम की याद में रहते हैं।',
      steps: ['अपने-अपने फ़ोन से जुड़ें। सबको अलग संकेत मिलेगा।', 'पढ़ा हुआ बनाएँ, फिर मिले चित्र का वर्णन करें। छह कदम तक।', 'टीवी पर हर चेन खोलें, फिर पसंदीदा चुनें।'] },
    handcricket: { name: 'हैंड क्रिकेट', tag: 'गली के नियम, हर गेंद तीन सेकंड।', mode: 'अकेले · पास · रूम',
      rules: 'बल्लेबाज़ और गेंदबाज़ तीन सेकंड में चुपके से 1–6 चुनते हैं। अलग अंक: बल्लेबाज़ को उतने रन। एक जैसे: आउट। एक पक्ष सबके आउट होने तक खेलता है, फिर दूसरा लक्ष्य का पीछा करता है। न चुनने वाला बल्लेबाज़ आउट; न चुनने वाला गेंदबाज़ रन दे देता है। बराबरी = ड्रॉ, सबको 5 अंक।',
      steps: ['फ़ोन से अकेले, 1v1, दो टीम या नॉकआउट चुनें।', 'दोनों एक साथ 1–6 चुनें। अंक मिला तो बल्लेबाज़ आउट।', 'पारी बदलें और लक्ष्य का पीछा करें। जीत पर 10 अंक।'] },
    ekminute: { name: 'एक मिनट', tag: 'साठ सेकंड। घर का सामान। गिनती करो।', mode: 'पास',
      rules: 'हर राउंड एक घरेलू चुनौती और ज़रूरी सामान दिखाता है। सब एक साथ 60 सेकंड तक कोशिश करते हैं। समय पूरा होने पर हर खिलाड़ी की गिनती भरें। सबसे ज़्यादा वाले को 10 अंक। घर में मौजूद सामान से कार्ड छाँटें। आग, नुकीली चीज़ें, तेज़ खाना या शराब नहीं।',
      steps: ['जो सामान है उस पर टिक करें — सिर्फ़ खेलने लायक कार्ड आएँगे।', 'मिनट शुरू करें। सब एक साथ चुनौती करें।', 'हर गिनती भरें। सबसे ज़्यादा वाला राउंड जीतता है।'] },
    gunguna: { name: 'गुनगुना', tag: 'धुन गुनगुनाओ। बोल नहीं। टीम बूझे।', mode: 'पास · टीम',
      rules: 'दो टीमें बारी-बारी खेलती हैं। गुनगुनाने वाला चुपके से गाने का नाम और फ़िल्म देखता है, फिर सिर्फ़ धुन गुनगुनाता या सीटी बजाता है — कोई शब्द या बोल नहीं। टीम बूझती है। सही पर “मिल गया”, छोड़ने पर “पास”। समय ख़त्म होने पर फ़ोन दूसरी टीम को।',
      steps: ['दो टीम बनाएँ और फ़ोन पहले गुनगुनाने वाले को दें।', 'दबाकर गाना और फ़िल्म देखें। सिर्फ़ गुनगुनाएँ — बोल नहीं।', 'मिल गया पर अंक, पास पर अगला। ज़्यादा गाने वाली टीम जीतती है।'] },
  },
  howto: 'कैसे खेलें', setup: 'तैयारी', rules: 'नियम', skip: 'छोड़ें', next: 'आगे', toSetup: 'खेल तैयार करें', start: 'खेल शुरू', starting: 'शुरू हो रहा है…',
  players: 'खिलाड़ी', pick: (a, b) => (a === b ? `${a} चुनें` : `${a}–${b} चुनें`), teams: 'टीमें', team: t => `टीम ${t}`, tapTeam: 'टीम बदलने के लिए खिलाड़ी पर टैप करें', needTeams: 'दोनों टीमों में कम से कम एक खिलाड़ी चाहिए',
  contentLang: 'सामग्री की भाषा', seconds: 'हर बारी के सेकंड', rounds: 'राउंड', steps: 'चेन के कदम', emptyPack: 'इस पैक में अभी कार्ड नहीं हैं।', roomOnly: 'उल्टा पुल्टा के लिए सबको अपना फ़ोन चाहिए।', openRoom: 'रूम खोलें',
  quit: 'यह खेल ख़त्म करें?', quitBody: 'इस खेल की प्रगति चली जाएगी। पूरे राउंड के अंक रहेंगे।', quitYes: 'खेल ख़त्म', cancel: 'रद्द करें', confirm: 'पक्का', submit: 'भेजें',
  results: 'नतीजे', winner: 'विजेता', winners: 'विजेता', draw: 'ड्रॉ', playAgain: 'फिर खेलें', backHub: 'खेलों पर वापस', addedTonight: 'आज रात के स्कोर में जुड़ा', pts: 'अंक',
  timeUp: 'समय!', timeLeft: 'बाकी', roundOf: (r, n) => `राउंड ${r} / ${n}`, waiting: 'बाकियों का इंतज़ार…', host: 'होस्ट', hostTimeout: 'यह बारी बंद करें',
  passTo: n => `${n} को दें`, onlyYou: 'अगली स्क्रीन सिर्फ़ आप देखें।', hold: 'देखने के लिए दबाएँ', release: 'छिपाने के लिए छोड़ें', gotIt: 'समझ गया — आगे', peekFirst: 'पहले देखें',
  briefed: (a, b) => `${b} में से ${a} ने देखा`, yourWord: 'आपका शब्द', youFake: 'आप नकली आर्टिस्ट हैं', category: 'श्रेणी', fakeHint: 'घुल-मिल जाएँ। ऐसे बनाएँ जैसे पता हो।',
  drawTurn: n => `${n} की लकीर`, yourStroke: 'ठीक एक लकीर जोड़ें', oneStroke: 'सिर्फ़ एक लकीर। उँगली उठाते ही पूरी।', redo: 'दोबारा', commit: 'लकीर पक्की', strokeOf: (a, b) => `लकीर ${a} / ${b}`,
  voteTitle: 'नकली आर्टिस्ट कौन है?', voteFor: n => `${n} को वोट`, voted: (a, b) => `${b} में से ${a} ने वोट दिया`, caughtFake: 'पकड़ा गया! बचने का एक मौका', guessWord: 'शब्द बूझें', guessInput: 'आपका अंदाज़ा',
  fakeEscaped: 'नकली आर्टिस्ट बच निकला', fakeCaught: 'आर्टिस्टों ने नकली पकड़ लिया', fakeWas: n => `${n} नाटक कर रहा था`, wordWas: w => `शब्द था ${w}`, votesGot: 'वोट',
  drawThis: 'यह बनाएँ', describeThis: 'इस चित्र का वर्णन करें', describeInput: 'यहाँ क्या हो रहा है?', submitted: (a, b) => `${b} में से ${a} ने भेजा`, lockedIn: 'भेज दिया। बाकियों का इंतज़ार।',
  revealTitle: 'खुलासा', nextReveal: 'अगला खोलें', chainOf: n => `${n} की चेन`, prompt: 'संकेत', favourite: 'पसंदीदा चेन चुनें', finishVote: 'वोटिंग बंद',
  lost: 'यह चेन खो गई', lostBody: 'रूम दोबारा शुरू हुआ और चित्र कभी सहेजे नहीं जाते। यह खेल ख़त्म कर नई चेन शुरू करें।', strokesLeft: n => `${n} लकीरें बाकी`, pointsLeft: n => `${n} स्याही बाकी`, clear: 'साफ़', undo: 'वापस', emptyDraft: 'पहले कुछ बनाएँ',
  stepOf: (a, b) => `कदम ${a} / ${b}`, noScores: 'अंक नहीं — बस शेखी।', blank: 'छूट गया',
  mode: 'तरीका', solo: 'फ़ोन से अकेले', soloSub: 'एक खिलाड़ी बनाम फ़ोन', oneVone: '1 बनाम 1', teamsMode: 'दो टीम', knockout: 'नॉकआउट', knockoutSub: 'झटपट 1v1 ब्रैकेट, विजेता आगे',
  needSolo: 'अकेले के लिए ठीक एक खिलाड़ी', needTwo: 'ठीक दो खिलाड़ी चुनें', needKnock: 'नॉकआउट के लिए कम से कम दो खिलाड़ी',
  bowl: 'गेंद डालो', pickNum: '1–6 चुनें', batter: 'बल्लेबाज़ी', bowler: 'गेंदबाज़ी', phone: 'फ़ोन', innings: n => `पारी ${n}`, target: n => `लक्ष्य ${n}`,
  runs: 'रन', wickets: 'विकेट', out: 'आउट!', scored: n => `${n} रन`, locked: 'पक्का', inningsBreak: 'पारी बदली — पक्ष बदलें', tieRule: 'बराबरी = ड्रॉ, सबको 5 अंक।', timeoutRule: 'न चुना: बल्लेबाज़ आउट, गेंदबाज़ रन देता है।',
  bracket: 'ब्रैकेट', champion: 'चैंपियन', nextMatch: 'अगला मैच', replay: 'मैच दोबारा', bye: 'बाई', matchOf: (r, m) => `राउंड ${r} · मैच ${m}`, tieReplay: 'बराबरी! नॉकआउट में विजेता चाहिए — दोबारा खेलें।',
  supplies: 'आपके पास क्या है?', suppliesSub: 'बिना टिक वाले सामान के कार्ड छूटेंगे', cards: n => `${n} कार्ड खेलने लायक`, noCards: 'इस सामान से कोई कार्ड नहीं। थोड़ा और टिक करें।', needs: 'ज़रूरत', noSupplies: 'कुछ नहीं चाहिए', startMinute: 'मिनट शुरू करें',
  countTitle: 'हर खिलाड़ी ने कितने किए?', countHint: 'सिर्फ़ पूर्ण संख्या', countErr: 'हर खिलाड़ी की पूर्ण संख्या भरें', scoreRound: 'राउंड का स्कोर', ranking: 'इस राउंड', safety: 'आग, नुकीली चीज़ें, तेज़ खाना या शराब नहीं।',
  hum: 'सिर्फ़ गुनगुनाएँ या सीटी', song: 'गाना', film: 'फ़िल्म', startTurn: 'गुनगुनाना शुरू', turnOf: n => `${n} गुनगुनाएगा`, gotSong: 'मिल गया', pass: 'पास', noLyrics: 'कोई बोल, शब्द या फ़िल्म का इशारा नहीं।', holdCard: 'गुनगुनाने वाला: गाना देखने के लिए दबाए',
};

const hinglish: M7Copy = {
  ...en,
  games: {
    nakli: { ...en.games.nakli, tag: 'Sab word draw karte hain. Ek nautanki kar raha hai.',
      rules: 'Sabko chupke se word dikhta hai — sivaay Nakli Artist ke, jise sirf category dikhti hai. Do rounds mein har player shared drawing mein exactly ek stroke jodta hai. Phir fake ko vote karo. Akela pakda gaya fake word guess karke bach sakta hai.',
      steps: ['Hold karke chupke se dekho. Ek ko sirf category dikhegi.', 'Do rounds, har baar ek stroke. Itna banao ki lage tumhe pata hai.', 'Fake ko vote do. Pakda gaya fake word guess karke jeet sakta hai.'] },
    ulta: { ...en.games.ulta, tag: 'Banao, batao, bigadte dekho.',
      rules: 'Har seat ek prompt se chain shuru karti hai. Baari-baari: jo padha woh banao, jo dekha woh likho. Tumhe sirf pichla step dikhta hai. End mein har chain step-by-step khulti hai aur sab favourite chunte hain. Points nahi, sirf hasi. Drawings sirf room memory mein rehti hain.',
      steps: ['Apne-apne phone se judo. Sabko alag prompt milega.', 'Jo padha woh banao, phir mili drawing describe karo. Chhe steps tak.', 'TV pe har chain kholo, phir favourite chuno.'] },
    handcricket: { ...en.games.handcricket, tag: 'Gully rules, har ball teen second.',
      rules: 'Batter aur bowler teen second mein chupke se 1–6 chunte hain. Alag number: batter ko utne runs. Same number: OUT. Ek side sabke out hone tak khelti hai, phir doosri target chase karti hai. Pick na karne wala batter out; pick na karne wala bowler runs de deta hai. Tie = draw, sabko 5 points.',
      steps: ['Phone ke saath solo, 1v1, do teams ya knockout chuno.', 'Dono ek saath 1–6 chuno. Number mila toh batter out.', 'Innings swap karo aur target chase karo. Jeet pe 10 points.'] },
    ekminute: { ...en.games.ekminute, tag: 'Saath second. Ghar ka saamaan. Ginti karo.',
      rules: 'Har round ek ghar wala challenge aur zaroori saamaan dikhata hai. Sab ek saath 60 second try karte hain. Time khatam hote hi har player ki ginti bharo. Sabse zyada wale ko 10 points. Ghar mein jo hai usse cards filter karo. Aag, nukeeli cheezein, speed-eating ya sharaab nahi.',
      steps: ['Jo saamaan hai us pe tick karo — sirf khelne layak cards aayenge.', 'Minute start karo. Sab ek saath challenge karo.', 'Har ginti bharo. Sabse zyada wala round jeetta hai.'] },
    gunguna: { ...en.games.gunguna, tag: 'Dhun gungunao. Bol nahi. Team guess kare.',
      rules: 'Do teams baari-baari khelti hain. Gungunane wala chupke se gaane ka naam aur film dekhta hai, phir sirf dhun gungunata ya seeti bajata hai — koi shabd ya bol nahi. Team guess karti hai. Sahi pe Mil gaya, skip pe Pass. Time khatam, phone doosri team ko.',
      steps: ['Do teams banao aur phone pehle gungunane wale ko do.', 'Hold karke gaana aur film dekho. Sirf gungunao — bol nahi.', 'Mil gaya pe point, Pass pe agla. Zyada gaane wali team jeetti hai.'] },
  },
  howto: 'Kaise khelein', setup: 'Setup', rules: 'Rules', skip: 'Skip', next: 'Aage', toSetup: 'Game setup karo', start: 'Game shuru', starting: 'Shuru ho raha hai…',
  pick: (a, b) => (a === b ? `${a} chuno` : `${a}–${b} chuno`), tapTeam: 'Team badalne ke liye player pe tap karo', needTeams: 'Dono teams mein kam se kam ek player chahiye',
  contentLang: 'Content ki bhasha', seconds: 'Har baari ke second', emptyPack: 'Is pack mein abhi cards nahi hain.', roomOnly: 'Ulta Pulta ke liye sabko apna phone chahiye.', openRoom: 'Room kholo',
  quit: 'Yeh game khatam karein?', quitBody: 'Is game ki progress jaayegi. Poore rounds ke points rahenge.', quitYes: 'Game khatam', submit: 'Bhejo',
  playAgain: 'Phir khelo', backHub: 'Games pe wapas', addedTonight: 'Aaj raat ke score mein juda',
  waiting: 'Baaki logon ka intezaar…', hostTimeout: 'Yeh baari band karo',
  passTo: n => `${n} ko do`, onlyYou: 'Agli screen sirf tum dekho.', hold: 'Dekhne ke liye dabao', release: 'Chhupane ke liye chhodo', gotIt: 'Samajh gaya — aage', peekFirst: 'Pehle dekho',
  briefed: (a, b) => `${b} mein se ${a} ne dekha`, yourWord: 'Tumhara word', youFake: 'Tum Nakli Artist ho', fakeHint: 'Ghul-mil jao. Aise banao jaise pata ho.',
  drawTurn: n => `${n} ka stroke`, yourStroke: 'Exactly ek stroke jodo', oneStroke: 'Sirf ek stroke. Ungli uthate hi poora.', redo: 'Dobara', commit: 'Stroke pakka',
  voteTitle: 'Nakli Artist kaun hai?', voted: (a, b) => `${b} mein se ${a} ne vote diya`, caughtFake: 'Pakda gaya! Bachne ka ek mauka', guessWord: 'Word guess karo', guessInput: 'Tumhara guess',
  fakeEscaped: 'Nakli Artist bach nikla', fakeCaught: 'Artists ne fake pakad liya', fakeWas: n => `${n} nautanki kar raha tha`, wordWas: w => `Word tha ${w}`,
  drawThis: 'Yeh banao', describeThis: 'Is drawing ko describe karo', describeInput: 'Yahan kya ho raha hai?', lockedIn: 'Bhej diya. Baaki logon ka intezaar.',
  nextReveal: 'Agla kholo', chainOf: n => `${n} ki chain`, favourite: 'Favourite chain chuno', finishVote: 'Voting band',
  lost: 'Yeh chain kho gayi', lostBody: 'Room restart hua aur drawings kabhi save nahi hoti. Yeh game khatam karke nayi chain shuru karo.', emptyDraft: 'Pehle kuch banao',
  noScores: 'Points nahi — bas shekhi.',
  solo: 'Phone ke saath solo', soloSub: 'Ek player vs phone', knockoutSub: 'Jhatpat 1v1 bracket, winners aage',
  needSolo: 'Solo ke liye exactly ek player', needTwo: 'Exactly do players chuno', needKnock: 'Knockout ke liye kam se kam do players',
  bowl: 'Ball daalo', pickNum: '1–6 chuno', inningsBreak: 'Innings break — sides badlo', tieRule: 'Tie = draw, sabko 5 points.', timeoutRule: 'Pick nahi: batter out, bowler runs deta hai.',
  replay: 'Match dobara', tieReplay: 'Tie! Knockout mein winner chahiye — dobara khelo.',
  supplies: 'Tumhare paas kya hai?', suppliesSub: 'Bina tick wale saamaan ke cards skip honge', cards: n => `${n} cards khelne layak`, noCards: 'Is saamaan se koi card nahi. Thoda aur tick karo.', needs: 'Chahiye', noSupplies: 'Kuch nahi chahiye', startMinute: 'Minute shuru karo',
  countTitle: 'Har player ne kitne kiye?', countHint: 'Sirf poore number', countErr: 'Har player ka poora number bharo', scoreRound: 'Round score karo', ranking: 'Is round', safety: 'Aag, nukeeli cheezein, speed-eating ya sharaab nahi.',
  hum: 'Sirf gungunao ya seeti', song: 'Gaana', startTurn: 'Gungunana shuru', turnOf: n => `${n} gungunayega`, gotSong: 'Mil gaya', noLyrics: 'Koi bol, shabd ya film ka ishaara nahi.', holdCard: 'Gungunane wala: gaana dekhne ke liye dabaye',
};

const DICTS: Record<string, Partial<M7Copy>> = { en, hi, hinglish };
/** Register another language (regional team). Missing keys fall back to English. */
export function registerM7Copy(lang: string, copy: Partial<M7Copy>) { DICTS[lang] = copy; }
const regionalMemo = new Map<string, { v: number; copy: M7Copy }>();
export function m7Copy(lang: string): M7Copy {
  // Regional UI languages translate the English through the shared (possibly lazily loaded) dictionaries.
  if (!DICTS[lang] && isRegionalUiLang(lang)) {
    const v = regionalVersion(), hit = regionalMemo.get(lang);
    if (hit && hit.v === v) return hit.copy;
    const copy = translateFor(lang, en); regionalMemo.set(lang, { v, copy }); return copy;
  }
  const d = DICTS[lang];
  if (!d || d === en) return en;
  return { ...en, ...d, games: { ...en.games, ...(d.games ?? {}) } } as M7Copy;
}

/** Normalised drawing helpers shared by native and web pads. */
export const DRAW_LIMITS = { strokes: 24, points: 1000, perStroke: 200 };
export const round3 = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;
export const countPoints = (s: [number, number][][]) => s.reduce((n, x) => n + x.length, 0);
export function strokePath(st: [number, number][], w: number, h: number) {
  if (!st.length) return '';
  const [x0, y0] = st[0]!;
  if (st.length === 1) return `M${x0 * w} ${y0 * h} L${x0 * w + 0.1} ${y0 * h + 0.1}`;
  return st.map(([x, y], i) => `${i ? 'L' : 'M'}${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`).join(' ');
}

