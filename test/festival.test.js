'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {server,rooms}=require('../server');
let origin;
before(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
});
after(()=>{server.closeAllConnections();server.close()});
async function post(path,data){
  const res=await fetch(origin+'/api/festival'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
  return {status:res.status,...await res.json()};
}
test('invite has no credentials. Only the host can start once and late joins fail',async()=>{
  const host=await post('',{name:'房主'});
  const base='/'+host.code+'/';
  const player=await post(base+'join',{name:'小明',host:true});
  assert.equal(player.host,false);
  assert(!JSON.stringify(player).includes(host.token));
  assert.equal((await post(base+'join',{name:' 小明 '})).status,409);
  assert.equal((await post(base+'qr',player)).status,403);
  const ticket=await post(base+'qr',host);
  assert.equal(ticket.invite,origin+'/?join='+host.code);
  assert.match(ticket.qr,/^data:image\/png;base64,/);
  assert.equal((await post(base+'state',{token:'x'})).status,403);
  assert.equal((await post(base+'start',{...player,game:'prompt-clash'})).status,403);
  const start=()=>post(base+'start',{token:host.token,game:'prompt-clash'});
  const results=await Promise.all([start(),start()]);
  assert(results.every(r=>r.status===200&&r.game==='prompt-clash'));
  assert.equal(rooms.get(host.code).round,1);
  assert.equal((await post(base+'start',{...host,game:'craft-relay'})).game,'prompt-clash');
  assert.equal((await post(base+'join',{name:'晚到'})).status,409);
  assert.equal((await post(base+'state',player)).game,'prompt-clash');
});
test('cross-room credentials cannot launch a different room',async()=>{
  const a=await post('',{}),b=await post('',{});
  assert.equal((await post('/'+b.code+'/start',{...a,game:'craft-relay'})).status,403);
  assert.equal((await post('/'+b.code+'/start',{...b,game:'__proto__'})).status,400);
  assert.equal((await post('/'+b.code+'/start',{...b,game:'prompt-clash'})).status,409);
  assert.equal((await post('/'+b.code+'/start',{...b,game:'craft-relay'})).game,'craft-relay');
});
test('normal game never contacts a legacy provider or coding agent',async()=>{
  const original=global.fetch;
  let calls=0;
  global.fetch=()=>{calls++;throw Error('unexpected dispatch')};
  try{
    await assert.rejects(require('../lib/images').generateImage('不可信輸入','x'),{code:'provider-unavailable'});
    assert.equal(calls,0);
  }finally{global.fetch=original}
});
test('one person can add computer players in the lobby and start Prompt Clash with them',async()=>{
  const host=await post('',{name:'獨自一人'});
  const base='/'+host.code+'/';
  // Alone: Prompt Clash still needs a second player.
  assert.equal((await post(base+'start',{...host,game:'prompt-clash'})).status,409);
  const guest=await post(base+'join',{name:'路人'});
  assert.equal((await post(base+'add-bot',guest)).status,403,'only the host manages computer players');
  let s=await post(base+'add-bot',host);
  assert.equal(s.status,200);
  s=await post(base+'add-bot',host);
  assert.deepEqual(s.players.map(p=>!!p.bot),[false,false,true,true]);
  assert.ok(s.players.filter(p=>p.bot).every(p=>p.name.startsWith('🤖')));
  s=await post(base+'remove-bot',host);
  assert.deepEqual(s.players.map(p=>!!p.bot),[false,false,true]);
  assert.ok(!JSON.stringify(s).includes('"token"'),'computer players never expose a credential');
  // Remove the human guest's influence: a fresh solo room with one bot is enough to start.
  const solo=await post('',{name:'單人'});
  await post('/'+solo.code+'/add-bot',solo);
  const started=await post('/'+solo.code+'/start',{...solo,game:'prompt-clash'});
  assert.equal(started.game,'prompt-clash');
  const room=rooms.get(solo.code);
  const bot=room.players.find(p=>p.bot);
  assert.ok(bot&&bot.online,'bot joins the game as an online computer player');
  assert.ok(room.submissions.has(bot.id),'bot has already written its prompt for round 1');
  assert.equal((await post('/'+solo.code+'/add-bot',solo)).status,409,'no changes after the game started');
});
test('computer players count toward the 12-player limit and do not enter party-game rooms',async()=>{
  const host=await post('',{name:'主持'});
  const base='/'+host.code+'/';
  for(let i=0;i<11;i++)assert.equal((await post(base+'add-bot',host)).status,200);
  assert.equal((await post(base+'add-bot',host)).status,409);
  assert.equal((await post(base+'join',{name:'晚來'})).status,409);
  const s=await post(base+'start',{...host,game:'craft-relay'});
  assert.equal(s.game,'craft-relay');
  const res=await fetch(origin+'/api/party/craft-relay/'+host.code+'/state?token='+host.token);
  const state=await res.json();
  assert.equal(state.players.length,1,'party games use their own solo/AI roles instead of lobby bots');
});
test('a request without a token can never act as a computer player',async()=>{
  const host=await post('',{name:'主'});
  await post('/'+host.code+'/add-bot',host);
  for(const body of [{},{token:null},{token:''}])
    assert.equal((await post('/'+host.code+'/state',body)).status,403);
});
