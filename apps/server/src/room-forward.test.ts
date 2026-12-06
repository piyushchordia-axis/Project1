import {describe,it,expect} from 'vitest';
import {publicRoomRequest} from './room-forward';
describe('public room dispatch boundary',()=>{
  it('refuses internal paths, encoded paths, creation and wrong methods',()=>{
    for(const path of ['/_features/erase','/_features/action/generatePack','/_features/admin-review','/_phone/send','/_admission/reserve','/_unlink-profile','/create','/%5ffeatures/erase','//_features/erase','/message/../_features/erase']){
      expect(publicRoomRequest(new Request(`https://public/api/rooms-api/rooms/ABCD${path}`,{method:'POST'}))).toBeNull();
    }
    expect(publicRoomRequest(new Request('https://public/api/rooms-api/rooms/ABCD/snapshot',{method:'POST'}))).toBeNull();
  });
  it('forwards seat authorization and payload but strips internal identity claims',async()=>{
    const forwarded=publicRoomRequest(new Request('https://public/api/rooms-api/rooms/abcd/message',{method:'POST',headers:{Authorization:'Bearer fixture-seat','Content-Type':'application/json','X-Owner-Uid':'victim','X-Premium':'true','X-Anonymous':'false'},body:'{"type":"buzz"}'}))!;
    expect(forwarded.url).toBe('https://room/message');expect(forwarded.headers.get('Authorization')).toBe('Bearer fixture-seat');
    for(const name of ['X-Owner-Uid','X-Premium','X-Anonymous'])expect(forwarded.headers.has(name)).toBe(false);
    expect(await forwarded.json()).toEqual({type:'buzz'});
  });
  it('retains legitimate public, seat and socket operations',()=>{
    for(const path of ['/socket','/tv-socket','/snapshot','/table-snapshot','/tv-snapshot'])expect(publicRoomRequest(new Request(`https://public/api/rooms-api/rooms/ABCD${path}?token=fixture`))?.url).toBe(`https://room${path}?token=fixture`);
    for(const path of ['/join','/premium'])expect(publicRoomRequest(new Request(`https://public/api/rooms-api/rooms/ABCD${path}`,{method:'POST'}))).not.toBeNull();
  });
});
