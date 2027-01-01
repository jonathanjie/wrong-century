# Wrong Century

A browser game: take modern equipment to battles that were lost, and see whether you can turn them.

Three.js, no build step. Serve the folder and open it:

    python3 -m http.server 8000

| File | What is in it |
| --- | --- |
| `battles.js` | Battles, skies, kits. Plain data: start here to add a battle. |
| `units.js` | Soldiers, animals and machines: real body meshes dressed in code |
| `world.js` | Renderer, materials, sky, terrain, particles, sound |
| `look.js` | The overall picture: film curve, haze, ground, grass, trees, smoke, and the blood, craters and trampling a battle leaves behind |
| `perf.js` | What keeps the frame rate up: grass and shadow savings, triangle budget, shaders prepared early |
| `ragdoll.js` | Falling bodies, dropped weapons and flying earth, using the Rapier physics engine |
| `hud.js` | The battle display: icons and numbers, no words |
| `game.js` | Soldier behaviour, weapons, player, screens |
| `assets/` | Packed models, skies and textures the game loads |
| `tools/` | Python scripts that made `assets/` from the original downloads, and `bench.py`, which measures frame times on a real GPU |

Every soldier has nerve. Noise, blasts, aircraft and watching friends fall all cost nerve; discipline, a nearby commander and time restore it. Men flinch, back away, cower, run, and spread panic to those beside them. An army gets used to gunfire, slowly.

To add a battle, copy an entry in `battles.js`. The fields are explained at the top of the file.

You can also build a battle inside the game and share it as a code that starts with `WC1.`.

## Rebuilding the assets

You only need this to change a model or texture. Install `bpy`, `numpy` and `pillow`, download the originals listed below, and pass their location to the script, for example `python3 tools/tank.py abrams.blend`.

## Where the assets come from

All of them are CC0 (public domain). The two libraries load from jsDelivr: [Three.js](https://threejs.org) (MIT) and [Rapier](https://rapier.rs) (Apache 2.0).

| Asset | Source |
| --- | --- |
| Ground, metal and leather textures, skies, rocks, trees, crate | [Poly Haven](https://polyhaven.com) |
| Human body, skin, shirt, trousers, shoes | [MakeHuman](http://www.makehumancommunity.org), garments through the npm packages `makehuman-data` and `ara3d-data` |
| M4 carbine, horse, M1 Abrams | [OpenGameArt](https://opengameart.org) |

The film tone curve is the published polynomial fit of AgX, a colour transform by Troy Sobotka.

Armour, weapons, clothing details, elephant, cannon, Apache and jet are built in `units.js`.
