// The battle: soldiers, nerve, weapons, player, screens.
const $=id=>document.getElementById(id);
let battle=BATTLES[0],kitId=store.get('kit','marine'),mode='menu',paused=false,time=0,slow=1;
let men=[],types={},waves=[],shots=[],shells=[],timers=[],boss=null,stats,army,P,K,shake=0,concuss=0;
const keys={},m4=new THREE.Matrix4(),col=new THREE.Color();

/* ---------- soldiers ---------- */
// Every field an ordinary battle may give him is named here, even if empty: with one shape for all men the loops over thousands cost about a third less.
function soldier(u,side,x,z,yaw,w,as){ if(!as) u=dressed(u); const d=UNITS[u]; return {u,d,side,x,y:0,z,hx:x,hz:z,yaw,hd:yaw,hp:d.hp,nv:1,disc:d.disc*rnd(.8,1.2),st:'wait',ph:rnd(6.28),sp:0,stride:0,atk:0,cr:0,fear:0,cd:rnd(d.cd),rcd:rnd(1,d.rng?.cd||1),th:rnd(.6),tg:null,seed:Math.random(),sc:rnd(.95,1.06),spd:d.spd*rnd(.9,1.12),w,hold:!!w?.hold,pitch:0,roll:0,vx:0,vy:0,vz:0,dt:0,fl:0,fr:0,far:false,nx:0,nl:0,mx:0,my:0,mz:0,wy:0,pv:0,gv:0,level:false,mov:true,g:null,row:-1,col:0,jx:0,jz:0,td:99,pd:99,flinch:0,turn:0,ls:0,up:0,sd:0,hv:0,kx:0,kz:0,rear:0,rally:0,veer:null,via:null,set:false,shf:false,off:0,stood:0,ran:0,lostCo:0,out:0,hot:0,hitAt:undefined,shotAt:undefined,fh:undefined,done:false,air:false,rag:undefined,an:null,prow:undefined,chg:0,bg:null,side2:false,com:null,key:null,fetch:null,cast:undefined,who:undefined,low:undefined,peer:0,hug:0,seek:0,go:undefined,mark:0}; }
function loadBattle(b){
  battle=b; if(mode==='play') AUTO.next(); PERF.fewer(); ORD=orders(b); setSky(b.sky); setLand(b); clearMarks(); men=[]; dressed.n={}; waves=ORD.waves; shots=[]; shells=[]; timers=[]; boss=null; time=0; gridF=1; grid.fill(-1); crest=0; stabT=0; roll=0; cenT=0; slow=1; concuss=0; shake=0;
  tracers.length=0;
  for(const mesh of [AR,TR,RK]) GPU.instances(mesh,0);
  PERF.clear(); types={};
  enlist(); held=men.reduce((n,s)=>n+(s.side&&s.st!=='wait'?1:0),0);
  const bd=b.boss; if(bd){ const a=(bd.a||0)*Math.PI/180,W=waves.reduce((p,w)=>Math.abs(w.t-bd.t)<Math.abs(p.t-bd.t)?w:p,waves[0]),c=GR.filter(g=>g.w===W),x=Math.sin(a)*bd.d,z=Math.cos(a)*bd.d; let by=null; for(const g of c) if(!by||Math.hypot(g.x-x,g.z-z)<Math.hypot(by.x-x,by.z-z)) by=g; boss=soldier(bd.u,1,by?by.x-Math.sin(by.hd)*(by.dep+7):x,by?by.z-Math.cos(by.hd)*(by.dep+7):z,by?by.hd:a+Math.PI,W); boss.boss=bd.name; boss.bg=by; boss.st='stand'; boss.far=true; boss.y=H(boss.x,boss.z); men.push(boss); }
  if(b.mission) SORTIE.people(b.mission); // the men in the camp at night
  const us=new Set([...men.map(s=>s.u),...b.mission?.units||[]]); for(const u of[...us]) if(UNITS[u].gun) us.add(u+'_x'); HORDE.load(us); KEY.muster(); // bodies for every kind of soldier who will come; more men may join at any time
  clearFeel(); RAG.reset(); ANIM.reset(); army=[{n:men.filter(s=>!s.side&&!s.out).length,mor:1,hab:{},broke:false},{n:men.filter(s=>s.side&&!s.out).length,mor:1,hab:{},broke:false}];
  stats={kills:0,fled:0,shots:0,hits:0,best:0,boss:false,head:0,ff:0,zeal:0}; for(const w of waves) if(w.t<=0) arrive(w);
}
function arrive(w){ w.done=true; if(w.late){ for(const c of GR) if(c.w===w){ c.on=c.free=true; for(const s of c.all) if(s.st==='wait') s.st='adv'; } sortSides(); return; } for(const s of men) if(s.w===w&&!s.g&&live(s)) s.st=s.hold?'stand':'adv'; if(mode==='play'&&w.msg){ HUD.note('in',w.ring?undefined:(w.a||0)*Math.PI/180); Snd.horn(w.u==='elephant'?98:130); } }
const live=s=>s.st!=='dead'&&s.st!=='hurt'&&s.st!=='gone'&&s.st!=='wait';

// Nerve. Everything loud, bright or impossible costs nerve. The first time is the worst; armies slowly get used to it.
const bond=s=>s.row>=0&&s.g&&s.g.on?.5:1; // shoulder to shoulder, men bear more
function shock(x,z,r,amt,kind,who){ startle(x,z,Math.min(34,r*.6),kind); for(let side=0;side<2;side++){ if(who!==undefined&&who!==side) continue; const A=army[side],h=A.hab[kind]||0,f=(side?1:kind==='gun'?.14:.5)/(1+h); A.hab[kind]=Math.min(2.4,h+.012*amt*(kind==='gun'?1:6)); for(const s of men){ if(s.side!==side||!live(s)) continue; const d=Math.hypot(s.x-x,s.z-z); if(d>r) continue; const k=amt*f*(1-d/r)*(1.2-s.disc)*.72*bond(s); s.nv-=k; if(k>.1) s.flinch=Math.max(s.flinch||0,Math.min(1,k*2.2)); if(k>.28&&Math.random()<.12&&Snd.ctx) wail(Math.hypot(s.x-P.x,s.z-P.z),false,s.x,s.z); } } }
function kill(s,o={}){
  if(s.st==='dead') return; s.was=s.st; s.st='dead'; s.dt=0; const byP=o.p; s.fall=o.v?0:(o.dir!==undefined?o.dir:rnd(6.28)); s.spin=rnd(-7,7); s.twist=rnd(-.5,.5); s.pose=[rnd(6.28),rnd(.3,1.1),rnd(0,.8),rnd(0,.5),rnd(0,.9)]; if(o.v){ [s.vx,s.vy,s.vz]=o.v; s.air=true; }
  const y0=s.y; const d=Math.hypot(s.x-P.x,s.z-P.z); if((byP||o.v||d<30)&&RAG.take(s,o)){ s.air=false; s.done=true; }
  const big=s.d.h>2.2; if(opts.blood&&d<110) { const yy=y0+(o.hy||s.d.h*.62); for(let i=0;i<(big?9:5);i++) puff(s.x,yy,s.z,rnd(-1.4,1.4)+(o.bx||0)*2.4,rnd(-.2,1.6),rnd(-1.4,1.4)+(o.bz||0)*2.4,{c:[.2,.012,.01],s:rnd(.12,.34),gr:.7,l:rnd(.25,.55),a:.75,g:5}); timers.push({t:.9,f:()=>mark(s.x+rnd(-.3,.3),s.z+rnd(-.3,.3),rnd(1,1.9)*(big?2.4:1),0x2a0303)}); }
  if(!MIS.on&&Math.random()<(byP?.35:.14)) wail(d,big,s.x,s.z);
  const gx=gi(s.x),gz=gi(s.z); for(let a=Math.max(0,gz-3);a<=Math.min(GN-1,gz+3);a++) for(let b=Math.max(0,gx-3);b<=Math.min(GN-1,gx+3);b++) for(let j=grid[a*GN+b];j>=0;j=nxt[j]){ const q=men[j]; if(q.side===s.side&&live(q)&&(q.x-s.x)**2+(q.z-s.z)**2<25) q.nv-=.075*(1.3-q.disc)*(byP?1.5:.4)*bond(q); }
  if(!s.out||s.gc) tally(s,o); if(s.gc) CREW.lost(s,o); if(s.d.gun) silence(s,o); }
// A gun is silenced when its crew is down (crew.js). When a shell wrecks it, splinters take some of the men right beside it; the others are alive and run.
function silence(s,o){ const v=o.v,bed=s.d.bed; s.u+='_x'; s.d=UNITS[s.u]; s.air=false; s.done=true; s.pitch=bed?0:rnd(-.03,.03); s.roll=bed?0:rnd(.02,.06)*(s.spin>0?1:-1); s.y=H(s.x,s.z)-.04; s.pose=null;
  for(let i=0;i<9;i++) puff(s.x+rnd(-1.3,1.3),s.y+rnd(.1,1.1),s.z+rnd(-1.3,1.3),rnd(-.8,.8),rnd(.1,.8),rnd(-.8,.8),{c:DUST(),s:.7,gr:1.6,l:rnd(.7,1.4),a:.5});
  for(const q of s.hands||[]){ if(q.gc!==s) continue; q.gc=null; if(!live(q)) continue; if(!v||Math.hypot(q.x-s.x,q.z-s.z)>s.d.r+1||Math.random()<.45){ q.nv=0; q.flinch=1; } else { tally(q,o); kill(q,v?{v:[v[0]+rnd(-2,2),v[1]*rnd(.6,1.2),v[2]+rnd(-2,2)]}:{dir:rnd(6.28)}); } } }
// With thousands on the field more men cry out than an ear can tell apart. Those near you are heard, of the rest a few.
let cryT=0; function wail(d,big,x,z){ if(cryT>time) cryT=0; if(time-cryT<(d<25?.1:.4)) return; cryT=time; Snd.cry(d,big,x,z); }
function tally(s,o){ const byP=o.p; if(byP&&!s.side) OWN.felled(s); KEY.fell(s,byP,o.hush); if(s.side) MIS.fell(s,o); SORTIE.fell(s,o);
  if(s.side){ if(byP){ stats.kills++; stats.zeal=Math.min(1,stats.zeal+.05); P.streak=(P.streakT>0?P.streak:0)+1; P.streakT=1.2; } if(s.boss){ stats.boss=byP||stats.boss; HUD.note('boss'); shock(s.x,s.z,400,.75,'boss',1); Snd.horn(74); } }
}
function hurt(s,dmg,o){ if(!hittable(s)) return false; s.hp-=dmg; s.nv-=.12*(1.2-s.disc); if(s.hp<=0){ if(!maim(s,o)) kill(s,o); else if(s.gc) CREW.lost(s,o); return true; } return false; }

// neighbour grid
const GC=2,GN=280,grid=new Int32Array(GN*GN).fill(-1),nxt=new Int32Array(16000);
const gi=v=>clamp((v/GC|0)+GN/2,0,GN-1);
let gridF=0;
function buildGrid(){ if(men.length>1500&&++gridF&1) return; grid.fill(-1); for(let i=0;i<men.length;i++){ const s=men[i]; if(!live(s)) continue; const c=gi(s.z)*GN+gi(s.x); nxt[i]=grid[c]; grid[c]=i; } }
const playerBody=()=>P&&P.alive&&mode==='play'&&!(kitId==='apache'&&P.y-H(P.x,P.z)>5);

// What a man makes of it all, think(), is in army.js.
function stepMan(s,i,dt){
  const d=s.d;
  if(s.st==='gone'||s.st==='wait') return; if(s.st==='hurt'){ stepHurt(s,dt); return; }
  if(s.st==='dead'){ if(s.done) return; s.dt+=dt;
    if(s.air){ s.vy-=15*dt; s.x+=s.vx*dt; s.z+=s.vz*dt; s.y+=s.vy*dt; s.pitch+=s.spin*dt; const g=H(s.x,s.z); if(s.y<g+.1&&s.vy<0){ s.air=false; s.y=g; s.dt=.5; s.pitch=(Math.round(s.pitch/Math.PI-.5)+.5)*Math.PI; if(Math.random()<.5) puff(s.x,g+.2,s.z,0,.5,0,{c:DUST(),s:.8,gr:1.4,l:.9,a:.35}); s.done=true; } }
    else { const k=clamp(s.dt/(d.h>4?1.5:.62),0,1),e=k*k*(3-2*k); if(d.h>2.3){ s.roll=e*1.45*(s.spin>0?1:-1); s.y=H(s.x,s.z)+e*d.r*.25; } else { const f=Math.cos(s.fall-s.yaw)>=0?1:-1; s.pitch=f*1.5*e; s.roll=s.twist*e; s.y=H(s.x,s.z)+e*.14; s.x+=Math.sin(s.yaw)*-f*-.9*dt*(1-k); } if(k>=1) s.done=true; }
    return; }
  s.th-=dt; if(s.th<0){ s.th=rnd(.45,.8); think(s); }
  s.cd-=dt; s.flinch=Math.max(0,(s.flinch||0)-dt*1.3);
  // where to
  let tx=s.x,tz=s.z,v=0,face=s.yaw; const T=s.tp?P:s.tg,dx=T?T.x-s.x:0,dz=T?T.z-s.z:0,dd=Math.hypot(dx,dz)||1;
  const px=P.x-s.x,pz=P.z-s.z;
  if(s.st==='adv'){ if(d.rng&&d.spd===0) face=Math.atan2(dx,dz); else if(T){ const reach=d.reach+(s.tp&&K.arm.melee<.5?1.8:0)+(s.tp?0:(T.d?.r||.4)*.6);
      if(dd<reach*.92) face=Math.atan2(dx,dz); else if(d.rng&&dd<d.rng.d&&dd>11&&!(s.blind>time)&&!(s.side===0&&army[0].charge)) face=Math.atan2(dx,dz); else { let a=Math.atan2(dx,dz); if(dd>30&&Math.cos(a-s.hd)>.35) a=s.hd+Math.sin(a-s.hd)*.35; face=a; v=s.spd*(dd<18?1.25:1); } } }
  else if(s.st==='hold'){ const hx=s.hx-s.x,hz=s.hz-s.z,hd=Math.hypot(hx,hz); if(hd>.8){ face=Math.atan2(hx,hz); v=s.spd*.7; } else face=s.td<60&&T?Math.atan2(dx,dz):s.hd; }
  else if(s.st==='stand') face=T?Math.atan2(dx,dz):s.hd;
  else if(s.st==='balk'){ face=s.side?Math.atan2(px,pz):s.hd; v=s.side?-1.1:-.6; } // backs away, staring at you
  else if(s.st==='cower'){ v=0; }
  else if(s.st==='flee'){ s.fh??=s.side?Math.atan2(-px,-pz)*.0+Math.atan2(s.hx*1.6-P.x,s.hz*1.6-P.z)+rnd(-.35,.35):(s.g?s.g.hh+Math.PI:Math.PI)+rnd(-.5,.5); face=s.fh; v=s.spd*(d.h>2?1.15:1.55); if(offField(s.x,s.z)){ s.st='gone'; return; } }
  SF=face; SV=v; steer(s,T,dd,dt); KEY.steer(s); face=SF; v=SV;
  if(d.horse&&s.st==='adv'&&!s.veer&&s.sp>3.4&&dd<4.8&&T!==P) refuse(s,T); if(d.h>4&&s.st==='flee') amok(s,dt);
  if(s.flinch>.45) v*=.15;
  if(T&&T!==P&&d.h<2&&v>0&&dd<d.reach) v=0;
  let da=((face-s.yaw+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; { const y=clamp(da,-dt*(d.h>2?3:7),dt*(d.h>2?3:7)); s.yaw+=y; s.turn=lerp(s.turn||0,Math.abs(y/dt),.15); }
  s.sp=lerp(s.sp,v,1-Math.exp(-dt*5)); s.x+=Math.sin(s.yaw)*s.sp*dt; s.z+=Math.cos(s.yaw)*s.sp*dt; slide(s,dt);
  // push apart, and notice who around you is running
  let fr=0,fl=0; const cx=gi(s.x),cz=gi(s.z); for(let a=cz-1;a<=cz+1;a++) for(let b=cx-1;b<=cx+1;b++){ if(a<0||b<0||a>=GN||b>=GN) continue; for(let j=grid[a*GN+b];j>=0;j=nxt[j]){ if(j===i) continue; const q=men[j],ex=s.x-q.x,ez=s.z-q.z,e=ex*ex+ez*ez,R=(d.r+q.d.r)*.98; if(q.side===s.side){ q.st==='flee'||q.st==='cower'?fl++:fr++; } if(e<R*R&&e>1e-5){ const l=Math.sqrt(e),k=(R-l)/l*.3*(q.d.r>=d.r?1:.15); s.x+=ex*k; s.z+=ez*k; } } } s.fr=fr; s.fl=fl;
  hem(s,dt); if(playerBody()&&kitId!=='apache'){ const R=d.r+(kitId==='tank'?2.3:.5),b0=STANCE.nearBody(s),ex=s.x-b0.x,ez=s.z-b0.z,l=Math.hypot(ex,ez); if(l<R&&l>.01){ s.x=b0.x+ex/l*R; s.z=b0.z+ez/l*R; } if(!s.side&&l<2.2&&l>.01) OWN.room(s,ex/l,ez/l,l-d.r,dt); }
  s.y=H(s.x,s.z)+climb(s,dt,v)+(s.sd||0)+(d.horse?rearing(s):0);
  // fight
  if(s.st==='adv'&&T&&s.flinch<.5){
    if(s.cd<.3&&dd<d.reach+(T.d?.r||.4)&&!(time-s.hitAt<1.05)) s.hitAt=time; // the swing starts before the blow lands
    if(s.cd<0&&dd<d.reach+(s.tp?(K.arm.melee<.5?2.2:.5):(T.d?.r||.4))){ s.cd=d.cd*(s.tp?1:1.9)*rnd(.8,1.3); s.atk=1; if(!(time-s.hitAt<1.05)) s.hitAt=time-.3; if(d.h<4) shove(s,Math.sin(s.yaw),Math.cos(s.yaw),1.5);
      if(s.tp){ if(playerBody()&&d.atk) timers.push({t:.18,f:()=>{ if(live(s)&&P.alive) stab(s); }}); }
      else if(d.sweep) sweep(s);
      else { const q=T; timers.push({t:.16,f:()=>{ if(!live(s)||!live(q)||walled(s,q)) return; shove(q,Math.sin(s.yaw),Math.cos(s.yaw),d.h>2?4:rnd(.6,2.1)); q.flinch=Math.max(q.flinch||0,rnd(.1,.38)); if(felled(s,q)) hurt(q,1,{dir:Math.atan2(q.x-s.x,q.z-s.z),bx:Math.sin(s.yaw),bz:Math.cos(s.yaw)}); }}); if((s.x-P.x)**2+(s.z-P.z)**2<2000&&Math.random()<.3) Snd.clash(s.x,s.z,!!q.d.s?.shield&&Math.random()<.6); } } }
  s.rcd-=dt; if(d.rng&&s.rcd<0&&(s.st==='adv'||s.st==='stand'||s.st==='hold')&&T&&dd<d.rng.d&&dd>5&&Math.abs(da)<.4&&time>2.5&&!s.veer&&!(s.rally>0)&&(d.rng.k!=='ball'||s.sp<.7)) shoot(s,T,dd,loose);
  // pose
  s.gv=s.sp+(s.sp<-.1?-.8:.8)*(s.ls||0); const ws=Math.abs(s.gv); s.ph+=d.h>4?dt*ws*1.1:dt*6.2832*ANIM.rate(ws<(s.turn||0)*.3&&d.h<2?s.turn*.3:s.gv,d.h>2,s.seed)/s.sc; s.stride=lerp(s.stride,Math.min(1.15,ws*.27),.15); s.atk=Math.max(0,s.atk-dt*3.2);
  const cr=s.st==='cower'?.95:Math.max(s.dk>time&&d.h<2?.82:0,lowers(s),s.flinch*.6+(s.st==='balk'?.16:0)+braced(s)*.2+(s.up>.1&&v>.3?.3:0)); s.cr=lerp(s.cr,cr,1-Math.exp(-dt*9)); s.fear=lerp(s.fear,s.st==='cower'?1:s.st==='flee'&&d.h<2?.25+.25*s.seed:s.flinch>.4?.65:braced(s)*.14,1-Math.exp(-dt*8));
  if(army[1].broke&&!s.side&&s.st!=='flee'){ s.atk=.55+.45*Math.sin(time*7+s.seed*9); }
}
// crowdDraw, which puts everybody on the screen, is in horde.js.

/* ---------- arrows, balls, cannon ---------- */
const AR=new THREE.InstancedMesh(new THREE.CylinderGeometry(.014,.014,.85,4).rotateX(1.5708),new THREE.MeshStandardMaterial({color:0x6b5032}),700); AR.frustumCulled=false; scene.add(AR);
const TR=new THREE.InstancedMesh(new THREE.BoxGeometry(.05,.05,1),new THREE.MeshBasicMaterial({color:new THREE.Color(9,5,1.6),toneMapped:false}),160); TR.frustumCulled=false; scene.add(TR); let tracers=[];
const q4=new THREE.Quaternion(),zA=V(0,0,1),tmpD=V(0,0,0),tv=V(0,0,0),ts=V(1,1,1);
const aimY=T=>T===P?P.y+(kitId==='apache'?0:STANCE.mid()):T.y+1;
// Nobody shoots into the wall in front of his own nose: he holds his weapon over the top of it, or waits, and a company that sees nothing but wall goes on.
function shoot(s,T,dd,f){ const r=COV.nose(s,T,dd,aimY(T)); if(!r){ s.rcd=rnd(.7,1.5); s.blind=time+2; if(s.g) s.g.bl=(s.g.bl||0)+1; return; } if(!s.side&&FIELD.dry(s,dd)){ s.rcd=rnd(.3,.9); return; } if(s.d.gun&&!CREW.serving(s)){ s.rcd=1; return; } s.rcd=volley(s)*CREW.pace(s); f(s,T,dd,r); }
function loose(s,T,dd,r=1.45){ const k=s.d.rng.k,pl=T===P,ty=aimY(T),sy=s.y+r,g=k==='ball'?2:9.8; let vel=k==='ball'?115:k==='shell'?70:38,t=Math.max(.15,Math.hypot(dd,ty-sy)/vel); const er=dd*(k==='shell'?.05:k==='ball'?.045:.04);
  const ax=T.x+rnd(-er,er),az=T.z+rnd(-er,er); if(shots.length>650) return; const sx=s.x+Math.sin(s.yaw)*(k==='shell'?1.6:1.3),sz=s.z+Math.cos(s.yaw)*(k==='shell'?1.6:1.3); shots.push({k,m:s.d.throws?s.d.s.gun==='sling'?2:1:0,side:s.side,you:pl||Math.random()<.3,x:sx,y:sy,z:sz,vx:(ax-sx)/t,vy:(ty+rnd(-.5,.5)-sy)/t+g*t/2,vz:(az-sz)/t,g,l:t+3,t0:t});
  const e=Math.hypot(s.x-P.x,s.z-P.z); s.shotAt=time; s.atk=0; if(k!=='arrow'){ const n=k==='shell'?9:2; for(let i=0;i<n;i++) puff(sx,sy,sz,Math.sin(s.yaw)*rnd(1,7),rnd(.1,.9),Math.cos(s.yaw)*rnd(1,7),{c:[.62,.6,.56],s:rnd(.4,.9)*(k==='shell'?1.8:1),gr:k==='shell'?1.5:.9,l:rnd(1.6,3.4),a:.42,k:2.4}); puff(sx,sy,sz,0,0,0,{c:[6,3,.8],s:k==='shell'?2:.5,l:.07,a:1}); k==='shell'?(Snd.boom(e,.55,sx,sz),flashAt(sx,sy,sz,2.6,.08,5)):bang(e,sx,sz); } else if(e<50&&Math.random()<.2) Snd.noise(0,.16,2600,900,.05,'bandpass',3); }
function stepShots(dt){ let n=0; for(let i=shots.length-1;i>=0;i--){ const a=shots[i]; if(a.stuck){ a.l-=dt; if(a.l<0) shots.splice(i,1); continue; } a.vy-=a.g*dt; const ox=a.x,oy=a.y,oz=a.z; a.x+=a.vx*dt; a.y+=a.vy*dt; a.z+=a.vz*dt; a.l-=dt; let dead=a.l<0,wall=false; const w=COV.hit(ox,oy,oz,a.x,a.y,a.z,0,0); if(w>=0){ const k=Math.max(0,w-.25)/Math.hypot(a.x-ox,a.z-oz); a.x=ox+(a.x-ox)*k; a.y=oy+(a.y-oy)*k; a.z=oz+(a.z-oz)*k; wall=true; } const g=H(a.x,a.z); if(wall&&a.y<g+.35){ a.y=g-.01; wall=false; }
    if(!wall && !dead && a.side && a.k!=='shell' && P.alive && K.eye) Snd.nearMiss(a,ox,oy,oz);
    if(a.side&&a.you&&P.alive){ const R=kitId==='apache'?2.6:kitId==='tank'?2.6:.55+dt*Math.hypot(a.vx,a.vz)*.3; if(kitId==='apache'?Math.hypot(a.x-P.x,a.y-P.y,a.z-P.z)<R:STANCE.hit(a,R)){ dead=true; if(a.k==='shell') burst(a.x,a.y,a.z,4,1,0,false,true); else { damage(a.k==='ball'?13*K.arm.ball*(K.arm.shot<1?K.arm.shot:1):8*K.arm.shot,a); if(K.arm.shot<.5) Snd.tone(0,.12,rnd(1800,2800),1500,.06,'triangle'); } } }
    if(!dead&&a.y<g+1.7){ if(a.k!=='shell'){ let s=nearest(a.x,a.z,.75+dt*Math.hypot(a.vx,a.vz)*.25,a.side?0:1)||(a.l<3+a.t0*.3&&OWN.on()?nearest(a.x,a.z,.45,a.side):null); if(s&&(a.y>s.y+COV.tall(s)+.1||COV.hit(a.x,a.y,a.z,s.x,a.y,s.z,0,.3)>=0)) s=null; if(s){ dead=true; if(Math.random()>.45+s.d.def*.6) hurt(s,1,{dir:Math.atan2(a.vx,a.vz)}); } } if(a.y<g){ if(a.k==='shell') burst(a.x,g+.3,a.z,3,1,a.side?0:1,false,true); else if(a.k==='arrow'&&a.m!==2){ a.y=g+.25; a.stuck=true; a.l=14; continue; } else puff(a.x,g+.1,a.z,0,1.4,0,{c:DUST(),s:.3,gr:.9,l:.5,a:.5}); dead=true; } }
    if(wall&&!dead){ dead=true; if(a.k==='shell') burst(a.x,a.y+.2,a.z,3,1,a.side?0:1,false,true); else { COV.chip(a.x,a.y,a.z); if(a.k==='arrow'&&a.m!==2){ a.stuck=true; a.l=14; continue; } } }
    if(dead) shots.splice(i,1); }
  for(const a of shots){ if(n>=700) break; tv.set(a.vx,a.vy,a.vz).normalize(); q4.setFromUnitVectors(zA,tv); const k=a.k==='ball'?1.6:a.k==='shell'?6:1.15; m4.compose(tmpP.set(a.x,a.y,a.z),q4,a.m===1?ts.set(1.3,1.3,1.75):a.m===2?ts.set(2.2,2.2,.07):ts.set(k,k,a.k==='shell'?.3:k)); /* a javelin is as long as a man, a sling stone as big as an egg */ AR.setMatrixAt(n++,m4); } GPU.instances(AR,n);
  n=0; for(let i=tracers.length-1;i>=0;i--){ const a=tracers[i]; a.d+=a.v*dt; if(a.d>a.L){ tracers.splice(i,1); continue; } if(n>=160) continue; q4.setFromUnitVectors(zA,a.dir); const len=Math.min(a.len,a.L-a.d+.5); m4.compose(tmpP.copy(a.o).addScaledVector(a.dir,a.d),q4,ts.set(a.w,a.w,len)); TR.setMatrixAt(n++,m4); } GPU.instances(TR,n); }
const tmpP=V(0,0,0);
function nearest(x,z,r,side){ let b=null,bd=r*r; const cx=gi(x),cz=gi(z); for(let a=cz-1;a<=cz+1;a++) for(let c=cx-1;c<=cx+1;c++){ if(a<0||c<0||a>=GN||c>=GN) continue; for(let j=grid[a*GN+c];j>=0;j=nxt[j]){ const s=men[j],e=(s.x-x)**2+(s.z-z)**2; if(s.side===side&&live(s)&&e<bd){ bd=e; b=s; } } } return b; }

/* ---------- explosions ---------- */
// What a blast does to something big: a field gun or an elephant. Splinters that fell a man do little to either. A shaped charge or a tank shell right on it is the end of it;
// grenades and small shells take several. d: metres from its body, r: size of the blast.
const tough=(s,d,r,small)=>{ const gun=s.d.gun; if(!gun&&s.d.h<=4) return 1; if(small) return gun?.25:1; const on=d<.6; return r>=5?(on?8:gun?.15:1):gun?(on?.12:.04):on?.9:.45; };
// side: whom it is aimed at (1 enemy, 0 yours); with friendly fire on it hurts anyone. ai: fired by a soldier, not by you. Fear spreads much wider than the blast.
function burst(x,y,z,r,pow=1,side=1,small,ai,impactSound){ let n=0; if(side===1&&!ai&&!small) MIS.hitBy(x,y,z,r); RAG.blast(x,y,z,r,small); for(const s of men){ if(s.side!==side&&!OWN.on()||!hittable(s)) continue; const dx=s.x-x,dz=s.z-z,dy=Math.max(0,Math.abs(s.y+s.d.h/2-y)-s.d.h/2),d=Math.hypot(dx,dz,dy)-s.d.r*.7; if(d>(s.side===side?r:r*.66)) continue; const k=1-Math.max(0,d)/r,shut=COV.hit(x,y+.5,z,s.x,s.y+s.d.h*.6,s.z,.5,.3)>=0?.2:1, /* a wall takes most of it */ l=Math.hypot(dx,dz)||1; if(s.gc&&d>.5&&Math.random()<(small?.3:1.15-k)){ s.flinch=1; s.nv-=.16; continue; } /* barrel, wheels and carriage stand between a gunner and many a splinter */ const f=(3+10*k)*Math.min(1.3,r/6)/(s.d.h>2?2.2:1); if(hurt(s,(small?5:14)*pow*shut*(.25+k)*tough(s,d,r,small)*(!s.side&&s.cr>.6?.3:1),{p:side===1&&!ai,v:[dx/l*f+rnd(-1,1),rnd(3,6)*(.5+k)*Math.min(1.35,r/5)/(s.d.h>2?1.8:1),dz/l*f+rnd(-1,1)]})&&s.side===side) n++; }
  if(side===1&&!ai){ stats.best=Math.max(stats.best,n); if(n) P.hitT=.18; } shock(x,z,small?14:r*6+12,small?.16:.95,small?'gun':'blast');
  const q=small?.35:Math.min(1.6,r/6),D=Math.hypot(x-P.x,y-P.y,z-P.z),g=H(x,z);
  if(small){ flashAt(x,y+.1,z,rnd(1.1,1.7),.05,5); for(let i=0;i<2;i++) puff(x+rnd(-1,1)*q,y+rnd(.2,1.4)*q,z+rnd(-1,1)*q,rnd(-5,5)*q,rnd(1,8)*q,rnd(-5,5)*q,{c:[7,2.6,.5],s:rnd(1.6,3)*q,gr:5*q,l:rnd(.12,.28),a:.95,cool:6,k:3}); for(let i=0;i<5;i++){ const a=rnd(6.28),v=rnd(2,13)*q; puff(x,g+.3,z,Math.cos(a)*v,rnd(3,17)*q,Math.sin(a)*v,{c:DUST().map(c=>c*.7),s:rnd(.3,1.4)*q,gr:1.6*q,l:rnd(.4,1),a:.8,g:13,k:.7}); } }
  else { blastLook(x,y,z,r,q,D); mark(x,z,r*1.1,0x14100c); Snd.boom(D,Math.min(1.25,.6+r*.06),x,z,impactSound,side===1&&!ai); LIGHT.flash(x,g+2,z,44*q,18+r*3.6,.4,[1,.6,.28]); LIGHT.fire(x,g+1,z,13*q,9+r*1.3,1.5); const c=clamp(1.15-D/(r*2.1),0,1); if(c>.1&&K.eye){ concuss=Math.max(concuss,c); Snd.ring(c); } }
  if(small&&Math.random()<.5) Snd.boom(D,.32,x,z,'blast',side===1&&!ai);
  if(side===0&&P.alive&&D<r+2) damage((38*K.arm.ball*(1-D/(r+2))+6*Math.min(1,K.arm.ball))*STANCE.blast()*(K.eye&&COV.hit(x,y+.5,z,P.x,P.y+STANCE.mid(),P.z,.5,.3)>=0?.3:1),{x,z}); return n; }

/* ---------- player ---------- */
let tank,heli,vm,muzzle; const opts={blood:store.get('blood',true),ff:store.get('ff',true),sens:store.get('sens',1)};
function buildModels(){ tank=tankModel(); heli=apacheModel(); scene.add(tank.g,heli.g);
  vm={marine:new THREE.Mesh(viewArms(false),machineMat()),gunner:new THREE.Mesh(viewArms(true),machineMat()),sniper:SNIPER.view()}; { const g=new THREE.Mesh(modelGeo('m4'),new THREE.MeshStandardMaterial({map:getT('m4_c.jpg',1),normalMap:getT('m4_n.jpg'),roughnessMap:getT('m4_orm.jpg'),metalnessMap:getT('m4_orm.jpg'),metalness:.9,roughness:1,envMapIntensity:1.3})); g.rotation.y=Math.PI; vm.marine.add(g); } for(const k in vm){ vm[k].visible=false; vm[k].rotation.y=Math.PI; camera.add(vm[k]); } muzzle=new THREE.Object3D(); muzzle.intensity=0; camera.add(muzzle); muzzle.position.set(.15,-.1,-1.2); dressGun(); }
function newPlayer(){ K=KITS[kitId]; const ap=kitId==='apache'; P={x:0,z:battle.terrain==='hill'?2:battle.advance?8:kitId==='tank'?16:8.5,y:0,vx:0,vy:0,vz:0,yaw:0,pitch:ap?-.18:kitId==='tank'?-.08:0,hp:K.hp,alive:true,mag:K.p.mag,res:K.p.res,q:K.q.max,qcd:0,fcd:4,cd:0,rel:0,hurtT:9,bloom:0,rec:0,recY:0,bob:0,ads:0,body:0,streak:0,streakT:0,hitT:0,tur:0,ground:true,roll:0,pt:0}; const at=landSpot(K.eye?'eye':kitId); if(ap) P.z=-22; if(at) [P.x,P.z]=at; else if(!ap){ const e=battle.allies[0]; if(K.eye&&!battle.custom&&e.c%2===0) P.z=e.d-6.5; } /* on foot you start in the gap between two companies, among your own, and see the enemy past their ranks */ P.y=H(P.x,P.z)+(ap?at?.[2]||19:0); STANCE.reset(); MELEE.reset(); HELI.reset(); SNIPER.spawn(); }
function damage(n,from){ if(!P.alive||mode!=='play'||army[1].broke) return; P.hp-=n; P.hurtT=0; shake=Math.min(1,shake+n*.016); if(n>1){ Snd.noise(0,.12,600,120,.5); } const a=Math.atan2(from.x-P.x,from.z-P.z)-P.yaw; $('dmg').style.transform=`translate(-50%,-50%) rotate(${-a}rad)`; $('dmg').style.opacity=Math.min(1,n/8); if(P.hp<=0){ P.hp=0; P.alive=false; P.dieT=0; if(!K.eye) burst(P.x,P.y+1,P.z,6,1,1,false,true); end(false,'You were lost in the wrong century.'); } }
const look=(o=tmpD)=>o.set(Math.sin(P.yaw)*Math.cos(P.pitch),Math.sin(P.pitch),Math.cos(P.yaw)*Math.cos(P.pitch));
function groundHit(o,d,max=320){ let p=0; for(let t=1;t<max;t+=t<40?1:2.5){ if(o.y+d.y*t<H(o.x+d.x*t,o.z+d.z*t)) { let a=p,b=t; for(let i=0;i<6;i++){ const m=(a+b)/2; if(o.y+d.y*m<H(o.x+d.x*m,o.z+d.z*m)) b=m; else a=m; } return b; } p=t; } return max; }
function rayMen(o,d,max){ const h=[],f=d.x*d.x+d.z*d.z; if(f<1e-4) return h; for(const s of men){ if(!s.side&&!OWN.on()||!hittable(s)) continue; const back=s.low?.85:0,sx=s.x-Math.sin(s.yaw)*back,sz=s.z-Math.cos(s.yaw)*back; /* a sleeper lies behind his feet */ const t=((sx-o.x)*d.x+(sz-o.z)*d.z)/f; if(!(t>=.2&&t<=max)) continue; const ex=o.x+d.x*t-sx,ez=o.z+d.z*t-sz,R=(back?.5:0)+(s.d.gun?.5:s.d.r*(s.d.h>2?1.15:.95))+(COARSE&&s.side?.35:.06)+t*.0012; if(!(ex*ex+ez*ez<=R*R)) continue; const y=o.y+d.y*t-s.y; if(y<-.1||y>(s.d.gun?1.15:s.d.h)*(s.cr>.5?s.dk>time?.56:.72:1)+.08||s.low&&y>s.low) continue; h.push({s,t,y}); } return h.sort((a,b)=>a.t-b.t); }
function aim(){ camera.getWorldPosition(tmpP); const o=tmpP.clone(),d=camera.getWorldDirection(V(0,0,0)); const g=groundHit(o,d),h=rayMen(o,d,g).find(q=>q.s.side&&q.t>(K.eye?0:sighted()?4:14)); const t=h?h.t:g; return {o,d,t,p:o.clone().addScaledVector(d,t)}; }
function firePrimary(){ if(kitId==='sniper') return SNIPER.fire(); if(SNIPER.busy()) return; const w=K.p; P.cd=60/w.rpm; P.mag--; stats.shots++; P.bloom=Math.min(1,P.bloom+.13); const A=aim(); let o=A.o,d=A.d;
  if(!K.eye){ o=gunPos(); d=A.p.clone().sub(o).normalize(); } const sp=w.spread*STANCE.aim()*(K.eye?(1-P.ads*.72)*(1+P.bloom*1.1+Math.hypot(P.vx,P.vz)*.12):1); d=V(d.x+rnd(-sp,sp),d.y+rnd(-sp,sp),d.z+rnd(-sp,sp)).normalize();
  const g=groundHit(o,d); const wall=raySolid(o,d,g); let L=wall.t,pen=w.pen; const hs=rayMen(o,d,wall.t); if(hs.some(h=>h.s.side)) stats.hits++;
  if(w.boom){ L=hs.length?hs[0].t:wall.t; const e=o.clone().addScaledVector(d,L); timers.push({t:L/420,f:()=>burst(e.x,e.y,e.z,w.boom,.7,1,true)}); }
  else { for(const{s,t,y}of hs){ if(s.d.gun){ strike('metal',o.x+d.x*(t-.3),o.y+d.y*(t-.3),o.z+d.z*(t-.3),d); for(const q of s.hands||[]) if(q.gc) q.nv-=.012; L=t; break; } const head=s.d.h<2&&y>1.5; const dead=hurt(s,w.dmg*(head?2.5:1)*(pen<w.pen?s.side?.7:.35:1),{p:1,dir:Math.atan2(d.x,d.z),bx:d.x,bz:d.z,hy:y,f:Math.min(7,2.6+w.dmg)}); if(dead&&head&&s.side) stats.head++; strike(wears(s,y,d),o.x+d.x*(t-.3),o.y+d.y*(t-.3),o.z+d.z*(t-.3),d); if(s.side){ P.hitT=.14; P.killHit=dead; dead?Snd.kill():Snd.hit(); } pen-=s.d.hp>4?9:1; L=t; if(pen<=0) break; L=wall.t; } RAG.shot(o,d,L); if(L===wall.t&&L<300){ const e=o.clone().addScaledVector(d,L); strike(wall.b?(wall.b.k==='drum'?'wood':'rock'):'earth',e.x,e.y,e.z,d); const s=nearest(e.x,e.z,2,1); if(s) s.nv-=.05; } }
  const mo=K.eye?A.o.clone().addScaledVector(A.d,1).add(V(-Math.cos(P.yaw)*.12,-.12,Math.sin(P.yaw)*.12).multiplyScalar(1-P.ads*.6)):o; if(!MIS.on&&!SORTIE.mute&&(stats.shots%(w.boom?1:K.eye?3:2)===0||L>90)) tracers.push({o:mo,dir:d,d:2,L,v:w.boom?420:520,len:w.boom?7:5,w:w.boom?1.6:.6});
  if(!K.eye&&!sighted()){ flashAt(mo.x+d.x*.7,mo.y+d.y*.7,mo.z+d.z*.7,rnd(1,1.6),.045,5); if(Math.random()<.5) puff(mo.x+d.x,mo.y+d.y,mo.z+d.z,d.x,.4,d.z,{c:[.5,.5,.48],s:.3,gr:1.2,l:.9,a:.2}); } muzzle.intensity=K.eye?3.2:0;
  if(K.eye){ const r=(kitId==='gunner'?.0085:.0068)*(1-P.ads*.3)*STANCE.kick(); P.rec+=r; P.pitch+=r*.55; P.yaw+=rnd(-r,r)*.55; shotFeel(mo,d); } shake=Math.min(.5,shake+(K.eye?.03:.045)); if(!MIS.hush()&&!SORTIE.shot()) Snd.gun(w.boom?'30':kitId==='tank'?'50':kitId==='gunner'?'mg':'ar'); if(!MIS.on&&!SORTIE.mute&&stats.shots%3===0) shock(P.x,P.z,75,.2,'gun'); OWN.graze(o,d,L); if(P.mag<=0) reload(); }
function gunPos(){ const o=V(0,0,0); if(kitId==='tank'){ if(tank.tip) tank.tip.getWorldPosition(o); else tank.tur.localToWorld(o.set(-.6,1.15,1)); } else heli.gun.getWorldPosition(o); return o; }
function reload(){ if(MELEE.on) return MELEE.later(); if(kitId==='gunner') return GUNNER.reload(); if(P.rel>0||P.mag>=K.p.mag) return; if(P.res<=0){ if(P.noAmmo!==time) HUD.note('mag'); return; } P.rel=K.p.rel; }
// On foot it clears the wall in front of you if your eye does; lying behind it, it strikes it.
function shell(o,d,v,g,r,o2={}){ const s={p:o.clone(),v:d.clone().multiplyScalar(v),g,r,l:7,...o2}; if(K.eye){ s.eye=camera.getWorldPosition(V(0,0,0)); const e=camera.getWorldDirection(V(0,0,0)),w=raySolid(s.eye,e,2.6); if(w.b){ s.p.copy(s.eye).addScaledVector(e,Math.max(.1,w.t-.2)); s.l=0; } } shells.push(s); }
function fireQ(){ if(MIS.act('q')) return; if(LN.press()) return; if(P.qcd>0||P.q<=0) return; if(kitId==='sniper') return SNIPER.glass(); P.hot=time; const A=aim(),k=kitId; P.qcd=K.q.cd; P.q--;
  if(k==='tank'){ const o=tank.gun.localToWorld(V(0,0,5.5)),d=A.p.clone().sub(o); const l=d.length(); d.normalize(); d.y+=l*9.8/(2*260*260); shell(o,d,260,9.8,7.5,{tr:1}); tank.rc=1; shake+=.8; Snd.boom(3,1.1); shock(P.x,P.z,60,.45,'blast'); for(let i=0;i<22;i++) puff(o.x,o.y,o.z,d.x*rnd(2,20)+rnd(-3,3),rnd(-1,2),d.z*rnd(2,20)+rnd(-3,3),{c:i>15?[9,4,1]:[.4,.37,.33],s:rnd(.6,2),gr:2.4,l:i>15?.14:rnd(.7,1.8),a:.5,k:3}); for(let i=0;i<14;i++) puff(o.x+rnd(-3,3),H(o.x,o.z)+.3,o.z+rnd(-3,3),rnd(-5,5),rnd(.4,1.6),rnd(-5,5),{c:DUST(),s:1.4,gr:2.2,l:rnd(1,2.2),a:.45}); }
  if(k==='apache'){ for(let i=0;i<8;i++) timers.push({t:i*.09,f:()=>{ if(!P.alive) return; const a=aim(),o=HELI.rocket(i),d=a.p.clone().sub(o).normalize(); d.x+=rnd(-.022,.022); d.y+=rnd(-.016,.016); d.z+=rnd(-.022,.022); shell(o,d.normalize(),150,1,3.7,{smoke:1,glow:1}); Snd.noise(0,.5,3200,300,.5); shake+=.1; }}); } }
function fireF(){ if(MIS.act('f')) return; if(P.fcd>0||P.fn<=0) return; if(SNIPER.lent) return SNIPER.glass(); if(kitId==='sniper') return SNIPER.smoke(); const A=aim(),k=kitId; P.fcd=K.f.cd; const gx=A.p.x,gz=A.p.z;
  if(k==='marine'){ HUD.note('a10'); const rx=-Math.cos(P.yaw),rz=Math.sin(P.yaw); jet.t=0; jet.on=true; jet.x=gx; jet.z=gz; jet.dx=rx; jet.dz=rz; jet.h=Math.max(H(gx,gz),H(P.x,P.z))+34; Snd.brrt(); for(let i=0;i<46;i++) timers.push({t:1.15+i*.03,f:()=>{ const d=-46+i*2+rnd(-1,1); burst(gx+rx*d+rnd(-2.4,2.4),H(gx+rx*d,gz+rz*d)+.3,gz+rz*d+rnd(-2.4,2.4),2.5,1,1,i%5!==0); }}); timers.push({t:1.2,f:()=>shock(gx,gz,90,.9,'air')}); OWN.warn(s=>{ const a=(s.x-gx)*rx+(s.z-gz)*rz,b=(s.x-gx)*rz-(s.z-gz)*rx; return Math.abs(a)<52&&Math.abs(b)<8?Math.atan2(rz*Math.sign(b),-rx*Math.sign(b)):null; },.25,2.4); }
  if(k==='gunner'){
    HUD.note('mortar');
    OWN.warn(s=>Math.hypot(s.x-gx,s.z-gz)<15?Math.atan2(s.x-gx,s.z-gz):null,1,4.5);
    // Keep the original first impact at 1.9 s and the 300 ms spacing.
    // Start the approach earlier so the whistle can build before each hit.
    const lead=1.05;
    for(let i=0;i<12;i++){
      const impact=1.9+i*.3;
      timers.push({t:impact-lead,f:()=>{
        const x=gx+rnd(-11,11),z=gz+rnd(-8,8);
        Snd.incoming(x,z,lead);
        timers.push({t:lead,f:()=>burst(x,H(x,z)+.3,z,4.4,1,1,false,false,'mortar')});
      }});
    }
  }
  if(k==='tank'){ const o=tank.gun.localToWorld(V(0,0,5.5)),f=A.p.clone().sub(o).normalize(); let n=0; for(const s of men){ if(!s.side&&(!OWN.on()||s.cr>.6)||!live(s)) continue; const dx=s.x-o.x,dz=s.z-o.z,l=Math.hypot(dx,dz); if(l>60||(dx*f.x+dz*f.z)/l<.965||COV.hit(o.x,o.y,o.z,s.x,s.y+s.d.h*.75,s.z,1,.4)>=0) continue; if(Math.random()<.95-l/80&&hurt(s,7,{p:1,v:[f.x*rnd(8,15),rnd(2,5),f.z*rnd(8,15)]})&&s.side) n++; } stats.best=Math.max(stats.best,n); P.hitT=.2; tank.rc=1; shake+=1; Snd.boom(2,1.2); shock(o.x+f.x*25,o.z+f.z*25,60,.9,'blast'); for(let i=0;i<30;i++) puff(o.x,o.y,o.z,f.x*rnd(5,50)+rnd(-6,6),rnd(-1,2),f.z*rnd(5,50)+rnd(-6,6),{c:i>20?[9,4,1]:[.45,.42,.38],s:rnd(.6,2.2),gr:3,l:i>20?.16:rnd(.8,2),a:.5,k:2.5}); }
  if(k==='apache'){ const c=men.filter(s=>s.side&&live(s)).map(s=>({s,v:s.d.hp*2+(s.boss?40:0)+s.fr-Math.hypot(s.x-gx,s.z-gz)*.45-OWN.close(s.x,s.z,7.5)*7})).sort((a,b)=>b.v-a.v),ch=[]; for(const q of c){ if(ch.every(e=>Math.hypot(e.x-q.s.x,e.z-q.s.z)>9)) ch.push(q.s); if(ch.length===4) break; } ch.forEach((s,i)=>timers.push({t:i*.35,f:()=>{ if(!P.alive) return; const o=HELI.hellfire(i); shell(o,V(Math.sin(P.yaw),.25,Math.cos(P.yaw)),45,0,7,{smoke:1,glow:1,home:s,hp:2.5}); Snd.noise(0,1,2400,200,.7); }})); } }
const jet={on:false}; 
const RK=new THREE.InstancedMesh(new THREE.CylinderGeometry(.05,.07,.7,8).rotateX(1.5708),new THREE.MeshStandardMaterial({color:0x4c5238}),40); RK.frustumCulled=false; scene.add(RK);
function stepShells(dt){ for(let i=shells.length-1;i>=0;i--){ const s=shells[i]; s.l-=dt; if(s.home){ const h=s.home,d=tv.set(h.x-s.p.x,h.y+1-s.p.y,h.z-s.p.z).normalize(),v=Math.min(130,s.v.length()+120*dt); s.v.normalize().lerp(d,1-Math.exp(-dt*4.5)).normalize().multiplyScalar(v); } s.v.y-=s.g*dt; const st=s.v.length()*dt,n=Math.ceil(st/1.2); let hit=s.l<0; for(let j=0;j<n&&!hit;j++){ s.p.addScaledVector(s.v,dt/n); const g=H(s.p.x,s.p.z); if(s.p.y<g+.1){ s.p.y=g+.2; hit=true; } else if((s.eye?s.p.distanceToSquared(s.eye)>6.8:s.l<6.985)&&COV.top(s.p.x,s.p.z)>s.p.y){ s.p.addScaledVector(s.v,-dt/n); hit=true; } else if(s.p.y<g+4.5){ const m=nearest(s.p.x,s.p.z,s.p.y<g+2.2?.9:0,1)||OWN.inWay(s); if(m){ hit=true; s.met=m; } else for(const e of men) if(e.d.h>4&&e.side&&live(e)&&Math.hypot(e.x-s.p.x,e.z-s.p.z)<1.9){ hit=true; break; } } } if(s.smoke) for(let j=0;j<2;j++) puff(s.p.x-s.v.x*dt*j*.5,s.p.y-s.v.y*dt*j*.5,s.p.z-s.v.z*dt*j*.5,rnd(-.4,.4),.3,rnd(-.4,.4),{c:[.6,.59,.57],s:.3,gr:1,l:rnd(.7,1.5),a:.4}); if(s.glow) puff(s.p.x,s.p.y,s.p.z,0,0,0,{c:[9,4.6,1.4],s:.34,l:.04,a:1}); if(hit){ if(!LN.dud(s,s.met)){ burst(s.p.x,s.p.y,s.p.z,s.r,s.hp||1); LN.crack(s); } shells.splice(i,1); } }
  let n=0; for(const s of shells){ if(n>39) break; if(s.g40) continue; q4.setFromUnitVectors(zA,tv.copy(s.v).normalize()); m4.compose(s.p,q4,ts.set(1.2,1.2,1.4)); RK.setMatrixAt(n++,m4); } GPU.instances(RK,n); }
const stick={x:0,y:0}; const crate=new THREE.Group();
function stepPlayer(dt){
  const f=clamp((keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y,-1,1),r=clamp((keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x,-1,1); const sy=Math.sin(P.yaw),cy=Math.cos(P.yaw),l=Math.max(1,Math.hypot(f,r)); let L=Math.min(185,LANE()-.5);
  P.hurtT+=dt; if(P.alive&&P.hurtT>4.5) P.hp=Math.min(K.hp,P.hp+(K.eye?13:3)*dt); P.streakT-=dt; stats.zeal=Math.max(0,stats.zeal-dt*.04); if(P.streakT<=0) P.streak=0; P.hitT-=dt; P.qcd-=dt; P.fcd-=dt; P.cd-=dt; P.bloom=Math.max(0,P.bloom-dt*1.6);
  if(!P.alive){ P.dieT+=dt; return; }
  if(K.eye){ STANCE.step(dt); const run=(keys.ShiftLeft||stick.run)&&f>.5&&!P.ads2&&STANCE.run(), sp=(run?6.6:3.9)*(kitId==='gunner'?.82:1)*(P.slow||1)*MIS.pace*(1-P.ads*.4); const tx=(sy*f-cy*r)/l*sp,tz=(cy*f+sy*r)/l*sp,a=1-Math.exp(-dt*(P.ground?11:2)); P.vx=lerp(P.vx,tx,a); P.vz=lerp(P.vz,tz,a); P.x+=P.vx*dt; P.z+=P.vz*dt; const g=footing(); if(P.ground&&keys.Space&&STANCE.jump()){ P.vy=5; P.ground=false; } if(!P.ground){ P.vy-=14*dt; P.y+=P.vy*dt; if(P.y<=g){ P.y=g; P.ground=true; if(P.vy < -3) Snd.foot(false,true); P.land=Math.min(.16,-P.vy*.025); P.vy=0; } } else if(g<P.y-.4){ P.ground=false; P.vy=0; } else P.y=g; P.run=run; const v=Math.hypot(P.vx,P.vz),o=P.bob; P.bob+=v*dt*1.75; if(P.ground&&v>1&&(o/Math.PI|0)!==(P.bob/Math.PI|0)) Snd.foot(run); P.land=(P.land||0)*Math.exp(-dt*7); P.ads2=keys.aim; P.ads=lerp(P.ads,keys.aim&&P.rel<=0&&!LN.down()&&!MELEE.on?1:0,1-Math.exp(-dt*(K.hush?8:13))); SNIPER.step(dt); P.pitch-=P.rec*.5*(1-Math.exp(-dt*9)); P.rec*=Math.exp(-dt*9);
    if(Math.hypot(P.x-crate.position.x,P.z-crate.position.z)<2.6&&(P.res<K.p.res||P.q<K.q.max)&&!(time<P.crate)){ if(K.p.crate){ P.res=Math.min(K.p.res,P.res+K.p.crate); P.crate=time+45; } /* a few at a time, and then it is empty for a while */ else P.res=Math.max(P.res,K.p.res); P.q=K.q.max; HUD.note('crate'); Snd.noise(0,.1,2000,900,.3,'bandpass',3); } }
  if(kitId==='tank'){ P.sp=lerp(P.sp||0,f*(f>0?12:6),1-Math.exp(-dt*1.6)); P.body-=r*dt*1.15*(f<0?-1:1); P.x+=Math.sin(P.body)*P.sp*dt; P.z+=Math.cos(P.body)*P.sp*dt; P.y=H(P.x,P.z); P.vx=Math.sin(P.body)*P.sp; P.vz=Math.cos(P.body)*P.sp; L-=2; if(Math.abs(P.sp)>2){ for(const s of men) if((s.side||OWN.on()&&Math.abs(P.sp)>3.5)&&live(s)&&s.d.h<4){ const ex=s.x-P.x,ez=s.z-P.z,a=ex*Math.sin(P.body)+ez*Math.cos(P.body),b=ex*Math.cos(P.body)-ez*Math.sin(P.body); if(Math.abs(a)<4.4&&Math.abs(b)<2.2) kill(s,{p:1,v:[P.vx*.6+rnd(-2,2),rnd(1,3),P.vz*.6+rnd(-2,2)]}); } if(ABRAMS.on<0&&Math.random()<.5) for(const q of[1.5,-1.5]) puff(P.x-Math.sin(P.body)*3.5+Math.cos(P.body)*q,P.y+.3,P.z-Math.cos(P.body)*3.5-Math.sin(P.body)*q,rnd(-1,1),rnd(.5,1.6),rnd(-1,1),{c:DUST(),s:.8,gr:1.8,l:1.6,a:.35}); } if((P.pt-=dt)<0){ P.pt=1; shock(P.x,P.z,38,.28,'machine',1); } P.ads=lerp(P.ads,keys.aim?1:0,.15); }
  if(kitId==='apache'){ const u=(keys.Space?1:0)-(keys.KeyC||keys.ShiftLeft?1:0)+(stick.up||0),sp=23,a=1-Math.exp(-dt*1.5); P.vx=lerp(P.vx,(sy*f-cy*r)/l*sp,a); P.vz=lerp(P.vz,(cy*f+sy*r)/l*sp,a); P.vy=lerp(P.vy,u*10,1-Math.exp(-dt*2.5)); P.x+=P.vx*dt; P.z+=P.vz*dt; P.y+=P.vy*dt; const g=H(P.x,P.z); P.y=clamp(P.y,g+4,Math.max(g+4,62)); L=185; if(P.y-g<16&&Math.random()<dt*34){ const q=rnd(6.28); puff(P.x+Math.cos(q)*5,g+.3,P.z+Math.sin(q)*5,Math.cos(q)*11,rnd(.3,1.2),Math.sin(q)*11,{c:DUST(),s:1.2,gr:2.2,l:1.5,a:.3}); } if((P.pt-=dt)<0){ P.pt=1; shock(P.x,P.z,Math.max(20,58-(P.y-g)*.6),.3,'machine',1); } P.ads=lerp(P.ads,keys.aim?1:0,.15); }
  P.x=clamp(P.x,-L,L); P.z=clamp(P.z,-190,205); if(kitId==='apache'&&T.kind==='pass') P.x=clamp(P.x,-80,22); if(kitId==='tank') P.y=H(P.x,P.z); landKeep(dt);
  const two=LN.step(dt); /* both clocks run every step */ if(MELEE.step(dt)||two); else if(P.rel>0){ if(kitId==='marine'||kitId==='sniper') reloadSound(P.rel,dt); P.rel-=dt; if(P.rel<=0){ const n=Math.min(K.p.mag-P.mag,P.res); P.mag+=n; P.res-=n; } } else if(keys.fire&&P.cd<=0&&P.mag>0) firePrimary(); else if(keys.fire&&P.mag<=0) reload();
}
const sighted=()=>!K.eye&&P.alive&&P.ads>.55; // looking through the gunner's sight of the tank or the helicopter
function placeCamera(dt){
  const s2=shake*shake*.9; let ji=0; shake=Math.max(0,shake-dt*1.7); const j=()=>tremor(ji++)*s2; for(const k in vm) vm[k].visible=false; tank.g.visible=kitId==='tank'; heli.g.visible=kitId==='apache'&&(mode!=='play'||P.alive);
  HERO.step(dt);
  const d=look(V(0,0,0)); let fov=COARSE?78:72;
  const turn=mode==='menu'?MENU.spin:0; // on the title screen you turn him, or the machine, by hand
  if(kitId==='tank'){ tank.g.position.set(P.x,P.y,P.z); const e=2.5,y=P.body+turn,px=(H(P.x+Math.sin(y)*e,P.z+Math.cos(y)*e)-H(P.x-Math.sin(y)*e,P.z-Math.cos(y)*e))/(2*e); tank.g.rotation.set(-Math.atan(px)-(P.sp||0)*.004,y,0,'YXZ'); let a=((P.yaw-P.body-P.tur+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; P.tur+=clamp(a,-dt*2.4,dt*2.4); tank.tur.rotation.y=P.tur; tank.gun.rotation.x=-clamp(P.pitch+.1,-.12,.3); tank.rc=(tank.rc||0)*Math.exp(-dt*6); tank.gun.position.z=1.6-tank.rc*.7; ABRAMS.step(dt); }
  if(kitId==='apache') HELI.pose(dt);
  if(mode==='menu') return;
  if(K.eye){ const v=Math.hypot(P.vx,P.vz)/6.6,b=Math.sin(P.bob)*.02*v,b2=Math.abs(Math.cos(P.bob))*.055*v; let ey=(P.eyeH||K.eye)-(P.land||0)+b2*(P.slow||1); if(!P.alive) ey=Math.max(.3,(P.eyeH||K.eye)-P.dieT*2.6); camera.position.set(P.x-Math.cos(P.yaw)*b,P.y+ey,P.z+Math.sin(P.yaw)*b); tv.copy(camera.position).add(d); camera.lookAt(tv); camera.rotateZ(j()*.03+b*.25+(P.alive?0:Math.min(1,P.dieT*1.8))); camera.rotateX(j()*.025); camera.rotateY(j()*.02); headKnock(); fov=lerp(fov,46,P.ads)+(P.run?5:0); if(kitId==='sniper'||SNIPER.lent) fov=SNIPER.view2(fov,dt);
    const g=vm[kitId]; g.visible=P.alive&&SNIPER.zoom()===1; gunPose(g,v,dt); MELEE.pose(g,dt); }
  else { const ap=kitId==='apache',q=clamp(P.ads,0,1),z=q*q*(3-2*q),back=ap?21:11.5,up=ap?7.9:5.6,sy=Math.sin(P.yaw),cy=Math.cos(P.yaw),pb=Math.cos(P.pitch*.5);
    // From behind: high enough that your own machine stays below the crosshair. Aiming: through the gunner's sight, on the turret roof or in the nose, with nothing of yours in the way.
    camera.position.set(P.x-sy*back*pb-cy*(ap?0:1.4),P.y+up-P.pitch*back*.55,P.z-cy*back*pb+sy*(ap?0:1.4));
    if(ap&&P.pitch<-.18){ // looking down, swing up and over it, or nose and rotor would cover what is below
      const t=Math.min(1,(-.18-P.pitch)/.27),s=t*t*(3-2*t),dn=Math.sin(-P.pitch),c=Math.cos(P.pitch),far=21+5*t*t+4*(dn-.18),h=7.9+1.2*(dn-.18),b=far*c-h*dn; camera.position.lerp(tv.set(P.x-sy*b,P.y+far*dn+h*c,P.z-cy*b),s); }
    camera.position.y=Math.max(camera.position.y,H(camera.position.x,camera.position.z)+1);
    const e=ap?4.5:.9; tv.set(P.x+sy*e,P.y+(ap?Math.sin(time*1.3)*.15-.1:2.95),P.z+cy*e); camera.position.lerp(tv,z); if(sighted()) (ap?heli:tank).g.visible=false;
    tv.copy(camera.position).add(d); camera.lookAt(tv); const k=1-z*.72; camera.rotateZ(j()*.02*k); camera.rotateX(j()*.015*k); headKnock(); fov=lerp(fov,24,z); }
  if(innerWidth<innerHeight&&SNIPER.zoom()===1) fov=Math.min(92,fov+14); if(Math.abs(camera.fov-fov)>(SNIPER.zoom()>1?.002:.05)){ camera.fov=fov; camera.updateProjectionMatrix(); }
}

/* ---------- battle flow ---------- */
// An army gives up when this share of its strength is left: yours, theirs.
const BREAK=[.3,.27]; let roll=0,held=0,crest=0;
function stepBattle(dt){ time+=dt; buildGrid(); stepRanks(dt); stepMen(dt); for(let i=timers.length-1;i>=0;i--){ const t=timers[i]; t.t-=dt; if(t.t<=0){ timers.splice(i,1); t.f(); } } stepShots(dt); stepShells(dt); SNIPER.fly(dt); KEY.step(dt); RAG.step(dt);
  if((roll-=dt)<0){ roll=.1; let near=0,lv=0,all=0,up=0,horse=null,horseDist=42*42; const c=[0,0],v=[0,0]; for(const s of men){ const st=s.st; if(st==='dead'||st==='gone'||st==='hurt'||s.out) continue; const k=s.side; c[k]++; v[k]+=st==='wait'?1:st==='flee'?(k?.22:.12):.4+.6*Math.min(1,s.nv*1.3); if(st!=='wait'&&s.td<4) near++;
    if(s.d.horse && s.sp>2 && st!=='wait'){
      const distance=(s.x-P.x)**2+(s.z-P.z)**2;
      if(distance<horseDist){ horseDist=distance; horse=s; }
    }
     if(k&&st!=='flee'&&st!=='wait'){ if(s.w&&s.w.done) lv++; up++; } }
    for(const k of[0,1]){ army[k].mor=clamp(v[k]/army[k].n,0,1); army[k].live=c[k]; } if(mode==='play') Snd.field(near,army[1].broke,horse); for(const w of waves) if(w.done) all+=w.n;
    const nw=waves.find(w=>!w.done&&!w.late); if(nw&&(time>=nw.t||time>20&&lv<all*.3&&!battle.steady)) arrive(nw); const fresh=waves.find(w=>!w.done&&w.late); if(fresh&&time>=fresh.t&&time-crest>(LANE()<60?8:5)&&up<held*.72){ crest=time; arrive(fresh); } }
  if(mode==='play'){ const B0=battle.nerve||BREAK,e=clamp((army[1].mor-B0[1])/(1-B0[1]),0,1),a=clamp((army[0].mor-B0[0])/(1-B0[0]),0,1); army[1].bar=e; army[0].bar=a; if(!army[0].charge&&e<.42&&a>.15){ army[0].charge=true; HUD.note('up'); Snd.horn(165); for(const s of men) if(!s.side&&live(s)) s.nv=1; }
    if(!army[1].broke&&!army[0].broke){ if(e<=0) { army[1].broke=true; for(const w of waves) if(!w.done)w.done=true; end(true); } else if(a<=0){ army[0].broke=true; end(false,OWN.why()); } }
  }
}
let ending=null;
function end(win,why){ if(ending) return; ending={win,why,t:win?5.5:2.8}; if(win){ HUD.note('run'); Snd.horn(196); slow=.35; setTimeout(()=>slow=1,1500); } }
function score(win){ const surv=army[0].live/army[0].n; return Math.max(0,Math.round((stats.kills*10-(stats.ff||0)*30+stats.fled*6+(stats.boss?400:0)+(win?2500+surv*2500:0))*K.mult)); }
function result(){ MIS.words(ending); FIELD.words(ending); const{win,why}=ending; mode='result'; Snd.stop(); release(); SNIPER.leave(); const s=score(win),surv=Math.round(army[0].live/army[0].n*100),bk='best.'+(battle.id||battle.name),old=store.get(bk,0),t=Math.round(time),ac=stats.shots?Math.round(stats.hits/stats.shots*100):0; if(s>old) store.set(bk,s); if(win){ const w=store.get('won',{}); w[battle.id||battle.name]=1; store.set('won',w); }
  const done=SORTIE.result(win),txt=win?battle.win:battle.lose; $('r-year').textContent=battle.year+(win?', revised':', unchanged'); $('r-title').textContent=txt[0]; $('r-body').textContent=(why?why+' ':'')+txt[1]; const rows=done?done.rows:[['Score',s.toLocaleString()+(s>old&&old?' (new best)':'')],['Felled by you',stats.kills],['Ran for their lives',stats.fled],['Your own men you hit',stats.ff||0],['Most in one blast',stats.best],['Your line still standing',surv+'%'],['Accuracy',ac+'%'],['Time',(t/60|0)+':'+String(t%60).padStart(2,'0')]]; $('r-stats').replaceChildren(...rows.map(([a,b])=>{ const d=document.createElement('div'),x=document.createElement('dt'),y=document.createElement('dd'); x.textContent=a; y.textContent=b; d.append(x,y); return d; }));
  if(done) shareText=`Wrong Century, mission: ${battle.name}, ${battle.year}\n${win?'“'+txt[0]+'”':'History stayed the way it was.'}\n${K.n}${done.g?', grade '+done.g:''}\n${done.rows.slice(1,-3).map(r=>r.join(': ')).join('\n')}`; else shareText=`Wrong Century: ${battle.name}, ${battle.year}\n${win?'“'+txt[0]+'”':'History stayed the way it was.'}\n${K.n}, ${stats.kills} felled, ${stats.fled} ran, ${surv}% of my line standing\nScore ${s.toLocaleString()}. Beat it.`; $('r-copy').textContent='Copy result'; show('result'); }
let shareText='';

/* ---------- screens ---------- */
function show(id){ for(const k of['menu','hud','pause','result','forge']) $(k).hidden=k!==id&&!(k==='hud'&&(id==='pause')); document.body.dataset.s=id; }
let customs=store.get('customs',[]).map(clean).filter(Boolean);
const menuLists=()=>MENU.lists();
function heroPose(){ [P.x,P.z]=landSpot('hero')||[0,battle.terrain==='hill'?4:18]; if(kitId==='tank'){ P.z+=3; P.body=.35; P.yaw=.05; } else P.yaw=.25; P.y=H(P.x,P.z); if(kitId==='apache'){ P.yaw=.5; P.z+=battle.terrain==='redoubt'?5:2; const at=landSpot('heli'); if(at) [P.x,P.z]=at; /* level ground for three wheels, clear of the ditch */ P.y=H(P.x,P.z)+HELI.LAND; } }
function choose(b){ b=MIS.pick(b); loadBattle(b); newPlayer(); heroPose(); store.set('battle',b.mission?.of||b.id||b.name); menuLists(); placeCrate(); ending=null; PERF.ready(); }
function toMenu(){ mode='menu'; paused=false; release(); SORTIE.stop(); SNIPER.leave(); choose(battle); show('menu'); MENU.jump(); Snd.stop(); resize(); }
function placeCrate(){ if(battle.mission){ crate.position.set(1e5,0,0); return; } const z=battle.terrain==='pass'?-4:battle.advance?-14:battle.terrain==='hill'?-20:-9; const[cx,cz]=landSpot('crate')||[battle.terrain==='pass'?-4:4,z]; crate.position.set(cx,H(cx,cz),cz); }
function deploy(){ HERO.rest(); Snd.init(); mode='play'; paused=false; ending=null; loadBattle(battle); newPlayer(); HUD.start(); SORTIE.begin(); placeCamera(.016); RAG.rehearse(); PERF.warm(); for(let i=0;i<2&&AUTO.probe();i++){ loadBattle(battle); newPlayer(); SORTIE.begin(); placeCamera(.016); PERF.warm(); } if(!MIS.on) placeCrate(); for(const k in keys) keys[k]=false; show('hud'); camera.clearViewOffset(); $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go'); Snd.start(); if(!MIS.on){ Snd.horn(110); Snd.boom(1,.5); } HUD.start(); SNIPER.begin(); grab(); SORTIE.ui(); if(!MIS.on&&!battle.mission) shock(P.x,P.z,12,.5,'arrival',0); }
let locked=false,lockFail=false; const cv=renderer.domElement;
function grab(){ if(COARSE) return; try{ const p=cv.requestPointerLock(); p?.catch?.(()=>{ lockFail=true; }); }catch{ lockFail=true; } } function release(){ if(document.pointerLockElement) document.exitPointerLock(); }
function pause(v){ if(mode!=='play'||ending) return; paused=v; if(v){ for(const k in keys) keys[k]=false; show('pause'); release(); Snd.ctx?.suspend(); } else { show('hud'); Snd.ctx?.resume(); grab(); } }
document.addEventListener('pointerlockchange',()=>{ const l=!!document.pointerLockElement; if(locked&&!l&&mode==='play'&&!paused) pause(true); locked=l; }); document.addEventListener('pointerlockerror',()=>lockFail=true);
addEventListener('keydown',e=>{ if(mode!=='play') return; if(e.code==='Escape'||e.code==='KeyP'){ pause(!paused); return; } if(paused) return; keys[e.code]=true; if(['Space','ArrowUp','ArrowDown','Tab'].includes(e.code)) e.preventDefault(); if(e.repeat||!P.alive) return; if(e.code==='KeyR') reload(); if(e.code==='KeyQ'||e.code==='KeyG') fireQ(); if(e.code==='KeyF') fireF(); });
addEventListener('keyup',e=>keys[e.code]=false); addEventListener('blur',()=>{ if(mode==='play'&&!paused) pause(true); }); document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(true); });
cv.addEventListener('mousedown',e=>{ if(mode!=='play'||paused||COARSE) return; if(!locked&&!lockFail) grab(); if(e.button===0) keys.fire=true; if(e.button===2) keys.aim=true; }); addEventListener('mouseup',e=>{ if(e.button===0) keys.fire=false; if(e.button===2) keys.aim=false; }); addEventListener('contextmenu',e=>{ if(mode==='play') e.preventDefault(); });
function turn(dx,dy,k=1){ if(!P.alive) return; const s=.0021*opts.sens*k*(P.zk??1-P.ads*(K.eye?.45:.66)); P.yaw-=dx*s; P.pitch=clamp(P.pitch-dy*s,kitId==='tank'?-.5:-1.35,kitId==='apache'?.5:1.3); P.mx=dx; P.my=dy; }
addEventListener('mousemove',e=>{ if(mode==='play'&&!paused&&!COARSE&&(locked||lockFail)){ if(Math.abs(e.movementX)<400) turn(e.movementX,e.movementY); P.edge=lockFail?(e.clientX<30?-1:e.clientX>innerWidth-30?1:0):0; } });
// touch
const tc={}; function tStart(e){ if(mode!=='play'||paused) return; for(const t of e.changedTouches){ const b=t.target.closest?.('[data-k]'); if(b){ const k=b.dataset.k; if(k==='q') fireQ(); else if(k==='f') fireF(); else if(k==='r') reload(); else if(k==='aim') keys.aim=!keys.aim; else if(k==='up') stick.up=1; else if(k==='dn') stick.up=-1; else if(k==='pause') pause(true); else if(k==='fire') keys.fire=true; tc[t.identifier]={k:k==='fire'?'look':'btn',b:k,x:t.clientX,y:t.clientY}; } else if(t.clientX<innerWidth*.42){ tc[t.identifier]={k:'move',x:t.clientX,y:t.clientY}; const s=$('stick'); s.style.left=t.clientX+'px'; s.style.top=t.clientY+'px'; s.hidden=false; } else tc[t.identifier]={k:'look',x:t.clientX,y:t.clientY}; } e.preventDefault(); }
function tMove(e){ for(const t of e.changedTouches){ const c=tc[t.identifier]; if(!c) continue; const dx=t.clientX-c.x,dy=t.clientY-c.y; if(c.k==='look'){ turn(dx,dy,2.3); c.x=t.clientX; c.y=t.clientY; } if(c.k==='move'){ const l=Math.max(1,Math.hypot(dx,dy)/52); stick.x=dx/52/l; stick.y=dy/52/l; stick.run=dy<-75; $('knob').style.transform=`translate(${stick.x*38}px,${stick.y*38}px)`; } } e.preventDefault(); }
function tEnd(e){ for(const t of e.changedTouches){ const c=tc[t.identifier]; if(!c) continue; if(c.k==='move'){ stick.x=stick.y=0; stick.run=false; $('stick').hidden=true; } if(c.b==='fire') keys.fire=false; if(c.b==='up'||c.b==='dn') stick.up=0; delete tc[t.identifier]; } }
for(const el of[cv,$('touch')]){ el.addEventListener('touchstart',tStart,{passive:false}); el.addEventListener('touchmove',tMove,{passive:false}); el.addEventListener('touchend',tEnd); el.addEventListener('touchcancel',tEnd); } if(COARSE) document.body.classList.add('coarse');

/* ---------- HUD ---------- */
let hudT=0;
function hud(dt){ const ch=$('cross'); ch.style.setProperty('--g',(6+P.bloom*13+(K.eye?Math.hypot(P.vx,P.vz)*1.6:0))*(.25+.75*STANCE.aim())*(1-P.ads*.7)+'px'); ch.classList.toggle('hit',P.hitT>0); ch.classList.toggle('ally',!!P.ffAim||P.ffT>0); ch.classList.toggle('own',P.ffT>0); ch.classList.toggle('dot',!!K.eye&&P.ads>.55); ch.style.opacity=P.alive?1:0; $('dmg').style.opacity=Math.max(0,$('dmg').style.opacity-dt*1.2); if((hudT-=dt)>0) return; hudT=.05; HUD.tick(); STANCE.hud(); SNIPER.hud(); }

/* ---------- battle builder ---------- */
const FU=Object.keys(UNITS).filter(k=>!UNITS[k].boss&&!UNITS[k].of&&!UNITS[k].spare),OURS=FU.filter(k=>!FOE_ONLY.includes(k)&&!UNITS[k].noally);
// Who leads the other side in a battle from the builder, as near to its time and dress as there is a man for it. Anybody else gets the ancient commander.
const CHIEF={}; for(const[c,l]of Object.entries({hydarnes:'persian immortal parcher',hannibal:'african celt numidian',william:'norman narcher knight',ncommander:'huscarl fyrd manatarms longbow english frknight frcrossbow genoese crossbow byzantine',
  fcommander:'french guard cuirassier russian cossack ruscuir colonist cannon rcannon ccannon',howe:'redcoat redcoat2 grenadier lightinf bcannon',longstreet:'confed scannon',mehmed:'janissary janbow azab irregular anatolian sipahi bombard culverin',yamagata:'imperial police union irish zouave mcannon krupp mortar'})) for(const k of l.split(' ')) CHIEF[k]=c; /* a dark blue coat and a kepi serve for a Union general too */
const OPEN=k=>SKIES[k]&&!SKIES[k].dark&&!SKIES[k].own; // skies that belong to a mission are not for the builder
function clean(o){ try{ if(!o||typeof o!=='object') return null; const t=(v,n,d='')=>String(v??d).slice(0,n),u=v=>FU.includes(v)?v:'persian',N=(v,a,b)=>clamp(Math.round(+v)||a,a,b); const A=UNITS[u(o.au)].noally?'union':OURS.includes(o.au)?o.au:'hoplite',E=u(o.eu),E2=o.eu2==='none'?'none':u(o.eu2),at=['front','flanks','ring','rear'].includes(o.at)?o.at:'front',n1=N(o.en,10,4000),n2=N(o.en2,1,1500),cap=(k,n)=>UNITS[k].h>4?Math.min(n,24):UNITS[k].gun?Math.min(n,12):n; const mk=(t0,k,n,a,x={})=>({t:t0,u:k,n:Math.max(1,cap(k,n)),a,d:92,w:UNITS[k].gun?6:34,...(UNITS[k].gun?{gap:9,hold:1}:{}),...x});
    const shut=o.terrain==='landwall'&&(at==='ring'||at==='rear'); // the city wall is whole behind you: they come along it instead
    const g1=a=>shut?[mk(a,E,n1/4|0,0),mk(a,E,n1/8|0,93,{w:6,d:84}),mk(a+14,E,n1/8|0,-93,{w:6,d:84,msg:'Inside the walls'})]:at==='flanks'?[mk(a,E,n1/4|0,60),mk(a,E,n1/4|0,-60)]:at==='ring'?[mk(a,E,n1/2|0,0,{ring:1,d:78})]:at==='rear'?[mk(a,E,n1/4|0,0),mk(a+14,E,n1/4|0,180,{msg:'Behind you'})]:[mk(a,E,n1/2|0,0)];
    return {custom:1,src:{name:t(o.name,40,'Untitled battle'),year:t(o.year,16,'Once'),win:t(o.win,300),au:A,an:N(o.an,0,2500),eu:E,en:n1,eu2:E2,en2:n2,at,terrain:TERRAINS[o.terrain]?o.terrain:'plain',sky:OPEN(o.sky)?o.sky:'noon',cm:t(o.cm,30)},
      name:t(o.name,40,'Untitled battle')||'Untitled battle',year:t(o.year,16,'Once'),place:'A battle from the workshop',side:UNITS[A].n,foe:UNITS[E].n,terrain:TERRAINS[o.terrain]?o.terrain:'plain',sky:OPEN(o.sky)?o.sky:'noon',fact:`${UNITS[A].n} face ${n1} ${UNITS[E].n.toLowerCase()}${E2!=='none'?' and '+cap(E2,n2)+' '+UNITS[E2].n.toLowerCase():''}.`,goal:'Break them.',allies:[{u:A,n:Math.max(4,cap(A,N(o.an,4,2500))),w:30}],waves:[...g1(0),...(E2!=='none'?[mk(28,E2,n2,at==='ring'&&!shut?180:20,{msg:UNITS[E2].n})]:[]),...g1(55)],boss:t(o.cm,30)?{name:t(o.cm,30),t:55,a:0,d:112,u:CHIEF[E]||'pcommander'}:null,barks:['“What in the name of every god is that?”','“Nobody mentioned this at training.”'],win:['History has been edited',t(o.win,300)||'Scholars are still arguing about the footprints.'],lose:['History holds','Nothing changed, except for one very confusing burial.']}; }catch{ return null; } }
const enc=o=>'WC1.'+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,''), dec=s=>{ const m=String(s).match(/WC1\.([\w-]+)/); if(!m) return null; try{ return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))); }catch{ return null; } };
const FF=['name','year','win','au','an','eu','en','eu2','en2','at','terrain','sky','cm'];
function forgeInit(){ const opt=(id,l)=>$('f-'+id).replaceChildren(...l.map(([v,t])=>new Option(t,v))),ul=FU.map(k=>[k,UNITS[k].n]); opt('au',ul.filter(u=>!UNITS[u[0]].gun&&OURS.includes(u[0]))); opt('eu',ul.filter(u=>!UNITS[u[0]].gun)); opt('eu2',[['none','Nobody else'],...ul]); opt('terrain',Object.entries(TERRAINS)); opt('sky',Object.entries(SKIES).filter(([k])=>OPEN(k)).map(([k,v])=>[k,v.n])); opt('at',[['front','Head on'],['flanks','Both flanks'],['ring','Every direction'],['rear','Front and rear']]);
  const d=store.get('draft',{name:'Elephants at Hastings',year:'1066, sort of',win:'The Bayeux Tapestry is now mostly elephants.',au:'huscarl',an:1200,eu:'norman',en:2400,eu2:'elephant',en2:12,at:'front',terrain:'hill',sky:'snow',cm:'Hannibal, lost'}); FF.forEach(k=>$('f-'+k).value=d[k]??''); const ch=()=>{ store.set('draft',form()); $('f-code').value=enc(clean(form()).src); $('f-msg').textContent=''; }; $('forge').addEventListener('input',e=>{ if(e.target.id!=='f-code') ch(); }); ch(); }
const form=()=>Object.fromEntries(FF.map(k=>[k,$('f-'+k).value]));
function addCustom(b){ customs=customs.filter(c=>c.name!==b.name); customs.push(b); store.set('customs',customs.map(c=>c.src)); show('menu'); choose(b); MENU.to('kit'); }
async function copy(t,btn){ try{ await navigator.clipboard.writeText(t); btn.textContent='Copied'; }catch{ btn.textContent='Could not copy'; } }

/* ---------- start ---------- */
// A battle starts once its sky and ground have arrived. The mouse is taken at the click, while the browser still allows it.
let going=0; function go(){ if(going) return; if(seen>=pend) return deploy(); grab(); $('load').hidden=false; document.body.classList.add('wait'); const t0=performance.now(); going=setInterval(()=>{ if(seen<pend&&performance.now()-t0<20000) return; clearInterval(going); going=0; document.body.classList.remove('wait'); deploy(); },60); }
function bind(){
  // Begin decoding on the first user gesture. Deployment never waits for audio.
  document.addEventListener('pointerdown',()=>Snd.init(),{once:true});
  MENU.init(); $('go').onclick=go; $('p-resume').onclick=()=>pause(false); $('p-restart').onclick=()=>deploy(); $('p-quit').onclick=toMenu; $('r-again').onclick=go; $('r-menu').onclick=()=>{ toMenu(); MENU.to('battles'); }; $('r-copy').onclick=e=>copy(shareText,e.target);
  $('m-forge').onclick=()=>show('forge'); $('f-back').onclick=()=>show('menu'); $('f-play').onclick=()=>addCustom(clean(form())); $('f-copy').onclick=e=>copy($('f-code').value,e.target); $('f-load').onclick=()=>{ const b=dec($('f-code').value); if(!b){ $('f-msg').textContent='That code is not a battle. Codes start with WC1.'; return; } FF.forEach(k=>$('f-'+k).value=b.src[k]??''); store.set('draft',form()); addCustom(b); }; $('m-del').onclick=()=>{ customs=customs.filter(c=>c!==battle); store.set('customs',customs.map(c=>c.src)); choose(BATTLES[0]); };
  AUTO.label(); $('o-gfx').onchange=e=>{ AUTO.set(e.target.value); resize(); if(mode==='menu') choose(battle); }; $('o-blood').checked=opts.blood; $('o-blood').onchange=e=>{ opts.blood=e.target.checked; store.set('blood',opts.blood); }; $('o-ff').checked=opts.ff; $('o-ff').onchange=e=>{ opts.ff=e.target.checked; store.set('ff',opts.ff); }; $('o-sound').checked=Snd.on; $('o-sound').onchange=()=>Snd.toggle(); $('o-sens').value=opts.sens; $('o-sens').oninput=e=>{ opts.sens=+e.target.value; store.set('sens',opts.sens); }; addEventListener('resize',resize); }
const cb=new Build(1); cb.box(1.3,.7,.8,0x59603f,0,.35,0); cb.box(1.34,.06,.84,0x3c412c,0,.72,0); const jetM=new THREE.Mesh(jetGeo(),machineMat()); jetM.visible=false; jetM.castShadow=true; scene.add(jetM);
const beam=new THREE.Mesh(new THREE.CylinderGeometry(.25,.5,26,12,1,true).translate(0,13,0),new THREE.MeshBasicMaterial({color:0xa6ff3e,transparent:true,opacity:.16,depthWrite:false,side:2,fog:false})); { const c=new THREE.Mesh(modelGeo('crate',1.5),new THREE.MeshStandardMaterial({map:getT('crate_c.jpg',1),normalMap:getT('crate_n.jpg'),roughness:.85})); c.castShadow=true; crate.add(c,beam); scene.add(crate); }
const rainG=new THREE.BufferGeometry(); { const a=[]; for(let i=0;i<1400;i++) a.push(rnd(-22,22),rnd(-4,16),rnd(-22,22)); rainG.setAttribute('position',new THREE.Float32BufferAttribute(a.flatMap((v,i)=>i%3===2?[a[i-2],a[i-1],v,a[i-2],a[i-1]+.8,v]:[]),3)); } const rain=new THREE.LineSegments(rainG,new THREE.LineBasicMaterial({color:0xc9d3d6,transparent:true,opacity:.13,fog:false})); rain.frustumCulled=false; scene.add(rain);
const snow=new THREE.Points(rainG,new THREE.PointsMaterial({color:0xffffff,size:.07,transparent:true,opacity:.85,fog:false})); snow.material.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <map_particle_fragment>','diffuseColor.a*=smoothstep(.5,.15,length(gl_PointCoord-.5));'); }; snow.frustumCulled=false; scene.add(snow);
function weather(dt){ const s=SKIES[battle.sky]; rain.visible=!!s.rain; snow.visible=!!s.snow; const w=s.rain?rain:snow; if(!w.visible) return; w.position.set(camera.position.x,camera.position.y-((time*(s.rain?17:1.6))%(s.rain?5:4))+3,camera.position.z); if(battle.sky==='smoke') return; }
let last=0;
function draw(){
  if(GPU.lost) return;
  renderer.updateFrame();
  PERF.frame();
  LIGHT.frame();
  if(!composer){
    renderer.render(scene,camera);
    return;
  }
  const u=grade.uniforms;
  u.hurt.value=clamp(1-P.hp/K.hp,0,1)*(mode==='play'?.9:0);
  u.shock.value=concuss;
  u.adm.value=EXPO*expoK;
  const f=Math.tan(camera.fov*Math.PI/360);
  u.pj.value.set(f*camera.aspect,f);
  u.tZ.value=composer.readBuffer.depthTexture;
  composer.render();
}
function update(dt){
  U.t.value+=dt; muzzle.intensity*=Math.exp(-dt*40); concuss=Math.max(0,concuss-dt*.55);
  if(mode==='menu'||mode==='forge'){ if(seen>=pend&&(time*3|0)!==((time+dt)*3|0)) RAG.stock(1); time+=dt; buildGrid(); for(const s of men){ s.ph+=dt*1.1; s.stride=.1; } MENU.cam(dt); }
  else { const n=Math.min(2,Math.ceil(dt/.034)),h=Math.min(dt/n,.034); /* below fifteen pictures a second time runs slower; catching up would only make it worse */ for(let i=0;i<n;i++){ stepPlayer(h); MIS.on?MIS.step(h):stepBattle(h); SORTIE.step(h); } if(P.edge&&lockFail) turn(P.edge*9,0); }
  if(jet.on){ jet.t+=dt; const d=(jet.t-1.75)*125; jetM.visible=true; jetM.position.set(jet.x+jet.dx*d,jet.h+Math.max(0,d)*.14,jet.z+jet.dz*d); jetM.rotation.set(-.05-Math.max(0,d)*.0007,Math.atan2(jet.dx,jet.dz),0,'YXZ'); if(jet.t>4.6){ jet.on=false; jetM.visible=false; } }
  crate.visible=mode==='play'&&!!K.eye&&!battle.mission; beam.visible=!(time<P.crate); beam.material.opacity=.1+.05*Math.sin(time*3)+(P.res<K.p.mag*2?.16:0);
  placeCamera(dt); stepPuffs(dt); stepFeel(dt); weather(dt); RAG.draw(); LIGHT.place(); crowdDraw(); const c=mode==='menu'?P:camera.position,D=sunL.userData.d,ox=c.x+(mode==='play'?Math.sin(P.yaw)*26:0),oz=c.z+(mode==='play'?Math.cos(P.yaw)*26:0),sn=.5,x=Math.round(ox/sn)*sn,z=Math.round(oz/sn)*sn,y=H(x,z); sunL.target.position.set(x,y,z); sunL.position.set(x+D.x*150,y+D.y*150,z+D.z*150); lookFrame(dt); MIS.frame(dt); FIELD.frame(dt); nightFrame(dt);
  if(mode==='play') hud(dt);
  if(ending&&mode==='play'){ ending.t-=dt; if(ending.t<=0) result(); }
}
function frame(t){ requestAnimationFrame(frame); const raw=Math.min(.1,(t-last)/1000||.016); last=t; if(paused||GPU.lost) return; const a=performance.now(); update(raw*slow); draw(); const code=(performance.now()-a)/1000;
  if(seen>=pend&&!window.__noauto){ if(mode==='play') AUTO.tick(raw,code); else if(mode==='menu') AUTO.menu(raw); } }
buildModels(); HUD.init(); forgeInit(); bind(); resize(); clearMarks(); { const id=store.get('battle',''),b=[...BATTLES,...customs].find(b=>(b.id||b.name)===id)||BATTLES[0]; battle=b; K=KITS[kitId]||KITS[kitId='marine']; P={x:0,y:0,z:0,alive:true}; choose(b); } show('menu'); if(!window.__manual) requestAnimationFrame(frame);
