import {describe,it,expect} from 'vitest';
import {RoomCore,IDLE_MS,HOST_RECONNECT_GRACE_MS,type Seat} from './room-core';
const seat=(n:number):Seat=>({id:`p${n}`,name:`Guest ${n}`,emoji:'●',color:'#333333',tokenHash:`hash${n}`,joinedAt:n,connected:true});
function room(){const r=RoomCore.create('PART',seat(0),100);for(let i=1;i<4;i++)r.join(seat(i),100);return r;}
describe('room lifecycle',()=>{
  it('does not extend inactivity for rejected roster claims or leak profile mappings',()=>{
    const r=room();r.data.seats[0]!.ownerUid='private-fixture-identity';
    expect(()=>r.join({...seat(8),personId:r.data.seats[0]!.personId},200)).toThrow();
    expect(r.data.updatedAt).toBe(100);
    expect(JSON.stringify(r.publicSnapshot())).not.toContain('private-fixture-identity');
  });
  it('runs the whole projected cricket knockout, keeps raw matches, and awards the final once',()=>{
    const r=room(),host=r.data.seats[0]!,ids=r.data.seats.map(p=>p.id);
    const input:import('./room-tournament').TournamentInput={id:'fixture-ko',ids,bracket:{round:1,matches:[{a:ids[0]!,b:ids[1]!},{a:ids[2]!,b:ids[3]!}],next:[]}};
    let now=101;
    for(let match=0;match<3;match++){
      const bracket=r.data.tournament?.bracket??input.bracket,pair=bracket.matches.find(m=>!m.winner)!;
      r.start(host,{gameId:'handcricket',seconds:5,knockout:input,activeIds:[pair.a,pair.b!]},now++,123);
      r.action(host,{type:'start'},now++);
      const ball=(a:number,b:number)=>{
        const view=r.snapshot(host).game as {expansion:{batter:string;bowler:string}};
        r.action(r.data.seats.find(p=>p.id===view.expansion.batter)!,{type:'pick',value:a},now++);
        r.action(r.data.seats.find(p=>p.id===view.expansion.bowler)!,{type:'pick',value:b},now++);
      };
      ball(1,1);r.action(host,{type:'next'},now++);ball(2,1);
      expect((r.snapshot(host).game as {phase:string}).phase).toBe('results');
      expect(r.data.ledger).toHaveLength(match<2?0:1);
    }
    expect(r.data.ledger[0]!.outcome!.placements.map(p=>p.points).sort((a,b)=>b-a)).toEqual([10,6,4,4]);
    expect(r.data.ledger[0]!.rawMatches).toHaveLength(3);
    r.record();expect(r.data.ledger).toHaveLength(1);
    const reloaded=new RoomCore(r.persistedData());expect(reloaded.data.ledger).toEqual(r.data.ledger);
  });
  it('never persists Ulta drawings and restores only a lost-chain marker',()=>{
    const r=room();r.start(r.data.seats[0]!,{gameId:'ulta',steps:2},101,123);r.action(r.data.seats[0]!,{type:'start'},102);
    r.action(r.data.seats[0]!,{type:'submit',text:'[[[0.123456,0.2],[0.8,0.987654]]]'},103);
    const persisted=r.persistedData(),serialized=JSON.stringify(persisted);
    expect(serialized).not.toContain('0.123456');expect(serialized).not.toContain('0.987654');
    expect(serialized).not.toContain('"chains"');expect(r.data.round?.state.phase).toBe('draw');
    const resumed=new RoomCore(persisted);expect((resumed.publicSnapshot().game as {expansion:{lost:boolean}}).expansion.lost).toBe(true);
    resumed.start(resumed.data.seats[0]!,{gameId:'ulta'},104,124);expect(resumed.data.round?.state.phase).toBe('ready');
  });
  it('preserves the host and sponsorship through a brief reconnect',()=>{
    const r=room();r.data.premium=true;r.data.premiumOwnerUid='test-account';
    r.setConnected('p0',false,101);r.tick(101+HOST_RECONNECT_GRACE_MS-1);
    expect(r.data.hostId).toBe('p0');expect(r.data.premium).toBe(true);
    r.setConnected('p0',true,102);r.tick(102+HOST_RECONNECT_GRACE_MS);
    expect(r.data.hostId).toBe('p0');expect(r.data.premiumOwnerUid).toBe('test-account');expect(r.reconnectDeadline()).toBeNull();
  });
  it('persists grace across hibernation and hands over only after a real departure',()=>{
    const r=room();r.data.premium=true;r.setConnected('p0',false,101);
    const resumed=new RoomCore(JSON.parse(JSON.stringify(r.data)));
    resumed.tick(101+HOST_RECONNECT_GRACE_MS);
    expect(resumed.data.hostId).toBe('p1');expect(resumed.data.premium).toBe(false);expect(resumed.reconnectDeadline()).toBeNull();
  });
  it('does not postpone grace on repeated socket error/close callbacks',()=>{
    const r=room();r.setConnected('p0',false,101);r.setConnected('p0',false,201);
    expect(r.reconnectDeadline()).toBe(101+HOST_RECONNECT_GRACE_MS);
    r.handover(seat(0),'p2',202);expect(r.reconnectDeadline()).toBeNull();
  });
  it('lets only the actual room host advance Imposter clues',()=>{
    const r=room();r.start(seat(0),{gameId:'imposter'},101,42);
    for(const who of r.data.seats)r.action(who,{type:'acknowledge',playerId:who.id},102);
    expect(()=>r.action(seat(1),{type:'nextClue'},103)).toThrow();
    for(const _ of r.data.seats)r.action(seat(0),{type:'nextClue'},103);
    expect(r.data.round?.state.phase).toBe('discussion');
  });
  it('enforces capacity, duplicate names and token restore',()=>{
    const r=room();expect(r.seat('hash1').id).toBe('p1');expect(()=>r.seat('fake')).toThrow();
    expect(()=>r.join({...seat(9),name:'  GUEST 1 '},101)).toThrow();
    for(let i=4;i<20;i++)r.join(seat(i),101);expect(()=>r.join(seat(20),102)).toThrow();
  });
  it('expires after twelve idle hours',()=>{
    const r=room();expect(()=>r.assertActive(100+IDLE_MS-1)).not.toThrow();expect(()=>r.assertActive(100+IDLE_MS)).toThrow();
  });
  it('only accepts the first buzzer and host handover',()=>{
    const r=room();r.buzz(seat(1),101);r.buzz(seat(2),102);expect(r.data.buzzer).toBe('p1');
    expect(()=>r.resetBuzzer(seat(1),103)).toThrow();r.resetBuzzer(seat(0),103);expect(r.data.buzzer).toBeNull();
    expect(()=>r.handover(seat(1),'p2',104)).toThrow();r.handover(seat(0),'p2',104);expect(r.data.hostId).toBe('p2');
  });
  it('rejects impersonation even by the host, excludes late joiners until next round',()=>{
    const r=room();r.start(seat(0),{gameId:'rmcs'},101,4);
    expect(()=>r.action(seat(0),{type:'acknowledge',playerId:'p1'},102)).toThrow();
    expect(r.snapshot(seat(0),true).game).not.toHaveProperty('secret');
    r.join(seat(5),102);expect(r.snapshot(seat(5)).lateJoin).toBe(true);
    expect(()=>r.action(seat(5),{type:'acknowledge',playerId:'p5'},103)).toThrow();
    expect(JSON.stringify(r.snapshot(seat(1)))).not.toContain('tokenHash');
  });
  it('cannot restart unfinished games or start games as guest',()=>{
    const r=room();expect(()=>r.start(seat(1),{gameId:'jasoos'},101,4)).toThrow();
    r.start(seat(0),{gameId:'jasoos'},101,4);expect(()=>r.start(seat(0),{gameId:'rmcs'},102,4)).toThrow();
  });
  it('does not leak secret state and records results just once',()=>{
    const r=room();r.start(seat(0),{gameId:'jasoos'},101,4);
    if(r.data.round?.kind!=='party')throw new Error('test setup');
    const s=r.data.round.state;
    for(const who of r.data.seats)r.action(who,{type:'acknowledge',playerId:who.id},102);
    for(const who of r.data.seats)expect(r.snapshot(who,true).game).not.toHaveProperty('secret');
    const spy=r.data.seats.find(p=>p.id===s.secretId)!;
    r.action(spy,{type:'guess',playerId:spy.id,text:s.deck[0]!.text},103);
    r.record();r.record();expect(r.data.ledger).toHaveLength(1);
    expect(r.data.ledger[0]?.scores[spy.id]).toBe(10);
  });
});
