// The men who hold a company together: its officers, the man with the colours, its musician.
// Each is an ordinary soldier with s.key set; the officers in the front rank and the men with the colours are there anyway (army.js, horde.js).
//   std  the company wavers until somebody picks the colours up
//   off  slower to load, ragged ranks; a sergeant takes over after a while
//   mus  nobody passes the order on: the advance stops and starts, and men who ran are slow to come back
// Against the sniper each of them counts for much. In a hail of fire he is one loss among many, and only the men beside him mind.
// The crews of the guns are in crew.js; a gun the sniper silences shakes the whole line near it.
const KEY=(()=>{
  let C=[],list=[],down=[],tick=0,told=-9;
  const fit=s=>!!s&&live(s)&&s.st!=='flee',flagman=s=>!!s.std||s.d.s?.weapon==='flagpike';

  /* ---------- who they are ---------- */
  // After the army is drawn up: everybody belongs to the colours nearest to him in the ranks, about seventy men to each.
  function muster(){ told=-9; C=[]; list=[]; down=[]; tick=0; HORDE.bearers(); if(!M) build();
    for(const g of GR){ if(g.all.length<12) continue; const S=g.all.filter(flagman),cut=new Map(S.length?S.map(f=>[f,[]]):[[null,[]]]); for(const s of g.all){ let b=null,bd=1e9; for(const f of S){ const d=(s.col-f.col)**2+(s.row-f.row)**2*1.2; if(d<bd){ bd=d; b=f; } } cut.get(b).push(s); }
      for(const[f,all] of cut){ const u=UNITS[g.u].of||g.u,c={g,all,n:all.length,side:g.side,cap:1,perm:0,picks:0,flag:null,std:null,mus:null,off:[],offN:1,offT:0,musT:0,wait:0,look:style(u)}; C.push(c); for(const s of all) s.com=c; if(f) give(c,'std',f);
        const row=r=>all.filter(s=>s.row===r&&!s.key&&!flagman(s)).sort((a,b)=>a.col-b.col),lead=all.filter(s=>s.off&&!s.key); if(!lead.length&&all.length>11){ const L=row(0); if(L.length) lead.push(L[L.length>>2]); } for(const s of lead) give(c,'off',s); c.offN=Math.max(1,lead.length);
        if(all.length>24&&c.look.mus){ const L=row(1); if(L.length) give(c,'mus',L[Math.min(L.length-1,L.length*.82|0)]); } } } }
  function give(c,k,s){ s.key=k; s.com=c; if(k==='off') c.off.push(s); else c[k]=s; if(!list.includes(s)) list.push(s); }

  /* ---------- what their loss does ---------- */
  // Called once for every soldier who falls. byP: you did it. quiet: and nobody knows from where (less than 1 for the men behind the first one a bullet meets).
  function fell(s,byP,quiet){ if(s.gc){ gunner(s,byP); return; } const c=s.com; if(c&&s.side&&byP&&K.hush) c.cap-=(quiet?W.man*quiet:W.seen)*(1.45-s.disc)*clamp(80/c.n,.6,1.6); if(s.key) lose(s,byP); }
  const W={man:.027,seen:.015,off:.19,mus:.12,std:.34,gun:.045,silent:.13,scare:.05}; // how much of a company's nerve each is worth
  const sink=(c,v)=>{ c.cap-=v; };
  // The line leans on its guns, and sees them fall silent.
  function gunner(s,byP){ const g=s.gc,all=CREW.serving(g)<=1; if(!s.side||!byP||!K.hush) return; if(all){ stats.keys=(stats.keys||0)+1; told=time; HUD.note('k_gun'); } for(const c of C) if(c.side&&c.g.on&&(c.g.x-g.x)**2+(c.g.z-g.z)**2<8100) sink(c,(all?W.silent:W.gun)*1.3); }
  function lose(s,byP){ const c=s.com,k=s.key,you=byP&&s.side; s.key=null; s.was_=k; if(s.mark) s.mark=0; if(!c) return; const m=!K.hush?.12:you?1.3:.3; // a single aimed shot tells them it was meant
    if(you){ stats.keys=(stats.keys||0)+1; if(K.hush){ told=time; HUD.note('k_'+(k==='mus'?c.look.mus:k)); } }
    if(k==='std'){ c.std=null; c.flag={c,from:s,t:0,by:null,x:s.x,z:s.z}; c.wait=rnd(4,6)+c.picks*3.5; c.picks++; }
    else if(k==='off'){ c.off=c.off.filter(q=>q!==s); c.perm+=.17*m/c.offN; sink(c,W.off*m/c.offN); if(!c.off.length) c.offT=34*Math.min(1,m); if(K.hush) for(const q of c.all) if(q.jx!==undefined){ q.jx+=rnd(-.4,.4)*m/c.offN; q.jz+=rnd(-.45,.45)*m/c.offN; } }
    else { c.mus=null; c.perm+=.05*m; sink(c,W.mus*m); c.musT=time; if(c.look.mus) down.push({x:s.x+rnd(-.3,.3),z:s.z+rnd(-.3,.3),t:0,yaw:s.yaw+rnd(-1,1),kind:c.look.body}); }
    if(you&&K.hush){ if(c.g.on) c.g.scare=Math.min(.3,c.g.scare+W.scare*(k==='mus'?.5:1)*(1.3-c.g.d.disc)); for(const q of men) if(!q.side&&live(q)) q.nv=Math.min(1,q.nv+.14*clamp(1.3-Math.hypot(q.x-s.x,q.z-s.z)/110,0,1)); } // your own side sees it too
    for(const q of c.all) if(live(q)) q.nv-=(k==='off'?.2:.14)*m*(1.3-q.disc)*clamp(1.2-Math.hypot(q.x-s.x,q.z-s.z)/60,.35,1); }
  // The colours go from hand to hand. Painted ones belong to the figure of the man who carries them, so the two change places.
  function hand(a,b){ if(a.std){ a.std=0; a.stdT=undefined; b.std=1; } else { const u=a.u,d=a.d; a.u=b.u; a.d=b.d; b.u=u; b.d=d; } }
  function step(dt){ for(const f of down) f.t+=dt; for(const c of C){ const f=c.flag,s=f&&f.got; if(!s) continue; f.got=null; if(fit(s)) take(f,s); }
    if((tick-=dt)>0) return; const h=.3; tick+=h; if(tick<0) tick=0;
    for(const c of C){ const g=c.g; if(!g.on||army[c.side].broke) continue;
      for(const s of[c.std,c.mus,...c.off]) if(s&&s.st==='flee') lose(s,false); // he ran
      if(c.flag&&!c.std){ c.wait-=h; const f=c.flag,a=f.from; if(f.by&&!(fit(f.by)&&f.by.fetch===f)) f.by=null; if(!f.by&&c.wait<0&&c.picks<5){ let b=null,bd=c.side?16:30; if(a.st!=='gone'&&flagman(a)){ f.x=a.rag>=0?a.ax:a.x; f.z=a.rag>=0?a.az:a.z; for(const s of c.all) if(inRank(s)&&!s.key&&!s.fetch){ const d=Math.hypot(s.x-f.x,s.z-f.z); if(d<bd){ bd=d; b=s; } } } if(!b) c.wait=3; else if(live(a)) take(f,b); else { f.by=b; b.fetch=f; } } }
      if(!c.side||!K.hush) continue;
      // nobody to beat the step or sound the call
      if(!c.mus&&c.musT&&g.near>20&&!(g.pause>0)&&time>(c.halt||c.musT+1)){ g.pause=rnd(2.5,5)*Math.min(1,c.n/g.left*1.5); c.halt=time+rnd(11,16); }
      const cap=c.cap-(c.flag?W.std:0); c.cap=Math.min(1-c.perm,c.cap+.0022*h); if(!c.off.length&&c.offT>0&&(c.offT-=h)<=0){ for(const q of c.all) if(q.jx!==undefined){ q.jx*=.35; q.jz*=.35; } }
      const slack=!c.off.length&&c.offT>0; if(cap>.95&&!slack) continue;
      for(const s of c.all){ if(!live(s)) continue; if(cap<.95) s.nv=Math.min(s.nv,Math.max(0,cap+(s.seed-.5)*.3)); if(slack){ s.rcd+=h*.5; s.th+=h*.3; } if(!c.mus&&c.musT&&(s.st==='flee'||s.st==='cower')) s.nv-=.018; } } }
  function take(f,s){ s.fetch=null; const c=f.c; if(c.flag!==f) return; c.flag=null; hand(f.from,s); give(c,'std',s); if(c.side) for(const q of c.all) if(live(q)) q.nv=Math.min(1,q.nv+(K.hush?.16:.02)); } // never more than the loss took (lose): for the louder kits both are small
  // Where a man goes who has something else on his mind than his place in the ranks: fetch the colours, look for the sniper, hug the ground. Null if nothing.
  const to={x:0,z:0,v:0}; function errand(s){ if(!inRank(s)) return null; const go=(x,z,v,near)=>{ const d=Math.hypot(x-s.x,z-s.z); if(d<near) return false; to.x=x; to.z=z; to.v=v*clamp(d,.3,1); return true; };
    if(s.fetch){ if(go(s.fetch.x,s.fetch.z,s.spd*1.15,.9)) return to; s.fetch.got=s; return null; } // the change of hands waits for step(): it may swap what kind of soldier he is, and he is in the middle of his own step now
    if(!s.side) return null; if(s.seek>time&&s.td>12&&s.go){ if(go(s.go.x,s.go.z,s.spd*.75,2)) return to; s.seek=0; s.peer=time+4; }
    if(s.hug>time&&s.td>6){ to.x=s.x; to.z=s.z; to.v=0; s.flinch=Math.max(s.flinch||0,.46+.1*s.seed); return to; } return null; }
  // Near you: bends facing SF and speed SV, both set by ranks.js. Far off: gives speed and facing to stepFar in army.js.
  function steer(s){ if(!s.fetch&&!(s.seek>time)&&!(s.hug>time)) return; const e=errand(s); if(!e) return; SV=e.v; if(e.v) SF=Math.atan2(e.x-s.x,e.z-s.z); }
  const bend=s=>s.fetch||s.seek>time||s.hug>time?errand(s):null;

  /* ---------- what they carry ---------- */
  const ANC=/hoplite|persian|immortal|parcher|legionary|phalangite|celt|african|cavalry|numidian/,GUNS=/russian|french|guard|cuirassier|redcoat|grenadier|lightinf|colonist|union|irish|zouave|confed/,
    TURK=/janissary|janbow|azab|anatolian|irregular|sipahi/,QUIET=/satsuma|police|genoese|byzantine|crossbow|cossack/; // no instrument where we have none that belongs to them
  // What sounds the calls: the great curved horn of the legions, a cow's horn in the eleventh century, otherwise a long straight trumpet.
  const BLOW=u=>/legionary/.test(u)?'cornu':/norman|narcher|huscarl/.test(u)?'oxhorn':'trumpet';
  const PLUME={french:0xa1282c,guard:0xa1282c,cuirassier:0xa1282c,russian:0x1c1a1a,norman:0xb33a2c,knight:0x2f5f9a,narcher:0x4f7488,huscarl:0xd6a63a,english:0xc22f2b,longbow:0xc22f2b,manatarms:0x2746a0,hoplite:0x9c1f1a,legionary:0x9c1f1a};
  function style(u){ const mod=GUNS.test(u)||/imperial|satsuma|police/.test(u); const mus=QUIET.test(u)?null:u==='imperial'?'bugle':GUNS.test(u)||TURK.test(u)?'drum':'horn'; return {mus,body:mus==='horn'?BLOW(u):mus,plume:mod&&!PLUME[u]||TURK.test(u)?null:new THREE.Color(PLUME[u]??0xa03028),sash:new THREE.Color(u==='imperial'||/satsuma|police/.test(u)?0xe9e2d0:/union|irish|zouave|confed|redcoat|grenadier|lightinf/.test(u)?0x8a1c22:GUNS.test(u)?0xe0ae3a:ANC.test(u)?0xf0e6d0:0xe0b63c)}; }
  let M=null; const N=260,mI=new THREE.Matrix4(),mB=new THREE.Matrix4(),mX=new THREE.Matrix4(),mY=new THREE.Matrix4(),p0=new THREE.Vector3(),eu=new THREE.Euler(0,0,0,'YXZ'),one=new THREE.Vector3(1,1,1),q0=new THREE.Quaternion();
  // Modelled where a man at rest would wear them.
  function build(){
    const drum=(()=>{ const b=new Build(1),o={part:9}; b.cyl(.165,.165,.25,0xb08a3c,.04,.93,.27,{...o,seg:18,m:2,rx:.22}); for(const y of[1.055,.81]) b.cyl(.176,.176,.032,0x8f2b22,.04,y,.27+(y-.93)*.22,{...o,seg:18,m:3,rx:.22}); b.cyl(.158,.158,.008,0xe8dcc0,.04,1.073,.303,{...o,seg:18,m:3,rx:.22}); for(let i=0;i<8;i++){ const a=i/8*6.283; b.cyl(.004,.004,.22,0xe8dcc0,.04+Math.sin(a)*.172,.93,.27+Math.cos(a)*.172,{...o,m:0,seg:4,rx:.22,rz:i%2?.25:-.25}); } b.bone([.15,1.43,-.02],[-.1,1.02,.16],.014,.014,0xe8dcc0,o); b.bone([-.2,1.13,.26],[.02,1.09,.3],.007,.005,WOOD,o); return b.done(); })();
    const cornu=(()=>{ const b=new Build(1),G=new THREE.TorusGeometry(.5,.022,7,26,4.4),P=G.attributes.position; for(let i=0;i<P.count;i++){ const a=Math.atan2(P.getY(i),P.getX(i)),u=((a+6.283)%6.283)/4.4,r=Math.hypot(P.getX(i),P.getY(i))-.5,k=.55+u*u*1.5; P.setXYZ(i,Math.cos(a)*(.5+r*k),Math.sin(a)*(.5+r*k),P.getZ(i)*k); } G.computeVertexNormals(); G.rotateZ(1.1); G.rotateY(1.5708-.35); b.add(G,0xb8893a,-.16,1.42,.1,{part:9,m:2}); b.bone([-.2,1.9,-.28],[-.1,1.1,.5],.012,.012,WOOD,{part:9}); return b.done(); })();
    const trumpet=(()=>{ const b=new Build(1),o={part:9,m:2},c=0xb8893a; b.bone([-.2,.98,.23],[.22,1.6,.2],.0085,.011,c,o); b.bone([.22,1.6,.2],[.285,1.696,.195],.011,.042,c,o); b.bone([-.2,.98,.23],[-.208,.968,.231],.013,.013,c,o); b.bone([-.1,1.13,.226],[-.085,1.152,.224],.015,.015,0x8f2b22,{part:9}); return b.done(); })();
    const oxhorn=(()=>{ const b=new Build(1),o={part:9,m:0},at=t=>{ const a=-1.9+2.3*t; return [.03+.19*Math.cos(a)+.05,1.1+.17*Math.sin(a),.235-.03*t]; }; for(let i=0;i<9;i++) b.bone(at(i/9),at((i+1)/9),.008+.0036*i,.0116+.0036*i,i<1||i>7?0x8a6a34:i<4?0x4a3d2c:0xcdbb92,o); b.bone([-.14,1.45,.03],at(.1),.008,.008,0x4a2f1c,o); b.bone([.16,1.43,.02],at(.92),.008,.008,0x4a2f1c,o); return b.done(); })();
    const bugle=(()=>{ const b=new Build(1),o={part:9,m:2},c=0xb8893a; b.add(new THREE.TorusGeometry(.055,.011,6,18).scale(1,1.9,1),c,.0,1.16,.25,{...o,ry:.5}); b.cyl(.012,.05,.16,c,.06,1.07,.28,{...o,seg:12,rx:.5}); b.cyl(.009,.009,.1,c,-.05,1.28,.24,{...o,seg:8}); b.bone([.15,1.43,-.02],[-.05,1.2,.22],.008,.008,0x8f2b22,{part:9}); return b.done(); })();
    const sash=(()=>{ const b=new Build(1),G=new THREE.TorusGeometry(1,.055,4,30),P=G.attributes.position; for(let i=0;i<P.count;i++){ const a=Math.atan2(P.getY(i),P.getX(i)),r=Math.hypot(P.getX(i),P.getY(i))-1,x=Math.cos(a)*(.222+r*.3),z=Math.sin(a)*(.192+r*.3); P.setXYZ(i,x,1.235+Math.cos(a)*.215+P.getZ(i)*.9,z+.02); } G.computeVertexNormals(); b.add(G,0xffffff,0,0,0,{part:9}); return b.done(); })();
    const plume=(()=>{ const b=new Build(1); for(let i=0;i<15;i++){ const a=i*2.4,r=.012+.022*(i%4)/3; b.bone([Math.sin(a)*.012,1.8,-.01],[Math.sin(a)*r*2,2.02+.13*(1-(i%4)/4),-.03-.05*(i%3)+Math.cos(a)*r],.014,.004,0xffffff,{part:9,seg:4}); } return b.done(); })();
    const mk=(g,m,shade=true)=>{ const i=new THREE.InstancedMesh(g,m,N); i.count=0; i.frustumCulled=false; i.castShadow=shade; i.receiveShadow=true; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(i); return i; },mm=machineMat(),dyeM=new THREE.MeshStandardMaterial({roughness:.85,envMapIntensity:.7});
    M={drum:mk(drum,mm),cornu:mk(cornu,mm),trumpet:mk(trumpet,mm),oxhorn:mk(oxhorn,mm),bugle:mk(bugle,mm),sash:mk(sash,dyeM,false),plume:mk(plume,dyeM,false)}; for(const k of['sash','plume']) M[k].setColorAt(0,new THREE.Color(1,1,1)); }
  const put=(m,x,c)=>{ if(m.count>=N) return; const i=m.count++; m.setMatrixAt(i,x); if(c) m.setColorAt(i,c); };
  const bone=(r,b)=>{ const D=RAG.data,o=(r*RAG.NB*3+b*3)*4; return mB.set(D[o],D[o+1],D[o+2],D[o+3],D[o+4],D[o+5],D[o+6],D[o+7],D[o+8],D[o+9],D[o+10],D[o+11],0,0,0,1); };
  const stow=(r,b)=>{ const o=(r*RAG.NB*3+b*3)*4; RAG.data.fill(0,o,o+12); }; // both his hands are for the instrument: weapon and shield away
  // Called from horde.js for every picture: begin, then dress for each of them in view once he has his pose, then end.
  // m: where he stands (sixteen numbers, CROWD.matrix); r: the row of his pose, or -1.
  let far2=0; const reach=s=>(s.x-camera.position.x)**2+(s.z-camera.position.z)**2<far2; // how far such small things can be made out
  function begin(){ if(!M) build(); for(const k in M) M[k].count=0; const z=SNIPER.zoom(); far2=Math.min(260,(gfx==='low'?34:60)*(z>1?z:Math.max(1,.7/Math.tan(camera.fov*Math.PI/360))))**2; }
  function dress(s,r,m){ if(s.key==='std'||s.st==='hurt'||!live(s)||s.dLv>3||!reach(s)) return; const L=s.com.look,oy=s.d.h>2?HORSE.back-.86:0; mI.fromArray(m); const on=b=>{ if(r>=0) mX.multiplyMatrices(mI,bone(r,b)); else mX.copy(mI); if(oy) mX.multiply(mY.makeTranslation(0,oy,0)); return mX; };
    if(s.key==='mus'){ put(M[L.body],on(L.mus==='drum'?0:1)); if(ANIM.own(s,r)){ stow(r,11); if(L.mus==='drum') stow(r,12); } }
    else { put(M.sash,on(1),L.sash); if(L.plume) put(M.plume,on(2),L.plume); } }
  function end(){ for(const f of down){ if(!reach(f)) continue; const k=Math.min(1,f.t/.95),d=f.kind==='drum'; eu.set(1.35*k,f.yaw,.3); mX.compose(p0.set(f.x,H(f.x,f.z)+lerp(0,d?-.1:-.05,k),f.z),q0.setFromEuler(eu),one); mX.multiply(mY.makeTranslation(0,-(d?.93:1.25)*k,d?-.27*k:0)); put(M[f.kind],mX); }
    for(const k in M){ const m=M[k]; GPU.instances(m,m.count); if(m.instanceColor) GPU.updatePrefix(m.instanceColor,m.count); } }
  return {muster,fell,step,steer,bend,begin,dress,end,fit,W,get companies(){ return C; },get list(){ return list; },get down(){ return down; }}; })();
