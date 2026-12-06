import {actor,baseView,check,clone,current,host,initial,isPlayer,item,metadata,points,requirePack,type PartyGame} from './party';
function musicGame(id:'parcel'|'freeze'):PartyGame{
  return{
    meta:metadata(id,'music',3,20,false),
    createState(c,p,rng){const s=initial(this.meta,c,p,rng);if(id==='parcel')requirePack(s);s.fuses=Array.from({length:c.rounds+p.length},()=>Math.floor(8000+rng()*22000));return s;},
    reduce(state,a,ctx){
      const s=clone(state);check(s.phase!=='results');
      if(a.type==='start'){
        host(ctx.actor);check(s.phase==='ready');s.phase='music';s.deadline=ctx.now+s.fuses[(s.round-1)%s.fuses.length]!;
      }else if(a.type==='timeout'){
        host(ctx.actor);check(s.phase==='music'&&s.deadline!==null&&ctx.now>=s.deadline);s.phase='stopped';s.deadline=null;
      }else if(a.type==='forfeit'){
        check(id==='parcel'&&s.phase==='stopped'&&isPlayer(s,a.playerId!));actor(s,ctx.actor,a.playerId);
        s.scores[a.playerId!]!++;s.index++;s.round++;s.turn++;
        s.phase=s.round>s.config.rounds?'results':'ready';
      }else if(a.type==='out'){
        host(ctx.actor);check(id==='freeze'&&s.phase==='stopped'&&isPlayer(s,a.playerId!)&&!s.out.includes(a.playerId!));s.out.push(a.playerId!);
        const alive=s.players.filter(p=>!s.out.includes(p.id));
        if(alive.length===1){s.phase='results';s.winner=alive[0]!.id;s.scores[alive[0]!.id]=10;}else{s.round++;s.phase='ready';}
      }else throw new Error('Unknown music action');
      return s;
    },
    viewFor(s){const v=baseView(s);v.deadline=null;if(id==='parcel'&&s.phase==='stopped')v.prompt=item(s).text;return v;},
    result:points,
  };
}
export const parcel=musicGame('parcel'),freeze=musicGame('freeze');
