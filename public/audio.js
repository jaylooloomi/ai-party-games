'use strict';
(() => {
  const settings=document.createElement('div');
  settings.className='audio-settings';
  settings.innerHTML=`
    <button type="button" id="sound" aria-label="聲音設定" title="聲音設定" aria-expanded="false" aria-controls="audio-panel">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 9v6h4l5 4V5L7 9z"/>
        <path class="off" d="M16 10l5 5m0-5-5 5"/><path class="on" d="M16 9q3 3 0 6m3-9q6 6 0 12"/>
      </svg>
    </button>
    <div id="audio-panel" hidden>
      <button type="button" role="switch" data-channel="music">背景音樂</button>
      <button type="button" role="switch" data-channel="fx">遊戲音效</button>
    </div>`;
  document.querySelector('.mast nav,.game-nav').append(settings);
  const trigger=settings.querySelector('#sound');
  const panel=settings.querySelector('#audio-panel');
  const switches=[...panel.querySelectorAll('button')];
  const key='ai-party-games.audio';
  const enabled={music:false,fx:false};
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    for(const channel of Object.keys(enabled))enabled[channel]=saved?.[channel]===true;
  }catch{}
  let ctx, timer, step=0, next=0;
  const buses={};

  function update(){
    for(const button of switches)button.setAttribute('aria-checked',String(enabled[button.dataset.channel]));
    trigger.classList.toggle('audible',enabled.fx||enabled.music);
    if(!ctx)return;
    for(const channel of Object.keys(enabled)){
      buses[channel].gain.setTargetAtTime(enabled[channel]?1:0,ctx.currentTime,.025);
    }
    clearInterval(timer);
    if(enabled.music&&!document.hidden){
      next=Math.max(next,ctx.currentTime+.04);
      schedule();
      timer=setInterval(schedule,100);
    }
  }

  // A short attack and exponential release keep overlapping plucks free of clicks.
  function voice(channel,midi,start,length,level,type='sine',attack=.012){
    const osc=ctx.createOscillator(),envelope=ctx.createGain();
    osc.type=type;
    osc.frequency.value=440*2**((midi-69)/12);
    envelope.gain.setValueAtTime(0,start);
    envelope.gain.linearRampToValueAtTime(level,start+attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+length);
    osc.connect(envelope).connect(buses[channel]);
    osc.start(start);
    osc.stop(start+length+.01);
  }

  // Original 6/8 theme. Each bar supplies a bass, open voicing and two melody notes.
  const bars=[
    [38,57,62,66,74,78],[33,57,61,64,76,73],[35,54,59,62,71,74],[31,55,59,62,69,0],
    [38,57,62,66,74,78],[40,55,59,64,79,76],[33,57,62,64,74,73],[33,57,61,64,69,0],
    [35,54,59,62,78,81],[30,54,57,61,80,76],[31,55,59,62,79,78],[38,57,62,66,74,0],
    [40,55,59,64,71,74],[31,55,59,62,76,79],[33,57,61,64,78,76],[38,57,62,66,74,0]
  ];
  function schedule(){
    if(ctx.state!=='running')return;
    // Schedule against the audio clock, never catch up missed notes in a burst.
    if(next<ctx.currentTime)next=ctx.currentTime+.035;
    while(next<ctx.currentTime+.24){
      const beat=step%6, bar=bars[Math.floor(step/6)%bars.length];
      if(!beat){
        voice('music',bar[0],next,2.55,.078,'triangle',.09);
        for(const pitch of bar.slice(1,4))voice('music',pitch,next,2.65,.027,'sine',.42);
      }
      const harp=bar[[1,2,3,2,3,2][beat]];
      voice('music',harp,next,1.13,beat%3?.025:.046,'triangle');
      const melody=beat%3===0?bar[4+beat/3]:0;
      if(melody){
        voice('music',melody,next,1.86,.067,'sine',.046);
        voice('music',melody+12,next,.68,.014);
        voice('music',melody,next+.44,1.1,.013);
      }
      step++;
      next+=.265;
    }
  }
  const cues={tap:[74],join:[69,76],start:[62,69,74],submit:[71,78],
    reveal:[69,74,78],finish:[66,69,74],win:[62,66,69,74,78,81,86]};
  function play(cue){
    if(!enabled.fx||ctx?.state!=='running'||document.hidden)return;
    const notes=Array.isArray(cue)?cue:cues[cue];
    notes.forEach((pitch,i)=>{
      const when=ctx.currentTime+i*(cue==='win'?.116:.075);
      voice('fx',pitch,when,cue==='tap'?.13:.84,cue==='tap'?.045:.094);
      if(cue==='win')voice('fx',pitch-12,when,1.35,.047,'triangle');
    });
  }

  function unlock(){
    if(!enabled.music&&!enabled.fx)return;
    try{
      if(!ctx){
        ctx=new AudioContext();
        for(const channel of Object.keys(enabled)){
          buses[channel]=ctx.createGain();
          buses[channel].connect(ctx.destination);
        }
        update();
      }
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
    }catch{settings.hidden=true}
  }
  function open(value){
    panel.hidden=!value;
    trigger.setAttribute('aria-expanded',String(value));
  }
  trigger.onclick=()=>open(panel.hidden);
  settings.onkeydown=e=>{
    if(e.key==='Escape'){open(false);trigger.focus();}
  };
  settings.onfocusout=e=>{if(e.relatedTarget&&!settings.contains(e.relatedTarget))open(false)};
  for(const button of switches)button.onclick=()=>{
    const channel=button.dataset.channel;
    enabled[channel]=!enabled[channel];
    try{localStorage.setItem(key,JSON.stringify(enabled))}catch{}
    unlock();
    update();
    if(channel==='fx')play('join');
  };
  document.addEventListener('click',e=>{
    if(settings.contains(e.target))return;
    open(false);
    unlock();
    if(e.target.closest('button,a')&&!e.target.closest('.rail,#submit,#game-form,#start'))play('tap');
  },true);
  document.addEventListener('keydown',unlock);
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    if(document.hidden)ctx.suspend().catch(()=>{});
    else unlock();
    update();
  });
  if(!window.AudioContext)settings.hidden=true;
  update();
  window.gameSound=play;
})();
