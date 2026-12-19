'use strict';
const fs=require('node:fs'), p=require('node:path'), os=require('node:os'), cp=require('node:child_process'), rl=require('node:readline');
const {promisify}=require('node:util');
const assert=require('node:assert/strict');
const run=promisify(cp.execFile);
const entry=p.join(__dirname,'agy-local.cjs');
const cleanEnv={SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE,
 LOCALAPPDATA:process.env.LOCALAPPDATA,TEMP:process.env.TEMP,TMP:process.env.TMP,
 NODE_ENV:'development',PC_AGY_FIXED:'1',PC_PWSH:process.env.PC_PWSH};
const agy=p.join(process.env.LOCALAPPDATA,'agy','bin','agy.exe');
const cwd=p.resolve(__dirname,'..');
const req=require(entry);
const validator=cp.spawn(process.execPath,[entry],{env:cleanEnv,cwd,windowsHide:true,stdio:['ignore','pipe','pipe']});
const captured=new Set(),seen=new Set(),times=[];
let root,failed=false,finished=false,active;
const stopper=setTimeout(()=>fail('PAIR_DEADLINE'),230000);
function fail(tag){
 if(failed||finished)return;
 failed=true;console.error('HANDOFF_FAILED '+tag);
 if(active)active.abort();
 validator.kill(); process.exitCode=1;
}
validator.stderr.on('data',x=>process.stderr.write(x));
validator.on('error',()=>fail('VALIDATOR_START'));
validator.on('exit',code=>{
 finished=true;clearTimeout(stopper);
 if(active)active.abort();
 console.log(JSON.stringify({phase:'pair-finished',exit:code,imageCommandMs:times}));
 if(code!==0)process.exitCode=1;
});
const r=rl.createInterface({input:validator.stdout});
r.on('line',line=>{
 console.log(line);
 if(line.startsWith('run-directory ')){
   const name=line.slice(14).trim();
   if(!/^pc-agy-pair-[A-Za-z0-9]+$/.test(name))return fail('RUN_DIR');
   root=p.join(os.tmpdir(),name);return;
 }
 if(!line.startsWith('{'))return;
 let x;try{x=JSON.parse(line)}catch{return fail('BAD_EVENT')}
 if(x.phase!=='awaiting-approval'||failed||finished)return;
 if(!root||![1,2].includes(x.slot)||captured.has(x.slot)||active||x.slot!==captured.size+1)return fail('BAD_SLOT');
 captured.add(x.slot);
 const started=Date.now(), signal=new AbortController();
 active=signal;
 console.log(JSON.stringify({slot:x.slot,phase:'agy-started',effort:'default'}));
 const flags=req.command(x.slot-1);
 const dir=p.join(root,String(x.slot));
 run(agy,flags,{cwd:dir,windowsHide:true,encoding:'utf8',timeout:95000,maxBuffer:262144,signal:signal.signal})
   .then(({stdout})=>{
     const j=JSON.parse(stdout);
     if(j.status!=='SUCCESS')throw new Error('AGY_STATUS_'+String(j.status).replace(/[^A-Z_]/g,'').slice(0,18));
     const id=req.accept({slot:x.slot,status:j.status,conversation_id:j.conversation_id},x.slot,seen);
     if(failed||finished||started<x.ready)throw new Error('STALE_RUN');
     const final=p.join(root,x.slot+'.json'), st=final+'.new';
     fs.writeFileSync(st,JSON.stringify({slot:x.slot,status:'SUCCESS',conversation_id:id,started}),{flag:'wx'});
     if(fs.existsSync(final))throw new Error('RECEIPT_EXISTS');
     fs.renameSync(st,final);
     times.push(Date.now()-started);
     console.log(JSON.stringify({slot:x.slot,phase:'agy-receipt',durationMs:times.at(-1)}));
   })
   .catch(e=>{if(!finished)fail((/^[A-Z_]+$/.test(e.message)?e.message:(e.code||'AGY_COMMAND')).slice(0,60));})
   .finally(()=>{if(active===signal)active=undefined;});
});
