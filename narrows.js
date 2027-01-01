// The narrows at Kalkriese, AD 9: a wet track between a wooded hill (+x, your left) and a great bog (-x, your right).
// Ground, forest and dressing for Teutoburg Forest. Who marches and who waits in the trees is in column.js.
LANDS.narrows=(()=>{
  const GAPS=[-74,-38,-4,30,66],PATHS=[-62,-8,52],BROOK=[-118,112],EDGE=135; // passages through the bank, firm paths through the bog, brooks
  const track=z=>3.2*Math.sin(z*.031+.6)+1.1*Math.sin(z*.083);
  const wall=z=>{ const u=((z/15)%1+1)%1; return 30.6+1.9*(Math.abs(u*2-1)*2-1); }; // the turf bank runs in zigzags
  const pathX=(i,z)=>z-PATHS[i]; // the paths run straight out from the meadow
  const open=z=>{ let g=sst(-103,-97,z)*(1-sst(97,103,z)); for(const a of GAPS) g*=sst(1.7,4.2,Math.abs(z-a)); return g; }; // 1 where the bank stands, 0 in a passage
  const brookZ=(i,x)=>BROOK[i]+2.2*Math.sin(x*.07+i*2);
  const firm=(x,z)=>{ let k=0; for(const p of PATHS) k=Math.max(k,1-sst(.9,2,Math.abs(z-p-1.6*Math.sin(x*.11+p)))); return x<-62?k*sst(-90,-62,x):k; };
  const islet=(x,z)=>1-sst(4,8.5,Math.hypot(x+50,z-52));
  function h(x,z){
    const n=wob(x,z); let y=n*.16;
    if(x<-28){ const b=sst(-32,-56,x); y=lerp(y,-.86+.17*Math.sin(x*.19+z*.07)*Math.sin(z*.23-x*.05)+.16*Math.sin(x*.47+1)*Math.sin(z*.41+2)+.05*n,b); if(b>.02){ y=lerp(y,Math.max(y,-.34),Math.max(firm(x,z),islet(x,z))); } }
    else if(x<20){ const t=track(z),u=Math.abs(x-t); if(u<5){ y-=.16*(1-sst(1.6,4.4,u)); const r=Math.abs(u-.78); if(r<.4) y-=.09*(1-r/.4)*(.6+.4*Math.sin(z*.9)); } }
    if(x>24){ const w=wall(z),g=open(z),u=x-w; if(u<9){ if(g>0){ y+=1.45*g*(1-sst(.55,3.5,Math.abs(u))); y-=.55*g*hum(4.7,5.9,1.1,u); } }
      const s=Math.max(0,x-36); y+=s*s/(s+14)*.235; y+=5*Math.exp(-(((x-76)/10)**2+((z-20)/11)**2)); if(x>40) y+=.35*Math.sin(x*.21+z*.05)*Math.sin(z*.17)*sst(40,50,x); }
    if(x>-44) for(let i=0;i<2;i++){ const d=Math.abs(z-BROOK[i]); if(d>6) continue; const e=Math.abs(z-brookZ(i,x)),t=Math.abs(x-track(z)); y-=.85*(1-sst(.7,2.1,e))*sst(2,3.4,t)*sst(-44,-36,x); }
    return y; }
  /* ---------- the forest ---------- */
  // One list of trees for a whole battle, the same every time: {x,z,y,h height,r foot radius,f height of the fork,k kind 0 oak 1 beech}
  let wood=null; const lane=(x,z,ax,az,wd=1.7)=>{ const ex=76-ax,ez=20-az,l=Math.hypot(ex,ez),t=((x-ax)*ex+(z-az)*ez)/l; return t>0&&t<l+4&&Math.abs((x-ax)*ez-(z-az)*ex)/l<wd; }, sight=(x,z)=>x<75&&lane(x,z,-9.5,8,4.5); // from where you start, the man on the knoll can be seen under the leaves
 
  const room=(x,z)=>x>39&&x<45.5+1.5*Math.sin(z*.3)||lane(x,z,52,-60)||lane(x,z,-50,52)||lane(x,z,-9.5,8,2.2)||x<74&&GAPS.some(g=>Math.abs(z-g-(x-38)*.08*Math.sin(g))<1.9)||BROOK.some((b,i)=>Math.abs(z-brookZ(i,x))<2.4)||Math.hypot(x-76,z-20)<5.5;
  function grow(){ if(wood) return wood; let sd=911; const r=(a=1,b)=>{ sd=sd*16807%2147483647; const u=sd/2147483647; return b===undefined?u*a:a+(b-a)*u; }; const L=[],cell=new Map(),key=(x,z)=>Math.floor(x/5)*1000+Math.floor(z/5),near=(x,z,d)=>{ for(let a=-1;a<2;a++) for(let b=-1;b<2;b++) for(const t of cell.get(key(x+a*5,z+b*5))||[]) if((t.x-x)**2+(t.z-z)**2<d*d) return true; return false; };
    const put=(x,z,o={})=>{ const k=r()<.42?1:0,t={x,z,k,h:r(15,23),...o}; t.r??=(k?.27:.34)*r(.8,1.35)*t.h/19; t.f??=t.h*r(.34,.46); t.ry=r(6.28); t.lean??=r(-.05,.05); t.c=r(); L.push(t); const q=key(x,z); (cell.get(q)||cell.set(q,[]).get(q)).push(t); };
    put(52,-60,{k:0,h:17,r:.55,lean:.2}); put(56,30,{k:0,h:22,r:.72}); put(47.5,-30,{k:0,h:21,r:.66}); // old oaks worth remembering
    for(const[x,z]of[[21,-52],[19,29],[22,58],[15,-88],[20,92]]) put(x,z,{k:0,h:r(12,15),r:r(.4,.55),f:r(3.2,4.4)}); // the few left standing in the pasture
    for(let i=0;i<9000&&L.length<650;i++){ const x=39+Math.pow(r(),1.12)*82,z=r(-150,160); if(room(x,z)||near(x,z,r(3.3,4.9))) continue; put(x,z); }
    return wood=L; }
  /* ---------- bark, drawn here ---------- */
  let barkM=null; function bark(){ if(barkM) return barkM; const W=256,Hh=512,a=new Float32Array(W*Hh),hash2=(x,y)=>{ const s=Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); },n2=(x,y,w)=>{ const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,f=u*u*(3-2*u),g=v*v*(3-2*v),q=(p,o)=>hash2(((p%w)+w)%w,o); return (q(i,j)*(1-f)+q(i+1,j)*f)*(1-g)+(q(i,j+1)*(1-f)+q(i+1,j+1)*f)*g; };
    const wrapY=(f,y)=>{ const t=y/Hh; return f(y)*(1-t)+f(y-Hh)*t; }; // the picture meets itself at top and bottom
    for(let y=0;y<Hh;y++) for(let x=0;x<W;x++) a[y*W+x]=wrapY(Y=>{ const w=n2(x/W*8,Y/64,8)*1.5,p=x/W*9+w+.35*n2(x/W*16,Y/24,16),s=Math.abs((p%1+1)%1*2-1),c=n2(x/W*12,Y/16+w*2,12); let v=Math.pow(s,.55); v*=.72+.45*Math.min(1,Math.max(0,(c-.25)*4)); return v*.8+.2*n2(x/W*64,Y/4,64); },y);
    const cv=document.createElement('canvas'),cn=document.createElement('canvas'); cv.width=cn.width=W; cv.height=cn.height=Hh; const A=new ImageData(W,Hh),B=new ImageData(W,Hh); for(let y=0;y<Hh;y++) for(let x=0;x<W;x++){ const i=(y*W+x)*4,v=a[y*W+x],g=(X,Y)=>a[((Y+Hh)%Hh)*W+(X+W)%W],dx=(g(x+1,y)-g(x-1,y))*2.6,dy=(g(x,y+1)-g(x,y-1))*2.6,l=Math.hypot(dx,dy,1),t=40+150*Math.pow(v,1.25),m=n2(x/W*6,y/40,6); A.data.set([t*(1+.05*m),t*(.94+.05*m),t*(.84-.04*m),255],i); B.data.set([(-dx/l*.5+.5)*255,(dy/l*.5+.5)*255,(1/l*.5+.5)*255,255],i); }
    cv.getContext('2d').putImageData(A,0,0); cn.getContext('2d').putImageData(B,0,0); const T1=new THREE.CanvasTexture(cv),T2=new THREE.CanvasTexture(cn); T1.encoding=THREE.sRGBEncoding; for(const t of[T1,T2]){ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=AN; }
    return barkM=new THREE.MeshStandardMaterial({map:T1,normalMap:T2,normalScale:new THREE.Vector2(1.15,1.15),vertexColors:true,roughness:.88,envMapIntensity:.8}); }
  // A trunk one metre thick and one unit tall to the fork: roots at the foot, boughs above. Size comes from each tree's own matrix.
  function trunk(sides,rings,limbs,ls,sid){ const P=[],N=[],U2=[],C=[],I=[],moss=new THREE.Color(0x55663a),wd=new THREE.Color(1,1,1),c=new THREE.Color(); let sd=sid*977+5; const r=(a,b)=>{ sd=sd*16807%2147483647; return a+(b-a)*sd/2147483647; };
    const tube=(n,m,at,rad,uv,green)=>{ const o=P.length/3; for(let j=0;j<=m;j++) for(let i=0;i<=n;i++){ const v=j/m,a=i/n*6.28319,[p,x,y]=at(v),q=rad(a,v),s=Math.sin(a)*q,k=Math.cos(a)*q; P.push(p[0]+x[0]*s+y[0]*k,p[1]+x[1]*s+y[1]*k,p[2]+x[2]*s+y[2]*k); N.push(0,0,0); U2.push(i/n*uv[0],v*uv[1]); const g=green(a,v); c.copy(wd).lerp(moss,g); C.push(c.r,c.g,c.b); } for(let j=0;j<m;j++) for(let i=0;i<n;i++){ const a=o+j*(n+1)+i,d=a+n+1; I.push(a,a+1,d,a+1,d+1,d); } return [o,n,m]; };
    const seams=[],bend=[r(-.5,.5),r(-.5,.5)],ax=v=>[bend[0]*Math.sin(v*2.6)*.35,v*1.12-.05,bend[1]*Math.sin(v*2.1+1)*.35-bend[1]*.3];
    const flare=(a,v)=>{ const e=Math.exp(-Math.max(0,v*1.12-.05)*17); return (.5*(1-.3*Math.pow(v,1.3)))*(1+.95*e*(.45+.55*Math.pow(Math.abs(Math.sin(a*2.5+sid)),1.6)))*(1+(sides>12?.06*Math.sin(a*5+v*3+sid)+.035*Math.sin(a*11-v*9):0))*(v>.999?.72:1); };
    seams.push(tube(sides,rings,v=>{ const w=Math.pow(v,1.7); return [ax(w),[1,0,0],[0,0,1]]; },(a,v)=>flare(a,Math.pow(v,1.7)),[2,2.6],(a,v)=>clamp(.72-v*1.1+.3*Math.sin(a+1)*(1-v),0,.85)*(.7+.3*Math.sin(a*7+v*20))));
    for(let i=0;i<limbs;i++){ const a=i/limbs*6.283+r(-.5,.5),t0=i<2?1:r(.62,.95),s0=ax(t0),L=r(1.7,2.9),up=i<2?r(1.05,1.25):r(.5,.95),w0=i<2?.33:r(.14,.2),d=[Math.sin(a),0,Math.cos(a)],e=.07+r(0,.05),pt=v=>[s0[0]*1+d[0]*L*v*(1.15-.45*up*v),s0[1]-.03+e*6*up*(v-.12*v*v*(1-up)),s0[2]+d[2]*L*v*(1.15-.45*up*v)]; // across in trunk widths, up in trunk lengths
      seams.push(tube(ls,limbs>3?4:2,v=>{ const p=pt(v),q=pt(v+.02),g=.055*((q[0]-p[0])*d[0]+(q[2]-p[2])*d[2])-.35*(q[1]-p[1])>0?-1:1; return [p,[d[2]*g,0,-d[0]*g],[d[0]*.35,.055,d[2]*.35]]; },(a,v)=>w0*(1-.72*v)*(v===0?1.25:1),[1,1.4],()=>.15)); }
    const g=new THREE.BufferGeometry(); for(const[n,a,z]of[['position',P,3],['normal',N,3],['uv',U2,2],['color',C,3]]) g.setAttribute(n,new THREE.Float32BufferAttribute(a,z)); g.setIndex(I); g.computeVertexNormals(); const Q=g.attributes.normal; for(const[o,n,m]of seams) for(let j=0;j<=m;j++){ const a=o+j*(n+1),b=a+n,x=Q.getX(a)+Q.getX(b),y=Q.getY(a)+Q.getY(b),z=Q.getZ(a)+Q.getZ(b),l=Math.hypot(x,y,z)||1; Q.setXYZ(a,x/l,y/l,z/l); Q.setXYZ(b,x/l,y/l,z/l); } return g; }
  // Three sizes of each trunk, sorted by distance a few times a second. The distant ones are six-sided.
  let LOD=null,sortT=0; const RNG=()=>gfx==='high'?[30,85]:gfx==='medium'?[20,60]:[11,36];
  function stand(hi){ const list=grow(),q=gfx==='low'?[[10,4,2,5],[7,2,2,4],[5,1,0,3]]:[[22,13,5,9],[11,5,4,5],[6,2,2,3]],M=new THREE.Matrix4(),e=new THREE.Euler(),Q=new THREE.Quaternion(),c=new THREE.Color(); LOD={list,m:[],M:list.map(t=>{ e.set(t.lean*.6,t.ry,t.lean,'XYZ'); return new THREE.Matrix4().compose(new THREE.Vector3(t.x,drawnLow(t.x,t.z)-.06,t.z),Q.setFromEuler(e),new THREE.Vector3(t.r*2,t.f,t.r*2)); }),C:list.map(t=>{ c.setHSL(t.k?.1:.075,t.k?.06:.2,t.k?.48:.33).multiplyScalar(.8+.5*t.c); return [c.r,c.g,c.b]; })};
    for(let v=0;v<2;v++) q.forEach((a,l)=>{ const g=trunk(...a,v+1),m=new THREE.InstancedMesh(g,bark(),list.length); m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(list.length*3),3); m.count=0; m.castShadow=l<2; m.receiveShadow=true; m.frustumCulled=false; m.name='trunks'+l; land.add(m); (LOD.m[l]??=[])[v]=m; }); sortT=0; sort(0); }
  const drawnLow=(x,z)=>Math.min(h(x,z),h(x+.5,z),h(x-.5,z),h(x,z+.5),h(x,z-.5));
  function sort(dt){ if(!LOD||(sortT-=dt)>0) return; sortT=.22; const[a,b]=RNG(),c=camera.position,n=[[0,0],[0,0],[0,0]]; for(let i=0;i<LOD.list.length;i++){ const t=LOD.list[i],d=Math.hypot(t.x-c.x,t.z-c.z,Math.max(0,c.y-LOD.M[i].elements[13]-t.f)),l=d<a?0:d<b?1:2,v=(t.c*977|0)%2,m=LOD.m[l][v],k=n[l][v]++; LOD.M[i].toArray(m.instanceMatrix.array,k*16); m.instanceColor.array.set(LOD.C[i],k*3); }
    for(let l=0;l<3;l++) for(let v=0;v<2;v++){ const m=LOD.m[l][v]; m.count=n[l][v]; m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true; } }
  /* ---------- wind ---------- */
  let gustT=12,gust=0,bm=null,rm=null;
  function tick(dt){ sort(dt); if(mode!=='play'){ gust=0; } else if((gustT-=dt)<-6) gustT=rnd(20,34); gust=lerp(gust,mode==='play'&&gustT<0?1:0,1-Math.exp(-dt*1.3)); rain.material.opacity=SKIES[battle.sky].rain?.13+.11*gust:.13; rain.rotation.z=.05+.3*gust; if(mode==='play') Snd.set(Snd.wind,.05+.16*gust,260+190*gust); }
  return {lane:120,lo:-58,hi:120,bare:.82,sz:1.75,dense:1,at:{ally:0,eye:[-9.5,8],tank:[-15,-18],apache:[-20,-34,17],hero:[-7.5,20,-1.55],crate:[-9,-9]},
    tex:['grass','mud','dirt'],rock:0x8f8878,rk:1.5,dirt:0x4c4234,rocks:40,wet:1,gx:[[-58,-34,1.9],[-7,8,.5],[24,38,.62],[38,84,1.9]],gz:[[-121,-115,.8],[-112,-64,1.6],[-64,-60,.7],[-60,-10,1.6],[-10,-6,.7],[-6,50,1.6],[50,54,.7],[54,109,1.6],[109,115,.8]],
    h,track,open,wall,GAPS,PATHS,exit:EDGE,tick,get gust(){ return gust; },get woods(){ return grow(); },
    green:(x,z)=>x<-34?(h(x,z)>-.8?1:0):Math.abs(x-track(z))<2.5?0:x>24&&x<34.5&&Math.abs(x-wall(z))<4.4&&open(z)>.3?0:x>40?(Math.sin(x*.31+1)*Math.sin(z*.27)+.5*Math.sin(x*.9+z*.7)>-.1?1:0):1,
    raw(x,z){ const u=Math.abs(x-track(z)); if(u<7) return sst(6.2,1.2,u)*(.85+.15*Math.sin(z*.4)); if(x<-34) return h(x,z)<-.72?.8:-.2; if(x>24&&x<37.5){ const k=Math.abs(x-wall(z)); return open(z)>.05?Math.max(sst(4.6,2.2,k)*.9,hum(4.2,6.4,1,x-wall(z))):.55; } if(x>40) return .2+.28*Math.sin(x*.23)*Math.sin(z*.19+1); for(let i=0;i<2;i++) if(x>-40&&Math.abs(z-brookZ(i,x))<2.6) return .9; return x>8&&x<24&&z>-34&&z<10?.25+.3*Math.max(0,Math.sin(x*3.2)):0; }, // the strips of an old ploughed field
    far:(c,s)=>1.15*sst(.05,.6,c)*(.7+.3*Math.sin(s*5))+.18*sst(-.15,.1,c),
    trees(add,q,tint){ const G=(a,b,s0,s1,l0,l1)=>new THREE.Color().setHSL(rnd(a,b),rnd(s0,s1),rnd(l0,l1)).getHex(),oak=()=>G(.16,.25,.08,.3,.5,.72),hazel=()=>G(.19,.29,.1,.34,.42,.66),sere=()=>G(.08,.14,.25,.45,.5,.68),lo=gfx==='low';
      // crowns: three layers of leaves on each solid trunk, and limbs of the trunk reaching into them
      for(const t of grow()){ const y0=t.f*.86+(t.x>36&&sight(t.x,t.z)?3.2:0),Hc=t.h-y0,s=Hc*1.14,up=(y,k)=>-y/k; if(t.x<36){ add(4,t.x,t.z,s*1.15,up(y0*.95,s*1.15),oak()); add(3,t.x,t.z,s*.85,up(y0+Hc*.3,s*.85),oak()); continue; }
        add(t.k?4:3,t.x,t.z,s,up(y0,s),oak()); add(t.k?3:4,t.x+rnd(-1.3,1.3),t.z+rnd(-1.3,1.3),s*.86,up(y0+Hc*rnd(.3,.45),s*.86),oak()); if(!lo&&t.x<92&&!sight(t.x,t.z)&&Math.random()<.6) add(4,t.x+rnd(-2.6,2.6),t.z+rnd(-2.6,2.6),s*.6,up(y0-rnd(.2,1.6),s*.6),hazel()); }
      // deeper in, young trees with leaves to the ground close the view
      for(let i=0;i<230*q;i++){ const x=rnd(80,121),z=rnd(-150,160); if(Math.hypot(x-76,z-20)<11||lane(x,z,52,-60)) continue; add(Math.random()<.3?0:1,x,z,rnd(8,14),.2,oak()); }
      for(let i=0;i<300*q;i++){ const x=rnd(50,92),z=rnd(-150,160); if(room(x,z)||sight(x,z)) continue; add(0,x,z,rnd(4.5,8),.16,hazel()); }
      // under them: hazel, holly, bracken; thin enough to see eighteen metres into
      for(let i=0;i<1150*q;i++){ const x=39+Math.pow(Math.random(),1.2)*80,z=rnd(-150,160),n=Math.sin(x*.13+z*.05)+Math.sin(z*.17-x*.04)+rnd(.9); if(room(x,z)||sight(x,z)||n<.1) continue; const b=Math.random()<.6; add(0,x,z,b?rnd(1.1,2.1):rnd(2.4,4.8),b?.46:.3,b?sere():hazel()); }
      // the screen of cut brush before the bank
      for(let z=-100;z<100;z+=lo?3.1:1.55){ if(open(z)<.35||Math.random()<.24) continue; add(0,wall(z)-3.3+rnd(-.6,.6),z+rnd(-.6,.6),rnd(1.9,2.9),.43,Math.random()<.35?sere():hazel()); }
      // the wood goes on over the hill and along it, out of reach
      for(let i=0;i<330*q;i++){ const x=rnd(119,212),z=rnd(-205,215); add(Math.random()<.16?0:1,x,z,rnd(13,22),.03,oak()); } for(let i=0;i<150*q;i++){ const s=i%2?1:-1,x=rnd(34,122),z=s*rnd(160,238); add(1,x,z,rnd(13,20),.03,oak()); }
      for(let i=0;i<46*q;i++){ const x=rnd(-96,30),z=(i%2?1:-1)*rnd(166,246); if(Math.abs(x-track(z))<14) continue; add(1,x,z,rnd(9,15),.03,oak()); }
      // alder and willow in the meadow, dead birches standing in the bog
      for(const[x,z]of[[-27,-86],[-24,-80],[-30,-44],[-26,-38],[-31,24],[-27,30],[-29,78],[-25,84],[-31,98],[-28,-104]]) for(let j=0;j<3;j++) add(0,x+rnd(-2.5,2.5),z+rnd(-2.5,2.5),rnd(3.4,6.4),.22,hazel());
      for(let i=0;i<70*q;i++){ const x=-rnd(41,165),z=rnd(-170,180); if(firm(x,z)>.1||x>-60&&Math.random()<.4) continue; add(2,x,z,rnd(3.5,8.5),.02,G(.1,.14,.02,.08,.62,.9)); } for(let i=0;i<90*q;i++){ const x=-rnd(150,235),z=rnd(-200,210); add(1,x,z,rnd(6,12),.05,oak()); } },
    worn(w){ for(let z=-150;z<150;z+=2.2){ const x=track(z); w(x+rnd(-1,1),z,rnd(3.5,5),.55); } for(let i=0;i<60;i++) w(rnd(33,37.5),rnd(-95,95),rnd(2,4),.5); for(const g of GAPS) for(let x=8;x<60;x+=2) w(x,g+rnd(-.8,.8),2.6,.4); },
    build(hi){ const K=new Kit(),lo=gfx==='low'; stand(hi);
      for(const t of LOD.list) if(t.x<84) block(t.x,t.z,t.r*1.06,h(t.x,t.z)-.3,Math.min(t.f+2,9),{tree:1}); // the trees stop men, arrows and bullets
      // palisade on the middle of the bank: the one stretch nobody can walk over
      const st=[]; for(let z=-20;z<40;z+=.3){ if(open(z)<.9) continue; const x=wall(z)+.35; st.push({x:x+rnd(-.05,.05),z,y:h(x,z)-.25,s:rnd(.92,1.1),rx:rnd(-.05,.05),rz:rnd(-.09,.02),c:0x6b5a44}); } for(let z=-20;z<40;z+=.62) if(open(z)>.9) block(wall(z)+.35,z,.36,h(wall(z)+.35,z)-.2,1.38,{}); { const g=new THREE.CylinderGeometry(.055,.085,1.5,lo?5:7,1).translate(0,.75,0),p=new THREE.CylinderGeometry(.002,.055,.16,lo?5:7,1).translate(0,1.58,0); plant(mergeTwo(g,p),kitMat('plank').clone(),st,1); }
      for(let z=-19;z<39;z+=1.9) if(open(z)>.9&&open(z+1.9)>.9){ const a=wall(z)+.2,b=wall(z+1.9)+.2; K.at((a+b)/2-.0,h((a+b)/2+.15,z+.95)+.82,z+.95,Math.atan2(b-a,1.9)); K.box('plank',-.035,.035,-.04,.05,-1.05,1.05,0x5a4a38); } // woven rail
      // stumps, felled trunks, and split logs thrown over the worst of the mud
      const S=(x,z,r,hh)=>{ K.at(x,h(x,z)-.12,z,rnd(6)); K.cyl('plank',r*1.35,r,0,hh,lo?8:14,0x5d4c39,{cap:0x9a7f58,j:.16}); block(x,z,r*1.1,h(x,z)-.1,hh,{}); }; for(const[x,z,r]of[[13,-22,.34],[16.5,-28,.28],[11,2,.36],[19,8,.3],[14,38,.33],[22,44,.27],[10.5,66,.35],[18,74,.3],[12,-66,.32],[23,-74,.28],[17,-98,.31],[-12,40,.24],[-15,-52,.26]]) S(x,z,r,rnd(.35,.6));
      const fell=(x,z,a,l,r)=>{ const c=Math.cos(a),s=Math.sin(a); K.at(x,h(x,z)+r*.75,z,a,0,Math.PI/2+Math.atan2(h(x+c*l/2,z-s*l/2)-h(x-c*l/2,z+s*l/2),l)); K.cyl('plank',r,r*.72,-l/2,l/2,lo?8:14,0x57493a,{cap:0x8d744f,j:.1}); K.at(x,h(x,z)+r*.75,z,a,0,-Math.PI/2+Math.atan2(h(x+c*l/2,z-s*l/2)-h(x-c*l/2,z+s*l/2),l)); K.cyl('plank',r,r,l/2-.01,l/2,lo?8:14,0x57493a,{cap:0x8d744f}); for(let t=-l/2;t<=l/2;t+=r*1.5) block(x+c*t,z-s*t,r,h(x+c*t,z-s*t),r*1.7,{}); }; for(const a of[[14,-46,.5,5.5,.24],[9.5,26,1.9,4.2,.2],[47,-18,.3,8,.34],[61,44,1.2,9,.36],[44,-84,2.2,7,.3],[70,-46,.9,9,.33],[-19,64,.2,4,.18]]) fell(...a);
      for(const[a,b]of[[-96,-88],[-52,-42],[-12,-4],[34,43],[78,86]]) for(let z=a;z<b;z+=.42){ const x=track(z)+rnd(-.2,.2); K.at(x,h(x,z)+.02,z,rnd(-.09,.09),0,rnd(-.03,.03)); K.box('plank',-1.75,1.75,-.1,.07+rnd(.05),-.13,.13,0x4c3f31,{u:rnd(9),j:.18}); }
      for(let i=0;i<2;i++){ const z0=brookZ(i,track(BROOK[i])); for(let z=z0-3.1;z<z0+3.1;z+=.34){ const x=track(z); K.at(x,h(x,z)+.05,z,rnd(-.04,.04)); K.cyl('plank',.001,.001,0,.01,3,0); K.box('plank',-2.2,2.2,-.14,.08,-.16,.16,0x54463a,{u:rnd(9),j:.15}); } // log bridges
        const P=[],I=[],W=1.5,n=46; for(let j=0;j<=n;j++){ const x=-44+j/n*150,z=brookZ(i,x),y=h(x,z)+.33,o=P.length/3; P.push(x,y,z-W,x,y,z+W); if(j) I.push(o-2,o-1,o,o-1,o+1,o); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3)); g.setIndex(I); const m=new THREE.Mesh(g,bogM()); m.receiveShadow=true; land.add(m); }
      // black water, flat to the edge of sight
      { const w=new THREE.Mesh(new THREE.PlaneGeometry(900,1900).rotateX(-1.5708),bogM()); w.position.set(-486,-.93,0); land.add(w); }
      // what a column drops when it is hurried: pots, tools, a rolled tent, a broken yoke
      for(let i=0;i<(lo?14:34);i++){ const z=rnd(-125,80),x=track(z)+(Math.random()<.5?-1:1)*rnd(2.6,7.5),k=i%5,y=h(x,z); K.at(x,y+.02,z,rnd(6),k===0?rnd(1.2,1.7):0); if(k===0){ K.cyl('plain',.1,.2,0,.16,lo?7:12,0x8a5a3e); K.cyl('plain',.2,.13,.16,.38,lo?7:12,0x8a5a3e); K.cyl('plain',.13,.16,.38,.43,lo?7:12,0x7a4f38); } else if(k===1){ K.box('straw',-.75,.75,0,.26,-.15,.15,0x75664e,{tx:.03,tz:.05}); for(const q of[-.45,.45]) K.box('plain',q-.02,q+.02,0,.275,-.158,.158,0x2b2018); } else if(k===2){ K.box('plank',-.55,.55,0,.05,-.022,.022,0x6a563e); K.box('plain',.44,.56,0,.07,-.17,.17,0x3a3735,{tz:.03}); } else if(k===3){ K.cyl('plank',.17,.17,0,.3,10,0x5b4733,{cap:0x15120e}); K.cyl('plain',.176,.176,.05,.08,10,0x3c3835); } else K.box('plank',-.3,.3,0,.06,-.2,.2,0x4a3a2b,{tx:.05}); }
      K.done();
      // reeds and sedge: the grass picture, tall and thin, only where it is wet
      { const g=reedGeo(),L=[]; for(let i=0;i<(lo?500:gfx==='medium'?1500:2600);i++){ const x=-31-Math.pow(Math.random(),.8)*62,z=rnd(-135,145); if(firm(x,z)>.25||Math.sin(x*.27+z*.11)+Math.sin(z*.33)+rnd(1.2)<.35) continue; const y=h(x,z); L.push({x,z,y:Math.max(y,-1.15)-.08,s:rnd(.9,1.9)*(y<-.75?1.15:.7),c:new THREE.Color().setHSL(rnd(.12,.2),rnd(.15,.35),rnd(.5,.72)).getHex()}); } const m=plant(g,reedM(),L); m.receiveShadow=false; m.name='reeds'; }
      // mist over the bog and hanging between the trunks
      for(let i=0;i<10;i++) plume(rnd(-120,-52),-.3,rnd(-130,140),{n:5,life:34,rise:.03,wind:[rnd(.1,.3),rnd(.1,.35)],s0:9,s1:19,c:MIST,a:.11,spread:17,flat:1}); for(let i=0;i<7;i++){ const x=rnd(58,104),z=rnd(-110,120); plume(x,h(x,z)+.8,z,{n:4,life:30,rise:.02,wind:[-.25,.1],s0:8,s1:15,c:MIST,a:.1,spread:12}); } },
    // Ground that is slow to cross. On the firm paths nobody is slowed; the tribes know where to tread; horses will not go in at all.
    foot(s,v){ if(s.x<-33){ if(s.d.horse&&s.d.h>2.2){ s.x=Math.max(s.x,-34); return v; } const b=sst(-33,-38,s.x)*(1-Math.max(firm(s.x,s.z),islet(s.x,s.z))); return v*(1-b*(s.side?.22:.62)); } return s.x<-9&&!s.side?v*.9:v; },
    wade:(x,z)=>x<-33?1-.5*sst(-33,-38,x)*(1-Math.max(firm(x,z),islet(x,z))):1,
    // A tank stays out of the bog and the wood. A helicopter stays over the leaves.
    keep(ap){ if(!ap){ if(P.x<-33||P.x>43){ P.x=clamp(P.x,-33,43); P.sp*=.97; } return; } const c=sst(34,50,P.x)*(1-sst(150,170,Math.abs(P.z))); if(c>0) P.y=Math.max(P.y,lerp(h(P.x,P.z)+4,h(P.x,P.z)+25,c)); } };
  function mergeTwo(a,b){ a=a.toNonIndexed(); b=b.toNonIndexed(); const g=new THREE.BufferGeometry(); for(const n of['position','normal','uv']){ const A=a.attributes[n],B=b.attributes[n],o=new Float32Array(A.array.length+B.array.length); o.set(A.array); o.set(B.array,A.array.length); g.setAttribute(n,new THREE.BufferAttribute(o,A.itemSize)); } g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.array.length).fill(1),3)); return g; }
  function bogM(){ if(bm) return bm; bm=waterMat.clone(); bm.color.set(0x0b0d0a); bm.roughness=.2; bm.onBeforeCompile=waterMat.onBeforeCompile; bm.customProgramCacheKey=waterMat.customProgramCacheKey; return bm; }
  function reedM(){ return rm??=windPatch(new THREE.MeshStandardMaterial({map:getT('grass.webp',1,false),color:new THREE.Color(0x9c9a6a).multiplyScalar(1.7),alphaTest:.35,side:2,roughness:.9,envMapIntensity:.9}),'.05'); }
  function reedGeo(){ const P2=[],U2=[],N=[]; for(const[a,u0,u1]of[[.2,.0,.19],[1.3,.19,.4],[2.3,.42,.62]]){ const w=.34,c=Math.cos(a)*w/2,s=Math.sin(a)*w/2,v=(k,y)=>{ P2.push(c*k,y,s*k); U2.push(k<0?u0:u1,y*.97); N.push(0,1,0); }; v(-1,0);v(1,0);v(1,1);v(-1,0);v(1,1);v(-1,1); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P2,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U2,2)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); return g; }
})();
SKIES.forest={n:'Forest storm',pic:'rain',top:0x4c5f63,hor:0x93a19a,sun:0xd6ded6,si:.55,amb:.74,g1:0x5b5238,g2:0x3f5230,fog:.0105,az:.75,el:.6,tint:0x9aa583,grass:0x8f9c6a,rain:1};
TERRAINS.narrows='Track between wood and bog';
PAL.forest=[[.05,.066,.028],[.105,.088,.05],.46,[1,.95,.88],2.35,.75];
