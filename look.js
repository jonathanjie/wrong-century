// The overall picture: film tone curve, haze, ground, grass, tree lines, far hills, and everything a battle leaves on the field.
// Loads after world.js and takes over the materials declared there.

/* ---------- noise picture ---------- */
// One small tiling picture replaces most of the noise the shaders would otherwise compute.
// r = soft clouds, g = finer clouds, b and a = slope of g.
const NT=(()=>{ const n=256,hash=(x,y,s)=>{ let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,2147483647)|0; h=Math.imul(h^h>>>13,1274126177); return ((h^h>>>16)>>>0)/4294967296; };
  const fbm=(per,oct,seed)=>{ const o=new Float32Array(n*n); let a=1; for(let k=0;k<oct;k++,per*=2,a*=.52){ const c=n/per; for(let y=0;y<n;y++){ const v=y/c,j=v|0; let fy=v-j; fy=fy*fy*(3-2*fy); const j1=(j+1)%per; for(let x=0;x<n;x++){ const u=x/c,i=u|0; let fx=u-i; fx=fx*fx*(3-2*fx); const i1=(i+1)%per,s=seed+k,p=hash(i,j,s),q=hash(i,j1,s); o[y*n+x]+=a*(p+(hash(i1,j,s)-p)*fx+((q+(hash(i1,j1,s)-q)*fx)-(p+(hash(i1,j,s)-p)*fx))*fy); } } }
    let m=0,sd=0; for(const v of o) m+=v; m/=o.length; for(const v of o) sd+=(v-m)**2; sd=Math.sqrt(sd/o.length); return o.map(v=>clamp(.5+(v-m)/sd*.19,0,1)); };
  const A=fbm(4,6,1),B=fbm(8,5,40),d=new Uint8Array(n*n*4); for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const i=y*n+x; d[i*4]=A[i]*255; d[i*4+1]=B[i]*255; d[i*4+2]=clamp(.5+(B[y*n+(x+1)%n]-B[y*n+(x+n-1)%n])*3,0,1)*255; d[i*4+3]=clamp(.5+(B[(y+1)%n*n+x]-B[(y+n-1)%n*n+x])*3,0,1)*255; }
  const t=new THREE.DataTexture(d,n,n); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=AN; t.needsUpdate=true; return t; })();

/* ---------- film ---------- */
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/,FILM+'\nvec3 CustomToneMapping(vec3 c){ c=develop(c*toneMappingExposure,1.14); return pow(mix(vec3(dot(c,vec3(.3,.59,.11))),c,.88),vec3(2.2)); }');

/* ---------- contact shade ---------- */
// How closed-in each point is, at half size: r = light let in, g = depth. The film pass smooths it, so the sampling pattern never shows.
let aoRT=null,aoQ=null;
function aoPass(width,height){
  if(!aoRT){
    aoRT=new THREE.RenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
    aoQ=new THREE.FullScreenQuad(new THREE.ShaderMaterial({
      depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{
        tZ:{value:null,depth:true},px:{value:new THREE.Vector2()},pj:{value:new THREE.Vector2()},
        lgS1:LGU.lgS1,lgM1:LGU.lgM1,lgR:{value:new THREE.Matrix3()},cam:{value:new THREE.Vector3()},
        shaft:{value:0},dns:{value:0}
      },
      vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:`uniform sampler2D tZ; uniform vec2 px,pj; uniform highp sampler2DShadow lgS1; uniform mat4 lgM1; uniform mat3 lgR; uniform vec3 cam; uniform float shaft,dns; float lz(vec2 p){ float d=texture2D(tZ,p).r; return .04*900./(900.-d*(900.-.04)); } vec3 vp(vec2 p){ float z=lz(p); return vec3((p*2.-1.)*pj*z,-z); }
  // ten steps out to 46 m: sunlit dust adds light, shade takes some away
  float air(vec3 P){ if(shaft<.5) return 0.; vec3 v=lgR*P; float d=length(v),m=min(d,46.),s=0.,o=0.; v/=max(d,.001); vec2 g=mod(floor(gl_FragCoord.xy),4.); float j=fract(.0625*(mod(g.x*5.+g.y*7.+g.x*g.y*3.,16.)+.5)); for(int i=0;i<10;i++){ float a=(float(i)+j)*.1,t=m*a*(.35+.65*a),w=m*(.35+1.3*a)*.1; vec3 q=(lgM1*vec4(cam+v*t,1.)).xyz; vec2 e=abs(q.xy-.5); float l=max(e.x,e.y)<.49?textureLod(lgS1,vec3(q.xy,q.z-.0006),0.):1.; s+=w*(l*1.7-.9)*smoothstep(0.,3.,t); } return s*dns; }
  void main(){ vec2 u=(floor(gl_FragCoord.xy)*2.+.5)*px; vec3 P=vp(u); float z=-P.z,A=air(P); if(z>90.){ gl_FragColor=vec4(1.,z,A,1.); return; } vec2 ex=vec2(px.x,0.),ey=vec2(0.,px.y); vec3 xa=vp(u+ex)-P,xb=P-vp(u-ex),ya=vp(u+ey)-P,yb=P-vp(u-ey); vec3 N=normalize(cross(abs(xa.z)<abs(xb.z)?xa:xb,abs(ya.z)<abs(yb.z)?ya:yb)); float R=.7*smoothstep(.15,2.,z)+.03,s=min(R/(z*pj.y*2.),.14),o=0.;
   vec2 g=mod(floor(gl_FragCoord.xy),4.); float n=g.x+g.y*4.,a=n*.3927,ph=fract(n*.618); for(int i=0;i<12;i++){ float f=(float(i)+ph)/12.; a+=2.4; vec2 q=u+vec2(cos(a)*pj.y/pj.x,sin(a))*s*f; vec3 d=vp(q)-P; float l=dot(d,d); o+=max(0.,dot(d,N)-.012*z*.3-.01)/(l+.02*R)*step(l,R*R*2.)*R; }
   float thin=max(min(abs(xa.z),abs(xb.z)),min(abs(ya.z),abs(yb.z)))/z; gl_FragColor=vec4(mix(clamp(1.-o*.17,.25,1.),1.,max(smoothstep(40.,90.,z),smoothstep(.006,.03,thin))),z,A,1.); }`
    }));
  }
  aoPass.size(width,height);
  return {
    render(r,sceneTarget){
      const q=aoQ.material.uniforms;
      q.tZ.value=sceneTarget.depthTexture;
      q.pj.value.copy(grade.uniforms.pj.value);
      q.shaft.value=LIGHT.shafts?1:0;
      q.dns.value=hazeD*1.6+HZ.hzM.value.x;
      q.lgR.value.setFromMatrix4(camera.matrixWorld);
      camera.getWorldPosition(q.cam.value);
      r.setRenderTarget(aoRT);
      aoQ.render(r);
      grade.uniforms.shaft.value=q.shaft.value;
      grade.uniforms.lgR.value.copy(q.lgR.value);
    }
  };
}
aoPass.size=(width,height)=>{
  aoRT.setSize(Math.max(1,width>>1),Math.max(1,height>>1));
  aoQ.material.uniforms.px.value.set(1/width,1/height);
};

/* ---------- haze ---------- */
// The haze itself is in light.js: one function for everything. Here it is given its colours.
Object.assign(skyMat.uniforms,HZ,{hzH:{value:.12}}); skyMat.fragmentShader=skyMat.fragmentShader.replace('void main()',HAZE+'\n uniform float hzH; void main()').replace('mix(hor,c,smoothstep(-.005,.1,v.y))','c*ex').replace('c=c*ex+sun*(pow(s,10.)*.12+pow(s,220.)*.5)','c+=sun*(pow(s,12.)*.12+pow(s,90.)*.35+pow(s,900.)*2.+smoothstep(.99972,.99985,s)*14.); float up=max(v.y,0.)/max(.02,hzH); c=mix(hazeC(v),c,1.-exp(-up*up*1.2-up*.25))').replace('#include <encodings_fragment>','#include <tonemapping_fragment>\n   #include <encodings_fragment>');

// Ground colours for each sky: living grass, dry grass, how much is dry, bare earth tint.
const PAL={dawn:[[.1,.105,.045],[.25,.195,.105],.62,[1,.95,.84],1.95,.9],noon:[[.1,.115,.04],[.27,.215,.11],.6,[.98,.9,.76],1.95,.8],dust:[[.12,.11,.05],[.27,.205,.105],.74,[1,.9,.72],2.05,.75],overcast:[[.07,.095,.032],[.17,.145,.07],.34,[.95,.95,.95],2.5,.65],rain:[[.06,.07,.033],[.115,.1,.06],.42,[1,.97,.93],2.3,.75],smoke:[[.085,.1,.036],[.21,.17,.09],.5,[1,.94,.84],2.0,.8],june:[[.095,.105,.035],[.3,.235,.115],.66,[1,.93,.8],1.9,.8],winter:[[.095,.08,.052],[.19,.152,.096],.93,[.95,.92,.9],1.95,.9],predawn:[[.07,.08,.045],[.17,.145,.095],.66,[1,.95,.9],1.9,.9],mist:[[.06,.085,.032],[.16,.15,.075],.34,[1,.97,.9],1.9,.95],snow:[[.1,.105,.06],[.2,.17,.11],.6,[1,1,1],2.3,.8]};
let EXPO=1.5,hazeD=0,FILMS={con:1.1,sat:1},hazeM=0;
function lookSky(k,s,D,b,hz){ const d=sunL.userData.d,ex=s.ex||1,A=[0,0,0],S=[0,0,0],M=[0,0,0]; let wa=0,ws=0,n=0;
  for(let y=27;y<32;y++) for(let x=0;x<128;x++){ const i=(y*128+x)*4,e=Math.pow(2,b[i+3]-136),c=Math.cos((x/128-D.u)*6.28318),w=Math.max(0,c)**2,v=Math.max(0,-c)**2; for(let j=0;j<3;j++){ const q=b[i+j]*e; S[j]+=q*w; A[j]+=q*v; M[j]+=q; } ws+=w; wa+=v; n++; }
  const h=[hz.r,hz.g,hz.b].map(v=>v*ex*(s.hzk??.92)),r=(Q,w,j)=>h[j]*clamp(Q[j]/w/(M[j]/n),.62,1.3); const set=(u,a)=>{ [u.value.x,u.value.y,u.value.z]=a; }; const ht=new THREE.Color(s.hzt??0xffffff); h[0]*=ht.r; h[1]*=ht.g; h[2]*=ht.b; set(HZ.hzA,[0,1,2].map(j=>r(A,wa,j))); set(HZ.hzS,[0,1,2].map(j=>r(S,ws,j))); set(HZ.hzD,[d.x,d.y,d.z]);
  const g=new THREE.Color(s.sun).multiplyScalar(s.glow??.8); set(HZ.hzG,[g.r,g.g,g.b]); HZ.hzM.value.set(...(s.mist||[0,.3])); hazeM=HZ.hzM.value.x; skyMat.uniforms.hzH.value=s.hzh??.12;
  const p=PAL[k]||PAL.noon; gU.lush.value.fromArray(p[0]); gU.dryC.value.fromArray(p[1]); gU.dryK.value=p[2]; gU.earth.value.fromArray(p[3]);
  EXPO=renderer.toneMappingExposure=s.expo; FILMS={con:s.con??1.1,sat:s.col??.92,cool:new THREE.Color(s.shc??0xffffff),warm:new THREE.Color(s.hic??0xffffff)}; hazeD=scene.fog.density; const l=pMat.uniforms; { const w=LIGHT.now; l.amb.value.setRGB(...[0,1,2].map(j=>lerp(w.up[j],(w.up[0]+w.up[1]+w.up[2])/3,.6)*.75+w.glow[j]*.3)); /* inside a cloud light goes round until it has little colour left */ } }

/* ---------- what the battle leaves on the ground ---------- */
// A map of the field that is painted on as the fight goes: r = blood, g = scorching, b = trampling, a = crater depth. The ground and the grass both read it.
const SCW=256; let scarRT=null,scarClear=true; const scarN=2048,scarB=new Float32Array(scarN*4),scarT=new Float32Array(scarN*4); let scarI=0,scarF=0; const scarLater=[];
const scarG=new THREE.BufferGeometry(); scarG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(scarN*3),3)); scarG.setAttribute('sA',new THREE.BufferAttribute(scarB,4)); scarG.setAttribute('sC',new THREE.BufferAttribute(scarT,4));
const scarM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,blendEquation:THREE.AddEquation,blendEquationAlpha:THREE.MaxEquation,uniforms:{tN:{value:NT},px:{value:1024}},
  vertexShader:`attribute vec4 sA,sC; varying vec4 c; varying float r; uniform float px; void main(){ c=sC; r=sA.w; gl_Position=vec4(sA.xy/${(SCW/2).toFixed(1)},0.,1.); gl_PointSize=max(1.5,sA.z*px/${SCW.toFixed(1)}); }`,
  fragmentShader:`varying vec4 c; varying float r; uniform sampler2D tN; void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.,n=texture2D(tN,p*.14+vec2(r,r*1.7)).g,w=texture2D(tN,p*.03+vec2(r*2.3,r)).r; float s=smoothstep(.95,.1,d+(.5-w)*.7+(.5-n)*.5)*smoothstep(1.,.85,d); gl_FragColor=vec4(c.rgb*s,c.a*max(0.,1.-d*(1.+(w-.5)*.35))); }`});
const scarS=new THREE.Scene(),scarP=new THREE.Points(scarG,scarM),scarCam=new THREE.Camera(); scarP.frustumCulled=false; scarS.add(scarP);
function stain(x,z,size,r,g,b,a){ if(scarI>=scarN) return; const i=scarI++*4; scarB[i]=x; scarB[i+1]=z; scarB[i+2]=size; scarB[i+3]=Math.random(); scarT[i]=r; scarT[i+1]=g; scarT[i+2]=b; scarT[i+3]=a; }
function paintScars(dt){ gU.hq.value=gfx==='low'?0:1; const px=gfx==='low'?512:1024; if(!scarRT||scarRT.width!==px){ scarRT?.dispose(); scarRT=new THREE.RenderTarget(px,px,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}); scarRT.texture.anisotropy=4; gU.tS.value=scarRT.texture; scarClear=true; }
  for(let i=scarLater.length-1;i>=0;i--){ const q=scarLater[i]; if((q.t-=dt)<=0){ scarLater[i]=scarLater[scarLater.length-1]; scarLater.pop(); stain(...q.a); } }
  if(!scarI&&!scarClear||!scarClear&&++scarF%3) return; const o=renderer.getRenderTarget(),ac=renderer.autoClear,ca=renderer.getClearAlpha(); renderer.getClearColor(mC); renderer.setRenderTarget(scarRT); renderer.autoClear=false; if(scarClear){ renderer.setClearColor(0,0); renderer.clear(); renderer.setClearColor(mC,ca); scarClear=false; }
  scarM.uniforms.px.value=px; scarP.setActive(scarI); scarI=0; renderer.render(scarS,scarCam); renderer.setRenderTarget(o); renderer.autoClear=ac; }
// Dark red soaks in and spreads; anything else is a blast: a burnt bowl, thrown earth, and smoke that hangs about.
function mark(x,z,s,col){ if(col===0x2a0303){ stain(x,z,s*.8,.5,0,.08,0); for(let i=1;i<4;i++) scarLater.push({t:i*1.7,a:[x+rnd(-.1,.1),z+rnd(-.1,.1),s*(.8+i*.25),.22,0,.03,0]}); for(let i=0;i<4;i++) stain(x+rnd(-1.1,1.1)*s,z+rnd(-1.1,1.1)*s,rnd(.3,.7),.35,0,0,0); return; }
  stain(x,z,s*1.25,0,.75,.5,1); stain(x,z,s*2.3,0,.22,.35,0); for(let i=0;i<9;i++){ const a=rnd(6.28),r=s*rnd(.5,1.5); stain(x+Math.cos(a)*r,z+Math.sin(a)*r,s*rnd(.15,.5),0,.3,.3,0); }
  if(s>3) hang(x,H(x,z)+rnd(.8,2),z,gU.wet.value?[.2,.2,.19]:[.3,.28,.25],s*.9,gfx==='high'?4:gfx==='medium'?2:1); }
function clearMarks(){ LIGHT.reset(); scarClear=true; scarI=0; scarLater.length=0; trod=-1; for(const d of pt.d) d.l=0; }
function hang(x,y,z,c,s,n){ for(let i=0;i<n;i++) puff(x+rnd(-s,s)*.5,y+rnd(0,1),z+rnd(-s,s)*.5,rnd(-.2,.5),rnd(.1,.35),rnd(-.25,.25),{c:c.map(v=>v*rnd(.85,1.15)),s:s*rnd(.8,1.3),gr:rnd(.3,.6),l:rnd(9,18),a:rnd(.13,.22),k:.15}); }

/* ---------- air over the field ---------- */
// Feet wear the ground and raise dust; guns leave a bank of smoke. A few men are sampled each frame, never all of them.
let trod=-1,trodI=0;
const bank=()=>{ const c=DUST(),f=scene.fog.color,l=pMat.uniforms.light.value,m=(d,f,l)=>d*1.1+.45*f/Math.max(.05,l); return [Math.min(.98,m(c[0],f.r,l.r)),Math.min(.98,m(c[1],f.g,l.g)),Math.min(.98,m(c[2],f.b,l.b))]; }; // dust seen from afar has taken on the light of the sky behind it
function battlefieldAir(dt){ if(!men.length) return; if(trod<0){ trod=0; T.L?.worn((x,z,s,b)=>stain(x,z,s,0,0,b,0)); const step=Math.max(1,men.length/900|0); for(let j=0;j<men.length;j+=step){ const s=men[j]; for(let i=0;i<2;i++) if(s.st!=='wait') stain(s.x+rnd(-1,1),s.z+rnd(-1,1),rnd(1.4,3)*Math.sqrt(step),0,0,.13,0); } }
  const Q=gfx==='high'?1:gfx==='medium'?.6:.3,wet=gU.wet.value>0||T.snow,cx=camera.position.x,cz=camera.position.z,n=Math.min(26,Math.ceil(men.length*dt*.5)),thin=Math.min(1,900/men.length); for(let i=0;i<n;i++){ const s=men[trodI=(trodI+1)%men.length]; if(s.st==='dead'||s.st==='gone'||s.st==='wait') continue; if(s.stride>.3){ stain(s.x+rnd(-.5,.5),s.z+rnd(-.5,.5),rnd(.8,1.9)*(s.d.h>2?1.6:1),0,0,.1,0); if(wet) continue; const d=Math.hypot(s.x-cx,s.z-cz),big=s.d.h>2;
      if(d<48){ if(Math.random()<.3*Q*Math.max(.35,thin)) puff(s.x,s.y+.15,s.z,-Math.sin(s.yaw)*.5,rnd(.15,.5),-Math.cos(s.yaw)*.5,{c:DUST(),s:rnd(.7,1.5)*(big?1.7:1),gr:rnd(.5,.9),l:rnd(2.5,5),a:rnd(.1,.2),k:.9}); }
      else if(Math.random()<(big?.16:.075)*Q) puff(s.x+rnd(-3,3),s.y+rnd(.6,2.6),s.z+rnd(-3,3),rnd(-.1,.5),rnd(.1,.4),rnd(-.2,.2),{c:bank(),s:rnd(5,9)*(big?1.3:1),gr:rnd(.6,1.1),l:rnd(7,13),a:rnd(.13,.24)*(big?1.2:1),k:.25}); } } // a marching column raises a bank of dust that hangs over it
  const k=SKIES[battle.sky].smoky?'smoke':battle.sky; if(k==='smoke'||k==='dust'){ if(Math.random()<dt*4*Q){ const g=k==='smoke'&&men.filter(s=>s.shotAt>time-20),s=g&&g.length?pick(g):null,a=rnd(6.28),r=rnd(22,105),x=s?s.x+rnd(-6,6):Math.cos(a)*r,z=s?s.z+rnd(-6,6):Math.sin(a)*r; if(Math.hypot(x-camera.position.x,z-camera.position.z)>14) puff(x,H(x,z)+rnd(.6,2),z,rnd(.2,1),rnd(.04,.2),rnd(-.2,.2),{c:k==='dust'?DUST():[.42,.415,.4],s:rnd(4,8),gr:rnd(.3,.7),l:rnd(9,17),a:rnd(.1,.18),k:.08}); } } }

// Puffs of smoke and dust: lit from the sun's side, brighter against the sun, torn at the edges, and hazed by distance.
pMat.defines={LGQ:LIGHT.q}; Object.assign(pMat.uniforms,HZ,LGU,{tZ:{value:null},px:{value:new THREE.Vector2(1,1)},soft:{value:0},tN:{value:NT},amb:{value:new THREE.Color()},sV:{value:V(0,1,0)},fd:{value:0}});
pMat.vertexShader=`attribute vec4 aC; attribute vec2 aS; varying vec4 c; varying vec3 hz; varying vec2 r; varying vec3 fl; varying vec3 dp; uniform float h,fd; ${HAZE} ${LG_LAMPS} ${LG_PROBE}
#if LGQ>0
${LG_SUN}
#endif
 void main(){ c=aC; r=vec2(aS.y,position.y*.013+position.x*.007); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; { vec4 q=projectionMatrix*vec4(m.xyz*(1.-min(.5,min(aS.x*.7,1.6)/max(.3,-m.z))),1.); gl_Position.z=q.z/q.w*gl_Position.w; } /* its depth is taken a little nearer, or the ground would cut it off along a hard line */ gl_PointSize=min(aS.x*h/max(.3,-m.z),900.); c.a*=smoothstep(.3,1.+aS.x*.6,-m.z); vec3 v=position-cameraPosition; float f=hazeF(v,hzY,fd); hz=hazeC(normalize(v)); r.y=fract(aS.y*.159+.37); c.a*=1.-f*.55; c.rgb=c.r>1.?c.rgb:mix(c.rgb,c.rgb*.6+hz*.3,f); vec4 s,b; lgProbe(position,s,b); float cd=lgCloud(position.xz); dp=vec3(-m.z,aS.x,s.w*cd);
#if LGQ>0
 if(-m.z<70.&&aS.x>.15) dp.z=mix(.15,1.,lgSun(position+hzD*aS.x*.3,vec3(0.),s.w))*cd;
#endif
 fl=lgK+lgEk.w>0.?lgLamps(position,normalize(cameraPosition-position),2.):vec3(0.); }`;
pMat.fragmentShader=`varying vec4 c; varying vec3 hz; varying vec2 r; varying vec3 fl; varying vec3 dp; uniform vec3 light,amb,sV; uniform vec2 px; uniform float soft; uniform sampler2D tN,tZ;
 void main(){ vec2 q=(gl_PointCoord-.5)*2.; q.y=-q.y; float d=length(q); if(d>1.) discard; float cs=cos(r.x),sn=sin(r.x); vec2 p=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs); vec4 n=texture2D(tN,p*.085+r.y*vec2(3.1,7.3)),n2=texture2D(tN,p*.23+r.y*vec2(5.7,1.9)); float e=n.g*.6+n2.g*.4;
  float a=smoothstep(.0,.62,(1.-d)*1.2-(.64-e)*2.)*smoothstep(1.,.7,d)*c.a; if(a<.006) discard; vec2 g=(n.ba-.5)*.9+(n2.ba-.5)*.7; g=vec2(g.x*cs+g.y*sn,g.y*cs-g.x*sn); vec3 N=normalize(vec3(q*.85-g*1.5,sqrt(max(0.,1.-d*d))*.9+.15)); float l=dot(N,sV)*.5+.5,bk=pow(max(-sV.z,0.),4.)*(1.-a*.8)*2.2*smoothstep(.02,.5,c.g);
  // a cloud fades out before it meets the ground or a man, by the depths of the picture before this one
  if(soft>.5){ float z=texture2D(tZ,gl_FragCoord.xy*px).g; if(z>.01) a*=clamp((z-dp.x)/(dp.y*.28+.02)+.35,0.,1.); if(a<.004) discard; }
  // soot drinks the light and keeps its shape in hard lumps; powder smoke passes it on from grain to grain, so its shade is bright and its edges glow; dust lies between
  float al=smoothstep(.1,.42,c.g); a=min(1.,a*mix(1.35,1.,al)); vec3 lit=amb*(mix(.7,1.25,al)+.45*N.y)*(.75+.5*e)+light*dp.z*(mix(l*l*l*1.9,.3+l*l*1.15,al)+bk*mix(.3,1.,al))*(mix(.1,.5,al)+e*mix(1.7,.9,al))+fl*(.5+e); vec3 k=c.rgb*mix(lit,vec3(.7+e*.6),smoothstep(.7,1.6,c.r)); gl_FragColor=vec4(k,a);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
 }`; pMat.needsUpdate=true;
function lookFrame(dt){ HZ.hzY.value=camera.position.y; { const h=camera.position.y-H(camera.position.x,camera.position.z); scene.fog.density=hazeD*(1-.42*ease(12,45,h))*SNIPER.clarity(); HZ.hzM.value.x=hazeM*SNIPER.clarity(); } /* from the air you look down through less of it */ pMat.uniforms.sV.value.copy(sunL.userData.d).transformDirection(camera.matrixWorldInverse); pMat.uniforms.fd.value=scene.fog.density; { const u=pMat.uniforms,o=composer&&aoRT; u.soft.value=o?1:0; if(o){ u.tZ.value=aoRT.texture; u.px.value.set(1/composer.readBuffer.width,1/composer.readBuffer.height); } } pMat.uniforms.light.value.copy(sunL.color).multiplyScalar(sunL.intensity*.55); LIGHT.step(dt); battlefieldAir(dt); paintScars(dt); }

/* ---------- ground ---------- */
Object.assign(gU,{tN:{value:NT},tS:{value:null},lush:{value:new THREE.Color()},dryC:{value:new THREE.Color()},dryK:{value:.5},earth:{value:new THREE.Color(1,1,1)},snowy:{value:0},hq:{value:1}});
// Where grass grows and what colour it is. The ground and the blades share this, so the blades fade into the ground without a seam.
const COVER=`uniform sampler2D tN,tS; uniform vec3 lush,dryC; uniform float bare,dryK;
vec4 scar(vec2 P){ return texture2D(tS,P/${SCW.toFixed(1)}+.5); }
vec3 cover(vec2 P){ float a=texture2D(tN,P*.0023).r,b=texture2D(tN,P.yx*.0091+.3).r,c=texture2D(tN,P*.031+.7).g; return vec3((a-.5)*.9+(b-.5)*.8+(c-.5)*.65+bare*1.05-.5,clamp(dryK+(b-.5)*1.5-(a-.5)*1.7+(c-.5)*.9,0.,1.),a*.5+b*.5); }
vec3 sward(vec3 f){ return mix(lush,dryC,f.y)*(.3+1.4*f.z); }`;
groundMat.onBeforeCompile=s=>{ Object.assign(s.uniforms,gU,{uT:U.t});
  s.vertexShader='#define LG_FLOOR\n attribute float raw; varying float vRw; varying vec3 vW; varying vec3 vNn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vW=position; vNn=normal; vRw=raw;');
  s.fragmentShader='#define LG_GROUND\n varying float vRw; varying vec3 vW; varying vec3 vNn; uniform sampler2D tA,tAn,tB,tBn,tC,tCn; uniform vec3 rockT,earth; uniform float wet,snowy,uT,hq; float gW,gR; vec3 gN;\n'+COVER+'\n'+s.fragmentShader
   .replace('#include <color_fragment>',`vec2 P=vW.xz; float far=vViewPosition.z,near=smoothstep(26.,5.,far); vec3 fl=cover(P); vec4 sc=scar(P); vec4 f1=texture2D(tN,P*.083),f3=texture2D(tN,P*.47+.2); float fine=(f1.g-.5)*smoothstep(150.,40.,far)+(f3.g-.5)*.7*smoothstep(60.,20.,far); float mac=texture2D(tN,P*.0067+.55).g-.5;
     float tr=clamp(sc.b*(1.+fine*1.6),0.,1.),m=clamp(.5+fl.x+vRw*1.25+tr*(.55+.4*wet)+.55*smoothstep(.96,.84,vNn.y)*(1.-snowy),0.,1.);
     if(hq>.5&&far<14.&&vNn.y>.8){ vec3 E=normalize(vW-cameraPosition); float fade=smoothstep(14.,6.,far),D=.05*fade,hh=1.,dlt=.1; vec2 st=E.xz/max(-E.y,.34)*D*dlt,gx=dFdx(P*.31),gy=dFdy(P*.31),q=P; float pv=0.; for(int i=0;i<10;i++){ float hs=m>.5?textureGrad(tBn,q*.279,gx,gy).b:textureGrad(tAn,q*.31,gx,gy).b; if(hs>=hh){ q-=st*clamp((hs-hh)/(hs-hh+dlt-pv+.001),0.,1.); break; } pv=hs-hh; q+=st; hh-=dlt; } P=q; }
     vec2 w1=P*.31,w2=mat2(.8,.6,-.6,.8)*P*.097; vec3 A=mix(texture2D(tA,w2).rgb,texture2D(tA,w1).rgb,.15+.85*near),B=mix(texture2D(tB,w2*1.1).rgb,texture2D(tB,w1*.9).rgb,.15+.85*near)*earth; vec4 an=texture2D(tAn,w1),bn=texture2D(tBn,w1*.9);
     float dm=clamp(((bn.b+m)-(an.b+1.-m)+fine*.55)/.5+.5,0.,1.);
     if(snowy<.5){ float la=dot(A,vec3(.3,.59,.11)); A=mix(vec3(la),A,.55)*(1./.235); A*=mix(sward(fl),mix(lush,dryC,.8)*.8,tr*.6); } 
     B*=.45+.8*fl.z; A*=1.-.42*(1.-snowy)*smoothstep(44.,7.,far); /* between the blades it is dark */ vec3 k=mix(A,B,dm); gN=mix(vec3(an.xy*2.-1.,an.b),vec3(bn.xy*2.-1.,bn.b),dm); k*=mix(1.,.45+1.1*gN.z,.3+.6*near)*(1.+fine*.7*(1.-near*.5)+mac*.5); gN.xy+=(f1.ba-.5)*.55*smoothstep(150.,40.,far)+(f3.ba-.5)*.4*near; gN.y*=1.;
     float wd=smoothstep(185.,235.,length(P))*smoothstep(.44,.56,texture2D(tN,P*.0049).r+(texture2D(tN,P*.06).g-.5)*.45)*(1.-snowy); k=mix(k,lush*(.25+.6*f3.g),wd*.85);
     vec3 N0=normalize(vNn); float cl=smoothstep(.86,.66,N0.y+(f1.r-.5)*.14)*(1.-clamp(-vRw*2.,0.,1.)); gR=.95; if(cl>.01){ vec3 q=pow(abs(N0),vec3(4.)); q/=q.x+q.y+q.z; vec3 R1=texture2D(tC,vW.zy*.17).rgb*q.x+texture2D(tC,vW.xz*.17).rgb*q.y+texture2D(tC,vW.xy*.17).rgb*q.z,R2=texture2D(tC,vW.zy*.71).rgb*q.x+texture2D(tC,vW.xz*.71).rgb*q.y+texture2D(tC,vW.xy*.71).rgb*q.z; float lr=dot(R1,vec3(.33)); vec3 r=mix(vec3(lr),R1,.6)*(.45+1.5*dot(R2,vec3(.33)))*rockT*(.5+.55*texture2D(tN,(vW.yz+vec2(0.,vW.x))*vec2(.03,.007)).r+.5*texture2D(tN,(vW.yz+vec2(0.,vW.x))*vec2(.05,.045)).g); vec3 cn=(texture2D(tCn,vW.zy*.17).xyz*2.-1.)*q.x+(texture2D(tCn,vW.xy*.17).xyz*2.-1.)*q.z+(texture2D(tCn,vW.zy*.71).xyz*2.-1.)*.7; k=mix(k,r,cl); gN=mix(gN,cn,cl); gR=mix(gR,.88,cl); }
     float wb=wet*(1.-cl)*smoothstep(.95,.985,vNn.y)*smoothstep(200.,150.,length(P)); float pz=wet>.5?texture2D(tBn,w1*.9,3.5).b:0.; gW=wb*smoothstep(.56,.62,f1.r*.62+texture2D(tN,P*.27+.4).g*.3+.17*texture2D(tN,P*.019+.4).r+tr*.05-(pz-.35)*.45); k*=mix(1.,.6,wb);
     if(sc.a>.01){ float c=sc.a+(fine*.45+(f1.r-.5)*.5)*smoothstep(.02,.25,sc.a),bw=smoothstep(.3,.8,c),rim=smoothstep(.08,.26,c)*smoothstep(.5,.32,c); vec2 e=vec2(${(SCW/1024).toFixed(3)},0.); vec2 g=vec2(scar(P+e.xy).a-scar(P-e.xy).a,scar(P+e.yx).a-scar(P-e.yx).a); gN.xy+=g*(bw*6.-rim*5.)+(f3.ba-.5)*1.1*near*max(bw,rim); vec3 ea=texture2D(tB,w1*1.7).rgb*earth*(.25+.55*f3.g); ea*=.5+1.1*texture2D(tBn,w1*1.7).b; k=mix(k,ea*(1.-.35*bw),clamp(rim*.85+bw,0.,1.)); gR=.97; }
     k*=1.-.62*smoothstep(.06,1.,sc.g+(fine*.9+(f1.r-.5)*.6)*smoothstep(.02,.3,sc.g));
     float bl=smoothstep(.12,.42,sc.r*(1.+fine*1.2)+(.45-gN.z)*.28*step(.03,sc.r)); k=mix(k,k*vec3(.27,.055,.042)+vec3(.012,.0008,.0006),bl*.93); gR=mix(gR,.42,bl*smoothstep(.45,.9,sc.r)*(1.-.5*gN.z));
     k=mix(k,k*.38,gW); diffuseColor.rgb*=k;`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(gR,.74,wet*dm),.1,step(.6,gW));')
   .replace('#include <normal_fragment_maps>',`{ float st=.85*smoothstep(.6,.15,gW); normal=normalize(normal+(viewMatrix*vec4(gN.x*st,0.,-gN.y*st,0.)).xyz); if(gW>.5&&vViewPosition.z<22.){ vec2 c=vW.xz*2.6,i=floor(c),q=fract(c)-.5; float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5),t=fract(uT*1.3+h),d=length(q+(vec2(h,fract(h*7.))-.5)*.4),w=sin((d-t*.45)*55.)*smoothstep(.09,.0,abs(d-t*.45))*(1.-t); normal=normalize(normal+(viewMatrix*vec4(q.x,0.,q.y,0.)).xyz*w*1.3*smoothstep(22.,8.,vViewPosition.z)); } }`); };
groundMat.customProgramCacheKey=()=>'ground5'; groundMat.envMapIntensity=.75;

/* ---------- grass ---------- */
function meadow(k,hi){ const md=gfx==='medium',BX=hi?74:md?55:30,cnt=hi?40000:md?20000:5000,NB=hi?7:5,g=new THREE.InstancedBufferGeometry(),BP=[],BU=[],BN=[],BW=[];
  for(let q=0;q<NB;q++){ const a=q*2.4,r=.04+.2*(q/NB),ox=Math.cos(a)*r,oz=Math.sin(a)*r,hh=.13+.2*((q*.618)%1),lean=.06+.2*((q*.37)%1),f=a*1.7+1,wx=Math.cos(f),wz=Math.sin(f),seg=3,Q=[]; for(let t=0;t<=seg;t++){ const u=t/seg,w=.0055*(1-u*u*.95),y=hh*u*(1-.2*u),l=lean*u*u; for(const d of[-1,1]) Q.push([ox+Math.cos(a)*l,y-.01,oz+Math.sin(a)*l,u,d,wx*w*d,wz*w*d]); }
    for(let t=0;t<seg;t++) for(const i of(t===seg-1?[0,1,2]:[0,1,2,2,1,3])){ const v=Q[t*2+i]; BP.push(v[0],v[1],v[2]); BU.push((q*.618)%1,v[3]); BW.push(v[5],v[6]); BN.push(Math.cos(a)*.35+wx*v[4]*.3,1,Math.sin(a)*.35+wz*v[4]*.3); } }
  g.setAttribute('position',new THREE.Float32BufferAttribute(BP,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(BU,2)); g.setAttribute('normal',new THREE.Float32BufferAttribute(BN,3)); g.setAttribute('gWd',new THREE.Float32BufferAttribute(BW,2)); const O=new Float32Array(cnt*4); for(let i=0;i<cnt;i++){ O[i*4]=Math.random(); O[i*4+1]=Math.random(); O[i*4+2]=Math.random(); O[i*4+3]=rnd(6.283); } g.setAttribute('gO',new THREE.InstancedBufferAttribute(O,4)); g.instanceCount=cnt;
  const m=new THREE.MeshStandardMaterial({side:2,roughness:.7,envMapIntensity:.75}); m.onBeforeCompile=q=>{ Object.assign(q.uniforms,{uT:U.t,tH:gU.tH,tN:gU.tN,tS:gU.tS,lush:gU.lush,dryC:gU.dryC,dryK:gU.dryK,bare:gU.bare,sz:{value:T.L?T.L.sz:{pass:.8,plain:1,hill:1.1,woods:1,redoubt:1}[k]},box:{value:BX}});
    q.vertexShader='#define LG_FLOOR\n attribute vec4 gO; attribute vec2 gWd; uniform float uT,sz,box; uniform sampler2D tH; varying float gY,gC; varying vec3 gK;\n'+COVER+'\n'+q.vertexShader.replace('#include <begin_vertex>',`vec2 cp=cameraPosition.xz,bx=fract(gO.w*57.)<.5?vec2(box*.38):vec2(box),g0=gO.xy*bx,w=g0+bx*floor((cp-g0)/bx+.5); vec4 ht=texture2D(tH,(w-vec2(0.,30.))/${GW.toFixed(1)}+.5); float d0=distance(w,cp),dd=d0/(box*.5); vec3 f=cover(w); vec4 sc=scar(w);
      /* grass lies flatter close to a low eye */ float lie=smoothstep(1.25,.55,cameraPosition.y-ht.r)*smoothstep(8.,1.,distance(w,cp)); /* through a rifle scope the blades in front would hide everything */ lie=max(lie,.75*smoothstep(4.,7.,projectionMatrix[1][1])*smoothstep(70.,35.,distance(w,cp))); float gr=smoothstep(.68,.36,.5+f.x+sc.b*.5+(gO.z-.5)*.5)*(1.-smoothstep(.1,.5,sc.g+sc.a*2.)); float tall=texture2D(tN,w*.05+.1).g,s=sz*(.45+gO.z)*(.6+1.3*smoothstep(.42,.72,tall))*gr*smoothstep(1.,.6,d0/(bx.x*.5)+(gO.z-.5)*.3)*(1.-.45*min(sc.b*1.5,1.))*step(.9,ht.g)*(1.-.72*lie);
      float c=cos(gO.w),q0=sin(gO.w); vec3 v=position*vec3(1.25,1.,1.25)*max(s,.0); v.xz+=gWd*(dd*5.-.35)*min(1.,s*2.); v.xz=mat2(c,q0,-q0,c)*v.xz; float wn=sin(uT*1.9+w.x*.25+w.y*.18)+.5*sin(uT*4.3+w.x*.9); v.xz+=vec2(wn,wn*.6)*.16*v.y; v.y+=dot(v.xz,ht.ba); gY=uv.y; gC=uv.x; gK=sward(vec3(f.x,clamp(f.y+(gO.z-.5)*.5+(uv.x-.5)*.45,0.,1.),f.z))*mix(vec3(1.),vec3(.45,.2,.17),smoothstep(.25,.6,sc.r)); vNormal=normalize(normalMatrix*(normal*.8+vec3(-ht.b,.2,-ht.a))); gK*=vec3(1.12,1.,.72); vec3 transformed=v+vec3(w.x,ht.r,w.y); if(s<.06) transformed=vec3(0.,-999.,0.);`);
    q.fragmentShader='#define LG_LEAF .8\n varying float gY,gC; varying vec3 gK;\n'+q.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=gK*mix(.16,2.15,gY)*(.8+.4*gC);'); }; m.customProgramCacheKey=()=>'meadow'; const o=new THREE.Mesh(g,m); o.frustumCulled=false; o.receiveShadow=true; land.add(o); const near=w=>{ const q=w*57; return q-Math.floor(q)<.5; }; PERF.tile(o,[{box:BX*.38,n:3,use:near},{box:BX,n:6,use:w=>!near(w)}],Array.from({length:NB},(_,q)=>[q*15,q*15+1,q*15+14]).flat()); }

// Four clumps of grass drawn blade by blade: r = light and dark, g = coverage.
let tuftT=null; function tuftPic(){ if(tuftT) return tuftT; const W=1024,N=256,L=document.createElement('canvas'); L.width=W; L.height=N; const c=L.getContext('2d',{willReadFrequently:true}); let s=11; const r=(a=1,b=0)=>{ s=s*16807%2147483647; return b+(a-b)*s/2147483647; };
  c.fillStyle='rgb(120,0,0)'; c.fillRect(0,0,W,N); for(let q=0;q<4;q++){ const n=[60,85,48,70][q],wd=[26,44,20,60][q],hi=[225,205,240,165][q]; for(let i=0;i<n;i++){ const o=(r()+r()-1),x=q*256+128+o*wd,h=hi*r(1,.45)*(1-Math.abs(o)*.35),l=(o*70+r(70,-70))*(h/200),w=r(3.4,1.8),v=Math.round(lerp(70,205,i/n)*r(1.15,.85)),g=c.createLinearGradient(0,N,0,N-h); g.addColorStop(0,`rgb(${v*.42|0},255,0)`); g.addColorStop(.45,`rgb(${v*.9|0},255,0)`); g.addColorStop(1,`rgb(${Math.min(255,v*1.2)|0},255,0)`); c.fillStyle=g; const tx=clamp(x+l,q*256+3,q*256+252),mx=x+l*.25,my=N-h*.6; c.beginPath(); c.moveTo(x-w,N); c.quadraticCurveTo(mx-w*.8,my,tx,N-h); c.quadraticCurveTo(mx+w*.8,my,x+w,N); c.fill(); } }
  tuftT=new THREE.CanvasTexture(L); tuftT.anisotropy=AN; return tuftT; }
// Taller tufts standing among the blades, out to where the blades have gone.
function tufts(k,hi){ const cnt=hi?20000:gfx==='medium'?9000:2000,g=new THREE.InstancedBufferGeometry(),P=[],W=[],cell=[[0,.25],[.25,.5],[.75,.5],[1,.75]]; for(let c=0;c<4;c++){ const a=c*.85+.3,[u0,u1]=cell[c],w=[.42,.5,.4,.5][c],cx=Math.cos(a)*w/2,cz=Math.sin(a)*w/2,o=[-.12,.1,.02,-.04][c],o2=[.03,-.07,.1,-.12][c],v=(s,y)=>{ P.push(cx*s+o,y*[.4,.46,.43,.36][c]-.015,cz*s+o2); W.push(s<0?u0:u1,y); }; v(-1,0);v(1,0);v(1,1);v(-1,0);v(1,1);v(-1,1); }
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(W,2)); g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((v,i)=>i%3===1?1:0),3)); const O=new Float32Array(cnt*4); for(let i=0;i<cnt*4;i++) O[i]=Math.random(); g.setAttribute('gO',new THREE.InstancedBufferAttribute(O,4)); g.instanceCount=cnt;
  const m=new THREE.MeshStandardMaterial({map:tuftPic(),alphaTest:.1,alphaToCoverage:true,side:2,roughness:.8,envMapIntensity:.75}); m.onBeforeCompile=q=>{ Object.assign(q.uniforms,{uT:U.t,tH:gU.tH,tN:gU.tN,tS:gU.tS,lush:gU.lush,dryC:gU.dryC,dryK:gU.dryK,bare:gU.bare,sz:{value:T.L?T.L.sz:{pass:.75,plain:1,hill:1.05,woods:.9,redoubt:1}[k]},box:{value:hi?124:gfx==='medium'?90:54}});
    q.vertexShader='#define LG_FLOOR\n attribute vec4 gO; uniform float uT,sz,box; uniform sampler2D tH; varying vec3 gK;\n'+COVER+'\n'+q.vertexShader.replace('#include <begin_vertex>',`vec2 cp=cameraPosition.xz,g0=gO.xy*box,w=g0+box*floor((cp-g0)/box+.5); vec4 ht=texture2D(tH,(w-vec2(0.,30.))/${GW.toFixed(1)}+.5); float dd=distance(w,cp)/(box*.5); vec3 f=cover(w); vec4 sc=scar(w); float tall=texture2D(tN,w*.05+.1).g;
      float lie=smoothstep(1.25,.55,cameraPosition.y-ht.r)*smoothstep(8.,1.,distance(w,cp)); float s=sz*(.5+.8*gO.z)*(.5+.9*smoothstep(.45,.7,tall))*smoothstep(.72,.5,.5+f.x+sc.b*.9-(tall-.5)*.6+(gO.w-.5)*.4)*(1.-smoothstep(.08,.3,sc.g+sc.a*2.))*smoothstep(1.,.8,dd)*step(.9,ht.g)*(1.-.7*lie); float c=cos(gO.w*6.283),q0=sin(gO.w*6.283); vec3 v=position*s; v.xz=mat2(c,q0,-q0,c)*v.xz; float wn=sin(uT*1.9+w.x*.25+w.y*.18)+.5*sin(uT*4.3+w.x*.9); v.xz+=vec2(wn,wn*.6)*.13*v.y; v.y+=dot(v.xz,ht.ba); gK=sward(vec3(f.x,clamp(f.y+gO.z*.5-.25,0.,1.),f.z)); vNormal=normalize(normalMatrix*(normal*.8+vec3(-ht.b,.2,-ht.a))); gK*=vec3(1.12,1.,.72); vec3 transformed=v+vec3(w.x,ht.r,w.y); if(s<.34) transformed=vec3(0.,-999.,0.);`);
    q.fragmentShader='#define LG_LEAF .75\n varying vec3 gK; float tA0;\n'+q.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <color_fragment>',`#include <color_fragment>
 { vec4 tg=texture2D(map,vUv); diffuseColor=vec4(gK*${gfx==='low'?'vec3(.72,.78,.72)*':''}(.3+2.1*tg.r)*mix(.3,1.2,smoothstep(0.,.55,vUv.y)),1.); vec2 e=fwidth(vUv)*vec2(1024.,256.); float lod=max(0.,log2(max(e.x,e.y))),a=tg.g; tA0=mix(clamp((a-.45)/max(fwidth(a),.03)+.5,0.,1.),a*1.15,smoothstep(.3,2.,lod)); if(tA0<.05) discard; }`).replace('#include <output_fragment>','#include <output_fragment>\n gl_FragColor.a=tA0;'); }; m.customProgramCacheKey=()=>'tufts'+(gfx==='low'); const o=new THREE.Mesh(g,m); o.frustumCulled=false; o.receiveShadow=true; land.add(o); PERF.tile(o,[{box:hi?124:gfx==='medium'?90:54,n:6}]); }

/* ---------- trees and far hills ---------- */
// Trees stand in woods and hedges, with scrub around their feet. Cards turn to face you and are shaded as if round.
function woodland(k,s){ const L=[[],[],[]],W=T.L,N=(x,z)=>Math.sin(x*.031+1)*Math.cos(z*.027+2)+.6*Math.sin(x*.071+z*.053),q=gfx==='low'?.5:1,add=(t,x,z,h,sink,c)=>L[t].push({x,z,s:h,y:H(x,z)-h*sink,ry:0,w:Math.random()<.5?-1:1,c});
  const tint=()=>new THREE.Color().setHSL(rnd(.13,.27),rnd(.06,.26),rnd(.62,.86)).getHex();
  if(W) W.trees(add,q,tint);
  else if(k==='woods') for(let i=0;i<620*q;i++){ const e=Math.pow(Math.random(),1.5),x=(Math.random()<.5?-1:1)*(57+e*62),z=rnd(-130,175); add(Math.random()<.2?0:1,x,z,rnd(9,16),0,tint()); if(i%2) add(0,(x<0?-1:1)*rnd(54,64),z+rnd(-3,3),rnd(4,7),.36,tint()); }
  else if(k!=='pass'){ for(let i=0,n=0;i<6000&&n<520*q;i++){ const a=rnd(6.283),r=Math.sqrt(rnd(108*108,262*262)),x=Math.cos(a)*r,z=Math.sin(a)*r,d=N(x,z); if(d<.35&&!(Math.abs(d)<.035)||trodden(x,z)) continue; n++; /* nobody waits, or aims a gun, in a wood */ add(Math.random()<.25?0:1,x,z,rnd(7,14),.03,tint()); if(n%2) add(0,x+rnd(-5,5),z+rnd(-5,5),rnd(4,7.5),.37,tint()); } }
  else for(let i=0;i<60;i++) add(0,rnd(30,46),rnd(-130,150),rnd(2.5,5),rnd(.1,.36),tint());
  for(const l of L) LIGHT.shade(l.filter(p=>p.s>2.4).map(p=>({x:p.x,z:p.z,r:p.s*.33,y:p.y+p.s*.9}))); // their shade, for the stored light
  const cliff=k==='pass'; L.forEach((l,i)=>{ if(!l.length) return; const g=new THREE.PlaneGeometry(1,1).translate(0,.485,0),m=new THREE.MeshStandardMaterial({map:i>1?barePic():getT('tree'+(i+1)+'.webp',1,false),alphaTest:.1,alphaToCoverage:true,side:2,roughness:1,color:new THREE.Color(s.snow?0xc9d2d6:0xe2dfc8).multiplyScalar(1.35),envMapIntensity:.9});
    m.onBeforeCompile=q=>{ q.uniforms.tN=gU.tN; q.fragmentShader='#define LG_LEAF '+(i>1?'.05':'.6')+'\n uniform sampler2D tN; float tA0; varying vec3 vTn;\n'+q.fragmentShader; q.vertexShader='varying vec3 vTn;\n'+q.vertexShader.replace('#include <beginnormal_vertex>','vec2 tv=normalize(cameraPosition.xz-instanceMatrix[3].xz); float sx=instanceMatrix[0].x<0.?-1.:1.; vec3 objectNormal=vec3(0.,1.,0.); vTn=mat3(viewMatrix)*(vec3(tv.y,0.,-tv.x)*position.x*sx*2.+vec3(0.,(position.y-.3)*1.7,0.)+vec3(tv.x,0.,tv.y)*.5);').replace('#include <project_vertex>',`vec3 c0=instanceMatrix[3].xyz; float sc=length(instanceMatrix[1].xyz); vec3 wp=c0+vec3(tv.y,0.,-tv.x)*position.x*sc*sx+vec3(0.,position.y*sc,0.); vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;${cliff?' { vec4 n=projectionMatrix*vec4(mvPosition.xyz*(1.-sc/max(length(mvPosition.xyz),sc*2.)),1.); gl_Position.z=n.z/n.w*gl_Position.w; }':''}`);
      q.fragmentShader=q.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vTn+(texture2D(tN,vUv*1.7).rgb-.5)*'+(i>1?'.2':'.8')+'+(texture2D(tN,vUv*4.3).bag-.5)*'+(i>1?'.3':'1.3')+');').replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=vec3(1.2,1.12,.8)*(.5+.8*smoothstep(.25,.8,vUv.y)); { vec2 e=fwidth(vUv)*1024.; float lod=max(0.,log2(max(e.x,e.y))); float a=diffuseColor.a*(1.+lod*.22)-max(0.,lod-1.5)*.16*texture2D(tN,vUv*2.3).g;'+(cliff?' a=diffuseColor.a*=smoothstep(1.05,.7,length((vUv-vec2(.45,.5))*vec2(2.5,4.6))+(texture2D(tN,vUv*1.3+vTn.xy*.1).g-.5)*.9);':'')+' tA0=mix(clamp((a-.36)/max(fwidth(a)*.9,.02)+.5,0.,1.),smoothstep(.12,.8,diffuseColor.a+(texture2D(tN,vUv*5.).g-.5)*.9*(1.-diffuseColor.a)),smoothstep(1.,2.5,lod));'+(i>1?' tA0=min(1.,diffuseColor.a*(1.1+lod*.1));':'')+' if(tA0<.05) discard; }').replace('#include <output_fragment>','#include <output_fragment>\n gl_FragColor.a=tA0;'); }; m.customProgramCacheKey=()=>'tree2'+cliff+(i>1); const M=plant(g,m,l); if(i>1) M.receiveShadow=false; });
  // two ranges of hills beyond the edge of the field, mostly lost in the haze
  const S=180,R=[[255,-26],[300,0],[372,.55],[440,1],[520,.35],[610,.5],[720,1.9],[860,.2]],P=[],C=[],I=[],ht=(a,j)=>{ const b=j>4?1.7:0; return .55+.45*Math.sin(a*3+1+b)*Math.sin(a*5.3+b*2)+.22*Math.sin(a*13+b)+.1*Math.sin(a*29+j)+.05*Math.sin(a*61+j*2); }; for(let i=0;i<=S;i++) for(let j=0;j<R.length;j++){ const a=i%S/S*6.28318,[r,h]=R[j],rr=r*(1+.04*Math.sin(a*7+j)),f=W?W.far(Math.cos(a),Math.sin(a)):1,y=j<2?(f?h:-26):f?-4+Math.max(0,h*38*f*ht(a+(j===2||j===4?.05:0),j)):-26; P.push(Math.cos(a)*rr,y,Math.sin(a)*rr); }
  for(let i=0;i<S;i++) for(let j=0;j<R.length-1;j++){ const a=i*R.length+j,b=a+R.length; I.push(a,a+1,b,b,a+1,b+1); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({roughness:1,envMapIntensity:.7,side:2}); m.onBeforeCompile=q=>{ Object.assign(q.uniforms,gU); q.vertexShader='varying vec3 vW;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vW=position;'); q.fragmentShader='varying vec3 vW; uniform sampler2D tN; uniform vec3 lush,dryC; uniform float snowy;\n'+q.fragmentShader.replace('#include <color_fragment>','vec2 P=vW.xz+vW.y; float a=texture2D(tN,P*.0021).r,b=texture2D(tN,P*.012).g; diffuseColor.rgb=mix(mix(lush*.55,dryC*.9,smoothstep(.42,.58,a+(b-.5)*.7)),vec3(.55),snowy*.8)*(.65+.7*b);'); }; m.customProgramCacheKey=()=>'hills';
  const o=new THREE.Mesh(g,m); o.frustumCulled=false; if(k==='pass') o.position.y=-8; land.add(o); }
