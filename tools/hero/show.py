from gear import *
C=dict(cover=(.42,.44,.32),black=(.1,.1,.1),polymer=(.2,.19,.17),steel=(.4,.4,.4),metal=(.15,.15,.15),velcro=(.38,.36,.26),coyote=(.5,.42,.3),web=(.52,.44,.32),rubber=(.12,.12,.12),foam=(.1,.1,.1),cup=(.35,.33,.24),cordura=(.47,.39,.28),magazine=(.25,.25,.26),loopgrey=(.5,.5,.48),hose=(.25,.28,.2),boot=(.45,.36,.25),sole=(.25,.2,.15),shirt=(.4,.43,.3),glove=(.2,.19,.17),lens=(.3,.1,.05),skin=(.8,.62,.52),lace=(.5,.42,.3))
if __name__=='__main__':
    k=Kit(); helmet(k); headset(k); chinstrap(k); carrier(k); belt(k); extras(k); holster(k); knees(k); boots(k)
    ms=[(B0,BT,(.8,.62,.52))]+[(p['V'],p['T'],C[p['mat']]) for p in k.p]
    for v,c in(): P,ff,_,_,_=garment('clothes/'+v,V); ms.append((fit(P,K,Y0),tris(ff),c))
    print(sum(len(p['T']) for p in k.p)); c=np.array((0,1.15,.0)); sheet([view(ms,None,eye=c+e,tgt=c,fov=29,W=430,H=560) for e in(np.array([0,.1,1.7]),np.array([1.2,.1,1.2]),np.array([1.7,.1,-.6]),np.array([-1.5,.1,.5]))],'k1.png')
    c=np.array((0,.3,.0)); sheet([view(ms,None,eye=c+e,tgt=c,fov=29,W=430,H=480) for e in(np.array([0,.1,1.7]),np.array([1.2,.1,1.2]),np.array([.9,.3,-1.4]),np.array([-1.5,.1,.5]))],'k2.png')
