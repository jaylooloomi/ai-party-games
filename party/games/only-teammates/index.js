'use strict';
const {randomInt}=require('node:crypto');
const title='只有隊友懂';
const minPlayers=1;
const TOTAL=3;
const PNG_PREFIX='data:image/png;base64,';
const PNG_SIG=Buffer.from([137,80,78,71,13,10,26,10]);
const PNG_END=Buffer.from([0,0,0,0,73,69,78,68,174,66,96,130]);

// Labels and finite acceptable aliases are private until the server reveals the round.
const DECK=[
  ['星期一早上','monday morning','週一早上','周一早上','星期一早晨'],
  ['珍珠奶茶','波霸奶茶','boba tea','bubble tea'],
  ['颱風假','typhoon day','typhoon holiday','台風假','颱風停班停課'],
  ['等電梯','waiting for the elevator','waiting for a lift','等待電梯','等升降機','waiting for an elevator'],
  ['忘帶鑰匙','forgot my keys','forgot keys','forgotten keys','忘記帶鑰匙','忘了帶鑰匙'],
  ['下班打卡','下班刷卡','下班簽退','clocking out'],
  ['排隊買早餐','queuing for breakfast','waiting in line for breakfast','早餐排隊','排早餐隊'],
  ['停電','blackout','斷電','power outage'],
  ['雨傘開花','inside-out umbrella','umbrella flipped inside out','雨傘翻面','雨傘被風吹翻','傘被吹翻'],
  ['找不到遙控器','lost remote','lost remote control','missing remote','遙控器不見','遙控器不見了'],
  ['吃火鍋','eating hot pot','煮火鍋','火鍋','hot pot'],
  ['捷運坐過站','missed my stop','missed stop','捷運搭過站','坐過站','搭過站']
];
// A scripted teammate for solo practice, labelled as such in the public view.
const SOLO_CLUES=new Map([
  ['星期一早上',['⏰ ☕ 💻','假期結束']],
  ['珍珠奶茶',['🧋','咬得到料']],
  ['颱風假',['🌀 🚫 🏢','不用上班']],
  ['等電梯',['🏢 ⬆️ ⬇️ 🧍','還沒到樓']],
  ['忘帶鑰匙',['🚪 🤦 🎒','門開不了']],
  ['下班打卡',['🕔 📇 🚶','確認離場']],
  ['排隊買早餐',['🌅 🧍 🧍 🍳','早起候餐']],
  ['停電',['🏠 🔌 🚫 💡','突然全黑']],
  ['雨傘開花',['🌬️ ☂️ ↷','骨架外翻']],
  ['找不到遙控器',['📺 🛋️ 🔍','不能轉台']],
  ['吃火鍋',['🥬 🥩 🍲 🥢','大家圍煮']],
  ['捷運坐過站',['🚇 📍 ➡️ 😵','要往回搭']]
]);
const normalize=value=>value.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu,'');
function fail(status,message){throw Object.assign(new Error(message),{status});}
function answer(value,label,max){
  if(typeof value!=='string')fail(400,'請填寫'+label+'。');
  const text=value.trim();
  if(!normalize(text)||Array.from(text).length>max||/[\p{Cc}\p{Cf}]/u.test(text))fail(400,label+'須為 1–'+max+' 字。');
  return text;
}
function drawing(input){
  if(typeof input!=='string'||input.length>300000||!input.startsWith(PNG_PREFIX))
    fail(400,'請畫圖後送出，圖片須為小於 300,000 字元的 PNG。');
  const encoded=input.slice(PNG_PREFIX.length);
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length%4)
    fail(400,'畫布圖片格式不正確。');
  const png=Buffer.from(encoded,'base64');
  if(png.length<45||png.toString('base64')!==encoded||
    !png.subarray(0,8).equals(PNG_SIG)||png.readUInt32BE(8)!==13||
    png.toString('ascii',12,16)!=='IHDR'||!png.subarray(-12).equals(PNG_END)||
    png.readUInt32BE(16)<1||png.readUInt32BE(16)>1024||png.readUInt32BE(20)<1||png.readUInt32BE(20)>1024)
    fail(400,'畫布圖片格式不正確，長寬限 1–1024 像素。');
  return input;
}
function shuffle(){
  const deck=DECK.slice();
  for(let i=deck.length-1;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
  return deck.slice(0,TOTAL);
}
function create(){return {phase:'lobby',round:0,deck:[],roster:[],solo:false,score:0,scored:0,current:null,history:[]};}
function begin(data){
  data.round++;
  data.current={artistId:data.roster[(data.round-1)%data.roster.length],target:data.deck[data.round-1][0],
    accepted:data.deck[data.round-1].map(normalize),drawing:null,hint:null,guesses:new Map(),outcome:null};
  if(data.solo){
    const [pictogram,hint]=SOLO_CLUES.get(data.current.target);
    data.current.artistId=null;data.current.pictogram=pictogram;data.current.hint=hint;
    data.phase='guessing';
  }else data.phase='drawing';
}
function start(data,{players}){
  if(data.phase!=='lobby')fail(409,'遊戲已經開始。');
  if(players.length<minPlayers)fail(400,'最少需要 1 位玩家。');
  data.roster=players.map(p=>p.id);data.solo=players.length===1;
  data.deck=shuffle();begin(data);
}
function submit(data,{playerId,input}){
  if(!data.roster.includes(playerId))fail(403,'本局沒有這位玩家。');
  if(!input||typeof input!=='object'||Array.isArray(input))fail(400,'提交格式不正確。');
  const current=data.current;
  if(data.phase==='drawing'){
    if(playerId!==current.artistId)fail(403,'這輪只有畫手可以提交線索。');
    const hint=answer(input.hint,'提示',4);
    const folded=normalize(hint);
    if(current.accepted.some(item=>folded.includes(item)))fail(400,'提示不能直接包含題目或同義答案。');
    current.drawing=drawing(input.image);
    current.hint=hint;data.phase='guessing';return;
  }
  if(data.phase==='guessing'){
    if(data.solo){
      const value=answer(input.guess,'答案',40);
      current.guesses.set(playerId,value);
      const right=current.accepted.includes(normalize(value));
      reveal(data,{points:right?1:0,reason:right?'你猜中了，加 1 分。':'這次沒猜中，得 0 分。'});return;
    }
    if(playerId===current.artistId)fail(403,'畫手不能猜自己的題目。');
    if(current.guesses.has(playerId))fail(409,'你已經答過這一輪。');
    current.guesses.set(playerId,answer(input.guess,'答案',40));return;
  }
  fail(409,'目前不是提交階段。');
}
function reveal(data,outcome){
  data.current.outcome=outcome;
  data.history.push({round:data.round,target:data.current.target,points:outcome.points});
  if(outcome.points!==null){data.score+=outcome.points;data.scored++;}
  data.phase='reveal';
}
async function advance(data,{ai}){
  const current=data.current;
  if(data.phase==='drawing'){
    reveal(data,{points:null,reason:'畫手沒有送出線索，這輪不計分。'});return;
  }
  if(data.phase==='guessing'){
    if(data.solo)fail(409,'請先提交你的猜測。');
    if(!current.guesses.size){
      reveal(data,{points:null,reason:'沒有隊友作答，這輪不計分。'});return;
    }
    data.phase='judging';
    const humanRight=[...current.guesses.values()].some(guess=>current.accepted.includes(normalize(guess)));
    try{
      const result=await ai('secretGuess',{image:current.drawing,hint:current.hint});
      const guess=answer(result?.guess,'AI 答案',40);
      const aiRight=current.accepted.includes(normalize(guess));
      const points=humanRight?(aiRight?1:2):0;
      const reason=humanRight?(aiRight?'隊友和 AI 都猜中，加 1 分。':'隊友猜中、AI 猜錯，加 2 分。'):'隊友沒有猜中，得 0 分。';
      reveal(data,{aiGuess:guess,humanRight,aiRight,points,reason});
    }catch{
      reveal(data,{points:null,reason:'AI 沒有完成猜題，這輪不計分。'});
    }
    return;
  }
  if(data.phase==='reveal'){
    if(data.round===TOTAL){data.phase='finished';return;}
    begin(data);return;
  }
  fail(409,'目前無法進入下一階段。');
}
const field=(name,label,max)=>({name,label,type:'text',max});
function view(data,{players,playerId}){
  const {phase,round,current,score,scored}=data;
  const info={phase,round,stage:phase+':'+round,mode:phase==='lobby'?null:data.solo?'solo':'team'};
  const name=id=>players.find(p=>p.id===id)?.name||'玩家';
  const card=(title,body,image)=>({...{title,body},...(image?{image}:{})});
  const progress='第 '+round+'／'+TOTAL+' 輪｜累積 '+score+' 分';
  if(phase==='lobby')return {...info,heading:title,detail:'單人猜預先編好的圖像線索；多人同隊挑戰 AI。每局 3 輪。'};
  if(phase==='finished')return {...info,summary:{score,scored,solo:data.solo},heading:'三輪挑戰結束',detail:(data.solo?'你':'全隊')+'累積 '+score+' 分（'+scored+'／'+TOTAL+' 輪計分）',
    cards:data.history.map(r=>card('第 '+r.round+' 輪｜'+r.target,r.points===null?'未計分':r.points+' 分')),finished:true};
  const artist=playerId===current.artistId;
  if(phase==='drawing')return {...info,heading:artist?'只有你看得到這題：'+current.target:'等待畫手 '+name(current.artistId),
    detail:progress+(artist?'。畫一張圖，加最多 4 字提示；不要寫出答案。':'。題目暫時不公開。'),
    canSubmit:artist,canAdvance:true,...(artist?{fields:[{name:'image',label:'畫圖',type:'drawing'},field('hint','4 字以內提示',4)]}:{})};
  if(data.solo){
    const clue=card('電腦隊友（預設題庫）',current.pictogram+'｜提示：'+current.hint);
    if(phase==='guessing')return {...info,heading:'猜猜電腦隊友出了什麼題',detail:progress+'。這是單人題庫，不使用 AI 判讀。',
      cards:[clue],canSubmit:data.roster.includes(playerId),fields:[field('guess','猜這一題的答案',40)]};
    const value=current.guesses.get(data.roster[0]);
    return {...info,heading:'答案：'+current.target,detail:current.outcome.reason+' '+progress,
      cards:[clue,card('你的答案',value)],canAdvance:true};
  }
  const clue=card('同一張圖、同一句提示',current.hint,current.drawing);
  if(phase==='guessing'){
    const mayGuess=!artist&&data.roster.includes(playerId)&&!current.guesses.has(playerId);
    return {...info,heading:mayGuess?'隊友請猜題':'等待主持人鎖答',detail:progress+'。已有 '+current.guesses.size+' 位隊友作答。',
      cards:[clue],canSubmit:mayGuess,canAdvance:true,...(mayGuess?{fields:[field('guess','猜這一題的答案',40)]}:{})};
  }
  if(phase==='judging')return {...info,heading:'AI 正在猜題',detail:progress,cards:[clue]};
  const {outcome}=current;
  const guesses=[...current.guesses].map(([id,guess])=>card(name(id),guess+(current.accepted.includes(normalize(guess))?'（猜中）':'')));
  return {...info,heading:'答案：'+current.target,detail:outcome.reason+' '+progress,
    cards:[...(current.drawing?[clue]:[]),...guesses,card('AI 的答案',outcome.aiGuess??'沒有可用判讀')],canAdvance:true};
}
module.exports={title,minPlayers,create,start,submit,advance,view};
