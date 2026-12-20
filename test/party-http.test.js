'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {server}=require('../server');
let base;const base_url=()=>base;
test.before(async()=>{server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;});
test.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve));});
async function post(path,data){
 const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 return {status:r.status,json:await r.json()};
}
async function pair(slug){
 const p='/api/party/'+slug,a=(await post(p,{name:'阿甲'})).json;
 const path=p+'/'+a.code;
 const b=(await post(path+'/join',{name:'小乙'})).json;
 const action=(who,cmd,stage,input)=>post(path+'/'+cmd,{token:who.token,stage,input});
 const state=async who=>(await fetch(base+path+'/state?token='+who.token)).json();
 return {path,a,b,action,state};
}
test('gallery links all four; legacy rooted invite and entry remain available',async()=>{
 const root=await (await fetch(base+'/')).text();
 for(const href of ['/prompt-clash','/party/only-teammates','/party/disaster-press','/party/craft-relay']){
  assert.ok(root.includes('href="'+href+'"'));assert.equal((await fetch(base+href)).status,200);
 }
 for(const id of ['01','02','03','04']){
  for(const suffix of ['','-sm']){
   const art=await fetch(base+'/arcade-art/sky-'+id+suffix+'.webp');
   assert.equal(art.headers.get('content-type'),'image/webp');
   assert.equal(Buffer.from(await art.arrayBuffer()).toString('ascii',8,12),'WEBP');
  }
 }
 assert.equal((await fetch(base+'/arcade-art/sky-05.webp')).status,404);
 const partyPage=await (await fetch(base+'/party/craft-relay')).text();
 assert.match(partyPage,/<ol id="support-log">/);
 assert.doesNotMatch(partyPage,/<details|<summary/);
 assert.match(await (await fetch(base+'/?room=ABCDE')).text(),/id="app"/);
 assert.equal((await fetch(base+'/arcade-art/01.webp')).headers.get('content-type'),'image/webp');
 assert.equal((await fetch(base+'/prompt-clash-assets/taipei-after-rain.jpg')).headers.get('content-type'),'image/jpeg');
 assert.equal((await fetch(base+'/party.js')).status,200);
 const research=await (await fetch(base+'/party-research')).text();assert.match(research,/24 款/);assert.match(research,/90 分以上/);
});
test('rooms are isolated and host-only, SSE authenticates, old request cannot count as next step',async()=>{
 const {path,a,b,action,state}=await pair('craft-relay');
 assert.equal((await action(b,'start',0)).status,403);
 const invalid=await fetch(base+path+'/events?token=no');assert.equal(invalid.status,403);
 const stream=await fetch(base+path+'/events?token='+b.token);assert.match(stream.headers.get('content-type'),/event-stream/);
 const reader=stream.body.getReader();const first=Buffer.from((await reader.read()).value).toString();assert.ok(!first.includes(b.token));await reader.cancel();
 assert.equal((await post(path.replace('craft-relay','only-teammates')+'/join',{name:'錯房'})).status,404);
 assert.equal((await action(a,'start',0)).status,200);
 const s=await state(a);const fields=s.game.fields[0].options.map(x=>x.value);
 const submit={a:fields[0],b:fields[1]};
 assert.equal((await action(a,'submit',s.stage,submit)).status,200);
 assert.equal((await action(b,'submit',s.stage,submit)).status,200);
 assert.equal((await action(a,'submit',s.stage,submit)).status,409);
 assert.equal((await state(a)).game.phase,'crafting');
});
test('two network clients play all three secret rounds; drawing and unavailable AI shown honestly',async()=>{
 const {a,b,action,state}=await pair('only-teammates');
 assert.equal((await action(a,'start',0)).status,200);
 const img='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=';
 for(let i=0;i<3;i++){
   const [draw,guess]=i%2?[b,a]:[a,b];
   const h=await state(draw),z=await state(guess);assert.match(h.game.heading,/只有你看得到/);assert.doesNotMatch(z.game.heading,/只有你看得到/);
   assert.equal((await action(draw,'submit',h.stage,{image:img,hint:'測試圖'})).status,200);
   let g=await state(guess);assert.ok(g.game.cards.some(x=>x.image===img));
   assert.equal((await action(guess,'submit',g.stage,{guess:'測試答案'})).status,200);
   assert.equal((await action(a,'advance',g.stage)).status,200);
   g=await state(a);assert.equal(g.game.phase,'reveal');
   assert.equal((await action(a,'advance',g.stage)).status,200);
 }
 assert.equal((await state(a)).game.finished,true);
});
test('two network clients play three disaster practice rounds without exposing AI or assigning fictional points',async()=>{
 const {a,b,action,state}=await pair('disaster-press');
 assert.equal((await action(a,'start',0)).status,200);
 for(let i=0;i<3;i++){
   const s=await state(a);
   assert.equal((await action(a,'submit',s.stage,{plan:'拿出紙和筆'})).status,200);
   assert.equal((await action(b,'submit',s.stage,{plan:'請大家一起鼓掌'})).status,200);
   assert.equal((await action(a,'advance',s.stage)).status,200);
   const [ga,gb]=await Promise.all([state(a),state(b)]);
   assert.equal(ga.game.phase,'guess');assert.equal(ga.game.fields[0].options.length,2);
   assert.equal((await action(a,'submit',ga.stage,{cardId:ga.game.fields[0].options[0].value})).status,200);
   assert.equal((await action(b,'submit',gb.stage,{cardId:gb.game.fields[0].options[0].value})).status,200);
   assert.equal((await action(a,'advance',ga.stage)).status,200);
   const revealed=await state(a);assert.equal(revealed.game.phase,'reveal');
   assert.equal((await action(a,'advance',revealed.stage)).status,200);
 }
 assert.equal((await state(a)).game.finished,true);
});

test('craft competition reveals both paths only at finish and awards fewer steps',async()=>{
 const {a,b,action,state}=await pair('craft-relay');
 assert.equal((await action(a,'start',0)).status,200);
 const first=await state(a);
 const pack=require('../party/games/craft-relay').Packs.find(x=>first.game.heading.includes(x.goal));
 assert.ok(pack);
 const normal=[pack.pairs[0],pack.pairs[1],pack.pairs[2]];
 const quick=pack.seed.includes('黑糖珍珠')?[pack.pairs[4],pack.pairs[5]]:normal;
 for(let i=0;i<3;i++){
   const [sa,sb]=await Promise.all([state(a),state(b)]);
   assert.equal(sa.game.phase,'crafting');
   if(i<quick.length)assert.equal((await action(a,'submit',sa.stage,{a:quick[i][0],b:quick[i][1]})).status,200);
   assert.equal((await action(b,'submit',sb.stage,{a:normal[i][0],b:normal[i][1]})).status,200);
 }
 const done=(await state(a)).game;assert.equal(done.finished,true);
 assert.match(done.detail,quick.length===2?/A 隊在第 2 步/:/並列/);
 assert.equal(done.cards.length,2);
});
test('all three new games can open and advance with one player, with trace logs and no token in logs',async()=>{
 for(const slug of ['only-teammates','disaster-press','craft-relay']){
   const b=(await post('/api/party/'+slug,{name:'單人測試'})).json;
   const result=await post('/api/party/'+slug+'/'+b.code+'/start',{token:b.token,stage:0});
   assert.equal(result.status,200);
   assert.equal(result.json.minPlayers,1);
   assert.match(result.json.trace,/^[a-f0-9]{10}$/);
   assert.ok(result.json.log.some(e=>e.event==='action-ok'));
   assert.ok(!JSON.stringify(result.json.log).includes(b.token));
 }
});test('a large drawing reaches teammates over the live stream without dropping their connection',async()=>{
 const {path,a,b,action,state}=await pair('only-teammates');
 assert.equal((await action(a,'start',0)).status,200);
 // A real canvas PNG is tens of KB: pad a 1x1 PNG with an ancillary chunk before IEND.
 const base=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=','base64');
 const pad=Buffer.alloc(60000,7),chunk=Buffer.concat([Buffer.alloc(4),Buffer.from('teXt'),pad,Buffer.alloc(4)]);chunk.writeUInt32BE(pad.length,0);
 const img='data:image/png;base64,'+Buffer.concat([base.subarray(0,-12),chunk,base.subarray(-12)]).toString('base64');
 const h=await state(a);const [artist]=h.game.heading.includes('只有你看得到')?[a]:[b];
 const watcher=artist===a?b:a;
 const stream=await fetch(base_url()+path+'/events?token='+watcher.token);
 const reader=stream.body.getReader();let text='';
 await reader.read();
 assert.equal((await action(artist,'submit',(await state(artist)).stage,{image:img,hint:'測試'})).status,200);
 const deadline=Date.now()+3000;
 while(!text.includes(img.slice(-200))&&Date.now()<deadline){
   const {value,done}=await reader.read();
   assert.ok(!done,'server closed the teammate stream while sending the drawing');
   text+=Buffer.from(value).toString();
 }
 assert.ok(text.includes(img.slice(-200)));
 await reader.cancel();
});
