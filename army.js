// Armies of thousands.
// Each company has a mind of its own: where it stands, whom it goes for, when it charges, draws breath, wavers and runs.
// Men close to you live every moment in full (stepMan in game.js, ranks.js). The rest, marked s.far, think at the same pace
// and by the same rules, but decide their steps about eight times a second and glide in between. Nobody can tell from there.

/* ---------- size and room ---------- */
// How many men this device can carry, and what share of the numbers in battles.js that makes.
const HOST=()=>(gfx==='high'?6200:gfx==='medium'?3400:1400)*PERF.room;
const SHARE=()=>gfx==='high'?1:gfx==='medium'?.6:.25;
// Past this line a man has left the battle.
const offField=(x,z)=>T.kind==='pass'?Math.abs(z)>256:x*x+z*z>248*248||T.L?.seaY!==undefined&&H(x,z)<T.L.seaY-1.1; // or waded out to the boats

/* ---------- orders of battle ---------- */
const spaceOf=d=>d.gun?9:d.front?d.front.gap:d.h>4?8:d.h>2.3?2.3:1.25;
// Turns the lines of battles.js into companies: {u,side,n,w,gap,x,z,hd,W}. W is the wave they belong to.
function orders(b){
  const big=b.custom?1:Math.min({marine:.9,gunner:.92,tank:1.05,apache:1.25}[kitId],{pass:1,woods:1.1}[b.terrain]||2)*(b.even?.[kitId]||1)*(gfx==='low'&&(b.even?.low?.[kitId]||+b.even?.low)||1),all=[...b.allies.map(e=>[e,0]),...b.waves.map(e=>[e,1])],beast=e=>UNITS[e.u].h>4||!!UNITS[e.u].gun,Q=LANDS[b.terrain];
  let q=b.custom?1:SHARE(),sum=0; for(const[e,side]of all) sum+=e.n*(beast(e)?1:q*(side?big:1)); if(sum>HOST()) q*=HOST()/sum;
  const out=[],waves=[],used={},more=b.custom?0:({marine:.12,gunner:.25,tank:.5,apache:.9}[kitId]*(b.whip&&kitId==='gunner'?1.5:1)+(1-SHARE())*1.1)*({pass:{tank:2.7,apache:1.9},woods:{tank:2,apache:1.9}}[b.terrain]?.[kitId]||(b.terrain==='pass'||b.terrain==='woods'?1.3:1));
  // Battles from the builder only say how many. They are drawn up in companies of about 130, in as many lines as it takes, each group behind the last.
  const plain=(e,side,n,d,gap,W)=>{ const a=(e.a||0)*Math.PI/180,sa=Math.sin(a),ca=Math.cos(a),room=Q?Q.room[side]:b.terrain==='pass'?44:b.terrain==='woods'?96:210,key=side+':'+Math.round((e.a||0)/15),back=side?1:-1,w=Math.min(e.w||34,Math.floor(room/gap)-1,Math.max(6,Math.round(Math.sqrt(n*4)))),per=Math.min(n,Math.max(w*4,130)),fit=Math.max(1,Math.floor((room+5)/((w-1)*gap+5)));
    let D=e.d??Q?.at.ally??(b.terrain==='hill'?-6:b.advance?2:6),left=n; if(used[key]!==undefined) D=side?Math.max(D,used[key]):Math.min(D,used[key]); while(left>0){ const c=Math.min(fit,Math.max(1,Math.round(left/per))),m=Math.min(left,c*per*1.35); let k=Math.round(m); left-=k; if(left<w*2){ k+=left; left=0; } const rows=Math.ceil(k/c/w); for(let i=0;i<c;i++){ const o=Math.round(k/(c-i)); k-=o; const l=(i-(c-1)/2)*((w-1)*gap+5); out.push({u:e.u,side,n:o,w,gap,x:sa*D+ca*l,z:ca*D-sa*l,hd:a+(side?Math.PI:0),W,res:!side&&out.some(q=>!q.side)&&D<(e.d??6)-8}); } D+=back*(rows*gap*1.15+9); } used[key]=D; };
  for(const[e,side]of all){
    const d=UNITS[e.u],gap=e.gap||spaceOf(d),n=Math.max(e.least||1,Math.round(e.n*(beast(e)?Math.max(.4,Math.sqrt(q)):q*(side?big:1)))),W=side?{...e,n,done:false}:null; if(W) waves.push(W);
    // smaller armies keep their shape: fewer companies, and narrower ones
    let c=e.c||1,w=e.w||20; if(q<1&&e.c) { const m=c*Math.pow(q,.35); c=c%2?Math.max(1,Math.round(m)):Math.max(2,2*Math.round(m/2)); } // an even number keeps the gap in the middle, where you stand
    if(!e.c&&!beast(e)&&!e.ring){ if(!side&&n>40&&b.waves.some(w=>w.ring)){ const m=Math.round(n/4),f=Math.min(w,Math.round(Math.sqrt(m*4)))*gap/2+5; for(const s of[0,90,180,270]) plain({...e,a:s,d:f,w:Math.round((f-5)*2/gap)},0,m,d,gap,null); } // surrounded: a hollow square
      else plain(side&&used.ring?{...e,d:Math.max(e.d||0,used.ring)}:e,side,n,d,gap,W); continue; }
    if(!beast(e)&&e.c){ const per=n/c; w=Math.min(w,Math.max(6,Math.round(Math.sqrt(per*(e.w?e.w/Math.max(2,e.n/(e.c||c)/e.w):4))))); if(b.terrain==='pass') w=Math.min(w,Math.floor(44/c/gap)-(c>1?2:0)); }
    let far=e.d; if(e.ring){ far=Math.max(e.d,used.ring||0); c=clamp(Math.round(n/110),3,14); w=Math.min(w,Math.max(6,Math.floor(6.283*far/c/gap-4))); used.ring=far+Math.ceil(n/c/w)*gap*1.15+10; }
    const wide=(w-1)*gap+(e.space??5); let left=n;
    for(let i=0;i<c;i++){ const k=Math.round(left/(c-i)); left-=k; if(k<1) continue; const a=(e.a||0)*Math.PI/180+(e.ring?i/c*6.283:0),l=e.ring?0:(i-(c-1)/2)*wide+(e.x||0),D=far??Q?.at.ally??(b.terrain==='hill'?-6:b.advance?2:6),sa=Math.sin(a),ca=Math.cos(a);
      out.push({u:e.u,side,n:k,w,gap,x:sa*D+ca*l,z:ca*D-sa*l,hd:a+(side?Math.PI:0),W,res:!!e.res,go:e.go}); } }
  // Behind the army you see there is more of it, out of sight beyond the rim, and the better your weapons the more. It comes over the crest as the field empties.
  const foot=b.waves.filter(e=>!beast(e)&&!UNITS[e.u].horse&&!(UNITS[e.u].rng?.d>(Q?70:50))&&!e.ring),tot=out.reduce((s,c)=>s+(c.side?c.n:0),0); let owe=Math.min(Math.round(tot*more),11500-tot),k=0; const narrow=b.terrain==='pass'||b.terrain==='woods';
  const from=Q?.late||268; while(owe>20&&foot.length){ const e=foot[(k*2+1)%foot.length],d=UNITS[e.u],gap=spaceOf(d),per=Math.min(owe,Math.max(24,Math.round((narrow?260:150)*Math.max(.3,q)))),cols=Math.min(narrow?17:28,Math.max(8,Math.round(Math.sqrt(per*4)))),a=narrow?0:[0,.3,-.3,.6,-.6][k%5],W={t:20+k*9,u:e.u,a:a*57.3,late:1,n:0,done:false},c=narrow?2:1; for(let i=0;i<c;i++){ const n=Math.round(per/c),l=(i-(c-1)/2)*(cols*gap+3); W.n+=n; out.push({u:e.u,side:1,n,w:cols,gap,x:Math.sin(a)*from+Math.cos(a)*l,z:Math.cos(a)*from-Math.sin(a)*l,hd:a+Math.PI,W,res:false}); } owe-=per; k++; waves.push(W); }
  return {out,waves}; }
let ORD={out:[],waves:[]};
// Nobody waits, marches or aims a gun in a wood: is this spot needed by a company, or on its way to the middle?
function trodden(x,z){ for(const c of ORD.out){ if(c.W&&c.W.late) continue; const r=(c.w-1)*c.gap/2+9,l2=c.x*c.x+c.z*c.z||1,t=clamp((x*c.x+z*c.z)/l2,0,1.0),ex=x-c.x*t,ez=z-c.z*t,back=c.n/c.w*c.gap*1.2; if(ex*ex+ez*ez<r*r) return true; const fx=Math.sin(c.hd),fz=Math.cos(c.hd),a=(x-c.x)*fx+(z-c.z)*fz,o=(x-c.x)*fz-(z-c.z)*fx; if(a<8&&a>-back-9&&Math.abs(o)<r) return true; } return false; }

/* ---------- companies ---------- */
let GR=[],HOT=[[],[]]; // all companies, and by side those still in order
function enlist(){ // fills men[] and GR from ORD
  GR=[]; lainT=0; layObstacles(); CREW.reset();
  for(const c of ORD.out){ const d=UNITS[c.u],L=[],fx=Math.sin(c.hd),fz=Math.cos(c.hd),rg=c.gap*1.15;
    const loose=c.n<5||d.gun||d.h>4,cols=Math.min(c.w,c.n);
    for(let i=0;i<c.n;i++){ const r=i/cols|0,inRow=Math.min(cols,c.n-r*cols),a=(i%cols-(inRow-1)/2)*c.gap+rnd(-.14,.14),e=-r*rg+rnd(-.16,.16),s=soldier(c.u,c.side,c.x+fz*a+fx*e,c.z-fx*a+fz*e,c.hd,c.W); s.st=c.W&&c.W.late?'wait':c.side?'stand':'hold'; s.y=H(s.x,s.z); s.nx=rnd(.13); s.far=true; L.push(s); men.push(s); if(d.gun) CREW.enrol(s); }
    if(loose) continue;
    L.filter(s=>s.d.s?.weapon==='flagpike').forEach((s,k)=>{ const i=L.indexOf(s),j=Math.min(L.length-1,(L.length>cols*1.6?cols:0)+(cols>>1)+(k%2?-1:1)*(k+1>>1)*Math.max(2,cols/6|0)),o=L[j]; if(!o||i===j||o.d.s.weapon==='flagpike') return; L[i]=o; L[j]=s; for(const a of['x','y','z','hx','hz']) [s[a],o[a]]=[o[a],s[a]]; }); // the colours go to the middle of the second rank
    const g={files:Array.from({length:cols},()=>[]),all:L,n:L.length,left:L.length,u:c.u,d,side:c.side,w:c.W,res:c.res,t0:c.go??4,over:Math.abs(c.x)>span(c.z), /* over: it comes by the hillside, not by the open ground */ gap:c.gap,cg:c.gap,rg,x:c.x,z:c.z,hd:c.hd,hx:c.x,hz:c.z,hh:c.hd,v:0,t:rnd(.25),on:true,free:false,go:false,
      foe:null,near:99,inC:0,con:false,wind:rnd(12,24),rest:0,away:0,halt:0,firing:false,run:0,heave:rnd(2,4),scare:0,elan:0,stuck:0,nerve:1,bx:0,bz:0,home:false,hw:0,dep:0,on2:0,fh:undefined,lost:0,ride:d.h>2};
    L.forEach((s,i)=>{ s.g=g; s.jx=rnd(-.13,.13)*(g.d.front?.4:1); s.jz=rnd(-.16,.16)*(g.d.front?.5:1); const f=g.files[i%cols]; s.row=f.length; s.col=i%cols; f.push(s); });
    if(!g.ride&&L.length>18) for(let k=0,n=Math.max(1,Math.round(L.length/45));k<n;k++){ const f=g.files[Math.round((k+.5)/n*(cols-1))]; f[0].off=1; f[0].disc=Math.min(1.12,f[0].disc*1.25); f[0].hp+=.5; }
    g.on=!(c.W&&c.W.late); measure(g); GR.push(g); }
  sortSides(); }
const sortSides=()=>{ HOT[0]=GR.filter(g=>!g.side&&g.on); HOT[1]=GR.filter(g=>g.side&&g.on); };
const inRank=s=>s.st==='adv'||s.st==='hold'||s.st==='stand';
function measure(g){ g.hw=(g.files.length-1)/2*g.cg+.5; g.dep=Math.max(0,g.left/g.files.length-1)*g.rg+.5; }
// How far a point is from a company's ground.
function boxGap(f,x,z){ const fx=Math.sin(f.hd),fz=Math.cos(f.hd),ex=x-f.x,ez=z-f.z,a=ex*fx+ez*fz,b=Math.abs(ex*fz-ez*fx)-f.hw,c=a>0?a:-f.dep-a; return Math.hypot(Math.max(0,b),Math.max(0,c)); }
function aboutTurn(g){ const k=(Math.ceil(g.left/g.files.length)-1)*g.rg; g.x-=Math.sin(g.hd)*k; g.z-=Math.cos(g.hd)*k; g.hd+=Math.PI; for(const f of g.files){ f.reverse(); f.forEach((s,i)=>{ s.row=i; s.hd=g.hd; }); } g.files.reverse(); g.files.forEach((f,c)=>{ for(const s of f) s.col=c; }); }
const turnBy=(a,b)=>{ const e=a-b; return Math.atan2(Math.sin(e),Math.cos(e)); };

// Files close up from behind when a man falls, and the line draws in as it thins.
function closeUp(g){
  let n=0,lost=0,nv=0; const F=g.files;
  for(const f of F){ for(let i=f.length-1;i>=0;i--) if(!inRank(f[i])){ f[i].row=-1; f.splice(i,1); } n+=f.length; }
  let back=null; for(const s of g.all){ if(s.st==='flee') lost++; else if(s.row>=0) nv+=s.nv; else if(!back&&inRank(s)&&!s.veer) back=s; }
  let long=F[0],short=F[0]; const ends=()=>{ long=short=F[0]; for(const f of F){ if(f.length>long.length) long=f; if(f.length<short.length) short=f; } };
  if(back){ ends(); short.push(back); nv+=back.nv; n++; }
  for(let m=0;m<4;m++){ ends(); if(long.length-short.length<2) break; short.push(long.pop()); }
  if(n/F.length<1.7&&F.length>7&&g.near>8){ const f=F.pop(); for(const s of f){ ends(); short.push(s); } }
  if(g.d.front) HEDGE.sort(g); F.forEach((f,c)=>{ for(let i=0;i<f.length;i++){ f[i].row=i; f[i].col=c; } });
  g.left=n; g.lost=lost; g.run=lost/g.n; g.nv=n?nv/n:0; measure(g); return n; }

// What a company does next, four times a second.
function command(g,dt){
  const A=army[g.side],F=HOT[1-g.side],n=closeUp(g); if(n<5||A.broke) return disband(g);
  const hedge=g.d.front,pike=hedge&&hedge.k==='pike',stand=hedge?hedge.reach||0:0; if(hedge) HEDGE.steady(g);
  let fx=Math.sin(g.hd),fz=Math.cos(g.hd); const rx=fz,rz=-fx,rng=g.d.rng,ride=g.ride,cx=g.x-fx*g.dep/2,cz=g.z-fz*g.dep/2;
  g.scare=Math.max(0,g.scare-dt*.02); g.elan=Math.max(0,g.elan-dt); if(g.bl) g.bl*=.8; g.rest=Math.max(0,g.rest-dt);
  // whom to go for: the nearest, unless others are already on him
  let best=null,bc=1e9,near=150,behind=null; for(const f of F){ const l=clamp((f.x-g.x)*rx+(f.z-g.z)*rz,-g.hw,g.hw),e=Math.min(boxGap(f,g.x+rx*l,g.z+rz*l),boxGap(f,g.x,g.z)); let c=e+(f.on2-(g.foe===f?1:0))*20-(g.foe===f?14:0)+(rng?0:Math.abs((f.x-g.x)*rx+(f.z-g.z)*rz)*.25); if(g.elan>0) c+=f.nerve*30; if(e<near) near=e;
    const a=(f.x-cx)*fx+(f.z-cz)*fz; if(a<-g.dep/2&&e<45&&(!behind||e<behind.e)){ behind={e,f}; } if(c<bc){ bc=c; best=f; } }
  if(best!==g.foe&&(g.sw=(g.sw||0)+dt)>.9||!g.foe||!g.foe.on){ if(g.foe) g.foe.on2--; g.foe=best; if(best) best.on2++; g.sw=0; }
  g.bx=g.bz=0; g.home=false; const q=g.foe; let eng=0,lag=0,m=0,adv=0,pr=0,fd=99; for(const f of g.files){ const s=f[0]; if(!s) continue; m++; if(s.td<fd) fd=s.td; if(s.td<Math.max(stand,s.d.reach+1.1)||time-(s.held??-9)<.7) eng++; if(s.st==='adv') adv++; const p=(s.x-g.x)*fx+(s.z-g.z)*fz; pr+=p; lag+=Math.max(0,-p); } lag/=m||1; pr/=m||1;
  near=Math.min(near,fd); g.near=near; const was=g.con,con=g.con=eng>Math.max(1,m*.07); g.inC=con?g.inC+dt:Math.max(0,g.inC-dt*.33);
  if(!g.free&&(!g.w||g.w.done||near<17||n<g.n*.93||g.nv<.6)) g.free=true;
  // orders
  const hold=!!(g.w&&g.w.hold)&&!(g.w.till<time)&&near>15; let v=0,go=g.pause>0&&near>20?false:g.side?g.free&&!hold&&!!q:!!q&&(battle.advance&&time>g.t0&&!g.res||A.charge||g.elan>0&&!g.back||battle.advance&&g.free&&near<60||near<(T.L?2:9)); /* men behind a wall stay behind it */
  if(!g.side){ const e=Math.hypot(g.x-g.hx,g.z-g.hz); if(e>32) g.back=true; else if(e<12||near<12) g.back=false; if(go||near<24) g.idle=0; else g.idle=(g.idle||0)+dt; } // far enough after a beaten enemy, it goes all the way back
  g.go=go; if(g.side&&!q&&!(g.pause>0)) go=g.go=true;
  if(g.away>0){ // horsemen ride off to charge again
    g.away-=dt; v=g.d.spd*.85; if(g.away<=0){ aboutTurn(g); g.rest=rnd(1.5,3); g.inC=0; } }
  else if(go||q&&near<(g.side?45:g.res===true?16:24)){ let tx,tz; if(q){ const qx=Math.cos(q.hd),qz=-Math.sin(q.hd),l=clamp((g.x-q.x)*qx+(g.z-q.z)*qz,-q.hw*.7,q.hw*.7); tx=q.x+qx*l; tz=q.z+qz*l; if(boxGap(q,g.x,g.z)>45){ tx=q.x-Math.sin(q.hd)*q.dep/2+qx*l; tz=q.z-Math.cos(q.hd)*q.dep/2+qz*l; } } else { tx=P.x; tz=P.z; near=Math.min(near,Math.hypot(tx-g.x,tz-g.z)); g.near=near; }
    const e=turnBy(Math.atan2(tx-cx,tz-cz),g.hd);
    if(behind&&!con&&Math.abs(e)>2&&(!pike||behind.e-g.dep>HEDGE.rules.about)){ aboutTurn(g); fx=-fx; fz=-fz; } else if(!con||eng<m*.25) g.hd+=clamp(e,-1,1)*Math.min(1,(ride?1.1:near<30?.3:.16)*(pike?near<HEDGE.rules.wheel?.15:.55:1)*dt*(Math.abs(e)>.6?1.6:1));
    if(rng&&near<rng.d*.82&&!(g.bl>Math.max(3,g.left*.3))&&g.halt<(rng.k==='ball'?26:1e9)&&near>6&&!(A.charge&&!g.side)){ g.halt+=dt; g.firing=true; }
    else { g.firing=false; if(go&&!con&&!g.rest) v=pace(g,near)*Math.max(0,Math.cos(Math.min(1.5,Math.abs(e)*1.4)))*clamp(1.15-lag*.3,.2,1); } }
  else { g.firing=false; if(!g.side){ // back to its place in the line
      const ex=g.hx-g.x,ez=g.hz-g.z,l=Math.hypot(ex,ez); if(l>.4&&(g.idle>1.2||g.res===2)){ const w=l>5?(g.res===2?2.6:1.7):l>.9?.85:.4; g.home=l>5; g.bx=ex/l*w; g.bz=ez/l*w; } g.hd+=clamp(turnBy(g.hh,g.hd),-.05,.05); } }
  // never through the backs of one's own side
  if(v>0) for(const o of HOT[g.side]){ if(o===g||o.d.rng&&!rng) continue; /* but between archers there is room */ const c=Math.cos(o.hd-g.hd),s=Math.abs(Math.sin(o.hd-g.hd)),bx=o.x-Math.sin(o.hd)*o.dep/2-g.x,bz=o.z-Math.cos(o.hd)*o.dep/2-g.z,f=bx*fx+bz*fz,ef=Math.abs(c)*o.dep/2+s*o.hw,el=Math.abs(c)*o.hw+s*o.dep/2,l=Math.abs(bx*rx+bz*rz); if(f>0&&f-ef<(ride?9:5)&&l<(el+g.hw)*.72){ v=f-ef<-1.5&&!con&&!ride&&near>9?-.7:Math.min(v,Math.max(0,o.v*.9)); /* already among them: step back out */ g.stuck+=dt; if(g.stuck>5&&g.foe&&o.con){ g.foe.on2+=.6; const z=g.foe; timers.push({t:9,f:()=>{ z.on2-=.6; }}); g.stuck=-6; } break; } }
  // two companies that have run into each other edge apart
  if(!con&&!ride&&near>6) for(const o of HOT[g.side]){ if(o===g||o.ride) continue; const c=Math.abs(Math.cos(o.hd-g.hd)),s=Math.abs(Math.sin(o.hd-g.hd)),bx=o.x-Math.sin(o.hd)*o.dep/2-cx,bz=o.z-Math.cos(o.hd)*o.dep/2-cz,f=bx*fx+bz*fz,l=bx*rx+bz*rz,over=c*o.hw+s*o.dep/2+g.hw+.6-Math.abs(l); if(over>0&&Math.abs(f)<c*o.dep/2+s*o.hw+g.dep/2-1){ const k=(l>0||l===0&&GR.indexOf(o)>GR.indexOf(g)?-1:1)*Math.min(.6,over*.3); g.bx+=rx*k; g.bz+=rz*k; } }
  // in contact: push, then draw breath
  if(con){ const k=clamp(pr,-.8,.8)*.5; g.x+=fx*k; g.z+=fz*k; if(!was&&ride&&g.v>4&&q) impact(g,q);
    if(q&&q.con){ const on=(h,o)=>h.d.front&&h.pt&&Math.cos(h.hd-o.hd)<-.5?1+h.d.front.zone*.45*h.front:1,a=g.left*g.nerve*(1+g.d.def)*on(g,q),b=q.left*q.nerve*(1+q.d.def)*on(q,g),p=(a-b)/(a+b+1); v=clamp(p*.9,-.45,.45); } if(pike&&g.front>.45&&q&&near>1.2&&boxGap(q,g.x,g.z)>hedge.zone+.6) v=Math.max(v,.7); // it follows those who draw back
    if(ride&&g.inC>rnd(3,7)&&g.away<=0){ aboutTurn(g); g.away=rnd(3.5,5.5); v=5; }
    else if(!ride&&!pike&&g.inC>g.wind&&g.rest<=0){ g.rest=rnd(4,8); g.wind=rnd(11,24); g.inC=0; if(q&&!q.ride&&q.inC>3&&q.d.front?.k!=='pike'){ q.rest=g.rest+rnd(-.5,1); q.inC=0; } } }
  if(g.rest>0&&!ride&&near<5.5) v=-.9;
  if(!hedge&&!ride){ const o=HEDGE.press(g); if(o>0){ const k=Math.min(o,dt*1.6); g.x-=fx*k; g.z-=fz*k; v=Math.min(v,0); } } // up against a closed front it gives ground
  g.v=v;
  const tight=g.d.s?.shield&&near<32&&!rng; const o=g.open||0; if(hedge){ g.cg=lerp(g.cg,g.gap*(1+o*(T.kind==='pass'?.1:.35)),.08); g.rg=lerp(g.rg,hedge.rank*((v>1.5?1.2:1)+o*.8),.12); } else { g.cg=lerp(g.cg,g.gap*(tight&&!o?.84:1+o*(T.kind==='pass'?.1:.35)),.08); g.rg=lerp(g.rg,g.gap*((con?.8:v>0?1.3:tight?.95:1.15)+o*.8),.12); }
  // a heave: the ranks behind throw their weight on the front
  if(con&&!g.rest&&(g.heave-=dt)<0){ g.heave=rnd(1.8,4); for(const f of g.files) for(let i=0;i<Math.min(4,f.length);i++) if(!f[i].far&&(f[0].td||99)<4.5) f[i].hv=.05+i*.07+rnd(.06); const c=g.files[g.files.length>>1][0]; if(c&&!c.far) Snd.shove?.(c.x,c.z); }
  // blown to pieces, a company opens its ranks
  if(near>14&&g.was-n>g.n*.05) g.open=Math.min(1,(g.open||0)+.4); else g.open=Math.max(0,(g.open||0)-dt*(near<14?.5:.02)); g.was=n;
  // officers turn and try to stop a rout
  if(g.run>.12) for(const s of g.all) if(s.off&&!s.stood&&inRank(s)&&near>5){ s.stood=1; s.rally=rnd(6,11); }
  waver(g,dt,near,cx,cz); }
const pace=(g,near)=>{ const s=g.d.spd,slow=battle.stakes?.72:1; return g.ride?near<48?s:s*.5:g.side&&battle.whip?s*(near<17?1.1:near<90?1:.85):near<17?s*slow:near<45?s*.72*slow:(g.res===2||battle.terrain==='pass'?.68:.6)*s*slow; };

// Men fight while their company holds. It holds on numbers, nerve, steady neighbours and a safe back; when it goes, all of it goes.
function waver(g,dt,near,cx,cz){
  let flank=0; for(const f of HOT[1-g.side]) if(f!==g.foe&&f.con&&boxGap(g,f.x,f.z)<4){ const a=Math.cos(f.hd-g.hd); flank=Math.max(flank,(a>.5?.16:a>-.5?.1:.03)*(g.d.front?.k==='pike'?1.8:1)); }
  // the commander near them, or you (a tank most of all), keeps men steady
  const A=army[g.side],lead=g.side?boss&&live(boss)&&Math.hypot(boss.x-cx,boss.z-cz)<45?.06:0:P.alive&&Math.hypot(P.x-cx,P.z-cz)<(kitId==='tank'?70:45)?(kitId==='tank'?.08:.06):0;
  g.nerve=clamp(.5*g.nv+.72*g.left/g.n-.22+lead-g.run*.3-flank-g.scare+(g.elan>0?.1:0)-.14*(1-A.mor),0,1);
  if(g.nerve<.52-.25*(g.d.disc||.4)-(g.side&&battle.whip?battle.whip*({gunner:1.2,apache:1.4}[kitId]||1):0)){ if((g.sink=(g.sink||0)+dt)>.9) rout(g); } else g.sink=0; }
function rout(g){
  for(const s of g.all) if(live(s)&&s.st!=='flee'){ s.nv=s.boss?s.nv:rnd(.1); s.th=rnd(1.6); s.lostCo=1; s.rally=0; }
  const x=g.x,z=g.z; disband(g); g.ran=time; g.routs=(g.routs||0)+1;
  for(const o of HOT[g.side]){ const d=Math.hypot(o.x-x,o.z-z); if(d<70){ const k=1-d/70; o.scare=Math.min(.22,o.scare+.1*k*(1.25-g.d.disc)); for(const s of o.all) s.nv-=.12*k*(1.2-s.disc); } }
  // the victors take heart and look for the next, and that is how a line is rolled up
  for(const o of HOT[1-g.side]) if(o.foe===g||boxGap(o,x,z)<14){ o.elan=g.side?26:14; o.inC=0; o.rest=0; for(const s of o.all) s.nv=Math.min(1,s.nv+.25); }
  // the nearest reserve steps into the gap
  if(!g.side){ let b=null,bd=150; for(const o of HOT[0]) if(o.res===true&&!o.con){ const d=Math.hypot(o.x-x,o.z-z); if(d<bd){ bd=d; b=o; } } if(b){ b.res=2; b.hx=g.hx; b.hz=g.hz; b.hh=g.hh; b.free=true; } } }
// A company that got away with enough men finds its officers again, once or twice, if the army still stands. Then it comes back.
function rally(g){
  if(!g.ran||!g.routs||g.routs>(g.d.disc>.5?3:2)||time-g.ran<14||army[g.side].broke||army[g.side].mor<.32) return; if(time-g.ran>70){ g.ran=0; return; } g.t=1.5+rnd(.5);
  let n=0,x=0,z=0; for(const s of g.all) if(live(s)){ n++; x+=s.x; z+=s.z; } if(n<Math.max(12,g.n*.3)){ g.ran=0; return; } x/=n; z/=n; for(const f of HOT[1-g.side]) if(boxGap(f,x,z)<60) return; if(g.side&&P.alive&&Math.hypot(P.x-x,P.z-z)<75) return;
  // form up between where they are and where they began
  const L=g.all.filter(live),c=Math.min(g.files.length||12,Math.max(8,Math.round(Math.sqrt(n*4)))); let hx=lerp(x,g.hx,.5),hz=lerp(z,g.hz,.5); const k=Math.min(1,215/Math.hypot(hx,hz)); g.x=hx*k; g.z=hz*k; if(g.side){ g.hd=Math.atan2(-g.x,-g.z); } else g.hd=g.hh; const fx=Math.sin(g.hd),fz=Math.cos(g.hd);
  g.files=Array.from({length:c},()=>[]); L.sort((p,q)=>(q.x-p.x)*fx+(q.z-p.z)*fz); L.forEach((s,i)=>{ const f=g.files[i%c]; s.row=f.length; s.col=i%c; f.push(s); s.nv=Math.max(s.nv,.75); s.lostCo=0; s.st=g.side?'stand':'hold'; s.fh=undefined; s.veer=null; s.stood=0; });
  Object.assign(g,{on:true,ran:0,n:Math.round(n*1.15),left:n,v:0,t:.25,foe:null,near:99,con:false,inC:0,rest:0,away:0,halt:0,firing:false,scare:0,elan:0,stuck:0,sink:0,free:true,pause:rnd(6,14),hx:g.side?g.x:g.hx,hz:g.side?g.z:g.hz}); measure(g); sortSides(); }
function disband(g){ g.on=false; g.con=false; if(g.foe){ g.foe.on2--; g.foe=null; } for(const f of g.files) for(const s of f) s.row=-1; sortSides(); }
// Horses striking a line: some of it goes down, and so do some of them.
function impact(g,q){ if(q.d.front&&q.front>.45&&Math.cos(q.hd-g.hd)<-.3) return; const pike=/spear|pike|musket/.test(q.d.s?.weapon||'')&&q.nerve>.5&&Math.cos(q.hd-g.hd)<-.3; for(const f of g.files){ const s=f[0],e=s?.tg; if(!s||!s.far||!e||e===P||!e.far||s.td>4||!live(e)) continue; if(Math.random()<(pike?.12:.34)) hurt(e,1,{dir:s.yaw}); if(Math.random()<(pike?.3:.06)) hurt(s,2,{dir:s.yaw+Math.PI}); } for(const s of q.all) s.nv-=(pike?.05:.14)*(1.25-s.disc); }
function stepRanks(dt){ HEDGE.tick(dt); mapFallen(dt); census(dt); for(const g of GR){ if(!g.on){ if((g.t-=dt)<0) rally(g); continue; } if(g.pause>0) g.pause-=dt; const fx=Math.sin(g.hd); g.x+=(fx*g.v+g.bx)*dt; g.z+=(Math.cos(g.hd)*g.v+g.bz)*dt;
    const L=span(g.z,g)-.4; if(L<100){ const e=Math.min(L,Math.abs(Math.cos(g.hd))*g.hw+Math.abs(fx)*g.dep/2),m=g.x-fx*g.dep/2,o=m-clamp(m,e-L,L-e); g.x-=clamp(o,-1.4*dt,1.4*dt); } // between cliffs or woods a company keeps all its files on open ground
    if((g.t-=dt)>0) continue; const e=.25-g.t; g.t=.25; command(g,Math.min(.5,e)); } }

/* ---------- who is where ---------- */
// The field in 14 m squares, with one steady man in each, for finding an enemy further off. And how close counts as close to you.
const CQ=14,CN2=42,SQ=[new Int32Array(CN2*CN2),new Int32Array(CN2*CN2)],ci=v=>clamp(Math.floor(v/CQ)+CN2/2,0,CN2-1),ringN=new Int32Array(24); let cenT=0,nearR2=900,eyes=.14; // eyes: share of the archers and musketeers who pick you out, about a dozen men at most
// Blows on you. However thick the crowd, only so many can reach one man or one machine in a second.
let stabT=0;
function stab(s){ stabT=Math.max(stabT,time-.6); if(stabT>time||walled(s,P)) return; stabT+=s.d.h>4?.3:.12; damage((s.d.h>4?55:s.d.h>2?17:9)*K.arm.melee*STANCE.struck(),s); }
function census(dt){ if((cenT-=dt)>0) return; cenT=.3; SQ[0].fill(-1); SQ[1].fill(-1); ringN.fill(0); let shooters=0;
  for(let i=0;i<men.length;i++){ const s=men[i],st=s.st; if(st==='dead'){ if(s.done&&!(s.rag>=0)&&!s.late) RAG.lay(s); continue; } if(st==='gone'||st==='wait') continue; const d=Math.hypot(s.x-P.x,s.z-P.z)/4|0; if(d<24) ringN[d]++; if(s.side&&s.d.rng&&d<20) shooters++; if(st!=='flee'&&st!=='hurt') SQ[s.side][ci(s.z)*CN2+ci(s.x)]=i; }
  const cap=gfx==='high'?300:gfx==='medium'?190:110,max=gfx==='high'?16:gfx==='medium'?11:7; let n=0,r=3; for(let i=0;i<max;i++){ n+=ringN[i]; if(i>=3&&n>cap) break; r=i+1; } nearR2=(r*4)**2; eyes=Math.min(.14,12/(shooters+1)); }
function farFoe(s){ const Q=SQ[1-s.side],a=ci(s.x),b=ci(s.z); let best=null,bd=1e9,stop=CN2; for(let r=0;r<stop;r++) for(let j=b-r;j<=b+r;j++){ if(j<0||j>=CN2) continue; for(let i=a-r;i<=a+r;i+=(j===b-r||j===b+r)?1:Math.max(1,2*r)){ if(i<0||i>=CN2) continue; const k=Q[j*CN2+i]; if(k<0) continue; const q=men[k]; if(!q||!live(q)) continue; const e=(q.x-s.x)**2+(q.z-s.z)**2; if(e<bd){ bd=e; best=q; if(stop===CN2) stop=r+2; } } } return best; }
function nearFoe(s,R){ const a=gi(s.x),b=gi(s.z); let best=null,bd=1e9,stop=R; for(let r=0;r<=stop;r++) for(let j=b-r;j<=b+r;j++){ if(j<0||j>=GN) continue; for(let i=a-r;i<=a+r;i+=(j===b-r||j===b+r)?1:Math.max(1,2*r)){ if(i<0||i>=GN) continue; for(let k=grid[j*GN+i];k>=0;k=nxt[k]){ const q=men[k]; if(q.side===s.side||!live(q)) continue; const e=(q.x-s.x)**2+(q.z-s.z)**2+(q.st==='flee'?900:0); if(e<bd){ bd=e; best=q; if(e<900) stop=Math.min(stop,r+1); } } } } return best; }
// The enemy a man has in mind: one close by, or the one opposite in the company his own is facing.
function seek(s){ const g=s.g,in_=g&&g.on&&s.row>=0; if(!in_||s.row===0||g.near<16&&s.row<(g.d.front?.ranks>4?5:4)||s.tp){ const q=nearFoe(s,in_?4:6); if(q&&(q.st!=='flee'||!in_)) return q; } const f=in_?g.foe:null; if(f&&f.on){ const c=clamp(Math.round(((s.x-f.x)*Math.cos(f.hd)-(s.z-f.z)*Math.sin(f.hd))/f.cg+(f.files.length-1)/2),0,f.files.length-1),L=f.files[c]; for(let i=0;i<L.length;i++) if(live(L[i])) return L[i]; } const e=farFoe(s); return e; }

/* ---------- one man's mind, about twice a second, near or far ---------- */
function think(s){
  const d=s.d,A=army[s.side],g=s.g,ranked=g&&g.on&&s.row>=0,best=seek(s);
  s.tg=best; s.td=best?Math.hypot(best.x-s.x,best.z-s.z):99; s.tp=false;
  if(s.side&&P.alive&&mode==='play'){ const e=Math.hypot(P.x-s.x,P.z-s.z)*(d.rng?.85:1.15); s.pd=e; if(e<s.td&&(g&&g.on&&!g.free&&e>25?false:d.rng&&e>6?s.seed<eyes*(e>25?STANCE.seen():1)&&d.rng.k!=='shell'||d.rng?.k==="shell"&&s.seed<.12:e<60&&playerBody())){ s.tp=true; s.td=e; } }
  // nerve
  const crowd=s.fr+s.fl; if(s.far) s.nv-=ranked?.12*g.run*(1.15-s.disc):0; else if(crowd>1) s.nv-=.2*(s.fl/crowd)*(1.15-s.disc); // panic spreads
  if(boss&&s.side&&live(boss)&&Math.hypot(boss.x-s.x,boss.z-s.z)<22) s.nv+=.05;
  s.nv=clamp(s.nv+(s.lostCo?.012:s.st==='flee'?(s.pd>55?.1:.03):.085)*s.disc*(A.broke?0:1)*(.5+.5*A.mor)+(s.side||s.lostCo?0:.05*(1-army[1].mor)),0,1);
  if(s.boss) s.nv=Math.max(s.nv,A.broke?0:.6);
  const was=s.st; if(was==='pause') return;
  if(A.broke||s.nv<.13){ if(was!=='flee'){ s.st='flee'; s.rally=0; s.veer=null; s.fh=s.side?Math.atan2(s.hx*1.6-P.x,s.hz*1.6-P.z)+rnd(-.35,.35):(g?g.hh+Math.PI:Math.PI)+rnd(-.5,.5); bolted(s); if(s.side&&!s.ran){ s.ran=1; stats.fled++; } } }
  else if(s.nv<.3){ if(was!=='flee') s.st='cower'; }
  else if(s.nv<.47){ if(was!=='flee'&&was!=='cower') s.st='balk'; }
  else if(was==='flee'?s.nv>.62:true){ if(was==='flee') s.lostCo=0;
    if(s.side) s.st=(s.hold||ranked&&!g.free||!g&&s.w&&!s.w.done)&&s.td>16&&!(d.rng&&d.spd===0)?'stand':'adv';
    else s.st=army[0].charge||battle.advance&&time>4&&!ranked||ranked&&g.go||s.td<(ranked?(s.row<2?3.5:2.7)+(playerBody()&&Math.hypot(P.x-s.x,P.z-s.z)<8?4:0):13)?'adv':'hold'; }
  s.cov=d.h<2&&s.td>9&&s.st!=='flee'&&Math.abs(s.sp)<.3&&COV.behind(s);
  ponder(s); }

/* ---------- men at a distance ---------- */
// About eight times a second: look, decide, strike. stepMen carries him along in between.
function stepFar(s,i){
  const d=s.d,g=s.g,e=Math.min(.5,time-s.nl||.13),next=.125; s.nl=time; s.nx=time+next*(.9+.2*s.seed); s.cd-=e; s.rcd-=e;
  const ex=s.x-P.x,ez=s.z-P.z,pd2=ex*ex+ez*ez; if(pd2<nearR2&&mode==='play'||s.hot>time){ s.far=false; s.nl=0; return; }
  if(s.st==='hurt'){ s.end-=e; if(s.end<0){ kill(s,{}); return; } s.lw-=e; const go=s.lw>0&&s.cr<.75,w=go?.75:0; s.sp=lerp(s.sp,w,.5); glide(s,Math.sin(s.yaw)*s.sp,Math.cos(s.yaw)*s.sp,go?s.fh:s.yaw,1.6,next); s.stride=lerp(s.stride,go?.34:0,.4); s.cr=lerp(s.cr,go?.34:1.02,.4); s.fear=lerp(s.fear,.05,.4); s.roll*=.7; if(offField(s.x,s.z)) s.st='gone'; s.mov=true; return; }
  s.flinch=Math.max(0,(s.flinch||0)-e*1.3); s.th-=e; if(s.th<0){ s.th=rnd(.5,.85); think(s); if(!live(s)) return; }
  let q=s.tp?P:s.tg,dx=0,dz=0,dd=99; if(q){ dx=q.x-s.x; dz=q.z-s.z; dd=Math.hypot(dx,dz)||1; if(!s.tp) s.td=dd; }
  let vx=0,vz=0,face=s.yaw,max=d.h>2?3:5; const ranked=g&&g.on&&s.row>=0&&inRank(s),spd=s.spd*(s.rush>time?1.45:1),foe=q&&q!==P&&live(q);
  const reach=d.reach+(q&&q!==P?q.d.r:.4),melee=s.st!=='flee'&&s.st!=='cower'&&q&&!HEDGE.keeps(s)&&dd<(ranked?s.rush>time?12:g.rest>0||s.st!=='adv'||HEDGE.shut(s,q)?2.2:g.ride?12:s.row<2?(g.inC>6?10:5):2.7:99);
  if(s.st==='flee'){ s.fh??=(g?g.hh:s.hd)+Math.PI; face=s.fh; const v=spd*(d.h>2?1.15:1.5)*(.85+.3*s.seed); vx=Math.sin(s.yaw)*v; vz=Math.cos(s.yaw)*v; if(offField(s.x,s.z)){ s.st='gone'; return; } }
  else if(s.st==='cower'){}
  else if(s.st==='balk'){ face=s.side?Math.atan2(-ex,-ez):s.hd; vx=-Math.sin(s.yaw)*.9; vz=-Math.cos(s.yaw)*.9; }
  else if(s.rally>0){ s.rally-=e; s.nv=Math.max(s.nv,.5); s.atk=.5+.42*Math.sin(time*6.5+s.seed*9); }
  else if(s.bg&&s.bg.on&&!(dd<9)){ const b=s.bg,k=b.dep+7,tx=b.x-Math.sin(b.hd)*k-s.x,tz=b.z-Math.cos(b.hd)*k-s.z,l=Math.hypot(tx,tz); if(l>2){ const v=Math.min(spd,l*.7); vx=tx/l*v; vz=tz/l*v; face=Math.atan2(vx,vz); } else face=b.hd; }
  else if(d.rng&&d.spd===0) face=q?Math.atan2(dx,dz):s.hd;
  else if(ranked&&!melee){ place(s,slot); const a=slot.x-s.x,b=slot.z-s.z,l=Math.hypot(a,b),fx=Math.sin(g.hd),fz=Math.cos(g.hd); vx=fx*g.v+g.bx+a*1.1; vz=fz*g.v+g.bz+b*1.1; let v=Math.hypot(vx,vz),top=d.spd*1.35; if(l<(s.set?.55:.25)&&Math.abs(g.v)<.05&&!g.home||v<.2){ s.set=true; vx=vz=0; face=watch(s,q); } else { s.set=false; if(v>top){ vx*=top/v; vz*=top/v; v=top; } const fwd=vx*fx+vz*fz; if(!g.home&&(v<1.1||g.v<0||fwd<.3&&l<2.8)){ face=watch(s,q); if(v>1.2&&l<2.8){ vx*=1.2/v; vz*=1.2/v; } } else face=Math.atan2(vx,vz); } }
  else if(q&&(s.st==='adv'||ranked)){ face=Math.atan2(dx,dz); const stop=reach*.8; if(d.rng&&!ranked&&dd<d.rng.d&&dd>11&&!(s.blind>time)&&!(s.side===0&&army[0].charge)){} else if(dd>stop){ const v=Math.min(spd*(dd<18?1.2:.8),.5+(dd-stop)*2); vx=dx/dd*v; vz=dz/dd*v; }
    if(dd<4) room(s,i); vx+=RX*2.2; vz+=RZ*2.2; RX=RZ=0; }
  else if(s.st==='hold'){ const a=s.hx-s.x,b=s.hz-s.z,l=Math.hypot(a,b); if(l>1.5){ vx=a/l*spd*.6; vz=b/l*spd*.6; face=Math.atan2(vx,vz); } }
  if(s.veer){ face=s.veer.a; const v=d.spd*.95; vx=Math.sin(s.yaw)*v; vz=Math.cos(s.yaw)*v; if((s.veer.t-=e)<0) s.veer=null; } if(s.rear>0) s.rear-=e;
  if(s.flinch>.45){ vx*=.15; vz*=.15; }
  // blows
  if(d.front) HEDGE.thrust(s,e); if(q&&!HEDGE.keeps(s)&&s.flinch<.5&&(s.st==='adv'||ranked)&&dd<reach+(s.tp?1.2:0)){ if(s.cd<.3&&!(time-s.hitAt<1.05)) s.hitAt=time; if(s.cd<0){ s.cd=d.cd*2*rnd(.8,1.3); s.atk=1;
      if(s.tp){ if(playerBody()&&d.atk) stab(s); } else if(foe) blow(s,q); } }
  const lim=LANE()+(s.st==='flee'?2:0); if(s.x>lim&&vx>0||s.x<-lim&&vx<0) vx=0; hem(s,e);
  if(OB.size&&(vx||vz)){ const up=climb(s,e,Math.hypot(vx,vz)); s.up=up; } else if(s.up) s.up=Math.max(0,s.up-e*3);
  const sy=Math.sin(s.yaw),cy=Math.cos(s.yaw); glide(s,lerp(s.mx,vx,.65),lerp(s.mz,vz,.65),face,max,next); s.sp=s.mx*sy+s.mz*cy; s.ls=Math.abs(s.mx*cy-s.mz*sy); HEDGE.hold(s,e); if(d.front) HEDGE.step(s,e);
  if(d.rng&&s.rcd<0&&q&&(s.st==='adv'||s.st==='stand'||s.st==='hold')&&dd<d.rng.d&&dd>5&&Math.abs(turnBy(Math.atan2(dx,dz),s.yaw))<.4&&time>2.5&&(d.rng.k!=='ball'||Math.abs(s.sp)<.7)) shoot(s,q,dd,fire);
  const cr=s.st==='cower'?.95:Math.max(s.dk>time&&d.h<2?.82:0,lowers(s),s.flinch*.6+(s.st==='balk'?.16:0)+braced(s)*.2); s.cr=lerp(s.cr,cr,.65); s.fear=lerp(s.fear,s.st==='cower'?1:s.st==='flee'&&d.h<2?.25+.25*s.seed:s.flinch>.4?.65:braced(s)*.14,.6); s.stride=lerp(s.stride,Math.min(1.15,Math.abs(s.gv)*.27),.6);
  if(s.atk>0) s.mov=true; if(army[1].broke&&!s.side&&s.st!=='flee') s.atk=.55+.45*Math.sin(time*7+s.seed*9); }
// Sets the speeds that carry him to his next decision.
function glide(s,vx,vz,face,max,T){ s.mx=vx; s.mz=vz; s.wy=clamp(turnBy(face,s.yaw)/T*.7,-max,max); s.mov=!!(vx||vz||s.wy||s.atk>0||s.up||!s.level); s.my=vx||vz||s.up||!s.level?(H(s.x+vx*T,s.z+vz*T)+(s.up||0)-s.y)/T:0; s.level=!(vx||vz||s.up); if(Math.abs(s.my)>9) s.my=clamp(s.my,-9,9),s.level=false;
  const f=vx*Math.sin(s.yaw)+vz*Math.cos(s.yaw),l=Math.abs(vx*Math.cos(s.yaw)-vz*Math.sin(s.yaw)); s.gv=f+(f<-.1?-.8:.8)*l; const ws=Math.abs(s.gv); s.pv=s.d.h>4?ws*1.1:ws<.02?0:6.2832*ANIM.rate(s.gv,s.d.h>2,s.seed)/s.sc; }
// Elbow room in a press.
let RX=0,RZ=0; function room(s,i){ RX=RZ=0; const a=gi(s.x),b=gi(s.z); for(let j=b-1;j<=b+1;j++) for(let c=a-1;c<=a+1;c++){ if(j<0||c<0||j>=GN||c>=GN) continue; for(let k=grid[j*GN+c];k>=0;k=nxt[k]){ if(k===i) continue; const q=men[k],x=s.x-q.x,z=s.z-q.z,e=x*x+z*z,R=(s.d.r+q.d.r)*1.05; if(e<R*R&&e>1e-5){ const l=Math.sqrt(e),p=(R-l)/l; RX+=x*p; RZ+=z*p; } } } }

/* ---------- blows and shots ---------- */
// Most blows are turned. This is how deadly an exchange is, near or far, so that lines of thousands fight for minutes and not seconds.
const DEADLY=.11;
const felled=(s,q)=>Math.random()<DEADLY*s.d.atk*(1-q.d.def)*(q.st==='cower'||q.st==='flee'?2.6:q.st==='balk'?1.4:1)*(s.side?.68-.27*zeal():1.1+.34*zeal())*HEDGE.bare(s,q);
// A wall between two men who would strike each other.
const walled=(s,q)=>COV.hit(s.x,s.y+1.4,s.z,q.x,q.y+(q===P?STANCE.chest():1.4),q.z,.3,.3)>=0; // the lower you are behind it, the less he reaches over
// Behind a wall men load, and wait, on their knees.
const lowers=s=>!s.cov||s.std?0:s.d.rng?s.rcd>1.3&&!(time-s.shotAt<.8)?.56:0:.6;
// A volley is hundreds of shots in the same moment. Let through as many as an ear can tell apart: nearly all close by, few from afar.
function bang(e,x,z){ if(time<bangT||time-bangT>(e<20?.04:e<60?.08:.14)){ bangT=time; Snd.musket(e,x,z); } }
// With friendly fire on you must often hold your fire. In return your own side fights harder while you keep felling the enemy. Stand idle and it does not.
const zeal=()=>OWN.on()?stats.zeal:0;
function blow(s,q){ if(walled(s,q)) return; q.flinch=Math.max(q.flinch||0,rnd(.1,.3)); if(felled(s,q)) hurt(q,1,{dir:Math.atan2(q.x-s.x,q.z-s.z),bx:Math.sin(s.yaw),bz:Math.cos(s.yaw)}); }
// Shooting far from you. Arrows fly, fewer than are loosed; musket balls are too quick to see, so only the smoke and the man who falls are real.
let bangs=0,bangT=0;
function fire(s,T2,dd,r){ const k=s.d.rng.k; if(k==='shell'){ loose(s,T2,dd,r); return; }
  if(k==='arrow'){ s.shotAt=time; s.atk=0; if(Math.random()<(shots.length<500?.5:.2)) loose(s,T2,dd,r); return; }
  s.shotAt=time; s.atk=0; const sy=Math.sin(s.yaw),cy=Math.cos(s.yaw),e=Math.hypot(s.x-P.x,s.z-P.z); if(Math.random()<.4) puff(s.x+sy*1.3,s.y+1.45,s.z+cy*1.3,sy*rnd(1,3),rnd(.1,.5),cy*rnd(1,3),{c:[.62,.6,.56],s:rnd(.9,1.6),gr:.9,l:rnd(2,4),a:.4,k:2.4}); if(Math.random()<.5) puff(s.x+sy*1.4,s.y+1.45,s.z+cy*1.4,0,0,0,{c:[6,3,.8],s:.6,l:.08,a:1});
  bang(e,s.x,s.z);
  if(T2===P){ if(Math.random()<.1*STANCE.far()&&COV.open(s,P)) damage(13*K.arm.ball*(K.arm.shot<1?K.arm.shot:1),s); return; }
  let q=T2; const f=q.g; if(f&&f.on){ const L=f.files[Math.min(f.files.length-1,Math.random()*f.files.length|0)],m=L[Math.random()<.7?0:1]; if(m&&Math.abs(m.x-s.x)+Math.abs(m.z-s.z)<dd*1.8) q=m; } if(live(q)&&Math.random()<(s.side?.06-.024*zeal():.11+.035*zeal())*(1-dd/80)&&COV.open(s,q)) hurt(q,1,{dir:s.yaw}); else if(live(q)) q.nv-=.015; }

/* ---------- every step ---------- */
let beat=0;
function stepMen(dt){ CREW.stepGuns(dt); beat=(beat+1)%6; const two=dt*2,px=P.x,pz=P.z;
  for(let i=0;i<men.length;i++){ const s=men[i]; if(s.done) continue; const st=s.st; if(st==='gone'||st==='wait') continue; if(s.d.beast){ BEAST.step(s,dt); continue; } if(s.gc&&(st==='stand'||st==='cower')){ CREW.step(s,i,dt); continue; }
    if(s.far&&st!=='dead'){
      if(s.mov){ // beyond a hundred metres every second frame is smooth enough
        const ex=s.x-px,ez=s.z-pz,q=ex*ex+ez*ez>1e4; if(!q||(i+beat&1)===0){ const t=q?two:dt; s.x+=s.mx*t; s.z+=s.mz*t; s.y+=s.my*t; s.yaw+=s.wy*t; s.ph+=s.pv*t; if(s.atk>0) s.atk=Math.max(0,s.atk-t*3.2); } }
      if(s.kx||s.kz) slide(s,dt); if(time>=s.nx) stepFar(s,i); if(s.hands) CREW.rooted(s,dt); continue; }
    if(st!=='dead'&&(s.nl-=dt)<0){ s.nl=.35+.2*s.seed; const ex=s.x-px,ez=s.z-pz; if(ex*ex+ez*ez>nearR2*1.25+20&&!(s.hot>time)&&!s.veer){ s.far=true; s.nx=0; s.nl=time; s.mx=Math.sin(s.yaw)*s.sp; s.mz=Math.cos(s.yaw)*s.sp; s.my=s.wy=0; s.mov=true; s.level=false; s.pitch=s.roll=0; s.x+=s.mx*dt; s.z+=s.mz*dt; s.y=H(s.x,s.z); continue; } }
    stepMan(s,i,dt); if(s.hands) CREW.rooted(s,dt); } mend(); }
// A man whose place is no longer a number would stop every bullet and infect whoever aims at him. Back to his first place with him, and say so.
let mended=0; function mend(){ for(const s of men) if(s.x!==s.x||s.z!==s.z||s.yaw!==s.yaw){ if(mended++<5) console.warn('Lost his place: '+s.u+' '+s.st+(s.was?' was '+s.was:'')); s.x=s.hx; s.z=s.hz; s.yaw=s.hd; s.y=H(s.x,s.z); s.sp=s.kx=s.kz=s.mx=s.mz=s.my=s.wy=0; s.fh=undefined; s.nl=0; } }
