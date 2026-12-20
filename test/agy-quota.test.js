'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const {createQuota}=require('../lib/agy-quota');
const {createAgyGenerator}=require('../lib/agy-images');
const {createSceneCache}=require('../lib/scenes');
const {DECK}=require('../lib/game');
const spec={kind:'player',sceneId:DECK[0].id,hits:['雨']};

function temp(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'party-quota-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}

test('daily limit persists, can change while running, and resets at local midnight',t=>{
  const dir=temp(t);
  let time=new Date(2026,5,20,23,59,30).getTime();
  const now=()=>time;
  const quota=createQuota({dir,now});
  assert.deepEqual(quota.status(),{used:0,limit:null,reason:null,retryAt:null});
  quota.reserve();
  const second=createQuota({dir,now});
  second.setLimit(1);
  assert.throws(()=>quota.reserve(),{code:'provider-daily-limit',retryAt:time+30000});
  assert.equal(second.status().used,1);
  second.setLimit(2);
  quota.reserve();
  assert.equal(second.status().used,2);
  time+=30000;
  assert.deepEqual(createQuota({dir,now}).status(),{used:0,limit:2,reason:null,retryAt:null});
  assert.throws(()=>quota.setLimit(-1));
  second.setLimit(0);
  assert.throws(()=>quota.reserve(),{code:'provider-daily-limit',retryAt:null});
  second.setLimit(null);
  quota.reserve();
  assert.equal(second.status().used,1);
});

test('concurrent rooms share the cap, including failed attempts, but unstarted jobs cost nothing',async t=>{
  const dir=temp(t);
  const quota=createQuota({dir});
  quota.setLimit(2);
  let calls=0;
  const run=async()=>{calls++;return '{"status":"FAILED"}';};
  const gen=createAgyGenerator({quota,run,concurrency:2});
  await assert.rejects(gen({...spec,hits:[]}),{code:'provider-no-features'});
  await assert.rejects(gen(spec,null,AbortSignal.abort()),{code:'generation-timeout'});
  assert.equal(gen.status().used,0);
  const outcomes=await Promise.allSettled(Array.from({length:10},(_,i)=>gen(spec,'room-'+i)));
  assert.equal(calls,2);
  assert.equal(outcomes.filter(r=>r.reason.code==='provider-daily-limit').length,8);
  const restarted=createAgyGenerator({run,quota:createQuota({dir})});
  await assert.rejects(restarted(spec),{code:'provider-daily-limit'});
  assert.equal(calls,2);
  const record=JSON.parse(fs.readFileSync(path.join(dir,'usage.json'),'utf8'));
  assert.deepEqual(Object.keys(record).sort(),['blockedUntil','day','limit','used']);
});

test('provider cooldown blocks queued and restarted jobs across midnight and ignores local limit changes',async t=>{
  const dir=temp(t);
  let time=new Date(2026,5,20,23,59,58).getTime(),calls=0;
  const now=()=>time;
  const run=async()=>{
    calls++;
    if(calls===1)throw Object.assign(new Error(),{stderr:'RESOURCE_EXHAUSTED. Reset after 2m5s.'});
    return '{"status":"FAILED","message":"quota exceeded"}';
  };
  const generator=()=>createAgyGenerator({run,now,concurrency:1,quota:createQuota({dir,now})});
  const gen=generator();
  await Promise.all([1,2,3].map(()=>assert.rejects(gen(spec),{code:'provider-quota',retryAt:time+125000})));
  assert.equal(calls,1);
  time+=10000;
  const restarted=generator();
  createQuota({dir,now}).setLimit(null);
  assert.equal(restarted.status().used,0);
  await assert.rejects(restarted(spec),{code:'provider-quota'});
  assert.equal(calls,1);
  time+=115000;
  await assert.rejects(restarted(spec),{code:'provider-quota',retryAt:time+3600000});
  assert.equal(calls,2);
});

test('unreadable or incomplete counters fail closed without rewriting them',async t=>{
  const dir=temp(t), quota=createQuota({dir});
  const file=path.join(dir,'usage.json');
  const gen=createAgyGenerator({quota,run:()=>assert.fail('must not generate')});
  fs.writeFileSync(file+'.tmp','in progress');
  await assert.rejects(gen(spec),{code:'provider-quota-storage'});
  assert.equal(fs.readFileSync(file+'.tmp','utf8'),'in progress');
  fs.unlinkSync(file+'.tmp');
  fs.writeFileSync(file,'not valid');
  await assert.rejects(gen(spec),{code:'provider-quota-storage'});
  assert.throws(()=>quota.setLimit(12),{code:'provider-quota-storage'});
  assert.equal(fs.readFileSync(file,'utf8'),'not valid');
});

test('optional reference warm-up skips cached scenes and stops at the same cap as players',async t=>{
  const dir=temp(t);
  const quota=createQuota({dir});
  quota.setLimit(1);
  const calls=[];
  fs.writeFileSync(path.join(dir,DECK[0].id+'.jpg'),'cached');
  const cache=createSceneCache({dir,deck:DECK,generate:async (_,seed,signal,id)=>{
    calls.push(id);
    quota.reserve();
    return {type:'image/jpeg',bytes:Buffer.from('new')};
  }});
  assert.equal(cache.size(),1);
  await cache.warm();
  assert.equal(cache.size(),2);
  assert.deepEqual(calls,[DECK[1].id,DECK[2].id]);
  const gen=createAgyGenerator({quota,run:()=>assert.fail('must not generate')});
  await assert.rejects(gen(spec),{code:'provider-daily-limit'});
});

test('quota CLI validates settings and never clears existing usage',t=>{
  const dir=temp(t);
  const cli=(...args)=>spawnSync(process.execPath,[require.resolve('../tools/quota'),...args],
    {encoding:'utf8',windowsHide:true,env:{...process.env,PC_AGY_QUOTA_DIR:dir}});
  const quota=createQuota({dir});
  assert.equal(cli('--limit','1').status,0);
  quota.reserve();
  assert.match(cli().stdout,/已達本機每日上限/);
  for(const invalid of ['-1','1.5','abc',''])assert.equal(cli('--limit',invalid).status,1);
  assert.equal(quota.status().limit,1);
  assert.equal(cli('--unlimited').status,0);
  assert.equal(quota.status().limit,null);
  assert.equal(quota.status().used,1);
});
