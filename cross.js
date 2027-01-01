// A crossing under fire: the Berezina. Behind the line a crowd goes over two bridges, and what counts is how many get across.
// The rules are the numbers in RULE and the few small functions below it. The crowd are ordinary entries in men[] with s.cw set; they have no company,
// carry nothing, and army.js passes them here instead of thinking for them. Each waits in the queue of one bridge, in a fan round its mouth.
const RULE={
  crowd:{high:620,medium:380,low:190},sit:.1,  // people, and the share of them who sit by the fires and will not go until late
  need:.62,                                    // share of the crowd that must be over
  clear:262,                                   // seconds it takes to get everybody over if nothing goes wrong
  order:{min:225,max:312},burn:66,             // when the rearguard is told to follow; how long the bridges are kept for it after that
  mend:17,                                     // seconds to put planks back with four sappers at work
  calm:.045,calmBy:.16,                        // how fast a panic dies down by itself, and with you at the bridge
  shot:{from:58,share:.15,more:.0006},         // when guns start on the bridges; share of their shots, and its growth per second
  shrink:[70,255,.6],                          // from, to, and how small the half circle gets
  taken:7,hold:10};                            // seconds and men with which the enemy takes a bridge
const CW={wait:1,sit:2,on:3,over:4,run:5,sapper:6,sink:7};
const CROSS=(()=>{
  let C=null; const wag=[]; const B=()=>BZ,mouth=b=>[BZ.x[b],BZ.z0+2.5],Q=(s,b)=>Math.hypot(s.x-BZ.x[b],s.z-BZ.z0);
  const pace=(s,x,z,v,T,face)=>{ const ex=x-s.x,ez=z-s.z,l=Math.hypot(ex,ez); if(l<.35){ s.sp=s.gv=0; s.stride=0; s.pv=0; glide(s,0,0,face??s.yaw,1.5,T); return true; } v=Math.min(v,l/T); s.sp=v; s.gv=v; s.stride=Math.min(1.1,v*.27); s.pv=6.28*ANIM.rate(v,s.d.h>2,s.seed); glide(s,ex/l*v,ez/l*v,Math.atan2(ex,ez),3,T); return false; };
  const KINDS=['c_man','c_cloak','c_fur','c_staff','c_silk','c_bare','c_woman','c_woman2'],MIX=[.21,.17,.13,.12,.07,.13,.1,.07];
  const kinds=b=>b.cross?[...KINDS,'c_rider']:[];
  function add(u,x,z,cw,b){ const s=soldier(u,0,x,z,Math.PI,null,1); s.cw=cw; s.cb=b; s.st='hold'; s.far=true; s.y=H(x,z); s.nx=rnd(.5); s.ca=0; s.bo=0; s.row=-1; s.cr=0; men.push(s); return s; }
  const kind=()=>{ let r=Math.random(); for(let i=0;i<MIX.length;i++) if((r-=MIX[i])<0) return KINDS[i]; return KINDS[0]; };
  // where number i of the queue at bridge b stands
  const slot=(s,i,o)=>{ const r=1.05*Math.sqrt(i+.6),a=s.ca; o[0]=BZ.x[s.cb]+Math.sin(a)*r*1.3; o[1]=BZ.z0+2+Math.cos(a)*r; const c=OB.get(oKey(o[0],o[1])); if(c) for(const q of c){ const ex=o[0]-q.x,ez=o[1]-q.z,l=Math.hypot(ex,ez)||.01; if(l<q.r+.4){ o[0]+=ex/l*(q.r+.4-l); o[1]+=ez/l*(q.r+.4-l); } } return o; },pt=[0,0];
  function start(b){ C=null; wag.length=0; if(!b.cross||!T.deck) return; const N=RULE.crowd[gfx]; C={n:0,over:0,lost:0,sol:0,q:[[],[]],gate:[0,0],hole:[null,null],mend:[0,0],panic:[0,0],held:[0,0],phase:'hold',t0:0,tick:0,slow:.5,bad:[0,0],home:null,burn:0,next:0,sap:[[],[]],cold:0,creak:0,taken:0,near:[0,0],fire:null,msg:{}};
    const sit=Math.round(N*RULE.sit); for(let i=0;i<N-sit;i++){ const k=i%2,u=k&&i%46===23?'c_rider':kind(),s=add(u,0,0,CW.wait,k); s.ca=((i*.618034)%1-.5)*2.7; const j=C.q[k].length; C.q[k].push(s); slot(s,j,pt); if(j>N*.36){ const t=(j-N*.36)/(N*.12); pt[0]+=(k?-1:1)*t*rnd(18,46); pt[1]+=t*rnd(0,14); } [s.x,s.z]=pt; s.y=H(s.x,s.z); s.yaw=Math.atan2(BZ.x[k]-s.x,BZ.z0-s.z)+rnd(-.5,.5); if(u==='c_rider') wag.push({s,k:wag.length%2,x:s.x,z:s.z+3.4,a:s.yaw}); }
    for(let i=0;i<sit;i++){ const[x,z]=BZ.fires[i%BZ.fires.length],a=rnd(6.283),r=rnd(1.5,2.5),s=add(kind(),x+Math.sin(a)*r,z+Math.cos(a)*r,CW.sit,+(x<0)); s.yaw=a+Math.PI; s.cr=i%5?.9:0; s.ca=rnd(-1.2,1.2); }
    for(const b of[0,1]) for(let i=0;i<4;i++){ const s=add('c_bare',BZ.x[b]+(i%2?1:-1)*(BZ.w[b]+rnd(1,1.8)),BZ.z0-rnd(0,3),CW.sapper,b); s.bo=i; C.sap[b].push(s); }
    C.n=N; C.home=GR.filter(g=>!g.side).map(g=>({g,x:g.hx,z:g.hz})); for(const k of[0,1]){ const P=BZ.wag[k]; for(const m of P){ const I=new THREE.InstancedMesh(m.geometry,m.material,8); I.castShadow=I.receiveShadow=true; I.frustumCulled=false; I.count=0; I.userData.k=k; land.add(I); wag.M=(wag.M||[]); wag.M.push(I); } } }
  /* ---------- one person, three or four times a second ---------- */
  function man(s){ const T=.26+.12*s.seed; s.nx=time+T; const b=s.cb,q=C.q[b],w=BZ.w[b],X=BZ.x[b];
    if(s.cw===CW.wait){ const i=s.ci||0; slot(s,i,pt); const d=Math.hypot(pt[0]-s.x,pt[1]-s.z),p=C.panic[b]; pace(s,pt[0]+(p>.4?rnd(-.5,.5)*p:0),pt[1]+(p>.4?rnd(-.4,.4)*p:0),s.sol?3.4:Math.min(s.spd,(d>6?1.5:.7)+p*1.4),T,Math.atan2(X-s.x,BZ.z0-6-s.z)+(s.seed-.5)*.9); return; }
    if(s.cw===CW.on){ const h=C.hole[b]; let v=s.sol?2.7:Math.min(s.spd,1.3+.25*s.seed+C.panic[b]*1.1); if(s.d.h>2) v=1.2; if(h!==null){ const z=BZ.z0-(h+.5)*BZ.bay; if(s.z>z&&s.z-v*T-1.7<z){ if(s.z-z<.9){ s.cw=CW.sink; s.nx=0; return; } pace(s,s.x,s.z,0,T,Math.PI); return; } } if(s.z<BZ.z1-2){ s.cw=CW.over; if(s.sol) C.sol++; else C.over++; } pace(s,X+s.bo*(w-.55),s.z-4,v,T); return; }
    if(s.cw===CW.over){ if(s.z<-176||offField(s)){ s.st='gone'; return; } pace(s,X+2*Math.sin(s.z*.06)+s.bo*(w+.02*(BZ.z1-s.z)),s.z-5,s.sol?2.4:1.35+.3*s.seed,T); return; }
    if(s.cw===CW.sink){ s.sp=s.gv=.3; s.mx=-.35; s.mz=0; s.mov=true; s.wy=0; s.my=s.y>BZ.wat-1.1?-2.2:-.28; s.level=false; if(s.y<BZ.wat-1.9){ s.st='gone'; C.lost++; } return; }
    if(s.cw===CW.sit){ s.sp=s.gv=0; s.mov=false; if(C.phase!=='hold'&&Math.random()<.01+.02*s.seed){ s.cw=CW.wait; s.cr=0; q.push(s); } return; }
    if(s.cw===CW.run){ const a=s.fa??0; if(time>s.fe){ s.cw=CW.wait; q.push(s); s.ci=q.length-1; return; } pace(s,s.x+Math.sin(a)*9,Math.max(s.z+Math.cos(a)*9,BZ.z0+1),3.1,T); return; }
    if(s.cw===CW.sapper){ const h=C.hole[b],e=s.bo%2?1:-1; let x=X+e*(w+.75+.35*(s.bo>1)),z=BZ.z0-1-(s.bo>1)*1.6; if(h!==null) z=BZ.z0-(h+.5)*BZ.bay+(s.bo>1?.9:-.9); const ez=z-s.z,v=Math.min(1.9,Math.abs(ez)/T); s.mz=Math.sign(ez)*v*(Math.abs(ez)>.1); s.mx=clamp((x-s.x)/T,-1,1); const g=Math.max(H(s.x+(Math.abs(s.x-X)<w+.5?e:0),s.z),BZ.wat-.95); s.my=clamp((g-s.y)/T,-3,3); s.mov=true; s.sp=s.gv=v*.7; s.pv=v*4; s.wy=clamp(turnBy(v>.3?(ez>0?0:Math.PI):Math.atan2(X-s.x,.3),s.yaw)/T*.7,-4,4); if(h!==null&&v<.4&&!(s.atk>0)) s.atk=1; return; } }
  /* ---------- the bridges ---------- */
  const fear=(b,v)=>{ C.panic[b]=Math.min(1,C.panic[b]+v); };
  function snap(b,i){ if(C.hole[b]!==null||C.phase==='burn') return; C.hole[b]=i; C.mend[b]=RULE.mend; lay(); const z=BZ.z0-(i+.5)*BZ.bay,x=BZ.x[b],d=Math.hypot(x-P.x,z-P.z); HUD.note('bridge',Math.atan2(x-P.x,z-P.z)); if(Snd.ctx) Snd.noise(0,.7,1400,180,.34*Math.min(1,30/d),'lowpass',1); for(let k=0;k<14;k++) puff(x+rnd(-2,2),0,z+rnd(-1.5,1.5),rnd(-3,3),rnd(2,7),rnd(-3,3),{c:[.16,.12,.09],s:rnd(.08,.25),l:rnd(.6,1.4),a:.95,g:11,k:.4}); for(let k=0;k<12;k++) puff(x+rnd(-2,2),BZ.wat,z+rnd(-2,2),rnd(-1,1),rnd(3,8),rnd(-1,1),{c:[.66,.72,.76],s:rnd(.3,.9),gr:1.2,l:rnd(.5,1.1),a:.6,g:9,k:.6}); for(const s of men) if(s.cw===CW.on&&s.cb===b&&Math.abs(s.z-z)<1.3&&s.st!=='dead'){ s.cw=CW.sink; s.nx=0; } }
  const lay=()=>BZ.lay(C.hole.map(h=>h===null?null:new Set([h,h+1])),C.phase==='burn'?C.burn:0);
  // A shell has burst, whoever fired it.
  function blast(x,y,z,r){ if(!C) return; for(const b of[0,1]){ const on=Math.abs(x-BZ.x[b])<BZ.w[b]+Math.min(2.2,r*.4)&&z<BZ.z0&&z>BZ.z1; if(on&&r>1.8){ snap(b,clamp(Math.floor((BZ.z0-z)/BZ.bay),1,22)); fear(b,.45); } else { const d=Math.hypot(x-BZ.x[b],Math.max(0,z-BZ.z0-4,BZ.z1-z)); if(d<11+r) fear(b,.3); else if(d<26+r) fear(b,.1); } } }
  // What a gun aims at: now and then the bridges, once they are in reach.
  function mark(s){ if(!C||C.phase==='burn'||time<RULE.shot.from||Math.random()>RULE.shot.share+(time-RULE.shot.from)*RULE.shot.more) return null; const b=C.hole[0]!==null?1:C.hole[1]!==null?0:Math.random()<.5?0:1; C.aim??={st:'hold',d:{r:.4,h:1}}; const A=Math.random()<.45?{x:BZ.x[b],z:rnd(BZ.z1+8,BZ.z0-4),y:-.8}:{x:BZ.x[b]+rnd(-9,9),z:BZ.z0+rnd(0,12),y:0}; if(Math.hypot(A.x-s.x,A.z-s.z)>s.d.rng.d+25) return null; return Object.assign({},C.aim,A,{mark:1,side:0}); }
  /* ---------- twice a second: the state of things ---------- */
  function rule(dt){ const t=time; C.near=[0,0]; let scare=0; const foes=[]; for(const s of men){ if(!s.side||!live(s)||s.st==='flee') continue; if(s.z<8&&Math.abs(s.x)<110){ for(const b of[0,1]) if(Q(s,b)<15) C.near[b]++; if(foes.length<70) foes.push(s); } }
    // the crowd runs from Russians who have come through
    if(foes.length) for(let b=0;b<2;b++) for(const s of C.q[b]){ if(s.sol||Math.random()<.4) continue; const f=foes[Math.random()*foes.length|0],ex=s.x-f.x,ez=s.z-f.z; if(ex*ex+ez*ez<150){ s.cw=CW.run; s.fa=Math.atan2(ex,ez-3)+rnd(-.5,.5); s.fe=time+rnd(3,7); scare++; } } if(scare>3) for(const b of[0,1]) fear(b,Math.min(.4,scare*.02));
    for(const b of[0,1]){ C.q[b]=C.q[b].filter(s=>s.cw===CW.wait&&s.st!=='dead'&&s.st!=='gone'); C.q[b].forEach((s,i)=>s.ci=i); const by=P.alive&&kitId!=='apache'&&Q(P,b)<20; C.panic[b]=Math.max(0,C.panic[b]-dt*(by?RULE.calmBy:RULE.calm)); C.bad[b]=C.near[b]>=RULE.hold?C.bad[b]+dt:Math.max(0,C.bad[b]-dt*2); if(C.panic[b]>.55&&C.hole[b]===null&&Math.random()<dt*.5*C.panic[b]){ const on=men.find(s=>s.cw===CW.on&&s.cb===b&&!s.sol&&s.st!=='dead'&&Math.random()<.2); if(on){ on.x+=(on.bo>0?1:-1)*1.2; on.cw=CW.sink; on.nx=0; } }
      if(C.hole[b]!==null){ const n=C.sap[b].filter(s=>live(s)).length; C.mend[b]-=dt*Math.max(.4,n/4)*(C.near[b]>3?.3:1); if(C.mend[b]<=0){ C.hole[b]=null; lay(); if(Math.hypot(P.x-BZ.x[b],P.z-BZ.z0)<90) HUD.note('bridgeok'); } } }
    // the half circle draws in
    if(C.phase==='hold'){ const[a,z,k]=RULE.shrink,f=lerp(1,k,sst(a,z,t)); for(const h of C.home){ h.g.hx=h.x*f; h.g.hz=-26+(h.z+26)*f; } }
    const left=C.q[0].length+C.q[1].length,all=C.over>=C.n*RULE.need;
    if(C.phase==='hold'&&(t>RULE.order.max||t>RULE.order.min&&(left<C.n*.06||all&&army[0].bar<.3))){ C.phase='back'; C.t0=t; C.next=0; HUD.note('over',Math.atan2(-P.x,BZ.z0-P.z)); Snd.horn(147); setTimeout(()=>{ if(C&&mode==='play') Snd.horn(110); },900); }
    if(C.phase==='back'){ if((C.next-=dt)<0){ C.next=3.4; const L=HOT[0].filter(g=>g.on&&g.left>0); L.sort((a,b)=>b.near-a.near); const g=L[0]; if(g&&L.length>1+(t-C.t0<40?2:0)) leave(g); }
      const P1=K.eye&&P.z<BZ.z1-3; if(t-C.t0>RULE.burn||t-C.t0>26&&P1||C.bad[0]>RULE.taken&&C.bad[1]>RULE.taken&&all) light(); }
    if(C.phase!=='burn'&&C.bad[0]>RULE.taken&&C.bad[1]>RULE.taken) end(false,'The bridges were taken.');
    if(C.phase==='hold'&&army[0].bar<=0) end(false,OWN.why());
    if(C.phase==='burn'&&t-C.t0>10) end(all,all?'':'Too few had crossed.'); }
  // A company is told to go: its men join the front of the nearer queue, in step.
  function leave(g){ const b=Math.abs(g.x-BZ.x[0])<Math.abs(g.x-BZ.x[1])?0:1,M=[]; for(const s of g.all) if(live(s)&&s.st!=='flee'&&s.g===g){ s.cw=CW.wait; s.cb=b; s.sol=1; s.ca=((M.length*.618)%1-.5)*1.5; s.g=null; s.row=-1; s.st='hold'; s.far=true; s.nx=0; s.cr=0; s.up=0; s.pitch=s.roll=0; M.push(s); } g.on=false; g.left=0; g.t=1e9; g.all=[]; g.files=g.files.map(()=>[]); C.q[b].unshift(...M); C.q[b].forEach((s,i)=>s.ci=i); sortSides(); }
  function light(){ if(C.phase==='burn') return; C.phase='burn'; C.t0=time; C.burn=.001; HUD.note('burn',Math.atan2(-P.x,BZ.z0-P.z)); for(const b of[0,1]) for(let i=0;i<7;i++) blaze(BZ.x[b]+rnd(-1,1),.1,BZ.z0-4-i*7+rnd(-2,2),rnd(1.5,2.6),.5); plumesDone(); }
  /* ---------- every frame ---------- */
  function step(dt){ wade(dt); if(!C||mode!=='play') return; if((C.slow-=dt)<0){ C.slow+=.5; rule(.5); }
    const sol=C.phase!=='hold'; for(const b of[0,1]){ const q=C.q[b]; if(!q.length||C.hole[b]!==null||C.phase==='burn'||C.near[b]>=RULE.hold) continue; let j=0; while(j<Math.min(q.length,16)-1&&Q(q[j],b)>(q[j].sol?26:8)) j++; const s=q[j],p=C.panic[b]; /* the first who is near enough */ C.gate[b]+=dt*(s.sol?5.5:C.n*.5/RULE.clear*(1-.8*ease(.15,.8,p)))*(s.d.h>2?.35:1); if(C.gate[b]>=1){ C.gate[b]-=1; if(Q(s,b)<(s.sol?26:9)){ q.splice(j,1); s.cw=CW.on; s.bo=s.d.h>2?0:rnd(-1,1); s.nx=0; for(let i=0;i<Math.min(q.length,30);i++) q[i].ci=i; } } }
    if(C.phase==='burn'){ C.burn=Math.min(1,(time-C.t0)/8); if(((C.cold+=dt)>.25)){ C.cold=0; lay(); if(C.burn>.45) T.deck=null; if(C.burn>.4) for(const s of men) if((s.cw===CW.on)&&s.st!=='dead'&&s.z<BZ.z0&&s.z>BZ.z1){ s.cw=CW.over; s.nx=time+.1; } } } }
  // The river is cold, and too deep to walk. Heavy machines stay on the bank: the ice gives, and no plank will carry them.
  function wade(dt){ if(!T.L||T.L.water===undefined||mode!=='play') return; const w=T.L.seaY,y=H(P.x,P.z); if(K.eye){ if(y<w-.45&&P.y<w+.4){ P.y=Math.max(P.y,w-1.15); P.x-=P.vx*dt*.62; P.z-=P.vz*dt*.62; if(P.alive){ P.hp-=dt*9; P.hurtT=0; if(P.hp<=0) damage(1); } } } }
  function keep(ap){ if(ap) return; const lim=-43.5; if(P.z<lim){ P.z=lim; P.sp*=.9; if(C&&time>C.creak){ C.creak=time+14; const b=Math.abs(P.x-BZ.x[0])<Math.abs(P.x-BZ.x[1])?0:1; HUD.note('heavy'); if(Snd.ctx) for(let i=0;i<3;i++) setTimeout(()=>Snd.noise(0,.5,420-i*70,120,.2,'bandpass',5),i*260); if(Math.abs(P.x-BZ.x[b])<6) fear(b,.2); } } }
  const o3=new THREE.Object3D();
  function draw(dt){ if(!C||!wag.M) return; const n=[0,0]; for(const w of wag){ const s=w.s; if(s.st==='gone'||s.st==='dead'&&w.stop===undefined&&(w.stop=1)) continue; if(!w.stop){ const ex=s.x-w.x,ez=s.z-w.z,l=Math.hypot(ex,ez)||1,k=Math.max(0,l-3.5)/l; w.x+=ex*k; w.z+=ez*k; w.a=Math.atan2(ex,ez); } o3.position.set(w.x,H(w.x,w.z),w.z); const u=H(w.x+Math.sin(w.a),w.z+Math.cos(w.a))-H(w.x-Math.sin(w.a),w.z-Math.cos(w.a)); o3.rotation.set(-Math.atan2(u,2),w.a,0,'YXZ'); o3.updateMatrix(); for(const I of wag.M) if(I.userData.k===w.k&&n[w.k]<8) I.setMatrixAt(n[w.k],o3.matrix); n[w.k]++; } for(const I of wag.M){ I.count=Math.min(8,n[I.userData.k]); I.instanceMatrix.needsUpdate=true; } }
  return {start,kinds,man,blast,mark,step,draw,keep,get on(){ return !!C; },get c(){ return C; },get part(){ return C?C.over/C.n:0; },rows(){ return C?[['Across the river',Math.round(C.over/C.n*100)+'%'],['Of your men, across',C.sol]]:[]; }}; })();
LANDS.berezina.keep=CROSS.keep;
