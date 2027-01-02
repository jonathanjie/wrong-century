# the man: face and build, chosen from MakeHuman's CC0 morph targets
from mh import *
import sys; WHO='gunner' if 'gunner' in sys.argv else 'marine'
BODY={'macrodetails/caucasian-male-young':.83,'macrodetails/caucasian-male-old':.17,'macrodetails/universal-male-young-maxmuscle-averageweight':.62,'macrodetails/universal-male-young-averagemuscle-averageweight':.38}
FACE={'head/head-square':.1,'head/head-rectangular':.1,'head/head-oval':.1,'chin/chin-width-max':.14,'chin/chin-bones-out':.34,'chin/chin-triangle':.2,'chin/chin-prominent-more':.25,'chin/chin-height-max':.1,'chin/chin-cleft-in':.35,'head/head-scale-horiz-less':.22,
 'eyebrows/eyebrows-trans-vert-less':.12,'eyebrows/eyebrows-trans-depth-more':.25,'eyebrows/eyebrows-angle-up':.1,'forehead/forehead-nubian-more':.1,'cheek/*cheek-bones-out':.22,'cheek/*cheek-volume-inflate':.18,
 'nose/nose-hump-morehump':.1,'nose/nose-width1-min':.15,'nose/nose-point-width-less':.1,'nose/nose-scale-horiz-decr':.1,'nose/nose-scale-vert-decr':.3,'nose/nose-point-up':.25,'nose/nose-trans-vert-up':.15,
 'eyes/*eye-height2-max':.16,'eyes/*eye-height1-max':.08,'eyes/*eye-eyefold-down':.12,'eyes/*eye-bag-out':.08,'eyes/*eye-size-big':.24,
 'mouth/mouth-upperlip-volume-deflate':.1,'mouth/mouth-lowerlip-volume-deflate':.1,'mouth/mouth-scale-horiz-incr':.12,'mouth/mouth-laugh-lines-in':.25,'mouth/mouth-trans-down':.1,'mouth/mouth-trans-forward':.25,'neck/neck-scale-horiz-more':.25,'neck/neck-scale-depth-more':.2,
 'expression/units/caucasian/mouth-compression':.2,'expression/units/caucasian/eyebrows-left-down':.10,'expression/units/caucasian/eyebrows-right-down':.12,'asym/asym-nose-1-l':.35,'asym/asym-jaw-2-r':.25,'asym/asym-eye-3-r':.3,'asym/asym-brown-1-l':.35}
if WHO=='gunner': # the machine gunner is another man: broader, darker, a little older
    BODY={'macrodetails/caucasian-male-young':.28,'macrodetails/african-male-young':.50,'macrodetails/african-male-old':.22,**{k:v for k,v in BODY.items() if 'universal' in k}}
    FACE={'head/head-square':.35,'head/head-oval':.1,'chin/chin-width-max':.25,'chin/chin-bones-out':.25,'chin/chin-prominent-more':.1,'chin/chin-height-max':.1,'head/head-scale-horiz-less':.12,'eyebrows/eyebrows-trans-vert-less':.15,'eyebrows/eyebrows-trans-depth-more':.3,'cheek/*cheek-bones-out':.3,'cheek/*cheek-volume-inflate':.12,
     'nose/nose-width1-min':.1,'nose/nose-scale-horiz-decr':.25,'nose/nose-scale-vert-decr':.15,'eyes/*eye-height2-max':.14,'eyes/*eye-height1-max':.06,'eyes/*eye-eyefold-down':.12,'eyes/*eye-bag-out':.10,'eyes/*eye-size-big':.2,'mouth/mouth-laugh-lines-in':.35,'mouth/mouth-upperlip-volume-deflate':.25,'mouth/mouth-lowerlip-volume-deflate':.25,'neck/neck-scale-horiz-more':.4,'neck/neck-scale-depth-more':.3,
     'expression/units/caucasian/mouth-compression':.25,'expression/units/caucasian/eyebrows-left-down':.12,'expression/units/caucasian/eyebrows-right-down':.10,'asym/asym-nose-1-l':.2,'asym/asym-jaw-2-r':.3,'asym/asym-eye-3-r':.25,'asym/asym-brown-1-l':.25}
def man(face=FACE):
    V=shape({**BODY,**face}); i=np.unique([x[0] for f in F['body'] for x in f]); k=1.83/np.ptp(V[i,1]); y=V[i,1].min(); return V,k,y
def fit(P,k,y): P=P*k; P[:,1]-=y*k; return P
