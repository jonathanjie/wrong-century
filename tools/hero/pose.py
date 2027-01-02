# How he stands: joints, weapon in both hands, fingers closed until they touch it.
from face import *; from view import nrm,vnormals
import bpy
from mathutils.bvhtree import BVHTree; from mathutils import Vector
V,K,Y0=man(); B0=fit(V,K,Y0); BT=tris(F['body']); ry=lambda a:rot([0,1,0],a); rx=lambda a:rot([1,0,0],a); rz=lambda a:rot([0,0,1],a); D=np.radians
def frame(f,n): f=nrm(np.array(f,float)); n=np.array(n,float); n=nrm(n-f*(n@f)); return np.stack([f,n,np.cross(f,n)],1) # pointing, palm-facing, side
class Pose(Rig):
    def __init__(s): super().__init__(B0); s.abs={}; s.curl={}
    def restframe(s,S):
        H=s.H; w=H['wrist.'+S]; i,m,p=(H[f'finger{k}-1.{S}'] for k in(2,3,5)); n=np.cross(i-w,p-w)*(-1 if S=='L' else 1); return frame(m-w,n)
    def limb(s,a,b,c,end,tgt,pole,Re=None,mids=(),twist=.5):
        "two-bone reach: a=(hip/shoulder bones) b=(knee/elbow bones)"
        A,Bj,C=s.H[a[0]],s.H[b[0]],s.H[c]; P=s.P[a[0]]; L1,L2=np.linalg.norm(Bj-A),np.linalg.norm(C-Bj); d=tgt-P; dd=min(np.linalg.norm(d),(L1+L2)*.998); d=nrm(d); x=(L1*L1-L2*L2+dd*dd)/(2*dd); h=np.sqrt(max(0,L1*L1-x*x)); pole=np.array(pole,float); pole=nrm(pole-d*(pole@d)); E=P+d*x+pole*h; W=P+d*dd
        R1=between(s.R[BO[a[0]]['parent']]@(Bj-A),E-P)@s.R[BO[a[0]]['parent']]; R2=between(R1@(C-Bj),W-E)@R1
        for q in a: s.abs[q]=R1
        for q in b: s.abs[q]=R2
        if Re is not None:
            ax=nrm(W-E); M=Re@R2.T; v=np.array([M[2,1]-M[1,2],M[0,2]-M[2,0],M[1,0]-M[0,1]]); tw=2*np.arctan2(v@ax/2,1+np.trace(M))*1.0
            tw=2*np.arctan2((v@ax),(1+np.trace(M))); s.tw=np.degrees(tw)
            s.abs[b[0]]=rot(ax,tw*.52)@R2; s.abs[b[-1]]=rot(ax,tw*.80)@R2; s.abs[c]=Re; s.abs[a[-1]]=rot(nrm(E-P),tw*.26)@R1 # the turn of the hand is shared by the whole arm, or the sleeve is wrung like a towel
        s.solve(); return E,W
    def hand(s,S,at,point,palm,pole,grip,spread=0,hold=None):
        "put the palm at a place on the weapon: pointing direction, where the palm faces; grip: curls per finger"
        R=frame(point,palm)@s.restframe(S).T; w=s.H['wrist.'+S]; m=s.H['finger3-1.'+S]; pn=s.restframe(S)[:,1]; off=(m-w)*.72+pn*.022; E,W=s.limb(['upperarm01.'+S,'upperarm02.'+S],['lowerarm01.'+S,'lowerarm02.'+S],'wrist.'+S,None,np.array(at)-R@off,pole,R); print(S,'twist',round(s.tw),'reach',np.linalg.norm(W-(np.array(at)-R@off)).round(3)); s.Hd=getattr(s,'Hd',{}); s.Hd[S]=(R,pn)
        s.fingers(S,grip,hold)
    def fingers(s,S,grip,hold):
        R,pn=s.Hd[S]; H=s.H
        side=s.restframe(S)[:,2]; sg=1
        for f in range(1,6):
            M=R; g=grip[f-1]
            if isinstance(g[0],(tuple,list)): sp,g=g
            else: sp=(0,0)
            for q in(1,2,3):
                b=f'finger{f}-{q}.{S}'; fd=nrm(s.T[b]-H[b]); ax=nrm(np.cross(fd,pn)) # turning about this bends the finger towards the palm
                if f==1: ax=nrm(ax*.55+nrm(pn-fd*(pn@fd))*(.85 if S=='L' else -.85)) if q==1 else ax
                if q==1: M=R@rot(pn,D(sp[0]))
                best=g[q-1]
                if hold and best is None: # close until the pad of this bone touches
                    best=-10
                    for a in np.arange(-10,100,4):
                        s.abs[b]=M@rot(ax,D(a)); [s.abs.pop(f'finger{f}-{r}.{S}',0) for r in range(q+1,4)]; s.solve(); p0=s.P[b]; p1=s.R[b]@(s.T[b]-H[b])+p0; d=min(hold.find_nearest(Vector(p0+(p1-p0)*t))[3] for t in(.35,.6,.85,1.))
                        best=a
                        if d<.0105-(q-1)*.0008: break
                M=M@rot(ax,D(best)); s.abs[b]=M
            s.solve()
def bvh(Vs,Ts): return BVHTree.FromPolygons(np.asarray(Vs).tolist(),np.asarray(Ts).tolist())
class Weapon:
    def __init__(s,butt,dirn,up,local_butt): f=nrm(np.array(dirn,float)); u=np.array(up,float); u=nrm(u-f*(u@f)); s.R=np.stack([np.cross(u,f),u,f],1); s.o=np.array(butt)-s.R@np.array(local_butt)
    def __call__(s,p): return np.asarray(p)@s.R.T+s.o
    def d(s,v): return s.R@np.array(v,float)
def legs(p,S,foot,toe,pole):
    for s_,(x,y,z),t in((S[0],foot[0],toe[0]),(S[1],foot[1],toe[1])): p.limb(['upperleg01.'+s_,'upperleg02.'+s_],['lowerleg01.'+s_,'lowerleg02.'+s_],'foot.'+s_,None,np.array([x,y,z]),pole[s_],ry(D(t))); p.abs['lowerleg01.'+s_]=p.abs['lowerleg02.'+s_]=p.abs['lowerleg01.'+s_]; p.solve()
def m4():
    d=np.load('m4.npz'); G=d['V']*[-1,1,-1]; return G,d['N']*[-1,1,-1],d['U'],d['T']
def marine():
    p=Pose(); p.loc.update({'root':ry(D(-4)),'spine05':rz(D(-1.5))@ry(D(3)),'spine03':rx(D(3))@rz(D(2)),'spine02':rx(D(2)),'spine01':rx(D(1)),'neck01':rx(D(-3))@ry(D(5)),'neck02':ry(D(5)),'head':rx(D(-1))@ry(D(6))@rz(D(-2)),'clavicle.R':ry(D(-0.0))@rz(D(-2.6))@rz(D(-1.5))@ry(D(8)),'clavicle.L':ry(D(1.0))@ry(D(-16))}); p.off['root']=np.array([-.025,-.012,.0]); p.solve()
    legs(p,'LR',[(.165,.078,.10),(-.135,.078,-.07)],[24,-16],{'L':(.35,0,1),'R':(-.25,0,1)})
    w=Weapon((-0.239,1.391,0.161),(0.499,-0.348,0.587),(-0.061,0.8,0.5),(0,.005,-.318)); G,N,U,T=m4(); p.w=w; from gun import launcher; from solid import merge; HV,HT=merge((w(G),T),*[(w(v),t) for v,t in launcher()]); h=bvh(HV,HT)
    p.hand('R',w((-.008,-.05,-.116)),w.d((.1,-.38,.92)),w.d((1,.05,.2)),(-0.561,-1.077,-0.375),[((0,0),(38,30,25)),((0,0),(4,10,10)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None))],hold=h)
    p.hand('L',w((.004,-.079,.262)),w.d((-.8,.0,.6)),w.d((.12,1,0)),(0.453,-1.02,-0.312),[((0,0),(0,18,14)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None))],hold=h)
    return p,[(HV,HT,(.18,.18,.19))]
def gunner():
    p=Pose(); p.loc.update({'root':ry(D(3)),'spine05':rz(D(1.5))@ry(D(-2)),'spine03':rx(D(1))@rz(D(-2)),'spine02':rx(D(1))@ry(D(-3)),'spine01':rx(D(1)),'neck01':rx(D(-2))@ry(D(6)),'neck02':ry(D(6)),'head':rx(D(1))@ry(D(8))@rz(D(2)),'clavicle.R':ry(D(-2.1))@rz(D(0.1))@ry(D(4)),'clavicle.L':ry(D(3.7))@ry(D(-12))@rz(D(-2))}); p.off['root']=np.array([.02,-.014,0]); p.solve()
    legs(p,'LR',[(.175,.078,-.02),(-.155,.078,.07)],[22,-20],{'L':(.3,0,1),'R':(-.3,0,1)})
    w=Weapon((-0.361,1.353,0.177),(1.194,-0.492,0.64),(-0.474,1,0.3),(0,-.06,-.475)); p.w=w; from gun import mg; from solid import merge; g=mg(); HV,HT=merge(*[(w(v),t) for v,t in g.values()]); h=bvh(HV,HT)
    p.hand('R',w((-.008,-.088,-.118)),w.d((.1,-.38,.92)),w.d((1,.05,.2)),(-1.174,-0.886,-1.269),[((0,0),(38,30,25)),((0,0),(4,10,10)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None))],hold=h)
    p.hand('L',w((.004,-.053,.30)),w.d((-.72,.0,.69)),w.d((.12,1,0)),(0.394,-1.693,-0.177),[((0,0),(0,18,14)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None))],hold=h)
    return p,[(HV,HT,(.18,.18,.19))]
def sniper():
    "weight on his right leg, the long rifle low across him: butt under the right forearm, muzzle down and to his left"
    p=Pose(); p.loc.update({'root':ry(D(-7)),'spine05':rz(D(2))@ry(D(2)),'spine03':rx(D(2))@rz(D(-1.5)),'spine02':rx(D(3))@ry(D(2)),'spine01':rx(D(2)),'neck01':rx(D(1))@ry(D(3)),'neck02':ry(D(5)),'head':rx(D(2))@ry(D(7))@rz(D(-3)),**CLAV}); p.off['root']=np.array([-.03,-.016,.0]); p.solve()
    legs(p,'LR',[(.185,.078,.12),(-.115,.078,-.06)],[30,-12],{'L':(.45,0,1),'R':(-.25,0,1)})
    w=Weapon(*GUNAT); p.w=w; from gun import rifle; from solid import merge; HV,HT=merge(*[(w(v),t) for (q,_),(v,t) in rifle().items() if q!='can']); h=bvh(HV,HT)
    p.hand('R',w(RAT[0]),w.d(RAT[1]),w.d(RAT[2]),POLE[0],[((0,0),(38,30,25)),((0,0),(4,10,10)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None))],hold=h)
    p.hand('L',w(LAT[0]),w.d(LAT[1]),w.d(LAT[2]),POLE[1],[((0,0),(0,18,14)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None)),((0,0),(None,None,None))],hold=h)
    return p,[(HV,HT,(.18,.18,.19))]
RAT=((-.008,-.066,-.114),(.075,.13,.93),(1,.05,.2)); LAT=((.030,-.026,.217),(-.46,-.233,.744),(-.9,-.04,.164)); GUNAT=((-.4124,1.3048,.0802),(.7186,-.5034,.48),(-.2906,1,.2521),(0,-.06,-.49)); POLE=((-1.074,-1.506,-1.515),(.724,-2.167,-.291)); CLAV={'clavicle.R':ry(D(4.2)),'clavicle.L':ry(D(-10))}
if __name__=='__main__':
    from view import *
    import sys; p,g=globals()[sys.argv[1]](); X=p.skin(B0,W0); m=[(X,BT,(.8,.62,.52))]+g
    c=p.w((0,-.05,0)); sheet([view(m,None,eye=e,tgt=t,fov=f,W=w_,H=620) for e,t,f,w_ in(((.5,1.2,4.6),(0,.95,0),26,420),((-3.8,1.3,2.5),(0,.95,0),26,420),(c+[1,.3,.9],c,28,520),(c+[-1.1,.3,.6],c,28,520))],'p_'+sys.argv[1]+'.png')
