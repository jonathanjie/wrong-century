// Missions by day, in the middle of a battle: one man worth finding among many, and things that happen whether you look or not.
// The missions are data in missions.js (`field` names the play, the rest are its numbers); the rules all missions share are in sortie.js.
// The persons of a mission (the king, his friends, messengers) are ordinary soldiers with a name, s.who, who go where the play sends them
// instead of where their company goes. When the army breaks they become soldiers like all others, and run.
const FIELD=(()=>{
  let M=null,C=null,J=null,G=[],cast=[],el=null,note='';
  const HID=5; // as long as nobody knows who he is, others ride in the way: a lucky burst is not enough
  const PLAY={},who=n=>cast.find(s=>s.who===n&&live(s)),all=n=>cast.filter(s=>s.who===n&&live(s)),goal=id=>G.find(g=>g.id===id),up=s=>!!s&&live(s)&&!!s.cast;
  const note1=(n,x)=>{ if(mode==='play') HUD.note(n,x); };

  /* ---------- people ---------- */
  function man(name,u,side,x,z,a,o){ const s=soldier(u,side,x,z,a,null,true); s.who=name; s.cast={x,z,v:0,a}; s.st='stand'; s.y=H(x,z); s.hp=1.5; Object.assign(s,o); men.push(s); cast.push(s); return s; }
  const go=(s,x,z,v,a)=>{ if(!up(s)) return; const c=s.cast; c.x=x; c.z=z; c.v=v; if(a!==undefined) c.a=a; },there=(s,r=2.5)=>Math.hypot(s.cast.x-s.x,s.cast.z-s.z)<r,wave=(s,t)=>{ if(s) s.rally=Math.max(s.rally,t); };
  const faceOf=(s,q)=>Math.atan2(q.x-s.x,q.z-s.z);
  function wear(s,u){ if(s.u===u) return; s.u=u; s.d=UNITS[u]; }
  // One step of a man who is sent: near and far alike.
  function drive(s,dt){ const c=s.cast,h=s.d.h>2; s.flinch=Math.max(0,s.flinch-dt); if(s.rally>0) s.rally-=dt; const ex=c.x-s.x,ez=c.z-s.z,l=Math.hypot(ex,ez); let v=0,f=c.a; if(l>(h?.9:.35)){ f=Math.atan2(ex,ez); v=Math.min(c.v,l*1.3+.3); }
    const da=turnBy(f,s.yaw),w=h?(c.bolt>time?5.5:2.4):6; s.yaw+=clamp(da,-dt*w,dt*w); if(Math.abs(da)>1) v*=.3; s.sp=lerp(s.sp,v,1-Math.exp(-dt*(c.bolt>time?5:2.6))); const mx=Math.sin(s.yaw)*s.sp,mz=Math.cos(s.yaw)*s.sp; s.x+=mx*dt; s.z+=mz*dt; slide(s,dt); s.y=H(s.x,s.z); s.mx=mx; s.mz=mz; s.far=false;
    s.gv=s.sp; s.ph+=dt*6.2832*ANIM.rate(s.sp,h,s.seed)/s.sc; s.stride=lerp(s.stride,Math.min(1.15,s.sp*.27),.1); s.atk=s.rally>0?.5+.42*Math.sin(time*6+s.seed*9):Math.max(0,s.atk-dt*3); s.cr=lerp(s.cr,c.kneel||0,.1); s.fear=0; s.pitch=s.roll=0; }

  /* ---------- the course of it ---------- */
  function clear(){ M=null; J=null; G=[]; document.body.classList.remove('field'); for(const m of marks) m.e.remove(); marks=[]; }
  function people(m){ clear(); cast=[]; C=m; J={t:0,st:'',clock:m.clock||0}; m.battle.nerve=[...m.nerve]; PLAY[m.field].people(m); }
  function begin(m){ M=C=m; J={t:0,st:'',clock:m.clock||0,of:m.clock||1,hold:0}; G=m.goals.map(g=>({...g,done:false,lost:false})); P.x=m.start.x; P.z=m.start.z; P.yaw=m.start.yaw||0; P.y=H(P.x,P.z); SNIPER.s.wide=m.wide||1.5; PLAY[m.field].begin?.(m); }
  function stop(){ clear(); }
  const done=g=>{ if(!g||g.done||g.lost) return false; g.done=true; note1(g.id); return true; },lose=g=>{ if(!g||g.done||g.lost) return; g.lost=true; note1(g.id); document.getElementById('note')?.classList.add('bad'); };
  function step(dt){ if(!M||!J) return; if(army[1].broke||army[0].broke){ for(const s of cast) if(up(s)){ s.cast=null; s.disc=.4; if(army[s.side].broke) s.nv=0; } if(!J.over){ J.over=1; finish(army[1].broke); } return; }
    J.t+=dt; PLAY[M.field].step(dt); if(J.hold>0&&(J.hold-=dt)<=0&&!ending){ J.over=1; finish(true); SORTIE.off(); } }
  // What can only be said when it is over: who still stands.
  function finish(win){ if(!win) return; if(M.field==='powder'){ done(goal('away')); if(who('warren')) done(goal('warren')); } for(const g of G){ if(g.line&&army[0].live/army[0].n>=g.line) g.done=true; if(g.keep&&!g.lost&&who(g.keep)) g.done=true; } }
  // The main thing is done: hold on while the news goes round.
  function won(){ J.hold=J.hold0=M.hold; J.clock=0; battle.nerve[1]=Math.max(.3,battle.nerve[1]); for(const s of men) if(s.side&&live(s)&&!s.cast) s.nv-=.12; for(const w of waves) if(!w.done&&w!==waves[0]){ w.done=true; w.home=1; for(const s of men) if(s.w===w&&live(s)) turn(s); } Snd.horn(74); for(const s of men) if(!s.side&&live(s)) s.nv=1; }
  const turn=s=>{ s.disc=0; s.nv=0; };
  function fell(s,o){ if(!M||!J) return; if(s.who) PLAY[M.field].fell(s,o); else PLAY[M.field].down?.(s,o); }
  // Brings all attacks that are still to come nearer by so many seconds.
  function hurry(by){ const k=Math.min(by,Math.max(0,J.clock-time-4)); if(k<=0) return; J.clock-=k; for(const w of waves) if(!w.done) w.t-=k; }

  /* ---------- Heraclea: which of them is the king ---------- */
  // The party rides along the front of the phalanx and stops here and there. The man in the splendid cloak rides first and is cheered.
  // The messengers go to somebody else, and two men never leave his side.
  PLAY.cloak={
    people(m){ const r=m.ride; cast=[]; const x=r.stops[0],z=r.z,a=Math.PI; man('cloak','megacles',1,x,z-3,a,{hp:2}); const n=r.friends,k=Math.random()*(n-3)|0; for(let i=0;i<n;i++) man(i===k?'king':i===k+1||i===k+2?'guard':'friend','hetairos',1,x-4-(i>>1)*3.4,z+(i%2?2.2:-.6),a,i===k?{hp:HID}:undefined); man('rider','herald',1,x+30,z+22,a,{hp:1}); const q=m.herd; man('sign','signaller',1,q.x,q.z,a); },
    begin(){ J.st='ride'; J.i=0; J.dir=1; J.wait=7; J.say=0; J.orders=0; J.saw=0; J.look=0; const r=M.ride; J.x=r.stops[0]; },
    order(){ const L=cast.filter(s=>['king','friend','guard'].includes(s.who)&&up(s)); return L; },
    step(dt){ const r=M.ride,k=who('king'),c=who('cloak'),msg=who('rider'),sg=who('sign'),begun=time>=J.clock&&J.clock>0||waves[0].done;
      if(sg&&!begun&&(J.sg=(J.sg||6)-dt)<0){ J.sg=11; wave(sg,2.5); } if(begun&&sg) go(sg,M.herd.x,M.herd.z,2,Math.PI);
      if(k&&SNIPER.found&&J.st==='ride'&&!J.hold) off('found');
      if(J.st==='ride'){ const X=r.stops[J.i],d=X-J.x; if(Math.abs(d)>.5) J.x+=Math.sign(d)*Math.min(Math.abs(d),r.v*dt); else { if(!J.stood){ J.stood=1; J.wait=r.wait; J.say=0; if(c){ wave(c,3); cheer(c); } } if((J.wait-=dt)<0){ J.stood=0; if(J.i+J.dir<0||J.i+J.dir>=r.stops.length) J.dir*=-1; J.i+=J.dir; } }
        const mv=Math.abs(d)>.5; if(c) go(c,J.x+J.dir*3.5,r.z-3.4,r.v*1.5,Math.PI); file(J.x,r.z,r.v*1.5,mv?undefined:Math.PI);
        // a messenger: out of the line, up to the king, a few words, and off again
        if(msg&&k&&!mv){ if(J.say===0&&J.wait<r.wait-1){ J.say=1; } if(J.say===1){ go(msg,k.x+2.3*J.dir,k.z+1.8,8,faceOf(msg,k)); if(there(msg,1.6)){ J.say=2; J.talk=3.6; } } else if(J.say===2){ msg.cast.a=faceOf(msg,k); k.cast.a=faceOf(k,msg); for(const s of cast) if(s.who==='friend'&&up(s)) s.cast.a=faceOf(s,k); J.talk-=dt; if(J.talk<2.9) wave(k,.3); if(SNIPER.sees(k)) J.look+=dt; if(J.talk<0){ J.say=3; J.orders++; go(msg,k.x+(Math.random()<.5?-1:1)*rnd(16,34),r.z+19,8.5,Math.PI); } } }
        else if(msg&&J.say&&J.say<3&&mv){ J.say=3; go(msg,J.x,r.z+19,8,Math.PI); }
        if(k&&!k.known&&J.look>=M.know) know(k); }
      else if(J.st==='away'){ if((J.back-=dt)<0&&!begun&&!J.hold){ J.st='ride'; J.stood=0; } else flight(J.ax,r.z+32); }
      else if(J.st==='dismay'){ flight(J.ax,r.z+30); if((J.back-=dt)<0){ J.st='show'; J.sx=-Math.sign(J.ax||1)*-44; J.ex=-J.sx; J.leg=0; if(k){ wear(k,'pyrrhus_bare'); know(k,1); } } }
      // he rides along his line with his face bare, so that they know him
      else if(J.st==='show'){ if(!k) J.st='behind'; else { const q=J.leg?J.ex:J.sx; go(k,q,r.z-2,J.leg?6:9,Math.PI); all('guard').forEach((s,i)=>go(s,k.x-(J.leg?Math.sign(J.ex):Math.sign(J.sx))*(3+i*2),k.z+2.4,9.5)); if(J.leg){ wave(k,.4); cheer(k); } if(there(k,4)&&J.leg++) { J.st='behind'; } } }
      else if(J.st==='behind'){ const L=GR.filter(g=>g.side&&g.on&&!g.ride),z=Math.min(r.z+26,(L.length?L.reduce((s,g)=>s+g.z,0)/L.length:r.z)+27); party(0,Math.max(z,40),3.2); }
      if(begun&&J.st==='ride') J.st='behind'; if(begun&&J.st==='away') J.st='behind'; if(begun) J.clock=0; },
    fell(s,o){ const k=s.who,g=k==='king'?'king':k; const line=M.ride; if(k==='king'){ done(goal('king')); J.st=J.st==='show'?'behind':J.st; if(J.st==='ride'||J.st==='dismay') J.st='away',J.back=999,J.bolt=-99,J.ax=s.x; if(J.clock>time) hurry(999); won(); return; }
      if(k==='sign'){ if(o.p) done(goal('herd')); for(const w of waves) if(w.u==='elephant'&&!w.done){ w.done=true; for(const e of men) if(e.w===w) turn(e); } return; }
      if(J.hold) { if(k==='cloak') lose(goal('spare')); return; }
      if(k==='cloak'){ lose(goal('spare')); J.bolt=undefined; J.st='dismay'; J.ax=s.x; J.back=M.ride.dismay; for(const q of men) if(q.side&&live(q)&&!q.cast) q.nv-=.16; for(const q of men) if(!q.side&&live(q)&&q.row<3&&Math.random()<.5) q.rally=rnd(2,5); hurry(Math.max(0,J.clock-time-M.ride.dismay-22)); return; }
      if(J.st==='ride'&&k!=='rider') off('shot'); } };
  const file=(x,z,v,a)=>{ const L=cast.filter(s=>['king','friend','guard'].includes(s.who)&&up(s)),k=who('king'); L.forEach((s,i)=>{ let X=x-J.dir*(2+(i>>1)*3.6),Z=z+(i%2?2.4:-.4); if(s.who==='guard'&&k){ const j=all('guard').indexOf(s)?1:-1; X=k.cast.x+j*2.1; Z=k.cast.z+1.5; } go(s,X,Z,v*1.15,a); if(a===undefined) s.cast.a=J.dir>0?Math.PI/2:-Math.PI/2; }); };
  const party=(x,z,v)=>{ J.dir=J.dir||1; file(x,z,v,Math.PI); const c=who('cloak'); if(c) go(c,x+4,z-2,v*1.1,Math.PI); const m=who('rider'); if(m) go(m,x+12,z+3,v*1.2,Math.PI); };
  // At the first shot two men take the king away between them. The others close up where he was, and follow.
  const flight=(x,z)=>{ if(J.bolt===undefined) J.bolt=J.t; const late=J.t-J.bolt<4.5; party(x,z,11); for(const s of cast) if(up(s)&&s.side){ if(s.who==='king'||s.who==='guard'){ go(s,s.cast.x,z+6,14); if(late) s.cast.bolt=time+.5; } else if(late&&s.who==='friend') go(s,x+(s.hx-x)%5,M.ride.z-1+(s.hz%3),5,Math.PI); } };
  const off=why=>{ J.bolt=undefined; J.st='away'; J.back=M.ride.away; J.ax=J.x; hurry(M.ride.cost); note1('k_eye'); };
  const know=(k,now)=>{ k.hp=Math.min(k.hp,1.5); k.known=M.field==='helmet'?'duke':'boss'; k.mark=time+120; if(!J.hold) note1(k.known==='duke'?'duke':'boss0'); if(J) J.known=1; };
  function cheer(c){ let n=0; for(const s of men) if(s.side===c.side&&s.st==='stand'&&s.row>=0&&s.row<2&&Math.abs(s.x-c.x)<16&&Math.abs(s.z-c.z)<34&&n++<26) s.rally=rnd(1.5,3.5); }

  /* ---------- Hastings: the man who lifts his helmet ---------- */
  // Under the banner they all look alike: mail, nasal helmet, kite shield. When enough goes wrong the word runs along the line that the duke is dead,
  // the men stop, and he has to show them his face. Ten seconds or so. Harold on his side has enemies with the same idea.
  PLAY.helmet={
    people(m){ cast=[]; const r=m.rest,a=Math.PI,n=m.friends; man('banner','gonfanon',1,r.x+14,r.z-2,a); man('odo','odo',1,r.x-3.4,r.z-1.6,a); man('eustace','chevalier',1,r.x+6,r.z,a); const k=Math.random()*n|0; for(let i=0;i<=n;i++) man(i===k?'duke':'friend','chevalier',1,r.x-9+(i%4)*4.4,r.z+2.6+(i/4|0)*3.4,a+rnd(-.2,.2),i===k?{hp:HID}:undefined); man('harold','harold',0,m.harold.x,m.harold.z,0,{hp:4}); man('dragon','dragon',0,m.harold.x+1.8,m.harold.z-1.2,0,{hp:3}); },
    begin(){ J.st='rest'; J.rum=0; J.shown=0; J.looked=0; J.ran=new Set(); J.flank=0; J.idle=3; },
    talk(n){ if(J.st==='rest'&&!J.hold) J.rum=Math.min(time<M.rumour.from?.97:1,J.rum+n); },
    step(dt){ const r=M.rest,d=who('duke'),L=cast.filter(s=>['duke','friend','eustace','odo','banner'].includes(s.who)&&up(s));
      this.talk(dt*M.rumour.time); for(const g of GR) if(g.side&&g.ran&&!J.ran.has(g)){ J.ran.add(g); this.talk(M.rumour.rout); } if(!J.breton&&time>M.breton){ J.breton=1; const g=GR.filter(g=>g.side&&g.on&&!g.ride&&(!g.w||g.w.done)&&g.near<40).sort((a,b)=>a.x-b.x)[0]; if(g){ rout(g); note1('run',Math.atan2(g.x-P.x,g.z-P.z)); } }
      if(J.st==='rest'){ if((J.idle-=dt)<0){ J.idle=rnd(4,7); J.gx=rnd(-9,9); J.gz=rnd(-3,3); L.forEach((s,i)=>go(s,r.x+J.gx+(s.hx-r.x)+rnd(-1,1),r.z+J.gz+(s.hz-r.z)+rnd(-1,1),2.4,Math.PI+rnd(-.4,.4))); }
        if(d&&J.rum>=1&&!J.hold){ J.st='rumour'; J.w=3.4; Snd.horn(87); note1('rumour'); for(const g of GR) if(g.side&&g.on&&g.near>6) g.pause=Math.max(g.pause||0,7); for(const s of men) if(s.side&&live(s)&&!s.cast) s.nv-=.1; for(const s of men) if(!s.side&&live(s)&&s.row<2&&Math.random()<.3) s.rally=rnd(1,3); } }
      else if(!d){ J.st='rest'; J.rum=0; }
      else if(J.st==='rumour'){ if((J.w-=dt)<0){ J.st='show'; J.sx=(Math.random()<.5?-1:1)*M.show.x; J.w=M.show.t; J.leg=0; wear(d,'duke_bare'); } }
      else if(J.st==='show'){ const e=who('eustace'),v=M.show; if(!J.leg){ go(d,J.sx,v.z,10.5,Math.PI); if(there(d,4)) J.leg=1; } else { const q=-J.sx; go(d,q,v.z,v.v,Math.PI); wave(d,.4); cheer(d); J.w-=dt; } if(e){ go(e,d.x+2.8*Math.sign(J.sx),d.z+1.6,11); e.cast.a=faceOf(e,d); wave(e,.3); } if(!d.known&&SNIPER.sees(d)&&(J.looked+=dt)>.25||Math.hypot(d.x-P.x,d.z-P.z)<30) know(d); if(J.w<0||J.leg&&there(d,2)){ J.st='back'; J.shown++; J.w=7; for(const s of men) if(s.side&&live(s)) s.nv=Math.min(1,s.nv+.25); for(const g of GR) if(g.side) g.pause=0; } }
      else if(J.st==='back'){ go(d,r.x,r.z+4,9,Math.PI); const e=who('eustace'); if(e) go(e,r.x+4,r.z,9,Math.PI); if((J.w-=dt)<0){ wear(d,'chevalier'); d.hp=HID; J.st='rest'; J.rum=M.rumour.again; J.idle=0; J.looked=0; if(d.mark>time) d.mark=Math.min(d.mark,time+25); d.known=''; } }
      // four horsemen round the end of the wall
      const h=who('harold'); if(!J.flank&&time>M.hunt.t&&h&&!J.hold){ J.flank=1; const s0=M.hunt.side||(Math.random()<.5?-1:1); J.way=M.hunt.way.map(q=>[q[0]*s0,q[1]]); for(let i=0;i<4;i++){ const s=man('hunter','hunter',1,J.way[0][0]+i*2.4*s0,J.way[0][1]+i*2.6,Math.PI,{hp:2}); s.leg=1; } army[1].n+=4; note1('in',Math.atan2(J.way[1][0]-P.x,J.way[1][1]-P.z)); Snd.horn(130); }
      if(J.flank){ J.struck=J.struck||0; for(const s of all('hunter')){ if(!h){ go(s,-J.way[0][0]*.2,r.z,8); continue; } const q=J.way[s.leg]; if(q){ go(s,q[0],q[1],M.hunt.v); if(there(s,6)) s.leg++; } else { go(s,h.x,h.z,M.hunt.v); if(Math.hypot(s.x-h.x,s.z-h.z)<2.6){ if(!J.struck++){ wave(s,1); kill(s,{dir:s.yaw}); } /* his housecarls stop the first of them */ else { kill(h,{dir:s.yaw}); lose(goal('harold')); for(const e of men) if(!e.side&&live(e)) e.nv-=.3; Snd.horn(74); } } } } } },
    fell(s,o){ const k=s.who; if(k==='duke'){ if(o.p){ done(goal('duke')); won(); } return; } if(k==='harold'){ lose(goal('harold')); return; } if(k==='banner'){ if(o.p) done(goal('banner')); this.talk(M.rumour.banner); } else if(s.side&&k!=='hunter') this.talk(M.rumour.friend); },
    meter(){ return J.hold||!who('duke')?null:J.st==='rest'?['rumour',J.rum]:['rumour',J.st==='show'&&J.leg?J.w/M.show.t:1]; },
    marks(f){ for(const s of all('hunter')) f('h'+cast.indexOf(s),'pasha',s.x,s.y+3.4,s.z,'run'); const h=who('harold'); if(h&&J.flank&&all('hunter').length) f('har','harold',h.x,h.y+3,h.z,'key'); } };

  /* ---------- Bunker Hill: when the powder is gone ---------- */
  // Nobody fires until they are close, and every shot is one fewer. Twice that is enough. The third time it is not, and then it matters how many get away over the Neck.
  PLAY.powder={
    people(m){ cast=[]; man('warren','warren',0,m.warren.x,m.warren.z,0,{hp:3}); },
    begin(){ J.st='hold'; J.pow=1; J.off=0; J.n=1; J.saved=0; J.out=0; goal('officers').now=()=>J.off>=M.officers?'':J.off; },
    left(){ return men.reduce((n,s)=>n+(!s.side&&!s.d.gun&&(live(s))?1:0),0); },
    step(dt){ const w=who('warren'),g3=J.third||(J.third=GR.filter(g=>g.side&&g.w&&waves.indexOf(g.w)>=M.third)),now=waves.filter(w=>w.done).length; J.n=now>M.third?3:now>M.second?2:1;
      if(w&&J.st==='hold') w.cast.kneel=Math.sin(time*.5)>.2?.55:0;
      if((J.g=(J.g||0)-dt)<0){ J.g=.5; const C=men.filter(s=>s.side&&s.d.gun); if(C.length&&C.every(s=>s.d.wreck||CREW.serving(s)<=1)) done(goal('guns')); if(J.off>=M.officers) done(goal('officers')); }
      // Whoever walks off before the others are sent home covers nobody
      if(J.st==='hold'&&!ending&&P.alive){ const q=M.hill; if(P.x<q[0]||P.x>q[1]||P.z<q[2]){ if(!J.astray) note1('line'),document.getElementById('note')?.classList.add('bad'); if((J.astray=(J.astray||0)+dt)>12) return end(false,'You were the first man over the Neck.'); } else J.astray=0; }
      if(J.st==='hold'){ const near=g3.some(g=>g.on&&g.w.done&&g.near<7); if(J.n===3&&(near||J.pow<=0)||J.pow<=0&&GR.some(g=>g.side&&g.on&&g.near<14)||army[0].live<army[0].n*.45){ J.st='away'; J.t0=time; J.tot=this.left(); J.need=Math.ceil(J.tot*M.save); battle.nerve=[-1,battle.nerve[1]]; J.clock=time+M.leave; J.of=M.leave; note1('neck'); Snd.horn(165); for(const s of men) if(!s.side&&live(s)&&!s.cast&&!s.d.gun&&s.x<M.cover.x) this.leave(s,s.seed*3); } }
      else if(J.st==='away'){ if(!J.cov&&time>J.t0+M.cover.t){ J.cov=1; for(const s of men) if(!s.side&&live(s)&&!s.cast&&!s.d.gun&&!s.off2) this.leave(s,s.seed*4); }
        for(const s of men){ if(s.side||!s.off2||!live(s)) continue; s.nv=.1; s.disc=0; if(s.st!=='flee'&&time>s.off2){ s.st='flee'; s.row=-1; s.rally=0; s.veer=null; } s.fh=Math.PI+clamp((M.neck.x-s.x)*-.012,-.7,.7); if(s.z<M.neck.z){ s.st='gone'; J.saved++; } }
        if(w&&time>J.t0+M.warren.t){ J.wl=J.wl||0; const q=M.warren.way[J.wl]; if(q){ go(w,q[0],q[1],3.9); if(there(w,2)) J.wl++; } else { go(w,w.x,M.neck.z-4,4.1); if(w.z<M.neck.z+1){ w.st='gone'; J.saved++; J.warren=1; done(goal('warren')); } } }
        const L=this.left(); if(J.saved>=J.need) done(goal('away')); if((L===0||time>J.clock)&&!ending){ if(goal('away').done) end(true); else end(false,`${J.saved} of ${J.tot} came away.`); } } },
    leave(s,t){ s.off2=time+t; s.g&&(s.g.hh=0); },
    dry(s,dd){ if(s.d.gun||s.who) return false; if(dd>M.fireAt||J.pow<=0) return true; J.pow-=1/M.shots; return false; },
    down(s,o){ if(s.side&&o.p&&s.was_==='off'){ J.off++; if(s.g) s.g.scare=Math.min(.55,s.g.scare+(M.load[kitId].scare||M.scare)); } },
    fell(s){ if(s.who==='warren') lose(goal('warren')); },
    meter(){ return J.st==='hold'?['powder',J.pow,J.n]:['neck',J.saved/Math.max(1,J.need),J.saved]; },
    marks(f){ if(J.st==='away') f('neck','neck',M.neck.x,H(M.neck.x,-90)+3,M.neck.z,'key'); const w=who('warren'); if(w&&J.st==='away') f('w','warren',w.x,w.y+2.6,w.z); } };

  /* ---------- on the screen ---------- */
  let marks=[],last='';
  const F=d=>`<path d="${d}" fill-rule="evenodd"/>`;
  function icons(){ const I=HUD.I,S=MIS.SVG; Object.assign(I,{king:I.crown,herd:S.horn,spare:F('M12 1.500a4 4 0 0 1 3.600 5.800C19 9 20.500 13 21.500 21.500c-3 1-6 1.300-9.500 1.300s-6.500-.3-9.500-1.300C3.500 13 5 9 8.400 7.300A4 4 0 0 1 12 1.500zM9 9.800c-1.500 2.700-2.400 6-2.700 9.500 1 .300 2 .400 3.200.500zM15 9.800l-.500 10c1.200-.100 2.200-.200 3.200-.500-.300-3.500-1.200-6.800-2.700-9.500z'),line:F('M4 3l4 1.500v9c0 3-2 5-4 6.500-2-1.500-3.500-3.500-3.500-6.500v-9zM12 3l4 1.500v9c0 3-2 5-4 6.500-2-1.500-4-3.500-4-6.500v-9zM20 3l3.500 1.500v9c0 3-1.500 5-3.500 6.500-2-1.500-4-3.500-4-6.500v-9z'),boss0:I.crown,clock:S.sun,duke:F('M12 1.500c4 2 6.500 6 6.800 11l-5-.8V17h-3.600v-5.300l-5 .800C5.500 7.500 8 3.500 12 1.500zM6 15l2.800 1v3L12 22l3.200-3v-3l2.800-1c0 4-2 7.500-6 8.500-4-1-6-4.500-6-8.500z'),harold:I.crown,banner:F('M3.500 1h2v22h-2zM7 2.500h14l-4 5 4 5H7zM12.300 4v2.500H9.800v2h2.500V11h2V8.500h1.500v-2h-1.500V4z'),rumour:F('M2 3h20v13h-9l-5.500 5.500V16H2zM6 7v2h12V7zM6 11v2h8v-2z'),away:F('M1 20c3-8 6-11 11-11s8 3 11 11h-4c-2-5-4-7-7-7s-5 2-7 7zM10.500 7.500V5H8l4-4.500L16 5h-2.500v2.500z'),neck:F('M1 20c3-8 6-11 11-11s8 3 11 11h-4c-2-5-4-7-7-7s-5 2-7 7zM10.500 7.500V5H8l4-4.500L16 5h-2.500v2.500z'),officers:I.k_off,guns:I.k_gun,warren:F('M9.500 2h5v5h5v5h-5v5h-5v-5h-5V7h5zM5 19h14v3H5z')}); }
  const svg=n=>`<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${HUD.I[n]||MIS.SVG[n]||''}</svg>`;
  function ui(){ if(!el){ icons(); el=document.createElement('div'); el.id='fld'; el.innerHTML='<div id="f-goals"></div><div id="f-clock" role="img" aria-label="Time until it changes"></div><div id="f-marks"></div>'; $('hud').insertBefore(el,$('touch')); } document.body.classList.add('field'); last=''; draw(); }
  function draw(){ if(!el||!J) return; const s=G.map(g=>g.id+(g.done?1:g.lost?2:0)+(g.now?g.now():'')).join(); if(s!==last){ last=s; $('f-goals').innerHTML=G.map(g=>`<span class="${g.main?'key ':''}${g.done?'done':g.lost?'lost':''}" role="img" aria-label="${g.n}">${svg(g.id)}</span>`).join(''); }
    const c=$('f-clock'),h=J.hold>0,left=h?J.hold:Math.max(0,J.clock-time),q=h?J.hold/J.hold0:left/(J.of||1),m=PLAY[M.field].meter?.(); c.hidden=!h&&!(left>0)&&!m; if(!c.hidden){ const k=m&&!h?m:[h?'line':'clock',q,Math.ceil(left)]; c.style.setProperty('--p',clamp(k[1],0,1)); c.classList.toggle('hold',h); const t=k[0]+'|'+(k[2]??''); if(c.dataset.t!==t){ c.dataset.t=t; c.innerHTML=svg(k[0])+(k[2]!==undefined?`<b>${k[2]}</b>`:''); } } }
  function mark(id,ic1,x,y,z,cls){ let m=marks.find(m=>m.id===id); if(!m){ const e=document.createElement('div'); e.className='m-mark '+(cls||''); e.innerHTML=svg(ic1); $('f-marks').append(e); marks.push(m={id,e}); } m.on=1; MIS.screen(x,y,z,m.e,.95); }
  function frame(dt){ if(!M||mode!=='play') return; draw(); for(const m of marks) m.on=0; PLAY[M.field].marks?.(mark); marks=marks.filter(m=>{ if(m.on) return true; m.e.remove(); return false; }); }
  function words(e){ if(!M) return; const w=M.ends?.[e.win?(G.find(g=>g.main).done&&J.st!=='hold'?'win':'other'):'lose']; if(w&&e.win) battle.win=w; if(e.win){ const d=G.filter(g=>g.done&&!g.main).map(g=>g.did).filter(Boolean); if(d.length){ const t=d.length>1?d.slice(0,-1).join(', ')+' and '+d.at(-1):d[0]; e.why=t[0].toUpperCase()+t.slice(1)+'.'; } } }
  const dry=(s,dd)=>!!M&&!!J&&!!PLAY[M.field].dry&&PLAY[M.field].dry(s,dd);
  const row=()=>M&&M.field==='powder'&&J?['Came away',J.tot?J.saved+' of '+J.tot:PLAY.powder.left()+', and the hill']:null;
  return {row,PLAY,man,go,wave,wear,who,all,goal,done,lose,won,hurry,turn,there,faceOf,cheer,know,note1,up,F,svg,stop,begin,people,ui,step,frame,fell,drive,words,dry,get goals(){ return G; },get cast(){ return cast; },get state(){ return J; }}; })();
