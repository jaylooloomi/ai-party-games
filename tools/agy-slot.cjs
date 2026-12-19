'use strict';
// Separate operator process. Never run the game server or this wrapper elevated.
// Only the fixed agy executable invocation may receive a scoped approval.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {command,accept}=require('./agy-local.cjs');
function active(lines,slot,now){
  const last=lines.filter(x=>x.slot===slot).at(-1);
  assert(last?.phase==='awaiting-approval'&&now>=last.ready&&now-last.ready<480000);
  if(slot===2)assert(lines.some(x=>x.slot===1&&x.phase==='decoded'));
}
function main(){
  assert(process.env.NODE_ENV==='development'&&process.env.PC_AGY_FIXED==='1');
  const [name,num]=process.argv.slice(2);
  assert.match(name,/^pc-agy-pair-[a-zA-Z0-9_-]{6}$/);
  assert(num==='1'||num==='2');
  const slot=Number(num),root=path.join(os.tmpdir(),name),cwd=path.join(root,num);
  for(const dir of [root,cwd])assert(fs.lstatSync(dir).isDirectory()&&fs.realpathSync(dir)===dir);
  const audit=()=>fs.readFileSync(path.join(root,'audit.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  active(audit(),slot,Date.now());
  assert(!fs.readdirSync(cwd).length);
  fs.writeFileSync(path.join(root,num+'.once'),'',{flag:'wx'});
  const started=Date.now();
  let receipt={slot,started,status:'FAILED'};
  try{
    const env={};
    for(const k of ['SystemRoot','USERPROFILE','LOCALAPPDATA','APPDATA','TEMP','TMP'])
      env[k]=process.env[k];
    const exe=path.join(env.LOCALAPPDATA,'agy','bin','agy.exe');
    const output=execFileSync(exe,command(slot-1),{cwd,env,stdio:['ignore','pipe','pipe'],timeout:90000,maxBuffer:65536});
    const reply=JSON.parse(output);
    const id=accept({slot,status:reply.status,conversation_id:reply.conversation_id},slot,new Set());
    receipt={slot,started,status:'SUCCESS',conversation_id:id};
  }finally{
    const tmp=path.join(root,num+'.tmp');
    fs.writeFileSync(tmp,JSON.stringify(receipt),{flag:'wx'});
    fs.linkSync(tmp,path.join(root,num+'.json'));
    console.log(JSON.stringify({slot,elapsedMs:Date.now()-started,status:receipt.status}));
  }
}
module.exports={active};
if(require.main===module)try{main()}catch{console.error('Fixed invocation rejected or failed');process.exitCode=1}
