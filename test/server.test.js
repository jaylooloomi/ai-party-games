'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
process.env.NODE_ENV='test';
process.env.PROMPT_SECONDS='2';
process.env.GENERATE_SECONDS='2';
process.env.PROMPT_CLASH_LOG='off';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=','base64');
const {server,rooms}=require('../server');
const replies=[];
let base,provider,requests=[],judgeRequests=0;
test.before(async()=>{
  provider=http.createServer(async(req,res)=>{
    if(req.url==='/judge' && replies.length){
      const score=replies.shift();
      if(score!==null)return res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({subject:score,composition:20,color:10,style:5,reason:'match'})}}]}));
    }
    if(req.url==='/judge'){judgeRequests++;res.writeHead(500);return res.end();}
    requests.push(new URL(req.url,'http://localhost').searchParams.get('prompt'));
    if(req.url.includes('HOLD'))await new Promise(resolve=>setTimeout(resolve,150));
    if(req.url.includes('FAIL')){res.writeHead(503);return res.end();}
    res.writeHead(200,{'Content-Type':'image/png'});res.end(png);
  });
  provider.listen(0,'127.0.0.1');await once(provider,'listening');
  process.env.IMAGE_URL_TEMPLATE='http://127.0.0.1:'+provider.address().port+'/?prompt={prompt}&seed={seed}';
  process.env.JUDGE_URL='http://127.0.0.1:'+provider.address().port+'/judge';
  process.env.JUDGE_MODEL='mock-vision';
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
  s=await until(state,a,'finished'); assert.equal(s.results.length,2);assert.ok(s.results.every(r=>r.roundPoints===0));
  assert.equal((await act(a,'vote',{entryId:'fake'})).status,404);
  await act(a,'reset');assert.equal((await state(a)).phase,'lobby');
});
test('two images from submitted prompts, exact text rank, hidden answers',async()=>{
  const {a,b,act,state}=await setup();
  const before=requests.length;
  await act(a,'start');
  const scene=rooms.get(a.code).scene;
  const labels=scene.keywords.map(g=>g[0]);
  const prompts=[labels.slice(0,9).join('、'),labels.join('、')];
  const initial=await state(a);
  assert.equal((await fetch(base+initial.scene.image)).status,200);
  assert.equal((await act(a,'submit',{round:initial.round,prompt:prompts[0]})).status,200);
  const hidden=await state(b);
  assert.equal(hidden.scene.title,'原圖');
  assert.ok(!JSON.stringify(hidden).includes(scene.id));
  for(const label of labels)assert.ok(!JSON.stringify(hidden).includes(label));
  assert.equal((await act(b,'submit',{round:hidden.round,prompt:prompts[1]})).status,200);
  const result=await until(state,b,'finished');
  assert.equal(result.roundMode,'prompt');
  assert.deepEqual(requests.slice(before).sort(),prompts.sort());
  assert.equal(judgeRequests,0);
  assert.deepEqual(result.results.map(x=>x.roundPoints),[100,90]);
  assert.deepEqual(result.results[1].misses,[labels[9]]);
  assert.deepEqual(result.results[0].hits,labels);
  assert.deepEqual(result.champions,[{name:'乙',score:100}]);
  for(const entry of result.results){
    const image=await fetch(base+entry.imageUrl);
    assert.deepEqual(Buffer.from(await image.arrayBuffer()),png);
  }
  assert.ok(!JSON.stringify(result.diagnostics).includes(prompts[0]));
  assert.ok(!JSON.stringify(result.diagnostics).includes(a.token));
});
test('a failed render can win by text without an image URL',async()=>{
  const {a,b,act,state}=await setup();
  await act(a,'start');
  const prompt=rooms.get(a.code).scene.keywords[0][0]+' FAIL';
  await act(a,'submit',{prompt});await act(b,'submit',{prompt:'dog'});
  const s=await until(state,a,'finished');
  const [winner,other]=s.results;
  assert.equal(winner.roundPoints,10);
  assert.equal(winner.imageStatus,'failed');
  assert.equal(winner.imageUrl,null);
  assert.ok(winner.winner && other.imageUrl);
  assert.equal(judgeRequests,0);
  assert.deepEqual(s.diagnostics.at(-2).causes,['provider-http-503']);
});
test('without judge configuration submitted zeros count and invalid modes fail',async()=>{
  delete process.env.JUDGE_URL;
  assert.equal((await req('/api/rooms',{mode:'practice'})).status,400);
  const {a,b,act,state}=await setup();
  await act(a,'start');await act(a,'submit',{prompt:'dog'});await act(b,'submit',{prompt:'cat'});
  const s=await until(state,a,'finished');
  assert.ok(s.results.every(x=>x.roundPoints===0 && x.imageUrl && x.misses.length===10));
  assert.equal(s.champions.length,0);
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
  assert.equal(s.roundFailure,'no-submissions');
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
 assert.match(html,/文字命中計分/);
 assert.match(html,/本回合紀錄/);
 assert.match(html,/<section class="journal" id="round-log">/);
 assert.doesNotMatch(html,/<details|<summary/);
 assert.doesNotMatch(html,/投給此作品|id="mode"|文字練習|匿名投票/);
});

test('result cards show exact fractions, hits, misses and render failure safely',()=>{
  const html=require('node:fs').readFileSync('public/index.html','utf8');
  const script=html.split('<script>')[1].split('</script>')[0];
  new Function(script);
  const card=require('node:vm').runInNewContext([
    script.match(/const esc=.*$/m)[0],
    script.slice(script.indexOf('function resultCard'),script.indexOf('function leaderboard')),
    'resultCard'
  ].join('\n'));
  for(const roundPoints of [0,10,50,90,100]){
    const out=card({roundPoints,hits:Array(roundPoints/10).fill('甲'),misses:['乙'],imageStatus:'failed',prompt:'<script>'});
    assert.ok(out.includes(roundPoints/10+'/10 · '+roundPoints+' 分'));
    assert.match(out,roundPoints?/命中 · 甲/:/命中 · 無/);assert.match(out,/未命中 · 乙/);
    assert.match(out,/生圖失敗/);assert.doesNotMatch(out,/<img|<script>/);
  }
});

test('generating phase hides both players and tied hits share first place',async()=>{
  const {a,b,act,state}=await setup();
  await act(a,'start');
  const label=rooms.get(a.code).scene.keywords[0][0];
  await act(a,'submit',{prompt:label+' HOLD'});
  await act(b,'submit',{prompt:label});
  const pending=await state(a);
  assert.equal(pending.phase,'generating');
  assert.deepEqual(pending.results,[]);
  assert.ok(pending.players.every(p=>p.score===0));
  assert.ok(!JSON.stringify(pending).includes(label));
  const final=await until(state,b,'finished');
  assert.equal(final.champions.length,2);
  assert.ok(final.results.every(r=>r.winner && r.roundPoints===10));
});

test('vision mode ranks images and discards partial results on judge failure',async t=>{
  const saved={...process.env};
  t.after(()=>{process.env=saved;});
  process.env.PC_SCORING='vision';
  delete process.env.JUDGE_LOCAL_URL;
  process.env.JUDGE_MODEL='mock';
  process.env.JUDGE_URL='http://127.0.0.1:'+provider.address().port+'/judge';
  process.env.IMAGE_URL_TEMPLATE='http://127.0.0.1:'+provider.address().port+'/?prompt={prompt}&seed={seed}';
  for(const second of [40,null]){
    replies.push(10,second);
    const {a,b,act,state}=await setup();
    await act(a,'start');
    await act(a,'submit',{prompt:'abc'});
    await act(b,'submit',{prompt:'xyz'});
    const s=await until(state,a,'finished');
    assert.equal(s.roundMode,second?'vision':'prompt');
    assert.deepEqual(s.results.map(r=>r.roundPoints),second?[75,45]:[0,0]);
    assert.equal(s.results[0].judgment?.reason,second?'match':undefined);
  }
});
