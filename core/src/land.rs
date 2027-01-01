//! The ground, and the walls, baskets and rocks on it.
use crate::base::*;
use crate::men::*;
use std::cell::{Cell, RefCell};

/* ---------- how high the ground is ---------- */
// The formulas of H() in world.js, number for number. A land this file does not know is sampled from the page's own H()
// into a grid of one metre squares when the battle loads (see `bake`), so a new land needs no change here.
pub const KINDS: &str = "plain,pass,hill,woods,redoubt";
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
    let (pass, hill, woods, redoubt) = (k == 1, k == 2, k == 3, k == 4);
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
/// Past this line a man has left the battle.
#[inline] pub fn off_field(x: f64, z: f64) -> bool { if wo().pass.get() != 0.0 { z.abs() > 256.0 } else { x * x + z * z > 248.0 * 248.0 } }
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
/// Rows of x, z, r, top: what men bump into and climb, in the order of layObstacles() in ranks.js.
pub fn set_walls(v: &[f64]) {
    let mut w = WALLS.borrow_mut();
    w.drums = v.chunks_exact(4).map(|c| Drum { x: c[0], z: c[1], r: c[2], top: c[3] }).collect();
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
/// Rows of x, z, r, top: what stops a bullet, in the order of T.solid.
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
                let k = (r - l) / l;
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
        let x = clamp(sx, 0.4, 5.6);
        return near(x).then_some((x, if sz > -9.0 { -9.6 } else { -8.4 }));
    }
    if wo().redoubt.get() != 0.0 {
        let inside = |x: f64, z: f64| (x * 0.62) * (x * 0.62) + (z + 10.0) * (z + 10.0) < 462.0;
        if sz < 0.0 || tz < 0.0 || inside(sx, sz) == inside(tx, tz) || hyp(sx, sz - 11.0) > 34.0 { return None }
        let x = clamp(sx, -4.6, 4.6);
        return near(x).then_some((x, if inside(sx, sz) { 12.5 } else { 10.0 }));
    }
    None
}
