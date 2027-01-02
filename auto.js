// The Auto graphics setting. It guesses from what the browser says about the machine, times a real battle once behind the
// arrival flash, and then follows the frame rate in both directions: sharpness first, the detail of the men next (perf.js),
// a lower level last. All of it stays on this device. A level chosen by hand switches it off.
const AUTO=(()=>{
  const LV=['low','medium','high'],name=(()=>{ try{ const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)); }catch{ return ''; } })();
  const cores=navigator.hardwareConcurrency||4,ram=navigator.deviceMemory||8,small=COARSE&&Math.min(screen.width,screen.height)<700;
  function guess(){ const n=name; if(/swiftshader|llvmpipe|software|basic render/i.test(n)) return 'low'; if(COARSE) return 'low'; if(cores<4||ram<4) return 'low';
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
  let beat=1/60,raws=[],avg=1/60,js=.004,calm=0,wait=0,roof=1,slow=0,good=0,played=0,bet=null,idle=false,shed=0; // shed: how often the dear light has come back in this battle
  function reset(){ avg=beat; calm=slow=good=played=0; wait=2; roof=1; bet=null; idle=false; shed=0; }
  const sync=()=>{ const g=renderer.getContext(); g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4)); };
  function once(){ const a=performance.now(); draw(); sync(); return performance.now()-a; }
  function menu(raw){ if(raws===null) return; raws.push(raw); if(raws.length<100) return; const q=raws.slice(20).sort((a,b)=>a-b)[24]; raws=null; once(); const c=Math.min(once(),once())/1000; beat=clamp(c<q*.7?q:1/60,1/60,1/29); avg=beat; }
  // Time the real battle, hidden by the flash. Returns true when it has changed the level, so the battle must be drawn up again.
  function probe(){ if(!on||window.__noauto||m.timed.includes(gfx)) return false; const v=[],T=performance.now(); once(); once(); while(v.length<7&&performance.now()-T<700) v.push(once()); v.sort((a,b)=>a-b); const ms=v.length?v[v.length>>1]:999; m.timed.push(gfx);
    // and our own code on this many men, while they still stand in their ranks: in the thick of it each step costs two or three times as much
    const c=[]; for(let i=0;i<6;i++){ const a=performance.now(); update(1/120); if(i>1) c.push(performance.now()-a); } c.sort((a,b)=>a-b); const own=c[1]; const room=beat*1000*.8;
    if(ms>room) m.k=clamp(Math.sqrt(room/ms),LOW,1); const i=LV.indexOf(gfx); let down=false; if(i&&(ms*LOW*LOW>room||own>beat*500)){ m.lv=m.most=LV[i-1]; gfx=m.lv; m.k=1; down=true; } save(); resize(); label(); return down; }
  function scale(k){ m.k=clamp(k,LOW,1); rescale(); wait=2.5; calm=0; }
  // Every frame of a battle. raw: seconds since the last one; code: seconds of it spent in our own code.
  function tick(raw,code){ const a=raw>.08?.12:.035; avg=lerp(avg,raw,a); js=lerp(js,code,.05); PERF.pace(raw,avg/beat/60); if(!on) return; played+=raw; if((wait-=raw)>0) return;
    // Fewer pixels must pay for themselves. If the last step bought nothing, the graphics card is not what is short: take it back.
    if(bet){ const b=bet; bet=null; if(avg>b.avg*.95&&avg>beat*1.1){ idle=true; roof=1; scale(b.k); return; } }
    const late=avg>beat*1.16,code1=js>beat*.72; if(avg<beat*1.06) good+=raw;
    if(late){ calm=0; if(!code1&&LIGHT.less()){ wait=1.5; return; } /* shafts of light and the like go first */ if(!code1&&!idle&&m.k>LOW+.01){ bet={avg,k:m.k}; roof=Math.min(roof,Math.max(LOW,m.k*STEP+.001)); scale(m.k*STEP); return; }
      // as blurred and as plain as it goes and still far behind: one level down
      if(avg>beat*1.9&&(slow+=raw*(avg>beat*2.6?2.5:1))>3&&gfx!=='low'){ m.lv=m.most=gfx=LV[LV.indexOf(gfx)-1]; m.k=1; reset(); wait=4; PERF.dropped(); save(); resize(); label(); } return; }
    slow=Math.max(0,slow-raw); if(avg<beat*1.06&&(calm+=raw)>9){ if(m.k<roof-.01) scale(Math.min(roof,m.k/STEP)); else if(shed<2&&LIGHT.more()){ shed++; calm=0; wait=2.5; } } }
  // Between battles: a machine that was never troubled may try the next level, once.
  function next(){ if(!on||window.__noauto) return; if(played>60&&good>played*.95&&m.k>.99&&js<beat*.4&&PERF.ease>.97){ const i=LV.indexOf(m.lv)+1; if(i<=LV.indexOf(m.most)){ m.lv=gfx=LV[i]; resize(); label(); } } save(); reset(); }
  const forget=()=>{ m={...fresh(),lv:gfx}; on=true; reset(); }; // for tests
  return {forget,set,label,menu,probe,tick,next,name,guess,get k(){ return on&&!window.__noauto?m.k:1; },get on(){ return on; },get state(){ return {lv:gfx,...m,beat,avg,js,roof}; }}; })();
