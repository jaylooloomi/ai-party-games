'use strict';
// Image generation through the local Antigravity CLI (agy). Opt-in with PC_IMAGE_PROVIDER=agy.
// Only server-owned scene and feature strings may reach the CLI.
// agy runs sandboxed without auto-approved tools, in an empty temp directory, with a minimal environment.
// The only thing read back is the single image artifact agy writes into its conversation folder.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFile}=require('node:child_process');
const {createQuota}=require('./agy-quota');

const MAX_BYTES=3*1024*1024,ID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const METADATA=new Set(['.system_generated','.user_uploaded','scratch']);
const fail=(code,retryable=false)=>Object.assign(new Error(code),{code,retryable});

const {DECK}=require('./game');
// Inputs select values from the bundled deck. Neither their spelling nor their order
// is copied to argv. A reference is always the exact, locally authored prompt.
function sceneText(spec){
  const scene=DECK.find(item=>item.id===spec?.sceneId);
  if(!scene)throw fail('provider-invalid-scene');
  if(spec.kind==='reference')return scene.prompt;
  if(spec.kind!=='player'||!Array.isArray(spec.hits))throw fail('provider-invalid-scene');
  const labels=scene.keywords.map(group=>group[0]).filter(label=>spec.hits.includes(label));
  if(!labels.length)throw fail('provider-no-features');
  return labels.join('、');
}
function instruction(spec){
  return "Use only Antigravity's built-in image generation to create exactly one square image (JPEG or PNG) "+
    'and save it as a standalone artifact in this conversation. Never run commands, open a browser, '+
    'read other files or use external services. If unavailable, stop. Depict this scene: '+sceneText(spec);
}
function args(spec,timeoutSeconds){
  return ['-p',instruction(spec),'--output-format','json','--sandbox','--print-timeout',timeoutSeconds+'s','--disable-slash-commands'];
}

function imageInfo(bytes){
  if(bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR')
    return {type:'image/png',width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
  if(bytes[0]===0xff&&bytes[1]===0xd8){
    // Walk JPEG segments to the first start-of-frame marker for the dimensions.
    let i=2;
    while(i+9<bytes.length){
      if(bytes[i]!==0xff){i++;continue;}
      const m=bytes[i+1];
      if(m===0xd8||m===0x01||(m>=0xd0&&m<=0xd7)){i+=2;continue;}
      const len=bytes.readUInt16BE(i+2);
      if(m>=0xc0&&m<=0xcf&&![0xc4,0xc8,0xcc].includes(m))return {type:'image/jpeg',height:bytes.readUInt16BE(i+5),width:bytes.readUInt16BE(i+7)};
      i+=2+len;
    }
  }
  return null;
}

// Read the single image a conversation produced. Mirrors tools/Read-AgyArtifact.ps1 without needing PowerShell 7.
function readArtifact(brainRoot,conversationId,startedMs,now=Date.now()){
  if(!ID.test(conversationId))throw fail('provider-invalid-id');
  const dir=path.join(brainRoot,conversationId);
  let st;
  try{st=fs.lstatSync(dir);}catch{throw fail('provider-missing-artifact');}
  if(!st.isDirectory()||st.isSymbolicLink()||fs.realpathSync(dir)!==path.join(fs.realpathSync(brainRoot),conversationId))throw fail('provider-unsafe-path');
  if(st.birthtimeMs<startedMs-1000)throw fail('provider-old-artifact');
  const files=fs.readdirSync(dir,{withFileTypes:true}).filter(e=>!(e.isDirectory()&&METADATA.has(e.name)));
  if(files.length!==1)throw fail('provider-artifact-count');
  const f=files[0],file=path.join(dir,f.name);
  if(!f.isFile()||!/\.(?:png|jpe?g)$/i.test(f.name))throw fail('provider-nonimage');
  const fst=fs.lstatSync(file);
  if(fst.isSymbolicLink()||fst.mtimeMs<startedMs-1000||fst.mtimeMs>now+1000)throw fail('provider-old-artifact');
  if(fst.size<64||fst.size>MAX_BYTES)throw fail('provider-image-too-large');
  const bytes=fs.readFileSync(file);
  const info=imageInfo(bytes);
  if(!info||(info.type==='image/png')!==/\.png$/i.test(f.name))throw fail('provider-invalid-image');
  if(info.width!==info.height||info.width<64||info.width>4096)throw fail('provider-invalid-image');
  return {bytes,type:info.type};
}

// When agy produced no image, look in its own transcript for an image-quota error and the reset delay.
// Returns the delay in ms (or a default hour if no delay is stated), or null when it was not a quota error.
function quotaRetryMs(brainRoot,conversationId){
  if(!ID.test(conversationId))return null;
  let text='';
  try{
    const file=path.join(brainRoot,conversationId,'.system_generated','logs','transcript.jsonl');
    const fd=fs.openSync(file,'r');
    try{const size=fs.fstatSync(fd).size,len=Math.min(size,200000),buf=Buffer.alloc(len);fs.readSync(fd,buf,0,len,size-len);text=buf.toString('utf8');}
    finally{fs.closeSync(fd);}
  }catch{return null;}
  return quotaDelay(text);
}
function quotaDelay(text){
  if(!/RESOURCE_EXHAUSTED|quota (?:exceeded|exhausted)|exhausted your capacity/i.test(text))return null;
  const m=/(?:reset(?:s)? (?:after|in)|retry (?:after|in))\s+(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?/i.exec(text);
  const ms=m?((+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0))*1000:0;
  return Number.isSafeInteger(ms)&&ms>0?ms:3600000;
}

function defaultRun(exe,argv,{cwd,env,timeoutMs,signal}){
  return new Promise((resolve,reject)=>{
    execFile(exe,argv,{cwd,env,timeout:timeoutMs,maxBuffer:65536,windowsHide:true,signal},(err,stdout,stderr)=>{
      if(err)return reject(Object.assign(err,{stdout,stderr}));
      resolve(stdout);
    });
  });
}

function createAgyGenerator({
  exe=path.join(process.env.LOCALAPPDATA||'',  'agy','bin','agy.exe'),
  brainRoot=path.join(os.homedir(),'.gemini','antigravity-cli','brain'),
  run=defaultRun,concurrency=2,timeoutSeconds=100,now=()=>Date.now(),quota=createQuota({now})
}={}){
  let active=0;
  const waiting=[];
  function quotaError(){
    const {reason,retryAt}=quota.status();
    return reason?Object.assign(fail(reason),{retryAt}):null;
  }
  function drainBlocked(){
    if(!waiting.length)return;
    const error=quotaError();
    if(error)for(const entry of waiting.splice(0))entry.reject(error);
  }
  async function slot(signal){
    if(active<concurrency){active++;return;}
    await new Promise((resolve,reject)=>{
      const abort=()=>{
        const i=waiting.indexOf(entry);
        if(i>=0){waiting.splice(i,1);reject(fail('generation-timeout'));}
      };
      const entry={
        resolve(){signal?.removeEventListener('abort',abort);resolve();},
        reject(err){signal?.removeEventListener('abort',abort);reject(err);}
      };
      waiting.push(entry);
      signal?.addEventListener('abort',abort,{once:true});
    });
  }
  function release(){const next=waiting.shift();if(next)next.resolve();else active--;}

  async function generate(spec,_seedKey,signal){
    const argv=args(spec,timeoutSeconds);
    if(signal?.aborted)throw fail('generation-timeout');
    const blocked=quotaError();
    if(blocked)throw blocked;
    await slot(signal);
    let cwd;
    try{
      if(signal?.aborted)throw fail('generation-timeout');
      cwd=fs.mkdtempSync(path.join(os.tmpdir(),'pc-agy-'));
      const env={};
      for(const k of ['SystemRoot','USERPROFILE','LOCALAPPDATA','APPDATA','TEMP','TMP','HOME'])if(process.env[k])env[k]=process.env[k];
      const started=now();
      let out;
      // Check again after queueing and durably count the attempt before launching agy.
      quota.reserve();
      drainBlocked();
      try{out=await run(exe,argv,{cwd,env,timeoutMs:(timeoutSeconds+15)*1000,signal});}
      catch(e){
        if(signal?.aborted)throw fail('generation-timeout');
        const delay=quotaDelay([e?.stdout,e?.stderr].join(' '));
        if(delay)throw quota.block(delay);
        throw fail(e?.code==='ENOENT'?'provider-unavailable':'provider-network');
      }
      let reply;
      try{reply=JSON.parse(String(out));}catch{
        const delay=quotaDelay(out);
        if(delay)throw quota.block(delay);
        throw fail('provider-invalid-reply');
      }
      if(reply?.status!=='SUCCESS'||typeof reply.conversation_id!=='string'){
        const delay=quotaRetryMs(brainRoot,reply?.conversation_id)??quotaDelay(out);
        if(delay)throw quota.block(delay);
        throw fail('provider-failed');
      }
      try{return readArtifact(brainRoot,reply.conversation_id,started,now());}
      catch(e){
        if(!['provider-artifact-count','provider-missing-artifact'].includes(e.code))throw e;
        const wait=quotaRetryMs(brainRoot,reply.conversation_id)??quotaDelay(out);
        if(wait===null)throw e;
        throw quota.block(wait);
      }
    }finally{
      drainBlocked();
      release();
      if(cwd)fs.rmSync(cwd,{recursive:true,force:true});
    }
  }
  generate.status=quota.status;
  return generate;
}

module.exports={createAgyGenerator,readArtifact,instruction,sceneText,args,imageInfo};
