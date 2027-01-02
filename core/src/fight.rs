//! Blows, shots, wounds, deaths and fear. Ported from army.js, ranks.js and game.js.
use crate::base::*;
use crate::cover;
use crate::crew;
use crate::event::{self as ev, tell};
use crate::land::height;
use crate::men::*;
use crate::near::*;
use std::cell::{Cell, RefCell};

/// How a man was struck. NaN: not said.
#[derive(Clone, Copy)]
pub struct Blow { pub you: bool, pub dir: f64, pub bx: f64, pub bz: f64, pub hy: f64, pub f: f64, pub v: Option<[f64; 3]> }
impl Default for Blow { fn default() -> Self { let n = f64::NAN; Blow { you: false, dir: n, bx: n, bz: n, hy: n, f: n, v: None } } }
impl Blow { pub fn from(dir: f64) -> Self { Blow { dir, ..Default::default() } } }

pub const DEADLY: f64 = 0.11;
pub fn shove(s: usize, x: f64, z: f64, f: f64) { let m = &*M; let f = f / if m.kind(s).h.get() > 2.0 { 3.0 } else { 1.0 }; m.kx.add(s, x * f); m.kz.add(s, z * f) }
pub fn slide(s: usize, dt: f64) {
    let m = &*M;
    if m.kx.at(s) == 0.0 && m.kz.at(s) == 0.0 { return }
    m.x.add(s, m.kx.at(s) * dt);
    m.z.add(s, m.kz.at(s) * dt);
    let k = exp(-dt * 6.5);
    m.kx.set(s, m.kx.at(s) * k);
    m.kz.set(s, m.kz.at(s) * k);
    if m.kx.at(s).abs() + m.kz.at(s).abs() < 0.04 { m.kx.set(s, 0.0); m.kz.set(s, 0.0) }
}
fn company(g: i32) -> Option<&'static Company> { (g >= 0).then(|| &COS[g as usize]) }
/// In the ranks of a company that still stands.
#[inline(always)] pub fn ranked(s: usize) -> Option<&'static Company> { let m = &*M; if m.row.at(s) < 0 { return None } company(m.g.at(s)).filter(|g| g.on.get() != 0.0) }
/// Shoulder to shoulder, men bear more.
fn bond(s: usize) -> f64 { if ranked(s).is_some() { 0.5 } else { 1.0 } }

/* ---------- death ---------- */
pub fn kill(s: usize, o: &Blow) {
    let m = &*M;
    if m.st.at(s) == DEAD { return }
    m.was.set(s, m.st.at(s));
    m.st.set(s, DEAD);
    m.dt.set(s, 0.0);
    m.fall.set(s, if o.v.is_some() { 0.0 } else if !o.dir.is_nan() { o.dir } else { rnd(6.28) });
    m.spin.set(s, rng(-7.0, 7.0));
    m.twist.set(s, rng(-0.5, 0.5));
    m.p0.set(s, rnd(6.28));
    m.p1.set(s, rng(0.3, 1.1));
    m.p2.set(s, rng(0.0, 0.8));
    m.p3.set(s, rng(0.0, 0.5));
    m.p4.set(s, rng(0.0, 0.9));
    m.posedOn.put(s, true);
    if let Some(v) = o.v { m.vx.set(s, v[0]); m.vy.set(s, v[1]); m.vz.set(s, v[2]); m.air.put(s, true) }
    let v = o.v.unwrap_or([0.0; 3]);
    let flags = o.you as u8 + 2 * o.v.is_some() as u8 + 4 * !o.dir.is_nan() as u8 + 8 * m.out.at(s);
    tell(ev::DEATH, s as f64, &[flags as f64, o.dir, o.bx, o.bz, o.hy, o.f, v[0], v[1], v[2]]);
    if chance() < if o.you { 0.35 } else { 0.14 } { tell(ev::CRY, s as f64, &[(m.kind(s).h.get() > 2.2) as u8 as f64]) }
    let side = m.side.at(s);
    let (sx, sz) = (m.x.at(s), m.z.at(s));
    around(sx, sz, 3, |q| {
        let (ex, ez) = (m.x.at(q) - sx, m.z.at(q) - sz);
        if m.side.at(q) == side && m.live(q) && ex * ex + ez * ez < 25.0 { m.nv.add(q, -(0.075 * (1.3 - m.disc.at(q)) * if o.you { 1.5 } else { 0.4 } * bond(q))) }
    });
    if !m.out.on(s) || m.gc.at(s) >= 0 { tally(s, o) }
    if m.gc.at(s) >= 0 { crew::lost(s, o.you) }
    if m.kind(s).gun.get() != 0.0 { silence(s, o) }
}
/// A man out of the fight: the page keeps the score, the armies take it to heart.
fn tally(s: usize, o: &Blow) {
    let (m, w) = (&*M, wo());
    let side = m.side.at(s);
    tell(ev::TALLY, s as f64, &[o.you as u8 as f64]);
    if o.you && side == 0 { dismay(s) }
    if o.you && side != 0 { w.zeal.set((w.zeal.get() + 0.05).min(1.0)) } // stats.zeal, which the page raises by as much when it hears of it
    if side != 0 && m.boss.on(s) { shock(m.x.at(s), m.z.at(s), 400.0, 0.75, 5, 1) }
}
/// One of yours has gone down by your hand. Those who saw it are shaken, draw back from the body and stare at you.
fn dismay(s: usize) {
    let m = &*M;
    let (x, z) = (m.x.at(s), m.z.at(s));
    for j in gi(z - 15.0)..=gi(z + 15.0) { for i in gi(x - 15.0)..=gi(x + 15.0) { square(j, i, |q| {
        if m.side.at(q) != 0 || !m.live(q) { return }
        let (ex, ez) = (m.x.at(q) - x, m.z.at(q) - z);
        let e = ex * ex + ez * ez;
        if e >= 225.0 || q == s { return }
        let d = e.sqrt();
        let k = 1.0 - d / 17.0;
        m.nv.add(q, -(0.16 * k * (1.3 - m.disc.at(q))));
        m.flinch.least(q, 0.55 * k);
        if d < 4.0 && m.kind(q).h.get() < 2.0 { let a = atan2(ex, ez); shove(q, sin(a), cos(a), 1.4) }
        if (m.td.at(q) > 4.5 || m.td.at(q) == 0.0) && chance() < 0.8 { m.gl.set(q, now() + rng(1.3, 3.4)); m.glA.set(q, now() + rng(0.1, 0.45)) }
    }) } }
}
/// A gun is silenced when its crew is down. A shell that wrecks it takes the men beside it too.
fn silence(s: usize, o: &Blow) {
    let m = &*M;
    let bed = m.kind(s).bed.get() != 0.0;
    let wreck = m.kind(s).wreck.get();
    if wreck >= 0.0 { m.kind.set(s, wreck as u8) }
    m.air.set(s, 0);
    m.done.set(s, 1);
    m.pitch.set(s, if bed { 0.0 } else { rng(-0.03, 0.03) });
    m.roll.set(s, if bed { 0.0 } else { rng(0.02, 0.06) * if m.spin.at(s) > 0.0 { 1.0 } else { -1.0 } });
    m.y.set(s, ground_at(s) - 0.04);
    m.posedOn.set(s, 0);
    tell(ev::WRECK, s as f64, &[]);
    for q in crew::hands(s).unwrap_or_default() {
        if m.gc.at(q) != s as i32 { continue }
        m.gc.set(q, NONE);
        if m.live(q) {
            tally(q, o);
            let b = match o.v { Some(v) => Blow { v: Some([v[0] + rng(-2.0, 2.0), v[1] * rng(0.6, 1.2), v[2] + rng(-2.0, 2.0)]), ..Default::default() }, None => Blow::from(rnd(6.28)) };
            kill(q, &b);
        }
    }
}
/// Takes `dmg` from a man. True if that put him out of the fight.
pub fn hurt(s: usize, dmg: f64, o: &Blow) -> bool {
    let m = &*M;
    if !m.hittable(s) { return false }
    m.hp.add(s, -dmg);
    m.nv.add(s, -(0.12 * (1.2 - m.disc.at(s))));
    if m.hp.at(s) <= 0.0 { if !maim(s, o) { kill(s, o) } else if m.gc.at(s) >= 0 { crew::lost(s, o.you) } return true }
    false
}
/// Some who would fall are only out of the fight.
fn maim(s: usize, o: &Blow) -> bool {
    let m = &*M;
    let d = m.kind(s);
    if m.st.at(s) == HURT || m.boss.on(s) || d.h.get() > 2.0 || d.gun.get() != 0.0 || o.v.is_some() || o.hy > 1.45 || chance() > if o.you { 0.13 } else { 0.2 } { return false }
    tally(s, o);
    m.st.set(s, HURT);
    m.hp.set(s, 0.1);
    m.out.set(s, 1);
    m.lw.set(s, if rnd(1.0) < 0.62 { rng(7.0, 26.0) } else { 0.0 });
    m.end.set(s, if chance() < 0.5 { rng(14.0, 45.0) } else { 1e9 });
    m.fh.set(s, company(m.g.at(s)).map_or(m.hd.at(s), |g| g.hh.get()) + PI + rng(-0.4, 0.4));
    m.flinch.set(s, 1.0);
    m.viaOn.set(s, 0);
    m.rally.set(s, 0.0);
    true
}

/* ---------- nerve ---------- */
pub const SCARES: &str = "gun,blast,air,beast,machine,boss,arrival";
static HABIT: One<[[Cell<f64>; 16]; 2]> = One([const { [const { Cell::new(0.0) }; 16] }; 2]);
pub fn forget() { for a in HABIT.iter() { for h in a { h.set(0.0) } } }
/// Everything loud, bright or impossible costs nerve. The first time is the worst; armies slowly get used to it. `who`: a side, or 2 for both.
pub fn shock(x: f64, z: f64, r: f64, amt: f64, kind: usize, who: usize) {
    let m = &*M;
    startle(x, z, (r * 0.6).min(34.0), kind);
    for side in 0..2 {
        if who < 2 && who != side { continue }
        let h = HABIT[side][kind & 15].get();
        let f = if side != 0 { 1.0 } else if kind == 0 { 0.14 } else { 0.5 } / (1.0 + h);
        HABIT[side][kind & 15].set((h + 0.012 * amt * if kind == 0 { 1.0 } else { 6.0 }).min(2.4));
        within(x, z, r, |s| {
            if m.side.at(s) as usize != side || !m.live(s) { return }
            let d = m.away(s, x, z);
            if d > r { return }
            let k = amt * f * (1.0 - d / r) * (1.2 - m.disc.at(s)) * 0.72 * bond(s);
            m.nv.add(s, -k);
            if k > 0.1 { m.flinch.least(s, (k * 2.2).min(1.0)) }
            if k > 0.28 && chance() < 0.12 { tell(ev::CRY, s as f64, &[0.0]) }
        });
    }
}

/* ---------- horses and elephants ---------- */
/// A horse will not run onto a steady line of points. Most stop, rear and wheel away. Some press home, and that hurts.
pub fn refuse(s: usize, q: i32) {
    let m = &*M;
    if m.chg.at(s) > now() { return }
    m.chg.set(s, now() + 3.0);
    if q < 0 { return }
    let q = q as usize;
    if m.kind(q).h.get() > 2.0 || matches!(m.st.at(q), FLEE | COWER | BALK) || m.fr.at(q) < 2.0 || cos(m.yaw.at(q) - m.yaw.at(s)) > -0.2 { return }
    let p = if m.kind(q).pike.get() != 0.0 { 0.72 } else { 0.42 };
    if m.boss.on(s) || chance() > p {
        let y = m.yaw.at(s);
        shove(q, sin(y), cos(y), 5.0);
        m.flinch.set(q, 1.0);
        let (qx, qz) = (m.x.at(q), m.z.at(q));
        within(qx, qz, 1.7, |e| {
            let (ex, ez) = (m.x.at(e) - qx, m.z.at(e) - qz);
            if e != q && m.side.at(e) == m.side.at(q) && m.live(e) && m.kind(e).h.get() < 2.0 && ex * ex + ez * ez < 2.6 { let a = sin(y) + rng(-0.5, 0.5); shove(e, a, cos(y) + rng(-0.5, 0.5), 3.0); m.flinch.set(e, 0.7) }
        });
        return;
    }
    let a = m.yaw.at(s) + if chance() < 0.5 { 1.0 } else { -1.0 } * rng(1.7, 2.5);
    baulk(s, a, rng(1.8, 3.0));
}
pub fn baulk(s: usize, a: f64, t: f64) {
    let m = &*M;
    m.rear.set(s, rng(0.85, 1.15));
    m.r0.set(s, m.rear.at(s));
    veer(s, a, t);
    if chance() < 0.5 { tell(ev::NEIGH, s as f64, &[m.x.at(s), m.z.at(s)]) }
}
pub fn veer(s: usize, a: f64, t: f64) { let m = &*M; m.va.set(s, a); m.vt.set(s, t); m.veerOn.set(s, 1) }
fn startle(x: f64, z: f64, r: f64, kind: usize) {
    if kind != 1 && kind != 2 { return }
    let m = &*M;
    within(x, z, r, |s| {
        if m.kind(s).horse.get() == 0.0 || !m.live(s) || m.veerOn.on(s) { return }
        let d = m.away(s, x, z);
        if d < r && chance() < 1.1 - d / r {
            let a = atan2(m.x.at(s) - x, m.z.at(s) - z) + rng(-0.5, 0.5);
            if chance() < 0.45 && m.sp.at(s) < 9.0 { baulk(s, a, rng(1.6, 3.2)) } else { veer(s, a, rng(1.2, 2.8)) }
        }
    });
}
/// Height and tilt while rearing. The model turns about its feet, so it is lifted to keep the hind hooves down.
pub fn rearing(s: usize) -> f64 {
    let m = &*M;
    let k = if m.rear.at(s) > 0.0 { sin(clamp(m.rear.at(s) / m.r0.at(s), 0.0, 1.0) * PI) } else { 0.0 };
    m.rk.set(s, k);
    if now() - m.posed.at(s) < 0.1 { m.pitch.set(s, 0.0); return 0.0 } // close by, anim.js lifts the forelegs instead
    m.pitch.set(s, -0.62 * k);
    sin(0.62 * k) * 1.05 * m.sc.at(s)
}
/// A terrified elephant does not care whose army it is in.
pub fn amok(s: usize, dt: f64) {
    let m = &*M;
    m.am.add(s, -dt);
    if m.am.at(s) > 0.0 { return }
    m.am.set(s, 0.7);
    let (sx, sz) = (m.x.at(s), m.z.at(s));
    let mut n = 0;
    within(sx, sz, 2.2, |q| {
        let (ex, ez) = (m.x.at(q) - sx, m.z.at(q) - sz);
        if q == s || !m.live(q) || m.kind(q).h.get() >= 4.0 || ex * ex + ez * ez >= 4.4 { return }
        n += 1;
        if n > 2 { return }
        let low = m.kind(q).h.get() < 2.0;
        if low && n < 2 && chance() < 0.6 { let y = m.yaw.at(s); let v = [rng(-3.0, 3.0) + sin(y) * 4.0, rng(2.0, 5.0), rng(-3.0, 3.0) + cos(y) * 4.0]; kill(q, &Blow { v: Some(v), ..Default::default() }) }
        else if low { shove(q, ex, ez, 2.5); m.flinch.set(q, 1.0) }
        else { let a = rnd(6.28); baulk(q, a, 2.0) }
    });
}

/* ---------- blows ---------- */
pub fn felled(s: usize, q: usize) -> bool {
    let m = &*M;
    let z = zeal();
    chance() < DEADLY * m.kind(s).atk.get() * (1.0 - m.kind(q).def.get()) * match m.st.at(q) { COWER | FLEE => 2.6, BALK => 1.4, _ => 1.0 } * if m.side.at(s) != 0 { 0.68 - 0.27 * z } else { 1.1 + 0.34 * z }
}
/// With friendly fire on, your own side fights harder while you keep felling the enemy.
fn zeal() -> f64 { if wo().ff.get() != 0.0 { wo().zeal.get() } else { 0.0 } }
/// Between men far off: the blow lands as it is struck.
pub fn strike(s: usize, q: usize) {
    let m = &*M;
    if cover::walled(s, q) { return }
    if m.kind(s).sweep.get() != 0.0 { sweep(s); return }
    m.flinch.least(q, rng(0.1, 0.3));
    if felled(s, q) { hurt(q, 1.0, &Blow { dir: atan2(m.x.at(q) - m.x.at(s), m.z.at(q) - m.z.at(s)), bx: sin(m.yaw.at(s)), bz: cos(m.yaw.at(s)), ..Default::default() }); }
}
/// An elephant's swing: one or two go flying, the others only reel.
pub fn sweep(s: usize) {
    let m = &*M;
    m.cd.set(s, m.cd.at(s) * 2.0);
    let mut n = 0;
    let r = m.kind(s).sweep.get();
    let (sx, sz, y) = (m.x.at(s), m.z.at(s), m.yaw.at(s));
    around(sx, sz, 2, |q| {
        if m.side.at(q) == m.side.at(s) || !m.live(q) || m.away(q, sx, sz) > r { return }
        if m.kind(q).h.get() < 2.0 && n < 2 && chance() < 0.45 { n += 1; let v = [rng(-5.0, 5.0) + sin(y) * 5.0, rng(4.0, 8.0), rng(-5.0, 5.0) + cos(y) * 5.0]; kill(q, &Blow { v: Some(v), ..Default::default() }) }
        else { shove(q, m.x.at(q) - sx, m.z.at(q) - sz, 2.0); m.flinch.least(q, 0.8); m.nv.add(q, -0.06) }
    });
}

/* ---------- things that happen a little later ---------- */
#[derive(Clone, Copy)]
pub enum Later { Blow { s: usize, q: usize }, AtYou { s: usize }, Ease { co: usize } }
static LATER: One<RefCell<Vec<(f64, Later)>>> = One(RefCell::new(Vec::new()));
pub fn later(t: f64, what: Later) { LATER.borrow_mut().push((t, what)) }
pub fn nothing_later() { LATER.borrow_mut().clear() }
pub fn step_later(dt: f64) {
    let m = &*M;
    let mut i = LATER.borrow().len();
    while i > 0 {
        i -= 1;
        let what = { let mut l = LATER.borrow_mut(); l[i].0 -= dt; if l[i].0 > 0.0 { continue } l.remove(i).1 };
        match what {
            Later::Blow { s, q } => {
                if !m.live(s) || !m.live(q) || cover::walled(s, q) { continue }
                let y = m.yaw.at(s);
                shove(q, sin(y), cos(y), if m.kind(s).h.get() > 2.0 { 4.0 } else { rng(0.6, 2.1) });
                m.flinch.least(q, rng(0.1, 0.38));
                if felled(s, q) { hurt(q, 1.0, &Blow { dir: atan2(m.x.at(q) - m.x.at(s), m.z.at(q) - m.z.at(s)), bx: sin(y), bz: cos(y), ..Default::default() }); }
            }
            Later::AtYou { s } => if m.live(s) && wo().alive.get() != 0.0 { at_you(s) },
            Later::Ease { co } => COS[co].on2.set(COS[co].on2.get() - 0.6),
        }
    }
}
/// A blow, bite or butt that reaches you. Marked 2: the page limits how many of these land in a second, which it does not do with shots.
pub fn at_you(s: usize) { let m = &*M; let h = m.kind(s).h.get(); let n = if h > 4.0 { 55.0 } else if h > 2.0 { 17.0 } else { 9.0 } * wo().melee.get(); tell(ev::HIT, s as f64, &[n, m.x.at(s), m.z.at(s), 2.0]) }
pub fn hit_you(n: f64, x: f64, z: f64, who: f64, ting: bool) { tell(ev::HIT, who, &[n, x, z, ting as u8 as f64]) }

/* ---------- shooting ---------- */
/// An explosion. Returns how many of the side it was meant for it put out of the fight; with friendly fire on it can strike anyone.
/// `you`: it is your doing. `small` ones are the bursts of cannon shells from the air.
pub fn blast(x: f64, y: f64, z: f64, r: f64, pow: f64, side: u8, small: bool, you: bool) -> usize {
    let m = &*M;
    let mut n = 0;
    within(x, z, r + 2.0, |s| {
        let meant = m.side.at(s) == side;
        if !meant && wo().ff.get() == 0.0 || !m.hittable(s) { return }
        let d = m.kind(s);
        let h = d.h.get();
        let (dx, dz) = (m.x.at(s) - x, m.z.at(s) - z);
        let dy = ((m.y.at(s) + h / 2.0 - y).abs() - h / 2.0).max(0.0);
        let far = (dx * dx + dz * dz + dy * dy).sqrt() - d.r.get() * 0.7;
        if far > if meant { r } else { r * 0.66 } { return }
        let k = 1.0 - far.max(0.0) / r;
        let shut = if cover::hit(x, y + 0.5, z, m.x.at(s), m.y.at(s) + h * 0.6, m.z.at(s), 0.5, 0.3) >= 0.0 { 0.2 } else { 1.0 }; // a wall takes most of it
        let mut l = hyp(dx, dz);
        if l == 0.0 { l = 1.0 }
        let low = if m.side.at(s) == 0 && m.cr.at(s) > 0.6 { 0.3 } else { 1.0 };
        let big = h > 2.0;
        let f = (3.0 + 10.0 * k) * (r / 6.0).min(1.3) / if big { 2.2 } else { 1.0 };
        let v = [dx / l * f + rng(-1.0, 1.0), rng(3.0, 6.0) * (0.5 + k) * (r / 5.0).min(1.35) / if big { 1.8 } else { 1.0 }, dz / l * f + rng(-1.0, 1.0)];
        if hurt(s, if small { 5.0 } else { 14.0 } * pow * shut * (0.25 + k) * low, &Blow { you, v: Some(v), ..Default::default() }) && meant { n += 1 }
    });
    n
}
static BANG: One<Cell<f64>> = One(Cell::new(0.0));
pub fn quiet() { BANG.set(0.0) }
/// A volley is hundreds of shots in the same moment. Lets through as many as an ear can tell apart: nearly all close by, few from afar.
pub fn loud(e: f64) -> bool {
    let (t, b) = (now(), BANG.get());
    let yes = t < b || t - b > if e < 20.0 { 0.04 } else if e < 60.0 { 0.08 } else { 0.14 };
    if yes { BANG.set(t) }
    yes
}
/// Musket companies fire by rank. Archers loose as they please. Returns the seconds to the next shot.
pub fn volley(s: usize) -> f64 {
    let m = &*M;
    let d = m.kind(s);
    let cd = d.rcd.get();
    if d.rng.get() != BALL || ranked(s).is_none() { return cd * rng(1.5, 2.5) }
    let p2 = cd * 2.0;
    let ph = (m.row.at(s) % 3) as f64 / 3.0 * p2;
    let mut n = p2 - (((now() - ph) % p2) + p2) % p2;
    if n < p2 * 0.45 { n += p2 }
    n + rnd(0.32)
}
/// Nobody shoots into the wall in front of his own nose: he holds his weapon over the top of it, or waits, and a company that sees nothing but wall goes on.
pub fn shoot(s: usize, t: i32, dd: f64, near: bool) {
    let (m, w) = (&*M, wo());
    let (tx, ty, tz) = if t == YOU { (w.px.get(), w.py.get() + if w.apache.get() != 0.0 { 0.0 } else { 1.0 }, w.pz.get()) } else { let t = t as usize; (m.x.at(t), m.y.at(t) + 1.0, m.z.at(t)) };
    let up = cover::nose(s, tx, tz, dd, ty);
    if up == 0.0 {
        m.rcd.set(s, rng(0.7, 1.5));
        m.blind.set(s, now() + 2.0);
        if let Some(g) = company(m.g.at(s)) { g.bl.set(g.bl.get() + 1.0) }
        return;
    }
    if m.kind(s).gun.get() != 0.0 && crew::serving(s) == 0 { m.rcd.set(s, 1.0); return }
    m.rcd.set(s, volley(s) * crew::pace(s));
    if near { crate::shots::loose(s, t, dd, up) } else { fire(s, t, dd, up) }
}
/// Shooting far from you. Arrows fly, fewer than are loosed; musket balls are too quick to see, so only the smoke and the man who falls are real.
fn fire(s: usize, t: i32, dd: f64, up: f64) {
    let m = &*M;
    let w = wo();
    let k = m.kind(s).rng.get();
    if k == SHELL { crate::shots::loose(s, t, dd, up); return }
    m.shotAt.set(s, now());
    m.atk.set(s, 0.0);
    if k == ARROW { if chance() < if crate::shots::flying() < 500 { 0.5 } else { 0.2 } { crate::shots::loose(s, t, dd, up) } return }
    let smoke = chance() < 0.4;
    let flash = chance() < 0.5;
    let bang = loud(m.away(s, w.px.get(), w.pz.get()));
    if smoke || flash || bang { tell(ev::MUSKET, s as f64, &[smoke as u8 as f64, flash as u8 as f64, bang as u8 as f64]) }
    if t == YOU { if chance() < 0.1 && cover::open(s, YOU) { hit_you(13.0 * w.ball.get() * if w.shot.get() < 1.0 { w.shot.get() } else { 1.0 }, m.x.at(s), m.z.at(s), s as f64, false) } return }
    let mut q = t as usize;
    if let Some(f) = company(m.g.at(q)) { if f.on.get() != 0.0 {
        let c = (chance() * f.cols.get()) as usize;
        let e = crate::company::man_at(m.g.at(q), c, if chance() < 0.7 { 0 } else { 1 });
        if e >= 0 { let e = e as usize; if (m.x.at(e) - m.x.at(s)).abs() + (m.z.at(e) - m.z.at(s)).abs() < dd * 1.8 { q = e } }
    } }
    if m.live(q) && chance() < if m.side.at(s) != 0 { 0.06 - 0.024 * zeal() } else { 0.11 + 0.035 * zeal() } * (1.0 - dd / 80.0) && cover::open(s, q as i32) { hurt(q, 1.0, &Blow::from(m.yaw.at(s))); }
    else if m.live(q) { m.nv.add(q, -0.015) }
}
pub fn ground_at(s: usize) -> f64 { let m = &*M; height(m.x.at(s), m.z.at(s)) }
