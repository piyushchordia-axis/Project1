import{useGetPartyRoom}from'@workspace/api-client-react';
import{authHeaders,errorStatus,getSeat}from'./seats';
/** A manual profile page must not bypass the originating room's safe-timing UI. */
export function useProfileTiming(){
  let code='';try{code=sessionStorage.getItem('pn-active-room')??'';}catch{/* No originating tab context. */}
  const seat=getSeat(code);
  const query=useGetPartyRoom(code,{query:{enabled:!!seat,retry:0,refetchInterval:5000,queryKey:['profile-timing',code]},request:seat?authHeaders(seat.token):undefined});
  const snap=query.data,phase=(snap?.game as {phase?:string;roundId?:string}|null)?.phase;
  const tournament=snap?.tournament as {currentRoundId?:string;bracket?:{champion?:string}}|undefined;
  const active=!!snap?.game&&(phase!=='results'||!!(tournament?.currentRoundId===(snap.game as {roundId?:string}).roundId&&!tournament?.bracket?.champion));
  const gone=[401,403,404,410].includes(errorStatus(query.error)??0);
  return{kidsMode:!!snap?.kidsMode,blocked:!!seat&&(query.isLoading||(query.isError&&!gone)||active)};
}
