// The machine gunner's two weapons and how they are loaded, with parts that really move.
// The belt-fed gun: cocking handle, top cover on its hinge, feed tray, a belt of linked rounds, a cloth pouch, folding legs.
// The recoilless rifle: a tube loaded from behind. Its rear cone (the venturi) is unlocked and swung up and over to the left.
// Each reload runs on one clock and is made of steps. Cut short, it goes on later from the last step that was finished.
// Order of actions: US field manual FM 3-22.68 (loading, unloading) and the British handbooks for the 84 mm gun of 1964 and 1967.
const GUNNER=(()=>{
  const K1=0x1a1c1e,K2=0x292c2f,PO=0x1d1e1c,CLOTH=0x4b4a36,CLOTH2=0x3f3e2e,ZR={rx:1.5708,m:3},ZM={rx:1.5708,m:2};
  // Side outlines are [forward, up]; x is to the left, the eye looks along +z.
  const cut=(b,pts,w,col,x=0,e=.004,m=3)=>{ const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1]))),g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.0004,w-2*e),bevelEnabled:true,bevelThickness:e,bevelSize:e*.8,bevelOffset:-e*.8,bevelSegments:3,curveSegments:8}); g.translate(0,0,-(w-2*e)/2); g.rotateY(-1.5708); b.add(g,col,x,0,0,{m}); };
  const turned=(b,pts,col,m,y=0,x=0)=>b.add(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),40),col,x,y,0,{rx:Math.PI/2,m});
  const part=f=>{ const b=new Build(2); f(b); return b.done(); };
  const click=(delay,frequency,level=.3,length=.05)=>{
    if(length<.03) Snd.noise(delay,length,frequency,frequency*.45,level,'bandpass',3);
    else Snd.mechanism(length>.06?'slide':'latch',delay,frequency,level,length);
  };
  const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),e1=new THREE.Euler(),v1=V(0,0,0),v2=V(0,0,0),m1=new THREE.Matrix4(),one=V(1,1,1);

  /* ---------- the machine gun, in parts ---------- */
  const HINGE=[.034,.232],HAND=.05; // cover hinge [up, forward]; where the cocking handle rests
  function body(b){ const rivet=(x,y,z,r=.0035)=>b.cyl(r,r,.003,K2,x,y,z,{rz:1.5708,m:2,raw:10});
    cut(b,[[-.21,-.04],[.25,-.04],[.25,.0195],[-.05,.0195],[-.06,.024],[-.19,.022],[-.21,.005]],.054,K1); // receiver
    cut(b,[[-.17,.02],[-.052,.02],[-.052,.052],[-.12,.05],[-.16,.036]],.05,K2,0,.006); // rear block the cover closes against
    cut(b,[[-.045,.012],[.222,.012],[.222,.0235],[-.045,.0235]],.0525,0x33373a,0,.0015,2); // feed tray
    for(const[x,w]of[[.0195,.012],[-.0205,.010]]) cut(b,[[-.04,.0235],[.215,.0235],[.215,.0268],[-.04,.0268]],w,0x3b4043,x,.0009,2); cut(b,[[.035,.0236],[.165,.0236],[.165,.0245],[.035,.0245]],.016,0x060708,.0,.0003); // rails of the tray, and the slot the bolt reaches through
    cut(b,[[.03,.0235],[.15,.0235],[.15,.034],[.03,.034]],.004,0x565c60,-.0165,.0008,2); for(const z of[.045,.135]) cut(b,[[z-.005,.02],[z+.005,.02],[z+.005,.031],[z-.005,.031]],.016,K2,.03,.001,2); // cartridge stop on the right, belt guides on the left lip
    cut(b,[[.1,-.012],[.22,-.012],[.22,-.004],[.1,-.004]],.063,K2,0,.002); cut(b,[[-.16,-.03],[.06,-.03],[.06,-.024],[-.16,-.024]],.059,K2,0,.002);
    for(const s of[1,-1]){ for(const q of[[-.19,-.015],[-.1,-.012],[.0,.008],[.08,-.03],[.16,-.028],[.235,.008]]) rivet(s*.0275,q[1],q[0]); cut(b,[[.222,.018],[.244,.018],[.244,.036],[.238,.042],[.226,.042],[.222,.036]],.007,K1,s*.0225,.0015); } b.cyl(.0045,.0045,.056,0x5a6063,0,...HINGE,{rz:1.5708,m:2,raw:16}); // hinge lugs and pin
    cut(b,[[-.11,-.0185],[.062,-.0185],[.062,-.0135],[-.11,-.0135]],.003,0x060708,-.0268,.0006); // the slot the cocking handle runs in
    cut(b,[[-.2,.006],[-.25,.004],[-.33,.0],[-.47,-.008],[-.475,-.022],[-.47,-.13],[-.455,-.135],[-.4,-.088],[-.29,-.046],[-.2,-.036]],.042,PO,0,.012); cut(b,[[-.478,-.006],[-.468,-.004],[-.464,-.136],[-.476,-.138]],.046,0x131312,0,.004);
    cut(b,[[-.13,-.036],[-.075,-.036],[-.082,-.06],[-.105,-.15],[-.15,-.15],[-.155,-.14],[-.135,-.075]],.03,PO,0,.009); cut(b,[[-.085,-.04],[-.01,-.04],[-.012,-.066],[-.03,-.074],[-.07,-.072],[-.076,-.066],[-.034,-.066],[-.02,-.06],[-.02,-.045],[-.085,-.045]],.014,K1,0,.002);
    b.cyl(.0125,.0155,.5,K2,0,.018,.5,{...ZM,raw:28}); b.cyl(.019,.019,.05,K1,0,.018,.27,{...ZR,raw:28}); b.cyl(.0115,.0115,.4,K1,0,-.02,.44,{...ZM,raw:24}); for(const z of[.3,.46,.6]) b.cyl(.0165,.0165,.014,K2,0,-.02,z,{...ZM,raw:24}); cut(b,[[.6,-.03],[.66,-.03],[.66,.034],[.645,.04],[.615,.04],[.6,.034]],.03,K1,0,.005);
    b.cyl(.0145,.0145,.012,K1,0,.018,.755,{...ZR,raw:24}); b.cyl(.0165,.0135,.1,K1,0,.018,.815,{...ZR,raw:24}); for(let i=0;i<5;i++){ const a=i/5*6.283; b.box(.0042,.0018,.07,0x08090a,Math.sin(a)*.0158,.018+Math.cos(a)*.0158,.822,{rz:-a,m:3}); } b.cyl(.0085,.0085,.006,0x050505,0,.018,.866,{...ZR,raw:18});
    cut(b,[[.255,-.012],[.255,-.044],[.275,-.05],[.43,-.046],[.44,-.034],[.44,-.012]],.046,PO,0,.008); for(let i=0;i<9;i++) cut(b,[[.275+i*.017,-.046],[.283+i*.017,-.046],[.283+i*.017,-.014],[.275+i*.017,-.014]],.0485,0x151614,0,.002);
    b.bone([.012,.03,.3],[.045,.062,.33],.0045,.0045,K2,{m:2}); b.bone([.045,.062,.3],[.045,.062,.4],.0105,.0105,PO,{m:3}); // carrying handle, folded aside
    cut(b,[[.765,.03],[.795,.03],[.785,.052],[.775,.052]],.012,K1,0,.002); b.cyl(.0016,.0016,.032,K2,0,.066,.78,{m:2,raw:10}); for(const s of[1,-1]) b.box(.0025,.03,.014,K1,s*.0095,.066,.78,{m:3}); // sights
    cut(b,[[-.1,.048],[-.055,.048],[-.06,.06],[-.1,.064]],.032,K1,0,.002); for(const s of[1,-1]) cut(b,[[-.085,.06],[-.072,.06],[-.074,.105],[-.083,.105]],.0045,K2,s*.0125,.001); b.box(.03,.0035,.007,K2,0,.083,-.078,{m:3}); b.cyl(.0045,.0045,.008,K2,.021,.092,-.078,{rz:1.5708,m:2,raw:14});
    cut(b,[[.035,-.034],[.135,-.034],[.135,-.02],[.035,-.02]],.02,K1,.033,.002); for(const z of[.045,.125]) b.bone([.04,-.028,z],[.052,-.04,z],.003,.003,0x6b6f70,{m:2,raw:10}); cut(b,[[.645,-.034],[.668,-.034],[.668,-.022],[.645,-.022]],.034,K1,0,.002); } // hooks for the pouch; foot of the legs
  // Drawn about its hinge, so that turning the mesh opens it. Ribbed rail on top; underneath, the arm and claws that pull the belt across.
  function lid(b){ const[Y,Z]=HINGE,o=p=>p.map(([z,y])=>[z-Z,y-Y]); cut(b,o([[-.05,.0275],[.222,.0275],[.222,.04],[.214,.05],[.02,.056],[-.05,.054]]),.05,K2,0,.006); for(let i=0;i<9;i++) cut(b,o([[-.04+i*.0155,.053],[-.0315+i*.0155,.053],[-.0325+i*.0155,.062],[-.039+i*.0155,.062]]),.022,K1,0,.0012);
    for(const s of[1,-1]){ cut(b,o([[-.046,.032],[-.028,.032],[-.028,.045],[-.046,.045]]),.005,0x4c5256,s*.0262,.0014,2); cut(b,o([[-.05,.026],[.2,.026],[.2,.032],[-.05,.032]]),.003,K1,s*.0225,.0008); } // latches to squeeze
    cut(b,o([[-.03,.0262],[.2,.0262],[.2,.0285],[-.03,.0285]]),.04,0x0e1011,0,.0005); cut(b,o([[-.02,.022],[.17,.0225],[.19,.0268],[-.02,.0268]]),.009,0x6d7478,-.006,.001,2); for(const x of[.013,-.014]) cut(b,o([[.05,.0225],[.125,.0225],[.125,.0265],[.05,.0265]]),.008,0x7d8589,x,.001,2); b.cyl(.006,.006,.004,0x7d8589,-.006,.0245-Y,-.02-Z,{m:2,raw:16}); }
  function cocker(b){ b.cyl(.0062,.0055,.03,K2,-.0415,-.016,0,{rz:1.5708,m:2,raw:14}); b.sph(.0098,K1,-.0585,-.016,0,{m:3,s:[1.2,1,1]}); cut(b,[[-.012,-.0205],[.012,-.0205],[.012,-.0115],[-.012,-.0115]],.005,0x4b5054,-.0285,.001,2); }
  // One leg, drawn from its pin downwards; folded it lies back under the barrel.
  function leg(b){ b.bone([0,0,0],[0,-.15,0],.0062,.0056,K2,{m:2,raw:14}); b.bone([0,-.13,0],[0,-.268,0],.0046,.0046,0x4b5054,{m:2,raw:12}); b.cyl(.0072,.0072,.012,K1,0,-.147,0,{m:3,raw:14}); cut(b,[[-.014,-.272],[.018,-.272],[.018,-.265],[-.014,-.262]],.02,K1,0,.002); cut(b,[[-.008,-.012],[.008,-.012],[.008,.008],[-.008,.008]],.014,K1,0,.002); }
  // A cloth pouch that holds two belts joined, 200 rounds. Its own origin is where it hangs.
  function pouch(b){ const X=.095; cut(b,[[-.065,-.01],[.065,-.01],[.072,-.03],[.07,-.15],[.056,-.168],[-.056,-.168],[-.07,-.15],[-.072,-.03]],.106,CLOTH,X-.045,.018,0); cut(b,[[-.07,-.034],[.07,-.034],[.073,-.05],[-.073,-.05]],.112,CLOTH2,X-.045,.006,0); // body and hem
    for(const z of[-.038,.038]){ cut(b,[[z-.009,-.02],[z+.009,-.02],[z+.009,-.1],[z-.009,-.1]],.005,CLOTH2,X+.0095,.002,0); cut(b,[[z-.012,-.085],[z+.012,-.085],[z+.012,-.098],[z-.012,-.098]],.008,0x17181a,X+.011,.002); } cut(b,[[-.05,-.006],[.05,-.006],[.05,-.03],[-.05,-.03]],.012,0x23251f,0,.003,3); for(const z of[-.04,.04]) b.add(new THREE.TorusGeometry(.007,.0018,8,18),0x6b6f70,-.002,.0,z,{ry:1.5708,m:2}); }
  // One round of the belt and its link: a hoop round it in front, two behind, joined on towards the next.
  function linked(b){ turned(b,[[.0001,-.0255],[.0059,-.0255],[.0059,-.024],[.0053,-.0235],[.0059,-.0228],[.0057,.012],[.0041,.0155],[.0040,.0225],[.0038,.0235]],0xb98a3e,2); turned(b,[[.0039,.022],[.0036,.03],[.0022,.0385],[.0001,.042]],0x9a5f37,2); for(const z of[-.013,.006]) turned(b,[[.0061,z-.0042],[.0069,z-.0042],[.0069,z+.0042],[.0061,z+.0042]],0x16181a,3); cut(b,[[-.017,-.002],[.01,-.002],[.01,.0015],[-.017,.0015]],.0075,0x1b1d20,.0067,.0006); }
  function link(b){ for(const z of[-.0095,.0095]) turned(b,[[.0061,z-.0042],[.0069,z-.0042],[.0069,z+.0042],[.0061,z+.0042],[.0061,z-.0042]],0x24272a,2); cut(b,[[-.013,-.002],[.013,-.002],[.013,.0015],[-.013,.0015]],.0065,0x24272a,.0067,.0006,2); }

  /* ---------- the tube, in parts ---------- */
  const Y=.07,BR=-.34,PIN=[.047,Y-.012]; // bore, rear face of the barrel, pin the venturi turns on
  function tube(b){ const t=(p,c,m)=>turned(b,p,c,m,Y),OD=0x48503a; t([[.0425,.5],[.0425,BR],[.051,BR],[.052,BR+.004],[.052,BR+.055],[.047,BR+.065],[.047,.52],[.0535,.535],[.0535,.565],[.043,.565],[.0425,.5]],OD,3); t([[.0424,BR+.002],[.0424,BR+.12]],0x6f756e,2); t([[.0475,.34],[.0482,.342],[.0482,.362],[.0475,.364]],0xa88d2c,3);
    for(const z of[.02,.2]) t([[.047,z-.016],[.051,z-.014],[.051,z+.014],[.047,z+.016]],K1,3);
    b.bone([PIN[0]+.008,PIN[1],BR-.022],[PIN[0]+.008,PIN[1],BR+.05],.0085,.0085,0x3a3f33,{m:2,raw:18}); cut(b,[[BR,Y-.03],[BR+.045,Y-.03],[BR+.045,Y+.012],[BR,Y+.012]],.016,OD,.052,.003); cut(b,[[BR-.006,Y-.046],[BR+.02,Y-.046],[BR+.02,Y-.04],[BR-.006,Y-.038]],.022,0x6f756e,0,.001,2); // hinge lug, guide for the rim
    cut(b,[[-.24,.045],[.1,.045],[.1,.022],[-.24,.022]],.018,K1,-.046,.004); // firing mechanism along the right side
    cut(b,[[-.135,.025],[-.09,.025],[-.1,-.045],[-.113,-.08],[-.15,-.078],[-.146,-.045]],.03,K1,0,.007); cut(b,[[.11,.025],[.155,.025],[.15,-.04],[.146,-.088],[.114,-.088],[.114,-.04]],.032,K1,0,.009); cut(b,[[-.092,.01],[-.03,.01],[-.03,-.03],[-.088,-.03],[-.088,-.024],[-.037,-.024],[-.037,.004],[-.092,.004]],.012,K1,0,.0015); cut(b,[[-.26,.03],[-.18,.03],[-.17,.018],[-.18,.0],[-.26,-.004],[-.27,.018]],.06,0x23241f,0,.008);
    b.box(.012,.03,.05,K1,.052,Y+.018,.06,{m:3}); cut(b,[[.0,Y+.02],[.11,Y+.022],[.11,Y+.05],[.02,Y+.055],[.0,Y+.05]],.032,K1,.07,.005); b.cyl(.014,.014,.006,0x10161c,.07,Y+.036,.112,{rx:1.5708,m:2,raw:20}); b.cyl(.016,.013,.03,K1,.07,Y+.036,-.014,{rx:1.5708,m:3,raw:20}); }
  // The strap that locks the venturi: half a ring with a lever at the top. It slides forward to unlock.
  function strap(b){ const g=new THREE.TorusGeometry(.0545,.0048,10,40,Math.PI*1.25).rotateZ(-.4); g.scale(1,1,2.6); b.add(g,0x2c302a,0,Y,BR+.022,{m:2}); cut(b,[[BR+.012,Y+.054],[BR+.034,Y+.054],[BR+.03,Y+.078],[BR+.016,Y+.078]],.022,0x2c302a,-.012,.003); }
  function venturi(b){ const t=(p,c,m)=>{ const g=new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(q[0],q[1])),40); b.add(g,c,-PIN[0],Y-PIN[1],0,{rx:Math.PI/2,m}); }; t([[.033,-.002],[.051,-.002],[.052,-.006],[.052,-.03],[.048,-.045],[.052,-.1],[.079,-.265],[.0835,-.268],[.0835,-.28],[.077,-.28],[.071,-.262],[.04,-.06],[.033,-.03],[.033,-.002]],0x3c4331,3); t([[.0838,-.262],[.0862,-.264],[.0862,-.281],[.0838,-.283]],0x141513,3);
    cut(b,[[-.034,-.02],[-.002,-.02],[-.002,.02],[-.034,.02]],.016,0x3c4331,-PIN[0]-.052,.003); b.bone([-PIN[0]-.056,.012,-.02],[-PIN[0]-.098,.02,-.026],.0065,.0055,K2,{m:2,raw:14}); b.sph(.0105,K1,-PIN[0]-.101,.0205,-.0265,{m:3}); cut(b,[[-.02,-.016],[-.002,-.016],[-.002,.016],[-.02,.016]],.018,0x3c4331,.004,.003); } // guideway and its lever on the right; hinge lug on the left
  function bolt2(b){ b.cyl(.005,.005,.026,K2,-.066,.036,0,{rz:1.5708,m:2,raw:12}); b.sph(.0095,K1,-.081,.036,0,{m:3}); } // cocking lever
  // A round stands on its rim at z=0 with its nose forward. Fired, only the case is left, open at both ends.
  function shellGeo(spent){ return part(b=>{ const c=0x9aa08f; turned(b,[[spent?.036:.0001,0],[.0455,0],[.0455,.005],[.0412,.007],[.0412,.2],[spent?.0395:.0405,.202],...(spent?[[.0395,.006],[.036,.006],[.036,0]]:[])],spent?0x6d7168:c,2); if(spent) turned(b,[[.0393,.19],[.0393,.01]],0x24231f,3); else { b.cyl(.03,.03,.002,0x2b2d2a,0,0,-.0004,{rx:1.5708,m:3,raw:28}); turned(b,[[.0405,.2],[.041,.204],[.041,.31],[.036,.335],[.02,.372],[.017,.376],[.017,.41],[.011,.42],[.0001,.422]],0x4b5338,0); turned(b,[[.0413,.222],[.0413,.234]],0xc2a032,0); turned(b,[[.0171,.38],[.0171,.409]],0x8b8f88,2); } }); }

  /* ---------- putting the gun together ---------- */
  let o=null,G=null,gus=null,to=null,BELT=null,LINKS=null; const left=[],ids={};
  const NB=18,PITCH=.0136;
  function dress(g,o_,A){ o=o_; const mt=g.material,add=(f,p=g)=>{ const m=new THREE.Mesh(typeof f==='function'?part(f):f,mt); m.frustumCulled=false; p.add(m); return m; };
    o.right=add(A.rest); g.geometry=part(body); G={lid:add(lid),cock:add(cocker),bag:add(pouch),legs:[add(leg),add(leg)],old:[add(link),add(link)]}; G.lid.position.set(0,...HINGE); G.cock.position.z=HAND;
    const shine=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.42,envMapIntensity:1.1}); BELT=new THREE.InstancedMesh(part(linked),shine,NB); BELT.frustumCulled=false; BELT.count=0; g.add(BELT); LINKS=new THREE.InstancedMesh(part(link),shine,26); LINKS.frustumCulled=false; LINKS.count=0; scene.add(LINKS);
    // the tube has a pair of arms of its own
    const B=pickLeft(viewArms(true)); gus=new THREE.Group(); to={left:add(B.left,gus),right:add(B.rest,gus),pz:0}; const body2=add(tube,gus); to.strap=add(strap,gus); to.ven=add(venturi,gus); to.ven.position.set(PIN[0],PIN[1],BR); to.cock=add(bolt2,gus); to.shell=add(shellGeo(false),gus); to.case=add(shellGeo(true),gus); gus.rotation.y=Math.PI; gus.visible=false; camera.add(gus); body2.frustumCulled=false; }

  /* ---------- things that fall and stay where they fell ---------- */
  const DROPS=8; let dI=0;
  function drop(src,at,vx,vy,vz,spin,rest,smoke=0){ let d=left[dI%DROPS]; dI++; if(!d){ d={m:new THREE.Mesh(src.geometry,src.material)}; d.m.frustumCulled=false; left.push(d); scene.add(d.m); } d.m.geometry=src.geometry; src.updateWorldMatrix(true,false); src.matrixWorld.decompose(d.m.position,d.m.quaternion,d.m.scale); if(at) d.m.position.copy(at); d.m.visible=true; Object.assign(d,{vx:vx+P.vx,vy,vz:vz+P.vz,w:spin,n:0,rest,smoke}); }
  function fall(dt){ for(const d of left){ const p=d.m.position; if(!d.m.visible) continue; if(d.smoke>0){ d.smoke-=dt; if(Math.random()<dt*14*d.smoke){ tv.set(0,0,.02+Math.random()*.18).applyQuaternion(d.m.quaternion); puff(p.x+tv.x,p.y+tv.y+.03,p.z+tv.z,rnd(-.08,.08),rnd(.25,.5),rnd(-.08,.08),{c:[.6,.59,.57],s:.05,gr:.22,l:rnd(.6,1.3),a:.2,k:1}); } } if(d.n>3) continue;
      d.vy-=9.8*dt; p.x+=d.vx*dt; p.y+=d.vy*dt; p.z+=d.vz*dt; d.m.rotateX(d.w*dt); const g=H(p.x,p.z)+d.rest[0]; if(p.y<g){ p.y=g; d.n++; if(d.n===1) Snd.noise(0,.07,d.rest[1],d.rest[1]*.4,.13,'bandpass',2); d.vy*=-.22; d.vx*=.4; d.vz*=.4; d.w*=.35; if(d.n>2||Math.abs(d.vy)<.4){ d.n=9; const a=Math.atan2(v1.set(0,0,1).applyQuaternion(d.m.quaternion).x,v1.z); e1.set(...(d.rest[2]||[0,0,0])); d.m.quaternion.setFromEuler(e1); q1.setFromAxisAngle(v1.set(0,1,0),a); d.m.quaternion.premultiply(q1); } } }
    let n=0; for(const l of lk){ if(l.l<=0) continue; l.l-=dt; if(l.n<3){ l.vy-=9.8*dt; l.x+=l.vx*dt; l.y+=l.vy*dt; l.z+=l.vz*dt; l.a+=l.w*dt; const g=H(l.x,l.z)+.008; if(l.y<g){ l.y=g; l.n++; l.vy*=-.3; l.vx*=.4; l.vz*=.4; l.w*=.4; } } e1.set(l.a,l.b,0); m1.compose(v1.set(l.x,l.y,l.z),q1.setFromEuler(e1),one); LINKS.setMatrixAt(n++,m1); } LINKS.count=n; LINKS.visible=n>0; if(n) LINKS.instanceMatrix.needsUpdate=true; }
  const lk=Array.from({length:26},()=>({l:0})); let lI=0; const toss=(p,vx,vy,vz)=>{ Object.assign(lk[lI++%26],{x:p.x,y:p.y,z:p.z,vx,vy,vz,a:rnd(6),b:rnd(6),w:rnd(-25,25),n:0,l:9}); };

  /* ---------- the clock of the belt ---------- */
  // Seconds: cocked, cover up, tray clear, pouch off, pouch hung, belt laid, cover shut, hands back. With rounds left the bolt is already back: it starts at the cover.
  const E={pull:[.42,.72],push:[.8,1.02],cocked:1.12,latch:1.46,up:[1.5,1.86],sweep:[2.02,2.36],clear:2.42,unclip:2.76,off:2.92,fetch:3.42,hung:4.16,pinch:4.5,lay:[4.52,4.98],laid:5.08,shut:[5.2,5.42],pat:[5.62,5.8],back:6.05,end:6.7};
  const STEPS=[0,E.cocked,E.up[1]+.02,E.clear,E.off,E.hung,E.laid,E.shut[1]];
  const B={p:null}; const fresh=()=>{ Object.assign(B,{p:P,on:false,t:0,last:0,part:false,w:0,show:0,adv:0,heat:0,smk:0,sway:0,sv:0,jump:null,F:[0,0,0,0],cov:0,hnd:0,idle:0,bi:0,pulled:false}); Object.assign(T,{use:false,up:0,ld:0,L:0,loaded:true,req:false,force:false,cool:0,wait:0,kick:0,near:99,nt:0,auto:false,f0:false,F:null,rw:1,pend:false}); for(const d of left) d.m.visible=false; for(const l of lk) l.l=0; if(mine()&&!warm){ warm=true; MELEE.reach('gunner',vm.gunner,o,0); MELEE.reach('tube',gus,to,0); } }; let warm=false; // the arms are measured once, before the fight rather than in the first reload
  const sync=()=>{ if(B.p!==P) fresh(); };
  const full=()=>E.end, mine=()=>kitId==='gunner'&&P;
  function reload(){ sync(); if(P.rel>0||MELEE.on||CARRY.on) return; if(T.use||!B.on&&P.mag>=K.p.mag&&!T.loaded){ if(!T.loaded) press(); return; } if(!B.on){ if(P.mag>=K.p.mag) return; if(P.res<=0){ if(P.noAmmo!==time) HUD.note('mag'); return; } B.on=true; B.part=P.mag>0; B.pulled=false; B.t=B.part?E.cocked:0; } B.last=B.t; B.run=true; P.rel=E.end-B.t; }
  // Hands are needed elsewhere: back to the last finished step.
  function hold(){ if(!B.on) return; B.run=false; const t=E.end-P.rel; P.rel=0; if(B.part&&!B.pulled&&t<E.sweep[0]){ B.on=false; B.jump=[t,E.end]; return; } let s=0; for(const q of STEPS) if(q<=t||q===E.off&&t>=E.off-.06) s=q; /* a pouch that has left his hand is not dropped twice */ if(B.part) s=Math.max(s,E.cocked); if(s>=E.shut[1]){ B.on=false; return; } B.jump=[t,s]; B.t=s; }
  const has=(a,t0,t1)=>t0<a&&t1>=a;
  function belt(dt){ const sprint=P.run,turning=STANCE.moving; B.heat=Math.max(0,B.heat-dt*.055); B.adv=Math.max(0,B.adv-dt*17); B.sv+=(-B.sway*260-B.sv*9)*dt; B.sway+=B.sv*dt;
    if(P.rel>0&&!B.on) P.rel=0; if(B.on&&B.run&&P.rel<=0){ P.rel=E.end-B.last; hold(); } // something else stopped it
    if(P.rel<=0){ if(B.on&&!MELEE.on&&!CARRY.on&&!T.use&&T.up<.1&&!sprint&&!turning&&!(keys.fire&&P.mag>0)){ if((B.idle+=dt)>.12) reload(); } else B.idle=0; if(P.rel<=0) return; }
    if(sprint||turning||T.use||MELEE.on||CARRY.on){ hold(); return; } const t0=B.last,t1=E.end-P.rel; B.last=t1;
    // while the old belt still lies in the tray he can drop everything and shoot; once it is out there is nothing to shoot
    if(keys.fire&&P.mag>0&&(t1<E.sweep[0]||t1>E.shut[1]+.05)){ if(t1>E.shut[1]){ B.on=false; P.rel=0; } else hold(); return; }
    if(has(E.pull[0]+.02,t0,t1)) Snd.mechanism('rack',0,2600,.28); if(has(E.pull[1],t0,t1)) click(0,1500,.3,.07); if(has(E.push[1],t0,t1)) click(0,2100,.2,.04); if(has(E.latch,t0,t1)) click(0,3400,.16,.03); if(has(E.up[1]-.06,t0,t1)) click(0,1100,.18,.06);
    if(has(E.sweep[0]+.1,t0,t1)){ if(B.part&&P.mag>0){ P.res+=P.mag; P.mag=0; B.pulled=true; } else { const g=vm.gunner; g.updateWorldMatrix(true,false); for(let i=0;i<4;i++){ const p=v1.set(.02+i*.008,.036,.07+i*.01).applyMatrix4(g.matrixWorld),s=rnd(.5,1.1); toss(p,Math.cos(P.yaw)*s+P.vx,rnd(.2,.7),-Math.sin(P.yaw)*s+P.vz); } for(let i=0;i<3;i++) click(i*.05,rnd(3000,5200),.08,.025); } }
    if(has(E.unclip,t0,t1)) click(0,2400,.16,.04); if(has(E.off-.06,t0,t1)&&!B.part) drop(G.bag,null,Math.cos(P.yaw)*.35,-.2,-Math.sin(P.yaw)*.35,rnd(.5,1.4),[.055,700,[0,0,1.5708]]);
    if(has(E.hung,t0,t1)){ click(0,1900,.26,.05); click(.06,2600,.16,.04); }
    if(has(E.lay[0],t0,t1)) Snd.play('link',.33,1.12);
    for(let i=0;i<8;i++) if(has(E.lay[0]+.06+i*.045,t0,t1)) Snd.noise(0,.025,rnd(3000,5200),2400,.1,'bandpass',4);
    if(has(E.shut[1],t0,t1)){ Snd.mechanism('cover',0,1900,.45,.06); o.vp-=.5; o.vx-=1.5; const n=Math.min(K.p.mag-P.mag,P.res); P.mag+=n; P.res-=n; } if(has(E.pat[0],t0,t1)||has(E.pat[1],t0,t1)){ click(0,1500,.2,.04); o.vx-=.7; }
    if(has(E.back+.1,t0,t1)) click(0,2600,.16,.05); if(t1>=E.end-dt*1.5) B.on=false; }
  function shot(g){ sync(); B.adv=1; B.sv+=rnd(-.5,1.1)*2.2; B.heat=Math.min(1.25,B.heat+.0125); B.hot=time; const rx=-Math.cos(P.yaw),rz=Math.sin(P.yaw),s=rnd(1.2,2.1); toss(v1.set(-.034,.026,.085).applyMatrix4(g.matrixWorld),rx*s+P.vx,rnd(.3,1.1),rz*s+P.vz); }
  // A hot barrel smokes when it stops firing.
  function smoke(dt,g){ if(B.heat<.3||time-(B.hot||-9)<.12||!g.visible) return; B.smk+=dt*(B.heat-.2)*(gfx==='low'?9:20); while(B.smk>1){ B.smk--; v1.set(rnd(-.008,.008),.03,rnd(.34,.86)).applyMatrix4(g.matrixWorld); puff(v1.x,v1.y,v1.z,P.vx+rnd(-.05,.05),rnd(.25,.6),P.vz+rnd(-.05,.05),{c:[.66,.66,.66],s:rnd(.012,.03),gr:rnd(.07,.16),l:rnd(.5,1.2),a:.07+.1*Math.min(1,B.heat),k:.6}); } }

  /* ---------- where hands, belt and gun are ---------- */
  const CL=[0,-.05,.165],CR=[-.006,-.078,-.118]; // the middle of each palm as modelled, closed round the gun
  // [time, x, y, z of the palm on the gun, turns about x, y, z]
  const HL0=[...CL,0,0,0],HR0=[...CR,0,0,0];
  const LH=[[0,...HL0],[E.cocked,...HL0],[E.latch-.06,.025,.066,-.045,-.1,-.8,1.9],[E.latch+.02,.022,.054,-.042,-.1,-.8,1.9],[E.up[0]+.14,.01,.17,-.02,-.5,-.7,1.9],[E.up[1]-.08,.015,.27,.1,-.9,-.6,1.9],[E.up[1],.03,.26,.1,-.7,-.6,1.9],
    [E.sweep[0]-.02,-.004,.062,.07,0,-.5,1.8],[E.sweep[1],.085,.05,.07,0,-.5,1.7],[E.clear,.11,.01,.07,.1,-.5,1.5],[E.unclip-.1,.122,-.09,.085,.3,-.6,1],[E.unclip,.122,-.1,.085,.3,-.6,1],[E.off,.15,-.2,.05,.2,-.5,1],
    [E.fetch-.12,.12,-.55,-.16,-.4,0,1],[E.fetch,.12,-.55,-.16,-.4,0,1],[E.hung-.2,.15,-.15,.07,.2,-.5,1],[E.hung-.06,.122,-.085,.085,.3,-.6,1],[E.hung,.122,-.1,.085,.3,-.6,1],
    [E.pinch-.08,.15,-.13,.083,0,-.4,.3],[E.pinch,.14,-.1,.083,0,-.4,.3],[(E.lay[0]+E.lay[1])/2,.11,.02,.083,0,-.4,.25],[E.lay[1],.078,.0,.083,0,-.4,.2],[E.laid,.075,-.005,.083,0,-.4,.2],[E.shut[1]+.03,.078,-.008,.083,0,-.4,.2],[E.pat[1]-.05,.05,-.05,.12,0,-.2,.1],[E.back,...HL0],[E.end,...HL0]];
  const RH=[[0,...HR0],[E.pull[0]-.12,-.1,-.035,.052,0,-.2,.0],[E.pull[0],-.075,-.022,.052,0,-.2,0],[E.pull[1],-.075,-.022,-.076,0,-.1,.0],[E.push[0],-.075,-.022,-.076,0,-.1,0],[E.push[1],-.075,-.022,.052,0,-.2,0],[E.cocked,-.1,-.04,.03,0,-.2,0],[E.cocked+.3,...HR0],[E.laid-.12,...HR0],
    [E.shut[0]-.02,-.03,.19,.215,-.9,.3,-1.5],[E.shut[0]+.13,-.02,.185,.11,-.5,.4,-1.6],[E.shut[1],-.004,.09,-.02,.0,.6,-1.7],[E.pat[0]-.09,-.004,.125,.03,.05,.6,-1.7],[E.pat[0],-.004,.088,.03,.05,.6,-1.7],[E.pat[1]-.08,-.004,.115,.03,.05,.6,-1.7],[E.pat[1],-.004,.088,.03,.05,.6,-1.7],[E.back,...HR0],[E.end,...HR0]];
  function track(k,t,out){ let i=0; while(i<k.length-1&&t>=k[i+1][0]) i++; const a=k[i],b=k[Math.min(i+1,k.length-1)],u=b===a?1:clamp((t-a[0])/(b[0]-a[0]),0,1),e=u*u*(3-2*u); for(let j=0;j<6;j++) out[j]=lerp(a[j+1],b[j+1],e); return out; }
  // Turns a hand about the middle of its palm and puts that on a spot of the weapon. w: how far it has left its place.
  function place(m,c,h,w){ e1.set(h[3]*w,h[4]*w,h[5]*w); m.rotation.copy(e1); v1.set(c[0],c[1],c[2]).applyEuler(e1); m.position.set(lerp(c[0],h[0],w)-v1.x,lerp(c[1],h[1],w)-v1.y,lerp(c[2],h[2],w)-v1.z); }
  const LAID=[[-.003,.0335],[.02,.0335],[.04,.033],[.058,.027],[.072,.012],[.08,-.008],[.083,-.03],[.082,-.055],[.082,-.09]],LOOSE=[[.166,-.135],[.1655,-.115],[.163,-.09],[.155,-.064],[.138,-.046],[.117,-.042],[.1,-.05],[.09,-.066],[.085,-.09]];
  const cp=Array.from({length:9},()=>[0,0]),ln=[];
  function layBelt(n,lay,dx,dy,dz,pullX,pullY){ for(let i=0;i<9;i++){ const k=1-i/8,a=LAID[i],b=LOOSE[i],arch=Math.sin(lay*Math.PI)*.05*k; cp[i][0]=lerp(b[0],a[0],lay)+dx+pullX*k*k; cp[i][1]=lerp(b[1],a[1],lay)+arch+dy+pullY*k*k-(i>2&&i<7?B.sway*.004*lay:0); cp[i][2]=0; }
    ln.length=0; let L=0,px=cp[0][0],py=cp[0][1]; for(let i=0;i<8;i++){ const a=cp[Math.max(0,i-1)],b=cp[i],c=cp[i+1],d=cp[Math.min(8,i+2)]; for(let j=0;j<7;j++){ const u=j/7,u2=u*u,u3=u2*u,f=k=>.5*(2*b[k]+(c[k]-a[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u2+(3*b[k]-a[k]-3*c[k]+d[k])*u3),x=f(0),y=f(1); L+=Math.hypot(x-px,y-py); ln.push([L,x,y]); px=x; py=y; } }
    let c=0,j=0; const N=Math.min(n,NB); for(let i=0;i<N;i++){ const s=(i+B.adv)*PITCH; while(j<ln.length-2&&ln[j+1][0]<s) j++; if(s>L) break; const a=ln[j],b=ln[j+1],u=clamp((s-a[0])/(b[0]-a[0]||1),0,1); m1.compose(v1.set(lerp(a[1],b[1],u),lerp(a[2],b[2],u),.083+dz+Math.sin(i*2.4)*.0006),q1.setFromEuler(e1.set(0,0,Math.atan2(b[2]-a[2],b[1]-a[1]))),one); BELT.setMatrixAt(c++,m1); } BELT.count=c; BELT.visible=c>0; if(c) BELT.instanceMatrix.needsUpdate=true; }
  const hl=[0,0,0,0,0,0],hr=[0,0,0,0,0,0],gp=[0,0,0,0,0,0];
  // How he holds the gun up to work on it: side with the handle towards him first, then the open top. [time, x, y, z, pitch, yaw, roll], in front of the eye
  const g1=[0,-.11,-.47,.2,-.6,.05],g2=[.05,-.14,-.4,.62,.35,.15],GP=[[0,...g1],[E.push[1],...g1],[E.latch,...g2],[E.end,...g2]];
  function pose(g,o_,dt){ if(!G) return; sync(); dt=Math.min(dt,.034); const on=P.rel>0,t=on?clamp(E.end-P.rel,0,E.end):B.on?B.t:E.end,f=Math.exp(-dt*11);
    if(B.jump){ B.F=[cover(B.jump[0])-cover(B.jump[1]),handle(B.jump[0])-handle(B.jump[1]),0,0]; if(B.jump[0]>E.fetch&&B.jump[0]<E.hung) B.ghost=.3; B.jump=null; } for(let i=0;i<4;i++) B.F[i]*=f;
    const cv=clamp(cover(t)+B.F[0],0,1); G.lid.rotation.x=1.5*cv; G.cock.position.z=HAND-.128*clamp(handle(t)+B.F[1],0,1);
    const w1=on&&t<E.back?1:0; B.w+=(w1-B.w)*(1-Math.exp(-dt*(w1?13:10))); B.show+=((on&&t<E.pat[1]?1:0)-B.show)*(1-Math.exp(-dt*(on&&t<E.pat[1]?7:6.5)));
    if(!on&&B.show<.002) B.show=0; if(!on&&B.w<.002) B.w=0;
    if(on) B.tv=t; const tv_=B.tv??t; track(GP,tv_,gp); const s=B.show; g.position.lerp(v1.set(gp[0],gp[1],gp[2]),s); g.rotation.x=lerp(g.rotation.x,gp[3],s); g.rotation.y=lerp(g.rotation.y,Math.PI+gp[4],s); g.rotation.z=lerp(g.rotation.z,gp[5],s);
    track(LH,tv_,hl); track(RH,tv_,hr); place(o.left,CL,hl,B.w); place(o.right,CR,hr,B.w);
    // pouch: on its hooks, in his hand, or gone
    const bag=G.bag; bag.visible=!(B.on&&t>=(B.part?E.fetch-.12:E.off-.06)&&t<E.fetch); let bx=0,by=0,bz=0; if(on&&(t>E.fetch-.13&&t<E.hung||B.part&&t>E.unclip&&t<E.fetch)){ bx=hl[0]-.125; by=hl[1]+.105; bz=hl[2]-.085; } if(B.on&&!on&&t>=E.off-.06&&t<E.hung) bag.visible=false; if(B.ghost>0){ B.ghost-=dt; bag.visible=true; by=-.25-(.3-B.ghost)*2; } bag.position.set(.045+bx,-.036+by,.085+bz);
    // belt
    const fed=!B.on||t>=E.shut[1],newB=B.on&&t>E.fetch-.12&&t<E.shut[1]; let n=fed||B.part&&t<E.fetch-.12?Math.max(0,fed?P.mag:B.pulled?NB:P.mag):newB&&bag.visible?Math.min(K.p.mag,P.mag+P.res):0,lay=newB?ease(E.lay[0],E.lay[1],t):1,px=0,py=0; if(B.part&&B.on&&t>E.sweep[0]&&t<E.fetch){ const k=ease(E.sweep[0],E.sweep[1],t); lay=1-k; px=Math.sin(k*3.14)*.02; py=Math.sin(k*3.14)*.06; }
    layBelt(n,lay,bx,by,bz,px,py); G.old.forEach((m,i)=>{ m.visible=B.on&&!B.part&&t<E.sweep[0]+.1; m.position.set(.004-i*.0145,.032,.083); });
    // legs: forward and down when he lies, folded back otherwise
    const bi=STANCE.rested&&!T.use?1:0; B.bi+=(bi-B.bi)*(1-Math.exp(-dt*9)); G.legs.forEach((m,i)=>{ const k=i?-1:1; m.position.set(k*.013,-.03,.655); m.rotation.set(lerp(1.5,-.12,B.bi),0,k*lerp(.055,.34,B.bi)); });
    tubePose(g,dt); smoke(dt,g); if(!MELEE.on&&B.w>0) MELEE.reach('gunner',g,o,B.w); }
  const cover=t=>t<E.up[0]||t>=E.shut[1]?0:t<E.shut[0]?ease(E.up[0],E.up[1],t):1-((t-E.shut[0])/(E.shut[1]-E.shut[0]))**2, handle=t=>t<E.pull[1]?ease(E.pull[0],E.pull[1],t):1-ease(E.push[0],E.push[1],t);

  /* ---------- the clock of the tube ---------- */
  // Seconds from the moment it lies in front of him: cocked, unlocked and open, case out, round in, shut and locked.
  const C={cock:[.16,.34],lock:[.56,.68],open:[.7,1.0],rim:1.26,pull:[1.28,1.62],toss:1.78,pouch:2.2,show:2.66,nose:2.84,in:[2.86,3.2],seat:3.26,grab:3.5,shut:[3.52,3.8],tap:4.0,end:4.2};
  const CS=[0,C.cock[1],C.open[1],C.toss,C.seat,C.tap],T={},RAISE=.3,LOWER=.34;
  const ready=()=>T.loaded;
  function press(){ if(!mine()) return false; sync(); if(MELEE.on) return true; if(!T.loaded&&P.q<=0) return true; if(P.q<=0) return true; if(STANCE.low>1.02){ T.pend=true; STANCE.set(1); return true; } // nobody fires this lying behind it: he gets up on one knee first
    if(T.cool>0) return true; if(!T.use){ T.use=true; T.auto=false; if(P.rel>0) hold(); click(0,900,.16,.08); click(.16,1500,.24); } if(T.loaded){ T.req=true; } else { T.force=true; T.auto=false; } return true; }
  function away(){ if(!T.use) return; T.use=T.req=T.force=T.auto=false; T.cool=0; if(T.L>0){ let s=0; for(const q of CS) if(q<=T.L||q===C.toss&&T.L>=C.toss-.05) s=q; T.F=T.L; T.L=s; } click(.1,1100,.2,.07); }
  function nearest1(){ let d=99; for(const s of men) if(s.side&&live(s)&&s.st!=='flee'){ const e=Math.hypot(s.x-P.x,s.z-P.z); if(e<d) d=e; } return d; }
  // True while the machine gun must wait.
  function step(dt){ sync(); const st=STANCE,edge=keys.fire&&!T.f0; T.f0=keys.fire; if(P.q>0&&T.pend&&st.low<1.1){ T.pend=false; press(); } if(MELEE.on||P.run||CARRY.on) T.pend=false; if((T.nt-=dt)<0){ T.nt=.4; T.near=nearest1(); }
    if(T.use){ if(MELEE.on||P.run||st.n===2||CARRY.on) away(); else if(T.loaded&&T.up>.9&&T.ld<.1&&edge) T.req=true; else if(!T.loaded&&T.cool<=0&&(edge||keys.fire&&!T.force)||T.auto&&(T.near<7||keys.aim)) away(); }
    const u=T.use?1:0; T.up=clamp(T.up+Math.sign(u-T.up)*dt/(u?RAISE:.26),0,1); if(!u&&T.ld>0) T.ld=Math.max(0,T.ld-dt/.2);
    if(T.use){ T.cool-=dt; if(T.loaded){ T.ld=Math.max(0,T.ld-dt/LOWER); if(T.req){ if(T.up>=1&&T.ld<=0&&(T.wait+=dt)>.1){ T.wait=0; T.req=false; rocket(); } } else if(T.cool<=0&&!keys.aim&&T.ld<=0) away(); }
      else if(T.cool<=0){ if(P.q<=0||!keys.aim&&!T.force&&!T.auto) away(); else if(T.ld<1) T.ld=Math.min(1,T.ld+dt/LOWER); else load(dt); } }
    else { T.wait=0; const idle=!T.loaded&&P.q>0&&!keys.fire&&!keys.aim&&P.rel<=0&&!B.on&&!MELEE.on&&!CARRY.on&&!P.run&&P.mag>0&&T.near>14&&st.low<1.05&&!st.moving&&T.up<=0; T.idle=idle?(T.idle||0)+dt:0; if(T.idle>.9){ T.idle=0; T.use=T.auto=true; click(0,900,.1,.08); } }
    P.qcd=T.loaded?(T.use&&!T.req&&!keys.aim?.01:0):P.q>0?Math.max(.05,C.end-T.L+LOWER+RAISE):0; belt(dt); return T.use||T.up>.25; }
  function load(dt){ const t0=T.L,t1=T.L=Math.min(C.end,t0+dt),at=a=>has(a,t0,t1); if(at(C.cock[1])) click(0,2100,.24,.05); if(at(C.lock[1])) click(0,2600,.26); if(at(C.open[1]-.04)) click(0,1500,.3,.06); if(at(C.pull[0]+.04)) click(0,1100,.14,.14);
    if(at(C.toss-.05)){ gus.updateWorldMatrix(true,false); const s=Math.sin(P.yaw),c=Math.cos(P.yaw); drop(to.case,null,-c*1.1-s*.3,.3,s*1.1-c*.3,rnd(2,5),[.046,2100],2.4); } if(at(C.nose)) click(0,1500,.14,.04); if(at(C.in[1])){ click(0,900,.24,.08); } if(at(C.seat)) T.in=true;
    if(at(C.shut[1])){ click(0,1100,.34,.06); } if(at(C.tap)){ click(0,2100,.42); Snd.tone(0,.05,210,95,.16,'triangle'); camKick(0,0,.08); } if(t1>=C.end){ T.L=0; T.loaded=true; T.in=false; T.force=T.auto=false; } }
  function rocket(){ P.q--; T.loaded=false; T.in=false; T.L=0; T.cool=.42; P.hot=time; const A=aim(); gus.updateWorldMatrix(true,false); const mz=V(0,Y,.58).applyMatrix4(gus.matrixWorld),d=LN.arc(mz,A,150,4); shell(mz,d,150,4,5.6,{smoke:1,glow:1,gus:1,o0:mz.clone()}); Snd.boom(4,.55); T.kick=1; camKick(1.5,.25,.8); P.pitch+=.02; shake=Math.min(1,shake+.5); shock(P.x,P.z,35,.3,'blast'); muzzle.intensity=6; const ey=P.eyeH||K.eye;
    flashAt(mz.x+d.x*.5,mz.y+d.y*.5,mz.z+d.z*.5,1.5,.06,6); for(let i=0;i<14;i++) puff(mz.x+d.x*.3,mz.y+d.y*.3,mz.z+d.z*.3,d.x*rnd(2,13)+rnd(-1.6,1.6),d.y*rnd(2,8)+rnd(-.6,1.4),d.z*rnd(2,13)+rnd(-1.6,1.6),{c:i<4?[8,3.6,1]:[.55,.53,.5],s:rnd(.2,.5),gr:1.5,l:i<4?.09:rnd(.6,1.5),a:.42,k:3.4});
    // the blast goes out of the back as hard as the shell goes out of the front, and lifts the ground behind and beside you
    const bx=P.x-Math.sin(P.yaw)*1.2,bz=P.z-Math.cos(P.yaw)*1.2; for(let i=0;i<26;i++){ const v=rnd(6,30),s=rnd(-.3,.3),x=-Math.sin(P.yaw+s),z=-Math.cos(P.yaw+s); puff(bx,P.y+ey-.2,bz,x*v,rnd(-2,3),z*v,{c:i<5?[7,3,.8]:pick([DUST(),[.5,.48,.45]]),s:rnd(.4,.9),gr:2.6,l:i<5?.1:rnd(.9,2.4),a:.42,k:3}); } for(let i=0;i<20;i++){ const a=rnd(6.283),x=P.x+Math.cos(a)*1.1,z=P.z+Math.sin(a)*1.1; puff(x,H(x,z)+.15,z,Math.cos(a)*rnd(2,7),rnd(.2,1.1),Math.sin(a)*rnd(2,7),{c:DUST(),s:rnd(.3,.6),gr:1.5,l:rnd(.7,1.6),a:.3,k:3}); } OWN.behind(); }

  /* ---------- the tube in his hands ---------- */
  const U_=[-.17,-.15,-.85,.12,.75,-.7];
  const TL=[0,-.045,.13],FORE=[0,-.045,.135,0,0,0],GRIP=[-.004,-.02,-.118,0,0,0];
  const TR=[[0,...GRIP],[C.cock[0],-.078,.03,-.03,0,-.2,-1.2],[C.cock[1],-.078,.03,.045,0,-.2,-1.2],[C.lock[0],-.012,Y+.088,BR+.0,.2,.2,-1.7],[C.lock[1],-.012,Y+.088,BR+.045,.2,.2,-1.7],[C.open[0]+.04,-.1,Y+.03,BR-.03,.1,.2,-1.3],[C.open[0]+.17,-.045,Y+.11,BR-.035,.1,.2,-1.7],[C.open[1],.05,Y+.15,BR-.04,.1,.2,-2.1],
    [C.rim,-.03,Y-.0,BR-.03,.2,.5,-1.5],[C.pull[0],-.03,Y,BR-.02,.2,.5,-1.5],[C.pull[1],-.045,Y+.0,BR-.235,.2,.5,-1.5],[C.toss-.05,-.15,Y-.06,BR-.24,.2,.5,-1.4],[C.toss,-.2,Y-.12,BR-.2,.2,.4,-1.3],[C.pouch-.08,-.26,-.46,-.42,-.4,.2,-1],[C.pouch,-.26,-.46,-.42,-.4,.2,-1],[C.show,-.09,Y-.05,BR-.33,.1,.3,-1.4],[C.nose,-.035,Y-.02,BR-.31,.05,.3,-1.5],[C.in[1],-.035,Y-.02,BR-.03,.05,.3,-1.5],[C.seat,-.03,Y-.015,BR-.03,.05,.3,-1.5],
    [C.grab,.05,Y+.15,BR-.04,.1,.2,-2.1],[C.shut[0]+.12,-.045,Y+.11,BR-.035,.1,.2,-1.7],[C.shut[1],-.1,Y+.03,BR-.03,.1,.2,-1.3],[C.tap-.08,-.012,Y+.088,BR+.06,.2,.2,-1.7],[C.tap,-.012,Y+.088,BR+.005,.2,.2,-1.7],[C.end,...GRIP]];
  const open=t=>t<C.shut[0]?ease(C.open[0],C.open[1],t):1-((clamp(t,0,C.shut[1])-C.shut[0])/(C.shut[1]-C.shut[0]))**2,tr=[0,0,0,0,0,0];
  function tubePose(g,dt){ T.kick*=Math.exp(-dt*7); if(T.up<=0&&!T.use){ gus.visible=false; return; } const u=T.up,up=u*u*(3-2*u),a=P.ads,l=T.ld,d=l*l*(3-2*l),t=T.L,br=Math.sin(time*1.55)*.002; if(!MELEE.on){ const w=ease(0,.7,u); g.position.y-=w*.55; g.position.x+=w*.08; g.rotation.x-=w*.5; if(w>.97) g.visible=false; }
    gus.visible=up>.01; const k=T.kick,tap=bump(t,C.tap-.02,C.tap,C.tap+.02,C.tap+.12)+bump(t,C.shut[1]-.02,C.shut[1],C.shut[1]+.02,C.shut[1]+.12)+bump(t,C.in[1]-.03,C.in[1],C.in[1]+.02,C.in[1]+.14);
    const J=U_; gus.position.set(lerp(lerp(.3,lerp(.155,.118,a),up),J[0],d),lerp(lerp(-.62,-.15,up)+br,J[1],d),lerp(-.3+k*.1-(1-up)*.1,J[2],d)-tap*.008*d); gus.rotation.set((1-up)*-.75+k*.05+d*J[3],Math.PI+(1-up)*.5+d*J[4],(1-up)*.35+k*.03+d*J[5]);
    const op=d>0?clamp(open(t),0,1):t>C.open[1]&&t<C.shut[0]?1:0; to.ven.rotation.z=-3*op; to.strap.position.z=.03*(t<C.tap-.1?ease(...C.lock,t):1-ease(C.tap-.06,C.tap,t)); to.cock.position.z=-.03+.075*(T.loaded?1:ease(...C.cock,t));
    track(TR,T.loaded?0:t,tr); place(to.left,TL,FORE,1); place(to.right,CR,T.loaded||d<=0?GRIP:tr,1); if(!T.loaded&&d<1&&d>0) to.right.position.lerp(v2.set(GRIP[0]-CR[0],GRIP[1]-CR[1],GRIP[2]-CR[2]),1-d);
    const c=to.case,s=to.shell,z=BR-.004; c.visible=!T.loaded&&t<C.toss-.05; c.position.set(0,Y,z); c.rotation.set(0,0,0); if(t>C.pull[0]){ c.position.set(t<C.pull[1]?0:tr[0]+.045,t<C.pull[1]?Y:tr[1],tr[2]+.016); if(t>C.pull[1]) c.rotation.set(-(t-C.pull[1])*2,(t-C.pull[1])*2,0); if(Math.random()<dt*26){ v2.set(0,0,rnd(.0,.2)).applyMatrix4(c.matrixWorld); puff(v2.x,v2.y,v2.z,P.vx,.3,P.vz,{c:[.62,.61,.59],s:.04,gr:.25,l:rnd(.6,1.3),a:.22,k:1}); } }
    if(!T.loaded&&t>C.open[0]&&t<C.toss&&Math.random()<dt*12){ v2.set(0,Y,BR-.01).applyMatrix4(gus.matrixWorld); puff(v2.x,v2.y,v2.z,P.vx,.3,P.vz,{c:[.62,.61,.59],s:.05,gr:.3,l:1,a:.2,k:1}); }
    s.visible=T.loaded||t>C.pouch-.05&&P.q>0; s.rotation.set(0,0,0); if(!T.loaded&&t<C.seat){ const k2=ease(C.show,C.nose,t); s.position.set(lerp(tr[0]+.035,0,k2),lerp(tr[1]+.02,Y,k2),tr[2]+.026); s.rotation.set((1-k2)*-.35,(1-k2)*-.25,0); } else s.position.set(0,Y,z);
    MELEE.reach('tube',gus,to,1); }

  const clear=()=>{ B.p=null; if(gus) gus.visible=false; for(const d of left) d.m.visible=false; for(const l of lk) l.l=0; if(LINKS) LINKS.count=0; };
  return {dress,pose,step,press,reload,shot,fall:dt=>{ if(LINKS) fall(dt); },clear,B,T,E,C,hold,firing:()=>B.p===P&&T.use&&(T.req||T.cool>.1),down:()=>B.p===P&&T.use&&(T.ld>.1||!T.loaded&&T.cool<=0),steady:()=>B.p===P&&T.use,loaded:ready,get gus(){ return gus; }}; })();
