'use strict';
const { randomBytes, randomInt } = require('node:crypto');
const title='AI 災難記者會', minPlayers=1, MAX_ROUNDS=3, MAX_PLAN=120;
const DECK=[
  { situation:'會議室的麥克風只會發出鴨叫。你還有三分鐘要主持開場，怎麼辦？', script:'請大家一起拍手，把鴨叫排進開場節拍，接著用白板說明議程。' },
  { situation:'辦公室的咖啡機突然只會吐出爆米花。今天的茶水區要怎麼照常開張？', script:'把咖啡改成自備，把爆米花裝小杯，茶水區臨時換成電影院風格。' },
  { situation:'團康的獎盃不見了，現場只剩一顆超大的鳳梨。你要怎麼頒獎？', script:'幫鳳梨戴上紙皇冠，頒獎時把它舉起來，拍完照後再分給大家。' },
  { situation:'舞台的自動字幕把每句話都變成菜名，你要怎麼介紹下一位表演者？', script:'請表演者挑一道菜當代號，主持人用手寫板展示他的真名和表演內容。' },
  { situation:'尾牙的倒數畫面停在「還有 999 秒」。沒辦法重開螢幕，怎麼讓大家一起倒數？', script:'請兩桌輪流舉數字牌，最後請全場一起喊三、二、一。' }
];
// In solo offline practice, each pair has one authored answer to a concrete clue.
const SOLO_PRACTICE=[
  {clue:'哪一案讓觀眾一起拍手配合鴨叫？', decoy:'先放出預先錄好的議程，再請同事把發言重點寫在白板。'},
  {clue:'哪一案把服務點改成電影院風格？', decoy:'把爆米花分成小包外帶，桌上放飲水機和自備咖啡的提示牌。'},
  {clue:'哪一案要幫鳳梨戴紙皇冠？', decoy:'把鳳梨放進金色紙袋當獎品，請獲獎者拿著紙卡一起拍照。'},
  {clue:'哪一案讓表演者自己選一道菜當代號？', decoy:'把菜名字幕關掉，主持人用字卡依次介紹表演者與節目。'},
  {clue:'哪一案安排兩桌輪流舉數字牌？', decoy:'關掉投影，請主持人帶著全場拍手倒數，再用手電筒提示最後一秒。'}
];
const id=()=>randomBytes(12).toString('hex');
function shuffled(list) {
  const copy=[...list];
  for (let i=copy.length-1;i>0;i--) { const j=randomInt(i+1); [copy[i],copy[j]]=[copy[j],copy[i]]; }
  return copy;
}
function clock(ctx){return typeof ctx?.now === 'function' ? ctx.now():Date.now();}
function clean(value,limit) {
  if(typeof value!=='string')return '';
  const s=value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/\s+/g,' ').trim();
  return [...s].length>0&&[...s].length<=limit?s:'';
}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]/gu,'');
const active=(d,ctx)=>new Set(ctx.players.map(({id})=>id).filter(id=>d.roster.has(id)));
function need(ok,msg) {if(!ok) throw Object.assign(new Error(msg),{status:409});}
function create(){
  return { phase:'lobby',round:0,deck:[],roster:new Map(),scores:new Map(),roundCount:0,roundData:null,solo:false,practiceTries:0,practiceCorrect:0 };
}
function begin(d,ctx){
  const item=d.deck[d.round];
  d.round++; d.phase='submit';
  d.roundData={item,plans:new Map(),votes:new Map(),cards:[],outcomes:new Map(),practice:null,storyFallback:false,deadline:d.solo?null:clock(ctx)+30_000};
}
function start(d,ctx){
  need(d.phase==='lobby','活動已經開始。');
  need(Array.isArray(ctx.players)&&ctx.players.length>=minPlayers&&ctx.players.length<=12,'需要 1–12 位參加者。');
  d.solo=ctx.players.length===1;
  d.roster=new Map(ctx.players.map(p=>[p.id,p.name]));
  d.scores=new Map(ctx.players.map(p=>[p.id,0]));
  d.deck=shuffled(DECK).slice(0,MAX_ROUNDS);
  begin(d,ctx);
}
function submit(d,ctx){
  const {playerId,input}=ctx,r=d.roundData;
  need(d.roster.has(playerId)&&active(d,ctx).has(playerId),'本回合不能參加。');
  if(d.phase==='submit'){
    need(d.solo||clock(ctx)<r.deadline,'交稿時間已到。');
    need(!r.plans.has(playerId),'已提交過方案。');
    const plan=clean(input?.plan,MAX_PLAN);
    need(plan&&norm(plan),'請填寫 1–120 字的方案。');
    r.plans.set(playerId,{id:id(),authorId:playerId,plan});
  }else if(d.phase==='guess'){
    need(d.solo||clock(ctx)<r.deadline,'猜題時間已到。');
    need(!r.votes.has(playerId),'已送出選擇。');
    const card=r.cards.find(c=>c.id===input?.cardId);
    need(card&&card.authorId!==playerId,'請選別人的方案。');
    r.votes.set(playerId,card.id);
  }else throw Object.assign(new Error('現在不能送出。'),{status:409});
}
function ready(d,ctx) {
  const ids=[...active(d,ctx)], r=d.roundData;
  if(d.solo){
    const playerId=d.roster.keys().next().value;
    return (d.phase==='submit'&&r.plans.has(playerId))||(d.phase==='guess'&&r.votes.has(playerId));
  }
  return (d.phase==='submit'&&(clock(ctx)>=r.deadline||ids.every(id=>r.plans.has(id)))) ||
    (d.phase==='guess'&&(clock(ctx)>=r.deadline||ids.every(id=>r.votes.has(id))));
}
function reveal(d,r,skipped){
  if(!skipped&&!r.practice){
    d.roundCount++;
    const correct=r.cards.find(c=>c.authorId===null).id;
    for(const [who,card] of r.votes)if(card===correct)d.scores.set(who,d.scores.get(who)+1);
  }
  if(!skipped&&d.solo&&r.practice==='solo-scripted'){
    d.practiceTries++;
    if([...r.votes.values()][0]===r.cards.find(c=>c.authorId===null).id)d.practiceCorrect++;
  }
  d.phase='reveal';
}
async function advance(d,ctx){
  const r=d.roundData;
  if(d.phase==='submit'){
    need(ready(d,ctx),'請等所有方案送出，或等倒數結束。');
    if(r.plans.size<(d.solo?1:2)){r.practice='too-few';reveal(d,r,true);return;}
    d.phase='prepare';
    let bot='';
    try {
      bot=clean((await ctx.ai('disasterPlan',{scenario:r.item.situation}))?.plan,MAX_PLAN);
      if(!bot||!norm(bot)||[...r.plans.values()].some(p=>norm(p.plan)===norm(bot))||(d.solo&&norm(bot)===norm(r.item.script)))throw new Error('AI 留稿無效');
    } catch {r.practice=d.solo?'solo-scripted':'scripted';bot=r.item.script;}
    if(d.solo){
      // Restored cards have the same situation but a different object identity.
      const exercise=SOLO_PRACTICE[DECK.findIndex(item=>item.situation===r.item.situation)];
      r.cards=shuffled([
        {id:id(),authorId:null,plan:bot},
        {id:id(),authorId:'script:decoy',plan:r.practice?exercise.decoy:r.item.script}
      ]);
      r.clue=r.practice?exercise.clue:null;
      d.phase='guess';
      return;
    }
    if([...r.plans.values()].some(p=>norm(p.plan)===norm(bot))){
      // An exact duplicate gives no meaningful guessing task.
      r.practice='duplicate';
      reveal(d,r,true);
      return;
    }
    r.cards=shuffled([...r.plans.values(),{id:id(),authorId:null,plan:bot}]);
    r.deadline=clock(ctx)+15_000;
    d.phase='guess';
  } else if(d.phase==='guess'){
    need(ready(d,ctx),'請等所有人猜完，或等倒數結束。');
    d.phase='narrate';
    if(!r.practice){
      try{
        const result=await ctx.ai('disasterOutcomes',{scenario:r.item.situation,plans:r.cards.map(({id,plan})=>({id,plan}))});
        const arr=result?.outcomes;
        if(!Array.isArray(arr))throw new Error('AI 敘事無效');
        for(const item of arr){
          const story=clean(item?.story,140);
          if(story&&r.cards.some(c=>c.id===item.id)&&!r.outcomes.has(item.id))r.outcomes.set(item.id,story);
        }
      }catch {}
    }
    r.storyFallback=r.outcomes.size<r.cards.length;
    reveal(d,r,false);
  } else if(d.phase==='reveal'){
    if(d.round===MAX_ROUNDS)d.phase='finished';
    else begin(d,ctx);
  } else throw new Error('現在不能推進。');
}
const label=i=>'方案 '+String.fromCharCode(65+i);
function view(d,{players,playerId,now}){
  const r=d.roundData,isPlayer=d.roster.has(playerId),v={phase:d.phase,round:d.round,heading:title,detail:'',fields:[],cards:[],canSubmit:false,canAdvance:false,finished:d.phase==='finished'};
  if(d.phase==='lobby'){v.detail='各寫一條荒謬應變方案，猜哪條不是人寫的。猜中才計分，不淘汰。';return v;}
  if(d.phase==='finished'){
    v.heading='記者會結束';
    v.detail=d.roundCount?'正式回合猜中一次得一分。同分並列。':'本場沒有正式計分回合。';
    if(d.solo&&d.practiceTries)v.detail+=' 單人練習答對 '+d.practiceCorrect+'/'+d.practiceTries+' 題（不算正式分）。';
    v.summary={solo:d.solo,ranking:[]};
    if(d.roundCount){
      const ranking=[...d.scores].sort((a,b)=>b[1]-a[1]);
      v.summary.ranking=ranking.map(([id,score])=>({name:d.roster.get(id),score}));
      const top=d.solo?null:ranking[0]?.[1];
      v.cards=ranking.map(([id,score])=>({title:(score===top?'🏆 ':'')+d.roster.get(id),body:String(score)+' 分'}));
    }
    return v;
  }
  v.heading=r.item.situation;
  if(d.phase==='submit'){
    v.deadline=r.deadline;v.detail=d.solo?'先寫一句自己的應變方案，再挑戰兩張匿名提案卡。':'用一句話提出方案（已交 '+r.plans.size+' 份）。交稿後不可修改。';
    v.canSubmit=isPlayer&&!r.plans.has(playerId)&&(d.solo||clock({now})<r.deadline);
    v.canAdvance=ready(d,{players,now});
    if(v.canSubmit)v.fields=[{name:'plan',label:'一句應變方案',type:'text',max:MAX_PLAN}];
    else if(r.plans.has(playerId))v.cards=[{title:'你已交的方案',body:r.plans.get(playerId).plan}];
    return v;
  }
  if(d.phase==='prepare'){v.detail='正在整理匿名提案。';return v;}
  if(d.phase==='narrate'){v.detail='正在準備揭曉。';return v;}
  if(d.phase==='guess'){
    v.deadline=r.deadline;
    v.detail=d.solo?(r.practice?'單人離線練習（兩案皆為預寫）：'+r.clue:'一案為即時 AI 生成，一案由人預寫。猜哪條是 AI 寫的。'):r.practice?'練習輪：猜哪條是內建示範稿，不列入正式分數。':'猜哪條是 AI 寫的。送出後不能更改。';
    v.canSubmit=isPlayer&&!r.votes.has(playerId)&&(d.solo||clock({now})<r.deadline);
    v.canAdvance=ready(d,{players,now});
    v.cards=r.cards.map((c,i)=>({title:label(i)+(c.authorId===playerId?'（你的）':''),body:c.plan}));
    if(v.canSubmit)v.fields=[{name:'cardId',label:'選一條提案',type:'choice',options:r.cards.flatMap((c,i)=>c.authorId===playerId?[]:[{value:c.id,label:label(i)}])}];
    return v;
  }
  if(d.phase==='reveal'){
    v.canAdvance=true;
    if(r.practice==='too-few'||r.practice==='duplicate'){v.detail=r.practice==='too-few'?'不到兩份真人投稿，這輪不計分。':'提案內容重複，這輪不計分。';return v;}
    const guessed=r.votes.get(playerId);
    const correct=r.cards.find(c=>c.authorId===null);
    v.detail=(r.practice==='solo-scripted'?(guessed===correct.id?'答對了！':'這題沒猜中。')+'離線練習，不計正式分。':r.practice?'練習輪，不計正式分。':guessed===correct.id?'你猜中了！+1 分。':'本輪沒有得分。')+
      (r.storyFallback?' 未完成的 AI 後續以固定句呈現。':'');
    v.cards=r.cards.map((c,i)=>{
      const who=c.authorId===null?(r.practice==='solo-scripted'?'預寫 · 符合題意':r.practice?'內建示範稿':'AI 提案'):c.authorId==='script:decoy'?(r.practice?'預寫 · 不符題意':'人工預寫稿'):d.roster.get(c.authorId);
      const story=r.outcomes.get(c.id)||'記者會已收錄這個提案，沒有額外結局。';
      return {title:label(i)+' · '+who,body:c.plan+'\n'+story};
    });
    if(d.solo)v.cards.push({title:'你的案子（暖身）',body:r.plans.values().next().value.plan});
  }
  return v;
}
module.exports={title,minPlayers,create,start,submit,advance,view};
