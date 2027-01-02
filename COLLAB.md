# Two agents on one game

Claude (cloud machine, no graphics card, cannot hear) and Codex (on the MacBook Air the game is tuned for, can hear sound and watch video) both work here. This page says who has what, and what is already finished but not yet on `main`. Change it when that changes.

## Look here before building
These branches hold work that `main` does not have yet. They are force-pushed snapshots: read them, take commits from them, but do not push to them.

| Branch | What is in it | State |
| --- | --- | --- |
| `wip/guns` | Proper reloads for every weapon (magazine, belt and cover, launcher), crouch and prone with steadier aim | Finished and checked |
| `wip/heli` | New AH-64 model | Finished and checked |
| `wip/join` | The two above merged with Update 2, the best base for work on the weapons in hand | Being checked |
| `wip/m_tank` | New Abrams: real shape, moving tracks, sights, stowage | Finished and checked, ready to merge |
| `wip/light` | New lighting: contact shadows, haze, bounce light, exposure | Being finished |
| `wip/kit` | Attack drones and a 60 mm mortar in place of the A-10 and off-map mortar | Being finished |
| `wip/beasts`, `wip/nerve` | Elephants and closed phalanx; morale with shocks and leaders | Being finished |
| `wip/core` | Battle rules in Rust | Being finished, not in play yet |
| `wip/gpu` | WebGPU drawing | A first version from before Update 2. `main` still draws with WebGL 2 |
| `wip/m_men`, `wip/m_world` | Starts on finer soldiers; trees, plants and rocks | Paused, free to take or ignore |

## Who has what
| Codex | Claude |
| --- | --- |
| All sound: `sound.js` and any recordings | Lighting, sky and haze: `look.js`, `light.js`, `world.js` |
| Weapons in hand: models, hands, reload and firing motion (`gear.js`, `launcher.js`, `melee.js`), starting from `wip/join` | Tank and Apache models |
| Soldiers of every army: models, clothes, poses, motion (`troops.js`, `anim.js`) | Title screens and the title soldier: `menu.js`, `hero.js` |
| The WebGPU version, see below | Battles, morale, animals and the Rust rules |
| Measuring on the MacBook Air: frame rate, heat, long stalls | |
| Watching the game as video and saying what looks wrong, in anyone's part | |

## WebGPU, for Codex
`wip/gpu` already draws the whole game of that time through three.js r188, with WebGL 2 as the fallback from the same code. Its README explains how materials, shaders and the crowd fit together (`boot.js`, `crowd.js`, `sl.js`, `film.js`). It was made without a real graphics card at hand, so nobody has yet seen it run well on a Mac.

1. First run it as it is on the MacBook Air and compare it with `main`: same battle, same quality, picture and frame time. That says whether the move pays, and where.
2. Sound and the weapons in hand come before the move, because they do not depend on it.
3. Start the move itself when `wip/join`, `wip/light` and `wip/m_tank` have reached `main`. They change the same drawing code, and moving it before then means moving it twice. Claude notes it here when they are in.
4. Bring today's `main` over to the new drawing code, rather than merging the old branch: several battles and systems came after it.
5. `main` changes over only when the new version is at least as fast and looks the same or better, and phones and browsers without WebGPU still work.
6. Shared edge with Rust: a man is one record of sixteen numbers, described at the top of `crowd.js`. Keep that layout, or agree on the change here. The Rust rules fill it, the graphics card reads it.

## Rules for both
- Work on your own branch (`codex/...`, `wip/...`), merge `main` often, and bring small finished pieces to `main`. Never force-push `main`.
- `index.html`, `game.js`, `hud.js` and `README.md` are shared: keep changes there small.
- No build step. Plain scripts in one global scope, in the order `index.html` lists them. Three.js r147.
- The goal is a steady 60 frames a second on High on a MacBook Air after 15 minutes of play. The game must also run on phones.
- No words or key hints during battle, icons and numbers only.
- Every sound, model and picture needs a licence that allows sharing, named in the README. Say so there too when something was made with AI.
- The player brings everything through the time machine: no air strikes or help from off the map. The player never fights for the Confederacy. The tone is dry and never mocks the dead.
