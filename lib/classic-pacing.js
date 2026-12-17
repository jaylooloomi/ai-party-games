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
module.exports={classicPreviewEnabled,createClassicQueue,retryAfterMs};
