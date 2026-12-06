import { shuffled } from './types';
import {
  actor, baseView, check, clone, current, finish, host, initial, isPlayer, item,
  metadata, normalize, points, requirePack, type PartyGame, type PartyState,
} from './party';

function reveal(s: PartyState, who: string, playerId?: string) {
  check(s.phase === 'handoff'); check(playerId === current(s).id); actor(s, who, playerId);
  check(!s.revealed.includes(playerId)); s.revealed.push(playerId); s.turn++;
  if (s.revealed.length === s.players.length) { s.phase = s.gameId === 'rmcs' ? 'accuse' : 'questions'; s.turn = 0; }
}
export const jasoos: PartyGame = {
  meta: metadata('jasoos','secret',3,12,true),
  createState(config, players, rng) {
    const s = initial(this.meta, config, players, rng); requirePack(s);
    const order = shuffled(players, rng); s.secretId = order[0]!.id;
    s.roles = Object.fromEntries(players.map((p,i)=>[p.id, p.id === s.secretId ? 'spy' : item(s).roles?.[i % (item(s).roles?.length || 1)] ?? 'visitor']));
    s.phase = 'handoff'; return s;
  },
  reduce(state,a,ctx) {
    const s = clone(state); check(s.phase !== 'results'); actor(s,ctx.actor);
    if (a.type === 'acknowledge') {
      reveal(s,ctx.actor,a.playerId);
      if (s.phase === 'questions') s.deadline = ctx.now+s.config.seconds*1000;
    } else if (a.type === 'guess') {
      check(s.phase==='questions'||s.phase==='vote');
      check(s.deadline!==null&&ctx.now<s.deadline);
      check(a.playerId === s.secretId && (ctx.actor === s.secretId || ctx.actor === 'host')); check(!!a.text?.trim());
      const won = normalize(a.text!) === normalize(item(s).answer ?? item(s).text);
      finish(s,s.players.filter(p=>won ? p.id===s.secretId : p.id!==s.secretId).map(p=>p.id));
    } else if (a.type === 'accuse') {
      check(s.phase === 'questions');check(s.deadline!==null&&ctx.now<s.deadline);
      check(isPlayer(s,a.targetId!)&&a.targetId!==ctx.actor);
      if(a.playerId)actor(s,ctx.actor,a.playerId);
      s.phase='vote';s.nomineeId=a.targetId;s.votes={};s.turn=0;s.log.push('accusation_started');
    } else if(a.type==='vote'){
      check(s.phase==='vote'&&s.nomineeId);check(s.deadline!==null&&ctx.now<s.deadline);
      check(!!a.playerId&&isPlayer(s,a.playerId));actor(s,ctx.actor,a.playerId);
      if(ctx.actor==='host')check(a.playerId===current(s).id,'Not your turn');
      check(s.votes[a.playerId!]===undefined,'Already voted');check(a.value===0||a.value===1,'Choose yes or no');
      s.votes[a.playerId!]=a.value===1?'yes':'no';
      const next=s.players.findIndex(p=>s.votes[p.id]===undefined);
      if(next>=0)s.turn=next;
      else if(Object.values(s.votes).filter(v=>v==='yes').length>s.players.length/2){
        finish(s,s.players.filter(p=>s.nomineeId===s.secretId?p.id!==s.secretId:p.id===s.secretId).map(p=>p.id));
      }else{
        // A rejection/tie resumes questions without extending the original clock.
        s.phase='questions';s.turn=0;delete s.nomineeId;s.log.push('accusation_rejected');
      }
    } else if (a.type === 'timeout') {
      host(ctx.actor); check(s.deadline !== null && ctx.now >= s.deadline); finish(s,[s.secretId]);
    } else throw new Error('Unknown Jasoos action');
    return s;
  },
  viewFor(s,viewer) {
    const v = baseView(s); v.category = item(s).category;
    if(s.nomineeId)v.nomineeId=s.nomineeId;
    if(s.phase==='vote'&&isPlayer(s,viewer)&&s.votes[viewer]!==undefined)v.choice=s.votes[viewer]==='yes'?1:0;
    if (isPlayer(s,viewer) && (s.phase !== 'handoff' || current(s).id === viewer)) {
      v.secret = {role:s.roles[viewer], ...(viewer !== s.secretId ? {text:item(s).text} : {})};
    }
    if (s.phase === 'results') { v.prompt = item(s).text; v.votes = {...s.roles}; }
    return v;
  }, result:points,
};

function dealChits(s: PartyState) {
  const offset = (s.round-1)*4;
  s.roles = Object.fromEntries(s.players.map((p,i)=>[p.id,s.deck[offset+i]!.text]));
  s.phase='handoff'; s.revealed=[]; s.turn=0;
}
export const rmcs: PartyGame = {
  meta:metadata('rmcs','secret',4,4,true),
  createState(config,players,rng) {
    const s=initial(this.meta,config,players,rng);
    s.deck=Array.from({length:config.rounds},()=>shuffled(['Raja','Mantri','Chor','Sipahi'],rng).map(text=>({id:text,text}))).flat();
    dealChits(s); return s;
  },
  reduce(state,a,ctx) {
    const s=clone(state); check(s.phase!=='results');
    if(a.type==='acknowledge') reveal(s,ctx.actor,a.playerId);
    else if(a.type==='accuse') {
      check(s.phase==='accuse'); const mantri=s.players.find(p=>s.roles[p.id]==='Mantri')!;
      actor(s,ctx.actor,mantri.id); check(isPlayer(s,a.targetId!) && a.targetId!==mantri.id && s.roles[a.targetId!]!=='Raja');
      const correct=s.roles[a.targetId!]==='Chor';
      for(const p of s.players) s.scores[p.id]!+=s.roles[p.id]==='Raja'?1000:s.roles[p.id]==='Sipahi'?500:s.roles[p.id]==='Mantri'?(correct?800:0):(correct?0:800);
      s.log.push(correct?'correct':'wrong'); s.phase='roundResult';
    } else if(a.type==='next') {
      host(ctx.actor); check(s.phase==='roundResult');
      if(s.round>=s.config.rounds) {s.phase='results';s.winner=s.players.filter(p=>s.scores[p.id]===Math.max(...Object.values(s.scores))).map(p=>p.id).join(',');}
      else {s.round++;dealChits(s);}
    } else throw new Error('Unknown chit action');
    return s;
  },
  viewFor(s,viewer) {
    const v=baseView(s);
    if(s.phase==='handoff' && viewer===current(s).id) v.secret={role:s.roles[viewer]};
    if(s.phase==='accuse') {
      v.currentPlayerId=s.players.find(p=>s.roles[p.id]==='Mantri')!.id;
      v.revealed=s.players.filter(p=>s.roles[p.id]==='Raja').map(p=>p.id);
      if(viewer===v.currentPlayerId) v.secret={role:'Mantri'};
    }
    if(s.phase==='roundResult'||s.phase==='results') v.votes={...s.roles};
    return v;
  },result:points,
};

export const wink: PartyGame = {
  meta:metadata('wink','secret',6,20,true),
  createState(config,players,rng) {
    const s=initial(this.meta,config,players,rng), order=shuffled(players,rng);
    s.secretId=order[0]!.id;s.roles=Object.fromEntries(players.map(p=>[p.id,p.id===s.secretId?'killer':config.detective&&p.id===order[1]!.id?'detective':'guest']));
    s.phase='handoff';return s;
  },
  reduce(state,a,ctx) {
    const s=clone(state);check(s.phase!=='results');actor(s,ctx.actor);
    if(a.type==='acknowledge') reveal(s,ctx.actor,a.playerId);
    else if(a.type==='out') {
      check(s.phase==='questions');check(isPlayer(s,a.playerId!)&&!s.out.includes(a.playerId!));
      check(ctx.actor==='host'||ctx.actor===a.playerId,'Only mark yourself out');
      check(a.playerId!==s.secretId);s.out.push(a.playerId!);
      if(s.players.length-s.out.length<=2) finish(s,[s.secretId]);
    } else if(a.type==='accuse') {
      check(s.phase==='questions');check(isPlayer(s,a.playerId!)&&!s.out.includes(a.playerId!));actor(s,ctx.actor,a.playerId);
      check(a.playerId!==s.secretId && isPlayer(s,a.targetId!) && a.targetId!==a.playerId && !s.out.includes(a.targetId!));
      if(s.config.detective) check(s.roles[a.playerId!]==='detective','Only the detective can accuse');
      if(a.targetId===s.secretId) finish(s,s.players.filter(p=>p.id!==s.secretId).map(p=>p.id));
      else {s.out.push(a.playerId!); if(s.players.length-s.out.length<=2) finish(s,[s.secretId]);}
    } else throw new Error('Unknown Wink Murder action');
    return s;
  },
  viewFor(s,viewer) {
    const v=baseView(s);
    if(isPlayer(s,viewer)&&(s.phase!=='handoff'||viewer===current(s).id)) v.secret={role:s.roles[viewer]};
    if(s.phase==='results') v.votes={...s.roles};
    return v;
  },result:points,
};
