//! Small things everything else uses: shared columns, numbers as JavaScript rounds them, and chance.
use std::cell::Cell;

/// Most men on the field at once. A little over 16,384, so that the columns do not all land on the same lines of the processor's cache.
pub const MAX: usize = 16400;

/// One property of every man, as 32-bit numbers. Worked on as 64-bit, the way JavaScript does, so both give the same answer.
#[repr(transparent)]
pub struct F(pub [Cell<f32>; MAX]);
/// One property of every man as a small whole number or a yes/no.
#[repr(transparent)]
pub struct B(pub [Cell<u8>; MAX]);
/// One property of every man as a whole number. -1 stands for nobody.
#[repr(transparent)]
pub struct I(pub [Cell<i32>; MAX]);

impl F {
    #[inline(always)] pub fn at(&self, i: usize) -> f64 { self.0[i].get() as f64 }
    #[inline(always)] pub fn set(&self, i: usize, v: f64) { self.0[i].set(v as f32) }
    #[inline(always)] pub fn add(&self, i: usize, v: f64) { self.0[i].set((self.0[i].get() as f64 + v) as f32) }
    /// The smoothing step `x = lerp(x, to, k)`.
    #[inline(always)] pub fn ease(&self, i: usize, to: f64, k: f64) { let a = self.at(i); self.set(i, a + (to - a) * k) }
    #[inline(always)] pub fn least(&self, i: usize, v: f64) { self.set(i, self.at(i).max(v)) }
    pub fn ptr(&self) -> *const f32 { self.0.as_ptr() as *const f32 }
}
impl B {
    #[inline(always)] pub fn at(&self, i: usize) -> u8 { self.0[i].get() }
    #[inline(always)] pub fn on(&self, i: usize) -> bool { self.0[i].get() != 0 }
    #[inline(always)] pub fn set(&self, i: usize, v: u8) { self.0[i].set(v) }
    #[inline(always)] pub fn put(&self, i: usize, v: bool) { self.0[i].set(v as u8) }
}
impl I {
    #[inline(always)] pub fn at(&self, i: usize) -> i32 { self.0[i].get() }
    #[inline(always)] pub fn set(&self, i: usize, v: i32) { self.0[i].set(v) }
}

/// The module runs on one thread, so plain cells may sit in statics.
pub struct One<T>(pub T);
unsafe impl<T> Sync for One<T> {}
impl<T> std::ops::Deref for One<T> { type Target = T; #[inline(always)] fn deref(&self) -> &T { &self.0 } }

pub const PI: f64 = std::f64::consts::PI;
#[inline(always)] pub fn lerp(a: f64, b: f64, t: f64) -> f64 { a + (b - a) * t }
#[inline(always)] pub fn clamp(v: f64, a: f64, b: f64) -> f64 { if v < a { a } else if v > b { b } else { v } }
#[inline(always)] pub fn hyp(a: f64, b: f64) -> f64 { (a * a + b * b).sqrt() }
#[inline(always)] pub fn sin(a: f64) -> f64 { a.sin() }
#[inline(always)] pub fn cos(a: f64) -> f64 { a.cos() }
#[inline(always)] pub fn atan2(a: f64, b: f64) -> f64 { a.atan2(b) }
#[inline(always)] pub fn exp(a: f64) -> f64 { a.exp() }
/// Math.round
#[inline(always)] pub fn round(a: f64) -> f64 { (a + 0.5).floor() }
/// Turns an angle into the nearest equal one between -pi and pi, as game.js does.
#[inline(always)] pub fn wrap(a: f64) -> f64 { ((a + PI) % 6.2832 + 6.2832) % 6.2832 - PI }
#[inline(always)] pub fn turn_by(a: f64, b: f64) -> f64 { let e = a - b; atan2(sin(e), cos(e)) }

static SEED: One<Cell<[u64; 2]>> = One(Cell::new([0x9E37_79B9_7F4A_7C15, 0xD1B5_4A32_D192_ED03]));
pub fn seed(v: f64) {
    let mut z = v.to_bits() ^ 0x5851_F42D_4C95_7F2D;
    let mut next = || { z = z.wrapping_add(0x9E37_79B9_7F4A_7C15); let mut x = z; x = (x ^ (x >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9); x = (x ^ (x >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB); x ^ (x >> 31) };
    SEED.set([next(), next() | 1]);
}
/// With the feature `trace` every draw notes the line that asked for it, to find where two sets of rules part ways.
#[cfg(feature = "trace")] pub static DRAWS: One<std::cell::RefCell<Option<String>>> = One(std::cell::RefCell::new(None));
/// Math.random (xoroshiro128+).
#[inline] #[cfg_attr(feature = "trace", track_caller)] pub fn chance() -> f64 {
    #[cfg(feature = "trace")] if let Some(t) = DRAWS.borrow_mut().as_mut() { let l = std::panic::Location::caller(); t.push_str(&format!("{}:{}\n", l.file(), l.line())) }
    let [a, mut b] = SEED.get();
    let r = a.wrapping_add(b);
    b ^= a;
    SEED.set([a.rotate_left(24) ^ b ^ (b << 16), b.rotate_left(37)]);
    (r >> 11) as f64 * (1.0 / (1u64 << 53) as f64)
}
/// rnd(a): 0 to a.  rng(a, b): a to b.
#[inline(always)] #[cfg_attr(feature = "trace", track_caller)] pub fn rnd(a: f64) -> f64 { chance() * a }
#[inline(always)] #[cfg_attr(feature = "trace", track_caller)] pub fn rng(a: f64, b: f64) -> f64 { a + chance() * (b - a) }
