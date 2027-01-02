// Small changes to the JavaScript rules on their way in. With `exact` they come out comparable bit for bit with the module; always, window.HOSTN sets how many men a machine carries.
const one=(s,a,b)=>{ if(!s.includes(a)) throw Error('patch: '+a.slice(0,60)); return s.replace(a,()=>b); };
const PATCH={ 'world.js':s=>{ return one(s,'const DUST=()=>{','const DUST=()=>{ if(window.LK) return [.5,.5,.5];'); },
'army.js':s=>{ s=one(s,"if(s.mov){ // beyond","if(0){ // beyond"); return one(s,"function stepMen(dt){ CREW.stepGuns(dt); beat=(beat+1)%6; const two=dt*2,px=P.x,pz=P.z;","function stepMen(dt){ CREW.stepGuns(dt); beat=(beat+1)%6; const two=dt*2,px=P.x,pz=P.z;\n for(let i=0;i<men.length;i++){ const s=men[i]; if(s.done||!s.far||!s.mov) continue; const st=s.st; if(st==='gone'||st==='wait'||st==='dead') continue; const ex=s.x-px,ez=s.z-pz,q=ex*ex+ez*ez>1e4; if(!q||(i+beat&1)===0){ const t=q?two:dt; s.x+=s.mx*t; s.z+=s.mz*t; s.y+=s.my*t; s.yaw+=s.wy*t; s.ph+=s.pv*t; if(s.atk>0) s.atk=Math.max(0,s.atk-t*3.2); } }\n"); } };
// The pitch of an arrow's ring on armour is drawn at the strike by the one and after the step by the other. It is only a sound, so it takes no chance here.
const ring=s=>one(s,'rnd(1800,2800)','2300');
const size=s=>s.replace(/const HOST=\(\)=>([^;]*);/,'const HOST=()=>window.HOSTN||($1);'), // every (...)**2 becomes sq2(...), whatever is inside the brackets
 sq=s=>{ for(let i;(i=s.search(/\)\*\*2(?![.\d])/))>=0;){ let n=0,j=i; for(;j>=0;j--){ if(s[j]===')') n++; if(s[j]==='('&&!--n) break; } s=s.slice(0,j)+'sq2'+s.slice(j,i+1)+s.slice(i+4); } return s; };
const SAME=['game.js','army.js','ranks.js','world.js','cover.js','crew.js','lands.js','ff.js'];
module.exports=exact=>(f,s)=>{ if(exact&&SAME.includes(f)){ s=sq(s); if(PATCH[f]) s=PATCH[f](s); } if(exact&&(f==='game.js'||f==='core.js')) s=ring(s); return f==='army.js'?size(s):s; };
