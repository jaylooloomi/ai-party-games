'use strict';
// Development only. The operator runs each approved CLI command separately.
// The game process has no agent execution capability.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {setTimeout:sleep}=require('node:timers/promises');
const assert=require('node:assert/strict');
const prompts=['雨後夜市，窄巷路面反光，桌椅上方掛著燈籠','雨後夜市，窄巷路面反光，攤位前擺著桌椅'];
const art=[
  'Square pixel art of a rainy Taiwan night market, narrow alley, reflected light on wet pavement, tables and chairs beneath glowing red lanterns.',
  'Square watercolor of a rainy Taiwan night market, narrow alley, blue reflections on wet pavement, tables and chairs beside food stalls. Cool blue palette, no lanterns.'
];
function command(i){
  assert(i===0||i===1);
  const prompt="Use only Antigravity's built-in image generation to create one genuine image. "+art[i]+
    " Save a standalone JPEG or PNG in this conversation's artifacts. Use normal artifact tools only. Never run terminal commands, open a browser, use outside providers, purchase credits, create mocks or read other files. Stop if unavailable. No SVG or base64.";
  return ['-p',prompt,'--output-format','json','--sandbox','--print-timeout','75s','--disable-slash-commands'];
}
function accept(receipt,slot,seen){
  assert.equal(receipt.slot,slot);
  assert.equal(receipt.status,'SUCCESS');
  assert.match(receipt.conversation_id,/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  const id=receipt.conversation_id.toLowerCase();
  assert(!seen.has(id));seen.add(id);
  return id;
}
function distinct(records,record){
  assert(!records.some(x=>x.sha256===record.sha256||x.pixels===record.pixels),'duplicate image');
  records.push(record);
}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex').toUpperCase();
async function run(){
  assert(process.env.NODE_ENV==='development'&&process.env.PC_AGY_FIXED==='1');
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pc-agy-pair-'));
  const pwsh=process.env.PC_PWSH;
  process.env={SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE,
    LOCALAPPDATA:process.env.LOCALAPPDATA,TEMP:process.env.TEMP,TMP:process.env.TMP,
    NODE_ENV:'development',PC_AGY_FIXED:'1',PROMPT_CLASH_LOG:'off'};
  const log=x=>{const line=JSON.stringify(x);fs.appendFileSync(path.join(root,'audit.jsonl'),line+'\n');console.log(line)};
  const seen=new Set(),records=[],reserved=new Set();
  let queue=Promise.resolve(),halt=false;
  const game=require('../lib/game');
  game.shuffledDeck=()=>[game.DECK[0]];
  let room,players;
  console.log('run-directory',path.basename(root));
  // This process serves exactly one private, loopback-only game.
  const images=require('../lib/images');
  images.generateImage=async(prompt,seed,signal)=>{
    const i=prompts.indexOf(prompt);
    assert(i>=0&&room?.submissions.get(players[i].playerId)?.prompt===prompt&&seed===room.code+room.round+room.submissions.get(players[i].playerId).entryId&&!reserved.has(i));reserved.add(i);
    const job=queue.then(async()=>{
      assert(!halt&&!signal.aborted);
      const slot=i+1,dir=path.join(root,String(slot));
      fs.mkdirSync(dir);
      const receiptPath=path.join(root,slot+'.json');
      const ready=Date.now();
      log({slot,phase:'awaiting-approval',ready});
      while(!fs.existsSync(receiptPath))await sleep(250,undefined,{signal});
      const reply=JSON.parse(fs.readFileSync(receiptPath,'utf8'));
      const id=accept(reply,slot,seen);
      assert(reply.started>=ready&&reply.started<=Date.now());
      const dest=path.join(root,slot+'.img');
      const result=JSON.parse(execFileSync(pwsh,['-NoProfile','-NonInteractive','-File',
        path.join(__dirname,'Read-AgyArtifact.ps1'),'-ConversationId',id,'-StartedMs',String(reply.started),
        '-Destination',dest],{timeout:20000,stdio:['ignore','pipe','pipe']}));
      const bytes=fs.readFileSync(dest);
      assert.equal(hash(bytes),result.sha256);
      distinct(records,result);
      log({slot,phase:'decoded',...result});
      return {bytes,type:result.type};
    });
    queue=job.catch(e=>{
      halt=true;
      const reason=String(e.stderr||'').match(/unsafe-path|invalid-id|old-directory|artifact-count|unsafe-artifact|unexpected-content|expired|dimensions|size|format|changed/)?.[0];
      log({slot:i+1,phase:'rejected',reason:reason||e.code||'invalid-result'});
    });
    return job;
  };
  const {server,rooms}=require('../server');
  const guard=crypto.randomUUID();
  const handle=server.listeners('request')[0];
  server.removeListener('request',handle);
  server.on('request',(req,res)=>req.headers['x-local-run']===guard?handle(req,res):res.writeHead(403).end());
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const host='http://127.0.0.1:'+server.address().port;
  const headers={'x-local-run':guard,'Content-Type':'application/json'};
  const get=url=>fetch(host+url,{headers,redirect:'error'});
  async function post(url,body){
    const r=await fetch(host+url,{method:'POST',headers,body:JSON.stringify(body),redirect:'error'});
    assert(r.ok);return r.json();
  }
  try{
    const a=await post('/api/rooms',{name:'甲',rounds:1});
    const base='/api/rooms/'+a.code,b=await post(base+'/join',{name:'乙'});
    room=rooms.get(a.code);
    const state=async()=> (await get(base+'/state?token='+a.token)).json();
    await post(base+'/start',{token:a.token});
    const {round}=await state();
    assert.equal(round,1);
    players=[a,b];
    for(const [i,p] of players.entries()){
      assert((await post(base+'/submit',{round,token:p.token,prompt:prompts[i]})).ok);
      log({slot:i+1,phase:'accepted',round});
    }
    let s=await state();
    while(s.phase==='generating'){await sleep(300);s=await state()}
    assert.equal(s.phase,'finished');
    for(const [i,p] of players.entries()){
      const x=s.results.find(r=>r.playerId===p.playerId);
      assert(x.prompt===prompts[i]&&x.roundPoints===(6-i)*10&&x.winner===(i===0));
      let sha256=null;
      if(x.imageUrl){
        const response=await get(x.imageUrl);
        assert(response.ok);
        sha256=hash(Buffer.from(await response.arrayBuffer()));
        assert.equal(sha256,records[i].sha256);
      }
      log({slot:i+1,phase:'revealed',round,hits:x.hits.length,score:x.roundPoints,image:x.imageStatus,sha256});
    }
    assert.equal(records.length,2);
  }finally{server.closeAllConnections();server.close()}
}
module.exports={accept,command,distinct,prompts};
if(require.main===module)run().catch(e=>{console.error('local validation failed',e.code);process.exitCode=1});
