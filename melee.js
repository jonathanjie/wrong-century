// Striking by hand: rifle butt, muzzle, bayonet and a heavy shove, for the moments when they are already on top of you.
// A strike runs on one clock. The player's step advances it, so pausing and slow motion hold it too; pose() draws it after gunPose().
// It is weak on purpose. A bare head goes down, a shield or a helmet mostly does not, and nobody waits their turn while you swing.

/* ---------- which kit strikes how ---------- */
// A new kit on foot needs one line here. Everything but the style has a default that suits a rifle:
// butt, tip: the ends of the gun in its own space (z forward). wrist: right and left. knife: where a bayonet sits, if it takes one.
const STRIKERS = {
  marine:{style:'rifle',butt:-.31,tip:.56,knife:[0,-.011,.5]},
  gunner:{style:'heavy',butt:-.47,tip:.87}
};
const MELEE=(()=>{
  const BASE={style:'rifle',butt:-.31,tip:.56,wrist:[[-.06,-.055,-.17],[.035,-.06,.1]]};
  const spec=()=>({...BASE,...STRIKERS[kitId]}),can=()=>!!K&&!!K.eye;
  // Tap and hold. The first FORK seconds are the same for both, so a strike starts the moment the key goes down.
  const FORK=.16,STYLE={rifle:{tap:['butt','jab'],hold:'thrust'},heavy:{tap:['shove'],hold:'shove'}};

  /* ---------- the moves ---------- */
  // gun: [time, x, y, z of the gun, pitch, yaw, roll] as the eye sees it: x right, y up, z back; yaw left, pitch up, roll to the left.
  // eye: [time, pitch, yaw, roll, forward, up] for the head. hit: when it lands. gap: how near you step in. reach: from you to his near side.
  const MOVES={
    butt:{hit:.28,end:.8,reach:1.95,cone:.62,gap:1.12,
      gun:[[0,.13,-.155,-.36,0,0,0],[.16,.17,-.115,-.28,.42,.2,-.3],[.215,.12,-.02,-.33,.62,1.15,-.3],[.28,-.16,.045,-.55,.42,2.62,.05],[.35,-.27,.03,-.55,.34,2.95,.2],[.43,-.3,-.03,-.47,.28,2.85,.2],[.6,0,-.13,-.34,.38,1,-.1],[.72,.11,-.16,-.345,.06,.12,-.02],[.8,.13,-.155,-.36,0,0,0]],
      eye:[[0,0,0,0,0,0],[.17,.012,-.05,-.025,-.03,.005],[.28,-.03,.055,.04,.09,-.03],[.37,-.04,.085,.05,.08,-.035],[.58,-.01,.02,.01,.02,-.01],[.8,0,0,0,0,0]]},
    jab:{hit:.27,end:.7,reach:2,cone:.66,gap:1.25,
      gun:[[0,.13,-.155,-.36,0,0,0],[.16,.17,-.115,-.28,.42,.2,-.3],[.2,.175,-.12,-.24,.22,.2,-.45],[.27,.085,-.11,-.54,.07,.13,-.36],[.33,.075,-.115,-.575,.03,.11,-.3],[.47,.11,-.13,-.36,.1,.04,-.15],[.6,.135,-.165,-.34,.02,0,0],[.7,.13,-.155,-.36,0,0,0]],
      eye:[[0,0,0,0,0,0],[.17,.012,-.03,-.03,-.03,0],[.27,-.02,.015,.02,.1,-.025],[.34,-.022,.015,.02,.09,-.025],[.52,0,0,0,.01,0],[.7,0,0,0,0,0]]},
    thrust:{hit:.37,end:.92,reach:2.35,cone:.74,gap:1.5,
      gun:[[0,.13,-.155,-.36,0,0,0],[.16,.17,-.115,-.28,.42,.2,-.3],[.27,.19,-.225,-.17,.1,.17,-.38],[.37,.2,-.25,-.5,.16,.21,-.36],[.45,.19,-.25,-.56,.14,.21,-.6],[.52,.19,-.25,-.5,.15,.2,-.5],[.64,.17,-.19,-.22,.12,.08,-.3],[.8,.135,-.16,-.35,.02,0,-.05],[.92,.13,-.155,-.36,0,0,0]],
      eye:[[0,0,0,0,0,0],[.26,.01,-.04,-.04,-.07,-.015],[.37,-.025,.02,.03,.14,-.05],[.46,-.03,.02,.04,.14,-.055],[.64,.005,-.01,0,-.01,-.01],[.92,0,0,0,0,0]]},
    shove:{hit:.44,end:1.18,reach:1.95,cone:.5,gap:1.1,wide:3,
      gun:[[0,.13,-.155,-.36,0,0,0],[.16,.14,-.2,-.3,.16,.5,.06],[.31,.19,-.215,-.25,.12,1.16,.1],[.44,.2,-.1,-.54,.1,1.32,.02],[.54,.2,-.085,-.58,.08,1.34,-.02],[.66,.19,-.12,-.48,.1,1.2,.03],[.86,.16,-.19,-.34,.12,.55,.05],[1.03,.135,-.17,-.35,.03,.08,0],[1.18,.13,-.155,-.36,0,0,0]],
      eye:[[0,0,0,0,0,0],[.3,.015,-.035,.025,-.08,-.02],[.44,-.035,.02,-.015,.14,-.05],[.56,-.045,.025,-.02,.13,-.055],[.85,.005,0,0,-.02,-.015],[1.18,0,0,0,0,0]]}
  };
  // Fixing the bayonet, once in a battle: the left hand leaves for the belt and comes back with it. Times are added before the thrust.
  const FIX=.74,DRAW=[[0,0,0,0,0,0,0],[.12,.03,-.05,-.02,-.1,0,0],[.27,.07,-.34,-.16,-.45,0,.2],[.36,.07,-.34,-.14,-.45,0,.2],[.52,.02,-.05,.27,0,0,0],[.575,.0,.0,.235,0,0,0],[.61,.0,.0,.235,0,0,0],[.74,0,0,0,0,0,0]];

  // Smooth through every key, without swinging past any of them.
  function track(k,t,out){ const n=k.length,m=k[0].length-1; let i=0; while(i<n-2&&t>=k[i+1][0]) i++; const a=k[i],b=k[i+1],h=b[0]-a[0],u=clamp((t-a[0])/h,0,1),p=k[i-1],q=k[i+2],u2=u*u,u3=u2*u;
    for(let j=1;j<=m;j++){ const d=(b[j]-a[j])/h,s=(x,y,hx,hy)=>x*y<=0?0:(hx+hy)*3/((2*hy+hx)/x+(hy+2*hx)/y),ma=p?s((a[j]-p[j])/(a[0]-p[0]),d,a[0]-p[0],h):0,mb=q?s(d,(q[j]-b[j])/(q[0]-b[0]),h,q[0]-b[0]):0;
      out[j-1]=(2*u3-3*u2+1)*a[j]+(u3-2*u2+u)*h*ma+(3*u2-2*u3)*b[j]+(u3-u2)*h*mb; } return out; }

  /* ---------- state ---------- */
  const M={on:false,t:0,n:0,kind:null,veto:[()=>LN.firing()],sneak:null}; let reels=[],hush=null;
  const held=()=>!!keys.KeyV;
  function reset(){ M.on=false; M.n=0; M.fixed=false; M.noMag=false; M.re=M.re0=false; M.next=0; M.fx=0; reels=[]; rest(); const b=document.getElementById('t-mel'); if(b) b.hidden=!can(); for(const k in ARMS) if(ARMS[k].knife) ARMS[k].knife.visible=false; }

  /* ---------- who is in reach ---------- */
  // The man nearest the crosshair, close by, in a narrow cone, with nothing solid between. A wounded man comes second to one who can still fight.
  function pick(o={}){ const reach=o.reach||2,cone=o.cone||.62,side=o.side??1,d=look(V(0,0,0)),ex=P.x,ey=P.y+(P.eyeH||K.eye),ez=P.z,f=Math.hypot(d.x,d.z)||1e-3,c=[];
    for(const s of men){ if(s.side!==side||!hittable(s)||s===o.not) continue; const dx=s.x-ex,dz=s.z-ez,l=Math.hypot(dx,dz),r=s.d.r; if(l-r*.6>reach||Math.abs(s.y-P.y)>(s.d.h>2?2.4:1.25)) continue;
      const on=(dx*d.x+dz*d.z)/f/(l||1),off=Math.max(0,Math.abs(dx*d.z-dz*d.x)/f-r*.8); if(on<cone&&!(l<.6&&on>0)) continue;
      const top=s.y+s.d.h*(s.cr>.5?.7:1),y=clamp(ey+d.y/f*l,s.y+.3,top-.1),up=Math.abs(Math.atan2(y-ey,l)-Math.atan2(d.y,f)); if(up>.85) continue;
      c.push({s,l,off,q:Math.atan2(off,l)+up*.35+Math.max(0,l-1.2)*.16+(s.st==='hurt'?.5:0)}); }
    c.sort((a,b)=>a.q-b.q); return o.all?c.filter(e=>clear(e.s)):c.find(e=>clear(e.s))||null; }
  function clear(s){ const o=V(P.x,P.y+Math.min(1.35,(P.eyeH||9)-.2),P.z),d=V(s.x,s.y+Math.min(1.2,s.d.h*.6),s.z).sub(o),l=d.length(); d.normalize(); return raySolid(o,d,l).t>l-.25; }
  // Nobody in front of you that you could mean, except one of your own, square in the way.
  function friend(reach){ const e=pick({side:0,reach:Math.min(1.7,reach),cone:.95}); return e&&e.off<.02?e:null; }
  const ahead=s=>{ const x=s.x-P.x,z=s.z-P.z,l=Math.hypot(x,z)||1; return {x:x/l,z:z/l}; };
  const faces=(s,d)=>Math.sin(s.yaw)*d.x+Math.cos(s.yaw)*d.z; // 1: his back is to you, -1: he looks at you
  // He has his back to you and something else on his mind. Mounted men and elephants feel you coming.
  function unaware(s){ return live(s)&&s.d.h<2&&s.u!=='cannon'&&!s.tp&&s.st!=='flee'&&s.st!=='balk'&&(s.flinch||0)<.3&&faces(s,ahead(s))>.45; }

  /* ---------- what it does to him ---------- */
  const SOFT={hood:1,cap:1,bicorne:1,shako:1,bear:1};
  const HOW={ // push: how far back, f: how hard the falling body is thrown, y: where it lands, left: how much of it goes sideways
    butt:{bare:1.6,helm:.55,mail:.55,push:4.4,f:4.4,y:1.6,left:.55}, jab:{bare:1.6,helm:.4,mail:.4,push:3.6,f:3.4,y:1.55,left:0},
    thrust:{bare:1.9,helm:1.6,mail:.35,push:2.6,f:3.2,y:1.2,left:0}, shove:{bare:.85,helm:.4,mail:.4,push:6.6,f:0,y:1.3,left:0,throw:3.6}, knife:{bare:9,helm:9,mail:9,push:.5,f:1,y:1.45,left:0} };
  // What the strike meets: his shield, his helmet, his armour, or him. A blow on the shield knocks it aside, so the next one often gets past.
  function cover(s,how,d){ const k=s.d.s||{},open=s.st==='flee'||s.st==='cower'||s.st==='hurt'||s.flinch>.75; if(s.u==='cannon') return 'gun'; if(s.d.h>4) return 'hide'; if(s.d.h>2) return 'horse';
    if(k.shield&&!open&&faces(s,d)<-.3&&Math.random()>(time<(s.ajar||0)?.6:.16)) return 'shield'; if(how==='thrust') return s.d.def>=.35?'mail':'bare'; return k.helm&&!SOFT[k.helm]?'helm':'bare'; }
  // Lands a strike on a man. Also the way in for other close work: MELEE.land(s,'knife') from behind drops him without a sound from the gun.
  function land(s,how,o={}){ const h=HOW[how],d=o.d||ahead(s),R={x:-d.z,z:d.x},bx=d.x-R.x*h.left,bz=d.z-R.z*h.left,dir=Math.atan2(bx,bz),hy=Math.min(h.y,s.d.h*(s.cr>.5?.66:.9)),at=[s.x-d.x*s.d.r*.7,s.y+hy,s.z-d.z*s.d.r*.7],dv={x:bx,y:0,z:bz}; let dead=false,hit=cover(s,how,d);
    const force=h.throw&&!o.light?{v:[d.x*h.throw,1.1,d.z*h.throw]}:{dir,bx,bz,hy,f:h.f};
    if(s.side===0){ shove(s,d.x,d.z,h.push*.45); reel(s,dir,.16); s.flinch=Math.max(s.flinch||0,.6); s.nv-=.04; Snd.clash(s.x,s.z,true); if(opts.ff&&!o.light) dead=hurt(s,.4,{p:1,...force}); return {dead,hit:'friend'}; }
    if(!o.light&&unaware(s)||how==='knife'){ dry(()=>kill(s,{p:1,...force})); blood(at,dv,how,true); hit='back'; dead=true; }
    else if(hit==='gun'){ Snd.clash(s.x,s.z,false); }
    else if(hit==='hide'){ Snd.strike('flesh',s.x,s.z); s.tp=true; s.th=Math.max(s.th,2.6); s.cd=Math.min(s.cd,rnd(.15,.35)); if(s.st!=='flee') s.st='adv'; } // an elephant notices, and takes it personally
    else if(hit==='horse'){ blood(at,dv,how); shove(s,d.x,d.z,1.2); s.flinch=Math.max(s.flinch||0,.3); dry(()=>{ dead=hurt(s,how==='thrust'?.8:.25,{p:1,dir,bx,bz,hy:1.3}); }); if(!dead&&s.d.horse&&!s.boss&&!s.veer&&Math.random()<(how==='thrust'?.4:.16)) baulk(s,Math.atan2(d.x,d.z)+rnd(-.8,.8),rnd(1.2,2)); }
    else { const dmg=hit==='shield'?.12:h[hit]*(faces(s,d)>.2?2:1); if(hit==='shield') strike('wood',...at,dv),Snd.clash(s.x,s.z,true); else if(hit==='bare') blood(at,dv,how); else { Snd.clash(s.x,s.z,false); sparks(...at,d,2,3); }
      dry(()=>{ dead=hurt(s,o.light?dmg*.3:dmg,{p:1,...force}); }); if(!dead) stagger(s,d,h.push*(o.light?.75:1)*(hit==='shield'?.85:1),dir,hit==='shield'?.75:1); }
    // those beside him see it
    for(const q of men) if(q!==s&&q.side===s.side&&live(q)){ const e=(q.x-s.x)**2+(q.z-s.z)**2; if(e<12){ q.nv-=(dead?.045:.015)*(1.3-q.disc); if(dead&&e<5&&q.d.h<2) q.flinch=Math.max(q.flinch||0,rnd(.1,.3)); } }
    return {dead,hit}; }
  // At arm's length the usual red cloud would fill the view: a butt draws a few drops, a blade a little more.
  function dry(f){ const b=opts.blood; opts.blood=false; try{ f(); } finally{ opts.blood=b; } }
  function blood(at,d,how,quiet){ const[x,y,z]=at,cut=how==='thrust'||how==='knife'; Snd.strike('flesh',x,z); if(!quiet) puff(x,y,z,d.x*.6,.3,d.z*.6,{c:[.42,.38,.33],s:.05,gr:.5,l:.22,a:.25,k:3}); if(!opts.blood) return;
    for(let i=0;i<(cut?9:5);i++) puff(x,y,z,d.x*rnd(-.3,1.6)+rnd(-.8,.8),rnd(0,1.7),d.z*rnd(-.3,1.6)+rnd(-.8,.8),{c:[.16,.01,.008],s:rnd(.012,.03),gr:.03,l:rnd(.25,.5),a:.95,g:9,k:.4}); if(cut) timers.push({t:1,f:()=>mark(x+d.x*.5+rnd(-.2,.2),z+d.z*.5+rnd(-.2,.2),rnd(.7,1.2),0x2a0303)}); }
  // Knocked back a step or two: off balance, and late with his own blow.
  function stagger(s,d,push,dir,k){ if(!live(s)) return; const c=faces(s,d); shove(s,d.x,d.z,push); s.sp=clamp(c*push*.55,-2.4,2.4); s.flinch=Math.max(s.flinch||0,.75*k+.25); s.cd=Math.max(s.cd,rnd(.75,1.25)*k); s.hitAt=undefined; s.ajar=time+1.3; s.nv-=.05*(1.2-s.disc); reel(s,dir,rnd(.3,.42)*k); }
  function reel(s,a,k){ if(s.d.h>2) return; const r=reels.find(e=>e.s===s)||reels[reels.push({s})-1]; r.a=a; r.k=k; r.t=0; }
  function stepReels(dt){ for(let i=reels.length-1;i>=0;i--){ const r=reels[i],s=r.s; r.t+=dt; const e=r.t>.75?0:r.k*(r.t<.09?r.t/.09:Math.cos(Math.min(1,(r.t-.09)/.66)*Math.PI)*.5+.5); if(s.st==='dead'||s.st==='hurt'||s.st==='gone'){ reels.splice(i,1); continue; } s.pitch=Math.cos(r.a-s.yaw)*e; s.roll=-Math.sin(r.a-s.yaw)*e; if(!e) reels.splice(i,1); } }

  /* ---------- the clock ---------- */
  function start(){ if(mode!=='play'||paused||!P||!P.alive||!can()) return false; if(M.on){ M.next=time; return false; } for(const f of M.veto) if(f()) return false; if(!build()) return false;
    const o=VM[kitId],g=vm[kitId]; M.on=true; M.t=0; M.kind=null; M.done=false; M.hitting=false; M.stop=0; M.next=0; M.fx=0; M.w=0; M.from=snap(g,o); M.e=pick({reach:2.5,cone:.6});
    if(P.rel>0){ const u=1-P.rel/K.p.rel; M.re=true; P.rel=0; if(o.mag&&u>=.19&&u<.6) M.noMag=true; if(hush){ hush(); hush=null; } } // the reload is lost and starts over afterwards
    return true; }
  // Called at the end of the player's step. True while the hands are busy, so neither trigger nor reload runs.
  function step(dt){ if(!M.on) return false; if(!P.alive){ stop(); return false; } const st=STYLE[spec().style]; P.run=false; P.qcd=Math.max(P.qcd,.05); P.fcd=Math.max(P.fcd,.05);
    if(M.fx>0){ M.fx-=dt; const t=FIX-M.fx; if(M.click!==2&&t>.575){ M.click=2; M.fixed=true; Snd.noise(0,.03,3900,2100,.24,'bandpass',4); VM[kitId].vp+=.35; camKick(0,0,.12); } else if(!M.click&&t>.3){ M.click=1; Snd.noise(0,.13,2600,4200,.05,'bandpass',3); } return true; }
    M.stop-=dt; M.t+=M.stop>0?dt*.1:dt;
    if(!M.kind&&M.t>=FORK){ const blade=spec().knife,hold=held()&&(st.hold!=='thrust'||blade); if(hold&&st.hold==='thrust'&&!M.fixed){ M.t=FORK; M.fx=FIX; M.click=0; } M.kind=hold?st.hold:st.tap[M.n++%st.tap.length]; M.e=pick({reach:MOVES[M.kind].reach+.5,cone:.6}); Snd.noise(M.fx||.02,.15,520,1500,.07,'bandpass',1.1); if(M.fx>0) return true; }
    const m=MOVES[M.kind||st.tap[M.n%st.tap.length]];
    // step in, and turn a little towards him
    if(!M.done){ const e=M.e,s=e&&e.s; if(s&&hittable(s)){ const d=ahead(s),l=Math.hypot(s.x-P.x,s.z-P.z),left=Math.max(.05,m.hit-M.t),gap=m.gap+s.d.r-.38,v=clamp((l-gap)/left,0,M.kind==='thrust'?6.5:4.6),c=P.vx*d.x+P.vz*d.z,brake=Math.max(0,c-Math.max(0,l-gap)/left); P.vx-=d.x*brake; P.vz-=d.z*brake; if(M.t>.07&&l-s.d.r*.6<m.reach+.9){ const u=Math.max(0,v-Math.max(0,c)); P.x+=d.x*u*dt; P.z+=d.z*u*dt; } const a=Math.atan2(Math.sin(Math.atan2(d.x,d.z)-P.yaw),Math.cos(Math.atan2(d.x,d.z)-P.yaw)); if(Math.abs(a)<.55) P.yaw+=clamp(a,-.2,.2)*(1-Math.exp(-dt*9)); } else if(M.kind&&P.ground){ P.x+=Math.sin(P.yaw)*1.5*dt; P.z+=Math.cos(P.yaw)*1.5*dt; }
      if(M.kind&&M.t>=m.hit){ M.done=true; blow(m); } }
    else if(M.hitting&&M.t<m.hit+.3){ const k=Math.exp(-dt*14); P.vx*=k; P.vz*=k; } // you do not run through the man you have just struck
    if(M.t>=m.end-(M.next&&time-M.next<.4||held()?.14:0)){ const again=M.next&&time-M.next<.4||held(); stop(); if(again&&start()){ M.re=M.re0; return true; } if(M.re0){ M.re0=false; reload(); } }
    return M.on; }
  function stop(){ M.on=false; M.re0=M.re; M.re=false; }
  function blow(m){ const s0=M.e&&M.e.s,o=VM[kitId]; let e=pick({reach:m.reach,cone:m.cone}); if(s0&&hittable(s0)&&(!e||e.s!==s0)){ const l=Math.hypot(s0.x-P.x,s0.z-P.z); if(l-s0.d.r*.6<m.reach&&faceTo(s0)>m.cone-.08&&clear(s0)) e={s:s0}; }
    if(!e) e=friend(m.reach);
    if(!e){ const d=look(V(0,0,0)),f=V(P.x,P.y+1.45,P.z),w=raySolid(f,d,1.25); if(w.b){ const q=f.addScaledVector(d,w.t); strike(w.b.k==='drum'?'wood':'rock',q.x,q.y,q.z,d); M.stop=.05; o.vp+=2.2; camKick(.5,0,.3); } return; }
    M.hitting=true; const how=M.kind,r=M.sneak&&M.sneak(e.s,how)||land(e.s,how); M.last={u:e.s.u,how,...r}; if(r.hit!=='friend'){ P.hitT=.16; P.killHit=r.dead; r.dead?Snd.kill():Snd.hit(); }
    if(m.wide){ const c=pick({reach:m.reach+.15,cone:.28,all:1,not:e.s}).filter(q=>q.s.d.h<2&&q.s.st!=='hurt').sort((a,b)=>a.l-b.l).slice(0,m.wide-1); for(const q of c) land(q.s,how,{light:1}); M.last.more=c.length; }
    // the gun stops in what it hit, then comes back at you
    const solid=r.hit==='bare'||r.hit==='back'?.6:r.hit==='hide'||r.hit==='gun'?1.6:1; M.stop=.045+.02*solid; o.vp+=(how==='thrust'?1.1:1.9)*solid; o.vx+=rnd(-1,1)*solid; o.vz+=rnd(1,2.2)*solid*(how==='butt'?-1:1); shake=Math.min(.6,shake+.12*solid); camKick(.35*solid,(how==='butt'?.4:0)*solid,(how==='butt'?.5:-.25)*solid); P.vx*=.3; P.vz*=.3; }
  const faceTo=s=>{ const d=ahead(s); return d.x*Math.sin(P.yaw)+d.z*Math.cos(P.yaw); };

  /* ---------- both arms ---------- */
  // The modelled arms are fixed to the gun. During a strike each forearm is turned about its wrist, so that it always leads back to a shoulder.
  const ARMS={}; const Q=new THREE.Quaternion(),Qa=new THREE.Quaternion(),Qb=new THREE.Quaternion(),YPI=new THREE.Quaternion(0,1,0,0),EU=new THREE.Euler(0,0,0,'YXZ'),va=V(0,0,0),vb=V(0,0,0),vc=V(0,0,0),buf=[0,0,0,0,0,0];
  const SH=[V(.19,-.25,.07),V(-.19,-.25,.07)],POLE=[V(.55,-1,.15),V(-.55,-1,.15)],UP=.3,FO=.27,LONG=.95,CUFF=.135;
  function build(k=kitId,g=vm[k],o=VM[k]){ if(ARMS[k]) return ARMS[k]; if(!g||!o) return null; const W=(STRIKERS[k]||BASE).wrist||BASE.wrist,A=ARMS[k]={arms:[],moved:false};
    const Lg=o.left&&o.left.geometry,Li=Lg&&new Set(Lg.index.array),n=Li?Math.max(...Array.from(Li).reduce((a,i)=>[Math.max(a[0],i)],[0]))+1:0;
    const ids=[o.right?new Set(o.right.geometry.index.array):g.geometry.index?new Set(Array.from(g.geometry.index.array).filter(i=>i<n&&!Li.has(i))):null,Li],geo=[o.right?o.right.geometry:g.geometry,Lg];
    for(const a of[0,1]){ if(!ids[a]||!ids[a].size) continue; const id=[...ids[a]].sort((x,y)=>x-y),p=geo[a].attributes.position,nn=geo[a].attributes.normal,w=V(...W[a]),ax=V(0,0,0),q=V(0,0,0),m=id.length,P0=new Float32Array(m*3),N0=new Float32Array(m*3),al=new Float32Array(m),over=new Uint8Array(m); let far=0; // over: the right upper arm, which turns up at the elbow
      for(let i=0;i<m;i++){ q.fromBufferAttribute(p,id[i]); P0.set([q.x,q.y,q.z],i*3); N0.set([nn.getX(id[i]),nn.getY(id[i]),nn.getZ(id[i])],i*3); q.sub(w); const l=q.length(); if(a===0&&l>.17&&q.y>.035) over[i]=1; else if(l>(a?.24:.17)) ax.add(q); } ax.normalize();
      for(let i=0;i<m;i++){ al[i]=(P0[i*3]-w.x)*ax.x+(P0[i*3+1]-w.y)*ax.y+(P0[i*3+2]-w.z)*ax.z; if(!a&&al[i]>.06&&q.fromArray(P0,i*3).sub(w).addScaledVector(ax,-al[i]).length()>.066) over[i]=1; if(!over[i]) far=Math.max(far,al[i]); }
      A.arms.push({a,p,nn,id:Uint32Array.from(id),P0,N0,al,over,w,ax,grow:a?Math.max(0,(LONG-.12)/(far-.12)-1):0,lo:id[0],hi:id[m-1]}); }
    // The right sleeve turns up at the elbow and is open behind it, so it cannot be drawn out straight. Past the cuff the left one stands in for it.
    { const L=A.arms.find(c=>c.a),at=Lg.attributes,ix=Lg.index.array,z=new Map(L?Array.from(L.id,(v,i)=>[v,L.al[i]]):[]),keep=[]; for(let i=0;i<ix.length;i+=3) if(Math.max(z.get(ix[i]),z.get(ix[i+1]),z.get(ix[i+2]))>.085) keep.push(ix[i],ix[i+1],ix[i+2]);
      const n=new THREE.BufferGeometry(); for(const k in at){ const q=at[k],c=q.itemSize,o=new q.array.constructor(keep.length*c); keep.forEach((v,i)=>{ for(let j=0;j<c;j++) o[i*c+j]=q.array[v*c+j]; }); n.setAttribute(k,new THREE.BufferAttribute(o,c,q.normalized)); }
      if(L) n.translate(-L.w.x,-L.w.y,-L.w.z).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(L.ax,zA)); const y=n.attributes.position; for(let i=0;i<y.count;i++){ const h=Math.max(.085,y.getZ(i)),r=y.getZ(i)<.085?.7:lerp(.86,1,ease(.1,.19,h)); y.setXYZ(i,y.getX(i)*r,y.getY(i)*r,h+Math.max(0,h-.12)*(L?L.grow:0)); } A.lining=new THREE.Mesh(n,g.material||o.left.material); A.lining.visible=false; (o.right||g).add(A.lining); }
    g.frustumCulled=false; for(const c of g.children) c.frustumCulled=false;
    if(STRIKERS[k]?.knife){ const n=A.knife=new THREE.Mesh(blade(),g.material); n.visible=false; n.frustumCulled=false; g.add(n); } return A; }
  function bend(A,c,dir,w){ // dir: where the forearm should lead, in the arm's own space; w: how much of it
    if(A.moved&&c.was&&Math.abs(c.ww-w)<.003&&c.was.distanceToSquared(dir)<5e-6) return false; (c.was??=V(0,0,0)).copy(dir); c.ww=w; // as good as unmoved
    const{p,nn,id,P0,N0,al,over,ax}=c,x=p.array,y=nn.array; Qa.setFromUnitVectors(ax,dir); const ang=2*Math.acos(clamp(Math.abs(Qa.w),0,1)); if(ang>1.35) Qa.slerp(Qb.identity(),1-1.35/ang); Q.identity().slerp(Qa,w); const X=Q.x,Y=Q.y,Z=Q.z,S=Q.w,nx=va.copy(ax).applyQuaternion(Q).x,ny=va.y,nz=va.z,half=(A.dir??=V(0,0,0)).copy(va)&&Math.acos(clamp(S,-1,1)),sn=Math.sin(half),W=c.w;
    for(let i=0;i<id.length;i++){ const j=id[i]*3,k=i*3,a=al[i],t=clamp((a+.03)/.13,0,1); if(!c.a&&w>.03&&(a>CUFF||over[i])){ vb.set(P0[k]-W.x-ax.x*a,P0[k+1]-W.y-ax.y*a,P0[k+2]-W.z-ax.z*a).clampLength(0,over[i]?0:.02).applyQuaternion(Q); x[j]=W.x+nx*CUFF+vb.x; x[j+1]=W.y+ny*CUFF+vb.y; x[j+2]=W.z+nz*CUFF+vb.z; continue; } if(t<=0){ for(let n=0;n<3;n++){ x[j+n]=P0[k+n]; y[j+n]=N0[k+n]; } continue; } const u=t*t*(3-2*t); let qx=X,qy=Y,qz=Z,qw=S; if(u<1&&sn>1e-4){ const f=Math.sin(half*u)/sn; qx*=f; qy*=f; qz*=f; qw=Math.cos(half*u); }
      const g=Math.max(0,a-.12)*c.grow*w; for(let n=0;n<2;n++){ const s=n?N0:P0,o=n?y:x,ox=n?0:W.x,oy=n?0:W.y,oz=n?0:W.z,px=s[k]-ox,py=s[k+1]-oy,pz=s[k+2]-oz,tx=2*(qy*pz-qz*py),ty=2*(qz*px-qx*pz),tz=2*(qx*py-qy*px); o[j]=px+qw*tx+qy*tz-qz*ty+ox+(n?0:nx*g); o[j+1]=py+qw*ty+qz*tx-qx*tz+oy+(n?0:ny*g); o[j+2]=pz+qw*tz+qx*ty-qy*tx+oz+(n?0:nz*g); } }
    for(const e of[p,nn]){ e.updateRange.offset=0; e.updateRange.count=(Math.max(c.hi,A.hi||0)+1)*3; A.hi=Math.max(c.hi,A.hi||0); e.needsUpdate=true; } return true; }
  function rest(){ for(const k in ARMS){ const A=ARMS[k]; if(!A||!A.moved||A.at===time) continue; A.moved=false; A.lining.visible=false; for(const c of A.arms){ for(let i=0;i<c.id.length;i++) for(let j=0;j<3;j++){ c.p.array[c.id[i]*3+j]=c.P0[i*3+j]; c.nn.array[c.id[i]*3+j]=c.N0[i*3+j]; } c.p.needsUpdate=c.nn.needsUpdate=true; } } }
  // Two bones from shoulder to wrist; returns the way from the wrist to the elbow.
  function elbow(w,i,out){ const s=SH[i],d=va.copy(w).sub(s),l=Math.min(d.length(),UP+FO-.004); d.normalize(); const a=(UP*UP-FO*FO+l*l)/(2*l),h=Math.sqrt(Math.max(0,UP*UP-a*a)),p=vb.copy(POLE[i]); p.addScaledVector(d,-p.dot(d)).normalize(); return out.copy(s).addScaledVector(d,a).addScaledVector(p,h).sub(w).normalize(); }

  // Both forearms of anything held in two hands lead back to the shoulders, by the share w. Also used by the reloads in gunner.js.
  function reach(k,g,o,w){ const A=build(k,g,o); if(!A) return; A.at=time; g.updateMatrix(); for(const c of A.arms){ const L=c.a?o.left:o.right||null,wr=vc.copy(c.w); Qa.copy(g.quaternion); if(L){ L.updateMatrix(); wr.applyMatrix4(L.matrix); Qa.multiply(L.quaternion); } wr.applyQuaternion(g.quaternion).add(g.position); const e=elbow(wr,c.a,V(0,0,0)).applyQuaternion(Qa.invert()); const d=bend(A,c,e,w); if(!c.a) A.lining.visible=w>.03; if(!c.a&&d){ A.lining.position.copy(c.w); A.lining.quaternion.setFromUnitVectors(zA,A.dir); } } A.moved=true; }

  /* ---------- drawing it ---------- */
  const kid=c=>c?{c,p:c.position.clone(),q:c.quaternion.clone()}:null;
  const snap=(g,o)=>({p:g.position.clone(),q:g.quaternion.clone(),kids:[kid(o.left),kid(o.right)]});
  function pose(g,dt){ const o=VM[kitId]; stepReels(dt); // here and not in step(), so that men still straighten up once you are down
    if(M.noMag&&o.mag){ const u=P.rel>0?1-P.rel/K.p.rel:1; if(!M.on&&!(M.re0&&u>=1)&&u>=.4) M.noMag=false; else { o.mag.visible=false; o.out=true; } }
    const A=ARMS[kitId],knife=A&&A.knife; if(knife) knife.visible=!!M.fixed; if(A&&A.at!==time) A.lining.visible=false; if(!M.on){ rest(); return; }
    const m=MOVES[M.kind||STYLE[spec().style].tap[M.n%STYLE[spec().style].tap.length]],t=M.t,end=m.end,out=1-ease(end-.26,end,t),into=ease(0,.13,t),F=M.from,fx=M.fx>0?FIX-M.fx:-1;
    // from wherever the gun was, through the move, and back to where it wants to be
    const bp=vc.copy(g.position),bq=Qb.copy(g.quaternion).clone(); track(m.gun,t,buf); const k0=bp.clone().lerp(vb.set(buf[0],buf[1],buf[2]),out); Q.setFromEuler(EU.set(buf[3],buf[4],buf[5],'YXZ')).multiply(YPI); const qq=bq.clone().slerp(Q,out);
    // recoil springs still shake it
    if(out>0){ k0.z+=o.pz*out; } g.position.copy(F.p).lerp(k0,into); g.quaternion.copy(F.q).slerp(qq,into); if(out>0) g.rotateZ(o.rz*.3*out),g.rotateX(o.rx*.4*out);
    for(const c of F.kids) if(c&&into<1){ const p=c.c.position.clone(),q=c.c.quaternion.clone(); c.c.position.copy(c.p).lerp(p,into); c.c.quaternion.copy(c.q).slerp(q,into); }
    if(fx>=0){ const L=o.left,d=track(DRAW,fx,[0,0,0,0,0,0]),b=bump(fx,.05,.3,.5,FIX); L.position.set(d[0],d[1],d[2]); L.rotation.set(d[3],d[4],d[5]); g.rotateZ(.12*b); g.position.y+=.03*b; g.position.z+=.05*b; g.rotateX(.18*b);
      if(knife){ const s=spec().knife,q=ease(.5,.575,fx); knife.visible=fx>.24; if(!M.fixed){ knife.position.set(s[0]+d[0]+.0*q,s[1]+d[1]-.035*(1-q),s[2]+d[2]-.235); knife.rotation.set(d[3],0,d[5]*.5); } } }
    if(knife&&M.fixed){ const s=spec().knife; knife.position.set(...s); knife.rotation.set(0,0,0); }
    // arms follow the shoulders
    const w=into*out; M.w=w; reach(kitId,g,o,w);
    // the head goes with it
    const e=track(m.eye,t,[0,0,0,0,0]),z=into; camera.translateZ(-e[3]*z); camera.position.y+=e[4]*z; camera.rotateY(e[1]*z); camera.rotateX(e[0]*z); camera.rotateZ(e[2]*z); }

  /* ---------- the bayonet ---------- */
  // Origin where the muzzle ring sits behind the blade; the grip runs back under the barrel.
  function blade(){ const b=new Build(2),K1=0x1b1d1f,ST=0x6d7276,GR=0x3c4230; const cut=(pts,w,col,y=0,e=.002,m=3,x=0)=>{ const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1]))),g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.0004,w-2*e),bevelEnabled:true,bevelThickness:e,bevelSize:e*.8,bevelOffset:-e*.8,bevelSegments:2,curveSegments:8}); g.translate(0,0,-(w-2*e)/2); g.rotateY(-1.5708); b.add(g,col,x,y,0,{m}); };
    cut([[.02,-.013],[.02,.011],[.125,.011],[.15,.004],[.2,-.004],[.185,-.0105],[.165,-.013]],.0046,ST,0,.0019,2); cut([[.03,-.0135],[.165,-.0135],[.19,-.0095],[.165,-.0105],[.03,-.0095]],.0024,0xaab0b4,-.0006,.0009,2); cut([[.03,.001],[.12,.001],[.12,.005],[.03,.005]],.0052,0x3d4144,0,.0006,2);
    for(let i=0;i<9;i++) cut([[.03+i*.009,.0095],[.037+i*.009,.0095],[.033+i*.009,.0135]],.0042,ST,0,.0007,2);
    cut([[.008,-.019],[.019,-.019],[.019,.016],[.008,.016]],.013,K1,0,.002); b.add(new THREE.TorusGeometry(.0128,.0032,10,28),K1,0,.031,.0135,{m:3});
    b.cyl(.0112,.0112,.098,GR,0,0,-.043,{rx:1.5708,m:0,raw:20}); for(let i=0;i<9;i++) b.cyl(.0121,.0121,.0055,GR,0,0,-.004-i*.0098,{rx:1.5708,m:0,raw:20}); cut([[-.108,-.0125],[-.092,-.0125],[-.092,.016],[-.108,.014]],.018,K1,0,.003); return b.done(); }

  /* ---------- key, button, and a reload that can be cut short ---------- */
  addEventListener('keydown',e=>{ if(e.code==='KeyV'&&!e.repeat&&mode==='play'&&!paused) start(); });
  { const host=document.getElementById('touch'),b=document.createElement('button'); b.id='t-mel'; b.type='button'; b.setAttribute('aria-label','Strike'); b.innerHTML='<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.800 2.200C16 3.300 11 7.200 8.300 11.700l4 4C16.800 13 20.700 8 21.800 2.200zM5.600 11.300l1.500-1.500 7.100 7.100-1.500 1.500-2.300-2.300-4.900 4.900c-.8.800-2 .8-2.700 0s-.8-1.900 0-2.700l4.900-4.900z"/></svg>'; b.hidden=true; if(host) host.append(b);
    b.addEventListener('touchstart',e=>{ e.preventDefault(); e.stopPropagation(); if(mode!=='play'||paused) return; keys.KeyV=true; start(); },{passive:false}); for(const k of['touchend','touchcancel']) b.addEventListener(k,e=>{ e.preventDefault(); e.stopPropagation(); keys.KeyV=false; }); }
  // The clicks of a reload are laid out in advance. They go through one tap, so that they stop when the reload does; nothing else about them changes.
  const rs=reloadSound; reloadSound=function(){ const c=Snd.ctx; if(!c) return rs(); const tap=c.createGain(); tap.connect(Snd.muf); hush=()=>{ tap.gain.value=0; tap.disconnect(); }; const N=Snd.noise,T=Snd.tone; Snd.noise=(a,b,d,e,v,t,q,to)=>N.call(Snd,a,b,d,e,v,t,q,to||tap); Snd.tone=(a,b,d,e,v,t,to)=>T.call(Snd,a,b,d,e,v,t,to||tap); try{ rs(); } finally{ Snd.noise=N; Snd.tone=T; } };

  return {reset,start,step,pose,reach,pick,land,unaware,clear,stagger,cover,spec,MOVES,get on(){ return M.on; },get s(){ return M; },later:()=>{ M.re=true; }}; })();
