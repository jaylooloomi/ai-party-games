'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createSceneCache}=require('../lib/scenes');

const deck=[{id:'a',prompt:'甲'},{id:'b',prompt:'乙'},{id:'c',prompt:'丙'}];

test('warms missing scenes one at a time, saves them, and reloads from disk without regenerating',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pc-scenes-'));
  const calls=[];let running=0,peak=0;
  const generate=async prompt=>{
    calls.push(prompt);running++;peak=Math.max(peak,running);
    await new Promise(r=>setTimeout(r,10));running--;
    if(prompt==='乙')throw Object.assign(new Error('x'),{code:'provider-failed'});
    return {bytes:Buffer.from('img-'+prompt),type:prompt==='甲'?'image/png':'image/jpeg'};
  };
  const logs=[];
  const cache=createSceneCache({dir,deck,generate,log:(...a)=>logs.push(a.join(' '))});
  assert.equal(cache.get('a'),null);
  await cache.warm();
  assert.deepEqual(calls,['甲','乙','丙']);
  assert.equal(peak,1);
  assert.equal(cache.get('a').type,'image/png');
  assert.equal(cache.get('b'),null,'a failed scene falls back to the photo');
  assert.equal(cache.get('c').type,'image/jpeg');
  assert.ok(logs.some(l=>l.startsWith('scene-failed b')));
  assert.ok(fs.existsSync(path.join(dir,'a.png'))&&fs.existsSync(path.join(dir,'c.jpg')));
  // A restart loads saved images and only retries the missing one.
  const again=[];
  const reloaded=createSceneCache({dir,deck,generate:async p=>{again.push(p);return {bytes:Buffer.from('n'),type:'image/png'};}});
  assert.equal(reloaded.size(),2);
  await reloaded.warm();
  assert.deepEqual(again,['乙']);
});

test('the reference prompt is hidden while writing and revealed with the result',async()=>{
  process.env.PROMPT_CLASH_LOG='off';
  const {server}=require('../server');
  const {DECK}=require('../lib/game');
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const host='http://127.0.0.1:'+server.address().port;
  const post=async(u,b)=>(await fetch(host+u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).json();
  try{
    const a=await post('/api/rooms',{name:'甲',rounds:1});
    const base='/api/rooms/'+a.code;
    await post(base+'/add-bot',{token:a.token});
    await post(base+'/start',{token:a.token});
    const state=async()=>(await fetch(host+base+'/state?token='+a.token)).json();
    let s=await state();
    assert.equal(s.phase,'prompt');
    assert.equal(s.scene.prompt,undefined);
    for(const d of DECK)assert.ok(!JSON.stringify(s).includes(d.prompt),'no reference prompt leaks before the reveal');
    assert.ok(s.players.find(p=>p.bot).submitted,'computer player shows as submitted');
    assert.equal(s.players.find(p=>!p.bot).submitted,false);
    await post(base+'/submit',{round:s.round,token:a.token,prompt:'雨夜的巷子'});
    for(let i=0;i<50&&!['scored','finished'].includes((s=await state()).phase);i++)await new Promise(r=>setTimeout(r,100));
    assert.ok(['scored','finished'].includes(s.phase));
    const scene=DECK.find(d=>d.title===s.scene.title);
    assert.equal(s.scene.prompt,scene.prompt);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('computer players are scored but never sent to image generation',async()=>{
  process.env.PROMPT_CLASH_LOG='off';
  const {server}=require('../server');
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const host='http://127.0.0.1:'+server.address().port;
  const post=async(u,b)=>(await fetch(host+u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).json();
  try{
    const a=await post('/api/rooms',{name:'甲',rounds:1});
    const base='/api/rooms/'+a.code;
    await post(base+'/add-bot',{token:a.token});await post(base+'/add-bot',{token:a.token});
    await post(base+'/start',{token:a.token});
    const state=async()=>(await fetch(host+base+'/state?token='+a.token)).json();
    let s=await state();
    await post(base+'/submit',{round:s.round,token:a.token,prompt:'雨夜的巷子'});
    for(let i=0;i<50&&!['scored','finished'].includes((s=await state()).phase);i++)await new Promise(r=>setTimeout(r,100));
    const bots=s.results.filter(r=>r.name.startsWith('🤖'));
    assert.equal(bots.length,2);
    for(const r of bots){assert.equal(r.imageStatus,'no-image');assert.equal(r.imageUrl,null);assert.equal(typeof r.roundPoints,'number');}
    assert.notEqual(s.results.find(r=>r.name==='甲').imageStatus,'no-image');
    assert.equal(s.diagnostics.find(d=>d.event==='image-start').count,1,'only the person is sent to image generation');
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
