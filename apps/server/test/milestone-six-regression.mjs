/** Development-only: node apps/server/test/milestone-six-regression.mjs [base-url] */
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const base=process.argv[2]??'http://localhost:80/api/rooms-api',sockets=[];
async function request(path,{body,token,status=200}={}){
  const response=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
  assert.equal(response.status,status,`Unexpected response for ${path}`);return response.json();
}
async function until(test,label,timeout=6000){const end=Date.now()+timeout;while(!test()){if(Date.now()>end)throw Error(`Timed out: ${label}`);await delay(20);}}
async function connect(path,seat){
  const url=new URL(base+path);url.protocol=url.protocol==='https:'?'wss:':'ws:';if(seat)url.searchParams.set('token',seat.token);
  const socket=new WebSocket(url),link={socket,latest:null,error:null,closed:false,removed:false,stroke:null};sockets.push(socket);
  socket.onmessage=e=>{const m=JSON.parse(String(e.data));if(m.type==='snapshot')link.latest=m;else if(m.type==='error')link.error=m.error;else if(m.type==='removed')link.removed=true;else if(m.type==='stroke')link.stroke=m;};
  socket.onclose=()=>{link.closed=true;};socket.onerror=()=>{link.closed=true;};
  await until(()=>link.latest,'initial socket frame');return link;
}
try{
  assert.equal((await request('/health')).mode,'development','Never run this fixture in production');
  const host=await request('/rooms',{body:{name:'M6 Host',emoji:'🦊'}}),path=`/rooms/${host.code}`;
  const guests=await Promise.all(['One','Two'].map(name=>request(`${path}/join`,{body:{name:`M6 ${name}`,emoji:'🐼'}})));
  const seats=[host,...guests],links=await Promise.all(seats.map(seat=>connect(`${path}/socket`,seat)));
  const tv=await connect(`${path}/tv-socket`);
  const snap=()=>request(`${path}/tv-snapshot`);
  const send=(seat,message,status=200)=>request(`${path}/message`,{token:seat.token,body:message,status});
  const action=(seat,a,status)=>send(seat,{type:'action',action:a},status);
  const privateView=seat=>request(`${path}/snapshot`,{token:seat.token});
  const start=async(gameId,extra={})=>{
    await send(host,{type:'start',config:{gameId,seconds:300,rounds:1,...extra}});
    await action(host,{type:'start'});
  };
  assert.equal(tv.latest.projection,'table');assert.equal(tv.latest.data.you,'');assert.equal(tv.latest.data.connected.length,3);
  tv.socket.send(JSON.stringify({type:'projection',table:false}));await until(()=>tv.error,'TV mutation refused');
  assert.match(tv.error,/read-only/);

  await start('jhootha');
  for(const [i,seat] of seats.entries())await action(seat,{type:'submit',text:i<2?'Unknown cloud':'Tiny umbrella'});
  let s=await snap();assert.equal(s.game.phase,'voting');assert.equal(s.game.responses.length,3);
  assert(s.game.responses.every(r=>!('truth'in r)&&!('authors'in r)));
  assert.equal(s.game.myAnswer,undefined);assert.equal(s.game.ownResponseId,undefined);
  const own=await privateView(host),fake=own.game.ownResponseId,other=(await privateView(guests[1])).game.ownResponseId;
  const truth=s.game.responses.find(r=>r.id!==fake&&r.id!==other).id;
  await action(host,{type:'vote',targetId:fake},400);
  await action(host,{type:'vote',targetId:truth});await action(guests[0],{type:'vote',targetId:truth});await action(guests[1],{type:'vote',targetId:fake});
  s=await snap();assert.equal(s.game.scores[host.seatId],1500);assert.equal(s.game.scores[guests[0].seatId],1500);
  await action(host,{type:'next'});s=await snap();assert.equal(s.ledger.length,1);
  assert.equal(s.ledger[0].stats.filter(e=>e.type==='successful_bluff').length,2);

  await start('punchline',{rounds:2});
  for(let round=1;round<=2;round++){
    for(const [i,seat] of seats.entries())await action(seat,{type:'submit',text:`A funny answer ${round}-${i}`});
    const views=await Promise.all(seats.map(privateView)),ids=views.map(v=>v.game.ownResponseId);
    if(round===1)for(const [i,seat] of seats.entries())await action(seat,{type:'vote',targetId:ids[(i+1)%3]});
    else{
      await action(guests[0],{type:'vote',targetId:ids[0]});
      await action(guests[0],{type:'removeAnswer',targetId:ids[0]},400);
      await action(host,{type:'removeAnswer',targetId:ids[0]});
      assert.equal((await privateView(guests[0])).game.myBallot,undefined);
      for(const [i,seat] of seats.entries())await action(seat,{type:'vote',targetId:ids[i===1?2:1]});
      const scored=(await snap()).game.scores;
      await action(host,{type:'removeAnswer',targetId:ids[1]});assert.deepEqual((await snap()).game.scores,scored);
    }
    await action(host,{type:'next'});
  }
  s=await snap();assert.equal(s.game.scores[host.seatId],100);assert.equal(s.game.scores[guests[0].seatId],500);assert.equal(s.game.scores[guests[1].seatId],300);

  await start('kitna',{category:'couple',starIds:[host.seatId,guests[0].seatId]});
  await action(host,{type:'submit',text:guests[0].seatId});await action(guests[0],{type:'submit',text:host.seatId});
  s=await snap();assert.equal(s.game.starAnswers,undefined);assert.equal(s.game.myAnswer,undefined);
  await action(guests[1],{type:'guess',targetId:host.seatId,text:guests[0].seatId});
  assert.equal((await snap()).game.starAnswers,undefined);
  await action(guests[1],{type:'guess',targetId:guests[0].seatId,text:host.seatId});
  s=await snap();assert.equal(s.game.scores[guests[1].seatId],200);assert(s.game.starAnswers);
  await action(host,{type:'next'});
  for(let i=0;i<3;i++){s=await snap();assert.equal(s.ledger.length,3);const events=s.ledger.flatMap(r=>r.stats);assert.equal(new Set(events.map(e=>e.id)).size,events.length);}
  await start('draw');
  links[0].socket.send(JSON.stringify({type:'stroke',points:[[.1,.1],[.2,.2]]}));
  await until(()=>tv.stroke,'public ephemeral drawing relay');
  assert.deepEqual(tv.stroke.points,[[.1,.1],[.2,.2]]);
  assert.equal((await snap()).game.secret,undefined);
  await send(host,{type:'end'});
  tv.socket.close();await until(()=>tv.closed,'TV close');
  assert.equal((await privateView(host)).hostId,host.seatId);assert.equal((await privateView(host)).connected.length,3);

  await start('punchline');await action(guests[0],{type:'submit',text:'SHIT'});
  assert.equal((await privateView(guests[0])).game.myAnswer,'•••');
  await send(host,{type:'removePlayer',targetId:guests[0].seatId});
  await until(()=>links[1].removed&&links[1].socket.readyState!==WebSocket.OPEN,'removed seat notice and close initiation');
  await request(`${path}/snapshot`,{token:guests[0].token,status:400});
  assert.equal((await snap()).game.phase,'results');
  console.log('PASS: read-only token-free TV, connected seats, anonymous choices, duplicate bluffs, no self-vote, final-round doubling, moderation/revote, private couple answers, deduplicated ledger stats, family masking and revoked seats.');
}finally{for(const socket of sockets)socket.close();}
