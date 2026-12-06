import {
  actor, baseView, check, clone, current, host, initial, item, metadata, points,
  requirePack, type PartyGame, type PartyState,
} from './party';

function teamAward(s:PartyState, amount:number) {
  const active=current(s);
  for(const p of s.players) if((s.config.teams?.[p.id]??p.id)===(s.config.teams?.[active.id]??active.id)) s.scores[p.id]!+=amount;
}
function endTurn(s:PartyState) {
  s.deadline=null; s.turn++;
  if(s.turn>=s.players.length*s.config.rounds) {s.phase='results';s.winner=s.players.filter(p=>s.scores[p.id]===Math.max(...Object.values(s.scores))).map(p=>p.id).join(',');}
  else {s.round=Math.floor(s.turn/s.players.length)+1;s.phase='ready';}
}
function deckGame(id:string,min=2):PartyGame {
  return {
    meta:metadata(id,'word',min),
    createState(config,players,rng) {
      const s=initial(this.meta,config,players,rng);requirePack(s);
      if(id==='matbolna') check(s.deck.every(i=>i.banned?.length===5),'Each word needs five banned words');
      if(['charades','matbolna','emoji','antakshari'].includes(id)) {
        check(config.teams && new Set(players.map(p=>config.teams?.[p.id])).size>=2,'Choose at least two teams');
      }
      if(id==='dhamaka') s.fuses=Array.from({length:config.rounds*players.length},()=>Math.floor(10000+rng()*20000));
      return s;
    },
    reduce(state,a,ctx) {
      const s=clone(state);check(s.phase!=='results');
      if(a.type==='start') {
        host(ctx.actor);check(s.phase==='ready');s.phase='play';
        s.deadline=ctx.now+(id==='dhamaka'?s.fuses[s.round-1]!:s.config.seconds*1000);
      } else if(a.type==='correct'||a.type==='pass'||a.type==='buzz') {
        check(s.phase==='play'); check(s.deadline!==null && ctx.now<s.deadline,'Time is up');
        if(a.type==='buzz') {
          check(id==='matbolna');check(ctx.actor==='host'||(s.players.some(p=>p.id===ctx.actor)&&s.config.teams?.[ctx.actor]!==s.config.teams?.[current(s).id]));
          teamAward(s,-1);s.log.push(`${item(s).id}:buzz`);s.index++;
        } else {
          actor(s,ctx.actor,current(s).id);
          if(id==='dhamaka') { check(a.type==='pass');s.turn++; }
          else {
            if(a.type==='correct') teamAward(s,1);
            s.log.push(`${item(s).id}:${a.type}`);s.index++;
            if(id==='antakshari'||id==='emoji') endTurn(s);
          }
        }
      } else if(a.type==='timeout') {
        host(ctx.actor);check(s.phase==='play'&&s.deadline!==null&&ctx.now>=s.deadline);
        if(id==='dhamaka') {
          const p=current(s);s.lives[p.id]!--;s.log.push(p.id);s.round++;s.index++;
          const alive=s.players.filter(p=>s.lives[p.id]!>0);
          if(alive.length<=1||s.round>s.config.rounds) {
            s.phase='results';s.deadline=null;for(const player of s.players)s.scores[player.id]=s.lives[player.id]!*10;
          } else {s.phase='ready';s.deadline=null;while(s.lives[current(s).id]!<=0)s.turn++;}
        } else endTurn(s);
      } else throw new Error('Unknown timed game action');
      if(id==='dhamaka'&&s.phase==='play') while(s.lives[current(s).id]!<=0)s.turn++;
      return s;
    },
    viewFor(s,viewer) {
      const v=baseView(s),i=item(s);
      v.category=i.category;
      if(s.phase==='play') {
        if(['emoji','antakshari','dhamaka','hotseat','sarpephone'].includes(id)) v.prompt=i.text;
        else if(viewer===current(s).id) v.secret={text:i.text,...(id==='matbolna'?{banned:i.banned}: {})};
      }
      // The fuse is deliberately not sent to any viewer.
      if(id==='dhamaka') v.deadline=null;
      if(s.phase==='results')v.prompt=i.answer;
      else if(id==='emoji' && viewer===current(s).id) v.secret={text:i.answer};
      return v;
    },result:points,
  };
}
export const charades=deckGame('charades');
export const sarpephone=deckGame('sarpephone');
export const matbolna=deckGame('matbolna');
export const emoji=deckGame('emoji');
export const antakshari=deckGame('antakshari');
export const dhamaka=deckGame('dhamaka',3);
export const hotseat=deckGame('hotseat',3);
