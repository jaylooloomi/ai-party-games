'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DECK, botPrompt, shuffledDeck } = require('./lib/game');
const { generateImage, classicRound } = require('./lib/images');
const {classicPreviewEnabled}=require('./lib/classic-pacing');
const { createParty } = require('./party/rooms');
const { configuration, fetchReference, judgeImage, readLocalReference } = require('./lib/judge');

function int(value, fallback, min, max) {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}
const PORT = int(process.env.PORT, 3000, 0, 65535);
const PROMPT_SECONDS = int(process.env.PROMPT_SECONDS, 90, 1, 600);
const JUDGE_SECONDS = int(process.env.JUDGE_SECONDS, 45, 1, 120);
const CLASSIC_PREVIEW=classicPreviewEnabled();
const LEGACY_PLAYER_LIMIT=CLASSIC_PREVIEW?2:12;
const GENERATE_SECONDS = int(process.env.GENERATE_SECONDS,45,1,120);
const MAX_ROOMS = int(process.env.MAX_ROOMS, 30, 1, 1000);
const rooms = new Map();
const id = () => crypto.randomBytes(12).toString('hex');
const token = () => crypto.randomBytes(32).toString('hex');
const name = (value, fallback) => typeof value === 'string' && value.trim() ? value.trim().slice(0, 20) : fallback;
const newPlayer = (value, bot = false) => ({ id: id(), token: token(), name: name(value, '玩家'), bot, score: 0, wins: 0, online: bot });
const humans = room => room.players.filter(p => !p.bot && !p.left);
const auth = (room, value) => typeof value === 'string' && room.players.find(p => !p.bot && !p.left && p.token === value);
function roomCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code;
  do { code = Array.from({length:5}, () => chars[crypto.randomInt(chars.length)]).join(''); } while (rooms.has(code));
  return code;
}
function newRoom(body) {
  const host = newPlayer(name(body.name, '房主'));
  const room = { code: roomCode(), trace:crypto.randomBytes(5).toString('hex'), hostId: host.id, players: [host], phase: 'lobby', roundsTotal: int(body.rounds, 3, 1, DECK.length),
    roundMode: null, round: 0, deck: [], scene: null,
    submissions: new Map(), results: [], judgeFailure: null, rankedRounds: 0, deadline: null, timer: null, generation: null,
    clients: new Set(), lastActive: Date.now(), diagnostics: [] };
  rooms.set(room.code, room);
  return {room, player:host};
}
function publicState(room, viewer) {
  const scored = ['scored', 'finished'].includes(room.phase);
  const rank = [...room.players].sort((a,b) => b.score-a.score || b.wins-a.wins);
  return {
    code: room.code, diagnosticId:room.trace, hostId: room.hostId, phase: room.phase, round: room.round, roundsTotal: room.roundsTotal,
    deadline: room.deadline, serverNow: Date.now(), roundMode: room.roundMode, judgeFailure:room.judgeFailure,
    diagnostics: room.diagnostics, judgeConfigured: Boolean(configuration()),
    generation: room.phase === 'generating' ? {done: [...room.submissions.values()].filter(s=>s.prompt && s.status !== 'pending').length, total: [...room.submissions.values()].filter(s=>s.prompt).length} : null,
    players: room.players.map(p => ({id:p.id,name:p.name,bot:p.bot,score:p.score,wins:p.wins,online:p.online,left:!!p.left,submitted:room.submissions.has(p.id)})),
    scene: room.scene ? {title:scored ? room.scene.title : '原圖', image:room.scene.image} : null,
    results: scored ? room.results : [],
    champions: room.phase==='finished' && room.rankedRounds ? rank.filter(p=>p.score===rank[0].score).map(p=>({name:p.name,score:p.score})) : [],
  };
}
function imagePath(room, s) { return '/api/rooms/'+room.code+'/image/'+s.entryId; }
function broadcast(room) {
  room.lastActive = Date.now();
  for (const client of room.clients) {
    if (client.res.destroyed || !client.res.write('data: '+JSON.stringify(publicState(room,client.player))+'\n\n')) {
      client.res.destroy();
    }
  }
}
function record(room,event,{count,ready,failed,causes}={}) {
  // All callers use fixed event names; no IDs, URL, body, prompt, media, auth, or exception text.
  const entry={scope:'prompt-clash',trace:room.trace,round:room.round,event,at:new Date().toISOString()};
  if(count!==undefined)entry.count=count;
  if(ready!==undefined)entry.ready=ready;
  if(failed!==undefined)entry.failed=failed;
  if(causes?.length)entry.causes=causes;
  room.diagnostics.push(entry);
  if(room.diagnostics.length>16)room.diagnostics.shift();
  if(process.env.PROMPT_CLASH_LOG !== 'off')console.info(JSON.stringify(entry));
}
function stopTimer(room) { clearTimeout(room.timer); room.deadline = null; }
function setTimer(room, seconds, fn) {
  stopTimer(room); room.deadline = Date.now()+seconds*1000;
  room.timer = setTimeout(fn, seconds*1000); room.timer.unref();
}
function startRound(room) {
  room.round++; room.scene = room.deck[room.round-1]; room.submissions.clear();
  room.results = []; room.diagnostics = []; room.judgeFailure = null; room.roundMode = null; room.phase='prompt';
  record(room,'prompt-open',{count:room.players.length});
  for (const p of room.players) if (p.bot) submit(room,p,botPrompt(room.scene));
  setTimer(room,PROMPT_SECONDS,()=>void reveal(room)); broadcast(room);
}
function submit(room,player,prompt) {
  room.submissions.set(player.id,{entryId:id(),prompt,status:prompt?'pending':'skipped',image:null});
}
async function reveal(room) {
  if (room.phase!=='prompt') return;
  stopTimer(room);
  for (const p of room.players) if (!room.submissions.has(p.id)) submit(room,p,'');
  const entries = [...room.submissions.values()].filter(s=>s.prompt);
  if (!entries.length) return settle(room,'unranked','no-submissions');
  room.phase='generating';
  record(room,'image-start',{count:entries.length});
  const generation=new AbortController(); room.generation=generation;
  // Queue cooldown and Retry-After are not charged against an individual request.
  // Classic uses a bounded request timeout only once each queued attempt starts.
  const logAttempt=(event,e)=>{
    if(process.env.PROMPT_CLASH_LOG!=='off')console.info(JSON.stringify({scope:'prompt-clash',trace:room.trace,round:room.round,event,...e}));
  };
  const paced=CLASSIC_PREVIEW?classicRound({attemptTimeoutMs:GENERATE_SECONDS*1000,
    reportStart:e=>logAttempt('classic-attempt-start',e),
    report:e=>logAttempt('classic-attempt-finish',e)}):null;
  if(!paced)setTimer(room,GENERATE_SECONDS,()=>generation.abort());
  broadcast(room);
  await Promise.all(entries.map(async s=>{
    try {s.image=await generateImage(s.prompt,room.code+room.round+s.entryId,generation.signal,paced);s.status='ready';}
    catch(e){s.status='failed';s.failure=/^(?:generation-timeout|provider-[a-z-]+|provider-http-[1-5][0-9]{2})$/.test(e?.code||'')?e.code:'provider-error';}
    if(room.generation===generation)broadcast(room);
  }));
  if(room.generation!==generation)return;
  stopTimer(room);
  const ready=entries.filter(s=>s.image).length;
  record(room,'image-complete',{count:entries.length,ready,failed:entries.length-ready,causes:[...new Set(entries.filter(s=>s.failure).map(s=>s.failure))]});
  if(ready!==entries.length)return settle(room,'unranked','image-failed');
  const config=configuration();
  if (!config) return settle(room,'unranked','judge-not-configured');

  room.phase='judging';
  record(room,'judge-start',{count:entries.length});
  const judging=new AbortController(); room.generation=judging;
  setTimer(room,JUDGE_SECONDS,()=>judging.abort());broadcast(room);
  let stage='reference-failed';
  try {
    const reference=await fetchReference(room.scene.image,judging.signal);
    stage='judge-failed';
    const judgments=new Array(entries.length);
    let next=0;
    // Limit concurrent provider requests per round. A single failure invalidates all scores.
    await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{
      while(next<entries.length && !judging.signal.aborted){
        const i=next++;
        try{judgments[i]=await judgeImage(config,reference,entries[i].image,judging.signal);}
        catch(e){judging.abort();throw e;}
      }
    }));
    if(judging.signal.aborted)throw new Error('Judging aborted');
    if(room.generation!==judging)return;
    entries.forEach((s,i)=>s.judgment=judgments[i]);
    settle(room,'image');
  } catch {
    if(room.generation===judging)settle(room,'unranked',stage);
  }
}
function settle(room,mode,reason=null){
  stopTimer(room); room.generation=null; room.roundMode=mode; room.judgeFailure=reason;
  record(room,reason||'judge-complete',{count:[...room.submissions.values()].filter(s=>s.prompt).length});
  room.results=[...room.submissions].map(([pid,s])=>({
    playerId:pid,name:room.players.find(p=>p.id===pid).name,
    prompt:s.prompt, imageStatus:s.status,
    imageUrl:s.image?imagePath(room,s):null,judgment:s.judgment||null,
    roundPoints: mode==='image'?(s.judgment?.score??null):null,
    winner:false
  })).sort((a,b)=>(b.roundPoints??-1)-(a.roundPoints??-1));
  const best=room.results[0]?.roundPoints;
  if(mode!=='unranked' && room.results.some(r=>r.prompt)) room.rankedRounds++;
  for(const r of room.results){
    const p=room.players.find(x=>x.id===r.playerId);
    if(r.roundPoints!==null)p.score+=r.roundPoints;
    r.winner=r.roundPoints>0 && r.roundPoints===best;
    if(r.winner)p.wins++;
  }
  room.phase=room.round>=room.roundsTotal?'finished':'scored';broadcast(room);
}
function reset(room) {
  stopTimer(room); room.generation?.abort(); room.generation=null; room.phase='lobby'; room.round=0; room.scene=null;
  room.submissions.clear(); room.diagnostics=[]; room.results=[]; room.judgeFailure=null; room.rankedRounds=0; room.roundMode=null;
  room.players=room.players.filter(p=>!p.left);for(const p of room.players){p.score=0;p.wins=0;} broadcast(room);
}
function sendJson(res,status,obj) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));
}
function error(res,status,message){return sendJson(res,status,{error:message});}
async function readBody(req) {
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>16384)throw Object.assign(new Error('請求過大'),{status:413});chunks.push(chunk);}
  let data;
  try { data=JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { throw Object.assign(new Error('JSON 格式錯誤'),{status:400}); }
  if(!data || typeof data!=='object'|| Array.isArray(data)) throw Object.assign(new Error('JSON 必須是物件'),{status:400});
  return data;
}
function result(room,p){return {code:room.code,playerId:p.id,token:p.token,state:publicState(room,p)};}
const assetNames={'/party.css':['party.css','text/css; charset=utf-8'],'/party.js':['party.js','text/javascript; charset=utf-8'],'/gallery.css':['gallery.css','text/css; charset=utf-8'],'/gallery.js':['gallery.js','text/javascript; charset=utf-8']};
const party=createParty();
const indexHtml=fs.readFileSync(path.join(__dirname,'public/index.html'));
const galleryHtml=fs.readFileSync(path.join(__dirname,'public/gallery.html'));
const referenceCredits=fs.readFileSync(path.join(__dirname,'public/reference-credits.html'));
const researchHtml=fs.readFileSync(path.join(__dirname,'public/party-research.html'));
const partyHtml=fs.readFileSync(path.join(__dirname,'public/party.html'));
const partyAssets=Object.fromEntries(Object.entries(assetNames).map(([route,[file,type]])=>[route,{type,bytes:fs.readFileSync(path.join(__dirname,'public',file))}]));
function html(res,bytes){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(bytes);}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  try {
    const url=new URL(req.url,'http://localhost');const parts=url.pathname.split('/').filter(Boolean);
    if(await party.handle(req,res,url))return;
    if(req.method==='GET'){
      if(url.pathname==='/')return html(res,url.searchParams.has('room')?indexHtml:galleryHtml);
      if(url.pathname==='/party-research')return html(res,researchHtml);
      if(['/prompt-clash','/index.html'].includes(url.pathname))return html(res,indexHtml);
      if(/^\/party\/(only-teammates|disaster-press|craft-relay)$/.test(url.pathname))return html(res,partyHtml);
      if(url.pathname==='/reference-credits')return html(res,referenceCredits);
      if(/^\/arcade-art\/(01|02|03|04)\.webp$/.test(url.pathname)){
        const item=path.join(__dirname,'public','arcade-art',path.posix.basename(url.pathname));
        if(!fs.existsSync(item))return error(res,404,'遊戲卡尚未準備好');
        res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600'});return res.end(fs.readFileSync(item));
      }
      if(url.pathname.startsWith('/prompt-clash-assets/')){
        try{
          const ref=await readLocalReference(url.pathname);
          if(!ref)return error(res,404,'找不到題圖');
          res.writeHead(200,{'Content-Type':ref.type,'Cache-Control':'public, max-age=3600'});return res.end(ref.bytes);
        }catch{return error(res,404,'找不到題圖');}
      }
      const asset=Object.hasOwn(partyAssets,url.pathname)?partyAssets[url.pathname]:null;
      if(asset){res.writeHead(200,{'Content-Type':asset.type,'Cache-Control':'no-store'});return res.end(asset.bytes);}
    }
    if(req.method==='GET'&&url.pathname==='/healthz')return sendJson(res,200,{ok:true});
    if(req.method==='POST'&&url.pathname==='/api/rooms'){
      const body=await readBody(req);if(body.mode!==undefined&&body.mode!=='image')return error(res,400,'Prompt Clash 只支援生圖與 AI 評分');if(rooms.size>=MAX_ROOMS)return error(res,503,'房間數已達上限');
      const {room,player}=newRoom(body);return sendJson(res,201,result(room,player));
    }
    if(parts[0]!=='api'||parts[1]!=='rooms'||!parts[2])return error(res,404,'找不到頁面');
    const room=rooms.get(parts[2].toUpperCase());
    if(!room)return error(res,404,'找不到這個房間代碼');
    const action=parts[3];
    if(req.method==='GET'&&action==='image'){
      if(!['scored','finished'].includes(room.phase))return error(res,404,'圖片不存在');
      const s=[...room.submissions.values()].find(s=>s.entryId===parts[4]);
      if(!s?.image)return error(res,404,'圖片不存在');
      res.writeHead(200,{'Content-Type':s.image.type,'Cache-Control':'private, max-age=3600'});return res.end(s.image.bytes);
    }
    if(req.method==='GET'&&['state','events'].includes(action)){
      const player=auth(room,url.searchParams.get('token'));
      if(!player)return error(res,403,'房間登入已失效');
      if(action==='state')return sendJson(res,200,publicState(room,player));
      if(room.clients.size>=24)return error(res,429,'連線數過多');
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform',Connection:'keep-alive','X-Accel-Buffering':'no'});
      const client={res,player};room.clients.add(client);player.online=true;broadcast(room);
      const ping=setInterval(()=>res.write(': ping\n\n'),20000);ping.unref();
      res.once('close',()=>{clearInterval(ping);room.clients.delete(client);player.online=[...room.clients].some(c=>c.player.id===player.id);broadcast(room);});
      return;
    }
    if(req.method!=='POST')return error(res,405,'不支援此方法');
    const body=await readBody(req);
    if(action==='join'){
      if(room.phase!=='lobby')return error(res,409,'遊戲已經開始，等下一局');
      if(room.players.length>=LEGACY_PLAYER_LIMIT)return error(res,409,CLASSIC_PREVIEW?'免費試玩每房限 2 位玩家（含機器人）':'房間已滿（最多 12 人）');
      const p=newPlayer(body.name);room.players.push(p);broadcast(room);return sendJson(res,200,result(room,p));
    }
    const me=auth(room,body.token);
    if(!me)return error(res,403,'你不在這個房間裡');
    const host=me.id===room.hostId;
    if(action==='add-bot'||action==='remove-bot'){
      if(!host||room.phase!=='lobby')return error(res,403,'只有房主能在大廳管理機器人');
      if(action==='add-bot'){
        if(room.players.length>=LEGACY_PLAYER_LIMIT)return error(res,409,CLASSIC_PREVIEW?'免費試玩每房限 2 位玩家（含機器人）':'房間已滿');
        const names=['小P','阿提示','生圖俠','關鍵字王','像素君','夢境師'];
        room.players.push(newPlayer('🤖 '+names[room.players.filter(p=>p.bot).length%names.length],true));
      }else{const i=room.players.map(p=>p.bot).lastIndexOf(true);if(i>=0)room.players.splice(i,1);}
      broadcast(room);
    }else if(action==='start'){
      if(!host||room.phase!=='lobby')return error(res,403,'只有房主能開始');
      if(room.players.length<2)return error(res,409,'至少 2 位玩家（可以加機器人）');
      room.deck=shuffledDeck();startRound(room);
    }else if(action==='submit'){
      if(room.phase!=='prompt'||body.round!==room.round||Date.now()>=room.deadline)return error(res,409,'本回合已結束');
      if(room.submissions.has(me.id))return error(res,409,'已送出 Prompt');
      if(typeof body.prompt!=='string'||!body.prompt.trim()||body.prompt.length>500)return error(res,400,'請輸入 1–500 字 Prompt');
      submit(room,me,body.prompt.trim());broadcast(room);
      if(humans(room).every(p=>room.submissions.has(p.id)))void reveal(room);
    }else if(action==='next'){
      if(!host||room.phase!=='scored')return error(res,403,'只有房主能進下一回合');
      startRound(room);
    }else if(action==='reset'){
      if(!host||room.phase!=='finished')return error(res,403,'只能在遊戲結束後重開');reset(room);
    }else if(action==='leave'){
      if(room.phase==='lobby')room.players=room.players.filter(p=>p.id!==me.id);
      else { me.left=true; me.online=false; }
      for(const c of room.clients)if(c.player.id===me.id){room.clients.delete(c);c.res.end();}
      if(!humans(room).length){stopTimer(room);room.generation?.abort();room.generation=null;rooms.delete(room.code);}
      else {
        if(host)room.hostId=humans(room)[0].id;broadcast(room);
        if(room.phase==='prompt'&&humans(room).every(p=>room.submissions.has(p.id)))void reveal(room);
      }
    }else return error(res,404,'找不到操作');
    return sendJson(res,200,{ok:true});
  }catch(e){if(!res.headersSent&&!res.destroyed)return error(res,e.status||500,e.status?e.message:'伺服器發生錯誤');if(!res.destroyed)res.end();}
});
const cleanup=setInterval(()=>{for(const [code,room] of rooms){if(!room.clients.size&&Date.now()-room.lastActive>3600000){stopTimer(room);room.generation?.abort();room.generation=null;rooms.delete(code);}}},60000);cleanup.unref();
if(require.main===module)server.listen(PORT,()=>console.log('Prompt Clash running at http://localhost:'+PORT));
module.exports={server,rooms};
