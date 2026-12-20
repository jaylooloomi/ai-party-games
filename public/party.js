'use strict';
const q=id=>document.getElementById(id);
const slug=location.pathname.split('/').filter(Boolean)[1];
document.body.dataset.game=slug;
const names={'only-teammates':'只有隊友懂','disaster-press':'AI 災難記者會','craft-relay':'造物接力'};
const key='prompt-clash-party:'+slug;
const invite=new URLSearchParams(location.search).get('room');
const api='/api/party/'+encodeURIComponent(slug);
let me=null,state=null,events=null,draftKey='',lock=false,drawings=new Map();
try{me=JSON.parse(sessionStorage.getItem(key)||'null');}catch{}
if(invite&&me?.code!==invite.toUpperCase())me=null;
q('title').textContent=names[slug]||'團康房間';
q('code').value=(invite||'').toUpperCase();
function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function button(text,handler){
  const el=node('button',text,'secondary');el.type='button';el.onclick=handler;return el;
}
async function request(path,body){
  const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(data.error||'連線失敗'),{status:r.status});
  return data;
}
const address=()=>api+'/'+encodeURIComponent(me.code);
function accept(s){state=s;render();}
function connect(){
  events?.close();events=new EventSource(address()+'/events?token='+encodeURIComponent(me.token));
  events.onopen=()=>q('connection').textContent='● 已連線';
  events.onmessage=e=>{q('connection').textContent='● 已連線';accept(JSON.parse(e.data));};
  const source=events;
  events.onerror=async()=>{
    q('connection').textContent='連線中斷，正在重連…';
    try{await request(address()+'/state?token='+encodeURIComponent(me.token));}
    catch(e){if(source===events&&[403,404].includes(e.status))reset(e.message);}
    if(source.readyState===EventSource.CLOSED)setTimeout(()=>{if(source===events)connect()},2500);
  };
}
function reset(error=''){
  events?.close();events=null;sessionStorage.removeItem(key);me=null;state=null;draftKey='';
  history.replaceState(null,'',location.pathname);
  q('entry').hidden=false;q('room').hidden=true;q('problem').textContent=error;
}
function drawing(name){
  const wrap=node('div');const canvas=node('canvas');
  canvas.width=360;canvas.height=240;canvas.setAttribute('aria-label','在白色方框內畫圖');
  const ctx=canvas.getContext('2d');const model={canvas,dirty:false};drawings.set(name,model);
  const clear=()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,360,240);model.dirty=false;};
  clear();
  let drawingId=null;function point(e){const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*360/b.width,(e.clientY-b.top)*240/b.height];}
  canvas.onpointerdown=e=>{if(drawingId!==null)return;drawingId=e.pointerId;canvas.setPointerCapture(e.pointerId);const [x,y]=point(e);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.4,y+.4);ctx.lineWidth=4;ctx.lineCap='round';ctx.strokeStyle='#211938';ctx.stroke();model.dirty=true;};
  canvas.onpointermove=e=>{if(drawingId!==e.pointerId)return;ctx.lineTo(...point(e));ctx.stroke();};
  canvas.onpointerup=canvas.onpointercancel=e=>{if(drawingId===e.pointerId)drawingId=null;};
  wrap.append(canvas,button('清空畫布',clear));return wrap;
}
function field(f){
  const wrap=node('div');const label=node('label',f.label);label.htmlFor='input-'+f.name;wrap.append(label);
  if(f.type==='drawing'){wrap.append(drawing(f.name));return wrap;}
  const input=f.type==='choice'?node('select'):node('textarea');
  input.name=f.name;input.id=label.htmlFor;
  if(f.type==='choice')for(const o of f.options||[]){const option=node('option',o.label);option.value=o.value;input.append(option);}
  else {input.maxLength=f.max||120;input.rows=2;}
  wrap.append(input);return wrap;
}
async function action(kind,input){
  if(lock||state?.busy)return;lock=true;q('problem').textContent='';render();
  try{accept(await request(address()+'/'+kind,{token:me.token,stage:state.stage,input}));}
  catch(e){q('problem').textContent=e.message;}
  finally{lock=false;render();}
}
// Keep names embedded in translated instructions intact, even when they contain a UI term.
function protectName(element,prefix,suffix=''){
  const text=element.textContent;
  const player=state.players.find(p=>text.startsWith(prefix+p.name+suffix) &&
    (suffix || text===prefix+p.name));
  if(!player)return;
  const name=node('span',player.name);
  name.translate=false;
  element.replaceChildren(prefix,name,text.slice(prefix.length+player.name.length));
}
function finalResults(summary){
  if(slug==='only-teammates'){
    const {solo,scored,score}=summary;
    return {label:scored?(solo?'練習成績':'全隊成績'):'本場未計分',value:scored?score+' 分':'',won:score>0};
  }
  if(slug==='craft-relay'){
    if(summary.solo)return {label:summary.points?'合成成功':'練習結束',value:summary.points+' 分',won:summary.points>0};
    const names=summary.winners;
    return {label:names.length>1?'並列勝出隊伍':names.length?'勝出隊伍':'挑戰結束',names,won:names.length>0};
  }
  const {solo,ranking}=summary;
  if(solo)return {label:'練習結束'};
  if(!ranking.length)return {label:'本場未計分'};
  const top=ranking[0].score;
  const names=ranking.filter(p=>p.score===top).map(p=>p.name);
  return {label:names.length>1?'並列冠軍':'冠軍',names,value:top+' 分',won:true,players:true};
}
function render(){
  if(!state)return;
  q('entry').hidden=true;q('room').hidden=false;q('title').textContent=state.title;
  const people=node('p');
  for(const player of state.players){
    const name=node('span',player.name);
    name.translate=false;
    if(people.childNodes.length)people.append(' · ');
    people.append(name);
    if(player.host)people.append('（主持人）');
  }
  q('lobby').replaceChildren(node('strong','房間代號 '+state.code),people);
  const info=q('lobby');
  const share=location.origin+location.pathname+'?room='+state.code;
  info.append(button('複製邀請連結',async()=>{try{await navigator.clipboard.writeText(share);q('connection').textContent='邀請連結已複製';}catch{const copy=node('input');copy.readOnly=true;copy.value=share;copy.setAttribute('aria-label','可手動複製的邀請連結');info.append(copy);copy.focus();copy.select();q('connection').textContent='可長按複製網址，或請朋友輸入五碼房間代號';}}),document.createTextNode(' '),button('回首頁／離開',()=>{reset();location.href='/';}));
  const g=state.game; const locked=state.busy||lock;
  q('support-id').textContent='診斷編號 '+(state.trace||'尚未建立');
  const eventNames={'festival-start':'開始遊戲','room-created':'開房','player-joined':'玩家加入','action-ok':'操作完成','action-stale':'拒絕舊操作','action-rejected':'操作未完成','ai-start':'請求 AI','ai-ok':'AI 回覆','ai-failed':'AI 未完成','deadline':'到時收卷','deadline-error':'到時未能收卷'};
  const activities={start:'開始遊戲',submit:'送出',advance:'收卷／下一步',secretGuess:'AI 猜題',disasterPlan:'AI 提案',disasterOutcomes:'AI 預測結果'};
  q('support-log').replaceChildren(...(state.log||[]).slice().reverse().map(x=>{
    const line=node('li');
    const time=node('time',new Date(x.at).toTimeString().slice(0,8));
    time.dateTime=x.at;
    line.append(time,node('b',eventNames[x.event]||x.event));
    if(['ai-failed','deadline-error','action-rejected'].includes(x.event))line.dataset.warning='';
    const details=[activities[x.action||x.operation],x.status,x.ms!=null?x.ms+' ms':null].filter(Boolean);
    if(details.length)line.append(node('small',details.join(' · ')));
    return line;
  }));
  q('heading').textContent=g.heading||state.title;
  if(slug==='only-teammates')protectName(q('heading'),'等待畫手 ');
  q('detail').textContent=typeof g.detail==='string'?g.detail:'';
  const ceremony=q('ceremony');
  const ranking=g.summary?.ranking;
  const result=g.finished&&finalResults(g.summary);
  if(result&&!ceremony.hasChildNodes()){
    ceremony.append(gameStage.award(result));
    if(ranking?.length)ceremony.append(gameStage.standings(ranking));
  }else if(!result)ceremony.replaceChildren();
  q('cards').replaceChildren(...(ranking?.length?[]:g.cards||[]).map(c=>{
    const el=node('article',null,'panel');
    const title=node('h3',c.title),body=node('p',c.body);
    const player=state.players.find(p=>p.name===c.title);
    if(player)title.translate=false;
    if(slug==='craft-relay')protectName(body,'這一步由 ',' 合成。材料：');
    if(slug==='disaster-press'&&g.phase==='reveal'){
      const prefix=c.title.split(' · ')[0]+' · ';
      protectName(title,prefix);
    }
    if(slug==='only-teammates' && (player||c.image||c.title==='你的答案'))body.translate=false;
    if(slug==='disaster-press')body.dataset.plan='true';
    el.append(title,body);
    if(typeof c.image==='string'&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(c.image)){const img=node('img');img.src=c.image;img.alt='本輪畫作';el.append(img);}
    return el;
  }));
  const form=q('game-form');
  const nextKey=String(state.stage)+':'+g.phase+':'+JSON.stringify(g.fields||[]);
  if(nextKey!==draftKey){
    draftKey=nextKey;drawings=new Map();form.replaceChildren();
    if(g.canSubmit){for(const f of g.fields||[])form.append(field(f));form.append(node('button','送出'));}
  }
  form.hidden=!g.canSubmit;
  for(const e of form.querySelectorAll('button,input,select,textarea'))e.disabled=locked;
  const controls=q('controls');controls.replaceChildren();
  if(g.phase==='lobby'&&state.host){
    const b=button('開始遊戲',()=>action('start'));b.disabled=locked||state.players.length<state.minPlayers;controls.append(b);
    if(state.players.length<state.minPlayers)controls.append(node('p','至少需要 '+state.minPlayers+' 人'));
  }
  if(g.canAdvance&&state.host&&g.phase!=='lobby'&&!g.finished){const b=button(g.advanceLabel||'收卷／下一步',()=>action('advance'));b.disabled=locked;controls.append(b);}
  if(state.busy)controls.append(node('p','處理中…'));
  if(!state.aiReady&&slug!=='craft-relay')controls.append(node('p','目前未連接 AI，請看遊戲內的練習或不計分提示。'));
  if(g.finished){controls.append(button('回遊戲館',()=>{reset();location.href='/';}));}
  const cue=result?(result.won?'win':'finish'):g.phase==='reveal'?'reveal':g.phase==='lobby'?'join':'start';
  gameStage.transition([state.code,g.round,g.phase].join('/'),q('content'),cue);
}
q('game-form').onsubmit=e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));
  for(const [name,item] of drawings){if(!item.dirty){q('problem').textContent='先畫一點線索再送出';return;}data[name]=item.canvas.toDataURL('image/png');}
  gameSound('submit');
  action('submit',data);
};
q('entry-form').onsubmit=async e=>{
  e.preventDefault();if(lock)return;lock=true;q('problem').textContent='';
  const name=q('name').value,code=q('code').value.trim().toUpperCase();
  try{
    const join=e.submitter?.value==='join';
    if(join&&!/^[A-Z0-9]{5}$/.test(code))throw new Error('請輸入五碼房間代號');
    const d=await request(join?api+'/'+code+'/join':api,{name});
    me={code:d.code,token:d.token};sessionStorage.setItem(key,JSON.stringify(me));
    history.replaceState(null,'',location.pathname+'?room='+me.code);accept(d.state);connect();
  }catch(e){q('problem').textContent=e.message;}finally{lock=false;render();}
};
setInterval(()=>{
  const deadline=state?.game?.deadline;
  q('countdown').textContent=deadline?'剩下 '+Math.max(0,Math.ceil((deadline-Date.now())/1000))+' 秒':'';
},250);
if(me)connect();
