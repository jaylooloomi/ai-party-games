'use strict';
// Generated reference images for Prompt Clash scenes.
// Each scene has a fixed reference prompt (lib/game.js); with agy enabled, the server renders it once
// in the background and caches the result on disk. A round uses the generated image when it is ready
// and falls back to the bundled photo otherwise, so no round ever waits for generation.
const fs=require('node:fs'),path=require('node:path');

const TYPES={'.png':'image/png','.jpg':'image/jpeg'};

function createSceneCache({dir,deck,generate,log=()=>{}}){
  const ready=new Map();
  // Load images saved by an earlier run.
  for(const scene of deck){
    for(const [ext,type] of Object.entries(TYPES)){
      const file=path.join(dir,scene.id+ext);
      try{const bytes=fs.readFileSync(file);if(bytes.length)ready.set(scene.id,{bytes,type});break;}catch{}
    }
  }
  let warming=null;
  // Render every missing scene one at a time, so player images are not starved.
  function warm(){
    if(warming)return warming;
    warming=(async()=>{
      fs.mkdirSync(dir,{recursive:true});
      for(const scene of deck){
        if(ready.has(scene.id))continue;
        try{
          const image=await generate(scene.prompt,'scene-'+scene.id,AbortSignal.timeout(180000),scene.id);
          const ext=image.type==='image/png'?'.png':'.jpg';
          fs.writeFileSync(path.join(dir,scene.id+ext),image.bytes);
          ready.set(scene.id,image);
          log('scene-ready',scene.id);
        }catch(e){log('scene-failed',scene.id,e?.code||'error');}
      }
      warming=null;
    })();
    return warming;
  }
  return {get:id=>ready.get(id)||null,warm,size:()=>ready.size};
}

module.exports={createSceneCache};
