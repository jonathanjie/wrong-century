// Cover. What a ball, an arrow or a shell meets on its way: a bank, a wall, a rock, a house.
// The field in squares of half a metre, each holding how high something solid reaches there. A shot looks along them, so a line of sight costs next to nothing,
// for thousands of men as for one. Walls come from T.solid, the ground from H(). Fences marked thin stop nobody's bullet.
const COV=(()=>{
  const C=.5,N=800,tops=new Float32Array(N*N).fill(NaN);
  const cell=v=>Math.floor(v/C)+N/2;
  // How high it is solid here.
  function top(x,z){ const i=cell(x),j=cell(z); if(i<0||j<0||i>=N||j>=N) return -1e9; const k=j*N+i; let v=tops[k]; if(v!==v){ tops[k]=H((i-N/2+.5)*C,(j-N/2+.5)*C)-.08; v=tops[k]; } return v; }
  const clear=()=>tops.fill(NaN);
  function wall(x,z,r,t){ const e=r+.3; for(let j=cell(z-e);j<=cell(z+e);j++) for(let i=cell(x-e);i<=cell(x+e);i++){ if(i<0||j<0||i>=N||j>=N) continue; const X=(i-N/2+.5)*C,Z=(j-N/2+.5)*C; if((X-x)**2+(Z-z)**2>e*e) continue; const h=top(X,Z); if(t>h) tops[j*N+i]=t; } }
  // How far along the way from one point to another something is struck, or -1. Leaves out the first a and the last b metres.
  function hit(x0,y0,z0,x1,y1,z1,a=.5,b=.5){ const dx=x1-x0,dy=y1-y0,dz=z1-z0,L=Math.hypot(dx,dz); if(L<a+b||L<.01) return -1; for(let t=a,e=L-b;t<=e;t+=.45){ const k=t/L; if(top(x0+dx*k,z0+dz*k)>y0+dy*k) return t; } return -1; }
  // May he shoot? Returns how high he holds his weapon: over the top of what is in front of him if he can stretch that far, or 0 if all he would hit is the wall before his nose.
  const REACH=[1.45,1.6,1.78];
function nose(s,T2,dd,ty){ const k=s.d.rng.k,vel=k==='ball'?115:k==='shell'?70:38,G=(k==='ball'?2:9.8)/vel/vel/2,e=Math.min(dd-3,k==='arrow'?24:8),ux=(T2.x-s.x)/dd,uz=(T2.z-s.z)/dd;
    for(const r of REACH){ const y=s.y+r,m=(ty-y)/dd+G*dd; let free=true; for(let t=.6;t<e;t+=.45) if(top(s.x+ux*t,s.z+uz*t)>y+m*t-G*t*t){ free=false; break; } if(free) return r; if(s.d.gun) break; } return 0; }
  // A part of a man or of you that a shot from a distance is aimed at, and whether it gets there.
  const tall=q=>q===P?K.eye?1.7:2.4:q.d.h*(q.cr>.5?q.dk>time?.56:.72:1);
  const open=(s,q)=>hit(s.x,s.y+1.6,s.z,q.x,q.y+rnd(.2,.95)*tall(q),q.z,1,.45)<0;
  // Is there something to get down behind, towards the enemy?
  function behind(s){ const a=Math.sin(s.yaw),b=Math.cos(s.yaw); for(const r of[.8,1.4,2,2.7]){ const h=top(s.x+a*r,s.z+b*r)-s.y; if(h>.5) return h<1.7; } return false; }
  // Dust and chips where a wall is struck.
  const chip=(x,y,z)=>{ if((x-P.x)**2+(z-P.z)**2<8000) for(let i=0;i<2;i++) puff(x,y,z,rnd(-1,1),rnd(.3,1.6),rnd(-1,1),{c:DUST(),s:.22,gr:.8,l:rnd(.3,.7),a:.55}); };
  return {top,clear,wall,hit,nose,open,behind,chip,tall};
})();
