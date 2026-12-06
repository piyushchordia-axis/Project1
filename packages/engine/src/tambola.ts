import {shuffled,type RNG} from './types';
import {baseView,check,clone,host,initial,isPlayer,metadata,points,type PartyGame} from './party';
export type Ticket=(number|null)[][];
export function makeTicket(rng:RNG):Ticket{
  const ticket:Ticket=Array.from({length:3},()=>Array<number|null>(9).fill(null));
  const filled=Array.from({length:3},()=>Array<boolean>(9).fill(false)),counts=[0,0,0];
  // Every column has a number. Fill each row to exactly five distinct cells.
  for(const col of shuffled(Array.from({length:9},(_,i)=>i),rng)){
    const row=shuffled([0,1,2].filter(r=>counts[r]!<5),rng)[0]!;
    filled[row]![col]=true;counts[row]!++;
  }
  for(let row=0;row<3;row++)for(const col of shuffled(Array.from({length:9},(_,i)=>i).filter(c=>!filled[row]![c]),rng)){
    if(counts[row]===5)break;filled[row]![col]=true;counts[row]!++;
  }
  for(let col=0;col<9;col++){
    const start=col===0?1:col*10,end=col===8?90:col*10+9;
    const rows=[0,1,2].filter(r=>filled[r]![col]);
    const values=shuffled(Array.from({length:end-start+1},(_,i)=>start+i),rng).slice(0,rows.length).sort((a,b)=>a-b);
    rows.forEach((r,i)=>{ticket[r]![col]=values[i]!;});
  }
  return ticket;
}
const patterns=['early5','line1','line2','line3','corners','fullhouse'];
export const tambola:PartyGame={
  meta:{...metadata('tambola','table',2,20,true),modes:['room']},
  createState(c,p,rng){
    const s=initial(this.meta,c,p,rng);s.tickets=Object.fromEntries(p.map(player=>[player.id,makeTicket(rng)]));
    s.fuses=shuffled(Array.from({length:90},(_,i)=>i+1),rng);s.called=[];s.answers={};s.claims={};s.phase='play';return s;
  },
  reduce(state,a,ctx){
    const s=clone(state);check(s.phase==='play');
    if(a.type==='call'){host(ctx.actor);check(s.called!.length<90,'All numbers have been called');s.called!.push(s.fuses[s.called!.length]!);}
    else if(a.type==='mark'){
      check(isPlayer(s,ctx.actor));const ticket=s.tickets![ctx.actor]!.flat();check(ticket.includes(a.value!)&&s.called!.includes(a.value!),'Only called ticket numbers may be marked');
      const marks=s.answers![ctx.actor]??[],value=String(a.value);s.answers![ctx.actor]=marks.includes(value)?marks.filter(v=>v!==value):[...marks,value];
    }else if(a.type==='claim'){
      check(isPlayer(s,ctx.actor)&&patterns.includes(a.text!)&&!s.claims![a.text!],'This prize has already been claimed');
      const ticket=s.tickets![ctx.actor]!,marks=(s.answers![ctx.actor]??[]).map(Number),all=ticket.flat().filter((n):n is number=>n!==null);
      const done=(nums:number[])=>nums.every(n=>marks.includes(n)&&s.called!.includes(n));
      let valid=false;
      if(a.text==='early5')valid=all.filter(n=>marks.includes(n)&&s.called!.includes(n)).length>=5;
      if(a.text?.startsWith('line'))valid=done(ticket[Number(a.text.slice(-1))-1]!.filter((n):n is number=>n!==null));
      if(a.text==='corners'){const first=ticket[0]!.filter((n):n is number=>n!==null),last=ticket[2]!.filter((n):n is number=>n!==null);valid=done([first[0]!,first.at(-1)!,last[0]!,last.at(-1)!]);}
      if(a.text==='fullhouse')valid=done(all);
      check(valid,'Your ticket does not meet this claim');s.claims![a.text!]=ctx.actor;s.scores[ctx.actor]!+=a.text==='fullhouse'?50:10;
      if(a.text==='fullhouse'){s.phase='results';s.winner=ctx.actor;}
    }else if(a.type==='finish'){host(ctx.actor);check(s.called!.length===90);s.phase='results';}
    else throw new Error('Unknown Tambola action');
    return s;
  },
  viewFor(s,viewer){
    const v=baseView(s);v.called=[...s.called!];v.claims={...s.claims};
    if(isPlayer(s,viewer)){v.ticket=s.tickets![viewer]!.map(row=>[...row]);v.answers={[viewer]:[...(s.answers![viewer]??[])]};}
    return v;
  },result:points,
};
