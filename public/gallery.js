'use strict';
(() => {
 const games=[
  {tag:'01 · 看圖與提示詞',title:'生圖對決',desc:'看同一張圖，各自寫提示詞重現它，最後交給 AI 比對評分。',href:'/prompt-clash'},
  {tag:'02 · 默契猜圖',title:'只有隊友懂',desc:'看同一份線索，看看人和 AI 會怎麼猜。也能和電腦隊友單人練習。',href:'/party/only-teammates'},
  {tag:'03 · 找出 AI',title:'AI 災難記者會',desc:'寫出荒謬的應變方案，猜猜哪一條是 AI 寫的，再看各方案的下場。',href:'/party/disaster-press'},
  {tag:'04 · 配方挑戰',title:'造物接力',desc:'用同樣材料，在三步內造出指定的怪東西。可以單人，也能兩隊接力。',href:'/party/craft-relay'}
 ];
 const q=id=>document.getElementById(id),deck=q('arcade-deck');
 const cards=[...deck.querySelectorAll('[data-card]')],dots=[...q('arcade-dots').children];
 let active=0,down=null,skipUntil=0;
 function select(value){
   active=(value+games.length)%games.length;
   for(const [i,card] of cards.entries()){
     const d=(i-active+games.length)%games.length;
     card.dataset.offset=String(d===3?-1:d);
     card.setAttribute('aria-pressed',String(i===active));
     dots[i].setAttribute('aria-pressed',String(i===active));
   }
   const g=games[active];
   q('arcade-tag').textContent=g.tag;q('arcade-title').textContent=g.title;q('arcade-description').textContent=g.desc;
   q('arcade-count').textContent='0'+(active+1)+' / 04';q('arcade-start').href=g.href;
 }
 for(const [i,c] of [...cards,...dots].entries())c.onclick=()=>{if(Date.now()>=skipUntil)select(i%games.length);};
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
 select(0);
})();
