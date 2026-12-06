import { getGame,imposter,seededRng,maskFamilyText,normalizeOutcome,type RoundOutcome,type StatEvent,type PartyState,type PartyAction,type Player,type ImposterState,type ImposterAction,type ImposterConfig,type GameItem } from '@party-night/engine';
import { getGamePack,selectPack,type ContentLang as Lang,type Level } from '@party-night/content';
import{prepareTournament,recordTournament,type RoomTournament,type TournamentInput,type RawMatch}from'./room-tournament';
export const IDLE_MS=12*60*60*1000;
export const HOST_RECONNECT_GRACE_MS=10_000;
export interface Seat extends Player {tokenHash:string;joinedAt:number;connected:boolean;personId?:string;ownerUid?:string;profileSyncPending?:boolean}
export type PublicPerson=Player&{personId?:string};
const publicPerson=({id,name,emoji,color,personId}:PublicPerson):PublicPerson=>({id,name,emoji,color,...(personId?{personId}:{})});
export type Round={kind:'imposter';state:ImposterState}|{kind:'party';state:PartyState};
export interface RoomData {
  revision?:number;
  roster?:Player[];locked?:boolean;maxPlayers?:number;nightId?:string;nightEnded?:boolean;kidsMode?:boolean;tournament?:RoomTournament;matchHistory?:RawMatch[];
  code:string;createdAt:number;updatedAt:number;hostId:string;seats:Seat[];round:Round|null;
  ledger:{roundId:string;gameId:string;scores:Record<string,number>;stats?:StatEvent[];players?:PublicPerson[];outcome?:RoundOutcome;nightId?:string;at?:number;rawMatches?:RawMatch[]}[];buzzer:string|null;premium:boolean;premiumOwnerUid?:string;hostDisconnectedAt?:number;level?:Level;roundSequence?:number;
}
export interface RoomSnapshot {
  revision:number;
  code:string;you:string;hostId:string;players:Player[];connected:string[];premium:boolean;
  game:unknown;ledger:RoomData['ledger'];buzzer:string|null;lateJoin:boolean;
  nightId:string|null;nightEnded:boolean;locked:boolean;kidsMode:boolean;profileSyncPending?:boolean;tournament?:RoomTournament;
}
export class RoomCore {
  constructor(public data:RoomData){
    data.seats.forEach(s=>s.personId??=s.id);
    data.roster??=data.seats.map(s=>({...publicPerson(s),id:s.personId!}));
    if(data.ledger.length){
      const legacyId=`legacy-${data.code}-${data.createdAt}`;
      data.nightId??=legacyId;
      for(const r of data.ledger){r.nightId??=legacyId;r.at??=data.createdAt;}
    }
    for(const r of data.ledger)r.outcome??=normalizeOutcome({game:r.gameId,entries:Object.entries(r.scores).map(([id,points])=>({id,points})),stats:r.stats});
    // Legacy IDs included the shuffle seed. Remove it from any unfinished persisted round.
    const round=data.round;
    if(round&&round.state.phase!=='results'&&/^[A-Z]{4}-\d+-\d+$/.test(round.state.config.roundId)){
      round.state.config.roundId=round.state.config.roundId.replace(/-\d+$/,'-legacy');
    }
  }
  static create(code:string,seat:Seat,now:number) {
    return new RoomCore({code,createdAt:now,updatedAt:now,hostId:seat.id,seats:[seat],round:null,ledger:[],buzzer:null,premium:false});
  }
  assertActive(now:number){if(now-this.data.updatedAt>=IDLE_MS)throw new Error('This room has expired');}
  touch(now:number){this.assertActive(now);this.data.updatedAt=now;}
  join(seat:Seat,now:number){
    this.assertActive(now);
    if(this.data.locked)throw new Error('Room joins are locked');
    if(this.data.seats.length>=(this.data.maxPlayers??20))throw new Error('Room is full');
    seat.personId??=seat.id;
    if(this.data.seats.some(p=>(p.personId??p.id)===seat.personId))throw new Error('That roster slot is already claimed');
    const name=seat.name.normalize('NFKC').trim().toLocaleLowerCase();
    if(!name||seat.name.length>30)throw new Error('Choose a name of 1–30 characters');
    if(this.data.seats.some(p=>p.name.normalize('NFKC').trim().toLocaleLowerCase()===name))throw new Error('That name is already in use');
    this.touch(now);
    this.data.seats.push(seat);
    this.data.roster??=[];
    if(!this.data.roster.some(p=>p.id===seat.personId))this.data.roster.push({...publicPerson(seat),id:seat.personId!});
  }
  seat(hash:string){const seat=this.data.seats.find(p=>p.tokenHash===hash);if(!seat)throw new Error('Seat token is not valid');return seat;}
  snapshot(seat:Seat,table=false):RoomSnapshot{
    const round=this.data.round,viewer=table?'table':seat.id;
    let game:unknown=null;
    if(round)game=round.kind==='imposter'?imposter.viewFor(round.state,viewer):getGame(round.state.gameId).viewFor(round.state,viewer);
    return {revision:this.data.revision??0,code:this.data.code,you:seat.id,hostId:this.data.hostId,players:this.data.seats.map(publicPerson),
      connected:this.data.seats.filter(s=>s.connected).map(s=>s.id),premium:this.data.premium,game,
      ledger:structuredClone(this.data.ledger),buzzer:this.data.buzzer,
      lateJoin:!!round&&!round.state.players.some(p=>p.id===seat.id),nightId:this.data.nightId??null,nightEnded:this.data.nightEnded??false,locked:this.data.locked??false,kidsMode:this.data.kidsMode??false,...(this.data.tournament?{tournament:structuredClone(this.data.tournament)}:{}),...(!table?{profileSyncPending:seat.profileSyncPending??false}:{})};
  }
  publicSnapshot():RoomSnapshot{
    return {...this.snapshot(this.data.seats[0]!,true),you:'',lateJoin:false};
  }
  start(seat:Seat,input:{gameId:string;lang?:Lang;level?:Level;seconds?:number;rounds?:number;detective?:boolean;imposters?:number;teams?:Record<string,string>;mafia?:number;doctor?:boolean;jester?:boolean;buyIn?:number;boot?:number;category?:string;starIds?:string[];steps?:number;activeIds?:string[];knockout?:TournamentInput;exclusions?:Record<string,string[]>;wishHints?:Record<string,string>;blindLevels?:{small:number;big:number;seconds:number}[]},now:number,seed:number,contentOverride?:GameItem[]) {
    this.touch(now);if(seat.id!==this.data.hostId)throw new Error('Only host can start games');
    if(this.data.round&&this.score()===null&&!(this.data.round.kind==='party'&&this.data.round.state.expansion?.lost))throw new Error('Finish or end the current game first');
    let players=this.data.seats.map(publicPerson);
    if(input.gameId==='handcricket'&&input.activeIds){if(input.activeIds.length<2||new Set(input.activeIds).size!==input.activeIds.length||input.activeIds.some(id=>!players.some(p=>p.id===id)))throw Error('Choose valid match participants');players=players.filter(p=>input.activeIds!.includes(p.id));}
    const sequence=(this.data.roundSequence??0)+1;
    const roundId=`${this.data.code}-${this.data.createdAt}-${now}-${sequence}`,rng=seededRng(seed),lang=input.lang??'en',level=input.level??'family';
    if(input.knockout&&input.gameId!=='handcricket')throw Error('Knockout is for cricket');
    const tournament=input.knockout?prepareTournament(this.data.tournament,input.knockout,this.data.seats.map(publicPerson),input.activeIds,roundId):undefined;
    if(level==='spicy')throw new Error('No spicy content has been supplied');
    if(this.data.kidsMode&&level!=='family')throw new Error('Kids mode uses family content only');
    if(input.gameId==='imposter'){
      const pack=selectPack(lang,level);if(!pack?.items.length)throw new Error('Content is unavailable');
      const pool=contentOverride?.length?contentOverride.map(i=>({word:i.text,hint:i.answer??'',category:i.category??''})):pack.items;
      const item=pool[Math.floor(rng()*pool.length)]!;
      const config:ImposterConfig={roundId,word:item.word,hint:item.hint,category:item.category,imposters:input.imposters??1,showHint:true,discussionSeconds:input.seconds??120};
      this.data.round={kind:'imposter',state:imposter.createState(config,players,rng)};
    }else{
      const g=getGame(input.gameId);if(!g.meta.modes.includes('room'))throw new Error('This game is pass-and-play only');
      let items=contentOverride??getGamePack(input.gameId,lang,level).items;
      if(input.gameId==='quiz'&&input.category?.trim()){
        const aliases:Record<string,string[]>={bollywood:['bollywood','फ़िल्म','film'],cricket:['cricket','क्रिकेट'],gk:['gk','सामान्य ज्ञान','general knowledge'],food:['food','खाना'],india:['india','भारत']};
        const category=input.category.trim().toLowerCase();
        const match=Object.values(aliases).find(a=>a.includes(category))??[category];
        items=items.filter(i=>match.includes(i.category?.toLowerCase()??''));
        if(!items.length)throw new Error('No questions match this category');
      }
      if(input.gameId==='kitna'){
        const category=input.category??'birthday';
        if(!['birthday','couple','bride-groom','best-friends','family'].includes(category))throw new Error('Choose an occasion pack');
        const couple=['couple','bride-groom'].includes(category);
        if(input.starIds?.length!==(couple?2:1))throw new Error(couple?'Choose two partners':'Choose one star');
        items=items.filter(i=>i.category===category);
        if(!items.length)throw new Error('No questions match this occasion');
      }
      this.data.round={kind:'party',state:g.createState({roundId,items,seconds:input.seconds??60,rounds:input.rounds??1,teams:input.teams,detective:input.detective,lang,mafia:input.mafia,doctor:input.doctor,jester:input.jester,buyIn:input.buyIn,boot:input.boot,blindLevels:input.blindLevels,starIds:input.starIds,steps:input.steps,exclusions:input.exclusions,wishHints:input.wishHints},players,rng)};
    }
    if(!this.data.nightId||this.data.nightEnded){this.data.nightId=`night-${this.data.code}-${this.data.createdAt}-${sequence}`;this.data.nightEnded=false;}
    this.data.roundSequence=sequence;this.data.level=level;this.data.buzzer=null;
    if(tournament)this.data.tournament=tournament;
  }
  score(){const r=this.data.round;return !r?null:r.kind==='imposter'?imposter.result(r.state):getGame(r.state.gameId).result(r.state);}
  persistedData():RoomData{
    const data=JSON.parse(JSON.stringify(this.data)) as RoomData;
    if(data.round?.kind==='party'&&data.round.state.gameId==='ulta'){
      data.round.state.expansion={kind:'ulta',lost:true};data.round.state.phase='lost';
      data.round.state.deck=[];data.round.state.config.items=[];data.round.state.deadline=null;
    }
    return data;
  }
  record(){
    const r=this.data.round,scores=this.score();if(!r||!scores)return;
    const roundId=r.state.config.roundId;
    const stats=r.kind==='imposter'?imposter.events(r.state):getGame(r.state.gameId).events?.(r.state)??[];
    const gameId=r.kind==='imposter'?'imposter':r.state.gameId;
    if(this.data.tournament?.currentRoundId===roundId){
      const raw={roundId,scores:{...scores},winner:r.state.winner};
      if(!this.data.matchHistory?.some(m=>m.roundId===roundId))(this.data.matchHistory??=[]).push(raw);
      const result=recordTournament(this.data.tournament,raw);this.data.tournament=result.tournament;
      if(result.outcome&&!this.data.ledger.some(r=>r.roundId===result.tournament.id))this.data.ledger.push({
        roundId:result.tournament.id,gameId,scores:result.scores!,stats:[],outcome:result.outcome,nightId:this.data.nightId,at:this.data.updatedAt,players:result.tournament.players.map(publicPerson),rawMatches:result.tournament.rawMatches,
      });
      return;
    }
    const outcome=normalizeOutcome({game:gameId,winner:r.state.winner??undefined,entries:r.state.players.map(p=>({id:p.id,points:scores[p.id]??0})),stats,live:true,teams:r.kind==='party'?r.state.config.teams:undefined});
    if(!this.data.ledger.some(x=>x.roundId===roundId))this.data.ledger.push({roundId,gameId,scores,stats,outcome,nightId:this.data.nightId,at:this.data.updatedAt,players:r.state.players.map(publicPerson)});
  }
  action(seat:Seat,action:PartyAction|ImposterAction,now:number){
    this.touch(now);const r=this.data.round;if(!r)throw new Error('Start a game first');
    const isHost=seat.id===this.data.hostId,kind=(action as PartyAction).type;
    const controls=['start','next','nextClue','startVote','timeout','score','call','finish','settle','removeAnswer'];
    if(!r.state.players.some(p=>p.id===seat.id)&&!(isHost&&controls.includes(kind)))throw new Error('You can join the next game');
    if(kind==='withdraw')throw new Error('Use the remove-player control');
    if(controls.includes(kind)&&!isHost)throw new Error('Only host can control rounds');
    // A room host is not allowed to impersonate another player.
    if('playerId' in action&&action.playerId!==undefined&&action.playerId!==seat.id)throw new Error('You may only act for yourself');
    const ctx={actor:controls.includes(kind)?'host':seat.id,now};
    if((this.data.level??'family')==='family'){
      if('text'in action&&typeof action.text==='string')action={...action,text:maskFamilyText(action.text)};
      if('word'in action&&typeof action.word==='string')action={...action,word:maskFamilyText(action.word)};
    }
    this.data.round=r.kind==='imposter'?{kind:'imposter',state:imposter.reduce(r.state,action as ImposterAction,ctx)}:{kind:'party',state:getGame(r.state.gameId).reduce(r.state,action as PartyAction,ctx)};
    this.record();
  }
  removePlayer(seat:Seat,targetId:string,now:number){
    this.touch(now);if(seat.id!==this.data.hostId)throw new Error('Only the host can remove players');
    if(targetId===this.data.hostId)throw new Error('Hand over hosting before leaving');
    if(!this.data.seats.some(p=>p.id===targetId))throw new Error('Unknown player');
    const r=this.data.round;
    if(r&&r.state.players.some(p=>p.id===targetId)&&this.score()===null){
      if(r.kind==='party'&&r.state.writing)this.data.round={kind:'party',state:getGame(r.state.gameId).reduce(r.state,{type:'withdraw',targetId},{actor:'host',now})};
      else this.data.round=null;
      this.record();
    }
    this.data.seats=this.data.seats.filter(p=>p.id!==targetId);
    if(this.data.buzzer===targetId)this.data.buzzer=null;
  }
  deadline(){return this.data.round?.state.deadline??null;}
  reconnectDeadline(){return this.data.hostDisconnectedAt===undefined?null:this.data.hostDisconnectedAt+HOST_RECONNECT_GRACE_MS;}
  setConnected(seatId:string,connected:boolean,now:number){
    const seat=this.data.seats.find(p=>p.id===seatId);if(!seat)return;
    seat.connected=connected;
    if(seatId===this.data.hostId){
      if(connected)delete this.data.hostDisconnectedAt;
      else this.data.hostDisconnectedAt??=now;
    }
    this.tick(now);
  }
  tick(now:number){
    const reconnect=this.reconnectDeadline();
    if(reconnect!==null&&now>=reconnect){
      const next=this.data.seats.find(p=>p.connected&&p.id!==this.data.hostId);
      if(next){const old=this.data.seats.find(p=>p.id===this.data.hostId)!;this.handover(old,next.id,now);}
    }
    const r=this.data.round;if(!r||r.state.deadline===null||r.state.deadline>now)return;
    if(r.kind==='party'){
      try{this.data.round={kind:'party',state:getGame(r.state.gameId).reduce(r.state,{type:'timeout'},{actor:'host',now})};this.record();}catch{/* Timers with manual transitions remain visible at zero. */}
    }else if(r.state.phase==='discussion'){
      this.data.round={kind:'imposter',state:imposter.reduce(r.state,{type:'startVote'},{actor:'host',now})};
    }
  }
  handover(seat:Seat,targetId:string,now:number){
    this.touch(now);if(seat.id!==this.data.hostId)throw new Error('Only host can hand over');
    if(!this.data.seats.some(p=>p.id===targetId))throw new Error('Unknown player');this.data.hostId=targetId;
    this.data.premium=false;delete this.data.premiumOwnerUid;delete this.data.hostDisconnectedAt;
  }
  buzz(seat:Seat,now:number){this.touch(now);if(this.data.buzzer===null)this.data.buzzer=seat.id;}
  resetBuzzer(seat:Seat,now:number){this.touch(now);if(seat.id!==this.data.hostId)throw new Error('Only host can reset');this.data.buzzer=null;}
}
