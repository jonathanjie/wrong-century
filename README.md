# Wrong Century

A browser game: take modern equipment to battles that were lost, and see whether you can turn them.

Three.js, no build step. Serve the folder and open it:

    python3 -m http.server 8000

| File | What is in it |
| --- | --- |
| `battles.js` | Battles, skies, kits. Plain data: start here to add a battle. |
| `units.js` | Soldiers, animals and machines: real body meshes dressed in code |
| `gear.js` | Helmets, armour, shields, weapons, cloth, beards, the war elephant and the field gun, at all three levels of detail |
| `troops.js` | More of the same: the soldiers, horse, guns, flags and commanders of Bunker Hill, Fredericksburg, Constantinople and Shiroyama, and what the older battles lacked |
| `world.js` | Renderer, materials, sky, terrain, particles, sound |
| `lands.js` | The four fields with their own ground: Breed's Hill, Marye's Heights, the land walls of Constantinople and Shiroyama. Shape of the ground, buildings, walls, ships, trees and standing smoke |
| `carrhae.js` | Carrhae, 53 BC: the steppe and its light, the dress of Crassus's square and of Surena's riders, standards, drums, camels and mules |
| `look.js` | The overall picture: film curve, haze, ground, grass, trees, smoke, and the blood, craters and trampling a battle leaves behind |
| `perf.js` | What keeps the frame rate up: grass and shadow savings, triangle budget, shaders prepared early |
| `ragdoll.js` | Falling bodies, dropped weapons and flying earth, using the Rapier physics engine |
| `hud.js` | The battle display: icons and numbers, no words |
| `anim.js` | How men and horses move: motion capture, hands on weapons, feet on the ground, horse gaits |
| `ranks.js` | Formations, walls and bodies in the way, shoving, horses, the wounded, routs |
| `riders.js` | Horse archers who ride in parties and shoot from the saddle, quivers and the camels that refill them, armoured lancers, the hollow square, arrows left in the ground |
| `feel.js` | The gun in your hands, flash, brass, bullet strikes, explosions, camera knocks |
| `sound.js` | Battle sounds, made in code, with distance and direction |
| `game.js` | Soldier behaviour, weapons, player, screens |
| `assets/` | Packed models, skies and textures the game loads |
| `tools/` | Python scripts that made `assets/` from the original downloads, and `bench.py`, which measures frame times on a real GPU |

The coat in `horse.jpg` is nearly all red. Carrhae corrects each channel (`tint` in `carrhae.js`), so its horses are bay, dun and grey; the other battles still use the plain picture.

Carrhae has no new pictures: its sky is `sky_june` with its own light and haze. No source gives the colours of either army, the look of the camels or the exact field, so the dyes, badges and the lie of the ground are guesses. The crossed jackets, scale armour and proportions follow what is known of Parthian and late Republican dress.

Every soldier has nerve. Noise, blasts, aircraft and watching friends fall all cost nerve; discipline, a nearby commander and time restore it. Men flinch, back away, cower, run, and spread panic to those beside them. An army gets used to gunfire, slowly.

To add a battle, copy an entry in `battles.js`. The fields are explained at the top of the file.

You can also build a battle inside the game and share it as a code that starts with `WC1.`.

## Rebuilding the assets

You only need this to change a model or texture. Install `bpy`, `numpy` and `pillow`, download the originals listed below, and pass their location to the script, for example `python3 tools/tank.py abrams.blend`.

## Where the assets come from

All of them are CC0 (public domain), except the motion capture, which its makers allow anyone to use and share for any purpose. The two libraries load from jsDelivr: [Three.js](https://threejs.org) (MIT) and [Rapier](https://rapier.rs) (Apache 2.0).

| Asset | Source |
| --- | --- |
| Ground, metal and leather textures, skies, rocks, trees, crate | [Poly Haven](https://polyhaven.com) |
| Human body, skin, shirt, trousers, shoes | [MakeHuman](http://www.makehumancommunity.org), garments through the npm packages `makehuman-data` and `ara3d-data` |
| Stone, brick, board, plaster, thatch and roof tile textures (`t_*`), and the skies `sky_june`, `sky_winter`, `sky_predawn`, `sky_mist` (`skies2.js`) | Made by `tools/lands.py` from CC0 files at [Poly Haven](https://polyhaven.com): japanese_stone_wall, castle_brick_07, stacked_stone_wall, red_brick_03, weathered_plank_siding, weathered_planks, clay_roof_tiles_02, grey_roof_tiles, white_plaster_rough_01, thatch_roof_angled; kloofendal_43d_clear_puresky, quarry_04_puresky, rosendal_park_sunset_puresky, qwantani_dawn_puresky. Everything built from them in `lands.js`, and the bare winter tree, is drawn by code |
| Shield paint, wood, leather, linen, wicker and hair (`gear_c.webp`, `gear_n.jpg`) | Made by `tools/gear.py` from Poly Haven textures: weathered_brown_planks, wood_table_worn, brown_leather, rough_linen, thatch_roof_angled. Emblems and wicker are drawn by the script. |
| M4 carbine, horse, M1 Abrams | [OpenGameArt](https://opengameart.org) |
| Men's movement (`assets/motion.js`) | [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), BVH version by Bruce Hahne, from the [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) copy |

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. To rebuild it, put the `.bvh` files named in `tools/motion.py` in one folder and run `python3 -I tools/motion.py <folder> assets/motion.js`.

Horse gaits are not motion capture. They are worked out in `anim.js` from the order and timing in which real horses put their feet down. Armour, weapons, clothing details, elephant and cannon are built in `gear.js`; Apache and jet in `units.js`.

The film tone curve is the published polynomial fit of AgX, a colour transform by Troy Sobotka.
