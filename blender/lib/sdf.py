"""Signed distance fields in numpy, meshed with OpenVDB inside Blender.

A shape is a function P -> distance, where P is an (..., 3) float32 array of points
(metres, Blender axes: Z up, characters face -Y, character's left is +X).
Negative inside, positive outside. Compose with the smooth operators, then
`to_mesh()` turns the zero level set into a quad mesh object.

    head = smooth_union(ellipsoid((0, 0, 0), (0.08, 0.09, 0.1)), sphere((0, -0.09, 0), 0.02), k=0.02)
    obj = to_mesh(head, bounds=((-0.1, -0.12, -0.12), (0.1, 0.1, 0.12)), voxel=0.0012, name="head")
"""
import math
import numpy as np

F = np.float32


def _v(x):
    return np.asarray(x, dtype=F)


def rot(euler_deg=(0, 0, 0)):
    """3x3 rotation from XYZ euler degrees (Blender's default order)."""
    x, y, z = (math.radians(a) for a in euler_deg)
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (rz @ ry @ rx).astype(F)


def _local(P, c, R):
    p = P - _v(c)
    return p @ R if R is not None else p   # row vectors: p @ R == R^T p


# ---------------------------------------------------------------- primitives

def sphere(c, r):
    c = _v(c)
    return lambda P: np.linalg.norm(P - c, axis=-1) - r


def ellipsoid(c, radii, euler=None):
    """Inigo Quilez's bound for an ellipsoid; exact enough for modelling."""
    r = _v(radii); R = rot(euler) if euler else None
    def f(P):
        p = _local(P, c, R)
        k0 = np.linalg.norm(p / r, axis=-1)
        k1 = np.linalg.norm(p / (r * r), axis=-1)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
    return f


def capsule(a, b, r, r2=None):
    """Segment a-b with radius r (or a round cone from r at a to r2 at b)."""
    a, b = _v(a), _v(b)
    ba = b - a; L2 = float(ba @ ba)
    if r2 is None:
        def f(P):
            pa = P - a
            h = np.clip((pa @ ba) / L2, 0.0, 1.0)
            return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - r
        return f
    def g(P):  # round cone approximated by interpolated radius (fine for gentle tapers)
        pa = P - a
        h = np.clip((pa @ ba) / L2, 0.0, 1.0)
        return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - (r + (r2 - r) * h)
    return g


def tube(points, radii):
    """A chain of capsules through points with per-point radii, smooth-joined."""
    parts = [capsule(points[i], points[i + 1], radii[i], radii[i + 1]) for i in range(len(points) - 1)]
    return union(*parts)


def box(c, half, round_r=0.0, euler=None):
    h = _v(half) - round_r; R = rot(euler) if euler else None
    def f(P):
        q = np.abs(_local(P, c, R)) - h
        return np.linalg.norm(np.maximum(q, 0.0), axis=-1) + np.minimum(np.max(q, axis=-1), 0.0) - round_r
    return f


def torus(c, R_major, r_minor, euler=None):
    """Ring in the local XY plane."""
    R = rot(euler) if euler else None
    def f(P):
        p = _local(P, c, R)
        q = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2) - R_major
        return np.sqrt(q * q + p[..., 2] ** 2) - r_minor
    return f


def plane(point, normal):
    """Half-space: negative on the side the normal points away from."""
    n = _v(normal); n = n / np.linalg.norm(n); p0 = _v(point)
    return lambda P: (P - p0) @ n


def stroke(points, radii, axes=(0, 2)):
    """A tapered 2D stroke (polyline through `points` with per-point half-widths), extruded along the
    remaining axis. `axes` picks the plane: (0, 2) is the front (XZ) view. Use it to cut decals such as
    brows or a hairline out of a shell over a surface."""
    pts = np.asarray(points, dtype=F); rr = np.asarray(radii, dtype=F); i, j = axes
    def f(P):
        q = np.stack([P[..., i], P[..., j]], axis=-1)
        d = np.full(P.shape[:-1], np.inf, dtype=F)
        for k in range(len(pts) - 1):
            a, b = pts[k], pts[k + 1]; ba = b - a; L2 = float(ba @ ba)
            h = np.clip(((q - a) @ ba) / L2, 0.0, 1.0)
            dist = np.linalg.norm(q - a - h[..., None] * ba, axis=-1) - (rr[k] + (rr[k + 1] - rr[k]) * h)
            d = np.minimum(d, dist)
        return d
    return f


def shell(f, inner, outer):
    """The layer between f's surface offset by `inner` and by `outer` (metres, outer > inner)."""
    mid, half = (inner + outer) * 0.5, (outer - inner) * 0.5
    return lambda P: np.abs(f(P) - mid) - half


# ---------------------------------------------------------------- operators

def union(*fs):
    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            d = np.minimum(d, g(P))
        return d
    return f


def _smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smooth_union(*fs, k=0.01):
    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            d = _smin(d, g(P), k)
        return d
    return f


def smooth_subtract(a, b, k=0.01):
    """a minus b, with a rounded seam."""
    return lambda P: -_smin(-a(P), b(P), k)


def smooth_intersect(a, b, k=0.01):
    return lambda P: -_smin(-a(P), -b(P), k)


def subtract(a, b):
    return lambda P: np.maximum(a(P), -b(P))


def intersect(a, b):
    return lambda P: np.maximum(a(P), b(P))


def offset(a, d):
    return lambda P: a(P) - d


def mirror_x(f):
    """Evaluate f on |x| so a shape built on the +X side appears on both sides."""
    def g(P):
        Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0])
        return f(Q)
    return g


def displace(a, fn):
    """Add a small displacement fn(P) (metres) to a's distance."""
    return lambda P: a(P) + fn(P)


# ---------------------------------------------------------------- meshing

def evaluate(f, bounds, voxel):
    lo, hi = _v(bounds[0]), _v(bounds[1])
    n = np.ceil((hi - lo) / voxel).astype(int) + 1
    xs = lo[0] + np.arange(n[0], dtype=F) * voxel
    ys = lo[1] + np.arange(n[1], dtype=F) * voxel
    zs = lo[2] + np.arange(n[2], dtype=F) * voxel
    out = np.empty(n, dtype=F)
    Y, Z = np.meshgrid(ys, zs, indexing="ij")
    step = max(1, int(4_000_000 // (n[1] * n[2])))
    for i0 in range(0, n[0], step):
        i1 = min(n[0], i0 + step)
        P = np.empty((i1 - i0, n[1], n[2], 3), dtype=F)
        P[..., 0] = xs[i0:i1, None, None]
        P[..., 1] = Y[None]
        P[..., 2] = Z[None]
        out[i0:i1] = f(P)
    return out, lo


def _mesh_from_array(d, lo, voxel, name, smooth_iters, collection):
    import bpy, openvdb as vdb
    d = np.clip(d, -4 * voxel, 4 * voxel)
    grid = vdb.FloatGrid(background=float(4 * voxel))
    grid.copyFromArray(d, tolerance=0.0)
    pts, quads = grid.convertToQuads(isovalue=0.0)
    verts = lo + pts.astype(F) * voxel
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.ravel())
    nq = len(quads)
    me.loops.add(nq * 4)
    me.loops.foreach_set("vertex_index", quads.astype(np.int32).ravel())
    me.polygons.add(nq)
    me.polygons.foreach_set("loop_start", np.arange(0, nq * 4, 4, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(nq, 4, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    # make normals point out of the shape: the signed volume (divergence theorem) must be positive
    npoly = len(me.polygons)
    nrm = np.empty(npoly * 3, dtype=F); me.polygons.foreach_get("normal", nrm)
    ctr = np.empty(npoly * 3, dtype=F); me.polygons.foreach_get("center", ctr)
    area = np.empty(npoly, dtype=F); me.polygons.foreach_get("area", area)
    if float(((nrm.reshape(-1, 3) * ctr.reshape(-1, 3)).sum(1) * area).sum()) < 0:
        me.flip_normals()
    me.shade_smooth()
    obj = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(obj)
    if smooth_iters:
        m = obj.modifiers.new("smooth", "LAPLACIANSMOOTH")
        m.iterations = smooth_iters; m.lambda_factor = 0.6; m.use_volume_preserve = True
        m.use_normalized = True
    return obj


def to_mesh(f, bounds, voxel, name="sdf", smooth_iters=6, collection=None):
    """Mesh the zero level set of f into a new Blender object (smooth shaded)."""
    d, lo = evaluate(f, bounds, voxel)
    return _mesh_from_array(d, lo, voxel, name, smooth_iters, collection)


# ---------------------------------------------------------------- sparse building (many small parts)

class Grid:
    """A dense distance grid filled part by part, each part evaluated only inside its own box.
    Use it for shapes made of dozens of pieces (hair locks, knit cables) that would be slow as one f."""

    def __init__(self, bounds, voxel):
        self.lo = _v(bounds[0]); self.voxel = voxel
        self.n = np.ceil((_v(bounds[1]) - self.lo) / voxel).astype(int) + 1
        self.d = np.full(self.n, 1.0, dtype=F)

    def _block(self, lo, hi, pad):
        i0 = np.clip(np.floor((_v(lo) - pad - self.lo) / self.voxel).astype(int), 0, self.n)
        i1 = np.clip(np.ceil((_v(hi) + pad - self.lo) / self.voxel).astype(int) + 1, 0, self.n)
        return i0, i1

    def _coords(self, i0, i1):
        ax = [self.lo[a] + np.arange(i0[a], i1[a], dtype=F) * self.voxel for a in range(3)]
        X, Y, Z = np.meshgrid(*ax, indexing="ij")
        return np.stack([X, Y, Z], axis=-1)

    def add(self, f, lo, hi, k=0.0):
        """Union f (whose surface lies inside the box lo..hi) into the grid, smoothly with radius k."""
        i0, i1 = self._block(lo, hi, k + 4 * self.voxel + 0.002)
        if np.any(i1 <= i0):
            return
        sl = tuple(slice(i0[a], i1[a]) for a in range(3))
        d = f(self._coords(i0, i1))
        self.d[sl] = _smin(self.d[sl], d, k) if k > 0 else np.minimum(self.d[sl], d)

    def add_chain(self, segs, k=0.0):
        """Union a chain of pieces [(f, lo, hi), ...] exactly among themselves, then smoothly (k) into the grid."""
        lo = np.min([s[1] for s in segs], axis=0); hi = np.max([s[2] for s in segs], axis=0)
        i0, i1 = self._block(lo, hi, k + 4 * self.voxel + 0.002)
        if np.any(i1 <= i0):
            return
        T = np.full(tuple(i1 - i0), 1.0, dtype=F)
        for f, slo, shi in segs:
            j0, j1 = self._block(slo, shi, 4 * self.voxel + 0.002)
            j0 = np.maximum(j0, i0); j1 = np.minimum(j1, i1)
            if np.any(j1 <= j0):
                continue
            sub = tuple(slice(j0[a] - i0[a], j1[a] - i0[a]) for a in range(3))
            T[sub] = np.minimum(T[sub], f(self._coords(j0, j1)))
        sl = tuple(slice(i0[a], i1[a]) for a in range(3))
        self.d[sl] = _smin(self.d[sl], T, k) if k > 0 else np.minimum(self.d[sl], T)

    def mesh(self, name="sdf", smooth_iters=4, collection=None):
        return _mesh_from_array(self.d, self.lo, self.voxel, name, smooth_iters, collection)


# ---------------------------------------------------------------- paths, snapping, flat tubes

def catmull(points, per=6):
    """A smooth path through `points` (uniform Catmull-Rom), `per` samples per span."""
    Pp = np.asarray(points, dtype=F)
    if len(Pp) < 3:
        return Pp
    ext = np.vstack([2 * Pp[0] - Pp[1], Pp, 2 * Pp[-1] - Pp[-2]])
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for t in np.linspace(0, 1, per, endpoint=False):
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t))
    out.append(Pp[-1])
    return np.asarray(out, dtype=F)


def gradient(f, pts, h=2e-4):
    pts = np.asarray(pts, dtype=F)
    g = np.stack([f(pts + e) - f(pts - e) for e in np.eye(3, dtype=F) * h], axis=-1) / (2 * h)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


def snap(f, pts, offset, iters=12):
    """Move points along f's gradient until each sits `offset` (metres, scalar or per point) outside f's surface."""
    p = np.asarray(pts, dtype=F).copy()
    off = np.broadcast_to(np.asarray(offset, dtype=F), p.shape[:1])
    for _ in range(iters):
        p = p - (f(p) - off)[:, None] * gradient(f, p)
    return p


def flat_capsule(a, b, ra, rb, normal, flat=0.5):
    """Segment a-b with an elliptical cross-section: radius r across, r*flat along `normal` (the thin
    direction, e.g. away from the scalp). Returns (f, lo, hi) for Grid.add_chain."""
    a, b = _v(a), _v(b); ba = b - a; L = float(np.linalg.norm(ba)); T = ba / max(L, 1e-9)
    N = _v(normal) - float(_v(normal) @ T) * T; N = N / max(float(np.linalg.norm(N)), 1e-9)
    B = np.cross(T, N).astype(F)
    def f(Pt):
        pa = Pt - a
        t = pa @ T
        h = np.clip(t / max(L, 1e-9), 0.0, 1.0)
        q = pa - (h * L)[..., None] * T
        r = ra + (rb - ra) * h
        rn = r * flat
        qn, qb, qt = q @ N, q @ B, q @ T
        k0 = np.sqrt((qn / rn) ** 2 + (qb / r) ** 2 + (qt / rn) ** 2)
        k1 = np.sqrt((qn / rn ** 2) ** 2 + (qb / r ** 2) ** 2 + (qt / rn ** 2) ** 2)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
    rmax = max(ra, rb)
    return f, np.minimum(a, b) - rmax, np.maximum(a, b) + rmax
