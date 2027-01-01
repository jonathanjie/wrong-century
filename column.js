// A battle without a front: an army strung out on the march, and an enemy who strikes from cover, goes back into it and strikes again.
// Switched on by data alone. battle.column = who marches, in order from the head; wave.amb = lies in wait and raids; wave.vol = throws for so many
// seconds; wave.at:'tail' = comes up behind the last man; wave.ruse = looks like a friend; wave.block = shuts the road; battle.once = no second pass.
// States added to a man: 'lurk' (crouched in cover, nobody on your side sees him) and 'back' (on his way to cover; he has not fled).
// s.mc = the section he marches with, s.band = the band he raids with.
const COLUMN=(()=>{
  let C=null,bands=[],E=[],carts=[],tickT=0,quiet=0,lastNote=-9,anyRaid=false,total=1,mesh=null;
  const S0={}; const trk=z=>T.L?.track?T.L.track(z):0,gapOf=u=>({auxcav:2.7,mule:2.6,wagon:9,varusstaff:1.7,follower:1.5}[u]||1.38),wide=u=>({auxcav:1.7,mule:1.6,follower:1.15}[u]||1.12);
  const fit=s=>live(s)&&s.st!=='flee'&&s.st!=='gone',foe=s=>s.side===1&&live(s)&&s.st!=='lurk'&&s.st!=='flee'&&!s.mask;

  /* ---------- drawing up ---------- */
  function form(b,q){ const c=b.column; C={...c,seg:[]}; let z=c.from; carts=[]; E=[];
    c.seg.forEach((g,i)=>{ const n=g.u==='wagon'?Math.max(1,Math.round(g.n*Math.sqrt(q))):Math.max(g.u==='varusstaff'?9:4,Math.round(g.n*q)),gap=gapOf(g.u),wd=wide(g.u),s0={i,u:g.u,z,v:0,len:(Math.ceil(n/g.w)-1)*gap,n,hot:0,stop:0,fill:1,L:[],done:false}; C.seg.push(s0);
      for(let k=0;k<n;k++){ const r=k/g.w|0,inRow=Math.min(g.w,n-r*g.w),mid=(k%g.w)===(inRow>>1); let u=g.u; if(u==='varusstaff') u=k<5?'lictor':k===5?'varus':k<9?'tribune9':'legionary9'; if(g.eagle&&r===1&&mid) u='aquilifer';
        const ride=UNITS[u].horse?1.35:1,lat=((k%g.w)-(inRow-1)/2)*wd*ride+rnd(-.13,.13),bk=r*gap*(g.u==='varusstaff'?1.35:1)+rnd(-.16,.16),Z=z-bk,s=soldier(u,0,trk(Z)+lat,Z,0); s.mc=s0; if(UNITS[u].horse&&UNITS[u].meek) s.sc*=u==='wagon'?.9:.82; s.lat=lat; s.back=bk; s.st='hold'; s.sp=.5; if(u==='varus') s.title='Varus'; s0.L.push(s); men.push(s);
        if(u==='aquilifer') E.push({name:g.eagle,by:s,x:s.x,z:s.z,st:'up',t:0}); if(u==='wagon') carts.push({s,x:trk(Z-4)+lat,z:Z-4,yaw:0,roll:0,hurt:0,broke:0,rot:rnd(6)}); }
      z-=s0.len+(g.u==='wagon'?6.5:1.7); });
    build(); }
  // Men of an ambush lie scattered in cover, in bands of about thirty-five.
  function start(b){ bands=[]; tickT=quiet=0; lastNote=-9; lastCome=-99; anyRaid=false; if(!b.column){ C=null; E=[]; carts=[]; } const by=new Map(); if(C){ const w=waves.filter(w=>w.amb).pop(); for(const s of men) if(s.boss&&w){ s.w=w; s.st='stand'; s.hold=true; s.y=H(s.x,s.z); } } // he watches from the knoll until the last of his people have come
    for(const s of men){ if(!s.w||!s.w.amb) continue; if(s.boss) continue; (by.get(s.w)||by.set(s.w,[]).get(s.w)).push(s); }
    for(const[w,L]of by){ const sd=Math.sin((w.a||0)*Math.PI/180)>=0?1:-1; L.sort((p,q)=>p.z-q.z); const k=Math.max(1,Math.round(L.length/(w.block?999:36))); for(let i=0;i<k;i++){ const A=L.slice(Math.round(i*L.length/k),Math.round((i+1)*L.length/k)),bd={L:A,w,side:sd,st:'lurk',t:1e9,ready:false,n:A.length,hit:0,contact:0}; A.forEach((s,j)=>{ s.band=bd; s.st='lurk'; s.x=sd>0?Math.max(39.5,s.x+rnd(-2.5,9)):Math.min(-42,s.x+rnd(-5,4)); s.x=laneX(s.x,-.5); s.z+=rnd(-1.6,1.6); for(let n=0;n<4&&T.L?.dense&&inTrunk(s.x,-1e9,s.z,.5);n++) s.x+=.9; s.hx=s.x; s.hz=s.z; s.yaw=s.hd=-sd*1.5708+rnd(-.4,.4); s.cr=.95; s.y=H(s.x,s.z); if(w.block) s.post={x:(j%14-6.5)*1.25+rnd(-.2,.2),z:(w.pz||118)+(j/14|0)*1.5}; }); bd.z=A[A.length>>1].z; bands.push(bd); } }
    total=Math.max(1,men.filter(s=>!s.side&&!s.d.meek).length); if(army&&C) army[0].n=total; }
  let lastCome=-99; function arrive(w){ lastCome=time; for(const b of bands) if(b.w===w){ b.ready=true; b.t=rnd(0,4); } if(w.amb) for(const s of men) if(s.w===w&&s.boss){ s.hold=false; s.st='adv'; }
    if(w.at==='tail'){ let z=1e9; for(const s of men) if(!s.side&&s.mc&&fit(s)) z=Math.min(z,s.z); if(z>1e8) z=0; z=Math.max(z,-170); const mv=o=>{ o.z+=z; o.x+=trk(o.z); }; for(const s of men) if(s.w===w){ mv(s); s.hx=s.x; s.hz=s.z; } for(const g of GR) if(g.w===w) mv(g); } }

  /* ---------- one man ---------- */
  const goal={x:0,z:0}; function slotOf(s){ goal.z=s.mc.z-s.back; goal.x=trk(goal.z)+s.lat; return goal; }
  // Called from think(), twice a second. What he wants to do within the column or the band.
  function mind(s){ const d=s.d; if(s.mask&&(s.td<15||s.hp<d.hp||army[1].broke)) show(s.w,s); if(s.st==='lurk'||s.st==='back'){ s.nv=Math.min(1,s.nv+.06); return; }
    if(s.mc){ if(d.meek){ s.nv=1; s.st=d.horse?'hold':s.td<10&&!s.mc.v?'cower':'hold'; s.flinch=Math.min(s.flinch||0,.3); return; } if(s.st!=='adv'&&s.st!=='hold') return; const g=slotOf(s),e=Math.hypot(g.x-s.x,g.z-s.z),far=d.h>2?17:9; s.st=s.tg&&!s.fetch&&s.td<(s.mc.hot?d.h>2?13:8.5:4.5)&&e<far?'adv':'hold'; return; }
    if(s.post&&s.band&&s.band.st==='raid'&&(s.st==='adv'||s.st==='stand')) s.st='adv'; }
  function show(w,s){ let n=0; for(const q of men) if(q.w===w&&q.mask){ q.mask=0; q.cd=rnd(.4,1.4); n++; } if(n) tell(s.x,s.z); }
  const tell=(x,z)=>{ if(mode!=='play'||time-lastNote<5) return; lastNote=time; HUD.note('in',Math.atan2(x-P.x,z-P.z)); };
  // Called from steer() in ranks.js every step. True = he goes where this says.
  function steer(s,T2,dd,dt){ if(s.band){ const b=s.band; if(s.st==='lurk'){ SV=0; SF=Math.atan2(trk(s.z)-s.x,rnd(-.01,.01)+(s.seed-.5)*18); return true; }
      if(s.st==='back'){ const ex=s.gx-s.x,ez=s.gz-s.z,e=Math.hypot(ex,ez); if(e<1.4){ if(s.thief) return true; s.st='lurk'; s.hx=s.x; s.hz=s.z; SV=0; return true; } SF=Math.atan2(ex,ez); SV=s.d.spd*1.32*(s.thief?.82:1); return true; }
      if(s.up>.6&&s.st==='adv'){ SF=-b.side*1.5708; SV=s.d.spd*.8; return true; } // nobody stops on top of the palisade
      if(s.post&&s.st==='adv'&&!s.tp&&s.td>11&&b.st==='raid'){ const px=trk(s.post.z)+s.post.x,ex=px-s.x,ez=s.post.z-s.z,e=Math.hypot(ex,ez); if(e<.6){ SV=0; SF=Math.PI; } else { SF=Math.atan2(ex,ez); SV=Math.min(s.d.spd*1.05,e*2); } return true; } return false; }
    const g=s.mc; if(s.st!=='hold') return false; s.veer=null; s.rear=0; if(s.fetch){ const e=s.fetch,ex=e.x-s.x,ez=e.z-s.z; SF=Math.atan2(ex,ez); SV=Math.hypot(ex,ez)<.8?0:s.d.spd*1.3; return true; }
    slotOf(s); const ex=goal.x-s.x,ez=goal.z-s.z,e=Math.hypot(ex,ez),sl=(trk(goal.z+1)-trk(goal.z-1))/2; s.ls=0;
    if(e<2.3){ const lx=clamp(ex*1.2,-.8,.8)*(g.v>.05||Math.abs(ex)>.35?1:0),f=g.v>.05||Math.abs(ez)>.4?clamp(g.v+ez*.9,g.v>.05?0:-.5,g.v+1.1):0; s.x+=lx*dt; s.ls=lx*.5; SV=f; if(g.v>.05||Math.abs(f)>.15) SF=Math.atan2(sl,1); else if(T2&&s.td<48&&!s.d.meek) SF=Math.atan2(T2.x-s.x,T2.z-s.z); else SF=s.d.horse||s.d.meek?Math.atan2(sl,1):Math.abs(s.lat)>1.4?Math.sign(s.lat)*1.45:s.hd; return true; }
    SF=Math.atan2(ex+sl*g.v,ez+g.v); SV=Math.min(s.d.spd*1.15,g.v+e*.8); return true; }

  /* ---------- the march ---------- */
  function march(dt){ const Q=C.seg; let prev=null; for(const g of Q){ if(g.done) continue; g.stop-=dt; let v=g.hot||g.stop>0?0:anyRaid?C.speed:C.lull; if(prev){ const room=prev.z-prev.len*prev.fill-g.z-(prev.u==='wagon'?6.5:1.7); v=Math.min(v*(room>3?1.55:1),Math.max(0,room*.9+prev.v*.6)); } g.v=lerp(g.v,v,1-Math.exp(-dt*1.6)); if(g.v<.03) g.v=0; g.z+=g.v*dt; prev=g; } }
  function look4(){ for(const g of C.seg){ if(g.done) continue; let n=0,last=0; for(const s of g.L){ if(s.st==='gone'||s.st==='dead'||s.st==='hurt') continue; if(s.z>C.exit&&s.st!=='flee'&&s.mc){ s.st='gone'; if(!s.d.meek) s.safe=1; continue; } n++; last=Math.max(last,s.back); } g.left=n; g.fill=g.len?last/g.len:1; if(!n){ g.done=true; continue; }
      const z1=g.z+6,z0=g.z-g.len*g.fill-5; let h=0; for(const s of men) if(s.z>z0&&s.z<z1&&foe(s)&&s.st!=='back'&&Math.abs(s.x-trk(s.z))<11) h++; g.hot=h>=Math.max(2,n*(g.hot?.05:.09))?1:0; } }

  /* ---------- the raids ---------- */
  // At most two places are attacked at once. A band shows itself a few seconds before: birds go up, the brush stirs. Then it comes, fights for a while,
  // goes back among the trees and turns up again somewhere else along the column. A section that has stopped draws the next one.
  const mid=b=>{ let x=0,z=0,n=0; for(const s of b.L) if(live(s)){ x+=s.x; z+=s.z; n++; } return n?[x/n,z/n,n]:[0,0,0]; };
  function birds(x,z){ const y=H(x,z); for(let i=0;i<9;i++) puff(x+rnd(-5,5),y+rnd(5,11),z+rnd(-5,5),rnd(-3,3),rnd(3,6),rnd(-3,3),{c:[.02,.02,.022],s:rnd(.12,.24),l:rnd(1.6,2.8),a:.9,k:.3}); for(let i=0;i<8;i++) puff(x+rnd(-5,5),y+rnd(.5,2),z+rnd(-5,5),rnd(-.8,.8),rnd(.2,1),rnd(-.8,.8),{c:[.09,.085,.03],s:.14,l:rnd(.7,1.5),a:.9,g:2}); if(Snd.ctx){ const f=Snd.from?.(x,z,1); Snd.noise(0,.9,2300,900,.16,'bandpass',.8,f?.n); } }
  function direct(){ const on=bands.filter(b=>b.st==='raid'||b.st==='tell'); anyRaid=on.length>0; if(!anyRaid) quiet+=.25; else quiet=0; const last=!waves.some(w=>!w.done),cap=(2+Math.min(2,time/65|0))*(last?1.5:1);
    for(const b of bands){ const[x,z,n]=mid(b); b.z=z; b.x=x; b.left=n; if(!n) continue;
      if(n<6&&b.n>11&&!b.post&&b.st==='lurk'){ const o=bands.find(q=>q!==b&&q.side===b.side&&q.left>5&&q.st==='lurk'); if(o){ for(const s of b.L) if(live(s)){ s.band=o; o.L.push(s); const p=pickCover(o.side,o.z); s.gx=p[0]; s.gz=p[1]; s.st='back'; } b.L=[]; continue; } }
      if(b.st==='lurk'){ // found out, or shot at: no reason to wait
        let sp=b.seen!==undefined&&n<b.seen||b.L.some(s=>s.hp<s.d.hp&&!s.old&&(s.old=1)); b.seen=n; if(!sp&&P.alive&&mode==='play'&&K.eye) sp=b.L.some(s=>live(s)&&(s.x-P.x)**2+(s.z-P.z)**2<130); if(sp&&time>2){ spring(b,x,z); continue; }
        b.t-=.25; if(!b.ready||b.t>0) continue; if(b.w.block){ spring(b,x,z); continue; } const near=on.some(o=>Math.abs(o.z-z)<42),sites=on.reduce((a,o)=>{ if(!a.some(q=>Math.abs(q-o.z)<42)) a.push(o.z); return a; },[]).length; if(on.length>=cap||!near&&sites>1||!near&&on.length&&time-(S0.open||0)<7||quiet<8&&!on.length&&time>12) continue;
        if(!C||C.seg.some(g=>!g.done&&z<g.z+22&&z>g.z-g.len-22)){ b.st='tell'; b.t=rnd(3,4.4); on.push(b); S0.open=time; birds(x-b.side*2,z); } else { move(b); } }
      else if(b.st==='tell'){ b.t-=.25; if(b.t<=0) spring(b,x,z); }
      else if(b.st==='raid'){ if(b.w.block){ continue; } b.age+=.25; let c=0; for(const s of b.L) if(fit(s)&&s.td<4.5) c++; if(c>n*.15||b.w.vol&&b.age>3) b.contact+=.25; if(b.contact>(b.w.vol||b.dur)||b.age>46||n<b.n0*.58){ b.n0=n; fall(b); } }
      else if(b.st==='back'){ b.t-=.25; if(b.t<0||b.L.every(s=>s.st!=='back')){ for(const s of b.L) if(s.st==='back'&&!s.thief) s.st='lurk'; b.st='lurk'; b.seen=undefined; b.t=rnd(7,13)*(last?.6:1); } } } }
  function spring(b,x,z){ b.st='raid'; b.age=b.contact=0; b.dur=rnd(9,15); b.n0=b.left||b.L.length; b.ready=true; for(const s of b.L) if(s.st==='lurk'||s.st==='back'&&!s.thief){ s.st='adv'; s.th=rnd(.3); s.nv=Math.max(s.nv,.8); } tell(x,z); if(Snd.ctx) for(let i=0;i<3;i++) Snd.cry(Math.hypot(x-P.x,z-P.z),false,x+rnd(-6,6),z+rnd(-6,6)); }
  function pickCover(side,z){ let x=0,Z=0; for(let i=0;i<8;i++){ x=side>0?rnd(41,55):-rnd(43,55); Z=clamp(z+rnd(-15,15),-118,118); if(!(T.L?.dense&&inTrunk(x,-1e9,Z,.5))) break; } return [x,Z]; }
  function move(b){ let z=b.z; if(C){ const Q=C.seg.filter(g=>!g.done&&g.z-g.len<112),h=Q.filter(g=>g.hot||!g.v),g=(h.length&&Math.random()<.6?h:Q)[Math.random()*(h.length&&Q.length?1:Q.length)|0]||Q[0]; if(g) z=g.z-g.len*Math.random(); } z=clamp(z,b.z-52,b.z+52); if(Math.abs(z-b.z)<24) z=b.z+(z<b.z?-1:1)*rnd(26,44); b.st='back'; b.t=24; for(const s of b.L) if(live(s)&&s.st!=='flee'&&!s.thief){ [s.gx,s.gz]=pickCover(b.side,z); s.st='back'; } }
  function fall(b){ move(b); }

  /* ---------- the eagles ---------- */
  function eagles(dt){ for(const e of E){ if(e.st==='lost'||e.st==='safe') continue; if(e.by==='P'){ e.x=P.x-Math.sin(P.yaw)*.7+Math.cos(P.yaw)*.4; e.z=P.z-Math.cos(P.yaw)*.7-Math.sin(P.yaw)*.4; if(!P.alive){ drop(e); continue; } const s=nearest(P.x,P.z,5,0); if(s&&!s.d.horse&&fit(s)&&s.mc) give(e,s); continue; }
      const s=e.by; if(s){ if(s.st==='gone'){ if(s.safe){ e.st='safe'; HUD.note('saved'); } else drop(e); continue; } if(!live(s)){ drop(e); continue; } e.x=s.x-Math.cos(s.yaw)*.29+Math.sin(s.yaw)*.3; e.z=s.z+Math.sin(s.yaw)*.29+Math.cos(s.yaw)*.3; if(s.side){ if(s.st!=='back'){ s.st='back'; s.gx=116; s.gz=s.z; } if(s.x>100){ e.st='lost'; e.by=null; s.st='gone'; HUD.note('eagle'); shock(e.x,e.z,400,.35,'eagle',0); } } continue; }
      // on the ground: whoever gets there first. You count.
      e.t+=dt; if(P.alive&&K.eye&&Math.hypot(P.x-e.x,P.z-e.z)<2.2){ e.by='P'; e.st='up'; HUD.note('saved'); free(e); continue; }
      if((e.w=(e.w||0)-dt)<0){ e.w=.5; if(!e.go||!fit(e.go)){ let b=null,bd=20; for(const q of men) if(q.mc&&!q.side&&!q.d.meek&&!q.d.horse&&fit(q)&&!E.some(o=>o.by===q)){ const l=Math.hypot(q.x-e.x,q.z-e.z); if(l<bd){ bd=l; b=q; } } free(e); if(b){ b.fetch=e; e.go=b; } } if(e.t>1.2) for(const q of men) if(q.side&&q.band&&q.st==='adv'&&!q.d.horse&&!q.boss&&Math.hypot(q.x-e.x,q.z-e.z)<2.3){ free(e); e.by=q; e.st='taken'; q.thief=1; q.st='back'; q.gx=116; q.gz=q.z; lastNote=time; HUD.note('eagle',Math.atan2(q.x-P.x,q.z-P.z)); break; } }
      if(e.go&&!e.by&&Math.hypot(e.go.x-e.x,e.go.z-e.z)<1.3) give(e,e.go); } }
  const free=e=>{ if(e.go) e.go.fetch=null; e.go=null; },give=(e,s)=>{ free(e); s.fetch=null; e.by=s; e.st='up'; s.nv=1; },drop=e=>{ if(e.by&&e.by!=='P') e.by.thief=0; e.by=null; e.st='down'; e.t=0; };
  const verdict=()=>{ if(!C) return 0; if(E.length&&E.every(e=>e.st==='lost')) return -1; let n=0; for(const s of men) if(s.safe) n++; return n>=total*(C.share||.6)?1:0; };

  /* ---------- wagons ---------- */
  function roll(dt){ for(const c of carts){ const s=c.s; if(!c.broke){ const ex=s.x-c.x,ez=s.z-c.z,l=Math.hypot(ex,ez)||1,L=3.75,m=l-L; if(s.st==='gone'){ c.gone=true; continue; } if(Math.abs(m)>.002){ c.x+=ex/l*m; c.z+=ez/l*m; c.rot+=m/.58; } c.yaw=Math.atan2(s.x-c.x,s.z-c.z); }
      const i=gi(c.x),j=gi(c.z); let n=0; for(let a=j-1;a<=j+1;a++) for(let b=i-1;b<=i+1;b++){ if(a<0||b<0||a>=GN||b>=GN) continue; for(let k=grid[a*GN+b];k>=0;k=nxt[k]){ const q=men[k]; if(q===s||q.d.h>2) continue; const dx=q.x-c.x,dz=q.z-c.z,f=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),r=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw); if(Math.abs(f)<1.75&&Math.abs(r)<1.25){ const o=(1.25-Math.abs(r))*Math.sign(r||1)*.3; q.x+=Math.cos(c.yaw)*o; q.z-=Math.sin(c.yaw)*o; } if(q.side&&q.st==='adv'&&dx*dx+dz*dz<9) n++; } }
      if(!c.broke&&(c.hurt+=Math.min(4,n)*dt)>13){ c.broke=1; s.mc.stop=6; if(Snd.ctx) Snd.noise(0,.5,700,120,.5); for(let k=0;k<8;k++) puff(c.x+rnd(-1,1),H(c.x,c.z)+rnd(.3,1.4),c.z+rnd(-1,1),rnd(-1,1),rnd(.5,2),rnd(-1,1),{c:DUST(),s:.5,gr:1.1,l:1.1,a:.5}); } if(c.broke) c.roll=lerp(c.roll,.34,1-Math.exp(-dt*4)); } }

  /* ---------- pictures: carts and eagles ---------- */
  function build(){ const geo=K=>Object.entries(K.g).map(([k,s])=>{ const b=new THREE.BufferGeometry(); for(const[n,a,z]of[['position',s.p,3],['normal',s.n,3],['uv',s.u,2],['color',s.c,3]]) b.setAttribute(n,new THREE.Float32BufferAttribute(a,z)); return [b,kitMat(k)]; }),inst=(L,n)=>L.map(([g,m])=>{ const o=new THREE.InstancedMesh(g,m,n); o.castShadow=o.receiveShadow=true; o.frustumCulled=false; o.name='baggage'; land.add(o); return o; }),W=0x6d583e;
    const K=new Kit(); K.at(0,0,0); K.box('plank',-.72,.72,.74,.82,-1.35,1.35,W); for(const s of[1,-1]){ for(const y of[.84,1.04]) K.box('plank',s*.72-.03,s*.72+.03,y,y+.17,-1.35,1.35,W,{u:y*3}); for(const z of[-1.2,0,1.2]) K.box('plank',s*.77-.035,s*.77+.035,.7,1.3,z-.04,z+.04,0x54432f); } for(const z of[-1.35,1.35]) K.box('plank',-.72,.72,.84,1.2,z-.03,z+.03,W); K.box('plank',-.05,.05,.66,.76,-1.3,2.3,0x54432f); K.box('plank',-.09,.09,.5,.72,-.09,.09,0x54432f);
    const n=gfx==='low'?6:12,h=gfx==='low'?3:7,A=i=>{ const a=-1.45+2.9*i/n; return [Math.sin(a)*.8,1.12+Math.cos(a)*.72]; }; for(let i=0;i<n;i++) for(let j=0;j<h;j++){ const z=k=>1.5-3*k/h,P=(i,j)=>{ const[x,y]=A(i),q=1-.035*Math.sin(j/h*Math.PI*6)**2; return [x*q,1.12+(y-1.12)*q,z(j)]; }; K.face('plaster',[P(i,j),P(i,j+1),P(i+1,j+1),P(i+1,j)].reverse(),[[i*.2,j*.43],[i*.2,j*.43+.43],[i*.2+.2,j*.43+.43],[i*.2+.2,j*.43]].reverse(),0x6b5a44,.06); }
    K.face('plain',Array.from({length:n+1},(_,i)=>[...A(i).map((v,k)=>k?1.12+(v-1.12)*.97:v*.97),-1.38]),Array.from({length:n+1},()=>[0,0]),0x1a1510,0); const cart=inst(geo(K),Math.max(1,carts.length));
    const Wk=new Kit(),sg=gfx==='low'?10:18; for(const s of[1,-1]){ for(let i=0;i<sg;i++){ const a=i/sg*6.28319,b=(i+1)/sg*6.28319,p=(a,r,x)=>[s*.86+x,Math.sin(a)*r,Math.cos(a)*r]; for(const[q,m,r,c]of[[1,'plank',.57,W],[-1,'plank',.47,W]]) Wk.face(m,(q>0?[p(a,r,-.05),p(b,r,-.05),p(b,r,.05),p(a,r,.05)]:[p(a,r,.05),p(b,r,.05),p(b,r,-.05),p(a,r,-.05)]),[[0,0],[.1,0],[.1,.1],[0,.1]],c); for(const q of[1,-1]){ const F=[p(a,.47,q*.05),p(a,.57,q*.05),p(b,.57,q*.05),p(b,.47,q*.05)]; Wk.face('plank',q>0?F:F.reverse(),[[0,0],[0,.1],[.2,.1],[.2,0]],W); } Wk.face('plain',[p(a,.585,-.045),p(b,.585,-.045),p(b,.585,.045),p(a,.585,.045)],[[0,0],[1,0],[1,1],[0,1]],0x35322f); } for(let i=0;i<4;i++){ Wk.at(s*.86,0,0,0,i*.7854); Wk.box('plank',-.025,.025,-.5,.5,-.03,.03,0x7a6246,{up:1}); } Wk.at(0,0,0); Wk.box('plank',s*.86-.1,s*.86+.1,-.08,.08,-.08,.08,0x54432f); } Wk.box('plank',-.8,.8,-.05,.05,-.05,.05,0x54432f); const wheel=inst(geo(Wk),Math.max(1,carts.length));
    // the eagle: wings up, gilt, a hand and a half high, on a pole taller than a man
    const b=new Build(2),Q=new Build(2),GD=0xd9a83c; b.sph(.05,GD,0,2.82,0,{s:[.85,1.25,1],rx:.25}); b.sph(.03,GD,0,2.9,.045,{}); b.cyl(.002,.012,.035,GD,0,2.893,.082,{rx:1.75}); b.cyl(.02,.045,.09,GD,0,2.765,-.055,{rx:-.9,s:[1,1,.5]}); for(const s of[1,-1]){ for(let i=0;i<7;i++){ const t=i/6; b.box(.021,.17-.055*t,.008,GD,s*(.045+.017*i),2.87+.062*Math.sin(t*1.7)+.03,-.015-.01*i,{rz:-s*(.2+.5*t)}); } b.bone([s*.03,2.84,0],[s*.13,2.92,-.03],.016,.01,GD); b.bone([s*.02,2.77,.01],[s*.025,2.72,.02],.01,.013,GD); } b.cyl(.014,.014,.17,GD,0,2.705,.02,{rz:1.5708}); b.box(.15,.03,.07,GD,0,2.68,.01); b.cyl(.03,.05,.08,GD,0,2.62,0); Q.cyl(.0155,.019,2.6,0x5a4028,0,1.32,0); Q.cyl(.002,.02,.14,0x6f6a62,0,-.04,0); for(const s of[1,-1]) Q.bone([0,1.02,0],[s*.13,1.0,0],.01,.012,0x5a4028);
    const gold=S0.gold??=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.9,roughness:.32,envMapIntensity:1.6}),wood=S0.wood??=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7}); const eg=inst([[b.done(),gold],[Q.done(),wood]],Math.max(1,E.length)); mesh={cart,wheel,eg,land}; }
  const M1=new THREE.Matrix4(),q1=new THREE.Quaternion(),e1=new THREE.Euler(0,0,0,'YXZ'),v1=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
  function draw(dt){ if(!mesh||mesh.land!==land) return; const set=(L,i)=>{ for(const m of L) m.setMatrixAt(i,M1); },end=(L,n)=>{ for(const m of L){ m.count=n; m.instanceMatrix.needsUpdate=true; } }; let n=0; for(const c of carts){ if(c.gone) continue; const y=H(c.x,c.z),f=1.2,p=Math.atan2(H(c.x-Math.sin(c.yaw)*f,c.z-Math.cos(c.yaw)*f)-H(c.x+Math.sin(c.yaw)*f,c.z+Math.cos(c.yaw)*f),2*f),r=Math.atan2(H(c.x+Math.cos(c.yaw)*.8,c.z-Math.sin(c.yaw)*.8)-H(c.x-Math.cos(c.yaw)*.8,c.z+Math.sin(c.yaw)*.8),1.6)+c.roll; M1.compose(v1.set(c.x,y-c.roll*.5,c.z),q1.setFromEuler(e1.set(p,c.yaw,r)),one); set(mesh.cart,n); M1.compose(v1.set(c.x,y+.58-c.roll*.5,c.z),q1.setFromEuler(e1.set(p,c.yaw,r)),one); { const R=new THREE.Matrix4().makeRotationX(c.rot); M1.multiply(R); } set(mesh.wheel,n); n++; } end(mesh.cart,n); end(mesh.wheel,n);
    n=0; for(const e of E){ if(e.st==='lost'||e.st==='safe') continue; const s=e.by,dn=e.st==='down'; if(s&&s!=='P'&&mode!=='play'){ e.x=s.x-Math.cos(s.yaw)*.29+Math.sin(s.yaw)*.3; e.z=s.z+Math.sin(s.yaw)*.29+Math.cos(s.yaw)*.3; } M1.compose(v1.set(e.x,H(e.x,e.z)+(dn?.12:0),e.z),q1.setFromEuler(e1.set(dn?1.5:.03*Math.sin(time*2.1)+(e.st==='taken'?.5:0),s&&s!=='P'?s.yaw:e.x,.03*Math.sin(time*1.6+e.x))),one); set(mesh.eg,n++); } end(mesh.eg,n); }

  function step(dt){ if(!C&&!bands.length) return; if(C){ march(dt); roll(dt); eagles(dt); } if((tickT-=dt)>0) return; tickT=.25; if(C) look4(); direct(); }
  // A man of a band that has not been called on yet.
  const unseen=s=>!!s.band&&!s.band.ready;
  // The tribes do not give up while somebody is still on his way, nor in the half minute after the last of them has come.
  const fresh=()=>time-lastCome<25;
  const aloof=s=>!!C&&!!s.boss&&!!s.hold;
  return {aloof,unseen,fresh,form,start,arrive,step,steer,mind,draw,verdict,past:s=>T.L?.lo!==undefined&&(s.x>T.L.hi-1.5||s.x<T.L.lo+1.5),get eagles(){ return E; },get carts(){ return carts; },get bands(){ return bands; },get col(){ return C; },get total(){ return total; }}; })();
