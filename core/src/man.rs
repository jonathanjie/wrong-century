//! One man: what he makes of it all, where that takes him, and how he strikes. Ported from army.js, ranks.js and game.js.
//! Men near you live every step in full (`full`). The rest decide about eight times a second (`far`) and glide in between (`carry_all`).
use crate::base::*;
use crate::cover;
use crate::company::{each_of, opposite, place};
use crate::event::{self as ev, tell};
use crate::fight::*;
use crate::land::*;
use crate::men::*;
use crate::near::*;
use std::cell::Cell;

/* ---------- steps per second, from anim.js ---------- */
/// Stride lengths of the recorded movement: backwards, then six each of walking, jogging, running.
static STRIDE: One<[Cell<f64>; 19]> = One([const { Cell::new(1.0) }; 19]);
pub fn set_strides(v: &[f64]) { for (c, v) in STRIDE.iter().zip(v) { c.set(*v) } }
fn smooth(a: f64, b: f64, v: f64) -> f64 { let t = clamp((v - a) / (b - a), 0.0, 1.0); t * t * (3.0 - 2.0 * t) }
pub fn rate(v: f64, horse: bool, s: f64) -> f64 {
    if horse {
        const T: [(f64, f64); 5] = [(0.0, 1.3), (1.6, 1.8), (3.6, 2.7), (8.0, 4.3), (11.0, 5.4)];
        let v = v.abs();
        return v / T.windows(2).find(|w| v < w[1].0).map_or(T[4].1, |w| { let ((a, b), (c, d)) = (w[0], w[1]); b + (d - b) * (v - a) / (c - a) });
    }
    let l = |k: usize| STRIDE[k].get();
    if v < 0.0 { return -v / l(0) }
    let i = (s * 5.999) as usize;
    let (j, r) = (smooth(1.7, 2.7, v), smooth(3.1, 4.0, v));
    v / ((l(1 + i) * (1.0 - j) + (l(7 + i) * (1.0 - r) + l(13 + i) * r) * j) * (0.72 + 0.28 * v / 1.2).min(1.0))
}

/* ---------- whom he has in mind ---------- */
fn seek(s: usize) -> i32 {
    let m = &*M;
    let g = ranked(s);
    let row = m.row.at(s);
    if g.is_none_or(|g| row == 0 || g.near.get() < 16.0 && row < 4) || m.tp.on(s) {
        let q = near_foe(s, if g.is_some() { 4 } else { 6 });
        if q >= 0 && (m.st.at(q as usize) != FLEE || g.is_none()) { return q }
    }
    if let Some(g) = g { let f = g.foe.get(); if f >= 0.0 { let q = opposite(f as i32, m.x.at(s), m.z.at(s)); if q >= 0 { return q } } }
    far_foe(s)
}
fn company_of(s: usize) -> Option<&'static Company> { let g = M.g.at(s); (g >= 0).then(|| &COS[g as usize]) }
/// Where his target is, how far, and whether there is one at all.
fn aim(s: usize) -> Option<(f64, f64, i32)> {
    let m = &*M;
    if m.tp.on(s) { return Some((wo().px.get(), wo().pz.get(), YOU)) }
    let q = m.tg.at(s);
    (q >= 0).then(|| (m.x.at(q as usize), m.z.at(q as usize), q))
}

/// One man's mind, about twice a second, near or far.
pub fn think(s: usize) {
    let (m, w) = (&*M, wo());
    let d = m.kind(s);
    let side = m.side.at(s) as usize;
    let g = company_of(s);
    let rk = ranked(s);
    let (x, z) = (m.x.at(s), m.z.at(s));
    let best = seek(s);
    m.tg.set(s, best);
    m.td.set(s, if best >= 0 { m.away(best as usize, x, z) } else { 99.0 });
    m.tp.set(s, 0);
    let shoots = d.rng.get() != 0.0;
    let body = w.body.get() != 0.0;
    if side != 0 && w.alive.get() != 0.0 && w.play.get() != 0.0 {
        let e = hyp(w.px.get() - x, w.pz.get() - z) * if shoots { 0.85 } else { 1.15 };
        m.pd.set(s, e);
        let shell = d.rng.get() == SHELL;
        if e < m.td.at(s) && (if g.is_some_and(|g| g.on.get() != 0.0 && g.free.get() == 0.0) && e > 25.0 { false } else if shoots && e > 6.0 { m.seed.at(s) < w.eyes.get() && !shell || shell && m.seed.at(s) < 0.12 } else { e < 60.0 && body }) { m.tp.set(s, 1); m.td.set(s, e) }
    }
    // nerve
    let crowd = m.fr.at(s) + m.fl.at(s);
    if m.far.on(s) { if let Some(g) = rk { m.nv.add(s, -(0.12 * g.run.get() * (1.15 - m.disc.at(s)))) } } else if crowd > 1.0 { m.nv.add(s, -(0.2 * (m.fl.at(s) / crowd) * (1.15 - m.disc.at(s)))) } // panic spreads
    let b = w.boss.get();
    if b >= 0.0 && side != 0 && m.live(b as usize) && m.away(b as usize, x, z) < 22.0 { m.nv.add(s, 0.05) }
    let was = m.st.at(s);
    let lost = m.lostCo.on(s);
    let broke = w.broke(side);
    m.nv.set(s, clamp(m.nv.at(s) + if lost { 0.012 } else if was == FLEE { if m.pd.at(s) > 55.0 { 0.1 } else { 0.03 } } else { 0.085 } * m.disc.at(s) * if broke { 0.0 } else { 1.0 } * (0.5 + 0.5 * w.mor(side)) + if side != 0 || lost { 0.0 } else { 0.05 * (1.0 - w.mor(1)) }, 0.0, 1.0));
    if m.boss.on(s) { m.nv.least(s, if broke { 0.0 } else { 0.6 }) }
    if was == PAUSE { return }
    let nv = m.nv.at(s);
    if broke || nv < 0.13 {
        if was != FLEE {
            m.st.set(s, FLEE);
            m.rally.set(s, 0.0);
            m.veerOn.set(s, 0);
            m.fh.set(s, if side != 0 { atan2(m.hx.at(s) * 1.6 - w.px.get(), m.hz.at(s) * 1.6 - w.pz.get()) + rng(-0.35, 0.35) } else { g.map_or(PI, |g| g.hh.get() + PI) + rng(-0.5, 0.5) });
            bolted(s, g);
            if side != 0 && !m.ran.on(s) { m.ran.set(s, 1); tell(ev::FLED, s as f64, &[]) }
        }
    } else if nv < 0.3 { if was != FLEE { m.st.set(s, COWER) } }
    else if nv < 0.47 { if was != FLEE && was != COWER { m.st.set(s, BALK) } }
    else if was != FLEE || nv > 0.62 {
        if was == FLEE { m.lostCo.set(s, 0) }
        let td = m.td.at(s);
        if side != 0 {
            let wave = m.w.at(s);
            let wait = m.hold.on(s) || rk.is_some_and(|g| g.free.get() == 0.0) || g.is_none() && wave >= 0 && WAVE_DONE[wave as usize].get() == 0;
            m.st.set(s, if wait && td > 16.0 && !(shoots && d.spd.get() == 0.0) { STAND } else { ADV });
        } else {
            let close = if rk.is_some() { (if m.row.at(s) < 2 { 3.5 } else { 2.7 }) + if body && hyp(w.px.get() - x, w.pz.get() - z) < 8.0 { 4.0 } else { 0.0 } } else { 13.0 };
            m.st.set(s, if w.charge(0) || w.advance.get() != 0.0 && now() > 4.0 && rk.is_none() || rk.is_some_and(|g| g.go.get() != 0.0) || td < close { ADV } else { HOLD });
        }
    }
    m.cov.put(s, d.h.get() < 2.0 && m.td.at(s) > 9.0 && m.st.at(s) != FLEE && m.sp.at(s).abs() < 0.3 && cover::behind(s));
    if d.sweep.get() != 0.0 && m.st.at(s) == ADV && m.td.at(s) < 14.0 { shock(m.x.at(s), m.z.at(s), 15.0, 0.3, 3, 1 - side) }
    ponder(s);
}
/// The moment a man turns to run: those beside him see it.
pub fn bolted(s: usize, g: Option<&Company>) {
    let m = &*M;
    if let Some(g) = g { if g.fh.get().is_nan() { g.fh.set(m.fh.at(s)) } let e = wrap(g.fh.get() - m.fh.at(s)); m.fh.add(s, e * 0.65) }
    let side = m.side.at(s);
    around(m.x.at(s), m.z.at(s), 2, |q| {
        if m.side.at(q) != side || q == s || m.st.at(q) == FLEE { return }
        m.nv.add(q, -(if side != 0 { 0.035 } else { 0.01 } * (1.2 - m.disc.at(q))));
        m.flinch.least(q, 0.32 * chance());
    });
}
fn ponder(s: usize) {
    let (m, w) = (&*M, wo());
    m.viaOn.set(s, 0);
    if !m.far.on(s) && w.gate.get() != 0.0 {
        let to = if m.st.at(s) == FLEE && !m.fh.at(s).is_nan() { Some((m.x.at(s) + sin(m.fh.at(s)) * 20.0, m.z.at(s) + cos(m.fh.at(s)) * 20.0)) }
            else if ranked(s).is_some_and(|g| g.side.get() == 0.0) && m.st.at(s) == HOLD { Some(place(s)) }
            else { aim(s).map(|t| (t.0, t.1)) };
        if let Some((x, z)) = to { if let Some(v) = gate(s, x, z) { m.vix.set(s, v.0); m.viz.set(s, v.1); m.viaOn.set(s, 1) } }
    }
    if m.rally.at(s) > 0.0 {
        let (mut b, mut bd) = (NONE, 400.0);
        each_of(m.g.at(s), |e| {
            let e = *e as usize;
            if m.st.at(e) != FLEE { return }
            let (ex, ez) = (m.x.at(e) - m.x.at(s), m.z.at(e) - m.z.at(s));
            let l = ex * ex + ez * ez;
            if l < bd { bd = l; b = e as i32 }
            if l < 20.0 && chance() < 0.22 { m.nv.least(e, 0.7) }
        });
        m.look.set(s, b);
    }
}

/* ---------- his steps ---------- */
/// Which way a man in the ranks looks: with the line, turned a little to the enemy he has in mind, and fully to one close by or on the flank.
fn watch(s: usize, g: &Company, t: Option<(f64, f64, i32)>) -> f64 {
    let m = &*M;
    let hd = g.hd.get();
    let shoots = m.kind(s).rng.get() != 0.0;
    let Some((qx, qz, _)) = t else { return hd };
    let td = m.td.at(s);
    if td > 60.0 && !(shoots && m.st.at(s) == STAND) { return hd }
    let a = atan2(qx - m.x.at(s), qz - m.z.at(s));
    let e = atan2(sin(a - hd), cos(a - hd));
    if shoots || td < 7.0 { return a }
    m.side2.put(s, e.abs() > if m.side2.on(s) { 0.9 } else { 1.2 });
    if m.side2.on(s) { a } else { hd + e * 0.35 }
}
/// Takes what he wants (facing, speed) and bends it to his place in the line, the wall ahead, and the bodies underfoot.
fn steer(s: usize, t: Option<(f64, f64, i32)>, dd: f64, dt: f64, mut face: f64, mut v: f64) -> (f64, f64) {
    let m = &*M;
    let d = m.kind(s);
    let (spd, tall) = (d.spd.get(), d.h.get());
    let g = company_of(s);
    m.ls.set(s, 0.0);
    if m.rear.at(s) > 0.0 { m.rear.add(s, -dt) }
    let bg = m.bg.at(s);
    if m.veerOn.on(s) {
        face = m.va.at(s);
        v = if m.rear.at(s) > 0.25 { 0.0 } else { spd * 0.95 };
        m.vt.add(s, -dt);
        if m.vt.at(s) < 0.0 { m.veerOn.set(s, 0) }
    } else if m.rally.at(s) > 0.0 {
        m.rally.add(s, -dt);
        let e = m.look.at(s);
        if e >= 0 && m.st.at(e as usize) == FLEE { face = atan2(m.x.at(e as usize) - m.x.at(s), m.z.at(e as usize) - m.z.at(s)) }
        v = 0.0;
        m.nv.least(s, 0.5);
        m.atk.set(s, 0.5 + 0.42 * sin(now() * 6.5 + m.seed.at(s) * 9.0));
        if m.rally.at(s) <= 0.0 && g.is_some_and(|g| g.run.get() > 0.45) { m.nv.set(s, 0.0) }
    } else if let Some(g) = ranked(s).filter(|_| m.in_rank(s)) {
        let hold = g.side.get() == 0.0 && m.st.at(s) == HOLD;
        let brk = if g.rest.get() > 0.0 || g.away.get() > 0.0 { 2.0 } else if tall > 2.0 { 12.0 } else if m.row.at(s) < 2 { if g.inC.get() > 6.0 { 10.0 } else { 5.0 } } else if g.inC.get() > 15.0 { 6.0 } else { 2.7 };
        if hold || m.st.at(s) == STAND || dd > if m.tp.on(s) { 12.0 } else { brk } || g.firing.get() != 0.0 && dd > 7.0 {
            let (px, pz) = place(s);
            let (ex, ez) = (px - m.x.at(s), pz - m.z.at(s));
            let e = hyp(ex, ez);
            let (hs, hc, gv) = (sin(g.hd.get()), cos(g.hd.get()), g.v.get());
            let (vx, vz) = (hs * gv + g.bx.get() + ex * 1.3, hc * gv + g.bz.get() + ez * 1.3);
            let home = g.home.get() != 0.0;
            let w = hyp(vx, vz);
            let fwd = vx * hs + vz * hc;
            let still = e < if m.set.on(s) { 0.5 } else { 0.25 };
            m.set.set(s, 0);
            if gv == 0.0 && !home && still || w < 0.25 { m.set.set(s, 1); m.shf.set(s, 1); v = 0.0; face = watch(s, g, t) }
            else {
                let was = m.shf.on(s);
                let shf = !home && e < if was { 2.8 } else { 1.1 } && (gv == 0.0 || w < if was { 1.3 } else { 0.9 } || fwd < if was { 0.8 } else { 0.3 });
                m.shf.put(s, shf);
                if shf {
                    face = watch(s, g, t);
                    let (lx, lz) = (vx - hs * fwd, vz - hc * fwd);
                    let mut l = hyp(lx, lz);
                    if l == 0.0 { l = 1.0 }
                    let k = l.min(1.1) / l;
                    v = clamp(fwd, -1.0, 1.5);
                    m.x.add(s, lx * k * dt);
                    m.z.add(s, lz * k * dt);
                    m.ls.set(s, l * k);
                } else { face = atan2(vx, vz); v = w.min(spd * 1.35) }
            }
        }
    } else if bg >= 0 && COS[bg as usize].on.get() != 0.0 && dd > 9.0 { // a commander rides behind his men
        let b = &COS[bg as usize];
        let k = b.dep.get() + 7.0;
        let x = b.x.get() - sin(b.hd.get()) * k - m.x.at(s);
        let z = b.z.get() - cos(b.hd.get()) * k - m.z.at(s);
        let l = hyp(x, z);
        if l > 2.0 { face = atan2(x, z); v = m.spd.at(s).min(l * 0.7) } else { v = 0.0 }
    }
    if m.viaOn.on(s) && v.abs() > 0.4 { face = atan2(m.vix.at(s) - m.x.at(s), m.viz.at(s) - m.z.at(s)) }
    // step round the fallen
    if v > 1.2 && tall < 4.0 {
        let (sx, sz) = (sin(m.yaw.at(s)), cos(m.yaw.at(s)));
        let r = if tall > 2.0 { 1.7 } else { 0.9 };
        let (x, z) = (m.x.at(s), m.z.at(s));
        if lain(x + sx * r, z + sz * r) != 0 {
            let a = lain(x + sx * r + sz * 0.9, z + sz * r - sx * 0.9);
            let b = lain(x + sx * r - sz * 0.9, z + sz * r + sx * 0.9);
            let k = if a < b { 1.0 } else if b < a { -1.0 } else if m.seed.at(s) < 0.5 { 1.0 } else { -1.0 };
            m.x.add(s, sz * k * dt * 1.1);
            m.z.add(s, -(sx * k * dt * 1.1));
        }
        let u = lain(m.x.at(s), m.z.at(s)) != 0;
        m.sd.ease(s, if u { 0.14 } else { 0.0 }, 1.0 - exp(-dt * 9.0));
        if u { v *= 0.72 }
    } else if m.sd.at(s) != 0.0 && lain(m.x.at(s), m.z.at(s)) == 0 { m.sd.set(s, m.sd.at(s) * 0.8) }
    if m.dk.at(s) > now() || m.gl.at(s) > now() { (face, v) = sway(s, face, v) }
    if m.hv.at(s) > 0.0 { m.hv.add(s, -dt); if m.hv.at(s) <= 0.0 { let a = g.map_or(m.yaw.at(s), |g| g.hd.get()); shove(s, sin(a), cos(a), 1.9) } }
    (face, v)
}
/// A man who ducks your fire, or stares at you over a friend's body (ff.js).
fn sway(s: usize, face: f64, v: f64) -> (f64, f64) {
    let (m, w, t) = (&*M, wo(), now());
    if m.dk.at(s) > t { return (face, if v > 0.0 { v * 0.3 } else { v }) }
    if m.gl.at(s) > t && t > m.glA.at(s) && (m.td.at(s) > 3.5 || m.td.at(s) == 0.0) && m.st.at(s) != FLEE {
        m.ls.set(s, 0.0);
        let (x, z) = (w.px.get() - m.x.at(s), w.pz.get() - m.z.at(s));
        return (atan2(x, z), if hyp(x, z) < 6.0 { -1.2 } else { 0.0 });
    }
    (face, v)
}
/// Nobody walks into your rifle. A man of yours with no enemy on him gives you an arm's length, and more in front where the gun is.
fn give_way(s: usize, x: f64, z: f64, gap: f64, dt: f64) {
    let (m, w) = (&*M, wo());
    let h = m.kind(s).h.get();
    let td = m.td.at(s);
    if w.eye.get() == 0.0 || h > 4.0 || td < 2.2 && td != 0.0 { return }
    let c = x * sin(w.yaw.get()) + z * cos(w.yaw.get());
    let r = 0.85 + 0.65 * c.max(0.0);
    if gap < r { shove(s, x, z, (r - gap) * 34.0 * dt * if h > 2.0 { 3.0 } else { 1.0 }) }
}
/// The edge of the field. A man who ran past it and has his nerve back walks in again.
fn hem(s: usize, dt: f64) {
    let m = &*M;
    let flee = m.st.at(s) == FLEE;
    let x = m.x.at(s);
    let o = x.abs() - wo().lane.get() - if flee { 2.0 } else { 0.0 };
    if o > 0.0 { let k = if flee { o } else { o.min((o - 2.2).max(dt * 2.5)) }; m.x.add(s, -(if x < 0.0 { -1.0 } else { 1.0 } * k)) }
}
/// How low he crouches, near or far.
fn crouch(s: usize, more: f64) -> f64 {
    let m = &*M;
    if m.st.at(s) == COWER { return 0.95 }
    (if m.dk.at(s) > now() && m.kind(s).h.get() < 2.0 { 0.82f64 } else { 0.0 }).max(cover::lowers(s)).max(m.flinch.at(s) * 0.6 + if m.st.at(s) == BALK { 0.16 } else { 0.0 } + braced(s) * 0.2 + more)
}
/// Front ranks with shields or long weapons set themselves when the enemy is close.
fn braced(s: usize) -> f64 {
    let m = &*M;
    let d = m.kind(s);
    let yes = ranked(s).is_some_and(|g| m.row.at(s) < 2 && d.h.get() < 2.0 && d.rng.get() == 0.0 && g.near.get() < 15.0) && m.sp.at(s) < 1.2 && m.in_rank(s);
    if yes { 1.0 } else { 0.0 }
}
fn ready_to_fire(s: usize, t: bool, dd: f64) -> bool { let m = &*M; let d = m.kind(s); d.rng.get() != 0.0 && m.rcd.at(s) < 0.0 && m.in_rank(s) && t && dd < d.rd.get() && dd > 5.0 && now() > 2.5 }

/// Every step of a man close to you.
fn full(s: usize, dt: f64) {
    let (m, w) = (&*M, wo());
    let d = m.kind(s);
    let (tall, r, shoots) = (d.h.get(), d.r.get(), d.rng.get() != 0.0);
    match m.st.at(s) { GONE | WAIT => return, HURT => { limp(s, dt); return } DEAD => { fall(s, dt); return } _ => {} }
    m.th.add(s, -dt);
    if m.th.at(s) < 0.0 { m.th.set(s, rng(0.45, 0.8)); think(s) }
    m.cd.add(s, -dt);
    m.flinch.set(s, (m.flinch.at(s) - dt * 1.3).max(0.0));
    // where to
    let t = aim(s);
    let you = m.tp.on(s);
    let (x, z) = (m.x.at(s), m.z.at(s));
    let (dx, dz) = t.map_or((0.0, 0.0), |t| (t.0 - x, t.1 - z));
    let mut dd = hyp(dx, dz);
    if dd == 0.0 { dd = 1.0 }
    let (px, pz) = (w.px.get() - x, w.pz.get() - z);
    let tr = match t { Some((_, _, q)) if q >= 0 => m.kind(q as usize).r.get(), _ => 0.4 };
    let hd = m.hd.at(s);
    let (mut face, mut v) = (m.yaw.at(s), 0.0);
    let weak = w.melee.get() < 0.5;
    let charge = m.side.at(s) == 0 && w.charge(0);
    match m.st.at(s) {
        ADV => if shoots && d.spd.get() == 0.0 { face = atan2(dx, dz) } else if t.is_some() {
            let reach = d.reach.get() + if you && weak { 1.8 } else { 0.0 } + if you { 0.0 } else { tr * 0.6 };
            if dd < reach * 0.92 || shoots && dd < d.rd.get() && dd > 11.0 && !(m.blind.at(s) > now()) && !charge { face = atan2(dx, dz) }
            else { let mut a = atan2(dx, dz); if dd > 30.0 && cos(a - hd) > 0.35 { a = hd + sin(a - hd) * 0.35 } face = a; v = m.spd.at(s) * if dd < 18.0 { 1.25 } else { 1.0 } }
        },
        HOLD => {
            let (hx, hz) = (m.hx.at(s) - x, m.hz.at(s) - z);
            if hyp(hx, hz) > 0.8 { face = atan2(hx, hz); v = m.spd.at(s) * 0.7 } else { face = if m.td.at(s) < 60.0 && t.is_some() { atan2(dx, dz) } else { hd } }
        }
        STAND => face = if t.is_some() { atan2(dx, dz) } else { hd },
        BALK => if m.side.at(s) != 0 { face = atan2(px, pz); v = -1.1 } else { face = hd; v = -0.6 }, // backs away, staring at you
        FLEE => {
            if m.fh.at(s).is_nan() { m.fh.set(s, if m.side.at(s) != 0 { atan2(m.hx.at(s) * 1.6 - w.px.get(), m.hz.at(s) * 1.6 - w.pz.get()) + rng(-0.35, 0.35) } else { company_of(s).map_or(PI, |g| g.hh.get() + PI) + rng(-0.5, 0.5) }) }
            face = m.fh.at(s);
            v = m.spd.at(s) * if tall > 2.0 { 1.15 } else { 1.55 };
            if off_field(x, z) { m.st.set(s, GONE); return }
        }
        _ => {}
    }
    (face, v) = steer(s, t, dd, dt, face, v);
    if d.horse.get() != 0.0 && m.st.at(s) == ADV && !m.veerOn.on(s) && m.sp.at(s) > 3.4 && dd < 4.8 && !you { refuse(s, t.map_or(NONE, |t| t.2)) }
    if tall > 4.0 && m.st.at(s) == FLEE { amok(s, dt) }
    if m.flinch.at(s) > 0.45 { v *= 0.15 }
    if t.is_some() && !you && tall < 2.0 && v > 0.0 && dd < d.reach.get() { v = 0.0 }
    let da = wrap(face - m.yaw.at(s));
    let most = dt * if tall > 2.0 { 3.0 } else { 7.0 };
    let y = clamp(da, -most, most);
    m.yaw.add(s, y);
    m.turn.ease(s, (y / dt).abs(), 0.15);
    m.sp.ease(s, v, 1.0 - exp(-dt * 5.0));
    m.x.add(s, sin(m.yaw.at(s)) * m.sp.at(s) * dt);
    m.z.add(s, cos(m.yaw.at(s)) * m.sp.at(s) * dt);
    slide(s, dt);
    // push apart, and notice who around you is running
    let (mut fr, mut fl) = (0, 0);
    let side = m.side.at(s);
    around(m.x.at(s), m.z.at(s), 1, |q| {
        if q == s { return }
        let (ex, ez) = (m.x.at(s) - m.x.at(q), m.z.at(s) - m.z.at(q));
        let e = ex * ex + ez * ez;
        let qr = m.kind(q).r.get();
        let rr = (r + qr) * 0.98;
        if m.side.at(q) == side { if matches!(m.st.at(q), FLEE | COWER) { fl += 1 } else { fr += 1 } }
        if e < rr * rr && e > 1e-5 { let l = e.sqrt(); let k = (rr - l) / l * 0.3 * if qr >= r { 1.0 } else { 0.15 }; m.x.add(s, ex * k); m.z.add(s, ez * k) }
    });
    m.fr.set(s, fr as f64);
    m.fl.set(s, fl as f64);
    hem(s, dt);
    if w.body.get() != 0.0 && w.apache.get() == 0.0 {
        let rr = r + if w.tank.get() != 0.0 { 2.3 } else { 0.5 };
        let (ex, ez) = (m.x.at(s) - w.px.get(), m.z.at(s) - w.pz.get());
        let l = hyp(ex, ez);
        if l < rr && l > 0.01 { m.x.set(s, w.px.get() + ex / l * rr); m.z.set(s, w.pz.get() + ez / l * rr) }
        if side == 0 && l < 2.2 && l > 0.01 { give_way(s, ex / l, ez / l, l - r, dt) }
    }
    let y = ground_at(s);
    let y = y + climb(s, dt, v) + m.sd.at(s);
    m.y.set(s, y + if d.horse.get() != 0.0 { rearing(s) } else { 0.0 });
    // fight
    if m.st.at(s) == ADV && t.is_some() && m.flinch.at(s) < 0.5 {
        let fresh = |s: usize| now() - m.hitAt.at(s) < 1.05;
        if m.cd.at(s) < 0.3 && dd < d.reach.get() + tr && !fresh(s) { m.hitAt.set(s, now()) } // the swing starts before the blow lands
        if m.cd.at(s) < 0.0 && dd < d.reach.get() + if you { if weak { 2.2 } else { 0.5 } } else { tr } {
            m.cd.set(s, d.cd.get() * if you { 1.0 } else { 1.9 } * rng(0.8, 1.3));
            m.atk.set(s, 1.0);
            if !fresh(s) { m.hitAt.set(s, now() - 0.3) }
            if tall < 4.0 { shove(s, sin(m.yaw.at(s)), cos(m.yaw.at(s)), 1.5) }
            if you { if w.body.get() != 0.0 && d.atk.get() != 0.0 { later(0.18, Later::AtYou { s }) } }
            else if d.sweep.get() != 0.0 { sweep(s) }
            else {
                let q = t.unwrap().2 as usize;
                later(0.16, Later::Blow { s, q });
                let (ex, ez) = (m.x.at(s) - w.px.get(), m.z.at(s) - w.pz.get());
                if ex * ex + ez * ez < 2000.0 && chance() < 0.3 { let ring = m.kind(q).shield.get() != 0.0 && chance() < 0.6; tell(ev::CLASH, s as f64, &[m.x.at(s), m.z.at(s), ring as u8 as f64]) }
            }
        }
    }
    m.rcd.add(s, -dt);
    if ready_to_fire(s, t.is_some(), dd) && da.abs() < 0.4 && !m.veerOn.on(s) && m.rally.at(s) <= 0.0 && (d.rng.get() != BALL || m.sp.at(s) < 0.7) { shoot(s, t.unwrap().2, dd, true) }
    // pose
    m.gv.set(s, m.sp.at(s) + if m.sp.at(s) < -0.1 { -0.8 } else { 0.8 } * m.ls.at(s));
    let ws = m.gv.at(s).abs();
    m.ph.add(s, if tall > 4.0 { dt * ws * 1.1 } else { dt * 6.2832 * rate(if ws < m.turn.at(s) * 0.3 && tall < 2.0 { m.turn.at(s) * 0.3 } else { m.gv.at(s) }, tall > 2.0, m.seed.at(s)) / m.sc.at(s) });
    m.stride.ease(s, (ws * 0.27).min(1.15), 0.15);
    m.atk.set(s, (m.atk.at(s) - dt * 3.2).max(0.0));
    let st = m.st.at(s);
    m.cr.ease(s, crouch(s, if m.up.at(s) > 0.1 && v > 0.3 { 0.3 } else { 0.0 }), 1.0 - exp(-dt * 9.0));
    m.fear.ease(s, afraid(s), 1.0 - exp(-dt * 8.0));
    if w.broke(1) && side == 0 && st != FLEE { m.atk.set(s, 0.55 + 0.45 * sin(now() * 7.0 + m.seed.at(s) * 9.0)) }
}
fn afraid(s: usize) -> f64 {
    let m = &*M;
    match m.st.at(s) { COWER => 1.0, FLEE if m.kind(s).h.get() < 2.0 => 0.25 + 0.25 * m.seed.at(s), _ => if m.flinch.at(s) > 0.4 { 0.65 } else { braced(s) * 0.14 } }
}
/// The cheap fall of a man physics has not taken.
fn fall(s: usize, dt: f64) {
    let m = &*M;
    if m.done.on(s) { return }
    let d = m.kind(s);
    m.dt.add(s, dt);
    if m.air.on(s) {
        m.vy.add(s, -(15.0 * dt));
        m.x.add(s, m.vx.at(s) * dt);
        m.z.add(s, m.vz.at(s) * dt);
        m.y.add(s, m.vy.at(s) * dt);
        m.pitch.add(s, m.spin.at(s) * dt);
        let g = ground_at(s);
        if m.y.at(s) < g + 0.1 && m.vy.at(s) < 0.0 {
            m.air.set(s, 0);
            m.y.set(s, g);
            m.dt.set(s, 0.5);
            m.pitch.set(s, (round(m.pitch.at(s) / PI - 0.5) + 0.5) * PI);
            if chance() < 0.5 { tell(ev::PUFF, s as f64, &[m.x.at(s), g + 0.2, m.z.at(s)]) }
            m.done.set(s, 1);
        }
        return;
    }
    let k = clamp(m.dt.at(s) / if d.h.get() > 4.0 { 1.5 } else { 0.62 }, 0.0, 1.0);
    let e = k * k * (3.0 - 2.0 * k);
    if d.h.get() > 2.3 { m.roll.set(s, e * 1.45 * if m.spin.at(s) > 0.0 { 1.0 } else { -1.0 }); m.y.set(s, ground_at(s) + e * d.r.get() * 0.25) }
    else {
        let f = if cos(m.fall.at(s) - m.yaw.at(s)) >= 0.0 { 1.0 } else { -1.0 };
        m.pitch.set(s, f * 1.5 * e);
        m.roll.set(s, m.twist.at(s) * e);
        m.y.set(s, ground_at(s) + e * 0.14);
        m.x.add(s, sin(m.yaw.at(s)) * -f * -0.9 * dt * (1.0 - k));
    }
    if k >= 1.0 { m.done.set(s, 1) }
}
/// The wounded limp for the rear, sit down, and may not get up.
fn limp(s: usize, dt: f64) {
    let m = &*M;
    m.end.add(s, -dt);
    if m.end.at(s) < 0.0 { kill(s, &Blow::default()); return }
    m.lw.add(s, -dt);
    let go = m.lw.at(s) > 0.0 && m.cr.at(s) < 0.75;
    let w = if go { 0.55 + 0.5 * sin(m.ph.at(s)).max(0.0) } else { 0.0 };
    m.flinch.set(s, (m.flinch.at(s) - dt * 0.8).max(0.0));
    let da = wrap(m.fh.at(s) - m.yaw.at(s));
    if go { m.yaw.add(s, clamp(da, -dt * 1.6, dt * 1.6)) }
    m.sp.ease(s, w, 1.0 - exp(-dt * 6.0));
    m.x.add(s, sin(m.yaw.at(s)) * m.sp.at(s) * dt);
    m.z.add(s, cos(m.yaw.at(s)) * m.sp.at(s) * dt);
    slide(s, dt);
    hem(s, dt);
    let y = ground_at(s);
    m.y.set(s, y + climb(s, dt, 0.0));
    if off_field(m.x.at(s), m.z.at(s)) { m.st.set(s, GONE); return }
    m.gv.set(s, m.sp.at(s));
    m.ph.add(s, dt * 6.2832 * rate(m.sp.at(s), false, m.seed.at(s)) / m.sc.at(s));
    m.stride.ease(s, if go { 0.34 } else { 0.0 }, 0.1);
    m.atk.set(s, 0.0);
    m.cr.ease(s, if go { 0.3 + 0.14 * sin(m.ph.at(s)).max(0.0) } else { 1.02 }, 1.0 - exp(-dt * if go { 6.0 } else { 2.6 }));
    m.fear.ease(s, if go { 0.1 } else { 0.02 }, 0.1);
    m.roll.set(s, if go { 0.07 * sin(m.ph.at(s)) } else { m.roll.at(s) * 0.95 });
}

/* ---------- men at a distance ---------- */
/// About eight times a second: look, decide, strike.
fn far(s: usize) {
    let (m, w) = (&*M, wo());
    let d = m.kind(s);
    let (tall, shoots) = (d.h.get(), d.rng.get() != 0.0);
    let time = now();
    let since = time - m.nl.at(s);
    let e = if since == 0.0 { 0.13 } else { since }.min(0.5);
    let next = 0.125;
    m.nl.set(s, time);
    m.nx.set(s, time + next * (0.9 + 0.2 * m.seed.at(s)));
    m.cd.add(s, -e);
    m.rcd.add(s, -e);
    let (ex, ez) = (m.x.at(s) - w.px.get(), m.z.at(s) - w.pz.get());
    if ex * ex + ez * ez < w.near2.get() && w.play.get() != 0.0 || m.hot.at(s) > time { m.far.set(s, 0); m.nl.set(s, 0.0); return }
    if m.st.at(s) == HURT {
        m.end.add(s, -e);
        if m.end.at(s) < 0.0 { kill(s, &Blow::default()); return }
        m.lw.add(s, -e);
        let go = m.lw.at(s) > 0.0 && m.cr.at(s) < 0.75;
        m.sp.ease(s, if go { 0.75 } else { 0.0 }, 0.5);
        glide(s, sin(m.yaw.at(s)) * m.sp.at(s), cos(m.yaw.at(s)) * m.sp.at(s), if go { m.fh.at(s) } else { m.yaw.at(s) }, 1.6, next);
        m.stride.ease(s, if go { 0.34 } else { 0.0 }, 0.4);
        m.cr.ease(s, if go { 0.34 } else { 1.02 }, 0.4);
        m.fear.ease(s, 0.05, 0.4);
        m.roll.set(s, m.roll.at(s) * 0.7);
        if off_field(m.x.at(s), m.z.at(s)) { m.st.set(s, GONE) }
        m.mov.set(s, 1);
        return;
    }
    m.flinch.set(s, (m.flinch.at(s) - e * 1.3).max(0.0));
    m.th.add(s, -e);
    if m.th.at(s) < 0.0 { m.th.set(s, rng(0.5, 0.85)); think(s); if !m.live(s) { return } }
    let t = aim(s);
    let you = m.tp.on(s);
    let (x, z) = (m.x.at(s), m.z.at(s));
    let (mut dx, mut dz, mut dd) = (0.0, 0.0, 99.0);
    if let Some(t) = t { dx = t.0 - x; dz = t.1 - z; dd = hyp(dx, dz); if dd == 0.0 { dd = 1.0 } if !you { m.td.set(s, dd) } }
    let q = t.map_or(NONE, |t| t.2);
    let g = company_of(s);
    let rk = ranked(s).filter(|_| m.in_rank(s));
    let st = m.st.at(s);
    let (spd, yaw) = (m.spd.at(s), m.yaw.at(s));
    let (sy, cy) = (sin(yaw), cos(yaw));
    let (mut vx, mut vz, mut face) = (0.0, 0.0, yaw);
    let most = if tall > 2.0 { 3.0 } else { 5.0 };
    let foe = q >= 0 && m.live(q as usize);
    let reach = d.reach.get() + if q >= 0 { m.kind(q as usize).r.get() } else { 0.4 };
    let melee = st != FLEE && st != COWER && t.is_some() && dd < match rk { Some(g) => if g.rest.get() > 0.0 || st != ADV { 2.2 } else if g.ride.get() != 0.0 { 12.0 } else if m.row.at(s) < 2 { if g.inC.get() > 6.0 { 10.0 } else { 5.0 } } else { 2.7 }, None => 99.0 };
    let bg = m.bg.at(s);
    let behind = bg >= 0 && COS[bg as usize].on.get() != 0.0 && !(dd < 9.0);
    if st == FLEE {
        if m.fh.at(s).is_nan() { m.fh.set(s, g.map_or(m.hd.at(s), |g| g.hh.get()) + PI) }
        face = m.fh.at(s);
        let v = spd * if tall > 2.0 { 1.15 } else { 1.5 } * (0.85 + 0.3 * m.seed.at(s));
        vx = sy * v;
        vz = cy * v;
        if off_field(x, z) { m.st.set(s, GONE); return }
        if tall > 4.0 { amok(s, e) }
    } else if st == COWER {
    } else if st == BALK { face = if m.side.at(s) != 0 { atan2(-ex, -ez) } else { m.hd.at(s) }; vx = -sy * 0.9; vz = -cy * 0.9 }
    else if m.rally.at(s) > 0.0 { m.rally.add(s, -e); m.nv.least(s, 0.5); m.atk.set(s, 0.5 + 0.42 * sin(time * 6.5 + m.seed.at(s) * 9.0)) }
    else if behind {
        let b = &COS[bg as usize];
        let k = b.dep.get() + 7.0;
        let tx = b.x.get() - sin(b.hd.get()) * k - x;
        let tz = b.z.get() - cos(b.hd.get()) * k - z;
        let l = hyp(tx, tz);
        if l > 2.0 { let v = spd.min(l * 0.7); vx = tx / l * v; vz = tz / l * v; face = atan2(vx, vz) } else { face = b.hd.get() }
    } else if shoots && d.spd.get() == 0.0 { face = if t.is_some() { atan2(dx, dz) } else { m.hd.at(s) } }
    else if let (Some(g), false) = (rk, melee) {
        let (px, pz) = place(s);
        let (a, b) = (px - x, pz - z);
        let l = hyp(a, b);
        let (fx, fz, gv) = (sin(g.hd.get()), cos(g.hd.get()), g.v.get());
        vx = fx * gv + g.bx.get() + a * 1.1;
        vz = fz * gv + g.bz.get() + b * 1.1;
        let home = g.home.get() != 0.0;
        let mut v = hyp(vx, vz);
        let top = d.spd.get() * 1.35;
        if l < if m.set.on(s) { 0.55 } else { 0.25 } && gv.abs() < 0.05 && !home || v < 0.2 { m.set.set(s, 1); vx = 0.0; vz = 0.0; face = watch(s, g, t) }
        else {
            m.set.set(s, 0);
            if v > top { vx *= top / v; vz *= top / v; v = top }
            let fwd = vx * fx + vz * fz;
            if !home && (v < 1.1 || gv < 0.0 || fwd < 0.3 && l < 2.8) { face = watch(s, g, t); if v > 1.2 && l < 2.8 { vx *= 1.2 / v; vz *= 1.2 / v } } else { face = atan2(vx, vz) }
        }
    } else if t.is_some() && (st == ADV || rk.is_some()) {
        face = atan2(dx, dz);
        let stop = reach * 0.8;
        if shoots && rk.is_none() && dd < d.rd.get() && dd > 11.0 && !(m.blind.at(s) > time) && !(m.side.at(s) == 0 && w.charge(0)) {}
        else if dd > stop { let v = (spd * if dd < 18.0 { 1.2 } else { 0.8 }).min(0.5 + (dd - stop) * 2.0); vx = dx / dd * v; vz = dz / dd * v }
        if dd < 4.0 { let (rx, rz) = room(s); vx += rx * 2.2; vz += rz * 2.2 }
    } else if st == HOLD {
        let (a, b) = (m.hx.at(s) - x, m.hz.at(s) - z);
        let l = hyp(a, b);
        if l > 1.5 { vx = a / l * spd * 0.6; vz = b / l * spd * 0.6; face = atan2(vx, vz) }
    }
    if m.veerOn.on(s) { face = m.va.at(s); let v = d.spd.get() * 0.95; vx = sy * v; vz = cy * v; m.vt.add(s, -e); if m.vt.at(s) < 0.0 { m.veerOn.set(s, 0) } }
    if m.rear.at(s) > 0.0 { m.rear.add(s, -e) }
    if m.flinch.at(s) > 0.45 { vx *= 0.15; vz *= 0.15 }
    // blows
    if t.is_some() && m.flinch.at(s) < 0.5 && (st == ADV || rk.is_some()) && dd < reach + if you { 1.2 } else { 0.0 } {
        if m.cd.at(s) < 0.3 && !(time - m.hitAt.at(s) < 1.05) { m.hitAt.set(s, time) }
        if m.cd.at(s) < 0.0 {
            m.cd.set(s, d.cd.get() * 2.0 * rng(0.8, 1.3));
            m.atk.set(s, 1.0);
            if you { if w.body.get() != 0.0 && d.atk.get() != 0.0 { at_you(s) } } else if foe { strike(s, q as usize) }
        }
    }
    let lim = w.lane.get() + if st == FLEE { 2.0 } else { 0.0 };
    if m.x.at(s) > lim && vx > 0.0 || m.x.at(s) < -lim && vx < 0.0 { vx = 0.0 }
    hem(s, e);
    if any_walls() && (vx != 0.0 || vz != 0.0) { climb(s, e, hyp(vx, vz)); } else if m.up.at(s) != 0.0 { m.up.set(s, (m.up.at(s) - e * 3.0).max(0.0)) }
    glide(s, lerp(m.mx.at(s), vx, 0.65), lerp(m.mz.at(s), vz, 0.65), face, most, next);
    m.sp.set(s, m.mx.at(s) * sy + m.mz.at(s) * cy);
    m.ls.set(s, (m.mx.at(s) * cy - m.mz.at(s) * sy).abs());
    if ready_to_fire(s, t.is_some(), dd) && turn_by(atan2(dx, dz), m.yaw.at(s)).abs() < 0.4 && (d.rng.get() != BALL || m.sp.at(s).abs() < 0.7) { shoot(s, q, dd, false) }
    let st = m.st.at(s);
    m.cr.ease(s, crouch(s, 0.0), 0.65);
    m.fear.ease(s, afraid(s), 0.6);
    m.stride.ease(s, (m.gv.at(s).abs() * 0.27).min(1.15), 0.6);
    if m.atk.at(s) > 0.0 { m.mov.set(s, 1) }
    if w.broke(1) && m.side.at(s) == 0 && st != FLEE { m.atk.set(s, 0.55 + 0.45 * sin(time * 7.0 + m.seed.at(s) * 9.0)) }
}
/// Sets the speeds that carry him to his next decision.
fn glide(s: usize, vx: f64, vz: f64, face: f64, most: f64, t: f64) {
    let m = &*M;
    let tall = m.kind(s).h.get();
    m.mx.set(s, vx);
    m.mz.set(s, vz);
    m.wy.set(s, clamp(turn_by(face, m.yaw.at(s)) / t * 0.7, -most, most));
    let go = vx != 0.0 || vz != 0.0;
    let up = m.up.at(s) != 0.0;
    let loose = go || up || !m.level.on(s);
    m.mov.put(s, loose || m.wy.at(s) != 0.0 || m.atk.at(s) > 0.0);
    m.my.set(s, if loose { (height(m.x.at(s) + vx * t, m.z.at(s) + vz * t) + m.up.at(s) - m.y.at(s)) / t } else { 0.0 });
    m.level.put(s, !(go || up));
    if m.my.at(s).abs() > 9.0 { m.my.set(s, clamp(m.my.at(s), -9.0, 9.0)); m.level.set(s, 0) }
    let (sy, cy) = (sin(m.yaw.at(s)), cos(m.yaw.at(s)));
    let f = vx * sy + vz * cy;
    let l = (vx * cy - vz * sy).abs();
    m.gv.set(s, f + if f < -0.1 { -0.8 } else { 0.8 } * l);
    let ws = m.gv.at(s).abs();
    m.pv.set(s, if tall > 4.0 { ws * 1.1 } else if ws < 0.02 { 0.0 } else { 6.2832 * rate(m.gv.at(s), tall > 2.0, m.seed.at(s)) / m.sc.at(s) });
}
/// Elbow room in a press.
fn room(s: usize) -> (f64, f64) {
    let m = &*M;
    let (x, z, r) = (m.x.at(s), m.z.at(s), m.kind(s).r.get());
    let (mut rx, mut rz) = (0.0, 0.0);
    around(x, z, 1, |q| {
        if q == s { return }
        let (a, b) = (x - m.x.at(q), z - m.z.at(q));
        let e = a * a + b * b;
        let rr = (r + m.kind(q).r.get()) * 1.05;
        if e < rr * rr && e > 1e-5 { let l = e.sqrt(); let p = (rr - l) / l; rx += a * p; rz += b * p }
    });
    (rx, rz)
}

/* ---------- every step ---------- */
static BEAT: One<Cell<usize>> = One(Cell::new(0));
static SHARE: One<[Cell<f64>; MAX]> = One([const { Cell::new(0.0) }; MAX]);
pub fn reset_beat() { BEAT.set(0) }
/// Carries every far man along, two at a time in 64-bit so that the sums come out as they do in JavaScript.
/// Beyond a hundred metres every second step is smooth enough.
fn carry_all(dt: f64) {
    let (m, w) = (&*M, wo());
    let n = count();
    let (px, pz, beat) = (w.px.get(), w.pz.get(), BEAT.get());
    for i in 0..n {
        let on = m.far.on(i) && m.mov.on(i) && !m.done.on(i) && !matches!(m.st.at(i), GONE | WAIT | DEAD);
        SHARE[i].set(if !on { 0.0 } else { let (ex, ez) = (m.x.at(i) - px, m.z.at(i) - pz); if ex * ex + ez * ez > 1e4 { if (i + beat) & 1 == 0 { dt * 2.0 } else { 0.0 } } else { dt } });
    }
    let k = n.next_multiple_of(4);
    unsafe {
        // separate columns, so they cannot overlap
        let t = std::slice::from_raw_parts(SHARE.as_ptr() as *const f64, k);
        for (a, b) in [(&m.x, &m.mx), (&m.z, &m.mz), (&m.y, &m.my), (&m.yaw, &m.wy), (&m.ph, &m.pv)] {
            let a = std::slice::from_raw_parts_mut(a.ptr() as *mut f32, k);
            let b = std::slice::from_raw_parts(b.ptr(), k);
            for i in 0..k { a[i] = (a[i] as f64 + b[i] as f64 * t[i]) as f32 }
        }
        let a = std::slice::from_raw_parts_mut(m.atk.ptr() as *mut f32, k);
        for i in 0..k { let v = a[i] as f64 - t[i] * 3.2; a[i] = if v > 0.0 { v as f32 } else { 0.0 } }
    }
}
pub fn step(dt: f64) {
    let (m, w) = (&*M, wo());
    crate::crew::step_guns();
    BEAT.set((BEAT.get() + 1) % 6);
    carry_all(dt);
    let (px, pz) = (w.px.get(), w.pz.get());
    for i in 0..count() {
        if m.done.on(i) { continue }
        let st = m.st.at(i);
        if st == GONE || st == WAIT { continue }
        if matches!(st, STAND | COWER) && m.gc.at(i) >= 0 { crate::crew::step(i, dt); continue }
        if m.far.on(i) && st != DEAD {
            slide(i, dt);
            if now() >= m.nx.at(i) { far(i) }
            continue;
        }
        if st != DEAD {
            m.nl.add(i, -dt);
            if m.nl.at(i) < 0.0 {
                m.nl.set(i, 0.35 + 0.2 * m.seed.at(i));
                let (ex, ez) = (m.x.at(i) - px, m.z.at(i) - pz);
                if ex * ex + ez * ez > w.near2.get() * 1.25 + 20.0 && !(m.hot.at(i) > now()) && !m.veerOn.on(i) {
                    m.far.set(i, 1);
                    m.nx.set(i, 0.0);
                    m.nl.set(i, now());
                    m.mx.set(i, sin(m.yaw.at(i)) * m.sp.at(i));
                    m.mz.set(i, cos(m.yaw.at(i)) * m.sp.at(i));
                    m.my.set(i, 0.0);
                    m.wy.set(i, 0.0);
                    m.mov.set(i, 1);
                    m.level.set(i, 0);
                    m.pitch.set(i, 0.0);
                    m.roll.set(i, 0.0);
                    m.x.add(i, m.mx.at(i) * dt);
                    m.z.add(i, m.mz.at(i) * dt);
                    m.y.set(i, ground_at(i));
                    continue;
                }
            }
        }
        full(i, dt);
    }
}
