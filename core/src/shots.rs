//! Arrows, musket balls and round shot in the air, and the rounds you fire that fall.
use crate::base::*;
use crate::cover;
use crate::event::{self as ev, tell};
use crate::fight::*;
use crate::land::height;
use crate::men::*;
use crate::near::nearest;
use std::cell::RefCell;

#[derive(Clone, Copy)]
struct Shot { k: f64, m: f64, side: u8, p: [f64; 3], v: [f64; 3], g: f64, l: f64, t0: f64, stuck: bool, you: bool }
static AIR: One<RefCell<Vec<Shot>>> = One(RefCell::new(Vec::new()));
pub fn flying() -> usize { AIR.borrow().len() }
pub fn clear() { AIR.borrow_mut().clear() }
pub const DRAWN: usize = 700;
static MATS: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));

/// A shot aimed at a man or at you, with its error, from `up` above his feet.
pub fn loose(s: usize, t: i32, dd: f64, up: f64) {
    let (m, w) = (&*M, wo());
    let k = m.kind(s).rng.get();
    let you = t == YOU;
    let (tx, ty, tz) = if you { (w.px.get(), w.py.get() + if w.apache.get() != 0.0 { 0.0 } else { 1.0 }, w.pz.get()) } else { let t = t as usize; (m.x.at(t), m.y.at(t) + 1.0, m.z.at(t)) };
    let sy = m.y.at(s) + up;
    let g = if k == BALL { 2.0 } else { 9.8 };
    let vel = if k == BALL { 115.0 } else if k == SHELL { 70.0 } else { 38.0 };
    let time = (hyp(dd, ty - sy) / vel).max(0.15);
    let er = dd * if k == SHELL { 0.05 } else if k == BALL { 0.045 } else { 0.04 };
    let ax = tx + rng(-er, er);
    let az = tz + rng(-er, er);
    if flying() > 650 { return }
    let out = if k == SHELL { 1.6 } else { 1.3 };
    let sx = m.x.at(s) + sin(m.yaw.at(s)) * out;
    let sz = m.z.at(s) + cos(m.yaw.at(s)) * out;
    let yours = you || chance() < 0.3; // most of what flies past you is meant for others and does you no harm
    let v = [(ax - sx) / time, (ty + rng(-0.5, 0.5) - sy) / time + g * time / 2.0, (az - sz) / time];
    AIR.borrow_mut().push(Shot { k, m: m.kind(s).throws.get(), side: m.side.at(s), p: [sx, sy, sz], v, g, l: time + 3.0, t0: time, stuck: false, you: yours });
    m.shotAt.set(s, now());
    m.atk.set(s, 0.0);
    let e = m.away(s, w.px.get(), w.pz.get());
    let heard = if k == ARROW { e < 50.0 && chance() < 0.2 } else { k == BALL && loud(e) };
    if k != ARROW || heard { tell(ev::LOOSE, s as f64, &[k, sx, sy, sz, heard as u8 as f64]) }
}

pub fn step(dt: f64) {
    let (m, w) = (&*M, wo());
    let n = |v: [f64; 3]| (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
    let (apache, tank) = (w.apache.get() != 0.0, w.tank.get() != 0.0);
    let mut i = flying();
    while i > 0 {
        i -= 1;
        let mut a = AIR.borrow()[i];
        if a.stuck { a.l -= dt; if a.l < 0.0 { AIR.borrow_mut().remove(i); } else { AIR.borrow_mut()[i].l = a.l } continue }
        a.v[1] -= a.g * dt;
        let o = a.p;
        for c in 0..3 { a.p[c] += a.v[c] * dt }
        a.l -= dt;
        let mut dead = a.l < 0.0;
        let mut wall = false;
        let t = cover::hit(o[0], o[1], o[2], a.p[0], a.p[1], a.p[2], 0.0, 0.0);
        if t >= 0.0 { let k = (t - 0.25).max(0.0) / hyp(a.p[0] - o[0], a.p[2] - o[2]); for c in 0..3 { a.p[c] = o[c] + (a.p[c] - o[c]) * k } wall = true }
        let g = height(a.p[0], a.p[2]);
        if wall && a.p[1] < g + 0.35 { a.p[1] = g - 0.01; wall = false }
        let [x, y, z] = a.p;
        if a.side != 0 && a.you && w.alive.get() != 0.0 {
            let r = if apache || tank { 2.6 } else { 0.55 + dt * hyp(a.v[0], a.v[2]) * 0.3 };
            let py = w.py.get() + if apache { 0.0 } else { 1.0 };
            if n([x - w.px.get(), y - py, z - w.pz.get()]) < r && (w.eye.get() == 0.0 || cover::hit(x, y, z, w.px.get(), clamp(y, w.py.get() + 0.2, w.py.get() + 1.7), w.pz.get(), 0.0, 0.3) < 0.0) {
                dead = true;
                if a.k == SHELL { burst(x, y, z, 4.0, 1.0, 0) }
                else { hit_you(if a.k == BALL { 13.0 * w.ball.get() * if w.shot.get() < 1.0 { w.shot.get() } else { 1.0 } } else { 8.0 * w.shot.get() }, x, z, -1.0, w.shot.get() < 0.5) }
            }
        }
        if !dead && y < g + 1.7 {
            if a.k != SHELL {
                let mut s = nearest(x, z, 0.75 + dt * hyp(a.v[0], a.v[2]) * 0.25, 1 - a.side);
                if s < 0 && a.l < 3.0 + a.t0 * 0.3 && w.ff.get() != 0.0 { s = nearest(x, z, 0.45, a.side) }
                if s >= 0 { let q = s as usize; if y > m.y.at(q) + cover::tall(q) + 0.1 || cover::hit(x, y, z, m.x.at(q), y, m.z.at(q), 0.0, 0.3) >= 0.0 { s = NONE } }
                if s >= 0 { let s = s as usize; dead = true; if chance() > 0.45 + m.kind(s).def.get() * 0.6 { hurt(s, 1.0, &Blow::from(atan2(a.v[0], a.v[2]))); } }
            }
            if y < g {
                if a.k == SHELL { burst(x, g + 0.3, z, 3.0, 1.0, 1 - a.side) }
                else if a.k == ARROW && a.m != 2.0 { a.p[1] = g + 0.25; a.stuck = true; a.l = 14.0; AIR.borrow_mut()[i] = a; continue }
                else { tell(ev::SPLASH, -1.0, &[x, g + 0.1, z]) }
                dead = true;
            }
        }
        if wall && !dead {
            dead = true;
            if a.k == SHELL { burst(x, y + 0.2, z, 3.0, 1.0, 1 - a.side) }
            else { tell(ev::CHIP, -1.0, &[x, y, z]); if a.k == ARROW && a.m != 2.0 { a.stuck = true; a.l = 14.0; AIR.borrow_mut()[i] = a; continue } }
        }
        if dead { AIR.borrow_mut().remove(i); } else { AIR.borrow_mut()[i] = a }
    }
}
/// A whole explosion of a soldier's shell: the fallen thrown about, the living struck, fear, and word to the page so that it is seen and heard.
pub fn burst(x: f64, y: f64, z: f64, r: f64, pow: f64, side: u8) {
    tell(ev::PUSH, -1.0, &[x, y, z, r, 0.0]);
    let n = blast(x, y, z, r, pow, side, false, false);
    shock(x, z, r * 6.0 + 12.0, 0.95, 1, 2);
    tell(ev::LOOK, n as f64, &[x, y, z, r, 0.0, side as f64, 1.0]);
}

/// Instance matrices for everything in the air or stuck in the ground. Returns how many.
pub fn draw() -> (usize, *const f32) {
    let mut o = MATS.borrow_mut();
    o.clear();
    for a in AIR.borrow().iter().take(DRAWN) {
        let l = (a.v[0] * a.v[0] + a.v[1] * a.v[1] + a.v[2] * a.v[2]).sqrt();
        let l = if l == 0.0 { 1.0 } else { l };
        let d = a.v.map(|c| c / l);
        // a javelin is as long as a man, a sling stone as big as an egg
        let (k, kz) = if a.m == 1.0 { (1.3, 1.75) } else if a.m == 2.0 { (2.2, 0.07) } else if a.k == BALL { (1.6, 1.6) } else if a.k == SHELL { (6.0, 0.3) } else { (1.15, 1.15) };
        // turns the z axis onto d
        let (mut q, mut w) = ([-d[1], d[0], 0.0], 1.0 + d[2]);
        if w < 1e-9 { q = [0.0, 1.0, 0.0]; w = 0.0 }
        let e = (q[0] * q[0] + q[1] * q[1] + w * w).sqrt();
        let (x, y, w) = (q[0] / e, q[1] / e, w / e);
        let c = [[1.0 - 2.0 * y * y, 2.0 * x * y, -2.0 * w * y], [2.0 * x * y, 1.0 - 2.0 * x * x, 2.0 * w * x], [2.0 * w * y, -2.0 * w * x, 1.0 - 2.0 * (x * x + y * y)]];
        for (c, k) in c.iter().zip([k, k, kz]) { o.extend(c.iter().map(|v| (v * k) as f32)); o.push(0.0) }
        o.extend(a.p.iter().map(|v| *v as f32));
        o.push(1.0);
    }
    (o.len() / 16, o.as_ptr())
}

/// Carries one of your falling rounds on by `dt` in short steps: position, speed, and what it can hit. Speed already has this step's pull in it.
/// Answers true when it strikes the ground or a man of the other side.
pub fn carry(p: &mut [f64; 3], v: [f64; 3], dt: f64, side: u8) -> bool {
    let m = &*M;
    let st = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt() * dt;
    let n = (st / 1.2).ceil();
    for _ in 0..n as usize {
        for c in 0..3 { p[c] += v[c] * (dt / n) }
        let g = height(p[0], p[2]);
        if p[1] < g + 0.1 { p[1] = g + 0.2; return true }
        if p[1] < g + 4.5 {
            if p[1] < g + 2.2 && nearest(p[0], p[2], 0.9, side) >= 0 { return true }
            let mut hit = false;
            crate::near::within(p[0], p[2], 1.9, |e| if m.kind(e).h.get() > 4.0 && m.side.at(e) == side && m.live(e) && m.away(e, p[0], p[2]) < 1.9 { hit = true });
            if hit { return true }
        }
    }
    false
}
