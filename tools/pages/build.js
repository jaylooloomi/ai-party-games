'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const repo = 'https://github.com/jaylooloomi/ai-party-games';
const site = 'https://jaylooloomi.github.io/ai-party-games/';
const screenshots = ['victory', 'teammates', 'press', 'craft'];

function build(out) {
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const copy = (source, name) => fs.copyFileSync(path.join(root, source), path.join(out, name));
  let html = read('public/gallery.html');
  function replace(pattern, value) {
    if (!pattern.test(html)) throw new Error('Lobby template changed, missing ' + pattern);
    html = html.replace(pattern, () => value);
  }

  replace(/<title>.*?<\/title>/, `<title>AI Party Games · AI 團康遊戲</title>
  <meta name="description" content="探索浮空群島上的四款派對遊戲，預覽遊戲畫面，學會用自己的電腦開房。">
  <meta property="og:title" content="AI Party Games">
  <meta property="og:image" content="${site}lobby.webp">
  <meta property="og:url" content="${site}">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%23ffdc92' d='M16 0L20 12L31 16L20 20L16 32L12 20L1 16L12 12Z'/%3E%3C/svg%3E">`);
  replace(/<\/head>/, '  <link rel="stylesheet" href="preview.css">\n  <script defer src="preview.js"></script>\n</head>');
  replace(/<a href="\/party-research".*?<\/a>/, `<a href="${repo}" aria-label="GitHub">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l-5 5 5 5M17 7l5 5-5 5M14 3l-4 18"/></svg><span>GitHub</span></a>`);
  replace(/<!-- room controls -->[\s\S]*?<!-- end room controls -->/, read('tools/pages/controls.html').trim().replaceAll('{{repo}}', repo));
  replace(/<noscript>.*?<\/noscript>/, `<noscript><a href="${repo}">請啟用 JavaScript，或到 GitHub 閱讀遊戲介紹。</a></noscript>`);
  // Relative URLs keep the page portable under the repository's path prefix.
  html = html.replaceAll('href="/', 'href="./').replaceAll('src="/', 'src="./');
  fs.mkdirSync(path.join(out, 'arcade-art'), {recursive:true});
  for (const name of ['gallery.js','gallery.css','i18n.js','i18n.css','audio.js','stage.js','stage.css']) {
    copy('public/' + name, name);
  }
  for (const name of ['preview.js','preview.css']) copy('tools/pages/' + name, name);
  for (const name of ['lobby', ...screenshots]) copy('docs/screenshots/skybound-' + name + '.webp', name + '.webp');
  for (const [, name] of html.matchAll(/src="\.\/(arcade-art\/sky-\d+-sm\.webp)"/g)) {
    copy('public/' + name, name);
    const full = name.replace('-sm.webp', '.webp');
    copy('public/' + full, full);
  }
  fs.writeFileSync(path.join(out, 'index.html'), html);
}

if (require.main === module) build(path.join(root, 'dist'));
module.exports = {build};
