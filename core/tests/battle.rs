//! Checks that need no browser: cargo test
//! The battle lives in one set of columns, so the tests take turns.
use std::sync::{Mutex, MutexGuard};
use wrong_century_core::{base::*, body, company, event, fight, land, men::*, near, shots, *};

static TURN: Mutex<()> = Mutex::new(());
fn field(land: i32) -> MutexGuard<'static, ()> {
    let g = TURN.lock().unwrap_or_else(|e| e.into_inner());
    clear();
    base::seed(7.0);
    land::set_land(land);
    land::set_walls(&[]);
    land::set_solid(&[]);
    man::set_strides(&[1.4; 19]);
    // 0 a spearman, 1 an archer, 2 a horseman
    for (i, k) in [(0, [1.0, 2.6, 1.0, 0.3, 0.42, 1.8, 1.1, 2.0]), (1, [1.0, 2.6, 0.6, 0.1, 0.42, 1.8, 1.3, 1.3]), (2, [3.0, 7.0, 1.5, 0.3, 0.9, 2.5, 1.2, 2.3])] {
        let d = &KINDS[i];
        for (c, v) in [&d.hp, &d.spd, &d.atk, &d.def, &d.r, &d.h, &d.cd, &d.reach].into_iter().zip(k) { c.set(v) }
        d.disc.set(0.7);
        d.body.set(1.0);
    }
    KINDS[0].shield.set(1.0);
    KINDS[1].rng.set(ARROW); KINDS[1].rd.set(70.0); KINDS[1].rcd.set(5.0);
    KINDS[2].horse.set(1.0);
    let w = wo();
    for c in [&w.alive, &w.play, &w.body, &w.melee, &w.shot, &w.ball, &w.mor0, &w.mor1] { c.set(1.0) }
    w.gfx.set(2.0); w.lane.set(200.0); w.pz.set(400.0); w.eye.set(1.7); w.time.set(0.0);
    w.sea.set(f64::NAN);
    for c in [&w.land, &w.gate, &w.span, &w.ff, &w.zeal]  { c.set(0.0) }
    for c in [&w.broke0, &w.broke1, &w.charge0, &w.charge1, &w.advance] { c.set(0.0) }
    g
}
fn man(kind: u8, side: u8, x: f64, z: f64, hd: f64) -> usize {
    let (i, m) = (enrol() as usize, &*M);
    let d = m.kind({ m.kind.set(i, kind); i });
    m.side.set(i, side); m.x.set(i, x); m.z.set(i, z); m.y.set(i, land::height(x, z)); m.hx.set(i, x); m.hz.set(i, z);
    m.yaw.set(i, hd); m.hd.set(i, hd); m.hp.set(i, d.hp.get()); m.nv.set(i, 1.0); m.disc.set(i, d.disc.get()); m.spd.set(i, d.spd.get()); m.sc.set(i, 1.0); m.seed.set(i, chance());
    m.td.set(i, 99.0); m.pd.set(i, 99.0); m.mov.set(i, 1); m.far.set(i, 1); m.st.set(i, if side == 1 { ADV } else { HOLD }); m.cd.set(i, rnd(1.0)); m.rcd.set(i, rnd(3.0));
    i
}
fn band(kind: u8, side: u8, x: f64, z: f64, hd: f64, files: usize, rows: usize) -> usize {
    let m = &*M;
    let all: Vec<f64> = (0..files * rows).map(|i| { let (a, e) = (((i % files) as f64 - (files as f64 - 1.0) / 2.0) * 1.25, -((i / files) as f64) * 1.4); man(kind, side, x + hd.cos() * a + hd.sin() * e, z - hd.sin() * a + hd.cos() * e, hd) as f64 }).collect();
    unsafe { std::slice::from_raw_parts_mut(room(all.len()) as *mut f64, all.len()) }.copy_from_slice(&all);
    let g = muster(all.len(), files);
    let c = &COS[g];
    for (i, s) in all.iter().enumerate() { let s = *s as usize; m.g.set(s, g as i32); m.row.set(s, (i / files) as i32); m.col.set(s, (i % files) as i32); }
    for (f, v) in [(&c.side, side as f64), (&c.kind, kind as f64), (&c.n, all.len() as f64), (&c.left, all.len() as f64), (&c.gap, 1.25), (&c.cg, 1.25), (&c.rg, 1.4), (&c.x, x), (&c.z, z), (&c.hx, x), (&c.hz, z), (&c.hd, hd), (&c.hh, hd), (&c.on, 1.0), (&c.near, 99.0), (&c.wind, 15.0), (&c.heave, 3.0), (&c.nerve, 1.0), (&c.w, -1.0), (&c.foe, -1.0), (&c.fh, f64::NAN), (&c.ride, (kind == 2) as u8 as f64)] { f.set(v) }
    measure(g);
    sort_sides();
    g
}
fn go(steps: usize) {
    for _ in 0..steps {
        wo().time.set(wo().time.get() + 1.0 / 60.0);
        step_grid(); step_companies(1.0 / 60.0); step_men(1.0 / 60.0); step_later(1.0 / 60.0); step_shots(1.0 / 60.0);
        event::done();
    }
}
fn standing(side: u8) -> usize { (0..count()).filter(|&i| M.side.at(i) == side && M.live(i)).count() }

#[test]
fn sampled_ground_is_the_ground() {
    for kind in 0..5 {
        let _g = field(kind);
        let want: Vec<f32> = (0..563 * 563).map(|i| land::height((i % 563) as f64 - 281.0, (i / 563) as f64 - 281.0) as f32).collect();
        let spots: Vec<(f64, f64, f64)> = (0..400).map(|_| { let (x, z) = (rng(-200.0, 200.0), rng(-200.0, 200.0)); (x, z, land::height(x, z)) }).collect();
        land::set_land(-1);
        unsafe { std::slice::from_raw_parts_mut(land::bake_room(), want.len()) }.copy_from_slice(&want);
        let worst = spots.iter().map(|s| (land::height(s.0, s.1) - s.2).abs()).fold(0.0, f64::max);
        assert!(worst < 0.25, "land {kind}: {worst}");
    }
}
#[test]
fn searches_agree_with_looking_at_everyone() {
    let _g = field(0);
    for i in 0..3000 { man((i % 3) as u8, (i % 2) as u8, rng(-60.0, 60.0), rng(-60.0, 60.0), 0.0); }
    near::build();
    for _ in 0..500 {
        let (x, z, r) = (rng(-60.0, 60.0), rng(-60.0, 60.0), rng(0.3, 2.0));
        let d = |i: usize| M.away(i, x, z);
        let all = (0..count()).filter(|&i| M.side.at(i) == 1 && d(i) < r).min_by(|&a, &b| d(a).total_cmp(&d(b)));
        assert_eq!(near::nearest(x, z, r, 1), all.map_or(-1, |i| i as i32));
        let mut got = vec![];
        near::within(x, z, r * 8.0, |i| if d(i) < r * 8.0 { got.push(i) });
        got.sort();
        assert_eq!(got, (0..count()).filter(|&i| d(i) < r * 8.0).collect::<Vec<_>>());
    }
}
#[test]
fn a_round_meets_the_men_in_its_way_in_order() {
    let _g = field(0);
    let a = man(0, 1, 0.0, 20.0, 0.0);
    let b = man(0, 1, 0.1, 10.0, 0.0);
    man(0, 1, 3.0, 15.0, 0.0);
    man(0, 0, 0.0, 15.0, 0.0);
    let mut hit = vec![];
    near::ray_men([0.0, land::height(0.0, 10.0) + 1.2, 0.0], [0.0, 0.0, 1.0], 100.0, false, &mut hit);
    assert_eq!(hit.iter().map(|h| h.0).collect::<Vec<_>>(), [b, a]);
    hit.clear();
    near::ray_men([0.0, land::height(0.0, 10.0) + 1.2, 0.0], [0.0, 0.0, 1.0], 100.0, true, &mut hit);
    assert_eq!(hit.len(), 3); // his own man too, with friendly fire on
}
#[test]
fn a_killed_man_is_dead_and_told_of_once() {
    let _g = field(0);
    let s = man(0, 1, 0.0, 0.0, 0.0);
    near::build();
    fight::kill(s, &fight::Blow::from(1.0));
    fight::kill(s, &fight::Blow::from(1.0));
    assert_eq!(M.st.at(s), DEAD);
    let log = unsafe { std::slice::from_raw_parts(event::ptr(), event::waiting()) };
    assert_eq!(log.chunks(event::WORDS).filter(|e| e[0] == event::DEATH as f32).count(), 1);
}
#[test]
fn only_men_in_the_picture_are_drawn() {
    let _g = field(0);
    for _ in 0..2000 { man(0, 1, rng(-150.0, 150.0), rng(-150.0, 150.0), 0.0); }
    let w = 0.6f64; // half the view, looking along z from the middle
    let side = |s: f64| [s * w.cos(), 0.0, w.sin(), 0.0];
    let v: Vec<f64> = [0.0, 2.0, 0.0].into_iter().chain(side(1.0)).chain(side(-1.0)).chain([0.0, 1.0, 1.0, 0.0]).chain([0.0, -1.0, 1.0, 0.0]).collect();
    let mut got = vec![];
    near::in_view(&v, false, &mut got);
    for i in 0..count() { let (x, z) = (M.x.at(i), M.z.at(i)); if z > 1.0 && (x / z).abs() < w.tan() { assert!(got.contains(&(i as u32))) } if z < -12.0 { assert!(!got.contains(&(i as u32))) } }
    assert!(got.len() < 800, "{}", got.len());
}
#[test]
fn arrows_come_down() {
    let _g = field(0);
    let a = man(1, 0, 0.0, 0.0, 0.0);
    let t = man(0, 1, 0.0, 40.0, 0.0);
    near::build();
    for _ in 0..30 { shots::loose(a, t as i32, 40.0, 1.45) }
    assert_eq!(shots::flying(), 30);
    for _ in 0..240 { shots::step(1.0 / 60.0) }
    assert!(shots::flying() <= 30);
    for _ in 0..60 * 15 { shots::step(1.0 / 60.0) }
    assert_eq!(shots::flying(), 0);
}
fn clash(start: f64) -> Vec<u32> {
    base::seed(start);
    for k in 0..4 { band(0, 0, k as f64 * 34.0 - 51.0, 0.0, 0.0, 24, 5); band(if k == 1 { 2 } else { 0 }, 1, k as f64 * 34.0 - 51.0, 45.0, PI, 24, 6); }
    go(60 * 45);
    (0..count()).flat_map(|i| [(M.x.at(i) as f32).to_bits(), (M.nv.at(i) as f32).to_bits(), M.st.at(i) as u32]).collect()
}
#[test]
fn a_battle_is_fought_and_comes_out_the_same_twice() {
    let _g = field(0);
    let a = clash(3.0);
    assert!(standing(0) + standing(1) < 1050, "nobody fell or ran: {} {}", standing(0), standing(1));
    for i in 0..count() {
        for (n, v) in [("x", M.x.at(i)), ("z", M.z.at(i)), ("y", M.y.at(i)), ("nv", M.nv.at(i)), ("yaw", M.yaw.at(i))] { assert!(v.is_finite(), "{n} of {i}") }
        let (g, r) = (M.g.at(i), M.row.at(i));
        if r >= 0 && COS[g as usize].on.get() != 0.0 && M.in_rank(i) { assert_eq!(company::man_at(g, M.col.at(i) as usize, r as usize), i as i32, "his place in the ranks") }
    }
    drop(_g);
    let _g = field(0);
    assert!(a == clash(3.0));
    drop(_g);
    let _g = field(0);
    assert!(a != clash(4.0));
}
/// Trunk, head and two legs: enough to fall over.
fn doll() -> Vec<f32> {
    let mut v = vec![0.0, 0.0, 4.0];
    let mut part = |b: f32, m: f32, par: f32, an: [f32; 3], lim: bool, a: [f32; 3], c: [f32; 3], r: f32| { v.extend([b, m, par]); v.extend(an); v.extend([0.0; 4]); v.extend([lim as u8 as f32, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 0.0, 0.0]); v.extend((0..3).map(|i| (a[i] + c[i]) / 2.0)); v.extend([1.0, 0.0]); v.extend(a); v.extend(c); v.push(r) };
    part(0.0, 35.0, -1.0, [0.0; 3], false, [0.0, 1.0, 0.0], [0.0, 1.4, 0.0], 0.12);
    part(2.0, 5.0, 0.0, [0.0, 1.5, 0.0], true, [0.0, 1.6, 0.0], [0.0, 1.7, 0.0], 0.1);
    part(7.0, 12.0, 0.0, [0.1, 0.9, 0.0], true, [0.1, 0.9, 0.0], [0.15, 0.1, 0.0], 0.06);
    part(9.0, 12.0, 0.0, [-0.1, 0.9, 0.0], true, [-0.1, 0.9, 0.0], [-0.15, 0.1, 0.0], 0.06);
    v
}
#[test]
fn a_body_falls_rests_and_can_be_woken() {
    let _g = field(0);
    body::reset(&[2.0; 221 * 221]);
    body::spec(0, &doll());
    body::settle();
    let id = [1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
    let mut at = id; at[3] = 5.0; at[7] = 2.05; at[11] = -4.0;
    let hit = body::Hit { v: None, dir: 0.5, bx: f32::NAN, bz: f32::NAN, hy: 1.3, f: 3.0 };
    assert!(body::make(&body::Who { man: 9, kind: 0, k: 1.0, yaw: 0.0, sp: 0.0, boxed: false, tall: false }, &at, &[id; 28], &hit, 40));
    let mut rested = false;
    for i in 0..60 * 12 {
        if body::prepare(None) { body::solve(1.0 / 60.0); body::tidy(1.0 / 60.0, 40, false); }
        if i == 300 { for (b, p) in body::limbs(9) { assert!(p[1] < 2.5 && p[1] > 1.9, "bone {b} at height {}", p[1]) } }
        rested |= unsafe { std::slice::from_raw_parts(body::reports().0, body::reports().1) }.chunks(8).any(|r| r[0] == body::RESTED && r[1] == 9.0);
        body::heard();
    }
    assert!(rested || body::awake() == 0);
    body::blast([5.0, 2.0, -3.0], 5.0, false, 40);
    assert_eq!(body::awake(), 1);
}
/// A long, crowded time of bodies, blasts, clods and a tank driving through: nothing may stop the engine, leave the ground or be lost count of.
#[test]
fn many_bodies_for_a_long_time() {
    let _g = field(0);
    base::seed(5.0);
    let rise: Vec<f32> = (0..221 * 221).map(|i| ((i / 221) as f32 * 0.3).sin() * 1.5 + ((i % 221) as f32 * 0.2).cos()).collect();
    for round in 0..3 {
        body::reset(&rise);
        body::spec(0, &doll());
        body::solid(1, [4.0, 1.0, 6.0], [0.0, 0.0, 0.0, 1.0], &[0.8, 0.5]);
        body::settle();
        let (mut man, mut asked) = (0, 0);
        for i in 0..60 * 60 {
            let t = i as f32 / 60.0;
            if i % 9 == 0 {
                let (x, z, a) = (rng(-9.0, 9.0) as f32, rng(-9.0, 9.0) as f32, rng(0.0, 6.28) as f32);
                let (s, c) = a.sin_cos();
                let id = [1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
                let at = [c, 0.0, s, x, 0.0, 1.0, 0.0, 2.6, -s, 0.0, c, z];
                // now and then on exactly the same spot as another, which engines like least
                let at = if i % 45 == 0 { [1.0, 0.0, 0.0, 2.0, 0.0, 1.0, 0.0, 2.6, 0.0, 0.0, 1.0, 2.0] } else { at };
                let v = chance() < 0.5;
                let hit = body::Hit { v: v.then(|| [rng(-14.0, 14.0) as f32, rng(3.0, 12.0) as f32, rng(-14.0, 14.0) as f32]), dir: a, bx: f32::NAN, bz: f32::NAN, hy: if v { f32::NAN } else { rng(0.1, 1.8) as f32 }, f: 4.0 };
                asked += body::make(&body::Who { man, kind: 0, k: 1.0, yaw: a, sp: 2.0, boxed: i % 2 == 0, tall: false }, &at, &[id; 28], &hit, 40) as i32;
                man += 1;
            }
            if i % 70 == 0 { body::blast([rng(-5.0, 5.0) as f32, 1.5, rng(-5.0, 5.0) as f32], 6.0, i % 140 == 0, 40); body::throw_clods(0.0, 0.0, 5.0, 14) }
            if i % 11 == 0 { body::shot([0.0, 2.0, -20.0], [0.02, -0.02, 1.0], 80.0) }
            let tank = body::Tank { p: [(t * 0.7).sin() * 8.0, 1.0, (t * 0.5).cos() * 8.0], body: t, sp: 6.0, alive: true };
            if body::prepare((round == 1).then_some(tank)) { body::solve(if i % 5 == 0 { 0.04 } else { 1.0 / 60.0 }); body::tidy(1.0 / 60.0, 40, i % 500 > 450) }
            for r in unsafe { std::slice::from_raw_parts(body::reports().0, body::reports().1) }.chunks(8) { assert!(r.iter().all(|v| v.is_finite()) && r[4] > -8.0, "{r:?}") }
            body::heard();
            assert!(body::moving() <= body::LIVE && body::bodies() < body::LIVE * 5 + 95);
        }
        assert!(asked > 150, "{asked}");
    }
}
/// The page may take men out of their companies at any moment (s.g = null), also while they rally, run or lead.
#[test]
fn men_taken_out_of_their_companies_go_on() {
    let _g = field(0);
    base::seed(9.0);
    for k in 0..3 { band(k % 2, 0, k as f64 * 34.0 - 34.0, 0.0, 0.0, 24, 5); band(if k == 1 { 2 } else { 0 }, 1, k as f64 * 34.0 - 34.0, 35.0, PI, 24, 6); }
    for t in 0..40 {
        go(60);
        for _ in 0..12 { let s = rnd(count() as f64) as usize; M.g.set(s, -1); if t % 3 == 0 { M.row.set(s, -1) } if t % 2 == 0 && M.live(s) { M.rally.set(s, 3.0) } }
    }
    for i in 0..count() { assert!(M.x.at(i).is_finite() && M.nv.at(i).is_finite()) }
}

/// A wall of drums across x = -6 to 6 at this z, as high as this above the ground.
fn fence(z: f64, h: f64) {
    let rows: Vec<f64> = (-12..=12).flat_map(|i| { let x = i as f64 * 0.5; [x, z, 0.4, land::height(x, z) + h, 0.0] }).collect();
    land::set_walls(&rows);
}
#[test]
fn a_wall_stops_a_shot_from_either_side() {
    let _g = field(0);
    fence(10.0, 2.6);
    for (a, b) in [(2.0, 18.0), (18.0, 2.0)] {
        let y = land::height(0.0, 10.0) + 1.4;
        assert!(cover::hit(0.0, y, a, 0.0, y, b, 0.0, 0.0) >= 0.0);
        assert!(cover::hit(0.0, y + 3.0, a, 0.0, y + 3.0, b, 0.0, 0.0) < 0.0);
        assert!(cover::hit(20.0, y, a, 20.0, y, b, 0.0, 0.0) < 0.0);
    }
    clear();
    land::set_walls(&[]);
    assert!(cover::hit(0.0, land::height(0.0, 10.0) + 1.4, 2.0, 0.0, land::height(0.0, 10.0) + 1.4, 18.0, 0.0, 0.0) < 0.0, "the wall of the last battle is gone");
}
#[test]
fn a_gun_falls_silent_with_its_last_gunner() {
    let _g = field(0);
    let d = &KINDS[3];
    for (c, v) in [(&d.hp, 30.0), (&d.h, 1.3), (&d.r, 1.0), (&d.gun, 1.0), (&d.rng, SHELL), (&d.rd, 200.0), (&d.rcd, 9.0), (&d.spd, 0.0), (&d.mz, 1.45), (&d.wreck, 4.0)] { c.set(v) }
    let gun = man(3, 1, 0.0, 0.0, 0.0);
    let crew: Vec<usize> = (0..3).map(|i| { let q = man(0, 1, i as f64 - 1.0, -1.5, 0.0); M.gc.set(q, gun as i32); q }).collect();
    crew::join();
    M.cn.set(gun, 3.0);
    near::build();
    assert_eq!(crew::serving(gun), 3);
    let full = crew::pace(gun);
    fight::kill(crew[0], &fight::Blow::from(1.0));
    assert_eq!(crew::serving(gun), 2);
    assert!(crew::pace(gun) > full);
    for q in &crew[1..] { fight::kill(*q, &fight::Blow::from(1.0)) }
    assert_eq!(crew::serving(gun), 0);
    assert!(!M.live(gun));
    assert_eq!(M.kind.at(gun), 4, "it has become its wreck");
}
