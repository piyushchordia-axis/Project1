import {actor,baseView,check,clone,host,initial,isPlayer,metadata,points,type PartyGame,type TrackerData} from './party';
export function sidePots(committed:Record<string,number>,folded:string[]=[]){
  const levels=[...new Set(Object.values(committed).filter(n=>n>0))].sort((a,b)=>a-b);
  let previous=0;
  return levels.map(level=>{
    const participants=Object.keys(committed).filter(id=>committed[id]!>=level);
    const amount=(level-previous)*participants.length;previous=level;
    return {amount,eligible:participants.filter(id=>!folded.includes(id))};
  });
}
function count(value:number|undefined){check(Number.isSafeInteger(value)&&value!>0&&value!<=1_000_000,'Use 1–1,000,000 points');return value!;}
function move(t:TrackerData,id:string,n:number){check(n<=t.stacks[id]!,'Not enough points');t.stacks[id]!-=n;t.committed[id]!+=n;}
function trackerGame(id:'poker'|'teenpatti'):PartyGame{
  return {
    meta:metadata(id,'table',2,20,true),
    createState(c,p,rng){
      const s=initial(this.meta,c,p,rng),buyIn=count(c.buyIn??1000),boot=count(c.boot??10);
      if(c.blindLevels)check(c.blindLevels.length>0&&c.blindLevels.every(l=>Number.isInteger(l.small)&&l.small>0&&Number.isInteger(l.big)&&l.big>=l.small&&Number.isInteger(l.seconds)&&l.seconds>=5),'Invalid blind levels');
      const map=()=>Object.fromEntries(p.map(person=>[person.id,buyIn]));
      s.tracker={buyIns:map(),stacks:map(),committed:Object.fromEntries(p.map(person=>[person.id,0])),seen:[],level:0,boot};return s;
    },
    reduce(state,a,ctx){
      const s=clone(state),t=s.tracker!;check(s.phase!=='results');actor(s,ctx.actor);
      if(a.type==='start'){
        host(ctx.actor);check(s.phase==='ready');s.phase='play';
        const level=s.config.blindLevels?.[t.level];s.deadline=level?ctx.now+level.seconds*1000:null;
        if(id==='teenpatti')for(const p of s.players)if(t.stacks[p.id]!>0)move(t,p.id,Math.min(t.boot,t.stacks[p.id]!));
      }else if(a.type==='rebuy'){
        const playerId=a.playerId??ctx.actor;actor(s,ctx.actor,playerId);check(isPlayer(s,playerId));const n=count(a.value);
        t.buyIns[playerId]!+=n;t.stacks[playerId]!+=n;
      }else if(a.type==='contribute'){
        check(s.phase==='play');const playerId=a.playerId??ctx.actor;actor(s,ctx.actor,playerId);check(isPlayer(s,playerId)&&!s.out.includes(playerId));
        const n=count(a.value);
        if(id==='teenpatti')check(n>=Math.min(t.stacks[playerId]!,t.boot*(t.seen.includes(playerId)?2:1)),'Below the current chaal');
        move(t,playerId,n);
      }else if(a.type==='fold'){
        check(s.phase==='play');const playerId=a.playerId??ctx.actor;actor(s,ctx.actor,playerId);check(isPlayer(s,playerId)&&!s.out.includes(playerId));
        check(sidePots(t.committed,[...s.out,playerId]).every(p=>p.eligible.length>0),'Settle the pot first; folding would leave a pot without an eligible player');
        s.out.push(playerId);
      }else if(a.type==='seen'){
        check(id==='teenpatti'&&s.phase==='play');const playerId=a.playerId??ctx.actor;actor(s,ctx.actor,playerId);check(isPlayer(s,playerId)&&!t.seen.includes(playerId));t.seen.push(playerId);
      }else if(a.type==='show'){
        check(id==='teenpatti'&&s.phase==='play');const playerId=a.playerId??ctx.actor;actor(s,ctx.actor,playerId);check(isPlayer(s,playerId)&&s.players.filter(p=>!s.out.includes(p.id)).length===2);
        s.log.push('show');
      }else if(a.type==='settle'){
        host(ctx.actor);check(s.phase==='play');
        const pots=sidePots(t.committed,s.out),winners:unknown=JSON.parse(a.text??'null');
        check(Array.isArray(winners)&&winners.length===pots.length,'Choose winners for every pot');
        for(const [i,pot] of pots.entries()){
          const ids:unknown=winners[i];check(Array.isArray(ids)&&ids.length>0&&ids.every(p=>typeof p==='string'&&pot.eligible.includes(p))&&new Set(ids).size===ids.length,'Winner must be eligible for this pot');
          const share=Math.floor(pot.amount/ids.length),remainder=pot.amount%ids.length;
          // Odd points follow the stable roster order, not an arbitrary client order.
          const ordered=s.players.map(p=>p.id).filter(id=>ids.includes(id));
          ordered.forEach((id,j)=>t.stacks[id]!+=share+(j<remainder?1:0));
        }
        t.committed=Object.fromEntries(s.players.map(p=>[p.id,0]));t.seen=[];s.out=[];s.phase='ready';s.round++;s.log.push('hand settled');
      }else if(a.type==='timeout'){
        host(ctx.actor);check(s.deadline!==null&&ctx.now>=s.deadline);
        const next=s.config.blindLevels?.[t.level+1];if(next){t.level++;s.deadline=ctx.now+next.seconds*1000;}else s.deadline=null;
      }else if(a.type==='finish'){
        host(ctx.actor);check(Object.values(t.committed).every(v=>v===0),'Settle the pot before ending');
        s.phase='results';s.deadline=null;for(const p of s.players)s.scores[p.id]=t.stacks[p.id]!-t.buyIns[p.id]!;
      }else throw new Error('Unknown tracker action');
      return s;
    },
    viewFor(s){
      const v=baseView(s),t=s.tracker!;v.tracker={...t,buyIns:{...t.buyIns},stacks:{...t.stacks},committed:{...t.committed},seen:[...t.seen]};v.pots=sidePots(t.committed,s.out);
      return v;
    },result:points,
  };
}
export const poker=trackerGame('poker'),teenpatti=trackerGame('teenpatti');
