# Renders trees and grass to transparent pictures, lit softly, for use as cards in the distance.
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__)); from common import *
S,i,view=sys.argv[1]+'/',sys.argv[2],float(sys.argv[3]); out=sys.argv[4]; size=int(sys.argv[5])
reset(); bpy.ops.import_scene.gltf(filepath=S+f'ph/{i}/{i}.gltf'); sc=bpy.context.scene
ms=[o for o in sc.objects if o.type=='MESH']; print([(o.name,tuple(round(x,2) for x in o.dimensions),tuple(round(x,2) for x in o.location)) for o in ms][:12])
if len(sys.argv)>6:
    k=sys.argv[6].split(',')
    for o in ms:
        if not any(o.name.endswith(x) for x in k): o.hide_render=True
    ms=[o for o in ms if not o.hide_render]
    for j,o in enumerate(ms): o.location=(j*.12-.06*len(ms)+.06,0,0)
bpy.context.view_layer.update(); P=np.array([o.matrix_world@Vector(c) for o in ms for c in o.bound_box]); lo,hi=P.min(0),P.max(0); c=(lo+hi)/2; w=max(hi[2]-lo[2],np.hypot(hi[0]-lo[0],hi[1]-lo[1])*.85 if size>600 else hi[0]-lo[0]); print('SIZE',lo,hi,w)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); cam.data.type='ORTHO'; cam.data.ortho_scale=w; a=np.radians(view); cam.location=(c[0]+np.sin(a)*40,c[1]-np.cos(a)*40,lo[2]+w/2); cam.rotation_euler=(np.pi/2,0,a); cam.data.clip_end=200; sc.camera=cam
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.85
s=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); s.data.energy=1.6; s.rotation_euler=(.6,.3,a); sc.collection.objects.link(s)
sc.render.engine='CYCLES'; sc.cycles.samples=28; sc.cycles.use_denoising=False; sc.cycles.transparent_max_bounces=24; sc.cycles.max_bounces=4; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.resolution_x=sc.render.resolution_y=size; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
