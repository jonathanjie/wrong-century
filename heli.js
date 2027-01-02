// The attack helicopter you fly: its parts (assets/apache.js, made by tools/apache.py), what moves, and how it leans in flight.
// Places are in metres from the middle of the cabin: x to the left, y up, z forward.
const HELI=(()=>{
  const MAST=[0,1.98,-.4],at=(x,y,z)=>[x*.88,(y-3.84)*.88+1.98,z*.88-.4],GUN=at(0,.51,2.95),POD=at(1.70,1.02,.92),RACK=at(2.61,1.02,.95),
    RAILS=[[2.81,1.05],[2.41,1.05],[2.81,.715],[2.41,.715]].map(([x,y])=>at(x,y,1)),HEX=[[0,0]]; for(const[n,r]of[[6,.078],[12,.153]]) for(let i=0;i<n;i++) HEX.push([Math.sin(i*6.2832/n)*r*.88,Math.cos(i*6.2832/n)*r*.88]);
  const TUBES=[],SHOTS=[]; for(const[x,y]of HEX) for(const s of[1,-1]) TUBES.push([s*POD[0]+x,POD[1]+y,POD[2]]); for(const[x,y,z]of RAILS) for(const s of[1,-1]) SHOTS.push([s*x,y,z]);
  const FLAT=-7.7,LAND=1.44; // wheels touch the ground this far below the middle
  let H0=null,sets={},now=null,disc=null,tdisc=null,tub=TUBES.map(()=>1),rail=SHOTS.map(()=>1),load=0,rl=0,kick=0,mag=0,spin=0,ang=0,tang=0,yaw=null,yr=0,vf0=0,vr0=0,px=0,rz=0,aimY=0,aimX=0,stabA=-.4,lean=V(0,0,0),dirty=true; const q=V(0,0,0),m=new THREE.Matrix4();
  // What a turning rotor leaves on a picture: each blade dark and narrow, a long soft smear behind it, and a faint veil between. hub: how far out the arms reach; near,far: the blade in front of and behind its axis, in metres.
  // At the finer settings the picture is mixed before it is brightened, where a dark veil counts for less: it is made denser there.
  function blur(lv,R,hub,near,far,trail,S=lv==='lo'||COARSE?512:1024){ const c=document.createElement('canvas'); c.width=c.height=S; const g=c.getContext('2d'),I=g.createImageData(S,S),D=I.data,Q=1.5708,px=2*R/S,st=(a,b,v)=>{ v=clamp((v-a)/(b-a),0,1); return v*v*(3-2*v); };
    for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const X=(x+.5)*px-R,Y=(y+.5)*px-R,r=Math.hypot(X,Y); if(r>=R) continue; const i=(y*S+x)*4; let a=Math.atan2(X,Y); a-=Math.round(a/Q)*Q; const d=r*Math.sin(a),arm=hub?1-st(hub*.85,hub*1.25,r):0,n=near+(.15-near)*arm,f=far+(.15-far)*arm,e=Math.max(.07,px*1.2);
      const core=(1-st(n-e*.3,n+e,d))*st(-f-e*3,-f+e,d),ahead=-(d-n)/r,back=ahead>0?ahead:ahead+Q,smear=Math.exp(-back/trail)*st(0,.05,back)*(1-st(1.1,1.5,back)),edge=st(0,R*.085,R-r),root=hub?st(.16,.42,r):st(.10,.3,r);
      const A=Math.max(.96*core,.60*smear+.045)*edge*root,tip=st(R*.948,R*.955,r)*(1-st(R*.978,R*.985,r))*core,l=17+15*(1-core); D[i]=l+20*tip; D[i+1]=l+1+15*tip; D[i+2]=l+4; D[i+3]=255*(lv==='lo'?A:1-(1-A)**1.75); }
    g.putImageData(I,0,0); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=AN; return t; }
  function plate(R,up){ const g=new THREE.CircleGeometry(R,40,0,6.2832).rotateX(-1.5708),p=g.attributes.position; for(let i=0;i<p.count;i++) p.setY(i,(Math.hypot(p.getX(i),p.getZ(i))/R)**2*up); g.computeVertexNormals(); const d=new THREE.Mesh(g,new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:1,side:THREE.DoubleSide})); d.renderOrder=3; d.visible=false; return d; }
  function parts(lv){ // one level of detail, built when it is first wanted
    const e=lv==='hi'?'':'_lo',T=(k,c)=>{ const t=getT(`apache${e}_${k}.${k==="n"?"jpg":"webp"}`,c,false); t.flipY=false; return t; },orm=T('orm'),mat=new THREE.MeshStandardMaterial({map:T('c',1),normalMap:T('n'),roughnessMap:orm,metalnessMap:orm,aoMap:orm,roughness:1,metalness:1,envMapIntensity:lv==='lo'?.7:1}),glass=new THREE.MeshStandardMaterial({color:0x0c1412,roughness:.05,metalness:0,transparent:true,opacity:.46,depthWrite:false,side:2,envMapIntensity:1.5});
    const soft=mat.clone(); soft.transparent=true; soft.opacity=.34; soft.depthWrite=false;
    const geo=k=>modelGeo(`ah_${lv}_${k}`),mesh=(k,p,par,g=geo(k))=>{ const o=new THREE.Mesh(g,k==='glass'?glass:mat); o.castShadow=k!=='glass'; o.receiveShadow=lv==='hi'&&k!=='glass'; if(p) o.position.set(...p); par.add(o); return o; },many=(k,n)=>{ const o=new THREE.InstancedMesh(geo(k),mat,n); o.castShadow=o.receiveShadow=lv==='hi'&&k!=='rocket'; o.frustumCulled=false; s.all.add(o); return o; };
    const s={all:new THREE.Group(),mat,soft,main:blur(lv,6.44,1.0,.17,.40,.50),back:blur(lv,1.23,0,.07,.15,.45,256)}; mesh('body',0,s.all); mesh('glass',0,s.all).renderOrder=1; s.tads=mesh('tads',at(0,1.19,5),s.all); s.tads.rotation.order='YXZ'; s.pnvs=mesh('pnvs',at(0,1.66,4.74),s.all); s.stab=mesh('stab',at(0,1.70,-8.72),s.all); { const d=mat.clone(); d.color.setRGB(.40,.43,.42); d.envMapIntensity*=.5; s.stab.material=d; } /* seen from behind against lit ground it must be darker than the ground, or it passes for a pane of glass */
    s.yoke=mesh('yoke',GUN,s.all); s.cradle=mesh('cradle',0,s.yoke); s.barrel=mesh('barrel',0,s.cradle); s.muz=new THREE.Object3D(); s.muz.position.set(0,-.044,1.55); s.cradle.add(s.muz);
    { const g=geo('pod'),r=geo('rack'); for(const k of[1,-1]){ mesh('pod',[k*POD[0],POD[1],POD[2]],s.all,g); mesh('rack',[k*RACK[0],RACK[1],RACK[2]],s.all,r); } } s.rocket=many('rocket',38); s.shot=many('hellfire',8);
    s.head=new THREE.Group(); mesh('hub',0,s.head); s.arms=mesh('arms',0,s.head); { const g=geo('blade'); s.blade=[0,1,2,3].map(i=>{ const h=new THREE.Group(); h.rotation.y=i*1.5708; s.head.add(h); return mesh('blade',0,h,g); }); } s.tail=mesh('tail',at(.42,3.36,-9.02),s.all);
    // without its pictures it would be black: until all of them are here it wears plain olive
    { const all=[mat,soft,s.stab.material],W=['map','normalMap','roughnessMap','metalnessMap','aoMap'],kept=all.map(m=>({c:m.color.clone(),t:W.map(k=>m[k])})); all.forEach(m=>{ for(const k of W) m[k]=null; m.color.set(0x3a402e); m.roughness=.75; m.metalness=.1; });
      s.dress=()=>{ if(!kept[0].t.every(t=>t.image&&t.image.width)) return; all.forEach((m,i)=>{ W.forEach((k,j)=>m[k]=kept[i].t[j]); m.color.copy(kept[i].c); m.roughness=m.metalness=1; m.needsUpdate=true; }); s.dress=null; }; }
    return s; }
  function pick(){ const lv=gfx==='low'?'lo':'hi'; if(now&&now===sets[lv]){ if(now.dress) now.dress(); return; } if(now){ H0.body.remove(now.all); H0.rot.remove(now.head); } now=sets[lv]=sets[lv]||parts(lv); H0.body.add(now.all); H0.rot.add(now.head); if(!disc.material.map) disc.material.needsUpdate=tdisc.material.needsUpdate=true; disc.material.map=now.main; tdisc.material.map=now.back; H0.gun=now.muz; H0.tail=now.tail; dirty=true; }
  function build(){ const g=new THREE.Group(),body=new THREE.Group(),tilt=new THREE.Group(),rot=new THREE.Group(); g.add(body); body.add(tilt); tilt.add(rot); tilt.position.set(...MAST); tilt.rotation.order='YXZ'; disc=plate(6.44,.30); rot.add(disc); tdisc=plate(1.23,0); tdisc.rotation.z=1.5708; const hold=new THREE.Group(); hold.position.set(...at(.47,3.36,-9.02)); hold.add(tdisc); body.add(hold); const gun=new THREE.Object3D(); body.add(gun); return H0={g,body,rot,tilt,gun,tail:hold,hold}; }
  // Where no shadows are drawn, a soft dark patch lies on the ground under the belly, the wings and each tyre, or it would seem to float.
  let shade=null; const NX=14,NZ=26;
  function shadow(on){ if(!on){ if(shade) shade.visible=false; return; }
    if(!shade){ const S=256,c=document.createElement('canvas'); c.width=c.height=S; const g=c.getContext('2d'),spot=(x,z,rx,rz,a)=>{ g.save(); g.translate((x/8+.5)*S,(z+10)/15*S); g.scale(rx/8*S,rz/15*S); const q=g.createRadialGradient(0,0,0,0,0,1); q.addColorStop(0,`rgba(0,0,0,${a})`); q.addColorStop(.45,`rgba(0,0,0,${a*.62})`); q.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=q; g.fillRect(-1,-1,2,2); g.restore(); };
      spot(0,1.1,1.9,4.2,.78); spot(0,-4.6,1.1,4.6,.50); spot(0,.1,3.6,1.5,.48); for(const k of[1,-1]){ spot(k*.9,.92,.42,.62,.9); spot(k*.9,.92,.9,1.1,.35); } spot(0,-8.4,.34,.5,.85); spot(0,-8.2,1.9,.9,.30);
      const geo=new THREE.PlaneGeometry(8,15,NX,NZ).rotateX(-1.5708),t=new THREE.CanvasTexture(c); t.flipY=false; shade=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})); shade.frustumCulled=false; const u=geo.attributes.uv; shade.at=geo.attributes.position.array.slice(); for(let i=0;i<u.count;i++) u.setXY(i,shade.at[i*3]/8+.5,(shade.at[i*3+2]+7.5)/15); H0.g.add(shade); }
    shade.visible=true; const key=P.x+','+P.z+','+face()+','+H(P.x,P.z); if(shade.key===key) return; shade.key=key; const p=shade.geometry.attributes.position,s=Math.sin(face()),c=Math.cos(face()); for(let i=0;i<p.count;i++){ const l=shade.at[i*3],f=shade.at[i*3+2]-2.5; p.setXYZ(i,l,H(P.x+s*f+c*l,P.z+c*f-s*l)+.035-H0.g.position.y,f); } p.needsUpdate=true; }
  // ---- weapons: each shell leaves from a real tube, which stays empty until it is filled again
  function from(list,full,i){ const s=i%2; let k=-1; for(let j=0;j<2&&k<0;j++){ k=full.findIndex((f,n)=>f&&n%2===s); if(k<0) for(let n=s;n<full.length;n+=2) full[n]=1; } full[k]=0; dirty=true; rl=.8; const p=list[k]; return H0.body.localToWorld(V(p[0],p[1],p[2]+(list===TUBES?.72:.8))); }
  function stow(dt){ if((rl-=dt)>0) return; const few=tub.reduce((a,b)=>a+b,0)<14,k=few||load?tub.indexOf(0):-1; load=few||load&&k>=0?1:0; if(k>=0){ tub[k]=1; dirty=true; rl=.03; } else if(P.fcd<3.5){ const j=rail.indexOf(0); if(j>=0){ rail[j]=1; dirty=true; rl=.35; } } }
  function show(im,list,full){ let n=0; list.forEach((p,i)=>{ if(full[i]) im.setMatrixAt(n++,m.makeTranslation(p[0],p[1],p[2])); }); GPU.instances(im,n); }
  // ---- every picture
  function pose(dt){ pick(); const play=mode!=='menu'&&mode!=='forge',b=H0.body,d=Math.max(dt,1e-3),ease=k=>1-Math.exp(-dt*k),turn=(a,c)=>((c-a+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;
    if(yaw===null||!play) yaw=P.yaw; const was=yaw; yaw+=turn(yaw,P.yaw)*ease(9); yaw=P.yaw-clamp(turn(yaw,P.yaw),-.3,.3); yr=lerp(yr,clamp(turn(was,yaw)/d,-2.5,2.5),ease(6));
    const sy=Math.sin(P.yaw),cy=Math.cos(P.yaw),vf=P.vx*sy+P.vz*cy,vr=-P.vx*cy+P.vz*sy,af=clamp((vf-vf0)/d,-45,45),ar=clamp((vr-vr0)/d,-45,45); vf0=vf; vr0=vr;
    // the nose drops before speed builds, and lifts to brake; a turn is flown banked
    const tx=play?clamp(vf*.008+af*.0085,-.34,.42):0,tz=play?clamp(vr*.010+ar*.006-yr*(.07+Math.max(0,vf)*.006),-.42,.42):0; lean.x=lerp(lean.x,clamp((tx-px)*.5,-.10,.10),ease(9)); lean.z=lerp(lean.z,clamp((tz-rz)*.5,-.10,.10),ease(9)); px=lerp(px,tx,ease(4.2)); rz=lerp(rz,tz,ease(4.2));
    const g=H0.g; if(play){ g.position.set(P.x,P.y+Math.sin(time*1.3)*.12,P.z); b.rotation.set(px+Math.sin(time*.9)*.008,0,rz+Math.sin(time*1.13)*.010); g.rotation.set(0,yaw,0); } else ground(g,b); shadow(!play&&g.visible&&!LIGHT.q);
    H0.tilt.rotation.set(lean.x,0,lean.z);
    // rotors: slow on the ground, a blur in the air
    spin=play?1:.055; /* never more than a quarter of the way to the next blade in one picture, or at 30 a second they would flicker to and fro */ ang=(ang+Math.min(.40,dt*(play?23:1.1)))%6.2832; tang=(tang+Math.min(.38,dt*(play?31:3.1)))%6.2832; H0.rot.rotation.y=ang; now.tail.rotation.x=tang;
    // In flight the camera sees the blurred discs. Only the shadow
    // cameras see the four spinning blades and tail on layer 1.
    disc.visible=tdisc.visible=play;
    for(const blade of now.blade){
      blade.layers.set(play?1:0);
      blade.visible=!play||gfx!=='low';
      blade.rotation.x=play?-.035:.022;
    }
    now.tail.layers.set(play?1:0);
    now.tail.visible=!play||gfx!=='low';
    now.arms.material=play?now.soft:now.mat;
    if(play){
      disc.material.opacity=.985+.015*Math.sin(time*71)*Math.sin(time*43);
      tdisc.rotation.set(tang,0,1.5708,'XYZ');
    }
    stabA=lerp(stabA,play?-.42*clamp(1-Math.abs(vf)/17,0,1)+.03:-.10,ease(2.5)); now.stab.rotation.x=stabA;
    // gun and sights look where you look
    b.updateWorldMatrix(true,false); if(play){ look(q); const o=camera.position,t=clamp(q.y<-.02?(o.y-H(P.x,P.z))/-q.y:200,22,220); q.multiplyScalar(t).add(o); b.worldToLocal(q).sub(tv.set(...GUN)); } else q.set(Math.sin(time*.31)*14,-3.4+Math.sin(time*.23)*2.4,24);
    const ay=clamp(Math.atan2(q.x,q.z),-1.5,1.5),axx=clamp(Math.atan2(-q.y,Math.hypot(q.x,q.z)),-.19,1.05),e=play?ease(16):ease(2); aimY+=(ay-aimY)*e; aimX+=(axx-aimX)*e; now.yoke.rotation.y=aimY; now.cradle.rotation.x=aimX; now.tads.rotation.set(aimX*.92,aimY,0); now.pnvs.rotation.y=aimY*.8;
    if(P.mag<mag) kick=1; mag=P.mag; kick*=Math.exp(-dt*26); now.barrel.position.z=-.13*kick; now.cradle.position.z=-.018*kick;
    if(play) stow(dt); if(dirty){ dirty=false; show(now.rocket,TUBES,tub); show(now.shot,SHOTS,rail); } }
  // On the title it stands on its wheels, following the slope.
  const face=()=>P.yaw+(mode==='menu'?MENU.spin:0); // on the title screen you turn it by hand
  function ground(g,b){ const s=Math.sin(face()),c=Math.cos(face()),h=(f,l)=>H(P.x+s*f+c*l,P.z+c*f-s*l),F=(h(.92,.9)+h(.92,-.9))/2,B=h(-8.4,0)-.34; g.rotation.set(0,face(),0); b.rotation.set(Math.atan((B-F)/9.3),0,Math.atan((h(.92,.9)-h(.92,-.9))/1.8)); g.position.set(P.x,P.y-.11,P.z); }
  function reset(){ tub.fill(1); rail.fill(1); load=0; rl=0; yaw=null; yr=vf0=vr0=px=rz=kick=0; lean.set(0,0,0); dirty=true; }
  return {build,pose,reset,LAND,rocket:i=>from(TUBES,tub,i),hellfire:i=>from(SHOTS,rail,i),get parts(){ return now; }}; })();
const apacheModel=()=>HELI.build();
