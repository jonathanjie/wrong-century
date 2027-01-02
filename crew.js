// The men who serve the guns. Each gun on the field has a crew of real soldiers: one sponges and rams, one brings the rounds, one holds the match.
// They stand clear, the gun fires and runs back, they push it up and load it again. They fall one by one, or run; fewer hands are slower, and with nobody left the gun is silent.
const CREW=(()=>{
  const sm=(a,b,v)=>{ v=clamp((v-a)/(b-a),0,1); return v*v*(3-2*v); };
  let guns=[];
  // Called once for every gun when an army is drawn up.
  function enrol(s){ const c=Math.cos(s.yaw),n=Math.sin(s.yaw),L=TROOPS.crew(s.d.gun); s.hands=[]; s.gx=s.x; s.gz=s.z; s.cn=L.length; let h=0;
    for(const[a,b,w,u]of L){ const q=soldier(u,s.side,s.x+c*a+n*b,s.z-n*a+c*b,s.yaw+w,s.w),e=u.slice(-1); Object.assign(q,{gc:s,out:1,far:false,st:'stand',role:e==='h'&&h++?'w':e,px:a,pz:b,pa:w,disc:q.disc*1.3}); q.y=H(q.x,q.z); s.hands.push(q); men.push(q); } guns.push(s); }
  const reset=()=>{ guns=[]; };
  const serving=s=>s.hands?s.hands.reduce((n,q)=>n+(q.gc===s?1:0),0):1;
  // One man less. The last one leaves a silent gun.
  function lost(q,o={}){ const s=q.gc; q.gc=null; if(!s||s.st==='dead'||!live(s)||serving(s)) return; s.hp=0; kill(s,{p:o.p}); }
  // The gun itself, once a step: it runs back when it fires, and two men put their shoulders to it.
  // Nothing but its own recoil moves a gun: no crowd, no blast, no crew leaning on it. It is heavy to turn as well, and one that lies in a bed of timber hardly turns at all.
  function rooted(s,dt){ if(s.done||s.st==='dead') return; const b=s.back||0,bed=s.d.bed; s.aim0??=s.yaw; s.yw??=s.yaw; s.yw+=clamp(turnBy(s.yaw,s.yw),-dt*(bed?.04:.3),dt*(bed?.04:.3)); if(bed) s.yw=s.aim0+clamp(turnBy(s.yw,s.aim0),-.35,.35); s.yaw=s.yw; s.x=s.gx-Math.sin(s.yaw)*b; s.z=s.gz-Math.cos(s.yaw)*b; s.y=H(s.x,s.z); s.kx=s.kz=0; s.sp=0; }
  function stepGuns(dt){ for(const s of guns){ if(s.done||!s.hands) continue; if(s.shotAt===undefined) continue; const q=time-s.shotAt; if(q>6&&!s.back) continue; const bed=s.d.bed,far=bed?.1:.85,off=q<.16?far*q/.16:far*(1-sm(bed?.4:1.3,bed?1.2:3.6,q)); s.back=off>.002?off:0; s.x=s.gx-Math.sin(s.yaw)*s.back; s.z=s.gz-Math.cos(s.yaw)*s.back; s.y=H(s.x,s.z); s.pitch=q<.5?-.05*Math.sin(q*6.28):0; } }
  // Where this man should be now, in the gun's own ground, which way he looks, and what he does there.
  const at={x:0,z:0,a:0,duck:0,hit:false};
  function task(s,q){ const t=s.shotAt===undefined?4:time-s.shotAt,left=s.rcd,C=t+left,f=C>0?t/C:0,sg=Math.sign(q.px)||1,big=s.d.gun==='bombard',breech=s.d.gun==='krupp'; at.x=q.px; at.z=q.pz; at.a=q.pa; at.duck=0; at.hit=false;
    const clear=left<1.9||t<.9,mz=s.d.gun==='mountain'?.8:s.d.gun==='mortar'?.5:1.45;
    if(q.role==='r'){ if(big) return at; if(clear){ at.x=sg*1.5; at.z=.35; at.a=0; at.duck=left<.8||t<.5?.5:.1; } else if(breech){ /* loaded from behind */ at.x=sg*1.02; at.z=-1.75; at.a=-sg*.55; at.hit=f>.12&&f<.34||f>.52&&f<.86; } else { at.x=sg*.62; at.z=mz+1.25; at.a=Math.PI+sg*.28; at.hit=f>.12&&f<.34||f>.52&&f<.86; } }
    else if(q.role==='l'){ if(left<1.1||t<.35){ at.x=-1.0; at.z=big?-4.2:-.35; at.a=Math.PI*.5; at.hit=left<.55; } else if(t<3.6&&!big&&!s.d.bed){ at.x=-1.15; at.z=.0; at.a=0; at.hit=t>1.2; } /* to the wheel */ }
    else if(q.role==='h'){ if(t<3.6&&t>.9&&!big&&!s.d.bed){ at.x=1.15; at.z=.0; at.a=0; at.hit=t>1.2; } else if(!clear&&f>.3&&f<.5){ at.x=sg*(breech?1.02:.85); at.z=breech?-1.0:mz+.5; at.a=-sg*(breech?2.2:1.9); at.duck=.12; } else if(!clear&&f<.75){ at.x=sg*1.5; at.z=-2.3; at.a=2.6; at.duck=f>.5?.34:0; } else at.duck=left<.9||t<.4?.6:.3; }
    else at.duck=left<.9||t<.4?.6:.12;
    return at; }
  function step(q,i,dt){ const s=q.gc; q.cd-=dt; q.th-=dt; q.flinch=Math.max(0,q.flinch-dt*1.3);
    if(q.th<0){ q.th=rnd(.45,.7); q.nv=clamp(q.nv+.075*q.disc*(.5+.5*army[q.side].mor),0,q.top); const e=nearFoe(q,2); q.td=e?Math.hypot(e.x-q.x,e.z-q.z):99; if(e&&q.td<3) q.nv-=.3; if(army[q.side].broke||q.nv<.13){ q.st='flee'; q.fh=q.hd+Math.PI+rnd(-.5,.5); q.g=null; bolted(q); if(q.side){ stats.fled++; } lost(q); return; } q.st=q.nv<.32?'cower':'stand'; }
    const c=Math.cos(s.yaw),n=Math.sin(s.yaw),w=task(s,q),tx=s.x+c*w.x+n*w.z,tz=s.z-n*w.x+c*w.z,ex=tx-q.x,ez=tz-q.z,l=Math.hypot(ex,ez); let v=0,face=s.yaw+w.a;
    if(q.st==='stand'&&q.flinch<.45&&l>.12){ v=Math.min(l>1.2?2.7:1.5,l*3.2); /* not through the barrel */ let mx=ex/l,mz=ez/l; const gx=q.x-s.x,gz=q.z-s.z,a=gx*n+gz*c,b=gx*c-gz*n; if(Math.abs(a)<2.3&&Math.abs(b)<1.0&&!s.d.bed&&(a-w.z)*0===0){ const k=(1.0-Math.abs(b))*1.6*(Math.sign(b)||1); mx+=c*k; mz-=n*k; } const m=Math.hypot(mx,mz)||1; q.x+=mx/m*v*dt; q.z+=mz/m*v*dt; if(l>.5) face=Math.atan2(mx,mz); }
    const at0=l<.5&&v<1; q.yaw+=clamp(turnBy(face,q.yaw),-dt*6,dt*6); q.sp=lerp(q.sp,v,1-Math.exp(-dt*7)); q.gv=q.sp; slide(q,dt); q.y=H(q.x,q.z);
    q.ph+=dt*6.2832*ANIM.rate(q.sp,false,q.seed)/q.sc; q.stride=lerp(q.stride,Math.min(1.15,q.sp*.27),.15); if(w.hit&&at0&&q.st==='stand'&&!(time-q.hitAt<1.25)) q.hitAt=time; const cr=q.st==='cower'?.95:Math.max(q.dk>time?.82:0,at0?w.duck:0,q.flinch*.6); q.cr=lerp(q.cr,cr,1-Math.exp(-dt*8)); q.fear=lerp(q.fear,q.st==='cower'?1:0,1-Math.exp(-dt*6)); q.atk=Math.max(0,q.atk-dt*3.2); }
  // Fewer hands load more slowly.
  const pace=s=>s.hands?Math.min(2.6,s.cn/Math.max(1,serving(s))*.5+.5):1;
  return {enrol,reset,serving,lost,rooted,stepGuns,step,pace};
})();
