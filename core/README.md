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
| `land.rs` | height of the ground, walls and ditches, gates, the edge of the field, rays against solid things | world.js, lands.js, ranks.js, army.js |
| `cover.rs` | how high it is solid: what stops a shot, who can see over, who stays down behind a wall | cover.js |
| `crew.rs` | the men who serve the guns | crew.js |
| `near.rs` | who is near whom; where the enemy and the fallen are thick | `buildGrid`, `census`, `mapFallen` |
| `fight.rs` | fear, blows, wounds, explosions, musket fire, guns silenced, your men's dismay at your fire | game.js, ranks.js, army.js, ff.js |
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
* After each call `core.js` reads the events and calls `fallSeen wreckSeen tallySeen musketSeen looseSeen burstSeen damage COV.chip wail` and `Snd.*`, which hold the looks and sounds unchanged.

A file that wraps or edits one of the JavaScript functions named in the table above changes only the JavaScript rules. To change a few men while the core runs, set their columns after `stepMen` (before `RAG.step`):
a loop over a short list costs next to nothing. To change a rule for everyone, change it here, and prove it with `check/lock.js`.

Changing a number that both hold: edit it here and, as long as they are kept for browsers without WebAssembly SIMD, in the JavaScript file named in the table.

A new kind of ground needs nothing here: when `H()` and `height()` disagree, `core.js` samples `H()` into a grid once a battle. A new kind of soldier needs nothing either: `core.js` sends the numbers of `UNITS`.

## Whole battles without a browser

    npm ci --prefix core/tools                              once; fetches three.js for node
    node core/run.js thermopylae marine medium              one battle
    node core/run.js all all low json=1                     every battle with every weapon, a line of JSON each
    node core/run.js fredericksburg gunner high seed=3      the same again with other chances; the same seed gives the same battle

`run.js` loads the game's own files into node with an empty page around them (`page.js`) and lets a plain player fight on the core at twenty steps a second, as fast as the machine goes:
a battle of several minutes takes a few seconds. Each line says who won, after how many seconds, how many you felled, how many of your own you hit, what each army lost, your health, and the work it took.
`idle` after the quality leaves the player standing still; `rules=js` fights by the JavaScript rules, `rules=rust` by the module even while it stands aside (see below), and the line says which fought; `bodies=1` works out the falling bodies as well. No sound or picture code runs, so it says nothing about either.
With a seed each battle is played in a process of its own, so that the ones before it cannot change its chances. Without one every run has its own. Judge a battle by several runs, never by one.

How far to trust it: with the same chances the first twenty seconds are the same, shot for shot, as in a browser; after that the two drift apart as two browser runs do. Over 14 battles of Thermopylae here and 10 in a browser
(JavaScript rules, bodies falling), the marine won 11 and 7, ran out of time in 3 and 3, and hit about as many of his own. The tank's figures at four battles agree too. Two things are needed for that and easy to break: `page.js` and `run.js`
replace only what draws or sounds (`stepFeel` also keeps the sights off your own men), and the matrices of the scene are brought up to date every step, because the guns of the tank and the helicopter are found by them.

The player shoots at the nearest enemy he can see, steps back from those close by, and fetches ammunition every thirty seconds. He is steadier than a person and does not think: compare his results with each other, not with a person's.

## The worker

`body.rs` shares nothing with the battle, so `core.js` starts a second copy of the module in a worker made from a Blob and lets it work out the falling bodies. Each step it is
sent what happened (a man taken, a blast, a round) and sends back the rows of the bones, in buffers that go back and forth and are never copied. Bodies are one step late; nobody can see it.
It needs no headers. Where a page forbids such workers, the same calls are made on the page itself. Nothing else is in the worker: the rest of a step costs less than waiting for it would.

## Looking into it

* While `morale.js`, `beasts.js`, `hedge.js` or `stance.js` is in the page, the module stands aside and the JavaScript rules fight, because it does not have their rules yet (`ahead` in `core.js`). `?core=1` turns it on even so, for porting.
* `?core=0` fights with the JavaScript rules and the JavaScript package, `?worker=0` keeps the bodies on the page.
* `cargo build --features trace` makes `trace(1)` note the line of every random draw. The JavaScript rules and these, given the same numbers by `random()`, do the same things in the same order,
  so the first draw that differs shows where they part.
* `check/` holds the other checks; each file says how to call it. `PATCH=1 node node.js lock.js thermopylae 3600 marine low` fights a battle by both sets of rules with the same random numbers and compares every number of
  every man, and everything told to the page, after every step.
  `node.js` runs a check in node, `page.js` in a browser (npm i playwright). `bench.js` times them by turns, `stats.js` compares whole battles, `rag.js` the falling bodies, `load.js` the ways of loading, `real.js` whole frames on a real graphics card.
* `sh core/quick.sh` is a faster build for trying things out.

## Licences

Rapier, Parry and Nalgebra and their small dependencies are under Apache-2.0 or MIT (listed in `LICENCES.md`); wasm-opt (binaryen, Apache-2.0) and three.js for node (MIT) are tools and not part of the result.
