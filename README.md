# Wrong Century

A browser game: take modern equipment to battles that were lost, and see whether you can turn them.

Three.js, no build step. Serve the folder and open it:

    python3 -m http.server 8000

| File | What is in it |
| --- | --- |
| `battles.js` | Battles, skies, kits. Plain data: start here to add a battle. |
| `units.js` | Soldiers, animals and machines: real body meshes dressed in code |
| `gear.js` | Helmets, armour, shields, weapons, cloth, beards, the war elephant and the field gun, at all three levels of detail |
| `boot.js` | Starts the renderer (WebGPU, or WebGL 2 where there is none), gives the other files the names they use, then loads them in order |
| `sl.js` | Reads the shader text of the other files and turns it into three's shading nodes |
| `film.js` | The passes over the finished picture: contact shade, glow, soft shadow edges |
| `crowd.js` | The army on the graphics processor: one record per man, who is drawn and with which body |
| `horde.js` | The light bodies of distant men, the shade under them, standards, and the filling of the records |
| `world.js` | Sky and land materials, sky, terrain, particles, sound |
| `look.js` | The overall picture: film curve, haze, ground, grass, trees, smoke, and the blood, craters and trampling a battle leaves behind |
| `perf.js` | What keeps the frame rate up: grass and shadow savings, triangle budget, shaders prepared early |
| `ragdoll.js` | Falling bodies, dropped weapons and flying earth, using the Rapier physics engine |
| `hud.js` | The battle display: icons and numbers, no words |
| `horde.js` | Drawing armies of thousands: which body each man gets by distance, the light bodies for far men, shadows on the ground, company standards |
| `anim.js` | How men and horses move: motion capture, hands on weapons, feet on the ground, horse gaits |
| `ranks.js` | Formations, walls and bodies in the way, shoving, horses, the wounded, routs |
| `feel.js` | The gun in your hands, flash, brass, bullet strikes, explosions, camera knocks |
| `sound.js` | Battle sounds, made in code, with distance and direction |
| `game.js` | Soldier behaviour, weapons, player, screens |
| `assets/` | Packed models, skies and textures the game loads |
| `tools/` | Python scripts that made `assets/` from the original downloads, and `bench.py`, which measures frame times on a real GPU |

Every soldier has nerve. Noise, blasts, aircraft and watching friends fall all cost nerve; discipline, a nearby commander and time restore it. Men flinch, back away, cower, run, and spread panic to those beside them. An army gets used to gunfire, slowly.

To add a battle, copy an entry in `battles.js`. The fields are explained at the top of the file.

You can also build a battle inside the game and share it as a code that starts with `WC1.`.

## How it is drawn

The game draws with [WebGPU](https://www.w3.org/TR/webgpu/) through three.js r188. A browser without WebGPU gets WebGL 2 from the same code. Add `#gl` to the address to see that version. `GPU` in the console says which one is running (`GPU.backend`) and lists any complaints (`GPU.errors`, `GPU.lost`).

**Scripts.** In `index.html` every script of the game has `type="game"`. The browser skips those; `boot.js` starts the renderer, puts `THREE` in place and then runs them in the order they are listed. A new file needs the same `type`. Keep `src` the only other attribute.

**Shaders.** They are still short pieces of GLSL, and `onBeforeCompile` with `#include <...>` still works: the pieces and their names are listed at the top of the materials part of `boot.js`. `sl.js` reads the text once and builds nodes from it, and three writes WGSL or GLSL from the nodes. It understands what these shaders use, and its first lines say what it does not. Things that differ from ordinary three.js:

- `texture2D`, `gl_FragCoord` and `uv` count from the bottom, as in WebGL, on both.
- A depth picture needs `depth:true` beside `value` in its uniform.
- `THREE.Points` becomes small squares, because WebGPU has no large points. The attributes and the shader stay the same.
- `customDepthMaterial` is not needed: shadows use the material's own vertex shader.
- At most eight attributes can be used at once on one mesh, not counting what `slBind` provides.
- Each material has a shader of its own, tied to its own pictures and numbers. `customProgramCacheKey` no longer makes two materials share one; use the same material where you want to share.
- To write rows of numbers into a picture, use `GPU.texRows(texture,data,row,rows)`.

**The crowd.** Each man is one record of sixteen numbers, described at the top of `crowd.js`. On WebGPU a compute program reads the records, leaves out whoever is out of view, picks each man's body by distance and writes the lists and counts for indirect drawing. On WebGL 2 `CROWD.place` does the same in JavaScript. To let another program move the men, give `CROWD.use` a `Float32Array` over its memory, in the same layout, and call `CROWD.view` and `CROWD.send` once a picture.

**When the graphics processor is lost.** A driver crash, or a phone waking up, can take it away with everything on it. `boot.js` starts the same renderer again and the battle goes on; three uploads everything again from memory. Anything that lives only on the graphics processor has to be made again there: add it to `revive` in `boot.js`.

**What a battle leaves behind.** Call `dispose()` on the geometry of everything you take out of the scene for good, and its shaders and buffers go with it. The bodies of the crowd are kept for the next battle. The land built while the player is in the menu is used for the battle too, so nothing else should assume that `setLand` builds it again on deploying.

**Measuring.** `python3 tools/bench.py` draws every battle on a Linux machine with a graphics card and saves pictures and frame times. It tries several ways of starting WebGPU and says what went wrong with each.

## Rebuilding the assets

You only need this to change a model or texture. Install `bpy`, `numpy` and `pillow`, download the originals listed below, and pass their location to the script, for example `python3 tools/tank.py abrams.blend`.

## Where the assets come from

All of them are CC0 (public domain), except the motion capture, which its makers allow anyone to use and share for any purpose. The two libraries load from jsDelivr: [Three.js](https://threejs.org) (MIT) and [Rapier](https://rapier.rs) (Apache 2.0).

| Asset | Source |
| --- | --- |
| Ground, metal and leather textures, skies, rocks, trees, crate | [Poly Haven](https://polyhaven.com) |
| Human body, skin, shirt, trousers, shoes | [MakeHuman](http://www.makehumancommunity.org), garments through the npm packages `makehuman-data` and `ara3d-data` |
| Shield paint, wood, leather, linen, wicker and hair (`gear_c.webp`, `gear_n.jpg`) | Made by `tools/gear.py` from Poly Haven textures: weathered_brown_planks, wood_table_worn, brown_leather, rough_linen, thatch_roof_angled. Emblems and wicker are drawn by the script. |
| M4 carbine, horse, M1 Abrams | [OpenGameArt](https://opengameart.org) |
| Men's movement (`assets/motion.js`) | [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), BVH version by Bruce Hahne, from the [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) copy |

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. To rebuild it, put the `.bvh` files named in `tools/motion.py` in one folder and run `python3 -I tools/motion.py <folder> assets/motion.js`.

Horse gaits are not motion capture. They are worked out in `anim.js` from the order and timing in which real horses put their feet down. Armour, weapons, clothing details, elephant and cannon are built in `gear.js`; Apache and jet in `units.js`.

The film tone curve is the published polynomial fit of AgX, a colour transform by Troy Sobotka.
