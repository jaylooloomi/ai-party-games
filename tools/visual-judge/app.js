'use strict';
const fsp=require('node:fs/promises');
const crypto=require('node:crypto');
const http=require('node:http');
const ort=require('onnxruntime-node');
const sharp=require('sharp');
const PIN='7cfc69bd1874d20b9dbecdab057f21aeac7b90c2f560bd0fb66af86c78024f62';
const SIDE=224, PIX=SIDE*SIDE, MAX=3*1024*1024;
const mean=[.485,.456,.406],sd=[.229,.224,.225];
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
function decode(url){
  if(typeof url!=='string'||url.length>4400000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(url))throw new Error('Invalid image');
  const data=Buffer.from(url.slice(url.indexOf(',')+1),'base64');
  if(!data.length||data.length>MAX)throw new Error('Invalid image size');
  return data;
}
async function read(req){
  let size=0;const all=[];
  for await(const p of req){size+=p.length;if(size>9*1024*1024)throw new Error('Request too large');all.push(p);}
  return JSON.parse(Buffer.concat(all));
}
async function createJudge(file){
  if(!file)throw new Error('Set DINO_MODEL_PATH to the pinned ONNX file');
  const stat=await fsp.stat(file);if(!stat.isFile()||stat.size>30*1024*1024)throw new Error('Unexpected model size');
  if(digest(await fsp.readFile(file))!==PIN)throw new Error('DINOv2 model checksum mismatch');
  const session=await ort.InferenceSession.create(file,{intraOpNumThreads:2,interOpNumThreads:1,executionProviders:['cpu']});
  const cache=new Map();
  async function embed(bytes){
    const key=digest(bytes);
    if(cache.has(key))return cache.get(key);
    const {data,info}=await sharp(bytes,{limitInputPixels:16000000}).rotate()
      .resize(SIDE,SIDE,{fit:'cover',position:'centre'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
    if(info.channels!==3||data.length!==3*PIX)throw new Error('Unexpected image coordinates');
    const x=new Float32Array(3*PIX);
    for(let c=0;c<3;c++)for(let i=0;i<PIX;i++)x[c*PIX+i]=(data[3*i+c]/255-mean[c])/sd[c];
    const out=(await session.run({pixel_values:new ort.Tensor('float32',x,[1,3,SIDE,SIDE])})).last_hidden_state;
    if(out?.dims.length!==3||out.dims[2]!==384)throw new Error('Unexpected model output');
    const vector=out.data.slice(0,384);
    if(cache.size>=12)cache.delete(cache.keys().next().value);
    cache.set(key,vector);return vector;
  }
  return async function compare(a,b){
    const [u,v]=await Promise.all([embed(a),embed(b)]);
    let ab=0,aa=0,bb=0;for(let i=0;i<u.length;i++){ab+=u[i]*v[i];aa+=u[i]*u[i];bb+=v[i]*v[i];}
    const raw=Math.max(-1,Math.min(1,ab/Math.sqrt(aa*bb)));
    if(!Number.isFinite(raw))throw new Error('Invalid comparison');
    return {method:'dinov2-visual',score:Math.round(Math.max(0,raw)*100),index:Number(raw.toFixed(4)),
      reason:'DINOv2 本機視覺特徵比較；這是相似度指數，不是還原百分比，也不是四項文字評語。'};
  };
}
function json(res,status,obj){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(obj));}
async function main(){
  const compare=await createJudge(process.env.DINO_MODEL_PATH);
  const port=Number(process.env.DINO_PORT||48175);
  if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid local port');
  let active=0;
  const server=http.createServer(async(req,res)=>{
    if(req.method==='GET'&&req.url==='/healthz'){json(res,200,{ok:true,model:'dinov2-small'});return;}
    if(req.method!=='POST'||req.url!=='/judge'){json(res,404,{error:'Not found'});return;}
    if(active>=4){json(res,429,{error:'Vision judge busy'});return;}
    active++;
    try{
      const d=await read(req);json(res,200,await compare(decode(d.reference),decode(d.submission)));
    }catch{if(!res.headersSent&&!res.destroyed)json(res,422,{error:'Vision comparison failed'});}
    finally{active--;}
  });
  server.requestTimeout=20000;
  server.listen(port,'127.0.0.1',()=>console.log('Local visual judge ready, loopback only'));
  if(process.env.DINO_PREVIEW_HOURS==='2')setTimeout(()=>server.closeAllConnections()||process.exit(0),2*60*60*1000).unref();
}
if(require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={createJudge};
