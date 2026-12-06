import type {AppLang,Lang} from '@party-night/content';
import {isRegionalUiLang,translateFor} from '@party-night/tokens/src/regional';
export interface JasoosCopy{vote:string;yes:string;no:string;rule:string;nominee:(name:string)=>string;rejected:string;guess:string}
const COPY:Record<Lang,JasoosCopy>={
  en:{vote:'Private accusation vote',yes:'Yes — accuse',no:'No — keep asking',rule:'Everyone votes privately. More than half of all players must agree. A tie or rejection resumes questions; the original clock keeps running.',nominee:(name:string)=>`Is ${name} the Jasoos?`,rejected:'No majority. Keep asking questions.',guess:'Jasoos: guess the location'},
  hi:{vote:'निजी आरोप मतदान',yes:'हाँ — आरोप सही',no:'नहीं — सवाल जारी',rule:'सभी निजी वोट दें। कुल खिलाड़ियों में आधे से ज़्यादा की सहमति ज़रूरी है। बराबरी या असहमति पर सवाल जारी रहेंगे; पुरानी घड़ी चलती रहेगी।',nominee:(name:string)=>`क्या ${name} जासूस है?`,rejected:'बहुमत नहीं मिला। सवाल जारी रखें।',guess:'जासूस: जगह का अंदाज़ा लगाएँ'},
  hinglish:{vote:'Private accusation vote',yes:'Haan — accuse karo',no:'Nahi — sawaal jaari',rule:'Sab privately vote karein. Total players ke aadhe se zyada haan chahiye. Tie ya rejection par sawaal jaari; purana timer chalta rahega.',nominee:(name:string)=>`Kya ${name} Jasoos hai?`,rejected:'Majority nahi mili. Sawaal jaari rakho.',guess:'Jasoos: location guess karo'},
};
export const jasoosBallotText=(lang:AppLang):JasoosCopy=>isRegionalUiLang(lang)?translateFor(lang,COPY.en):(COPY as Record<string,JasoosCopy>)[lang]??COPY.en;
