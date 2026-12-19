'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {classicPreviewEnabled,createClassicQueue,retryAfterMs}=require('../lib/classic-pacing');
test('classic preview is explicitly opt-in and does not affect keys/templates',()=>{
 assert.equal(classicPreviewEnabled({}),false);
 assert.equal(classicPreviewEnabled({POLLINATIONS_CLASSIC_PACED:'1'}),true);
 assert.equal(classicPreviewEnabled({POLLINATIONS_CLASSIC_PACED:'1',POLLINATIONS_API_KEY:'fixture'}),false);
 assert.equal(classicPreviewEnabled({POLLINATIONS_CLASSIC_PACED:'1',IMAGE_URL_TEMPLATE:'fixture'}),false);
});
test('one queue spaces concurrent rooms and honors a later Retry-After',async()=>{
 let ms=0; const starts=[];
 const enqueue=createClassicQueue({now:()=>ms,pause:async(delay)=>{ms+=delay;}});
 const operation=(elapsed,fail)=>async()=>{starts.push(ms);ms+=elapsed;if(fail)throw Object.assign(new Error('limited'),{retryAfterMs:80_000});};
 const result=await Promise.allSettled([enqueue(operation(4)),enqueue(operation(7,true)),enqueue(operation(2))]);
 assert.deepEqual(starts,[0,50_004,130_011]);
 assert.deepEqual(result.map(r=>r.status),['fulfilled','rejected','fulfilled']);
 assert.equal(retryAfterMs('60'),60_000);
 assert.equal(retryAfterMs('Thu, 17 Dec 2026 12:00:51 GMT',Date.parse('Thu, 17 Dec 2026 12:00:00 GMT')),51_000);
 assert.equal(retryAfterMs('invalid'),0);
});
test('canceling a queued room reports immediately and never runs its reservation',async()=>{
 let finish; const controller=new AbortController(), starts=[];
 const enqueue=createClassicQueue({now:()=>0,pause:async()=>{throw Error('unexpected pause');}});
 const first=enqueue(()=>new Promise(resolve=>{finish=resolve;}));
 const second=enqueue(()=>starts.push('second'),controller.signal);
 controller.abort();
 await assert.rejects(second,{name:'AbortError'});
 finish();await first;
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(starts,[]);
});
const {createClassicRound}=require('../lib/classic-pacing');
function fixtureRound(){
 let ms=0;const events=[],starts=[];
 const enqueue=createClassicQueue({now:()=>ms,pause:async(delay)=>{ms+=delay;}});
 return {events,starts, run:createClassicRound(enqueue,{now:()=>ms,report:e=>events.push(e),reportStart:e=>starts.push(e)})};
}
function fails(code,retryAfterMs){return Object.assign(Error('private fixture text'),{code,retryAfterMs});}
test('two first-attempt 503s still yield two images after old 120s deadline',async()=>{
 const {events,starts,run}=fixtureRound();
 const play=(id)=>{let calls=0;return run(async()=>{if(++calls===1)throw fails('provider-http-503');return id;});};
 assert.deepEqual(await Promise.all([play('first image'),play('second image')]),['first image','second image']);
 assert.deepEqual(events.map(e=>e.startMs),[0,50000,100000,150000]);
 assert.deepEqual(events.map(e=>e.retry),[false,false,true,true]);
 assert.deepEqual(starts,events.map(({attempt,retry,startMs})=>({attempt,retry,startMs})));
 assert.equal(JSON.stringify(events).includes('private fixture text'),false);
 assert.deepEqual(events.map(e=>e.status),['provider-http-503','provider-http-503','ok','ok']);
});
test('round shares exactly three retry slots and respects Retry-After',async()=>{
 const {events,run}=fixtureRound();
 const fail=()=>run(async()=>{throw fails('provider-http-503',80000);});
 const results=await Promise.allSettled([fail(),fail()]);
 assert.deepEqual(results.map(r=>r.status),['rejected','rejected']);
 assert.equal(events.length,5);
 assert.equal(events.filter(e=>e.retry).length,3);
 assert.deepEqual(events.map(e=>e.startMs),[0,80000,160000,240000,320000]);
});
test('Classic does not retry 429, 502 or non-HTTP failures',async()=>{
 const {events,run}=fixtureRound();
 const codes=['provider-http-429','provider-http-502','provider-network'];
 for(const code of codes)await assert.rejects(run(async()=>{throw fails(code);}),{code});
 assert.equal(events.length,3);
 assert.equal(events.some(e=>e.retry),false);
});
