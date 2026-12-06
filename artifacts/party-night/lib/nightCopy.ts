import type { Href } from 'expo-router';
import type { PartyState } from '@party-night/engine';
import { pickCopy, localeTag } from '@/lib/tx';
import { GAMES } from '@/lib/i18n';
import { gameHref, gameUI, isPartyId } from '@/lib/gameCopy';
import { advHref, advUI, isAdvId } from '@/lib/advancedCopy';
import { isM7Id, m7Copy } from '@/lib/m7Copy';
import { m7Href } from '@/lib/m7Nav';
import { writingName } from '@/lib/writingCopy';
import type { AppLang } from '@party-night/content';
import type { RoundRecord } from '@/lib/store';

/** Copy for night archive, resume and developer screens. Regional languages use machine text (review). */
const en = {
  tonight: 'Tonight',
  endNight: 'End night',
  finishFirst: 'A game is still in progress. Finish it or end that game first, then end the night.',
  endTitle: 'End tonight?',
  endBody: 'Tonight gets archived and a fresh night starts with your next game. Players and past nights stay saved.',
  archived: 'Past nights',
  archivedEmpty: 'No ended nights yet.',
  nightOf: (d: string) => `Night of ${d}`,
  ended: 'Ended',
  idle: 'Ended after a quiet spell',
  viewing: 'Viewing an archived night',
  backTonight: 'Back to tonight',
  tonightPts: 'Tonight points',
  tonightPtsSub: 'Placement points from every game, so a 1000-point poker win and a charades win count fairly.',
  raw: 'Game score',
  legacy: 'Old round: participation only',
  roundsN: (n: number) => (n === 1 ? '1 round' : `${n} rounds`),
  resumeTitle: 'Pick up where you left off',
  resumeGame: 'Game in progress',
  resumeTool: 'Score keeper open',
  resumeLineup: 'Lineup in progress',
  resumePlayers: (n: number) => (n === 1 ? '1 player' : `${n} players`),
  resume: 'Resume',
  judgement: 'Judgement',
  rummy: 'Rummy',
  gully: 'Gully cricket',
  haptics: 'Vibration',
  hapticsSub: 'Buzz on taps, reveals and timers',
  dev: 'Developer menu',
  devSub: 'Debug builds only',
  fill: 'Fill sample players',
  fillSub: 'Adds sample players up to 20. Existing players are never changed.',
  added: (n: number) => (n === 0 ? 'Roster is full or already has these players.' : `Added ${n} sample players.`),
  devOnly: 'Not available in this build.',
};
type NightCopy = typeof en;
const hi: NightCopy = {
  tonight: 'आज रात',
  endNight: 'रात खत्म करें',
  finishFirst: 'एक गेम अभी चल रहा है। पहले उसे पूरा करें या खत्म करें, फिर रात खत्म करें।',
  endTitle: 'आज की रात खत्म करें?',
  endBody: 'आज की रात संग्रह में चली जाएगी और अगले गेम से नई रात शुरू होगी। खिलाड़ी और पुरानी रातें सुरक्षित रहेंगी।',
  archived: 'पिछली रातें',
  archivedEmpty: 'अभी कोई रात खत्म नहीं हुई।',
  nightOf: d => `${d} की रात`,
  ended: 'खत्म',
  idle: 'काफ़ी देर शांति के बाद खत्म',
  viewing: 'संग्रहित रात देख रहे हैं',
  backTonight: 'आज रात पर लौटें',
  tonightPts: 'आज रात के अंक',
  tonightPtsSub: 'हर गेम के स्थान के आधार पर अंक, ताकि पोकर के 1000 अंक और डम्ब शराड्स की जीत बराबर गिनें।',
  raw: 'गेम स्कोर',
  legacy: 'पुराना राउंड: सिर्फ़ भागीदारी',
  roundsN: n => `${n} राउंड`,
  resumeTitle: 'जहाँ छोड़ा था वहीं से',
  resumeGame: 'गेम चल रहा है',
  resumeTool: 'स्कोरकीपर खुला है',
  resumeLineup: 'लाइनअप चल रहा है',
  resumePlayers: n => `${n} खिलाड़ी`,
  resume: 'जारी रखें',
  judgement: 'जजमेंट',
  rummy: 'रमी',
  gully: 'गली क्रिकेट',
  haptics: 'वाइब्रेशन',
  hapticsSub: 'टैप, रिवील और टाइमर पर कंपन',
  dev: 'डेवलपर मेन्यू',
  devSub: 'सिर्फ़ डिबग बिल्ड में',
  fill: 'नमूना खिलाड़ी भरें',
  fillSub: '20 तक नमूना खिलाड़ी जोड़ता है। मौजूदा खिलाड़ी कभी नहीं बदलते।',
  added: n => (n === 0 ? 'रोस्टर भरा है या ये खिलाड़ी पहले से हैं।' : `${n} नमूना खिलाड़ी जोड़े गए।`),
  devOnly: 'इस बिल्ड में उपलब्ध नहीं।',
};
const hinglish: NightCopy = {
  tonight: 'Aaj raat',
  endNight: 'Raat khatam karo',
  finishFirst: 'Ek game abhi chal raha hai. Pehle use poora karo ya game khatam karo, phir raat khatam karo.',
  endTitle: 'Aaj ki raat khatam karein?',
  endBody: 'Aaj ki raat archive ho jaayegi aur agle game se nayi raat shuru hogi. Players aur purani raatein save rahengi.',
  archived: 'Pichhli raatein',
  archivedEmpty: 'Abhi koi raat khatam nahi hui.',
  nightOf: d => `${d} ki raat`,
  ended: 'Khatam',
  idle: 'Kaafi der shaanti ke baad khatam',
  viewing: 'Archived raat dekh rahe ho',
  backTonight: 'Aaj raat pe wapas',
  tonightPts: 'Aaj raat ke points',
  tonightPtsSub: 'Har game mein position ke points, taaki poker ke 1000 aur charades ki jeet barabar gine.',
  raw: 'Game score',
  legacy: 'Purana round: sirf participation',
  roundsN: n => `${n} round`,
  resumeTitle: 'Jahan chhoda tha wahin se',
  resumeGame: 'Game chal raha hai',
  resumeTool: 'Scorekeeper khula hai',
  resumeLineup: 'Lineup chal raha hai',
  resumePlayers: n => `${n} players`,
  resume: 'Resume',
  judgement: 'Judgement',
  rummy: 'Rummy',
  gully: 'Gully cricket',
  haptics: 'Vibration',
  hapticsSub: 'Tap, reveal aur timer pe buzz',
  dev: 'Developer menu',
  devSub: 'Sirf debug builds mein',
  fill: 'Sample players bharo',
  fillSub: '20 tak sample players add karta hai. Purane players kabhi nahi badalte.',
  added: n => (n === 0 ? 'Roster full hai ya ye players pehle se hain.' : `${n} sample players add hue.`),
  devOnly: 'Is build mein available nahi.',
};
export const nightCopy = (lang: string): NightCopy => pickCopy({ en, hi, hinglish }, lang);

export const nightDate = (at: number, lang: string) =>
  new Date(at).toLocaleDateString(localeTag(lang), { day: 'numeric', month: 'short', year: 'numeric' });

export function gameName(game: string, lang: AppLang, imposterName: string): string {
  if (game === 'imposter') return imposterName;
  if (isPartyId(game)) return gameUI(lang).games[game].name;
  if (isAdvId(game)) return advUI(lang).games[game].name;
  if (isM7Id(game)) return m7Copy(lang).games[game].name;
  return writingName(game, lang) ?? GAMES.find(g => g.id === game)?.name ?? game;
}

/** Route to an in-progress pass-and-play game; mirrors the Games tab mapping. */
export function resumeHref(s: PartyState): Href {
  if (isM7Id(s.gameId)) return m7Href(s.gameId, 'play');
  if (isAdvId(s.gameId)) return advHref(s.gameId, 'play');
  return gameHref(s.gameId, 'play');
}

export const isLegacy = (r: RoundRecord) => r.outcome?.basis === 'legacy-participation';
