// Closed fronts: what a hedge of pikes or a wall of shields does to whoever stands before it. army.js decides where a company goes, this file how near
// an enemy gets to its front. One set of rules for men near and far, for horses, and for you.
//
// - Polybius (18.29-30): pikes of fourteen cubits, held with both hands, ten cubits of each in front of the man; the points of five ranks stand before
//   the front man, each rank's two cubits shorter, so that one Roman faces ten points. The ranks behind slant theirs over the heads of those in front. Nothing stands
//   against the front of it on level ground; on broken ground, from the flank or from behind it is helpless (18.31-32), and a man who has to drop his pike has only a short sword.
// - Greek hoplites and English housecarls stood with shields touching. Nobody walks through that either, but the fight is at arm's length.
// - Bayonets and ordinary spears hold off horses, not men: see refuse() in ranks.js. Roman maniples fight in looser order and have no entry here.
const HEDGE=(()=>{
  /* ---- plain data ---- */
  // gap, rank: metres between files and ranks. ranks: how many can use their weapons. zone: how far from the front man's toes an enemy is held. reach, atk, cd: a thrust from the ranks.
  const FRONTS={ phalangite:{k:'pike',gap:.95,rank:.95,ranks:5,zone:3.7,reach:4.9,atk:1,cd:1.4},
    hoplite:{k:'wall',gap:.9,rank:1.0,ranks:2,zone:1.75,reach:2.9,atk:.3,cd:1.5},
    huscarl:{k:'wall',gap:1.0,rank:1.1,ranks:1,zone:1.5} };
  const R={ cone:.42,draw:1.55,push:2.3,       // how far to the side a pike can be pointed; how near an enemy is when the pike is dropped; how fast men are pressed back
    wheel:13,about:16,side:{pike:3.5,wall:1.5},inside:3,knife:.7, // nearer than this, lowered pikes cannot wheel, nor face about in time; how much easier a man in the ranks dies to a blow from the side or behind, and with only his short sword; what that sword is worth
    leak:k=>1.3*(1-sm(.25,.75,k)),              // metres a second that a man gets in between the points, for a front this strong
    edge:k=>sm(.12,.5,k) };                    // share of the zone that is left
  const sm=ease,PI=Math.PI; for(const u in UNITS){ const f=FRONTS[UNITS[u].of||u]; if(f) UNITS[u].front=f; } // men of the same kind in other colours too
  let HG=[[],[]]; const list=()=>{ HG[0].length=HG[1].length=0; for(const g of GR) if(g.on&&g.d.front) HG[g.side].push(g); };
  const pike=s=>s.d.front?.k==='pike';
  // Does he keep his place and work his pike, rather than go for someone?
  const keeps=s=>{ const g=s.g; return !!g&&g.on&&s.row>=0&&!s.sw&&inRank(s)&&pike(s); };

  // A man in a wall of shields strikes at who comes within reach ahead of him, and does not step out of it to go after anyone. Once it is broken, or someone is beside or behind him, he fights as he can.
  const shut=(s,q)=>{ const F=s.d.front,g=s.g; if(!F||F.k!=='wall'||!q||!g||!g.on||!(g.front>.3)||s.row<0||s.rush>time||!inRank(s)) return false; const x=q.x-s.x,z=q.z-s.z; return x*Math.sin(g.hd)+z*Math.cos(g.hd)>.5*Math.hypot(x,z); };

  /* ---- how strong is the front? four times a second ---- */
  // For each file, how many of its foremost men stand in their place, face the front and are steady.
  function steady(g){ const F=g.d.front,pt=g.pt||(g.pt=[]),fx=Math.sin(g.hd),fz=Math.cos(g.hd),n=g.files.length; pt.length=n; let all=0;
    for(let c=0;c<n;c++){ const f=g.files[c]; let k=0; for(let r=0;r<F.ranks&&r<f.length;r++){ const s=f[r]; if(s.sw||!inRank(s)||s.st==='balk'||(s.flinch||0)>.55||Math.cos(s.yaw-g.hd)<(F.k==='wall'?.55:.8)) continue; const a=(c-(n-1)/2)*g.cg,b=-r*g.rg,x=g.x+fz*a+fx*b-s.x,z=g.z-fx*a+fz*b-s.z; if(x*x+z*z<1.4) k++; } pt[c]=k/F.ranks; all+=pt[c]; }
    // ground that is not level, haste, and ranks opened by fire all loosen it
    const e=g.hw,m=H(g.x,g.z),bend=Math.abs(H(g.x+fz*e,g.z-fx*e)+H(g.x-fz*e,g.z+fx*e)-2*m); g.ord=clamp(1-.75*(g.open||0)-(g.v>2.1?.25:0)-clamp((bend-.9)*.3,0,.4),.2,1); g.front=all/(n||1)*g.ord; g.eye=Math.min(g.near,g.side&&playerBody()?boxGap(g,P.x,P.z):999); if(g.near<9) breach(g); }
  // A hole of three files or more: every enemy close to it sees it and runs for it, before the men behind have stepped up.
  function breach(g){ const p=g.pt,n=p.length; for(let c=0,w=0;c<=n;c++){ if(c<n&&p[c]<.3){ w++; continue; } if(w>=3){ const a=(c-1-(w-1)/2-(n-1)/2)*g.cg,x=g.x+Math.cos(g.hd)*a,z=g.z-Math.sin(g.hd)*a,r=Math.ceil((w*g.cg/2+6)/GC),i0=gi(x),j0=gi(z); for(let j=j0-r;j<=j0+r;j++) for(let i=i0-r;i<=i0+r;i++){ if(i<0||j<0||i>=GN||j>=GN) continue; for(let k=grid[j*GN+i];k>=0;k=nxt[k]){ const q=men[k]; if(q.side!==g.side&&q.d.h<2&&!q.d.rng&&!(q.rush>time)&&q.seed<.75) q.rush=time+2.4; } } } w=0; } }
  const strong=(g,b)=>{ const p=g.pt; if(!p||!p.length) return 0; const n=p.length,i=clamp(Math.round(b/g.cg+(n-1)/2),0,n-1); return (p[Math.max(0,i-1)]+2*p[i]+p[Math.min(n-1,i+1)])/4*g.ord; };

  /* ---- the man in front of it ---- */
  // Where this point lies before an enemy front: {g,a,k,z} with a metres ahead of it, k its strength there, z how far out it holds. Null if none.
  const hit={g:null,a:0,b:0,k:0,z:0};
  function ahead(side,x,z,more=0){ let best=null; for(const g of HG[1-side]){ const ex=x-g.x,ez=z-g.z,Z=g.d.front.zone+more,m=g.hw+Z+.5; if(ex>m||ex<-m||ez>m||ez<-m) continue; const fx=Math.sin(g.hd),fz=Math.cos(g.hd),a=ex*fx+ez*fz,b=ex*fz-ez*fx; if(a<-.45||a>Z||Math.abs(b)>g.hw+.15) continue; const k=strong(g,b),w=Z*R.edge(k); if(a>=w||best&&w-a<best.z-best.a) continue; best=hit; hit.g=g; hit.a=a; hit.b=b; hit.k=k; hit.z=w; } return best; }
  // Called for every living man and horse once he has taken his step.
  function hold(s,e){ if(!HG[1-s.side].length||s.st==='flee'||s.st==='hurt'||s.d.beast||s.sw) return; const h=ahead(s.side,s.x,s.z); if(!h){ if(s.pk) s.pk=Math.max(0,s.pk-e); return; }
    const g=h.g,fx=Math.sin(g.hd),fz=Math.cos(g.hd); if(s.d.horse&&!s.veer&&h.k>.35&&!s.boss){ s.pk=0; if(s.sp>4&&Math.random()<.35*h.k) hurt(s,2,{dir:g.hd,bx:fx,bz:fz}); if(!live(s)) return; baulk(s,g.hd+(h.b>0?1:-1)*rnd(.2,1.1),rnd(1.8,3)); }
    s.pk=Math.min(h.z,(s.pk||0)+R.leak(h.k)*e); const lim=h.z-s.pk; if(h.a>=lim) return; const d=Math.min(lim-h.a,(s.d.horse?10:R.push)*e); s.x+=fx*d; s.z+=fz*d; s.held=time;
    // he stops at the points instead of treading on the spot
    if(s.far){ const v=s.mx*fx+s.mz*fz; if(v<0){ s.mx-=fx*v; s.mz-=fz*v; s.gv=0; s.pv=0; } } else if(Math.cos(s.yaw-g.hd)<-.3&&s.sp>0) s.sp=0;
    if(!s.atk&&Math.random()<e*.25){ s.atk=1; s.hitAt=time; } } // hacking at the shafts
  // You are held off in the same way, and nothing gets you through while it stands.
  function you(dt){ if(!playerBody()||!K.eye) return; const h=ahead(0,P.x,P.z,.6); if(!h) return; const g=h.g,d=Math.min(h.z-h.a,dt*4.5),fx=Math.sin(g.hd),fz=Math.cos(g.hd),v=P.vx*fx+P.vz*fz; if(h.k<.25) return; P.x+=fx*d; P.z+=fz*d; if(v<0){ P.vx-=fx*v; P.vz-=fz*v; } }
  // A company that has come up against it: how far its first rank stands inside the points, so that the whole of it gives ground.
  function press(g){ const h=ahead(g.side,g.x,g.z); if(!h||h.k<.3) return 0; const c=Math.cos(h.g.hd-g.hd); return c<-.5?h.z-h.a:0; }

  // How much more, or less, a blow does because of all this: s strikes q.
  function bare(s,q){ let k=s.sw?R.knife:1; const F=q.d.front; if(!F) return k; const g=q.g; if(g&&g.on&&q.row>=0){ const x=s.x-q.x,z=s.z-q.z; if((x*Math.sin(g.hd)+z*Math.cos(g.hd))<.3*Math.hypot(x,z)) return k*R.side[F.k]; } return q.sw?k*R.inside:k; }

  /* ---- the men behind the points ---- */
  // Each thrusts at whoever is in front of him and within reach, over the shoulders of those ahead. Never leaves his place for it.
  function thrust(s,e){ const F=s.d.front; if(!F||!F.reach) return; const g=s.g; if(!g||!g.on||s.row<0||s.row>=F.ranks||s.sw||!inRank(s)) return; const pk=F.k==='pike'; if(!pk&&s.row===0) return; s.pcd=(s.pcd??rnd(1))-e;
    let q=s.tg; if(pk&&q&&live(q)&&!q.d.beast){ const d=(q.x-s.x)**2+(q.z-s.z)**2; if(d<R.draw*R.draw&&q.st!=='flee'&&q.side!==s.side){ draw(s); return; } } if(s.pcd>0||s.flinch>.5) return;
    const can=q=>{ const x=q.x-s.x,z=q.z-s.z,d=Math.hypot(x,z); return d<F.reach+(q.d?q.d.r-.42:0)&&d>.9&&Math.abs(turnBy(Math.atan2(x,z),g.hd))<R.cone; };
    if(s.side&&playerBody()&&can(P)&&kitId!=='apache'){ s.pcd=F.cd*rnd(.8,1.5); s.hitAt=time; s.atk=1; stab(s); return; }
    if(g.near>14){ s.pcd=.3; return; } if(!q||q===P||!live(q)||!can(q)){ q=nearFoe(s,3); if(!q||!can(q)){ s.pcd=rnd(.15,.4); return; } }
    s.pcd=F.cd*2*rnd(.75,1.35); s.hitAt=time; s.atk=1; const fx=Math.sin(g.hd),fz=Math.cos(g.hd); q.pk=0; if(q.d.beast){ hurt(q,.6,{dir:g.hd}); return; } shove(q,fx,fz,1.3); q.flinch=Math.max(q.flinch||0,rnd(.12,.42)); if(felled({side:s.side,d:F},q)) hurt(q,1,{dir:g.hd,bx:fx,bz:fz}); if(!s.far&&Math.random()<.12) Snd.clash(s.x,s.z,true); }
  // Someone is inside the points: the pike goes down and the short sword comes out. He does not get it back.
  function draw(s){ s.sw=1; s.pcd=0; s.cd=rnd(.4,1.1); drop(s); }
  // Men with pikes step forward past those who have lost theirs.
  function sort(g){ const n=g.d.front.ranks; if(g.d.front.k!=='pike') return; for(const f of g.files) for(let i=0;i<n&&i<f.length;i++) if(f[i].sw&&f[i].td>2.6) for(let j=i+1;j<f.length;j++) if(!f[j].sw){ const t=f[i]; f[i]=f[j]; f[j]=t; break; } }
  // They march in step.
  function step(s,e){ const g=s.g; if(!keeps(s)&&!(s.d.front&&g&&g.on&&s.row>=0)||Math.abs(s.gv||0)<.3||Math.abs((s.gv||0)-g.v)>.6) return; const d=Math.atan2(Math.sin(g.ph-s.ph),Math.cos(g.ph-s.ph)); s.ph+=d*Math.min(1,e*3); }
  function tick(dt){ list(); for(const k of[0,1]) for(const g of HG[k]) g.ph=((g.ph||0)+(Math.abs(g.v)>.05?6.2832*ANIM.rate(g.v,false,.45)*dt:0))%62.832; }

  /* ---- what it looks like ---- */
  // Which pose: class 0 to 4 for the lowered pikes of that rank, 5 for those behind; down: 0 on the march, 1 when an enemy is near.
  const down=s=>{ const g=s.g; return keeps(s)&&(g.eye??g.near)<(g.con?60:34)?1:0; },cls=s=>clamp(s.row,0,5);
  // Poses for men further away, baked once: for each class two standing, eight walking, six thrusting; then the sword. Rows RAG.HEDGE onwards.
  const EACH=16,SW=6*EACH,ALL=SW+16; let baked=false,mine=null;
  function bake(pose,data,W){ const k=ANIM.kit('phalangite'); for(let c=0;c<6;c++) for(let i=0;i<EACH;i++){ const A=ANIM.base(); A.s=.13+.31*(i%2)+.04*c; A.hl=1; A.rk=c; A.t=i*1.7; if(i>1&&i<10){ A.v=1.1; A.ph=(i-2)/8*2*PI; } else if(i>=10){ A.atk=.03+.97*(i-10)/6; if(c>4) A.atk=0; } pose(k,A,data,(RAG.HEDGE+c*EACH+i)*W*4); }
    for(let i=0;i<16;i++){ const A=ANIM.base(); A.s=.37; A.sw=1; A.t=i*1.7; if(i<2) A.ready=1; else if(i<8){ A.v=i<8?2:1; A.ph=(i-2)/6*2*PI; } else { A.ready=1; A.atk=.03+.97*(i-8)/8; } pose(k,A,data,(RAG.HEDGE+SW+i)*W*4); } ANIM.up(RAG.HEDGE,ALL); }
  function far(s,b){ if(!pike(s)||s.st==='dead'||s.st==='hurt'||s.cr>.7||!s.sw&&!down(s)) return -1; const v=s.gv??s.sp,f=((s.ph/2/PI)%1+1)%1; if(s.sw) return RAG.HEDGE+SW+(b>0&&b<1?8+(b*8|0):Math.abs(v)>.35?2+(f*6|0):s.seed<.5?0:1); return RAG.HEDGE+cls(s)*EACH+(b>0&&b<1&&s.row<5?10+(b*6|0):Math.abs(v)>.35?2+(f*8|0):s.seed<.5?0:1); }
  // Pikes that were let go lie where they fell.
  const DN2=320,dm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.018,.018,5.6,4).rotateX(PI/2),new THREE.MeshStandardMaterial({color:0x6e5334,roughness:.8}),DN2); dm.frustumCulled=false; dm.count=0; scene.add(dm); let di=0; const dM=new THREE.Matrix4(),dQ=new THREE.Quaternion(),dE=new THREE.Euler(0,0,0,'YXZ'),dP=V(0,0,0),d1=V(1,1,1);
  function drop(s){ const y=s.g.hd+rnd(-.9,.9),S=Math.sin(y),C=Math.cos(y),x=s.x+S*1.6,z=s.z+C*1.6,p=(H(x-S*2.6,z-C*2.6)-H(x+S*2.6,z+C*2.6))/5.2; dM.compose(dP.set(x,Math.max(H(x,z),(H(x-S*2.6,z-C*2.6)+H(x+S*2.6,z+C*2.6))/2)+.06,z),dQ.setFromEuler(dE.set(Math.atan(p),y,0)),d1); dm.setMatrixAt(di%DN2,dM); di++; dm.count=Math.min(di,DN2); dm.instanceMatrix.needsUpdate=true; }
  const reset=()=>{ di=0; dm.count=0; HG[0].length=HG[1].length=0; };
  return {FRONTS,rules:R,steady,strong,ahead,hold,you,press,bare,keeps,shut,thrust,sort,step,tick,down,cls,bake,far,reset,pike,draw,get list(){ return HG; }};
})();
