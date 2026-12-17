'use strict';
const { generatedImageUrl } = require('./game');

const {classicPreviewEnabled,createClassicQueue,retryAfterMs}=require('./classic-pacing');
const enqueueClassic=createClassicQueue();
const MAX_BYTES = 3 * 1024 * 1024;
const {setTimeout:pause}=require('node:timers/promises');
function providerError(code,retryable=false){return Object.assign(new Error(code),{code,retryable});}
async function requestImage(prompt, seedKey, signal) {
  const url = new URL(generatedImageUrl(prompt, seedKey));
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid image provider URL');
  let response;
  const key=process.env.POLLINATIONS_API_KEY;
  const auth=key&&url.origin==='https://gen.pollinations.ai'&&url.pathname.startsWith('/image/')?{Authorization:'Bearer '+key}:{};
  try{response=await fetch(url,{signal,redirect:'error',headers:{Accept:'image/png,image/jpeg,image/webp',...auth}});}
  catch{if(signal?.aborted)throw providerError('generation-timeout');throw providerError('provider-network',true);}
  if(!response.ok){
    await response.body?.cancel();
    const status=response.status;
    const error=providerError('provider-http-'+status,[408,425,429,500,502,503,504].includes(status));
    error.retryAfterMs=retryAfterMs(response.headers.get('retry-after'));
    throw error;
  }
  const type = (response.headers.get('content-type') || '').split(';')[0];
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(type)) {
    await response.body?.cancel();
    throw providerError('provider-nonimage');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw providerError('provider-image-too-large');
    chunks.push(chunk);
  }
  if (!size) throw providerError('provider-image-empty');
  const bytes = Buffer.concat(chunks);
  const valid = type === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216
    : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!valid) throw providerError('provider-invalid-image');
  return { bytes, type };
}
async function generateImage(prompt,seedKey,signal){
  if(classicPreviewEnabled()){
    const request=()=>enqueueClassic(()=>requestImage(prompt,seedKey,signal),signal);
    try {
      try{return await request();}
      catch(e){
        if(!e.retryable||signal?.aborted)throw e;
        return await request();
      }
    }catch(e){if(signal?.aborted)throw providerError('generation-timeout');throw e;}
  }
  try{return await requestImage(prompt,seedKey,signal);}
  catch(e){
    if(!e.retryable||signal?.aborted)throw e;
    try{await pause(400,null,{signal});}catch{throw providerError('generation-timeout');}
    return requestImage(prompt,seedKey,signal);
  }
}
module.exports = { generateImage };
