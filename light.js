// Light: what the sky, the sun, the ground and fires do to everything on the field. Loads before world.js.
// One text (GLSL below) is shared by every material. It reads plain numbers and three kinds of picture:
//  lgA  the stored light of this battlefield, worked out when the battle loads: a grid of points, 3 m apart, at four heights. How much sky each
//       point sees and from which side, how much light the ground and the cliff throw back at it and in which colour, and whether the sun reaches it.
//  lgG  the same for the ground alone, finer.
//  lgS0, lgS1, lgS2  the sun's shadows: sharp close to you, wide across the field, and a tight one for the gun in your hands.
// On low quality only the stored light is used, read once per corner of a model, so it costs next to nothing.
// Another file may add: LIGHT.flash and LIGHT.fire (light for a moment), LIGHT.shade (trees or roofs that take the sky away, before LIGHT.land runs).

/* ---------- numbers the shaders read ---------- */
// The haze: colour away from the sun, towards the sun, the glow round the sun, where the sun stands, the camera's height, and the mist that lies in hollows (amount, 1/thickness).
const HZ={hzA:{value:new THREE.Vector3(1,1,1)},hzS:{value:new THREE.Vector3(1,1,1)},hzG:{value:new THREE.Vector3()},hzD:{value:new THREE.Vector3(0,1,0)},hzY:{value:0},hzM:{value:new THREE.Vector2(0,.3)}};
const LGU={lgA:{value:null},lgG:{value:null},lgO:{value:new THREE.Vector4(0,0,1,0)},lgY:{value:new THREE.Vector4(0,0,0,0)},lgC0:{value:new THREE.Color()},lgCx:{value:new THREE.Color()},lgCy:{value:new THREE.Color()},lgCz:{value:new THREE.Color()},
  lgS0:{value:null},lgS1:{value:null},lgS2:{value:null},lgF:{value:null},lgM0:{value:new THREE.Matrix4()},lgM1:{value:new THREE.Matrix4()},lgM2:{value:new THREE.Matrix4()},
  lgT:{value:new THREE.Vector4(.02,.08,1,0)}, // pushed off the surface near and wide, smoke shade on, gun shadow on
  lgL:{value:Array.from({length:4},()=>new THREE.Vector4())},lgLc:{value:Array.from({length:4},()=>new THREE.Vector3())},lgK:{value:0}};

/* ---------- the shared text ---------- */
const HAZE=`uniform float hzY; uniform vec2 hzM; uniform vec3 hzA,hzS,hzG,hzD;
// colour of the air in direction v, and how much of it stands between you and the point v away
float hazeP(float c){ float s=max(c,0.),q=.5+.5*c,a=s*s,b=a*a,e=b*b; return q*q*q*.22+a*b*.3+b*e*e*e*.5; }
vec3 hazeC(vec3 v){ vec2 a=normalize(v.xz+1e-5),b=normalize(hzD.xz+1e-5); float h=1.-.6*smoothstep(6.,26.,hzY)*smoothstep(.05,-.2,v.y); /* from the air the ground keeps its own colours */ return mix(hzA,hzS,(.5+.5*dot(a,b))*h)+hzG*hazeP(dot(v,hzD)); }
float hazeL(float cy,float y,float k){ y*=k; return exp(-clamp(cy,-6.,90.)*k)*(abs(y)<.01?1.:(1.-exp(-y))/y); }
float hazeF(vec3 v,float cy,float dens){ float d=length(v),q=d*dens*(1.-.3*smoothstep(6.,26.,cy)*smoothstep(.05,-.2,v.y/max(d,.01))); return 1.-exp(-(q*.2+q*q*.6)*min(hazeL(cy,v.y,.026),1.6)-hzM.x*d*min(hazeL(cy,v.y,hzM.y),3.)); }`;

const LG_PROBE=`uniform sampler2D lgA; uniform vec4 lgO,lgY;
// shadows of clouds wander over the field: lgY = where they are, how dark, how much sky they take
float lgCloud(vec2 p){ p=p*.019+lgY.xy; p+=.7*sin(p.yx*1.3+vec2(.7,2.1)); float n=sin(p.x*1.7+sin(p.y*.9))*.5+sin(p.y*2.1+p.x*.7)*.34
#if LGQ>0
 +sin(p.x*4.3-p.y*3.1)*.16
#endif
 ; return 1.-lgY.z*smoothstep(lgY.w-.3,lgY.w+.3,n); }
vec4 lgCell(vec2 g,float l,float r){ return textureLod(lgA,vec2((l*96.+g.x)/384.,(r*96.+g.y)/192.),0.); }
// s: sky seen, side it is seen from, sun; b: light thrown back, height over the ground
void lgProbe(vec3 w,out vec4 s,out vec4 b){ vec2 g=clamp((w.xz-lgO.xy)*lgO.z*96.,.5,95.5); vec4 b0=lgCell(g,0.,1.);
#ifdef LG_FLOOR
 s=lgCell(g,0.,0.); b=b0; b.w=0.;
#else
 float h=w.y-b0.w,l=clamp(log2(max(h,.4)*2.5)*.52,0.,2.999),i=floor(l),f=l-i;
 #if LGQ>0
 s=mix(lgCell(g,i,0.),lgCell(g,i+1.,0.),f); b=mix(lgCell(g,i,1.),lgCell(g,i+1.,1.),f);
 #else
 s=lgCell(g,floor(l+.5),0.); b=b0; // one height is enough here: three readings a corner would be dear on a phone
 #endif
 b.w=h;
#endif
}`;

// The only lines that need a shadow sampler. A renderer with its own kind of shadow picture replaces these three and leaves the rest alone.
const LG_TAP=`uniform highp sampler2DShadow lgS0,lgS1,lgS2;
float lgTap0(vec3 q,float r){ return .25*(textureLod(lgS0,q+vec3(-.35,-.95,0.)*r,0.)+textureLod(lgS0,q+vec3(.95,-.35,0.)*r,0.)+textureLod(lgS0,q+vec3(.35,.95,0.)*r,0.)+textureLod(lgS0,q+vec3(-.95,.35,0.)*r,0.)); }
float lgTap1(vec3 q,float r){ return .25*(textureLod(lgS1,q+vec3(-.35,-.95,0.)*r,0.)+textureLod(lgS1,q+vec3(.95,-.35,0.)*r,0.)+textureLod(lgS1,q+vec3(.35,.95,0.)*r,0.)+textureLod(lgS1,q+vec3(-.95,.35,0.)*r,0.)); }
float lgTap2(vec3 q,float r){ return .25*(textureLod(lgS2,q+vec3(-.35,-.95,0.)*r,0.)+textureLod(lgS2,q+vec3(.95,-.35,0.)*r,0.)+textureLod(lgS2,q+vec3(.35,.95,0.)*r,0.)+textureLod(lgS2,q+vec3(-.95,.35,0.)*r,0.)); }`;
const LG_SUN=`uniform mat4 lgM0,lgM1,lgM2; uniform vec4 lgT; uniform sampler2D lgF;
${LG_TAP}
float lgEdge(vec2 q){ vec2 a=abs(q-.5); return max(a.x,a.y); }
// how much sun reaches P: the sharp map near you, the wide one behind it, the stored light beyond; then smoke in the way, and the gun's own map
float lgSun(vec3 P,vec3 N,float far){ float d=distance(P,cameraPosition),s=far; bool gun=d<1.25&&lgT.w>.5; vec3 O=gun?P+hzD*1.1:P; vec3 w=(lgM1*vec4(O+N*lgT.y,1.)).xyz; float e=lgEdge(w.xy);
 if(e<.495){ vec3 n=(lgM0*vec4(O+N*lgT.x,1.)).xyz; float k=smoothstep(.49,.42,lgEdge(n.xy)),a=1.; if(k<1.) a=lgTap1(vec3(w.xy,w.z-.0005),.00075); if(k>0.) a=mix(a,lgTap0(vec3(n.xy,n.z-.00022),.00062),k); s=mix(far,a,smoothstep(.495,.43,e));
  if(lgT.z>.5){ vec4 f=texture2D(lgF,w.xy); if(f.r>.004) s*=mix(1.,exp(-f.r*1.5),smoothstep(-.002,.006,w.z-f.g/f.r)); } }
 if(gun){ vec3 g=(lgM2*vec4(P+N*.004,1.)).xyz; if(lgEdge(g.xy)<.49) s*=lgTap2(vec3(g.xy,g.z-.002),.0018); }
 return s; }`;

const LG_LAMPS=`uniform vec4 lgL[4]; uniform vec3 lgLc[4]; uniform float lgK;
vec3 lgLamps(vec3 P,vec3 N,float soft){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ if(float(i)>=lgK) break; vec3 d=lgL[i].xyz-P; float r=dot(d,d),q=r/(lgL[i].w*lgL[i].w); if(q<1.){ q=1.-q*q; c+=lgLc[i]*(q*q/(1.+r*.12))*max(0.,(dot(N,d)*inversesqrt(r+.01)+soft)/(1.+soft)); } } return c; }`;

const LG_LIT=`uniform vec3 lgC0,lgCx,lgCy,lgCz; varying vec4 vLs; varying vec4 vLb; varying float vCl; float lgCl=0.,lgSk=0.,lgSh=1.,lgV=1.; vec3 lgW;
${LG_LAMPS}
#ifdef LG_GROUND
uniform sampler2D lgG; uniform vec4 lgO;
#endif
#if LGQ>0
${LG_SUN}
#endif
// light from the whole sky and from the ground around, on a surface facing N
vec3 lgAmb(vec3 N,vec4 s,vec4 b){ float side=dot(N.xz,s.yz); return max(lgC0+lgCx*N.x+lgCy*N.y+lgCz*N.z,vec3(0.))*clamp(s.x+side,.1,1.)+b.rgb*(.5-.5*N.y+max(0.,-side)*1.2); }
// what a shiny thing sees in direction R: the sky picture where the sky is open, the lit ground below and the cliff beside
vec3 lgSee(vec3 sky,vec3 R,vec4 s,vec4 b){ float v=clamp(s.x+dot(R.xz,s.yz),.05,1.),u=smoothstep(-.12,.1,R.y); return mix(b.rgb,sky*v+b.rgb*(1.-v)*.6,u); }`;

Object.assign(THREE.ShaderChunk,{
  fog_pars_vertex:`#ifdef USE_FOG\n varying vec3 vHz;\n varying vec4 vLs; varying vec4 vLb; varying float vCl;\n${LG_PROBE}\n#endif`,
  fog_vertex:'#ifdef USE_FOG\n vHz=mvPosition.xyz*mat3(viewMatrix); lgProbe(cameraPosition+vHz,vLs,vLb); vCl=lgCloud(cameraPosition.xz+vHz.xz);\n#endif',
  fog_pars_fragment:`#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; varying vec3 vHz;\n${HAZE}\n${LG_LIT}\n#endif`,
  // drawn straight to the screen: the haze goes in before the film sees the picture, as it does on the other levels
  tonemapping_fragment:THREE.ShaderChunk.tonemapping_fragment.replace('gl_FragColor.rgb = toneMapping','#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeC(normalize(vHz)),hazeF(vHz,hzY,fogDensity));\n#endif\n gl_FragColor.rgb = toneMapping'),
  fog_fragment:`#if defined(USE_FOG) && !defined(TONE_MAPPING)
 gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(hazeC(normalize(vHz)),1.)).rgb,hazeF(vHz,hzY,fogDensity));
#endif`});
{ const C=THREE.ShaderChunk;
  C.lights_fragment_begin=C.lights_fragment_begin.replace('IncidentLight directLight;',`IncidentLight directLight;
#ifdef USE_FOG
 lgW=cameraPosition+vHz; vec3 lgN=inverseTransformDirection(normal,viewMatrix); vec4 lgS=vLs; float lgAo=1.;
 #ifdef LG_GROUND
 { vec4 g=texture2D(lgG,(lgW.xz-lgO.xy)*lgO.z); lgS.w=g.r; lgS.x=min(lgS.x,g.g*1.1); }
 #endif
 #ifdef LG_MAN
 lgAo=mix(.34,1.,smoothstep(-.1,1.5,vLb.w)); // comrades stand close: little sky reaches a man's legs
 #endif
 #if LGQ>0
 lgSh=lgSun(lgW,lgN,lgS.w);
 #else
 lgSh=lgS.w;
 #endif
 lgSh*=vCl;
 #ifdef LG_GROUND
 lgSh*=smoothstep(.0,.14,dot(normalize(vNn),hzD)); // earth that turns from the sun is dark, however rough
 #endif
#endif`).replace('getDirectionalLightInfo( directionalLight, geometry, directLight );',`getDirectionalLightInfo( directionalLight, geometry, directLight );
		#ifdef USE_FOG
		directLight.color *= lgSh;
		#endif`)+`
#if defined(USE_FOG) && NUM_DIR_LIGHTS > 0
 { float lgL0=dot(lgN,hzD),lgVd=dot(normalize(vHz),hzD); vec3 lgI=directionalLights[0].color*RECIPROCAL_PI*lgSh;
 #ifdef LG_LEAF
  // leaves and blades let the sun through: they glow when you look towards it
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.12,.5)*lgI*LG_LEAF*(.16+.84*pow(max(lgVd,0.),3.))*(1.-.5*max(lgL0,0.));
 #endif
  // skin: light bleeds a little way round into the shade, and comes out red. cloth: a soft sheen at its edges
  if(lgSk>0.) reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.9,.3,.16)*lgI*lgSk*smoothstep(-.45,.05,lgL0)*smoothstep(.55,.0,lgL0)*.42;
  if(lgCl>0.){ float f=1.-max(dot(geometry.normal,geometry.viewDir),0.); f*=f*f; reflectedLight.directDiffuse+=(diffuseColor.rgb*.8+.03)*lgI*lgCl*f*(.3+.7*max(lgL0,0.))*1.1; lgV=1.+lgCl*f*.7; } }
#endif
#ifdef USE_FOG
 #ifdef STANDARD
  #define LG_MET metalnessFactor
 #else
  #define LG_MET 0.
 #endif
 if(lgK>0.) reflectedLight.directDiffuse+=mix(diffuseColor.rgb,vec3(.8,.72,.6),LG_MET*.6)*lgLamps(lgW,lgN,.35);
#endif`;
  C.lights_fragment_maps=C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometry.normal );',`#if defined(USE_FOG) && !defined(LG_OWN)
		iblIrradiance += PI*lgAmb(lgN,lgS,vLb)*lgAo*lgV;
		#else
		iblIrradiance += getIBLIrradiance( geometry.normal );
		#endif`).replace('radiance += getIBLRadiance( geometry.viewDir, geometry.normal, material.roughness );',`radiance += getIBLRadiance( geometry.viewDir, geometry.normal, material.roughness );
	#if defined(USE_FOG) && !defined(LG_OWN)
	{ vec3 R=inverseTransformDirection(reflect(-geometry.viewDir,geometry.normal),viewMatrix); radiance=lgSee(radiance,normalize(mix(R,lgN,material.roughness*material.roughness)),lgS,vLb)*lgAo*mix(1.,.45+.55*lgSh,.5); }
	#endif`); }

// Every lit material gets the shared numbers, whether or not it changes its own shader.
Object.defineProperty(THREE.Material.prototype,'onBeforeCompile',{configurable:true,get(){ const m=this; return (s,r)=>{ if(s.uniforms.fogDensity){ Object.assign(s.uniforms,HZ,LGU); s.fragmentShader=`#define LGQ ${LIGHT.q}\n`+s.fragmentShader; s.vertexShader=`#define LGQ ${LIGHT.q}\n`+s.vertexShader; } m._own?.(s,r); }; },set(f){ this._own=f; }});
THREE.Material.prototype.customProgramCacheKey=function(){ return String(this._own||''); };

const LIGHT=(()=>{
  /* ---------- the stored light of a battlefield ---------- */
  const SZ=288,NP=96,LY=[.4,1.52,5.8,22],NG=192,AZ=12; let cx=0,cz=20,shades=[],S={},ready=false; const gl=()=>renderer.getContext();
  const hA=new Float32Array(NG*NG),cA=new Float32Array(NG*NG),rA=new Float32Array(NG*NG*3),sA=new Float32Array(NG*NG),clampI=(v,n)=>v<0?0:v>n?n:v;
  // trees and roofs: round patches {x,z,r,y (top),k (how dense, 0..1)}
  const shade=l=>{ shades.push(...l); };
  function land(b){ const t0=performance.now(),s=S,D=sunL.userData.d,x0=cx-SZ/2,z0=cz-SZ/2,c=SZ/NG,snow=!!SKIES[b.sky].snow,pass=b.terrain==='pass';
    for(let j=0;j<NG;j++) for(let i=0;i<NG;i++) hA[j*NG+i]=H(x0+(i+.5)*c,z0+(j+.5)*c); cA.fill(-99);
    const top=(x,z,r,y)=>{ const i0=clampI(Math.round((x-r-x0)/c-.5),NG-1),i1=clampI(Math.round((x+r-x0)/c-.5),NG-1),j0=clampI(Math.round((z-r-z0)/c-.5),NG-1),j1=clampI(Math.round((z+r-z0)/c-.5),NG-1); for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) if(y>cA[j*NG+i]) cA[j*NG+i]=y; };
    for(const q of shades) top(q.x,q.z,q.r,q.y); for(const q of T.solid||[]) if(q.k==='box'&&q.y2*2>1.1) top(q.x,q.z,Math.max(q.x2,q.z2),q.y+q.y2);
    let tall=-99; for(let i=0;i<hA.length;i++) tall=Math.max(tall,hA[i],cA[i]); const at=(A,x,z)=>A[clampI((z-z0)/c|0,NG-1)*NG+clampI((x-x0)/c|0,NG-1)];
    const flat=(x,z)=>{ const u=clampI((x-x0)/c-.5,NG-1.001),v=clampI((z-z0)/c-.5,NG-1.001),i=u|0,j=v|0,a=u-i,e=v-j,o=j*NG+i; return (hA[o]*(1-a)+hA[o+1]*a)*(1-e)+(hA[o+NG]*(1-a)+hA[o+NG+1]*a)*e; };
    // does the sun get to (x,y,z)? the edge of a hill is a little soft; leaves let some through
    const hl=Math.hypot(D.x,D.z)||1e-3,dx=D.x/hl,dz=D.z/hl,tn=D.y/hl; const sun=(x,y,z)=>{ let v=1,l=1.6,leaf=1; for(let n=0;n<22&&v>0;n++){ const X=x+dx*l,Z=z+dz*l,Y=y+tn*l; if(Y>tall) break; const k=(Y-(l<14?flat(X,Z):at(hA,X,Z)))/(.35+l*.03)+.5; if(k<v) v=k; if(at(cA,X,Z)>Y&&l>2.2) leaf*=.72; l*=1.24; } return Math.max(0,v)*Math.max(.12,leaf); };
    // colour of the ground, about as the ground shader paints it, and the light it sends back
    const g=s.ground,rock=s.rock; for(let j=0;j<NG;j++) for(let i=0;i<NG;i++){ const o=j*NG+i,x=x0+(i+.5)*c,z=z0+(j+.5)*c,y=hA[o],nx=-(hA[o+(i<NG-1?1:0)]-hA[o-(i?1:0)])/(2*c),nz=-(hA[o+(j<NG-1?NG:0)]-hA[o-(j?NG:0)])/(2*c),l=1/Math.hypot(nx,1,nz),v=sA[o]=sun(x,y+.15,z),e=v*Math.max(0,(nx*D.x+D.y+nz*D.z)*l),q=!snow&&l<.76||pass&&x>28?rock:g,w=cA[o]>y+1?.45:1; for(let k=0;k<3;k++) rA[o*3+k]=q[k]*(s.sun[k]*e+s.up[k]*w); }
    const P=new Float32Array(NP*NP*4*2*4),h2=THREE.DataUtils.toHalfFloat,pc=SZ/NP,W=NP*4,sk=new Float32Array(NP*NP); const px=(l,r,i,j)=>((r*NP+j)*W+l*NP+i)*4,dist=[2,4.2,8,14,24,40,64,100],dir=Array.from({length:AZ},(_,a)=>[Math.cos(a/AZ*6.28318),Math.sin(a/AZ*6.28318)]),mx=new Float32Array(4),mo=new Int32Array(4),my=new Float32Array(4);
    for(let j=0;j<NP;j++) for(let i=0;i<NP;i++){ const x=x0+(i+.5)*pc,z=z0+(j+.5)*pc,y=flat(x,z),A=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]],B=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]],wB=[0,0,0,0];
      for(let a=0;a<AZ;a++){ const[ca,sa]=dir[a]; mx.fill(0); mo.fill(-1); my.fill(0); for(const d of dist){ const X=x+ca*d,Z=z+sa*d,o=clampI((Z-z0)/c|0,NG-1)*NG+clampI((X-x0)/c|0,NG-1),q=hA[o],t=cA[o]; if(q-y<.4&&t<y) continue; /* open ground costs nothing */ for(let l=0;l<4;l++){ const m=(q-y-LY[l])/d; if(m>mx[l]){ mx[l]=m; mo[l]=o; } if(t>-90){ const m2=(t-y-LY[l])/d; if(m2>my[l]) my[l]=m2; } } }
        for(let l=0;l<4;l++){ const sh=mx[l]/Math.sqrt(1+mx[l]*mx[l]),st=my[l]/Math.sqrt(1+my[l]*my[l]),e=sh+Math.max(0,st-sh)*.72,o=1-e*Math.sqrt(e); A[l][0]+=o; A[l][1]+=ca*o; A[l][2]+=sa*o; if(mo[l]>=0&&sh>.06){ const k=sh*1.1; for(let n=0;n<3;n++) B[l][n]+=rA[mo[l]*3+n]*k; wB[l]+=k; } } }
      const cover=at(cA,x,z); for(let l=0;l<4;l++){ let under=cover>y+LY[l]?.5:1; const p=px(l,0,i,j),q=px(l,1,i,j); P[p]=A[l][0]/AZ*under; P[p+1]=A[l][1]/AZ*2*under; P[p+2]=A[l][2]/AZ*2*under; P[p+3]=l===1?P[px(0,0,i,j)+3]:sun(x,y+LY[l],z); if(!l) sk[j*NP+i]=P[p];
        // the ground below, seen from this height
        const r=1+LY[l]*1.3; let R=0,G=0,Bl=0; for(let n=0;n<5;n++){ const o=clampI(((n===4?z:z+dir[n*3][1]*r)-z0)/c|0,NG-1)*NG+clampI(((n===4?x:x+dir[n*3][0]*r)-x0)/c|0,NG-1); R+=rA[o*3]; G+=rA[o*3+1]; Bl+=rA[o*3+2]; } const w=AZ*.55,t=w+wB[l]; P[q]=(R/5*w+B[l][0])/t; P[q+1]=(G/5*w+B[l][1])/t; P[q+2]=(Bl/5*w+B[l][2])/t; P[q+3]=y; } }
    const d=new Uint16Array(P.length); for(let i=0;i<P.length;i++) d[i]=h2(P[i]); LGU.lgA.value?.dispose(); const t=LGU.lgA.value=new THREE.DataTexture(d,W,NP*2,THREE.RGBAFormat,THREE.HalfFloatType); t.minFilter=t.magFilter=THREE.LinearFilter; t.needsUpdate=true;
    const u=new Uint8Array(NG*NG*4); for(let j=0;j<NG;j++) for(let i=0;i<NG;i++){ const o=j*NG+i; let m=0; for(const[a,e,r]of[[2,0,3],[-2,0,3],[0,2,3],[0,-2,3]]) m+=Math.max(0,(hA[clampI(j+e,NG-1)*NG+clampI(i+a,NG-1)]-hA[o])/(r)-.12); u[o*4]=sA[o]*255; u[o*4+1]=clamp(sk[(j*NP/NG|0)*NP+(i*NP/NG|0)]/1.1-m*.25,0,1)*255; u[o*4+3]=255; }
    LGU.lgG.value?.dispose(); const q=LGU.lgG.value=new THREE.DataTexture(u,NG,NG); q.minFilter=q.magFilter=THREE.LinearFilter; q.needsUpdate=true; LGU.lgO.value.set(x0,z0,1/SZ,0); shades=[]; hearths=hearthsN; hearthsN=[]; ready=true; api.ms=performance.now()-t0; }

  /* ---------- the sky as light ---------- */
  // Reads the small picture of the sky (RGBE, 128 x 64): light on a wall facing each way, scaled to what this battle asks for. Returns the factor for the reflection picture.
  function sky(k,s,D,b){ const E=[0,1,2,3,4].map(()=>[0,0,0]),N=[[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]; let most=0,n=0; for(let y=0;y<32;y++) for(let x=0;x<128;x+=2){ const i=(y*128+x)*4; most+=b[i+1]*Math.pow(2,b[i+3]-136); n++; } most=most/n*5;
    for(let y=0;y<32;y++){ const th=(y+.5)/64*Math.PI,st=Math.sin(th),ct=Math.cos(th); for(let x=0;x<128;x+=2){ const i=(y*128+x)*4,e=Math.pow(2,b[i+3]-136),a=s.az+(D.u-(x+1)/128)*6.28318,v=[Math.sin(a)*st,ct,Math.cos(a)*st]; for(let k=0;k<5;k++){ const w=(v[0]*N[k][0]+v[1]*N[k][1]+v[2]*N[k][2])*st; if(w>0) for(let j=0;j<3;j++) E[k][j]+=Math.min(most,b[i+j]*e)*w*.001534; } } }
    const mean=(E[0][0]*.3+E[0][1]*.59+E[0][2]*.11),K=s.amb/mean,t=new THREE.Color(s.cool??0xffffff),c=[t.r,t.g,t.b]; for(const e of E) for(let j=0;j<3;j++) e[j]*=K*c[j]; const C=(u,f)=>u.value.setRGB(...[0,1,2].map(f)); C(LGU.lgC0,j=>(E[1][j]+E[2][j]+E[3][j]+E[4][j])/4); C(LGU.lgCx,j=>(E[1][j]-E[2][j])/2); C(LGU.lgCz,j=>(E[3][j]-E[4][j])/2); C(LGU.lgCy,j=>E[0][j]-(E[1][j]+E[2][j]+E[3][j]+E[4][j])/4);
    const q=new THREE.Color(s.sun).multiplyScalar(s.si),d=Math.sin(s.el),p=PAL[k]||PAL.noon,g=[0,1,2].map(j=>s.snow?.72:lerp(p[0][j],p[1][j],p[2])*1.05*(s.rain?.7:1)),r=gU.rockT.value; S={sun:[q.r,q.g,q.b],up:E[0],ground:g,rock:[.3*r.r,.26*r.g,.21*r.b]}; LGU.lgY.value.set(1.3,.4,s.cl?.[0]??0,s.cl?.[1]??0); S.glow=[0,1,2].map(j=>g[j]*(S.sun[j]*d+S.up[j])); return {K,most:most*K,tint:c}; }

  /* ---------- the sun's shadows ---------- */
  const mk=(half,dist,far)=>{ const l=new THREE.DirectionalLight(); l.castShadow=true; Object.assign(l.shadow.camera,{left:-half,right:half,top:half,bottom:-half,near:4,far}); l.shadow.camera.updateProjectionMatrix(); l.dist=dist; l.half=half; return l; };
  let q=0,L=null,fr=0,stage=0; const bx=new THREE.Vector3(),by=new THREE.Vector3(),pc=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
  function maps(hi){ const size=[hi?2048:1024,hi?2048:1024,512]; if(!L) L=[mk(13,150,330),mk(54,200,420),mk(.62,2,8)]; L.forEach((l,i)=>{ if(l.shadow.mapSize.x===size[i]&&l.shadow.map) return; l.shadow.map?.depthTexture.dispose(); l.shadow.map?.dispose(); const n=size[i],t=new THREE.DepthTexture(n,n,THREE.UnsignedIntType); t.minFilter=t.magFilter=THREE.LinearFilter; l.shadow.mapSize.set(n,n); l.shadow.map=new THREE.WebGLRenderTarget(n,n,{depthTexture:t,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); l.fresh=true; const o=renderer.getRenderTarget(); renderer.setRenderTarget(l.shadow.map); renderer.clear(); renderer.setRenderTarget(o); fix(l); LGU['lgS'+i].value=t; }); }
  const fix=l=>{ const g=gl(),t=renderer.properties.get(l.shadow.map.depthTexture).__webglTexture; renderer.state.bindTexture(g.TEXTURE_2D,t); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL); }; // the card itself compares depths and smooths the edge
  function level(g){ const n=g==='low'?0:1,was=q; q=n; if(n) maps(g==='high'); stage=g==='high'?0:g==='medium'?1:3; if(was!==n){ pMat.defines={LGQ:n}; pMat.needsUpdate=true; scene.traverse(o=>{ if(o.material) (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true); }); } apply(); }
  const apply=()=>{ LGU.lgT.value.z=q&&stage<2?1:0; };
  // Put a map's box over a place. It moves in whole dots of the map, so edges do not crawl when you walk.
  function aimAt(l,x,y,z,half,grow){ const D=sunL.userData.d,c=l.shadow.camera; if(l.half!==half){ l.half=half; c.left=c.bottom=-half; c.right=c.top=half; c.updateProjectionMatrix(); } bx.crossVectors(UP,D).normalize(); by.crossVectors(D,bx); const t=grow?0:2*half/l.shadow.mapSize.x; let u=bx.x*x+bx.y*y+bx.z*z,v=by.x*x+by.y*y+by.z*z; const w=D.x*x+D.y*y+D.z*z; if(t){ u=Math.round(u/t)*t; v=Math.round(v/t)*t; } pc.set(0,0,0).addScaledVector(bx,u).addScaledVector(by,v).addScaledVector(D,w); l.target.position.copy(pc); l.position.copy(pc).addScaledVector(D,l.dist); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.u=u; l.v=v; l.w=w; }
  // Is this place beyond the wide map? Then a man there gets a painted shadow.
  const beyond=(x,y,z)=>{ if(!q) return true; const l=L[1],u=bx.x*x+bx.y*y+bx.z*z-l.u,v=by.x*x+by.y*y+by.z*z-l.v; return Math.abs(u)>l.half*.9||Math.abs(v)>l.half*.9; };
  const place=()=>{ const e=mode==='play'&&K.eye,c=mode==='menu'?P:camera.position,f=mode==='play'?1:0,sx=Math.sin(P.yaw)*f,sz=Math.cos(P.yaw)*f,a=e?8.5:10,x=c.x+sx*a,z=c.z+sz*a; aimAt(L[0],x,H(x,z)+(kitId==='apache'&&!e?Math.max(0,(P.y-H(P.x,P.z))*.5):.8),z,e||mode!=='play'&&kitId!=='apache'?13:24); if(!(fr%(stage?stage>2?3:2:1))||L[1].fresh){ const X=c.x+sx*30,Z=c.z+sz*30; aimAt(L[1],X,H(X,Z),Z,54); L[1].due=true; } };
  // Your own figure, for its shadow only.
  const mY=new THREE.Matrix4(),mZ=new THREE.Matrix4(),body={}; function you(k){ if(body[k]) return body[k]; const g=k==='sniper'?SNIPER.figure():marineGeo(k==='gunner'),i=new THREE.InstancedMesh(g,crowdMat,1); g.setAttribute('iA',new THREE.InstancedBufferAttribute(new Float32Array([0,.28,0,.06]),4)); g.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array([0,.6]),2)); i.customDepthMaterial=crowdDepth; i.castShadow=true; i.frustumCulled=i.visible=false; scene.add(i); return body[k]=i; }
  // Called in place of the library's own shadow pass.
  function shadows(draw0,proxies,a){ if(a[1]!==scene||!q||!L) return; const go=(i,root)=>{ const l=L[i]; draw0([l],root,a[2]); l.fresh=false; LGU['lgM'+i].value.copy(l.shadow.matrix); },wide=L[1].due; L[1].due=false;
    for(const p of proxies) p.count=p.userData.of.userData.all??p.userData.of.count;
    // near: the men close to you and your own shadow. wide: everybody who is drawn in detail
    const me=mode==='play'&&K.eye&&P.alive?you(kitId):null; if(me){ const k=STANCE.low,w=clamp(k-1,0,1),y=w?STANCE.S.by:P.yaw,b=.12+1.5*w; /* lying, the feet are behind you and the body falls forward over them */ m4.makeRotationY(y).multiply(mY.makeRotationX(1.48*w)).multiply(mZ.makeScale(1,lerp(1-.35*Math.min(1,k),1,w),1)); m4.setPosition(P.x-Math.sin(y)*b,P.y+.14*w,P.z-Math.cos(y)*b); me.setMatrixAt(0,m4); me.instanceMatrix.needsUpdate=true; if(!(fr&1)) ANIM.marine(me); me.visible=true; }
    for(const p of proxies) p.visible=p.count>0&&(!p.userData.ring||p.userData.near); go(0,a[1]); if(wide){ for(const p of proxies) p.visible=p.count>0; go(1,a[1]); } for(const p of proxies) p.visible=false; if(me) me.visible=false;
    const g=mode==='play'&&K.eye&&vm[kitId]; LGU.lgT.value.w=g&&g.visible?1:0; if(g&&g.visible){ camera.getWorldPosition(pc); const d=camera.getWorldDirection(tmpG),x=pc.x+d.x*.42,y=pc.y+d.y*.42-.1,z=pc.z+d.z*.42; aimAt(L[2],x,y,z,.62,1); const on=[]; g.traverse(o=>{ if(o.isMesh&&!o.material.transparent&&!o.castShadow){ o.castShadow=true; on.push(o); } }); const f=g.parent; draw0([L[2]],g,a[2]); LGU.lgM2.value.copy(L[2].shadow.matrix); for(const o of on) o.castShadow=false; } }
  const tmpG=new THREE.Vector3();

  /* ---------- smoke throws shade ---------- */
  // All puffs, drawn as the sun sees them into a small picture laid over the wide map: r = how thick, g = how far along the ray.
  let sRT=null,sS=null,sM=null; function smoke(){ if(!sRT){ sRT=new THREE.WebGLRenderTarget(256,256,{type:THREE.HalfFloatType,depthBuffer:false}); LGU.lgF.value=sRT.texture; sS=new THREE.Scene(); sM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,toneMapped:false,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,uniforms:{m:{value:LGU.lgM1.value},k:{value:1}},
      vertexShader:'attribute vec4 aC; attribute vec2 aS; uniform mat4 m; uniform float k; varying vec2 a; void main(){ vec4 p=m*vec4(position,1.); gl_Position=vec4(p.xy*2.-1.,0.,1.); gl_PointSize=max(1.,aS.x*k); a=vec2(aC.r>1.||aS.x<.25?0.:aC.a,p.z); if(a.x<=0.) gl_Position=vec4(9.); }',
      fragmentShader:'varying vec2 a; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float o=a.x*(1.-d)*(1.-d); gl_FragColor=vec4(o,o*a.y,0.,1.); }'}); const p=new THREE.Points(pg,sM); p.frustumCulled=false; sS.add(p); }
    sM.uniforms.k.value=256/(2*L[1].half); const o=renderer.getRenderTarget(),c=renderer.getClearAlpha(); renderer.getClearColor(mC); renderer.setClearColor(0,0); renderer.setRenderTarget(sRT); renderer.clear(); renderer.render(sS,camera); renderer.setRenderTarget(o); renderer.setClearColor(mC,c); }

  /* ---------- lights that last a moment ---------- */
  // Muzzle flashes, blasts and fires wait in one list; the four that matter most to your eyes are lit.
  const lamps=Array.from({length:24},()=>({l:0})); let li=0;
  const flash=(x,y,z,power,range=18,life=.09,c)=>{ const o=lamps[li]; li=(li+1)%lamps.length; Object.assign(o,{x,y,z,p:power,r:range,l:life,L:life,c:c||[1,.66,.34],fire:0}); return o; };
  const fire=(x,y,z,power,range,life)=>{ const o=flash(x,y,z,power,range,life,[1,.5,.17]); o.fire=1; return o; };
  let hearths=[],hearthsN=[]; const hearth=(x,y,z,p,r)=>hearthsN.push({x,y,z,p,r,c:[1,.47,.16]}); // fires that burn all day
  const pick4=[]; function lampsFrame(dt){ pick4.length=0; for(const o of hearths){ o.now=o.p*(.8+.14*Math.sin(time*11+o.x)+.1*Math.sin(time*23+o.z)); o.w=o.now*o.r/(6+Math.hypot(o.x-camera.position.x,o.y-camera.position.y,o.z-camera.position.z))*.6; if(o.w>.15) pick4.push(o); } for(const o of lamps){ if(o.l<=0) continue; o.l-=dt; if(o.l<=0) continue; const u=o.l/o.L; o.now=o.p*(o.fire?Math.min(1,u*2.5)*(.75+.25*Math.sin(time*31+o.x)*Math.sin(time*17+o.z)):u*u); o.w=o.now*o.r/(6+Math.hypot(o.x-camera.position.x,o.y-camera.position.y,o.z-camera.position.z)); pick4.push(o); }
    if(muzzle&&muzzle.intensity>.05){ muzzle.getWorldPosition(pc); pick4.push({x:pc.x,y:pc.y,z:pc.z,r:13,now:muzzle.intensity*.55,c:[1,.7,.38],w:99}); } pick4.sort((a,b)=>b.w-a.w); const n=Math.min(4,pick4.length); for(let i=0;i<n;i++){ const o=pick4[i]; LGU.lgL.value[i].set(o.x,o.y,o.z,o.r); LGU.lgLc.value[i].set(o.c[0]*o.now,o.c[1]*o.now,o.c[2]*o.now); } LGU.lgK.value=n; }

  /* ---------- eyes ---------- */
  // The mean light of the picture, in one dot, drifting slowly: the film pass opens or closes by it.
  let mRT=null,mQ=null; function meter(r,rb){ if(!mRT){ mRT=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); mQ=new THREE.FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,transparent:true,uniforms:{t:{value:null},a:{value:1}},vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:`uniform sampler2D t; uniform float a; void main(){ float s=0.,w=0.; for(int i=0;i<64;i++){ vec2 p=(vec2(mod(float(i),8.),floor(float(i)/8.))+.5)/8.; float k=1.2-length(p-.5); s+=k*log2(clamp(dot(textureLod(t,p,0.).rgb,vec3(.3,.59,.11)),.004,3.)); w+=k; } gl_FragColor=vec4(vec3(s/w),a); }`})); }
    const u=mQ.material.uniforms; u.t.value=rb.texture; u.a.value=first?1:clamp(dtL*.9,.004,.2); first=false; const c=r.autoClear; r.autoClear=false; r.setRenderTarget(mRT); mQ.render(r); r.autoClear=c; return mRT.texture; }
  let first=true,dtL=.016;

  /* ---------- every picture ---------- */
  function frame(){ if(!ready) return; fr++; if(!q||!L) return; place(); if(stage<2) smoke(); }
  const step=dt=>{ dtL=dt; const y=LGU.lgY.value; y.x+=dt*.016; y.y+=dt*.007; lampsFrame(dt); };
  // What Auto may take away, dearest first, before it blurs the picture: shafts of light; then shade from smoke and the steady wide map.
  const less=()=>{ if(!q||stage>2) return false; stage++; apply(); return true; },more=()=>{ const m=gfx==='high'?0:1; if(!q||stage<=m) return false; stage--; apply(); return true; };
  const api={land,hearth,sky,shade,level,shadows,frame,step,flash,fire,meter,less,more,beyond,lamps,reset(){ first=true; for(const o of lamps) o.l=0; if(L) L[1].fresh||(L[1].due=true); },get q(){ return q; },get stage(){ return stage; },get shafts(){ return q&&stage<1; },get now(){ return S; },get maps(){ return L; },ms:0}; return api; })();
