// Missions: one main goal, a small load, no refills. Plain data like battles.js. A mission with `posts` is played by night and unseen (stealth.js);
// one with `field` is played by day in a battle (field.js): cloak, helmet or powder names the play, and its numbers are explained beside them.
// What all missions share, the grade included, is in sortie.js. The list below is for the night; kits, odds, load, hold, start, goals and battle are the same by day,
// where a goal may also have keep (the person who must still live), line (the share of your line that must stand) and did (what the result page says about it),
// wide = how much farther than in a battle they make you out, nerve = [yours, theirs] the share of an army's spirit at which it breaks.
// To add one, copy an entry: `of` names the battle it belongs to, `battle` is an ordinary battle (waves wait until the alarm),
// and the rest says where you start, who is about, what there is to do and what each deed changes in the fighting that follows.
//
// kits      who may go (kit ids); odds = the line under the battle's name
// load      what each of them carries, and there is no more: {mag, res rounds, q grenades or rockets, f smoke, stones, charges, loud, wake seconds from his first shot to the alarm, say his line on the loadout page}
// battle    steady:1 = the attacks keep to their times, however soon the last one broke
// hold      seconds they keep attacking once the main goal is done, by dawn or by night; tempo = how close their attacks follow on each other
// start     x, z, yaw where you stand, exit = {x,z,r} where you must get back to
// posts     sentries [x, z, facing in degrees (180 = towards the city), unit]
// rounds    patrols {u, n men, way:[[x,z,seconds to wait],...], loop}; a route is walked to and fro unless loop is set
// idle      men who sit or sleep: [x, z, facing, 'sit' | 'sleep', unit]
// crew      men who serve the gun: [x, z, facing, unit]; officer = {u,x,z,a,name}
// horns     where the alarm can be raised [x,z]; whoever gets there wakes the camp
// goals     {id, n its name on the result page, main, x, z, r, by:'charge' | 'act' | 'kill'}; `then` lists what it does to the battle
// then      waves:[i..] those attacks never come; nerve = taken off the enemy's courage; guns:1 = the great gun stays silent; boss:1 = no commander

/* ---------- people met only in the camp at night ---------- */
// Everybody else comes from troops.js. These are marked as one of a kind, so the battle builder does not offer them.
{ const{KIT,RACK,tube,S}=GEAR.tools,add=(k,base,u,s,kit,disc)=>{ UNITS[k]={atk:.3,def:.05,...u,boss:1,s:{...UNITS[base].s,shield:undefined,gun:undefined,...s}}; KIT[k]={...KIT[base],shield:undefined,...kit}; DISC[k]=disc; DYE[k]=DYE[base]; signOn(k); };
  // a stick with tarred rope round its head; the flame itself is drawn by night.js
  RACK.torch=(b,x)=>{ const A=q=>[x,1.1+.9553*q,.3+.2955*q],n=b.q>1?8:b.q?5:3; tube(b,[A(-.12),A(.48)],.017,{part:3,col:0x8a6c48,m:12,tile:S.wood,n}); tube(b,[A(.46),A(.52),A(.6)],t=>.036-.008*t,{part:3,col:0x1a120c,m:12,tile:S.linen,n}); };
  add('lampman','azab',{n:'Watchman with a torch',disc:.5},{weapon:'torch',gun:'torch'},{},.5);
  add('gunner15','azab',{n:'Gun crew',atk:.2,def:0},{weapon:'none',gun:'none',body:0xb59a6a,sleeve:0xb59a6a,skirt:0x6b5535},{},.35);
  add('captain','mehmed',{n:'Pasha on foot',atk:.5,def:.3},{body:0x1f5f55,sleeve:0x1f5f55,skirt:0x1f5f55,legs:0xe8e1d0,flag:undefined,weapon:'sword',gun:'kilij'},{back:undefined},.9);
  { const m=UNITS.mehmed; UNITS.karadja={...m,n:'Karadja Pasha',alt:undefined,horse:0xefe9dd,cloth:0x1f5f55,s:{...m.s,body:0x1f5f55,sleeve:0x1f5f55,skirt:0x1f5f55}}; KIT.karadja={...KIT.mehmed}; DISC.karadja=.95; signOn('karadja'); } }

// The morning after: the sun comes up behind the city.
SKIES.dawn1453={...SKIES.dawn,own:1,pic:'dawn',az:-2.62,el:.27,amb:.95,cool:0xfff0dc,con:1.06}; PAL.dawn1453=PAL.dawn;

const MISSIONS=[
{ of:'constantinople', kits:['marine','gunner','sniper'], odds:'Alone, against a sleeping camp',
  load:{ marine:{mag:30,res:60,q:2,stones:5,charges:2,say:'Suppressed rifle, two charges, and a knife. This one was made for you.'},
    gunner:{mag:200,res:200,q:3,charges:1,loud:1,wake:30,say:'You cannot do this quietly. One rocket for the gun, half a minute until they have their boots on, and a long way home.'},
    sniper:{mag:5,res:15,f:2,stones:5,charges:2,say:'You see them first, but the charge still has to be carried there. Then twenty rounds for the morning.'} },
  hold:{dawn:150,fight:180}, tempo:{dawn:.4,fight:.35},
  start:{x:-18.6,z:-16.6,yaw:.35}, exit:{x:-14,z:7.5,r:4.5},
  posts:[[-41,91,180,'azab'],[-47.5,92,170,'azab'],[11,91.4,180,'azab'],[2.2,93.4,140,'azab'],[44,91.5,180,'azab'],[-30,115.8,180,'janissary'],[-21,116,180,'janissary'],[43,122.6,180,'janissary'],[-56,112.5,160,'azab'],[64,101.5,170,'azab'],[0,131,0,'azab']],
  rounds:[{u:['lampman','azab'],way:[[-46,81.5,4],[-22,80.5,2],[-4,80,5],[14,80.5,2],[40,81,6]]},
    {u:['lampman'],way:[[-52,98,3],[-28,98,1],[-6,97.6,4],[-4.6,105.6,4],[-20,104,2],[-34,112,1]],loop:1},
    {u:['lampman','azab'],way:[[28,104,3],[46,99,3],[56,116,4],[36,119,2],[26,113,0]],loop:1},
    {u:['azab'],way:[[-36,58,7],[-12,66,3],[12,60,6],[30,69,4]]}],
  crew:[[9.5,104.6,-120,'gunner15'],[2.6,97.6,80,'gunner15'],[8.9,98.4,-90,'gunner15'],[4,107.2,10,'gunner15'],[11.2,107.9,215,'gunner15',1],[13.6,107.6,160,'gunner15',1]],
  officer:{u:'captain',x:43,z:126.4,a:200,name:'Karadja Pasha'},
  idle:[[-33.2,104.2,60,'sit','azab'],[-35.9,106.9,150,'sit','azab'],[-33,107.9,-60,'sleep','azab'],[-37.8,104.4,30,'sleep','azab'],[-43,109,100,'sleep','janbow'],[-46.5,106,20,'sleep','janbow'],[-10.5,110.4,90,'sleep','azab'],[-12.6,112,70,'sleep','azab'],
    [-13.4,106.4,200,'sit','janissary'],[24.6,109.2,200,'sit','azab'],[26.8,106.6,-40,'sit','azab'],[28.8,109.8,-110,'sit','janbow'],[22,112,120,'sleep','janbow'],[31.6,112.4,60,'sleep','azab'],[33.6,107.6,10,'sleep','azab'],[20,119,30,'sleep','janissary'],[14,122,80,'sleep','janissary'],
    [3.5,120.6,180,'sit','janissary'],[6.2,118.6,-90,'sit','janissary'],[8,122,45,'sleep','janissary'],[-68,104.5,40,'sleep','azab'],[-71.5,107,110,'sit','azab'],[66.6,118,20,'sleep','azab'],[71,113,100,'sleep','azab'],[69,122,70,'sit','azab']],
  horses:13, horns:[[16,113],[-38,109],[37,113]],
  goals:[{id:'gun',n:'The great gun',main:1,x:6,z:98,r:5,by:'charge',then:{guns:1,nerve:.16}},
    {id:'powder',n:'Their powder',x:-26,z:121,r:4.5,by:'charge',then:{guns:1,nerve:.12}},
    {id:'horses',n:'Their horses',x:-62,z:124,r:6.5,by:'act',take:1.8,then:{waves:[3,7]}},
    {id:'pasha',n:'Their commander',x:43,z:126.4,r:2,by:'kill',then:{boss:1,nerve:.14}},
    {id:'ladders',n:'Their ladders',x:58,z:107,r:4.6,by:'act',take:1.5,then:{waves:[6]}}],
  // the night of 28 to 29 May 1453, in the sector of the gate of Saint Romanus
  battle:{ id:'constantinople.night', name:'Constantinople', year:'1453', place:'The gate of Saint Romanus, the night of 28 May', side:'the defenders', foe:'the army of Mehmed II',
    terrain:'mesoteichion', sky:'night', custom:1,
    fact:'For seven weeks a bronze gun more than eight metres long, cast by the founder Orban, threw stone balls of about half a ton at walls a thousand years old. Each night the defenders slipped out to clear the moat and filled the breach with earth, barrels and hides. Some 8,000 men held the city against perhaps ten times that number.',
    goal:'Leave by the postern, cross the moat and silence the great gun before the assault at dawn. Then come back, if you can.',
    allies:[{u:'genoese',n:90,w:24},{u:'byzantine',n:160,w:26},{u:'crossbow',n:40,w:20,d:-14}],
    // where they stand at dawn: between their own lines and the moat. At night they come from behind the tents (stealth.js). The men with torches go first: in the dark they are what you see of an army
    waves:[{t:9,u:'lampman',n:14,a:2,d:58,w:14,gap:5},{t:9,u:'azab',n:330,a:2,d:62,w:30},{t:26,u:'janbow',n:90,a:-6,d:72,w:26},{t:48,u:'sipahi',n:40,a:-24,d:78,w:12},{t:60,u:'lampman',n:12,a:6,d:84,w:12,gap:5},{t:60,u:'anatolian',n:330,a:6,d:86,w:30},{t:92,u:'janissary',n:220,a:-4,d:98,w:28},{t:112,u:'sipahi',n:32,a:24,d:86,w:12},{t:120,u:'lampman',n:12,a:3,d:110,w:12,gap:5},{t:120,u:'janissary',n:280,a:3,d:112,w:30}],
    boss:{name:'Karadja Pasha',t:120,a:3,d:120,u:'karadja'}, barks:[],
    win:['The gun that stopped','In the morning the breach was still a breach, and nobody came through it. Orban’s invoice remains unpaid.'],
    lose:['The wall is open','On 29 May 1453 the city fell, as it did the first time. Mehmed entered at noon and, by most accounts, was sorry to see what was left of it.'],
    camp:{
      tents:[...[[-33,113,2.8],[-41,113,3.2],[-46,103,1.9],[-28,106.5,3.9]].map(t=>({x:t[0],z:t[1],ry:t[2],k:'bell'})),{x:-53,z:105,ry:2.2,k:'ridge'},{x:-17,z:109,ry:2.5},{x:-9,z:114,ry:3.1,k:'ridge'},{x:-15,z:116,ry:2.7},
        {x:22,z:105,ry:1.2,k:'ridge'},{x:31,z:104,ry:3.6},{x:35,z:111,ry:4.2,k:'ridge'},{x:27,z:115.5,ry:3.3},{x:19.5,z:115.5,ry:3.1},{x:9,z:116,ry:3,k:'ridge'},{x:0,z:117,ry:2.9},{x:12,z:126,ry:3.2},{x:4,z:127,ry:3,k:'ridge'},{x:-9,z:126,ry:2.8},
        {x:43,z:128.5,ry:3.14,k:'pavilion',c:0xc9a23c,c2:0x9c241f},{x:31,z:125,ry:2.6,c:0xd9d0bb},{x:54,z:127,ry:3.7,c:0xd9d0bb},{x:-71,z:112,ry:1.6},{x:-76,z:104,ry:2,k:'ridge'},{x:-68,z:100,ry:2.6},{x:70,z:117.5,ry:4},{x:75,z:109,ry:4.2,k:'ridge'},{x:67,z:126,ry:3.8},
        // the rest of the army, farther than anyone needs to walk
        ...Array.from({length:34},(_,i)=>({x:-98+(i*37%197),z:139+(i*13%5)*7.5+(i%3),ry:3+(i%5)*.15-.3,k:i%4===1?'ridge':'bell'}))],
      banners:[[36.5,121.4,0x9c241f,0xf0e8d6,.5,6],[49.5,121.6,0x1f5f55,0xf0e8d6,.9,5.4],[-37,98.5,0x9c241f,0xf0e8d6],[15.5,104,0xd6a63a,0x9c241f,.4],[-18,100.5,0x1f5f55,0xf0e8d6,.7],[54,98,0x9c241f,0xf0e8d6,.3]],
      horns:[[16,113],[-38,109],[37,113]],
      // k: fire = on the ground, iron = in a basket on legs, post = a torch on a pole; i = how bright, s = size of the flame
      fires:[{k:'fire',x:-34.6,z:105.6,i:1,s:.8},{k:'fire',x:26.8,z:108.6,i:1,s:.85},{k:'fire',x:4.9,z:121.2,i:.9,s:.75},{k:'fire',x:-70,z:105.6,i:.7,s:.65},{k:'fire',x:69.6,z:120.6,i:.7,s:.65},{k:'fire',x:-12,z:107.6,i:.5,s:.5},
        {k:'iron',x:12.4,z:106,i:.9,s:.55,lift:1.05},{k:'iron',x:38.6,z:122.4,i:.85,s:.5,lift:1.05},{k:'iron',x:47.4,z:122.4,i:.85,s:.5,lift:1.05},{k:'post',x:-34,z:121,i:.6,s:.34,lift:2.1},{k:'post',x:-36.6,z:91.4,i:.6,s:.34,lift:2},{k:'post',x:53.4,z:100.4,i:.6,s:.34,lift:2.1},{k:'post',x:-55,z:115.4,i:.5,s:.32,lift:2},{k:'post',x:-17.6,z:-18.2,i:.35,s:.26,lift:2.1},{k:'iron',x:9,z:2.6,i:.6,s:.45,lift:1.05},{k:'iron',x:-7,z:3.4,i:.55,s:.45,lift:1.05},
        ...Array.from({length:22},(_,i)=>({k:'far',x:-94+(i*43%189),z:143+(i*17%4)*9,i:.55,s:.8}))]},
    },
  // the words for the page afterwards, by how the night went
  ends:{ dawn:{win:['The gun that stopped','At first light the army came, looked for its great gun, and came on with rather less enthusiasm. The breach held. The Venetian fleet arrived in June, and for once somebody was early.'], why:'You were back before the cocks.'},
    fight:{win:['A noisy night','It was meant to be quiet. The whole camp came to see what the matter was, and then went home again, further than it had planned.']},
    spared:{win:['They went, the gun stayed','The assault broke against the barrels and the hides. Orban’s gun was still standing in the morning, hooped with iron and cracked along its length, and no one left cared to light it.']},
    lose:{why:'You did not come back from the lines.'}} }];

/* ---------- people of the missions by day ---------- */
// Each is somebody's likeness with a few things changed; `spare` keeps them out of the battle builder.
{ const{KIT}=GEAR.tools,like=(k,base,n,u,s,kit)=>{ UNITS[k]={...UNITS[base],of:undefined,alt:undefined,boss:undefined,spare:1,n,...u,s:{...UNITS[base].s,...s}}; KIT[k]={...KIT[base],...kit}; DISC[k]=DISC[base]; DYE[k]=0; signOn(k); };
  // Pyrrhus and his friends. The cloak and the horned helmet are on another man; the king is dressed like the rest.
  like('megacles','pyrrhus','Megacles, in the king’s cloak',{hp:2,horse:0xefe9dd,cloth:0x8a1f74},{flag:undefined,hc:0xf0c648,body:0xe0b040,skirt:0x8a1f74,sleeve:0x8a1f74,cape:0x8a1f74},{});
  like('hetairos','pyrrhus','A companion of the king',{hp:1.5,horse:0x4a3020,cloth:0x6f6552},{flag:undefined,cape:0x8a7f68,skirt:0xd8d0ba,hc:BRONZE,crest:undefined},{helm:'boeot',crest:undefined,armour:'linen'});
  like('pyrrhus_bare','pyrrhus','Pyrrhus with his face uncovered',{hp:1.5,horse:0x4a3020,cloth:0x6f6552},{flag:undefined,cape:0x8a7f68,skirt:0xd8d0ba,helm:0,hairc:0x6a4424,crest:undefined},{helm:'hair',crest:undefined,armour:'linen'});
  like('herald','cavalry','A messenger',{hp:1.5,horse:0xd9cdb8},{skirt:0xb8452e,body:0xe8dcc0},{});
  // Hastings. The duke is dressed like the knights round him, and is another man as soon as he bares his head.
  like('chevalier','knight','A knight of the duke’s household',{hp:1.5},{},{});
  like('odo','william','Bishop Odo with his club',{hp:2,horse:0x6a4a32,cloth:0x8a6a3a},{flag:undefined,cape:undefined,hc:STEEL},{});
  like('gonfanon','knight','The papal banner',{hp:1.5,horse:0xe4dccb},{flag:0xf3efe4},{});
  like('duke_bare','william','William with his face uncovered',{hp:1.5},{flag:undefined,helm:0,hairc:0x7a3f1e},{helm:'hair',coif:0});
  like('hunter','knight','One of the four who rode for Harold',{hp:2,horse:0x1d1714,cloth:0x9c241f},{sc:0x9c241f},{});
  like('harold','huscarl','King Harold',{hp:4},{body:0xd6a63a,cape:0x8f2d22,weapon:'sword',gun:undefined},{});
  like('dragon','huscarl','The dragon of Wessex',{hp:3},{flag:0xd6a63a},{});
  // Bunker Hill. Joseph Warren came in the clothes he had for the day, and asked where the fighting would be hottest.
  like('warren','colonist','Dr Joseph Warren',{hp:3},{body:0xa9c0d8,sleeve:0xa9c0d8,skirt:0xa9c0d8,legs:0xefe9da,helm:0,hairc:0xd9c9a0},{helm:'hair',add:['cuffs']});
  like('signaller','cavalry','The elephants’ signaller',{hp:1.5,horse:0x1d1714},{skirt:0xd6a63a,body:0xd6a63a,flag:0xd6a63a},{}); }

MISSIONS.push(
{ of:'heraclea', field:'cloak', kits:['marine','gunner','sniper'], odds:'The man in the purple cloak is not the king',
  load:{ marine:{mag:30,res:30,q:2,say:'Two magazines and a suppressor. Walk out between the armies, lie down, and look before you shoot.'},
    gunner:{mag:100,res:0,q:2,loud:1,say:'One belt. They will all look up at the first round, so the first burst has to be the right one.'},
    sniper:{mag:5,res:7,f:2,say:'Twelve rounds, and only one man out there worth one of them. Yours, if you have the patience.'} },
  start:{x:0,z:13,yaw:0}, wide:1.6, nerve:[.34,.3], clock:160, hold:45, know:8.5,
  // z the line they ride along, stops along x, v pace, wait seconds at each stop, friends besides the man in the cloak;
  // away and dismay = seconds they stay out of sight after a wrong shot, or after the cloak has fallen; cost = how much sooner the assault then comes
  ride:{z:92,stops:[-34,-12,11,33],v:4,wait:12,friends:8,away:30,dismay:34,cost:40}, herd:{x:-56,z:108},
  goals:[{id:'king',n:'King Pyrrhus',main:1},{id:'spare',n:'Megacles, who wore the cloak, spared',keep:'cloak',did:'Megacles gave the cloak back'},{id:'herd',n:'The elephants sent home',did:'the elephants went home unused'},{id:'line',n:'The Roman line held',line:.7,did:'the line held'}],
  ends:{ win:['The other man','The best-dressed man on the field rode home and was asked about it for years. The phrase “Pyrrhic victory” never came up.'],
    other:['They went, he lives','Epirus went home with its king, who had been somewhere else the whole time.'] },
  battle:{ id:'heraclea.cloak', name:'Heraclea', year:'280 BC', place:'Lucania, Italy', side:'the Romans', foe:'Epirus', terrain:'plain', sky:'noon', custom:1,
    fact:'A Frentanian horseman named Oplax had picked out Pyrrhus by his splendid armour and nearly killed him. So the king gave his cloak and armour to a friend, Megacles, and rode among his companions. Megacles was struck down, and both armies took him for the king until Pyrrhus rode along his line with his face uncovered.',
    goal:'Find the king before the phalanx moves. Everybody looks at the cloak; watch who the messengers ride to, and whose side two men never leave.',
    allies:[{u:'legionary',n:260,c:4,w:24,d:5},{u:'legionary',n:160,c:3,w:22,d:-15,res:1}],
    waves:[{t:160,u:'phalangite',n:440,c:4,w:26,d:106},{t:172,u:'elephant',n:7,w:7,a:-27,d:128,msg:'1'},{t:200,u:'phalangite',n:260,c:3,w:24,d:134},{t:214,u:'cavalry',n:70,c:2,w:14,a:40,d:140}],
    barks:[], win:['The other man',''], lose:['Trampled','Pyrrhus won, and counted how many of his friends that had taken. The sentence he is remembered for was only one battle away.'] } });
MISSIONS.push(
{ of:'hastings', field:'helmet', kits:['marine','gunner','sniper'], odds:'One man under a helmet, for ten seconds',
  load:{ marine:{mag:30,res:30,q:2,say:'Sixty rounds and a hill. When the duke shows his face he comes closer than is good for him. Be in front by then.'},
    gunner:{mag:100,res:100,q:2,loud:1,say:'Two belts. Spend one on the wall’s behalf and there will be rumours soon enough; keep the other for the answer.'},
    sniper:{mag:5,res:11,f:2,say:'Sixteen rounds. His banner, his friends, his right wing: anything that goes wrong down there makes them wonder where he is.'} },
  start:{x:0,z:-3,yaw:0}, wide:1.3, nerve:[.32,.11], hold:45, friends:7,
  // rumour: how much of it each thing is worth (1 = all believe it): a second of waiting, a company that runs, the banner, one of his friends; again = what is left of it after he has shown himself; from = nobody believes it sooner than that
  // breton = when their left runs of its own accord, as it did; show = where he rides with his face bare, for how long and how fast; hunt = the four who go for Harold
  rest:{x:4,z:108}, rumour:{from:45,time:.0028,rout:.09,banner:.28,friend:.09,again:.25}, breton:112, show:{x:20,z:66,t:11,v:3.6}, harold:{x:-2,z:-31}, hunt:{t:150,v:8.4,way:[[96,74],[92,24],[84,-24],[48,-36]]},
  goals:[{id:'duke',n:'Duke William',main:1},{id:'banner',n:'The papal banner',did:'the banner went down'},{id:'harold',n:'Harold alive',keep:'harold',did:'Harold kept both eyes'},{id:'line',n:'The shield wall held',line:.6,did:'the wall held'}],
  ends:{ win:['He lifted his helmet','It was the right thing to do and it had worked the first time. England kept its king, its spelling and its weather.'],
    other:['They went home over the water','The wall outlasted them. Nobody ever settled whether the duke had been killed in the morning.'] },
  battle:{ id:'hastings.helmet', name:'Hastings', year:'1066', place:'Senlac Hill, England', side:'the English', foe:'the Normans', terrain:'hill', sky:'overcast', custom:1,
    fact:'In the morning part of the Norman army turned and ran, and the word went round that Duke William was dead. He rode among them, pushed back his helmet so that they could see his face, and shouted that he was alive and would win with God’s help. The Bayeux Tapestry shows the moment, with a knight beside him pointing.',
    goal:'Make them doubt that he lives, or wait until they do. Then he must show his face. Find it, and keep the wall standing.',
    allies:[{u:'huscarl',n:330,c:4,w:28,d:-6},{u:'huscarl',n:150,c:3,w:22,d:-22,res:1}],
    waves:[{t:0,u:'narcher',n:80,c:2,w:24,d:60},{t:12,u:'norman',n:300,c:4,w:26,d:78},{t:72,u:'knight',n:50,c:2,w:12,a:34,d:128},{t:96,u:'norman',n:240,c:3,w:26,d:122},{t:190,u:'norman',n:240,c:3,w:24,d:134},{t:205,u:'knight',n:60,c:2,w:14,a:-30,d:138}],
    barks:[], win:['He lifted his helmet',''], lose:['William conquers','He pushed his helmet back, they saw his face, and that was England. The Tapestry shows it with some satisfaction.'] } },
{ of:'bunkerhill', field:'powder', kits:['marine','gunner','sniper'], odds:'Fifteen rounds a man, and they are coming three times',
  load:{ marine:{mag:30,res:60,q:3,say:'Ninety rounds. The men with the gorgets walk in front. Let them come close, and step back from the wall when they come over it.'},
    gunner:{mag:200,res:100,q:2,loud:1,say:'This is your day. A belt and a half behind a wall of earth, three assaults, and then somebody has to go last.'},
    sniper:{mag:5,res:15,f:2,say:'Twenty rounds. Officers first, then the guns on the slope. When the first redcoat reaches the wall, be at the back.'} },
  start:{x:3,z:10.5,yaw:0}, wide:1, nerve:[.14,.2], hold:0,
  // second and third = the number of the first attack that belongs to the second and the third assault; shots = all the powder there is; fireAt = nobody fires farther than that
  // officers = how many must fall; scare = what each costs his company; save = share of the men who must come away; leave = seconds they have for it; cover = those right of x go later; hill = [x, x, z] how far you may stray before they go: twelve seconds beyond it and you have left them
  second:3, third:5, shots:640, fireAt:30, officers:8, scare:.05, save:.6, leave:75, cover:{x:95,t:13}, neck:{x:14,z:-96}, hill:[-75,175,-45], warren:{x:-5,z:5,t:5,way:[[8,-5],[21,-6],[24,-24]]},
  goals:[{id:'away',n:'The men away over the Neck',main:1},{id:'officers',n:'Eight of their officers',did:'their officers were down'},{id:'guns',n:'The guns on the slope',did:'the guns were silent'},{id:'warren',n:'Dr Warren alive',did:'Dr Warren went home to his patients'}],
  ends:{ win:['Gone by the back gate','Britain took the hill and found nobody on it. It had been the wrong hill anyway.'], other:['The powder lasted','Three times up the hill and three times down. The British went back to Boston to think, and nobody had to leave by the back gate.'] },
  battle:{ id:'bunkerhill.powder', steady:1, name:'Bunker Hill', year:'1775', place:'Breed’s Hill, Charlestown, Massachusetts', side:'the colonists', foe:'the British', terrain:'breeds', sky:'june', custom:1,
    fact:'The men in the redoubt had so little powder that they were told to hold their fire until the last moment. Two assaults broke on that. In the third the powder ran out, and the redoubt was taken with the bayonet. The men at the rail fence covered the retreat over Charlestown Neck. Dr Joseph Warren, who had come as a volunteer, stayed too long and was killed.',
    goal:'Help them throw back two assaults. When the powder is gone, cover the men until they are over the Neck. Leave last, but leave.',
    allies:[{u:'colonist',n:130,c:2,w:13},{u:'colonist',n:90,c:2,w:16,x:48,d:10},{u:'colonist',n:110,c:1,w:22,x:112,d:-28.8}],
    waves:[{t:6,u:'redcoat',n:170,c:2,w:20,x:12,d:86},{t:6,u:'grenadier',n:110,c:1,w:22,x:101,d:88},{t:0,u:'bcannon',n:2,x:50,d:106,w:2,hold:1,gap:9,c:1},{t:78,u:'redcoat',n:210,c:2,w:22,x:10,d:118},{t:78,u:'grenadier',n:110,c:1,w:22,x:98,d:116},{t:156,u:'redcoat2',n:330,c:4,w:9,x:8,d:128,space:10},{t:156,u:'redcoat2',n:150,c:2,w:9,x:-58,d:122,space:10},{t:160,u:'grenadier',n:120,c:1,w:22,x:98,d:122}],
    barks:[], win:['Gone by the back gate',''], lose:['Out of powder','The redoubt was taken with the bayonet, as it was the first time. It was mostly the last men out who paid for it.'] } });
for(const m of MISSIONS) m.battle.mission=m;
