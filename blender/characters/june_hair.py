"""June's hair, sculpted in code: a cap pulled up into a messy high bun, a side-swept fringe from a
part on her left, and face-framing strands. Matches show/seedance/bible/june-face.jpg.

Every lock is data in LOCKS below: control points in head space (metres, Z up, face toward -Y,
June's left is +X), a radius per point and a flatness. Points are snapped onto the skin or the cap
(`snap`: gap above the surface), so moving a point a few millimetres is safe. Re-run the lookdev:
    bash blender/run.sh blender/characters/lookdev.py -- --who june
"""
import math
import numpy as np
import bpy

from lib import sdf as S, mat as M

VOXEL = 0.0007
BOUNDS = ((-0.105, -0.115, -0.11), (0.105, 0.11, 0.215))

# cap: the hair over the skull, thickest on top, thinning to nothing at the hairline
CAP = dict(
    centre=(0, 0.010, 0.026), radii=(0.079, 0.088, 0.090),   # the cranium (june.P["cranium"])
    thick=0.0085,                                            # cap thickness well above the hairline
    ramp=0.022,                                              # height over which it grows from 0
    # hairline height (z) by azimuth around the head (degrees, 0 = front, 180 = nape)
    hairline=((0, 0.060), (40, 0.056), (70, 0.038), (86, 0.012), (100, 0.024), (122, -0.008),
              (150, -0.040), (180, -0.050)),
    grooves=72, groove_depth=0.0009,                         # pulled-up clumps (meridians to the bun)
)
BUN = dict(centre=(0.0, 0.032, 0.150), radii=(0.034, 0.031, 0.026), loops=11, seed=5,
           loop_R=(0.020, 0.030), loop_r=(0.0085, 0.0120))

# locks: name -> (points, radii, flat, snap_gap or None)
LOCKS = {
    # the fringe: from the part on her left (+X) across the forehead and down her right temple
    "fringe_a": ([(0.034, -0.030, 0.112), (0.018, -0.060, 0.094), (-0.002, -0.078, 0.071), (-0.024, -0.082, 0.053),
                  (-0.044, -0.074, 0.037), (-0.060, -0.060, 0.016), (-0.067, -0.050, -0.012), (-0.066, -0.046, -0.040),
                  (-0.060, -0.048, -0.066)],
                 [0.013, 0.016, 0.017, 0.016, 0.013, 0.010, 0.0075, 0.005, 0.0022], 0.33, 0.0022),
    "fringe_b": ([(0.040, -0.020, 0.118), (0.020, -0.050, 0.104), (-0.006, -0.068, 0.088), (-0.032, -0.072, 0.068),
                  (-0.054, -0.062, 0.046), (-0.068, -0.048, 0.022), (-0.074, -0.038, -0.004)],
                 [0.012, 0.015, 0.015, 0.014, 0.011, 0.008, 0.003], 0.33, 0.0030),
    "fringe_c": ([(0.026, -0.045, 0.100), (0.012, -0.072, 0.078), (-0.004, -0.084, 0.058), (-0.020, -0.086, 0.044),
                  (-0.034, -0.082, 0.034), (-0.044, -0.076, 0.028)],
                 [0.009, 0.011, 0.011, 0.009, 0.006, 0.0022], 0.35, 0.0018),
    "fringe_d": ([(0.030, -0.050, 0.104), (0.018, -0.074, 0.082), (0.006, -0.086, 0.062), (-0.006, -0.088, 0.050)],
                 [0.005, 0.006, 0.004, 0.0010], 0.5, 0.0014),
    # face-framing strands
    "frame_r": ([(-0.056, -0.040, 0.060), (-0.068, -0.040, 0.030), (-0.072, -0.036, 0.000), (-0.070, -0.036, -0.030),
                 (-0.064, -0.040, -0.060), (-0.056, -0.044, -0.085)],
                [0.006, 0.0075, 0.007, 0.006, 0.004, 0.0016], 0.45, 0.0020),
    "frame_l1": ([(0.050, -0.045, 0.070), (0.062, -0.052, 0.045), (0.068, -0.052, 0.018), (0.070, -0.050, -0.012),
                  (0.068, -0.050, -0.042), (0.062, -0.052, -0.070), (0.056, -0.054, -0.092)],
                 [0.005, 0.005, 0.0048, 0.0042, 0.0034, 0.0022, 0.0008], 0.6, 0.0025),
    "frame_l2": ([(0.058, -0.030, 0.060), (0.070, -0.036, 0.030), (0.075, -0.034, 0.000), (0.074, -0.034, -0.030),
                  (0.070, -0.036, -0.055)],
                 [0.004, 0.004, 0.0035, 0.0025, 0.0008], 0.6, 0.0030),
    # hair over the sides, pulled up into the bun
    "side_l1": ([(0.072, -0.004, 0.040), (0.070, 0.000, 0.075), (0.055, 0.008, 0.105), (0.030, 0.018, 0.126),
                 (0.012, 0.024, 0.136)], [0.004, 0.008, 0.009, 0.008, 0.006], 0.4, 0.0010),
    "side_l2": ([(0.068, 0.030, 0.030), (0.066, 0.034, 0.070), (0.050, 0.034, 0.102), (0.028, 0.030, 0.124),
                 (0.010, 0.028, 0.136)], [0.004, 0.008, 0.009, 0.008, 0.006], 0.4, 0.0010),
    "side_r1": ([(-0.072, -0.004, 0.040), (-0.070, 0.000, 0.075), (-0.055, 0.008, 0.105), (-0.030, 0.018, 0.126),
                 (-0.012, 0.024, 0.136)], [0.004, 0.008, 0.009, 0.008, 0.006], 0.4, 0.0010),
    "side_r2": ([(-0.068, 0.030, 0.030), (-0.066, 0.034, 0.070), (-0.050, 0.034, 0.102), (-0.028, 0.030, 0.124),
                 (-0.010, 0.028, 0.136)], [0.004, 0.008, 0.009, 0.008, 0.006], 0.4, 0.0010),
}
LOCK_K = 0.0032
# split a big lock into strands that fan toward the tip: name -> (strands, fan at the tip (m), thinning,
# length jitter (fraction cut off the end), seed). Strands melt together less (STRAND_K) so they separate.
SPLIT = {
    "fringe_a": (6, 0.022, 0.48, 0.25, 1),
    "fringe_b": (5, 0.018, 0.50, 0.30, 2),
    "fringe_c": (4, 0.014, 0.55, 0.30, 3),
    "frame_r": (3, 0.010, 0.60, 0.20, 4),
    "frame_l1": (3, 0.008, 0.62, 0.25, 5),
}
STRAND_K = 0.0016
FLYAWAYS = dict(n=70, seed=11, radius=0.00020, length=(0.012, 0.045), lift=0.7)   # loose single hairs          # how much neighbouring locks melt together (smaller = deeper grooves)

COL = dict(base=(0.014, 0.0085, 0.006), light=(0.042, 0.026, 0.017), sheen=(0.6, 0.65, 0.75))


# ------------------------------------------------------------------ pieces

def _hairline_z(theta_deg):
    xs, zs = zip(*CAP["hairline"])
    return np.interp(np.abs(theta_deg), xs, zs).astype(np.float32)


def _azimuth(P):
    return np.degrees(np.arctan2(P[..., 0], -(P[..., 1] - 0.010)))


def cap_sdf():
    ell = S.ellipsoid(CAP["centre"], CAP["radii"])
    def f(P):
        th = _azimuth(P)
        above = P[..., 2] - _hairline_z(th)
        s = np.clip(above / CAP["ramp"], 0, 1); s = s * s * (3 - 2 * s)
        groove = CAP["groove_depth"] * (0.5 + 0.5 * np.sin(np.radians(th) * CAP["grooves"]
                                                          + 1.7 * np.sin(np.radians(th) * 7.0)))
        d = ell(P) - (CAP["thick"] * s - 0.0012) + groove * s
        return np.maximum(d, -above - 0.001)
    return f


def _frames(path, normals):
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = normals - (normals * T).sum(1, keepdims=True) * T
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    return T, N


def lock_path(name, surface):
    pts, radii, flat, gap = LOCKS[name]
    ctrl = np.asarray(pts, dtype=np.float32)
    r = np.asarray(radii, dtype=np.float32)
    if gap is not None:
        ctrl = S.snap(surface, ctrl, r * flat + gap)
    per = 6
    path = S.catmull(ctrl, per)
    t_ctrl = np.arange(len(ctrl)) * per
    rr = np.interp(np.arange(len(path)), t_ctrl, r).astype(np.float32)
    nrm = S.gradient(surface, path)
    return path, rr, nrm, flat


def split_lock(name, path, rr, nrm, flat, surface):
    """One lock -> several strands side by side across it, fanning apart toward the tip, some shorter."""
    n, fan, thin, jitter, seed = SPLIT[name]
    rng = np.random.default_rng(seed)
    T, N = _frames(path, nrm)
    B = np.cross(T, N)
    t = np.linspace(0, 1, len(path))[:, None]
    out = []
    for k in range(n):
        u = (k - (n - 1) / 2) / max(n - 1, 1)                  # -0.5 .. 0.5 across the lock
        across = rr[:, None] * 0.9 * u * 2 * (1 - t) + fan * u * 2 * t
        wob = rng.normal(scale=0.0015) * np.sin(t * np.pi * rng.uniform(1, 2.5) + rng.uniform(0, 6))
        p = path + B * (across + wob)
        cut = int(len(p) * (1 - rng.uniform(0, jitter)))
        p = p[:max(cut, 4)]
        r = rr[:len(p)] * thin * rng.uniform(0.85, 1.15)
        r = r * np.minimum(1.0, (len(p) - 1 - np.arange(len(p))) / 6 + 0.25)   # taper the cut end
        gap = r * flat + 0.0012 + 0.0008 * abs(u)
        p = S.snap(surface, p, gap, iters=6)
        out.append((f"{name}_s{k}", p.astype(np.float32), r.astype(np.float32), S.gradient(surface, p), flat * 1.15))
    return out


def bun_loops():
    rng = np.random.default_rng(BUN["seed"])
    c = np.asarray(BUN["centre"], dtype=np.float32)
    loops = []
    for i in range(BUN["loops"]):
        ax = rng.normal(size=3); ax[2] += 1.2; ax /= np.linalg.norm(ax)
        U = np.cross(ax, [1, 0, 0]); U /= np.linalg.norm(U); V = np.cross(ax, U)
        R = rng.uniform(*BUN["loop_R"]); r = rng.uniform(*BUN["loop_r"])
        a0 = rng.uniform(0, 2 * np.pi); span = rng.uniform(np.radians(200), np.radians(320))
        t = np.linspace(a0, a0 + span, 28)
        off = c + rng.normal(scale=0.004, size=3).astype(np.float32)
        path = (off + R * (np.cos(t)[:, None] * U + np.sin(t)[:, None] * V)).astype(np.float32)
        taper = np.minimum(1.0, np.minimum((t - a0) / 0.6, (a0 + span - t) / 0.6))
        rr = (r * (0.55 + 0.45 * np.clip(taper, 0, 1))).astype(np.float32)
        nrm = path - off; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
        loops.append((f"bun_{i}", path, rr, nrm, 0.7))
    return loops


def _chain(path, rr, nrm, flat):
    segs = []
    for i in range(len(path) - 1):
        n = nrm[i] + nrm[i + 1]
        segs.append(S.flat_capsule(path[i], path[i + 1], rr[i], rr[i + 1], n, flat))
    return segs


# ------------------------------------------------------------------ build

def build(col, head_obj, head_sdf):
    """Mesh the hair into `col`, parented to the head. head_sdf: the skin's distance function."""
    cap = cap_sdf()
    surface = S.union(head_sdf, cap)
    g = S.Grid(BOUNDS, VOXEL)
    lo = np.asarray(CAP["centre"]) - np.asarray(CAP["radii"]) - 0.012
    hi = np.asarray(CAP["centre"]) + np.asarray(CAP["radii"]) + 0.012
    g.add(cap, lo, hi)
    bc, br = np.asarray(BUN["centre"]), np.asarray(BUN["radii"])
    g.add(S.ellipsoid(BUN["centre"], BUN["radii"]), bc - br, bc + br, k=0.010)
    chains = []
    for name in LOCKS:
        path, rr, nrm, flat = lock_path(name, surface)
        if name in SPLIT:
            chains += split_lock(name, path, rr, nrm, flat, surface)
        else:
            chains.append((name, path, rr, nrm, flat))
    chains += bun_loops()
    for name, path, rr, nrm, flat in chains:
        g.add_chain(_chain(path, rr, nrm, flat), k=STRAND_K if "_s" in name else LOCK_K)
    obj = g.mesh("june_hair", smooth_iters=3, collection=col)
    _flow_attributes(obj, cap, chains)
    obj.data.materials.append(hair_material())
    obj.parent = head_obj
    flyaways(col, obj)
    return obj


def flyaways(col, hair_obj):
    """Loose single hairs lifting off the bun, the crown and the fringe: thin curves (render as tubes)."""
    F = FLYAWAYS
    rng = np.random.default_rng(F["seed"])
    me = hair_obj.data
    n = len(me.vertices)
    V = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3)
    N = np.empty(n * 3, np.float32); me.vertices.foreach_get("normal", N); N = N.reshape(-1, 3)
    D = np.empty(n * 3, np.float32); me.attributes["hair_dir"].data.foreach_get("vector", D); D = D.reshape(-1, 3)
    ok = np.where((V[:, 2] > 0.05) | ((V[:, 1] < -0.06) & (V[:, 2] > 0.0)))[0]
    roots = rng.choice(ok, size=min(F["n"], len(ok)), replace=False)
    cu = bpy.data.curves.new("june_flyaways", "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth = F["radius"]; cu.bevel_resolution = 1
    for i in roots:
        p = V[i] - N[i] * 0.001
        d = N[i] * F["lift"] + D[i] * (1 - F["lift"]) + rng.normal(scale=0.35, size=3)
        d /= np.linalg.norm(d)
        L = rng.uniform(*F["length"]); bend = rng.normal(scale=0.6, size=3)
        sp = cu.splines.new("POLY"); sp.points.add(6)
        for k in range(7):
            t = k / 6
            q = p + d * L * t + (bend * 0.25 + np.array([0, 0, -0.35])) * L * t * t
            sp.points[k].co = (*q, 1.0); sp.points[k].radius = 1.0 - 0.8 * t
    ob = bpy.data.objects.new("june_flyaways", cu); col.objects.link(ob)
    ob.data.materials.append(M.principled("june_flyaway", color=COL["light"], rough=0.45, spec=0.5))
    ob.parent = hair_obj
    return ob


def _flow_attributes(obj, cap, chains):
    """Per vertex: hair_uv = (across-strand coordinate, along-strand coordinate, lock seed) and
    hair_dir = strand direction, from the nearest piece (the cap or a lock). The shader draws
    fine strands with them and points the anisotropic highlight along the hair."""
    me = obj.data
    n = len(me.vertices)
    V = np.empty(n * 3, dtype=np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3)
    best = cap(V)
    th = np.radians(_azimuth(V))
    uv = np.stack([th * 0.085, V[:, 2], np.zeros(n, np.float32)], axis=1)
    up = np.array([0, 0, 1], np.float32)
    bc = np.asarray(BUN["centre"], np.float32)
    to_bun = bc - V; to_bun /= np.linalg.norm(to_bun, axis=1, keepdims=True)
    dirs = to_bun.copy()
    for li, (name, path, rr, nrm, flat) in enumerate(chains):
        lo = path.min(0) - rr.max() - 0.003; hi = path.max(0) + rr.max() + 0.003
        idx = np.where(np.all((V > lo) & (V < hi), axis=1))[0]
        if len(idx) == 0:
            continue
        Q = V[idx]
        T, N = _frames(path, nrm)
        seglen = np.linalg.norm(np.diff(path, axis=0), axis=1)
        s0 = np.concatenate([[0], np.cumsum(seglen)])
        dmin = np.full(len(idx), np.inf, np.float32); seg = np.zeros(len(idx), int); hh = np.zeros(len(idx), np.float32)
        for i in range(len(path) - 1):
            a, b = path[i], path[i + 1]; ba = b - a; L2 = float(ba @ ba) or 1e-12
            h = np.clip(((Q - a) @ ba) / L2, 0, 1)
            d = np.linalg.norm(Q - a - h[:, None] * ba, axis=1) - (rr[i] + (rr[i + 1] - rr[i]) * h)
            m = d < dmin
            dmin[m] = d[m]; seg[m] = i; hh[m] = h[m]
        win = dmin < best[idx]
        if not np.any(win):
            continue
        w = idx[win]; si = seg[win]; h = hh[win]
        a = path[si]; ba = path[si + 1] - a
        c = a + h[:, None] * ba
        rv = V[w] - c
        Tn = T[si]; Nn = N[si]; Bn = np.cross(Tn, Nn)
        ang = np.arctan2((rv * Bn).sum(1), (rv * Nn).sum(1))
        rad = rr[si] + (rr[si + 1] - rr[si]) * h
        best[w] = dmin[win]
        uv[w, 0] = ang * rad + li * 0.37
        uv[w, 1] = s0[si] + h * seglen[si]
        uv[w, 2] = (li * 0.618) % 1.0
        dirs[w] = Tn
    a1 = me.attributes.new("hair_uv", "FLOAT_VECTOR", "POINT"); a1.data.foreach_set("vector", uv.ravel())
    a2 = me.attributes.new("hair_dir", "FLOAT_VECTOR", "POINT"); a2.data.foreach_set("vector", dirs.ravel())


def hair_material(name="june_hair"):
    """Sculpted feature-film hair: dark brown, fine strands along the flow, clump-to-clump variation,
    an anisotropic highlight running along the hair and a cool sheen."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = M.principled(name, color=COL["base"], rough=0.40, spec=0.5, sheen=0.08, sheen_rough=0.4,
                     sheen_tint=COL["sheen"])
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Anisotropic"].default_value = 0.6
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "hair_uv"
    ad = nt.nodes.new("ShaderNodeAttribute"); ad.attribute_name = "hair_dir"
    nt.links.new(ad.outputs["Vector"], b.inputs["Tangent"])
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(at.outputs["Vector"], sep.inputs[0])
    def mapped(su, sv, sw):
        cb = nt.nodes.new("ShaderNodeCombineXYZ")
        for i, (axis, sc) in enumerate((("X", su), ("Y", sv), ("Z", sw))):
            mu = nt.nodes.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = sc
            nt.links.new(sep.outputs[axis], mu.inputs[0]); nt.links.new(mu.outputs[0], cb.inputs[i])
        return cb.outputs[0]
    fine = nt.nodes.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 1.0
    fine.inputs["Detail"].default_value = 3.0
    nt.links.new(mapped(2600.0, 40.0, 50.0), fine.inputs["Vector"])
    clump = nt.nodes.new("ShaderNodeTexNoise"); clump.inputs["Scale"].default_value = 1.0
    nt.links.new(mapped(260.0, 8.0, 20.0), clump.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    cr.elements[0].position = 0.30; cr.elements[0].color = (*[c * 0.7 for c in COL["base"]], 1)
    cr.elements[1].position = 0.75; cr.elements[1].color = (*COL["light"], 1)
    mixv = nt.nodes.new("ShaderNodeMath"); mixv.operation = "MULTIPLY_ADD"
    nt.links.new(fine.outputs["Fac"], mixv.inputs[0]); mixv.inputs[1].default_value = 0.6
    nt.links.new(clump.outputs["Fac"], mixv.inputs[2])
    half = nt.nodes.new("ShaderNodeMath"); half.operation = "MULTIPLY"; half.inputs[1].default_value = 0.62
    nt.links.new(mixv.outputs[0], half.inputs[0]); nt.links.new(half.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.0005
    nt.links.new(fine.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m
