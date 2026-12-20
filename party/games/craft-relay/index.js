'use strict';
const title='造物接力',minPlayers=1, MAX=3;
const PACKS=[
 {goal:'會做簡報的珍珠奶茶',hint:'先做飲料，再讓它有簡報能力。',seed:['珍珠','紅茶','投影片','電池','冰塊','黑糖珍珠'],pairs:[['珍珠','紅茶','珍珠奶茶'],['投影片','電池','簡報機'],['珍珠奶茶','簡報機','會做簡報的珍珠奶茶'],['紅茶','冰塊','冰紅茶'],['黑糖珍珠','紅茶','黑糖奶茶'],['黑糖奶茶','投影片','會做簡報的珍珠奶茶']]},
 {goal:'會導航的便當',hint:'先組午餐，再加上導航。',seed:['白飯','滷蛋','地圖','指南針','海苔'],pairs:[['白飯','滷蛋','便當'],['地圖','指南針','導航儀'],['便當','導航儀','會導航的便當'],['白飯','海苔','飯糰']]},
 {goal:'會報氣象的雨傘',hint:'先完成一把傘，再合成氣象播報器。',seed:['傘骨','防水布','溫度計','麥克風','貼紙'],pairs:[['傘骨','防水布','雨傘'],['溫度計','麥克風','氣象播報器'],['雨傘','氣象播報器','會報氣象的雨傘'],['麥克風','貼紙','主持道具']]}
];
function fail(status,msg){throw Object.assign(new Error(msg),{status})}
function create({packIndex=Math.floor(Math.random()*PACKS.length)}={}){
 return {pack:PACKS[packIndex]||PACKS[0],phase:'lobby',round:0,teams:[],solo:false};
}
function start(g,{players}){
 if(g.phase!=='lobby')fail(409,'已開始');
 if(players.length<minPlayers||players.length>12)fail(400,'需要 1–12 位玩家');
 g.solo=players.length===1;
 const alloc=i=>({label:g.solo?'單人練習':['A 隊','B 隊'][i],members:players.filter((_,j)=>j%2===i).map(p=>p.id),inventory:[...g.pack.seed],moves:[],choice:null,solved:null});
 g.teams=g.solo?[alloc(0)]:[alloc(0),alloc(1)];g.phase='crafting';g.round=1;
}
const member=(t,n)=>t.members[(n-1)%t.members.length];
function settle(g){
 for(const t of g.teams){
  if(t.solved!==null)continue;
  if(!t.choice){t.moves.push('本步未交卷');continue}
  const [a,b]=t.choice;
  const recipe=g.pack.pairs.find(([x,y])=>(a===x&&b===y)||(b===x&&a===y));
  const product=recipe?.[2];
  t.moves.push(a+' ＋ '+b+' → '+(product??'沒有配方'));
  if(product&&!t.inventory.includes(product))t.inventory.push(product);
  if(product===g.pack.goal)t.solved=g.round;
  t.choice=null;
 }
 if(g.round>=MAX||g.teams.every(t=>t.solved!==null))g.phase='finished';
 else g.round++;
}
function submit(g,{playerId,input}){
 if(g.phase!=='crafting')fail(409,'此階段不能合成');
 const t=g.teams.find(x=>x.members.includes(playerId));
 if(!t||member(t,g.round)!==playerId)fail(403,'還沒輪到你');
 if(t.solved!==null||t.choice!==null)fail(409,'這一步已結束或交卷');
 const a=input?.a,b=input?.b;
 if(typeof a!=='string'||typeof b!=='string'||a===b||!t.inventory.includes(a)||!t.inventory.includes(b))fail(400,'請選兩個不同且已在材料庫的物品');
 t.choice=[a,b];
 if(g.teams.every(x=>x.solved!==null||x.choice!==null))settle(g);
}
function advance(g){
 if(g.phase!=='crafting'||g.solo)fail(409,'現在不能收卷');
 settle(g);
}
function view(g,{playerId,players}){
 const mine=g.teams.find(t=>t.members.includes(playerId));
 const person=id=>players.find(p=>p.id===id)?.name??'未連線隊員';
 const heading='造出：'+g.pack.goal;
 if(g.phase==='lobby')return {phase:g.phase,heading:title,detail:'一人可無限時練習；兩人以上分隊。用同一份材料，三步內造出指定物品。'};
 if(g.phase==='finished'){
  if(g.solo){
   const t=g.teams[0], points=t.solved===null?0:MAX+1-t.solved;
   const detail=t.solved===null?'單人練習：三步內未達標，0 分。':'單人練習：第 '+t.solved+' 步達標，'+points+' 分。';
   return {phase:g.phase,heading,detail,finished:true,summary:{solo:true,points},cards:[{title:'你的配方歷程',body:t.moves.map((m,i)=>(i+1)+'. '+m).join('；')}]};
  }
  const best=Math.min(...g.teams.map(t=>t.solved??Infinity));
  const winners=g.teams.filter(t=>t.solved===best).map(t=>t.label);
  const detail=!winners.length?'沒有隊伍在三步內達標。':winners.length===2?'兩隊同一步達標，並列勝出。':winners[0]+'在第 '+best+' 步達標，獲勝。';
  return {phase:g.phase,heading,detail,finished:true,summary:{winners},cards:g.teams.map(t=>({title:t.label,body:(t.solved!==null?'第 '+t.solved+' 步達標':'未完成')+'｜'+t.moves.map((m,i)=>(i+1)+'. '+m).join('；')}))};
 }
 const allowed=!!mine&&mine.solved===null&&!mine.choice&&member(mine,g.round)===playerId;
 const opts=mine?.inventory.map(v=>({value:v,label:v}))??[];
 const cards=g.teams.map(t=>{
  if(t!==mine)return {title:t.label,body:t.choice||t.solved!==null?'已就緒':'還在選材料'};
  if(g.solo)return {title:'單人練習｜你的材料',body:t.inventory.join('、')+'。配方：'+(t.moves.join('；')||'還沒有')};
  const state=t.solved!==null?'本隊已完成':t.choice?'本隊已交卷':'這一步由 '+person(member(t,g.round))+' 合成';
  return {title:t.label+'｜你的隊伍',body:state+'。材料：'+t.inventory.join('、')+'。配方：'+(t.moves.join('；')||'還沒有')};
 });
 return {phase:g.phase,heading,detail:(g.solo?'單人練習（不限時）｜':'')+'第 '+g.round+' / '+MAX+' 步。'+g.pack.hint,canSubmit:allowed,canAdvance:!g.solo,cards,
  fields:allowed?[{name:'a',type:'choice',label:'材料一',options:opts},{name:'b',type:'choice',label:'材料二',options:opts}]:[]};
}
module.exports={title,minPlayers,create,start,submit,advance,view,Packs:PACKS.map(({goal,seed,pairs})=>({goal,seed:seed.slice(),pairs:pairs.map(p=>p.slice())}))};
