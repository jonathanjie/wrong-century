// Walls, earthworks and buildings that break. This file holds the rules: what things are made of, what each weapon does to them,
// what falls when its support is gone, where the rubble lies, which ways open, and who mends them. rubble.js draws it.
// The numbers and the functions marked "rule" are plain on purpose, so that they can move to another language unchanged.
//
// A standing wall costs nothing new: it stays part of the one mesh of its material (Kit in lands.js). Only when it is first struck is it
// exchanged for a block of cells, and from then on each cell has its own strength. Single things (casks, fence lengths, trees) break whole.

/* ---------- rules ---------- */
// soft: how far a blast reaches in it, brick = 1. shot: strength a cell loses to one 5.56 mm round (7.62 counts 2, .50 counts 10).
// pass: metres one such round goes through. span: how many cells may hang out sideways. bulk: share that is left lying as rubble.
// ram: metres of it a tank can drive down. burn: chance that a blast sets it alight. fill: what the inside looks like. bit: what its pieces are
const STUFF={
  wall:{soft:.72,shot:.0015,pass:0,span:2,bulk:1.15,ram:0,burn:0,fill:'stone',fc:0xc9bda4,bit:'stone',bc:0xd6c8ab,dust:[.5,.46,.38],spall:1},
  ashlar:{soft:.62,shot:.002,pass:0,span:1,bulk:1.1,ram:.9,burn:0,fill:'stone',fc:0x8b8374,bit:'stone',bc:0x8b8374,dust:[.36,.34,.3],spall:1},
  stone:{soft:1.1,shot:.006,pass:0,span:1,bulk:1.1,ram:1,burn:0,fill:'stone',fc:0x7d6c56,bit:'stone',bc:0x8d7a61,dust:[.4,.35,.28],spall:1},
  brick:{soft:1,shot:.014,pass:.01,span:2,bulk:1.1,ram:.6,burn:0,fill:'brick',fc:0x6b4438,bit:'brick',bc:0x6a4236,dust:[.4,.27,.2],spall:1},
  plaster:{soft:1.35,shot:.03,pass:.12,span:3,bulk:.7,ram:.6,burn:.1,fill:'earth',fc:0x8c7c60,bit:'plaster',bc:0xb0a58c,dust:[.5,.46,.38],spall:.3},
  board:{soft:1.75,shot:.022,pass:.4,span:5,bulk:.16,ram:.6,burn:.3,fill:'plank',fc:0xb08a58,bit:'wood',bc:0x8a7350,dust:[.34,.29,.22],spall:.6},
  plank:{soft:1.6,shot:.02,pass:.4,span:5,bulk:.16,ram:.6,burn:.3,fill:'plank',fc:0xa9814f,bit:'wood',bc:0x6a5338,dust:[.3,.25,.18],spall:.6},
  slate:{soft:1.7,shot:.05,pass:.3,span:6,bulk:.18,ram:.6,burn:.1,fill:'plank',fc:0x6a543a,bit:'slate',bc:0x3b3c3f,dust:[.25,.25,.25],spall:.3},
  tile:{soft:1.7,shot:.05,pass:.3,span:6,bulk:.18,ram:.6,burn:.1,fill:'plank',fc:0x6a543a,bit:'brick',bc:0x8a4a30,dust:[.4,.27,.2],spall:.3},
  straw:{soft:1.9,shot:.02,pass:1,span:6,bulk:.12,ram:1,burn:.7,fill:'straw',fc:0x8f7f55,bit:'straw',bc:0x8a7a4e,dust:[.4,.35,.22],spall:0},
  earth:{soft:.7,shot:.002,pass:0,span:0,bulk:1,ram:1.6,burn:0,fill:'earth',fc:0x6d5f49,bit:'earth',bc:0x6d5f49,dust:[.26,.2,.14],spall:0}
};
// Single things. hp against a blast, push: how much a tank minds (0 = not at all), n: pieces, heap: earth it was filled with, in cubic metres
const THING={
  fence:{m:'plank',hp:.5,push:.03,n:4,long:2.6},cask:{m:'plank',hp:1,push:.05,n:5,long:.8,heap:.14},gabion:{m:'straw',hp:1.7,push:.06,n:4,long:.9,heap:.5},
  bag:{m:'straw',hp:1.5,push:.03,n:2,long:.6,heap:.06},revet:{m:'plank',hp:.8,push:.02,n:4,long:2},beam:{m:'plank',hp:.7,push:.03,n:2,long:2.4},
  stake:{m:'plank',hp:.6,push:.02,n:1,long:1.8,fall:1},hedge:{m:'straw',hp:.5,push:.03,n:2,long:1.3},tree:{m:'plank',hp:2.2,push:.35,n:0,long:3,fall:1},
  bank:{m:'earth',hp:2.2,push:.05,n:3,long:.5,heap:.7},hut:{m:'straw',hp:1,push:.12,n:9,long:2},tent:{m:'straw',hp:.4,push:.05,n:3,long:2},cart:{m:'plank',hp:1.2,push:.25,n:9,long:1.6},
  crate:{m:'plank',hp:.6,push:.03,n:4,long:.7},rock:{m:'stone',hp:1.5,push:.2,n:3,long:.5,heap:.15},kiln:{m:'brick',hp:2.6,push:.6,n:12,long:.9,heap:5}
};
// Reach in brick, in metres, of a blast of game radius r. A field gun's ball .5, a 120 mm shell 1.8. One 120 mm round opens all but the
// thickest masonry, a recoilless rifle needs several on layered brick, and rifles need a hundred rounds and more (US Army FM 3-06.11, ch. 7).
const reachOf=(r,small,ai)=>small?.2:ai?.5:Math.max(.28,.3*r-.45); // rule
const GUNREACH={bombard:2,culverin:.95,mortar:.8}; // stone shot of half a ton, and of a hundredweight or two
const woundOf=(d,R)=>2*(1-d/(1.6*R)); // rule: 1 or more kills a fresh cell
const ROUND={marine:1,gunner:2,tank:10,apache:10};
// Steepest slope loose rubble keeps, as rise over run. Men and tanks can climb it.
const REPOSE={stone:.74,brick:.72,earth:.62,wood:.5};

/* ---------- rubble and dug earth: height added to the ground ---------- */
// Half-metre squares over the middle 300 m. R is rubble (drawn by its own mesh), E earth taken from banks (the ground mesh itself is changed).
const HEAP=(()=>{
  const N=600,C=.5,O=150,R=new Float32Array(N*N),W=new Float32Array(N*N),E=new Float32Array(N*N),B=new Float32Array(N*N).fill(NaN),dug=new Set(),K=new Uint8Array(N*N),TN=38,tile=new Uint8Array(TN*TN),dirty=new Set(); let grow=[],any=false;
  const ix=(x,z)=>{ const i=(x+O)/C|0,j=(z+O)/C|0; return i<0||j<0||i>=N||j>=N||x<-O||z<-O?-1:j*N+i; };
  function at(x,z){ const a=(x+O)/C-.5,b=(z+O)/C-.5; if(a<0||b<0||a>=N-1||b>=N-1) return 0; const i=a|0,j=b|0; if(!tile[(j>>4)*TN+(i>>4)]) return 0; const u=a-i,v=b-j,q=j*N+i; return (R[q]+E[q])*(1-u)*(1-v)+(R[q+1]+E[q+1])*u*(1-v)+(R[q+N]+E[q+N])*(1-u)*v+(R[q+N+1]+E[q+N+1])*u*v; }
  const base=q=>{ let y=B[q]; if(y!==y) y=B[q]=ground0((q%N+.5)*C-O,((q/N|0)+.5)*C-O); return y; };
  const touch=(i,j)=>{ for(let a=(i-1)>>4;a<=(i+1)>>4;a++) for(let b=(j-1)>>4;b<=(j+1)>>4;b++) if(a>=0&&b>=0&&a<TN&&b<TN){ tile[b*TN+a]=1; dirty.add(b*TN+a); } };
  // rule: lets what is too steep run down, round standing walls
  function settle(i0,i1,j0,j1,slope,A,n=14){ i0=Math.max(1,i0); j0=Math.max(1,j0); i1=Math.min(N-2,i1); j1=Math.min(N-2,j1); const most=slope*C; for(let k=0;k<n;k++){ let moved=0; for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const q=j*N+i; if(A===W?W[q]<.02:E[q]>-.02&&E[q+1]>-.02&&E[q-1]>-.02&&E[q+N]>-.02&&E[q-N]>-.02) continue; const y=base(q)+W[q]+E[q]; for(const s of[1,-1,N,-N]){ const e=q+s,d=y-(base(e)+W[e]+E[e])-most; if(d>.02&&!(SHIELD.h[e]>base(e)+W[e]+E[e]+.5)){ const m=Math.min(d*.24,A===W?W[q]*.25:.4); A[q]-=m; A[e]+=m; if(A===W&&K[e]===0) K[e]=K[q]; moved+=m; } } } if(moved<.05) break; } }
  // v cubic metres of rubble of a kind come down round a place, spread over r metres
  function pour(x,z,v,r,kind=1){ const c=ix(x,z); if(c<0||v<=0) return; any=true; const i=c%N,j=c/N|0,n=Math.max(1,Math.ceil(r/C)); let s=0; const L=[]; for(let b=-n;b<=n;b++) for(let a=-n;a<=n;a++){ const q=(j+b)*N+i+a,d=Math.hypot(a,b)/n; if(d>1.05||i+a<1||j+b<1||i+a>N-2||j+b>N-2||SHIELD.h[q]>base(q)+W[q]+E[q]+.6) continue; const k=1.1-d; s+=k; L.push(q,k); } if(!s) return; for(let m=0;m<L.length;m+=2){ W[L[m]]+=v*L[m+1]/s/(C*C); K[L[m]]=kind; } mark(i-n,i+n,j-n,j+n); }
  let box=null; const mark=(a,b,c,d)=>{ box=box?[Math.min(box[0],a),Math.max(box[1],b),Math.min(box[2],c),Math.max(box[3],d)]:[a,b,c,d]; };
  // once per blow: the heap finds its slope and begins to rise
  function flow(slope=.74){ if(!box) return; const m=7,[a,b,c,d]=[box[0]-m,box[1]+m,box[2]-m,box[3]+m]; box=null; settle(a,b,c,d,slope,W); grow.push([Math.max(1,a),Math.min(N-2,b),Math.max(1,c),Math.min(N-2,d),1.1]); }
  let owed=0; function step(dt){ if(!grow.length) return; owed+=dt; if(owed<.05) return; dt=owed; owed=0; const k=1-Math.exp(-dt*4.5); for(let g=grow.length-1;g>=0;g--){ const G=grow[g]; G[4]-=dt; const end=G[4]<=0; for(let j=G[2];j<=G[3];j++) for(let i=G[0];i<=G[1];i++){ const q=j*N+i,d=W[q]-R[q]; if(Math.abs(d)>.002){ R[q]=end?W[q]:R[q]+d*k; if((i&7)===0||(j&7)===0||i===G[0]||j===G[2]||end) touch(i,j); else dirtyFast(i,j); } } if(end){ grow.splice(g,1); RUIN.settled((G[0]+G[1])/2*C-O,(G[2]+G[3])/2*C-O,Math.max(G[1]-G[0],G[3]-G[2])*C/2); } } }
  const dirtyFast=(i,j)=>{ const t=(j>>4)*TN+(i>>4); tile[t]=1; dirty.add(t); };
  // rule: a blast of reach r takes the top off a bank. Level ground and even slopes only scorch.
  function dig(x,z,r){ const c=ix(x,z); if(c<0) return 0; const i=c%N,j=c/N|0,n=Math.ceil(r*1.5/C),y=q=>base(q)+E[q],far=7; let v=0; const L=[]; for(let b=-n;b<=n;b++) for(let a=-n;a<=n;a++){ const I=i+a,J=j+b,d=Math.hypot(a,b)*C; if(d>r*1.5||I<far+1||J<far+1||I>N-far-2||J>N-far-2) continue; const q=J*N+I,p=y(q)-Math.min((y(q-far)+y(q+far))/2,(y(q-far*N)+y(q+far*N))/2); if(p>.3) L.push(q,Math.min(p*.85,r*.75*(1-(d/(r*1.5))**2)*Math.min(1,p/.8))); } if(L.length<6) return 0; any=true; for(let m=0;m<L.length;m+=2){ E[L[m]]-=L[m+1]; v+=L[m+1]*C*C; } settle(i-n-5,i+n+5,j-n-5,j+n+5,1.05,E,10); mark(i-n,i+n,j-n,j+n); for(let b=-n-6;b<=n+6;b+=4) for(let a=-n-6;a<=n+6;a+=4){ const I=clamp(i+a,1,N-2),J=clamp(j+b,1,N-2); touch(I,J); for(const p of[I-1,I+1]) for(const q of[J-1,J+1]) dug.add((q>>4)*TN+(p>>4)); } return v; }
  function reset(){ if(any){ R.fill(0); W.fill(0); E.fill(0); K.fill(0); } B.fill(NaN); tile.fill(0); dirty.clear(); dug.clear(); grow=[]; box=null; any=false; }
  return {N,C,O,TN,R,E,K,W,dug,dirty,tile,at,pour,flow,step,dig,reset,base,ix,get on(){ return any; }}; })();

/* ---------- cover ---------- */
// How high something solid stands in each half-metre square. Shots, sight and rubble ask here; it costs one look into a table.
const SHIELD=(()=>{
  const N=HEAP.N,h=new Float32Array(N*N).fill(-1e3); let used=false;
  const reset=()=>{ if(used) h.fill(-1e3); used=false; };
  const put=(x,z,y)=>{ const q=HEAP.ix(x,z); if(q>=0){ used=true; if(y>h[q]) h[q]=y; } };
  const disc=(x,z,r,y)=>{ put(x,z,y); if(r>.3) for(let a=-r;a<=r;a+=.45) for(let b=-r;b<=r;b+=.45) if(a*a+b*b<=r*r) put(x+a,z+b,y); };
  const top=(x,z)=>{ const q=HEAP.ix(x,z); return q<0?-1e3:h[q]; };
  // rule: share of a man standing at t that can be seen from s, 0 to 1. What stands close to the one who shoots he shoots over, or through a gap in it.
  // Low cover close to the other leaves head and shoulders. What lies between them hides all it covers.
  function seen(sx,sy,sz,tx,ty,tz,tall=1.7,blast=0){ if(!used) return 1; const dx=tx-sx,dz=tz-sz,L=Math.hypot(dx,dz); if(L<(blast?1:2.5)) return 1; const n=Math.ceil((L-(blast?.6:1.9))/.5); let hide=ty,near=ty; for(let i=0;i<n;i++){ const d=(blast?.25:1.5)+i*.5; if(d>L-.35) break; const q=HEAP.ix(sx+dx*d/L,sz+dz*d/L); if(q<0) continue; const y=h[q]; if(y<-900||!blast&&d<5&&y<sy+1.1) continue; if(!blast&&L-d<6&&y<ty+2.5){ if(y>near) near=y; continue; } const e=sy+(y-sy)*L/d; if(e>hide) hide=e; } return Math.min(clamp((ty+tall-hide)/tall,0,1),Math.max(.3,clamp((ty+tall-near)/tall,0,1))); }
  // A shot moves from a to b. Returns the share of the way at which it meets a wall, or 2.
  function meet(ax,ay,az,bx,by,bz){ if(!used) return 2; const l=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(l/.45)); for(let i=1;i<=n;i++){ const t=i/n,q=HEAP.ix(ax+(bx-ax)*t,az+(bz-az)*t); if(q>=0&&ay+(by-ay)*t<h[q]) return t; } return 2; }
  // Banks of earth are cover too. Only the strips where they stand are looked at: [x0,x1,z0,z1]
  let banks=[]; const bank=(x,z)=>{ for(const b of banks) if(x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3]) return put(x,z,H(x,z)); };
  const setBanks=L=>{ banks=L||[]; for(const[a,b,c,d]of banks) for(let x=a;x<=b;x+=.5) for(let z=c;z<=d;z+=.5) put(x,z,H(x,z)); };
  return {h,reset,put,disc,top,seen,meet,bank,setBanks}; })();

/* ---------- everything that can break on this field ---------- */
const RUIN=(()=>{
  let walls=[],things=[],houses=[],grid=new Map(),meshes={},lines=[],fires=[],jobs=[],spare=[],mendT=0,frame=0,lost=0; const GS=8,DIR=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const gk=(x,z)=>(Math.floor(x/GS)+500)*1000+Math.floor(z/GS)+500;
  function file(o){ const r=o.rad; for(let i=Math.floor((o.x-r)/GS);i<=Math.floor((o.x+r)/GS);i++) for(let j=Math.floor((o.z-r)/GS);j<=Math.floor((o.z+r)/GS);j++){ const k=(i+500)*1000+j+500; (grid.get(k)||grid.set(k,[]).get(k)).push(o); } }
  function about(x,z,r){ const S=new Set(); for(let i=Math.floor((x-r)/GS);i<=Math.floor((x+r)/GS);i++) for(let j=Math.floor((z-r)/GS);j<=Math.floor((z+r)/GS);j++) for(const o of grid.get((i+500)*1000+j+500)||[]) if(Math.hypot(o.x-x,o.z-z)<r+o.rad) S.add(o); return S; }
  function reset(){ walls=[]; things=[]; houses=[]; grid=new Map(); meshes={}; lines=[]; fires=[]; jobs=[]; spare=[]; mendT=0; lost=0; SHIELD.reset(); HEAP.reset(); RUBBLE.reset(); }

  /* ---- laying out, while a field is built ---- */
  const snap=K=>{ const s={}; for(const m in K.g) s[m]=K.g[m].p.length/3; return {s,n:T.solid.length}; };
  const since=(K,a,b)=>{ const o=[]; for(const m in (b?b.s:K.g)){ const p=a.s[m]||0,q=b?b.s[m]:K.g[m].p.length/3; if(q>p) o.push([m,p,q-p]); } return o; };
  const sizeOf=k=>gfx==='high'?k:gfx==='medium'?k*1.25:k*1.7;
  // The frame is where the Kit stands now. Box from corner to corner in that frame. a, b: snaps taken before and after the plain box; later faces are trim.
  function wall(K,a,b,o){ const e=K.M.elements,ax=(i,s=1)=>V(e[i*4]*s,e[i*4+1]*s,e[i*4+2]*s),S={k:'wall',O:V(o.x0,o.y0,o.z0).applyMatrix4(K.M),U:ax(0),V:ax(1),W:ax(2),lu:o.x1-o.x0,lv:o.y1-o.y0,lw:o.z1-o.z0,m:o.m,c:o.c??0xffffff,c2:o.top,tz:o.tz||0,uo:o.u||0,x0:o.x0,y0:o.y0,z0:o.z0,vo:o.v||0,base:b?since(K,a,b):[],trim:b?since(K,b):[],obs:T.solid.slice(b?a.n:T.solid.length),line:o.line,cell:o.cell||.6,seed:Math.random()*1e4|0,lim:o.lim,swap:o.m==='plank',inner:o.inner,on:null,hp:null};
    return add(S); }
  function add(S){ const r=STUFF[S.m]; S.r=r; const c=sizeOf(S.cell); S.nu=Math.max(2,Math.round(S.lu/c)); S.nv=Math.max(2,Math.round(S.lv/c)); S.nw=clamp(Math.round(S.lw/c),1,8); S.du=S.lu/S.nu; S.dv=S.lv/S.nv; S.dw=S.lw/S.nw; const M=S.O.clone().addScaledVector(S.U,S.lu/2).addScaledVector(S.V,S.lv/2).addScaledVector(S.W,S.lw/2); S.x=M.x; S.y=M.y; S.z=M.z; S.rad=Math.hypot(S.lu*(Math.abs(S.U.y)>.5?0:1),S.lw+(Math.abs(S.V.y)<.9?S.lv:0))/2+.1; S.big=Math.hypot(S.lu,S.lv,S.lw)/2; for(const q of S.obs) q.own=S; walls.push(S); file(S); return S; }
  // A single thing. ranges come from the Kit since `a`; or inst:[mesh,index] for something planted by the hundred
  function thing(kind,x,z,o={}){ const I={k:'thing',kind,t:THING[kind],x,z,y:o.y??H(x,z),h:o.h||1,rad:o.r||.5,hp:THING[kind].hp*(o.hp||1),r:STUFF[THING[kind].m],c:o.c,base:o.K?since(o.K,o.a):[],obs:o.obs||(o.a?T.solid.slice(o.a.n):[]),inst:o.inst,mend:o.mend,g0:0,dead:false,a:o.ry||0}; I.g0=H(x,z); for(const q of I.obs) q.own=I; things.push(I); file(I); return I; }
  // A house: four walls with openings and trim, a roof in two slopes, and nothing inside. Cells are only made when it is hit.
  function house(K,a,b,o){ const M=K.M.clone(); houses.push({k:'house',M,o,base:since(K,a,b),trim:since(K,b),obs:T.solid.slice(a.n),x:o.x,z:o.z,rad:Math.hypot(o.w,o.d)/2+.6,y:o.y,h:o.t+o.rh,hp:1,r:STUFF[o.wall],parts:null}); const Q=houses[houses.length-1]; for(const q of Q.obs) q.own=Q; file(Q); }
  function open(Q){ if(Q.parts) return Q.parts; const{w,d,t,rh,wall:m,roof,c,rc,hip,eaves}=Q.o,M=Q.M,th=m==='brick'?.36:.2,P=[]; hide(Q.base); for(const q of Q.obs) gone(q);
    const mk=(ox,oy,oz,U2,V2,W2,lu,lv,lw,mat,col,x)=>{ const dir=v=>V(...v).transformDirection(M); const S={k:'wall',O:V(ox,oy,oz).applyMatrix4(M),U:dir(U2),V:dir(V2),W:dir(W2),lu,lv,lw,m:mat,c:col,tz:0,uo:0,x0:-lu/2,y0:0,z0:0,vo:0,base:[],trim:[],obs:[],cell:.62,seed:Math.random()*1e4|0,swap:mat==='plank',inner:mat==='board'||mat==='plank'?['plank',0x6b5a44]:mat==='brick'?['plaster',0x9a9078]:['plaster',0xa89c84],hp:null,part:Q,...x}; P.push(add(S)); return S; };
    const gab=hip?null:(u,l)=>t+rh*(1-Math.abs(u/l*2-1)); // the end walls rise to the ridge
    const F=mk(-w/2,0,d/2-th,[1,0,0],[0,1,0],[0,0,1],w,t,th,m,c,{uo:Q.o.u}),B=mk(w/2,0,-d/2+th,[-1,0,0],[0,1,0],[0,0,-1],w,t,th,m,c,{uo:Q.o.u}); mk(w/2-th,0,d/2,[0,0,-1],[0,1,0],[1,0,0],d,hip?t:t+rh,th,m,c,{lim:gab}); mk(-w/2+th,0,-d/2,[0,0,1],[0,1,0],[-1,0,0],d,hip?t:t+rh,th,m,c,{lim:gab});
    const X=w/2+eaves,Z=d/2+eaves,ty=t-rh*eaves/(d/2),L=Math.hypot(Z,rh+t-ty),sl=(rh+t-ty)/L,cl=Z/L; for(const[s,on]of[[1,F],[-1,B]]) mk(-X*s,ty-.12,Z*s,[s,0,0],[0,sl,-cl*s],[0,cl,sl*s],X*2,L,.12,roof,rc,{on,eave:eaves/cl,ins:hip?(v)=>hip*v/L:null,inner:['plank',0x4d3f2e]});
    F.floor=[w,d,M]; Q.parts=P; for(const r of Q.trim) assign(r,P); for(const S of P){ S.hp=new Float32Array(S.nu*S.nv*S.nw).fill(1); trimShape(S); S.bare=true; measure(S); RUBBLE.skin(S); todo.add(S); } return P; }
  // cells that lie outside a gable or a hipped roof were never there
  function trimShape(S){ for(let j=0;j<S.nv;j++) for(let i=0;i<S.nu;i++){ const u=(i+.5)*S.du,v=(j+.5)*S.dv; if(S.lim&&j*S.dv>=S.lim(u,S.lu)-.05||S.ins&&(u<S.ins(v)||u>S.lu-S.ins(v))) for(let k=0;k<S.nw;k++) S.hp[k*S.nu*S.nv+j*S.nu+i]=0; } }
  // Each loose face of the trim (windows, shutters, battlements, chimneys) belongs to the nearest cell and goes when that goes.
  function assign([m,s,n],P){ const A=meshes[m]?.geometry.attributes,p=A?.position.array; if(!p) return; for(let i=s;i<s+n;){ const same=(a,b)=>p[a*3]===p[b*3]&&p[a*3+1]===p[b*3+1]&&p[a*3+2]===p[b*3+2]; let e=i+3; while(e<s+n&&same(e,i)&&same(e+1,e-1)) e+=3; let x=0,y=0,z=0; for(let q=i;q<e;q++){ x+=p[q*3]; y+=p[q*3+1]; z+=p[q*3+2]; } x/=e-i; y/=e-i; z/=e-i; let b=null,bd=1e9; for(const S of P){ const l=loc(S,x,y,z),i2=clamp(l[0]/S.du|0,0,S.nu-1),j2=clamp(l[1]/S.dv|0,0,S.nv-1); let k2=clamp(l[2]/S.dw|0,0,S.nw-1),j3=j2; if(S.hp) while(j3>0&&!(S.hp[k2*S.nu*S.nv+j3*S.nu+i2]>0)) j3--; const d=Math.abs(l[0]-clamp(l[0],0,S.lu))+Math.abs(l[1]-(j3+.5)*S.dv)*.8+Math.abs(l[2]-clamp(l[2],0,S.lw))*1.5; if(d<bd){ bd=d; b=[S,k2*S.nu*S.nv+j3*S.nu+i2]; } } const D=b[0].deco??=new Map(); (D.get(b[1])||D.set(b[1],[]).get(b[1])).push([m,i,e-i]); i=e; } }
  const loc=(S,x,y,z)=>{ x-=S.O.x; y-=S.O.y; z-=S.O.z; return [x*S.U.x+y*S.U.y+z*S.U.z,x*S.V.x+y*S.V.y+z*S.V.z,x*S.W.x+y*S.W.y+z*S.W.z]; };
  const pos=(S,u,v,w)=>[S.O.x+S.U.x*u+S.V.x*v+S.W.x*w,S.O.y+S.U.y*u+S.V.y*v+S.W.y*w,S.O.z+S.U.z*u+S.V.z*v+S.W.z*w];
  // After the meshes exist: heights for cover
  function done(banks){ SHIELD.setBanks(banks); for(const S of walls){ stamp(S); const r=S.rad+4; for(let a=-r;a<=r;a+=.5) for(let b=-r;b<=r;b+=.5){ const q=HEAP.ix(S.x+a,S.z+b); if(q>=0) HEAP.base(q); } } for(const I of things) stamp(I); for(const Q of houses) stamp(Q); for(const o of T.solid) if(!o.own&&!o.thin) SHIELD.disc(o.x,o.z,o.k==='rock'?.3*o.s:o.r||(o.x2+o.z2)/2,o.k==='drum'?o.y+o.h/2:o.k==='rock'?o.y+.5*o.s:o.y+o.y2); }
  function stamp(S){ if(S.k==='house'){ if(!S.parts) for(const q of S.obs) SHIELD.disc(q.x,q.z,q.r,q.y+q.h/2); } else if(S.k==='thing'){ if(!S.dead&&!S.hid) for(const q of S.obs) if(!q.thin) SHIELD.disc(q.x,q.z,Math.min(q.r||q.x2,.5),q.k==='drum'?q.y+q.h/2:q.y+q.y2); } else if(Math.abs(S.V.y)>.9) for(let i=0;i<S.nu;i++){ const t=S.tops?S.tops[i]:S.lim?S.lim((i+.5)*S.du,S.lu):S.lv; if(t<=0) continue; for(let u=.2;u<S.du+.2;u+=.4) for(let w=Math.min(.2,S.lw/2);w<S.lw;w+=.4){ const q=pos(S,i*S.du+Math.min(u,S.du),t,w); SHIELD.put(q[0],q[2],q[1]); } } }
  function restamp(x,z,r){ r+=.5; for(let a=-r;a<=r;a+=.5) for(let b=-r;b<=r;b+=.5){ const q=HEAP.ix(x+a,z+b); if(q>=0){ SHIELD.h[q]=-1e3; SHIELD.bank(x+a,z+b); } } for(const o of about(x,z,r+1)) stamp(o); for(const o of OB.get(oKey(x,z))||[]) if(!o.own) SHIELD.disc(o.x,o.z,o.r,o.top); }

  /* ---- hiding and showing pieces of the big meshes ---- */
  function hide(L,keep){ for(const[m,s,n]of L){ const g=meshes[m]?.geometry; if(!g) continue; const p=g.attributes.position; if(keep) keep.push([m,s,p.array.slice(s*3,(s+n)*3)]); p.array.fill(0,s*3,(s+n)*3); note(p,s*3,n*3); } }
  function unhide(keep,dx,dy,dz){ for(const[m,s,a]of keep){ const p=meshes[m]?.geometry.attributes.position; if(!p) continue; for(let i=0;i<a.length;i+=3){ p.array[s*3+i]=a[i]+dx; p.array[s*3+i+1]=a[i+1]+dy; p.array[s*3+i+2]=a[i+2]+dz; } note(p,s*3,a.length); } }
  const note=(p,o,n)=>{ const r=p.updateRange; if(r.count>0){ const e=Math.max(r.offset+r.count,o+n); r.offset=Math.min(r.offset,o); r.count=e-r.offset; } else { r.offset=o; r.count=n; } p.needsUpdate=true; };
  const gone=q=>{ q.dead=true; if(q.ob) q.ob.top=-99; RAG.unsolid(q); };

  /* ---- a wall of cells ---- */
  const wake=S=>{ if(S.hp) return; S.hp=new Float32Array(S.nu*S.nv*S.nw).fill(1); trimShape(S); for(const q of S.obs) gone(q); for(const r of S.trim) assign(r,[S]); measure(S); S.change=true; };
  // rule: what still has support. Full support comes up from the ground; each step sideways costs one; at nothing it falls.
  function held(S){ const{nu,nv,nw,hp}=S,A=nu*nv,n=A*nw,sp=S.r.span+1,q=new Int8Array(n),L=[]; const g=j=>S.foot?S.foot[j]:0; for(let k=0;k<nw;k++) for(let i=0;i<nu;i++){ const j0=S.on?Math.min(nv-1,S.eave/S.dv|0):0; if(!S.on||S.on.tops&&S.on.tops[clamp(S.on.nu*(i+.5)/nu|0,0,S.on.nu-1)]>S.on.lv-S.on.dv*1.5||!S.on.hp) for(let j=0;j<=j0;j++){ const c=k*A+j*nu+i; if(hp[c]>0){ q[c]=sp; L.push(c); } } }
    for(let h=0;h<L.length;h++){ const c=L[h],s=q[c],k=c/A|0,j=(c%A)/nu|0,i=c%nu; const go=(d,v)=>{ if(hp[d]>0&&v>q[d]){ q[d]=v; L.push(d); } }; if(j<nv-1) go(c+nu,s); if(s>1){ if(i>0) go(c-1,s-1); if(i<nu-1) go(c+1,s-1); if(k>0) go(c-A,s-1); if(k<nw-1) go(c+A,s-1); if(j>0&&S.r.span>3) go(c-nu,s-1); } } return q; }
  // rule: height a column of the wall still bars the way to, above its foot. A hole a man can walk through at ground level counts as open.
  function measure(S){ const{nu,nv,nw,hp}=S,A=nu*nv; S.tops??=new Float32Array(nu); for(let i=0;i<nu;i++){ const p=pos(S,(i+.5)*S.du,0,S.lw/2),g=H(p[0],p[2])-p[1]; let top=0,free=0; for(let j=0;j<nv;j++){ let any=false; for(let k=0;k<nw&&!any;k++) any=hp[k*A+j*nu+i]>0; if((j+1)*S.dv<g+.1){ if(any) top=(j+1)*S.dv; continue; } if(any){ if(free>1.75) break; top=(j+1)*S.dv; free=0; } else free+=S.dv; } S.tops[i]=S.lim?Math.min(top,S.lim((i+.5)*S.du,S.lu)):top; } }
  // After a blow: let fall what hangs, throw the pieces, then bring the picture, the obstacles and the cover up to date.
  function work(S,dead,o){ if(S.on&&!S.on.tops) measure(S.on); const q=held(S),fall=[]; for(let c=0;c<q.length;c++) if(S.hp[c]>0&&!q[c]){ S.hp[c]=0; fall.push(c); } const all=dead.concat(fall); if(!all.length&&!S.change) return 0; const vol=S.du*S.dv*S.dw; let flew=0; if(S.deco) for(const c of all){ const l=S.deco.get(c); if(l){ hide(l); flew+=l.length; S.deco.delete(c); } }
    if(all.length){ S.shed=(S.shed||0)+all.length*vol; const A=S.nu*S.nv,w=(S.r.bulk*vol); const seenAt=new Map(); for(const c of all){ const i=c%S.nu,k=c/A|0,key=(i>>1)+k*99; seenAt.set(key,(seenAt.get(key)||0)+1); } for(const[key,n]of seenAt){ const i=(key%99)*2+1,k=key/99|0,p=pos(S,Math.min(S.lu,i*S.du),0,(k+.5)*S.dw),out=o.to?1.1*rnd(.3,1):0,sd=S.part?rnd(-1,1):Math.sign((k+.5)*S.dw-S.lw/2)||pick([1,-1]); HEAP.pour(p[0]+S.W.x*sd*(.6+S.lw*.3)+(o.dx||0)*out,p[2]+S.W.z*sd*(.6+S.lw*.3)+(o.dz||0)*out,n*w,1.1+Math.min(1.6,n*w*.15),KIND[S.r.bit]||1); }
      if(ownWork(S.x,S.z)) price(all.length*vol,o,S.x,S.z); }
    S.change=false; S.stale=true; S.late=o; todo.add(S); S.fell=fall.length; if(all.length) RUBBLE.burst(S,dead,fall,o,flew); if(fall.length) crush(S,fall,o); return all.length; }
  const KIND={stone:1,brick:2,earth:3,wood:4,plaster:5,slate:6,straw:7}; let todo=new Set();
  // The dear part of a change, once per wall however many blows it took in this step
  function refresh(){ if(!todo.size) return; const t0=performance.now(); let roofs=[]; for(const S of todo){ todo.delete(S); if(!S.bare){ S.bare=true; hide(S.base); } measure(S); if(S.part) for(const R2 of S.part.parts) if(R2.on===S) roofs.push(R2); RUBBLE.skin(S); solids(S); restamp(S.x,S.z,S.rad); if(S.line) way(S); if(performance.now()-t0>2.5) break; } HEAP.flow(); for(const R2 of roofs) if(R2.hp) work(R2,[],{}); }
  // Drums for men to walk round, one a column, and boxes for bodies and stones to strike
  function solids(S){ if(Math.abs(S.V.y)<.9) return; const{nu,nv,nw}=S,A=nu*nv; S.drums??=Array.from({length:nu},(_,i)=>{ const p=pos(S,(i+.5)*S.du,0,S.lw/2),b={x:p[0],z:p[2],r:Math.max(S.du*.6,S.lw/2),top:-99,own:S}; putOb(b); return b; }); for(let i=0;i<nu;i++) S.drums[i].top=S.tops[i]>.05?pos(S,0,S.tops[i],0)[1]:-99;
    if(Math.hypot(S.x-camera.position.x,S.z-camera.position.z)>110) return; for(const c of S.cos||[]) RAG.unsolid(c); S.cos=[]; const runs=[]; for(let i=0;i<nu;i++){ let j=0; while(j<nv){ const on=()=>{ for(let k=0;k<nw;k++) if(S.hp[k*A+j*nu+i]>0) return true; return false; }; while(j<nv&&!on()) j++; const a=j; while(j<nv&&on()) j++; if(j>a){ const l=runs.find(r=>r[1]===i&&r[2]===a&&r[3]===j); if(l) l[1]=i+1; else runs.push([i,i+1,a,j]); } } } for(const[a,b,c,d]of runs){ const p=pos(S,(a+b)/2*S.du,(c+d)/2*S.dv,S.lw/2),q={k:'box',x:p[0],y:p[1],z:p[2],x2:(b-a)*S.du/2,y2:(d-c)*S.dv/2,z2:S.lw/2,ry:Math.atan2(-S.U.z,S.U.x)}; RAG.solid(q); S.cos.push(q); } }

  /* ---- blows ---- */
  // rule: a blast of reach R (metres of brick) at a point. o: dx,dz where it came from, p: fired by you
  function blast(x,y,z,R,o={}){ let n=0; const far=Math.max(3.5,R*4); for(const S of about(x,z,far)){ if(S.k==='house'){ const e=Math.hypot(Math.max(0,Math.hypot(S.x-x,S.z-z)-S.rad*.8),Math.max(0,y-S.y-S.h)); if(!S.parts&&e<R*S.r.soft*1.3&&y<S.y+S.h+R*2) for(const q of open(S)) n+=burstWall(q,x,y,z,R,o); } else if(S.k==='wall') n+=burstWall(S,x,y,z,R,o); else n+=burstThing(S,x,y,z,R,o); }
    const g=H(x,z); if(y<g+1.2&&R>.34){ const v=HEAP.dig(x,z,R*1.15*STUFF.earth.soft/.7); if(v>.12){ HEAP.pour(x+(o.dx||0)*1.4,z+(o.dz||0)*1.4,v*.35,R*2.2,3); HEAP.flow(.6); RUBBLE.fountain(x,g,z,R,v); sag(x,z,R*2+1.5,o); n++; } } return n; }
  function burstWall(S,x,y,z,R,o){ const r=R*S.r.soft,l=loc(S,x,y,z),ex=Math.max(0,-l[0],l[0]-S.lu),ey=Math.max(0,-l[1],l[1]-S.lv),ez=Math.max(0,-l[2],l[2]-S.lw); if(ex*ex+ey*ey+ez*ez>(1.6*r)**2) return 0; wake(S); const{nu,nv,nw,hp}=S,A=nu*nv,dead=[]; const a=clamp((l[0]-1.6*r)/S.du|0,0,nu-1),b=clamp((l[0]+1.6*r)/S.du|0,0,nu-1),c=clamp((l[1]-1.6*r)/S.dv|0,0,nv-1),d=clamp((l[1]+1.6*r)/S.dv|0,0,nv-1); let best=-1,bd=1e9,through=false;
    for(let k=0;k<nw;k++) for(let j=c;j<=d;j++) for(let i=a;i<=b;i++){ const q=k*A+j*nu+i; if(hp[q]<=0) continue; const e=Math.hypot((i+.5)*S.du-l[0],(j+.5)*S.dv-l[1],Math.max(0,Math.abs((k+.5)*S.dw-l[2])-S.dw/2)); if(e<bd){ bd=e; best=q; } const w=woundOf(e,r)*(1+.45*Math.sin(q*12.9+S.seed)); if(w>0&&(hp[q]-=w)<=0){ dead.push(q); if(k===(l[2]>S.lw/2?0:nw-1)) through=true; } }
    if(!dead.length&&best>=0){ hp[best]-=clamp(r/(Math.max(S.du,S.dv)*.7),0,1); if(hp[best]<=0) dead.push(best); } S.change=true; const n=work(S,dead,{...o,x,y,z,R}); if(n&&through&&S.r.spall) splinters(S,x,y,z,l[2]>S.lw/2?-1:1,R,o); if(n&&Math.random()<S.r.burn&&R>.3) burn(x,y,z,S); return n; }
  function burstThing(I,x,y,z,R,o){ if(I.dead||I.hid) return 0; const r=R*I.r.soft+.2,d=Math.hypot(Math.max(0,Math.hypot(I.x-x,I.z-z)-I.rad),Math.max(0,y-I.y-I.h,I.y-y)); const w=woundOf(d,r); if(w<=0) return 0; I.hp-=w; if(I.hp>0) return 0; fell(I,{...o,x,y,z,R}); if(Math.random()<I.r.burn*.35) burn(I.x,I.y+.3,I.z); return 1; }
  function fell(I,o){ if(I.dead||I.hid) return; I.keep=I.keep||[]; const k=[]; if(!I.t.fall&&I.inst){ const[m,i]=I.inst; m.setMatrixAt(i,m4.makeScale(0,0,0)); m.instanceMatrix.needsUpdate=true; } hide(I.base,k); if(!I.keep.length) I.keep=k; I.dead=true; I.at=time; for(const q of I.obs) gone(q); if(I.obs.length) restamp(I.x,I.z,I.rad+.3); if(I.t.heap){ HEAP.pour(I.x+(o.dx||0)*.5,I.z+(o.dz||0)*.5,I.t.heap,.9,I.kind==='rock'?1:3); HEAP.flow(.6); } RUBBLE.thing(I,o); if(I.mend) jobs.push(I); if(ownWork(I.x,I.z)&&I.obs.length) price(.3,o,I.x,I.z); }
  // Whatever stood on a bank that is no longer there comes down with it
  function sag(x,z,r,o){ timers.push({t:.12,f:()=>{ for(const I of about(x,z,r)) if(I.k==='thing'&&!I.dead&&!I.hid&&I.g0-H(I.x,I.z)>.3) fell(I,o); }}); }
  // rule: stone and splinters driven out of the far side
  function splinters(S,x,y,z,s,R,o){ const wx=S.W.x*s,wz=S.W.z*s,far=2+R*2.4; let n=0; for(const q of men){ if(!hittable(q)||!q.side&&!OWN.on()&&o.p) continue; const ex=q.x-x,ez=q.z-z,a=ex*wx+ez*wz,b=Math.abs(ex*wz-ez*wx); if(a<-.2||a>far||b>.7+a*.55||Math.abs(q.y+1-y)>2.4||n>9) continue; if(Math.random()<S.r.spall*(.75-.55*a/far)){ n++; hurt(q,2,o.p?{p:1,v:[wx*rnd(3,7),rnd(2,4),wz*rnd(3,7)]}:{v:[wx*rnd(2,5),rnd(1,3),wz*rnd(2,5)]}); } else { q.nv-=.12; q.flinch=1; } } }
  // rule: men under a fall, and men who stood on it
  function crush(S,fall,o){ const A=S.nu*S.nv,mid=pos(S,S.lu/2,0,S.lw/2); let lo=1e9,hi=0,a=1e9,b=-1e9; for(const c of fall){ const j=(c%A)/S.nu|0,i=c%S.nu; lo=Math.min(lo,j); hi=Math.max(hi,j); a=Math.min(a,i); b=Math.max(b,i); } const m=fall.length*S.du*S.dv*S.dw,h=lo*S.dv; if(m<.25) return; const U0=a*S.du-.4,U1=(b+1)*S.du+.4; timers.push({t:Math.sqrt(Math.max(0,h-1.5)/5.5)+.08,f:()=>{ let n=0; for(const q of men){ if(!hittable(q)||Math.hypot(q.x-S.x,q.z-S.z)>S.rad+2.5||n>24||!q.side&&!OWN.on()&&o.p) continue; const l=loc(S,q.x,q.y,q.z); if(l[0]<U0||l[0]>U1||(S.on?Math.hypot(q.x-S.x,q.z-S.z)>S.rad*.7:l[2]<-1.2||l[2]>S.lw+1.2)) continue; if(Math.random()<Math.min(.8,.15+m*.12)){ n++; hurt(q,3,{p:o.p?1:undefined,v:[rnd(-2,2)+(o.dx||0)*2,rnd(0,2),rnd(-2,2)+(o.dz||0)*2]}); } } if(K?.eye&&P.alive){ const l=loc(S,P.x,P.y,P.z); if(l[0]>U0&&l[0]<U1&&l[2]>-.9&&l[2]<S.lw+.9) damage(Math.min(70,10+m*14),{x:S.x,z:S.z}); } }});
    const up=(hi+1)*S.dv+S.O.y; for(const q of men) if(hittable(q)&&(q.up||0)>1&&Math.abs(q.y-up)<1.2&&Math.hypot(q.x-S.x,q.z-S.z)<S.rad+.5){ const l=loc(S,q.x,q.y,q.z); if(l[0]>U0&&l[0]<U1&&l[2]>-.6&&l[2]<S.lw+.6) hurt(q,2,{p:o.p?1:undefined,v:[rnd(-2,2),.5,rnd(-2,2)]}); } }
  // Your own side's cover, gone by your hand: those who stood behind it take it to heart, and it costs points
  function price(v,o,x,z){ if(!o.p||mode!=='play') return; lost+=v; stats.broke=(stats.broke||0)+v; for(const s of men) if(!s.side&&live(s)){ const d=Math.hypot(s.x-x,s.z-z); if(d<22) s.nv-=.05*Math.min(2,v)*(1-d/22)*(1.3-s.disc); } }
  const ownWork=(x,z)=>{ const k=T.kind; return k==='landwall'?z<20:k==='breeds'?z<20:k==='redoubt'?z>0&&z<16:k==='valley'?z<22:k==='pass'?z<0:false; };

  /* ---- bullets ---- */
  // First thing a straight line meets. Returns {t,b} with b the drum, thing or wall, and for walls the cell c.
  function ray(o,d,max){ let t=max,b=null,c=-1; for(const S of walls){ const ex=S.x-o.x,ey=S.y-o.y,ez=S.z-o.z,a=ex*d.x+ey*d.y+ez*d.z; if(a<-S.big||a-S.big>t||ex*ex+ey*ey+ez*ez-a*a>S.big*S.big) continue; const p=loc(S,o.x,o.y,o.z),q=[d.x*S.U.x+d.y*S.U.y+d.z*S.U.z,d.x*S.V.x+d.y*S.V.y+d.z*S.V.z,d.x*S.W.x+d.y*S.W.y+d.z*S.W.z],l=[S.lu,S.lv,S.lw]; let t0=.05,t1=t; for(let i=0;i<3&&t0<t1;i++){ if(Math.abs(q[i])<1e-6){ if(p[i]<0||p[i]>l[i]) t1=-1; continue; } let u=-p[i]/q[i],v=(l[i]-p[i])/q[i]; if(u>v) [u,v]=[v,u]; t0=Math.max(t0,u); t1=Math.min(t1,v); } if(t0>=t1) continue; if(!S.hp){ if(S.lim){ continue; } t=t0; b=S; c=-1; continue; }
      const st=Math.min(S.du,S.dv,S.dw)*.35; for(let s=t0+.01;s<t1;s+=st){ const i=(p[0]+q[0]*s)/S.du|0,j=(p[1]+q[1]*s)/S.dv|0,k=(p[2]+q[2]*s)/S.dw|0; if(i<0||j<0||k<0||i>=S.nu||j>=S.nv||k>=S.nw) continue; const e=k*S.nu*S.nv+j*S.nu+i; if(S.hp[e]>0&&!(S.lim&&p[1]+q[1]*s>S.lim(p[0]+q[0]*s,S.lu))){ t=s; b=S; c=e; break; } } } return {t,b,c}; }
  // rule: rounds of energy E strike. Returns how far the round gets, and what it struck last.
  function round(o,d,max,E){ let at=0,L=max,hit=null,left=1; const from=o.clone(); for(let n=0;n<4;n++){ const w=raySolid(from,d,max-at); at+=w.t; if(!w.b||at>=max){ L=max; hit=null; break; } const S=w.b.own&&w.b.own.k!=='wall'?w.b.own:w.b,e=V(o.x+d.x*at,o.y+d.y*at,o.z+d.z*at),r=S.r||STUFF[w.b.k==='rock'?'stone':'plank'],earth=S.kind==='cask'||S.kind==='gabion'||S.kind==='bag'; hit={b:w.b,kind:look2(r,S)}; L=at; let thick=S.k==='wall'?S.lw:S.k==='house'?.2:S.rad?S.rad*(earth?9:1):1;
      if(S.k==='house'){ if(E>=2||Math.random()<.2||S.parts){ open(S); for(const q of S.parts) work(q,[],{}); } } else if(S.k==='wall'&&r.shot*E*9>Math.random()){ wake(S); const c=w.c>=0?w.c:(()=>{ const l=loc(S,e.x,e.y,e.z); return clamp(l[2]/S.dw|0,0,S.nw-1)*S.nu*S.nv+clamp(l[1]/S.dv|0,0,S.nv-1)*S.nu+clamp(l[0]/S.du|0,0,S.nu-1); })(); S.hp[c]-=Math.max(r.shot*E,1/9); const was=S.change; if(S.hp[c]<=0) work(S,[c],{dx:d.x,dz:d.z,x:e.x,y:e.y,z:e.z,p:1,R:.1}); else S.change=was; } else if(S.k==='thing'&&!S.t.heap){ S.hp-=r.shot*E; if(S.hp<=0) fell(S,{dx:d.x,dz:d.z,x:e.x,y:e.y,z:e.z,p:1,R:.1}); } else if(S.k==='thing'){ S.hp-=r.shot*E*.4; if(S.hp<=0) fell(S,{dx:d.x,dz:d.z,x:e.x,y:e.y,z:e.z,p:1,R:.1}); }
      RUBBLE.pit(e,d,S,r,E); if(r.pass*E*left<thick) break; left*=.55; strike(hit.kind,e.x,e.y,e.z,d); from.copy(e).addScaledVector(d,thick+.12); at+=thick+.12; } return {t:L,b:hit&&hit.b,kind:hit&&hit.kind,left}; }
  const look2=(r,S)=>S.kind==='gabion'||S.kind==='bag'||r===STUFF.earth?'earth':r===STUFF.plank||r===STUFF.board||r===STUFF.straw?'wood':'rock';

  /* ---- a tank drives into it ---- */
  let stuck=0; function drive(dt){ if(kitId!=='tank'||!P.alive) return; const v=P.sp||0,s=Math.sin(P.body),c=Math.cos(P.body),f=v<0?-1:1,dir={dx:s*f,dz:c*f,p:1}; if(stuck>0){ stuck-=dt; P.sp*=Math.exp(-dt*5); } if(Math.abs(v)<.25) return; const fx=P.x+s*2*f,fz=P.z+c*2*f; for(const S of about(fx,fz,4.6)){
      if(S.k==='thing'){ if(S.dead||S.hid) continue; const a=(S.x-P.x)*s+(S.z-P.z)*c,b=(S.x-P.x)*c-(S.z-P.z)*s; if(Math.abs(b)<1.8+Math.min(S.rad,1)*.7&&Math.abs(a)<3.9+Math.min(S.rad,.8)){ P.sp*=1-S.t.push; fell(S,{...dir,x:P.x,y:P.y+.6,z:P.z,R:.5,push:1}); } }
      else if(S.k==='house'){ if(S.parts) continue; const a=Math.hypot(Math.max(0,Math.abs(S.x-P.x)),Math.abs(S.z-P.z)); if(a<S.rad+3.2){ const m=S.M.elements; for(const e of[-1.7,0,1.7]){ const x=P.x+s*4*f+c*e-S.x,z=P.z+c*4*f-s*e-S.z,u=x*m[0]+z*m[2],w=x*m[8]+z*m[10]; if(Math.abs(u)<S.o.w/2+.2&&Math.abs(w)<S.o.d/2+.2){ open(S); for(const q of S.parts) work(q,[],{}); break; } } } }
      else ram(S,s,c,f,dir); } }
  // rule: cells in the path of the hull go if the wall is no thicker than a tank can push. Otherwise it stops there.
  function ram(S,s,c,f,dir){ if(Math.abs(S.V.y)<.9) return; const lim=S.r.ram,thick=S.lw,low=S.lv-1; if(S.hp&&!S.tops) measure(S); let hit=false; const dead=[]; for(let e=-1.7;e<=1.7;e+=.42) for(const a of[3.9,3.1,2.2,1,-1,-2.5,-3.7]){ const x=P.x+s*a*f+c*e,z=P.z+c*a*f-s*e,l=loc(S,x,P.y+.4,z); if(l[0]<0||l[0]>S.lu||l[2]<-.1||l[2]>S.lw+.1) continue; const i=clamp(l[0]/S.du|0,0,S.nu-1),top=(S.hp?S.tops[i]:S.lv)-l[1]; if(top<.1) continue; if(lim<thick){ if(top>1.3){ if(a>0){ P.x-=s*f*.12; P.z-=c*f*.12; P.sp*=.6; } return; } continue; } hit=true; wake(S); const A=S.nu*S.nv; for(let j=0;j<S.nv;j++) if((j+.5)*S.dv>l[1]-.25&&(j+.5)*S.dv<l[1]+2.1) for(let k=0;k<S.nw;k++){ const q=k*A+j*S.nu+i; if(S.hp[q]>0){ S.hp[q]=0; dead.push(q); } } }
    if(hit&&dead.length){ const m=dead.length*S.du*S.dv*S.dw; P.sp*=Math.max(.35,1-m*(S.r.spall>.9?.35:.18)); if(S.part) stuck=Math.max(stuck,.35); shake=Math.min(1,shake+.25); work(S,dead,{...dir,x:P.x+s*3.5*f,y:P.y+1,z:P.z+c*3.5*f,R:.7,push:1}); } }

  /* ---- fire ---- */
  function burn(x,y,z,S){ if(fires.length>=(gfx==='high'?14:gfx==='medium'?8:4)||SKIES[battle.sky].rain&&Math.random()<.7) return; fires.push({x,y,z,t:S?rnd(40,80):rnd(12,25),s:S?1:.5,S,n:rnd(2,4)}); }
  function flames(dt){ for(let i=fires.length-1;i>=0;i--){ const f=fires[i]; f.t-=dt; if(f.t<0){ fires.splice(i,1); continue; } const d=Math.hypot(f.x-camera.position.x,f.z-camera.position.z),k=Math.min(1,f.t/5)*f.s; if(d<150&&Math.random()<dt*(d<50?26:12)) puff(f.x+rnd(-.5,.5)*k,f.y+rnd(-.1,.4),f.z+rnd(-.5,.5)*k,rnd(-.3,.3),rnd(1.4,2.6),rnd(-.3,.3),{c:[7,2.2,.35],s:rnd(.5,1)*k,gr:-.5,l:rnd(.3,.65),a:.85,cool:2.5,k:.6}); if(d<220&&Math.random()<dt*5) puff(f.x,f.y+1,f.z,rnd(.2,1),rnd(1.6,2.6),rnd(-.4,.4),{c:[.07,.065,.06],s:1*k,gr:1.3*k,l:rnd(3,5),a:.4,k:.2});
      if(f.S&&(f.n-=dt)<0){ f.n=rnd(1.5,3.5); const S=f.S,L=[]; if(!S.hp) continue; const l=loc(S,f.x,f.y,f.z),i=clamp(l[0]/S.du|0,0,S.nu-1),j=clamp(l[1]/S.dv|0,0,S.nv-1); for(let q=0;q<5;q++){ const a=clamp(i+(rnd(-3,3)|0),0,S.nu-1),b=clamp(j+(rnd(-1,4)|0),0,S.nv-1),c=b*S.nu+a; if(S.hp[c]>0&&(S.hp[c]-=.5)<=0) L.push(c); } if(L.length){ work(S,L,{x:f.x,y:f.y,z:f.z,R:.1,soft:1}); const p=pos(S,(L[0]%S.nu+.5)*S.du,(((L[0]/S.nu)|0)%S.nv+.5)*S.dv,S.lw/2); if(Math.random()<.7){ f.x=p[0]; f.y=p[1]; f.z=p[2]; } if(Math.random()<.25&&S.part) burn(...p,pick(S.part.parts)); } } } }

  /* ---- ways through ---- */
  // A wall line nobody can climb, with its gaps. A new gap is offered to companies of both sides.
  const line=(z,x0,x1,gaps)=>{ lines.push({z,x0,x1,gaps:gaps.map(([a,b])=>({a,b,x:(a+b)/2,w:(b-a)/2,old:1}))}); };
  function way(S){ const L=S.line&&lines[0]; if(!L) return; L.walls??=walls.filter(w=>w.line).sort((a,b)=>a.x-b.x); let a=null,b=0,i0=L.walls.indexOf(S); const from=Math.max(0,i0-7),to=Math.min(L.walls.length-1,i0+7);
    const shut=()=>{ if(a!==null&&b-a>=2) opened(L,a,b); a=null; },col=(x0,x1,top)=>{ const x=(x0+x1)/2,y=Math.max(H(x,S.z+2),H(x,S.z-2)); if(top-y<1.25){ if(a===null||x0>b+1.1){ shut(); a=x0; } b=x1; } else shut(); };
    for(let i=from;i<=to;i++){ const w=L.walls[i],x0=w.x-w.lu/2; if(!w.hp||!w.tops) col(x0,x0+w.lu,w.O.y+w.lv); else { const f=w.U.x>0; for(let c=0;c<w.nu;c++) col(x0+c*w.du,x0+(c+1)*w.du,w.O.y+w.tops[f?c:w.nu-1-c]); } } shut(); }
  function opened(L,a,b){ const old=L.gaps.find(g=>g.old&&a<g.b+1.1&&b>g.a-1.1); if(old){ old.a=Math.min(old.a,a); old.b=Math.max(old.b,b); return; } let g=L.gaps.find(g=>!g.old&&a<g.b+1.5&&b>g.a-1.5); if(g){ g.a=Math.min(g.a,a); g.b=Math.max(g.b,b); g.x=(g.a+g.b)/2; g.w=(g.b-g.a)/2; } else { g={a,b,x:(a+b)/2,w:(b-a)/2,t:time}; L.gaps.push(g); guard(g,L); } }
  // The nearest company of yours that is free goes to stand behind a new gap
  function guard(g,L){ if(T.kind!=='landwall') return; let b=null,bd=1e9; for(const o of HOT[0]){ if(o.con||o.posted) continue; const d=Math.hypot(o.x-g.x,o.z-L.z)+(o.res===true?0:18); if(d<bd){ bd=d; b=o; } } if(b&&bd<110){ b.posted=g; b.res=2; b.hx=g.x; b.hz=L.z-9; b.hh=0; b.free=true; b.over=true; } }
  // rule: where a company should steer instead of straight at its foe. Null when the straight way is open.
  function route(g,tx,tz){ const L=lines[0]; if(!L||L.gaps.length<2){ return null; } if((g.z-L.z)*(tz-L.z)>=0){ if(g.way&&Math.abs(g.z-L.z)>9){ g.way=null; } return null; } if(g.way){ g.wayT=(g.wayT||0)+.25; } if(!g.way||g.wayT>14){ g.wayT=0; let b=null,bc=1e9; for(const e of L.gaps){ const x=clamp(g.x,e.a,e.b); let c=Math.abs(g.x-x)+Math.abs(tx-clamp(tx,e.a,e.b)); const room=Math.max(1,e.w*2/32); let n=0; for(const o of HOT[g.side]) if(o!==g&&(o.way===e||e.old&&Math.abs(o.x)<e.b&&o.con)) n++; c+=n/room*16; if(c<bc){ bc=c; b=e; } } g.way=b; } const e=g.way; if(!e||e.old) return null; g.over=true; const s=Math.sign(g.z-L.z); return Math.abs(g.x-e.x)>3+e.w*.5?{x:e.x,z:L.z+s*Math.max(9,Math.abs(g.z-L.z)*.6)}:{x:e.x,z:L.z-s*11}; }
  // Men of a company on its way through keep to the gap while they are near the wall
  const narrow=(g,o)=>{ const L=lines[0],e=g.way; if(L&&e&&!e.old&&Math.abs(o.z-L.z)<7) o.x=clamp(o.x,e.a+.6,e.b-.6); return o; };
  // The siege guns know what they are for. A spot on the wall beside the gap, or null.
  function target(){ if(T.kind!=='landwall') return null; const L=walls.filter(S=>S.line&&Math.abs(S.x)<74&&(!S.hp||S.tops&&Math.max(...S.tops)>2.5)); if(!L.length) return null; const S=pick(L); return pos(S,rnd(S.lu),S.hp?Math.max(...S.tops)*rnd(.5,.9):S.lv*rnd(.55,.95),S.lw/2); }

  /* ---- mending, as they did each night in 1453 ---- */
  // A lost cask or beam goes back, and a fallen stretch of wall is closed with the spare ones, when no enemy is near and a man is.
  function mend(dt){ if(!T.L?.mends||(mendT-=dt)>0||army[0].broke) return; mendT=1.4; const calm=(x,z)=>{ let own=0; for(const s of men){ if(!live(s)) continue; const d=(s.x-x)**2+(s.z-z)**2; if(s.side&&d<290) return 0; if(!s.side&&d<110) own++; } return own; }; for(let n=0;n<Math.min(6,jobs.length);n++){ const I=jobs.shift(); if(time-I.at<15||!calm(I.x,I.z)){ jobs.push(I); continue; } const y=H(I.x,I.z); unhide(I.keep,0,y-I.g0,0); show(I,y-I.g0); return; }
    for(const g of lines[0]?.gaps||[]) if(!g.old&&time-g.t>18&&spare.length&&g.n!==0){ g.n??=Math.ceil(g.w*2/.85); const x=g.a+(g.n-.5)*(g.b-g.a)/Math.ceil(g.w*2/.85),z=lines[0].z-.4; if(!calm(x,z)) continue; g.n--; mendT=2.6; const I=spare.pop(),y=H(x,z); I.hid=false; unhide(I.keep,x-I.x,y-I.g0,z-I.z); I.x=x; I.z=z; for(const q of I.obs){ q.x=x; q.z=z; } file(I); show(I,y-I.g0); return; } }
  function show(I,dy){ I.dead=false; I.hp=I.t.hp; I.y+=dy; for(const q of I.obs){ q.y+=dy; q.dead=false; q.ob=null; RAG.solid(q); putOb(q.ob={x:q.x,z:q.z,r:q.r,top:q.y+q.h/2,own:I}); } I.g0+=dy; for(const k of I.keep) for(let i=1;i<k[2].length;i+=3) k[2][i]+=dy; stamp(I); for(let i=0;i<4;i++) puff(I.x+rnd(-.3,.3),I.y+rnd(.1,.8),I.z+rnd(-.3,.3),0,.3,0,{c:DUST(),s:.3,gr:.7,l:.8,a:.35}); Snd.strike('wood',I.x,I.z); }
  const store2=I=>{ I.hid=true; I.keep=[]; hide(I.base,I.keep); for(const q of I.obs) gone(q); spare.push(I); };

  const settled=(x,z,r)=>{ RUBBLE.settled(x,z,r); const L=[...about(x,z,r)].filter(S=>S.k==='wall'&&S.hp); for(const S of L) measure(S); restamp(x,z,r); for(const S of L){ solidsTop(S); if(S.line) way(S); } },solidsTop=S=>{ if(S.drums) for(let i=0;i<S.nu;i++) S.drums[i].top=S.tops[i]>.05?pos(S,0,S.tops[i],0)[1]:-99; };
  // The browser runs code slowly until it has seen it at work. Breaks a wall nobody sees while loading, then sweeps up.
  let hot=false; function rehearse(){ RUBBLE.meshes(); if(hot) return; hot=true; const M=new Kit(); for(const m of['wall','brick','stone','board']){ M.at(140,H(140,140)-30,140); const keep=walls.length,S=wall(M,null,null,{m,x0:-3,x1:3,y0:0,y1:6,z0:-.7,z1:.7,cell:.5}); walls.length=keep; for(const[k,L]of grid) grid.set(k,L.filter(o=>o!==S)); S.hp=new Float32Array(S.nu*S.nv*S.nw).fill(1); for(let n=0;n<14;n++){ for(let i=0;i<9;i++) S.hp[Math.random()*S.hp.length|0]=0; held(S); measure(S); RUBBLE.skin(S); ray(V(140,-20,120),V(0,0,1),40); } RUBBLE.unskin(S); HEAP.pour(141,141,5,2,1); HEAP.flow(); for(let n=0;n<30;n++){ HEAP.step(.05); RUBBLE.step(.05); } } HEAP.reset(); RUBBLE.sweep(); }
  function step(dt){ drive(dt); HEAP.step(dt); refresh(); flames(dt); mend(dt); RUBBLE.step(dt); }
  return {rehearse,reset,snap,wall,thing,house,open,done,blast,ray,round,drive,step,line,route,narrow,target,settled,stash:store2,fell,pos,loc,about,held,work,burn,meshes:(k,m)=>{ meshes[k]=m; },get walls(){ return walls; },get things(){ return things; },get houses(){ return houses; },get lines(){ return lines; },get fires(){ return fires; },get jobs(){ return jobs; },get spare(){ return spare; },get todo(){ return todo; }}; })();
