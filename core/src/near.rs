//! Who is where: the 2 m grid for neighbours, the 14 m squares for enemies further off, the fallen underfoot,
//! and straight lines through the crowd.
use crate::base::*;
use crate::men::*;
use std::cell::{Cell, RefCell};

/* ---------- neighbour grid ---------- */
pub const GN: i32 = 280;
static GRID: One<[Cell<i32>; (GN * GN) as usize]> = One([const { Cell::new(-1) }; (GN * GN) as usize]);
static NEXT: One<[Cell<i32>; MAX]> = One([const { Cell::new(-1) }; MAX]);
pub fn grid_at() -> (usize, usize) { (GRID.as_ptr() as usize, NEXT.as_ptr() as usize) }
static BEAT: One<Cell<u32>> = One(Cell::new(1));
#[inline(always)] pub fn gi(v: f64) -> i32 { ((v / 2.0) as i32 + GN / 2).clamp(0, GN - 1) }
pub fn reset_beat(v: u32) { BEAT.set(v) }
pub fn build() {
    if count() > 1500 { BEAT.set(BEAT.get() + 1); if BEAT.get() & 1 != 0 { return } }
    for c in GRID.iter() { c.set(-1) }
    let m = &*M;
    for i in 0..count() {
        if !m.live(i) { continue }
        let c = &GRID[(gi(m.z.at(i)) * GN + gi(m.x.at(i))) as usize];
        NEXT[i].set(c.get());
        c.set(i as i32);
    }
}
/// Every living man in the squares within `r` of a point, in the grid's own order. The closure says whether to go on.
#[inline(always)] pub fn around(x: f64, z: f64, r: i32, mut f: impl FnMut(usize)) {
    let (cx, cz) = (gi(x), gi(z));
    for a in (cz - r).max(0)..=(cz + r).min(GN - 1) { for b in (cx - r).max(0)..=(cx + r).min(GN - 1) { cell(a, b, &mut f) } }
}
/// Every living man in one square of the grid.
pub fn square(row: i32, col: i32, mut f: impl FnMut(usize)) { cell(row, col, &mut f) }
#[inline(always)] fn cell(row: i32, col: i32, f: &mut impl FnMut(usize)) {
    let mut j = GRID[(row * GN + col) as usize].get();
    while j >= 0 { let k = NEXT[j as usize].get(); f(j as usize); j = k }
}
/// The closest living man of one side within `r`, or -1.
pub fn nearest(x: f64, z: f64, r: f64, side: u8) -> i32 {
    let m = &*M;
    let (mut best, mut bd) = (NONE, r * r);
    around(x, z, 1, |j| { let (ex, ez) = (m.x.at(j) - x, m.z.at(j) - z); let e = ex * ex + ez * ez; if m.side.at(j) == side && m.live(j) && e < bd { bd = e; best = j as i32 } });
    best
}
/// Squares in rings around one, from the middle out. `f` answers how many rings are still worth looking at.
#[inline(always)] fn rings(a: i32, b: i32, n: i32, mut stop: impl FnMut(i32) -> bool, mut f: impl FnMut(i32)) {
    let mut r = 0;
    while stop(r) {
        for j in b - r..=b + r {
            if j < 0 || j >= n { continue }
            let step = if j == b - r || j == b + r { 1 } else { (2 * r).max(1) };
            let mut i = a - r;
            while i <= a + r { if i >= 0 && i < n { f(j * n + i) } i += step }
        }
        r += 1;
    }
}
pub fn near_foe(s: usize, reach: i32) -> i32 {
    let m = &*M;
    let (sx, sz, side) = (m.x.at(s), m.z.at(s), m.side.at(s));
    let (best, bd, stop, ring) = (Cell::new(NONE), Cell::new(1e9), Cell::new(reach), Cell::new(0));
    rings(gi(sx), gi(sz), GN, |r| { ring.set(r); r <= stop.get() }, |c| {
        let mut k = GRID[c as usize].get();
        while k >= 0 {
            let q = k as usize;
            k = NEXT[q].get();
            if m.side.at(q) == side || !m.live(q) { continue }
            let (ex, ez) = (m.x.at(q) - sx, m.z.at(q) - sz);
            let e = ex * ex + ez * ez + if m.st.at(q) == FLEE { 900.0 } else { 0.0 };
            if e < bd.get() { bd.set(e); best.set(q as i32); if e < 900.0 { stop.set(stop.get().min(ring.get() + 1)) } }
        }
    });
    best.get()
}

/* ---------- the field in 14 m squares ---------- */
const CN: i32 = 42;
static SQ: One<[[Cell<i32>; (CN * CN) as usize]; 2]> = One([const { [const { Cell::new(-1) }; (CN * CN) as usize] }; 2]);
static CEN: One<Cell<f64>> = One(Cell::new(0.0));
#[inline(always)] fn ci(v: f64) -> i32 { ((v / 14.0).floor() as i32 + CN / 2).clamp(0, CN - 1) }
pub fn census_soon() { CEN.set(0.0) }
pub fn census(dt: f64) {
    CEN.set(CEN.get() - dt);
    if CEN.get() > 0.0 { return }
    CEN.set(0.3);
    let (m, w) = (&*M, wo());
    for q in SQ.iter() { for c in q { c.set(-1) } }
    let mut ring = [0i32; 24];
    let mut shooters = 0;
    for i in 0..count() {
        let st = m.st.at(i);
        if matches!(st, DEAD | GONE | WAIT) { continue }
        let d = (m.away(i, w.px.get(), w.pz.get()) / 4.0) as usize;
        if d < 24 { ring[d] += 1 }
        let side = m.side.at(i);
        if side != 0 && m.kind(i).rng.get() != 0.0 && d < 20 { shooters += 1 }
        if st != FLEE && st != HURT { SQ[side as usize][(ci(m.z.at(i)) * CN + ci(m.x.at(i))) as usize].set(i as i32) }
    }
    // how close counts as close to you: as many men as the device can move in full
    let (cap, max) = match w.gfx.get() as i32 { 2 => (300, 16), 1 => (190, 11), _ => (110, 7) };
    let (mut n, mut r) = (0, 3);
    for i in 0..max { n += ring[i]; if i >= 3 && n > cap { break } r = i + 1 }
    w.near2.set((r * 4 * r * 4) as f64);
    w.eyes.set((12.0 / (shooters + 1) as f64).min(0.14));
}
pub fn far_foe(s: usize) -> i32 {
    let m = &*M;
    let (sx, sz) = (m.x.at(s), m.z.at(s));
    let sq = &SQ[1 - m.side.at(s) as usize];
    let (best, bd, stop, ring) = (Cell::new(NONE), Cell::new(1e9), Cell::new(CN), Cell::new(0));
    rings(ci(sx), ci(sz), CN, |r| { ring.set(r); r < stop.get() }, |c| {
        let k = sq[c as usize].get();
        if k < 0 || !m.live(k as usize) { return }
        let (ex, ez) = (m.x.at(k as usize) - sx, m.z.at(k as usize) - sz);
        let e = ex * ex + ez * ez;
        if e < bd.get() { bd.set(e); best.set(k); if stop.get() == CN { stop.set(ring.get() + 2) } }
    });
    best.get()
}

/* ---------- the fallen, so the living can step round them ---------- */
const DN: i32 = 600;
static LAIN: One<[Cell<u8>; (DN * DN) as usize]> = One([const { Cell::new(0) }; (DN * DN) as usize]);
static LAIN_T: One<Cell<f64>> = One(Cell::new(0.0));
pub fn map_fallen_soon() { LAIN_T.set(0.0) }
#[inline(always)] fn di(v: f64) -> i32 { (v / 0.5) as i32 + DN / 2 }
pub fn lain(x: f64, z: f64) -> u8 { let (i, j) = (di(x), di(z)); if i < 1 || j < 1 || i >= DN - 1 || j >= DN - 1 { 0 } else { LAIN[(j * DN + i) as usize].get() } }
pub fn map_fallen(dt: f64) {
    LAIN_T.set(LAIN_T.get() - dt);
    if LAIN_T.get() > 0.0 { return }
    LAIN_T.set(0.4);
    for c in LAIN.iter() { c.set(0) }
    let m = &*M;
    for s in 0..count() {
        if m.st.at(s) != DEAD { continue }
        let (i, j) = (di(m.x.at(s)), di(m.z.at(s)));
        let n = if m.kind(s).h.get() > 2.0 { 2 } else { 1 };
        if i < 3 || j < 3 || i >= DN - 3 || j >= DN - 3 { continue }
        for a in -n..=n { for b in -n..=n { LAIN[((j + a) * DN + i + b) as usize].set(n as u8) } }
    }
}

/* ---------- all men within a circle ---------- */
static FAR2: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));
/// Calls `f` for every man who may be within `r` of a point, in order. The distances are worked out four at a time and with
/// a little to spare, so whoever needs the exact answer still has to ask.
pub fn within(x: f64, z: f64, r: f64, mut f: impl FnMut(usize)) {
    let n = count();
    let mut d = FAR2.take();
    d.resize(n.next_multiple_of(4), f32::MAX);
    // the columns are only read here, and nothing else runs meanwhile
    let (xs, zs) = unsafe { (std::slice::from_raw_parts(M.x.ptr(), d.len()), std::slice::from_raw_parts(M.z.ptr(), d.len())) };
    let (px, pz) = (x as f32, z as f32);
    for ((d, x), z) in d.iter_mut().zip(xs).zip(zs) { let (a, b) = (x - px, z - pz); *d = a * a + b * b }
    let lim = ((r + 0.01) * (r + 0.01)) as f32;
    for i in 0..n { if d[i] <= lim { f(i) } }
    FAR2.replace(d);
}

/* ---------- a straight line through the crowd ---------- */
/// Men struck by a ray, nearest first: who, how far along, how high up. The other side's, and yours too if `own`.
pub fn ray_men(o: [f64; 3], d: [f64; 3], max: f64, own: bool, out: &mut Vec<(usize, f64, f64)>) {
    out.clear();
    let f = d[0] * d[0] + d[2] * d[2];
    if f < 1e-4 { return }
    let m = &*M;
    let slack = if wo().coarse.get() != 0.0 { 0.35 } else { 0.06 };
    // first how far each man is from the line, four at a time
    let n = count();
    let mut c = FAR2.take();
    c.resize(n.next_multiple_of(4), f32::MAX);
    let (xs, zs) = unsafe { (std::slice::from_raw_parts(m.x.ptr(), c.len()), std::slice::from_raw_parts(m.z.ptr(), c.len())) };
    let fl = f.sqrt();
    let (ox, oz, nx, nz) = (o[0] as f32, o[2] as f32, (d[0] / fl) as f32, (d[2] / fl) as f32);
    for ((c, x), z) in c.iter_mut().zip(xs).zip(zs) { *c = ((x - ox) * nz - (z - oz) * nx).abs() }
    for s in 0..n {
        if c[s] > 3.2 || !own && m.side.at(s) == 0 || !m.hittable(s) { continue }
        let (sx, sz, k) = (m.x.at(s), m.z.at(s), m.kind(s));
        let t = ((sx - o[0]) * d[0] + (sz - o[2]) * d[2]) / f;
        if t < 0.2 || t > max { continue }
        let (ex, ez) = (o[0] + d[0] * t - sx, o[2] + d[2] * t - sz);
        let gun = k.gun.get() != 0.0;
        let r = if gun { 0.5 } else { k.r.get() * if k.h.get() > 2.0 { 1.15 } else { 0.95 } } + if m.side.at(s) != 0 { slack } else { 0.06 } + t * 0.0012;
        if ex * ex + ez * ez > r * r { continue }
        let y = o[1] + d[1] * t - m.y.at(s);
        if y < -0.1 || y > if gun { 1.15 } else { k.h.get() } * crate::cover::shows(s) + 0.08 { continue }
        out.push((s, t, y));
    }
    FAR2.replace(c);
    out.sort_by(|a, b| a.1.total_cmp(&b.1));
}

/// Who can be in the picture: everyone on the field, less those outside the four sides of the view by more than their own size. Someone close by but
/// out of sight is kept while there are shadows, for his may fall into the picture. `v` is the camera's place and four planes of 4 numbers, as in horde.js.
pub fn in_view(v: &[f64], shadows: bool, out: &mut Vec<u32>) {
    let m = &*M;
    let c: [f32; 3] = [v[0] as f32, v[1] as f32 - 1.0, v[2] as f32];
    let p: Vec<[f32; 3]> = v[3..19].chunks_exact(4).map(|p| [p[0] as f32, p[1] as f32, p[2] as f32]).collect();
    out.clear();
    for i in 0..count() {
        if matches!(m.st.at(i), GONE | WAIT) { continue }
        let (x, y, z) = (m.x.at(i) as f32 - c[0], m.y.at(i) as f32 - c[1], m.z.at(i) as f32 - c[2]);
        let d2 = x * x + y * y + z * z;
        if d2 <= 676.0 && shadows { out.push(i as u32); continue }
        let r = if d2 > 8100.0 { -3.2 } else { -6.0 };
        if p.iter().all(|p| x * p[0] + y * p[1] + z * p[2] >= r) { out.push(i as u32) }
    }
}
