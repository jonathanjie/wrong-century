# Wrong Century

A browser game: take modern equipment to battles that were lost, and see whether you can turn them.

Three.js, no build step. Serve the folder and open it:

    python3 -m http.server 8000

| File | What is in it |
| --- | --- |
| `battles.js` | Battles, skies, kits. Plain data: start here to add a battle. |
| `units.js` | Soldiers, animals and machines: real body meshes dressed in code |
| `gear.js` | Helmets, armour, shields, weapons, cloth, beards, the war elephant and the field gun, at all three levels of detail |
| `world.js` | Renderer, materials, sky, terrain, particles, sound |
| `look.js` | The overall picture: film curve, haze, ground, grass, trees, smoke, and the blood, craters and trampling a battle leaves behind |
| `perf.js` | What keeps the frame rate up: grass and shadow savings, triangle budget, shaders prepared early |
| `ragdoll.js` | Falling bodies, dropped weapons and flying earth, using the Rapier physics engine |
| `hud.js` | The battle display: icons and numbers, no words |
| `anim.js` | How men and horses move: motion capture, hands on weapons, feet on the ground, horse gaits |
| `ranks.js` | Formations, walls and bodies in the way, shoving, horses, the wounded, routs |
| `feel.js` | The gun in your hands, flash, brass, bullet strikes, explosions, camera knocks |
| `sniper.js` | The sniper kit: rifle, scope, bullet flight, spotting scope, smoke, and how the enemy looks for him (`sniper.css` styles its display) |
| `company.js` | Officers, standard bearers, musicians and gun crews: who they are, what they carry, and what their loss does |
| `sound.js` | Battle sounds, made in code, with distance and direction |
| `game.js` | Soldier behaviour, weapons, player, screens |
| `assets/` | Packed models, skies and textures the game loads |
| `tools/` | Python scripts that made `assets/` from the original downloads, and `bench.py`, which measures frame times on a real GPU |

Every soldier has nerve. Noise, blasts, aircraft and watching friends fall all cost nerve; discipline, a nearby commander and time restore it. Men flinch, back away, cower, run, and spread panic to those beside them. An army gets used to gunfire, slowly.

Companies hang on a few men. Shoot the officer and the ranks grow ragged and slow; drop the standard and the company wavers until somebody picks it up; silence the drum or horn and the advance stops and starts; kill a gun's crew and the gun is quiet until men from the line take over. Every loss also lowers how far the company's nerve can recover, so an army can be broken without killing most of it. For the sniper each of these losses weighs about four times as much as for the louder kits, whose battles should stay as long as they were.

The sniper is not a target until he is found. Each shot tells the enemy a little about where he is: less with the suppressor, from further off, lying down, or from a new place. Once the eye on his display is full, their archers, guns and horse come for him. Smoke or a quiet move shakes them off.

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
| Shield paint, wood, leather, linen, wicker and hair (`gear_c.webp`, `gear_n.jpg`) | Made by `tools/gear.py` from Poly Haven textures: weathered_brown_planks, wood_table_worn, brown_leather, rough_linen, thatch_roof_angled. Emblems and wicker are drawn by the script. |
| M4 carbine, horse, M1 Abrams | [OpenGameArt](https://opengameart.org) |
| Men's movement (`assets/motion.js`) | [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), BVH version by Bruce Hahne, from the [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) copy |

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. To rebuild it, put the `.bvh` files named in `tools/motion.py` in one folder and run `python3 -I tools/motion.py <folder> assets/motion.js`.

Horse gaits are not motion capture. They are worked out in `anim.js` from the order and timing in which real horses put their feet down. Armour, weapons, clothing details, elephant and cannon are built in `gear.js`; Apache and jet in `units.js`.

The film tone curve is the published polynomial fit of AgX, a colour transform by Troy Sobotka.
