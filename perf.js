// What keeps the frame rate up without being seen: only the grass in view is drawn, men close by cast their
// shadow from a simpler body, the finest bodies have a fixed budget, and shaders are prepared before a battle starts.
const PERF=(()=>{
  let tiles=[]; const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),ball=new THREE.Sphere(),near={k:1},mid={k:1};
  // Grass wraps round the camera in a square of `box` metres. Cut it into squares that can be skipped or simplified.
  function tile(mesh,sets,far){
    const g=mesh.geometry,O=g.attributes.gO.array; for(const{box,n,use}of sets){ const bins=Array.from({length:n*n},()=>[]); for(let i=0;i<O.length;i+=4){ if(use&&!use(O[i+3])) continue; bins[Math.min(n-1,O[i+1]*n|0)*n+Math.min(n-1,O[i]*n|0)].push(O[i],O[i+1],O[i+2],O[i+3]); }
      bins.forEach((b,q)=>{ if(!b.length) return; const gO=new THREE.InstancedBufferAttribute(new Float32Array(b),4),mk=ix=>{ const t=new THREE.InstancedBufferGeometry(); for(const a in g.attributes) t.setAttribute(a,a==='gO'?gO:g.attributes[a]); if(ix) t.setIndex(ix); t.instanceCount=b.length/4; return t; };
        const m=new THREE.Mesh(mk(),mesh.material); m.frustumCulled=false; m.receiveShadow=mesh.receiveShadow; m.visible=false; mesh.parent.add(m); tiles.push({m,near:m.geometry,far:far?mk(far):m.geometry,box,s:box/n,x:(q%n+.5)*box/n,z:((q/n|0)+.5)*box/n}); }); }
    mesh.parent.remove(mesh); }
  function grass(){
    const c=camera.position,high=c.y-H(c.x,c.z)>45; for(const t of tiles){ t.m.visible=false; if(high) continue; const B=t.box,h=t.s/2,x0=t.x+B*Math.floor((c.x-t.x)/B+.5),z0=t.z+B*Math.floor((c.z-t.z)/B+.5); let d=1e9;
      // a square on the rim has blades on both sides of the wrap, so look at both places
      const xs=Math.abs(x0-c.x)>B/2-h?[x0,x0+(x0>c.x?-B:B)]:[x0],zs=Math.abs(z0-c.z)>B/2-h?[z0,z0+(z0>c.z?-B:B)]:[z0];
      for(const x of xs) for(const z of zs){ const e=Math.hypot(Math.max(0,Math.abs(x-c.x)-h),Math.max(0,Math.abs(z-c.z)-h)); if(e>B/2) continue; ball.center.set(x,H(x,z)+.2,z); ball.radius=h*1.42+1.2; if(fr.intersectsSphere(ball)) d=Math.min(d,e); }
      if(d<1e9){ t.m.visible=true; t.m.geometry=d<9?t.near:t.far; } } }
  // LIGHT draws the layer 1 shadow proxies supplied by the crowd and tank.
  // A machine that falls behind first draws everybody a little simpler, and nobody is taken off the field. Only the next battle is fought with fewer men.
  // ease: share of the detail in use; room: share of the men the next battle may have; fought: seconds of battle measured so far.
  let ease=1,room=1,fought=0; function pace(dt,avg){ fought+=dt; if(avg>.0195) ease=Math.max(.5,ease-dt*.12); else if(avg<.0178) ease=Math.min(1,ease+dt*.02); }
  function fewer(){ if(fought>15) room=ease<.75?Math.max(.5,room*.75):ease>.97?Math.min(1,room*1.25):room; fought=0; return room; } // asked once, when a battle is drawn up
  // Keep the triangles in the two finest bodies under a budget by drawing their rings in when men crowd round.
  const BUD=()=>(gfx==='high'?[430e3,480e3]:gfx==='medium'?[240e3,260e3]:[75e3,75e3]).map(v=>v*ease);
  function rings(types){ const b=BUD(),sum=[0,0]; for(const k in types) for(let i=0;i<2;i++) sum[i]+=types[k][i].count*types[k][i].geometry.tri; [near,mid].forEach((r,i)=>{ const w=clamp(r.k*Math.sqrt(b[i]/Math.max(1,sum[i])),i?.22:.27,1); r.k+=(w-r.k)*(w<r.k?.25:.03); }); }
  // Compile every effect, including blast sprites that start outside the camera view.
  // Restore the scene immediately, even when the GPU is still building pipelines.
  function showAll(f){
    const hidden=[],culled=[],empty=[];
    scene.traverse(o=>{
      if(!o.visible&&!o.isLight){
        hidden.push(o);
        o.visible=true;
      }
      if((o.isMesh||o.isSprite)&&o.frustumCulled){
        culled.push(o);
        o.frustumCulled=false;
      }
      if(o.isInstancedMesh&&!o.count){
        empty.push(o);
        o.count=1;
      }
    });
    try{
      return f();
    } finally {
      for(const o of hidden) o.visible=false;
      for(const o of culled) o.frustumCulled=true;
      for(const o of empty) o.count=0;
    }
  }

  // A full draw includes the film and shadow passes that compileAsync can miss.
  const done=new Set();
  function warm(){
    LIGHT.reset();
    const key=[battle.terrain,battle.sky,gfx,!!K.eye].join();
    if(done.has(key)) return;
    showAll(draw);
    done.add(key);
  }

  // If the player changes battles during preparation, prepare only the last choice next.
  let busy=null,again=false;
  function compileScene(){
    const target=renderer.getRenderTarget();
    const skyWasVisible=sky.visible,landWasVisible=land.visible;
    try{
      renderer.setRenderTarget(composer?.rt??null);
      return showAll(()=>{
        // Three skips pending pipelines. Build the sky and terrain on the first draw
        // so the menu always has a complete backdrop, even after a quality change.
        sky.visible=false;
        land.visible=false;
        return renderer.compileAsync(scene,camera);
      });
    } finally {
      sky.visible=skyWasVisible;
      land.visible=landWasVisible;
      renderer.setRenderTarget(target);
    }
  }
  async function prepare(){
    do{
      again=false;
      try{
        await compileScene();
      } catch(e){
        GPU.errors.push('prepare: '+e.message);
      }
    } while(again);
  }
  function ready(){
    // Changing battles can dispose a WebGL program while the driver is still polling it.
    // Use the deployment draw alone on that backend.
    if(!GPU.webgpu) return Promise.resolve();
    if(busy) again=true;
    else busy=prepare().finally(()=>{ busy=null; });
    return busy;
  }

  function frame(){
    camera.updateMatrixWorld();
    pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    fr.setFromProjectionMatrix(pm,camera.coordinateSystem);
    grass();
  }
  function clearLand(){
    for(const t of tiles){
      t.near.dispose();
      if(t.far!==t.near) t.far.dispose();
    }
    tiles=[];
  }
  return {
    tile,pace,fewer,rings,near,mid,warm,ready,clearLand,frame,
    dropped(){ room=1; ease=.8; fought=0; },
    clear(){ near.k=mid.k=1; },
    again(){ done.clear(); },
    get ease(){ return ease; },
    get room(){ return room; },
    get busy(){ return busy; },
    get tiles(){ return tiles; }
  };
})();
