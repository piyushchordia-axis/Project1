import {describe,it,expect} from 'vitest';
import {getGame} from './registry';
import {seededRng,type Player} from './types';
import type {PartyState,PartyAction} from './party';
const players:Player[]=Array.from({length:4},(_,i)=>({id:`p${i}`,name:`Person ${i}`,emoji:'●',color:'#123456'}));
function setup(id:string,stars?:string[]){
  const g=getGame(id),s=g.createState({roundId:'writing-test',seconds:30,rounds:id==='punchline'?2:1,items:[{id:'one',text:'A question?',answer:'Truth'},{id:'two',text:'Another?',answer:'Another truth'}],starIds:stars},players,seededRng(45));
  return g.reduce(s,{type:'start'},{actor:'host',now:100});
}
const act=(s:PartyState,a:PartyAction,actor=a.playerId??'host',now=200)=>getGame(s.gameId).reduce(s,a,{actor,now});
const submit=(s:PartyState,id:string,text:string)=>act(s,{type:'submit',playerId:id,text},id);
function fill(s:PartyState){for(const [i,p] of players.entries())s=submit(s,p.id,`Fake ${i}`);return s;}
describe('Milestone 6 room engines',()=>{
  it('keeps fake authors and truth unidentifiable until reveal, merges duplicate fakes and scores every fooled co-author',()=>{
    let s=setup('jhootha');expect(()=>submit(s,'p0',`${s.deck[0]!.answer!.toUpperCase()}!`)).toThrow(/true answer/);
    s=submit(s,'p0','Fake');s=submit(s,'p1','FAKE!');s=submit(s,'p2','Other');s=submit(s,'p3','Third');
    expect(s.writing!.responses).toHaveLength(4);
    const g=getGame('jhootha'),truth=s.writing!.responses.find(r=>r.truth)!,fake=s.writing!.responses.find(r=>r.authors.length===2)!;
    for(const viewer of ['host','table','unknown','p2']){
      const v=g.viewFor(s,viewer);expect(v.responses?.every(r=>r.truth===undefined&&r.authors===undefined)).toBe(true);
      expect(v.responses?.every(r=>!r.id.includes('truth')&&!r.id.includes('p0'))).toBe(true);
    }
    expect(()=>act(s,{type:'vote',playerId:'p0',targetId:fake.id},'p0')).toThrow();
    for(const id of ['p0','p1','p2'])s=act(s,{type:'vote',playerId:id,targetId:truth.id},id);
    expect(g.result(s)).toBeNull();
    s=act(s,{type:'vote',playerId:'p3',targetId:fake.id},'p3');
    expect(s.scores).toEqual({p0:1500,p1:1500,p2:1000,p3:0});
    expect(g.viewFor(s,'table').responses?.find(r=>r.id===truth.id)?.truth).toBe(true);
    s=act(s,{type:'next'});expect(g.result(s)).toEqual(s.scores);
  });
  it('rejects impersonation, repeat submissions and repeat votes without mutation',()=>{
    let s=setup('jhootha');const before=JSON.stringify(s);
    expect(()=>act(s,{type:'submit',playerId:'p1',text:'Fake'},'p0')).toThrow();
    expect(JSON.stringify(s)).toBe(before);
    s=submit(s,'p0','Fake');expect(()=>submit(s,'p0','Other')).toThrow();
    for(const p of players.slice(1))s=submit(s,p.id,`Fake ${p.id}`);
    const truth=s.writing!.responses.find(r=>r.truth)!.id;s=act(s,{type:'vote',playerId:'p0',targetId:truth},'p0');
    expect(()=>act(s,{type:'vote',playerId:'p0',targetId:truth},'p0')).toThrow();
    expect(()=>act(s,{type:'removeAnswer',targetId:truth},'p1')).toThrow();
  });
  it('doubles final-round Punchline points and prevents voting for your own answer',()=>{
    let s=setup('punchline');
    for(let round=1;round<=2;round++){
      s=fill(s);const answers=s.writing!.responses;
      expect(()=>act(s,{type:'vote',playerId:'p0',targetId:answers.find(r=>r.authors.includes('p0'))!.id},'p0')).toThrow();
      for(const [i,p] of players.entries()){
        const target=players[(i+1)%players.length]!.id;
        s=act(s,{type:'vote',playerId:p.id,targetId:answers.find(r=>r.authors.includes(target))!.id},p.id);
      }
      expect(s.phase).toBe('reveal');s=act(s,{type:'next'});
    }
    expect(s.phase).toBe('results');expect(s.scores).toEqual({p0:300,p1:300,p2:300,p3:300});
  });
  it('keeps a star answer private until all guesses and matches formatting, not semantics',()=>{
    let s=setup('kitna',['p1']);s=submit(s,'p1','Chai');
    const g=getGame('kitna');for(const viewer of ['host','table','p0','p2'])expect(JSON.stringify(g.viewFor(s,viewer))).not.toContain('Chai');
    expect(g.viewFor(s,'p1').myAnswer).toBe('Chai');
    for(const [pid,answer] of [['p0','CHAI!'],['p2','Tea'],['p3','chai']])s=act(s,{type:'guess',playerId:pid,targetId:'p1',text:answer},pid);
    expect(s.phase).toBe('reveal');expect(s.scores).toEqual({p0:100,p1:0,p2:0,p3:100});
    expect(g.viewFor(s,'table').starAnswers).toEqual({p1:'Chai'});
  });
  it('handles two independently answered couple questions with private guesses for each partner',()=>{
    let s=setup('kitna',['p0','p1']);s=submit(s,'p0','p1');s=submit(s,'p1','p0');
    for(const pid of ['p2','p3'])for(const star of ['p0','p1'])s=act(s,{type:'guess',playerId:pid,targetId:star,text:star==='p0'?'p1':'p0'},pid);
    expect(s.scores.p2).toBe(200);expect(s.scores.p3).toBe(200);
  });
  it('does not reveal an incomplete couple answer when the other star times out',()=>{
    let s=setup('kitna',['p0','p1']);s=submit(s,'p0','p1');s=act(s,{type:'timeout'},'host',s.deadline!);
    expect(getGame('kitna').viewFor(s,'table').starAnswers).toEqual({});
  });
  it('removes an answer, invalidates votes for it, and permits safety redaction after scoring',()=>{
    let s=fill(setup('punchline'));const response=s.writing!.responses.find(r=>r.authors.includes('p0'))!;
    s=act(s,{type:'vote',playerId:'p1',targetId:response.id},'p1');s=act(s,{type:'removeAnswer',targetId:response.id});
    expect(s.writing!.ballots.p1).toBeUndefined();expect(s.writing!.responses.find(r=>r.id===response.id)).toBeUndefined();
    s=act(s,{type:'timeout'},'host',s.deadline!);const other=s.writing!.responses[0]!;
    const scores={...s.scores};s=act(s,{type:'removeAnswer',targetId:other.id});expect(s.scores).toEqual(scores);
    expect(s.writing!.responses.find(r=>r.id===other.id)?.text).toBe('');
  });
  it('lets the host remove a player without exposing unfinished answers',()=>{
    let s=setup('kitna',['p0']);s=submit(s,'p0','Private');s=act(s,{type:'withdraw',targetId:'p0'});
    expect(s.phase).toBe('results');expect(getGame('kitna').viewFor(s,'table').starAnswers).toEqual({});
    expect(()=>act(s,{type:'guess',playerId:'p0',targetId:'p0',text:'Private'},'p0')).toThrow();
  });
  it('does not reveal the true answer through the moderation control',()=>{
    const s=fill(setup('jhootha')),truth=s.writing!.responses.find(r=>r.truth)!;
    const fake=s.writing!.responses.find(r=>!r.truth)!;
    const remove=(targetId:string)=>getGame('jhootha').viewFor(act(s,{type:'removeAnswer',targetId}),'table');
    expect(remove(truth.id)).toEqual(remove(fake.id));
    expect(remove(truth.id).responses).toEqual([]);
  });
});
