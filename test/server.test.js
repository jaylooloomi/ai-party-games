'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
process.env.PROMPT_SECONDS='2';
process.env.VOTE_SECONDS='2';
process.env.GENERATE_SECONDS='2';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=','base64');
const {server,rooms}=require('../server');
let base,provider;
test.before(async()=>{
  provider=http.createServer((req,res)=>{
    if(req.url.includes('FAIL')){res.writeHead(503);return res.end();}
    res.writeHead(200,{'Content-Type':'image/png'});res.end(png);
  });
  provider.listen(0,'127.0.0.1');await once(provider,'listening');
  process.env.IMAGE_URL_TEMPLATE='http://127.0.0.1:'+provider.address().port+'/?prompt={prompt}&seed={seed}';
  server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
});
test.after(async()=>{
  for(const r of rooms.values()){clearTimeout(r.timer);r.generation?.abort();}
  server.closeAllConnections();provider.closeAllConnections();await Promise.all([new Promise(r=>server.close(r)),new Promise(r=>provider.close(r))]);
});
async function req(path,body){
  const r=await fetch(base+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return {status:r.status,data:await r.json()};
}
async function setup(mode='practice',rounds=1){
  const a=(await req('/api/rooms',{name:'甲',mode,rounds})).data;
  const path='/api/rooms/'+a.code;
  const b=(await req(path+'/join',{name:'乙'})).data;
  const act=(p,action,extra={})=>req(path+'/'+action,{token:p.token,round:1,...extra});
  const state=p=>req(path+'/state?token='+p.token).then(r=>r.data);
  return {a,b,path,act,state};
}
async function until(state,p,phase){
  for(let i=0;i<100;i++){const s=await state(p);if(s.phase===phase)return s;await new Promise(r=>setTimeout(r,30));}
  assert.fail('did not reach '+phase);
}
test('private credentials, anonymous voting, immutable submission, final scoring and restart',async()=>{
  const {a,b,path,act,state}=await setup();
  assert.equal((await req(path+'/start',{playerId:a.playerId})).status,403);
  assert.equal((await req(path+'/events?token=invalid')).status,403);
  assert.equal((await act(b,'start')).status,403);
  assert.equal((await act(a,'start')).status,200);
  let s=await state(a);assert.equal(s.phase,'prompt');assert.equal(s.scene.keywords,null);assert.equal(s.players.some(p=>'token'in p),false);
  assert.equal((await act(a,'submit',{prompt:'   '})).status,400);
  assert.equal((await act(a,'submit',{prompt:'a cat',round:0})).status,409);
  assert.equal((await act(a,'submit',{prompt:'a cat'})).status,200);
  assert.equal((await act(a,'submit',{prompt:'changed'})).status,409);
  assert.equal((await state(b)).submissions.length,0);
  await act(b,'submit',{prompt:'blue mountain'});
  s=await state(a);assert.equal(s.phase,'vote');assert.equal(s.submissions.length,2);
  assert.ok(s.submissions.every(x=>!('playerId'in x)&&!('name'in x)));
  const own=s.submissions.find(x=>x.own), other=s.submissions.find(x=>!x.own);
  assert.equal((await act(a,'vote',{entryId:own.entryId})).status,400);
  assert.equal((await act(a,'vote',{entryId:other.entryId})).status,200);
  assert.equal((await act(a,'vote',{entryId:other.entryId})).status,409);
  await act(b,'vote',{entryId:own.entryId});
  s=await state(a);assert.equal(s.phase,'finished');assert.equal(s.results.length,2);assert.ok(s.results.every(r=>r.votes===1&&r.roundPoints>=100));assert.ok(s.champions.length);
  await act(a,'reset');assert.equal((await state(a)).phase,'lobby');
});
test('image provider success: generated images served only in vote, prompts hidden',async()=>{
  const {a,b,act,state}=await setup('image');
  await act(a,'start');await act(a,'submit',{prompt:'cat'});await act(b,'submit',{prompt:'dog'});
  const s=await until(state,a,'vote');assert.equal(s.roundMode,'image');
  assert.ok(s.submissions.every(x=>x.prompt===null&&x.imageUrl));
  const image=await fetch(base+s.submissions[0].imageUrl);assert.equal(image.status,200);assert.deepEqual(Buffer.from(await image.arrayBuffer()),png);
});
test('provider failure switches whole round to text',async()=>{
  const {a,b,act,state}=await setup('image');
  await act(a,'start');await act(a,'submit',{prompt:'FAIL'});await act(b,'submit',{prompt:'dog'});
  const s=await until(state,a,'vote');assert.equal(s.roundMode,'practice');assert.ok(s.submissions.every(x=>x.imageUrl===null&&x.prompt));
});
test('host departure transfers control and removes inactive player in lobby',async()=>{
  const {a,b,act,state}=await setup();
  await act(a,'leave');const s=await state(b);assert.equal(s.hostId,b.playerId);assert.equal(s.players.length,1);
  await act(b,'add-bot');assert.equal((await act(b,'start')).status,200);
});
test('timer fills missing submissions and ends voting',async()=>{
  const {a,b,act,state}=await setup();
  await act(a,'start');await act(a,'submit',{prompt:'night'});
  const s=await until(state,a,'vote');assert.equal(s.submissions.filter(x=>!x.eligible).length,1);
  await act(b,'vote',{entryId:s.submissions.find(x=>x.own).entryId});
  assert.equal((await state(a)).phase,'finished');
});
test('invalid rounds and malformed bodies are handled',async()=>{
  const r=await req('/api/rooms',{rounds:'not a number'});assert.equal(r.data.state.roundsTotal,3);
  assert.equal((await req('/api/rooms',[])).status,400);
  const x=await fetch(base+'/api/rooms',{method:'POST',body:'{'});assert.equal(x.status,400);
});

test('SSE connection authenticates and reveals only public state',async()=>{
  const {a,path,state}=await setup();
  const response=await fetch(base+path+'/events?token='+a.token);
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type'),/text\/event-stream/);
  const reader=response.body.getReader();
  const first=Buffer.from((await reader.read()).value).toString();
  assert.match(first,/data: /);
  assert.ok(!first.includes(a.token));
  assert.equal((await state(a)).players.find(p=>p.id===a.playerId).online,true);
  await reader.cancel();
});
