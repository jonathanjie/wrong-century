// War elephants. Each is one animal with a body that can be hit in the right or the wrong place, and real people on its back:
// a driver (mahout) on the neck, a spearman and an archer in the tower. All of them move by the same rules near and far; there are never many.
//
// What the rules rest on:
// - A bullet that reaches the brain drops an elephant where it stands, but the brain is small and sits behind a hand's breadth or more of bone and
//   tusk root. Heart and lungs kill too, after it has run on for a while. An elephant cannot walk on three legs.
// - Ancient writers say again and again that a wounded or driverless elephant trampled whoever was nearest, often its own side: Panormus
//   (Polybius 1.40), and Pyrrhus's own elephants at Beneventum, five years after Heraclea (Plutarch, Pyrrhus 25). At Heraclea itself one wounded elephant threw the others into confusion and stopped the pursuit (Zonaras 8.3).
// - Livy (27.49) gives the drivers a chisel and mallet to kill a beast that had turned, and says Hasdrubal, who died at the Metaurus in 207 BC, was the first
//   to order it. No battle here is late enough, so no driver here has one.
const BEAST=(()=>{
  /* ---- plain data ---- */
  const B={
    walk:1.7,charge:5.3,panic:6.1,tired:2.1,from:36,      // metres a second; distance at which a walk becomes a charge
    deep:w=>w.deep??(w.dmg<2?.5:w.dmg<3?.8:w.dmg<6?1.6:2.2), // metres of flesh and bone a round goes through
    flesh:w=>w.dmg<2?.7:w.dmg<3?1.7:w.dmg*1.4,               // what it takes off the whole animal (42)
    bone:w=>w.dmg<2?.2:w.dmg<3?.4:1,                       // a leg breaks at 1
    bleed:{heart:.05,lung:.017,gut:.0016},                 // share of its blood lost each second, for each hit, times the round's weight
    fear:w=>w.dmg<2?.04:w.dmg<3?.06:.16,
    slip:.07,                                               // share of its own side in its path that a driven elephant at a run does not miss
    wild:.27,nervy:.62,steady:.05,                         // nerve below which it bolts or shows fear; what a driver gives back each second
    crush:{go:[.28,.11],wild:[.5,.24]},                    // chance that a man squarely under it, or at its side, is killed at a full run; the rest are knocked aside
    rotor:[42,.22],                                         // how near the helicopter frightens it, and how much each second right beneath it
    tyres:[15,27],bolts:2 };                                       // seconds it can run wild, and how many times before its driver gives up and takes it off the field
  // Where things are on the standing animal, and which bone carries them: ell = ellipsoid, cap = capsule, disc = flat ear, box.
  const Z=[
    {id:'brain',in:'flesh',b:17,k:'ell',c:[0,2.84,1.86],r:[.13,.12,.15]},
    {id:'heart',in:'flesh',b:16,k:'ell',c:[0,1.88,.62],r:[.3,.28,.34]},
    {id:'lung',in:'flesh',b:16,k:'ell',c:[0,2.3,.32],r:[.62,.48,.66]},
    {id:'skull',b:17,k:'ell',c:[0,2.84,1.95],r:[.53,.62,.58]},{id:'neck',b:17,k:'ell',c:[0,2.62,1.35],r:[.58,.74,.5]},
    {id:'body',b:16,k:'ell',c:[0,2.33,-.6],r:[1.02,.98,1.5]},{id:'body',b:16,k:'ell',c:[0,2.28,.6],r:[.94,.95,.8]},
    {id:'trunk',b:0,k:'cap',a:[0,2.6,2.36],e:[0,2.1,2.7],r:.24},{id:'trunk',b:1,k:'cap',a:[0,2.1,2.7],e:[0,1.6,2.78],r:.18},{id:'trunk',b:2,k:'cap',a:[0,1.6,2.78],e:[0,1.05,2.72],r:.14},{id:'trunk',b:13,k:'cap',a:[0,1.05,2.72],e:[0,.6,2.68],r:.11},{id:'trunk',b:14,k:'cap',a:[0,.6,2.68],e:[0,.42,3.05],r:.08},
    {id:'tusk',b:17,k:'cap',a:[.25,2.3,2.42],e:[.29,1.7,3.3],r:.06},{id:'tusk',b:17,k:'cap',a:[-.25,2.3,2.42],e:[-.29,1.7,3.3],r:.06},
    {id:'ear',b:3,k:'disc',c:[.74,2.74,1.36],n:[.73,0,.68],r:.62},{id:'ear',b:4,k:'disc',c:[-.74,2.74,1.36],n:[-.73,0,.68],r:.62},
    ...[[.52,.82],[-.52,.82],[.52,-1.28],[-.52,-1.28]].flatMap(([x,z],i)=>[{id:'leg',n:i,b:18+i*2,k:'cap',a:[x,1.9,z],e:[x,.98,z],r:i<2?.33:.38},{id:'leg',n:i,b:19+i*2,k:'cap',a:[x,.98,z],e:[x,.1,z],r:.25}]),
    {id:'tower',b:16,k:'box',c:[0,3.68,-.3],h:[.74,.45,.72]},
    {id:'man',n:0,b:7,k:'cap',a:[0,3.52,1.28],e:[0,3.98,1.3],r:.19},{id:'man',n:0,head:1,b:7,k:'cap',a:[0,4.2,1.31],e:[0,4.28,1.32],r:.12},
    {id:'man',n:1,b:9,k:'cap',a:[-.22,4.2,-.05],e:[-.22,4.72,-.04],r:.19},{id:'man',n:1,head:1,b:9,k:'cap',a:[-.22,4.94,-.01],e:[-.22,5.0,-.01],r:.12},
    {id:'man',n:2,b:12,k:'cap',a:[.28,4.2,-.62],e:[.28,4.72,-.61],r:.19},{id:'man',n:2,head:1,b:12,k:'cap',a:[.28,4.94,-.58],e:[.28,5.0,-.58],r:.12} ];
  const SEAT=[[0,2.5,1.3],[-.22,3.3,-.05],[.28,3.3,-.62]],WHO=['mahout','elecrew','elebow']; // where each rider's feet would be if he stood
  const PI=Math.PI,sm=ease,U0=()=>({trod:[0,0],m:'walk',t:0,blood:1,drain:0,leg:[0,0,0,0],lame:0,men:[1,1,1],dir:null,fx:0,fz:0,side:0,sink:0,over:0,wind:0,v:0,turn:0,bow:rnd(1,4),jav:rnd(2,6),hits:[],ear:0,up:0,head:0,hy:0,tz:0,swing:0,look:0,sway:0,stall:0,ppT:0,mine:false});
  const of=s=>s.b||(s.b=U0());

  /* ---- the pose: a row of bone matrices, like everybody else's ---- */
  // Bones: 16 body, 17 head, 0 1 2 13 14 trunk, 3 4 ears, 5 tail, 18 to 25 legs, 6 7 driver, 8 9 10 spearman, 11 12 archer, 26 his arrow.
  const NB=RAG.NB,W=NB*12,data=RAG.data,ROW0=RAG.BEAST,MAX=RAG.HEDGE-RAG.BEAST; let nextRow=0,dirty=false;
  const M4=()=>new Float64Array(12),root=M4(),head=M4(),tA=M4(),tB=M4(),tC=M4(),loc=M4();
  const mul=(o,a,b)=>{ for(let i=0;i<3;i++){ const r=i*4,x=a[r],y=a[r+1],z=a[r+2],w=a[r+3]; for(let j=0;j<4;j++) tC[r+j]=x*b[j]+y*b[4+j]+z*b[8+j]+(j===3?w:0); } o.set(tC); return o; };
  // turn about a point: rx, then rz, then ry, and a shift
  function rot(o,p,rx,ry,rz,dx=0,dy=0,dz=0){ const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz); o[0]=c*e; o[1]=-c*f*a+d*b; o[2]=c*f*b+d*a; o[4]=f; o[5]=e*a; o[6]=-e*b; o[8]=-d*e; o[9]=d*f*a+c*b; o[10]=-d*f*b+c*a; const[x,y,z]=p; o[3]=x+dx-(o[0]*x+o[1]*y+o[2]*z); o[7]=y+dy-(o[4]*x+o[5]*y+o[6]*z); o[11]=z+dz-(o[8]*x+o[9]*y+o[10]*z); return o; }
  const put=(o,b,m)=>{ data.set(m,o+b*12); },hide=(o,b)=>data.fill(0,o+b*12,o+b*12+12);
  const TR=[[0,[0,2.62,2.32]],[1,[0,2.1,2.7]],[2,[0,1.6,2.78]],[13,[0,1.05,2.72]],[14,[0,.6,2.68]]],HIPS=[[.5,2.2,.82],[-.5,2.2,.82],[.5,2.2,-1.2],[-.5,2.2,-1.2]],KN=.97,STEP=[.25,.75,0,.5];
  const stride=v=>1.9+.34*Math.abs(v);
  function pose(s,o){ const b=of(s),t=time+s.seed*50,go=sm(.05,.6,Math.abs(b.v)),ph=s.ph/2/PI,L=stride(b.v),du=lerp(.72,.52,sm(1,5,Math.abs(b.v))),k=s.sc,fast=sm(2.5,5,Math.abs(b.v)),dead=s.st==='dead',lim=Math.max(...b.leg),li=b.leg.indexOf(lim),F=li<2?1:-1,S=li%2?-1:1,lame=Math.min(1,lim)*(1-b.sink);
    const dip=lame*.16*Math.max(0,Math.sin((ph-STEP[li]+.1)*2*PI))*go,sink=b.sink*1.2,cor=b.m==='lame'?b.sink*.24:0,y=-.05-sink-dip+go*.035*Math.sin(s.ph*2)*(1+fast),rz=go*.03*Math.sin(s.ph)*(1+.6*fast)+(1-go)*.012*Math.sin(t*.7)*(dead?0:1)-S*(dip*.25+cor*.5),rx=go*.02*Math.sin(s.ph*2+1)*(1+fast)+F*(dip*.18+cor);
    rot(root,[0,2.2,-.2],rx,0,rz,go*.06*Math.sin(s.ph),y,0);
    if(b.over>0){ const a=b.over*1.42*b.side,R=1.02; rot(tA,[0,2.3-1.25,0],0,0,-a,a*R,(R-1.17)*b.over,0); mul(root,tA,root); }
    put(o,16,root);
    const wild=s.st==='flee',hp=b.head+go*.05*Math.sin(s.ph*2+.6)+(dead?.28*b.sink:0); rot(tA,[0,2.55,1.25],hp,b.hy,0); mul(head,root,tA); put(o,17,head);
    // trunk: bends forwards and up by b.up, sideways by b.swing, and hangs a little alive otherwise
    { const lay=dead?b.sink*.5:0,idle=(1-b.up)*(dead?0:1); tA.set(head); for(let i=0;i<5;i++){ const u=b.up*(-[.95,.55,.45,.3,.35][i]+.07*Math.sin(t*5+i))+idle*(.05*Math.sin(t*.9-i*.7)+go*.06*Math.sin(s.ph*2-i*.5))-lay*[.1,.3,.5,.4,.2][i],w=b.swing*[.25,.35,.35,.3,.2][i]+idle*.05*Math.sin(t*.6-i*.6); rot(tB,TR[i][1],u,0,w); mul(tA,tA,tB); put(o,TR[i][0],tA); } }
    for(const g of[1,-1]){ const fl=b.ear*.95+(1-b.ear)*(.12+.12*Math.sin(t*1.7+g*.2)*(dead?0:1))+b.ear*.1*Math.sin(t*7); rot(tB,[g*.5,2.74,1.62],0,-g*fl,0); put(o,g>0?3:4,mul(tA,head,tB)); }
    rot(tB,[0,2.68,-1.95],b.ear*.9+.05*Math.sin(t),0,(dead?0:.25)*Math.sin(t*(1.3+2*b.ear))); put(o,5,mul(tA,root,tB));
    for(let i=0;i<4;i++){ const[x,hy,hz]=HIPS[i],u=((ph+STEP[i])%1+1)%1,st=du*L*.5/k; let fz=0,fy=0; if(u<du) fz=1-2*u/du; else { const e=(u-du)/(1-du); fz=-1+2*e*e*(3-2*e); fy=Math.sin(PI*Math.pow(e,.85))*(.2+.2*fast); } fz*=st*go; fy*=go; const hurt1=Math.min(1,b.leg[i]); if(hurt1>.3&&!dead){ fz*=1-.5*hurt1; fy*=1-.4*hurt1; }
      if(b.m==='lame'&&i===li&&!dead){ fz=.45*b.sink*F; fy=.1*b.sink; }
      const ov=b.over,hY=hy+y,ty=fy,tz=hz+fz-b.sink*(1-ov)*(i<2?.55:.3),l1=hy-KN,l2=KN; let dy=ty-hY,dz=tz-hz; if(ov>0){ dy=lerp(dy,-2.05,ov); dz=lerp(dz,i<2?.35:-.3,ov); } const d=clamp(Math.hypot(dy,dz),l1-l2+.06,(l1+l2)*.9995),a0=Math.atan2(dz,dy),c=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),a1=a0-Math.acos(c),kz=Math.sin(a1)*l1,ky=Math.cos(a1)*l1,a2=Math.atan2(Math.sin(a0)*d-kz,Math.cos(a0)*d-ky);
      // the thigh hangs from the body as it leans; the angles are taken from the ground up
      const lean=ov>0?0:-rx,A1=a1-PI+lean*.0; rot(tB,[x,hy,hz],wrap(A1),0,ov>0?0:-rz*.8); rot(tA,[0,2.2,-.2],0,0,0,go*.06*Math.sin(s.ph),y,0); if(ov>0||b.m==='lame'||Math.abs(rx)>.1) tA.set(root); else { const q=root,p=HIPS[i]; tA[3]=q[0]*p[0]+q[1]*p[1]+q[2]*p[2]+q[3]-p[0]; tA[7]=q[4]*p[0]+q[5]*p[1]+q[6]*p[2]+q[7]-p[1]; tA[11]=q[8]*p[0]+q[9]*p[1]+q[10]*p[2]+q[11]-p[2]; }
      mul(tA,tA,tB); put(o,18+i*2,tA); rot(tB,[x,KN,hz],wrap(a2-a1),0,0); mul(tA,tA,tB); put(o,19+i*2,tA); }
    // the people
    for(let i=0;i<3;i++){ const q=SEAT[i],lo=[6,8,11][i],hi=[7,9,12][i]; if(!b.men[i]){ hide(o,lo); hide(o,hi); if(i===1) hide(o,10); if(i===2) hide(o,26); continue; } const sway=go*.07*Math.sin(s.ph+.5+i)*(1+fast),face=i?clamp(b.look,-2.4,2.4):b.hy*.6; rot(tB,q,0,face,0); mul(tA,i?root:head,tB); if(!i) rot(tB,[q[0],q[1]+1,q[2]],wild?-.25+.1*Math.sin(t*6):.06*Math.sin(t*.8),0,sway); else rot(tB,[q[0],q[1]+1,q[2]],.1+.3*fast*Math.abs(Math.sin(t*2+i))*(wild?1:.3),0,sway*1.4); put(o,lo,tA); const up=mul(M4(),tA,tB); put(o,hi,up); if(i===1){ const th=b.jav<.5?-1.9*sm(.5,.25,b.jav)+(b.jav<.12?1.6:0):-.25; rot(tB,[q[0]-.17,q[1]+1.38,q[2]],th,0,0); put(o,10,mul(tB,up,tB)); } if(i===2){ if(b.bow<1.6) put(o,26,up); else hide(o,26); } } }
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function row(s){ const b=of(s); if(b.row===undefined) b.row=ROW0+nextRow++%MAX; if(b.pt!==time||mode!=='play'){ b.pt=time; pose(s,b.row*W); dirty=true; } return b.row; }
  function send(){ if(dirty){ RAG.upload(ROW0,Math.min(MAX,nextRow)); dirty=false; } }
  // Which bone each corner of the model belongs to. gear.js calls this with the sections it built, in order.
  function rig(b,secs){ const TY=[2.62,2.25,1.75,1.2,.75],TB=[17,0,1,2,13,14],HUM=[[0,1,2,3,4,5,6,11,12,13],[[6,7,7,7,7,7,7,7,7,7],[8,9,9,9,9,10,10,10,9,9],[11,12,12,12,12,12,12,12,12,12]]];
    for(let i=0;i<secs.length;i++){ const[n,a]=secs[i],e=secs[i+1]?.[1]??b.p.length/3; for(let v=a;v<e;v++){ const x=b.p[v*3],y=b.p[v*3+1],z=b.p[v*3+2],o=v*3; let r=[16,16,0]; if(n==='skin') r=[16,17,sm(1.02,1.55,z)]; else if(n==='head') r=[17,17,0]; else if(n==='earL'||n==='earR') r=[17,n==='earL'?3:4,sm(.48,.7,Math.abs(x))]; else if(n==='tail') r=[16,5,sm(2.6,2.3,y)];
        else if(n==='trunk'){ let j=0; while(j<5&&y<TY[j]) j++; r=j===0?[17,17,0]:[TB[j-1],TB[j],j<5?sm(TY[j-1],TY[j]-.0,y):1]; if(z>2.8&&y<.6) r=[14,14,0]; }
        else if(n.startsWith('leg')){ const q=18+n[3]*2; r=y>1.5?[16,q,sm(2.45,1.75,y)]:[q,q+1,sm(1.14,.8,y)]; }
        else if(n.startsWith('man')){ if(n[3]==='0'&&y<3.5&&Math.abs(x)>.02) b.p[v*3]=x+Math.sign(x)*.27*sm(3.45,3.1,y); /* a neck is wider than a horse */ const q=HUM[1][+n[3]],m=k=>{ const j=HUM[0].indexOf(k); return k===15?26:j<0?q[0]:q[j]; }; r=[m(b.bw[o]),m(b.bw[o+1]),b.bw[o+2]]; }
        b.bw[o]=r[0]; b.bw[o+1]=r[1]; b.bw[o+2]=r[2]; } } }

  /* ---- what a bullet meets ---- */
  // The ray in the animal's own frame, then in each bone's. Returns every part on its way, nearest first, or null.
  const L0=[0,0,0],D0=[0,0,0],p0=[0,0,0],q0=[0,0,0];
  function trace(s,o,d,max){ const R=4.4,f=(s.x-o.x)*d.x+(s.y+2.4-o.y)*d.y+(s.z-o.z)*d.z; if(f<-R||f-R>max) return null; const ex=s.x-o.x-d.x*f,ey=s.y+2.4-o.y-d.y*f,ez=s.z-o.z-d.z*f; if(ex*ex+ey*ey+ez*ez>R*R) return null;
    const r=row(s)*W,k=s.sc,c=Math.cos(s.yaw),n=Math.sin(s.yaw),x=o.x-s.x,z=o.z-s.z; L0[0]=(x*c-z*n)/k; L0[1]=(o.y-s.y)/k; L0[2]=(x*n+z*c)/k; D0[0]=d.x*c-d.z*n; D0[1]=d.y; D0[2]=d.x*n+d.z*c; const out=[];
    for(const q of Z){ if(q.id==='man'&&!s.b.men[q.n]) continue; const m=r+q.b*12; for(let i=0;i<3;i++){ p0[i]=0; q0[i]=0; for(let j=0;j<3;j++){ p0[i]+=data[m+j*4+i]*(L0[j]-data[m+j*4+3]); q0[i]+=data[m+j*4+i]*D0[j]; } } const h=meet(q,p0,q0); if(h&&h[1]>.2&&h[0]*k<max) out.push({q,t:Math.max(0,h[0])*k,e:h[1]*k,near:h[2],at:[p0[0]+q0[0]*h[0],p0[1]+q0[1]*h[0],p0[2]+q0[2]*h[0]]}); }
    return out.some(h=>!h.q.in)?out.sort((a,b)=>a.t-b.t):null; }
  function meet(q,p,d){ if(q.k==='ell'){ let a=0,b=0,c=-1; for(let i=0;i<3;i++){ const r=q.r[i],x=(p[i]-q.c[i])/r,y=d[i]/r; a+=y*y; b+=x*y; c+=x*x; } const D=b*b-a*c; if(D<0) return null; const s=Math.sqrt(D); return [(-b-s)/a,(-b+s)/a,0]; }
    if(q.k==='box'){ let a=-1e9,b=1e9; for(let i=0;i<3;i++){ const x=p[i]-q.c[i]; if(Math.abs(d[i])<1e-6){ if(Math.abs(x)>q.h[i]) return null; continue; } const u=(-q.h[i]-x)/d[i],v=(q.h[i]-x)/d[i]; a=Math.max(a,Math.min(u,v)); b=Math.min(b,Math.max(u,v)); } return a<b?[a,b,0]:null; }
    if(q.k==='disc'){ const n=q.n,v=n[0]*d[0]+n[1]*d[1]+n[2]*d[2]; if(Math.abs(v)<.05) return null; const t=(n[0]*(q.c[0]-p[0])+n[1]*(q.c[1]-p[1])+n[2]*(q.c[2]-p[2]))/v; return Math.hypot(p[0]+d[0]*t-q.c[0],p[1]+d[1]*t-q.c[1],p[2]+d[2]*t-q.c[2])<q.r?[t,t+.03,0]:null; }
    // capsule, near enough: the closest points of the two lines
    const u=[q.e[0]-q.a[0],q.e[1]-q.a[1],q.e[2]-q.a[2]],w=[p[0]-q.a[0],p[1]-q.a[1],p[2]-q.a[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],b=dot(u,d),c=dot(u,u),e=dot(u,w),f=dot(d,w),D=c-b*b; let y=clamp(D>1e-6?(e-b*f)/D:0,0,1),t=b*y-f; const g=Math.hypot(w[0]+d[0]*t-u[0]*y,w[1]+d[1]*t-u[1]*y,w[2]+d[2]*t-u[2]*y); if(g>q.r) return null; const h=Math.sqrt(q.r*q.r-g*g)/Math.max(.3,Math.sqrt(Math.max(0,1-b*b/c))); return [t-h,t+h,g]; }
  // One round. Goes through ears, planks and people, stops in the beast. Returns what it did: {stop,kind,t,dead,man}.
  function shot(s,L,w,d,o,yours=true){ const b=of(s),deep=B.deep(w),wt=w.dmg/1.6; let pw=1,res={stop:false,kind:'flesh',t:L[0].t,dead:false,man:false};
    const spot=(h,r)=>wound(s,h.q.b,h.at,r,d); b.fx=d.x; b.fz=d.z;
    for(const h of L){ const q=h.q; if(q.in||s.st==='gone') continue; res.t=h.t;
      if(q.id==='tower'){ res.kind='wood'; splash('wood',h,o,d); pw*=.8; if(pw<.3) break; continue; }
      if(q.id==='man'){ if(!b.men[q.n]) continue; res.kind='flesh'; lose(s,q.n,{p:yours?1:0,d,head:q.head}); res.man=true; res.dead=true; pw*=.6; if(w.pen<3) { res.stop=true; break; } continue; }
      if(q.id==='tusk'){ splash('wood',h,o,d); alarm(s,B.fear(w)); pw*=.5; continue; }
      if(q.id==='ear'){ spot(h,.05); alarm(s,B.fear(w)*.7); bleedPuff(h,o,d,.5); continue; }
      // flesh: how far in does it get, and is anything that matters there?
      res.stop=true; spot(h,.045+.02*wt); bleedPuff(h,o,d,1); b.hitT=time; const in_=id=>L.find(z=>z.q.in&&z.q.id===id&&z.t-h.t<deep*pw);
      if(q.id==='leg'){ b.leg[q.n]+=h.near<.12&&deep*pw>.2?B.bone(w):.05*wt; b.drain+=B.bleed.gut*wt; s.hp-=B.flesh(w)*.4; alarm(s,B.fear(w)*1.3); if(b.leg[q.n]>=1) res.dead=shatter(s,{p:yours?1:0}); break; }
      if(in_('brain')){ res.dead=die(s,'brain',{p:yours?1:0}); stats.head+=yours&&s.side?1:0; break; }
      if(in_('heart')) b.drain+=B.bleed.heart*wt; else if(in_('lung')) b.drain+=B.bleed.lung*wt; else b.drain+=B.bleed.gut*wt;
      s.hp-=B.flesh(w)*(q.id==='trunk'?.3:1)*pw; alarm(s,B.fear(w)*(q.id==='trunk'?2.2:q.id==='skull'?1.5:1)); if(s.hp<=0) res.dead=die(s,'worn',{p:yours?1:0}); break; }
    if(yours){ b.mine=true; b.mineT=time; } return res; }
  const splash=(k,h,o,d)=>{ strike(k,o.x+d.x*(h.t-.05),o.y+d.y*(h.t-.05),o.z+d.z*(h.t-.05),d); };
  function bleedPuff(h,o,d,k){ strike('flesh',o.x+d.x*(h.t-.1),o.y+d.y*(h.t-.1),o.z+d.z*(h.t-.1),d); if(opts.blood) for(let i=0;i<3*k;i++) puff(o.x+d.x*(h.t-.1),o.y+d.y*(h.t-.1),o.z+d.z*(h.t-.1),rnd(-1.2,1.2)-d.x*2,rnd(0,1.4),rnd(-1.2,1.2)-d.z*2,{c:[.2,.012,.01],s:rnd(.08,.2),gr:.6,l:rnd(.25,.5),a:.7,g:6}); }
  // Everything that is not your aimed round: blasts, spears, arrows, butts. Called from hurt().
  function harm(s,n,o){ const b=of(s); if(s.st==='dead') return false; if(o&&o.p){ b.mine=true; b.mineT=time; }
    if(o&&o.v){ const l=Math.hypot(o.v[0],o.v[2])||1; b.fx=o.v[0]/l; b.fz=o.v[2]/l; s.hp-=n*2.3; b.drain+=n*.003; alarm(s,.12+n*.05); for(let i=0;i<3;i++) if(b.men[i]&&Math.random()<Math.min(.9,n/(i?11:8))) lose(s,i,{p:o.p,v:o.v}); if(n>7&&Math.random()<.45) b.leg[Math.random()*4|0]+=n/10; const k=b.leg.findIndex(v=>v>=1); if(opts.blood) for(let i=0;i<3;i++) wound(s,16,[-b.fx*0+(Math.random()<.5?-1:1)*rnd(.75,.95),rnd(1.9,2.6),rnd(-1.5,.7)],rnd(.08,.16)); if(s.hp<=0) return die(s,'blast',o); if(k>=0) return shatter(s,o); return false; }
    if(o&&o.dir!==undefined){ b.fx=Math.sin(o.dir); b.fz=Math.cos(o.dir); } if(o&&o.arrow&&Math.random()<.1){ const i=Math.random()*3|0; if(b.men[i]){ lose(s,i,{d:{x:b.fx,z:b.fz}}); return false; } }
    s.hp-=n; b.drain+=.0006*n; alarm(s,.022*n); if(s.hp<=0) return die(s,'worn',o||{}); return false; }

  /* ---- fear ---- */
  function alarm(s,n){ s.nv=Math.max(0,s.nv-n); of(s).jolt=time; }
  // A rider is hit. He becomes a man like any other, falling from where he sat.
  function lose(s,i,o={}){ const b=of(s); if(!b.men[i]) return; b.men[i]=0; const q=off(s,i); q.out=1; q.hp=0; const side=(Math.random()<.5?-1:1)*rnd(1.2,2.4),c=Math.cos(s.yaw),n=Math.sin(s.yaw),v=o.v?[o.v[0]*.8,Math.abs(o.v[1])*.6+1,o.v[2]*.8]:[c*side+(o.d?o.d.x*1.5:0),rnd(.4,1.2),-n*side+(o.d?o.d.z*1.5:0)]; kill(q,{p:o.p,v}); if(o.p&&s.side) stats.kills++,stats.zeal=Math.min(1,stats.zeal+.05); else if(o.p) OWN.felled(q);
    if(!i&&s.st!=='dead'){ alarm(s,.2); if(o.p&&s.side) tell('mahout'); if(s.st!=='flee'&&s.st!=='hurt'){ b.m='lost'; b.t=rnd(3,7); b.dir=s.yaw+rnd(-.8,.8); } } }
  function off(s,i){ const q=SEAT[i],b=of(s),r=row(s)*W+[6,8,11][i]*12,k=s.sc,x=(data[r]*q[0]+data[r+1]*q[1]+data[r+2]*q[2]+data[r+3])*k,y=(data[r+4]*q[0]+data[r+5]*q[1]+data[r+6]*q[2]+data[r+7])*k,z=(data[r+8]*q[0]+data[r+9]*q[1]+data[r+10]*q[2]+data[r+11])*k,c=Math.cos(s.yaw),n=Math.sin(s.yaw),e=soldier(WHO[i],s.side,s.x+x*c+z*n,s.z-x*n+z*c,s.yaw,s.w); e.y=Math.max(H(e.x,e.z),s.y+y+(i?0:.35)); e.st='flee'; e.far=false; men.push(e); return e; }
  // The beast is down: whoever is still up there is thrown, and either lies under it or runs for it.
  function spill(s,o){ const b=of(s); for(let i=0;i<3;i++) if(b.men[i]){ if(Math.random()<.5) lose(s,i,{p:o.p}); else { b.men[i]=0; const q=off(s,i),a=s.yaw+b.side*1.5708; q.out=1; q.x+=Math.sin(a)*1.8; q.z+=Math.cos(a)*1.8; q.y=H(q.x,q.z); q.nv=0; q.lostCo=1; q.flinch=1; q.fh=a+rnd(-.6,.6); } } }
  function shatter(s,o){ const b=of(s); if(s.st==='hurt'||s.st==='dead') return false; b.m='lame'; b.t=rnd(16,40); s.st='hurt'; s.out=1; tally(s,o); b.mine&&s.side&&tell('beast'); trumpet(s); panicOthers(s,.16); timers.push({t:.9,f:()=>{ if(s.st==='hurt') spill(s,o); }}); return true; }
  function die(s,how,o){ const b=of(s); if(s.st==='dead') return false; b.how=how; b.m='down'; b.t=0; b.v0=b.v; b.side=b.side||(Math.random()<.5?-1:1); const was=s.st; kill(s,{p:o&&o.p,hy:2.2}); s.air=false; s.done=false; s.was=was; if(b.mine&&s.side&&was!=='hurt') tell('beast'); panicOthers(s,.14); timers.push({t:how==='brain'?.5:.9,f:()=>spill(s,o||{})}); return true; }
  function panicOthers(s,n){ for(const q of herd) if(q!==s&&live(q)){ const d=Math.hypot(q.x-s.x,q.z-s.z); if(d<34) q.nv-=n*(1-d/40); } }
  function trumpet(s){ const d=Math.hypot(s.x-P.x,s.z-P.z); if(time-(of(s).cry||-9)<2.5) return; s.b.cry=time; wail(d,true,s.x,s.z); }
  function bolt(s){ const b=of(s); if(s.st==='flee') return; s.st='flee'; b.m='wild'; b.wind=rnd(...B.tyres); b.ran=(b.ran||0)+1; b.t=rnd(2.5,5); trumpet(s);
    // mostly straight away from whatever hurt it
    const from=b.fx||b.fz?Math.atan2(b.fx,b.fz):s.yaw+PI; b.dir=from+rnd(-.55,.55); if(!s.ran&&s.side){ s.ran=1; stats.fled++; } if(b.mine&&s.side&&time-(b.mineT||-99)<12){ b.cause=true; tell('ramp'); } panicOthers(s,.18); }

  /* ---- every step ---- */
  let herd=[],herdOf=null,herdN=0;
  function list(){ if(herdOf!==men||herdN>men.length){ herd=[]; herdOf=men; herdN=0; } for(;herdN<men.length;herdN++) if(men[herdN].d.beast) herd.push(men[herdN]); return herd; }
  function step(s,dt){ const b=of(s); list(); s.far=false; if(s.st==='dead'){ fall(s,b,dt); return; }
    s.flinch=Math.max(0,(s.flinch||0)-dt); b.t-=dt; b.blood-=b.drain*dt; if(b.blood<=0){ die(s,'bled',{p:b.mine?1:0}); return; } if(opts.blood&&b.drain>.012&&Math.random()<dt*(2+b.drain*60)){ const a=rnd(-1,1); puff(s.x+rnd(-.7,.7),s.y+1.3,s.z+rnd(-.7,.7),0,-.5,0,{c:[.2,.012,.01],s:.1,gr:.4,l:.5,a:.7,g:7}); if(Math.random()<.3) mark(s.x+a,s.z+rnd(-1,1),rnd(.3,.7),0x2a0303); }
    if(s.st==='hurt'){ b.v=lerp(b.v,0,1-Math.exp(-dt*2.5)); b.sink=Math.min(.62,b.sink+dt*.7); walkOn(s,b,dt); s.ph+=dt*.6; b.up=lerp(b.up,.5+.5*Math.sin(time*1.3+s.seed*9),dt*2); b.ear=lerp(b.ear,1,dt*3); b.hy=.3*Math.sin(time*1.7+s.seed*9); b.head=-.15+.12*Math.sin(time*2.1); b.drain=Math.max(b.drain,.012); if(b.t<0) die(s,'bled',{}); return; }
    // nerve
    if(kitId==='apache'&&mode==='play'){ const l=Math.hypot(P.x-s.x,P.z-s.z,P.y-s.y); if(l<B.rotor[0]){ s.nv-=B.rotor[1]*(1-l/B.rotor[0])*dt; b.jolt=time; b.fx=(s.x-P.x)/(l||1); b.fz=(s.z-P.z)/(l||1); if(s.side){ b.mine=true; b.mineT=time; } } } // it runs from the helicopter
    const own=b.men[0]; if(own&&!(time-(b.jolt||-9)<1)) s.nv=Math.min(1,s.nv+B.steady*dt*(.3+.7*Math.max(0,s.hp/s.d.hp))*b.blood*(s.st==='flee'?.9:1)); if(s.nv<B.wild&&s.st!=='flee') bolt(s); const wild=s.st==='flee';
    b.ear=lerp(b.ear,wild||b.m==='charge'?1:s.nv<B.nervy?.75:0,1-Math.exp(-dt*3)); const upW=wild?(b.wind>3?.75+.25*Math.sin(time*1.1+s.seed*20):0):b.m==='charge'?.45:s.nv<B.nervy?.35+.3*Math.sin(time*.8+s.seed*20):0; b.up=lerp(b.up,Math.max(0,upW)*(b.swing?.4:1),1-Math.exp(-dt*3.5)); b.head=lerp(b.head,wild?-.16:b.m==='charge'?-.02:s.nv<B.nervy?-.1:.03,1-Math.exp(-dt*3));
    b.swT=Math.max(0,(b.swT||0)-dt); b.swing=b.swT>0?Math.sin((1-b.swT/.9)*2*PI)*1.3:0; b.hy=lerp(b.hy,clamp(b.turn*.5,-.4,.4)+b.swing*.25,1-Math.exp(-dt*6));
    let want=0,dir=s.yaw; const wm=b.m;
    if(wild){ b.wind-=dt; if(b.t<0){ b.t=rnd(2,4.5); b.dir+=own?rnd(-.3,.3):rnd(-1.25,1.25); } dir=b.dir; want=b.wind>0?B.panic*(.75+.25*clamp(b.wind/6,0,1)):B.tired; if(own&&b.ran<B.bolts&&b.wind<4&&s.nv>.6&&b.blood>.5){ s.st=s.side||!s.hold?'adv':'hold'; b.m='walk'; b.t=3; if(army[s.side].broke) s.st='flee'; } if((!own||b.ran>=B.bolts)&&b.wind<0){ const e=Math.hypot(s.x,s.z); if(e>1&&b.t<1) b.dir=Math.atan2(s.x,s.z)+rnd(-.3,.3); } }
    else if(b.m==='lost'){ want=.9; if(b.t<-.01){ if(Math.random()<.6||s.nv<.5) { b.fx=b.fx||Math.sin(s.hd+PI); b.fz=b.fz||Math.cos(s.hd+PI); bolt(s); } else { b.t=rnd(4,8); b.dir=s.hd+PI+rnd(-.6,.6); } } dir=b.dir??s.yaw; }
    else { const r=mind(s,b,dt); want=r[0]; dir=r[1]; }
    if(army[s.side].broke&&!wild&&own){ b.fx=Math.sin(s.hd+PI); b.fz=Math.cos(s.hd+PI); b.mine=false; bolt(s); b.wind=4; }
    want*=(1-.55*Math.min(1,Math.max(...b.leg)))*(b.blood<.45?.45+b.blood:1)*(b.swT>0?.3:1); const e=wrap(dir-s.yaw),mxT=Math.abs(b.v)>3?.75:1.0; b.turn=lerp(b.turn,clamp(e*1.6,-mxT,mxT),1-Math.exp(-dt*4)); s.yaw+=b.turn*dt; if(Math.abs(e)>.9&&!wild) want=Math.min(want,1.2); b.v=b.v<want?Math.min(want,b.v+dt*(wild?2.6:1.5)):Math.max(want,b.v-dt*3);
    walkOn(s,b,dt); if(offField(s.x,s.z)&&wild){ s.st='gone'; return; } tread(s,b,dt); crew(s,b,dt); }
  function walkOn(s,b,dt){ s.sp=b.v; s.gv=b.v; s.x+=Math.sin(s.yaw)*b.v*dt; s.z+=Math.cos(s.yaw)*b.v*dt; slide(s,dt); const L=LANE()-1.2; if(Math.abs(s.x)>L){ const k=Math.sign(s.x); s.x=k*Math.max(L,Math.abs(s.x)-dt*3); if(b.dir!==null&&Math.sin(b.dir)*k>0) b.dir=-b.dir; } const c=Math.cos(s.yaw),n=Math.sin(s.yaw); s.y=lerp(s.y,(H(s.x+n*.9,s.z+c*.9)+H(s.x-n*1.2,s.z-c*1.2))/2,1-Math.exp(-dt*12)); s.pitch=-Math.atan((H(s.x+n,s.z+c)-H(s.x-n,s.z-c))/2)*.9; s.ph+=dt*2*PI*b.v/stride(b.v)/s.sc; s.stride=Math.min(1,b.v*.3);
    for(const q of herd) if(q!==s&&q.st!=='gone'){ const x=s.x-q.x,z=s.z-q.z,l=Math.hypot(x,z); if(l<3.6&&l>.01){ const k=(3.6-l)/l*dt*2; s.x+=x*k; s.z+=z*k; } } }
  // What a driven elephant does: walks up, breaks into a charge, goes through them and out behind, turns, comes again.
  function mind(s,b,dt){ if(s.st==='stand'&&s.hold||s.st==='wait') return [0,s.hd]; const mine=!s.side; if((b.look2=(b.look2||0)-dt)<0){ b.look2=.5; let best=null,bd=1e9; for(const g of HOT[1-s.side]){ const e=boxGap(g,s.x,s.z)+Math.abs(wrap(Math.atan2(g.x-s.x,g.z-s.z)-s.yaw))*6; if(e<bd){ bd=e; best=g; } } b.g=best; s.tg=null; if(!best||bd>40){ const q=farFoe(s); if(q){ const e=Math.hypot(q.x-s.x,q.z-s.z); if(e<bd-12||!best){ s.tg=q; } } } s.tp=s.side&&playerBody()&&K.eye&&s.seed<.5&&Math.hypot(P.x-s.x,P.z-s.z)<32; s.td=Math.min(bd,99); }
    const g=b.g,a=s.tp?P:s.tg; if(mine&&!army[0].charge&&!battle.advance&&s.td>30&&!b.free&&b.m==='walk') return [0,s.hd]; if(mine) b.free=s.td<30||army[0].charge||battle.advance;
    if(b.m==='charge'){ const out=(s.x-b.ax)*Math.sin(b.dir)+(s.z-b.az)*Math.cos(b.dir); if(b.v<1.1&&b.t<b.t0-2.2){ b.stall+=dt; if(b.swT<=0){ b.swT=.9; swipe(s); } if(b.stall>5){ b.m='turn'; b.t=rnd(3,5); b.dir=s.yaw+rnd(-1,1); } return [2.2,b.dir]; } b.stall=Math.max(0,b.stall-dt); if(out>b.go||b.t<0){ b.m='turn'; b.t=rnd(3.5,6.5); b.dir=s.yaw+(Math.random()<.5?1:-1)*rnd(1.2,2.4); s.cd=2; } return [b.v<1.1?2.4:B.charge*s.spd/3.8,b.dir]; }
    if(b.m==='turn'){ if(b.t<0) b.m='walk'; return [1.5,b.dir]; }
    let x,z,d; if(a){ x=a.x; z=a.z; d=Math.hypot(x-s.x,z-s.z); } else if(g){ const rx=Math.cos(g.hd),rz=-Math.sin(g.hd),l=clamp((s.x-g.x)*rx+(s.z-g.z)*rz,-g.hw*.8,g.hw*.8); x=g.x+rx*l-Math.sin(g.hd)*g.dep/2; z=g.z+rz*l-Math.cos(g.hd)*g.dep/2; d=boxGap(g,s.x,s.z); } else { x=P.x; z=P.z; d=99; }
    const h=Math.atan2(x-s.x,z-s.z); if(d<B.from*(.7+.6*s.seed)&&Math.abs(wrap(h-s.yaw))<.3&&s.nv>.4){ b.m='charge'; b.dir=h; b.ax=s.x; b.az=s.z; b.go=d+(g?g.dep:0)+rnd(9,16); b.t=b.t0=b.go/B.charge+9; b.stall=0; trumpet(s); } return [B.walk,h]; }
  // Everyone in front of a running elephant tries to get out of the way; whoever does not goes under it or through the air.
  const seen=q=>1.15-q.disc*.3;
  function tread(s,b,dt){ const S=Math.sin(s.yaw),C=Math.cos(s.yaw),v=b.v,wild=s.st==='flee'; if(v<.7&&!b.swT) { guard(s,b,dt,S,C); return; } const now=(b.look3=(b.look3||0)-dt)<0; if(now) b.look3=.16; const far=now?5+v*1.5:2.9,a0=gi(s.x-far),a1=gi(s.x+far),c0=gi(s.z-far),c1=gi(s.z+far); let bodies=0;
    for(let j=c0;j<=c1;j++) for(let i=a0;i<=a1;i++) for(let k=grid[j*GN+i];k>=0;k=nxt[k]){ const q=men[k]; if(!q||q===s||q.d.beast||q.d.gun||!live(q)) continue; const ex=q.x-s.x,ez=q.z-s.z,f=ex*S+ez*C,w=ex*C-ez*S,aw=Math.abs(w),foe=q.side!==s.side||wild; if(f>-2.1&&f<3+.1*v&&aw<1.02+q.d.r*.7){
          if(q.tr>time){ shove(q,C*Math.sign(w||1)*.35,-S*Math.sign(w||1)*.35,1); continue; } if(!foe&&(v<3.4||Math.random()>B.slip)){ shove(q,C*Math.sign(w||.1)+S*.2,-S*Math.sign(w||.1)+C*.2,2.2); q.tr=time+.25; continue; }
          q.tr=time+1.6; bodies++; const hard=clamp((v-1.2)/3.5,0,1); if(q.d.h<2){ if(Math.random()<hard*B.crush[wild?'wild':'go'][aw<.75?0:1]*(q.dg>time?.45:1)){ const fl=Math.random()<.4; kill(q,{beast:1,v:fl?[S*v*.8+C*Math.sign(w)*rnd(1,4),rnd(2,5.5),C*v*.8-S*Math.sign(w)*rnd(1,4)]:[S*v*.5,rnd(.2,1),C*v*.5]}); felledBy(s,b,q); } else { shove(q,C*Math.sign(w||.1)+S*.35,-S*Math.sign(w||.1)+C*.35,rnd(3.5,6)*hard+1.5); q.flinch=1; q.nv-=.16*seen(q); } } else { if(Math.random()<hard*.3) hurt(q,2,{beast:1,v:[S*v*.6,2,C*v*.6]}); baulk(q,s.yaw+(w>0?1.2:-1.2)*-1+rnd(-.4,.4),rnd(2,3.5)); }
          ruin(q.g,wild||foe?.011:0); }
        else if(now&&f>0&&f<3+v*(wild?1.4:.9)&&aw<1.9&&(wild||foe)&&v>2){ if(!(q.dg>time)&&Math.random()<(wild?.14:.09)*(Math.cos(q.yaw-s.yaw)>.3?.3:1)){ /* he has to see it coming */ q.dg=time+.6; } if(q.dg>time){ const k=Math.sign(w||q.seed-.5); shove(q,C*k,-S*k,q.d.h>2?6:2.6); q.flinch=Math.max(q.flinch||0,.38); } if(Math.random()<.2) q.nv-=.03*seen(q); } }
    // it ploughs in, and the press slows it
    if(bodies) b.v=Math.max(wild?2.2:.6,b.v-bodies*(wild?.16:.3)*(1-.3*Math.min(1,v/6))); guard(s,b,dt,S,C); if(now) frighten(s,wild); }
  function felledBy(s,b,q){ b.trod[q.side===s.side?1:0]++; if(b.cause&&q.side){ stats.tram=(stats.tram||0)+1; stats.kills++; } if(Math.random()<.5) puff(q.x,q.y+.4,q.z,0,.8,0,{c:DUST(),s:.8,gr:1.5,l:.8,a:.35}); }
  // The company it runs through loses its order and much of its nerve; those beside it see that.
  function ruin(g,n){ if(!g||!g.on||!n) return; g.scare=Math.min(.45,g.scare+n); g.open=Math.min(1,(g.open||0)+.09); for(const o of HOT[g.side]) if(o!==g&&Math.hypot(o.x-g.x,o.z-g.z)<46) o.scare=Math.min(.3,o.scare+n*.22); }
  function frighten(s,wild){ for(const q of men) if(q.d.horse&&!q.boss&&live(q)&&!q.veer&&(wild||q.side!==s.side)){ const d=Math.hypot(q.x-s.x,q.z-s.z); if(d<15&&Math.random()<.1) baulk(q,Math.atan2(q.x-s.x,q.z-s.z)+rnd(-.5,.5),rnd(2,4)); } }
  // You are in its way too.
  function guard(s,b,dt,S,C){ if(!playerBody()||kitId==='apache') return; const tk=kitId==='tank',ex=P.x-s.x,ez=P.z-s.z,f=ex*S+ez*C,w=ex*C-ez*S,R=1.05+(tk?1.9:.4),F=tk?4.6:3.1; if(f<-2.2-(tk?1.5:0)||f>F||Math.abs(w)>R) return; const k=w>0?1:-1; if(tk){ shove(s,-ex/Math.hypot(ex,ez),-ez/Math.hypot(ex,ez),.9); b.v*=.94; } else { P.x+=C*k*Math.min(R-Math.abs(w),dt*5); P.z-=S*k*Math.min(R-Math.abs(w),dt*5); } if(b.v>1.6&&time>b.ppT&&(s.side||s.st==='flee')){ b.ppT=time+1; damage(clamp(b.v*11,18,62)*K.arm.melee,s); if(!tk){ P.vx+=S*b.v; P.vz+=C*b.v; } } }
  function swipe(s){ const S=Math.sin(s.yaw),C=Math.cos(s.yaw),x=s.x+S*2.9,z=s.z+C*2.9; let n=0; const a=gi(x),c=gi(z); for(let j=c-1;j<=c+1;j++) for(let i=a-1;i<=a+1;i++){ if(j<0||i<0||j>=GN||i>=GN) continue; for(let k=grid[j*GN+i];k>=0;k=nxt[k]){ const q=men[k]; if(q.side===s.side&&s.st!=='flee'||!live(q)||q.d.beast||(q.x-x)**2+(q.z-z)**2>5) continue; if(q.d.h<2&&n<2&&Math.random()<.4){ n++; const e=rnd(-5,5); kill(q,{beast:1,v:[C*e+S*3,rnd(3,7),-S*e+C*3]}); } else { shove(q,q.x-s.x,q.z-s.z,2); q.flinch=Math.max(q.flinch||0,.8); q.nv-=.05; } } } if(playerBody()&&K.eye&&(s.side||s.st==='flee')&&Math.hypot(P.x-x,P.z-z)<2.2) damage(38*K.arm.melee,s); }
  // The men in the tower look for someone to shoot at. Nobody up there can steer.
  function crew(s,b,dt){ b.bow-=dt; b.jav-=dt; if(!b.men[1]&&!b.men[2]||time<2.5) return; if((b.ct=(b.ct||0)-dt)<0){ b.ct=rnd(.6,1.1); b.q=b.g?.files[Math.random()*b.g.files.length|0]?.[0]||farFoe(s); if(s.side&&P.alive&&mode==='play'&&Math.random()<.22&&Math.hypot(P.x-s.x,P.z-s.z)<48) b.q=P; } const q=b.q; if(!q||q!==P&&!live(q)){ b.bow=Math.max(b.bow,.3); b.jav=Math.max(b.jav,.6); return; } const x=q.x-s.x,z=q.z-s.z,d=Math.hypot(x,z); b.look=lerp(b.look,wrap(Math.atan2(x,z)-s.yaw),1-Math.exp(-dt*5)); const shaky=s.st==='flee'?.16:.05;
    const send=(vel,h,m)=>{ const k=Math.max(.15,d/vel),er=d*shaky,tx=q.x+rnd(-er,er),tz=q.z+rnd(-er,er),ty=(q===P?P.y:q.y)+1,sx=s.x+Math.sin(s.yaw+b.look)*1,sz=s.z+Math.cos(s.yaw+b.look)*1,sy=s.y+h; if(shots.length<650) shots.push({k:'arrow',m,side:s.side,you:q===P||Math.random()<.3,x:sx,y:sy,z:sz,vx:(tx-sx)/k,vy:(ty-sy)/k+9.8*k/2,vz:(tz-sz)/k,g:9.8,l:k+3,t0:k}); };
    if(b.men[2]&&b.bow<0){ b.bow=rnd(2.8,4.4); if(d<60) send(38,4.7,0); } if(b.men[1]&&b.jav<0){ b.jav=rnd(5,8); if(d<24) send(21,4.9,1); } }

  /* ---- the fall ---- */
  // Shot through the brain it drops on its knees at once; otherwise the knees give, it sways, and goes over.
  function fall(s,b,dt){ b.t+=dt; const quick=b.how==='brain',T=quick?.75:1.5,W8=quick?.35:.55; b.v=Math.max(0,(b.v0||0)*(1-b.t/(quick?.5:1.3))); if(b.v>0) walkOn(s,b,dt); b.sink=Math.max(b.sink,clamp(b.t/T,0,1)**(quick?1.6:2)); const sit=b.sit??=(quick&&Math.random()<.35),e=clamp((b.t-T*.8)/1.15,0,1); b.over=sit?0:e*e*(1.9-.9*e); b.ear=lerp(b.ear,0,dt*2); b.up=lerp(b.up,0,dt*(quick?6:2.5)); b.head=lerp(b.head,0,dt*2); b.hy*=.97; b.swing=0;
    if(!b.hitG&&b.sink>.97){ b.hitG=1; thud(s,.5); } if(!b.crush&&(b.over>.85||sit&&b.sink>=1)){ b.crush=1; thud(s,1); crush(s,b); }
    if(b.crush) slip(s,b,dt); if(b.t>T+2){ b.v=0; s.sp=0; s.pitch*=1; s.done=true; lie(s,b); } }
  function thud(s,k){ const d=Math.hypot(s.x-P.x,s.z-P.z); if(d<60&&K.eye) shake=Math.min(1,shake+k*.5*(1-d/60)); for(let i=0;i<14*k;i++){ const a=rnd(6.28); puff(s.x+Math.cos(a)*1.5,s.y+.3,s.z+Math.sin(a)*1.5,Math.cos(a)*rnd(1,4),rnd(.2,1.2),Math.sin(a)*rnd(1,4),{c:DUST(),s:1,gr:2,l:rnd(.8,1.7),a:.4}); } if(d<45) Snd.noise(0,.35,160,50,.5*k*(1-d/50)); }
  // Where the body lies, in its own frame: along it, and off to the side it went.
  const spots=(s,b)=>{ const S=Math.sin(s.yaw),C=Math.cos(s.yaw),o=b.over>.5?b.side*1.5:0; return [-1.3,0,1.3].map(f=>[s.x+S*f+C*o,s.z+C*f-S*o]).concat(b.over>.5?[[s.x-S*.3+C*b.side*3.3,s.z-C*.3-S*b.side*3.3,.75]]:[]); };
  function crush(s,b){ let hit=false; for(const[x,z,r]of spots(s,b)){ for(const q of men) if(!q.d.beast&&!q.d.gun&&live(q)&&q.d.h<4&&Math.hypot(q.x-x,q.z-z)<(r||1.25)) kill(q,{beast:1,dir:s.yaw+1.57*b.side,hy:1.2}); hit=hit||playerBody()&&K.eye&&Math.hypot(P.x-x,P.z-z)<1.5; } if(hit) damage(70*K.arm.melee,s); }
  // You are not left lying inside it: you get out past its head or its tail, whichever is nearer, before the body is solid.
  function slip(s,b,dt){ if(!playerBody()||!K.eye) return; const S=Math.sin(s.yaw),C=Math.cos(s.yaw),ex=P.x-s.x,ez=P.z-s.z,f=ex*S+ez*C,w=(ex*C-ez*S)*(b.over>.5?b.side:1),e=2.9-Math.abs(f); if(e<=0||w<(b.over>.5?-.1:-1.5)||w>(b.over>.5?4.4:1.5)) return; const k=Math.min(e,dt*3.2)*(f<0?-1:1); P.x+=S*k; P.z+=C*k; }
  function lie(s,b){ for(const[x,z,r]of spots(s,b)){ const R=r||1.15,h=r?1.4:b.over>.5?1.9:2.1,g=H(x,z); barrier(x,z,R,g+h); COV.wall(x,z,R-.3,g+h-.3); T.solid.push({k:'drum',x,z,y:g+h/2,h,r:R,beast:1}); } }

  /* ---- wounds you can see ---- */
  const WN=220,wm=new THREE.InstancedMesh(new THREE.CircleGeometry(1,9),new THREE.MeshStandardMaterial({color:0x3a0605,roughness:.35,side:2,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}),WN); wm.frustumCulled=false; GPU.instances(wm,0); scene.add(wm); let wi=0; const wl=[]; const wA=V(0,0,0),wB=V(0,0,0),wC=V(0,0,0),wM=new THREE.Matrix4();
  function wound(s,b,at,r){ if(!opts.blood) return; wl[wi++%WN]={s,b,at:at.slice(),r:r*rnd(.8,1.3),t:time,run:rnd(.5,1.3)*(at[1]>1?1:.3)}; }
  const mid=b=>b===17?[0,2.8,1.9]:b===16?[0,2.3,0]:null;
  function drawWounds(){ if(!wl.length){ if(wm.count) GPU.instances(wm,0); return; } let n=0; for(const w of wl){ const s=w.s; if(herdOf!==men||s.st==='gone'||!herd.includes(s)) continue; const d=(s.x-camera.position.x)**2+(s.z-camera.position.z)**2; if(d>8100) continue; const o=row(s)*W+w.b*12,k=s.sc,p=w.at,c=Math.cos(s.yaw),q=Math.sin(s.yaw); // the patch faces away from the middle of the part it is on
      const g=mid(w.b)||[w.b>17&&w.b<26?HIPS[(w.b-18)>>1][0]:0,p[1],w.b>17&&w.b<26?HIPS[(w.b-18)>>1][2]:p[2]-.1]; let nx=p[0]-g[0],ny=(p[1]-g[1])*.9,nz=(p[2]-g[2])*(w.b===16?.35:.8),l=Math.hypot(nx,ny,nz)||1; nx/=l; ny/=l; nz/=l; const X=p[0]+nx*.03,Y=p[1]+ny*.03,Z2=p[2]+nz*.03,dir=(a,b2,e)=>{ const x=data[o]*a+data[o+1]*b2+data[o+2]*e,y=data[o+4]*a+data[o+5]*b2+data[o+6]*e,z=data[o+8]*a+data[o+9]*b2+data[o+10]*e; return [x*c+z*q,y,-x*q+z*c]; };
      const N=dir(nx,ny,nz),G=dir(X,Y,Z2),tx=data[o+3],ty=data[o+7],tz=data[o+11]; wC.set(...N).normalize(); wA.set(0,-1,0).addScaledVector(wC,wC.y); if(wA.lengthSq()<.02) wA.set(1,0,0).addScaledVector(wC,-wC.x); wA.normalize(); wB.crossVectors(wA,wC); const run=w.r*(1+Math.min(1,(time-w.t)*.25)*w.run*3.5); wM.makeBasis(wB.clone().multiplyScalar(w.r*.8),wA.clone().multiplyScalar(run),wC); wM.setPosition(s.x+(G[0]+tx*c+tz*q)*k+wA.x*(run-w.r)*.8,s.y+(G[1]+ty)*k+wA.y*(run-w.r)*.8,s.z+(G[2]-tx*q+tz*c)*k+wA.z*(run-w.r)*.8); wm.setMatrixAt(n++,wM); } GPU.instances(wm,n); }

  /* ---- told on the screen ---- */
  let told=[]; const tell=k=>{ stats[k]=(stats[k]||0)+1; told.push({k,t:time}); },news=()=>{ told=told.filter(e=>e.t<=time&&time-e.t<2.4); return told.map(e=>e.k); };
  const prize=()=>(stats.mahout||0)*40+(stats.ramp||0)*120+(stats.tram||0)*4+(stats.beast||0)*90;
  const reset=()=>{ told=[]; wl.length=0; wi=0; nextRow=0; herd=[]; herdOf=null; herdN=0; };
  return {data:B,zones:Z,rig,of,lose,bolt,row,send,trace,shot,harm,step,reset,drawWounds,news,tell:k=>tell(k),prize,pose,WHO,SEAT,die,get herd(){ return list(); }};
})();
