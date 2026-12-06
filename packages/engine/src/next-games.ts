import {baseView,check,current,finish,host,initial,isPlayer,item,metadata,normalize,points,requirePack,type PartyAction,type PartyGame,type PartyState} from './party';
import type {Context,Player,RNG} from './types';
import {shuffled} from './types';
import {charades} from './performance';
import type {ChainStep,Stroke} from './expansion-types';
const copy=(s:PartyState):PartyState=>JSON.parse(JSON.stringify(s));
function who(s:PartyState,a:PartyAction,c:Context){const p=a.playerId??c.actor;check(isPlayer(s,p)&&(c.actor==='host'||c.actor===p),'Act only for yourself');return p;}
export function parseStrokes(text:string|undefined):Stroke[]{
  check(typeof text==='string'&&text.length<=60000,'Drawing is too large');const value:unknown=JSON.parse(text);
  check(Array.isArray(value)&&value.length>0&&value.length<=24,'Use 1–24 strokes');let total=0;
  for(const stroke of value){check(Array.isArray(stroke)&&stroke.length>0&&stroke.length<=200,'Stroke is too long');total+=stroke.length;
    check(stroke.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1)),'Invalid drawing');}
  check(total<=1000,'Drawing is too detailed');return value as Stroke[];
}
function artistAdvance(s:PartyState,now:number){
  s.turn++;s.round=Math.min(2,Math.floor(s.turn/s.players.length)+1);
  if(s.turn>=s.players.length*2){s.phase='vote';s.deadline=now+s.config.seconds*1000;}
  else s.deadline=now+s.config.seconds*1000;
}
function artistVote(s:PartyState,now:number){
  const totals=s.players.map(p=>({id:p.id,n:Object.values(s.votes).filter(id=>id===p.id).length})),max=Math.max(...totals.map(t=>t.n));
  const top=totals.filter(t=>t.n===max);
  if(top.length===1&&top[0]!.id===s.secretId){s.nomineeId=s.secretId;s.phase='guess';s.deadline=now+s.config.seconds*1000;}
  else finish(s,[s.secretId]);
}
export const nakli:PartyGame={
  meta:metadata('nakli','drawing',4,10,true),
  createState(c,p,r){const s=initial(this.meta,{...c,rounds:2},p,r);requirePack(s);s.secretId=p[Math.floor(r()*p.length)]!.id;s.phase='briefing';s.expansion={kind:'nakli',strokes:[]};return s;},
  reduce(state,a,c){
    const s=copy(state);check(s.phase!=='results');const x=s.expansion!;
    if(a.type==='ack'){const p=who(s,a,c);check(s.phase==='briefing'&&!s.revealed.includes(p));s.revealed.push(p);if(s.revealed.length===s.players.length){s.phase='draw';s.deadline=c.now+s.config.seconds*1000;}}
    else if(a.type==='stroke'){const p=who(s,a,c);check(s.phase==='draw'&&current(s).id===p&&c.now<s.deadline!,'Wait for your stroke');const strokes=parseStrokes(a.text);check(strokes.length===1,'One stroke per turn');x.strokes!.push(strokes[0]!);artistAdvance(s,c.now);}
    else if(a.type==='vote'){const p=who(s,a,c);check(s.phase==='vote'&&c.now<s.deadline!&&!s.votes[p]&&isPlayer(s,a.targetId!)&&p!==a.targetId);s.votes[p]=a.targetId!;if(Object.keys(s.votes).length===s.players.length)artistVote(s,c.now);}
    else if(a.type==='guess'){const p=who(s,a,c);check(s.phase==='guess'&&p===s.secretId&&c.now<s.deadline!);check(typeof a.text==='string'&&a.text.length<=100);finish(s,normalize(a.text)===normalize(item(s).text)?[s.secretId]:s.players.filter(p=>p.id!==s.secretId).map(p=>p.id));}
    else if(a.type==='timeout'){host(c.actor);check(s.deadline!==null&&c.now>=s.deadline);if(s.phase==='draw')artistAdvance(s,c.now);else if(s.phase==='vote')artistVote(s,c.now);else if(s.phase==='guess')finish(s,s.players.filter(p=>p.id!==s.secretId).map(p=>p.id));else throw Error('No timed phase');}
    else throw Error('Unknown artist action');return s;
  },
  viewFor(s,viewer){const v=baseView(s);v.category=item(s).category;v.expansion={kind:'nakli',strokes:s.expansion!.strokes!.map(st=>st.map(p=>[...p]))};
    if(isPlayer(s,viewer))v.secret=viewer===s.secretId?{role:'fake',text:item(s).category??''}:{role:'artist',text:item(s).text};
    if(s.votes[viewer])v.votes={[viewer]:s.votes[viewer]!};
    if(s.phase==='guess')v.nomineeId=s.nomineeId;
    if(s.phase==='results'){v.prompt=item(s).text;v.nomineeId=s.secretId;v.tally=Object.fromEntries(s.players.map(p=>[p.id,Object.values(s.votes).filter(id=>id===p.id).length]));}
    return v;},result:points,
};
function chainIndex(s:PartyState,pid:string){return (s.players.findIndex(p=>p.id===pid)-(s.expansion!.step!-1)+s.players.length*6)%s.players.length;}
function chainAdvance(s:PartyState,now:number){
  const x=s.expansion!;for(const p of s.players){const index=chainIndex(s,p.id);x.chains![index]!.steps.push(x.submissions![p.id]??{kind:x.step!%2?'draw':'text',author:p.id,text:'',...(x.step!%2?{strokes:[]}: {})});}
  x.submissions={};if(x.step!>=x.steps!){s.phase='reveal';s.deadline=null;x.cursor=0;}
  else{x.step!++;s.round=x.step!;s.phase=x.step!%2?'draw':'describe';s.deadline=now+s.config.seconds*1000;}
}
export const ulta:PartyGame={
  meta:{...metadata('ulta','drawing',4,10,true),modes:['room']},
  createState(c,p,r){const s=initial(this.meta,c,p,r);requirePack(s);s.expansion={kind:'ulta',step:1,steps:Math.min(6,Math.max(1,c.steps??6)),submissions:{},chains:p.map((p,i)=>({owner:p.id,steps:[{kind:'prompt',author:'',text:s.deck[i%s.deck.length]!.text}]}))};return s;},
  reduce(state,a,c){
    const s=copy(state),x=s.expansion!;check(!x.lost,'Room memory restarted; start a new chain');check(s.phase!=='results');
    if(a.type==='start'){host(c.actor);check(s.phase==='ready');s.phase='draw';s.deadline=c.now+s.config.seconds*1000;}
    else if(a.type==='submit'){
      const p=who(s,a,c);check(['draw','describe'].includes(s.phase)&&c.now<s.deadline!&&!x.submissions![p]);
      let entry:ChainStep;if(s.phase==='draw')entry={kind:'draw',author:p,strokes:parseStrokes(a.text)};
      else{check(typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=200,'Write 1–200 characters');entry={kind:'text',author:p,text:a.text.trim()};}
      x.submissions![p]=entry;if(Object.keys(x.submissions!).length===s.players.length)chainAdvance(s,c.now);
    }else if(a.type==='timeout'){host(c.actor);check(['draw','describe'].includes(s.phase)&&c.now>=s.deadline!);chainAdvance(s,c.now);}
    else if(a.type==='next'){host(c.actor);check(s.phase==='reveal');x.cursor!++;if(x.cursor!>=x.chains!.reduce((n,c)=>n+c.steps.length,0)){x.chains=[];s.phase='favourite';s.votes={};}}
    else if(a.type==='vote'){const p=who(s,a,c);check(s.phase==='favourite'&&!s.votes[p]&&isPlayer(s,a.targetId!));s.votes[p]=a.targetId!;if(Object.keys(s.votes).length===s.players.length){s.phase='results';x.chains=[];x.submissions={};}}
    else if(a.type==='finish'){host(c.actor);check(s.phase==='favourite');s.phase='results';x.chains=[];x.submissions={};}
    else if(a.type==='removeAnswer'){host(c.actor);if(s.phase==='reveal'){const ch=x.chains!.find(ch=>ch.owner===a.targetId),i=a.value;check(ch&&Number.isInteger(i)&&i!>=0&&i!<ch.steps.length);ch.steps[i!]={kind:ch.steps[i!]!.kind,author:'',text:''};}else{check(['draw','describe'].includes(s.phase)&&isPlayer(s,a.targetId!));delete x.submissions![a.targetId!];}}
    else throw Error('Unknown chain action');return s;
  },
  viewFor(s,viewer){const v=baseView(s),x=s.expansion!;v.expansion={kind:'ulta',step:x.step,steps:x.steps,cursor:x.cursor,lost:x.lost,submitted:!!x.submissions?.[viewer]};v.submittedCount=Object.keys(x.submissions??{}).length;
    if(isPlayer(s,viewer)&&['draw','describe'].includes(s.phase)){const ch=x.chains![chainIndex(s,viewer)]!;v.expansion.assignment=JSON.parse(JSON.stringify(ch.steps[ch.steps.length-1]));}
    if(s.phase==='reveal'){let left=x.cursor!+1;v.expansion.chains=x.chains!.map(ch=>{const steps=ch.steps.slice(0,Math.max(0,left));left-=ch.steps.length;return{owner:ch.owner,steps:JSON.parse(JSON.stringify(steps))};});}
    if(s.phase==='results')v.tally=Object.fromEntries(s.players.map(p=>[p.id,Object.values(s.votes).filter(id=>id===p.id).length]));
    if(s.votes[viewer])v.myBallot=s.votes[viewer];return v;},
  result:s=>s.phase==='results'?{}:null,
};
function batting(s:PartyState){const x=s.expansion!;return x.batting![(x.innings!-1)%2]![x.wickets!%x.batting![(x.innings!-1)%2]!.length]!;}
function bowling(s:PartyState){const x=s.expansion!;return x.batting![x.innings!%2]![x.ball!%x.batting![x.innings!%2]!.length]!;}
function ballStart(s:PartyState,now:number){const x=s.expansion!;s.phase='pick';s.deadline=now+3000;x.picks={};if(x.solo)x.picks['$phone']=x.bot![x.ball!%x.bot!.length]!;}
function ballResolve(s:PartyState){
  const x=s.expansion!,bat=x.picks![batting(s)],bowl=x.picks![bowling(s)],out=bat===undefined||bat===bowl,runs=out?0:bat!;
  x.runs![x.innings!-1]!+=runs;if(out)x.wickets!++;
  x.last={batter:bat??0,bowler:bowl??0,runs,out};x.ball!++;s.phase='ball';s.deadline=null;
  const allOut=x.wickets!>=x.batting![x.innings!-1]!.length,won=x.innings===2&&x.runs![1]!>x.runs![0]!;
  if((allOut&&x.innings===2)||won){
    const win=x.runs![0]===x.runs![1]?-1:x.runs![0]!>x.runs![1]!?0:1;
    s.phase='results';s.winner=win<0?'':x.batting![win]!.join(',');
    for(const p of s.players)s.scores[p.id]=win<0?5:x.batting![win]!.includes(p.id)?10:0;
  }else if(allOut){x.innings=2;x.wickets=0;s.phase='innings';}
}
export const handcricket:PartyGame={
  meta:metadata('handcricket','sport',1,20,true),
  createState(c,p,r){
    const s=initial(this.meta,c,p,r),solo=c.solo===true&&p.length===1;check(p.length>=2||solo,'Choose two sides or solo');
    const labels=[...new Set(p.map((p,i)=>c.teams?.[p.id]??(i<Math.ceil(s.players.length/2)?'A':'B')))];
    check(solo||labels.length===2,'Choose exactly two teams');
    const sides=solo?[[p[0]!.id],['$phone']]:labels.map(t=>p.filter((p,i)=>(c.teams?.[p.id]??(i<Math.ceil(s.players.length/2)?'A':'B'))===t).map(p=>p.id));
    s.expansion={kind:'handcricket',innings:1,runs:[0,0],wickets:0,ball:0,picks:{},batting:sides,solo,bot:Array.from({length:600},()=>1+Math.floor(r()*6))};return s;
  },
  reduce(state,a,c){
    const s=copy(state),x=s.expansion!;check(s.phase!=='results');
    if(a.type==='start'||a.type==='next'){host(c.actor);check(['ready','ball','innings'].includes(s.phase));ballStart(s,c.now);}
    else if(a.type==='pick'){const p=who(s,a,c);check(s.phase==='pick'&&c.now<s.deadline!&&[batting(s),bowling(s)].includes(p)&&x.picks![p]===undefined);check(Number.isInteger(a.value)&&a.value!>=1&&a.value!<=6);x.picks![p]=a.value!;if(x.picks![batting(s)]!==undefined&&x.picks![bowling(s)]!==undefined)ballResolve(s);}
    else if(a.type==='timeout'){host(c.actor);check(s.phase==='pick'&&c.now>=s.deadline!);ballResolve(s);}
    else throw Error('Unknown cricket action');return s;
  },
  viewFor(s,viewer){const v=baseView(s),x=s.expansion!;if(x.last&&s.phase!=='pick')v.prompt=s.deck[Math.max(0,x.ball!-1)%s.deck.length]?.text;v.expansion={kind:'handcricket',batting:x.batting!.map(t=>[...t]),innings:x.innings,runs:[...x.runs!],wickets:x.wickets,batter:batting(s),bowler:bowling(s),target:x.innings===2?x.runs![0]!+1:undefined,...(s.phase==='pick'?{ownPick:x.picks?.[viewer]}:{last:x.last})};v.submittedCount=Object.keys(x.picks!).length;v.currentPlayerId=batting(s);return v;},result:points,
};
export const ekminute:PartyGame={
  meta:metadata('ekminute','challenge',2),
  createState(c,p,r){const items=c.availableItems===undefined?c.items:c.items.filter(i=>(i.supplies??[]).every(k=>c.availableItems!.includes(k)));const s=initial(this.meta,{...c,items,seconds:60},p,r);requirePack(s);s.expansion={kind:'ekminute',counts:{}};return s;},
  reduce(state,a,c){const s=copy(state),x=s.expansion!;check(s.phase!=='results');
    if(a.type==='start'){host(c.actor);check(s.phase==='ready');s.phase='challenge';s.deadline=c.now+60000;}
    else if(a.type==='timeout'){host(c.actor);check(s.phase==='challenge'&&c.now>=s.deadline!);s.phase='counts';s.deadline=null;}
    else if(a.type==='count'){host(c.actor);check(s.phase==='counts'&&isPlayer(s,a.playerId!)&&Number.isInteger(a.value)&&a.value!>=0&&a.value!<=1000000);x.counts![a.playerId!]=a.value!;}
    else if(a.type==='score'){host(c.actor);check(s.phase==='counts'&&s.players.every(p=>x.counts![p.id]!==undefined));const max=Math.max(...Object.values(x.counts!));for(const p of s.players)if(max>0&&x.counts![p.id]===max)s.scores[p.id]!+=10;s.phase='reveal';}
    else if(a.type==='next'){host(c.actor);check(s.phase==='reveal');if(s.round>=s.config.rounds){s.phase='results';const max=Math.max(...Object.values(s.scores));s.winner=max>0?s.players.filter(p=>s.scores[p.id]===max).map(p=>p.id).join(','):'';}else{s.round++;s.index++;x.counts={};s.phase='ready';}}
    else throw Error('Unknown challenge action');return s;},
  viewFor(s){const v=baseView(s);v.prompt=item(s).text;v.expansion={kind:'ekminute',counts:{...s.expansion!.counts},supplies:[...(item(s).supplies??[])]};return v;},result:points,
};
export const gunguna:PartyGame={...charades,meta:metadata('gunguna','word',2),
  createState(c,p,r){check(c.teams&&new Set(p.map(p=>c.teams?.[p.id])).size===2,'Choose two teams');return charades.createState.call(this,c,p,r);},
  viewFor(s,viewer){const v=charades.viewFor(s,viewer);if(v.secret)v.secret.text=`${item(s).text}\n${item(s).answer??''}`;return v;},
};
export interface Bracket{round:number;matches:{a:string;b:string|null;winner?:string}[];next:string[];champion?:string}
export function createBracket(players:Player[],rng:RNG):Bracket{check(players.length>=2&&players.length<=64);return bracketPairs(shuffled(players.map(p=>p.id),rng),1);}
function bracketPairs(ids:string[],round:number):Bracket{return{round,matches:Array.from({length:Math.ceil(ids.length/2)},(_,i)=>({a:ids[i*2]!,b:ids[i*2+1]??null,...(!ids[i*2+1]?{winner:ids[i*2]!}:{})})),next:[]};}
export function advanceBracket(b:Bracket,index:number,winner:string):Bracket{const c:Bracket=JSON.parse(JSON.stringify(b)),m=c.matches[index];check(m&&!m.winner&&[m.a,m.b].includes(winner));m.winner=winner;if(c.matches.every(m=>m.winner)){const ids=c.matches.map(m=>m.winner!);return ids.length===1?{...c,champion:ids[0]}:bracketPairs(ids,c.round+1);}return c;}
