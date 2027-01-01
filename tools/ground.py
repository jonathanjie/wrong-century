# More grounds for nature.js, in assets/nature: pebbles, fallen leaves, stubble and limestone. The second picture holds the slope in red and green and the height in blue.
# usage: ground.py <folder with tx/ of 2k Poly Haven pictures>
import sys,os,numpy as np; from PIL import Image
S=sys.argv[1]+'/tx/'; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/nature/')
for k,t,z,g in (('g_peb','rocky_trail',1024,1),('g_leaf','leaves_forest_ground',1024,1),('g_stub','withered_grass',1024,1),('g_lime','marble_cliff_03',1536,1),('g_lime2','marble_cliff_05',1024,1)):
    op=lambda e:Image.open(S+t+e).resize((z,z),Image.LANCZOS); op('_d.jpg').convert('RGB').save(O+k+'.webp',quality=78,method=6)
    n=np.array(op('_n.jpg').convert('RGB')); h=np.array(op('_h.jpg').convert('L')).astype(float); lo,hi=np.percentile(h,[.5,99.5]); n[...,2]=np.clip((h-lo)/max(hi-lo,1)*255,0,255); Image.fromarray(n).save(O+k+'_n.webp',quality=76,method=6)
    print(k,os.path.getsize(O+k+'.webp')//1000,os.path.getsize(O+k+'_n.webp')//1000,np.array(op('_d.jpg').convert('RGB')).mean((0,1)).round())
