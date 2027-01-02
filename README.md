# Wrong Century

A browser game: take modern equipment to battles that were lost, and see whether you can turn them.

Three.js, no build step. Serve the folder and open it:

    python3 -m http.server 8000

Open [localhost](http://localhost:8000/). It uses Three.js r188. It selects WebGPU when available and can fall back to WebGL 2. Append `#gl` to force the fallback. Check `GPU.backend`, `GPU.compute` and `GPU.errors` in the console.

| File | What is in it |
| --- | --- |
| `battles.js` | Battles, skies, kits. Plain data: start here to add a battle. |
| `units.js` | Soldiers, animals and machines: real body meshes dressed in code |
| `gear.js` | Helmets, armour, shields, weapons, cloth, beards, the war elephant and the field gun, at all three levels of detail |
| `troops.js` | More of the same: the soldiers, horse, guns, flags and commanders of Bunker Hill, Fredericksburg, Constantinople and Shiroyama, and what the older battles lacked |
| `boot.js`, `sl.js` | Start the renderer, load the scripts in order, and translate the existing material shaders into Three.js nodes |
| `crowd.js` | Shared soldier records, visibility, detail selection and indirect draws |
| `film.js` | Scene render targets, contact shade, bloom and the final pass |
| `world.js` | Materials, sky, terrain and particle batches |
| `lands.js` | The four fields with their own ground: Breed's Hill, Marye's Heights, the land walls of Constantinople and Shiroyama. Shape of the ground, buildings, walls, ships, trees and standing smoke |
| `light.js` | Light: the stored light of each field, the sun's shadows, haze, flashes and fires, the eye that opens and closes. One shader text for every material |
| `look.js` | The overall picture: film curve, ground, grass, trees, smoke, and the blood, craters and trampling a battle leaves behind |
| `auto.js` | The Auto graphics setting: an initial hardware estimate, a simulation check, then live frame timing. Nothing leaves the device |
| `perf.js` | What keeps the frame rate up: grass and shadow savings, triangle budget, shaders prepared early, smaller armies next time on a slow machine |
| `ragdoll.js` | Falling bodies, dropped weapons and flying earth, using the Rapier physics engine |
| `hud.js` | The battle display: icons and numbers, no words |
| `menu.js`, `menu.css` | The title screens: home, battles along a line of time, loadout, settings; the camera that travels between them. The man watches the pointer |
| `assets/fonts.css` | Sofia Sans Extra Condensed, Barlow and Barlow Condensed, latin letters, SIL Open Font License 1.1 |
| `horde.js` | Drawing armies of thousands: which body each man gets by distance, the light bodies for far men, shadows on the ground, company standards |
| `anim.js` | How men and horses move: motion capture, hands on weapons, feet on the ground, horse gaits |
| `army.js` | Armies of thousands: orders of battle, companies that decide and break as one, and the cheap life of men far from you |
| `ranks.js` | One man among others: his place in the ranks, walls and bodies in the way, shoving, horses, the wounded |
| `cover.js` | What stops a shot: a fine map of walls, banks and rocks, which every bullet, arrow and shell is held against, and who can see over what |
| `crew.js` | The men at the guns: they load, step clear, fire, push the gun up again, and fall one by one |
| `feel.js` | The gun in your hands, flash, brass, bullet strikes, explosions, camera knocks |
| `launcher.js` | The 40 mm launcher under the carbine: its shape, hands, clock, shells in flight and spent cases. Q goes through here for both kits |
| `gunner.js` | The machine gunner's belt-fed gun and recoilless rifle: every moving part, the belt, both reloads step by step, and what he drops |
| `sniper.js`, `sniper.css` | The sniper: rifle, scope, flight of the bullet, spotting scope, smoke, and how the enemy looks for him |
| `company.js` | Officers, standard bearers and musicians: who they are, what they carry, and what their loss does to a company |
| `heli.js` | The Apache you fly: its moving parts, how it leans, rotors, gun and sights that follow your aim, tubes and rails that empty |
| `ff.js` | Friendly fire: who ducks out of your line, who you hit, and what it does to their nerve |
| `abrams.js` | The tank you drive: loads its model when you choose it, and moves tracks, wheels, turret, guns and aerials |
| `sound.js` | Battle sounds from recorded samples and Web Audio synthesis, with distance, direction and echoes |
| `melee.js` | Striking by hand: butt, muzzle, bayonet and shove, and both arms while you do it. A new kit on foot needs one line in `STRIKERS` |
| `stance.js` | Standing, crouched, lying: eye height, pace, accuracy, what can hit you. A kit changes its numbers in `STANCE.KIT` |
| `hero.js` | The man on the title screen, one for each foot kit: loads him apart from the battle, lights him, and lets him breathe, look about and blink |
| `missions.js` | Missions: battles with a quiet part first. Plain data: place, people, goals, tools and what each deed changes, and the few soldiers met only there |
| `stealth.js` | Plays a mission's quiet part: what guards see and hear, their moods, finding the way, knife, stones, charges, the mission display, and the switch to the full battle |
| `night.js` | The night sky, fire light on everything, flames, night vision, and the grid that says what blocks sight |
| `siege.js` | The ground of the mission: the land walls near the gate of Saint Romanus, the camp and the great gun. The day battle has its own stretch of wall in `lands.js` |
| `game.js` | Men close to you, weapons, player, screens |
| `assets/` | Packed models, skies and textures the game loads |
| `tools/` | Python scripts that made `assets/` from the original downloads, and `bench.py`, which measures frame times on a real GPU |

Every soldier has nerve. Noise, blasts, aircraft and watching friends fall all cost nerve; discipline, a nearby commander and time restore it. Men flinch, back away, cower, run, and spread panic to those beside them. An army gets used to gunfire, slowly.

Your fire hits whoever is in front of it, your own side included. Your men duck or step out of the line you aim along if they see it in time; men already at blows often do not. Killing them costs the nerve of everyone nearby, and a few deaths close together can break your own line. Settings has a switch for this. A 40 mm round needs ten metres to arm: closer than that it only strikes like a thrown stone. A blue badge on a heavy weapon's box means its shell would hit your own men, on the way or where it lands.

On foot, C crouches and Z lies down. Lower is steadier, slower and harder to hit from afar, but a man who reaches you hurts you more. The machine gun is at its best lying still, with its legs down. You cannot run, jump or strike lying down: Space gets you up, and V gets you to your knees before the blow. Behind a wall you are as safe as you are low: what would have struck the part it hides, a ball, an arrow or a spear, stops there, and so do your own shots if you lie behind it.

The gunner's reloads follow the real drills and run on a clock that remembers the last finished step. Firing, striking, running or lying down breaks them off; they go on from there when his hands are free. Rounds count only once the belt is in and the cover is shut. The rifle's back blast badly hurts men close behind him and frightens those further back, so he also gets up on one knee to fire it.

The sniper carries five rounds in the rifle and forty more, and the crate beside your line gives ten at a time, at most once every 45 seconds. He has no launcher and no belt. What he has is choice. Companies hang on a few men. Shoot the officer and the ranks grow ragged and slow; drop the colours and the company wavers until somebody picks them up; silence the drum or the horn and the advance stops and starts; kill a gun's crew and the gun is quiet. Each loss also lowers how far the company's nerve can recover, so an army can be broken without killing most of it. For the louder kits the same losses count for about a tenth, so their battles last as long as they did.

Nobody aims at the sniper until he is found. Each shot tells them a little: less with the suppressor, from further off, lying down, or from a new place. When the ring around the eye is full, their archers, guns and horse come for him. Smoke or a quiet move shakes them off. Bullets drop and drift: the scope shows the distance, the wind and the marks to hold by. Walls, banks and rocks stop his rounds and theirs alike.

What is invented: a real company did not fall apart on a count of three named men, and the numbers in `KEY.W` are ours. What is behind it: the British return after [Bunker Hill](https://www.battlefields.org/learn/primary-sources/bunker-hill-acquaint-your-lordship-action-17th) lists 19 officers killed and 70 wounded, about one in twelve of all who fell, and a drummer among the dead; and at Fredericksburg men won the [Medal of Honor](https://www.battlefields.org/learn/articles/medals-honor-slaughter-pen-farm) for taking up colours whose bearers had been shot down one after another. We have not checked who was aimed at on purpose. Who carries a drum, a horn, a bugle or nothing is our choice by army, kept to peoples known to have used something of the kind: the curved horn for the legions, a cow's horn in 1066, a straight trumpet for Greeks, Persians (Curtius Rufus 3.3 has Darius's army set off to one) and the fifteenth century, drums for powder armies and the Ottomans. The shapes are simple. The plumes and sashes that mark officers are there so that you can tell them apart, not copied from regulations. The rifle is no particular make.

## Missions

Battles that have an entry in `missions.js` offer a choice under their text in the menu: Battle, or Mission. A mission starts quietly with little ammunition. What you get done before the alarm decides the battle that follows, through each goal's `then`: waves that never come, a commander who is not there, a gun that stays silent, and how steady the enemy's nerve is. The fields are explained at the top of the file. `kits` lists who may go: the marine and the sniper for now. Both have a suppressor; the sniper can take his off with X, and then the whole camp knows.

Guards add up what they see (your light, stance and movement, the distance, where they look, what stands between) and what they hear. They grow curious, then search, then raise the alarm by running to a horn. They notice bodies if there is light enough, and a sentry who is missing. A man who is sure of you shouts, which sends those within fifteen metres searching; they must still see you themselves. The one nearest a horn runs for it, with a red horn over his head: stop him and the camp sleeps on. Nine seconds out of sight and a pursuer goes back to searching.

Be found and the army comes at night, from behind the tents, with torches in front. Get home with the great gun gone and it comes at first light, without its gun, and you have your whole kit again.

### Constantinople, 1453: what is true and what is not

- The great gun was cast in bronze by Orban: about 8.2 m long with a bore of about 76 cm. Accounts of the ball differ, from about 270 to 540 kg. It fired about seven times a day, lay in a timber cradle, was soaked in oil after firing, cracked early and was hooped with iron. Smaller guns stood beside it.
- The inner wall was about 12 m high and 5 m thick with brick bands through the limestone and towers of 15 to 20 m, the outer wall about 8.5 m, and the moat about 20 m wide. Where the guns had broken the outer wall, Giustiniani's men raised a stockade of stakes, earth, hides and barrels. Defenders did slip out at night to clear the moat.
- Mehmed's tent was red and gold and stood near this gate. Karadja Pasha commanded the European troops; he did not die that night, and nobody destroyed the gun.
- Invented: the postern in the stockade at this spot, the routes of the watch, the horns, the ladder yard, and everything you do there. The assault of 29 May began some hours before sunrise; here it waits for first light if you get home.
- Shortened to fit: the open ground in front of the moat. Moved together: the camp, its powder and its horses. About 470 defenders and 1,300 attackers stand for some 7,000 to 8,000 defenders and 50,000 to 100,000 besiegers.

Sources: Wikipedia, [Fall of Constantinople](https://en.wikipedia.org/wiki/Fall_of_Constantinople), [Walls of Constantinople](https://en.wikipedia.org/wiki/Walls_of_Constantinople) and [Basilic (cannon)](https://en.wikipedia.org/wiki/Basilic_(cannon)); Roger Crowley, *1453: The Holy War for Constantinople*. Nothing was copied from them and no new assets were downloaded: walls, tents, guns, sky and moon are drawn by the code.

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

## Light

Each sky in `battles.js` is an hour and a weather: where the sun stands, how strong it is against the sky, the haze, and how the film is exposed. A battle can change any of it with `light:{...}`.

- **Stored light.** When a battle loads, `LIGHT.land` works out how much sky each place sees and from which side, whether the sun gets there, and what light the ground and the cliff throw back, in their own colour. It takes about a tenth of a second, so battles from the builder have it too. Every material reads it once per corner of a model. Trees, roofs and the like report themselves first with `LIGHT.shade([{x,z,r,y}])` (place, radius, height of the top).
- **Shadows.** One sharp map close to you, one wide map for everybody drawn in detail, a tight one for the gun in your hands. Beyond them men get a painted shadow with the same darkness. Low quality has only the stored light and the painted shadows.
- **Air.** `hazeC` and `hazeF` are used by everything. On high, light shafts are added near you from the shadow map, in the same half-size pass as the contact shade. Smoke throws soft shade.
- **Moments.** `LIGHT.flash(x,y,z,power,range,seconds)` for a flash, `LIGHT.fire` for a fire. The four that matter most to you are lit.
- **Night.** A sky marked `dark` turns on `night.js`. Fires that stay put are added up once into a picture of the ground seen from above, which every material reads, so thirty fires cost the same as one. Torches that move go to `LIGHT.carried`. Night vision is exposure plus one step in the final pass; on low quality, where there is no final pass, the browser tints the picture.
- **A new material** needs nothing: any standard three.js material gets all of it. `#define LG_LEAF .5` in front of a fragment shader lets the sun shine through; `lgCl=1.` (cloth) and `lgSk=1.` (skin) may be set in the colour part; `#define LG_FLOOR` in front of a vertex shader saves reads for things that lie on the ground.
- When a machine falls behind, Auto takes away the shafts, then the shade of smoke, before it blurs the picture.

## Rendering and profiling

Add plain scripts to `index.html` in dependency order with `type="game"`. The bootstrap loads them after renderer initialization. The crowd interface reserves 16 floats per soldier. See the layout in `crowd.js`. WebGPU compute selects the visible bodies and fills indirect draw counts. The fallback builds the lists on the CPU.

With Chrome, Python and Playwright installed, run the following command for a sustained WebGPU test.

    ONLY=webgpu SUSTAIN=1 OUT=/tmp/wrong-century-m5 python3 tools/bench.py

This uses High, 1280 × 720 and the Marine kit. It records 180 frames per battle, plays for 15 minutes in 30-second visits, then repeats the 180-frame tests. The two fixed tests wait for the GPU after each frame. Normal play allows CPU and GPU work to overlap. Use `play.json` for displayed frame intervals, and `suite.json` and `hot.json` for frame completion times. Run one game window at a time during profiling.

## Sound

The first user gesture starts audio loading. Shots and impacts have synthesized components that can play while samples load. Each entry in `assets/audio/effects.json` gives the start and duration in seconds of a sound in the mono WAV. Wind, the crowd, hooves and engines loop separately. The game crossfades their ends after decoding.

The mixer reserves separate playback slots for weapons, impacts, blasts, nearby and distant units, and debris. The impact and weapon groups can replace their oldest sound with a short fade. Distant clashes from one direction share a short cooldown. `Snd.busy` counts one-shot sources, including oscillators, queued effects and samples. Ambient loops run separately.

The echo uses the same height map as projectiles. After the listener moves three metres, the mixer checks 16 directions for rising ground and walls. It keeps up to three distinct reflections. The delay is the round trip at 343 metres per second. Turning changes which ear hears the stronger return. All shots share the delay lines. Run `node tools/sound-test.cjs` to check the distance calculation, loop seam, audio cue ranges, voice limits and muted playback.

## Rebuilding the assets

You only need this to change a model or texture. Install `bpy`, `numpy` and `pillow`, download the originals listed below, and pass their location to the script, for example `python3 tools/tank.py abrams.blend`.

The tank you see in play needs no downloads, only `gcc` as well. It is modelled, unwrapped, baked, painted and packed by

    for s in model bake paint export; do python3 tools/abrams.py <work folder> $s; done

`abrams_model.py` holds the shapes, in metres, `shop.py` the tools to make them (bevelled plates, pipes, ropes, sacks, rolled canvas), `bake.c` carries the fine version's shape over to the plain one, and `abrams_out.py` paints, wears and dirties it and makes the three levels of detail.

The two men on the title screen have a folder of their own, `tools/hero/`. Put the npm packages `makehuman-data` and `ara3d-data` and the unpacked `M4A1` model in one folder, then run `HERO_SRC=<folder> tools/hero/make.sh marine` and the same with `gunner`. It needs `gcc` as well, for the small rasteriser and ray caster. Each run poses the body, closes the hands on the weapon, drapes the clothes as cloth, builds the kit around him, throws away what no camera sees and paints his sheets. Faces and build are in `face.py`, stances in `pose.py`, kit in `gear.py` and `gun.py`, colours and wear in `bake.py`.
The Apache needs no originals, only a work folder and a C compiler. Do both levels, `hi` and `lo`: `python3 tools/apache.py model hi work`, `python3 tools/apache_paint.py hi work`, the same with `lo`, then `python3 tools/apache.py pack work`. `python3 tools/apache.py look hi work out 25,5,15` renders a quick clay picture.

## Where the assets come from

The downloaded art is CC0 (public domain). The motion capture and game audio have separate terms below. The two libraries load from jsDelivr: [Three.js](https://threejs.org) (MIT) and [Rapier](https://rapier.rs) (Apache 2.0).

| Asset | Source |
| --- | --- |
| Audio in `assets/audio/` | AI-generated effects and ambience from OpenAI Sound, edited and mixed for this project. The project permits copying and redistribution with Wrong Century, including modified builds. See the [OpenAI terms on output](https://openai.com/policies/terms-of-use/#content). |
| First-person sleeves (`sleeve.webp`), glove details and soldier fittings | The game’s original camouflage from `tools/hero/camo.py` and AI-assisted procedural geometry, with the same permission to share with the game as the audio. |
| Ground, metal and leather textures, skies, rocks, trees, crate | [Poly Haven](https://polyhaven.com) |
| Human body, skin, shirt, trousers, shoes | [MakeHuman](http://www.makehumancommunity.org), garments through the npm packages `makehuman-data` and `ara3d-data` |
| Stone, brick, board, plaster, thatch and roof tile textures (`t_*`), and the skies `sky_june`, `sky_winter`, `sky_predawn`, `sky_mist` (`skies2.js`) | Made by `tools/lands.py` from CC0 files at [Poly Haven](https://polyhaven.com): japanese_stone_wall, castle_brick_07, stacked_stone_wall, red_brick_03, weathered_plank_siding, weathered_planks, clay_roof_tiles_02, grey_roof_tiles, white_plaster_rough_01, thatch_roof_angled; kloofendal_43d_clear_puresky, quarry_04_puresky, rosendal_park_sunset_puresky, qwantani_dawn_puresky. Everything built from them in `lands.js`, and the bare winter tree, is drawn by code |
| Shield paint, wood, leather, linen, wicker and hair (`gear_c.webp`, `gear_n.jpg`) | Made by `tools/gear.py` from Poly Haven textures: weathered_brown_planks, wood_table_worn, brown_leather, rough_linen, thatch_roof_angled. Emblems and wicker are drawn by the script. |
| M4 carbine, horse, the plain M1 Abrams shown while the detailed one loads | [OpenGameArt](https://opengameart.org) |
| M1 Abrams (`abrams_*`) | Modelled and painted in code for this game by `tools/abrams.py`, from the vehicle's published dimensions. No outside models or pictures |
| The two men on the title screen (`hero_*`) | Bodies, faces, skin, eyes, brows, lashes, boots and the cut of the clothes from MakeHuman through the same two packages; the carbine is the M4 below. Folds, camouflage, helmet, headset, carrier, pouches, launcher, sight and machine gun are our own, made by `tools/hero/`. No real unit, brand or person is shown. |
| AH-64 Apache (`apache.js`, `apache_*.webp`, `apache_*.jpg`) | Modelled and painted from nothing by `tools/apache.py` and `tools/apache_paint.py`; no outside model or picture. The stencils on it are not real text. |
| Men's movement (`assets/motion.js`) | [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), BVH version by Bruce Hahne, from the [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) copy |

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. To rebuild it, put the `.bvh` files named in `tools/motion.py` in one folder and run `python3 -I tools/motion.py <folder> assets/motion.js`.

Horse gaits are not motion capture. They are worked out in `anim.js` from the order and timing in which real horses put their feet down. Armour, weapons, clothing details, elephant and cannon are built in `gear.js`; the jet in `units.js`.

The film tone curve is the published polynomial fit of AgX, a colour transform by Troy Sobotka.
