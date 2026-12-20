'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {build} = require('../tools/pages/build');

test('Pages preview pairs each game with art and a screenshot under a subpath', t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'lobby-preview-'));
  t.after(() => fs.rmSync(out, {recursive:true, force:true}));
  build(out);
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /id="(?:entry|waiting|start|invite|arcade-start)"|(?:href|src)="\//);
  assert.match(html, /id="preview"/);
  for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(?:https:|data:|#)/.test(url)) continue;
    assert.ok(fs.existsSync(path.join(out, url)), url);
  }
  const shots = [...html.matchAll(/data-shot="([\w-]+)"/g)].map(match => match[1]);
  const cards = [...html.matchAll(/data-card="(\d+)"/g)].map(match => Number(match[1]));
  assert.deepEqual(cards, [0, 1, 2, 3]);
  assert.deepEqual(shots, ['victory','teammates','press','craft']);
  for (const i of cards) {
    assert.ok(fs.existsSync(path.join(out, shots[i] + '.webp')));
    assert.ok(fs.existsSync(path.join(out, 'arcade-art', 'sky-0' + (i+1) + '.webp')));
  }
});
