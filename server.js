'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { scorePrompt, botPrompt, shuffledDeck, settleRound, shuffle } = require('./lib/game');
const { generateImage } = require('./lib/images');
const { createParty } = require('./party/rooms');

function int(value, fallback, min, max) {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}
const PORT = int(process.env.PORT, 3000, 0, 65535);
const PROMPT_SECONDS = int(process.env.PROMPT_SECONDS, 90, 1, 600);
const VOTE_SECONDS = int(process.env.VOTE_SECONDS, 45, 1, 600);
const GENERATE_SECONDS = int(process.env.GENERATE_SECONDS, 45, 1, 120);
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
  const room = { code: roomCode(), hostId: host.id, players: [host], phase: 'lobby', roundsTotal: int(body.rounds, 3, 1, 10),
    mode: body.mode === 'practice' ? 'practice' : 'image', roundMode: null, round: 0, deck: [], scene: null,
    submissions: new Map(), votes: new Map(), results: [], order: [], deadline: null, timer: null, generation: null,
    clients: new Set(), lastActive: Date.now() };
  rooms.set(room.code, room);
  return {room, player:host};
}
function publicState(room, viewer) {
  const scored = ['scored', 'finished'].includes(room.phase);
  const voting = room.phase === 'vote';
  const rank = [...room.players].sort((a,b) => b.score-a.score || b.wins-a.wins);
  return {
    code: room.code, hostId: room.hostId, phase: room.phase, round: room.round, roundsTotal: room.roundsTotal,
    deadline: room.deadline, serverNow: Date.now(), mode: room.mode, roundMode: room.roundMode,
    generation: room.phase === 'generating' ? {done: [...room.submissions.values()].filter(s=>s.status !== 'pending').length, total: room.submissions.size} : null,
    players: room.players.map(p => ({id:p.id,name:p.name,bot:p.bot,score:p.score,wins:p.wins,online:p.online,left:!!p.left,submitted:room.submissions.has(p.id),voted:room.votes.has(p.id)})),
    scene: room.scene ? {title:scored ? room.scene.title : '原圖', image:room.scene.image, keywords:scored ? room.scene.keywords.map(g=>g[0]) : null} : null,
    submissions: voting ? room.order.map((pid,i) => {
      const s = room.submissions.get(pid);
      return { entryId:s.entryId, label:'作品 '+String.fromCharCode(65+i), own:pid===viewer.id,
        prompt:room.roundMode==='practice' ? s.prompt : null,
        imageUrl: room.roundMode==='image' && s.image ? imagePath(room,s) : null,
        eligible: Boolean(s.prompt) };
    }) : [],
    myVote: room.submissions.get(room.votes.get(viewer.id))?.entryId || null,
    results: scored ? room.results : [],
    champions: room.phase==='finished' ? rank.filter(p=>p.score===rank[0].score).map(p=>({name:p.name,score:p.score})) : [],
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
function stopTimer(room) { clearTimeout(room.timer); room.deadline = null; }
function setTimer(room, seconds, fn) {
  stopTimer(room); room.deadline = Date.now()+seconds*1000;
  room.timer = setTimeout(fn, seconds*1000); room.timer.unref();
}
function startRound(room) {
  room.round++; room.scene = room.deck[room.round-1]; room.submissions.clear(); room.votes.clear();
  room.results = []; room.order = []; room.roundMode = null; room.phase='prompt';
  for (const p of room.players) if (p.bot) submit(room,p,botPrompt(room.scene));
  setTimer(room,PROMPT_SECONDS,()=>void reveal(room)); broadcast(room);
}
function submit(room,player,prompt) {
  const { score,hits } = scorePrompt(prompt,room.scene);
  room.submissions.set(player.id,{entryId:id(),prompt,promptScore:score,hits,status:prompt?'pending':'skipped',image:null});
}
async function reveal(room) {
  if (room.phase!=='prompt') return;
  stopTimer(room);
  for (const p of room.players) if (!room.submissions.has(p.id)) submit(room,p,'');
  room.order = shuffle([...room.submissions.keys()]);
  const entries = [...room.submissions.values()].filter(s=>s.prompt);
  if (room.mode==='image' && entries.length) {
    room.phase='generating';
    const generation = new AbortController(); room.generation = generation;
    setTimer(room,GENERATE_SECONDS,()=>generation.abort());
    broadcast(room);
    await Promise.all(entries.map(async s=>{
      try { s.image = await generateImage(s.prompt,room.code+room.round+s.entryId,generation.signal); s.status='ready'; }
      catch { s.status='failed'; }
      if(room.generation===generation) broadcast(room);
    }));
    if(room.generation!==generation || room.phase!=='generating') return;
    room.generation=null;
    room.roundMode = entries.every(s=>s.image) ? 'image' : 'practice';
    if(room.roundMode==='practice') for(const s of entries) s.image=null;
  } else room.roundMode='practice';
  room.phase='vote';
  for(const bot of room.players.filter(p=>p.bot)) {
    const candidates=shuffle(room.order.filter(pid=>pid!==bot.id && room.submissions.get(pid).prompt));
    // No claim of image analysis: bots rank keyword matches, with randomized ties.
    candidates.sort((a,b)=>room.submissions.get(b).promptScore-room.submissions.get(a).promptScore);
    if(candidates.length) room.votes.set(bot.id,candidates[0]);
  }
  setTimer(room,VOTE_SECONDS,()=>settle(room)); broadcast(room); maybeSettle(room);
}
function maybeSettle(room) {
  if(room.phase!=='vote') return;
  if(humans(room).every(p=>room.votes.has(p.id) || !room.order.some(pid=>pid!==p.id && room.submissions.get(pid).prompt))) settle(room);
}
function settle(room) {
  if(room.phase!=='vote') return;
  stopTimer(room);
  const entries=[...room.submissions].map(([pid,s])=>({
    playerId:pid, name:room.players.find(p=>p.id===pid).name, prompt:s.prompt, promptScore:s.promptScore, hits:s.hits,
    imageUrl:room.roundMode==='image' && s.image ? imagePath(room,s):null, votes:[...room.votes.values()].filter(v=>v===pid).length
  }));
  room.results=settleRound(entries);
  for(const r of room.results){const p=room.players.find(p=>p.id===r.playerId);p.score+=r.roundPoints;if(r.winner)p.wins++;}
  room.phase=room.round>=room.roundsTotal?'finished':'scored'; broadcast(room);
}
function reset(room) {
  stopTimer(room); room.generation?.abort(); room.generation=null; room.phase='lobby'; room.round=0; room.scene=null;
  room.submissions.clear(); room.votes.clear(); room.results=[]; room.order=[]; room.roundMode=null;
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
const assetNames={'/party.css':['party.css','text/css; charset=utf-8'],'/party.js':['party.js','text/javascript; charset=utf-8']};
const party=createParty();
const indexHtml=fs.readFileSync(path.join(__dirname,'public/index.html'));
const galleryHtml=fs.readFileSync(path.join(__dirname,'public/gallery.html'));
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
      const asset=Object.hasOwn(partyAssets,url.pathname)?partyAssets[url.pathname]:null;
      if(asset){res.writeHead(200,{'Content-Type':asset.type,'Cache-Control':'no-store'});return res.end(asset.bytes);}
    }
    if(req.method==='GET'&&url.pathname==='/healthz')return sendJson(res,200,{ok:true});
    if(req.method==='POST'&&url.pathname==='/api/rooms'){
      const body=await readBody(req);if(rooms.size>=MAX_ROOMS)return error(res,503,'房間數已達上限');
      const {room,player}=newRoom(body);return sendJson(res,201,result(room,player));
    }
    if(parts[0]!=='api'||parts[1]!=='rooms'||!parts[2])return error(res,404,'找不到頁面');
    const room=rooms.get(parts[2].toUpperCase());
    if(!room)return error(res,404,'找不到這個房間代碼');
    const action=parts[3];
    if(req.method==='GET'&&action==='image'){
      if(!['vote','scored','finished'].includes(room.phase)||room.roundMode!=='image')return error(res,404,'圖片不存在');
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
      if(room.players.length>=12)return error(res,409,'房間已滿（最多 12 人）');
      const p=newPlayer(body.name);room.players.push(p);broadcast(room);return sendJson(res,200,result(room,p));
    }
    const me=auth(room,body.token);
    if(!me)return error(res,403,'你不在這個房間裡');
    const host=me.id===room.hostId;
    if(action==='add-bot'||action==='remove-bot'){
      if(!host||room.phase!=='lobby')return error(res,403,'只有房主能在大廳管理機器人');
      if(action==='add-bot'){
        if(room.players.length>=12)return error(res,409,'房間已滿');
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
    }else if(action==='vote'){
      if(room.phase!=='vote'||body.round!==room.round||Date.now()>=room.deadline)return error(res,409,'本回合投票已結束');
      if(room.votes.has(me.id))return error(res,409,'已投票');
      const target=[...room.submissions].find(([pid,s])=>s.entryId===body.entryId&&s.prompt&&pid!==me.id);
      if(!target)return error(res,400,'無法投給此作品');
      room.votes.set(me.id,target[0]);broadcast(room);maybeSettle(room);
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
        maybeSettle(room);
      }
    }else return error(res,404,'找不到操作');
    return sendJson(res,200,{ok:true});
  }catch(e){if(!res.headersSent&&!res.destroyed)return error(res,e.status||500,e.status?e.message:'伺服器發生錯誤');if(!res.destroyed)res.end();}
});
const cleanup=setInterval(()=>{for(const [code,room] of rooms){if(!room.clients.size&&Date.now()-room.lastActive>3600000){stopTimer(room);room.generation?.abort();room.generation=null;rooms.delete(code);}}},60000);cleanup.unref();
if(require.main===module)server.listen(PORT,()=>console.log('Prompt Clash running at http://localhost:'+PORT));
module.exports={server,rooms};
