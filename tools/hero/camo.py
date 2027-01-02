# Our own pixel camouflage: four colours, thresholded cloud noise on a grid of square cells, tiling.
import numpy as np
def noise(n,per,seed,ax=1.,ay=1.):
    r=np.random.default_rng(seed); px,py=int(per*ax),int(per*ay); g=r.random((py,px)); y=np.arange(n)/n*py;x=np.arange(n)/n*px; i=y.astype(int);j=x.astype(int);f=(y-i)[:,None];h=(x-j)[None]; f=f*f*(3-2*f);h=h*h*(3-2*h); a=g[np.ix_(i,j)];b=g[np.ix_(i,(j+1)%px)];c=g[np.ix_((i+1)%py,j)];d=g[np.ix_((i+1)%py,(j+1)%px)]; return (a*(1-h)+b*h)*(1-f)+(c*(1-h)+d*h)*f
def field(n,seed,lo=3,ax=1,ay=1.6): return noise(n,lo,seed,ax,ay)+.55*noise(n,lo*2,seed+1,ax,ay)+.38*noise(n,lo*4,seed+2,ax,ay)+.34*noise(n,lo*8,seed+3,ax,ay)+.34*noise(n,lo*16,seed+4)
# sRGB cloth colours, the ones the player's own sleeves have in battle
COL=np.array([[140,129,99],[88,97,66],[92,72,54],[46,47,40]])/255.
def tile(n=256,seed=11):
    "n cells a side; returns indices"
    q=lambda f,p:f>np.quantile(f,1-p); o=np.zeros((n,n),int); o[q(field(n,seed,5),.55)]=1; o[q(field(n,seed+20,6),.34)]=2; o[q(field(n,seed+40,7,1,1.9),.15)]=3
    r=np.random.default_rng(seed); m=r.random((n,n))<.10; o[m]=np.roll(o,(1,1),(0,1))[m]; return o
if __name__=='__main__':
    from PIL import Image; t=COL[tile()]; Image.fromarray((np.kron(t,np.ones((4,4,1)))*255).astype(np.uint8)).save('camo.png')
