'use strict';
const {chromium}=require('playwright');
const sharp=require('sharp'),decode=require('jsqr'),assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=process.argv[2]||'festival-evidence';
fs.mkdirSync(dir,{recursive:true});
process.env.PROMPT_CLASH_LOG='off';
const {server,rooms}=require('../server');
const games=['prompt-clash','only-teammates','disaster-press','craft-relay'];
async function verify(browser,origin,game,index){
  const contexts=await Promise.all([420,390,390].map(width=>browser.newContext({
    viewport:{width,height:930},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'zh-TW'
  })));
  try{
    const pages=await Promise.all(contexts.map(c=>c.newPage()));
    const [host,a,b]=pages;
    const errors=[];
    for(const p of pages){
      p.setDefaultTimeout(6500);
      p.on('pageerror',e=>errors.push(e.message));
    }
    await host.goto(origin);
    await host.fill('#nickname','阿樂');
    await host.tap('#create');
    await host.locator('#qr').waitFor();
    const code=await host.innerText('#room-code');
    const shot=await host.locator('#qr').screenshot();
    const {data,info}=await sharp(shot).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const link=decode(new Uint8ClampedArray(data),info.width,info.height)?.data;
    assert.equal(link,origin+'/?join='+code);
    const names=['阿樂','小雨','小光'];
    for(const [i,p] of [a,b].entries()){
      await p.goto(link);await p.fill('#nickname',names[i+1]);await p.tap('#create');
      await p.locator('#members li').first().waitFor();
      assert(!await p.isVisible('#start'));
    }
    await host.locator('#members li').nth(2).waitFor();
    const roster=await host.innerText('#members');
    names.forEach(n=>assert(roster.includes(n)));
    await a.reload();await a.locator('#members li').nth(2).waitFor();
    await host.reload();await host.locator('#qr').waitFor();
    const credentials=await Promise.all(pages.map(p=>p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),'festival:'+code)));
    const start=(i)=>contexts[i].request.post(origin+'/api/festival/'+code+'/start',{data:{game,token:credentials[i].token}});
    assert.equal((await start(1)).status(),403);
    if(index===1){
      const box=await host.locator('#arcade-deck').boundingBox();
      const touch=await contexts[0].newCDPSession(host);
      for(const [type,dx] of [['touchStart',80],['touchMove',0],['touchMove',-80],['touchEnd',null]])
        await touch.send('Input.dispatchTouchEvent',{type,touchPoints:dx===null?[]:[{x:210+dx,y:box.y+100}]});
    }else if(index)await host.tap('[data-dot="'+index+'"]');
    await host.locator('[data-card="'+index+'"][aria-pressed=true]').waitFor();
    if(index===0){
      for(const [width,height] of [[420,930],[390,930],[390,844]]){
        await host.setViewportSize({width,height});
        await host.screenshot({path:dir+'/host-'+width+(height===844?'-844':'')+'.png'});
        const rect=await host.locator('#start').boundingBox();
        assert(rect.y+rect.height<=height);
        assert(await host.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
      await a.screenshot({path:dir+'/waiting.png'});
    }
    await contexts[2].setOffline(true);
    await host.locator('#start').evaluate(el=>{el.click();el.click()});
    const route=origin+(index?'/party/':'/')+game+'?room='+code;
    await Promise.all([host,a].map(p=>p.waitForURL(route)));
    await contexts[2].setOffline(false);await b.waitForURL(route);
    const replay=await start(0);assert.equal(replay.status(),200);
    assert.equal((await replay.json()).game,game);
    await Promise.all(pages.map(p=>p.reload()));
    for(const [i,p] of pages.entries()){
      const url=origin+'/api/'+(index?'party/'+game:'rooms')+'/'+code+'/state?token='+credentials[i].token;
      const state=await (await contexts[i].request.get(url)).json();
      assert.equal(state.code,code);assert.equal(state.players.length,3);
      assert.equal(index?state.stage:state.round,1);
      assert.equal(index?state.host:state.hostId===credentials[i].playerId,i===0);
      assert.notEqual(index?state.game.phase:state.phase,'lobby');
      await p.getByText(code,{exact:false}).first().waitFor();
      if(index===0)await p.screenshot({path:dir+'/clash-'+i+'.png'});
    }
    if(index===0){
      const labels=rooms.get(code).scene.keywords.map(group=>group[0]);
      for(const [i,p] of pages.entries()){
        await p.fill('#prompt',labels.slice(0,[10,9,5][i]).join('、'));
        await p.tap('#submit');
      }
      for(const p of pages){
        await p.locator('article.work').nth(2).waitFor();
        const cards=await p.locator('article.work b').allTextContents();
        for(const [i,hits] of [10,9,5].entries()){
          assert(cards[i].includes(names[i])&&cards[i].includes(hits+'/10 · '+(hits*10)+' 分'));
        }
        assert.equal(await p.locator('article.work img').count(),0);
      }
      await host.screenshot({path:dir+'/scores.png',fullPage:true});
    }
    assert.deepEqual(errors,[]);
    console.log(game,'passed',code);
  }finally{await Promise.all(contexts.map(c=>c.close()))}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const origin='http://127.0.0.1:'+server.address().port;
    for(const [i,g] of games.entries())await verify(browser,origin,g,i);
  }finally{await browser.close();server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
