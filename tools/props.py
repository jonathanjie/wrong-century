# Horse, rifle, rocks, crate: joined, scaled, decimated, with their own textures.
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__)); from common import *
S=sys.argv[1]+'/'; out={}
from PIL import Image
A=os.path.join(os.path.dirname(__file__),'../assets/')
def jpg(src,dst,size,q=86): im=Image.open(src).convert('RGB'); im.thumbnail((size,size)); im.save(A+dst,quality=q)
bpy.ops.wm.open_mainfile(filepath=S+'dl/horse/horse.blend')
for o in list(bpy.data.objects):
    print('horse obj',o.name,o.type,len(o.data.polygons) if o.type=='MESH' else '',[m.type for m in o.modifiers],tuple(round(x,2) for x in o.dimensions))
dg=bpy.context.evaluated_depsgraph_get()
for o in [o for o in bpy.data.objects if o.type=='MESH']:
    m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=m
o=join()
for p in o.data.polygons: p.use_smooth=True
import copy
co=np.array([v.co for v in o.data.vertices]); print('horse bounds',co.min(0),co.max(0)); np.save(S+'horse.npy',co)
for lod,n in(('hi',4200),('lo',700)):
    d=o.copy(); d.data=o.data.copy(); bpy.context.collection.objects.link(d); dec(d,n); V,N,U,T,_=arrays(d); out['horse_'+lod]=(V,N,U,T); bpy.data.objects.remove(d)
jpg(S+'dl/horse/horse_diffuse.png','horse.jpg',1024)
reset(); bpy.ops.import_scene.fbx(filepath=S+'dl/m4a/M4A1/M4A1.fbx'); print([ (o.name,len(o.data.polygons)) for o in bpy.data.objects if o.type=='MESH']); o=join(); V,N,U,T,_=arrays(o); print('m4 bounds',V.min(0),V.max(0),len(T)); out['m4']=(V,N,U,T)
d=o.copy(); d.data=o.data.copy(); bpy.context.collection.objects.link(d); dec(d,900); out['m4_lo']=arrays(d)[:4]
for a,b in(('Base_Color','c'),('Normal','n')): jpg(S+f'dl/m4a/M4A1/M4A1_{a}.png',f'm4_{b}.jpg',1024,90)
r=Image.open(S+'dl/m4a/M4A1/M4A1_Roughness.png').convert('L').resize((1024,1024)); m=Image.open(S+'dl/m4a/M4A1/M4A1_Metallic.png').convert('L').resize((1024,1024)); Image.merge('RGB',(Image.new('L',(1024,1024),255),r,m)).save(A+'m4_orm.jpg',quality=88)
for i,n in(('rock_07',1400),('rock_09',1400),('namaqualand_boulder_05',1600),('old_military_crate',3000)):
    reset(); bpy.ops.import_scene.gltf(filepath=S+f'ph/{i}/{i}.gltf'); ms=[o for o in bpy.data.objects if o.type=='MESH']
    if 'crate' in i:
        print([o.name for o in ms]); 
        for o in ms[1:]: bpy.data.objects.remove(o)
    o=join(); dec(o,n); V,N,U,T,_=arrays(o); k=i.split('_')[0]+i[-2:]; k='crate' if 'crate' in i else k; c=(V.min(0)+V.max(0))/2; c[1]=V[:,1].min(); V=V-c; V=V/np.abs(V).max() if k!='crate' else V; print(k,V.min(0),V.max(0)); out[k]=(V,N,U,T)
    t=[f for f in os.listdir(S+f'ph/{i}/textures')]; df=[f for f in t if 'diff' in f][0]; nf=[f for f in t if 'nor' in f][0]; jpg(S+f'ph/{i}/textures/{df}',k+'_c.jpg',1024,80); jpg(S+f'ph/{i}/textures/{nf}',k+'_n.jpg',1024,82)
save('props',{k:pack(*v) for k,v in out.items()})
