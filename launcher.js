// The heavy weapons a man on foot carries: the 40 mm launcher under the carbine, and the recoilless rifle the machine gunner shoulders.
// One clock per weapon runs the whole action. The player's step advances it, so pausing and slow motion hold it too.
const LN=(()=>{
  const AX=-.05, OPEN=.118, K=0x1a1c1e, K2=0x2b2e31, PO=0x1c1d1a, ALU=0x8f9488, GOLD=0xb98d33, OD=0x48503a;
  // Seconds from the key to each step of the marine's action.
  const T1={fire:.11,free:.4,open:.5,slid:.72,case:.7,pouch:1.0,show:1.14,in:1.42,seat:1.5,shut:1.68,end:1.95};
  const G1={up:.3,fire:.4,down:.85,swap:1.05,free:1.25,end:2.4};
  const S={p:null}; let gus=null,M=null,G40=null,CASE=null; const loose=[];
  const fresh=()=>{ Object.assign(S,{p:P,t:-1,loaded:true,shot:false,thrown:true,held:false,hush:0,lev:0,w:0,force:false,want:0,sl:0,snd:0,jump:false,shown:null,off:[0,0,0,0,0,0,0,0]}); loose.length=0; };
  const sync=()=>{ if(S.p!==P) fresh(); };
  const tr=(k,t)=>{ let i=0; while(i<k.length-1&&t>=k[i+1][0]) i++; const a=k[i],b=k[Math.min(i+1,k.length-1)],u=b===a?1:clamp((t-a[0])/(b[0]-a[0]),0,1),e=u*u*(3-2*u); return [1,2,3,4,5,6].map(j=>lerp(a[j],b[j],e)); };

  /* ---------- shapes ---------- */
  // All are drawn in the gun's own space: z forward, y up, x to the left.
  const turned=(b,pts,col,m,y=AX)=>b.add(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),36),col,0,y,0,{rx:Math.PI/2,m});
  const cut=(b,pts,w,col,x=0,e=.003,m=3)=>{ const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1]))),g=new THREE.ExtrudeGeometry(s,{depth:w-2*e,bevelEnabled:true,bevelThickness:e,bevelSize:e*.8,bevelOffset:-e*.8,bevelSegments:3,curveSegments:8}); g.translate(0,0,-(w-2*e)/2); g.rotateY(-Math.PI/2); b.add(g,col,x,0,0,{m}); };
  // The round, nose towards +z, its rim at z=0.
  function round(b,y,spent){ turned(b,[[.0001,0],[.0216,0],[.0216,.003],[.0198,.004],[.0198,.044],[.0186,.046],[spent?.0172:.0001,.046],...(spent?[[.0172,.004],[.0001,.004]]:[])],ALU,2,y); b.cyl(.006,.006,.0012,GOLD,0,y,-.0003,{rx:1.5708,m:2,raw:20});
    if(!spent){ turned(b,[[.0178,.045],[.0198,.0475],[.0198,.064]],OD,0,y); turned(b,[[.0199,.06],[.0199,.066]],GOLD,2,y); turned(b,[[.0196,.064],[.0192,.075],[.0165,.085],[.011,.0925],[.005,.0955],[.0001,.096]],GOLD,2,y); } }
  function fixed(){ const b=new Build(2); cut(b,[[.1,-.022],[.325,-.022],[.325,-.012],[.1,-.012]],.02,K,0,.002); // the rail it slides along
    cut(b,[[.1,-.02],[.186,-.02],[.186,-.071],[.18,-.076],[.125,-.074],[.104,-.062],[.098,-.04]],.05,K,0,.007); cut(b,[[.11,-.034],[.172,-.034],[.172,-.06],[.118,-.06]],.0525,K2,0,.002);
    b.cyl(.0205,.0205,.003,0x3a3d3f,0,AX,.187,{rx:1.5708,m:2,raw:32}); b.cyl(.003,.003,.004,0x6b6f70,0,AX,.1885,{rx:1.5708,m:2,raw:14}); // breech face and firing pin
    cut(b,[[.104,-.066],[.112,-.066],[.118,-.1],[.166,-.1],[.17,-.07],[.178,-.07],[.173,-.108],[.112,-.108]],.013,K,0,.0018); cut(b,[[.132,-.072],[.14,-.072],[.136,-.084],[.142,-.095],[.137,-.096],[.13,-.085]],.007,K2,0,.0012); // guard and trigger
    cut(b,[[.3,-.008],[.322,-.008],[.322,-.034],[.3,-.034]],.03,K,0,.004); for(const s of[1,-1]) for(const z of[.117,.165]) b.cyl(.0036,.0036,.003,K2,s*.0265,-.028,z,{rz:1.5708,m:2,raw:12});
    return b.done(); }
  function barrel(){ const b=new Build(2); turned(b,[[.0202,.196],[.0235,.193],[.0235,.235],[.0228,.24],[.0228,.438],[.0242,.44],[.0242,.452],[.0232,.455],[.0203,.455],[.0203,.2],[.0202,.196]],K2,2);
    const r=[[.0228,.236],[.0268,.238]]; for(let i=0;i<11;i++){ const z=.242+i*.0112; r.push([.0278,z],[.0278,z+.0062],[.0256,z+.0072],[.0256,z+.0102]); } r.push([.0268,.368],[.0228,.37]); turned(b,r,PO,3);
    cut(b,[[.2,-.026],[.43,-.026],[.43,-.032],[.2,-.032]],.012,K,0,.0015); b.box(.007,.012,.02,K,.0265,-.045,.212,{m:3}); return b.done(); }
  function gustaf(){ const b=new Build(2),Y=.07,t=(p,c,m)=>turned(b,p,c,m,Y); t([[.043,-.34],[.047,-.34],[.047,.52],[.0535,.535],[.0535,.565],[.043,.565],[.043,.1]],OD,3); t([[.047,-.36],[.056,-.35],[.056,-.3],[.049,-.29]],K,3); t([[.049,-.36],[.05,-.42],[.083,-.6],[.0845,-.6],[.0845,-.615],[.08,-.615],[.046,-.43]],0x3c4331,3);
    for(const z of[.02,.2]) t([[.047,z-.016],[.051,z-.014],[.051,z+.014],[.047,z+.016]],K,3); t([[.0475,.34],[.0482,.342],[.0482,.362],[.0475,.364]],0xa88d2c,3);
    cut(b,[[-.135,.025],[-.09,.025],[-.1,-.045],[-.113,-.08],[-.15,-.078],[-.146,-.045]],.03,K,0,.007); cut(b,[[.11,.025],[.155,.025],[.15,-.04],[.146,-.088],[.114,-.088],[.114,-.04]],.032,K,0,.009); cut(b,[[-.092,.01],[-.03,.01],[-.03,-.03],[-.088,-.03],[-.088,-.024],[-.037,-.024],[-.037,.004],[-.092,.004]],.012,K,0,.0015); cut(b,[[-.3,.03],[-.2,.03],[-.19,.018],[-.2,.0],[-.3,-.004],[-.31,.018]],.06,0x23241f,0,.008);
    b.box(.012,.03,.05,K,.052,Y+.018,.06,{m:3}); cut(b,[[.0,Y+.02],[.11,Y+.022],[.11,Y+.05],[.02,Y+.055],[.0,Y+.05]],.032,K,.07,.005); b.cyl(.014,.014,.006,0x10161c,.07,Y+.036,.112,{rx:1.5708,m:2,raw:20}); b.cyl(.016,.013,.03,K,.07,Y+.036,-.014,{rx:1.5708,m:3,raw:20}); return b.done(); }
  // The modelled sleeves end in a torn edge just behind the elbow. Draw the left one out and trim the right, so that the edge never swings into view.
  function sleeves(g,sd){ const p=g.attributes.position,W=[[-.06,-.055,-.17],[.035,-.06,.1]],far=[],ax=V(0,0,0),q=V(0,0,0); const at=i=>{ const w=W[sd[i]]; return q.set(p.getX(i)-w[0],p.getY(i)-w[1],p.getZ(i)-w[2]); }; for(let i=0;i<sd.length;i++) if(sd[i]===1&&at(i).length()>.16) ax.add(q); ax.normalize();
    for(let i=0;i<sd.length;i++){ if(!W[sd[i]]) continue; const l=at(i).length(); far[i]=sd[i]===0&&l>.17&&q.y>.035; if(sd[i]===1){ const a=q.dot(ax),k=1.1*Math.max(0,a-.1); p.setXYZ(i,p.getX(i)+ax.x*k,p.getY(i)+ax.y*k,p.getZ(i)+ax.z*k); } } return far; }
  function build(side){ const g=vm.marine,mt=g.material; { const far=sleeves(g.geometry,side),ix=g.geometry.index.array,keep=[]; for(let i=0;i<ix.length;i+=3) if(!(far[ix[i]]||far[ix[i+1]]||far[ix[i+2]])) keep.push(ix[i],ix[i+1],ix[i+2]); g.geometry.setIndex(keep); } M={fix:new THREE.Mesh(fixed(),mt),bar:new THREE.Mesh(barrel(),mt),nade:new THREE.Mesh((()=>{ const b=new Build(2); round(b,0); return b.done(); })(),mt)}; g.add(M.fix,M.bar,M.nade); M.nade.visible=false; M.hand=VM.marine.left;
    const A=viewArms(false),sd=A.userData.side,ix=[]; sleeves(A,sd); for(let i=0;i<sd.length;i++) ix.push(i); const arms=new THREE.BufferGeometry(); for(const a in A.attributes) arms.setAttribute(a,A.attributes[a]); arms.setIndex(ix); gus=new THREE.Group(); gus.add(new THREE.Mesh(arms,mt),new THREE.Mesh(gustaf(),mt)); gus.rotation.y=Math.PI; gus.visible=false; gus.traverse(o=>o.frustumCulled=false); camera.add(gus);
    const inst=(spent,n)=>{ const b=new Build(2); round(b,0,spent); const m=new THREE.InstancedMesh(b.done().translate(0,0,-.045),new THREE.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.42,envMapIntensity:1.1}),n); m.frustumCulled=false; m.count=0; scene.add(m); return m; }; G40=inst(false,16); CASE=inst(true,8); CASE.material.side=2; }

  /* ---------- the clock ---------- */
  const click=(t,f,v=.3,d=.05)=>Snd.noise(t,d,f,f*.45,v,'bandpass',3);
  const marine=()=>kitId==='marine';
  function press(){ if(!K_()) return false; if(MELEE.on) return true; sync(); const E=marine()?T1.end:G1.end; if(S.t>=0){ if(S.held) S.force=true; if(E-S.t<.35) S.want=time; return true; } if(!S.loaded&&marine()&&P.q>0){ S.want=time; return true; } if(P.q<=0) return true; begin(0); return true; }
  const K_=()=>kitId==='marine'||kitId==='gunner';
  function begin(t){ S.t=t; S.shot=t>0; S.thrown=t>0; S.held=false; S.force=false; S.hush=0; S.snd=t; if(t===0&&P.rel<=0) S.w=1; }
  const back=t=>t<T1.case?T1.free:t<T1.in?T1.slid:T1.seat; // where an interrupted reload picks up again
  const at=(a,t0)=>t0<a&&S.t>=a;
  // Returns true while the other weapon must wait.
  function step(dt){ if(!K_()) return false; sync(); S.lev+=((S.held?1:0)-S.lev)*(1-Math.exp(-dt*(S.held?19:9)));
    if(S.t<0){ P.qcd=0; if(S.want&&time-S.want<.4&&P.q>0&&S.loaded&&!CARRY.on){ S.want=0; begin(0); } else if(marine()&&!S.loaded&&P.q>0&&P.rel<=0&&!keys.fire&&!MELEE.on&&!CARRY.on){ begin(T1.free); S.thrown=true; } else return false; }
    if(kitId==='gunner') return stepG(dt);
    const t0=S.t; if(t0>=T1.free){ const busy=(P.rel>0||keys.fire&&P.mag>0||keys.fire&&P.res>0&&P.mag<=0)&&!S.force||MELEE.on||CARRY.on; if(busy){ S.hush=.3; if(!S.held){ S.held=true; S.jump=true; S.t=back(t0); S.snd=S.t; } } else if(S.held&&(S.hush-=dt)<=0) S.held=false; if(S.held){ P.qcd=T1.end-S.t; return S.lev<.6&&P.rel<=0; } }
    S.t+=dt; P.qcd=Math.max(.01,T1.end-S.t);
    if(!S.shot&&S.t>=T1.fire){ S.shot=true; launch(); }
    if(at(T1.open,t0)) click(0,2600,.26); if(at(T1.slid,t0)){ click(0,1500,.3,.06); } if(at(T1.case,t0)&&!S.thrown){ S.thrown=true; drop(); }
    if(P.q<=0&&S.t>=T1.slid+.05&&S.t<T1.seat) S.t=T1.seat; // nothing left to load: shut it empty
    if(at(T1.in,t0)&&P.q>0){ click(0,900,.24,.08); S.loaded=true; } if(at(T1.shut,t0)){ click(0,2100,.42); Snd.tone(0,.05,210,95,.16,'triangle'); const o=VM.marine; o.vp-=.5; o.vx-=1.1; o.vz+=1.2; }
    if(S.t>=T1.end){ S.t=-1; P.qcd=0; S.force=false; if(S.want&&time-S.want<.5&&S.loaded&&P.q>0){ S.want=0; begin(0); } }
    return S.t>=0&&S.t<T1.free||S.force; }

  /* ---------- firing ---------- */
  // The low arc that drops a shell of speed v on p. Straight along the sight when p is only sky.
  function arc(o,A,v,g){ if(A.t>=300) return A.d.clone(); const d=A.p.clone().sub(o),x=Math.max(.5,Math.hypot(d.x,d.z)),q=v**4-g*(g*x*x+2*d.y*v*v),a=q<0?Math.PI/4:Math.atan2(v*v-Math.sqrt(q),g*x),c=Math.cos(a)/x; return V(d.x*c,Math.sin(a),d.z*c).normalize(); }
  function launch(){ P.q--; S.loaded=false; const A=aim(),g=vm.marine,o=VM.marine; g.updateWorldMatrix(true,false); const mz=V(0,AX,.46).applyMatrix4(g.matrixWorld),d=arc(mz,A,70,9.8); P.hot=time; shell(mz,d,70,9.8,4.3,{g40:1,l:12,o0:mz.clone(),spin:rnd(6)});
    Snd.noise(0,.16,700,120,.8); Snd.tone(0,.12,110,45,.6); Snd.tone(.01,.2,72,34,.5); const k=1-P.ads*.55; o.vp+=5.6*k; o.vx+=6.4*k; o.vz+=rnd(-1.6,-.8); o.vy+=rnd(-.8,.8); camKick(1.15,rnd(-.2,.2),rnd(.3,.55)); P.pitch+=.014; P.rec+=.02; shake=Math.min(.8,shake+.24); muzzle.intensity=2.2;
    flashAt(mz.x+d.x*.1,mz.y+d.y*.1,mz.z+d.z*.1,.34,.045,3); const rx=-Math.cos(P.yaw),rz=Math.sin(P.yaw); for(let i=0;i<16;i++){ const a=i/16*6.283,ring=i%2?.9:.25,v=rnd(1.5,7)*(i%2?.55:1); puff(mz.x+d.x*.12,mz.y+d.y*.12,mz.z+d.z*.12,d.x*v+rx*Math.cos(a)*ring,d.y*v+Math.sin(a)*ring+.15,d.z*v+rz*Math.cos(a)*ring,{c:[.56,.55,.52],s:rnd(.05,.12),gr:rnd(.5,1.1),l:rnd(.5,1.3),a:.34,k:3.6}); } }
  function drop(){ const g=vm.marine; g.updateWorldMatrix(true,false); const p=V(0,AX-.012,.24).applyMatrix4(g.matrixWorld),q=new THREE.Quaternion(); g.getWorldQuaternion(q); const s=Math.sin(P.yaw),c=Math.cos(P.yaw); loose.push({k:1,x:p.x,y:p.y,z:p.z,vx:P.vx-c*.25-s*.35,vy:-.5,vz:P.vz+s*.25-c*.35,q,w:rnd(3,7),l:30,n:0}); if(loose.length>20) loose.shift(); }
  // Inside ten metres the fuze has not armed: the round strikes like a thrown brick and falls down. The rocket does the same to one of your own men who stands in its way.
  function dud(s,m){ if(!(s.g40||s.gus&&m&&!m.side)||s.p.distanceTo(s.o0)>10) return false; const v=tv.copy(s.v).normalize(); if(m){ strike(wears(m,1.2,v),s.p.x,s.p.y,s.p.z,v); shove(m,v.x,v.z,5); hurt(m,s.gus?4:1.1,{p:1,dir:Math.atan2(v.x,v.z),bx:v.x,bz:v.z,hy:1.1,f:6}); if(m.side) P.hitT=.14; } else strike('earth',s.p.x,s.p.y,s.p.z,v); if(s.g40) loose.push({k:0,x:s.p.x,y:s.p.y+.1,z:s.p.z,vx:v.x*(m?-1.5:5),vy:rnd(1,2.6),vz:v.z*(m?-1.5:5),q:new THREE.Quaternion().setFromUnitVectors(zA,v),w:rnd(8,18),l:30,n:0}); return true; }
  // A 40 mm burst is small, hard and quick: a white crack, grey smoke, and steel cutting the ground all round.
  function crack(s){ if(!s.g40) return; const{x,y,z}=s.p,hi=gfx==='high'?1:gfx==='medium'?.65:.4,D=Math.hypot(x-P.x,z-P.z); flashAt(x,y+.25,z,3.4,.05,11); for(let i=0;i<14*hi;i++){ const a=rnd(6.283),e=rnd(.05,.9),v=rnd(14,30); puff(x,y+.2,z,Math.cos(a)*Math.cos(e)*v,Math.sin(e)*v,Math.sin(a)*Math.cos(e)*v,{c:[9,6,2.6],s:rnd(.03,.06),l:rnd(.08,.22),a:1,g:9,k:2,gr:-.05}); }
    for(let i=0;i<9*hi;i++){ const a=rnd(6.283); puff(x,y+.3,z,Math.cos(a)*rnd(2,9),rnd(.5,5),Math.sin(a)*rnd(2,9),{c:pick([[.3,.29,.28],[.42,.41,.39],[.16,.155,.15]]),s:rnd(.5,1.1),gr:rnd(1.6,2.6),l:rnd(.7,1.9),a:.55,k:4.2}); }
    timers.push({t:.03,f:()=>{ for(let i=0;i<16*hi;i++){ const a=rnd(6.283),r=rnd(1.5,7.5),X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r,G=H(X,Z); puff(X,G+.05,Z,Math.cos(a)*rnd(.3,1.4),rnd(1.4,3.6),Math.sin(a)*rnd(.3,1.4),{c:DUST().map(c=>c*.85),s:rnd(.06,.13),gr:.7,l:rnd(.3,.65),a:.7,g:8,k:1}); if(D<60&&i%2) pock(X,Z,rnd(.07,.14)); } }}); }

  /* ---------- in flight and on the ground ---------- */
  function flight(dt){ if(!G40) return; let n=0; for(const s of shells){ if(!s.g40||n>15) continue; const sp=s.v.length(),st=Math.min(sp*dt,s.p.distanceTo(s.o0)),m=Math.max(1,Math.ceil(st/.55)),D=s.p.distanceTo(camera.position); s.spin+=dt*46; tv.copy(s.v).normalize(); for(let j=0;j<m;j++){ const b=st*j/m; puff(s.p.x-tv.x*b,s.p.y-tv.y*b,s.p.z-tv.z*b,rnd(-.06,.06),rnd(.02,.12),rnd(-.06,.06),{c:[.66,.65,.62],s:.045,gr:.2,l:rnd(.5,.95),a:.2,k:1}); }
      q4.setFromUnitVectors(zA,tv); q5.setFromAxisAngle(zA,s.spin); q4.multiply(q5); const k=clamp(D*.045,1.25,4.5); m4.compose(s.p,q4,ts.set(k,k,k)); G40.setMatrixAt(n++,m4); }
    let c=0; for(let i=loose.length-1;i>=0;i--){ const e=loose[i]; if((e.l-=dt)<0){ loose.splice(i,1); continue; } if(e.n<4){ e.vy-=9.8*dt; e.x+=e.vx*dt; e.y+=e.vy*dt; e.z+=e.vz*dt; q5.setFromAxisAngle(tv.set(1,.2,0).normalize(),e.w*dt); e.q.multiply(q5); const g=H(e.x,e.z)+.021; if(e.y<g){ e.y=g; e.n++; if(e.n===1) Snd.noise(0,.05,1400,600,.14,'bandpass',4); e.vy*=-.3; e.vx*=.5; e.vz*=.5; e.w*=.4; if(e.n>3||Math.abs(e.vy)<.3){ e.n=4; tv.set(0,0,1).applyQuaternion(e.q); tv.y=0; if(tv.lengthSq()<.01) tv.x=1; e.q.setFromUnitVectors(zA,tv.normalize()); } } }
      const t=e.k?CASE:G40; if(e.k?c<8:n<16){ m4.compose(tmpV.set(e.x,e.y,e.z),e.q,ts.set(1,1,1)); t.setMatrixAt(e.k?c++:n++,m4); } }
    G40.count=n; CASE.count=c; G40.visible=n>0; CASE.visible=c>0; if(n) G40.instanceMatrix.needsUpdate=true; if(c) CASE.instanceMatrix.needsUpdate=true; }
  const q5=new THREE.Quaternion();

  /* ---------- what you see ---------- */
  // Where the left hand is, from its place on the rifle as modelled: x, y, z, then turns about x, y, z.
  const H0=[-.004,-.047,.112,0,0,0], TRIG=[.004,-.05,.0,.05,0,0], GRIP=[-.002,-.05,.13,0,0,0];
  const sh=(h,z)=>[h[0],h[1],h[2]+z,h[3],h[4],h[5]];
  const HAND=[[0,...H0],[.09,...TRIG],[.34,...TRIG],[T1.open-.02,...GRIP],[T1.slid,...sh(GRIP,OPEN)],[T1.slid+.05,...sh(GRIP,OPEN)],[T1.pouch,.05,-.36,-.12,-.35,0,.1],[T1.show,.05,-.3,-.08,-.3,0,.15],[T1.in-.13,.018,-.064,.045,0,0,-.12],[T1.in,.014,-.058,.085,0,0,-.12],[T1.seat,...sh(GRIP,OPEN)],[T1.shut,...GRIP],[T1.end,...H0]];
  function pose(g,o,dt){ if(!M) return; sync(); dt=Math.min(dt,.034);
    if(kitId==='gunner'){ poseG(g,dt); return; } gus.visible=false; const t=S.t,on=t>=0,L=M.hand;
    // the barrel runs forward on its rail, and a spring carries the stop
    let sl=!on||t<T1.open?0:t<T1.seat?OPEN*ease(T1.open,T1.slid,t):OPEN*(1-ease(T1.seat,T1.shut,t)**2);
    // the gun: held still for the shot, then rolled over so that the breech can be reached
    const f=on?bump(t,0,.1,.22,.44):0,r0=on?bump(t,T1.free,T1.slid-.06,T1.shut-.03,T1.end)*(1-S.lev):0,push=on?bump(t,T1.fire,T1.fire+.035,T1.fire+.05,.46):0,j=on?bump(t,T1.in-.05,T1.in,T1.in+.02,T1.in+.1):0,a=P.ads,F=S.off;
    // firing in the middle of a reload sets the clock back to an earlier step. Carry what was on screen across and let it fade, or the gun would snap.
    if(S.jump){ S.jump=false; S.carry=true; } const fade=Math.exp(-dt*13); for(let i=0;i<8;i++) F[i]*=fade; if(S.carry&&S.shown){ F[6]=S.shown[6]-sl; F[7]=S.shown[7]-r0; } sl+=F[6]; const r=r0+F[7]; M.bar.position.z=sl;
    const R=LN.turn; g.position.x+=-f*.012*(1-a)+r*R[0]; g.position.y+=f*.012*(1-a)+r*R[1]+j*.006; g.position.z+=push*.035*(1-a*.6)+r*R[2]-j*.008; g.rotation.x+=r*R[3]+push*.03; g.rotation.y+=r*R[4]; g.rotation.z+=r*R[5];
    // the left hand
    const u=P.rel>0?clamp(1-P.rel/K_rel(),0,1):1,b=u<1?1-bump(u,.03,.14,.84,.98):1; const q=on?tr(HAND,t):H0; const tw=on&&!S.held?1:0; S.w=P.rel<=0&&tw&&t<.02?1:S.w+(tw-S.w)*(1-Math.exp(-dt*17)); const p=L.position,e=L.rotation,w=S.w; p.set(lerp(p.x+H0[0]*b,q[0],w),lerp(p.y+H0[1]*b,q[1],w),lerp(p.z+H0[2]*b,q[2],w)); e.set(lerp(e.x,q[3],w),lerp(e.y,q[4],w),lerp(e.z,q[5],w));
    { const v=[p.x,p.y,p.z,e.x,e.y,e.z]; if(S.carry&&S.shown) for(let i=0;i<6;i++) F[i]=S.shown[i]-v[i]; S.carry=false; for(let i=0;i<6;i++) v[i]+=F[i]; p.set(v[0],v[1],v[2]); e.set(v[3],v[4],v[5]); S.shown=[...v,sl,r]; }
    if(w>.5&&u<1&&u>.36&&u<.62) VM.marine.mag.visible=false;
    // the fresh round rides in the hand, goes up the barrel, and shuts in with it
    const n=M.nade,carry=on&&!S.held&&P.q>0&&t>T1.pouch&&t<T1.in-.13,push2=on&&t>=T1.in-.13&&(S.loaded||P.q>0)&&t<T1.shut+.02; n.visible=carry||push2; if(carry){ const d=HAND[8]; n.position.set(p.x-d[1],AX+p.y-d[2],.202+p.z-d[3]); n.rotation.set((1-ease(T1.show,T1.in-.13,t))*.5,0,0); } else if(push2){ n.position.set(0,AX,t<T1.in?lerp(.202,.196+OPEN,ease(T1.in-.13,T1.in,t)):.196+sl); n.rotation.set(0,0,0); } }
  const K_rel=()=>KITS[kitId].p.rel;

  /* ---------- the recoilless rifle ---------- */
  function stepG(dt){ const t0=S.t; S.t+=dt; P.qcd=Math.max(.01,G1.end-S.t); if(at(.02,t0)){ click(0,900,.16,.08); click(.16,1500,.24); } if(!S.shot&&S.t>=G1.fire){ S.shot=true; rocket(); } if(at(G1.swap+.08,t0)) click(0,1100,.2,.07); if(S.t>=G1.end){ S.t=-1; P.qcd=0; } return S.t>=0&&S.t<G1.free; }
  function rocket(){ P.q--; P.hot=time; const A=aim(),o=VM.gunner; gus.updateWorldMatrix(true,false); const mz=V(0,.07,.58).applyMatrix4(gus.matrixWorld),d=arc(mz,A,150,4); shell(mz,d,150,4,5.6,{smoke:1,glow:1,gus:1,o0:mz.clone()}); Snd.boom(4,.55); S.kick=1; camKick(1.5,.25,.8); P.pitch+=.02; shake=Math.min(1,shake+.5); shock(P.x,P.z,35,.3,'blast'); muzzle.intensity=6;
    flashAt(mz.x+d.x*.5,mz.y+d.y*.5,mz.z+d.z*.5,1.5,.06,6); for(let i=0;i<14;i++) puff(mz.x+d.x*.3,mz.y+d.y*.3,mz.z+d.z*.3,d.x*rnd(2,13)+rnd(-1.6,1.6),d.y*rnd(2,8)+rnd(-.6,1.4),d.z*rnd(2,13)+rnd(-1.6,1.6),{c:i<4?[8,3.6,1]:[.55,.53,.5],s:rnd(.2,.5),gr:1.5,l:i<4?.09:rnd(.6,1.5),a:.42,k:3.4});
    // the blast goes out of the back as hard as the shell goes out of the front, and lifts the ground behind and beside you
    const bx=P.x-Math.sin(P.yaw)*1.2,bz=P.z-Math.cos(P.yaw)*1.2; for(let i=0;i<26;i++){ const v=rnd(6,30),s=rnd(-.3,.3),x=-Math.sin(P.yaw+s),z=-Math.cos(P.yaw+s); puff(bx,P.y+1.5,bz,x*v,rnd(-2,3),z*v,{c:i<5?[7,3,.8]:pick([DUST(),[.5,.48,.45]]),s:rnd(.4,.9),gr:2.6,l:i<5?.1:rnd(.9,2.4),a:.42,k:3}); } for(let i=0;i<20;i++){ const a=rnd(6.283),x=P.x+Math.cos(a)*1.1,z=P.z+Math.sin(a)*1.1; puff(x,H(x,z)+.15,z,Math.cos(a)*rnd(2,7),rnd(.2,1.1),Math.sin(a)*rnd(2,7),{c:DUST(),s:rnd(.3,.6),gr:1.5,l:rnd(.7,1.6),a:.3,k:3}); } OWN.behind(); }
  function poseG(g,dt){ const t=S.t,on=t>=0; S.kick=(S.kick||0)*Math.exp(-dt*7); if(!on){ gus.visible=false; return; } const away=bump(t,0,.2,G1.swap-.12,G1.free),up=ease(.03,G1.up,t)*(1-ease(G1.down,G1.swap,t)); g.position.y-=away*.55; g.position.x+=away*.08; g.rotation.x-=away*.5; if(away>.97) g.visible=false; gus.visible=up>.01; const a=P.ads,br=Math.sin(time*1.55)*.002;
    gus.position.set(lerp(.3,lerp(.155,.118,a),up),lerp(-.62,-.15,up)+br,-.3+S.kick*.1-(1-up)*.1); gus.rotation.set((1-up)*-.75+S.kick*.05,Math.PI+(1-up)*.5,(1-up)*.35+S.kick*.03); }

  const clear=()=>{ S.p=null; loose.length=0; if(gus) gus.visible=false; };
  return {S,T1,turn:[.015,.06,-.09,.24,.7,.45],build,clear,press,step,pose,flight,dud,crack,arc,down:()=>marine()&&S.p===P&&S.t>=T1.free&&!S.held&&S.t<T1.shut,steady:()=>S.p===P&&S.t>=0&&!S.held,firing:()=>S.p===P&&S.t>=0&&S.t<(kitId==='gunner'?G1.free:T1.free),get gus(){ return gus; }}; })();
