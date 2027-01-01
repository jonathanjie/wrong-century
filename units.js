// Procedural people, animals and machines. Each unit type becomes one geometry (near and far versions) so it can be instanced.
// aP per vertex: part (which joint moves it), base height of the body it belongs to, surface type.
// Parts: 0 upper body, 1/2 thighs, 4/5 shins, 3 right arm, 6 left arm, 9 rigid, 11/12 animal legs.
// Surfaces: 0 cloth, 1 skin, 2 metal, 3 leather and wood, 4 mail.
THREE.ColorManagement.legacyMode = false;
const SKIN=0xb98060, STEEL=0x9aa3a8, BRONZE=0xa9752f, WOOD=0x5b3b22;
const SURF=new Map([[SKIN,1],[0x8d5c3e,1],[STEEL,2],[BRONZE,2],[0xe0b63c,2],[0x8b959b,2],[0xc4ccd0,2],[WOOD,3],[0x3a2a1c,3],[0x7a4d2c,3],[0x7f8990,4],[0x848d92,4],[0x9aa3a9,2],[0x7d868b,4]]);
class Build {
  constructor(q=1){ this.q=q; this.p=[]; this.n=[]; this.c=[]; this.a=[]; this.ox=this.oy=this.oz=0; this.part=0; this.M=null; }
  add(g,col,x,y,z,o={}){
    g=g.index?g.toNonIndexed():g;
    if(o.s) g.scale(...o.s);
    if(o.rx) g.rotateX(o.rx); if(o.rz) g.rotateZ(o.rz); if(o.ry) g.rotateY(o.ry); if(o.quat) g.applyQuaternion(o.quat);
    g.translate(x,y,z); if(this.M) g.applyMatrix4(this.M); g.translate(this.ox,this.oy,this.oz);
    const P=g.attributes.position.array,N=g.attributes.normal.array,C=new THREE.Color(col),part=o.part??this.part,m=o.m??SURF.get(col)??0;
    const base=part>10?o.hip:this.oy;
    for(let i=0;i<P.length;i+=3){ this.p.push(P[i],P[i+1],P[i+2]); this.n.push(N[i],N[i+1],N[i+2]); this.c.push(C.r,C.g,C.b); this.a.push(part,base,m); }
    return this;
  }
  seg(o,d){ return Math.max(o.min||4,this.q?(o.seg?Math.max(o.seg,d):d):Math.min(o.seg||5,5)); }
  box(w,h,d,col,x,y,z,o){ return this.add(new THREE.BoxGeometry(w,h,d),col,x,y,z,o); }
  cyl(a,b,h,col,x,y,z,o={}){ return this.add(new THREE.CylinderGeometry(a,b,h,o.raw||this.seg(o,10),1,!!o.open),col,x,y,z,o); }
  sph(r,col,x,y,z,o={}){ return this.add(new THREE.SphereGeometry(r,this.seg(o,12),this.q?9:4),col,x,y,z,o); }
  bone(a,c,r0,r1,col,o={}){ const A=new THREE.Vector3(...a),B=new THREE.Vector3(...c),d=B.clone().sub(A),L=d.length(),m=A.clone().add(B).multiplyScalar(.5);
    return this.cyl(r1,r0,L,col,m.x,m.y,m.z,{...o,quat:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())}); }
  lathe(pts,col,o={}){ return this.add(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),this.q?16:6),col,0,0,0,o); }
  done(){
    const g=new THREE.BufferGeometry(),f=(a,k)=>new THREE.Float32BufferAttribute(a,k);
    g.setAttribute('position',f(this.p,3)); g.setAttribute('normal',f(this.n,3)); g.setAttribute('color',f(this.c,3)); g.setAttribute('aP',f(this.a,3));
    g.computeBoundingSphere(); return g;
  }
}
// Men face +z. Their right hand is at -x.
function man(b,s,ride){
  const sk=s.skin||SKIN,q=b.q,dark=new THREE.Color(s.body).multiplyScalar(.55),boot=s.boots||0x3a2a1c,bare=s.legs===sk||s.legs===SKIN,leg=bare?sk:s.legs;
  for(const d of[1,-1]){
    if(ride){ b.bone([d*.13,.86,0],[d*.34,.62,.3],.1,.08,leg,{part:9}); b.bone([d*.34,.62,.3],[d*.36,.2,.12],.075,.05,leg,{part:9}); b.box(.09,.08,.25,boot,d*.36,.16,.18,{part:9,m:3}); continue; }
    const T=d>0?1:2,S=d>0?4:5,x=d*.105;
    b.bone([x,.88,0],[x*1.1,.46,.015],.1,.07,leg,{part:T}); b.sph(.068,leg,x*1.1,.46,.015,{part:S});
    b.bone([x*1.1,.46,.01],[x*1.15,.09,-.02],.068,.043,leg,{part:S});
    if(q&&bare){ b.bone([x*1.1,.47,.03],[x*1.15,.14,.01],.068,.05,s.crest?BRONZE:boot,{part:S,m:s.crest?2:3}); }
    else if(q) b.bone([x*1.1,.34,.01],[x*1.15,.08,-.02],.07,.058,boot,{part:S,m:3});
    b.sph(.065,boot,x*1.15,.055,.045,{part:S,m:3,s:[.8,.75,1.85]});
  }
  const bm=s.body===sk?1:undefined;
  b.lathe([[0,.8],[.15,.82],[.165,.92],[.15,1.03],[.185,1.2],[.2,1.32],[.165,1.43],[.07,1.49],[.055,1.56]],s.body,{s:[1.12,1,.76],m:bm});
  if(q&&s.body===BRONZE||q&&s.hp){ b.sph(.085,s.body,.085,1.28,.1,{s:[1,.75,.5]}); b.sph(.085,s.body,-.085,1.28,.1,{s:[1,.75,.5]}); }
  if(s.skirt){ b.cyl(.165,.25,.38,s.skirt,0,.77,0,{open:true,s:[1.1,1,.9],seg:12}); if(q&&bare) for(let i=0;i<14;i++){ const a=i/14*6.283; b.box(.065,.26,.018,0x6e4a2c,Math.sin(a)*.225,.84,Math.cos(a)*.185,{ry:a,rx:0,m:3}); } }
  b.cyl(.178,.178,.055,s.belt||0x4a3020,0,.95,0,{s:[1.06,1,.8],m:3}); if(q) b.box(.05,.05,.02,BRONZE,0,.95,.145);
  if(s.cross){ b.box(.045,.56,.012,s.cross,0,1.2,.152,{rz:.62}); b.box(.045,.56,.012,s.cross,0,1.2,.155,{rz:-.62}); if(q) for(let i=0;i<5;i++) b.sph(.012,BRONZE,0,1.05+i*.075,.16); }
  if(s.cape) b.add(new THREE.CylinderGeometry(.2,.4,1.05,q?12:5,q?4:1,true,1.9,2.5),s.cape,0,.95,.02,{}).add(new THREE.CylinderGeometry(.19,.39,1.05,q?12:5,1,true,1.9,2.5).scale(-1,1,1),s.cape,0,.95,.02,{});
  if(s.pack){ b.box(.3,.34,.15,s.pack,0,1.23,-.22,{m:3}); b.cyl(.06,.06,.36,0x8b8474,0,1.45,-.22,{rz:1.5708}); }
  if(s.vest){ b.lathe([[.17,.98],[.2,1.02],[.222,1.2],[.215,1.34],[.15,1.44]],s.vest,{s:[1.12,1,.86]}); if(q) for(const x of[-.11,0,.11]) b.box(.085,.15,.06,0x4f5539,x,1.08,.195); }
  const sl=s.sleeve||sk,two=/musket|rifle|mg|bow|pike/.test(s.weapon||''),hand=(p,part)=>b.sph(.045,sk,...p,{part});
  for(const d of[1,-1]) b.sph(.078,s.sleeve||(s.body===sk?sk:s.body),d*.215,1.4,0,{part:d>0?6:3});
  const RE=[-.32,1.13,.02],RH=[-.3,1.1,.3]; b.bone([-.225,1.4,0],RE,.06,.048,sl,{part:3}); b.bone(RE,RH,.047,.034,sl,{part:3}); hand(RH,3);
  const LE=two?[.27,1.16,.14]:[.32,1.13,.04],LH=two?[-.08,1.2,.5]:[.2,1.1,.27],Lp=two?3:6; b.bone([.225,1.4,0],LE,.06,.048,sl,{part:Lp}); b.bone(LE,LH,.047,.034,sl,{part:Lp}); hand(LH,Lp);
  b.sph(.1,sk,0,1.645,.005,{s:[.86,1.18,1]});
  if(q){ b.sph(.022,sk,0,1.63,.108,{s:[.8,1.4,1]}); for(const d of[1,-1]){ b.sph(.013,0x17120f,d*.034,1.662,.092,{m:1}); b.box(.035,.008,.012,0x2a1a10,d*.034,1.685,.094); }
    if(s.helm!=='mich'&&s.helm!=='shako') b.sph(.072,s.skin?0x14100e:0x3a2616,0,1.575,.04,{s:[.95,.9,.9]}); else b.box(.045,.009,.01,0x8a4b3c,0,1.588,.095,{m:1}); }
  b.M=new THREE.Matrix4().makeTranslation(0,1.645,0).multiply(new THREE.Matrix4().makeScale(.64,.72,.68)).multiply(new THREE.Matrix4().makeTranslation(0,-1.67,0));
  const h=s.hc||STEEL,hm={m:2},hs=s.helm;
  if(hs==='corinth'){ b.sph(.205,h,0,1.74,-.02,{...hm,s:[1,1.05,1.08]}); for(const d of[1,-1]) b.box(.1,.26,.14,h,d*.115,1.56,.13,{...hm,ry:d*.5}); b.box(.035,.17,.03,h,0,1.68,.21,hm); b.cyl(.2,.23,.14,h,0,1.55,-.06,{...hm,open:true}); }
  if(hs==='dome'){ b.sph(.2,h,0,1.74,-.01,{...hm,s:[1,.95,1.05]}); b.cyl(.215,.25,.03,h,0,1.68,-.01,hm); for(const d of[1,-1]) b.box(.03,.2,.13,h,d*.185,1.58,.05,hm); b.box(.3,.02,.14,h,0,1.55,-.2,{...hm,rx:-.4}); }
  if(hs==='cone'){ b.cyl(.015,.205,.34,h,0,1.86,0,hm); b.cyl(.21,.21,.05,h,0,1.69,0,hm); b.box(.045,.2,.03,h,0,1.61,.2,hm); b.cyl(.19,.25,.3,0x7d868b,0,1.52,-.05,{m:4,open:true}); }
  if(hs==='great'){ b.sph(.205,h,0,1.76,-.01,{...hm,s:[1,1.1,1.08]}); b.cyl(.2,.18,.25,h,0,1.6,.02,{...hm,s:[1,1,1.12]}); b.box(.27,.022,.02,0x08090a,0,1.7,.215,{m:3}); b.cyl(.17,.24,.16,0x7d868b,0,1.44,0,{m:4}); }
  if(hs==='cap'){ b.cyl(.09,.2,.3,h,0,1.83,-.03,{rx:-.25,m:0}); b.cyl(.2,.24,.36,h,0,1.56,-.07,{open:true,m:0}); }
  if(hs==='hood'){ b.sph(.215,h,0,1.7,-.05,{m:0,s:[1,1.08,1]}); b.cyl(.17,.33,.22,h,0,1.45,-.02,{m:0}); }
  if(hs==='shako'){ b.cyl(.225,.185,.34,h,0,1.88,0,{m:3}); b.cyl(.23,.23,.03,0x0d0e10,0,2.05,0,{m:3}); b.box(.28,.02,.15,0x0b0b0b,0,1.72,.19,{rx:.25,m:3}); b.cyl(.045,.025,.24,s.plume||0xb02424,0,2.16,.18,{m:0}); b.cyl(.07,.07,.02,BRONZE,0,1.87,.205,{rx:1.5708}); }
  if(hs==='bear'){ b.sph(.25,0x120e0b,0,1.94,0,{m:0,s:[.95,1.25,.95]}); b.cyl(.04,.02,.34,0xb02424,.22,2.05,0,{m:0}); b.cyl(.07,.07,.02,BRONZE,0,1.88,.24,{rx:1.5708}); }
  if(hs==='bicorne'){ b.sph(.3,0x0f1114,0,1.84,0,{m:0,s:[1.25,.75,.45]}); b.sph(.03,0xc9c9c9,.16,1.86,.13,{m:0}); }
  if(hs==='mich'){ b.sph(.215,h,0,1.75,-.02,{m:0,s:[1,.98,1.08]}); for(const d of[1,-1]) b.box(.05,.15,.16,h,d*.2,1.62,-.02,{m:0}); b.box(.07,.07,.05,0x101214,0,1.83,.2,{m:3}); b.box(.3,.1,.05,0x0b1214,0,1.69,.17,{m:2}); }
  if(s.crest){ const g=new THREE.TorusGeometry(.235,.055,q?6:3,q?14:6,2.9); g.rotateY(1.5708); g.rotateX(.05); g.scale(.55,1.15,1.1); b.add(g,s.crest,0,1.76,-.03,{m:0,rx:-1.5}); }
  b.M=null;
  const SH=s.shield,sc=s.sc,bo=s.boss||BRONZE,L={part:6};
  if(SH==='round'){ b.sph(.46,sc,.2,1.08,.3,{...L,s:[1,1,.2],seg:20,m:3}); b.add(new THREE.TorusGeometry(.445,.022,4,q?24:8),bo,.2,1.08,.31,L); b.sph(.085,bo,.2,1.08,.385,{...L,s:[1,1,.6]}); if(q) for(let i=0;i<8;i++) b.box(.035,.3,.008,bo,.2+Math.sin(i*.785)*.22,1.08+Math.cos(i*.785)*.22,.375,{...L,rz:-i*.785}); }
  if(SH==='scutum'||SH==='wicker'){ const H=SH==='scutum'?1.02:.95,mk=(r,f)=>{ const g=new THREE.CylinderGeometry(r,r,H,q?10:4,1,true,-.62,1.24); if(f) g.scale(1,1,1); return g; };
    b.add(mk(.5),sc,.2,1,-.12,{...L,m:3}); b.add(mk(.485).scale(-1,1,1),0x6b4a2c,.2,1,-.12,{...L,m:3});
    if(SH==='scutum'){ b.box(.035,.86,.02,bo,.2,1,.385,L); b.sph(.1,bo,.2,1,.385,{...L,s:[1,1,.6]}); b.box(.44,.025,.02,bo,.2,1.5,.33,L); b.box(.44,.025,.02,bo,.2,.5,.33,L); if(q) for(const[a,c]of[[1,1],[1,-1],[-1,1],[-1,-1]]) b.box(.02,.34,.01,0xd9b04a,.2+a*.12,1+c*.25,.375,{...L,rz:-a*c*.5,m:2}); }
    else for(let i=0;i<5;i++) b.box(.5,.03,.03,bo,.2,.62+i*.19,.365,L); }
  if(SH==='oval'){ b.sph(.33,sc,.2,1.02,.3,{...L,s:[1,1.7,.16],seg:16,m:3}); b.box(.045,.8,.03,bo,.2,1.02,.35,L); b.sph(.07,bo,.2,1.02,.365,L); }
  if(SH==='kite'){ const sh=new THREE.Shape(); sh.moveTo(0,-.68); sh.quadraticCurveTo(.3,-.1,.27,.2); sh.absarc(0,.2,.27,0,Math.PI); sh.quadraticCurveTo(-.3,-.1,0,-.68); const g=new THREE.ExtrudeGeometry(sh,{depth:.025,bevelEnabled:false,curveSegments:q?10:3}); b.add(g,sc,.2,1.14,.3,{...L,m:3}); b.box(.05,.85,.012,bo,.2,1.08,.335,{...L,m:0}); b.box(.48,.05,.012,bo,.2,1.28,.335,{...L,m:0}); }
  const W=s.weapon,P={part:3},x=-.3;
  const pole=(len,y,t)=>{ b.cyl(.016,.016,len,WOOD,x,y,.3,{rx:t,seg:5,...P}); const k=len/2; b.cyl(0,.032,.24,STEEL,x,y+Math.cos(t)*(k+.1),.3+Math.sin(t)*(k+.1),{rx:t,raw:4,s:[1,1,.5],...P}); };
  if(W==='spear') pole(2.4,1.25,.62); if(W==='pike') pole(4.8,1.5,1.12); if(W==='lance') pole(2.9,1.15,1.38);
  if(W==='sword'){ b.box(.045,.66,.012,STEEL,x,1.48,.42,{rx:.3,...P}); b.box(.15,.03,.04,BRONZE,x,1.16,.32,P); b.cyl(.016,.016,.13,WOOD,x,1.09,.3,{rx:.3,...P}); b.sph(.027,BRONZE,x,1.02,.28,P); }
  if(W==='axe'){ b.cyl(.018,.018,1.25,WOOD,x,1.4,.42,{rx:.35,seg:5,...P}); const g=new THREE.CylinderGeometry(.19,.19,.016,q?10:5,1,false,-.75,1.5); g.rotateZ(1.5708); g.rotateX(-1.5708); b.add(g,STEEL,x,1.92,.58,P); }
  if(W==='bow'){ b.add(new THREE.TorusGeometry(.95,.016,4,q?16:6,1.9),WOOD,-.08,1.2,-.25,{rz:-.95,ry:-1.5708,part:3}); b.box(.006,1.52,.006,0xd8cfb8,-.08,1.2,.3,P); b.cyl(.06,.05,.5,0x5a3a20,-.1,1.25,-.2,{rz:.45,m:3}); if(q) for(let i=0;i<5;i++) b.box(.03,.12,.005,0xe6e0d2,-.24+i*.022,1.53,-.2+i*.008,{rz:.45}); }
  if(W==='musket'){ b.box(.04,.055,1.05,WOOD,-.2,1.2,.55,P); b.box(.045,.12,.3,WOOD,-.2,1.15,-.02,{rx:-.25,...P}); b.cyl(.011,.011,1.1,STEEL,-.2,1.235,.75,{rx:1.5708,seg:6,...P}); b.cyl(.001,.012,.42,STEEL,-.2,1.225,1.5,{rx:1.5708,raw:4,...P}); }
  if(W==='rifle'||W==='mg'){ const k=W==='mg'?1.25:1; b.box(.05*k,.09*k,.4*k,0x16191b,-.2,1.24,.3,{...P,m:3}); b.box(.045,.1,.2,0x6f6246,-.2,1.23,.02,P); b.box(.045*k,.06*k,.32*k,0x6f6246,-.2,1.245,.62,P); b.cyl(.011*k,.011*k,.34*k,0x16191b,-.2,1.25,.92*k,{rx:1.5708,...P,m:2}); b.box(.03,.18,.06,0x16191b,-.2,1.12,.38,{rx:-.2,...P}); b.cyl(.024,.024,.16,0x16191b,-.2,1.32,.34,{rx:1.5708,...P}); if(k>1) b.box(.14,.14,.15,0x59603f,-.1,1.16,.35,P); }
  if(s.flag){ b.cyl(.02,.02,3.2,WOOD,.3,2.1,-.15,{part:9}); b.add(new THREE.PlaneGeometry(1.25,.85,q?10:2,1).rotateY(1.5708),s.flag,.3,3.25,-.79,{part:9}); b.add(new THREE.PlaneGeometry(1.25,.85).rotateY(-1.5708),s.flag,.3,3.25,-.79,{part:9}); b.sph(.05,BRONZE,.3,3.74,-.15,{part:9}); }
}
function horse(b,c,cloth){
  const R={part:9,m:3},mane=0x17110d;
  b.sph(.34,c,0,1.2,0,{...R,s:[.86,1,2.3]}); b.sph(.35,c,0,1.25,-.58,{...R,s:[.85,1,1]}); b.sph(.32,c,0,1.22,.6,{...R,s:[.85,1.1,1]});
  b.bone([0,1.35,.68],[0,1.98,1.1],.22,.12,c,R); b.sph(.13,c,0,2.02,1.14,{...R,s:[.8,1,1.1]}); b.bone([0,2.03,1.16],[0,1.76,1.56],.115,.065,c,R); b.sph(.068,mane,0,1.75,1.57,R);
  for(const d of[1,-1]){ b.cyl(.005,.035,.15,c,d*.06,2.2,1.08,{...R,rz:-d*.2}); if(b.q) b.sph(.018,0x050505,d*.09,2.02,1.26,{part:9,m:1}); }
  b.box(.05,.72,.13,mane,0,1.78,.8,{part:9,rx:.58}); b.bone([0,1.42,-.88],[0,.72,-1.12],.06,.09,mane,{part:9});
  for(const[x,z,p]of[[.17,.6,11],[-.17,.6,12],[.17,-.62,12],[-.17,-.62,11]]){ b.bone([x,1.12,z],[x,.58,z+.02],.13,.06,c,{part:p,hip:1.12,m:3}); b.bone([x,.58,z+.02],[x,.1,z],.055,.036,c,{part:p,hip:1.12,m:3}); b.cyl(.045,.065,.1,0x120e0b,x,.05,z+.02,{part:p,hip:1.12,m:3}); }
  b.sph(.36,cloth||0x4a2f1d,0,1.27,-.12,{part:9,m:cloth?0:3,s:[.9,.98,1.25]});
}
function elephant(b){
  const c=0x5f5b57,d=0x4b4845; b.part=9;
  b.sph(1.15,c,0,2.2,-.2,{s:[1,1.02,1.45],seg:10,seg2:7}); b.sph(.72,c,0,2.75,1.75,{seg:8,seg2:6});
  for(const s of[1,-1]){ b.sph(.72,d,s*.8,2.75,1.45,{s:[.16,1,.85],ry:s*.5,seg:8}); b.cyl(.02,.09,1.15,0xf1ead8,s*.36,1.95,2.65,{rx:1.15}); }
  b.cyl(.27,.2,.9,c,0,2.15,2.35,{rx:-.2}); b.cyl(.2,.11,1.2,c,0,1.2,2.5,{rx:.1});
  for(const[x,z,p]of[[.58,.8,1],[-.58,.8,2],[.58,-1.1,2],[-.58,-1.1,1]]) b.cyl(.34,.3,1.7,d,x,.85,z,{part:p+10,hip:1.7,m:3});
  b.box(1.9,.1,1.7,0xa1262b,0,3.3,-.3); b.box(1.5,.8,1.4,0x7a5230,0,3.75,-.3); b.box(1.6,.12,1.5,BRONZE,0,4.15,-.3);
  b.part=0; b.part=0; b.part=0; const o=b.oy; b.oy=3.1; man(b,{legs:0xe7dcc2,body:0xe7dcc2,helm:'dome',hc:BRONZE,weapon:'spear'}); b.oz=-.6; b.ox=.35; man(b,{legs:0xa1262b,body:0xa1262b,helm:'dome',hc:BRONZE,weapon:'bow'}); b.oy=o; b.oz=b.ox=0;
}
function cannon(b,s){
  b.part=9; b.cyl(.13,.2,1.9,BRONZE,0,1.02,.35,{rx:1.5,seg:10}); b.box(.3,.22,1.9,0x4d6b4b,0,.68,-.5,{rx:.25});
  for(const x of[.55,-.55]){ b.add(new THREE.TorusGeometry(.55,.07,5,12),0x4d6b4b,x,.6,.1,{ry:1.5708}); b.box(.05,1.05,.07,0x4d6b4b,x,.6,.1); b.box(.05,.07,1.05,0x4d6b4b,x,.6,.1); }
  b.part=0; b.part=0; b.part=0; for(const[x,z]of[[1.25,-.3],[-1.25,-.5],[.9,-1.6]]){ b.ox=x; b.oz=z; man(b,{...s,weapon:null}); } b.ox=b.oz=0;
}
const FR={legs:0xeee9dc,body:0x24407f,sleeve:0x24407f,cross:0xf2eee2,helm:'shako',hc:0x1b1d22,pack:0x7a4d2c,weapon:'musket'};
// hp, spd, atk (chance to fell per strike), cd, r = body radius, h = height
const UNITS = {
  hoplite:{n:'Spartan hoplites',atk:.5,def:.68,s:{legs:SKIN,body:BRONZE,skirt:0xa3201f,cape:0xa3201f,helm:'corinth',hc:BRONZE,crest:0xb8221f,shield:'round',sc:0xb8221f,weapon:'spear'}},
  persian:{n:'Persian infantry',atk:.3,def:.05,s:{legs:0xd9a441,body:0x6a3d8f,sleeve:0x6a3d8f,skirt:0x6a3d8f,belt:0xd9a441,helm:'cap',hc:0xe7d9b8,shield:'wicker',sc:0xb08a4e,boss:0x7b5a2b,weapon:'spear'}},
  immortal:{n:'Persian Immortals',atk:.42,def:.2,s:{legs:0x1f7a78,body:0xd7a82f,sleeve:0x1f7a78,skirt:0x1f7a78,belt:0x8d1f4a,helm:'cap',hc:0xf3e9d2,shield:'wicker',sc:0x8d1f4a,boss:0xd7a82f,weapon:'spear'}},
  parcher:{n:'Persian archers',atk:.2,def:0,rng:{k:'arrow',d:62,cd:4.5},s:{legs:0xc9702c,body:0x2d7f86,sleeve:0x2d7f86,skirt:0x2d7f86,helm:'cap',hc:0xe7d9b8,weapon:'bow'}},
  legionary:{n:'Roman legionaries',atk:.42,def:.5,s:{legs:SKIN,body:0x9aa3a9,skirt:0xa52a22,helm:'dome',hc:BRONZE,crest:0x2a2320,shield:'scutum',sc:0xa52a22,weapon:'sword'}},
  phalangite:{n:'Pike phalanx',atk:.42,def:.3,reach:3,s:{legs:SKIN,body:0xe4dcc6,skirt:0x2c5a9c,helm:'dome',hc:BRONZE,crest:0xe4dcc6,shield:'round',sc:0x2c5a9c,weapon:'pike'}},
  celt:{n:'Gauls and Iberians',atk:.36,def:.12,s:{legs:0x58734c,body:SKIN,skirt:0x8b5a2b,belt:BRONZE,helm:'dome',hc:BRONZE,shield:'oval',sc:0x3e7a5e,weapon:'sword'}},
  african:{n:'Carthaginian infantry',atk:.42,def:.28,s:{skin:0x8d5c3e,legs:0x8d5c3e,body:0xf0e8d6,skirt:0xf0e8d6,helm:'dome',hc:BRONZE,crest:0x5d2c83,shield:'round',sc:0x5d2c83,weapon:'spear'}},
  cavalry:{n:'Ancient cavalry',hp:2.5,spd:8,atk:.5,def:.3,r:.8,h:2.5,horse:0x6a4327,s:{legs:SKIN,body:0xf0e8d6,skirt:0x5d2c83,helm:'dome',hc:BRONZE,weapon:'lance'}},
  elephant:{n:'War elephants',hp:42,spd:3.8,atk:.95,def:.9,r:1.7,h:4.2,cd:.7,sweep:3.2,fear:0},
  huscarl:{n:'English huscarls',atk:.5,def:.55,s:{legs:0x6b5a3d,body:0x848d92,sleeve:0x848d92,skirt:0x848d92,helm:'cone',hc:STEEL,shield:'round',sc:0xd6a63a,boss:0x8f2d22,weapon:'axe'}},
  norman:{n:'Norman infantry',atk:.38,def:.28,s:{legs:0x6d3f2b,body:0x7f8990,sleeve:0x7f8990,skirt:0x7f8990,helm:'cone',hc:STEEL,shield:'kite',sc:0x2f5f9a,boss:0xf0e8d6,weapon:'spear'}},
  narcher:{n:'Norman archers',atk:.2,def:0,rng:{k:'arrow',d:55,cd:4.5},s:{legs:0x6d3f2b,body:0x4f7488,sleeve:0x4f7488,skirt:0x4f7488,helm:'hood',hc:0x8c6a3f,weapon:'bow'}},
  knight:{n:'Mounted knights',hp:3,spd:8,atk:.55,def:.4,r:.8,h:2.5,horse:0x3a2a20,s:{legs:0x7f8990,body:0x7f8990,sleeve:0x7f8990,helm:'cone',hc:STEEL,shield:'kite',sc:0xb33a2c,boss:0xf0e8d6,weapon:'lance'}},
  manatarms:{n:'French men-at-arms',atk:.45,def:.55,spd:2.6,s:{legs:STEEL,body:0x2746a0,sleeve:STEEL,skirt:0x2746a0,belt:0xe0b63c,helm:'great',hc:STEEL,plume:0,weapon:'axe'}},
  english:{n:'English men-at-arms',atk:.45,def:.4,s:{legs:STEEL,body:0xf0ece2,sleeve:STEEL,skirt:0xc22f2b,belt:0xc22f2b,helm:'great',hc:0x8b959b,weapon:'axe'}},
  longbow:{n:'English longbowmen',atk:.25,def:.05,rng:{k:'arrow',d:78,cd:3.8},s:{legs:0x8a3a2b,body:0xf0ece2,sleeve:0x55693d,skirt:0x55693d,belt:0xc22f2b,helm:'hood',hc:0x55693d,weapon:'bow'}},
  russian:{n:'Russian infantry',atk:.42,def:.35,rng:{k:'ball',d:48,cd:6.5},s:{legs:0xeee9dc,body:0x2f6a45,sleeve:0x2f6a45,cross:0xf2eee2,helm:'shako',hc:0x1b1d22,plume:0xf2eee2,pack:0x3a2a20,weapon:'musket'}},
  french:{n:'French line infantry',atk:.38,def:.25,rng:{k:'ball',d:38,cd:7.5},s:FR},
  guard:{n:'Imperial Guard',hp:1.5,atk:.5,def:.45,rng:{k:'ball',d:38,cd:6.5},s:{...FR,helm:'bear'}},
  cuirassier:{n:'Cuirassiers',hp:3,spd:8.5,atk:.55,def:.4,r:.8,h:2.5,horse:0x241a15,cloth:0x24407f,s:{legs:0xeee9dc,body:0xc4ccd0,sleeve:0x24407f,helm:'dome',hc:STEEL,crest:0xb8221f,weapon:'sword'}},
  cannon:{n:'Field guns',hp:5,spd:0,atk:0,def:.8,r:1.3,h:1.9,rng:{k:'shell',d:190,cd:9},s:FR},
  pcommander:{n:'Ancient commander',boss:1,hp:16,spd:6,atk:.85,def:.9,r:.85,h:2.7,horse:0xefe9dd,cloth:0x6b1d5e,s:{legs:SKIN,body:BRONZE,skirt:0x6b1d5e,cape:0x6b1d5e,helm:'corinth',hc:0xe0b63c,crest:0xf2eee2,weapon:'sword',flag:0x6b1d5e}},
  ncommander:{n:'Medieval commander',boss:1,hp:16,spd:6,atk:.85,def:.9,r:.85,h:2.7,horse:0x1d1714,cloth:0xc22f2b,s:{legs:STEEL,body:0xc22f2b,sleeve:STEEL,cape:0xe0b63c,helm:'great',hc:0xe0b63c,shield:'kite',sc:0xc22f2b,boss:0xe0b63c,weapon:'sword',flag:0xc22f2b}},
  fcommander:{n:'Emperor on horseback',boss:1,hp:16,spd:5,atk:.7,def:.9,r:.85,h:2.7,horse:0xefe9dd,cloth:0xa1262b,s:{legs:0xeee9dc,body:0x6f7275,sleeve:0x6f7275,cape:0x6f7275,helm:'bicorne',weapon:'sword',flag:0x24407f}}
};
// Discipline: how well each kind of soldier copes with seeing the impossible.
const DISC={hoplite:.85,immortal:.7,legionary:.62,phalangite:.58,huscarl:.68,guard:.82,knight:.6,cuirassier:.66,manatarms:.6,english:.62,russian:.72,french:.58,norman:.5,african:.58,celt:.45,cannon:.75,cavalry:.45,elephant:.3,pcommander:.95,ncommander:.95,fcommander:.95};
for(const k in UNITS){ const u=UNITS[k]; u.disc=DISC[k]??.36; u.hp??=1; u.spd??=3.3; u.cd??=1.2; u.r??=.42; u.h??=1.9; u.reach??=u.r+1.3; }
const geoCache={};
function unitGeo(k,q){
  const id=k+q; if(geoCache[id]) return geoCache[id];
  const u=UNITS[k],b=new Build(q);
  if(k==='elephant') elephant(b); else if(k==='cannon') cannon(b,u.s);
  else if(u.horse){ horse(b,u.horse,u.cloth); b.oy=.72; man(b,u.s,true); }
  else man(b,u.s);
  return geoCache[id]=b.done();
}
const CAMO=0x6e7350;
function marineGeo(mg){ const b=new Build(); man(b,{legs:CAMO,body:CAMO,vest:0x59603f,sleeve:CAMO,boots:0x7a6547,helm:'mich',hc:0x646a48,pack:0x4c5238,belt:0x3c412c,weapon:mg?'mg':'rifle'}); return b.done(); }
function tankModel(){
  const g=new THREE.Group(),m=machineMat(),T=0xb39a6b,D=0x8f7a52,K=0x2a2724;
  let b=new Build();
  b.box(2.5,.75,7.2,T,0,1.15,0); b.box(3.6,.28,6.9,D,0,1.5,-.1); b.box(2.5,.5,1.4,T,0,1.28,3.7,{rx:.5});
  for(const s of[1,-1]){ b.box(.62,.8,7.1,K,s*1.48,.55,0); b.box(.12,.62,6.3,T,s*1.84,1.15,-.1); for(let i=0;i<7;i++) b.cyl(.34,.34,.12,D,s*1.82,.42,-2.8+i*.93,{rz:1.5708,seg:10}); }
  b.box(2.3,.14,1.3,K,0,1.68,-2.9); const hull=new THREE.Mesh(b.done(),m);
  b=new Build(); b.box(2.9,.72,3.3,T,0,.4,-.35); b.box(2.3,.62,1.3,T,0,.38,1.6,{rx:.22}); b.box(2.7,.5,.8,D,0,.45,-2.35); b.cyl(.3,.3,.18,D,-.6,.85,-.2); b.cyl(.34,.34,.2,D,.6,.85,-.4);
  b.box(.12,.14,1,K,.6,1.12,.2); b.cyl(.02,.02,1.9,K,-1.2,1.6,-1.7); b.box(2.5,.07,.07,K,0,.75,-2.9); for(const x of[-1.2,-.4,.4,1.2]) b.box(.05,.5,.05,K,x,.5,-2.9); b.cyl(.2,.2,1.9,0x5a5b42,0,.85,-2.5,{rz:1.5708,m:0}); b.box(.6,.35,.4,0x59603f,.8,.9,-2.1); b.box(.5,.3,.45,0x6a5a3c,-.75,.9,-2.1); for(const s of[1,-1]) for(let i=0;i<6;i++) b.cyl(.05,.05,.2,K,s*1.5,.55,.5+i*.13,{rz:s*-.9});  const tur=new THREE.Mesh(b.done(),m); tur.position.y=1.65;
  b=new Build(); b.cyl(.1,.14,4.9,T,0,0,2.9,{rx:1.5708,seg:10}); b.cyl(.19,.19,.9,D,0,0,2.7,{rx:1.5708,seg:10}); b.cyl(.13,.13,.2,K,0,0,5.3,{rx:1.5708,seg:10});
  const gun=new THREE.Mesh(b.done(),m); gun.position.set(0,.42,1.6); tur.add(gun); g.add(hull,tur);
  g.traverse(o=>o.castShadow=true); return {g,hull,tur,gun};
}
function apacheModel(){
  const g=new THREE.Group(),m=machineMat(),T=0x59604a,D=0x434938,K=0x1f2322,C=0x6fa3b5;
  let b=new Build();
  b.box(1.1,1.35,4.6,T,0,0,.2); b.cyl(.42,.62,1.5,T,0,-.15,3.1,{rx:1.5708,seg:8}); b.box(.9,.75,1.3,C,0,.8,1.65,{rx:.12}); b.box(.9,.6,1.2,C,0,.45,2.65,{rx:.3}); b.box(.95,.06,2.5,D,0,1.13,1.6,{rx:.13});
  b.box(1,.7,2.3,D,0,1,-.6); for(const s of[1,-1]){ b.cyl(.36,.32,2.1,D,s*.78,.65,-.9,{rx:1.5708,seg:8}); b.cyl(.28,.28,.1,K,s*.78,.65,.2,{rx:1.5708}); }
  b.cyl(.5,.2,5.6,T,0,.12,-4.6,{rx:1.5708,seg:7}); b.box(.14,1.9,1,T,0,1,-7.5,{rx:-.3}); b.box(2.9,.08,.7,T,0,.1,-7.3);
  b.box(5,.14,.95,T,0,-.1,.1);
  for(const s of[1,-1]){ b.cyl(.27,.27,1.5,D,s*1.5,-.5,.2,{rx:1.5708,seg:9}); b.cyl(.22,.22,.04,K,s*1.5,-.5,.97,{rx:1.5708,seg:9}); for(const[x,y]of[[2.2,-.35],[2.5,-.35],[2.2,-.68],[2.5,-.68]]) b.cyl(.08,.08,1.5,K,s*x,y,.2,{rx:1.5708,seg:6}); b.cyl(.06,.06,.9,D,s*.75,-1,1.6,{rz:s*.4}); b.cyl(.28,.28,.2,K,s*.95,-1.4,1.6,{rz:1.5708,seg:10}); }
  b.cyl(.1,.14,.7,K,0,1.6,-.4); b.sph(.24,K,0,-.15,3.9); const body=new THREE.Mesh(b.done(),m);
  b=new Build(); for(let i=0;i<4;i++) b.box(.3,.04,6.6,K,Math.sin(i*1.5708)*3.4,0,Math.cos(i*1.5708)*3.4,{ry:i*1.5708}); b.cyl(.3,.3,.16,K,0,0,0); const rot=new THREE.Mesh(b.done(),m); rot.position.set(0,1.98,-.4);
  b=new Build(); for(let i=0;i<2;i++) b.box(.04,2.3,.2,K,0,0,0,{rx:i*1.5708}); const tail=new THREE.Mesh(b.done(),m); tail.position.set(.22,1.6,-7.7);
  b=new Build(); b.box(.3,.35,.5,K,0,0,0); b.cyl(.05,.05,1.5,K,0,-.05,.9,{rx:1.5708}); const gun=new THREE.Mesh(b.done(),m); gun.position.set(0,-.95,2.2);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(6.7,32),new THREE.MeshBasicMaterial({color:0x222222,transparent:true,opacity:.13,side:2,depthWrite:false})); disc.rotation.x=-1.5708; disc.position.copy(rot.position);
  body.add(rot,tail,gun,disc); g.add(body); body.traverse(o=>o.castShadow=o!==disc); return {g,body,rot,tail,gun};
}
function jetGeo(){ const b=new Build(),c=0x7d868a; b.cyl(.7,.5,11,c,0,0,0,{rx:1.5708,seg:8}); b.sph(.7,c,0,0,5.5,{s:[1,1,1.7]}); b.sph(.55,0x33505c,0,.6,3.6,{s:[1,.8,1.8]}); b.box(16,.25,2.4,c,0,-.2,.2); for(const s of[1,-1]){ b.cyl(.85,.75,3,0x6a7276,s*1.5,1.2,-2.6,{rx:1.5708,seg:10}); b.box(.2,2.3,1.7,c,s*2.5,.9,-5.5); } b.box(5.2,.2,1.6,c,0,0,-5.5); return b.done(); }
function viewGun(mg){
  const b=new Build(),K=0x1b1e20,K2=0x2a2d2f,T=0x5d5340,A=0x4f5339,G=0x2c2a24,Z={rx:1.5708,m:3},M={rx:1.5708,m:2};
  const ring=(z,R)=>b.add(new THREE.TorusGeometry(R,.004,6,28),K,0,.095,z,{m:3});
  if(mg){ b.box(.058,.09,.46,K,0,0,.02,{m:3}); b.box(.05,.02,.4,K2,0,.055,.04,{m:3}); b.bone([0,-.005,-.2],[0,-.035,-.5],.034,.048,K,{m:3}); b.cyl(.012,.014,.56,K2,0,.018,.55,{...M}); b.cyl(.02,.02,.09,K,0,.018,.85,M); b.cyl(.011,.011,.4,K2,0,-.022,.44,M); b.cyl(.03,.03,.2,K,0,-.01,.34,Z);
    b.bone([0,-.05,-.12],[0,-.15,-.16],.018,.02,K,{m:3}); b.box(.004,.045,.006,K,0,.06,.78,{m:3}); b.box(.03,.01,.01,K2,0,.1,-.08,{m:3}); b.box(.006,.05,.01,K2,.014,.085,-.08,{m:3}); b.box(.006,.05,.01,K2,-.014,.085,-.08,{m:3});
    b.box(.11,.11,.14,0x474c35,.09,-.085,.08,{m:3}); for(let i=0;i<8;i++){ b.cyl(.006,.006,.055,BRONZE,.036+i*.006,.035-i*.011,.08,M); } for(const s of[1,-1]) b.bone([s*.015,-.02,.66],[s*.03,-.03,.44],.007,.006,K2,{m:2}); b.bone([.02,.07,.16],[.05,.11,.24],.008,.008,K,{m:3}); }
  else { b.box(.036,.055,.24,K,0,.005,0,{m:3}); b.box(.032,.04,.17,K,0,-.035,.02,{m:3}); b.cyl(.016,.016,.2,K2,0,.005,-.2,Z); b.box(.03,.085,.13,T,0,-.015,-.3,{m:3}); b.box(.032,.02,.15,T,0,.02,-.27,{m:3}); b.box(.026,.1,.02,K,0,-.018,-.37,{m:3});
    b.cyl(.027,.027,.3,T,0,.008,.29,{raw:8,...Z}); b.box(.02,.012,.52,K2,0,.039,.17,{m:3}); for(let i=0;i<22;i++) b.box(.022,.005,.008,K,0,.046,-.07+i*.0235,{m:3}); b.cyl(.0085,.0085,.2,K2,0,.008,.52,M); b.cyl(.013,.013,.055,K,0,.008,.63,M); b.box(.006,.03,.012,K,0,.06,.4,{m:3});
    b.bone([0,-.05,.06],[0,-.13,.085],.019,.019,K2,{m:3,s:[.7,1,1.5]}); b.bone([0,-.13,.085],[0,-.19,.12],.019,.02,K2,{m:3,s:[.7,1,1.5]}); b.bone([0,-.05,-.08],[0,-.125,-.115],.016,.018,K,{m:3});
    b.cyl(.021,.021,.17,K,0,-.04,.35,Z); b.cyl(.023,.023,.03,K2,0,-.04,.45,Z);
    // open red-dot sight you can look through
    b.box(.026,.03,.06,K,0,.062,.03,{m:3}); ring(.01,.026); ring(.055,.026); for(let i=0;i<20;i++){ const a=i/20*6.283; b.box(.009,.004,.046,K,Math.sin(a)*.0275,.095+Math.cos(a)*.0275,.033,{rz:-a,m:3}); } b.cyl(.008,.008,.02,K2,-.034,.095,.033,{rz:1.5708,m:3}); }
  // gloves and sleeves. In the gun's own space the right hand side is -x.
  const R=mg?-.15:-.115; b.sph(.036,G,-.004,R+.018,-.1,{s:[.9,1.15,1.1],m:3}); for(let i=0;i<4;i++) b.bone([-.026,R+.04-i*.019,-.095],[.02,R+.042-i*.019,-.072],.0095,.0085,G,{m:3});
  b.bone([-.008,R+.005,-.13],[-.035,R-.05,-.26],.03,.04,G,{m:3}); b.bone([-.03,R-.04,-.23],[-.16,R-.2,-.62],.045,.07,A,{}); 
  const lz=mg?.3:.3,ly=mg?-.045:-.03; b.sph(.036,G,.018,ly-.012,lz,{s:[1.1,.8,1.5],m:3}); for(let i=0;i<4;i++) b.bone([.03,ly-.012,lz-.035+i*.021],[-.029,ly+.018,lz-.03+i*.021],.0095,.008,G,{m:3}); b.bone([.032,ly+.0,lz-.05],[.03,ly+.045,lz+.01],.011,.009,G,{m:3});
  b.bone([.03,ly-.02,lz-.04],[.07,ly-.06,lz-.16],.03,.038,G,{m:3}); b.bone([.065,ly-.055,lz-.14],[.21,ly-.25,lz-.62],.043,.07,A,{}); b.cyl(.041,.041,.025,0x0e0f10,.082,ly-.076,lz-.19,{rx:1.15,ry:.3,m:3});
  return b.done();
}
