// How soldiers and horses move. Men play motion capture (assets/motion.js, made by tools/motion.py); weapons and shields are then placed
// where a man would hold them and the arms reach for them. Horses walk, trot and gallop with the footfalls of real gaits.
//
// Each pose is a row of bone matrices in the same texture the ragdolls use, so the crowd shader has one way to draw everybody and a
// ragdoll starts in exactly the pose the man was in. Men near you get a row of their own, worked out every frame. Everybody further
// away shares a few hundred poses per kind of soldier, worked out once when the battle loads.
const ANIM=(()=>{
  const NB=RAG.NB,W=NB*3,data=RAG.data,NEAR=RAG.ROWS,MAXN=448,FAR0=NEAR+MAXN+2,PI2=Math.PI*2;
  const SHO=1.05,ROOT=.945,sm=(a,b,v)=>{ v=(v-a)/(b-a); return v<=0?0:v>=1?1:v*v*(3-2*v); };

  /* ---- clips ---- */
  // 14 frames per pose: pelvis, chest, head, left arm and forearm, right arm and forearm, left thigh and shin, right thigh and shin, feet, right hand
  const NQ=14,C={},SWAP=[0,1,2,5,6,3,4,9,10,7,8,12,11,13];
  for(const k in MOTION){ const m=MOTION[k],u=(b,d)=>Float32Array.from(new Int16Array(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer),v=>v/d),c=C[k]={n:m.n,L:m.L,T:m.T,q:u(m.q,32767),r:u(m.r,16384)};
    // the same man in a mirror: twice the variety for nothing
    const q=new Float32Array(c.q.length),r=c.r.slice(); for(let f=0;f<m.n;f++){ r[f*3]*=-1; for(let b=0;b<NQ;b++){ const o=(f*NQ+b)*4,s=(f*NQ+SWAP[b])*4; q[o]=c.q[s]; q[o+1]=-c.q[s+1]; q[o+2]=-c.q[s+2]; q[o+3]=c.q[s+3]; } } C[k+'m']={...c,q,r,half:m.L>0}; }
  const pair=(...n)=>n.flatMap(k=>[C[k],C[k+'m']]),WALK=pair('walk0','walk1','walk2'),JOG=pair('jog0','jog1','jog2'),RUN=pair('run0','run1','run2'),BACK=pair('back0'),IDLE=pair('idle0','idle1','idle2'),READY=pair('ready0','ready1'),DUCK=pair('duck0','duck1');
  const Q=new Float32Array(NQ*4),R=[0,0,0]; let qw=0;
  // Pose inputs are bounded (unit quaternions and limb lengths in metres).
  // Direct sums of squares are safe here, including for a near-zero blend.
  const length3=(x,y,z)=>Math.sqrt(x*x+y*y+z*z);
  const length4=(x,y,z,w)=>Math.sqrt(x*x+y*y+z*z+w*w);
  const clear=()=>{ Q.fill(0); R[0]=R[1]=R[2]=0; qw=0; };
  // like: the frame of the clip that decides which way round each joint turns, so that the choice cannot change in the middle of a blend
  function play(c,f,w,from=0,to=NQ,like=-1){ const n=c.n,i=Math.floor(f),u=f-i,a=((i%n)+n)%n*NQ*4,b=(((i+1)%n)+n)%n*NQ*4,q=c.q; for(let e=from*4;e<to*4;e+=4){ const x=q[a+e],y=q[a+e+1],z=q[a+e+2],v=q[a+e+3],s=(x*q[b+e]+y*q[b+e+1]+z*q[b+e+2]+v*q[b+e+3]<0?-u:u)*w,t=(1-u)*w,X=x*t+q[b+e]*s,Y=y*t+q[b+e+1]*s,Z=z*t+q[b+e+2]*s,V=v*t+q[b+e+3]*s,l=like<0?-1:like*NQ*4+e,g=(l<0?Q[e]*X+Q[e+1]*Y+Q[e+2]*Z+Q[e+3]*V:Q[e]*q[l]+Q[e+1]*q[l+1]+Q[e+2]*q[l+2]+Q[e+3]*q[l+3])<0?-1:1; Q[e]+=g*X; Q[e+1]+=g*Y; Q[e+2]+=g*Z; Q[e+3]+=g*V; }
    if(!from){ const r=c.r,j=a/NQ/4*3,k=b/NQ/4*3; for(let e=0;e<3;e++) R[e]+=(r[j+e]*(1-u)+r[k+e]*u)*w; } }
  function settle(from=0,to=NQ){
    for(let e=from*4;e<to*4;e+=4){
      const x=Q[e], y=Q[e+1], z=Q[e+2], w=Q[e+3];
      const scale=1/(length4(x,y,z,w)||1);
      Q[e]=x*scale;
      Q[e+1]=y*scale;
      Q[e+2]=z*scale;
      Q[e+3]=w*scale;
    }
  }
  const fade=(w,from=0,to=NQ)=>{ for(let e=from*4;e<to*4;e++) Q[e]*=1-w; if(!from){ R[0]*=1-w; R[1]*=1-w; R[2]*=1-w; } };
  // Steps follow from speed: each clip knows how far its stride carries a man, so planted feet stay put.
  const TAB=(v,T)=>{ for(let i=1;i<T.length;i++) if(v<T[i][0]){ const[a,b]=T[i-1],[c,d]=T[i]; return b+(d-b)*(v-a)/(c-a); } return T[T.length-1][1]; };
  const HSTEP=[[0,1.3],[1.6,1.8],[3.6,2.7],[8,4.3],[11,5.4]];
  const toJog=v=>sm(1.7,2.7,v),toRun=v=>sm(3.1,4,v);
  function rate(v,horse,s=.5){ if(horse) return Math.abs(v)/TAB(Math.abs(v),HSTEP); if(v<0) return -v/C.back0.L; const i=(s*5.999)|0,j=toJog(v),r=toRun(v); return v/((WALK[i].L*(1-j)+(JOG[i].L*(1-r)+RUN[i].L*r)*j)*Math.min(1,.72+.28*v/1.2)); } // slow steps are short

  /* ---- small sums ---- */
  // 3x3 matrices are row by row
  const M=()=>new Float64Array(9),P3=()=>new Float64Array(3);
  const ofQ=(o,x,y,z,w)=>{ o[0]=1-2*(y*y+z*z); o[1]=2*(x*y-w*z); o[2]=2*(x*z+w*y); o[3]=2*(x*y+w*z); o[4]=1-2*(x*x+z*z); o[5]=2*(y*z-w*x); o[6]=2*(x*z-w*y); o[7]=2*(y*z+w*x); o[8]=1-2*(x*x+y*y); return o; };
  const boneM=(o,b)=>ofQ(o,Q[b*4],Q[b*4+1],Q[b*4+2],Q[b*4+3]);
  const partM=(o,b,f)=>{ const e=b*4,w=Q[e+3]<0?-1:1,x=Q[e]*w*f,y=Q[e+1]*w*f,z=Q[e+2]*w*f,v=1-f+Math.abs(Q[e+3])*f,l=1/length4(x,y,z,v); return ofQ(o,x*l,y*l,z*l,v*l); }; // a share of the turn
  const mulT=(o,a,b)=>{ for(let i=0;i<3;i++) for(let j=0;j<3;j++) o[i*3+j]=a[i*3]*b[j*3]+a[i*3+1]*b[j*3+1]+a[i*3+2]*b[j*3+2]; return o; }; // a times b turned over
  const mul=(o,a,b)=>{ for(let i=0;i<3;i++) for(let j=0;j<3;j++) o[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j]; return o; };
  const put=(o,p,m,x,y,z)=>{ o[0]=p[0]+m[0]*x+m[1]*y+m[2]*z; o[1]=p[1]+m[3]*x+m[4]*y+m[5]*z; o[2]=p[2]+m[6]*x+m[7]*y+m[8]*z; return o; };
  // axes as columns: x along h, y along d
  const axes=(o,dx,dy,dz,hx,hy,hz)=>{ let l=1/(length3(dx,dy,dz)||1); dx*=l; dy*=l; dz*=l; const k=hx*dx+hy*dy+hz*dz; hx-=k*dx; hy-=k*dy; hz-=k*dz; l=1/(length3(hx,hy,hz)||1); hx*=l; hy*=l; hz*=l; o[0]=hx; o[3]=hy; o[6]=hz; o[1]=dx; o[4]=dy; o[7]=dz; o[2]=hy*dz-hz*dy; o[5]=hz*dx-hx*dz; o[8]=hx*dy-hy*dx; return o; };
  const lay=(out,o,b,m,p,r)=>{ const e=o+b*12; for(let i=0;i<3;i++){ const k=i*3; out[e+i*4]=m[k]; out[e+i*4+1]=m[k+1]; out[e+i*4+2]=m[k+2]; out[e+i*4+3]=p[i]-m[k]*r[0]-m[k+1]*r[1]-m[k+2]*r[2]; } };
  const copy=(out,o,a,b)=>{ out.copyWithin(o+b*12,o+a*12,o+a*12+12); };

  /* ---- what each kind of soldier carries ---- */
  const kits={};
  function kit(u){
    if(kits[u]) return kits[u]; const d=u==='marine'?{s:{weapon:'rifle'}}:UNITS[u]; if(!d.s||d.gun) return kits[u]=null;
    const w=d.s.weapon==='flagpike'?'pike':d.s.weapon,two=/musket|rifle|mg|bow|pike/.test(w),ride=!!d.horse,oy=ride?HORSE.back-.86:0,m=model((two?'rifle':'shield')+'_hi'),K={u,w,two,ride,oy,shield:!!d.s.shield,axe2:w==='axe'&&!d.s.shield,grip:d.s.grip??-.34,flag:d.s.weapon==='flagpike',throws:!!d.throws,lock:d.s.gun==='crossbow'?'span':/snider/.test(d.s.gun)?'breech':''};
    // the middle of each fist
    const fist=s=>{ const L=[[],[],[]]; for(let i=0;i<m.r.length;i++) if(Math.round(m.r[i]*255)===5&&(m.d[i]>.5?1:-1)===s) for(let j=0;j<3;j++) L[j].push(m.p[i*3+j]); return L.map(a=>{ a.sort((p,q)=>p-q); return a[a.length>>1]; }); };
    const up=p=>[p[0],p[1]+oy,p[2]],arm=s=>{ const[a,b]=ARMS[two?'rifle':'shield'][s],h=fist(s),u=b.map((v,i)=>v-a[i]),f=h.map((v,i)=>v-b[i]),n=V(...u).cross(V(...f)),B0=axes(M(),...u,n.x,n.y,n.z),B1=axes(M(),...f,n.x,n.y,n.z); return{s:up(a),e:up(b),h:up(h),l1:Math.hypot(...u),l2:Math.hypot(...f),B0,B1,f}; };
    K.L=arm(1); K.R=arm(-1);
    const leg=s=>{ const h=[s*.095,.92,0],k=[s*.16,.514,.015],a=[s*.207,.085,.03],t=.16*s; return{h,k,a,l1:Math.hypot(...k.map((v,i)=>v-h[i])),l2:Math.hypot(...a.map((v,i)=>v-k[i])),B0:axes(M(),...k.map((v,i)=>v-h[i]),Math.cos(t),0,-Math.sin(t)),B1:axes(M(),...a.map((v,i)=>v-k[i]),Math.cos(t),0,-Math.sin(t)),F:axes(M(),Math.sin(.315*s),0,Math.cos(.315*s),Math.cos(.315*s),0,-Math.sin(.315*s))}; };
    K.lL=leg(1); K.lR=leg(-1);
    // the line each weapon was modelled along: a point, a direction, and how far from that point it is held
    const A={spear:[[-.294,1.25,.3],.62,-.12],lance:[[-.294,1.15,.3],1.38,-.45],pike:[[-.09,1.35,.3],1.2,-1.5],sword:[[-.294,1.09,.3],.3,0],axe:[[-.294,1.4,.42],.35,K.axe2?-.12:-.42],bow:[[-.08,1.12,.47],0,0],musket:[[-.085,1.125,.5],1.5108,0],rifle:[[-.085,1.165,.3],1.5708,0],mg:[[-.085,1.165,.3],1.5708,0]}[w]||[[-.294,1.1,.3],.3,0];
    K.d0=[0,Math.cos(A[1]),Math.sin(A[1])]; K.B=axes(M(),...K.d0,1,0,0); K.g=w==='musket'||w==='rifle'||w==='mg'?K.R.h.slice():up(A[0].map((v,i)=>v+K.d0[i]*A[2]));
    K.nock=[-.08,1.12+oy,/longbow|narcher/.test(u)?.071:.123]; // where the string of each bow in gear.js hangs
    // a pikeman's other weapon, held in the same right hand
    if(w==='pike'){ const t=.3,d=[0,Math.cos(t),Math.sin(t)]; K.short={...K,w:'sword',two:false,shield:false,fist2:true,d0:d,B:axes(M(),...d,1,0,0),g:up([-.09,1.085,.3])}; }
    K.same=[w,ride,K.shield,K.axe2,K.grip,K.flag,K.lock,K.nock[2]].join(); // kinds that move alike share their distant poses
    return kits[u]=K;
  }

  /* ---- one man, one pose ---- */
  // Places for the right hand are given as if he stood upright in the modelled pose; directions are where the weapon points.
  const pW=P3(),dW=P3(),root=P3(),waist=P3(),neck=P3(),sh=P3(),el=P3(),ha=P3(),tg=P3(),hp=P3(),kn=P3(),an=P3(),t0=P3(),anc=P3(),pole=P3();
  const mP=M(),mC=M(),mH=M(),mF=M(),mA=M(),mB=M(),mD=M(),mW=M(),mS=M(),mT=M(),I3=M(),ZERO=[0,0,0]; I3[0]=I3[4]=I3[8]=1;
  const to=(w,x,y,z,a,b,c)=>{ if(w<=0) return; pW[0]+=(x-pW[0])*w; pW[1]+=(y-pW[1])*w; pW[2]+=(z-pW[2])*w; const l=length3(a,b,c); dW[0]+=(a/l-dW[0])*w; dW[1]+=(b/l-dW[1])*w; dW[2]+=(c/l-dW[2])*w; };
  // Two-bone reach from s towards t with the joint pushed towards the pole. Writes the joint and where the end really got to.
  const REACH_LIMIT=.995; // leave a slight bend so the knee or elbow cannot lock
  function reach(s,t,l1,l2,px,py,pz,j,e,B1,B2){ let dx=t[0]-s[0],dy=t[1]-s[1],dz=t[2]-s[2],d=length3(dx,dy,dz)||1e-6; dx/=d; dy/=d; dz/=d; d=Math.min((l1+l2)*REACH_LIMIT,Math.max(Math.abs(l1-l2)+.03,d)); const c=px*dx+py*dy+pz*dz; px-=c*dx; py-=c*dy; pz-=c*dz; let l=length3(px,py,pz); if(l<1e-4){ px=0; py=-dz; pz=dy; l=Math.hypot(py,pz)||1; } px/=l; py/=l; pz/=l;
    const a=(l1*l1+d*d-l2*l2)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a)); j[0]=s[0]+dx*a+px*h; j[1]=s[1]+dy*a+py*h; j[2]=s[2]+dz*a+pz*h; e[0]=s[0]+dx*d; e[1]=s[1]+dy*d; e[2]=s[2]+dz*d;
    // Planted legs keep the captured twist via aimAt. They need only the
    // knee and ankle positions.
    if(!B1) return;
    const hx=py*dz-pz*dy,hy=pz*dx-px*dz,hz=px*dy-py*dx; axes(B1,j[0]-s[0],j[1]-s[1],j[2]-s[2],hx,hy,hz); axes(B2,e[0]-j[0],e[1]-j[1],e[2]-j[2],hx,hy,hz); }
  // Turn a limb to point from p to q the short way, so that it keeps the twist it had.
  const aimAt=(m,p,q,l)=>{ const bx=(q[0]-p[0])/l,by=(q[1]-p[1])/l,bz=(q[2]-p[2])/l,x=m[4]*bz-m[7]*by,y=m[7]*bx-m[1]*bz,z=m[1]*by-m[4]*bx,w=Math.max(.05,1+m[1]*bx+m[4]*by+m[7]*bz),n=1/length4(x,y,z,w); ofQ(mT,x*n,y*n,z*n,w*n); mul(mD,mT,m); m.set(mD); };
  // Roll the forearm so that the fist closes round the shaft. g: the grip in the modelled pose, w: where the shaft points now.
  function twist(D,f,g,w,out){ const ax=f[0],ay=f[1],az=f[2],gx=D[0]*g[0]+D[1]*g[1]+D[2]*g[2],gy=D[3]*g[0]+D[4]*g[1]+D[5]*g[2],gz=D[6]*g[0]+D[7]*g[1]+D[8]*g[2],a=gx*ax+gy*ay+gz*az,b=w[0]*ax+w[1]*ay+w[2]*az,ux=gx-a*ax,uy=gy-a*ay,uz=gz-a*az,vx=w[0]-b*ax,vy=w[1]-b*ay,vz=w[2]-b*az; let t=Math.atan2(ax*(uy*vz-uz*vy)+ay*(uz*vx-ux*vz)+az*(ux*vy-uy*vx),ux*vx+uy*vy+uz*vz); t=Math.max(-1.5,Math.min(1.5,t))*Math.min(1,length3(vx,vy,vz)*2.5); const s=Math.sin(t/2); ofQ(mT,ax*s,ay*s,az*s,Math.cos(t/2)); mul(out,mT,D); }
  const PIKES=[.98,1.16,1.33,1.47,1.56]; // how high each rank of a phalanx holds its lowered pike
  // Close infantry only. Remember each planted ankle in world space, so the
  // body can shift over it as the ranks shuffle and turn. The two leg solves
  // use shared scratch space, just like the arm solves.
  const legs=[0,1].map(()=>({hip:P3(),knee:P3(),ankle:P3(),goal:P3(),thigh:M(),shin:M(),foot:M()}));
  const groundFrame=M();
  const footAnchor=()=>({x:0,z:0,downX:0,downZ:0,aheadX:0,aheadZ:0});
  function followGround(A,s,dt,cy,sy,weight){
    const g=A.ground??={x:s.x,z:s.z,yaw:s.yaw,forward:1,side:0,turn:0,drop:0,feet:[footAnchor(),footAnchor()]};
    g.reset=dt<0||dt>.12||!g.weight;
    if(g.reset){
      g.forward=1; g.side=g.turn=g.drop=0;
    } else if(dt>0){
      // Resolve motion in soldier space. During a turn in place, each foot
      // follows a short arc around the centre of the stance.
      const dx=s.x-g.x,dz=s.z-g.z;
      const stride=Math.max(.4,Math.abs(s.gv??s.sp),.3*(s.turn||0))*dt;
      const sign=A.v<0?-1:1, ease=1-Math.exp(-dt*14);
      g.forward+=(clamp(sign*(sy*dx+cy*dz)/stride,0,1)-g.forward)*ease;
      g.side+=(clamp(sign*(cy*dx-sy*dz)/stride,-1,1)-g.side)*ease;
      g.turn+=(clamp(sign*(s.yaw-g.yaw)*.12/stride,-.5,.5)-g.turn)*ease;
    }
    g.x=s.x; g.z=s.z; g.yaw=s.yaw; g.cy=cy; g.sy=sy; g.scale=s.sc; g.weight=weight; g.dt=dt;
    // Three heights give the local plane, including a slope across the path.
    // Ignore cliffs steeper than a soldier can stand on.
    const span=.3,y=H(s.x,s.z);
    g.dx=weight*clamp((H(s.x+cy*span,s.z-sy*span)-y)/span,-.55,.55);
    g.dz=weight*clamp((H(s.x+sy*span,s.z+cy*span)-y)/span,-.55,.55);
    axes(groundFrame,-g.dx,1,-g.dz,1,g.dx,0);
  }

  // Lowest of heel, ball and toe relative to the ankle, as in tools/motion.py.
  // In the captured foot frame Y points along the shoe and Z points down.
  function sole(y,z){ return .085*z+Math.min(-.05*y,.12*y,.17*y-.002*z); }

  function captureLeg(i,G,hip,knee,ankle,thigh,shin,foot){
    const b=i?9:7;
    put(hip,root,mP,G.h[0],G.h[1]-ROOT,0);
    boneM(thigh,b); boneM(shin,b+1); boneM(foot,11+i);
    put(knee,hip,thigh,0,G.l1,0); put(ankle,knee,shin,0,G.l2,0);
  }

  function plant(A,i,L,G,moving){
    const g=A.ground,foot=g.feet[i],side=i?-1:1;
    const {hip,knee,ankle,goal,thigh,shin}=L;
    captureLeg(i,G,hip,knee,ankle,thigh,shin,L.foot);

    const F=L.foot;
    const lift=ankle[1]+sole(F[4],F[5]);
    const phase=(A.ph/PI2+i*.5)%1;
    // A forward cycle starts at heel strike. At speed there is a real
    // flight phase. Walking backwards reverses the support interval.
    const run=toJog(A.v);
    const stance=A.v<0 ? sm(.28,.39,phase)*(1-sm(.83,.98,phase))
      : sm(.01+.05*run,.09+.03*run,phase)*(1-sm(.47-.18*run,.61-.22*run,phase));
    const contact=lerp(1,stance,moving)*(1-sm(.035,.085,lift))*g.weight;
    // Standing and shuffling sideways put weight across the sole. Keep
    // the full heel and toe motion of forward and backward strides.
    const spread=Math.min(1,Math.abs(g.side)+Math.abs(g.turn));
    const flat=(1-moving*(1-spread))*contact*.8;
    if(flat>0) axes(F,F[1],F[4]*(1-flat),F[7],F[0],F[3]*(1-flat),F[6]);
    // Follow both slope axes on landing. Preserve the captured roll in flight.
    const align=1-sm(.06,.2,lift);
    if(align>0){
      mul(mD,groundFrame,F);
      if(align===1) F.set(mD);
      else axes(F,lerp(F[1],mD[1],align),lerp(F[4],mD[4],align),lerp(F[7],mD[7],align),
                  lerp(F[0],mD[0],align),lerp(F[3],mD[3],align),lerp(F[6],mD[6],align));
    }
    const step=ankle[2]-root[2], travel=moving*g.weight;
    let x=ankle[0]+travel*(side*.1*spread+clamp(step*g.side,-.12,.12));
    let z=ankle[2]+travel*step*(g.forward-1-side*g.turn);
    // Roll over the heel, then the toe. A fixed ankle would drag the
    // toe backward as the heel comes up, especially at a run.
    const pitch=F[4]-g.dx*F[1]-g.dz*F[7],down=F[5]-g.dx*F[2]-g.dz*F[8];
    const pivot=lerp(-.05,.17,sm(.035,-.035,pitch));
    const aheadX=g.cy*F[1]+g.sy*F[7],aheadZ=g.cy*F[7]-g.sy*F[1];
    const downX=g.cy*F[2]+g.sy*F[8],downZ=g.cy*F[8]-g.sy*F[2];
    // Release a foot before a long shove can stretch the leg. Fade the
    // correction through heel strike and toe-off.
    if(contact>0&&!g.reset){
      const dx=(foot.x-g.x)/g.scale+pivot*(foot.aheadX-aheadX)+.085*(foot.downX-downX);
      const dz=(foot.z-g.z)/g.scale+pivot*(foot.aheadZ-aheadZ)+.085*(foot.downZ-downZ);
      const ex=g.cy*dx-g.sy*dz-x,ez=g.sy*dx+g.cy*dz-z;
      const keep=contact*Math.min(1,.12/Math.sqrt(ex*ex+ez*ez+1e-8));
      x+=ex*keep; z+=ez*keep;
    }
    // A sideways step opens the stance. Keep each ankle on its own side
    // when a turn swings the hips across the planted foot.
    if(spread>.02) x+=side*Math.max(0,.06-side*x)*sm(.02,.24,spread)*g.weight;
    foot.aheadX=aheadX; foot.aheadZ=aheadZ; foot.downX=downX; foot.downZ=downZ;
    foot.x=g.x+g.scale*(g.cy*x+g.sy*z);
    foot.z=g.z+g.scale*(g.cy*z-g.sy*x);

    const soleY=sole(pitch,down);
    const clearance=lift<0?lift*(1-g.weight):lift*(1-contact);
    goal[0]=x; goal[1]=g.dx*x+g.dz*z-soleY+clearance; goal[2]=z;

    // Each leg limits how high the pelvis can sit above the planted foot.
    const length=(G.l1+G.l2)*REACH_LIMIT;
    const dx=x-hip[0],dz=z-hip[2];
    return goal[1]+Math.sqrt(Math.max(0,length*length-dx*dx-dz*dz))-hip[1];
  }

  function groundLegs(K,A,moving,out,o){
    const g=A.ground;
    const left=plant(A,0,legs[0],K.lL,moving);
    const right=plant(A,1,legs[1],K.lR,moving);
    const drop=clamp(Math.min(left,right),-.24,0);
    // Let weight settle immediately, then let the body rise over the next step.
    g.drop=g.reset?drop:Math.min(drop,g.drop+Math.max(0,g.dt)*.65);
    root[1]+=g.drop;
    for(let i=0;i<2;i++){
      const G=i?K.lR:K.lL,b=i?9:7;
      const {hip,knee,ankle,thigh,shin,foot,goal}=legs[i];
      hip[1]+=g.drop; knee[1]+=g.drop; ankle[1]+=g.drop;
      // Keep the captured knee bend. On a straight leg, -Z points forward.
      reach(hip,goal,G.l1,G.l2,knee[0]-(hip[0]+ankle[0])*.5-thigh[2]*.03,
            knee[1]-(hip[1]+ankle[1])*.5-thigh[5]*.03,
            knee[2]-(hip[2]+ankle[2])*.5-thigh[8]*.03,knee,ankle);
      aimAt(thigh,hip,knee,G.l1); aimAt(shin,knee,ankle,G.l2);
      lay(out,o,b,mulT(mD,thigh,G.B0),hip,G.h);
      lay(out,o,b+1,mulT(mD,shin,G.B1),knee,G.k);
      lay(out,o,26+i,mulT(mD,foot,G.F),ankle,G.a);
    }
  }

  const GR=[0,.89,.45]; // the hole through the right fist
  // A: v speed, ph step phase, t clock, s 0-1 who he is, ready, duck, loose (arms free), atk 0-1 through a blow, aim, draw, shot (time since), load, cheer, look, ground under the feet
  function solve(K,A,out,o){
    const s=A.s,var6=(s*5.999)|0,ph=A.ph/PI2,t=A.t+s*40,v=A.v,av=Math.abs(v),ride=K.ride,oy=K.oy,duck=A.duck,aim=A.aim,atk=A.atk,w=K.w,blow=atk>0&&atk<1&&!K.flag?sm(0,.28,atk)*(1-sm(.62,1,atk)):0;
    /* the body: one clip fading into the next */
    clear(); const mv=ride?0:sm(.08,.7,av),ready=A.ready*(1-mv*.85);
    if(mv<1){ const a=IDLE[var6],b=READY[(s*3.999)|0],r=ready*.6*(1-aim); play(a,t*a.n/a.T,(1-mv)*(1-r)); if(r>0) play(b,t*1.15*b.n/b.T,(1-mv)*r); }
    if(mv>0){ if(v<0){ const c=BACK[s>.5?1:0]; play(c,(ph+(c.half?.5:0))*c.n,mv); } else { const j=toJog(v),r=toRun(v),c=WALK[var6],e=JOG[var6],g=RUN[var6]; if(j<1) play(c,(ph+(c.half?.5:0))*c.n,mv*(1-j)); if(j>0&&r<1) play(e,(ph+(e.half?.5:0))*e.n,mv*j*(1-r)); if(r>0) play(g,(ph+(g.half?.5:0))*g.n,mv*j*r); } }
    settle();
    // a clip for the upper body and the weapon hand; standing men give their hips and legs to it as well, moving men keep their stride
    const act=(c,f,k,e)=>{ const l=ride?0:k*(1-sm(.1,.6,mv)); fade(k,1,7); play(c,f,k,1,7,e); fade(k,13); play(c,f,k,13,14,e); if(l>0){ fade(l,0,1); play(c,f,l,0,1,e); fade(l,7,13); play(c,f,l,7,13,e); } settle(); };
    let swing=0;
    if(aim>0&&!ride){ const bow=w==='bow',c=bow?C.bow:C.gun,f=bow?Math.min(c.n-1.01,A.draw*(c.n-2)):t*4%(c.n-1); act(c,f,aim,c.n-1); }
    if(blow>0){ let c,f,hit; if(w==='sword'||w==='axe'&&!K.axe2){ c=s*7%1<.5?C.swing0:C.swing1; hit=c===C.swing0?18:21; if(w==='axe'&&s*13%1<.6){ c=C.chop0; hit=12; } swing=1; } else if(K.axe2){ c=s*7%1<.6?C.chop0:C.chop1; hit=c===C.chop0?12:29; swing=1; } else { c=C.swing1; hit=21; }
      const chop=c===C.chop0,a0=chop?6:c===C.chop1?8:0; f=atk<.45?a0+(hit-a0)*(chop?atk*atk/.2025:atk/.45):hit+(c.n-1.01-hit)*Math.min(1,(atk-.45)/.5); act(c,f,blow*(swing?1:.55),swing?atk<.45?a0:c.n-1:hit); if(swing) for(const[i,j]of[[5,7],[13,14]]){ const k=lerp(1,blow,A.loose); fade(k,i,j); play(c,f,k,i,j); } settle(); } // the striking arm is eased in by where the hand is, further down
    if(duck>.02&&!ride){
      const clip=DUCK[(s*3.999)|0],peek=A.peek*sm(.5,.85,duck);
      const frame=clip.n===30
        ? Math.pow(Math.min(1,duck/.8),1.5)*6+peek*(11+10*Math.sin(t*.45)+.4*Math.sin(t*9))
        : 4+Math.pow(Math.min(1,duck/.9),1.3)*12+peek*(1.4*Math.sin(t*.6)+.25*Math.sin(t*11));
      const weight=sm(0,.45,duck)*(1-blow*.7)*(1-mv*.5);
      fade(weight); play(clip,frame,weight); settle();
      // Share the bend with the hips, keeping both quaternions on the same hemisphere.
      const bend=Q[0]*Q[4]+Q[1]*Q[5]+Q[2]*Q[6]+Q[3]*Q[7]<0?-.3*weight:.3*weight;
      for(let i=0;i<4;i++) Q[4+i]+=Q[i]*bend;
      settle(1,2);
    }
    /* spine */
    if(ride){ const H=A.H; for(let i=0;i<3;i++) root[i]=H.seat[i]; mP.set(H.M); const e=H.lean+blow*.18-duck*-.35,y=-blow*.35*Math.cos(atk*6),c=Math.cos(e),q=Math.sin(e); axes(mC,0,c,q,Math.cos(y),0,-Math.sin(y)); if(blow>0&&swing){ boneM(mA,1); for(let i=0;i<9;i++) mC[i]+=(mA[i]-mC[i])*blow*.6; axes(mC,mC[1],mC[4],mC[7],mC[0],mC[3],mC[6]); } axes(mH,0,Math.cos(e*.35),Math.sin(e*.35),Math.cos(A.look*.7),0,-Math.sin(A.look*.7)); }
    else { boneM(mP,0); boneM(mC,1); boneM(mH,2); root[0]=R[0]; root[1]=R[1]+ROOT; root[2]=R[2]; }
    // A glance fades back to the captured head angle. A marksman keeps
    // looking down the sights even if the player runs past him.
    if(A.look&&!ride){
      const y=A.look,k=.75*sm(0,.32,Math.abs(y))*(1-aim)*(1-duck*.6)*(1-blow);
      axes(mH,mH[1]*(1-k),lerp(mH[4],1,k),mH[7]*(1-k),
              lerp(mH[0],Math.cos(y),k),mH[3]*(1-k),lerp(mH[6],-Math.sin(y),k));
    }
    // The stock pushes the shoulder back just after the muzzle starts up.
    // Rotate the chest about the waist so the elbows follow both hands.
    if(!ride&&w==='musket'&&aim>0&&A.shot<.65){
      const kick=-.08*aim*sm(0,.065,A.shot)*Math.exp(-A.shot*6);
      ofQ(mT,Math.sin(kick*.5),0,0,Math.cos(kick*.5));
      mul(mD,mT,mC); mC.set(mD);
    }
    const grounded=!ride&&A.ground?.weight>0&&!A.sit;
    if(grounded) groundLegs(K,A,mv,out,o);
    put(waist,root,mP,0,SHO-ROOT,0); put(neck,waist,mC,0,.45,.01);
    lay(out,o,0,mP,root,[0,ROOT+oy,0]); lay(out,o,1,mC,waist,[0,SHO+oy,0]); lay(out,o,2,mH,neck,[0,1.5+oy,.01]); copy(out,o,2,13); copy(out,o,1,14);
    /* a wounded man sits where he stopped, one leg drawn up, folded over his hurt */
    const sit=A.sit,bx=e=>axes(mT,0,Math.cos(e),Math.sin(e),1,0,0),mix3=(m,e)=>{ bx(e); for(let i=0;i<9;i++) m[i]+=(mT[i]-m[i])*sit; axes(m,m[1],m[4],m[7],m[0],m[3],m[6]); };
    if(sit>0){ const b=.02*Math.sin(t*2.1); root[0]*=1-sit; root[1]+=(.15-root[1])*sit; root[2]+=(-.12-root[2])*sit; mix3(mP,-.3); mix3(mC,.42+b+.2*s); mix3(mH,.75+.3*s+b+.25*Math.sin(t*.35)); put(waist,root,mP,0,SHO-ROOT,0); put(neck,waist,mC,0,.45,.01); lay(out,o,0,mP,root,[0,ROOT+oy,0]); lay(out,o,1,mC,waist,[0,SHO+oy,0]); lay(out,o,2,mH,neck,[0,1.5+oy,.01]); copy(out,o,2,13); copy(out,o,1,14); }
    /* legs */
    if(ride){ for(let b=7;b<11;b++) copy(out,o,0,b); copy(out,o,0,26); copy(out,o,0,27); }
    else if(!grounded) for(let i=0;i<2;i++){ const G=i?K.lR:K.lL,b=i?9:7;
      captureLeg(i,G,hp,kn,an,mA,mB,mF);
      if(sit>0){ const q=i?-1:1,up1=(s>.5)===!!i,T=[q*(up1?.17:.2),.08,up1?.3:.6],e=Math.min(1,sit*1.05); for(let j=0;j<3;j++) tg[j]=an[j]+(T[j]-an[j])*e; reach(hp,tg,G.l1,G.l2,lerp(kn[0]-(hp[0]+an[0])/2-mA[2]*.03,q*.15,e),lerp(kn[1]-(hp[1]+an[1])/2-mA[5]*.03,1,e),lerp(kn[2]-(hp[2]+an[2])/2-mA[8]*.03,.1,e),kn,an,mW,mS); aimAt(mA,hp,kn,G.l1); aimAt(mB,kn,an,G.l2); for(let j=0;j<9;j++){ mA[j]+=(mW[j]-mA[j])*e; mB[j]+=(mS[j]-mB[j])*e; } axes(mA,mA[1],mA[4],mA[7],mA[0],mA[3],mA[6]); axes(mB,mB[1],mB[4],mB[7],mB[0],mB[3],mB[6]); axes(mT,q*.3,up1?.12:.75,up1?.95:.5,1,0,-.3*q); for(let j=0;j<9;j++) mF[j]+=(mT[j]-mF[j])*e; axes(mF,mF[1],mF[4],mF[7],mF[0],mF[3],mF[6]); }
      lay(out,o,b,mulT(mD,mA,G.B0),hp,G.h); lay(out,o,b+1,mulT(mD,mB,G.B1),kn,G.k); lay(out,o,i?27:26,mulT(mD,mF,G.F),an,G.a); }
    /* where the weapon goes */
    const bob=Math.sin(A.ph*2+s*9)*.02*mv,sway=Math.sin(A.ph+(s>.5?.4:0))*.05*mv*(1+av*.12),br=Math.sin(t*1.6)*.006,run=sm(1.5,3,v),n1=Math.sin(t*.7+s*30)*.03,n2=Math.cos(t*.53+s*17)*.03,loose=A.loose;
    let follow=.65,slL=0,slR=0,mocap=0,one=!K.two&&!K.axe2; dW[0]=K.d0[0]; dW[1]=K.d0[1]; dW[2]=K.d0[2]; pW[0]=K.R.h[0]; pW[1]=K.R.h[1]-oy; pW[2]=K.R.h[2]; const up2=s*17%1;
    if(w==='spear'){ to(1,-.31-.02*s,1.1+br,.17,.02+n1,1,.02+n2); to(mv,-.29,1.06+bob,.16+sway,.04+n1,lerp(.95,.55,run*.7+.3*up2),.55); if((up2>.6||K.throws)&&K.shield) to(ready*(1-run*.4),-.27,1.56+bob+br,.02+sway,.03+n1,-.06+n2*2,1); else to(ready*(1-run*.3),-.29,1.1+bob+br,.1+sway,.05+n1,.24+n2*2,1);
      if(blow>0){ const hi=(up2>.6||K.throws)&&K.shield,k=atk<.22?-sm(0,.22,atk):atk<.55?-1+2*sm(.22,.46,atk):1-sm(.55,.95,atk); to(blow,lerp(-.24,-.1,k*.5+.5),(hi?1.55:1.22)+(hi?-.03:.06)*k,.22+.36*k,.06,hi?-.16:.05,1); follow=lerp(.65,.35,blow); } }
    else if(w==='pike'&&A.hl>0&&A.rk<5){ const r=A.rk,h=PIKES[r]; /* lowered: each rank's points over the shoulders of the men ahead, in the lane between two files */ to(1,-.12,1.1+bob,.2,.03,1,.15); to(A.hl,-.3-.01*r,h+bob*.5+br+n1*.3,.06+sway*.3,.004+n2*.12,(r?.012*(1-r):.035)+n1*.25,1); slL=.42; if(blow>0){ const k=atk<.22?-sm(0,.22,atk):atk<.55?-1+2*sm(.22,.46,atk):1-sm(.55,.95,atk); to(blow,-.3-.01*r,h+.03,.1+.24*k,.01+n2*.5,-.02-.008*r,1); } follow=.25; }
    else if(w==='pike'&&A.hl>0){ to(1,-.12,1.1+bob,.2,.03,1,.15); to(A.hl,-.2,1.14+bob+br,.16+sway*.3,.01+n1*.25,.74+.05*s+n2*.5,.66); slL=.36; follow=.3; } // the ranks behind slant theirs over the heads in front
    else if(w==='pike'){ const lv=K.flag?0:Math.max(ready,A.level||0)*(1-A.up2); to(1,-.12,1.12+br,.2,.03+n1*.3,1,.1+n2*.3); to(mv*(1-lv),-.12,1.1+bob,.2,.03,1,.22+.1*Math.sin(A.ph)*mv); to(lv,-.13,1.12+bob+br,.06+sway*.5,.02+n1*.3,.16+.1*s+n2*.5,1); slL=.36; if(blow>0){ const k=atk<.22?-sm(0,.22,atk):atk<.55?-1+2*sm(.22,.46,atk):1-sm(.55,.95,atk); to(blow,-.1,1.2,.1+.2*k,.02,.05,1); } follow=.4; }
    else if(w==='lance'){ to(1,-.3,1.12+A.bob*.5,.14,.04,lerp(1,.1,A.level||0),lerp(.25,1,A.level||0)); if(blow>0) to(blow,-.24,1.2,.3+.15*Math.sin(atk*9),.02,-.12,1); }
    else if(w==='sword'){ to(1,-.3,1.0+br,.2,-.06+n1,lerp(-.75,.8,up2),.8); to(mv,-.31,1.05+bob,.16+sway*1.6,-.05,.9,.45); to(ready,-.3,1.16+bob+br,.2+sway,.16+n1*2,.9,.42+n2*2); if(ride) to(1,-.3,1.2+A.bob,.2,-.05,.95,.35); mocap=blow; follow=lerp(.65,0,blow); }
    else if(w==='axe'&&one){ const sh2=up2<.55?1:0; if(sh2) to(1,-.25,1.2+br,.2,-.02,.62,-.78); else to(1,-.3,1.02,.2,0,.6,.8); to(mv,-.27,1.18+bob,.2+sway,-.02,.85,sh2?-.5:.4); to(ready,-.28,1.28+bob+br,.18+sway,.08+n1,.97,.1+n2); mocap=blow; follow=lerp(.7,0,blow); }
    else if(K.axe2){ to(1,-.14,1.12+br,.24,.35+n1,.85,.3); to(mv,-.14,1.14+bob,.24+sway*.5,.4,.85,.2); to(ready,-.17,1.22+bob+br,.24+sway*.5,.05+n1*2,.92,.38+n2*2); mocap=blow; follow=lerp(.75,0,blow); slL=K.grip; }
    else if(w==='musket'){ to(1,-.13,1.0+br,.2,.4+n1,.86,.3); to(mv,-.12,1.02+bob,.2+sway*.5,lerp(.34,.42,s),.8,.45); to(ready*(1-run*.5),-.12,1.09+bob+br,.12+sway*.6,.06+n1,.14+n2,1); follow=.7; slL=-.07*(1-ready*.4);
      const ld=A.load*(1-mv);
      if(ld>0&&K.lock==='breech'){
        const u=(t*.55)%1;
        to(ld,-.11,1.14,.17,.16,.16,1);
        follow=lerp(follow,.3,ld);
        slR=ld*(.05+.12*Math.max(0,Math.sin(u*PI2)));
        slL=lerp(slL,-.06,ld);
      } else if(ld>0&&K.lock){
        const u=(t*.4)%1;
        to(ld,-.02,.86,.3,-.02,-1,.16);
        slR=ld*(.1+.22*Math.sin(u*Math.PI));
        slL=lerp(slL,-.14,ld);
        follow=lerp(follow,.8,ld);
      } else if(ld>0){
        // Ease each ramrod stroke to a stop before moving the hand away.
        const u=(t*.55)%1,stroke=sm(-.65,-.35,Math.sin(t*.31));
        to(ld,.06,.52,.33,-.06,1,.05);
        slL=lerp(slL,.36,ld);
        slR=ld*(.98+.2*Math.sin(u*PI2)*stroke);
        follow=lerp(follow,0,ld);
      }
      if(aim>0){
        const k=aim*sm(0,.9,aim);
        const recoil=A.shot<1?sm(0,.035,A.shot)*Math.exp(-A.shot*9)*1.25:0;
        to(k,-.085,1.425+recoil*.02,.2-recoil*.07,.03,.015+recoil*.16+(A.up||0),1);
        follow*=1-k;
        slL=lerp(slL,-.12,k);
      }
      if(blow>0){ const k=atk<.22?-sm(0,.22,atk):atk<.55?-1+2*sm(.22,.46,atk):1-sm(.55,.95,atk); to(blow,-.1,1.2+.06*k,.1+.16*k,.03,.05,1); follow=lerp(follow,.3,blow); slL=-.06; } }
    else if(w==='bow'){ follow=.5; }
    else { to(1,-.1+n1*.2,1.1+br*1.4,.17,.03+n1,-.1+n2,1); follow=.85; slL=-.02; }
    const ch=A.cheer; if(ch>0&&w!=='bow'){ const k=Math.sin(t*(5+s*2)); if(one) to(ch,-.28,1.72+.13*k,.1,.05+.1*k,1,.15); else to(ch,-.1,1.55+.14*k,.24,K.w==='pike'?.05:-.75,K.w==='pike'?1:.5,K.flag?.3*k:.1); follow=lerp(follow,.2,ch); slL=lerp(slL,K.axe2?K.grip:0,ch); }
    if(duck>.05&&w!=='bow'){ const k=sm(.15,.75,duck)*(1-blow); if(one) to(k,-.24,1.16,.26,-.05,.75,.5); else if(w==='pike') to(k,-.1,K.flag?1.0:1.2,.3,.05,1,.15); else to(k,-.05,K.axe2?1.25:1.0,.32,.06,1,.12); follow*=1-k*.8; slL=lerp(slL,K.axe2?K.grip:w==='musket'?.16:slL,k); }
    if(sit>0&&w!=='bow'){ to(sit,-.4,.93,.12,-.35,w==='sword'||w==='axe'?-.06:.02,1); follow*=1-sit; } // his weapon lies beside him
    follow*=1-.5*ready; if(one&&!blow) dW[2]+=(s*29%1-.5)*.35*ready; // no two hold it alike
    /* right arm */
    const Rr=K.R,Lr=K.L; partM(mF,1,ride?0:follow); if(ride) for(let i=0;i<9;i++) mF[i]=mC[i];
    put(sh,waist,mC,Rr.s[0],Rr.s[1]-oy-SHO,Rr.s[2]); // where motion capture puts the hand
    { const a=20,b=24; boneM(mA,5); boneM(mB,6); el[0]=sh[0]+mA[1]*Rr.l1; el[1]=sh[1]+mA[4]*Rr.l1; el[2]=sh[2]+mA[7]*Rr.l1; ha[0]=el[0]+mB[1]*Rr.l2; ha[1]=el[1]+mB[4]*Rr.l2; ha[2]=el[2]+mB[7]*Rr.l2; }
    const free=w==='bow'?1:one?Math.max(mocap,loose*.85):K.axe2?mocap:0; put(tg,waist,mF,pW[0],pW[1]-SHO,pW[2]); const ex=el[0]-sh[0],ey=el[1]-sh[1],ez=el[2]-sh[2];
    put(t0,ZERO,mF,dW[0],dW[1],dW[2]); axes(mW,t0[0],t0[1],t0[2],1,0,0);
    const mq=Math.max(mocap,one||K.axe2?loose*.55:0); if(mq>0){ boneM(mA,13); for(let i=0;i<9;i++) mW[i]+=(mA[i]-mW[i])*mq; const u=mq*(1-mq)*2; mW[1]-=u; mW[4]+=u*.7; axes(mW,mW[1],mW[4],mW[7],mW[0],mW[3],mW[6]); }
    if(w==='bow'){ // the left hand holds it, the right pulls the string
      const Ls=Lr; put(anc,waist,mC,Ls.s[0],Ls.s[1]-oy-SHO,Ls.s[2]); boneM(mA,3); boneM(mB,4); el[0]=anc[0]+mA[1]*Ls.l1; el[1]=anc[1]+mA[4]*Ls.l1; el[2]=anc[2]+mA[7]*Ls.l1; tg[0]=el[0]+mB[1]*Ls.l2; tg[1]=el[1]+mB[4]*Ls.l2; tg[2]=el[2]+mB[7]*Ls.l2;
      const cw=(1-aim)*(1-loose*.6); put(t0,waist,mF,.27,.98-SHO+bob,.2+sway*-.6); for(let i=0;i<3;i++) tg[i]+=(t0[i]-tg[i])*cw; const ax=anc[0]-.02,ay=anc[1]+.04+A.up*.45,az=anc[2]+.56; tg[0]+=(ax-tg[0])*aim*.8; tg[1]+=(ay-tg[1])*aim; tg[2]+=(az-tg[2])*aim*.6;
      const c2=ch*(1-aim); tg[1]+=(1.85+.1*Math.sin(t*6)-tg[1])*c2; reach(anc,tg,Ls.l1,Ls.l2,lerp(.5,.3,aim),-.8,lerp(-.5,-.1,aim),el,t0,mA,mB); mulT(mD,mA,Ls.B0); lay(out,o,3,mD,anc,Ls.s);
      const e=lerp(.8,1,aim)*(1-sit*.93),fz=lerp(.6+.1*Math.sin(A.ph)*mv,-A.up,aim); axes(mW,lerp(.12,.12,aim),e,fz,1,0,0); mulT(mS,mW,K.B); mulT(mD,mB,Ls.B1); { const f=[mB[1],mB[4],mB[7]]; twist(mD,f,GR,[mW[1],mW[4],mW[7]],mF); } lay(out,o,4,mF,el,Ls.e); lay(out,o,11,mS,t0,K.g);
      // string and arrow
      put(anc,t0,mS,0,0,K.nock[2]-K.g[2]);
      const pull=A.pull;
      if(aim>0){
        const x=neck[0]-.07+mH[2]*.06,y=neck[1]+.07,z=neck[2]+.02;
        tg[0]=lerp(anc[0],x,pull);
        tg[1]=lerp(anc[1],y,pull);
        tg[2]=lerp(anc[2],z,pull);
        const drawWeight=Math.min(1,aim*1.2);
        for(let i=0;i<3;i++) ha[i]=lerp(ha[i],tg[i],drawWeight);
        if(A.shot<.72){
          // The string springs free immediately. The fingers follow through
          // past the cheek and return with the lowering bow.
          const release=sm(0,.085,A.shot),hold=1-sm(.18,.72,A.shot);
          ha[0]=lerp(ha[0],x-.03*release,hold);
          ha[1]=lerp(ha[1],y,hold);
          ha[2]=lerp(ha[2],z-.1*release,hold);
        }
      }
      reach(sh,ha,Rr.l1,Rr.l2,lerp(ex,-.9,aim),lerp(ey,.12,aim),lerp(ez,-.35,aim),el,t0,mA,mB); lay(out,o,5,mulT(mD,mA,Rr.B0),sh,Rr.s); lay(out,o,6,mulT(mD,mB,Rr.B1),el,Rr.e);
      for(let i=0;i<3;i++) anc[i]+=(t0[i]-anc[i])*(pull>0?1:0); lay(out,o,12,mS,anc,K.nock);
      if(A.nocked){ const gx=out[o+11*12+3]+mS[0]*K.g[0]+mS[1]*(K.g[1]+.03)+mS[2]*K.g[2],gy=out[o+11*12+7]+mS[3]*K.g[0]+mS[4]*(K.g[1]+.03)+mS[5]*K.g[2],gz=out[o+11*12+11]+mS[6]*K.g[0]+mS[7]*(K.g[1]+.03)+mS[8]*K.g[2]; axes(mA,gx-anc[0],gy-anc[1],gz-anc[2],1,0,0); axes(mB,0,0,1,1,0,0); lay(out,o,15,mulT(mD,mA,mB),anc,K.nock); } else out.fill(0,o+180,o+192);
    } else {
      for(let i=0;i<3;i++) tg[i]+=(ha[i]-tg[i])*free; mulT(mS,mW,K.B); // mS: how the weapon has turned from the way it was modelled
      anc.set(tg); const k0=K.g===Rr.h?0:0; if(slR) put(tg,anc,mS,K.d0[0]*slR,K.d0[1]*slR,K.d0[2]*slR);
      reach(sh,tg,Rr.l1,Rr.l2,lerp(lerp(-.55,-.9,aim),ex,free),lerp(lerp(-.7,-.35,aim),ey,free),lerp(-.45,ez,free),el,t0,mA,mB); if(!slR&&(one||K.axe2)) anc.set(t0);
      lay(out,o,5,mulT(mD,mA,Rr.B0),sh,Rr.s); mulT(mD,mB,Rr.B1); { const f=[mB[1],mB[4],mB[7]],g=K.two?[mS[1],mS[4],mS[7]]:[mW[1],mW[4],mW[7]]; twist(mD,f,K.two||K.fist2?[0,1,0]:GR,g,mF); } lay(out,o,6,mF,el,Rr.e); lay(out,o,11,mS,anc,K.g);
      /* left arm */
      put(sh,waist,mC,Lr.s[0],Lr.s[1]-oy-SHO,Lr.s[2]); boneM(mA,3); boneM(mB,4); el[0]=sh[0]+mA[1]*Lr.l1; el[1]=sh[1]+mA[4]*Lr.l1; el[2]=sh[2]+mA[7]*Lr.l1; ha[0]=el[0]+mB[1]*Lr.l2; ha[1]=el[1]+mB[4]*Lr.l2; ha[2]=el[2]+mB[7]*Lr.l2; let px=el[0]-sh[0],py=el[1]-sh[1],pz=el[2]-sh[2],gw=null,g0=null;
      if(K.two||K.axe2){ const x=K.axe2?K.g[0]+K.d0[0]*slL:w==='pike'?K.g[0]+K.d0[0]*slL:Lr.h[0]+K.d0[0]*slL,y=(K.axe2||w==='pike'?K.g[1]:Lr.h[1])+K.d0[1]*slL,z=(K.axe2||w==='pike'?K.g[2]:Lr.h[2])+K.d0[2]*slL; put(tg,anc,mS,x-K.g[0],y-K.g[1],z-K.g[2]); px=.5; py=-.85; pz=-.1; if(K.axe2){ gw=[-mW[1],-mW[4],-mW[7]]; g0=GR; } else { gw=[mS[1],mS[4],mS[7]]; g0=[0,1,0]; } }
      else if(K.shield){ partM(mF,1,ride?.5:.55*(1-duck)); if(ride) mF.set(mC); const sx=.19,sy=1.07+.09*ready+bob+br,sz=.29+.03*ready-sway*.5; put(tg,waist,mF,sx,sy-SHO,sz); if(duck>.1){ const k=sm(.2,.8,duck); tg[0]+=(neck[0]+.1-tg[0])*k; tg[1]+=(neck[1]-.0-tg[1])*k; tg[2]+=(neck[2]+.34-tg[2])*k; } if(loose>0) for(let i=0;i<3;i++) tg[i]+=(ha[i]-tg[i])*loose*.8; if(ch>0){ tg[1]+=ch*.12*Math.sin(t*5); } px=lerp(.7,px,loose); py=lerp(-.7,py,loose); pz=lerp(-.2,pz,loose); }
      else if(ride){ put(tg,waist,I3,.07,1.13-SHO+A.bob*.5,.3); px=.6; py=-.7; pz=-.3; }
      else { tg.set(ha); }
      if(sit>0){ if(K.shield) put(t0,waist,mP,.34,.2,.12); else { put(t0,waist,mC,.02,.06,.19); } for(let i=0;i<3;i++) tg[i]+=(t0[i]-tg[i])*sit; px=lerp(px,.9,sit); py=lerp(py,-.3,sit); pz=lerp(pz,-.2,sit); }
      reach(sh,tg,Lr.l1,Lr.l2,px,py,pz,el,t0,mA,mB); lay(out,o,3,mulT(mD,mA,Lr.B0),sh,Lr.s); mulT(mD,mB,Lr.B1); if(gw){ twist(mD,[mB[1],mB[4],mB[7]],g0,gw,mF); if(sit>0){ for(let i=0;i<9;i++) mF[i]+=(mD[i]-mF[i])*sit; axes(mF,mF[1],mF[4],mF[7],mF[0],mF[3],mF[6]); } lay(out,o,4,mF,el,Lr.e); } else if(!K.shield) lay(out,o,4,mD,el,Lr.e);
      if(K.shield){ const a=-.22*ready+duck*-.5*sm(.2,.8,duck)+.04*Math.sin(t*.9)+loose*.3,y=ride?0:loose*.5; ofQ(mT,Math.sin(a/2),0,0,Math.cos(a/2)); partM(mF,1,ride?0:.5*(1-duck)); mul(mA,mF,mT); if(loose>0){ for(let i=0;i<9;i++) mA[i]+=(mD[i]-mA[i])*loose*.7; axes(mA,mA[1],mA[4],mA[7],mA[0],mA[3],mA[6]); } lay(out,o,12,mA,t0,Lr.h); twist(mD,[mB[1],mB[4],mB[7]],[0,1,0],[mA[1],mA[4],mA[7]],mF); lay(out,o,4,mF,el,Lr.e); } else if(w!=='bow') copy(out,o,4,12);
      out.fill(0,o+180,o+192);
    }
  }

  /* ---- horses ---- */
  // Each foot: when it lands and how much of the stride it stays down, for walk, trot and gallop. Order: left fore, right fore, left hind, right hind.
  const GAIT=[[[.25,.75,0,.5],.62],[[.5,0,0,.5],.4],[[.5,.36,.12,0],.25]],LEG=[[.17,1,0],[-.17,1,1],[.17,0,2],[-.17,0,3]],hq={seat:P3(),M:M(),lean:0,bob:0},hb=P3();
  function horsePose(A,out,o){
    const v=Math.abs(A.v),ph=A.ph/PI2,s=A.s,t=A.t+s*30,go=sm(.15,.9,v),tr=sm(1.9,2.8,v),ga=sm(4,5.6,v),wk=1-tr,tt=tr*(1-ga),L=TAB(v,HSTEP),k=ph*PI2; let w=[wk,tt,ga];
    const y=go*(-.012*wk*Math.cos(2*k)+.028*tt*Math.cos(2*k+.6)+ga*(.055*Math.cos(k+1.3)-.045))-.01*(1-go)+.004*Math.sin(t*1.3),pit=go*(.012*wk*Math.sin(2*k)+ga*.075*Math.sin(k+2.6))-.72*A.rear,roll=.018*go*(1-ga)*Math.sin(k)+(1-go)*.02*Math.sin(t*.35);
    const c=Math.cos(pit/2),q=Math.sin(pit/2),rz=Math.sin(roll/2),cz=Math.cos(roll/2); ofQ(mP,q*cz,q*rz,c*rz,c*cz); const piv=[0,1.25,-.45]; hb[0]=.012*Math.sin(k)*go; hb[1]=1.25+y-.07*A.rear; hb[2]=-.45; lay(out,o,16,mP,hb,piv);
    // the head swings against the body
    const nod=go*(.05*wk*Math.sin(2*k+1)+.03*tt*Math.sin(2*k)+ga*(.11*Math.sin(k+5.2)+.16))+(1-go)*(.08+.1*Math.sin(t*.4+s*7)+.05*Math.sin(t*1.1)+.35*sm(.72,.95,Math.sin(t*.13+s*6)))-pit*.5,yaw=(1-go)*.16*Math.sin(t*.27+s*5)+(A.look||0)*.25; ofQ(mT,Math.sin(nod/2),Math.sin(yaw/2),0,Math.cos(nod/2)*Math.cos(yaw/2)); axes(mA,mT[1],mT[4],mT[7],mT[0],mT[3],mT[6]); mul(mC,mP,mA); put(t0,hb,mP,0,1.42-1.25,.2+.45); lay(out,o,17,mC,t0,[0,1.42,.2]);
    for(let i=0;i<4;i++){ const[x,fr]=LEG[i],hx=x,hy=1.1,hz=fr?.14:-.95,kx=x/.17*.245,ky=.52,kz=fr?.08:-1.32,ax=x/.17*.244,ay=.07,az=fr?.07:-1.26; let z=0,up=0,cu=0;
      for(let g=0;g<3;g++){ if(w[g]<=.001) continue; const[on,du]=GAIT[g],u=((ph-on[i])%1+1)%1,S=Math.min(du*L,g===2?1.15:1.0); let a,b,h=0; if(u<du){ a=.5-u/du; b=0; h=g===2?.3*sm(.7,1,u/du):.16*sm(.72,1,u/du); } else { const e=(u-du)/(1-du),m=e*e*(3-2*e); a=-.5+m; a+=-.1*Math.sin(e*Math.PI)*(1-e); b=Math.sin(Math.PI*Math.pow(e,.8)); h=1-e; } z+=a*S*w[g]; up+=(b*(g===2?fr?.34:.3:g===1?fr?.24:.17:fr?.15:.1)+.11*(u<du?h:h*.6*(1-sm(0,.7,(u-du)/(1-du)))))*w[g]; cu+=b*w[g]; }
      z=z*go+(fr?0:.0)*go; up*=go; const rest=(1-go)*(i===(s*4|0)?sm(.2,.6,Math.sin(t*.11+s*20)):0); up+=rest*(fr?0:.05); z+=rest*(fr?0:.12);
      const rk=A.rear; if(rk>0&&!fr) z+=.3*rk; const lead=Math.max(-.12,Math.min(.12,z*.3)); put(hp,hb,mP,hx,hy-1.25,hz+.45+lead); tg[0]=ax*(1-.25*go); tg[1]=ay+up+(A.g?A.g[fr?0:1]:0); tg[2]=az+z; if(rk>0&&fr){ put(t0,hb,mP,ax*.9,.66-1.25+.1*Math.sin(t*8+i*2.4)*rk,.5+.45); for(let j=0;j<3;j++) tg[j]+=(t0[j]-tg[j])*sm(0,.5,rk); } const l1=Math.hypot(kx-hx,ky-hy,kz-hz),l2=Math.hypot(ax-kx,ay-ky,az-kz); reach(hp,tg,l1,l2,x*.3,fr?mP[5]*rk:0,fr?1:-1,kn,an,mA,mB);
      const f=(A.kit.hl??=[])[i]??=(()=>{ const n=fr?[0,1]:[0,-1],u=[kx-hx,ky-hy,kz-hz],f=[ax-kx,ay-ky,az-kz],d=V(ax-hx,ay-hy,az-hz).normalize(),p=V(x*.3,0,n[1]),h=p.addScaledVector(d,-p.dot(d)).cross(d); return[axes(M(),...u,h.x,h.y,h.z),axes(M(),...f,h.x,h.y,h.z)]; })();
      lay(out,o,18+i*2,mulT(mD,mA,f[0]),hp,[hx,hy,hz]); lay(out,o,19+i*2,mulT(mD,mB,f[1]),kn,[kx,ky,kz]); }
    // the seat, and a rider who gives with it
    put(hq.seat,hb,mP,0,ROOT+A.kit.oy-1.25,.45); hq.M.set(mP); const late=go*(.02*tt*Math.cos(2*k)+.03*ga*Math.cos(k+.6)); hq.seat[1]+=late*.6; hq.lean=.05+go*(.06*tt+.3*ga+.05*ga*Math.sin(k+2))-pit*.6; A.bob=late*1.4; A.H=hq;
  }
  function pose(K,A,out,o){ A.kit=K; if(K.ride) horsePose(A,out,o); else out.fill(0,o+16*12,o+26*12); const k=A.sw&&K.short; solve(k||K,A,out,o); if(k){ copy(out,o,11,15); out.fill(0,o+132,o+144); } }

  /* ---- from behaviour to pose ---- */
  const base=()=>({v:0,ph:0,t:0,s:0,ready:0,duck:0,peek:0,loose:0,atk:0,aim:0,draw:0,pull:0,shot:9,load:0,cheer:0,look:0,level:0,up:0,nocked:false,ground:null,bob:0,g:null,sit:0,rear:0,rk:0,hl:0,sw:0,up2:0});
  const canShoot=s=>s.d.rng&&(s.st==='adv'||s.st==='stand'||s.st==='hold')&&s.tg&&s.td<s.d.rng.d&&s.td>5;
  const blowT=s=>s.hitAt===undefined?0:(time-s.hitAt)/1.05; // share of a blow that is done; the steel lands at .45
  function mood(s,A,dt){ // a negative dt jumps straight there
    const e=r=>dt<0?1:1-Math.exp(-dt*r),st=s.st,dead=st==='dead',near=s.td<12&&st!=='flee'&&st!=='hurt',ws=dead?A.v:s.gv??s.sp,hurt=st==='hurt'; A.s=s.seed; A.t=time; A.ph=s.ph; const turn=(s.turn||0)*.3; { const w=Math.abs(ws)<turn&&!K0(s)?turn:ws,m=dt<0?99:dt*(3+2.5*Math.abs(A.v)); A.v+=clamp((w-A.v)*e(12),-m,m); } // nobody is at full pace in one step
   
    A.ready+=((near&&(st==='adv'||st==='hold'||st==='stand')||st==='balk'?1:0)-A.ready)*e(4); A.level+=((s.td<(s.d.h>2?24:20)&&st!=='flee'&&st!=='cower'&&!hurt?1:0)-A.level)*e(2); A.loose+=((st==='flee'||dead?1:0)-A.loose)*e(5); { const c=dead?.32:hurt?.3:s.cr; A.sit+=((hurt&&!(s.lw>0)?1:dead?A.sit:0)-A.sit)*e(1.7); A.rear=s.rk||0; A.duck+=(c-A.duck)*e(c>A.duck?20:7); } A.peek+=((st==='cower'&&s.cr>.8?1:0)-A.peek)*e(3);
    if(s.d.front&&HEDGE.pike(s)){ A.sw=s.sw||0; A.rk=HEDGE.cls(s); A.up2=HEDGE.keeps(s)?1:0; A.hl+=(HEDGE.down(s)-A.hl)*e(2.2); if(A.hl<.01) A.hl=0; }
    const b=blowT(s); A.atk=b>0&&b<1&&!dead?dt<0?b:Math.min(b,(A.atk<=b?A.atk:0)+Math.max(0,dt)*5):0; // a blow that was sprung on him still starts at the beginning
    A.cheer+=((!hurt&&(s.rally>0||army[1]?.broke&&!s.side&&st!=='flee'&&!dead&&s.td>6)?1:0)-A.cheer)*e(4);
    const d=s.d;
    if(d.rng&&!dead){
      const since=s.shotAt===undefined?99:time-s.shotAt;
      const inRange=canShoot(s),go=inRange&&Math.abs(s.sp)<.6;
      A.shot=since;
      if(d.throws){
        A.aim=A.load=0;
        if(!(b>0&&b<1)) A.atk=since<.6?.42+since*.95:go&&s.rcd<.8?.4*(1-s.rcd/.8):0;
        if(A.atk>=1) A.atk=0;
      } else if(d.s.weapon==='bow'){
        const up=go&&s.rcd<1.9||since<.26;
        A.aim+=((up?1:0)-A.aim)*e(5);
        // Unwind the draw clip during recovery. Switching directly from
        // the last frame to the first used to move the arm in one frame.
        A.draw=since<.95?1-sm(.21,.95,since):clamp(1-(s.rcd-.35)/1.55,0,1);
        A.pull=since<.95||!go?0:sm(.15,.95,A.draw)*A.aim;
        A.nocked=go&&s.rcd<2.3&&since>.95;
        A.up=.06+.0045*Math.min(70,s.td);
      } else {
        A.aim+=((go&&s.rcd<1.15||since<.55?1:0)-A.aim)*e(5);
        // Readiness decays exponentially and does not reach exactly zero.
        const loading=inRange&&A.ready<.1&&since>.9&&s.rcd>1.7&&since<20;
        A.load+=((loading?1:0)-A.load)*e(4);
        A.up=.004*Math.min(8,s.td*.1);
      }
    } else A.aim=A.load=0;
    if(dead) A.aim=A.load=A.cheer=0; }
  const K0=s=>s.d.h>2;
  const tmpF=new Float32Array(W*4);
  let used=0,free=0,wide=1,short=0,cost=0,turnN=0; const holder=new Array(MAXN).fill(null),seenAt=new Int32Array(MAXN); // who has each row, and when he was last drawn
  const nearR=()=>(gfx==='high'?46:gfx==='medium'?28:15);
  // Called for every man drawn. Returns the row that holds his pose, or -1 for the few kinds that have none.
  function row(s,d){ if(s.d.beast) return BEAST.row(s); if(!s.late||s.st!=='dead') return row0(s,d); const st=s.st; s.st=s.was||'adv'; const r=row0(s,d); s.st=st; return r; } // about to fall: he keeps his pose until physics takes him
  function row0(s,d){
    const k=kit(s.u); if(!k) return -1; let r=s.prow; const mine=r!==undefined&&holder[r]===s&&seenAt[r]>=turnN-2; if(d>nearR()*wide*(k.ride?1.3:1)*(mine?1.06:1)) return far(s,k); // a little slack, so that nobody flickers between the two
    if(!mine){ r=-1; for(let i=free;i<MAXN;i++) if(!holder[i]||seenAt[i]<turnN-1){ r=i; break; } if(r<0){ free=MAXN; short=1; return far(s,k); } free=r+1; holder[r]=s; s.prow=r; } else if(d>step2&&(turnN+r)%(d>step4?4:d>step3?3:2)&&seenAt[r]===turnN-1){ seenAt[r]=turnN; used=Math.max(used,r+1); return NEAR+r; } // every second to fourth frame is enough further off
    seenAt[r]=turnN; used=Math.max(used,r+1); live(s,k,d,data,(NEAR+r)*W*4); return NEAR+r; }
  function live(s,k,d,out,o){
    let A=s.an,dt; if(!A){ A=s.an=base(); dt=-1; } else { dt=time-A.t; if(dt<0||dt>.4) dt=-1; } mood(s,A,dt);
    const radius=gfx==='high'?22:gfx==='medium'?12:0;
    if(d<radius&&s.st!=='dead'&&!A.sit){
      const cy=Math.cos(s.yaw),sy=Math.sin(s.yaw);
      if(k.ride){
        const y=H(s.x,s.z),a=H(s.x+sy*.1,s.z+cy*.1)-y,b=H(s.x-sy*1.2,s.z-cy*1.2)-y;
        (A.g??=[0,0])[0]=clamp(a,-.3,.3)/s.sc; A.g[1]=clamp(b,-.3,.3)/s.sc;
      } else followGround(A,s,dt,cy,sy,1-sm(radius-3,radius,d));
    } else {
      if(A.ground) A.ground.weight=0;
      A.g=null;
    }
    // men watch whatever frightens them
    let lk=0; if(P&&P.alive&&mode==='play'&&s.side&&d<40&&!A.atk&&s.st!=='hurt'&&s.st!=='flee'&&s.st!=='dead'&&(s.seed*23%1<.7||s.st==='balk')){ lk=((Math.atan2(P.x-s.x,P.z-s.z)-s.yaw+Math.PI)%PI2+PI2)%PI2-Math.PI; lk=Math.abs(lk)>2?0:clamp(lk,-1,1); } else if(s.st==='flee'&&s.seed>.5) lk=Math.sin(time*1.1+s.seed*50)>.8?(s.seed>.75?1.1:-1.1):0; A.look+=(lk-A.look)*(dt<0?1:1-Math.exp(-dt*5));
    pose(k,A,out,o);
  }

  /* ---- the distance ---- */
  const SETS=[['idle',16],['ready',16],['walk',24],['jog',24],['run',24],['back',16],['atk',14],['duck',8],['half',4],['aim',8],['load',12],['cheer',8],['limp',4],['sit',8]],OFF={}; let FN=0; for(const[k,n]of SETS){ OFF[k]=[FN,n]; FN+=n; }
  let sets={},slots=0; const MAXS=Math.floor((RAG.BEAST-FAR0)/FN);
  function bake(u,k){
    if(slots>=MAXS&&!Object.keys(sets).some(q=>kit(q).same===k.same)){ const like=Object.keys(sets).find(q=>{ const c=kit(q); return c.w===k.w&&c.ride===k.ride&&c.shield===k.shield; })||Object.keys(sets).find(q=>kit(q).ride===k.ride); return sets[u]=sets[like]; }
    const twin=Object.keys(sets).find(q=>kit(q).same===k.same); if(twin) return sets[u]=sets[twin];
    const r0=FAR0+slots++*FN,h=k.ride; for(const[name,n]of SETS) for(let i=0;i<n;i++){ const A=base(),f=i/n; A.ph=f*PI2; A.s=(i*.618+.13)%1; A.t=i*1.7;
      if(name==='ready') A.ready=A.level=1; else if(name==='walk'||name==='jog'||name==='run'||name==='back'){ A.s=.37; A.t=0; A.v=name==='walk'?1.3:name==='jog'?h?3.3:2.9:name==='run'?h?8:4.3:h?-1:-1; if(h&&name==='run') A.level=1; } else if(name==='atk'){ A.s=.37; A.atk=.03+f*.97; A.ready=A.level=1; } else if(name==='duck'){ A.duck=.95; A.peek=1; } else if(name==='half') A.duck=.35+.1*i; else if(name==='aim'){ A.aim=1; A.draw=A.pull=f; A.nocked=true; A.up=.25; A.s=.37; } else if(name==='load'){ A.load=1; A.s=.37; A.t=f/.55; } else if(name==='cheer'){ A.cheer=1; A.s=.5; A.t=f*PI2/6; } else if(name==='sit') A.sit=1; else if(name==='limp'){ A.loose=1; A.v=h?3:2.5; A.duck=.3+.3*f; A.ph=i*2.1; }
      if(name==='run'&&!h) A.loose=.5; pose(k,A,data,(r0+i+OFF[name][0])*W*4); }
    RAG.upload(r0,FN); return sets[u]=r0; }
  // Resolve a shared pose directly from the clip table without constructing
  // a lookup closure for every soldier. Backward strides can wrap below zero.
  function clipRow(start,clip,phase){
    const count=clip[1], frame=Math.floor(phase*count);
    const index=frame<0 ? (frame%count+count)%count : frame%count;
    return start+clip[0]+index;
  }
  function far(s,k){
    const start=sets[s.u]??bake(s.u,k); if(s.d.front){ const h=HEDGE.far(s,blowT(s)); if(h>=0) return h; }
    if(s.st==='dead') return clipRow(start,OFF.limp,s.seed);
    if(s.st==='hurt'&&!(s.lw>0)) return clipRow(start,OFF.sit,s.seed+Math.floor(time*.2+s.seed*5)/8);
    const blow=blowT(s);
    if(blow>0&&blow<1) return clipRow(start,OFF.atk,blow);
    if(s.cr>.7) return clipRow(start,OFF.duck,s.seed+time*.05);
    if(s.cr>.3) return clipRow(start,OFF.half,clamp((s.cr-.35)*2.5,0,.99));
    const speed=s.gv??s.sp;
    if(speed<-.25) return clipRow(start,OFF.back,s.ph/PI2);
    if(speed>.35){
      const gait=speed<2 ? OFF.walk : speed<(k.ride?5:3.7) ? OFF.jog : OFF.run;
      return clipRow(start,gait,s.ph/PI2);
    }
    if(army[1]?.broke&&!s.side&&s.td>6) return clipRow(start,OFF.cheer,time+s.seed);
    if(s.d.rng){
      const shot=s.shotAt===undefined ? 99 : time-s.shotAt;
      const ready=canShoot(s);
      if(k.throws){
        const progress=shot<.6 ? .42+shot*.95 : ready&&s.rcd<.8 ? .4*(1-s.rcd/.8) : 0;
        if(progress>0&&progress<1) return clipRow(start,OFF.atk,progress);
      } else if((ready&&s.rcd<1.3)||shot<.5){
        return clipRow(start,OFF.aim,k.w==='bow'?clamp(1-s.rcd/1.3,0,.99):.5);
      } else if(k.w==='musket'&&ready&&s.td>12&&shot<20){
        return clipRow(start,OFF.load,time*.55+s.seed);
      }
    }
    return clipRow(start,s.td<12?OFF.ready:OFF.idle,s.seed);
  }

  /* ---- sending poses to the graphics card ---- */
  let t1=0,lastT=0,step2=28,step3=99,step4=99; const begin=()=>{ used=free=short=0; turnN++; t1=performance.now(); const quick=time-lastT<.024; lastT=time; step2=quick?12:28; step3=quick?19:99; step4=quick?30:99; };
  function end(){ if(used) RAG.upload(NEAR,used); const c=performance.now()-t1; cost=lerp(cost,c,.08); wide=clamp(wide*(cost>2.5||short||used>(gfx==='high'?MAXN:gfx==='medium'?240:110)?.97:cost<1.8?1.006:1),.36,1); }
  const reset=()=>{ holder.fill(null); sets={}; slots=0; HEDGE.bake(pose,data,W); for(const u in types) if(kit(u)) bake(u,kit(u)); };
  // His pose at this moment as matrices, for the ragdoll to start from.
  function bones(s){ const k=kit(s.u); if(!k) return null; const d=Math.hypot(s.x-camera.position.x,s.z-camera.position.z),st=s.st; s.st=s.was||'adv'; live(s,k,d,tmpF,0); s.st=st; const F=[]; for(let b=0;b<NB;b++){ const e=b*12; F[b]=new THREE.Matrix4().set(tmpF[e],tmpF[e+1],tmpF[e+2],tmpF[e+3],tmpF[e+4],tmpF[e+5],tmpF[e+6],tmpF[e+7],tmpF[e+8],tmpF[e+9],tmpF[e+10],tmpF[e+11],0,0,0,1); } return F; }
  // The player casts a shadow in the field. Keep a separate row so a full crowd
  // cannot overwrite it. Match the feet to the same clock as the player's steps.
  const playerPose=base(),playerRow=NEAR+MAXN;
  function marine(mesh){
    const forward=P.vx*Math.sin(P.yaw)+P.vz*Math.cos(P.yaw);
    const speed=Math.hypot(P.vx,P.vz)*(1-clamp(STANCE.low-1,0,1));
    playerPose.t=time;
    playerPose.s=.37;
    playerPose.ph=P.bob;
    playerPose.v=forward<-.2?-speed:speed;
    playerPose.ready=.25+.75*P.ads;
    playerPose.aim=P.ads;
    pose(kit('marine'),playerPose,data,playerRow*W*4);
    RAG.upload(playerRow);
    const row=mesh.geometry.attributes.iB;
    row.array[0]=10+playerRow;
    row.needsUpdate=true;
  }
  return {rate,row,begin,end,reset,marine,bones,kit,pose,base,C,get used(){ return used; },get wide(){ return wide; },get cost(){ return cost; }};
})();
