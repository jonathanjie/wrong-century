// The battle in WebAssembly. core/ holds the Rust source; this file loads it, hands it the field, and turns what it reports into sound and pictures.
//
// Every man, company and unit lives in the module's memory as columns of numbers (core/src/men.rs lists them, and nothing here repeats the list).
// men[] still holds one object per man, and s.x, s.st, s.nv, s.tg and the rest read and write those columns, so other files go on as before.
// A loop that runs over every man every frame should read the columns themselves: CORE.col.x[i], where i is s.i, the man's place in men[].
//
// Until the module has arrived, and on a browser that cannot run it, the same rules in ranks.js, army.js and game.js do the work.
const CORE=(()=>{
  // Rules the module does not have yet. While one of these files is in the page the JavaScript rules fight, or its rules would be skipped without a word. Take a name out once it is ported and check/lock.js agrees.
  const ahead=[()=>MORALE,()=>BEAST,()=>HEDGE,()=>STANCE].some(f=>{ try{ return !!f(); }catch{ return false; } }),ask=location.search;
  const C={on:false,off:/[?&]core=0/.test(ask)||ahead&&!/[?&]core=1/.test(ask),ahead,X:null,col:{},kinds:[]}; // ?core=0 fights with the JavaScript rules, to compare; ?core=1 with the module even so
  let X=null,mem=null,buf=null,L={},ready=false,D=null,W=null,WI={},Co=null,KO=null,WD=null,ev=null,GV=[],horses=[],RO=[],layT=0;
  const ST=[],STI={},EV={},SCARE={},LAND={},box={}; // box: each column behind one unchanging object, so that the accessors survive the memory growing

  /* ---------- loading ---------- */
  // The .wasm file if the site serves one; otherwise the same bytes, packed, from a script. Neither needs any header or a worker.
  async function bytes(){ try{ const r=await fetch('assets/core.wasm'); if(r.ok){ const b=new Uint8Array(await r.arrayBuffer()); if(b[0]===0&&b[1]===97&&b[2]===115&&b[3]===109) return b; } }catch{}
    await new Promise((y,n)=>{ const s=document.createElement('script'); s.src='assets/core.wasm.js'; s.onload=y; s.onerror=()=>n(Error('no core')); document.head.append(s); }); const z=Uint8Array.from(atob(CORE_WASM),c=>c.charCodeAt(0)); CORE_WASM='';
    return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
  async function start(b){ C.module=await WebAssembly.compile(b); wire((await WebAssembly.instantiate(C.module,{})).exports); ready=true; }
  function wire(x){ X=C.X=x; mem=x.memory; const t=()=>new TextDecoder().decode(new Uint8Array(mem.buffer,x.layout_at(),n)); const n=x.layout_len(); L={}; for(const l of t().split('\n')){ const[k,...v]=l.trim().split(' '); if(k) L[k]=v; }
    L.states[0].split(',').forEach((s,i)=>{ ST[i]=s; STI[s]=i; }); L.events[1].split(',').forEach((s,i)=>EV[i]=s); L.scares[0].split(',').forEach((s,i)=>SCARE[s]=i); L.lands[0].split(',').forEach((s,i)=>LAND[s]=i); L.world.slice(2).forEach((s,i)=>WI[s]=i);
    RO=L.roles[0].split(','); L.cols=L.men.map(f=>{ const[n,t,p]=f.split(':'); box[n]={a:null}; return [n,t,+p]; }); x.watch(); x.room(4096); x.seed(Math.random()*1e9); see(); accessors(); }
  // Typed arrays die when the module's memory grows, so they are made again after any call that may have done that.
  const MAXM=16400; function see(){ if(mem.buffer===buf) return; buf=mem.buffer; for(const[n,t,p]of L.cols) C.col[n]=box[n].a=t==='F'?new Float32Array(buf,p,MAXM):t==='I'?new Int32Array(buf,p,MAXM):new Uint8Array(buf,p,MAXM);
    D=C.desk=new Float64Array(buf,X.room(4096),4096); W=C.world=new Float64Array(buf,+L.world[0],+L.world[1]); WD=new Uint8Array(buf,+L.waves[0],256); Co=C.companies=new Float64Array(buf,+L.companies[0],+L.companies[1]*512); KO=new Float64Array(buf,+L.kinds[0],+L.kinds[1]*256); if(C.on) lend(); }
  // ff.js looks for your men near a spot in the page's own grid, so that is the module's.
  function lend(){ grid=new Int32Array(buf,+L.grid[0],GN*GN); nxt=new Int32Array(buf,+L.grid[1],MAXM); }
  const hand=v=>{ const p=X.room(v.length); see(); if(D.byteOffset!==p) D=C.desk=new Float64Array(buf,p,4096); new Float64Array(buf,p,v.length).set(v); return v.length; };

  /* ---------- one object per man, over the columns ---------- */
  class Man{ constructor(i,u,side,w){ this.i=i; this.u=u; this.d=UNITS[u]; this.side=side; this.w=w; this.rag=undefined; this.lie=null; this.late=false; this.an=null; this.prow=undefined; this.raw=null; this.behind=null; } get pose(){ return box.posedOn.a[this.i]?[0,1,2,3,4].map(k=>box['p'+k].a[this.i]):undefined; } set pose(v){ box.posedOn.a[this.i]=v?1:0; if(v) v.forEach((e,k)=>box['p'+k].a[this.i]=e); } }
  // Two numbers in columns that used to be an object or nothing: s.veer={a,t}, s.via={x,z}.
  const pair=(name,on,p,q,cp,cq)=>{ const B=box[on],P2=box[cp],Q=box[cq],V=class{ constructor(i){ this.i=i; } }; for(const[k,c]of[[p,P2],[q,Q]]) Object.defineProperty(V.prototype,k,{get(){ return c.a[this.i]; },set(v){ c.a[this.i]=v; }}); Object.defineProperty(Man.prototype,name,{get(){ return B.a[this.i]?this['_'+name]??=new V(this.i):null; },set(v){ B.a[this.i]=v?1:0; if(v){ P2.a[this.i]=v[p]; Q.a[this.i]=v[q]; } }}); };
  let made=false;
  function accessors(){ if(made) return; made=true; const def=(n,get,set)=>Object.defineProperty(Man.prototype,n,{get,set,configurable:true}),own=new Set(['side','kind','w','posedOn','veerOn','viaOn','va','vt','vix','viz','p0','p1','p2','p3','p4','posed','boss']);
    def('boss',function(){ return this.title; },function(v){ this.title=v; box.boss.a[this.i]=v?1:0; }); // the name of a commander
    // Each accessor is written out as a function of its own: browsers make those much faster than one function shared by every column. Where a page forbids that, one is shared.
    let may=true; const acc=(n,b,get,set,g,w)=>{ if(may) try{ const f=new Function('b','ST','STI',`return [function(){ ${g} },function(v){ ${w} }]`)(b,ST,STI); return def(n,f[0],f[1]); }catch{ may=false; } def(n,get,set); };
    const num=(n,b)=>acc(n,b,function(){ return b.a[this.i]; },function(v){ b.a[this.i]=v; },'return b.a[this.i];','b.a[this.i]=v;');
    const maybe=(n,b)=>acc(n,b,function(){ const v=b.a[this.i]; return v===v?v:undefined; },function(v){ b.a[this.i]=v===undefined||v===null?NaN:v; },'const v=b.a[this.i]; return v===v?v:undefined;','b.a[this.i]=v===undefined||v===null?NaN:v;');
    const yes=(n,b)=>acc(n,b,function(){ return b.a[this.i]!==0; },function(v){ b.a[this.i]=v?1:0; },'return b.a[this.i]!==0;','b.a[this.i]=v?1:0;');
    const word=(n,b)=>acc(n,b,function(){ return ST[b.a[this.i]]; },function(v){ b.a[this.i]=STI[v]; },'return ST[b.a[this.i]];','b.a[this.i]=STI[v];');
    const man=(n,b)=>def(n,function(){ const k=b.a[this.i]; return k<0?null:men[k]; },function(v){ b.a[this.i]=v?v===P?-2:v.i:-1; }),co=(n,b,raw)=>def(n,function(){ if(this[raw]) return this[raw]; const k=b.a[this.i]; return k<0?null:GV[k]; },function(v){ if(v instanceof Band){ this[raw]=null; b.a[this.i]=v.i; } else { this[raw]=v; if(!v) b.a[this.i]=-1; } });
    for(const[n,t]of L.cols){ if(own.has(n)) continue; const b=box[n]; if(n==='st'||n==='was') word(n,b); else if(n==='tg'||n==='look'||n==='gc') man(n,b); else if(n==='role') def(n,function(){ const k=b.a[this.i]; return k?RO[k]:undefined; },function(v){ b.a[this.i]=Math.max(0,RO.indexOf(v)); }); else if(n==='g') co(n,b,'raw'); else if(n==='bg') co(n,b,'behind'); else if(n==='fh'||n==='hitAt'||n==='shotAt') maybe(n,b); else t==='B'&&n!=='off'&&n!=='stood'&&n!=='ran'&&n!=='lostCo'&&n!=='out'?yes(n,b):num(n,b); }
    pair('veer','veerOn','a','t','va','vt'); pair('via','viaOn','x','z','vix','viz');
    // companies: g.hd, g.near, g.con and the rest
    const size=+L.companies[1],flags=new Set(['on','free','go','con','firing','ride','over']); L.companies.slice(2).forEach((n,k)=>{ if(n==='side'||n==='w') return; const at=function(){ return this.i*size+k; },d=(get,set)=>Object.defineProperty(Band.prototype,n,{get,set,configurable:true});
      if(n==='foe') d(function(){ const f=Co[at.call(this)]; return f<0?null:GV[f]; },function(v){ Co[at.call(this)]=v?v.i:-1; }); else if(n==='on') d(function(){ return Co[this.i*size+k]!==0; },function(v){ Co[this.i*size+k]=v?1:0; X.sort_sides(); }); else if(flags.has(n)) d(function(){ return Co[this.i*size+k]!==0; },function(v){ Co[this.i*size+k]=v?1:0; }); else if(n==='res') d(function(){ const v=Co[this.i*size+k]; return v===2?2:v===1; },function(v){ Co[this.i*size+k]=+v; }); else d(function(){ return Co[this.i*size+k]; },function(v){ Co[this.i*size+k]=v===undefined?NaN:+v; }); }); }
  // A company. g.all lists its men; who stands in which file is known only to the module (s.row, s.col).
  class Band{ constructor(i,g){ this.i=i; this.u=g.u; this.d=g.d; this.side=g.side; this.w=g.w; this.all=g.all; } }

  /* ---------- a new battle ---------- */
  function kinds(){ C.kinds=Object.keys(UNITS); const F=L.kinds.slice(2),size=+L.kinds[1],RK={arrow:1,ball:2,shell:3}; C.kinds.forEach((k,i)=>{ const d=UNITS[k],o={hp:d.hp,spd:d.spd,atk:d.atk,def:d.def,r:d.r,h:d.h,cd:d.cd,reach:d.reach,sweep:d.sweep||0,disc:d.disc,horse:d.horse?1:0,boss:d.boss?1:0,shield:d.s?.shield?1:0,pike:/spear|pike|musket/.test(d.s?.weapon||'')?1:0,body:d.s&&d.h<4&&!d.gun?1:0,throws:d.throws?d.s.gun==='sling'?2:1:0,gun:d.gun?1:0,bed:d.bed?1:0,breech:d.gun==='krupp'?1:0,big:d.gun==='bombard'?1:0,mz:d.gun==='mountain'?.8:d.gun==='mortar'?.5:1.45,wreck:C.kinds.indexOf(k+'_x'),rng:RK[d.rng?.k]||0,rd:d.rng?.d||0,rcd:d.rng?.cd||0}; F.forEach((f,j)=>KO[i*size+j]=o[f]); }); }
  // The land by its formula if the module's agrees with H() here, and sampled from H() if it does not.
  const SPOTS=Array.from({length:60},(_,i)=>[Math.cos(i*2.4)*i*4.4,Math.sin(i*2.4)*i*4.4]);
  function land(){ const k=LAND[T.kind]; X.set_land(k??-1); C.baked=false; if(k===undefined||SPOTS.some(([x,z])=>Math.abs(X.height(x,z)-H(x,z))>1e-3)){ X.set_land(-1); const p=X.bake_at(); see(); const b=new Float32Array(buf,p,563*563); for(let j=0,o=0;j<563;j++) for(let i=0;i<563;i++) b[o++]=H(i-281,j-281); C.baked=true; }
    const f=T.L?.span,at=W[WI.span]=f?{landwall:1,valley:2}[T.kind]||3:0; if(at===3) X.set_spans(hand(Array.from({length:563},(_,i)=>f(i-280.5)))); W[WI.gate]={pass:1,redoubt:2,landwall:3}[T.kind]||0; see(); }
  function walls(){ X.set_walls(hand(OL.flatMap(b=>[b.x,b.z,b.r,b.top,b.thin?1:0])));
    X.set_solid(hand((T.solid||[]).flatMap(b=>[b.x,b.z,b.thin?-1:b.k==='drum'?b.r:b.k==='rock'?(rockSize[b.m]?.r||.5)*b.s:(b.x2+b.z2)/2,b.k==='drum'?b.y+b.h/2:b.k==='rock'?b.y+(rockSize[b.m]?.h||.5)*b.s*.9:b.y+b.y2]))); }
  const strides=()=>{ const A=ANIM.C,f=n=>[0,1,2].flatMap(i=>[A[n+i].L,A[n+i+'m'].L]); X.set_strides(hand([A.back0.L,...f('walk'),...f('jog'),...f('run')])); };
  function clear(){ X.clear(); see(); GV=[]; horses=[]; kinds(); land(); strides(); }
  function enrol(s){ const i=X.enrol(); if(i<0) return s; const m=new Man(i,s.u,s.side,s.w); box.kind.a[i]=C.kinds.indexOf(s.u); box.side.a[i]=s.side; box.w.a[i]=s.w?waves.indexOf(s.w):-1; for(const k in s) if(k!=='u'&&k!=='d'&&k!=='side'&&k!=='w') m[k]=s[k]; if(m.d.horse) horses.push(m); return m; }
  // Hands the companies drawn up by enlist() over, and puts views of them in GR.
  function join(){ const F=L.companies.slice(2),size=+L.companies[1]; walls(); X.man_guns(); GR.forEach((g,k)=>{ const i=X.muster(hand(g.all.map(s=>s.i)),g.files.length); see(); const o={...g,side:g.side,kind:C.kinds.indexOf(g.u),w:g.w?waves.indexOf(g.w):-1,whold:g.w?.hold?1:0,res:+g.res,foe:-1,fh:NaN,was:NaN,wtill:g.w?.till??NaN,cols:g.files.length}; F.forEach((f,j)=>{ Co[i*size+j]=f in o?+(o[f]??0):0; }); const v=GV[i]=new Band(i,g); for(const s of g.all) s.g=v; GR[k]=v; }); X.sort_sides(); sortSides(); }

  /* ---------- every step ---------- */
  const TIER={high:2,medium:1};
  function tell(){ W[WI.time]=time; W[WI.px]=P.x; W[WI.py]=P.y; W[WI.pz]=P.z; W[WI.alive]=P.alive?1:0; W[WI.play]=mode==='play'?1:0; W[WI.body]=playerBody()?1:0; W[WI.melee]=K.arm.melee; W[WI.shot]=K.arm.shot; W[WI.ball]=K.arm.ball; W[WI.tank]=kitId==='tank'?1:0; W[WI.apache]=kitId==='apache'?1:0; W[WI.eye]=K.eye||0; W[WI.gfx]=TIER[gfx]||0; W[WI.lane]=LANE(); W[WI.pass]=T.kind==='pass'?1:0; W[WI.redoubt]=T.kind==='redoubt'?1:0; W[WI.advance]=battle.advance?1:0; W[WI.stakes]=battle.stakes?1:0; W[WI.coarse]=COARSE?1:0; W[WI.lead]=kitId==='tank'?.08:.06; W[WI.lead_r]=kitId==='tank'?70:45; W[WI.whip]=battle.whip?battle.whip*({gunner:1.9,apache:2.2}[kitId]||1):0;
    W[WI.ff]=OWN.on()?1:0; W[WI.zeal]=stats.zeal; W[WI.yaw]=P.yaw; W[WI.sea]=T.L?.seaY??NaN; W[WI.land]=T.L?1:0;
    W[WI.broke0]=army[0].broke?1:0; W[WI.broke1]=army[1].broke?1:0; W[WI.charge0]=army[0].charge?1:0; W[WI.charge1]=army[1].charge?1:0; W[WI.mor0]=army[0].mor; W[WI.mor1]=army[1].mor; W[WI.boss]=boss?boss.i:-1; for(let i=0;i<waves.length;i++) WD[i]=waves[i].done?1:0; for(const s of horses) if(s.an) box.posed.a[s.i]=s.an.t; }
  const opt=v=>v===v?v:undefined,HOW=['','arrow','ball','shell'];
  const ON={
    death(s,e){ const f=e[2],o={bx:opt(e[4]),bz:opt(e[5]),hy:opt(e[6]),f:opt(e[7])}; if(f&1) o.p=1; if(f&4) o.dir=e[3]; if(f&2) o.v=[e[8],e[9],e[10]]; fallSeen(s,o); },
    tally(s,e){ tallySeen(s,{p:e[2]?1:undefined}); },
    wreck(s){ s.u+='_x'; s.d=UNITS[s.u]; wreckSeen(s); },
    chip(s,e){ COV.chip(e[2],e[3],e[4]); },
    cry(s,e){ if(Snd.ctx) wail(Math.hypot(s.x-P.x,s.z-P.z),!!e[2],s.x,s.z); },
    musket(s,e){ musketSeen(s,!!e[2],!!e[3],!!e[4]); },
    loose(s,e){ looseSeen(s,HOW[e[2]],e[3],e[4],e[5],!!e[6]); },
    hit(s,e){ if(e[5]===2&&typeof stab==='function') stab(s); else damage(e[2],s||{x:e[3],z:e[4]}); if(e[5]===1) Snd.tone(0,.12,rnd(1800,2800),1500,.06,'triangle'); },
    clash(s,e){ Snd.clash(e[2],e[3],!!e[4]); },
    neigh(s,e){ Snd.neigh?.(e[2],e[3]); },
    heave(s,e){ Snd.shove?.(e[2],e[3]); },
    push(s,e){ RAG.blast(e[2],e[3],e[4],e[5],!!e[6]); },
    look(s,e){ burstSeen(e[2],e[3],e[4],e[5],e[7],!!e[6],e[1],!!e[8]); },
    fled(){ stats.fled++; },
    splash(s,e){ puff(e[2],e[3],e[4],0,1.4,0,{c:DUST(),s:.3,gr:.9,l:.5,a:.5}); },
    puff(s,e){ puff(e[2],e[3],e[4],0,.5,0,{c:DUST(),s:.8,gr:1.4,l:.9,a:.35}); } };
  // Reads what happened. Answering one thing may cause another, so it goes on until nothing is left.
  function hear(){ for(;;){ see(); const n=X.events(); if(!n) return; if(!ev||ev.length<n) ev=new Float32Array(n*2); ev.set(new Float32Array(buf,X.events_at(),n)); X.events_read(); const E=ev; ev=null; for(let i=0;i<n;i+=12){ const e=E.subarray(i,i+12),k=EV[e[0]]; C.heard?.(k,e); ON[k](k==='look'||e[1]<0?null:men[e[1]],e); } ev=E; } }
  const strike=(s,o={})=>{ D[0]=o.dir??NaN; D[1]=o.bx??NaN; D[2]=o.bz??NaN; D[3]=o.hy??NaN; D[4]=o.f??NaN; D[5]=o.v?o.v[0]:NaN; D[6]=o.v?o.v[1]:NaN; D[7]=o.v?o.v[2]:NaN; },line=(o,d)=>{ D[0]=o.x; D[1]=o.y; D[2]=o.z; D[3]=d.x; D[4]=d.y; D[5]=d.z; };

  /* ---------- taking over ---------- */
  // Same names, same arguments, same answers as the functions they replace. `was` keeps the JavaScript ones for the tests and for the battle shown while loading.
  const was={};
  // If the module ever stops with an error it cannot go on, so the JavaScript rules take the battle from its beginning.
  function broke(e){ if(C.failed) return; C.failed=e; C.off=true; console.error('The core stopped: '+e.message+' '+new TextDecoder().decode(new Uint8Array(mem.buffer,X.why_at(),X.why_len()))); leave(); bodies(false); RAG.load(); setTimeout(()=>{ if(mode==='play') deploy(); else if(mode==='menu') choose(battle); },0); }
  const safe=f=>(...a)=>{ try{ return f(...a); }catch(e){ if(e instanceof WebAssembly.RuntimeError) broke(e); throw e; } };
  function take(){ if(C.on||!ready) return; C.on=true; Object.assign(was,{grid,nxt,soldier,enlist,buildGrid,stepRanks,stepMen,stepShots,shock,kill,hurt,nearest,blastMen,rayMen,raySolid,groundHit});
    soldier=(...a)=>enrol(was.soldier(...a));
    enlist=()=>{ clear(); was.enlist(); join(); };
    buildGrid=()=>{ tell(); X.step_grid(); see(); };
    stepRanks=dt=>{ X.step_companies(dt); see(); if((layT-=dt)<0){ layT=.3; const st=box.st.a,done=box.done.a,dead=STI.dead; for(let i=0;i<men.length;i++) if(st[i]===dead&&done[i]){ const s=men[i]; if(!(s.rag>=0)&&!s.late) RAG.lay(s); } } }; // men who died far off get a body at rest
    stepMen=dt=>{ X.step_men(dt); X.step_later(dt); hear(); nearR2=W[WI.near2]; };
    stepShots=dt=>{ X.step_shots(dt); hear(); const n=X.shots_drawn(); see(); AR.instanceMatrix.array.set(new Float32Array(buf,X.shots_at(),n*16)); AR.count=n; AR.instanceMatrix.needsUpdate=true; drawTracers(dt); };
    shock=(x,z,r,amt,kind,who)=>{ X.shock(x,z,r,amt,SCARE[kind]??=Object.keys(SCARE).length%16,who===undefined?2:who); hear(); };
    kill=(s,o)=>{ strike(s,o); X.kill(s.i,o?.p?1:0); hear(); };
    hurt=(s,dmg,o)=>{ strike(s,o); const r=X.hurt(s.i,dmg,o?.p?1:0); hear(); return !!r; };
    nearest=(x,z,r,side)=>{ const i=X.nearest(x,z,r,side); return i<0?null:men[i]; };
    blastMen=(x,y,z,r,pow,side,small,ai)=>{ const n=X.blast(x,y,z,r,pow,side,small?1:0,side===1&&!ai?1:0); hear(); return n; };
    rayMen=(o,d,max)=>{ line(o,d); const n=X.ray_men(max,OWN.on()?1:0); see(); const h=[]; for(let i=0;i<n;i++) h.push({s:men[D[i*3]],t:D[i*3+1],y:D[i*3+2]}); return h; };
    raySolid=(o,d,max)=>{ line(o,d); const i=X.ray_solid(max); see(); return {t:D[0],b:i<0?null:T.solid[i]}; };
    groundHit=(o,d,max=320)=>{ line(o,d); return X.ray_ground(max); };
    buildGrid=safe(buildGrid); stepRanks=safe(stepRanks); stepMen=safe(stepMen); stepShots=safe(stepShots); shock=safe(shock); kill=safe(kill); hurt=safe(hurt); nearest=safe(nearest); blastMen=safe(blastMen); rayMen=safe(rayMen); raySolid=safe(raySolid); groundHit=safe(groundHit); lend(); }
  // The places in men[] of everyone who can be in the picture, for a loop that draws them: the camera's place, and its four side planes of 4 numbers.
  function inView(x,y,z,planes,shadows){ D[0]=x; D[1]=y; D[2]=z; D.set(planes,3); const n=X.in_view(shadows?1:0); see(); return new Uint32Array(buf,X.in_view_at(),n); }
  // Back to the JavaScript rules, from the next battle. For comparing the two.
  function leave(){ if(!C.on) return; C.on=false; grid=was.grid; nxt=was.nxt; soldier=was.soldier; enlist=was.enlist; buildGrid=was.buildGrid; stepRanks=was.stepRanks; stepMen=was.stepMen; stepShots=was.stepShots; shock=was.shock; kill=was.kill; hurt=was.hurt; nearest=was.nearest; blastMen=was.blastMen; rayMen=was.rayMen; raySolid=was.raySolid; groundHit=was.groundHit; }

  /* ---------- falling bodies ---------- */
  // ragdoll.js, with the engine in the module. It still measures the bodies and poses them, and keeps the picture of the bones; the bodies themselves are in core/src/body.rs.
  // They share nothing with the battle, so a second copy of the module works them out in a worker, where the page allows one: what happened this step goes over,
  // and where the bodies are comes back for the next. Without a worker the same calls are made here.
  const js={...RAG},count=Object.getOwnPropertyDescriptor(RAG,'live'),Q=RAG.parts,{W:RW,LIVE,EACH,MOST,FAR,near,boxed,fallen,liveT,mkT,at,clodM,CL}=Q,LEN=RW*4,data=RAG.data,v1=V(0,0,0),v2=V(0,0,0),e1=new THREE.Euler(),c1=new THREE.Color();
  let up=false,away=false,who=[],knows=new Set(),late=[],fresh=0,owed=0,cost=0,share=1,dirty=false,hot=false,ci=0,moving=0,pic=null,earth=null,nEarth=0; const CAP=()=>Math.max(6,Math.round((gfx==='high'?40:gfx==='medium'?22:9)*share)),fleshed=u=>UNITS[u].s&&UNITS[u].h<4&&!UNITS[u].gun;
  const call=(name,args,desk)=>{ if(away){ todo.push([name,args,desk?Float64Array.from(desk):null]); return 1; } if(desk) hand(desk); const r=X[name](...args); see(); return r; };
  // --- the worker
  let helper=null,ok=false,busy=0,round=0,todo=[],back=[],due=0; const spare=[];
  const HELP=`let X,M,round=0; onmessage=async e=>{ try{ await work(e.data); }catch(x){ postMessage({fail:x+' '+(X?new TextDecoder().decode(new Uint8Array(M.buffer,X.why_at(),X.why_len())):'')}); } }; const work=async d=>{ if(d.module){ X=(await WebAssembly.instantiate(d.module,{})).exports; M=X.memory; X.watch(); X.seed(d.seed); postMessage({ready:1}); return; } if(d.round!==undefined) round=d.round;
    for(const[n,a,k]of d.todo){ if(k) new Float64Array(M.buffer,X.room(k.length),k.length).set(k); const r=X[n](...a); if(n==='b_make'&&!r) (d.no??=[]).push(k[0]); } let ms=0,ran=false; const t=d.tank; if(d.dt>0&&X.b_prepare(...t)){ const t0=performance.now(); X.b_solve(d.dt); ms=performance.now()-t0; X.b_tidy(d.dt,d.cap,d.over); ran=true; }
    const n=X.b_reports(),rep=new Float32Array(M.buffer,X.b_reports_at(),n).slice(); let rest=0,moved=false; for(let i=0;i<n;i+=8){ if(rep[i]===2) rest++; if(rep[i]===1) moved=true; } const L=48*336,pic=d.pic||new Float32Array(L); if(moved) pic.set(new Float32Array(M.buffer,X.b_picture(),L)); const set=new Float32Array(M.buffer,X.b_settled_at(),rest*336).slice(); X.b_heard(); const e=X.b_earth(),earth=new Float32Array(M.buffer,X.b_earth_at(),e*8).slice();
    postMessage({round,rep,set,pic,moved,earth,e,ms,ran,no:d.no,moving:X.b_moving()},[rep.buffer,set.buffer,pic.buffer,earth.buffer]); }`;
  function hire(){ if(helper||/[?&]worker=0/.test(location.search)) return; try{ helper=new Worker(URL.createObjectURL(new Blob([HELP],{type:'text/javascript'}))); helper.onerror=e=>lost(e.message); helper.onmessage=({data:d})=>{ if(d.fail) lost(d.fail); else if(d.ready){ ok=true; return; } busy--; d.round===round?back.push(d):spare.push(d.pic); }; helper.postMessage({module:C.module,seed:Math.random()*1e9}); }catch(e){ C.noWorker=true; } }
  // The worker could not start, or the engine stopped in it: from now on the page does the work. Who was falling lies down, and the field is made afresh.
  function lost(why){ if(C.noWorker) return; C.noWorker=true; ok=false; console.info('Bodies on the page: '+why); if(helper){ helper.onmessage=null; helper.terminate(); } busy=0; if(!away) return; const all=who; for(const s of all){ if(s.st!=='dead') continue; if(s.late){ s.late=false; s.done=false; s.air=!!s.flung; } else if(s.rag!==undefined) fallen(s); } bReset(); }
  function send(dt){ busy++; const pic=spare.pop(); helper.postMessage({todo,dt,cap:CAP(),over:cost>9?1:0,round,pic,tank:[kitId==='tank'?1:0,P.x,P.y,P.z,P.body||0,P.sp||0,P.alive?1:0]},pic?[pic.buffer]:[]); todo=[]; }
  // --- the same either way
  function measureUp(u){ const i=C.kinds.indexOf(u); if(knows.has(i)) return; knows.add(i); const sp=js.spec(u),o=[sp.ride?1:0,UNITS[u].s.weapon==='bow'?1:0,sp.S.length]; for(const p of sp.S){ const h=p.hinge,l=p.lim,L=h?[l,[0,0],[0,0]]:l||[[0,0],[0,0],[0,0]]; o.push(p.b,p.m,p.par??-1,...(p.an||[0,0,0]),h?1:0,...(h?[h.x,h.y,h.z]:[0,0,0]),l?1:0,...L.flat(),p.loose?1:0,p.long?1:0,...p.c,p.col.length); for(const f of p.col) f.k==='cap'?o.push(0,...f.a,...f.c,f.r):f.k==='ball'?o.push(1,...f.c,f.r):o.push(2,...f.c,...f.h,f.e||.05); } call('b_spec',[i,o.length],o); }
  function bReset(){ if(!up) return; if(ok!==away){ away=ok; knows.clear(); } round++; back=[]; todo=[]; moving=0; ci=0; dirty=false; nEarth=0; due=0; who=[]; late=[]; clodM.count=0; if(!C.kinds.length) C.kinds=Object.keys(UNITS);
    const n=T.L?(gfx==='low'?280:448):220,s=560/n,rise=new Float64Array((n+1)**2),solid=(k,v)=>call('b_solid',[k,v.length],v); for(let i=0;i<=n;i++) for(let j=0;j<=n;j++) rise[i*(n+1)+j]=H((i-n/2)*s,(j-n/2)*s); call('b_reset',[rise.length],rise);
    for(const o of T.solid||[]){ q4.setFromEuler(e1.set(o.rx||0,o.ry||0,0)); const at=[o.x,o.y,o.z,q4.x,q4.y,q4.z,q4.w]; if(o.k==='rock'){ const P=model(o.m).p,n=P.length/3,e=Math.max(1,n/70|0); for(let i=0;i<n;i+=e) at.push(P[i*3]*o.s,P[i*3+1]*o.s,P[i*3+2]*o.s); solid(2,at); } else if(o.k==='drum') solid(1,[...at,o.h/2,o.r]); else solid(0,[...at,o.x2,o.y2,o.z2]); }
    for(const u of new Set(men.map(s=>s.u))) if(fleshed(u)) measureUp(u); call('b_settle',[]); if(away) send(0); }
  const BOX=new Float64Array(364);
  // One man and the blow that felled him, for the module. Answers whether it took him.
  function offer(s,o,cap=CAP()){ const k=s.sc,M=m4.compose(v1.set(s.x,s.y,s.z),q4.setFromEuler(e1.set(s.pitch,s.yaw,s.roll,'YXZ')),v2.set(k,k,k)),F=ANIM.bones(s),v=o.v,id=who.length; who.push(s);
    BOX.set([id,C.kinds.indexOf(s.u),k,s.yaw,s.sp,boxed(s)?1:0,s.d.h>=2?1:0,v?1:0,v?v[0]:0,v?v[1]:0,v?v[2]:0,o.dir??NaN,o.bx??NaN,o.bz??NaN,o.hy??NaN,o.f??NaN]); const put=(e,p)=>{ for(let r=0;r<3;r++) for(let c=0;c<4;c++) BOX[p+r*4+c]=e[c*4+r]; }; put(M.elements,16); for(let b=0;b<28;b++) put(F[b].elements,28+b*12);
    return !!call('b_make',[cap],BOX); }
  function make(s,o){ s.late=false; if(!up||!near(s)) return false; fresh++; measureUp(s.u); const yes=offer(s,o); if(away){ s.late=true; s.flung=!!o.v; } else told(); return yes; } // from a worker the answer comes later; until then he keeps the pose he was struck in
  const bTake=(s,o)=>{ if(up&&fresh>=EACH&&fresh<MOST()&&near(s)){ fresh++; s.late=true; late.push([s,o]); return true; } return make(s,o); }; // an explosion's dead are taken a few at a time
  const told=()=>{ const n=X.b_reports(); if(!n) return; see(); const r=new Float32Array(buf,X.b_reports_at(),n); let m=0; for(let i=0;i<n;i+=8) if(r[i]===2) m++; news(r,new Float32Array(buf,X.b_settled_at(),m*LEN)); X.b_heard(); };
  // What the bodies report: where each is, which have come to rest and in which row of the picture, and where a round struck flesh.
  function news(R,rows){ for(let i=0;i<R.length;i+=8){ const s=who[R[i+1]],x=R[i+3],y=R[i+4],z=R[i+5]; switch(R[i]){
      case 1: s.late=false; s.rag=R[i+2]; s.ax=x; s.ay=y; s.az=z; s.x=x; s.z=z; s.y=y; dirty=true; break;
      case 2:{ const row=R[i+2],d=data.subarray(row*LEN,(row+1)*LEN); d.set(rows.subarray(R[i+6]*LEN,(R[i+6]+1)*LEN)); const t=mkT(d,1); renderer.copyTextureToTexture(at.set(0,row),t,RAG.tex); t.dispose(); s.rag=row; Q.learn({s,sp:js.spec(s.u)},row,H(x,z)); break; }
      case 3: if(R[i+2]&&isFinite(s.ax)){ s.x=s.ax; s.z=s.az; } fallen(s); break;
      case 4: if(opts.blood) for(let j=0;j<3;j++) puff(x,y,z,rnd(-1,1),rnd(.2,1.5),rnd(-1,1),{c:[.2,.012,.01],s:rnd(.08,.2),gr:.5,l:.35,a:.7,g:5}); } } }
  function bClods(x,z,r){ if(Math.hypot(x-camera.position.x,z-camera.position.z)>FAR()) return; const n=gfx==='high'?14:gfx==='medium'?9:4; call('b_clods',[x,z,r,n]); for(let j=0;j<n;j++,ci=(ci+1)%CL){ const e=DUST(); clodM.setColorAt(ci,c1.setRGB(e[0]*.75,e[1]*.72,e[2]*.68)); } clodM.instanceColor.needsUpdate=true; }
  function bBlast(x,y,z,r,small){ if(!up) return; call('b_blast',[x,y,z,r,small?1:0,CAP()]); if(!away) told(); if(!small&&gfx!=='low'||!small&&Math.random()<.5) bClods(x,z,r); }
  function bShot(o,d,l){ if(!up) return; call('b_shot',[l],[o.x,o.y,o.z,d.x,d.y,d.z]); if(!away) told(); }
  const toll=(ms,dt,most)=>{ cost=lerp(cost,Math.min(25,ms),.1); share=clamp(share+(cost>most?-Math.min(1.5,(cost/most-1)*1.2):cost<most*.7?.12:0)*dt,.2,1); }; // fewer at once on slow machines
  function bStep(dt){ owed+=dt; if(owed<.0143) return; dt=Math.min(owed,.04); owed=0; fresh=0; if(!up) return; // on fast screens there is no need for more than about 70 steps a second
    if(away){ for(const d of back){ news(d.rep,d.set); if(d.moved){ if(pic) spare.push(pic); pic=d.pic; } else spare.push(d.pic); earth=d.earth; nEarth=d.e; moving=d.moving; for(const id of d.no||[]){ const s=who[id]; s.late=false; if(s.st==='dead'&&!(s.rag>=0)){ s.done=false; s.air=!!s.flung; } } if(d.ran) toll(d.ms,dt,9); } back=[]; }
    for(const[s,o]of late.splice(0,EACH)) if(s.st==='dead'&&!make(s,o)){ s.done=false; s.air=!!o.v; }
    if(away){ due=Math.min(.04,due+dt); if(busy<2){ send(due); due=0; } return; } // if it falls behind, its next step is a longer one
    if(!X.b_prepare(kitId==='tank'?1:0,P.x,P.y,P.z,P.body||0,P.sp||0,P.alive?1:0)) return see(); const t0=performance.now(); X.b_solve(dt); toll(performance.now()-t0,dt,3.2); X.b_tidy(dt,CAP(),cost>3.2?1:0); see(); told(); moving=X.b_moving(); }
  function bDraw(){ if(!up) return; if(dirty){ dirty=false; data.set(away?pic:new Float32Array(buf,X.b_picture(),LIVE*LEN)); renderer.copyTextureToTexture(at.set(0,0),liveT,RAG.tex); } if(!away){ nEarth=X.b_earth(); see(); earth=new Float32Array(buf,X.b_earth_at(),nEarth*8); } const n=nEarth,E=earth,was=clodM.count; clodM.count=n; if(!n&&!was) return;
    for(let i=0,o=0;i<n;i++,o+=8){ const s=E[o+7]; if(s) m4.compose(v1.set(E[o],E[o+1],E[o+2]),q4.set(E[o+3],E[o+4],E[o+5],E[o+6]),v2.set(s,s*.8,s*1.05)); else m4.makeScale(0,0,0); clodM.setMatrixAt(i,m4); } clodM.instanceMatrix.needsUpdate=true; }
  // One explosion while loading, then a clean field: the browser compiles the busiest code properly only once it has run.
  // A few men of every kind who still lacks them fall on flat ground nobody sees, and how they come to lie is kept (lib in ragdoll.js), for those who die too far off to be worth a body.
  // This is always done here on the page: the worker is busy with the field, and without one the field is made afresh afterwards.
  function bStock(most=99){ if(!up||C.failed) return; const us=Q.wants(most),n=gfx==='low'?2:3; if(!us.length) return; for(const u of us) Q.tried.add(u); const kept=[away,who,knows]; away=false; knows=new Set(); const flat=new Float64Array(9); call('b_reset',[9],flat); call('b_settle',[]);
    for(let k=0;k<us.length;k+=6){ who=[]; us.slice(k,k+6).forEach((u,i)=>{ measureUp(u); for(let j=0;j<n;j++){ const s=was.soldier(u,1,(i-2.5)*2.2,(j-1)*2.6,rnd(6.28),null,1); s.y=0; s.st='dead'; offer(s,j===1?{bx:0,bz:1,hy:1.3,f:3}:{dir:rnd(6.28),hy:rnd(.8,1.4)},40); } }); let rows={}; for(let i=0;i<165;i++){ X.b_prepare(0,0,0,0,0,0,0); X.b_solve(1/50); X.b_tidy(1/50,99,0); const m=X.b_reports(); see(); const r=new Float32Array(buf,X.b_reports_at(),m); for(let e=0;e<m;e+=8) if(r[e]===1){ const s=who[r[e+1]]; s.ax=r[e+3]; s.ay=r[e+4]; s.az=r[e+5]; rows[r[e+1]]=r[e+2]; } X.b_heard(); }
      data.set(new Float32Array(buf,X.b_picture(),LIVE*LEN)); who.forEach((s,i)=>{ if(rows[i]!==undefined&&isFinite(s.ay)) Q.learn({s,sp:js.spec(s.u)},rows[i],0,true); }); call('b_reset',[9],flat); call('b_settle',[]); }
    [away,who,knows]=kept; if(!away) bReset(); }
  function bRehearse(){ if(!up) return; bStock(); if(hot) return; hot=true; const us=[...new Set(men.map(s=>s.u))].filter(fleshed),n=gfx==='low'?8:16; if(!us.length) return; camera.getWorldDirection(v1); const x=camera.position.x+v1.x*9,z=camera.position.z+v1.z*9;
    for(let i=0;i<n;i++){ const s=was.soldier(us[i%us.length],1,x+i%4*.9,z+(i>>2)*.9,rnd(6.28)); s.y=H(s.x,s.z); s.st='dead'; make(s,i%2?{v:[rnd(-5,5),rnd(3,7),rnd(-5,5)]}:{bx:0,bz:1,hy:1.3,f:3}); } bClods(x,z,5); for(let i=0;i<50;i++){ if(i===25) bBlast(x+1,H(x,z),z+1,5,1); away?send(1/60):bStep(1/60); } bDraw(); bReset(); }
  function bodies(on){ up=on; if(on){ Object.assign(RAG,{reset:safe(bReset),take:safe(bTake),blast:safe(bBlast),shot:safe(bShot),step:safe(bStep),draw:safe(bDraw),stock:safe(bStock),rehearse:safe(bRehearse)}); Object.defineProperty(RAG,'live',{configurable:true,get:()=>({length:moving})}); } else for(const k of['reset','take','blast','shot','step','draw','stock','rehearse']) RAG[k]=js[k],Object.defineProperty(RAG,'live',count); }

  /* ---------- start ---------- */
  // A battle waits for the module as it waits for its ground and sky. If the module cannot run here, the JavaScript rules fight the battle and Rapier is fetched for the bodies.
  function use(){ take(); bodies(true); } const plain=loadBattle; loadBattle=b=>{ if(ready&&!C.on&&!C.off) use(); plain(b); };
  if(C.off) RAG.load(); pend++; bytes().then(start).then(()=>{ if(C.off) return; hire(); if(mode==='menu'){ use(); choose(battle); } },e=>{ C.failed=e; console.info('Core off: '+e.message); RAG.load(); }).finally(()=>{ seen++; progress?.(); });
  Object.defineProperties(C,{ready:{get:()=>ready},away:{get:()=>away},helper:{get:()=>({ok,busy,cost,share}),set:v=>{ ok=v; }}}); return Object.assign(C,{bytes,bodies,use,start,wire,take,leave,hear,inView,tell,see,clear,enrol,join,was,Man,Band,hand});
})();
