// Night: a moonlit sky with stars, fire light that falls on everything, what blocks light and sight, and night vision.
// Loads after look.js and before game.js. Battles fought by day are not affected: fire light is off unless FIRE.on is set.

/* ---------- what stands in the way of light and eyes ---------- */
// The tops of walls, tents, baskets and banks on a half-metre grid. Guards look through it, fires throw shadows with it.
const SHADE=(()=>{ const N=512,C=.5,top=new Float32Array(N*N); let cx=0,cz=50;
  const at=(x,z)=>{ const i=Math.floor((x-cx)/C)+N/2,j=Math.floor((z-cz)/C)+N/2; return i<0||j<0||i>=N||j>=N?-99:top[j*N+i]; };
  function put(x,z,r,h){ const a=Math.max(0,Math.floor((x-r-cx)/C)+N/2),b=Math.min(N-1,Math.floor((x+r-cx)/C)+N/2),c=Math.max(0,Math.floor((z-r-cz)/C)+N/2),d=Math.min(N-1,Math.floor((z+r-cz)/C)+N/2); for(let j=c;j<=d;j++) for(let i=a;i<=b;i++){ const ex=(i+.5-N/2)*C+cx-x,ez=(j+.5-N/2)*C+cz-z; if(ex*ex+ez*ez<=(r+.15)*(r+.15)) top[j*N+i]=Math.max(top[j*N+i],h); } }
  function build(x,z){ cx=x; cz=z; top.fill(-99); for(const o of T.solid||[]){ if(o.gone) continue; if(o.k==='drum') put(o.x,o.z,o.r,o.y+o.h/2); else if(o.k==='rock'){ const s=rockSize[o.m]; if(s) put(o.x,o.z,s.r*o.s*.8,o.y+s.h*o.s*.9); } else put(o.x,o.z,(o.x2+o.z2)/2,o.y+o.y2); } }
  // Is the straight line from a to b free? Nothing within `skip` metres of either end counts.
  function clear(ax,ay,az,bx,by,bz,skip=.7){ const dx=bx-ax,dy=by-ay,dz=bz-az,L=Math.hypot(dx,dz),n=Math.ceil(L/.55),s=skip/(L||1); for(let i=1;i<n;i++){ const t=i/n; if(t<s||t>1-s) continue; const x=ax+dx*t,z=az+dz*t,y=ay+dy*t; if(at(x,z)>y||H(x,z)>y+.05) return false; } return true; }
  return {build,clear,at,put,N,C,get cx(){ return cx; },get cz(){ return cz; }}; })();

/* ---------- fire light ---------- */
// Fires that stay put are added up once into a picture of the ground seen from above: how bright, and from where. Every material
// reads that picture, so thirty fires cost the same as one. Torches that move are passed along separately, the nearest few.
const FMAX=COARSE?3:6, FIRE=(()=>{
  const N=COARSE?256:512,S=256,C=S/N,E=new Float32Array(N*N*4),D=new Uint16Array(N*N*4),tex=new THREE.DataTexture(D,N,N,THREE.RGBAFormat,THREE.HalfFloatType); tex.minFilter=tex.magFilter=THREE.LinearFilter; tex.needsUpdate=true;
  const P0={x:0,y:0,z:0,w:50},TT=new Float32Array(FMAX*4),list=[],moving=[]; const half=THREE.DataUtils.toHalfFloat;
  const fall=d=>{ const w=clamp(1-d/17,0,1); return w*w/(1+d*d/5); };
  function lay(f){ const R=17,i0=Math.max(0,Math.floor((f.x-R-P0.z)/C)+N/2),i1=Math.min(N-1,Math.floor((f.x+R-P0.z)/C)+N/2),j0=Math.max(0,Math.floor((f.z-R-P0.w)/C)+N/2),j1=Math.min(N-1,Math.floor((f.z+R-P0.w)/C)+N/2);
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=(i+.5-N/2)*C+P0.z,z=(j+.5-N/2)*C+P0.w,dx=f.x-x,dz=f.z-z,d=Math.hypot(dx,dz); if(d>R) continue; let e=fall(d)*f.i; if(e<.002) continue; if(d>1.2&&!SHADE.clear(f.x,f.y+.25,f.z,x,H(x,z)+.5,z,.9)) e*=.12; const o=(j*N+i)*4; E[o]+=e; E[o+1]+=e*dx; E[o+2]+=e*dz; E[o+3]+=e*f.y; } }
  function send(){ for(let i=0;i<E.length;i++) D[i]=half(clamp(E[i],-6e4,6e4)); tex.needsUpdate=true; }
  function set(fires,x,z){ P0.z=x; P0.w=z; E.fill(0); list.length=0; for(const f of fires){ list.push(f); lay(f); } send(); }
  function add(f){ list.push(f); lay(f); send(); }
  // How bright the fires are at a place, for eyes as well as for the picture.
  function light(x,y,z){ let e=0; const i=Math.floor((x-P0.z)/C)+N/2,j=Math.floor((z-P0.w)/C)+N/2; if(i>=0&&j>=0&&i<N&&j<N) e=E[(j*N+i)*4]; for(const t of moving) if(t.on){ const d=Math.hypot(t.x-x,t.z-z); if(d<15&&(d<1.5||SHADE.clear(t.x,t.y,t.z,x,y+1,z,.8))) e+=fall(d)*t.i; } return e; }
  function frame(){ P0.y=U.t.value%1000; if(!P0.x) return; const c=camera.position; const near=moving.filter(t=>t.on).map(t=>[t,(t.x-c.x)**2+(t.z-c.z)**2]).sort((a,b)=>a[1]-b[1]); for(let i=0;i<FMAX;i++){ const t=near[i]?.[0]; TT[i*4]=t?t.x:0; TT[i*4+1]=t?t.y:0; TT[i*4+2]=t?t.z:0; TT[i*4+3]=t?t.i*(1-clamp((Math.sqrt(near[i][1])-60)/30,0,1)):0; } }
  return {set,add,light,frame,list,moving,tex,P0,TT,fall,get on(){ return P0.x>0; },set on(v){ P0.x=v?1:0; }}; })();
for(const k in THREE.ShaderLib) if(THREE.ShaderLib[k].uniforms?.fogColor) Object.assign(THREE.ShaderLib[k].uniforms,{wcF:{value:FIRE.P0},wcM:{value:[FIRE.tex]},wcT:{value:FIRE.TT}});
const FIRE_C='vec3(1.,.43,.13)',FIRE_K='5.2';
THREE.ShaderChunk.fog_pars_fragment=THREE.ShaderChunk.fog_pars_fragment.replace(/#endif\s*$/,` uniform vec4 wcF; uniform sampler2D wcM[1]; uniform vec4 wcT[${FMAX}];
 float fireFall(float d){ float w=clamp(1.-d/17.,0.,1.); return w*w/(1.+d*d/5.); }
 float fireWave(vec2 p){ float h=dot(floor(p*.5+.5),vec2(1.7,3.1)),t=wcF.y; return .88+.07*sin(t*9.+h)+.05*sin(t*17.3+h*2.)+.05*sin(t*5.1+h*3.); }
#endif`);
THREE.ShaderChunk.lights_fragment_end+=`
#if defined( USE_FOG ) && defined( RE_Direct )
 if(wcF.x>0.){ vec3 wp=vHz+cameraPosition; vec4 fm=texture2D(wcM[0],(wp.xz-wcF.zw)/256.+.5); IncidentLight fl; fl.visible=true;
  if(fm.r>.003){ vec3 L=vec3(fm.g/fm.r,fm.a/fm.r-wp.y,fm.b/fm.r); float q=dot(L.xz,L.xz)+1.; float k=q/(q+L.y*L.y*.6); vec3 c=${FIRE_C}*(fm.r*k*${FIRE_K}*fireWave(wp.xz+L.xz)); fl.direction=normalize((viewMatrix*vec4(L+vec3(0.,.35,0.),0.)).xyz); fl.color=c*3.1416; RE_Direct(fl,geometry,material,reflectedLight); reflectedLight.indirectDiffuse+=c*.24*material.diffuseColor; }
  for(int i=0;i<${FMAX};i++){ vec4 t=wcT[i]; if(t.w<=0.) continue; vec3 L=t.xyz-wp; float d=length(L); if(d>17.) continue; vec3 c=${FIRE_C}*(fireFall(d)*t.w*${FIRE_K}*fireWave(vec2(float(i)*5.,3.))); fl.direction=normalize((viewMatrix*vec4(L,0.)).xyz); fl.color=c*3.1416; RE_Direct(fl,geometry,material,reflectedLight); reflectedLight.indirectDiffuse+=c*.18*material.diffuseColor; } }
#endif
`;
// Smoke near a fire glows too.
Object.assign(pMat.uniforms,{wcF:{value:FIRE.P0},wcM:{value:[FIRE.tex]}}); pMat.vertexShader=pMat.vertexShader.replace('void main(){',`uniform vec4 wcF; uniform sampler2D wcM[1]; varying vec3 fg; void main(){ fg=wcF.x>0.?vec3(1.,.56,.28)*texture2D(wcM[0],(position.xz-wcF.zw)/256.+.5).r*1.3:vec3(0.);`);
pMat.fragmentShader=pMat.fragmentShader.replace('varying vec2 r;','varying vec2 r; varying vec3 fg;').replace('gl_FragColor=vec4(k,a);','k+=c.r>1.?vec3(0.):c.rgb*fg; gl_FragColor=vec4(k,a);');

/* ---------- flames ---------- */
// Every fire and torch is one card that turns to face you; the shader draws the flame and the glow round it.
const FLN=130,FLG=new THREE.InstancedBufferGeometry(); { const q=new THREE.PlaneGeometry(1,1); FLG.setIndex(q.index); FLG.setAttribute('position',q.attributes.position); FLG.setAttribute('uv',q.attributes.uv); }
const flA=new THREE.InstancedBufferAttribute(new Float32Array(FLN*4),4).setUsage(THREE.DynamicDrawUsage),flB=new THREE.InstancedBufferAttribute(new Float32Array(FLN*2),2).setUsage(THREE.DynamicDrawUsage); FLG.setAttribute('fA',flA); FLG.setAttribute('fB',flB); FLG.instanceCount=0;
const FLM=new THREE.Mesh(FLG,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uT:U.t,tN:{value:NT},fog:{value:0}},
  vertexShader:`attribute vec4 fA; attribute vec2 fB; varying vec2 u; varying vec3 s; void main(){ u=(uv-.5)*2.; s=vec3(fB.y,fB.x,0.); vec4 m=viewMatrix*vec4(fA.xyz,1.); float w=fA.w; s.z=length(m.xyz); m.xyz-=normalize(m.xyz)*min(w*.35,s.z*.3); m.xy+=position.xy*vec2(w*5.,w*5.); gl_Position=projectionMatrix*m; }`,
  fragmentShader:`varying vec2 u; varying vec3 s; uniform float uT; uniform sampler2D tN;
   void main(){ vec2 p=u*2.5; float gl=max(0.,1.-length(u)); gl*=gl*gl*.1*s.y; p.y+=.5; float y=clamp(p.y/1.55,0.,1.); vec2 q=vec2(p.x*.16+s.x,p.y*.13-uT*.42+s.x*7.); float n=texture2D(tN,q).g,n2=texture2D(tN,q*2.3+.3).g; p.x+=(n-.5)*.9*y; float w=.44*(1.-y*y*.9)*smoothstep(-.02,.2,y+.05); float f=smoothstep(0.,.34,w-abs(p.x)+(n2-.5)*.55*y+.03)*step(-.06,p.y)*smoothstep(1.,.72,y+(n-.5)*.5); f*=.75+.5*n2;
    vec3 c=mix(vec3(1.5,.24,.03),vec3(5.5,2.5,.7),clamp(f*1.5-y*.75,0.,1.))*f*s.y+vec3(1.,.4,.12)*gl*(.9+.2*n); gl_FragColor=vec4(c,clamp(f*.75,0.,1.));
    #include <tonemapping_fragment>
    #include <encodings_fragment>
   }`})); FLM.frustumCulled=false; FLM.renderOrder=4; FLM.visible=false; scene.add(FLM);
let flSm=0; function flames(dt){ FLM.visible=FIRE.on; if(!FIRE.on) return; let n=0; const c=camera.position,f=V(0,0,0); camera.getWorldDirection(f); const put=(x,y,z,s,k,id)=>{ if(n>=FLN) return; const ex=x-c.x,ez=z-c.z; if(ex*f.x+ez*f.z<-3) return; flA.setXYZW(n,x,y,z,s); flB.setXY(n++,k,id); };
  FIRE.list.forEach((q,i)=>{ if(q.s) put(q.x,q.y+q.s*.3,q.z,q.s,+q.g||1,i*.37%1); }); FIRE.moving.forEach((q,i)=>{ if(q.on){ const k=Math.max(1,Math.min(2.6,Math.hypot(q.x-c.x,q.z-c.z)/42)); put(q.x,q.y+.1,q.z,(q.s||.3)*k,1,i*.53%1); } }); FLG.instanceCount=n; flA.needsUpdate=flB.needsUpdate=true;
  if((flSm-=dt)<0){ flSm=gfx==='low'?.3:.12; const near=FIRE.list.filter(q=>q.s>.3&&(q.x-c.x)**2+(q.z-c.z)**2<4200); if(near.length){ const q=pick(near); puff(q.x+rnd(-.2,.2),q.y+q.s*1.3,q.z,rnd(-.1,.2),rnd(.9,1.7)*Math.sqrt(q.s),rnd(-.1,.1),{c:[.2,.19,.18],s:q.s*.55,gr:.55*Math.sqrt(q.s),l:rnd(3,5.5),a:.16,k:.25}); if(Math.random()<.6) for(let i=0;i<2;i++) puff(q.x+rnd(-.2,.2),q.y+.5,q.z+rnd(-.2,.2),rnd(-.4,.6),rnd(1.5,3.4),rnd(-.4,.4),{c:[7,2.2,.4],s:.03,l:rnd(.5,1.4),a:1,g:-.3,k:.5}); } } }

/* ---------- the sky at night ---------- */
SKIES.night={n:'Night',top:0x0a1222,hor:0x1a2536,sun:0xc6d0e4,si:.36,amb:.15,g1:0x2a2f22,g2:0x2a3138,fog:.0046,az:2.45,el:.62,tint:0xd8ccb0,grass:0x9fa88a,dark:1};
PAL.night=[[.055,.07,.045],[.15,.135,.09],.6,[.95,.95,.95],2.15,.9];
{ // the picture: a dark dome, paler towards the horizon and the moon, thin cloud, the Milky Way. Stars and moon are drawn apart, so that they stay sharp.
  const W=512,Hh=256,A=document.createElement('canvas'); A.width=W; A.height=Hh; const c=A.getContext('2d'),im=c.createImageData(W,Hh),n=NT.image.data,sm=(x,y,k)=>n[((y&255)*256+(x&255))*4+k]/255,mu=.68; const px=[];
  for(let y=0;y<Hh;y++) for(let x=0;x<W;x++){ const el=90-(y/Hh)*101.25,u=x/W,h=Math.exp(-Math.max(0,el)/16),dm=Math.hypot(((u-mu+1.5)%1-.5)*360*Math.cos(el*.01745),el-35.5),m=Math.exp(-dm/16)*.5+Math.exp(-dm/50)*.35,mw=Math.exp(-(((el-62-26*Math.sin(u*6.283+1))/9)**2)),e=1-Math.min(1,Math.abs(u-.5)*2)**8,cl0=sm(x/2+y*.3,y*1.6,0)*.6+sm(x,y*3,1)*.4,cl1=sm((x-W)/2+y*.3,y*1.6,0)*.6+sm(x,y*3,1)*.4,cl=clamp((cl0*e+cl1*(1-e)-.5)*3,0,1)*clamp(1-Math.abs(el-24)/34,0,1);
    const k=.55+1.25*h+m*1.6+mw*.3*sm(x,y*2,1)+cl*(.5+m*2.6); const o=(y*W+x)*4; im.data[o]=clamp(15*k+cl*7+h*9,0,255); im.data[o+1]=clamp(20*k+cl*7+h*9,0,255); im.data[o+2]=clamp(28*k+cl*6+h*8,0,255); im.data[o+3]=255; }
  c.putImageData(im,0,0); const t=new THREE.CanvasTexture(A); t.encoding=THREE.sRGBEncoding; t.wrapS=THREE.RepeatWrapping; lazy['sky_night.jpg']=t;
  // the same dome as light, in the form the other skies come in (shared exponent, 128 by 64)
  const b=new Uint8Array(128*64*4),d=im.data; let s=0; for(let y=0;y<64;y++) for(let x=0;x<128;x++){ const q=(Math.min(Hh-1,Math.floor(y/64*180/101.25*Hh))*W+x*4)*4,L=[0,1,2].map(j=>(d[q+j]/255)**2.2*9+(y<33?0:0)),m=Math.max(...L,1e-4),e=Math.ceil(Math.log2(m)),k=255/2**e; const o=(y*128+x)*4; for(let j=0;j<3;j++) b[o+j]=clamp(L[j]*k,0,255); b[o+3]=128+e; s+=y<33?(L[0]+L[1]+L[2])/3:0; } let str=''; for(let i=0;i<b.length;i++) str+=String.fromCharCode(b[i]); SKYDATA.night={u:mu,hz:[34,44,62],mean:s/(33*128),env:btoa(str)}; }
const STARS=(()=>{ const n=1700,p=[],a=[]; let s=7; const r=()=>(s=s*16807%2147483647)/2147483647; for(let i=0;i<n;i++){ const y=r()*.99+.01,t=r()*6.283,q=Math.sqrt(1-y*y); p.push(Math.cos(t)*q,y,Math.sin(t)*q); a.push(Math.pow(r(),5)*.95+.12,r()); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('aS',new THREE.Float32BufferAttribute(a,2));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:U.t,px:{value:1}},vertexShader:'attribute vec2 aS; uniform float uT,px; varying vec3 c; void main(){ vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; float e=smoothstep(.02,.3,position.y); c=mix(vec3(1.,.9,.78),vec3(.78,.87,1.),aS.y)*aS.x*e*(.85+.15*sin(uT*(2.+aS.y*3.)+aS.y*90.)*(1.3-position.y)); gl_PointSize=(1.3+aS.x*1.7)*px; }',fragmentShader:'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*smoothstep(1.,.2,d),1.); }'})); m.frustumCulled=false; m.renderOrder=-.5; m.visible=false; scene.add(m);
  const C=document.createElement('canvas'); C.width=C.height=128; const x=C.getContext('2d'); { const id=x.createImageData(128,128); for(let j=0;j<128;j++) for(let i=0;i<128;i++){ const u=(i-63.5)/56,v=(j-63.5)/56,d=u*u+v*v,o=(j*128+i)*4; if(d>1.1) continue; const z=Math.sqrt(Math.max(0,1-d)),lit=clamp((u*-.62+v*.2+z*.75)*3+.45,0,1),mare=NT.image.data[((((v*40+90)|0)&255)*256+(((u*40+40)|0)&255))*4]/255,k=(.62+.55*mare)*lit; id.data[o]=clamp(k*238,0,255); id.data[o+1]=clamp(k*236,0,255); id.data[o+2]=clamp(k*222,0,255); id.data[o+3]=clamp((1-d)*14,0,1)*255*(.15+.85*lit); } x.putImageData(id,0,0); }
  const mt=new THREE.CanvasTexture(C); const M=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:mt},k:{value:1}},vertexShader:'varying vec2 u; void main(){ u=uv; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',fragmentShader:'varying vec2 u; uniform sampler2D map; uniform float k; void main(){ vec4 c=texture2D(map,u); gl_FragColor=vec4(c.rgb*k,c.a); }'})); M.frustumCulled=false; M.renderOrder=-.4; M.visible=false; scene.add(M); return {m,M}; })();
{ // the moon hangs where the light comes from
  const s=SKIES.night,d=V(Math.sin(s.az)*Math.cos(s.el),Math.sin(s.el),Math.cos(s.az)*Math.cos(s.el)),g=STARS.M.geometry,q=new THREE.Quaternion().setFromUnitVectors(V(0,0,-1),d); g.scale(.046,.046,1).applyQuaternion(q).translate(d.x,d.y,d.z); }

/* ---------- night vision ---------- */
// White phosphor: everything is brightened many times over, so moonlight is plenty and a camp fire is blinding.
const NV={on:0,k:0,charge:1,glare:0}; let expoK=1;
GRADE.uniforms.nv={value:0}; GRADE.uniforms.gl={value:0}; GRADE.fragmentShader=GRADE.fragmentShader.replace('uniform float ao,','uniform float nv,gl,ao,').replace('gl_FragColor=vec4(k,1.);',`if(nv>.01){ float y=dot(k,vec3(.25,.6,.15)); y=pow(y,.82); float g1=fract(sin(dot(floor(u/px*.5)+floor(fract(t)*97.),vec2(12.9898,78.233)))*43758.5453); y+=(g1-.5)*.16*(1.1-y); y+=gl*(.5-.35*r*2.); vec3 q=mix(vec3(.02,.07,.06),vec3(.78,1.,.9),clamp(y,0.,1.)); float e=length((u-.5)*vec2(px.y/px.x,1.)); q*=smoothstep(.72,.5,e/max(1.,px.y/px.x*.62)); k=mix(k,q,nv); } k+=(fract(sin(dot(u*px,vec2(12.99,78.2))+t)*43758.5)-.5)/140.; gl_FragColor=vec4(k,1.);`);
// The glow pass keeps eight bits a colour, which shows as coloured bands in a dark sky. Here it gets sixteen, with the same ceiling, so nothing else changes.
function fineBloom(){ bloom.fine=true; for(const t of[bloom.renderTargetBright,...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical]){ t.dispose(); t.texture.type=THREE.HalfFloatType; } const m=bloom.materialHighPassFilter; m.fragmentShader=m.fragmentShader.replace(/gl_FragColor\s*=\s*([^;]+);/,'gl_FragColor=min($1,vec4(1.));'); m.needsUpdate=true; }
let nvCss=''; function nightFrame(dt){ const dark=!!SKIES[battle.sky]?.dark; FIRE.on=dark&&!!battle.land; STARS.m.visible=STARS.M.visible=!!SKIES[battle.sky]?.dark&&!nightFrame.dawn; STARS.m.material.uniforms.px.value=renderer.getPixelRatio(); FIRE.frame(); flames(dt);
  NV.k=clamp(NV.k+(NV.on?dt*5:-dt*8),0,1); if(NV.on){ NV.charge=Math.max(0,NV.charge-dt/110); if(!NV.charge) NV.on=0; } else NV.charge=Math.min(1,NV.charge+dt/240);
  // a fire in view washes the tube out
  let g=0; if(NV.k>0){ const c=camera.position,f=V(0,0,0); camera.getWorldDirection(f); for(const L of[FIRE.list,FIRE.moving]) for(const q of L){ if(q.on===false||!q.s) continue; const x=q.x-c.x,y=q.y+.3-c.y,z=q.z-c.z,d=Math.hypot(x,y,z); if(d>45) continue; const a=(x*f.x+y*f.y+z*f.z)/(d||1); if(a>.8&&SHADE.clear(c.x,c.y,c.z,q.x,q.y+.6,q.z,.8)) g+=(a-.8)*5*q.i*9/(d*d+8); } } NV.glare=lerp(NV.glare,Math.min(.75,g),1-Math.exp(-dt*7));
  if(dark&&bloom&&!bloom.fine) fineBloom(); expoK=1+NV.k*NV.k*(composer?7:3.6); const X=EXPO*expoK; if(grade){ grade.uniforms.nv.value=NV.k; grade.uniforms.gl.value=NV.glare; } if(bloom){ bloom.strength=.32+(dark?.12:0)+NV.k*.5; bloom.threshold=1-NV.k*.72; } renderer.toneMappingExposure=X;
  const css=!composer&&NV.k>.5?`grayscale(1) sepia(.35) hue-rotate(95deg) contrast(1.1) brightness(${(1+NV.glare*.5).toFixed(2)})`:''; if(css!==nvCss){ nvCss=css; renderer.domElement.style.filter=css; } document.body.classList.toggle('nv',!composer&&NV.k>.5); return X; }
