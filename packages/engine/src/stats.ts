import type {StatEvent} from './types';
import type {PartyGame,PartyState} from './party';
import type {ImposterState} from './imposter';
import {normalizeOutcome} from './outcomes';
type Result=Record<string,number>|null;
export function isStatEvent(value:unknown):value is StatEvent{
  if(!value||typeof value!=='object')return false;
  const e=value as StatEvent;
  return ['id','roundId','gameId','playerId'].every(key=>typeof e[key as keyof StatEvent]==='string'&&String(e[key as keyof StatEvent]).length>0&&String(e[key as keyof StatEvent]).length<=512)
    &&['win','votes_received','fastest_answer','successful_bluff','correct_answer','score','performance_score'].includes(e.type)
    &&typeof e.value==='number'&&Number.isFinite(e.value)&&(e.type==='score'||e.value>=0);
}
/** No names, secret text, voter identities or device identifiers leave the engine. */
export function collectStatEvents(gameId:string,state:PartyState|ImposterState,result:Result):StatEvent[]{
  if(!result)return[];
  const roundId=state.config.roundId,events:StatEvent[]=[];
  const add=(type:StatEvent['type'],playerId:string,value:number,suffix='')=>{
    if(!state.players.some(p=>p.id===playerId)||!Number.isFinite(value))return;
    events.push({id:`${roundId}:${type}:${playerId}:${suffix}`,roundId,gameId,playerId,type,value});
  };
  for(const [pid,value] of Object.entries(result))if(value!==0)add('score',pid,value);
  let winners=state.winner?.split(',')??[];
  if('imposterIds'in state&&state.winner)winners=state.players.filter(p=>state.winner==='imposters'?state.imposterIds.includes(p.id):!state.imposterIds.includes(p.id)).map(p=>p.id);
  if(state.winner!==''&&!winners.some(id=>state.players.some(p=>p.id===id))){
    const max=Math.max(0,...Object.values(result));winners=Object.keys(result).filter(id=>result[id]===max);
  }
  const outcome=normalizeOutcome({game:gameId,winner:state.winner??undefined,entries:state.players.map(p=>({id:p.id,points:result[p.id]??0})),live:true,teams:'imposterIds'in state?undefined:state.config.teams});
  for(const p of outcome.placements)if(p.win)add('win',p.playerId,1);
  if('imposterIds'in state){
    const counts:Record<string,number>={};for(const target of Object.values(state.votes))counts[target]=(counts[target]??0)+1;
    for(const [pid,n] of Object.entries(counts))add('votes_received',pid,n);
  }else{
    for(const e of state.statEvents??[])events.push({...e});
    if(gameId==='nakli'){
      const counts:Record<string,number>={};for(const target of Object.values(state.votes))counts[target]=(counts[target]??0)+1;
      for(const [pid,n]of Object.entries(counts))add('votes_received',pid,n);
    }
    for(const e of state.writing?.roundStats??[])add(e.type,e.playerId,e.value,String(e.round));
  }
  const unique=new Map<string,StatEvent>();
  for(const event of events){
    // A completed game needs counts and best latency, not an unbounded per-question history.
    const id=`${roundId}:${event.type}:${event.playerId}`;
    const prior=unique.get(id);
    if(prior)prior.value=event.type==='fastest_answer'?Math.min(prior.value,event.value):prior.value+event.value;
    else unique.set(id,{...event,id});
  }
  return [...unique.values()];
}
/** Extend existing reducers without changing their rules or exposing in-progress stats. */
export function withStatEvents(game:PartyGame):PartyGame{
  return {...game,
    reduce(state,action,ctx){
      const next=game.reduce(state,action,ctx),id=game.meta.id,round=state.round;
      const events=[...(next.statEvents??[])];
      const add=(type:StatEvent['type'],pid:string,value:number)=>{
        const event:StatEvent={id:`${state.config.roundId}:${type}:${pid}:${round}-${state.index}`,roundId:state.config.roundId,gameId:id,playerId:pid,type,value};
        if(!events.some(e=>e.id===event.id))events.push(event);
      };
      const pid=ctx.actor==='host'?action.playerId:ctx.actor;
      if(id==='nakli'&&state.phase==='vote'&&next.phase==='results'&&next.winner===next.secretId)add('successful_bluff',next.secretId,1);
      if(id==='quiz'&&action.type==='answer'&&pid&&(next.scores[pid]??0)>(state.scores[pid]??0)){
        add('correct_answer',pid,1);
        add('fastest_answer',pid,Math.max(0,ctx.now-((state.deadline??ctx.now)-state.config.seconds*1000)));
      }
      if(id==='mlt'&&next.phase==='reveal'&&state.phase!=='reveal'){
        const counts:Record<string,number>={};for(const target of Object.values(next.votes))counts[target]=(counts[target]??0)+1;
        for(const [pid,n] of Object.entries(counts))add('votes_received',pid,n);
      }
      if(id==='charades'&&action.type==='correct'){
        const player=state.players[state.turn%state.players.length];if(player)add('performance_score',player.id,1);
      }
      return events.length?{...next,statEvents:events}:next;
    },
    events(state){return collectStatEvents(game.meta.id,state,game.result(state));},
  };
}
