// Friendly fire. Your rounds do not ask whose side a man is on. Your own soldiers keep out of your way when they can, and remember when you did not.
const OWN=(()=>{
  let heat=0,T0=0,T1=0,near={},one=0,oneT=-9;
  const on=()=>opts.ff!==false,pal=s=>!s.side&&live(s),w=()=>clamp(Math.sqrt(110/Math.max(1,army[0].n)),.25,1);
  const facing=(s,x,z)=>Math.atan2(x-s.x,z-s.z);
  // Among thousands nobody is looked up one by one: a list of your own men made at most once a step, and the neighbour grid for whoever is close to a spot.
  const own=[]; let ownT=-1,ownM=null; function ours(){ if(ownT!==time||ownM!==men){ ownT=time; ownM=men; own.length=0; for(const s of men) if(pal(s)) own.push(s); } return own; }
  function around(x,z,r,f){ const a=gi(x-r),b=gi(x+r),c=gi(z-r),d=gi(z+r),R=r*r; for(let j=c;j<=d;j++) for(let i=a;i<=b;i++) for(let k=grid[j*GN+i];k>=0;k=nxt[k]){ const s=men[k]; if(s&&pal(s)){ const e=(s.x-x)**2+(s.z-z)**2; if(e<R&&f(s,e)) return true; } } return false; }
  // One of yours has gone down by your hand.
  function felled(s){ stats.ff=(stats.ff||0)+1; P.ffT=.45; P.ffN=(P.ffS>0?P.ffN||0:0)+1; P.ffS=1.8; one=time-oneT<.5?one+1:1; oneT=time; heat+=w()/Math.sqrt(one); }
  // Those who saw it are shaken, draw back from the body and stare at you.
  function dismay(s){ around(s.x,s.z,15,(q,e)=>{ if(q===s) return; const d=Math.sqrt(e),k=1-d/17; q.nv-=.16*k*(1.3-q.disc); q.flinch=Math.max(q.flinch||0,.55*k); if(d<4&&q.d.h<2){ const a=facing(s,q.x,q.z); shove(q,Math.sin(a),Math.cos(a),1.4); } if((q.td||99)>4.5&&Math.random()<.8){ q.gl=time+rnd(1.3,3.4); q.glA=time+rnd(.1,.45); } }); }
  // A round has gone by. It frightens whoever it nearly hit, and they get down.
  function graze(o,d,L){ P.hot=time; if(!on()) return; const f=d.x*d.x+d.z*d.z; if(f<1e-3) return; for(const s of ours()){ if(!live(s)) continue; const t=((s.x-o.x)*d.x+(s.z-o.z)*d.z)/f; if(t<.3||t>L) continue; const ex=o.x+d.x*t-s.x,ez=o.z+d.z*t-s.z,e=Math.hypot(ex,ez); if(e>s.d.r+.75) continue; const y=o.y+d.y*t-s.y; if(y<-.3||y>s.d.h+.7) continue; s.nv-=.035*(1.25-s.disc); s.flinch=Math.max(s.flinch||0,.42); s.dk=time+rnd(.7,1.3); s.dw=0; } }
  // What the crosshair rests on, twenty times a second: quick enough that it turns blue before the finger closes.
  function sight(){ P.ffAim=false; if(!on()||!P.alive) return null; let A,o,d,h; if(K.eye){ o=camera.getWorldPosition(V(0,0,0)); d=camera.getWorldDirection(V(0,0,0)); const g=groundHit(o,d); h=rayMen(o,d,g); const t=h.find(q=>q.s.side)?.t??g; A={o,d,t,p:o.clone().addScaledVector(d,t)}; if(h[0]?.t>220) h=[]; } else { A=aim(); o=gunPos(); d=A.p.clone().sub(o).normalize(); h=rayMen(o,d,Math.min(220,A.p.distanceTo(o)+1)); } P.ffAim=!!h[0]&&!h[0].s.side||!!K.p.boom&&close(A.p.x,A.p.z,K.p.boom*.66+.3)>0; return {A,o,d}; }
  // Would the shell strike one of yours on its way from o to p? k is the height its arc gains over a straight line.
  function blocked(o,p,k){ const X=p.x-o.x,Z=p.z-o.z,L=Math.hypot(X,Z); if(L<1.5) return false; for(const s of ours()){ const t=((s.x-o.x)*X+(s.z-o.z)*Z)/L; if(t<1.2||t>L) continue; if(Math.abs((s.x-o.x)*Z-(s.z-o.z)*X)/L>.85) continue; const y=o.y+(p.y-o.y)*t/L+k*t*(L-t)-s.y; if(y<s.d.h*(s.cr>.5?s.dk>time?.56:.72:1)+.2) return true; } return false; }
  // The line from the muzzle, ten times a second: who is in it and who sees that.
  function lane(l){ near={}; if(!l) return; const{A,o,d}=l,f=d.x*d.x+d.z*d.z;
    const hot=P.hot!==undefined&&time-P.hot<1.3||keys.fire||K.eye&&P.ads>.4,R=hot?36:11; if(f>.05) for(const s of ours()){ const t=((s.x-o.x)*d.x+(s.z-o.z)*d.z)/f; if(t<.3||t>R) continue; const ex=s.x-o.x-d.x*t,ez=s.z-o.z-d.z*t,e=Math.hypot(ex,ez),W=s.d.r+(hot?.62:.28)+t*.008; if(e>W) continue; const y=o.y+d.y*t-s.y; if(y<-.2||y>s.d.h+.35) continue;
      // a man at blows has his eyes on the enemy, and only some hear you
      if(!s.dw||time-s.dw>1.5) s.dw=time+rnd(.04,hot?.16:.5)+((s.td||99)<3?rnd(.3,1.6):0); if(time<s.dw) continue; s.dw=time; const low=s.d.h<2&&y>1.12; if(low) s.dk=time+rnd(.45,.8); if(s.d.h<4&&e<s.d.r+.3+t*.006&&(!low||e<.3)){ const k=e>.05?1/e:0,sx=k?ex*k:d.z*(s.seed<.5?1:-1),sz=k?ez*k:-d.x*(s.seed<.5?1:-1); shove(s,sx,sz,(low?.5:1.9)*(s.d.h>2?2.5:1)); } }
    // would the heavy weapons catch your own men where you are looking?
    const g=A.p,cnt=r=>around(g.x,g.z,r,()=>true); if(A.t<300||!K.eye){ near.q=P.ffAim||kitId!=='apache'&&blocked(kitId==='tank'?tank.gun.localToWorld(V(0,0,5.5)):o,g,{marine:.001,gunner:.0001,tank:.00007}[kitId])||cnt({marine:4.2,gunner:5.5,tank:7,apache:5.5}[kitId]);
      if(kitId==='marine'){ const rx=-Math.cos(P.yaw),rz=Math.sin(P.yaw); near.f=ours().some(s=>Math.abs((s.x-g.x)*rx+(s.z-g.z)*rz)<48&&Math.abs((s.x-g.x)*rz-(s.z-g.z)*rx)<4.6); } else if(kitId==='gunner') near.f=cnt(13); else if(kitId==='tank') near.f=ours().some(s=>{ const x=s.x-o.x,z=s.z-o.z,l=Math.hypot(x,z); return l<50&&(x*d.x+z*d.z)/l>.965; }); } }
  // Nobody walks into your rifle. A man with no enemy on him gives you an arm's length, and more in front where the gun is.
  function room(s,x,z,g,dt){ if(!K.eye||s.d.h>4||(s.td||99)<2.2) return; const c=x*Math.sin(P.yaw)+z*Math.cos(P.yaw),R=.85+.65*Math.max(0,c); if(g<R) shove(s,x,z,(R-g)*34*dt*(s.d.h>2?3:1)); }
  // Men get clear of a moving tank if they see it coming.
  function tracks(){ const v=P.sp||0; if(Math.abs(v)<.8) return; const S=Math.sin(P.body)*Math.sign(v),C=Math.cos(P.body)*Math.sign(v),far=5+Math.abs(v)*1.3; for(const s of ours()){ if(s.d.h>4) continue; const x=s.x-P.x,z=s.z-P.z,a=x*S+z*C,b=x*C-z*S; if(a<0||a>far||Math.abs(b)>2.9) continue; if((s.td||99)<2.5&&Math.random()<.6) continue; const k=(b||s.seed-.5)>0?1:-1; shove(s,C*k,-S*k,1.5*(s.d.h>2?3:1)); s.flinch=Math.min(.42,Math.max(s.flinch||0,.3)); } }
  function tick(dt){ if(mode!=='play'||!army||!P) return; if(time<T0){ heat=0; T0=T1=0; oneT=-9; } P.ffT=Math.max(0,(P.ffT||0)-dt); P.ffS=Math.max(0,(P.ffS||0)-dt); heat*=Math.exp(-dt/15); if(time-T1<.045) return; T1=time; const l=sight(); if(time-T0<.1) return; const e=Math.min(.3,time-T0); T0=time; lane(l); if(!on()) return; if(kitId==='tank') tracks(); if(heat>2.5&&!army[1].broke) for(const s of ours()) s.nv-=Math.min(.3,heat*.014)*e*(1.3-s.disc*.4); }
  // Called for a man who is ducking your fire, or staring at you over a friend's body. Bends his facing and speed.
  function sway(s){ if(s.dk>time){ if(SV>0) SV*=.3; return; } if(s.gl>time&&time>s.glA&&(s.td||99)>3.5&&s.st!=='flee'){ const d=Math.hypot(P.x-s.x,P.z-s.z); SF=facing(s,P.x,P.z); SV=d<6?-1.2:0; s.ls=0; } }
  // Aircraft and mortars: anyone who hears them coming throws himself down or runs for it.
  function warn(test,t,len){ if(on()) timers.push({t,f:()=>{ for(const s of ours()){ const a=test(s); if(a===null) continue; if(s.d.h<2){ s.dk=time+len*rnd(.7,1.1); if((s.td||99)>4&&!s.rally) s.veer={a:a+rnd(-.4,.4),t:rnd(.5,1)}; } } }}); }
  const behind=()=>{ if(!on()) return; for(const s of ours()){ const x=s.x-P.x,z=s.z-P.z,l=Math.hypot(x,z); if(l>9||l<.1||-(x*Math.sin(P.yaw)+z*Math.cos(P.yaw))/l<.8) continue; const k=1-l/10; shove(s,x/l,z/l,7*k); s.flinch=1; s.nv-=.25*k; if(l<2.6) hurt(s,.9,{p:1,v:[x/l*6,2.5,z/l*6]}); } };
  // What a shell in flight runs into on your own side. Men who have got down let it pass over.
  function inWay(s){ if(!on()||s.o0&&s.p.distanceTo(s.o0)<1.2) return null; const q=nearest(s.p.x,s.p.z,.62,0); return q&&s.p.y<q.y+q.d.h*(q.cr>.5?q.dk>time?.56:.72:1)+.05?q:null; }
  const close=(x,z,r)=>{ if(!on()) return 0; let n=0; around(x,z,r,()=>{ n++; }); return n; };
  return {on,felled,dismay,graze,tick,sway,warn,room,behind,inWay,close,get near(){ return near; },get heat(){ return heat; },why:()=>heat>3&&stats.ff>Math.max(6,army[0].n*.03)?'You killed too many of them. Your own line ran from you.':'Your line broke and ran.'}; })();
