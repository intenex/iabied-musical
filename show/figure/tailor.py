#!/usr/bin/env python3
"""Cut clothes around the bodies that body.py fitted, and write what the engine drapes.

    ref/gnm/venv/bin/python show/figure/tailor.py            everything
    ref/gnm/venv/bin/python show/figure/tailor.py felix      one performer

A garment is a smooth shell a few millimetres off the body (`ease`), trimmed by cut lines (`cuts`), remeshed into even
triangles. The engine (show/figure/cloth.hpp) hangs it, and every crease comes from there. Units are millimetres.
"""
import json, struct, sys, numpy as np
from pathlib import Path
from scipy import ndimage, sparse
from scipy.spatial import cKDTree
from skimage import measure
import pymeshlab

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
from body import BONES, BUILD, fit, gnm
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
bell = lambda x: np.exp(-x*x)

def tris(q): return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def normals(v, f):
    n = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]])
    out = np.zeros_like(v)
    for k in range(3): np.add.at(out, f[:, k], n)
    return out/np.maximum(1e-9, np.linalg.norm(out, axis=1, keepdims=True))
def compact(v, f, *more):
    used = np.unique(f); m = -np.ones(len(v), int); m[used] = np.arange(len(used))
    return (v[used], m[f], *[a[used] for a in more])
def midpoint(v, f, *more):
    """Split every triangle in four."""
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
    u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(3, -1)+len(v)
    out = [np.concatenate([a, .5*(a[u[:, 0]]+a[u[:, 1]])]) for a in (v, *more)]
    a, b, c = inv
    F = np.concatenate([np.stack([f[:, 0], a, c], 1), np.stack([f[:, 1], b, a], 1), np.stack([f[:, 2], c, b], 1), np.stack([a, b, c], 1)])
    return (out[0], F, *out[1:])

class Form:
    """A performer's body in the cutting pose."""
    def __init__(self, role, fitted):
        self.role = role
        self.v = fitted['v']; self.f = tris(fitted['f']); self.w = fitted['w']; self.J = {b: fitted['joints'][b] for b in BONES}
        self.k = (self.J['UPPER_L'][1]-self.J['HIPS'][1])/348.   # against June
        w = self.w
        keep = (w[:, 4] < .92) & (w[:, 5+9] < .55) & (w[:, 24+9] < .55)
        # the outside skin only: no mouth, eyes or teeth
        fk = keep[self.f].all(1)
        v, f, w = compact(self.v, self.f[fk], self.w)
        v, f, w = self.largest(v, f, w)
        self.skin = (v, f, w)
        dv, df, dw = midpoint(v, f, w)
        self.dense = (dv, df, dw, normals(dv, df)); self.tree = cKDTree(dv)
    @staticmethod
    def largest(v, f, w):
        a = sparse.coo_matrix((np.ones(3*len(f)), (f.ravel(), f[:, [1, 2, 0]].ravel())), (len(v), len(v)))
        n, lab = sparse.csgraph.connected_components(a, False)
        best = np.argmax(np.bincount(lab))
        return compact(v, f[lab[f[:, 0]] == best], w)
    def distance(self, p):
        dv, _, _, dn = self.dense
        d, i = self.tree.query(p, k=3, workers=-1)
        s = np.einsum('ijk,ijk->ij', p[:, None]-dv[i], dn[i]).mean(1)
        return np.where(np.abs(d[:, 0]) < 16, s, np.sign(s)*d[:, 0])
    def weights(self, p):
        """Which bones carry a point, spread softly enough for cloth."""
        dv, _, dw, _ = self.dense
        d, i = self.tree.query(p, k=24, workers=-1)
        s = 1/(d*d+36)
        w = np.einsum('ij,ijk->ik', s/s.sum(1, keepdims=True), dw[i])
        return w

def shell(form, lo, hi, ease, blur, cell):
    """The surface `ease(p)` millimetres off the body once its hollows are bridged."""
    n = np.ceil((np.array(hi)-lo)/cell).astype(int)+1
    ax = [lo[i]+cell*np.arange(n[i]) for i in range(3)]
    g = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    d = form.distance(g)
    raw = np.clip(d, -90, 90).reshape(n)
    soft = ndimage.gaussian_filter(raw, blur/cell)
    # Blurring shrinks what sticks out; give that back, keep what it fills in.
    d2 = np.minimum(soft, raw)
    d2 = ndimage.gaussian_filter(d2, .5*blur/cell)
    field = d2-ease(g).reshape(n)
    v, f, _, _ = measure.marching_cubes(field, 0, spacing=(cell,)*3)
    v += np.array(lo)
    n_ = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]])
    c = v[f].mean(1)
    # Face outwards.
    probe = form.distance(c+4*n_/np.linalg.norm(n_, axis=1, keepdims=True))-form.distance(c)
    if np.median(probe) < 0: f = f[:, ::-1]
    return v, f

def clip(v, f, c):
    """Cut a mesh along c = 0 and keep c > 0."""
    c = np.where(np.abs(c) < 1e-6, 1e-6, c)
    s = c[f] > 0; n = s.sum(1)
    out = [f[n == 3]]; V = [v]; base = len(v); cuts = {}
    new = []
    def cross(a, b):
        k = (min(a, b), max(a, b))
        if k not in cuts:
            t = c[a]/(c[a]-c[b]); cuts[k] = base+len(new); new.append(v[a]+t*(v[b]-v[a]))
        return cuts[k]
    add = []
    for t, q in zip(f[(n > 0) & (n < 3)], s[(n > 0) & (n < 3)]):
        if q.sum() == 1:
            i = int(np.argmax(q)); a, b, d = t[i], t[(i+1) % 3], t[(i+2) % 3]
            add.append([a, cross(a, b), cross(a, d)])
        else:
            i = int(np.argmin(q)); a, b, d = t[i], t[(i+1) % 3], t[(i+2) % 3]
            x, y = cross(a, b), cross(a, d)
            add += [[x, b, d], [x, d, y]]
    if new: V.append(np.array(new))
    if add: out.append(np.array(add))
    return compact(np.concatenate(V), np.concatenate(out))

def even(v, f, edge, rounds=9):
    ms = pymeshlab.MeshSet()
    ms.add_mesh(pymeshlab.Mesh(v, f))
    ms.meshing_remove_duplicate_vertices(); ms.meshing_merge_close_vertices(threshold=pymeshlab.PureValue(.35)); ms.meshing_remove_null_faces()
    ms.meshing_isotropic_explicit_remeshing(iterations=rounds, targetlen=pymeshlab.PureValue(edge), featuredeg=60, checksurfdist=False)
    ms.meshing_repair_non_manifold_edges(); ms.meshing_repair_non_manifold_vertices()
    m = ms.current_mesh(); v, f = m.vertex_matrix(), m.face_matrix()
    a = sparse.coo_matrix((np.ones(3*len(f)), (f.ravel(), f[:, [1, 2, 0]].ravel())), (len(v), len(v)))
    n, lab = sparse.csgraph.connected_components(a, False)
    big = np.bincount(lab) > .04*len(v)
    return compact(v, f[big[lab[f[:, 0]]]])

# ------------------------------------------------------------ what the solver needs
def edges_of(f):
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
    return np.unique(e, axis=0, return_counts=True)
def creases(v, f):
    """Every pair of triangles, with the weights that measure how far they are from lying flat."""
    seen = {}
    for t in f:
        for k in range(3):
            a, b, c = t[k], t[(k+1) % 3], t[(k+2) % 3]
            seen.setdefault((min(a, b), max(a, b)), []).append(c)
    q = np.array([[a, b, *o] for (a, b), o in seen.items() if len(o) == 2])
    x0, x1, x2, x3 = (v[q[:, i]] for i in range(4))
    cot = lambda a, b: np.clip(np.einsum('ij,ij->i', a, b)/np.maximum(1e-6, np.linalg.norm(np.cross(a, b), axis=1)), -3, 6)
    e = x1-x0
    c01, c02 = cot(e, x2-x0), cot(e, x3-x0); c03, c04 = cot(-e, x2-x1), cot(-e, x3-x1)
    A = .5*(np.linalg.norm(np.cross(e, x2-x0), axis=1)+np.linalg.norm(np.cross(e, x3-x0), axis=1))
    k = np.stack([c03+c04, c01+c02, -c01-c03, -c02-c04], 1)*np.sqrt(3/np.maximum(A, 1))[:, None]
    return q, k
def holds(v, f, reach):
    """Pairs of points about `reach` apart along the cloth: together they keep it from stretching under its own weight."""
    e, _ = edges_of(f); l = np.linalg.norm(v[e[:, 0]]-v[e[:, 1]], axis=1)
    m = sparse.coo_matrix((np.r_[l, l], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v), len(v))).tocsr()
    out = {}
    d = sparse.csgraph.dijkstra(m, limit=reach*1.25)
    rng = np.random.default_rng(3)
    for i in range(len(v)):
        c = np.where((d[i] > reach*.85) & (d[i] < reach*1.2))[0]
        if not len(c): continue
        rng.shuffle(c)
        # six directions, evenly spread
        r = v[c]-v[i]; r /= np.linalg.norm(r, axis=1, keepdims=True); pick = [0]
        for _ in range(min(5, len(c)-1)): pick.append(int(np.argmin((r@r[pick].T).max(1))))
        for j in c[pick]: out[(min(i, j), max(i, j))] = d[i][j]
    k = np.array(list(out.keys())); chord = np.linalg.norm(v[k[:, 0]]-v[k[:, 1]], axis=1)
    return k, np.clip(np.array(list(out.values()))*.955, chord*1.005, chord*1.08)

def loop(v, f):
    """One round of Loop subdivision, as weights on the cloth's own points."""
    e, count = edges_of(f); n = len(v); ne = len(e); key = {tuple(a): i for i, a in enumerate(e)}
    opp = [[] for _ in range(ne)]
    fe = np.zeros_like(f)
    for i, t in enumerate(f):
        for k in range(3):
            a, b, c = t[k], t[(k+1) % 3], t[(k+2) % 3]; j = key[(min(a, b), max(a, b))]; opp[j].append(c); fe[i, k] = j
    R, C, W = [], [], []
    def put(r, c, w): R.append(r); C.append(c); W.append(w)
    near = [[] for _ in range(n)]; rim = [[] for _ in range(n)]
    for i, (a, b) in enumerate(e):
        near[a].append(b); near[b].append(a)
        if count[i] == 1: rim[a].append(b); rim[b].append(a)
    for i in range(n):
        if rim[i]:
            put(i, i, .75)
            for j in rim[i][:2]: put(i, j, .125)
        else:
            k = len(near[i]); beta = 3/16 if k == 3 else 3/(8*k)
            put(i, i, 1-k*beta)
            for j in near[i]: put(i, j, beta)
    for i, (a, b) in enumerate(e):
        if count[i] == 2:
            put(n+i, a, .375); put(n+i, b, .375)
            for c in opp[i]: put(n+i, c, .125)
        else: put(n+i, a, .5); put(n+i, b, .5)
    S = sparse.csr_matrix((W, (R, C)), (n+ne, n)); S.sum_duplicates()
    a, b, c = (fe[:, k]+n for k in range(3))
    F = np.concatenate([np.stack([f[:, 0], a, c], 1), np.stack([f[:, 1], b, a], 1), np.stack([f[:, 2], c, b], 1), np.stack([a, b, c], 1)])
    return S, F
def rims(f):
    """The open edges of a mesh as ordered loops."""
    d = {}
    seen = set(map(tuple, np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])))
    for a, b in seen:
        if (b, a) not in seen: d[a] = b
    out = []
    while d:
        a, b = d.popitem(); line = [a]
        while b in d: line.append(b); b = d.pop(b)
        out.append(line)
    return out

def flatten(v, f, start, rounds=60):
    """Lay a piece flat with as little stretch as possible: the paper pattern it could have been cut from."""
    vv, ff, uv = compact(v, f, start)
    e1 = vv[ff[:, 1]]-vv[ff[:, 0]]; e2 = vv[ff[:, 2]]-vv[ff[:, 0]]
    l = np.linalg.norm(e1, axis=1); x = e1/l[:, None]; n = np.cross(e1, e2); A = np.linalg.norm(n, axis=1); n /= np.maximum(A, 1e-9)[:, None]
    y = np.cross(n, x)
    P = np.zeros((len(ff), 3, 2)); P[:, 1, 0] = l; P[:, 2, 0] = (e2*x).sum(1); P[:, 2, 1] = (e2*y).sum(1)
    cot = np.zeros((len(ff), 3))
    for k in range(3):
        a, b = P[:, (k+1) % 3]-P[:, k], P[:, (k+2) % 3]-P[:, k]
        cot[:, k] = np.clip((a*b).sum(1)/np.maximum(1e-6, np.abs(a[:, 0]*b[:, 1]-a[:, 1]*b[:, 0])), .02, 20)
    I, Jc, Wt = [], [], []
    for k in range(3):
        i, j = ff[:, (k+1) % 3], ff[:, (k+2) % 3]; I += [i, j]; Jc += [j, i]; Wt += [cot[:, k]]*2
    I, Jc, Wt = map(np.concatenate, (I, Jc, Wt)); N = len(vv)
    L = sparse.coo_matrix((-Wt, (I, Jc)), (N, N)).tocsr(); L = L-sparse.diags(np.asarray(L.sum(1)).ravel())
    solve = sparse.linalg.factorized((L+sparse.diags(np.full(N, 1e-7))).tocsc())
    for _ in range(rounds):
        U = uv[ff]
        M = np.zeros((len(ff), 2, 2))
        for k in range(3):
            i, j = (k+1) % 3, (k+2) % 3
            M += cot[:, k, None, None]*np.einsum('ni,nj->nij', U[:, i]-U[:, j], P[:, i]-P[:, j])
        a, b = M[:, 0, 0]+M[:, 1, 1], M[:, 1, 0]-M[:, 0, 1]; r = np.maximum(1e-9, np.hypot(a, b)); c, s_ = a/r, b/r
        rhs = np.zeros((N, 2))
        for k in range(3):
            i, j = (k+1) % 3, (k+2) % 3; d = P[:, i]-P[:, j]
            q = cot[:, k, None]*np.stack([c*d[:, 0]-s_*d[:, 1], s_*d[:, 0]+c*d[:, 1]], 1)
            for m in range(2): np.add.at(rhs[:, m], ff[:, i], q[:, m]); np.add.at(rhs[:, m], ff[:, j], -q[:, m])
        uv = np.stack([solve(rhs[:, 0]), solve(rhs[:, 1])], 1)
    out = np.zeros((len(v), 2)); out[np.unique(f)] = uv
    return out

# ------------------------------------------------------------ the file
def write(path, blocks):
    path.parent.mkdir(parents=True, exist_ok=True)
    kinds = {'f': (np.float32, 'f'), 'i': (np.int32, 'i'), 'u': (np.uint8, 'b')}
    with open(path, 'wb') as o:
        o.write(b'JFIG'+struct.pack('i', len(blocks)))
        for n, a in blocks.items():
            a = np.asarray(a); t, c = kinds['u' if a.dtype == np.uint8 else 'i' if a.dtype.kind in 'iu' else 'f']
            a = np.ascontiguousarray(a, t); raw = a.tobytes()
            o.write(struct.pack('4i', len(n), ord(c), a.ndim, len(raw))+n.encode()+struct.pack(f'{a.ndim}i', *a.shape)+raw)
def top(w, k=4):
    i = np.argsort(-w, 1)[:, :k]; x = np.take_along_axis(w, i, 1); x[x < .01] = 0
    return i.astype(np.uint8), x/x.sum(1, keepdims=True)

def garment(form, name, v, f, ease, feel, pins, paint, loose=None, bands=None, pieces=None, rim=1.3, lining=70):
    """Everything about one piece of clothing."""
    out = {}
    w = form.weights(v)
    home = cKDTree(form.skin[0]).query(v)[1]
    e, _ = edges_of(f); L = np.linalg.norm(v[e[:, 0]]-v[e[:, 1]], axis=1)
    far = [holds(v, f, r) for r in (42, 100)]
    q, k = creases(v, f)
    b, bw = top(w)
    out |= {'x': v, 'bone': b, 'weight': bw, 'home': home, 'edge': e, 'length': L*(1+ease), 'far': np.concatenate([a for a, _ in far]),
            'most': np.concatenate([a for _, a in far])*(1+ease), 'crease': q, 'stiff': k, 'pin': pins(v), 'feel': np.array(feel, float),
            'loose': loose(v) if loose else np.zeros(len(v))}
    S, F = loop(v, f); sv = S@v
    # Pattern pieces: a piece's name for every triangle, and a rough place on the paper to start from.
    c = sv[F].mean(1); P = pieces(form, c); verts, uv, tri = [], [], []; at = 0
    for i in np.unique(P):
        fk = F[P == i]; start = paper(form, i, sv); flat = flatten(sv, fk, start)
        u = np.unique(fk); m = -np.ones(len(sv), int); m[u] = np.arange(len(u))+at; at += len(u)
        verts.append(u); uv.append(flat[u]); tri.append(m[fk])
    verts, uv, tri = map(np.concatenate, (verts, uv, tri))
    lines = rims(F); edge_pts = np.concatenate(lines) if lines else np.zeros(0, int)
    d = cKDTree(sv[edge_pts]).query(sv)[0] if len(edge_pts) else np.full(len(sv), 1e9)
    lift, row = bands(form, sv, d) if bands else (np.zeros(len(sv)), np.zeros(len(sv)))
    out |= {'row': S.indptr, 'col': S.indices, 'mix': S.data, 'fine': F, 'vert': verts, 'uv': np.concatenate([uv, row[verts][:, None]], 1), 'lift': lift[verts],
            'tri': tri, 'inside': tri[(d[verts[tri]].min(1) < lining)], 'rim': edge_pts, 'rimat': np.cumsum([0]+[len(l) for l in lines]), 'paint': np.array([*paint, rim], float)}
    print(f'  {name}: {len(v)} points, {len(e)} threads, {len(tri)} faces')
    return {f'{name}/{k}': a for k, a in out.items()}

def arm(form, p):
    """How far along the upper arm and the forearm a point lies (0 to 1 each), and which way round."""
    J = form.J; q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); a, b, c = J['UPPER_L'], J['ELBOW_L'], J['WRIST_L']
    U, W = b-a, c-b; lu, lw = np.linalg.norm(U), np.linalg.norm(W)
    s, t = (q-a)@U/lu, (q-b)@W/lw
    low = t > 0
    ax = np.where(low[:, None], W/lw, U/lu); r = q-np.where(low[:, None], b, a); r -= ax*(r*ax).sum(1, keepdims=True)
    front = np.array([0, 0, 1.]); up = np.cross(front, U/lu)
    return s/lu, t/lw, np.arctan2(r@front, r@up), np.where(low, lu+t, s)
def sleeve(form, p):
    """Outside the armhole: a line from just past the point of the shoulder down to the armpit."""
    J = form.J['UPPER_L']; k = form.k
    return np.abs(p[:, 0])-(J[0]+6*k-(J[1]+30*k-p[:, 1])*.30)
def cloth_pieces(form, c):
    side = np.where(c[:, 0] > 0, 0, 1)
    z = form.J['UPPER_L'][2]
    return np.where(sleeve(form, c) > 0, 3+side, np.where(c[:, 2] > z+4, np.where(c[:, 0] > 0, 1, 2), 0))
def paper(form, i, v):
    if i >= 3:
        s, t, a, l = arm(form, v); a = np.where(a < -np.pi/2, a+2*np.pi, a)-np.pi/2 # cut along the underarm
        return np.stack([a*48*form.k*(1 if i == 3 else -1), -l], 1)
    return np.stack([v[:, 0] if i else -v[:, 0], v[:, 1]], 1)
def leg_pieces(form, c): return np.where(c[:, 0] > 0, 0, 1)+np.where(c[:, 2] > np.interp(c[:, 1], [0, form.J['KNEE_L'][1], form.J['HIPS'][1]], [form.J['FOOT_L'][2], form.J['KNEE_L'][2], form.J['HIPS'][2]]), 10, 12)
KIND = dict(knit=6, denim=7, jersey=8, velvet=16, cloth=29)
def hexed(x): return [(x >> 16 & 255)/255, (x >> 8 & 255)/255, (x & 255)/255]
