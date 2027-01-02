//! What happened, for the page to turn into sound and pictures. Records of 12 numbers: what, who, and ten more.
use crate::base::One;
use std::cell::RefCell;

pub const WORDS: usize = 12;
pub const NAMES: &str = "none,death,tally,cry,musket,loose,hit,clash,neigh,heave,push,look,fled,splash,puff,chip,wreck";
pub const DEATH: u8 = 1; // who, flags (1 by you, 2 thrown, 4 has a direction, 8 was wounded before), dir, bx, bz, hy, f, vx, vy, vz. hy and f are NaN when not given
pub const TALLY: u8 = 2; // who, by you
pub const CRY: u8 = 3; // who, big
pub const MUSKET: u8 = 4; // who, smoke, flash, sound
pub const LOOSE: u8 = 5; // who, how, x, y, z, twang
pub const HIT: u8 = 6; // who or -1, how much, x, z, and 1: it rings on armour, 2: a blow by hand: you are struck
pub const CLASH: u8 = 7; // who, x, z, on a shield
pub const NEIGH: u8 = 8; // who, x, z
pub const HEAVE: u8 = 9; // who, x, z
pub const PUSH: u8 = 10; // -, x, y, z, r, small: an explosion moves the fallen
pub const LOOK: u8 = 11; // men felled, x, y, z, r, small, side, by a soldier: an explosion to be seen and heard
pub const FLED: u8 = 12; // who
pub const SPLASH: u8 = 13; // -, x, y, z: a ball strikes the earth
pub const PUFF: u8 = 14; // who, x, y, z: a body lands
pub const CHIP: u8 = 15; // -, x, y, z: a wall is struck
pub const WRECK: u8 = 16; // who: a gun falls silent and becomes its wreck

static LOG: One<RefCell<Vec<f32>>> = One(RefCell::new(Vec::new()));

pub fn tell(what: u8, who: f64, rest: &[f64]) {
    let mut l = LOG.borrow_mut();
    let e = l.len() + WORDS;
    l.push(what as f32);
    l.push(who as f32);
    l.extend(rest.iter().map(|v| *v as f32));
    l.resize(e, 0.0);
}
/// How many numbers wait to be read, starting at `ptr()`. Call `done` once they are copied out.
pub fn waiting() -> usize { LOG.borrow().len() }
pub fn ptr() -> *const f32 { LOG.borrow().as_ptr() }
pub fn done() { LOG.borrow_mut().clear() }
