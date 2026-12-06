import{advanceBracket,normalizeOutcome,type Bracket,type Player,type RoundOutcome}from'@party-night/engine';
export interface RawMatch{roundId:string;scores:Record<string,number>;winner:string|null}
export interface RoomTournament{
  id:string;players:Player[];bracket:Bracket;done:string[];currentRoundId:string;
  eliminated:{id:string;round:number}[];rawMatches:RawMatch[];
}
export interface TournamentInput{id:string;ids:string[];bracket:Bracket}
export function prepareTournament(prior:RoomTournament|undefined,input:TournamentInput,seats:Player[],activeIds:string[]|undefined,roundId:string):RoomTournament{
  let next:RoomTournament;
  if(prior?.id===input.id){
    if(prior.bracket.champion)throw Error('This knockout is already complete');
    next=structuredClone(prior);next.currentRoundId=roundId;
  }else{
    if(typeof input.id!=='string'||!/^[\w-]{1,100}$/.test(input.id)||!Array.isArray(input.ids)||input.ids.length<2||input.ids.length>20||new Set(input.ids).size!==input.ids.length||input.ids.some(id=>!seats.some(p=>p.id===id)))throw Error('Invalid knockout roster');
    const b=input.bracket;
    if(!b||b.round!==1||b.champion||!Array.isArray(b.matches)||b.matches.length!==Math.ceil(input.ids.length/2)||!Array.isArray(b.next)||b.next.length)throw Error('Invalid initial bracket');
    const ids=b.matches.flatMap(m=>[m.a,...(m.b?[m.b]:[])]);
    if(ids.length!==input.ids.length||new Set(ids).size!==ids.length||ids.some(id=>!input.ids.includes(id))||b.matches.some(m=>m.b?!!m.winner:m.winner!==m.a))throw Error('Invalid initial matches');
    next={id:input.id,players:seats.filter(p=>input.ids.includes(p.id)).map(p=>({...p})),bracket:structuredClone(b),done:[],currentRoundId:roundId,eliminated:[],rawMatches:[]};
  }
  const match=next.bracket.matches.find(m=>!m.winner);
  if(!match?.b||!activeIds||activeIds.length!==2||!activeIds.includes(match.a)||!activeIds.includes(match.b))throw Error('Play the next unfinished knockout match');
  return next;
}
export function recordTournament(t:RoomTournament,match:RawMatch):{tournament:RoomTournament;outcome?:RoundOutcome;scores?:Record<string,number>}{
  if(t.done.includes(match.roundId))return{tournament:t};
  const next=structuredClone(t);next.done.push(match.roundId);next.rawMatches.push(structuredClone(match));
  if(!match.winner)return{tournament:next}; // tied match is replayed, not awarded as a tournament
  const index=next.bracket.matches.findIndex(m=>!m.winner),pair=next.bracket.matches[index]!;
  if(![pair.a,pair.b].includes(match.winner))throw Error('Invalid knockout winner');
  next.eliminated.push({id:pair.a===match.winner?pair.b!:pair.a,round:next.bracket.round});
  const finalRound=next.bracket.round;
  next.bracket=advanceBracket(next.bracket,index,match.winner);
  if(!next.bracket.champion)return{tournament:next};
  const ranks:Record<string,number>={[next.bracket.champion]:1};
  for(const p of next.eliminated)ranks[p.id]=2**(finalRound-p.round)+1;
  const scores=Object.fromEntries(next.players.map(p=>[p.id,next.rawMatches.reduce((n,r)=>n+(r.scores[p.id]??0),0)]));
  return{tournament:next,scores,outcome:normalizeOutcome({game:'handcricket',entries:next.players.map(p=>({id:p.id,points:scores[p.id]!})),ranks})};
}
