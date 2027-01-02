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
| `look.js` | The overall picture: film curve, haze, ground, grass, trees, smoke, and the blood, craters and trampling a battle leaves behind |
| `auto.js` | The Auto graphics setting: a guess from the hardware, one hidden timing, then sharpness and level follow the frame rate. Nothing leaves the device |
| `perf.js` | What keeps the frame rate up: grass and shadow savings, triangle budget, shaders prepared early, smaller armies next time on a slow machine |
| `ragdoll.js` | Falling bodies, dropped weapons and flying earth, using the Rapier physics engine |
| `hud.js` | The battle display: icons and numbers, no words |
| `horde.js` | Drawing armies of thousands: which body each man gets by distance, the light bodies for far men, shadows on the ground, company standards |
| `anim.js` | How men and horses move: motion capture, hands on weapons, feet on the ground, horse gaits |
| `morale.js` | Nerve: what frightens men and what steadies them, and the leaders on both sides. All the numbers are in tables at the top |
| `army.js` | Armies of thousands: orders of battle, companies that decide and break as one, and the cheap life of men far from you |
| `ranks.js` | One man among others: his place in the ranks, walls and bodies in the way, shoving, horses, the wounded |
| `cover.js` | What stops a shot: a fine map of walls, banks and rocks, which every bullet, arrow and shell is held against, and who can see over what |
| `crew.js` | The men at the guns: they load, step clear, fire, push the gun up again, and fall one by one |
| `feel.js` | The gun in your hands, flash, brass, bullet strikes, explosions, camera knocks |
| `launcher.js` | The 40 mm launcher under the carbine and the gunner's recoilless rifle: their shapes, hands, clock, shells in flight and spent cases |
| `ff.js` | Friendly fire: who ducks out of your line, who you hit, and what it does to their nerve |
| `sound.js` | Battle sounds, made in code, with distance and direction |
| `melee.js` | Striking by hand: butt, muzzle, bayonet and shove, and both arms while you do it. A new kit on foot needs one line in `STRIKERS` |
| `game.js` | Men close to you, weapons, player, screens |
| `assets/` | Packed models, skies and textures the game loads |
| `tools/` | Python scripts that made `assets/` from the original downloads, and `bench.py`, which measures frame times on a real GPU |

## Nerve

Battles are decided by nerve more than by killing, and both armies follow the same rules, near you or far away.

**Each man** has a nerve, a ceiling it can climb back to, and a resistance to shocks. Nerve falls and returns all the time. The ceiling only falls. Each kind of soldier has its own resistance, speed of recovery and number of times it can be brought back. Spartans and the Old Guard stand until about a fifth of them are left. A Persian levy goes when half are. Gauls and Iberians hit hard at first and tire sooner than others. Horsemen run easily and are soon back. Some armies also began the day tired, or sure of themselves.

**Each company** adds up its men, its losses and what presses on it, four times a second. Below its breaking point it runs, all of it.

- *Shocks* fade: friends running nearby, more so if they stood next to you or were thought better than you; horsemen charging home; a deep fresh body coming up; a fallen leader.
- *Pressures* last as long as their cause: being struck from the side, from behind or from both ends; losing men quickly, and worse if you cannot hit back; being winded; being outnumbered; lower ground; elephants; standing alone. Steady friends on each side, a reserve behind, a wall in front or higher ground help.
- A hill in the way takes most of the force out of what happens behind it. Seeing the enemy run gives heart.

You can see it coming. A company that wavers edges back, bunches up and looks over its shoulder. A few men slip away from the rear. Then it holds, or it all goes. Men who got away gather at a distance, near a leader if there is one, and come back with a lower ceiling.

**Leaders** ride or stand with a company, go to one that is giving way, and can be killed by anyone, you included. Near them men stand firmer, recover faster and rally sooner. So they do near you, and nearer still to a tank. When a leader falls the news runs outward through his army at about the pace of a shout, 14 metres a second. Most of the shock is gone after a minute or two. Part of it stays for the rest of the battle, more for those who were close and for armies that hung on one man, less for trained troops who know who is next. After a while another leader or an officer takes over, with less pull. A leader who runs away does more harm than one who falls.

Who led, and how each of them ended, is noted in `LEAD` in `morale.js`. Who was there is history. Where the lesser ones stood, and every number, is a judgement: sources tell us that Gauls tired early or that an army broke when its king fell, not by how much.

On the map the crowns are leaders, a cross marks where one fell and the ring around it is the news spreading. Companies grow fainter as they lose men and nerve, and blink when they waver. Over the field a tilting flag marks a company of yours that is giving way, and a crown your commander, when the enemy is at his throat.

An army gets used to gunfire, aircraft and the rest, slowly.

## Your own side

Your fire hits whoever is in front of it, your own side included. Your men duck or step out of the line you aim along if they see it in time; men already at blows often do not. Killing them costs the nerve of everyone nearby, and a few deaths close together can break your own line. Settings has a switch for this. A 40 mm round needs ten metres to arm: closer than that it only strikes like a thrown stone. A blue badge on a heavy weapon's box means its shell would hit your own men, on the way or where it lands.

## How thousands of men fit

About 5,000 to 6,000 men stand on the field on high quality, 3,000 on medium and 1,300 on a phone. Nobody waits out of sight and pops up: reserves stand in view and march, and some fresh companies come over the crest at the edge of the field.

- Companies decide, four times a second: whom to go for, when to charge, draw breath, give ground, run, or rally and come back. Men keep a place in their company.
- The 300 or so men nearest to you live every frame in full. The others (`s.far`) think by the same rules, but choose their steps about eight times a second and glide in between. Their blows and shots follow the same odds. The distance at which this changes adapts to the crowd around you.
- The dead cost the simulation nothing.
- On foot you begin in the gap between two companies of your own side, so the first thing you see is your army's backs and the enemy beyond. The first line of `allies` needs an even number of companies for that.
- A company that has beaten its enemy goes after him for about 30 metres, then walks back to its place. It does not change its mind on the way.
- When a company breaks, its neighbours waver and the enemy who beat it turns on the next one. So where you fight, the line gives way, and that spreads.

To add a battle, copy an entry in `battles.js`. The fields are explained at the top of the file.

You can also build a battle inside the game and share it as a code that starts with `WC1.`.

Only the men who die near you fall with full physics. The rest take the pose of a body that has already settled, turned their own way and laid along the slope.

With graphics on Auto (the default), a machine that falls behind first gets a slightly softer picture or slightly simpler soldiers, whichever it is short of, and then a lower level. It climbs back when it can. A level chosen by hand stays. Nobody is taken off the field in the middle of a battle. The next battle is drawn up with fewer men, and the numbers return once the machine keeps up.

The map shows each company as a block, brighter while it is strong. Single dots are men close to you or running away.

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
