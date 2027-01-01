# M1 Abrams: a CC0 .blend from OpenGameArt, split into hull, wheels, tracks, turret, gun and dark fittings.
# usage: python3 tools/tank.py path/to/abrams.blend
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
import math
from mathutils import Matrix
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); dg=bpy.context.evaluated_depsgraph_get()
SKIP={'Cube.003','Plane.002','Cylinder.017','Cylinder.018','Cylinder.019','Cylinder.021','Cylinder.022'}
HULL={'Cube','Cube.004','Cube.005','Cube.006','Cube.007','Cube.008','Cube.010','Cube.011','Cube.012','Cylinder.023','Cylinder.024'}
S=Matrix.Diagonal((1.73,2.22,2.0,1)); ground=Matrix.Translation((-.095,0,.5)); piv=Matrix.Translation((-.095,-.1,-.36)); yaw=Matrix.Rotation(math.radians(24.8),4,'Z')
G={}
for o in list(bpy.data.objects):
    if o.type!='MESH' or o.name in SKIP: continue
    n=o.name; me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); z=min(v.co[2] for v in me.vertices)
    k='gun' if n=='Circle.020' else 'track' if n in('Cube.002','Cube.009') else 'hull' if n in HULL else 'wheel' if z<-.1 else 'dark' if n in('Circle.000','Cube.013','Circle.021') else 'tur'
    if k in('hull','track','wheel'): me.transform(S@ground)
    elif k!='gun': me.transform(S@yaw@piv)
    else:
        me.transform(yaw@piv); me.transform(Matrix.Rotation(math.radians(11.5),4,'X')); c=[v.co for v in me.vertices]
        me.transform(Matrix.Translation((-(min(v[0] for v in c)+max(v[0] for v in c))/2,-min(v[1] for v in c),-sum(v[2] for v in c)/len(c)))); me.transform(S); me.transform(Matrix.Translation((0,-5.4,0)))
    G.setdefault(k,[]).append(me)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
out={}
LIM=dict(hull=5000,wheel=4200,track=2600,tur=3500,gun=700,dark=900)
for k,ms in G.items():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in ms: m.materials.clear(); bpy.context.scene.collection.objects.link(bpy.data.objects.new(k,m))
    o=join(); dec(o,LIM[k]); V,N,U,T,_=arrays(o); print(k,V.min(0).round(2),V.max(0).round(2),len(T)); out['t_'+k]=pack(V,N,U*0,T)
save('tank',out)
