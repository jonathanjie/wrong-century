// node rifle.js > rifle.json : reads the sniper's rifle out of the game's own sniper.js, piece by piece, so that the man on the title screen holds the very gun he fires in battle.
// Every piece is written down as it is asked for (outline, tube, ball, ring), not as triangles: gun.py builds it again with finer edges.
const fs=require('fs'),src=fs.readFileSync(require('path').join(__dirname,'../../sniper.js'),'utf8');
const a=src.indexOf('function gun(b,parts){'); if(a<0) throw Error('no rifle in sniper.js'); let i=src.indexOf('{',a),d=0,e=i; do{ if(src[e]==='{') d++; if(src[e]==='}') d--; e++; }while(d);
const L=[]; let part='';
class G{ constructor(o){ Object.assign(this,o); this.at=[0,0,0]; } translate(){ return this; } rotateY(){ return this; } scale(...s){ this.s=s; return this; } }
const THREE={Vector2:class{ constructor(x,y){ this.x=x; this.y=y; } },Shape:class{ constructor(p){ this.p=p.map(v=>[v.x,v.y]); } },
  ExtrudeGeometry:class extends G{ constructor(s,o){ super({k:'cut',p:s.p,w:o.depth+2*o.bevelThickness,e:o.bevelThickness}); } },TorusGeometry:class extends G{ constructor(r,t){ super({k:'ring',r,t}); } }};
const put=(g,col,x,y,z,o={})=>L.push({...g,part,col,at:[x,y,z],rx:o.rx||0,ry:o.ry||0,rz:o.rz||0,...(o.s?{s:o.s}:{}),...(o.raw?{n:o.raw}:{})});
const b={add:(g,c,x,y,z,o)=>{ const{at,...q}=g; put(q,c,x,y,z,o); },cyl:(r1,r0,h,c,x,y,z,o)=>put({k:'cyl',r1,r0,h},c,x,y,z,o),box:(w,h,d,c,x,y,z,o)=>put({k:'box',w,h,d},c,x,y,z,o),sph:(r,c,x,y,z,o)=>put({k:'ball',r},c,x,y,z,o),bone:(a,c,r0,r1,col,o)=>L.push({k:'bone',a,c,r0,r1,part,col})};
const gun=new Function('THREE','return '+src.slice(a,e))(THREE); for(part of['body','bolt','mag','brake','can','legs']) gun(b,{[part]:1}); console.log(JSON.stringify(L));
