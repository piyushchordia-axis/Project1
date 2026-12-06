/** Local workerd integration, only generated fixture rooms/accounts. Never prints credentials. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.ROOMS_TEST_URL??'http://127.0.0.1:8787/api/rooms-api';
const sockets=[];let checks=0;
const check=(ok,label)=>{assert.ok(ok,label);checks++;};
async function json(path,{method='GET',body,token,ok=true}={}){
  const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data=await r.json();if(ok)assert.ok(r.ok,`${path.replace(/[a-f0-9]{64}\.[a-f0-9]{64}/g,'[private]')}: ${data.error??r.status}`);return{status:r.status,data};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function socket(path){
  const ws=new WebSocket(base.replace(/^http/,'ws')+path),record={ws,frames:[]};sockets.push(ws);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=()=>reject(Error('Socket failed'));setTimeout(()=>reject(Error('Socket timeout')),5000).unref();});
  ws.onmessage=e=>record.frames.push(JSON.parse(String(e.data)));return record;
}
async function room(n){
  const {data:first}=await json('/rooms',{method:'POST',body:{name:'Fixture Host',emoji:'🎉'}}),seats=[first];
  for(let i=1;i<n;i++)seats.push((await json(`/rooms/${first.code}/join`,{method:'POST',body:{name:`Fixture Guest ${i}`,emoji:'🎉'}})).data);
  const links=await Promise.all(seats.map(s=>socket(`/rooms/${first.code}/socket?token=${encodeURIComponent(s.token)}`)));
  const tv=await socket(`/rooms/${first.code}/tv-socket`);
  const snap=async(i=0)=>(await json(`/rooms/${first.code}/snapshot`,{token:seats[i].token})).data;
  const table=async()=>(await json(`/rooms/${first.code}/tv-snapshot`)).data;
  const send=(i,message)=>json(`/rooms/${first.code}/message`,{method:'POST',token:seats[i].token,body:message});
  const action=(i,a)=>send(i,{type:'action',action:a}),start=(gameId,config={})=>send(0,{type:'start',config:{gameId,lang:'en',level:'family',seconds:10,rounds:1,...config}});
  check((await snap()).connected.length===n,'All real guest sockets connected');return{...first,seats,links,tv,snap,table,send,action,start};
}
try{
  const health=(await json('/health')).data;
  check(health.runtime==='cloudflare'&&health.mode==='development','Actual local development Cloudflare runtime only');
  const r=await room(6);
  const fixtureUid=randomUUID(),fixtureToken=`dev.${fixtureUid}`;
  const boundaryPack={id:'boundary-fixture',name:'Boundary fixture',gameId:'punchline',lang:'en',level:'family',version:1,tier:'free',items:[{id:'one',text:'A safe boundary fixture prompt'}]};
  await json('/features/savePack',{method:'POST',token:fixtureToken,body:{payload:{pack:boundaryPack}}});
  const forged={'Content-Type':'application/json','X-Owner-Uid':fixtureUid,'X-Premium':'true','X-Anonymous':'false'};
  for(const suffix of ['/_features/erase','/_features/action/generatePack','/_features/admin-review','/_features/claim','/create']){
    const response=await fetch(`${base}/rooms/${r.code}${suffix}`,{method:'POST',headers:forged,body:JSON.stringify({account:true,gameId:'punchline',lang:'en',level:'family',requestId:randomUUID()})});
    check(response.status===404,'Public Worker blocks internal room operation');
  }
  // This must be blocked even when the room has never existed.
  let missingCode='';
  for(let attempt=0;attempt<8;attempt++){
    const candidate=[...randomUUID().slice(0,4)].map(c=>'ABCDEFGHJKMNPQRS'[parseInt(c,16)]).join('');
    if((await json(`/rooms/${candidate}/tv-snapshot`,{ok:false})).status===404){missingCode=candidate;break;}
  }
  assert.ok(missingCode,'Could not obtain an unused fixture room code');
  const deniedErase=await fetch(`${base}/rooms/${missingCode}/_features/erase`,{method:'POST',headers:forged,body:'{"account":true}'});
  check(deniedErase.status===404,'Nonexistent room cannot dispatch internal erasure');
  for(const action of ['..%2ferase','..%2faction%2fgeneratePack','internalSanta']){
    const response=await fetch(`${base}/features/${action}`,{method:'POST',headers:{...forged,Authorization:`Bearer ${fixtureToken}`},body:'{"payload":{"account":true}}'});
    check(response.status===400,'Public feature actions cannot select internal or encoded routes');
  }
  const anonymous=`anon.${randomUUID().replaceAll('-','').repeat(2)}`;
  const forgedGeneration=await fetch(`${base}/features/generatePack`,{method:'POST',headers:{...forged,Authorization:`Bearer ${anonymous}`},body:JSON.stringify({payload:{requestId:randomUUID(),gameId:'punchline',lang:'en',level:'family'}})});
  check(forgedGeneration.status===400,'Client premium and identity headers cannot authorize generation');
  check((await json('/library',{token:fixtureToken})).data.packs.some(p=>p.id===boundaryPack.id),'Victim fixture library survived rejected internal requests');
  await json('/account',{method:'DELETE',token:fixtureToken});
  await r.start('nakli');
  await sleep(100);
  check(r.links[0].frames.some(f=>f.type==='snapshot'&&f.data?.game?.gameId==='nakli'),'Host receives game-start socket frame');
  check(r.tv.frames.some(f=>f.type==='snapshot'&&f.data?.game?.gameId==='nakli'),'TV receives game-start socket frame');
  const views=await Promise.all(r.seats.map((_,i)=>r.snap(i))),fake=views.findIndex(s=>s.game.secret.role==='fake'),artist=views.find(s=>s.game.secret.role!=='fake'),word=artist.game.secret.text;
  check(fake>=0,'Exactly one hidden fake exists');check(!JSON.stringify((await r.table()).game).includes(word),'TV hides secret word');
  for(let i=0;i<6;i++)await r.action(i,{type:'ack'});
  for(let i=0;i<12;i++)await r.action(i%6,{type:'stroke',text:'[[[0.123,0.2],[0.8,0.987]]]'});
  check((await r.snap()).game.phase==='vote','Two complete one-stroke cycles');
  for(let i=0;i<6;i++)await r.action(i,{type:'vote',targetId:r.seats[i===fake?(i+1)%6:fake].seatId});
  check((await r.snap(fake)).game.phase==='guess','Caught fake can guess privately');
  await r.action(fake,{type:'guess',text:word});
  check((await r.snap()).ledger.length===1,'New game enters ledger exactly once');
  await r.start('ulta',{steps:2});await r.action(0,{type:'start'});
  check((await r.table()).game.expansion.assignment===undefined,'TV never receives private chain');
  for(let i=0;i<6;i++)await r.action(i,{type:'submit',text:'[[[0.123,0.2],[0.8,0.987]]]'});
  const chainView=(await r.snap(1)).game;
  check(chainView.expansion.assignment.kind==='draw','Next private chain handoff is a drawing');
  for(let i=0;i<6;i++)await r.action(i,{type:'submit',text:i===0?'shit':'An original household drawing'});
  check((await r.snap()).game.phase==='reveal','Simultaneous chains reach staged reveal');
  for(let i=0;i<18;i++)await r.action(0,{type:'next'});
  check(!JSON.stringify((await r.table()).game).includes('0.987'),'All artwork deleted after reveal');
  for(let i=0;i<6;i++)await r.action(i,{type:'vote',targetId:r.seats[0].seatId});
  check(Object.keys((await r.snap()).ledger.at(-1).scores).length===0,'Favourite chains are not scored');
  await r.start('handcricket',{activeIds:r.seats.slice(1,3).map(s=>s.seatId)});
  check((await r.snap()).lateJoin,'Host can spectate a knockout match');
  await r.action(0,{type:'start'});await r.action(1,{type:'pick',value:6});
  check((await r.snap(2)).game.expansion.ownPick===undefined,'Opponent pick is private');check((await r.table()).game.expansion.ownPick===undefined,'TV sees no live picks');
  await r.action(2,{type:'pick',value:6});await r.action(0,{type:'next'});await r.action(2,{type:'pick',value:3});await r.action(1,{type:'pick',value:4});
  check((await r.snap()).game.phase==='results','Spectator host ran innings and target chase');
  const exclusions={[r.seats[0].seatId]:[r.seats[1].seatId]};
  await r.start('santa',{exclusions,wishHints:{[r.seats[0].seatId]:'A book'}});
  for(let i=0;i<6;i++){
    const s=(await r.snap(i)).game,{data:receipt}=await json(`/santa/${s.expansion.santaToken}`);
    check(receipt.data.recipient===s.secret.text,'Room assignment and long-lived link agree');
    if(i===0)check(s.secret.text!=='Fixture Guest 1','Room exclusion honored');
  }
  const santaTable=(await r.table()).game;
  check(santaTable.secret===undefined&&!santaTable.expansion.santaToken,'TV gets no Santa match or link');
  await r.action(0,{type:'finish'});await r.start('mystery');
  check((await r.snap(1)).game.expansion.character.briefing.length>0,'Own mystery sheet delivered');
  check((await r.table()).game.expansion.character===undefined,'TV gets no character sheet');await r.action(0,{type:'start'});
  check((await r.table()).game.expansion.publicClues.length===3,'Timed mystery clue round begins');
  const rejected=await json(`/rooms/${r.code}/message`,{method:'POST',token:r.seats[1].token,body:{type:'end'},ok:false});
  check(rejected.status===400,'Non-host control rejected');
  const frameCount=r.links[1].frames.length;r.links[1].ws.send(JSON.stringify({type:'projection',table:false}));await sleep(100);
  check(r.links[1].frames.length>frameCount,'Rejected action did not reset live room sockets');
  const anon=`anon.${'c'.repeat(64)}`,payload={pack:{id:`fixture-${randomUUID()}`,name:'Fixture private pack',gameId:'punchline',lang:'en',level:'family',version:1,tier:'free',items:[{id:'one',text:'A harmless original prompt'}]}};
  const feature=async(action,p)=>json(`/features/${action}`,{method:'POST',token:anon,body:{payload:p}});
  const directDraw=(await feature('createSanta',{players:r.seats.map((s,i)=>({id:s.seatId,name:`Fixture person ${i}`}))})).data.data;
  const directToken=(await feature('claimSanta',{id:directDraw.id,playerId:r.seats[0].seatId})).data.data.token;
  check((await feature('claimSanta',{id:directDraw.id,playerId:r.seats[0].seatId})).data.data.token===directToken,'Authenticated Santa claim is recoverable after share cancellation or lost response');
  const directView=(await json(`/santa/${directToken}`)).data.data;
  check(typeof directView.recipient==='string'&&!directView.matches&&!directView.claimKey,'Recovered Santa capability reveals only its participant match');
  await feature('revokeSanta',{id:directDraw.id});
  check((await json(`/santa/${directToken}`,{ok:false})).status===410,'Revocation invalidates recovered Santa capabilities');
  await feature('savePack',payload);const {data:share}=await feature('sharePack',{id:payload.pack.id}),cap=share.data.token;
  check((await json(`/shared-packs/${cap}`)).data.data.pack.id===payload.pack.id,'Actual durable private pack link opens');
  await json(`/shared-packs/${cap}/report`,{method:'POST',body:{}});
  check((await json(`/shared-packs/${cap}`,{ok:false})).status===410,'Report immediately hides shared pack');
  await feature('deletePack',{id:payload.pack.id});check((await json(`/shared-packs/${cap}`,{ok:false})).status===404,'Deleting a pack revokes private links');
  check(r.tv.frames.every(f=>!f.data?.game?.secret&&!f.data?.game?.expansion?.character&&!f.data?.game?.expansion?.santaToken),'Every received TV socket frame remained public');
  console.log(`PASS ${checks} live Cloudflare / connected WebSocket / privacy / sharing checks.`);
  console.log(`Public fixture TV room: ${r.code}`);
}finally{for(const ws of sockets)ws.close();}
