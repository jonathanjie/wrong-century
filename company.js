// The men who hold a company together: officer, standard bearer, musician, and the crews that serve the guns.
// Each is an ordinary soldier with s.key set. Losing one changes how his company behaves, whoever shoots him and with whatever.
//   std  the company wavers until somebody picks the standard up
//   off  slower to react, ragged ranks, less fire; a sergeant takes over after a while
//   mus  nobody passes the order on: the advance stops and starts, and men who ran are slow to come back
//   gun  the piece is quiet until a man from the line takes his place
// Everything works through fields the soldiers already have (nv, rcd, th, jx, jz), so the rest of the game need not know.
const KEY=(()=>{
  const SPOT=[[1.25,-.3],[-1.25,-.5],[.9,-1.6]]; // where a crew stands round its gun (x to its left, z towards the enemy)
  UNITS.crewman={n:'Gun crew',crew:1,hp:1,spd:3.3,atk:.22,def:.1,cd:1.2,r:.42,h:1.9,reach:1.7,dye:0,disc:.62,s:{...FR,kit:'cannon',weapon:null}};
  let C=[],list=[],down=[],tick=0,told=-9;
  const at=(g,x,z)=>[g.x+x*Math.cos(g.yaw)+z*Math.sin(g.yaw),g.z-x*Math.sin(g.yaw)+z*Math.cos(g.yaw)];
  const fit=s=>s&&live(s)&&s.st!=='flee';

  /* ---------- who they are ---------- */
  // Before the crowd is counted: every gun gets a crew of real men.
  function cast(){ for(const g of men.filter(s=>s.u==='cannon')){ g.crew=[]; g.nt=0; SPOT.forEach(([x,z],i)=>{ const[X,Z]=at(g,x,z),s=soldier('crewman',g.side,X,Z,g.yaw,g.w); s.hold=true; s.st=g.st==='wait'?'wait':g.st; man(s,g,i); men.push(s); }); } }
  function man(s,g,i){ s.gun=g; s.slot=i; s.key='gun'; s.fetch=null; g.crew=g.crew.filter(q=>q.slot!==i); g.crew.push(s); }
  // After the ranks are formed: companies of sixty to ninety men, side by side along the line.
  function muster(){ told=-9; C=[]; list=[]; down=[]; tick=0; const by=new Map(); for(const s of men){ s.com=null; if(s.key){ list.push(s); continue; } if(s.boss||s.u==='cannon'||s.d.h>4) continue; const k=s.g||s.w||'allies'; (by.get(k)||by.set(k,[]).get(k)).push(s); }
    for(const[k,L]of by){ const g=L[0].g,f=new Map(); if(g) g.files.forEach((q,i)=>q.forEach(s=>f.set(s,i))); const W=g?g.files.length:L.length,n=Math.max(1,Math.round(L.length/(L[0].d.h>2?30:80))),cut=Array.from({length:n},()=>[]); L.forEach((s,i)=>cut[Math.min(n-1,(g?f.get(s)||0:i)*n/W|0)].push(s));
      for(const all of cut){ if(all.length<6) continue; const c={all,n:all.length,side:all[0].side,u:all[0].u,cap:1,perm:0,picks:0,flag:null,off:null,std:null,mus:null,t0:-1e9,pace:1,look:style(all[0].u)}; C.push(c); for(const s of all) s.com=c;
        const spot=(row,t)=>{ let b=null,bd=1e9; const A=all.map(s=>f.get(s)??0),lo=Math.min(...A),hi=Math.max(...A); all.forEach((s,i)=>{ if(s.key) return; const d=Math.abs((g?f.get(s):i)-(g?lerp(lo,hi,t):t*all.length))+Math.abs((s.row||0)-row)*(s.off&&!row?-4:3); if(d<bd){ bd=d; b=s; } }); return b; };
        const deep=all.some(s=>s.row>0)?1:0; give(c,'std',spot(deep,.5)); give(c,'off',all.find(s=>s.off&&!s.key)||spot(0,.25)); if(c.n>11) give(c,'mus',spot(deep,.82)); } } }
  function give(c,k,s){ if(!s) return; s.key=k; s.disc=Math.min(1.1,s.disc*1.2); c[k]=s; if(!list.includes(s)) list.push(s); }

  /* ---------- what their loss does ---------- */
  // Called once for every soldier who falls. byP: you did it. quiet: and nobody knows from where (less than 1 for the men behind the first one a bullet meets).
  function fell(s,byP,quiet){ const c=s.com; if(c&&s.side&&byP&&K.hush) c.cap-=(quiet?.027*quiet:.015)*(1.45-s.disc)*clamp(80/c.n,.6,1.6); if(s.key) lose(s,byP); }
  function lose(s,byP){ const c=s.com,k=s.key,m=!K.hush?.3:byP?1.3:1; // a single aimed shot tells them it was meant; in a hail of fire it is one loss among many
    s.key=null; s.was_=k; if(byP&&s.side&&k!=='gun') stats.keys=(stats.keys||0)+1; if(byP&&s.side&&(K.hush||time-told>7)){ told=time; HUD.note('k_'+(k==='mus'?c.look.mus:k)); }
    if(k==='gun'){ const g=s.gun,all=!g.crew.some(q=>q!==s&&fit(q)); g.nt=Math.max(g.nt,all?rnd(48,64):rnd(20,28)); for(const q of g.crew) if(q!==s&&live(q)){ q.nv-=.16; q.flinch=.9; } if(s.side&&byP) for(const c of C) if(c.side){ const q=c.std||c.all.find(live); if(q&&(q.x-g.x)**2+(q.z-g.z)**2<8100) c.cap-=(all?.13:.045)*m; } return; } // the line leans on its guns, and sees them fall silent
    if(!c) return; c[k]=null; if(s.mark) s.mark=0;
    if(c.side&&byP) for(const q of men) if(!q.side&&live(q)) q.nv=Math.min(1,q.nv+(K.hush?.14:.1)*clamp(1.3-Math.hypot(q.x-s.x,q.z-s.z)/110,0,1)); // your own side sees it too
    if(k==='std'){ c.flag={x:s.x,z:s.z,t:0,yaw:s.yaw,side:Math.random()<.5?1:-1,c}; down.push(c.flag); c.wait=rnd(4,6)+c.picks*3.5; c.picks++; }
    else down.push({x:s.x+rnd(-.3,.3),z:s.z+rnd(-.3,.3),t:0,yaw:s.yaw+rnd(-1,1),kind:k==='mus'?c.look.mus:null,c});
    if(k==='off'){ c.perm+=.17*m; c.cap-=.19*m; c.offT=34; for(const q of c.all) if(q.jx!==undefined){ q.jx+=rnd(-.55,.55); q.jz+=rnd(-.6,.6); } }
    if(k==='mus'){ c.perm+=.05*m; c.cap-=.12*m; c.musT=time; }
    for(const q of c.all) if(live(q)) q.nv-=(k==='off'?.2:.14)*m*(1.3-q.disc)*clamp(1.2-Math.hypot(q.x-s.x,q.z-s.z)/60,.35,1); }
  function step(dt){ for(const f of down) f.t+=dt; if((tick-=dt)>0) return; const h=.3; tick+=h; if(tick<0) tick=0;
    for(const c of C){ if(!c.all.some(s=>s.st!=='wait')) continue; if(army[c.side].broke) continue;
      for(const k of['std','off','mus']){ const s=c[k]; if(s&&s.st==='flee') lose(s,false); } // he threw it away and ran
      if(c.flag&&!c.std){ c.wait-=h; const f=c.flag; if(f.by&&!(fit(f.by)&&f.by.fetch===f)) f.by=null; if(!f.by&&c.wait<0&&c.picks<5){ let b=null,bd=c.side?16:30; for(const s of c.all) if(inRank(s)&&!s.key&&!s.fetch){ const d=Math.hypot(s.x-f.x,s.z-f.z); if(d<bd){ bd=d; b=s; } } if(b){ f.by=b; b.fetch=f; } else c.wait=3; } }
      if(!c.side) continue;
      const cap=c.cap-(c.flag?(K.hush?.34:.1):0); c.cap=Math.min(1-c.perm,c.cap+.0022*h); c.pace=c.mus||!c.musT?1:(time-c.musT)%14<(time-c.musT<50?7:3.5)?0:.8; if(!c.off&&c.offT>0&&(c.offT-=h)<=0){ for(const q of c.all) if(q.jx!==undefined){ q.jx*=.35; q.jz*=.35; } }
      const slack=!c.off&&c.offT>0; if(cap>.95&&!slack&&c.pace===1) continue;
      for(const s of c.all){ if(!live(s)) continue; if(cap<.95) s.nv=Math.min(s.nv,Math.max(0,cap+(s.seed-.5)*.3)); if(slack){ s.rcd+=h*.5; s.th+=h*.3; } if(!c.mus&&c.musT&&(s.st==='flee'||s.st==='cower')) s.nv-=.018; } }
    for(const g of men){ if(g.u!=='cannon'||!g.crew||g.st==='wait'||!live(g)) continue; const on=g.crew.filter(s=>fit(s)&&s.st!=='cower'&&(s.x-g.x)**2+(s.z-g.z)**2<9).length; g.served=on; if(!on) g.rcd=Math.max(g.rcd,2.5); else if(on<3) g.rcd+=h*(3-on)*.3;
      if((g.nt-=h)<0&&g.crew.filter(fit).length<3){ g.nt=rnd(9,14); const slot=[0,1,2].find(i=>!g.crew.some(s=>s.slot===i&&fit(s))); let b=null,bd=55; for(const s of men) if(s.side===g.side&&!s.key&&!s.boss&&!s.gun&&s.d.h<2&&s.u!=='cannon'&&inRank(s)&&s.td>14&&!(s.rally>0)){ const d=Math.hypot(s.x-g.x,s.z-g.z); if(d<bd){ bd=d; b=s; } } if(b){ const r=b.g; if(r){ for(const f of r.files){ const i=f.indexOf(b); if(i>=0) f.splice(i,1); } r.all=r.all.filter(s=>s!==b); b.g=null; b.row=-1; b.off=b.via=b.look=null; } b.hold=true; man(b,g,slot); if(!list.includes(b)) list.push(b); } } } }
  // Bends what one man is about to do (facing SF, speed SV, both set by ranks.js): fetch the standard, serve the gun, wait for orders, look for the sniper.
  function steer(s,dt){ if(!s.side&&!s.fetch) return; if(!inRank(s)) return; const go=(x,z,v,near)=>{ const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz); if(d<near) return true; SF=Math.atan2(dx,dz); SV=v*clamp(d,.3,1); return false; };
    if(s.fetch){ const f=s.fetch; if(go(f.x,f.z,s.spd*1.15,.8)){ s.fetch=null; const c=f.c; if(c.flag===f){ c.flag=null; down=down.filter(q=>q!==f); give(c,'std',s); if(c.side) for(const q of c.all) if(live(q)) q.nv=Math.min(1,q.nv+.16); } } return; }
    if(s.gun){ if(s.td>6){ const[x,z]=at(s.gun,...SPOT[s.slot]); if(go(x,z,s.spd,.45)){ SV=0; SF=s.gun.yaw; } } return; }
    if(s.seek>time&&s.td>12&&s.go){ if(!go(s.go.x,s.go.z,s.spd*.75,2)) return; s.seek=0; s.peer=time+4; }
    if(s.hug>time&&s.td>6){ SV=0; s.flinch=Math.max(s.flinch||0,.46+.1*s.seed); return; }
    const c=s.com; if(c&&c.pace<1&&s.st==='adv'&&s.td>11) SV*=c.pace; }

  /* ---------- what they carry ---------- */
  // Banner patterns are drawn in white and shade, then dyed per company.
  const ANC=/hoplite|persian|immortal|parcher|legionary|phalangite|celt|african|cavalry/,GUNS=/russian|french|guard|cuirassier/;
  const DYE2={french:0xffffff,guard:0xffffff,cuirassier:0xffffff,russian:0x3f7d52,norman:0xb33a2c,knight:0x2f5f9a,narcher:0x4f7488,huscarl:0xd6a63a,english:0xc22f2b,longbow:0xc22f2b,manatarms:0x2746a0},CELL={french:2,guard:2,cuirassier:2,russian:3,norman:1,narcher:1,knight:1,huscarl:3,english:1,longbow:1,manatarms:3};
  function style(u){ const s=UNITS[u].s||{}; return {hang:ANC.test(u),mus:GUNS.test(u)||/persian|immortal|parcher/.test(u)?'drum':'horn',col:new THREE.Color(DYE2[u]??(s.sc||s.skirt||s.body||0xa03028)),cell:CELL[u]??0,sash:new THREE.Color(GUNS.test(u)?0xe0ae3a:ANC.test(u)?0xf0e6d0:0xe0b63c)}; }
  let M=null; const N=420,col=new THREE.Color(),mI=new THREE.Matrix4(),mB=new THREE.Matrix4(),mX=new THREE.Matrix4(),mY=new THREE.Matrix4(),p0=new THREE.Vector3(),eu=new THREE.Euler(0,0,0,'YXZ'),one=new THREE.Vector3(1,1,1),q0=new THREE.Quaternion();
  function build(){
    const c=document.createElement('canvas'); c.width=1024; c.height=256; const g=c.getContext('2d'); for(let k=0;k<4;k++){ const X=k*256; g.save(); g.beginPath(); g.rect(X,0,256,256); g.clip(); g.fillStyle='#fff'; g.fillRect(X,0,256,256); g.translate(X,0);
      if(k===0){ g.fillStyle='#d9b45c'; g.fillRect(0,0,256,22); g.fillRect(0,234,256,22); g.strokeStyle='#d9b45c'; g.lineWidth=9; g.beginPath(); g.arc(128,128,58,0,7); g.stroke(); g.fillStyle='#e6c878'; for(let i=0;i<8;i++){ g.save(); g.translate(128,128); g.rotate(i*Math.PI/4); g.beginPath(); g.moveTo(-9,-16); g.lineTo(0,-50); g.lineTo(9,-16); g.fill(); g.restore(); } }
      if(k===1){ g.fillStyle='#efd9a4'; g.fillRect(100,0,56,256); g.fillRect(0,100,256,56); g.strokeStyle='#d9b45c'; g.lineWidth=12; g.strokeRect(6,6,244,244); }
      if(k===2){ g.fillStyle='#24386e'; g.fillRect(0,0,86,256); g.fillStyle='#ece4d2'; g.fillRect(86,0,85,256); g.fillStyle='#a1282c'; g.fillRect(171,0,85,256); g.strokeStyle='#d2aa4e'; g.lineWidth=14; g.strokeRect(7,7,242,242); g.fillStyle='#c79d43'; g.beginPath(); g.arc(128,128,30,0,7); g.fill(); }
      if(k===3){ g.fillStyle='#d9b45c'; g.beginPath(); g.moveTo(0,0); g.lineTo(44,0); g.lineTo(256,212); g.lineTo(256,256); g.lineTo(212,256); g.lineTo(0,44); g.fill(); g.beginPath(); g.moveTo(256,0); g.lineTo(256,44); g.lineTo(44,256); g.lineTo(0,256); g.lineTo(0,212); g.lineTo(212,0); g.fill(); g.fillStyle='#efd9a4'; g.beginPath(); g.arc(128,128,40,0,7); g.fill(); }
      for(let i=0;i<256;i+=3){ g.fillStyle=`rgba(40,25,15,${.03+.05*Math.random()})`; g.fillRect(0,i,256,1); g.fillRect(i,0,1,256); } for(let i=0;i<14;i++){ const x=rnd(256),y=rnd(256),r=rnd(15,60),q=g.createRadialGradient(x,y,0,x,y,r); q.addColorStop(0,'rgba(60,42,24,.2)'); q.addColorStop(1,'rgba(60,42,24,0)'); g.fillStyle=q; g.fillRect(0,0,256,256); } g.restore(); }
    const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=AN;
    // the standard: a side banner on a tall staff, or a Roman one hanging from a crossbar. The origin is where the hand holds it.
    const staff=hang=>{ const b=new Build(1); b.part=9; b.cyl(.016,.018,3.3,WOOD,0,.75,0,{seg:8,part:9}); if(hang){ b.cyl(.011,.011,.74,WOOD,0,2.12,.02,{rz:1.5708,seg:6,part:9}); b.cyl(.1,.1,.02,0xe0b63c,0,2.3,.0,{rx:1.5708,seg:14,part:9,m:2}); b.cyl(.06,.06,.03,0xe0b63c,0,1.28,.0,{rx:1.5708,seg:14,part:9,m:2}); for(const d of[1,-1]) b.bone([d*.01,2.4,0],[d*.17,2.53,0],.02,.008,0xe0b63c,{part:9,m:2}); b.sph(.035,0xe0b63c,0,2.45,0,{part:9,m:2}); } else { b.cyl(0,.03,.2,STEEL,0,2.48,0,{raw:4,s:[1,1,.5],part:9}); b.sph(.03,0xe0b63c,0,2.38,0,{part:9,m:2}); } return b.done(); };
    const cloth=hang=>{ const w=hang?.66:1.25,h=hang?.8:.95,G=new THREE.PlaneGeometry(w,h,hang?5:12,hang?7:5),P=G.attributes.position,fr=new Float32Array(P.count); for(let i=0;i<P.count;i++){ const x=P.getX(i),y=P.getY(i); if(hang){ fr[i]=(.5-y/h)*.6; P.setXYZ(i,x,2.1-h/2+y,.035); } else { const u=x/w+.5; fr[i]=u; P.setXYZ(i,0,1.83+y-u*u*.12,-u*w); } } G.setAttribute('aF',new THREE.BufferAttribute(fr,1)); G.setAttribute('aCell',new THREE.InstancedBufferAttribute(new Float32Array(N),1)); return G; };
    const flagM=new THREE.MeshStandardMaterial({map:t,side:2,roughness:.92,envMapIntensity:.7}); flagM.onBeforeCompile=s=>{ s.uniforms.uT=U.t; s.vertexShader='attribute float aF; attribute float aCell; uniform float uT; varying float vFs;\n'+s.vertexShader.replace('#include <uv_vertex>','vUv=vec2((uv.x*.98+.01+aCell)*.25,uv.y);').replace('#include <begin_vertex>',`vec3 transformed=position; { float ph=instanceMatrix[3][0]*.7+instanceMatrix[3][2]*.5,a=uT*5.2+ph,live=step(.5,instanceMatrix[1][1]); float w=sin(a-aF*6.5)*.5+sin(a*1.73-aF*10.)*.25+sin(a*.37)*.35; vec3 n=abs(position.x)<1e-4?vec3(1.,0.,0.):vec3(0.,0.,1.); transformed+=n*w*aF*.2*mix(.25,1.,live); vFs=cos(a-aF*6.5)*aF*live; }`); s.fragmentShader='varying float vFs;\n'+s.fragmentShader.replace('#include <color_fragment>',`{ vec3 q=diffuseColor.rgb; float w=max(q.r,max(q.g,q.b)),m=smoothstep(.34,.14,(w-min(q.r,min(q.g,q.b)))/max(w,.01)); // only plain cloth takes the dye\n diffuseColor.rgb*=mix(vec3(1.),vColor,m)*(.86+.2*vFs); }`); }; flagM.customProgramCacheKey=()=>'banner';
    // drum at the hip and horn round the body, modelled where a man at rest would wear them
    const drum=(()=>{ const b=new Build(1),o={part:9}; b.cyl(.165,.165,.25,0xb08a3c,.04,.93,.27,{...o,seg:18,m:2,rx:.22}); for(const y of[1.055,.81]) b.cyl(.176,.176,.032,0x8f2b22,.04,y,.27+(y-.93)*.22,{...o,seg:18,m:3,rx:.22}); b.cyl(.158,.158,.008,0xe8dcc0,.04,1.073,.303,{...o,seg:18,m:3,rx:.22}); for(let i=0;i<8;i++){ const a=i/8*6.283; b.cyl(.004,.004,.22,0xe8dcc0,.04+Math.sin(a)*.172,.93,.27+Math.cos(a)*.172,{...o,m:0,seg:4,rx:.22,rz:i%2?.25:-.25}); } b.bone([.15,1.43,-.02],[-.1,1.02,.16],.014,.014,0xe8dcc0,o); b.bone([-.2,1.13,.26],[.02,1.09,.3],.007,.005,WOOD,o); return b.done(); })();
    const horn=(()=>{ const b=new Build(1),G=new THREE.TorusGeometry(.5,.022,7,26,4.4),P=G.attributes.position; for(let i=0;i<P.count;i++){ const a=Math.atan2(P.getY(i),P.getX(i)),u=((a+6.283)%6.283)/4.4,r=Math.hypot(P.getX(i),P.getY(i))-.5,k=.55+u*u*1.5; P.setXYZ(i,Math.cos(a)*(.5+r*k),Math.sin(a)*(.5+r*k),P.getZ(i)*k); } G.computeVertexNormals(); G.rotateZ(1.1); G.rotateY(1.5708-.35); b.add(G,0xb8893a,-.16,1.42,.1,{part:9,m:2}); b.bone([-.2,1.9,-.28],[-.1,1.1,.5],.012,.012,WOOD,{part:9}); return b.done(); })();
    // an officer's sash and plume
    const sash=(()=>{ const b=new Build(1),G=new THREE.TorusGeometry(1,.055,4,30),P=G.attributes.position; for(let i=0;i<P.count;i++){ const a=Math.atan2(P.getY(i),P.getX(i)),r=Math.hypot(P.getX(i),P.getY(i))-1,x=Math.cos(a)*(.222+r*.3),z=Math.sin(a)*(.192+r*.3); P.setXYZ(i,x,1.235+Math.cos(a)*.215+P.getZ(i)*.9,z+.02); } G.computeVertexNormals(); b.add(G,0xffffff,0,0,0,{part:9}); return b.done(); })();
    const plume=(()=>{ const b=new Build(1); for(let i=0;i<15;i++){ const a=i*2.4,r=.012+.022*(i%4)/3; b.bone([Math.sin(a)*.012,1.8,-.01],[Math.sin(a)*r*2,2.02+.13*(1-(i%4)/4),-.03-.05*(i%3)+Math.cos(a)*r],.014,.004,0xffffff,{part:9,seg:4}); } return b.done(); })();
    const mk=(g,m,shade=true)=>{ const i=new THREE.InstancedMesh(g,m,N); i.count=0; i.frustumCulled=false; i.castShadow=shade; i.receiveShadow=true; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(i); return i; },mm=machineMat(),dyeM=new THREE.MeshStandardMaterial({roughness:.85,envMapIntensity:.7});
    M={p0:mk(staff(0),mm),p1:mk(staff(1),mm),c0:mk(cloth(0),flagM),c1:mk(cloth(1),flagM),drum:mk(drum,mm),horn:mk(horn,mm),sash:mk(sash,dyeM,false),plume:mk(plume,dyeM,false)}; for(const k of['c0','c1','sash','plume']) M[k].setColorAt(0,col.set(1,1,1)); }
  const put=(m,x,c,cell)=>{ if(m.count>=N) return; const i=m.count++; m.setMatrixAt(i,x); if(c) m.setColorAt(i,c); if(cell!==undefined) m.geometry.attributes.aCell.array[i]=cell; };
  const bone=(r,b)=>{ const D=RAG.data,o=(r*RAG.NB*3+b*3)*4; return mB.set(D[o],D[o+1],D[o+2],D[o+3],D[o+4],D[o+5],D[o+6],D[o+7],D[o+8],D[o+9],D[o+10],D[o+11],0,0,0,1); };
  const hide=(r,b)=>{ const o=(r*RAG.NB*3+b*3)*4; RAG.data.fill(0,o,o+12); };
  function begin(){ if(!M) build(); for(const k in M) M[k].count=0; }
  // Called from crowdDraw for each key man on screen: row r holds his pose, a[o..] his place in the world.
  function dress(s,r,a,o){ if(s.st==='dead'||s.st==='hurt'||s.key==='gun') return; const c=s.com,L=c&&c.look; if(!L) return; mI.fromArray(a,o); const K0=r>=0?ANIM.kit(s.u):null,oy=K0?.oy||(s.d.h>2?HORSE.back-.86:0);
    if(s.key==='std'){ if(K0){ mX.multiplyMatrices(mI,bone(r,11)); p0.set(...K0.g).applyMatrix4(mX); hide(r,11); } else p0.set(-.28,1.1+oy,.3).applyMatrix4(mI); eu.set((s.st==='cower'?.5:.07)+.05*Math.sin(time*2.3+s.seed*20)+Math.min(.12,Math.abs(s.sp)*.03),s.yaw,.05*Math.sin(time*1.7+s.seed*9)); mX.compose(p0,q0.setFromEuler(eu),one); const k=L.hang?'1':'0'; put(M['p'+k],mX); put(M['c'+k],mX,L.col,L.cell); }
    else if(s.key==='mus'){ if(r>=0){ hide(r,11); if(L.mus==='drum') hide(r,12); mX.multiplyMatrices(mI,bone(r,L.mus==='drum'?0:1)); } else mX.copy(mI); if(oy) mX.multiply(mY.makeTranslation(0,oy,0)); put(M[L.mus],mX); }
    else if(s.key==='off'){ for(const[k,b]of[['sash',1],['plume',2]]){ if(r>=0) mX.multiplyMatrices(mI,bone(r,b)); else mX.copy(mI); if(oy) mX.multiply(mY.makeTranslation(0,oy,0)); put(M[k],mX,k==='sash'?L.sash:L.col); } } }
  function end(){ for(const f of down){ const k=Math.min(1,f.t/.95),e=k*k*(1.02+.0)*1.5,L=f.c.look; if(f.kind){ eu.set(1.35*k,f.yaw,.3); mX.compose(p0.set(f.x,drawnH(f.x,f.z)+lerp(.0,f.kind==='drum'?-.1:-.05,k),f.z),q0.setFromEuler(eu),one); mX.multiply(mY.makeTranslation(0,-(f.kind==='drum'?.93:1.3)*k,f.kind==='drum'?-.27*k:0)); put(M[f.kind],mX); continue; } if(f.kind===null) continue;
      const gy=H(f.x,f.z); eu.set(L.hang?e*f.side:0,f.yaw,L.hang?0:e*f.side,'YXZ'); mX.compose(p0.set(f.x,gy+lerp(1.05,.07,k),f.z),q0.setFromEuler(eu),one); const h=L.hang?'1':'0'; put(M['p'+h],mX); put(M['c'+h],mX,L.col,L.cell); }
    for(const k in M){ const m=M[k]; m.visible=m.count>0; if(!m.count) continue; m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; const q=m.geometry.attributes.aCell; if(q) q.needsUpdate=true; } }
  return {cast,muster,fell,step,steer,begin,dress,end,fit,get companies(){ return C; },get list(){ return list; },get down(){ return down; }}; })();
