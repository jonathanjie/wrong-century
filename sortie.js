// The rules every mission shares: the small load you carry, what is counted, the grade, and glasses for everyone.
// What happens in a mission is in stealth.js (by night, unseen) and field.js (by day, in a battle); the missions themselves are data in missions.js.
const SORTIE=(()=>{
  let M=null,C=null,recall=0; const ON=()=>!!battle.mission&&mode==='play', left=()=>P.mag+P.res, loadOf=(m,k=kitId)=>m.load[k];
  const day=()=>M&&M.field&&battle.mission===M;
  // A copy of the kit with the load of this mission. There is no crate and nobody brings more.
  function equip(m){ M=m; const L=loadOf(m),k=KITS[kitId]; K={...k,glass:1,p:{...k.p,mag:L.mag,res:L.res,crate:0},q:kitId==='sniper'?k.q:{...k.q,max:L.q||0},f:kitId==='sniper'?k.f:{n:'Binoculars',cd:.3}}; if(m.field) K.hush=1;
    P.mag=L.mag; P.res=L.res; P.q=K.q.max; P.fcd=0; P.quiet=kitId!=='gunner'; P.fn=kitId==='sniper'?L.f:undefined; C={full:L.mag+L.res,found:false,best:0,loud:!!L.loud}; recall=0; }
  function begin(){ const m=battle.mission; FIELD.stop(); if(!m){ M=null; MIS.begin(); return; } equip(m); if(m.field){ MIS.stop(); FIELD.begin(m); } else MIS.begin(); }
  function stop(){ MIS.stop(); FIELD.stop(); M=null; }
  const people=m=>m.field?FIELD.people(m):MIS.people(m), ui=()=>{ if(day()) FIELD.ui(); else if(MIS.on) MIS.ui(); };
  const goals=()=>day()?FIELD.goals:MIS.goals;
  function step(dt){ if(!M||!ON()) return; if(day()&&SNIPER.found) C.found=true; if(!day()&&MIS.seen) C.found=true; if(day()) FIELD.step(dt); else MIS.hold(dt); }
  // They give it up: the signal goes round to fall back.
  function off(){ if(ending||army[1].broke) return; army[1].broke=true; for(const w of waves) w.done=true; end(true); }
  function fell(s,o){ if(!M) return; if(s.side&&o.p) C.best=Math.max(C.best,Math.hypot(s.x-P.x,s.z-P.z)); if(day()) FIELD.fell(s,o); }
  // The marine's rifle wears its suppressor in the field as it does at night.
  const mute=()=>day()&&kitId==='marine'&&P.quiet;
  function shot(){ if(!day()||kitId==='sniper') return false; SNIPER.alarm(mute()); if(!mute()) return false; muzzle.intensity=.35; Snd.noise(0,.035,3400,700,.16,'lowpass'); Snd.tone(0,.05,150,58,.16); Snd.noise(.045,.018,4200,3200,.07,'bandpass',5); return true; }

  /* ---------- what it was worth ---------- */
  // Out of 100: the main goal 50, the others 25 together, never seen 15, half your rounds brought back 10. A machine gun cannot go unseen; for it the rounds count 25.
  const MARK=[[85,'A'],[68,'B'],[50,'C'],[0,'D']];
  function points(){ const G=goals(),main=G.find(g=>g.main),o=G.filter(g=>!g.main); return (main.done?50:10)+(o.length?25*o.filter(g=>g.done).length/o.length:25)+(C.loud?0:C.found?0:15)+(C.loud?25:10)*Math.min(1,left()/C.full/.5); }
  const grades=m=>store.get('grade',{})[m.of]||{}, bestOf=m=>Object.values(grades(m)).sort()[0]||'';
  function result(win){ if(!M) return null; const p=win?points():0,g=win?MARK.find(q=>p>=q[0])[1]:'',all=store.get('grade',{}),mine=all[M.of]||(all[M.of]={}),old=mine[kitId]; if(g&&(!old||g<old)){ mine[kitId]=g; store.set('grade',all); }
    const t=Math.round(time),L=left(); return {g,rows:[['Grade',g?g+(old?old>g?' (was '+old+')':old<g?' (best '+old+')':'':''):'None'],...goals().map(q=>[q.n,q.done?'Done':'Not done']),[kitId==='gunner'?'Belt left':'Rounds left',L+' of '+C.full],['Seen by them',C.found?'Yes':'Never'],['Longest shot that told',C.best?Math.round(C.best)+' m':'None'],FIELD.row()||['Your line still standing',Math.round(army[0].live/army[0].n*100)+'%'],['Time',(t/60|0)+':'+String(t%60).padStart(2,'0')]]}; }

  /* ---------- for the menu ---------- */
  const say=m=>loadOf(m).say,rounds=m=>loadOf(m).mag+loadOf(m).res;
  function arms(m){ const L=loadOf(m),k=KITS[kitId],o=[[k.p.n,L.mag+L.res]]; if(L.q) o.push([k.q.n,L.q]); if(L.stones) o.push(['Stones to throw',L.stones]); if(L.charges) o.push(['Charges',L.charges]); if(L.f) o.push([k.f.n,L.f]); o.push([kitId==='sniper'?'Spotting scope':'Binoculars','']); return o; }
  function tally(m){ const g=grades(m),l=m.kits.filter(k=>g[k]).map(k=>KITS[k].n.toLowerCase()+' '+g[k]); return l.length?' Best grade: '+l.join(', ')+'.':''; }
  addEventListener('keydown',e=>{ if(e.code==='KeyB'&&ON()&&!paused&&P.alive&&!e.repeat&&K.glass&&!(P.rel>0&&kitId==='sniper')) SNIPER.glass(); });
  return {begin,stop,people,ui,step,fell,off,shot,result,grades,bestOf,say,rounds,arms,tally,get mute(){ return mute(); },get day(){ return day(); },get on(){ return ON(); },get count(){ return C; },points}; })();
