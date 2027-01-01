// Missions: a battle with a quiet part before it. Plain data like battles.js; stealth.js plays it.
// To add one, copy an entry: `of` names the battle it belongs to, `battle` is an ordinary battle (waves wait until the alarm),
// and the rest says where you start, who is about, what there is to do and what each deed changes in the fighting that follows.
//
// kits      who may go (kit ids); tools = {res spare rounds, stones, charges}
// start     x, z, yaw where you stand, exit = {x,z,r} where you must get back to
// posts     sentries [x, z, facing in degrees (180 = towards the city), unit]
// rounds    patrols {u, n men, way:[[x,z,seconds to wait],...], loop}; a route is walked to and fro unless loop is set
// idle      men who sit or sleep: [x, z, facing, 'sit' | 'sleep', unit]
// crew      men who serve the gun: [x, z, facing, unit]; officer = {u,x,z,a,name}
// horns     where the alarm can be raised [x,z]; whoever gets there wakes the camp
// goals     {id, main, x, z, r, by:'charge' | 'act' | 'kill'}; `then` lists what it does to the battle
// then      waves:[i..] those attacks never come; nerve = taken off the enemy's courage; guns:1 = the great gun stays silent; boss:1 = no commander

/* ---------- soldiers who are not in every version of the game ---------- */
// The other battles may bring their own Ottomans and Byzantines; these stand in only where a name is missing.
{ const add=(k,u)=>{ if(UNITS[k]) return; const d=UNITS[k]=u; d.dye??=1; d.disc??=.5; d.hp??=1; d.spd??=3.3; d.cd??=1.2; d.r??=.42; d.h??=1.9; d.reach??=d.r+1.3; },
  sh=0x8c2b22,wh=0xe8e1d0;
  add('janissary',{n:'Janissaries',atk:.42,def:.25,disc:.8,rng:{k:'ball',d:40,cd:9},s:{legs:0x2f4a7a,body:sh,sleeve:sh,skirt:sh,belt:0xd6a63a,helm:'cap',hc:wh,weapon:'musket',kit:'parcher'}});
  add('azap',{n:'Ottoman infantry',atk:.32,def:.1,disc:.42,dye:2,s:{legs:0x6d5a3c,body:0x4c6a58,sleeve:0x4c6a58,skirt:0x4c6a58,belt:0x8c2b22,helm:'cap',hc:0xa63a2c,weapon:'spear',kit:'parcher'}});
  add('oarcher',{n:'Ottoman archers',atk:.2,def:0,disc:.42,dye:2,rng:{k:'arrow',d:60,cd:4.5},s:{legs:0x59503e,body:0x8a6a34,sleeve:0x8a6a34,skirt:0x8a6a34,helm:'cap',hc:wh,weapon:'bow',kit:'parcher'}});
  add('sipahi',{n:'Sipahi cavalry',hp:2.5,spd:8,atk:.5,def:.35,r:.8,h:2.5,horse:0x6a4327,cloth:0x8c2b22,disc:.55,s:{legs:0x2f4a7a,body:0x7f8990,sleeve:0x7f8990,helm:'cone',hc:STEEL,weapon:'lance',kit:'parcher'}});
  add('pasha',{n:'Ottoman commander',boss:1,hp:16,spd:6,atk:.8,def:.9,r:.85,h:2.7,horse:0xefe9dd,cloth:0x8c2b22,disc:.95,s:{legs:0xe8e1d0,body:0x1f5f55,sleeve:0x1f5f55,cape:0x8c2b22,helm:'cap',hc:wh,weapon:'sword',flag:0x8c2b22,kit:'parcher'}});
  add('greek',{n:'Byzantine infantry',atk:.42,def:.5,disc:.72,s:{legs:0x5b4a3d,body:0x848d92,sleeve:0x5d2c5f,skirt:0x848d92,helm:'cone',hc:STEEL,shield:'kite',sc:0x6a2b6e,boss:0xe0b63c,weapon:'spear',kit:'norman'}});
  add('genoese',{n:'Genoese men-at-arms',atk:.48,def:.6,spd:2.7,disc:.75,s:{legs:STEEL,body:0xe8e1d0,sleeve:STEEL,skirt:0xe8e1d0,belt:0xa52a22,helm:'great',hc:STEEL,weapon:'axe',kit:'manatarms'}});
  // only ever met in the camp at night, so they are marked as one of a kind and stay out of the battle builder
  const A=UNITS.azap.s?{...UNITS.azap.s}:{}; add('lampman',{n:'Watchman with a torch',boss:1,atk:.3,def:.05,disc:.5,s:{...A,shield:0,weapon:'torch'}});
  add('gunner15',{n:'Gun crew',boss:1,atk:.2,def:0,disc:.35,dye:2,s:{...A,body:0xb59a6a,sleeve:0xb59a6a,skirt:0x6b5535,hc:0xe8e1d0,shield:0,weapon:'none'}});
  add('captain',{n:'Pasha on foot',boss:1,hp:1,atk:.5,def:.3,disc:.9,s:{...A,legs:0xe8e1d0,body:0x1f5f55,sleeve:0x1f5f55,skirt:0x1f5f55,cape:0x8c2b22,hc:0xf4eede,belt:0xe0b63c,shield:0,weapon:'sword'}}); }

const MISSIONS=[
{ of:'constantinople', kits:['marine','sniper'], tools:{res:60,stones:5,charges:2},
  start:{x:-18.6,z:-16.6,yaw:.35}, exit:{x:-14,z:7.5,r:4.5},
  posts:[[-41,91,180,'azap'],[-47.5,92,170,'azap'],[11,91.4,180,'azap'],[2.2,93.4,140,'azap'],[44,91.5,180,'azap'],[-30,115.8,180,'janissary'],[-21,116,180,'janissary'],[43,122.6,180,'janissary'],[-56,112.5,160,'azap'],[64,101.5,170,'azap'],[0,131,0,'azap']],
  rounds:[{u:['lampman','azap'],way:[[-46,81.5,4],[-22,80.5,2],[-4,80,5],[14,80.5,2],[40,81,6]]},
    {u:['lampman'],way:[[-52,98,3],[-28,98,1],[-6,97.6,4],[-4.6,105.6,4],[-20,104,2],[-34,112,1]],loop:1},
    {u:['lampman','azap'],way:[[28,104,3],[46,99,3],[56,116,4],[36,119,2],[26,113,0]],loop:1},
    {u:['azap'],way:[[-36,58,7],[-12,66,3],[12,60,6],[30,69,4]]}],
  crew:[[9.5,104.6,-120,'gunner15'],[2.6,97.6,80,'gunner15'],[8.9,98.4,-90,'gunner15'],[4,107.2,10,'gunner15'],[11.2,107.9,215,'gunner15',1],[13.6,107.6,160,'gunner15',1]],
  officer:{u:'captain',x:43,z:126.4,a:200,name:'Karadja Pasha'},
  idle:[[-33.2,104.2,60,'sit','azap'],[-35.9,106.9,150,'sit','azap'],[-33,107.9,-60,'sleep','azap'],[-37.8,104.4,30,'sleep','azap'],[-43,109,100,'sleep','oarcher'],[-46.5,106,20,'sleep','oarcher'],[-10.5,110.4,90,'sleep','azap'],[-12.6,112,70,'sleep','azap'],
    [-13.4,106.4,200,'sit','janissary'],[24.6,109.2,200,'sit','azap'],[26.8,106.6,-40,'sit','azap'],[28.8,109.8,-110,'sit','oarcher'],[22,112,120,'sleep','oarcher'],[31.6,112.4,60,'sleep','azap'],[33.6,107.6,10,'sleep','azap'],[20,119,30,'sleep','janissary'],[14,122,80,'sleep','janissary'],
    [3.5,120.6,180,'sit','janissary'],[6.2,118.6,-90,'sit','janissary'],[8,122,45,'sleep','janissary'],[-68,104.5,40,'sleep','azap'],[-71.5,107,110,'sit','azap'],[66.6,118,20,'sleep','azap'],[71,113,100,'sleep','azap'],[69,122,70,'sit','azap']],
  horses:13, horns:[[16,113],[-38,109],[37,113]],
  goals:[{id:'gun',main:1,x:6,z:98,r:5,by:'charge',then:{guns:1,nerve:.16}},
    {id:'powder',x:-26,z:121,r:4.5,by:'charge',then:{guns:1,nerve:.12}},
    {id:'horses',x:-62,z:124,r:6.5,by:'act',take:1.8,then:{waves:[3,7]}},
    {id:'pasha',x:43,z:126.4,r:2,by:'kill',then:{boss:1,nerve:.14}},
    {id:'ladders',x:58,z:107,r:4.6,by:'act',take:1.5,then:{waves:[6]}}],
  // the night of 28 to 29 May 1453, in the sector of the gate of Saint Romanus
  battle:{ id:'constantinople.night', hero:[6.6,4.6], name:'Constantinople', year:'1453', place:'The gate of Saint Romanus, the night of 28 May', side:'the defenders', foe:'the army of Mehmed II',
    terrain:'mesoteichion', sky:'night', land:SIEGE, custom:1, rampart:1,
    fact:'For seven weeks a bronze gun more than eight metres long, cast by the founder Orban, threw stone balls of about half a ton at walls a thousand years old. Each night the defenders slipped out to clear the moat and filled the breach with earth, barrels and hides. Some 8,000 men held the city against perhaps ten times that number.',
    goal:'Leave by the postern, cross the moat and silence the great gun before the assault at dawn. Then come back, if you can.',
    allies:[{u:'greek',n:104,w:26}],
    // the men with torches go first in each rush: at night they are what you see of an army
    waves:[{t:9,u:'azap',n:150,a:2,d:128,w:30},{t:10,u:'lampman',n:14,a:2,d:124,w:14,gap:5},{t:26,u:'oarcher',n:50,a:-6,d:132,w:26},{t:48,u:'sipahi',n:34,a:-17,d:138,w:12},{t:60,u:'azap',n:170,a:6,d:132,w:30},{t:61,u:'lampman',n:12,a:6,d:128,w:12,gap:5},{t:92,u:'janissary',n:110,a:-4,d:132,w:28},{t:112,u:'sipahi',n:26,a:17,d:138,w:12},{t:120,u:'janissary',n:150,a:3,d:134,w:30},{t:121,u:'lampman',n:12,a:3,d:130,w:12,gap:5}],
    boss:{name:'Karadja Pasha',t:104,a:0,d:140,u:'pasha'}, barks:[],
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
for(const m of MISSIONS) m.battle.mission=m;
// A battle by this name may come with the other battles. Where it does not, the same field serves by day too.
for(const m of MISSIONS) if(!BATTLES.some(b=>b.id===m.of)){ const b=m.battle; BATTLES.push({...b,id:m.of,mission:undefined,sky:'dawn',place:'The gate of Saint Romanus, 29 May',goal:'Hold the breach behind the stockade.',waves:b.waves.filter(w=>w.u!=='lampman').map(w=>({...w,t:Math.max(0,w.t-9)})),
  win:['The city keeps its name','Constantine XI lived to an age at which emperors become tedious. Scholars who would have fled west with their books stayed home, and the Renaissance had to borrow a library card.']}); }
