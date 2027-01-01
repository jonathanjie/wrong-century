"""Motion capture -> assets/motion.js

Reads BVH files from the CMU motion capture database and refits them to the game's soldier: 11 body bones, 2 feet and
the right hand, which carries the weapon. Run: python3 -I tools/motion.py <folder of .bvh files> assets/motion.js

Every bone is stored as a frame in the soldier's own space (he faces +z, his left is +x): Y runs along the bone, X is the
hinge of the knee, elbow or toes. anim.js turns these into bone matrices for whichever pose a model was sculpted in.
Walks and runs are cut to one cycle that starts with the left foot furthest forward and has the right at the half.
"""
import base64, json, os, sys
import numpy as np

# The soldier, in metres (see bodyBones in units.js). Used here only to put his feet on the ground.
HIP, KNEE, ANKLE = np.array([.095, -.025, 0]), .411, .432
SOLE = np.array([[0, -.085, -.05], [0, -.085, .12], [0, -.083, .17]])  # heel, ball, toe from the ankle
ROOT_Y = .945
FPS = 30

def load(path):
    names, par, off, chan, stack, cur = [], [], [], [], [], -1
    it = iter(open(path, errors='replace').read().split('\n'))
    for l in it:
        t = l.split()
        if not t: continue
        if t[0] in ('ROOT', 'JOINT', 'End'):
            names.append(t[1] if t[0] != 'End' else 'end'); par.append(stack[-1] if stack else -1); off.append([0, 0, 0]); chan.append([]); cur = len(names) - 1
        elif t[0] == '{': stack.append(cur)
        elif t[0] == '}': stack.pop()
        elif t[0] == 'OFFSET': off[cur] = [float(v) for v in t[1:4]]
        elif t[0] == 'CHANNELS': chan[cur] = t[2:]
        elif t[0] == 'MOTION': break
    n = int(next(it).split()[1]); next(it)
    D = np.array([[float(v) for v in next(it).split()] for _ in range(n)]); off = np.array(off)
    R = np.zeros((n, len(names), 3, 3)); P = np.zeros((n, len(names), 3)); c = 0
    for j in range(len(names)):
        r = np.tile(np.eye(3), (n, 1, 1)); p = np.tile(off[j], (n, 1))
        for ch in chan[j]:
            v = D[:, c]; c += 1; ax = 'XYZ'.index(ch[0])
            if 'pos' in ch: p[:, ax] = v + off[j][ax]; continue
            a = np.radians(v); m = np.tile(np.eye(3), (n, 1, 1)); k, l = (ax + 1) % 3, (ax + 2) % 3
            m[:, k, k] = m[:, l, l] = np.cos(a); m[:, k, l] = -np.sin(a); m[:, l, k] = np.sin(a); r = r @ m
        q = par[j]
        if q < 0: R[:, j], P[:, j] = r, p
        else: R[:, j] = R[:, q] @ r; P[:, j] = P[:, q] + np.einsum('nij,nj->ni', R[:, q], p)
    ix = {k: i for i, k in enumerate(names)}
    return R[1:], P[1:], ix, off  # the first frame is an added T-pose

unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def frame(y, x):
    y = unit(y); x = unit(x - y * (x * y).sum(-1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)
def smooth(a, s):
    if s <= 0: return a
    k = np.exp(-.5 * (np.arange(-int(3 * s), int(3 * s) + 1) / s) ** 2); k /= k.sum(); h = len(k) // 2
    b = np.concatenate([np.repeat(a[:1], h, 0), a, np.repeat(a[-1:], h, 0)]); return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, b)
def quat(M):
    """Rotation matrices (..., 3, 3) to quaternions x, y, z, w"""
    m = M.reshape(-1, 3, 3); K = np.zeros((len(m), 4, 4)); t = lambda i, j: m[:, i, j]
    K[:, 0, 0] = t(0,0)-t(1,1)-t(2,2); K[:, 1, 1] = t(1,1)-t(0,0)-t(2,2); K[:, 2, 2] = t(2,2)-t(0,0)-t(1,1); K[:, 3, 3] = t(0,0)+t(1,1)+t(2,2)
    K[:, 0, 1] = K[:, 1, 0] = t(1,0)+t(0,1); K[:, 0, 2] = K[:, 2, 0] = t(2,0)+t(0,2); K[:, 1, 2] = K[:, 2, 1] = t(2,1)+t(1,2)
    K[:, 0, 3] = K[:, 3, 0] = t(2,1)-t(1,2); K[:, 1, 3] = K[:, 3, 1] = t(0,2)-t(2,0); K[:, 2, 3] = K[:, 3, 2] = t(1,0)-t(0,1)
    return np.linalg.eigh(K)[1][:, :, -1].reshape(M.shape[:-2] + (4,))
def mat(q):
    x, y, z, w = np.moveaxis(unit(q), -1, 0)
    return np.stack([1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y), 2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x), 2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)], -1).reshape(q.shape[:-1] + (3, 3))
def unflip(q):
    q = q.copy()
    for i in range(1, len(q)): q[i] *= np.where((q[i] * q[i-1]).sum(-1, keepdims=True) < 0, -1, 1)
    return q

def soles(F, root):
    """Heel, ball and toe of both feet for the soldier, given bone frames and the pelvis position."""
    out = []
    for s, th, sh, ft in ((1, 7, 8, 11), (-1, 9, 10, 12)):
        an = root + np.einsum('nij,j->ni', F[:, 0], HIP * [s, 1, 1]) + F[:, th, :, 1] * KNEE + F[:, sh, :, 1] * ANKLE
        M = np.stack([F[:, ft, :, 0], F[:, ft, :, 2] * -1, F[:, ft, :, 1]], -1)  # across, up, along
        out.append(an[:, None] + np.einsum('nij,kj->nki', M, SOLE))
    return np.stack(out, 1)

def fit(path, face, mirror=False):
    R, P, ix, off = load(path); g = lambda n: R[:, ix[n]]; p = lambda n: P[:, ix[n]]
    at = lambda n, v: np.einsum('nij,j->ni', g(n), np.array(v, float))
    def limb(a, b, c, jn, h0):
        u, f = unit(p(b) - p(a)), unit(p(c) - p(b)); H = at(jn, h0); h = np.cross(u, f); h = .3 * H + h - np.minimum(0, (h * H).sum(-1, keepdims=True)) * H; return frame(u, h), frame(f, h)  # a knee that is locked back must not turn the thigh round
    aL, fL = limb('LeftArm', 'LeftForeArm', 'LeftHand', 'LeftArm', (0, -1, 0)); aR, fR = limb('RightArm', 'RightForeArm', 'RightHand', 'RightArm', (0, 1, 0))
    tL, sL = limb('LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftUpLeg', (1, 0, 0)); tR, sR = limb('RightUpLeg', 'RightLeg', 'RightFoot', 'RightUpLeg', (1, 0, 0))
    foot = lambda n: frame(at(n, (0, 0, 1)), at(n, (1, 0, 0)))
    w = at('RightHand', (-.6, 0, .8)); hand = frame(w, np.cross(w, at('RightHand', (-1, 0, 0))))
    F = np.stack([g('Hips'), g('Spine1'), g('Head'), aL, fL, aR, fR, tL, sL, tR, sR, foot('LeftFoot'), foot('RightFoot'), hand], 1)
    k = (KNEE + ANKLE) / (np.linalg.norm(off[ix['LeftLeg']]) + np.linalg.norm(off[ix['LeftFoot']])); root = p('Hips') * k
    # height of the real man's feet: how far off the ground ours should be
    an = np.stack([p('LeftFoot'), p('RightFoot')], 1) * k; A = F[:, 11:13]; M = np.stack([A[..., 0], -A[..., 2], A[..., 1]], -1)
    low = (an[:, :, None] + np.einsum('nfij,kj->nfki', M, SOLE))[..., 1].min((1, 2))
    # face +z
    d = face(F, root); a = np.arctan2(d[0], d[2]); c, s = np.cos(a), np.sin(a); Y = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); F = Y @ F; root = root @ Y.T
    if mirror:
        S = np.diag([-1., 1, 1]); F = S @ F @ S; root = root * [-1, 1, 1]  # X stays the hinge because both sides of it flip
        F = F[:, [0, 1, 2, 5, 6, 3, 4, 9, 10, 7, 8, 12, 11, 13]]
    return F, root, low

def ground(F, root, low, floor, sm):
    """Set the pelvis height so that the lowest sole is where the real one was."""
    r = root.copy(); r[:, 1] = 0; y = np.maximum(0, low - floor) - soles(F, r)[..., 1].min((1, 2)); r[:, 1] = smooth(y[:, None], sm)[:, 0] - ROOT_Y; return r

def resample(F, root, t):
    q = unflip(quat(F)); i = np.clip(np.floor(t).astype(int), 0, len(q) - 2); u = np.clip(t - i, 0, 1)
    return unit(q[i] * (1 - u)[:, None, None] + q[i+1] * u[:, None, None]), root[i] * (1 - u)[:, None] + root[i+1] * u[:, None]

def mixq(a, b, w): b = b * np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1); return unit(a * (1 - w) + b * w)

def gait(path, n, back=False, pickc=None):
    travel = lambda F, r: (r[-1] - r[0]) * (-1 if back else 1)
    F, root, low = fit(path, travel); floor = np.percentile(low, 6); root = ground(F, root, low, floor, 2)
    h = np.zeros_like(root); S = soles(F, h)[:, :, 0, 2]  # how far ahead each heel is
    dv = lambda i, j: np.abs(F[i] - F[j]).sum((-1, -2)).mean()
    N = len(F); pk = lambda f, lo, hi: lo + int(np.argmax(S[lo:hi, f])); best = None
    peaks = [i for i in range(8, N - 8) if S[i, 0] == S[max(0, i-25):i+26, 0].max()]
    for a in peaks:
        for b in peaks:
            if 55 < b - a < 190:
                e = dv(a, b) + .02 * abs(np.abs(root[b] - root[a])[1]); best = min(best or (9e9,), (e, a, b))
    if best is None:  # a short run: cut wherever it repeats best, then turn the cycle round to start at the left foot
        for a in range(2, N - 62):
            for b in range(a + 60, min(N - 2, a + 120)): best = min(best or (9e9,), (dv(a, b) + 2 * np.abs((F[a+1] - F[a-1]) - (F[b+1] - F[b-1])).sum((-1, -2)).mean(), a, b))
        e, a, b = best; T = b - a; q1, r1 = resample(F, root, np.arange(a, b + 1).astype(float)); d = unflip(np.stack([q1[0], q1[-1]])); d = d[1] - d[0]; q1 = unflip(q1); w = np.arange(T + 1) / T
        q1 = unit(q1 - d[None] * (w - .5)[:, None, None]); L = r1[-1] - r1[0]; r1[:, 1] -= w * L[1]; L[1] = 0; s1 = int(np.argmax(S[a:b, 0]))
        F = mat(np.concatenate([q1[:-1]] * 3)); root = np.concatenate([r1[:-1] + L * i for i in range(3)]); a = s1 + T; S = soles(F, np.zeros_like(root))[:, :, 0, 2]; b = a + T; N = len(F); best = e, a, b
    e, a, b = best; m = pk(1, a + (b - a) // 4, b - (b - a) // 4); T = b - a
    u = np.arange(n) / n; t = np.where(u < .5, a + (m - a) * u * 2, m + (b - m) * (u * 2 - 1)); q, r = resample(F, root, t)
    # close the loop: ease the last third towards what came before the first frame, or the first towards what follows the last
    if a >= T * .3:
        q0, r0 = resample(F, root, t - T); w = np.clip((u - .7) / .3, 0, 1); w = (w * w * (3 - 2 * w))[:, None]; D = root[b] - root[a]
        q = mixq(q, q0, w[:, :, None]); r = r * (1 - w) + (r0 + D) * w
    elif b + T * .3 < N:
        q0, r0 = resample(F, root, t + T); w = np.clip((.3 - u) / .3, 0, 1); w = (w * w * (3 - 2 * w))[:, None]; D = root[b] - root[a]
        q = mixq(q, q0, w[:, :, None]); r = r * (1 - w) + (r0 - D) * w
    else:  # no spare footage: share the difference out over the cycle
        q1, r1 = resample(F, root, np.array([a, b], float)); w = (u - .5)[:, None, None]; d = q1[1] * np.where((q1[0] * q1[1]).sum(-1, keepdims=True) < 0, -1, 1) - q1[0]; q = unit(unflip(q) * np.sign((unflip(q)[:1] * q1[0]).sum(-1, keepdims=True)) - d[None] * w)
    L = (root[b] - root[a]); r = r - u[:, None] * (L * [1, 0, 1]); r = r - r.mean(0) * [1, 0, 1]
    r[:, 1] -= u * (L[1]); F2 = mat(q); path2 = r + u[:, None] * np.array([0, 0, L[2]])
    # report: how fast the planted foot moves
    s = soles(F2, path2 + [0, ROOT_Y, 0]); lo = s[..., 1].min(2); sl = []
    for i in range(n - 1):
        f = lo[i].argmin(); k = s[i, f, :, 1].argmin()
        if lo[i, f] < .02: sl.append(np.linalg.norm((s[i+1, f, k] - s[i, f, k])[[0, 2]]) * n / (T / 120))
    print(f'{os.path.basename(path)}: cycle {T/120:.2f}s stride {abs(L[2]):.2f}m speed {abs(L[2])*120/T:.2f}m/s loop error {e:.3f} foot slip {np.median(sl) if sl else 0:.2f}m/s lowest sole {lo.min():.3f}..{lo.min(1).max():.3f}')
    return dict(q=q, r=r, L=abs(L[2]), T=T / 120)

def hips(F, root): return F[:, 0, :, 2].mean(0) + F[:, 1, :, 2].mean(0)
def clip(path, a, b, face=hips, loop=0, fps=FPS, mirror=False, yaw=0, keep=0):
    fc = lambda F, r: (lambda d: np.array([np.cos(yaw) * d[0] + np.sin(yaw) * d[2], 0, np.cos(yaw) * d[2] - np.sin(yaw) * d[0]]))(face(F[a:b], r[a:b]))
    F, root, low = fit(path, fc, mirror); root = ground(F, root, low, np.percentile(low, 10), 4)
    t = np.arange(a, b, 120 / fps); q, r = resample(F, root, t)
    if loop:
        k = int(loop * fps); w = (np.arange(k) + 1) / (k + 1); w = (w * w * (3 - 2 * w))[:, None]; n = len(q) - k
        q = np.concatenate([mixq(q[n:], q[:k], w[:, :, None]), q[k:n]]); r = np.concatenate([r[n:] * (1 - w) + r[:k] * w, r[k:n]])
    r = r - r[:max(1, 1 if keep else len(r))].mean(0) * [1, 0, 1]
    print(f'{os.path.basename(path)} {a}-{b}: {len(q)} frames, height {r[:,1].min()+ROOT_Y:.2f}..{r[:,1].max()+ROOT_Y:.2f}')
    return dict(q=q, r=r, L=0, T=len(q) / fps)

if __name__ == '__main__':
    src, out = sys.argv[1:3]; f = lambda n: os.path.join(src, n + '.bvh')
    bow = lambda F, r: ((F[:, 3, :, 1] + F[:, 4, :, 1]) * [1, 0, 1])[-len(F) // 3:].mean(0)  # he faces along the arm that holds the bow
    C = {
        'walk0': gait(f('07_01'), 32), 'walk1': gait(f('16_15'), 32), 'walk2': gait(f('35_01'), 32),
        'jog0': gait(f('16_35'), 32), 'jog1': gait(f('35_17'), 32), 'jog2': gait(f('02_03'), 32),
        'run0': gait(f('09_03'), 32), 'run1': gait(f('16_46'), 32), 'run2': gait(f('09_09'), 32), 'back0': gait(f('111_01'), 32, True),
        'idle0': clip(f('111_28'), 1, 400, loop=1, fps=10), 'idle1': clip(f('77_02'), 20, 900, loop=1, fps=10), 'idle2': clip(f('137_28'), 1, 480, loop=1, fps=10),
        'ready0': clip(f('140_07'), 60, 1180, loop=1, fps=12), 'ready1': clip(f('140_06'), 2192, 3500, loop=1, fps=12),
        'swing0': clip(f('02_08'), 150, 330, lambda F, r: np.array([0, 0, 1.]) @ F[:, 1].mean(0).T), 'swing1': clip(f('02_08'), 745, 905),
        'chop0': clip(f('79_01'), 300, 400), 'chop1': clip(f('02_07'), 300, 500),
        'bow': clip(f('79_86'), 290, 530, bow, fps=15), 'gun': clip(f('80_03'), 250, 400, yaw=.45, fps=10),
        'duck0': clip(f('77_09'), 600, 840, fps=15), 'duck1': clip(f('77_09'), 150, 310, fps=15),
    }
    J = {}
    for k, c in C.items():
        q = unflip(c['q']); J[k] = dict(n=len(q), L=round(float(c['L']), 3), T=round(float(c['T']), 3), q=base64.b64encode(np.round(q * 32767).astype('<i2').tobytes()).decode(), r=base64.b64encode(np.round(c['r'] * 16384).clip(-32767, 32767).astype('<i2').tobytes()).decode())
    open(out, 'w').write('// Motion capture from the CMU database (mocap.cs.cmu.edu), refitted by tools/motion.py\nconst MOTION=' + json.dumps(J, separators=(',', ':')) + ';\n'); print(os.path.getsize(out) // 1024, 'KB')
