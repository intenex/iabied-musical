"""June's bust and clothes, built in code: a charcoal crew-neck tee and an oatmeal chunky-knit open
cardigan with a ribbed front band, as in show/seedance/bible/june-full.jpg.

Same space as the head (june.py): metres, Z up, face toward -Y, June's left is +X, origin at eye
level. The body under the clothes is never rendered; the tee and the cardigan are shells over it.
Every size is a named number in BODY / CARD below.
"""
import numpy as np
import bpy

from lib import sdf as S, mat as M

VOXEL = 0.0014
BOUNDS = ((-0.25, -0.14, -0.56), (0.25, 0.17, -0.085))

BODY = dict(
    chest=((0, 0.030, -0.330), (0.110, 0.080, 0.165)),
    shoulders=((-0.100, 0.034, -0.226), (0.100, 0.034, -0.226), 0.043),
    delt=((0.132, 0.034, -0.250), 0.046),
    arm=((0.142, 0.038, -0.262), (0.154, 0.048, -0.540), 0.042, 0.036),
    neck_base=((0, 0.020, -0.140), (0, 0.030, -0.262), 0.0410, 0.098),
    bust=((0.044, -0.028, -0.340), (0.040, 0.030, 0.038)),
)
NECKLINE = dict(front_z=-0.166, back_z=-0.138, collar_r=0.0036)   # tee crew neck
CARD = dict(
    inner=0.004, outer=0.016,            # shell over the body (chunky knit)
    band_w=0.026, band_extra=0.004,      # front band width and extra thickness
    top_z=-0.118,                        # back collar height
    # half-width of the front opening by height: (z, half-width)
    opening=((-0.10, 0.046), (-0.15, 0.050), (-0.22, 0.064), (-0.32, 0.084), (-0.56, 0.100)),
)
COL = dict(tee=(0.030, 0.030, 0.034), knit=(0.60, 0.53, 0.43), knit_dark=(0.42, 0.36, 0.28))


def body_sdf():
    B = BODY
    torso = S.smooth_union(S.ellipsoid(*B["chest"]), S.capsule(*B["shoulders"]), k=0.06)
    torso = S.smooth_union(torso, S.capsule(*B["neck_base"]), k=0.05)
    torso = S.smooth_union(torso, S.mirror_x(S.sphere(*B["delt"])), k=0.04)
    torso = S.smooth_union(torso, S.mirror_x(S.capsule(*B["arm"])), k=0.03)
    torso = S.smooth_union(torso, S.mirror_x(S.ellipsoid(*B["bust"])), k=0.04)
    return torso


def _neckline_plane(P):
    """Positive above the tee's neckline (a plane tilted from the low front to the higher back)."""
    f, b = NECKLINE["front_z"], NECKLINE["back_z"]
    t = np.clip((P[..., 1] + 0.02) / 0.07, 0, 1)
    return P[..., 2] - (f + (b - f) * t)


def _opening_w(z):
    zs, ws = zip(*CARD["opening"])
    return np.interp(-z, [-v for v in zs], ws).astype(np.float32)


def _edge(P):
    """Distance into the cardigan from its front opening edge (negative inside the opening)."""
    e = np.abs(P[..., 0]) - _opening_w(P[..., 2])
    back = P[..., 1] + 0.005          # the back half is never open
    return np.maximum(e, back * 4)


def build(col, parent=None):
    body = body_sdf()
    d, lo = S.evaluate(body, BOUNDS, VOXEL)
    n = d.shape
    ax = [lo[a] + np.arange(n[a], dtype=np.float32) * VOXEL for a in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing="ij")
    P = np.stack([X, Y, Z], axis=-1)
    # tee: a thin shell kept below the neckline, with a rib collar
    tee = np.maximum(np.abs(d - 0.0015) - 0.0022, _neckline_plane(P))
    tee = np.minimum(tee, d - 0.0015)
    tee = np.maximum(tee, _neckline_plane(P))
    fz, bz = NECKLINE["front_z"], NECKLINE["back_z"]
    # crew-neck rib: a band hugging the neck just above the neckline
    rn = np.sqrt(P[..., 0] ** 2 + (P[..., 1] - 0.0194) ** 2)
    hb = _neckline_plane(P)
    band = np.maximum(np.abs(rn - 0.0405) - NECKLINE["collar_r"], np.abs(hb - 0.003) - 0.0055)
    tee = np.minimum(tee, band)
    tee_obj = S._mesh_from_array(tee, lo, VOXEL, "june_tee", 3, col)
    M.assign(tee_obj, M.fabric("june_tee", COL["tee"], rough=0.8, sheen=0.35, scale=900.0, bump=0.12))
    # cardigan: a chunky shell, open at the front, the band a little thicker
    e = _edge(P)
    band = np.clip(1.0 - e / CARD["band_w"], 0, 1) * (e > 0)
    outer = CARD["outer"] + CARD["band_extra"] * (band > 0)
    shell = np.maximum(d - outer, CARD["inner"] - d)
    card = np.maximum(shell, -e)
    card = np.maximum(card, P[..., 2] - CARD["top_z"])
    card_obj = S._mesh_from_array(card, lo, VOXEL, "june_cardigan", 3, col)
    _knit_attributes(card_obj)
    M.assign(card_obj, knit_material())
    for o in (tee_obj, card_obj):
        o.parent = parent
    return dict(tee=tee_obj, cardigan=card_obj)


def _knit_attributes(obj):
    """knit_uv = (around the body, height, distance from the front edge): the shader lays stitches
    in columns that run down the body and ribs that run along the front band."""
    me = obj.data
    nv = len(me.vertices)
    V = np.empty(nv * 3, dtype=np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3)
    u = np.arctan2(V[:, 0], -(V[:, 1] - 0.03)) * 0.14
    e = _edge(V)
    a = me.attributes.new("knit_uv", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", np.stack([u, V[:, 2], e], axis=1).ravel())


def knit_material(name="june_knit"):
    """Chunky stockinette: V stitches in columns (around, height), a 2x2 rib along the front band,
    soft fuzz (sheen) and per-stitch colour variation."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = M.principled(name, color=COL["knit"], rough=0.9, spec=0.25, sheen=0.8, sheen_rough=0.5,
                     sheen_tint=(1, 1, 1))
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    L = nt.links.new
    def math(op, a=None, b_=None):
        n = nt.nodes.new("ShaderNodeMath"); n.operation = op
        for i, v in enumerate((a, b_)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "knit_uv"
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); L(at.outputs["Vector"], sep.inputs[0])
    u, v, e = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    # stockinette: columns 8 mm, rows 6 mm, each row a V (chevron)
    cu = math("DIVIDE", u, 0.008)
    fu = math("SUBTRACT", math("FRACT", cu), 0.5)
    afu = math("ABSOLUTE", fu)
    cv = math("ADD", math("DIVIDE", v, 0.006), math("MULTIPLY", afu, 0.9))
    row = math("FRACT", cv)
    bump_row = math("POWER", math("SINE", math("MULTIPLY", row, 3.14159)), 0.6)
    groove = math("MINIMUM", math("DIVIDE", afu, 0.07), 1.0)
    edge = math("SUBTRACT", 1.0, math("POWER", math("MULTIPLY", afu, 2.0), 6.0))
    st = math("MULTIPLY", math("MULTIPLY", bump_row, groove), edge)
    # rib on the band: columns across the band width, 2x2
    rib = math("POWER", math("ABSOLUTE", math("SINE", math("DIVIDE", e, 0.0021))), 0.5)
    ribv = math("POWER", math("SINE", math("MULTIPLY", math("FRACT", math("DIVIDE", v, 0.004)), 3.14159)), 0.5)
    rib = math("MULTIPLY", rib, math("ADD", 0.6, math("MULTIPLY", ribv, 0.4)))
    in_band = math("MULTIPLY", math("LESS_THAN", e, 0.026), math("GREATER_THAN", e, -0.001))
    h = nt.nodes.new("ShaderNodeMix"); h.data_type = "FLOAT"
    L(in_band, h.inputs["Factor"]); L(st, h.inputs["A"]); L(rib, h.inputs["B"])
    # fuzz noise on top
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2500.0
    tc = nt.nodes.new("ShaderNodeTexCoord"); L(tc.outputs["Object"], nz.inputs["Vector"])
    hh = math("ADD", h.outputs["Result"], math("MULTIPLY", nz.outputs["Fac"], 0.25))
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.9
    bump.inputs["Distance"].default_value = 0.0025
    L(hh, bump.inputs["Height"]); L(bump.outputs["Normal"], b.inputs["Normal"])
    # colour: darker in the valleys between stitches, a little per-stitch variation
    cell = nt.nodes.new("ShaderNodeTexWhiteNoise"); cell.noise_dimensions = "2D"
    cb = nt.nodes.new("ShaderNodeCombineXYZ")
    L(math("FLOOR", cu), cb.inputs["X"]); L(math("FLOOR", cv), cb.inputs["Y"]); L(cb.outputs[0], cell.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    cr.elements[0].position = 0.0; cr.elements[0].color = (*COL["knit_dark"], 1)
    cr.elements[1].position = 0.75; cr.elements[1].color = (*COL["knit"], 1)
    var = math("ADD", math("MULTIPLY", h.outputs["Result"], 0.85), math("MULTIPLY", cell.outputs["Value"], 0.15))
    L(var, ramp.inputs[0]); L(ramp.outputs[0], b.inputs["Base Color"])
    return m
