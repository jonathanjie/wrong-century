// Outdoor reflections. Read the same height map as the projectiles, including
// banks, buildings and walls. This costs a few hundred lookups per move, never
// per gun or per soldier. The returns are fixed in the world as you turn.
const SOUND_SPEED = 343;

function reflections(x, y, z, height) {
  const hits = [];
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8, dx = Math.sin(angle), dz = Math.cos(angle);
    // Slightly rising rays skip little ground ripples. Keep the steps short
    // near the listener so that even thin stone walls can reflect a shot.
    for (let d = 3; d < 152; d += d < 40 ? .75 : d < 84 ? 2 : 4) {
      const rise = height(x + dx*d, z + dz*d) - y;
      if (rise < .18 + d*.025) continue;
      // A cliff continues to rise beyond its foot. A low bank or isolated
      // boulder has less reflective area, even if it is just as close.
      const back = height(x + dx*(d+6), z + dz*(d+6)) - y;
      const face = clamp(Math.max(rise, back) / (3 + d*.06), .2, 1);
      const gain = (.11 + face*.29) / (1 + d*.011 + d*d*.000095);
      hits.push({angle, delay:2*d/SOUND_SPEED, gain, cutoff:5300/(1+d*.019)});
      break;
    }
  }
  // Take distinct faces. An open horizon has no artificial slapback.
  const picks = [];
  hits.sort((a,b) => b.gain - a.gain);
  for (const h of hits) {
    if (picks.some(p => Math.cos(p.angle - h.angle) > .5)) continue;
    picks.push(h);
    if (picks.length === 3) break;
  }
  return picks;
}

function makeEcho(ctx, output) {
  const reports = ctx.createGain();
  reports.connect(output);
  const send = ctx.createBiquadFilter();
  send.type = 'highpass';
  send.frequency.value = 155; // leave the bass of the direct sound clear
  reports.connect(send);
  // A pair of quieter, darker copies scatters the hard return. Feed only
  // reflected sound into them. On open ground both lines stay silent.
  const returns = ctx.createGain();
  returns.connect(output);
  const scatter = ctx.createBiquadFilter();
  scatter.frequency.value = 1750;
  returns.connect(scatter);
  for (const [seconds,level] of [[.047,.43],[.119,.22]]) {
    const spread = ctx.createDelay(.15), gain = ctx.createGain();
    spread.delayTime.value = seconds;
    gain.gain.value = level;
    scatter.connect(spread).connect(gain).connect(output);
  }
  // Two sets let one tail die away as the next fades in. Sweeping the delay
  // time of a live return would bend the pitch every time the player moved.
  const sets = [0,1].map(() => [0,1,2].map(() => {
    const delay = ctx.createDelay(1), filter = ctx.createBiquadFilter();
    const gain = ctx.createGain(), pan = ctx.createStereoPanner();
    gain.gain.value = 0;
    filter.Q.value = -2;
    send.connect(delay).connect(filter).connect(gain).connect(pan).connect(returns);
    return {delay, filter, gain, pan};
  }));
  let last, active = 0;
  function update(x, y, z, yaw) {
    const t = ctx.currentTime;
    if (!last || (x-last.x)**2 + (z-last.z)**2 > 9 || Math.abs(y-last.y)>.7) {
      const faces = reflections(x, y, z, COV.top);
      const fade = last ? .055 : .005;
      for (const tap of sets[active]) tap.gain.gain.setTargetAtTime(0,t,fade);
      active = 1 - active;
      sets[active].forEach((tap,i) => {
        const face = faces[i];
        if (!face) return;
        tap.angle = face.angle;
        tap.delay.delayTime.value = face.delay;
        tap.filter.frequency.value = face.cutoff;
        tap.gain.gain.setTargetAtTime(face.gain / (1+i*.45), t, fade);
      });
      last = {x,y,z};
    }
    for (const tap of sets[active]) {
      if (tap.angle !== undefined) tap.pan.pan.setTargetAtTime(-.84*Math.sin(tap.angle-yaw),t,.04);
    }
  }
  return {reports, update};
}

// A single mono sheet holds the transients, with [start, length] in seconds.
// Long environments are separate so a missing file only costs its own layer.
async function readSound(file) {
  const response = await fetch('assets/audio/' + file);
  if (!response.ok) throw Error(file);
  return file.endsWith('.json') ? response.json() : response.arrayBuffer();
}

function loopPoints(buffer) {
  // Crossfade after decoding, away from encoder padding at both ends.
  const pad = Math.round(buffer.sampleRate * .06);
  const n = Math.round(buffer.sampleRate * .35), end = buffer.length - pad;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let j = 0; j < n; j++) {
      const phase = j * Math.PI / (2*n);
      data[end-n+j] = data[end-n+j]*Math.cos(phase) + data[pad+j]*Math.sin(phase);
    }
  }
  return [(pad+n)/buffer.sampleRate, end/buffer.sampleRate];
}

// Each one-shot source belongs to exactly one group, including the tones
// and delayed debris. A field full of distant weapons cannot spend a slot
// reserved for the player, a bullet strike or an arriving shell.
class BattleVoices {
  constructor(small) {
    this.groups = {};
    // Allow a full automatic burst and the tails of successive impacts.
    const limits = small
      ? {field:8, close:8, debris:3, whistle:4, blast:12, impact:8, player:12, jet:2}
      : {field:18, close:14, debris:6, whistle:4, blast:24, impact:14, player:20, jet:4};
    for (const [name, limit] of Object.entries(limits)) {
      const replace = ['impact','player','blast','whistle','jet'].includes(name);
      this.groups[name] = {limit, replace, active:new Map()};
    }
    this.routes = new WeakMap();
    this.count = 0;
  }
  available(group) {
    return group.replace || group.active.size < group.limit;
  }
  group(output) {
    return this.routes.get(output) || this.groups.player;
  }
  // level: the gain node between the source and output. start: when it will be heard.
  track(output,source,level,now,start=now) {
    const group=this.group(output);
    if (!this.available(group)) return false;
    if (group.active.size >= group.limit) {
      // Fade the oldest tail before its replacement. A distant sound still on
      // its way has not been heard yet, so leave it. The old onended event can
      // arrive later, so release ownership before scheduling the stop.
      let old=null;
      for (const [voice,v] of group.active) if (v.start<=now) { old=voice; break; }
      if (!old) return false;
      const last=group.active.get(old);
      group.active.delete(old);
      this.count--;
      // A gain of its own leaves the envelope alone. Cutting that short would
      // throw the tail back to its opening volume.
      const fade=last.level.context.createGain();
      fade.gain.setValueAtTime(1,now+.004);
      fade.gain.setTargetAtTime(0,now+.004,.002);
      last.level.disconnect();
      last.level.connect(fade).connect(last.output);
      old.stop(now+.014);
    }
    group.active.set(source,{level,output,start});
    this.count++;
    source.onended=()=>{
      if (group.active.delete(source)) this.count--;
    };
    return true;
  }
  // A way into one group for sounds that do not go through Snd.from().
  lane(name,output) {
    const node=output.context.createGain();
    node.connect(output);
    this.routes.set(node,this.groups[name]);
    return node;
  }
  clear() {
    for (const group of Object.values(this.groups)) {
      for (const source of group.active.keys()) source.stop();
      group.active.clear();
    }
    this.count=0;
  }
}

const Snd = {
  on:store.get('sound',true), ctx:null, beds:{}, clips:{},
  get busy() { return this.voices?.count || 0; },
  init() {
    if (!this.on) return;
    if (this.ctx) { this.ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const c = this.ctx = new Audio();
    this.voices = new BattleVoices(COARSE);
    this.out = c.createGain();
    this.out.gain.value = .78;
    this.compressor = c.createDynamicsCompressor();
    this.compressor.threshold.value = -15;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 5;
    this.compressor.release.value = .18;
    this.compressor.connect(this.out).connect(c.destination);
    this.ambience = c.createGain();
    this.nb = c.createBuffer(1,c.sampleRate*2,c.sampleRate);
    const samples = this.nb.getChannelData(0);
    for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
    this.bankReady = Promise.allSettled([
      readSound('effects.json').then(cues => this.cues = cues),
      ...['effects','wind','field','hooves','tank','rotor'].map(async name => {
        const data = await readSound(name + (name==='effects' ? '.wav' : '.mp3'));
        const buffer = await c.decodeAudioData(data);
        this.clips[name] = buffer;
        if (name !== 'effects') {
          const points = loopPoints(buffer);
          this.beds[name] = this.loop(buffer, points);
        }
      })
    ]);
  },
  start() {
    if (!this.ctx || !this.on) return;
    // Give every battle its own one-shot bus. A restart cannot revive a
    // suspended explosion, reload or delay from the previous battle.
    this.stop();
    this.muf = this.ctx.createBiquadFilter();
    this.muf.frequency.value = 19000;
    this.muf.connect(this.compressor);
    this.ambience.connect(this.muf);
    this.echo = makeEcho(this.ctx, this.muf);
    this.reports = this.echo.reports;
    this.nextPass = this.nextHorse = this.nextCry = 0;
    this.lastStep = 0;
    this.clashTimes = new Float64Array(8);
    this.field(0,false,null);
  },
  stop() {
    if (!this.ctx) return;
    this.voices.clear();
    this.muf?.disconnect();
    this.ambience.disconnect();
    this.muf = null;
    this.echo = this.reports = null;
    for (const bed of Object.values(this.beds)) {
      bed.level.gain.cancelScheduledValues(this.ctx.currentTime);
      bed.level.gain.value = 0;
    }
  },
  toggle() {
    this.on = !this.on;
    store.set('sound',this.on);
    if (this.out) this.out.gain.setTargetAtTime(this.on ? .78 : 0,this.ctx.currentTime,.015);
  },
  loop(buffer, [start,end]) {
    const c = this.ctx, source = c.createBufferSource();
    const level = c.createGain(), pan = c.createStereoPanner();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = start;
    source.loopEnd = end;
    level.gain.value = 0;
    source.connect(level).connect(pan).connect(this.ambience);
    source.start(0,start);
    return {source,level,pan};
  },
  mix(name, volume, speed=1, pan=0) {
    const bed = this.beds[name];
    if (!bed) return;
    const t = this.ctx.currentTime;
    bed.level.gain.setTargetAtTime(volume,t,.16);
    bed.source.playbackRate.setTargetAtTime(speed,t,.23);
    bed.pan.pan.setTargetAtTime(pan,t,.12);
  },
  // The existing count of men in contact drives the distant roar. Engines
  // follow the vehicle's motion. The closest moving horse carries the herd.
  field(crush, routed, horse) {
    if (!this.muf) return;
    const y = P.y + (K.eye ? (P.eyeH || K.eye) : kitId==='tank' ? 2 : 0);
    this.echo.update(P.x,y,P.z,P.yaw);
    const weather = SKIES[battle.sky];
    const fight = clamp(crush/145,0,1);
    this.mix('wind',weather.rain ? .13 : weather.snow ? .105 : .068, weather.rain ? 1.28 : 1);
    this.mix('field',.051 + fight*.20 + (routed ? .11 : 0), .9 + fight*.08);
    const throttle = clamp(Math.abs(P.sp || 0)/12,0,1);
    this.mix('tank',kitId==='tank' && P.alive ? .21 + throttle*.19 : 0,.73 + throttle*.43);
    this.mix('rotor',kitId==='apache' && P.alive ? .32 : 0,1 + (P.vy || 0)*.004);
    if (!horse) this.mix('hooves',0);
    else {
      const dx = horse.x-P.x, dz = horse.z-P.z, d = Math.hypot(dx,dz);
      this.mix('hooves',.7*(1-d/42)**2,.78+Math.min(.4,horse.sp*.053),-.8*Math.sin(Math.atan2(dx,dz)-P.yaw));
    }
  },
  // Give scarce voices to the player first. A distant volley can saturate
  // the field budget without cutting off the player's trigger or reload.
  from(x,z,loud=1,to=this.muf,priority) {
    if (!this.muf || !this.on) return null;
    const dx=x-P.x, dz=z-P.z, d=Math.hypot(dx,dz), v=loud/(1+d*.045);
    // A bad emitter must never feed a non-finite AudioParam or stop a frame.
    if (!Number.isFinite(d) || !Number.isFinite(v) || v<.008) return null;
    const group=this.voices.groups[priority || (d<14 ? 'close' : 'field')];
    if (!this.voices.available(group)) return null;
    const c=this.ctx, n=c.createBiquadFilter(), pan=c.createStereoPanner();
    this.voices.routes.set(n,group);
    n.frequency.value=17500/(1+d*.072);
    pan.pan.value=clamp(-Math.sin(Math.atan2(dx,dz)-P.yaw)*Math.min(1,d/5),-.88,.88);
    n.connect(pan).connect(to);
    return {d,v,t:d/SOUND_SPEED,n};
  },
  play(name,volume,rate=1,delay=0,to=this.muf) {
    const slice = this.cues?.[name];
    const buffer = this.clips.effects;
    if (!this.on || !to || !slice || !buffer || !volume) return false;
    const c=this.ctx, source=c.createBufferSource(), level=c.createGain();
    source.buffer=buffer;
    source.playbackRate.value=rate;
    level.gain.value=volume;
    source.connect(level).connect(to);
    if (!this.voices.track(to,source,level,c.currentTime,c.currentTime+delay)) return false;
    source.start(c.currentTime+delay,slice[0],slice[1]);
    return true;
  },
  noise(delay,duration,high,low,volume,type='lowpass',q=.7,to=this.muf) {
    if (!this.on || !to || volume<.004 || !this.voices.available(this.voices.group(to))) return;
    const c=this.ctx, t=c.currentTime+delay, s=c.createBufferSource();
    const filter=c.createBiquadFilter(), gain=c.createGain();
    s.buffer=this.nb;
    s.loop=true;
    filter.type=type;
    filter.Q.value=q;
    filter.frequency.setValueAtTime(high,t);
    filter.frequency.exponentialRampToValueAtTime(low,t+duration);
    gain.gain.setValueAtTime(volume,t);
    gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    s.connect(filter).connect(gain).connect(to);
    if (!this.voices.track(to,s,gain,c.currentTime,t)) return;
    s.start(t,rnd(1));
    s.stop(t+duration);
  },
  tone(delay,duration,high,low,volume,type='sine',to=this.muf) {
    if (!this.on || !to || volume<.004 || !this.voices.available(this.voices.group(to))) return;
    const c=this.ctx, t=c.currentTime+delay, o=c.createOscillator(), gain=c.createGain();
    o.type=type;
    o.frequency.setValueAtTime(high,t);
    o.frequency.exponentialRampToValueAtTime(low,t+duration);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.linearRampToValueAtTime(volume,t+.006);
    gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    o.connect(gain).connect(to);
    if (!this.voices.track(to,o,gain,c.currentTime,t)) return;
    o.start(t);
    o.stop(t+duration);
  },
  // These contacts follow the existing weapon clocks. Keep the pitched
  // metal component under the sample so different mechanisms have weight.
  mechanism(clip,delay,frequency,volume=.3,duration=.05) {
    const rate=clamp(Math.sqrt(frequency/2200),.7,1.22);
    const played=this.play(clip,volume,rate,delay);
    this.noise(delay,duration,frequency,frequency*.45,volume*(played ? .38 : 1),'bandpass',3);
  },
  gun(k) {
    if (!this.muf || !this.on) return;
    const heavy=k==='50'||k==='30';
    const rate=({ar:1,mg:1.12,'50':.87,'30':.71})[k]*rnd(.968,1.035);
    const sample=this.play(k==='ar'?'rifle':'heavy',heavy ? .85 : .76,rate,0,this.reports);
    // The recording carries the crack and bolt. Give each calibre a distinct
    // low end, with a little variation on consecutive rounds.
    const f=heavy?107:k==='mg'?146:184;
    this.tone(0,heavy ? .19 : .115,f*rnd(.91,1.06),43,heavy ? .47 : .38);
    this.noise(0,.08,7500,800,sample ? .13 : .64,'lowpass',.7,this.reports);
    this.noise(.012,.42,1720,190,sample ? .22 : .52);
    this.noise(.054,.035,3400,2050,.105,'bandpass',4);
  },
  incoming(x,z,lead=1.05) {
    // Four shells can be descending together. Keep them separate from
    // explosion tails so a nearby blast cannot cut the next whistle off.
    const s=this.from(x,z,.55,this.muf,'whistle');
    if (!s || lead<=0) return;
    const duration=this.cues?.incoming?.[1] || lead;
    // Higher-pitched takes start later. The rush always ends at impact,
    // with the same distance delay as the explosion.
    const rate=Math.max(duration/lead,rnd(.96,1.19));
    const delay=s.t+Math.max(0,lead-duration/rate);
    if (!this.play('incoming',s.v*rnd(.75,1.05),rate,delay,s.n))
      this.tone(s.t,lead,1640*rate,720*rate,s.v*.23,'sine',s.n);
  },
  // Which slots a blast takes. Near ones and the player's own always have theirs.
  // A distant one is a recording, an attack, a low tone and a rumbling tail: if
  // the field cannot hold all four, it borrows free blast slots, but it leaves
  // room there for a blast of the player's and never cuts one short.
  room(d,clip,own) {
    if (own || clip==='mortar' || d<30) return 'blast';
    const {field,blast}=this.voices.groups, free=g=>g.limit-g.active.size;
    return free(field)<4 && free(blast)>=8 ? 'blast' : 'field';
  },
  // own: caused by the player, so the noise of the field may not swallow it.
  boom(d,p=1,x,z,clip='blast',own=false) {
    if (!this.muf) return;
    const room=this.room(d,clip,own), {field}=this.voices.groups;
    const tight=room==='field' && field.limit-field.active.size<4;
    const path=x===undefined ? null : this.from(x,z,1,this.reports,room);
    if (x!==undefined && !path) return;
    const out=path?.n || this.reports, t=d/SOUND_SPEED, v=p/(1+d*.022);
    const shell=clip==='mortar';
    const rate=rnd(.9,1.06)/Math.sqrt(p+.12);
    const sample=this.play(clip,v*(shell ? 1.08 : .88),rate,t,out);
    // Far away, the small bursts of a salvo need no body of their own. With no
    // room for every layer anywhere, the whole recording beats a cut-off stack.
    if (sample && d>=30 && (p<.5 || tight)) return;
    this.noise(t,.17,6000,390,v*(sample ? .16 : .85),'lowpass',.7,out);
    this.tone(t,.59*p+.15,shell ? 119 : 81,31,v*.62,'sine',out);
    this.noise(t+.07,1.65*p+.2,380,50,v*.65,'lowpass',.7,out);
  },
  musket(d,x,z) {
    const s=this.from(x??P.x,z??P.z+d,.72,this.reports);
    if (!s) return;
    const sample=this.play('musket',s.v,rnd(.82,1.16),s.t,s.n);
    this.noise(s.t,.15,3600,190,s.v*(sample ? .14 : .69),'lowpass',.7,s.n);
  },
  horn(f=146) {
    if (!this.play('horn',.28,Math.sqrt(f/146),0,this.reports))
      this.tone(0,2,f,f*1.02,.13,'triangle',this.reports);
  },
  brrt() {
    // A single pulsing buffer avoids scheduling a new source per round.
    if (!this.muf) return;
    const c=this.ctx, s=c.createBufferSource(), g=c.createGain(), l=c.createBiquadFilter();
    s.buffer=this.nb;
    l.frequency.value=1750;
    const t=c.currentTime+1.15;
    for (let i=0;i<46;i++) {
      g.gain.setValueAtTime(.55,t+i*.03);
      g.gain.exponentialRampToValueAtTime(.012,t+i*.03+.028);
    }
    // It waits for the aircraft. Rounds fired meanwhile must not take its place.
    const report=this.voices.lane('jet',this.reports), roar=this.voices.lane('jet',this.muf);
    s.connect(l).connect(g).connect(report);
    this.voices.track(report,s,g,c.currentTime,t);
    s.start(t);
    s.stop(t+1.38);
    this.noise(1.15,2.4,260,90,.74,'lowpass',.7,roar);
  },
  foot(run,land=false) {
    if (!this.muf) return;
    const index=(this.lastStep + 1 + Math.floor(Math.random()*5))%6;
    this.lastStep=index;
    const volume=(land ? .46 : run ? .29 : .18) * (P.slow || 1);
    const played=this.play('step'+(index+1),volume, (land ? .85 : run?1.1:1)*rnd(.94,1.05));
    this.noise(0,.13,played ? 280 : 900,130,volume*.63);
    if (land) this.tone(0,.14,96,49,.11);
  },
  brass(x,z) {
    const s=this.from(x,z,.14);
    if(!s) return;
    const clip='case'+(1+Math.floor(Math.random()*3));
    if(!this.play(clip,s.v,rnd(.85,1.13),s.t,s.n))
      this.tone(s.t,.055,4800,4510,.018,'triangle',s.n);
  },
  hit() { this.tone(0,.045,1660,1240,.051,'triangle'); },
  kill() { this.noise(0,.095,980,210,.22); this.tone(0,.074,1170,680,.05,'triangle'); },
  clash(x,z,wood,impact=false) {
    if (!this.muf) return;
    if (!impact) {
      // A volley of overlapping strikes in the same direction reads as
      // one event. Keep the closest fights more distinct.
      const dx=x-P.x, dz=z-P.z;
      const sector=Math.floor((Math.atan2(dx,dz)+Math.PI)*4/Math.PI)&7;
      const now=this.ctx.currentTime;
      if (now<this.clashTimes[sector]) return;
      this.clashTimes[sector]=now+(dx*dx+dz*dz<144 ? .055 : .16);
    }
    const s=this.from(x,z,impact ? .62 : .45,this.muf,impact ? 'impact' : undefined);
    if (!s) return;
    const clip=(wood?'wood':'iron')+(Math.random()>.5?1:2);
    if (!this.play(clip,s.v,rnd(.82,1.1),s.t,s.n))
      this.tone(s.t,.12,wood?190:2510,wood?100:2490,s.v*.5,'triangle',s.n);
    if (impact || s.d<14) this.noise(s.t,.072,wood?950:3700,330,s.v*.46,'bandpass',1.4,s.n);
  },
  strike(k,x,z) {
    if (k==='wood'||k==='metal') return this.clash(x,z,k==='wood',true);
    const s=this.from(x,z,k==='flesh' ? .52 : .4,this.muf,'impact');
    if (!s) return;
    if (k==='rock') {
      this.noise(s.t,.055,6900,2100,s.v,'bandpass',1.5,s.n);
      if (Math.random()<.34) this.tone(s.t+.012,.27,3050,1200,s.v*.23,'triangle',s.n);
    } else this.noise(s.t,.09,740,130,s.v,'lowpass',.7,s.n);
  },
  nearMiss(a,ox,oy,oz) {
    // Project the listener onto this frame's segment. Trigger once, even
    // if a fast shot crosses the whole listening radius in a single frame.
    if (Math.abs(a.x-P.x)>12 || Math.abs(a.z-P.z)>12) return;
    const dx=a.x-ox, dy=a.y-oy, dz=a.z-oz;
    const rx=P.x-ox, ry=P.y+(P.eyeH||K.eye)-oy, rz=P.z-oz;
    const along=(rx*dx+ry*dy+rz*dz)/(dx*dx+dy*dy+dz*dz);
    if (!(along>=0 && along<1)) return;
    const miss=(rx-along*dx)**2+(ry-along*dy)**2+(rz-along*dz)**2;
    if (miss>12 || miss<.3) return;
    const c=this.ctx;
    if (!this.muf || c.currentTime<this.nextPass) return;
    const s=this.from(ox+along*dx,oz+along*dz,.22,this.muf,'impact');
    if (!s) return;
    this.nextPass=c.currentTime+.13;
    const ball=a.k==='ball';
    if (!this.play(ball?'rush':'arrow',s.v,ball?2.5:rnd(1.15,1.55),0,s.n))
      this.noise(0,.13,5600,1050,s.v,'bandpass',3,s.n);
    if (ball) this.noise(0,.02,10400,3600,.18,'highpass',.6,s.n);
  },
  cry(d,low,x,z) {
    if (!this.muf || d>56 || this.ctx.currentTime<this.nextCry) return;
    const s=this.from(x,z,.25);
    if (!s) return;
    this.nextCry=this.ctx.currentTime+rnd(.37,.8);
    this.play(Math.random()<.5?'grunt1':'grunt2',s.v,low ? .81 : rnd(.89,1.17),s.t,s.n);
  },
  neigh(x,z) {
    if (!this.muf || this.ctx.currentTime<this.nextHorse) return;
    const s=this.from(x,z,.47);
    if (!s || s.d>70) return;
    this.nextHorse=this.ctx.currentTime+rnd(1.6,3.4);
    this.play(Math.random()<.7?'horse':'snort',s.v,rnd(.85,1.09),s.t,s.n);
  },
  shove(x,z) {
    const s=this.from(x,z,.43);
    if (!s) return;
    this.noise(s.t,.35,560,220,s.v*.6,'bandpass',2,s.n);
    this.play('wood1',s.v*.35,.7,s.t,s.n);
  },
  patter(x,z,p=1) {
    const s=this.from(x,z,p,this.muf,'debris');
    if (!s) return;
    for (let i=0;i<2;i++) this.noise(s.t+rnd(1.3),rnd(.02,.06),rnd(900,2600),400,s.v*rnd(.12,.4),'bandpass',1.5,s.n);
    this.noise(s.t,1.5,2600,900,s.v*.12,'bandpass',.6,s.n);
  },
  ring(a) {
    if (!this.muf) return;
    const t=this.ctx.currentTime, f=this.muf.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.max(290,15000*(1-a)**2),t);
    f.exponentialRampToValueAtTime(Math.max(600,16000*(1-a)),t+.45+a);
    f.exponentialRampToValueAtTime(19000,t+2+a*4);
    this.tone(.02,1.4+a*3.5,4150,4120,.017*a);
    this.tone(.02,1.2+a*3,4163,4128,.013*a);
  }
};
