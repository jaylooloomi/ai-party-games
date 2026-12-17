'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../party/games/craft-relay');
const players=['a','b','c','d'].map(id=>({id,name:id}));
const game=(i,n=4)=>{const g=C.create({packIndex:i});C.start(g,{players:players.slice(0,n)});return g};
const act=(g,id,a,b)=>C.submit(g,{playerId:id,input:{a,b}});
test('every pack solvable in exactly 3 steps; fair simultaneous ties and alternating members',()=>{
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
