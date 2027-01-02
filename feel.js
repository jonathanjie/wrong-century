// What shooting feels like: the rifle in your hands, flash and brass, what bullets and shells do where they land, and how your head takes it.

/* ---------- pictures drawn once ---------- */
// Four muzzle flashes on one sheet: a hot core and a few ragged tongues.
const flashTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=512; const g=c.getContext('2d'); g.globalCompositeOperation='lighter'; for(let q=0;q<4;q++){ const X=128+q%2*256,Y=128+(q>>1)*256; g.save(); g.beginPath(); g.rect(X-127,Y-127,254,254); g.clip();
    const blob=(x,y,r,a)=>{ const b=g.createRadialGradient(x,y,0,x,y,r); b.addColorStop(0,`rgba(255,244,214,${a})`); b.addColorStop(.3,`rgba(255,196,104,${a*.55})`); b.addColorStop(.65,`rgba(240,110,30,${a*.16})`); b.addColorStop(1,'rgba(160,40,0,0)'); g.fillStyle=b; g.fillRect(x-r,y-r,2*r,2*r); };
    blob(X,Y,120,.5); const n=5+q%2; for(let i=0;i<n;i++){ const a=i/n*6.283+rnd(-.35,.35)+q,L=rnd(45,108); let px=X,py=Y,w=rnd(15,24); for(let t=0;t<14;t++){ const u=t/14; blob(X+Math.cos(a+Math.sin(u*5+i)*.1)*L*u+rnd(-3,3),Y+Math.sin(a+Math.sin(u*5+i)*.1)*L*u+rnd(-3,3),w*(1-u*.8)+3,.34*(1-u*.6)); } } blob(X,Y,42,1); g.restore(); }
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; return t; })();
const flashMat=k=>new THREE.MeshBasicMaterial({map:flashTex,color:new THREE.Color(k,k*.93,k*.8),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:2,fog:false,toneMapped:false});
const cellUV=(g,q)=>{ const u=g.attributes.uv; if(!g.userData.u0) g.userData.u0=u.array.slice(); for(let i=0;i<u.count;i++) u.setXY(i,g.userData.u0[i*2]*.5+q%2*.5,g.userData.u0[i*2+1]*.5+(q>>1)*.5); u.needsUpdate=true; };

/* ---------- the gun in your hands ---------- */
const VM={};
// Cuts one geometry into named parts by which triangles hang together.
function cutParts(g,name){ const p=g.attributes.position.array,ix=g.index?g.index.array:null,n=p.length/3,par=new Int32Array(n).map((_,i)=>i),f=i=>{ while(par[i]!==i) i=par[i]=par[par[i]]; return i; },m=new Map(),nt=(ix?ix.length:n)/3,at=(t,k)=>ix?ix[t*3+k]:t*3+k;
  for(let i=0;i<n;i++){ const k=Math.round(p[i*3]*4000)+','+Math.round(p[i*3+1]*4000)+','+Math.round(p[i*3+2]*4000),o=m.get(k); if(o===undefined) m.set(k,i); else par[f(i)]=f(o); } for(let t=0;t<nt;t++){ par[f(at(t,0))]=f(at(t,1)); par[f(at(t,1))]=f(at(t,2)); }
  const B={}; for(let i=0;i<n;i++){ const b=B[f(i)]??={lo:[9,9,9],hi:[-9,-9,-9],n:0}; b.n++; for(let j=0;j<3;j++){ b.lo[j]=Math.min(b.lo[j],p[i*3+j]); b.hi[j]=Math.max(b.hi[j],p[i*3+j]); } } const out={}; for(let t=0;t<nt;t++){ const k=name(B[f(at(t,0))]); (out[k]??=[]).push(at(t,0),at(t,1),at(t,2)); }
  const r={}; for(const k in out){ const q=new THREE.BufferGeometry(); for(const a in g.attributes) q.setAttribute(a,g.attributes[a]); q.setIndex(out[k]); r[k]=q; } return r; }
// The left arm is its own piece, so that it can leave the gun.
function pickLeft(g){ const sd=g.userData.side,n=g.attributes.position.count,out={left:[],rest:[],bag:[]},r={}; for(let i=0;i<n;i+=3) out[sd[i]===1?'left':sd[i]===2?'bag':'rest'].push(i,i+1,i+2); for(const k in out){ const q=r[k]=new THREE.BufferGeometry(); for(const a in g.attributes) q.setAttribute(a,g.attributes[a]); q.setIndex(out[k]); } return r; }
function dressGun(){ const sides=vm.marine.geometry.userData.side; for(const k in vm){ const g=vm[k],A=pickLeft(g.geometry),o=VM[k]={kick:new THREE.Group(),rx:0,ry:0,rz:0,pz:0,vx:0,vy:0,vz:0,vp:0}; g.geometry=A.rest; if(A.left){ o.left=new THREE.Mesh(A.left,g.material); g.add(o.left); } if(k==='gunner'){ o.bag=new THREE.Mesh(A.bag,g.material); g.add(o.bag); }
    if(k==='marine'){ const gun=g.children.find(c=>c!==o.left),M=cutParts(gun.geometry,b=>b.lo[1]<-.15&&b.hi[1]<.03?'mag':'rest'); gun.geometry=M.rest; o.mag=new THREE.Mesh(M.mag,gun.material); o.mag.rotation.y=Math.PI; g.add(o.mag); }
    const len=k==='marine'?.545:.89,y=k==='marine'?.02:.018; o.flash=new THREE.Group(); o.flash.position.set(0,y,len); const front=new THREE.Mesh(new THREE.PlaneGeometry(1,1),flashMat(5)),side=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.55).translate(.5,0,0).rotateY(-Math.PI/2),flashMat(3.2)); const s2=new THREE.Mesh(side.geometry,side.material); s2.rotation.z=Math.PI/2; o.flash.add(front,side,s2); o.flash.visible=false; for(const m of o.flash.children) m.renderOrder=6; g.add(o.flash); } LN.build(sides); }
// One shot: kick the springs, light the flash, throw the case.
function shotFeel(mo,d){ const o=VM[kitId]; if(!o) return; const mg=kitId==='gunner',a=1-P.ads*.45; o.vp+=(mg?1.15:1.35)*a; o.vx+=(mg?1.5:2.3)*a*rnd(.75,1.2); o.vy+=rnd(-1,1)*(mg?1.3:1.1)*a; o.vz+=rnd(-.5,1)*(mg?2.6:2.2)*a; o.ft=.028; const s=rnd(.15,.27)*(mg?1.25:1); o.flash.scale.setScalar(s); o.flash.rotation.z=rnd(6.283); cellUV(o.flash.children[0].geometry,Math.random()*4|0); camKick(rnd(.1,.16)*(mg?1.2:1)*a,rnd(-.1,.1),rnd(-.16,.16));
  const g=vm[kitId]; g.updateWorldMatrix(true,false); const q=V(mg?-.05:-.02,mg?-.02:.018,mg?.05:.045).applyMatrix4(g.matrixWorld),rx=-Math.cos(P.yaw),rz=Math.sin(P.yaw),f=rnd(-.5,.3),v=rnd(2.4,3.6); throwCase(q,rx*v+P.vx+Math.sin(P.yaw)*f,rnd(1,1.9),rz*v+P.vz+Math.cos(P.yaw)*f);
  if(stats.shots%2) puff(mo.x+d.x*1.5,mo.y+d.y*1.5,mo.z+d.z*1.5,d.x*3.2+rnd(-.3,.3),rnd(.1,.5),d.z*3.2+rnd(-.3,.3),{c:[.55,.54,.52],s:.14,gr:.8,l:rnd(.5,1.1),a:.2,k:3}); }
const bump=(u,a,b,c,d)=>u<a||u>d?0:u<b?ease(a,b,u):u>c?1-ease(c,d,u):1;
// Where the gun sits this frame: springs for recoil, a little lag behind your eyes, breath, steps and the reload.
function gunPose(g,v,dt){ const o=VM[kitId],a=P.ads,sw=1-a*.85,mg=kitId==='gunner'; dt=Math.min(dt,.034); for(let i=0,h=dt/2;i<2;i++){ const S=330,D=23; o.vx+=(-o.rx*S-o.vx*D)*h; o.rx+=o.vx*h; o.vy+=(-o.ry*S-o.vy*D)*h; o.ry+=o.vy*h; o.vz+=(-o.rz*S*.7-o.vz*D*.75)*h; o.rz+=o.vz*h; o.vp+=(-o.pz*420-o.vp*29)*h; o.pz+=o.vp*h; }
  P.rn=lerp(P.rn||0,P.run&&!LN.steady()?1:0,1-Math.exp(-dt*9)); const tx=clamp((P.mx||0)*.0011,-.06,.06),ty=clamp((P.my||0)*.0011,-.06,.06); P.mx=P.my=0; o.lx=(o.lx||0)+((tx-(P.sx||0))*150-(o.lx||0)*17)*dt; o.ly=(o.ly||0)+((ty-(P.sy||0))*150-(o.ly||0)*17)*dt; P.sx=(P.sx||0)+o.lx*dt; P.sy=(P.sy||0)+o.ly*dt;
  const u=P.rel>0?clamp(1-P.rel/K.p.rel,0,1):1,b1=Math.sin(time*1.55)*.0028*(1-a*.8),b2=Math.sin(time*.83+1)*.0022*(1-a*.8),s1=Math.sin(P.bob),c1=Math.abs(Math.cos(P.bob)),top=mg?-.104:-.098,R=u<1?bump(u,0,.16,.84,1):0,jolt=u<1?bump(u,mg?.6:.6,mg?.62:.625,mg?.63:.635,.72)+bump(u,.78,.795,.8,.87)*.7:0;
  g.position.set(lerp(.13,0,a)+s1*.036*v*sw-P.sx*sw+b2-R*(mg?.035:.05),lerp(-.155,top,a)+c1*.029*v*sw+P.sy*sw-P.rn*.05+b1+(P.land||0)*-.25*sw+R*(mg?.0:.035)+jolt*.014,lerp(-.36,-.24,a)+o.pz+P.rn*.05-R*.07);
  g.rotation.set(o.rx*.55-P.rn*.25+R*(mg?.1:.2)-b1*1.5+P.sy*.5,Math.PI+P.sx*1.3+o.ry*.28+P.rn*.7-R*.12,o.rz*.35+R*(mg?.16:.38)+s1*.02*v*sw+P.sx*.9-jolt*.03);
  // the left hand: forward grip, down to the old magazine, away for a new one, up, a slap, the bolt catch, and back
  if(o.left){ const L=o.left; if(u>=1){ L.position.set(0,0,0); L.rotation.set(0,0,0); if(o.bag){ o.bag.position.set(0,0,0); o.bag.rotation.z=0; } } else if(mg){ const t1=bump(u,.05,.18,.6,.7),t2=bump(u,.22,.38,.44,.6),t3=bump(u,.66,.76,.82,.95); L.position.set(.055*t1+.02*t2,-.05*t1-.36*t2+.03*t3,-.2*t1-.04*t2-.12*t3); L.rotation.set(-.12*t2,0,0); o.bag.position.set(.03*t2,-.36*t2,-.04*t2); o.bag.rotation.z=.25*t2; } else { const t1=bump(u,.05,.17,.24,.36),t2=bump(u,.24,.38,.42,.58),t3=bump(u,.42,.56,.66,.74),t4=bump(u,.68,.77,.82,.95); L.position.set(.03*t2+.022*t4,-.085*(t1+t3)-.36*t2-.005*t4,-.075*(t1+t3)-.2*t2-.11*t4); L.rotation.set(-.12*t2,0,-.15*(t1+t3)); }
    if(o.mag){ if(u>=1||u<.19){ o.mag.visible=true; o.mag.position.set(0,0,0); o.mag.rotation.x=0; o.out=false; } else { if(!o.out){ o.out=true; g.updateWorldMatrix(true,false); dropMag(o.mag); } const k=1-ease(.42,.6,u); o.mag.visible=u>.38; o.mag.position.set(.03*k,-.3*k-.012*(1-ease(.6,.63,u)),-.13*k); o.mag.rotation.x=.25*k; } } }
  o.ft=(o.ft||0)-dt; o.flash.visible=o.ft>-.008&&o.lit!==stats.shots; if(o.ft<=0) o.lit=stats.shots; LN.pose(g,o,dt); }
function reloadSound(){ const t=K.p.rel; if(kitId==='gunner'){ Snd.noise(t*.1,.05,2600,1200,.28,'bandpass',3); Snd.noise(t*.2,.07,1500,500,.3,'bandpass',2); for(let i=0;i<9;i++) Snd.noise(t*(.42+i*.02),.025,rnd(3000,5200),2400,.1,'bandpass',4); Snd.noise(t*.62,.06,1900,700,.4,'bandpass',2); Snd.noise(t*.78,.04,3400,1500,.3,'bandpass',3); Snd.noise(t*.84,.05,2600,1100,.38,'bandpass',3); }
  else { Snd.noise(t*.17,.03,3800,2200,.22,'bandpass',4); Snd.noise(t*.2,.14,1500,700,.12,'bandpass',1.5); Snd.noise(t*.55,.06,1800,900,.14,'bandpass',2); Snd.noise(t*.615,.045,2200,700,.45,'bandpass',2); Snd.tone(t*.615,.05,190,90,.2,'triangle'); Snd.noise(t*.79,.025,4200,2400,.3,'bandpass',4); Snd.noise(t*.81,.05,2500,900,.42,'bandpass',2); } }

/* ---------- brass and the dropped magazine ---------- */
const CN=44,brass=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0042,.0048,.044,9),new THREE.MeshStandardMaterial({color:0xa87f3a,metalness:1,roughness:.34,envMapIntensity:1}),CN); brass.frustumCulled=false; brass.castShadow=false; scene.add(brass); const cases=Array.from({length:CN},()=>({l:0})); let cI=0;
function throwCase(p,vx,vy,vz){ const c=cases[cI]; cI=(cI+1)%CN; Object.assign(c,{x:p.x,y:p.y,z:p.z,vx,vy,vz,l:7,a:rnd(6.3),b:rnd(6.3),wa:rnd(-28,28),wb:rnd(-22,22),n:0}); }
let magD=null; function dropMag(m){ if(!magD){ magD=new THREE.Mesh(m.geometry.clone().translate(0,.09,.06),m.material); scene.add(magD); } m.getWorldPosition(magD.position); const e=V(0,-.09,.06).applyMatrix4(vm[kitId].matrixWorld); magD.position.copy(e); m.getWorldQuaternion(magD.quaternion); magD.visible=true; magD.userData={vy:-.4,vx:P.vx,vz:P.vz,w:rnd(2,5),l:25}; }
function stepBrass(dt){ let n=0; for(const c of cases){ if(c.l<=0) continue; c.l-=dt; if(c.n<4){ c.vy-=9.8*dt; c.x+=c.vx*dt; c.y+=c.vy*dt; c.z+=c.vz*dt; c.a+=c.wa*dt; c.b+=c.wb*dt; const g=H(c.x,c.z)+.008; if(c.y<g){ c.y=g; if(c.n===0&&Math.random()<.5) Snd.brass(); c.n++; c.vy*=-.32; c.vx*=.45; c.vz*=.45; c.wa*=.4; c.wb*=.4; if(c.n>3||Math.abs(c.vy)<.3){ c.n=4; c.a=Math.PI/2; } } } tmpE.set(c.a,c.b,0); q4.setFromEuler(tmpE); m4.compose(tv.set(c.x,c.y,c.z),q4,ts.set(1,1,1)); brass.setMatrixAt(n++,m4); } brass.count=n; brass.visible=n>0; if(n) brass.instanceMatrix.needsUpdate=true;
  if(magD&&magD.visible){ const u=magD.userData,p=magD.position,g=H(p.x,p.z)+.03; if((u.l-=dt)<0) magD.visible=false; if(p.y>g){ u.vy-=9.8*dt; p.y+=u.vy*dt; p.x+=u.vx*dt; p.z+=u.vz*dt; magD.rotateX(u.w*dt); if(p.y<=g){ p.y=g; magD.rotation.set(0,rnd(6),Math.PI/2); Snd.noise(0,.05,900,300,.12,'bandpass',2); } } } }
const tmpE=new THREE.Euler();

/* ---------- where bullets land ---------- */
const pockTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'); for(let i=0;i<60;i++){ const a=rnd(6.28),l=Math.random()**1.5*22,r=rnd(3,10)*(1-l/40),b=g.createRadialGradient(32+Math.cos(a)*l,32+Math.sin(a)*l,0,32+Math.cos(a)*l,32+Math.sin(a)*l,r); b.addColorStop(0,'rgba(255,255,255,.35)'); b.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=b; g.fillRect(0,0,64,64); } return new THREE.CanvasTexture(c); })();
const PK=170,pocks=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-1.5708),new THREE.MeshStandardMaterial({map:pockTex,color:0x1c150e,transparent:true,depthWrite:false,roughness:1,envMapIntensity:.2,polygonOffset:true,polygonOffsetFactor:-4}),PK); pocks.frustumCulled=false; pocks.count=0; scene.add(pocks); let pkI=0,pkN=0;
function pock(x,z,s){ const e=.3,n=tv.set(H(x-e,z)-H(x+e,z),2*e,H(x,z-e)-H(x,z+e)).normalize(); q4.setFromUnitVectors(UPV,n); m4.compose(tmpV.set(x,H(x,z)+.025,z),q4,ts.set(s,1,s*rnd(.7,1))); pocks.setMatrixAt(pkI,m4); pkI=(pkI+1)%PK; pkN=Math.min(PK,pkN+1); pocks.count=pkN; pocks.instanceMatrix.needsUpdate=true; }
const UPV=V(0,1,0),tmpV=V(0,0,0);
const sparks=(x,y,z,d,n,v=7)=>{ for(let i=0;i<n;i++) puff(x,y,z,-d.x*rnd(1,v)+rnd(-3,3),rnd(.5,4.5),-d.z*rnd(1,v)+rnd(-3,3),{c:[9,5,1.6],s:rnd(.02,.045),l:rnd(.1,.34),a:1,g:11,k:.8,gr:-.03}); };
// kind: earth, rock, metal, wood, flesh
function strike(kind,x,y,z,d){ const q=gfx==='low'?.5:1,far=Math.hypot(x-P.x,z-P.z); Snd.strike(kind,x,z);
  if(kind==='earth'){ const k=rnd(.75,1.25),D=DUST().map(c=>c*.8); for(let i=0;i<5*q;i++) puff(x+rnd(-.04,.04),y+.03,z+rnd(-.04,.04),-d.x*rnd(.2,1.4)+rnd(-.7,.7),rnd(2.2,5.6)*k,-d.z*rnd(.2,1.4)+rnd(-.7,.7),{c:D,s:rnd(.05,.13),gr:.35,l:rnd(.35,.7),a:.9,g:11,k:.5}); puff(x,y+.1,z,-d.x*.5,1.9*k,-d.z*.5,{c:D,s:.2,gr:1.5,l:.55,a:.6,k:2.6}); puff(x,y+.12,z,rnd(-.3,.3),.35,rnd(-.3,.3),{c:DUST(),s:.3,gr:.9,l:rnd(1,1.9),a:.3,k:1.5}); if(far<45) pock(x,z,rnd(.1,.19)); }
  else if(kind==='rock'){ for(let i=0;i<4*q;i++) puff(x,y,z,-d.x*rnd(.5,4)+rnd(-1.3,1.3),rnd(.5,3.4),-d.z*rnd(.5,4)+rnd(-1.3,1.3),{c:[.3,.28,.25],s:rnd(.03,.07),gr:.05,l:rnd(.3,.7),a:1,g:10,k:.4}); puff(x,y,z,-d.x*1.6,.7,-d.z*1.6,{c:[.55,.52,.47],s:.14,gr:1.3,l:rnd(.5,.9),a:.55,k:3}); if(Math.random()<.6) sparks(x,y,z,d,2); }
  else if(kind==='metal'){ sparks(x,y,z,d,gfx==='low'?2:5,5); puff(x,y,z,-d.x,.3,-d.z,{c:[.5,.5,.5],s:.08,gr:.7,l:.3,a:.35}); }
  else if(kind==='wood'){ for(let i=0;i<6*q;i++) puff(x,y,z,-d.x*rnd(.5,4)+rnd(-1.6,1.6),rnd(.3,3),-d.z*rnd(.5,4)+rnd(-1.6,1.6),{c:[.42,.29,.15],s:rnd(.025,.06),l:rnd(.3,.6),a:1,g:10,k:.5}); puff(x,y,z,-d.x,.3,-d.z,{c:[.5,.4,.28],s:.1,gr:.9,l:.4,a:.45}); }
  else { puff(x,y,z,d.x*1.5,.4,d.z*1.5,{c:[.42,.38,.33],s:.12,gr:.9,l:.32,a:.4,k:3}); if(opts.blood) for(let i=0;i<3*q;i++) puff(x,y,z,d.x*rnd(.5,3)+rnd(-.5,.5),rnd(-.1,.9),d.z*rnd(.5,3)+rnd(-.5,.5),{c:[.2,.012,.01],s:rnd(.05,.13),gr:.5,l:rnd(.18,.34),a:.75,g:6}); } }
// What a round meets on a soldier, by what he wears and carries and which way he faces.
function wears(s,y,d){ const k=s.d.s; if(!k) return s.d.gun?'metal':'flesh'; if(k.shield&&y>.55&&y<1.45&&s.d.h<2&&Math.sin(s.yaw)*d.x+Math.cos(s.yaw)*d.z<-.35&&s.st!=='flee') return 'wood'; if(y>1.55&&k.helm&&k.helm!=='hood'||s.d.def>=.35&&y>.9) return Math.random()<.75?'metal':'flesh'; return 'flesh'; }

/* ---------- blasts ---------- */
const FL=7,flashes=Array.from({length:FL},()=>{ const m=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex.clone(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false})); m.visible=false; m.renderOrder=6; scene.add(m); m.material.map.repeat.set(.5,.5); m.material.map.needsUpdate=true; return m; }); let flI=0;
function flashAt(x,y,z,s,l=.07,k=5){ const f=flashes[flI]; flI=(flI+1)%FL; f.position.set(x,y,z); f.scale.setScalar(s); f.material.rotation=rnd(6.3); f.material.color.setRGB(k,k*.86,k*.66); f.material.map.offset.set(pick([0,.5]),pick([0,.5])); f.userData={l,L:l,s,k}; f.visible=true; if(s<3) LIGHT.flash(x,y,z,k*s*1.1,9+s*3,l*1.3); }
function blastLook(x,y,z,r,q,D){ const g=H(x,z),hi=gfx==='high'?1:gfx==='medium'?.65:.35,big=r>6; flashAt(x,y+.5,z,r*(big?2.1:1.7),.075,7);
  for(let i=0;i<(big?10:6);i++) puff(x+rnd(-.8,.8)*q,y+rnd(.1,1)*q,z+rnd(-.8,.8)*q,rnd(-7,7)*q,rnd(1,9)*q,rnd(-7,7)*q,{c:[8,3,.6],s:rnd(1.2,2.4)*q,gr:6*q,l:rnd(.16,big?.55:.34),a:.95,cool:big?7:11,k:4});
  // earth thrown up in fingers
  const F=Math.round(11*hi)+3; for(let i=0;i<F;i++){ const a=i/F*6.283+rnd(-.2,.2),el=rnd(.5,1.4),v=rnd(17,33)*q**.6,cx=Math.cos(a)*Math.cos(el),cz=Math.sin(a)*Math.cos(el),cy=Math.sin(el),dk=rnd(.35,.7),c=DUST().map(c=>c*dk); for(let j=0;j<6;j++){ const u=(j+1.5)/7*v; puff(x+cx*.5,g+.3,z+cz*.5,cx*u,cy*u,cz*u,{c,s:(1.25-j*.13)*q*rnd(.8,1.15),gr:(2.2-j*.2)*q,l:rnd(1.5,2)-j*.13,a:.95-j*.05,g:13,k:1.1}); } }
  // dust driven along the ground by the pressure wave
  const N=Math.round(26*hi); for(let i=0;i<N;i++){ const a=i/N*6.283+rnd(-.1,.1),v=rnd(20,27)*q,X=x+Math.cos(a)*1.2,Z=z+Math.sin(a)*1.2; puff(X,H(X,Z)+.25,Z,Math.cos(a)*v,rnd(.1,.9),Math.sin(a)*v,{c:DUST(),s:1.3*q,gr:3*q,l:rnd(1.1,2.8),a:.5,k:3.2}); }
  // smoke that hangs about
  for(let i=0;i<Math.round(12*hi)+3;i++){ const a=rnd(6.28),low=i%5<2,v=(low?rnd(4,11):rnd(1,6))*q; puff(x+rnd(-1.4,1.4)*q,g+rnd(.4,2)*q,z+rnd(-1.4,1.4)*q,Math.cos(a)*v,(low?rnd(.1,1.2):.4+9.5*Math.random()**2)*q,Math.sin(a)*v,{c:pick([[.06,.055,.05],[.11,.1,.088],DUST().map(c=>c*.8)]),s:rnd(1.5,3.6)*q,gr:rnd(1.2,2.4)*q,l:rnd(2.2,6.5),a:rnd(.4,.66),k:1.6}); }
  sparks(x,g+.6,z,{x:0,z:0},Math.round(16*hi));
  // and then it rains back down
  if(D<110) for(let k=0;k<3;k++) timers.push({t:rnd(.75,1)+k*.32,f:()=>{ for(let i=0;i<7*hi+1;i++){ const a=rnd(6.28),e=Math.sqrt(Math.random())*r*2.1,X=x+Math.cos(a)*e,Z=z+Math.sin(a)*e,G=H(X,Z); puff(X,G+rnd(2,5),Z,rnd(-.6,.6),-7,rnd(-.6,.6),{c:DUST().map(c=>c*.5),s:rnd(.05,.15),l:.42,a:1,g:9,k:.1}); puff(X,G+.06,Z,0,.5,0,{c:DUST(),s:.13,gr:.9,l:rnd(.4,.8),a:.34}); } if(!k) Snd.patter(x,z,Math.min(1,q*.8)); }});
  // the wave reaches you late
  const p=clamp(1.5*q*(1-D/95),0,1.5); if(p>.02) timers.push({t:D/340,f:()=>{ shake=Math.min(1.3,shake+p*.75); const s=Math.sin(Math.atan2(x-P.x,z-P.z)-P.yaw); camKick(p*1.5,s*p*.9,s*p*1.8); if(K.eye&&D<26) for(let i=0;i<10*hi;i++){ const X=P.x+rnd(-4,4),Z=P.z+rnd(-4,4),l=D||1; puff(X,H(X,Z)+.15,Z,(P.x-x)/l*rnd(2,6),rnd(.2,.8),(P.z-z)/l*rnd(2,6),{c:DUST(),s:.5,gr:1.4,l:rnd(.7,1.4),a:.25,k:2.5}); } }}); }
function stepFeel(dt){ stepBrass(dt); LN.flight(dt); OWN.tick(dt); for(const f of flashes) if(f.visible){ const u=f.userData; if((u.l-=dt)<=0) f.visible=false; else { const k=u.l/u.L; f.scale.setScalar(u.s*(1.25-.25*k)); f.material.color.setRGB(u.k*k,u.k*.84*k,u.k*.6*k*k); } }
  for(const k of['x','y','z']){ const c=CK[k]; c.v+=(-c.p*190-c.v*15)*Math.min(dt,.034); c.p+=c.v*Math.min(dt,.034); } }

/* ---------- your head ---------- */
// Springs for sharp knocks, and a smooth tremor in place of random jitter.
const CK={x:{p:0,v:0},y:{p:0,v:0},z:{p:0,v:0}};
function camKick(x,y,z){ CK.x.v+=x; CK.y.v+=y; CK.z.v+=z; }
const tremor=i=>.55*Math.sin(time*43+i*2.1)+.35*Math.sin(time*71+i*4.7)+.25*Math.sin(time*109+i*1.3);
function headKnock(){ camera.rotateX(CK.x.p); camera.rotateY(CK.y.p); camera.rotateZ(CK.z.p); }
function clearFeel(){ LN.clear(); for(const c of cases) c.l=0; pkN=pkI=0; pocks.count=0; if(magD) magD.visible=false; for(const f of flashes) f.visible=false; for(const k in CK) CK[k].p=CK[k].v=0; }
