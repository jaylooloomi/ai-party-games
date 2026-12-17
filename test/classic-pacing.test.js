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