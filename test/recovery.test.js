'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {createRoomStore,TTL} = require('../lib/room-store');
const {checkAgy} = require('../tools/check-agy');
const {createQuota} = require('../lib/agy-quota');

function harness(t, extra={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'party-restart-'));
  let child,base;
  async function stop(){
    if(!child||child.exitCode!==null||child.signalCode)return;
    const done=once(child,'exit');
    child.kill();
    await done;
  }
  t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true,force:true});});
  async function restart(){
    await stop();
    const env={...process.env,NODE_ENV:'test',PC_ROOM_DIR:dir,PC_BIND:'127.0.0.1',PORT:'0',
      PROMPT_CLASH_LOG:'off',PROMPT_SECONDS:'60',PC_SCORING:'',PARTY_AI_URL:'',
      PC_IMAGE_PROVIDER:'',IMAGE_URL_TEMPLATE:'',...extra};
    child=spawn(process.execPath,[require.resolve('../server')],{env,windowsHide:true,stdio:['ignore','pipe','inherit']});
    const ready=await new Promise((resolve,reject)=>{
      child.stdout.once('data',buf=>resolve(String(buf)));
      child.once('exit',()=>reject(new Error('server exited before startup')));
      child.once('error',reject);
    });
    base='http://127.0.0.1:'+ready.match(/localhost:(\d+)/)[1];
  }
  async function req(url,data,status=200){
    const res=await fetch(base+url,data===undefined?{}:{method:'POST',body:JSON.stringify(data)});
    assert.equal(res.status,status,url.split('?')[0]);
    return res.json();
  }
  return {restart,stop,req,dir,get base(){return base;}};
}

test('an agy server starts with an empty cache without generation and respects a live cap',async t=>{
  // Even a regression cannot invoke a real CLI in this child process.
  const env={PC_IMAGE_PROVIDER:'agy',PC_AGY_WARM_SCENES:''};
  const h=harness(t,env);
  const {restart,req,dir}=h;
  env.LOCALAPPDATA=path.join(dir,'no-cli');
  env.PC_SCENE_CACHE=path.join(dir,'empty');
  env.PC_AGY_QUOTA_DIR=path.join(dir,'quota');
  const quota=createQuota({dir:env.PC_AGY_QUOTA_DIR});
  await restart();
  const a=await req('/api/rooms',{rounds:1},201);
  assert.deepEqual(a.state.imageQuota,{used:0,limit:null,retryAt:null,reason:null});
  assert.equal(fs.existsSync(env.PC_SCENE_CACHE),false);
  const room='/api/rooms/'+a.code+'/';
  const b=await req(room+'join',{name:'Guest'});
  assert.equal(b.state.imageQuota.used,undefined);
  quota.setLimit(0);
  await req(room+'start',{token:a.token});
  const state=()=>req(room+'state?token='+a.token);
  const s=await state();
  assert.equal(s.scene.generated,false);
  assert.equal(s.imageQuota.reason,'provider-daily-limit');
  const target=await fetch(h.base+s.scene.image);
  assert.equal(target.status,200);
  assert.equal(target.headers.get('content-type'),'image/jpeg');
  await target.arrayBuffer();
  for(const p of [a,b])await req(room+'submit',{token:p.token,round:1,prompt:'雨 船 湖 圖書館 地球'});
  const done=await state();
  assert.equal(done.phase,'finished');
  assert.ok(done.results.every(r=>r.imageFailure==='provider-daily-limit'&&r.roundPoints===10));
  assert.equal(quota.status().used,0);
  await restart();
  assert.equal((await state()).imageQuota.limit,0);
  assert.equal((await state()).imageQuota.used,0);
});

test('lobby and Image Duel survive real process restarts, preserving seats, timer and score',async t=>{
  const {req,restart}=harness(t);
  await restart();
  const host=await req('/api/festival',{name:'A'},201);
  const lobby='/api/festival/'+host.code+'/';
  const guest=await req(lobby+'join',{name:'B'},201);
  const a={token:host.token}, b={token:guest.token};
  await restart();
  assert.equal((await req(lobby+'state',b)).players.length,2);
  await req(lobby+'start',{...b,game:'prompt-clash'},403);
  await req(lobby+'start',{...a,game:'prompt-clash'});
  const room='/api/rooms/'+host.code+'/';
  const state=()=>req(room+'state?token='+host.token);
  const {deadline}=await state();
  await req(room+'submit',{...a,round:1,prompt:'雨 船 湖 圖書館 地球'});
  await restart();
  assert.equal((await req(lobby+'state',b)).game,'prompt-clash');
  const s=await state();
  assert.equal(s.deadline,deadline);
  assert.equal(s.players[0].submitted,true);
  assert.equal(s.players[0].online,false);
  assert.equal(s.scene.prompt,undefined);
  await req(room+'state?token=invalid',undefined,403);
  await req(room+'submit',{...a,round:1,prompt:'雨'},409);
  await req(room+'submit',{...b,round:1,prompt:'other'});
  const scored=await state();
  assert.equal(scored.players[0].score,10);
  await restart();
  assert.deepEqual((await state()).results,scored.results);
  assert.equal((await state()).players[0].score,10);
  await req(room+'next',a);
  assert.equal((await state()).round,2);
  await req(room+'leave',a);
  await req(room+'leave',b);
  await restart();
  await req(room+'state?token='+host.token,undefined,404);
});

test('a deadline that expires during downtime closes the round locally',async t=>{
  const {req,restart,stop,dir}=harness(t);
  await restart();
  const a=await req('/api/rooms',{rounds:1},201);
  const room='/api/rooms/'+a.code+'/';
  await req(room+'join',{name:'Guest'});
  await req(room+'start',{token:a.token});
  await req(room+'submit',{token:a.token,round:1,prompt:'雨 船 湖 圖書館 地球'});
  await stop();
  const store=createRoomStore(dir);
  const data=store.load('duel').get(a.code);
  data.deadline=Date.now()-1000;
  store.save('duel',data);
  await restart();
  const s=await req(room+'state?token='+a.token);
  assert.equal(s.phase,'finished');
  assert.equal(s.players[0].score,10);
  assert.equal(s.results[0].imageFailure,'server-restart');
  assert.equal(s.results[1].roundPoints,null);
});

test('all party games resume with their own stage, maps and host after a restart',async t=>{
  const {req,restart}=harness(t);
  await restart();
  async function game(slug){
    const host=await req('/api/festival',{name:'Host'},201);
    const path='/api/party/'+slug+'/'+host.code+'/';
    await req('/api/festival/'+host.code+'/start',{token:host.token,game:slug});
    return {
      state:()=>req(path+'state?token='+host.token),
      action:(cmd,stage,input)=>req(path+cmd,{token:host.token,stage,input})
    };
  }
  const craft=await game('craft-relay'),press=await game('disaster-press'),team=await game('only-teammates');
  const [a,b]=(await craft.state()).game.fields[0].options;
  await craft.action('submit',1,{a:a.value,b:b.value});
  await press.action('submit',1,{plan:'Practice'});
  await team.action('submit',1,{guess:'test'});
  const states=()=>Promise.all([craft.state(),press.state(),team.state()]);
  const before=await states();
  await restart();
  assert.deepEqual(await states(),before);
  assert.equal((await press.action('advance',1)).game.phase,'guess');
  assert.equal((await team.action('advance',2)).game.round,2);
  assert.equal((await craft.action('submit',2,{a:a.value,b:b.value})).stage,3);
});

test('interrupted image jobs keep finished bytes and settle once without retrying',async t=>{
  const png=Buffer.from([137,80,78,71,13,10,26,10,1,2,3,4]);
  let calls=0;
  const fake=http.createServer((req,res)=>{
    calls++;
    if(req.url.includes('hold'))return;
    res.writeHead(200,{'Content-Type':'image/png'});res.end(png);
  });
  await new Promise(resolve=>fake.listen(0,'127.0.0.1',resolve));
  t.after(()=>{fake.closeAllConnections();fake.close();});
  const h=harness(t,{IMAGE_URL_TEMPLATE:'http://127.0.0.1:'+fake.address().port+'/?p={prompt}'});
  await h.restart();
  const a=await h.req('/api/rooms',{rounds:1},201);
  const room='/api/rooms/'+a.code+'/';
  const b=await h.req(room+'join',{},200);
  const state=()=>h.req(room+'state?token='+a.token);
  await h.req(room+'start',{token:a.token});
  await h.req(room+'submit',{token:a.token,round:1,prompt:'雨 船 湖 圖書館 地球'});
  await h.req(room+'submit',{token:b.token,round:1,prompt:'hold'});
  for(let i=0;i<100&&(await state()).generation?.done!==1;i++)await new Promise(r=>setTimeout(r,20));
  assert.equal((await state()).generation.done,1);
  await h.restart();
  const s=await state();
  assert.equal(s.phase,'finished');
  assert.equal(s.results[1].imageFailure,'server-restart');
  assert.deepEqual(Buffer.from(await (await fetch(h.base+s.results[0].imageUrl)).arrayBuffer()),png);
  await h.restart();
  assert.equal((await state()).players[0].score,10);
  assert.equal(calls,2);
});

test('expired snapshots are pruned and partial writes are never restored',t=>{
  const {dir}=harness(t);
  const store=createRoomStore(dir);
  store.save('party',{code:'ABCDE',clients:new Set(),players:[{}],module:()=>{}});
  const file=path.join(dir,'party-ABCDE.room');
  fs.writeFileSync(file+'.tmp','partial');
  assert.equal(store.load('party').size,1);
  const expired=new Date(Date.now()-TTL-100);
  fs.utimesSync(file,expired,expired);
  assert.equal(store.load('party').size,0);
  assert.equal(fs.readdirSync(dir).length,0);
});

test('agy preflight only checks local CLI capabilities and login status',()=>{
  const calls=[];
  function run(exe,args){
    calls.push(args);
    return {status:0,stdout:'--sandbox --print-timeout --output-format --disable-slash-commands',stderr:''};
  }
  const env={LOCALAPPDATA:'fake'};
  checkAgy(run,env);
  assert.deepEqual(calls,[['--version'],['--help'],['login','--status']]);
  assert.throws(()=>checkAgy(()=>({status:1}),env),/Install/);
  assert.throws(()=>checkAgy((exe,a)=>a[0]==='login'?{status:1}:run(exe,a),env),/agy login/);
});
