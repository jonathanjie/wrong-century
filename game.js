// The battle: soldiers, nerve, weapons, player, screens.
const $=id=>document.getElementById(id);
let battle=BATTLES[0],kitId=store.get('kit','marine'),mode='menu',paused=false,time=0,slow=1;
let men=[],types={},waves=[],shots=[],shells=[],timers=[],boss=null,stats,army,P,K,shake=0,concuss=0;
const keys={},m4=new THREE.Matrix4(),col=new THREE.Color();
const SCALE=()=>gfx==='high'?1:gfx==='medium'?.8:.55;

/* ---------- soldiers ---------- */
function soldier(u,side,x,z,yaw,w){ u=dressed(u); const d=UNITS[u]; return {u,d,side,x,y:0,z,hx:x,hz:z,yaw,hd:yaw,hp:d.hp,nv:1,disc:d.disc*rnd(.8,1.2),st:'wait',ph:rnd(6.28),sp:0,stride:0,atk:0,cr:0,fear:0,cd:rnd(d.cd),rcd:rnd(1,d.rng?.cd||1),th:rnd(.6),tg:null,seed:Math.random(),sc:rnd(.95,1.06),spd:d.spd*rnd(.9,1.12),w,hold:!!w?.hold,pitch:0,roll:0,vx:0,vy:0,vz:0,dt:0,fl:0,fr:0}; }
function formation(u,n,cols,gap){ const d=UNITS[u],g=gap||(d.gun?9:d.h>4?7:d.h>2.3?2.3:1.25),o=[]; for(let i=0;i<n;i++){ const r=i/cols|0,inRow=Math.min(cols,n-r*cols); o.push([((i%cols)-(inRow-1)/2)*g+rnd(-.18,.18),-r*g*1.15+rnd(-.2,.2)]); } return o; }
function loadBattle(b){
  battle=b; setSky(b.sky); setLand(b); clearMarks(); men=[]; dressed.n={}; waves=[]; shots=[]; shells=[]; timers=[]; boss=null; time=0; slow=1; concuss=0; shake=0;
  PERF.clear(); for(const k in types) for(const m of types[k]) scene.remove(m),m.dispose(); types={};
  const q=SCALE(),L=LANE();
  for(const a of b.allies) for(const[fx,fz]of formation(a.u,allyN(a,q),a.w,a.gap)){ const[ax,az]=allyAt(b,a),s=soldier(a.u,0,fx+ax,fz+az,0); s.st='hold'; men.push(s); }
  if(b.id==='cannae'||b.waves.some(w=>w.ring)) men.forEach((s,i)=>{ const a=i*2.4,r=Math.sqrt(i+18)*1.15; s.x=s.hx=Math.sin(a)*r; s.z=s.hz=Math.cos(a)*r; s.yaw=s.hd=a; });
  // The attack comes in two passes; bigger kits draw bigger armies.
  const big={marine:1,gunner:1.15,tank:1.35,apache:1.5}[kitId],shift=b.custom?0:Math.max(...b.waves.map(w=>w.t))+38,plan=shift?[...b.waves,...b.waves.filter(w=>!UNITS[w.u].gun&&!w.once).map((w,i)=>({...w,t:w.t*.8+shift,hold:0,msg:i?w.msg:'They have regrouped. Here they come again'}))]:b.waves;
  for(const w of plan){ const n=Math.max(1,Math.round(w.n*(UNITS[w.u].h>4||UNITS[w.u].gun?1:q*big))),W={...w,n,done:false}; waves.push(W);
    if(w.ring) for(let i=0;i<n;i++){ const a=i/n*6.283,d=w.d+rnd(-4,4); men.push(soldier(w.u,1,Math.sin(a)*d,Math.cos(a)*d,a+Math.PI,W)); }
    else { const a=(w.a||0)*Math.PI/180,sa=Math.sin(a),ca=Math.cos(a); for(const[fx,fz]of formation(w.u,n,w.w||20,w.gap)){ const d=w.d-fz,x=sa*d-ca*fx,z=ca*d+sa*fx; men.push(soldier(w.u,1,clamp(x,-L,L),z,a+Math.PI,W)); } } }
  const bd=b.boss; if(bd){ const a=(bd.a||0)*Math.PI/180,W=waves.reduce((p,w)=>Math.abs(w.t-bd.t*.8-shift)<Math.abs(p.t-bd.t*.8-shift)?w:p,waves[0]); boss=soldier(bd.u,1,Math.sin(a)*bd.d,Math.cos(a)*bd.d,a+Math.PI,W); boss.boss=bd.name; men.push(boss); }
  RIDERS.field(b); const cnt={}; for(const s of men) cnt[s.u]=(cnt[s.u]||0)+1; RIDERS.count(cnt);
  for(const k in cnt) if(UNITS[k].gun) cnt[k+'_x']=cnt[k];
  for(const k in cnt){ const mk=q=>{ const g=lend(unitGeo(k,q)),n=cnt[k],m=new THREE.InstancedMesh(g,crowdMat,n); g.setAttribute('iA',new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array(n*2),2).setUsage(THREE.DynamicDrawUsage)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial=crowdDepth; m.castShadow=true; m.receiveShadow=true; m.frustumCulled=false; scene.add(m); return m; }; types[k]=[mk(2),mk(1),mk(0)]; } PERF.crowd(types);
  muster(); clearFeel(); RAG.reset(); ANIM.reset(); army=[{n:men.filter(s=>!s.side).length,mor:1,hab:{},broke:false},{n:men.filter(s=>s.side).length,mor:1,hab:{},broke:false}];
  stats={kills:0,fled:0,shots:0,hits:0,best:0,boss:false,head:0}; for(const w of waves) if(w.t<=0) arrive(w);
}
function arrive(w){ w.done=true; for(const s of men) if(s.w===w){ s.st=s.hold?'stand':'adv'; s.y=H(s.x,s.z); } if(mode==='play'&&w.msg){ HUD.note('in',w.ring?undefined:(w.a||0)*Math.PI/180); RIDERS.call(w)||Snd.horn(w.u==='elephant'?98:130); } }
const live=s=>s.st!=='dead'&&s.st!=='hurt'&&s.st!=='gone'&&s.st!=='wait';

// Nerve. Everything loud, bright or impossible costs nerve. The first time is the worst; armies slowly get used to it.
function shock(x,z,r,amt,kind,who){ startle(x,z,Math.min(34,r*.6),kind); for(let side=0;side<2;side++){ if(who!==undefined&&who!==side) continue; const A=army[side],h=A.hab[kind]||0,f=(side?1:kind==='gun'?.14:.5)/(1+h); A.hab[kind]=Math.min(2.4,h+.012*amt*(kind==='gun'?1:6)); for(const s of men){ if(s.side!==side||!live(s)) continue; const d=Math.hypot(s.x-x,s.z-z); if(d>r) continue; const k=amt*f*(1-d/r)*(1.2-s.disc)*.72; s.nv-=k; if(k>.1) s.flinch=Math.max(s.flinch||0,Math.min(1,k*2.2)); if(k>.28&&Math.random()<.12&&Snd.ctx) Snd.cry(Math.hypot(s.x-P.x,s.z-P.z),false,s.x,s.z); } } }
function kill(s,o={}){
  if(s.st==='dead') return; s.was=s.st; s.st='dead'; s.dt=0; const byP=o.p; s.fall=o.v?0:(o.dir!==undefined?o.dir:rnd(6.28)); s.spin=rnd(-7,7); s.twist=rnd(-.5,.5); s.pose=[rnd(6.28),rnd(.3,1.1),rnd(0,.8),rnd(0,.5),rnd(0,.9)]; if(o.v){ [s.vx,s.vy,s.vz]=o.v; s.air=true; }
  const y0=s.y; if(RAG.take(s,o)){ s.air=false; s.done=true; }
  const big=s.d.h>2.2; if(opts.blood) { const yy=y0+(o.hy||s.d.h*.62); for(let i=0;i<(big?9:5);i++) puff(s.x,yy,s.z,rnd(-1.4,1.4)+(o.bx||0)*2.4,rnd(-.2,1.6),rnd(-1.4,1.4)+(o.bz||0)*2.4,{c:[.2,.012,.01],s:rnd(.12,.34),gr:.7,l:rnd(.25,.55),a:.75,g:5}); timers.push({t:.9,f:()=>mark(s.x+rnd(-.3,.3),s.z+rnd(-.3,.3),rnd(1,1.9)*(big?2.4:1),0x2a0303)}); }
  const d=Math.hypot(s.x-P.x,s.z-P.z); if(Math.random()<(byP?.35:.14)) Snd.cry(d,big,s.x,s.z);
  for(const q of men) if(q.side===s.side&&live(q)){ const e=Math.hypot(q.x-s.x,q.z-s.z); if(e<5) q.nv-=.075*(1.3-q.disc)*(byP?1.5:.55); }
  if(!s.out) tally(s,o); }
function tally(s,o){ const byP=o.p;
  if(s.side){ if(byP){ stats.kills++; P.streak=(P.streakT>0?P.streak:0)+1; P.streakT=1.2; } if(s.boss){ stats.boss=byP||stats.boss; HUD.note('boss'); shock(s.x,s.z,400,.75,'boss',1); Snd.horn(74); } }
}
function hurt(s,dmg,o){ if(!hittable(s)) return false; s.hp-=dmg; s.nv-=.12*(1.2-s.disc); if(s.hp<=0){ maim(s,o)||kill(s,o); return true; } return false; }

// neighbour grid
const GC=2,GN=180,grid=new Int32Array(GN*GN).fill(-1),nxt=new Int32Array(4000);
const gi=v=>clamp((v/GC|0)+GN/2,0,GN-1);
function buildGrid(){ grid.fill(-1); for(let i=0;i<men.length;i++){ const s=men[i]; if(!live(s)) continue; const c=gi(s.z)*GN+gi(s.x); nxt[i]=grid[c]; grid[c]=i; } }
const playerBody=()=>P&&P.alive&&mode==='play'&&!(kitId==='apache'&&P.y-H(P.x,P.z)>5);

function think(s){ if(s.pt){ RIDERS.mind(s); return; }
  const d=s.d,A=army[s.side]; let best=null,bd=1e9; const foes=s.side?0:1;
  for(const q of men) if(q.side===foes&&live(q)){ const e=(q.x-s.x)**2+(q.z-s.z)**2+(q.st==='flee'?900:0); if(e<bd){ bd=e; best=q; } }
  s.tg=best; s.td=Math.sqrt(bd); s.tp=false;
  if(s.side&&P.alive&&mode==='play'){ const e=Math.hypot(P.x-s.x,P.z-s.z)*(d.rng?.85:1.15); s.pd=e; if(e<s.td&&(d.rng&&e>6?s.seed<.14&&d.rng.k!=='shell'||d.rng?.k==="shell"&&s.seed<.4:playerBody())){ s.tp=true; s.td=e; } }
  // nerve
  const crowd=s.fr+s.fl; if(crowd>1) s.nv-=.2*(s.fl/crowd)*(1.15-s.disc); // panic spreads
  if(boss&&s.side&&live(boss)&&Math.hypot(boss.x-s.x,boss.z-s.z)<22) s.nv+=.05;
  s.nv=clamp(s.nv+(s.st==='flee'?(s.pd>55?.1:.03):.085)*s.disc*(A.broke?.0:1)*(.5+.5*A.mor)+(s.side?0:.05*(1-army[1].mor)),0,1);
  if(s.boss){ s.nv=Math.max(s.nv,A.broke?0:.6); }
  const was=s.st; if(was==='pause') return;
  if(A.broke||s.nv<.13){ if(was!=='flee'){ s.st='flee'; s.rally=0; s.veer=null; s.fh=s.side?Math.atan2(s.hx*1.6-P.x,s.hz*1.6-P.z)+rnd(-.35,.35):Math.PI+rnd(-.5,.5); bolted(s); if(s.side&&!s.ran){ s.ran=1; stats.fled++; } } }
  else if(s.nv<.3){ if(was!=='flee') s.st='cower'; }
  else if(s.nv<.47){ if(was!=='flee'&&was!=='cower') s.st='balk'; }
  else if(was==='flee'?s.nv>.62:true) s.st=s.side?(s.hold&&s.td>16&&!(d.rng&&d.spd===0)?'stand':'adv'):(army[0].charge||battle.advance&&time>4||s.td<(s.near??(s.g&&s.g.on&&s.row>=0?(s.row<2?3.5:2.7)+(playerBody()&&Math.hypot(P.x-s.x,P.z-s.z)<8?4:0):13))?'adv':'hold');
  ponder(s);
}
function stepMan(s,i,dt){
  const d=s.d;
  if(s.st==='gone'||s.st==='wait') return; if(s.st==='hurt'){ stepHurt(s,dt); return; }
  if(s.st==='dead'){ if(s.done) return; s.dt+=dt;
    if(d.gun){ if(!d.wreck&&types[s.u+'_x']){ s.u+='_x'; s.d=UNITS[s.u]; for(let i=0;i<9;i++) puff(s.x+rnd(-1.3,1.3),s.y+rnd(.1,1.1),s.z+rnd(-1.3,1.3),rnd(-.8,.8),rnd(.1,.8),rnd(-.8,.8),{c:DUST(),s:.7,gr:1.6,l:rnd(.7,1.4),a:.5}); } s.air=false; s.pitch=0; s.roll=.04*Math.min(1,s.dt*3)*(s.spin>0?1:-1); s.y=H(s.x,s.z)-.03; s.done=s.dt>.5; return; } // a gun settles on its broken wheel and its crew lie beside it
    if(s.air){ s.vy-=15*dt; s.x+=s.vx*dt; s.z+=s.vz*dt; s.y+=s.vy*dt; s.pitch+=s.spin*dt; const g=H(s.x,s.z); if(s.y<g+.1&&s.vy<0){ s.air=false; s.y=g; s.dt=.5; s.pitch=(Math.round(s.pitch/Math.PI-.5)+.5)*Math.PI; if(Math.random()<.5) puff(s.x,g+.2,s.z,0,.5,0,{c:DUST(),s:.8,gr:1.4,l:.9,a:.35}); s.done=true; } }
    else { const k=clamp(s.dt/(d.h>4?1.5:.62),0,1),e=k*k*(3-2*k); if(d.h>2.3){ s.roll=e*1.45*(s.spin>0?1:-1); s.y=H(s.x,s.z)+e*d.r*.25; } else { const f=Math.cos(s.fall-s.yaw)>=0?1:-1; s.pitch=f*1.5*e; s.roll=s.twist*e; s.y=H(s.x,s.z)+e*.14; s.x+=Math.sin(s.yaw)*-f*-.9*dt*(1-k); } if(k>=1) s.done=true; }
    return; }
  s.th-=dt; if(s.th<0){ s.th=rnd(.45,.8); think(s); }
  s.cd-=dt; s.flinch=Math.max(0,(s.flinch||0)-dt*1.3);
  // where to
  let tx=s.x,tz=s.z,v=0,face=s.yaw; const T=s.tp?P:s.tg,dx=T?T.x-s.x:0,dz=T?T.z-s.z:0,dd=Math.hypot(dx,dz)||1;
  const px=P.x-s.x,pz=P.z-s.z;
  if(s.st==='adv'){ if(d.rng&&d.spd===0) face=Math.atan2(dx,dz); else if(T){ const reach=d.reach+(s.tp&&K.arm.melee<.5?1.8:0)+(s.tp?0:(T.d?.r||.4)*.6);
      if(dd<reach*.92) face=Math.atan2(dx,dz); else if(d.rng&&dd<d.rng.d&&dd>11&&!(s.side===0&&army[0].charge)) face=Math.atan2(dx,dz); else { let a=Math.atan2(dx,dz); if(dd>30&&Math.cos(a-s.hd)>.35) a=s.hd+Math.sin(a-s.hd)*.35; face=a; v=s.spd*(dd<18?1.25:1); } } }
  else if(s.st==='hold'){ const hx=s.hx-s.x,hz=s.hz-s.z,hd=Math.hypot(hx,hz); if(hd>.8){ face=Math.atan2(hx,hz); v=s.spd*.7; } else face=s.td<60&&T?Math.atan2(dx,dz):s.hd; }
  else if(s.st==='stand') face=T?Math.atan2(dx,dz):s.hd;
  else if(s.st==='balk'){ face=s.side?Math.atan2(px,pz):s.hd; v=s.side?-1.1:-.6; } // backs away, staring at you
  else if(s.st==='cower'){ v=0; }
  else if(s.st==='flee'){ s.fh??=s.side?Math.atan2(-px,-pz)*.0+Math.atan2(s.hx*1.6-P.x,s.hz*1.6-P.z)+rnd(-.35,.35):Math.PI+rnd(-.5,.5); face=s.fh; v=s.spd*(d.h>2?1.15:1.55); if(Math.hypot(s.x,s.z)>148){ s.st='gone'; return; } }
  SF=face; SV=v; steer(s,T,dd,dt); face=SF; v=SV;
  if(d.horse&&!d.ride&&s.st==='adv'&&!s.veer&&s.sp>3.4&&dd<4.8&&T!==P) refuse(s,T); if(d.h>4&&s.st==='flee') amok(s,dt);
  if(s.flinch>.45) v*=.15;
  if(T&&T!==P&&d.h<2&&v>0&&dd<d.reach) v=0;
  let da=((face-s.yaw+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; { const y=clamp(da,-dt*(d.h>2?3:7),dt*(d.h>2?3:7)); s.yaw+=y; s.turn=lerp(s.turn||0,Math.abs(y/dt),.15); }
  s.sp=lerp(s.sp,v,1-Math.exp(-dt*5)); s.x+=Math.sin(s.yaw)*s.sp*dt; s.z+=Math.cos(s.yaw)*s.sp*dt; slide(s,dt);
  // push apart, and notice who around you is running
  let fr=0,fl=0; const cx=gi(s.x),cz=gi(s.z); for(let a=cz-1;a<=cz+1;a++) for(let b=cx-1;b<=cx+1;b++){ if(a<0||b<0||a>=GN||b>=GN) continue; for(let j=grid[a*GN+b];j>=0;j=nxt[j]){ if(j===i) continue; const q=men[j],ex=s.x-q.x,ez=s.z-q.z,e=ex*ex+ez*ez,R=(d.r+q.d.r)*.98; if(q.side===s.side){ q.st==='flee'||q.st==='cower'?fl++:fr++; } if(e<R*R&&e>1e-5){ const l=Math.sqrt(e),k=(R-l)/l*.3*(q.d.r>=d.r?1:.15); s.x+=ex*k; s.z+=ez*k; } } } s.fr=fr; s.fl=fl;
  const L=LANE()+(s.st==='flee'?2:0); s.x=clamp(s.x,-L,L); if(playerBody()&&kitId!=='apache'){ const R=d.r+(kitId==='tank'?2.3:.5),ex=s.x-P.x,ez=s.z-P.z,l=Math.hypot(ex,ez); if(l<R&&l>.01){ s.x=P.x+ex/l*R; s.z=P.z+ez/l*R; } }
  s.y=H(s.x,s.z)+climb(s,dt,v)+(s.sd||0)+(d.horse?rearing(s):0);
  // fight
  if(s.st==='adv'&&T&&s.flinch<.5){
    if(s.cd<.3&&dd<d.reach+(T.d?.r||.4)&&!(time-s.hitAt<1.05)) s.hitAt=time; // the swing starts before the blow lands
    if(s.cd<0&&dd<d.reach+(s.tp?(K.arm.melee<.5?2.2:.5):(T.d?.r||.4))){ s.cd=d.cd*(s.tp?1:1.9)*rnd(.8,1.3); s.atk=1; if(!(time-s.hitAt<1.05)) s.hitAt=time-.3; if(d.h<4) shove(s,Math.sin(s.yaw),Math.cos(s.yaw),1.5);
      if(s.tp){ if(playerBody()&&d.atk) timers.push({t:.18,f:()=>{ if(live(s)&&P.alive) damage((d.h>4?55:d.h>2?17:9)*K.arm.melee,s); }}); }
      else if(d.sweep){ let n=0; for(const q of men) if(q.side!==s.side&&live(q)&&Math.hypot(q.x-s.x,q.z-s.z)<d.sweep&&n++<2) kill(q,{v:[rnd(-5,5)+Math.sin(s.yaw)*5,rnd(4,8),rnd(-5,5)+Math.cos(s.yaw)*5]}); }
      else { const q=T; timers.push({t:.16,f:()=>{ if(!live(s)||!live(q)) return; shove(q,Math.sin(s.yaw),Math.cos(s.yaw),d.h>2?4:rnd(.6,2.1)); q.flinch=Math.max(q.flinch||0,rnd(.1,.38)); if(Math.random()<d.atk*(1-q.d.def)*(q.st==='cower'||q.st==='flee'?2:q.st==='balk'?1.3:1)*(s.side?.78:1.1)) hurt(q,1,{dir:Math.atan2(q.x-s.x,q.z-s.z),bx:Math.sin(s.yaw),bz:Math.cos(s.yaw)}); }}); if((s.x-P.x)**2+(s.z-P.z)**2<2000&&Math.random()<.3) Snd.clash(s.x,s.z,!!q.d.s?.shield&&Math.random()<.6); } } }
  s.rcd-=dt; if(d.rng&&s.rcd<0&&(s.st==='adv'||s.st==='stand'||s.st==='hold')&&T&&dd<d.rng.d&&dd>5&&(d.ride?s.bow!==undefined&&s.qv>0:Math.abs(da)<.4)&&time>2.5&&!s.veer&&!(s.rally>0)&&(d.rng.k!=='ball'||s.sp<.7)){ s.rcd=volley(s); loose(s,T,dd); }
  // pose
  s.gv=s.sp+(s.sp<-.1?-.8:.8)*(s.ls||0); const ws=Math.abs(s.gv); s.ph+=d.h>4?dt*ws*1.1:dt*6.2832*ANIM.rate(ws<(s.turn||0)*.3&&d.h<2?s.turn*.3:s.gv,d.h>2,s.seed)/s.sc; s.stride=lerp(s.stride,Math.min(1.15,ws*.27),.15); s.atk=Math.max(0,s.atk-dt*3.2);
  const cr=s.st==='cower'?.95:s.flinch*.6+RIDERS.crouch(s)+(s.st==='balk'?.16:0)+braced(s)*.2+(s.up>.1&&v>.3?.3:0); s.cr=lerp(s.cr,cr,1-Math.exp(-dt*9)); s.fear=lerp(s.fear,s.st==='cower'?1:s.st==='flee'&&d.h<2?.25+.25*s.seed:s.flinch>.4?.65:braced(s)*.14,1-Math.exp(-dt*8));
  if(army[1].broke&&!s.side&&s.st!=='flee'){ s.atk=.55+.45*Math.sin(time*7+s.seed*9); }
}
function crowdDraw(){
  ANIM.begin(); for(const k in types) for(const m of types[k]) m.count=0; const cx=camera.position.x,cz=camera.position.z,cy=camera.position.y; camera.getWorldDirection(tmpD); const R1=(gfx==='high'?11:gfx==='medium'?6:3.2)*PERF.near.k,R=(gfx==='high'?40:gfx==='medium'?25:13)*PERF.mid.k;
  for(const s of men){ if(s.st==='gone'||s.st==='wait') continue; const ex=s.x-cx,ez=s.z-cz,ey=s.y-cy,d=Math.sqrt(ex*ex+ez*ez+ey*ey); if(d>26&&(ex*tmpD.x+ey*tmpD.y+ez*tmpD.z)/d<.25) continue;
    const f=s.d.h>2?1.4:1,m=types[s.u][d<R1*f?0:d<R*f?1:2],i=m.count++,a=m.instanceMatrix.array,o=i*16; const k=s.sc; let y=s.y; const pr=s.rag>=0?-1:ANIM.row(s,d); if(pr<0&&s.st!=='dead') y+=Math.abs(Math.cos(s.ph))*.045*s.stride*(s.d.h>2?2:1);
    const cy_=Math.cos(s.yaw),sy=Math.sin(s.yaw),cp=Math.cos(s.pitch),sp=Math.sin(s.pitch),cr=Math.cos(s.roll),sr=Math.sin(s.roll);
    // yaw * pitch * roll, scaled
    if(s.rag>=0){ a.fill(0,o,o+16); a[o]=a[o+5]=a[o+10]=a[o+15]=1; a[o+12]=s.ax; a[o+13]=s.ay; a[o+14]=s.az; const B=m.geometry.attributes.iB.array; B[i*2]=10+s.rag; B[i*2+1]=s.seed*.999+(s.d.dye||0); continue; }
    a[o]=k*(cy_*cr+sy*sp*sr); a[o+1]=k*cp*sr; a[o+2]=k*(-sy*cr+cy_*sp*sr); a[o+3]=0; a[o+4]=k*(-cy_*sr+sy*sp*cr); a[o+5]=k*cp*cr; a[o+6]=k*(sy*sr+cy_*sp*cr); a[o+7]=0; a[o+8]=k*sy*cp; a[o+9]=-k*sp; a[o+10]=k*cy_*cp; a[o+11]=0; a[o+12]=s.x; a[o+13]=y; a[o+14]=s.z; a[o+15]=1;
    if(pr>=0){ const B=m.geometry.attributes.iB.array; B[i*2]=10+pr; B[i*2+1]=s.seed*.999+(s.d.dye||0); continue; }
    const A=m.geometry.attributes.iA.array,B=m.geometry.attributes.iB.array; if(s.st==='dead'&&s.pose){ const f=s.air?1:clamp(s.dt*2.5,0,1),p=s.pose; A[i*4]=p[0]; A[i*4+1]=p[1]*f; A[i*4+2]=p[2]*f; A[i*4+3]=p[3]*f; B[i*2]=p[4]*f; } else { A[i*4]=s.ph; A[i*4+1]=s.stride; A[i*4+2]=Math.sin(s.atk*Math.PI)*1; A[i*4+3]=s.cr+.02*Math.sin(time*1.7+s.seed*9); B[i*2]=s.fear; } B[i*2+1]=s.seed*.999+(s.d.dye||0); }
  for(const k in types) for(const m of types[k]){ m.visible=m.count>0; m.instanceMatrix.needsUpdate=true; m.geometry.attributes.iA.needsUpdate=true; m.geometry.attributes.iB.needsUpdate=true; }
  PERF.rings(types); ANIM.end();
}

/* ---------- arrows, balls, cannon ---------- */
const AR=new THREE.InstancedMesh(new THREE.CylinderGeometry(.014,.014,.85,4).rotateX(1.5708),new THREE.MeshStandardMaterial({color:0x6b5032}),700); AR.frustumCulled=false; scene.add(AR);
const TR=new THREE.InstancedMesh(new THREE.BoxGeometry(.05,.05,1),new THREE.MeshBasicMaterial({color:new THREE.Color(9,5,1.6),toneMapped:false}),160); TR.frustumCulled=false; scene.add(TR); let tracers=[];
const q4=new THREE.Quaternion(),zA=V(0,0,1),tmpD=V(0,0,0),tv=V(0,0,0),ts=V(1,1,1);
function loose(s,T,dd){ const k=s.d.rng.k,pl=T===P,ty=pl?P.y+(kitId==='apache'?0:1):T.y+1,sy=s.y+(s.d.ride?2.3:1.45),g=k==='ball'?2:9.8; let vel=k==='ball'?115:k==='shell'?70:38,t=Math.max(.15,Math.hypot(dd,ty-sy)/vel); const er=dd*(k==='shell'?.05:k==='ball'?.045:.04);
  const ax=T.x+rnd(-er,er),az=T.z+rnd(-er,er); if(shots.length>650) return; const yw=s.yaw+(s.bow||0),sx=s.x+Math.sin(yw)*(k==='shell'?1.6:1.3),sz=s.z+Math.cos(yw)*(k==='shell'?1.6:1.3); if(s.qv) s.qv--; shots.push({k,side:s.side,x:sx,y:sy,z:sz,vx:(ax-sx)/t,vy:(ty+rnd(-.5,.5)-sy)/t+g*t/2,vz:(az-sz)/t,g,l:t+3});
  const e=Math.hypot(s.x-P.x,s.z-P.z); s.shotAt=time; s.atk=0; if(k!=='arrow'){ const n=k==='shell'?9:2; for(let i=0;i<n;i++) puff(sx,sy,sz,Math.sin(s.yaw)*rnd(1,7),rnd(.1,.9),Math.cos(s.yaw)*rnd(1,7),{c:[.62,.6,.56],s:rnd(.4,.9)*(k==='shell'?1.8:1),gr:k==='shell'?1.5:.9,l:rnd(1.6,3.4),a:.42,k:2.4}); puff(sx,sy,sz,0,0,0,{c:[6,3,.8],s:k==='shell'?2:.5,l:.07,a:1}); k==='shell'?(Snd.boom(e,.55,sx,sz),flashAt(sx,sy,sz,2.6,.08,5)):Snd.musket(e,sx,sz); } else if(e<50&&Math.random()<.2) Snd.noise(0,.16,2600,900,.05,'bandpass',3); }
function stepShots(dt){ let n=0; for(let i=shots.length-1;i>=0;i--){ const a=shots[i]; if(a.stuck){ a.l-=dt; if(a.l<0) shots.splice(i,1); continue; } a.vy-=a.g*dt; a.x+=a.vx*dt; a.y+=a.vy*dt; a.z+=a.vz*dt; a.l-=dt; let dead=a.l<0; const g=H(a.x,a.z);
    if(a.side&&P.alive){ const R=kitId==='apache'?2.6:kitId==='tank'?2.6:.55+dt*Math.hypot(a.vx,a.vz)*.3,py=P.y+(kitId==='apache'?0:1); if(Math.hypot(a.x-P.x,a.y-py,a.z-P.z)<R){ dead=true; if(a.k==='shell') burst(a.x,a.y,a.z,4,1,0); else { damage(a.k==='ball'?13*K.arm.ball*(K.arm.shot<1?K.arm.shot:1):8*K.arm.shot,a); if(K.arm.shot<.5) Snd.tone(0,.12,rnd(1800,2800),1500,.06,'triangle'); } } }
    if(!dead&&a.y<g+1.7){ if(a.k!=='shell'){ const s=nearest(a.x,a.z,.75+dt*Math.hypot(a.vx,a.vz)*.25,a.side?0:1); if(s){ dead=true; if(a.k==='arrow'?RIDERS.fells(s,a):Math.random()<.55-s.d.def*.6) hurt(s,1,{dir:Math.atan2(a.vx,a.vz)}); } } if(a.y<g){ if(a.k==='shell') burst(a.x,g+.3,a.z,4.2,1,a.side?0:1); else if(a.k==='arrow'){ if(RIDERS.stick(a)){ shots.splice(i,1); continue; } a.y=g+.25; a.stuck=true; a.l=14; continue; } else puff(a.x,g+.1,a.z,0,1.4,0,{c:DUST(),s:.3,gr:.9,l:.5,a:.5}); dead=true; } }
    if(dead) shots.splice(i,1); }
  for(const a of shots){ if(n>=700) break; tv.set(a.vx,a.vy,a.vz).normalize(); q4.setFromUnitVectors(zA,tv); const k=a.k==='ball'?1.6:a.k==='shell'?6:1.15; m4.compose(tmpP.set(a.x,a.y,a.z),q4,ts.set(k,k,a.k==='shell'?.3:k)); AR.setMatrixAt(n++,m4); } AR.count=n; AR.instanceMatrix.needsUpdate=true;
  n=0; for(let i=tracers.length-1;i>=0;i--){ const a=tracers[i]; a.d+=a.v*dt; if(a.d>a.L){ tracers.splice(i,1); continue; } if(n>=160) continue; q4.setFromUnitVectors(zA,a.dir); const len=Math.min(a.len,a.L-a.d+.5); m4.compose(tmpP.copy(a.o).addScaledVector(a.dir,a.d),q4,ts.set(a.w,a.w,len)); TR.setMatrixAt(n++,m4); } TR.count=n; TR.instanceMatrix.needsUpdate=true; }
const tmpP=V(0,0,0);
function nearest(x,z,r,side){ let b=null,bd=r*r; const cx=gi(x),cz=gi(z); for(let a=cz-1;a<=cz+1;a++) for(let c=cx-1;c<=cx+1;c++){ if(a<0||c<0||a>=GN||c>=GN) continue; for(let j=grid[a*GN+c];j>=0;j=nxt[j]){ const s=men[j],e=(s.x-x)**2+(s.z-z)**2; if(s.side===side&&live(s)&&e<bd){ bd=e; b=s; } } } return b; }

/* ---------- explosions ---------- */
// side: which side it can hurt (1 enemy, 0 yours). Fear spreads much wider than the blast.
function burst(x,y,z,r,pow=1,side=1,small){ let n=0; RAG.blast(x,y,z,r,small); for(const s of men){ if(s.side!==side||!hittable(s)) continue; const dx=s.x-x,dz=s.z-z,dy=Math.max(0,Math.abs(s.y+s.d.h/2-y)-s.d.h/2),d=Math.hypot(dx,dz,dy)-s.d.r*.7; if(d>r) continue; const k=1-Math.max(0,d)/r,l=Math.hypot(dx,dz)||1,f=(3+10*k)*Math.min(1.3,r/6)/(s.d.h>2?2.2:1); if(hurt(s,(small?5:14)*pow*(.25+k),{p:side===1,v:[dx/l*f+rnd(-1,1),rnd(3,6)*(.5+k)*Math.min(1.35,r/5)/(s.d.h>2?1.8:1),dz/l*f+rnd(-1,1)]})) n++; }
  if(side===1){ stats.best=Math.max(stats.best,n); if(n) P.hitT=.18; } shock(x,z,small?14:r*6+12,small?.16:.95,small?'gun':'blast');
  const q=small?.35:Math.min(1.6,r/6),D=Math.hypot(x-P.x,y-P.y,z-P.z),g=H(x,z);
  if(small){ flashAt(x,y+.1,z,rnd(1.1,1.7),.05,5); for(let i=0;i<2;i++) puff(x+rnd(-1,1)*q,y+rnd(.2,1.4)*q,z+rnd(-1,1)*q,rnd(-5,5)*q,rnd(1,8)*q,rnd(-5,5)*q,{c:[7,2.6,.5],s:rnd(1.6,3)*q,gr:5*q,l:rnd(.12,.28),a:.95,cool:6,k:3}); for(let i=0;i<5;i++){ const a=rnd(6.28),v=rnd(2,13)*q; puff(x,g+.3,z,Math.cos(a)*v,rnd(3,17)*q,Math.sin(a)*v,{c:DUST().map(c=>c*.7),s:rnd(.3,1.4)*q,gr:1.6*q,l:rnd(.4,1),a:.8,g:13,k:.7}); } }
  else { blastLook(x,y,z,r,q,D); mark(x,z,r*1.1,0x14100c); Snd.boom(D,Math.min(1.25,.6+r*.06),x,z); flashL.position.set(x,g+3,z); flashL.intensity=9*q; const c=clamp(1.15-D/(r*2.1),0,1); if(c>.1&&K.eye){ concuss=Math.max(concuss,c); Snd.ring(c); } }
  if(small&&Math.random()<.5) Snd.boom(D,.32,x,z);
  if(side===0&&P.alive&&D<r+2) damage(38*K.arm.ball*(1-D/(r+2))+6,{x,z}); return n; }

/* ---------- player ---------- */
let tank,heli,guy={},vm,muzzle; const opts={blood:store.get('blood',true),sens:store.get('sens',1)};
function buildModels(){ tank=tankModel(); heli=apacheModel(); scene.add(tank.g,heli.g); for(const k of['marine','gunner']){ const g=marineGeo(k==='gunner'),n=g.attributes.position.count; const i=new THREE.InstancedMesh(g,crowdMat,1); g.setAttribute('iA',new THREE.InstancedBufferAttribute(new Float32Array([0,.28,0,.06]),4)); g.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array([0,.6]),2)); i.customDepthMaterial=crowdDepth; i.castShadow=true; i.receiveShadow=true; i.frustumCulled=false; scene.add(i); guy[k]=i; }
  vm={marine:new THREE.Mesh(viewArms(false),machineMat()),gunner:new THREE.Mesh(viewArms(true),machineMat())}; { const g=new THREE.Mesh(modelGeo('m4'),new THREE.MeshStandardMaterial({map:getT('m4_c.jpg',1),normalMap:getT('m4_n.jpg'),roughnessMap:getT('m4_orm.jpg'),metalnessMap:getT('m4_orm.jpg'),metalness:.9,roughness:1,envMapIntensity:1.3})); g.rotation.y=Math.PI; vm.marine.add(g); } for(const k in vm){ vm[k].visible=false; vm[k].rotation.y=Math.PI; camera.add(vm[k]); } muzzle=new THREE.PointLight(0xffc070,0,14,2); camera.add(muzzle); muzzle.position.set(.15,-.1,-1.2); dressGun(); }
function newPlayer(){ K=KITS[kitId]; const ap=kitId==='apache'; P={x:0,z:battle.terrain==='hill'?2:battle.advance?8:kitId==='tank'?16:8.5,y:0,vx:0,vy:0,vz:0,yaw:0,pitch:ap?-.18:kitId==='tank'?-.08:0,hp:K.hp,alive:true,mag:K.p.mag,res:K.p.res,q:K.q.max,qcd:0,fcd:4,cd:0,rel:0,hurtT:9,bloom:0,rec:0,recY:0,bob:0,ads:0,body:0,streak:0,streakT:0,hitT:0,tur:0,ground:true,roll:0,pt:0}; if(ap){ P.z=-22; } const at=landSpot(K.eye?'eye':kitId); if(at) [P.x,P.z]=at; P.y=H(P.x,P.z)+(ap?at?.[2]||19:0); }
function damage(n,from){ if(!P.alive||mode!=='play'||army[1].broke) return; P.hp-=n; P.hurtT=0; shake=Math.min(1,shake+n*.016); if(n>1){ Snd.noise(0,.12,600,120,.5); } const a=Math.atan2(from.x-P.x,from.z-P.z)-P.yaw; $('dmg').style.transform=`translate(-50%,-50%) rotate(${-a}rad)`; $('dmg').style.opacity=Math.min(1,n/8); if(P.hp<=0){ P.hp=0; P.alive=false; P.dieT=0; if(!K.eye) burst(P.x,P.y+1,P.z,6,1,1); end(false,'You were lost in the wrong century.'); } }
const look=(o=tmpD)=>o.set(Math.sin(P.yaw)*Math.cos(P.pitch),Math.sin(P.pitch),Math.cos(P.yaw)*Math.cos(P.pitch));
function groundHit(o,d,max=320){ let p=0; for(let t=1;t<max;t+=t<40?1:2.5){ if(o.y+d.y*t<H(o.x+d.x*t,o.z+d.z*t)) { let a=p,b=t; for(let i=0;i<6;i++){ const m=(a+b)/2; if(o.y+d.y*m<H(o.x+d.x*m,o.z+d.z*m)) b=m; else a=m; } return b; } p=t; } return max; }
function rayMen(o,d,max){ const h=[],f=d.x*d.x+d.z*d.z; if(f<1e-4) return h; for(const s of men){ if(!s.side||!hittable(s)) continue; const t=((s.x-o.x)*d.x+(s.z-o.z)*d.z)/f; if(t<.2||t>max) continue; const ex=o.x+d.x*t-s.x,ez=o.z+d.z*t-s.z,R=s.d.r*(s.d.h>2?1.15:.95)+(COARSE?.35:.06)+t*.0012; if(ex*ex+ez*ez>R*R) continue; const y=o.y+d.y*t-s.y; if(y<-.1||y>s.d.h*(s.cr>.5?.72:1)+.08) continue; h.push({s,t,y}); } return h.sort((a,b)=>a.t-b.t); }
function aim(){ camera.getWorldPosition(tmpP); const o=tmpP.clone(),d=camera.getWorldDirection(V(0,0,0)); const g=groundHit(o,d),h=rayMen(o,d,g).find(q=>q.t>(K.eye?0:14)); const t=h?h.t:g; return {o,d,t,p:o.clone().addScaledVector(d,t)}; }
function firePrimary(){ const w=K.p; P.cd=60/w.rpm; P.mag--; stats.shots++; P.bloom=Math.min(1,P.bloom+.13); const A=aim(); let o=A.o,d=A.d;
  if(!K.eye){ o=gunPos(); d=A.p.clone().sub(o).normalize(); } const sp=w.spread*(K.eye?(1-P.ads*.72)*(1+P.bloom*1.1+Math.hypot(P.vx,P.vz)*.12):1); d=V(d.x+rnd(-sp,sp),d.y+rnd(-sp,sp),d.z+rnd(-sp,sp)).normalize();
  const g=groundHit(o,d); const wall=raySolid(o,d,g); let L=wall.t,pen=w.pen; const hs=rayMen(o,d,wall.t); if(hs.length) stats.hits++;
  if(w.boom){ L=hs.length?hs[0].t:wall.t; const e=o.clone().addScaledVector(d,L); timers.push({t:L/420,f:()=>burst(e.x,e.y,e.z,w.boom,.7,1,true)}); }
  else { for(const{s,t,y}of hs){ const head=s.d.h<2&&y>1.5; const dead=hurt(s,w.dmg*(head?2.5:1)*(pen<w.pen?.7:1),{p:1,dir:Math.atan2(d.x,d.z),bx:d.x,bz:d.z,hy:y,f:Math.min(7,2.6+w.dmg)}); if(dead&&head) stats.head++; strike(wears(s,y,d),o.x+d.x*(t-.3),o.y+d.y*(t-.3),o.z+d.z*(t-.3),d); P.hitT=.14; P.killHit=dead; dead?Snd.kill():Snd.hit(); pen-=s.d.hp>4?9:1; L=t; if(pen<=0) break; L=wall.t; } RAG.shot(o,d,L); if(L===wall.t&&L<300){ const e=o.clone().addScaledVector(d,L); strike(wall.b?(wall.b.k==='drum'?'wood':'rock'):'earth',e.x,e.y,e.z,d); const s=nearest(e.x,e.z,2,1); if(s) s.nv-=.05; } }
  const mo=K.eye?A.o.clone().addScaledVector(A.d,1).add(V(-Math.cos(P.yaw)*.12,-.12,Math.sin(P.yaw)*.12).multiplyScalar(1-P.ads*.6)):o; if(stats.shots%(w.boom?1:K.eye?3:2)===0||L>90) tracers.push({o:mo,dir:d,d:2,L,v:w.boom?420:520,len:w.boom?7:5,w:w.boom?1.6:.6});
  if(!K.eye){ flashAt(mo.x+d.x*.7,mo.y+d.y*.7,mo.z+d.z*.7,rnd(1,1.6),.045,5); if(Math.random()<.5) puff(mo.x+d.x,mo.y+d.y,mo.z+d.z,d.x,.4,d.z,{c:[.5,.5,.48],s:.3,gr:1.2,l:.9,a:.2}); } muzzle.intensity=K.eye?3.2:0;
  if(K.eye){ const r=(kitId==='gunner'?.0085:.0068)*(1-P.ads*.3); P.rec+=r; P.pitch+=r*.55; P.yaw+=rnd(-r,r)*.55; shotFeel(mo,d); } shake=Math.min(.5,shake+(K.eye?.03:.045)); Snd.gun(w.boom?'30':kitId==='tank'?'50':kitId==='gunner'?'mg':'ar'); if(stats.shots%3===0) shock(P.x,P.z,75,.2,'gun'); if(P.mag<=0) reload(); }
function gunPos(){ const o=V(0,0,0); if(kitId==='tank'){ tank.tur.localToWorld(o.set(.6,1.15,1)); } else heli.gun.getWorldPosition(o); return o; }
function reload(){ if(P.rel>0||P.mag>=K.p.mag) return; if(P.res<=0){ if(P.noAmmo!==time) HUD.note('mag'); return; } P.rel=K.p.rel; if(K.eye) reloadSound(); }
function shell(o,d,v,g,r,o2={}){ shells.push({p:o.clone(),v:d.clone().multiplyScalar(v),g,r,l:7,...o2}); }
function fireQ(){ if(P.qcd>0||P.q<=0) return; const A=aim(),k=kitId; P.qcd=K.q.cd; P.q--; if(k==='marine'){ shell(A.o,V(A.d.x,A.d.y+.05,A.d.z).normalize(),62,9.8,4.3); Snd.noise(0,.16,700,120,.8); Snd.tone(0,.12,110,45,.6); VM.marine.vp+=3; VM.marine.vx+=5; camKick(.5,0,.3); P.pitch+=.012; }
  if(k==='gunner'){ shell(A.o,A.d,120,2,5.6,{smoke:1}); Snd.boom(4,.55); VM.gunner.vp+=3.4; VM.gunner.vx+=6; camKick(1,.2,.6); P.pitch+=.02; shake+=.4; shock(P.x,P.z,35,.3,'blast'); }
  if(k==='tank'){ const o=tank.gun.localToWorld(V(0,0,5.5)),d=A.p.clone().sub(o); const l=d.length(); d.normalize(); d.y+=l*9.8/(2*260*260); shell(o,d,260,9.8,7.5,{tr:1}); tank.rc=1; shake+=.8; Snd.boom(3,1.1); shock(P.x,P.z,60,.45,'blast'); for(let i=0;i<22;i++) puff(o.x,o.y,o.z,d.x*rnd(2,20)+rnd(-3,3),rnd(-1,2),d.z*rnd(2,20)+rnd(-3,3),{c:i<6?[9,4,1]:[.4,.37,.33],s:rnd(.6,2),gr:2.4,l:i<6?.14:rnd(.7,1.8),a:.5,k:3}); for(let i=0;i<14;i++) puff(o.x+rnd(-3,3),H(o.x,o.z)+.3,o.z+rnd(-3,3),rnd(-5,5),rnd(.4,1.6),rnd(-5,5),{c:DUST(),s:1.4,gr:2.2,l:rnd(1,2.2),a:.45}); }
  if(k==='apache'){ for(let i=0;i<8;i++) timers.push({t:i*.09,f:()=>{ if(!P.alive) return; const a=aim(),o=heli.body.localToWorld(V(i%2?1.5:-1.5,-.5,1.2)),d=a.p.clone().sub(o).normalize(); d.x+=rnd(-.022,.022); d.y+=rnd(-.016,.016); d.z+=rnd(-.022,.022); shell(o,d.normalize(),150,1,3.7,{smoke:1}); Snd.noise(0,.5,3200,300,.5); shake+=.1; }}); } }
function fireF(){ if(P.fcd>0) return; const A=aim(),k=kitId; P.fcd=K.f.cd; const gx=A.p.x,gz=A.p.z;
  if(k==='marine'){ HUD.note('a10'); const rx=-Math.cos(P.yaw),rz=Math.sin(P.yaw); jet.t=0; jet.on=true; jet.x=gx; jet.z=gz; jet.dx=rx; jet.dz=rz; jet.h=Math.max(H(gx,gz),H(P.x,P.z))+34; Snd.brrt(); for(let i=0;i<46;i++) timers.push({t:1.15+i*.03,f:()=>{ const d=-46+i*2+rnd(-1,1); burst(gx+rx*d+rnd(-2.4,2.4),H(gx+rx*d,gz+rz*d)+.3,gz+rz*d+rnd(-2.4,2.4),2.5,1,1,i%5!==0); }}); timers.push({t:1.2,f:()=>shock(gx,gz,90,.9,'air')}); }
  if(k==='gunner'){ HUD.note('mortar'); for(let i=0;i<12;i++) timers.push({t:1.6+i*.3,f:()=>{ const x=gx+rnd(-11,11),z=gz+rnd(-8,8); Snd.tone(0,.3,1500,600,.06); timers.push({t:.3,f:()=>burst(x,H(x,z)+.3  ,z,4.4)}); }}); }
  if(k==='tank'){ const o=tank.gun.localToWorld(V(0,0,5.5)),f=A.p.clone().sub(o).normalize(); let n=0; for(const s of men){ if(!s.side||!live(s)) continue; const dx=s.x-o.x,dz=s.z-o.z,l=Math.hypot(dx,dz); if(l>60||(dx*f.x+dz*f.z)/l<.965) continue; if(Math.random()<.95-l/80&&hurt(s,7,{p:1,v:[f.x*rnd(8,15),rnd(2,5),f.z*rnd(8,15)]})) n++; } stats.best=Math.max(stats.best,n); P.hitT=.2; tank.rc=1; shake+=1; Snd.boom(2,1.2); shock(o.x+f.x*25,o.z+f.z*25,60,.9,'blast'); for(let i=0;i<30;i++) puff(o.x,o.y,o.z,f.x*rnd(5,50)+rnd(-6,6),rnd(-1,2),f.z*rnd(5,50)+rnd(-6,6),{c:i<9?[9,4,1]:[.45,.42,.38],s:rnd(.6,2.2),gr:3,l:i<9?.16:rnd(.8,2),a:.5,k:2.5}); }
  if(k==='apache'){ const c=men.filter(s=>s.side&&live(s)).map(s=>({s,v:s.d.hp*2+(s.boss?40:0)+s.fr-Math.hypot(s.x-gx,s.z-gz)*.45})).sort((a,b)=>b.v-a.v),ch=[]; for(const q of c){ if(ch.every(e=>Math.hypot(e.x-q.s.x,e.z-q.s.z)>9)) ch.push(q.s); if(ch.length===4) break; } ch.forEach((s,i)=>timers.push({t:i*.35,f:()=>{ if(!P.alive) return; const o=heli.body.localToWorld(V(i%2?2.3:-2.3,-.5,1)); shell(o,V(Math.sin(P.yaw),.25,Math.cos(P.yaw)),45,0,7,{smoke:1,home:s,hp:2.5}); Snd.noise(0,1,2400,200,.7); }})); } }
const jet={on:false}; 
const RK=new THREE.InstancedMesh(new THREE.CylinderGeometry(.05,.07,.7,8).rotateX(1.5708),new THREE.MeshStandardMaterial({color:0x4c5238}),40); RK.frustumCulled=false; scene.add(RK);
function stepShells(dt){ for(let i=shells.length-1;i>=0;i--){ const s=shells[i]; s.l-=dt; if(s.home){ const h=s.home,d=tv.set(h.x-s.p.x,h.y+1-s.p.y,h.z-s.p.z).normalize(),v=Math.min(130,s.v.length()+120*dt); s.v.normalize().lerp(d,1-Math.exp(-dt*4.5)).normalize().multiplyScalar(v); } s.v.y-=s.g*dt; const st=s.v.length()*dt,n=Math.ceil(st/1.2); let hit=s.l<0; for(let j=0;j<n&&!hit;j++){ s.p.addScaledVector(s.v,dt/n); const g=H(s.p.x,s.p.z); if(s.p.y<g+.1){ s.p.y=g+.2; hit=true; } else if(s.p.y<g+4.5){ const m=nearest(s.p.x,s.p.z,s.p.y<g+2.2?.9:0,1); if(m) hit=true; else for(const e of men) if(e.d.h>4&&e.side&&live(e)&&Math.hypot(e.x-s.p.x,e.z-s.p.z)<1.9){ hit=true; break; } } } if(s.smoke) for(let j=0;j<2;j++) puff(s.p.x-s.v.x*dt*j*.5,s.p.y-s.v.y*dt*j*.5,s.p.z-s.v.z*dt*j*.5,rnd(-.4,.4),.3,rnd(-.4,.4),{c:[.6,.59,.57],s:.3,gr:1,l:rnd(.7,1.5),a:.4}); if(hit){ burst(s.p.x,s.p.y,s.p.z,s.r,s.hp||1); shells.splice(i,1); } }
  let n=0; for(const s of shells){ if(n>39) break; q4.setFromUnitVectors(zA,tv.copy(s.v).normalize()); m4.compose(s.p,q4,ts.set(1.2,1.2,1.4)); RK.setMatrixAt(n++,m4); } RK.count=n; RK.instanceMatrix.needsUpdate=true; }
const stick={x:0,y:0}; const crate=new THREE.Group();
function stepPlayer(dt){
  const f=clamp((keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y,-1,1),r=clamp((keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x,-1,1); const sy=Math.sin(P.yaw),cy=Math.cos(P.yaw),l=Math.max(1,Math.hypot(f,r)); let L=LANE()-.5;
  P.hurtT+=dt; if(P.alive&&P.hurtT>4.5) P.hp=Math.min(K.hp,P.hp+(K.eye?13:3)*dt); P.streakT-=dt; if(P.streakT<=0) P.streak=0; P.hitT-=dt; P.qcd-=dt; P.fcd-=dt; P.cd-=dt; P.bloom=Math.max(0,P.bloom-dt*1.6);
  if(!P.alive){ P.dieT+=dt; return; }
  if(K.eye){ const run=(keys.ShiftLeft||stick.run)&&f>.5&&!P.ads2, sp=(run?6.6:3.9)*(kitId==='gunner'?.82:1)*(1-P.ads*.4); const tx=(sy*f-cy*r)/l*sp,tz=(cy*f+sy*r)/l*sp,a=1-Math.exp(-dt*(P.ground?11:2)); P.vx=lerp(P.vx,tx,a); P.vz=lerp(P.vz,tz,a); P.x+=P.vx*dt; P.z+=P.vz*dt; const g=footing(); if(P.ground&&keys.Space){ P.vy=5; P.ground=false; } if(!P.ground){ P.vy-=14*dt; P.y+=P.vy*dt; if(P.y<=g){ P.y=g; P.ground=true; P.land=Math.min(.16,-P.vy*.025); P.vy=0; } } else if(g<P.y-.4){ P.ground=false; P.vy=0; } else P.y=g; P.run=run; const v=Math.hypot(P.vx,P.vz),o=P.bob; P.bob+=v*dt*1.75; if(P.ground&&v>1&&(o/Math.PI|0)!==(P.bob/Math.PI|0)) Snd.noise(0,.09,run?900:600,150,run?.16:.08); P.land=(P.land||0)*Math.exp(-dt*7); P.ads2=keys.aim; P.ads=lerp(P.ads,keys.aim&&P.rel<=0?1:0,1-Math.exp(-dt*13)); P.pitch-=P.rec*.5*(1-Math.exp(-dt*9)); P.rec*=Math.exp(-dt*9);
    if(Math.hypot(P.x-crate.position.x,P.z-crate.position.z)<2.6&&(P.res<K.p.res||P.q<K.q.max)){ P.res=K.p.res; P.q=K.q.max; HUD.note('crate'); Snd.noise(0,.1,2000,900,.3,'bandpass',3); } }
  if(kitId==='tank'){ P.sp=lerp(P.sp||0,f*(f>0?12:6),1-Math.exp(-dt*1.6)); P.body-=r*dt*1.15*(f<0?-1:1); P.x+=Math.sin(P.body)*P.sp*dt; P.z+=Math.cos(P.body)*P.sp*dt; P.y=H(P.x,P.z); P.vx=Math.sin(P.body)*P.sp; P.vz=Math.cos(P.body)*P.sp; L-=2; if(Math.abs(P.sp)>2){ for(const s of men) if(s.side&&live(s)&&s.d.h<4){ const ex=s.x-P.x,ez=s.z-P.z,a=ex*Math.sin(P.body)+ez*Math.cos(P.body),b=ex*Math.cos(P.body)-ez*Math.sin(P.body); if(Math.abs(a)<4.4&&Math.abs(b)<2.2) kill(s,{p:1,v:[P.vx*.6+rnd(-2,2),rnd(1,3),P.vz*.6+rnd(-2,2)]}); } if(Math.random()<.5) for(const q of[1.5,-1.5]) puff(P.x-Math.sin(P.body)*3.5+Math.cos(P.body)*q,P.y+.3,P.z-Math.cos(P.body)*3.5-Math.sin(P.body)*q,rnd(-1,1),rnd(.5,1.6),rnd(-1,1),{c:DUST(),s:.8,gr:1.8,l:1.6,a:.35}); } if((P.pt-=dt)<0){ P.pt=1; shock(P.x,P.z,38,.28,'machine',1); } P.ads=lerp(P.ads,keys.aim?1:0,.15); }
  if(kitId==='apache'){ const u=(keys.Space?1:0)-(keys.KeyC||keys.ShiftLeft?1:0)+(stick.up||0),sp=23,a=1-Math.exp(-dt*1.5); P.vx=lerp(P.vx,(sy*f-cy*r)/l*sp,a); P.vz=lerp(P.vz,(cy*f+sy*r)/l*sp,a); P.vy=lerp(P.vy,u*10,1-Math.exp(-dt*2.5)); P.x+=P.vx*dt; P.z+=P.vz*dt; P.y+=P.vy*dt; const g=H(P.x,P.z); P.y=clamp(P.y,g+4,Math.max(g+4,62)); L=150; if(P.y-g<16&&Math.random()<dt*34){ const q=rnd(6.28); puff(P.x+Math.cos(q)*5,g+.3,P.z+Math.sin(q)*5,Math.cos(q)*11,rnd(.3,1.2),Math.sin(q)*11,{c:DUST(),s:1.2,gr:2.2,l:1.5,a:.3}); } if((P.pt-=dt)<0){ P.pt=1; shock(P.x,P.z,Math.max(20,58-(P.y-g)*.6),.3,'machine',1); } P.ads=lerp(P.ads,keys.aim?1:0,.15); }
  P.x=clamp(P.x,-L,L); P.z=clamp(P.z,-125,150); if(kitId==='apache'&&T.kind==='pass') P.x=clamp(P.x,-22,80); landKeep(dt);
  if(P.rel>0){ P.rel-=dt; if(P.rel<=0){ const n=Math.min(K.p.mag-P.mag,P.res); P.mag+=n; P.res-=n; } } else if(keys.fire&&P.cd<=0&&P.mag>0) firePrimary(); else if(keys.fire&&P.mag<=0) reload();
}
function placeCamera(dt){
  const s2=shake*shake*.9; let ji=0; shake=Math.max(0,shake-dt*1.7); const j=()=>tremor(ji++)*s2; for(const k in vm) vm[k].visible=false; tank.g.visible=kitId==='tank'; heli.g.visible=kitId==='apache'&&(mode!=='play'||P.alive); guy.marine.visible=guy.gunner.visible=false;
  if(mode==='menu'){ guy.marine.visible=kitId==='marine'; guy.gunner.visible=kitId==='gunner'; for(const k in guy) if(guy[k].visible) ANIM.marine(guy[k]); }
  const d=look(V(0,0,0)); let fov=COARSE?78:72;
  if(kitId==='tank'){ tank.g.position.set(P.x,P.y,P.z); const e=2.5,px=(H(P.x+Math.sin(P.body)*e,P.z+Math.cos(P.body)*e)-H(P.x-Math.sin(P.body)*e,P.z-Math.cos(P.body)*e))/(2*e); tank.g.rotation.set(-Math.atan(px)-(P.sp||0)*.004,P.body,0,'YXZ'); let a=((P.yaw-P.body-P.tur+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; P.tur+=clamp(a,-dt*2.4,dt*2.4); tank.tur.rotation.y=P.tur; tank.gun.rotation.x=-clamp(P.pitch+.1,-.12,.3); tank.rc=(tank.rc||0)*Math.exp(-dt*6); tank.gun.position.z=1.6-tank.rc*.7; }
  if(kitId==='apache'){ heli.g.position.set(P.x,P.y+Math.sin(time*1.3)*.15,P.z); const vf=P.vx*Math.sin(P.yaw)+P.vz*Math.cos(P.yaw),vr=-P.vx*Math.cos(P.yaw)+P.vz*Math.sin(P.yaw); heli.g.rotation.y=P.yaw; heli.body.rotation.x=lerp(heli.body.rotation.x,vf*.014,.1); heli.body.rotation.z=lerp(heli.body.rotation.z,vr*.018,.1); heli.rot.rotation.y+=dt*31; heli.tail.rotation.x+=dt*44; heli.gun.rotation.x=-P.pitch-heli.body.rotation.x; }
  if(mode==='menu') return;
  if(K.eye){ const v=Math.hypot(P.vx,P.vz)/6.6,b=Math.sin(P.bob)*.02*v,b2=Math.abs(Math.cos(P.bob))*.055*v; let ey=K.eye-(P.land||0)+b2; if(!P.alive) ey=Math.max(.3,1.7-P.dieT*2.6); camera.position.set(P.x-Math.cos(P.yaw)*b,P.y+ey,P.z+Math.sin(P.yaw)*b); tv.copy(camera.position).add(d); camera.lookAt(tv); camera.rotateZ(j()*.03+b*.25+(P.alive?0:Math.min(1,P.dieT*1.8))); camera.rotateX(j()*.025); camera.rotateY(j()*.02); headKnock(); fov=lerp(fov,46,P.ads)+(P.run?5:0);
    const g=vm[kitId]; g.visible=P.alive; gunPose(g,v,dt); }
  else { const ap=kitId==='apache',z=P.ads,back=lerp(ap?15:11.5,ap?6:5,z),up=lerp(ap?4.6:4.9,ap?2.6:3.5,z); camera.position.set(P.x-Math.sin(P.yaw)*back*Math.cos(P.pitch*.5)-Math.cos(P.yaw)*(ap?0:1.4)*(1-z),P.y+up-P.pitch*back*.55,P.z-Math.cos(P.yaw)*back*Math.cos(P.pitch*.5)+Math.sin(P.yaw)*(ap?0:1.4)*(1-z)); camera.position.y=Math.max(camera.position.y,H(camera.position.x,camera.position.z)+1); tv.copy(camera.position).add(d); camera.lookAt(tv); camera.rotateZ(j()*.02); camera.rotateX(j()*.015); headKnock(); fov=lerp(fov,44,z); }
  if(innerWidth<innerHeight) fov=Math.min(92,fov+14); if(Math.abs(camera.fov-fov)>.05){ camera.fov=fov; camera.updateProjectionMatrix(); }
}

/* ---------- battle flow ---------- */
function stepBattle(dt){ time+=dt; buildGrid(); RIDERS.step(dt); stepRanks(dt); for(let i=0;i<men.length;i++) stepMan(men[i],i,dt); for(let i=timers.length-1;i>=0;i--){ const t=timers[i]; t.t-=dt; if(t.t<=0){ timers.splice(i,1); t.f(); } } stepShots(dt); stepShells(dt); RAG.step(dt);
  let c=[0,0],v=[0,0],near=0; for(const s of men){ if(s.left) v[1]+=.38; if(s.st==='dead'||s.st==='gone'||s.st==='hurt') continue; c[s.side]++; v[s.side]+=s.st==='wait'?1:s.st==='flee'?.12:.4+.6*Math.min(1,s.nv*1.3); if(live(s)&&s.td<4) near++; }
  for(const k of[0,1]){ army[k].mor=clamp(v[k]/army[k].n,0,1); army[k].live=c[k]; }
  const act=men.some(s=>s.side&&live(s)&&s.st!=='flee'); let lv=0; for(const s of men) if(s.side&&live(s)&&s.st!=='flee') lv++; const nw=waves.find(w=>!w.done); if(nw&&(time>=nw.t||lv<14)) arrive(nw);
  if(mode==='play'){ const e=clamp((army[1].mor-.3)/.7,0,1),a=clamp((army[0].mor-.2)/.8,0,1); army[1].bar=e; army[0].bar=a; if(!army[0].charge&&!battle.square&&e<.42&&a>.15){ army[0].charge=true; HUD.note('up'); Snd.horn(165); for(const s of men) if(!s.side&&live(s)) s.nv=1; }
    if(!army[1].broke&&!army[0].broke){ if(e<=0) { army[1].broke=true; for(const w of waves) if(!w.done){ for(const s of men) if(s.w===w) s.st='gone'; w.done=true; } end(true); } else if(a<=0){ army[0].broke=true; end(false,'Your line broke and ran.'); } }
    Snd.set(Snd.crowd,clamp(near*.0022,0,.3)+(army[1].broke?.25:0),army[1].broke?760:520); Snd.set(Snd.crowd2,clamp(near*.0009,0,.13)); const ap=kitId==='apache',tk=kitId==='tank'; if(ap&&P.alive&&Snd.ctx){ const g=.28+.24*Math.sin(time*68); Snd.eng.g.gain.value=g; Snd.eng.l.frequency.value=170; } else Snd.set(Snd.eng,tk&&P.alive?.35+Math.abs(P.sp||0)*.02:0,90+Math.abs(P.sp||0)*7); } }
let ending=null;
function end(win,why){ if(ending) return; ending={win,why,t:win?5.5:2.8}; if(win){ HUD.note('run'); Snd.horn(196); slow=.35; setTimeout(()=>slow=1,1500); } }
function score(win){ const surv=army[0].live/army[0].n; return Math.round((stats.kills*10+stats.fled*6+(stats.boss?400:0)+(win?2500+surv*2500:0))*K.mult); }
function result(){ const{win,why}=ending; mode='result'; release(); const s=score(win),surv=Math.round(army[0].live/army[0].n*100),bk='best.'+(battle.id||battle.name),old=store.get(bk,0),t=Math.round(time),ac=stats.shots?Math.round(stats.hits/stats.shots*100):0; if(s>old) store.set(bk,s); if(win){ const w=store.get('won',{}); w[battle.id||battle.name]=1; store.set('won',w); }
  const txt=win?battle.win:battle.lose; $('r-year').textContent=battle.year+(win?', revised':', unchanged'); $('r-title').textContent=txt[0]; $('r-body').textContent=(why?why+' ':'')+txt[1]; const rows=[['Score',s.toLocaleString()+(s>old&&old?' (new best)':'')],['Felled by you',stats.kills],['Ran for their lives',stats.fled],['Most in one blast',stats.best],['Your line still standing',surv+'%'],['Accuracy',ac+'%'],['Time',(t/60|0)+':'+String(t%60).padStart(2,'0')]]; $('r-stats').replaceChildren(...rows.map(([a,b])=>{ const d=document.createElement('div'),x=document.createElement('dt'),y=document.createElement('dd'); x.textContent=a; y.textContent=b; d.append(x,y); return d; }));
  shareText=`Wrong Century: ${battle.name}, ${battle.year}\n${win?'“'+txt[0]+'”':'History stayed the way it was.'}\n${K.n}, ${stats.kills} felled, ${stats.fled} ran, ${surv}% of my line standing\nScore ${s.toLocaleString()}. Beat it.`; $('r-copy').textContent='Copy result'; show('result'); }
let shareText='';

/* ---------- screens ---------- */
function show(id){ for(const k of['menu','hud','pause','result','forge']) $(k).hidden=k!==id&&!(k==='hud'&&(id==='pause')); document.body.dataset.s=id; }
let customs=store.get('customs',[]).map(clean).filter(Boolean);
function menuLists(){ const won=store.get('won',{}); $('battles').replaceChildren(...[...BATTLES,...customs].map(b=>{ const e=document.createElement('button'),n=document.createElement('b'),y=document.createElement('span'); e.type='button'; n.textContent=b.name; y.textContent=b.year+(won[b.id||b.name]?' ✓':''); e.append(n,y); e.setAttribute('aria-pressed',b===battle); e.onclick=()=>choose(b); return e; }));
  $('kits').replaceChildren(...Object.entries(KITS).map(([k,v])=>{ const e=document.createElement('button'),n=document.createElement('b'),y=document.createElement('span'); e.type='button'; n.textContent=v.n; y.textContent=v.s; e.append(n,y); e.setAttribute('aria-pressed',k===kitId); e.onclick=()=>{ kitId=k; store.set('kit',k); newPlayer(); heroPose(); menuLists(); }; return e; }));
  $('m-place').textContent=battle.place; $('m-fact').textContent=battle.fact; const bs=store.get('best.'+(battle.id||battle.name),0); $('m-goal').textContent=`You join ${battle.side} against ${battle.foe}. ${battle.goal}${bs?' Your best: '+bs.toLocaleString()+'.':''}`; $('m-del').hidden=!customs.includes(battle); }
function heroPose(){ [P.x,P.z]=landSpot('hero')||[0,battle.terrain==='hill'?4:18]; if(kitId==='tank'){ P.z+=3; P.body=.35; P.yaw=.05; } else P.yaw=.25; P.y=H(P.x,P.z); if(kitId==='apache'){ P.y+=6.5; P.yaw=.5; P.z+=2; } for(const k of['marine','gunner']){ m4.makeRotationY(P.yaw); m4.setPosition(P.x,P.y,P.z); guy[k].setMatrixAt(0,m4); guy[k].instanceMatrix.needsUpdate=true; } }
function choose(b){ loadBattle(b); newPlayer(); heroPose(); store.set('battle',b.id||b.name); menuLists(); placeCrate(); ending=null; }
function toMenu(){ mode='menu'; paused=false; release(); choose(battle); show('menu'); Snd.set(Snd.eng,0); Snd.set(Snd.crowd,.02); Snd.set(Snd.crowd2,0); resize(); }
function placeCrate(){ const z=battle.terrain==='pass'?-4:battle.advance?-14:-9; const[cx,cz]=landSpot('crate')||[4,z]; crate.position.set(cx,H(cx,cz),cz); }
function deploy(){ Snd.init(); mode='play'; paused=false; ending=null; loadBattle(battle); newPlayer(); placeCamera(.016); RAG.rehearse(); PERF.warm(); placeCrate(); for(const k in keys) keys[k]=false; show('hud'); camera.clearViewOffset(); $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go'); Snd.horn(110); Snd.boom(1,.5); HUD.start(); grab(); shock(P.x,P.z,12,.5,'arrival',0); }
let locked=false,lockFail=false; const cv=renderer.domElement;
function grab(){ if(COARSE) return; try{ const p=cv.requestPointerLock(); p?.catch?.(()=>{ lockFail=true; }); }catch{ lockFail=true; } } function release(){ if(document.pointerLockElement) document.exitPointerLock(); }
function pause(v){ if(mode!=='play'||ending) return; paused=v; if(v){ for(const k in keys) keys[k]=false; show('pause'); release(); Snd.ctx?.suspend(); } else { show('hud'); Snd.ctx?.resume(); grab(); } }
document.addEventListener('pointerlockchange',()=>{ const l=!!document.pointerLockElement; if(locked&&!l&&mode==='play'&&!paused) pause(true); locked=l; }); document.addEventListener('pointerlockerror',()=>lockFail=true);
addEventListener('keydown',e=>{ if(mode!=='play') return; if(e.code==='Escape'||e.code==='KeyP'){ pause(!paused); return; } if(paused) return; keys[e.code]=true; if(['Space','ArrowUp','ArrowDown','Tab'].includes(e.code)) e.preventDefault(); if(e.repeat||!P.alive) return; if(e.code==='KeyR') reload(); if(e.code==='KeyQ'||e.code==='KeyG') fireQ(); if(e.code==='KeyF') fireF(); });
addEventListener('keyup',e=>keys[e.code]=false); addEventListener('blur',()=>{ if(mode==='play'&&!paused) pause(true); }); document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(true); });
cv.addEventListener('mousedown',e=>{ if(mode!=='play'||paused||COARSE) return; if(!locked&&!lockFail) grab(); if(e.button===0) keys.fire=true; if(e.button===2) keys.aim=true; }); addEventListener('mouseup',e=>{ if(e.button===0) keys.fire=false; if(e.button===2) keys.aim=false; }); addEventListener('contextmenu',e=>{ if(mode==='play') e.preventDefault(); });
function turn(dx,dy,k=1){ if(!P.alive) return; const s=.0021*opts.sens*k*(1-P.ads*.45); P.yaw-=dx*s; P.pitch=clamp(P.pitch-dy*s,kitId==='tank'?-.5:-1.35,kitId==='apache'?.5:1.3); P.mx=dx; P.my=dy; }
addEventListener('mousemove',e=>{ if(mode==='play'&&!paused&&!COARSE&&(locked||lockFail)){ if(Math.abs(e.movementX)<400) turn(e.movementX,e.movementY); P.edge=lockFail?(e.clientX<30?-1:e.clientX>innerWidth-30?1:0):0; } });
// touch
const tc={}; function tStart(e){ if(mode!=='play'||paused) return; for(const t of e.changedTouches){ const b=t.target.closest?.('[data-k]'); if(b){ const k=b.dataset.k; if(k==='q') fireQ(); else if(k==='f') fireF(); else if(k==='r') reload(); else if(k==='aim') keys.aim=!keys.aim; else if(k==='up') stick.up=1; else if(k==='dn') stick.up=-1; else if(k==='pause') pause(true); else if(k==='fire') keys.fire=true; tc[t.identifier]={k:k==='fire'?'look':'btn',b:k,x:t.clientX,y:t.clientY}; } else if(t.clientX<innerWidth*.42){ tc[t.identifier]={k:'move',x:t.clientX,y:t.clientY}; const s=$('stick'); s.style.left=t.clientX+'px'; s.style.top=t.clientY+'px'; s.hidden=false; } else tc[t.identifier]={k:'look',x:t.clientX,y:t.clientY}; } e.preventDefault(); }
function tMove(e){ for(const t of e.changedTouches){ const c=tc[t.identifier]; if(!c) continue; const dx=t.clientX-c.x,dy=t.clientY-c.y; if(c.k==='look'){ turn(dx,dy,2.3); c.x=t.clientX; c.y=t.clientY; } if(c.k==='move'){ const l=Math.max(1,Math.hypot(dx,dy)/52); stick.x=dx/52/l; stick.y=dy/52/l; stick.run=dy<-75; $('knob').style.transform=`translate(${stick.x*38}px,${stick.y*38}px)`; } } e.preventDefault(); }
function tEnd(e){ for(const t of e.changedTouches){ const c=tc[t.identifier]; if(!c) continue; if(c.k==='move'){ stick.x=stick.y=0; stick.run=false; $('stick').hidden=true; } if(c.b==='fire') keys.fire=false; if(c.b==='up'||c.b==='dn') stick.up=0; delete tc[t.identifier]; } }
for(const el of[cv,$('touch')]){ el.addEventListener('touchstart',tStart,{passive:false}); el.addEventListener('touchmove',tMove,{passive:false}); el.addEventListener('touchend',tEnd); el.addEventListener('touchcancel',tEnd); } if(COARSE) document.body.classList.add('coarse');

/* ---------- HUD ---------- */
let hudT=0;
function hud(dt){ const ch=$('cross'); ch.style.setProperty('--g',(6+P.bloom*13+(K.eye?Math.hypot(P.vx,P.vz)*1.6:0))*(1-P.ads*.7)+'px'); ch.classList.toggle('hit',P.hitT>0); ch.classList.toggle('dot',!!K.eye&&P.ads>.55); ch.style.opacity=P.alive?1:0; $('dmg').style.opacity=Math.max(0,$('dmg').style.opacity-dt*1.2); if((hudT-=dt)>0) return; hudT=.05; HUD.tick(); }

/* ---------- battle builder ---------- */
const FU=Object.keys(UNITS).filter(k=>!UNITS[k].boss&&!UNITS[k].of),OURS=FU.filter(k=>!FOE_ONLY.includes(k)&&!UNITS[k].noally);
function clean(o){ try{ if(!o||typeof o!=='object') return null; const t=(v,n,d='')=>String(v??d).slice(0,n),u=v=>FU.includes(v)?v:'persian',N=(v,a,b)=>clamp(Math.round(+v)||a,a,b); const A=UNITS[u(o.au)].noally?'union':OURS.includes(o.au)?o.au:'hoplite',E=u(o.eu),E2=o.eu2==='none'?'none':u(o.eu2),at=['front','flanks','ring','rear'].includes(o.at)?o.at:'front',n1=N(o.en,10,500),n2=N(o.en2,1,200),cap=(k,n)=>UNITS[k].h>4?Math.min(n,24):UNITS[k].gun?Math.min(n,12):n; const mk=(t0,k,n,a,x={})=>({t:t0,u:k,n:Math.max(1,cap(k,n)),a,d:92,w:UNITS[k].gun?6:34,...(UNITS[k].gun?{gap:9,hold:1}:{}),...x});
    const shut=o.terrain==='landwall'&&(at==='ring'||at==='rear'); // the city wall is whole behind you: they come along it instead
    const g1=a=>shut?[mk(a,E,n1/4|0,0),mk(a,E,n1/8|0,93,{w:6,d:84}),mk(a+14,E,n1/8|0,-93,{w:6,d:84,msg:'Inside the walls'})]:at==='flanks'?[mk(a,E,n1/4|0,60),mk(a,E,n1/4|0,-60)]:at==='ring'?[mk(a,E,n1/2|0,0,{ring:1,d:78})]:at==='rear'?[mk(a,E,n1/4|0,0),mk(a+14,E,n1/4|0,180,{msg:'Behind you'})]:[mk(a,E,n1/2|0,0)];
    return {custom:1,src:{name:t(o.name,40,'Untitled battle'),year:t(o.year,16,'Once'),win:t(o.win,300),au:A,an:N(o.an,0,300),eu:E,en:n1,eu2:E2,en2:n2,at,terrain:TERRAINS[o.terrain]?o.terrain:'plain',sky:SKIES[o.sky]?o.sky:'noon',cm:t(o.cm,30)},
      name:t(o.name,40,'Untitled battle')||'Untitled battle',year:t(o.year,16,'Once'),place:'A battle from the workshop',side:UNITS[A].n,foe:UNITS[E].n,terrain:TERRAINS[o.terrain]?o.terrain:'plain',sky:SKIES[o.sky]?o.sky:'noon',fact:`${UNITS[A].n} face ${n1} ${UNITS[E].n.toLowerCase()}${E2!=='none'?' and '+cap(E2,n2)+' '+UNITS[E2].n.toLowerCase():''}.`,goal:'Break them.',allies:[{u:A,n:Math.max(4,cap(A,N(o.an,4,300))),w:30}],waves:[...g1(0),...(E2!=='none'?[mk(28,E2,n2,at==='ring'&&!shut?180:20,{msg:UNITS[E2].n})]:[]),...g1(55)],boss:t(o.cm,30)?{name:t(o.cm,30),t:55,a:0,d:112,u:'pcommander'}:null,barks:['“What in the name of every god is that?”','“Nobody mentioned this at training.”'],win:['History has been edited',t(o.win,300)||'Scholars are still arguing about the footprints.'],lose:['History holds','Nothing changed, except for one very confusing burial.']}; }catch{ return null; } }
const enc=o=>'WC1.'+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,''), dec=s=>{ const m=String(s).match(/WC1\.([\w-]+)/); if(!m) return null; try{ return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))); }catch{ return null; } };
const FF=['name','year','win','au','an','eu','en','eu2','en2','at','terrain','sky','cm'];
function forgeInit(){ const opt=(id,l)=>$('f-'+id).replaceChildren(...l.map(([v,t])=>new Option(t,v))),ul=FU.map(k=>[k,UNITS[k].n]); opt('au',ul.filter(u=>!UNITS[u[0]].gun&&OURS.includes(u[0]))); opt('eu',ul.filter(u=>!UNITS[u[0]].gun)); opt('eu2',[['none','Nobody else'],...ul]); opt('terrain',Object.entries(TERRAINS)); opt('sky',Object.entries(SKIES).map(([k,v])=>[k,v.n])); opt('at',[['front','Head on'],['flanks','Both flanks'],['ring','Every direction'],['rear','Front and rear']]);
  const d=store.get('draft',{name:'Elephants at Hastings',year:'1066, sort of',win:'The Bayeux Tapestry is now mostly elephants.',au:'huscarl',an:120,eu:'norman',en:240,eu2:'elephant',en2:12,at:'front',terrain:'hill',sky:'snow',cm:'Hannibal, lost'}); FF.forEach(k=>$('f-'+k).value=d[k]??''); const ch=()=>{ store.set('draft',form()); $('f-code').value=enc(clean(form()).src); $('f-msg').textContent=''; }; $('forge').addEventListener('input',e=>{ if(e.target.id!=='f-code') ch(); }); ch(); }
const form=()=>Object.fromEntries(FF.map(k=>[k,$('f-'+k).value]));
function addCustom(b){ customs=customs.filter(c=>c.name!==b.name); customs.push(b); store.set('customs',customs.map(c=>c.src)); show('menu'); choose(b); }
async function copy(t,btn){ try{ await navigator.clipboard.writeText(t); btn.textContent='Copied'; }catch{ btn.textContent='Could not copy'; } }

/* ---------- start ---------- */
// A battle starts once its sky and ground have arrived. The mouse is taken at the click, while the browser still allows it.
let going=0; function go(){ if(going) return; if(seen>=pend) return deploy(); grab(); $('load').hidden=false; document.body.classList.add('wait'); const t0=performance.now(); going=setInterval(()=>{ if(seen<pend&&performance.now()-t0<20000) return; clearInterval(going); going=0; document.body.classList.remove('wait'); deploy(); },60); }
function bind(){ $('go').onclick=go; $('p-resume').onclick=()=>pause(false); $('p-restart').onclick=()=>deploy(); $('p-quit').onclick=toMenu; $('r-again').onclick=go; $('r-menu').onclick=toMenu; $('r-copy').onclick=e=>copy(shareText,e.target);
  $('m-forge').onclick=()=>show('forge'); $('f-back').onclick=()=>show('menu'); $('f-play').onclick=()=>addCustom(clean(form())); $('f-copy').onclick=e=>copy($('f-code').value,e.target); $('f-load').onclick=()=>{ const b=dec($('f-code').value); if(!b){ $('f-msg').textContent='That code is not a battle. Codes start with WC1.'; return; } FF.forEach(k=>$('f-'+k).value=b.src[k]??''); store.set('draft',form()); addCustom(b); }; $('m-del').onclick=()=>{ customs=customs.filter(c=>c!==battle); store.set('customs',customs.map(c=>c.src)); choose(BATTLES[0]); };
  $('o-gfx').value=gfx; $('o-gfx').onchange=e=>{ gfx=e.target.value; store.set('gfx',gfx); resize(); if(mode==='menu') choose(battle); }; $('o-blood').checked=opts.blood; $('o-blood').onchange=e=>{ opts.blood=e.target.checked; store.set('blood',opts.blood); }; $('o-sound').checked=Snd.on; $('o-sound').onchange=()=>Snd.toggle(); $('o-sens').value=opts.sens; $('o-sens').oninput=e=>{ opts.sens=+e.target.value; store.set('sens',opts.sens); }; addEventListener('resize',resize); }
const cb=new Build(1); cb.box(1.3,.7,.8,0x59603f,0,.35,0); cb.box(1.34,.06,.84,0x3c412c,0,.72,0); const jetM=new THREE.Mesh(jetGeo(),machineMat()); jetM.visible=false; jetM.castShadow=true; scene.add(jetM);
const beam=new THREE.Mesh(new THREE.CylinderGeometry(.25,.5,26,12,1,true).translate(0,13,0),new THREE.MeshBasicMaterial({color:0xa6ff3e,transparent:true,opacity:.16,depthWrite:false,side:2,fog:false})); { const c=new THREE.Mesh(modelGeo('crate',1.5),new THREE.MeshStandardMaterial({map:getT('crate_c.jpg',1),normalMap:getT('crate_n.jpg'),roughness:.85})); c.castShadow=true; crate.add(c,beam); scene.add(crate); }
const rainG=new THREE.BufferGeometry(); { const a=[]; for(let i=0;i<1400;i++) a.push(rnd(-22,22),rnd(-4,16),rnd(-22,22)); rainG.setAttribute('position',new THREE.Float32BufferAttribute(a.flatMap((v,i)=>i%3===2?[a[i-2],a[i-1],v,a[i-2],a[i-1]+.8,v]:[]),3)); } const rain=new THREE.LineSegments(rainG,new THREE.LineBasicMaterial({color:0xc9d3d6,transparent:true,opacity:.13,fog:false})); rain.frustumCulled=false; scene.add(rain);
const snow=new THREE.Points(rainG,new THREE.PointsMaterial({color:0xffffff,size:.07,transparent:true,opacity:.85,fog:false})); snow.material.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <map_particle_fragment>','diffuseColor.a*=smoothstep(.5,.15,length(gl_PointCoord-.5));'); }; snow.frustumCulled=false; scene.add(snow);
function weather(dt){ const s=SKIES[battle.sky]; rain.visible=!!s.rain; snow.visible=!!s.snow; const w=s.rain?rain:snow; if(!w.visible) return; w.position.set(camera.position.x,camera.position.y-((time*(s.rain?17:1.6))%(s.rain?5:4))+3,camera.position.z); if(battle.sky==='smoke') return; }
let last=0,slowF=0,lastAuto=0;
function draw(){ PERF.frame(); grade&&Object.assign(grade.uniforms.hurt,{value:clamp(1-P.hp/K.hp,0,1)*(mode==='play'?.9:0)}); if(grade){ grade.uniforms.shock.value=concuss; grade.uniforms.adm.value=EXPO; } if(composer){ const f=Math.tan(camera.fov*Math.PI/360); grade.uniforms.pj.value.set(f*camera.aspect,f); grade.uniforms.tZ.value=composer.readBuffer.depthTexture; composer.render(); } else renderer.render(scene,camera); }
function update(dt){
  U.t.value+=dt; flashL.intensity*=Math.exp(-dt*9); muzzle.intensity*=Math.exp(-dt*40); concuss=Math.max(0,concuss-dt*.55);
  if(mode==='menu'||mode==='forge'){ time+=dt; buildGrid(); for(const s of men){ s.y=H(s.x,s.z); s.ph+=dt*1.1; s.stride=.1; if(s.st==='adv'||s.st==='stand'){ s.stride=.2; } } const a=Math.sin(time*.07)*.35+.5,ap=kitId==='apache',tk=kitId==='tank',r=ap?19:tk?12.5:4.4,cy=P.y+(ap?.6:tk?1.9:1.35); camera.position.set(P.x+Math.sin(a)*r,cy+(ap?-1.5:tk?1.2:.15),P.z+Math.cos(a)*r); camera.position.y=Math.max(camera.position.y,H(camera.position.x,camera.position.z)+.5); tv.set(P.x,cy-(ap?0:.1),P.z); camera.lookAt(tv); const wide=innerWidth>760; camera.fov=wide?50:56; camera.setViewOffset(innerWidth,innerHeight,wide?-Math.min(460,innerWidth*.42)*.5:0,wide?0:innerHeight*.29,innerWidth,innerHeight); }
  else { const n=Math.ceil(dt/.034); for(let i=0;i<n;i++){ stepPlayer(dt/n); stepBattle(dt/n); } if(P.edge&&lockFail) turn(P.edge*9,0); }
  if(jet.on){ jet.t+=dt; const d=(jet.t-1.75)*125; jetM.visible=true; jetM.position.set(jet.x+jet.dx*d,jet.h+Math.max(0,d)*.14,jet.z+jet.dz*d); jetM.rotation.set(-.05-Math.max(0,d)*.0007,Math.atan2(jet.dx,jet.dz),0,'YXZ'); if(jet.t>4.6){ jet.on=false; jetM.visible=false; } }
  crate.visible=mode==='play'&&!!K.eye; beam.material.opacity=.1+.05*Math.sin(time*3)+(P.res<K.p.mag*2?.16:0);
  placeCamera(dt); stepPuffs(dt); stepFeel(dt); weather(dt); RAG.draw(); crowdDraw(); const c=mode==='menu'?P:camera.position,D=sunL.userData.d,ox=c.x+(mode==='play'?Math.sin(P.yaw)*26:0),oz=c.z+(mode==='play'?Math.cos(P.yaw)*26:0),sn=.5,x=Math.round(ox/sn)*sn,z=Math.round(oz/sn)*sn,y=H(x,z); sunL.target.position.set(x,y,z); sunL.position.set(x+D.x*150,y+D.y*150,z+D.z*150); lookFrame(dt);
  if(mode==='play') hud(dt);
  if(ending&&mode==='play'){ ending.t-=dt; if(ending.t<=0) result(); }
}
function frame(t){ requestAnimationFrame(frame); const raw=Math.min(.1,(t-last)/1000||.016); last=t; if(paused) return; update(raw*slow); draw();
  if(seen>=pend&&!window.__noauto){ slowF=lerp(slowF,raw,raw>.08?.15:.03); if(slowF>.037&&t>4000&&t-lastAuto>3500&&gfx!=='low'){ lastAuto=t; slowF=.016; gfx=gfx==='high'?'medium':'low'; $('o-gfx').value=gfx; resize(); } } }
buildModels(); HUD.init(); forgeInit(); bind(); resize(); clearMarks(); { const id=store.get('battle',''),b=[...BATTLES,...customs].find(b=>(b.id||b.name)===id)||BATTLES[0]; battle=b; K=KITS[kitId]||KITS[kitId='marine']; P={x:0,y:0,z:0,alive:true}; choose(b); } show('menu'); if(!window.__manual) requestAnimationFrame(frame);
