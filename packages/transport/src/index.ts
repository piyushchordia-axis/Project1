import type {PartyAction,PartyConfig,PartyGame,PartyState,PartyView,Player,RNG} from '@party-night/engine';
export interface TransportHandlers{message(frame:unknown):void;open?():void;close?():void;error?(message:string):void}
export interface RoomTransport{connect(handlers:TransportHandlers):void;send(message:unknown):boolean;disconnect():void}
/** HTTP can finish after a newer socket frame. Never replace that frame with old data. */
export function newestSnapshot<T extends {revision?:number}>(old:T|undefined,next:T):T{return old&&(old.revision??0)>(next.revision??0)?old:next;}
/** Real Cloudflare socket; callers retain their established HTTP fallback/reconnect policy. */
export class CloudflareRoomTransport implements RoomTransport{
  private socket:WebSocket|null=null;
  constructor(private url:()=>string){}
  openSocket(){const url=this.url();if(!/^wss?:\/\//.test(url))throw Error('Use a valid room socket URL');this.socket=new WebSocket(url);return this.socket;}
  connect(h:TransportHandlers){const ws=this.openSocket();ws.onopen=()=>h.open?.();ws.onclose=()=>h.close?.();ws.onerror=()=>h.error?.('Room connection interrupted');ws.onmessage=e=>{try{h.message(JSON.parse(String(e.data)));}catch{h.error?.('Invalid room frame');}};}
  send(message:unknown){if(this.socket?.readyState!==1)return false;this.socket.send(JSON.stringify(message));return true;}
  disconnect(){this.socket?.close();this.socket=null;}
}
const controls=new Set(['start','next','timeout','finish','startVote','nextClue','score','count','call','settle','removeAnswer']);
/** Host-phone engine authority. No LAN server, discovery or native module is installed. */
export class RoomHost{
  state:PartyState;
  private listeners=new Set<()=>void>();
  constructor(readonly game:PartyGame,config:PartyConfig,players:Player[],rng:RNG,private hostId:string,private credentials:Readonly<Record<string,string>>,private now:()=>number){
    if(new Set(Object.values(credentials)).size!==Object.values(credentials).length||Object.values(credentials).some(t=>t.length<16)||players.some(p=>!credentials[p.id])||!players.some(p=>p.id===hostId))throw Error('Use unique private seat credentials');
    this.state=game.createState(config,players,rng);
  }
  private actor(token:string){const id=Object.keys(this.credentials).find(id=>this.credentials[id]===token);if(!id)throw Error('Invalid seat credential');return id;}
  view(token:string,table=false):PartyView{return JSON.parse(JSON.stringify(this.game.viewFor(this.state,table?'table':this.actor(token))));}
  act(token:string,action:PartyAction){
    const id=this.actor(token);if(action.playerId&&action.playerId!==id&&!(id===this.hostId&&controls.has(action.type)))throw Error('Act only for yourself');
    if(controls.has(action.type)&&id!==this.hostId)throw Error('Only host controls rounds');
    this.state=this.game.reduce(this.state,action,{actor:controls.has(action.type)?'host':id,now:this.now()});
    for(const fn of this.listeners)fn();
  }
  subscribe(fn:()=>void){this.listeners.add(fn);return()=>{this.listeners.delete(fn);};}
}
export class InMemoryRoomTransport implements RoomTransport{
  private handlers:TransportHandlers|null=null;private unsubscribe:(()=>void)|null=null;private table=false;
  constructor(private host:RoomHost,private token:string){}
  connect(h:TransportHandlers){this.disconnect();this.handlers=h;this.unsubscribe=this.host.subscribe(()=>this.emit());h.open?.();this.emit();}
  private emit(){try{this.handlers?.message({type:'snapshot',projection:this.table?'table':'private',data:this.host.view(this.token,this.table)});}catch(e){this.handlers?.error?.(e instanceof Error?e.message:'Room failed');}}
  send(message:unknown){if(!this.handlers)return false;try{const m=message as {type?:string;table?:boolean;action?:PartyAction};if(m.type==='projection'){this.table=m.table===true;this.emit();}else{if(m.type!=='action'||!m.action)throw Error('Unknown transport action');this.host.act(this.token,m.action);}return true;}catch(e){this.handlers.error?.(e instanceof Error?e.message:'Action rejected');return false;}}
  disconnect(){this.unsubscribe?.();this.unsubscribe=null;this.handlers=null;}
}
