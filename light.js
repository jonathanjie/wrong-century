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
  lgL:{value:Array.from({length:4},()=>new THREE.Vector4())},lgLc:{value:Array.from({length:4},()=>new THREE.Vector3())},lgK:{value:0},
  lgE:{value:null},lgEk:{value:new THREE.Vector4(0,0,1,0)},lgEt:{value:0}}; // camp fires that stay put, seen from above (night.js): the picture, where it lies and how strong, the time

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

const LG_LAMPS=`uniform vec4 lgL[4]; uniform vec3 lgLc[4]; uniform float lgK,lgEt; uniform sampler2D lgE; uniform vec4 lgEk;
vec3 lgLamps(vec3 P,vec3 N,float soft){ vec3 c=vec3(0.);
 // thirty fires cost one reading: r = how bright here, gba = where from, weighted by how bright
 if(lgEk.w>0.){ vec4 m=textureLod(lgE,(P.xz-lgEk.xy)*lgEk.z+.5,0.); if(m.r>.002){ vec3 d=vec3(m.g,m.a,m.b)/m.r-vec3(0.,P.y,0.); vec2 a=floor((P.xz+d.xz)*.5+.5); float h=dot(a,vec2(1.7,3.1)),q=dot(d.xz,d.xz)+1.,w=.88+.07*sin(lgEt*9.+h)+.05*sin(lgEt*17.3+h*2.)+.05*sin(lgEt*5.1+h*3.);
  c+=vec3(1.,.43,.13)*(m.r*lgEk.w*w*q/(q+d.y*d.y*.6)*max(0.,(dot(N,d)*inversesqrt(dot(d,d)+.3)+soft)/(1.+soft))); } } for(int i=0;i<4;i++){ if(float(i)<lgK){ vec3 d=lgL[i].xyz-P; float r=dot(d,d),q=r/(lgL[i].w*lgL[i].w); if(q<1.){ q=1.-q*q; c+=lgLc[i]*(q*q/(1.+r*.12))*max(0.,(dot(N,d)*inversesqrt(r+.01)+soft)/(1.+soft)); } } } return c; }`;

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
  tonemapping_fragment:THREE.ShaderChunk.tonemapping_fragment.replace('gl_FragColor.rgb=toneMapping','#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeC(normalize(vHz)),hazeF(vHz,hzY,fogDensity));\n#endif\n gl_FragColor.rgb = toneMapping'),
  fog_fragment:`#if defined(USE_FOG) && !defined(TONE_MAPPING)
 gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(hazeC(normalize(vHz)),1.)).rgb,hazeF(vHz,hzY,fogDensity));
#endif`});
// boot.js binds the probe and lighting terms inside the node material's
// direct and indirect lighting stages. All materials share these uniforms.
Object.assign(THREE.ShaderLib.standard.uniforms,HZ,LGU);

const LIGHT=(()=>{
  /* ---------- the stored light of a battlefield ---------- */
  const SZ=288,NP=96,LY=[.4,1.52,5.8,22],NG=192,AZ=12; let cx=0,cz=20,shades=[],S={},ready=false;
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
  // Reuse Three's own r188 shadow pass, including skinning, alpha tests and the
  // crowd's position nodes. We schedule it here because the two world maps
  // refresh at different rates and the weapon has its own scene and camera.
  function makeSun(half, dist, near, far) {
    const light = new THREE.DirectionalLight();
    const camera = light.shadow.camera;
    Object.assign(camera, {
      left:-half, right:half, top:half, bottom:-half, near, far,
      coordinateSystem:renderer.coordinateSystem
    });
    camera.layers.enable(1); // simplified crowd and vehicle casters
    camera.updateProjectionMatrix();
    light.dist = dist;
    light.half = half;
    light.pass = new THREE.ShadowNode(light);
    return light;
  }
  let q=0,L=null,fr=0,stage=0;
  const bx=new THREE.Vector3(),by=new THREE.Vector3(),pc=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);

  function maps(hi) {
    const size = hi ? 2048 : 1024;
    // The gun is only two metres from its light. A four-metre near plane
    // like the world cameras would clip the entire weapon.
    if (!L) L = [makeSun(13,150,4,330), makeSun(54,200,4,420), makeSun(.62,2,.1,8)];
    L.forEach((light,i) => {
      const n = i===2 ? 512 : size;
      const shadow = light.shadow;
      if (shadow.map?.width === n) return;
      shadow.map?.dispose();
      const depth = new THREE.DepthTexture(n,n,THREE.UnsignedIntType);
      depth.minFilter = depth.magFilter = THREE.LinearFilter;
      depth.compareFunction = THREE.LessEqualCompare;
      shadow.mapSize.set(n,n);
      // Only the depth attachment is sampled. A single colour channel
      // keeps Three's standard shadow output valid at minimal cost.
      const target = new THREE.RenderTarget(n,n,{depthTexture:depth,format:THREE.RedFormat});
      shadow.map = light.pass.shadowMap = target;
      light.fresh = true;
      LGU['lgS'+i].value = depth;
    });
  }

  function level(g) {
    const old = q;
    q = g==='low' ? 0 : 1;
    if (q) maps(g==='high');
    stage = g==='high' ? 0 : g==='medium' ? 1 : 3;
    if (old !== q) {
      pMat.defines = {...pMat.defines,LGQ:q};
      pMat.needsUpdate = true;
      scene.traverse(o => {
        if (!o.material) return;
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of materials) m.needsUpdate = true;
      });
    }
    apply();
  }
  const apply=()=>{ LGU.lgT.value.z=q&&stage<2?1:0; };

  // Snap the centre in the sun's right/up basis so a camera movement never
  // slides the shadow grid across stationary terrain. The gun moves with us.
  function aimAt(light,x,y,z,half,gun=false) {
    const D=sunL.userData.d, c=light.shadow.camera;
    if (light.half!==half) {
      light.half=half;
      c.left=c.bottom=-half;
      c.right=c.top=half;
      c.updateProjectionMatrix();
    }
    bx.crossVectors(UP,D).normalize();
    by.crossVectors(D,bx);
    pc.set(x,y,z);
    const texel=2*half/light.shadow.mapSize.x;
    const u=bx.dot(pc), v=by.dot(pc);
    light.u=gun ? u : Math.round(u/texel)*texel;
    light.v=gun ? v : Math.round(v/texel)*texel;
    light.target.position.copy(pc).addScaledVector(bx,light.u-u).addScaledVector(by,light.v-v);
    light.position.copy(light.target.position).addScaledVector(D,light.dist);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
  }

  function beyond(x,y,z) {
    if (!q) return true;
    const wide=L[1];
    const u=bx.x*x+bx.y*y+bx.z*z-wide.u, v=by.x*x+by.y*y+by.z*z-wide.v;
    return Math.max(Math.abs(u),Math.abs(v)) > wide.half*.9;
  }

  // Run before CROWD.view() so its culling uses this frame's shadow bounds.
  function place() {
    if (!q || !ready) return;
    const eye=mode==='play' && K.eye, c=mode==='menu' ? P : camera.position;
    const sx=mode==='play' ? Math.sin(P.yaw) : 0, sz=mode==='play' ? Math.cos(P.yaw) : 0;
    const lead=SNIPER.focus(eye ? 8.5 : 10), x=c.x+sx*lead, z=c.z+sz*lead;
    const height=kitId==='apache' && !eye ? Math.max(0,(P.y-H(P.x,P.z))*.5) : .8;
    const close=eye || (mode!=='play' && kitId!=='apache');
    aimAt(L[0],x,H(x,z)+height,z,close && SNIPER.zoom()===1 ? 13 : 24);
    const interval=stage===0 ? 1 : stage>2 ? 3 : 2;
    if (fr%interval===0 || L[1].fresh) {
      const far=SNIPER.focus(30), X=c.x+sx*far,Z=c.z+sz*far; // through the scope both maps lie where he looks
      aimAt(L[1],X,H(X,Z),Z,54);
      L[1].due=true;
    }
  }

  // Your own figure only appears in the shadow cameras, on layer one.
  const mY=new THREE.Matrix4(),mZ=new THREE.Matrix4(),body={};
  function you(k) {
    if (!body[k]) {
      const geo=k==='sniper'?SNIPER.figure():marineGeo(k==='gunner');
      geo.setAttribute('iA',new THREE.InstancedBufferAttribute(new Float32Array([0,.28,0,.06]),4));
      geo.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array([0,.6]),2));
      const mesh=body[k]=new THREE.InstancedMesh(geo,crowdMat,1);
      mesh.slBind=CROWD.lone;
      mesh.layers.set(1);
      mesh.castShadow=true;
      mesh.frustumCulled=false;
      mesh.visible=false;
      scene.add(mesh);
    }
    const mesh=body[k];
    const low=STANCE.low, prone=clamp(low-1,0,1);
    const yaw=prone ? STANCE.S.by : P.yaw;
    const back=.12+1.5*prone;
    // Move the feet back as the upper body drops into the prone position.
    m4.makeRotationY(yaw).multiply(mY.makeRotationX(1.48*prone));
    m4.multiply(mZ.makeScale(1,lerp(1-.35*Math.min(1,low),1,prone),1));
    m4.setPosition(P.x-Math.sin(yaw)*back,P.y+.14*prone,P.z-Math.cos(yaw)*back);
    mesh.setMatrixAt(0,m4);
    mesh.instanceMatrix.needsUpdate=true;
    if (!(fr&1) || !mesh.visible) ANIM.marine(mesh);
    return mesh;
  }

  const gunScene=new THREE.Scene(), gunDirection=new THREE.Vector3(), changed=[];
  function drawShadow(i,root) {
    const light=L[i];
    light.pass.updateShadow({renderer,scene:root,camera});
    light.fresh=false;
    LGU['lgM'+i].value.copy(light.shadow.matrix);
  }

  function shadows() {
    if (!q || !ready) return;
    if (L[0].fresh || L[1].fresh) place();
    const me=mode==='play' && K.eye && P.alive ? you(kitId) : null;
    for (const model of Object.values(body)) model.visible=model===me;
    // ShadowNode normally runs from within a scene render. Since we run
    // before it, commit all poses first, once for all three shadow passes.
    scene.updateMatrixWorld();
    drawShadow(0,scene);
    if (L[1].due) {
      drawShadow(1,scene);
      L[1].due=false;
    }
    const gun=mode==='play' && K.eye && vm[kitId];
    LGU.lgT.value.w=gun?.visible ? 1 : 0;
    if (!gun?.visible) return;

    camera.getWorldPosition(pc);
    camera.getWorldDirection(gunDirection);
    const long=kitId==='sniper'; // the long rifle needs a wider map
    pc.addScaledVector(gunDirection,long?.5:.42);
    aimAt(L[2],pc.x,pc.y-.1,pc.z,long?.95:.62,true);
    // Borrow the already positioned weapon without reparenting it away
    // from the eye camera, or drawing the entire battlefield a third time.
    gunScene.children.push(gun);
    try {
      gun.traverseVisible(o=>{
        if (o.isMesh && !o.material.transparent && !o.castShadow) {
          o.castShadow=true;
          changed.push(o);
        }
      });
      drawShadow(2,gunScene);
    } finally {
      gunScene.children.length=0;
      for (const mesh of changed) mesh.castShadow=false;
      changed.length=0;
    }
  }

  /* ---------- smoke throws shade ---------- */
  // All puffs, drawn as the sun sees them into a small picture laid over the wide map: r = how thick, g = how far along the ray.
  let sRT=null,sS=null,sM=null,smokePoints=null; function smoke(){ if(!sRT){ sRT=new THREE.RenderTarget(256,256,{type:THREE.HalfFloatType,depthBuffer:false}); LGU.lgF.value=sRT.texture; sS=new THREE.Scene(); sM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,toneMapped:false,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,uniforms:{m:{value:LGU.lgM1.value},k:{value:1}},
      vertexShader:'attribute vec4 aC; attribute vec2 aS; uniform mat4 m; uniform float k; varying vec2 a; void main(){ vec4 p=m*vec4(position,1.); gl_Position=vec4(p.xy*2.-1.,0.,1.); gl_PointSize=max(1.,aS.x*k); a=vec2(aC.r>1.||aS.x<.25?0.:aC.a,p.z); if(a.x<=0.) gl_Position=vec4(9.); }',
      fragmentShader:'varying vec2 a; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float o=a.x*(1.-d)*(1.-d); gl_FragColor=vec4(o,o*a.y,0.,1.); }'}); const p=smokePoints=new THREE.Points(pg,sM); p.frustumCulled=false; sS.add(p); }
    smokePoints.setActive(points.geometry.instanceCount);
    sM.uniforms.k.value=256/(2*L[1].half); const o=renderer.getRenderTarget(),c=renderer.getClearAlpha(); renderer.getClearColor(mC); renderer.setClearColor(0,0); renderer.setRenderTarget(sRT); renderer.clear(); renderer.render(sS,camera); renderer.setRenderTarget(o); renderer.setClearColor(mC,c); }

  /* ---------- lights that last a moment ---------- */
  // Muzzle flashes, blasts and fires wait in one list; the four that matter most to your eyes are lit.
  const lamps=Array.from({length:24},()=>({l:0})); let li=0;
  const flash=(x,y,z,power,range=18,life=.09,c)=>{ const o=lamps[li]; li=(li+1)%lamps.length; Object.assign(o,{x,y,z,p:power,r:range,l:life,L:life,c:c||[1,.66,.34],fire:0}); return o; };
  const fire=(x,y,z,power,range,life)=>{ const o=flash(x,y,z,power,range,life,[1,.5,.17]); o.fire=1; return o; };
  let hearths=[],hearthsN=[]; const hearth=(x,y,z,p,r)=>hearthsN.push({x,y,z,p,r,c:[1,.47,.16]}); // fires that burn all day
  const carried=[]; // torches in men's hands, filled by night.js: {x,y,z,i,r,c,on}
  const pick4=[]; function lampsFrame(dt){ pick4.length=0; for(const o of hearths){ o.now=o.p*(.8+.14*Math.sin(time*11+o.x)+.1*Math.sin(time*23+o.z)); o.w=o.now*o.r/(6+Math.hypot(o.x-camera.position.x,o.y-camera.position.y,o.z-camera.position.z))*.6; if(o.w>.15) pick4.push(o); } for(const o of lamps){ if(o.l<=0) continue; o.l-=dt; if(o.l<=0) continue; const u=o.l/o.L; o.now=o.p*(o.fire?Math.min(1,u*2.5)*(.75+.25*Math.sin(time*31+o.x)*Math.sin(time*17+o.z)):u*u); o.w=o.now*o.r/(6+Math.hypot(o.x-camera.position.x,o.y-camera.position.y,o.z-camera.position.z)); pick4.push(o); }
    for(const o of carried) if(o.on){ o.now=o.i*5.2*(.86+.09*Math.sin(time*10+o.x)+.08*Math.sin(time*19+o.z)); o.w=o.now*o.r/(6+Math.hypot(o.x-camera.position.x,o.y-camera.position.y,o.z-camera.position.z)); if(o.w>.1) pick4.push(o); }
    if(muzzle&&muzzle.intensity>.05){ muzzle.getWorldPosition(pc); pick4.push({x:pc.x,y:pc.y,z:pc.z,r:13,now:muzzle.intensity*.55,c:[1,.7,.38],w:99}); } pick4.sort((a,b)=>b.w-a.w); const n=Math.min(4,pick4.length); for(let i=0;i<n;i++){ const o=pick4[i]; LGU.lgL.value[i].set(o.x,o.y,o.z,o.r); LGU.lgLc.value[i].set(o.c[0]*o.now,o.c[1]*o.now,o.c[2]*o.now); } LGU.lgK.value=n; }

  /* ---------- eyes ---------- */
  // The mean light of the picture, in one dot, drifting slowly: the film pass opens or closes by it.
  let mRT=null,mQ=null; function meter(r,rb){ if(!mRT){ mRT=new THREE.RenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); mQ=new THREE.FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,transparent:true,uniforms:{t:{value:null},a:{value:1},v:{value:new THREE.Vector2(1,1)}},vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:`uniform sampler2D t; uniform float a; uniform vec2 v; void main(){ float s=0.,w=0.; for(int i=0;i<64;i++){ vec2 p=(vec2(mod(float(i),8.),floor(float(i)/8.))+.5)/8.; float k=1.2-length(p-.5); s+=k*log2(clamp(dot(textureLod(t,(p-.5)*v+.5,0.).rgb,vec3(.3,.59,.11)),.004,3.)); w+=k; } gl_FragColor=vec4(vec3(s/w),a); }`})); }
    const u=mQ.material.uniforms; u.t.value=rb.texture; SNIPER.window(u.v.value); /* a scope shows the eye only its own round picture */ u.a.value=first?1:clamp(dtL*.9,.004,.2); first=false; const c=r.autoClear; r.autoClear=false; r.setRenderTarget(mRT); mQ.render(r); r.autoClear=c; return mRT.texture; }
  let first=true,dtL=.016;

  /* ---------- every picture ---------- */
  function frame(){ if(!ready) return; fr++; if(!q||!L) return; shadows(); if(stage<2) smoke(); }
  const step=dt=>{ dtL=dt; const y=LGU.lgY.value; y.x+=dt*.016; y.y+=dt*.007; lampsFrame(dt); };
  // What Auto may take away, dearest first, before it blurs the picture: shafts of light; then shade from smoke and the steady wide map.
  const less=()=>{ if(!q||stage>2) return false; stage++; apply(); return true; },more=()=>{ const m=gfx==='high'?0:1; if(!q||stage<=m) return false; stage--; apply(); return true; };
  const api={land,hearth,sky,shade,level,shadows,shadowX:bx,shadowY:by,place,frame,step,flash,fire,meter,less,more,beyond,lamps,carried,reset(){ first=true; for(const o of lamps) o.l=0; if(L) L[1].fresh=true; },get q(){ return q; },get stage(){ return stage; },get shafts(){ return q&&stage<1; },get now(){ return S; },get maps(){ return L; },ms:0}; return api; })();
