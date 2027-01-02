//! Falling bodies, dropped kit and clods of earth, with the Rapier engine linked in. Ported from ragdoll.js: the same bones, joints,
//! weights, damping and order of events, so a body falls as it did with the JavaScript package.
//!
//! This part knows nothing of the men in the columns. It is told what to do and answers with reports, so it can run in the same
//! module as the battle or in a second copy of it on another core.
use crate::base::{chance, rng, One};
use rapier3d::prelude::*;
use std::cell::RefCell;
use std::collections::HashMap;

pub const BONES: usize = 28;
/// Numbers in one body's row of the bone picture: three rows of four for every bone.
pub const ROW: usize = BONES * 12;
/// Bodies that can move at once, and bodies that can lie where they fell with their pose kept.
pub const LIVE: usize = 48;
pub const ROWS: usize = 864; // RING in ragdoll.js; the rows after it are its store of ways to lie
const CLODS: usize = 90;
const STAT: u32 = 1 << 15;
const LOOSE: u32 = 1 << 14;
const PROP: u32 = 1 << 13;
const BITS: u32 = 13;
const SIZE: f32 = 560.0;

#[derive(Clone, Copy)]
enum Form { Cap { a: Vec3, c: Vec3, r: f32 }, Ball { c: Vec3, r: f32 }, Box { c: Vec3, h: Vec3, e: f32 } }
use rapier3d::math::{Pose, Rotation, Vector as Vec3};
#[derive(Clone)]
struct Part { b: usize, m: f32, par: Option<usize>, an: Vec3, hinge: Option<Vec3>, lim: Option<[[f32; 2]; 3]>, loose: bool, long: bool, c: Vec3, col: Vec<Form> }
#[derive(Clone, Default)]
struct Spec { parts: Vec<Part>, ride: bool, bow: bool }
/// Three rows of four: turns and moves a point.
pub type Mat = [f32; 12];
struct Limb { b: RigidBodyHandle, p: Part, horse: bool }
struct Doll { man: i32, kind: usize, slot: usize, k: f32, wall: u32, mb: u32, hb: u32, age: f32, v: f32, t: f32, split: f32, still: bool, calm: bool, limbs: Vec<Limb>, hang: Vec<(usize, usize)>, feet: Option<[Mat; 2]>, at: Vec3 }
/// A body that has settled: where its parts were, so that a later blast can wake it.
struct Lying { man: i32, kind: usize, k: f32, x: f32, z: f32, wall: u32, hang: Vec<(usize, usize)>, feet: Option<[Mat; 2]>, at: Vec<(usize, Vec3, Rotation)> }
struct Clod { b: RigidBodyHandle, left: f32, s: f32 }

struct Ground {
    world: PhysicsWorld, rise: Vec<f32>, specs: HashMap<usize, Spec>, live: Vec<Doll>, lying: Vec<Option<Lying>>, free: Vec<usize>, next: usize,
    owner: HashMap<ColliderHandle, (i32, usize)>, side: usize, clods: Vec<Option<Clod>>, ci: usize, tank: Option<RigidBodyHandle>, hull: f32, ready: bool,
}
impl Default for Ground { fn default() -> Self { Ground { world: PhysicsWorld::new(), rise: vec![], side: 0, specs: HashMap::new(), live: vec![], lying: vec![], free: vec![], next: LIVE, owner: HashMap::new(), clods: vec![], ci: 0, tank: None, hull: 0.0, ready: false } } }
static G: One<RefCell<Option<Ground>>> = One(RefCell::new(None));
/// The rows of the moving bodies, ready for the graphics card.
static PICTURE: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));
/// Reports, 8 numbers each: what, man, row, x, y, z, and for a body come to rest the place of its row in SETTLED.
static REPORTS: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));
static SETTLED: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));
static EARTH: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));
pub const MOVED: f32 = 1.0; // his body is in this row, its hips here
pub const RESTED: f32 = 2.0; // from now on this row holds him
pub const PLAIN: f32 = 3.0; // he goes back to the cheap pose
pub const BLOOD: f32 = 4.0; // a shot struck flesh here
fn report(what: f32, man: i32, row: usize, p: Vec3, n: usize) { REPORTS.borrow_mut().extend([what, man as f32, row as f32, p.x, p.y, p.z, n as f32, 0.0]) }
fn with<T>(f: impl FnOnce(&mut Ground) -> T) -> T { f(G.borrow_mut().get_or_insert_with(Ground::default)) }
fn groups(m: u32, f: u32) -> InteractionGroups { InteractionGroups::new(Group::from_bits_truncate(m), Group::from_bits_truncate(f & 0xffff), InteractionTestMode::And) }
fn r(a: f32, b: f32) -> f32 { rng(a as f64, b as f64) as f32 }
fn v3(x: f32, y: f32, z: f32) -> Vec3 { Vec3::new(x, y, z) }

/* ---------- the ground ---------- */
/// A new, empty field. `rise` is the drawn ground: a square of heights over 560 m, x outside, z inside.
pub fn reset(rise: &[f32]) {
    with(|g| {
        g.world = PhysicsWorld::new();
        g.world.gravity = v3(0.0, -11.0, 0.0);
        g.world.integration_parameters.num_solver_iterations = 6;
        g.rise = rise.to_vec();
        g.live.clear();
        g.lying = (0..ROWS).map(|_| None).collect();
        g.next = LIVE;
        g.free = (0..LIVE).rev().collect();
        g.owner.clear();
        g.clods = (0..CLODS).map(|_| None).collect();
        g.ci = 0;
        g.tank = None;
        g.hull = 0.0;
        g.ready = true;
        g.side = (rise.len() as f64).sqrt() as usize;
        let h = Array2::new(g.side, g.side, rise.to_vec());
        fixed(g, ColliderBuilder::heightfield(h, v3(SIZE, 1.0, SIZE)), STAT);
    });
    PICTURE.borrow_mut().resize(LIVE * ROW, 0.0);
    REPORTS.borrow_mut().clear();
    SETTLED.borrow_mut().clear();
}
pub fn ready() -> bool { with(|g| g.ready) }
fn fixed(g: &mut Ground, c: ColliderBuilder, bit: u32) { g.world.insert_collider(c.collision_groups(groups(bit, 0xffff)).friction(1.0).restitution(0.02), None); }
/// Something that stands on the field: 0 a box (half sizes), 1 an upright drum (half height, radius), 2 a rock (points of its hull).
pub fn solid(what: u32, p: [f32; 3], q: [f32; 4], v: &[f32]) {
    with(|g| {
        let c = match what {
            0 => Some(ColliderBuilder::cuboid(v[0], v[1], v[2])),
            1 => Some(ColliderBuilder::cylinder(v[0], v[1])),
            _ => ColliderBuilder::convex_hull(&v.chunks_exact(3).map(|p| v3(p[0], p[1], p[2])).collect::<Vec<_>>()),
        };
        if let Some(c) = c { fixed(g, c.position(Pose::from_parts(v3(p[0], p[1], p[2]), Rotation::from_xyzw(q[0], q[1], q[2], q[3]))), PROP) }
    })
}
/// Settles the field once everything is on it.
pub fn settle() { with(|g| g.world.step()) }
fn ground(rise: &[f32], side: usize, x: f32, z: f32) -> f32 {
    let n = (side - 1) as f32;
    let f = |v: f32| (v / SIZE * n + n / 2.0).clamp(0.0, n - 0.001);
    let (a, b) = (f(x), f(z));
    let (i, j) = (a as usize, b as usize);
    let (u, w) = (a - i as f32, b - j as f32);
    let h = |p: usize, q: usize| rise[p * side + q];
    (h(i, j) * (1.0 - u) + h(i + 1, j) * u) * (1.0 - w) + (h(i, j + 1) * (1.0 - u) + h(i + 1, j + 1) * u) * w
}

/* ---------- what each kind of soldier is made of ---------- */
/// Read from numbers written by ragdoll.js. First `ride`, `bow` and the count of parts; then for each part: bone, mass, parent (-1 none),
/// joint x y z, hinge (0 or 1) and its axis, limits (1 if any, then three pairs), loose, long, centre, count of shapes; and for each shape
/// its kind (0 capsule: a, c, r; 1 ball: c, r; 2 rounded box: c, half sizes, rounding).
pub fn spec(kind: usize, v: &[f32]) {
    let mut i = 0;
    let mut n = || { i += 1; v[i - 1] };
    let (ride, bow, count) = (n() != 0.0, n() != 0.0, n() as usize);
    let mut parts = Vec::new();
    for _ in 0..count {
        let (b, m, par) = (n() as usize, n(), n());
        let an = v3(n(), n(), n());
        let h = n() != 0.0;
        let ax = v3(n(), n(), n());
        let l = n() != 0.0;
        let lim = [[n(), n()], [n(), n()], [n(), n()]];
        let (loose, long) = (n() != 0.0, n() != 0.0);
        let c = v3(n(), n(), n());
        let cols = n() as usize;
        let col = (0..cols).map(|_| match n() as u32 {
            0 => Form::Cap { a: v3(n(), n(), n()), c: v3(n(), n(), n()), r: n() },
            1 => Form::Ball { c: v3(n(), n(), n()), r: n() },
            _ => Form::Box { c: v3(n(), n(), n()), h: v3(n(), n(), n()), e: n() },
        }).collect();
        parts.push(Part { b, m, par: (par >= 0.0).then_some(par as usize), an, hinge: h.then_some(ax), lim: l.then_some(lim), loose, long, c, col });
    }
    with(|g| g.specs.insert(kind, Spec { parts, ride, bow }));
}
pub fn known(kind: usize) -> bool { with(|g| g.specs.contains_key(&kind)) }

/* ---------- making and retiring bodies ---------- */
fn mul(a: &Mat, b: &Mat) -> Mat { let mut o = [0.0; 12]; for i in 0..3 { for j in 0..4 { o[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + if j == 3 { a[i * 4 + 3] } else { 0.0 } } } o }
/// The inverse of a turn and a move.
fn undo(a: &Mat) -> Mat { let t = [a[3], a[7], a[11]]; let mut o = [0.0; 12]; for i in 0..3 { for j in 0..3 { o[i * 4 + j] = a[j * 4 + i] } o[i * 4 + 3] = -(a[i] * t[0] + a[4 + i] * t[1] + a[8 + i] * t[2]) } o }
fn apply(a: &Mat, p: Vec3) -> Vec3 { let f = |i: usize| a[i] * p.x + a[i + 1] * p.y + a[i + 2] * p.z + a[i + 3]; v3(f(0), f(4), f(8)) }
fn turn_of(a: &Mat) -> Rotation {
    let col = |j: usize| v3(a[j], a[4 + j], a[8 + j]).normalize();
    Rotation::from_mat3(&rapier3d::math::Matrix::from_cols(col(0), col(1), col(2))).normalize()
}
fn retire(g: &mut Ground) -> bool {
    let mut b: Option<usize> = None;
    for (i, r) in g.live.iter().enumerate() {
        if (r.age > 4.0 && r.v < 0.8 || r.t > 1.5 && (r.still || r.t > 6.0)) && b.is_none_or(|b| { let b = &g.live[b]; r.still && !b.still || r.still == b.still && r.t > b.t }) { b = Some(i) }
    }
    if let Some(i) = b { rest(g, i) }
    b.is_some()
}
fn room(g: &mut Ground, cap: usize) -> bool { while g.live.len() >= cap || g.free.is_empty() { if !retire(g) { return false } } true }
/// Limbs of one body must not collide with each other, so each body has a collision bit it ignores. There are 13: take the one used least nearby.
fn quiet(g: &Ground, x: f32, z: f32, not: u32) -> u32 {
    let mut w = [0.0f32; BITS as usize];
    for r in &g.live {
        let e = 1.0 / (1.0 + (r.at.x - x).powi(2) + (r.at.z - z).powi(2));
        w[r.mb.trailing_zeros() as usize] += e;
        if g.specs[&r.kind].ride { w[r.hb.trailing_zeros() as usize] += e }
    }
    let mut b: Option<usize> = None;
    for i in 0..BITS as usize { if 1 << i != not && b.is_none_or(|b| w[i] < w[b]) { b = Some(i) } }
    1 << b.unwrap()
}
fn build(g: &mut Ground, man: i32, kind: usize, k: f32, at: Vec3, wall: u32, hang: Vec<(usize, usize)>, place: impl Fn(&Part) -> Option<(Vec3, Rotation)>) -> usize {
    let sp = g.specs[&kind].clone();
    let slot = g.free.pop().unwrap();
    let mb = quiet(g, at.x, at.z, 0);
    let hb = quiet(g, at.x, at.z, mb);
    let mut d = Doll { man, kind, slot, k, wall, mb, hb, age: 0.0, v: 9.0, t: 0.0, split: if sp.ride { 0.7 } else { 0.0 }, still: false, calm: false, limbs: vec![], hang, feet: None, at };
    for p in &sp.parts {
        if d.hang.iter().any(|h| h.0 == p.b) { continue }
        let Some((pos, rot)) = place(p) else { continue };
        let horse = p.b > 15;
        let b = g.world.insert_body(RigidBodyBuilder::dynamic().pose(Pose::from_parts(pos, rot)).linear_damping(0.08).angular_damping(if p.loose { 0.9 } else { 1.6 }).additional_solver_iterations(if p.loose { 0 } else { 3 }).ccd_enabled(p.long));
        let (sb, ob) = if horse { (hb, mb) } else { (mb, hb) };
        let gr = groups(sb, 0xffff & !sb & !wall & !if sp.ride { ob } else { 0 });
        let who = (slot as i32, d.limbs.len());
        let mut fit = |f: &Form, m: f32| {
            let c = match *f {
                Form::Cap { a, c, r } => { let e = c - a; let l = e.length(); ColliderBuilder::capsule_y(l * k / 2.0, r * k).position(Pose::from_parts(((a + c) / 2.0 - p.c) * k, Rotation::from_rotation_arc(Vec3::Y, e / l))) }
                Form::Ball { c, r } => ColliderBuilder::ball(r * k).translation((c - p.c) * k),
                Form::Box { c, h, e } => ColliderBuilder::round_cuboid(h.x * k, h.y * k, h.z * k, e * k).translation((c - p.c) * k),
            };
            let h = g.world.insert_collider(c.mass(m).friction(if p.loose { 0.7 } else { 0.95 }).restitution(if p.loose { 0.12 } else { 0.03 }).collision_groups(gr), Some(b));
            g.owner.insert(h, who);
        };
        for (i, f) in p.col.iter().enumerate() { fit(f, p.m * if p.col.len() > 1 { if i == 0 { 0.8 } else { 0.2 } } else { 1.0 }) }
        // a strapped shield goes with the arm
        if d.hang.iter().any(|h| *h == (12, p.b)) { if let Some(e) = sp.parts.iter().find(|q| q.b == 12) { for f in &e.col { fit(f, 2.0) } } }
        d.limbs.push(Limb { b, p: p.clone(), horse });
    }
    for l in &d.limbs {
        let Some(par) = l.p.par else { continue };
        let Some(q) = d.limbs.iter().find(|q| q.p.b == par) else { continue };
        let (a1, a2) = ((l.p.an - q.p.c) * k, (l.p.an - l.p.c) * k);
        if let Some(ax) = l.p.hinge {
            let lim = l.p.lim.unwrap()[0];
            g.world.insert_impulse_joint(q.b, l.b, RevoluteJointBuilder::new(ax).local_anchor1(a1).local_anchor2(a2).limits(lim).motor_velocity(0.0, 4.0));
        } else {
            let mut j = SphericalJointBuilder::new().local_anchor1(a1).local_anchor2(a2);
            for (i, x) in [JointAxis::AngX, JointAxis::AngY, JointAxis::AngZ].into_iter().enumerate() {
                if let Some(l) = l.p.lim { j = j.limits(x, l[i]) }
                j = j.motor_velocity(x, 0.0, if l.p.b == 2 { 7.0 } else { 4.0 });
            }
            g.world.insert_impulse_joint(q.b, l.b, j);
        }
    }
    g.live.push(d);
    g.live.len() - 1
}
/// How a man was struck, as in ragdoll.js. NaN for what was not said.
pub struct Hit { pub v: Option<[f32; 3]>, pub dir: f32, pub bx: f32, pub bz: f32, pub hy: f32, pub f: f32 }
pub struct Who { pub man: i32, pub kind: usize, pub k: f32, pub yaw: f32, pub sp: f32, pub boxed: bool, pub tall: bool }
/// Physics takes a man: `m` is where he stands, `bones` his pose. False if there is no room.
pub fn make(w: &Who, m: &Mat, bones: &[Mat], o: &Hit, cap: usize) -> bool {
    with(|g| {
        if !g.ready || !g.specs.contains_key(&w.kind) || !room(g, cap) { return false }
        let sp = &g.specs[&w.kind];
        let (ride, bow) = (sp.ride, sp.bow);
        let has = |b: usize| sp.parts.iter().any(|p| p.b == b);
        let head = o.hy > 1.5 && !w.tall;
        let thrown = o.v.is_some();
        // a helmet usually stays on and a strapped shield often does; the rest is dropped
        let mut hang = Vec::new();
        if has(13) && chance() > if thrown { 0.55 } else if head { 0.6 } else { 0.12 } { hang.push((13, 2)) }
        if has(12) && chance() < if thrown { 0.25 } else { 0.5 } { hang.push((12, 4)) }
        if bow { hang.retain(|h| h.0 != 12); hang.push((12, 11)) } // the string stays on the bow
        let at = v3(m[3], m[7], m[11]);
        let i = build(g, w.man, w.kind, w.k, at, if w.boxed { PROP } else { 0 }, hang, |p| { let m = mul(m, &bones[p.b]); Some((apply(&m, p.c), turn_of(&m))) });
        g.live[i].feet = Some([8, 10].map(|b| mul(&undo(&bones[b]), &bones[if b == 8 { 26 } else { 27 }]))); // the ankles stay as they were
        let (fx, fz) = (w.yaw.sin() * w.sp, w.yaw.cos() * w.sp);
        let spin = match o.v { Some(v) => v3(r(-1.0, 1.0), r(-0.6, 0.6), r(-1.0, 1.0)) * (v3(v[0], v[1], v[2]).length() * 0.7).min(7.0), None => v3(r(-0.4, 0.4), r(-0.8, 0.8), r(-0.4, 0.4)) };
        let c = g.world.bodies[g.live[i].limbs[0].b].translation();
        for l in &g.live[i].limbs {
            let b = &mut g.world.bodies[l.b];
            let u = spin.cross(b.translation() - c) * if l.horse { 0.3 } else { 1.0 };
            let h = if l.horse { 0.55 } else if l.p.loose { 1.1 } else { 1.0 };
            let v = o.v.map_or(Vec3::ZERO, |v| v3(v[0] * h * r(0.8, 1.2), v[1] * h * r(0.85, 1.15), v[2] * h * r(0.8, 1.2)));
            b.set_linvel(v3(fx, 0.0, fz) + u + v, true);
            b.set_angvel(spin + if l.p.loose { v3(r(-3.0, 3.0), r(-3.0, 3.0), r(-3.0, 3.0)) } else { Vec3::ZERO }, true);
        }
        if !thrown {
            let dir = if o.dir.is_nan() { 0.0 } else { o.dir };
            let (bx, bz) = (if o.bx.is_nan() { dir.sin() } else { o.bx }, if o.bz.is_nan() { dir.cos() } else { o.bz });
            let y = o.hy;
            let any = |a: usize, b: usize| if chance() < 0.5 { a } else { b };
            let part = if ride { 1 } else if head { 2 } else if y.is_nan() || y > 1.05 { if chance() < 0.25 { any(3, 5) } else { 1 } } else if y > 0.85 { 0 } else { any(7, 9) };
            let d = &g.live[i];
            if let Some(l) = d.limbs.iter().find(|l| l.p.b == part) {
                let f = if o.f.is_nan() || o.f == 0.0 { 1.6 } else { o.f } * l.p.m.min(14.0);
                let b = &mut g.world.bodies[l.b];
                let t = b.translation();
                b.apply_impulse_at_point(v3(bx * f, if head { 0.25 } else { 0.08 } * f, bz * f), t + v3(r(-0.07, 0.07), r(-0.02, 0.1), r(-0.07, 0.07)), true);
            }
            if let Some(l) = d.limbs.iter().find(|l| l.p.b == 16) { if chance() < 0.5 { g.world.bodies[l.b].set_angvel(v3(r(0.5, 1.6), r(-0.6, 0.6), r(-2.2, 2.2)), true) } }
        }
        write(g, i);
        true
    })
}
fn wipe(g: &mut Ground, i: usize) {
    let d = g.live.remove(i);
    for l in &d.limbs { g.world.remove_body(l.b); }
    let slot = d.slot as i32;
    g.owner.retain(|_, w| w.0 != slot);
    g.free.push(d.slot);
}
/// A body that has settled leaves the physics and keeps its pose. A later blast can wake it.
fn rest(g: &mut Ground, i: usize) {
    let row = g.next;
    g.next = if g.next + 1 < ROWS { g.next + 1 } else { LIVE };
    if let Some(old) = g.lying[row].take() { report(PLAIN, old.man, 0, Vec3::ZERO, 0) }
    let d = &g.live[i];
    let at = d.limbs.iter().map(|l| { let b = &g.world.bodies[l.b]; (l.p.b, b.translation(), *b.rotation()) }).collect();
    let mut s = SETTLED.borrow_mut();
    let n = s.len() / ROW;
    s.extend_from_slice(&PICTURE.borrow()[d.slot * ROW..(d.slot + 1) * ROW]);
    report(RESTED, d.man, row, d.at, n);
    g.lying[row] = Some(Lying { man: d.man, kind: d.kind, k: d.k, x: d.at.x, z: d.at.z, wall: d.wall, hang: d.hang.clone(), feet: d.feet, at });
    wipe(g, i);
}
fn wake(g: &mut Ground, row: usize, cap: usize) -> Option<usize> {
    if g.lying[row].is_none() || !room(g, cap) { return None }
    let l = g.lying[row].take()?;
    let i = build(g, l.man, l.kind, l.k, v3(l.x, 0.0, l.z), l.wall, l.hang.clone(), |p| l.at.iter().find(|a| a.0 == p.b).map(|a| (a.1, a.2)));
    g.live[i].feet = l.feet;
    g.live[i].split = 0.0;
    if g.specs[&l.kind].ride { part(g, i) }
    write(g, i);
    Some(i)
}
/// From now on rider and horse can strike each other.
fn part(g: &mut Ground, i: usize) {
    let d = &g.live[i];
    for l in &d.limbs { let sb = if l.horse { d.hb } else { d.mb }; for c in g.world.bodies[l.b].colliders().to_vec() { g.world.colliders[c].set_collision_groups(groups(sb, 0xffff & !sb & !d.wall)) } }
}
/// Puts a body's bones into its row: a bone's matrix takes a point of the model at rest straight to the world, less the place of the hips.
fn write(g: &mut Ground, i: usize) {
    let d = &mut g.live[i];
    let a = g.world.bodies[d.limbs[0].b].translation();
    d.at = a;
    let pic = &mut PICTURE.borrow_mut()[d.slot * ROW..(d.slot + 1) * ROW];
    for l in &d.limbs {
        let b = &g.world.bodies[l.b];
        let m = rapier3d::math::Matrix::from_quat(*b.rotation());
        let t = b.translation() - a - m * l.p.c * d.k;
        for (i, t) in [t.x, t.y, t.z].into_iter().enumerate() { let r = m.row(i) * d.k; pic[l.p.b * 12 + i * 4..][..4].copy_from_slice(&[r.x, r.y, r.z, t]) }
    }
    for h in &d.hang { pic.copy_within(h.1 * 12..h.1 * 12 + 12, h.0 * 12) }
    for (i, shin) in [8, 10].into_iter().enumerate() {
        let a: Mat = pic[shin * 12..shin * 12 + 12].try_into().unwrap();
        let e = d.feet.map_or(a, |f| mul(&a, &f[i]));
        pic[(26 + i) * 12..(26 + i) * 12 + 12].copy_from_slice(&e);
    }
    report(MOVED, d.man, d.slot, a, 0);
}

/* ---------- forces ---------- */
fn stir(g: &mut Ground, i: usize) {
    let d = &mut g.live[i];
    d.still = false;
    d.t = d.t.min(1.0);
    if d.calm { d.calm = false; for l in &d.limbs { let b = &mut g.world.bodies[l.b]; b.set_linear_damping(0.08); b.set_angular_damping(if l.p.loose { 0.9 } else { 1.6 }) } }
}
fn push(g: &mut Ground, i: usize, p: Vec3, r0: f32, small: bool) {
    let r2 = r0 * 1.15;
    let mut any = false;
    for l in &g.live[i].limbs {
        let b = &mut g.world.bodies[l.b];
        let d = b.translation() - p + v3(0.0, 0.5, 0.0);
        let len = d.length();
        if len > r2 { continue }
        let k = (1.0 - len / r2) * if small { 4.0 } else { 12.0 } * (r0 / 5.0).min(1.2) * if l.horse { 0.45 } else if l.p.loose { 1.2 } else { 1.0 };
        let e = if len == 0.0 { 1.0 } else { len };
        b.set_linvel(b.linvel() + v3(d.x / e * k, (d.y / e).abs() * k * 0.7 + k * 0.35, d.z / e * k), true);
        b.set_angvel(v3(r(-1.0, 1.0), r(-1.0, 1.0), r(-1.0, 1.0)) * k, true);
        any = true;
    }
    if any { stir(g, i) }
}
pub fn blast(p: [f32; 3], r: f32, small: bool, cap: usize) {
    with(|g| {
        if !g.ready { return }
        let p = v3(p[0], p[1], p[2]);
        let mut n = if small { ((g.live.len() as f32) < cap as f32 * 0.6) as i32 } else { 5 };
        for i in 0..g.live.len() { push(g, i, p, r, small) } // the moving first, so that making room below cannot retire one of them
        for row in LIVE..ROWS {
            if n == 0 { break }
            let Some(l) = &g.lying[row] else { continue };
            if (l.x - p.x).hypot(l.z - p.z) >= r * 1.15 * 0.75 { continue }
            if let Some(i) = wake(g, row, cap) { push(g, i, p, r, small); n -= 1 }
        }
    })
}
/// A round that passes through the living can still strike the fallen.
pub fn shot(o: [f32; 3], d: [f32; 3], l: f32) {
    with(|g| {
        if !g.ready || g.live.is_empty() { return }
        let (o, d) = (v3(o[0], o[1], o[2]), v3(d[0], d[1], d[2]));
        let mut f = QueryFilter::default();
        if let Some(t) = g.tank { f = f.exclude_rigid_body(t) }
        let Some((c, t)) = g.world.cast_ray(&Ray::new(o, d), l.min(90.0), true, f) else { return };
        let Some(&(slot, limb)) = g.owner.get(&c) else { return };
        let Some(i) = g.live.iter().position(|d| d.slot as i32 == slot) else { return };
        let p = o + d * t;
        let (h, m, loose) = { let l = &g.live[i].limbs[limb]; (l.b, l.p.m, l.p.loose) };
        let f = (m * 2.2).min(30.0);
        g.world.bodies[h].apply_impulse_at_point(d * f + v3(0.0, f * 0.2, 0.0), p, true);
        stir(g, i);
        if !loose { report(BLOOD, -1, 0, p, 0) }
    })
}
/// Flying earth. `n` clods from a blast of size `r`.
pub fn throw_clods(x: f32, z: f32, size: f32, n: usize) {
    with(|g| {
        if !g.ready { return }
        let h = ground(&g.rise, g.side, x, z);
        for _ in 0..n {
            let (a, v, u) = (r(0.0, 6.283), r(2.0, 8.0), r(0.05, 0.17) * (size / 5.0).min(1.3));
            let ci = g.ci;
            if let Some(c) = g.clods[ci].take() { g.world.remove_body(c.b); }
            let b = RigidBodyBuilder::dynamic().translation(v3(x + a.cos() * size * 0.2, h + 0.35, z + a.sin() * size * 0.2)).linvel(v3(a.cos() * v, r(4.0, 11.0), a.sin() * v)).angvel(v3(r(-9.0, 9.0), r(-9.0, 9.0), r(-9.0, 9.0))).angular_damping(1.2);
            let c = ColliderBuilder::round_cuboid(u * 0.5, u * 0.4, u * 0.55, u * 0.3).density(900.0).friction(1.0).restitution(0.1).collision_groups(groups(LOOSE, 0xffff & !LOOSE));
            let b = g.world.insert(b, c).0;
            g.clods[ci] = Some(Clod { b, left: r(9.0, 16.0), s: u });
            g.ci = (ci + 1) % CLODS;
        }
    })
}
pub fn next_clod() -> usize { with(|g| g.ci) }

/* ---------- every step ---------- */
/// Your tank pushes the fallen aside: place, heading, speed.
pub struct Tank { pub p: [f32; 3], pub body: f32, pub sp: f32, pub alive: bool }
/// Is anything moving? If not there is nothing to work out.
pub fn prepare(tank: Option<Tank>) -> bool {
    with(|g| {
        if !g.ready { return false }
        let mut busy = g.live.iter().any(|d| !d.still) || g.clods.iter().flatten().any(|c| !g.world.bodies[c.b].is_sleeping());
        if let Some(t) = tank {
            let at = Pose::from_parts(v3(t.p[0], t.p[1] + 1.35, t.p[2]), Rotation::from_xyzw(0.0, (t.body / 2.0).sin(), 0.0, (t.body / 2.0).cos()));
            let b = *g.tank.get_or_insert_with(|| g.world.insert(RigidBodyBuilder::kinematic_position_based().pose(at), ColliderBuilder::cuboid(1.75, 0.8, 3.8).friction(0.5).collision_groups(groups(STAT, 0xffff))).0);
            if t.alive { g.world.bodies[b].set_next_kinematic_position(at) }
            if t.sp.abs() > 0.3 || (t.body - g.hull).abs() > 1e-4 { busy = true }
            g.hull = t.body;
        }
        busy
    })
}
pub fn solve(dt: f32) { with(|g| { g.world.integration_parameters.dt = dt.max(0.001); g.world.step() }) }
/// After `solve`: reads the bodies, keeps them out of the ground, and lets the settled ones rest. `over`: the step took too long.
pub fn tidy(dt: f32, cap: usize, over: bool) {
    with(|g| {
        if over && g.live.len() > cap { retire(g); }
        let slots: Vec<usize> = g.live.iter().map(|d| d.slot).collect();
        for slot in slots {
            let Some(i) = g.live.iter().position(|d| d.slot == slot) else { continue };
            g.live[i].t += dt;
            g.live[i].age += dt;
            if g.live[i].split > 0.0 { g.live[i].split -= dt; if g.live[i].split <= 0.0 { part(g, i) } }
            let (mut max, mut awake, mut bad) = (0.0f32, false, false);
            for l in &g.live[i].limbs {
                let b = &mut g.world.bodies[l.b];
                if b.is_sleeping() { continue }
                awake = true;
                let (t, v) = (b.translation(), b.linvel());
                if !t.is_finite() { bad = true; break }
                let h = ground(&g.rise, g.side, t.x, t.z);
                if t.y < h - 0.22 { b.set_translation(v3(t.x, h + 0.12, t.z), true); b.set_linvel(v3(v.x * 0.3, 0.0, v.z * 0.3), true) }
                let e = v.length();
                if e > 32.0 { b.set_linvel(v * 0.6, true) }
                if !l.p.loose { max = max.max(e) }
            }
            if bad { report(PLAIN, g.live[i].man, 1, g.live[i].at, 0); wipe(g, i); continue }
            if awake { write(g, i) }
            g.live[i].v = if awake { max } else { 0.0 };
            if g.live[i].still && max > 0.5 { stir(g, i) }
            let d = &mut g.live[i];
            d.still = !awake || d.t > 1.5 && max < 0.07;
            if d.t > 9.0 && !d.still { rest(g, i) }
            else if d.t > 2.8 && !d.calm { d.calm = true; for l in &d.limbs { let b = &mut g.world.bodies[l.b]; b.set_linear_damping(1.2); b.set_angular_damping(5.0) } }
        }
        if g.live.len() > cap { retire(g); }
        for c in g.clods.iter_mut() { if let Some(d) = c { d.left -= dt; if d.left < 0.0 { g.world.remove_body(d.b); *c = None } } }
    })
}
/// The clods as rows of 8: place, turn, size (0 for none). Returns how many rows matter.
pub fn earth() -> usize {
    with(|g| {
        let mut o = EARTH.borrow_mut();
        o.clear();
        let mut n = 0;
        for (i, c) in g.clods.iter().enumerate() {
            match c { Some(c) => { let b = &g.world.bodies[c.b]; let (t, q) = (b.translation(), b.rotation()); o.extend([t.x, t.y, t.z, q.x, q.y, q.z, q.w, c.s * c.left.min(1.0)]); n = i + 1 } None => o.extend([0.0; 8]) }
        }
        n
    })
}
pub fn moving() -> usize { with(|g| g.live.len()) }
pub fn awake() -> usize { with(|g| g.live.iter().filter(|d| !d.still).count()) }
pub fn bodies() -> usize { with(|g| g.world.bodies.len()) }
pub fn picture() -> *const f32 { PICTURE.borrow().as_ptr() }
pub fn reports() -> (*const f32, usize) { let r = REPORTS.borrow(); (r.as_ptr(), r.len()) }
pub fn settled() -> *const f32 { SETTLED.borrow().as_ptr() }
pub fn heard() { REPORTS.borrow_mut().clear(); SETTLED.borrow_mut().clear() }
pub fn earth_at() -> *const f32 { EARTH.borrow().as_ptr() }
/// For tests: where a man's parts are.
pub fn limbs(man: i32) -> Vec<(usize, [f32; 7])> { with(|g| g.live.iter().find(|d| d.man == man).map_or(vec![], |d| d.limbs.iter().map(|l| { let b = &g.world.bodies[l.b]; let (t, q) = (b.translation(), b.rotation()); (l.p.b, [t.x, t.y, t.z, q.x, q.y, q.z, q.w]) }).collect())) }
