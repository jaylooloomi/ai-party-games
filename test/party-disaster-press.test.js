'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../party/games/disaster-press');
const players=[{id:'p1',name:'一號'},{id:'p2',name:'二號'}];
function setup(overrides={}){
  const d=g.create();
  let ms=0;
  let calls=[];
  const ctx={players,now:()=>ms,ai:async(kind,payload)=>{
    calls.push([kind,payload]);
    if(kind==='disasterPlan')return {plan:'請經理變身成一個節拍器'};
    return {outcomes:payload.plans.map(({id})=>({id,story:'記者打了一個盹。',score:99}))};
  },...overrides};
  g.start(d,ctx);
  const dv=(playerId='p1')=>g.view(d,{players,now:ctx.now,playerId});
  const send=(playerId,input)=>g.submit(d,{...ctx,playerId,input});
  const advance=()=>g.advance(d,ctx);
  const plans=()=>{send('p1',{plan:'等半分鐘再把道具翻過來'});send('p2',{plan:'找朋友拿兩張白色卡片'});};
  return {d,dv,send,advance,plans,calls,fastForward:n=>ms+=n};
}
test('three blind rounds, fixed scoring, tie, anonymous provider input',async()=>{
  const x=setup();
  for(let round=1;round<=3;round++){
    assert.equal(x.dv().round,round);
    assert.equal(x.dv().summary,undefined);
    assert.equal(x.dv().canAdvance,false);
    x.plans();
    assert.ok(!JSON.stringify(x.dv()).includes('兩張白色卡片'));
    await x.advance();
    assert.equal(x.dv().phase,'guess');
    for(const p of players){
      const v=x.dv(p.id), index=v.cards.findIndex(c=>c.body==='請經理變身成一個節拍器');
      assert.ok(index>=0);
      assert.ok(!v.cards.some(c=>c.title.includes('AI')||c.title.includes('一號')||c.title.includes('二號')));
      assert.equal(v.fields[0].options.length,2);
      const opt=v.fields[0].options.find(c=>c.label===v.cards[index].title);
      x.send(p.id,{cardId:opt.value});
    }
    assert.ok(!JSON.stringify(x.dv()).includes('votes'));
    await x.advance();
    assert.equal(x.dv().phase,'reveal');
    assert.match(x.dv().detail,/\+1/);
    await x.advance();
  }
  const final=x.dv();
  assert.equal(final.finished,true);
  assert.deepEqual(final.cards.map(x=>x.body),['3 分','3 分']);
  assert.deepEqual(final.summary.ranking,players.map(p=>({name:p.name,score:3})));
  assert.ok(final.cards.every(x=>x.title.startsWith('🏆')));
  assert.ok(x.calls.every(([,p])=>!JSON.stringify(p).includes('一號')&&!JSON.stringify(p).includes('authorId')));
});
test('cannot guess own or vote twice; wrong guess does not score',async()=>{
  const x=setup();x.plans();await x.advance();
  const own=x.d.roundData.cards.find(c=>c.authorId==='p1');
  assert.throws(()=>x.send('p1',{cardId:own.id}),/別人/);
  const human=x.d.roundData.cards.find(c=>c.authorId==='p2');
  x.send('p1',{cardId:human.id});
  assert.throws(()=>x.send('p1',{cardId:human.id}),/已送/);
  x.fastForward(15001);await x.advance();
  assert.equal(x.d.scores.get('p1'),0);
});
test('offline practice and duplicate guard; never credits scripted votes',async()=>{
  const x=setup({ai:async()=>{throw new Error('offline');}});x.plans();await x.advance();
  assert.match(x.dv().detail,/內建示範稿/);
  for(const p of players)x.send(p.id,{cardId:x.d.roundData.cards.find(c=>c.authorId===null).id});
  await x.advance();
  assert.match(x.dv().detail,/不計正式分/);
  assert.equal(x.d.scores.get('p1'),0);
  assert.equal(x.d.roundCount,0);
});
test('malformed outcomes do not invalidate blind scores',async()=>{
  const x=setup({ai:async kind=>kind==='disasterPlan'?{plan:'請大家把椅子倒過來放'}:{outcomes:[{id:'unknown',story:'Oops'}]}});
  x.plans();await x.advance();
  for(const p of players)x.send(p.id,{cardId:x.d.roundData.cards.find(c=>c.authorId===null).id});
  await x.advance();
  assert.match(x.dv().detail,/固定句/);
  assert.equal(x.d.scores.get('p1'),1);
});
test('minimum two entries, length and deadline validated',async()=>{
  const x=setup();
  assert.throws(()=>x.send('p1',{plan:'壹'.repeat(121)}),/120/);
  x.send('p1',{plan:'找隔壁玩剪刀石頭布'});
  assert.throws(()=>x.send('p1',{plan:'重複'}),/已提交/);
  await assert.rejects(x.advance(),/請等/);
  x.fastForward(30001);
  assert.throws(()=>x.send('p2',{plan:'太晚了'}),/時間/);
  await x.advance();assert.match(x.dv().detail,/不到兩份/);
});

function solo(ai){
  const d=g.create(),players=[{id:'solo-1',name:'單人'}];
  let ms=0;
  const ctx={players,ai,now:()=>ms};
  g.start(d,ctx);
  const view=()=>g.view(d,{players,playerId:'solo-1',now:ctx.now});
  return {d,view,submit:input=>g.submit(d,{...ctx,playerId:'solo-1',input}),advance:()=>g.advance(d,ctx),wait:()=>{ms+=120_000;}};
}
test('solo real-model contract: all three rounds clickable without a timer, real AI versus a prewritten proposal',async()=>{
  let cases=0;
  const x=solo(async(kind,payload)=>{
    if(kind==='disasterPlan')return {plan:'用一張大海報當成照相背景'};
    cases++;
    assert.equal(payload.plans.length,2);
    assert.ok(!payload.plans.some(({plan})=>plan==='我會拿出自己做的折紙'));
    return {outcomes:payload.plans.map(({id})=>({id,story:'它終於落幕了。'}))};
  });
  assert.equal(g.minPlayers,1);
  for(let n=1;n<=3;n++){
    assert.equal(x.view().round,n);
    assert.equal(x.view().deadline,null);
    assert.equal(x.view().canAdvance,false);
    x.wait();
    x.submit({plan:'我會拿出自己做的折紙'});
    assert.equal(x.view().canAdvance,true);
    await x.advance();
    const v=x.view();
    assert.equal(v.deadline,null);
    assert.equal(v.cards.length,2);
    assert.ok(v.cards.every(x=>!x.title.includes('AI')&&!x.title.includes('預寫')));
    assert.equal(v.fields[0].options.length,2);
    const target=x.d.roundData.cards.find(c=>c.authorId===null);
    x.wait();
    x.submit({cardId:target.id});
    assert.equal(x.view().canAdvance,true);
    await x.advance();
    assert.match(x.view().detail,/\+1/);
    assert.ok(x.view().cards.some(c=>c.title==='你的案子（暖身）'));
    await x.advance();
  }
  assert.equal(cases,3);
  assert.equal(x.view().finished,true);
  assert.match(x.view().cards[0].body,/3 分/);
});
test('solo offline: two authored options and an explicit question in all three rounds, no fake AI score',async()=>{
  let calls=0;
  const x=solo(async kind=>{calls++;assert.equal(kind,'disasterPlan');throw new Error('offline');});
  for(let n=1;n<=3;n++){
    x.submit({plan:'我會向全場唱一首歌'});
    await x.advance();
    const state=x.view();
    assert.match(state.detail,/兩案皆為預寫/);
    assert.match(state.detail,/哪一案/);
    assert.equal(state.fields[0].options.length,2);
    const card=x.d.roundData.cards.find(c=>(c.authorId===null)===(n!==2));
    x.submit({cardId:card.id});
    await x.advance();
    assert.match(x.view().detail,n!==2?/答對了/ : /沒猜中/);
    assert.ok(x.view().cards.some(c=>c.title.includes('符合題意')));
    await x.advance();
  }
  assert.equal(calls,3);
  assert.equal(x.view().finished,true);
  assert.equal(x.d.roundCount,0);
  assert.deepEqual(x.view().summary,{solo:true,ranking:[]});
  assert.equal(x.d.scores.get('solo-1'),0);
  assert.match(x.view().detail,/2\/3/);
});
