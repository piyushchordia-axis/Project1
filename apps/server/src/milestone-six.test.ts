import {describe,it,expect} from 'vitest';
import {RoomCore,type Seat} from './room-core';
import type {PartyView,PartyState} from '@party-night/engine';
const seat=(n:number):Seat=>({id:`p${n}`,name:`Guest ${n}`,emoji:'😎',color:'#333333',tokenHash:`hash${n}`,joinedAt:n,connected:true});
function room(){const r=RoomCore.create('PART',seat(0),100);for(let i=1;i<4;i++)r.join(seat(i),100);return r;}
const state=(r:RoomCore)=>r.data.round!.state as PartyState;
const view=(r:RoomCore)=>r.publicSnapshot().game as PartyView;
describe('Milestone 6 room boundaries',()=>{
  it('offers a token-free public projection without creating seats or touching room activity',()=>{
    const r=room();r.start(seat(0),{gameId:'kitna',category:'birthday',starIds:['p1']},101,78548392);
    r.action(seat(0),{type:'start'},102);r.action(seat(1),{type:'submit',text:'Private chai'},103);
    const activity=r.data.updatedAt,s=r.publicSnapshot();
    expect(s.you).toBe('');expect(r.data.seats).toHaveLength(4);expect(r.data.updatedAt).toBe(activity);
    expect(JSON.stringify(s)).not.toMatch(/Private chai|hash0|premiumOwnerUid|78548392/);
    expect((r.snapshot(seat(1)).game as PartyView).myAnswer).toBe('Private chai');
    expect(view(r).starAnswers).toBeUndefined();expect(view(r).myGuesses).toBeUndefined();
  });
  it('replaces legacy unfinished round IDs that exposed seeded assignments',()=>{
    const r=room();r.start(seat(0),{gameId:'imposter'},101,56);
    r.data.round!.state.config.roundId='PART-101-56';
    const resumed=new RoomCore(JSON.parse(JSON.stringify(r.data)));
    expect(resumed.data.round!.state.config.roundId).toBe('PART-101-legacy');
  });
  it('enforces new game limits and one/two-star occasion configuration',()=>{
    const r=room();
    expect(()=>r.start(seat(0),{gameId:'kitna',category:'couple',starIds:['p1']},101,55)).toThrow(/two/);
    r.start(seat(0),{gameId:'kitna',category:'couple',starIds:['p1','p2']},102,56);
    expect(state(r).deck).toHaveLength(5);
    expect(state(r).deck.every(i=>i.category==='couple')).toBe(true);
  });
  it('masks family submissions before they reach room persistence or another phone',()=>{
    const r=room();r.start(seat(0),{gameId:'punchline'},101,55);r.action(seat(0),{type:'start'},102);
    r.action(seat(1),{type:'submit',text:'SHIT chutiya चूतिया'},103);
    expect(state(r).writing!.submissions.p1).toBe('••• ••• •••');
    expect(JSON.stringify(r.data)).not.toMatch(/SHIT|chutiya|चूतिया/);
  });
  it('reserves moderation for host and revokes a removed player’s seat',()=>{
    const r=room();r.start(seat(0),{gameId:'punchline'},101,55);r.action(seat(0),{type:'start'},102);
    expect(()=>r.removePlayer(seat(1),'p2',103)).toThrow();
    expect(()=>r.action(seat(1),{type:'removeAnswer',targetId:'p0'},103)).toThrow();
    expect(()=>r.action(seat(0),{type:'withdraw',targetId:'p1'},103)).toThrow();
    r.removePlayer(seat(0),'p1',104);
    expect(()=>r.seat('hash1')).toThrow();expect(state(r).writing!.removed).toContain('p1');
    expect(state(r).phase).not.toBe('results');
    r.removePlayer(seat(0),'p2',105);expect(state(r).phase).toBe('results');
  });
  it('clears unrevealed star answers if the star is removed and records scores once',()=>{
    const r=room();r.start(seat(0),{gameId:'kitna',category:'birthday',starIds:['p1']},101,55);
    r.action(seat(0),{type:'start'},102);r.action(seat(1),{type:'submit',text:'Private'},103);
    r.removePlayer(seat(0),'p1',104);r.record();r.record();
    expect(view(r).starAnswers).toEqual({});expect(r.data.ledger).toHaveLength(1);
    expect(r.data.ledger[0]!.stats).toEqual([]);
    const snap=r.publicSnapshot();snap.ledger[0]!.players![0]!.name='Changed';
    expect(r.data.ledger[0]!.players![0]!.name).toBe('Guest 0');
  });
  it('ends an older active round explicitly instead of leaving it blocked on a removed player',()=>{
    const r=room();r.start(seat(0),{gameId:'imposter'},101,55);
    r.removePlayer(seat(0),'p1',102);expect(r.data.round).toBeNull();expect(r.data.ledger).toEqual([]);
  });
});
