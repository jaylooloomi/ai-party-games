'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {DECK,scorePrompt}=require('../lib/game');
const teammates=require('../party/games/only-teammates');

test('English prompt examples cover every scored detail',()=>{
  for(const scene of DECK){
    assert.equal(scorePrompt(scene.promptEn,scene).hits.length,10,scene.id);
    for(const group of scene.keywords)assert.ok(group.some(word=>/^[a-z]/i.test(word)));
  }
});

test('a solo teammate accepts an English guess and keeps the shared answer hidden until reveal',()=>{
  const players=[{id:'player',name:'Alice'}];
  const data=teammates.create();
  teammates.start(data,{players});
  const guess=data.deck[0].find(text=>/^[a-z]/i.test(text));
  assert.ok(guess);
  assert.ok(!JSON.stringify(teammates.view(data,{players,playerId:'player'})).includes(guess));
  teammates.submit(data,{playerId:'player',input:{guess:guess.toUpperCase()}});
  assert.equal(data.score,1);
});
