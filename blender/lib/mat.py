"""Materials for the stylised feature-animation look (Cycles first, EEVEE-safe).

Every material is a node tree built here, so a colour or a roughness is one number
in one place. Colours are linear-ish sRGB tuples (0-1).
"""
import bpy


def _new(name):
    m = bpy.data.materials.get(name)
    if m:
        return m, None
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)
    return m, out


def _bsdf(nt, out):
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(b.outputs[0], out.inputs[0])
    return b


def _set(b, **kw):
    names = {
        "color": "Base Color", "rough": "Roughness", "metal": "Metallic", "spec": "Specular IOR Level",
        "sss": "Subsurface Weight", "sss_radius": "Subsurface Radius", "sss_scale": "Subsurface Scale",
        "coat": "Coat Weight", "coat_rough": "Coat Roughness", "sheen": "Sheen Weight", "sheen_rough": "Sheen Roughness",
        "sheen_tint": "Sheen Tint", "trans": "Transmission Weight", "ior": "IOR", "alpha": "Alpha",
        "emit": "Emission Color", "emit_strength": "Emission Strength",
    }
    for k, v in kw.items():
        sock = b.inputs[names[k]]
        if isinstance(v, (tuple, list)) and len(v) == 3 and names[k] in ("Base Color", "Emission Color", "Sheen Tint"):
            v = (*v, 1.0)
        sock.default_value = v
    return b


def principled(name, **kw):
    m, out = _new(name)
    if out is None:
        return m
    _set(_bsdf(m.node_tree, out), **kw)
    return m


def noise_bump(nt, b, scale=200.0, strength=0.05, distance=0.002, detail=4.0):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = detail
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(nz.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return bump


def skin(name, color, blush=None, rough=0.42):
    """Soft stylised skin: strong subsurface, a faint pore bump, optional cheek blush (object-space)."""
    m, out = _new(name)
    if out is None:
        return m
    nt = m.node_tree
    b = _bsdf(nt, out)
    _set(b, color=color, rough=rough, sss=0.35, sss_radius=(1.0, 0.35, 0.18), sss_scale=0.012, spec=0.45,
         coat=0.05, coat_rough=0.35)
    noise_bump(nt, b, scale=900.0, strength=0.04, distance=0.0004)
    if blush:
        # blush: a soft blob on each cheek, mixed into the base colour (object space, character-specific centres)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Object"], sep.inputs[0])
        absx = nt.nodes.new("ShaderNodeMath"); absx.operation = "ABSOLUTE"
        nt.links.new(sep.outputs[0], absx.inputs[0])
        comb = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(absx.outputs[0], comb.inputs[0]); nt.links.new(sep.outputs[1], comb.inputs[1]); nt.links.new(sep.outputs[2], comb.inputs[2])
        dist = nt.nodes.new("ShaderNodeVectorMath"); dist.operation = "DISTANCE"
        dist.inputs[1].default_value = blush["center"]
        nt.links.new(comb.outputs[0], dist.inputs[0])
        ramp = nt.nodes.new("ShaderNodeMapRange")
        ramp.inputs["From Min"].default_value = 0.0
        ramp.inputs["From Max"].default_value = blush["radius"]
        ramp.inputs["To Min"].default_value = blush["amount"]
        ramp.inputs["To Max"].default_value = 0.0
        nt.links.new(dist.outputs["Value"], ramp.inputs["Value"])
        mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
        mix.inputs["A"].default_value = (*color, 1)
        mix.inputs["B"].default_value = (*blush["color"], 1)
        nt.links.new(ramp.outputs["Result"], mix.inputs["Factor"])
        nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    return m


def eye_white(name="eye_white"):
    return principled(name, color=(0.86, 0.84, 0.82), rough=0.25, sss=0.2, sss_radius=(1, 0.4, 0.3), sss_scale=0.004)


def iris(name, color, ring=(0.08, 0.05, 0.03), pupil_frac=0.38):
    """Iris on a disc whose local XY spans -1..1: pupil, radial fibres, a dark limbal ring."""
    m, out = _new(name)
    if out is None:
        return m
    nt = m.node_tree
    b = _bsdf(nt, out)
    _set(b, rough=0.35, spec=0.3)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    # radius r and angle a in the disc's local frame (object coords scaled so the rim is r = 1)
    vl = nt.nodes.new("ShaderNodeVectorMath"); vl.operation = "LENGTH"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(sep.outputs[0], comb.inputs[0]); nt.links.new(sep.outputs[1], comb.inputs[1])
    nt.links.new(comb.outputs[0], vl.inputs[0])
    ang = nt.nodes.new("ShaderNodeMath"); ang.operation = "ARCTAN2"
    nt.links.new(sep.outputs[1], ang.inputs[0]); nt.links.new(sep.outputs[0], ang.inputs[1])
    fib = nt.nodes.new("ShaderNodeTexNoise"); fib.inputs["Scale"].default_value = 9.0; fib.inputs["Detail"].default_value = 6
    fc = nt.nodes.new("ShaderNodeCombineXYZ")
    angs = nt.nodes.new("ShaderNodeMath"); angs.operation = "MULTIPLY"; angs.inputs[1].default_value = 6.0
    nt.links.new(ang.outputs[0], angs.inputs[0])
    nt.links.new(angs.outputs[0], fc.inputs[0])
    rs = nt.nodes.new("ShaderNodeMath"); rs.operation = "MULTIPLY"; rs.inputs[1].default_value = 0.6
    nt.links.new(vl.outputs["Value"], rs.inputs[0]); nt.links.new(rs.outputs[0], fc.inputs[1])
    nt.links.new(fc.outputs[0], fib.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position = pupil_frac; cr.elements[0].color = (0.005, 0.004, 0.004, 1)
    e = cr.elements.new(pupil_frac + 0.03); e.color = (color[0] * 0.55, color[1] * 0.55, color[2] * 0.55, 1)
    e = cr.elements.new(0.72); e.color = (*color, 1)
    e = cr.elements.new(0.9); e.color = (color[0] * 0.7, color[1] * 0.7, color[2] * 0.7, 1)
    cr.elements[1].position = 1.0; cr.elements[1].color = (*ring, 1)
    nt.links.new(vl.outputs["Value"], ramp.inputs[0])
    # fibres: lighten/darken by the noise
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "OVERLAY"
    mix.inputs["Factor"].default_value = 0.45
    nt.links.new(ramp.outputs[0], mix.inputs["A"]); nt.links.new(fib.outputs["Fac"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    return m


def cornea(name="cornea"):
    m, out = _new(name)
    if out is None:
        return m
    nt = m.node_tree
    b = _bsdf(nt, out)
    _set(b, color=(1, 1, 1), rough=0.0, trans=1.0, ior=1.336, spec=0.7)
    m.blend_method = "HASHED" if hasattr(m, "blend_method") else None
    return m


def hair(name, color, rough=0.32, streaks=300.0, axis="Z"):
    """Stylised sculpted-hair shader: a coat of sheen, and fine streaks along `axis` (object space)."""
    m, out = _new(name)
    if out is None:
        return m
    nt = m.node_tree
    b = _bsdf(nt, out)
    _set(b, color=color, rough=rough, spec=0.55, coat=0.25, coat_rough=0.25, sheen=0.4, sheen_rough=0.3,
         sheen_tint=(0.8, 0.7, 0.6))
    b.inputs["Anisotropic"].default_value = 0.6
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"; wave.bands_direction = axis
    wave.inputs["Scale"].default_value = streaks
    wave.inputs["Distortion"].default_value = 6.0
    wave.inputs["Detail"].default_value = 3.0
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.25
    bump.inputs["Distance"].default_value = 0.0006
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    # darker roots in the grooves
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.35
    mix.inputs["A"].default_value = (*color, 1)
    nt.links.new(wave.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    return m


def knit(name, color, scale=180.0):
    """Chunky knit: ribs along object Z with a little fuzz (sheen)."""
    m, out = _new(name)
    if out is None:
        return m
    nt = m.node_tree
    b = _bsdf(nt, out)
    _set(b, color=color, rough=0.85, sheen=0.7, sheen_rough=0.5, sheen_tint=(1, 1, 1), spec=0.2)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"; wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = scale
    wave.inputs["Distortion"].default_value = 1.5
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale * 4
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"]); nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    add = nt.nodes.new("ShaderNodeMath"); add.operation = "ADD"
    nt.links.new(wave.outputs["Fac"], add.inputs[0])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 0.4
    nt.links.new(nz.outputs["Fac"], mul.inputs[0]); nt.links.new(mul.outputs[0], add.inputs[1])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.6
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(add.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def fabric(name, color, rough=0.75, sheen=0.3, scale=600.0, bump=0.15):
    m, out = _new(name)
    if out is None:
        return m
    nt = m.node_tree
    b = _bsdf(nt, out)
    _set(b, color=color, rough=rough, sheen=sheen, sheen_rough=0.5, spec=0.25)
    noise_bump(nt, b, scale=scale, strength=bump, distance=0.0008)
    return m


def emission(name, color, strength=5.0):
    m, out = _new(name)
    if out is None:
        return m
    nt = m.node_tree
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = (*color, 1)
    e.inputs[1].default_value = strength
    nt.links.new(e.outputs[0], out.inputs[0])
    return m


def assign(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    return obj
