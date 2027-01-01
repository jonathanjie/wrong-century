// Armies that ride and a square that stands: horse archers in parties, their arrow camels, armoured lancers, and the square they ride round.
// Everything here is switched on by fields on the units (role, ride, quiver, charger, supply, herd, guard; see carrhae.js) and on the battle
// (square, drums) or a wave (veil, once). A battle that has none of them is not touched.
//
// A party is about twelve riders in two files behind a guide point that moves like one horse. Modes of a party:
//   ring    canter round the enemy, 76-92 m out, half the parties each way
//   run     curve inwards until about 48 m
//   cross   ride past with the enemy on the left hand and shoot
//   away    wheel outwards to the right and shoot back over the horse's rump
//   fill    ride to the nearest living string of camels; load = wait there while the quivers are filled
//   scatter every man for himself after gunfire, then meet again 100 m out
//   lure    just ahead of a chaser, shooting back;  hem = a tight ring round men who have been cut off
//   guard   ride with the commander (w.guard on the wave); when he falls they join the ring
//   dry     no arrows and no camels: gather at 110 m, then leave the field. They are out of it but not beaten (s.left): each still
//           counts for a little over a third of a man in his army's nerve
const RIDERS=(()=>{
  let on=false,sq=null,parties=[],strings=[],romans=[],faces=[],bows=0,rt=0,heat=60,drumT=0,drumAt=[],faith=.38,veil=null,sortie=null,hemT=0,seen=-9,seenMag=0,fog0=0,hadCamels=false,lost=false,litter=null,ln=0,lc=0,lshown=0;
  const TAU=6.28318,wrap=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI,ang=(x,z)=>Math.atan2(x,z),fit=s=>s.st==='adv'||s.st==='stand'||s.st==='hold';
  const set=(s,x,z,a)=>{ s.x=s.hx=x; s.z=s.hz=z; s.yaw=s.hd=a; },swap=(s,u)=>{ s.u=u; s.d=UNITS[u]; };
  const size=()=>gfx==='high'?1:gfx==='medium'?.65:.35;

  /* ---------- setting out the field (loadBattle, before the crowd is built) ---------- */
  function field(b){
    parties=[]; strings=[]; faces=[]; romans=[]; veil=null; sortie=null; sq=null; rt=0; heat=60; hemT=20; seen=-9; faith=.38; lost=hadCamels=false; drumAt=[]; drumT=1e9; fog0=scene.fog?.density||0; ln=lc=lshown=0; if(litter){ litter.count=0; litter.visible=false; }
    on=!!b.square||men.some(s=>s.d.ride||s.d.supply||s.d.charger); if(!on) return;
    if(b.square) square();
    const by=new Map(); for(const s of men) if(s.side&&!s.boss) (by.get(s.w)||by.set(s.w,[]).get(s.w)).push(s); let id=0;
    for(const[w,L]of by){ const a=(w.a||0)*Math.PI/180,sa=Math.sin(a),ca=Math.cos(a);
      if(L[0].d.ride){ const k=Math.max(1,Math.round(L.length/12)); for(let i=0;i<k;i++){ const m=L.slice(Math.round(i*L.length/k),Math.round((i+1)*L.length/k)),dir=id%2?-1:1,o=(i-(k-1)/2)*.27,A=a+o,r=w.d+3+4*(i%2),p={id,m,w,dir,lane:76+8*(id%3),x:Math.sin(A)*r,z:Math.cos(A)*r,hd:A+dir*1.9,v:0,mode:'ring',t:rnd(1,9),trail:[],C:{x:0,z:0},hab:0,lead:m[0],wav:0,out:0,R:0,gap:1};
          for(let t=0;t<90;t++) p.trail.push({x:p.x-Math.sin(p.hd)*t*.6,z:p.z-Math.cos(p.hd)*t*.6,h:p.hd}); if(w.guard) p.mode='guard'; if(m.length>5) swap(m[1],'harcher_s'+id%4); if(m.length>7&&id%3===0) swap(m[3],'pdrum');
          m.forEach((s,j)=>{ s.pt=p; s.free=1; s.k=j; s.jx=rnd(-.35,.35); s.jz=rnd(-.5,.5); const c=spot(p,s); set(s,clamp(c.x,-LANE(),LANE()),c.z,p.hd); s.qv=s.d.rng?Math.round(rnd(3,s.d.quiver)):undefined; s.bow=undefined; }); parties.push(p); id++; } }
      else if(L[0].d.supply){ hadCamels=true; const n=Math.max(1,Math.round(L.length/4)); for(let i=0;i<n;i++){ const m=L.slice(Math.round(i*L.length/n),Math.round((i+1)*L.length/n)),X=sa*w.d+ca*(i-(n-1)/2)*8.5,Z=ca*w.d-sa*(i-(n-1)/2)*8.5; m.forEach((s,j)=>{ s.free=1; set(s,X+(j-(m.length-1)/2)*1.2+rnd(-.3,.3),Z+(j-(m.length-1)/2)*3.5,a+2.6+rnd(-.35,.35)); }); const d=[]; for(let j=0;j<m.length;j+=2){ const c=m[j],s=soldier('pdriver',1,c.x+Math.sin(c.yaw)*2.7-Math.cos(c.yaw)*.5,c.z+Math.cos(c.yaw)*2.7+Math.sin(c.yaw)*.5,c.yaw+rnd(1.8,3),w); s.free=1; d.push(s); men.push(s); } strings.push({m,d,x:X,z:Z}); } }
      if(w.veil&&w.t<=0){ veil={t:w.veil,m:L,w}; for(const s of L){ s.bare=s.u; swap(s,s.d.of?s.d.of+'_v':s.u+'_v'); } } }
    if(boss?.d.lead) boss.sc=1.1; drumAt=[0,1,2,3].map(i=>{ const a=i*1.57+.5; return[Math.sin(a)*105,Math.cos(a)*105]; });
  }
  const count=cnt=>{ if(on) for(const s of men) if(s.bare) cnt[s.bare]=(cnt[s.bare]||0)+1; };

  /* ---------- the square ---------- */
  function square(){ const A=men.filter(s=>!s.side),of=r=>A.filter(s=>s.d.role===r),F=of('face'),n=F.length,rank=4,cols=Math.max(4,Math.round(n/4/rank)),half=clamp(cols*.625+5,12.5,18),gap=Math.min(1.45,(2*half-9)/cols); sq={half,order:0};
    for(let i=0;i<4;i++){ const h=i*Math.PI/2,m=F.slice(Math.round(i*n/4),Math.round((i+1)*n/4)),sh=Math.sin(h),ch=Math.cos(h); m.forEach((s,j)=>{ const a=((j%cols)-(cols-1)/2)*gap,b=-(j/cols|0)*gap*1.1; set(s,sh*half+ch*a+sh*b,ch*half-sh*a+ch*b,h); s.face=i; }); faces.push({m,cols,gap,x:sh*half,z:ch*half,h}); }
    const C=of('corner'),per=Math.max(1,Math.ceil(C.length/4)); C.forEach((s,i)=>{ const c=i/per|0,j=i%per,a=-Math.PI/4+c*Math.PI/2,r=half*1.25-(j/2|0)*3,o=(j%2?1:-1)*1.25; set(s,Math.sin(a)*r+Math.cos(a)*o,Math.cos(a)*r-Math.sin(a)*o,a); s.near=5; });
    of('core').forEach((s,i)=>{ const a=i*2.4,r=4.6+2.3*((i*.618)%1); set(s,Math.sin(a)*r*1.05,Math.cos(a)*r,a); s.near=3.2; });
    const B=[[-6.6,1.6,.2],[-6.2,-3.2,1.9],[-4.2,-6.6,2.6],[-.4,-7,3.2],[7,4.6,1.2],[6.6,-5.4,-.6],[-7,4.2,.6],[1.9,-7.4,2.9]]; of('beast').forEach((s,i)=>{ const q=B[i%8]; set(s,q[0],q[1],q[2]); s.near=-1; });
    const S={crassus:[-1.4,-2.6,.25],cassius53:[half-6.2,1,1.4],aquila53:[-3.2,-1.2,.1],vexil53:[.6,-4.4,.1]}; let u=0; of('staff').forEach(s=>{ const q=S[s.u]; if(q&&u++<9) set(s,...q); s.near=3; });
    for(let i=0;i<5;i++){ const s=soldier(['legion53_b','legion53_c','romlight_c'][i%3],0,[-5.4,-3.9,-5.9,5.6,4.4][i],[-4.9,-5.6,-1.4,6.4,7][i],i*1.3+2); s.st='hurt'; s.hp=.1; s.out=1; s.lw=0; s.end=1e9; s.cr=1.02; s.fh=s.yaw; s.y=H(s.x,s.z); men.push(s); } }
  const muster4=add=>{ for(const f of faces) add(f.m,f.cols,f.gap,f.x,f.z,f.h,null); };
  // Shields go up by themselves: locked while arrows fall, open again when lancers are near. A change takes two and a half seconds.
  function orders(g){ g.rain=(g.rain||0)*.93; let cat=99; for(const o of GR) if(o.side&&o.on&&o.w?.done&&!o.d.ride) cat=Math.min(cat,o.near+(/back|off/.test(o.cm)?20:0)); const face=ang(g.x,g.z); let mine=99; for(const o of GR) if(o.side&&o.on&&o.w?.done&&!/back|off/.test(o.cm)&&Math.abs(wrap(ang(o.x,o.z)-face))<1) mine=Math.min(mine,o.near);
    const want=mine<32?'open':g.rain>1.1?'lock':g.rain<.35?'open':g.order||'open'; if(want!==(g.order||'open')){ if((g.ot=(g.ot||0)+.25)>2.5){ g.order=want; g.ot=0; } } else g.ot=0; }
  // A face that has been broken is filled up from the strongest one.
  function mend(){ const F=GR.filter(g=>!g.side),n=g=>g.files.reduce((a,f)=>a+f.length,0); if(F.length<2) return; let lo=F[0],hi=F[0]; for(const g of F){ if(n(g)<n(lo)) lo=g; if(n(g)>n(hi)) hi=g; } if(n(hi)<n(lo)*1.35+5||hi.near<8) return; for(let k=0;k<2;k++){ let f=hi.files[0]; for(const e of hi.files) if(e.length>f.length) f=e; const s=f.pop(); if(!s) return; while(lo.files.length<Math.min(8,1+n(lo)/2)) lo.files.push([]); let q=lo.files[0]; for(const e of lo.files) if(e.length<q.length) q=e; s.g=lo; s.row=q.length; s.col=undefined; s.hd=lo.hd; q.push(s); hi.all=hi.all.filter(e=>e!==s); lo.all.push(s); lo.on=true; } }
  const crouch=s=>s.g?.order==='lock'&&s.row>=0&&!s.side&&fit(s)&&s.td>4?(s.row===0?.78:.36):0;
  // does an arrow that reaches this man fell him? If not, his shield sheds it and it lies at his feet
  function fells(s,a){ if(s.d.guard===undefined) return Math.random()<.55-s.d.def*.6; if(s.g&&!s.side) s.g.rain=(s.g.rain||0)+.16; s.nv-=.006; if(Math.random()<.3) s.flinch=Math.max(s.flinch||0,rnd(.1,.3)); if(Math.random()<s.d.guard*(s.g?.order==='lock'?.4:1)*(s.st==='flee'?4:1)) return true; if(Math.random()<.8) stick({x:a.x-a.vx*.02*rnd(.2,2.6)+rnd(-.5,.5),z:a.z-a.vz*.02*rnd(.2,2.6)+rnd(-.5,.5),vx:a.vx+rnd(-14,14),vy:-rnd(8,30),vz:a.vz+rnd(-14,14)}); return false; }

  const dust=()=>{ const c=DUST(),k=rnd(1.05,1.3); return [lerp(c[0],.5,.55)*k,lerp(c[1],.43,.55)*k,lerp(c[2],.33,.55)*k]; }; // dry dust, paler than the ground it comes from
  /* ---------- parties ---------- */
  const spot=(p,s)=>{ const row=s.k>>1,bk=Math.max(0,(row*3.3+(s.k&1?1.2:0)+s.jz)*p.gap),i=Math.min(p.trail.length-2,bk/.6|0),q=p.trail[i]||p,sd=((s.k&1)?1:-1)*1.55*p.gap+s.jx; return{x:q.x+Math.cos(q.h)*sd,z:q.z-Math.sin(q.h)*sd,h:q.h}; };
  const quiv=p=>{ let n=0,q=0; for(const s of p.m) if(s.qv!==undefined&&fit(s)){ n++; q+=s.qv; } return n?q/n:0; };
  const stock=()=>strings.filter(c=>c.m.some(s=>(live(s)||s.st==='wait')&&!s.bolt)),go=(p,m,t)=>{ p.mode=m; p.t=t; };
  function party(p,dt){
    if(!p.w.done||p.gone) return; let n=0,nv=0,far=0; for(const s of p.m) if(fit(s)){ n++; nv+=s.nv; } if(!n){ p.gone=1; return; } nv/=n; p.hurt=(p.hurt||0)*Math.exp(-dt/4)+Math.max(0,(p.n||n)-n); p.n=n;
    if(!fit(p.lead)){ p.lead=p.m.find(fit); p.wav=3; p.m=p.m.filter(s=>s.st!=='dead'); p.m.sort((a,b)=>a.k-b.k).forEach((s,i)=>s.k=i); } p.wav-=dt; p.t-=dt;
    if(p.mode==='scatter'){ p.v=0; if(p.t<0){ let x=0,z=0; for(const s of p.m) if(fit(s)){ x+=s.x; z+=s.z; s.nv=Math.max(s.nv,.82); s.veer=null; } p.x=x/n; p.z=z/n; p.hd=ang(p.x,p.z)+p.dir*1.57; p.trail=Array.from({length:90},(_,t)=>({x:p.x-Math.sin(p.hd)*t*.3,z:p.z-Math.cos(p.hd)*t*.3,h:p.hd})); p.out=100; go(p,n<4?'dry':'ring',rnd(4,7)); } return; }
    if((nv<.6-.07*Math.min(4,p.hab)||p.hurt>1.6+.6*Math.min(4,p.hab))&&p.mode!=='dry'){ p.hab++; p.hurt=0; p.C={x:0,z:0}; go(p,'scatter',rnd(4.5,7)); for(const s of p.m){ s.sa=ang(s.x-P.x,s.z-P.z)+rnd(-.7,.7); s.bow=undefined; } return; }
    const C=p.C,rx=p.x-C.x,rz=p.z-C.z,r=Math.hypot(rx,rz)||1,a=ang(rx,rz),round=(R,d,k=15,m=.9)=>a+d*(1.571+clamp((r-R)/k,-1,1)*m); let hd=p.hd,v=7,turn=.95; const q=quiv(p);
    switch(p.mode){
      case'ring': { const R=p.out||p.lane; if(p.out&&(p.out-=dt*3)<p.lane) p.out=0; hd=round(R,p.dir); if(q<=2&&p.t>0&&p.t<5&&!stock().length&&q>0) p.t=0; if(q<=2&&stock().length&&strings[0].m[0].w.done) go(p,'fill',60); else if(q<.4&&!p.out&&!stock().length){ go(p,'dry',rnd(6,10)); } else if(p.t<0&&!p.out&&q>.3){ go(p,'run',9); } break; }
      case'run': hd=a+p.dir*(1.571+.95); v=10; turn=1.1; if(r<51||p.t<0) go(p,'cross',rnd(4.2,5.6)); break;
      case'cross': hd=round(46,1,12,.7); v=8.5; turn=1.25; if(p.t<0) go(p,'away',6); break;
      case'away': hd=a+.45; v=10; turn=1.0; if(r>p.lane-3||p.t<0) go(p,'ring',rnd(9,14)); break;
      case'fill': { const S=stock(); if(!S.length){ go(p,'ring',3); break; } let b=S[0]; for(const c of S) if(Math.hypot(c.x-p.x,c.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)) b=c; p.S=b; const ca=ang(b.x,b.z),A=ang(p.x,p.z),e=wrap(ca-A),l=Math.hypot(b.x-p.x,b.z-p.z); v=8; if(l<8) go(p,'load',6.5); else if(Math.abs(e)>.34&&l>34) hd=A+Math.sign(e)*(1.571+clamp((Math.hypot(p.x,p.z)-103)/12,-1,1)*.9); else { hd=ang(b.x-p.x,b.z-p.z); turn=1.6; } break; }
      case'load': v=0; if(p.t<0){ const k=Math.min(1,stock().length/Math.max(1,strings.length)); for(const s of p.m) if(s.qv!==undefined&&fit(s)) s.qv=Math.max(s.qv,Math.round(s.d.quiver*k*rnd(.75,1))); p.hd=ang(p.x,p.z)+p.dir*1.9; go(p,'ring',rnd(4,9)); } break;
      case'dry': { const A=ang(p.x,p.z),R=Math.hypot(p.x,p.z); v=p.t>0?5:6.5; hd=p.t>0?A+p.dir*(1.571+clamp((R-110)/15,-1,1)*.9):A; break; }
      case'lure': { const T=sortie?.m.filter(fit)||[]; let g=99; for(const s of T) g=Math.min(g,Math.hypot(s.x-p.x,s.z-p.z)); v=clamp(9+(24-g)*.45,5.5,12); hd=ang(-112-p.x,92-p.z); turn=1.3; if(!T.length||sortie.hem||sortie.end||time-sortie.t>45) go(p,'ring',5); break; }
      case'guard': { if(!boss||!fit(boss)){ go(p,'ring',3); break; } const tx=boss.x-Math.sin(boss.yaw)*7-p.x,tz=boss.z-Math.cos(boss.yaw)*7-p.z,l=Math.hypot(tx,tz); v=l<4?0:clamp(l*.7,2,10); hd=l<6?boss.yaw:ang(tx,tz); turn=1.6; break; }
      case'hem': hd=round(p.R,1,9,.8); v=9; turn=1.5; if(p.t<0||q<.5){ p.C={x:0,z:0}; p.out=r>60?108:0; go(p,q<=2?'ring':'away',3); } break; }
    // nobody rides up to a man with a gun, or to a tank
    if(P.alive&&mode==='play'&&kitId!=='apache'&&p.mode!=='load'){ const ex=p.x-P.x,ez=p.z-P.z,e=Math.hypot(ex,ez),D=kitId==='tank'?40:22; if(e<D){ hd=ang(ex,ez)+.3; v=Math.max(v,10); turn=1.6; if(p.mode==='fill'&&e<14) go(p,'ring',4); } }
    for(const o of parties) if(o!==p&&o.v>3&&!o.gone){ const ex=o.x-p.x,ez=o.z-p.z,e=Math.hypot(ex,ez); if(e<13&&wrap(ang(ex,ez)-p.hd)>-1.2&&wrap(ang(ex,ez)-p.hd)<1.2){ hd-=.45*(1-e/13); } } // two parties that meet pass left hand to left hand
    for(const g of GR) if(g.side&&g.on&&g.w?.done){ const ex=g.x-p.x,ez=g.z-p.z,e=Math.hypot(ex,ez),D=8+g.files.length*1.2; if(e<D){ hd+=wrap(ang(ex,ez)-p.hd)>0?-.9*(1-e/D)-.25:.9*(1-e/D)+.25; } } // and keeps clear of the lancers
    if(p.wav>0) v*=.45; const L=LANE()-4; if(Math.abs(p.x)>L||p.z<-L||p.z>L){ if(p.mode!=='dry') hd=ang(-p.x,-p.z); }
    p.hd+=clamp(wrap(hd-p.hd),-turn*dt,turn*dt); p.v=lerp(p.v,v,1-Math.exp(-dt*1.6)); p.gap=lerp(p.gap,kitId==='apache'&&Math.hypot(P.x-p.x,P.z-p.z)<60?1.7:1,dt); p.x+=Math.sin(p.hd)*p.v*dt; p.z+=Math.cos(p.hd)*p.v*dt;
    const t0=p.trail[0]; if(Math.hypot(p.x-t0.x,p.z-t0.z)>=.6){ p.trail.unshift({x:p.x,z:p.z,h:p.hd}); if(p.trail.length>92) p.trail.pop(); }
    if(p.mode==='dry'&&p.t<0) for(const s of p.m) if(fit(s)&&Math.hypot(s.x,s.z)>146){ s.st='gone'; s.left=1; }
    // dust: it hangs behind the horses and hides what is beyond them
    const k=size(); p.du=(p.du||0)+dt*n*p.v*.1*k*(p.mode==='hem'||p.mode==='lure'?2.2:1); while(p.du>1){ p.du--; const s=p.m[Math.random()*p.m.length|0]; if(!fit(s)||s.sp<3) continue; puff(s.x-Math.sin(s.yaw)*rnd(.6,1.8)+rnd(-.6,.6),s.y+rnd(.15,.5),s.z-Math.cos(s.yaw)*rnd(.6,1.8)+rnd(-.6,.6),Math.sin(s.yaw)*rnd(.4,1.6)+.5,rnd(.25,.75),Math.cos(s.yaw)*rnd(.4,1.6),{c:dust(),s:rnd(1,1.9)/Math.sqrt(k),gr:rnd(1.4,2.4),l:rnd(4,8),a:.4,k:.8}); }
  }

  /* ---------- one rider ---------- */
  // What a man in a party thinks, instead of think(): he keeps with the party and picks the thick of the enemy, not one man.
  function mind(s){ const p=s.pt; if(army[1].broke||s.nv<=.02&&p.hab>4){ if(s.st!=='flee'){ s.st='flee'; s.bow=undefined; s.fh=ang(s.x-P.x*.4,s.z-P.z*.4)+rnd(-.3,.3); if(!s.ran){ s.ran=1; stats.fled++; } } return; }
    if(s.st==='flee'||s.st==='pause') return; s.st='adv'; s.nv=clamp(s.nv+.05*s.disc,0,1); s.tp=false; s.pd=Math.hypot(P.x-s.x,P.z-s.z);
    const out=Math.max(Math.abs(P.x),Math.abs(P.z))>(sq?.half||15)+6||!playerBody(),hem=p.mode==='hem'&&p.onP; if(P.alive&&mode==='play'&&s.pd<62&&(time-seen<5||out)&&s.seed<(hem?.4:(out?.22:.125)*Math.min(1,70/(bows||1)))){ s.tp=true; s.td=s.pd; s.tg=P; return; }
    let b=null,bd=1e9; const pool=p.mode==='lure'||p.mode==='hem'&&!p.onP?sortie?.m.filter(fit)||[]:romans; for(let i=0;i<6&&pool.length;i++){ const q=pool[Math.random()*pool.length|0],e=(q.x-s.x)**2+(q.z-s.z)**2; if(e<bd&&live(q)){ bd=e; b=q; } } if(b){ const w=pool===romans?5:1.8; s.tg={x:b.x+rnd(-w,w),z:b.z+rnd(-w,w),y:b.y,d:b.d}; s.td=Math.sqrt(bd); } else { s.tg=null; s.td=99; } }
  // steer() asks here first. Returns true when it has set where he looks (SF) and how fast he goes (SV).
  function ride(s,T,dt){
    if(s.d.lead){ const r=Math.hypot(s.x,s.z),near=playerBody()&&Math.hypot(P.x-s.x,P.z-s.z)<24; if(s.st!=='adv'||near||(time+2)%15<5) return false; SF=ang(s.x,s.z)+1.571+clamp((r-62)/12,-1,1)*.9; SV=5.4; return true; } // the commander canters round his enemy and draws rein now and then to shoot
    if(s.d.meek){ if(s.bolt){ SF=s.fh; SV=s.spd*1.5; if(Math.hypot(s.x,s.z)>140) s.st='gone'; } else { SF=s.hd; SV=0; } return true; }
    const p=s.pt; if(!p||!fit(s)) return false;
    if(p.mode==='scatter'){ SF=s.sa; if(Math.hypot(s.x,s.z)>118) SF=ang(s.x,s.z)+p.dir*1.7; SV=s.spd*1.08; s.bow=undefined; return true; }
    if(p.mode==='load'){ const c=p.S.m[s.k%p.S.m.length],A=s.seed*TAU,x=c.x+Math.sin(A)*(2.6+2*s.seed)-s.x,z=c.z+Math.cos(A)*(2.6+2*s.seed)-s.z,l=Math.hypot(x,z); s.bow=undefined; if(l>1.4){ SF=ang(x,z); SV=Math.min(6,l*1.2); } else { SF=ang(c.x-s.x,c.z-s.z); SV=0; } return true; }
    const c=spot(p,s),x=c.x-s.x,z=c.z-s.z,l=Math.hypot(x,z),al=x*Math.sin(c.h)+z*Math.cos(c.h); if(l>16){ SF=ang(x,z); SV=s.spd*1.15; } else { SF=ang(x+Math.sin(c.h)*7,z+Math.cos(c.h)*7); SV=clamp(p.v+al*.7,0,12.5); }
    // the shot: to the left hand or back over the rump, never across the horse's neck
    let bow; if(T&&s.qv>0&&(p.mode==='cross'||p.mode==='hem'||p.mode==='away'&&p.t>2||p.mode==='lure'||p.mode==='run'&&p.dir>0&&p.t<5)){ const e=ang(T.x-s.x,T.z-s.z)-s.yaw,w=((e%TAU)+TAU)%TAU; if(w>.35&&w<3.9&&s.td<s.d.rng.d) bow=Math.min(w,2.7); } if(bow===undefined) s.rcd=Math.max(s.rcd,.45); s.bow=bow; return true; }

  /* ---------- lancers ---------- */
  // stepRanks asks how fast a body of armoured horse goes: a walk, a trot from 50 m, twelve seconds at the shields, then back to form up again.
  function pace(g,v,near,con){ const turnAbout=()=>{ const n=g.files.reduce((m,f)=>Math.max(m,f.length),0)-1,fx=Math.sin(g.hd),fz=Math.cos(g.hd); g.x-=fx*n*g.rg; g.z-=fz*n*g.rg; g.hd+=Math.PI; for(const f of g.files){ f.reverse(); f.forEach((s,i)=>{ s.row=i; s.hd=g.hd; }); } g.files.reverse(); };
    if(veil&&g.w===veil.w) return 0; g.cm??='walk'; if(g.cm==='off') return 6; if(g.cm==='back'){ if(near>58||(g.ct-=.25)<0){ turnAbout(); g.cm='walk'; g.ct=rnd(2,5); return 0; } return 5.2; } if(g.ct>0&&g.cm==='walk'){ g.ct-=.25; return 0; }
    if(near<5.5){ if(g.cm!=='press'){ g.cm='press'; g.ct=12; } } if(g.cm==='press'){ if((g.ct-=.25)<0){ turnAbout(); g.tries=(g.tries||0)+1; g.cm=g.tries>1&&spent()?'off':'back'; g.ct=16; return 5.2; } return Math.min(v,1.6); }
    return Math.min(v,near>50?2.6:near>9?4.7:2.6); }
  // No archers left to help them: the lancers try the shields once more or twice, then ride off the field as well.
  const spent=()=>hadCamels&&parties.length>0&&!parties.some(p=>!p.gone&&p.mode!=='dry'&&p.mode!=='guard');
  // At a steady face he stops a lance's length away and thrusts. He rides in only where shields are locked down or the ranks are thin.
  function lancer(s,T,dd){ const g=s.g,q=T===P?null:T; if(g?.cm==='back'||g?.cm==='off') return; const soft=!q||q.d.h>2||q.st==='flee'||q.st==='balk'||q.g?.order==='lock'||q.g&&q.g.on&&q.g.files[q.col]?.length<2; if(!soft&&dd<8) SV=Math.min(SV,dd<s.d.reach*.95?0:Math.max(1.4,(dd-3)*1.1)); else SV=Math.min(SV,6); }

  /* ---------- the field as a whole ---------- */
  function unveil(){ for(const s of veil.m){ if(s.st==='dead') continue; timers.push({t:rnd(0,1.6),f:()=>{ if(s.st==='dead'||!s.bare) return; swap(s,s.bare); for(let i=0;i<4;i++) puff(s.x+rnd(-.7,.7),s.y+rnd(.4,1.8),s.z+rnd(-.9,.9),rnd(-.6,.6),rnd(-.4,.4),rnd(-.6,.6),{c:[.3,.22,.14],s:.5,gr:.9,l:rnd(.5,1.1),a:.5,g:1.5}); } }); } veil=null; beat(0); }
  // drums from several sides at once: a low hide boom with loose bronze bells, no steady time
  function beat(one){ for(const[i,[x,z]]of drumAt.entries()) if(!one||i===one-1) for(let k=0,t=rnd(.5);k<(one?3:5);k++,t+=rnd(.28,.75)) Snd.drum?.(t,x,z); }
  function call(w){ if(!on||!battle.drums) return false; beat(1+Math.floor(((w.a||0)+405)%360/90)%4); return true; }
  const fled=s=>{ if(!s.d.herd||s.bolt||!live(s)) return; if(s.nv<.55||s.flinch>.3){ s.bolt=1; s.fh=ang(s.x-P.x,s.z-P.z)+rnd(-.5,.5); if(Math.cos(s.fh-ang(s.x,s.z))<.1) s.fh=ang(s.x,s.z)+rnd(-.6,.6); } };
  function out(){ // Publius rides out after a party that seems to run, and is led away
    if(!sortie){ if(!sq||time<74||time>110) return; const m=men.filter(s=>s.d.role==='corner'&&fit(s)); if(m.length<7){ sortie={m:[],end:1}; return; } let b=null,bd=1e9; for(const p of parties) if(!p.gone&&p.w.done&&/ring|away|cross/.test(p.mode)&&quiv(p)>1){ const e=Math.hypot(p.x+62,p.z-45); if(e<bd){ bd=e; b=p; } } if(!b||bd>50) return; sortie={m,p:b,t:time}; go(b,'lure',60); for(const s of m){ s.sortie=1; s.near=400; } Snd.horn?.(165); return; }
    if(sortie.end) return; const m=sortie.m.filter(s=>live(s)); let x=0,z=0; for(const s of m){ x+=s.x; z+=s.z; } x/=m.length||1; z/=m.length||1;
    if(!sortie.hem&&m.length&&(Math.hypot(x,z)>72||time-sortie.t>28)){ sortie.hem=time; sortie.c={x,z}; sortie.m.forEach((s,i)=>{ s.sortie=2; const a=i*2.4,r=1.6+Math.sqrt(i)*1.5; s.near=6; s.home=[s.hx,s.hz]; s.hx=x+Math.sin(a)*r; s.hz=z+Math.cos(a)*r; s.hd=a; }); parties.filter(p=>!p.gone&&p.w.done&&(p.mode==='ring'||p===sortie.p)&&quiv(p)>1).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,3).forEach((p,i)=>{ p.C=sortie.c; p.R=30+i*6; p.onP=0; go(p,'hem',rnd(26,34)); }); }
    if(sortie.hem&&(m.length<3||time-sortie.hem>36)){ sortie.end=1; for(const p of parties) if(p.C===sortie.c){ p.C={x:0,z:0}; go(p,'ring',5); p.out=100; } for(const s of m){ s.sortie=0; if(s.home){ [s.hx,s.hz]=s.home; s.hd=ang(s.hx,s.hz); } s.near=5; } } }
  function step(dt){ if(!on) return; stuck(); if(mode!=='play'&&!parties.length) return;
    if(P.mag<seenMag||P.ads>.5) seen=time; seenMag=P.mag; if((rt-=dt)<0){ rt=.4; romans=men.filter(s=>!s.side&&live(s)&&!s.sortie); bows=men.reduce((n,s)=>n+(s.pt&&live(s)?1:0),0); for(const c of strings) for(const s of[...c.m,...c.d]) fled(s);
      for(const g of GR) if(g.cm==='off') for(const s of g.all) if(live(s)&&s.st!=='flee'&&Math.hypot(s.x,s.z)>140){ s.st='gone'; s.left=1; }
      if(spent()) faith=Math.max(.08,faith-.0035); out(); const ok=stock(); if(hadCamels&&!lost&&strings[0].m[0].w.done&&!ok.length){ lost=true; for(const p of parties) for(const s of p.m) s.nv-=.06; for(const w of waves) if(!w.done&&!w.guard&&UNITS[w.u].ride){ w.done=true; for(const s of men) if(s.w===w){ s.st='gone'; s.left=1; } } // no arrows, no second day's ride. What is left is the armoured horse, all of it, now
        let k=0; for(const w of waves) if(!w.done&&(UNITS[w.u].charger||w.guard)){ w.t=Math.min(w.t,time+7+k*9); if(!w.guard) k++; } }
      if((hemT-=.4)<0&&P.alive&&mode==='play'&&kitId!=='apache'&&kitId!=='tank'&&Math.hypot(P.x,P.z)>42&&!parties.some(p=>p.onP&&p.mode==='hem')){ const p=parties.filter(p=>!p.gone&&p.w.done&&p.mode==='ring'&&quiv(p)>2).sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z))[0]; if(p&&Math.hypot(p.x-P.x,p.z-P.z)<70){ p.C=P; p.R=33; p.onP=1; go(p,'hem',rnd(9,13)); hemT=16; } }
      if(sq){ for(const g of GR) if(!g.side) orders(g); mend(); } if(fog0&&scene.fog){ let k=0; for(const p of parties) if(p.w.done&&!p.gone) k+=p.m.length; scene.fog.density=lerp(scene.fog.density,fog0*(1+.75*Math.min(1,k/130)),.03); } }
    if(mode==='play'||time>0) for(const p of parties) party(p,dt); if(veil&&veil.w.done&&(veil.t-=dt)<0&&mode==='play') unveil();
    if(drumT>1e8&&mode==='play'&&battle.drums) drumT=26; if((drumT-=dt)<0){ drumT=rnd(13,24); if(men.some(s=>s.side&&live(s)&&s.st!=='flee')) beat(1+(Math.random()*4|0)); }
    if(sq&&(heat-=dt)<0){ heat=60; const w=men.filter(s=>s.d.role==='beast'&&live(s)).length; for(const s of men) if(!s.side&&live(s)) s.nv=clamp(s.nv+(w>2?.04:-.09),0,1); } }

  /* ---------- arrows that stay where they fell: nine hundred, the oldest taken first ---------- */
  function stick(a){ if(!on) return false; litter??=(()=>{ const g=new THREE.CylinderGeometry(.011,.011,.72,4).rotateX(1.5708),f=new THREE.BoxGeometry(.042,.006,.13),m=f.clone().rotateZ(1.5708),P=[],C=[],N2=[]; for(const[q,z,c]of[[g,0,[.3,.2,.1]],[f,-.3,[.62,.12,.07]],[m,-.3,[.75,.68,.55]]]){ const e=q.toNonIndexed().translate(0,0,z-.2); P.push(...e.attributes.position.array); N2.push(...e.attributes.normal.array); for(let i=0;i<e.attributes.position.count;i++) C.push(...c); } const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(N2,3)); G.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); const M=new THREE.InstancedMesh(G,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),900); M.frustumCulled=false; M.count=0; scene.add(M); return M; })();
    tv.set(a.vx,a.vy,a.vz).normalize(); tv.y=Math.min(tv.y,-.3); tv.normalize(); q4.setFromUnitVectors(zA,tv); m4.compose(tmpP.set(a.x,H(a.x,a.z)+.1,a.z),q4,ts.set(1,1,1)); litter.setMatrixAt(ln,m4); ln=(ln+1)%900; lc=Math.min(900,lc+1); return true; }
  function stuck(){ if(!litter) return; litter.visible=lc>0; litter.count=lc; if(lshown!==ln){ lshown=ln; litter.instanceMatrix.needsUpdate=true; } }
  return {field,count,muster:muster4,step,mind,ride,pace,lancer,crouch,fells,stick,call,get on(){ return on; },get faith(){ return faith; },get square(){ return !!sq; },get parties(){ return parties; },get strings(){ return strings; },get litter(){ return lc; },get sortie(){ return sortie; }};
})();
