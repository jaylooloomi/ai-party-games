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
  const a = generatedImageUrl('a cat & dog', 'room1');
  const b = generatedImageUrl('a cat & dog', 'room1');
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
    assert.ok(scene.keywords.length >= 4, scene.id);
  }
});

test('English matches respect word boundaries and plural nouns', () => {
  const scene = { keywords: [['cat'], ['mountain'], ['eyes']] };
  assert.deepEqual(scorePrompt('education, mountains and eyes', scene).hits, ['mountain', 'eyes']);
});
