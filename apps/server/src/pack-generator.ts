import {getGamePack,selectPack,type Lang} from '@party-night/content';
import {maskFamilyText,validateCustomPack,type CustomPack} from '@party-night/engine';
export interface GenerationInput{description:string;gameId:string;lang:Lang;level:'family'|'friends';id:string}
export interface PackGenerator{readonly mock:boolean;generate(input:GenerationInput):Promise<unknown>}
export class MockPackGenerator implements PackGenerator{
  readonly mock=true;
  async generate(i:GenerationInput){
    const items=i.gameId==='imposter'?selectPack(i.lang,i.level)?.items.map(x=>({id:x.id,text:x.word,answer:x.hint,category:x.category})):getGamePack(i.gameId,i.lang,i.level).items;
    if(!items?.length)throw Error('No starter mock exists for this language and game');
    return{id:i.id,name:`Draft: ${i.description.slice(0,60)}`,gameId:i.gameId,lang:i.lang,level:i.level,items:items.slice(0,25),version:1,tier:'free'};
  }
}
export class RemotePackGenerator implements PackGenerator{
  readonly mock=false;
  constructor(private key:string,private provider:string,private model:string){}
  async generate(i:GenerationInput){
    if(this.provider!=='openai')throw Error('Unsupported pack provider');
    const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:`Bearer ${this.key}`,'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),body:JSON.stringify({model:this.model,response_format:{type:'json_object'},messages:[{role:'system',content:'Return JSON {items:[{id,text,answer?,category?,banned?,supplies?}]} with 25 original safe party-game entries. No lyrics, existing characters, abusive words, HTML, sexual content or dangerous challenges. For matbolna supply exactly five banned words. For nakli include category, for gunguna include film in answer; titles only. Write natively in requested language.'},{role:'user',content:JSON.stringify({game:i.gameId,language:i.lang,level:i.level,description:i.description})}]})});
    if(!response.ok)throw Error('The pack provider could not complete this request');
    const body=await response.json() as {choices?:{message?:{content?:string}}[]},content=body.choices?.[0]?.message?.content;
    if(!content||content.length>60000)throw Error('Invalid provider response');
    const pack=JSON.parse(content) as Partial<CustomPack>;
    return{...pack,id:i.id,name:i.description.slice(0,80),gameId:i.gameId,lang:i.lang,level:i.level,version:1,tier:'free'};
  }
}
export function checkedGeneration(raw:unknown):CustomPack{
  const serialized=JSON.stringify(raw);if(maskFamilyText(serialized)!==serialized.normalize('NFKC'))throw Error('Generated content failed the language-safety check');
  const pack=validateCustomPack(raw);
  const copy=[pack.name,...pack.items.flatMap(i=>[i.text,i.answer??'',i.category??'',...(i.banned??[])])].join(' ').normalize('NFKC');
  if(/[<>]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(copy)||/\b(?:suicide|self[- ]harm|nude|porn|striptease|chug|vodka|whisky|whiskey|alcohol|knife|knives|fireworks|balcony|spiderman|batman|harry potter|song lyrics)\b|आत्महत्या|नग्न|शराब|चाकू|दारू|आग लग|धारदार|दारु|निर्वस्त्र|கத்தி|தற்கொலை|மதுபானம்|కత్తి|ఆత్మహత్య|મદિરા|ચાકુ|আত্মহত্যা|ছুরি/iu.test(copy))throw Error('Generated content requires a safer topic');
  return pack;
}
