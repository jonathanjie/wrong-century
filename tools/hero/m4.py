# the CC0 carbine, as plain arrays
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); from common import *
reset(); bpy.ops.import_scene.fbx(filepath=os.environ['HERO_SRC']+'/M4A1/M4A1.fbx'); print([(o.name,len(o.data.polygons)) for o in bpy.data.objects if o.type=='MESH']); o=join(); V,N,U,T,_=arrays(o); print(V.min(0),V.max(0),len(T)); np.savez('m4.npz',V=V,N=N,U=U,T=T)
