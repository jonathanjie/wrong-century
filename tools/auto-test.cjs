// Exercise the real Auto controller without a browser or a graphics card.
// Run with node tools/auto-test.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'auto.js'), 'utf8');
const beat = 1 / 60;

function screen({manual = false, ratio = 1.5} = {}) {
  let lightDrops = 0;
  const canvas = {width: 1710 * ratio, height: 1112 * ratio};
  const game = {
    gfx: 'high',
    COARSE: false,
    window: {},
    document: {createElement: () => ({getContext: () => null})},
    GPU: {webgpu: true},
    renderer: {
      domElement: canvas,
      backend: {device: {adapterInfo: {vendor: 'apple'}}},
      getPixelRatio: () => ratio * auto.k
    },
    navigator: {hardwareConcurrency: 10},
    store: {
      get: (name, fallback) => manual && name === 'gfx' ? 'high' : fallback,
      set() {}
    },
    clamp: (n, lo, hi) => Math.max(lo, Math.min(hi, n)),
    lerp: (a, b, t) => a + (b - a) * t,
    rescale() {
      canvas.width = Math.floor(1710 * ratio * auto.k);
      canvas.height = Math.floor(1112 * ratio * auto.k);
    },
    PERF: {pace() {}},
    LIGHT: {less() { lightDrops++; return true; }, more() { return false; }}
  };
  const auto = vm.runInNewContext(source + '\nAUTO', game);
  function play(frames, interval, cpu = .005) {
    for (let i = 0; i < frames; i++) auto.tick(interval, cpu);
  }
  play(150, beat);
  return {auto, play, lights: () => lightDrops};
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

// A sustained GPU bottleneck gets one minimum-scale trial before rollback.
const stalled = screen();
stalled.play(3, 2 * beat);
stalled.play(76, 2 * beat);
assert.equal(stalled.auto.k, .62);
stalled.play(76, 2 * beat);
assert.equal(stalled.auto.k, 1);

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
console.log('Auto refresh, CPU pressure, pixel scale and manual quality passed.');
