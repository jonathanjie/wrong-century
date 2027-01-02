// The men close to you, in full detail. Shapes and pictures come from tools/men and are fetched one age at a time, after the menu and only on
// high and medium. Until they have arrived the bodies from units.js and gear.js are drawn, and after that only the two finest of them are replaced.
const HIRES=(()=>{
  const AGE={}; for(const[a,l]of Object.entries({A:'hoplite legionary phalangite celt african cavalry pcommander',B:'persian immortal parcher',C:'huscarl norman narcher knight longbow manatarms english ncommander',D:'russian french guard cuirassier fcommander'})) for(const u of l.split(' ')) AGE[u]=a;
  const able=()=>gfx!=='low'&&!COARSE&&typeof DecompressionStream!=='undefined',ages={},built={},jobs=[]; let skin=null,mail=null,probe=null,done=0;
  const dot=(r,g,b)=>{ const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1); t.needsUpdate=true; return t; },DOT=[dot(120,110,100),dot(128,128,255),dot(255,200,0)]; DOT[0].encoding=THREE.sRGBEncoding;
  // An ordinary material with three pictures. The only thing added is the pose of the body, and a tint from man to man worked out per corner.
  function material(){ const m=new THREE.MeshStandardMaterial({vertexColors:true,envMapIntensity:.85,roughness:1,metalness:1,map:DOT[0],normalMap:DOT[1],roughnessMap:DOT[2],metalnessMap:DOT[2]});
    m.onBeforeCompile=s=>{ s.uniforms.tRag=RAGT; s.vertexShader=POSE+'\n'+s.vertexShader.replace('#include <beginnormal_vertex>','vec3 pP=position; pose(pP); vec3 objectNormal=normal; { float c=cos(pAng),q=sin(pAng); objectNormal.yz=vec2(normal.y*c-normal.z*q,normal.y*q+normal.z*c); if(dot(pN,pN)>.5) objectNormal=pN; }')
      .replace('#include <begin_vertex>',`vec3 transformed=pP;
#ifdef USE_INSTANCING
        if(aP.z>16.5&&abs(floor(fract(iB.y*3.313)*aW.x)-aW.y)>.5) transformed=vec3(0.); // one of several heads
#endif`)
      .replace('#include <color_vertex>',`#include <color_vertex>
#ifdef USE_INSTANCING
        { float s=fract(iB.y),dy=floor(iB.y); vec3 f=fract(s*vec3(5.3,9.1,23.7));
          if(aP.z>15.5){ float t=fract(s*3.7); vColor.rgb*=mix(vec3(1.06,1.02,.99),vec3(.76,.66,.58),t*t); }
          else if(aP.z>14.5){ float a=(fract(s*31.7)-.5)*dy*.5,c=cos(a),q=sin(a)*.57735,g=dot(vColor.rgb,vec3(.33333))*(1.-c); vColor.rgb=max(vec3(.005),vColor.rgb*c+g+q*(vColor.gbr-vColor.brg)); vColor.rgb=mix(vColor.rgb,dot(vColor.rgb,vec3(.3,.59,.11))*vec3(1.16,1.,.8),.30*f.x*f.x)*mix(.78,1.14,f.y); }
          else vColor.rgb*=mix(.86,1.1,f.y);
          vColor.rgb*=mix(vec3(1.),vec3(.60,.48,.34),smoothstep(.55,.0,position.y-aP.y+.25*fract(s*17.))*(.35+.6*f.z)); }
#endif`); }; return m; }
  const unpack=async s=>{ const b=atob(s),a=new Uint8Array(b.length); for(let i=0;i<a.length;i++) a[i]=b.charCodeAt(i); return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); };
  const script=f=>new Promise((y,n)=>{ const e=document.createElement('script'); e.src=f; e.onload=y; e.onerror=n; document.head.append(e); });
  const picture=(f,srgb,rep)=>new Promise((y,n)=>new THREE.TextureLoader().load('assets/'+f+'.webp',t=>{ if(srgb) t.encoding=THREE.sRGBEncoding; if(rep) t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=AN; y(t); },undefined,n));
  const task=f=>new Promise((y,n)=>jobs.push(()=>{ try{ y(f()); }catch(e){ n(e); } })); // one piece of work per frame
  async function dress(m,name,rep){ const t=await Promise.all(['c','n','r'].map((k,i)=>picture('men_'+name+'_'+k,!i,rep))); for(const q of t) await task(()=>renderer.initTexture(q)); m.map=t[0]; m.normalMap=t[1]; m.roughnessMap=m.metalnessMap=t[2]; return m; }
  function fetchAge(a){ return ages[a]??=(async()=>{ skin??=dress(material(),'S'); mail??=dress(material(),'mail',true); const[S,M,K]=await Promise.all([skin,mail,dress(material(),a),script('assets/men_'+a+'.js')]),J=window.MEN[a],buf=await unpack(J.z); J.z=null; return{J,buf,mats:[K,M,S]}; })(); }
  const lin=new THREE.Color();
  function build(u,A,lv){ // lv 0: finest
    const{J,buf}=A,U=J.units[u],n=U.parts.length,base=UNITS[u].horse?HORSE.back-.86:0,old=UNITS[u].horse?HORDE.weld(u,2-lv):null,heads=U.parts.filter(p=>p[0].startsWith('man_')).length; let N=0,X=[0,0,0],first=-1; const list=U.parts.map(([name,c],i)=>{ const h=J.parts[name][lv],[ao,f,nf]=U.ao[lv*n+i],o=N; N+=h.n; return{name,c,h,ao,f,nf,o}; });
    let hi=null,keep=[]; if(old){ const b=old.attributes.aB.array,ix=old.index.array,map=new Map(); hi=[]; for(let i=0;i<ix.length;i+=3) if(b[ix[i]*3]>15.5) for(let j=0;j<3;j++){ let k=map.get(ix[i+j]); if(k===undefined){ k=keep.length; map.set(ix[i+j],k); keep.push(ix[i+j]); } hi.push(N+k); } N+=keep.length; }
    const P=new Float32Array(N*3),Nn=new Float32Array(N*3),C=new Float32Array(N*3),aP=new Float32Array(N*3),aW=new Float32Array(N*3),T=new Float32Array(N*2),aB=new Float32Array(N*3),F=[[],[],[]]; let hd=0;
    for(const{name,c,h,ao,f,nf,o}of list){ const p=new Uint16Array(buf,h.P,h.n*3),q=new Int8Array(buf,h.N,h.n*3),t=new Uint16Array(buf,h.T,h.n*2),w=new Int8Array(buf,h.W,h.n*3),b=new Uint8Array(buf,h.B,h.n*3),k=new Uint8Array(buf,h.K,h.n),s=new Uint8Array(buf,h.S,h.n),a=new Uint8Array(buf,ao,h.n),ix=new Uint16Array(buf,f,nf*3),man=name.startsWith('man_'),sk=man||name.startsWith('limbs_'),col={}; if(man) hd++;
      for(let i=0;i<h.n;i++){ const j=o+i,m=s[i]>>4,sl=s[i]&15; let e=col[sl]; if(!e){ if(sk) e=lin.setHex(U.skin).convertSRGBToLinear().toArray(); else if(c[sl]!==undefined){ e=lin.setHex(c[sl]).convertSRGBToLinear().toArray(); const g=e[0]*.3+e[1]*.59+e[2]*.11; e=e.map(v=>(v+(g-v)*.22)/.5); } else e=[1,1,1]; col[sl]=e; }
        const l=a[i]/255; for(let d=0;d<3;d++){ P[j*3+d]=h.lo[d]+p[i*3+d]/65535*h.sc; Nn[j*3+d]=q[i*3+d]/127; C[j*3+d]=e[d]*l; aW[j*3+d]=w[i*3+d]/127; } P[j*3+1]+=base; aB[j*3]=b[i*3]; aB[j*3+1]=b[i*3+1]; aB[j*3+2]=b[i*3+2]/255;
        if(h.tile){ T[j*2]=t[i*2]/4096-(m?4:0); T[j*2+1]=t[i*2+1]/4096-(m?4:0); } else { T[j*2]=t[i*2]/65535; T[j*2+1]=t[i*2+1]/65535; }
        aP[j*3]=k[i]; aP[j*3+1]=base; aP[j*3+2]=man?17:sk?16:sl===1||sl===3||sl===4?15:14; if(man){ aW[j*3]=heads; aW[j*3+1]=hd-1; aW[j*3+2]=0; } }
      for(let i=0;i<nf*3;i+=3){ const g=sk?2:s[ix[i]]>>4?1:0; F[g].push(o+ix[i],o+ix[i+1],o+ix[i+2]); } }
    const r=new THREE.BufferGeometry(),set=(k,a,n)=>{ if(old){ const s=old.attributes[k].array,o=N-keep.length; for(let i=0;i<keep.length;i++) for(let d=0;d<n;d++) a[(o+i)*n+d]=s[keep[i]*n+d]; } r.setAttribute(k,new THREE.BufferAttribute(a,n)); }; set('position',P,3); set('normal',Nn,3); set('color',C,3); set('aP',aP,3); set('aW',aW,3); set('uv',T,2); set('aB',aB,3);
    const all=[...F,hi||[]],ix=new(N<65536?Uint16Array:Uint32Array)(all.reduce((s,a)=>s+a.length,0)); let o=0; all.forEach((a,g)=>{ if(!a.length) return; ix.set(a,o); r.addGroup(o,a.length,g); o+=a.length; }); r.setIndex(new THREE.BufferAttribute(ix,1)); r.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.2,0),4); r.tri=o/3; r.mats=[...A.mats,crowdMat]; return r; }
  // Puts the finished body into a list of men that is already being drawn. Places, poses and shadows stay as they are.
  function swap(m,g){ const o=m.geometry,r=new THREE.BufferGeometry(); for(const k in g.attributes) r.setAttribute(k,g.attributes[k]); r.setAttribute('iA',o.attributes.iA); r.setAttribute('iB',o.attributes.iB); r.setIndex(g.index); for(const q of g.groups) r.addGroup(q.start,q.count,q.materialIndex); r.boundingSphere=g.boundingSphere; r.tri=g.tri; m.geometry=r; m.material=g.mats; m.userData.hires=true; done++; }
  const plan=()=>gfx==='high'?[0,1]:[1]; // medium draws its nearest men with the second body
  async function want(u,near){ const a=AGE[u]; if(!a||!able()) return; try{ const A=await fetchAge(a); for(const[i,lv]of plan().entries()){ const g=built[u+lv]??=await task(()=>build(u,A,lv)); await task(()=>{ if(near[i].parent) swap(near[i],g); }); } }catch(e){ console.warn('detailed soldiers not loaded',u,e); } }
  function tick(){ const f=jobs.shift(); if(f) f(); }
  // A speck that is never seen, so that the shader is ready before a battle starts.
  function ready(){ if(probe||!able()) return; const g=new THREE.BufferGeometry(); for(const[k,n]of[['position',3],['normal',3],['color',3],['aP',3],['aW',3],['uv',2],['aB',3]]) g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(3*n),n)); g.setAttribute('iA',new THREE.InstancedBufferAttribute(new Float32Array(4),4)); g.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array(2),2)); probe=new THREE.InstancedMesh(g,material(),1); probe.receiveShadow=true; probe.frustumCulled=false; probe.visible=false; scene.add(probe); }
  return{want,tick,ready,build,get left(){ return jobs.length; },get done(){ return done; },ages,AGE};
})();
