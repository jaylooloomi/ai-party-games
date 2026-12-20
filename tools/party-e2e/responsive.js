'use strict';
// Two independent players on different screens. Always run on loopback, without paid providers.
for(const key of ['PARTY_AI_URL','PARTY_AI_MODEL','PC_IMAGE_PROVIDER','PC_SCORING','IMAGE_URL_TEMPLATE'])delete process.env[key];
process.env.PROMPT_CLASH_LOG='off';
const {once}=require('node:events');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright-core');
const {server}=require('../../server');
const {playToEnd}=require('./party-e2e');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const out=path.join(__dirname,'artifacts','responsive',engine);
mkdirSync(out,{recursive:true});
const phone=[[320,568],[390,844],[430,932],[568,320],[667,375],[844,390]];
const desktop=[[768,1024],[1024,768],[1280,720],[1440,900],[1920,1080]];
const games=['prompt-clash','only-teammates','disaster-press','craft-relay'];
const problems=new Set();
let count=0;
async function check(page,stage,sizes,saveWidth){
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    const issues=await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const bad=[];
      const create=document.querySelector('#entry:not([hidden]) #create');
      if(create && innerWidth>innerHeight && create.getBoundingClientRect().bottom+scrollY>innerHeight+1)bad.push('create below fold');
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('page overflow');
      for(const el of document.querySelectorAll('button,a,input,select,canvas,.journal,.journal li,.panel,.card,.work,#members,h1,h2,.deck-heading,.launch,#lobby')){
        const box=el.getBoundingClientRect();
        if(!box.width)continue;
        const key=el.id||el.className||el.tagName;
        if(box.left < -1 || box.right>innerWidth+1)bad.push(key+' outside screen');
        if(!el.matches('input,select,canvas') && el.clientWidth && el.scrollWidth>el.clientWidth+2)bad.push(key+' content overflow');
        if(el.matches('button') && el.scrollHeight>el.clientHeight+2)bad.push(key+' clipped vertically');
      }
      return bad;
    });
    count++;
    if(issues.length)problems.add(stage+' '+width+': '+issues.join(', '));
    if(width===saveWidth || (width===667 && stage.endsWith('playing')))await page.screenshot({path:path.join(out,stage+'-'+width+'.png'),fullPage:true});
  }
}
async function play(browser,base,index){
  const game=games[index],url=base+(index?'/party/':'/')+game;
  const pages=await Promise.all([false,true].map(async mobile=>{
    const page=await browser.newPage({locale:'zh-TW',isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',
      viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>problems.add(game+' '+e.message));
    return page;
  }));
  const [pc,mobile]=pages;
  const press=(page,selector)=>page===mobile?page.tap(selector):page.click(selector);
  const [host,guest]=engine==='webkit'?[mobile,pc]:pages;
  async function inspect(stage,all=false){
    await Promise.all(pages.map((page,i)=>{
      const sizes=i?phone:desktop;
      return check(page,game+'-'+stage,all?sizes:[sizes[i?1:3]],i?390:1440);
    }));
  }
  try{
    await Promise.all(pages.map(p=>p.goto(url)));
    await guest.click('#language-switch');
    const audioSupported=await guest.evaluate(()=>!!window.AudioContext);
    assert.equal(await guest.isVisible('#sound'),audioSupported);
    if(!index && audioSupported){
      await press(guest,'#sound');
      await press(guest,'[data-channel=fx]');
      await press(guest,'[data-channel=music]');
      await guest.keyboard.press('Escape');
      assert.equal(await guest.locator('#audio-panel').isVisible(),false);
    }
    await inspect('entry',true);
    await Promise.all(pages.map(p=>p.goto(base)));
    for(const p of pages)await press(p,'[data-card="'+index+'"]');
    await inspect('gallery',true);
    await check(mobile,game+'-landscape',[[667,375]],667);
    await host.fill('#nickname','ABCDEFGHIJKLMNOPQRST');
    await press(host,'#create');
    await host.waitForSelector('#invite');
    await guest.goto(await host.getAttribute('#share','href'));
    await guest.fill('#nickname','隊友小熊');
    await press(guest,'#create');
    await host.waitForSelector('#members li:nth-child(2)');
    await guest.waitForSelector('#waiting');
    await inspect('waiting',true);
    await press(host,'#start');
    await Promise.all(pages.map(p=>p.waitForSelector(index?'#content':'#prompt')));
    if(game==='craft-relay')assert.ok((await guest.innerText('#cards')).includes('隊友小熊'));
    await inspect('playing',true);
    // Set the actual gameplay viewports after the rotation and resize checks.
    await inspect('round');
    if(!index){
      assert.equal(await guest.locator('#audio-panel [aria-checked=true]').count(),audioSupported?2:0);
      assert.match(await guest.getAttribute('#prompt','placeholder'),/Describe what you see/);
      for(let round=1;round<=3;round++){
        for(const p of pages){
          await p.fill('#prompt',p===host?'rain canal camp library cupola':'天空 Sky');
          await press(p,'#submit');
        }
        await host.waitForSelector(round<3?'#next':'#reset');
        if(round<3)await press(host,'#next');
      }
    }else{
      const overflow=[];
      await playToEnd(game,host,guest,overflow);
      for(const step of overflow)problems.add(step+' overflow');
    }
    for(const p of pages){
      // Zero scores still produce a leaderboard, but no champion banner.
      await p.waitForSelector(index?'#support-log li':'#app table');
      assert.ok(await p.locator('.journal li').first().isVisible());
      assert.ok(await p.locator('.award-label').isVisible());
      if(!index)assert.equal(await p.innerText('.laureates'),'ABCDEFGHIJKLMNOPQRST');
      assert.equal(await p.locator('canvas.confetti').count(),0);
      assert.equal(await p.locator('.journal summary').count(),0);
    }
    await inspect('finish',true);
    console.log(engine,game,'finished');
  }finally{await Promise.all(pages.map(p=>p.close()));}
}
async function main(){
  const browser=await ({chromium,webkit})[engine].launch({executablePath:engine==='webkit'?process.env.WEBKIT_PATH:process.env.CHROME_PATH});
  try{
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    for(const [index,game] of games.entries()){
      try{await play(browser,base,index);}
      catch(e){console.error(game,e);problems.add(game+' did not finish');}
    }
    console.log(engine,count,'layout checks,',problems.size,'issues');
    if(problems.size)console.log([...problems].join('\n'));
    if(problems.size)process.exitCode=1;
  }finally{
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
