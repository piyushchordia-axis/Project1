import { actor,baseView,check,clone,current,host,initial,isPlayer,item,metadata,normalize,points,requirePack,type PartyGame,type PartyState } from './party';
function reset(s:PartyState){s.votes={};s.choices={};s.answers={};s.correctIds=[];s.deadline=null;}
function next(s:PartyState) {
  s.round++;s.index++;s.turn++;reset(s);
  s.phase=s.round>s.config.rounds?'results':'ready';
}
function timedStart(s:PartyState,now:number){s.phase='play';s.deadline=now+s.config.seconds*1000;}
function tally(s:PartyState) {const t:Record<string,number>={};for(const v of Object.values(s.votes))t[v]=(t[v]??0)+1;return t;}
function revealPoll(s:PartyState) {
  s.phase='reveal';s.deadline=null;
  if(s.gameId==='mlt'){
    const t=tally(s),max=Math.max(...Object.values(t));for(const p of s.players)if(t[p.id]===max)s.scores[p.id]!+=10;
  }
}
function poll(id:'mlt'|'wyr'):PartyGame{
  return {
    meta:{...metadata(id,'social',3,20,true),modes:['room']},
    createState(c,p,rng){const s=initial(this.meta,c,p,rng);requirePack(s);return s;},
    reduce(state,a,ctx){
      const s=clone(state);check(s.phase!=='results');actor(s,ctx.actor);
      if(a.type==='start'){host(ctx.actor);check(s.phase==='ready');timedStart(s,ctx.now);}
      else if(a.type==='vote'){
        check(s.phase==='play'&&ctx.now<s.deadline!);check(isPlayer(s,ctx.actor)&&!s.votes[ctx.actor]);
        const target=id==='mlt'?a.targetId:String(a.value);
        check(id==='mlt'?isPlayer(s,target!):['0','1'].includes(target!));
        s.votes[ctx.actor]=target!;if(id==='wyr')s.scores[ctx.actor]!++;
        if(Object.keys(s.votes).length===s.players.length)revealPoll(s);
      }else if(a.type==='timeout'){host(ctx.actor);check(s.phase==='play'&&ctx.now>=s.deadline!);revealPoll(s);}
      else if(a.type==='next'){host(ctx.actor);check(s.phase==='reveal');next(s);}
      else throw new Error('Unknown vote action');
      return s;
    },
    viewFor(s,viewer){
      const v=baseView(s);if(s.phase!=='ready'){v.prompt=item(s).text;v.options=item(s).options;}
      if(s.gameId==='wyr'||s.phase==='reveal'||s.phase==='results')v.tally=tally(s);
      // Tally only: Most Likely To never publishes who voted for whom, even after reveal.
      if(s.votes[viewer]!==undefined)v.choice=s.gameId==='wyr'?Number(s.votes[viewer]):1;
      return v;
    },result:points,
  };
}
export const mlt=poll('mlt'),wyr=poll('wyr');
export const ttal:PartyGame={
  meta:{...metadata('ttal','social',3,20,true),modes:['room']},
  createState(c,p,rng){const s=initial(this.meta,c,p,rng);s.answers={};s.choices={};s.phase='write';return s;},
  reduce(state,a,ctx){
    const s=clone(state);check(s.phase!=='results');
    if(a.type==='submit'){
      check(s.phase==='write');actor(s,ctx.actor,current(s).id);check(ctx.actor===current(s).id);
      const lines:unknown=JSON.parse(a.text??'null');check(Array.isArray(lines)&&lines.length===3&&lines.every(x=>typeof x==='string'&&x.trim()&&x.length<=160));
      check(Number.isInteger(a.value)&&a.value!>=0&&a.value!<3);
      s.answers={[current(s).id]:lines.map(x=>String(x).trim())};s.choices={[current(s).id]:a.value!};timedStart(s,ctx.now);
    }else if(a.type==='vote'){
      check(s.phase==='play'&&ctx.now<s.deadline!);check(isPlayer(s,ctx.actor)&&ctx.actor!==current(s).id&&!s.votes[ctx.actor]);
      check(Number.isInteger(a.value)&&a.value!>=0&&a.value!<3);s.votes[ctx.actor]=String(a.value);
      if(a.value===s.choices![current(s).id])s.scores[ctx.actor]!+=10;else s.scores[current(s).id]!+=2;
      if(Object.keys(s.votes).length===s.players.length-1){s.phase='reveal';s.deadline=null;}
    }else if(a.type==='timeout'){host(ctx.actor);check(s.phase==='play'&&ctx.now>=s.deadline!);s.phase='reveal';s.deadline=null;}
    else if(a.type==='next'){host(ctx.actor);check(s.phase==='reveal');next(s);if(points(s)===null)s.phase='write';}
    else throw new Error('Unknown statement action');
    return s;
  },
  viewFor(s,viewer){
    const v=baseView(s);if(s.phase!=='write')v.statements=s.answers?.[current(s).id]??[];
    if(viewer===current(s).id||s.phase==='reveal'||s.phase==='results')v.choice=s.choices?.[current(s).id];
    if(s.phase==='reveal'||s.phase==='results')v.votes={...s.votes};
    else if(s.votes[viewer]!==undefined)v.votes={[viewer]:s.votes[viewer]!};
    // Scores themselves would reveal correctness before voting closes.
    if(s.phase==='play')v.scores={};
    return v;
  },result:points,
};
export const quiz:PartyGame={
  meta:{...metadata('quiz','quiz',2,20,true),modes:['room']},
  createState(c,p,rng){const s=initial(this.meta,c,p,rng);requirePack(s);check(s.deck.every(i=>i.options?.length===4&&Number.isInteger(i.correct)),'Invalid quiz pack');return s;},
  reduce(state,a,ctx){
    const s=clone(state);check(s.phase!=='results');
    if(a.type==='start'){host(ctx.actor);check(s.phase==='ready');s.votes={};timedStart(s,ctx.now);}
    else if(a.type==='answer'){
      check(s.phase==='play'&&ctx.now<s.deadline!);check(isPlayer(s,ctx.actor)&&s.votes[ctx.actor]===undefined);
      check(Number.isInteger(a.value)&&a.value!>=0&&a.value!<4);s.votes[ctx.actor]=String(a.value);
      if(a.value===item(s).correct)s.scores[ctx.actor]!+=100+Math.floor(900*(s.deadline!-ctx.now)/(s.config.seconds*1000));
      if(Object.keys(s.votes).length===s.players.length){s.phase='reveal';s.deadline=null;}
    }else if(a.type==='timeout'){host(ctx.actor);check(s.phase==='play'&&ctx.now>=s.deadline!);s.phase='reveal';s.deadline=null;}
    else if(a.type==='next'){host(ctx.actor);check(s.phase==='reveal');next(s);}
    else throw new Error('Unknown quiz action');
    return s;
  },
  viewFor(s,viewer){
    const v=baseView(s);
    if(s.phase!=='ready'){v.prompt=item(s).text;v.options=item(s).options;v.category=item(s).category;}
    if(s.votes[viewer]!==undefined)v.choice=Number(s.votes[viewer]);
    if(s.phase==='reveal'||s.phase==='results'){v.choice=item(s).correct;v.votes={...s.votes};}
    if(s.phase==='play')v.scores={};
    return v;
  },result:points,
};
function scoreNpat(s:PartyState){
  for(let col=0;col<4;col++){
    const vals=s.players.map(p=>normalize(s.answers?.[p.id]?.[col]??''));
    for(const [i,p] of s.players.entries()){
      const text=vals[i]!;
      if(!text||!text.startsWith(normalize(s.letter??'')))continue;
      const vetoes=Object.values(s.votes).filter(v=>v===`${p.id}:${col}`).length;
      if(vetoes>s.players.length/2)continue;
      s.scores[p.id]!+=vals.filter(v=>v===text).length===1?10:5;
    }
  }
}
export const npat:PartyGame={
  meta:{...metadata('npat','quiz',2,20,true),modes:['room']},
  createState(c,p,rng){const s=initial(this.meta,c,p,rng);s.fuses=Array.from({length:c.rounds},()=>Math.floor(rng()*26));s.answers={};return s;},
  reduce(state,a,ctx){
    const s=clone(state);check(s.phase!=='results');
    if(a.type==='start'){host(ctx.actor);check(s.phase==='ready');const letters=s.config.lang==='hi'?['अ','आ','इ','उ','क','ख','ग','घ','च','ज','झ','ट','ठ','ड','त','थ','द','ध','न','प','फ','ब','भ','म','र','स']:Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');s.letter=letters[s.fuses[s.round-1]!]!;timedStart(s,ctx.now);}
    else if(a.type==='submit'){
      check(s.phase==='play'&&ctx.now<s.deadline!&&isPlayer(s,ctx.actor));const answers:unknown=JSON.parse(a.text??'null');
      check(Array.isArray(answers)&&answers.length===4&&answers.every(x=>typeof x==='string'&&x.length<=60));s.answers={...s.answers,[ctx.actor]:answers};
    }else if(a.type==='timeout'){host(ctx.actor);check(s.phase==='play'&&ctx.now>=s.deadline!);s.phase='review';s.deadline=null;}
    else if(a.type==='veto'){
      check(s.phase==='review'&&isPlayer(s,ctx.actor)&&isPlayer(s,a.targetId!)&&a.targetId!==ctx.actor&&Number.isInteger(a.value)&&a.value!>=0&&a.value!<4);
      // Each reviewer has one vote for each specific answer; keys are never exposed.
      const key=`${ctx.actor}:${a.targetId}:${a.value}`;check(!s.votes[key]);s.votes[key]=`${a.targetId}:${a.value}`;
    }else if(a.type==='score'){host(ctx.actor);check(s.phase==='review');scoreNpat(s);s.phase='reveal';}
    else if(a.type==='next'){host(ctx.actor);check(s.phase==='reveal');next(s);}
    else throw new Error('Unknown category action');
    return s;
  },
  viewFor(s,viewer){
    const v=baseView(s);v.letter=s.letter;
    if(['review','reveal','results'].includes(s.phase))v.answers=Object.fromEntries(Object.entries(s.answers??{}).map(([k,a])=>[k,[...a]]));
    else if(s.answers?.[viewer])v.answers={[viewer]:[...s.answers[viewer]!]};
    if(s.phase==='review')v.tally=tally(s);return v;
  },result:points,
};
export const draw:PartyGame={
  meta:{...metadata('draw','quiz',3,20,true),modes:['room']},
  createState(c,p,rng){const s=initial(this.meta,c,p,rng);requirePack(s);s.correctIds=[];return s;},
  reduce(state,a,ctx){
    const s=clone(state);check(s.phase!=='results');
    if(a.type==='start'){host(ctx.actor);check(s.phase==='ready');timedStart(s,ctx.now);}
    else if(a.type==='guess'){
      check(s.phase==='play'&&ctx.now<s.deadline!&&isPlayer(s,ctx.actor)&&ctx.actor!==current(s).id&&!s.correctIds!.includes(ctx.actor));
      check(typeof a.text==='string'&&a.text.length<=80);
      if(normalize(a.text)===normalize(item(s).text)){
        s.correctIds!.push(ctx.actor);s.scores[ctx.actor]!+=10;s.scores[current(s).id]!+=5;
        if(s.correctIds!.length===s.players.length-1){s.phase='reveal';s.deadline=null;}
      }
    }else if(a.type==='timeout'){host(ctx.actor);check(s.phase==='play'&&ctx.now>=s.deadline!);s.phase='reveal';s.deadline=null;}
    else if(a.type==='next'){host(ctx.actor);check(s.phase==='reveal');next(s);}
    else throw new Error('Unknown drawing action');
    return s;
  },
  viewFor(s,viewer){
    const v=baseView(s);v.correctIds=[...(s.correctIds??[])];
    if(s.phase==='play'&&viewer===current(s).id)v.secret={text:item(s).text};
    if(s.phase==='reveal'||s.phase==='results')v.prompt=item(s).text;
    return v;
  },result:points,
};
