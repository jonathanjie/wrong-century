"""The horse as a distance function: body from the cleaned scan (horse_scan.py), lower legs, hooves and face modelled here. Sizes and joints as in the game: back 1.65 m, ears 2.25 m."""
import numpy as np,os
from sdf import *
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt
_G=None
def grid():
    global _G
    if _G is None:
        d=np.load(os.environ.get('WORK','/tmp/')+'hgrid.npz'); D=[]
        for k in'LR':
            q=d[k]; u=np.isnan(q); i=distance_transform_edt(u,return_distances=False,return_indices=True); D.append(np.clip(np.where(u,np.sign(q[tuple(i)])*.07,q),-.07,.07)) # far from the skin: inside or outside, as the nearest known place
        lo,h=d['lo'],float(d['h']); Z=lo[2]+np.arange(q.shape[2])*h; Y=(lo[1]+np.arange(q.shape[1])*h)[:,None]; X=(lo[0]+np.arange(q.shape[0])*h)[:,None,None]; w=sm(-.45,-.15,Z)*.5; D=D[0]*(1-w)+D[1]*w
        zb=np.interp(Y,[.6,.9,1.0,1.2,1.42,1.5,1.58],[-1.22,-1.30,-1.35,-1.395,-1.385,-1.42,-1.6]); cut=np.maximum(np.maximum(zb-Z,np.abs(X)-.125),np.maximum(.40-Y,Y-1.57))  # the tail of the statue
        cut=np.maximum(zb-Z,0)*0+np.minimum(np.minimum(Z-zb,1),1); inr=(np.abs(X)<.13)&(Y>.40)&(Y<1.57); D=np.where(inr,np.maximum(D,-cut*1.0),D); a=gaussian_filter(D,1.3); b=gaussian_filter(D,2.1); c=gaussian_filter(D,(2.,4.,4.)); hd=sm(.62,.74,Z)*sm(1.5,1.6,Y+.35*(Z-.6)); w=sm(.07,.02,np.abs(X))*(1-hd)*sm(-.35,-.15,Z); D=(a*hd+b*(1-hd))*(1-w)+c*w; _G=(D.astype(F),lo.astype(F),h)
    return _G
def scan(P):
    D,lo,h=grid(); return map_coordinates(D,((P-lo)/h).T,order=1,mode='nearest')
FX,HX=.168,.163
def hoof(P,cx,zf,zb,yc=.088):
    """wall of the foot, longer at the toe than the heel"""
    y=P[:,1]; f=zf+(yc-y)*.80; b=zb+(yc-y)*.22; c=(f+b)/2; r=(f-b)/2; w=r*.86+.002; q=np.sqrt(((P[:,0]-cx)/w)**2+((P[:,2]-c)/r)**2); d=(q-1)*w*.85; return smax(smax(d,y-yc+(P[:,2]-c)*-.13,.012),-y,.008)
def legs(P):
    f=cap(P,(FX-.004,.80,.035),(FX,.55,.052),.070,.045,.86); f=smin(f,ell(P,(FX,.505,.060),(.046,.064,.046)),.03); f=smin(f,ell(P,(FX-.004,.535,.018),(.02,.032,.028)),.03); f=smin(f,cap(P,(FX,.475,.064),(FX,.25,.070),.030,.0275),.04); f=smin(f,cap(P,(FX,.49,.024),(FX,.235,.034),.0205,.020,.85),.03)
    f=smin(f,ell(P,(FX,.215,.066),(.035,.042,.040)),.03); f=smin(f,ell(P,(FX,.198,.034),(.024,.028,.022)),.025); f=smin(f,cap(P,(FX,.2,.072),(FX,.10,.118),.032,.036),.03); f=smin(f,hoof(P,FX,.170,.072),.014)
    g=cap(P,(HX-.002,.86,-1.245),(HX,.65,-1.262),.066,.044,.8); g=smin(g,ell(P,(HX,.60,-1.258),(.042,.085,.052)),.04); g=smin(g,cap(P,(HX-.004,.90,-1.335),(HX,.675,-1.325),.024,.021),.03); g=smin(g,ell(P,(HX,.668,-1.322),(.024,.036,.028)),.02); g=smin(g,cap(P,(HX,.55,-1.248),(HX,.265,-1.236),.033,.030),.04); g=smin(g,cap(P,(HX,.65,-1.312),(HX,.25,-1.277),.0225,.021,.85),.03)
    g=smin(g,ell(P,(HX,.225,-1.240),(.036,.044,.042)),.03); g=smin(g,ell(P,(HX,.206,-1.274),(.024,.03,.022)),.025); g=smin(g,cap(P,(HX,.21,-1.235),(HX,.10,-1.182),.033,.036),.03); g=smin(g,hoof(P,HX,-1.130,-1.226),.014); return f,g
AX=np.array([.90,.10,.42]); AX/=np.linalg.norm(AX); EYE=np.array([.1005,1.990,.921])
def body(p):
    P=p.copy(); P[:,0]=np.abs(P[:,0]); y,z=P[:,1],P[:,2]; d=scan(P); f,g=legs(P); k=z>-.5
    w=np.where(k,sm(.52,.73,y),sm(.60,.92,y)); d=d*w+np.where(k,f,g)*(1-w)
    d=smin(d,ell(P,(.055,1.27,-1.20),(.125,.31,.19)),.08) # between the thighs, where the statue's tail was joined
    d=smin(d,ell(P,(.0,1.52,-1.37),(.045,.05,.07),rx=-30),.05) # root of the tail
    return d
def face(P,d):
    d=smin(d,cap(P,(.1005,1.925,.925),(.071,1.80,.962),.007,.003),.045)          # crest of the cheek
    d=smin(d,cap(P,(.095,2.016,.952),(.114,2.019,.893),.010,.011),.03); d=smin(d,cap(P,(.102,1.962,.945),(.113,1.962,.90),.005,.006),.025)            # brow
    d=smin(d,cap(P,(.022,1.665,1.046),(.046,1.640,1.028),.012,.012),.03); d=smin(d,cap(P,(.053,1.625,1.02),(.045,1.592,1.018),.010,.010),.025)  # wings of the nostril
    d=smax(d,-cap(P,(.040,1.632,1.052),(.050,1.604,1.034),.0115,.0085),.008)   # nostril
    d=smax(d,-cap(P,(.0,1.567,1.02),(.052,1.598,.958),.0032,.0028),.006)      # mouth
    d=smin(d,ell(P,(0,1.560,.965),(.026,.022,.026)),.03)                       # chin
    e=P-EYE.astype(F); r=np.sqrt((e*e*np.array([1,1.35,1],F)).sum(1)); return smax(d,.0235-r,.010)
def full(p):
    P=p.copy(); P[:,0]=np.abs(P[:,0]); d=body(P); m=(P[:,1]>1.45)&(P[:,2]>.6)
    if m.any(): d=d.copy(); d[m]=face(P[m],d[m])
    return d
def onskin(y,z,out=0.,n=40):
    """x of the left side at a height and place"""
    y=np.atleast_1d(np.asarray(y,float)); z=np.broadcast_to(z,y.shape); a=np.zeros(len(y)); b=np.full(len(y),.45)
    for _ in range(22): m=(a+b)/2; i=body(np.stack([m,y,z],1).astype(F))<0; a=np.where(i,m,a); b=np.where(i,b,m)
    return a+out
def ear(nu,nv,side):
    """leaf-shaped cup, opening forwards and out; side 0 inside, 1 outside"""
    u=np.linspace(-1,1,nu+1); v=np.linspace(0,1,nv+1); U,Vv=np.meshgrid(u,v,indexing='ij'); base=np.array([.052,2.145,.865]); up=np.array([.16,.97,.16]); up/=np.linalg.norm(up); fw=np.array([.45,-.10,.88]); fw-=up*(fw@up); fw/=np.linalg.norm(fw); sd=np.cross(up,fw)
    w=.033*np.interp(Vv,[0,.12,.35,.6,.8,.92,1],[.72,.9,1.0,.86,.56,.28,.03]); th=U*(2.25-1.15*Vv); c=base+up*(Vv*.165)[...,None]; P=c+sd*(w*np.sin(th))[...,None]-fw*(w*.9*np.cos(th)-w*.2)[...,None]+fw*(.03*Vv**2)[...,None]; P+=-up*(.02*(np.abs(U)**3)*(1-Vv)*0)[...,None]
    N=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-9; out=P-c; N*=np.sign((N*out).sum(2).sum()); P=P+N*(.0022 if side else -.0008)*np.clip((1-np.abs(U))*8,0,1)[...,None]*np.clip((1-Vv)*8,0,1)[...,None]; N=N if side else -N
    i=(np.arange(nu)[:,None]*(nv+1)+np.arange(nv)[None]).ravel(); T=np.concatenate([np.stack([i,i+1,i+nv+2],1),np.stack([i,i+nv+2,i+nv+1],1)]); Q=P.reshape(-1,3); M=N.reshape(-1,3); k=(np.cross(Q[T[:,1]]-Q[T[:,0]],Q[T[:,2]]-Q[T[:,0]])*M[T[:,0]]).sum(); return Q,M,(T if k>0 else T[:,::-1]),U.ravel(),Vv.ravel()

def eyeball(n=10):
    f=np.cross([0,1,0],AX); f/=np.linalg.norm(f); u=np.cross(AX,f); th=np.linspace(0,1.6,n//2+1); ph=np.linspace(0,2*np.pi,n+1); N=AX[None,None]*np.cos(th)[:,None,None]+(f[None,None]*np.cos(ph)[None,:,None]+u[None,None]*np.sin(ph)[None,:,None])*np.sin(th)[:,None,None]; P=EYE+N*.0212; i=(np.arange(n//2)[:,None]*(n+1)+np.arange(n)[None]).ravel(); T=np.concatenate([np.stack([i,i+n+2,i+1],1),np.stack([i,i+n+1,i+n+2],1)]); P=P.reshape(-1,3); N=N.reshape(-1,3); k=(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])*N[T[:,0]]).sum(); return P,N,(T if k>0 else T[:,::-1])
def lid(up,n):
    f=np.cross([0,1,0],AX); f/=np.linalg.norm(f); u=np.cross(AX,f); t=np.linspace(-1,1,n+1); h=(.0150 if up else -.0146)*np.sqrt(np.maximum(0,1-np.abs(t)**2.4))-.004*t; x=t*.0262; d=np.sqrt(np.maximum(0,.0225**2-h*h-(x*.75)**2)); return EYE+f*x[:,None]+u*h[:,None]+AX*(d-.0006)[:,None],np.interp(np.abs(t),[0,.8,1],[.0074,.0066,.0045])
