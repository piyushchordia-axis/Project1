import { shuffled } from './types';
import { actor,baseView,check,clone,current,host,initial,isPlayer,item,metadata,points,requirePack,type PartyGame } from './party';

function socialGame(id:string,min=2):PartyGame {
  return {
    meta:metadata(id,'social',min,20,true),
    createState(config,players,rng) {
      const s=initial(this.meta,config,shuffled(players,rng),rng);requirePack(s);s.phase='choose';return s;
    },
    reduce(state,a,ctx) {
      const s=clone(state);check(s.phase!=='results');
      if(a.type==='choose') {
        check(id==='tod'&&s.phase==='choose');actor(s,ctx.actor,current(s).id);check(a.text==='truth'||a.text==='dare');
        const match=s.deck.findIndex((i,j)=>j>=s.index&&i.category===a.text);
        const fallback=s.deck.findIndex(i=>i.category===a.text);
        check(match>=0||fallback>=0,'No prompts of this kind');s.index=match>=0?match:fallback;s.phase='prompt';
      } else if(a.type==='start') {host(ctx.actor);check(s.phase==='choose'&&id==='nhie');s.phase='prompt';}
      else if(a.type==='have') {
        check(id==='nhie'&&s.phase==='prompt');check(isPlayer(s,a.playerId!));actor(s,ctx.actor,a.playerId);
        check(!s.votes[a.playerId!],'Already answered');s.votes[a.playerId!]='have';
      } else if(a.type==='done'||a.type==='skip') {
        actor(s,ctx.actor,current(s).id);check(s.phase==='prompt');
        if(a.type==='done')s.scores[current(s).id]!+=1;
        s.log.push(item(s).id);s.turn++;s.index++;s.votes={};
        if(s.turn>=s.players.length*s.config.rounds)s.phase='results';else {s.phase=id==='tod'?'choose':'prompt';s.round=Math.floor(s.turn/s.players.length)+1;}
      } else throw new Error('Unknown social action');
      return s;
    },
    viewFor(s) {
      const v=baseView(s);
      if(s.phase==='prompt')v.prompt=item(s).text;
      if(id==='nhie')v.votes={...s.votes};
      return v;
    },result:points,
  };
}
export const tod=socialGame('tod');
export const nhie=socialGame('nhie');
