import{it,expect}from'vitest';
import{createBracket,seededRng}from'@party-night/engine';
import{prepareTournament,recordTournament,type RoomTournament}from'./room-tournament';
const players=Array.from({length:4},(_,i)=>({id:`p${i}`,name:`Fixture ${i}`,emoji:'',color:''}));
it('ranks the whole knockout once, keeps every raw match and preserves semi-final ties',()=>{
  const b=createBracket(players,seededRng(1)),input={id:'ko',ids:players.map(p=>p.id),bracket:b};
  let t:RoomTournament|undefined;
  for(let i=0;i<3;i++){
    const bracket=t?.bracket??b,pair=bracket.matches.find(m=>!m.winner)!;
    t=prepareTournament(t,input,players,[pair.a,pair.b!],`match-${i}`);
    const result=recordTournament(t,{roundId:`match-${i}`,scores:{[pair.a]:10,[pair.b!]:0},winner:pair.a});
    t=result.tournament;
    if(i<2)expect(result.outcome).toBeUndefined();
    else{expect(result.outcome!.placements.map(p=>p.points).sort((a,b)=>b-a)).toEqual([10,6,4,4]);expect(result.outcome!.placements.filter(p=>p.win)).toHaveLength(1);}
  }
  expect(t!.rawMatches).toHaveLength(3);
  expect(recordTournament(t!,t!.rawMatches[2]!).tournament).toEqual(t);
});
it('rejects forged brackets and skipped opponents and replays ties without awarding the match',()=>{
  const b=createBracket(players,seededRng(1)),input={id:'ko',ids:players.map(p=>p.id),bracket:b},pair=b.matches[0]!;
  expect(()=>prepareTournament(undefined,{...input,bracket:{...b,round:3}},players,[pair.a,pair.b!],'bad')).toThrow();
  expect(()=>prepareTournament(undefined,input,players,[pair.a,'unknown'],'bad')).toThrow();
  const t=prepareTournament(undefined,input,players,[pair.a,pair.b!],'tie');
  const tie=recordTournament(t,{roundId:'tie',scores:{[pair.a]:5,[pair.b!]:5},winner:''});
  expect(tie.outcome).toBeUndefined();expect(tie.tournament.bracket).toEqual(t.bracket);
  expect(prepareTournament(tie.tournament,input,players,[pair.a,pair.b!],'retry').rawMatches).toHaveLength(1);
});
