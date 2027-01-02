// Standing, crouched, lying: for everyone who fights on foot. C crouches, Z lies down, the same key or Space gets you up; on a phone one button goes round.
// The lower you are the steadier you shoot, the slower you move and the less of you there is to hit, but a man who reaches you has you at his feet.
// Everything reads STANCE.low (0 standing, 1 crouched, 2 flat; it moves smoothly in between). A kit changes its numbers in KIT.
const STANCE=(()=>{
  const BASE={eye:[1.7,1.1,.46],slow:[1,.5,.17],aim:[1,.7,.4],kick:[1,.72,.42],arc:.95,turn:1.7,down:[.34,.62],up:[.36,.8]}, // eye height, pace, spread, recoil; lying: how far he can twist (rad), how fast the body follows; seconds to go down and up, first half and second
    KIT={gunner:{aim:[1,.7,.5],rest:.2,kick:[1,.72,.5],restKick:.16,arc:.55,turn:.85,down:[.4,.75],up:[.42,1]}}; // with the legs down and lying still the machine gun hardly moves
  const S={p:null,n:0,k:0,by:0,lift:0,sh:false,sp:false,strike:false,t:0,still:0}; let els=null;
  const on=()=>!!(P&&K&&K.eye),spec=()=>({...BASE,...KIT[kitId]}),mix=a=>S.k<1?lerp(a[0],a[1],S.k):lerp(a[1],a[2],S.k-1);
  function reset(){ S.p=P; S.n=S.k=S.lift=0; S.strike=false; S.want=0; S.sh=S.sp=true; S.still=0; if(P){ P.slow=1; P.eyeH=K&&K.eye?K.eye:undefined; } }
  const sync=()=>{ if(S.p!==P) reset(); };
  function set(n){ if(!on()||!P.alive) return; sync(); n=clamp(n,0,2); if(n===S.n) return; if(n===2){ if(!P.ground||MELEE.on){ S.want=time+1.5; return; } if(S.k<1.2) S.by=P.yaw; } S.n=n; S.want=0; S.strike=false; Snd.noise(0,.16,n===2?420:520,140,n===2?.16:.1); }
  const key=n=>set(S.n===n?0:n), next=()=>set((S.n+1)%3);
  // Space: false while you are down; it gets you up instead, and only a new press jumps.
  function jump(){ if(S.n||S.k>.15){ set(0); S.sp=true; return false; } return !S.sp; }
  // Running: a fresh press gets you up first.
  function run(){ return S.n===0&&S.k<.2; }
  const around1=a=>((a+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;
  function step(dt){ if(!on()) return; sync(); const c=spec(),sh=!!keys.ShiftLeft; if(!keys.Space) S.sp=false; if(sh&&!S.sh&&S.n&&(keys.KeyW||keys.ArrowUp)) set(0); S.sh=sh; if(!P.alive) return; if(S.want){ if(time>S.want) S.want=0; else if(P.ground&&!MELEE.on) set(2); } // asked for in mid-air or mid-blow
    const d=S.n-S.k; if(d){ const q=d<0?c.up:c.down,T=S.k+(d<0?-1e-4:1e-4)>1?q[1]:q[0]; S.k+=Math.sign(d)*Math.min(Math.abs(d),dt/T); }
    const f=u=>u*u*(3-2*u),k=S.k<1?f(S.k):1+f(S.k-1),e=k<1?lerp(c.eye[0],c.eye[1],k):lerp(c.eye[1],c.eye[2],k-1);
    // lying, the head comes up just enough to see over the next small rise
    let up=0; if(S.k>1){ const sx=Math.sin(P.yaw),sz=Math.cos(P.yaw); for(const a of[.5,1,1.7,2.6]) up=Math.max(up,H(P.x+sx*a,P.z+sz*a)-P.y-a*.12); up=clamp(up,0,.3)*(S.k-1); } S.lift+=(up-S.lift)*(1-Math.exp(-dt*6)); P.eyeH=e+S.lift; P.slow=S.k<1?lerp(1,c.slow[1],S.k):lerp(c.slow[1],c.slow[2],S.k-1); if(moving()&&Math.max(S.n,S.k)>1) P.slow*=.35;
    if(S.k>1.02){ const w=S.k-1,a=around1(P.yaw-S.by); S.by+=clamp(a,-c.turn*dt,c.turn*dt); const b=around1(P.yaw-S.by),arc=lerp(3.1,c.arc,Math.min(1,w*1.3)); if(Math.abs(b)>arc) P.yaw=S.by+Math.sign(b)*arc; const sl=slope(); P.pitch=clamp(P.pitch,lerp(-1.35,sl-.5,w),lerp(1.3,sl+.62,w)); } else S.by=P.yaw;
    const v=Math.hypot(P.vx,P.vz); S.still=v<.25&&S.k>1.9?S.still+dt:0; if(S.strike&&S.k<1.1){ S.strike=false; MELEE.start(); }
    if((S.t-=dt)<0){ S.t=.1; if(S.k>.6) part(); } }
  const moving=()=>Math.abs(S.n-S.k)>.03, slope=()=>{ const x=Math.sin(S.by),z=Math.cos(S.by); return Math.atan2(H(P.x+x*1.5,P.z+z*1.5)-H(P.x-x*1.2,P.z-z*1.2),2.7); };
  const rested=()=>!!KIT[kitId]?.rest&&S.p===P&&S.n===2&&S.still>.12&&P.alive;
  const aim=()=>{ if(!on()||S.p!==P) return 1; const c=spec(); return (rested()?c.rest:mix(c.aim))*(1+Math.abs(S.n-S.k)*1.2); }, kick=()=>!on()||S.p!==P?1:rested()?spec().restKick:mix(spec().kick);
  // Your own men keep out of the low line of fire and off your legs.
  function part(){ const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw),w=S.k-.6; for(const s of men){ if(s.side||s.st==='dead'||s.st==='gone'||s.d.h>4||s.d.gun) continue; const x=s.x-P.x,z=s.z-P.z,a=x*fx+z*fz; if(a<.1||a>7) continue; const b=x*fz-z*fx,W=s.d.r+.35+a*.07; if(Math.abs(b)>W) continue; const q=(b||s.seed-.5)>0?1:-1; shove(s,fz*q,-fx*q,1.5*Math.min(1,w)*((s.td||99)<2?.6:1)*(s.d.h>2?2.5:1)); } }
  // Where the nearest part of you is, for men who would walk through you: you lie from the head backwards.
  function nearBody(s){ const o={x:P.x,z:P.z,y:P.y}; if(S.k<1.2||S.p!==P) return o; const fx=Math.sin(S.by),fz=Math.cos(S.by),t=clamp((s.x-P.x)*fx+(s.z-P.z)*fz,-1.45*(S.k-1),0); o.x+=fx*t; o.z+=fz*t; o.y=H(o.x,o.z)+Math.max(0,P.y-H(P.x,P.z)); return o; } // on a step or a wall you lie as high as you stood
  // Does this shot strike you? Standing it is the ball it always was; lower it is smaller, and lying it runs along the body, close to the ground.
  // What passes over your head misses, and what a wall keeps from the part of you it is flying at never reaches you.
  function hit(a,R){ const y=P.y+lerp(1,.62,Math.min(1,S.k)); if(!on()||S.p!==P) return Math.hypot(a.x-P.x,a.y-y,a.z-P.z)<R; if(S.k>.3&&a.y>P.y+P.eyeH+.18) return false;
    if(S.k<1.1) return Math.hypot(a.x-P.x,a.y-y,a.z-P.z)<R*lerp(1,.8,Math.min(1,S.k))&&COV.hit(a.x,a.y,a.z,P.x,clamp(a.y,P.y+.2,P.y+P.eyeH),P.z,0,.3)<0; const b=nearBody(a),w=S.k-1,r=Math.max(.3,R*lerp(.8,.56,w)); return Math.hypot(a.x-b.x,a.y-lerp(y,b.y+.26,w),a.z-b.z)<r&&COV.hit(a.x,a.y,a.z,b.x,clamp(a.y,b.y+.15,b.y+lerp(1.1,.5,w)),b.z,0,.3)<0; }
  const mid=()=>S.p===P&&on()?S.k<1?lerp(1,.62,S.k):lerp(.62,.3,S.k-1):1, three=(a,b,c)=>!on()||S.p!==P?1:S.k<1?lerp(a,b,S.k):lerp(b,c,S.k-1);
  // V while lying: up on one knee first, then the blow.
  MELEE.s.veto.push(()=>{ if(!on()||S.k<1.25&&S.n<2) return false; if(!S.strike){ set(1); S.strike=true; } return true; });

  /* ---------- the picture beside your health, the button, the keys ---------- */
  const SVG=['<circle cx="12" cy="3.600" r="2.400"/><path d="M9.300 7h5.400l1 7.500-1.700.3V22h-4v-7.200l-1.700-.3z"/>','<circle cx="9.500" cy="6" r="2.400"/><path d="M7.300 9.300h4l6 4.200-1 1.500-4.300-2.300.3 3 4.700.6V22h-2.600v-3.500L8.500 18 5 22H2.500l4-5.500z"/>','<circle cx="18.500" cy="11" r="2.300"/><path d="M15.800 13.500l5.700 1.700-.5 1.600-5-.6-4 2.300H2v-2.600l8.500-.5z"/>'],svg=n=>`<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SVG[n]}</svg>`;
  function hud(){ if(!els){ const i=document.createElement('div'),b=document.createElement('button'); i.id='stance'; i.setAttribute('role','img'); b.id='t-st'; b.type='button'; b.setAttribute('aria-label','Crouch, lie down, get up'); b.addEventListener('touchstart',e=>{ e.stopPropagation(); e.preventDefault(); if(mode==='play'&&!paused) next(); },{passive:false}); $('hud').append(i); $('touch').append(b); els={i,b,n:-9}; }
    const n=on()?S.p===P?S.n:0:-1,r=rested(); if(els.n!==n||els.r!==r){ els.n=n; els.r=r; els.i.hidden=els.b.hidden=n<0; if(n>=0){ els.i.innerHTML=svg(n); els.i.className=(n?'low':'')+(r?' ok':''); els.i.setAttribute('aria-label',['Standing','Crouched','Lying down'][n]); els.b.innerHTML=svg((n+1)%3); } } }
  addEventListener('keydown',e=>{ if(mode!=='play'||paused||e.repeat||!on()) return; if(e.code==='Space') jump(); else if(e.code==='KeyC') key(1); else if(e.code==='KeyZ') key(2); });
  return {KIT,S,reset,set,key,next,step,jump,run,aim,kick,hit,mid,nearBody,hud,far:()=>three(1,.62,.3),seen:()=>three(1,.8,.5),blast:()=>three(1,.8,.5),struck:()=>three(1,1.15,1.6),chest:()=>S.p===P&&on()?S.k<1?lerp(1.4,.7,S.k):lerp(.7,.3,S.k-1):1.4,get low(){ return S.p===P?S.k:0; },get n(){ return S.p===P?S.n:0; },get rested(){ return rested(); },get moving(){ return S.p===P&&moving()&&Math.max(S.n,S.k)>1.05; }}; })();
