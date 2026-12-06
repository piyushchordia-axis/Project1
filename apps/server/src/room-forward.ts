/** Only these external room operations may reach the room object. */
const PUBLIC_ROOM_METHODS:Record<string,string>={
  '/join':'POST','/message':'POST','/premium':'POST',
  '/socket':'GET','/tv-socket':'GET','/snapshot':'GET','/table-snapshot':'GET','/tv-snapshot':'GET',
  '/roster':'GET',
};
export function publicRoomRequest(request:Request):Request|null{
  const source=new URL(request.url);
  const suffix=source.pathname.match(/^\/api\/rooms-api\/rooms\/[A-Za-z]{4}(\/.*)$/)?.[1];
  if(!suffix||PUBLIC_ROOM_METHODS[suffix]!==request.method)return null;
  const target=new URL(`https://room${suffix}`);target.search=source.search;
  const forwarded=new Request(target,request);
  for(const name of ['X-Owner-Uid','X-Premium','X-Anonymous','X-Admission-Key'])forwarded.headers.delete(name);
  return forwarded;
}
