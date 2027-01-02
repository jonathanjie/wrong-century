// Every battle is plain data. To contribute one, copy an entry and change it.
// allies and waves are lines of companies, all on the field from the first second:
//   u = unit (see units.js), n = men in the whole line, c = companies side by side, w = men per rank in each,
//   a = bearing in degrees as seen from the middle (0 = ahead, 180 = behind, 90 = your left), d = distance of the front rank in metres
//   (for allies it may be negative: behind you), x = moved sideways, gap = metres between men, space = metres between companies.
// waves only: t = second at which they set off, hold = stands its ground instead of advancing, ring = spread all the way around you,
//   msg = worth a warning when they set off. allies only: res = reserve, which steps in where the line breaks.
// Numbers are for the highest quality on a computer. Lower settings and phones field fewer men in the same order of battle.
const BATTLES = [
{ id:'thermopylae', name:'Thermopylae', year:'480 BC', place:'The Hot Gates, Greece', side:'the Greeks', foe:'the Persians',
  terrain:'pass', sky:'dawn', whip:.1, // Herodotus: the officers drove their men on with whips. They come on through worse losses before they break
  fact:'About 7,000 Greeks held a coastal pass against the army of Xerxes. On the third day a path through the mountains let the Persians in behind them, and the 300 Spartans and their allies died where they stood.',
  goal:'Hold the pass. Watch your back.',
  allies:[{u:'hoplite',n:280,c:2,w:17,d:7},{u:'hoplite',n:320,c:2,w:17,d:-12,res:1},{u:'hoplite',n:300,c:2,w:17,a:180,d:44}],
  waves:[{t:0,u:'persian',n:560,c:2,w:17,d:58},{t:8,u:'persian',n:560,c:2,w:17,d:86},{t:20,u:'parcher',n:280,c:2,w:17,d:114,msg:'Their arrows will blot out the sun'},
    {t:35,u:'persian',n:560,c:2,w:17,d:132},{t:75,u:'immortal',n:440,c:2,w:17,a:180,d:190,msg:'Betrayed! The Immortals are behind you'},
    {t:58,u:'persian',n:560,c:2,w:17,d:160},{t:95,u:'immortal',n:440,c:2,w:17,d:187},{t:125,u:'persian',n:420,c:2,w:17,d:210},{t:150,u:'immortal',n:360,c:2,w:17,d:232,msg:'The last of the Immortals'}],
  boss:{name:'Hydarnes',t:75,a:180,d:200,u:'pcommander'},
  barks:['“What is that noise?”','“He said our arrows would block the sun. He brought a bigger sun.”','“Molon labe. And also, whatever that is.”','“Somebody tell Xerxes. Not me.”'],
  win:['Xerxes cancels Greece','The Great King went home and told everyone the weather was bad. The 300 retired to Sparta, where they complained about the noise for forty years. Herodotus wrote it all down and nobody believed a word.'],
  lose:['The pass falls','Go tell the Spartans, stranger passing by, that the one with the strange helmet ran out of luck.'] },
{ id:'heraclea', name:'Heraclea', year:'280 BC', place:'Lucania, Italy', side:'the Romans', foe:'Epirus',
  terrain:'plain', sky:'noon',
  fact:'Rome met war elephants for the first time when King Pyrrhus brought about twenty of them to Italy. Roman horses bolted and the line broke. Pyrrhus won, at a price that gave us the phrase.',
  goal:'Drop the elephants before they reach the line.',
  allies:[{u:'legionary',n:1140,c:6,w:28,d:6},{u:'legionary',n:700,c:5,w:28,d:-15,res:1},{u:'legionary',n:320,c:3,w:28,d:-34,res:1}],
  waves:[{t:0,u:'phalangite',n:1440,c:6,w:30,d:70},{t:29,u:'elephant',n:10,w:10,d:100,msg:'The ground is shaking. Elephants'},
    {t:52,u:'cavalry',n:180,c:3,w:17,a:62,d:145,msg:'Cavalry on your left'},{t:78,u:'phalangite',n:1080,c:5,w:30,d:112},{t:98,u:'cavalry',n:180,c:3,w:17,a:-62,d:145,msg:'And on your right'},
    {t:143,u:'elephant',n:10,w:10,a:-20,d:150,msg:'The rest of the herd'},{t:162,u:'phalangite',n:720,c:4,w:30,d:160}],
  boss:{name:'King Pyrrhus',t:162,a:0,d:170,u:'pcommander'},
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
  boss:{name:'Hannibal',t:104,a:0,d:110,u:'pcommander'},
  barks:['“We have them surrounded.” “Do we?”','“Hannibal says hold. Hannibal is also running.”','“Jupiter has chosen a side and he has poor manners.”'],
  win:['Hannibal reconsiders','Military academies now teach Cannae as the classic example of surrounding the wrong man. Rome named a month after you. Nobody can pronounce it.'],
  lose:['The ring closes','Hannibal got his masterpiece, with one extra helmet in the trophy pile that no scholar has ever been able to explain.'] },
{ id:'hastings', name:'Hastings', year:'1066', place:'Senlac Hill, England', side:'the English', foe:'the Normans',
  terrain:'hill', sky:'overcast',
  fact:'King Harold’s shield wall held a ridge for most of a day, after a forced march from another battle in the north. The Normans feigned retreat, drew men off the hill, and Harold fell. England changed languages.',
  goal:'Keep the shield wall on the hill alive.',
  allies:[{u:'huscarl',n:1260,c:6,w:30,d:-6},{u:'huscarl',n:600,c:4,w:28,d:-26,res:1}],
  waves:[{t:0,u:'narcher',n:360,c:5,w:30,d:62},{t:13,u:'norman',n:1320,c:6,w:32,d:78},{t:58,u:'knight',n:220,c:4,w:15,a:64,d:150,msg:'Norman knights'},
    {t:104,u:'norman',n:960,c:5,w:32,d:106},{t:124,u:'knight',n:220,c:4,w:15,a:-64,d:150},{t:169,u:'norman',n:600,c:4,w:30,d:134},{t:202,u:'knight',n:180,c:3,w:17,d:165,msg:'William commits everything'}],
  boss:{name:'Duke William',t:202,a:0,d:175,u:'ncommander'},
  barks:['“Mon Dieu.” “You can keep the word.”','“Harold, mind your eye.” “Why?”','“Is it a dragon?” “It has an exhaust.”'],
  win:['England keeps its spelling','Harold died in bed at 81, both eyes intact. English never picked up ten thousand French words, so this page is being shown to you in a wordbook that got out of hand.'],
  lose:['William conquers','The tapestry has a strange figure near the end, in green, holding what scholars insist is a crossbow.'] },
{ id:'agincourt', name:'Agincourt', year:'1415', place:'Artois, France', side:'the French', foe:'the English',
  terrain:'woods', sky:'rain',
  fact:'A tired, hungry and outnumbered English army stood between two woods behind sharpened stakes. French men-at-arms waded through deep mud into volley after volley of longbow arrows.',
  goal:'Get the French across the mud. Silence the longbows.',
  allies:[{u:'manatarms',n:860,c:4,w:18,d:2},{u:'manatarms',n:860,c:4,w:18,d:-24},{u:'manatarms',n:780,c:4,w:18,d:-50}], advance:1, stakes:1,
  waves:[{t:0,u:'longbow',n:400,c:2,w:11,x:34,d:84,hold:1},{t:0,u:'longbow',n:400,c:2,w:11,x:-34,d:84,hold:1},{t:0,u:'english',n:400,c:2,w:10,d:82,hold:1},
    {t:58,u:'english',n:600,c:3,w:26,d:112,msg:'Henry sends in his reserve'},{t:104,u:'longbow',n:310,c:2,w:30,d:130,msg:'The archers pick up their axes'},{t:143,u:'english',n:500,c:3,w:26,d:150}],
  boss:{name:'Henry V',t:58,a:0,d:125,u:'ncommander'},
  barks:['“Once more unto the— no. No, not once more.”','“Loose!” “At what?” “At all of it!”','“We few, we happy few, we considerably fewer.”'],
  win:['Shakespeare loses a play','No St Crispin’s Day speech. Shakespeare wrote a third part about Falstaff instead and it is honestly better. Calais was returned with an apology and a cheese.'],
  lose:['Stuck in the mud','The English went home with a famous victory and one waterproof boot of unknown origin.'] },
{ id:'borodino', name:'Borodino', year:'1812', place:'West of Moscow, Russia', side:'the Russians', foe:'Napoleon’s army',
  terrain:'redoubt', sky:'smoke',
  fact:'About 250,000 men and over a thousand guns met on the road to Moscow. Some 70,000 were killed or wounded in a single day. The French took the great redoubt, then a burned and empty Moscow, then the long way home.',
  goal:'Hold the redoubt. Take out the guns.',
  allies:[{u:'russian',n:1440,c:6,w:34,d:6},{u:'russian',n:780,c:4,w:32,d:-30,res:1}],
  waves:[{t:0,u:'cannon',n:10,d:150,w:10,hold:1,gap:11},{t:0,u:'french',n:1200,c:6,w:32,d:80},{t:46,u:'french',n:430,c:3,w:26,a:70,d:150,msg:'A column on the left'},
    {t:78,u:'cuirassier',n:180,c:3,w:17,a:-70,d:155,msg:'Cuirassiers'},{t:98,u:'french',n:770,c:4,w:30,d:108},{t:130,u:'french',n:360,c:2,w:26,a:-40,d:185},{t:169,u:'guard',n:580,c:4,w:26,d:180,msg:'He has sent in the Imperial Guard'}],
  boss:{name:'Napoleon',t:169,a:0,d:190,u:'fcommander'},
  barks:['“Sire, the Russians have a… a very angry bird.”','“Never interrupt your enemy when he has one of those.”','“Form square!” “Against what side?” “Up!”'],
  win:['Moscow does not burn','Napoleon took up gardening. Tolstoy’s novel came out at 140 pages and was called Peace. Tchaikovsky wrote the overture anyway, but with real cannon replaced by something louder.'],
  lose:['The redoubt is taken','Napoleon reached Moscow on schedule. Winter also arrived on schedule.'] }
];
// The hour and the weather. A battle may change any of these for itself: light:{el:.4,fog:.01}.
//   az, el = where the sun stands (radians; az 0 is straight ahead of you, el is its height), sun, si = its colour and strength, disc = how much of it shows,
//   amb, cool = strength and tint of the light from the whole sky, ex, sat = brightness and colour of the sky picture (pic: use another sky's picture),
//   fog = haze per metre, mist = [what lies low in hollows, 1/its depth], hzk, hzt, hzh = haze brightness, tint and how far up the sky it climbs, glow = how it lights up round the sun,
//   expo, con, col = film: exposure, contrast, colour; shc, hic = tint of its shadows and of its bright parts.
const SKIES = {
  // Early morning. The sun has just cleared the sea and shines along the pass through the dust of two armies.
  dawn:{n:'Dawn',sun:0xffc48a,si:3.3,amb:.44,cool:0xe4ecff,az:.66,el:.25,ex:1.15,sat:1.05,fog:.0042,mist:[.0022,.3],hzt:0xfff0dc,hzh:.1,glow:1.15,expo:.78,con:1.14,shc:0xf2f6ff,hic:0xfffaf0,tint:0xd8ccb0,grass:0xd9cf9a},
  // Midday in summer, clear after the night, with fair-weather cloud.
  noon:{n:'Clear noon',sun:0xfff0da,si:3.7,amb:.54,az:2.15,el:.92,ex:1.5,sat:1,fog:.0026,hzk:.8,hzh:.09,glow:.5,expo:.72,con:1.16,tint:0xe6e2b8,grass:0xd6d79c},
  // August in Apulia: a hard white sun, and the wind that blew dust in the Romans' faces.
  dust:{n:'Dust wind',pic:'noon',sun:0xfff4e2,si:3.9,amb:.56,cool:0xfff6ea,az:-.85,el:.98,ex:1.75,sat:.42,fog:.0042,mist:[.0045,.16],hzk:.92,hzt:0xffeccd,hzh:.17,glow:.45,expo:.6,con:1.2,col:.9,tint:0xe0d09c,grass:0xe0cd8c},
  // October, grey, with a pale sun low in the south behind thin cloud.
  overcast:{n:'Overcast',sun:0xfff2dc,si:1.3,disc:.06,amb:.86,cool:0xf1f5ff,az:.9,el:.5,ex:1.15,fog:.0042,mist:[.0012,.3],hzk:.85,glow:.14,expo:.92,con:1.16,tint:0xb4bd98,grass:0xb0ba88},
  // The morning after a night of rain, and more of it falling.
  rain:{n:'Rain',sun:0xe6ecf2,si:.6,disc:0,amb:1.05,cool:0xeef4ff,az:.5,el:.55,ex:1.2,fog:.0068,mist:[.003,.22],hzk:.8,hzh:.16,glow:.06,expo:1,con:1.12,col:.88,tint:0xb5b49a,grass:0xa9ab84,rain:1},
  // September, six in the morning: a low clear sun that soon has to come through powder smoke.
  smoke:{n:'Gun smoke',sun:0xffcf98,si:2.9,amb:.48,cool:0xf2f0ff,az:-.72,el:.25,ex:1.15,sat:.72,fog:.0048,mist:[.0035,.2],hzk:.86,hzt:0xfff2e0,hzh:.13,glow:1,expo:.8,con:1.13,tint:0xd6d6ae,grass:0xc9c795},
  snow:{n:'Snow',sun:0xffe6c8,si:1.9,amb:.6,cool:0xe2ecff,az:.8,el:.34,ex:1.35,fog:.0052,mist:[.002,.3],hzk:.95,glow:.35,expo:.84,con:1.14,snow:1}
};
const TERRAINS = {plain:'Open plain',pass:'Coastal pass',hill:'Ridge',woods:'Between two woods',redoubt:'Earthwork fort'};
const KITS = {
  marine:{n:'Marine rifleman',s:'On foot. The one you daydream about.',mult:3,hp:100,arm:{melee:1,shot:1,ball:1},eye:1.7,
    p:{n:'M4 carbine',rpm:720,mag:30,res:270,dmg:1.6,spread:.007,pen:2,rel:1.7}, q:{n:'40 mm grenade',max:10,cd:1.95}, f:{n:'A-10 gun run',cd:38}},
  gunner:{n:'Machine gunner',s:'On foot, slower, far louder.',mult:2.4,hp:130,arm:{melee:.85,shot:.9,ball:1},eye:1.7,
    p:{n:'M240 machine gun',rpm:800,mag:100,res:600,dmg:2.2,spread:.014,pen:4,rel:3.4}, q:{n:'Carl Gustaf rocket',max:7,cd:2.4}, f:{n:'Mortar barrage',cd:34}},
  tank:{n:'M1 Abrams',s:'Seventy tons. They have spears.',mult:1.3,hp:100,arm:{melee:.012,shot:.02,ball:.2},
    p:{n:'.50 cal',rpm:560,mag:150,res:Infinity,dmg:4,spread:.01,pen:5,rel:3}, q:{n:'120 mm shell',max:Infinity,cd:2.6}, f:{n:'Canister shot',cd:11}},
  apache:{n:'AH-64 Apache',s:'Frankly unfair. Recommended.',mult:1,hp:100,arm:{melee:0,shot:.16,ball:.7},
    p:{n:'30 mm chain gun',rpm:600,mag:120,res:Infinity,dmg:4,spread:.012,pen:1,rel:3.2,boom:2.1}, q:{n:'Hydra rockets',max:Infinity,cd:2.2}, f:{n:'Hellfire salvo',cd:20}}
};
