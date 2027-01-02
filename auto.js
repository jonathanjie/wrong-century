// Auto picks an initial level from the device, checks drawing and simulation before a battle,
// then adjusts sharpness and detail to the frame rate. A manual level disables Auto.
// The device name and measurements stay on this device.
const AUTO=(()=>{
  const LV=['low','medium','high'];
  // A browser can switch backends on the same device. Keep their timings separate.
  function deviceName(){
    const backend=renderer.backend;
    if(GPU.webgpu){
      const info=backend.device.adapterInfo??backend.adapter?.info;
      if(info?.isFallbackAdapter) return 'webgpu software';
      return ['webgpu',info?.vendor,info?.architecture,info?.device,info?.description].filter(Boolean).join(' ');
    }
    const gl=backend.gl;
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return 'webgl2 '+gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  }
  const name=deviceName();
  const cores=navigator.hardwareConcurrency||4,ram=navigator.deviceMemory||8,small=COARSE&&Math.min(screen.width,screen.height)<700;
  // WebGPU names only the maker and the family. The model, which tells a fast card from a slow one, comes from WebGL.
  function model(){
    if(!GPU.webgpu) return name;
    const gl=document.createElement('canvas').getContext('webgl2',{powerPreference:'high-performance'});
    if(!gl) return name;
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const card=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name+' '+card;
  }
  function guess(){ if(/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'low'; if(COARSE) return 'low'; if(cores<4||ram<4) return 'low'; const n=model();
    if(/apple/i.test(n)||/(RTX|Tesla|Quadro|Arc)\b/i.test(n)||/GTX\s?(10[6-9]|16|20)/i.test(n)||/RX\s?([5-9]\d{3}|Vega)/i.test(n)) return 'high';
    if(/UHD|HD Graphics|Mali|Adreno|PowerVR/i.test(n)) return 'low'; return 'medium'; }
  // most: the best level this device has coped with. k: share of the full sharpness. timed: levels already measured.
  const fresh=()=>({name,lv:guess(),most:small?'low':COARSE?'medium':'high',k:1,timed:[],when:Date.now()});
  let on=store.get('gfx','auto')==='auto',m=store.get('auto',null); if(!m||m.name!==name||!LV.includes(m.lv)) m=fresh();
  else if(Date.now()-m.when>3*864e5) m={...fresh(),lv:m.lv,k:m.k}; // it may only have been busy that day
  if(small){ m.lv=m.most='low'; } if(on) gfx=m.lv;
  const save=()=>store.set('auto',m),LOW=.62,STEP=.9;
  const label=()=>{ const o=document.querySelector('#o-gfx option[value=auto]'); if(o) o.textContent=on?'Auto · '+gfx[0].toUpperCase()+gfx.slice(1):'Auto'; const s=document.getElementById('o-gfx'); if(s) s.value=on?'auto':gfx; };
  function set(v){ on=v==='auto'; store.set('gfx',v); gfx=on?m.lv:v; reset(); label(); }
  // Seconds per frame this screen asks for, learnt from the quiet menu. Screens held at 30 or 50 pictures a second are not slow machines.
  let initialFrames=null, lightRestores=0;
  let beat=1/60,raws=[],avg=1/60,js=.004,calm=0,wait=0,roof=1,slow=0,good=0,played=0,bet=null,idle=false;
  let missed=0,lastCost=0;
  let keep=false; // a smaller frame did not help while the lighting was still whole
  function reset(){ missed=lastCost=0; keep=false; initialFrames=null; lightRestores=0; avg=beat; calm=slow=good=played=0; wait=2; roof=1; bet=null; idle=false; }
  function menu(raw){
    if(!raws) return;
    raws.push(raw);
    if(raws.length<100) return;
    // Ignore startup and use the quicker frames to avoid counting an occasional missed refresh.
    const interval=raws.slice(20).sort((a,b)=>a-b)[8];
    raws=null;
    weigh(interval);
  }
  const lower=()=>{ m.lv=m.most=gfx=LV[LV.indexOf(gfx)-1]; m.k=1; save(); resize(); label(); };
  // Wait until everything asked for so far has been drawn.
  function drawn(){
    const b=renderer.backend;
    if(GPU.webgpu) return b.device.queue.onSubmittedWorkDone();
    b.state.bindFramebuffer(b.gl.FRAMEBUFFER,null);
    b.gl.readPixels(0,0,1,1,b.gl.RGBA,b.gl.UNSIGNED_BYTE,new Uint8Array(4));
  }
  // What a menu picture costs: a long interval between cheap pictures is a slow screen, otherwise it is a slow machine.
  async function weigh(interval){
    let cost=1;
    for(let i=0;i<3;i++){
      await drawn();
      if(mode!=='menu'||GPU.lost){ raws=[]; return; }
      const start=performance.now();
      draw();
      await drawn();
      if(i) cost=Math.min(cost,(performance.now()-start)/1000);
    }
    if(mode!=='menu'){ raws=[]; return; }
    beat=clamp(cost<interval*.7?interval:1/60,1/60,1/29);
    avg=beat;
    // WebGPU cannot be timed while a battle is being drawn up, so a level far too high for it is left here.
    if(GPU.webgpu&&on&&gfx!=='low'&&!m.timed.includes(gfx)&&cost*LOW*LOW>beat*.8){
      lower();
      choose(battle);
      raws=[];
    }
  }

  // Check the cost of drawing (WebGL 2 only) and of the simulation before the player
  // takes control. A smaller army must be drawn up here, never in the middle of a battle.
  function probe(){
    if(!on||window.__noauto||m.timed.includes(gfx)) return false;
    let picture=0;
    if(!GPU.webgpu){
      const times=[],began=performance.now();
      for(let i=0;i<9&&(i<3||performance.now()-began<700);i++){
        const start=performance.now();
        draw();
        drawn();
        if(i>1) times.push((performance.now()-start)/1000);
      }
      picture=times.sort((a,b)=>a-b)[times.length>>1];
      m.timed.push(gfx);
    }
    const costs=[],room=beat*.8;
    for(let i=0;i<6;i++){
      const start=performance.now();
      update(1/120);
      if(i>1) costs.push((performance.now()-start)/1000);
    }
    // The first ranks are standing still. Combat can cost twice as much CPU time.
    if(gfx!=='low'&&(picture*LOW*LOW>room||costs.sort((a,b)=>a-b)[1]>beat*.5)){
      lower();
      return true;
    }
    if(GPU.webgpu) initialFrames=[];
    else {
      if(picture>room) scale(Math.sqrt(room/picture));
      save();
    }
    return false;
  }

  // WebGPU submits work asynchronously. In battle, measure presented frames without
  // waiting on the GPU or reading pixels back to the CPU. Skip eight startup frames, then
  // use the median of the next 24 to reduce the effect of brief stalls.
  function calibrate(raw){
    initialFrames.push(raw);
    if(initialFrames.length<32) return;
    const interval=initialFrames.slice(8).sort((a,b)=>a-b)[12];
    initialFrames=null;
    m.timed.push(gfx);
    avg=interval;
    if(interval>beat*1.16&&js<beat*.72&&m.k>LOW){
      const trim=canTrimPixels();
      if(!trim && LIGHT.less()){
        wait=1.5;
        save();
        return;
      }
      bet=wager(trim);
      // Pixel count changes with the square of the linear resolution.
      const ratio=Math.sqrt(beat/interval);
      scale(m.k*(trim?Math.max(STEP,ratio):ratio));
    }
    save();
  }
  // A large, supersampled canvas costs more than the extra light passes.
  // Keep at least one rendered pixel per CSS pixel on this faster path.
  function canTrimPixels(){
    return !keep && GPU.webgpu && gfx==='high' && renderer.getPixelRatio()*STEP>=1 &&
      renderer.domElement.width*renderer.domElement.height>1920*1080;
  }
  // What to compare with after a step down in sharpness, and how far down that trial may go.
  const wager=trim=>({avg,k:m.k,trim,least:trim?Math.max(LOW,m.k/renderer.getPixelRatio()):LOW});
  function scale(k){ missed=0; m.k=clamp(k,LOW,1); rescale(); wait=2.5; calm=0; }
  // Every frame of a battle. raw: seconds since the last one; code: seconds of it spent in our own code.
  function tick(raw,code){ const a=raw>.08?.12:.035; avg=lerp(avg,raw,a); js=lerp(js,code,.05); PERF.pace(raw,avg/beat/60); if(!on) return;
    played+=raw;
    // The interval that just ended belongs to the preceding update and draw.
    // Count missed refreshes only when the CPU had time left. A single long
    // pause (loading, switching windows) should not force a smaller picture.
    const missedRefresh=raw>beat*1.5 && raw<beat*3.5 && lastCost<beat*.72;
    lastCost=code;
    missed=lerp(missed,missedRefresh?1:0,.025);
    if(initialFrames){ calibrate(raw); return; }
    if((wait-=raw)>0) return;
    const code1=js>beat*.72;
    // Fewer pixels must pay for themselves. Compare only when the CPU has time
    // left: a burst of physics during the trial says nothing about the pixels.
    if(bet && !code1){
      const trial=bet;
      bet=null;
      if(avg>trial.avg*.95 && avg>beat*1.1){
        // A screen shows whole refreshes only, so a step can pay without showing.
        // Try the least sharpness allowed here before giving up.
        const least=trial.trim ? trial.least : LOW;
        if(m.k>least+.01){
          bet=trial;
          scale(least);
          return;
        }
        // Lighting may still be what is short. Drop that first, and if it does
        // not help either, sharpness gets one more trial, down to LOW.
        if(trial.trim) keep=true;
        else idle=true;
        roof=1;
        scale(trial.k);
        return;
      }
    }
    // A few missed refreshes per second are noticeable even when the mean
    // interval stays well below the general 16% overload threshold.
    const trim=!code1 && !idle && canTrimPixels();
    const late=avg>beat*1.16 || (trim && missed>.06);
    if(avg<beat*1.06) good+=raw;
    if(late){
      calm=0;
      if(!code1 && !trim && LIGHT.less()){ wait=1.5; return; }
      if(!code1&&!idle&&m.k>LOW+.01){
        bet=wager(trim);
        roof=Math.min(roof,Math.max(LOW,m.k*STEP+.001));
        scale(m.k*STEP);
        return;
      }
      // as blurred and as plain as it goes and still far behind: one level down
      if(avg>beat*1.9&&(slow+=raw*(avg>beat*2.6?2.5:1))>3&&gfx!=='low'){ m.lv=m.most=gfx=LV[LV.indexOf(gfx)-1]; m.k=1; reset(); wait=4; PERF.dropped(); save(); resize(); label(); } return; }
    slow=Math.max(0,slow-raw);
    if(avg<beat*1.06 && (calm+=raw)>9){
      bet=null; // nine quiet seconds settle any trial
      if(m.k<roof-.01) scale(Math.min(roof,m.k/STEP));
      else if(lightRestores<2 && LIGHT.more()){
        lightRestores++;
        calm=0;
        wait=2.5;
      }
    }
  }
  // Between battles: a machine that was never troubled may try the next level, once.
  function next(){ if(!on||window.__noauto) return; if(played>60&&good>played*.95&&m.k>.99&&js<beat*.4&&PERF.ease>.97){ const i=LV.indexOf(m.lv)+1; if(i<=LV.indexOf(m.most)){ m.lv=gfx=LV[i]; resize(); label(); } } save(); reset(); }
  const forget=()=>{ m={...fresh(),lv:gfx}; on=true; reset(); }; // for tests
  return {forget,set,label,menu,probe,tick,next,name,guess,get k(){ return on&&!window.__noauto?m.k:1; },get on(){ return on; },get state(){ return {lv:gfx,...m,beat,avg,js,roof}; }}; })();
