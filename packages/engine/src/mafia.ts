import {shuffled} from './types';
import {actor,baseView,check,clone,current,finish,host,initial,isPlayer,metadata,points,type PartyGame,type PartyState} from './party';
function living(s:PartyState){return s.players.filter(p=>!s.out.includes(p.id));}
function win(s:PartyState){
  const alive=living(s),mafia=alive.filter(p=>s.roles[p.id]==='mafia');
  if(!mafia.length)finish(s,s.players.filter(p=>s.roles[p.id]!=='mafia'&&s.roles[p.id]!=='jester').map(p=>p.id));
  else if(mafia.length>=alive.length-mafia.length)finish(s,s.players.filter(p=>s.roles[p.id]==='mafia').map(p=>p.id));
}
function resolveNight(s:PartyState,now:number){
  const attacks:Record<string,number>={};let heal:string|undefined;
  for(const p of living(s)){
    if(s.roles[p.id]==='mafia'){const target=s.night![p.id]!;attacks[target]=(attacks[target]??0)+1;}
    if(s.roles[p.id]==='doctor')heal=s.night![p.id];
  }
  const max=Math.max(0,...Object.values(attacks)),top=Object.keys(attacks).filter(k=>attacks[k]===max);
  if(top.length===1&&top[0]!==heal){s.out.push(top[0]!);s.log.push(top[0]!);}else s.log.push('nobody');
  s.phase='day';s.deadline=now+s.config.seconds*1000;s.votes={};win(s);
}
export const mafia:PartyGame={
  meta:metadata('mafia','secret',6,20,true),
  createState(c,p,rng){
    const s=initial(this.meta,c,p,rng),order=shuffled(p,rng),count=c.mafia??Math.max(1,Math.floor(p.length/4));
    check(Number.isInteger(count)&&count>=1&&count<Math.floor(p.length/2),'Invalid Mafia count');
    const roles=Array<string>(count).fill('mafia');
    if(c.doctor!==false)roles.push('doctor');if(c.detective!==false)roles.push('detective');if(c.jester)roles.push('jester');
    check(roles.length<p.length,'Leave at least one villager');while(roles.length<p.length)roles.push('villager');
    s.roles=Object.fromEntries(order.map((person,i)=>[person.id,roles[i]!]));s.night={};s.answers={};s.phase='handoff';return s;
  },
  reduce(state,a,ctx){
    const s=clone(state);check(s.phase!=='results');actor(s,ctx.actor);
    if(a.type==='acknowledge'){
      check(s.phase==='handoff'&&a.playerId===current(s).id);actor(s,ctx.actor,a.playerId);s.revealed.push(a.playerId!);s.turn++;
      if(s.turn===s.players.length){s.turn=0;s.phase='night';}
    }else if(a.type==='night'){
      check(s.phase==='night');const id=a.playerId??ctx.actor;actor(s,ctx.actor,id);
      check(isPlayer(s,id)&&!s.out.includes(id)&&!s.night![id]&&isPlayer(s,a.targetId!)&&!s.out.includes(a.targetId!));
      if(s.roles[id]==='mafia')check(s.roles[a.targetId!]!=='mafia','Choose a non-Mafia target');
      s.night![id]=a.targetId!;
      if(s.roles[id]==='detective')s.answers![id]=[a.targetId!,s.roles[a.targetId!]==='mafia'?'mafia':'not-mafia'];
      if(Object.keys(s.night!).length===living(s).length)resolveNight(s,ctx.now);
    }else if(a.type==='startVote'){
      host(ctx.actor);check(s.phase==='day');s.phase='vote';s.deadline=null;s.votes={};
    }else if(a.type==='timeout'){
      host(ctx.actor);check(s.phase==='day'&&ctx.now>=s.deadline!);s.phase='vote';s.deadline=null;s.votes={};
    }else if(a.type==='vote'){
      check(s.phase==='vote');const id=a.playerId??ctx.actor;actor(s,ctx.actor,id);
      check(isPlayer(s,id)&&!s.out.includes(id)&&!s.votes[id]&&isPlayer(s,a.targetId!)&&!s.out.includes(a.targetId!));
      s.votes[id]=a.targetId!;
      if(Object.keys(s.votes).length===living(s).length){
        const counts:Record<string,number>={};for(const target of Object.values(s.votes))counts[target]=(counts[target]??0)+1;
        const max=Math.max(...Object.values(counts)),top=Object.keys(counts).filter(k=>counts[k]===max);
        if(top.length===1){const victim=top[0]!;s.out.push(victim);s.log.push(victim);if(s.roles[victim]==='jester'){finish(s,[victim]);return s;}}
        else s.log.push('tie');
        win(s);
        if(points(s)===null){s.phase='night';s.night={};s.answers={};s.round++;s.votes={};}
      }
    }else throw new Error('Unknown Mafia action');
    return s;
  },
  viewFor(s,viewer){
    const v=baseView(s);
    if(isPlayer(s,viewer)&&(s.phase!=='handoff'||viewer===current(s).id)){
      v.secret={role:s.roles[viewer]};
      if(s.roles[viewer]==='mafia')v.secret.text=s.players.filter(p=>s.roles[p.id]==='mafia').map(p=>p.name).join(', ');
      if(s.roles[viewer]==='detective'&&s.answers?.[viewer])v.secret.text=s.answers[viewer]!.join(': ');
      if(s.phase==='night'&&s.night?.[viewer])v.choice=1;
      if(s.phase==='vote'&&s.votes[viewer])v.choice=1;
    }
    if(s.phase==='night')v.votesCast=Object.keys(s.night??{}).length;
    if(s.phase==='results')v.votes={...s.roles};
    return v;
  },result:points,
};
