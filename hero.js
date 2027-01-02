/* ---------- the man on the title screen ---------- */
// One modelled man for each foot kit (built by tools/hero), fetched apart from the battle so that the menu never waits for him.
// He breathes, shifts his weight, looks about and blinks. He has a soft key and a rim of light of his own, painted into the sky he reflects,
// so no lamp is added to the scene and nothing else changes colour.
const HERO=(()=>{
  const KIT={marine:1,gunner:1,sniper:1}, men={}, small=()=>COARSE||gfx==='low', bin=(s,T)=>new T(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
  // The field material places instanced soldiers itself. Here the native material
  // applies both the skeleton and the eyelid morph before lighting the skin.
  // On low he is printed like everything else there: see CustomToneMapping in look.js.
  const develop=new SL.Run(SL.read(FILM,{},{}),()=>{}).shared('develop');
  const print=develop(TSL.output.rgb.mul(SL.uni(GPU.expo,'float')),TSL.float(1.14)).toVar();
  const pale=TSL.mix(TSL.vec3(print.dot(TSL.vec3(.3,.59,.11))),print,.88);
  const direct=TSL.vec4(TSL.sRGBTransferOETF(pale.pow(2.2)),TSL.output.a);
  let env=null,lit='';
  function mats(veil){
    const surface=()=>new THREE.MeshStandardNodeMaterial({roughness:1,metalness:1});
    // A shine on the lashes reads as pale paint on the lids.
    const lash=new THREE.MeshLambertNodeMaterial({color:0x8a8a8a,transparent:true,depthWrite:false,alphaTest:.02,side:THREE.DoubleSide});
    const body=surface();
    body.side=THREE.DoubleSide;
    body.shadowSide=THREE.BackSide;
    const M={body,skin:surface(),lash};
    if(veil){
      // Thin sacking lets the light through: both faces of a strip are lit as its
      // outer one, the far side a little darker.
      const m=M.veil=surface();
      m.side=THREE.DoubleSide;
      m.shadowSide=THREE.BackSide;
      m.normalNode=TSL.normalViewGeometry;
      m.colorNode=TSL.materialColor.mul(TSL.select(TSL.frontFacing,1,.72));
    }
    return M;
  }
  function geo(g,o,n,plain){ const b=new THREE.BufferGeometry(),q=bin(g.p,plain?Int16Array:Uint16Array),p=new Float32Array(q.length); for(let i=0;i<q.length;i++) p[i]=plain?q[i]*1e-6:q[i]*n+o[i%3]; b.setAttribute('position',new THREE.BufferAttribute(p,3)); b.setAttribute('normal',new THREE.BufferAttribute(bin(g.q,Int8Array),3,true)); const u=new THREE.BufferAttribute(bin(g.u,Uint16Array),2,true); b.setAttribute('uv',u);
    if(!plain){ const w=bin(g.w,Uint8Array),n=w.length/2,I=new Uint8Array(n*4),W=new Uint8Array(n*4); for(let i=0;i<n;i++){ I[i*4]=w[i*2]>>3; I[i*4+1]=w[i*2]&7; W[i*4]=w[i*2+1]; W[i*4+1]=255-w[i*2+1]; } b.setAttribute('skinIndex',new THREE.BufferAttribute(I,4)); b.setAttribute('skinWeight',new THREE.BufferAttribute(W,4,true)); } b.setIndex(new THREE.BufferAttribute(bin(g.i,g.wide?Uint32Array:Uint16Array),1)); return b; }
  function build(kit,D,tex){
    const G=new THREE.Group(),M=mats(D.veil),B={},at=D.at; for(const m of[M.body,M.skin,...M.veil?[M.veil]:[]]) m.onBeforeCompile=q=>{ q.fragmentShader='#define LG_OWN\n'+q.fragmentShader; }; /* he keeps the light painted for him */ M.lash.map=tex.hc; for(const k of['c','n','r']) { const m=k==='c'?'map':k==='n'?'normalMap':'r'; for(const [a,t] of[[M.body,tex[k]],[M.skin,tex['h'+k]],...M.veil&&k!=='n'?[[M.veil,tex[k]]]:[]]) if(m==='r') a.aoMap=a.roughnessMap=a.metalnessMap=t; else a[m]=t; }
    const bone=(n,p,up)=>{ const b=B[n]=new THREE.Bone(); b.userData.at=p; b.position.set(p[0]-(up?up.userData.at[0]:0),p[1]-(up?up.userData.at[1]:0),p[2]-(up?up.userData.at[2]:0)); b.userData.p=b.position.clone(); (up||G).add(b); return b; };
    bone('feet',[0,0,0]); bone('hips',at.hips,B.feet); bone('chest',at.chest,B.hips); bone('head',at.head,B.chest); bone('gun',at.gun,B.chest); G.updateMatrixWorld(true); const sk=new THREE.Skeleton([B.feet,B.hips,B.chest,B.head,B.gun]);
    const gb=geo(D.body,D.o,D.s),gh=geo(D.head,D.o,D.s),gv=D.veil&&geo(D.veil,D.o,D.s), /* the sniper's strips, threads and hairs */ n=gh.attributes.position.count,mi=bin(D.head.mi,Uint16Array),md=bin(D.head.md,Int16Array),mo=new Float32Array(n*3); for(let i=0;i<mi.length;i++) for(let c=0;c<3;c++) mo[mi[i]*3+c]=md[i*3+c]*1e-5; gh.morphAttributes.position=[new THREE.BufferAttribute(mo,3)]; gh.morphTargetsRelative=true; gh.addGroup(0,D.head.skin,0); gh.addGroup(D.head.skin,gh.index.count-D.head.skin,1);
    const mb=new THREE.SkinnedMesh(gb,M.body),mh=new THREE.SkinnedMesh(gh,[M.skin,M.lash]); for(const m of gv?[mb,mh,new THREE.SkinnedMesh(gv,M.veil)]:[mb,mh]){ m.frustumCulled=false; m.castShadow=true; G.add(m); m.bind(sk,new THREE.Matrix4()); }
    const eyes=D.eyes.map(e=>{ const m=new THREE.Mesh(geo(e,0,0,1),M.skin); m.position.set(e.c[0]-at.head[0],e.c[1]-at.head[1],e.c[2]-at.head[2]); m.frustumCulled=false; B.head.add(m); return m; });
    G.visible=false; return men[kit]={G,B,M,mh,eyes,tex,gb,gh,gv,state:{blink:2,next:1.5,to:[0,0],eye:[0,0],head:[0,0],ex:0,ey:0,hx:0,hy:0,b:0}};
  }
  // fetched once per kit; until he is there nobody stands in his place. What fails to arrive is asked for once more; if he never comes the place stays empty
  const again=f=>f().catch(()=>new Promise(r=>setTimeout(r,1200)).then(f)), load1=kit=>new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='assets/hero_'+kit+'.js'; s.onload=()=>window.HEROES?.[kit]?ok(window.HEROES[kit]):no(); s.onerror=no; document.head.append(s); });
  const pic=(f,srgb,most)=>new Promise((ok,no)=>new THREE.TextureLoader().load('assets/'+f,t=>{ if(t.image.width>most){ const c=document.createElement('canvas'); c.width=c.height=most; c.getContext('2d').drawImage(t.image,0,0,most,most); t.image=c; } if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=AN; ok(t); },undefined,no));
  function load(kit){ if(men[kit]) return; men[kit]={wait:1}; const a=small()?1024:2048,h=small()?512:1024,names=['c','n','r','hc','hn','hr']; Promise.all([again(()=>load1(kit)),...names.map(n=>again(()=>pic('hero_'+kit+'_'+n+'.webp',n==='c'||n==='hc',n[0]==='h'&&n.length>1?h:a)))]).then(([D,...t])=>{ const tex={}; names.forEach((n,i)=>tex[n]=t[i]); delete window.HEROES[kit]; build(kit,D,tex); lit=''; },()=>{ men[kit]={bad:1}; }); }
  // ---- light: the battle's own sky, with a soft key on his face and a rim behind him, as strong as this sky needs
  function light(h){ const raw=skyRaw;
    const W=128,H2=64,f=new Float32Array(W*H2*4),yaw=P.yaw,s=SKIES[battle.sky],D=sunL.userData.d,dir=(a,e)=>V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)),face=dir(yaw+.25,.05);
    const L=(r,g,b)=>.3*r+.59*g+.11*b; let E=0; // light that the sky alone throws on the face
    const dirAt=(x,y,W,H2)=>{ const a=(x+.5)/W*6.28318,e=((y+.5)/H2-.5)*Math.PI; return [-Math.cos(a)*Math.cos(e),Math.sin(e),-Math.sin(a)*Math.cos(e)]; }; // the way three.js reads such a picture
    for(let y=0;y<64;y++) for(let x=0;x<128;x++){ const d=dirAt(x,y,128,64),c=d[0]*face.x+d[1]*face.y+d[2]*face.z; if(c>0){ const o=(y*128+x)*4; E+=c*Math.cos(((y+.5)/64-.5)*Math.PI)*L(raw[o],raw[o+1],raw[o+2]); } } E*=(6.28318/128)*(Math.PI/64)/Math.PI;
    // his face gets a set amount of light in every battle: what sky and sun leave open comes from a broad key beside the camera and a fill on the other cheek
    const sc=sunL.color,sun=Math.max(0,D.dot(face))*sunL.intensity*L(sc.r,sc.g,sc.b), want=HERO.want/EXPO, need=Math.max(want*.45,want-E-sun), tone=Math.min(1,Math.pow(want*1.5/(need+E+sun),.75));
    const rt=Math.sqrt(tone),warm=new THREE.Color(1,.93,.84).lerp(sc,.25),cool=scene.fog.color.clone(); { const q=Math.max(cool.r,cool.g,cool.b,1e-3); cool.multiplyScalar(1/q).lerp(new THREE.Color(.86,.93,1),.5); }
    const spot=(d,l,w,a)=>1-THREE.MathUtils.smoothstep(Math.acos(Math.min(1,d[0]*l.x+d[1]*l.y+d[2]*l.z)),w*a,w);
    const gain=(l,w)=>{ let g=0; for(let y=0;y<64;y++) for(let x=0;x<128;x++){ const d=dirAt(x,y,128,64),c=d[0]*face.x+d[1]*face.y+d[2]*face.z; if(c>0) g+=c*spot(d,l,w,.35)*Math.cos(((y+.5)/64-.5)*Math.PI); } return g*(6.28318/128)*(Math.PI/64)/Math.PI; };
    const kd=dir(yaw+.85,.55),fd=dir(yaw-.30,.10),lamps=[[kd,.85,need*.78/gain(kd,.85),warm,.35],[fd,1,need*.22/gain(fd,1),warm.clone().lerp(cool,.5),.35],[dir(yaw+2.6,.42),.30,want*7/rt,cool,.55],[dir(yaw-2,.5),.26,want*8/rt,cool,.55]];
    for(let y=0;y<H2;y++) for(let x=0;x<W;x++){ const o=(y*W+x)*4,q=o,d=dirAt(x,y,W,H2); let r=raw[q],g=raw[q+1],b=raw[q+2]; for(const[l,w,i,c,a]of lamps){ const k=i*spot(d,l,w,a); r+=k*c.r; g+=k*c.g; b+=k*c.b; } f[o]=r; f[o+1]=g; f[o+2]=b; f[o+3]=1; }
    // Keep one environment for all three men. The renderer filters the half-float
    // image for different surface roughnesses when its contents change.
    if(!env){
      env=new THREE.DataTexture(new Uint16Array(f.length),W,H2,THREE.RGBAFormat,THREE.HalfFloatType);
      env.mapping=THREE.EquirectangularReflectionMapping;
      env.magFilter=env.minFilter=THREE.LinearFilter;
    }
    for(let i=0;i<f.length;i++) env.image.data[i]=THREE.DataUtils.toHalfFloat(f[i]);
    env.needsUpdate=env.needsPMREMUpdate=true;
    HERO.seen={E,sun,want,need,tone};
    for(const m of [h.M.body,h.M.skin,h.M.veil]){
      if(!m) continue;
      m.envMap=env;
      m.color.setScalar(tone);
    }
    // Low quality bypasses the full-screen film pass.
    const output=GPU.direct?direct:null;
    for(const m of Object.values(h.M)){
      if(m.outputNode===output) continue;
      m.outputNode=output;
      m.needsUpdate=true;
    }
  }
  const ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
  function live(h,dt){ const s=h.state,B=h.B,t=time,b=Math.sin(t*1.35),b1=.5+.5*b,b2=b1*b1*(3-2*b1)-.5;
    // weight and breath
    const w=Math.sin(t*.31)+.4*Math.sin(t*.73+1); B.hips.position.copy(B.hips.userData.p); B.hips.position.x+=w*.0045; B.hips.position.z+=.003*Math.sin(t*.43+2); B.hips.rotation.set(0,w*.006,-w*.004); B.chest.position.copy(B.chest.userData.p); B.chest.position.y+=b2*.0035; B.chest.rotation.set(-b2*.016,s.hx*.10-w*.005+.01*Math.sin(t*.21),w*.004); B.gun.position.copy(B.gun.userData.p); B.gun.position.y+=b2*.0028; B.gun.position.z+=b2*.0032; B.gun.rotation.set(.006*Math.sin(t*.9+1),.005*Math.sin(t*.57),0);
    // where he looks: mostly ahead, now and then to one side; the eyes go first and the head follows
    if((s.next-=dt)<0){ const aside=Math.random()<.42&&!s.aside; s.aside=aside; s.next=aside?1.3+Math.random()*1.6:3.5+Math.random()*4.5; s.to=aside?[(Math.random()<.5?-1:1)*(.22+Math.random()*.22),(Math.random()-.4)*.10]:[(Math.random()-.5)*.10,(Math.random()-.5)*.04]; s.lag=.16; if(Math.random()<.5) s.blink=Math.min(s.blink,.02); }
    const M=MENU.mouse(); if(M){ if(!M.length){ s.to=[0,0]; s.next=.8; } else s.to=M; s.lag=0; s.next=Math.max(s.next,.8); } // your pointer has his attention
    if((s.lag-=dt)<0){ s.hx=ease(s.hx,s.to[0]*.72,3.6,dt); s.hy=ease(s.hy,s.to[1]*.7,3.6,dt); } s.ex=ease(s.ex,s.to[0],26,dt); s.ey=ease(s.ey,s.to[1],26,dt); B.head.rotation.set(-s.hy+b2*.010+.006*Math.sin(t*.67),s.hx+.012*Math.sin(t*.37+.5),.008*Math.sin(t*.29),'YXZ'); for(const e of h.eyes) e.rotation.set(-clamp(s.ey-s.hy,-.2,.2)+HERO.eye[1],clamp(s.ex-s.hx,-.38,.38)+HERO.eye[0],0,'YXZ');
    if((s.blink-=dt)<-.20) s.blink=Math.random()<.14?.12:2.2+Math.random()*3.6; const q=-s.blink; h.mh.morphTargetInfluences[0]=q<=0?HERO.lid:Math.max(HERO.lid,.9*(q<.07?q/.07:Math.max(0,1-(q-.07)/.13))); }
  return { men,want:1.35,eye:[0,0],lid:.065,seen:null, has:k=>!!men[k]?.G, kit:k=>!!KIT[k], bad:k=>!!men[k]?.bad,
    // Called for every picture.
    step(dt){
      const k0=kitId,on=mode==='menu'&&KIT[k0];
      for(const k in men) if(men[k].G) men[k].G.visible=!!on&&k===k0;
      if(!on) return;
      if(!men[k0]&&seen<pend&&performance.now()<6000) return; // the field comes first
      load(k0);
      const h=men[k0];
      if(!h.G) return;
      if(!h.G.parent) scene.add(h.G);
      const key=battle.sky+gfx+k0+P.yaw+EXPO+GPU.direct;
      if(lit!==key){ light(h); lit=key; }
      h.G.position.set(P.x,P.y,P.z);
      h.G.rotation.y=P.yaw+MENU.spin;
      live(h,dt);
    },
    // The deployment warm-up draws hidden objects too. Detach menu models
    // so it cannot upload their textures again during a battle.
    rest(){
      for(const h of Object.values(men)){
        if(!h.G) continue;
        h.G.visible=false;
        h.G.removeFromParent();
        for(const t of Object.values(h.tex)) t.dispose();
        for(const eye of h.eyes) eye.geometry.dispose();
        h.gb.dispose();
        h.gh.dispose();
        h.gv?.dispose();
      }
    }
  };
})();
