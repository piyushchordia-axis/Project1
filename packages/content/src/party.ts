import catalog from './packs/party-starters.json';
import roomCatalog from './packs/room-starters.json';
import parcelCatalog from './packs/parcel-starters.json';
import nextCatalog from './packs/milestone6-starters.json';
import m7Catalog from './packs/milestone7-starters.json';
import regionalA from './packs/regional-mr-gu.json';
import regionalB from './packs/regional-ta-te-bn.json';
import type { GameItem } from '@party-night/engine';
import { BASE_LANGS, isAppLang, isRegionalLang, REGIONAL_LANGS, type ContentLang, type Lang, type Level, type RegionalLang } from './schema';
export interface GamePack {
  id:string; gameId:string; lang:ContentLang; tier:'free'|'premium';level:Level;version:number;items:GameItem[];
  /** Present on machine-written regional packs until a native speaker signs off. */
  reviewStatus?:'needs native review';
}
const source:Record<string,Record<Lang,string[]>>={...catalog,...roomCatalog,...nextCatalog,...m7Catalog,draw:catalog.sarpephone,parcel:parcelCatalog};
/** Games with regional starter decks (Milestone 10). Imposter regional packs live in index.ts as word packs. */
export const REGIONAL_GAME_IDS=['imposter','charades','sarpephone','matbolna','tod','nhie'] as const;
export const M7_GAME_IDS=['nakli','ulta','handcricket','ekminute','gunguna'] as const;
const regionalRaw={...regionalA,...regionalB} as Record<RegionalLang,Record<string,string[]>>;
/** Raw regional rows, exported for the imposter word packs and the review list. */
export const regionalRows=(lang:RegionalLang,gameId:string):string[]=>regionalRaw[lang]?.[gameId]??[];

/** Content languages that really have a starter deck for this game. Never pretend a translation exists. */
export function contentLangsFor(gameId:string):ContentLang[]{
  const base=source[gameId]||gameId==='imposter'?[...BASE_LANGS]:[];
  const regional=REGIONAL_LANGS.filter(l=>regionalRows(l,gameId).length>0);
  return [...base,...regional];
}
export const hasContent=(gameId:string,lang:ContentLang)=>contentLangsFor(gameId).includes(lang);
/** If the wanted language has no deck, the closest honest choice: same language, else English. */
export function fallbackContentLang(gameId:string,wanted:ContentLang):ContentLang{
  const langs=contentLangsFor(gameId);
  if(langs.includes(wanted))return wanted;
  return langs.includes('en')?'en':langs[0]??'en';
}

const placeWord:Record<Lang,string>={en:'Place',hi:'जगह',hinglish:'Jagah'};
const commentary:Record<Lang,string>={en:'Commentary',hi:'कमेंट्री',hinglish:'Commentary'};

function parseRow(gameId:string,lang:ContentLang,raw:string,index:number):GameItem{
  const [first,second,...rest]=raw.split('|');
  const base={id:`${gameId}-${lang}-${index+1}`,text:first!};
  const baseLang=(isRegionalLang(lang)?'en':lang) as Lang;
  if(gameId==='jhootha')return {...base,answer:second!,reviewStatus:'needs fact check'};
  if(gameId==='kitna')return {...base,text:second!,category:first!};
  if(gameId==='jasoos')return {...base,roles:second!.split(','),category:placeWord[baseLang]};
  if(gameId==='matbolna')return {...base,banned:second!.split(',')};
  if(gameId==='emoji')return {...base,answer:second!};
  if(gameId==='tod')return {...base,text:second!,category:first!};
  if(gameId==='parcel')return {...base,category:'forfeit'};
  if(gameId==='wyr')return {...base,options:[second!,rest[0]!]};
  if(gameId==='nakli')return {...base,text:second!,category:first!};
  if(gameId==='handcricket')return {...base,category:commentary[baseLang]};
  if(gameId==='ekminute')return {...base,supplies:(second??'').split(',').map(s=>s.trim()).filter(Boolean)};
  if(gameId==='gunguna')return {...base,answer:second!};
  if(gameId==='quiz'){
    // Rotate correct answers so the starter set never teaches "always tap first".
    const offset=index%4,answers=[...rest];
    const options=answers.map((_,j)=>answers[(j-offset+4)%4]!);
    return {...base,text:second!,category:first!,options,correct:offset};
  }
  return base;
}

export function getGamePack(gameId:string,lang:ContentLang,level:Level='family'):GamePack {
  const regional=isRegionalLang(lang);
  // Regional decks are family-level only; friends/spicy fall back to an empty pack, never invented content.
  const rows=level==='spicy'?[]:regional?(level==='family'?regionalRows(lang,gameId):[]):source[gameId]?.[lang as Lang]??[];
  const items=rows.map((raw,index)=>{
    const item=parseRow(gameId,lang,raw,index);
    return regional?{...item,reviewStatus:'needs native review' as const}:item;
  });
  const pack:GamePack={id:`${gameId}-${level}-${lang}`,gameId,lang,tier:'free',level,version:1,items};
  if(regional)pack.reviewStatus='needs native review';
  if(rows.length)validateGamePack(pack);
  return pack;
}
export const starterGameIds=Object.keys(source);
/** Safe household supplies for Ek Minute. Nothing sharp, no fire, no food-eating or alcohol. */
export const SUPPLY_IDS=['cups','coins','spoon','plates','paper','balloon','cards','bottle','books','straws','pasta','socks','pens','pingpong','cotton','bands','tissue','basket','pillow','clips'] as const;
export type SupplyId=typeof SUPPLY_IDS[number];
const BANNED_CHALLENGE=/\b(fire|flame|lighter|match(?:es|stick)|candle|knife|knives|blade|scissors|needle|razor|glass bottle|eat|eating|swallow|alcohol|beer|wine|vodka|shot)\b/i;
export function validateGamePack(value:unknown):GamePack {
  if(!value||typeof value!=='object')throw new Error('Invalid game pack');
  const p=value as GamePack;
  if(!p.id||!p.gameId||!isAppLang(p.lang)||!['free','premium'].includes(p.tier)||!['family','friends','spicy'].includes(p.level)||!Number.isInteger(p.version)||p.version<1||!Array.isArray(p.items))throw new Error('Invalid pack metadata');
  const regional=isRegionalLang(p.lang);
  if(regional&&p.reviewStatus!=='needs native review')throw new Error('Regional packs must be tagged needs native review');
  if(p.level!=='spicy'&&p.items.length<(p.gameId==='quiz'?40:25))throw new Error('Starter pack is too small');
  const ids=new Set<string>();
  for(const i of p.items){
    if(typeof i.id!=='string'||!i.id||typeof i.text!=='string'||!i.text.trim()||ids.has(i.id))throw new Error('Invalid or duplicate item');
    ids.add(i.id);
    if(regional&&i.reviewStatus!=='needs native review')throw new Error('Regional items must be tagged needs native review');
    if(p.gameId==='matbolna'&&(i.banned?.length!==5||i.banned.some(w=>!w.trim())))throw new Error('Five banned words required');
    if(p.gameId==='emoji'&&!i.answer?.trim())throw new Error('Puzzle answer missing');
    if(p.gameId==='jhootha'&&(!i.answer?.trim()||i.reviewStatus!=='needs fact check'))throw new Error('Trivia needs a true answer and a fact-check tag');
    if(p.gameId==='jasoos'&&!i.roles?.length)throw new Error('Location roles missing');
    if(p.gameId==='tod'&&!['truth','dare'].includes(i.category??''))throw new Error('Truth or dare needs a truth/dare tag');
    if(p.gameId==='nakli'&&!i.category?.trim())throw new Error('Nakli Artist needs a category for the fake');
    if(p.gameId==='gunguna'&&!i.answer?.trim())throw new Error('Gunguna needs the film name');
    if(p.gameId==='ekminute'){
      if(!Array.isArray(i.supplies)||i.supplies.some(s=>!(SUPPLY_IDS as readonly string[]).includes(s)))throw new Error('Unknown Ek Minute supply');
      if(BANNED_CHALLENGE.test(i.text))throw new Error('Unsafe Ek Minute challenge');
    }
    if(p.gameId==='quiz'&&(!i.options||i.options.length!==4||i.options.some(o=>typeof o!=='string'||!o.trim())||!Number.isInteger(i.correct)||i.correct!<0||i.correct!>3))throw new Error('Invalid quiz question');
  }
  return p;
}
