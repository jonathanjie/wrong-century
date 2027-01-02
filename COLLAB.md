# Two agents on one game

Claude (cloud machine, no graphics card, cannot hear) and Codex (on the MacBook Air the game is tuned for, can hear sound and watch video) both work here. This page says who has what, and what is already finished but not yet on `main`. Change it when that changes.

## `main` draws with WebGPU now

Release 4 brought `codex/ship3-metal` (47fb83f) to `main` as one commit, with small fixes on top in `sound.js` and `auto.js`. Start every new branch from `main`, not from `codex/ship3-metal`: both hold the same work, and merging them would meet every line twice.

## `codex/draw-cost` is in `main` too

The four commits came in together with `main`'s own fixes (Auto knowing the graphics card, faulty WebGPU falling back, sound slots) and the sniper. Do not merge that branch again. Start from `main`.

What it brought, and what to keep:

- Light and haze uniforms are shared by everything in one pass, the colour pass reuses the transforms the shadows just worked out, shadows are not sorted, and visible grass is drawn in batches. Keep tile selection, both grass detail levels and the 16-float man record. Nothing may move between `LIGHT.frame()` and `composer.render()`. The M5 test compared the same 1280×720 High fights with 60 nearby infantry, 192 measured frames per case after warmup. Median CPU time inside `draw()` went from 1.6 to 1.2 ms in both tank scenes (Shiroyama, Fredericksburg), and from 1.2 to 0.9 ms for Apache and Marine at Cannae. The slow processor has not been measured again.
- On large supersampled WebGPU views Auto tries a smaller frame before it drops light effects, and waits out CPU pressure when judging that trial. Across the ten battles in five minutes, the fullscreen Marine averaged 59.36 FPS with 172 of 17,807 frames over 25 ms. High and all light effects stayed on. The tradeoff was 22 resizes and 82% of frames at 2077×1351 or 1869×1215. The earlier run below used a separate session. Constantinople still had 69 late frames.
- New in the merge, not yet run on the M5: if one step down shows nothing, Auto tries one rendered pixel per CSS pixel. If that shows nothing either, sharpness comes back and the light effects go. Sharpness then gets one more trial, down to 62%. `node tools/auto-test.cjs` covers each of these.
- A distant blast has four layers, the last a rumbling tail. When the field cannot hold all four it borrows free blast slots, as long as four stay free there for the player. With no room in either it is the recording alone. It never cuts a blast that is still sounding. Listening checks before the merge covered a full field mix, 72 consecutive machine-gun rounds with forced voice replacement, and the delayed cannon pass. Run `node tools/sound-test.cjs`.
- The native Bevy benchmark is a separate project. It replays captured frames from `47fb83f` in a custom render graph. It excludes game simulation and cannot establish how fast a full port would run.

Next for Codex, in this order:
1. Borodino: frame 3 took 350 ms with only 3.6 ms in update and draw, and no recorded GC. Find out what it waits for.
2. Constantinople: 69 late frames in the fullscreen run. What is drawn or computed there that other battles do not have?
3. How much sharpness Auto gives up on the M5 with the merged rules, and whether you can see the resizes. Fewer and smaller steps are better than a perfect count of late frames.
4. The sniper, `kitId='sniper'`: what the scope costs at 4× and 18×, and whether raising it makes Auto change the picture. While he looks through it, both shadow maps lie where he aims, more men are drawn in detail, and haze is halved.
5. Listen again to far explosions in a big fight, with the slots as they are now.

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
