//! The men who serve the guns. Ported from crew.js. Each is a man like any other, with the number of his gun in `gc`;
//! while he serves it, his steps are decided here. CREW.enrol() on the page puts them on the field.
use crate::base::*;
use crate::event::{self as ev, tell};
use crate::fight::*;
use crate::land::height;
use crate::men::*;
use crate::near::near_foe;
use std::cell::RefCell;

/// The guns, each with the men who began with it.
static GUNS: One<RefCell<Vec<(usize, Vec<usize>)>>> = One(RefCell::new(Vec::new()));
pub fn clear() { GUNS.borrow_mut().clear() }
pub fn join() {
    let mut g: Vec<(usize, Vec<usize>)> = Vec::new();
    for q in 0..count() {
        let s = M.gc.at(q);
        if s < 0 { continue }
        match g.iter_mut().find(|g| g.0 == s as usize) { Some(g) => g.1.push(q), None => g.push((s as usize, vec![q])) }
    }
    g.sort_by_key(|g| g.0);
    *GUNS.borrow_mut() = g;
}
pub fn hands(s: usize) -> Option<Vec<usize>> { GUNS.borrow().iter().find(|g| g.0 == s).map(|g| g.1.clone()) }
/// How many still serve it. A gun without a crew of its own needs none.
pub fn serving(s: usize) -> usize { GUNS.borrow().iter().find(|g| g.0 == s).map_or(1, |g| g.1.iter().filter(|q| M.gc.at(**q) == s as i32).count()) }
/// Fewer hands load more slowly.
pub fn pace(s: usize) -> f64 { if M.cn.at(s) > 0.0 { (M.cn.at(s) / serving(s).max(1) as f64 * 0.5 + 0.5).min(2.6) } else { 1.0 } }
/// One man less. The last one leaves a silent gun.
pub fn lost(q: usize, you: bool) {
    let m = &*M;
    let s = m.gc.at(q);
    m.gc.set(q, NONE);
    if s < 0 { return }
    let s = s as usize;
    if !m.live(s) || serving(s) > 0 { return }
    m.hp.set(s, 0.0);
    kill(s, &Blow { you, ..Default::default() });
}

fn smooth(a: f64, b: f64, v: f64) -> f64 { let v = clamp((v - a) / (b - a), 0.0, 1.0); v * v * (3.0 - 2.0 * v) }
/// The guns themselves, once a step: they run back when they fire, and men put their shoulders to them.
pub fn step_guns() {
    let m = &*M;
    for (s, _) in GUNS.borrow().iter() {
        let s = *s;
        if m.done.on(s) || m.shotAt.at(s).is_nan() { continue }
        let q = now() - m.shotAt.at(s);
        if q > 6.0 && m.back.at(s) == 0.0 { continue }
        let bed = m.kind(s).bed.get() != 0.0;
        let far = if bed { 0.1 } else { 0.85 };
        let off = if q < 0.16 { far * q / 0.16 } else { far * (1.0 - smooth(if bed { 0.4 } else { 1.3 }, if bed { 1.2 } else { 3.6 }, q)) };
        m.back.set(s, if off > 0.002 { off } else { 0.0 });
        m.x.set(s, m.gx.at(s) - sin(m.yaw.at(s)) * m.back.at(s));
        m.z.set(s, m.gz.at(s) - cos(m.yaw.at(s)) * m.back.at(s));
        m.y.set(s, ground_at(s));
        m.pitch.set(s, if q < 0.5 { -0.05 * sin(q * 6.28) } else { 0.0 });
    }
}
/// Where a man should be now, in the gun's own ground.
struct Task { x: f64, z: f64, a: f64, duck: f64, hit: bool }
fn sign(v: f64) -> f64 { if v > 0.0 { 1.0 } else if v < 0.0 { -1.0 } else { 1.0 } }
fn task(s: usize, q: usize) -> Task {
    let (m, d) = (&*M, M.kind(s));
    let t = if m.shotAt.at(s).is_nan() { 4.0 } else { now() - m.shotAt.at(s) };
    let left = m.rcd.at(s);
    let c = t + left;
    let f = if c > 0.0 { t / c } else { 0.0 };
    let sg = sign(m.px.at(q));
    let (big, breech, bed, mz) = (d.big.get() != 0.0, d.breech.get() != 0.0, d.bed.get() != 0.0, d.mz.get());
    let mut w = Task { x: m.px.at(q), z: m.pz.at(q), a: m.pa.at(q), duck: 0.0, hit: false };
    let clear = left < 1.9 || t < 0.9;
    let strokes = f > 0.12 && f < 0.34 || f > 0.52 && f < 0.86;
    match m.role.at(q) {
        RAMS => {
            if big { return w }
            if clear { w.x = sg * 1.5; w.z = 0.35; w.a = 0.0; w.duck = if left < 0.8 || t < 0.5 { 0.5 } else { 0.1 } }
            else if breech { w.x = sg * 1.02; w.z = -1.75; w.a = -sg * 0.55; w.hit = strokes } // loaded from behind
            else { w.x = sg * 0.62; w.z = mz + 1.25; w.a = PI + sg * 0.28; w.hit = strokes }
        }
        LIGHTS => {
            if left < 1.1 || t < 0.35 { w.x = -1.0; w.z = if big { -4.2 } else { -0.35 }; w.a = PI * 0.5; w.hit = left < 0.55 }
            else if t < 3.6 && !big && !bed { w.x = -1.15; w.z = 0.0; w.a = 0.0; w.hit = t > 1.2 } // to the wheel
        }
        HANDS => {
            if t < 3.6 && t > 0.9 && !big && !bed { w.x = 1.15; w.z = 0.0; w.a = 0.0; w.hit = t > 1.2 }
            else if !clear && f > 0.3 && f < 0.5 { w.x = sg * if breech { 1.02 } else { 0.85 }; w.z = if breech { -1.0 } else { mz + 0.5 }; w.a = -sg * if breech { 2.2 } else { 1.9 }; w.duck = 0.12 }
            else if !clear && f < 0.75 { w.x = sg * 1.5; w.z = -2.3; w.a = 2.6; w.duck = if f > 0.5 { 0.34 } else { 0.0 } }
            else { w.duck = if left < 0.9 || t < 0.4 { 0.6 } else { 0.3 } }
        }
        _ => w.duck = if left < 0.9 || t < 0.4 { 0.6 } else { 0.12 },
    }
    w
}
pub const RAMS: u8 = 1;
pub const LIGHTS: u8 = 2;
pub const HANDS: u8 = 3;
pub const ROLES: &str = "-,r,l,h,w";

pub fn step(q: usize, dt: f64) {
    let m = &*M;
    let s = m.gc.at(q) as usize;
    let side = m.side.at(q) as usize;
    m.cd.add(q, -dt);
    m.th.add(q, -dt);
    m.flinch.set(q, (m.flinch.at(q) - dt * 1.3).max(0.0));
    if m.th.at(q) < 0.0 {
        m.th.set(q, rng(0.45, 0.7));
        m.nv.set(q, clamp(m.nv.at(q) + 0.075 * m.disc.at(q) * (0.5 + 0.5 * wo().mor(side)), 0.0, 1.0));
        let e = near_foe(q, 2);
        m.td.set(q, if e >= 0 { hyp(m.x.at(e as usize) - m.x.at(q), m.z.at(e as usize) - m.z.at(q)) } else { 99.0 });
        if e >= 0 && m.td.at(q) < 3.0 { m.nv.add(q, -0.3) }
        if wo().broke(side) || m.nv.at(q) < 0.13 {
            m.st.set(q, FLEE);
            m.fh.set(q, m.hd.at(q) + PI + rng(-0.5, 0.5));
            m.g.set(q, NONE);
            crate::man::bolted(q, None);
            if side != 0 { tell(ev::FLED, q as f64, &[]) }
            lost(q, false);
            return;
        }
        m.st.set(q, if m.nv.at(q) < 0.32 { COWER } else { STAND });
    }
    let (sx, sz, sy) = (m.x.at(s), m.z.at(s), m.yaw.at(s));
    let (c, n) = (cos(sy), sin(sy));
    let w = task(s, q);
    let (tx, tz) = (sx + c * w.x + n * w.z, sz - n * w.x + c * w.z);
    let (ex, ez) = (tx - m.x.at(q), tz - m.z.at(q));
    let l = hyp(ex, ez);
    let (mut v, mut face) = (0.0, sy + w.a);
    if m.st.at(q) == STAND && m.flinch.at(q) < 0.45 && l > 0.12 {
        v = (if l > 1.2 { 2.7f64 } else { 1.5 }).min(l * 3.2);
        // not through the barrel
        let (mut mx, mut mz) = (ex / l, ez / l);
        let (gx, gz) = (m.x.at(q) - sx, m.z.at(q) - sz);
        let (a, b) = (gx * n + gz * c, gx * c - gz * n);
        if a.abs() < 2.3 && b.abs() < 1.0 && m.kind(s).bed.get() == 0.0 { let k = (1.0 - b.abs()) * 1.6 * sign(b); mx += c * k; mz -= n * k }
        let mut o = hyp(mx, mz);
        if o == 0.0 { o = 1.0 }
        m.x.add(q, mx / o * v * dt);
        m.z.add(q, mz / o * v * dt);
        if l > 0.5 { face = atan2(mx, mz) }
    }
    let there = l < 0.5 && v < 1.0;
    m.yaw.add(q, clamp(turn_by(face, m.yaw.at(q)), -dt * 6.0, dt * 6.0));
    m.sp.ease(q, v, 1.0 - exp(-dt * 7.0));
    m.gv.set(q, m.sp.at(q));
    slide(q, dt);
    m.y.set(q, height(m.x.at(q), m.z.at(q)));
    m.ph.add(q, dt * 6.2832 * crate::man::rate(m.sp.at(q), false, m.seed.at(q)) / m.sc.at(q));
    m.stride.ease(q, (m.sp.at(q) * 0.27).min(1.15), 0.15);
    if w.hit && there && m.st.at(q) == STAND && !(now() - m.hitAt.at(q) < 1.25) { m.hitAt.set(q, now()) }
    let cower = m.st.at(q) == COWER;
    let cr = if cower { 0.95 } else { (if m.dk.at(q) > now() { 0.82f64 } else { 0.0 }).max(if there { w.duck } else { 0.0 }).max(m.flinch.at(q) * 0.6) };
    m.cr.ease(q, cr, 1.0 - exp(-dt * 8.0));
    m.fear.ease(q, if cower { 1.0 } else { 0.0 }, 1.0 - exp(-dt * 6.0));
    m.atk.set(q, (m.atk.at(q) - dt * 3.2).max(0.0));
}
