// Ragdolls. The dead nearest to you are handed to Rapier (rapier.rs): each body becomes linked limbs that fall, fold and pile up.
// Everyone else keeps the cheap falling animation in game.js, and so does everyone if Rapier cannot load.
//
// Bones are measured from the rest pose, so a bone's matrix takes a rest-pose vertex straight to the world. The matrices live in a
// texture, one row per body, which the crowd shader reads. Rows below LIVE are moving; the rest hold bodies that have come to rest.
const BN={pelvis:0,chest:1,head:2,armL:3,foreL:4,armR:5,foreR:6,thighL:7,shinL:8,thighR:9,shinR:10,weapon:11,shield:12,helm:13,flag:14,arrow:15,trunk:16,neck:17,leg:18,footL:26,footR:27}; // four horse legs follow, two bones each
const RAG=(()=>{
  const NB=28,W=NB*3,LIVE=48,ROWS=1024,RING=864,TALL=3584,data=new Float32Array(W*TALL*4),mkT=(d,h)=>{ const t=new THREE.DataTexture(d,W,h,THREE.RGBAFormat,THREE.FloatType); t.needsUpdate=true; return t; };
  const tex=RAGT.value=mkT(data,TALL);
  // Every row contains three RGBA texels per bone. The shared backing
  // array is also the source for restoring the texture after device loss.
  function upload(row,count=1){
    const offset=row*W*4;
    GPU.texRows(tex,data.subarray(offset,offset+count*W*4),row,count);
  }
  let firstChanged=LIVE, lastChanged=-1;
  let cost=0,share=1; // fewer bodies at once when a step takes too long
  const CAP=()=>Math.max(6,Math.round((gfx==='high'?40:gfx==='medium'?22:9)*share)),FAR=()=>gfx==='high'?75:gfx==='medium'?48:28;
  let hull=0,R=null,world=null,live=[],free=[],baked=new Array(ROWS).fill(null),next=LIVE,fresh=0,rise=null,tankB=null,GX=0,clods=[];
  const owner=new Map(); // collider handle to [ragdoll, body]
  const STAT=1<<15,LOOSE=1<<14,PROP=1<<13,BITS=13,grp=(m,f)=>((m<<16)|f)>>>0;
  const q0=new THREE.Quaternion(),q1=new THREE.Quaternion(),v0=V(0,0,0),v1=V(0,0,0),UP=V(0,1,0),s0=V(1,1,1);
  import('https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs').then(async m=>{ m=m.World?m:m.default; await m.init(); if(document.readyState!=='complete') await new Promise(r=>addEventListener('load',r)); R=m; if(battle&&land) reset(); }).catch(e=>console.info('Ragdolls off: '+e.message));

  /* ---- the ground ---- */
  // Same grid as the ground you see, so bodies lie on it rather than in it.
  let GN2=220,CELL=560/220; const GS=560; // finer where the ground has banks and ditches
  function ground(x,z){ const a=clamp(x/CELL+GN2/2,0,GN2-.001),b=clamp(z/CELL+GN2/2,0,GN2-.001),i=a|0,j=b|0,u=a-i,w=b-j,h=(p,q)=>rise[p*(GN2+1)+q]; return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-w)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*w; }
  function reset(){
    if(!R) return; GN2=T.L?(gfx==='low'?280:448):220; CELL=GS/GN2; if(world) world.free(); world=new R.World({x:0,y:-11,z:0}); world.integrationParameters.numSolverIterations=6;
    firstChanged=LIVE; lastChanged=-1;
    live=[]; baked.fill(null); next=LIVE; free=[...Array(LIVE).keys()].reverse(); owner.clear(); late=[]; tankB=null; for(const c of clods) c.b=null; clodM.count=0;
    rise=new Float32Array((GN2+1)**2); for(let i=0;i<=GN2;i++) for(let j=0;j<=GN2;j++) rise[i*(GN2+1)+j]=H((i-GN2/2)*CELL,(j-GN2/2)*CELL);
    const st=(d,bit=PROP)=>world.createCollider(d.setCollisionGroups(grp(bit,0xffff)).setFriction(1).setRestitution(.02));
    st(R.ColliderDesc.heightfield(GN2,GN2,rise,{x:GS,y:1,z:GS}),STAT);
    for(const o of T.solid||[]){ let d; if(o.k==='rock'){ const P=model(o.m).p,pt=[],n=P.length/3,e=Math.max(1,n/70|0); for(let i=0;i<n;i+=e) pt.push(P[i*3]*o.s,P[i*3+1]*o.s,P[i*3+2]*o.s); d=R.ColliderDesc.convexHull(new Float32Array(pt)); } else if(o.k==='drum') d=R.ColliderDesc.cylinder(o.h/2,o.r); else d=R.ColliderDesc.cuboid(o.x2,o.y2,o.z2); if(!d) continue; q0.setFromEuler(new THREE.Euler(o.rx||0,o.ry||0,0)); st(d.setTranslation(o.x,o.y,o.z).setRotation(q0)); }
    for(const u of new Set(men.map(s=>s.u))) if(UNITS[u].s&&UNITS[u].h<4&&!UNITS[u].gun) spec(u);
    world.step(); }
  // The browser runs code slowly until it has seen it at work, so the first explosion used to stall. Rehearse one while loading, then wipe it.
  let hot=false; function rehearse(){ if(world) stock(); if(hot||!world) return; hot=true; const us=[...new Set(men.map(s=>s.u))].filter(u=>UNITS[u].s&&UNITS[u].h<4&&!UNITS[u].gun),n=gfx==='low'?8:16; if(!us.length) return; camera.getWorldDirection(v1); const x=camera.position.x+v1.x*9,z=camera.position.z+v1.z*9;
    for(let i=0;i<n;i++){ const s=soldier(us[i%us.length],1,x+i%4*.9,z+(i>>2)*.9,rnd(6.28)); s.y=H(s.x,s.z); s.st='dead'; make(s,i%2?{v:[rnd(-5,5),rnd(3,7),rnd(-5,5)]}:{bx:0,bz:1,hy:1.3,f:3}); } throwClods(x,z,5); for(let i=0;i<50;i++){ if(i===25) blast(x+1,H(x,z),z+1,5,1); step(1/60); } draw(); reset();
  }

  /* ---- what each kind of soldier is made of ---- */
  const specs={};
  function spec(u){
    if(specs[u]) return specs[u]; const d=UNITS[u],two=/musket|rifle|mg|bow|pike/.test(d.s.weapon||''),ride=!!d.horse,oy=ride?HORSE.back-.86:0,S=[],add=(b,m,col,par,an,lim,o={})=>S.push({b,m,col,par,an,lim,...o});
    const J={shL:two?[.14,1.37,.04]:[.167,1.37,.005],elL:two?[.073,1.256,.19]:[.3,1.208,-.016],wrL:two?[-.046,1.132,.403]:[.231,1.096,.211],shR:[-.167,1.38,.005],elR:two?[-.301,1.219,-.034]:[-.314,1.213,-.011],wrR:two?[-.143,1.116,.137]:[-.296,1.094,.225],hipL:[.095,.92,0],knL:[.16,.514,.015],anL:[.207,.085,.03],hipR:[-.095,.92,0],knR:[-.16,.514,.015],anR:[-.207,.085,.03]};
    if(ride) for(const s of['L','R']) for(const k of['hip','kn','an']){ const p=J[k+s],sg=s==='L'?1:-1,y0=p[1]; if(k==='an') spin(p,KNEE,.03,1.25); if(k!=='hip') spin(p,HIP,0,-1.05); p[0]+=sg*Math.min(.24,Math.max(0,HIP+.05-y0)*.75+.05)*(k==='hip'?.5:1); }
    const P=p=>[p[0],p[1]+oy,p[2]],cap=(a,b,r)=>({k:'cap',a:P(a),c:P(b),r}),past=(a,b,l)=>{ const e=V(...b).sub(V(...a)).normalize(); return [b[0]+e.x*l,b[1]+e.y*l,b[2]+e.z*l]; },rs=ride?1:0;
    add(0,13,[{k:'box',c:P([0,.96,.01]),h:[.1,.05,.06]}]);
    add(1,22,[{k:'box',c:P([0,1.26,.02]),h:[.11,.14,.06]}],0,P([0,1.05,0]),[[-.45,.9],[-.45,.45],[-.35,.35]]);
    add(2,5,[{k:'ball',c:P([0,1.65,.04]),r:.105}],1,P([0,1.5,.01]),[[-.7,.7],[-.9,.9],[-.5,.5]]);
    for(const[s,i]of[['L',0],['R',1]]){ const sh=J['sh'+s],el=J['el'+s],wr=J['wr'+s],hp=J['hip'+s],kn=J['kn'+s],an=J['an'+s],uv=V(...el).sub(V(...sh)).normalize(),f=V(...wr).sub(V(...el)).normalize(),ax=uv.clone().cross(f).normalize(),bend=uv.angleTo(f);
      add(3+i*2,2.6,[cap(sh,el,.045)],1,P(sh),null); add(4+i*2,2.2,[cap(el,past(el,wr,.1),.038)],3+i*2,P(el),null,{hinge:ax,lim:[.05-bend,2.4-bend]});
      add(7+i*2,8.5,[cap(hp,kn,.068)],0,P(hp),[[-2.1+rs*1.05,.6+rs*1.05],[-.5,.5],[-.45,.45]]);
      add(8+i*2,4.5,[cap(kn,an,.048),{k:'box',c:P([an[0]*1.02,an[1]-.05,an[2]+.07]),h:[.02,.005,.08],e:.022}],7+i*2,P(kn),null,{hinge:V(1,0,0),lim:[-1.25*rs,2.5-1.25*rs]}); }
    // loose kit is measured from the model itself
    const g=unitGeo(u,0),A=g.attributes.position.array,B=g.attributes.aB.array,G={}; for(let i=0;i<A.length;i+=3){ const b=B[i]; if(b>=11&&b<=14&&!(b===12&&d.s.weapon==='bow')) (G[b]??=[]).push([A[i],A[i+1],A[i+2]]); }
    const far=(L,p)=>L.reduce((m,q)=>Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])>Math.hypot(m[0]-p[0],m[1]-p[1],m[2]-p[2])?q:m,p);
    for(const b in G){ const L=G[b],lo=[0,1,2].map(j=>Math.min(...L.map(p=>p[j]))),hi=[0,1,2].map(j=>Math.max(...L.map(p=>p[j]))),c=lo.map((v,j)=>(v+hi[j])/2),h=lo.map((v,j)=>(hi[j]-v)/2);
      if(+b===12) add(12,6,[{k:'box',c,h:[Math.max(.02,h[0]*.86-.02),Math.max(.02,h[1]*.9-.02),.02],e:.03}],null,null,null,{loose:1}); else if(+b===14) add(14,4,[{k:'cap',a:[.3,.5+oy,-.15],c:[.3,3.7+oy,-.15],r:.03},{k:'box',c:[.3,3.25+oy,-.79],h:[.01,.38,.56],e:.03}],null,null,null,{loose:1,long:1}); else if(d.s.weapon==='bow') add(+b,1.2,[{k:'box',c,h:[Math.max(.01,h[0]-.02),h[1]-.02,Math.max(.01,h[2]-.02)],e:.02}],null,null,null,{loose:1}); else if(+b===13) add(13,1.5,[{k:'ball',c,r:Math.min(.15,(h[0]+h[2])/2)}],null,null,null,{loose:1}); else { const a=far(L,L[0]),e=far(L,a); add(+b,3.5,[{k:'cap',a,c:e,r:.028}],null,null,null,{loose:1,long:1}); } }
    if(ride){ const bk=1.38; add(16,120,[{k:'cap',a:[0,bk,.08],c:[0,bk,-1.05],r:.27}]); add(17,18,[{k:'cap',a:[0,1.5,.3],c:[0,2.02,.74],r:.1},{k:'cap',a:[0,2.0,.78],c:[0,1.76,1.12],r:.075}],16,[0,1.42,.2],[[-.5,.95],[-.5,.5],[-.35,.35]]);
      [[1,1],[-1,1],[1,0],[-1,0]].forEach(([s,fr],i)=>{ const hp=[s*.17,1.1,fr?.14:-.95],kn=[s*.245,.52,fr?.08:-1.32],an=[s*.244,.07,fr?.07:-1.26]; add(18+i*2,11,[{k:'cap',a:hp,c:kn,r:.07}],16,hp,[[-1.2,1],[-.25,.25],[-.35,.35]]); add(19+i*2,6,[{k:'cap',a:kn,c:an,r:.045}],18+i*2,kn,null,{hinge:V(1,0,0),lim:fr?[-.1,2]:[-1.6,.15]}); }); }
    for(const p of S){ const f=p.col[0]; p.c=f.k==='cap'?f.a.map((v,j)=>(v+f.c[j])/2):f.c; }
    return specs[u]={S,ride,two,oy};
  }
  function spin(p,py,pz,t){ const c=Math.cos(t),s=Math.sin(t),a=p[1]-py,b=p[2]-pz; p[1]=py+a*c-b*s; p[2]=pz+a*s+b*c; }

  /* ---- making and retiring bodies ---- */
  function retire(){ let b=null; for(const r of live) if((r.age>4&&r.v<.8||r.t>1.5&&(r.still||r.t>6))&&(!b||r.still&&!b.still||r.still===b.still&&r.t>b.t)) b=r; if(b) rest(b); return !!b; }
  function room(){ while(live.length>=CAP()||!free.length) if(!retire()) return false; return true; }
  // Limbs of one body must not collide with each other, so each body has a collision bit it ignores. There are 13: take the one used least nearby.
  function quiet(s,not){ const w=new Float32Array(BITS); for(const r of live){ const e=1/(1+(r.s.x-s.x)**2+(r.s.z-s.z)**2); w[Math.log2(r.mb)]+=e; if(r.sp.ride) w[Math.log2(r.hb)]+=e; } let b=-1; for(let i=0;i<BITS;i++) if(i!==not&&(b<0||w[i]<w[b])) b=i; return b; }
  // The living walk through walls and baskets. One who dies inside must not be squeezed out like a pip.
  const boxed=s=>(T.solid||[]).some(o=>Math.hypot(o.x-s.x,o.z-s.z)<.55+(o.r||o.x2||o.s*.6)&&Math.abs(o.y-s.y-.6)<1.4);
  const fallen=s=>{ s.rag=undefined; s.lie=null; if(s.d.h>2.3){ s.pitch=0; s.roll=1.45*(s.spin>0?1:-1); s.y=H(s.x,s.z)+s.d.r*.25; } else { s.pitch=1.5; s.roll=s.twist||0; s.y=H(s.x,s.z)+.14; } }; // back to the cheap pose
  function build(s,sp,place,drop){
    const k=s.sc,slot=free.pop(),mb=1<<quiet(s,-1),hb=1<<quiet(s,Math.log2(mb)),wall=boxed(s)?PROP:0,r={wall,age:0,v:9,s,slot,k,sp,t:0,B:[],by:[],still:false,split:sp.ride?.7:0,mb,hb,hang:drop};
    for(const p of sp.S){ if(drop[p.b]!==undefined) continue; const[pos,rot]=place(p),horse=p.b>15;
      const bd=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z).setRotation(rot).setLinearDamping(.08).setAngularDamping(p.loose?.9:1.6).setAdditionalSolverIterations(p.loose?0:3).setCcdEnabled(!!p.long)),me={b:bd,p,horse}; r.B.push(me); r.by[p.b]=me;
      const fit=(f,m,c)=>{ let d; if(f.k==='cap'){ v0.set(f.c[0]-f.a[0],f.c[1]-f.a[1],f.c[2]-f.a[2]); const l=v0.length(); d=R.ColliderDesc.capsule(l*k/2,f.r*k).setRotation(q0.setFromUnitVectors(UP,v0.divideScalar(l))); d.setTranslation(...[0,1,2].map(j=>((f.a[j]+f.c[j])/2-c[j])*k)); } else { d=f.k==='ball'?R.ColliderDesc.ball(f.r*k):R.ColliderDesc.roundCuboid(...f.h.map(v=>v*k),(f.e||.05)*k); d.setTranslation(...[0,1,2].map(j=>(f.c[j]-c[j])*k)); }
        const sb=horse?hb:mb,ob=horse?mb:hb,co=world.createCollider(d.setMass(m).setFriction(p.loose?.7:.95).setRestitution(p.loose?.12:.03).setCollisionGroups(grp(sb,0xffff&~sb&~wall&~(sp.ride?ob:0))),bd); owner.set(co.handle,[r,me]); };
      const n=p.col.length; for(const f of p.col) fit(f,p.m*(n>1?(f===p.col[0]?.8:.2):1),p.c);
      for(const b in drop) if(+drop[b]===p.b&&+b===12){ const e=sp.S.find(q=>q.b===12); if(e) for(const f of e.col) fit(f,2,p.c); } }
    const loc=(a,c)=>({x:(a[0]-c[0])*k,y:(a[1]-c[1])*k,z:(a[2]-c[2])*k});
    for(const{b,p}of r.B){ if(p.par===undefined||p.par===null) continue; const q=r.by[p.par],a1=loc(p.an,q.p.c),a2=loc(p.an,p.c);
      if(p.hinge){ const j=world.createImpulseJoint(R.JointData.revolute(a1,a2,p.hinge),q.b,b,true); j.setLimits(p.lim[0],p.lim[1]); j.configureMotorVelocity(0,4); }
      else { const j=world.createImpulseJoint(R.JointData.spherical(a1,a2),q.b,b,true); for(let i=0;i<3;i++){ if(p.lim) j.rawSet.jointSetLimits(j.handle,3+i,p.lim[i][0],p.lim[i][1]); j.rawSet.jointConfigureMotorVelocity(j.handle,3+i,0,p.b===2?7:4); } } }
    live.push(r); s.rag=slot; return r; }
  // Called from kill(). True means physics has taken this one.
  function take(s,o){
    if(world&&fresh>=EACH&&fresh<MOST()&&near(s)){ fresh++; s.late=true; late.push([s,o]); return true; } // an explosion's dead are taken a few at a time
    return make(s,o); }
  const EACH=6,MOST=()=>gfx==='high'?18:gfx==='medium'?10:5; let late=[];
  const near=s=>{ if(mode!=='play'||s.d.h>4||!s.d.s||s.d.gun) return false; const ex=s.x-camera.position.x,ey=s.y-camera.position.y,ez=s.z-camera.position.z,d=Math.hypot(ex,ey,ez); camera.getWorldDirection(v1); return !(d>(FAR()+(K.eye?0:12))*SNIPER.zoom()||d>14&&(ex*v1.x+ey*v1.y+ez*v1.z)/d<.3); };
  function make(s,o,sure){
    s.late=false; if(!world||!sure&&(!near(s)||!room())) return false; fresh++;
    const sp=spec(s.u),k=s.sc,M=new THREE.Matrix4().compose(v0.set(s.x,s.y,s.z),q0.setFromEuler(new THREE.Euler(s.pitch,s.yaw,s.roll,'YXZ')),s0.set(k,k,k)),F=ANIM.bones(s),head=o.hy>1.5&&s.d.h<2,drop={};
    // a helmet usually stays on and a strapped shield often does; the rest is dropped
    if(sp.S.some(p=>p.b===13)&&Math.random()>(o.v?.55:head?.6:.12)) drop[13]=2; if(sp.S.some(p=>p.b===12)&&Math.random()<(o.v?.25:.5)) drop[12]=4; if(s.d.s.weapon==='bow') drop[12]=11; // the string stays on the bow
    const r=build(s,sp,p=>{ const m=M.clone().multiply(F[p.b]),e=V(0,0,0).fromArray(p.c).applyMatrix4(m),q=new THREE.Quaternion(); m.decompose(V(0,0,0),q,V(1,1,1)); return [e,q]; },drop); r.feet=[7,9].map((b,i)=>F[b+1].clone().invert().multiply(F[26+i])); // the ankles stay as they were
    const fx=Math.sin(s.yaw)*s.sp,fz=Math.cos(s.yaw)*s.sp,w=o.v?V(rnd(-1,1),rnd(-.6,.6),rnd(-1,1)).multiplyScalar(Math.min(7,Math.hypot(...o.v)*.7)):V(rnd(-.4,.4),rnd(-.8,.8),rnd(-.4,.4)),c=r.by[0].b.translation();
    for(const{b,p,horse}of r.B){ const t=b.translation(),e=v0.set(t.x-c.x,t.y-c.y,t.z-c.z),h=horse?.55:p.loose?1.1:1,u=v1.crossVectors(w,e); const vx=fx+u.x*(horse?.3:1)+(o.v?o.v[0]*h*rnd(.8,1.2):0),vy=u.y*(horse?.3:1)+(o.v?o.v[1]*h*rnd(.85,1.15):0),vz=fz+u.z*(horse?.3:1)+(o.v?o.v[2]*h*rnd(.8,1.2):0); b.setLinvel({x:vx,y:vy,z:vz},true); b.setAngvel({x:w.x+(p.loose?rnd(-3,3):0),y:w.y+(p.loose?rnd(-3,3):0),z:w.z+(p.loose?rnd(-3,3):0)},true); }
    if(!o.v){ const bx=o.bx??Math.sin(o.dir||0),bz=o.bz??Math.cos(o.dir||0),y=o.hy,i=sp.ride?1:head?2:y===undefined||y>1.05?(Math.random()<.25?pick([3,5]):1):y>.85?0:pick([7,9]),m=r.by[i],f=(o.f||1.6)*Math.min(14,m.p.m),t=m.b.translation(); m.b.applyImpulseAtPoint({x:bx*f,y:(head?.25:.08)*f,z:bz*f},{x:t.x+rnd(-.07,.07),y:t.y+rnd(-.02,.1),z:t.z+rnd(-.07,.07)},true); if(r.by[16]&&Math.random()<.5) r.by[16].b.setAngvel({x:rnd(.5,1.6),y:rnd(-.6,.6),z:rnd(-2.2,2.2)},true); }
    write(r); return true; }
  const wipe=r=>{ for(const e of r.B){ for(let i=0,n=e.b.numColliders();i<n;i++) owner.delete(e.b.collider(i).handle); world.removeRigidBody(e.b); } free.push(r.slot); live.splice(live.indexOf(r),1); };
  // How far the ends of a dropped weapon, shield or helmet are from the ground.
  const tips=({b,p},k)=>{ const t=b.translation(),q=b.rotation(),f=p.col[0],L=f.k==='cap'?[f.a,f.c]:[p.c]; q1.set(q.x,q.y,q.z,q.w); return L.map(e=>{ const w=V(e[0]-p.c[0],e[1]-p.c[1],e[2]-p.c[2]).multiplyScalar(k).applyQuaternion(q1); w.x+=t.x; w.y+=t.y; w.z+=t.z; return w; }); };
  const above=w=>w.y-ground(w.x,w.z);
  // A rifle that is still on end when its owner has come to rest falls over, whatever held it up.
  function topple(r){ for(const e of r.B){ if(!e.p.loose||e.p.col[0].k!=='cap') continue; const T=tips(e,r.k); if(Math.max(above(T[0]),above(T[1]))<.7) continue;
    const d=T[1].clone().sub(T[0]),l=d.length(),flat=V(d.x,0,d.z); if(flat.length()<.05*l){ const a=r.s.seed*6.283; flat.set(Math.cos(a),0,Math.sin(a)); } flat.setLength(l); const c=above(T[0])<above(T[1])?T[0].clone().addScaledVector(flat,.5):T[1].clone().addScaledVector(flat,-.5); // the lower end stays where it is
    const A=c.clone().addScaledVector(flat,-.5),B=c.clone().addScaledVector(flat,.5); A.y=ground(A.x,A.z)+.03; B.y=ground(B.x,B.z)+.03; const q=e.b.rotation(); q1.set(q.x,q.y,q.z,q.w); q0.setFromUnitVectors(d.normalize(),B.clone().sub(A).normalize()).multiply(q1); A.add(B).multiplyScalar(.5); A.y=Math.max(A.y,ground(A.x,A.z)+.03); e.b.setRotation(q0,true); e.b.setTranslation(A,true); e.b.setLinvel({x:0,y:0,z:0},true); e.b.setAngvel({x:0,y:0,z:0},true); } }
  // A body that has settled leaves the physics and keeps its pose. A later blast can wake it.
  function rest(r){
    topple(r); write(r);
    const s=r.s,row=next; next=next+1<RING?next+1:LIVE; const old=baked[row]; if(old) fallen(old);
    s.lie={sp:r.sp,hang:r.hang,feet:r.feet,at:r.B.map(({b,p})=>{ const t=b.translation(),q=b.rotation(); return [p.b,V(t.x,t.y,t.z),new THREE.Quaternion(q.x,q.y,q.z,q.w)]; })};
    data.copyWithin(row*W*4,r.slot*W*4,(r.slot+1)*W*4); upload(row); s.rag=row; baked[row]=s; learn(r,row); wipe(r); }
  // Most of thousands die too far off for physics. They lie as men near you have come to lie: a few settled bodies of every kind are kept, up to
  // RING rows are the real ones and the rows after them this small collection. Each is turned his own way and laid along the slope.
  const lib={},like=u=>{ const d=UNITS[u],o=UNITS[d.of]; return o&&o.s&&o.s.weapon===d.s.weapon&&!o.s.shield===!d.s.shield?d.of:u; }; /* men who differ only in their clothes lie alike */ let shelf=RING; const tilt=(x,z,a)=>{ const c=Math.cos(a),n=Math.sin(a),e=.6; return [(H(x+n*e,z+c*e)-H(x-n*e,z-c*e))/2/e,(H(x+c*e,z-n*e)-H(x-c*e,z+n*e))/2/e]; };
  function learn(r,row){ const s=r.s,L=lib[like(s.u)]??=[]; if(L.length>5||shelf>=ROWS||s.d.h>4) return; const h=s.ay-ground(s.ax,s.az),[a,b]=tilt(s.ax,s.az,0); if(h>(r.sp.ride?.9:.3)||h<-.05||Math.hypot(a,b)>.13) return; const g0=ground(s.ax,s.az); if(r.B.some(e=>e.p.loose&&tips(e,r.k).some(w=>!(above(w)<.3&&above(w)>-.2&&Math.abs(w.y-g0)<.4)))) return; /* thousands copy this pose: what he dropped must lie on the ground too */ const n=shelf++; data.copyWithin(n*W*4,row*W*4,(row+1)*W*4); upload(n); L.push({row:n,h}); }
  // In the menu, one kind at a time, and the rest when a battle starts: let a few of each new kind fall on level ground, so that the first far dead have something to go by.
  const tried=new Set(); function stock(most=99){ if(!world) return; const us=[...new Set(men.flatMap(s=>s.d.gun?TROOPS.crew(s.d.gun).map(c=>c[3]):[like(s.u)]))].filter(u=>UNITS[u].s&&UNITS[u].h<4&&!tried.has(u)&&!(lib[u]?.length>1)).slice(0,most),n=gfx==='low'?2:3; if(!us.length||shelf>=ROWS) return; for(const u of us) tried.add(u); let x=0,z=0,best=9; for(let i=0;i<80;i++){ const a=i*2.4,d=4+i*.9,px=P.x+Math.cos(a)*d,pz=P.z+Math.sin(a)*d; let w=Math.max(0,d-40)*.001; for(let q=0;q<9;q++){ const[u,v]=tilt(px+(q%3-1)*4,pz+((q/3|0)-1)*4,0); w=Math.max(w,Math.hypot(u,v)); } if(w<best){ best=w; x=px; z=pz; } }
    for(let k=0;k<us.length;k+=6){ const L=[]; us.slice(k,k+6).forEach((u,i)=>{ for(let j=0;j<n;j++){ const s=soldier(u,1,x+(i-2.5)*2.2,z+(j-1)*2.6,rnd(6.28),null,1); s.y=H(s.x,s.z); s.st='dead'; if(free.length&&make(s,j===1?{bx:0,bz:1,hy:1.3,f:3}:{dir:rnd(6.28),hy:rnd(.8,1.4)},true)) L.push(live[live.length-1]); } });
      for(let i=0;i<150;i++){ world.timestep=1/50; world.step(); if(i===20) for(const r of L) part(r); if(i===100) for(const r of L) for(const e of r.B){ e.b.setLinearDamping(1.2); e.b.setAngularDamping(5); } } for(const r of L){ write(r); if(isFinite(r.s.ay)) learn(r,r.slot); wipe(r); } } }
  function lay(s){ if(s.late||s.air||s.rag>=0||s.d.h>4||!s.d.s||s.d.gun) return false; let L=lib[like(s.u)]; if(!L||!L.length){ const ride=!!s.d.horse,two=/musket|rifle|mg|bow|pike/.test(s.d.s.weapon||''),K=Object.keys(lib).filter(u=>lib[u].length&&!!UNITS[u].horse===ride),k=K.find(u=>/musket|rifle|mg|bow|pike/.test(UNITS[u].s.weapon||'')===two)||K[0]; if(!k) return false; L=lib[k]; }
    const e=L[Math.floor(s.seed*997)%L.length]; s.lib=true; s.rag=e.row; s.yaw=s.seed*81.7%6.2832; const[a,b]=tilt(s.x,s.z,s.yaw); s.pitch=-Math.atan(a); s.roll=Math.atan(b); s.ax=s.x; s.az=s.z; s.ay=s.y=H(s.x,s.z)+e.h; s.dt=9; s.done=true; return true; }
  function wake(s){ const l=s.lie; if(!l||!room()) return null; const m=new Map(l.at.map(a=>[a[0],a])); if(baked[s.rag]===s) baked[s.rag]=null; s.lie=null; const r=build(s,l.sp,p=>{ const a=m.get(p.b); return [a[1],a[2]]; },l.hang); r.feet=l.feet; r.split=0; if(l.sp.ride) part(r); write(r); return r; }
  const part=r=>{ for(const e of r.B) for(let i=0,n=e.b.numColliders();i<n;i++){ const sb=e.horse?r.hb:r.mb; e.b.collider(i).setCollisionGroups(grp(sb,0xffff&~sb&~r.wall)); } };
  function write(r){
    const a=r.by[0].b.translation(),s=r.s,o0=r.slot*W*4,k=r.k; s.ax=a.x; s.ay=a.y; s.az=a.z; s.x=a.x; s.z=a.z; s.y=a.y; firstChanged=Math.min(firstChanged,r.slot); lastChanged=Math.max(lastChanged,r.slot);
    for(const{b,p}of r.B){ const t=b.translation(),q=b.rotation(),x=q.x,y=q.y,z=q.z,w=q.w,c=p.c,o=o0+p.b*12,m=[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)],T3=[t.x-a.x,t.y-a.y,t.z-a.z]; for(let i=0;i<3;i++){ const e=i*3; data[o+i*4]=m[e]*k; data[o+i*4+1]=m[e+1]*k; data[o+i*4+2]=m[e+2]*k; data[o+i*4+3]=T3[i]-k*(m[e]*c[0]+m[e+1]*c[1]+m[e+2]*c[2]); } }
    for(const b in r.hang) data.copyWithin(o0+b*12,o0+r.hang[b]*12,o0+r.hang[b]*12+12);
    for(let i=0;i<2;i++){ const a=o0+(i?10:8)*12,o=o0+(26+i)*12,e=r.feet?.[i].elements; if(!e) data.copyWithin(o,a,a+12); else for(let j=0;j<3;j++) for(let c=0;c<4;c++) data[o+j*4+c]=data[a+j*4]*e[c*4]+data[a+j*4+1]*e[c*4+1]+data[a+j*4+2]*e[c*4+2]+(c===3?data[a+j*4+3]:0); } }

  /* ---- forces ---- */
  function stir(r){ r.still=false; r.t=Math.min(r.t,1); if(r.calm){ r.calm=false; for(const e of r.B){ e.b.setLinearDamping(.08); e.b.setAngularDamping(e.p.loose?.9:1.6); } } }
  function blast(x,y,z,r,small){ if(!world) return; const R2=r*1.15; let n=small?(live.length<CAP()*.6?1:0):5;
    const hit=(b,f)=>{ const t=b.translation(),dx=t.x-x,dy=t.y-y+.5,dz=t.z-z,d=Math.hypot(dx,dy,dz); if(d>R2) return false; const k=(1-d/R2)*(small?4:12)*Math.min(1.2,r/5)*f,l=d||1,v=b.linvel(); b.setLinvel({x:v.x+dx/l*k,y:v.y+Math.abs(dy/l)*k*.7+k*.35,z:v.z+dz/l*k},true); b.setAngvel({x:rnd(-1,1)*k,y:rnd(-1,1)*k,z:rnd(-1,1)*k},true); return true; };
    const shove=q=>{ let any=false; for(const e of q.B) any=hit(e.b,e.horse?.45:e.p.loose?1.2:1)||any; if(any) stir(q); }; for(const q of live) shove(q); // the moving first, so that making room below cannot retire one of them
    for(const s of baked){ if(!n) break; if(s&&s.lie&&Math.hypot(s.x-x,s.z-z)<R2*.75){ const q=wake(s); if(q){ shove(q); n--; } } }
    if(!small&&gfx!=='low'||!small&&Math.random()<.5) throwClods(x,z,r); }
  // A round that passes through the living can still strike the fallen.
  function shot(o,d,L){ if(!world||!live.length) return; const h=world.castRay(new R.Ray(o,d),Math.min(L,90),true,undefined,undefined,undefined,tankB||undefined); if(!h) return; const e=owner.get(h.collider.handle); if(!e) return; const[r,m]=e,p=V(d.x,d.y,d.z).multiplyScalar(h.timeOfImpact??h.toi).add(o),f=Math.min(30,m.p.m*2.2); m.b.applyImpulseAtPoint({x:d.x*f,y:d.y*f+f*.2,z:d.z*f},p,true); stir(r); if(opts.blood&&!m.p.loose) for(let i=0;i<3;i++) puff(p.x,p.y,p.z,rnd(-1,1),rnd(.2,1.5),rnd(-1,1),{c:[.2,.012,.01],s:rnd(.08,.2),gr:.5,l:.35,a:.7,g:5}); }

  /* ---- clods of earth ---- */
  const CL=90,clodG=rough(new THREE.IcosahedronGeometry(1,1),.16),clodM=new THREE.InstancedMesh(clodG,new THREE.MeshStandardMaterial({roughness:1,color:0xffffff}),CL); clodM.castShadow=clodM.receiveShadow=true; clodM.frustumCulled=false; clodM.count=0; scene.add(clodM); const cC=new THREE.Color();
  for(let i=0;i<CL;i++){ clods.push({b:null,l:0,s:1}); clodM.setColorAt(i,cC.set(0x6a5842)); } let ci=0;
  function throwClods(x,z,r){ if(Math.hypot(x-camera.position.x,z-camera.position.z)>FAR()) return; const g=ground(x,z); for(let i=0,n=gfx==='high'?14:gfx==='medium'?9:4;i<n;i++){ const c=clods[ci],a=rnd(6.283),v=rnd(2,8),u=rnd(.05,.17)*Math.min(1.3,r/5); if(c.b) world.removeRigidBody(c.b); c.b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x+Math.cos(a)*r*.2,g+.35,z+Math.sin(a)*r*.2).setLinvel(Math.cos(a)*v,rnd(4,11),Math.sin(a)*v).setAngvel({x:rnd(-9,9),y:rnd(-9,9),z:rnd(-9,9)}).setAngularDamping(1.2)); world.createCollider(R.ColliderDesc.roundCuboid(u*.5,u*.4,u*.55,u*.3).setDensity(900).setFriction(1).setRestitution(.1).setCollisionGroups(grp(LOOSE,0xffff&~LOOSE)),c.b); c.l=rnd(9,16); c.s=u; const e=DUST(); clodM.setColorAt(ci,cC.setRGB(e[0]*.75,e[1]*.72,e[2]*.68)); clodM.instanceColor.needsUpdate=true; ci=(ci+1)%CL; } }

  /* ---- every step ---- */
  let owed=0; function step(dt){
    // on fast screens there is no need for more than about 70 steps a second
    owed+=dt; if(owed<.0143) return; dt=Math.min(owed,.04); owed=0; fresh=0; if(!world) return;
    for(const[s,o]of late.splice(0,EACH)) if(s.st==='dead'&&!make(s,o)){ s.done=false; s.air=!!o.v; } let busy=false; for(const r of live) if(!r.still){ busy=true; break; } for(const c of clods) if(c.b&&!c.b.isSleeping()) busy=true;
    if(kitId==='tank'){ const q={x:0,y:Math.sin(P.body/2),z:0,w:Math.cos(P.body/2)},p={x:P.x,y:P.y+1.35,z:P.z}; if(!tankB){ tankB=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x,p.y,p.z).setRotation(q)); world.createCollider(R.ColliderDesc.cuboid(1.75,.8,3.8).setFriction(.5).setCollisionGroups(grp(STAT,0xffff)),tankB); } if(P.alive){ tankB.setNextKinematicTranslation(p); tankB.setNextKinematicRotation(q); } if(Math.abs(P.sp||0)>.3||Math.abs(P.body-hull)>1e-4) busy=true; hull=P.body; }
    if(!busy) return; const t0=performance.now(); world.timestep=Math.max(.001,dt); world.step(); cost=lerp(cost,Math.min(25,performance.now()-t0),.1); share=clamp(share+(cost>3.2?-Math.min(1.5,(cost/3.2-1)*1.2):cost<2.3?.12:0)*dt,.2,1); // fewer at once on slow machines
    if(cost>4&&live.length>CAP()) retire();
    for(const r of[...live]){ r.t+=dt; r.age+=dt; if(r.split>0&&(r.split-=dt)<=0) part(r); let max=0,awake=false; for(const{b,p}of r.B){ if(b.isSleeping()) continue; awake=true; const t=b.translation(),v=b.linvel(); if(!isFinite(t.x+t.y+t.z)){ r.bad=true; break; } const g=ground(t.x,t.z); if(t.y<g-.22){ b.setTranslation({x:t.x,y:g+.12,z:t.z},true); b.setLinvel({x:v.x*.3,y:0,z:v.z*.3},true); } const e=Math.hypot(v.x,v.y,v.z); if(e>32) b.setLinvel({x:v.x*.6,y:v.y*.6,z:v.z*.6},true); if(!p.loose) max=Math.max(max,e); }
      if(r.bad){ if(isFinite(r.s.ax)){ r.s.x=r.s.ax; r.s.z=r.s.az; } fallen(r.s); wipe(r); continue; }
      if(awake) write(r); r.v=awake?max:0; if(r.still&&max>.5) stir(r); r.still=!awake||r.t>1.5&&max<.07; if(r.t>9&&!r.still) rest(r); else if(r.t>2.8&&!r.calm){ r.calm=true; for(const e of r.B){ e.b.setLinearDamping(1.2); e.b.setAngularDamping(5); } } }
    if(live.length>CAP()) retire();
    for(const c of clods) if(c.b&&(c.l-=dt)<0){ world.removeRigidBody(c.b); c.b=null; } }
  function draw(){
    if(!world) return;
    if(firstChanged<=lastChanged){
      upload(firstChanged,lastChanged-firstChanged+1);
      firstChanged=LIVE;
      lastChanged=-1;
    }
    // Preserve the original slots because each clod has its own colour.
    let count=CL;
    while(count && !clods[count-1].b) count--;
    for(let i=0;i<count;i++){
      const clod=clods[i];
      if(clod.b){
        const t=clod.b.translation(),q=clod.b.rotation();
        const size=clod.s*Math.min(1,clod.l);
        m4.compose(v0.set(t.x,t.y,t.z),q0.set(q.x,q.y,q.z,q.w),s0.set(size,size*.8,size*1.05));
      }else m4.makeScale(0,0,0);
      clodM.setMatrixAt(i,m4);
    }
    GPU.instances(clodM,count);
  }
  return {rehearse,stock,lay,lib,NB,ROWS,TALL,data,tex,upload,reset,take,blast,shot,step,draw,get live(){ return live; },get baked(){ return baked; },get world(){ return world; },ground,spec};
})();
