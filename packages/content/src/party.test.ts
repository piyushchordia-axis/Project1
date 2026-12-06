import { it,expect } from 'vitest';
import { getGamePack,starterGameIds,validateGamePack } from './party';
for(const id of starterGameIds)for(const lang of ['en','hi','hinglish'] as const)it(`${id} has native validated ${lang} starters and no invented spicy content`,()=>{
  const p=getGamePack(id,lang);expect(p.items.length).toBeGreaterThanOrEqual(25);expect(validateGamePack(p)).toBe(p);
  expect(getGamePack(id,lang,'spicy').items).toEqual([]);
  if(lang==='hi'&&id!=='emoji')expect(p.items.every(i=>/[\u0900-\u097f]/.test(i.text))).toBe(true);
});
it('rejects duplicate and incomplete content',()=>{
  const p=getGamePack('matbolna','en');expect(()=>validateGamePack({...p,items:[...p.items,p.items[0]]})).toThrow();
  expect(()=>validateGamePack({...p,items:p.items.map(i=>({...i,banned:[]}))})).toThrow();
});
it('ships free trilingual fact-check-tagged trivia and all five occasion subsets',()=>{
  for(const lang of ['en','hi','hinglish'] as const){
    const bluff=getGamePack('jhootha',lang);expect(bluff.tier).toBe('free');expect(bluff.items).toHaveLength(25);
    expect(bluff.items.every(i=>i.reviewStatus==='needs fact check'&&i.answer)).toBe(true);
    expect(()=>validateGamePack({...bluff,items:bluff.items.map(i=>({...i,reviewStatus:undefined}))})).toThrow();
    const kitna=getGamePack('kitna',lang);expect(kitna.items).toHaveLength(25);
    for(const category of ['birthday','couple','bride-groom','best-friends','family'])expect(kitna.items.filter(i=>i.category===category)).toHaveLength(5);
  }
});
