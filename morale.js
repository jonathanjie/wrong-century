// Nerve: what makes men stand, waver, run and come back, and what their leaders do about it. Both sides, near men and far men, by the same rules.
//
// Every man has a nerve now (s.nv, 0 to 1), a ceiling it can climb back to (s.top) and a resistance to shocks (s.disc).
// Every company adds up its men and what presses on it, four times a second, and gives g.nerve. Below its breaking point (edge) it runs, all of it.
//   shocks    are sudden and fade: g.scare in seconds, g.grief (a fallen leader) in a minute or two. Good news is g.heart.
//   pressures last as long as their cause: a flank lost, losses mounting, nobody beside you. They are worked out anew each time.
//   ceilings  are for good: a leader's death, a rout, a terrible blast.
// army.js moves the companies and asks here how they feel. All numbers are in the tables below; those that are guesses say so.
const MORALE=(()=>{
  /* ---------- the tables ---------- */
  // Kinds of soldier. Resistance itself is DISC in units.js. heal: how fast nerve returns. scar: how much of a lasting loss sticks.
  // rally: how often a company that ran can be brought back; back: seconds until then. stand: how much further than their drill alone they go before they break.
  const SORT={
    levy :{stand:0,heal:.8 ,scar:1.25,rally:1,back:20},
    line :{stand:0,heal:1  ,scar:1   ,rally:2,back:15},
    vet  :{stand:.01,heal:1.25,scar:.7 ,rally:3,back:13},
    elite:{stand:.07,heal:1.3,scar:.45 ,rally:3,back:12},
    horse:{stand:0,heal:1.35,scar:.8 ,rally:4,back:9} }; // horsemen ride off, breathe and come again: that is how they fought
  // Who is what. Kinds not named here are graded by their DISC. dash and ebb: nerve won in the first rush and lost once it has been spent.
  const KIND={hoplite:'elite',guard:'elite',immortal:'vet',legionary:'vet',phalangite:'vet',african:'vet',huscarl:'vet',russian:'vet',english:'vet',cannon:'vet',
    norman:'line',narcher:'line',longbow:'line',french:'line',manatarms:'line',persian:'levy',parcher:'levy',cavalry:'horse',knight:'horse',cuirassier:'horse',
    colonist:'line',fyrd:'levy',grenadier:'vet',genoese:'vet',byzantine:'line',crossbow:'line',imperial:'line'};
  const SPECIAL={celt:{...SORT.line,rally:1,dash:.11,ebb:.08}}; // Polybius 2.33 and Livy 10.28: most to be feared in the first onset, soon spent by heat and weariness
  const EDGE=[.59,.37]; // the breaking point of a company: the first number less the second times its resistance. Green troops go with half their men still there, the best with a fifth
  // The state of each army that day: added to resistance, and the ceiling its men start with. Guesses at the size, not at the cause.
  const DAY={
    thermopylae:{us:[-.06,.9]},              // the third day: few without a wound, most spears broken (Herodotus 7.224)
    cannae:{us:[-.03,.97],them:[.04,1]},     // many new men in the eight legions; Hannibal's had won twice
    hastings:{us:[0,.95]},                   // straight from Stamford Bridge and a march of 300 km
    agincourt:{us:[-.02,.95],them:[.05,.97]},// packed and knee-deep in mud; the English hungry and sick, but cornered under their king
    constantinople:{us:[0,.95]},             // the fifty-third day of the siege; they had mended the gap every night
    bunkerhill:{us:[0,.96]},                 // had dug all night, with little water and less powder
    shiroyama:{us:[.05,1]},                  // had drunk a farewell the evening before
    borodino:{us:[.03,1]} };                 // before Moscow, after the icon of Smolensk was carried along the ranks
  // Steady pressures on a company, in points of nerve (1 = all of it).
  const PRESS={
    flank:.10,rear:.16,ring:.05,             // struck from the side, from behind; both ways at once on top
    threat:.035,threatR:35,                  // an enemy moving on side or back, not there yet
    loss:.5,lossMax:.09,lossT:12,            // share of the company lost in the last seconds, times this
    idle:.05,                                // losing men to somebody it cannot reach
    tired:.05,tireT:70,restT:45,             // a minute and more at blows; seconds to get its breath back
    hill:.035,wall:.04,                      // ground higher or lower than the enemy's; a wall in front
    beside:.018,behind:.022,bare:.02,        // steady friends on each side, a reserve behind, nobody at all
    odds:.06,oddsR:45,                       // outnumbered by those close by
    beast:.06,beastR:38,                     // an elephant coming on
    runaways:.3,army:.14,lead:.07 };         // share that has run; how the whole army is doing; a leader at hand
  // Shocks. r: how far it is felt. Everything falls off with distance and is shared out by resistance.
  const SHOCK={
    rout:{n:.1,r:75,line:1.25,better:1.1,men:.12},// friends run: worse when they stood next to you (line), and when they were thought steadier (better)
    cheer:{n:.045,r:80},                     // enemies run
    charge:{n:.07,r:28,again:20},            // horse at the gallop, this far off; the same troop frightens again only after so many seconds
    column:{n:.03,r:38,ranks:7},             // a deep, whole, fresh body comes up
    blast:.035,                              // part of a very near blast that stays for good
    unseen:.35,                              // share of it all when a hill is in the way: they hear, and guess
    scareT:10,heartT:20,cap:.24 };           // seconds to fade by two thirds; the most a company can be frightened by others at once
  // A leader falls. Most of it fades with fade seconds. keep is gone for good, off every man's ceiling.
  const FALL={n:.25,men:.32,near:55,least:.22,keep:.16,fade:42,news:14,sub:.5,heir:.35,fled:1.35};
  // fled: he ran, and that is worse. news: metres a second at which word goes along the ranks. least: what even the far end feels.
  const AURA={you:[.85,45],tank:[1.1,70],main:[1,58],sub:[.75,46],heir:[.6,38]}; // strength and reach
  const FLOOR=.6;                            // no ceiling ever sinks below this
  const ROUTED=.08;                          // off the ceiling of men who have run once
  // Who led, by battle. bound: how much the army hangs on its leaders. next: seconds until somebody takes over.
  //   u: how he looks. wave: which enemy line he is with (its second t, and bearing). at: front (in the line, on foot) or behind it. sub: leads a wing.
  //   of: the kind of soldier he is with. x: about where along the line.
  //   run: he leaves when his army has this much left. as: falls as if he were the chief.
  const LEAD={
    thermopylae:{
      us:{bound:.5,next:14,men:[{n:'Leonidas',u:'leonidas',at:'front',hp:7},                            // fell; the Spartans fought on over his body (Herodotus 7.224-225)
        {n:'Demophilus',u:'hopcaptain',at:'front',hp:5,sub:1,a:180}]},                                  // led the 700 Thespians who stayed (7.222). Where he stood is a guess
      them:{bound:.6,next:18,men:[{n:'Hyperanthes',u:'psatrap',at:'behind',hp:6,sub:1,wave:0}]}},       // brother of Xerxes, killed in the fight for Leonidas (7.224). The king himself watched from a throne
    heraclea:{
      us:{bound:.6,next:16,men:[{n:'Publius Valerius Laevinus',u:'consul',at:'behind',hp:8}]},          // the consul in command; survived. No other Roman officer there is known by name
      them:{bound:1,next:22,men:[{n:'Megacles',u:'pyrrhus',at:'behind',hp:9,sub:1,wave:0,as:1}]}},   // wore the king's cloak and was killed in it; both armies thought it was Pyrrhus until he rode along the line bareheaded (Plutarch, Pyrrhus 17)
    cannae:{
      us:{bound:.65,next:18,men:[{n:'Lucius Aemilius Paullus',u:'consul',at:'behind',hp:8},             // consul; came from the wing to the centre and died there
        {n:'Gaius Terentius Varro',u:'consul',at:'behind',hp:8,sub:1,a:180,run:.42},                     // consul; got away with a few horsemen to Venusia
        {n:'Gnaeus Servilius Geminus',u:'consul',at:'behind',hp:7,sub:1,a:90}]},                        // led the centre and fell (Polybius 3.116)
      them:{bound:1,next:26,men:[{n:'Mago',u:'pcaptain',at:'behind',hp:8,sub:1,wave:0},                 // with his brother among the Gauls and Iberians of the centre
        {n:'Hasdrubal',u:'pcaptain',at:'behind',hp:8,sub:1,wave:58}]}},                                 // led the horse round to the Roman rear
    hastings:{
      us:{bound:.9,next:26,men:[{n:'Harold',u:'harold',at:'front',hp:7},                                // fell towards evening, and the army with him
        {n:'Gyrth',u:'thegn',at:'front',hp:5,sub:1,side:1},{n:'Leofwine',u:'thegn',at:'front',hp:5,sub:1,side:-1}]}, // his brothers, both killed. That they held the wings is a guess
      them:{bound:1,next:24,men:[{n:'Robert de Beaumont',u:'normlord',at:'behind',hp:7,sub:1,wave:13},  // led a wing at his first battle
        {n:'Odo of Bayeux',u:'normlord',at:'behind',hp:7,sub:1,wave:58}]}},                             // turned the young men back when they ran: the Tapestry shows it
    agincourt:{
      us:{bound:.5,next:20,men:[{n:'Charles d’Albret',u:'constable',at:'behind',hp:7},                  // Constable of France, killed in the vanguard
        {n:'Jean d’Alençon',u:'constable',at:'behind',hp:7,sub:1,row:1}]},                              // led the second line, got as far as King Henry, and was killed
      them:{bound:.95,next:22,men:[{n:'Edward of York',u:'york',at:'behind',hp:7,sub:1,wave:0}]}},      // had the right wing; the best known of the English dead
    borodino:{
      us:{bound:.6,next:14,men:[{n:'Pyotr Bagration',u:'rgeneral',at:'behind',hp:7},                    // mortally wounded at the earthworks; his men wavered, then held under Konovnitsyn and Dokhturov
        {n:'Nikolai Raevsky',u:'rgeneral',at:'behind',hp:7,sub:1,row:1}]},                              // his corps held the great redoubt
      them:{bound:.7,next:14,men:[{n:'Eugène de Beauharnais',u:'fgeneral',at:'behind',hp:7,sub:1,wave:0}, // led the attacks on the great redoubt
        {n:'Auguste de Caulaincourt',u:'fgeneral',at:'behind',hp:7,sub:1,wave:78}]}},                   // took the cuirassiers into it and was killed inside
    constantinople:{
      us:{bound:.9,next:26,men:[{n:'Giovanni Giustiniani',u:'giustiniani',at:'front',hp:7,of:'genoese'}, // held the gap with his Genoese; badly wounded near the end and carried away, and the line gave way when it saw him go. Died within days
        {n:'Constantine XI',u:'basileus',at:'front',hp:6,sub:1,of:'byzantine'}]},                     // last emperor; fell in the breach, nobody saw exactly where
      them:{bound:.6,next:16,men:[{n:'Ishak Pasha',u:'pasha',at:'behind',hp:8,sub:1,wave:42,of:'anatolian'}]}}, // had the Anatolian troops
    bunkerhill:{
      us:{bound:.7,next:18,men:[{n:'William Prescott',u:'prescott',at:'behind',hp:6,of:'colonist',x:0},  // walked the wall of the fort he had dug; left it among the last
        {n:'John Stark',u:'stark',at:'behind',hp:6,sub:1,of:'colonist',x:135}]},                        // his New Hampshire men held the fence down to the beach
      them:{bound:.6,next:14,men:[{n:'Robert Pigot',u:'pigot',at:'behind',hp:7,sub:1,wave:6}]}},        // led the left, against the fort
    fredericksburg:{
      us:{bound:.5,next:12,men:[{n:'Winfield Scott Hancock',u:'hancock',at:'behind',hp:8,of:'union'},   // rode along the line under the wall; a ball went through his coat
        {n:'Thomas Meagher',u:'meagher',at:'behind',hp:6,sub:1,of:'irish'}]},                          // lame that day; led the Irish Brigade out of the town on foot
      them:{bound:.5,next:10,men:[{n:'Thomas Cobb',u:'cobb',at:'behind',hp:6,sub:1,wave:0,of:'confed'}]}}, // had the sunken road; mortally wounded there. Kershaw took over at once
    shiroyama:{
      us:{bound:.6,next:12,men:[{n:'Saigo Takamori',u:'saigo',at:'behind',hp:7,of:'satsuma'},           // shot in the hip on the way down; the rest went on without him
        {n:'Kirino Toshiaki',u:'kirino',at:'front',hp:6,sub:1,of:'satsuma'}]},                         // fought to the last and fell there
      them:{bound:.7,next:14,men:[]}},                                                                // Yamagata alone; who led each brigade on the hill we could not settle
    any:{us:{bound:.7,next:20,men:[]},them:{bound:.8,next:22,men:[]}} };                                // battles without an entry: an officer leads, under a standard

  /* ---------- how the leaders look ---------- */
  // The crescent on the Thespian's shield is the one on the coins of Thespiae. The lambda was Sparta's.
  for(const c of[0xa07c34,0x8f7436,0x9c8648]) SURF.set(c,2); // old gilding: metal, and dull
  { const on=(k,o)=>{ const b=UNITS[k]; if(!b) return null; const {alt:_,...c}=b; return {...c,...o,boss:1,disc:.95,dye:0,s:{...b.s,...o.s}}; },add=(k,b,o)=>{ if(!UNITS[k]){ const d=on(b,o); if(d) UNITS[k]=d; } },foot={def:.72,atk:.7};
    add('leonidas','hoplite',{n:'Spartan king',...foot,s:{crest:0xf2eee2}}); add('hopcaptain','hoplite',{n:'Thespian captain',...foot,s:{kit:'thespian',crest:0x23201e,skirt:0xe4dcc6,cape:0x3a4a63,sc:0x2b2b2e}});
    add('psatrap','immortal',{n:'Persian prince',...foot,s:{body:0x5a2a72,sleeve:0xd7a82f,skirt:0x5a2a72,cape:0x5a2a72}});
    add('consul','pcommander',{n:'Roman consul',horse:0x8a7a68,cloth:0x8f1f1c,s:{hc:0xa07c34,skirt:0xe9e2d0,cape:0x9c1f1a,crest:0x9c1f1a,flag:0x9c1f1a}}); add('pcaptain','pcommander',{n:'Carthaginian general',horse:0x3a2a20,cloth:0x5d2c83,s:{hc:0xa07c34,skirt:0xf0e8d6,cape:0x3a2450,crest:0x1c1a1a}});
    add('harold','huscarl',{n:'King of the English',...foot,s:{hc:0xa07c34,cape:0x9c1f1a,sc:0x9c1f1a}}); add('thegn','huscarl',{n:'English earl',...foot,s:{hc:0x8f7436,cape:0x2e5c3c}});
    add('normlord','knight',{n:'Norman lord',horse:0xb9ad9a,s:{flag:0xe9e2d0,cape:0x2f5f9a}});
    add('constable','manatarms',{n:'French commander',...foot,s:{hc:0x9c8648,cape:0x2746a0}}); add('york','english',{n:'English duke',...foot,s:{hc:0x9c8648,cape:0xc22f2b}});
    add('giustiniani','genoese',{n:'Genoese captain',...foot,s:{hc:0xa07c34,cape:0x9c1f1a,skirt:0xe9e2d0}}); add('basileus','byzantine',{n:'Emperor of the Romans',...foot,s:{hc:0xa07c34,cape:0x5c1f4e,body:0x5c1f4e,sleeve:0x5c1f4e,skirt:0x5c1f4e,sc:0x5c1f4e}});
    add('pasha','sipahi',{n:'Ottoman pasha',s:{cape:0x2f5f4a,flag:0x8a2a22}});
    const blade={rng:undefined,atk:.7,def:.6},walk={horse:undefined,cloth:undefined,h:1.9,r:.42,spd:3.3,reach:1.72}; // officers on foot with a sword
    add('prescott','colonist',{n:'Colonial colonel',...blade,s:{body:0xe8dfc6,sleeve:0xe8dfc6,skirt:0xe8dfc6,sl:.42,weapon:'sword',gun:'sabre'}}); add('stark','colonist',{n:'New Hampshire colonel',...blade,s:{body:0x3f5138,sleeve:0x3f5138,skirt:0x3f5138,sl:.36,weapon:'sword',gun:'sabre'}}); // Prescott is said to have worn a loose linen coat; Stark's green is a guess
    add('pigot','howe',{n:'British brigadier'});
    const UNION={body:0x1f2a44,sleeve:0x1f2a44,skirt:0x1f2a44,legs:0x6f8ba6,hc:0x1c2030,flag:undefined}; add('hancock','longstreet',{n:'Union general',horse:0x3a2a1e,cloth:0x25304a,s:UNION}); add('meagher','longstreet',{n:'Irish Brigade general',...walk,...foot,s:{...UNION,sash:0x2f6b3f}}); add('cobb','longstreet',{n:'Confederate brigadier',...walk,...foot,s:{}});
    add('saigo','satsuma',{n:'Saigo Takamori',...foot,s:{body:0x6a6048,fleck:0,sash:0xe4e0d2}}); add('kirino','satsuma',{n:'Satsuma captain',...foot,s:{body:0x23262e,fleck:0}});
    add('rgeneral','fcommander',{n:'Russian general',horse:0x4a2f1c,cloth:0x2f5a3c,s:{body:0x2b5038,sleeve:0x2b5038,cape:0x2b5038,flag:0x2e5c3c}}); add('fgeneral','fcommander',{n:'French general',horse:0x5a3a22,cloth:0x24407f,s:{body:0x24407f,sleeve:0x24407f,cape:0x24407f,flag:0xa1282c}}); }

  /* ---------- small helpers ---------- */
  const graded=d=>SPECIAL[d.u]||SORT[KIND[d.u]]||(d.horse?SORT.horse:SORT[d.disc<.5?'levy':d.disc<.62?'line':d.disc<.8?'vet':'elite']);
  for(const k in UNITS) UNITS[k].u=k;
  const fit=s=>s&&live(s)&&s.st!=='flee',near2=(d,r)=>d>=r?0:1-(d/r)**2,ebb=(v,dt,t)=>v*Math.exp(-dt/t);
  // Is there open air between two places, for men standing up? Three looks along the way are enough for hills.
  function sees(ax,az,bx,bz){ const a=H(ax,az)+1.7,b=H(bx,bz)+2.2; for(const t of[.25,.5,.75]) if(H(ax+(bx-ax)*t,az+(bz-az)*t)>a+(b-a)*t) return false; return true; }
  const edge=g=>EDGE[0]-EDGE[1]*g.disc-g.kind.stand-(g.side&&battle.whip?battle.whip*({gunner:1.9,apache:2.2}[kitId]||1):0); // the breaking point. Whips: thermopylae in battles.js
  const jolt=(g,n)=>{ g.scare=Math.max(g.scare,Math.min(SHOCK.cap,g.scare+n)); };
  const lower=(s,n)=>{ s.top=Math.max(FLOOR,s.top-n); };

  /* ---------- who leads ---------- */
  let LD=[],HOLDS=[{},{}],news=[],beasts=[],t1=0,t2=0;
  // Called once the companies stand, before anything is drawn.
  function muster(){ LD=[]; news=[]; beasts=[]; t1=t2=0; const key=LEAD[battle.id]?battle.id:'any',B=LEAD[key],day=DAY[battle.id]||{};
    HOLDS=[B.us,B.them].map(a=>({bound:a.bound,next:a.next,heirs:0,due:0,from:null}));
    for(const g of GR){ const[a,b]=day[g.side?'them':'us']||[0,1]; g.kind=graded(g.d); g.disc=clamp(g.d.disc+a,.1,1); g.scare=g.grief=g.heart=g.bleed=g.tire=g.fought=g.saw=g.aura=g.wav=0; g.m0=g.left; g.met=new Map(); for(const s of g.all){ s.disc+=a; s.top=s.nv=b*rnd(.96,1); } }
    if(boss) enrol(boss,{n:boss.boss},1,boss.bg);
    for(const[side,A]of[[0,B.us],[1,B.them]]) for(const m of A.men) raise(m,side);
    if(!LD.some(l=>!l.side&&!l.sub)) heir(0,0,0,1); }
  function enrol(s,m,side,g){ const l={s,n:m.n,side,sub:!!m.sub,m,g,home:g,up:true,front:m.at==='front',dx:0,back:0,stay:0,seen:new Map()}; s.lead=l; s.boss=m.n; if(g) s.bg=g; LD.push(l); stand(l); return l; }
  // Finds the company he belongs to and puts him there.
  function raise(m,side){ const C=GR.filter(g=>g.side===side&&(side||!g.ride)); let best=null,bc=1e9; for(const g of C){ let c=Math.abs(g.x)*.5+Math.hypot(g.x,g.z)*.1; if(m.of&&g.u!==m.of) c+=900; if(m.x!==undefined) c+=Math.abs(g.x-m.x)-Math.abs(g.x)*.5; if(side){ if(!g.w||g.w.late) continue; c+=Math.abs(g.w.t-m.wave)*50; } else { const back=Math.cos(g.hd)<-.3,wide=Math.sin(g.hd); if(m.a===180?!back:back) c+=500; if(m.a===90&&wide<.3) c+=300; if(!m.a&&Math.abs(wide)>.5) c+=300; if(m.side) c-=m.side*g.x*1.2; if(m.row) c+=g.res?-40:0; else if(g.res) c+=200; } if(LD.some(l=>l.home===g)) c+=60; if(c<bc){ bc=c; best=g; } }
    if(!best) return; const u=UNITS[m.u]?m.u:UNITS.pcommander?'pcommander':best.u,s=soldier(u,side,best.x,best.z,best.hd,best.w,1); s.hp=m.hp; s.disc=.95; s.st=side?'stand':'hold'; s.far=true; const l=enrol(s,m,side,best); men.push(s); put(l);
    if(!s.d.horse){ const a=soldier(best.u,side,s.x,s.z,best.hd,best.w,1); a.std=1; a.hp+=1; a.disc=Math.min(1.05,a.disc*1.3); a.st=s.st; a.far=true; a.aide=l; l.aide=a; men.push(a); post(a,slot); a.x=a.hx=slot.x; a.z=a.hz=slot.z; a.y=H(a.x,a.z); } }
  // His place with a company: at the outer end of the front rank, out of your line of fire, or behind the middle of it.
  function stand(l){ const g=l.g; if(!g) return; const mounted=l.s.d.h>2; if(l.front){ const s=Math.sign(g.x*Math.cos(g.hd)-g.z*Math.sin(g.hd))||1; l.dx=s*(g.hw+.7); l.back=1.1; } else { l.dx=Math.min(g.hw*.35,6)*(l.s.seed<.5?1:-1); l.back=g.dep+(mounted?6:3.2); } }
  function put(l){ const s=l.s; if(post(s,slot)){ s.x=s.hx=slot.x; s.z=s.hz=slot.z; s.y=H(s.x,s.z); } }
  // Where a leader, or the man who carries his standard, wants to be. False if he has nowhere to go and fights where he is.
  function post(s,o){ const l=s.lead||s.aide; if(!l) return false; const g=l.g; if(s.aide&&fit(l.s)){ const q=l.s,S=Math.sin(q.yaw),C=Math.cos(q.yaw); o.x=q.x-S*1.5+C*.7; o.z=q.z-C*1.5-S*.7; return true; } if(!l.up||!g||!g.on) return false; const S=Math.sin(g.hd),C=Math.cos(g.hd); stand(l); o.z=g.z-S*l.dx-C*l.back; const L=span(o.z,g)-1; o.x=clamp(g.x+C*l.dx-S*l.back,-L,L); return true; }
  const fights=s=>s.d.h>2?5:3; // how near an enemy must be before he leaves his place to deal with him
  // Now and then he goes to a company that is giving way, stays a while, and goes home.
  function attend(l){ const s=l.s,g=l.g; l.stay-=.25; if(g&&g.on&&(l.stay>0||g===l.home&&l.hold>0)) { l.hold-=.25; return; } let b=null,bc=0; for(const c of HOT[l.side]){ if(c===g||c.ride&&!s.d.horse) continue; const d=Math.hypot(c.x-s.x,c.z-s.z); if(d>(s.d.horse?95:45)||time-(l.seen.get(c)??-99)<32||LD.some(q=>q!==l&&q.up&&q.g===c)) continue; const need=c.wav-d/260-(c.near<3&&c.wav>.9?.4:0); if(need>bc+.28){ bc=need; b=c; } }
    if(b){ l.g=b; l.stay=rnd(14,22); l.seen.set(b,time); } else if(l.home&&l.home.on){ if(l.g!==l.home){ l.g=l.home; l.hold=6; } } else { let n=null,nd=130; for(const c of HOT[l.side]){ const d=Math.hypot(c.x-s.x,c.z-s.z)+(c.wav>.6?40:0); if(d<nd){ nd=d; n=c; } } l.g=l.home=n; } s.bg=l.g; }
  // Archers and musketeers know a commander when they see one.
  function aimedAt(l){ const s=l.s; for(const f of HOT[1-l.side]){ const r=f.d.rng; if(!r||f.near<8||Math.random()>.045) continue; const q=f.files[Math.random()*f.files.length|0]?.[Math.random()*2|0]; if(!q||!q.d.rng||!fit(q)||q.rcd>1.5) continue; /* not the man with the colours */ const d=Math.hypot(q.x-s.x,q.z-s.z); if(d>r.d*.9||d<6||!sees(q.x,q.z,s.x,s.z)) continue; const h=COV.nose(q,s,d,aimY(s)); if(!h) continue; q.rcd=r.cd*1.5; loose(q,s,d,h); } }

  /* ---------- a leader falls ---------- */
  function fell(s,o={}){ const l=s.lead; if(!l||!l.up) return; l.up=false; word(l,1); if(mode==='play'&&!army[l.side]?.broke){ if(!l.sub||l.m.as) { HUD.note(l.side?'boss':'lost',l.side?undefined:Math.atan2(s.x-P.x,s.z-P.z)); Snd.horn(l.side?74:62); } else HUD.note(l.side?'boss2':'lost2',l.side?undefined:Math.atan2(s.x-P.x,s.z-P.z)); } }
  function word(l,k){ const A=HOLDS[l.side],s=l.s,w=k*(l.heir?FALL.heir:l.sub&&!l.m.as?FALL.sub:1); news.push({x:s.x,z:s.z,t:time,side:l.side,n:w,done:new Set(),loose:0,l}); if(!l.sub||l.m.as){ A.due=time+A.next*(LD.some(q=>q.up&&q.side===l.side)?.6:1)*(l.heir?1.4:1); A.from=s; } }
  // Somebody takes over: a leader who is already on the field, or the best officer near the place.
  function succeed(side){ const A=HOLDS[side]; A.due=0; if(army[side].broke) return; const q=LD.filter(l=>l.up&&l.side===side&&fit(l.s)).sort((a,b)=>a.sub-b.sub)[0]; let l=q; if(q){ q.sub=false; q.m={...q.m,as:0}; } else { if(A.heirs>=2) return; l=heir(side,A.from?.x||0,A.from?.z||0); A.heirs++; } if(!l) { A.due=time+8; return; }
    for(const g of GR) if(g.side===side) g.grief*=A.from?.lead?.m.as?.35:q?.6:.8; /* and if it was only a man in the king's cloak, the king shows his face */ if(mode==='play'&&!side) HUD.note('heir',Math.atan2(l.s.x-P.x,l.s.z-P.z)); }
  function heir(side,x,z,first){ let b=null,bc=1e9; for(const g of HOT[side]){ if(g.ride||g.wav>.7) continue; const o=g.all.find(s=>s.off&&inRank(s)&&!s.lead); if(!o) continue; const c=Math.hypot(o.x-x,o.z-z)+(g.res?30:0); if(c<bc){ bc=c; b=o; } } if(!b) return null; b.disc=Math.min(1.1,b.disc*1.25); b.hp+=first?3:1.5; b.std=1; const l={s:b,n:'officer',side,sub:false,m:{},g:b.g,home:b.g,up:true,heir:!first,own:1,dx:0,back:0,seen:new Map()}; b.lead=l; LD.push(l); return l; }
  // The news runs outward through the army. Each company takes it when it arrives; so does each man who is in none.
  function spread(){ for(let i=news.length-1;i>=0;i--){ const e=news[i],r=(time-e.t)*FALL.news+6,A=HOLDS[e.side]; if(r>420){ news.splice(i,1); continue; }
      const k=d=>e.n*Math.max(FALL.least,1/(1+(d/FALL.near)**2)); for(const g of GR){ if(g.side!==e.side||e.done.has(g)) continue; const d=boxGap(g,e.x,e.z); if(d>r&&!(d<50&&sees(g.x,g.z,e.x,e.z))) continue; e.done.add(g); if(!g.on) continue; const w=k(d)*A.bound*(1.45-g.disc)*1.15; g.grief=Math.min(.36,g.grief+FALL.n*w); for(const s of g.all) if(live(s)){ s.nv-=FALL.men*w*(1.3-s.disc); lower(s,FALL.keep*w*g.kind.scar); if(d<12&&s.row>=0) s.flinch=Math.max(s.flinch,.5*Math.random()); } }
      for(const s of men) if(s.side===e.side&&live(s)&&!s.boss&&(!s.g||!s.g.on)&&!(s.heard>=e.t)&&(s.x-e.x)**2+(s.z-e.z)**2<r*r){ s.heard=e.t; const w=k(Math.hypot(s.x-e.x,s.z-e.z))*A.bound; s.nv-=FALL.men*w*(1.3-s.disc); lower(s,FALL.keep*w); } } }

  /* ---------- a few times a second ---------- */
  function step(dt){ if((t1-=dt)>0) return; t1=.25; if(!army) return; if((t2-=.25)<=0){ t2=1; beasts=[]; for(const s of men) if(s.d.h>4&&live(s)&&s.st!=='stand') beasts.push(s); }
    if(news.length) spread(); for(const side of[0,1]) if(HOLDS[side].due&&time>HOLDS[side].due) succeed(side);
    for(const l of LD){ if(!l.up) continue; const s=l.s; if(!live(s)){ if(s.st==='gone'||s.st==='hurt') fell(s); continue; } if(l.own){ l.g=s.g; if(s.st==='flee'||!s.g?.on){ l.up=false; if(!l.sub) HOLDS[l.side].due=time+HOLDS[l.side].next; } continue; }
      if(l.m.run&&!l.fled&&army[l.side].mor<l.m.run&&!army[l.side].broke){ l.fled=true; l.up=false; s.bg=null; s.nv=0; s.fh=(l.home?l.home.hh:s.hd)+Math.PI; word(l,FALL.fled); continue; }
      attend(l); aimedAt(l); } }
  // How much a leader, or you, means at this spot.
  function aura(g){ let a=0,b=0; const take=(v)=>{ if(v>a){ b=a; a=v; } else if(v>b) b=v; }; if(!g.side&&P.alive){ const[v,r]=kitId==='tank'?AURA.tank:AURA.you; take(v*near2(boxGap(g,P.x,P.z),r)); }
    for(const l of LD) if(l.up&&l.side===g.side&&live(l.s)){ const[v,r]=l.heir?AURA.heir:l.sub?AURA.sub:AURA.main,d=boxGap(g,l.s.x,l.s.z); if(d<r) take(v*near2(d,r)); } return Math.min(1.1,a+b*.3); }

  /* ---------- what a company feels ---------- */
  function weigh(g,dt,near,cx,cz){ const kd=g.kind,fx=Math.sin(g.hd),fz=Math.cos(g.hd),q=g.foe,con=g.con; let p=0,flank=0,rear=0,front=con,threat=0,them=0,us=g.left,beside=0,behind=0;
    g.scare=ebb(g.scare,dt,SHOCK.scareT/kd.heal); g.heart=ebb(g.heart,dt,SHOCK.heartT); g.grief=ebb(g.grief,dt,FALL.fade/kd.heal); g.saw=ebb(g.saw,dt,60);
    for(const f of HOT[1-g.side]){ const ex=f.x-cx,ez=f.z-cz,d2=ex*ex+ez*ez; if(d2>6400) continue; const e=boxGap(g,f.x,f.z); if(e<PRESS.oddsR) them+=f.left; const c=Math.cos(f.hd-g.hd),size=Math.min(1,f.left/40),ahead=ex*fx+ez*fz>g.dep/2+.5;
      if(f.con&&e<4&&(f!==q||c>-.25&&!ahead)){ if(c>.5&&!ahead) rear=Math.max(rear,size); else if(c>-.5) flank+=size; else front=true; } else if(e<PRESS.threatR&&f.v>.4&&c>-.4&&!ahead) threat=Math.max(threat,size*(1-e/PRESS.threatR));
      if(!f.con&&e<30&&!(time-g.met.get(f)<SHOCK.charge.again)){ if(f.ride&&f.v>4&&e<SHOCK.charge.r&&Math.cos(Math.atan2(cx-f.x,cz-f.z)-f.hd)>.6){ g.met.set(f,time); jolt(g,SHOCK.charge.n*(1.3-g.disc)*(ahead?1:1.6)*(g.ride?.5:1)); } } if(!f.ride&&!f.fought&&e<SHOCK.column.r&&f.left/f.files.length>=SHOCK.column.ranks&&f.left>f.n*.85&&g.fought>8&&!(g.cols||(g.cols=new Set())).has(f)){ g.cols.add(f); jolt(g,SHOCK.column.n*(1.3-g.disc)); } }
    for(const o of HOT[g.side]){ if(o===g) continue; const ex=o.x-Math.sin(o.hd)*o.dep/2-cx,ez=o.z-Math.cos(o.hd)*o.dep/2-cz,a=ex*fx+ez*fz,b=ex*fz-ez*fx,l=Math.abs(b); if(l>70||Math.abs(a)>50) continue; if(l<45&&Math.abs(a)<40) us+=o.left; if(o.wav>.4) continue; if(Math.abs(a)<12&&l-o.hw-g.hw<14) beside|=b>0?1:2; else if(a<-6&&l<g.hw+o.hw) behind=1; }
    flank=Math.min(1.3,flank); p+=Math.max(rear*PRESS.rear,flank*PRESS.flank)+.35*Math.min(rear*PRESS.rear,flank*PRESS.flank)+(rear&&front?PRESS.ring:0); g.hemmed=rear>0||flank>0; if(!rear&&!flank) p+=threat*PRESS.threat;
    // losses in the last seconds; and whether it could hit back
    const lost=Math.max(0,g.m0-g.left)/g.n; g.m0=g.left; g.bleed=ebb(g.bleed,dt,PRESS.lossT)+lost; p+=Math.min(PRESS.lossMax,g.bleed*PRESS.loss); if(g.bleed>.02&&near>14&&!(g.d.rng&&near<g.d.rng.d)&&g.v<1) p+=PRESS.idle*Math.min(1,g.bleed*10);
    if(con) g.fought+=dt; g.tire=clamp(g.tire+(con&&!(g.rest>0)?dt/PRESS.tireT:-dt/PRESS.restT),0,1); p+=g.tire*PRESS.tired;
    if(near<30&&q){ p-=clamp((H(g.x,g.z)-H(q.x,q.z))/Math.max(6,near+4)*5,-1,1)*PRESS.hill; if(Math.abs(g.v)<.1){ let w=0; for(const k of[-.5,0,.5]){ const x=g.x+fx*1.6+fz*k*g.hw,z=g.z+fz*1.6-fx*k*g.hw; if(OB.get(oKey(x,z))||COV.top(x,z)>H(g.x,g.z)+.55) w++; } p-=w/3*PRESS.wall; }
      p+=clamp((them/Math.max(1,us)-1.5)/2,0,1)*PRESS.odds; if(!beside&&!behind) p+=PRESS.bare; }
    for(const b of beasts) if(b.side!==g.side){ const d=boxGap(g,b.x,b.z); if(d<PRESS.beastR){ p+=PRESS.beast*(1-d/PRESS.beastR)*(1.4-g.disc); break; } }
    p-=((beside&1)+(beside>>1))*PRESS.beside+behind*PRESS.behind;
    g.aura=aura(g); const dash=kd.dash?kd.dash*clamp(1-g.fought/35,0,1)*(near<20?1:0)-kd.ebb*clamp((g.fought-45)/40,0,1):0; g.press=p;
    g.nerve=clamp(.5*g.nv+.72*g.left/g.n-.22+PRESS.lead*g.aura+dash+Math.min(.14,g.heart+(g.elan>0?.1:0))-g.run*PRESS.runaways-p-g.scare-g.grief-PRESS.army*(1-army[g.side].mor),0,1);
    // wavering: between holding and breaking. They edge back, bunch up, look behind them, and the first ones slip away
    const e=edge(g),m=g.nerve-e; g.wav=lerp(g.wav,clamp(1-m/.17,0,1),.35); if(g.wav>.5&&near<40&&Math.random()<dt*.55*g.wav){ const f=g.files[Math.random()*g.files.length|0],s=f&&f[f.length-1]; if(s&&f.length>1&&!s.lead&&!s.off&&s.seed>g.disc*.6){ s.nv=0; } }
    if(m<0){ if((g.sink=(g.sink||0)+dt*(1-m*6))>1.6) return true; } else g.sink=Math.max(0,(g.sink||0)-dt); return false; }
  // Bends what the company meant to do.
  const slowed=(g,v,near)=>{ const w=g.wav; if(w<.3||g.away>0) return v; if(g.con) return v-.22*w; if(near>45) return v; return v>0?v*(1-.75*w):near<22?v-.5*w:v; };

  /* ---------- a company runs ---------- */
  function routed(g){ const x=g.x,z=g.z,S=SHOCK.rout; g.wav=0; for(const s of g.all) if(live(s)) lower(s,ROUTED*g.kind.scar);
    for(const o of HOT[g.side]){ const d=Math.hypot(o.x-x,o.z-z); if(d>=S.r) continue; const k=(1-d/S.r)*(sees(o.x,o.z,x,z)?1:SHOCK.unseen)/(1+.4*o.saw),line=Math.cos(o.hd-g.hd)>.5&&boxGap(o,x,z)<g.hw+9?S.line:1,rank=clamp(1+(g.disc-o.disc)*S.better,.6,1.5); o.saw++; jolt(o,S.n*k*line*rank*(1.25-o.disc)); for(const s of o.all) s.nv-=S.men*k*rank*(1.2-s.disc); }
    for(const s of men) if(s.gc&&s.side===g.side&&live(s)){ const d=Math.hypot(s.x-x,s.z-z); if(d<S.r) s.nv-=S.men*(1-d/S.r)*(1.2-s.disc); } // gunners see it too
    for(const o of HOT[1-g.side]){ const d=Math.hypot(o.x-x,o.z-z); if(d<SHOCK.cheer.r) o.heart=Math.min(.1,o.heart+SHOCK.cheer.n*(1-d/SHOCK.cheer.r)*(sees(o.x,o.z,x,z)?1:SHOCK.unseen)); } }
  // May it come back, and where would it gather?
  const again=g=>g.routs<=g.kind.rally, backIn=g=>g.kind.back;
  function gather(g,x,z,hx,hz){ let b=null,bd=150; for(const l of LD) if(l.up&&l.side===g.side&&fit(l.s)&&!l.s.g){ const d=Math.hypot(l.s.x-x,l.s.z-z); if(d<bd){ bd=d; b=l; } } if(!b) return null; const s=b.s,a=s.yaw,k=.55,X=lerp(x,s.x-Math.sin(a)*16,k),Z=lerp(z,s.z-Math.cos(a)*16,k); for(const f of HOT[1-g.side]) if(boxGap(f,X,Z)<34) return null; return [X,Z]; }
  function back(g){ g.scare=g.wav=g.bleed=g.tire=0; g.m0=g.left; g.heart=.04; }

  /* ---------- one man ---------- */
  // What comes back with each thought, and how much the company and its leader take off a shock.
  const healing=s=>{ const g=s.g; return g?g.kind.heal*(g.on&&s.row>=0?1+.7*g.aura:1):1; };
  const share=s=>.5-.1*s.g.aura;
  const blasted=(s,k)=>{ if(k>.22) lower(s,Math.min(.02,k*SHOCK.blast)); };
  // Men in a company that is giving way look over the shoulder. Returns how far the head turns, or 0.
  const glance=s=>{ const g=s.g; if(!g||!g.on||g.wav<.35||s.row<0) return 0; const w=Math.sin(time*(.9+s.seed*.5)+s.seed*57); return w>1.05-g.wav*.7?(s.seed*17%1>.5?1.25:-1.25):0; };

  /* ---------- on the screen ---------- */
  const PX=(mx,x,y,r,c,line)=>{ mx.fillStyle=c; mx.beginPath(); mx.moveTo(x-r,y+r*.7); mx.lineTo(x-r,y-r*.57); mx.lineTo(x-r*.43,y); mx.lineTo(x,y-r); mx.lineTo(x+r*.43,y); mx.lineTo(x+r,y-r*.57); mx.lineTo(x+r,y+r*.7); mx.closePath(); if(line){ mx.lineWidth=2.5; mx.strokeStyle=line; mx.stroke(); } mx.fill(); };
  // Crowns for the leaders, a cross where one fell, and the ring of the news running outward.
  function map(mx,at,R,c,z){ for(const e of news){ const a=time-e.t; if(a>14) continue; const[x,y]=at(e.x,e.z); mx.strokeStyle=e.side?'#ffd24a':'#9ed4ff'; mx.globalAlpha=(1-a/14)*.7*Math.min(1,e.n); mx.lineWidth=2; mx.beginPath(); mx.arc(x,y,(a*FALL.news+4)*z,0,7); mx.stroke(); mx.globalAlpha=1-a/14; mx.lineWidth=3.5; mx.beginPath(); mx.moveTo(x-5,y-5); mx.lineTo(x+5,y+5); mx.moveTo(x+5,y-5); mx.lineTo(x-5,y+5); mx.stroke(); mx.globalAlpha=1; }
    for(const l of LD){ const s=l.s; if(!l.up||!live(s)) continue; let[x,y]=at(s.x,s.z),h=Math.hypot(x-c,y-c)||1; if(h>R-9){ if(l.sub) continue; const k=(R-9)/h; x=c+(x-c)*k; y=c+(y-c)*k; } PX(mx,x,y,l.sub?4.6:l.heir?5.4:7,l.side?'#ffd24a':'#aadcff',l.side?'#4a1206':'#06263f'); } }
  // Signs over the field: a company of yours near you that is giving way, and your commander when they are at his throat. Never more than three.
  let pool=null; const v=new THREE.Vector3();
  function signs(){ if(!pool){ pool=[]; for(let i=0;i<4;i++){ const e=document.createElement('div'); e.className='sign'; e.hidden=true; $('hud').append(e); pool.push(e); } } const L=[]; if(P.alive&&mode==='play'){ for(const g of HOT[0]){ if(g.wav<.55||g.near>40) continue; const d=Math.hypot(g.x-P.x,g.z-P.z); if(d<95) L.push({k:'sway',x:g.x,z:g.z,y:3.4,d,w:g.wav}); }
      L.sort((a,b)=>a.d-b.d); L.length=Math.min(3,L.length); for(const l of LD) if(!l.side&&l.up&&!l.sub&&live(l.s)){ const s=l.s,d=Math.hypot(s.x-P.x,s.z-P.z); l.hp0??=s.hp; if(d<80&&(s.td<3.5||time<9||s.hp<l.hp0*.5)) L.push({k:'crown',x:s.x,z:s.z,y:(s.d.h>2?3.2:2.5),d,w:s.hp<l.hp0*.5||s.td<3.5?1:0}); } }
    pool.forEach((e,i)=>{ const q=L[i]; if(!q){ e.hidden=true; return; } v.set(q.x,H(q.x,q.z)+q.y,q.z).project(camera); if(v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1){ e.hidden=true; return; } e.hidden=false; if(e.k!==q.k){ e.k=q.k; e.innerHTML=HUD.icon(q.k); } e.className='sign '+q.k+(q.w>.8?' hot':''); e.style.transform=`translate(${(v.x*.5+.5)*innerWidth}px,${(.5-v.y*.5)*innerHeight}px) scale(${clamp(1.25-q.d/110,.55,1.1)})`; }); }
  return {GRADE:SORT,KIND,DAY,PRESS,SHOCK,FALL,AURA,LEAD,muster,step,weigh,edge,pace:slowed,routed,again,backIn,gather,back,mend:healing,share,blasted,glance,post,fights,fell,map,signs,sees,get leaders(){ return LD; },get news(){ return news; }};
})();
