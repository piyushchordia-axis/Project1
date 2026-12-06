import familyEn from './packs/imposter-family-en.json';
import familyHi from './packs/imposter-family-hi.json';
import familyHinglish from './packs/imposter-family-hinglish.json';
import friendsEn from './packs/imposter-friends-en.json';
import friendsHi from './packs/imposter-friends-hi.json';
import friendsHinglish from './packs/imposter-friends-hinglish.json';
import spicyEn from './packs/imposter-spicy-en.json';
import spicyHi from './packs/imposter-spicy-hi.json';
import spicyHinglish from './packs/imposter-spicy-hinglish.json';
import { validatePack, type ContentLang, type Level } from './schema';
import { regionalImposterPacks } from './regional';
export * from './schema';
export * from './party';
export * from './remote';
export * from './regional';
export const imposterPacks = [familyEn, familyHi, familyHinglish, friendsEn, friendsHi, friendsHinglish, spicyEn, spicyHi, spicyHinglish, ...regionalImposterPacks].map(validatePack);
export function selectPack(lang: ContentLang, level: Level = 'family') {
  return imposterPacks.find(pack => pack.lang === lang && pack.level === level);
}
