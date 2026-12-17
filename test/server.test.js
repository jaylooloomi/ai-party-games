'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
process.env.PROMPT_SECONDS='2';
process.env.GENERATE_SECONDS='2';
process.env.JUDGE_SECONDS='1';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=','base64');
const {server,rooms}=require('../server');
let base,provider,judgeMode='ok',judgeRequests=0;
test.before(async()=>{
  provider=http.createServer(async(req,res)=>{
    if(req.url==='/judge'){
      judgeRequests++;const chunks=[];for await(const c of req)chunks.push(c);
      const d=JSON.parse(Buffer.concat(chunks));
      assert.equal(d.messages[1].content.filter(x=>x.type==='image_url').length,2);
      assert.ok(d.messages[1].content[1].image_url.url.startsWith('data:image/png;base64,'));
      assert.ok(!JSON.stringify(d).includes('blue mountain'));
      const breakdown={subject:judgeMode==='invalid'?41:35,composition:25,color:18,style:8,reason:'構圖接近'};
      if(judgeMode==='slow'){setTimeout(()=>res.end(),1500).unref();return;}
      res.setHeader('content-type','application/json');res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(breakdown)}}]}));return;
    }
    if(req.url.includes('FAIL')){res.writeHead(503);return res.end();}
    res.writeHead(200,{'Content-Type':'image/png'});res.end(png);
  });
  provider.listen(0,'127.0.0.1');await once(provider,'listening');
  process.env.IMAGE_URL_TEMPLATE='http://127.0.0.1:'+provider.address().port+'/?prompt={prompt}&seed={seed}';
  process.env.JUDGE_URL='http://127.0.0.1:'+provider.address().port+'/judge';
  process.env.JUDGE_MODEL='mock-vision';
  for(const s of require('../lib/game').DECK)s.image='http://127.0.0.1:'+provider.address().port+'/reference';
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
async function setup(mode='image',rounds=1){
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
test('private credentials, immutable submission, no votes, and restart',async()=>{
  const {a,b,path,act,state}=await setup();
  assert.equal((await req(path+'/start',{playerId:a.playerId})).status,403);
  assert.equal((await req(path+'/events?token=invalid')).status,403);
  assert.equal((await act(b,'start')).status,403);
  assert.equal((await act(a,'start')).status,200);
  let s=await state(a);assert.equal(s.phase,'prompt');assert.equal(s.scene.keywords,undefined);assert.equal(s.players.some(p=>'token'in p),false);
  assert.equal((await act(a,'submit',{prompt:'   '})).status,400);
  assert.equal((await act(a,'submit',{prompt:'a cat',round:0})).status,409);
  assert.equal((await act(a,'submit',{prompt:'a cat'})).status,200);
  assert.equal((await act(a,'submit',{prompt:'changed'})).status,409);
  assert.equal((await state(b)).results.length,0);
  await act(b,'submit',{prompt:'blue mountain'});
  s=await until(state,a,'finished'); assert.equal(s.results.length,2);assert.ok(s.results.every(r=>r.judgment?.score===86));
  assert.equal((await act(a,'vote',{entryId:'fake'})).status,404);
  await act(a,'reset');assert.equal((await state(a)).phase,'lobby');
});
test('image mode sends two anonymous pictures per player and uses only validated visual scores',async()=>{
  const {a,b,act,state}=await setup('image');
  const before=judgeRequests;
  await act(a,'start');await act(a,'submit',{prompt:'blue mountain'});await act(b,'submit',{prompt:'dog'});
  const s=await until(state,a,'finished');assert.equal(s.roundMode,'image');
  assert.equal(judgeRequests-before,2);assert.ok(s.results.every(x=>x.judgment.reason==='構圖接近'&&x.roundPoints===86&&x.imageUrl));
  assert.equal(s.champions.length,2);
  const image=await fetch(base+s.results[0].imageUrl);assert.equal(image.status,200);assert.deepEqual(Buffer.from(await image.arrayBuffer()),png);
});
test('image failure makes the whole round unranked without consulting the judge',async()=>{
  const {a,b,act,state}=await setup('image');const before=judgeRequests;
  await act(a,'start');await act(a,'submit',{prompt:'FAIL'});await act(b,'submit',{prompt:'dog'});
  const s=await until(state,a,'finished');assert.equal(s.roundMode,'unranked');assert.equal(s.judgeFailure,'image-failed');
  assert.equal(judgeRequests,before);assert.ok(s.results.every(x=>x.roundPoints===null));assert.equal(s.champions.length,0);
  assert.equal(s.results.filter(x=>x.imageUrl).length,1);
  assert.deepEqual(s.diagnostics.at(-2),{scope:'prompt-clash',trace:s.diagnosticId,round:1,event:'image-complete',at:s.diagnostics.at(-2).at,count:2,ready:1,failed:1,causes:['provider-http-503']});
});
for(const mode of ['invalid','slow'])test('judge '+mode+' gives no misleading or partial score',async()=>{
  try{
    judgeMode=mode;
    const {a,b,act,state}=await setup('image');
    await act(a,'start');await act(a,'submit',{prompt:'cat'});await act(b,'submit',{prompt:'dog'});
    const s=await until(state,a,'finished');assert.equal(s.roundMode,'unranked');assert.equal(s.judgeFailure,'judge-failed');
    assert.ok(s.results.every(x=>x.judgment===null&&x.roundPoints===null&&x.imageUrl));
  }finally{judgeMode='ok';}
});
test('missing judge configuration still generates both images; text mode rejected',async()=>{
  const u=process.env.JUDGE_URL;delete process.env.JUDGE_URL;
  try {
    assert.equal((await req('/api/rooms',{name:'甲',mode:'practice'})).status,400);
    const {a,b,act,state}=await setup();
    await act(a,'start');await act(a,'submit',{prompt:'secret-only-prompt'});await act(b,'submit',{prompt:'dog'});
    const s=await until(state,a,'finished');
    assert.equal(s.roundMode,'unranked');assert.equal(s.judgeFailure,'judge-not-configured');
    assert.ok(s.results.every(x=>x.imageUrl&&!x.judgment&&x.roundPoints===null));
    assert.ok(!JSON.stringify(s.diagnostics).includes('secret-only-prompt'));
    assert.ok(!JSON.stringify(s.diagnostics).includes(a.token));
    for(const result of s.results){
      const img=await fetch(base+result.imageUrl);
      assert.equal(img.status,200);assert.deepEqual(Buffer.from(await img.arrayBuffer()),png);
    }
  }finally{process.env.JUDGE_URL=u;}
});
test('host departure transfers control and removes inactive player in lobby',async()=>{
  const {a,b,act,state}=await setup();
  await act(a,'leave');const s=await state(b);assert.equal(s.hostId,b.playerId);assert.equal(s.players.length,1);
  await act(b,'add-bot');assert.equal((await act(b,'start')).status,200);
});
test('timer completes round if a player does not submit',async()=>{
  const {a,act,state}=await setup();
  await act(a,'start');await act(a,'submit',{prompt:'night'});
  const s=await until(state,a,'finished');assert.equal(s.results.filter(x=>!x.prompt).length,1);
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
test('no submissions means no images, no judge and no winner',async()=>{
  const before=judgeRequests;
  const {a,act,state}=await setup();
  await act(a,'start');
  const s=await until(state,a,'finished');
  assert.equal(s.judgeFailure,'no-submissions');
  assert.equal(judgeRequests,before);
  assert.equal(s.champions.length,0);
  assert.ok(s.results.every(r=>!r.imageUrl&&r.roundPoints===null));
});
test('local-reference reads cannot access other paths',async()=>{
  const {fetchReference}=require('../lib/judge');
  await assert.rejects(fetchReference('/prompt-clash-assets/../index.html'),/Invalid local reference path/);
  await assert.rejects(fetchReference('/prompt-clash-assets/a.svg'),/Invalid local reference path/);
  assert.equal((await req('/prompt-clash-assets/a.svg')).status,404);
});
test('front end exposes generation and round logs without a vote or text-mode control',async()=>{
 const html=await (await fetch(base+'/prompt-clash')).text();
 assert.match(html,/AI 生圖與評分/);
 assert.match(html,/本回合紀錄/);
 assert.doesNotMatch(html,/投給此作品|id="mode"|文字練習|匿名投票/);
});
