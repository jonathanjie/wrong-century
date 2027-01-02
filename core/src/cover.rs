//! Cover: what a ball, an arrow or a shell meets on its way. Ported from cover.js.
//! The field in squares of half a metre, each holding how high something solid reaches there. Walls come from `set_walls`, the ground from `height`.
use crate::base::*;
use crate::land::{height, Drum};
use crate::men::*;
use std::cell::Cell;

const N: i32 = 800;
static TOPS: One<[Cell<f32>; (N * N) as usize]> = One([const { Cell::new(0.0) }; (N * N) as usize]);
/// Which squares are filled in, by the number of the battle that filled them, so that a new battle need not clear the field.
static KNOWN: One<[Cell<u8>; (N * N) as usize]> = One([const { Cell::new(0) }; (N * N) as usize]);
static AGE: One<Cell<u8>> = One(Cell::new(1));
/// Math.floor for numbers that fit an i32, without a call.
#[inline(always)] fn floor(v: f64) -> i32 { let i = v as i32; if (i as f64) > v { i - 1 } else { i } }
#[inline(always)] fn cell(v: f64) -> i32 { floor(v / 0.5) + N / 2 }
#[inline(always)] fn mid(i: i32) -> f64 { ((i - N / 2) as f64 + 0.5) * 0.5 }
pub fn clear() { if AGE.get() == 255 { for k in KNOWN.iter() { k.set(0) } AGE.set(0) } AGE.set(AGE.get() + 1) }
/// How high it is solid here.
#[inline(always)] pub fn top(x: f64, z: f64) -> f64 {
    let (i, j) = (cell(x), cell(z));
    if i < 0 || j < 0 || i >= N || j >= N { return -1e9 }
    let k = (j * N + i) as usize;
    if KNOWN[k].get() != AGE.get() { learn(k, i, j) }
    TOPS[k].get() as f64
}
#[cold] fn learn(k: usize, i: i32, j: i32) { TOPS[k].set((height(mid(i), mid(j)) - 0.08) as f32); KNOWN[k].set(AGE.get()) }
pub fn wall(d: &Drum) {
    let e = d.r + 0.3;
    for j in cell(d.z - e)..=cell(d.z + e) { for i in cell(d.x - e)..=cell(d.x + e) {
        if i < 0 || j < 0 || i >= N || j >= N { continue }
        let (x, z) = (mid(i), mid(j));
        if (x - d.x) * (x - d.x) + (z - d.z) * (z - d.z) > e * e { continue }
        if d.top > top(x, z) { TOPS[(j * N + i) as usize].set(d.top as f32) }
    } }
}
/// How far along the way from one point to another something is struck, or -1. Leaves out the first `a` and the last `b` metres.
pub fn hit(x0: f64, y0: f64, z0: f64, x1: f64, y1: f64, z1: f64, a: f64, b: f64) -> f64 {
    let (dx, dy, dz) = (x1 - x0, y1 - y0, z1 - z0);
    let l = hyp(dx, dz);
    if l < a + b || l < 0.01 { return -1.0 }
    let (mut t, e) = (a, l - b);
    while t <= e { let k = t / l; if top(x0 + dx * k, z0 + dz * k) > y0 + dy * k { return t } t += 0.45 }
    -1.0
}
/// May he shoot? How high he holds his weapon over what is in front of him, or 0 if all he would hit is the wall before his nose.
pub fn nose(s: usize, tx: f64, tz: f64, dd: f64, ty: f64) -> f64 {
    let m = &*M;
    let d = m.kind(s);
    let k = d.rng.get();
    let vel = if k == BALL { 115.0 } else if k == SHELL { 70.0 } else { 38.0 };
    let g = if k == BALL { 2.0 } else { 9.8 } / vel / vel / 2.0;
    let e = (dd - 3.0).min(if k == ARROW { 24.0 } else { 8.0 });
    let (sx, sy, sz) = (m.x.at(s), m.y.at(s), m.z.at(s));
    let (ux, uz) = ((tx - sx) / dd, (tz - sz) / dd);
    for r in [1.45, 1.6, 1.78] {
        let y = sy + r;
        let p = (ty - y) / dd + g * dd;
        let (mut free, mut t) = (true, 0.6);
        while t < e { if top(sx + ux * t, sz + uz * t) > y + p * t - g * t * t { free = false; break } t += 0.45 }
        if free { return r }
        if d.gun.get() != 0.0 { break }
    }
    0.0
}
/// How much of a man shows when he crouches, or has thrown himself down.
#[inline(always)] pub fn shows(s: usize) -> f64 { let m = &*M; if m.cr.at(s) > 0.5 { if m.dk.at(s) > now() { 0.56 } else { 0.72 } } else { 1.0 } }
/// How high a target reaches: a man, or you.
pub fn tall(q: usize) -> f64 { M.kind(q).h.get() * shows(q) }
pub fn your_height() -> f64 { if wo().eye.get() != 0.0 { 1.7 } else { 2.4 } }
/// A part of a man or of you that a shot from a distance is aimed at, and whether it gets there.
pub fn open(s: usize, q: i32) -> bool {
    let (m, w) = (&*M, wo());
    let (x, y, z, h) = if q == YOU { (w.px.get(), w.py.get(), w.pz.get(), your_height()) } else { let q = q as usize; (m.x.at(q), m.y.at(q), m.z.at(q), tall(q)) };
    hit(m.x.at(s), m.y.at(s) + 1.6, m.z.at(s), x, y + rng(0.2, 0.95) * h, z, 1.0, 0.45) < 0.0
}
/// Is there something to get down behind, towards the enemy?
pub fn behind(s: usize) -> bool {
    let m = &*M;
    let (a, b) = (sin(m.yaw.at(s)), cos(m.yaw.at(s)));
    for r in [0.8, 1.4, 2.0, 2.7] { let h = top(m.x.at(s) + a * r, m.z.at(s) + b * r) - m.y.at(s); if h > 0.5 { return h < 1.7 } }
    false
}
/// A wall between two men who would strike each other.
pub fn walled(s: usize, q: usize) -> bool { let m = &*M; hit(m.x.at(s), m.y.at(s) + 1.4, m.z.at(s), m.x.at(q), m.y.at(q) + 1.4, m.z.at(q), 0.3, 0.3) >= 0.0 }
/// Behind a wall men load, and wait, on their knees.
pub fn lowers(s: usize) -> f64 {
    let m = &*M;
    if !m.cov.on(s) || m.std.on(s) { 0.0 } else if m.kind(s).rng.get() != 0.0 { if m.rcd.at(s) > 1.3 && !(now() - m.shotAt.at(s) < 0.8) { 0.56 } else { 0.0 } } else { 0.6 }
}
