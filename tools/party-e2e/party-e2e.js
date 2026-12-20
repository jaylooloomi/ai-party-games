'use strict';
// End-to-end acceptance for the three party-gallery games.
// Two separate mobile-sized browser contexts (host + guest) play each game through the real UI.
// No AI is configured here, so AI-dependent steps are expected to take their honest fallback path.
const path=require('node:path');
const fs=require('node:fs');
const {once}=require('node:events');
const {chromium}=require('playwright-core');
const {server}=require('../../server');

const CHROME=process.env.CHROME_PATH||'C:/Users/User/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const OUT=path.join(__dirname,'artifacts');
const GAMES=['only-teammates','disaster-press','craft-relay'];
const MOBILE={viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'zh-TW'};
const HOST_NAME='阿甲',GUEST_NAME='小乙';
const results=[];
// Socket of each seat's most recent SSE stream, keyed by seat token (observed through the public server API).
const streams=new Map();
let MODE='no-ai';
// Mock OpenAI-compatible endpoint on localhost: exercises the real AI code path with fixed, clearly fake replies.
const aiHits={secretGuess:0,disasterPlan:0,disasterOutcomes:0};
const http=require('node:http');
const mockAI=http.createServer(async(req,res)=>{
  let raw='';for await(const c of req)raw+=c;
  const {messages}=JSON.parse(raw);const directive=messages[0].content,user=messages[1].content;
  let out;
  if(directive.startsWith('Guess one')){aiHits.secretGuess++;out={guess:'模擬猜測'};}
  else if(directive.includes('"outcomes"')){aiHits.disasterOutcomes++;out={outcomes:JSON.parse(user).plans.map(p=>({id:p.id,story:'（模擬 AI）大家笑成一團'}))};}
  else {aiHits.disasterPlan++;out={plan:'（模擬 AI）把問題交給鳳梨處理'};}
  res.writeHead(200,{'Content-Type':'application/json'});
  res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(out)}}]}));
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function check(name,ok,detail=''){
  results.push({name,ok:Boolean(ok),detail});
  console.log((ok?'PASS ':'FAIL ')+name+(detail?' — '+detail:''));
}

async function noOverflow(page){
  return page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth<=1);
}

async function shot(page,name){
  fs.mkdirSync(OUT,{recursive:true});
  await page.screenshot({path:path.join(OUT,MODE+'-'+name+'.png'),fullPage:true});
}

// Pointer drawing on the canvas, using real mouse events (Chromium maps them to pointer events).
async function drawStroke(page,canvas){
  await canvas.scrollIntoViewIfNeeded();
  const b=await canvas.boundingBox();
  await page.mouse.move(b.x+20,b.y+20);
  await page.mouse.down();
  await page.mouse.move(b.x+b.width-20,b.y+b.height-20,{steps:10});
  await page.mouse.up();
}

// Fill and submit the visible game form for this page, if the page's player may act now.
async function submitIfPossible(page){
  const submit=page.locator('#game-form:not([hidden]) > button:not([disabled])');
  if(!(await submit.count()))return false;
  const fields=page.locator('#game-form textarea, #game-form select, #game-form canvas');
  const n=await fields.count();
  for(let i=0;i<n;i++){
    const el=fields.nth(i);
    const tag=await el.evaluate(x=>x.tagName);
    if(tag==='CANVAS')await drawStroke(page,el);
    else if(tag==='TEXTAREA')await el.fill('測試答案');
    else {
      // choice fields: first field gets option 0, second gets option 1 (craft-relay needs two different materials)
      const sel=await el.evaluate(x=>x.name);
      await el.selectOption({index:sel==='b'?1:0});
    }
  }
  await submit.first().click();
  return true;
}

// Click the one enabled host control that advances the game (never the finish or other actions).
async function advanceIfPossible(host){
  const buttons=host.locator('#controls button:not([disabled])');
  const n=await buttons.count();
  for(let i=0;i<n;i++){
    const b=buttons.nth(i);
    const text=(await b.textContent())||'';
    if(/回遊戲館|All games/.test(text))continue;
    await b.click();
    return true;
  }
  return false;
}

async function finished(host){
  return (await host.locator('#controls button',{hasText:/回遊戲館|All games/}).count())>0;
}

// Drive a game to its finish screen. Each loop: let any player with an open form submit,
// otherwise let the host advance. Records mobile overflow at every step.
async function playToEnd(slug,host,guest,overflowSeen,onFirstSubmit){
  const pages=[host,guest];
  for(let step=0;step<300;step++){
    if(await finished(host))return step;
    if(process.env.E2E_TRACE)console.log('TRACE',slug,step,(await host.locator('#heading').textContent()),'|',(await host.locator('#detail').textContent()),'| guest:',(await guest.locator('#heading').textContent()));
    for(const p of pages){
      if(!(await noOverflow(p)))overflowSeen.push(slug+' step '+step);
    }
    let acted=false;
    for(const p of pages){
      if(await submitIfPossible(p)){acted=true;if(onFirstSubmit){await onFirstSubmit();onFirstSubmit=null;}break;}
    }
    if(acted){await sleep(500);continue;}
    // Let pushed state reach every page before the host advances; advancing early would skip a player's turn.
    await sleep(700);
    for(const p of pages)if(!acted&&await submitIfPossible(p))acted=true;
    if(acted){await sleep(500);continue;}
    if(await advanceIfPossible(host)){await sleep(500);continue;}
    await sleep(300);
  }
  throw new Error(slug+' did not reach the finish screen within 300 steps');
}

async function openRoomAs(ctx,url,name,mode){
  const page=await ctx.newPage();
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.fill('#name',name);
  if(mode==='create')await page.click('button[value=create]');
  else await page.click('button[value=join]');
  await page.waitForSelector('#room:not([hidden])',{timeout:10000});
  return page;
}

async function playGame(browser,base,slug){
  const label=MODE+' '+slug;
  const hitsBefore={...aiHits};
  const hostCtx=await browser.newContext(MOBILE);
  const guestCtx=await browser.newContext(MOBILE);
  const host=await openRoomAs(hostCtx,base+'/party/'+slug,HOST_NAME,'create');
  const code=(await host.locator('#lobby strong').textContent()).replace('房間代號 ','').trim();
  check(label+': host creates room with a five-character code',/^[A-Z0-9]{5}$/.test(code),code);
  await shot(host,slug+'-01-host-lobby');

  // Guest opens the invite link (its own browser context, so its own sessionStorage).
  const guest=await openRoomAs(guestCtx,base+'/party/'+slug+'?room='+code,GUEST_NAME,'join');
  await host.waitForFunction(n=>document.getElementById('lobby').textContent.includes(n),GUEST_NAME,{timeout:8000});
  check(label+': guest joins via invite and host sees both names',true);
  await shot(guest,slug+'-02-guest-lobby');

  // Host starts.
  await host.locator('#controls button',{hasText:'開始遊戲'}).click();
  await host.waitForFunction(()=>!document.getElementById('game-form').hidden||document.getElementById('controls').textContent.includes('收卷')||document.getElementById('controls').textContent.includes('處理中'),null,{timeout:10000}).catch(()=>{});
  await sleep(500);

  const token=await host.evaluate(s=>{try{return JSON.parse(sessionStorage.getItem('prompt-clash-party:'+s)).token;}catch{return null;}},slug);
  const overflowSeen=[];
  let midShot=false;
  const steps=await playToEnd(slug,host,guest,overflowSeen,async()=>{
    // Reconnect drill mid-game: cut the guest's event stream from the server side (a real
    // connection loss), then check the browser notices, reconnects, and resyncs to the same screen.
    const guestToken=await guest.evaluate(x=>JSON.parse(sessionStorage.getItem('prompt-clash-party:'+x)).token,slug);
    const sock=streams.get(guestToken);
    if(!sock)throw new Error('no event stream seen for guest');
    sock.destroy();
    let dropSeen=false;
    for(let t=0;t<40&&!dropSeen;t++){
      await sleep(100);
      dropSeen=(await guest.locator('#connection').textContent()).includes('連線中斷');
    }
    check(label+': guest UI shows 連線中斷 when the stream is cut',dropSeen);
    try{
      await guest.waitForFunction(()=>document.getElementById('connection').textContent.includes('已連線'),null,{timeout:15000});
      check(label+': guest reconnects after network drop',true);
    }catch{check(label+': guest reconnects after network drop',false,'connection status never returned to 已連線');}
    await sleep(800);
    // Resync: the guest's rendered heading must match what the server now reports for the guest's own seat.
    // (Host and guest views legitimately differ by role, so compare each seat against its own server view.)
    const serverView=await (await fetch(base+'/api/party/'+slug+'/'+code+'/state?token='+guestToken)).json();
    const guestHeading=(await guest.locator('#heading').textContent()).trim();
    check(label+': guest resyncs to server view after reconnect',guestHeading===serverView.game.heading.trim(),guestHeading);
    await shot(host,slug+'-03-host-mid');
    midShot=true;
  });
  check(label+': full game plays to the finish screen with UI only',steps>0,steps+' steps');
  check(label+': mid-game screenshot taken',midShot);
  check(label+': no horizontal overflow on a 390px phone at any step',overflowSeen.length===0,overflowSeen.slice(0,3).join('; '));

  // Reload keeps the same tab's seat (reconnect via sessionStorage).
  await guest.reload({waitUntil:'domcontentloaded'});
  await guest.waitForSelector('#room:not([hidden])',{timeout:10000}).catch(()=>{});
  check(label+': guest reload restores its room seat',await guest.locator('#room').isVisible());

  const finishText=await host.locator('#heading').textContent();
  check(label+': finish screen shows a result heading',finishText.trim().length>0,finishText.trim());
  await shot(host,slug+'-04-host-finish');
  await shot(guest,slug+'-05-guest-finish');

  // Secrets: the seat token must not appear in the rendered page or its diagnostic log.
  const leak=token?await host.evaluate(t=>document.body.innerHTML.includes(t),token):false;
  check(label+': seat token never rendered on screen',token&&!leak);

  // AI path: with the mock, each AI step must actually be called and never fail; without it, the UI must say so.
  const expectKinds={'only-teammates':['secretGuess'],'disaster-press':['disasterPlan','disasterOutcomes'],'craft-relay':[]}[slug];
  const logText=await host.locator('#support-log').textContent();
  if(MODE==='mock-ai'){
    for(const k of expectKinds)check(label+': AI '+k+' called every round',aiHits[k]-hitsBefore[k]>=3,String(aiHits[k]-hitsBefore[k]));
    check(label+': no AI failure in log',!logText.includes('AI 未完成'));
    if(slug==='only-teammates'){
      const detail=await host.locator('#detail').textContent();
      check(label+': all three rounds scored',detail.includes('3／3'),detail.trim());
    }
  }else if(expectKinds.length){
    check(label+': no AI call made when AI is not configured',expectKinds.every(k=>aiHits[k]===hitsBefore[k]));
  }

  await hostCtx.close();await guestCtx.close();
}

async function roomIsolation(browser,base){
  // A code from one game must not open a room of another game.
  const hostCtx=await browser.newContext(MOBILE);
  const host=await openRoomAs(hostCtx,base+'/party/only-teammates',HOST_NAME,'create');
  const code=(await host.locator('#lobby strong').textContent()).replace('房間代號 ','').trim();
  const ctx=await browser.newContext(MOBILE);
  const page=await ctx.newPage();
  await page.goto(base+'/party/craft-relay',{waitUntil:'domcontentloaded'});
  await page.fill('#name','錯房');
  await page.fill('#code',code);
  await page.click('button[value=join]');
  await page.waitForFunction(()=>document.getElementById('problem').textContent.trim().length>0,null,{timeout:8000});
  const problem=await page.locator('#problem').textContent();
  check('isolation: another game\'s room code is rejected',!(await page.locator('#room').isVisible()),problem.trim());
  await hostCtx.close();await ctx.close();
}

async function galleryLanding(browser,base){
  const ctx=await browser.newContext(MOBILE);
  const page=await ctx.newPage();
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  // The deck renders one active card at a time; step through all four and read the start link each time.
  const seen=[];
  for(let i=0;i<4;i++){
    seen.push(await page.locator('#arcade-start').getAttribute('href'));
    await page.click('#arcade-next');
  }
  const expected=['/prompt-clash',...GAMES.map(s=>'/party/'+s)];
  check('gallery: deck links to all four games in order',JSON.stringify(seen)===JSON.stringify(expected),seen.join(' '));
  for(const href of expected){
    const status=(await page.request.get(base+href)).status();
    check('gallery: '+href+' responds 200',status===200,String(status));
  }
  check('gallery: no horizontal overflow on phone',await noOverflow(page));
  await shot(page,'00-gallery');
  await ctx.close();
}

async function main(){
  const browser=await chromium.launch({executablePath:CHROME,headless:true});
  server.prependListener('request',req=>{
    if(!req.url.includes('/events?token='))return;
    streams.set(new URL(req.url,'http://local').searchParams.get('token'),req.socket);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  process.env.PROMPT_CLASH_LOG=process.env.PROMPT_CLASH_LOG||'off';
  try{
    await galleryLanding(browser,base);
    for(const mode of ['no-ai','mock-ai']){
      MODE=mode;
      if(mode==='mock-ai'){
        mockAI.listen(0,'127.0.0.1');await once(mockAI,'listening');
        process.env.PARTY_AI_URL='http://127.0.0.1:'+mockAI.address().port+'/v1/chat/completions';
        process.env.PARTY_AI_MODEL='mock';
      }else{delete process.env.PARTY_AI_URL;delete process.env.PARTY_AI_MODEL;}
      for(const slug of GAMES){
        try{await playGame(browser,base,slug);}
        catch(e){check(mode+' '+slug+': run completed without error',false,e.message);}
      }
    }
    mockAI.close();
    try{await roomIsolation(browser,base);}
    catch(e){check('isolation: run completed without error',false,e.message);}
  }finally{
    await browser.close();
    server.closeAllConnections();
    await new Promise(r=>server.close(r));
  }
  const failed=results.filter(r=>!r.ok);
  console.log('\n'+(results.length-failed.length)+' / '+results.length+' checks passed');
  console.log('Note: AI was either unset or a local mock; no real AI model was verified.');
  process.exitCode=failed.length?1:0;
}

module.exports={playToEnd};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
