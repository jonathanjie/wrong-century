// What keeps the frame rate up without being seen: only the grass in view is drawn, men close by cast their
// shadow from a simpler body, the finest bodies have a fixed budget, and shaders are prepared before a battle starts.
const PERF=(()=>{
  const tiles=[], batches=[];
  const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),ball=new THREE.Sphere(),near={k:1},mid={k:1};

  // Keep the same tile culling and grass detail, but draw the visible blades
  // together. Only a change in tile membership requires another upload.
  function grassBatch(source,index){
    const original=source.geometry.attributes;
    const offsets=new THREE.InstancedBufferAttribute(new Float32Array(original.gO.array.length),4);
    const geometry=new THREE.InstancedBufferGeometry();
    for(const name in original) geometry.setAttribute(name,name==='gO'?offsets:original[name]);
    if(index) geometry.setIndex(index);
    geometry.instanceCount=0;
    const mesh=new THREE.Mesh(geometry,source.material);
    mesh.frustumCulled=false;
    mesh.receiveShadow=source.receiveShadow;
    mesh.visible=false;
    source.parent.add(mesh);
    const batch={mesh,offsets,count:0,dirty:false};
    batches.push(batch);
    return batch;
  }

  function tile(mesh,sets,far){
    const offsets=mesh.geometry.attributes.gO.array;
    const detail=grassBatch(mesh), distant=far?grassBatch(mesh,far):detail;
    for(const {box,n,use} of sets){
      const bins=Array.from({length:n*n},()=>[]);
      for(let i=0;i<offsets.length;i+=4){
        if(use&&!use(offsets[i+3])) continue;
        const col=Math.min(n-1,Math.floor(offsets[i]*n));
        const row=Math.min(n-1,Math.floor(offsets[i+1]*n));
        bins[row*n+col].push(offsets[i],offsets[i+1],offsets[i+2],offsets[i+3]);
      }
      const size=box/n;
      bins.forEach((values,i)=>{
        if(!values.length) return;
        tiles.push({
          values:new Float32Array(values),detail,distant,batch:null,box,size,
          x:(i%n+.5)*size,z:(Math.floor(i/n)+.5)*size
        });
      });
    }
    mesh.parent.remove(mesh);
  }

  // A tile on the edge of the wrapping square can appear on both sides.
  function visibleBatch(tile,c){
    const {box,size}=tile, half=size/2, edge=box/2;
    const x0=tile.x+box*Math.floor((c.x-tile.x)/box+.5);
    const z0=tile.z+box*Math.floor((c.z-tile.z)/box+.5);
    const wrapX=Math.abs(x0-c.x)>edge-half, wrapZ=Math.abs(z0-c.z)>edge-half;
    let closest=Infinity;
    ball.radius=half*1.42+1.2;
    for(let i=0;i<=(wrapX?1:0);i++){
      const x=i?x0+(x0>c.x?-box:box):x0;
      for(let j=0;j<=(wrapZ?1:0);j++){
        const z=j?z0+(z0>c.z?-box:box):z0;
        const distance=Math.hypot(Math.max(0,Math.abs(x-c.x)-half),Math.max(0,Math.abs(z-c.z)-half));
        if(distance>edge) continue;
        ball.center.set(x,H(x,z)+.2,z);
        if(fr.intersectsSphere(ball)) closest=Math.min(closest,distance);
      }
    }
    if(closest===Infinity) return null;
    return closest<9?tile.detail:tile.distant;
  }

  function grass(){
    const c=camera.position,high=c.y-H(c.x,c.z)>45;
    for(const t of tiles){
      const next=high?null:visibleBatch(t,c);
      if(next===t.batch) continue;
      if(t.batch) t.batch.dirty=true;
      if(next) next.dirty=true;
      t.batch=next;
    }
    for(const batch of batches){
      if(batch.dirty){
        let length=0;
        for(const t of tiles){
          if(t.batch!==batch) continue;
          batch.offsets.array.set(t.values,length);
          length+=t.values.length;
        }
        batch.count=length/4;
        batch.mesh.geometry.instanceCount=batch.count;
        if(length) GPU.updatePrefix(batch.offsets,batch.count);
        batch.dirty=false;
      }
      batch.mesh.visible=batch.count>0;
    }
  }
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
    const key=[battle.terrain,battle.sky,gfx].join();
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
    camera.updateWorldMatrix(true,false);
    pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    fr.setFromProjectionMatrix(pm,camera.coordinateSystem);
    grass();
  }
  function clearLand(){
    // All batch geometries are children of land. setLand disposes them.
    tiles.length=0;
    batches.length=0;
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
