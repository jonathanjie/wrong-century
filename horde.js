// Drawing armies of thousands. Men near you use the three detailed bodies from units.js. Everybody further off uses one of two very light
// bodies made here from the same soldier: boxes and ribbons wrapped round his limbs, painted with his own colours, moved by the same poses.
// Where each man stands and which body he gets is settled in crowd.js. Also here: the shadow under each distant man, and standards.
const HORDE=(()=>{
  const PI=Math.PI,clampI=(v,n)=>v<0?0:v>n?n:v;

  /* ---- the light bodies ---- */
  // Reads the plainest detailed body of a unit and sorts its triangles by the bone that moves them.
  function read(u){
    const g=unitGeo(u,0),p=g.attributes.position.array,n=g.attributes.normal.array,c=g.attributes.color.array,a=g.attributes.aP.array,t=g.attributes.uv.array,b=g.attributes.aB.array,V=[],F=[];
    for(let i=0;i<p.length/3;i++) V.push({p:[p[i*3],p[i*3+1],p[i*3+2]],n:[n[i*3],n[i*3+1],n[i*3+2]],c:[c[i*3],c[i*3+1],c[i*3+2]],m:a[i*3+2],part:a[i*3],t:[t[i*2],t[i*2+1]],b:b[i*3+2]>.5?b[i*3+1]:b[i*3]});
    for(let i=0;i<V.length;i+=3){ const[A,B,C]=[V[i],V[i+1],V[i+2]],mean=k=>A[k].map((v,j)=>(v+B[k][j]+C[k][j])/3),e=B.p.map((v,j)=>v-A.p[j]),f=C.p.map((v,j)=>v-A.p[j]),x=Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0])/2; if(x<1e-7) continue; const T={p:mean('p'),n:mean('n'),c:mean('c'),t:mean('t'),m:A.m,part:A.part,b:B.b,x,v:[A,B,C]};
      T.crest=T.b===13&&T.v.every(q=>Math.abs(q.p[0])<.03)&&Math.abs(T.n[0])>.8||T.b===13&&T.p[1]>1.86+(UNITS[u].horse?HORSE.back-.86:0)&&T.m>11.5&&Math.abs(T.n[0])>.6; T.k=T.m+'|'+(T.m>11.5&&T.m<13?(T.t[0]*4|0)+','+(T.t[1]*4|0):'')+'|'+(s=>T.c.map(v=>Math.round(v/s*4)).join())(T.c[0]+T.c[1]+T.c[2]+.05); F.push(T); }
    return F; }
  // The colour most of an area has, so that a red skirt under a blue coat does not turn purple.
  function paint(F,weigh){ const M=new Map(); let best=null; for(const f of F){ const w=weigh(f)*f.x; if(!(w>0)) continue; let e=M.get(f.k); if(!e) M.set(f.k,e={w:0,c:[0,0,0],t:[0,0],m:f.m}); e.w+=w; for(let j=0;j<3;j++) e.c[j]+=f.c[j]*w; e.t[0]+=f.t[0]*w; e.t[1]+=f.t[1]*w; if(!best||e.w>best.w) best=e; }
    return best&&{c:best.c.map(v=>v/best.w),t:best.t.map(v=>v/best.w),m:best.m}; }
  const GREY={c:[.3,.25,.2],t:[0,0],m:0};
  class Light{
    constructor(solid){ this.solid=solid; this.P=[]; this.N=[]; this.C=[]; this.T=[]; this.M=[]; this.I=[]; }
    v(p,n,q,bone,kind=0,w=0,t){ this.P.push(...p); this.N.push(...n); this.C.push(...q.c); this.T.push(...(t||q.t)); this.M.push(bone,q.m,kind,w); return this.M.length/4-1; }
    // A tube with few sides, its rings fitted to the outline of the given triangles.
    tube(F,pts,bones,K,o={}){ if(!F.length) return; const n=pts.length,sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{ const l=Math.hypot(...a)||1; return a.map(v=>v/l); },cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const fr=pts.map((p,i)=>{ const d=unit(sub(pts[Math.min(n-1,i+1)],pts[Math.max(0,i-1)])),u=Math.abs(d[1])>.7?[0,0,1]:[0,1,0],W=unit(sub(u,d.map(v=>v*dot(u,d)))),X=cross(d,W); return{d,W,X}; }),V=[...new Set(F.flatMap(f=>f.v))];
      const dir=(i,a)=>fr[i].X.map((v,k)=>v*Math.sin(a)+fr[i].W[k]*Math.cos(a)),ang=j=>(j+(o.turn||0))/K*2*PI,R=pts.map((p,i)=>{ const lo=i?-Math.hypot(...sub(p,pts[i-1]))*.5:-1e9,hi=i<n-1?Math.hypot(...sub(pts[i+1],p))*.5:1e9,L=Array.from({length:K},()=>[]); for(const v of V){ const r=sub(v.p,p),t=dot(r,fr[i].d); if(t<(i?lo:-.12)||t>(i<n-1?hi:.12)) continue; const x=dot(r,fr[i].X),y=dot(r,fr[i].W),a=Math.atan2(x,y); for(let j=0;j<K;j++){ let e=a-ang(j); e-=Math.round(e/2/PI)*2*PI; if(Math.abs(e)<PI/K*1.15) L[j].push(Math.hypot(x,y)*Math.cos(e*.6)); } }
        const r=L.map(l=>{ if(!l.length) return 0; l.sort((a,b)=>a-b); return l[clampI(l.length*(o.take??.8)|0,l.length-1)]; }),s=r.filter(v=>v),m=s.length?s.reduce((a,b)=>a+b)/s.length:0; return r.map(v=>Math.min(o.most||9,v||m)); });
      for(let i=0;i<n;i++) if(!R[i].some(v=>v)) R[i]=R[i?i-1:i+1].slice(); const fat=(1+(o.fat??(K<5?.1:.05)));
      const shade=o.shade||(()=>1),at=(i,j)=>{ const d=dir(i,ang(j)); return pts[i].map((v,k)=>v+d[k]*R[i][j%K]*fat); },nm=(i,j)=>{ const a=Math.max(0,i-1),b=Math.min(n-1,i+1),l=Math.hypot(...sub(pts[b],pts[a]))||1,s=(R[b][j%K]-R[a][j%K])/l,d=dir(i,ang(j)); return unit(d.map((v,k)=>v-fr[i].d[k]*s)); },bo=(i,p)=>typeof bones[i]==='function'?bones[i](p):bones[i]; let last=GREY;
      const col=(i,j)=>{ const a=ang(j+.5),d=dir(i,a),A=pts[i],B=pts[i+1]; const q=paint(F,f=>{ const r=sub(f.p,A),L=sub(B,A),l=dot(L,L),t=dot(r,L)/l; if(t<-.05||t>1.05) return 0; const c=pts[i].map((v,k)=>v+L[k]*t),e=sub(f.p,c),h=dot(e,d); if(h<=0) return 0; const g=h/(Math.hypot(...e)||1); return g>.5?Math.max(.02,dot(f.n,d))*Math.pow(h,3):0; })||paint(F,f=>Math.max(0,1-Math.abs(dot(sub(f.p,A),fr[i].d))*2))||last; return last=q; };
      for(let i=0;i<n-1;i++) for(let j=0;j<K;j++){ const e=col(i,j),q={...e,c:e.c.map(v=>v*shade(i))},v=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([a,b])=>{ const p=at(a,b); return this.v(p,nm(a,b),q,bo(o.seg?Math.min(a,i):a,p)); }); this.I.push(v[0],v[1],v[2],v[0],v[2],v[3]); }
      for(const e of(o.cap||[])){ const i=e?n-1:0,tip=o.tip?.[e]||pts[i],N=fr[i].d.map(v=>e?v:-v); for(let j=0;j<K;j++){ const q=col(e?n-2:0,j); const a=this.v(at(i,j),nm(i,j),q,bo(i,at(i,j))),b=this.v(at(i,j+1),nm(i,j+1),q,bo(i,at(i,j+1))); this.I.push(e?a:b,e?b:a,this.v(tip,N,q,bo(i,tip))); } } }
    // A strip that always turns its flat side to you: limbs and weapons too thin to be worth a tube.
    ribbon(A,B,wa,wb,bone,q,thin){ if(this.solid){ const X=(s,w)=>{ const e=[Math.abs(B[0]-A[0]),Math.abs(B[1]-A[1]),Math.abs(B[2]-A[2])],k=s?(e[0]<.5?0:2):(e[1]<e[2]?1:2); const d=[0,0,0]; d[k]=w/2; return d; }; for(const s of[0,1]){ const d=X(s,wa),f=X(s,wb),pt=(P,d,g)=>P.map((v,i)=>v+d[i]*g); const v=[pt(A,d,-1),pt(A,d,1),pt(B,f,1),pt(B,f,-1)].map(p=>this.v(p,[0,1,0],q,bone)); this.I.push(v[0],v[1],v[2],v[0],v[2],v[3]); } return; }
      const l=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2])||1,n=B.map((v,i)=>(v-A[i])/l),k=thin?2:1,v=[this.v(A,n,q,bone,k,-wa/2),this.v(A,n,q,bone,k,wa/2),this.v(B,n,q,bone,k,wb/2),this.v(B,n,q,bone,k,-wb/2)]; this.I.push(v[0],v[1],v[2],v[0],v[2],v[3]); }
    // A flat or dished plate from its outline and a middle point.
    fan(mid,rim,n,q,bone,kind=0){ const m=this.v(mid.p,n,q(0),bone,kind,0,mid.t),c=rim.map((r,i)=>this.v(r.p,r.n||n,q(i),bone,kind,0,r.t)); for(let i=0;i<c.length;i++) this.I.push(m,c[(i+1)%c.length],c[i]); }
    done(){ const g=new THREE.BufferGeometry(),f=(a,k)=>new THREE.Float32BufferAttribute(a,k); g.setAttribute('position',f(this.P,3)); g.setAttribute('normal',f(this.N,3)); g.setAttribute('color',f(this.C,3)); g.setAttribute('uv',f(this.T,2)); g.setAttribute('aM',f(this.M,4)); g.setIndex(this.I); return g; }
  }
  const made={};
  // q 1: about 150 triangles, q 0: about 60. solid: no ribbons, for casting shadows.
  function light(u,q,solid){
    const id=u+q+(solid?'s':''); if(made[id]) return made[id]; const d=UNITS[u],s=d.s,F=read(u),L=new Light(solid),w=s.weapon||'',two=/musket|rifle|mg|bow|pike/.test(w),ride=!!d.horse,oy=ride?HORSE.back-.86:0,up=p=>[p[0],p[1]+oy,p[2]],by=f=>F.filter(f),any=(G,f=()=>1)=>paint(G,f)||GREY;
    /* trunk of the body: hem, waist, chest, shoulders, neck */
    const B=by(f=>!f.crest&&(f.b<2||f.part===21)),sk=F.filter(f=>f.part===21),hem=sk.length?Math.max(.45,Math.min(...sk.flatMap(f=>f.v.map(v=>v.p[1])))-oy):.84,hb=p=>ride?0:p[0]>.04?7:p[0]<-.04?9:0,cy=y=>up([0,y,.02]);
    if(q) L.tube(B,[cy(hem),cy(1.03),cy(1.28),cy(1.43),cy(1.53)],[hb,0,1,1,1],6,{turn:.5,cap:[1],take:.86,most:.44}); else L.tube(B,[cy(hem),cy(1.04),cy(1.42)],[hb,0,1],4,{turn:.5,cap:[1],tip:{1:cy(1.53)},take:.8,most:.42});
    /* legs and arms */
    const seat=(p,g)=>{ let[x,y,z]=p; if(!ride) return p; const rx=(py,pz,t)=>{ const c=Math.cos(t),e=Math.sin(t),dy=y-py,dz=z-pz; y=py+dy*c-dz*e; z=pz+dy*e+dz*c; }; if(p[1]<KNEE) rx(KNEE,.03,1.25); rx(HIP,0,-1.05); return[x+g*Math.min(.24,Math.max(0,HIP+.05-y)*.75+.05),y+oy,z]; };
    for(const g of[1,-1]){ const b=g>0?7:9,ft=g>0?26:27,G=by(f=>(f.b===b||f.b===b+1||f.b===ft)&&f.part!==21),J=[[g*.1,.9,0],[g*.16,.514,.015],[g*.207,.085,.01]].map(p=>seat(p,g)),toe=seat([g*.25,.03,.2],g); if(!G.length) continue;
      const S=G.filter(f=>f.b!==ft); if(q){ L.tube(S,ride?J:[J[0],J[1],[g*.18,.34,.014],J[2]],[b,b+1,b+1,b+1],4,{turn:.5,take:.7,most:.13}); const c=any(G,f=>f.b===ft||f.p[1]<J[2][1]+.05?1:.001),H=seat([g*.19,.0,-.05],g); L.ribbon(H,toe,.1,.08,ft,c); }
      else for(const[i,wa,wb]of[[0,.17,.13],[1,.13,.1]]) L.ribbon(J[i],J[i+1],wa,wb,b+i,any(S,f=>{ const y=f.p[1]-J[i+1][1],h=J[i][1]-J[i+1][1]; return ride?f.b===b+i?1:.01:y>-.03&&y<h?i&&y>h*.6?.15:1:.001; })); }
    for(const g of[1,-1]){ const[A,E,W]=ARMS[two?'rifle':'shield'][g].map(up),b=g>0?3:5,G=by(f=>f.b===b||f.b===b+1),H=W.map((v,i)=>v+(W[i]-E[i])*.4); if(!G.length) continue; if(q) L.tube(G,[A,E,H],[b,b+1,b+1],3,{turn:g>0?.25:-.25,take:.7,most:.1}); else{ L.ribbon(A,E,.13,.1,b,any(G,f=>f.b===b?1:.001)); L.ribbon(E,H,.1,.075,b+1,any(G,f=>f.b!==b+1?.001:f.p.reduce((a,v,i)=>a+(v-E[i])*(W[i]-E[i]),0)>.8*W.reduce((a,v,i)=>a+(v-E[i])**2,0)?.1:1)); } }
    /* head and helmet, and what stands on it */
    { const G=by(f=>(f.b===2||f.b===13)&&!f.crest),ys=G.flatMap(f=>f.v.map(v=>v.p[1]-oy)).sort((a,b)=>a-b),top=ys[ys.length*.985|0]||1.8,hc=y=>up([0,y,.055]); if(G.length){ if(q) L.tube(G,[hc(1.52),hc(1.67),hc((1.72+top)/2),hc(top-.01)],[2,13,13,13],5,{turn:.5,cap:[1],take:.8,most:.27,shade:i=>i?1:.7}); else L.tube(G,[hc(1.53),hc(1.69),hc(top-.03)],[2,13,13],4,{turn:.5,cap:[1],shade:i=>i?1:.62,tip:{1:hc(top+.01)},take:.75,most:.25}); }
      // a hat with a brim all the way round is known by it
      { const E=Array(8).fill(null); let hat=true; for(const f of G) if(f.b===13) for(const v of f.v){ const x=v.p[0],z=v.p[2]-up([0,0,.055])[2],l=Math.hypot(x,z),j=(Math.round(Math.atan2(x,z)/PI*4)+8)%8; if(!E[j]||l>E[j].l) E[j]={l,p:v.p}; } const ys=E.map(e=>e?e.p[1]:9); if(E.some(e=>!e||e.l<.148||e.l>.27)||Math.max(...ys)-Math.min(...ys)>.06) hat=false;
        if(hat){ const y=Math.max(...ys),c=any(G,f=>Math.abs(f.p[1]-y)<.05&&Math.hypot(f.p[0],f.p[2]-.055)>.13&&f.n[1]>.2?1:.001),rim=E.filter((_,i)=>q||!(i&1)).map(e=>({p:e.p,n:[e.p[0]*3,.85,(e.p[2]-.055)*3]})).reverse(); L.fan({p:hc(y-oy+.05)},rim,[0,1,0],()=>c,13); } }
      const C=by(f=>f.crest),V=C.flatMap(f=>f.v.map(v=>v.p)); if(V.length){ const K=q?7:5,mz=V.reduce((a,p)=>a+p[2],0)/V.length,my=V.reduce((a,p)=>a+p[1],0)/V.length,rim=[]; for(let i=0;i<K;i++){ const a=i/K*2*PI,c=Math.cos(a),e=Math.sin(a); rim.push({p:[0,...V.reduce((m,p)=>(p[1]-my)*c+(p[2]-mz)*e>(m[1]-my)*c+(m[2]-mz)*e?p:m,V[0]).slice(1)]}); } const c=any(C); L.fan({p:[0,my,mz]},rim,[1,0,0],()=>c,13); } }
    /* shield: the painted face is kept as a picture */
    { const G=by(f=>f.b===12&&f.n[2]>.25); if(s.shield&&G.length){ const V=G.flatMap(f=>f.v),m=[0,1].map(i=>{ const a=V.map(v=>v.p[i]); return(Math.min(...a)+Math.max(...a))/2; }),box=s.shield==='scutum'||s.shield==='wicker',K=q?8:box?4:6,c=any(G),pic=c.m===12,same=V.filter(v=>v.m===c.m&&(!pic||Math.abs(v.t[0]-c.t[0])<.14&&Math.abs(v.t[1]-c.t[1])<.14)),far=a=>{ let b=null,e=-1; for(const v of V){ const x=v.p[0]-m[0],y=v.p[1]-m[1],r=Math.hypot(x,y); let o=Math.atan2(x,y)-a; o-=Math.round(o/2/PI)*2*PI; const k=r*Math.pow(Math.max(0,Math.cos(o)),box?1.2:3); if(k>e){ e=k; b=v; } } return b; },near=p=>same.reduce((m,v)=>{ const e=Math.hypot(v.p[0]-p[0],v.p[1]-p[1]); return e<m[0]?[e,v]:m; },[9,same[0]])[1],W=box?Math.atan2(.36,.55):0;
        const rim=(box?[W,PI-W,PI+W,2*PI-W].flatMap(a=>q?[a,a<PI/2?PI/2:a<PI?PI:a<1.5*PI?1.5*PI:2*PI]:[a]):Array.from({length:K},(_,i)=>i/K*2*PI)).map(a=>{ const v=far(a),x=v.p[0]-m[0],y=v.p[1]-m[1],l=Math.hypot(x,y)||1; return{p:v.p,n:(k=>[x/l*.35,y/l*.35,k])(.9),t:near(v.p).t}; }),mid=near([m[0],m[1]]),zc=Math.max(...V.filter(v=>Math.hypot(v.p[0]-m[0],v.p[1]-m[1])<.12).map(v=>v.p[2]),mid.p[2]); L.fan({p:[m[0],m[1],zc],t:mid.t},rim,[0,0,1],()=>pic?{...c,c:c.c.map(v=>v*.82)}:c,12,pic?4:3); } }
    /* weapons, with the measurements used in gear.js */
    { const x=two?-.09:-.294,G=by(f=>f.b===11),st=any(G,f=>f.m===2?1:0),wd=any(G,f=>f.m===2?0:1),pole=(len,y,t,wi,h,tip)=>{ const c=Math.cos(t),e=Math.sin(t),P=k=>up([x,y+c*k,.3+e*k]); L.ribbon(P(-len/2),P(len/2),.034,.034,11,wd,1); L.ribbon(P(len/2),P(len/2+h),wi,.006,11,st,1); };
      // what troops.js puts in a man's hands is measured from the thing itself: a few strips along its length
      if(s.gun&&TROOPS.RACK[s.gun]){ const C=G.filter(f=>f.part===3&&f.m!==11&&(w!=='flagpike'||f.b===11)),V=C.flatMap(f=>f.v.map(v=>v.p)),n=w==='flagpike'?0:q?5:3; if(V.length&&n){ const c=[0,1,2].map(k=>V.reduce((a,p)=>a+p[k],0)/V.length); let a=[0,.6,.8]; for(let i=0;i<12;i++){ const b=[0,0,0]; for(const p of V){ const e=p.map((v,k)=>v-c[k]),o=e[0]*a[0]+e[1]*a[1]+e[2]*a[2]; for(let k=0;k<3;k++) b[k]+=e[k]*o; } const l=Math.hypot(...b)||1; a=b.map(v=>v/l); } const T=V.map(p=>(p[0]-c[0])*a[0]+(p[1]-c[1])*a[1]+(p[2]-c[2])*a[2]),t0=Math.min(...T),t1=Math.max(...T),P=[],W=[];
          for(let i=0;i<=n;i++){ const t=lerp(t0,t1,i/n),near=V.map((p,j)=>[Math.abs(T[j]-t),p]).filter(e=>e[0]<(t1-t0)/n*.55).map(e=>e[1]),L2=near.length?near:P.length?[P[P.length-1]]:[c],m=[0,1,2].map(k=>(Math.min(...L2.map(p=>p[k]))+Math.max(...L2.map(p=>p[k])))/2),o=(m[0]-c[0])*a[0]+(m[1]-c[1])*a[1]+(m[2]-c[2])*a[2]; const M2=near.length>2?m.map((v,k)=>v+a[k]*(t-o)):c.map((v,k)=>v+a[k]*t); P.push(M2); const r=L2.map(p=>{ const e=p.map((v,k)=>v-M2[k]),h=e[0]*a[0]+e[1]*a[1]+e[2]*a[2]; return Math.hypot(...e.map((v,k)=>v-a[k]*h)); }).sort((x,y)=>x-y); W.push(near.length>2?clamp(r[r.length*.8|0]*2,.028,.4):.03); }
          for(let i=0;i<n;i++) L.ribbon(P[i],P[i+1],W[i],W[i+1],11,any(C,f=>{ const o=(f.p[0]-c[0])*a[0]+(f.p[1]-c[1])*a[1]+(f.p[2]-c[2])*a[2],h=(o-t0)/(t1-t0)*n; return h>i-.1&&h<i+1.1?1:.001; }),1); }
        if(w==='flagpike'){ const A=k=>up([-.09,1.35+Math.cos(1.2)*k,.3+Math.sin(1.2)*k]); flagged(L,A,s.flag,q); } }
      else if(w==='spear') pole(2.35,1.25,.62,.066,.27); if(w==='pike'){ pole(5.3,1.35,1.2,.056,.3); const c=Math.cos(.3),e=Math.sin(.3); L.ribbon(up([x,1.06,.29]),up([x,1.085+c*.65,.3+e*.65]),.06,.035,15,st,1); } if(w==='lance') pole(2.9,1.15,1.38,.066,.27);
      if(w==='sword'){ const l=/cuir|comm/.test(u)?.9:u==='celt'?.76:.6,c=Math.cos(.3),e=Math.sin(.3); L.ribbon(up([x,1.06,.29]),up([x,1.085+c*(.1+l),.3+e*(.1+l)]),.06,.035,11,st,1); }
      if(w==='axe'){ const pw=s.legs===STEEL,l=pw?.78:.66,c=Math.cos(.35),e=Math.sin(.35),P=(k,o)=>up([x,1.4+c*k-e*o,.42+e*k+c*o]); L.ribbon(P(-l,0),P(l,0),.034,.034,11,wd,1); const h=l-.06,b=pw?.1:.17,t=pw?.06:.125; L.fan({p:P(h,b*.5)},[P(h,-.02),P(h+t,b),P(h-t,b)].map(p=>({p})),[1,0,0],()=>st,11); if(pw) L.ribbon(P(h,0),P(h+.3,0),.04,.008,11,st,1); }
      if(w==='musket'){ const P=(y,z)=>up([-.085,1.125+y+(z-.5)*.06,z]); L.ribbon(P(-.03,-.22),P(.01,.95),.075,.045,11,wd,1); L.ribbon(P(.05,.9),P(.075,1.62),.03,.014,11,st,1); }
      if(w==='bow'){ const V=G.flatMap(f=>f.v.map(v=>v.p)),hi=V.reduce((m,p)=>p[1]>m[1]?p:m),lo=V.reduce((m,p)=>p[1]<m[1]?p:m),z=Math.max(...V.map(p=>p[2])),Y=(hi[1]+lo[1])/2,Q=[lo,[x,(lo[1]+Y)/2-.06,(z*3+lo[2])/4],[x,(hi[1]+Y)/2+.06,(z*3+hi[2])/4],hi]; for(let i=0;i<3;i++) L.ribbon(Q[i],Q[i+1],.03,.03,11,wd,1); } }
    /* horse */
    if(ride){ const T=by(f=>f.b===16),Z=T.flatMap(f=>f.v.map(v=>v.p[2])).sort((a,b)=>a-b),z0=Z[Z.length*.04|0],z1=Z[Z.length*.97|0],m=t=>[0,1.28,lerp(z0,z1,t)],far=f=>f.b===16&&f.p[2]>z0-.02; L.tube(T,(q?[.02,.3,.68,.98]:[.04,.5,.97]).map(m),[16,16,16,16],q?6:4,{turn:.5,cap:[0,1],take:.82,most:.46}); const body=any(T,f=>f.m===5?1:.001); L.ribbon([0,1.36,z0+.06],[0,.62,z0-.1],.1,.14,16,{...body,c:body.c.map(v=>v*.5)},0);
      const N=by(f=>f.b===17),V=N.flatMap(f=>f.v.map(v=>v.p)); if(V.length){ const top=V.reduce((a,p)=>p[1]>a[1]?p:a),nose=V.reduce((a,p)=>p[2]-p[1]*.35>a[2]-a[1]*.35?p:a),H=[0,top[1]-.16,top[2]-.02],E=[0,nose[1]+.02,nose[2]-.06]; L.tube(N,[[0,1.38,z1-.16],[0,lerp(1.38,H[1],.6),lerp(z1-.1,H[2],.55)],H],[16,17,17],q?5:4,{turn:.5,take:.75,most:.27,cap:[1]}); L.tube(N,[H,E],[17,17],4,{turn:.5,cap:[0,1],take:.7,most:.17}); }
      for(let i=0;i<4;i++){ const g=i%2?-1:1,fr=i<2,b=18+i*2,G=by(f=>f.b===b||f.b===b+1),J=[[g*.17,1.12,fr?.14:-.95],[g*.245,.52,fr?.08:-1.32],[g*.244,.03,fr?.09:-1.24]]; if(!G.length) continue; if(q) L.tube(G,J,[b,b+1,b+1],3,{take:.7,most:.17}); else for(const[k,wa,wb]of[[0,.24,.13],[1,.13,.11]]) L.ribbon(J[k],J[k+1],wa,wb,b+k,any(G,f=>f.b===b+k?1:.001)); } }
    return made[id]=L.done(); }

  // The same colours seen from afar: shapes on a grid, hung on the wind from the pole.
  function flagged(L,A,id,q){ L.ribbon(A(-2.2),A(1.35),.036,.036,11,{c:[.2,.13,.07],t:[0,0],m:3},1); const at=i=>A(i); if(id==='tug'){ L.ribbon(at(1.35),at(.55),.16,.07,11,{c:[.55,.5,.38],t:[0,0],m:0}); L.ribbon(at(1.34),at(1.47),.1,.1,11,{c:[.6,.42,.1],t:[0,0],m:2}); return; }
    const F=TROOPS.FLAGS[id]||TROOPS.FLAGS.ottoman,nx=q?24:13,ny=q?20:11,W=1.3,Hh=1.1,V=new Map(),inside=(P,x,y)=>{ let s=0; for(let i=0;i<P.length;i++){ const a=P[i],c=P[(i+1)%P.length],k=(c[0]-a[0])*(y-a[1])-(c[1]-a[1])*(x-a[0]); if(Math.abs(k)<1e-12) continue; if(s&&Math.sign(k)!==s) return false; s=Math.sign(k); } return true; };
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ let col=null; for(const l of F) if(inside(l.p,(i+.5)/nx,(j+.5)/ny)) col=l.c; if(col===null) continue; const c=new THREE.Color(col),Q={c:[c.r,c.g,c.b],t:[0,0],m:0},v=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([a,b])=>L.v(at(1.33-b/ny*Hh),[0,0,1],Q,11,6,W,[a/nx,b/ny])); L.I.push(v[0],v[1],v[2],v[0],v[2],v[3]); } }

  /* ---- the material ---- */
  // The colour rules are those of crowdMat in world.js with every noise at its middle value, worked out once per corner instead of per pixel.
  const px={value:.001},HU={tRag:RAGT,tDet:TEX.det,tHorse:TEX.horse,tSkin:TEX.skin,tCloth:TEX.cloth,tGear:TEX.gear,uPx:px,uT:U.t,wind:{value:V(.93,0,.36)}};
  const PLACE=`attribute vec3 color; attribute vec4 iA,iB,aM; attribute vec2 iC; uniform highp sampler2D tRag; uniform float uPx,uT; uniform vec3 wind;
   void place(out vec3 P,out vec3 N){ float c=cos(iA.w),s=sin(iA.w),cp=cos(iC.x),sp=sin(iC.x),cr=cos(iC.y),sr=sin(iC.y); mat3 R=mat3(c*cr+s*sp*sr,cp*sr,-s*cr+c*sp*sr,-c*sr+s*sp*cr,cp*cr,s*sr+c*sp*cr,s*cp,-sp,c*cp); P=position; N=normal;
    if(iB.x>=0.){ int y=int(iB.x+.5),a=int(aM.x+.5)*3; vec4 r0=texelFetch(tRag,ivec2(a,y),0),r1=texelFetch(tRag,ivec2(a+1,y),0),r2=texelFetch(tRag,ivec2(a+2,y),0),q=vec4(P,1.); P=vec3(dot(r0,q),dot(r1,q),dot(r2,q)); N=vec3(dot(r0.xyz,N),dot(r1.xyz,N),dot(r2.xyz,N)); }
    P=R*P*iB.z+iA.xyz; N=normalize(R*N); float k=aM.z;
    if(k>.5&&k<2.5){ vec3 E=cameraPosition-P,sd=cross(N,E); float l=length(sd); sd=l>1e-4?sd/l:vec3(1.,0.,0.); float w=max(abs(aM.w),(k>1.5?.42:.5)*uPx*length(E))*sign(aM.w); vec3 F=cross(sd,N); F*=sign(dot(F,E)); P+=sd*w; N=normalize(F+sd*sign(aM.w)*.7); }
    else if(k>4.5&&k<5.5){ float t=uT*2.1+iB.y*40.,d=uv.y; P+=N*d*(.10*sin(t+position.x*3.)+.05*sin(t*1.9+d*4.)); }
    else if(k>5.5){ float d=uv.x,t=uT*4.2+iB.y*40.; vec3 W=normalize(wind+vec3(.25*sin(uT*.37+iB.y*9.),0.,.25*cos(uT*.31))),S=vec3(-W.z,0.,W.x); float a=aM.w*iB.z,f=sin(t-d*6.)*.13*d+sin(t*.6-d*3.)*.1*d; P+=W*d*a*.93+S*f*a+vec3(0.,-.16*d*d*a+.03*sin(t-d*5.)*d,0.); N=normalize(S+W*cos(t-d*6.)*.55); } }`;
  function dress(m,depth){ m.onBeforeCompile=s=>{ Object.assign(s.uniforms,HU); s.vertexShader=PLACE+`\n varying vec3 hC; varying vec4 hM; varying vec2 hT; uniform sampler2D tDet,tHorse,tSkin,tCloth,tGear;
   void hue(){ vec3 k=color; float m=aM.y,s=fract(iB.y),dye=floor(iB.y),y=position.y; float c=m>13.5?6.:m>11.5?5.:m>9.5?1.:m>8.5?3.:m>5.5?0.:m; vec3 dt=textureLod(tDet,vec2(.5),9.).rgb*2.; float ro=.62,me=0.; hT=uv; hM=vec4(0.,0.,1.,aM.z>4.5?.25:0.);
     if(m>11.5&&m<13.5){ k*=.84+.3*s; k*=.98; if(aM.z>3.5&&aM.z<4.5) hM.w=1.; else k*=textureLod(tGear,uv,5.).rgb; ro=.7; }
     else if(m>6.5&&m<9.5){ float l=textureLod(tCloth,uv,6.).b; k*=(m>8.5?.5+.7*l:.34+.95*l*l)*.98*mix(1.,dt.r,.25)*(.84+.32*s); ro=.85; }
     else if(m>10.5){ float tn=fract(s*3.7); k*=textureLod(tSkin,uv,5.).rgb*mix(vec3(1.04,1.,.97),vec3(.78,.68,.6),tn*tn)*.97; ro=.58; }
     else if(c<.5){ k*=.82*mix(1.,dt.r,.3)*(.82+.36*s); ro=.95; } else if(c<1.5){ k*=.965*(.74+.36*s)*mix(1.,dt.g,.22); ro=.58; } else if(c<2.5){ k*=.825*mix(1.,dt.b,.75)*(1.+.4*uv.x)*(1.-.75*uv.y); ro=clamp(.37+.25*(dt.b-.8)-.12*uv.x+.3*uv.y,.3,.95); me=.72; }
     else if(c<3.5){ k*=.86*mix(1.,dt.g,.8); ro=.6; } else if(m>4.5&&m<5.5) k*=textureLod(tHorse,uv,4.).rgb*1.5; else { k*=.46; ro=.48; me=.6; }
     if(c<1.5&&m<9.5){ float l=dot(k,vec3(.3,.59,.11)); k=mix(vec3(l),k,c<.5?.74:.86)*(c<.5?.78:.9); }
     if(dye>.5&&aM.z<4.5&&(c<.5||m>11.5&&m<12.5&&uv.x>.25&&uv.x<.5&&uv.y<.25)){ float a=(fract(s*31.7)-.5)*dye*.5,e=cos(a),q=sin(a)*.57735,g=dot(k,vec3(.33333))*(1.-e); k=max(vec3(.01),k*e+g+q*(k.gbr-k.brg)); }
     if(c<.5||m>11.5&&m<12.5){ vec3 f=aM.z>4.5?vec3(.5,.7,.5):fract(s*vec3(5.3,9.1,23.7)); k=mix(k,dot(k,vec3(.3,.59,.11))*vec3(1.16,1.,.8),.18+.36*f.x*f.x)*mix(.7,1.12,f.y)*(1.+.2*(f.z-.5)*vec3(1.,.1,-1.)); }
     float mud=aM.z>4.5?0.:smoothstep(.75,0.,y+.07); k=mix(k,vec3(.13,.095,.06)*.95,mud*.72); ro=mix(ro,.95,mud*.7); me*=1.-mud*.9; hC=k; hM.x=ro; hM.y=me; hM.z=iB.w; }\n`+s.vertexShader.replace('#include <beginnormal_vertex>','vec3 hP,objectNormal; place(hP,objectNormal); hue();').replace('#include <begin_vertex>','vec3 transformed=hP;');
    s.fragmentShader='#define LG_MAN\n varying vec3 hC; varying vec4 hM; varying vec2 hT; uniform sampler2D tGear;\n'+s.fragmentShader.replace('#include <color_fragment>',`{ float d=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(hM.z<.999&&(hM.z>=0.?d>=hM.z:d<-hM.z)) discard; } diffuseColor.rgb=hC; if(hM.w>.5) diffuseColor.rgb=gl_FrontFacing?hC*texture2D(tGear,hT).rgb:vec3(.085,.055,.032);`)
     .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      if(hM.w>.1&&hM.w<.4) reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*max(0.,-dot(normal,directionalLights[0].direction))*.3; // the sun shines through the cloth of a flag
      #endif`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=hM.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=hM.y;'); }; m.customProgramCacheKey=()=>'horde'; return m; }
  const mat=dress(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,envMapIntensity:.8}));

  // The detailed bodies, with corners shared between triangles so that the graphics card moves each of them once.
  const welded={};
  function weld(u,q){ const id=u+q; if(welded[id]) return welded[id]; const g=unitGeo(u,q),A=Object.entries(g.attributes),n=g.attributes.position.count,w=A.reduce((a,[,b])=>a+b.itemSize,0),f=new Float32Array(n*w); let o=0; for(const[,b]of A){ const k=b.itemSize,s=b.array; for(let i=0;i<n;i++) for(let j=0;j<k;j++) f[i*w+o+j]=s[i*k+j]; o+=k; }
    const I=new Int32Array(f.buffer),S=1<<Math.ceil(Math.log2(n*2)),T=new Int32Array(S).fill(-1),ix=new Uint32Array(n),keep=[]; for(let i=0;i<n;i++){ let h=0; for(let j=0;j<w;j++) h=Math.imul(h^I[i*w+j],0x9E3779B1),h^=h>>>15; h&=S-1; for(;;){ const k=T[h]; if(k<0){ T[h]=keep.length; ix[i]=keep.length; keep.push(i); break; } let same=true,e=keep[k]*w; for(let j=0;j<w;j++) if(I[e+j]!==I[i*w+j]){ same=false; break; } if(same){ ix[i]=k; break; } h=(h+1)&(S-1); } }
    const r=new THREE.BufferGeometry(); for(const[k,b]of A){ const c=b.itemSize,a=new Float32Array(keep.length*c); for(let i=0;i<keep.length;i++) for(let j=0;j<c;j++) a[i*c+j]=b.array[keep[i]*c+j]; r.setAttribute(k,new THREE.BufferAttribute(a,c)); } r.setIndex(new THREE.BufferAttribute(keep.length<65536?new Uint16Array(ix):ix,1)); r.boundingSphere=g.boundingSphere; r.tri=n/3; return welded[id]=r; }
  // The light body as a shadow caster for men who are still drawn in detail.
  const casters={}; function caster(u){ if(casters[u]) return casters[u]; const g=light(u,1,true),r=new THREE.BufferGeometry(),M=g.attributes.aM.array,n=M.length/4,P=new Float32Array(n*3),B=new Float32Array(n*3); for(let i=0;i<n;i++){ P[i*3]=9; B[i*3]=B[i*3+1]=M[i*4]; } r.setAttribute('position',g.attributes.position); r.setAttribute('normal',g.attributes.normal); r.setAttribute('uv',g.attributes.uv); r.setAttribute('aP',new THREE.BufferAttribute(P,3)); r.setAttribute('aW',new THREE.BufferAttribute(new Float32Array(n*3),3)); r.setAttribute('aB',new THREE.BufferAttribute(B,3)); r.setIndex(g.index); r.tri=g.index.count/3; return casters[u]=r; }

  /* ---- under their feet ---- */
  // Too far for real shadows: each man gets a soft dark streak on the ground, pointing away from the sun, as long as the sun is low.
  const GN=220,GS=560,gt={value:null},hd={value:new THREE.Vector4()},hk={value:new THREE.Vector4()};
  const blobM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,uniforms:{...HZ,tT:{value:new THREE.Vector3()},tG:gt,sD:hd,sK:hk,fd:{value:0}},
    vertexShader:`attribute vec4 iP; attribute float iContact; varying vec2 q; varying float a; varying float nr; uniform sampler2D tG; uniform vec4 sD,sK; uniform float fd; ${HAZE}
     void main(){ nr=iContact; float k=abs(iP.w),L=sK.x*k*(1.-nr*.8),w=(iP.w<0.?.75:.34)*max(1.,k*.55); q=position.xy; vec2 d=sD.xy,s=vec2(-d.y,d.x); float u=mix(-w*1.25,L+w*.4,position.y*.5+.5); vec2 p=iP.xz+d*u+s*position.x*w*1.35; vec2 g=(p/${GS.toFixed(1)}+.5)*${GN.toFixed(1)}; float h=textureLod(tG,(g+.5)/${(GN+1).toFixed(1)},0.).r,h0=textureLod(tG,((iP.xz/${GS.toFixed(1)}+.5)*${GN.toFixed(1)}+.5)/${(GN+1).toFixed(1)},0.).r; vec3 P=vec3(p.x,max(h,h0-1.5)+.04,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); vec3 v=P-cameraPosition; a=(1.-hazeF(v,hzY,fd)); q.y=u/max(L,.01); q.x=position.x; }`,
    fragmentShader:`varying vec2 q; varying float a; varying float nr; uniform vec4 sK; uniform vec3 tT; void main(){ float b=exp(-3.5*q.x*q.x),f=smoothstep(1.15,.25,q.y)*smoothstep(-.3,.05,q.y*max(.35,sK.x)),c=exp(-(q.x*q.x*3.+q.y*q.y*sK.x*sK.x*5.)); float o=max(b*f*sK.y*(1.-nr),c*sK.z)*a; if(o<.01) discard; gl_FragColor=vec4(mix(vec3(1.),tT,o),1.); }`});
  const blobG=new THREE.BufferGeometry(); blobG.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,0,0,-1,0,0,1,1,0,-1,1,0],3)); blobG.setIndex([0,1,2,0,2,3,3,2,4,3,4,5]);
  function ground(){ const n=GN+1,d=new Uint16Array(n*n),h=THREE.DataUtils.toHalfFloat; for(let j=0;j<n;j++) for(let i=0;i<n;i++) d[j*n+i]=h(H((i/GN-.5)*GS,(j/GN-.5)*GS)); gt.value?.dispose(); const t=gt.value=new THREE.DataTexture(d,n,n,THREE.RedFormat,THREE.HalfFloatType); t.magFilter=t.minFilter=THREE.LinearFilter; t.unpackAlignment=2; t.needsUpdate=true; }

  /* ---- standards ---- */
  const C=(...h)=>h.map(v=>new THREE.Color(v)),box=(u,v,e)=>u<e||u>1-e||v<e||v>1-e;
  // How each army's colours look: hung from a bar, or flying from the pole. u runs across, v down.
  const FLAG=(()=>{ const[red,gold,wht,blu,grn,pur,blk,tan]=C(0x9c1f1a,0xd2a23a,0xe9e2d0,0x23408a,0x2e5c3c,0x5a2a72,0x1c1a1a,0xb9924f),hung=(f,w=.82,h=.9)=>({f,w,h}),fly=(f,w=1.5,h=1.1,tails)=>({f,w,h,fly:1,tails}); const sun=(a,b)=>(u,v)=>Math.hypot(u-.5,v-.45)<.24?b:box(u,v,.09)?b:a,X=(a,b)=>Object.assign((u,v)=>Math.abs(u-.5)>Math.abs(v-.5)?a:b,{slant:1});
    const norm=(a,b)=>fly((u,v)=>Math.abs(u-.3)<.07||Math.abs(v-.5)<.11?b:a,1.35,.72,1),tri=fly((u,v)=>u<.34?blu:u<.67?wht:red,1.35,1.35),geo=fly((u,v)=>Math.abs(u-.4)<.09||Math.abs(v-.5)<.11?red:wht,1.5,1.1);
    return {hoplite:hung((u,v)=>box(u,v,.08)?gold:red,.7,.7),persian:hung(X(gold,red)),parcher:hung(X(gold,grn)),immortal:hung(X(gold,pur)),legionary:hung((u,v)=>v>.84?gold:box(u,v,.07)||v>.42&&v<.52?gold:red),phalangite:hung(sun(blu,gold)),celt:hung((u,v)=>(v*5|0)%2?grn:wht,.6,.9),african:hung(sun(pur,wht)),cavalry:hung(sun(pur,gold),.6,.6),huscarl:norm(gold,red),norman:norm(wht,blu),narcher:norm(wht,red),knight:norm(red,gold),
      manatarms:{...fly(()=>blu,1.3,1.25),lily:gold},english:geo,longbow:geo,russian:fly((u,v)=>Math.abs(u-.5)<.16||Math.abs(v-.5)<.16?wht:Math.hypot(u-.5,v-.5)<.25?gold:grn,1.5,1.4),french:tri,guard:tri,cuirassier:fly(tri.f,.8,.8),romancav:hung((u,v)=>v>.84||box(u,v,.07)?gold:red,.55,.6),fyrd:norm(wht,red),frknight:{...fly(()=>blu,.9,.9),lily:gold},frcrossbow:{...fly(()=>blu,1.3,1.25),lily:gold},cossack:fly((u,v)=>box(u,v,.1)?wht:Math.abs(u-.4)<.07||Math.abs(v-.5)<.09?wht:blu,.9,.9,1),ruscuir:fly((u,v)=>Math.hypot(u-.5,v-.5)<.17?gold:box(u,v,.07)?gold:wht,.6,.6)}; })();
  // Armies with painted colours of their own (troops.js) have men to carry them; for the rest one is given to a man here.
  const flagOf=u=>FLAG[u]?u:FLAG[UNITS[u].of]?UNITS[u].of:null;
  const poles={}; function standard(u){ u=flagOf(u); if(poles[u]) return poles[u]; const f=FLAG[u],L=new Light(),oy=UNITS[u].horse?HORSE.back-.86:0,x=.15,z=-.17,Y=3.45+oy,y0=.8+oy,wood={c:[.13,.075,.04],t:[0,0],m:3},br={c:[.5,.3,.08],t:[.3,.1],m:2},col=q=>({c:[q.r,q.g,q.b],t:[0,0],m:0});
    const rod=(A,B,r,q,K=5)=>{ const d=B.map((v,i)=>v-A[i]),l=Math.hypot(...d),e=d.map(v=>v/l),s=Math.abs(e[1])>.5?[1,0,0]:[0,1,0],t=[e[1]*s[2]-e[2]*s[1],e[2]*s[0]-e[0]*s[2],e[0]*s[1]-e[1]*s[0]]; const R=[];for(let j=0;j<K;j++){ const a=j/K*2*PI,n=s.map((v,i)=>v*Math.cos(a)+t[i]*Math.sin(a)); R.push([L.v(A.map((v,i)=>v+n[i]*r),n,q,1),L.v(B.map((v,i)=>v+n[i]*r),n,q,1)]); } for(let j=0;j<K;j++){ const[a,b]=R[j],[c,d]=R[(j+1)%K]; L.I.push(a,c,d,a,d,b); } };
    rod([x,y0,z],[x,Y,z],.018,wood); rod([x,Y,z],[x,Y+.2,z],.03,br,4); const W=f.w,Hh=f.h,nx=f.fly?14:12,ny=f.fly?10:12,top=Y-(f.fly?.04:.16); if(!f.fly) rod([x-W/2-.05,top+.015,z],[x+W/2+.05,top+.015,z],.014,wood,4);
    const at=(s,t,q,o=0)=>f.fly?L.v([x,top-t*Hh,z+o],[0,0,1],q,1,6,W,[s,t]):L.v([x+(s-.5)*W,top-t*Hh,z],[0,0,1],q,1,5,0,[s,t]);
    // every cell is cut along the diagonal that points at the middle, so that slanting edges come out straight
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ if(f.tails&&i+.5>nx/2&&((j+.5)/ny*6|0)%2) continue; const a=[i,j],b=[i+1,j],c=[i+1,j+1],d=[i,j+1],T=(i+.5-nx/2)*(j+.5-ny/2)>0?[[a,c,b],[a,d,c]]:[[a,d,b],[d,c,b]]; for(const t of T){ const q=col(f.f.slant?f.f((t[0][0]+t[1][0]+t[2][0])/3/nx,(t[0][1]+t[1][1]+t[2][1])/3/ny):f.f((i+.5)/nx,(j+.5)/ny)); L.I.push(...t.map(p=>at(p[0]/nx,p[1]/ny,q))); } }
    if(f.lily) for(const[u,v]of[[.3,.3],[.72,.3],[.51,.7]]) for(const o of[-.02,.02]) for(const[du,dv,w,h]of[[0,-.02,.05,.17],[-.085,-.01,.035,.1],[.085,-.01,.035,.1],[0,.045,.1,.02],[0,.11,.035,.06]]){ const q=col(f.lily),k=[[du,dv-h],[du-w,dv],[du,dv+h],[du+w,dv]].map(p=>at(u+p[0],v+p[1],q,o)); L.I.push(k[0],k[1],k[2],k[0],k[2],k[3]); }
    return poles[u]=L.done(); }
  // One man in about seventy carries one.
  let counted=0,tally={}; function bearers(){ if(men.length<counted){ counted=0; tally={}; } for(;counted<men.length;counted++){ const s=men[counted]; if(s.boss||s.out||s.d.gun||!flagOf(s.u)) continue; const k=(s.d.of||s.u)+(s.w?waves.indexOf(s.w):'a'),n=tally[k]=(tally[k]||0)+1; if(n%70===12) s.std=1; } }

  /* ---- who is drawn how ---- */
  let crew={},turn=0,farK=1,midK=1,drawn=[0,0,0,0,0],force=null; const RIM=()=>force?force:gfx==='high'?[11,40,62,95]:gfx==='medium'?[6,25,42,72]:[3.2,13,22,42];
  // Everything needed to draw one kind of soldier. Made when a battle loads, or the first time one is seen.
  function enlist(u,n=32){
    if(crew[u]) return crew[u];
    const d=UNITS[u],lone=!d.s||!!d.gun||d.boss,big=d.h>2,f=big?1.4:1;
    const near=[2,1,0].map(q=>weld(u,d.boss?q||1:q));
    const bodies=lone?null:[light(u,1),light(u,0)];
    if(bodies) for(const g of bodies) g.tri=g.index.count/3;
    const k=CROWD.kind(u,{
      n,near,light:bodies,lightMat:mat,caster:lone?null:caster(u),f,
      up:d.h>4?d.h/2:big?1.3:1,r:d.s?big?2.7:3.2:Math.max(3,d.h*1.5),blob:1
    });
    // Some regiments already have standard bearers in their ranks.
    const std=lone||!flagOf(u)?-1:CROWD.kind('standard of '+u,{
      n:Math.ceil(n/70)+1,light:[standard(u)],lightMat:mat,up:2.6,r:3
    });
    types[u]=near.map(geometry=>({count:0,geometry}));
    return crew[u]={lone,f,n:[0,0,0,0,0],near,light:bodies,k,std};
  }
  function load(us){
    crew={}; counted=0; tally={}; farK=midK=1; ground();
    const counts={};
    for(const s of men) counts[s.u]=(counts[s.u]||0)+1;
    CROWD.clear();
    CROWD.blobs(blobG,blobM);
    for(const u of us) enlist(u,Math.max(8,counts[u]||0));
    CROWD.prune();
    // Keep only this battle's welded bodies and the loose triangles needed by ragdoll.js.
    for(const u in UNITS){
      const active=us.has(u);
      for(const q of [0,1,2]){
        if(!active||q>0) delete geoCache[u+q];
        if(!active){
          delete welded[u+q];
          delete made[u+q];
          delete made[u+q+'s'];
        }
      }
      if(!active) delete casters[u];
    }
    fresh=true;
  }

  // Four inward-facing planes for the early visibility check, relative to the camera.
  const PL=new Float32Array(16);
  function planes(){
    camera.updateMatrixWorld();
    const e=camera.projectionMatrix.elements,w=camera.matrixWorld.elements;
    function put(offset,x,y,z){
      const scale=1/Math.hypot(x,y,z);
      x*=scale; y*=scale; z*=scale;
      PL[offset]=w[0]*x+w[4]*y+w[8]*z;
      PL[offset+1]=w[1]*x+w[5]*y+w[9]*z;
      PL[offset+2]=w[2]*x+w[6]*y+w[10]*z;
    }
    put(0,e[0],0,e[8]-1);
    put(4,-e[0],0,-e[8]-1);
    put(8,0,e[5],e[9]-1);
    put(12,0,-e[5],-e[9]-1);
  }
  // Settle the triangle budgets before the first frame. The camera and the men stay still
  // during these estimates. Only the final pass needs poses, flags, or uploads.
  let fresh=false;
  function draw(){
    planes();
    bearers();
    if(fresh&&men.length){
      fresh=false;
      for(let i=0;i<16;i++) pass(true);
      turn+=3;
    }
    pass(false);
  }
  function pass(dry){
    if(!dry){
      ANIM.begin();
      if(typeof KEY!=='undefined') KEY.begin();
      turn++;
    }
    const c=camera.position,cx=c.x,cy=c.y,cz=c.z;
    for(const k in crew) crew[k].n.fill(0);
    const rim=RIM(),magnification=typeof SNIPER==='undefined'?1:SNIPER.zoom();
    const halfFov=Math.tan(camera.fov*PI/360);
    const zoom=magnification>1?1/magnification:Math.min(1,halfFov/.7);
    const R1=rim[0]*PERF.near.k*magnification,R2=rim[1]*PERF.mid.k*magnification;
    const R3=Math.max(R2+4,rim[2]*farK)/zoom,R4=Math.max(R3+4,rim[3]*midK/zoom);
    // In a crush the living keep the detail and the dead give it up.
    const still=.3+.7*Math.min(PERF.mid.k,PERF.near.k*1.3,1);
    const shadowRange2=LIGHT.q?(CROWD.gpu?50*50:26*26):0;
    if(!dry){
      px.value=2*halfFov/(innerHeight*renderer.getPixelRatio());
      CROWD.view(R1,R2,R3,R4,still);
    }
    let previous=null,group=null,flags=0;
    const N=men.length,D=CROWD.room(N);
    for(let i=0,o=0;i<N;i++,o+=CROWD.ST){
      const s=men[i],st=s.st;
      if(st==='gone'||st==='wait'){
        if(!dry) D[o+15]=0;
        continue;
      }
      const ex=s.x-cx,ey=s.y+1-cy,ez=s.z-cz,d2=ex*ex+ey*ey+ez*ez;
      // A nearby soldier outside the view can still cast a shadow into it.
      const r=d2>90*90?-3.2:-6;
      const off=ex*PL[0]+ey*PL[1]+ez*PL[2]<r||ex*PL[4]+ey*PL[5]+ez*PL[6]<r||
                ex*PL[8]+ey*PL[9]+ez*PL[10]<r||ex*PL[12]+ey*PL[13]+ez*PL[14]<r;
      if(off&&(dry||d2>shadowRange2)){
        if(!dry) D[o+15]=0;
        continue;
      }
      if(s.u!==previous){
        previous=s.u;
        group=crew[s.u]||enlist(s.u);
      }
      const d=Math.sqrt(d2),f=group.f,near=st==='dead'?f*still:f;
      const level=d<R1*near?0:d<R2*near?1:group.lone||d<R3*f?2:d<R4*f?3:4;
      if(!off) group.n[level]++;
      if(dry) continue;

      // Update distant poses on alternate frames, unless the soldier just entered the view.
      const reuse=level>2&&s.dLv>2&&s.dSeen===turn-1&&s.dRow>=0&&((i+turn)&1);
      if(s.rag>=0) s.dRow=-1;
      else if(!reuse) s.dRow=ANIM.row(s,off?99:s.key?Math.min(d/magnification,6):d/magnification);
      s.dSeen=turn; s.dLv=level;
      man(D,o,s,s.dRow,s.y,group.k);
      if(!CROWD.gpu) CROWD.place(i,group.k,off);
      if(s.key&&!off&&!(s.rag>=0)&&typeof KEY!=='undefined') KEY.dress(s,s.dRow,CROWD.matrix(o),0);
      if(s.std&&group.std>=0&&!off){
        const flag=N+flags;
        if(flag>=CROWD.MAX) continue;
        flags++;
        const j=flag*CROWD.ST;
        if(st==='dead'){
          s.stdT??=time;
          const e=Math.min(1,(time-s.stdT)*1.4);
          man(D,j,s,-1,s.y,group.std);
          D[j]=s.x; D[j+1]=H(s.x,s.z)+.2*e; D[j+2]=s.z; D[j+3]=s.sc;
          D[j+4]=s.yaw; D[j+5]=1.52*e*e; D[j+6]=0; D[j+13]=-1;
        } else {
          s.stdT=undefined;
          man(D,j,s,s.dRow,s.y,group.std);
        }
        if(!CROWD.gpu) CROWD.place(flag,group.std,false);
      }
    }
    if(!dry){
      const dir=sunL.userData.d,length=Math.hypot(dir.x,dir.z)||1;
      const soft=battle.sky==='rain',sky=LIGHT.now;
      // Removing direct sunlight leaves skylight. Match its colour in both linear and direct passes.
      const tint=blobM.uniforms.tT.value;
      for(let i=0;i<3;i++){
        const fraction=sky.up[i]/(sky.up[i]+sky.sun[i]*dir.y);
        tint.setComponent(i,composer?fraction:Math.pow(fraction,.45));
      }
      hd.value.set(-dir.x/length,-dir.z/length,0,0);
      hk.value.set(soft?.5:Math.min(4.2,1.75*length/Math.max(.05,dir.y)),soft?.5:.95,.6,0);
      blobM.uniforms.fd.value=scene.fog.density;
    }
    // Apply the remaining two triangle budgets to the outer rings.
    let coarse=1,light=1;
    drawn=[0,0,0,0,0];
    for(const k in crew){
      const q=crew[k];
      for(let i=0;i<5;i++) drawn[i]+=q.n[i];
      for(let i=0;i<3;i++) types[k][i].count=q.n[i];
      coarse+=q.n[2]*q.near[2].tri;
      if(q.light) light+=q.n[3]*q.light[0].tri;
    }
    const budget=gfx==='high'?[300e3,190e3]:gfx==='medium'?[150e3,110e3]:[40e3,40e3];
    const pull=(k,w)=>k+(clamp(k*Math.sqrt(w),.25,1)-k)*(w<1?.2:.02);
    farK=pull(farK,budget[0]*PERF.ease/coarse);
    midK=pull(midK,budget[1]*PERF.ease/light);
    PERF.rings(types);
    if(dry) return;
    if(typeof KEY!=='undefined') KEY.end();
    ANIM.end();
    BEAST.send(); BEAST.drawWounds();
    CROWD.send(N+flags);
  }
  function man(D,o,s,row,y,k){ D[o+7]=s.seed*.999+(s.d.dye||0); D[o+12]=0; D[o+14]=k; D[o+15]=s.st==='dead'?3:s.st==='hurt'?2:1;
    // Library poses use the soldier's own bearing and the local slope. Rapier has already turned live bodies.
    if(s.lib) row=s.rag;
    else if(s.rag>=0){ D[o]=s.ax; D[o+1]=s.ay; D[o+2]=s.az; D[o+3]=1; D[o+4]=D[o+5]=D[o+6]=0; D[o+13]=s.rag; return; }
    if(row<0&&s.st!=='dead') y+=Math.abs(Math.cos(s.ph))*.045*s.stride*(s.d.h>2?2:1);
    D[o]=s.x; D[o+1]=y; D[o+2]=s.z; D[o+3]=s.lib?1:s.sc; D[o+4]=s.yaw; D[o+5]=s.pitch; D[o+6]=s.roll; D[o+13]=row; if(row>=0) return;
    if(s.st==='dead'&&s.pose){ const f=s.air?1:clamp(s.dt*2.5,0,1),p=s.pose; D[o+8]=p[0]; D[o+9]=p[1]*f; D[o+10]=p[2]*f; D[o+11]=p[3]*f; D[o+12]=p[4]*f; } else { D[o+8]=s.ph; D[o+9]=s.stride; D[o+10]=Math.sin(s.atk*PI); D[o+11]=s.cr+.02*Math.sin(time*1.7+s.seed*9); D[o+12]=s.fear; } }
  return {draw,load,enlist,light,caster,get crew(){ return crew; },get drawn(){ return drawn; },set rim(v){ force=v; },mat,stat:()=>drawn.join('/')+' farK '+farK.toFixed(2)+'/'+midK.toFixed(2)+' light '+Object.keys(crew).map(k=>crew[k].light?k+':'+crew[k].light.map(l=>l.tri).join('/'):'').join(' ')};
})();
function crowdDraw(){ HORDE.draw(); }
