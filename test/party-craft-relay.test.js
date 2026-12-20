'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../party/games/craft-relay');
const players=['a','b','c','d'].map(id=>({id,name:id}));
const game=(i,n=4)=>{const g=C.create({packIndex:i});C.start(g,{players:players.slice(0,n)});return g};
const act=(g,id,a,b)=>C.submit(g,{playerId:id,input:{a,b}});
test('every pack has a three-step solution; fair simultaneous ties and alternating members',()=>{
 for(let i=0;i<C.Packs.length;i++){
  const g=game(i), p=C.Packs[i];
  const plan=p.pairs.slice(0,3);
  assert.ok(!p.seed.includes(p.goal));
  assert.equal(plan[2][2],p.goal);
  assert.ok(!p.seed.includes(plan[2][0])&&!p.seed.includes(plan[2][1]));
  const seats=[['a','b'],['c','d'],['a','b']];
  for(let j=0;j<3;j++){
   const [a,b]=plan[j];
   act(g,seats[j][0],a,b);act(g,seats[j][1],b,a);
  }
  const v=C.view(g,{playerId:'a',players});
  assert.deepEqual(v.summary.winners,['A 隊','B 隊']);
  assert.equal(v.finished,true);assert.match(v.detail,/並列/);assert.ok(v.cards.every(c=>c.body.includes(p.goal)));
 }
});
test('reject disallowed seats and duplicate/invalid moves; hide opposing route until reveal',()=>{
 const g=game(0);
 assert.throws(()=>act(g,'c','珍珠','紅茶'),{status:403});
 assert.throws(()=>act(g,'a','珍珠','不存在'),{status:400});
 assert.throws(()=>act(g,'a','紅茶','紅茶'),{status:400});
 act(g,'a','珍珠','紅茶');
 assert.throws(()=>act(g,'a','珍珠','紅茶'),{status:409});
 const b=C.view(g,{playerId:'b',players});
 assert.ok(!JSON.stringify(b.cards[0]).includes('珍珠 ＋ 紅茶'));
 act(g,'b','紅茶','冰塊');
 assert.ok(!JSON.stringify(C.view(g,{playerId:'b',players}).cards[0]).includes('珍珠奶茶'));
 assert.match(C.view(g,{playerId:'c',players}).cards[0].body,/珍珠奶茶/);
});
test('host can close stalled turns; exhaust moves without winner; game state isolated',()=>{
 const g=game(0), h=game(0);
 C.advance(g);C.advance(g);C.advance(g);
 assert.match(C.view(g,{playerId:'a',players}).detail,/沒有隊伍/);
 assert.equal(h.round,1);assert.equal(h.teams[0].moves.length,0);
 assert.throws(()=>C.advance(g),{status:409});
});
test('one solved team wins against incomplete, unchanged if provider absent',()=>{
 const g=game(1,2);
 for(const [a,b] of C.Packs[1].pairs.slice(0,3)){
  act(g,'a',a,b);C.advance(g);
 }
 assert.match(C.view(g,{playerId:'a',players}).detail,/A 隊.*獲勝/);
 assert.equal(g.teams[1].solved,null);
});

test('single player plays each step immediately, no timer, no computer or host advance',()=>{
 const g=game(0,1);
 assert.equal(C.minPlayers,1);
 assert.equal(g.teams.length,1);
 const v=C.view(g,{playerId:'a',players:players.slice(0,1)});
 assert.match(v.detail,/單人練習（不限時）/);
 assert.equal(v.canSubmit,true);
 assert.equal(v.canAdvance,false);
 assert.throws(()=>C.advance(g),{status:409});
 assert.throws(()=>act(g,'a','珍珠','珍珠'),{status:400});
 assert.equal(g.round,1);
 act(g,'a','紅茶','黑糖珍珠');
 assert.equal(g.round,2);
 act(g,'a','投影片','黑糖奶茶');
 const result=C.view(g,{playerId:'a',players:players.slice(0,1)});
 assert.equal(result.finished,true);
 assert.match(result.detail,/第 2 步達標，2 分/);
 assert.match(result.cards[0].body,/黑糖奶茶/);
 assert.doesNotMatch(JSON.stringify(result),/獲勝|B 隊/);
 assert.throws(()=>act(g,'a','投影片','黑糖奶茶'),{status:409});
});
test('single player earns 1 point on step 3 and 0 if all three steps fail',()=>{
 const solved=game(1,1);
 for(const [a,b] of C.Packs[1].pairs.slice(0,3))act(solved,'a',a,b);
 assert.match(C.view(solved,{playerId:'a',players}).detail,/第 3 步達標，1 分/);
 const bad=game(1,1);
 for(let i=0;i<3;i++)act(bad,'a','白飯','海苔');
 const result=C.view(bad,{playerId:'a',players});
 assert.equal(result.finished,true);
 assert.deepEqual(result.summary,{solo:true,points:0});
 assert.match(result.detail,/未達標，0 分/);
});
test('alternate two-step path wins in multiplayer even if the other team submits first',()=>{
 const g=game(0,2);
 act(g,'b','紅茶','珍珠');act(g,'a','黑糖珍珠','紅茶');
 act(g,'b','投影片','電池');act(g,'a','黑糖奶茶','投影片');
 assert.equal(g.phase,'crafting');
 assert.equal(g.round,3);
 act(g,'b','珍珠奶茶','簡報機');
 const result=C.view(g,{playerId:'a',players});
 assert.match(result.detail,/A 隊在第 2 步達標，獲勝/);
 assert.match(result.cards[1].body,/第 3 步達標/);
});
test('both teams using alternate two-step path tie independent of submission order',()=>{
 const g=game(0,2);
 act(g,'a','黑糖珍珠','紅茶');act(g,'b','紅茶','黑糖珍珠');
 act(g,'b','投影片','黑糖奶茶');act(g,'a','黑糖奶茶','投影片');
 const result=C.view(g,{playerId:'a',players});
 assert.equal(result.finished,true);
 assert.match(result.detail,/並列/);
 assert.ok(result.cards.every(c=>/第 2 步達標/.test(c.body)));
});
