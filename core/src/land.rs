//! The ground, and the walls, baskets and rocks on it.
use crate::base::*;
use crate::men::*;
use std::cell::{Cell, RefCell};

/* ---------- how high the ground is ---------- */
// The formulas of H() in world.js and lands.js, number for number. A land this file does not know is sampled from the page's own H()
// into a grid of one metre squares when the battle loads (see `bake`), so a new land needs no change here.
pub const KINDS: &str = "plain,pass,hill,woods,redoubt,breeds,maryes,landwall,valley";
const BN: usize = 563; // -281 m to 281 m
static LAND: One<Cell<i32>> = One(Cell::new(0));
static BAKED: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));
pub fn set_land(k: i32) { LAND.set(k) }
/// Space for the sampled ground: BN rows of z by BN columns of x, one metre apart, starting at -281.
pub fn bake_room() -> *mut f32 { let mut b = BAKED.borrow_mut(); b.resize(BN * BN, 0.0); b.as_mut_ptr() }

#[inline] fn wob(x: f64, z: f64) -> f64 { sin(x * 0.043 + 1.3) * cos(z * 0.037) * 1.1 + sin(x * 0.11 + z * 0.07) * 0.35 }

pub fn height(x: f64, z: f64) -> f64 {
    let k = LAND.get();
    if k < 0 { return sampled(x, z) }
    match k { 5 => return breeds(x, z), 6 => return maryes(x, z), 7 => return landwall(x, z), 8 => return valley(x, z), _ => {} }
    let (pass, hill, woods, redoubt) = (k == 1, k == 2, k == 3, k == 4);
    let x = if pass { -x } else { x }; // the cliffs are on your left and the sea on your right
    let r = hyp(x, z);
    let far = (r - 165.0).max(0.0);
    let w = wob(x, z);
    let mut y = if far > 0.0 || !pass { w + far * far * 0.0009 + if far > 0.0 { sin(x * 0.03) * far * 0.06 } else { 0.0 } } else { 0.0 };
    if pass {
        let c = (-x - 27.0 + sin(z * 0.13) * 2.5).max(0.0);
        let s = (x - 27.0 + sin(z * 0.09) * 2.0).max(0.0);
        let cliff = if c > 0.0 { c * 1.9 + sin(z * 0.31 + x * 0.5) * c.min(4.0) * 0.7 + sin(z * 0.08) * c.min(12.0) * 0.6 } else { 0.0 };
        y = w * 0.5 + cliff.min(62.0) - (s * 0.5).min(9.0);
    }
    let rr = if pass { z.abs() } else { r };
    let lift = [11.0, 12.0, 6.0, 9.0, 9.0][k as usize];
    let e = clamp((rr - 55.0) / 165.0, 0.0, 1.0);
    if e > 0.0 { y += lift * e * e * (3.0 - 2.0 * e) * if pass { clamp(1.0 - (x - 27.0) / 14.0, 0.0, 1.0) } else { 1.0 } }
    let o = rr - 247.0;
    if o > 0.0 { y -= (o * o * 0.014).min(14.0) }
    if hill { y += 11.0 * exp(-((z + 14.0) * (z + 14.0)) / 1500.0) - 2.0 }
    if redoubt {
        let d = hyp(x * 0.62, z + 10.0);
        let g = if x.abs() < 5.0 { 0.15 } else { 1.0 };
        y += 2.1 * exp(-((d - 22.0) * (d - 22.0)) / 5.0) * if z > -14.0 { 1.0 } else { 0.0 } * g + 1.6 * exp(-(d * d) / 260.0);
    }
    if woods { y -= w * 0.5 + sin(x * 0.03) * far * 0.06 }
    y
}
// Catmull-Rom through the sixteen samples around the point.
fn sampled(x: f64, z: f64) -> f64 {
    let b = BAKED.borrow();
    if b.is_empty() { return 0.0 }
    let e = (BN - 3) as f64 - 0.001;
    let (u, v) = (clamp(x + 281.0, 1.0, e), clamp(z + 281.0, 1.0, e));
    let (i, j) = (u as usize, v as usize);
    let w = |t: f64| [((-0.5 * t + 1.0) * t - 0.5) * t, (1.5 * t - 2.5) * t * t + 1.0, ((-1.5 * t + 2.0) * t + 0.5) * t, (0.5 * t - 0.5) * t * t];
    let (a, c) = (w(u - i as f64), w(v - j as f64));
    (0..4).map(|q| c[q] * (0..4).map(|p| a[p] * b[(j + q - 1) * BN + i + p - 1] as f64).sum::<f64>()).sum()
}
/* ---------- fields with their own ground, lands.js ---------- */
fn sst(a: f64, b: f64, v: f64) -> f64 { let v = clamp((v - a) / (b - a), 0.0, 1.0); v * v * (3.0 - 2.0 * v) }
fn hum(a: f64, b: f64, s: f64, v: f64) -> f64 { sst(a - s, a, v) * (1.0 - sst(b, b + s, v)) }
fn sq(v: f64) -> f64 { v * v }
fn ramp(a: f64, b: f64, v: f64) -> f64 { let v = clamp((v - a) / (b - a), 0.0, 1.0); v * (1.35 - 0.35 * v * v * v) }
fn breeds(x: f64, z: f64) -> f64 {
    let n = wob(x, z);
    let mut y = n * 0.35 - 9.0 * (1.0 - (1.0 - ramp(13.0, 140.0, z)) * (1.0 - 0.7 * sst(26.0, 125.0, x)) * (1.0 - 0.75 * sst(30.0, 140.0, -x))) + 11.0 * sst(60.0, 170.0, -z) * exp(-sq((x - 15.0) / 110.0));
    let d = (x.abs() - 19.0).max((z + 6.0).abs() - 19.0);
    if d < 7.0 {
        let f = sst(7.0, 3.5, d);
        let g = if x > 10.0 && z > -9.5 && z < -2.5 { 1.0 - hum(-7.6, -4.4, 1.6, z) } else { 1.0 };
        let mut e = n * 0.05;
        if d < -1.2 { e += 0.3 * sst(-1.2, -2.2, d) + 0.45 * sst(1.0, 7.5, z) * sst(-1.0, -2.2, d) }
        e += 1.85 * (1.0 - sst(0.5, 1.9, d.abs())) * g - 0.9 * hum(2.4, 3.3, 0.8, d) * g;
        return lerp(y, e, f);
    }
    if z > -3.0 && z < 17.0 && x > 19.0 && x < 78.0 {
        let k = hum(23.0, 72.0, 3.0, x);
        y += 1.3 * (1.0 - sst(0.4, 1.7, (z - 13.0).abs())) * k + 0.5 * hum(8.4, 11.6, 2.6, z) * k - 0.5 * hum(15.2, 15.6, 1.0, z) * k;
    }
    if x > 72.0 && x < 106.0 && z < 14.0 && z > -28.0 {
        for (a, b) in [(82.0, 4.0), (89.0, -6.0), (96.0, -16.0)] {
            let u = f64::abs(x - a);
            if u < 5.0 { y += 1.25 * (1.0 - sst(0.3, 1.3, (z - b + u * 0.8).abs() * 0.78)) * (1.0 - sst(3.6, 4.8, u)) }
        }
    }
    y -= 0.8 * exp(-(sq((x - 80.0) / 7.0) + sq((z - 44.0) / 30.0)));
    if x > 125.0 { y = lerp(y, -9.5 - (x - 130.0) * 0.1 - (x - 140.0).max(0.0) * 0.12, sst(125.5, 130.5, x)) }
    if z > 142.0 { y = lerp(y, -9.7 - (z - 158.0).max(0.0) * 0.1, sst(142.0, 160.0, z)) }
    if x < -222.0 { y = lerp(y, -10.0 - (-236.0 - x) * -0.06 - (-x - 238.0).max(0.0) * 0.1, sst(-222.0, -238.0, x)) }
    y
}
fn maryes(x: f64, z: f64) -> f64 {
    let n = wob(x, z);
    let q = z - (x.abs() - 112.0).max(0.0) * 0.55;
    let mut y = n * 0.28 + 3.0 * sst(8.0, 80.0, z) - 1.15 * sst(11.0, 3.0, z) * sst(-26.0, -9.0, z) - 2.0 * sst(-10.0, -86.0, z);
    if q > 79.0 {
        y -= 0.38 * hum(80.6, 87.6, 0.5, q);
        if q > 87.8 {
            let bank = if q > 108.0 && q < 116.0 { 1.05 * (1.0 - sst(0.5, 1.8, (q - 111.5).abs())) * (hum(-82.0, -52.0, 3.0, x) + hum(-22.0, 24.0, 3.0, x) + hum(44.0, 72.0, 3.0, x)) * if ((x + 600.0) % 9.0 - 4.5).abs() < 1.5 { 0.2 } else { 1.0 } } else { 0.0 };
            y += 1.05 * sst(88.0, 88.8, q) + 12.5 * sst(87.0, 114.0, q) * (0.82 + 0.18 * cos(x * 0.021 + 0.4)) - 5.0 * sst(125.0, 210.0, q) + bank;
        }
    }
    if z < -84.0 { y -= 3.0 * sst(-88.0, -92.0, z); let d = hum(-100.0, -94.5, 0.9, z); y -= 1.5 * d + 0.4 * sst(-100.0, -110.0, z) }
    if x > 112.0 && x < 134.0 && z > -60.0 && z < 80.0 { y -= 2.3 * hum(120.0, 125.5, 2.6, x) * hum(-44.0, 58.0, 12.0, z) }
    y
}
fn landwall(x: f64, z: f64) -> f64 {
    let a = x.abs();
    let n = wob(x, z);
    let mut y = 15.5 * sst(34.0, 175.0, a) + if z < -30.0 { 1.2 } else { 0.0 };
    if z > -30.0 {
        let b = sst(53.0, 45.0, a);
        if z < 10.4 { y += 0.06 * n + b * 0.75 * sst(2.5, 7.0, z) }
        else { let t = b > 0.5; y += 0.06 * n - 1.3 * sst(if t { 13.0 } else { 12.3 }, if t { 14.6 } else { 12.8 }, z) + if z < 13.0 { b * 0.75 } else { 0.0 } }
        if b > 0.0 && z > 9.6 && z < 15.4 {
            let g = sst(1.8, 3.6, (a - 17.0).abs()).min(1.0);
            let c = 1.0 - sst(0.5, 2.3, (z - 12.2).abs());
            y = lerp(y, 15.5 * sst(34.0, 175.0, a) + lerp(0.45, 1.5, g), c * b);
            if z > 12.2 { y -= 0.55 * b * hum(14.2, 14.8, 0.6, z) }
        }
        if z > 28.0 {
            let m = hum(33.0, 49.0, 1.3, z);
            y -= m * (b * (0.35 + 0.3 * sin(x * 0.9 + z * 0.4) * sin(z * 1.1)) + (1.0 - b) * 3.9);
            y += 6.6 * sst(51.0, 126.0, z) + n * 0.5 * sst(50.0, 70.0, z) + 7.0 * exp(-(sq((x - 42.0) / 26.0) + sq((z - 212.0) / 22.0)));
            if z > 108.5 && z < 113.5 { y += 1.25 * (1.0 - sst(0.5, 2.0, (z - 111.0).abs())) * hum(-27.0, 27.0, 4.0, x) * if a.min((a - 14.0).abs()) < 2.6 { 0.12 } else { 1.0 } }
        }
    }
    y
}
/// The cliff behind the camp stands in and out.
fn cave_line(x: f64) -> f64 { 3.2 * sin(x * 0.16 + 0.5) + 1.7 * sin(x * 0.41 + 2.0) + 0.5 * sin(x * 1.1) }
fn valley_w(z: f64) -> f64 { if z < 0.0 { lerp(22.0, 13.5, sst(0.0, 92.0, -z)) } else { lerp(22.0, 64.0, sst(2.0, 84.0, z)) } }
fn valley(x: f64, z: f64) -> f64 {
    let n = wob(x, z);
    let w = valley_w(z);
    let mut y = n * 0.14 - 3.0 * sst(18.0, 100.0, z);
    let (l, r) = (x - w, -x - w);
    if l > 0.0 {
        let k = 1.0 - sst(58.0, 122.0, z);
        y += k * (36.0 * sst(-4.0, 60.0, l) * (1.0 + 0.1 * sin(z * 0.07)) - 9.0 * sst(66.0, 120.0, l) + n * 0.9 * sst(4.0, 20.0, l));
    }
    if r > 0.0 {
        let k = 1.0 - sst(42.0, 98.0, z + r * 0.12);
        let c = sst(0.35, 0.75, 0.5 + 0.5 * sin(z * 0.105 + 1.1));
        y += k * (lerp(4.0, 13.0, c) * sst(0.0, lerp(16.0, 4.5, c), r) + 52.0 * sst(3.0, 98.0, r) * (1.0 + 0.06 * sin(z * 0.05)) + n * 1.1 * sst(4.0, 20.0, r));
    }
    if z < -88.0 {
        let b = -z - 94.0 + cave_line(x);
        if b > 0.0 { y += (13.0 + 3.5 * sin(x * 0.11 + 1.0) + 1.6 * sin(x * 0.37)) * sst(0.0, 4.5 + 2.0 * sin(x * 0.19 + 2.0), b) + (n * 1.6 + 34.0) * sst(4.0, 85.0, b) }
    }
    if z > 7.0 && z < 23.0 {
        let g = if (x + 4.0).abs() < 3.2 { 0.08 } else { 1.0 };
        let m = 1.0 - sst(w - 1.0, w + 5.0, x.abs());
        y += m * (1.5 * (1.0 - sst(0.5, 2.1, (z - 15.0).abs())) * g + (0.5 * hum(9.0, 13.0, 3.0, z) * g).max(0.95 * (1.0 - sst(1.1, 2.3, hyp(x - 3.5, z - 11.7)))) - 0.8 * hum(18.0, 18.6, 1.0, z) * g);
    }
    if z > 172.0 { y = lerp(y, -7.0 - (z - 190.0).max(0.0) * 0.05, sst(172.0, 190.0, z)) }
    y
}
/// How far to either side there is room for ranks, this far up the field. `over`: for a company that comes by the hillside instead.
/// World.span says how: 0 the same everywhere, 1 and 2 as at landwall and valley, 3 from the page's own numbers, one for every metre from -281.
pub fn span(z: f64, over: bool) -> f64 {
    let w = wo();
    if over { return w.lane.get() }
    match w.span.get() as i32 {
        1 => if z < 26.0 { 45.0 } else { lerp(45.0, 150.0, sst(26.0, 82.0, z)) },
        2 => if z > 112.0 { 150.0 } else { valley_w(z) + 1.0 },
        3 => SPANS.borrow().get((z + 281.0).max(0.0) as usize).copied().unwrap_or(w.lane.get()),
        _ => w.lane.get(),
    }
}
static SPANS: One<RefCell<Vec<f64>>> = One(RefCell::new(Vec::new()));
pub fn set_spans(v: &[f64]) { *SPANS.borrow_mut() = v.to_vec() }
/// Past this line a man has left the battle, or waded out to the boats.
#[inline] pub fn off_field(x: f64, z: f64) -> bool {
    let w = wo();
    if w.pass.get() != 0.0 { return z.abs() > 256.0 }
    x * x + z * z > 248.0 * 248.0 || !w.sea.get().is_nan() && height(x, z) < w.sea.get() - 1.1
}
/// Where a straight line first goes into the ground.
pub fn ground_hit(o: [f64; 3], d: [f64; 3], max: f64) -> f64 {
    let under = |t: f64| o[1] + d[1] * t < height(o[0] + d[0] * t, o[2] + d[2] * t);
    let (mut p, mut t) = (0.0, 1.0);
    while t < max {
        if under(t) { let (mut a, mut b) = (p, t); for _ in 0..6 { let m = (a + b) / 2.0; if under(m) { b = m } else { a = m } } return b }
        p = t;
        t += if t < 40.0 { 1.0 } else { 2.5 };
    }
    max
}

/* ---------- things in the way ---------- */
#[derive(Clone, Copy)]
pub struct Drum { pub x: f64, pub z: f64, pub r: f64, pub top: f64 }
#[derive(Default)]
struct Walls { drums: Vec<Drum>, start: Vec<u32>, items: Vec<u16>, solid: Vec<Drum> }
static WALLS: One<RefCell<Walls>> = One(RefCell::new(Walls { drums: Vec::new(), start: Vec::new(), items: Vec::new(), solid: Vec::new() }));
const WN: i32 = 300; // squares of 2 m
const fn square(c: i32) -> i32 { c + WN / 2 }
fn cells(d: &Drum) -> impl Iterator<Item = usize> {
    let m = d.r + 0.9;
    let f = |v: f64| square((v / 2.0).floor() as i32);
    let (i0, i1, j0, j1) = (f(d.x - m), f(d.x + m), f(d.z - m), f(d.z + m));
    (i0..=i1).flat_map(move |i| (j0..=j1).map(move |j| (i, j))).filter(|(i, j)| *i >= 0 && *j >= 0 && *i < WN && *j < WN).map(|(i, j)| (i * WN + j) as usize)
}
/// Rows of x, z, r, top, thin: what men bump into and climb, and, unless thin, take cover behind, in the order of layObstacles() in ranks.js.
pub fn set_walls(v: &[f64]) {
    crate::cover::clear();
    for c in v.chunks_exact(5) { if c[4] == 0.0 { crate::cover::wall(&Drum { x: c[0], z: c[1], r: c[2], top: c[3] }) } }
    let mut w = WALLS.borrow_mut();
    w.drums = v.chunks_exact(5).map(|c| Drum { x: c[0], z: c[1], r: c[2], top: c[3] }).collect();
    let n = (WN * WN) as usize;
    let mut start = vec![0u32; n + 1];
    for d in &w.drums { for c in cells(d) { start[c + 1] += 1 } }
    for i in 0..n { start[i + 1] += start[i] }
    let mut at = start.clone();
    let mut items = vec![0u16; start[n] as usize];
    for (k, d) in w.drums.iter().enumerate() { for c in cells(d) { items[at[c] as usize] = k as u16; at[c] += 1 } }
    w.start = start;
    w.items = items;
}
/// Rows of x, z, r, top: what stops a bullet, in the order of T.solid. What is thin stops none and has r below 0.
pub fn set_solid(v: &[f64]) { WALLS.borrow_mut().solid = v.chunks_exact(4).map(|c| Drum { x: c[0], z: c[1], r: c[2], top: c[3] }).collect() }
pub fn any_walls() -> bool { !WALLS.borrow().drums.is_empty() }

/// Keeps a man out of a wall, or lets him climb it if it is low. Returns how high off the ground he stands.
pub fn climb(s: usize, dt: f64, v: f64) -> f64 {
    let m = &*M;
    let d = m.kind(s);
    let w = WALLS.borrow();
    let mut want = 0.0f64;
    if d.h.get() < 4.0 && !w.drums.is_empty() {
        let (i, j) = (square((m.x.at(s) / 2.0).floor() as i32), square((m.z.at(s) / 2.0).floor() as i32));
        if i >= 0 && j >= 0 && i < WN && j < WN {
            let c = (i * WN + j) as usize;
            for &k in &w.items[w.start[c] as usize..w.start[c + 1] as usize] {
                let o = w.drums[k as usize];
                let (ex, ez) = (m.x.at(s) - o.x, m.z.at(s) - o.z);
                let r = o.r + d.r.get() * 0.8;
                let l2 = ex * ex + ez * ez;
                if l2 > r * r { continue }
                let mut l = l2.sqrt();
                if l == 0.0 { l = 0.01 }
                let h = o.top - height(m.x.at(s), m.z.at(s));
                let up = m.up.at(s);
                if h < 0.25 { continue }
                if up > h - 0.3 { want = want.max(h); continue }
                let into = -(ex * sin(m.yaw.at(s)) + ez * cos(m.yaw.at(s))) / l;
                if v > 0.3 && into > 0.35 && h < if d.h.get() > 2.0 { 0.6 } else { 1.5 } { want = want.max(h) }
                let k = (r - l).min(0.2 + dt * 2.0) / l;
                let side = if m.seed.at(s) < 0.5 { 1.0 } else { -1.0 };
                m.x.add(s, ex * k);
                m.z.add(s, ez * k);
                if h > 1.5 || d.h.get() > 2.0 { m.x.add(s, ez / l * side * dt * 1.6); m.z.add(s, -(ex / l * side * dt * 1.6)) } // too tall: feel the way round
            }
        }
    }
    let up = m.up.at(s);
    m.up.set(s, if want > up { want.min(up + dt * if want < 0.55 { 3.0 } else { 1.35 }) } else { want.max(up - dt * 3.6) });
    m.up.at(s)
}
/// What a bullet meets first: which wall, or -1, and how far.
pub fn ray_solid(o: [f64; 3], d: [f64; 3], max: f64) -> (i32, f64) {
    let (mut best, mut hit) = (max, -1);
    let f = d[0] * d[0] + d[2] * d[2];
    if f < 1e-4 { return (hit, best) }
    for (i, b) in WALLS.borrow().solid.iter().enumerate() {
        if b.r < 0.0 { continue }
        let (dx, dz) = (b.x - o[0], b.z - o[2]);
        let t = (dx * d[0] + dz * d[2]) / f;
        if t < 0.3 || t - b.r > best { continue }
        let (ex, ez) = (o[0] + d[0] * t - b.x, o[2] + d[2] * t - b.z);
        let e = ex * ex + ez * ez;
        if e > b.r * b.r { continue }
        let tt = (t - ((b.r * b.r - e) / f).sqrt()).max(0.2);
        if o[1] + d[1] * tt > b.top || tt >= best { continue }
        best = tt;
        hit = i as i32;
    }
    (hit, best)
}
/// Riders and men with a short detour take the gap in a wall. The rest climb.
pub fn gate(s: usize, tx: f64, tz: f64) -> Option<(f64, f64)> {
    let m = &*M;
    let d = m.kind(s);
    let far = if d.h.get() > 2.0 { 99.0 } else { 3.0 + 4.0 * m.seed.at(s) };
    if d.h.get() > 4.0 { return None }
    let (sx, sz) = (m.x.at(s), m.z.at(s));
    let near = |x: f64| (sx - x).abs() < far && (sx - x).abs() > 0.05;
    if wo().pass.get() != 0.0 {
        if (sz + 9.0) * (tz + 9.0) >= 0.0 || (sz + 9.0).abs() > 22.0 { return None }
        let x = clamp(sx, -5.6, -0.4);
        return near(x).then_some((x, if sz > -9.0 { -9.6 } else { -8.4 }));
    }
    if wo().redoubt.get() != 0.0 {
        let inside = |x: f64, z: f64| (x * 0.62) * (x * 0.62) + (z + 10.0) * (z + 10.0) < 462.0;
        if sz < 0.0 || tz < 0.0 || inside(sx, sz) == inside(tx, tz) || hyp(sx, sz - 11.0) > 34.0 { return None }
        let x = clamp(sx, -4.6, 4.6);
        return near(x).then_some((x, if inside(sx, sz) { 12.5 } else { 10.0 }));
    }
    if wo().gate.get() == 3.0 { // the two gates of landwall
        if (sz - 12.2) * (tz - 12.2) >= 0.0 || (sz - 12.2).abs() > 20.0 || sx.abs() > 50.0 { return None }
        let e = if sx < 0.0 { -17.0 } else { 17.0 };
        let x = clamp(sx, e - 2.2, e + 2.2);
        return near(x).then_some((x, if sz > 12.2 { 13.6 } else { 10.8 }));
    }
    None
}
