import {baseView,check,finish,host,initial,isPlayer,metadata,points,type PartyGame} from './party';
import {shuffled} from './types';
export interface MysteryKit{id:string;name:string;setting:string;characters:{id:string;name:string;briefing:string}[];clues:string[][];culprit:string;reveal:string}
export const weddingNecklace:MysteryKit={
  id:'wedding-necklace',name:'The Missing Wedding Necklace',
  setting:'At the Mehra family wedding, a borrowed heirloom necklace vanishes from the green room before the photographs. Everyone has a reason to have visited, but nobody may leave until the family understands what happened.',
  characters:[
    {id:'c1',name:'Asha, the cousin',briefing:'You arranged the flowers and carried an empty blue jewellery pouch to the green room at 5:10. You left it on the dressing table. At 5:20 you saw Kabir carrying a square green box towards the stage. You were embarrassed about forgetting a garland, not stealing anything.'},
    {id:'c2',name:'Rohan, the photographer',briefing:'You photographed the necklace at 5:05. At 5:15 you moved a lamp and saw the necklace still on its red tray. A reflection in your final picture shows someone wearing a volunteer badge beside the dressing table, but you did not notice who.'},
    {id:'c3',name:'Meena, the aunt',briefing:'You lent the necklace and asked for it to be locked away after the portraits. At 5:12 you told Tara this, but the portraits had not happened yet. You then went to greet guests at the entrance, where several people can confirm seeing you.'},
    {id:'c4',name:'Tara, the coordinator',briefing:'You moved the necklace into the locked green box at 5:18 because you misunderstood Meena. Kabir carried the box away on your request. You left the key in a volunteer envelope and forgot to label it. You fear losing your job, so you initially avoid admitting your mistake, but must not invent evidence.'},
    {id:'c5',name:'Kabir, the volunteer',briefing:'Tara asked you to carry a sealed green box from the green room to the stage cupboard at 5:20. You did not open it and do not know what it contains. You wore a volunteer badge and helped set up the lamp earlier, before 5:15.'},
    {id:'c6',name:'Nisha, the friend',briefing:'You returned a borrowed mirror at 5:17 and heard Tara say that valuables should be safe before the crowd arrived. You saw an envelope marked VOLUNTEERS on the side table later. You have been hiding a surprise speech, which explains your nervousness.'},
  ],
  clues:[
    ['The necklace was visible in a photograph taken at 5:15.','The blue pouch is empty and has flower petals inside.','The entrance guestbook places Meena away from the green room after 5:12.'],
    ['The stage cupboard contains a locked square green box.','The carrying volunteer says the box was already closed.','The coordinator was responsible for locking valuables, but the family meant after the portraits.'],
    ['An envelope marked VOLUNTEERS contains the key to the green box.','The necklace is inside the box, intact.','Tara’s checklist reads “lock necklace before crowd”, with 5:18 written beside it.'],
  ],
  culprit:'c4',
  reveal:'Tara moved the necklace for safekeeping at 5:18 after misunderstanding Meena’s instruction. Kabir carried the already sealed box to the stage. No theft occurred: the necklace is intact. Tara apologises for hiding the mistake, and the family resumes the photographs.',
};
export function validateMysteryKit(value:unknown):MysteryKit{
  check(value&&typeof value==='object'&&JSON.stringify(value).length<=100000,'Invalid mystery kit');const k=value as MysteryKit;
  const text=(s:unknown,max:number):s is string=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
  check(text(k.id,100)&&/^[a-z0-9-]+$/.test(k.id)&&text(k.name,100)&&text(k.setting,3000)&&text(k.reveal,10000),'Invalid kit text');
  check(Array.isArray(k.characters)&&k.characters.length>=6&&k.characters.length<=10&&k.characters.every(c=>c&&text(c.id,100)&&text(c.name,100)&&text(c.briefing,5000))&&new Set(k.characters.map(c=>c.id)).size===k.characters.length,'Use six to ten distinct characters');
  check(k.characters.some(c=>c.id===k.culprit)&&Array.isArray(k.clues)&&k.clues.length===3&&k.clues.every(r=>Array.isArray(r)&&r.length>=1&&r.length<=20&&r.every(c=>text(c,2000))),'Use three clue rounds and a valid culprit');
  return JSON.parse(JSON.stringify(k));
}
export function createMysteryGame(input:MysteryKit):PartyGame{
 const kit=validateMysteryKit(input);
 return{
  meta:{...metadata('mystery','story',kit.characters.length,kit.characters.length,true),modes:['room']},
  createState(c,p,r){const s=initial(this.meta,{...c,rounds:3},p,r),characters=shuffled(kit.characters,r);p.forEach((p,i)=>s.roles[p.id]=characters[i]!.id);s.expansion={kind:'mystery',clues:0,accusations:{}};return s;},
  reduce(state,a,c){
    const s=JSON.parse(JSON.stringify(state)) as typeof state,x=s.expansion!;check(s.phase!=='results');
    if(a.type==='start'){host(c.actor);check(s.phase==='ready');s.phase='clues';x.clues=1;s.round=1;s.deadline=c.now+s.config.seconds*1000;}
    else if(a.type==='next'||a.type==='timeout'){
      if(a.type==='timeout'&&s.phase==='accusation'){host(c.actor);check(c.now>=s.deadline!);finish(s,s.players.filter(p=>s.roles[x.accusations![p.id]!]===kit.culprit).map(p=>p.id));return s;}
      host(c.actor);check(s.phase==='clues');if(a.type==='timeout')check(c.now>=s.deadline!);else check(c.now>=s.deadline!,'Wait for the clue timer');
      if(x.clues!<3){x.clues!++;s.round=x.clues!;s.deadline=c.now+s.config.seconds*1000;}else{s.phase='accusation';s.deadline=c.now+s.config.seconds*1000;}
    }else if(a.type==='vote'){check(s.phase==='accusation'&&c.now<s.deadline!&&isPlayer(s,c.actor)&&isPlayer(s,a.targetId!)&&!x.accusations![c.actor]);x.accusations![c.actor]=a.targetId!;if(Object.keys(x.accusations!).length===s.players.length){const right=s.players.filter(p=>s.roles[x.accusations![p.id]!]===kit.culprit).map(p=>p.id);finish(s,right);}}
    else if(a.type==='finish'){host(c.actor);check(s.phase==='accusation'&&c.now>=s.deadline!);finish(s,s.players.filter(p=>s.roles[x.accusations![p.id]!]===kit.culprit).map(p=>p.id));}
    else throw Error('Unknown kit action');return s;
  },
  viewFor(s,viewer){const v=baseView(s),x=s.expansion!;v.prompt=kit.setting;v.expansion={kind:'mystery',publicClues:kit.clues.slice(0,x.clues).flat()};
    if(isPlayer(s,viewer))v.expansion.character={...kit.characters.find(c=>c.id===s.roles[viewer])!};
    if(s.phase==='results'){v.expansion.reveal=kit.reveal;v.tally=Object.fromEntries(s.players.map(p=>[p.id,Object.values(x.accusations!).filter(id=>id===p.id).length]));}
    v.votesCast=Object.keys(x.accusations!).length;if(x.accusations![viewer])v.myBallot=x.accusations![viewer];return v;},result:points,
 };
}
export const mystery=createMysteryGame(weddingNecklace);
