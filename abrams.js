// The M1 Abrams you drive. Made by tools/abrams.py; fetched only once the tank is chosen, the plain old one stands in until it is ready.
// One skinned mesh: every moving piece (turret, barrel, guns, aerials, wheels, arms, sprockets) is a bone that hangs in tank.g or tank.tur. The shoes of the tracks are instances.
const ABRAMS=(()=>{
  const X=1.42,WZ=[2.28,1.42,.68,-.06,-.8,-1.54,-2.28],WY=.43,RB=.3485,IDLER=[3.05,.74,RB],SPROCKET=[-3.08,.76,.34],SHOES=74; // where things hang: same numbers as POS in tools/abrams_model.py
  const FILES=['hi','mid','lo'],level=()=>gfx==='high'?0:gfx==='medium'?1:2,I4=new THREE.Matrix4();
  let on=-1,busy=false,failed=0,mat=null,matS=null,big=false,skel=null,bone=null,body=null,shoe=null,shade=null,shadeShoe=null,under=null; const got={};
  const sus=new Float32Array(14),run=[0,0],roll=[0,0],rock={p:0,pv:0,r:0,rv:0},whip={x:0,z:0,vx:0,vz:0}; let sp0=0,body0=null,rc0=0,mag0=0,kick=0,lean=0,smoke=0;
  const script=u=>new Promise((ok,no)=>{ const e=document.createElement('script'); e.src='assets/'+u; e.async=true; e.onload=()=>{ e.remove(); ok(); }; e.onerror=no; document.head.append(e); });
  const picture=(f,srgb)=>new Promise((ok,no)=>new THREE.TextureLoader().load('assets/'+f,t=>{ if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=AN; ok(t); },undefined,no));
  const breathe=()=>new Promise(r=>setTimeout(r,30));
  async function part(k){ if(got[k]) return got[k]; await script('abrams_'+FILES[k]+'.js'); const d=window.ABRAMS_M[FILES[k]]; await breathe(); got[k]=assemble(d); delete window.ABRAMS_M[FILES[k]]; return got[k]; }
  async function load(k){ busy=true; try{
      const fineMaps=k<2&&!COARSE; if(!mat||fineMaps&&!big){ const s=fineMaps?'':'_s',[c,n,o]=await Promise.all([picture('abrams_c'+s+'.webp',1),picture('abrams_n'+s+'.webp'),picture('abrams_o'+s+'.webp')]); for(const t of[c,n,o]){ renderer.initTexture(t); await breathe(); } const maps={map:c,normalMap:n,roughnessMap:o,metalnessMap:o,aoMap:o};
        if(!mat){ mat=new THREE.MeshStandardMaterial({...maps,metalness:1,roughness:1,envMapIntensity:.9}); matS=mat.clone(); /* skinned and instanced meshes each keep their own shader, or three.js would look it up anew twice a frame */ }
        else { const old=[mat.map,mat.normalMap,mat.aoMap]; for(const m of[mat,matS]){ Object.assign(m,maps); m.needsUpdate=true; } old.forEach(t=>t.dispose()); } /* begun on low, now on a higher level */ big=fineMaps; }
      const plain=await part(2),fine=await part(k); wear(k,fine,plain); }
    catch(e){ failed=performance.now(); } busy=false; }
  const unpack=d=>{ const u=(b,T)=>new T(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer); return {p:Float32Array.from(u(d.p,Int16Array),v=>v/32767*d.s),q:Float32Array.from(u(d.q,Int8Array),v=>v/127),u:Float32Array.from(u(d.u,Uint16Array),v=>v/65535),i:u(d.i,d.w===4?Uint32Array:Uint16Array),b:u(d.b,Uint8Array)}; };
  // bones: 0 hull 1 turret 2 mantlet 3 barrel 4 heavy gun 5 its barrel 6 loader's gun 7 mudflaps 8-10 left aerial 11-13 right aerial, then 16 wheels (two last: idlers), 14 arms, 2 sprockets; left before right
  const W0=14,A0=W0+16,S0=A0+14,BN=S0+2;
  function assemble(D){ const d={}; for(const k in D) d[k]=unpack(D[k]); const L=[[d.body,-1,1]]; for(let j=0;j<3;j++) for(const s of[0,1]) L.push([d['ant'+j],8+j+s*3,1]);
    for(let i=0;i<16;i++) L.push([d.wheel,W0+i,i%2?-1:1]); for(let i=0;i<14;i++) L.push([d.arm,A0+i,i%2?-1:1]); for(const s of[0,1]) L.push([d.sprocket,S0+s,s?-1:1]);
    let n=0,m=0; for(const[a]of L){ n+=a.p.length/3; m+=a.i.length; } const p=new Float32Array(n*3),q=new Float32Array(n*3),u=new Float32Array(n*2),si=new Uint8Array(n*4),w=new Uint8Array(n*4),ix=new Uint32Array(m); let v=0,t=0;
    for(const[a,b,s]of L){ const c=a.p.length/3; p.set(a.p,v*3); q.set(a.q,v*3); u.set(a.u,v*2); for(let i=0;i<c;i++){ const o=v+i; if(s<0){ p[o*3]*=-1; q[o*3]*=-1; } si[o*4]=b<0?a.b[i]:b; w[o*4]=255; } for(let i=0;i<a.i.length;i+=3){ ix[t+i]=a.i[i]+v; ix[t+i+1]=a.i[i+(s<0?2:1)]+v; ix[t+i+2]=a.i[i+(s<0?1:2)]+v; } v+=c; t+=a.i.length; }
    const g=new THREE.BufferGeometry(),uv=new THREE.BufferAttribute(u,2); g.setAttribute('position',new THREE.BufferAttribute(p,3)); g.setAttribute('normal',new THREE.BufferAttribute(q,3)); g.setAttribute('uv',uv);  g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(w,4,true)); g.setIndex(new THREE.BufferAttribute(ix,1)); g.boundingSphere=new THREE.Sphere(V(0,1.8,.6),7.5);
    const a=d.link,l=new THREE.BufferGeometry(),lu=new THREE.BufferAttribute(a.u,2); l.setAttribute('position',new THREE.BufferAttribute(a.p,3)); l.setAttribute('normal',new THREE.BufferAttribute(a.q,3)); l.setAttribute('uv',lu);  l.setIndex(new THREE.BufferAttribute(a.i,1)); return {g,l}; }
  function skeleton(){ const at=(par,x,y,z,o='YXZ')=>{ const b=new THREE.Object3D(); b.position.set(x,y,z); b.rotation.order=o; par.add(b); return b; },T=tank.tur,g=tank.g; bone=[g,T,at(T,0,.4,1.6),at(T,0,.4,1.6),at(T,-.56,1.05,.05),null,at(T,1,1.05,-.1),at(g,0,1.22,-3.74)]; bone[5]=at(bone[4],0,0,0); bone[6].rotation.y=.42;
    for(const s of[1,-1]){ let b=T; for(let j=0;j<3;j++) bone.push(b=at(b,j?0:s*1.03,j?.85:.8,j?0:-2.42)); }
    for(let i=0;i<16;i++){ const s=i%2?-1:1,k=i>>1; bone.push(k<7?at(g,s*X,WY,WZ[k]):at(g,s*X,IDLER[1],IDLER[0])); } for(let i=0;i<14;i++) bone.push(at(g,(i%2?-1:1)*1.06,.635,WZ[i>>1]+.375)); for(const s of[1,-1]) bone.push(at(g,s*X,SPROCKET[1],SPROCKET[0]));
    skel=new THREE.Skeleton(bone,bone.map(()=>I4.clone())); const tip=new THREE.Object3D(); tip.position.set(0,-.01,1.25); bone[5].add(tip); tank.tip=tip; }
  function wear(k,fine,plain){
    if(!bone){ skeleton(); const none=new THREE.MeshBasicMaterial({visible:false}); for(const o of[tank.hull,tank.tur,tank.gun]){ o.geometry.dispose(); o.geometry=new THREE.BufferGeometry(); o.geometry.boundingSphere=new THREE.Sphere(); o.material=none; o.castShadow=false; } } // the stand-in leaves
    if(!body){
      // Both bodies read the same skeleton. Layer 1 belongs to the shadow
      // cameras, which only need the simpler hull and track shoes.
      const pair=geometry=>{
        const hull=new THREE.SkinnedMesh(geometry.g,mat);
        hull.bind(skel,I4);
        const tracks=new THREE.InstancedMesh(geometry.l,matS,SHOES*2);
        hull.frustumCulled=tracks.frustumCulled=false;
        tank.g.add(hull,tracks);
        return [hull,tracks];
      };
      [body,shoe]=pair(fine);
      [shade,shadeShoe]=pair(plain);
      body.receiveShadow=shoe.receiveShadow=true;
      shadeShoe.instanceMatrix=shoe.instanceMatrix;
      for(const proxy of [shade,shadeShoe]){
        proxy.layers.set(1);
        proxy.castShadow=true;
      }
    }
    // The soft contact patch stores its fade in the fourth colour channel.
    if(!under){ const g=new THREE.PlaneGeometry(5.6,10.4,UW-1,UL-1).rotateX(-1.5708),p=g.attributes.position,c=new Float32Array(p.count*4),e=(v,a,b)=>clamp((a-Math.abs(v))/(a-b),0,1); for(let i=0;i<p.count;i++) c[i*4+3]=.72*e(p.getX(i),2.8,1.2)*e(p.getZ(i),5.2,3.1); g.setAttribute('color',new THREE.BufferAttribute(c,4)); g.deleteAttribute('normal'); g.deleteAttribute('uv'); under=new THREE.Mesh(g,new THREE.MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8})); under.frustumCulled=false; under.userData.at=p.array.slice(); tank.g.add(under); }
    under.visible=k===2; // no sun shadows on low: a soft dark patch, draped over the ground, so that it stands there
    body.geometry=fine.g; shoe.geometry=fine.l; on=k; for(const m of[mat,matS]){ m.aoMapIntensity=k===2?.5:1; m.envMapIntensity=k===2?1.7:.9; } pose(0,1); }
  /* ---------- tracks ---------- */
  // A belt round sprocket, idler and the seven wheels, in the plane of the track: [z, y] with z forward. It runs forward along the top.
  const seg=new Float64Array(64*8),mx=new THREE.Matrix4(); let used=0; const UW=7,UL=11,iv=new THREE.Matrix4();
  function belt(side){ const C=[SPROCKET,IDLER]; for(let i=0;i<7;i++) C.push([WZ[i],WY+sus[i*2+side],RB]); const n=C.length,nz=[],ny=[]; let k=0,L=0;
    for(let i=0;i<n;i++){ const a=C[i],b=C[(i+1)%n],dz=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dz,dy),s=(a[2]-b[2])/l,c=Math.sqrt(1-s*s),uz=dz/l,uy=dy/l; nz.push(-uy*c+uz*s); ny.push(uz*c+uy*s); }
    const put=(t,...v)=>{ seg[k*8]=L; seg[k*8+1]=t; for(let i=0;i<6;i++) seg[k*8+2+i]=v[i]||0; k++; };
    for(let i=0;i<n;i++){ const a=C[i],b=C[(i+1)%n],j=(i+n-1)%n,a0=Math.atan2(ny[j],nz[j]),a1=Math.atan2(ny[i],nz[i]); let d=((a0-a1)%6.28319+6.28319)%6.28319; if(d>3.5) d=0; if(d){ put(1,a[0],a[1],a[2],a0); L+=d*a[2]; } const z0=a[0]+nz[i]*a[2],y0=a[1]+ny[i]*a[2],z1=b[0]+nz[i]*b[2],y1=b[1]+ny[i]*b[2],l=Math.hypot(z1-z0,y1-y0); put(0,z0,y0,(z1-z0)/l,(y1-y0)/l,nz[i],ny[i]); if(!i) top=[L+.15,L+l-.15]; L+=l; }
    const step=L/SHOES,ph=((run[side]/step)%1+1)%1; let q=0; for(let i=0;i<SHOES;i++){ const s=(i+ph)*step; if(s>top[0]&&s<top[1]) continue; while(q<k-1&&seg[(q+1)*8]<=s) q++; const o=q*8,t=s-seg[o]; let z,y,Nz,Ny; if(seg[o+1]){ const a=seg[o+5]-t/seg[o+4]; Nz=Math.cos(a); Ny=Math.sin(a); z=seg[o+2]+Nz*seg[o+4]; y=seg[o+3]+Ny*seg[o+4]; } else { z=seg[o+2]+seg[o+4]*t; y=seg[o+3]+seg[o+5]*t; Nz=seg[o+6]; Ny=seg[o+7]; } // the run under the skirts is never seen
      mx.set(1,0,0,side?-X:X,0,-Ny,Nz,y,0,-Nz,-Ny,z,0,0,0,1); mx.toArray(shoe.instanceMatrix.array,used++*16); } }
  let top=[0,0];
  /* ---------- every frame ---------- */
  function pose(dt,still){ const g=tank.g,head=g.rotation.y,play=mode==='play'&&!still,sp=play?P.sp||0:0,e=(r)=>1-Math.exp(-dt*r),wrap=a=>((a+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;
    // hull: lies along the slope sideways too, squats and dives, is thrown back by its own gun
    const cb=Math.cos(head),sb=Math.sin(head),side=Math.atan((H(P.x+cb*1.42,P.z-sb*1.42)-H(P.x-cb*1.42,P.z+sb*1.42))/2.84); lean=still?side:lean+(side-lean)*e(9);
    const ac=dt?clamp((sp-sp0)/dt,-9,9):0; sp0=sp; if((tank.rc||0)>rc0+.3){ rock.pv-=Math.cos(P.tur)*.42; rock.rv-=Math.sin(P.tur)*.5; if(play) blast(); } rc0=tank.rc||0;
    const h=Math.min(dt,.034); rock.pv+=(-ac*.0035-rock.p)*95*h-rock.pv*7*h; rock.p+=rock.pv*h; rock.rv+=-rock.r*110*h-rock.rv*7*h; rock.r+=rock.rv*h; g.rotation.x+=rock.p; g.rotation.z=lean+rock.r; g.updateMatrix(); const m=g.matrix.elements;
    // running gear
    const turn=body0===null||!dt?0:clamp(wrap(head-body0),-.2,.2); body0=head; for(const s of[0,1]){ const d=sp*dt+(s?1:-1)*turn*X; run[s]+=d; roll[s]+=d/RB; bone[S0+s].rotation.x=run[s]/.3397; bone[W0+14+s].rotation.x=roll[s]; }
    for(let i=0;i<14;i++){ const x=i%2?-X:X,z=WZ[i>>1],wx=m[0]*x+m[8]*z+m[12],wy=m[1]*x+m[9]*z+m[13],wz=m[2]*x+m[10]*z+m[14],d=clamp(H(wx,wz)-wy+.01,-.12,.15); sus[i]=still?d:sus[i]+(d-sus[i])*e(20); const w=bone[W0+i],a=bone[A0+i]; w.position.y=WY+sus[i]; w.rotation.x=roll[i%2]; a.rotation.x=sus[i]/.375; }
    used=0; belt(0); belt(1); GPU.instances(shoe,used); shadeShoe.count=used; bone[7].rotation.x=Math.abs(sp)*.016+Math.sin(time*19)*.004*Math.abs(sp);
    if(under&&under.visible){ const a=under.userData.at,p=under.geometry.attributes.position; iv.copy(g.matrix).invert(); for(let i=0;i<p.count;i++){ at.set(a[i*3],0,a[i*3+2]).applyMatrix4(g.matrix); at.y=H(at.x,at.z)+.04; at.applyMatrix4(iv); p.setXYZ(i,at.x,at.y,at.z); } p.needsUpdate=true; }
    // guns: the barrel slides back in its mantlet, the heavy machine gun looks where you look
    bone[2].rotation.x=bone[3].rotation.x=tank.gun.rotation.x; bone[3].position.z=1.6-(tank.rc||0)*.36; const M=bone[4]; if(play&&P.mag<mag0) kick=1; mag0=P.mag||0; kick*=Math.exp(-dt*26); const my=play?clamp(wrap(P.yaw-P.body-P.tur),-.6,.6):.12,mp=play?-clamp(P.pitch+.02+g.rotation.x*Math.cos(P.tur),-.22,.7):-.05; M.rotation.y=still?my:M.rotation.y+(my-M.rotation.y)*e(16); M.rotation.x=(still?mp:M.userData.p+(mp-M.userData.p)*e(16)); M.userData.p=M.rotation.x; M.rotation.x-=kick*.012; M.position.z=.05-kick*.015; bone[5].position.z=-kick*.045;
    // aerials lag behind every start, stop, turn and shot, and shiver in the wind
    const w=whip,fx=-ac*Math.cos(P.tur)*.035-rock.pv*.5+Math.sin(time*2.1)*.02+Math.sin(time*5.3)*.008-Math.abs(sp)*.004*Math.cos(P.tur),fz=(turn/(dt||1))*.10+rock.rv*.3+Math.sin(time*1.7+2)*.02+Math.sin(time*6.1)*.007; w.vx+=((fx-w.x)*70-w.vx*2.6)*h; w.vz+=((fz-w.z)*70-w.vz*2.6)*h; w.x=clamp(w.x+w.vx*h,-.3,.3); w.z=clamp(w.z+w.vz*h,-.3,.3); for(let i=0;i<6;i++){ const b=bone[8+i],j=i%3,k=[.25,.42,.5][j]*(i>2?.93:1); b.rotation.x=w.x*k; b.rotation.z=w.z*k; }
    if(play&&dt) trail(dt,sp,turn/dt);
    if(dt) exhaust(dt,play?Math.max(0,ac)*.12+Math.abs(sp)/12:0);
    if(mat){ const s=battle&&battle.sky,wet=s==='rain'?1:0; for(const m of[mat,matS]){ m.roughness=wet?.62:1; m.color.setScalar(wet?.8:1); } } }
  // hot, thin gas from the turbine: pale and quick, darker when it pulls away
  const at=V(0,0,0); function exhaust(dt,load){ load=Math.min(load,1); smoke+=dt*(gfx==='low'?7:gfx==='medium'?13:20); while(smoke>1){ smoke--; at.set(rnd(-.8,.8),1.34+rnd(-.12,.12),-3.95); tank.g.localToWorld(at); const v=rnd(1.5,2.8)*(1+load),sb=Math.sin(tank.g.rotation.y),cb=Math.cos(tank.g.rotation.y),k=.47-.2*load; puff(at.x,at.y,at.z,-sb*v+rnd(-.3,.3),rnd(.3,.8),-cb*v+rnd(-.3,.3),{c:[k,k*.97,k*.93],s:rnd(.22,.4),gr:rnd(.9,1.5),l:rnd(.5,1.1),a:.035+.10*load*Math.random(),k:1.1}); } }
  // dust and clods off the back of each track, more from the one that runs faster
  let dirt=[0,0]; function trail(dt,sp,turn){ const wet=battle.sky==='rain',q=gfx==='low'?.6:gfx==='medium'?.7:1; for(const s of[0,1]){ const v=sp+(s?1:-1)*turn*X,a=Math.abs(v); if(a<.6){ dirt[s]=0; continue; } dirt[s]+=dt*Math.min(a,10)*2.6*q; while(dirt[s]>1){ dirt[s]--; const back=v>0?-1:1,clod=wet||Math.random()<.3; at.set((s?-X:X)+rnd(-.25,.25),clod?.45:.2,back*rnd(3.1,3.6)); tank.g.localToWorld(at); const sb=Math.sin(P.body)*back,cb=Math.cos(P.body)*back,c=DUST(),l=(c[0]+c[1]+c[2])/3; for(let i=0;i<3;i++) c[i]=Math.min(.9,lerp(c[i],l,.3)*(clod?1:1.3)); // dry dust in the air is paler than the soil
      if(clod) puff(at.x,at.y,at.z,sb*rnd(.5,2.5)+rnd(-.5,.5),rnd(1,2.6),cb*rnd(.5,2.5)+rnd(-.5,.5),{c:[c[0]*.45,c[1]*.42,c[2]*.38],s:rnd(.05,.12),gr:.1,l:rnd(.35,.6),a:.8,k:.4}); else puff(at.x,at.y,at.z,sb*rnd(.2,1)+rnd(-.4,.4),rnd(.25,.8),cb*rnd(.2,1)+rnd(-.4,.4),{c,s:rnd(.5,1),gr:rnd(1.1,2),l:rnd(1.1,2.3),a:.2+.02*Math.min(a,10),k:1.2}); } } }
  // the real muzzle is a little short of the point the shot starts from: fire there as well, and dust shaken off the whole machine
  function blast(){ bone[3].localToWorld(at.set(0,-.1,4.8)); const x=at.x,y=at.y,z=at.z; if(!sighted()) flashAt(x,y,z,rnd(3.6,4.8),.09,6); const q=gfx==='low'?.4:1; bone[3].getWorldDirection(at); for(let i=9*q|0;i>=0;i--) puff(x,y,z,at.x*rnd(1,9)+rnd(-3,3),rnd(-1,2),at.z*rnd(1,9)+rnd(-3,3),{c:i<4?[9,4.5,1.3]:[.42,.39,.35],s:rnd(.35,1),gr:3.4,l:i<4?.13:rnd(.5,1.3),a:i<4?.8:.5,k:4}); for(let i=0;i<12*q;i++){ at.set(rnd(-1.6,1.6),rnd(1.5,2.6),rnd(-3.4,3.2)); tank.g.localToWorld(at); puff(at.x,at.y,at.z,rnd(-.6,.6),rnd(.1,.7),rnd(-.6,.6),{c:DUST(),s:rnd(.2,.5),gr:.8,l:rnd(.6,1.4),a:.13,k:2}); } }
  return {get ready(){ return on>=0&&on===level(); },get on(){ return on; },get parts(){ return {body,shoe,shade,shadeShoe,bone,mat}; },
    step(dt){ const k=level(); if(on!==k&&!busy&&(seen>=pend||mode==='play')&&(!failed||performance.now()-failed>20000)) load(k); if(on>=0) pose(dt,false); }}; })();
