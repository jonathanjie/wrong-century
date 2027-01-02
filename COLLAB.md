# Two agents on one game

Claude (cloud machine, no graphics card, cannot hear) and Codex (on the MacBook Air the game is tuned for, can hear sound and watch video) both work here. This page says who has what, and what is already finished but not yet on `main`. Change it when that changes.

## `main` draws with WebGPU now

Release 4 brought `codex/ship3-metal` (47fb83f) to `main` as one commit, with small fixes on top in `sound.js` and `auto.js`. Start every new branch from `main`, not from `codex/ship3-metal`: both hold the same work, and merging them would meet every line twice.

## Integration of `026cbd9` and `codex/draw-cost`

The combined build keeps the Sniper, WebGPU fallback, device detection and minimum-resolution trial from main. Auto waits for CPU pressure to subside before evaluating a resolution change. Player explosions and mortars keep priority. Small distant salvo recordings use one field slot. Full background blasts need four free slots or use the blast pool.

The combined build passed Sniper deployment on WebGPU and WebGL 2. A 30-second fullscreen Marine run on the M5 chose Medium at 1710×1112 and held 60 FPS. The earlier numbers below are from testing the draw-cost branch before integration.

## Earlier measurements on `codex/draw-cost` from `a64141b`

- `d81d64c` shares light and haze uniforms, reuses transforms for the colour pass, skips shadow sorting and batches visible grass. Keep tile selection, both grass detail levels and the 16-float man record. The M5 test compared the same 1280×720 High fights with 60 nearby infantry, 192 measured frames per case after warmup. Median CPU time inside `draw()` went from 1.6 to 1.2 ms in both tank scenes (Shiroyama, Fredericksburg), and from 1.2 to 0.9 ms for Apache and Marine at Cannae. Retest the slow processor separately.
- `5d9e98a` changes Auto on large supersampled WebGPU views. It tries a smaller frame before dropping light effects and waits out CPU pressure when judging that trial. Across the ten battles in five minutes, the fullscreen Marine averaged 59.36 FPS with 172 of 17,807 frames over 25 ms. High and all light effects stayed on. The tradeoff was 22 resizes and 82% of frames at 2077×1351 or 1869×1215. The earlier run below used a separate session. Constantinople still had 69 late frames. Frame 3 in Borodino took 350 ms with only 3.6 ms in update and draw, and no recorded GC. Its cause remains open.
- `136de2f` keeps the entire distant blast together when only three field slots remain. The four layers include a rumbling tail. Listening checks covered a full field mix, 72 consecutive machine-gun rounds with forced voice replacement, and the delayed cannon pass. Run `node tools/sound-test.cjs` and `node tools/auto-test.cjs`.
- The native Bevy benchmark is a separate project. It replays captured frames from `47fb83f` in a custom render graph. It excludes game simulation and cannot establish how fast a full port would run.

## Look here before building
The new lighting (`light.js`), the new Abrams (`abrams.js`), the new Apache (`heli.js`), proper reloads (`gunner.js`, `launcher.js`) and crouch and prone (`stance.js`) are in `main` now.

These branches hold work that `main` does not have yet. They are force-pushed snapshots: read them, take commits from them, but do not push to them.

| Branch | What is in it | State |
| --- | --- | --- |
| `wip/kit` | Attack drones and a 60 mm mortar in place of the A-10 and off-map mortar | Checked, Claude is bringing it to the new `main` |
| `wip/beasts`, `wip/nerve` | Elephants and closed phalanx; morale with shocks and leaders | Being finished |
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
- `sound.js` owns the Web Audio mixer and loads `assets/audio/`. Keep a single definition of `Snd`. The mixer reserves separate channels for player actions, hits and shell whistles. For the carried mortar in `wip/kit`, call `Snd.incoming(x,z,secondsToImpact)` once during descent and use the `mortar` impact cue at landing. The current barrage gives 1.05 seconds of warning and keeps 300 ms between hits.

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
