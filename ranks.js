// How a crowd of soldiers holds together: ranks and files, walls and bodies in the way, shoving, shying horses, the wounded, routs.
// game.js decides what one man wants (fight, hold, cower, run). This file decides where that puts him among the others.

/* ---------- things in the way ---------- */
// Walls, baskets and rocks from T.solid as upright drums {x,z,r,top}, filed by 2 m square. Low ones can be climbed.
let OB=new Map(),BIN=new Map(); const OC=2,oKey=(x,z)=>(Math.floor(x/OC)+500)*1000+Math.floor(z/OC)+500;
const rockSize={};
function layObstacles(){ OB=new Map(); binSolids(); for(const o of T.solid||[]){ let r,top;
    if(o.k==='rock'){ const e=rockSize[o.m]??=(()=>{ const p=model(o.m).p; let w=0,h=0,n=0; for(let i=0;i<p.length;i+=3){ h=Math.max(h,p[i+1]); w+=p[i]*p[i]+p[i+2]*p[i+2]; n++; } return {r:Math.sqrt(w/n)*1.15,h}; })(); r=e.r*o.s; top=o.y+e.h*o.s; }
    else if(o.k==='drum'){ r=o.r; top=o.y+o.h/2; } else { r=(o.x2+o.z2)/2; top=o.y+o.y2; }
    if(top-H(o.x,o.z)<.28) continue; const b={x:o.x,z:o.z,r,top},m=r+.9; for(let i=Math.floor((o.x-m)/OC);i<=Math.floor((o.x+m)/OC);i++) for(let j=Math.floor((o.z-m)/OC);j<=Math.floor((o.z+m)/OC);j++){ const k=(i+500)*1000+j+500; (OB.get(k)||OB.set(k,[]).get(k)).push(b); } } }
// Keeps a man out of a wall, or lets him climb it if it is low. Returns how high off the ground he stands.
function climb(s,dt,v){ const c=OB.get(oKey(s.x,s.z)); let want=0; if(c&&s.d.h<4) for(const o of c){ let ex=s.x-o.x,ez=s.z-o.z; const R=o.r+s.d.r*.8,l2=ex*ex+ez*ez; if(l2>R*R) continue; const l=Math.sqrt(l2)||.01,h=o.top-H(s.x,s.z),up=s.up||0; if(h<.25) continue; if(up>h-.3){ want=Math.max(want,h); continue; }
      const into=-(ex*Math.sin(s.yaw)+ez*Math.cos(s.yaw))/l; if(v>.3&&into>.35&&h<(s.d.h>2?.6:1.5)) want=Math.max(want,h);
      const k=(R-l)/l,side=s.seed<.5?1:-1; s.x+=ex*k; s.z+=ez*k; if(h>1.5||s.d.h>2){ s.x+=ez/l*side*dt*1.6; s.z-=ex/l*side*dt*1.6; } } // too tall: feel the way round
  const up=s.up||0; s.up=want>up?Math.min(want,up+dt*(want<.55?3:1.35)):Math.max(want,up-dt*3.6); return s.up; }
// What a bullet meets first: a wall, or nothing.
// Solids are filed by squares of eight metres and only the squares the line passes through are searched, so a wood costs no more than a wall.
const BC=8,wideOf=b=>b.k==='drum'?b.r:b.k==='rock'?(rockSize[b.m]?.r||.5)*b.s:(b.x2+b.z2)/2;
function binSolids(){ BIN=new Map(); for(const b of T.solid||[]){ if(b.thin) continue; const m=b.k==='rock'?2.5*b.s:wideOf(b); for(let i=Math.floor((b.x-m)/BC);i<=Math.floor((b.x+m)/BC);i++) for(let j=Math.floor((b.z-m)/BC);j<=Math.floor((b.z+m)/BC);j++){ const k=i*4096+j; (BIN.get(k)||BIN.set(k,[]).get(k)).push(b); } } }
function raySolid(o,d,max){ let best=max,hit=null,i=Math.floor(o.x/BC),j=Math.floor(o.z/BC),t0=0; const si=d.x>0?1:-1,sj=d.z>0?1:-1,ti=Math.abs(BC/(d.x||1e-9)),tj=Math.abs(BC/(d.z||1e-9)); let ni=((i+(d.x>0?1:0))*BC-o.x)/(d.x||1e-9*si),nj=((j+(d.z>0?1:0))*BC-o.z)/(d.z||1e-9*sj);
  for(let n=0;n<90&&t0<=best;n++){ const c=BIN.get(i*4096+j); if(ni<nj){ t0=ni; ni+=ti; i+=si; } else { t0=nj; nj+=tj; j+=sj; } if(c) for(const b of c){ const r=wideOf(b),dx=b.x-o.x,dz=b.z-o.z,f=d.x*d.x+d.z*d.z; if(f<1e-4) continue; const t=(dx*d.x+dz*d.z)/f; if(t<.3||t-r>best) continue; const ex=o.x+d.x*t-b.x,ez=o.z+d.z*t-b.z,e=ex*ex+ez*ez; if(e>r*r) continue; const tt=Math.max(.2,t-Math.sqrt((r*r-e)/f)),y=o.y+d.y*tt,top=b.k==='drum'?b.y+b.h/2:b.k==='rock'?b.y+(rockSize[b.m]?.h||.5)*b.s*.9:b.y+b.y2; if(y>top||tt>=best) continue; best=tt; hit=b; } } return {t:best,b:hit}; }
// Is this point inside something tall? For missiles in a wood (fields with `dense`).
function inTrunk(x,y,z,m=0){ const c=OB.get(oKey(x,z)); if(c) for(const o of c) if(y<o.top&&(x-o.x)**2+(z-o.z)**2<(o.r+m)**2) return true; return false; }

// The fallen, as a coarse map of half-metre squares, so the living can step round them.
const DN=600,DC=.5,lain=new Uint8Array(DN*DN); let lainT=0;
const dAt=(x,z)=>{ const i=(x/DC|0)+DN/2,j=(z/DC|0)+DN/2; return i<1||j<1||i>=DN-1||j>=DN-1?0:lain[j*DN+i]; };
function mapFallen(dt){ if((lainT-=dt)>0) return; lainT=.4; lain.fill(0); for(const s of men) if(s.st==='dead'){ const i=(s.x/DC|0)+DN/2,j=(s.z/DC|0)+DN/2,n=s.d.h>2?2:1; if(i<3||j<3||i>=DN-3||j>=DN-3) continue; for(let a=-n;a<=n;a++) for(let b=-n;b<=n;b++) lain[(j+a)*DN+i+b]=n; } }
// Riders and men with a short detour take the gap in a wall. The rest climb.
function gate(s,tx,tz){ const far=s.d.h>2?99:3+4*s.seed; if(s.d.h>4) return null;
  if(T.kind==='pass'){ if((s.z+9)*(tz+9)>=0||Math.abs(s.z+9)>22) return null; const x=clamp(s.x,.4,5.6); return Math.abs(s.x-x)<far&&Math.abs(s.x-x)>.05?{x,z:s.z>-9?-9.6:-8.4}:null; }
  if(T.kind==='redoubt'){ const In=(x,z)=>(x*.62)**2+(z+10)**2<462; if(s.z<0||tz<0||In(s.x,s.z)===In(tx,tz)||Math.hypot(s.x,s.z-11)>34) return null; const x=clamp(s.x,-4.6,4.6); return Math.abs(s.x-x)<far&&Math.abs(s.x-x)>.05?{x,z:In(s.x,s.z)?12.5:10}:null; }
  return null; }

/* ---------- ranks and files ---------- */
// A company keeps its front rank on a moving line. Files close up from behind when a man falls, and the line draws in as it thins.
let GR=[];
function muster(){ GR=[]; layObstacles(); lainT=0;
  const add=(L,cols,gap,x,z,hd,w)=>{ if(L.length<5||L[0].d.gun||L[0].d.h>4) return; cols=Math.min(cols,L.length); L.filter(s=>s.d.s?.weapon==='flagpike').forEach((s,k)=>{ const i=L.indexOf(s),j=Math.min(L.length-1,(L.length>cols*1.6?cols:0)+(cols>>1)+(k%2?-1:1)*(k+1>>1)*Math.max(2,cols/6|0)),o=L[j]; if(!o||i===j||o.d.s.weapon==='flagpike') return; L[i]=o; L[j]=s; for(const a of['x','z','hx','hz']) [s[a],o[a]]=[o[a],s[a]]; }); // the colours go to the middle of the second rank
    const g={files:Array.from({length:Math.min(cols,L.length)},()=>[]),n:L.length,gap,cg:gap,rg:gap*1.15,x,z,hd,v:0,w,side:L[0].side,d:UNITS[L[0].d.of]||L[0].d,t:rnd(.25),on:true,inC:0,halt:0,near:99,run:0,heave:rnd(2,4),all:L}; L.forEach((s,i)=>{ s.g=g; s.jx=rnd(-.13,.13); s.jz=rnd(-.16,.16); const f=g.files[i%g.files.length]; s.row=f.length; f.push(s); });
    if(g.d.h<2&&L.length>18) for(let k=0,n=Math.max(1,Math.round(L.length/45));k<n;k++){ const f=g.files[Math.round((k+.5)/n*(g.files.length-1))]; f[0].off=1; f[0].disc=Math.min(1.12,f[0].disc*1.25); f[0].hp+=.5; } GR.push(g); };
  const gapOf=d=>d.h>4?7:d.h>2.3?2.3:1.25; let i=0; const mine=men.filter(s=>!s.side);
  if(mine.length&&!(battle.id==='cannae'||battle.waves.some(w=>w.ring))) for(const a of battle.allies){ const L=mine.slice(i,i+allyN(a,SCALE())); i+=L.length; if(L.length) add(L,a.w,a.gap||gapOf(L[0].d),...allyAt(battle,a),0,null); }
  const by=new Map(); for(const s of men) if(s.side&&!s.boss) (by.get(s.w)||by.set(s.w,[]).get(s.w)).push(s);
  for(const w of[...by.keys()]) if(w.amb) by.delete(w); // men in ambush keep no ranks: column.js
  for(const[w,L]of by){ if(w.ring) continue; const a=(w.a||0)*Math.PI/180; add(L,w.w||20,w.gap||gapOf(L[0].d),Math.sin(a)*w.d,Math.cos(a)*w.d,a+Math.PI,w); } }
const inRank=s=>s.st==='adv'||s.st==='hold'||s.st==='stand';
function stepRanks(dt){ mapFallen(dt); for(const g of GR){
    if(g.w&&!g.w.done) continue; if(!g.on) continue; const fx=Math.sin(g.hd),fz=Math.cos(g.hd); g.x+=fx*g.v*dt; g.z+=fz*g.v*dt; if((g.t-=dt)>0) continue; g.t=.25;
    // who is still in the ranks
    let n=0,long=null,short=null,lost=0; for(const f of g.files){ for(let i=f.length-1;i>=0;i--) if(!inRank(f[i])){ f[i].row=-1; f.splice(i,1); } n+=f.length; if(!long||f.length>long.length) long=f; if(!short||f.length<short.length) short=f; }
    for(const s of g.all){ if(s.row<0&&inRank(s)&&!s.veer){ s.row=short.length; short.push(s); n++; break; } } for(const s of g.all) if(s.st==='flee') lost++;
    g.run=lost/g.n; if(n<5||!g.side&&army[0].charge||army[g.side].broke){ g.on=false; continue; }
    for(let m=0;m<4;m++){ long=short=g.files[0]; for(const f of g.files){ if(f.length>long.length) long=f; if(f.length<short.length) short=f; } if(long.length-short.length<2) break; short.push(long.pop()); }
    if(n/g.files.length<1.7&&g.files.length>7&&g.near>8){ const f=g.files.pop(); for(const s of f){ let b=g.files[0]; for(const e of g.files) if(e.length<b.length) b=e; b.push(s); } }
    // the front
    let near=99,eng=0,lag=0,m=0,ax=0,az=0,adv=0,pr=0; for(const f of g.files){ for(let i=0;i<f.length;i++) f[i].row=i; const s=f[0]; if(!s) continue; m++; const q=s.tp?P:s.tg; if(q){ const e=s.td||99; near=Math.min(near,e); if(e<s.d.reach+1.1) eng++; ax+=(q.x-s.x)/(e+4); az+=(q.z-s.z)/(e+4); } if(s.st==='adv') adv++; const p=(s.x-g.x)*fx+(s.z-g.z)*fz; pr+=p; lag+=Math.max(0,-p); }
    lag/=m||1; pr/=m||1; g.near=near; const con=eng>Math.max(1,m*.07),rng=g.d.rng; g.inC=con?g.inC+.25:Math.max(0,g.inC-.08);
    const go=(g.side?adv>m*.4&&!(g.w&&g.w.hold):adv>m*.4&&battle.advance); let v=0;
    if(rng&&near<rng.d*.82&&g.halt<(rng.k==='ball'?26:1e9)&&near>6){ g.halt+=.25; g.firing=true; } else { g.firing=false; if(go&&!con) v=g.d.spd*(near<20&&!rng?1.12:.95)*clamp(1.1-lag*.32,.2,1); }
    if(con){ const k=clamp(pr,-.8,.8)*.5; g.x+=fx*k; g.z+=fz*k; }
    g.v=v; if(go&&(ax||az)){ const a=Math.atan2(ax,az),e=((a-g.hd+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; if(Math.abs(e)<1.2) g.hd+=clamp(e,-.03,.03); }
    if(!g.side&&!go&&!con&&near<34&&Math.cos(Math.atan2(ax,az)-g.hd)<-.6){ const k=(Math.ceil(n/g.files.length)-1)*g.rg; g.x-=fx*k; g.z-=fz*k; g.hd+=Math.PI; for(const f of g.files){ f.reverse(); f.forEach((s,i)=>{ s.row=i; s.hd=g.hd; }); } g.files.reverse(); } // enemy behind: about turn
    const tight=g.d.s?.shield&&near<32&&!rng; g.cg=lerp(g.cg,g.gap*(tight?.84:1),.08); g.rg=lerp(g.rg,g.gap*(con?.78:v>0?1.3:tight?.95:1.15),.12);
    // a heave: the ranks behind throw their weight on the front
    if(con&&(g.heave-=.25)<0){ g.heave=rnd(1.8,4); for(const f of g.files) for(let i=0;i<Math.min(4,f.length);i++){ const s=f[i]; if((f[0].td||99)<4.5){ s.hv=.05+i*.07+rnd(.06); } } const c=g.files[g.files.length>>1][0]; if(c) Snd.shove?.(c.x,c.z); }
    // officers turn and try to stop a rout; a company that has lost too many goes all at once
    if(g.run>.15) for(const s of g.all) if(s.off&&!s.stood&&inRank(s)&&near>5){ s.stood=1; s.rally=rnd(6,11); }
    if(n+lost>6&&lost>n*1.1&&g.side) for(const f of g.files) for(const s of f) if(!(s.rally>0)) s.nv-=.03*(1.25-s.disc);
  } }
// Where the man in this place should stand.
function place(s,o){ const g=s.g,fx=Math.sin(g.hd),fz=Math.cos(g.hd); if(s.col===undefined||g.files[s.col]?.[s.row]!==s){ s.col=g.files.findIndex(f=>f[s.row]===s); } const a=(s.col-(g.files.length-1)/2)*g.cg+(s.jx||0),b=-s.row*g.rg+(s.jz||0)+(s.off&&g.v>0&&g.near>16?2.2:0),L=LANE()-.4; o.x=laneX(g.x+fz*a*(g.side?1:1)+fx*b,-.4); o.z=g.z-fx*a+fz*b; return o; }

// Which way a man in the ranks looks: with the line, turned a little to the enemy he has in mind, and fully to one close by or on the flank.
function watch(s,q){ const g=s.g; if(!q||s.td>60&&!(s.d.rng&&s.st==='stand')) return g.hd; const a=Math.atan2(q.x-s.x,q.z-s.z),e=Math.atan2(Math.sin(a-g.hd),Math.cos(a-g.hd)); if(s.d.rng||s.td<7) return a; s.side2=Math.abs(e)>(s.side2?.9:1.2); return s.side2?a:g.hd+e*.35; }

/* ---------- one man's steps ---------- */
let SF=0,SV=0; const slot={x:0,z:0};
// Takes what he wants (facing SF, speed SV) and bends it to his place in the line, the wall ahead, and the bodies underfoot.
function steer(s,T2,dd,dt){ const d=s.d,g=s.g;
  s.ls=0; if(s.rear>0) s.rear-=dt; if((s.mc||s.band)&&COLUMN.steer(s,T2,dd,dt)) return;
  if(s.veer){ SF=s.veer.a; SV=s.rear>.25?0:d.spd*.95; if((s.veer.t-=dt)<0) s.veer=null; }
  else if(s.rally>0){ s.rally-=dt; const e=s.look; if(e&&e.st==='flee') SF=Math.atan2(e.x-s.x,e.z-s.z); SV=0; s.nv=Math.max(s.nv,.5); s.atk=.5+.42*Math.sin(time*6.5+s.seed*9); if(s.rally<=0&&g.run>.45) s.nv=0; }
  else if(g&&g.on&&s.row>=0&&inRank(s)){ const hold=!g.side&&s.st==='hold',ride=d.h>2,brk=ride?30:s.row<2?(g.inC>6?15:5):(g.inC>15?9:2.7);
    if(hold||s.st==='stand'||dd>(s.tp?12:brk)||g.firing&&dd>7){ place(s,slot); const ex=slot.x-s.x,ez=slot.z-s.z,e=Math.hypot(ex,ez),vx=Math.sin(g.hd)*g.v+ex*1.3,vz=Math.cos(g.hd)*g.v+ez*1.3,v=Math.hypot(vx,vz),fwd=vx*Math.sin(g.hd)+vz*Math.cos(g.hd);
      const still=s.set?e<.5:e<.25; s.set=false; if(!g.v&&still||v<.25){ s.set=true; SV=0; SF=watch(s,T2); } else if(s.shf=e<(s.shf?2.8:2.2)&&(!g.v||v<(s.shf?1.3:.9)||fwd<(s.shf?.8:.3))){ SF=watch(s,T2); const lx=vx-Math.sin(g.hd)*fwd,lz=vz-Math.cos(g.hd)*fwd,l=Math.hypot(lx,lz)||1,m=Math.min(l,1.1)/l; SV=clamp(fwd,-1,1.5); s.x+=lx*m*dt; s.z+=lz*m*dt; s.ls=l*m; } else { SF=Math.atan2(vx,vz); SV=Math.min(v,d.spd*1.35); } } }
  if(s.via&&Math.abs(SV)>.4){ SF=Math.atan2(s.via.x-s.x,s.via.z-s.z); }
  // step round the fallen
  if(SV>1.2&&d.h<4){ const sx=Math.sin(s.yaw),sz=Math.cos(s.yaw),r=d.h>2?1.7:.9; if(dAt(s.x+sx*r,s.z+sz*r)){ const a=dAt(s.x+sx*r+sz*.9,s.z+sz*r-sx*.9),b=dAt(s.x+sx*r-sz*.9,s.z+sz*r+sx*.9),k=a<b?1:b<a?-1:s.seed<.5?1:-1; s.x+=sz*k*dt*1.1; s.z-=sx*k*dt*1.1; } const u=dAt(s.x,s.z); s.sd=lerp(s.sd||0,u?.14:0,1-Math.exp(-dt*9)); if(u) SV*=.72; } else if(s.sd&&!dAt(s.x,s.z)) s.sd*=.8;
  if(s.hv>0&&(s.hv-=dt)<=0) shove(s,Math.sin(g?g.hd:s.yaw),Math.cos(g?g.hd:s.yaw),1.9); }
const shove=(s,x,z,f)=>{ f/=s.d.h>2?3:1; s.kx=(s.kx||0)+x*f; s.kz=(s.kz||0)+z*f; };
function slide(s,dt){ if(!s.kx&&!s.kz) return; s.x+=s.kx*dt; s.z+=s.kz*dt; const k=Math.exp(-dt*6.5); s.kx*=k; s.kz*=k; if(Math.abs(s.kx)+Math.abs(s.kz)<.04) s.kx=s.kz=0; }
// Called from think(), about twice a second.
function ponder(s){ if(s.mc||s.band||s.mask) COLUMN.mind(s); const q=s.tp?P:s.tg; s.via=null; if(T.kind==='pass'||T.kind==='redoubt'){ let tx,tz; if(s.st==='flee'&&s.fh!==undefined&&s.fh!==null){ tx=s.x+Math.sin(s.fh)*20; tz=s.z+Math.cos(s.fh)*20; } else if(s.g&&s.g.on&&s.row>=0&&!s.g.side&&s.st==='hold'){ place(s,slot); tx=slot.x; tz=slot.z; } else if(q){ tx=q.x; tz=q.z; } if(tx!==undefined) s.via=gate(s,tx,tz); }
  if(s.rally>0){ let b=null,bd=400; for(const e of s.g.all) if(e.st==='flee'){ const l=(e.x-s.x)**2+(e.z-s.z)**2; if(l<bd){ bd=l; b=e; } if(l<20&&Math.random()<.22) e.nv=Math.max(e.nv,.7); } s.look=b; } }
// The moment a man turns to run: those beside him see it.
function bolted(s){ const g=s.g; if(g){ if(g.fh===undefined) g.fh=s.fh; const e=((g.fh-s.fh+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; s.fh+=e*.65; } const cx=gi(s.x),cz=gi(s.z); for(let a=cz-2;a<=cz+2;a++) for(let b=cx-2;b<=cx+2;b++){ if(a<0||b<0||a>=GN||b>=GN) continue; for(let j=grid[a*GN+b];j>=0;j=nxt[j]){ const q=men[j]; if(q.side!==s.side||q===s||q.st==='flee') continue; q.nv-=(s.side?.035:.01)*(1.2-q.disc); q.flinch=Math.max(q.flinch||0,.32*Math.random()); } } }

/* ---------- horses and elephants ---------- */
// A horse will not run onto a steady line of points. Most stop, rear and wheel away. Some press home, and that hurts.
function refuse(s,q){ if(s.chg>time) return; s.chg=time+3; if(!q||q===P||q.d.h>2||q.st==='flee'||q.st==='cower'||q.st==='balk'||q.fr<2||Math.cos(q.yaw-s.yaw)>-.2){ return; }
  const w=q.d.s?.weapon||'',p=/spear|pike|musket/.test(w)?.72:.42; if(s.boss||Math.random()>p){ shove(q,Math.sin(s.yaw),Math.cos(s.yaw),5); q.flinch=1; for(const e of men) if(e!==q&&e.side===q.side&&live(e)&&e.d.h<2&&(e.x-q.x)**2+(e.z-q.z)**2<2.6){ shove(e,Math.sin(s.yaw)+rnd(-.5,.5),Math.cos(s.yaw)+rnd(-.5,.5),3); e.flinch=.7; } return; }
  baulk(s,s.yaw+(Math.random()<.5?1:-1)*rnd(1.7,2.5),rnd(1.8,3)); }
function baulk(s,a,t){ s.rear=rnd(.85,1.15); s.r0=s.rear; s.veer={a,t}; if(Math.random()<.5) Snd.neigh?.(s.x,s.z); }
function startle(x,z,r,kind){ if(kind!=='blast'&&kind!=='air') return; for(const s of men) if(s.d.horse&&live(s)&&!s.veer){ const d=Math.hypot(s.x-x,s.z-z); if(d<r&&Math.random()<1.1-d/r){ const a=Math.atan2(s.x-x,s.z-z)+rnd(-.5,.5); if(Math.random()<.45&&s.sp<9) baulk(s,a,rnd(1.6,3.2)); else s.veer={a,t:rnd(1.2,2.8)}; } } }
// Height and tilt while rearing. The model turns about its feet, so it is lifted to keep the hind hooves down.
function rearing(s){ const k=s.rear>0?Math.sin(clamp(s.rear/s.r0,0,1)*Math.PI):0; s.rk=k; if(s.an&&time-s.an.t<.1){ s.pitch=0; return 0; } s.pitch=-.62*k; return Math.sin(.62*k)*1.05*s.sc; } // close by, anim.js lifts the forelegs instead
// A terrified elephant does not care whose army it is in.
function amok(s,dt){ if((s.am=(s.am||0)-dt)>0) return; s.am=.7; let n=0; for(const q of men) if(q!==s&&live(q)&&q.d.h<4&&(q.x-s.x)**2+(q.z-s.z)**2<4.4&&n++<2){ if(q.d.h<2&&n<2&&Math.random()<.6) kill(q,{v:[rnd(-3,3)+Math.sin(s.yaw)*4,rnd(2,5),rnd(-3,3)+Math.cos(s.yaw)*4]}); else if(q.d.h<2){ shove(q,q.x-s.x,q.z-s.z,2.5); q.flinch=1; } else baulk(q,rnd(6.28),2); } }

/* ---------- the wounded ---------- */
// Some who would fall are only out of the fight. They limp for the rear, sit down, and may not get up. Nobody counts them as soldiers.
const hittable=s=>live(s)||s.st==='hurt';
function maim(s,o){ if(s.st==='hurt'||s.boss||s.d.h>2||s.d.gun||o&&(o.v||o.hy>1.45)||Math.random()>(o&&o.p?.13:.2)) return false; tally(s,o||{}); s.st='hurt'; s.hp=.1; s.out=1; s.lw=rnd(1)<.62?rnd(7,26):0; s.end=Math.random()<.5?rnd(14,45):1e9; s.fh=(s.g?s.g.hd:s.hd)+Math.PI+rnd(-.4,.4); s.flinch=1; s.via=null; s.rally=0; return true; }
function stepHurt(s,dt){ s.end-=dt; if(s.end<0){ kill(s,{}); return; } s.lw-=dt; const go=s.lw>0&&s.cr<.75,w=go?.55+.5*Math.max(0,Math.sin(s.ph)):0; s.flinch=Math.max(0,(s.flinch||0)-dt*.8);
  const da=((s.fh-s.yaw+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; if(go) s.yaw+=clamp(da,-dt*1.6,dt*1.6); s.sp=lerp(s.sp,w,1-Math.exp(-dt*6)); s.x+=Math.sin(s.yaw)*s.sp*dt; s.z+=Math.cos(s.yaw)*s.sp*dt; slide(s,dt); s.x=laneX(s.x); s.y=H(s.x,s.z)+climb(s,dt,0); if(Math.hypot(s.x,s.z)>148){ s.st='gone'; return; }
  s.gv=s.sp; s.ph+=dt*6.2832*ANIM.rate(s.sp,false,s.seed)/s.sc; s.stride=lerp(s.stride,go?.34:0,.1); s.atk=0; s.cr=lerp(s.cr,go?.3+.14*Math.max(0,Math.sin(s.ph)):1.02,1-Math.exp(-dt*(go?6:2.6))); s.fear=lerp(s.fear,go?.1:.02,.1); s.roll=go?.07*Math.sin(s.ph):s.roll*.95; }

/* ---------- drill ---------- */
// Musket companies fire by rank. Archers loose as they please.
function volley(s){ const r=s.d.rng; if(r.k!=='ball'||!s.g||!s.g.on||s.row<0) return r.cd*rnd(1.5,2.5); const P2=r.cd*2,ph=(s.row%3)/3*P2; let n=P2-(((time-ph)%P2)+P2)%P2; if(n<P2*.45) n+=P2; return n+rnd(.32); }
// Front ranks with shields or long weapons set themselves when the enemy is close.
function braced(s){ const g=s.g; return g&&g.on&&s.row>=0&&s.row<2&&s.d.h<2&&!s.d.rng&&g.near<15&&s.sp<1.2&&(s.st==='hold'||s.st==='stand'||s.st==='adv')?1:0; }
// Walls stop you too. Jump and you can get on top of a low one.
function footing(){ let g=H(P.x,P.z); const c=OB.get(oKey(P.x,P.z)); if(c) for(const o of c){ const ex=P.x-o.x,ez=P.z-o.z,R=o.r+.32,l=Math.hypot(ex,ez)||.01; if(l>=R) continue; if(P.y>=o.top-.35) g=Math.max(g,o.top); else { P.x+=ex/l*(R-l); P.z+=ez/l*(R-l); } } return g; }
