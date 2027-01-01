# 2K grounds, cloth, skin and shoes. Normal maps carry a third map in blue: height for grounds, shading for cloth.
# usage: surfaces.py <polyhaven dir> <ara3d-data textures dir>
import sys,os,numpy as np; from PIL import Image,ImageFilter
P,A=sys.argv[1:3]; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/')
op=lambda f,s=2048:Image.open(f).resize((s,s),Image.LANCZOS)
def nh(n,h,out,q=82):
    n=np.array(n.convert('RGB')); h=np.array(h.convert('L')).astype(float); lo,hi=np.percentile(h,[.5,99.5]); n[...,2]=np.clip((h-lo)/max(hi-lo,1)*255,0,255); Image.fromarray(n).save(O+out,quality=q,subsampling=0)
for k,t in dict(grass='forrest_ground_01',dirt='grass_path_2',mud='brown_mud_03',cliff='rock_face_03').items():
    op(f'{P}/{t}_Diffuse_2k.jpg').save(O+f'g_{k}.webp',quality=80,method=6); nh(op(f'{P}/{t}_nor_gl_2k.jpg'),op(f'{P}/{t}_Displacement_2k.jpg'),f'g_{k}_n.jpg',78)
op(f'{P}/snow_02_Diffuse_2k.jpg',1024).save(O+'g_snow.webp',quality=80); nh(op(f'{P}/snow_02_nor_gl_2k.jpg',1024),op(f'{P}/snow_02_Displacement_2k.jpg',1024),'g_snow_n.jpg')
# cloth: pale folds from the garment's own photo, fold direction from its normal map
d=np.array(op(f'{A}/outfit_male_casualsuit01_dye.jpg').convert('L')).astype(float); n=np.array(op(f'{A}/outfit_male_casualsuit01_normal.jpg').convert('RGB')); n[...,2]=np.clip(d,0,255)
z=635; x=10; y=2048-int((.685+.31)*2048); q=np.array(op(f'{A}/outfit_shoes01_normal.jpg',z).convert('RGB')); g=np.array(op(f'{A}/outfit_shoes01.jpg',z).convert('L')).astype(float); q[...,2]=np.clip(g*1.9,0,255); n[y:y+z,x:x+z]=q; Image.fromarray(n).save(O+'cloth.jpg',quality=84,subsampling=0)
op(f'{A}/skin_young_caucasian_male.jpg').save(O+'skin.webp',quality=84,method=6)
