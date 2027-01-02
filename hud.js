// The battle display: pictures and numbers only, no words. Labels exist for screen readers.
const HUD=(()=>{
  const F=d=>`<path d="${d}" fill-rule="evenodd"/>`,S=(d,w=2)=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const I={
    skull:F('M12 2C6.9 2 3 5.6 3 10.4c0 2.9 1.4 5 3.5 6.3V20c0 .8.7 1.5 1.5 1.5h1.6V19h1.5v2.5h1.8V19h1.5v2.5H16c.8 0 1.5-.7 1.5-1.5v-3.3c2.1-1.3 3.5-3.4 3.5-6.3C21 5.6 17.1 2 12 2zM8.4 13.6a2.4 2.4 0 1 1 0-4.8 2.4 2.4 0 0 1 0 4.8zm7.2 0a2.4 2.4 0 1 1 0-4.8 2.4 2.4 0 0 1 0 4.8zM12 13.6l1.2 2.5h-2.4z'),
    run:'<circle cx="15.5" cy="4" r="2.3"/>'+S('M5.5 10.5 9 7.6l4.2.9-2.4 5.3 3.4 3-1 5M10.6 14.2 8.8 18H4.5M13.2 8.7l2.4 3.1 3.6-.6',2.3),
    shield:F('M12 2l8.5 3v6.5c0 5-3.6 8.8-8.5 10.5-4.9-1.7-8.5-5.5-8.5-10.5V5z'),
    ff:F('M12 2l8.5 3v6.5c0 5-3.6 8.8-8.5 10.5-4.9-1.7-8.5-5.5-8.5-10.5V5zM12.6 2.2 10.2 7.600l3 2.700-3.4 4 2.600 2.600-1.200 4.700 3-5.200-2.400-2.300 3.300-4.100-3-2.700z')+'<path d="M3 20.500 21 3.500" stroke="#0b0e10" stroke-width="5" stroke-linecap="round"/><path d="M3 20.500 21 3.500" stroke="#ff4a36" stroke-width="2.600" stroke-linecap="round"/>',
    swords:S('M4 4l11.5 11.5M20 4 8.5 15.5M13 18l4.8-4.8M11 18l-4.8-4.8M15.8 16 20 20.2M8.2 16 4 20.2',2.2),
    plus:F('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
    // elephants: brought down, turned wild, its driver shot off
    beast:F('M1.500 10C1.500 6.500 4.500 4.500 8 4.500h4.500C14 3 16 2.500 17.800 3.200c2.600 1 3.700 3.400 3.700 6v6.300c0 .8 1 .9 1 0h1.300c0 2.700-3.800 2.900-3.800.2V12c-.6.700-1.500 1-2.500 1v8h-3.300v-5H7.500v5H4.200v-7c-1-.6-1.500-1.500-1.700-2.500v5H1.500z'),
    ramp:F('M1 13.500c0-3.300 2.800-5.200 6-5.200h4.300c1.200-1.500 3-2 4.700-1.500 1 .3 1.800.9 2.300 1.700 1.200-.6 1.900-1.800 1.700-3.500-.1-1.400-.9-2.200-2.300-2.400l.3-1.800c2.600.3 4.200 2 4.300 4.500.1 3-1.400 5.300-3.700 6.200-.3 1.800-1.500 3-3 3.300l2.200 5.700h-3.500L12 16.500H7.500L4.500 21.500H1.200l1.600-5C1.600 15.800 1 14.800 1 13.500z')+S('M1 4.500h4M3 1.500h4',1.8),
    mahout:'<circle cx="7" cy="3.300" r="2.300"/>'+S('M7.500 7 10 11.500M8.300 8.500 12 6.500M7.800 8 4 9.500M10 11.500l4-.5M10 11.500l.5 4',2.2)+F('M8 22v-1.500c0-2.300 2-4 4.500-4H17c1.800-1.300 4-.7 4.800 1 .5 1 .7 2.500.7 4.500z')+S('M19 3v7M16 7.500l3 3 3-3',2),
    hull:F('M3 13h18l-2.5 6h-13zM7.5 8.5h7V10H23v1.6h-7.4L15 13H6.5z'),
    heli:F('M2 4h20v1.6h-9.2v2H16c3 0 5 2.2 5 5.4H13L9 11.5H3.5L2 8h2l1.2 2H9l1.5-2.4h.8v-2H2zM8 15h12v1.6H8z'),
    crown:F('M3 7l4.6 4L12 4l4.4 7L21 7l-1.8 11H4.800zM5 19.500h14V21H5z'),
    up:S('M5 20l7-6 7 6M5 14.500l7-6 7 6M5 9l7-6 7 6',2.4),
    crate:F('M2.5 7h19v12.500h-19zM5 9.500v7.500l6-3.750zM19 9.500l-6 3.750 6 3.750zM6.5 9h11L12 12.400zM6.5 17.500h11L12 14.100zM8 3.500h8V6H8z'),
    mag:F('M8 2h9v3.500H8zM8 6.500h9c0 5.5 0 10-1.8 15.500H5.500C7.3 16.5 8 12 8 6.500z'),
    reload:S('M19.5 12a7.5 7.5 0 1 1-2.4-5.500M17.6 2.500v4.300h-4.3',2.4),
    g40:F('M7.5 9.500C7.5 5.5 9.3 2.5 12 2.500s4.5 3 4.5 7zM7 10.700h10v2H7zM7.5 13.900h9v7.600h-9z'),
    rocket:F('M12 1.500c2 2 2.7 4.5 2.7 7v7l3.3 4.300h-4.300L13 22.500h-2l-.7-2.700H6l3.3-4.300v-7c0-2.5.7-5 2.7-7z'),
    shell:F('M12 1.500l1.4 7.500h-2.800zM9.6 10h4.800v3H9.600zM8.6 14h6.800v7.500H8.600z'),
    canister:F('M8.5 12.500h7v9h-7z')+'<circle cx="12" cy="9.5" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="16" cy="8" r="1.4"/><circle cx="10" cy="4.8" r="1.4"/><circle cx="14" cy="4.8" r="1.4"/><circle cx="5" cy="4" r="1.4"/><circle cx="19" cy="4" r="1.4"/>',
    hydra:F('M5.5 4C6.8 5.5 7.2 7 7.2 8.500V17l1.3 3H2.500l1.3-3V8.500C3.8 7 4.2 5.5 5.5 4zM12 1.500c1.3 1.5 1.7 3 1.7 4.500v8.500l1.3 3H9l1.3-3V6c0-1.5.4-3 1.7-4.500zM18.5 4c1.3 1.5 1.7 3 1.7 4.500V17l1.3 3h-6l1.3-3V8.500c0-1.5.4-3 1.7-4.500z'),
    hellfire:F('M12 1c1.6 1.3 2.2 3 2.2 5v2.500L17 11v1.500l-2.8-.8v5.800l4 3.500v1.500H5.800V21l4-3.500v-5.800L7 12.500V11l2.8-2.500V6c0-2 .6-3.7 2.2-5z'),
    drone:F('M11 1.500h2l.6 3.700 9.900.5v2.600l-9.900.9.2 4.800 7.700.6v2.400l-7.900.700-.4 2.800 2.300.5v1.500H8.500v-1.500l2.300-.5-.4-2.800-7.900-.7v-2.400l7.700-.6.2-4.800-9.900-.9V5.700l9.900-.5z'),
    mortar:F('M12 22c-2.3-2-3.2-4.3-3.2-7 0-2 .9-3.7 2-4.700V6L8.3 4.500v-3h7.400v3L13.2 6v4.300c1.1 1 2 2.7 2 4.7 0 2.7-.9 5-3.2 7z')+S('M4 10v6M20 10v6',1.8),
    play:F('M6 3.500l14 8.5-14 8.500z'),pause:F('M5.5 4h4.500v16H5.500zM14 4h4.500v16H14z'),exit:S('M13 4H5v16h8M10 12h10M16.5 8l4 4-4 4',2.3),
    aim:S('M12 2v5M12 17v5M2 12h5M17 12h5',2)+'<circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.3"/>',
    fire:F('M9 21.500V9.500C9 6 10 3.5 12 1.500c2 2 3 4.5 3 8v12zM8 17.500h8v1.500H8z'),hi:S('M5 15l7-7 7 7',2.8),lo:S('M5 9l7 7 7-7',2.8)};
  const G={ // weapons, side on
    marine:F('M24 20h29v5H24zM54.500 20H58v6h-3.500zM0 12.500h6v1h20v3H6v1H0zM20 12.500l2.5-7h2l1.5 7zM26 9.500h27v8.500H26zM53 8.500h33v2H53zM57 2.500h13l1.5 1.500v3L70 8.500H57L55.5 7V4zM53 11h34l1 7.5-8 2H53zM58 21.500h9.500c.3 4.5 1.4 8.5 3.3 12.500H61c-1.9-4-2.9-8-3-12.500zM77 21.500h7.500L89 32h-7.500zM88 12.500h11v4H88zM99 9.500h20.500V25H115l-6.5-7H99z'),
    gunner:F('M0 12h7v1.500h30v3H7V18H0zM30 17.500h2.500L26 34h-2.500zM36 17.500h2.500l6 16.500H42zM37 9.500h16V19H37zM40 6h9v2.500h-9zM53 8h36v11.500H53zM60 4h16v3H60zM57 21h17v11H57zM79 20.500h7L90 31h-7.500zM89 10l30.5-1.500V25L108 19.500l-19-1z'),
    tank:F('M0 12h10v1.500h38v3.500H10v1.500H0zM48 9h20v12H48zM68 6.500h36V23H68zM76 3h14v2.500H76zM104 9h5v11h-5zM109 7h3v6h6v3.500h-6V22h-3zM74 24h12v10H74z'),
    apache:F('M0 11h8v1.500h46v1.500H8V15H0zM0 17h8v1.500h46V20H8v1.500H0zM54 8.500h22V24H54zM76 6h28v20H76zM104 11h14v9h-14zM80 2h14v3H80zM82 27h12l4 7H78z')};
  const PRI={marine:['g40','drone'],gunner:['rocket','mortar'],tank:['shell','canister'],apache:['hydra','hellfire']};
  const ic=(n,c='')=>`<svg class="ic ${c}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${I[n]}</svg>`,E=(h,id)=>{ const e=$(id); if(e) e.innerHTML=h; return e; };
  const v=new THREE.Vector3(); let noteT,last='';
  // Something has happened: a large picture for a moment, and for an attack an arrow to where it comes from.
  const SAY={in:'Enemy attack',boss:'Commander down',up:'Your line advances',run:'The enemy is running',crate:'Resupplied',mag:'Out of ammunition'};
  function note(k,ang){ if(mode!=='play') return; const e=$('note'),p={in:'swords',boss:'crown',up:'up',run:'run',crate:'crate',mag:'mag'}[k]; let r=null; if(ang!==undefined){ const x=Math.sin(ang),z=Math.cos(ang),s=Math.sin(P.yaw),c=Math.cos(P.yaw); r=Math.atan2(-x*c+z*s,x*s+z*c); }
    e.className=(k==='in'||k==='mag'?'bad ':k==='up'||k==='crate'?'good ':'')+(k==='boss'?'gone ':''); e.innerHTML=ic(p)+(r===null?'':`<i style="transform:rotate(${r}rad)"><b></b></i>`); e.setAttribute('aria-label',SAY[k]); void e.offsetWidth; e.classList.add('go'); clearTimeout(noteT); noteT=setTimeout(()=>e.classList.remove('go'),2400); }
  function start(){ const[q,f]=PRI[kitId]; E(`<svg viewBox="0 0 120 36" fill="currentColor" aria-hidden="true">${G[kitId]}</svg>`,'gun'); E(ic(q)+'<b></b><u></u>','q-box').setAttribute('aria-label',K.q.n); E(ic(f)+'<b></b><u></u>','f-box').setAttribute('aria-label',K.f.n);
    E(ic(K.eye?'plus':kitId==='apache'?'heli':'hull'),'hp-i'); E(ic('shield'),'h-us').setAttribute('aria-label',battle.side); E(ic('shield'),'h-them').setAttribute('aria-label',battle.foe); for(const[k,n]of[['q',q],['f',f]]) document.querySelector('#touch [data-k='+k+']').innerHTML=ic(n); $('t-up').hidden=$('t-dn').hidden=kitId!=='apache'; $('note').className=''; E('','pop'); last=''; $('rounds').style.setProperty('--n',Math.min(30,K.p.mag)); }
  let mc,mx;
  function tick(){
    $('b-us').style.width=army[0].bar*100+'%'; $('b-them').style.width=army[1].bar*100+'%'; $('h-hp').style.width=P.hp/K.hp*100+'%'; $('hp').classList.toggle('bad',P.hp<K.hp*.35);
    const low=P.mag<=K.p.mag*.25,rel=P.rel>0; $('h-mag').textContent=rel?'':P.mag; $('h-mag').classList.toggle('bad',low); $('h-res').textContent=P.res===Infinity?'∞':P.res; $('rounds').style.setProperty('--f',rel?1-P.rel/K.p.rel:P.mag/K.p.mag); $('rounds').classList.toggle('bad',low&&!rel);
    const rl=$('reload'); rl.className=rel?'rel':low&&P.alive?'low':''; if(rel) rl.style.setProperty('--p',1-P.rel/K.p.rel);
    $('n-kill').textContent=stats.kills; $('n-fled').textContent=stats.fled; $('n-ff').textContent=stats.ff; $('tally').classList.toggle('ff',stats.ff>0); $('q-box').classList.toggle('danger',!!OWN.near.q&&P.q>0); $('f-box').classList.toggle('danger',!!OWN.near.f&&P.fcd<=0&&P.f>0); for(const k of['q','f']) document.querySelector('#touch [data-k='+k+']').classList.toggle('danger',$(k+'-box').classList.contains('danger'));
    const A=CARRY.box(); for(const[id,cd,max,n]of[['q-box',P.qcd,K.q.cd,P.q],['f-box',P.fcd,K.f.cd,A.up?1:P.f]]){ const e=$(id); e.style.setProperty('--c',clamp(1-cd/max,0,1)); e.classList.toggle('ok',cd<=0&&n>0); e.classList.toggle('no',!(n>0)); document.querySelector('#touch [data-k='+id[0]+']').classList.toggle('wait',cd>0||!(n>0)); e.children[1].textContent=id==='q-box'?n!==Infinity?n:'':K.f.max?P.f:''; e.children[2].textContent=id==='f-box'&&cd>0&&!K.f.max?Math.ceil(cd):''; }
    aloft(A);
    const n=P.streakT>0?P.streak:0,fn=P.ffS>0?P.ffN:0,nw=BEAST.news(),k=(n>5?'x'+n:'s'+n)+'f'+fn+nw; if(k!==last){ last=k; E((n>5?ic('skull')+`<b>${n}</b>`:ic('skull').repeat(n))+(fn?ic('ff','own')+(fn>1?`<b class="own">${fn}</b>`:''):'')+nw.map(e=>ic(e)).join(''),'pop'); $('pop').classList.toggle('big',n>5); }
    // where to find ammunition, once it runs short
    const m=$('way'),want=K.eye&&P.alive&&crate.visible&&P.res<K.p.mag*2; m.hidden=!want; if(want){ v.copy(crate.position); v.y+=1.9; const d=v.distanceTo(camera.position); v.project(camera); let x=v.x,y=v.y; if(v.z>1){ x=-x; y=-1; } const s=Math.max(Math.abs(x)/.9,Math.abs(y)/.72,v.z>1?.01:1); if(v.z>1||s>1){ const q=Math.max(Math.abs(x)/.9,Math.abs(y)/.72,.001); x/=q; y/=q; } m.style.transform=`translate(${(x*.5+.5)*innerWidth}px,${(.5-y*.5)*innerHeight}px)`; m.style.opacity=d<4?0:1; }
    map(); }
  // Something of yours is in the air, or about to be: how long the drone still flies, where the next bomb comes down.
  function aloft(A){ for(const e of[$('f-box'),document.querySelector('#touch [data-k=f]')]){ e.classList.toggle('air',A.up); if(A.up) e.style.setProperty('--b',A.bat); } const d=$('dv'),t=$('tilt'),f=$('fall'),m=A.mortar; d.hidden=!A.see; if(A.see) $('dv-b').style.width=A.bat*100+'%'; t.hidden=f.hidden=!m; if(!m) return; t.style.setProperty('--r',m.f); t.classList.toggle('ok',m.l); f.className=OWN.near.f?'own':m.l?'ok':''; }
  function mark(){ const f=$('fall'),m=CARRY.S.mark; if(f.hidden||!m) return; v.set(m.x,m.y+.3,m.z).project(camera); f.style.transform=`translate(${(v.x*.5+.5)*innerWidth}px,${(.5-v.y*.5)*innerHeight}px)`; }
  function map(){ const W=mc.width,c=W/2,z=W/250,R=c-4; mx.clearRect(0,0,W,W); mx.save(); mx.beginPath(); mx.arc(c,c,R,0,7); mx.fillStyle='rgba(8,12,14,.5)'; mx.fill(); mx.clip();
    const f=camera.fov*camera.aspect*Math.PI/360*.85; const g=mx.createRadialGradient(c,c,0,c,c,R); g.addColorStop(0,'rgba(255,255,255,.28)'); g.addColorStop(1,'rgba(255,255,255,0)'); mx.fillStyle=g; mx.beginPath(); mx.moveTo(c,c); mx.arc(c,c,R,-Math.PI/2-Math.min(1.1,f),-Math.PI/2+Math.min(1.1,f)); mx.fill();
    mx.strokeStyle='rgba(255,255,255,.14)'; mx.lineWidth=1.5; for(const r of[.34,.67]){ mx.beginPath(); mx.arc(c,c,R*r,0,7); mx.stroke(); }
    const sy=Math.sin(P.yaw),cy=Math.cos(P.yaw),at=(x,y)=>{ const dx=x-P.x,dz=y-P.z; return [c+(-dx*cy+dz*sy)*z,c-(dx*sy+dz*cy)*z]; },edge=new Uint8Array(24); let B=null;
    // An army is drawn as what it is: each company a block as wide and deep as it stands, its front edge bright, fainter as it thins. Single dots are men outside any company, and enemies close to you.
    const rim=(x,y)=>edge[Math.floor((Math.atan2(y-c,x-c)+Math.PI)/6.2832*24)%24]=1;
    for(const g of GR){ if(!g.on) continue; const fx=Math.sin(g.hd),fz=Math.cos(g.hd),[x,y]=at(g.x,g.z),q=Math.max(g.hw,1.6/z),e=Math.max(g.dep,3.2/z),h=Math.hypot(x-c,y-c); if(h>R+e*z+q*z){ if(g.side) rim(x,y); continue; } if(g.side&&h>R) rim(x,y);
      const ux=(-fz*cy-fx*sy)*q*z,uy=(fx*cy-fz*sy)*q*z,vx=(fx*cy-fz*sy)*e*z,vy=(fx*sy+fz*cy)*e*z; mx.globalAlpha=.3+.55*Math.min(1,g.left/g.n); mx.fillStyle=g.side?'#ff4a36':'#58aef2'; mx.beginPath(); mx.moveTo(x-ux,y-uy); mx.lineTo(x+ux,y+uy); mx.lineTo(x+ux+vx,y+uy+vy); mx.lineTo(x-ux+vx,y-uy+vy); mx.fill(); mx.globalAlpha=1; mx.lineWidth=2; mx.strokeStyle=g.side?'#ffb3a8':'#d2ebff'; mx.beginPath(); mx.moveTo(x-ux,y-uy); mx.lineTo(x+ux,y+uy); mx.stroke(); }
    let ink=''; for(const s of men){ const st=s.st; if(st==='dead'||st==='gone'||st==='wait'||st==='hurt') continue; const g=s.g; if(g&&g.on&&s.row>=0&&!s.boss&&!(s.side&&(s.x-P.x)**2+(s.z-P.z)**2<900)) continue; const dx=s.x-P.x,dz=s.z-P.z,x=c+(-dx*cy+dz*sy)*z,y=c-(dx*sy+dz*cy)*z,h=Math.hypot(x-c,y-c); if(h>R-3){ if(s.side&&st!=='flee') rim(x,y); if(!s.boss) continue; } if(s.boss){ const k=Math.min(1,(R-9)/h); B=[c+(x-c)*k,c+(y-c)*k]; continue; } const k=st==='flee'?(s.side?'rgba(255,190,180,.5)':'rgba(190,225,255,.5)'):s.side?'#ff4a36':'#7cc4ff'; if(k!==ink) mx.fillStyle=ink=k; const q=s.d.h>4||s.d.gun?6:st==='flee'?1.8:2.5; mx.fillRect(x-q/2,y-q/2,q,q); }
    if(crate.visible){ const[x,y]=at(crate.position.x,crate.position.z),k=Math.min(1,(R-7)/Math.hypot(x-c,y-c)); mx.fillStyle='#d7ff3e'; mx.fillRect(c+(x-c)*k-4,c+(y-c)*k-4,8,8); }
    if(CARRY.box().up){ const q=CARRY.D,[x,y]=at(q.x,q.z),a=P.yaw-q.h; mx.save(); mx.translate(x,y); mx.rotate(a); mx.strokeStyle='#d7ff3e'; mx.lineWidth=2.5; mx.beginPath(); mx.moveTo(0,-7); mx.lineTo(0,7); mx.moveTo(-8,-2); mx.lineTo(8,-2); mx.moveTo(-6,5); mx.lineTo(6,5); mx.stroke(); mx.restore(); }
    if(B){ mx.fillStyle='#ffd24a'; mx.beginPath(); mx.moveTo(B[0]-7,B[1]+5); mx.lineTo(B[0]-7,B[1]-4); mx.lineTo(B[0]-3,B[1]); mx.lineTo(B[0],B[1]-7); mx.lineTo(B[0]+3,B[1]); mx.lineTo(B[0]+7,B[1]-4); mx.lineTo(B[0]+7,B[1]+5); mx.fill(); }
    mx.restore(); mx.lineWidth=5; mx.strokeStyle='#ff4a36'; edge.forEach((e,i)=>{ if(e){ const a=i/24*6.2832-Math.PI; mx.beginPath(); mx.arc(c,c,R,a+.03,a+.232); mx.stroke(); } }); mx.lineWidth=1.5; mx.strokeStyle='rgba(255,255,255,.4)'; mx.beginPath(); mx.arc(c,c,R,0,7); mx.stroke();
    mx.fillStyle='#fff'; mx.beginPath(); mx.moveTo(c,c-9); mx.lineTo(c-6,c+6); mx.lineTo(c,c+3); mx.lineTo(c+6,c+6); mx.fill(); }
  function init(){ mc=$('map'); mx=mc.getContext('2d'); for(const e of document.querySelectorAll('[data-i]')) e.insertAdjacentHTML('afterbegin',ic(e.dataset.i)); }
  return {init,start,tick,note,mark,gun:k=>`<svg viewBox="0 0 120 36" fill="currentColor" aria-hidden="true">${G[k]}</svg>`}; })();
