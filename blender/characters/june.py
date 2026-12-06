"""June, built in code: a sculpted signed-distance head with real eyes, blink lids, an opening mouth,
teeth, brows and sculpted hair, matching the user's reference cut (show/seedance/bible/june-face.jpg).

Head space: metres, Z up, the face looks down -Y, June's left is +X, origin at the head's centre
(eye level). Every proportion is a named number in P below: change one, re-run the lookdev
(`bash blender/run.sh blender/characters/lookdev.py -- --who june`).
"""
import math
import numpy as np
import bpy
from mathutils import Vector, Matrix

from lib import sdf as S, mat as M

# ------------------------------------------------------------------ proportions (metres)
P = dict(
    voxel=0.0008,                      # meshing resolution (0.0006 for finals)
    cranium=((0, 0.010, 0.026), (0.079, 0.088, 0.090)),
    face=((0, -0.022, -0.020), (0.059, 0.056, 0.058)),
    jaw=((0, -0.028, -0.046), (0.041, 0.046, 0.034)),
    chin=((0, -0.058, -0.066), (0.0140, 0.017, 0.0125)),
    cheek=((0.046, -0.046, -0.012), (0.025, 0.022, 0.021)),
    cheek_low=((0.027, -0.054, -0.036), (0.016, 0.018, 0.015)),
    brow_ridge=((0.025, -0.063, 0.024), (0.023, 0.012, 0.009)),
    temple_cut=None,
    # eyes
    eye_c=(0.0300, -0.0615, 0.000),     # +X side, mirrored
    eye_r=0.0176,
    lid_skin=0.0026,                   # flesh over the eyeball around the opening
    open_half_w=0.0166,                # almond opening: half width (corner to centre)
    open_top=0.0104,                   # flesh cut above the eye centre (the blink lid covers below this)
    open_bot=-0.0088,                  # lower lid line below the eye centre
    open_inner_shift=0.0018,           # upper arc peak shifted toward the nose
    lid_h=0.0083,                      # visible upper lid line height at the centre (rest)
    canthal_deg=5.0,                   # outer corner raised
    iris_frac=0.57,                    # iris radius / eye radius (front view)
    pupil_frac=0.38,                   # pupil radius / iris radius
    # brows: front-view stroke (x, z, half-width) from the inner end out, mirrored; a layer on the skin
    brow=((0.0080, 0.0185, 0.0034), (0.0170, 0.0240, 0.0040), (0.0300, 0.0268, 0.0034),
          (0.0430, 0.0240, 0.0024), (0.0515, 0.0180, 0.0010)),
    brow_thick=0.0014,
    # nose
    nose_bridge=((0, -0.080, -0.004), (0, -0.0930, -0.024), 0.0036, 0.0056),
    nose_tip=((0, -0.0955, -0.0268), 0.0068),
    nose_ala=((0.0090, -0.0880, -0.0305), 0.0046),
    nostril=((0.0058, -0.0935, -0.0345), (0.0026, 0.0036, 0.0016)),
    # mouth
    mouth=(0, -0.0850, -0.0470),
    lip_up=((0, -0.0852, -0.0436), (0.0162, 0.0084, 0.0052)),
    lip_lo=((0, -0.0840, -0.0518), (0.0146, 0.0090, 0.0066)),
    slit=((0, -0.0900, -0.0471), (0.0162, 0.0140, 0.0009)),
    cavity=((0, -0.0680, -0.0481), (0.0160, 0.0150, 0.0100)),
    # ears and neck
    ear=((0.0755, 0.008, -0.004), (0.0095, 0.015, 0.024)),
    neck=((0, 0.014, -0.050), (0, 0.022, -0.200), 0.036, 0.040),
)

COL = dict(  # linear RGB
    skin=(0.56, 0.25, 0.135), lips=(0.46, 0.14, 0.11), blush=(0.66, 0.21, 0.13), lid=(0.40, 0.17, 0.10),
    mouth_in=(0.18, 0.03, 0.03), teeth=(0.80, 0.77, 0.70), tongue=(0.45, 0.10, 0.10),
    iris=(0.20, 0.075, 0.025), hair=(0.030, 0.018, 0.012), brow=(0.040, 0.020, 0.012),
)


def _eye_centres():
    c = np.array(P["eye_c"], dtype=np.float32)
    return c, c * np.array([-1, 1, 1], dtype=np.float32)


def _eye_frame(side):
    """Rotation of the eye's opening: canthal tilt about the eye's forward (-Y) axis."""
    tilt = P["canthal_deg"] * (1 if side > 0 else -1)
    return S.rot((0, -tilt, 0))


def _circle(half_w, h, shift=0.0):
    """Circle through the corners (+-half_w, 0) and (shift, h) -> (centre_x, centre_z, radius)."""
    R = (half_w ** 2 + h ** 2) / (2 * abs(h))
    return shift, h - math.copysign(R, h), R


def _eye_local(Pt, side):
    c = _eye_centres()[0 if side > 0 else 1]
    return (Pt - c) @ _eye_frame(side)     # into eye space (canthal tilt removed)


def _opening(side):
    """The almond opening: the lens between an upper and a lower arc (seen from the front),
    cut through the flesh in front of the eye centre."""
    a = P["open_half_w"]
    ux, uz, ur = _circle(a, P["open_top"], -P["open_inner_shift"] * side)
    lx, lz, lr = _circle(a, P["open_bot"])
    def f(Pt):
        p = _eye_local(Pt, side)
        du = np.sqrt((p[..., 0] - ux) ** 2 + (p[..., 2] - uz) ** 2) - ur
        dl = np.sqrt((p[..., 0] - lx) ** 2 + (p[..., 2] - lz) ** 2) - lr
        front = p[..., 1] + 0.001
        return np.maximum(np.maximum(du, dl), front)
    return f


def head_sdf():
    e_c = _eye_centres()
    parts = [
        S.ellipsoid(*P["cranium"]),
        S.ellipsoid(*P["face"]),
        S.ellipsoid(*P["jaw"]),
        S.ellipsoid(*P["chin"]),
    ]
    head = S.smooth_union(*parts, k=0.03)
    side = S.mirror_x(S.smooth_union(S.ellipsoid(*P["cheek"]), S.ellipsoid(*P["cheek_low"]), k=0.02))
    head = S.smooth_union(head, side, k=0.022)
    head = S.smooth_union(head, S.mirror_x(S.ellipsoid(*P["brow_ridge"])), k=0.02)
    if P["temple_cut"]:
        head = S.smooth_subtract(head, S.mirror_x(S.ellipsoid(*P["temple_cut"])), k=0.02)
    # flesh over the eyeballs (lids), then the almond openings cut down to the eyeball
    lids = S.union(S.sphere(e_c[0], P["eye_r"] + P["lid_skin"]), S.sphere(e_c[1], P["eye_r"] + P["lid_skin"]))
    head = S.smooth_union(head, lids, k=0.010)
    # nose
    a, b, r1, r2 = P["nose_bridge"]
    nose = S.smooth_union(S.capsule(a, b, r1, r2), S.sphere(*P["nose_tip"]), k=0.008)
    nose = S.smooth_union(nose, S.mirror_x(S.sphere(*P["nose_ala"])), k=0.006)
    head = S.smooth_union(head, nose, k=0.010)
    head = S.smooth_subtract(head, S.mirror_x(S.ellipsoid(*P["nostril"])), k=0.0015)
    # lips, the slit between them and the mouth cavity behind
    lips = S.smooth_union(S.ellipsoid(*P["lip_up"]), S.ellipsoid(*P["lip_lo"]), k=0.004)
    head = S.smooth_union(head, lips, k=0.008)
    head = S.smooth_subtract(head, S.ellipsoid(*P["slit"]), k=0.0012)
    head = S.smooth_subtract(head, S.ellipsoid(*P["cavity"]), k=0.003)
    # ears and neck
    head = S.smooth_union(head, S.mirror_x(S.ellipsoid(*P["ear"])), k=0.008)
    a, b, r1, r2 = P["neck"]
    head = S.smooth_union(head, S.capsule(a, b, r1, r2), k=0.03)
    # eye openings last, sharp-ish so the lid margins stay crisp
    openings = S.union(_opening(+1), _opening(-1))
    eye_space = S.union(S.sphere(e_c[0], P["eye_r"] + P["lid_skin"] + 0.004),
                        S.sphere(e_c[1], P["eye_r"] + P["lid_skin"] + 0.004))
    head = S.smooth_subtract(head, S.intersect(openings, eye_space), k=0.0012)
    return head


def _masks(verts):
    """Per-vertex RGBA masks from rest positions: R lips, G blush, B lid shadow, A mouth inside."""
    v = verts
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    def blob(c, r, p=2.0):
        d = np.sqrt(((v - np.array(c)) / np.array(r)) ** 2 @ np.ones(3))
        return np.clip(1.0 - d, 0, 1) ** (1 / p)
    lips = np.maximum(blob(P["lip_up"][0], np.array(P["lip_up"][1]) * [1.05, 2.0, 1.25]),
                      blob(P["lip_lo"][0], np.array(P["lip_lo"][1]) * [1.05, 2.0, 1.2]))
    lips = np.clip(lips * 2.2, 0, 1) * (y < -0.074)
    blush = np.maximum(blob((0.040, -0.06, -0.024), (0.022, 0.04, 0.018), 1.0),
                       blob((-0.040, -0.06, -0.024), (0.022, 0.04, 0.018), 1.0)) * 0.6
    ec = np.array(P["eye_c"])
    lid = np.maximum(blob((ec[0], ec[1], ec[2] + 0.006), (0.024, 0.03, 0.016), 1.0),
                     blob((-ec[0], ec[1], ec[2] + 0.006), (0.024, 0.03, 0.016), 1.0)) * 0.55
    cav = S.ellipsoid(*P["cavity"])(v.astype(np.float32))
    slit = S.ellipsoid(*P["slit"])(v.astype(np.float32))
    mouth_in = np.clip(1.0 - cav / 0.0025, 0, 1) * (cav < 0.0025) + 0.6 * (slit < 0.0008)
    mouth_in = np.clip(mouth_in, 0, 1).astype(np.float32)
    return np.stack([lips, blush, lid, mouth_in], axis=1).astype(np.float32)


def _add_masks(obj):
    me = obj.data
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float32); me.vertices.foreach_get("co", co)
    m = _masks(co.reshape(-1, 3))
    attr = me.color_attributes.new("masks", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", m.ravel())


def skin_material(name="june_skin"):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = M.skin(name, COL["skin"])
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    ca = nt.nodes.new("ShaderNodeVertexColor"); ca.layer_name = "masks"
    sep = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(ca.outputs["Color"], sep.inputs[0])
    def mix(a_sock, color, fac_sock):
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
        if a_sock is None:
            mx.inputs["A"].default_value = (*COL["skin"], 1)
        else:
            nt.links.new(a_sock, mx.inputs["A"])
        mx.inputs["B"].default_value = (*color, 1)
        nt.links.new(fac_sock, mx.inputs["Factor"])
        return mx.outputs["Result"]
    c = mix(None, COL["blush"], sep.outputs["Green"])
    c = mix(c, COL["lid"], sep.outputs["Blue"])
    c = mix(c, COL["lips"], sep.outputs["Red"])
    c = mix(c, COL["mouth_in"], ca.outputs["Alpha"])
    nt.links.new(c, b.inputs["Base Color"])
    # lips a touch glossier
    rmix = nt.nodes.new("ShaderNodeMapRange")
    rmix.inputs["To Min"].default_value = 0.42; rmix.inputs["To Max"].default_value = 0.28
    nt.links.new(sep.outputs["Red"], rmix.inputs["Value"])
    nt.links.new(rmix.outputs["Result"], b.inputs["Roughness"])
    return m


def eye_material(name="june_eye"):
    """Eyeball: sclera, iris and pupil by distance from the eye's forward (-Y) axis, in eye space."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.3
    b.inputs["Subsurface Weight"].default_value = 0.15
    b.inputs["Subsurface Scale"].default_value = 0.003
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(sep.outputs["X"], comb.inputs["X"]); nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    ln = nt.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; nt.links.new(comb.outputs[0], ln.inputs[0])
    sc = nt.nodes.new("ShaderNodeMath"); sc.operation = "DIVIDE"; sc.inputs[1].default_value = P["eye_r"]
    nt.links.new(ln.outputs["Value"], sc.inputs[0])
    # behind the equator (y > 0 in eye space) it is all sclera
    back = nt.nodes.new("ShaderNodeMath"); back.operation = "GREATER_THAN"; back.inputs[1].default_value = -0.002
    nt.links.new(sep.outputs["Y"], back.inputs[0])
    mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MAXIMUM"
    nt.links.new(sc.outputs[0], mx.inputs[0]); nt.links.new(back.outputs[0], mx.inputs[1])
    fr = P["iris_frac"]; pf = P["pupil_frac"] * fr
    # radial fibres
    ang = nt.nodes.new("ShaderNodeMath"); ang.operation = "ARCTAN2"
    nt.links.new(sep.outputs["Z"], ang.inputs[0]); nt.links.new(sep.outputs["X"], ang.inputs[1])
    nc = nt.nodes.new("ShaderNodeCombineXYZ")
    am = nt.nodes.new("ShaderNodeMath"); am.operation = "MULTIPLY"; am.inputs[1].default_value = 7.0
    nt.links.new(ang.outputs[0], am.inputs[0]); nt.links.new(am.outputs[0], nc.inputs[0])
    rm = nt.nodes.new("ShaderNodeMath"); rm.operation = "MULTIPLY"; rm.inputs[1].default_value = 3.0
    nt.links.new(mx.outputs[0], rm.inputs[0]); nt.links.new(rm.outputs[0], nc.inputs[1])
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 4.0; nz.inputs["Detail"].default_value = 8
    nt.links.new(nc.outputs[0], nz.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    ir = COL["iris"]
    cr.elements[1].position = 1.0; cr.elements[1].color = (0.78, 0.74, 0.70, 1)
    cr.elements[0].position = 0.0; cr.elements[0].color = (0.004, 0.003, 0.003, 1)
    e = cr.elements.new(pf * 0.98); e.color = (0.004, 0.003, 0.003, 1)
    e = cr.elements.new(pf * 1.12); e.color = (ir[0] * 0.45, ir[1] * 0.45, ir[2] * 0.45, 1)
    e = cr.elements.new(fr * 0.62); e.color = (ir[0] * 1.5, ir[1] * 1.4, ir[2] * 1.2, 1)
    e = cr.elements.new(fr * 0.88); e.color = (*ir, 1)
    e = cr.elements.new(fr * 0.985); e.color = (0.012, 0.007, 0.005, 1)
    e = cr.elements.new(fr * 1.06); e.color = (0.62, 0.56, 0.52, 1)
    nt.links.new(mx.outputs[0], ramp.inputs[0])
    ov = nt.nodes.new("ShaderNodeMix"); ov.data_type = "RGBA"; ov.blend_type = "OVERLAY"
    # fibres only inside the iris
    inside = nt.nodes.new("ShaderNodeMath"); inside.operation = "LESS_THAN"; inside.inputs[1].default_value = fr
    nt.links.new(mx.outputs[0], inside.inputs[0])
    f2 = nt.nodes.new("ShaderNodeMath"); f2.operation = "MULTIPLY"; f2.inputs[1].default_value = 0.6
    nt.links.new(inside.outputs[0], f2.inputs[0]); nt.links.new(f2.outputs[0], ov.inputs["Factor"])
    nt.links.new(ramp.outputs[0], ov.inputs["A"]); nt.links.new(nz.outputs["Fac"], ov.inputs["B"])
    nt.links.new(ov.outputs["Result"], b.inputs["Base Color"])
    return m


def brow_material(name="june_brow"):
    """Brows: matte dark brown with fine hair strokes along X (object space)."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = M.principled(name, color=COL["brow"], rough=0.75, spec=0.2, sheen=0.3, sheen_rough=0.4)
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (60, 900, 900)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Detail"].default_value = 2
    nt.links.new(mp.outputs[0], nz.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.5
    bump.inputs["Distance"].default_value = 0.0004
    nt.links.new(nz.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def cornea_material(name="june_cornea"):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != "OUTPUT_MATERIAL":
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    gl = nt.nodes.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = 0.02
    fr = nt.nodes.new("ShaderNodeFresnel"); fr.inputs["IOR"].default_value = 1.6
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fr.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    return m


def _uv_sphere(name, r, col, segs=48, rings=32):
    me = bpy.data.meshes.new(name)
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    bm.to_mesh(me); bm.free()
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    return ob


def _lid_arc(side):
    return _circle(P["open_half_w"], P["lid_h"], -P["open_inner_shift"] * side)


def blink_lid_sdf(side):
    """The upper lid: a shell over the eyeball whose lower edge (seen from the front) is the visible lid
    arc. It pivots about the eye's X axis to blink. Built in eye space (eye centre at the origin)."""
    r_in, r_out = P["eye_r"] + 0.0003, P["eye_r"] + P["lid_skin"] + 0.0003
    cx, cz, R = _lid_arc(side)
    def f(p):
        r = np.linalg.norm(p, axis=-1)
        shell = np.maximum(r - r_out, r_in - r)
        d2 = np.sqrt((p[..., 0] - cx) ** 2 + (p[..., 2] - cz) ** 2)
        above = np.maximum(R - d2, cz - p[..., 2])          # outside the arc's circle, above its centre
        front = p[..., 1] - 0.008
        return np.maximum(np.maximum(shell, above), front)
    return S.offset(f, 0)


def lash_sdf(side):
    """Upper lash line in eye space: a dark fin along the lid's edge, thicker toward the outer corner,
    ending in a short upward flick past the outer corner."""
    r_out = P["eye_r"] + P["lid_skin"] + 0.0003
    a = P["open_half_w"]
    cx, cz, R = _lid_arc(side)
    def f(p):
        r = np.linalg.norm(p, axis=-1)
        radial = np.abs(r - (r_out + 0.0008)) - 0.0014
        outer = np.clip(p[..., 0] * side / a, 0, 1)          # 0 at the middle, 1 at the outer corner
        d2 = np.sqrt((p[..., 0] - cx) ** 2 + (p[..., 2] - cz) ** 2)
        along = np.abs(d2 - (R + 0.0005)) - (0.0005 + 0.0007 * outer)
        span = np.abs(p[..., 0] - 0.0) - a * 1.02
        band = np.maximum(np.maximum(radial, along), np.maximum(span, p[..., 1] + 0.002))
        # flick: a short tapered stroke from the outer corner, up and out
        fl = S.capsule((side * a * 0.96, -r_out * 0.45, 0.0006), (side * (a + 0.0042), -r_out * 0.25, 0.0030),
                       0.0010, 0.0002)(p)
        return np.minimum(band, fl)
    return f


def brow_sdf(head):
    """Brows: the front-view stroke cut out of a thin layer over the head's skin."""
    b = P["brow"]
    pts = S.catmull([(x, z, w) for x, z, w in b], 5)                  # smooth arch, no corners
    stroke = S.mirror_x(S.stroke(pts[:, :2], pts[:, 2]))
    layer = S.shell(head, -0.0006, P["brow_thick"])
    front = lambda Pt: Pt[..., 1] + 0.035
    return S.intersect(S.intersect(stroke, layer), front)


def build_eyes(col, head_obj):
    objs = []
    for side, c in ((+1, _eye_centres()[0]), (-1, _eye_centres()[1])):
        tag = "L" if side > 0 else "R"
        pivot = bpy.data.objects.new(f"june_eye_{tag}", None)
        pivot.empty_display_size = 0.01
        col.objects.link(pivot)
        pivot.location = Vector(c.tolist())
        pivot.parent = head_obj
        eye = _uv_sphere(f"june_eyeball_{tag}", P["eye_r"], col)
        M.assign(eye, eye_material())
        eye.parent = pivot
        cor = _uv_sphere(f"june_cornea_{tag}", P["eye_r"] * 1.003, col)
        # cornea bulge: push the front cap forward
        for v in cor.data.vertices:
            d = -v.co.y / P["eye_r"]
            if d > 0.6:
                v.co.y -= (d - 0.6) * 0.0035
        M.assign(cor, cornea_material())
        cor.parent = pivot
        # blink lid pivots on the same centre but does not follow the gaze
        lidp = bpy.data.objects.new(f"june_lidpivot_{tag}", None)
        lidp.empty_display_size = 0.01
        col.objects.link(lidp); lidp.location = Vector(c.tolist()); lidp.parent = head_obj
        R = _eye_frame(side)
        lid = S.to_mesh(blink_lid_sdf(side), bounds=((-0.022, -0.022, -0.022), (0.022, 0.022, 0.022)),
                        voxel=0.0004, name=f"june_lid_{tag}", smooth_iters=4, collection=col)
        M.assign(lid, skin_material())
        lid.parent = lidp
        lid.rotation_euler = Matrix(R.tolist()).to_euler()
        lash = S.to_mesh(lash_sdf(side), bounds=((-0.022, -0.022, -0.022), (0.022, 0.022, 0.022)),
                         voxel=0.0003, name=f"june_lash_{tag}", smooth_iters=2, collection=col)
        M.assign(lash, M.principled("june_lash", color=(0.008, 0.006, 0.005), rough=0.85, spec=0.15))
        lash.parent = lid
        objs += [pivot, eye, cor, lidp, lid, lash]
    return objs


def build(col=None, voxel=None, body=True):
    """Build June's head (and its parts) into collection `col`; returns a dict of objects."""
    col = col or bpy.context.scene.collection
    v = voxel or P["voxel"]
    head = S.to_mesh(head_sdf(), bounds=((-0.095, -0.115, -0.21), (0.095, 0.11, 0.14)), voxel=v,
                     name="june_head", smooth_iters=5, collection=col)
    _add_masks(head)
    M.assign(head, skin_material())
    eyes = build_eyes(col, head)
    brows = S.to_mesh(brow_sdf(head_sdf()), bounds=((-0.065, -0.105, 0.0), (0.065, -0.030, 0.045)), voxel=0.0004,
                      name="june_brows", smooth_iters=3, collection=col)
    M.assign(brows, brow_material())
    brows.parent = head
    from characters import june_hair
    hair = june_hair.build(col, head, head_sdf())
    out = dict(head=head, eyes=eyes, brows=brows, hair=hair)
    if body:
        from characters import june_body
        out.update(june_body.build(col))
    return out
