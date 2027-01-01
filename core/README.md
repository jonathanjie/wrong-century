# The battle in Rust

This crate is the battle without pictures or sound: every man's choices and steps, companies, nerve, blows, arrows, explosions, and the falling bodies.
It is compiled to one WebAssembly file, which `../core.js` loads. Everything else (input, camera, menus, sound, particles, drawing, reading `battles.js`) stays in JavaScript.

    sh core/build.sh                 builds ../assets/core.wasm and ../assets/core.wasm.js
    cd core && cargo test     checks that need no browser

The built files are committed, so nobody needs Rust to play or to edit battles. Build again after changing anything in `src/`. The toolchain
(`rust-toolchain.toml`), the crates (`Cargo.lock`) and wasm-opt (`tools/package-lock.json`) are pinned, and paths are taken out, so the same source gives the same bytes.

## Files

| file | what | JavaScript it was ported from |
| --- | --- | --- |
| `base.rs` | columns of numbers, chance, sums | |
| `men.rs` | every column and its meaning, and `layout()` | `soldier()` in game.js |
| `land.rs` | height of the ground, walls and ditches, rays against solid things | world.js, ranks.js, army.js |
| `near.rs` | who is near whom; where the enemy and the fallen are thick | `buildGrid`, `census`, `mapFallen` |
| `fight.rs` | fear, blows, wounds, explosions, musket fire | game.js, ranks.js, army.js |
| `shots.rs` | arrows, balls, round shot | game.js |
| `company.rs` | companies: orders, closing up, wavering, rallying | army.js |
| `man.rs` | one man's step, near you in full or far off gliding | `stepMan`, `stepFar`, ranks.js |
| `body.rs` | falling bodies and clods, with the Rapier engine linked in | ragdoll.js |
| `event.rs` | what happened, for the page to show and sound | |
| `lib.rs` | every function the page may call | |

## Memory

Each property of a man is one column: 16,400 numbers in a row, one per man, at the man's place in `men[]` (`s.i`). Fractions are 32-bit, small flags are bytes, references to
men and companies are whole numbers (-1 nobody, -2 you). Companies, kinds of soldier and the state of the world are rows of 64-bit numbers. `layout()` writes out every name, type and
address; `core.js` reads that text and builds its accessors from it, so a column is added in `men.rs` and nowhere else.

Columns are stored in 32 bits but every sum is done in 64, in the order JavaScript does it. That is what makes it possible to compare the two step by step.

## What the page sees

* `men[i].x` and the rest read and write the columns through accessors. Anything not in the columns (`s.an`, `s.rag`, `s.boss`, whatever a new file adds) is an ordinary property of the object, and the module does not know of it.
* `CORE.col.x[i]` is the column itself. Use it in loops over every man. Fetch it again each frame: if the module's memory grows, old arrays go empty.
* `GR[i]` is a company, with its numbers behind accessors and its men in `.all`. Files are not kept as arrays; `s.row` and `s.col` say where a man stands.
* The functions `buildGrid stepRanks stepMen stepShots shock kill hurt nearest blastMen rayMen raySolid groundHit soldier enlist` are replaced under the same names, and `RAG`'s methods too.
* `CORE.inView(x, y, z, planes, shadows)` gives the places in `men[]` of everyone who can be in the picture (`planes`: 16 numbers, as in horde.js).
* After each call `core.js` reads the events and calls `fallSeen tally musketSeen looseSeen burstSeen damage` and `Snd.*`, which hold the looks and sounds unchanged.

A file that wraps or edits one of the JavaScript functions named in the table above changes only the JavaScript rules. To change a few men while the core runs, set their columns after `stepMen` (before `RAG.step`):
a loop over a short list costs next to nothing. To change a rule for everyone, change it here, and prove it with `check/lock.js`.

Changing a number that both hold: edit it here and, as long as they are kept for browsers without WebAssembly SIMD, in the JavaScript file named in the table.

A new kind of ground needs nothing here: when `H()` and `height()` disagree, `core.js` samples `H()` into a grid once a battle. A new kind of soldier needs nothing either: `core.js` sends the numbers of `UNITS`.

## The worker

`body.rs` shares nothing with the battle, so `core.js` starts a second copy of the module in a worker made from a Blob and lets it work out the falling bodies. Each step it is
sent what happened (a man taken, a blast, a round) and sends back the rows of the bones, in buffers that go back and forth and are never copied. Bodies are one step late; nobody can see it.
It needs no headers. Where a page forbids such workers, the same calls are made on the page itself. Nothing else is in the worker: the rest of a step costs less than waiting for it would.

## Looking into it

* `?core=0` fights with the JavaScript rules and the JavaScript package, `?worker=0` keeps the bodies on the page.
* `cargo build --features trace` makes `trace(1)` note the line of every random draw. The JavaScript rules and these, given the same numbers by `random()`, do the same things in the same order,
  so the first draw that differs shows where they part.
* `check/` holds the browser checks; each file says how to call it. `PATCH=1 node page.js lock.js "0 3600 marine low"` fights a battle by both sets of rules with the same random numbers and compares every number of
  every man, and everything told to the page, after every step. `bench.js` times them by turns, `stats.js` compares whole battles, `rag.js` the falling bodies, `load.js` the ways of loading, `real.js` whole frames on a real graphics card.
* `sh core/quick.sh` is a faster build for trying things out.

## Licences

Rapier, Parry and Nalgebra and their small dependencies are under Apache-2.0 or MIT (listed in `LICENCES.md`); wasm-opt (binaryen, Apache-2.0) is a tool and is not part of the result.
