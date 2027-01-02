//! Companies: where they stand, whom they go for, when they charge, draw breath, waver and run. Ported from army.js.
use crate::base::*;
use crate::event::{self as ev, tell};
use crate::fight::*;
use crate::land::span;
use crate::men::*;
use crate::near::{census, map_fallen};
use std::cell::{Cell, RefCell};
use std::rc::Rc;

/// The men of each company: everyone who began in it, and its files from left to right, front man first.
#[derive(Default)]
pub struct Roll { pub all: Vec<u32>, pub files: Vec<Vec<u32>> }
static ROLLS: One<RefCell<Vec<Roll>>> = One(RefCell::new(Vec::new()));
static HOT: One<RefCell<Option<[Rc<Vec<usize>>; 2]>>> = One(RefCell::new(None));

pub fn companies() -> usize { ROLLS.borrow().len() }
pub fn clear() { ROLLS.borrow_mut().clear(); *HOT.borrow_mut() = None }
/// Adds a company of men already in the columns, in order, laid out in `cols` files. Its numbers are filled in by the page.
pub fn add(all: &[u32], cols: usize) -> usize {
    let mut files = vec![Vec::new(); cols];
    for (i, s) in all.iter().enumerate() { files[i % cols].push(*s) }
    let mut r = ROLLS.borrow_mut();
    let g = r.len();
    COS[g].cols.set(cols as f64);
    r.push(Roll { all: all.to_vec(), files });
    g
}
pub fn man_at(g: i32, c: usize, r: usize) -> i32 {
    let l = ROLLS.borrow();
    let Some(f) = l.get(g as usize).map(|r| &r.files).filter(|f| !f.is_empty()) else { return NONE };
    f[c.min(f.len() - 1)].get(r).map_or(NONE, |s| *s as i32)
}
fn all(g: usize) -> Vec<u32> { ROLLS.borrow()[g].all.clone() }
pub fn sort_sides() {
    let side = |k: f64| Rc::new((0..companies()).filter(|g| COS[*g].side.get() == k && COS[*g].on.get() != 0.0).collect::<Vec<_>>());
    *HOT.borrow_mut() = Some([side(0.0), side(1.0)]);
}
/// The companies of a side still in order.
fn hot(k: usize) -> Rc<Vec<usize>> { if HOT.borrow().is_none() { sort_sides() } HOT.borrow().as_ref().unwrap()[k].clone() }

pub fn measure(g: usize) { let c = &COS[g]; c.hw.set((c.cols.get() - 1.0) / 2.0 * c.cg.get() + 0.5); c.dep.set((c.left.get() / c.cols.get() - 1.0).max(0.0) * c.rg.get() + 0.5) }
/// How far a point is from a company's ground.
fn box_gap(f: &Company, x: f64, z: f64) -> f64 {
    let (fx, fz) = (sin(f.hd.get()), cos(f.hd.get()));
    let (ex, ez) = (x - f.x.get(), z - f.z.get());
    let a = ex * fx + ez * fz;
    let b = (ex * fz - ez * fx).abs() - f.hw.get();
    let c = if a > 0.0 { a } else { -f.dep.get() - a };
    hyp(b.max(0.0), c.max(0.0))
}
fn about_turn(g: usize) {
    let (c, m) = (&COS[g], &*M);
    let k = ((c.left.get() / c.cols.get()).ceil() - 1.0) * c.rg.get();
    c.x.set(c.x.get() - sin(c.hd.get()) * k);
    c.z.set(c.z.get() - cos(c.hd.get()) * k);
    c.hd.set(c.hd.get() + PI);
    let f = &mut ROLLS.borrow_mut()[g].files;
    for l in f.iter_mut() { l.reverse(); for (i, s) in l.iter().enumerate() { m.row.set(*s as usize, i as i32); m.hd.set(*s as usize, c.hd.get()) } }
    f.reverse();
    for (i, l) in f.iter().enumerate() { for s in l { m.col.set(*s as usize, i as i32) } }
}

/// Files close up from behind when a man falls, and the line draws in as it thins.
fn close_up(g: usize) -> usize {
    let (c, m) = (&COS[g], &*M);
    let (mut n, mut lost, mut nv) = (0, 0, 0.0);
    let r = &mut ROLLS.borrow_mut()[g];
    let f = &mut r.files;
    for l in f.iter_mut() { l.retain(|s| { let ok = m.in_rank(*s as usize); if !ok { m.row.set(*s as usize, -1) } ok }); n += l.len() }
    let mut back = None;
    for &s in &r.all {
        let i = s as usize;
        if m.st.at(i) == FLEE { lost += 1 } else if m.row.at(i) >= 0 { nv += m.nv.at(i) } else if back.is_none() && m.in_rank(i) && !m.veerOn.on(i) { back = Some(s) }
    }
    // the longest and the shortest file
    let ends = |f: &Vec<Vec<u32>>| { let (mut long, mut short) = (0, 0); for (i, l) in f.iter().enumerate() { if l.len() > f[long].len() { long = i } if l.len() < f[short].len() { short = i } } (long, short) };
    if let Some(s) = back { let e = ends(f); f[e.1].push(s); nv += m.nv.at(s as usize); n += 1 }
    for _ in 0..4 { let (l, s) = ends(f); if f[l].len() - f[s].len() < 2 { break } let e = f[l].pop().unwrap(); f[s].push(e) }
    if (n as f64) / (f.len() as f64) < 1.7 && f.len() > 7 && c.near.get() > 8.0 { for s in f.pop().unwrap() { let e = ends(f); f[e.1].push(s) } }
    for (k, l) in f.iter().enumerate() { for (i, s) in l.iter().enumerate() { m.row.set(*s as usize, i as i32); m.col.set(*s as usize, k as i32) } }
    c.cols.set(f.len() as f64);
    c.left.set(n as f64);
    c.lost.set(lost as f64);
    c.run.set(lost as f64 / c.n.get());
    c.nv.set(if n > 0 { nv / n as f64 } else { 0.0 });
    measure(g);
    n
}

fn add_to(c: &Cell<f64>, v: f64) { c.set(c.get() + v) }
fn foe(g: usize) -> Option<&'static Company> { let f = COS[g].foe.get(); (f >= 0.0).then(|| &COS[f as usize]) }

/// What a company does next, four times a second.
fn command(g: usize, dt: f64) {
    let (c, m, w) = (&COS[g], &*M, wo());
    let side = c.side.get() as usize;
    let foes = hot(1 - side);
    let n = close_up(g);
    if n < 5 || w.broke(side) { disband(g); return }
    let d = &KINDS[c.kind.get() as usize];
    let (mut fx, mut fz) = (sin(c.hd.get()), cos(c.hd.get()));
    let (rx, rz) = (fz, -fx);
    let (shoots, ride) = (d.rng.get() != 0.0, c.ride.get() != 0.0);
    let (cx, cz) = (c.x.get() - fx * c.dep.get() / 2.0, c.z.get() - fz * c.dep.get() / 2.0);
    c.scare.set((c.scare.get() - dt * 0.02).max(0.0));
    c.elan.set((c.elan.get() - dt).max(0.0));
    c.bl.set(c.bl.get() * 0.8);
    c.rest.set((c.rest.get() - dt).max(0.0));
    // whom to go for: the nearest, unless others are already on him
    let (mut best, mut bc, mut near, mut behind) = (-1.0, 1e9, 150.0f64, None::<f64>);
    for &k in foes.iter() {
        let f = &COS[k];
        let mine = c.foe.get() == k as f64;
        let l = clamp((f.x.get() - c.x.get()) * rx + (f.z.get() - c.z.get()) * rz, -c.hw.get(), c.hw.get());
        let e = box_gap(f, c.x.get() + rx * l, c.z.get() + rz * l).min(box_gap(f, c.x.get(), c.z.get()));
        let mut cost = e + (f.on2.get() - if mine { 1.0 } else { 0.0 }) * 20.0 - if mine { 14.0 } else { 0.0 } + if shoots { 0.0 } else { ((f.x.get() - c.x.get()) * rx + (f.z.get() - c.z.get()) * rz).abs() * 0.25 };
        if c.elan.get() > 0.0 { cost += f.nerve.get() * 30.0 }
        if e < near { near = e }
        let a = (f.x.get() - cx) * fx + (f.z.get() - cz) * fz;
        if a < -c.dep.get() / 2.0 && e < 45.0 && behind.is_none_or(|b| e < b) { behind = Some(e) }
        if cost < bc { bc = cost; best = k as f64 }
    }
    let other = best != c.foe.get();
    if other { add_to(&c.sw, dt) }
    if other && c.sw.get() > 0.9 || foe(g).is_none_or(|f| f.on.get() == 0.0) {
        if let Some(f) = foe(g) { add_to(&f.on2, -1.0) }
        c.foe.set(best);
        if let Some(f) = foe(g) { add_to(&f.on2, 1.0) }
        c.sw.set(0.0);
    }
    c.bx.set(0.0);
    c.bz.set(0.0);
    c.home.set(0.0);
    let q = foe(g);
    let (mut eng, mut lag, mut ms, mut pr, mut fd) = (0, 0.0, 0, 0.0, 99.0);
    for l in &ROLLS.borrow()[g].files {
        let Some(&s) = l.first() else { continue };
        let s = s as usize;
        ms += 1;
        let td = m.td.at(s);
        if td < fd { fd = td }
        if td < m.kind(s).reach.get() + 1.1 { eng += 1 }
        let p = (m.x.at(s) - c.x.get()) * fx + (m.z.at(s) - c.z.get()) * fz;
        pr += p;
        lag += (-p).max(0.0);
    }
    let mf = if ms > 0 { ms as f64 } else { 1.0 };
    lag /= mf;
    pr /= mf;
    near = near.min(fd);
    c.near.set(near);
    let was = c.con.get() != 0.0;
    let con = eng as f64 > (ms as f64 * 0.07).max(1.0);
    c.con.set(con as u8 as f64);
    c.inC.set(if con { c.inC.get() + dt } else { (c.inC.get() - dt * 0.33).max(0.0) });
    let wave = c.w.get();
    if c.free.get() == 0.0 && (wave < 0.0 || WAVE_DONE[wave as usize].get() != 0 || near < 17.0 || (n as f64) < c.n.get() * 0.93 || c.nv.get() < 0.6) { c.free.set(1.0) }
    // orders
    let hold = wave >= 0.0 && c.whold.get() != 0.0 && !(c.wtill.get() < now()) && near > 15.0;
    let free = c.free.get() != 0.0;
    let advance = w.advance.get() != 0.0;
    let mut v = 0.0f64;
    let paused = c.pause.get() > 0.0;
    let mut go = if paused && near > 20.0 { false } else if side != 0 { free && !hold && q.is_some() } else {
        q.is_some() && (advance && now() > c.t0.get() && c.res.get() == 0.0 || w.charge(side) || c.elan.get() > 0.0 && c.back.get() == 0.0 || advance && free && near < 60.0 || near < if w.land.get() != 0.0 { 2.0 } else { 9.0 }) }; // men behind a wall stay behind it
    if side == 0 {
        let e = hyp(c.x.get() - c.hx.get(), c.z.get() - c.hz.get());
        if e > 32.0 { c.back.set(1.0) } else if e < 12.0 || near < 12.0 { c.back.set(0.0) } // far enough after a beaten enemy, it goes all the way back
        if go || near < 24.0 { c.idle.set(0.0) } else { add_to(&c.idle, dt) }
    }
    c.go.set(go as u8 as f64);
    if side != 0 && q.is_none() && !paused { go = true; c.go.set(1.0) }
    if c.away.get() > 0.0 { // horsemen ride off to charge again
        add_to(&c.away, -dt);
        v = d.spd.get() * 0.85;
        if c.away.get() <= 0.0 { about_turn(g); c.rest.set(rng(1.5, 3.0)); c.inC.set(0.0) }
    } else if go || q.is_some() && near < if side != 0 { 45.0 } else if c.res.get() == 1.0 { 16.0 } else { 24.0 } {
        let (mut tx, mut tz);
        if let Some(q) = q {
            let (qx, qz) = (cos(q.hd.get()), -sin(q.hd.get()));
            let l = clamp((c.x.get() - q.x.get()) * qx + (c.z.get() - q.z.get()) * qz, -q.hw.get() * 0.7, q.hw.get() * 0.7);
            tx = q.x.get() + qx * l;
            tz = q.z.get() + qz * l;
            if box_gap(q, c.x.get(), c.z.get()) > 45.0 { tx = q.x.get() - sin(q.hd.get()) * q.dep.get() / 2.0 + qx * l; tz = q.z.get() - cos(q.hd.get()) * q.dep.get() / 2.0 + qz * l }
        } else { tx = w.px.get(); tz = w.pz.get(); near = near.min(hyp(tx - c.x.get(), tz - c.z.get())); c.near.set(near) }
        let e = turn_by(atan2(tx - cx, tz - cz), c.hd.get());
        if behind.is_some() && !con && e.abs() > 2.0 { about_turn(g); fx = -fx; fz = -fz }
        else if !con || (eng as f64) < ms as f64 * 0.25 { add_to(&c.hd, clamp(e, -1.0, 1.0) * (if ride { 1.1 } else if near < 30.0 { 0.3 } else { 0.16 } * dt * if e.abs() > 0.6 { 1.6 } else { 1.0 }).min(1.0)) }
        if shoots && near < d.rd.get() * 0.82 && !(c.bl.get() > (c.left.get() * 0.3).max(3.0)) && c.halt.get() < if d.rng.get() == BALL { 26.0 } else { 1e9 } && near > 6.0 && !(w.charge(side) && side == 0) { add_to(&c.halt, dt); c.firing.set(1.0) }
        else { c.firing.set(0.0); if go && !con && c.rest.get() == 0.0 { v = pace(c, near) * cos((e.abs() * 1.4).min(1.5)).max(0.0) * clamp(1.15 - lag * 0.3, 0.2, 1.0) } }
    } else {
        c.firing.set(0.0);
        if side == 0 { // back to its place in the line
            let (ex, ez) = (c.hx.get() - c.x.get(), c.hz.get() - c.z.get());
            let l = hyp(ex, ez);
            if l > 0.4 && (c.idle.get() > 1.2 || c.res.get() == 2.0) {
                let w = if l > 5.0 { if c.res.get() == 2.0 { 2.6 } else { 1.7 } } else if l > 0.9 { 0.85 } else { 0.4 };
                c.home.set((l > 5.0) as u8 as f64);
                c.bx.set(ex / l * w);
                c.bz.set(ez / l * w);
            }
            add_to(&c.hd, clamp(turn_by(c.hh.get(), c.hd.get()), -0.05, 0.05));
        }
    }
    // never through the backs of one's own side
    if v > 0.0 { for &k in hot(side).iter() {
        let o = &COS[k];
        if k == g || KINDS[o.kind.get() as usize].rng.get() != 0.0 && !shoots { continue } // but between archers there is room
        let a = o.hd.get() - c.hd.get();
        let (co, si) = (cos(a), sin(a).abs());
        let (bx, bz) = (o.x.get() - sin(o.hd.get()) * o.dep.get() / 2.0 - c.x.get(), o.z.get() - cos(o.hd.get()) * o.dep.get() / 2.0 - c.z.get());
        let f = bx * fx + bz * fz;
        let ef = co.abs() * o.dep.get() / 2.0 + si * o.hw.get();
        let el = co.abs() * o.hw.get() + si * o.dep.get() / 2.0;
        let l = (bx * rx + bz * rz).abs();
        if f > 0.0 && f - ef < if ride { 9.0 } else { 5.0 } && l < (el + c.hw.get()) * 0.72 {
            v = if f - ef < -1.5 && !con && !ride && near > 9.0 { -0.7 } else { v.min((o.v.get() * 0.9).max(0.0)) }; // already among them: step back out
            add_to(&c.stuck, dt);
            if c.stuck.get() > 5.0 && o.con.get() != 0.0 { if let Some(z) = foe(g) { add_to(&z.on2, 0.6); later(9.0, Later::Ease { co: c.foe.get() as usize }); c.stuck.set(-6.0) } }
            break;
        }
    } }
    // two companies that have run into each other edge apart
    if !con && !ride && near > 6.0 { for &k in hot(side).iter() {
        let o = &COS[k];
        if k == g || o.ride.get() != 0.0 { continue }
        let a = o.hd.get() - c.hd.get();
        let (co, si) = (cos(a).abs(), sin(a).abs());
        let (bx, bz) = (o.x.get() - sin(o.hd.get()) * o.dep.get() / 2.0 - cx, o.z.get() - cos(o.hd.get()) * o.dep.get() / 2.0 - cz);
        let (f, l) = (bx * fx + bz * fz, bx * rx + bz * rz);
        let over = co * o.hw.get() + si * o.dep.get() / 2.0 + c.hw.get() + 0.6 - l.abs();
        if over > 0.0 && f.abs() < co * o.dep.get() / 2.0 + si * o.hw.get() + c.dep.get() / 2.0 - 1.0 {
            let j = if l > 0.0 || l == 0.0 && k > g { -1.0 } else { 1.0 } * (over * 0.3).min(0.6);
            add_to(&c.bx, rx * j);
            add_to(&c.bz, rz * j);
        }
    } }
    // in contact: push, then draw breath
    if con {
        let k = clamp(pr, -0.8, 0.8) * 0.5;
        add_to(&c.x, fx * k);
        add_to(&c.z, fz * k);
        if let Some(q) = q { if !was && ride && c.v.get() > 4.0 { impact(g, c.foe.get() as usize) }
            if q.con.get() != 0.0 {
                let a = c.left.get() * c.nerve.get() * (1.0 + d.def.get());
                let b = q.left.get() * q.nerve.get() * (1.0 + KINDS[q.kind.get() as usize].def.get());
                v = clamp((a - b) / (a + b + 1.0) * 0.9, -0.45, 0.45);
            } }
        if ride && c.inC.get() > rng(3.0, 7.0) && c.away.get() <= 0.0 { about_turn(g); c.away.set(rng(3.5, 5.5)); v = 5.0 }
        else if !ride && c.inC.get() > c.wind.get() && c.rest.get() <= 0.0 {
            c.rest.set(rng(4.0, 8.0));
            c.wind.set(rng(11.0, 24.0));
            c.inC.set(0.0);
            if let Some(q) = q { if q.ride.get() == 0.0 && q.inC.get() > 3.0 { q.rest.set(c.rest.get() + rng(-0.5, 1.0)); q.inC.set(0.0) } }
        }
    }
    if c.rest.get() > 0.0 && !ride && near < 5.5 { v = -0.9 }
    c.v.set(v);
    let tight = d.shield.get() != 0.0 && near < 32.0 && !shoots;
    let o = c.open.get();
    c.cg.set(lerp(c.cg.get(), c.gap.get() * if tight && o == 0.0 { 0.84 } else { 1.0 + o * if w.pass.get() != 0.0 { 0.1 } else { 0.35 } }, 0.08));
    c.rg.set(lerp(c.rg.get(), c.gap.get() * (if con { 0.8 } else if v > 0.0 { 1.3 } else if tight { 0.95 } else { 1.15 } + o * 0.8), 0.12));
    // a heave: the ranks behind throw their weight on the front
    if con && c.rest.get() == 0.0 { add_to(&c.heave, -dt); if c.heave.get() < 0.0 {
        c.heave.set(rng(1.8, 4.0));
        let r = ROLLS.borrow();
        let f = &r[g].files;
        for l in f { for i in 0..l.len().min(4) {
            let (s, h) = (l[i] as usize, l[0] as usize);
            let td = m.td.at(h);
            if !m.far.on(s) && if td == 0.0 { 99.0 } else { td } < 4.5 { m.hv.set(s, 0.05 + i as f64 * 0.07 + rnd(0.06)) }
        } }
        if let Some(&s) = f[f.len() >> 1].first() { let s = s as usize; if !m.far.on(s) { tell(ev::HEAVE, s as f64, &[m.x.at(s), m.z.at(s)]) } }
    } }
    // blown to pieces, a company opens its ranks
    let nf = n as f64;
    if near > 14.0 && c.was.get() - nf > c.n.get() * 0.05 { c.open.set((c.open.get() + 0.4).min(1.0)) } else { c.open.set((c.open.get() - dt * if near < 14.0 { 0.5 } else { 0.02 }).max(0.0)) }
    c.was.set(nf);
    // officers turn and try to stop a rout
    if c.run.get() > 0.12 { for &s in &ROLLS.borrow()[g].all { let s = s as usize; if m.off.on(s) && !m.stood.on(s) && m.in_rank(s) && near > 5.0 { m.stood.set(s, 1); m.rally.set(s, rng(6.0, 11.0)) } } }
    waver(g, dt, cx, cz);
}
fn pace(c: &Company, near: f64) -> f64 {
    let s = KINDS[c.kind.get() as usize].spd.get();
    let slow = if wo().stakes.get() != 0.0 { 0.72 } else { 1.0 };
    if c.ride.get() != 0.0 { if near < 48.0 { s } else { s * 0.5 } }
    else if c.side.get() != 0.0 && wo().whip.get() != 0.0 { s * if near < 17.0 { 1.1 } else if near < 90.0 { 1.0 } else { 0.85 } }
    else if near < 17.0 { s * slow } else if near < 45.0 { s * 0.72 * slow } else { (if c.res.get() == 2.0 || wo().pass.get() != 0.0 { 0.68 } else { 0.6 }) * s * slow }
}

/// Men fight while their company holds. It holds on numbers, nerve, steady neighbours and a safe back; when it goes, all of it goes.
fn waver(g: usize, dt: f64, cx: f64, cz: f64) {
    let (c, m, w) = (&COS[g], &*M, wo());
    let side = c.side.get() as usize;
    let mut flank = 0.0f64;
    for &k in hot(1 - side).iter() {
        let f = &COS[k];
        if k as f64 != c.foe.get() && f.con.get() != 0.0 && box_gap(c, f.x.get(), f.z.get()) < 4.0 { let a = cos(f.hd.get() - c.hd.get()); flank = flank.max(if a > 0.5 { 0.16 } else if a > -0.5 { 0.1 } else { 0.03 }) }
    }
    let b = w.boss.get();
    // a commander near them, or you, keeps men steady
    let lead = if side != 0 { if b >= 0.0 && m.live(b as usize) && m.away(b as usize, cx, cz) < 45.0 { 0.06 } else { 0.0 } } else if w.alive.get() != 0.0 && hyp(w.px.get() - cx, w.pz.get() - cz) < w.lead_r.get() { w.lead.get() } else { 0.0 };
    c.nerve.set(clamp(0.5 * c.nv.get() + 0.72 * c.left.get() / c.n.get() - 0.22 + lead - c.run.get() * 0.3 - flank - c.scare.get() + if c.elan.get() > 0.0 { 0.1 } else { 0.0 } - 0.14 * (1.0 - w.mor(side)), 0.0, 1.0));
    let disc = KINDS[c.kind.get() as usize].disc.get();
    if c.nerve.get() < 0.52 - 0.25 * (if disc == 0.0 { 0.4 } else { disc }) - if side != 0 { w.whip.get() } else { 0.0 } { add_to(&c.sink, dt); if c.sink.get() > 0.9 { rout(g) } } else { c.sink.set(0.0) }
}
fn rout(g: usize) {
    let (c, m) = (&COS[g], &*M);
    for s in all(g) { let s = s as usize; if m.live(s) && m.st.at(s) != FLEE { if !m.boss.on(s) { m.nv.set(s, rnd(0.1)) } m.th.set(s, rnd(1.6)); m.lostCo.set(s, 1); m.rally.set(s, 0.0) } }
    let (x, z, side) = (c.x.get(), c.z.get(), c.side.get() as usize);
    disband(g);
    c.ran.set(now());
    add_to(&c.routs, 1.0);
    for &k in hot(side).iter() {
        let o = &COS[k];
        let d = hyp(o.x.get() - x, o.z.get() - z);
        if d < 70.0 { let k2 = 1.0 - d / 70.0; o.scare.set((o.scare.get() + 0.1 * k2 * (1.25 - KINDS[c.kind.get() as usize].disc.get())).min(0.22)); for s in all(k) { let s = s as usize; m.nv.add(s, -(0.12 * k2 * (1.2 - m.disc.at(s)))) } }
    }
    // the victors take heart and look for the next, and that is how a line is rolled up
    for &k in hot(1 - side).iter() {
        let o = &COS[k];
        if o.foe.get() == g as f64 || box_gap(o, x, z) < 14.0 { o.elan.set(if side != 0 { 26.0 } else { 14.0 }); o.inC.set(0.0); o.rest.set(0.0); for s in all(k) { let s = s as usize; m.nv.set(s, (m.nv.at(s) + 0.25).min(1.0)) } }
    }
    // the nearest reserve steps into the gap
    if side == 0 {
        let (mut b, mut bd) = (None, 150.0);
        for &k in hot(0).iter() { let o = &COS[k]; if o.res.get() == 1.0 && o.con.get() == 0.0 { let d = hyp(o.x.get() - x, o.z.get() - z); if d < bd { bd = d; b = Some(o) } } }
        if let Some(b) = b { b.res.set(2.0); b.hx.set(c.hx.get()); b.hz.set(c.hz.get()); b.hh.set(c.hh.get()); b.free.set(1.0) }
    }
}
/// A company that got away with enough men finds its officers again, once or twice, if the army still stands. Then it comes back.
fn rally(g: usize) {
    let (c, m, w) = (&COS[g], &*M, wo());
    let side = c.side.get() as usize;
    if c.ran.get() == 0.0 || c.routs.get() == 0.0 || c.routs.get() > if KINDS[c.kind.get() as usize].disc.get() > 0.5 { 3.0 } else { 2.0 } || now() - c.ran.get() < 14.0 || w.broke(side) || w.mor(side) < 0.32 { return }
    if now() - c.ran.get() > 70.0 { c.ran.set(0.0); return }
    c.t.set(1.5 + rnd(0.5));
    let mut l: Vec<u32> = all(g).into_iter().filter(|s| m.live(*s as usize)).collect();
    let n = l.len();
    if (n as f64) < (c.n.get() * 0.3).max(12.0) { c.ran.set(0.0); return }
    let (mut x, mut z) = (0.0, 0.0);
    for s in &l { x += m.x.at(*s as usize); z += m.z.at(*s as usize) }
    x /= n as f64;
    z /= n as f64;
    for &k in hot(1 - side).iter() { if box_gap(&COS[k], x, z) < 60.0 { return } }
    if side != 0 && w.alive.get() != 0.0 && hyp(w.px.get() - x, w.pz.get() - z) < 75.0 { return }
    // form up between where they are and where they began
    let cols = (if c.cols.get() == 0.0 { 12.0 } else { c.cols.get() }).min(round((n as f64 * 4.0).sqrt()).max(8.0)) as usize;
    let (hx, hz) = (lerp(x, c.hx.get(), 0.5), lerp(z, c.hz.get(), 0.5));
    let k = (215.0 / hyp(hx, hz)).min(1.0);
    c.x.set(hx * k);
    c.z.set(hz * k);
    c.hd.set(if side != 0 { atan2(-c.x.get(), -c.z.get()) } else { c.hh.get() });
    let (fx, fz) = (sin(c.hd.get()), cos(c.hd.get()));
    l.sort_by(|p, q| { let k = |s: u32| m.x.at(s as usize) * fx + m.z.at(s as usize) * fz; k(*q).total_cmp(&k(*p)) });
    let mut files = vec![Vec::new(); cols];
    for (i, s) in l.iter().enumerate() {
        let f: &mut Vec<u32> = &mut files[i % cols];
        let u = *s as usize;
        m.row.set(u, f.len() as i32);
        m.col.set(u, (i % cols) as i32);
        f.push(*s);
        m.nv.set(u, m.nv.at(u).max(0.75));
        m.lostCo.set(u, 0);
        m.st.set(u, if side != 0 { STAND } else { HOLD });
        m.fh.set(u, f64::NAN);
        m.veerOn.set(u, 0);
        m.stood.set(u, 0);
    }
    ROLLS.borrow_mut()[g].files = files;
    c.cols.set(cols as f64);
    for z in [&c.ran, &c.v, &c.con, &c.inC, &c.rest, &c.away, &c.halt, &c.firing, &c.scare, &c.elan, &c.stuck, &c.sink] { z.set(0.0) }
    c.on.set(1.0);
    c.n.set(round(n as f64 * 1.15));
    c.left.set(n as f64);
    c.t.set(0.25);
    c.foe.set(-1.0);
    c.near.set(99.0);
    c.free.set(1.0);
    c.pause.set(rng(6.0, 14.0));
    if side != 0 { c.hx.set(c.x.get()); c.hz.set(c.z.get()) }
    measure(g);
    sort_sides();
}
fn disband(g: usize) {
    let c = &COS[g];
    c.on.set(0.0);
    c.con.set(0.0);
    if let Some(f) = foe(g) { add_to(&f.on2, -1.0); c.foe.set(-1.0) }
    for l in &ROLLS.borrow()[g].files { for s in l { M.row.set(*s as usize, -1) } }
    sort_sides();
}
/// Horses striking a line: some of it goes down, and so do some of them.
fn impact(g: usize, f: usize) {
    let (c, q, m) = (&COS[g], &COS[f], &*M);
    let pike = KINDS[q.kind.get() as usize].pike.get() != 0.0 && q.nerve.get() > 0.5 && cos(q.hd.get() - c.hd.get()) < -0.3;
    let fronts: Vec<u32> = ROLLS.borrow()[g].files.iter().filter_map(|l| l.first().copied()).collect();
    for s in fronts {
        let s = s as usize;
        let e = m.tg.at(s);
        if !m.far.on(s) || e < 0 || m.td.at(s) > 4.0 { continue }
        let e = e as usize;
        if !m.far.on(e) || !m.live(e) { continue }
        if chance() < if pike { 0.12 } else { 0.34 } { hurt(e, 1.0, &Blow::from(m.yaw.at(s))); }
        if chance() < if pike { 0.3 } else { 0.06 } { hurt(s, 2.0, &Blow::from(m.yaw.at(s) + PI)); }
    }
    for s in all(f) { let s = s as usize; m.nv.add(s, -(if pike { 0.05 } else { 0.14 } * (1.25 - m.disc.at(s)))) }
}
pub fn step(dt: f64) {
    map_fallen(dt);
    census(dt);
    sort_sides(); // the page may have sent for fresh companies
    for g in 0..companies() {
        let c = &COS[g];
        if c.on.get() == 0.0 { add_to(&c.t, -dt); if c.t.get() < 0.0 { rally(g) } continue }
        if c.pause.get() > 0.0 { add_to(&c.pause, -dt) }
        let fx = sin(c.hd.get());
        add_to(&c.x, (fx * c.v.get() + c.bx.get()) * dt);
        add_to(&c.z, (cos(c.hd.get()) * c.v.get() + c.bz.get()) * dt);
        let lane = span(c.z.get(), c.over.get() != 0.0) - 0.4;
        if lane < 100.0 { // between cliffs or woods a company keeps all its files on open ground
            let e = lane.min(cos(c.hd.get()).abs() * c.hw.get() + fx.abs() * c.dep.get() / 2.0);
            let m = c.x.get() - fx * c.dep.get() / 2.0;
            let o = m - clamp(m, e - lane, lane - e);
            add_to(&c.x, -clamp(o, -1.4 * dt, 1.4 * dt));
        }
        add_to(&c.t, -dt);
        if c.t.get() > 0.0 { continue }
        let e = 0.25 - c.t.get();
        c.t.set(0.25);
        command(g, e.min(0.5));
    }
}
/// Where the man in this place should stand.
pub fn place(s: usize) -> (f64, f64) {
    let m = &*M;
    let g = m.g.at(s) as usize;
    let c = &COS[g];
    let (fx, fz) = (sin(c.hd.get()), cos(c.hd.get()));
    let (row, col) = (m.row.at(s), m.col.at(s));
    { let r = ROLLS.borrow(); let f = &r[g].files; let here = |l: &Vec<u32>| row >= 0 && l.get(row as usize) == Some(&(s as u32)); if !(col >= 0 && (col as usize) < f.len() && here(&f[col as usize])) { m.col.set(s, f.iter().position(here).map_or(-1, |c| c as i32)) } }
    let a = (m.col.at(s) as f64 - (c.cols.get() - 1.0) / 2.0) * c.cg.get() + m.jx.at(s);
    let b = -(row as f64) * c.rg.get() + m.jz.at(s) + if m.off.on(s) && c.v.get() > 0.0 && c.near.get() > 16.0 { 2.2 } else { 0.0 };
    let z = c.z.get() - fx * a + fz * b;
    let l = span(z, c.over.get() != 0.0) - 0.4;
    (clamp(c.x.get() + fz * a + fx * b, -l, l), z)
}
/// The first living man in the file of company `f` opposite a point.
pub fn opposite(f: i32, x: f64, z: f64) -> i32 {
    let c = &COS[f as usize];
    if c.on.get() == 0.0 { return NONE }
    let r = ROLLS.borrow();
    let l = &r[f as usize].files;
    let n = l.len() as f64;
    let k = clamp(round(((x - c.x.get()) * cos(c.hd.get()) - (z - c.z.get()) * sin(c.hd.get())) / c.cg.get() + (n - 1.0) / 2.0), 0.0, n - 1.0);
    l.get(k as usize).and_then(|l| l.iter().find(|s| M.live(**s as usize))).map_or(NONE, |s| *s as i32)
}
/// Nobody, for a man whom the page has taken out of his company.
pub fn each_of(g: i32, f: impl FnMut(&u32)) { if let Some(r) = ROLLS.borrow().get(g as usize) { r.all.iter().for_each(f) } }
