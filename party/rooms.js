'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const {createIA,ready}=require('./ai');
const {TTL}=require('../lib/room-store');
const games=Object.freeze({
  'only-teammates':require('./games/only-teammates'),
  'disaster-press':require('./games/disaster-press'),
  'craft-relay':require('./games/craft-relay')
});
const WIDTH=5,ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',MAX_BODY=350000,MAX_BACKLOG=4000000;
const err=(status,message)=>Object.assign(new Error(message),{status});
function send(res,code,data){
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
async function body(req){
  const len=Number(req.headers['content-length']);
  if(len>MAX_BODY)throw err(413,'上傳資料太大');
  const chunks=[];let n=0;
  // Avoid allocating more than the cap even for chunked requests.
  for await(const c of req){n+=c.length;if(n>MAX_BODY)throw err(413,'上傳資料太大');chunks.push(c);}
  let x;try{x=JSON.parse(Buffer.concat(chunks));}catch{throw err(400,'資料格式不正確');}
  if(!x||typeof x!=='object'||Array.isArray(x))throw err(400,'資料格式不正確');
  return x;
}
function createParty({ai=createIA(),rooms=new Map(),reserved=()=>false,store}={}){
  // Keep the last completed action while a model is working. A restarted
  // process must never be stuck on a transient 'busy' screen.
  function save(r){if(!r.busy)store?.save('party',r);}
  function restore(){
    for(const [code,r] of store?.load('party')||[]){
      if(!Object.hasOwn(games,r.slug)||!r.state||r.busy)continue;
      r.module=games[r.slug];
      r.clients=new Set();
      rooms.set(code,r);
      arm(r);
    }
  }
  function newPlayer(name){
    return {id:randomBytes(9).toString('hex'),token:randomBytes(24).toString('hex'),name:typeof name==='string'&&name.trim()?Array.from(name.trim()).slice(0,20).join(''):'玩家'};
  }
  function note(r,event,fields={}){
    const entry={at:new Date().toISOString(),game:r.slug,trace:r.trace,event,phase:r.state.phase,stage:r.stage,...fields};
    r.log.push(entry);if(r.log.length>25)r.log.shift();
    if(process.env.PROMPT_CLASH_LOG!=='off')console.info(JSON.stringify(entry));
  }
  function context(r){return {players:r.players.map(({id,name})=>({id,name})),ai:async(kind,payload)=>{
    const start=Date.now();note(r,'ai-start',{operation:kind});
    try{const result=await ai(kind,payload);note(r,'ai-ok',{operation:kind,ms:Date.now()-start});return result;}
    catch(e){note(r,'ai-failed',{operation:kind,ms:Date.now()-start});throw e;}
  }};}
  function publicState(r,p){
    const ctx=context(r);const g=r.module.view(r.state,{...ctx,playerId:p.id});
    return {slug:r.slug,code:r.code,title:r.module.title,host:r.host===p.id,players:ctx.players.map(x=>({...x,host:x.id===r.host,you:x.id===p.id})),
      stage:r.stage,busy:r.busy,minPlayers:r.module.minPlayers,aiReady:ready(), trace:r.trace, log:r.log.slice(), game:g};
  }
  function broadcast(r){
    r.active=Date.now();
    for(const c of r.clients){
      // write() returning false is normal backpressure (states with drawings exceed 16 KB); only drop a client
      // whose unsent backlog keeps growing, i.e. one that has stopped reading.
      if(c.res.destroyed)continue;
      c.res.write('data: '+JSON.stringify(publicState(r,c.player))+'\n\n');
      if(c.res.writableLength>MAX_BACKLOG)c.res.destroy();
    }
  }
  function phaseStamp(r){return [r.state.phase,r.state.round,r.state.step,r.state.turn,r.state.stage].join(':');}
  function arm(r){
    clearTimeout(r.timer);
    if(r.busy||r.slug!=='disaster-press'||!['submit','guess'].includes(r.state.phase))return;
    const view=r.module.view(r.state,{...context(r),playerId:r.host});
    if(!Number.isFinite(view.deadline))return;
    r.timer=setTimeout(async()=>{
      if(r.busy||!rooms.has(r.code))return;
      const before=phaseStamp(r);r.busy=true;
      note(r,'deadline');
      try {
        const pending=r.module.advance(r.state,context(r));
        if(phaseStamp(r)!==before)broadcast(r);
        await pending;
      }catch{note(r,'deadline-error');}finally{
        const moved=phaseStamp(r)!==before;
        if(moved)r.stage++;
        r.busy=false;save(r);broadcast(r);if(moved)arm(r);
      }
    },Math.max(10,view.deadline-Date.now()+10));
    r.timer.unref();
  }
  function make(r,p){return {slug:r.slug,code:r.code,token:p.token,state:publicState(r,p)};}
  function sweep(){
    for(const [key,r] of rooms){
      if(!r.clients.size&&!r.busy&&Date.now()-r.active>TTL){
        clearTimeout(r.timer);rooms.delete(key);store?.remove('party',key);
      }
    }
  }
  function maintain(){
    sweep();
    for(const r of rooms.values()){
      if(r.clients.size)r.active=Date.now();
      if(Date.now()-r.active<60000)store?.touch('party',r.code);
    }
  }
  async function handle(req,res,url){
    if(!url.pathname.startsWith('/api/party/'))return false;
    try {
      const bits=url.pathname.split('/').filter(Boolean);
      const [,area,slug,code,cmd]=bits;
      if(area!=='party'||bits.length>5||!Object.hasOwn(games,slug))throw err(404,'找不到這款遊戲');
      const module=games[slug];
      if(!code){
        if(req.method!=='POST')throw err(405,'用 POST 開房');
        const d=await body(req);sweep();if(rooms.size>=60)throw err(503,'房間已達上限，請稍後再試');
        let k;do{k=Array.from({length:WIDTH},()=>ALPHABET[randomInt(ALPHABET.length)]).join('');}while(rooms.has(k)||reserved(k));
        const p=newPlayer(d.name),r={slug,module,code:k,host:p.id,players:[p],state:module.create(),trace:randomBytes(5).toString('hex'),log:[],clients:new Set(),stage:0,busy:false,active:Date.now()};
        rooms.set(k,r);note(r,'room-created',{players:1});save(r);send(res,201,make(r,p));return true;
      }
      const r=rooms.get(code.toUpperCase());if(!r||r.slug!==slug)throw err(404,'找不到這款遊戲的房間');
      const d=req.method==='POST'?await body(req):null;
      if(req.method==='POST'&&cmd==='join'){
        if(r.state.phase!=='lobby'||r.busy)throw err(409,'這一局已開始');
        if(r.players.length>=12)throw err(409,'房間已滿（最多 12 人）');
        const p=newPlayer(d.name);r.players.push(p);note(r,'player-joined',{players:r.players.length});save(r);broadcast(r);send(res,201,make(r,p));return true;
      }
      const p=r.players.find(x=>x.token===(d?.token??url.searchParams.get('token')));
      if(!p)throw err(403,'房間登入已失效');
      if(req.method==='GET'&&cmd==='state'){r.active=Date.now();send(res,200,publicState(r,p));return true;}
      if(req.method==='GET'&&cmd==='events'){
        if(r.clients.size>=24)throw err(429,'房間連線數過多');
        res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no','Connection':'keep-alive'});
        const c={res,player:p};r.clients.add(c);broadcast(r);
        const timer=setInterval(()=>res.write(': ping\n\n'),20000);timer.unref();
        res.once('close',()=>{clearInterval(timer);r.clients.delete(c);});return true;
      }
      if(req.method!=='POST'||!['start','submit','advance'].includes(cmd))throw err(404,'找不到操作');
      if(cmd!=='submit'&&r.host!==p.id)throw err(403,'只有主持人能操作');
      if(r.busy)throw err(409,'正在處理，請等目前動作完成');
      if(r.stage!==d.stage){note(r,'action-stale',{action:cmd});throw err(409,'目前已進入新階段，舊動作沒有送出');}
      if(cmd==='start'&&(r.state.phase!=='lobby'||r.players.length<module.minPlayers))throw err(409,'尚未達到開局條件');
      if(cmd==='submit'&&(!d.input||typeof d.input!=='object'||Array.isArray(d.input)))throw err(400,'缺少表單資料');
      const stamp=()=>phaseStamp(r);
      const before=stamp();r.busy=true;
      const start=Date.now();
      try {
        // State mutation is synchronous until the first await. Broadcast transitions such as preparing/judging.
        const pending=module[cmd](r.state,{...context(r),playerId:p.id,input:d.input});
        if(stamp()!==before)broadcast(r);
        await pending;
        note(r,'action-ok',{action:cmd,ms:Date.now()-start});
      } catch(e){note(r,'action-rejected',{action:cmd,status:e.status||500,ms:Date.now()-start});throw e;} finally {
        if(stamp()!==before)r.stage++;
        r.busy=false;save(r);broadcast(r);arm(r);
      }
      send(res,200,publicState(r,p));return true;
    }catch(e){if(!res.headersSent&&!res.destroyed)send(res,e.status||500,{error:e.status?e.message:'遊戲暫時無法處理'});return true;}
  }
  function startFestival({code,players},slug){
    sweep();
    if(rooms.size>=60||rooms.has(code)||!Object.hasOwn(games,slug))return false;
    const module=games[slug];
    const r={slug,module,code,host:players[0].id,players:players.map(p=>({...p})),state:module.create(),
      trace:randomBytes(5).toString('hex'),log:[],clients:new Set(),stage:1,busy:false,active:Date.now()};
    module.start(r.state,{...context(r),playerId:r.host});
    rooms.set(code,r);
    note(r,'festival-start',{players:players.length});
    save(r);
    arm(r);
    return true;
  }
  return {handle,rooms,startFestival,restore,maintain};
}
module.exports={createParty};
