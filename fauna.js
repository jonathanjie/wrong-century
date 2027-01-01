// Horses and elephants close up: animals modelled in clay, so to speak, and baked down to game meshes with pictures of their hide by
// tools/horse.py and tools/elephant.py. They are fetched after the menu is up; until they are here units.js and gear.js draw the plain ones.
// Surfaces added: 20 horse, 21 elephant. Both use ordinary colour, normal and shade maps; the coat of a horse is chosen per horse.
const FAUNA=(()=>{
  const D=window.BEASTDATA||(window.BEASTDATA={}),KINDS=['horse','elephant'],live={horse:false,elephant:false},ready={horse:false,elephant:false},mats={}; let tier=null;

  /* ---- meshes ---- */
  const un=(t,T)=>new T(Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer),cache={};
  function open(d,lo,hi){ const p=un(d.p,Uint16Array),r=un(d.r,Int8Array),u=un(d.u,Uint16Array),n=d.n,P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2); for(let i=0;i<n*3;i++){ const k=i%3; P[i]=lo[k]+p[i]/65535*(hi[k]-lo[k]); N[i]=r[i]/127; } for(let i=0;i<n*2;i++) U[i]=u[i]/65535; for(let i=0;i<n*3;i+=3) if(P[i]<1e-4&&P[i]>-1e-4) P[i]=0; return {n,P,N,U,X:un(d.x,Uint8Array),k:d.k,I:un(d.i,Uint16Array)}; }
  // level 0 is the finest. Half an animal is stored; hair, which is not the same on both sides, is stored whole.
  function mesh(k,l){ const id=k+l; if(cache[id]) return cache[id]; const d=D[k],q=d.l[l],o=[]; const half=open(q,d.lo,d.hi),right=k==='horse'?b=>b>17?b+2:b:b=>b>17?b+2:b===3?4:b;
    const add=(m,g)=>{ const{P,N,U,X,I}=m,x=m.k; for(let t=0;t<I.length;t+=3) for(const j of g>0?[0,1,2]:[0,2,1]){ const i=I[t+j],a=i*3,e=i*x; o.push({p:[P[a]*g,P[a+1],P[a+2]],n:[N[a]*g,N[a+1],N[a+2]],u:[U[i*2],U[i*2+1]],b:[g>0?X[e]:right(X[e]),g>0?X[e+1]:right(X[e+1]),X[e+2]/255],s:X[e+3],t:x>4?[0,1,2].map(j=>(X[e+4+j]/255)**2.2):null}); } };
    add(half,1); add(half,-1); if(q.h) add(open(q.h,d.lo,d.hi),1); return cache[id]=o; }
  const plain=()=>gfx!=='high'; // phones and small machines get the second model at best
  const level=(k,q)=>k==='horse'?(plain()?[3,2,1]:[3,1,0])[q]:(plain()?[3,2,1]:[3,1,0])[q];

  /* ---- coats ---- */
  // Body, then mane, tail and lower legs, then how much white: below this height of the marking map is white. 2 is none at all.
  const COAT=[[[.2,.075,.025],[.010,.009,.008],.75],[[.085,.034,.016],[.008,.007,.007],.8],[[.024,.020,.019],[.010,.009,.009],.86],[[.27,.095,.032],[.26,.10,.04],.5],[[.125,.046,.02],[.12,.05,.026],.7],[[.40,.39,.375],[.12,.12,.125],2],[[.60,.58,.54],[.47,.45,.42],2],[[.36,.235,.115],[.032,.023,.017],.9]];
  // Which three coats a unit's horses have, from the colour it was given: half have the first, a third the second.
  const coats=(c,one)=>{ const q={r:(c>>16)/255,g:(c>>8&255)/255,b:(c&255)/255},l=q.r+q.g+q.b,t=l>2.4?[6,5,6]:l>1.8?[5,6,5]:l<.36?[2,1,0]:l<.62?[1,0,2]:q.r>q.g*1.7?[3,0,4]:l>1.3?[7,0,5]:[0,3,4]; return one?[t[0],t[0],t[0]]:t; };
  const vec=a=>'vec3('+a.map(v=>v.toFixed(4)).join(',')+')';
  // For shaders: cA is the coat, cB the points with the amount of white in w.
  const PICK=`vec3 cA[8]=vec3[8](${COAT.map(c=>vec(c[0])).join(',')}); vec3 cB[8]=vec3[8](${COAT.map(c=>vec(c[1])).join(',')}); float cW[8]=float[8](${COAT.map(c=>c[2].toFixed(3)).join(',')});
   void coatOf(vec3 three,float s,out vec3 A,out vec4 B){ float f=fract(s*7.31),g=fract(s*13.7),h=fract(s*29.9); int i=int((f<.5?three.x:f<.83?three.y:three.z)+.5); A=cA[i]*(.78+.44*g)*mix(vec3(1.06,.99,.9),vec3(.96,1.01,1.06),h); B=vec4(cB[i],cW[i]+(h-.5)*.3); }`;
  const COLOUR='vec3 coat(vec3 t,vec3 A,vec4 B){ float r=t.r*2.2; return mix(mix(A,B.rgb,t.g)*r,vec3(.62,.57,.5)*(.5+r*.5),clamp((t.b-B.w)/.05,0.,1.)); }';

  /* ---- hide ---- */
  function material(k){ const load=(f,s)=>{ const t=new THREE.TextureLoader().load('assets/'+k+f,i=>{ const most=COARSE?1024:plain()?1024:0; if(most&&t.image.width>most*(f==='_m.jpg'?.5:1)){ const c=document.createElement('canvas'),w=most*(f==='_m.jpg'?.5:1); c.width=c.height=w; c.getContext('2d').drawImage(t.image,0,0,w,w); t.image=c; t.needsUpdate=true; } left(k); },undefined,()=>{ failed=true; }); if(s) t.encoding=THREE.sRGBEncoding; t.anisotropy=AN; return t; }; let failed=false;
    const horse=k==='horse',m=new THREE.MeshStandardMaterial({map:load('_c.webp',1),normalMap:load('_n.jpg'),roughnessMap:load('_m.jpg'),envMapIntensity:.8,alphaTest:horse?.36:0}); m.normalScale.set(horse?1:1.15,horse?1:1.15);
    m.onBeforeCompile=s=>{ s.uniforms.tRag=RAGT; s.vertexShader=POSE+`\nattribute vec3 color; varying vec3 vA; varying vec4 vB; ${horse?PICK:''}\n`+s.vertexShader
        .replace('#include <beginnormal_vertex>',`vec3 pP=position; pose(pP); vec3 objectNormal=dot(pN,pN)>.5?pN:normal; ${horse?'coatOf(color,vSeed<0.?.3:vSeed,vA,vB);':''}`).replace('#include <begin_vertex>','vec3 transformed=pP;');
      s.fragmentShader=`varying vec3 vA; varying vec4 vB; varying vec3 vO; varying float vSeed; ${horse?COLOUR:''}\n`+s.fragmentShader
        .replace('#include <color_fragment>',`vec4 hM=texture2D(roughnessMap,vUv); ${horse?'diffuseColor.rgb=mix(diffuseColor.rgb,coat(diffuseColor.rgb,vA,vB),smoothstep(.05,.3,hM.b));':'diffuseColor.rgb*=.82+.3*fract(vSeed*17.3);'}
          float mud=smoothstep(${horse?'.62':'1.2'},0.,vO.y+hM.g*.3-.1)*(.35+.5*fract(vSeed*3.1)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.095,.06),mud*.6);`)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(hM.g,.95,mud*.7);').replace('#include <metalnessmap_fragment>','float metalnessFactor=0.;')
        .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=hM.r; reflectedLight.indirectSpecular*=hM.r*hM.r;'); }; m.customProgramCacheKey=()=>'fauna'+k; return m; }
  const list=()=>[crowdMat,mats.horse||crowdMat,mats.elephant||crowdMat];

  /* ---- fetching ---- */
  const todo={}; function left(k){ if(--todo[k]) return; ready[k]=true; changed(); }
  function fetchAll(){ for(const k of KINDS){ todo[k]=4; const s=document.createElement('script'); s.src='assets/'+k+'.js'; s.async=true; s.onload=()=>left(k); document.head.append(s); mats[k]=material(k); } }
  // New bodies for the men on the title screen at once; a battle that is being fought keeps the ones it began with.
  function changed(){ if(mode!=='play'){ PERF.clear(); HORDE.load(Object.keys(HORDE.crew)); } }
  // Called before a battle's bodies are made. True if anything in store was made for other circumstances.
  function settle(){ const t=plain()?'low':'high',k=KINDS.some(k=>live[k]!==ready[k]),old=k||tier!==null&&t!==tier&&(live.horse||live.elephant); tier=t; for(const k of KINDS) live[k]=ready[k]; return old; }
  const beast=u=>u==='elephant'||!!UNITS[u].horse;

  /* ---- building ---- */
  function put(b,k,tri,col){ const m=k==='horse'?20:21; { const[r,g,l]=col,P=b.p,N=b.n,C=b.c,A=b.a,W=b.w,T=b.t,B=b.bw,z=[0,0,0]; for(const v of tri){ const p=v.p,n=v.n,t=v.t||z,w=v.b; P.push(p[0],p[1],p[2]); N.push(n[0],n[1],n[2]); C.push(r,g,l); A.push(9,0,m); W.push(t[0],t[1],t[2]); T.push(v.u[0],v.u[1]); B.push(w[0],w[1],w[2]); } } return false; }
  function horse(b,c){ put(b,'horse',mesh('horse',level('horse',b.q)),coats(c,UNITS[b.unit]?.boss)); }
  const skin=(b,C=[1,1,1])=>rigged=!put(b,'elephant',mesh('elephant',level('elephant',b.q)),C);

  // Where a line from inside the animal leaves its skin.
  const flat={}; function soup(k){ if(flat[k]) return flat[k]; const T=mesh(k,1),o=[]; for(let t=0;t<T.length;t+=3){ if(T[t].s) continue; const a=T[t].p,c=T[t+1].p,e=T[t+2].p; o.push(a[0],a[1],a[2],c[0]-a[0],c[1]-a[1],c[2]-a[2],e[0]-a[0],e[1]-a[1],e[2]-a[2]); } return flat[k]=new Float32Array(o); }
  // most lines run straight across the animal: those need only the triangles at that distance from nose to tail
  const slabs={},SL=20; function slab(k,z){ let s=slabs[k]; if(!s){ s=slabs[k]=new Map(); const T=soup(k),L=new Map(); for(let t=0;t<T.length;t+=9){ const a=T[t+2],c=a+T[t+5],e=a+T[t+8]; for(let i=Math.floor(Math.min(a,c,e)*SL-.01);i<=Math.floor(Math.max(a,c,e)*SL+.01);i++){ let l=L.get(i); if(!l) L.set(i,l=[]); for(let j=0;j<9;j++) l.push(T[t+j]); } } for(const[i,l]of L) s.set(i,new Float32Array(l)); } return s.get(Math.floor(z*SL))||new Float32Array(0); }
  const felt=new Map(); function hit(k,o,d,out=0,far=9){ const id=k+o.map(v=>v.toFixed(4))+d.map(v=>v.toFixed(4))+far,l=Math.hypot(...d); let r=felt.get(id); if(r===undefined) felt.set(id,r=reach(k,o,d,far)); r=(r+out)/l; return [o[0]+d[0]*r,o[1]+d[1]*r,o[2]+d[2]*r]; }
  function reach(k,o,d,far){ const T=Math.abs(d[2])<1e-9?slab(k,o[2]):soup(k),l=Math.hypot(...d),x=d[0]/l,y=d[1]/l,z=d[2]/l; let best=0; for(let t=0;t<T.length;t+=9){ const ex=T[t+3],ey=T[t+4],ez=T[t+5],gx=T[t+6],gy=T[t+7],gz=T[t+8],hx=y*gz-z*gy,hy=z*gx-x*gz,hz=x*gy-y*gx,q=ex*hx+ey*hy+ez*hz; if(q<1e-10&&q>-1e-10) continue; const sx=o[0]-T[t],sy=o[1]-T[t+1],sz=o[2]-T[t+2],u=(sx*hx+sy*hy+sz*hz)/q; if(u<-1e-4||u>1.0001) continue; const wx=sy*ez-sz*ey,wy=sz*ex-sx*ez,wz=sx*ey-sy*ex,v=(x*wx+y*wy+z*wz)/q; if(v<-1e-4||u+v>1.0001) continue; const r=(gx*wx+gy*wy+gz*wz)/q; if(r>0&&r<far&&r>best) best=r; } return best; }

  /* ---- how an elephant moves ---- */
  // A row of bone matrices each, like everybody else. Bones: 16 body, 17 head, 0 1 2 13 14 trunk, 3 4 ears, 5 tail, 18 to 25 legs (upper and
  // lower; left fore, right fore, left hind, right hind), 6 7 driver, 8 9 10 spearman and his arm, 11 12 archer, 26 his arrow.
  const NB=RAG.NB,ROW0=RAG.TALL,ROWS=RAG.BIG,TRUNK=[[0,2.62,2.32],[1,2.1,2.7],[2,1.6,2.78],[13,1.05,2.72],[14,.6,2.68]],LEGS=[[.5,.82],[-.5,.82],[.5,-1.2],[-.5,-1.2]],FALL=[.25,.75,0,.5],HY=2.2,KN=.97,SEAT=[[0,2.5,1.3],[-.22,3.3,-.05],[.28,3.3,-.62]];
  const sm=ease,lim=(v,a,b)=>v<a?a:v>b?b:v,mx=()=>new Float64Array(12),root=mx(),head=mx(),A1=mx(),A2=mx(),T_=mx(); let nextRow=0,dirty=false;
  const stride=v=>1.9+.34*Math.abs(v); // metres from one fall of a foot to the next of the same foot
  function mul(o,a,b){ for(let i=0;i<12;i+=4) for(let j=0;j<4;j++) T_[i+j]=a[i]*b[j]+a[i+1]*b[4+j]+a[i+2]*b[8+j]+(j===3?a[i+3]:0); o.set(T_); return o; }
  // turned about the point p: first x, then z, then y; then moved
  function turn(o,x,y,z,rx,ry,rz,dx=0,dy=0,dz=0){ const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz); o[0]=c*e; o[1]=d*b-c*f*a; o[2]=c*f*b+d*a; o[4]=f; o[5]=e*a; o[6]=-e*b; o[8]=-d*e; o[9]=d*f*a+c*b; o[10]=c*a-d*f*b; for(let i=0;i<3;i++) o[i*4+3]=[x+dx,y+dy,z+dz][i]-o[i*4]*x-o[i*4+1]*y-o[i*4+2]*z; return o; }
  function mood(s){ const m=s.big||(s.big={t:-1,v:0,ear:0,up:0,hd:0,hy:0,hit:0}),dt=m.t<0||time<m.t||time-m.t>.5?-1:time-m.t; m.t=time; const go=(k,v,r)=>{ m[k]+=(v-m[k])*(dt<0?1:1-Math.exp(-dt*r)); },wild=s.st==='flee',mad=s.st==='adv'&&s.td<16,t=time+s.seed*50,v=s.gv??s.sp??0;
    go('v',s.st==='dead'?0:v,2.2); go('ear',wild||mad?1:0,wild?4:2.5); go('up',s.st==='dead'?0:wild?.95:mad?.35+.3*Math.sin(t*.8+2):0,2); go('hd',wild?-.2+.1*Math.sin(t*3):mad?-.13:.03,2); go('hy',wild?.28*Math.sin(t*2.1):mad?.1*Math.sin(t*1.3):.07*Math.sin(t*.45),3); m.hit=Math.sin(lim(s.atk||0,0,1)*Math.PI); return m; }
  function pose(s,D,o){ const m=mood(s),t=time+s.seed*50,v=Math.abs(m.v),go=sm(.05,.6,v),run=sm(2.2,5,v),ph=s.ph/2/Math.PI,c1=Math.sin(s.ph),c2=Math.sin(s.ph*2),L=stride(v),du=.73-.19*sm(.8,5,v),dead=s.st==='dead',f=dead?lim(s.dt/2.1,0,1):0,buck=sm(0,.55,f)*(1-.5*sm(.6,1,f)),hit=m.hit,set=(b,M)=>D.set(M,o+b*12);
    // tons of animal: it rolls from leg to leg, sinks as each foot takes the weight, and the head nods against it
    const sway=.065*go*Math.sin(s.ph+.35),y=-.05-.022*go*(1+c2)-.05*run*(.5-.5*c2)-buck*.75,pit=.014*go*Math.sin(s.ph*2+1.1)*(1+run)+buck*.16-hit*.05,rol=.026*go*c1*(1+.4*run)+(dead?0:(1-go)*.010*Math.sin(t*.7)),hz=hit*.14; turn(root,0,2.2,-.2,pit,(dead?0:.02*go*c1),rol,sway,y,hz); set(16,root);
    turn(A1,0,2.55,1.25,m.hd+go*(.045+.03*run)*Math.sin(s.ph*2+.9)-hit*.28+(dead?.35*f:0)+(dead?0:.02*Math.sin(t*1.1)),m.hy,-.5*rol); mul(head,root,A1); set(17,head);
    A2.set(head); for(let i=0;i<5;i++){ const up=m.up*(-[.62,.5,.55,.75,.85][i]+.08*Math.sin(t*4.2+i*.8)),idle=(1-m.up)*(dead?0:.055*Math.sin(t*.9-i*.75)+go*.07*Math.sin(s.ph*2-.6-i*.55)),limp=dead?[.12,.2,.25,.3,.3][i]*f:0,side=(dead?0:(1-m.up)*.05*Math.sin(t*.55-i*.6)+go*.05*Math.sin(s.ph-i*.5))+hit*[.3,.35,.3,.2,.1][i]*Math.sin(s.seed*40+1); turn(A1,0,TRUNK[i][1],TRUNK[i][2],up+idle+limp,0,side); mul(A2,A2,A1); set(TRUNK[i][0],A2); }
    for(const g of[1,-1]){ const e=(1-m.ear)*(.1+.16*Math.max(0,Math.sin(t*1.25+g*.15))*(dead?0:1)+.03*go*c2)+m.ear*(.98+.07*Math.sin(t*5.5)); turn(A1,g*.5,2.74,1.62,0,-g*e,g*.03*c2*go); set(g>0?3:4,mul(A2,head,A1)); }
    turn(A1,0,2.68,-1.95,.5*m.ear+.04*Math.sin(t*1.1),0,dead?0:(.16+.16*m.ear)*Math.sin(t*(1.25+1.6*m.ear))+.06*go*c1); set(5,mul(A2,root,A1));
    for(let i=0;i<4;i++){ const[x,z]=LEGS[i],fore=i<2,u=((ph+FALL[i])%1+1)%1,S=du*L*.5,hx=root[0]*x+root[1]*HY+root[2]*z+root[3],hy=root[4]*x+root[5]*HY+root[6]*z+root[7],hzz=root[8]*x+root[9]*HY+root[10]*z+root[11]; let tz=0,ty=0; if(u<du) tz=1-2*u/du; else { const e=(u-du)/(1-du); tz=-1+2*(e*e*(3-2*e)); ty=Math.sin(Math.PI*Math.pow(e,.8))*(.15+.16*run+(fore?.03:0)); } tz*=S*go; ty*=go; if(dead) tz+=buck*(fore?-.35:.45);
      for(let pass=0;pass<2;pass++){ const l1=HY-KN,l2=KN,dy=ty-hy,dz=z+tz-hzz,d=lim(Math.hypot(dy,dz),.9,(l1+l2)*.9992),ph0=Math.atan2(-dz,-dy),a1=ph0-Math.acos(lim((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1)),ky=hy-Math.cos(a1)*l1,kz=hzz-Math.sin(a1)*l1,fy=hy-Math.cos(ph0)*d,fz=hzz-Math.sin(ph0)*d,a2=Math.atan2(kz-fz,ky-fy),lz=Math.atan2(x-hx,d)*(dead?0:1); turn(A1,x,HY,z,a1,0,lz,hx-x,hy-HY,hzz-z); set(18+i*2,A1); const kx=hx+Math.sin(lz)*(hy-ky); turn(A1,x,KN,z,a2,0,lz,kx-x,ky-KN,kz-z); set(19+i*2,A1); if(!pass) ty+=Math.min(.17,Math.abs(Math.sin(a2))*(fore?.34:.2)); } } // the sole is broad: a slanting leg stands on its edge
    // the driver rocks with the neck; the men in the tower hold on
    for(let i=0;i<3;i++){ const[x,y,z]=SEAT[i],lo=[6,8,11][i],hi=[7,9,12][i],w=s.st==='flee'?1:0; turn(A1,x,y,z,0,i&&!dead?.25*Math.sin(t*.35+i*2.1):0,0); mul(A2,i?root:head,A1); set(lo,A2); turn(A1,x,y+1,z,i?.05+.10*run*Math.sin(s.ph*2+i)+.12*w:.05+.08*go*c2-.2*w,0,-(i?1.3:.8)*rol-.05*go*Math.sin(s.ph+.6+i)); mul(A2,A2,A1); set(hi,A2); if(i===1){ turn(A1,x-.17,y+1.38,z,-.25-1.1*hit+.06*Math.sin(t*.9),0,0); set(10,mul(A1,A2,A1)); } if(i===2) set(26,A2); } }
  let rigged=false; function row(s){ if(!rigged||s.u!=='elephant') return -1; const m=s.big||(mood(s),s.big); if(m.row===undefined){ m.row=ROW0+nextRow++%ROWS; } if(m.at!==time||mode!=='play'){ m.at=time; pose(s,RAG.data,m.row*NB*12); dirty=true; } return m.row; }
  function send(){ if(dirty){ ANIM.up(ROW0,Math.min(ROWS,nextRow)); dirty=false; } }

  /* ---- for the far bodies in horde.js ---- */
  const pack=c=>20+c[0]+8*c[1]+64*c[2];
  const HUE=`if(m>19.5){ float k3=floor(m-20.+.5); vec3 cc=vec3(mod(k3,8.),mod(floor(k3/8.),8.),floor(k3/64.)),A; vec4 B; coatOf(cc,s,A,B); k=coat(color,A,B)*(.8+.2*smoothstep(.5,1.6,y)); float mud=smoothstep(.75,0.,y+.07); hC=mix(k,vec3(.13,.095,.06),mud*.45); hM=vec4(.6,0.,iB.w,0.); return; }`;

  addEventListener('load',()=>setTimeout(fetchAll,600));
  return {live,ready,settle,beast,list,mats,mesh,horse,skin,hit,coats,pack,PICK,COLOUR,HUE,level,pose,row,send,stride,SEAT};
})();
