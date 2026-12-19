'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { DECK, scorePrompt, generatedImageUrl, botPrompt } = require('../lib/game');

test('scorePrompt counts each synonym group once', () => {
  const cat = {keywords:[['貓','cat'],['特寫','close-up'],['眼睛','eyes'],['天空','sky'],['傘','umbrella']]};
  const r = scorePrompt('一隻貓 cat，眼睛特寫 close-up', cat);
  assert.equal(r.hits.length, 3); // 貓 / 眼睛 / 特寫, synonyms do not double-count
  assert.equal(r.score, 60);
});

test('scorePrompt empty prompt scores zero', () => {
  assert.deepEqual(scorePrompt('', DECK[0]), { score: 0, hits: [] });
});

test('generatedImageUrl encodes prompt and is stable per seed key', () => {
  const a = generatedImageUrl('a cat & dog', 'room1','http://127.0.0.1/?prompt={prompt}&seed={seed}');
  const b = generatedImageUrl('a cat & dog', 'room1','http://127.0.0.1/?prompt={prompt}&seed={seed}');
  assert.equal(a, b);
  assert.ok(a.includes(encodeURIComponent('a cat & dog')));
  assert.ok(!a.includes('a cat & dog'));
});

test('botPrompt uses scene keywords', () => {
  const scene = DECK[0];
  const prompt = botPrompt(scene, () => 0.5);
  assert.ok(prompt.length > 10);
});

test('every deck scene has image and keyword groups', () => {
  for (const scene of DECK) {
    assert.ok(/^\/prompt-clash-assets\/[a-z0-9-]+\.jpg$/.test(scene.image), scene.id);
    assert.ok(scene.keywords.length === 10, scene.id);
  }
});

test('English matches respect word boundaries and plural nouns', () => {
  const scene = { keywords: [['cat'], ['mountain'], ['eyes']] };
  assert.deepEqual(scorePrompt('education, mountains and eyes', scene).hits, ['mountain', 'eyes']);
});

test('each reference has ten independent concepts and exact coverage',()=>{
  for(const scene of DECK){
    const labels=scene.keywords.map(group=>group[0]);
    assert.equal(new Set(labels).size,10);
    for(const group of scene.keywords)for(const term of group){
      assert.deepEqual(scorePrompt(term,scene).hits,[group[0]],term);
    }
    for(const n of [0,1,5,9,10]){
      const {hits,score}=scorePrompt(labels.slice(0,n).join('、'),scene);
      assert.equal(hits.length,n);
      assert.equal(score,n*10);
    }
  }
});
test('Traditional Chinese synonyms, repeats and explicit negation',()=>{
  assert.deepEqual(scorePrompt('雨後下雨，攤販與夜市，沒有燈籠、桌椅，但有倒影',DECK[0]).hits,['雨','夜市','反光']);
  assert.deepEqual(scorePrompt('無船，沒有貢多拉，不要運河，without reflections',DECK[1]).hits,[]);
  assert.deepEqual(scorePrompt('筆記型電腦和筆電，太空站裡不含機械臂',DECK[4]).hits,['太空艙','筆電']);
});

test('a compound noun does not imply its shorter component elsewhere',()=>{
  assert.deepEqual(scorePrompt('露營椅和露營椅',DECK[2]).hits,['椅子']);
  assert.deepEqual(scorePrompt('營地裡的露營椅',DECK[2]).hits,['營地','椅子']);
});
test('every scene reference prompt covers all ten scored elements',()=>{
  const {DECK,scorePrompt}=require('../lib/game');
  for(const scene of DECK){
    assert.equal(typeof scene.prompt,'string',scene.id);
    const {hits}=scorePrompt(scene.prompt,scene);
    assert.equal(hits.length,10,scene.id+' misses '+scene.keywords.map(g=>g[0]).filter(k=>!hits.includes(k)).join('、'));
  }
});
