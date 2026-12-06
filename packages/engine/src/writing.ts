import {actor,baseView,check,clone,host,initial,isPlayer,item,metadata,normalize,points,requirePack,type PartyGame,type PartyState} from './party';
import {shuffled} from './types';

type Id='jhootha'|'punchline'|'kitna';
const active=(s:PartyState)=>s.players.filter(p=>!s.writing!.removed.includes(p.id));
function text(value:unknown){
  check(typeof value==='string'&&value.trim().length>0&&value.trim().length<=200,'Write an answer of 1–200 characters');
  check(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value),'Invalid answer');
  return value.trim().normalize('NFKC');
}
function complete(s:PartyState){
  s.phase='results';s.deadline=null;
  const max=Math.max(0,...active(s).map(p=>s.scores[p.id]??0));
  s.winner=max>0?active(s).filter(p=>s.scores[p.id]===max).map(p=>p.id).join(','):'';
}
function begin(s:PartyState,now:number){
  s.log=[];
  const w=s.writing!;w.submissions={};w.ballots={};w.voteTimes={};w.responses=[];w.guesses={};w.startedAt=now;
  s.phase=s.gameId==='kitna'?'star':'writing';s.deadline=now+s.config.seconds*1000;
}
function reveal(s:PartyState){
  const w=s.writing!;
  if(s.gameId==='kitna'){
    for(const p of active(s).filter(p=>!w.starIds.includes(p.id))){
      for(const star of w.starIds){
        const guess=w.guesses[p.id]?.[star]??'',answer=w.submissions[star];
        if(answer&&(w.starIds.length===2?guess===answer:normalize(guess)===normalize(answer))){
          s.scores[p.id]!+=100;w.roundStats.push({type:'correct_answer',playerId:p.id,value:1,round:s.round});
        }
      }
    }
  }else{
    for(const [voter,id] of Object.entries(w.ballots)){
      const response=w.responses.find(r=>r.id===id);if(!response)continue;
      if(response.truth){
        s.scores[voter]!+=1000;w.roundStats.push({type:'correct_answer',playerId:voter,value:1,round:s.round});
        w.roundStats.push({type:'fastest_answer',playerId:voter,value:w.voteTimes[voter]??0,round:s.round});
      }else for(const author of response.authors){
        if(author===voter||w.removed.includes(author))continue;
        s.scores[author]!+=s.gameId==='jhootha'?500:100*(s.round===s.config.rounds?2:1);
        w.roundStats.push({type:s.gameId==='jhootha'?'successful_bluff':'votes_received',playerId:author,value:1,round:s.round});
      }
    }
  }
  s.phase='reveal';s.deadline=null;
}
function choices(s:PartyState,now:number){
  const w=s.writing!,rows:typeof w.responses=[];
  const opaque=(index:number)=>w.anonymousIds[s.round-1]![index]!;
  if(s.gameId==='jhootha')rows.push({id:opaque(0),text:item(s).answer!,authors:[],truth:true});
  for(const p of active(s)){
    const answer=w.submissions[p.id];if(!answer)continue;
    const existing=s.gameId==='jhootha'?rows.find(r=>!r.truth&&normalize(r.text)===normalize(answer)):undefined;
    if(existing)existing.authors.push(p.id);
    else rows.push({id:opaque(s.players.findIndex(who=>who.id===p.id)+1),text:answer,authors:[p.id],truth:false});
  }
  // Shuffle from precomputed seeded keys: reduce never invents randomness.
  const rank=(r:typeof rows[number])=>w.order[s.round-1]![r.truth?0:s.players.findIndex(p=>p.id===r.authors[0])+1]!;
  w.responses=rows.sort((a,b)=>rank(a)-rank(b));
  if(!rows.some(r=>!r.truth)){s.log.push('insufficient_answers');s.phase='reveal';s.deadline=null;return;}
  s.phase='voting';w.startedAt=now;s.deadline=now+s.config.seconds*1000;
  // No one is forced to vote for their own answer when all alternatives disappeared.
  for(const p of active(s))if(!rows.some(r=>!r.authors.includes(p.id)))w.ballots[p.id]='';
  if(active(s).every(p=>w.ballots[p.id]!==undefined))reveal(s);
}
function make(id:Id):PartyGame{
  return {
    meta:{...metadata(id,'writing',3,id==='kitna'?20:12,true),modes:['room']},
    createState(config,players,rng){
      const s=initial(this.meta,config,players,rng);requirePack(s);
      if(id==='jhootha')check(s.deck.every(i=>!!i.answer?.trim()),'A true answer is required for every question');
      const stars=id==='kitna'?(config.starIds??[players[0]!.id]):[];
      check(stars.length<=2&&new Set(stars).size===stars.length&&stars.every(pid=>players.some(p=>p.id===pid)),'Choose one person or two partners');
      if(id==='kitna')check(stars.length>=1,'Choose the star');
      s.writing={submissions:{},ballots:{},voteTimes:{},responses:[],guesses:{},starIds:[...stars],removed:[],startedAt:0,
        order:Array.from({length:config.rounds},()=>Array.from({length:players.length+1},()=>rng())),
        anonymousIds:Array.from({length:config.rounds},(_,r)=>shuffled(Array.from({length:players.length+1},(_,i)=>`r${r+1}-a${i}`),rng)),roundStats:[]};
      // Host starts the timed writing phase explicitly after setup.
      s.phase='ready';return s;
    },
    reduce(state,a,ctx){
      const s=clone(state),w=s.writing!;check(s.phase!=='results'||a.type==='removeAnswer');actor(s,ctx.actor);
      if(a.type==='start'){host(ctx.actor);check(s.phase==='ready');begin(s,ctx.now);return s;}
      if(a.type==='next'){
        host(ctx.actor);check(s.phase==='reveal');
        if(s.round>=s.config.rounds)complete(s);else{s.round++;s.index=(s.round-1)%s.deck.length;begin(s,ctx.now);}
        return s;
      }
      if(a.type==='removeAnswer'){
        host(ctx.actor);
        const response=w.responses.find(r=>r.id===a.targetId);
        if(s.phase==='reveal'||s.phase==='results'){
          // Safety redaction remains possible after scoring; already-awarded points do not change.
          if(response){response.text='';for(const owner of response.authors)delete w.submissions[owner];}
          else{check(isPlayer(s,a.targetId!),'Answer not found');delete w.submissions[a.targetId!];}
          return s;
        }
        check(['writing','voting','star','guessing'].includes(s.phase));
        if(response&&s.gameId==='jhootha'){
          // Rejecting removal of only the truth would itself reveal which option is true.
          // Any moderation here cancels this question without exposing or scoring it.
          w.responses=[];w.submissions={};w.ballots={};w.voteTimes={};
          s.log.push('answer_removed_round_skipped');s.phase='reveal';s.deadline=null;return s;
        }
        if(response){
          w.responses=w.responses.filter(r=>r.id!==response.id);
          for(const [pid,choice] of Object.entries(w.ballots))if(choice===response.id)delete w.ballots[pid];
          for(const owner of response.authors)delete w.submissions[owner];
          for(const p of active(s))if(!w.responses.some(r=>!r.authors.includes(p.id)))w.ballots[p.id]='';
          if(!w.responses.some(r=>!r.truth)){s.log.push('answers_removed');s.phase='reveal';s.deadline=null;}
          else if(active(s).every(p=>w.ballots[p.id]!==undefined))reveal(s);
        }else{
          check((s.phase==='writing'||s.gameId==='kitna')&&isPlayer(s,a.targetId!),'Answer not found');delete w.submissions[a.targetId!];
          if(s.gameId==='kitna'){s.phase='star';w.guesses={};s.deadline=ctx.now+s.config.seconds*1000;}
        }
        return s;
      }
      if(a.type==='withdraw'){
        host(ctx.actor);check(isPlayer(s,a.targetId!)&&!w.removed.includes(a.targetId!),'Player not found');
        w.removed.push(a.targetId!);s.out.push(a.targetId!);delete w.submissions[a.targetId!];delete w.ballots[a.targetId!];delete w.guesses[a.targetId!];
        for(const r of w.responses)r.authors=r.authors.filter(pid=>pid!==a.targetId);
        const empty=w.responses.filter(r=>!r.truth&&!r.authors.length).map(r=>r.id);w.responses=w.responses.filter(r=>!empty.includes(r.id));
        for(const [pid,response] of Object.entries(w.ballots))if(empty.includes(response))delete w.ballots[pid];
        if(active(s).length<3||w.starIds.includes(a.targetId!)){
          w.submissions={};w.guesses={};w.responses=[];w.ballots={};s.log.push('player_left');complete(s);
        }else if(s.phase==='writing'&&active(s).every(p=>w.submissions[p.id]!==undefined))choices(s,ctx.now);
        else if(s.phase==='voting'&&active(s).every(p=>w.ballots[p.id]!==undefined))reveal(s);
        return s;
      }
      if(a.type==='timeout'){
        host(ctx.actor);check(s.deadline!==null&&ctx.now>=s.deadline);
        if(s.phase==='writing')choices(s,ctx.now);
        else if(s.phase==='star'){
          if(w.starIds.every(pid=>w.submissions[pid]!==undefined)){s.phase='guessing';s.deadline=ctx.now+s.config.seconds*1000;}
          else{w.submissions={};w.guesses={};s.log.push('star_did_not_answer');s.phase='reveal';s.deadline=null;}
        }else if(s.phase==='voting'||s.phase==='guessing')reveal(s);
        else throw Error('No timed phase');
        return s;
      }
      const pid=a.playerId??ctx.actor;
      check(isPlayer(s,pid)&&!w.removed.includes(pid),'Player is not active');actor(s,ctx.actor,pid);
      check(s.deadline!==null&&ctx.now<s.deadline,'This phase has ended');
      if(a.type==='submit'){
        check(s.phase==='writing'||(s.phase==='star'&&w.starIds.includes(pid)),'Wait for your answer phase');
        check(w.submissions[pid]===undefined,'Your answer is already saved');
        const answer=text(a.text);
        if(id==='jhootha')check(normalize(answer)!==normalize(item(s).answer!),'That matches the true answer. Write another fake.');
        if(id==='kitna'&&w.starIds.length===2)check(w.starIds.includes(answer),'Choose one of the two names');
        w.submissions[pid]=answer;
        if(s.phase==='star'&&w.starIds.every(star=>w.submissions[star]!==undefined)){s.phase='guessing';s.deadline=ctx.now+s.config.seconds*1000;}
        else if(s.phase==='writing'&&active(s).every(p=>w.submissions[p.id]!==undefined))choices(s,ctx.now);
      }else if(a.type==='vote'){
        check(s.phase==='voting');check(w.ballots[pid]===undefined,'Already voted');
        const response=w.responses.find(r=>r.id===a.targetId);check(response&&!response.authors.includes(pid),'Choose someone else’s answer');
        w.ballots[pid]=response.id;
        w.voteTimes[pid]=Math.max(0,ctx.now-w.startedAt);
        if(active(s).every(p=>w.ballots[p.id]!==undefined))reveal(s);
      }else if(a.type==='guess'){
        check(s.phase==='guessing'&&!w.starIds.includes(pid));check(w.starIds.includes(a.targetId!),'Choose a star');
        check(w.guesses[pid]?.[a.targetId!]===undefined,'Guess already saved');
        const answer=text(a.text);if(w.starIds.length===2)check(w.starIds.includes(answer),'Choose one of the two names');
        (w.guesses[pid]??={})[a.targetId!]=answer;
        if(active(s).filter(p=>!w.starIds.includes(p.id)).every(p=>w.starIds.every(star=>w.guesses[p.id]?.[star]!==undefined)))reveal(s);
      }else throw Error('Unknown writing-game action');
      return s;
    },
    viewFor(s,viewer){
      const v=baseView(s),w=s.writing!;v.prompt=item(s).text;
      const own=isPlayer(s,viewer)&&!w.removed.includes(viewer),publicAnswers=s.phase==='reveal'||s.phase==='results';
      v.submittedCount=Object.keys(w.submissions).length;v.votesCast=Object.keys(w.ballots).length;
      if(id==='kitna'){
        v.starIds=[...w.starIds];
        v.guessedCount=active(s).filter(p=>!w.starIds.includes(p.id)&&w.starIds.every(star=>w.guesses[p.id]?.[star]!==undefined)).length;
        if(own){v.submitted=w.submissions[viewer]!==undefined;v.myAnswer=w.submissions[viewer];v.myGuesses={...w.guesses[viewer]};}
        if(publicAnswers)v.starAnswers={...w.submissions};
      }else{
        if(own){v.submitted=w.submissions[viewer]!==undefined;v.myAnswer=w.submissions[viewer];v.myBallot=w.ballots[viewer];v.ownResponseId=w.responses.find(r=>r.authors.includes(viewer))?.id;}
        if(s.phase==='voting'||publicAnswers)v.responses=w.responses.map(r=>({id:r.id,text:r.text,...(publicAnswers?{authors:[...r.authors],truth:r.truth}:{})}));
        if(publicAnswers)v.tally=Object.fromEntries(w.responses.map(r=>[r.id,Object.values(w.ballots).filter(id=>id===r.id).length]));
      }
      return v;
    },result:points,
  };
}
export const jhootha=make('jhootha'),punchline=make('punchline'),kitna=make('kitna');
