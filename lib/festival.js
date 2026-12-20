'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const QRCode=require('qrcode');
const {TTL}=require('./room-store');
const slugs=['prompt-clash','only-teammates','disaster-press','craft-relay'];
const member=name=>({name,id:randomBytes(12).toString('hex'),token:randomBytes(32).toString('hex')});
// Computer players have no token, so nobody can act as them; they are marked online for Prompt Clash.
const BOT_NAMES=['小P','阿提示','生圖俠','關鍵字王','像素君','夢境師'];
const bot=n=>({name:'🤖 '+BOT_NAMES[n%BOT_NAMES.length]+(n>=BOT_NAMES.length?' '+(Math.floor(n/BOT_NAMES.length)+1):''),
  id:randomBytes(12).toString('hex'),bot:true,online:true});
function createFestival({rooms,party,readBody,sendJson,error,startImage,store}) {
  const waiting=new Map();
  const save=room=>store?.save('lobby',room);
  function restore(){
    for(const [code,r] of store?.load('lobby')||[]){
      // A restart can fall between writing the game and marking its lobby started.
      const game=rooms.get(code)||party.rooms.get(code);
      if(game && game.players.some(p=>p.id===r.players[0].id))r.game=game.slug||'prompt-clash';
      else if(r.game||game){store.remove('lobby',code);continue;}
      waiting.set(code,r);
    }
  }
  const occupied=code=>waiting.has(code)||rooms.has(code)||party.rooms.has(code);
  const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function snapshot(room,player){
    return {code:room.code,host:player===room.players[0],playerId:player.id,
      players:room.players.map(({id,name,bot})=>({id,name,...(bot?{bot:true}:{})})),game:room.game};
  }
  function sweep(){
    for(const [code,r] of waiting)if(r.active<Date.now()-TTL){
      waiting.delete(code);store?.remove('lobby',code);
    }
  }
  const timer=setInterval(sweep,60000);
  timer.unref();
  async function handle(req,res,url){
    if(!url.pathname.startsWith('/api/festival'))return false;
    const reply=(status,data)=>{sendJson(res,status,data);return true};
    const fail=(status,message)=>{error(res,status,message);return true};
    if(req.method!=='POST')return fail(405,'請使用 POST');
    const data=await readBody(req);
    const match=/^\/api\/festival(?:\/([A-Z2-9]{5})\/(join|state|start|qr|add-bot|remove-bot))?$/.exec(url.pathname);
    if(!match)return fail(404,'找不到房間');
    const [,code,action]=match;
    const name=typeof data.name==='string'?Array.from(data.name.trim()).slice(0,20).join(''):'';
    if(!code){
      sweep();
      if(waiting.size>=60)return fail(503,'房間已滿');
      let key;
      do{key=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('')}while(occupied(key));
      const host=member(name||'主持人');
      const room={code:key,players:[host],active:Date.now(),game:null};
      waiting.set(key,room);save(room);
      return reply(201,{...snapshot(room,host),token:host.token});
    }
    const room=waiting.get(code);
    if(!room)return fail(404,'房間已關閉');
    if(action==='join'){
      if(room.game)return fail(409,'遊戲已開始');
      if(!name)return fail(400,'請輸入暱稱');
      if(room.players.length>=12)return fail(409,'房間已滿');
      if(room.players.some(p=>p.name===name))return fail(409,'暱稱已有人使用');
      const p=member(name);
      room.players.push(p);room.active=Date.now();save(room);
      return reply(201,{...snapshot(room,p),token:p.token});
    }
    // Computer players have no token; a missing token must never match one of them.
    const player=typeof data.token==='string'&&data.token?room.players.find(p=>!p.bot&&p.token===data.token):null;
    if(!player)return fail(403,'房間身分失效');
    if(!room.touched||Date.now()-room.touched>=60000){
      room.touched=Date.now();store?.touch('lobby',code);
    }
    room.active=Date.now();
    if(action==='state')return reply(200,snapshot(room,player));
    if(player!==room.players[0])return fail(403,'只有主持人可以操作');
    if(action==='qr'){
      // Encode only the browser's own origin and the public join code.
      let origin;
      try{origin=new URL(req.headers.origin)}catch{return fail(400,'缺少來源')}
      if(!['http:','https:'].includes(origin.protocol)||origin.host!==req.headers.host)return fail(400,'來源不符');
      const invite=origin.origin+'/?join='+code;
      return reply(200,{invite,qr:await QRCode.toDataURL(invite,{margin:4,scale:8,errorCorrectionLevel:'M'})});
    }
    if(action==='add-bot'||action==='remove-bot'){
      if(room.game)return fail(409,'遊戲已開始');
      if(action==='add-bot'){
        if(room.players.length>=12)return fail(409,'房間已滿');
        room.players.push(bot(room.players.filter(p=>p.bot).length));
      }else{
        const i=room.players.map(p=>!!p.bot).lastIndexOf(true);
        if(i>0)room.players.splice(i,1);
      }
      save(room);
      return reply(200,snapshot(room,player));
    }
    if(!room.game){
      if(!slugs.includes(data.game))return fail(400,'請選擇遊戲');
      if(rooms.has(code)||party.rooms.has(code))return fail(409,'房號已被使用');
      if(data.game==='prompt-clash'){
        if(room.players.length<2)return fail(409,'至少需要兩位玩家，可以按「＋ 電腦」加入電腦玩家');
        if(!startImage(room))return fail(503,'遊戲房已滿');
      }else if(!party.startFestival({...room,players:room.players.filter(p=>!p.bot)},data.game))return fail(503,'遊戲房已滿');
      room.game=data.game;save(room);
    }
    return reply(200,snapshot(room,player));
  }
  return {handle,restore,reserved:code=>waiting.has(code)};
}
module.exports={createFestival};
