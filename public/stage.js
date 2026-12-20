'use strict';
(() => {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  };
  const sky=node('div','sky-lights');
  sky.setAttribute('aria-hidden','true');
  // Different paths and negative delays keep the sky populated on first paint.
  for(let i=0;i<30;i++){
    const spark=node('i','');
    spark.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*110+'%;'+
      '--drift:'+(Math.random()*80-40)+'px;animation-duration:'+(6+Math.random()*9)+'s;'+
      'animation-delay:-'+Math.random()*14+'s';
    sky.append(spark);
  }
  (document.querySelector('.scene')||document.body).prepend(sky);

  function enter(el){
    if(!el||reduced.matches||!el.animate)return;
    el.animate([{opacity:.35,translate:'0 10px'},{opacity:1,translate:'0 0'}],
      {duration:350,easing:'cubic-bezier(.18,.7,.24,1)'});
  }

  // Short-lived ribbons with gravity, sideways drag and independent spin.
  function celebrate(){
    if(reduced.matches||document.hidden)return;
    const layer=node('canvas','confetti');
    layer.setAttribute('aria-hidden','true');
    const ctx=layer.getContext('2d');
    if(!ctx)return;
    layer.width=innerWidth;layer.height=innerHeight;
    document.body.append(layer);
    const pieces=Array.from({length:innerWidth<700?46:94},(_,i)=>({
      x:innerWidth*(i%2?.86:.14),y:innerHeight*.58,
      vx:(i%2?-1:1)*innerWidth*(Math.random()*.62-.12),
      vy:-innerHeight*(.7+Math.random()*.85),spin:Math.random()*11+3,
      color:['#ffe69c','#ffc14d','#6ee2eb','#fff9e2','#ffa371'][i%5]
    }));
    const start=performance.now();
    function draw(now){
      const t=(now-start)/1000;
      if(t>2.65||reduced.matches||document.hidden){layer.remove();return;}
      ctx.clearRect(0,0,layer.width,layer.height);
      ctx.globalAlpha=Math.min(1,(2.65-t)*2);
      for(const p of pieces){
        ctx.save();
        ctx.translate(p.x+p.vx*(1-Math.exp(-t)),p.y+p.vy*t+layer.height*.78*t*t);
        ctx.rotate(p.spin*t);
        ctx.fillStyle=p.color;
        ctx.fillRect(-4,-2,9,4*Math.cos(p.spin*t));
        ctx.restore();
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // The emblem and all labels are separate from player-provided names.
  const emblem=`<svg viewBox="0 0 240 150" aria-hidden="true" class="award-emblem">
    <defs>
      <linearGradient id="metal"><stop stop-color="#b46a23"/><stop offset=".23" stop-color="#ffdc76"/><stop offset=".41" stop-color="#fff9cd"/><stop offset=".66" stop-color="#ffc254"/><stop offset=".88" stop-color="#ca7829"/><stop offset="1" stop-color="#ffe9a3"/></linearGradient>
      <path id="feather" d="M8 37L80 51 91 69 32 55ZM32 61L86 74 97 88 50 77ZM53 84L94 93 104 105 71 98Z"/>
    </defs>
    <g fill="url(#metal)" stroke="#ffeca7" stroke-width="1.3" stroke-linejoin="round">
      <use href="#feather"/><use href="#feather" transform="translate(240) scale(-1 1)"/>
      <path fill="none" stroke="url(#metal)" stroke-width="7" d="M88 44H65Q65 78 103 81M152 44H175Q175 78 137 81"/>
      <path d="M83 33H157Q156 83 128 93L125 110 142 119H98L115 110 112 93Q84 83 83 33Z"/>
      <path d="M79 29H161V37H79ZM97 118H143L149 127H91Z"/>
      <path fill="#11324d" d="M120 43L137 62 120 84 103 62Z"/>
      <path fill="#8af5ed" d="M120 50L123 59 131 62 123 65 120 76 117 65 109 62 117 59Z"/>
      <path d="M120 4L123 13 132 16 123 19 120 26 117 19 108 16 117 13Z"/>
    </g></svg>`;
  function award({label,names=[],value='',won=false,players=false}){
    const box=node('section','award'+(won?' victory':''));
    const heading=node('h2','award-label',label);
    if(won)box.innerHTML=emblem;
    box.append(heading);
    if(names.length){
      const list=node('div','laureates');
      for(const text of names){
        const name=node('strong','',text);
        name.translate=!players;
        list.append(name);
      }
      box.append(list);
    }
    if(value)box.append(node('div','award-value',value));
    return box;
  }

  function standings(entries,withWins=false){
    const panel=node('section','card standings');
    const table=document.createElement('table');
    const header=table.createTHead().insertRow();
    for(const label of ['排名','玩家',...(withWins?['勝場']:[]),'累計分數']){
      const th=node('th','',label);
      th.scope='col';
      header.append(th);
    }
    const body=table.createTBody();
    const ranked=[...entries].sort((a,b)=>b.score-a.score);
    let place=0;
    for(const [i,player] of ranked.entries()){
      if(i===0||ranked[i-1].score!==player.score)place=i+1;
      const row=body.insertRow();
      if(player.score>0)row.dataset.place=String(place);
      row.insertCell().append(node('span','place',place));
      const name=row.insertCell();
      name.translate=false;
      name.textContent=player.name;
      if(withWins)row.insertCell().textContent=player.wins;
      row.insertCell().append(node('b','',player.score));
    }
    panel.append(node('h3','','排行榜'),table);
    return panel;
  }

  let previous='';
  function transition(key,el,cue){
    if(previous===key)return;
    previous=key;
    enter(el);
    if(cue)window.gameSound(cue);
    if(cue==='win'||cue==='finish'){
      const award=el.querySelector('.award');
      if(award){
        if(award.getBoundingClientRect().top<0)award.scrollIntoView({block:'start'});
        if(!reduced.matches){
          award.querySelector('.award-emblem')?.animate(
            [{transform:'scale(.55) translateY(-18px)',opacity:0},{transform:'scale(1.12)',opacity:1},{transform:'scale(1)'}],
            {duration:740,easing:'ease-out'});
          el.querySelectorAll('.standings tbody tr').forEach((row,i)=>{
            row.animate([{translate:'0 8px',opacity:0},{translate:'0 0',opacity:1}],
              {delay:260+i*70,duration:340,fill:'backwards'});
          });
        }
      }
      if(cue==='win')celebrate();
    }
  }
  window.gameStage={enter,award,standings,transition};
})();
