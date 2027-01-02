// Run with node tools/sound-test.cjs. No browser or external packages required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname,'..',file));
const game = vm.createContext({
  store:{get:(_,fallback) => fallback},
  window:{},
  clamp:(value,min,max) => Math.max(min,Math.min(max,value))
});
const {reflections, loopPoints, Snd, BattleVoices} = vm.runInContext(
  read('sound.js') + '\n;({reflections, loopPoints, Snd, BattleVoices})', game
);

// A featureless horizon gives no echoes. A wall on the left follows the
// round trip to the wall and gets quieter and darker as we back away.
const flat = () => 0;
assert.equal(reflections(0,1.7,0,flat).length,0);
const wall = x => x>=30 ? 12 : 0;
const [near] = reflections(0,1.7,0,wall);
const [far] = reflections(-60,1.7,0,wall);
assert.ok(Math.abs(near.delay-60/343)<.005);
assert.ok(Math.sin(near.angle)>.99);
assert.ok(far.delay>near.delay && far.gain<near.gain && far.cutoff<near.cutoff);
const bowl = (x,z) => Math.hypot(x,z)>35 ? 15 : 0;
assert.equal(reflections(0,1.7,0,bowl).length,3);

// Even a deliberately discontinuous ramp should wrap smoothly.
const channel = Float32Array.from({length:2000},(_,i) => i/2000);
const [start,end] = loopPoints({sampleRate:1000,numberOfChannels:1,length:channel.length,getChannelData:()=>channel});
assert.ok(Math.abs(channel[end*1000-1]-channel[start*1000])<.006);

// The effects bank is a standard 44-byte-header PCM WAV. No cut may
// borrow a transient from the next clip, including at a slower rate.
const wav = read('assets/audio/effects.wav');
const cues = JSON.parse(read('assets/audio/effects.json'));
assert.equal(wav.toString('ascii',8,12),'WAVE');
assert.equal(wav.toString('ascii',36,40),'data');
const length = wav.readUInt32LE(40) / wav.readUInt32LE(28);
let previous = 0;
for (const [name,[offset,duration]] of Object.entries(cues)) {
  assert.ok(offset>=previous-1e-6 && duration>0 && offset+duration<=length+1e-6,name);
  previous = offset+duration;
}
assert.ok(Math.abs(previous-length)<1e-6);

// A crowded formation can exhaust its own pool. It must leave headroom
// for a bullet, even if old audio callbacks arrive after a restart.
for (const small of [true,false]) {
  const voices = new BattleVoices(small);
  const param = {setValueAtTime(){},setTargetAtTime(){}};
  const node = () => ({gain:param,context:{createGain:node},connect:to=>to,disconnect(){}});
  const gain = node();
  const field = {}, hit = {};
  voices.routes.set(field,voices.groups.field);
  voices.routes.set(hit,voices.groups.impact);
  const source = () => ({stop(){this.stopped=true;}});
  for(let i=0;i<200;i++) voices.track(field,source(),gain,0);
  assert.equal(voices.count,voices.groups.field.limit);
  assert.equal(voices.available(voices.group(field)),false);
  const first=source();
  assert.ok(voices.track(hit,first,gain,0));
  for(let i=0;i<voices.groups.impact.limit;i++) assert.ok(voices.track(hit,source(),gain,.1));
  assert.equal(first.stopped,true);
  first.onended();
  assert.equal(voices.count,voices.groups.field.limit+voices.groups.impact.limit);
  // A blast still on its way has not been heard. It keeps its place.
  const far={};
  voices.routes.set(far,voices.groups.blast);
  const coming=Array.from({length:voices.groups.blast.limit},source);
  for(const v of coming) assert.ok(voices.track(far,v,gain,1,1.4));
  assert.equal(voices.track(far,source(),gain,1.1,1.5),false);
  assert.ok(voices.track(far,source(),gain,1.5,1.9));
  assert.equal(coming.filter(v=>v.stopped).length,1);
  const last=source();
  voices.track(hit,last,gain,.2);
  voices.clear();
  last.onended();
  assert.equal(voices.count,0);
}

// The recording, attack, low tone and long tail must fit in one pool.
// Exercise the boundary where three slots are free and the fourth is taken.
for (const free of [0,1,2,3,4,5]) {
  const voices=new BattleVoices(false);
  const field=voices.groups.field;
  while (field.active.size<field.limit-free) field.active.set({}, {});
  const mixer=Object.create(Snd);
  mixer.muf={};
  mixer.voices=voices;
  let route;
  mixer.from=(x,z,volume,output,group)=>{
    route=group;
    return null; // stop before building audio nodes
  };
  mixer.boom(100,1,0,100);
  assert.equal(route,free<4?'blast':'field',free+' free field slots');
  mixer.boom(100,1,0,100,'mortar');
  assert.equal(route,'blast');
}

game.rnd=(a,b)=>(a+b)/2;
// A distant blast sounds whole or as its recording alone. It may borrow free
// blast slots, but never the room or the running tails of the player's own.
function distant(fieldFree,blastFree,own=false) {
  const voices=new BattleVoices(false);
  const fill=(group,free)=>{ while (group.active.size<group.limit-free) group.active.set({}, {}); };
  fill(voices.groups.field,fieldFree);
  fill(voices.groups.blast,blastFree);
  const layers=[], mixer=Object.create(Snd);
  let pool;
  Object.assign(mixer,{muf:{},voices,
    from:(x,z,volume,output,group)=>{ pool=group; return {n:{}}; },
    play:()=>layers.push('recording'), noise:()=>layers.push('noise'), tone:()=>layers.push('tone')});
  mixer.boom(100,1,0,100,'blast',own);
  return pool+' '+layers.length;
}
assert.equal(distant(4,0),'field 4');
assert.equal(distant(3,8),'blast 4');
assert.equal(distant(3,7),'field 1');
assert.equal(distant(1,0),'field 1');
assert.equal(distant(18,24,true),'blast 4');
assert.equal(distant(0,0,true),'blast 4');

// Reject malformed emitter positions before allocating any audio nodes.
game.P={x:0,z:0,yaw:0};
Snd.muf={};
assert.equal(Snd.from(NaN,12),null);
assert.equal(Snd.from(42,undefined),null);
assert.equal(Snd.from(1,2,Infinity),null);
Snd.muf=null;

// Muting before deployment and a missing AudioContext must both be safe.
Snd.on=false;
Snd.init();
Snd.start();
Snd.foot(true);
Snd.gun('mg');
Snd.boom(4,.8,1,1);
Snd.stop();
Snd.on=true;
Snd.init();
Snd.start();
assert.equal(Snd.ctx,null);
console.log('Terrain, loop seam, '+Object.keys(cues).length+' cues and muted playback passed.');
