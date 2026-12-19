'use strict';
const {setTimeout:sleep}=require('node:timers/promises');

const INTERVAL_MS=50_000;
function classicPreviewEnabled(env=process.env){
  return env.POLLINATIONS_CLASSIC_PACED==='1'&&!env.POLLINATIONS_API_KEY&&!env.IMAGE_URL_TEMPLATE;
}
function retryAfterMs(value,now=Date.now()){
  if(!value)return 0;
  if(/^\s*\d+\s*$/.test(value))return Math.min(Number.MAX_SAFE_INTEGER,Number(value)*1000);
  return Math.max(0,Date.parse(value)-now)||0;
}
function createClassicQueue({now=Date.now,pause=sleep}={}){
  let tail=Promise.resolve(),nextStart=0;
  return function enqueue(operation,signal){
    const job=tail.then(async()=>{
      // A room may cancel its own reservation without changing the shared cooldown.
      if(signal?.aborted)throw signal.reason;
      let wait;
      while((wait=nextStart-now())>0)await pause(Math.min(wait,86_400_000),null,{signal});
      if(signal?.aborted)throw signal.reason;
      try{
        return await operation();
      }catch(err){
        if(err.retryAfterMs>0)nextStart=Math.max(nextStart,now()+err.retryAfterMs);
        throw err;
      }finally{
        nextStart=Math.max(nextStart,now()+INTERVAL_MS);
      }
    });
    tail=job.catch(()=>{});
    if(!signal)return job;
    // Reject the room promptly even if its queue slot is behind another room.
    if(signal.aborted)return Promise.reject(signal.reason);
    return new Promise((resolve,reject)=>{
      const abort=()=>reject(signal.reason);
      signal.addEventListener('abort',abort,{once:true});
      job.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
    });
  };
}
// A single Classic round owns one retry budget, shared by all submissions.
function createClassicRound(enqueue,{attemptTimeoutMs=45_000,report=()=>{},reportStart=()=>{},now=Date.now}={}){
  let retriesLeft=3,sequence=0;
  return async function run(operation,signal){
    let retry=false;
    while(true){
      try{
        return await enqueue(async()=>{
          const attempt=++sequence,start=now(),controller=new AbortController();
          const abort=()=>controller.abort(signal.reason);
          if(signal?.aborted)abort();
          else signal?.addEventListener('abort',abort,{once:true});
          const timer=setTimeout(()=>controller.abort(),attemptTimeoutMs);
          timer.unref();
          let status='ok',retryAfter=0;
          try{
            reportStart({attempt,retry,startMs:start});
            return await operation(controller.signal);
          }catch(err){
            status=/^provider-http-[1-5][0-9]{2}$/.test(err?.code||'')?err.code:controller.signal.aborted?'generation-timeout':'generation-error';
            retryAfter=Number.isFinite(err?.retryAfterMs)?Math.max(0,err.retryAfterMs):0;
            throw err;
          }finally{
            clearTimeout(timer);
            signal?.removeEventListener('abort',abort);
            // No prompt, URL, token, player identity, payload or exception text.
            report({attempt,retry,startMs:start,durationMs:now()-start,status,retryAfterMs:retryAfter});
          }
        },signal);
      }catch(err){
        if(signal?.aborted||err?.code!=='provider-http-503'||retriesLeft===0)throw err;
        retriesLeft--;
        retry=true;
      }
    }
  };
}
module.exports={classicPreviewEnabled,createClassicQueue,createClassicRound,retryAfterMs};
