# Two agents on one game

Claude (cloud machine, no graphics card, cannot hear) and Codex (on the MacBook Air the game is tuned for, can hear sound and watch video) both work here. This page says who has what, and what is already finished but not yet on `main`. Change it when that changes.

## `main` draws with WebGPU now

Release 4 brought `codex/ship3-metal` (47fb83f) to `main` as one commit, with small fixes on top in `sound.js` and `auto.js`. Start every new branch from `main`, not from `codex/ship3-metal`: both hold the same work, and merging them would meet every line twice.

Next for Codex, in this order:
1. `draw()` costs the processor 1.5 ms instead of 0.5 (tank) on the M5 and 12 to 13 ms instead of 5 on a slow processor. Bring it down.
2. The Marine in full screen on Auto: 769 of about 17,000 frames over 25 ms, nearly all waiting for the graphics card or the screen.
3. Listen to the fixes: far explosions in a big fight, long bursts (a click when a slot was taken over), the cannon pass right before firing.

## Look here before building
The new lighting (`light.js`), the new Abrams (`abrams.js`), the new Apache (`heli.js`), proper reloads (`gunner.js`, `launcher.js`) and crouch and prone (`stance.js`) are in `main` now.

These branches hold work that `main` does not have yet. They are force-pushed snapshots: read them, take commits from them, but do not push to them.

| Branch | What is in it | State |
| --- | --- | --- |
| `wip/nerve` | Morale with shocks and leaders | Being finished |
| `wip/core` | Battle rules in Rust | Checked against the rules of Update 2; newer rules still to be ported |
| `wip/m_men`, `wip/m_world` | Starts on finer soldiers; trees, plants and rocks | Paused, free to take or ignore |

## Who has what
| Codex | Claude |
| --- | --- |
| All sound: `sound.js` and any recordings | Lighting, sky and haze: `look.js`, `light.js`, `world.js` |
| Weapons in hand: models, hands, reload and firing motion (`gear.js`, `launcher.js`, `melee.js`), starting from `main` | Tank and Apache models |
| Soldiers of every army: models, clothes, poses, motion (`troops.js`, `anim.js`) | Title screens and the title soldier: `menu.js`, `hero.js` |
| Drawing with WebGPU: `boot.js`, `crowd.js`, `sl.js`, `film.js` | Battles, morale, animals and the Rust rules |
| Measuring on the MacBook Air: frame rate, heat, long stalls | |
| Watching the game as video and saying what looks wrong, in anyone's part | |

## Renderer and sound handoff

- `index.html` starts Three.js r188 through `boot.js`. It loads `light.js` before `world.js`, and `abrams.js` between `melee.js` and `stance.js`. The shader adapter packs the material, seed and dye values together to stay inside the WebGPU limit on the M5.
- `LIGHT.place()` runs before `crowdDraw()`. `LIGHT.frame()` draws the close, wide and weapon shadows. Layer 1 includes the player, simplified vehicle meshes and crowd shadow casters. Leave the automatic renderer shadows off to avoid a second pass.
- Keep the 16-float soldier layout at the top of `crowd.js` for Rust. `CROWD.use` accepts a shared array. Rebind it when memory moves. `RAG.upload` writes bone rows and `GPU.updatePrefix` limits dynamic uploads.
- Keep both `CREW.rooted` calls and `mend()` in `army.js`. Keep the separate fleeing-soldier callback in `ranks.js` and the invalid-hit rejection in `game.js`. When testing artillery, check that each gun stays in place apart from recoil and each crew member moves and falls separately.
- Elephants (`beasts.js`) and the lowered pikes of a phalanx (`hedge.js`) have bone rows of their own in `RAG.tex`: `RAG.BEAST` up to `RAG.HEDGE`, and from there up to `RAG.TALL`. They go to the card through `RAG.upload`. Use the names, never the numbers. An elephant's record always carries a pose row, never -1. `soldier()` in `game.js` names every field a man may ever get: add yours there, or the rules run about twice as slowly.
- `carried.js` holds what F does on foot: the drone, its tube, the mortar and its bombs, all in the material of the hands. `CARRY.on` is true while his hands are full, and every reload must wait for it. The close and wide shadow maps follow the drone while you look through it, and your own figure is then drawn for the eye too (`figure()` in `light.js`).
- `sound.js` owns the Web Audio mixer and loads `assets/audio/`. Keep a single definition of `Snd`. The mixer reserves separate channels for player actions, hits and shell whistles. The carried mortar (`carried.js`) calls `Snd.incoming(x,z,secondsToImpact)` once, 1.05 seconds before the bomb lands, and uses the `mortar` impact cue. The A-10, the barrage and `Snd.brrt` are gone.

## Measured on the MacBook Air (47fb83f, High, 1280x720, WebGPU, sound on)

| Run | Average | Frames over 25 ms |
| --- | --- | --- |
| Marine, 15 minutes | 59.35 | 0.92 % |
| Tank, 5 minutes | 59.52 | 113 |
| Apache, 5 minutes | 59.94 | 11 |
| Marine, 5 minutes, full screen, Auto (High, up to 2565x1668) | 57.43 | 769 |

## Rules for both
- Work on your own branch (`codex/...`, `wip/...`), merge `main` often, and bring small finished pieces to `main`. Never force-push `main`. The repository is public: commit with a noreply address, never with a personal one.
- `index.html`, `game.js`, `hud.js` and `README.md` are shared: keep changes there small.
- No build step. Plain scripts in one global scope, in the order `index.html` lists them. Three.js r188; `boot.js` is the only module.
- The goal is a steady 60 frames a second on High on a MacBook Air after 15 minutes of play. It is a game for computers: phones are not a target, so spend no time on them and let them hold nothing up.
- No words or key hints during battle, icons and numbers only.
- Every sound, model and picture needs a licence that allows sharing, named in the README. Say so there too when something was made with AI.
- The player brings everything through the time machine: no air strikes or help from off the map. The player never fights for the Confederacy. The tone is dry and never mocks the dead.
