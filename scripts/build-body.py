#!/usr/bin/env python3
"""Prépare le mannequin de la page Style > Ma coupe : écrit ui/src/lib/fit/body-data.js.

Source : le corps humain de MakeHuman / MPFB2 (licence CC0 1.0, domaine public), livré dans le paquet Python « anny ».
    pip download anny==0.6.2 --no-deps -d /tmp/anny && unzip -q /tmp/anny/anny-*.whl -d /tmp/anny/x
    python3 scripts/build-body.py /tmp/anny/x/anny/data/mpfb2

On garde la « combinaison » lisse (torse, bras, jambes, pieds) plus la tête et les mains, adoucies comme un
mannequin de vitrine. Bras et jambes sont rapprochés du corps. Unité : le décimètre. y vers le haut, z vers l'avant.
À relancer seulement pour changer le mannequin : le fichier produit est dans le dépôt.
"""
import base64, gzip, json, sys
from pathlib import Path
import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'ui/src/lib/fit/body-data.js'
ARM_DOWN, LEG_IN = np.radians(23), np.radians(5.5)

# ---------- lecture ----------
V, faces, group = [], {}, None
for line in open(SRC / '3dobjs/base.obj'):
    p = line.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': group = p[1]; faces.setdefault(group, [])
    elif p[0] == 'f': faces[group].append([int(x.split('/')[0]) - 1 for x in p[1:]])
V = np.array(V); N = len(V)

def target(name):
    d = np.zeros_like(V)
    for line in gzip.open(SRC / 'targets' / (name + '.target.gz'), 'rt'):
        q = line.split()
        if len(q) == 4 and q[0][0] != '#': d[int(q[0])] = [float(x) for x in q[1:]]
    return d

# ---------- formes de base et déformations ----------
base = {g: V + sum(target(f'macrodetails/{r}-{g}-young') for r in ('african', 'asian', 'caucasian')) / 3 for g in ('male', 'female')}
morphs = {}
for g in ('male', 'female'):
    for k in ('min', 'max'): morphs[f'{g}.{k}'] = target(f'macrodetails/universal-{g}-young-averagemuscle-{k}weight')
for key, path in {
    'chest': 'torso/measure-bust-circ', 'waist': 'torso/measure-waist-circ', 'hips': 'torso/measure-hips-circ',
    'shoulders': 'torso/measure-shoulder-dist', 'neck': 'neck/measure-neck-circ', 'biceps': 'arms/measure-upperarm-circ',
    'thigh': 'legs/measure-thigh-circ', 'legUp': 'legs/measure-upperleg-height', 'legLow': 'legs/measure-lowerleg-height',
    'armUp': 'arms/measure-upperarm-length', 'armLow': 'arms/measure-lowerarm-length',
}.items(): morphs[key] = (target(path + '-incr') - target(path + '-decr')) / 2

# ---------- sommets gardés ----------
W = json.load(open(SRC / 'rigs/standard/weights.default.json'))['weights']
def weight(test):
    w = np.zeros(N)
    for bone, pairs in W.items():
        if test(bone):
            for i, x in pairs: w[i] += x
    return w
hand = weight(lambda b: b.startswith(('wrist', 'metacarpal', 'finger')))
headBones = [b for b in W if not b.startswith(('neck', 'spine', 'root', 'pelvis', 'upper', 'lower', 'foot', 'toe', 'shoulder', 'clavicle', 'breast', 'wrist', 'metacarpal', 'finger'))]
head = weight(lambda b: b in headBones or b.startswith(('neck02', 'neck03')))
tights = faces['helper-tights']
tightIdx = np.array(sorted({i for q in tights for i in q}))

def adjacency(quads):
    adj = {}
    for q in quads:
        for a, b in zip(q, q[1:] + q[:1]): adj.setdefault(a, set()).add(b); adj.setdefault(b, set()).add(a)
    return adj
def smooth(X, adj, amount, steps):
    """Lissage linéaire : appliqué à l'identique aux formes de base et aux déformations."""
    idx = np.array(sorted(adj)); amt = amount[idx][:, None]
    n = max(len(adj[i]) for i in idx)
    nb = np.array([list(adj[i]) + [i] * (n - len(adj[i])) for i in idx]); cnt = np.array([len(adj[i]) for i in idx])[:, None]
    X = X.copy()
    for _ in range(steps):
        mean = (X[nb].sum(1) - (n - cnt) * X[idx]) / cnt
        X[idx] += amt * (mean - X[idx])
    return X

# corps (tête + mains) : seulement la composante extérieure
keep = (head > .5) | (hand > .35)
bodyFaces = [q for q in faces['body'] if any(keep[i] for i in q)]
def largest(quads):
    """Garde les grands morceaux d'un seul tenant (tête, mains)."""
    adj = adjacency(quads); seen, good = set(), set()
    for s in adj:
        if s in seen: continue
        st, comp = [s], set()
        while st:
            i = st.pop()
            if i in comp: continue
            comp.add(i); st.extend(adj[i] - comp)
        seen |= comp
        if len(comp) > 300: good |= comp
    return [q for q in quads if q[0] in good]
bodyFaces = largest(bodyFaces)
# visage de mannequin : on retire les creux (orbites, bouche, narines), cachés derrière une autre face quand on
# regarde de l'avant, puis on referme et on lisse avec le reste
B0 = base['male']; hd = [q for q in bodyFaces if min(head[i] for i in q) > .9]
T = np.array([[q[0], q[1], q[2]] for q in hd] + [[q[0], q[2], q[3]] for q in hd]); A, B, C = (B0[T[:, k]] for k in range(3))
det = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (B[:, 1] - A[:, 1]) * (C[:, 0] - A[:, 0])
hidden = set()
chin = 6.95
for q in hd:
    x, y, z = B0[q].mean(0)
    if y < chin or z < .75 or abs(x) > .6: continue
    with np.errstate(all='ignore'):
        u = ((x - A[:, 0]) * (C[:, 1] - A[:, 1]) - (y - A[:, 1]) * (C[:, 0] - A[:, 0])) / det
        v = ((B[:, 0] - A[:, 0]) * (y - A[:, 1]) - (B[:, 1] - A[:, 1]) * (x - A[:, 0])) / det
        front = A[:, 2] + u * (B[:, 2] - A[:, 2]) + v * (C[:, 2] - A[:, 2])
        if ((u >= 0) & (v >= 0) & (u + v <= 1) & (front > z + .03)).any(): hidden.add(tuple(q))
print('faces cachées retirées :', len(hidden), 'sur', len(hd), 'visage de', B0[[i for q in hd for i in q]].min(0).round(2), 'à', B0[[i for q in hd for i in q]].max(0).round(2))
bodyFaces = largest([q for q in bodyFaces if tuple(q) not in hidden])
def loops(quads):
    e = {}
    for q in quads:
        for a, b in zip(q, q[1:] + q[:1]): e[(a, b)] = 1
    nxt = {b: a for (a, b) in e if (b, a) not in e}; out = []
    while nxt:
        a = next(iter(nxt)); L = [a]; b = nxt.pop(a)
        while b != a and b in nxt: L.append(b); b = nxt.pop(b)
        out.append(L)
    return out
caps = []
for L in loops(bodyFaces):
    if min(head[L]) > .9 and base['male'][L][:, 1].mean() > chin:
        k = int(np.argmin(base['male'][L][:, 0])); L = L[k:] + L[:k]; i, j = 0, len(L) - 1
        while j - i > 1:  # bande en zigzag d'un coin à l'autre
            if j - i > 2: caps.append([L[i], L[i + 1], L[j - 1], L[j]]); i += 1; j -= 1
            else: caps.append([L[i], L[i + 1], L[j]]); i += 1
print('ouvertures refermées :', len(caps), 'faces')
bodyFaces += caps
adjB = adjacency(bodyFaces); adjT = adjacency(tights)
border = np.ones(N)
for adj, quads in ((adjB, bodyFaces), (adjT, tights)):  # les bords ne bougent pas
    e = {}
    for q in quads:
        for a, b in zip(q, q[1:] + q[:1]): k = (min(a, b), max(a, b)); e[k] = e.get(k, 0) + 1
    for (a, b), c in e.items():
        if c == 1: border[a] = border[b] = 0
m = base['male']
faceAmt = np.where(head > .5, .5, 0) * border
crotchY = m[tightIdx][np.abs(m[tightIdx, 0]) < .05][:, 1].min()
pelvis = np.clip(1 - np.abs(m[:, 1] - (crotchY + .55)) / 1.5, 0, 1) * np.clip(1 - (np.abs(m[:, 0]) - .5) / .5, 0, 1)
bodyAmt = (.12 + .45 * pelvis) * border
def soften(X):
    X = smooth(X, adjB, faceAmt, 24)
    return smooth(X, adjT, bodyAmt, 14)

# ---------- pose ----------
def joint(X, name): return X[sorted({i for q in faces['joint-' + name] for i in q})].mean(0)
def rotZ(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
POSE = []
for side, sgn, S in (('l', 1, '.L'), ('r', -1, '.R')):
    arm = weight(lambda b: b.endswith(S) and b.startswith(('upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger')))
    arm += .45 * weight(lambda b: b == 'shoulder01' + S)
    leg = weight(lambda b: b.endswith(S) and b.startswith(('upperleg', 'lowerleg', 'foot', 'toe')))
    foot = weight(lambda b: b.endswith(S) and b.startswith(('foot', 'toe')))
    POSE += [(f'{side}-shoulder', arm, rotZ(-sgn * ARM_DOWN)), (f'{side}-upper-leg', leg, rotZ(-sgn * LEG_IN)), (f'{side}-ankle', foot, rotZ(sgn * LEG_IN))]
allJoints = [k[6:] for k in faces if k.startswith('joint-')]
def pose(X, J):
    X = X.copy(); J = dict(J)
    for name, w, R in POSE:
        p = J[name]; w = w[:, None]
        X = X + w * ((X - p) @ R.T + p - X)
        side = name[0]
        chain = {'shoulder': ('elbow', 'hand'), 'upper-leg': ('knee', 'ankle'), 'ankle': ()}[name[2:]]
        for c in chain: k = f'{side}-{c}'; J[k] = (J[k] - p) @ R.T + p
    return X, J
need = [f'{s}-{j}' for s in 'lr' for j in ('shoulder', 'elbow', 'hand', 'upper-leg', 'knee', 'ankle')]
def finish(X):
    J = {k: joint(X, k) for k in need}
    return pose(soften(X), J)
B, JB = {}, {}
for g in base: B[g], JB[g] = finish(base[g])
D, JD = {}, {}
for k, d in morphs.items(): D[k], JD[k] = finish(d)  # tout est linéaire : une déformation suit le même chemin

# ---------- sommets et triangles de sortie ----------
used = np.array(sorted(set(tightIdx.tolist()) | {i for q in bodyFaces for i in q}))
remap = {int(v): i for i, v in enumerate(used)}
tri = lambda quads: [remap[i] for q in quads for i in (q[0], q[1], q[2], q[0], q[2], q[3])]
index = tri(tights) + tri(bodyFaces); nTights = len(tights) * 6
armW = np.zeros(N)
for name, w, _ in POSE:
    if 'shoulder' in name: armW = np.maximum(armW, np.clip(w, 0, 1))
limb = np.round(armW[used] * 100).astype(np.uint8)

# ---------- repères de mesure ----------
def hull2(P):
    P = sorted(map(tuple, P)); 
    def half(pts):
        h = []
        for p in pts:
            while len(h) > 1 and (h[-1][0]-h[-2][0])*(p[1]-h[-2][1]) - (h[-1][1]-h[-2][1])*(p[0]-h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    return np.array(half(P) + half(P[::-1]))
def perim(P): H = hull2(P); return np.linalg.norm(H - np.roll(H, 1, 0), axis=1).sum()
edges = sorted({(min(a, b), max(a, b)) for q in tights for a, b in zip(q, q[1:] + q[:1])})
def ring(X, o, n, ok):
    out = []
    for a, b in edges:
        if not (ok[a] and ok[b]): continue
        da, db = (X[a] - o) @ n, (X[b] - o) @ n
        if (da < 0) != (db < 0): out.append((a, b, da / (da - db)))
    return out
def pts(X, R): return np.array([X[a] * (1 - t) + X[b] * t for a, b, t in R])
marks = {}
Y = np.array([0, 1, 0.])
for g in base:
    X = B[g]; J = JB[g]; T = X[tightIdx]
    torso = armW < .5; mid = np.abs(T[:, 0]) < .06
    low = T[mid & (T[:, 1] < J['l-upper-leg'][1] + .5)]; crotch = low[low[:, 1].argmin()]
    girth = lambda y: perim(pts(X, ring(X, np.array([0, y, 0]), Y, torso))[:, [0, 2]])
    pit = J['l-shoulder'][1] - 1.35
    hy = max(np.arange(crotch[1] + .5, crotch[1] + 1.9, .05), key=girth)
    wy = min(np.arange(hy + 1.2, pit - 1.6, .05), key=girth)
    cy = max(np.arange(wy + 1.2, pit, .05), key=girth)
    R = {'chest': ring(X, np.array([0, cy, 0]), Y, torso), 'waist': ring(X, np.array([0, wy, 0]), Y, torso), 'hips': ring(X, np.array([0, hy, 0]), Y, torso)}
    left = X[:, 0] > 0
    R['thigh'] = ring(X, np.array([0, crotch[1] - .35, 0]), Y, left & torso)
    ax = J['l-elbow'] - J['l-shoulder']; ax /= np.linalg.norm(ax)
    R['biceps'] = ring(X, J['l-shoulder'] * .45 + J['l-elbow'] * .55, ax, left & (armW > .6))
    ridge = lambda x: T[(np.abs(T[:, 0] - x) < .22)][:, 1].max()
    near = lambda x: int(tightIdx[np.argmin(np.abs(T[:, 0] - x) * 2 + np.abs(T[:, 1] - ridge(x)) * 1.5)])
    P = {'acromion': near(J['l-shoulder'][0] * 1.06), 'neck': near(J['l-shoulder'][0] * .44), 'crotch': int(tightIdx[np.argmin(np.linalg.norm(T - crotch, axis=1))]),
         'top': int(used[np.argmax(X[used][:, 1])]), 'floor': int(tightIdx[np.argmin(T[:, 1])])}
    marks[g] = {'rings': {k: [[remap[a], remap[b], round(float(t), 3)] for a, b, t in r] for k, r in R.items()}, 'points': {k: remap[v] for k, v in P.items()}, 'axis': [round(float(x), 4) for x in ax]}
    s = 17.8 / (X[P['top'], 1] - X[P['floor'], 1]) * 10
    print(g, 'pour 178 cm :', {k: round(float(girth(y)) * s, 1) for k, y in (('chest', cy), ('waist', wy), ('hips', hy))}, 'thigh', round(perim(pts(X, R['thigh'])[:, [0, 2]]) * s, 1),
          'épaules', round(2 * X[P['acromion'], 0] * s, 1), 'entrejambe', round((X[P['crotch'], 1] - X[P['floor'], 1]) * s, 1), {k: len(r) for k, r in R.items()})

# ---------- écriture ----------
blob = bytearray(); head_ = {'n': len(used), 'nTights': nTights, 'marks': marks, 'parts': {}, 'joints': {}}
def put(name, arr, **extra):
    while len(blob) % 4: blob.append(0)
    head_['parts'][name] = {'o': len(blob), 'l': int(arr.size), 't': {'int16': 'i16', 'uint16': 'u16', 'int8': 'i8', 'uint8': 'u8'}[arr.dtype.name], **extra}
    blob.extend(arr.tobytes())
put('index', np.array(index, dtype=np.uint16)); put('arm', limb)
floor = {g: B[g][used][:, 1].min() for g in B}
def dense(name, A): s = float(np.abs(A).max()) / 32767; put(name, np.round(A / s).astype(np.int16).ravel(), s=s)
J2 = lambda J: {k: [round(float(x), 4) for x in v] for k, v in J.items()}
for g in B: dense(g, B[g][used]); head_['joints'][g] = J2(JB[g])
for k, d in D.items():
    head_['joints'][k] = J2(JD[k]); A = d[used]
    if '.' in k: dense(k, A); continue
    hit = np.where(np.abs(A).max(1) > .002)[0]; s = float(np.abs(A).max()) / 127
    put(k + ':i', hit.astype(np.uint16)); put(k, np.round(A[hit] / s).astype(np.int8).ravel(), s=s)
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("// Fichier produit par scripts/build-body.py : ne pas modifier à la main.\n// Corps humain MakeHuman / MPFB2, licence CC0 1.0 (domaine public).\nexport const head = " + json.dumps(head_, separators=(',', ':')) + ";\nexport const blob = '" + base64.b64encode(bytes(blob)).decode() + "';\n")
print('sommets', len(used), 'triangles', len(index) // 3, 'fichier', round(OUT.stat().st_size / 1024), 'Ko')
