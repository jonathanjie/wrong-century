// What the nearer soldiers wear and carry, and the war elephant and field gun: curved sheets, swept tubes and riveted edges fitted to the
// scanned body. units.js calls GEAR.man for the two nearer detail levels; GEAR.far does the far level, and ragdoll.js measures that.
// Surfaces added here: 12 cut from the gear sheet (assets/gear_c.webp), 13 hair coloured per man, 14 elephant hide. For metal, uv is [edge wear, grime].
const GEAR=(()=>{
  const PI=Math.PI,sin=Math.sin,cos=Math.cos,ab=Math.abs,mx=Math.max,mn=Math.min,mix=(a,b,t)=>a+(b-a)*t,sm=ease,ST=0xa9a8a3,IRON=0x6e6b66,BRS=0xb5853c,LE=0x6b4427,DK=0x2a1c12,GOLD=0xd0a040,ASH=0x9a7650,WAL=0x6a4428;
  const MAIL=0x8d8c88; for(const[c,m]of[[ST,2],[IRON,2],[BRS,2],[GOLD,2],[MAIL,4]]) SURF.set(c,m); const cc={},rgb=c=>cc[c]||(cc[c]=(q=>[q.r,q.g,q.b])(new THREE.Color(c)));
  const S={lambda:0,moon:1,star:2,arms:3,scutum:4,celt:5,norman:6,cross:7,wicker:8,gilt:9,back:10,wood:11,leather:12,linen:13,hair:14,bend:15};
  const at=(k,u,v)=>[(k%4+.012+.976*u)/4,1-((k>>2)+1-.012-.976*v)/4]; // a point on one tile of the gear sheet
  const G=x=>Math.exp(-x*x),tri=x=>1-ab(((x%2)+2)%2-1),hash=(a,b=0)=>{ const s=sin(a*127.1+b*311.7)*43758.5453; return s-Math.floor(s); };
  const V3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nm=a=>{ const l=Math.hypot(...a)||1; return [a[0]/l,a[1]/l,a[2]/l]; };
  let crestOn=false; const onHorse=(y,z)=>[16,17,ease(.05,.45,z+(y-1.4)*.25)]; // mane and bridle bend with the horse's neck
  let soft=false; // cloth and mail on the head bends with the neck and stays on a falling man; hard helmets come off
  // A curved sheet. fn(u,v) gives points; it faces away from o.c. Options: col, m, part, tile or uv(u,v,p), k(u,v,p) shade, wrap, back:{col,d,...} for an inner face.
  function sheet(b,nu,nv,fn,o){
    const W=nu+1,P=[],N=[]; for(let j=0;j<=nv;j++) for(let i=0;i<W;i++){ P.push(fn(i/nu,j/nv,i,j)); N.push([0,0,0]); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ if(o.thin?.(i,j)) continue; const a=j*W+i,q=[a,a+1,a+W+1,a+W],n=cr(V3(P[q[2]],P[q[0]]),V3(P[q[3]],P[q[1]])); for(const k of q) for(let t=0;t<3;t++) N[k][t]+=n[t]; }
    if(o.wrap) for(let j=0;j<=nv;j++){ const a=N[j*W],c=N[j*W+nu]; for(let t=0;t<3;t++) a[t]=c[t]=a[t]+c[t]; }
    for(const v of[0,nv]) if(Math.hypot(...V3(P[v*W],P[v*W+(nu>>1)]))<1e-5){ const s=[0,0,0]; for(let i=0;i<W;i++) for(let t=0;t<3;t++) s[t]+=N[v*W+i][t]; for(let i=0;i<W;i++) N[v*W+i]=s.slice(); }
    const c0=typeof o.c==='function'?o.c:null,c=!c0&&o.c||P.reduce((s,p)=>[s[0]+p[0]/P.length,s[1]+p[1]/P.length,s[2]+p[2]/P.length],[0,0,0]); let f=0; P.forEach((p,i)=>{ const e=c0?c0(i%W,i/W|0):c; f+=(p[0]-e[0])*N[i][0]+(p[1]-e[1])*N[i][1]+(p[2]-e[2])*N[i][2]; }); f=(f<0?-1:1)*(o.flip?-1:1);
    const face=(s,o,d)=>{ const m=o.m??(o.tile!==undefined?12:SURF.get(o.col)??0),C=rgb(o.col??0xffffff),start=b.a.length; for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*W+i,q=(f*s>0)?[a,a+1,a+W+1,a,a+W+1,a+W]:[a,a+W+1,a+1,a,a+W,a+W+1]; if(o.thin?.(i,j)) continue;
      for(const k of q){ const p=P[k],n=nm(N[k]),u=(k%W)/nu,v=(k/W|0)/nv,g=o.k?o.k(u,v,p):1,t=(b.bone2=crestOn?onHorse(p[1],p[2]):soft?[1,2,ease(1.49,1.57,p[1])]:null,o.uv?o.uv(u,v,p):o.tile!==undefined?at(o.tile,u,v):[.15,.1]); b.v(p[0]-n[0]*f*d,p[1]-n[1]*f*d,p[2]-n[2]*f*d,n[0]*f*s,n[1]*f*s,n[2]*f*s,C[0]*g,C[1]*g,C[2]*g,o.part??0,m,0,0,0,t[0],t[1]); } }
      b.bone2=null; if(o.base!==undefined) for(let i=start+1;i<b.a.length;i+=3) b.a[i]=o.base; };
    face(1,o,0); if(o.back&&(b.q>1||o.both&&b.q)) face(-1,{part:o.part,base:o.base,...o.back},o.back.d||.003);
  }
  // A tube through points. r is a radius or r(t). Options as above, plus flat: thickness of the second axis, n sides, up: direction of the first axis.
  function tube(b,pts,r,o){ const n=o.n||(b.q>1?6:4),rf=typeof r==='function'?r:()=>r,L=pts.length-1,F=[]; let up=o.up||null;
    pts.forEach((p,i)=>{ const t=nm(V3(pts[o.loop&&i===L?1:mn(L,i+1)],pts[o.loop&&!i?L-1:mx(0,i-1)])); if(!up) up=ab(t[1])<.9?[0,1,0]:[1,0,0]; const s=nm(cr(up,t)),q=cr(t,s); if(!o.up) up=q; F.push([p,o.up?q:s,o.up?s:q]); });
    sheet(b,n,L,(u,v,i,j)=>{ const[p,s,q]=F[j],a=(i%n)/n*2*PI+(o.a0||0),R=rf(j/L),x=cos(a)*R,y=sin(a)*R*(o.flat??1); return [p[0]+s[0]*x+q[0]*y,p[1]+s[1]*x+q[1]*y,p[2]+s[2]*x+q[2]*y]; },{wrap:1,...o,c:(i,j)=>pts[j],uv:o.uv||(o.tile!==undefined?(u,v)=>at(o.tile,.1+.5*tri(u*2),o.rep?tri(v*o.rep):v):(()=>[.35,.1]))});
  }
  // Smooth line through points.
  function curve(p,n){ const o=[]; for(let i=0;i<p.length-1;i++) for(let s=0;s<n;s++){ const t=s/n,a=p[mx(0,i-1)],b=p[i],c=p[i+1],d=p[mn(p.length-1,i+2)]; o.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3))); } o.push(p[p.length-1]); return o; }
  function stud(b,p,n,r,col,part=0){ n=nm(n); const s=nm(cr(ab(n[1])<.9?[0,1,0]:[1,0,0],n)),q=cr(n,s),C=rgb(col),m=SURF.get(col)??2,K=b.q>1?6:4,pt=(a,k,h)=>[0,1,2].map(j=>p[j]+(s[j]*cos(a)+q[j]*sin(a))*r*k+n[j]*r*h),no=(a,k)=>nm([0,1,2].map(j=>(s[j]*cos(a)+q[j]*sin(a))*k+n[j])),top=[0,1,2].map(j=>p[j]+n[j]*r*.7);
    for(let i=0;i<K;i++){ const a=i/K*2*PI,e=(i+1)/K*2*PI; for(const[P,N]of[[pt(a,1,0),no(a,1.2)],[pt(e,1,0),no(e,1.2)],[top,n]]) b.v(...P,...N,...C,part,m,0,0,0,.5,0); } }
  // Box with rounded corners.
  function pad(b,c,h,o){ const K=b.q>1?[16,8]:[10,5],e=o.e||.4,g=x=>Math.sign(x)*ab(x)**e; sheet(b,K[0],K[1],(u,v)=>{ const a=u*2*PI,t=(v-.5)*PI; let p=[g(cos(t))*g(sin(a))*h[0],g(sin(t))*h[1],g(cos(t))*g(cos(a))*h[2]]; if(o.rx){ const C=cos(o.rx),Q=sin(o.rx); p=[p[0],p[1]*C-p[2]*Q,p[1]*Q+p[2]*C]; } if(o.rz){ const C=cos(o.rz),Q=sin(o.rz); p=[p[0]*C-p[1]*Q,p[0]*Q+p[1]*C,p[2]]; } return [c[0]+p[0],c[1]+p[1],c[2]+p[2]]; },{wrap:1,uv:o.tile!==undefined?(u,v)=>at(o.tile,tri(u*2),v):undefined,...o}); }

  /* ---- the head ---- */
  const HD={zc:.064,a:.101,df:.118,db:.116,y1:1.708,h:.106};
  // Point on a helmet: th is the angle from the front, s 0..1 runs over the dome, 1..2 down the wall to the edge.
  function helm(q){ const d={...HD,...q},o=(th,s,out=0)=>{ let k=1,y; if(s<1){ const r=d.prof?d.prof(s):[sin(s*PI/2),cos(s*PI/2)]; k=r[0]; y=d.y1+d.h*r[1]; } else y=mix(d.y1,d.edge(th),s-1); return o.p(th,y,k,out); };
    o.p=(th,y,k=1,out=0)=>{ k*=(d.rad?d.rad(th,y):1)*(1+.006*sin(th*5+y*60)*sin(y*47+th*2)*(d.dent??1)); const c=cos(th),z=d.zc+c*(c>0?d.df:d.db)*k+c*out+(d.lean?d.lean(y):0); return [sin(th)*(d.a*k+out),y+(k<.4?out:0),z]; }; o.d=d; return o; }
  const wrapTh=(u,i)=>(u-.5)*2*PI;
  function bowl(b,H,o){ const[nu,nt,nw]=o.n||(b.q>1?[32,9,3]:[16,4,1]),T=o.th?[...o.th].sort((a,c)=>a-c):null,N=T?T.length-1:nu; sheet(b,N,nt+nw,(u,v,i,j)=>H(T?T[i]:wrapTh(u),j<=nt?j/nt:1+(j-nt)/nw),{wrap:1,c:[0,H.d.y1,H.d.zc],thin:T?(i,j)=>j>=nt&&T[i+1]-T[i]<.02:undefined,uv:o.tile!==undefined?undefined:(u,v)=>[sm(.8,1,v)*.5,.15+.3*sm(.5,.8,v)*(1-sm(.9,1,v))],back:{col:0x3a2a1e,tile:S.leather,d:.0035},...o}); }
  const arc=(H,y,t0,t1,n,out=.002)=>Array.from({length:n+1},(_,i)=>{ const t=mix(t0,t1,i/n); return H.p(t,typeof y==='function'?y(t):y,1,out); });
  const rim=(b,H,y,t0,t1,r,col,o={})=>tube(b,arc(H,y,t0,t1,b.q>1?(o.seg||28):(o.segm||12),o.out),r,{col,n:b.q>1?5:3,...o});
  // Skirts out from a helmet's edge: w(th) wide, d(th) down.
  function brim(b,H,t0,t1,w,d,col,o={}){ sheet(b,b.q>1?(o.seg||28):12,b.q>1?3:1,(u,v)=>{ const t=mix(t0,t1,u),p=H.p(t,H.d.edge(t)),W=w(t)*v; return [p[0]+sin(t)*W,p[1]-d(t)*v**(o.pw||1),p[2]+cos(t)*W]; },{col,both:1,c:[0,o.cy??1.5,.05],uv:(u,v)=>[sm(.6,1,v)*.6,.3*(1-v)],back:{col,d:.003,uv:()=>[0,.5]},...o}); if(o.edge!==0) tube(b,Array.from({length:(b.q>1?28:12)+1},(_,i)=>{ const t=mix(t0,t1,i/(b.q>1?28:12)),p=H.p(t,H.d.edge(t)),W=w(t); return [p[0]+sin(t)*W,p[1]-d(t),p[2]+cos(t)*W]; }),.0032,{col:o.ec||col,m:o.em,n:b.q>1?5:3,uv:()=>[.8,0]}); }
  function cheeks(b,H,t0,t1,yt,yb,col,o={}){ for(const s of[1,-1]){ const f=(u,v)=>{ const e=o.shape?o.shape(v):[0,1],t=mix(t0,t1,mix(e[0],e[1],u)),y=mix(yt,yb+(o.low?o.low(u):0),v); return H.p(s*t,y,1-(o.tuck??.2)*v*v,.004); }; sheet(b,b.q>1?7:4,b.q>1?7:4,f,{col,c:[0,1.6,.0],uv:(u,v)=>[.6*mx(sm(.75,1,ab(u*2-1)),sm(.85,1,v)),.25*v],back:{col:0x4a3320,tile:S.leather,d:.003}}); if(b.q>1){ const r=[]; for(let i=0;i<=8;i++) r.push(f(0,i/8)); for(let i=1;i<=6;i++) r.push(f(i/6,1)); for(let i=7;i>=0;i--) r.push(f(1,i/8)); tube(b,r,.0024,{col,n:4,uv:()=>[.8,0]}); stud(b,f(.5,.12),[s,0,.3],.005,col); } } }
  // Cloth, mail or felt over head, neck and shoulders, with an opening for the face.
  function coif(b,o){ soft=true; coifs(b,o); soft=false; }
  function coifs(b,o){ const R=[[1.794,.062,.002,.002,.002],[1.792,.062,.02,.026,.024],[1.785,.062,.035,.045,.04],[1.77,.062,.062,.078,.072],[1.735,.064,.09,.112,.104],[1.69,.064,.1,.117,.113],[1.64,.064,.1,.12,.112],[1.59,.06,.095,.134,.1],[1.555,.045,.094,.15,.092],[1.52,.025,.098,.122,.09],[1.49,.015,.118,.112,.1],[1.46,.012,.152,.115,.115],[1.425,.012,.186,.13,.126],[1.38,.012,.208,.15,.135]].filter(r=>r[0]>=(o.to??1.37)&&r[0]<=(o.from??2)),rows=b.q>1?R.flatMap((r,i)=>i?[r.map((v,j)=>(v+R[i-1][j])/2),r]:[r]):R,nv=rows.length-1,open=o.open??.8,g=o.grow||0,f=o.fold??.02;
    const P=(th,r)=>{ const y=r[0],low=sm(1.6,1.45,y),k=1+f*(low*(sin(th*7+y*9)+.6*sin(th*13-y*20))+.4*sin(y*70+th*3)),c=cos(th),G=g+(o.slump?o.slump(th,y):0)+low*(o.low??.01); return [sin(th)*(r[2]*k+G),y+low*(o.low??.01)*.9-low*f*.5*sin(th*5)*(y<1.43?1:0)+(o.peak?o.peak(th,y):0),r[1]+c*((c>0?r[3]:r[4])*k+G)]; },O=y=>{ const t=(y-(o.oc||1.648))/(o.oh||.088); return ab(t)<1?open*Math.sqrt(1-t*t):0; };
    sheet(b,b.q>1?30:14,nv,(u,v,i,j)=>{ const e=O(rows[j][0]); return P(mix(e,2*PI-e,u),rows[j]); },{c:[0,1.55,.03],k:(u,v)=>.8+.2*sm(0,.12,mn(u,1-u)),...(o.m===4?{}:{uv:o.tile!==undefined?(u,v)=>at(o.tile,tri(u*4),v):undefined}),back:{col:o.col,m:o.m,tile:o.m===4?undefined:o.tile,d:.004},...o.s,col:o.col,m:o.m,tile:o.tile});
    if(b.q>1&&open){ const e=[]; for(let i=0;i<=24;i++){ const a=i/24*2*PI,y=(o.oc||1.648)+(o.oh||.088)*cos(a),s=Math.sign(sin(a))||1,q=rows.reduce((m,r)=>ab(r[0]-y)<ab(m[0]-y)?r:m),j=mn(nv-1,mx(0,rows.findIndex(r=>r[0]<=y)-1)),A=rows[j],B=rows[j+1],t=(A[0]-y)/(A[0]-B[0]||1),r=A.map((v,k)=>mix(v,B[k],mx(0,mn(1,t)))); e.push(P(s*O(y),r)); } tube(b,e,.0042,{col:o.ec||o.col,m:o.m===4?12:o.m,tile:o.m===4?S.leather:o.tile,n:5}); } }
  // Upright or hanging hair: root(t) and tip(t) along the crest, w wide at the root.
  function mane(b,root,tip,w0,w1,col,o={}){ const nu=b.q>1?(o.seg||26):(o.segm||9),n=[[-1,0],[-1,.5],[-1,1],[0,1.06],[1,1],[1,.5],[1,0]],X=b.q>1?n:[n[0],n[2],n[3],n[4],n[6]]; sheet(b,nu,X.length-1,(u,v,i,j)=>{ const A=root(u),B=tip(u),[s,h]=X[j],hh=h*(h>=1?1-.07*hash(i,3+s):1),end=sm(0,.06,u)*sm(1,.94,u)*.8+.2; return [mix(A[0],B[0],hh)+s*mix(w0,w1,h)*end*(1+.3*(hash(i,j)-.5)*h),mix(A[1],B[1],hh),mix(A[2],B[2],hh)]; },{col,m:12,uv:(u,v)=>{ const h=X[Math.round(v*(X.length-1))]; return at(S.hair,tri(u*(o.rep||5)),h[1]*.94); },k:(u,v)=>.45+.65*X[Math.round(v*(X.length-1))][1],...o.s}); }
  // Beard and back hair grown from the scanned head. aW is how far each point moves out at full length; the shader picks a length for each man.
  // Centre line and half-width of the brow ridge on the shared head mesh.
  // A narrow strip follows the same face morph and head bone as the skin.
  const brow=[
    [.009,1.674,.162,.0008], [.013,1.675,.163,.0033],
    [.020,1.676,.162,.0037], [.030,1.678,.1605,.0036],
    [.038,1.679,.158,.0031], [.045,1.678,.153,.0026],
    [.051,1.675,.148,.0013], [.056,1.671,.140,.0003]
  ];
  function eyebrows(b){
    soft=true;
    for(const side of [-1,1]){
      sheet(b,brow.length-1,2,(u,v,i)=>{
        const [x,y,z,w]=brow[i];
        const lift=v===.5 ? .0016 : .0002;
        return [side*x,y+(2*v-1)*w,z+lift];
      },{
        c:[0,1.66,.06],m:13,
        uv:(u,v)=>at(S.hair,.1+.18*v+.14*u,.1+.8*u),
        k:(u,v)=>v===.5 ? .73 : .23
      });
    }
    soft=false;
  }
  function hair(b,two,o){
    const d=model((two?'rifle_':'shield_')+(b.q>1?'hi':'mid'));
    const n=d.p.length/3,M=new Float32Array(n);
    for(let i=0;i<n;i++){
      const x=d.p[i*3],y=d.p[i*3+1],z=d.p[i*3+2];
      if(Math.round(d.r[i]*255)||d.e[i]>.5||y<1.5) continue;
      if(o.back){
        // Stop behind the ear, leaving its outer rim visible in profile.
        const ear=sm(.064,.071,ab(x))*sm(.023,.041,z)*sm(1.69,1.667,y);
        M[i]=sm(.07,.045,z+.25*(y-1.69))*sm(1.585,1.61,y)*(1-ear);
      } else {
        M[i]=beardCoverage(x,y,z)*(o.min?sm(o.min,o.min+.025,y):1);
      }
    }
    for(let t=0;t<d.i.length;t+=3){
      if(M[d.i[t]]<.05&&M[d.i[t+1]]<.05&&M[d.i[t+2]]<.05) continue;
      const I=[d.i[t],d.i[t+1],d.i[t+2]];
      if(I.some(i=>d.e[i]>.5||Math.round(d.r[i]*255))) continue;
      for(const i of I){
        const a=i*3,x=d.p[a],y=d.p[a+1],z=d.p[a+2],nx=d.q[a],ny=d.q[a+1],nz=d.q[a+2];
        const low=o.back?0:sm(1.6,1.555,y)*M[i];
        const length=M[i]*o.len*(.9+.2*hash(Math.round(x*400),Math.round(y*400)));
        const shade=sm(0,1,M[i]);
        const inset=.002+.002*(1-M[i]);
        // Keep the texture continuous across the chin. Folding the UVs at
        // the midline turns the whiskers sideways on triangles that cross it.
        const u=o.back?tri(Math.atan2(x,z-.06)*1.8):.5+.47*sin(Math.atan2(x,z-.06));
        const v=o.back?(y-1.58)/.2:sm(1.51,1.65,y);
        b.bone2=[1,2,ease(1.49,1.57,y)];
        b.v(x-nx*inset,y-ny*inset,z-nz*inset,nx,ny-.15*low,nz,shade,shade,shade,0,13,
          nx*length,ny*length-low*.013,nz*length,...at(S.hair,u,v));
        b.bone2=null;
      }
    }
  }

  /* ---- helmets by kind ---- */
  const knob=(b,H,col,r=.012)=>{ const y=H.d.y1+H.d.h,z=H(0,0)[2]; b.cyl(r*.6,r*1.1,.014,col,0,y+.004,z,{m:2,seg:10}); b.sph(r,col,0,y+.018,z,{m:2,seg:10}); return [0,y+.024,z]; };
  const noseGuard=(b,H,y0,y1,w0,w1,col)=>{ const f=(u,v)=>{ const w=mix(w0,w1,v),t=(u*2-1)*w; return H.p(t,mix(y0,y1,v),1,.004+.004*cos((u-.5)*PI)); }; sheet(b,b.q>1?4:2,b.q>1?6:2,f,{col,c:[0,1.65,0],uv:(u,v)=>[.25+.6*ab(u*2-1),.1],back:{col:IRON,d:.004}}); if(b.q>1){ const e=[]; for(let i=0;i<=6;i++) e.push(f(0,i/6)); for(let i=6;i>=0;i--) e.push(f(1,i/6)); tube(b,e,.002,{col,n:4,uv:()=>[.8,0]}); } };
  const HELMS={
    corinth(b,s,col){ const te=.68,H=helm({a:.103,df:.126,db:.122,y1:1.712,h:.112,edge:t=>{ const a=ab(t); return a<te?1.687-.004*cos(a*5):mix(1.53,1.552,sm(te,2.4,a)); },rad:(t,y)=>1+.3*sm(1.605,1.545,y)**2*sm(.1,-.9,cos(t))+.035*mx(0,cos(t))**10-.05*sm(1.64,1.55,y)*sm(.3,-.2,ab(cos(t))-.2)}),B=b.q>1?28:12,th=[]; for(let i=0;i<=B;i++) th.push((i/B-.5)*2*PI); const snap=th.filter(t=>ab(ab(t)-te)>.06); for(const g of[1,-1]) snap.push(g*(te-.004),g*(te+.004));
      bowl(b,H,{col,th:snap,n:[0,b.q>1?10:4,b.q>1?6:2]}); noseGuard(b,H,1.69,1.602,.1,.15,col);
      for(const g of[1,-1]){ const f=(u,v)=>{ const t=mix(te+.01,.17+.1*v*v,u),top=1.643+.026*(1-u)**3-.006*sin(u*PI),bot=1.53-.028*u*u; return H.p(g*t,mix(top,bot,v),1+.05*u*v,.001); }; sheet(b,b.q>1?7:4,b.q>1?7:3,f,{col,c:[0,1.6,0],uv:(u,v)=>[.6*mx(sm(.8,1,u),sm(.12,0,v)),.2],back:{col:0x3a2a1e,tile:S.leather,d:.003}});
        if(b.q>1){ const e=[]; const top=H.p(g*te,1.684,1,.002); e.push(top,H.p(g*(te+.004),1.675,1,.002)); for(let i=0;i<=7;i++) e.push(f(i/7,0)); for(let i=1;i<=7;i++) e.push(f(1,i/7)); for(let i=6;i>=0;i--) e.push(f(i/7,1)); tube(b,e,.0026,{col,n:5,uv:()=>[.9,0]}); } }
      rim(b,H,t=>H.d.edge(t),-te+.01,te-.01,.0026,col,{seg:10,segm:5,uv:()=>[.9,0]}); rim(b,H,t=>H.d.edge(t),te+.01,2*PI-te-.01,.003,col,{uv:()=>[.9,0]}); if(b.q>1) rim(b,H,1.706,-PI,PI,.0022,col,{seg:36}); return H; },
    montef(b,s,col){ const H=helm({h:.1,edge:t=>1.686-.01*sm(.5,-1,cos(t)),rad:(t,y)=>1+.03*sm(1.7,1.685,y)}); bowl(b,H,{col}); rim(b,H,H.d.edge,-PI,PI,.0042,col,{uv:()=>[.9,0]}); if(b.q>1) rim(b,H,1.701,-PI,PI,.0024,col,{seg:36}); brim(b,H,1.95,2*PI-1.95,t=>.042*sm(1.95,2.7,mn(t,2*PI-t)),t=>.02,col,{seg:16});
      cheeks(b,H,.72,1.62,1.688,1.562,col,{tuck:.3,low:u=>.012*cos(u*9),shape:v=>[.0+.16*sin(v*PI*2)*(v<.5?1:.6),1-.34*v]}); H.top=knob(b,H,col); return H; },
    phryg(b,s,col){ const H=helm({h:.155,y1:1.712,prof:v=>{ const t=1-v; return [Math.max(0,1-t**1.9)**.62,t]; },lean:y=>.07*sm(1.74,1.87,y)**1.6,edge:t=>1.69}); bowl(b,H,{col,n:b.q>1?[28,9,2]:0}); rim(b,H,1.69,-PI,PI,.0036,col,{uv:()=>[.9,0]}); brim(b,H,-1.05,1.05,t=>.03*cos(t*1.45),t=>-.006,col,{seg:14}); brim(b,H,2.2,2*PI-2.2,t=>.026*sm(2.2,2.8,mn(t,2*PI-t)),t=>.03,col,{seg:12}); cheeks(b,H,.66,1.6,1.69,1.556,col,{tuck:.3,shape:v=>[.02+.2*sin(v*PI)*(v<.6?1:.5),1-.4*v]}); H.top=[0,1.868,.14]; return H; },
    boeot(b,s,col){ const H=helm({h:.1,edge:()=>1.697}); bowl(b,H,{col}); brim(b,H,-PI,PI,t=>.05+.012*cos(2*t)+.012*cos(t),t=>.022+.02*sm(.4,1,ab(sin(t)))+.012*sin(t*4),col,{wrap:1,pw:.8}); return H; },
    nasal(b,s,col){ const H=helm({h:.155,y1:1.71,a:.108,df:.126,db:.124,prof:v=>{ const t=1-v; return [Math.max(0,1-t**1.35)**.72,t]; },edge:()=>1.69}); bowl(b,H,{col,n:b.q>1?[32,9,1]:0}); if(b.q>1){ for(let i=0;i<4;i++){ const t=i*PI/2+PI/4*0; tube(b,Array.from({length:10},(_,j)=>H(t,.06+j/9*.92,.002)),v=>.011+.003*v,{col:IRON,n:6,flat:.22,up:undefined}); for(let j=2;j<9;j+=2) stud(b,H(t,j/9,.004),[sin(t),.4,cos(t)],.0042,col); } for(let i=0;i<18;i++){ const t=(i+.5)/18*2*PI; stud(b,H.p(t,1.7,1,.005),[sin(t),0,cos(t)],.0042,col); } }
      sheet(b,b.q>1?32:14,1,(u,v)=>H.p(wrapTh(u),mix(1.716,1.684,v),1,.004),{wrap:1,col:IRON,c:[0,1.7,.06],uv:()=>[.3,.2]}); noseGuard(b,H,1.7,1.604,.1,.15,IRON); return H; },
    basc(b,s,col){ const H=helm({a:.108,df:.13,db:.126,h:.145,y1:1.71,prof:v=>{ const t=1-v; return [Math.max(0,1-t**1.8)**.58,t]; },lean:y=>-.035*sm(1.76,1.86,y),edge:t=>ab(t)<.9?1.7:mix(1.6,1.57,sm(.9,2.2,ab(t)))}),n=b.q>1?28:14,th=[]; for(let i=0;i<=n;i++){ const t=(i/n-.5)*2*PI; if(ab(ab(t)-.9)>.07) th.push(t); } for(const g of[1,-1]) th.push(g*.896,g*.904); bowl(b,H,{col,th,n:[0,b.q>1?7:4,b.q>1?4:2]});
      const V=(u,v)=>{ const t=(u*2-1)*1.12,y=mix(1.728,1.552,v),sn=.075*G((y-1.622)/.034)*G(t/.34),lid=.009*G((y-1.668)/.011)*sm(.75,.55,ab(t)); return H.p(t,y-.25*sn,1-.1*sm(1.6,1.55,y),.007+sn+lid); }; sheet(b,b.q>1?22:10,b.q>1?16:7,V,{col,c:[0,1.64,-.05],uv:(u,v)=>[.55*mx(sm(.86,1,ab(u*2-1)),sm(.93,1,ab(v*2-1))),.15+.4*sm(.06,0,ab(v-.36))],back:{col:0x17130f,m:3,d:.004}});
      for(const g of[1,-1]){ tube(b,[.1,.25,.4,.56].map(t=>H.p(g*t,1.669,1,.0168)),t=>.0052,{col:0x030303,m:3,n:4,flat:.5,up:[0,1,0]}); stud(b,H.p(g*1.08,1.715,1,.008),[g,0,.3],.011,BRS); } if(b.q>1) for(const g of[1,-1]) for(let i=0;i<3;i++) for(let j=0;j<4;j++){ const u=.5+g*(.07+i*.03),v=.6+j*.055,p=V(u,v); stud(b,p,[g*.6,0,1],.0028,0x080808); } coif(b,{col:MAIL,m:4,open:0,from:1.62,to:1.38,grow:.008}); if(b.q>1) rim(b,H,1.602,.95,2*PI-.95,.0034,BRS,{uv:()=>[.6,0]}); return H; },
    sallet(b,s,col){ const H=helm({a:.108,df:.128,db:.122,h:.113,y1:1.712,edge:t=>mix(1.672,1.6,sm(.1,-.9,cos(t)))+.006*cos(t*2),rad:(t,y)=>1+.55*sm(1.69,1.6,y)**1.3*sm(-.1,-1,cos(t))+.06*mx(0,cos(t))**14}); bowl(b,H,{col,n:b.q>1?[32,7,5]:[16,4,2]}); rim(b,H,H.d.edge,-PI,PI,.0036,col,{seg:36,uv:()=>[.95,0]}); if(b.q>1){ tube(b,Array.from({length:12},(_,i)=>i<6?H(0,.9-i*.15,.001):H(PI,(i-5)*.15,.001)),.0045,{col,n:5,uv:()=>[.8,0]}); for(let i=0;i<14;i++){ const t=(i+.5)/14*2*PI; stud(b,H.p(t,1.694,1,.003),[sin(t),0,cos(t)],.0036,BRS); } }
      coif(b,{col:MAIL,m:4,open:.7,oh:.08,from:1.735,to:1.38}); return H; },
    kettle(b,s,col){ const H=helm({a:.116,df:.134,db:.13,h:.108,y1:1.722,edge:()=>1.702}); bowl(b,H,{col}); brim(b,H,-PI,PI,()=>.062,t=>.03-.006*cos(2*t),col,{wrap:1}); if(b.q>1){ tube(b,Array.from({length:12},(_,i)=>i<6?H(0,.95-i*.16,.001):H(PI,(i-5)*.16,.001)),.004,{col,n:5,uv:()=>[.8,0]}); for(let i=0;i<12;i++){ const t=i/12*2*PI; stud(b,H.p(t,1.712,1,.002),[sin(t),0,cos(t)],.004,col); } } return H; },
    shako(b,s){ const H=helm({a:.1,df:.118,db:.114,y1:1.9,edge:()=>1.7,rad:(t,y)=>1+.16*sm(1.74,1.9,y),h:0,dent:.8}),n=b.q>1?28:14,L=0x16161a; sheet(b,n,b.q>1?6:2,(u,v)=>H.p(wrapTh(u),mix(1.9,1.695,v)),{wrap:1,col:L,tile:undefined,m:12,c:[0,1.8,.06],uv:(u,v)=>at(S.linen,tri(u*4),v)}); sheet(b,n,2,(u,v)=>{ const p=H.p(wrapTh(u),1.9,v); p[1]-=.012*(1-v); return p; },{wrap:1,col:0x141214,m:12,uv:(u,v,p)=>at(S.leather,.5+p[0]*3,.5+(p[2]-.06)*3),c:[0,1.7,.06]});
      const band=(y0,y1,c,o=.0025)=>sheet(b,n,1,(u,v)=>H.p(wrapTh(u),mix(y0,y1,v),1,o),{wrap:1,col:c,m:12,uv:(u,v)=>at(S.leather,tri(u*6),v*.2),c:[0,1.8,.06]}); band(1.902,1.868,0x1d1714); band(1.72,1.693,0x1d1714); if(b.q>1) for(const g of[1,-1]) for(const z of[1,-1]) tube(b,[H.p(g*PI/2+z*.5,1.87,1,.002),H.p(g*PI/2,1.73,1,.002)],.008,{col:0x1d1714,m:12,tile:S.leather,n:4,flat:.3});
      brim(b,H,-1.15,1.15,t=>.062*mx(0,cos(t*1.36))**.7,t=>.034*mx(0,cos(t*1.3)),0x120f0e,{seg:16,m:12,uv:(u,v)=>at(S.leather,u,v*.5),back:{col:0x2a1d14,d:.003,tile:S.leather},ec:BRS,cy:1.5}); plate(b,H,1.79,.038,.046,BRS); disc(b,H.p(0,1.865,1,.006),[0,.1,1],.024,[[1,0xb02a22],[.68,0xe8e2d4],[.38,0x27458a]]); tuft(b,[0,1.9,.19],s.plume?.17:.05,s.plume?.016:.026,s.plume||0xa52a22);
      if(s.plume||b.q>1) for(const g of[1,-1]) tube(b,Array.from({length:9},(_,i)=>{ const t=i/8; return H.p(g*(.12+t*1.45),1.86-.07*sin(t*PI)-.002,1,.006); }),.0045,{col:0xd9d2c2,m:12,tile:S.linen,n:4}); chin(b,H,BRS); return H; },
    bear(b,s){ const H=helm({a:.104,df:.122,db:.12,y1:1.885,h:.11,edge:()=>1.692,rad:(t,y)=>1+.22*sm(1.7,1.84,y)-.05*sm(1.9,2,y),dent:0}),n=b.q>1?34:15,nv=b.q>1?16:6; sheet(b,n,nv,(u,v,i,j)=>{ const s=v*2,p=H(wrapTh(u),s,(hash(i%n,j)-.5)*.017*(s>.1?1:0)); p[1]-=.012*hash(i%n,j+9)*(v>.9?1:0); return p; },{wrap:1,col:0x2a221d,m:12,c:[0,1.85,.06],uv:(u,v)=>at(S.hair,tri(u*9),.96-tri(v*2.4)*.92),k:(u,v)=>.75+.5*hash(Math.round(u*n)%n,Math.round(v*nv))});
      if(b.q>1) for(let i=0;i<230;i++){ const t=hash(i)*2*PI,s=.12+1.72*hash(i,1); if(ab(t-PI)>2.6&&s>.85) continue; const L=.035+.03*hash(i,2),p=H(t,s,.001),q=H(t+.12*(hash(i,4)-.5),mn(1.98,s+L*6),.013+.012*hash(i,3)); sheet(b,1,1,(u,v)=>{ const w=(u-.5)*.022*(1-.85*v); return [mix(p[0],q[0],v)+cos(t)*w,mix(p[1],q[1],v),mix(p[2],q[2],v)-sin(t)*w]; },{col:0x2a221d,m:12,c:[0,1.8,.06],uv:(u,v)=>at(S.hair,.1+.5*hash(i,5)+.12*u,1-v),k:()=>.7+.7*hash(i,6)}); }
      plate(b,H,1.775,.052,.056,BRS,.012); tuft(b,[.145,1.85,.075],.2,.017,0xa5261f); tube(b,Array.from({length:14},(_,i)=>{ const t=i/13; return H.p(mix(1.5,.3,t),1.9-.07*t,1,.016); }),.005,{col:0xd9d2c2,m:12,tile:S.linen,n:5}); for(const k of[0,1]) tuft(b,[-.131,1.80-k*.02,.075+k*.02],-.06,.011,0xd9d2c2); chin(b,H,BRS); return H; },
    cuir(b,s,col){ const H=helm({h:.108,y1:1.712,a:.104,df:.121,edge:()=>1.69}); bowl(b,H,{col}); brim(b,H,-1.1,1.1,t=>.05*mx(0,cos(t*1.4))**.7,t=>.016,0x1a1512,{seg:14,m:12,uv:(u,v)=>at(S.leather,u,v*.5),back:{col:0x2a1d14,d:.003,tile:S.leather},ec:BRS}); brim(b,H,2,2*PI-2,t=>.03*sm(2,2.7,mn(t,2*PI-t)),t=>.028,col,{seg:12});
      const n=b.q>1?30:12; sheet(b,n,b.q>1?6:3,(u,v,i,j)=>{ const t=wrapTh(u),a=(v-.5)*PI,p=H.p(t,1.713+.021*sin(a),1,.002+.014*cos(a)+.005*hash(i%n,j)); return p; },{wrap:1,col:0x1f1814,m:12,c:[0,1.713,.06],uv:(u,v)=>at(S.hair,tri(u*9),v)});
      const R=t=>{ const a=mix(.3,2.75,t); return [0,1.708+.116*sin(a),.064+.124*cos(a)]; },K=(t,h)=>{ const p=R(t); return [0,p[1]+h*(.9+.1*sin(t*3)),p[2]+h*.45*(1-t)]; }; mane(b,R,t=>K(t,.055*sm(-.25,.35,t)),.013,.009,BRS,{s:{m:2,uv:(u,v)=>[.3+.4*hash(Math.round(u*26)),.3*hash(Math.round(u*26),2)]}});
      const tail=(t)=>{ const a=curve([[0,1.86,.07],[0,1.845,-.02],[0,1.765,-.07],[0,1.62,-.083],[0,1.43,-.12]],8); return a[Math.round(t*(a.length-1))]; }; mane(b,tail,t=>{ const p=tail(t); return [0,p[1]+.045*(1-t),p[2]-.045]; },.022,.034,0x1b1512,{segm:12,seg:32,rep:3,s:{uv:(u,v)=>at(S.hair,v,1-tri(u*2))}}); tuft(b,[.107,1.75,.05],.2,.013,0xa52a22); stud(b,H.p(PI/2,1.72,1,.014),[1,0,0],.018,BRS); stud(b,H.p(-PI/2,1.72,1,.014),[-1,0,0],.018,BRS); chin(b,H,BRS); return H; },
    bicorne(b,s){ const C=0x17161a,f=(g,o=0)=>(u,v)=>{ const x=(u*2-1)*.225,q=Math.sqrt(mx(0,1-(x/.225)**2)),top=1.715+.15*q**.75+.012*sin(u*9),y=mix(1.692+.03*(1-q),top,v); return [x,y,.06+g*((.128*q+.012)*(1-.55*v*v)+o)]; }; for(const g of[1,-1]) sheet(b,b.q>1?20:10,b.q>1?6:3,f(g),{col:C,m:12,c:[0,1.76,.06],uv:(u,v)=>at(S.linen,tri(u*3),v)}); sheet(b,b.q>1?20:10,1,(u,v)=>{ const p=f(mix(1,-1,v))(u,1); return p; },{col:C,m:12,c:[0,1.6,.06],uv:(u,v)=>at(S.linen,u,v)}); for(const g of[1,-1]) tube(b,Array.from({length:17},(_,i)=>f(g,.001)(i/16,1)),.004,{col:C,m:12,tile:S.leather,n:4}); disc(b,[-.07,1.80,.155],[-.15,.25,1],.026,[[1,0xb02a22],[.68,0xe8e2d4],[.38,0x27458a]]); tube(b,[f(1,.004)(.35,.1),f(1,.008)(.35,.95)],.005,{col:0x0c0b0d,m:12,tile:S.linen,n:4,flat:.3}); return helm({}); },
    cap(b,s,col){ coif(b,{col,tile:S.linen,to:1.45,open:.72,oh:.07,oc:1.64,grow:.006,fold:.035,slump:(t,y)=>.008*sin(y*55+t*2)*sm(1.7,1.76,y),peak:(t,y)=>.055*sm(1.69,1.785,y)}); const H=helm({a:.108,df:.128,db:.124}); soft=true; sheet(b,b.q>1?26:12,b.q>1?4:2,(u,v)=>{ const t=wrapTh(u),a=(v-.5)*PI; return H.p(t,1.728+.014*sin(a)+.004*sin(t*2),1,.001+.008*cos(a)+.002*sin(t*17+v*5)); },{wrap:1,c:[0,1.728,.06],col:s.belt||0x8d4a2a,m:12,uv:(u,v)=>at(S.linen,tri(u*5),v*.3)}); soft=false; return H; },
    hood(b,s,col){ coif(b,{col,tile:S.linen,to:1.37,open:.74,oh:.084,grow:.006,fold:.045,low:s.kit==='longbow'?.036:.026,peak:(t,y)=>s.kit==='longbow'?-.012:.03*sm(1.72,1.785,y)}); return helm({}); }
  };
  function plate(b,H,y,w,h,col,out=.004){ sheet(b,b.q>1?10:4,b.q>1?10:4,(u,v)=>{ const x=u*2-1,z=1-v*2,lim=z<0?Math.sqrt(mx(.02,1-z*z*.95)):1-.12*(1-ab(x)),r=Math.hypot(x*1.1,z-.1),em=b.q>1?(.007*sm(.62,.36,r)*(1+.6*sin(x*8)*cos(z*9))+.005*sm(.74,.9,mx(ab(x),ab(z)))):0,p=H.p(x*lim*w/.12,y+z*h,1,out+em); return p; },{col,c:[0,y,0],uv:(u,v)=>[.6+.4*sm(.8,1,mx(ab(u*2-1),ab(v*2-1))),.9*sm(.1,.02,ab(Math.hypot(u-.5,v-.45)-.31))]}); }
  function disc(b,p,n,r,rings){ rings.forEach(([k,c],i)=>{ const q=[0,1,2].map(j=>p[j]+nm(n)[j]*i*.0018); const N=nm(n),s=nm(cr([0,1,0],N)),t=cr(N,s),K=b.q>1?16:8; sheet(b,K,1,(u,v)=>{ const a=u*2*PI,R=r*k*v*(1+.03*sin(a*12)); return [0,1,2].map(j=>q[j]+(s[j]*cos(a)+t[j]*sin(a))*R+N[j]*.003*(1-v)); },{wrap:1,col:c,m:12,uv:(u,v)=>at(S.linen,.5+.3*v*cos(u*2*PI),.5+.3*v*sin(u*2*PI)),c:[0,1,2].map(j=>q[j]-N[j])}); }); }
  function tuft(b,p,h,r,col){ const n=b.q>1?9:5,m=b.q>1?6:3; sheet(b,n,m,(u,v,i,j)=>{ const a=u*2*PI,R=r*sin(mn(1,v*1.25+.18)*PI*.93)**.6*(1+.35*(hash(i%n,j)-.5)); return [p[0]+sin(a)*R,p[1]+h*v*(1+.05*hash(i%n,7)),p[2]+cos(a)*R]; },{wrap:1,col,m:12,uv:(u,v)=>at(S.hair,tri(u*2),v*.95),k:(u,v)=>.65+.4*v}); }
  function chin(b,H,col){ if(b.q<2) return; for(const g of[1,-1]) tube(b,curve([H.p(g*1.35,1.705,1,.002),[g*.088,1.64,.085],[g*.068,1.585,.115],[g*.03,1.553,.158],[0,1.55,.166]],4),t=>.0062*(1+.15*sin(t*70)),{col,n:5,flat:.45,uv:(u,v)=>[.5+.5*sin(v*70),.5-.5*sin(v*70)]}); }
  function crest(b,H,col,kind){
    if(kind==='feathers'){ for(let i=0;i<3;i++){ const p=H.top,a=(i-1)*.28,q=curve([p,[a*.1,p[1]+.13,p[2]-.012],[a*.3,p[1]+.25,p[2]-.05]],b.q>1?4:2); tube(b,q,t=>.003+.017*sin(mn(1,t*1.1+.05)*PI*.9),{col,m:12,n:4,flat:.14,up:[1,0,0],uv:(u,v)=>at(S.hair,.2+.5*tri(u*2),v)}); } return; }
    if(kind==='tail'){ const p=H.top,c=curve([p,[0,p[1]+.045,p[2]-.03],[0,p[1]+.02,p[2]-.1],[0,p[1]-.12,p[2]-.17],[0,p[1]-.3,p[2]-.185]],b.q>1?5:3); tube(b,c,t=>.007+.02*sin(mn(1,t+.12)*PI*.86)*(1+.12*sin(t*31)),{col,m:12,n:b.q>1?8:5,uv:(u,v)=>at(S.hair,tri(u*2),1-tri(v*2)*.95)}); return; }
    const d=H.d,R=(t,o=0)=>{ const a=mix(.42,3.32,t); return [0,d.y1+(d.h+o)*sin(a)-(a>PI?.0:0),d.zc+((cos(a)>0?d.df:d.db)+o)*cos(a)]; }; tube(b,Array.from({length:b.q>1?21:9},(_,i)=>R(i/(b.q>1?20:8),.003)),.011,{col:0x4a2f1c,m:12,tile:S.leather,n:4,a0:PI/4,rep:3}); if(b.q>1) for(let i=1;i<20;i++) for(const g of[1,-1]){ const p=R(i/20,.003); stud(b,[g*.008,p[1],p[2]],[g,0,0],.0034,BRS); }
    mane(b,t=>R(t,.008),t=>{ const a=mix(.42,3.32,t),h=.098*(.72+.28*sin(t*PI))+.0*t,s=.03; return [0,d.y1+(d.h+h)*sin(a)-.05*sm(.7,1,t),d.zc+(d.df+h)*cos(a)+s*(1-t)*.6]; },.010,.019,col,{seg:40,segm:13,rep:8}); mane(b,t=>{ const q=curve([R(.93,.012),[0,1.62,-.1],[0,1.5,-.122]],6); return q[Math.round(t*12)]; },t=>{ const q=curve([R(.93,.07),[0,1.6,-.155],[0,1.42,-.162]],6); return q[Math.round(t*12)]; },.011,.018,col,{seg:12,segm:4,rep:2,s:{uv:(u,v)=>at(S.hair,tri(v*2),1-.9*u)}});
  }

  /* ---- the trunk ---- */
  // Distance from the spine to the outside of the shirt or skin, by angle and height.
  const tc={}; function torso(two){ const k=two?'rifle_':'shield_'; if(tc[k]) return tc[k]; const NA=36,Y0=.94,NY=16,dy=.04,A=Array.from({length:NY},()=>new Float32Array(NA)); for(const f of['hi','cloth_hi']){ const d=model(k+f); for(let i=0;i<d.p.length/3;i++){ const r=Math.round(d.r[i]*255); if(r!==2&&r!==9&&r!==6||d.a[i]>.35) continue; const x=d.p[i*3],y=d.p[i*3+1],z=d.p[i*3+2]-.03; if(y<Y0-.03||y>1.56) continue; const t=Math.atan2(x,z)/2/PI*NA,R=Math.hypot(x,z); for(let j=mx(0,Math.ceil((y-Y0-.032)/dy));j<=mn(NY-1,Math.floor((y-Y0+.032)/dy));j++) for(let q=Math.floor(t-.5);q<=Math.floor(t+1.5);q++){ const e=((q%NA)+NA)%NA; A[j][e]=mx(A[j][e],R); } } }
    for(const r of A) for(let p=0;p<8;p++) for(let i=0;i<NA;i++) if(!r[i]) r[i]=mx(r[(i+1)%NA],r[(i+NA-1)%NA])*.97; const B=A.map((r,j)=>r.map((v,i)=>{ let s=0,w=0; for(let a=-1;a<=1;a++) for(let c=-1;c<=1;c++){ const q=A[j+a]; if(!q) continue; const k=a||c?1:3; s+=q[(i+c+NA)%NA]*k; w+=k; } return s/w; }));
    return tc[k]=(th,y)=>{ const t=((th/2/PI*NA)%NA+NA)%NA,i=t|0,f=t-i,g=mx(0,mn(NY-1.001,(y-Y0)/dy)),j=g|0,e=g-j; return mix(mix(B[j][i],B[j][(i+1)%NA],f),mix(B[j+1][i],B[j+1][(i+1)%NA],f),e); }; }
  const sc={}; function over(two,x,z=0){ const k=two?'rifle_':'shield_'; if(!sc[k]){ const d=model(k+'cloth_hi'),T=sc[k]=new Float32Array(20); for(let i=0;i<d.p.length/3;i++){ const X=ab(d.p[i*3]),Y=d.p[i*3+1],Z=d.p[i*3+2]; if(Y<1.3||ab(Z)>.05||Math.round(d.r[i]*255)>3) continue; for(const q of[X/.012|0,(X/.012|0)+1]) if(q<20) T[q]=mx(T[q],Y); } } const t=mn(18.9,ab(x)/.012),i=t|0; if(ab(x)<.135) return over(two,.135)+(.135-ab(x))*.3; return mix(sc[k][i]||1.5,sc[k][i+1]||1.45,t-i); }
  const on=(R,th,y,o)=>{ const r=R(th,y)+o; return [sin(th)*r,y,.03+cos(th)*r]; };
  const top=(th,o={})=>{ const c=cos(th),f=c>0; return 1.315+(.165-(f?(o.neck??.03)*c**6:0))*sm(.2,.66,ab(c)); };
  function shell(b,R,o){ const n=b.q>1?36:16,m=b.q>1?(o.nv||12):(o.nvm||5),y0=o.y0??.985,F=(u,v)=>{ const t=wrapTh(u),y=mix(top(t,o),y0,v); return on(R,t,y,o.off+(o.bump?o.bump(t,y):0)+(o.flare||0)*sm(y0+.05,y0,y)); }; sheet(b,n,m,F,{wrap:1,c:[0,1.2,.03],uv:o.tile!==undefined?undefined:(u,v)=>[.6*mx(sm(.06,0,v),sm(.95,1,v)),.2*sm(.3,.9,v)+.1],...o}); return F; }
  const edgeOf=(F,v,n)=>Array.from({length:n+1},(_,i)=>F(i/n,v));
  function strap(b,pts,w,col,o={}){ tube(b,pts,w/2,{col,m:12,n:4,a0:PI/4,flat:.22,tile:S.leather,...o}); }
  // Strips hanging from a belt or shoulder.
  function pter(b,n,at0,dir,len,w,col,o={}){ for(let i=0;i<n;i++){ const[p,a]=at0(i/n,i),L=len*(1+.05*(hash(i)-.5)),e=dir(a),s=[cos(a),0,-sin(a)],lift=.004*hash(i,2)+(i%2)*.003; sheet(b,1,b.q>1?4:1,(u,v)=>{ const k=(u*2-1)*w/2*(v>.95?.86:1); return [p[0]+s[0]*k+e[0]*L*v+sin(a)*(lift+.01*v*sin(v*3)),p[1]+e[1]*L*v,p[2]+s[2]*k+e[2]*L*v+cos(a)*(lift+.01*v*sin(v*3))]; },{col,m:12,tile:S.leather,c:o.c||[0,p[1],.03],k:()=>.8+.35*hash(i,5),part:o.part,back:{col,tile:S.leather,d:.002}}); if(b.q>1&&o.stud) stud(b,[p[0]+e[0]*L*.9+sin(a)*.012,p[1]+e[1]*L*.9,p[2]+e[2]*L*.9+cos(a)*.012],[sin(a),0,cos(a)],.0065,BRS,o.part); } }
  const SKR=(a,y)=>{ const r=.182+.2*mx(0,1.02-y); return [sin(a)*r*1.06,y,cos(a)*r*.92]; };
  const shoulder=(b,n,len,col)=>{ for(const g of[1,-1]) pter(b,n,i=>{ const a=mix(-1.35,1.35,(i*n+.5)/n); return [[g*(.172+.02*cos(a)),1.445-.03*ab(a)/1.35,.004+.082*sin(a)],g*(PI/2)-g*a]; },a=>[sin(a)*.5,-.86,cos(a)*.22],len,.03,col,{c:[g*.1,1.45,0]}); };
  function belt(b,R,y,w,col,o={}){ const n=b.q>1?32:14; sheet(b,n,b.q>1?3:1,(u,v)=>on(R,wrapTh(u),y+w*(.5-v),(o.off??.014)+.003*sin(v*PI)),{wrap:1,c:[0,y,.03],col,m:12,uv:(u,v)=>at(S.leather,tri(u*7),v*.25)}); if(!b.q) return; const p=on(R,o.at||0,y,(o.off??.014)+.005); if(b.q>1){ tube(b,[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,z])=>[p[0]+x*.024,p[1]+z*w*.55,p[2]]),.0036,{col:o.buckle||BRS,n:5}); tube(b,[[p[0]-.022,y,p[2]+.003],[p[0]+.024,y,p[2]+.004]],.0026,{col:o.buckle||BRS,n:4}); } else b.box(.05,w*1.1,.01,o.buckle||BRS,...p); }
  // A band lying on the chest and back from one shoulder to the other hip.
  function sash(b,R,t0,y0,t1,y1,w,col,o={}){
    const hi=b.q>1,n=hi?14:6,side=Math.sign(t0);
    const atChest=(u,v,back)=>{
      const edge=(v-.5)*w;
      let angle=mix(t0,t1,u)-side*edge*2.88;
      if(back) angle=PI-angle;
      const y=mn(mix(y0,y1,u)+edge*.75,1.475);
      const point=on(R,angle,y,(o.off??.014)+(back?.002:0));
      // Clear the raised shoulder seam before the belt goes over the top.
      if(hi&&y>1.33){
        const t=sm(1.33,1.47,y);
        point[0]=mix(point[0],side*(.114-edge*.88),t);
        point[2]+=t*(back?-.012:.016);
      }
      return point;
    };
    for(const back of [0,1]){
      sheet(b,n,hi?2:1,(u,v)=>atChest(u,v,back),{
        c:[0,1.25,.03],col,m:12,uv:(u,v)=>at(S.leather,v*.3,u)
      });
    }
    if(b.q){
      sheet(b,hi?6:3,hi?2:1,(u,v)=>{
        const front=atChest(0,v,false),back=atChest(0,v,true);
        const x=mix(front[0],back[0],u),z=mix(front[2],back[2],u);
        const y=mix(front[1],back[1],u);
        return [x,mix(y,over(o.two,x)+.005,sin(PI*u)),z];
      },{
        c:[0,1.25,.03],col,m:12,uv:(u,v)=>at(S.leather,v*.3,u*.35),
        back:{col,tile:S.leather,d:.002}
      });
    }
  }
  function neckRing(b,R,o,col,r=.0045){ const n=b.q>1?40:18; tube(b,edgeOf(o,0,n),r,{col,n:b.q>1?5:3,uv:()=>[.9,0],loop:1}); }
  const muscle=(t,y)=>{ const c=cos(t); if(c<0) return .004*G((ab(t)-PI)/.12)*-1+.006*G((ab(t)-2.55)/.3)*G((y-1.38)/.07); const a=ab(t); return .012*G((a-.36)/.3)*G((y-1.365)/.05)-.006*G((y-1.302-.03*a)/.012)*sm(.9,.5,a)-.006*G(t/.05)*sm(1.05,1.12,y)*sm(1.45,1.38,y)+.005*G((a-.17)/.11)*ab(sin((y-1.02)*PI/.082))*sm(1.3,1.27,y)*sm(1.03,1.07,y)-.005*G((a-.36)/.05)*sm(1.3,1.24,y); };
  function pleats(b,s,col,L,o={}){ const R=o.R; const n=b.q>1?56:20,m=b.q>1?6:3,P=(a,y)=>{ const t=(1.02-y)/L,p=SKR(a,y),k=1+t*(.055*sin(a*15+2*sin(a*3))+.03*sin(a*31+a*a))+(o.out||0),w=sm(.3,.02,t),e=on(R,a,1.02,.01+(o.out||0)*.15); return [mix(p[0]*k,e[0],w),y-.012*t*t*sin(a*4+1)-.01*t*t*sin(a*9),mix(p[2]*k,e[2],w)]; }; sheet(b,n,m,(u,v)=>v?P(wrapTh(u),1.02-L*v):on(R,wrapTh(u),o.y0||1.08,o.out?.02:.009),{wrap:1,col,m:o.m??12,uv:(u,v)=>at(S.linen,tri(u*6),1-v),part:21,c:[0,1,0],k:(u,v,p)=>{ const a=wrapTh(u); return .82+.25*sin(a*15+2*sin(a*3))*v; },back:{col,m:o.m??12,tile:o.m?undefined:S.linen,d:.002,k:()=>.45}}); if(o.hem) tube(b,Array.from({length:n+1},(_,i)=>{ const p=P(wrapTh(i/n),1.02-L*.965); return [p[0]*1.006,p[1],p[2]*1.006]; }),.009,{col:o.hem,m:12,tile:S.linen,n:3,flat:1,part:21,loop:1,rep:4}); }
  function cape(b,col,L=1.0){ const n=b.q>1?34:14,m=b.q>1?12:5; sheet(b,n,m,(u,v)=>{ const t=mix(1.75,2*PI-1.75,u),y=1.49-L*v,S=ab(sin(t)),r=mix(.135,.3,v**.8),f=1+v**.7*(.1*sin(t*13+v*2)+.05*sin(t*27-v*3)),sh=sm(.14,0,v)*.022; return [sin(t)*(r*1.35*f+sh),y-.045*S**4*(1-v)-.02*ab(cos(t))*v*sin(t*7),-.03+cos(t)*(r*f*.8+.065+.03*v)]; },{col,m:12,uv:(u,v)=>at(S.linen,tri(u*5),1-v),c:[0,1,.05],k:(u,v)=>.85+.3*sin(mix(1.75,2*PI-1.75,u)*13+v*2)*v**.7,back:{col,tile:S.linen,d:.004,k:()=>.5}}); for(const g of[1,-1]){ tube(b,curve([[g*.172,1.487,-.045],[g*.165,over(false,.165)+.012,.0],[g*.11,1.47,.11]],3),.02,{col,m:12,tile:S.linen,flat:.5}); stud(b,[g*.108,1.468,.125],[g*.2,.3,1],.02,GOLD); } }

  /* ---- shields: outline(a) in metres, dish(x,y) depth ---- */
  function shield(b,o){ const X=o.x??.2,Y=o.y,Z=o.z??.3,n=b.q>1?44:b.q?18:12,r=b.q>1?6:2,ex=o.w,ey=o.h,P=(a,k,d=0)=>{ const[x,y]=o.out(a),q=x*k,w=y*k; return [X+q,Y+w,Z+o.dish(q,w,k)+d]; },uv=p=>[(p[0]-X)/ex/2+.5,(p[1]-Y-(o.cy||0))/ey/2+.5];
    const f=tile=>(u,v,p)=>at(tile,...uv(p).map(t=>mx(0,mn(1,t)))); sheet(b,n,r,(u,v)=>P(u*2*PI,v),{wrap:1,part:6,col:o.tint||0xffffff,tile:o.tile,uv:f(o.tile),c:[X,Y,Z-3]}); sheet(b,n,b.q>1?4:1,(u,v)=>P(u*2*PI,v,-(o.t||.014)),{wrap:1,part:6,col:0xd8cbb8,m:12,k:()=>1.8,uv:f(o.bt??S.back),c:[X,Y,Z+3]});
    if(!b.q){ if(o.boss) b.cyl(o.boss[0]*.45,o.boss[0]*1.15,o.boss[1],o.boss[2],X,Y,Z+o.dish(0,0,0)+o.boss[1]/2,{part:6,rx:PI/2,raw:6}); return; }
    tube(b,Array.from({length:n+1},(_,i)=>P(i/n*2*PI,1,-(o.t||.014)/2)),o.rr||.011,{part:6,col:o.rc||LE,...(o.rm===2?{uv:()=>[.55,.2]}:{m:12,tile:S.leather,rep:12}),n:b.q>1?6:4,loop:1}); if(b.q>1&&o.studs) for(let i=0;i<o.studs;i++) stud(b,P(i/o.studs*2*PI+.07,o.sk||.93,.001),[0,0,1],.006,o.sc||IRON,6);
    if(o.boss){ const[R,H,c]=o.boss; sheet(b,b.q>1?20:10,b.q>1?7:4,(u,v)=>{ const k=v<.68?sin(v/.68*PI/2):1+(v-.68)/.32*.42,h=v<.68?cos(v/.68*PI/2):0,a=u*2*PI; return [X+cos(a)*R*k,Y+sin(a)*R*k*(o.be||1),Z+.004+o.dish(0,0,0)+H*h]; },{wrap:1,part:6,col:c,c:[X,Y,Z-1],uv:(u,v)=>[.5*sm(.5,0,v)+.3*sm(.6,.7,v),.5*sm(.5,.66,v)*sm(.8,.7,v)]}); if(b.q>1) for(let i=0;i<8;i++){ const a=(i+.5)/8*2*PI; stud(b,[X+cos(a)*R*1.25,Y+sin(a)*R*1.25*(o.be||1),Z+.005+o.dish(0,0,0)],[0,0,1],.0065,c,6); } }
    if(o.spine) tube(b,Array.from({length:b.q>1?17:7},(_,i)=>{ const y=mix(-o.h*.9,o.h*.9,i/(b.q>1?16:6)); return [X,Y+y,Z+o.dish(0,y,ab(y/o.h))+.004]; }),t=>.006+.016*sin(t*PI)**.6,{part:6,col:o.spine,m:12,tile:S.wood,n:6,up:[1,0,0],flat:.8});
    const d=o.dish(0,0,0); for(const g of[1,-1]) strap(b,[[X+.02+g*.055,Y+.07,Z+d-.02],[X+.02+g*.055,Y+.02,Z+d-.065],[X+.02+g*.055,Y-.04,Z+d-.065],[X+.02+g*.055,Y-.09,Z+d-.02]],.03,LE,{part:6}); }
  const circle=r=>a=>[sin(a)*r,cos(a)*r],sq=(w,h,e)=>a=>{ const s=sin(a),c=cos(a); return [Math.sign(s)*ab(s)**e*w,Math.sign(c)*ab(c)**e*h]; };
  const kite=(w,h0,h1)=>a=>{ const s=sin(a),c=cos(a); if(c>=0) return [s*w,c*h0]; const t=-c; return [s*w*mx(0,1-t*t*.12)*(1-.18*t),-h1*t**1.0]; };
  const SHIELDS={
    hoplite:b=>shield(b,{y:1.08,w:.43,h:.43,out:circle(.45),dish:(x,y,k)=>k<.88?.1*Math.sqrt(mx(0,1-(k/.9)**2.6))+.0:0,z:.3,tile:S.lambda,rc:BRS,rm:2,rr:.015,t:.012}),
    star:b=>shield(b,{x:.32,y:1.13,w:.335,h:.335,out:circle(.34),dish:(x,y,k)=>.075*Math.sqrt(mx(0,1-k**2.4)),z:.2,tile:S.star,rc:BRS,rm:2,rr:.011}),
    moon:b=>shield(b,{y:1.08,w:.45,h:.45,out:circle(.45),dish:(x,y,k)=>.045*(1-k*k),z:.3,tile:S.moon,rc:LE,rr:.013,studs:20,boss:[.08,.055,BRS]}),
    huscarl:b=>shield(b,{y:1.08,w:.47,h:.47,out:circle(.46),dish:(x,y,k)=>.018*(1-k*k),z:.315,tile:S.arms,rc:0x7a5a3c,rr:.013,studs:24,boss:[.085,.07,IRON]}),
    scutum:b=>shield(b,{y:1.0,w:.36,h:.55,out:sq(.355,.55,.62),dish:(x,y)=>Math.sqrt(mx(0,.46*.46-x*x))-.46+.1,z:.28,tile:S.scutum,rc:BRS,rm:2,rr:.008,boss:[.07,.075,BRS],be:1.35,spine:0x8a6a48}),
    oval:b=>shield(b,{y:1.02,w:.335,h:.57,out:sq(.33,.56,.9),dish:x=>-.35*x*x+.03,z:.3,tile:S.celt,rc:LE,rr:.011,studs:22,boss:[.07,.06,IRON],be:.8,spine:0x7d6040}),
    kite:(b,t)=>shield(b,{y:1.2,w:.3,h:.56,cy:-.22,out:kite(.3,.3,.79),dish:x=>-.8*x*x+.05,z:.285,tile:t,rc:LE,rr:.011,studs:26,sk:.94,boss:t===S.norman?[.055,.045,IRON]:0}),
    wicker:(b,t)=>shield(b,{y:1.0,w:.315,h:.5,out:sq(.31,.5,.28),dish:x=>-.55*x*x+.055,z:.28,tile:t,bt:t,rc:0x5c3a22,rr:.013,t:.02})
  };

  /* ---- weapons, all held by the right hand ---- */
  const P3={part:3};
  const leaf=(b,A,d,L,W,T,col,pr)=>{ const up=ab(d[1])<.99?nm(cr(d,[1,0,0])):[0,0,1],sd=[1,0,0],n=b.q>1?12:5,X=[[-1,0],[0,1],[1,0],[0,-1],[-1,0]]; for(let q=0;q<4;q++) sheet(b,1,n,(u,v)=>{ const[w,t]=[mix(X[q][0],X[q+1][0],u),mix(X[q][1],X[q+1][1],u)],k=pr(v); return [0,1,2].map(j=>A[j]+d[j]*L*v+up[j]*W*k*w+sd[j]*T*mn(1,k*2.5)*(1-.4*v)*t); },{part:3,col,c:[0,1,2].map(j=>A[j]+d[j]*L*.5),uv:(u,v)=>[.85*ab(mix(X[q][0],X[q+1][0],u))**2+.05,.3*(1-ab(mix(X[q][0],X[q+1][0],u)))*hash(Math.round(v*n))]}); };
  function pole(b,x,len,y,t,o={}){ const d=[0,cos(t),sin(t)],A=s=>[x,y+d[1]*s,.3+d[2]*s],k=len/2,n=b.q>1?9:3,r=o.r||.0155; tube(b,Array.from({length:n+1},(_,i)=>{ const p=A(mix(-k,k,i/n)); p[0]+=.004*sin(i*1.7)*(i%n?1:0); return p; }),s=>r*(1.08-.25*s),{part:3,col:o.col||ASH,m:12,tile:S.wood,n:b.q>1?8:5}); tube(b,[A(-.1),A(0),A(.1)],r*1.18,{part:3,col:DK,m:12,tile:S.leather,n:b.q>1?8:4});
    const sh=o.head||.24; tube(b,[A(k-.07),A(k-.02),A(k+.05)],s=>mix(r*1.02,.007,s),{part:3,col:ST,n:b.q>1?8:5}); leaf(b,A(k+.03),d,sh,o.w||.03,.007,ST,o.pr||(v=>sin(mn(1,.1+v*.9)*PI)**.8*(1.15-.5*v)+(v<.02?.2:0))); if(o.butt) tube(b,[A(-k+.05),A(-k),A(-k-.03),A(-k-.17)],s=>s<.4?r*1.15:mix(r*1.2,.002,(s-.4)/.6),{part:3,col:BRS,n:b.q>1?6:4,uv:()=>[.5,.2]}); if(o.wings) for(const g of[1,-1]){ const p=A(k-.0); tube(b,[p,[p[0],p[1]-d[2]*g*.05,p[2]+d[1]*g*.05]],s=>.007-.003*s,{part:3,col:ST,n:4}); } }
  function sword(b,x,k){ const d=nm([0,cos(.3),sin(.3)]),H=s=>[x,1.085+d[1]*s,.3+d[2]*s],c=nm(cr([1,0,0],d)),K={gladius:[.6,.027,v=>v<.78?1-.14*sin(v/.78*PI):mx(0,(1-v)/.22)**.85,.05,BRS],celt:[.76,.027,v=>v<.9?1:mx(0,(1-v)/.1)**.6,.05,BRS],arming:[.8,.024,v=>v<.93?1-.42*v:.61*mx(0,(1-v)/.07)**.7,.1,ST],sabre:[.92,.017,v=>v<.94?1-.2*v:.81*mx(0,(1-v)/.06)**.7,.05,BRS],kopis:[.62,.03,v=>mx(0,(.72+.5*sin(v*4.2-1.3))*(v<.85?1:(1-v)/.15)**.7),.04,BRS]}[k];
    leaf(b,H(.1),d,K[0],K[1],.0042,ST,K[2]); tube(b,Array.from({length:8},(_,i)=>H(-.045+i*.0185)),s=>.0125+.0025*sin(s*PI*5),{part:3,col:k==='gladius'?0xc8b48c:DK,m:12,tile:k==='gladius'?S.wood:S.leather,n:b.q>1?8:5}); const g=K[3],G=s=>{ const p=H(.095); return [p[0]+c[0]*s,p[1]+c[1]*s+.0,p[2]+c[2]*s]; }; tube(b,[G(-g),G(-g*.5),G(0),G(g*.5),G(g)],s=>.008+.003*ab(s-.5),{part:3,col:K[4],n:b.q>1?6:4,flat:.8}); const p=H(-.062); b.sph(k==='gladius'?.023:.02,K[4],...p,{part:3,m:2,seg:10,s:k==='arming'?[.6,1,1]:[1,.9,1]}); if(k==='sabre') tube(b,curve([G(.05),H(.06).map((v,j)=>v+c[j]*.06),H(0).map((v,j)=>v+c[j]*.055),H(-.055)],4),.005,{part:3,col:BRS,n:5}); }
  const scab=(b,R,g,L,col,w=.024)=>{ const A=on(R,g*1.45,1.0,.045); tube(b,[A,[A[0]+g*.012,A[1]-L*.5,A[2]-L*.22],[A[0]+g*.02,A[1]-L,A[2]-L*.46]],s=>w*(1-.3*s),{part:21,col,m:12,tile:S.leather,flat:.35,up:[0,0,1],n:b.q>1?8:4}); tube(b,[[A[0]+g*.0185,A[1]-L*.93,A[2]-L*.43],[A[0]+g*.021,A[1]-L*1.02,A[2]-L*.47]],s=>w*.78*(1-.5*s),{part:21,col:BRS,flat:.42,up:[0,0,1],n:b.q>1?8:4}); };
  function blade(b,pts,t,col,o={}){ // flat outline thickened, edges ground: pts in the y,z plane as a fan from the first point
    const n=pts.length,c=pts[0]; for(const g of[1,-1]) sheet(b,n-2,b.q>1?3:1,(u,v,i)=>{ const p=pts[1+i],k=v; return [o.x+g*t*(k<.8?1:(1-k)/.2+.05),mix(c[0],p[0],k),mix(c[1],p[1],k)]; },{part:3,col,c:[o.x-g,c[0],c[1]],uv:(u,v)=>[.9*sm(.7,1,v),.35*(1-v)]}); }
  function axe(b,x,poll){ const d=[0,cos(.35),sin(.35)],e=[0,-d[2],d[1]],A=(s,w=0)=>[x,1.4+d[1]*s+e[1]*w,.42+d[2]*s+e[2]*w],L=poll?.78:.66,pt=(s,w)=>{ const p=A(s,w); return [p[1],p[2]]; }; tube(b,Array.from({length:7},(_,i)=>A(mix(-L,L,i/6),.006*sin(i*.9))),s=>.0165-.002*s,{part:3,col:ASH,m:12,tile:S.wood,n:b.q>1?8:5,flat:.8}); tube(b,[A(-.42),A(-.34),A(-.24)],.0185,{part:3,col:DK,m:12,tile:S.leather,n:b.q>1?8:4});
    const h=L-.06,bl=poll?.085:.15,ht=poll?.055:.125; const pts=[pt(h,.0),pt(h-.028,.012),pt(h-.03,bl*.45)]; for(let i=0;i<=8;i++){ const a=(i/8*2-1); pts.push(pt(h+a*ht-(poll?0:.012),bl*(1.1-.22*a*a))); } pts.push(pt(h+.035,bl*.45),pt(h+.028,.012)); blade(b,pts,.007,ST,{x}); tube(b,[A(h-.045),A(h),A(h+.045)],.022,{part:3,col:IRON,n:b.q>1?8:5,flat:.85}); if(poll){ tube(b,[A(h,-.01),A(h,-.05),A(h,-.052),A(h,-.085)],s=>s<.4?.014:.021,{part:3,col:ST,n:4,a0:PI/4}); leaf(b,A(h+.03),d,.24,.012,.009,ST,v=>1-v*.95); for(const g of[1,-1]) tube(b,[[x+g*.016,...pt(h-.05,0)],[x+g*.0155,...pt(h-.36,0)]],.008,{part:3,col:IRON,n:4,flat:.35,up:[0,d[2],-d[1]]}); } }
  // The arrow on the string has a bone of its own (15), so anim.js can hide it, draw it and let it go.
  function arrow(b,x,z){ if(!b.one) return; b.tag=15; const P={part:3}; tube(b,[[x,1.12,z],[x,1.12,z+.37],[x,1.12,z+.74]],.0042,{...P,col:0xb89a6a,m:12,tile:S.wood,n:b.q>1?5:3}); b.cyl(0,.009,.05,ST,x,1.12,z+.765,{rx:1.5708,raw:4,m:2,...P}); for(let f=0;f<3;f++){ const g=f*2.094,c=cos(g),q=sin(g); sheet(b,1,1,(u,v)=>{ const r=.003+.013*u*(v>.5?1:.45); return [x+c*r,1.12+q*r,z+mix(.14,.03,v)]; },{...P,col:f?0xd8d0be:0x8a3a2c,m:12,tile:S.hair,c:[x-q,1.12+c,z+.08],back:{col:0xcfc7b4,tile:S.hair,d:.0003}}); } }
  function bow(b,long,ri){ const x=-.08,n=b.q>1?22:10,L=long?.9:.66,C=t=>{ const a=ab(t); return long?[x,1.12+L*t*(1-.06*a*a),.485-.4*a**2.1]:[x,1.12+L*t*(1-.12*a),.485-.46*a**1.5*(1-.0)+.2*sm(.72,1,a)*(a-.72)*2]; },E=C(1); tube(b,Array.from({length:n+1},(_,i)=>C(i/n*2-1)),s=>{ const a=ab(s*2-1); return mix(.0165,.0062,a**1.3)*(a<.08?1.1:1); },{part:3,col:long?0xb07a3e:0x6a3f22,m:12,tile:S.wood,rep:2,n:b.q>1?8:5,flat:long?1:.65}); tube(b,[C(-.07),C(0),C(.07)],.0185,{part:3,col:DK,m:12,tile:S.leather,n:b.q>1?8:5}); for(const g of[1,-1]) tube(b,[C(g*.955),C(g*1.0),[x,C(g)[1]+g*.016,C(g)[2]-.006]],s=>.0085-.005*s,{part:3,col:0xcfc2a0,m:12,tile:S.leather,n:5}); b.tag=[11,12]; tube(b,[[x,1.12-(E[1]-1.12)*.985,E[2]-.006],[x,1.12,E[2]-.014],[x,1.12+(E[1]-1.12)*.985,E[2]-.006]],.0017,{part:3,col:0xcabf9f,m:12,tile:S.linen,n:3}); arrow(b,x,E[2]-.014); b.tag=0; // the string bends at the fingers
    const q0=long?[-.17,.98,-.1]:[-.15,1.02,-.17],q1=long?[-.21,1.03,.0]:[-.22,1.5,-.2],e=nm(V3(q1,q0)),A=long?[-.205,.72,-.09]:[-.09,1.12,-.155],B=long?[-.21,1.05,-.02]:[-.2,1.5,-.185]; tube(b,[A,A.map((v,j)=>mix(v,B[j],.5)),B],s=>.036+.01*s,{col:LE,m:12,tile:S.leather,n:b.q>1?10:6,part:long?21:0,flat:.8}); const u=nm(V3(B,A)); for(let i=0;i<(b.q>1?11:5);i++){ const a=i*2.4,r=.006+.0026*i,p=[B[0]+cos(a)*r,B[1],B[2]+sin(a)*r*.8],q=[p[0]+u[0]*.17+(hash(i)-.5)*.02,p[1]+u[1]*(.15+.03*hash(i,2)),p[2]+u[2]*.17+(hash(i,1)-.5)*.02]; tube(b,[p,q],.0033,{col:0xb89a6a,m:12,tile:S.wood,n:3,part:long?21:0}); if(b.q>1) for(let f=0;f<3;f++){ const g=a+f*2.1,s=[cos(g),0,sin(g)],M=t=>p.map((v,j)=>mix(v,q[j],t)); sheet(b,1,1,(U,W)=>M(mix(.42,.95,W)).map((v,j)=>v+s[j]*(.003+.011*U*(W>.5?1:.55))),{col:i%4===1?0x8a3a2c:0xd8d0be,m:12,tile:S.hair,part:long?21:0,c:M(.5).map((v,j)=>v-cr(s,u)[j]),back:{col:0xcfc7b4,tile:S.hair,d:.0003}}); } else b.box(.014,.07,.002,0xd8d0be,...p.map((v,j)=>mix(v,q[j],.75)),{part:long?21:0}); } if(!long) strap(b,curve([[-.17,1.44,-.14],[-.06,1.5,-.06],[.05,1.4,.12],[.13,1.2,.14],[.14,1.05,.03]],3),.03,LE); else strap(b,[[-.15,1.02,.03],[-.2,1.05,-.0]],.02,LE,{part:21}); }
  function musket(b){ const x=-.085,a=-.06,ca=cos(a),sa=sin(a),q=(y,z,X=0)=>[x+X,1.125+y*ca-(z-.5)*sa,.5+y*sa*1+(z-.5)*ca],hi=b.q>1,T=(p,r,o)=>tube(b,p,r,{part:3,...o});
    const St=[[-.30,-.135,.02,.062],[-.285,-.133,.022,.064],[-.18,-.108,.021,.054],[-.08,-.078,.019,.042],[-.0,-.047,.018,.029],[.05,-.028,.019,.027],[.1,-.012,.022,.031],[.2,-.006,.021,.029],[.3,-.002,.018,.023],[.55,.004,.0165,.019],[.8,.008,.0155,.017],[1.04,.01,.014,.015]],n=hi?10:6; sheet(b,n,hi?St.length-1:5,(u,v,i,j)=>{ const[z,y,w,h]=St[hi?j:[0,3,4,6,8,11][j]],A=u*2*PI,c=cos(A),s=sin(A); return q(y+Math.sign(s)*ab(s)**.8*h,z,Math.sign(c)*ab(c)**.8*w); },{wrap:1,part:3,col:WAL,m:12,uv:(u,v)=>at(S.wood,.15+.5*tri(u*2),v)}); T([q(-.135,-.301),q(-.135,-.31)],s=>.06-.006*s,{col:IRON,n:hi?10:6,flat:.36,up:[0,0,0].map((_,j)=>j===0?1:0)}); 
    T(Array.from({length:hi?6:3},(_,i)=>q(.0285,mix(.13,1.2,i/(hi?5:2)))),s=>.0128-.0032*s,{col:ST,n:hi?9:5}); T([q(.0285,1.199),q(.0285,1.2005)],s=>.0088*(1-s)+.0001,{col:0x050505,m:3,n:6}); for(const z of[.42,.72,1.0]) T([q(.016,z-.012),q(.016,z+.012)],.0235-.004*(z-.42),{col:BRS,n:hi?9:5}); if(hi){ T([q(-.012,.3),q(-.0115,1.19)],.0032,{col:ST,n:5}); T([q(.01,1.0),q(.045,.995)],.0015,{col:ST,n:4}); }
    // lock on the right side: plate, cock with flint, pan, steel, guard and trigger
    const lk=(y,z,o=0)=>q(y,z,-.0205-o); T([lk(-.006,.045),lk(-.004,.09),lk(-.002,.15),lk(.0,.19)],s=>.0135*(s<.1?.6:1)*(s>.9?.6:1),{col:ST,n:6,flat:.25,up:[1,0,0]}); T(curve([lk(.002,.085,.006),lk(.022,.07,.007),lk(.045,.078,.007),lk(.05,.1,.007)],hi?3:1),s=>.0075-.002*s,{col:ST,n:hi?6:4,flat:.7}); if(hi){ T([lk(.052,.098,.007),lk(.049,.116,.007)],.0042,{col:0x6b6257,m:3,n:4}); T([lk(.018,.135,.005),lk(.034,.142,.005),lk(.05,.137,.005)],.0078,{col:ST,n:5,flat:.35}); T([lk(.014,.125,.004),lk(.014,.155,.004)],.0068,{col:BRS,n:5}); stud(b,lk(-.002,.06,.004),[-1,0,0],.004,ST,3); stud(b,lk(0,.175,.004),[-1,0,0],.004,ST,3);
      T(curve([q(-.04,.0),q(-.072,.02),q(-.074,.07),q(-.045,.11)],4),.0036,{col:BRS,n:4}); T([q(-.04,.05),q(-.062,.042)],.0024,{col:ST,n:4}); T(curve([q(-.0,.71),q(-.08,.5),q(-.12,.25),q(-.1,.02),q(-.09,-.06)],4),.011,{col:0xd8cfbd,m:12,tile:S.leather,n:4,flat:.15,up:[1,0,0]}); }
    T([q(.0285,1.12),q(.0285,1.185)],.0142,{col:ST,n:hi?9:5}); T([q(.0285,1.15,-.012),q(.03,1.165,-.034),q(.032,1.205,-.036)],.0052,{col:ST,n:5}); T([q(.032,1.2,-.036),q(.032,1.24,-.036),q(.032,1.3,-.036),q(.033,1.6,-.036)],s=>s<.5?.006+.006*s:.0095*(2.05-2*s)*.9+.0004,{col:ST,n:3,uv:u=>[.8,0]}); }

  /* ---- a whole soldier ---- */
  // Outline of the trousers and boot just under the knee; the last argument asks for the middle of the leg.
  const lc={}; function calf(two){ const k=two?'rifle_':'shield_'; if(lc[k]) return lc[k]; const N=16,o={}; for(const g of[1,-1]){ const V=[]; for(const f of['hi','cloth_hi']){ const d=model(k+f); for(let i=0;i<d.p.length/3;i++){ const x=d.p[i*3],y=d.p[i*3+1]; if(x*g>0&&y>.3&&y<.43) V.push([x+d.q[i*3]*(f==='hi'?.03:-.006),y,d.p[i*3+2]+d.q[i*3+2]*(f==='hi'?.03:-.006)]); } } const m=[0,2].map(j=>V.reduce((s,v)=>s+v[j],0)/V.length),T=new Float32Array(N); for(const v of V){ const x=v[0]-m[0]-g*(.365-v[1])*.11,z=v[2]-m[1],t=Math.atan2(x,z)/2/PI*N,R=Math.hypot(x,z); for(const e of[0,1]) { const q=((Math.floor(t)+e)%N+N)%N; T[q]=mx(T[q],R); } } o[g]=[m,T.map((v,i)=>(v*2+T[(i+1)%N]+T[(i+N-1)%N])/4)]; }
    return lc[k]=(g,a,y,mid)=>{ const[m,T]=o[g],c=[m[0]+g*(.365-y)*.11,m[1]]; if(mid) return c; const t=((a/2/PI*N)%N+N)%N,i=t|0,R=mix(T[i],T[(i+1)%N],t-i); return [c[0]+sin(a)*R,c[1]+cos(a)*R]; }; }
  // A rider's shin follows the same bend as body() gives the leg.
  function seat(p,g){ let[x,y,z]=p; for(const[py,pz,t]of[[KNEE,.03,1.25],[HIP,0,-1.05]]){ const q=cos(t),e=sin(t),dy=y-py,dz=z-pz; y=py+dy*q-dz*e; z=pz+dy*e+dz*q; } return [x+g*mn(.24,mx(0,HIP+.05-y)*.75+.05),y,z]; }
  // Horizontal sections fitted to the shared leg, from ankle to knee.
  // Each row is height, centre x and z, then the two radii in metres.
  const shinProfile=[
    [.096,.205,.019,.032,.043], [.101,.205,.019,.039,.052],
    [.126,.201,.016,.039,.048], [.19,.196,.012,.041,.049],
    [.285,.185,.005,.058,.059], [.355,.176,.002,.066,.067],
    [.413,.168,.005,.065,.071], [.44,.165,.012,.064,.071],
    [.45,.163,.012,.055,.059]
  ];
  function shinGuard(b,side,wrap){
    const part=side>0?4:5;
    const metal=wrap===undefined;
    const shape=(u,v,i,j)=>{
      const [y,x,z,w,d]=shinProfile[j];
      const a=u*2*PI,front=mx(0,cos(a));
      // Scallop the knee and raise a ridge down the front of the bronze.
      const rise=metal ? .05*front**3*sm(.33,.44,y) : 0;
      const ridge=metal ? .009*front**10 : .002*sin(a+v*21);
      return [side*x+sin(a)*w,y+rise,z+cos(a)*d+ridge];
    };
    sheet(b,14,shinProfile.length-1,shape,{
      wrap:1,part,col:metal?BRONZE:wrap,m:metal?2:12,
      c:(i,j)=>[side*shinProfile[j][1],shinProfile[j][0],shinProfile[j][2]],
      uv:metal?(u,v)=>[.25+.6*sm(.32,.5,ab(.5-v)),.13]:(u,v)=>at(S.linen,tri(u*4+v),v)
    });
  }

  // Sole outline from heel to toe, measured on the bare foot. Each row
  // gives depth, inside edge and outside edge in the model's rest pose.
  const sole=[
    [-.044,.185,.215], [-.023,.171,.231], [.02,.165,.239],
    [.094,.162,.246], [.143,.149,.26], [.182,.149,.253],
    [.213,.153,.232], [.23,.166,.21]
  ];
  function sandal(b,side,colour,straw){
    const part=side>0?4:5;
    b.tag=side>0?26:27; // straps and sole pivot with the foot
    const tile=straw?S.hair:S.leather;
    const point=(row,edge,v)=>[side*sole[row][1+edge],.001+.013*v,sole[row][0]];
    const count=sole.length;
    sheet(b,count*2,1,(u,v,i)=>{
      const row=i%(2*count);
      return row<count?point(row,0,v):point(2*count-row-1,1,v);
    },{wrap:1,part,col:colour,tile,c:[side*.203,0,.09]});
    for(const top of [0,1]){
      sheet(b,1,count-1,(u,v,i,j)=>point(j,i,top),{
        part,col:colour,tile,c:[side*.203,top?-1:1,.09]
      });
    }
    // Slope each strap over the instep, keeping both ends in the sole.
    const strapColour=straw?0xc9ae72:LE;
    for(const [z,w,h,slope] of [[.147,.054,.045,.005],[.089,.046,.078,.016]]){
      sheet(b,8,1,(u,v)=>{
        const a=mix(-PI/2,PI/2,u);
        return [side*.203+sin(a)*w,.011+cos(a)*(h+(.5-v)*slope),z+(v-.5)*.021];
      },{part,col:strapColour,tile,c:[side*.203,0,z]});
    }
    sheet(b,10,1,(u,v)=>{
      const a=mix(-PI/2,PI/2,u);
      return [side*.2+sin(a)*.036,.008+v*(.052-.023*ab(sin(a))),.023-cos(a)*.064];
    },{part,col:strapColour,tile,c:[side*.2,.04,.018]});
    b.tag=0;
  }

  // What the simple descriptions in UNITS become up close.
  const KIT={ hoplite:{helm:'corinth',crest:1,armour:'muscle',shield:'hoplite'}, pcommander:{helm:'corinth',crest:1,armour:'muscle'}, legionary:{helm:'montef',crest:'feathers',armour:'mail',shield:'scutum',sword:'gladius'}, phalangite:{helm:'phryg',armour:'linen',shield:'star'}, celt:{helm:'montef',shield:'oval',sword:'celt',shade:IRON}, african:{helm:'montef',crest:'tail',armour:'linen',shield:'moon'}, cavalry:{helm:'boeot',armour:'linen'}, elecrew:{helm:'montef',armour:'linen'}, elebow:{}, mahout:{},
    persian:{helm:'cap',shield:'wicker',tile:S.wicker}, immortal:{helm:'cap',shield:'wicker',tile:S.gilt}, parcher:{helm:'cap'}, huscarl:{helm:'nasal',coif:1,shield:'huscarl',mail:1}, norman:{helm:'nasal',coif:1,shield:'kite',tile:S.norman,mail:1}, knight:{helm:'nasal',coif:1,shield:'kite',tile:S.cross,mail:1}, narcher:{helm:'hood'}, longbow:{helm:'hood',over:'kettle',jack:1}, manatarms:{helm:'basc',plate:1}, english:{helm:'sallet',plate:1}, ncommander:{helm:'basc',plate:1,shield:'kite',tile:S.bend,sword:'arming'},
    russian:{helm:'shako',coat:1,face:0xa82a20}, french:{helm:'shako',coat:1,face:0xa82a20,lapel:0xe6e0d0}, guard:{helm:'bear',coat:1,face:0xa82a20,lapel:0xe6e0d0,epau:0xa82a20}, cannon:{helm:'shako',coat:1,face:0xa82a20}, cuirassier:{helm:'cuir',armour:'cuirass',coat:2,face:0xa82a20,epau:0xa82a20,sword:'sabre'}, fcommander:{helm:'bicorne',sword:'sabre',coat:3,face:0x6f7275} };
  function man(b,s,ride,two,sk,bare,boot){
    const k=KIT[s.kit]||{},q=b.q,hi=q>1,A=k.armour,cloth=A?(s.skirt||s.sleeve||s.body):s.body,R=torso(two),gl=k.plate?{gloves:0x574636,legs:ST,sleeve:ST}:{}; body(b,A?{...s,body:cloth,round:1,...gl}:{...s,round:1,...gl},ride,two,sk,boot,bare);
    if(hi&&bare&&!ride){
      for(const side of [-1,1]){
        if(s.crest||s.wrapc!==undefined) shinGuard(b,side,s.wrapc);
        sandal(b,side,boot,s.wrapc!==undefined);
      }
    }
    if(!bare&&!s.long&&s.legs!==STEEL) for(const d of[1,-1]){ const L=calf(two),B=p=>ride?seat(p,d):p; if(ride) b.tag=d>0?8:10; sheet(b,hi?20:10,hi?4:2,(u,v)=>{ const a=u*2*PI,y=s.brch?mix(.376,.344,v):mix(.392,.32,v),q=L(d,a,y),o=s.brch?-.011:.004-.002*v+(v<.2?.004:0); return B([q[0]+sin(a)*o,y-.008*cos(a)*(1-v),q[1]+cos(a)*o]); },{wrap:1,part:ride?9:d>0?4:5,col:s.hose===undefined?boot:s.garter??s.legs,m:12,uv:(u,v)=>at(s.hose===undefined?S.leather:S.linen,tri(u*4),v*.3),c:(i,j)=>{ const q=L(d,0,.36,1); return B([q[0],mix(.392,.32,j/(hi?4:2)),q[1]]); },back:{col:DK,tile:S.leather,d:.006}}); b.tag=0; }
    if(s.body!==sk&&s.body!==SKIN){ const nc=k.armour==='cuirass'?s.sleeve:A?cloth:s.body,m=SURF.get(nc)===4?4:12; sheet(b,hi?26:12,hi?5:3,(u,v)=>{ const t=wrapTh(u),c=cos(t),n=[sin(t)*.07,1.515-.03*mx(0,c),.022+c*(c>0?.078:.07)],y=(hi?1.4:1.38)-.035*mx(0,-c),e=on(R,t,y,hi?.006:.012),X=ab(e[0]); e[0]=Math.sign(e[0])*mn(X,.155); e[1]=mix(y,over(two,.155)+.004-1.0*mx(0,ab(e[2])-.03),sm(.07,.155,X)); if(!v) return [sin(t)*.05,1.55-.02*c,.03+c*.055]; const w=((v*(hi?5:3)-1)/(hi?4:2))**.8; return [mix(n[0],e[0],w),mix(n[1],e[1],w**1.5),mix(n[2],e[2],w)]; },{wrap:1,col:m===4?MAIL:nc,m,c:[0,1.35,.02],uv:m===4?()=>[0,0]:(u,v)=>at(S.linen,tri(u*3),v*.4)}); tube(b,Array.from({length:hi?25:13},(_,i)=>{ const t=wrapTh(i/(hi?24:12)),c=cos(t); return [sin(t)*.071,1.515-.03*mx(0,c),.022+c*(c>0?.079:.071)]; }),.0045,{col:m===4?LE:nc,m:12,tile:S.linen,n:hi?5:3,loop:1}); }
    // limbs in plate
    if(s.legs===STEEL) for(const d of[1,-1]){ const T=d>0?1:2,S4=d>0?4:5; for(let i=0;i<4;i++){ const c=[d*(.222+.006*(i-1)),.045+.012*(3-i)*.8,.0+.055*i+.01]; if(ride) b.tag=d>0?8:10; pad(b,ride?seat(c,d):c,[.05-.003*i,.034-.002*i,.045],{col:ST,part:ride?9:S4,rx:ride?.2:0,e:.7,uv:()=>[.4,.2]}); b.tag=0; } if(!ride){ pad(b,[d*.158,.522,.05],[.066,.07,.052],{col:ST,part:T,e:.75,uv:(u,v)=>[.5*ab(v*2-1),.1]}); sheet(b,8,1,(u,v)=>{ const a=mix(-.9,.9,u); return [d*(.19+.035*v),.522+.05*sin(a),.03+.045*cos(a)-.03]; },{col:ST,part:T,c:[0,.52,0]}); } }
    if(s.sleeve===STEEL) for(const d of[1,-1]){ const Y=over(two,.17); for(let i=0;i<(hi?4:2);i++) pad(b,[d*(.168+.026*i),Y-.016-.034*i,.002],[.088-.01*i,.04,.094-.007*i],{col:ST,part:0,e:.8,uv:(u,v)=>[.6*sm(.4,.1,v),.25]}); pad(b,(two?ARMS.rifle:ARMS.shield)[d][1],[.056,.056,.058],{col:ST,part:d>0?7:8,e:.85}); }
    if(!bare&&s.camo) return;
    // skirts, coats and armour
    const SL=s.sl||.42;
    if(k.coat){ tails(b,s,k,R,ride); } else if(s.skirt){ const m=SURF.get(s.skirt)===4; pleats(b,s,m?MAIL:s.skirt,A==='muscle'?.36:SL,{R,y0:A?.99:0,m:m?4:undefined,hem:m?0:/persian|immortal|parcher/.test(s.kit)?GOLD:k.armour?0:undefined}); }
    if(A==='muscle'||A==='cuirass'){ const col=s.body===BRONZE?BRONZE:k.pc||ST,F=shell(b,R,{col,off:.012,flare:.016,nv:18,bump:A==='muscle'?muscle:(t,y)=>.014*mx(0,cos(t))**5*sm(1.05,1.25,y)*sm(1.48,1.36,y),y0:1.0,back:{col:DK,tile:S.leather,d:.004}}); neckRing(b,R,F,A==='muscle'?col:BRS); tube(b,edgeOf(F,1,hi?36:16),.005,{col:A==='muscle'?col:BRS,n:hi?5:3,loop:1,uv:()=>[.9,0]}); if(hi&&A==='cuirass') for(let i=0;i<30;i++){ const p=F((i+.5)/30,.95); stud(b,p,[p[0],0,p[2]-.03],.005,BRS); }
      for(const g of[1,-1]){ const c=curve([on(R,g*.72,1.40,.02),on(R,g*.8,1.465,.022),[g*.118,over(two,.118)+.012,.0],on(R,g*2.3,1.465,.02),on(R,g*2.42,1.42,.02)],3); tube(b,c,.024,{col:A==='muscle'?col:BRS,flat:.22,up:[g,0,0].map((v,j)=>j?0:1),n:6,uv:(u,v)=>[.5+.4*sin(v*60),.3]}); stud(b,c[1],[g*.3,.3,1],.009,BRS); } }
    if(A==='mail'){ const F=shell(b,R,{col:MAIL,m:4,off:.012,y0:.975,nv:12,bump:(t,y)=>.004*sin(t*9+y*30)*sm(1.35,1.05,y),uv:()=>[0,0],back:{col:cloth,d:.004}}); neckRing(b,R,F,LE,.005); pleats(b,s,MAIL,.2,{R,y0:1.0,m:4,out:.07}); for(const g of[1,-1]){ const c=curve([on(R,g*.55,1.33,.022),on(R,g*.7,1.44,.024),[g*.122,over(two,.122)+.012,.0],on(R,g*2.3,1.46,.02),on(R,g*2.6,1.42,.018)],3); tube(b,c,.042,{col:MAIL,m:4,flat:.16,up:[1,0,0],n:6}); } tube(b,[on(R,.34,1.345,.032),on(R,0,1.34,.032),on(R,-.34,1.345,.032)],.0055,{col:BRS,n:5}); }
    if(A==='linen'){ const F=shell(b,R,{col:0xe2d8c0,tile:S.linen,off:.011,y0:.985,uv:(u,v)=>at(S.linen,tri(u*4),1-v),back:{col:DK,tile:S.leather,d:.004}}),tr=s.skirt!==s.body?s.skirt:0x7d3326; tube(b,edgeOf(F,.97,hi?36:16),.0085,{col:tr,m:12,tile:S.leather,n:4,flat:.6,loop:1,rep:8}); neckRing(b,R,F,0xe2d8c0,.005); for(const g of[1,-1]){ const c=curve([on(R,g*.3,1.33,.02),on(R,g*.55,1.43,.024),[g*.115,over(two,.115)+.012,.0],on(R,g*2.4,1.46,.02),on(R,PI-g*.25,1.42,.018)],3); tube(b,c,.04,{col:0xe2d8c0,m:12,tile:S.linen,flat:.2,up:[1,0,0],n:6}); stud(b,on(R,g*.3,1.335,.03),[g*.2,0,1],.011,BRS); } for(const r of[0,1]) pter(b,hi?24:14,(t,i)=>{ const a=(t+r*.02)*2*PI,p=SKR(a,1.0); return [[p[0]*(1.07-r*.03),1.0,p[2]*(1.07-r*.03)+.008],a]; },a=>[sin(a)*.2,-1,cos(a)*.18],.19+r*.045,.049,r?0xcbbd9c:0xe2d8c0,{part:21}); }
    if(A==='muscle'){ for(const r of[0,1]) pter(b,hi?22:13,(t,i)=>{ const a=(t+r*.022)*2*PI,p=SKR(a,1.0); return [[p[0]*(1.09-r*.03),1.0,p[2]*(1.09-r*.03)+.008],a]; },a=>[sin(a)*.2,-1,cos(a)*.18],.2+r*.05,.052,r?0x6e4a2c:0x8a5c36,{part:21,stud:1}); shoulder(b,hi?9:5,.12,0x8a5c36); }
    if(k.jack&&hi) for(let i=0;i<7;i++) stud(b,on(R,0,1.06+i*.05,.012),[0,0,1],.007,0xb9b2a0);
    if(k.plate){ shell(b,R,{col:s.body,m:12,tile:S.linen,off:.02,y0:.985,uv:(u,v)=>at(S.linen,tri(u*4),1-v),nv:10,bump:(t,y)=>.006*sin(t*11+y*17)*sm(1.3,1.02,y),back:{col:DK,tile:S.linen,d:.004}}); const wr=two?ARMS.rifle:ARMS.shield; for(const g of[1,-1]){ const[,E,W]=wr[g],M=t=>E.map((v,j)=>mix(v,W[j],t)); tube(b,[M(.62),M(.64),M(.84),M(.98),M(1.06)],t=>t<.2?.052:mix(.054,.038,sm(.2,.8,t)),{col:ST,n:hi?12:7,part:g>0?7:8}); } }
    if(!k.coat&&!k.nobelt&&A!=='cuirass'&&A!=='muscle') belt(b,R,A?1.0:k.plate?1.005:1.035,.042,s.belt&&s.belt!==BRONZE?s.belt:LE,{off:A?.024:k.plate?.031:.025}); if(k.coat) cross(b,s,k,R,two);
    if(!k.noscab&&(k.sword||s.weapon==='spear'&&!/persian|immortal/.test(s.kit))) scab(b,R,k.sword==='gladius'?-1:1,k.sword==='sabre'?.82:k.sword==='gladius'?.56:.66,k.sword==='sabre'?0x8b8a86:s.kit==='hoplite'?0x6b2a1c:0x4a2c1a);
    if(/persian|immortal|parcher/.test(s.kit)) for(let i=0;i<2;i++) tube(b,[on(R,-.5+i*.16,1.0,.03),[...on(R,-.45+i*.16,.9,.03)],on(R,-.48+i*.2,.76,.045)],.014,{col:s.belt||0x8d1f4a,m:12,tile:S.linen,flat:.25,n:4,part:21});
    if(s.kit==='celt'){ const c=Array.from({length:hi?25:10},(_,i)=>{ const t=mix(-2.7,2.7,i/(hi?24:9)); return [sin(t)*.073,1.502+.0*t-.02*cos(t),.02+cos(t)*.085]; }); tube(b,c,t=>.0075+.001*sin(t*160),{col:GOLD,n:5}); for(const p of[c[0],c[c.length-1]]) b.sph(.012,GOLD,...p,{m:2,seg:8}); sheet(b,hi?14:6,hi?8:4,(u,v)=>{ const t=mix(2.0,4.3,u),y=1.5-.42*v; return on(R,t,mn(1.475,y),.02+.02*v+.01*sin(t*11+v*4)*v+(y>1.475?.0:0)).map((w,j)=>j===1?y:w); },{col:0x5a4a7a,m:12,uv:(u,v)=>at(S.linen,tri(u*3),v),c:[0,1.2,.1],k:(u,v)=>.7+.3*(Math.round(u*7)%2)+.2*(Math.round(v*8)%2),back:{col:0x4a3a5a,tile:S.linen,d:.003}}); }
    if(s.cape) cape(b,s.cape,ride?.72:1.0); if(s.pack) pack(b,s,k,hi); for(const f of k.add||[]) ADD[f](b,s,k,R,two,ride);
    // head
    b.tag=13; const col=s.hc===STEEL||s.hc===undefined?ST:s.hc===0x8b959b?0x96958f:s.hc; if(k.coif) coif(b,{col:MAIL,m:4,to:1.38,open:.72,oh:.083}); const H=HELMS[k.helm||'montef'](b,s,k.shade||col); if(k.over) HELMS[k.over](b,s,ST); if(k.crest&&s.crest) crest(b,H,s.crest,k.crest); b.tag=0;
    eyebrows(b);
    const wrapped=/^(cap|hood|sallet)$/.test(k.helm)||k.coif;
    if(k.helm!=='basc'&&!s.clean&&!s.stub&&(hi||!wrapped)){
      const long=/montef|phryg|corinth|boeot/.test(k.helm);
      hair(b,two,wrapped?{len:.011,min:1.568}:{len:long ? .018 : .01});
    }
    if(k.back||/shako|bear|bicorne|cuir|montef|phryg|boeot/.test(k.helm)) hair(b,two,{back:1,len:.011});
    // hands
    if(k.shield) SHIELDS[k.shield](b,k.tile); const W=s.weapon,x=two?-.09:-.294;
    const rk=RACK[s.gun]; if(rk){ rk(b,x,s,k); if(s.flag&&W!=='flagpike') flag(b,s.flag); return; }
    if(W==='spear') pole(b,x,2.35,1.25,.62,{butt:!/norman|persian/.test(s.kit),wings:s.kit==='norman'}); if(W==='pike'){ pole(b,x,5.3,1.35,1.2,{butt:1,head:.3,r:.0175,w:.024}); b.tag=15; sword(b,x,'kopis'); b.tag=0; } if(W==='lance') pole(b,x,2.9,1.15,1.38,{w:.026,butt:s.kit==='cavalry',wings:s.kit==='knight'});
    if(W==='sword') sword(b,x,k.sword||'kopis'); if(W==='axe') axe(b,x,k.plate); if(W==='bow') bow(b,s.kit==='longbow'||s.kit==='narcher',0); if(W==='musket') musket(b);
    if(s.flag) flag(b,s.flag);
  }
  function tails(b,s,k,R,ride){ const C=s.body===0xc4ccd0?s.sleeve:s.body,hi=b.q>1; if(k.coat===3){ sheet(b,hi?30:14,hi?7:3,(u,v)=>{ const t=mix(.22,2*PI-.22,u),y=1.03-.52*v,r=.2+.15*v; return [sin(t)*r*(1.05+.06*v*sin(t*9)),y,.01+cos(t)*r*(.95+.06*v*sin(t*9))]; },{col:C,m:12,uv:(u,v)=>at(S.linen,tri(u*5),1-v),part:21,c:[0,1,0],back:{col:C,tile:S.linen,d:.004,k:()=>.6}}); }
    else for(const g of[1,-1]){ const f=(u,v)=>{ const t=g*mix(2.0-.0,PI-.05,u),y=1.03-((k.tl||.36)-.05*(1-u))*v,r=.185+.055*v; return [sin(t)*r*(1-.3*v*(1-u)),y,-.0+cos(t)*r*(.92+.04*sin(u*9+v*3)*v)]; }; sheet(b,hi?8:4,hi?5:2,f,{col:C,m:12,uv:(u,v)=>at(S.linen,u,1-v),part:21,c:[0,.9,.1],back:{col:k.turn||k.face,tile:S.linen,d:.004}}); tube(b,[f(1,.05),f(.99,.5),f(.97,1),f(.5,1),f(0,1)],.009,{col:k.turn||k.face,m:12,tile:S.linen,flat:.4,n:4,part:21}); }
    // waist seam, collar, lapels, buttons, shoulder straps or epaulettes, cuffs
    if(k.coat!==3&&k.armour===undefined) sheet(b,hi?24:12,1,(u,v)=>on(R,wrapTh(u),mix(1.03,.97,v),.012),{wrap:1,col:k.seam||0xe6e0d0,m:12,uv:(u,v)=>at(S.linen,tri(u*4),v*.2),c:[0,1,.03]}); const CO=k.face; sheet(b,hi?22:10,hi?3:1,(u,v)=>{ const t=mix(.14,2*PI-.14,u),y=mix(1.548,1.487,v)-.012*sm(.2,1,cos(t)),c=cos(t); return [sin(t)*(.073+.012*v),y+.012*sm(0,-1,c),.022+.018*(1-v)+c*(.088+.006*v)]; },{col:CO,m:12,uv:(u,v)=>at(S.linen,tri(u*3),v*.3),c:[0,1.52,.03],back:{col:DK,tile:S.linen,d:.004}}); tube(b,Array.from({length:hi?15:7},(_,i)=>{ const t=mix(-2.2,2.2,i/(hi?14:6)); return [sin(t)*.066,1.53,.036+cos(t)*.082]; }),.016,{col:0x17130f,m:12,tile:S.linen,n:4,flat:.5,up:[0,1,0]});
    if(k.lapel) for(const g of[1,-1]){ const L=(u,v)=>{ const y=mix(1.455,1.09,v); return on(R,g*mix(.03,mix(.62,.3,v**.8)+.05*sin(v*PI),u),y,.017); }; sheet(b,hi?4:2,hi?8:4,L,{col:k.lapel,m:12,uv:(u,v)=>at(S.linen,u*.5,v),c:[0,1.25,0]}); tube(b,Array.from({length:hi?9:5},(_,i)=>L(1,i/(hi?8:4))),.0032,{col:k.face,m:12,tile:S.linen,n:3}); if(hi) for(let i=0;i<7;i++) stud(b,L(.84,.05+i*.14),[g*.5,0,1],.0068,GOLD); }
    if(hi&&!k.lapel&&!k.armour) for(const g of k.coat===3?[1,-1]:[1]) for(let i=0;i<8;i++) stud(b,on(R,k.coat===3?g*.2:.02,1.09+i*.05,.011),[g*.2,0,1],.0068,GOLD);
    for(const g of[1,-1]){ const e=k.epau; const Yo=x=>over(/musket/.test(s.weapon||''),x); tube(b,[[g*.1,Yo(.1)+.005,.0],[g*.14,Yo(.14)+.006,.0],[g*(e?.178:.19),Yo(e?.178:.19)+.006,.0]],.026,{col:e||k.face||C,m:12,tile:S.linen,flat:.18,up:[0,0,1],n:6}); if(e){ sheet(b,hi?14:7,1,(u,v)=>{ const a=mix(-1.75,1.75,u); return [g*(.172+.05*cos(a)+.012*v),Yo(.19)+.004-.045*v-.01*cos(a),.002+.066*sin(a)]; },{col:e,m:12,uv:(u,v)=>at(S.hair,u,1-v),c:[g*.15,1.44,0],back:{col:e,tile:S.hair,d:.002}}); pad(b,[g*.183,Yo(.185)+.006,.002],[.045,.011,.064],{col:e,m:12,tile:S.linen,e:.9}); }
      const two=/musket|pike/.test(s.weapon||''),[,E,Wr]=(two?ARMS.rifle:ARMS.shield)[g],M=t=>E.map((v,j)=>mix(v,Wr[j],t)); tube(b,[M(.66),M(.74),M(.95),M(.98)],t=>.047-.008*t+(t<.2?-.004:0),{col:k.face,m:12,tile:S.linen,n:hi?10:6,part:g>0?7:8}); if(hi) for(const t of[.74,.88]) stud(b,M(t).map((v,j)=>v+[g*.043,.01,0][j]),[g,.1,0],.006,GOLD,g>0?7:8); } }
  function cross(b,s,k,R,two){ if(s.cross) for(const g of[1,-1]) sash(b,R,g*.72,1.47,-g*.95,1.04,.062,s.cross,{off:g>0?.024:.028,two}); if(s.cross){ pad(b,on(R,-.0,1.245,.032),[.026,.03,.005],{col:BRS,e:.5,m:2}); pad(b,[-.13,.955,-.125],[.085,.058,.03],{col:0x1a1512,tile:S.leather,e:.35,part:21}); tube(b,[[.19,1.0,-.06],[.205,.86,-.1],[.21,.7,-.15]],t=>.019*(1-.3*t),{col:0x1a1512,m:12,tile:S.leather,flat:.5,part:21}); tube(b,[[.188,1.0,-.06],[.18,1.05,-.045],[.19,1.1,-.03]],.01,{col:BRS,part:21}); } else if(k.coat===2){ sash(b,R,-.7,1.47,.95,1.04,.05,0xe6e0d0,{off:.045,two}); } else belt(b,R,1.03,.05,0x17130f,{off:.016,buckle:GOLD}); }
  function pack(b,s,k,hi){ const hide=0x9a6e48; pad(b,[0,1.27,-.185],[.165,.15,.065],{col:hide,tile:S.hair,e:.38}); sheet(b,hi?8:3,hi?5:2,(u,v)=>{ const x=(u*2-1)*.168; return [x,1.425-.17*v,-.188-.068*sm(0,.25,v)-.004*sin(u*PI)]; },{col:0xa87a50,m:12,uv:(u,v)=>at(S.hair,u,1-v),c:[0,1.35,0],back:{col:DK,tile:S.leather,d:.003}}); for(const x of[-.095,0,.095]){ strap(b,[[x,1.44,-.12],[x,1.445,-.24],[x,1.36,-.266],[x,1.15,-.258]],.022,0xd9d0bd); if(hi) pad(b,[x,1.24,-.264],[.013,.011,.004],{col:BRS,m:2,e:.4}); }
    tube(b,Array.from({length:hi?9:3},(_,i)=>{ const t=i/(hi?8:2)*2-1; return [t*.2,1.485-.012*t*t,-.185]; }),t=>.057+.004*sin(t*19),{col:0x8a8272,m:12,tile:S.linen,n:hi?12:7,uv:(u,v)=>at(S.linen,v,tri(u*2))}); for(const g of[1,-1]) disc(b,[g*.2,1.473,-.185],[g,0,0],.056,[[1,0x6e675a],[.55,0x8a8272]]); for(const g of[1,-1]) strap(b,curve([[g*.1,1.46,-.13],[g*.118,over(true,.118)+.01,-.01],[g*.125,1.455,.1],[g*.15,1.28,.11],[g*.16,1.15,-.05],[g*.13,1.14,-.13]],3),.032,0xd9d0bd); if(s.cross){ const P=[-.2,.92,.0]; pad(b,P,[.035,.07,.06],{col:0x7a6a50,tile:S.linen,e:.5,part:21}); } }
  function flag(b,c){ if(typeof c==='string') return ADD.standard(b,c); b.tag=14; const X=.3,Z=-.15; tube(b,[0,1,2,3,4].map(i=>[X,.5+i*.8,Z]),.019,{part:9,col:ASH,m:12,tile:S.wood,n:6}); leaf9(b,X,3.7,Z); const n=b.q>1?26:10,m=b.q>1?8:3,f=(u,v)=>{ const w=u**.8,d=.09*w*sin(u*8+v*1.6)+.035*w*sin(u*17-v*3); return [X+d,3.66-.9*v-.16*u*u*(.5+.5*v),Z-.02-1.25*u*(1-.07*sin(u*8))]; }; sheet(b,n,m,f,{part:9,col:c,m:12,uv:(u,v)=>at(S.linen,tri(u*3),1-v),c:[X-5,3.2,Z-.6],k:(u,v)=>.95+.25*cos(u*8+v*1.6)}); sheet(b,n,m,f,{part:9,col:c,m:12,uv:(u,v)=>at(S.linen,tri(u*3),1-v),c:[X+5,3.2,Z-.6],k:(u,v)=>.9-.2*cos(u*8+v*1.6)}); tube(b,[...Array.from({length:9},(_,i)=>f(i/8,0)),...Array.from({length:5},(_,i)=>f(1,i/4)),...Array.from({length:9},(_,i)=>f(1-i/8,1))],.014,{part:9,col:GOLD,m:12,tile:S.hair,n:4}); b.tag=0; }
  const leaf9=(b,x,y,z)=>{ tube(b,[[x,y-.02,z],[x,y+.03,z],[x,y+.1,z],[x,y+.2,z]],t=>[.022,.014,.034,.001][Math.round(t*3)],{part:9,col:GOLD,n:6,flat:.5}); };

  /* ---- horse furniture: cloth, saddle, bridle, girth, tail ---- */
  let hc=null; function hide(){ if(hc) return hc; const d=model('horse_hi'),k=HORSE.k,NZ=24,NA=24,T=Array.from({length:NZ},()=>new Float32Array(NA)); for(let i=0;i<d.p.length/3;i++){ const x=(d.p[i*3]-HORSE.x)*k*HORSE.f,y=(d.p[i*3+1]-HORSE.y)*k-1.2,z=(d.p[i*3+2]-HORSE.z)*k*HORSE.f; if(z<-1.25||z>.6||y<-.5) continue; const a=(Math.atan2(x,y)/2/PI*NA+NA)%NA,R=Math.hypot(x,y),q=(z+1.25)/1.85*(NZ-1); for(const j of[Math.floor(q),Math.ceil(q)]) for(const e of[Math.floor(a)%NA,Math.ceil(a)%NA]) T[j][e]=mx(T[j][e],R); }
    for(const r of T) for(let p=0;p<10;p++) for(let i=0;i<NA;i++) if(!r[i]) r[i]=mx(r[(i+1)%NA],r[(i+NA-1)%NA]); for(let p=0;p<2;p++) for(let j=1;j<NZ-1;j++) for(let i=0;i<NA;i++) T[j][i]=mx(T[j][i],(T[j-1][i]+T[j+1][i])/2);
    return hc=(a,z,o)=>{ const q=mx(0,mn(NZ-1.001,(z+1.25)/1.85*(NZ-1))),j=q|0,f=q-j,t=((a/2/PI*NA)%NA+NA)%NA,i=t|0,g=t-i,i2=(i+1)%NA,R=mix(mix(T[j][i],T[j][i2],g),mix(T[j+1][i],T[j+1][i2],g),f)+o; return [sin(a)*R,1.2+cos(a)*R,z]; }; }
  function saddle(b,cloth,coat){ if(b.tack==='none') return; const hi=b.q>1,Q=hide(),cl=cloth||0x6b4a30,ed=cloth?GOLD:LE,A=cloth?1.75:1.45; b.tag=16; const F=(u,v)=>{ const e=(u*2-1),a=e*A*(1-.06*v),p=Q(a,mix(.24,-.78,v)+.05*e*e*(v-.5),.016+.02*e*e+.006*sin(v*14+e*3)*e*e); return p; }; sheet(b,hi?24:12,hi?12:5,F,{part:9,col:cl,m:12,uv:(u,v)=>at(S.linen,tri(v*3),tri(u*4)),c:[0,1.2,-.2],back:{col:DK,tile:S.linen,d:.004}}); const n=hi?12:5,e=[]; for(let i=0;i<=n;i++) e.push(F(0,i/n)); for(let i=1;i<=2*n;i++) e.push(F(i/2/n,1)); for(let i=n-1;i>=0;i--) e.push(F(1,i/n)); tube(b,e,cloth?.016:.008,{part:9,col:ed,m:12,tile:S.hair,n:4,flat:.6,rep:10});
    const y=HORSE.back; if(b.tack!=='cloth') sheet(b,hi?16:8,hi?12:6,(u,v)=>{ const x=u*2-1,z=mix(.25,-.32,v),h=.1*sm(.25,0,v)+.12*sm(.72,1,v),w=.2+.06*sin(v*PI); return [x*w,y+.035+h*(1-x*x*.6)-.11*x*x,z]; },{part:9,col:0x6a4026,m:12,uv:(u,v)=>at(S.leather,u,v),c:[0,y-.3,-.1],back:{col:DK,tile:S.leather,d:.02}}); tube(b,Array.from({length:hi?25:13},(_,i)=>{ const a=i/(hi?24:12)*2*PI; return skinHit([0,1.25,.02],[sin(a),cos(a),0],.008+.03*sm(.2,.6,cos(a))); }),.03,{part:9,col:LE,m:12,tile:S.leather,n:4,flat:.25,loop:1,up:[0,0,1],rep:8}); b.tag=0; }

  // The horse's body with every edge bent to follow the surface, so the outline is round up close. Same corner list as the model, four times as fine.
  let hmesh=null; function horseMesh(){ if(hmesh) return hmesh; const d=model('horse_hi'),k=HORSE.k,f=HORSE.f,key=i=>[0,1,2].map(j=>Math.round(d.p[i*3+j]*1e4)).join(),sum={}; for(let i=0;i<d.p.length/3;i++){ const n=sum[key(i)]??=[0,0,0]; for(let j=0;j<3;j++) n[j]+=d.q[i*3+j]; }
    const V=Array.from({length:d.p.length/3},(_,i)=>{ const n=nm(sum[key(i)]); return {p:[(d.p[i*3]-HORSE.x)*k*f,(d.p[i*3+1]-HORSE.y)*k,(d.p[i*3+2]-HORSE.z)*k*f],n:[n[0]*f,n[1],n[2]*f],u:[d.u[i*2],d.u[i*2+1]]}; });
    const mid=(a,c)=>{ const e=V3(c.p,a.p),g=(e[0]*a.n[0]+e[1]*a.n[1]+e[2]*a.n[2])/8,h=(e[0]*c.n[0]+e[1]*c.n[1]+e[2]*c.n[2])/8; return {p:[0,1,2].map(j=>(a.p[j]+c.p[j])/2-g*a.n[j]+h*c.n[j]),n:nm([0,1,2].map(j=>a.n[j]+c.n[j])),u:[(a.u[0]+c.u[0])/2,(a.u[1]+c.u[1])/2]}; };
    const o=[]; for(let t=0;t<d.i.length;t+=3){ const A=V[d.i[t]],B=V[d.i[t+1]],C=V[d.i[t+2]],x=mid(A,B),y=mid(B,C),z=mid(C,A); o.push(A,x,z,x,B,y,z,y,C,x,y,z); } return hmesh=o; }
  // Where a line from inside the horse leaves its skin.
  function skinHit(o,d,out){ const T=horseMesh(); let best=0; d=nm(d); for(let t=0;t<T.length;t+=3){ const a=T[t].p,e=V3(T[t+1].p,a),g=V3(T[t+2].p,a),h=cr(d,g),q=e[0]*h[0]+e[1]*h[1]+e[2]*h[2]; if(ab(q)<1e-9) continue; const s=V3(o,a),u=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])/q; if(u<0||u>1) continue; const w=cr(s,e),v=(d[0]*w[0]+d[1]*w[1]+d[2]*w[2])/q; if(v<0||u+v>1) continue; const r=(g[0]*w[0]+g[1]*w[1]+g[2]*w[2])/q; if(r>0&&r<.6) best=mx(best,r); } best+=out; return [o[0]+d[0]*best,o[1]+d[1]*best,o[2]+d[2]*best]; }
  let tk=null; function tackLines(){ if(tk) return tk; const ax=t=>[0,mix(2.03,1.76,t),mix(.72,1.05,t)],ring=(c,up,n)=>Array.from({length:n+1},(_,i)=>{ const a=i/n*2*PI; return skinHit(c,[sin(a),cos(a)*up[0],cos(a)*up[1]],.005); });
    const nose=ring(ax(.62),[.77,.63],20),side=g=>curve([.66,.5,.3,.1,-.1].map(t=>{ const c=ax(t); return skinHit([0,c[1]+(t<.2?.02:0),c[2]-.03],[g,t<0?.35:0,t<0?-.1:0],.006); }),3),bit=g=>skinHit(ax(.78),[g,-.25,0],.004);
    const brow=Array.from({length:13},(_,i)=>{ const a=mix(-1.5,1.5,i/12); return skinHit(ax(.02),[sin(a),cos(a)*.77,cos(a)*.63],.006); }),poll=Array.from({length:13},(_,i)=>{ const a=mix(-1.9,1.9,i/12); return skinHit([0,2.0,.64],[sin(a),cos(a),-.05],.006); }),throat=Array.from({length:13},(_,i)=>{ const a=mix(1.5,2*PI-1.5,i/12); return skinHit([0,1.97,.66],[sin(a),cos(a),0],.008); });
    return tk={nose,side:[side(1),side(-1)],bit:[bit(1),bit(-1)],brow,poll,throat,eye:[1,-1].map(g=>skinHit([0,1.985,.79],[g,.12,.1],-.012))}; }
  function horseHead(b,coat){ const hi=b.q>1,K=tackLines(),L={part:9,col:0x2a1a10,m:12,tile:S.leather,n:4,flat:.35},c=rgb(coat),pale=c[0]+c[1]+c[2]>1.2,HC=pale?0xb9b2a4:0x120d0a; crestOn=true; if(b.tack!=='none'){
    const st=(p,r,up)=>tube(b,hi?p:p.filter((_,i)=>!(i%2)||i===p.length-1),r,{...L,...(up?{up}:{})}); st(K.nose,.011); st(K.brow,.011); st(K.poll,.012); st(K.throat,.008); for(const e of[0,1]){ const g=e?-1:1; st(K.side[e],.01); tube(b,[K.side[e][0],K.bit[e]],.008,L); if(hi) stud(b,K.bit[e],[g,0,0],.022,BRS,9);
      const B=K.bit[e]; tube(b,curve([B,[B[0]+g*.05,B[1]-.07,B[2]-.25],[g*.2,1.66,.45],[g*.14,1.9,.2],[g*.05,1.98,.06]],hi?5:2),.007,{...L,n:hi?4:3}); } } else tube(b,Array.from({length:13},(_,i)=>{ const a=i/12*2*PI; return skinHit([0,1.62,.3],[sin(a),cos(a)*.77,-cos(a)*.63],.01); }),.011,{...L,col:0x8a734c,tile:S.hair,flat:1,loop:1,n:4});
    // mane: falls on the right of the neck in uneven locks, with the roots crossing to the left
    const cr0=curve([[0,1.755,.13],[0,1.845,.27],[0,1.99,.43],[0,2.08,.54],[0,2.17,.665]],8),n=hi?40:14,at2=u=>{ const q=u*(cr0.length-1),i=mn(cr0.length-2,q|0),t=q-i; return [0,1,2].map(j=>mix(cr0[i][j],cr0[i+1][j],t)); },len=u=>mix(.2,.27,sin(u*PI))*(.8+.34*hash(Math.round(u*n),5))*mix(.6,1,sm(0,.15,u));
    const fall=(g,l,lift)=>(u,v)=>{ const p=at2(u),d=l(u)*v,w=mix(.155,.085,u),y=mn(1,d/.2),wv=.012*sin(u*47+v*3)*v; return [g*((v?w*Math.sqrt(1-(1-y)**2):0)+lift+wv),p[1]+.016*(1-v)-d,p[2]-.03*v-.02+.02*sin(u*23)*v]; },hair={part:9,col:HC,m:12,uv:(u,v)=>at(S.hair,tri(u*6),v*.92),k:(u,v)=>.55+.6*v};
    sheet(b,n,hi?6:3,fall(1,len,.016),{...hair,c:[-1,1.9,.4],back:{...hair,d:.004},both:1}); sheet(b,n,2,fall(-1,u=>.045+.03*hash(Math.round(u*n),8),.01),{...hair,c:[1,1.9,.4]});
    if(hi) sheet(b,8,4,(u,v)=>{ const x=(u-.5)*(.1-.05*v),p=skinHit([x,2.04-.13*v,.7+.1*v],[0,.77,.63],.008+.012*(1-v)); return [p[0]+.01*sin(v*4),p[1],p[2]]; },{...hair,uv:(u,v)=>at(S.hair,tri(u*2),v*(.8+.2*hash(Math.round(u*8)))),c:[0,1.9,.6]});
    crestOn=false; b.tag=17; for(const e of K.eye) b.sph(.024,0x0b0604,...e,{part:9,m:2,seg:hi?10:6});
    b.tag=16; for(const [x,l,w,z] of hi?[[0,1,.06,0],[.035,.86,.045,-.02],[-.035,.92,.045,.015],[.012,.74,.05,-.045],[-.015,1.07,.034,.03]]:[[0,1,.075,0]]){ const Y=y=>1.5-(1.5-y)*l,T=curve([[x*.3,1.5,-1.32],[x*.6,1.5,-1.43],[x,Y(1.34),-1.52+z],[x*1.3,Y(1.06),-1.55+z],[x*1.5+.02,Y(.78),-1.53+z],[x*1.2+.03,Y(.46),-1.49+z*1.6]],hi?5:2); tube(b,T,t=>t<.2?mix(.022,w*.75,t/.2):w*mix(.75,1,sm(.2,.5,t))*(1-sm(.5,1,t)*.94),{...hair,n:hi?8:5,flat:.8,uv:(u,v)=>at(S.hair,tri(u),v*.95),k:(u,v)=>.55+.35*hash(Math.round(u*8),3+l*9)}); } b.tag=0; }

  /* ---- war elephant ---- */
  function elephant(b){ const hi=b.q>1,C=0x857b70,N=hi?26:b.q?14:9,skinned={m:14,part:9},grow=(Rg,n)=>{ const o=[]; for(let i=0;i<Rg.length-1;i++) for(let s=0;s<n;s++){ const t=s/n,g=j=>{ const a=Rg[mx(0,i-1)][j],p=Rg[i][j],c=Rg[i+1][j],d=Rg[mn(Rg.length-1,i+2)][j]; return .5*(2*p+(c-a)*t+(2*a-5*p+4*c-d)*t*t+(3*p-a-3*c+d)*t**3); }; o.push([g(0),g(1),mx(.01,g(2)),mx(.01,g(3))]); } o.push(Rg.at(-1)); return o; };
    const shape=[[-2.0,2.35,.02,.02],[-1.93,2.36,.4,.48],[-1.6,2.4,.74,.8],[-1.1,2.4,.9,.93],[-.5,2.28,1.02,.99],[.1,2.24,1.04,.98],[.6,2.34,.92,.93],[1.05,2.52,.68,.82],[1.35,2.7,.52,.68],[1.62,2.86,.53,.64],[1.92,2.93,.53,.62],[2.2,2.84,.44,.55],[2.42,2.66,.3,.4],[2.54,2.5,.21,.26]],Rg=grow(shape,hi?3:b.q?2:1);
    const secs=[],sec=n=>secs.push([n,b.p.length/3]); sec('skin'); const skin=(a,i)=>{ const[z,y,w,h]=Rg[i],s=sin(a),c=cos(a); let x=w*Math.sign(s)*ab(s)**.92,q=h*c; if(z<1.2&&c<-.2) q*=.94; const spine=.05*G((a>PI?a-2*PI:a)/.16)*sm(1.2,.6,z),rib=.012*sin(z*17)*sm(-1.2,-.6,z)*sm(.9,.3,z)*ab(s),brow=z>1.4?.05*G((z-2.05)/.16)*G((ab(a>PI?a-2*PI:a)-.75)/.3):0,temple=z>1.4?-.05*G((z-2.0)/.15)*G((ab(a>PI?a-2*PI:a)-1.35)/.25):0; const k=1+rib+brow+temple+.008*sin(a*7+z*9); return [x*k,y+(q+spine)*k,z]; };
    sheet(b,N,Rg.length-1,(u,v,i,j)=>skin(u*2*PI,j),{...skinned,wrap:1,col:C,c:[0,2.3,0],k:(u,v,p)=>.72+.3*sm(1.5,3,p[1])+.08*sin(p[2]*5+p[0]*7)});
    // trunk, tusks, mouth
    sec('trunk'); const tr=curve([[0,2.66,2.34],[0,2.3,2.62],[0,1.8,2.78],[0,1.25,2.76],[0,.8,2.66],[0,.48,2.74],[.02,.36,2.95],[.03,.42,3.1]],hi?8:b.q?3:2); tube(b,tr,t=>mix(.27,.062,t**.72)*(1+(hi?.035*sin(t*190):0)),{...skinned,col:C,n:hi?14:b.q?8:6}); sec('head'); pad(b,[0,2.2,2.22],[.17,.1,.24],{...skinned,col:0x6f665d,e:.9}); for(const g of[1,-1]){ sec('head'); tube(b,curve([[g*.24,2.38,2.36],[g*.31,2.0,2.62],[g*.33,1.72,2.98],[g*.27,1.7,3.38]],hi?5:2),t=>mix(.07,.008,t**1.3),{col:0xd9cba6,m:12,tile:S.leather,part:9,n:hi?9:6}); tube(b,[[g*.2,2.56,2.2],[g*.232,2.44,2.32],[g*.255,2.3,2.42],[g*.272,2.2,2.49]],t=>.1-.028*t,{...skinned,col:C,n:hi?10:6});
      b.sph(.026,0x0a0705,g*.478,2.84,2.13,{part:9,m:2,seg:10}); if(b.q) for(const e of[1,-1]) tube(b,curve([[g*.47,2.84,2.07],[g*.494,2.84+e*.024,2.13],[g*.452,2.835,2.2]],3),t=>.008+.012*sin(t*PI),{...skinned,col:C,n:5});
      sec(g>0?'earL':'earR'); // ear: broad, thin and ragged at the lower edge
      const E=(u,v)=>{ const a=mix(-.25,PI+.35,v),R=.78*(1-.18*sm(.55,1,v)+.05*sin(v*19))*(v<.3?.9+.1*sm(0,.3,v):1),x=u*R*sin(mn(PI,mx(0,a)))*(.95),y=cos(a)*R*(.62+.38*u)*1.05,w=.045*sin(u*5+v*6)*u+.16*u*u-.1*u*sm(.35,0,v)+.02*sin(v*26)*u*u; return [g*(.5+x*.62+w*.6),2.78+y-.12*u,1.62-x*.66-w*.5]; }; sheet(b,hi?10:b.q?4:2,hi?18:b.q?8:5,E,{...skinned,col:0x8a7c72,c:[0,2.7,3.6],k:(u,v)=>.72+.25*u}); sheet(b,hi?10:b.q?4:2,hi?18:b.q?8:5,E,{...skinned,col:0x7a6c63,c:[0,2.7,-2]}); }
    sec('tail'); tube(b,curve([[0,2.7,-1.92],[0,2.4,-2.12],[0,1.8,-2.14],[.04,1.35,-2.08]],4),t=>mix(.06,.02,t),{...skinned,col:C,n:6}); tuft(b,[.04,1.4,-2.08],-.28,.05,0x1a1512);
    for(const[x,z,p]of[[.56,.82,1],[-.56,.82,2],[.54,-1.28,2],[-.54,-1.28,1]]){ sec('leg'+(secs.filter(s=>s[0].startsWith('leg')).length)); const f=z>0,L=f?[[2.74,.02,.03],[2.66,.22,.26],[2.45,.37,.42],[2.15,.41,.45],[1.75,.37,.38],[1.3,.29,.3],[.95,.27,.275],[.7,.235,.24],[.35,.235,.25],[.12,.285,.31],[.03,.3,.33],[0,.28,.31]]:[[2.86,.02,.03],[2.76,.26,.36],[2.5,.42,.56],[2.15,.44,.6],[1.75,.38,.5],[1.3,.3,.36],[.95,.25,.28],[.7,.215,.24],[.35,.225,.25],[.12,.275,.31],[.03,.29,.33],[0,.27,.31]]; sheet(b,hi?18:b.q?9:6,hi?20:b.q?11:5,(u,v)=>{ const q=v*(L.length-1),i=mn(L.length-2,q|0),t=q-i,y=mix(L[i][0],L[i+1][0],t),a=u*2*PI,w=1+.014*sin(y*44)*sm(1.4,.9,y)+.012*sin(a*5+y*6),bd=f?.05*sm(1.2,.8,y):-.1*G((y-.75)/.3)+.0; const X=x*(1-.24*sm(1.9,2.7,y)); return [X+sin(a)*mix(L[i][1],L[i+1][1],t)*w,y,z+bd+cos(a)*mix(L[i][2],L[i+1][2],t)*w]; },{wrap:1,m:14,part:p+10,base:1.7,col:0x7d7369,c:[x,1,z],k:(u,v)=>.95-.25*v}); if(b.q) for(let i=0;i<4;i++){ const a=(i-1.5)*.5; pad(b,[x+sin(a)*.285,.065,z+(f?.05:0)+cos(a)*.315],[.055,.06,.022],{part:p+10,base:1.7,m:12,tile:S.leather,col:0xb0a288,e:.8}); } }
    // cloth over the back, ropes, timber tower hung with hides
    sec('load'); const ci=Rg.map((r,i)=>[r[0],i]).filter(r=>r[0]>-1.45&&r[0]<.85).map(r=>r[1]); sheet(b,hi?26:12,ci.length-1,(u,v,i,j)=>{ const a=(u*2-1)*1.5,p=skin(a<0?a+2*PI:a,ci[j]),e=sm(.75,1,ab(u*2-1)); return [p[0]*1.035+Math.sign(a)*.03*e+.02*e*sin(p[2]*9),p[1]+.035*(1-e)-.12*e,p[2]]; },{part:9,col:0xffffff,m:12,uv:(u,v)=>at(S.gilt,tri(v*3),tri(u*4+.5)),c:[0,2.2,-.3],back:{col:0x5a2a22,tile:S.linen,d:.006}}); for(const z of[-.95,.35]) if(b.q) tube(b,Array.from({length:25},(_,i)=>{ const a=i/24*2*PI,k=Rg.reduce((m,r,j)=>ab(r[0]-z)<ab(Rg[m][0]-z)?j:m,0),p=skin(a,k); return [p[0]*1.055,2.3+(p[1]-2.3)*1.055,p[2]]; }),.03,{part:9,col:0x8a734c,m:12,tile:S.hair,n:5,loop:1,rep:20});
    const y0=3.24,y1=4.12,w0=.68,w1=.74,d0=.66,d1=.72,Z=-.3,cor=[[1,1],[-1,1],[-1,-1],[1,-1]],pt=(c,t,o=0)=>[c[0]*(mix(w0,w1,t)+o),mix(y0,y1,t),Z+c[1]*(mix(d0,d1,t)+o)]; for(let i=0;i<4;i++){ const A=cor[i],B=cor[(i+1)%4],F=(u,v)=>{ const p=pt(A,v),q=pt(B,v),n=[(A[0]+B[0])/2,0,(A[1]+B[1])/2]; return p.map((s,j)=>mix(s,q[j],u)+n[j]*.012*sin(v*PI*3)); }; sheet(b,hi?6:2,hi?6:2,F,{part:9,col:0xd9b890,tile:S.back,uv:(u,v)=>at(S.back,v*.9,u),c:[0,3.6,Z],back:{col:0x9a7a5a,tile:S.back,d:.03}}); tube(b,[pt(A,-.06,.01),pt(A,1.05,.01)],.045,{part:9,col:0x7d5a3a,m:12,tile:S.wood,n:hi?7:5}); for(const t of[.02,.98]) tube(b,[pt(A,t,.02),pt(B,t,.02)],.036,{part:9,col:0x7d5a3a,m:12,tile:S.wood,n:hi?6:4}); const M=pt(A,.56,.03).map((v,j)=>(v+pt(B,.56,.03)[j])/2),n=[(A[0]+B[0])/2,0,(A[1]+B[1])/2]; disc(b,M.map((v,j)=>v+n[j]*.05),n,.27,[[1,0x6b4427],[.9,0x8f2b22],[.5,0xd0b070],[.3,0x8f2b22]]); stud(b,M.map((v,j)=>v+n[j]*.06),n,.05,BRS,9); }
    sheet(b,2,2,(u,v)=>[(u*2-1)*w0,y0+.05,Z+(v*2-1)*d0],{part:9,tile:S.back,col:0xb0906a,c:[0,0,Z]}); const o=b.oy; b.part=0; b.oy=3.3;
    // the same three people who fall from it, see BEAST.WHO: the driver astride the neck, two in the tower
    const q0=b.q; b.q=mn(b.q,1); BEAST.SEAT.forEach(([x,y,z],i)=>{ sec('man'+i); b.ox=x; b.oy=y; b.oz=z; units.man(b,UNITS[BEAST.WHO[i]].s,!i); }); b.oy=o; b.ox=b.oz=0; b.q=q0; BEAST.rig(b,secs); }

  /* ---- field gun ---- */
  const GUNNERS=[[1.25,-.3],[-1.25,-.5],[.9,-1.6]]; // where the crew stands
  function cannon(b,s){ const hi=b.q>1,el=.08,Y=.98,G=0x59664c,bz=z=>[0,Y+(z-.1)*sin(el),z]; const pr=[[-.72,.02],[-.71,.045],[-.66,.05],[-.63,.035],[-.6,.12],[-.585,.165],[-.5,.168],[-.49,.15],[-.1,.142],[-.09,.155],[-.05,.155],[-.04,.136],[.35,.126],[.36,.137],[.4,.137],[.41,.118],[1.02,.1],[1.06,.112],[1.12,.132],[1.17,.128],[1.178,.06]]; tube(b,pr.map(p=>bz(p[0])),t=>pr[Math.round(t*(pr.length-1))][1],{part:9,col:BRONZE,n:hi?20:10,uv:(u,v)=>{ const i=Math.round(v*(pr.length-1)); return [pr[i][1]>.15||i>17?.6:.2,i<5?.4:.15]; }}); disc(b,bz(1.179),[0,sin(el),1],.061,[[1,0x040404]]); tube(b,[[-.24,Y-.01,.02],[.24,Y-.01,.02]],.05,{part:9,col:BRONZE,n:hi?10:6}); for(const g of[1,-1]) if(hi) tube(b,curve([bz(-.3).map((v,j)=>v+[g*.05,.13,0][j]),bz(-.25).map((v,j)=>v+[g*.055,.2,0][j]),bz(-.12).map((v,j)=>v+[g*.055,.2,0][j]),bz(-.07).map((v,j)=>v+[g*.05,.13,0][j])],3),.014,{part:9,col:BRONZE,n:6});
    for(const g of[1,-1]){ const pts=[[.42,.99],[.1,1.0],[-.3,.9],[-.9,.62],[-1.6,.28],[-2.0,.12],[-2.12,.1],[-2.1,.0],[-1.7,.04],[-.9,.34],[-.2,.58],[.38,.66]],c=[g*.215,0,0]; const top=pts.slice(0,7),bot=pts.slice(6).reverse(); for(const f of[1,-1]) sheet(b,6,1,(u,v,i)=>{ const A=top[i],B=bot[mn(5,i)]||bot[5],p=v?(i===6?pts[7]:bot[i]):A; return [g*(.215-.05*sm(0,-2,p[0]))+f*.035,p[1],p[0]]; },{part:9,col:G,m:12,uv:(u,v)=>at(S.wood,v*.3,u),c:[g*.2-f,0,0]}); for(const E of[top,bot]) sheet(b,E.length-1,1,(u,v,i)=>[g*(.215-.05*sm(0,-2,E[i][0]))+(v*2-1)*.035,E[i][1],E[i][0]],{part:9,col:G,m:12,uv:(u,v)=>at(S.wood,v*.2,u),c:E===top?[0,-3,-1]:[0,3,-1]}); tube(b,[[g*.253,.985,.08],[g*.253,.78,.06],[g*.253,.62,.08]],.022,{part:9,col:IRON,n:4,flat:.3,up:[1,0,0]});
      const X=g*.72,R=.66,wy=.66; rimW(b,X,wy,.1,R-.055,.036,.05,G,hi); rimW(b,X,wy,.1,R-.002,.037,.007,IRON,hi,1); for(let i=0;i<(hi?12:8);i++){ const a=i/(hi?12:8)*2*PI; tube(b,[[X,wy+cos(a)*.08,.1+sin(a)*.08],[X+g*.02,wy+cos(a)*(R-.09),.1+sin(a)*(R-.09)]],t=>.028-.007*t,{part:9,col:G,m:12,tile:S.wood,n:hi?6:4}); } tube(b,[[X-g*.15,wy,.1],[X-g*.06,wy,.1],[X+g*.06,wy,.1],[X+g*.14,wy,.1]],t=>[.075,.1,.1,.06][Math.round(t*3)],{part:9,col:G,m:12,tile:S.wood,n:hi?12:7}); tube(b,[[X+g*.12,wy,.1],[X+g*.165,wy,.1]],.062,{part:9,col:IRON,n:hi?10:6}); disc(b,[X+g*.166,wy,.1],[g,0,0],.06,[[1,0x39342e]]); }
    tube(b,[[-.62,.66,.1],[.62,.66,.1]],.055,{part:9,col:G,m:12,tile:S.wood,n:4,a0:PI/4}); for(const z of[-.6,-1.3]) tube(b,[[-.2,.5+(z+.6)*.42,z],[.2,.5+(z+.6)*.42,z]],.04,{part:9,col:G,m:12,tile:S.wood,n:4}); tube(b,[[.0,.72,-.62],[0,.86,-.58]],.016,{part:9,col:IRON,n:6});
  }
  function rimW(b,X,Y,Z,r,w,t,col,hi,metal){ const n=hi?36:16; for(const[q0,q1,c]of[[[1,-1],[1,1],0],[[-1,1],[-1,-1],1],[[-1,1],[1,1],2],[[1,-1],[-1,-1],3]]) sheet(b,n,1,(u,v)=>{ const a=u*2*PI,q=v?q1:q0,R=r+q[1]*t; return [X+q[0]*w,Y+cos(a)*R,Z+sin(a)*R]; },{wrap:1,part:9,col,c:[c===0?X-9:c===1?X+9:X,Y,Z],...(metal?{uv:()=>[.5,.5]}:{m:12,uv:(u,v)=>at(S.wood,v*.3,tri(u*6))}),flip:c===3}); }

  /* ---- the far level: the same outlines and colours from a few triangles, so nothing changes shape as it comes closer ---- */
  // Helmets as rings from the top down: [height, size, lean forward, colour, surface].
  const FAR={ corinth:c=>[[1.824,.05,0,c],[1.77,.82,0,c],[1.69,1.04,0,c],[1.535,.98,0,c]], montef:c=>[[1.835,.05,0,c],[1.775,.75,0,c],[1.69,1.05,0,c],[1.682,1.14,-.01,c]], phryg:c=>[[1.868,.1,.07,c],[1.82,.55,.045,c],[1.74,.95,0,c],[1.69,1.08,.005,c]],
    boeot:c=>[[1.797,.05,0,c],[1.77,.7,0,c],[1.697,1,0,c],[1.675,1.5,0,c]], nasal:c=>[[1.865,.03,0,c],[1.79,.7,0,c],[1.69,1.1,0,c]], basc:c=>[[1.855,.05,-.03,c],[1.79,.75,-.015,c],[1.7,1.12,.006,c],[1.62,1.14,.02,c],[1.56,.95,.01,c]], sallet:c=>[[1.825,.05,0,c],[1.78,.75,0,c],[1.7,1.1,0,c],[1.64,1.28,-.03,c]],
    kettle:c=>[[1.832,.05,0,c],[1.785,.75,0,c],[1.705,1.14,0,c],[1.68,1.68,0,c]], shako:()=>[[1.9,.05,0,0x16161a,12],[1.902,1.15,0,0x16161a,12],[1.74,1,0,0x16161a,12],[1.692,1,0,0x16161a,12]], bear:()=>[[1.995,.1,0,0x2a221d,12],[1.95,.85,0,0x2a221d,12],[1.83,1.2,0,0x2a221d,12],[1.69,1.02,0,0x2a221d,12]], cuir:c=>[[1.82,.05,0,c],[1.77,.75,0,c],[1.735,1.05,0,0x1f1814,12],[1.69,1.1,0,0x1f1814,12]],
    cap:c=>[[1.835,.05,0,c,12],[1.83,.82,0,c,12],[1.735,1.02,0,c,12],[1.715,1.05,0,0x8d1f2a,12],[1.695,1.02,0,c,12]], hood:c=>[[1.8,.05,-.01,c,12],[1.76,.8,-.01,c,12],[1.69,1.08,-.005,c,12]] };
  function far(b,s,ride,two,sk,bare,boot){
    const k=KIT[s.kit]||{},A=k.armour,R=torso(two),metal=c=>SURF.get(c)??0,lin=(u,v)=>at(S.linen,.2+.6*tri(u*2),.1+.8*v),cloth=s.skirt||s.sleeve||s.body,N=8;
    const arm=k.fb!==undefined?k.fb:A==='mail'?MAIL:A==='linen'?0xe2d8c0:A==='cuirass'?ST:k.mail?MAIL:s.body; body(b,{...s,body:arm,...(A&&!s.sleeve?{slv:cloth}:{}),...(k.mail?{sleeve:MAIL}:{}),...(k.plate?{legs:STEEL,sleeve:STEEL,gloves:0x574636}:{})},ride,two,sk,boot,bare);
    const ring=(rows,o)=>sheet(b,N,rows.length-1,(u,v,i,j)=>{ const t=wrapTh(u)+PI,[y,r,z=0]=rows[j]; return [sin(t)*.103*r*(o.x||1),y,.064+z+cos(t)*.121*r]; },{wrap:1,c:[0,rows[rows.length-1][0]-.05,.06],uv:lin,...o});
    if(!ride) for(const d of[1,-1]){ b.sph(.052,k.plate?ST:boot,d*.222,.05,.085,{part:d>0?4:5,m:k.plate?2:3,s:[.95,.95,2.3],ry:d*.32}); if(!bare&&!k.plate) b.cyl(s.long?.064:s.hose!==undefined?.07:.083,.056,.33,s.long?s.legs:s.hose??boot,d*.19,.225,.0,{part:d>0?4:5,m:3,raw:6,open:true,rz:-d*.1}); }
    else if(!bare&&!k.plate) for(const d of[1,-1]){ b.tag=d>0?8:10; tube(b,[seat([d*.172,.38,.0],d),seat([d*.205,.07,.0],d)],t=>.084-.03*t,{part:9,col:s.long?s.legs:s.hose??boot,m:3,n:6}); b.tag=0; }
    // skirts, coats, straps
    const skirt=(y0,y1,w0,w1,col,o={})=>sheet(b,N,1,(u,v)=>{ const t=wrapTh(u),r=mix(w0,w1,v)*(1+.05*v*(Math.round(u*N)%2?1:-1)); return [sin(t)*r*1.06,mix(y0,y1,v),cos(t)*r*.92]; },{wrap:1,col,m:metal(col)===4?4:12,uv:lin,part:21,c:[0,1,0],...o}), SL=s.sl||.42;
    if(k.coat){ const C=A?s.sleeve:s.body; if(k.coat===3) skirt(1.03,.52,.19,.34,C); else for(const g of[1,-1]) sheet(b,2,1,(u,v)=>{ const t=g*mix(2,PI,u),r=.19+.05*v; return [sin(t)*r*(1-.3*v*(1-u)),mix(1.03,1.05-(k.tl||.36),v),cos(t)*r*.92]; },{col:C,m:12,uv:lin,part:21,c:[0,.9,.1],back:0});
      sheet(b,N,1,(u,v)=>{ const t=wrapTh(u),c=cos(t); return [sin(t)*(.078+.012*v),mix(1.545,1.48,v),.03+c*.09]; },{wrap:1,col:k.face,m:12,uv:lin,c:[0,1.5,.03]}); const Y=x=>over(two,x); for(const g of[1,-1]){ b.box(.1,.02,.075,k.epau||k.face||C,g*.14,Y(.14)+.008,0,{rz:-g*.2,m:0}); const[,E,W]=(two?ARMS.rifle:ARMS.shield)[g],M=t=>E.map((v,j)=>mix(v,W[j],t)); tube(b,[M(.72),M(1)],.043,{col:k.face,m:12,tile:S.linen,n:4,part:g>0?7:8}); if(k.lapel) sheet(b,1,2,(u,v)=>{ const y=mix(1.455,1.09,v); return on(R,g*mix(.0,mix(.6,.3,v),u),y,.022); },{col:k.lapel,m:12,uv:lin,c:[0,1.25,0]}); }
      if(k.coat<3&&!A) sheet(b,N,1,(u,v)=>on(R,wrapTh(u),mix(1.03,.97,v),.014),{wrap:1,col:k.seam||0xe6e0d0,m:12,uv:lin,c:[0,1,.03]}); }
    if(s.skirt&&!k.coat) skirt(1.03,1.02-(A==='muscle'?.36:SL),.19,.18+.25*(A==='muscle'?.36:SL),k.mail?MAIL:s.skirt);
    if(A==='mail') skirt(1.03,.82,.2,.262,MAIL); if(A==='linen') skirt(1.02,.79,.2,.264,0xe2d8c0); if(A==='muscle') skirt(1.02,.78,.2,.27,0x7d5330);
    if(!k.coat&&!k.nobelt) sheet(b,N,1,(u,v)=>on(R,wrapTh(u),mix(1.045,.995,v),.022),{wrap:1,col:s.belt&&s.belt!==BRONZE?s.belt:LE,m:12,uv:(u,v)=>at(S.leather,.5,.5),c:[0,1,.03]});
    if(s.cross) for(const r of[.6,-.6]) b.box(.05,.5,.008,s.cross,0,1.25,.152,{rz:r,m:3}); if(k.plate) for(const g of[1,-1]) b.sph(.1,ST,g*.2,1.43,.0,{s:[1.1,.9,1.05]});
    if(s.cape) sheet(b,6,2,(u,v)=>{ const t=mix(1.75,2*PI-1.75,u),S4=ab(sin(t)),r=mix(.15,.3,v**.8)*(1+.1*v*(Math.round(u*6)%2?1:-1)); return [sin(t)*r*1.35,1.49-(ride?.72:1)*v-.045*S4**4*(1-v),-.06+cos(t)*(r*.8+.05)]; },{col:s.cape,m:12,uv:lin,c:[0,1,.05],back:0}); if(s.cape) sheet(b,6,1,(u,v)=>{ const t=mix(1.75,2*PI-1.75,u),r=mix(.15,.3,v); return [sin(t)*r*1.33,1.48-(ride?.72:1)*v,-.05+cos(t)*(r*.8+.045)]; },{col:s.cape,m:12,uv:lin,c:[0,1,-3],k:()=>.5});
    if(s.pack){ b.box(.32,.29,.13,0x9a6e48,0,1.27,-.19,{m:3}); b.cyl(.058,.058,.4,0x8a8272,0,1.485,-.185,{rz:1.5708,raw:6,m:0}); }
    for(const f of k.add||[]) ADD[f](b,s,k,R,two,ride);
    // head
    b.tag=13; const col=k.shade||(s.hc===STEEL||s.hc===undefined?ST:s.hc===0x8b959b?0x96958f:s.hc),cap=(h,c)=>{ const rows=FAR[h](c); for(let i=0,j;i<rows.length-1;i=j){ j=i+1; while(j<rows.length-1&&rows[j][3]===rows[i][3]) j++; const C=rows[i][3],m=rows[i][4]??2; ring(rows.slice(i,j+1),{col:C,m,...(m===2?{uv:()=>[.15,.15]}:{})}); } },own=!FAR[k.helm]&&HELMS[k.helm],H=FAR[k.helm]||own?k.helm:'montef';
    if(k.coif||/^(cap|hood|sallet|basc)$/.test(H)){ soft=true; const c=k.coif||/sallet|basc/.test(H)?MAIL:s.hc; sheet(b,7,3,(u,v,i,j)=>{ const r=[[1.72,.1,.05,.13],[1.58,.098,.05,.125],[1.5,.13,.02,.12],[1.4,.2,.012,.14]][j],e=j<2?[.55,.5][j]:0,t=mix(e,2*PI-e,u); return [sin(t)*r[1],r[0],r[2]+cos(t)*r[3]]; },{col:c,m:c===MAIL?4:12,uv:lin,c:[0,1.5,.03]}); soft=false; }
    if(own) own(b,s,col); else cap(H,H==='hood'?s.hc:col); if(k.over) cap(k.over,ST);
    const quad=(p,C,m=12,uv=(u,v)=>at(S.hair,.3+.3*u,.2+.6*v))=>{ for(const g of[1,-1]) sheet(b,p.length-1,1,(u,v,i)=>v?p[i][1]:p[i][0],{col:C,m,uv,c:[-g*9,1.7,0]}); };
    if(H==='corinth') sheet(b,1,1,(u,v)=>[(u*2-1)*.05,mix(1.675,1.55,v),.190],{col:0x140d08,m:3,c:[0,1.6,0]}); if(H==='nasal') b.box(.022,.1,.012,IRON,0,1.645,.192,{m:2}); if(H==='basc'){ b.cyl(.0,.055,.1,ST,0,1.625,.235,{rx:1.5,raw:5,m:2}); b.box(.12,.01,.01,0x050505,0,1.668,.2,{m:3}); } if(/montef|phryg/.test(H)) for(const g of[1,-1]) sheet(b,1,1,(u,v)=>[g*.1*(1-.25*v),mix(1.69,1.565,v),mix(.0,.1,u)*(1-.2*v)+.06*v+.02],{col,m:2,c:[0,1.6,.05],uv:()=>[.2,.2],back:0});
    if(H==='shako'||H==='bear'||H==='cuir'){ if(H!=='bear') sheet(b,3,1,(u,v)=>{ const t=mix(-1,1,u); return [sin(t)*(.1+.02*v),1.705-.03*v*cos(t),.064+cos(t)*(.12+.055*v)]; },{col:0x120f0e,m:12,uv:()=>at(S.leather,.5,.5),c:[0,1.5,.1]}); if(H!=='cuir') b.box(.07,.085,.008,BRS,0,1.79,H==='bear'?.215:.198,{m:2}); const P=H==='bear'?[.145,1.85,.075,.2,.016,0xa5261f]:H==='cuir'?[.107,1.75,.05,.2,.013,0xa52a22]:[0,1.9,.19,s.plume?.17:.05,s.plume?.016:.024,s.plume||0xa52a22]; b.cyl(P[4]*.8,P[4],P[3],P[5],P[0],P[1]+P[3]/2,P[2],{raw:4,m:0}); }
    if(H==='cuir'){ quad([.3,1,1.7,2.5].map(a=>[[0,1.708+.11*sin(a),.064+.12*cos(a)],[0,1.708+.16*sin(a),.07+.15*cos(a)]]),BRS,2,()=>[.3,.2]); quad([[[.0,1.86,0],[0,1.8,-.02]],[[0,1.8,-.11],[0,1.72,-.07]],[[0,1.45,-.15],[0,1.43,-.09]]],0x1b1512); }
    if(k.crest&&s.crest){ if(k.crest==='feathers') for(const a of[-.28,0,.28]) quad([[[a*.06,1.84,.045],[a*.06,1.84,.065]],[[a*.18,1.97,.03],[a*.18,1.97,.066]],[[a*.34,2.09,.005],[a*.34,2.09,.025]]],s.crest); else if(k.crest==='tail') quad([[[0,1.84,.07],[0,1.825,.05]],[[0,1.865,-.02],[0,1.82,-.02]],[[0,1.72,-.13],[0,1.72,-.08]],[[0,1.54,-.14],[0,1.54,-.11]]],s.crest);
      else quad([.42,1.1,1.8,2.5,3.1].map(a=>[[0,1.712+.215*sin(a),.07+.22*cos(a)],[0,1.712+.11*sin(a),.064+.122*cos(a)]]).concat([[[0,1.45,-.16],[0,1.47,-.11]]]),s.crest); }
    b.tag=0;
    // hands
    if(k.shield) SHIELDS[k.shield](b,k.tile); const W=s.weapon,P={part:3},x=two?-.09:-.294,wd=(u,v)=>at(S.wood,.4,v);
    const pl=(len,y,t,w=.028,h=.27)=>{ b.cyl(.0145,.0165,len,ASH,x,y,.3,{rx:t,raw:3,m:3,...P}); const q=len/2+h/2; b.cyl(0,w*1.15,h,ST,x,y+cos(t)*q,.3+sin(t)*q,{rx:t,raw:4,s:[.35,1,1],...P}); };
    const rk=RACK[s.gun]; if(rk) return rk(b,x,s,k);
    if(W==='spear') pl(2.35,1.25,.62); if(W==='pike') pl(5.3,1.35,1.2,.024,.3); if(W==='lance') pl(2.9,1.15,1.38);
    if(W==='sword'){ const L=k.sword==='sabre'?.9:k.sword==='celt'?.76:.6,d=[cos(.3),sin(.3)]; b.box(.009,L,.045,ST,x,1.085+d[0]*(.1+L/2),.3+d[1]*(.1+L/2),{rx:.3,...P}); b.box(.03,.02,.11,BRS,x,1.18,.33,{rx:.3,...P}); b.cyl(.014,.014,.14,DK,x,1.1,.305,{rx:.3,m:3,...P}); }
    if(W==='axe'){ const pw=k.plate,L=pw?.78:.66,d=[cos(.35),sin(.35)],pt=(q,w)=>[1.4+d[0]*q-d[1]*w,.42+d[1]*q+d[0]*w],h=L-.06,B=pw?.09:.16,T=pw?.055:.125; b.cyl(.015,.0165,L*2,ASH,x,1.4,.42,{rx:.35,raw:4,m:3,...P}); blade(b,[pt(h,0),pt(h-.03,.01),pt(h-T,B*.9),pt(h,B*1.12),pt(h+T,B*.9),pt(h+.03,.01)],.007,ST,{x}); if(pw){ const q=pt(h+.17,0),e=pt(h,-.055); b.cyl(0,.014,.28,ST,x,q[0],q[1],{rx:.35,raw:4,...P}); b.box(.03,.035,.07,ST,x,e[0],e[1],{rx:.35,...P}); } }
    if(W==='bow') bow(b,s.kit==='longbow'||s.kit==='narcher',0); if(W==='musket') musket(b);
  }
  const units={man:(b,s)=>dress(b,s)};
  // Filled in by troops.js: extra clothing by name, and weapons by name (the `gun` of a soldier's description).
  const ADD={},RACK={},tools={ADD,RACK,KIT,HELMS,FAR,SHIELDS,S,at,G,tri,hash,mix,sm,nm,cr,V3,rgb,sheet,tube,curve,stud,pad,helm,bowl,rim,brim,coif,mane,knob,disc,tuft,chin,crest,torso,over,on,shell,edgeOf,neckRing,belt,sash,strap,pole,leaf,sword,blade,shield,circle,sq,kite,rimW,hair,wrapTh,seat,SKR,noseGuard,ST,IRON,BRS,LE,DK,GOLD,ASH,WAL,MAIL};
  return {man,far,elephant,cannon,saddle,horseMesh,horseHead,tools};
})();
function dress(b,s){ man(b,s); } // the whole soldier, from units.js
