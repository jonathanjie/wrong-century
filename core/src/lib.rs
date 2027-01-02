//! The battle itself, without pictures or sound. Everything the page calls is in this file; README.md tells how it fits together.
#![allow(clippy::too_many_arguments, non_snake_case)]
pub mod base;
pub mod body;
pub mod company;
pub mod cover;
pub mod crew;
pub mod event;
pub mod fight;
pub mod land;
pub mod man;
pub mod men;
pub mod near;
pub mod shots;

use base::One;
use men::*;
use std::cell::RefCell;

/// Numbers handed over in bulk pass through here: the page asks for room, writes, and calls.
static DESK: One<RefCell<Vec<f64>>> = One(RefCell::new(Vec::new()));
static TEXT: One<RefCell<String>> = One(RefCell::new(String::new()));
static SEEN: One<RefCell<Vec<u32>>> = One(RefCell::new(Vec::new()));
static FOUND: One<RefCell<Vec<(usize, f64, f64)>>> = One(RefCell::new(Vec::new()));
static WHY: One<std::cell::Cell<(*const u8, usize)>> = One(std::cell::Cell::new((std::ptr::null(), 0)));
fn desk<T>(n: usize, f: impl FnOnce(&[f64]) -> T) -> T { f(&DESK.borrow()[..n]) }
fn put(v: &[f64]) { let mut d = DESK.borrow_mut(); if d.len() < v.len() { d.resize(v.len().max(65536), 0.0) } d[..v.len()].copy_from_slice(v) }
fn f32s(v: &[f64]) -> Vec<f32> { v.iter().map(|v| *v as f32).collect() }

macro_rules! page { ($($(#[$m:meta])* fn $n:ident($($a:ident: $t:ty),*) $(-> $r:ty)? $b:block)*) => { $($(#[$m])* #[no_mangle] pub extern "C" fn $n($($a: $t),*) $(-> $r)? $b)* } }
page! {
    /// Room for `n` 64-bit numbers.
    fn room(n: usize) -> *const f64 { let mut d = DESK.borrow_mut(); if d.len() < n { d.resize(n.max(65536), 0.0) } d.as_ptr() }
    /// The layout of everything, as text (see men.rs), and the names of events, scares and lands.
    fn layout_len() -> usize {
        let mut t = TEXT.borrow_mut();
        *t = men::layout();
        t.push_str(&format!("events {} {}\nscares {}\nlands {}\n", event::WORDS, event::NAMES, fight::SCARES, land::KINDS));
        t.len()
    }
    fn layout_at() -> *const u8 { TEXT.borrow().as_ptr() }

    /// Keeps the words of a panic, which would otherwise only be "unreachable", for `why_at` and `why_len` to give out afterwards.
    fn watch() { std::panic::set_hook(Box::new(|e| { let t = e.to_string().into_boxed_str(); WHY.set((t.as_ptr(), t.len())); std::mem::forget(t) })) }
    fn why_at() -> *const u8 { WHY.get().0 }
    fn why_len() -> usize { WHY.get().1 }

    /* chance and sums, which the tests lend to JavaScript */
    fn seed(v: f64) { base::seed(v) }
    fn random() -> f64 { base::chance() }
    fn m_sin(a: f64) -> f64 { a.sin() }
    fn m_cos(a: f64) -> f64 { a.cos() }
    fn m_exp(a: f64) -> f64 { a.exp() }
    fn m_atan2(a: f64, b: f64) -> f64 { a.atan2(b) }

    /* a new battle */
    /// Empties the field.
    fn clear() {
        for i in 0..count() { M.wipe(i) }
        COUNT.set(0);
        crew::clear(); company::clear(); shots::clear(); fight::nothing_later(); fight::forget(); fight::quiet(); near::census_soon(); near::map_fallen_soon(); near::reset_beat(1); man::reset_beat(); event::done();
        for c in COS.iter() { for p in unsafe { std::slice::from_raw_parts(c as *const _ as *const std::cell::Cell<f64>, Company::SIZE) } { p.set(0.0) } }
        for w in WAVE_DONE.iter() { w.set(0) }
        wo().near2.set(900.0); wo().eyes.set(0.14); wo().boss.set(-1.0);
    }
    /// One more man, with everything at zero and nobody in mind. His number, or -1 when the field is full.
    fn enrol() -> i32 {
        let i = count();
        if i >= base::MAX - 16 { return -1 }
        M.wipe(i);
        for c in [&M.hitAt, &M.shotAt, &M.fh, &M.posed] { c.set(i, f64::NAN) }
        for c in [&M.tg, &M.look, &M.gc, &M.g, &M.bg, &M.w, &M.row, &M.col] { c.set(i, NONE) }
        COUNT.set(i + 1);
        i as i32
    }
    /// A company of the `n` men whose numbers are on the desk, in `cols` files.
    fn muster(n: usize, cols: usize) -> usize { let all: Vec<u32> = desk(n, |v| v.iter().map(|v| *v as u32).collect()); let g = company::add(&all, cols); COS[g].was.set(f64::NAN); g }
    /// The gunners have been told whose they are (the column gc).
    fn man_guns() { crew::join() }
    fn measure(g: usize) { company::measure(g) }
    fn sort_sides() { company::sort_sides() }
    /// Which ground formula: a number from `lands`, or -1 for the sampled ground at `bake_at`.
    fn set_land(k: i32) { land::set_land(k) }
    fn bake_at() -> *const f32 { land::bake_room() }
    fn set_walls(n: usize) { desk(n, land::set_walls) }
    fn set_solid(n: usize) { desk(n, land::set_solid) }
    fn set_spans(n: usize) { desk(n, land::set_spans) }
    fn set_strides(n: usize) { desk(n, man::set_strides) }

    /* every step, in this order */
    fn step_grid() { near::build() }
    fn step_companies(dt: f64) { company::step(dt) }
    fn step_men(dt: f64) { man::step(dt) }
    fn step_later(dt: f64) { fight::step_later(dt) }
    fn step_shots(dt: f64) { shots::step(dt) }
    /// Instance matrices of arrows and balls: how many, and where.
    fn shots_drawn() -> usize { shots::draw().0 }
    fn shots_at() -> *const f32 { shots::draw().1 }
    fn shots_flying() -> usize { shots::flying() }

    /* what happened: numbers waiting, where they are, and that they have been read */
    fn events() -> usize { event::waiting() }
    fn events_at() -> *const f32 { event::ptr() }
    fn events_read() { event::done() }

    /* questions and deeds from the page */
    fn height(x: f64, z: f64) -> f64 { land::height(x, z) }
    fn rate(v: f64, horse: i32, seed: f64) -> f64 { man::rate(v, horse != 0, seed) }
    fn nearest(x: f64, z: f64, r: f64, side: i32) -> i32 { near::nearest(x, z, r, side as u8) }
    fn shock(x: f64, z: f64, r: f64, amt: f64, kind: usize, who: usize) { fight::shock(x, z, r, amt, kind, who) }
    /// `n` numbers on the desk: dir, bx, bz, hy, f, vx, vy, vz; NaN for what is not known.
    fn kill(s: usize, you: i32) { let o = blow(you); fight::kill(s, &o) }
    fn hurt(s: usize, dmg: f64, you: i32) -> i32 { let o = blow(you); fight::hurt(s, dmg, &o) as i32 }
    fn blast(x: f64, y: f64, z: f64, r: f64, pow: f64, side: i32, small: i32, you: i32) -> usize { fight::blast(x, y, z, r, pow, side as u8, small != 0, you != 0) }
    fn baulk(s: usize, a: f64, t: f64) { fight::baulk(s, a, t) }
    fn place(s: usize) { let p = company::place(s); put(&[p.0, p.1]) }
    /// Six numbers on the desk: from, direction. Answers how many men, yours too if `own`, and leaves who, how far, how high for each.
    fn ray_men(max: f64, own: i32) -> usize {
        let (o, d) = ray();
        let mut f = FOUND.borrow_mut();
        near::ray_men(o, d, max, own != 0, &mut f);
        put(&f.iter().flat_map(|h| [h.0 as f64, h.1, h.2]).collect::<Vec<_>>());
        f.len()
    }
    /// The same six numbers. Answers which of T.solid, or -1, and leaves how far.
    fn ray_solid(max: f64) -> i32 { let (o, d) = ray(); let h = land::ray_solid(o, d, max); put(&[h.1]); h.0 }
    /// Nineteen numbers on the desk (near.rs). Answers how many men can be in the picture; their places in men[] are at in_view_at().
    fn in_view(shadows: i32) -> usize { let mut f = SEEN.borrow_mut(); desk(19, |v| near::in_view(v, shadows != 0, &mut f)); f.len() }
    fn in_view_at() -> *const u32 { SEEN.borrow().as_ptr() }
    fn ray_ground(max: f64) -> f64 { let (o, d) = ray(); land::ground_hit(o, d, max) }
    /// Six numbers on the desk: place and speed of a round of yours. Moves it on and answers whether it struck.
    fn carry(dt: f64, side: i32) -> i32 { let (mut p, v) = ray(); let hit = shots::carry(&mut p, v, dt, side as u8); put(&p); hit as i32 }
    /// Counts for the battle's fortunes, left on the desk: living of each side, their worth of each side, men at grips, and of side 1 those on their feet and those of them whose wave has set off.
    fn fortunes() {
        let m = &*M;
        let (mut c, mut v, mut near, mut up, mut lv) = ([0.0; 2], [0.0; 2], 0.0, 0.0, 0.0);
        for s in 0..count() {
            let st = m.st.at(s);
            if matches!(st, DEAD | GONE | HURT) || m.out.on(s) { continue }
            let k = m.side.at(s) as usize;
            c[k] += 1.0;
            v[k] += if st == WAIT { 1.0 } else if st == FLEE { if k != 0 { 0.22 } else { 0.12 } } else { 0.4 + 0.6 * (m.nv.at(s) * 1.3).min(1.0) };
            if st != WAIT && m.td.at(s) < 4.0 { near += 1.0 }
            if k != 0 && st != FLEE && st != WAIT { let w = m.w.at(s); if w >= 0 && WAVE_DONE[w as usize].get() != 0 { lv += 1.0 } up += 1.0 }
        }
        put(&[c[0], c[1], v[0], v[1], near, up, lv]);
    }

    /* falling bodies; these touch nothing above and can run in a second copy of the module */
    fn b_reset(n: usize) { let v = desk(n, f32s); body::reset(&v) }
    fn b_solid(what: u32, n: usize) { let v = desk(n, f32s); body::solid(what, [v[0], v[1], v[2]], [v[3], v[4], v[5], v[6]], &v[7..]) }
    fn b_settle() { body::settle() }
    fn b_spec(kind: usize, n: usize) { let v = desk(n, f32s); body::spec(kind, &v) }
    fn b_known(kind: usize) -> i32 { body::known(kind) as i32 }
    /// On the desk: man, kind, scale, yaw, speed, boxed, tall, thrown, vx, vy, vz, dir, bx, bz, hy, f, his matrix (12) and 28 bones (12 each).
    fn b_make(cap: usize) -> i32 {
        let v = desk(28 + body::ROW, f32s);
        let m = |i: usize| -> body::Mat { v[i..i + 12].try_into().unwrap() };
        let bones: Vec<body::Mat> = (0..body::BONES).map(|b| m(28 + b * 12)).collect();
        let w = body::Who { man: v[0] as i32, kind: v[1] as usize, k: v[2], yaw: v[3], sp: v[4], boxed: v[5] != 0.0, tall: v[6] != 0.0 };
        let o = body::Hit { v: (v[7] != 0.0).then(|| [v[8], v[9], v[10]]), dir: v[11], bx: v[12], bz: v[13], hy: v[14], f: v[15] };
        body::make(&w, &m(16), &bones, &o, cap) as i32
    }
    fn b_blast(x: f32, y: f32, z: f32, r: f32, small: i32, cap: usize) { body::blast([x, y, z], r, small != 0, cap) }
    fn b_shot(l: f32) { let (o, d) = ray(); body::shot(o.map(|v| v as f32), d.map(|v| v as f32), l) }
    fn b_clods(x: f32, z: f32, r: f32, n: usize) -> usize { let i = body::next_clod(); body::throw_clods(x, z, r, n); i }
    fn b_prepare(tank: i32, x: f32, y: f32, z: f32, b: f32, sp: f32, alive: i32) -> i32 { body::prepare((tank != 0).then_some(body::Tank { p: [x, y, z], body: b, sp, alive: alive != 0 })) as i32 }
    fn b_solve(dt: f32) { body::solve(dt) }
    fn b_tidy(dt: f32, cap: usize, over: i32) { body::tidy(dt, cap, over != 0) }
    fn b_picture() -> *const f32 { body::picture() }
    fn b_reports() -> usize { body::reports().1 }
    fn b_reports_at() -> *const f32 { body::reports().0 }
    fn b_settled_at() -> *const f32 { body::settled() }
    fn b_heard() { body::heard() }
    fn b_earth() -> usize { body::earth() }
    fn b_earth_at() -> *const f32 { body::earth_at() }
    fn b_moving() -> usize { body::moving() }
    fn b_awake() -> usize { body::awake() }
    fn b_bodies() -> usize { body::bodies() }
    fn b_limbs(man: i32) -> usize { let l = body::limbs(man); put(&l.iter().flat_map(|(b, p)| std::iter::once(*b as f64).chain(p.iter().map(|v| *v as f64))).collect::<Vec<_>>()); l.len() }
}
fn ray() -> ([f64; 3], [f64; 3]) { desk(6, |v| ([v[0], v[1], v[2]], [v[3], v[4], v[5]])) }
fn blow(you: i32) -> fight::Blow { desk(8, |v| fight::Blow { you: you != 0, dir: v[0], bx: v[1], bz: v[2], hy: v[3], f: v[4], v: (!v[5].is_nan()).then(|| [v[5], v[6], v[7]]) }) }
/// Starts noting every draw (1), or stops and answers how long the notes are, which then lie at layout_at().
#[cfg(feature = "trace")] #[no_mangle] pub extern "C" fn trace(on: i32) -> usize { let old = base::DRAWS.replace((on != 0).then(String::new)); *TEXT.borrow_mut() = old.unwrap_or_default(); TEXT.borrow().len() }
