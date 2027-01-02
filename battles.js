// Every battle is plain data. To contribute one, copy an entry and change it.
// allies and waves are lines of companies, all on the field from the first second:
//   u = unit (see units.js), n = men in the whole line, c = companies side by side, w = men per rank in each,
//   a = bearing in degrees as seen from the middle (0 = ahead, 180 = behind, 90 = your left), d = distance of the front rank in metres
//   (for allies it may be negative: behind you), x = moved sideways, gap = metres between men, space = metres between companies.
// waves only: t = second at which they set off, hold = stands its ground instead of advancing, ring = spread all the way around you,
//   msg = worth a warning when they set off, till = the second at which those who hold come on after all.
// allies only: res = reserve, which steps in where the line breaks, go = the second at which the line sets off (with advance),
//   least = never fewer than this, however small the machine.
// A battle may say at what share of its strength each side gives up: nerve = [yours, theirs]. Otherwise [.3, .27]. `even` says for a kit how much larger or smaller the other side is, and `low`, `medium` or `high` the same again for that picture quality, one number or one for each kit.
// Numbers are for the highest quality on a computer. Lower settings and phones field fewer men in the same order of battle.
const BATTLES = [
{ id:'thermopylae', name:'Thermopylae', year:'480 BC', place:'The Hot Gates, Greece', side:'the Greeks', foe:'the Persians',
  terrain:'pass', sky:'dawn', nerve:[.3,.33], even:{marine:.94,gunner:.78,tank:.85,apache:.8,high:{gunner:.84},medium:{marine:.7,tank:.78,apache:.88},low:{tank:.7,apache:.68}}, whip:.1, // Herodotus: the officers drove their men on with whips. They come on through worse losses before they break
  fact:'About 7,000 Greeks held a coastal pass, cliffs on their left and the sea on their right, against the army of Xerxes. On the third day a path through the mountains let the Persians in behind them, and the 300 Spartans and their allies died where they stood.',
  goal:'Hold the pass. Watch your back.',
  allies:[{u:'hoplite',n:200,least:72,c:2,w:17,d:7},{u:'hoplite',n:210,least:76,c:2,w:17,d:-12,res:1},{u:'hoplite',n:200,least:72,c:2,w:17,a:180,d:44}],
  waves:[{t:0,u:'persian',n:560,c:2,w:17,d:58},{t:8,u:'persian',n:560,c:2,w:17,d:86},{t:20,u:'parcher',n:280,c:2,w:17,d:114,msg:'Their arrows will blot out the sun'},
    {t:35,u:'persian',n:560,c:2,w:17,d:132},{t:75,u:'immortal',n:440,c:2,w:17,a:180,d:190,msg:'Betrayed! The Immortals are behind you'},
    {t:58,u:'persian',n:560,c:2,w:17,d:160},{t:95,u:'immortal',n:440,c:2,w:17,d:187},{t:125,u:'persian',n:420,c:2,w:17,d:210},{t:150,u:'immortal',n:360,c:2,w:17,d:232,msg:'The last of the Immortals'}],
  boss:{name:'Hydarnes',t:75,a:180,d:200,u:'hydarnes'},
  barks:['“What is that noise?”','“He said our arrows would block the sun. He brought a bigger sun.”','“Molon labe. And also, whatever that is.”','“Somebody tell Xerxes. Not me.”'],
  win:['Xerxes cancels Greece','The Great King went home and told everyone the weather was bad. The 300 retired to Sparta, where they complained about the noise for forty years. Herodotus wrote it all down and nobody believed a word.'],
  lose:['The pass falls','Go tell the Spartans, stranger passing by, that the one with the strange helmet ran out of luck.'] },
{ id:'heraclea', name:'Heraclea', year:'280 BC', place:'Lucania, Italy', side:'the Romans', foe:'Epirus',
  terrain:'plain', sky:'noon', even:{marine:.83,gunner:.95,high:{gunner:.88},medium:{marine:.72,gunner:.9}},
  fact:'Rome met war elephants for the first time when King Pyrrhus brought about twenty of them to Italy. Roman horses bolted and the line broke. Pyrrhus won, at a price that gave us the phrase.',
  goal:'Drop the elephants before they reach the line.',
  allies:[{u:'legionary',n:1140,c:6,w:28,d:6},{u:'legionary',n:700,c:5,w:28,d:-15,res:1},{u:'legionary',n:320,c:3,w:28,d:-34,res:1}],
  waves:[{t:0,u:'phalangite',n:1440,c:6,w:30,d:70},{t:29,u:'elephant',n:10,w:10,d:100,msg:'The ground is shaking. Elephants'},
    {t:52,u:'cavalry',n:180,c:3,w:17,a:62,d:145,msg:'Cavalry on your left'},{t:78,u:'phalangite',n:1080,c:5,w:30,d:112},{t:98,u:'cavalry',n:180,c:3,w:17,a:-62,d:145,msg:'And on your right'},
    {t:143,u:'elephant',n:10,w:10,a:-20,d:150,msg:'The rest of the herd'},{t:162,u:'phalangite',n:720,c:4,w:30,d:160}],
  boss:{name:'King Pyrrhus',t:162,a:0,d:170,u:'pyrrhus'},
  barks:['“Lucanian cows! Enormous ones!”','“One more such victory and we need one of those.”','“Is the thunder on our side?”'],
  win:['Pyrrhic defeat coined','Pyrrhus sailed home with one shoe. The phrase “Pyrrhic victory” never existed, and for two thousand years people had to say “not really worth it” instead.'],
  lose:['Trampled','Pyrrhus won again. He looked at what was left of his army and, oddly, did not seem pleased.'] },
{ id:'cannae', name:'Cannae', year:'216 BC', place:'Apulia, Italy', side:'the Romans', foe:'Carthage',
  terrain:'plain', sky:'dust',
  fact:'Hannibal let the Roman centre push forward, then closed his wings around it. Outnumbered, he surrounded the largest army Rome had ever fielded. Ancient writers put the Roman dead at 50,000 or more in one afternoon.',
  goal:'You are inside the trap. Break the ring.',
  allies:[{u:'legionary',n:600,c:4,w:30,d:12},{u:'legionary',n:300,c:2,w:24,a:90,d:66,x:38},{u:'legionary',n:300,c:2,w:24,a:-90,d:66,x:-38},
    {u:'legionary',n:390,c:3,w:26,a:180,d:76},{u:'legionary',n:300,c:3,w:24,d:-16,res:1}],
  waves:[{t:0,u:'celt',n:1500,c:5,w:34,d:58},{t:16,u:'african',n:500,c:3,w:26,a:90,d:125,x:20,msg:'African infantry on the left'},
    {t:26,u:'african',n:500,c:3,w:26,a:-90,d:125,x:-20,msg:'And on the right'},{t:58,u:'cavalry',n:290,c:4,w:20,a:180,d:175,msg:'Hasdrubal’s cavalry closes the ring'},
    {t:91,u:'celt',n:290,c:2,w:26,a:48,d:150},{t:104,u:'african',n:600,c:4,w:30,d:92,msg:'They are coming from everywhere'},{t:124,u:'celt',n:290,c:2,w:26,a:-48,d:150}],
  boss:{name:'Hannibal',t:104,a:0,d:110,u:'hannibal'},
  barks:['“We have them surrounded.” “Do we?”','“Hannibal says hold. Hannibal is also running.”','“Jupiter has chosen a side and he has poor manners.”'],
  win:['Hannibal reconsiders','Military academies now teach Cannae as the classic example of surrounding the wrong man. Rome named a month after you. Nobody can pronounce it.'],
  lose:['The ring closes','Hannibal got his masterpiece, with one extra helmet in the trophy pile that no scholar has ever been able to explain.'] },
{ id:'hastings', name:'Hastings', year:'1066', place:'Senlac Hill, England', side:'the English', foe:'the Normans',
  terrain:'hill', sky:'overcast', even:{marine:.88},
  fact:'King Harold’s shield wall held a ridge for most of a day, after a forced march from another battle in the north. The Normans feigned retreat, drew men off the hill, and Harold fell. England changed languages.',
  goal:'Keep the shield wall on the hill alive.',
  allies:[{u:'huscarl',n:1260,c:6,w:30,d:-6},{u:'huscarl',n:600,c:4,w:28,d:-26,res:1}],
  waves:[{t:0,u:'narcher',n:360,c:5,w:30,d:62},{t:13,u:'norman',n:1320,c:6,w:32,d:78},{t:58,u:'knight',n:220,c:4,w:15,a:64,d:150,msg:'Norman knights'},
    {t:104,u:'norman',n:960,c:5,w:32,d:106},{t:124,u:'knight',n:220,c:4,w:15,a:-64,d:150},{t:169,u:'norman',n:600,c:4,w:30,d:134},{t:202,u:'knight',n:180,c:3,w:17,d:165,msg:'William commits everything'}],
  boss:{name:'Duke William',t:202,a:0,d:175,u:'william'},
  barks:['“Mon Dieu.” “You can keep the word.”','“Harold, mind your eye.” “Why?”','“Is it a dragon?” “It has an exhaust.”'],
  win:['England keeps its spelling','Harold died in bed at 81, both eyes intact. English never picked up ten thousand French words, so this page is being shown to you in a wordbook that got out of hand.'],
  lose:['William conquers','The tapestry has a strange figure near the end, in green, holding what scholars insist is a crossbow.'] },
{ id:'agincourt', name:'Agincourt', year:'1415', place:'Artois, France', side:'the French', foe:'the English',
  terrain:'woods', sky:'rain', even:{marine:.77,gunner:.87,tank:.9,apache:.9,low:1.15},
  fact:'A tired, hungry and outnumbered English army stood between two woods behind sharpened stakes. French men-at-arms waded through deep mud into volley after volley of longbow arrows.',
  goal:'Get the French across the mud. Silence the longbows.',
  allies:[{u:'manatarms',n:730,c:4,w:18,d:2},{u:'manatarms',n:730,c:4,w:18,d:-24},{u:'manatarms',n:660,c:4,w:18,d:-50}], advance:1, stakes:1,
  waves:[{t:0,u:'longbow',n:400,c:2,w:11,x:34,d:84,hold:1},{t:0,u:'longbow',n:400,c:2,w:11,x:-34,d:84,hold:1},{t:0,u:'english',n:400,c:2,w:10,d:82,hold:1},
    {t:58,u:'english',n:600,c:3,w:26,d:112,msg:'Henry sends in his reserve'},{t:104,u:'longbow',n:310,c:2,w:30,d:130,msg:'The archers pick up their axes'},{t:143,u:'english',n:500,c:3,w:26,d:150}],
  boss:{name:'Henry V',t:58,a:0,d:125,u:'henry'},
  barks:['“Once more unto the— no. No, not once more.”','“Loose!” “At what?” “At all of it!”','“We few, we happy few, we considerably fewer.”'],
  win:['Shakespeare loses a play','No St Crispin’s Day speech. Shakespeare wrote a third part about Falstaff instead and it is honestly better. Calais was returned with an apology and a cheese.'],
  lose:['Stuck in the mud','The English went home with a famous victory and one waterproof boot of unknown origin.'] },
{ id:'constantinople', name:'Constantinople', year:'1453', place:'The land walls, Lycus valley', side:'the defenders', foe:'the Ottomans',
  terrain:'landwall', sky:'predawn', nerve:[.2,.36], even:{marine:.66,gunner:.9,tank:.85,low:1.25},
  fact:'The walls had turned everyone away for a thousand years. Then Mehmed II brought guns that threw stones weighing as much as a horse. A few thousand Greeks, Genoese and Venetians mended the gap each night with timber, earth and barrels. On 29 May, before sunrise, three waves came. The third got in.',
  goal:'Hold the gap until sunrise. Silence the great guns.',
  allies:[{u:'genoese',n:340,c:2,w:17},{u:'byzantine',n:190,c:1,w:16,x:34},{u:'byzantine',n:190,c:1,w:16,x:-34},{u:'crossbow',n:150,c:2,w:24,d:-5},{u:'byzantine',n:280,c:2,w:22,d:-13,res:1}],
  waves:[{t:0,u:'bombard',n:3,a:0,d:116,w:3,hold:1,gap:14},{t:0,u:'culverin',n:3,a:20,d:116,w:3,hold:1,gap:8},{t:0,u:'culverin',n:3,a:-20,d:116,w:3,hold:1,gap:8},
    {t:0,u:'irregular',n:700,c:3,w:28,d:64},{t:0,u:'irregular',n:560,c:3,w:28,d:92},{t:6,u:'azab',n:260,c:1,w:26,a:28,d:88},{t:10,u:'azab',n:260,c:1,w:26,a:-28,d:88},
    {t:42,u:'anatolian',n:640,c:3,w:24,a:16,d:126,msg:'Armour, over the rise on the left'},{t:80,u:'janissary',n:760,c:4,w:24,d:128,msg:'The Janissaries'},{t:80,u:'janbow',n:160,c:2,w:24,d:112},{t:0,u:'sipahi',n:36,c:2,w:9,a:3,d:136,hold:1},{t:104,u:'janissary',n:50,c:1,w:7,a:-93,d:84,msg:'Inside the walls, on your right'}],
  boss:{name:'Mehmed II',t:80,a:3,d:122,u:'mehmed'},
  barks:['“It is only a barrel.” “It is a very brave barrel.”','“Is that the relief fleet?” “It is one man.”','“It reloads in three hours.” “His does not.”'],
  win:['The walls hold, again','Sultan Mehmed, twenty-one, went home, studied engineering and built a magnificent capital somewhere with better parking. The barrels were given a pension. Historians had to find another year to end the Middle Ages and have not stopped arguing since.'],
  lose:['The gap opens','The city fell at sunrise and began a second long life as a capital. Somebody in the gap had held it a little longer than the books can explain.'] },
{ id:'bunkerhill', name:'Bunker Hill', year:'1775', place:'Charlestown, Massachusetts', side:'the colonists', foe:'the British',
  terrain:'breeds', sky:'june', nerve:[.16,.36], even:{marine:.78,gunner:.9,low:1.15},
  fact:'New England farmers and tradesmen dug a fort in one night, on the wrong hill. They threw back two attacks by some of the best infantry in the world and lost the third when the powder ran out. Britain won the hill and lost over a thousand men for it.',
  goal:'Hold the fort. They are low on powder. You are not. Mind the beach on your left.',
  // About the real numbers: some 3,000 British came up the hill in three attacks against half as many in the lines
  allies:[{u:'colonist',n:280,c:2,w:13},{u:'colonist',n:230,c:2,w:21,x:48,d:10},{u:'colonist',n:36,c:1,w:7,x:82,d:1},{u:'colonist',n:36,c:1,w:7,x:89,d:-9},{u:'colonist',n:36,c:1,w:7,x:96,d:-19},{u:'colonist',n:260,c:1,w:22,x:112,d:-28.8},{u:'colonist',n:50,c:1,w:8,x:135,d:-32},{u:'ccannon',n:2,c:1,w:2,gap:5,x:102,d:-24},{u:'colonist',n:60,c:1,w:15,x:-42,d:7},{u:'colonist',n:180,c:2,w:18,x:30,d:-46,res:1}],
  waves:[{t:0,u:'lightinf',n:330,c:1,w:7,x:132,d:66,msg:'A column on the beach'},{t:0,u:'bcannon',n:6,x:60,d:108,w:6,hold:1,gap:9,c:1},{t:0,u:'grenadier',n:330,c:2,w:17,x:101,d:88},{t:0,u:'redcoat',n:280,c:2,w:17,x:101,d:116},
    {t:0,u:'redcoat',n:420,c:3,w:25,x:16,d:92},{t:6,u:'redcoat',n:280,c:2,w:25,x:-70,d:98},
    {t:60,u:'redcoat',n:390,c:3,w:26,x:14,d:126,msg:'They are coming again'},{t:60,u:'grenadier',n:170,c:1,w:22,x:98,d:124},
    {t:100,u:'redcoat2',n:560,c:4,w:9,x:8,d:128,space:12,msg:'Packs off. Bayonets only'},{t:100,u:'redcoat2',n:180,c:2,w:9,x:-64,d:122,space:12}],
  boss:{name:'General Howe',t:100,a:20,d:116,u:'howe'},
  barks:['“They sent twelve-pound balls for a six-pound gun.” “What did he bring?”','“Hold your fire.” “He is not holding his.”','“Which hill is this?” “Do not start.”'],
  win:['The powder lasts','The British went back to Boston to think. The battle is still named after the wrong hill, because some mistakes are beyond even you.'],
  lose:['Out of powder','The hill was taken at a price nobody wished to pay twice. Somewhere in the grass lies a magazine that fits no known musket.'] },
{ id:'borodino', name:'Borodino', year:'1812', place:'West of Moscow, Russia', side:'the Russians', foe:'Napoleon’s army',
  terrain:'redoubt', sky:'smoke',
  fact:'About 250,000 men and over a thousand guns met on the road to Moscow. Some 70,000 were killed or wounded in a single day. The French took the great redoubt late in the day. Napoleon was begged to send in his Imperial Guard and finish it, and refused. Then came a burned and empty Moscow, and the long way home.',
  goal:'Hold the redoubt. Take out the guns. Do well enough and he will send the Guard after all.',
  allies:[{u:'russian',n:1440,c:6,w:34,d:6},{u:'russian',n:780,c:4,w:32,d:-30,res:1}],
  waves:[{t:0,u:'cannon',n:10,d:150,w:10,hold:1,gap:11},{t:0,u:'french',n:1200,c:6,w:32,d:80},{t:46,u:'french',n:430,c:3,w:26,a:70,d:150,msg:'A column on the left'},
    {t:78,u:'cuirassier',n:180,c:3,w:17,a:-70,d:155,msg:'Cuirassiers'},{t:98,u:'french',n:770,c:4,w:30,d:108},{t:130,u:'french',n:360,c:2,w:26,a:-40,d:185},{t:169,u:'guard',n:580,c:4,w:26,d:180,msg:'In the real battle he never sent the Guard'}],
  boss:{name:'Napoleon',t:169,a:0,d:190,u:'fcommander'},
  barks:['“Sire, the Russians have a… a very angry bird.”','“Never interrupt your enemy when he has one of those.”','“Form square!” “Against what side?” “Up!”'],
  win:['Moscow does not burn','Napoleon took up gardening. Tolstoy’s novel came out at 140 pages and was called Peace. Tchaikovsky wrote the overture anyway, but with real cannon replaced by something louder.'],
  lose:['The redoubt is taken','Napoleon reached Moscow on schedule. Winter also arrived on schedule.'] },
{ id:'fredericksburg', name:'Fredericksburg', year:'1862', place:'Marye’s Heights, Virginia', side:'the Union', foe:'the Confederates',
  terrain:'maryes', sky:'winter', nerve:[.62,.16], even:{marine:1.12,gunner:.9,apache:.9,high:{marine:1.2,gunner:1.31},medium:{marine:.93,apache:.78},low:{apache:.8}}, // they will be called off long before half are down; the men at the wall have nowhere better to be
  fact:'Seven Union divisions crossed open fields towards a stone wall, one brigade after another, from noon until dark. Nearly 8,000 men fell. Not one reached the wall. The Irish Brigade went in with green sprigs in their caps and lost 545 of about 1,200.',
  goal:'Get them across the field. Break the wall, then the guns.',
  // One brigade after another. `go` is the second at which each is sent in
  allies:[{u:'union',n:500,c:4,w:30},{u:'union',n:500,c:4,w:30,d:-16,go:16},{u:'irish',n:480,c:4,w:28,d:-38,go:34},{u:'union',n:500,c:4,w:30,d:-62,go:56},
    // the last to go, near dark: Getty's and Sykes's men, with the 5th New York in Zouave dress
    {u:'union',n:240,c:2,w:30,x:-38,d:-80,go:82},{u:'zouave',n:240,c:2,w:30,x:38,d:-80,go:82},{u:'union',n:480,c:4,w:30,d:-108,go:108},{u:'ucannon',n:5,c:1,w:5,x:-70,d:16}], advance:1,
  waves:[{t:0,u:'confed',n:720,c:6,w:27,space:3.4,d:81.7,hold:1},{t:0,u:'scannon',n:3,a:0,d:116,w:3,hold:1,gap:9},{t:0,u:'scannon',n:3,a:27,d:130,w:3,hold:1,gap:9},{t:0,u:'scannon',n:3,a:-30,d:134,w:3,hold:1,gap:9},
    {t:30,u:'confed',n:380,c:3,w:28,a:10,d:128,msg:'More men coming down to the wall'},{t:65,u:'confed',n:420,c:3,w:28,a:-12,d:130,msg:'And more'}],
  boss:{name:'General Longstreet',t:65,a:4,d:126,u:'longstreet'},
  barks:['“General, a fifteenth time?” “Let him go first.”','“That is not one of ours.” “It is now.”','“Aim at the blue ones.” “That one is no colour at all.”'],
  win:['The wall comes down','The war ended early and so did slavery. The men who had crossed the field sat on what was left of the wall and wrote home. General Burnside is remembered for his judgement as well as his whiskers, which surprised everyone, him most of all.'],
  lose:['The wall holds','Darkness ended it, as it did the first time. They went forward because they were asked to. They deserved a better plan.'] },
{ id:'shiroyama', name:'Shiroyama', year:'1877', place:'Kagoshima, Japan', side:'the last samurai', foe:'the Imperial Army',
  terrain:'valley', sky:'mist', nerve:[.08,.34], even:{marine:.62,tank:1.2,apache:.78,high:{tank:.94,apache:.88},low:1.45}, // they had chosen to end here, and the other side had not
  fact:'Saigo Takamori helped build modern Japan, then led a rebellion against it. By September he had fewer than 400 men, dug into a hill above his home town, and some 30,000 soldiers around them. At four in the morning three guns gave the signal. By breakfast it was over.',
  goal:'Hold the mouth of the valley. Watch the hill behind you.',
  // 372 men: that is how many he had left. `least`: even a small telephone shows this many of them
  allies:[{u:'satsuma',n:200,least:84,c:2,w:14},{u:'satsumar',n:52,least:20,c:2,w:13,d:11.6},{u:'satsuma',n:60,least:24,c:1,w:12,x:14,d:-9},{u:'satsuma',n:60,least:24,c:1,w:12,x:-11,d:-12}],
  waves:[{t:0,u:'mcannon',n:4,a:0,d:118,w:4,hold:1,gap:9},{t:0,u:'krupp',n:3,a:19,d:116,w:3,hold:1,gap:9},{t:0,u:'mortar',n:3,a:-15,d:112,w:3,hold:1,gap:6},
    {t:0,u:'imperial',n:440,ring:1,d:126,w:26,hold:1,till:150},{t:0,u:'imperial',n:500,c:3,w:21,d:84},{t:30,u:'imperial',n:280,c:2,w:20,a:62,d:84,msg:'Over the ridge on your left'},{t:60,u:'imperial',n:280,c:2,w:20,a:-122,d:84,msg:'They are on the hill behind you'},
    {t:88,u:'police',n:280,c:3,w:14,d:86,msg:'Swords'},{t:108,u:'imperial',n:200,c:2,w:14,a:180,d:86,msg:'The ring closes'},{t:130,u:'imperial',n:480,c:3,w:25,d:108}],
  boss:{name:'General Yamagata',t:130,a:0,d:116,u:'yamagata'},
  barks:['“Three guns. That is the signal.” “Then what was that?”','“Is it modern?” “Very.” “I thought we were against that.”','“Eighty to one.” “Then there is plenty for everyone.”'],
  win:['The hill keeps its garrison','Saigo went home to his dogs and his hunting, which was all he had asked for. The government sent a very polite letter. Hollywood still made the film and still got the armour wrong.'],
  lose:['Three guns, one morning','It was over before breakfast. Twelve years later the government pardoned Saigo and called him a hero. Nobody has pardoned whoever brought the noise.'] }
];
// The hour and the weather. A battle may change any of these for itself: light:{el:.4,fog:.01}.
//   az, el = where the sun stands (radians; az 0 is straight ahead of you, el is its height), sun, si = its colour and strength, disc = how much of it shows,
//   amb, cool = strength and tint of the light from the whole sky, ex, sat = brightness and colour of the sky picture (pic: use another sky's picture),
//   cl = shadows of clouds on the land: how dark, how seldom (-1 all cloud, 1 none),
  //   fog = haze per metre, mist = [what lies low in hollows, 1/its depth], hzk, hzt, hzh = haze brightness, tint and how far up the sky it climbs, glow = how it lights up round the sun,
//   expo, con, col = film: exposure, contrast, colour; shc, hic = tint of its shadows and of its bright parts.
const SKIES = {
  // Early morning. The sun has just cleared the sea and shines along the pass through the dust of two armies.
  dawn:{n:'Dawn',cl:[.4,.35],sun:0xffc48a,si:3.3,amb:.44,cool:0xe4ecff,az:-.66,el:.25,ex:1.15,sat:1.05,fog:.0042,mist:[.0022,.3],hzt:0xfff0dc,hzh:.1,glow:1.15,expo:.88,con:1.14,shc:0xf2f6ff,hic:0xfffaf0,tint:0xd8ccb0,grass:0xd9cf9a},
  // Midday in summer, clear after the night, with fair-weather cloud.
  noon:{n:'Clear noon',cl:[.72,.15],sun:0xffe9c8,si:3.9,amb:.46,az:.82,el:.46,ex:1.45,sat:.82,fog:.0026,hzk:.84,hzh:.09,glow:.85,expo:.86,con:1.16,tint:0xe6e2b8,grass:0xd6d79c},
  // August in Apulia: a hard white sun, and the wind that blew dust in the Romans' faces.
  dust:{n:'Dust wind',pic:'noon',cl:[.55,.3],sun:0xfff4e2,si:4.1,amb:.46,cool:0xfff6ea,az:.42,el:.56,ex:1.75,sat:.42,fog:.0046,mist:[.0045,.16],hzk:.92,hzt:0xffeccd,hzh:.17,glow:.8,expo:.68,con:1.2,col:.9,tint:0xe0d09c,grass:0xe0cd8c},
  // October, grey, with a pale sun low in the south behind thin cloud.
  overcast:{n:'Overcast',cl:[.8,.34],sun:0xffcf94,si:3.2,disc:0,amb:.62,cool:0xf1f5ff,az:-.74,el:.24,ex:.85,fog:.0042,mist:[.002,.25],hzk:.85,glow:.7,expo:.96,con:1.16,tint:0xb4bd98,grass:0xb0ba88},
  // The morning after a night of rain: a shower still falls, and the sun breaks through low over the wet plough.
  rain:{n:'Rain',cl:[.5,.3],sun:0xffeed8,si:2.3,disc:0,amb:.66,cool:0xeef4ff,az:.22,el:.34,ex:1,fog:.0068,mist:[.003,.22],hzk:.8,hzh:.16,glow:.6,expo:.98,con:1.17,col:.9,tint:0xb5b49a,grass:0xa9ab84,rain:1},
  // September, six in the morning: a low clear sun that soon has to come through powder smoke.
  smoke:{n:'Gun smoke',cl:[.5,.2],sun:0xffd8ac,si:2.9,amb:.52,cool:0xeaf0ff,az:-.72,el:.25,ex:1.15,sat:.72,fog:.0048,mist:[.0035,.2],hzk:.86,hzt:0xfff8ee,hzh:.13,glow:1,expo:.8,con:1.13,tint:0xc6d6a2,grass:0xbcc78c},
  snow:{n:'Snow',sun:0xffe6c8,si:1.9,amb:.6,cool:0xe2ecff,az:.8,el:.34,ex:1.35,fog:.0052,mist:[.002,.3],hzk:.95,glow:.35,expo:.84,con:1.14,snow:1},
  // June, three in the afternoon, and hot: hard light from the west over dry hay, smoke of the burning town.
  june:{n:'Hot afternoon',cl:[.6,.3],sun:0xffe2b4,si:3.7,amb:.5,az:-.95,el:.44,ex:1.15,sat:1,fog:.003,mist:[.0012,.2],hzk:.82,hzh:.1,glow:.8,expo:.7,con:1.18,hic:0xfffaf0,tint:0xe6dca8,grass:0xdcd190},
  // A December afternoon: a cold low sun rakes the field and the breath of ten thousand men and their powder hangs over it.
  winter:{n:'Cold low sun',cl:[.45,.35],sun:0xffc07c,si:3,amb:.42,cool:0xdde6ff,az:.62,el:.2,ex:.95,sat:.95,fog:.0042,mist:[.003,.24],hzk:.86,hzh:.11,glow:1,expo:.84,con:1.17,shc:0xeef3ff,hic:0xfffaf0,tint:0xcfc4a0,grass:0xc4b88c,smoky:1},
  // The last half hour before sunrise: blue light, a pale glow in the east, fires.
  predawn:{n:'Before sunrise',sun:0xffb47c,si:1.5,disc:0,amb:.38,cool:0xe2e8ff,az:-.5,el:.16,ex:.55,sat:.85,fog:.0046,mist:[.003,.2],hzk:.8,hzh:.13,glow:.5,expo:1.05,con:1.2,shc:0xf0f4ff,hic:0xfff6ec,tint:0xb9b8a8,grass:0xa8a888,smoky:1},
  // Mist in a green valley as the sun comes over the hill.
  mist:{n:'Misty sunrise',cl:[.35,.4],sun:0xffcf96,si:2.9,amb:.44,cool:0xe6eeff,az:-.38,el:.2,ex:.8,sat:1,fog:.0046,mist:[.0055,.2],hzk:.9,hzt:0xfff3e2,hzh:.13,glow:1.05,expo:.84,con:1.17,tint:0xc4cba2,grass:0xb4c08a}
};
const TERRAINS = {plain:'Open plain',pass:'Coastal pass',hill:'Ridge',woods:'Between two woods',redoubt:'Earthwork fort',breeds:'Hilltop fort above a harbour',maryes:'Stone wall and sunken road',landwall:'City walls with a breach',valley:'Wooded valley by a bay'};
// Armies the player never fights for
const FOE_ONLY=['confed','scannon','longstreet'];
const KITS = {
  marine:{n:'Marine rifleman',s:'On foot. The one you daydream about.',mult:3,hp:100,arm:{melee:1,shot:1,ball:1},eye:1.7,
    p:{n:'M4 carbine',rpm:720,mag:30,res:270,dmg:1.6,spread:.007,pen:2,rel:1.7}, q:{n:'40 mm grenade',max:10,cd:1.95}, f:{n:'A-10 gun run',cd:38}},
  gunner:{n:'Machine gunner',s:'On foot, slower, far louder.',mult:2.4,hp:130,arm:{melee:.85,shot:.9,ball:1},eye:1.7,
    p:{n:'M240 machine gun',rpm:800,mag:200,res:600,dmg:2.2,spread:.014,pen:5,rel:6.7}, q:{n:'Carl Gustaf rocket',max:7,cd:4.84}, f:{n:'Mortar barrage',cd:34}},
  tank:{n:'M1 Abrams',s:'Seventy tons. They have spears.',mult:1.3,hp:100,arm:{melee:.012,shot:.02,ball:.2},
    p:{n:'.50 cal',rpm:560,mag:150,res:Infinity,dmg:4,spread:.01,pen:10,rel:3}, q:{n:'120 mm shell',max:Infinity,cd:2.6}, f:{n:'Canister shot',cd:11}},
  apache:{n:'AH-64 Apache',s:'Frankly unfair. Recommended.',mult:1,hp:100,arm:{melee:0,shot:.16,ball:.7},
    p:{n:'30 mm chain gun',rpm:600,mag:120,res:Infinity,dmg:4,spread:.012,pen:1,rel:3.2,boom:2.1}, q:{n:'Hydra rockets',max:Infinity,cd:2.2}, f:{n:'Hellfire salvo',cd:20}}
};
