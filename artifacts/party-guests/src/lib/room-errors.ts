import type {UiLang} from './i18n';
import {trPhrase} from '../../../../packages/tokens/src/regional-core';
export const ROOM_ERROR_COPY=new Map<string,[string,string]>([
  ['Use an Indian mobile number with +91',['+91 के साथ भारतीय मोबाइल नंबर डालें।','+91 ke saath Indian mobile number daalo.']],
  ['Confirm age and read the current privacy notice',['उम्र की पुष्टि करें और मौजूदा गोपनीयता सूचना पढ़ें।','Umar confirm karo aur current privacy notice padho.']],
  ['Too many OTP sends. Try again in one hour.',['बहुत बार कोड भेजा गया। एक घंटे बाद कोशिश करें।','Bahut baar code bheja. Ek ghante baad try karo.']],
  ['Wait before resending, or try again later',['दोबारा भेजने से पहले रुकें या बाद में कोशिश करें।','Resend se pehle ruko ya baad mein try karo.']],
  ['Verification session expired or locked',['सत्यापन सत्र समाप्त या बंद है। फिर से शुरू करें।','Verification session expire ya lock hai. Phir shuru karo.']],
  ['Incorrect development code',['विकास वाला कोड गलत है।','Development code galat hai.']],
  ['Firebase verification failed. No development fallback was used.',['Firebase सत्यापन विफल हुआ। विकास मॉक इस्तेमाल नहीं किया गया।','Firebase verification fail hua. Development mock use nahi hua.']],
  ['Native handoff expired or invalid',['ऐप का हस्तांतरण समाप्त या अमान्य है। ऐप से फिर शुरू करें।','App handoff expire ya invalid hai. App se phir shuru karo.']],
  ['Sign in again',['फिर से साइन इन करें।','Phir sign in karo.']],
  ['That matches the true answer. Write another fake.',['यह असली जवाब से मिलता है। कोई दूसरा नकली जवाब लिखें।','Yeh asli jawab se milta hai. Koi doosra fake jawab likho.']],
  ['Write an answer of 1–200 characters',['1–200 अक्षरों का जवाब लिखें।','1–200 characters ka jawab likho.']],
  ['Choose someone else’s answer',['किसी और का जवाब चुनें।','Kisi aur ka jawab chuno.']],
  ['Your answer is already saved',['आपका जवाब पहले ही सहेजा जा चुका है।','Tumhara jawab pehle hi save ho chuka hai.']],
  ['Already voted',['आप वोट दे चुके हैं।','Tum vote de chuke ho.']],
  ['Guess already saved',['यह अंदाज़ा पहले ही सहेजा जा चुका है।','Yeh guess pehle hi save ho chuka hai.']],
  ['This phase has ended',['इस चरण का समय पूरा हो गया।','Is phase ka time poora ho gaya.']],
  ['Choose one of the two names',['दोनों नामों में से एक चुनें।','Dono naamon mein se ek chuno.']],
  ['Choose two partners',['दोनों साथी चुनें।','Dono partners chuno.']],
  ['Choose one star',['एक स्टार चुनें।','Ek star chuno.']],
  ['Wait for your answer phase',['अपने जवाब देने की बारी का इंतज़ार करें।','Apne jawab dene ki baari ka wait karo.']],
  ['Player is not active',['खिलाड़ी अब इस खेल में नहीं है।','Player ab is game mein nahi hai.']],
]);
export function localizeRoomError(error:string,lang:UiLang):string{
  if(lang!=='hi'&&lang!=='hinglish')return trPhrase(lang,error);
  return ROOM_ERROR_COPY.get(error)?.[lang==='hi'?0:1]??error;
}
