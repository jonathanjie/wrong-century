// Exercise the real Auto controller without a browser or a graphics card.
// Run with node tools/auto-test.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'auto.js'), 'utf8');
const beat = 1 / 60;

// A game around the controller. card: what WebGL says about the graphics card.
// lights: how many light effects can still be switched off.
function screen({manual = false, ratio = 1.5, css = [1710, 1112], webgpu = true, vendor = 'apple',
  card = 'ANGLE (Apple, Apple M5)', lights = Infinity, saved = null, menuCost = 0} = {}) {
  let lightDrops = 0, now = 0, chosen = 0;
  const steps = [];
  const canvas = {width: css[0] * ratio, height: css[1] * ratio};
  const gl = {
    getExtension: name => name === 'WEBGL_debug_renderer_info' ? {UNMASKED_RENDERER_WEBGL: 1} : null,
    getParameter: () => card,
    readPixels() {},
    bindFramebuffer() {}
  };
  const device = {adapterInfo: {vendor}, queue: {onSubmittedWorkDone: async () => {}}};
  const game = {
    gfx: 'high',
    mode: 'play',
    battle: {},
    COARSE: false,
    window: {},
    performance: {now: () => now},
    document: {
      createElement: () => ({getContext: () => gl}),
      querySelector: () => null,
      getElementById: () => null
    },
    GPU: {webgpu},
    renderer: {
      domElement: canvas,
      backend: webgpu ? {device} : {gl, state: {bindFramebuffer() {}}},
      getPixelRatio: () => ratio * auto.k
    },
    navigator: {hardwareConcurrency: 10},
    store: {
      get: (name, fallback) => name === 'gfx' ? (manual ? 'high' : fallback) : saved || fallback,
      set() {}
    },
    clamp: (n, lo, hi) => Math.max(lo, Math.min(hi, n)),
    lerp: (a, b, t) => a + (b - a) * t,
    draw() { now += menuCost * 1000; },
    update() {},
    resize() {},
    choose() { chosen++; },
    rescale() {
      canvas.width = Math.floor(css[0] * ratio * auto.k);
      canvas.height = Math.floor(css[1] * ratio * auto.k);
      steps.push('k' + auto.k.toFixed(2));
    },
    PERF: {pace() {}, dropped() {}},
    LIGHT: {
      less() {
        if (lightDrops >= lights) return false;
        lightDrops++;
        steps.push('light');
        return true;
      },
      more() { return false; }
    }
  };
  const auto = vm.runInNewContext(source + '\nAUTO', vm.createContext(game));
  // interval: seconds, or a function of the share of sharpness and the lights dropped
  function play(frames, interval, cpu = .005) {
    for (let i = 0; i < frames; i++)
      auto.tick(typeof interval === 'function' ? interval(auto.k, lightDrops) : interval, cpu);
  }
  play(150, beat);
  return {auto, play, game, steps, lights: () => lightDrops, chosen: () => chosen};
}

// Three dropped refreshes in a short period justify a small resolution
// change on a supersampled display. One occasional hitch does not.
const retina = screen();
retina.play(1, 2 * beat);
assert.equal(retina.auto.k, 1);
retina.play(2, 2 * beat);
assert.equal(retina.auto.k, .9);
assert.equal(retina.lights(), 0);

// CPU-heavy frames cannot disprove a GPU saving.
retina.play(90, 2 * beat, .022);
assert.equal(retina.auto.k, .9);

const cpu = screen();
cpu.play(100, beat, .014);
cpu.play(30, 2 * beat, .021);
assert.equal(cpu.auto.k, 1);
assert.equal(cpu.lights(), 0);

const standard = screen({ratio: 1});
standard.play(15, 2 * beat);
assert.equal(standard.auto.k, 1);
assert.equal(standard.lights(), 1);

const fixed = screen({manual: true});
fixed.play(120, 2 * beat);
assert.equal(fixed.auto.k, 1);
assert.equal(fixed.lights(), 0);

// A screen shows whole refreshes only. Here one step down changes nothing that
// can be seen, but one rendered pixel per CSS pixel is enough: the lights stay.
const hidden = screen();
hidden.play(900, k => k > .7 ? 2 * beat : beat);
assert.equal(hidden.lights(), 0);
assert.deepEqual(hidden.steps.slice(0, 2), ['k0.90', 'k0.67']);

// Here the light effects are what costs. The picture gets its sharpness back,
// then the lights go, and nothing else.
const shafts = screen();
shafts.play(1200, (k, dropped) => dropped ? beat : 2 * beat);
assert.deepEqual(shafts.steps, ['k0.90', 'k0.67', 'k1.00', 'light']);

// Here neither alone is enough. With the lights gone, sharpness gets a second
// trial, down to the least there is.
const both = screen({lights: 2});
both.play(2400, k => k > .65 ? 2 * beat : beat);
assert.deepEqual(both.steps.slice(0, 7), ['k0.90', 'k0.67', 'k1.00', 'light', 'light', 'k0.90', 'k0.62']);

// Nothing helps: full sharpness stays, and there is no endless trying.
const stuck = screen({lights: 2});
stuck.play(3000, 1.5 * beat);
assert.equal(stuck.auto.k, 1);
assert.equal(stuck.steps.length, 8);

// On an ordinary screen the lights still go first.
const plain = screen({ratio: 1, lights: 2});
plain.play(1200, 1.5 * beat);
assert.deepEqual(plain.steps, ['light', 'light', 'k0.90', 'k0.62', 'k1.00']);

// WebGPU names only the maker. The model comes from WebGL.
for (const [card, level] of [
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070)', 'high'],
  ['ANGLE (Intel, Intel(R) UHD Graphics 620)', 'low'],
  ['ANGLE (AMD, AMD Radeon(TM) Graphics)', 'medium']
]) {
  const pc = screen({vendor: 'somebody', card});
  assert.equal(pc.auto.guess(), level, card);
}

// The menu: cheap pictures at long intervals are a slow screen. Pictures far too
// dear for the level lower it before a battle, WebGPU only.
(async () => {
  async function menu(options, interval) {
    const s = screen(options);
    s.game.mode = 'menu';
    for (let i = 0; i < 100; i++) s.auto.menu(interval);
    for (let i = 0; i < 20; i++) await null;
    return s;
  }
  const slowScreen = await menu({menuCost: .004}, 1 / 30);
  assert.ok(Math.abs(slowScreen.auto.state.beat - 1 / 30) < 1e-6);
  assert.equal(slowScreen.game.gfx, 'high');
  const slowCard = await menu({menuCost: .06}, .06);
  assert.equal(slowCard.game.gfx, 'medium');
  assert.equal(slowCard.chosen(), 1);
  const fallback = await menu({menuCost: .06, webgpu: false}, .06);
  assert.equal(fallback.game.gfx, 'high');

  // After the menu, a 30 Hz screen with pictures on time is left alone.
  slowScreen.game.mode = 'play';
  slowScreen.auto.next();
  slowScreen.play(300, 1 / 30);
  assert.deepEqual(slowScreen.steps, []);

  // WebGL 2 is timed before the battle and loses sharpness there.
  const timed = screen({webgpu: false, menuCost: .02});
  assert.equal(timed.auto.probe(), false);
  assert.ok(timed.auto.k > .62 && timed.auto.k < 1);

  console.log('Auto refresh, CPU pressure, pixel scale, manual quality, whole refreshes, lights, cards and menu timing passed.');
})().catch(e => { console.error(e); process.exit(1); });
