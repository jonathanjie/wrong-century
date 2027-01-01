// The army as the graphics processor sees it.
//
// THE MAN RECORD. Sixteen 32-bit floats for each man, one after another, in the order of the list `men`. Whoever moves the men fills
// these (now crowdDraw below; any other program may write straight into the same memory, see CROWD.use) and nothing else is needed:
//    0  x            4  yaw  (turn about the upright, radians)     8  phase of the walk (radians)   12  fear 0..1 (arms raised)
//    1  y (feet)     5  pitch (falls forward)                      9  length of stride              13  pose row, or -1
//    2  z            6  roll                                      10  blow 0..1                     14  kind of soldier: CROWD.kind(u)
//    3  size         7  looks: seed (0..0.999) + dye (whole)      11  crouch 0..1                   15  0 = not drawn, 1 = drawn
// A pose row is a line of bone matrices in RAG.tex: below 48 a body falling now, to 1024 a fallen one, then posed men, then the distant
// poses of each kind. With row -1 the body is posed from 8..12 by the shader. A fallen body (row < 1024) stands at yaw, pitch, roll 0, size 1.
//
// Every kind of soldier has up to LV bodies, finest first. Who is in view, which body he gets and who throws a shadow is decided
//   on WebGPU by a small compute program, which also writes the counts for indirect drawing: the processor never touches a list;
//   on WebGL 2 by crowdDraw, which sends one number per man drawn. The records are then read from a picture.
const CROWD=(()=>{
  const ST=16,LV=3,TW=1024,gpu=GPU.compute,T=TSL,MAXK=32,SUN=52; // SUN: half the side of the square the sun's shadow map covers
  let cap=0,D=new Float32Array(ST),kinds=[],kindOf={},draws=[],total=0,seenN=0,count={},recT=null,menA=null,listA=null,argA=null,cull=null,recs=null,list=null,args0=null,mine=true;
  const eye=T.uniform(new THREE.Vector3()),PL=Array.from({length:5},()=>new THREE.Vector4()),pl=T.uniformArray(PL,'vec4'),ring=T.uniform(new THREE.Vector4()),sunC=T.uniform(new THREE.Vector3()),sunX=T.uniform(new THREE.Vector3()),sunY=T.uniform(new THREE.Vector3()),nMen=T.uniform(0,'uint'),KA=Array.from({length:MAXK},()=>new THREE.Vector4()),KB=Array.from({length:MAXK},()=>new THREE.Vector4()),ka=T.uniformArray(KA,'vec4'),kb=T.uniformArray(KB,'vec4');
  const base=T.uniform(0,'uint').onObjectUpdate(({object})=>object.userData.base||0),recTex={value:null};
  // What a shader sees of one man, under the names the crowd's shader text uses.
  function bind(){ let r; if(gpu){ const id=list.element(base.add(T.instanceIndex)).mul(4).toVar(); r=[0,1,2,3].map(k=>recs.element(id.add(k)).toVar()); } else { const id=T.int(T.attribute('aMan','float').add(.5)).toVar(),x=id.bitAnd(TW/4-1).mul(4).toVar(),y=id.shiftRight(8).toVar(); r=[0,1,2,3].map(k=>SL.uni(recTex,'sampler2D').t.load(T.ivec2(x.add(k),y)).toVar()); }
    const c=T.cos(r[1].xyz).toVar(),s=T.sin(r[1].xyz).toVar(),k=r[0].w,[cy,cp,cr]=[c.x,c.y,c.z],[sy,sp,sr]=[s.x,s.y,s.z];
    return {iA:r[2],iB:T.vec2(T.select(r[3].y.greaterThanEqual(0),r[3].y.add(10),r[3].x),r[1].w).toVar(),man:r,instanceMatrix:T.mat4(T.vec4(T.vec3(cy.mul(cr).add(sy.mul(sp).mul(sr)),cp.mul(sr),cy.mul(sp).mul(sr).sub(sy.mul(cr))).mul(k),0),T.vec4(T.vec3(sy.mul(sp).mul(cr).sub(cy.mul(sr)),cp.mul(cr),sy.mul(sr).add(cy.mul(sp).mul(cr))).mul(k),0),T.vec4(T.vec3(sy.mul(cp),sp.negate(),cy.mul(cp)).mul(k),0),T.vec4(r[0].xyz,1)).toVar()}; }
  // One man on his own, drawn with the same material: his numbers sit in the attributes iA and iB of his geometry.
  const own=(n,ty,v)=>T.uniform(v,ty).onObjectUpdate(({object})=>{ v.fromArray(object.geometry.attributes[n].array); }),loneA=own('iA','vec4',new THREE.Vector4()),loneB=own('iB','vec2',new THREE.Vector2()),lone=()=>({iA:loneA,iB:loneB});

  function program(){ // who is drawn where
    const counts=T.storage(argA,'uint',argA.count).toAtomic(),put=(k,b,i)=>{ const at=T.atomicAdd(counts.element(k.mul(5).add(1)),T.uint(1)).toVar(); return listRW.element(b.add(at)).assign(i); },listRW=T.storage(listA,'uint',listA.count),src=T.storage(menA,'vec4',cap).toReadOnly();
    return T.Fn(()=>{ const i=T.instanceIndex; T.If(i.greaterThanEqual(nMen),()=>{ T.Return(); }); const r3=src.element(i.mul(4).add(3)).toVar(); T.If(r3.w.lessThan(.5),()=>{ T.Return(); });
      const r0=src.element(i.mul(4)).toVar(),u=T.uint(r3.z.add(.5)).toVar(),A=ka.element(u).toVar(),B=kb.element(u).toVar(),c=r0.xyz.add(T.vec3(0,A.y.mul(r0.w),0)).toVar(),rad=A.z.mul(r0.w).toVar(),d=T.distance(r0.xyz,eye).toVar(),lv=T.select(d.lessThan(ring.x.mul(A.x)),T.uint(0),T.select(d.lessThan(ring.y.mul(A.x)),T.uint(1),T.uint(2))).toVar(),k=u.mul(LV).add(lv).toVar(),seen=T.bool(true).toVar(),p=T.vec4(c,1).toVar();
      for(let j=0;j<5;j++) seen.assign(seen.and(T.dot(pl.element(j),p).greaterThan(rad.negate())));
      const cp=T.uint(A.w),b0=T.uint(B.x); T.If(seen.and(d.lessThan(ring.z)),()=>{ put(k,b0.add(lv.mul(cp)),i); });
      // the shadow is thrown by the next simpler body, and by men just out of sight as well
      const q=c.sub(sunC).toVar(),l2=lv.add(1).min(LV-1).toVar(); T.If(ring.w.greaterThan(.5).and(T.abs(T.dot(q,sunX)).lessThan(rad.add(SUN))).and(T.abs(T.dot(q,sunY)).lessThan(rad.add(SUN))),()=>{ put(u.mul(LV).add(l2).add(kinds.length*LV),b0.add(total*LV).add(l2.mul(cp)),i); }); })().compute(cap); }

  function clear(){ for(const q of draws){ scene.remove(q.m); q.m.geometry.dispose(); } draws=[]; kinds=[]; kindOf={}; count={}; seenN=0; for(const a of[menA,listA,argA]) a?.dispose?.(); recT?.dispose(); cull?.dispose?.(); menA=listA=argA=recT=cull=null; types={}; }
  // cnt: how many men of each kind there can be.
  function load(cnt){ const keep=D,old=cap; clear(); kinds=Object.keys(cnt); total=0; for(const k of kinds) total+=cnt[k]; cap=Math.max(1,total); if(mine){ D=new Float32Array(gpu?cap*ST:Math.ceil(cap/(TW/4))*TW*4); D.set(keep.subarray(0,Math.min(keep.length,D.length,old*ST))); }
    const nd=kinds.length*LV*2; if(gpu){ menA=new THREE.StorageBufferAttribute(D,4); listA=new THREE.StorageBufferAttribute(new Uint32Array(Math.max(1,total*LV*2)),1); args0=new Uint32Array(nd*5); argA=new THREE.IndirectStorageBufferAttribute(new Uint32Array(nd*5),1); recs=T.storage(menA,'vec4',cap*4).toReadOnly(); list=T.storage(listA,'uint',listA.count).toReadOnly(); }
    else { recT=recTex.value=new THREE.DataTexture(D,TW,D.length/TW/4,THREE.RGBAFormat,THREE.FloatType); recT.needsUpdate=true; }
    let b0=0; kinds.forEach((u,ui)=>{ kindOf[u]=ui; const d=UNITS[u],n=cnt[u],big=d.h>2; KA[ui].set(big?1.4:1,big?1.3:d.h>4?d.h/2:1,d.s?big?2.7:3.2:Math.max(3,d.h*1.5),n); KB[ui].set(b0,0,0,0);
      const mk=(l,sh)=>{ const src=unitGeo(u,LV-1-l),g=gpu?new THREE.BufferGeometry():new THREE.InstancedBufferGeometry(),k=(sh?kinds.length*LV:0)+ui*LV+l; for(const a in src.attributes) g.setAttribute(a,src.attributes[a]); if(src.index) g.setIndex(src.index); const m=new THREE.Mesh(g,crowdMat),q={m,k,n:0,l,ui}; m.slBind=bind; m.frustumCulled=false; m.userData.base=(sh?total*LV:0)+b0+l*n; m.castShadow=!!sh; m.receiveShadow=!sh; if(sh) m.layers.set(1);
        if(gpu){ args0[k*5]=src.index?src.index.count:src.attributes.position.count; g.setIndirect(argA,k*20); } else { q.a=new THREE.InstancedBufferAttribute(new Float32Array(n),1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aMan',q.a); m.visible=false; } scene.add(m); draws.push(q); return q; };
      const a=[],s=[]; for(let l=0;l<LV;l++) a.push(mk(l,false)); for(let l=1;l<LV;l++) s.push(mk(l,true)); if(!gpu) a.forEach((q,l)=>{ const t=s[Math.min(l,LV-2)]; (t.from??=[]).push(q); }); types[u]=a.map(q=>({count:0,geometry:q.m.geometry,q})); b0+=n; });
    if(gpu) cull=program(); }
  // Takes the records from other memory (a Float32Array over it), for a simulation that writes them itself. n: how many men.
  function use(view,n){ mine=false; D=view; if(menA) menA.array=view; nNow=n; }
  let nNow=0; const pm=new THREE.Matrix4(),fr=new THREE.Frustum(),vx=new THREE.Vector3();
  // R1, R2: where the finest and the middle body end. far: nobody is drawn beyond it.
  function view(R1,R2,far=1e4){ camera.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem); [0,1,2,3,5].forEach((p,i)=>{ const q=fr.planes[p]; PL[i].set(q.normal.x,q.normal.y,q.normal.z,q.constant); }); // the far plane (4) is left out
    eye.value.copy(camera.position); ring.value.set(R1,R2,far,renderer.shadowMap.enabled?1:0); const c=sunL.target.position,d=sunL.userData.d; sunC.value.copy(c); pm.lookAt(d,vx.set(0,0,0),THREE.Object3D.DEFAULT_UP); sunX.value.setFromMatrixColumn(pm,0); sunY.value.setFromMatrixColumn(pm,1); }
  function send(n){ nNow=n; if(!cap) return; if(gpu){ nMen.value=Math.min(n,cap); menA.array=D; menA.clearUpdateRanges(); menA.addUpdateRange(0,Math.min(n,cap)*ST); menA.needsUpdate=true; argA.array.set(args0); argA.needsUpdate=true; renderer.compute(cull); }
    else { const w=TW/4,rows=Math.ceil(Math.min(n,cap)/w); if(rows) GPU.texRows(recT,D.subarray(0,rows*TW*4),0,rows);
      for(const q of draws){ if(q.from){ let n=0; for(const o of q.from){ q.a.array.set(o.a.array.subarray(0,o.n),n); n+=o.n; } q.n=n; } const g=q.m.geometry; q.m.visible=q.n>0; g.instanceCount=q.n; if(q.n){ q.a.clearUpdateRanges(); q.a.addUpdateRange(0,q.n); q.a.needsUpdate=true; } } } }
  // Armies may grow in the middle of a battle.
  function room(){ if(men.length<seenN){ seenN=0; count={}; } let grow=false; for(;seenN<men.length;seenN++){ const u=men[seenN].u; count[u]=(count[u]||0)+1; if(!(u in kindOf)||count[u]>KA[kindOf[u]].w) grow=true; } if(grow){ const c=count,n=seenN,w={}; for(const u of kinds) w[u]=KA[kindOf[u]].w; for(const u in c) if(!(c[u]<=w[u])) w[u]=Math.ceil(c[u]*1.5)+4; load(w); count=c; seenN=n; } }
  return {ST,LV,gpu,load,clear,use,view,send,room,lone,bind,kind:u=>kindOf[u],get data(){ return D; },get draws(){ return draws; },get cap(){ return cap; },eye};
})();

// Fills the records from the list of men.
const shown=[0,0,0];
function crowdDraw(){
  ANIM.begin(); CROWD.room(); const D=CROWD.data,gpu=CROWD.gpu,cx=camera.position.x,cz=camera.position.z,cy=camera.position.y; camera.getWorldDirection(tmpD); const R1=(gfx==='high'?11:gfx==='medium'?6:3.2)*PERF.near.k,R=(gfx==='high'?40:gfx==='medium'?25:13)*PERF.mid.k;
  for(const k in types) for(const m of types[k]) m.count=m.q.n=0; shown.fill(0);
  for(let i=0,o=0;i<men.length;i++,o+=16){ const s=men[i]; if(s.st==='gone'||s.st==='wait'){ D[o+15]=0; continue; } const ex=s.x-cx,ez=s.z-cz,ey=s.y-cy,d=Math.sqrt(ex*ex+ez*ez+ey*ey),behind=d>26&&(ex*tmpD.x+ey*tmpD.y+ez*tmpD.z)/d<.25;
    // behind your back: on WebGPU those near enough still throw a shadow into view
    if(behind&&(!gpu||d>75)){ D[o+15]=0; continue; }
    const big=s.d.h>2,f=big?1.4:1,lv=d<R1*f?0:d<R*f?1:2; if(!behind){ const m=types[s.u][lv]; m.count++; shown[lv]++; if(!gpu) m.q.a.array[m.q.n++]=i; }
    D[o+7]=s.seed*.999+(s.d.dye||0); D[o+14]=CROWD.kind(s.u); D[o+15]=1;
    if(s.rag>=0){ D[o]=s.ax; D[o+1]=s.ay; D[o+2]=s.az; D[o+3]=1; D[o+4]=D[o+5]=D[o+6]=0; D[o+13]=s.rag; continue; }
    const pr=ANIM.row(s,behind?999:d); let y=s.y; if(pr<0&&s.st!=='dead') y+=Math.abs(Math.cos(s.ph))*.045*s.stride*(big?2:1);
    D[o]=s.x; D[o+1]=y; D[o+2]=s.z; D[o+3]=s.sc; D[o+4]=s.yaw; D[o+5]=s.pitch; D[o+6]=s.roll; D[o+13]=pr; if(pr>=0) continue;
    if(s.st==='dead'&&s.pose){ const f=s.air?1:clamp(s.dt*2.5,0,1),p=s.pose; D[o+8]=p[0]; D[o+9]=p[1]*f; D[o+10]=p[2]*f; D[o+11]=p[3]*f; D[o+12]=p[4]*f; } else { D[o+8]=s.ph; D[o+9]=s.stride; D[o+10]=Math.sin(s.atk*Math.PI); D[o+11]=s.cr+.02*Math.sin(time*1.7+s.seed*9); D[o+12]=s.fear; } }
  PERF.rings(types); ANIM.end(); CROWD.view(R1,R); CROWD.send(men.length); }
