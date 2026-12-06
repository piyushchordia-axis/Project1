/** Reproducible local-only add-on checks. Fixture credentials are never printed. */
import assert from'node:assert/strict';
import{randomUUID}from'node:crypto';
const base=process.env.ROOMS_TEST_URL??'http://127.0.0.1:8787/api/rooms-api';
const sockets=[];let checks=0;
const check=(ok,label)=>{assert.ok(ok,label);checks++;};
async function request(path,body,token,expected=200){
  const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  assert.equal(response.status,expected,`${path.split('/').slice(-1)[0]} status`);
  return response.json();
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function connect(seat){
  const ws=new WebSocket(`${base.replace(/^http/,'ws')}/rooms/${seat.code}/socket?token=${seat.token}`);sockets.push(ws);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=()=>reject(Error('Fixture socket failed'));setTimeout(()=>reject(Error('Fixture socket timed out')),5000).unref();});
}
try{
  const suffix=randomUUID(),roster=Array.from({length:4},(_,i)=>({id:`fixture-${suffix}-${i}`,name:`Fixture ${i}`,emoji:'🤖',color:'#777777'}));
  const host=await request('/rooms',{...roster[0],personId:roster[0].id,roster,nightId:`night-${suffix}`});
  await connect(host);
  const path=`/rooms/${host.code}`,msg=(seat,body)=>request(`${path}/message`,body,seat.token);
  const seatInput={...roster[1],personId:roster[1].id};
  const claims=await Promise.all(Array.from({length:3},()=>fetch(base+path+'/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(seatInput)})));
  check(claims.filter(r=>r.ok).length===1,'one canonical slot has one concurrent winner');
  check(claims.filter(r=>r.status===400||r.status===409).length===2,'duplicate canonical claims rejected');
  const first=await claims.find(r=>r.ok).json();
  const seats=[host,first];
  for(const p of roster.slice(2))seats.push(await request(path+'/join',{...p,personId:p.id}));
  for(const seat of seats.slice(1))await connect(seat);
  const snap=()=>request(path+'/snapshot',undefined,host.token);
  const before=await snap();check(new Set(before.players.map(p=>p.personId)).size===4,'all four canonical people distinct');
  const config={gameId:'quiz',lang:'en',level:'family',seconds:10,rounds:1};
  await msg(host,{type:'start',config});
  await msg(host,{type:'lock',locked:true});
  await request(path+'/join',{name:'Late fixture',emoji:'🤖'},undefined,400);checks++;
  await msg(host,{type:'lock',locked:false});
  await msg(host,{type:'action',action:{type:'start'}});
  for(const [i,seat]of seats.entries())await msg(seat,{type:'action',action:{type:'answer',playerId:seat.seatId,value:i}});
  let result=await snap();
  if(result.game.phase==='reveal'){await msg(host,{type:'action',action:{type:'next'}});result=await snap();}
  check(result.game.phase==='results','fixture quiz finished');
  check(result.ledger.length===1&&result.ledger[0].outcome.version===1,'one normalized result and raw scores retained');
  const raw=JSON.stringify(result.ledger[0].scores),nightId=result.nightId;
  const phone=`+9191${String(Date.now()).slice(-8)}`,deviceId=`fixture-${randomUUID()}`;
  const send=await request('/phone/send',{phone,deviceId,adult:true,privacy:true,marketing:false,noticeVersion:'profile-2026-12-06'});
  const login=await request('/phone/verify',{sessionId:send.sessionId,code:'123456',deviceId,name:roster[0].name,emoji:'🤖'});
  await msg(host,{type:'linkProfile',accountToken:login.token});
  const profile=await request('/profile',undefined,login.token);
  check(profile.games===1,'only own completed game synced');
  const publicView=await request(path+'/tv-snapshot');
  check(!JSON.stringify(publicView).includes(phone)&&!JSON.stringify(publicView).includes(login.token),'TV has no phone or private account token');
  const removal=await fetch(base+'/account',{method:'DELETE',headers:{Authorization:`Bearer ${login.token}`}});
  check(removal.ok,'guest deletion completes including private room unlink');
  const after=await snap();check(JSON.stringify(after.ledger[0].scores)===raw&&after.players.length===4,'account deletion keeps anonymous seats and shared raw history');
  check([400,401,403].includes((await fetch(base+'/profile',{headers:{Authorization:`Bearer ${login.token}`}})).status),'deleted phone session is revoked');
  await msg(host,{type:'endNight'});
  check((await snap()).nightEnded,'explicit night end archived');
  await msg(host,{type:'start',config});
  const next=await snap();check(next.nightId!==nightId&&next.ledger.length===1&&next.players.length===4,'next game gets new night, retaining roster and history');
  for(const route of['_phone','_unlink-profile','_admission']){
    const response=await fetch(base+path+'/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Internal-Auth':'true'},body:'{}'});
    check(response.status===404,'internal route stays inaccessible publicly');
  }
  console.log(`PASS ${checks} add-on connected identity / normalized night / consent / deletion-fence boundary checks.`);
}finally{for(const socket of sockets)socket.close();await wait(40);}
