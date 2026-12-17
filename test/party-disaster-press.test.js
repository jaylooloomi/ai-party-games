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
