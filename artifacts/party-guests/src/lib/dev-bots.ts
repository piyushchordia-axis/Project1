import { joinPartyRoom, type PartyMessage, type PartyRoomSnapshot, type SeatCredentials } from '@workspace/api-client-react';
import type { PartyAction, PartyView } from '@party-night/engine';
import {deviceId} from './party-bridge';

/** Only accepts the same seat-specific projection a real guest receives. No state/seed/engine access. */
export function randomBotAction(v:Partial<PartyView>&{gameId?:string},me:string,rng:()=>number):PartyAction|null{
  const pick=<T,>(xs:T[])=>xs[Math.min(xs.length-1,Math.floor(rng()*xs.length))];
  const id=v.gameId,phase=v.phase;
  if(id==='handcricket'&&phase==='pick'&&[v.expansion?.batter,v.expansion?.bowler].includes(me)&&v.expansion?.ownPick===undefined)return{type:'pick',playerId:me,value:pick([1,2,3,4,5,6])};
  if(id==='nakli'){
    if(phase==='briefing'&&!v.revealed?.includes(me))return{type:'ack',playerId:me};
    if(phase==='draw'&&v.currentPlayerId===me)return{type:'stroke',playerId:me,text:JSON.stringify([[[rng(),rng()],[rng(),rng()]]])};
    if(phase==='guess'&&v.nomineeId===me)return{type:'guess',playerId:me,text:pick(['cat','mango','house'])};
    if(phase==='vote'&&!v.votes?.[me]){const others=v.players?.filter(p=>p.id!==me).map(p=>p.id)??[];if(others.length)return{type:'vote',playerId:me,targetId:pick(others)};}
  }
  if(id==='quiz'&&phase==='play'&&v.choice===undefined&&v.options?.length)return{type:'answer',playerId:me,value:Math.floor(rng()*v.options.length)};
  if((id==='wyr'||id==='nhie')&&phase==='play'&&v.choice===undefined)return{type:'vote',playerId:me,value:pick([0,1])};
  if(id==='mlt'&&phase==='play'&&v.choice===undefined&&v.players?.length)return{type:'vote',playerId:me,targetId:pick(v.players).id};
  return null;
}
export class ConnectedBot{
  seat:SeatCredentials|null=null;private socket:WebSocket|null=null;private timer:ReturnType<typeof setTimeout>|undefined;private stopped=false;
  constructor(private onView:(snapshot:PartyRoomSnapshot)=>void,private onStatus:(status:string)=>void){}
  async connect(code:string,index:number){
    if(!import.meta.env.DEV)throw Error('Development helpers are disabled');
    this.stopped=false;
    this.seat=await joinPartyRoom(code,{name:`Bot ${index} ${crypto.randomUUID().slice(0,4)}`,emoji:'🤖',deviceId:deviceId()});
    if(this.stopped)return;
    this.onStatus('Connecting');
    const url=new URL(`/api/rooms-api/rooms/${code}/socket`,location.origin);url.protocol=location.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',this.seat.token);
    const socket=new WebSocket(url);this.socket=socket;
    socket.onopen=()=>this.onStatus('Connected — own private view');
    socket.onmessage=event=>{
      const msg=JSON.parse(String(event.data)) as {type:string;projection?:string;data?:PartyRoomSnapshot;error?:string};
      if(msg.type==='removed'){this.disconnect();this.onStatus('Removed');return;}
      if(msg.type==='error'){this.onStatus(msg.error??'Action rejected');return;}
      if(msg.type!=='snapshot'||msg.projection!=='private'||!msg.data)return;
      const snap=msg.data;this.onView(snap);clearTimeout(this.timer);
      if(!snap.game)return;
      const action=randomBotAction(snap.game as unknown as PartyView,snap.you,Math.random);
      if(action)this.timer=setTimeout(()=>{if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'action',action:{...action}} satisfies PartyMessage));},600+Math.random()*1000);
    };
    socket.onclose=()=>this.onStatus('Disconnected');
    socket.onerror=()=>this.onStatus('Connection error');
  }
  disconnect(){this.stopped=true;clearTimeout(this.timer);this.socket?.close();this.socket=null;}
}
