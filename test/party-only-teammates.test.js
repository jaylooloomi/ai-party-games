'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../party/games/only-teammates');
const IMG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=';
const players=[{id:'a',name:'甲'},{id:'b',name:'乙'},{id:'c',name:'丙'}];
function setup(){const data=game.create();game.start(data,{players});return data;}
const view=(data,playerId)=>game.view(data,{players,playerId});
const draw=(data,id='a')=>game.submit(data,{playerId:id,input:{hint:'週末真好',image:IMG}});
const guess=(data,id,value)=>game.submit(data,{playerId:id,input:{guess:value}});
const judge=async(data,makeGuess)=>game.advance(data,{ai:makeGuess});
test('minimum players and per-role privacy are enforced, with an explicit stage',()=>{
  assert.throws(()=>game.start(game.create(),{players:[]}),{status:400});
  const data=setup();
  assert.equal(view(data,'a').stage,'drawing:1');
  assert.ok(view(data,'a').heading.includes(data.current.target));
  assert.equal(JSON.stringify(view(data,'b')).includes(data.current.target),false);
  assert.throws(()=>draw(data,'b'),{status:403});
  assert.throws(()=>game.submit(data,{playerId:'a',input:{hint:'提示',image:'bad'}}),{status:400});
  assert.throws(()=>game.submit(data,{playerId:'a',input:{hint:'提示超過長度',image:IMG}}),{status:400});
  draw(data);
  assert.deepEqual(view(data,'b').cards,view(data,'c').cards);
  assert.equal(view(data,'a').canSubmit,false);
  assert.throws(()=>guess(data,'a','答案'),{status:403});
  guess(data,'b',data.current.target);
  assert.equal(JSON.stringify(view(data,'c')).includes(data.current.target),false);
  assert.throws(()=>guess(data,'b','再猜'),{status:409});
});
test('collective correct answer + AI miss is two points; target never sent to AI',async()=>{
  const data=setup();draw(data);
  guess(data,'b',data.deck[0][1]);guess(data,'c','完全不一樣');
  await judge(data,async(kind,payload)=>{
    assert.equal(kind,'secretGuess');
    assert.deepEqual(payload,{hint:'週末真好',image:IMG});return {guess:'不相干'};
  });
  assert.equal(data.phase,'reveal');assert.equal(data.score,2);
  assert.equal(view(data,'b').heading,'答案：'+data.current.target);
  assert.throws(()=>guess(data,'b','再猜'),{status:409});
});
test('both right is one point and human miss is zero',async()=>{
  const both=setup();draw(both);guess(both,'b',both.current.target+'！');
  await judge(both,async()=>({guess:both.deck[0][1]}));
  assert.equal(both.score,1);
  const miss=setup();draw(miss);guess(miss,'b','不相干');
  await judge(miss,async()=>({guess:miss.current.target}));
  assert.equal(miss.score,0);assert.equal(miss.scored,1);
});
test('AI error, absent guesses and skipped drawing are not counted as AI losses',async()=>{
  const fail=setup();draw(fail);guess(fail,'b',fail.current.target);
  await judge(fail,async()=>{throw Error('offline');});
  assert.equal(fail.history[0].points,null);
  assert.equal(fail.scored,0);
  assert.match(view(fail,'b').detail,/AI 沒有完成/);
  const noGuess=setup();draw(noGuess);
  let calls=0;const ai=async()=>{calls++;return {guess:'任意'};};
  await judge(noGuess,ai);assert.equal(calls,0);assert.equal(noGuess.history[0].points,null);
  const skipped=setup();await judge(skipped,ai);assert.equal(skipped.history[0].points,null);assert.equal(calls,0);
});
test('three non-repeating rounds rotate the artist and finish exactly once',async()=>{
  const data=setup();
  const targets=new Set();
  for(let i=0;i<3;i++){
    const id=players[i].id;
    assert.equal(data.current.artistId,id);
    assert.equal(view(data,id).stage,'drawing:'+(i+1));
    targets.add(data.current.target);
    draw(data,id);guess(data,players[(i+1)%3].id,data.current.target);
    await judge(data,async()=>({guess:'答案錯誤'}));
    const previous=data.score;await judge(data,async()=>{});
    assert.equal(previous,data.score);
  }
  assert.deepEqual(view(data,'a').summary,{score:6,scored:3,solo:false});
  assert.equal(targets.size,3);assert.equal(data.score,6);assert.equal(view(data,'a').finished,true);
  await assert.rejects(judge(data,async()=>{}),{status:409});
});

test('solo is a three-round guessing puzzle with symmetric aliases and no AI claim',async()=>{
  const one=players.slice(0,1), data=game.create();
  game.start(data,{players:one});
  let modelCalls=0;
  const ai=async()=>{modelCalls++;return {guess:'不可叫用'};};
  for(let round=1;round<=3;round++){
    const before=game.view(data,{players:one,playerId:'a'});
    assert.equal(before.mode,'solo');assert.equal(before.stage,'guessing:'+round);
    assert.equal(before.canSubmit,true);
    assert.equal(before.canAdvance,undefined);
    assert.equal(JSON.stringify(before).includes(data.current.target),false);
    assert.match(before.cards[0].title,/預設題庫/);
    await assert.rejects(judge(data,ai),{status:409});
    const value=round===1?data.deck[0][1]+'！':round===2?'答錯':data.current.target;
    guess(data,'a',value);
    assert.equal(data.current.outcome.points,round===2?0:1);
    const after=game.view(data,{players:one,playerId:'a'});
    assert.equal(after.stage,'reveal:'+round);assert.equal(after.heading,'答案：'+data.current.target);
    assert.equal(after.cards.some(x=>x.title==='AI 的答案'),false);
    assert.throws(()=>guess(data,'a',value),{status:409});
    await judge(data,ai);
  }
  assert.equal(modelCalls,0);assert.equal(data.score,2);
  assert.equal(data.scored,3);assert.equal(game.view(data,{players:one,playerId:'a'}).finished,true);
});
