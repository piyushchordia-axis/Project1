// Milestones 8, 9, 11 UI copy. Each entry is [English, हिंदी, Hinglish].
// Regional languages (mr/gu/ta/te/bn) fall back to English until the regional
// translation helper supplies them; content stays honest about that.
type Tri = readonly [string, string, string];
export const T = {
  extras: ['Party extras', 'पार्टी एक्स्ट्रा', 'Party extras'],
  extrasSub: ['Scorers, lineups, groups, packs and the big games.', 'स्कोरर, लाइनअप, ग्रुप, पैक और बड़े खेल।', 'Scorers, lineups, groups, packs aur bade games.'],
  scorers: ['Scorers & draws', 'स्कोरर और ड्रॉ', 'Scorers & draws'],
  plan: ['Plan the night', 'रात की योजना', 'Raat ka plan'],
  keep: ['Keep it', 'संभालकर रखें', 'Sambhaal ke rakho'],
  bigger: ['Bigger bets', 'बड़े खेल', 'Bade games'],
  judgement: ['Judgement (Kachuful)', 'जजमेंट (कचुफूल)', 'Judgement (Kachuful)'],
  judgementSub: ['Bids, tricks, rotating trump', 'बोली, हाथ, बदलता ट्रम्प', 'Bid, haath, ghoomta trump'],
  rummy: ['Rummy scorer', 'रमी स्कोरर', 'Rummy scorer'],
  rummySub: ['Pool 101/201 or fixed deals', 'पूल 101/201 या तय डील', 'Pool 101/201 ya fixed deals'],
  gully: ['Gully cricket', 'गली क्रिकेट', 'Gully cricket'],
  gullySub: ['Ball-by-ball with street rules', 'हर गेंद, गली के नियम', 'Har ball, gali ke rules'],
  lucky: ['Lucky draw', 'लकी ड्रॉ', 'Lucky draw'],
  luckySub: ['Names, roster or numbers', 'नाम, टोली या नंबर', 'Naam, toli ya numbers'],
  sounds: ['Sound board', 'साउंड बोर्ड', 'Sound board'],
  soundsSub: ['Eight party stings', 'आठ पार्टी आवाज़ें', 'Aath party sounds'],
  santa: ['Secret Santa', 'सीक्रेट सांता', 'Secret Santa'],
  santaSub: ['Private links or pass-the-phone', 'निजी लिंक या फ़ोन घुमाएँ', 'Private links ya phone ghumao'],
  lineup: ['What should we play?', 'क्या खेलें?', 'Kya khelein?'],
  lineupSub: ['Four questions, one lineup', 'चार सवाल, एक लाइनअप', 'Chaar sawaal, ek lineup'],
  groups: ['Saved groups', 'सहेजे ग्रुप', 'Saved groups'],
  groupsSub: ['Rosters, nights and Hall of Fame', 'टोली, रातें और हॉल ऑफ़ फ़ेम', 'Toli, raatein aur Hall of Fame'],
  packs: ['My packs', 'मेरे पैक', 'Mere packs'],
  packsSub: ['Write your own cards', 'अपने कार्ड लिखें', 'Apne cards likho'],
  occasions: ['Occasions', 'मौके', 'Occasions'],
  occasionsSub: ['Birthday, sangeet, kitty, office, kids', 'जन्मदिन, संगीत, किटी, ऑफ़िस, बच्चे', 'Birthday, sangeet, kitty, office, kids'],
  mystery: ['Murder-free mystery', 'रहस्य की रात', 'Mystery night'],
  mysterySub: ['The Missing Wedding Necklace · 6 players', 'शादी का गायब हार · 6 खिलाड़ी', 'Shaadi ka gayab haar · 6 players'],
  transport: ['Phone-as-host prototype', 'फ़ोन-होस्ट प्रोटोटाइप', 'Phone-host prototype'],
  transportSub: ['In-memory demo, not a network', 'केवल मेमोरी डेमो, नेटवर्क नहीं', 'Sirf memory demo, network nahi'],
  review: ['Pack reports', 'पैक रिपोर्ट', 'Pack reports'],
  // common
  save: ['Save', 'सहेजें', 'Save karo'], cancel: ['Cancel', 'रद्द करें', 'Cancel'], del: ['Delete', 'हटाएँ', 'Delete'],
  edit: ['Edit', 'बदलें', 'Edit'], undo: ['Undo', 'वापस लें', 'Undo'], reset: ['New match', 'नया मैच', 'Naya match'],
  retry: ['Try again', 'फिर कोशिश करें', 'Phir try karo'], loading: ['Loading…', 'लोड हो रहा है…', 'Load ho raha hai…'],
  start: ['Start', 'शुरू करें', 'Shuru karo'], next: ['Next', 'आगे', 'Aage'], done: ['Done', 'हो गया', 'Ho gaya'],
  players: ['Players', 'खिलाड़ी', 'Players'], total: ['Total', 'कुल', 'Total'], round: ['Round', 'राउंड', 'Round'],
  winner: ['Winner', 'विजेता', 'Winner'], winners: ['Winners', 'विजेता', 'Winners'],
  needPlayers: ['Add at least {n} players on the Hub first.', 'पहले हब पर कम से कम {n} खिलाड़ी जोड़ें।', 'Pehle Hub par kam se kam {n} players jodo.'],
  pickPlayers: ['Who is playing?', 'कौन खेल रहा है?', 'Kaun khel raha hai?'],
  savedTonight: ['Result added to Tonight.', 'नतीजा आज की रात में जुड़ गया।', 'Result Tonight mein jud gaya.'],
  saveFail: ['Could not save. Your edits are still here — try again.', 'सहेजा नहीं गया। आपके बदलाव यहीं हैं — फिर कोशिश करें।', 'Save nahi hua. Aapke edits yahin hain — phir try karo.'],
  pointsOnly: ['Points only. No money, stakes or payouts.', 'केवल अंक। कोई पैसा, दांव या भुगतान नहीं।', 'Sirf points. Paisa, daav ya payout nahi.'],
  // judgement
  cards: ['Cards this round', 'इस राउंड के पत्ते', 'Is round ke patte'], trump: ['Trump', 'ट्रम्प', 'Trump'],
  bids: ['Bids', 'बोली', 'Bids'], tricks: ['Tricks won', 'जीते हाथ', 'Jeete haath'],
  bonus: ['Exact-hit bonus', 'सटीक बोली बोनस', 'Exact bonus'], perTrick: ['Per bid trick', 'हर बोली हाथ पर', 'Har bid haath par'],
  miss: ['Miss score', 'चूक के अंक', 'Miss score'], restrict: ['Last bidder cannot make total = cards', 'आख़िरी बोली कुल = पत्ते नहीं बना सकती', 'Last bidder total = cards nahi kar sakta'],
  recordRound: ['Record round', 'राउंड दर्ज करें', 'Round record karo'], finishMatch: ['Finish & add to Tonight', 'खत्म करें, आज की रात में जोड़ें', 'Khatam karo, Tonight mein jodo'],
  spades: ['Spades', 'हुकुम', 'Hukum'], diamonds: ['Diamonds', 'ईंट', 'Eent'], clubs: ['Clubs', 'चिड़ी', 'Chidi'], hearts: ['Hearts', 'पान', 'Paan'],
  // rummy
  mode: ['Mode', 'मोड', 'Mode'], deals: ['Deals', 'डील', 'Deals'], firstDrop: ['First drop', 'पहला ड्रॉप', 'First drop'],
  middleDrop: ['Middle drop', 'बीच का ड्रॉप', 'Middle drop'], maximum: ['Max per deal', 'प्रति डील अधिकतम', 'Max per deal'],
  out: ['Out', 'बाहर', 'Out'], lowestWins: ['Lowest total wins.', 'सबसे कम कुल जीतता है।', 'Sabse kam total jeetta hai.'],
  // gully
  teamA: ['Team A', 'टीम A', 'Team A'], teamB: ['Team B', 'टीम B', 'Team B'], overs: ['Overs', 'ओवर', 'Overs'],
  perSide: ['Players per side', 'हर टीम में खिलाड़ी', 'Har team mein players'], lastAlone: ['Last batter bats alone', 'आख़िरी बल्लेबाज़ अकेले खेले', 'Last batter akela khelega'],
  wide: ['Wide', 'वाइड', 'Wide'], noball: ['No-ball', 'नो-बॉल', 'No-ball'], wicket: ['Wicket', 'विकेट', 'Wicket'],
  target: ['Target', 'लक्ष्य', 'Target'], need: ['Need {r} runs', '{r} रन चाहिए', '{r} runs chahiye'], tie: ['Match tied', 'मैच बराबर', 'Match tie'],
  innings: ['Innings', 'पारी', 'Innings'], tapTeams: ['Tap a player to switch team', 'टीम बदलने के लिए खिलाड़ी पर टैप करें', 'Team badalne ke liye player tap karo'],
  // lucky
  source: ['Draw from', 'किसमें से', 'Kisme se'], roster: ['Roster', 'टोली', 'Toli'], names: ['Names', 'नाम', 'Naam'], range: ['Numbers', 'नंबर', 'Numbers'],
  namesPh: ['One name per line', 'हर लाइन में एक नाम', 'Har line mein ek naam'], from: ['From', 'से', 'Se'], to: ['To', 'तक', 'Tak'],
  howMany: ['Winners', 'विजेता', 'Winners'], noRepeat: ['No repeats', 'दोबारा नहीं', 'Repeat nahi'], draw: ['Draw!', 'निकालो!', 'Nikalo!'],
  history: ['History', 'इतिहास', 'History'], clearHistory: ['Clear history', 'इतिहास मिटाएँ', 'History mitao'], drumroll: ['Drumroll…', 'ढोल बज रहा है…', 'Drumroll…'],
  // soundboard
  sb_drumroll: ['Drumroll', 'ढोल', 'Drumroll'], sb_applause: ['Applause', 'तालियाँ', 'Taaliyan'], sb_buzzer: ['Buzzer', 'बज़र', 'Buzzer'],
  sb_trombone: ['Sad trombone', 'उदास बाजा', 'Sad trombone'], sb_airhorn: ['Airhorn', 'हॉर्न', 'Airhorn'], sb_suspense: ['Suspense', 'सस्पेंस', 'Suspense'],
  sb_tada: ['Ta-da!', 'टा-डा!', 'Ta-da!'], sb_crickets: ['Crickets', 'झींगुर', 'Crickets'],
  mutedNote: ['Sound is muted in Settings.', 'सेटिंग्स में आवाज़ बंद है।', 'Settings mein sound mute hai.'],
  sbProvenance: ['Original clips synthesized in-app. Stops when the app goes to the background.', 'मूल आवाज़ें ऐप में बनाई गईं। ऐप पीछे जाने पर रुकती हैं।', 'Original sounds app mein bane. App background mein jaaye toh rukte hain.'],
  // santa
  exclusions: ['Who must not draw whom?', 'कौन किसे न निकाले?', 'Kaun kisko na nikaale?'], wish: ['Wish hint (optional)', 'इच्छा संकेत (वैकल्पिक)', 'Wish hint (optional)'],
  privateLinks: ['Private links', 'निजी लिंक', 'Private links'], handoff: ['Pass the phone', 'फ़ोन घुमाएँ', 'Phone ghumao'],
  makeDraw: ['Make the draw', 'ड्रॉ बनाएँ', 'Draw banao'], impossible: ['No valid draw — simplify exclusions.', 'मान्य ड्रॉ नहीं — रोक कम करें।', 'Valid draw nahi — exclusions kam karo.'],
  trust: ['Pass-the-phone trust: anyone holding the phone could peek. Use private links if that matters.', 'फ़ोन घुमाने में भरोसा चाहिए: फ़ोन वाला झांक सकता है। ज़रूरी हो तो निजी लिंक लें।', 'Phone ghumane mein trust chahiye: koi bhi jhaank sakta hai. Zaroori ho toh private links lo.'],
  shareLink: ['Send {n} their link', '{n} को उनका लिंक भेजें', '{n} ko unka link bhejo'], linkSent: ['Link ready', 'लिंक तैयार', 'Link ready'],
  organiserNote: ['You never see the full list. Each link shows only one person their match, for 45 days.', 'पूरी सूची आपको नहीं दिखती। हर लिंक 45 दिन तक सिर्फ़ एक व्यक्ति को उसका नाम दिखाता है।', 'Poori list aapko nahi dikhti. Har link 45 din tak sirf ek insaan ko uska match dikhata hai.'],
  revoke: ['Revoke this draw', 'यह ड्रॉ रद्द करें', 'Draw revoke karo'], giftFor: ['You are gifting', 'आप तोहफ़ा देंगे', 'Aap gift doge'],
  hold: ['Hold to see', 'देखने के लिए दबाए रखें', 'Dekhne ke liye dabaao'], release: ['Release to hide', 'छोड़ें तो छिपेगा', 'Chhodo toh chhupega'],
  passTo: ['Pass to {n}', '{n} को दें', '{n} ko do'], seenAll: ['Everyone has seen their match.', 'सबने अपना नाम देख लिया।', 'Sabne apna match dekh liya.'],
  needSignin: ['Private links need a connection.', 'निजी लिंक के लिए इंटरनेट चाहिए।', 'Private links ke liye internet chahiye.'],
  // lineup
  q1: ['Who is in the room?', 'कमरे में कौन है?', 'Room mein kaun hai?'], kids: ['Kids', 'बच्चे', 'Bachche'], elders: ['Elders', 'बड़े-बुज़ुर्ग', 'Bade-buzurg'],
  q2: ['What mood?', 'कैसा मूड?', 'Kaisa mood?'], chill: ['Chill', 'आराम', 'Chill'], loud: ['Loud', 'धमाल', 'Dhamaal'], brainy: ['Brainy', 'दिमाग़ी', 'Dimaagi'],
  q3: ['How much time?', 'कितना समय?', 'Kitna time?'], q4: ['Phones', 'फ़ोन', 'Phones'], onePhone: ['One phone', 'एक फ़ोन', 'Ek phone'], everyone: ['Everyone has one', 'सबके पास', 'Sabke paas'],
  online: ['We have internet', 'इंटरनेट है', 'Internet hai'], suggest: ['Suggest a lineup', 'लाइनअप सुझाएँ', 'Lineup suggest karo'],
  noMatch: ['Nothing fits all four answers. Try more time or allow everyone’s phones.', 'चारों जवाबों में कुछ फिट नहीं। ज़्यादा समय दें या सबके फ़ोन चुनें।', 'Chaaron jawaab mein kuch fit nahi. Zyada time do ya sabke phones chuno.'],
  minutes: ['{n} min', '{n} मिनट', '{n} min'], runLineup: ['Run back-to-back', 'एक के बाद एक चलाएँ', 'Back-to-back chalao'],
  upNow: ['Up now', 'अभी', 'Abhi'], resume: ['Resume lineup', 'लाइनअप जारी रखें', 'Lineup resume karo'], skip: ['Skip', 'छोड़ें', 'Skip'],
  markDone: ['Mark done', 'पूरा मानें', 'Done maano'], lineupDone: ['Lineup complete!', 'लाइनअप पूरा!', 'Lineup poora!'], endLineup: ['End lineup', 'लाइनअप बंद करें', 'Lineup band karo'],
  progress: ['{a} of {b} played', '{b} में से {a} खेले', '{b} mein se {a} khele'], room: ['Room', 'रूम', 'Room'], pass: ['Pass', 'पास', 'Pass'],
  autoAdvance: ['Finishing a round moves the lineup on automatically.', 'राउंड पूरा होते ही लाइनअप आगे बढ़ता है।', 'Round khatam hote hi lineup aage badhta hai.'],
  // groups
  newGroup: ['New group', 'नया ग्रुप', 'Naya group'], groupName: ['Group name', 'ग्रुप का नाम', 'Group ka naam'],
  noGroups: ['No groups yet', 'अभी कोई ग्रुप नहीं', 'Abhi koi group nahi'], noGroupsBody: ['Save tonight’s crew as a group to track wins across nights.', 'रातों के पार जीत देखने के लिए आज की टोली को ग्रुप बनाएँ।', 'Raaton ke paar jeet dekhne ke liye aaj ki toli ko group banao.'],
  saveNight: ['Save tonight to this group', 'आज की रात इस ग्रुप में सहेजें', 'Aaj ki raat is group mein save karo'], nightSaved: ['Night saved (counted once).', 'रात सहेजी (एक बार गिनी)।', 'Raat save hui (ek baar gini).'],
  noRounds: ['No rounds tonight yet.', 'आज अभी कोई राउंड नहीं।', 'Aaj abhi koi round nahi.'], useRoster: ['Use as tonight’s roster', 'आज की टोली बनाएँ', 'Aaj ki toli banao'],
  nights: ['Nights', 'रातें', 'Raatein'], wins: ['Wins', 'जीत', 'Jeet'], trophies: ['Trophies', 'ट्रॉफ़ी', 'Trophies'], streak: ['Best streak', 'सबसे लंबा सिलसिला', 'Best streak'],
  hall: ['Hall of Fame', 'हॉल ऑफ़ फ़ेम', 'Hall of Fame'], h2h: ['Head-to-head', 'आमने-सामने', 'Aamne-saamne'], byGame: ['Wins by game', 'खेल के हिसाब से जीत', 'Game wise jeet'],
  members: ['Members', 'सदस्य', 'Members'], beats: ['beat {n} ×{c}', '{n} को ×{c} हराया', '{n} ko ×{c} haraya'],
  synced: ['Synced', 'सिंक हुआ', 'Synced'], localOnly: ['Saved on this phone. Sync failed — tap to retry.', 'इस फ़ोन पर सहेजा। सिंक नहीं हुआ — फिर कोशिश करें।', 'Is phone par save. Sync fail — retry karo.'],
  syncMode: ['Sync: {m}', 'सिंक: {m}', 'Sync: {m}'],
  // packs
  newPack: ['New pack', 'नया पैक', 'Naya pack'], packName: ['Pack name', 'पैक का नाम', 'Pack ka naam'], game: ['Game', 'खेल', 'Game'],
  lang: ['Language', 'भाषा', 'Bhasha'], level: ['Level', 'स्तर', 'Level'], family: ['Family', 'परिवार', 'Family'], friends: ['Friends', 'दोस्त', 'Friends'],
  items: ['Cards', 'कार्ड', 'Cards'], addItem: ['Add card', 'कार्ड जोड़ें', 'Card jodo'], bulk: ['Paste many (one per line)', 'कई चिपकाएँ (हर लाइन एक)', 'Bahut saare paste karo (har line ek)'],
  addLines: ['Add lines', 'लाइनें जोड़ें', 'Lines jodo'], banned: ['5 banned words, comma-separated', '5 मना शब्द, कॉमा से', '5 banned words, comma se'],
  category: ['Category', 'श्रेणी', 'Category'], film: ['Film', 'फ़िल्म', 'Film'], text: ['Card text', 'कार्ड का पाठ', 'Card text'],
  noPacks: ['No custom packs', 'कोई अपना पैक नहीं', 'Koi custom pack nahi'], noPacksBody: ['Write inside jokes, family names, office trivia. Plain text only.', 'घर के मज़ाक, नाम, ऑफ़िस सवाल लिखें। केवल सादा पाठ।', 'Ghar ke jokes, naam, office trivia likho. Sirf plain text.'],
  limit: ['{a}/{b} packs', '{a}/{b} पैक', '{a}/{b} packs'], unlimited: ['Unlimited packs (premium)', 'असीमित पैक (प्रीमियम)', 'Unlimited packs (premium)'],
  limitHit: ['Free limit reached. Delete a pack or go premium.', 'मुफ़्त सीमा पूरी। पैक हटाएँ या प्रीमियम लें।', 'Free limit poori. Pack hatao ya premium lo.'],
  share: ['Share privately', 'निजी रूप से साझा करें', 'Private share karo'], shareNote: ['Anyone with the link can preview and add it. Not listed anywhere.', 'लिंक वाला कोई भी देख कर जोड़ सकता है। कहीं सूचीबद्ध नहीं।', 'Link wala koi bhi dekh kar jod sakta hai. Kahin listed nahi.'],
  openQr: ['Open QR page', 'QR पेज खोलें', 'QR page kholo'], importPack: ['Add from a link', 'लिंक से जोड़ें', 'Link se jodo'], linkPh: ['Paste pack link or code', 'पैक लिंक या कोड चिपकाएँ', 'Pack link ya code paste karo'],
  preview: ['Preview', 'झलक', 'Preview'], addMine: ['Add to my packs', 'मेरे पैक में जोड़ें', 'Mere packs mein jodo'], report: ['Report', 'रिपोर्ट करें', 'Report karo'],
  reported: ['Reported. The link is hidden until reviewed.', 'रिपोर्ट हुई। समीक्षा तक लिंक छिपा रहेगा।', 'Report ho gaya. Review tak link chhupa rahega.'],
  usePack: ['Card pack', 'कार्ड पैक', 'Card pack'], builtIn: ['Built-in', 'पहले से', 'Built-in'],
  generate: ['Draft with AI', 'AI से ड्राफ़्ट', 'AI se draft'], genDesc: ['Describe the pack', 'पैक के बारे में लिखें', 'Pack describe karo'],
  genPremium: ['AI drafts need a signed-in premium account.', 'AI ड्राफ़्ट के लिए साइन-इन प्रीमियम खाता चाहिए।', 'AI draft ke liye signed-in premium account chahiye.'],
  mock: ['Development mock — not real AI. Edit before saving.', 'डेवलपमेंट मॉक — असली AI नहीं। सहेजने से पहले बदलें।', 'Development mock — asli AI nahi. Save se pehle edit karo.'],
  remaining: ['{n} drafts left this month', 'इस महीने {n} ड्राफ़्ट बचे', 'Is mahine {n} drafts bache'],
  unsaved: ['Not saved yet', 'अभी सहेजा नहीं', 'Abhi save nahi'],
  // review
  claimOwner: ['Claim reviewer (development)', 'समीक्षक बनें (डेवलपमेंट)', 'Reviewer bano (development)'], noReports: ['No open reports.', 'कोई खुली रिपोर्ट नहीं।', 'Koi open report nahi.'],
  approve: ['Approve', 'मंज़ूर', 'Approve'], remove: ['Remove', 'हटाएँ', 'Hatao'],
  // occasions
  birthday: ['Birthday', 'जन्मदिन', 'Birthday'], sangeet: ['Sangeet', 'संगीत', 'Sangeet'], kitty: ['Kitty party', 'किटी पार्टी', 'Kitty party'], office: ['Office', 'ऑफ़िस', 'Office'], kidsOcc: ['Kids party', 'बच्चों की पार्टी', 'Kids party'],
  birthdayStar: ['Birthday star', 'जन्मदिन वाले', 'Birthday star'], bride: ['Bride’s side', 'दुल्हन पक्ष', 'Ladki wale'], groom: ['Groom’s side', 'दूल्हा पक्ष', 'Ladke wale'],
  couple: ['The couple', 'जोड़ी', 'Jodi'], applyOcc: ['Set up this occasion', 'यह मौका सेट करें', 'Yeh occasion set karo'], activeOcc: ['Tonight’s occasion', 'आज का मौका', 'Aaj ka occasion'],
  clearOcc: ['Clear occasion', 'मौका हटाएँ', 'Occasion hatao'], kidsLock: ['Kid-safe: family content only, big controls, movement games first.', 'बच्चों के लिए सुरक्षित: केवल परिवार सामग्री, बड़े बटन, पहले हलचल वाले खेल।', 'Kid-safe: sirf family content, bade buttons, pehle movement games.'],
  officeNote: ['Family-only icebreakers, play in two teams.', 'केवल परिवार स्तर के आइसब्रेकर, दो टीमों में।', 'Sirf family icebreakers, do teams mein.'],
  kitnaAbout: ['Kitna Jaante Ho? is queued about {n}. Pick them as the star in the room.', 'कितना जानते हो? {n} के बारे में है। रूम में उन्हें स्टार चुनें।', 'Kitna Jaante Ho? {n} ke baare mein hai. Room mein unhe star chuno.'],
  coupleQuiz: ['Kitna Jaante Ho? runs as the couple quiz.', 'कितना जानते हो? जोड़ी क्विज़ बनेगा।', 'Kitna Jaante Ho? couple quiz banega.'],
  roomPack: ['Card pack for the room', 'रूम के लिए कार्ड पैक', 'Room ke liye card pack'],
  roomPackNote: ['The room gets a private link to this pack only. Language and level follow the pack.', 'रूम को केवल इस पैक का निजी लिंक मिलता है। भाषा और स्तर पैक के अनुसार।', 'Room ko sirf is pack ka private link milta hai. Bhasha aur level pack ke hisaab se.'],
  familyLocked: ['Family-only while this occasion is on.', 'इस मौके के दौरान केवल परिवार सामग्री।', 'Is occasion ke dauraan sirf family content.'],
  crownFor: ['Birthday star: {n}', 'जन्मदिन वाले: {n}', 'Birthday star: {n}'],
  teamsFromSides: ['Teams follow bride’s and groom’s sides.', 'टीमें दुल्हन और दूल्हा पक्ष से बनीं।', 'Teams ladki wale vs ladke wale.'],
  noBuiltIn: ['This pack has no usable cards for this game.', 'इस पैक में इस खेल के लिए कार्ड नहीं।', 'Is pack mein is game ke cards nahi.'],
  // mystery
  myIntro: ['Six guests, six private character sheets, three timed clue rounds, one accusation. Nobody is harmed — something precious is simply missing.', 'छह मेहमान, छह निजी किरदार, तीन समयबद्ध सुराग, एक आरोप। किसी को नुकसान नहीं — बस कुछ कीमती गायब है।', 'Chhe mehmaan, chhe private character, teen timed clue rounds, ek ilzaam. Kisi ko nuksaan nahi — bas kuch keemti gayab hai.'],
  englishOnly: ['Story content is English only in this sample kit. Buttons follow your app language.', 'इस नमूना किट की कहानी केवल अंग्रेज़ी में है। बटन आपकी ऐप भाषा में हैं।', 'Is sample kit ki kahani sirf English mein hai. Buttons aapki app bhasha mein.'],
  mySteps1: ['Everyone joins the room on their own phone (exactly 6).', 'सब अपने फ़ोन से रूम में जुड़ें (ठीक 6)।', 'Sab apne phone se room join karein (exactly 6).'],
  mySteps2: ['Read your private sheet. Never show it.', 'अपना निजी पन्ना पढ़ें। किसी को न दिखाएँ।', 'Apna private sheet padho. Kisi ko mat dikhao.'],
  mySteps3: ['Discuss each clue round, then accuse. The TV shows only public clues.', 'हर सुराग पर बात करें, फिर आरोप लगाएँ। टीवी पर केवल सार्वजनिक सुराग।', 'Har clue round discuss karo, phir ilzaam. TV par sirf public clues.'],
  openMystery: ['Open mystery room', 'रहस्य रूम खोलें', 'Mystery room kholo'], free: ['Free sample kit', 'मुफ़्त नमूना किट', 'Free sample kit'],
  // transport
  tpNote: ['This runs a real game engine entirely in this phone’s memory with six simulated seats. Nothing leaves the device. It is a prototype of hosting without a server — it does not use Wi-Fi, hotspot or LAN.', 'यह असली गेम इंजन को केवल इस फ़ोन की मेमोरी में छह नकली सीटों के साथ चलाता है। कुछ भी बाहर नहीं जाता। यह सर्वर के बिना होस्टिंग का प्रोटोटाइप है — Wi-Fi, हॉटस्पॉट या LAN नहीं।', 'Yeh asli game engine sirf is phone ki memory mein chhe nakli seats ke saath chalata hai. Kuch bahar nahi jaata. Server ke bina hosting ka prototype — Wi-Fi, hotspot ya LAN nahi.'],
  viewAs: ['View as', 'किसकी नज़र से', 'Kiski nazar se'], host: ['Host', 'होस्ट', 'Host'], table: ['TV', 'टीवी', 'TV'],
  actAs: ['Try “start” as this seat', 'इस सीट से “शुरू” आज़माएँ', 'Is seat se “start” try karo'], rejected: ['Rejected: {e}', 'अस्वीकार: {e}', 'Reject: {e}'],
  accepted: ['Accepted', 'स्वीकार', 'Accepted'], log: ['Transport log', 'ट्रांसपोर्ट लॉग', 'Transport log'], restart: ['Restart demo', 'डेमो फिर शुरू', 'Demo restart'],
  voteAs: ['Accuse as this seat', 'इस सीट से आरोप', 'Is seat se ilzaam'], skipTimer: ['Skip clue timer (demo clock)', 'सुराग टाइमर छोड़ें (डेमो घड़ी)', 'Clue timer skip (demo clock)'],
} satisfies Record<string, Tri>;
export type XKey = keyof typeof T;
export type X = ((k: XKey, vars?: Record<string, string | number>) => string) & { lang: 'en' | 'hi' | 'hinglish' };
import { isRegionalUiLang, trPhrase } from '@party-night/tokens/src/regional';

export function xc(lang: string): X {
  const l = lang === 'hi' || lang === 'hinglish' ? lang : 'en';
  const i = l === 'hi' ? 1 : l === 'hinglish' ? 2 : 0;
  const fn = ((k: XKey, vars?: Record<string, string | number>) => {
    let s: string = isRegionalUiLang(lang) ? trPhrase(lang, T[k][0]) : T[k][i];
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
    return s;
  }) as X;
  fn.lang = l;
  return fn;
}
