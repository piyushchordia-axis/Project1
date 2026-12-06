import{type NightBook}from'@party-night/engine';
export interface LinkedRoomSession{
  code:string;active:boolean;kidsMode:boolean;nightId?:string|null;nightEnded?:boolean;
  /** Private anonymous seat capability. Never include it in the party bridge. */
  token?:string;seatId?:string;
}
export interface RoomNightApi{
  snapshot(code:string,token:string):Promise<{nightId?:string|null;nightEnded?:boolean;you:string;hostId:string}>;
  end(code:string,token:string):Promise<unknown>;
}
/** Close the authoritative room first. An offline/unauthorized failure must not
 * misleadingly archive only the local copy of an otherwise live room night. */
export async function requestLinkedNightEnd(book:NightBook,room:LinkedRoomSession|null,api:RoomNightApi):Promise<boolean>{
  const id=book.activeNightId;
  if(!id||!room||room.nightId===null||room.nightEnded||(room.nightId&&room.nightId!==id))return false;
  if(!room.token)throw Error('Open the room and end the night there first.');
  const snapshot=await api.snapshot(room.code,room.token);
  if(snapshot.nightId!==id||snapshot.nightEnded)return snapshot.nightId===id;
  if(snapshot.you!==snapshot.hostId)throw Error('Only the room host can end this night.');
  await api.end(room.code,room.token);
  return true;
}
/** Close exactly the captured night, without dropping changes received while
 * its server request was in flight or accidentally closing a newer night. */
export function endRecordedNight(book:NightBook,id:string|null,now:number):NightBook{
  return{...book,activeNightId:book.activeNightId===id?null:book.activeNightId,
    nights:book.nights.map(n=>n.id===id&&n.endedAt===undefined?{...n,endedAt:now,endReason:'explicit'}:n)};
}
