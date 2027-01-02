//! Where everything is kept: every man, company and unit, as plain columns of numbers that JavaScript reads in place.
//! `layout()` describes them by name; core.js builds its accessors from that text, so this file is the only list there is.
use crate::base::*;
use std::cell::Cell;

/* ---------- what a man is doing ---------- */
pub const ADV: u8 = 0;
pub const HOLD: u8 = 1;
pub const STAND: u8 = 2;
pub const BALK: u8 = 3;
pub const COWER: u8 = 4;
pub const FLEE: u8 = 5;
pub const PAUSE: u8 = 6;
pub const HURT: u8 = 7;
pub const WAIT: u8 = 8;
pub const DEAD: u8 = 9;
pub const GONE: u8 = 10;
pub const STATES: &str = "adv,hold,stand,balk,cower,flee,pause,hurt,wait,dead,gone";

/// Nobody, and you: what `tg` holds besides the number of a man.
pub const NONE: i32 = -1;
pub const YOU: i32 = -2;

macro_rules! columns {
    ($name:ident, $stat:ident; $($f:ident : $t:ident),* $(,)?) => {
        #[repr(C)]
        pub struct $name { $(pub $f: $t),* }
        // every kind of column is made of cells for which all zeroes is a valid value
        pub static $stat: One<$name> = One(unsafe { std::mem::zeroed() });
        impl $name {
            pub fn describe(&self, out: &mut String) { $( out.push_str(stringify!($f)); out.push(':'); out.push_str(stringify!($t)); out.push(':'); out.push_str(&(&self.$f as *const _ as usize).to_string()); out.push(' '); )* }
            /// Everything about man `i` back to nothing.
            pub fn wipe(&self, i: usize) { $( self.$f.0[i].take(); )* }
        }
    };
}
columns! { Men, M;
    // place, facing, speed
    x: F, y: F, z: F, yaw: F, sp: F, hx: F, hz: F, hd: F, spd: F, sc: F, seed: F,
    // carried along between decisions when far off (see glide)
    mx: F, my: F, mz: F, wy: F, pv: F, gv: F, nx: F, nl: F,
    // body and mind
    hp: F, nv: F, disc: F, flinch: F, td: F, pd: F, th: F, cd: F, rcd: F, fl: F, fr: F,
    // pose
    ph: F, stride: F, atk: F, cr: F, fear: F, pitch: F, roll: F, turn: F, ls: F, up: F, sd: F, rk: F,
    // his place in the ranks, shoves, horses
    jx: F, jz: F, hv: F, kx: F, kz: F, rear: F, r0: F, rally: F, va: F, vt: F, vix: F, viz: F, chg: F, am: F,
    // crouching and staring because of you (ff.js): until when; and until when he sees nothing to shoot at
    dk: F, gl: F, glA: F, dw: F, blind: F,
    // a gunner's place by his gun; a gun's own place, how many served it, how far it has run back
    px: F, pz: F, pa: F, gx: F, gz: F, cn: F, back: F,
    // times of things; NaN means never
    hot: F, hitAt: F, shotAt: F, fh: F, posed: F,
    // wounded, falling, fallen
    lw: F, end: F, dt: F, vx: F, vy: F, vz: F, fall: F, spin: F, twist: F, p0: F, p1: F, p2: F, p3: F, p4: F, ax: F, ay: F, az: F,
    st: B, was: B, side: B, kind: B, far: B, mov: B, level: B, hold: B, set: B, shf: B, off: B, stood: B, ran: B, lostCo: B, out: B, done: B, air: B, tp: B, side2: B, boss: B, veerOn: B, viaOn: B, posedOn: B, cov: B, std: B, role: B,
    tg: I, look: I, gc: I, g: I, bg: I, w: I, row: I, col: I,
}

impl Men {
    #[inline(always)] pub fn live(&self, i: usize) -> bool { !matches!(self.st.at(i), DEAD | HURT | GONE | WAIT) }
    #[inline(always)] pub fn hittable(&self, i: usize) -> bool { self.live(i) || self.st.at(i) == HURT }
    #[inline(always)] pub fn in_rank(&self, i: usize) -> bool { matches!(self.st.at(i), ADV | HOLD | STAND) }
    #[inline(always)] pub fn kind(&self, i: usize) -> &'static Kind { &KINDS[self.kind.at(i) as usize] }
    #[inline(always)] pub fn away(&self, i: usize, x: f64, z: f64) -> f64 { hyp(self.x.at(i) - x, self.z.at(i) - z) }
}

/* ---------- kinds of soldier, from UNITS in units.js ---------- */
macro_rules! numbers {
    ($name:ident, $stat:ident, $n:expr; $($f:ident),* $(,)?) => {
        #[repr(C)]
        pub struct $name { $(pub $f: Cell<f64>),* }
        pub static $stat: One<[$name; $n]> = One(unsafe { std::mem::zeroed() });
        impl $name {
            pub const FIELDS: &'static str = concat!($(stringify!($f), " "),*);
            pub const SIZE: usize = std::mem::size_of::<$name>() / 8;
        }
    };
}
numbers! { Kind, KINDS, 256; hp, spd, atk, def, r, h, cd, reach, sweep, disc, horse, boss, shield, pike, body, throws,
    // guns: whether it is one, on a bed, loaded from behind, the great bombard, where the muzzle is, and the kind that is left of it (-1: none)
    gun, bed, breech, big, mz, wreck,
    // shooting: how (0 not at all, 1 arrow, 2 ball, 3 shell), how far, how often
    rng, rd, rcd }
pub const ARROW: f64 = 1.0;
pub const BALL: f64 = 2.0;
pub const SHELL: f64 = 3.0;

/* ---------- companies ---------- */
pub const CO: usize = 512;
numbers! { Company, COS, CO; side, kind, n, left, w, whold, res, gap, cg, rg, x, z, hd, hx, hz, hh, v, t, on, free, go,
    foe, near, inC, con, wind, rest, away, halt, firing, run, heave, scare, elan, stuck, nerve, bx, bz, home, back, idle, hw, dep, on2, t0, over, bl, wtill, fh, lost, ride,
    sw, sink, open, was, ran, routs, pause, nv, cols }

impl Company {
    #[inline(always)] pub fn is(c: &Cell<f64>) -> bool { c.get() != 0.0 }
}

/* ---------- the world as the page knows it: one row, written before every step ---------- */
numbers! { World, WORLD, 1; time, px, py, pz, alive, play, body, melee, shot, ball, tank, apache, eye, gfx, lane, pass, redoubt, redge, advance, stakes, shells_ok,
    broke0, broke1, charge0, charge1, mor0, mor1, boss, near2, eyes, sound, live0, live1, coarse,
    // how much you steady the men around you, within what distance, and how much longer the other side is driven on (whip in battles.js)
    lead, lead_r, whip,
    // friendly fire, and the fire you put in your men by felling the enemy; where you look; how high the sea stands (NaN: none);
    // whether the field has its own ground (lands.js), and how to get through its walls and how wide it is (land.rs)
    ff, zeal, yaw, sea, land, gate, span }

#[inline(always)] pub fn wo() -> &'static World { &WORLD[0] }
#[inline(always)] pub fn now() -> f64 { WORLD[0].time.get() }
impl World {
    #[inline(always)] pub fn broke(&self, k: usize) -> bool { (if k == 0 { &self.broke0 } else { &self.broke1 }).get() != 0.0 }
    #[inline(always)] pub fn charge(&self, k: usize) -> bool { (if k == 0 { &self.charge0 } else { &self.charge1 }).get() != 0.0 }
    #[inline(always)] pub fn mor(&self, k: usize) -> f64 { (if k == 0 { &self.mor0 } else { &self.mor1 }).get() }
}

pub static COUNT: One<Cell<usize>> = One(Cell::new(0));
#[inline(always)] pub fn count() -> usize { COUNT.get() }
/// Waves of battles.js that have set off, and those told to stand their ground.
pub static WAVE_DONE: One<[Cell<u8>; 256]> = One([const { Cell::new(0) }; 256]);

pub fn layout() -> String {
    let mut s = String::new();
    s.push_str("roles "); s.push_str(crate::crew::ROLES); s.push('\n'); s.push_str("states "); s.push_str(STATES); s.push('\n');
    s.push_str("men "); M.describe(&mut s); s.push('\n');
    for (n, f, size, p) in [("kinds", Kind::FIELDS, Kind::SIZE, KINDS.as_ptr() as usize), ("companies", Company::FIELDS, Company::SIZE, COS.as_ptr() as usize), ("world", World::FIELDS, World::SIZE, WORLD.as_ptr() as usize)] {
        s.push_str(&format!("{n} {p} {size} {f}\n"));
    }
    s.push_str(&format!("grid {} {}\n", crate::near::grid_at().0, crate::near::grid_at().1));
    s.push_str(&format!("waves {}\n", WAVE_DONE.as_ptr() as usize));
    s
}
