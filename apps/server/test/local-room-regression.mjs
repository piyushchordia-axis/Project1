/** Run only against the development Worker: node apps/server/test/local-room-regression.mjs [base-url] */
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const base=process.argv[2]??'http://localhost:80/api/rooms-api';
const sockets=[];
async function request(path,{body,token,method=body?'POST':'GET',status=200}={}){
  const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
  assert.equal(res.status,status,`${method} ${path}: unexpected status`);
  return res.json();
}
async function until(test,label,timeout=5000){
  const end=Date.now()+timeout;
  while(!test()){if(Date.now()>end)throw Error(`Timed out: ${label}`);await delay(20);}
}
async function connect(seat){
  const url=new URL(`${base}/rooms/${seat.code}/socket`);
  url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',seat.token);
  const socket=new WebSocket(url),link={socket,latest:null,closed:false};sockets.push(socket);
  socket.onmessage=event=>{
    const message=JSON.parse(String(event.data));
    if(message.type==='snapshot')link.latest=message;
  };
  socket.onclose=()=>{link.closed=true;};
  // No token-bearing URL or error event is logged.
  socket.onerror=()=>{link.closed=true;};
  await until(()=>!!link.latest,'authenticated socket snapshot');
  return link;
}
const accountToken=`dev.${crypto.randomUUID()}`;
let accountCreated=false;
try{
  assert.equal((await request('/health')).mode,'development','Do not run the mock regression against production');
  const host=await request('/rooms',{body:{name:'Regression Host',emoji:'🦊'}});
  const guest=await request(`/rooms/${host.code}/join`,{body:{name:'Regression Guest',emoji:'🐯'}});
  const third=await request(`/rooms/${host.code}/join`,{body:{name:'Regression Third',emoji:'🐼'}});
  const seats=[host,guest,third],path=`/rooms/${host.code}`;
  let hostLink=await connect(host);const guestLink=await connect(guest);await connect(third);
  await request('/account/development-purchase',{body:{productId:'premium_lifetime'},token:accountToken});
  accountCreated=true;
  await request(`${path}/premium`,{body:{accountToken},token:host.token});
  await request(`${path}/message`,{body:{type:'start',config:{gameId:'jasoos',seconds:300}},token:host.token});
  for(const seat of seats)await request(`${path}/message`,{body:{type:'action',action:{type:'acknowledge',playerId:seat.seatId}},token:seat.token});
  await until(()=>hostLink.latest?.data.game?.phase==='questions'&&hostLink.latest.data.premium,'private question phase');
  for(let i=0;i<3;i++){
    hostLink.socket.send(JSON.stringify({type:'projection',table:true}));
    await until(()=>hostLink.latest?.projection==='table','table projection');
    assert.equal(hostLink.latest.data.game.secret,undefined);
    assert.equal(hostLink.latest.data.hostId,host.seatId);assert.equal(hostLink.latest.data.premium,true);
    hostLink.socket.send(JSON.stringify({type:'projection',table:false}));
    await until(()=>hostLink.latest?.projection==='private','private projection');
    assert(hostLink.latest.data.game.secret);
    assert.equal(hostLink.closed,false);
  }
  hostLink.socket.close();
  await until(()=>!guestLink.latest.data.connected.includes(host.seatId),'host disconnected');
  assert.equal(guestLink.latest.data.hostId,host.seatId);assert.equal(guestLink.latest.data.premium,true);
  hostLink=await connect(host);
  assert.equal(hostLink.latest.data.hostId,host.seatId);assert.equal(hostLink.latest.data.premium,true);
  await delay(10_200); // The cancelled grace alarm must not demote a reconnected host.
  const restored=await request(`${path}/snapshot`,{token:host.token});
  assert.equal(restored.hostId,host.seatId);assert.equal(restored.premium,true);

  const views=await Promise.all(seats.map(seat=>request(`${path}/snapshot`,{token:seat.token})));
  const spy=seats.find((_,i)=>views[i].game.secret.role==='spy');
  const proposer=seats.find(seat=>seat.seatId!==spy.seatId);
  await request(`${path}/message`,{body:{type:'action',action:{type:'accuse',targetId:spy.seatId}},token:proposer.token});
  await request(`${path}/message`,{body:{type:'action',action:{type:'vote',playerId:host.seatId,value:1}},token:host.token});
  const pending=await request(`${path}/table-snapshot`,{token:guest.token});
  assert.equal(pending.game.phase,'vote');assert.equal(pending.game.votes,undefined);
  assert.equal(pending.game.choice,undefined);assert.equal(pending.game.secret,undefined);assert.equal(pending.ledger.length,0);
  await request(`${path}/message`,{body:{type:'action',action:{type:'vote',playerId:guest.seatId,value:1}},token:host.token,status:400});
  for(const seat of [guest,third])await request(`${path}/message`,{body:{type:'action',action:{type:'vote',playerId:seat.seatId,value:1}},token:seat.token});
  const final=await request(`${path}/snapshot`,{token:guest.token});
  assert.equal(final.game.phase,'results');assert.equal(final.ledger.length,1);
  assert.equal(final.ledger[0].scores[spy.seatId],0);
  assert.equal((await request(`${path}/snapshot`,{token:guest.token})).ledger.length,1);

  hostLink.socket.close();
  await until(()=>guestLink.latest.data.hostId===guest.seatId,'handover after full grace',15000);
  assert.equal(guestLink.latest.data.premium,false);
  console.log('PASS: connected host/guests retained host and premium through table switches and reconnect; genuine departure handed over after grace; private Jasoos ballots resolved once and rejected impersonation.');
}finally{
  for(const socket of sockets)socket.close();
  if(accountCreated)await request('/account',{method:'DELETE',token:accountToken}).catch(()=>{});
}
