// Procedural people, animals and machines. Each unit type becomes one geometry (near and far versions) so it can be instanced.
// aP per vertex: part (which joint moves it), base height of the body it belongs to, surface type.
// Parts: 0 upper body, 1/2 thighs, 4/5 shins, 3 right arm, 6 left arm, 9 rigid, 11/12 animal legs.
// Surfaces: 0 cloth, 1 skin, 2 metal, 3 leather and wood, 4 mail.
THREE.ColorManagement.legacyMode = false;
const SKIN=0xd8a688, STEEL=0x9aa3a8, BRONZE=0xa9752f, WOOD=0x5b3b22;
const SURF=new Map([[SKIN,1],[0xa06a48,1],[STEEL,2],[BRONZE,2],[0xe0b63c,2],[0x8b959b,2],[0xc4ccd0,2],[WOOD,3],[0x3a2a1c,3],[0x7a4d2c,3],[0x7f8990,4],[0x848d92,4],[0x9aa3a9,2],[0x7d868b,4]]);
class Build {
  constructor(q=1){ this.q=q; this.p=[]; this.n=[]; this.c=[]; this.a=[]; this.w=[]; this.t=[]; this.bw=[]; this.bone2=null; this.tag=0; this.ox=this.oy=this.oz=0; this.part=0; this.M=null; }
  add(g,col,x,y,z,o={}){
    g=g.index?g.toNonIndexed():g;
    if(o.s) g.scale(...o.s);
    if(o.rx) g.rotateX(o.rx); if(o.rz) g.rotateZ(o.rz); if(o.ry) g.rotateY(o.ry); if(o.quat) g.applyQuaternion(o.quat);
    g.translate(x,y,z); if(this.M) g.applyMatrix4(this.M); g.translate(this.ox,this.oy,this.oz);
    const P=g.attributes.position.array,N=g.attributes.normal.array,UV=g.attributes.uv?.array,C=new THREE.Color(col),part=o.part??this.part,m=o.m??SURF.get(col)??0;
    const base=part>10&&part<13?o.hip:this.oy;
    for(let i=0;i<P.length;i+=3){ this.p.push(P[i],P[i+1],P[i+2]); this.n.push(N[i],N[i+1],N[i+2]); this.c.push(C.r,C.g,C.b); this.a.push(part,base,m); this.w.push(0,0,0); this.t.push(0,0); this.bw.push(...(this.bone2||partBones(part,P[i],P[i+1]-this.oy,this.tag))); }
    return this;
  }
  // one vertex, fully specified
  v(x,y,z,nx,ny,nz,r,g,bl,part,m,w0,w1,w2,u=0,vv=0){ this.p.push(x+this.ox,y+this.oy,z+this.oz); this.n.push(nx,ny,nz); this.c.push(r,g,bl); this.a.push(part,this.oy,m); this.w.push(w0,w1,w2); this.t.push(u,vv); this.bw.push(...(this.bone2||partBones(part,x,y,this.tag))); }
  raw(k,col,m,x,y,z,ry,part){ const d=model(k),C=new THREE.Color(col),c=Math.cos(ry),s=Math.sin(ry); for(const i of d.i){ const a=i*3,X=d.p[a],Z=d.p[a+2],nx=d.q[a],nz=d.q[a+2]; this.v(X*c+Z*s+x,d.p[a+1]+y,-X*s+Z*c+z,nx*c+nz*s,d.q[a+1],-nx*s+nz*c,C.r,C.g,C.b,part,m,0,0,0); } }
  fixBase(){ for(let i=1;i<this.a.length;i+=3) if(this.a[i]>1&&this.a[i-1]===3) this.a[i]-=1.16; }
  seg(o,d){ return this.q>1?Math.max(o.seg||0,d+4):this.q?Math.max(5,Math.min(o.seg||7,9)):4; }
  box(w,h,d,col,x,y,z,o){ return this.add(new THREE.BoxGeometry(w,h,d),col,x,y,z,o); }
  cyl(a,b,h,col,x,y,z,o={}){ return this.add(new THREE.CylinderGeometry(a,b,h,o.raw||this.seg(o,10),1,!!o.open),col,x,y,z,o); }
  sph(r,col,x,y,z,o={}){ return this.add(new THREE.SphereGeometry(r,this.seg(o,12),this.q>1?11:this.q?6:3),col,x,y,z,o); }
  bone(a,c,r0,r1,col,o={}){ const A=new THREE.Vector3(...a),B=new THREE.Vector3(...c),d=B.clone().sub(A),L=d.length(),m=A.clone().add(B).multiplyScalar(.5);
    return this.cyl(r1,r0,L,col,m.x,m.y,m.z,{...o,quat:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())}); }
  lathe(pts,col,o={}){ return this.add(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),this.q>1?28:this.q?12:6),col,0,0,0,o); }
  done(){
    const g=new THREE.BufferGeometry(),f=(a,k)=>new THREE.Float32BufferAttribute(a,k);
    g.setAttribute('position',f(this.p,3)); g.setAttribute('normal',f(this.n,3)); g.setAttribute('color',f(this.c,3)); g.setAttribute('aP',f(this.a,3)); g.setAttribute('aW',f(this.w,3)); g.setAttribute('uv',f(this.t,2)); g.setAttribute('aB',f(this.bw,3));
    g.computeBoundingSphere(); return g;
  }
}
// Ragdoll bones (numbered in ragdoll.js) for each vertex: [bone, second bone, share of the second].
const ease=(a,b,v)=>{ const t=Math.max(0,Math.min(1,(v-a)/(b-a))); return t*t*(3-2*t); };
function partBones(part,x,y,tag){ const L=x>0; if(tag?.length) return [tag[0],tag[1],Math.abs(y-1.12)<.1?1:0]; if(tag) return [tag,tag,0]; if(part===3) return [11,11,0]; if(part===6) return [12,12,0]; if(part===7||part===8) return [part===7?4:6,0,0]; /* cuffs and arm plates stay on the forearm */ if(part===1||part===2) return [part===1?7:9,0,0]; if(part===4||part===5) return [part===4?8:10,part===4?26:27,ease(.13,.07,y)]; if(part===21) return y<.86?[9,7,ease(-.09,.09,x)]:[0,x>1e-6?7:9,.98*ease(.97,.84,y)*(.5+.5*ease(0,.06,Math.abs(x)))]; if(part===9) return [16,16,0]; return [0,1,waist(y)]; }
const ARMS={shield:{1:[[.167,1.37,.005],[.3,1.208,-.016],[.231,1.096,.211]],'-1':[[-.167,1.38,.005],[-.314,1.213,-.011],[-.296,1.094,.225]]},rifle:{1:[[.14,1.37,.04],[.073,1.256,.19],[-.046,1.132,.403]],'-1':[[-.167,1.38,.005],[-.301,1.219,-.034],[-.143,1.116,.137]]}};
// Belly and hip near the hands are labelled as arm in the scans, hence the arm weight check.
const waist=y=>ease(.94,1.2,y);
function bodyBones(r,sg,x,y,z,two,arm){ const i=sg>0?0:2; if(r>=3&&r<=5&&arm<.3&&y<1.2) r=y>.99?10:6;
  if(r===0) return [1,2,ease(1.49,1.57,y)]; if(r===1) return [1,2,ease(1.49,1.58,y)];
  if(r>=3&&r<=5){ if(r===5) return [4+i,4+i,0]; const[A,B,C]=ARMS[two?'rifle':'shield'][sg],u=(P,Q)=>{ let n=0,d=0; [x,y,z].forEach((v,j)=>{ n+=(v-P[j])*(Q[j]-P[j]); d+=(Q[j]-P[j])**2; }); return n/d; }; if(r===3){ const t=u(A,B); return t<.55?[1,3+i,ease(-.2,.35,t)]:[3+i,4+i,.5*ease(.75,1.05,t)]; } return [3+i,4+i,.5+.5*ease(-.05,.25,u(B,C))]; }
  if(r===2&&y>.99){ const s=ease(.13,.2,Math.abs(x))*ease(1.2,1.34,y)*.5; return s>0?[1,3+i,s]:[0,1,waist(y)]; }
  if(r===10) return [0,1,waist(y)];
  if(y<.16) return [8+i,sg>0?26:27,ease(.135,.06,y-.35*Math.max(0,z-.06))];
  return y>.7?[0,7+i,ease(.97,.84,y)*(.5+.5*ease(0,.06,sg*x))]:[7+i,8+i,ease(.58,.45,y)]; }
// Scanned and sculpted models (see tools/), unpacked on first use.
const modelCache={};
function model(k){ if(modelCache[k]) return modelCache[k]; const d=MODELS[k],u=(b,T)=>new T(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer),o={p:Float32Array.from(u(d.p,Int16Array),v=>v/32767*d.s),q:Float32Array.from(u(d.q,Int8Array),v=>v/127),u:Float32Array.from(u(d.u,Uint16Array),v=>v/32767),i:u(d.i,d.w===4?Uint32Array:Uint16Array)}; for(const e of'rahkdmeo') if(d[e]) o[e]=Float32Array.from(u(d[e],Uint8Array),v=>v/255); return modelCache[k]=o; }
function modelGeo(k,s=1){ const d=model(k),g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(d.p.map(v=>v*s),3)); g.setAttribute('normal',new THREE.BufferAttribute(d.q,3)); g.setAttribute('uv',new THREE.BufferAttribute(d.u,2)); g.setIndex(new THREE.BufferAttribute(d.i,1)); return g; }
const HIP=.945,KNEE=.514;
// Dresses the real body: modelled shirt, trousers and shoes go over photographed skin. Plate armour hugs the body itself.
// Surfaces: 0 cloth, 1 skin or paint, 2 metal, 3 leather, 4 mail, 5 horse, 7 folded cloth, 8 folded camouflage, 9 shoe, 10 eye, 11 photographed skin.
function body(b,s,ride,two,sk,boot,bare,only){
  const nm=two?'rifle_':'shield_',lod=b.q>1?'hi':b.q?'mid':'lo',Cc=new THREE.Color(),S0=new THREE.Color(SKIN),metal=c=>SURF.get(c)??0,tunic=s.body!==sk&&s.body!==SKIN,dark=new THREE.Color(s.skin?0x17100c:0x35241a),tall=!bare&&!s.camo&&!s.long,shin=(y,b0)=>s.hose!==undefined&&y>.1?s.hose:b0;
  const shirt=b.q&&tunic&&metal(s.body)!==2,pants=b.q&&!bare&&metal(s.legs)!==2,sl=b.q&&s.sleeve&&metal(s.sleeve)!==2,short=b.q&&tunic&&!s.sleeve,fold=c=>{ const m=metal(c); return m?m:s.camo&&c===CAMO?8:7; };
  const layer=(d,paint)=>{ const n=d.p.length/3,L=new Array(n);
    for(let i=0;i<n;i++){ const a=i*3,y0=d.p[a+1]; let x=d.p[a],y=y0,z=d.p[a+2],nx=d.q[a],ny=d.q[a+1],nz=d.q[a+2]; const r=Math.round(d.r[i]*255),sg=d.d[i]>.5?1:-1,P=paint(i,r,x,y,z,nz,sg); if(!P) continue;
      const bb=bodyBones(r,sg,x,y,z,two,d.a[i]),k=(.38+.62*Math.pow(d.o[i],1.1))*(P.k??1),o=P.o||0; x+=nx*o; y+=ny*o; z+=nz*o;
      let arm=d.a[i]*(two?-1:sg),hip=d.h[i]*sg,knee=d.k[i],part=20;
      if(ride){ part=22; const rx=(py,pz,t)=>{ const q=Math.cos(t),e=Math.sin(t),dy=y-py,dz=z-pz,a2=ny; y=py+dy*q-dz*e; z=pz+dy*e+dz*q; ny=a2*q-nz*e; nz=a2*e+nz*q; }; const H=Math.abs(hip); rx(KNEE,.03,1.25*knee); rx(HIP,0,-1.05*H); x+=sg*H*Math.min(.24,Math.max(0,HIP+.05-y)*.75+.05); hip=0; knee=0; }
      L[i]=[x,y,z,nx,ny,nz,P.R*k,P.G*k,P.B*k,part,P.m,arm,hip,knee,P.u?P.u[0]:d.u[i*2],P.u?P.u[1]:d.u[i*2+1],r,d.d[i]>.5?1:0,bb]; }
    for(let t=0;t<d.i.length;t+=3){ const A=L[d.i[t]],B=L[d.i[t+1]],C=L[d.i[t+2]]; if(!A||!B||!C||only&&!only(A)) continue; for(const V of[A,B,C]){ const w=V.slice(0,16); w[10]=A[10]; if(A[10]!==11&&A[10]!==10){ w[6]=A[6]; w[7]=A[7]; w[8]=A[8]; } b.bone2=V[18]; b.v(...w); b.bone2=null; if(only) (b.side??=[]).push(V[17]); } } };
  const rgb=(c,m,o)=>{ Cc.set(c); return{R:Cc.r,G:Cc.g,B:Cc.b,m,o}; }; const leg=(y,m,o)=>{ const h=s.hose!==undefined&&y>.1,p=rgb(shin(y,boot),m,o); if(h) p.k=1.8; return p; };
  const d=model(nm+lod);
  layer(d,(i,r,x,y,z,nz,sg)=>{ let c=null,m=1,o=0; if(!b.q&&r>2&&r<6&&d.a[i]<.3&&y<1.1) r=y>.99?2:6; // hips marked as arm in the scans
    if(r===6||r===9){ if(pants||r===9&&shirt&&y>.99) return y<.36&&tall?leg(y,s.hose===undefined?3:0,s.hose===undefined?.02:.008):null; if(!bare||r===9&&tunic){ c=r===9&&bare?(s.skirt||s.body):s.legs; m=metal(c); o=.014; } }
    else if(r===7){ if(tall&&pants){ return y<(s.kit?.5:.37)?leg(y,s.hose===undefined?3:0,s.kit&&y>.38?-.012:s.hose===undefined?.022+.009*Math.max(0,(y-.1)/.27):.008+.012*Math.max(0,(y-.1)/.27)):null; } if(pants) return null; if(bare){ if(s.crest&&y<.5){ c=BRONZE; m=2; o=.009; } else if(s.wrapc!==undefined&&y<.43&&y>.095){ c=s.wrapc; m=0; o=.007+.0022*Math.sin(y*150); } } else { c=s.legs; m=metal(c); o=.014; } if(m!==2&&!(s.long&&y>.08)&&y<(bare?.16:.33)&&!(bare&&(s.crest||s.wrapc!==undefined)&&y>(s.crest?.13:.095))){ c=bare?boot:shin(y,boot); m=c===boot?3:0; o=.013; } }
    else if(r===8){ if(pants) return null; if(bare){ if(y<.022||y>.07&&y<.085){ c=boot; m=3; o=.004; } } else { c=metal(s.legs)===2?s.legs:boot; m=metal(c)||3; o=-.012; } }
    else if(r===2){ if(shirt) return null; if(tunic){ c=s.body; m=metal(c); o=.016; } }
    else if(r===3){ if(sl) return null; if(s.sleeve||s.slv){ c=s.sleeve||s.slv; m=metal(c); o=.012; } }
    else if(r===4){ if(sl) return y<1.085&&Math.hypot(x-sg*.2,z-.2)<.09?undefined:null; if(s.sleeve){ c=s.sleeve; m=metal(c); o=.012; } else if(s.crest){ c=0x5a3a24; m=3; o=.007; } }
    else if(r===5&&s.gloves){ c=s.gloves; m=3; o=.003; }
    if(c!==null) return rgb(c,m,o);
    if(d.e[i]>.5)return{R:1,G:1,B:1,m:10,o:0,u:[x-sg*.0292,y-1.6605]};
    Cc.set(sk); let R=Cc.r/S0.r,G=Cc.g/S0.g,B=Cc.b/S0.b; if(r===0){ const hair=y>1.715&&z<.1||y>1.63&&z<.0&&Math.abs(x)<.085||y>1.69&&z<.045,beard=!s.clean&&y<1.605&&z>.02&&d.m[i]<.2&&y>1.5; if(hair||beard){ const f=hair?.9:s.stub?.26:.62; R+=(dark.r*1.3-R)*f; G+=(dark.g*1.5-G)*f; B+=(dark.b*1.7-B)*f; if(hair) o=.006; } if(s.helm&&y>1.705) o=-.014; }
    return{R,G,B,m:11,o}; });
  if(b.q&&pants&&!only) layer(model(nm+'shoe_'+lod),()=>rgb(boot,9,0));
  if(b.q&&(shirt||pants||sl||short)) layer(model(nm+'cloth_'+lod),(i,r,x,y,z)=>{
    if(r===2){ if(!shirt||s.round&&y>(b.q>1?1.43:1.45)&&Math.hypot(x,z-.02)<.12) return null; return rgb(s.body,fold(s.body),.004); }
    if(r===3){ if(sl) return rgb(s.sleeve,fold(s.sleeve),.003); if(short){ const c=metal(s.body)===2?(s.skirt||s.body):s.body; return metal(c)===2?null:rgb(c,fold(c),.006); } return null; }
    if(r===4) return sl?rgb(s.sleeve,fold(s.sleeve),.003):null;
    return pants&&(!tall||y>.335)?rgb(s.legs,fold(s.legs),.004-(tall&&!s.brch?.026*ease(.415,.365,y):0)):null; });
}
const HORSE={k:1,x:0,y:0,z:0,f:1,back:1.5};
{ const d=MODELS.horse_hi?model('horse_hi'):null; if(d){ let a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9]; for(let i=0;i<d.p.length;i++){ a[i%3]=Math.min(a[i%3],d.p[i]); b[i%3]=Math.max(b[i%3],d.p[i]); } HORSE.k=2.25/(b[1]-a[1]); HORSE.x=(a[0]+b[0])/2; HORSE.y=a[1]; let hz=0; for(let i=0;i<d.p.length;i+=3) if(d.p[i+1]>b[1]-.1*(b[1]-a[1])) hz=d.p[i+2]; HORSE.z=(a[2]+b[2])/2; HORSE.f=hz>HORSE.z?1:-1; HORSE.z-=HORSE.f*-.18/HORSE.k; let top=0; for(let i=0;i<d.p.length;i+=3) if(Math.abs((d.p[i+2]-HORSE.z)*HORSE.k)<.15) top=Math.max(top,(d.p[i+1]-HORSE.y)*HORSE.k); HORSE.back=top+.02; } }
// Men face +z. Their right hand is at -x.
function man(b,s,ride){
  const sk=s.skin||SKIN,q=b.q,boot=s.boots||0x2f2218,bare=s.legs===sk||s.legs===SKIN,two=/musket|rifle|mg|bow|pike/.test(s.weapon||'');
  if(!s.camo) return GEAR[q?'man':'far'](b,s,ride,two,sk,bare,boot); // gear.js
  body(b,s,ride,two,sk,boot,bare);
  if(!ride&&!bare&&(s.legs===STEEL||!q)) for(const d of[1,-1]){ const S={part:d>0?4:5,m:s.legs===STEEL?2:3},c=s.legs===STEEL?STEEL:boot; b.sph(.052,c,d*.222,.05,.085,{...S,s:[.95,.95,2.55],ry:d*.32}); b.cyl(.05,.058,.12,c,d*.2,.1,.0,S); b.box(.1,.018,.26,0x120d09,d*.222,.01,.082,{...S,ry:d*.32,m:3}); }
  if(s.sleeve===STEEL&&q) for(const d of[1,-1]){ b.sph(.088,STEEL,d*.2,1.43,.015,{s:[1.05,.8,1]}); b.sph(.062,STEEL,d*.157,.525,.07,{part:d>0?1:2,s:[1,1.1,.7]}); }
  if(q&&!ride&&!bare&&!s.camo&&s.legs!==STEEL) for(const d of[1,-1]) b.cyl(.088,.08,.085,boot,d*.179,.35,.004,{part:d>0?4:5,m:3,seg:18});
  const bm=s.body===sk?1:undefined,plate=s.body===BRONZE||s.body===0xc4ccd0||s.body===0x9aa3a9;
  if(plate&&q){ b.cyl(.168,.19,.05,s.body,0,1.015,.012,{s:[1.06,1,.84],seg:20,open:true}); for(const d of[1,-1]) b.bone([d*.1,1.47,-.07],[d*.1,1.4,.13],.032,.032,s.body,{s:[1.5,1,.4]}); }
  if(s.skirt){ const SL=s.sl||.42,g=new THREE.CylinderGeometry(.18,.18+.25*SL,SL,q>1?40:q?18:7,q?5:1,true),P=g.attributes.position; for(let i=0;i<P.count;i++){ const a=Math.atan2(P.getX(i),P.getZ(i)),t=(SL/2-P.getY(i))/SL,k=1+t*.1*Math.sin(a*11+Math.sin(a*3))+t*.05*Math.sin(a*23); P.setX(i,P.getX(i)*k); P.setZ(i,P.getZ(i)*k); } g.computeVertexNormals(); b.add(g,s.skirt,0,1.02-SL/2,.0,{s:[1.06,1,.9],part:21});
    if(q&&bare&&plate) for(let i=0;i<18;i++){ const a=i/18*6.283; b.box(.058,.25,.014,0x6e4a2c,Math.sin(a)*.232,.87,Math.cos(a)*.198,{ry:a,m:3,part:21}); b.sph(.011,BRONZE,Math.sin(a)*.24,.77,Math.cos(a)*.206,{part:21,seg:5}); } }
  b.cyl(.168,.17,.05,s.belt||0x4a3020,0,1.0,.008,{s:[1.07,1,.84],m:3,seg:24,open:true}); if(q) b.box(.05,.045,.015,BRONZE,0,1.0,.155);
  if(s.cross){ for(const r of[.6,-.6]) b.box(.042,.52,.01,s.cross,0,1.24,.158,{rz:r,m:3}); if(q) for(let i=0;i<5;i++) b.sph(.011,BRONZE,0,1.08+i*.07,.172); b.box(.09,.06,.02,BRONZE,0,1.24,.166); }
  if(s.cape){ const g=new THREE.CylinderGeometry(.2,.42,1.08,q>1?30:q?14:6,q?8:1,true,1.85,2.58),P=g.attributes.position; for(let i=0;i<P.count;i++){ const a=Math.atan2(P.getX(i),P.getZ(i)),t=(.54-P.getY(i))/1.08,k=1+t*.13*Math.sin(a*9+t*1.5)+t*.06*Math.sin(a*19-t*3); P.setX(i,P.getX(i)*k); P.setZ(i,P.getZ(i)*k); } g.computeVertexNormals(); b.add(g,s.cape,0,.96,.02,{}); const h=g.clone(); const I=h.index.array; for(let i=0;i<I.length;i+=3){ const t=I[i]; I[i]=I[i+1]; I[i+1]=t; } const N=h.attributes.normal.array; for(let i=0;i<N.length;i++) N[i]*=-1; b.add(h,s.cape,0,.96,.02,{}); for(const d of[1,-1]) b.sph(.028,BRONZE,d*.13,1.45,.1); }
  if(s.pack){ b.box(.3,.34,.15,s.pack,0,1.27,-.2,{m:3}); b.cyl(.06,.06,.36,0x8b8474,0,1.49,-.2,{rz:1.5708,seg:14}); for(const d of[1,-1]){ b.bone([d*.11,1.46,-.1],[d*.12,1.47,.07],.02,.02,s.pack,{m:3}); b.bone([d*.12,1.47,.07],[d*.14,1.2,.15],.02,.018,s.pack,{m:3}); } }
  if(s.vest){ const v=s.vest; b.lathe([[.172,1.03],[.19,1.06],[.2,1.2],[.205,1.33],[.17,1.45],[.12,1.47]],v,{s:[1.06,1,.9]}); if(q){ for(let i=0;i<5;i++) b.box(.3,.014,.01,0x4b5036,0,1.1+i*.06,.186); for(const x of[-.1,0,.1]){ b.box(.08,.14,.045,0x565c40,x,1.12,.2); b.box(.082,.05,.05,0x4b5036,x,1.18,.2); } b.box(.1,.08,.04,0x565c40,.1,1.32,.19); b.box(.06,.12,.04,0x1c1f1c,-.12,1.33,.19,{m:3}); b.cyl(.004,.004,.2,0x111111,-.13,1.46,.17,{m:3}); for(const d of[1,-1]) b.box(.06,.16,.2,0x565c40,d*.2,1.1,.0); } }
  b.M=new THREE.Matrix4().makeTranslation(0,1.672,.033).multiply(new THREE.Matrix4().makeScale(.6,.66,.66)).multiply(new THREE.Matrix4().makeTranslation(0,-1.67,0));
  const h=s.hc||STEEL,hm={m:2},hs=s.helm; b.tag=13;
  if(hs==='corinth'){ b.sph(.205,h,0,1.74,-.02,{...hm,s:[1,1.05,1.08]}); for(const d of[1,-1]) b.box(.1,.26,.14,h,d*.115,1.56,.13,{...hm,ry:d*.5}); b.box(.035,.17,.03,h,0,1.68,.21,hm); b.cyl(.2,.23,.14,h,0,1.55,-.06,{...hm,open:true}); }
  if(hs==='dome'){ b.sph(.2,h,0,1.74,-.01,{...hm,s:[1,.95,1.05]}); b.cyl(.215,.25,.03,h,0,1.68,-.01,hm); for(const d of[1,-1]) b.box(.03,.2,.13,h,d*.185,1.58,.05,hm); b.box(.3,.02,.14,h,0,1.55,-.2,{...hm,rx:-.4}); }
  if(hs==='cone'){ b.cyl(.015,.205,.34,h,0,1.86,0,hm); b.cyl(.21,.21,.05,h,0,1.69,0,hm); b.box(.045,.2,.03,h,0,1.61,.2,hm); b.cyl(.19,.25,.3,0x7d868b,0,1.52,-.05,{m:4,open:true}); }
  if(hs==='great'){ b.sph(.205,h,0,1.76,-.01,{...hm,s:[1,1.1,1.08]}); b.cyl(.2,.18,.25,h,0,1.6,.02,{...hm,s:[1,1,1.12]}); b.box(.27,.022,.02,0x08090a,0,1.7,.215,{m:3}); b.cyl(.17,.24,.16,0x7d868b,0,1.44,0,{m:4}); }
  if(hs==='cap'){ b.cyl(.09,.2,.3,h,0,1.83,-.03,{rx:-.25,m:0}); b.cyl(.2,.24,.36,h,0,1.56,-.07,{open:true,m:0}); }
  if(hs==='hood'){ b.sph(.215,h,0,1.7,-.05,{m:0,s:[1,1.08,1]}); b.cyl(.17,.33,.22,h,0,1.45,-.02,{m:0}); }
  if(hs==='shako'){ b.cyl(.225,.185,.34,h,0,1.88,0,{m:3}); b.cyl(.23,.23,.03,0x0d0e10,0,2.05,0,{m:3}); b.box(.28,.02,.15,0x0b0b0b,0,1.72,.19,{rx:.25,m:3}); b.cyl(.045,.025,.24,s.plume||0xb02424,0,2.16,.18,{m:0}); b.cyl(.07,.07,.02,BRONZE,0,1.87,.205,{rx:1.5708}); }
  if(hs==='bear'){ b.sph(.25,0x120e0b,0,1.94,0,{m:0,s:[.95,1.25,.95]}); b.cyl(.04,.02,.34,0xb02424,.22,2.05,0,{m:0}); b.cyl(.07,.07,.02,BRONZE,0,1.88,.24,{rx:1.5708}); }
  if(hs==='bicorne'){ b.sph(.3,0x0f1114,0,1.84,0,{m:0,s:[1.25,.75,.45]}); b.sph(.03,0xc9c9c9,.16,1.86,.13,{m:0}); }
  if(hs==='mich'){ b.sph(.215,h,0,1.75,-.02,{m:0,s:[1,.98,1.08]}); for(const d of[1,-1]) b.box(.05,.15,.16,h,d*.2,1.62,-.02,{m:0}); b.box(.07,.07,.05,0x101214,0,1.83,.2,{m:3}); b.cyl(.2,.2,.09,0x0b1214,0,1.83,.03,{m:2,open:true,s:[1,1,1.05]}); }
  if(s.crest){ const g=new THREE.TorusGeometry(.235,.055,q?6:3,q?14:6,2.9); g.rotateY(1.5708); g.rotateX(.05); g.scale(.55,1.15,1.1); b.add(g,s.crest,0,1.76,-.03,{m:0,rx:-1.5}); }
  b.M=null; b.tag=0;
  const SH=s.shield,sc=s.sc,bo=s.boss||BRONZE,L={part:6};
  if(SH==='round'){ b.sph(.46,sc,.2,1.08,.3,{...L,s:[1,1,.2],seg:20,m:3}); b.add(new THREE.TorusGeometry(.445,.022,4,q?24:8),bo,.2,1.08,.31,L); b.sph(.085,bo,.2,1.08,.385,{...L,s:[1,1,.6]}); if(q) for(let i=0;i<8;i++) b.box(.035,.3,.008,bo,.2+Math.sin(i*.785)*.22,1.08+Math.cos(i*.785)*.22,.375,{...L,rz:-i*.785}); }
  if(SH==='scutum'||SH==='wicker'){ const H=SH==='scutum'?1.02:.95,mk=(r,f)=>{ const g=new THREE.CylinderGeometry(r,r,H,q?10:4,1,true,-.62,1.24); if(f) g.scale(1,1,1); return g; };
    b.add(mk(.5),sc,.2,1,-.12,{...L,m:3}); b.add(mk(.485).scale(-1,1,1),0x6b4a2c,.2,1,-.12,{...L,m:3});
    if(SH==='scutum'){ b.box(.035,.86,.02,bo,.2,1,.385,L); b.sph(.1,bo,.2,1,.385,{...L,s:[1,1,.6]}); b.box(.44,.025,.02,bo,.2,1.5,.33,L); b.box(.44,.025,.02,bo,.2,.5,.33,L); if(q) for(const[a,c]of[[1,1],[1,-1],[-1,1],[-1,-1]]) b.box(.02,.34,.01,0xd9b04a,.2+a*.12,1+c*.25,.375,{...L,rz:-a*c*.5,m:2}); }
    else for(let i=0;i<5;i++) b.box(.5,.03,.03,bo,.2,.62+i*.19,.365,L); }
  if(SH==='oval'){ b.sph(.33,sc,.2,1.02,.3,{...L,s:[1,1.7,.16],seg:16,m:3}); b.box(.045,.8,.03,bo,.2,1.02,.35,L); b.sph(.07,bo,.2,1.02,.365,L); }
  if(SH==='kite'){ const sh=new THREE.Shape(); sh.moveTo(0,-.68); sh.quadraticCurveTo(.3,-.1,.27,.2); sh.absarc(0,.2,.27,0,Math.PI); sh.quadraticCurveTo(-.3,-.1,0,-.68); const g=new THREE.ExtrudeGeometry(sh,{depth:.025,bevelEnabled:false,curveSegments:q?10:3}); b.add(g,sc,.2,1.14,.3,{...L,m:3}); b.box(.05,.85,.012,bo,.2,1.08,.335,{...L,m:0}); b.box(.48,.05,.012,bo,.2,1.28,.335,{...L,m:0}); }
  const W=s.weapon,P={part:3},x=two?-.09:-.294;
  const pole=(len,y,t)=>{ b.cyl(.016,.016,len,WOOD,x,y,.3,{rx:t,seg:5,...P}); const k=len/2; b.cyl(0,.032,.24,STEEL,x,y+Math.cos(t)*(k+.1),.3+Math.sin(t)*(k+.1),{rx:t,raw:4,s:[1,1,.5],...P}); };
  if(W==='spear') pole(2.4,1.25,.62); if(W==='pike') pole(4.8,1.35,1.2); if(W==='lance') pole(2.9,1.15,1.38);
  if(W==='sword'){ b.box(.045,.66,.012,STEEL,x,1.48,.42,{rx:.3,...P}); b.box(.15,.03,.04,BRONZE,x,1.16,.32,P); b.cyl(.016,.016,.13,WOOD,x,1.09,.3,{rx:.3,...P}); b.sph(.027,BRONZE,x,1.02,.28,P); }
  if(W==='axe'){ b.cyl(.018,.018,1.25,WOOD,x,1.4,.42,{rx:.35,seg:5,...P}); const g=new THREE.CylinderGeometry(.19,.19,.016,q?10:5,1,false,-.75,1.5); g.rotateZ(1.5708); g.rotateX(-1.5708); b.add(g,STEEL,x,1.92,.58,P); }
  if(W==='bow'){ b.add(new THREE.TorusGeometry(.95,.016,4,q?16:6,1.9),WOOD,-.08,1.12,-.47,{rz:-.95,ry:-1.5708,part:3}); b.tag=[11,12]; for(const e of[1,-1]) b.box(.005,.76,.005,0xd8cfb8,-.08,1.12+e*.38,.08,P); b.tag=15; b.cyl(.0045,.0045,.74,WOOD,-.08,1.12,.45,{rx:1.5708,seg:5,...P}); b.cyl(0,.011,.045,STEEL,-.08,1.12,.84,{rx:1.5708,raw:4,...P}); for(const e of[0,1]) b.box(.03*(1-e)+.003,.03*e+.003,.1,0xe6e0d2,-.08,1.12,.14,P); b.tag=0; // the string bends at the fingers
     b.cyl(.06,.05,.5,0x5a3a20,-.1,1.25,-.2,{rz:.45,m:3}); if(q) for(let i=0;i<5;i++) b.box(.03,.12,.005,0xe6e0d2,-.24+i*.022,1.53,-.2+i*.008,{rz:.45}); }
  if(W==='musket'){ const k=-.085,y=1.125,t={rx:-.06,...P}; b.box(.034,.045,.95,WOOD,k,y,.5,t); b.bone([k,y-.04,.06],[k,y-.07,-.2],.024,.045,WOOD,{m:3,...P}); b.cyl(.01,.011,1.1,STEEL,k,y+.055,.7,{rx:1.5108,seg:8,...P}); b.cyl(.001,.011,.42,STEEL,k,y+.095,1.45,{rx:1.5108,raw:4,...P}); for(const z of[.35,.62,.9]) b.cyl(.026,.026,.02,BRONZE,k,y+.01+z*.05,z,{rx:1.5108,...P}); b.box(.02,.05,.07,STEEL,k-.025,y+.02,.13,P); }
  if(W==='rifle') b.raw('m4_lo',0x202326,2,-.085,1.165,.3,Math.PI,3);
  if(W==='mg'){ b.part=3; b.ox-=.085; b.oy+=1.16; b.oz+=.28; gunMG(b); b.ox+=.085; b.oy-=1.16; b.oz-=.28; b.part=0; b.fixBase(); }
  if(s.flag){ b.tag=14; b.cyl(.02,.02,3.2,WOOD,.3,2.1,-.15,{part:9}); { const g=new THREE.BoxGeometry(.02,.85,1.25,1,1,q?16:3),P=g.attributes.position; for(let i=0;i<P.count;i++){ const z=P.getZ(i); P.setX(i,P.getX(i)+Math.sin(z*6)*.07*(.62-z)); } g.computeVertexNormals(); b.add(g,new THREE.Color(s.flag).lerp(new THREE.Color(0xffffff),.18).getHex(),.3,3.25,-.79,{part:9}); } b.sph(.05,BRONZE,.3,3.74,-.15,{part:9}); b.tag=0; }
}
function horse(b,c,cloth){
  const d=model(b.q>1?'horse_hi':b.q?'horse_hi':'horse_lo'),C=new THREE.Color(c),k=HORSE.k; // tint the photographed coat
  const dark=C.r+C.g+C.b<1.2; // dark points on the legs, hooves darker still
  const put=(x,y,z,nx,ny,nz,u,v)=>{ const leg=Math.max(0,Math.min(1,(.98-y)/.22)),lg=18+(z>-.5?0:4)+(x>0?0:2),t=2.6*(y<.1?.42:dark?.3+.7*ease(.35,.85,y):1); b.bone2=y<.7?[lg,lg+1,ease(.6,.46,y)]:y<1.05?[16,lg,ease(1.04,.84,y)]:[16,17,ease(.05,.45,z+(y-1.4)*.25)]; b.v(x,y,z,nx,ny,nz,C.r*t,C.g*t,C.b*t,leg>0?((x>0)===(z>0)?11:12):9,5,leg,z>0?1:-1,0,u,v); };
  if(b.q>1) for(const w of GEAR.horseMesh()) put(...w.p,...w.n,...w.u);
  else for(const i of d.i){ const a=i*3; put((d.p[a]-HORSE.x)*k*HORSE.f,(d.p[a+1]-HORSE.y)*k,(d.p[a+2]-HORSE.z)*k*HORSE.f,d.q[a]*HORSE.f,d.q[a+1],d.q[a+2]*HORSE.f,d.u[i*2],d.u[i*2+1]); } b.bone2=null;
  if(b.q){ GEAR.saddle(b,cloth,c); return GEAR.horseHead(b,c); }
  b.sph(.33,cloth||0x3c2517,0,HORSE.back-.03,-.02,{part:9,m:cloth?0:3,s:[.84,.34,1]}); if(cloth) for(const s of[1,-1]) b.box(.02,.42,.66,cloth,s*.33,HORSE.back-.32,-.08,{part:9,rz:s*.12}); b.cyl(.13,.17,.09,0x2a1a10,0,HORSE.back+.07,-.24,{part:9,m:3,s:[1.2,1,.35]});
}
const FR={legs:0xeee9dc,body:0x24407f,skirt:0x24407f,sl:.24,sleeve:0x24407f,cross:0xf2eee2,helm:'shako',hc:0x1b1d22,pack:0x7a4d2c,weapon:'musket'};
// hp, spd, atk (chance to fell per strike), cd, r = body radius, h = height
const UNITS = {
  hoplite:{n:'Spartan hoplites',atk:.5,def:.68,s:{legs:SKIN,body:BRONZE,skirt:0xa3201f,cape:0xa3201f,helm:'corinth',hc:BRONZE,crest:0xb8221f,shield:'round',sc:0xb8221f,weapon:'spear'}},
  persian:{n:'Persian infantry',atk:.3,def:.05,s:{legs:0xd9a441,body:0x6a3d8f,sleeve:0x6a3d8f,skirt:0x6a3d8f,belt:0xd9a441,helm:'cap',hc:0xe7d9b8,shield:'wicker',sc:0xb08a4e,boss:0x7b5a2b,weapon:'spear'}},
  immortal:{n:'Persian Immortals',atk:.42,def:.2,s:{legs:0x1f7a78,body:0xd7a82f,sleeve:0x1f7a78,skirt:0x1f7a78,belt:0x8d1f4a,helm:'cap',hc:0xf3e9d2,shield:'wicker',sc:0x8d1f4a,boss:0xd7a82f,weapon:'spear'}},
  parcher:{n:'Persian archers',atk:.2,def:0,rng:{k:'arrow',d:62,cd:4.5},s:{legs:0xc9702c,body:0x2d7f86,sleeve:0x2d7f86,skirt:0x2d7f86,helm:'cap',hc:0xe7d9b8,weapon:'bow'}},
  legionary:{n:'Roman legionaries',atk:.42,def:.5,s:{legs:SKIN,body:0x9aa3a9,skirt:0xa52a22,helm:'dome',hc:BRONZE,crest:0x2a2320,shield:'scutum',sc:0xa52a22,weapon:'sword'}},
  phalangite:{n:'Pike phalanx',atk:.3,def:.3,s:{legs:SKIN,body:0xe4dcc6,skirt:0x2c5a9c,helm:'dome',hc:BRONZE,crest:0xe4dcc6,shield:'round',sc:0x2c5a9c,weapon:'pike'}},
  celt:{n:'Gauls and Iberians',atk:.36,def:.12,s:{legs:0x58734c,body:SKIN,skirt:0x8b5a2b,belt:BRONZE,helm:'dome',hc:BRONZE,shield:'oval',sc:0x3e7a5e,weapon:'sword'}},
  african:{n:'Carthaginian infantry',atk:.42,def:.28,s:{skin:0xa06a48,legs:0xa06a48,body:0xf0e8d6,skirt:0xf0e8d6,helm:'dome',hc:BRONZE,crest:0x5d2c83,shield:'round',sc:0x5d2c83,weapon:'spear'}},
  cavalry:{n:'Ancient cavalry',hp:2.5,spd:8,atk:.5,def:.3,r:.8,h:2.5,horse:0x6a4327,s:{legs:SKIN,body:0xf0e8d6,skirt:0x5d2c83,helm:'dome',hc:BRONZE,weapon:'lance'}},
  elephant:{n:'War elephants',hp:42,spd:3.8,atk:.95,def:.9,r:1.7,h:4.2,cd:.7,beast:1,fear:0}, // see beasts.js
  mahout:{n:'Elephant driver',spare:1,s:{skin:0x8a5a3c,legs:0x8a5a3c,body:0xe7dcc2,sleeve:0x8a5a3c,skirt:0xe7dcc2,helm:'cap',hc:0xe7d9b8,bare:1}},
  elecrew:{n:'Elephant crew',spare:1,s:{skin:0xa06a48,legs:0xa06a48,body:0xe7dcc2,skirt:0x7d3326,helm:'dome',hc:0xb08a4a,weapon:'spear'}},
  elebow:{n:'Elephant archer',spare:1,s:{legs:0xa1262b,body:0xa1262b,sleeve:0xa1262b,skirt:0xa1262b,helm:'cap',hc:0xe7d9b8,weapon:'bow'}},
  huscarl:{n:'English huscarls',atk:.5,def:.55,s:{legs:0x6b5a3d,body:0x848d92,sleeve:0x848d92,skirt:0x848d92,helm:'cone',hc:STEEL,shield:'round',sc:0xd6a63a,boss:0x8f2d22,weapon:'axe'}},
  norman:{n:'Norman infantry',atk:.38,def:.28,s:{legs:0x6d3f2b,body:0x7f8990,sleeve:0x7f8990,skirt:0x7f8990,helm:'cone',hc:STEEL,shield:'kite',sc:0x2f5f9a,boss:0xf0e8d6,weapon:'spear'}},
  narcher:{n:'Norman archers',atk:.2,def:0,rng:{k:'arrow',d:55,cd:4.5},s:{legs:0x6d3f2b,body:0x4f7488,sleeve:0x4f7488,skirt:0x4f7488,helm:'hood',hc:0x8c6a3f,weapon:'bow'}},
  knight:{n:'Mounted knights',hp:3,spd:8,atk:.55,def:.4,r:.8,h:2.5,horse:0x3a2a20,s:{legs:0x7f8990,body:0x7f8990,sleeve:0x7f8990,helm:'cone',hc:STEEL,shield:'kite',sc:0xb33a2c,boss:0xf0e8d6,weapon:'lance'}},
  manatarms:{n:'French men-at-arms',atk:.45,def:.55,spd:2.6,s:{legs:STEEL,body:0x2746a0,sleeve:STEEL,skirt:0x2746a0,belt:0xe0b63c,helm:'great',hc:STEEL,plume:0,weapon:'axe'}},
  english:{n:'English men-at-arms',atk:.45,def:.4,s:{legs:STEEL,body:0xf0ece2,sleeve:STEEL,skirt:0xc22f2b,belt:0xc22f2b,helm:'great',hc:0x8b959b,weapon:'axe'}},
  longbow:{n:'English longbowmen',atk:.25,def:.05,rng:{k:'arrow',d:78,cd:3.8},s:{legs:0x8a3a2b,body:0xf0ece2,sleeve:0x55693d,skirt:0x55693d,belt:0xc22f2b,helm:'hood',hc:0x55693d,weapon:'bow'}},
  russian:{n:'Russian infantry',atk:.42,def:.35,rng:{k:'ball',d:48,cd:6.5},s:{legs:0xeee9dc,body:0x2f6a45,skirt:0x2f6a45,sl:.24,sleeve:0x2f6a45,cross:0xf2eee2,helm:'shako',hc:0x1b1d22,plume:0xf2eee2,pack:0x3a2a20,weapon:'musket'}},
  french:{n:'French line infantry',atk:.38,def:.25,rng:{k:'ball',d:38,cd:7.5},s:FR},
  guard:{n:'Imperial Guard',hp:1.5,atk:.5,def:.45,rng:{k:'ball',d:38,cd:6.5},s:{...FR,helm:'bear'}},
  cuirassier:{n:'Cuirassiers',hp:3,spd:8.5,atk:.55,def:.4,r:.8,h:2.5,horse:0x241a15,cloth:0x24407f,s:{legs:0xeee9dc,body:0xc4ccd0,sleeve:0x24407f,helm:'dome',hc:STEEL,crest:0xb8221f,weapon:'sword'}},
  cannon:{n:'Field guns',hp:5,spd:0,atk:0,def:.8,r:1.3,h:1.9,rng:{k:'shell',d:190,cd:9},s:FR},
  pcommander:{n:'Ancient commander',boss:1,hp:16,spd:6,atk:.85,def:.9,r:.85,h:2.7,horse:0xefe9dd,cloth:0x6b1d5e,s:{legs:SKIN,body:BRONZE,skirt:0x6b1d5e,cape:0x6b1d5e,helm:'corinth',hc:0xe0b63c,crest:0xf2eee2,weapon:'sword',flag:0x6b1d5e}},
  ncommander:{n:'Medieval commander',boss:1,hp:16,spd:6,atk:.85,def:.9,r:.85,h:2.7,horse:0x1d1714,cloth:0xc22f2b,s:{legs:STEEL,body:0xc22f2b,sleeve:STEEL,cape:0xe0b63c,helm:'great',hc:0xe0b63c,shield:'kite',sc:0xc22f2b,boss:0xe0b63c,weapon:'sword',flag:0xc22f2b}},
  fcommander:{n:'Emperor on horseback',boss:1,hp:16,spd:5,atk:.7,def:.9,r:.85,h:2.7,horse:0xefe9dd,cloth:0xa1262b,s:{legs:0xeee9dc,body:0x6f7275,sleeve:0x6f7275,cape:0x6f7275,helm:'bicorne',weapon:'sword',flag:0x24407f}}
};
// Discipline: how well each kind of soldier copes with seeing the impossible.
const DISC={hoplite:.85,immortal:.7,legionary:.62,phalangite:.74,huscarl:.68,guard:.82,knight:.6,cuirassier:.66,manatarms:.6,english:.62,russian:.72,french:.58,norman:.5,african:.58,celt:.45,cannon:.75,cavalry:.45,elephant:.3,pcommander:.95,ncommander:.95,fcommander:.95};
const DYE={persian:2,parcher:2,celt:2,narcher:2,norman:2,knight:2,huscarl:1,english:1,longbow:1,manatarms:1,african:1,cavalry:1,immortal:1}; // how freely an army's cloth strays from its main colour
function signOn(k){ const u=UNITS[k]; u.dye=DYE[k]||0; if(u.s) u.s={...u.s,kit:k}; u.disc=DISC[k]??.36; u.hp??=1; u.spd??=3.3; u.cd??=1.2; u.r??=.42; u.h??=1.9; u.reach??=u.r+1.3; }
for(const k in UNITS) signOn(k);
const geoCache={};
// The same shape for another mesh, without a second copy of it in memory. Only what is set on it afterwards is its own.
const lend=g=>{ const o=new THREE.BufferGeometry(); for(const k in g.attributes) o.setAttribute(k,g.attributes[k]); o.boundingSphere=g.boundingSphere; return o; };
function unitGeo(k,q){
  if(UNITS[k].wreck) q=Math.min(q,1); if(UNITS[k].boss) q=q||1; // one of a kind, so no plain version
  const id=k+q; if(geoCache[id]) return geoCache[id];
  const u=UNITS[k],b=new Build(q);
  if(k==='elephant') GEAR.elephant(b); else if(u.gun) TROOPS.gun(b,u.gun,q,u.wreck,u.bed);
  else if(u.horse){ b.tack=u.tack; horse(b,u.horse,u.cloth); b.oy=HORSE.back-.86; man(b,u.s,true); }
  else { b.one=1; man(b,u.s); }
  return geoCache[id]=b.done();
}
const CAMO=0x6e7350;
function marineGeo(mg){ const b=new Build(2); man(b,{camo:1,legs:CAMO,body:CAMO,vest:0x555b3e,sleeve:CAMO,boots:0x6b5740,gloves:0x2a2822,clean:1,helm:'mich',hc:0x5c6244,pack:0x474c35,belt:0x3a3f2b,weapon:mg?'mg':'rifle'}); for(const d of[1,-1]) b.sph(.066,0x33362a,d*.157,.53,.075,{part:d>0?1:2,s:[1,1.15,.75],m:3}); return b.done(); }
function tankModel(){
  const g=new THREE.Group(),m=machineMat(),T=0x85744e,D=0x6c5d40,K=0x24221f,put=(b,k,c,mm=0)=>b.add(modelGeo('t_'+k),c,0,0,0,{m:mm});
  let b=new Build(2); put(b,'hull',T,1); put(b,'wheel',D,1); put(b,'track',K,3); const hull=new THREE.Mesh(b.done(),m);
  b=new Build(2); put(b,'tur',T,1); put(b,'dark',K,3);
  b.cyl(.17,.17,1.7,0x5a5b42,0,.62,-2.95,{rz:1.5708,m:0}); b.box(.6,.35,.4,0x59603f,.7,.8,-2.2); b.box(.5,.3,.45,0x6a5a3c,-.6,.8,-2.15);
  const tur=new THREE.Mesh(b.done(),m); tur.position.set(0,1.72,-.2);
  b=new Build(2); put(b,'gun',T,1); const gun=new THREE.Mesh(b.done(),m); gun.position.set(0,.4,.2); tur.add(gun); g.add(hull,tur);
  g.traverse(o=>o.castShadow=true); return {g,hull,tur,gun};
}
// Skin stretched over cross-sections [z, centre height, half width, half height], nose to tail.
function loft(b,S,col,o={},x=0){ const N=28,P=[],I=[]; for(const[z,y,w,h]of S) for(let i=0;i<=N;i++){ const a=i/N*6.2832,c=Math.cos(a),q=Math.sin(a),e=.72; P.push(x+w*Math.sign(c)*Math.abs(c)**e,y+h*Math.sign(q)*Math.abs(q)**e,z); }
  for(let j=0;j<S.length-1;j++) for(let i=0;i<N;i++){ const a=j*(N+1)+i,d=a+N+1; I.push(a,a+1,d,a+1,d+1,d); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); b.add(g,col,0,0,0,{m:1,...o}); }
function apacheModel(){
  const g=new THREE.Group(),m=machineMat(),T=0x4d5340,D=0x434938,K=0x1f2322,C=0x3c5560;
  let b=new Build();
  loft(b,[[4.15,-.1,.02,.02],[4.05,-.1,.24,.24],[3.5,-.08,.4,.42],[2.6,-.05,.5,.58],[1.4,.02,.56,.7],[0,.1,.58,.8],[-1.4,.2,.56,.75],[-2.4,.25,.44,.55],[-4,.3,.28,.36],[-7.2,.42,.17,.24],[-7.9,.5,.05,.12]],T);
  loft(b,[[3.3,.3,.02,.02],[3.05,.42,.3,.2],[2.4,.62,.4,.36],[1.75,.75,.43,.45],[1.5,1.0,.43,.42],[.9,1.15,.44,.42],[.3,1.1,.4,.4],[.1,1.0,.3,.3]],C,{m:2});
  for(const[z,y,h]of[[2.4,.63,.38],[1.66,.84,.47],[.95,1.15,.45],[.3,1.1,.43]]) loft(b,[[z+.03,y,.44,h],[z-.03,y,.44,h]],K); for(const s of[1,-1]) b.bone([s*.34,.66,3],[s*.38,1.5,.3],.025,.025,K);
  loft(b,[[.6,1.0,.1,.2],[.3,1.05,.42,.45],[-.6,1.1,.5,.5],[-1.6,1,.42,.42],[-2.9,.7,.15,.2]],D); for(const s of[1,-1]){ loft(b,[[.5,.62,.02,.02],[.45,.62,.3,.3],[.1,.62,.38,.38],[-1,.62,.37,.36],[-1.9,.62,.26,.26],[-2,.62,.02,.02]],D,{},s*.82); b.cyl(.2,.2,.06,K,s*.82,.62,.47,{rx:1.5708}); b.cyl(.2,.2,.1,K,s*.82,.62,-1.96,{rx:1.5708}); loft(b,[[2.9,-.5,.02,.05],[2.7,-.5,.16,.2],[.4,-.5,.2,.24],[-.4,-.45,.03,.05]],D,{},s*.58); }
  b.sph(.2,K,0,-.05,4.15,{s:[1.5,.9,1]}); b.sph(.17,K,0,.28,3.75); b.box(.13,2,.95,T,0,1.25,-7.65,{rx:-.35}); b.box(2.9,.07,.7,T,0,.42,-7.6);
  b.box(4.9,.13,.95,T,0,-.1,.1); b.cyl(.35,.35,.35,D,0,2.28,-.4);
  for(const s of[1,-1]){ b.cyl(.27,.27,1.5,D,s*1.5,-.5,.2,{rx:1.5708,seg:9}); b.cyl(.22,.22,.04,K,s*1.5,-.5,.97,{rx:1.5708,seg:9}); for(const[x,y]of[[2.2,-.35],[2.5,-.35],[2.2,-.68],[2.5,-.68]]) b.cyl(.08,.08,1.5,K,s*x,y,.2,{rx:1.5708,seg:6}); b.cyl(.06,.06,.9,D,s*.75,-1,1.6,{rz:s*.4}); b.cyl(.28,.28,.2,K,s*.95,-1.4,1.6,{rz:1.5708,seg:10}); }
  b.cyl(.1,.14,.7,K,0,1.6,-.4); b.sph(.24,K,0,-.15,3.9); const body=new THREE.Mesh(b.done(),m);
  b=new Build(); for(let i=0;i<4;i++) b.box(.3,.04,6.6,K,Math.sin(i*1.5708)*3.4,0,Math.cos(i*1.5708)*3.4,{ry:i*1.5708}); b.cyl(.3,.3,.16,K,0,0,0); const rot=new THREE.Mesh(b.done(),m); rot.position.set(0,1.98,-.4);
  b=new Build(); for(let i=0;i<2;i++) b.box(.04,2.3,.2,K,0,0,0,{rx:i*1.5708}); const tail=new THREE.Mesh(b.done(),m); tail.position.set(.22,1.6,-7.7);
  b=new Build(); b.box(.3,.35,.5,K,0,0,0); b.cyl(.05,.05,1.5,K,0,-.05,.9,{rx:1.5708}); const gun=new THREE.Mesh(b.done(),m); gun.position.set(0,-.95,2.2);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(6.7,32),new THREE.MeshBasicMaterial({color:0x222222,transparent:true,opacity:.13,side:2,depthWrite:false})); disc.rotation.x=-1.5708; disc.position.copy(rot.position);
  body.add(rot,tail,gun,disc); g.add(body); body.traverse(o=>o.castShadow=o!==disc); return {g,body,rot,tail,gun};
}
function jetGeo(){ const b=new Build(),c=0x7d868a; b.cyl(.7,.5,11,c,0,0,0,{rx:1.5708,seg:8}); b.sph(.7,c,0,0,5.5,{s:[1,1,1.7]}); b.sph(.55,0x33505c,0,.6,3.6,{s:[1,.8,1.8]}); b.box(16,.25,2.4,c,0,-.2,.2); for(const s of[1,-1]){ b.cyl(.85,.75,3,0x6a7276,s*1.5,1.2,-2.6,{rx:1.5708,seg:10}); b.box(.2,2.3,1.7,c,s*2.5,.9,-5.5); } b.box(5.2,.2,1.6,c,0,0,-5.5); return b.done(); }
function gunMG(b){ const K=0x1b1e20,K2=0x2a2d2f,Z={rx:1.5708,m:3},M={rx:1.5708,m:2}; b.box(.058,.09,.46,K,0,0,.02,{m:3}); b.box(.05,.02,.4,K2,0,.055,.04,{m:3}); b.bone([0,-.005,-.2],[0,-.035,-.5],.034,.048,K,{m:3}); b.cyl(.012,.014,.56,K2,0,.018,.55,{...M}); b.cyl(.02,.02,.09,K,0,.018,.85,M); b.cyl(.011,.011,.4,K2,0,-.022,.44,M); b.cyl(.03,.03,.2,K,0,-.01,.34,Z);
    b.bone([0,-.05,-.12],[0,-.15,-.16],.018,.02,K,{m:3}); b.box(.004,.045,.006,K,0,.06,.78,{m:3}); b.box(.03,.01,.01,K2,0,.1,-.08,{m:3}); b.box(.006,.05,.01,K2,.014,.085,-.08,{m:3}); b.box(.006,.05,.01,K2,-.014,.085,-.08,{m:3});
    b.box(.11,.11,.14,0x474c35,.09,-.085,.08,{m:3}); for(let i=0;i<8;i++){ b.cyl(.006,.006,.055,BRONZE,.036+i*.006,.035-i*.011,.08,M); } for(const s of[1,-1]) b.bone([s*.015,-.02,.66],[s*.03,-.03,.44],.007,.006,K2,{m:2}); b.bone([.02,.07,.16],[.05,.11,.24],.008,.008,K,{m:3}); }
// The machine gun as its owner sees it: pressed and machined shapes with rounded edges. Side outlines are [forward, up].
function viewMG(b){ const K=0x1a1c1e,K2=0x292c2f,P=0x1d1e1c,Z={rx:1.5708,m:3},M={rx:1.5708,m:2};
  const cut=(pts,w,col,x=0,e=.004,m=3)=>{ const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1]))),g=new THREE.ExtrudeGeometry(s,{depth:w-2*e,bevelEnabled:true,bevelThickness:e,bevelSize:e*.8,bevelOffset:-e*.8,bevelSegments:3,curveSegments:8}); g.translate(0,0,-(w-2*e)/2); g.rotateY(-1.5708); b.add(g,col,x,0,0,{m}); };
  const rivet=(x,y,z,r=.0035)=>b.cyl(r,r,.003,K2,x,y,z,{rz:1.5708,m:2,raw:10});
  cut([[-.21,-.04],[.25,-.04],[.25,.022],[-.19,.022],[-.21,.005]],.054,K); // receiver
  cut([[-.15,.022],[.235,.022],[.245,.036],[.22,.05],[.02,.056],[-.12,.05],[-.15,.036]],.05,K2,0,.007); // feed cover
  for(let i=0;i<12;i++) cut([[-.1+i*.0155,.053],[-.0915+i*.0155,.053],[-.0925+i*.0155,.062],[-.099+i*.0155,.062]],.022,K,0,.0012); // rail on the cover
  cut([[.1,-.012],[.22,-.012],[.22,-.004],[.1,-.004]],.063,K2,0,.002); cut([[-.16,-.03],[.06,-.03],[.06,-.024],[-.16,-.024]],.059,K2,0,.002); // ribs pressed in the sides
  for(const s of[1,-1]){ for(const q of[[-.19,-.015],[-.1,-.012],[.0,.008],[.08,-.03],[.16,-.028],[.235,.008]]) rivet(s*.0275,q[1],q[0]); } b.cyl(.006,.006,.066,K2,0,.03,.232,{rz:1.5708,m:2,raw:14});
  b.cyl(.0075,.0075,.034,K2,-.04,-.016,.05,{rz:1.5708,m:2,raw:14}); b.sph(.0095,K,-.058,-.016,.05,{m:3}); // cocking handle
  cut([[-.2,.006],[-.25,.004],[-.33,.0],[-.47,-.008],[-.475,-.022],[-.47,-.13],[-.455,-.135],[-.4,-.088],[-.29,-.046],[-.2,-.036]],.042,P,0,.012); cut([[-.478,-.006],[-.468,-.004],[-.464,-.136],[-.476,-.138]],.046,0x131312,0,.004); // stock and butt pad
  cut([[-.13,-.036],[-.075,-.036],[-.082,-.06],[-.105,-.15],[-.15,-.15],[-.155,-.14],[-.135,-.075]],.03,P,0,.009); cut([[-.085,-.04],[-.01,-.04],[-.012,-.066],[-.03,-.074],[-.07,-.072],[-.076,-.066],[-.034,-.066],[-.02,-.06],[-.02,-.045],[-.085,-.045]],.014,K,0,.002); // grip and guard
  // barrel, gas tube and its rings
  b.cyl(.0125,.0155,.5,K2,0,.018,.5,{...M,raw:28}); b.cyl(.019,.019,.05,K,0,.018,.27,{...Z,raw:28}); b.cyl(.0115,.0115,.4,K,0,-.02,.44,{...M,raw:24}); for(const z of[.3,.46,.6]) b.cyl(.0165,.0165,.014,K2,0,-.02,z,{...M,raw:24}); cut([[.6,-.03],[.66,-.03],[.66,.034],[.645,.04],[.615,.04],[.6,.034]],.03,K,0,.005);
  b.cyl(.0145,.0145,.012,K,0,.018,.755,{...Z,raw:24}); b.cyl(.0165,.0135,.1,K,0,.018,.815,{...Z,raw:24}); for(let i=0;i<5;i++){ const a=i/5*6.283; b.box(.0042,.0018,.07,0x08090a,Math.sin(a)*.0158,.018+Math.cos(a)*.0158,.822,{rz:-a,m:3}); } b.cyl(.0085,.0085,.006,0x050505,0,.018,.866,{...Z,raw:18});
  // ribbed heat shield under the left hand
  cut([[.255,-.012],[.255,-.044],[.275,-.05],[.43,-.046],[.44,-.034],[.44,-.012]],.046,P,0,.008); for(let i=0;i<9;i++) cut([[.275+i*.017,-.046],[.283+i*.017,-.046],[.283+i*.017,-.014],[.275+i*.017,-.014]],.0485,0x151614,0,.002);
  // carrying handle, folded to the side, and legs folded back
  b.bone([.012,.03,.3],[.045,.062,.33],.0045,.0045,K2,{m:2}); b.bone([.045,.062,.3],[.045,.062,.4],.0105,.0105,P,{m:3}); for(const s of[1,-1]){ b.bone([s*.012,-.032,.64],[s*.03,-.052,.4],.0058,.0048,K2,{m:2}); b.bone([s*.03,-.052,.4],[s*.031,-.054,.37],.009,.007,K,{m:3}); }
  // sights
  cut([[.765,.03],[.795,.03],[.785,.052],[.775,.052]],.012,K,0,.002); b.cyl(.0016,.0016,.032,K2,0,.066,.78,{m:2,raw:10}); for(const s of[1,-1]) b.box(.0025,.03,.014,K,s*.0095,.066,.78,{m:3}); cut([[-.1,.05],[-.055,.05],[-.06,.06],[-.1,.064]],.032,K,0,.002); for(const s of[1,-1]) cut([[-.085,.06],[-.072,.06],[-.074,.105],[-.083,.105]],.0045,K2,s*.0125,.001); b.box(.03,.0035,.007,K2,0,.083,-.078,{m:3}); b.cyl(.0045,.0045,.008,K2,.021,.092,-.078,{rz:1.5708,m:2,raw:14});
  // linked belt coming up over the lip from a cloth bag
  b.bagAt=b.a.length/3; const lip=[[.03,.03],[.044,.031],[.057,.027],[.067,.018],[.073,.007],[.076,-.006],[.078,-.02]]; lip.forEach(([x,y])=>{ b.cyl(.0057,.006,.05,BRONZE,x,y,.085,{...M,raw:14}); b.cyl(.0036,.0055,.012,BRONZE,x,y,.116,{...M,raw:14}); b.cyl(.001,.0036,.017,0x8f5a35,x,y,.1305,{...M,raw:12}); for(const z of[.07,.096]) b.cyl(.0068,.0068,.008,K,x,y,z,{...M,raw:14}); });
  cut([[.025,-.03],[.145,-.03],[.15,-.045],[.15,-.13],[.135,-.155],[.04,-.155],[.022,-.13],[.02,-.045]],.085,0x4b4a36,.082,.016,0); cut([[.03,-.024],[.14,-.024],[.145,-.05],[.025,-.05]],.092,0x424230,.082,.01,0); cut([[.075,-.05],[.095,-.05],[.095,-.085],[.075,-.085]],.01,0x2c2c22,.127,.002,0); cut([[.03,-.02],[.14,-.02],[.14,-.034],[.03,-.034]],.02,K,.036,.003); }
// First person: the same arms and hands the soldier model uses, cut out and moved to the gun.
function viewArms(mg){ const b=new Build(2); b.ox=.085; b.oy=-1.165; b.oz=-.3; body(b,{camo:1,legs:CAMO,body:CAMO,sleeve:CAMO,gloves:0x24221d},false,true,SKIN,0x222222,false,v=>v[16]>=3&&v[16]<=5);
  // swing the forearms down out of the eye line, pivoting at each wrist
  const W=[[-.06,-.055,-.17],[.035,-.06,.1]]; for(let i=0;i<b.p.length;i+=3){ const w=W[b.side[i/3]],z=b.p[i+2]-w[2],y=b.p[i+1]-w[1]; if(z>0) continue; const a=-.85*Math.min(1,-z/.1),c=Math.cos(a),q=Math.sin(a); b.p[i+1]=w[1]+y*c-z*q; b.p[i+2]=w[2]+y*q+z*c; const ny=b.n[i+1],nz=b.n[i+2]; b.n[i+1]=ny*c-nz*q; b.n[i+2]=ny*q+nz*c; }
  for(let i=0;i<b.a.length;i+=3) b.a[i]=0; b.ox=b.oy=b.oz=0; const side=[...b.side]; if(mg){ viewMG(b); for(let i=b.bagAt;i<b.a.length/3;i++) side[i]=2; }
  else { const K=0x17191b,ring=z=>b.add(new THREE.TorusGeometry(.019,.0028,8,40),K,0,.098,z,{m:3}); b.box(.024,.022,.07,K,0,.07,-.0,{m:3}); ring(-.03); ring(.03); for(let i=0;i<32;i++){ const a=i/32*6.283; b.box(.0045,.0025,.06,K,Math.sin(a)*.0205,.098+Math.cos(a)*.0205,0,{rz:-a,m:3}); } b.cyl(.007,.007,.016,0x26292b,-.027,.098,0,{rz:1.5708,m:3}); }
  const g=b.done(); g.userData.side=side; return g; }
