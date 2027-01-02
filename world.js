// Renderer, materials, sky, terrain, plants, particles, sound.
const V=(x,y,z)=>new THREE.Vector3(x,y,z), clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];
const COARSE=matchMedia('(pointer:coarse)').matches;
const store={get(k,d){ try{ return JSON.parse(localStorage.getItem('wc.'+k))??d; }catch{ return d; } },set(k,v){ try{ localStorage.setItem('wc.'+k,JSON.stringify(v)); }catch{} }};
let gfx=store.get('gfx','auto'); if(gfx==='auto') gfx=COARSE?'low':'high'; // auto.js decides
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('view'),antialias:true,powerPreference:'high-performance'});
renderer.physicallyCorrectLights=false; renderer.outputEncoding=THREE.sRGBEncoding; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(70,1,.04,900); scene.add(camera); camera.rotation.order='YXZ';
const U={t:{value:0}}; // shared clock for shaders

/* ---------- pictures ---------- */
const loadT=new THREE.TextureLoader(); let pend=0,seen=0; const AN=Math.min(8,renderer.capabilities.getMaxAnisotropy());
function tex(f,srgb,rep=true,most=0){ const t=loadT.load('assets/'+f,t=>{ if(most&&t.image.width>most){ const c=document.createElement('canvas'); c.width=c.height=most; c.getContext('2d').drawImage(t.image,0,0,most,most); t.image=c; } seen++; progress(); },undefined,()=>{ seen++; progress(); }); pend++; if(srgb) t.encoding=THREE.sRGBEncoding; if(rep) t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=AN; return t; }
function progress(){ const e=document.getElementById('load'); if(e) e.hidden=seen>=pend; }
const TEX={det:{value:tex('detail.jpg')},horse:{value:tex('horse.jpg',1)},skin:{value:tex('skin.webp',1,false)},cloth:{value:tex('cloth.jpg',0,false)}}; TEX.horse.value.flipY=true;
TEX.gear={value:tex('gear_c.webp',1,false,COARSE?1024:0)}; TEX.gearN={value:tex('gear_n.jpg',0,false,COARSE?1024:0)}; // shields, wood, leather, linen, hair: tools/gear.py. Smaller on phones.
const lazy={}; const getT=(f,s,r)=>lazy[f]||(lazy[f]=tex(f,s,r));
/* ---------- materials ---------- */
// Skeletal posing in the vertex shader: iA = walk phase, stride, attack, crouch; iB = arms raised in fear, tint seed.
const RAGT={value:null}; // ragdoll bone matrices, see ragdoll.js
const POSE=`
attribute vec3 aP; attribute vec3 aW;
#ifdef USE_INSTANCING
attribute vec4 iA; attribute vec2 iB; attribute vec3 aB; uniform highp sampler2D tRag;
#endif
varying vec3 vO; varying vec3 vNo; varying float vM; varying float vSeed; varying float vDye; varying vec2 vTx;
float pAng; vec3 pN; // turn about x, or the finished normal when a ragdoll sets it
void RX(inout vec3 p,float py,float pz,float a){ float c=cos(a),s=sin(a); vec2 d=vec2(p.y-py,p.z-pz); p.y=py+d.x*c-d.y*s; p.z=pz+d.x*s+d.y*c; pAng+=a; }
void pose(inout vec3 p){ pAng=0.; pN=vec3(0.); vO=p; vNo=normal; vTx=uv; vM=aP.z; vSeed=-1.; vDye=0.;
#ifdef USE_INSTANCING
  vSeed=fract(iB.y); vDye=floor(iB.y);
  // no two men alike: jaw, cheeks, nose and brow move a little, and beards run from none to full (see gear.js)
  if(vM>9.5&&vM<13.5&&(vM<11.5||vM>12.5)){ vec3 q=position; q.y-=aP.y; if(q.y>1.53&&abs(q.x)<.12){ vec4 f=fract(iB.y*vec4(7.13,13.71,29.3,47.9))-.5; float jaw=smoothstep(1.645,1.57,q.y),fr=smoothstep(.06,.11,q.z);
    p.x+=q.x*(f.x*.2*jaw+f.y*.07); p.y-=jaw*fr*f.z*.014; p.z+=f.x*-.008*jaw*fr; float ns=smoothstep(.024,.004,abs(q.x))*smoothstep(.15,.178,q.z)*smoothstep(1.588,1.612,q.y)*smoothstep(1.672,1.635,q.y); p.z+=ns*f.w*.014; p.x+=q.x*ns*f.y*.5; p.y-=ns*f.z*.006; p.z+=smoothstep(.016,.004,abs(q.y-1.682))*fr*f.z*.006; }
    if(vM>12.5){ float l=fract(iB.y*5.77); p+=aW*(l<.3?0.:.3+(l-.3)); } }
  if(iB.x>9.5){ int y=int(iB.x-9.5),a=int(aB.x+.5)*3,b=int(aB.y+.5)*3; vec4 r0=mix(texelFetch(tRag,ivec2(a,y),0),texelFetch(tRag,ivec2(b,y),0),aB.z),r1=mix(texelFetch(tRag,ivec2(a+1,y),0),texelFetch(tRag,ivec2(b+1,y),0),aB.z),r2=mix(texelFetch(tRag,ivec2(a+2,y),0),texelFetch(tRag,ivec2(b+2,y),0),aB.z);
    vec4 q=vec4(p,1.); p=vec3(dot(r0,q),dot(r1,q),dot(r2,q)); pN=normalize(vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal))); return; }
  float k=aP.x,b=aP.y,ph=iA.x,st=iA.y,at=iA.z,cr=iA.w;
  if(k>10.5&&k<13.){ float sg=k<11.5?1.:-1.; if(b>1.3) RX(p,b,position.z>0.?.8:-1.1,sin(ph)*sg*.55*st); else { float fr=aW.y>0.?1.:0.; float bend=max(0.,cos(ph)*sg)*st; RX(p,.5,mix(-.72,.62,fr),(fr>.5?1.25:-.9)*bend*smoothstep(.56,.44,position.y)); RX(p,1.0,mix(-.6,.55,fr),sin(ph)*sg*.55*st*aW.x); } }
  else if(k>19.5){ float sg=aW.y<0.?-1.:1.,hw=abs(aW.y),sw=sin(ph)*sg,am=abs(aW.x); float cr2=cr;
    if(k<20.5){ RX(p,b+.514,.03,(max(0.,cos(ph)*sg)*1.15*st+.1*st+cr2*1.95)*aW.z); RX(p,b+.945,0.,(-sw*.62*st-cr2*1.15)*hw); }
    if(k>20.5&&k<21.5){ float side=position.x>0.?1.:-1.; float tt=smoothstep(b+1.,b+.6,position.y)*smoothstep(0.,.12,abs(position.x)); RX(p,b+.99,0.,-(sin(ph)*side*.5*st+cr2*1.)*tt); hw=.0; }
    RX(p,b+1.417,.02,(aW.x<0.?(-at*1.5-iB.x*1.9+sin(ph)*.3*st):(-iB.x*2.1-sin(ph)*.3*st+at*.25))*am);
    float up=k>20.5&&k<21.5?0.:smoothstep(b+.93,b+1.16,position.y)*(1.-hw); up=max(up,am); RX(p,b+.97,0.,(cr2*.75+st*.13+at*.22-iB.x*.1)*up); p.y-=cr2*.385; p.z-=cr2*.12*up; }
  else if(k>10.5){ float sg=k<11.5?1.:-1.; RX(p,b,p.z*0.+(position.z>0.?.6:-.62)*step(b,1.3)+(position.z>0.?.8:-1.1)*step(1.3,b),sin(ph)*sg*.55*st); }
  else if(k>8.5){ if(b<.5) {} }
  else {
    bool l=(k>.5&&k<2.5)||(k>3.5&&k<5.5);
    if(l){ float sg=(k<1.5||(k>3.5&&k<4.5))?1.:-1.; float sw=sin(ph)*sg;
      if(k>3.5) RX(p,b+.514,.03,max(0.,cos(ph)*sg)*1.15*st+.12*st+cr*1.95);
      RX(p,b+.945,0.,-sw*.62*st-cr*1.15); p.y-=cr*.36; }
    else {
      if(k>2.5&&k<3.5) RX(p,b+1.417,.02,-at*1.5-iB.x*1.9+sin(ph)*.3*st);
      if(k>5.5&&k<6.5) RX(p,b+1.417,.02,-iB.x*2.1-sin(ph)*.3*st+at*.25);
      RX(p,b+.97,0.,cr*.75+st*.13+at*.22-iB.x*.1); p.y-=cr*.385; p.z-=cr*.12; }
  }
#endif
}`;
const FRAG_HEAD=`uniform sampler2D tDet,tHorse,tSkin,tCloth,tGear,tGearN; vec3 cN; varying vec3 vNo; varying vec2 vTx; varying vec3 vO; varying float vM; varying float vSeed; varying float vDye;
float mS(){ return vM>13.5?6.:vM>11.5?5.:vM>10.5?1.:vM>9.5?1.:vM>8.5?3.:vM>5.5?0.:vM; }
float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
function patch(m,depth){
  m.onBeforeCompile=s=>{ s.uniforms.tDet=TEX.det; s.uniforms.tHorse=TEX.horse; s.uniforms.tSkin=TEX.skin; s.uniforms.tCloth=TEX.cloth; s.uniforms.tRag=RAGT; s.uniforms.tGear=TEX.gear; s.uniforms.tGearN=TEX.gearN;
    s.vertexShader=POSE+'\n'+s.vertexShader; if(!depth) s.fragmentShader='#define LG_MAN\n'+s.fragmentShader;
    if(depth) s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position; pose(transformed);');
    else {
      s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','vec3 pP=position; pose(pP); vec3 objectNormal=normal; { float c=cos(pAng),q=sin(pAng); objectNormal.yz=vec2(normal.y*c-normal.z*q,normal.y*q+normal.z*c); if(dot(pN,pN)>.5) objectNormal=pN; }').replace('#include <begin_vertex>','vec3 transformed=pP;');
      s.fragmentShader=FRAG_HEAD+'\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 tw=pow(abs(normalize(vNo)),vec3(3.)); tw/=tw.x+tw.y+tw.z; float ts=mS()<.5?5.5:mS()<1.5?3.:2.2; vec3 dt=texture2D(tDet,vO.zy*ts+vSeed).rgb*tw.x+texture2D(tDet,vO.xz*ts+vSeed).rgb*tw.y+texture2D(tDet,vO.xy*ts+vSeed).rgb*tw.z; dt*=2.;
          float hgt=0.; if(mS()<.5) hgt=dt.r*.00008+.012*n3(vO*vec3(13.,5.,13.)+vSeed*30.)+.006*n3(vO*vec3(29.,14.,29.)); else if(mS()<1.5) hgt=dt.g*.00012; else if(mS()<2.5) hgt=dt.b*.00012+.0025*n3(vO*26.); else if(mS()<3.5) hgt=dt.g*.0003;
          if(vM>7.5&&vM<8.5||vM>5.5&&vM<6.5){ float k1=n3(vO*vec3(13.,17.,13.)+3.),k2=n3(vO*vec3(17.,21.,17.)+31.),k3=n3(vO*vec3(25.,31.,25.)+77.); diffuseColor.rgb=vec3(.17,.16,.085); if(k1>.52) diffuseColor.rgb=vec3(.085,.1,.045); if(k2>.6) diffuseColor.rgb=vec3(.1,.066,.038); if(k3>.7) diffuseColor.rgb=vec3(.022,.024,.018); diffuseColor.rgb*=1.25; }
          float vS=vSeed<0.?.5:vSeed; float sN=n3(vO*9.+vSeed*40.),sF=n3(vO*70.+vSeed*9.);
          if(vM>13.5){ vec3 h1=texture2D(tDet,vO.zy*.55).rgb*tw.x+texture2D(tDet,vO.xz*.55).rgb*tw.y+texture2D(tDet,vO.xy*.55).rgb*tw.z; vec3 wo=vO+.14*n3(vO*4.)+.05*n3(vO*13.); float wr=n3(wo*vec3(8.,23.,8.)),w2=n3(wo*vec3(21.,11.,21.)); hgt=h1.g*.007+.007*wr+.004*w2; diffuseColor.rgb*=(.5+.55*h1.g)*(.84+.16*wr+.14*w2)*(.85+.3*n3(vO*1.7)); }
          else if(vM>11.5){ cN=texture2D(tGearN,vTx).rgb; vec3 gt=texture2D(tGear,vTx).rgb; diffuseColor.rgb*=gt*(.84+.3*vS)*(.88+.2*sN);
            if(vM>12.5){ float hs=fract(vS*11.3),th=fract(vS*3.7); diffuseColor.rgb=mix(vec3(.4,.235,.165)*mix(1.04,.7,th*th),gt*(hs<.45?vec3(.05,.033,.024):hs<.75?vec3(.13,.075,.042):hs<.9?vec3(.27,.17,.085):vec3(.3,.28,.26)),smoothstep(.1,.62,vColor.r+(gt.g-.45)*.5)); } }
          else if(vM>6.5&&vM<9.5){ cN=texture2D(tCloth,vTx).rgb; float l=cN.b; diffuseColor.rgb*=(vM>8.5?.5+.7*l:(.34+.95*l*l))*(.9+.16*sN)*mix(1.,dt.r,.25)*(.84+.32*vS); }
          else if(vM>10.5){ vec3 sk=texture2D(tSkin,vTx).rgb; float tn=fract(vS*3.7); diffuseColor.rgb*=sk*mix(vec3(1.04,1.,.97),vec3(.78,.68,.6),tn*tn)*(.9+.14*sF); diffuseColor.rgb*=1.-.3*smoothstep(.5,.85,sN); }
          else if(vM>9.5){ float r=length(vTx),ec=fract(vS*17.1); vec3 ir=ec<.55?vec3(.07,.035,.016):ec<.8?vec3(.12,.16,.2):vec3(.1,.11,.06); diffuseColor.rgb=mix(ir*(.7+.6*smoothstep(.002,.005,r)),vec3(.42,.36,.33)*(1.-.5*smoothstep(.006,.014,abs(vTx.x))),smoothstep(.0054,.0062,r)); diffuseColor.rgb*=smoothstep(.0019,.0025,r)*.98+.02; diffuseColor.rgb*=smoothstep(.009,.001,vTx.y)*.75+.25; }
          else if(mS()<.5){ float wv=sin(vO.x*420.)*sin(vO.y*420.); diffuseColor.rgb*=(.62+.3*sN+.1*sF)*mix(1.,dt.r,.3); diffuseColor.rgb*=.82+.36*vS; }
          else if(mS()<1.5) diffuseColor.rgb*=(.84+.2*sN+.05*sF)*(.74+.36*vS)*mix(1.,dt.g,.22);
          else if(mS()<2.5) { diffuseColor.rgb*=(.6+.45*sN)*mix(1.,dt.b,.75); diffuseColor.rgb=diffuseColor.rgb*(1.+.45*vTx.x*(.4+sF))*(1.-.75*vTx.y*(.5+sN)); }
          else if(mS()<3.5) diffuseColor.rgb*=(.66+.4*n3(vO*vec3(34.,7.,34.)))*mix(1.,dt.g,.8);
          else if(vM>4.5&&vM<5.5) diffuseColor.rgb*=texture2D(tHorse,vTx).rgb*1.5;
          else { vec3 an=abs(vNo); vec2 q=an.x>an.z&&an.x>an.y?vO.zy:an.y>an.z?vO.xz:vO.xy; q*=115.; float fd=1.-smoothstep(.3,.9,max(fwidth(q.x),fwidth(q.y))); q.x+=step(.5,fract(q.y*.5))*.5; vec2 r=fract(q)-.5; float ring=smoothstep(.26,.06,abs(length(r*vec2(1.,.9))-.36)); hgt=ring*.0011*fd; diffuseColor.rgb*=mix(.5,.13+1.05*ring,fd)*(.62+.6*sN)*(.9+.2*sF); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.075,.035),.3*smoothstep(.55,.9,sN)); }
          if(mS()<1.5&&vM<9.5){ float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(lu),diffuseColor.rgb,mS()<.5?.74:.86)*(mS()<.5?.78:.9); }
          // no two dyes alike: each man's cloth has faded and dirtied in its own way
          if(vDye>.5&&(mS()<.5||vM>11.5&&vM<12.5&&vTx.x>.25&&vTx.x<.5&&vTx.y<.25)){ float a=(fract(vSeed*31.7)-.5)*vDye*.5,c=cos(a),q=sin(a)*.57735,g=dot(diffuseColor.rgb,vec3(.33333))*(1.-c); diffuseColor.rgb=max(vec3(.01),diffuseColor.rgb*c+g+q*(diffuseColor.gbr-diffuseColor.brg)); } // home-dyed cloth, not a uniform
          if(vSeed>=0.&&(mS()<.5||vM>11.5&&vM<12.5)){ vec3 f=fract(vSeed*vec3(5.3,9.1,23.7)); diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.59,.11))*vec3(1.16,1.,.8),.16+.36*f.x*f.x+.14*smoothstep(.45,.8,sN))*mix(.7,1.12,f.y)*(1.+.2*(f.z-.5)*vec3(1.,.1,-1.)); }
          lgCl=mS()<.5?1.:vM>11.5&&vM<12.5?.35:0.; lgSk=vM>10.5&&vM<11.5?1.:vM>12.5&&vM<13.5?1.-smoothstep(.1,.5,vColor.r):0.;
          float mud=vSeed<0.?0.:smoothstep(.75,.0,vO.y+sN*.5-.18); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.095,.06)*(.7+.5*sF),mud*.72);`)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=mS()<.5?.95:mS()<1.5?.52+.12*sN:mS()<2.5?clamp(.2+.34*sN+.25*(dt.b-.8),.16,.9):mS()<3.5?.5+.2*sN:mS()<4.5?.48:.62; if(vM>11.5&&vM<13.5) roughnessFactor=cN.b; if(vM>13.5) roughnessFactor=.86; if(vM>9.5&&vM<10.5) roughnessFactor=.22; if(mS()>1.5&&mS()<2.5) roughnessFactor=clamp(roughnessFactor-.12*vTx.x+.3*vTx.y,.16,.95); roughnessFactor=mix(roughnessFactor,.95,mud*.7);')
        .replace('#include <metalnessmap_fragment>','float metalnessFactor=(mS()>1.5&&mS()<2.5)?.72*(1.-mud*.8):(mS()>3.5&&mS()<4.5)?.6*(1.-mud):0.;')
        .replace('#include <normal_fragment_maps>',`{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); vec2 dh=vec2(dFdx(hgt),dFdy(hgt)); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float dd=dot(sx,r1); vec3 gr=sign(dd)*(dh.x*r1+dh.y*r2); if(abs(dd)>1e-14) normal=normalize(abs(dd)*normal-gr*smoothstep(30.,4.,vViewPosition.z)); // a sliver of a triangle far away has no slope to work from
          if(vM>6.5&&vM<9.5||vM>11.5&&vM<13.5){ vec2 a0=dFdx(vTx),a1=dFdy(vTx); vec3 N=normal,p1=cross(sy,N),p0=cross(N,sx),T=p1*a0.x+p0*a1.x,B=p1*a0.y+p0*a1.y; float de=max(dot(T,T),dot(B,B)); vec2 m2=(cN.xy*2.-1.)*1.5; if(de>0.) normal=normalize((T*m2.x+B*m2.y)*(gl_FrontFacing?1.:-1.)*inversesqrt(de)+N); } }`);
    }
  }; return m;
}
const crowdMat=patch(new THREE.MeshStandardMaterial({vertexColors:true,envMapIntensity:.8}));
const crowdDepth=patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),true);
let _mm; function machineMat(){ return _mm||(_mm=patch(new THREE.MeshStandardMaterial({vertexColors:true,envMapIntensity:.9}))); }

/* ---------- sky and light ---------- */
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sat:{value:1},map:{value:null},us:{value:0},ep:{value:new THREE.Vector2()},az:{value:0},ex:{value:1},hor:{value:new THREE.Color()},sun:{value:new THREE.Color()},dir:{value:V(0,1,0)}},
  vertexShader:'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader:`varying vec3 d; uniform sampler2D map; uniform vec3 hor,sun,dir; uniform float us,az,ex,sat; uniform vec2 ep;
  void main(){ vec3 v=normalize(d); float a=atan(v.x,v.z); float e=asin(clamp(v.y,-1.,1.)); if(ep.x>0.&&e>0.) e=e<ep.y?e*ep.x/ep.y:ep.x+(e-ep.y)*(1.5708-ep.x)/(1.5708-ep.y); vec2 uv=vec2(us+(az-a)/6.28318,1.-(.5-e/3.14159)*1.7778); vec3 c=textureGrad(map,uv,vec2(.0003,0.),vec2(0.,.0006)).rgb; c=c*c*.35+c*.85; c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,sat),0.); c=mix(hor,c,smoothstep(-.005,.1,v.y)); float s=max(dot(v,dir),0.); c=c*ex+sun*(pow(s,10.)*.12+pow(s,220.)*.5);
   gl_FragColor=vec4(c,1.);
   #include <encodings_fragment>
  }`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(400,32,20),skyMat); sky.frustumCulled=false; sky.renderOrder=-1; scene.add(sky);
const sunL=new THREE.DirectionalLight(0xffffff,1); scene.add(sunL,sunL.target); // its shadows, the sky's light and the flash of guns are in light.js
const pmrem=new THREE.PMREMGenerator(renderer); let envRT;
function setSky(k){
  const s={...SKIES[k],...(battle.sky===k&&battle.light)},pic=s.pic||k,D=SKYDATA[pic],u=skyMat.uniforms,hz=new THREE.Color(D.hz[0]/255,D.hz[1]/255,D.hz[2]/255).convertSRGBToLinear();
  u.map.value=getT('sky_'+pic+'.jpg',1); u.map.value.wrapT=THREE.ClampToEdgeWrapping; u.us.value=D.u; u.ep.value.set(D.el>30&&(s.disc??1)>0?D.el/57.2958:0,s.el); /* the sun in the photo goes to where this battle has it */ u.az.value=s.az; u.hor.value.copy(hz); u.sun.value.set(s.sun).multiplyScalar(s.disc??1); u.ex.value=s.ex||1; u.sat.value=s.sat??1;
  const d=V(Math.sin(s.az)*Math.cos(s.el),Math.sin(s.el),Math.cos(s.az)*Math.cos(s.el)); u.dir.value.copy(d); sunL.userData.d=d;
  scene.fog=new THREE.FogExp2(hz.clone().multiplyScalar(s.ex||1),s.fog*.8); sunL.color.set(s.sun); sunL.intensity=s.si;
  // light everything with the photographed sky itself
  const b=Uint8Array.from(atob(D.env),c=>c.charCodeAt(0)),f=new Float32Array(128*64*4),L=LIGHT.sky(k,s,D,b),K=L.K,top=L.most*1.5,low=LIGHT.now.glow,ut=.75-s.az/6.28318; for(let y=0;y<64;y++) for(let x=0;x<128;x++){ const q=((Math.round(x+(D.u-ut)*128))%128+128)%128,i=(y*128+q)*4,o=((63-y)*128+x)*4,e=Math.pow(2,b[i+3]-136)*K; if(y<33){ f[o]=Math.min(top,b[i]*e)*L.tint[0]; f[o+1]=Math.min(top,b[i+1]*e)*L.tint[1]; f[o+2]=Math.min(top,b[i+2]*e)*L.tint[2]; } else { f[o]=low[0]; f[o+1]=low[1]; f[o+2]=low[2]; } f[o+3]=1; }
  window.skyRaw=f; const t=new THREE.DataTexture(f,128,64,THREE.RGBAFormat,THREE.FloatType); t.mapping=THREE.EquirectangularReflectionMapping; t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true; envRT?.dispose(); envRT=pmrem.fromEquirectangular(t); t.dispose(); scene.environment=envRT.texture; lookSky(k,s,D,b,hz);
}

/* ---------- terrain ---------- */
let T={kind:'plain',stakes:0};
const wob=(x,z)=>Math.sin(x*.043+1.3)*Math.cos(z*.037)*1.1+Math.sin(x*.11+z*.07)*.35;
const LIFT={plain:11,pass:12,woods:9,redoubt:9,hill:6};
function H(x,z){
  if(T.L) return T.L.h(x,z); // fields with their own ground: lands.js
  const k=T.kind; if(k==='pass') x=-x; // the cliffs are on your left and the sea on your right: a Greek in the pass looks west (Herodotus 7.176)
  const r=Math.hypot(x,z), far=Math.max(0,r-165); let y=wob(x,z)+far*far*.0009+Math.sin(x*.03)*far*.06;
  if(k==='pass'){ const c=Math.max(0,-x-27+Math.sin(z*.13)*2.5),s=Math.max(0,x-27+Math.sin(z*.09)*2); y=wob(x,z)*.5+Math.min(62,c*1.9+Math.sin(z*.31+x*.5)*Math.min(c,4)*.7+Math.sin(z*.08)*Math.min(c,12)*.6)-Math.min(9,s*.5); }
  { const e=clamp(((k==='pass'?Math.abs(z):r)-55)/165,0,1); y+=(LIFT[k]||0)*e*e*(3-2*e)*(k==='pass'?clamp(1-(x-27)/14,0,1):1); } // the field climbs away from you, so that the lines behind the first can be seen
  { const o=(k==='pass'?Math.abs(z):r)-247; if(o>0&&LIFT[k]) y-=Math.min(14,o*o*.014); } // and drops beyond the rim: fresh troops come over the crest
  if(k==='hill') y+=11*Math.exp(-((z+14)**2)/1500)-2;
  if(k==='redoubt'){ const d=Math.hypot(x*.62,z+10),g=Math.abs(x)<5?.15:1; y+=2.1*Math.exp(-((d-22)**2)/5)*(z>-14?1:0)*g+1.6*Math.exp(-(d*d)/260); }
  if(k==='woods') y-=wob(x,z)*.5+Math.sin(x*.03)*far*.06;
  return y;
}
// Height of the drawn ground, which is coarser than H, so things on steep banks do not float.
function drawnH(x,z){ const c=560/220,i=Math.floor(x/c),j=Math.floor(z/c),u=x/c-i,v=z/c-j,h=(a,b)=>H((i+a)*c,(j+b)*c); return (h(0,0)*(1-u)+h(1,0)*u)*(1-v)+(h(0,1)*(1-u)+h(1,1)*u)*v; }
const LANE=()=>T.L?T.L.lane:T.kind==='pass'?24:T.kind==='woods'?52:200;
const NOISE2=`float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); } float f2(vec2 p){ return .5*n2(p)+.25*n2(p*2.1+3.)+.125*n2(p*4.3+9.)+.0625*n2(p*8.7); }`;
const GW=256,gU={tH:{value:null},tA:{value:null},tAn:{value:null},tB:{value:null},tBn:{value:null},tC:{value:null},tCn:{value:null},g1:{value:new THREE.Color(1,1,1)},dirt:{value:new THREE.Color(0x7a6244)},bare:{value:.4},wet:{value:0},rockT:{value:new THREE.Color(1,1,1)}};
const groundMat=new THREE.MeshStandardMaterial({roughness:1,envMapIntensity:.8});
// The ground shader, grass, trees and hills are in look.js.
const waterMat=new THREE.MeshStandardMaterial({color:0x0d3038,roughness:.16,metalness:.1,envMapIntensity:1.4}); waterMat.onBeforeCompile=s=>{ s.uniforms.uT=U.t; s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vW=position;'); s.fragmentShader='varying vec3 vW; uniform float uT;\n'+NOISE2+'\n'+s.fragmentShader.replace('#include <normal_fragment_maps>','{ vec2 p=vW.xz; float e=.15; vec2 a=p*.5+uT*.35,b=p*1.3-uT*.5; float h0=f2(a)+.5*f2(b); vec2 g=vec2(f2(a+vec2(e,0.))+.5*f2(b+vec2(e,0.))-h0,f2(a+vec2(0.,e))+.5*f2(b+vec2(0.,e))-h0); normal=normalize(normal+(viewMatrix*vec4(-g.x,0.,-g.y,0.)*2.*min(1.,9./vViewPosition.z)).xyz); }'); }; waterMat.customProgramCacheKey=()=>'water';
let land=null;
const windPatch=(m,amp)=>{ m.onBeforeCompile=s=>{ s.uniforms.uT=U.t; s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
   float wx=instanceMatrix[3][0],wz=instanceMatrix[3][2]; float w=sin(uT*1.9+wx*.25+wz*.18)+.5*sin(uT*4.3+wx*.9); transformed.x+=w*${amp}*position.y; transformed.z+=w*${amp}*.6*position.y;
  #endif`); s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);'); }; m.customProgramCacheKey=()=>'wind'+amp; return m; };
const flip=(f,c)=>{ const t=getT(f,c); return t; };
function plant(geo,mat,list,shadow){ const m=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D(),c=new THREE.Color(); list.forEach((p,i)=>{ o.position.set(p.x,(p.y??H(p.x,p.z))-(p.sink?p.s*.35:0),p.z); o.rotation.set(p.rx||0,p.ry??rnd(6.3),p.rz||0); o.scale.set(p.s*(p.w||1),p.s,p.s*(p.w||1)); o.updateMatrix(); m.setMatrixAt(i,o.matrix); m.setColorAt(i,c.set(p.c??0xffffff).multiplyScalar(rnd(.75,1.15))); }); m.castShadow=!!shadow; m.receiveShadow=true; m.frustumCulled=false; land.add(m); return m; }
function rough(geo,a){ const p=geo.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+a*(Math.sin(x*5.1+y*3.3)*Math.cos(z*4.7+y)+.5*Math.sin(x*11+z*9)); p.setXYZ(i,x*k,y*k,z*k); } geo.computeVertexNormals(); return geo; }
function setLand(b){
  if(land){ scene.remove(land); land.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); }
  PERF.clearLand(); land=new THREE.Group(); scene.add(land); T={kind:b.terrain,stakes:b.stakes,solid:[],L:LANDS[b.terrain]}; const s=SKIES[b.sky],k=b.terrain,hi=gfx==='high',W=T.L;
  { const set=(k,f)=>{ gU['t'+k].value=getT('g_'+f+'.webp',1); gU['t'+k+'n'].value=getT('g_'+f+'_n.jpg'); }; set('A',s.snow?'snow':k==='pass'?'dirt':'grass'); set('B',s.rain||k==='redoubt'||k==='hill'||s.snow?'mud':'dirt'); set('C','cliff'); if(W&&!s.snow) W.tex.forEach((f,i)=>set('ABC'[i],f)); gU.rockT.value.set(W?W.rock:0xffffff).multiplyScalar(W&&W.rk||1); gU.g1.value.set(s.tint||0xffffff); } gU.bare.value=W?W.bare:{pass:.72,plain:.45,hill:.35,woods:.95,redoubt:.6}[k]; gU.wet.value=s.rain?1:0; gU.snowy.value=s.snow?1:0; T.snow=!!s.snow; gU.dirt.value.set(s.snow?0xa9aeb0:s.rain?0x453e36:W?W.dirt:0x7a7062);
  const g=new THREE.PlaneGeometry(560,560,220,220).rotateX(-1.5708),p=g.attributes.position; if(W){ const X=gridLines(220,W.gx),Z=gridLines(220,W.gz); for(let j=0,i=0;j<=220;j++) for(let q=0;q<=220;q++,i++){ p.setX(i,X[q]); p.setZ(i,Z[j]); } } for(let i=0;i<p.count;i++) p.setY(i,H(p.getX(i),p.getZ(i))); g.computeVertexNormals(); { const r=new Float32Array(p.count); if(W) for(let i=0;i<p.count;i++) r[i]=W.raw(p.getX(i),p.getZ(i)); g.setAttribute('raw',new THREE.BufferAttribute(r,1)); } // bare earth of banks, ditches and roads
  const gm=new THREE.Mesh(g,groundMat); gm.receiveShadow=true; groundMat.shadowSide=W?THREE.BackSide:null; gm.castShadow=k==='pass'||!!W; land.add(gm);
  // grass: crossed cards of photographed tufts
  const bl=[],n=s.snow?900:hi?15000:gfx==='medium'?7000:2500,L=LANE()+6; for(let i=0;i<n;i++){ const r=Math.sqrt(Math.random())*(hi?80:60),a=rnd(6.283),x=Math.cos(a)*r,z=Math.sin(a)*r+18; if(Math.abs(x)>L) continue; if(k==='pass'&&Math.random()<.55) continue; if(Math.sin(x*.21+z*.13)+Math.sin(z*.31)*.6+rnd(1.6)<(s.rain?.9:.1)) continue; bl.push({x,z,s:rnd(.55,1.25),c:0xffffff}); }
  { const P=[],U2=[],N=[]; const cell=[[0,.19],[.19,.4],[.42,1]]; for(let c=0;c<3;c++){ const a=c*1.05+.3,[u0,u1]=cell[c],w=(u1-u0)*1.05,h=.34,cx=Math.cos(a)*w/2,cz=Math.sin(a)*w/2,o=c?.12:-.1; const v=(s,y)=>{ P.push(cx*s+o,y*h-.015,cz*s-o); U2.push(s<0?u0:u1,y); N.push(0,1,0); }; v(-1,0);v(1,0);v(1,1);v(-1,0);v(1,1);v(-1,1); } const gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); gg.setAttribute('uv',new THREE.Float32BufferAttribute(U2,2)); gg.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
    const gm2=new THREE.MeshStandardMaterial({map:getT('grass.webp',1,false),color:new THREE.Color(s.grass||0xcfd0a0).multiplyScalar(2),alphaTest:.42,side:2,roughness:.9,envMapIntensity:.9}); if(s.snow) plant(gg,windPatch(gm2,'.3'),bl); }
  if(!s.snow){ const Z=T.L&&gfx!=='low'?256:128,D=new Uint16Array(Z*Z*4),h=THREE.DataUtils.toHalfFloat,W=560; for(let j=0;j<Z;j++) for(let i=0;i<Z;i++){ const x=((i+.5)/Z-.5)*GW,z=((j+.5)/Z-.5)*GW+30,y=H(x,z),e=1.2,sl=Math.hypot(H(x+e,z)-y,H(x,z+e)-y)/e,a=(j*Z+i)*4; D[a]=h(y); D[a+1]=h(sl>.5||k==='pass'&&x<-23||Math.abs(x)>L+30?0:T.L?T.L.green(x,z):1); D[a+2]=h((H(x+e,z)-y)/e); D[a+3]=h((H(x,z+e)-y)/e); }
    gU.tH.value?.dispose(); const ht=gU.tH.value=new THREE.DataTexture(D,Z,Z,THREE.RGBAFormat,THREE.HalfFloatType); ht.minFilter=ht.magFilter=THREE.LinearFilter; ht.needsUpdate=true;
    meadow(k,hi); tufts(k,hi); }
  // rocks: three scans
  const rk=[[],[],[]]; for(let i=0;i<(W?W.rocks:k==='pass'?170:70);i++){ const x=rnd(-L-6,L+6)*(L>100?.75:1),z=rnd(-130,150); if(W&&(!W.green(x,z)||Math.abs(x)<46&&z>-30&&z<126)) continue; if(k!=='pass'&&Math.hypot(x,z)<14||k==='pass'&&(x>24||x<-27)) continue; rk[i%3].push({x:k==='pass'&&i<130?(Math.random()<.6?rnd(20,24):-rnd(21,27)):x,z,s:rnd(.18,k==='pass'?2.1:.7)*rnd(.5,1),rx:rnd(-.25,.25),ry:rnd(6.3),sink:1}); }
  ['rock07','rock09','namaqualand05'].forEach((r,i)=>{ for(const o of rk[i]) T.solid.push({...o,k:'rock',m:r,y:H(o.x,o.z)-o.s*.35}); plant(modelGeo(r),new THREE.MeshStandardMaterial({map:flip(r+'_c.jpg',1),normalMap:flip(r+'_n.jpg'),roughness:.9}),rk[i],1); });
  woodland(k,s);
  if(W){ W.build(hi); plumesDone(); if(W.seaY!==undefined){ const w=new THREE.Mesh(new THREE.PlaneGeometry(1900,1900).rotateX(-1.5708),waterMat); w.position.y=W.seaY; land.add(w); } }
  if(k==='pass'){ const w=new THREE.Mesh(new THREE.PlaneGeometry(500,700,1,1).rotateX(-1.5708),waterMat); w.position.set(-277,-2.6,0); land.add(w);
    const wl=[]; for(let x=-23;x<23;x+=1.1) if(Math.abs(x+3)>3.5) for(let j=0;j<2;j++) wl.push({x:x+rnd(.3),z:-9+rnd(.3),y:H(x,-9)+.3+j*.5,s:rnd(.5,.66),ry:rnd(6.3),c:0xa49983}); for(const o of wl) T.solid.push({...o,k:'box',x2:.85*o.s,y2:.47*o.s,z2:.65*o.s}); plant(rough(new THREE.BoxGeometry(1.7,.95,1.3,3,2,3),.05),new THREE.MeshStandardMaterial({map:getT('g_cliff.webp',1),normalMap:getT('g_cliff_n.jpg'),roughness:1}),wl.map(o=>({...o,c:0xffffff})),1); }
  if(b.stakes){ const st=[]; for(let i=0;i<150;i++){ const q=i%2?1:-1; st.push({x:q*rnd(16,50),z:rnd(76,79),s:1,ry:0,rx:-.85,c:0x7a5a3a}); } plant(new THREE.CylinderGeometry(.01,.06,2.2,6).translate(0,.6,0),new THREE.MeshStandardMaterial({roughness:1}),st,1); }
  if(k==='redoubt'){ const gb=[]; for(let a=-1.15;a<1.15;a+=.075){ if(Math.abs(a)<.17) continue; gb.push({x:Math.sin(a)*21.5/.62,z:-10+Math.cos(a)*21.5,s:1,c:0x8a6a44}); for(const o of gb) o.y=drawnH(o.x,o.z)-.12; } for(const o of gb) T.solid.push({k:'drum',x:o.x,y:o.y+.55,z:o.z,h:1.15,r:.54}); const cv=document.createElement('canvas'); cv.width=cv.height=512; const c=cv.getContext('2d'); c.fillStyle='#1d140b'; c.fillRect(0,0,512,512); for(let y=0;y<32;y++) for(let x=0;x<16;x++){ const o=(x+y)%2,g=c.createLinearGradient(0,y*16,0,y*16+15),l=rnd(.6,1.1)*(o?1:.5); g.addColorStop(0,`rgb(${70*l},${50*l},${30*l})`); g.addColorStop(.4,`rgb(${168*l},${128*l},${80*l})`); g.addColorStop(1,`rgb(${50*l},${34*l},${18*l})`); c.fillStyle=g; c.fillRect(x*32-(o?5:0),y*16,o?42:32,14); }
    const wt=new THREE.CanvasTexture(cv); wt.encoding=THREE.sRGBEncoding; wt.wrapS=wt.wrapT=THREE.RepeatWrapping; wt.repeat.set(3,1); wt.anisotropy=AN; const side=new THREE.MeshStandardMaterial({map:wt,bumpMap:wt,bumpScale:.02,roughness:1}),earth=new THREE.MeshStandardMaterial({map:getT('g_mud.webp',1),normalMap:getT('g_mud_n.jpg'),roughness:1}); plant(rough(new THREE.CylinderGeometry(.55,.5,1.15,28,3).translate(0,.55,0),.02),[side,earth,earth],gb.map(o=>({...o,c:0xffffff})),1); }
  LIGHT.land(b);
}

/* ---------- particles ---------- */
const PN=2600,pt={p:new Float32Array(PN*3),c:new Float32Array(PN*4),s:new Float32Array(PN*2),d:Array.from({length:PN},()=>({l:0})),i:0};
const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.BufferAttribute(pt.p,3)); pg.setAttribute('aC',new THREE.BufferAttribute(pt.c,4)); pg.setAttribute('aS',new THREE.BufferAttribute(pt.s,2));
const pMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:800},light:{value:new THREE.Color(1,1,1)}},
  vertexShader:'attribute vec4 aC; attribute vec2 aS; varying vec4 c; varying float r; uniform float h; void main(){ c=aC; r=aS.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(aS.x*h/max(.3,-m.z),900.); c.a*=smoothstep(.3,1.6,-m.z); }',
  fragmentShader:`varying vec4 c; varying float r; uniform vec3 light; ${NOISE2} void main(){ vec2 p=gl_PointCoord-.5; float cs=cos(r),sn=sin(r); p=vec2(p.x*cs-p.y*sn,p.x*sn+p.y*cs); float d=length(p)*2.; float n=f2(p*5.+r*7.); float a=smoothstep(1.,.25,d+(.47-n)*1.3)*c.a; if(a<.01) discard; vec3 k=c.rgb*(.62+n*.8+(-gl_PointCoord.y+.5)*.3); gl_FragColor=vec4(k*(c.r>1.?vec3(1.):light),a);
  #include <encodings_fragment>
  }`});
const points=new THREE.Points(pg,pMat); points.frustumCulled=false; points.renderOrder=5; scene.add(points);
// o: size, grow, life, colour (linear; above 1 glows), alpha, gravity, drag
function puff(x,y,z,vx,vy,vz,o){ const i=pt.i=(pt.i+1)%PN,d=pt.d[i]; d.l=d.L=o.l; d.vx=vx; d.vy=vy; d.vz=vz; d.g=o.g||0; d.k=o.k??1.5; d.gr=o.gr||0; d.a=o.a??.6; d.rv=rnd(-.5,.5); d.cool=o.cool; pt.p.set([x,y,z],i*3); pt.c.set([...o.c,d.a],i*4); pt.s[i*2]=o.s; pt.s[i*2+1]=rnd(6.28); }
function stepPuffs(dt){ for(let i=0;i<PN;i++){ const d=pt.d[i]; if(d.l<=0){ if(pt.s[i*2]){ pt.s[i*2]=0; pt.c[i*4+3]=0; } continue; } d.l-=dt; const k=Math.exp(-d.k*dt); d.vx*=k; d.vz*=k; d.vy=d.vy*k-d.g*dt; pt.p[i*3]+=(d.vx+.5)*dt; pt.p[i*3+1]+=d.vy*dt; pt.p[i*3+2]+=d.vz*dt; pt.s[i*2]+=d.gr*dt; pt.s[i*2+1]+=d.rv*dt; const u=clamp(d.l/d.L,0,1); pt.c[i*4+3]=d.a*Math.min(1,u*1.6)*Math.min(1,(1-u)*12+.3); if(d.cool){ const q=Math.exp(-d.cool*dt); pt.c[i*4]=.06+(pt.c[i*4]-.06)*q; pt.c[i*4+1]=.055+(pt.c[i*4+1]-.055)*q*.985; pt.c[i*4+2]=.05+(pt.c[i*4+2]-.05)*q*.97; } } for(const a of['position','aC','aS']) pg.attributes[a].needsUpdate=true; }
const DUST=()=>{ const c=gU.dirt.value,k=rnd(.7,1.3); return [c.r*k,c.g*k,c.b*k]; };
const mC=new THREE.Color();

/* ---------- post ---------- */
let composer=null,bloom=null,grade=null;
// A film-like curve (AgX): bright things fade towards white gently instead of turning neon.
const FILM=`vec3 film(vec3 c){ c=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*max(c,vec3(1e-6)); c=clamp((log2(c)+12.47393)/16.5,0.,1.); vec3 a=c*c,b=a*a; c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
 c=pow(max(c,vec3(0.)),vec3(1.34)); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(l+(c-l)*1.34,vec3(0.)); return max(mat3(1.196879,-.0528969,-.0529716,-.0980209,1.1519031,-.0980435,-.0990297,-.0989612,1.1510737)*c,vec3(0.)); }
// con: how steeply it is printed. The last step lets sunlit white come close to paper white.
vec3 develop(vec3 c,float con){ c=film(pow(max(c,vec3(0.))/.2,vec3(con))*.2); return c*(1.+.22*c*c); }`;
const GRADE={uniforms:{...HZ,tE:{value:null},con:{value:1.1},col:{value:1},shc:{value:new THREE.Color(1,1,1)},hic:{value:new THREE.Color(1,1,1)},lgR:{value:new THREE.Matrix3()},shaft:{value:0},tDiffuse:{value:null},tZ:{value:null},tA:{value:null},px:{value:new THREE.Vector2(1,1)},pj:{value:new THREE.Vector2(1,1)},ao:{value:1},t:U.t,hurt:{value:0},shock:{value:0},adm:{value:1}},vertexShader:'uniform sampler2D tE; uniform float adm; varying float ev; varying vec2 u; void main(){ u=uv; float m=exp2(texture2D(tE,vec2(.5)).r); ev=adm*clamp(pow(.2/max(.02,m*adm),.4),.74,1.4); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
 fragmentShader:`uniform sampler2D tDiffuse,tZ,tA; uniform vec2 px,pj; uniform float ao,t,hurt,shock,adm; varying vec2 u; varying float ev; uniform float con,col,shaft; uniform vec3 shc,hic; uniform mat3 lgR; ${HAZE} ${FILM} float air=0.;
 // contact shade is worked out at half size by aoPass in look.js; four soft taps smooth it, keeping to surfaces at the same depth
 float occ(){ float d=texture2D(tZ,u).r,z=.04*900./(900.-d*(900.-.04)),s=.002,w=.002,a=0.; for(int i=0;i<4;i++){ vec3 q=texture2D(tA,u+px*2.*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)).rgb; float k=exp(-abs(q.g-z)/(z*.02+.01)); s+=q.r*k; w+=k; a+=q.b*.25; } air=a; return z>90.?1.:s/w; }
 void main(){ vec2 c=u-.5; float r=dot(c,c); vec2 o=c*(.0012+shock*.03)*(.3+r*3.); vec3 k=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b); if(shock>.02){ for(int i=1;i<5;i++) k+=texture2D(tDiffuse,u-c*shock*.05*float(i)).rgb; k/=5.; }
 if(ao>.5){ vec3 nb=texture2D(tDiffuse,u+vec2(px.x,0.)).rgb+texture2D(tDiffuse,u-vec2(px.x,0.)).rgb+texture2D(tDiffuse,u+vec2(0.,px.y)).rgb+texture2D(tDiffuse,u-vec2(0.,px.y)).rgb; k=max(k+clamp((k-nb*.25)*.3,-k*.15,k*.15),0.); float oc=occ(); k*=mix(oc,1.,.45*smoothstep(.25,1.1,dot(k,vec3(.3,.59,.11))*ev)); if(shaft>.5){ vec3 v=normalize(lgR*vec3((u*2.-1.)*pj,-1.)); k=max(k*(1.-clamp(air,0.,.5)*.4)+(hzG*(hazeP(dot(v,hzD))+.03)+hzS*.1)*air*1.5,0.); } } k*=ev; k=develop(k,con); { float y=dot(k,vec3(.3,.59,.11)); k=mix(vec3(y),k,col)*mix(shc,hic,smoothstep(.1,.75,y)); } float l=dot(k,vec3(.3,.59,.11)); k=mix(vec3(l),k,1.-shock*.6-hurt*.45); k*=1.-r*(.34+hurt*.9); k=mix(k,vec3(.3,.01,.01),hurt*smoothstep(.1,.6,r)*.85);
 k+=(fract(sin(dot(u*(1.+fract(t)),vec2(12.9898,78.233)))*43758.5453)-.5)*.022*(1.1-l*.7); gl_FragColor=vec4(k,1.); }`};
const sharp=()=>Math.min(devicePixelRatio,gfx==='high'?1.5:gfx==='medium'?1:COARSE?1.1:.8)*AUTO.k;
// Same picture with more or fewer pixels: nothing is built anew, so it can happen in the middle of a battle.
function rescale(){ const w=innerWidth,h=innerHeight,pr=sharp(); renderer.setPixelRatio(pr); pMat.uniforms.h.value=h*pr*.9; if(!composer) return; const W=Math.round(w*pr),Q=Math.round(h*pr); composer.setSize(W,Q); aoPass.size(W,Q); grade.uniforms.px.value.set(1/W,1/Q); }
function resize(){ const w=innerWidth,h=innerHeight,pr=sharp(); renderer.setPixelRatio(pr); renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); pMat.uniforms.h.value=h*pr*.9; if(composer){ composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); bloom.dispose(); composer=null; }
  if(gfx!=='low'&&THREE.EffectComposer){ const rt=new THREE.WebGLRenderTarget(w*pr,h*pr,{type:THREE.HalfFloatType,samples:gfx==='high'?4:2}); rt.depthTexture=new THREE.DepthTexture(rt.width,rt.height,THREE.UnsignedIntType); composer=new THREE.EffectComposer(renderer,rt); composer.addPass(new THREE.RenderPass(scene,camera)); composer.addPass(aoPass(rt.width,rt.height)); bloom=new THREE.UnrealBloomPass(new THREE.Vector2(w/2,h/2),.2,.6,1.6); composer.addPass(bloom); grade=new THREE.ShaderPass(GRADE); Object.assign(grade.uniforms,HZ,{t:U.t}); composer.addPass(grade); grade.uniforms.px.value.set(1/(w*pr),1/(h*pr)); grade.uniforms.tA.value=aoRT.texture; }
  LIGHT.level(gfx); renderer.toneMapping=composer?THREE.NoToneMapping:THREE.CustomToneMapping; renderer.toneMappingExposure=EXPO;
  const sm=gfx!=='low'; if(renderer.shadowMap.enabled!==sm){ renderer.shadowMap.enabled=sm; scene.traverse(o=>{ if(o.material) (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true); }); } }

/* ---------- sound (all synthesised) ---------- */
const Snd={on:store.get('sound',true),ctx:null,
  init(){ if(this.ctx){ this.ctx.resume(); return; } const A=window.AudioContext||window.webkitAudioContext; if(!A) return; const c=this.ctx=new A(); this.muf=c.createBiquadFilter(); this.muf.type='lowpass'; this.muf.frequency.value=19000; this.out=c.createGain(); this.out.gain.value=this.on?.8:0; const cp=c.createDynamicsCompressor(); this.muf.connect(cp); cp.connect(this.out); this.out.connect(c.destination);
    const b=this.nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    this.crowd=this.loop(520,.9); this.crowd2=this.loop(1150,2.2); this.eng=this.loop(150,1); this.wind=this.loop(260,.5); this.wind.g.gain.value=.05; },
  loop(f,q){ const c=this.ctx,s=c.createBufferSource(),l=c.createBiquadFilter(),g=c.createGain(); s.buffer=this.nb; s.loop=true; s.playbackRate.value=rnd(.8,1.1); l.type='bandpass'; l.frequency.value=f; l.Q.value=q; g.gain.value=0; s.connect(l); l.connect(g); g.connect(this.muf); s.start(); return {g,l,s}; },
  noise(t0,dur,f0,f1,vol,type='lowpass',q=.7,to){ const c=this.ctx; if(!c||vol<.004) return; const t=c.currentTime+t0,s=c.createBufferSource(),l=c.createBiquadFilter(),g=c.createGain(); s.buffer=this.nb; l.type=type; l.Q.value=q; l.frequency.setValueAtTime(f0,t); l.frequency.exponentialRampToValueAtTime(f1,t+dur); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.001,t+dur); s.connect(l); l.connect(g); g.connect(to||this.muf); this.busy=(this.busy||0)+1; s.onended=()=>this.busy--; s.start(t,rnd(1)); s.stop(t+dur); },
  tone(t0,dur,f0,f1,vol,type='sine',to){ const c=this.ctx; if(!c||vol<.004) return; const t=c.currentTime+t0,o=c.createOscillator(),g=c.createGain(); o.type=type; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur); g.gain.setValueAtTime(.001,t); g.gain.linearRampToValueAtTime(vol,t+.01); g.gain.exponentialRampToValueAtTime(.001,t+dur); o.connect(g); g.connect(to||this.muf); o.start(t); o.stop(t+dur); },
  hit(){ this.tone(0,.05,1700,1300,.09,'square'); }, kill(){ this.noise(0,.09,900,200,.22); this.tone(0,.07,1100,700,.06,'square'); },
  // A rough human cry: a buzzing voice through two moving formants.
  cry(d,low,x,z){ const c=this.ctx; if(!c) return; const v=.3/(1+d*.09); if(v<.02) return; const s=x===undefined?null:this.from(x,z,1),t=c.currentTime+(s?s.t:0),u=rnd(.35,.8),f=(low?115:190)*rnd(.8,1.3),o=c.createOscillator(),g=c.createGain(); o.type='sawtooth'; o.frequency.setValueAtTime(f,t); o.frequency.linearRampToValueAtTime(f*1.5,t+u*.25); o.frequency.exponentialRampToValueAtTime(f*.6,t+u); g.gain.setValueAtTime(.001,t); g.gain.linearRampToValueAtTime(v,t+.05); g.gain.exponentialRampToValueAtTime(.001,t+u); for(const[q,w]of[[780,1],[1250,.6],[2700,.2]]){ const b=c.createBiquadFilter(),k=c.createGain(); b.type='bandpass'; b.Q.value=7; b.frequency.value=q*rnd(.85,1.15); k.gain.value=w*2; o.connect(b); b.connect(k); k.connect(g); } g.connect(s?s.n:this.muf); o.start(t); o.stop(t+u); },
  horn(f=146){ for(const[k,v]of[[1,.16],[1.5,.08],[2,.05]]) this.tone(0,2.4,f*k,f*k*1.02,v,'sawtooth'); }, brrt(){ for(let i=0;i<55;i++) this.noise(.35+i*.022,.05,1600,300,.5); this.noise(.3,2.4,260,90,.9); },
  set(l,v,f){ if(this.ctx&&l){ l.g.gain.setTargetAtTime(v,this.ctx.currentTime,.15); if(f) l.l.frequency.setTargetAtTime(f,this.ctx.currentTime,.15); } },
  toggle(){ this.on=!this.on; store.set('sound',this.on); if(this.out) this.out.gain.value=this.on?.8:0; } };
