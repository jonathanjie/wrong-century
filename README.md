# Wrong Century

A browser game: take modern equipment to battles that were lost, and see whether you can turn them.

Three.js, no build step. Serve the folder and open it:

    python3 -m http.server 8000

| File | What is in it |
| --- | --- |
| `battles.js` | Battles, skies, kits. Plain data: start here to add a battle. |
| `missions.js` | Missions: battles with a quiet part first. Plain data: place, people, goals, tools and what each deed changes. Also stand-in Ottoman and Byzantine soldiers, used only where no other file defines them. |
| `stealth.js` | Plays a mission's quiet part: what guards see and hear, their moods, finding the way, knife, stones, charges, the mission display, and the switch to the full battle. |
| `night.js` | The night sky, fire light on everything, flames, night vision, and the grid that says what blocks sight. |
| `siege.js` | The land walls of Constantinople and the siege lines: ground, walls, camp and the great gun. |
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
| `sound.js` | Battle sounds, made in code, with distance and direction |
| `game.js` | Soldier behaviour, weapons, player, screens |
| `assets/` | Packed models, skies and textures the game loads |
| `tools/` | Python scripts that made `assets/` from the original downloads, and `bench.py`, which measures frame times on a real GPU |

Every soldier has nerve. Noise, blasts, aircraft and watching friends fall all cost nerve; discipline, a nearby commander and time restore it. Men flinch, back away, cower, run, and spread panic to those beside them. An army gets used to gunfire, slowly.

To add a battle, copy an entry in `battles.js`. The fields are explained at the top of the file.

You can also build a battle inside the game and share it as a code that starts with `WC1.`.

## Missions

Battles that have an entry in `missions.js` offer a choice in the menu: Rampage, or Mission. A mission starts quietly with little ammunition. What you get done before the alarm decides the battle that follows, through each goal's `then`: waves that never come, a commander who is not there, a gun that stays silent, and how steady the enemy's nerve is. The fields are explained at the top of the file. `kits` lists who may go; a kit that does not exist yet is skipped.

Guards add up what they see (your light, stance and movement, the distance, where they look, what stands between) and what they hear. They grow curious, then search, then raise the alarm by running to a horn. They notice bodies if there is light enough, and a sentry who is missing. A man who is sure of you shouts, which sends those within fifteen metres searching; they must still see you themselves. The one nearest a horn runs for it, with a red horn over his head: stop him and the camp sleeps on. Nine seconds out of sight and a pursuer goes back to searching.

### Constantinople, 1453: what is true and what is not

- The great gun was cast in bronze by Orban: about 8.2 m long with a bore of about 76 cm. Accounts of the ball differ, from about 270 to 540 kg. It fired about seven times a day, lay in a timber cradle behind a hinged shutter, was soaked in oil after firing, cracked early and was hooped with iron. Smaller guns stood beside it, "the bear with its cubs".
- The inner wall was about 12 m high and 5 m thick with brick bands through the limestone and towers of 15 to 20 m, the outer wall about 8.5 m, and the moat about 20 m wide. Where the guns had broken the outer wall, Giustiniani's men raised a stockade of stakes, earth, hides and barrels. Defenders did slip out at night to clear the moat.
- Mehmed's tent was red and gold and stood near this gate. Karadja Pasha commanded the European troops; he did not die that night, and nobody destroyed the gun.
- Shortened to fit: the open ground in front of the moat. Moved together: the camp, its powder and its horses. Numbers on the field are a fraction of the real ones (some 7,000 to 8,000 defenders against 50,000 to 100,000).

Sources: Wikipedia, "Fall of Constantinople", "Walls of Constantinople" and "Basilic (cannon)"; Roger Crowley, *1453: The Holy War for Constantinople*. Nothing was copied from them and no new assets were downloaded: walls, tents, guns, sky and moon are all drawn by the code.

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
