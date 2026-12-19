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
