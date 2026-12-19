'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const QRCode=require('qrcode');
const slugs=['prompt-clash','only-teammates','disaster-press','craft-relay'];
const member=name=>({name,id:randomBytes(12).toString('hex'),token:randomBytes(32).toString('hex')});
function createFestival({rooms,party,readBody,sendJson,error,startImage}) {
  const waiting=new Map();
  const occupied=code=>waiting.has(code)||rooms.has(code)||party.rooms.has(code);
  const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function snapshot(room,player){
    return {code:room.code,host:player===room.players[0],playerId:player.id,
      players:room.players.map(({id,name})=>({id,name})),game:room.game};
  }
  function sweep(){
    for(const [code,r] of waiting)if(r.active<Date.now()-3600000)waiting.delete(code);
  }
  const timer=setInterval(sweep,60000);
  timer.unref();
  async function handle(req,res,url){
    if(!url.pathname.startsWith('/api/festival'))return false;
    const reply=(status,data)=>{sendJson(res,status,data);return true};
    const fail=(status,message)=>{error(res,status,message);return true};
    if(req.method!=='POST')return fail(405,'請使用 POST');
    const data=await readBody(req);
    const match=/^\/api\/festival(?:\/([A-Z2-9]{5})\/(join|state|start|qr))?$/.exec(url.pathname);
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
      waiting.set(key,room);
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
      room.players.push(p);room.active=Date.now();
      return reply(201,{...snapshot(room,p),token:p.token});
    }
    const player=room.players.find(p=>p.token===data.token);
    if(!player)return fail(403,'房間身分失效');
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
    if(!room.game){
      if(!slugs.includes(data.game))return fail(400,'請選擇遊戲');
      if(rooms.has(code)||party.rooms.has(code))return fail(409,'房號已被使用');
      if(data.game==='prompt-clash'){
        if(room.players.length<2)return fail(409,'至少需要兩人，單人可使用下方入口');
        if(!startImage(room))return fail(503,'遊戲房已滿');
      }else if(!party.startFestival(room,data.game))return fail(503,'遊戲房已滿');
      room.game=data.game;
    }
    return reply(200,snapshot(room,player));
  }
  return {handle,reserved:code=>waiting.has(code)};
}
module.exports={createFestival};
