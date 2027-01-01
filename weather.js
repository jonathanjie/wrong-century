// Weather: snow, rain, blown dust and ash. One draw for all of it. Every flake is a small quad with four random numbers; where it is, how fast
// it goes, how long its streak is and what light falls on it are worked out on the graphics card. The processor only says how hard it comes down.
// Loads after lands.js. AIR says what each kind of weather is made of. A battle may carry `air`: [[second, strength 0..1], ...].
const AIR={
  // n: flakes at high, medium, low. fall: m/s down. wind: m/s at full strength [x,z]. flut: how far it wanders, m. size: m. shut: length of streak, s. big: share of soft gusts. close: how much it thickens the haze
  snow:{n:[46000,17000,5200],fall:1.5,wind:[5.2,-1.6],flut:.34,size:.022,shut:.021,c:[1,1,1],a:.86,big:.012,close:2.3,base:.42},
  rain:{n:[20000,8500,3200],fall:12.5,wind:[2.4,-.8],flut:.02,size:.007,shut:.03,c:[.82,.87,.92],a:.34,big:.004,close:.5,base:.5},
  dust:{n:[9000,4200,1500],fall:.12,wind:[6.5,2.2],flut:.5,size:.011,shut:.016,c:[.78,.6,.38],a:.5,big:.075,close:.25,base:.35},
  ash:{n:[6000,2600,900],fall:.35,wind:[1.6,.4],flut:.6,size:.018,shut:.01,c:[.22,.2,.19],a:.7,big:0,close:0,base:.4}};
const WX=(()=>{
  const L=4,N=AIR.snow.n[0],SH=80,roofs=new Float32Array(SH*SH).fill(-999),shT=new THREE.DataTexture(roofs,SH,SH,THREE.RedFormat,THREE.FloatType); shT.needsUpdate=true;
  const U2={...HZ,uT:U.t,tN:{value:NT},tSh:{value:shT},shC:{value:new THREE.Vector3(0,0,0)},off:{value:V(0,0,0)},vel:{value:V(0,0,0)},cam:{value:V(0,0,0)},flut:{value:0},size:{value:new THREE.Vector3()},tint:{value:new THREE.Vector4()},big:{value:0},px:{value:.001},fd:pMat.uniforms.fd,amb:pMat.uniforms.amb,light:pMat.uniforms.light,lp:{value:Array.from({length:L},()=>new THREE.Vector4(0,-999,0,1))},lc:{value:Array.from({length:L},()=>V(0,0,0))}};
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:U2,
   vertexShader:`attribute vec4 aS; varying vec2 q; varying float asp,al,soft; varying vec3 k; uniform float uT,flut,big,px,fd; uniform vec3 off,vel,cam,size,shC; uniform vec4 tint; uniform sampler2D tSh; uniform vec4 lp[${L}]; uniform vec3 lc[${L}]; uniform vec3 amb,light; ${HAZE}
   void main(){ float s=fract(aS.w*57.31),near=step(.45,fract(aS.w*13.7)); vec3 B=mix(vec3(15.,11.,15.),vec3(64.,26.,64.),near),C=cameraPosition+vec3(0.,mix(1.,7.,near),0.);
    vec3 p=aS.xyz*B+off*(.72+.56*s); p=C+mod(p-C+B*.5,B)-B*.5;
    // the gusts that bend the trees and the grass carry the flakes too
    float w=sin(uT*1.9+p.x*.25+p.z*.18)+.5*sin(uT*4.3+p.x*.9),a=uT*(1.1+s)+aS.x*40.; vec3 d=vec3(sin(a),.45*sin(a*1.7+2.),cos(a*.83)),e=vec3(cos(a),.76*cos(a*1.7+2.),-.83*sin(a*.83)); p+=d*flut+vec3(w,0.,w*.6)*flut*.5;
    vec3 v=vel*(.72+.56*s)+e*flut*(1.1+s)-cam; soft=step(s,big); float r=size.x*(.55+.9*fract(s*91.7))*mix(1.,55.,soft);
    vec4 m=viewMatrix*vec4(p,1.),n=viewMatrix*vec4(p+v*size.y*mix(1.,8.,soft),1.); float z=max(.05,-m.z),want=max(r,.62*px*z); al=tint.a*min(1.,(r*r)/(want*want)*1.6)*mix(1.,.11,soft); r=want;
    vec2 D=n.xy-m.xy; float l=length(D); D=l>1e-5?D/l:vec2(0.,1.); l=min(l,r*26.); asp=1.+l/(2.*r); q=position.xy*2.; m.xy+=D*(l*.5+r)*q.y+vec2(-D.y,D.x)*r*q.x; al*=mix(1.,1./sqrt(asp),.55);
    vec3 E=p-C; float ed=max(max(abs(E.x)/B.x,abs(E.z)/B.z),abs(E.y)/B.y)*2.; al*=smoothstep(1.,.78,ed)*smoothstep(mix(.25,1.5,soft),mix(.7,5.,soft),z);
    // no snow under a roof
    vec2 g=(p.xz-shC.xy)/${SH.toFixed(1)}+.5; if(g.x>0.&&g.y>0.&&g.x<1.&&g.y<1.&&p.y<texture2D(tSh,g).r) al=0.;
    k=tint.rgb*(amb*1.25+light*.62); for(int i=0;i<${L};i++){ vec3 o=lp[i].xyz-p; k+=tint.rgb*lc[i]/(1.+dot(o,o)*lp[i].w); } vec3 o=p-cameraPosition; float f=hazeF(o,hzY,fd); k=mix(k,hazeC(normalize(o)),f*.8); al*=1.-f*.55;
    gl_Position=projectionMatrix*m; if(al<.012) gl_Position=vec4(0.,0.,-9.,1.); }`,
   fragmentShader:`varying vec2 q; varying float asp,al,soft; varying vec3 k; uniform sampler2D tN; void main(){ float y=max(0.,abs(q.y)*asp-(asp-1.)),d=length(vec2(q.x,y)); if(d>1.) discard; float a=mix(smoothstep(1.,.3,d),smoothstep(1.,.0,d)*(.4+1.2*texture2D(tN,q*.11+k.xy).g),soft)*al; gl_FragColor=vec4(k,a);
   #include <tonemapping_fragment>
   #include <encodings_fragment>
   }`});
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0].map(v=>v/2),3)); g.setIndex([0,1,2,0,2,3]); { const a=new Float32Array(N*4); let s=5; for(let i=0;i<a.length;i++){ s=s*16807%2147483647; a[i]=s/2147483647; } g.setAttribute('aS',new THREE.InstancedBufferAttribute(a,4)); }
  const mesh=new THREE.Mesh(g,mat); mesh.frustumCulled=false; mesh.renderOrder=6; mesh.visible=false; scene.add(mesh);
  let kind=null,S=0,set=0,own=[],lastC=V(0,0,0),shAt=[1e9,1e9,null],fadeT=0; const sparks=Array.from({length:3},()=>({x:0,y:-999,z:0,v:0}));
  const kindOf=()=>{ const s=SKIES[battle.sky]; return s.air||(s.snow?'snow':s.rain?'rain':null); };
  // How hard it comes down at this moment of the battle.
  const level=t=>{ const A=battle.air,b=AIR[kind].base; if(!A) return b*(1+.25*Math.sin(t*.05)+.15*Math.sin(t*.13+2)); let p=A[0]; for(const q of A){ if(q[0]>t) return lerp(p[1],q[1],clamp((t-p[0])/Math.max(.01,q[0]-p[0]),0,1)); p=q; } return p[1]; };
  function start(){ kind=kindOf(); S=kind?level(0):0; set=kind==='snow'?.35:0; shAt[2]=null; off0(); for(const s of sparks) s.v=0; capU.value=set; }
  const off0=()=>U2.off.value.set(0,0,0);
  // A bright thing that lasts a moment: muzzle flash, gun, shell.
  function spark(x,y,z,v){ if(!kind) return; let b=sparks[0]; for(const s of sparks) if(s.v<b.v) b=s; if(v>b.v){ b.x=x; b.y=y; b.z=z; b.v=v; } }
  // The roofs round the player, as heights in a square of eighty metres.
  function shelter(){ const c=camera.position; if(shAt[2]===T&&Math.hypot(c.x-shAt[0],c.z-shAt[1])<9) return; shAt=[c.x,c.z,T]; const X=Math.round(c.x),Z=Math.round(c.z); U2.shC.value.set(X,Z,0); roofs.fill(-999); for(const r of T.roofs||[]){ const R=(r.w+r.d)*.5; if(Math.abs(r.x-X)>SH/2+R||Math.abs(r.z-Z)>SH/2+R) continue; const k=Math.cos(r.ry),s=Math.sin(r.ry),i0=Math.max(0,Math.floor(r.x-R-X+SH/2)),i1=Math.min(SH-1,Math.ceil(r.x+R-X+SH/2)),j0=Math.max(0,Math.floor(r.z-R-Z+SH/2)),j1=Math.min(SH-1,Math.ceil(r.z+R-Z+SH/2)); for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=i+.5-SH/2+X-r.x,z=j+.5-SH/2+Z-r.z; if(Math.abs(x*k-z*s)<r.w/2&&Math.abs(x*s+z*k)<r.d/2) roofs[j*SH+i]=Math.max(roofs[j*SH+i],r.y); } } shT.needsUpdate=true; }
  function step(dt){ if(kindOf()!==kind) start(); mesh.visible=!!kind; if(!kind){ fog=1; return; } const A=AIR[kind],q=gfx==='high'?0:gfx==='medium'?1:2; S+=(clamp(level(mode==='play'?time:0),0,1)-S)*(1-Math.exp(-dt*.7));
    g.instanceCount=Math.round(A.n[q]*S*(.5+.5*PERF.ease)); const gust=1+.3*Math.sin(time*.21)+.18*Math.sin(time*.53+1),w=(.35+.65*S)*gust; U2.vel.value.set(A.wind[0]*w,-A.fall*(.8+.4*S),A.wind[1]*w); U2.off.value.addScaledVector(U2.vel.value,dt);
    const c=camera.position; if(dt>0){ U2.cam.value.subVectors(c,lastC).divideScalar(Math.max(dt,.004)); if(U2.cam.value.length()>45) U2.cam.value.set(0,0,0); } lastC.copy(c); U2.flut.value=A.flut; U2.size.value.set(A.size,A.shut,0); U2.tint.value.set(...A.c,A.a); U2.big.value=A.big*(.4+S); U2.px.value=2*Math.tan(camera.fov*Math.PI/360)/(innerHeight*renderer.getPixelRatio()); fog=1+A.close*S*S*(.9+.1*gust);
    // what shines on it
    const P4=U2.lp.value,C4=U2.lc.value; let n=0; for(const s of sparks){ s.v*=Math.exp(-dt*13); P4[n].set(s.x,s.y,s.z,.09); C4[n++].set(1,.72,.42).multiplyScalar(s.v); } if(muzzle&&muzzle.intensity>.3){ muzzle.getWorldPosition(tmpP); P4[0].set(tmpP.x,tmpP.y,tmpP.z,.5); C4[0].set(1,.75,.45).multiplyScalar(muzzle.intensity*1.1); } if(flashL.intensity>.4){ const p=flashL.position; P4[1].set(p.x,p.y,p.z,.03); C4[1].set(1,.66,.34).multiplyScalar(flashL.intensity*.8); }
    let b=null,bd=1600; for(const f of T.fires||[]){ const d=(f.x-c.x)**2+(f.z-c.z)**2; if(d<bd){ bd=d; b=f; } } if(b){ P4[3].set(b.x,b.y,b.z,.16); C4[3].set(1,.5,.16).multiplyScalar(b.s*(1.5+.35*Math.sin(time*9)+.2*Math.sin(time*23))); } else C4[3].set(0,0,0);
    shelter();
    if(kind==='snow'){ set=Math.min(1,set+dt*S*.006); capU.value=set; if((fadeT+=dt*S)>2.2){ fadeT=0; fading=true; } } }
  let fog=1,fading=false;
  // Tracks fill with new snow: the map of trodden ground (look.js) is wiped a little thinner every few seconds.
  const wipe=new THREE.FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.SrcAlphaFactor,vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:'void main(){ gl_FragColor=vec4(.992,.99,.968,1.); }'}));
  function fill(){ if(!fading) return false; fading=false; wipe.render(renderer); return true; }
  return {start,step,spark,fill,mesh,get kind(){ return kind; },get S(){ return S; },get fog(){ return fog; },get filling(){ return fading; },get settled(){ return set; }}; })();
