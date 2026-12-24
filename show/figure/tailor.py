#!/usr/bin/env python3
"""Cut clothes around the bodies that body.py fitted, and write what the engine drapes.

    ref/gnm/venv/bin/python show/figure/tailor.py            everything
    ref/gnm/venv/bin/python show/figure/tailor.py felix      one performer

A garment is a smooth shell a few millimetres off the body (`ease`), trimmed by cut lines (`cuts`), remeshed into even
triangles. The engine (show/figure/cloth.hpp) hangs it, and every crease comes from there. Units are millimetres.
"""
import json, os, struct, sys, numpy as np
from pathlib import Path
from scipy import ndimage, sparse
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from skimage import measure
import pymeshlab, trimesh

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
        side = dw[:, 6:14].sum(1)+dw[:, 25:33].sum(1)
        self.side = side; self.core = np.flatnonzero(side < .3); self.trunk = cKDTree(dv[self.core])
    @staticmethod
    def largest(v, f, w):
        a = sparse.coo_matrix((np.ones(3*len(f)), (f.ravel(), f[:, [1, 2, 0]].ravel())), (len(v), len(v)))
        n, lab = sparse.csgraph.connected_components(a, False)
        best = np.argmax(np.bincount(lab))
        return compact(v, f[lab[f[:, 0]] == best], w)
    def distance(self, p, trunk=False):
        """How far a point is off the skin (or off the trunk alone, without the arms)."""
        dv, _, _, dn = self.dense
        d, i = (self.trunk if trunk else self.tree).query(p, k=3, workers=-1)
        if trunk: i = self.core[i]; rim = self.side[i[:, 0]] > .12
        s = np.einsum('ijk,ijk->ij', p[:, None]-dv[i], dn[i]).mean(1)
        s = np.where(np.abs(d[:, 0]) < 16, s, np.sign(s)*d[:, 0])
        return np.where(rim, d[:, 0], s) if trunk else s
    def weights(self, p, limb=False):
        """Which bones carry a point, spread softly enough for cloth. `limb`: only the arms may."""
        dv, _, dw, _ = self.dense
        if limb: arms = np.flatnonzero(self.side > .7); d, i = cKDTree(dv[arms]).query(p, k=24, workers=-1); i = arms[i]
        else: d, i = self.tree.query(p, k=24, workers=-1)
        s = 1/(d*d+36)
        w = np.einsum('ij,ijk->ik', s/s.sum(1, keepdims=True), dw[i])
        return w

def forearm(form, home, v):
    """The engine's own forearms (hands.hpp) are fuller than this body's: how much further out a sleeve must stay."""
    man = {'june': .951, 'felix': .938, 'okafor': 1.147, 'ada': .951}[form.role]*.93*form.k**.5; J = form.J; q = home*[np.nan, 1, 1]; q[:, 0] = np.abs(home[:, 0])
    _, e, _, _ = arm(form, v); a, b = J['ELBOW_L'], J['WRIST_L']; w = (b-a)/np.linalg.norm(b-a); r = q-a; r = np.linalg.norm(r-(r@w)[:, None]*w, axis=1)
    return np.where((sleeve(form, v) > 0) & (e > .05), np.maximum(0, (39.4-15.3*ss(.26, .937, e)+1.4)*man+1-r), 0)*ss(.05, .2, e)
def clearance(form, p):
    """The same for any point near a sleeve, for the shell to be cut to."""
    out = np.zeros(len(p)); near = np.flatnonzero((sleeve(form, p) > 0) & (arm(form, p)[1] > .02))
    if len(near): out[near] = forearm(form, form.skin[0][cKDTree(form.skin[0]).query(p[near], workers=-1)[1]], p[near])
    return out
def shell(form, lo, hi, ease, blur, cell, fall=None, tube=None):
    """The surface `ease(p)` millimetres off the body once its hollows are bridged. `fall` = (height, slope): below that height the
    cloth hangs from what is above it instead of hugging the waist, drawing in by `slope`."""
    n = np.ceil((np.array(hi)-lo)/cell).astype(int)+1
    ax = [lo[i]+cell*np.arange(n[i]) for i in range(3)]
    g = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    d = form.distance(g)
    raw = np.clip(d, -90, 90).reshape(n)
    if fall:
        t = np.clip(form.distance(g, True), -90, 90).reshape(n)
        for j in range(n[1]-2, -1, -1):
            if ax[1][j] < fall[0]: t[:, j] = np.minimum(t[:, j], t[:, j+1]+fall[1]*cell)
        raw = np.minimum(raw, t)
    if tube: # straight legs: (heights, radii) of a tube round each leg's bones, filling in what the leg leaves hollow
        J = form.J; ys = [J['FOOT_L'][1], J['KNEE_L'][1], J['THIGH_L'][1]]; at = lambda i: np.interp(g[:, 1], ys, [J[b][i] for b in ('FOOT_L', 'KNEE_L', 'THIGH_L')])
        t = np.hypot(np.abs(g[:, 0])-at(0), g[:, 2]-at(2))-np.interp(g[:, 1], *tube); t = np.where(g[:, 1] < tube[0][-1], t, 90).reshape(n)
        h = 12.; raw = np.minimum(raw, t)-np.maximum(0, h-np.abs(raw-t))**2/(4*h)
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

def even(v, f, edge, rounds=9, finer=None):
    """Even triangles, `edge` long. `finer` = (where(v), edge): a finer cloth there, for folds too small for the rest."""
    ms = pymeshlab.MeshSet()
    ms.add_mesh(pymeshlab.Mesh(v, f))
    ms.meshing_remove_duplicate_vertices(); ms.meshing_merge_close_vertices(threshold=pymeshlab.PureValue(.35)); ms.meshing_remove_null_faces()
    ms.meshing_isotropic_explicit_remeshing(iterations=rounds, targetlen=pymeshlab.PureValue(edge), featuredeg=60, checksurfdist=False, selectedonly=False)
    if finer:
        m = ms.current_mesh(); v, f = m.vertex_matrix(), m.face_matrix(); ms = pymeshlab.MeshSet()
        ms.add_mesh(pymeshlab.Mesh(v, f, v_scalar_array=finer[0](v).astype(float)))
        ms.compute_selection_by_condition_per_face(condselect='(q0 > .5) && (q1 > .5) && (q2 > .5)')
        ms.meshing_isotropic_explicit_remeshing(iterations=rounds, targetlen=pymeshlab.PureValue(finer[1]), featuredeg=60, checksurfdist=False, selectedonly=True)
    ms.meshing_repair_non_manifold_edges(); ms.meshing_repair_non_manifold_vertices()
    m = ms.current_mesh(); v, f = m.vertex_matrix(), m.face_matrix()
    a = sparse.coo_matrix((np.ones(3*len(f)), (f.ravel(), f[:, [1, 2, 0]].ravel())), (len(v), len(v)))
    n, lab = sparse.csgraph.connected_components(a, False)
    big = np.bincount(lab) > .04*len(v)
    return unkinked(*gathered(*compact(v, f[big[lab[f[:, 0]]]]), .4*(finer[1] if finer else edge)))
def gathered(v, f, least, rounds=12):
    """Remeshing leaves a few threads next to nothing long, mostly at the edges, and the solver takes any slack in one for a tear. Draw the ends of each together."""
    v, f = v.copy(), f.copy()
    for _ in range(rounds):
        e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0); l = np.linalg.norm(v[e[:, 0]]-v[e[:, 1]], axis=1); o = np.argsort(l); o = o[l[o] < least]
        if not len(o): break
        edge = np.zeros(len(v), bool); edge[np.concatenate(rims(f))] = True; to = np.arange(len(v)); used = np.zeros(len(v), bool); beside = [set() for _ in v]
        for a, b in e: beside[a].add(b); beside[b].add(a)
        done = False
        for a, b in e[o]:
            both = beside[a] & beside[b]; near = beside[a] | beside[b]
            if used[list(near)].any() or len(both) > (1 if edge[a] and edge[b] else 2): continue
            if edge[a] and edge[b] and not ((f == a).any(1) & (f == b).any(1)).sum() == 1: continue # a thread right across a narrow strip
            v[a] = v[a] if edge[a] and not edge[b] else v[b] if edge[b] and not edge[a] else .5*(v[a]+v[b]); to[b] = a; used[list(near)] = True; done = True
        f = to[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
        if not done: break
    return compact(v, f)
def unkinked(v, f, rounds=60, least=.62):
    """Remeshing now and then leaves a triangle folded over, which hangs as a spike. Even out the points round any such crease."""
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); n = len(v); A = sparse.coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; A = sparse.diags(1/np.maximum(1, np.asarray(A.sum(1)).ravel()))@A
    s = np.sort(e, 1); t = np.tile(np.arange(len(f)), 3); o = np.lexsort((s[:, 1], s[:, 0])); s, t = s[o], t[o]; same = (s[1:] == s[:-1]).all(1); a, b = t[:-1][same], t[1:][same]; edge = np.zeros(n, bool); edge[np.concatenate(rims(f))] = True
    for _ in range(rounds):
        c = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]]); c /= np.maximum(1e-9, np.linalg.norm(c, axis=1, keepdims=True)); bad = (c[a]*c[b]).sum(1) < least
        if not bad.any(): break
        m = np.zeros(n); m[f[a[bad]]] = 1; m[f[b[bad]]] = 1; m = np.maximum(m, .5*(A@m > 0))*~edge; v = v+(.5*m)[:, None]*(A@v-v)
    return v, f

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
def holds(v, f, reach, give=None):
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
    open_ = 0 if give is None else give(.5*(v[k[:, 0]]+v[k[:, 1]])) # how far folds that were cut in may be pulled out again
    return k, np.clip(np.array(list(out.values()))*.955, chord*1.005, chord*(1.08+open_))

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
def seam(S, F, h):
    """Split the triangles that the line h = 0 crosses, so that pattern pieces meet along that line. New points are blends of the
    cloth's own, like all the others. A point that is as good as on the line stays where it is."""
    e, _ = edges_of(F); a, b = e.T; span = np.zeros(len(h)); np.maximum.at(span, a, np.abs(h[a]-h[b])); np.maximum.at(span, b, np.abs(h[a]-h[b]))
    h = np.where(np.abs(h) < .1*span, 0, h); cross = np.where(h[a]*h[b] < 0)[0]
    if not len(cross): return S, F
    t = h[a[cross]]/(h[a[cross]]-h[b[cross]]); n = S.shape[0]; at = {(a[j], b[j]): n+i for i, j in enumerate(cross)}
    S = sparse.vstack([S, sparse.diags(1-t)@S[a[cross]]+sparse.diags(t)@S[b[cross]]]).tocsr()
    new = lambda u, v: at.get((min(u, v), max(u, v))); out = []
    for tri in F:
        cut = [new(tri[k], tri[(k+1) % 3]) for k in range(3)]; c = sum(x is not None for x in cut)
        if c == 0: out.append(tri); continue
        if c == 1: # through a corner
            k = next(k for k in range(3) if cut[k] is not None); u, v, w = tri[k], tri[(k+1) % 3], tri[(k+2) % 3]; out += [[u, cut[k], w], [cut[k], v, w]]; continue
        k = next(k for k in range(3) if cut[k] is not None and cut[(k+2) % 3] is not None); u, v, w = tri[k], tri[(k+1) % 3], tri[(k+2) % 3]; x, y = cut[k], cut[(k+2) % 3]
        out += [[u, x, y], [x, v, w], [x, w, y]]
    return S, np.array(out)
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

def straight(form, v, f, uv, flat):
    """Turn a piece's paper so that its length lies along the grain of the cloth."""
    e1, e2 = v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]]; a, b = uv[:, 1]-uv[:, 0], uv[:, 2]-uv[:, 0]; det = a[:, 0]*b[:, 1]-a[:, 1]*b[:, 0]; ok = np.abs(det) > 1e-3
    pu, pv = ((e1*b[:, 1:]-e2*a[:, 1:])[ok]/det[ok, None], (e2*a[:, :1]-e1*b[:, :1])[ok]/det[ok, None]); g = grain(form, v[f].mean(1))[ok]; area = np.linalg.norm(np.cross(e1, e2), axis=1)[ok]
    x, y = (pu*g).sum(1), (pv*g).sum(1); t = np.arctan2((x*area).sum(), (y*area).sum())
    c, s = np.cos(t), np.sin(t); return flat@np.array([[c, s], [-s, c]])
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

def garment(form, name, v, f, slack, feel, pins, paint, loose=None, gap=None, band=0, band_lift=3, pieces=None, rim=1.3, lining=70, trims=None, hang=None, limb=False, weave=0., closed=(), kept=None, own_edge=False, soft=0):
    """Everything about one piece of clothing. `slack(v)` is how much longer the cloth is than the shell it was cut on, lengthwise and
    around; `feel` is (gap to the skin, stiffness, weight, grip, thickness: how much of its distance a fold must keep). `hang(v)` is
    how far a point hangs straight down from the hips, like a skirt, instead of going with the leg beside it. `closed` is where it is
    buttoned in front: (x either side of the middle, height, how far apart the sides are then). `kept(v)`, 0 to 1, is how well the cloth
    remembers the folds it was cut with. `own_edge`: a band laid on in `trims` finishes the edges, so none is rolled or drawn here.
    `soft`: rounds of smoothing before it is drawn; a thick cloth has no sharp creases."""
    out = {}
    carry = (lambda p: (lambda w, h: np.concatenate([w*(1-h), h], 1))(form.weights(p), np.asarray(hang(p))[:, None])) if hang else lambda p: form.weights(p, limb)
    w = carry(v)
    near = np.flatnonzero(form.skin[2][:, 6:14].sum(1)+form.skin[2][:, 25:33].sum(1) > .7) if limb else np.arange(len(form.skin[0]))
    home = near[cKDTree(form.skin[0][near]).query(v)[1]]
    e, _ = edges_of(f)
    def rest(i, j, l):
        """The cloth's own length between two points."""
        d = v[j]-v[i]; m = .5*(v[i]+v[j]); axis = grain(form, m); along = (d*axis).sum(1); n = np.linalg.norm(d, axis=1)
        a, b = slack(m); across2 = np.maximum(0, n*n-along*along)
        return l*np.sqrt((along*(1+a))**2+across2*(1+b)**2)/np.maximum(n, 1e-6)
    L = rest(e[:, 0], e[:, 1], np.linalg.norm(v[e[:, 0]]-v[e[:, 1]], axis=1))
    size = form.k # every fixed distance below is an adult's
    if len(closed):
        fore = np.flatnonzero(v[:, 2] > form.J['SPINE'][2]); near2 = lambda x, y, s: (lambda c: c[np.argmin(np.hypot(v[c, 0]-x, v[c, 1]-y))])(fore[v[fore, 0]*s > 0])
        pair = np.array([[near2(-x, y, -1), near2(x, y, 1)] for x, y, _ in closed]); e = np.concatenate([e, pair]); L = np.concatenate([L, [d for *_, d in closed]])
    far = [holds(v, f, r*size, kept and (lambda p: .30*kept(p))) for r in (42, 100)]
    far = [(a, rest(a[:, 0], a[:, 1], m)) for a, m in far]
    q, k = creases(v, f)
    # Thick cloth cannot fold sharply: near points keep some of their distance. Bands and hems are doubled, so they are firmer still.
    firm = feel[4] if len(feel) > 4 else 0.
    edge_d = cKDTree(np.concatenate([v[l] for l in rims(f)])).query(v)[0]; wide = band(v) if callable(band) else np.full(len(v), float(band)); hem = np.clip(1.6-edge_d/np.maximum(wide, 12*size), 0, 1)
    (a42, l42), (a100, _) = far
    least = np.concatenate([l42*np.clip(firm+.16*hem[a42].mean(1)*(firm > 0), 0, .92), np.zeros(len(a100))])
    k = k*(1+1.2*hem[q].mean(1))[:, None]
    if soft: out['soft'] = np.array([float(soft)])
    if kept: out['bent'] = np.linalg.norm(np.einsum('ij,ijk->ik', k, v[q]), axis=1)*kept(v[q[:, :2]].mean(1))
    b, bw = top(w)
    gaps = np.full(len(v), float(feel[0])*size)+(gap(v) if gap else 0)+forearm(form, form.skin[0][home], v)
    out |= {'x': v, 'bone': b, 'weight': bw, 'home': home, 'edge': e, 'length': L, 'far': np.concatenate([a for a, _ in far]),
            'most': np.concatenate([a for _, a in far]), 'least': least, 'crease': q, 'stiff': k, 'pin': pins(v), 'feel': np.array([*feel, *[0]*(5-len(feel)), size], float),
            'gap': gaps, 'loose': loose(v) if loose else np.zeros(len(v))}
    S, F = loop(v, f)
    for line in getattr(pieces, 'seams', []): S, F = seam(S, F, line(form, S@v))
    if (callable(band) or band > 0) and not own_edge:
        sv = S@v; edge = cKDTree(sv[np.concatenate(rims(F))]); S, F = seam(S, F, edge.query(sv)[0]-(band(sv) if callable(band) else band))
    sv = S@v; sn = normals(sv, F)
    lines = rims(F); edge_pts = np.concatenate(lines) if lines else np.zeros(0, int)
    d, at_rim = cKDTree(sv[edge_pts]).query(sv) if len(edge_pts) else (np.full(len(sv), 1e9), None)
    # Pattern pieces: a piece's name for every triangle, and a rough place on the paper to start from. A band along the edges is its own piece.
    c = sv[F].mean(1); P = pieces(form, c)
    run = np.concatenate([np.cumsum(np.r_[0, np.linalg.norm(np.diff(sv[l], axis=0), axis=1)]) for l in lines]) if lines else None
    B = band(sv) if callable(band) else np.full(len(sv), float(band)); has = (B > 0).any() and not own_edge
    if has: P = np.where((d[F] < B[F]+.6*size).all(1), 90, P)
    verts, uv, tri = [], [], []; at = 0
    for i in np.unique(P):
        fk = F[P == i]; u = np.unique(fk)
        if i == 90: flat = np.stack([d, run[at_rim]], 1)
        elif i in getattr(pieces, 'tubes', ()): # opened along its seam, whose points are there twice
            back = inseam(form, sv, fk); n = len(sv); edge = np.zeros(n, int); edge[fk[back > 0]] = 1; fk = fk+n*back; u = np.unique(fk)
            flat = flatten(np.concatenate([sv, sv]), fk, unrolled(form, i, np.concatenate([sv, sv]), np.concatenate([edge, -np.ones(n, int)]))); flat = straight(form, sv, fk % n, flat[fk], flat)
        else: flat = flatten(sv, fk, getattr(pieces, 'paper', paper)(form, i, sv))
        m = -np.ones(len(flat), int); m[u] = np.arange(len(u))+at; at += len(u)
        verts.append(u % len(sv)); uv.append(np.concatenate([flat[u], np.full((len(u), 1), weave or float(i == 90))], 1)); tri.append(m[fk])
    verts, uv, tri = map(np.concatenate, (verts, uv, tri))
    B = np.maximum(B, 1e-3); lift = band_lift*np.sqrt(np.clip(1-((d-B/2)/(B/2))**2, 0, 1))*(B > 1)*(not own_edge)
    out |= {'row': S.indptr, 'col': S.indices, 'mix': S.data, 'fine': F, 'vert': verts, 'uv': uv, 'lift': lift[verts],
            'tri': tri, 'inside': tri[(d[verts[tri]].min(1) < lining)], 'rim': edge_pts[:0] if own_edge else edge_pts, 'rimat': np.cumsum([0]+[len(l) for l in lines if not own_edge]), 'paint': np.array([*paint, rim], float)}
    t = Trim(form, sv+lift[:, None]*sn, sv, F, [sv[l] for l in lines]); t.carry = carry
    if trims: trims(t)
    if t.hidden: # the cloth a two-sided band replaces is not drawn
        gone = np.zeros(len(sv), bool)
        for i in t.hidden:
            g = t.sheets[i][0]; lo, hi = t.reach.get(i, (0, g.shape[1]-1)); C, R = np.meshgrid(np.arange(np.floor(lo), np.ceil(hi)+1), np.arange(g.shape[0])); g = g if t.sheets[i][1] else t.spot(i, C.astype(float), R.astype(float), 0.*C); far, near = cKDTree(g.reshape(-1, 3)).query(sv); gone |= (far < 7*size) & (near//g.shape[1] < g.shape[0]-2)
        for part in ('tri', 'inside'): out[part] = whole(out[part][~gone[verts[out[part]]].all(1)])
    if t.fades or t.worn:
        w = np.zeros(len(sv)) if t.worn is None else np.asarray(t.worn(sv), float)
        for line, wide, much in t.fades: d = cKDTree(spaced(line, 2*size)).query(sv)[0]; w = np.maximum(w, much*np.exp(-(d/(wide*size))**2))
        out['uv'] = np.c_[out['uv'][:, :2], -np.clip(w, 0, 1)[verts]]
    out |= t.blocks()
    print(f'  {name}: {len(v)} points, {len(e)} threads, {len(tri)} faces, {len(t.p)} points of trimming')
    return {f'{name}/{k}': a for k, a in out.items()}

def tuck(out, inner, outers, margin, form, reach=80, behind=0):
    """Stop drawing what is always hidden: the parts of `inner` that lie under another garment, more than `margin` from that one's edges.
    It is still there for the cloth above to rest on, but it can never show through a deep fold."""
    k = form.k; at = lambda n: sparse.csr_matrix((out[n+'/mix'], out[n+'/col'], out[n+'/row']))@out[n+'/x']
    p = at(inner); n = normals(p, out[inner+'/fine']); under = np.zeros(len(p), bool)
    margin = margin+behind*ss(20*k, -40*k, p[:, 2]) # `behind`: how much more (or less) of it may show at the back than in front
    # The garment above can slide open in front, but hardly at all where the arm holds it: there its edge may come much nearer.
    J = form.J['UPPER_L']; at_arm = ss(.6, .88, np.abs(p[:, 0])/J[0])*ss(-240*k, -160*k, p[:, 1]-J[1]); margin = margin*k*(1-.72*at_arm)
    for o in outers:
        v, f = at(o), out[o+'/fine']; mesh = trimesh.Trimesh(v, f, process=False); edge = cKDTree(v[np.concatenate(rims(f))])
        hit, ray, _ = mesh.ray.intersects_location(p-n*2, n, multiple_hits=True)
        d = np.linalg.norm(hit-p[ray], axis=1); near = np.full(len(p), 1e9); np.minimum.at(near, ray[d < reach*k], edge.query(hit[d < reach*k])[0])
        under |= (near < 1e9) & (near > margin)
        # Armpits and other pockets, where straight out of the cloth misses: go by the nearest point of the garment above.
        q, d, _ = trimesh.proximity.closest_point(mesh, p); under |= (d < 60*k) & (edge.query(q)[0] > margin)
    keep = lambda t, m: t[~m[t].all(1)]
    v = under[out[inner+'/vert']]; was = len(out[inner+'/tri'])
    for name in ('tri', 'inside'): out[f'{inner}/{name}'] = keep(out[f'{inner}/{name}'], v)
    r, a = out[inner+'/rim'], out[inner+'/rimat']; loops = [r[a[i]:a[i+1]] for i in range(len(a)-1)]; loops = [l for l in loops if not under[l].all()]
    out[inner+'/rim'] = np.concatenate(loops) if loops else np.zeros(0, int); out[inner+'/rimat'] = np.cumsum([0]+[len(l) for l in loops])
    if len(out[inner+'/trim']): out[inner+'/trim'] = keep(out[inner+'/trim'], under[out[inner+'/trimto']].all(1))
    print(f"  {inner}: {len(out[inner+'/tri'])} of {was} faces can ever be seen")
    return out

def whole(f, least=60):
    """Without the scraps: pieces of fewer than `least` triangles."""
    if not len(f): return f
    n = f.max()+1; _, lab = sparse.csgraph.connected_components(sparse.coo_matrix((np.ones(2*len(f)), (f[:, :2].T.ravel(), f[:, 1:].T.ravel())), (n, n)), False)
    return f[np.bincount(lab[f[:, 0]], minlength=lab.max()+1)[lab[f[:, 0]]] >= least]
def runs(loop, on):
    """The unbroken stretches of a closed line where `on` holds."""
    n = len(loop)
    if on.all(): return [loop]
    at = int(np.argmin(on)); o = np.roll(on, -at); l = np.roll(loop, -at, 0); e = np.flatnonzero(np.diff(np.r_[0, o.astype(int), 0]))
    return [l[a:b] for a, b in zip(e[::2], e[1::2])]
def bridged(on, most=4):
    """Marks along a closed line, with gaps of up to `most` points filled in: one stray point may not cut a collar short."""
    n = len(on); o = np.tile(on, 3); e = np.flatnonzero(np.diff(np.r_[1, o.astype(int), 1]))
    for a, b in zip(e[::2], e[1::2]):
        if b-a <= most: o[a:b] = True
    return o[n:2*n]
def spaced(line, step):
    """The same line with points a set distance apart."""
    line = np.asarray(line, float); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    a = np.linspace(0, run[-1], max(2, int(round(run[-1]/step))+1)); return np.stack([np.interp(a, run, line[:, i]) for i in range(3)], 1)
def eased(line, rounds=6):
    """Take the saw-teeth out of a line."""
    line = np.array(line, float)
    for _ in range(rounds): line[1:-1] = .5*line[1:-1]+.25*(line[:-2]+line[2:])
    return line

def grain(form, p):
    """Which way the length of the cloth runs: down the arm in a sleeve, straight down elsewhere."""
    J = form.J; m = np.where(p[:, 0] < 0, -1., 1.)[:, None]*[1, 0, 0]+[0, 1, 1]
    s, t, _, _ = arm(form, p); U = J['ELBOW_L']-J['UPPER_L']; W = J['WRIST_L']-J['ELBOW_L']
    a = np.where((t > 0)[:, None], W/np.linalg.norm(W), U/np.linalg.norm(U))*m
    return np.where((sleeve(form, p) > 0)[:, None], a, [0, 1., 0])

class Trim:
    """Collars, pockets, buttons and seams, laid on a finished garment and carried by it. `stand`: False lies on the cloth and follows
    its folds, True hangs from it but turns with the body, 'body' is held to the body itself (a bag's straps),
    ('body', point) is held to it as one stiff piece, by that point: a bow tie, which must not stretch between neck and chest."""
    def __init__(self, form, top, base, f, rims):
        self.form, self.top, self.base, self.f, self.rims = form, top, base, f, rims
        self.n = normals(top, f); self.mesh = trimesh.Trimesh(top, f, process=False)
        self.p, self.uv, self.ink, self.stand, self.tri, self.inks = [], [], [], [], [], []
        self.fades, self.worn = [], None # where the dye has gone: (points of a line, how wide, how much), and any other place, worn(p)
        self.reach = {} # the columns a band is drawn between, which may lie past the ends of its sheet
        self.sheets, self.held, self.hidden = [], [], [] # firmer pieces laid over the cloth, and where on one a point sits: (which, column, row, height)
    def paint(self, colour, kind, rough=.7):
        self.inks.append([*(hexed(colour) if isinstance(colour, int) else colour), KIND.get(kind, kind), rough]); return len(self.inks)-1
    def on(self, p, up=0.):
        """The nearest place on the cloth to each point, raised by `up`."""
        p = np.atleast_2d(p); q, _, t = trimesh.proximity.closest_point(self.mesh, p); b = trimesh.triangles.points_to_barycentric(self.top[self.f[t]], q)
        n = np.einsum('ij,ijk->ik', b, self.n[self.f[t]]); n /= np.linalg.norm(n, axis=1, keepdims=True)
        return q+n*np.broadcast_to(up, len(q))[:, None], n
    def front(self, p, way=1):
        """Where a line straight from the front (or from behind, way = -1) first meets the cloth."""
        o = np.array(p, float); o[:, 2] = 400*way; hit, ray, face = self.mesh.ray.intersects_location(o, np.tile([0, 0, -1.*way], (len(o), 1)), multiple_hits=False)
        q, n = self.on(p); b = trimesh.triangles.points_to_barycentric(self.top[self.f[face]], hit)
        m = np.einsum('ij,ijk->ik', b, self.n[self.f[face]]); q[ray] = hit; n[ray] = m/np.linalg.norm(m, axis=1, keepdims=True)
        return q, n
    def side(self, y, z, way):
        """Down the wearer's side: where a line straight out from the middle of the body first meets the cloth."""
        o = np.stack([np.zeros(len(y)), y, np.full(len(y), z)], 1); hit, ray, _ = self.mesh.ray.intersects_location(o, np.tile([way, 0., 0], (len(o), 1)), multiple_hits=False)
        p = hit[np.argsort(ray)]
        # Follow it up from the hem only as far as it stays on the body: above that the line would leap across to the sleeve.
        up = p[np.argsort(p[:, 1])]; leap = np.where(np.abs(np.diff(np.abs(up[:, 0]))) > np.maximum(4*self.form.k, 1.2*np.diff(up[:, 1])))[0]
        return (up[:leap[0]+1] if len(leap) else up)[::-1]
    def sheet(self, grid, closed=False):
        """A piece of its own, firmer than the cloth it is sewn to: rows and columns of points on the cloth. It goes where the cloth goes, but
        the small creases underneath do not show in it. What is drawn on it is placed by column, row and height: see `laid`."""
        self.sheets.append((np.asarray(grid, float), closed)); return len(self.sheets)-1
    def spot(self, which, c, r, h):
        """Where a point on a sheet is: the same sum as wear.hpp does in every frame."""
        g, closed = self.sheets[which]; rows, cols = g.shape[:2]; unit = lambda a: a/np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))
        d = (np.roll(g, -1, 1)-np.roll(g, 1, 1)) if closed else np.gradient(g, axis=1); n = unit(np.cross(d, np.gradient(g, axis=0)))
        if (n*self.on(g.reshape(-1, 3))[1].reshape(g.shape)).sum() < 0: n = -n
        c, r, h = (np.asarray(a, float) for a in (c, r, h)); past = 0*c if closed else c-np.clip(c, 0, cols-1); c = c % cols if closed else c-past; i = np.floor(c).astype(int) if closed else np.minimum(np.floor(c).astype(int), cols-2); t = (c-i)[..., None]; j = (i+1) % cols
        q = np.clip(np.floor(r).astype(int), 0, rows-2); f = (r-q)[..., None]; over = np.maximum(0, -f); f = np.maximum(f, 0); mixed = lambda a, k: a[k, i]*(1-t)+a[k, j]*t
        m = min(5, cols-1); both = g[0]+g[-1]; on = np.where(past[..., None] > 0, both[-1]-both[-1-m], both[0]-both[m])*(.5*np.abs(past)/m)[..., None] # past an end it carries straight on
        return on+mixed(g, q)*(1-f)+mixed(g, q+1)*f-(mixed(g, np.minimum(q+2, rows-1))-mixed(g, q))*over/2+unit(mixed(n, q)*(1-f)+mixed(n, q+1)*f)*h[..., None]
    def laid(self, which, c, r, h, uv, ink):
        """A surface (rows, columns) laid on a sheet, turned the right way out."""
        c, r, h = np.broadcast_arrays(c, r, h); p = self.spot(which, c, r, h); up = self.spot(which, c, r, h+1)-p; at = len(self.p)
        face = np.cross(p[:-1, 1:]-p[:-1, :-1], p[1:, :-1]-p[:-1, :-1]); hi = h[:-1, :-1] >= np.median(h); way = ((face*up[:-1, :-1]).sum(2)*hi).sum()
        self.patch(p, uv, ink, flip=way < 0); self.held[at:] = [(which, *a) for a in np.stack([c, r, h], 2).reshape(-1, 3)]
    def hold(self, start, which):
        """Fix everything added since `start` to a sheet, just as it lies."""
        g, closed = self.sheets[which]; rows, cols = g.shape[:2]; p = np.array(self.p[start:]); i = cKDTree(g.reshape(-1, 3)).query(p)[1]; r, c = (i//cols).astype(float), (i % cols).astype(float); e = .05
        for _ in range(6):
            o = self.spot(which, c, r, np.zeros(len(p))); dc = (self.spot(which, c+e, r, 0*c)-self.spot(which, c-e, r, 0*c))/(2*e); dr = (self.spot(which, c, r+e, 0*c)-self.spot(which, c, r-e, 0*c))/(2*e); off = p-o
            aa, bb, ab, x, y = (dc*dc).sum(1), (dr*dr).sum(1), (dc*dr).sum(1), (off*dc).sum(1), (off*dr).sum(1); det = np.maximum(1e-6, aa*bb-ab*ab)
            c = c+np.clip((bb*x-ab*y)/det, -1, 1); r = r+np.clip((aa*y-ab*x)/det, -1, 1); c = c if closed else np.clip(c, -15, cols+14); r = np.clip(r, -3, rows)
        o = self.spot(which, c, r, 0*c); n = self.spot(which, c, r, 0*c+1)-o; self.held[start:] = [(which, *a) for a in np.stack([c, r, ((p-o)*n).sum(1)], 1)]
    def sewn(self, which, col, row, h, ink, pitch=4.4, **more):
        """Stitches on a sheet, along a line of columns and rows."""
        at = len(self.p); c, r = np.broadcast_arrays(np.asarray(col, float), row); self.stitches(self.spot(which, c, r, np.full(c.shape, float(h))), ink, pitch=pitch, lie=self.normal(which, c, r), up=0, **more); self.hold(at, which)
    def normal(self, which, c, r): return self.spot(which, c, r, np.ones(np.shape(c)))-self.spot(which, c, r, np.zeros(np.shape(c)))
    def add(self, p, uv, tri, ink, stand=False):
        at = len(self.p); self.held += [None]*len(p); self.p += list(p); self.uv += list(uv); self.ink += [ink]*len(p); self.stand += [stand]*len(p); self.tri += [[a+at for a in t] for t in tri]
    def patch(self, grid, uv, ink, loop=False, stand=False, flip=False):
        """A sheet from a grid of points (rows, columns, 3)."""
        h, w = grid.shape[:2]; tri = []
        for j in range(h-1):
            for i in range(w-1):
                a, b, c, d = j*w+i, j*w+i+1, (j+1)*w+i+1, (j+1)*w+i; tri += [[a, c, b], [a, d, c]] if flip else [[a, b, c], [a, c, d]]
        uv = np.concatenate([uv, np.zeros(uv.shape[:2]+(3-uv.shape[2],))], 2) if uv.shape[2] < 3 else uv
        self.add(grid.reshape(-1, 3), uv.reshape(-1, 3), tri, ink, stand)
    def tube(self, line, r, ink, sides=6, stand=False, up=None, flat=1., closed=False, weave=0.):
        """A cord along points; r may vary. `up` flattens it against that direction."""
        line = np.asarray(line, float); n = len(line); r = np.broadcast_to(r, n)
        t = np.gradient(line, axis=0) if not closed else np.roll(line, -1, 0)-np.roll(line, 1, 0)
        t /= np.maximum(1e-9, np.linalg.norm(t, axis=1, keepdims=True))
        u = np.tile([0, 0, 1.], (n, 1)) if up is None else np.broadcast_to(up, (n, 3))
        x = np.cross(u, t); x /= np.maximum(1e-9, np.linalg.norm(x, axis=1, keepdims=True)); y = np.cross(t, x)
        a = np.linspace(0, 2*np.pi, sides+1); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        g = line[:, None]+(x[:, None]*np.cos(a)[None, :, None]+y[:, None]*np.sin(a)[None, :, None]*flat)*r[:, None, None]
        uv = np.stack([np.broadcast_to(a*r.mean(), (n, sides+1)), np.broadcast_to(run[:, None], (n, sides+1)), np.full((n, sides+1), weave)], 2)
        self.patch(g, uv, ink, stand=stand)
    def inset(self, line, by, closed=False):
        """A line on the cloth, moved away from the edge it runs along."""
        line = np.asarray(line, float); t = np.roll(line, -1, 0)-np.roll(line, 1, 0) if closed else np.gradient(line, axis=0)
        t /= np.maximum(1e-9, np.linalg.norm(t, axis=1, keepdims=True)); _, n = self.on(line); d = np.cross(n, t)
        a, _ = self.on(line+d*4); b, _ = self.on(line-d*4)
        inward = np.linalg.norm(a-line, axis=1).sum() > np.linalg.norm(b-line, axis=1).sum()
        return self.on(line+d*(by if inward else -by))[0]
    def strip(self, a, b, rise, ink, across=8, rib=0., loop=False, flip=False):
        """A band laid between two lines, its edges turned under."""
        w = np.r_[0, .5*(1-np.cos(np.linspace(0, np.pi, across))), 1]; h = np.r_[-.6, np.full(across, rise), -.6]; h[1] *= .55; h[-2] *= .55
        a, b = np.asarray(a, float), np.asarray(b, float); n = len(a); g = np.zeros((n, len(w), 3)); uv = np.zeros((n, len(w), 3))
        run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; wide = np.linalg.norm(b-a, axis=1).mean()
        p = a[:, None]+(b-a)[:, None]*w[None, :, None]; q, m = self.on(p.reshape(-1, 3)); q = q+m*np.tile(h, n)[:, None]
        uv[..., 0] = w*wide; uv[..., 1] = run[:, None]; uv[..., 2] = rib
        if rib: uv[..., 0], uv[..., 1] = run[:, None], w*wide # ribs stand side by side along the band
        self.patch(q.reshape(g.shape), uv, ink, flip=flip)
    def ribbing(self, line, wide, ink, closed=False, pitch=10., high=2.2, thick=2.6, inside=9., weave=1.3, blunt=(True, True), snug=0., tucked=0., fade=None, uneven=0., fine=1, beyond=(0., 0.), curve=0.):
        """A knitted band sewn to an edge: ribs `high` standing on a cloth `thick`, side by side along the edge and running `wide` across it. It goes round
        the edge and a little way up the inside. `high` 0: a plain band, no ribs. `snug`: how much lower it lies towards the garment.
        `tucked`: this much of each end goes flat, under another band. `fade`: how worn it is, (at its edges, in the middle). `uneven`: its far edge wanders by this.
        `fine`: this many ribs, drawn, not modelled, to every `pitch`. `beyond`: how far it carries straight on past each end of the line, where the cloth's own corner is round. `curve`: how round the corner of its near edge is at the start of the line."""
        k = self.form.k; pitch, high, thick, inside = pitch*k, high*k, thick*k, inside*k; line = np.asarray(line, float)
        def soft(a, rounds):
            if closed: return ndimage.gaussian_filter1d(a, rounds, axis=0, mode='wrap')
            b = ndimage.gaussian_filter1d(a, rounds, axis=0, mode='nearest'); m = np.minimum(1, np.minimum(np.arange(len(a)), np.arange(len(a))[::-1])/(2.*rounds))[:, None]; return a*(1-m)+b*m
        ahead = lambda a: (np.roll(a, -1, 0)-np.roll(a, 1, 0)) if closed else np.gradient(a, axis=0)
        unit = lambda a: a/np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))
        r = spaced(np.concatenate([line, line[:1]]) if closed else line, 4*k); r = soft(r[:-1] if closed else r, 2.5)
        # Walk in over the cloth, a few millimetres at a time.
        count = int(np.ceil(wide*k/(4*k))); go = wide*k/count; rows = [r]; _, n = self.on(r); way = np.cross(n, unit(ahead(r))); away = lambda s: np.linalg.norm(self.on(r+s*way*6*k)[0]-r, axis=1).sum()
        sign = 1 if away(1) > away(-1) else -1; into = None
        for _ in range(count):
            _, n = self.on(rows[-1]); d = unit(soft(unit(sign*np.cross(n, unit(ahead(rows[-1])))), 3)); into = d if into is None else into
            rows.append(soft(self.on(rows[-1]+d*go)[0], 1.5))
        P = np.array(rows); mid = P[len(P)//2]; run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([mid, mid[:1]]) if closed else mid, axis=0), axis=1))]
        before, after = np.array(beyond)*k; long = run[-1]+before+after; ribs = max(3, int(round(long/pitch))); phase = np.array([0, .05, .13, .28, .5, .72, .87, .95]) if high else np.linspace(0, 1, 5)[:-1]
        u = np.concatenate([(i+phase) for i in range(ribs)]+[[ribs]]); at = u/ribs*long-before; step = run[-1]/(len(run)-1); col = np.interp(at, run, np.arange(len(run)))+np.minimum(at, 0)/step+np.maximum(at-run[-1], 0)/step; which = self.sheet(P, closed); self.reach[which] = (col[0], col[-1])
        ridge = np.sqrt(np.clip(1-np.abs(2*(u % 1)-1)**3.4, 0, 1)) if high else np.zeros(len(u)); w = wide*k; full = lambda a: np.full(len(u), a)
        top_, low = thick+high*ridge, 1.1*k+.35*high*ridge; rad, c0 = .5*(top_+low), .5*(top_-low); back = np.linspace(min(inside, w-2*k), 0, 1+max(1, int(min(inside, w)/(9*k))))[:-1]
        prof = [(full(back[0]+1.2*k), full(.3*k))]+[(full(d), -low) for d in back]
        prof += [(-rad*np.cos(b)*.95, c0+rad*np.sin(b)) for b in np.radians([-90, -55, -20, 15, 50, 90])]
        prof += [(full(d*w), top_*(1-snug*d)) for d in np.r_[.12, np.linspace(.26, 1, 6)[:-1]]]+[(full(w-1.6*k), top_*(1-snug)*.86), (full(w-.3*k), top_*(1-snug)*.45), (full(w+.3*k), full(-1.2*k))]
        d, h = (np.array([a[i] for a in prof]) for i in (0, 1)); h = h*(1 if not tucked else .25+.75*ss(tucked*k*.7, tucked*k, np.minimum(u, ribs-u)/ribs*long)); c = np.tile(col, (len(prof), 1)); r_ = d/go
        if curve: R = curve*k; s = (c-col[0])*step; c = c+(R-np.sqrt(np.maximum(0, R*R-np.maximum(0, R-np.maximum(0, d))**2)))*np.clip(1-s/(2.5*R), 0, 1)/step
        g = self.spot(which, c, r_, h)
        far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=2).mean(1))]; uv = np.stack([np.tile(u*10.*fine, (len(prof), 1)), np.tile(far[:, None]/k, (1, len(u))), np.full(c.shape, float(weave))], 2)
        if uneven: a = u/ribs*2*np.pi; r_ = r_+np.clip(d/w, 0, 1)*uneven*k/go*(np.sin(a+wide)+.6*np.sin(2*a+2*wide)+.3*np.sin(5*a)); h = h*(1+.05*uneven*np.sin(3*a+wide))
        if fade: near = np.minimum(np.abs(d), np.abs(w-d)); uv = uv*[1, 1, 0]-np.stack([0*d, 0*d, np.where(h > 0, fade[1]+(fade[0]-fade[1])*np.exp(-(near/(2.6*k))**2), fade[1])], 2)
        if not closed: # shut the two ends
            for e, on in zip((0, -1), blunt):
                if not on: continue
                mean = lambda a: .5*(a[:, e]+a[::-1, e])[:, None]; join = lambda a, b: np.concatenate([b, a] if e == 0 else [a, b], 1)
                uv = join(uv, uv[:, :1] if e == 0 else uv[:, -1:]); c, r_, h = join(c, mean(c)), join(r_, mean(r_)), join(h, mean(h))
        self.laid(which, c, r_, h, uv, ink); return which
    def seam(self, line, ink, r=.9, up=.15):
        p, n = self.on(line, up); self.tube(p, r, ink, 5, up=n)
    def stitches(self, line, ink, pitch=5.2, long=.62, r=.42, up=.35, stand=False, lie=None):
        """Topstitching along a line."""
        line = np.asarray(line, float); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        a = np.arange(0, run[-1]-pitch*long, pitch); at = lambda s: np.stack([np.interp(s, run, line[:, i]) for i in range(3)], 1)
        A, Bq = at(a), at(a+pitch*long)
        if lie is not None: n = np.stack([np.interp(a, run, lie[:, i]) for i in range(3)], 1) # this way up
        elif not stand: (A, n), (Bq, _) = self.on(A, up), self.on(Bq, up)
        else: n = np.tile([0, 1., 0], (len(A), 1))
        t = Bq-A; t /= np.maximum(1e-9, np.linalg.norm(t, axis=1, keepdims=True)); x = np.cross(n, t); x /= np.maximum(1e-9, np.linalg.norm(x, axis=1, keepdims=True)); y = np.cross(t, x)
        w = np.arange(4)*np.pi/2+np.pi/4
        for i in range(len(A)):
            ring = x[i]*np.cos(w)[:, None]*r+y[i]*np.sin(w)[:, None]*r
            p = np.concatenate([[A[i]-t[i]*.5*r], A[i]+ring, Bq[i]+ring, [Bq[i]+t[i]*.5*r]])
            tri = []
            for j in range(4):
                k = (j+1) % 4; tri += [[0, 1+k, 1+j], [1+j, 1+k, 5+k], [1+j, 5+k, 5+j], [9, 5+j, 5+k]]
            self.add(p, np.zeros((10, 3)), tri, ink, stand)
    def turned(self, at, n, profile, ink, sides=24, stand=False):
        """Something turned on a lathe: (radius, height) from the middle outwards, standing on `at` along `n`."""
        x = np.cross([0, 1., 0], n); x /= np.linalg.norm(x); y = np.cross(n, x); a = np.linspace(0, 2*np.pi, sides+1)
        g = np.array([at+(x*np.cos(a)[:, None]+y*np.sin(a)[:, None])*r+n*h for r, h in profile]); self.patch(g, np.zeros((len(profile), sides+1, 2)), ink, stand=stand, flip=True); return x, y
    def dome(self, at, n, r, high, ink, sides=20, rings=5, up=None, stand=False):
        """A button or a bead: a low round form on the cloth."""
        up = np.array([0, 1., 0]) if up is None else up; x = np.cross(up, n); x /= np.linalg.norm(x); y = np.cross(n, x)
        a = np.linspace(0, 2*np.pi, sides+1); g = []
        for j in range(rings+1):
            b = j/rings*np.pi/2; g.append(at+(x*np.cos(a)[:, None]+y*np.sin(a)[:, None])*r*np.cos(b)**.55+n*high*np.sin(b))
        self.patch(np.array(g), np.zeros((rings+1, sides+1, 2)), ink, stand=stand)
    def block(self, at, n, up, w, h, d, ink, stand=False):
        """A small box with round corners: half its width and height, and its depth."""
        up = up-n*(up@n); up /= np.linalg.norm(up); x = np.cross(up, n); a = np.linspace(0, 2*np.pi, 29); r = lambda c, e: np.sign(c)*np.abs(c)**e; g = []
        for b in np.linspace(0, np.pi/2, 7): g.append(at+(x*(r(np.cos(a), .35)*w)[:, None]+up*(r(np.sin(a), .35)*h)[:, None])*np.cos(b)**.3+n*d*np.sin(b)**.6)
        self.patch(np.array(g), np.zeros((7, 29, 2)), ink, stand=stand)
    def blocks(self):
        if not self.p: return {'trim': np.zeros((0, 3), int)}
        p = np.array(self.p); q, _, t = trimesh.proximity.closest_point(trimesh.Trimesh(self.base, self.f, process=False), p)
        b = np.clip(np.nan_to_num(trimesh.triangles.points_to_barycentric(self.base[self.f[t]], q)), 0, 1); b /= b.sum(1, keepdims=True)
        nb = normals(self.base, self.f); n = np.einsum('ij,ijk->ik', b, nb[self.f[t]]); n /= np.linalg.norm(n, axis=1, keepdims=True)
        off = p-q; stand = np.array([bool(a) for a in self.stand]); stiff = [i for i, a in enumerate(self.stand) if isinstance(a, tuple)]; held = np.array([isinstance(a, tuple) or a == 'body' for a in self.stand]); h = (off*n).sum(1); off[held] = p[held]; by = p.copy()
        if stiff: by[stiff] = [self.stand[i][1] for i in stiff]
        bone, w = top(self.carry(by)); more = {}
        if self.sheets:
            on = np.array([a is not None for a in self.held]); seat = np.array([(0, 0., 0., 0.) if a is None else a for a in self.held], float); h = np.where(on, seat[:, 3], h); off[on] = np.c_[seat[on, 1:3], np.zeros(on.sum())]
            g = np.concatenate([a.reshape(-1, 3) for a, _ in self.sheets]); q, _, u = trimesh.proximity.closest_point(trimesh.Trimesh(self.base, self.f, process=False), g); B = np.clip(np.nan_to_num(trimesh.triangles.points_to_barycentric(self.base[self.f[u]], q)), 0, 1)
            first = np.cumsum([0]+[a.shape[0]*a.shape[1] for a, _ in self.sheets]); more = {'trimsheet': np.where(on, seat[:, 0], -1).astype(int), 'sheet': self.f[u], 'sheetby': B/B.sum(1, keepdims=True), 'sheets': np.array([[first[i], *a.shape[:2], int(c)] for i, (a, c) in enumerate(self.sheets)])}
        return more | {'trim': np.array(self.tri), 'trimto': self.f[t], 'trimby': b, 'trimoff': np.concatenate([off, np.where(held, -2e6, np.where(stand, -1e6, h))[:, None]], 1),
                'trimuv': np.array(self.uv), 'trimink': np.array(self.ink), 'inks': np.array(self.inks, float), 'trimbone': bone, 'trimweight': w}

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
    """Positive outside the armhole: a line from just past the point of the shoulder down to the armpit, then midway between arm and side."""
    J = form.J['UPPER_L']; k = form.k; y = p[:, 1]; pit = J[1]-58*k; edge = J[0]+6*k
    return np.abs(p[:, 0])-np.where(y > pit, edge-(J[1]+30*k-y)*.30, edge-88*k*.30+(pit-y)*.52)
# A sleeve has one seam, under the arm.
def underarm(form, p):
    """How far in front of the arm's own middle a point lies; only on the sleeves."""
    a = arm(form, p)[2]; return np.where(sleeve(form, p) > -.5*form.k, np.sin(a)*30*form.k, np.nan)
def cloth_pieces(form, c):
    side = np.where(c[:, 0] > 0, 0, 1)
    z = form.J['UPPER_L'][2]
    return np.where(sleeve(form, c) > 0, 3+side, np.where(c[:, 2] > z+4, np.where(c[:, 0] > 0, 1, 2), 0))
cloth_pieces.seams = [sleeve, lambda form, p: p[:, 2]-form.J['UPPER_L'][2]-4, underarm]; cloth_pieces.tubes = (3, 4)
def dropped(by):
    """The same pieces with the sleeve set in `by` millimetres down the arm: a dropped shoulder."""
    def at(form, p):
        a = form.J['UPPER_L']; w = form.J['ELBOW_L']-a; w = w/np.linalg.norm(w); up = np.cross([0, 0, 1.], w); q = p*[1, 1, 1]-a; q[:, 0] = np.abs(p[:, 0])-a[0]
        return np.minimum(sleeve(form, p), q@w+.20*(q@up)-by*form.k) # a little slanted: under the arm it is set in further down
    def pieces(form, c):
        side = np.where(c[:, 0] > 0, 0, 1); z = form.J['UPPER_L'][2]
        return np.where(at(form, c) > 0, 3+side, np.where(c[:, 2] > z+4, np.where(c[:, 0] > 0, 1, 2), 0))
    under = lambda form, p: np.where(at(form, p) > -.5*form.k, np.sin(arm(form, p)[2])*30*form.k, np.nan)
    pieces.seams = [at, cloth_pieces.seams[1], under]; pieces.tubes = (3, 4); return pieces
def paper(form, i, v):
    return np.stack([v[:, 0] if i else -v[:, 0], v[:, 1]], 1)
def inseam(form, v, f):
    """For each corner of a sleeve's triangles: 1 where it lies on the seam and belongs to the back of the sleeve."""
    behind = arm(form, v[f].mean(1))[2] < 0; low = np.abs(arm(form, v)[2]) > np.pi/2
    front = np.zeros(len(v), bool); front[f[~behind]] = True
    return ((front & low)[f] & behind[:, None]).astype(int)
def unrolled(form, i, v, side):
    """side: 1 for a point of the seam as the front has it, -1 as the back has it, 0 anywhere else."""
    s, t, a, l = arm(form, v); f = np.where(side == 0, a, side*np.abs(a))
    return np.stack([f*48*form.k*(-1 if i == 3 else 1), -l], 1) # seen from outside, never from inside: a mirrored start comes out turned
def leg_side(form, p):
    """Positive in front of a trouser leg's side seams."""
    J = form.J; return p[:, 2]-np.interp(p[:, 1], [0, J['KNEE_L'][1], J['HIPS'][1]], [J['FOOT_L'][2], J['KNEE_L'][2], J['HIPS'][2]])
def leg_pieces(form, c): return np.where(c[:, 0] > 0, 0, 1)+np.where(leg_side(form, c) > 0, 10, 12)
leg_pieces.seams = [lambda form, p: p[:, 0], leg_side]
KIND = dict(knit=6, denim=7, jersey=8, velvet=16, cloth=29)
def hexed(x): return [(x >> 16 & 255)/255, (x >> 8 & 255)/255, (x & 255)/255]
