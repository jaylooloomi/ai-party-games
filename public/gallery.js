'use strict';
(() => {
 const games=[
  {tag:'01 · 看圖與提示詞',title:'生圖對決',desc:'看同一張圖，用提示詞重現它。',href:'/prompt-clash'},
  {tag:'02 · 默契猜圖',title:'只有隊友懂',desc:'看同一份線索，看看人和 AI 會怎麼猜。也能和電腦隊友單人練習。',href:'/party/only-teammates'},
  {tag:'03 · 找出 AI',title:'AI 災難記者會',desc:'寫出荒謬的應變方案，猜猜哪一條是 AI 寫的，再看各方案的下場。',href:'/party/disaster-press'},
  {tag:'04 · 配方挑戰',title:'造物接力',desc:'用同樣材料，在三步內造出指定的怪東西。可以單人，也能兩隊接力。',href:'/party/craft-relay'}
 ];
 const q=id=>document.getElementById(id),deck=q('arcade-deck');
 const cards=[...deck.querySelectorAll('[data-card]')];
 let active=0,down=null,skipUntil=0;
 let initialized=false;
 function showArt(index){
   const current=q('landscape');
   const next=new Image();
   next.alt='';
   const scene=current.parentElement;
   const thumbnail=cards[index].querySelector('img').src;
   next.src=thumbnail.replace('-sm.webp','.webp');
   if(!current.src)scene.style.backgroundImage='url("'+thumbnail+'")';
   next.decode().then(()=>{
     if(active!==index||!current.isConnected)return;
     if(current.src)scene.style.backgroundImage='url("'+current.src+'")';
     next.id='landscape';
     q('landscape').replaceWith(next);
   }).catch(()=>{
     if(active!==index)return;
     scene.style.backgroundImage='url("'+thumbnail+'")';
     current.removeAttribute('src');
     current.hidden=true;
   });
 }
 function select(value){
   active=(value+games.length)%games.length;
   try{sessionStorage.setItem("festival-card",String(active));}catch{}
   for(const [i,card] of cards.entries()){
     card.setAttribute('aria-pressed',String(i===active));
   }
   showArt(active);
   if(initialized){
     gameSound([[69,76,81,86][active]]);
     gameStage.enter(document.querySelector('.selection'));
   }
   initialized=true;
   const g=games[active];
   q('arcade-tag').textContent=g.tag;q('arcade-title').textContent=g.title;q('arcade-description').textContent=g.desc;
   q('arcade-count').textContent='0'+(active+1)+' / 04';
   if(q('arcade-start'))q('arcade-start').href=g.href;
 }
 for(const [i,c] of cards.entries())c.onclick=()=>{if(Date.now()>=skipUntil)select(i);};
 q('arcade-prev').onclick=()=>select(active-1);q('arcade-next').onclick=()=>select(active+1);
 deck.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();select(e.key==='Home'?0:e.key==='End'?3:active+(e.key==='ArrowRight'?1:-1));
 };
 deck.onpointerdown=e=>{if(e.isPrimary&&e.button===0)down={id:e.pointerId,x:e.clientX,y:e.clientY};};
 document.addEventListener('pointerup',e=>{
   if(!down||down.id!==e.pointerId)return;
   const x=e.clientX-down.x,y=e.clientY-down.y;down=null;
   if(Math.abs(x)>=34&&Math.abs(x)>Math.abs(y)*1.25){skipUntil=Date.now()+350;select(active+(x<0?1:-1));}
 });
 document.addEventListener('pointercancel',()=>{down=null;});
 let saved=0;
 try{saved=Number(sessionStorage.getItem('festival-card'));}catch{}
 select(games[saved]?saved:0);
 // The static showcase shares the picker, but has no room controls or server.
 if(!q('entry'))return;
 const params=new URLSearchParams(location.search);
 const join=params.get('join')?.toUpperCase(),code=join||params.get('host');
 let me=code?JSON.parse(sessionStorage.getItem('festival:'+code)||'null'):null;
 let leaving=false,starting=false,polling=false;
 const notice=message=>q('notice').textContent=message;
 const role=host=>{
   document.querySelector('.selection').hidden=!host;
   document.querySelector('.guest-title').hidden=host;
   q('guest-title').textContent=me?'房間 '+me.code:'加入 '+join;
   q('picker').hidden=q('arcade-start').hidden=!host;
   q('start').hidden=!host||!me;
   q('bots').hidden=!host||!me;
 };
 if(join){
   role(false);
   q('name-label').textContent='加入 '+join+' · 玩家暱稱';
   q('nickname').required=true;
   q('create').textContent='加入房間';
   q('nickname').placeholder='輸入房內暱稱';
 }
 async function api(action,data={}){
   const path=action?'/'+encodeURIComponent(me?.code||code)+'/'+action:'';
   const res=await fetch('/api/festival'+path,{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({...data,token:me?.token})});
   const result=await res.json();
   if(!res.ok)throw Object.assign(new Error(result.error),{status:res.status});
   return result;
 }
 function render(s){
   if(leaving)return;
   if(s.game){
     leaving=true;
     const clash=s.game==='prompt-clash';
     const key=clash?'prompt-clash-session':'prompt-clash-party:'+s.game;
     sessionStorage.setItem(key,JSON.stringify(me));
     location.replace((clash?'/prompt-clash':'/party/'+s.game)+'?room='+s.code);
     return;
   }
   if(q('waiting').hidden)gameStage.transition(s.code,q('waiting'),'join');
   role(s.host);
   q('entry').hidden=true;q('waiting').hidden=false;
   q('number').textContent='● '+s.players.length+' 人已加入';
   q('members').replaceChildren(...s.players.map((p,i)=>{
     const el=document.createElement('li');
     const name=document.createElement('span');name.translate=!!p.bot;name.textContent=p.name;el.append(name,(i===0?' ・ 主持':p.id===s.playerId?'（你）':''));
     if(p.bot)el.className='bot';
     return el;
   }));
   const bots=s.players.filter(p=>p.bot).length;
   q('add-bot').disabled=s.players.length>=12;
   q('remove-bot').disabled=!bots;
   if(!s.host)notice('房間 '+s.code+' · 等待主持人開始遊戲');
   else if(/重新連線|Reconnecting/.test(q('notice').textContent))notice('');
   if(s.host&&!q('qr').src&&!q('qr').dataset.loading){
     q('qr').dataset.loading='1';
     api('qr').then(({qr,invite})=>{
       q('qr').src=qr;q('room-code').textContent=s.code;
       q('share').href=invite;q('invite').hidden=false;
       q('share').onclick=async e=>{
         e.preventDefault();
         try{await navigator.clipboard.writeText(invite);q('share').textContent='已複製'}
         catch{window.prompt('複製邀請連結',invite)}
       };
     }).catch(e=>{delete q('qr').dataset.loading;notice(e.message)});
   }
 }
 async function refresh(){
   if(!me||leaving||polling||starting)return;
   polling=true;
   try{render(await api('state'))}
   catch(e){
     if([403,404].includes(e.status)){
       sessionStorage.removeItem('festival:'+me.code);me=null;
       role(!join);
       q('qr').removeAttribute('src');delete q('qr').dataset.loading;
       q('entry').hidden=false;q('invite').hidden=q('waiting').hidden=q('start').hidden=true;
       notice(e.message);
     }else notice('連線中斷，正在重新連線…');
   }finally{polling=false}
 }
 q('entry').onsubmit=async e=>{
   e.preventDefault();if(me||q('create').disabled)return;
   q('create').disabled=true;
   try{
     const name=q('nickname').value.trim()||'主持人';
     const s=await api(join?'join':'',{name});
     me={name,code:s.code,playerId:s.playerId,token:s.token};
     sessionStorage.setItem('festival:'+s.code,JSON.stringify(me));
     history.replaceState(null,'','/?'+(s.host?'host':'join')+'='+s.code);
     notice('');render(s);
   }catch(e){notice(e.message)}
   finally{q('create').disabled=false}
 };
 for(const action of ['add-bot','remove-bot'])q(action).onclick=async()=>{
   if(starting||leaving||!me)return;
   q(action).disabled=true;
   try{notice('');render(await api(action))}
   catch(e){notice(e.message);q(action).disabled=false}
 };
 q('start').onclick=async()=>{
   if(starting||leaving)return;
   starting=q('start').disabled=true;
   gameSound('start');
   try{render(await api('start',{game:games[active].href.split('/').pop()}))}
   catch(e){notice(e.message);starting=q('start').disabled=false}
 };
 if(me){q('entry').hidden=true;refresh()}
 window.addEventListener('online',refresh);
 setInterval(refresh,1000);

})();
