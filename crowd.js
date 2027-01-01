// The army as the graphics processor sees it.
//
// THE MAN RECORD. Sixteen 32-bit floats for each man, one after another, in the order of the list `men`. Whoever moves the men fills
// these (now HORDE.draw in horde.js; any other program may write straight into the same memory, see CROWD.use). Nothing else is needed:
//    0  x            4  yaw  (turn about the upright, radians)     8  phase of the walk (radians)   12  fear 0..1 (arms raised)
//    1  y (feet)     5  pitch (falls forward)                      9  length of stride              13  pose row, or -1
//    2  z            6  roll                                      10  blow 0..1                     14  kind of soldier: CROWD.id(name)
//    3  size         7  looks: seed (0..0.999) + dye (whole)      11  crouch 0..1                   15  0 not drawn, 1 drawn, 2 lying down, 3 dead
// A pose row is a line of bone matrices in RAG.tex: below 48 a body falling now, to 1024 a fallen one, then posed men, then the distant
// poses of each kind. With row -1 the body is posed from 8..12 by the shader. A fallen body (row < 1024) stands at yaw, pitch, roll 0, size 1.
// A standard carried in battle is a record of its own after the last man, with the numbers of the man who carries it.
//
// THE BODIES. Each kind has up to five, finest first: three detailed ones, then two light ones (horde.js). Who is in view, which body he
// gets, who throws a shadow and who gets a dark patch under his feet instead is decided
//   on WebGPU by a small compute program, which also writes the counts for indirect drawing: the processor never touches a list;
//   on WebGL 2 by CROWD.place, called for every man, which makes lists of numbers; the records are then read from a picture.
// Between two light bodies, and between the last detailed one and the first light one, both are drawn for a few metres and dissolve into each other.
const CROWD=(()=>{
  const ST=16,MAX=16896,LV=5,SLOTS=LV+1,MAXK=64,TW=1024,BAND=.06,SUN=47,gpu=GPU.compute,T=TSL; // SUN: how far from its middle the sun's shadow map is used
  let D=new Float32Array(MAX*ST),kinds=[],ids={},draws=[],blob=null,total=0,nLast=0;
  const V3=()=>new THREE.Vector3(),V4=()=>new THREE.Vector4(),eye=T.uniform(V3()),ring=T.uniform(V4()),rest=T.uniform(1),sun=T.uniform(V3()),nMen=T.uniform(0,'uint'),PL=Array.from({length:5},V4),KA=Array.from({length:MAXK},V4),KB=Array.from({length:MAXK},V4);
  const ka=T.uniformArray(KA,'vec4'),kb=T.uniformArray(KB,'vec4'),pl=T.uniformArray(PL,'vec4');
  const each=(v,ty,f)=>T.uniform(v,ty).onObjectUpdate(({object})=>f(object)),uBase=each(0,'uint',o=>o.userData.base||0),uLv=each(0,'float',o=>o.userData.lv||0),uF=each(1,'float',o=>o.userData.f||1);

  /* ---- where the numbers live ---- */
  let menA,listA,argA,args0,cull,recs,list,recT; const recU={value:null},LIST=262144;
  if(gpu){ menA=new THREE.StorageBufferAttribute(D,4); listA=new THREE.StorageBufferAttribute(new Uint32Array(LIST),1); args0=new Uint32Array((MAXK*SLOTS+1)*5); argA=new THREE.IndirectStorageBufferAttribute(new Uint32Array(args0.length),1); recs=T.storage(menA,'vec4',MAX*4).toReadOnly(); list=T.storage(listA,'uint',LIST).toReadOnly(); cull=program(); }
  else { recT=recU.value=new THREE.DataTexture(D,TW,MAX*4/TW,THREE.RGBAFormat,THREE.FloatType); recT.needsUpdate=true; }

  /* ---- what a shader sees of one man ---- */
  function read(){ if(gpu){ const id=list.element(uBase.add(T.instanceIndex)).mul(4).toVar(); return [0,1,2,3].map(k=>recs.element(id.add(k)).toVar()); }
    const id=T.int(T.attribute('aMan','float').add(.5)).toVar(),x=id.bitAnd(TW/4-1).mul(4).toVar(),y=id.shiftRight(8).toVar(); return [0,1,2,3].map(k=>SL.uni(recU,'sampler2D').t.load(T.ivec2(x.add(k),y)).toVar()); }
  const kindF=(r,i)=>r[0].xyz.add(T.vec3(0,1,0)).distance(eye).div(i);
  // For the detailed bodies: the names crowdMat's shader text uses.
  function whole(){ const r=read(),c=T.cos(r[1].xyz).toVar(),s=T.sin(r[1].xyz).toVar(),k=r[0].w,[cy,cp,cr]=[c.x,c.y,c.z],[sy,sp,sr]=[s.x,s.y,s.z]; // yaw * pitch * roll, scaled
    return {iA:r[2],iB:T.vec2(T.select(r[3].y.greaterThanEqual(0),r[3].y.add(10),r[3].x),r[1].w).toVar(),instanceMatrix:T.mat4(T.vec4(T.vec3(cy.mul(cr).add(sy.mul(sp).mul(sr)),cp.mul(sr),cy.mul(sp).mul(sr).sub(sy.mul(cr))).mul(k),0),T.vec4(T.vec3(sy.mul(sp).mul(cr).sub(cy.mul(sr)),cp.mul(cr),sy.mul(sr).add(cy.mul(sp).mul(cr))).mul(k),0),T.vec4(T.vec3(sy.mul(cp),sp.negate(),cy.mul(cp)).mul(k),0),T.vec4(r[0].xyz,1)).toVar()}; }
  whole.placed=true; // the matrix above is put to use
  // For the light bodies and standards. Fade: 1 whole, 0..1 coming in, below 0 going out.
  function slight(){ const r=read(),d=kindF(r,uF).toVar(),a=d.div(ring.z).sub(1).div(BAND),b=d.div(ring.w).sub(1).div(BAND).toVar(),fade=T.select(uLv.lessThan(2.5),T.float(1),T.select(uLv.greaterThan(3.5),b.clamp(.03,1),T.select(b.greaterThan(0),b.negate(),a.clamp(.03,1)))); return {iA:T.vec4(r[0].xyz,r[1].x),iB:T.vec4(r[3].y,r[1].w,r[0].w,fade).toVar(),iC:r[1].yz}; }
  // For the patch of shade: where, and how long it is (below 0: he lies down).
  function patch(){ const r=read(),f=ka.element(T.uint(r[3].z.add(.5))).x.greaterThan(1.1); return {iP:T.vec4(r[0].xyz,T.select(r[3].w.greaterThan(1.5),T.select(f,T.float(-.7),T.float(-.35)),T.select(f,T.float(1.5),T.float(1)))).toVar()}; }
  // One man on his own, drawn with the same material: his numbers sit in the attributes iA and iB of his geometry.
  const own=(n,ty,v)=>T.uniform(v,ty).onObjectUpdate(({object})=>{ v.fromArray(object.geometry.attributes[n].array); }),loneA=own('iA','vec4',V4()),loneB=own('iB','vec2',new THREE.Vector2()),loneM=T.uniform(new THREE.Matrix4()).onObjectUpdate(({object},n)=>{ n.value.fromArray(object.instanceMatrix.array); }),lone=()=>({iA:loneA,iB:loneB,instanceMatrix:loneM});

  /* ---- who is drawn where: WebGPU ---- */
  function program(){ const uBlob=T.uniform(0,'uint').onRenderUpdate(()=>total*SLOTS),counts=T.storage(argA,'uint',argA.count).toAtomic(),out=T.storage(listA,'uint',LIST),src=T.storage(menA,'vec4',MAX*4).toReadOnly(),put=(k,b,i)=>{ const at=T.atomicAdd(counts.element(k.mul(5).add(1)),T.uint(1)).toVar(); out.element(b.add(at)).assign(i); };
    return T.Fn(()=>{ const i=T.instanceIndex; T.If(i.greaterThanEqual(nMen),()=>{ T.Return(); }); const r3=src.element(i.mul(4).add(3)).toVar(); T.If(r3.w.lessThan(.5),()=>{ T.Return(); });
      const r0=src.element(i.mul(4)).toVar(),u=T.uint(r3.z.add(.5)).toVar(),A=ka.element(u).toVar(),B=kb.element(u).toVar(),c=r0.xyz.add(T.vec3(0,A.y.mul(r0.w),0)).toVar(),rad=A.z.mul(r0.w).toVar(),d=T.distance(r0.xyz.add(T.vec3(0,1,0)),eye).div(A.x).toVar(),k0=u.mul(SLOTS).toVar(),b0=T.uint(B.x).toVar(),n=T.uint(A.w).toVar(),last=T.uint(B.y).toVar(),seen=T.bool(true).toVar(),p=T.vec4(c,1).toVar();
      for(let j=0;j<5;j++) seen.assign(seen.and(T.dot(pl.element(j),p).greaterThan(rad.negate())));
      const near=T.select(r3.w.greaterThan(2.5),rest,T.float(1)).toVar(),lv=T.select(d.lessThan(ring.x.mul(near)),T.uint(0),T.select(d.lessThan(ring.y.mul(near)),T.uint(1),T.select(d.lessThan(ring.z),T.uint(2),T.select(d.lessThan(ring.w),T.uint(3),T.uint(4))))).min(last).toVar(),q=r0.xz.sub(sun.xy).abs().toVar(),shade=sun.z.greaterThan(.5).and(lv.lessThan(3)).and(q.x.lessThan(SUN)).and(q.y.lessThan(SUN)).toVar(); // true: he throws a real shadow
      T.If(seen,()=>{ put(k0.add(lv),b0.add(lv.mul(n)),i);
        T.If(last.equal(4).and(lv.equal(3).and(d.lessThan(ring.z.mul(1+BAND))).or(lv.equal(4).and(d.lessThan(ring.w.mul(1+BAND))))),()=>{ put(k0.add(lv).sub(1),b0.add(lv.sub(1).mul(n)),i); });
        T.If(B.z.greaterThan(.5).and(shade.not()),()=>{ put(T.uint(MAXK*SLOTS),uBlob,i); }); });
      T.If(B.z.greaterThan(.5).and(shade),()=>{ put(k0.add(LV),b0.add(n.mul(LV)),i); }); })().compute(MAX); }

  /* ---- who is drawn where: WebGL 2 ---- */
  let sh=false,sx=0,sz=0,ex=0,ey=0,ez=0,R=[0,0,0,0],still=1; const add=(q,i)=>{ if(q){ if(q.n>=q.list.length){ const b=new Float32Array(q.n*2); b.set(q.list); q.list=b; } q.list[q.n++]=i; } };
  function place(i,k,hidden){ if(gpu) return; const K=kinds[k],o=i*ST,x=D[o],y=D[o+1],z=D[o+2],d=Math.sqrt((x-ex)**2+(y+1-ey)**2+(z-ez)**2)/K.f,e=D[o+15]>2.5?still:1,lv=Math.min(K.last,d<R[0]*e?0:d<R[1]*e?1:d<R[2]?2:d<R[3]?3:4),shade=sh&&lv<3&&Math.abs(x-sx)<SUN&&Math.abs(z-sz)<SUN;
    if(!hidden){ add(K.m[lv],i); if(K.last===4&&(lv===3&&d<R[2]*(1+BAND)||lv===4&&d<R[3]*(1+BAND))) add(K.m[lv-1],i); if(K.blob&&!shade) add(blob,i); } if(K.blob&&shade) add(K.m[LV],i); }

  /* ---- kinds of soldier ---- */
  // A mesh made for one battle is kept for the next: its shaders are ready and its shape is already on the graphics processor.
  const kept=new Map();
  function mesh(src,mat,bind,lv,k){ const key=[src.uuid,mat.uuid,lv,bind===patch].join(),old=kept.get(key)?.pop(); if(old){ old.k=k; old.n=0; if(gpu){ args0[k*5]=old.tris; old.m.geometry.setIndirect(argA,k*20); } else old.m.visible=false; scene.add(old.m); draws.push(old); return old; }
    const g=gpu?new THREE.BufferGeometry():new THREE.InstancedBufferGeometry(); for(const a in src.attributes) g.setAttribute(a,src.attributes[a]); if(src.index) g.setIndex(src.index); const m=new THREE.Mesh(g,mat),q={m,k,lv,key,n:0,list:null,tris:src.index?src.index.count:src.attributes.position.count}; m.slBind=bind; m.frustumCulled=false; m.userData.lv=lv; if(gpu){ args0[k*5]=q.tris; g.setIndirect(argA,k*20); } else { q.list=new Float32Array(64); g.setAttribute('aMan',new THREE.InstancedBufferAttribute(q.list,1).setUsage(THREE.DynamicDrawUsage)); g.instanceCount=0; m.visible=false; } scene.add(m); draws.push(q); return q; }
  // near: the detailed bodies, finest first. light: the light ones. caster: the body that throws his shadow (default: the plainest detailed one).
  // n: how many to make room for (it grows by itself), f: how much further off than a man he is still drawn in detail, up and r: his middle and reach.
  function kind(name,{n=32,near,light,lightMat,caster,f=1,up=1,r=3,blob:b=0}){ if(name in ids) return ids[name]; const i=ids[name]=kinds.length; if(i>=MAXK) throw Error('too many kinds of soldier'); const K={name,n,f,up,r,blob:b,m:[],got:0,last:near?light?4:2:0}; kinds.push(K);
    if(near){ near.forEach((g,l)=>{ K.m[l]=mesh(g,crowdMat,whole,l,i*SLOTS+l); K.m[l].m.receiveShadow=true; }); if(light) light.forEach((g,l)=>{ K.m[l+3]=mesh(g,lightMat,slight,l+3,i*SLOTS+l+3); K.m[l+3].m.receiveShadow=true; }); const s=K.m[LV]=mesh(caster||near[2],crowdMat,whole,LV,i*SLOTS+LV); s.m.castShadow=true; s.m.layers.set(1); } // layer 1: only the sun's shadow camera looks at it
    else { K.m[0]=mesh(light[0],lightMat,slight,0,i*SLOTS); K.m[0].m.receiveShadow=true; } for(const q of K.m) if(q) q.m.userData.f=f; lay(); return i; }
  function blobs(g,mat){ blob=mesh(g,mat,patch,0,MAXK*SLOTS); blob.m.renderOrder=1; }
  // Gives every list its place.
  function lay(){ total=0; kinds.forEach((K,i)=>{ KA[i].set(K.f,K.up,K.r,K.n); KB[i].set(total*SLOTS,K.last,K.blob,0); K.m.forEach((q,l)=>{ if(q) q.m.userData.base=total*SLOTS+l*K.n; }); total+=K.n; }); if(blob) blob.m.userData.base=total*SLOTS; if(total*SLOTS+MAX>LIST) GPU.errors.push('the lists of men are full'); }
  function clear(){ for(const q of draws){ scene.remove(q.m); kept.has(q.key)?kept.get(q.key).push(q):kept.set(q.key,[q]); } draws=[]; kinds=[]; ids={}; blob=null; total=nLast=0; args0?.fill(0); D.fill(0); }

  /* ---- every picture ---- */
  const pm=new THREE.Matrix4(),fr=new THREE.Frustum();
  // R1..R4: where each body gives way to the next plainer one.
  // near: how much of the first two distances the dead get.
  function view(R1,R2,R3,R4,near=1){ R=[R1,R2,R3,R4]; rest.value=still=near; fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem); [0,1,2,3,5].forEach((p,i)=>{ const q=fr.planes[p]; PL[i].set(q.normal.x,q.normal.y,q.normal.z,q.constant); }); // the far plane (4) is left out
    eye.value.copy(camera.position); ({x:ex,y:ey,z:ez}=camera.position); ring.value.set(R1,R2,R3,R4); sh=renderer.shadowMap.enabled; sx=sunL.target.position.x; sz=sunL.target.position.z; sun.value.set(sx,sz,sh?1:0); for(const q of draws) q.n=0; }
  const room=n=>{ if(n>MAX) GPU.errors.push('more men than there is room for'); return D; };
  // Makes n records visible to the graphics processor and, on WebGPU, sorts them into their lists there.
  const tally=new Uint32Array(MAXK); function send(n){ n=Math.min(n,MAX); tally.fill(0); for(let i=0,o=14;i<n;i++,o+=ST) if(D[o+1]>0) tally[D[o]]++; let grow=false; kinds.forEach((K,i)=>{ if(tally[i]>K.n){ K.n=Math.ceil(tally[i]*1.4); grow=true; } }); if(grow) lay();
    if(gpu){ nMen.value=n; if(n){ menA.clearUpdateRanges(); menA.addUpdateRange(0,n*ST); menA.needsUpdate=true; } argA.array.set(args0); argA.needsUpdate=true; cull.count=Math.max(1,n); renderer.compute(cull); return; }
    const rows=Math.ceil(n/(TW/4)); if(rows) GPU.texRows(recT,D.subarray(0,rows*TW*4),0,rows); nLast=n;
    for(const q of draws){ const g=q.m.geometry; q.m.visible=q.n>0; g.instanceCount=q.n; if(!q.n) continue; let a=g.attributes.aMan; if(a.array!==q.list){ a=new THREE.InstancedBufferAttribute(q.list,1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aMan',a); } a.clearUpdateRanges(); a.addUpdateRange(0,q.n); a.needsUpdate=true; } }
  // Takes the records from other memory: a Float32Array of MAX*16 numbers over it. Call it again whenever that memory has moved.
  function use(view){ if(view.length<MAX*ST) throw Error('room for '+MAX+' records is needed'); D=view; if(gpu) menA.array=view; else recT.image.data=view; }
  // Where the man whose record starts at o stands, as a matrix.
  const mt=new Float32Array(16); function matrix(o){ const k=D[o+3],cy=Math.cos(D[o+4]),sy=Math.sin(D[o+4]),cp=Math.cos(D[o+5]),sp=Math.sin(D[o+5]),cr=Math.cos(D[o+6]),sr=Math.sin(D[o+6]); mt[0]=k*(cy*cr+sy*sp*sr); mt[1]=k*cp*sr; mt[2]=k*(-sy*cr+cy*sp*sr); mt[4]=k*(-cy*sr+sy*sp*cr); mt[5]=k*cp*cr; mt[6]=k*(sy*sr+cy*sp*cr); mt[8]=k*sy*cp; mt[9]=-k*sp; mt[10]=k*cy*cp; mt[12]=D[o]; mt[13]=D[o+1]; mt[14]=D[o+2]; mt[15]=1; return mt; }
  return {ST,MAX,matrix,gpu,kind,blobs,clear,view,room,place,send,use,lone,id:n=>ids[n],get data(){ return D; },get draws(){ return draws; },get kinds(){ return kinds; },args:()=>argA&&renderer.getArrayBufferAsync(argA).then(b=>new Uint32Array(b))};
})();
