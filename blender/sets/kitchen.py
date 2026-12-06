"""The night kitchen of book-01 scene 1 (June and Felix's flat), modelled entirely in code.

    from sets import kitchen
    anchors = kitchen.build()            # the room, every prop, the city outside the windows
    lights = kitchen.light_rig(anchors)  # the practical lights (pendant, sconce, under-shelf, windows, hall) + fill

Layout (metres, Z up, floor z = 0). The main wide (reference 0.5 s) stands near the front of the
room and looks +Y:
  * left wall  x = X_L : the kitchen run: fridge in the back corner (front faces +X), stove with the
                         teal kettle, sage cabinets, tiles, utensil rail, upper cabinets
  * back wall  y = Y_B : the terracotta front door (hinged on its left jamb, ajar into the room) onto a
                         dark hallway, the coat hooks over a bench, a window onto the city, a blue sofa
  * front wall y = Y_F : (behind the wide) the sink run with the lit under-shelf, the big window with
                         the radiator and plants (reference 16 s, behind Felix)
  * the table stands mid-room, long side along X; the pendant hangs low over it.
The city is boxes with lit windows on a ring 30-170 m out, 18 m below the floor (a 6th-floor flat).

Every tweakable number (positions, sizes, colours, light powers) is a named constant in the
block below. Colours are sRGB hex, converted to linear when the materials are built.
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector

from lib import mat, scene, sdf

# ====================================================================================== tweakables
# ---- room shell
X_L = -2.0             # left wall inner face (kitchen run)
X_R = 3.2              # right wall inner face (living corner)
Y_F = -3.4             # front wall inner face (sink run + big window, behind the main wide)
Y_B = 2.0              # back wall inner face (front door, coats, city window)
CEIL = 2.6
WALL_T = 0.14
SKIRT_H = 0.08

# ---- front door (in the back wall) and the hallway beyond it
DOOR_X0, DOOR_X1 = -0.87, 0.03     # the opening
DOOR_H = 2.05
DOOR_OPEN_DEG = 55.0               # leaf swung into the room about its left-jamb hinge (0 = shut)
HALL_LEN = 2.4
HALL_X0, HALL_X1 = -1.7, 0.65

# ---- coat wall (back wall, right of the door)
RAIL_X0, RAIL_X1, RAIL_Z = 0.30, 1.36, 1.62
BENCH_X0, BENCH_X1, BENCH_H, BENCH_D = 0.14, 1.30, 0.45, 0.36
SCONCE_POS = (0.28, Y_B - 0.11, 1.90)

# ---- city window in the back wall, sofa under it
BWIN_X0, BWIN_X1, BWIN_Z0, BWIN_Z1 = 1.58, 2.62, 0.92, 2.18
SOFA_X0, SOFA_X1, SOFA_D = 1.80, 3.15, 0.86

# ---- the big window in the front wall, radiator, plants
FWIN_X0, FWIN_X1, FWIN_Z0, FWIN_Z1 = -0.20, 1.75, 0.82, 2.32
RAD_X0, RAD_X1, RAD_Z0, RAD_Z1 = 0.12, 1.30, 0.13, 0.62

# ---- kitchen run on the left wall (back corner to front): fridge, stove, cabinets
COUNTER_H, COUNTER_D = 0.90, 0.62
FRIDGE_Y0, FRIDGE_Y1, FRIDGE_D, FRIDGE_H = 1.25, 1.93, 0.70, 1.78
FRIDGE_SPLIT = 1.20                 # height of the freezer/fridge door seam
STOVE_Y0, STOVE_Y1 = 0.60, 1.22
UPPER_Z0, UPPER_Z1, UPPER_D = 1.62, 2.30, 0.34
LEFT_UPPER_Y1 = 0.48                # upper cabinets on the left wall stop here (the hood is beyond)
RAIL_UT_Y0, RAIL_UT_Y1, RAIL_UT_Z = -1.05, 0.30, 1.40   # utensil rail on the left wall
HOOD_Z0 = 1.56

# ---- sink run on the front wall
FRONT_RUN_X1 = -0.45
SINK_X = -1.02
SHELF_Z = 1.47                      # open shelf with the lit under-shelf strip
TILE_Z1 = 2.25
TILE = 0.08                         # tile pitch (square tiles)

# ---- table, chairs, things on the table
TABLE_C = (0.55, -0.93)
TABLE_W, TABLE_D, TABLE_H = 1.20, 0.80, 0.75
SEAT_H = 0.46
CHAIR_BACK_H = 0.87
CHAIRS = {                          # name: (x, y, facing x, facing y)
    "chair_felix": (0.42, -1.61, 0.0, 1.0),     # near side, Felix in the main wide (back to camera)
    "chair_far": (0.30, -0.02, 0.0, -1.0),      # far side, empty, seen over the table in the wide
    "chair_june": (-0.36, -0.93, 1.0, 0.0),     # left end, June in the two-shots
    "chair_end": (1.46, -0.93, -1.0, 0.0),      # right end, Felix in the two-shots
}
MUG_POS = (0.04, -0.76)
GLASS_POS = (0.45, -0.60)
LETTER_POS, LETTER_ROT = (0.25, -0.84), -22.0
PAGE2_POS, PAGE2_ROT = (0.31, -0.69), -8.0
PEN_POS, PEN_ROT = (0.12, -0.64), 32.0
LETTER_TITLE = "Offer of\nEmployment"
PENDANT_XY = (0.36, -0.47)
PENDANT_BULB_Z = 1.62               # bulb centre; the shade rim sits just below it
PENDANT_R = 0.185
RUG = True
FLOOR_PLANK_L, FLOOR_PLANK_W = 0.72, 0.13   # herringbone plank size

# ---- city
CITY_SEED = 7
CITY_N = 260
CITY_R = (90.0, 420.0)
CITY_GROUND_Z = -30.0
CITY_WIN_EMIT = 0.95                 # emission strength of lit city windows
CITY_LIT = 0.48                     # fraction of city windows lit
CITY_HAZE_M = 260.0                 # distance at which the city is ~63% lost in blue haze

# ---- colours (sRGB hex)
COL = dict(
    wall="#404B5F", ceiling="#3A4250", skirting="#B4B3AE", casing="#B9B8B2",
    door="#A94C40", door_hw="#16171A",
    hall_wall="#56657A", hall_floor="#4B4E55", hall_door="#7C8796",
    floor_a="#E4CCB2", floor_b="#BE9773", floor_gap="#3B2A1C",
    tile="#EFEEEA", grout="#B3AFA7",
    cab="#7B9C89", cab_upper="#789A8C", counter="#ECE7DD", brass="#C9A25B", steel="#B9BCBF",
    fridge="#F0ECE4", fridge_handle="#C4A274",
    stove_top="#1B1C1F", stove_panel="#88AA96", oven="#B6B9BB", oven_glass="#0E1013",
    kettle="#27A196", kettle_dark="#1A1B1D",
    hood="#ECE8DF",
    table="#E9C9A0", chair="#D4AE7E", bench="#C99D6B", rail="#B98D5E", wood_dark="#8A6040",
    mug="#D6633B", coffee="#2A1A10",
    olive="#687032", mustard="#E4B02A", teal_bag="#3A8D9B", bag_pocket="#DD6A2D", red_coat="#B4432F",
    sofa="#1A2E5A", curtain="#323F55",
    radiator="#E9E7E1", win_frame="#262A31", win_frame_back="#56637A", sill="#DAD5CA",
    pot="#C0603E", leaf="#4E8A3C", leaf_dark="#2F6A35", soil="#2A1E17",
    shade_out="#8C6A47", shade_in="#F3E9D4",
    paper="#F7F4EC", ink="#1E2A4A",
    rug="#B4685C", shoe="#2C2E33", basket="#E0B541",
    canister="#F1EEE7", jar_glass="#DDE7E6", beans="#6B4426",
    city_facade="#151B2A", city_roof="#0C101A", city_ground="#06080E",
    sky_top="#121E48", sky_horizon="#4A5A9E",
)

# ---- light colours and powers (Cycles watts)
WARM = (1.0, 0.68, 0.42)            # ~2800 K tungsten
WARM_SOFT = (1.0, 0.78, 0.56)
COOL = (0.42, 0.58, 1.0)            # city glow
HALL_COL = (0.62, 0.72, 1.0)
PENDANT_W = 80.0                    # point light at the bulb: the glow inside the shade and close by
PENDANT_SPOT_W = 310.0              # the pool: a soft cone from the bulb down onto the table
PENDANT_SPOT_DEG = 104.0            # full cone angle of the pool
PENDANT_FILL_W = 0.0                # optional soft area under the shade (0 = off)
BULB_EMIT = 26.0                    # emission strength of the visible bulb mesh
SCONCE_W = 45.0
SCONCE_WASH = 0.9                   # strength of the glow wash on the wall around the globe
SCONCE_WASH_R = 0.34
UNDERSHELF_W = 18.0
UNDERSHELF_SPREAD = 95.0            # beam spread (deg): narrower draws a defined pool on the tiles
HOOD_W = 2.2
FWIN_W = 14.0                       # cool glow in through the big front window
BWIN_W = 9.0                       # cool glow in through the back (city) window
HALL_W = 45.0
FILL_XY = (0.8, -0.2)               # centre of the ceiling fill (kept off the kitchen run)
FILL_COL = (0.66, 0.7, 1.0)
FILL_W = 24.0                       # cool ambient fill from the ceiling
FILL_WARM_W = 6.0                  # warm bounce near the table
WORLD_STRENGTH = 1.8
LIGHT_GAIN = 1.35                   # one knob that scales every light in the rig


# ====================================================================================== utilities

def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def C(key):
    return srgb(COL[key])


_COL = None        # the collection everything is linked into (set by build)


def _obj(name, data, mat_=None, loc=None, rot=None, parent=None, col=None):
    o = bpy.data.objects.new(name, data)
    (col or _COL).objects.link(o)
    if mat_ is not None and data is not None:
        for mm in (mat_ if isinstance(mat_, (list, tuple)) else [mat_]):
            data.materials.append(mm)
    if parent is not None:
        o.parent = parent
    if loc is not None:
        o.location = loc
    if rot is not None:
        o.rotation_euler = [math.radians(a) for a in rot]
    return o


def _glow_only(o):
    """Emissive prop seen by camera and in reflections, but lighting nothing (the named lights do that)."""
    o.visible_diffuse = False
    o.visible_shadow = False
    o.visible_transmission = False
    o.visible_volume_scatter = False
    return o


def _empty(name, loc=(0, 0, 0), rot=None, parent=None):
    return _obj(name, None, loc=loc, rot=rot, parent=parent)


def _bevel(o, w, segs=3, angle=35):
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = w
    m.segments = segs
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = True
    o.data.shade_smooth()
    return m


def _subsurf(o, levels=2):
    m = o.modifiers.new("subsurf", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    o.data.shade_smooth()
    return m


def _box_mesh(size, name="box"):
    sx, sy, sz = (s / 2 for s in size)
    v = [(x * sx, y * sy, z * sz) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.update()
    return me


def box(name, size, loc, mat_, bevel=0.0, segs=3, rot=None, parent=None):
    o = _obj(name, _box_mesh(size, name), mat_, loc, rot, parent)
    if bevel > 0:
        _bevel(o, min(bevel, min(size) * 0.49), segs)
    return o


def bbox(name, mn, mx, mat_, **kw):
    """Box from its min and max corners."""
    c = [(a + b) / 2 for a, b in zip(mn, mx)]
    s = [abs(b - a) for a, b in zip(mn, mx)]
    return box(name, s, c, mat_, **kw)


def cyl(name, r, h, loc, mat_, r2=None, segs=32, rot=None, parent=None, bevel=0.0):
    """Cylinder (or cone) centred on loc, axis along local Z."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r,
                          radius2=r if r2 is None else r2, depth=h)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me, mat_, loc, rot, parent)
    _bevel(o, bevel if bevel else min(r, h) * 0.12, 2)
    return o


def sphere(name, r, loc, mat_, scale=(1, 1, 1), rot=None, parent=None, segs=24):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs // 2), radius=r)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    o = _obj(name, me, mat_, loc, rot, parent)
    o.scale = scale
    return o


def rod(name, p0, p1, r0, r1, mat_, parent=None, segs=16):
    """Tapered round rod from p0 (radius r0) to p1 (radius r1)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=d.length)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me, mat_, parent=parent)
    o.location = (p0 + p1) / 2
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
    _bevel(o, min(r0, r1) * 0.45, 2)
    return o


def lathe(name, prof, mat_, loc=(0, 0, 0), segs=48, parent=None, subsurf=1, rot=None):
    """Surface of revolution about local Z through profile points (r, z), listed outside-bottom first."""
    n = len(prof)
    verts, faces = [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        for (r, z) in prof:
            verts.append((r * ca, r * sa, z))
    for i in range(segs):
        j = (i + 1) % segs
        for k in range(n - 1):
            faces.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    o = _obj(name, me, mat_, loc, rot, parent)
    if subsurf:
        _subsurf(o, subsurf)
    return o


def tube(name, pts, r, mat_, parent=None, smooth=True, res=4, caps=True):
    """Round tube along a path (Bezier through the points when smooth, else a polyline)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = res
    cu.use_fill_caps = caps
    cu.resolution_u = 10
    if smooth:
        sp = cu.splines.new("BEZIER")
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for pt, p in zip(sp.points, pts):
            pt.co = (*p, 1.0)
    sp.use_smooth = True
    return _obj(name, cu, mat_, parent=parent)


def card(name, center, u, v, w, h, mat_, parent=None):
    """A flat rectangle with 0..1 UVs; u is the image's rightward axis, v its upward axis (normal = u x v)."""
    c, u, v = Vector(center), Vector(u).normalized(), Vector(v).normalized()
    pts = [c - u * w / 2 - v * h / 2, c + u * w / 2 - v * h / 2, c + u * w / 2 + v * h / 2, c - u * w / 2 + v * h / 2]
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in pts], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, t in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = t
    me.update()
    return _obj(name, me, mat_, parent=parent)


def _sdf_obj(name, f, bounds, voxel, mat_, loc, smooth=4, rot=None):
    o = sdf.to_mesh(f, bounds=bounds, voxel=voxel, name=name, smooth_iters=smooth, collection=_COL)
    mat.assign(o, mat_)
    o.location = loc
    if rot is not None:
        o.rotation_euler = [math.radians(a) for a in rot]
    return o


# ====================================================================================== materials

def _nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    return m, nt, out


def _sock(sockets, key):
    for s in sockets:
        if s.identifier == key:
            return s
    return sockets[key]


def _link_or_set(nt, sock, v):
    if isinstance(v, bpy.types.NodeSocket):
        nt.links.new(v, sock)
    else:
        sock.default_value = v


def _math(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    n.use_clamp = clamp
    _link_or_set(nt, n.inputs[0], a)
    if b is not None:
        _link_or_set(nt, n.inputs[1], b)
    return n.outputs[0]


def _mix(nt, fac, a, b, blend="MIX"):
    n = nt.nodes.new("ShaderNodeMix")
    n.data_type = "RGBA"
    n.blend_type = blend
    _link_or_set(nt, _sock(n.inputs, "Factor_Float"), fac)
    _link_or_set(nt, _sock(n.inputs, "A_Color"), a if not isinstance(a, tuple) or len(a) == 4 else (*a, 1))
    _link_or_set(nt, _sock(n.inputs, "B_Color"), b if not isinstance(b, tuple) or len(b) == 4 else (*b, 1))
    return _sock(n.outputs, "Result_Color")


def _ramp(nt, fac, stops):
    n = nt.nodes.new("ShaderNodeValToRGB")
    cr = n.color_ramp
    cr.elements[0].position, cr.elements[0].color = stops[0][0], (*stops[0][1], 1)
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]:
        e = cr.elements.new(p)
        e.color = (*c, 1)
    _link_or_set(nt, n.inputs[0], fac)
    return n.outputs[0]


def _bsdf(nt, out, **kw):
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(b.outputs[0], out.inputs[0])
    mat._set(b, **kw)
    return b


def P(name, key, **kw):
    """Plain principled material from a palette key (or an sRGB hex)."""
    col = C(key) if key in COL else srgb(key)
    return mat.principled("k_" + name, color=col, **kw)


def _noise(nt, vec, scale, detail=4.0, rough=0.5, distortion=0.0):
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    n.inputs["Distortion"].default_value = distortion
    if vec is not None:
        nt.links.new(vec, n.inputs["Vector"])
    return n


def _texco(nt, kind="Object"):
    return nt.nodes.new("ShaderNodeTexCoord").outputs[kind]


def _vscale(nt, vec, s):
    n = nt.nodes.new("ShaderNodeVectorMath")
    n.operation = "MULTIPLY"
    nt.links.new(vec, n.inputs[0])
    n.inputs[1].default_value = s
    return n.outputs[0]


def _bump(nt, b, height, strength=0.1, distance=0.001):
    n = nt.nodes.new("ShaderNodeBump")
    n.inputs["Strength"].default_value = strength
    n.inputs["Distance"].default_value = distance
    nt.links.new(height, n.inputs["Height"])
    nt.links.new(n.outputs["Normal"], b.inputs["Normal"])
    return n


def wood(name, c1, c2, grain=(2.0, 40.0, 40.0), rough=0.5, coat=0.0, scale=1.0):
    """Stylised wood: soft streaks along local X (object space), two tones."""
    m = bpy.data.materials.get("k_" + name)
    if m:
        return m
    m, nt, out = _nodes("k_" + name)
    b = _bsdf(nt, out, rough=rough, coat=coat, coat_rough=0.3, spec=0.4)
    v = _vscale(nt, _texco(nt), (grain[0] * scale, grain[1] * scale, grain[2] * scale))
    nz = _noise(nt, v, 1.0, detail=6, rough=0.55, distortion=0.4)
    fine = _noise(nt, _vscale(nt, _texco(nt), (6 * scale, 300 * scale, 300 * scale)), 1.0, detail=2)
    f = _math(nt, "ADD", _math(nt, "MULTIPLY", nz.outputs["Fac"], 0.8), _math(nt, "MULTIPLY", fine.outputs["Fac"], 0.25))
    col = _ramp(nt, f, [(0.35, srgb(c1) if c1.startswith("#") else C(c1)), (0.75, srgb(c2) if c2.startswith("#") else C(c2))])
    nt.links.new(col, b.inputs["Base Color"])
    _bump(nt, b, fine.outputs["Fac"], 0.05, 0.0005)
    return m


def painted(name, key, rough=0.75, bump=0.04, scale=60.0):
    """Matte painted plaster with a faint trowel texture."""
    m = bpy.data.materials.get("k_" + name)
    if m:
        return m
    m, nt, out = _nodes("k_" + name)
    b = _bsdf(nt, out, color=C(key), rough=rough, spec=0.3)
    nz = _noise(nt, _texco(nt), scale, detail=3)
    lo = _noise(nt, _texco(nt), 1.6, detail=2)
    c = _mix(nt, _math(nt, "MULTIPLY", lo.outputs["Fac"], 0.35), (*C(key), 1),
             (*[x * 0.8 for x in C(key)], 1))
    nt.links.new(c, b.inputs["Base Color"])
    _bump(nt, b, nz.outputs["Fac"], bump, 0.002)
    return m


def floor_mat():
    m, nt, out = _nodes("k_floor")
    b = _bsdf(nt, out, rough=0.38, coat=0.25, coat_rough=0.25, spec=0.45)
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "rnd"
    uv = nt.nodes.new("ShaderNodeUVMap").outputs[0]
    grain = _noise(nt, _vscale(nt, uv, (2.5, 55.0, 1.0)), 1.0, detail=6, rough=0.55, distortion=0.6)
    fine = _noise(nt, _vscale(nt, uv, (12.0, 420.0, 1.0)), 1.0, detail=2)
    tone = _math(nt, "ADD", _math(nt, "MULTIPLY", at.outputs["Fac"], 0.65),
                 _math(nt, "MULTIPLY", grain.outputs["Fac"], 0.45))
    col = _ramp(nt, tone, [(0.15, C("floor_a")), (0.55, srgb("#D8B386")), (0.95, C("floor_b"))])
    col = _mix(nt, _math(nt, "MULTIPLY", fine.outputs["Fac"], 0.18), col, (0.35, 0.22, 0.12, 1), "MULTIPLY")
    nt.links.new(col, b.inputs["Base Color"])
    _bump(nt, b, fine.outputs["Fac"], 0.06, 0.0004)
    return m


def tile_mat():
    m, nt, out = _nodes("k_tile")
    b = _bsdf(nt, out, rough=0.16, coat=0.35, coat_rough=0.12, spec=0.5)
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "rnd"
    c = _mix(nt, _math(nt, "MULTIPLY", at.outputs["Fac"], 0.5), (*C("tile"), 1), (*srgb("#DCDAD2"), 1))
    nt.links.new(c, b.inputs["Base Color"])
    nz = _noise(nt, _texco(nt), 14.0, detail=2)
    _bump(nt, b, nz.outputs["Fac"], 0.08, 0.002)
    return m


def window_glass():
    m, nt, out = _nodes("k_window_glass")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    gl = nt.nodes.new("ShaderNodeBsdfPrincipled")
    mat._set(gl, color=(1, 1, 1), rough=0.04, metal=1.0)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.25
    fac = _math(nt, "ADD", _math(nt, "MULTIPLY", lw.outputs["Fresnel"], 0.35), 0.05, clamp=True)
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fac, mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(gl.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    return m


def glass(name, color=(1, 1, 1), ior=1.45, rough=0.02):
    return mat.principled("k_" + name, color=color, rough=rough, trans=1.0, ior=ior, spec=0.5)


def img_mat(name, img, rough=0.65, sheen=0.0, emit=0.0):
    m, nt, out = _nodes("k_" + name)
    b = _bsdf(nt, out, rough=rough, spec=0.3, sheen=sheen)
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    t.interpolation = "Cubic"
    t.extension = "EXTEND"
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    if emit:
        nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emit
    return m


def _wash_mat():
    """Radial warm glow fading to nothing at the card's edge (additive over the wall)."""
    m, nt, out = _nodes("k_sconce_wash")
    uv = nt.nodes.new("ShaderNodeUVMap").outputs[0]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv, sep.inputs[0])
    dx, dy = _math(nt, "SUBTRACT", sep.outputs[0], 0.5), _math(nt, "SUBTRACT", sep.outputs[1], 0.5)
    r = _math(nt, "MULTIPLY", _math(nt, "SQRT", _math(nt, "ADD", _math(nt, "MULTIPLY", dx, dx), _math(nt, "MULTIPLY", dy, dy))), 2.0)
    k = _math(nt, "POWER", _math(nt, "SUBTRACT", 1.0, r, clamp=True), 2.2)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*WARM_SOFT, 1)
    nt.links.new(_math(nt, "MULTIPLY", k, SCONCE_WASH), em.inputs[1])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(em.outputs[0], add.inputs[0])
    nt.links.new(tr.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])
    return m


def city_mat():
    """Facades: a grid of windows in UV metres, a random share lit warm (seeded per building)."""
    m, nt, out = _nodes("k_city")
    b = _bsdf(nt, out, color=C("city_facade"), rough=0.7, spec=0.3)
    uv = nt.nodes.new("ShaderNodeUVMap").outputs[0]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv, sep.inputs[0])
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "bld"
    bay = _math(nt, "ADD", 2.6, _math(nt, "MULTIPLY", at.outputs["Fac"], 1.4))
    us = _math(nt, "DIVIDE", sep.outputs[0], bay)
    vs = _math(nt, "DIVIDE", sep.outputs[1], 3.3)
    cu, cv = _math(nt, "FLOOR", us), _math(nt, "FLOOR", vs)
    fu, fv = _math(nt, "FRACT", us), _math(nt, "FRACT", vs)
    du = _math(nt, "DIVIDE", _math(nt, "SUBTRACT", fu, 0.5), 0.4)
    dv = _math(nt, "DIVIDE", _math(nt, "SUBTRACT", fv, 0.5), 0.36)
    r = _math(nt, "SQRT", _math(nt, "ADD", _math(nt, "MULTIPLY", du, du), _math(nt, "MULTIPLY", dv, dv)))
    win = _math(nt, "POWER", _math(nt, "SUBTRACT", 1.0, r, clamp=True), 0.8)
    cmb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(cu, cmb.inputs[0])
    nt.links.new(cv, cmb.inputs[1])
    nt.links.new(_math(nt, "MULTIPLY", at.outputs["Fac"], 977.0), cmb.inputs[2])
    wn = nt.nodes.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "3D"
    nt.links.new(cmb.outputs[0], wn.inputs["Vector"])
    lit = _math(nt, "GREATER_THAN", wn.outputs["Value"], 1.0 - CITY_LIT)
    sep2 = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(wn.outputs["Color"], sep2.inputs[0])
    tint = _ramp(nt, sep2.outputs[0], [(0.0, (1.0, 0.34, 0.08)), (0.55, (1.0, 0.46, 0.14)),
                                       (0.9, (1.0, 0.6, 0.26)), (1.0, (0.62, 0.74, 1.0))])
    k = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", win, lit),
              _math(nt, "ADD", 0.45, _math(nt, "MULTIPLY", sep2.outputs[1], 0.9)))
    cam = nt.nodes.new("ShaderNodeCameraData")
    fog = _math(nt, "SUBTRACT", 1.0, _math(nt, "EXPONENT", _math(nt, "DIVIDE", cam.outputs["View Distance"], -CITY_HAZE_M)))
    glow = _mix(nt, k, (0, 0, 0, 1), tint)
    sky = (*[c * 1.3 for c in C("sky_horizon")], 1)
    em = _mix(nt, _math(nt, "MULTIPLY", fog, 0.75), _vmul_col(nt, glow, CITY_WIN_EMIT), sky)
    nt.links.new(em, b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.0
    return m


def _vmul_col(nt, col, k):
    n = nt.nodes.new("ShaderNodeVectorMath")
    n.operation = "SCALE"
    nt.links.new(col, n.inputs[0])
    n.inputs["Scale"].default_value = k
    return n.outputs[0]


def sky_world():
    w = bpy.data.worlds.new("k_night")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    f = _math(nt, "POWER", _math(nt, "MAXIMUM", sep.outputs[2], 0.0), 0.5)
    col = _ramp(nt, f, [(0.0, C("sky_horizon")), (0.35, srgb("#11245A")), (1.0, C("sky_top"))])
    nt.links.new(col, bg.inputs[0])
    bg.inputs[1].default_value = WORLD_STRENGTH
    nt.links.new(bg.outputs[0], out.inputs[0])
    bpy.context.scene.world = w
    return w


# ====================================================================================== textures (numpy)

def _np_image(name, rgb):
    h, w = rgb.shape[:2]
    px = np.concatenate([np.clip(rgb, 0, 1), np.ones((h, w, 1), np.float32)], -1)[::-1]
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(px, np.float32).ravel())
    try:
        img.pack()
    except Exception:
        pass
    return img


CRAYON = dict(red=(0.86, 0.18, 0.14), orange=(0.97, 0.52, 0.10), yellow=(0.99, 0.84, 0.12),
              green=(0.30, 0.68, 0.22), blue=(0.18, 0.42, 0.86), sky=(0.45, 0.72, 0.95),
              pink=(0.96, 0.44, 0.66), purple=(0.55, 0.30, 0.72), brown=(0.50, 0.30, 0.14),
              black=(0.14, 0.14, 0.18))


class _Canvas:
    """A sheet of paper drawn on with wax crayons (y down, pixels)."""

    def __init__(self, w, h, seed, paper=(0.975, 0.96, 0.925)):
        self.w, self.h = w, h
        self.rng = np.random.default_rng(seed)
        self.Y, self.X = np.mgrid[0:h, 0:w].astype(np.float32)
        t = self.rng.random((h, w)).astype(np.float32)
        t = (t + np.roll(t, 1, 0) + np.roll(t, 1, 1) + np.roll(t, (1, 1), (0, 1))) / 4
        self.tooth = t
        self.img = np.empty((h, w, 3), np.float32)
        self.img[:] = paper
        self.img *= (0.985 + 0.06 * (t[..., None] - 0.5))

    def put(self, m, color, strength=0.92, wax=True):
        k = np.clip(m, 0, 1) * strength
        if wax:
            k = k * np.clip((0.80 - self.tooth) * 5.0, 0.3, 1.0)
        k = k[..., None]
        c = np.asarray(CRAYON.get(color, color) if isinstance(color, str) else color, np.float32)
        self.img = self.img * (1 - k) + self.img * c * k

    def _resample(self, pts, wobble, step=4.0):
        pts = np.asarray(pts, np.float32)
        out = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            n = max(1, int(np.linalg.norm(b - a) / step))
            for i in range(1, n + 1):
                out.append(a + (b - a) * (i / n))
        Pt = np.array(out, np.float32)
        if wobble > 0 and len(Pt) > 3:
            j = self.rng.normal(0, wobble, Pt.shape).astype(np.float32)
            for _ in range(3):
                j[1:-1] = 0.25 * j[:-2] + 0.5 * j[1:-1] + 0.25 * j[2:]
            Pt = Pt + j * 1.6
        return Pt

    def stroke(self, pts, color, r=3.0, wobble=0.7, strength=0.92):
        Pt = self._resample(pts, wobble)
        m = np.zeros((self.h, self.w), np.float32)
        for a, b in zip(Pt[:-1], Pt[1:]):
            x0 = int(max(0, min(a[0], b[0]) - r - 2))
            x1 = int(min(self.w, max(a[0], b[0]) + r + 3))
            y0 = int(max(0, min(a[1], b[1]) - r - 2))
            y1 = int(min(self.h, max(a[1], b[1]) + r + 3))
            if x1 <= x0 or y1 <= y0:
                continue
            X, Y = self.X[y0:y1, x0:x1], self.Y[y0:y1, x0:x1]
            ab = b - a
            L2 = max(float(ab @ ab), 1e-6)
            t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1]) / L2, 0, 1)
            d = np.hypot(X - (a[0] + t * ab[0]), Y - (a[1] + t * ab[1]))
            m[y0:y1, x0:x1] = np.maximum(m[y0:y1, x0:x1], np.clip(r - d + 0.5, 0, 1))
        self.put(m, color, strength)

    def circle(self, cx, cy, r, color, w=3.0, turns=1.1, start=None, squash=1.0):
        a0 = self.rng.uniform(0, 6.28) if start is None else start
        t = np.linspace(a0, a0 + 2 * np.pi * turns, max(16, int(r * 1.2)))
        self.stroke(np.stack([cx + r * np.cos(t), cy + r * squash * np.sin(t)], -1), color, w)

    def disc(self, cx, cy, r, squash=1.0):
        return (((self.X - cx) ** 2 + ((self.Y - cy) / squash) ** 2) <= r * r).astype(np.float32)

    def rect(self, x0, y0, x1, y1):
        return ((self.X >= x0) & (self.X <= x1) & (self.Y >= y0) & (self.Y <= y1)).astype(np.float32)

    def tri(self, p0, p1, p2):
        def side(a, b):
            return (b[0] - a[0]) * (self.Y - a[1]) - (b[1] - a[1]) * (self.X - a[0])
        s0, s1, s2 = side(p0, p1), side(p1, p2), side(p2, p0)
        return (((s0 >= 0) & (s1 >= 0) & (s2 >= 0)) | ((s0 <= 0) & (s1 <= 0) & (s2 <= 0))).astype(np.float32)

    def hatch(self, mask, color, angle=None, period=6.5, strength=0.8):
        a = self.rng.uniform(0.3, 1.2) if angle is None else angle
        u = self.X * math.cos(a) + self.Y * math.sin(a)
        v = -self.X * math.sin(a) + self.Y * math.cos(a)
        s = np.sin(2 * np.pi * u / period + 1.3 * np.sin(v * 0.045 + self.rng.uniform(0, 6)))
        self.put(mask * (s > -0.25), color, strength)

    def grass(self, y, color="green", amp=14, step=9):
        xs = np.arange(4, self.w - 4, step, dtype=np.float32)
        ys = y + np.where(np.arange(len(xs)) % 2 == 0, -amp, amp * 0.3) + self.rng.normal(0, 2, len(xs))
        self.stroke(np.stack([xs, ys], -1), color, 2.6, wobble=0.3)
        self.hatch(self.rect(0, y, self.w, self.h), color, angle=1.45, period=9, strength=0.55)

    def sun(self, cx, cy, r):
        self.hatch(self.disc(cx, cy, r), "yellow", strength=0.9)
        self.circle(cx, cy, r, "orange", 3)
        for k in range(10):
            a = 2 * np.pi * k / 10 + self.rng.normal(0, 0.08)
            self.stroke([(cx + (r + 6) * math.cos(a), cy + (r + 6) * math.sin(a)),
                         (cx + (r + 22) * math.cos(a), cy + (r + 22) * math.sin(a))], "orange", 2.8)

    def person(self, cx, top, s, shirt, hair="brown", dress=False, arm_l=None, arm_r=None):
        hr = 20 * s
        hy = top + hr
        self.hatch(self.disc(cx, hy, hr), (1.0, 0.85, 0.72), strength=0.5)
        self.circle(cx, hy, hr, "black", 2.4)
        for dx in (-7 * s, 7 * s):
            self.put(self.disc(cx + dx, hy - 3 * s, 2.2 * s), "black", 1.0, wax=False)
        t = np.linspace(0.35, np.pi - 0.35, 10)
        self.stroke(np.stack([cx + 9 * s * np.cos(t), hy + 5 * s + 5 * s * np.sin(t)], -1), "red", 1.8, wobble=0.2)
        for k in range(7):
            a = np.pi + 0.25 + k * (np.pi - 0.5) / 6
            self.stroke([(cx + hr * math.cos(a), hy + hr * math.sin(a)),
                         (cx + (hr + 9 * s) * math.cos(a) * (1.25 if dress else 1), hy + (hr + 7 * s) * math.sin(a) + (16 * s if dress and k in (0, 6) else 0))],
                        hair, 3.0 * s)
        neck = hy + hr
        hip = neck + 70 * s
        if dress:
            self.hatch(self.tri((cx, neck + 2), (cx - 34 * s, hip + 8 * s), (cx + 34 * s, hip + 8 * s)), shirt)
            self.stroke([(cx, neck), (cx - 34 * s, hip + 8 * s), (cx + 34 * s, hip + 8 * s), (cx, neck)], shirt, 2.6)
        else:
            self.hatch(self.rect(cx - 17 * s, neck + 8 * s, cx + 17 * s, hip - 12 * s), shirt)
            self.stroke([(cx, neck), (cx, hip)], "black", 2.6)
        sh = neck + 18 * s
        self.stroke([(cx, sh), arm_l or (cx - 40 * s, sh + 26 * s)], "black", 2.6)
        self.stroke([(cx, sh), arm_r or (cx + 40 * s, sh + 22 * s)], "black", 2.6)
        self.stroke([(cx - 6 * s, hip), (cx - 18 * s, hip + 48 * s), (cx - 28 * s, hip + 50 * s)], "black", 2.6)
        self.stroke([(cx + 6 * s, hip), (cx + 18 * s, hip + 48 * s), (cx + 28 * s, hip + 50 * s)], "black", 2.6)


def _drawing_family(seed):
    c = _Canvas(420, 300, seed)
    c.sun(58, 56, 27)
    c.stroke([(300, 48), (312, 58), (324, 48)], "black", 2.2)
    c.stroke([(340, 70), (350, 78), (360, 70)], "black", 2.2)
    c.grass(268)
    c.person(160, 82, 0.95, "blue", "brown", arm_r=(205, 168))
    c.person(250, 84, 0.92, "pink", "black", dress=True, arm_l=(205, 168))
    hx, hy = 205, 92
    c.hatch(c.disc(hx - 6, hy, 7) + c.disc(hx + 6, hy, 7) + c.tri((hx - 13, hy + 2), (hx + 13, hy + 2), (hx, hy + 17)), "red", strength=0.9)
    c.stroke([(370, 120), (372, 160)], "purple", 2.0)
    return c.img


def _drawing_house(seed):
    c = _Canvas(320, 400, seed)
    c.sun(262, 58, 26)
    c.hatch(c.rect(62, 176, 222, 330), (0.99, 0.80, 0.55), strength=0.7)
    c.stroke([(62, 176), (62, 330), (222, 330), (222, 176)], "brown", 3)
    c.hatch(c.tri((44, 180), (142, 92), (240, 180)), "red", strength=0.9)
    c.stroke([(44, 180), (142, 92), (240, 180), (44, 180)], "red", 3)
    c.hatch(c.rect(124, 262, 162, 330), "brown", strength=0.85)
    c.hatch(c.rect(80, 205, 114, 238), "yellow", strength=0.9)
    c.stroke([(80, 205), (114, 205), (114, 238), (80, 238), (80, 205)], "blue", 2.2)
    c.stroke([(97, 205), (97, 238)], "blue", 2)
    c.stroke([(80, 221), (114, 221)], "blue", 2)
    c.hatch(c.rect(252, 250, 266, 345), "brown", angle=1.5, strength=0.9)
    c.hatch(c.disc(259, 224, 40), "green", strength=0.85)
    c.circle(259, 224, 40, "green", 3)
    c.grass(345)
    for k in range(3):
        x = 30 + k * 22
        c.stroke([(x, 360), (x, 380)], "green", 2)
        c.circle(x, 355, 7, ["red", "purple", "orange"][k], 3)
    return c.img


def _drawing_rainbow(seed):
    c = _Canvas(400, 300, seed)
    t = np.linspace(np.pi, 2 * np.pi, 60)
    for i, col in enumerate(["red", "orange", "yellow", "green", "blue", "purple"]):
        r = 165 - i * 13
        c.stroke(np.stack([200 + r * np.cos(t), 250 + r * np.sin(t)], -1), col, 6.0, wobble=0.5)
    for cx in (55, 345):
        for dx, dy, r in ((-18, 0, 16), (0, -8, 20), (18, 0, 16)):
            c.circle(cx + dx, 252 + dy, r, "sky", 2.6)
    c.person(200, 168, 0.6, "orange", "yellow")
    return c.img


def _drawing_figure(seed):
    c = _Canvas(300, 400, seed)
    for col, (cx, cy) in (("purple", (60, 70)), ("green", (240, 90)), ("blue", (70, 300)), ("orange", (235, 320))):
        t = np.linspace(0, 6 * np.pi, 80)
        rr = np.linspace(4, 26, 80)
        c.stroke(np.stack([cx + rr * np.cos(t), cy + rr * np.sin(t)], -1), col, 2.4)
    c.hatch(c.disc(150, 95, 36), (1.0, 0.82, 0.70), strength=0.5)
    c.circle(150, 95, 36, "red", 3)
    for dx in (-12, 12):
        c.put(c.disc(150 + dx, 88, 4), "black", 1.0, wax=False)
    t = np.linspace(0.4, np.pi - 0.4, 10)
    c.stroke(np.stack([150 + 16 * np.cos(t), 105 + 9 * np.sin(t)], -1), "red", 2.2)
    for k in range(9):
        a = np.pi + 0.15 + k * (np.pi - 0.3) / 8
        c.stroke([(150 + 36 * math.cos(a), 95 + 36 * math.sin(a)), (150 + 52 * math.cos(a), 95 + 50 * math.sin(a))], "yellow", 3.4)
    c.hatch(c.tri((150, 134), (95, 300), (205, 300)), "red", strength=0.9)
    c.stroke([(150, 134), (95, 300), (205, 300), (150, 134)], "red", 3)
    c.stroke([(140, 165), (78, 140), (62, 118)], "black", 3)
    c.stroke([(160, 165), (222, 140), (238, 118)], "black", 3)
    c.stroke([(132, 300), (126, 360), (110, 366)], "black", 3)
    c.stroke([(168, 300), (174, 360), (190, 366)], "black", 3)
    return c.img


def _drawing_flowers(seed):
    c = _Canvas(380, 280, seed)
    for k, (x, col) in enumerate(((60, "pink"), (140, "purple"), (225, "orange"), (310, "red"))):
        top = 95 + 25 * (k % 2)
        c.stroke([(x, 262), (x + 4, top + 18)], "green", 3)
        c.hatch(c.disc(x + 16, 200, 12, 0.5), "green", strength=0.8)
        for j in range(6):
            a = j * np.pi / 3
            c.hatch(c.disc(x + 4 + 17 * math.cos(a), top + 17 * math.sin(a), 11), col, strength=0.85)
        c.hatch(c.disc(x + 4, top, 9), "yellow", strength=0.95)
    c.hatch(c.disc(190, 40, 14, 0.7) + c.disc(214, 40, 14, 0.7), "blue", strength=0.8)
    c.stroke([(202, 30), (202, 52)], "black", 2.4)
    c.grass(262, amp=8, step=7)
    return c.img


def _note(seed, paper=(0.985, 0.98, 0.96), lined=True):
    c = _Canvas(260, 320, seed, paper=paper)
    if lined:
        for y in range(60, 320, 24):
            c.put(c.rect(0, y, 260, y + 1.2), (0.65, 0.78, 0.95), 0.8, wax=False)
        c.put(c.rect(30, 0, 31.5, 320), (0.95, 0.45, 0.45), 0.8, wax=False)
    rng = c.rng
    for i, y in enumerate(range(52, 300, 24)):
        if rng.random() < 0.15:
            continue
        x0, x1 = 40, 40 + rng.uniform(90, 200)
        xs = np.linspace(x0, x1, int((x1 - x0) / 2.2))
        ys = y - 5 + 4.5 * np.sin(xs * rng.uniform(0.7, 1.1)) * (rng.random(len(xs)) * 0.6 + 0.6)
        c.stroke(np.stack([xs, ys], -1), (0.12, 0.18, 0.42), 1.3, wobble=0.15, strength=0.85)
    return c.img


def _photo(seed):
    rng = np.random.default_rng(seed)
    h, w = 170, 230
    img = np.ones((h, w, 3), np.float32) * 0.97
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    inner = (X > 10) & (X < w - 10) & (Y > 10) & (Y < h - 28)
    sky0 = np.array(rng.choice([(0.45, 0.68, 0.92), (0.98, 0.72, 0.45), (0.55, 0.75, 0.95)]), np.float32)
    t = ((Y - 10) / (h - 38))[..., None]
    sky = sky0 * (1 - 0.35 * t) + 0.35 * t
    hill = Y > (95 + 18 * np.sin(X / 37 + rng.uniform(0, 6)))
    ground = np.array(rng.choice([(0.35, 0.62, 0.3), (0.85, 0.78, 0.55), (0.25, 0.45, 0.65)]), np.float32)
    pic = np.where(hill[..., None], ground, sky)
    for k in range(int(rng.integers(1, 4))):
        cx = rng.uniform(50, w - 50)
        cy = rng.uniform(90, 110)
        col = np.array(rng.choice([(0.85, 0.25, 0.2), (0.2, 0.35, 0.7), (0.95, 0.75, 0.2)]), np.float32)
        body = ((X - cx) / 11) ** 2 + ((Y - cy) / 22) ** 2 < 1
        head = ((X - cx) ** 2 + (Y - cy + 30) ** 2) < 81
        pic = np.where(body[..., None], col, pic)
        pic = np.where(head[..., None], np.array((0.92, 0.72, 0.58), np.float32), pic)
    img = np.where(inner[..., None], pic, img)
    return img


def _letter_page(seed, title=True):
    """The offer letter as a page texture (the title is a 3D text object laid over it)."""
    rng = np.random.default_rng(seed)
    h, w = 1188, 840
    img = np.empty((h, w, 3), np.float32)
    img[:] = (0.985, 0.98, 0.965)

    def bar(x0, y0, x1, y1, col, a=1.0):
        x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
        img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + np.array(col, np.float32) * a

    def dot(cx, cy, r, col):
        x0, x1, y0, y1 = int(cx - r - 1), int(cx + r + 2), int(cy - r - 1), int(cy + r + 2)
        Y, X = np.mgrid[y0:y1, x0:x1]
        m = (((X - cx) ** 2 + (Y - cy) ** 2) <= r * r)[..., None]
        img[y0:y1, x0:x1] = np.where(m, np.array(col, np.float32), img[y0:y1, x0:x1])

    y = 90
    if title:
        dot(88, 88, 22, (0.22, 0.45, 0.85))
        bar(124, 80, 300, 98, (0.30, 0.34, 0.42))
        bar(70, 300, 560, 308, (0.55, 0.62, 0.78))
        y = 340
    lines = 0
    while y < (1000 if title else 1100):
        if rng.random() < 0.16 and lines > 2:
            y += 26
            lines = 0
            continue
        x1 = 70 + rng.uniform(520, 700) if lines < 5 else 70 + rng.uniform(200, 600)
        if title and 760 < y < 800:
            bar(66, y - 9, 70 + 560, y + 18, (1.0, 0.86, 0.25), 0.6)
        bar(70, y, x1, y + 9, (0.42, 0.45, 0.52), 0.85)
        y += 30
        lines += 1
    if title:
        xs = np.linspace(90, 330, 160)
        ys = 1080 + 18 * np.sin(xs / 14) * np.sin(xs / 41)
        for x_, y_ in zip(xs, ys):
            dot(x_, y_, 2.6, (0.12, 0.2, 0.5))
    return img


# ====================================================================================== builders

def _wall(name, axis, coord, u0, u1, holes, mat_, outward):
    """A wall slab with rectangular openings.
    axis 'x': the plane x = coord, spanning y in [u0, u1]; axis 'y': the plane y = coord, spanning x.
    outward: +1 or -1, the side of the plane the slab's thickness goes (away from the room)."""
    us = sorted(set([u0, u1] + [h[0] for h in holes] + [h[1] for h in holes]))
    k = 0
    for a, b in zip(us[:-1], us[1:]):
        zs = [(0.0, CEIL + 0.02)]
        for (hu0, hu1, hz0, hz1) in holes:
            if hu0 <= a + 1e-6 and b <= hu1 + 1e-6:
                nz = []
                for (z0, z1) in zs:
                    if hz1 <= z0 or hz0 >= z1:
                        nz.append((z0, z1))
                    else:
                        if hz0 > z0:
                            nz.append((z0, hz0))
                        if hz1 < z1:
                            nz.append((hz1, z1))
                zs = nz
        for (z0, z1) in zs:
            t0, t1 = sorted((coord, coord + outward * WALL_T))
            if axis == "x":
                bbox(f"{name}_{k}", (t0, a, z0), (t1, b, z1), mat_)
            else:
                bbox(f"{name}_{k}", (a, t0, z0), (b, t1, z1), mat_)
            k += 1


def _herringbone(name, x0, x1, y0, y1, L, W, gap, th, seed, mat_):
    rng = np.random.default_rng(seed)
    c = s = math.sqrt(0.5)

    def to_world(u, v):
        return (c * u - s * v, s * u + c * v)

    def to_local(x, y):
        return (c * x + s * y, -s * x + c * y)
    loc = [to_local(x, y) for x in (x0, x1) for y in (y0, y1)]
    us, vs = [p[0] for p in loc], [p[1] for p in loc]
    umin, umax, vmin, vmax = min(us) - L, max(us) + L, min(vs) - L, max(vs) + L
    ns = [(u + v) / (2 * W) for u in (umin, umax) for v in (vmin, vmax)]
    bs = [(u - v) / (2 * L) for u in (umin, umax) for v in (vmin, vmax)]
    verts, faces, rnd, uvs = [], [], [], []
    for b in range(int(min(bs)) - 1, int(max(bs)) + 2):
        for n in range(int(min(ns)) - 1, int(max(ns)) + 2):
            ox, oy = n * W + b * L, n * W - b * L
            for (u0, v0, u1, v1, along_u) in ((ox, oy, ox + L, oy + W, True), (ox, oy + W, ox + W, oy + W + L, False)):
                wx, wy = to_world((u0 + u1) / 2, (v0 + v1) / 2)
                if not (x0 - L * 0.6 < wx < x1 + L * 0.6 and y0 - L * 0.6 < wy < y1 + L * 0.6):
                    continue
                g = gap / 2
                quad = [(u0 + g, v0 + g), (u1 - g, v0 + g), (u1 - g, v1 - g), (u0 + g, v1 - g)]
                base = len(verts)
                hh = th * (1 + rng.normal(0, 0.03))
                for (u, v) in quad:
                    verts.append((*to_world(u, v), 0.0))
                for (u, v) in quad:
                    verts.append((*to_world(u, v), hh))
                r = float(rng.random())
                off = float(rng.uniform(0, 40))
                faces.append((base + 4, base + 5, base + 6, base + 7))
                for (u, v) in quad:
                    uvs.append((u + off, v) if along_u else (v + off, u))
                for i in range(4):
                    j = (i + 1) % 4
                    faces.append((base + i, base + j, base + j + 4, base + i + 4))
                    uvs.extend([(off, 0)] * 4)
                rnd.extend([r] * 5)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new(name="UVMap")
    uvl.data.foreach_set("uv", np.asarray(uvs, np.float32).ravel())
    at = me.attributes.new("rnd", "FLOAT", "FACE")
    at.data.foreach_set("value", np.asarray(rnd, np.float32))
    me.update()
    o = _obj(name, me, mat_)
    _bevel(o, gap * 0.9, 2, angle=40)
    return o


def _tiles(name, origin, u_axis, v_axis, w, h, pitch, gap, depth, seed, mat_):
    """A wall of square tiles: origin = bottom-left corner on the wall face, tiles stand out along u x v."""
    rng = np.random.default_rng(seed)
    o_, U, V = Vector(origin), Vector(u_axis), Vector(v_axis)
    N = U.cross(V)
    nu, nv = int(round(w / pitch)), int(round(h / pitch))
    verts, faces, rnd = [], [], []
    for i in range(nu):
        for j in range(nv):
            a0, a1 = i * pitch + gap / 2, (i + 1) * pitch - gap / 2
            b0, b1 = j * pitch + gap / 2, (j + 1) * pitch - gap / 2
            d = depth * (1 + rng.normal(0, 0.12))
            tilt = Vector(rng.normal(0, 0.0006, 3))
            base = len(verts)
            for dz in (0.0, d):
                for (a, b) in ((a0, b0), (a1, b0), (a1, b1), (a0, b1)):
                    verts.append(tuple(o_ + U * a + V * b + N * dz + (tilt if dz else Vector())))
            faces.append((base + 4, base + 5, base + 6, base + 7))
            for k in range(4):
                m = (k + 1) % 4
                faces.append((base + k, base + m, base + m + 4, base + k + 4))
            rnd.extend([float(rng.random()) ** 2] * 5)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    at = me.attributes.new("rnd", "FLOAT", "FACE")
    at.data.foreach_set("value", np.asarray(rnd, np.float32))
    me.update()
    ob = _obj(name, me, mat_)
    _bevel(ob, min(depth * 0.7, gap * 1.4), 2, angle=40)
    # grout bed behind the tiles
    gc = o_ + U * w / 2 + V * h / 2 + N * 0.0005
    card(name + "_grout", gc, U, V, w, h, P("grout", "grout", rough=0.9))
    return ob


def _base_cabinets(name, along, fixed, a0, a1, wall, front_dir, doors, m_cab, m_top, m_handle, m_kick, sink_at=None):
    """A run of base cabinets with slab-and-frame doors, countertop and brass bar handles.
    along 'y' (left wall) or 'x' (front wall); wall = coordinate of the wall face; front_dir = +1/-1 toward the room."""
    D = COUNTER_D
    def bx(nm, a_lo, a_hi, d_lo, d_hi, z0, z1, m_, bev=0.0):
        p0 = wall + front_dir * d_lo
        p1 = wall + front_dir * d_hi
        lo, hi = min(p0, p1), max(p0, p1)
        if along == "y":
            return bbox(nm, (lo, a_lo, z0), (hi, a_hi, z1), m_, bevel=bev)
        return bbox(nm, (a_lo, lo, z0), (a_hi, hi, z1), m_, bevel=bev)
    bx(name + "_carcass", a0, a1, 0.0, D - 0.04, 0.10, COUNTER_H - 0.04, m_cab)
    bx(name + "_kick", a0, a1, 0.0, D - 0.08, 0.0, 0.10, m_kick)
    bx(name + "_top", a0 - 0.005, a1 + 0.005, 0.0, D, COUNTER_H - 0.04, COUNTER_H, m_top, bev=0.008)
    n = max(1, doors)
    wd = (a1 - a0) / n
    for i in range(n):
        lo, hi = a0 + i * wd + 0.004, a0 + (i + 1) * wd - 0.004
        z0, z1 = 0.11, COUNTER_H - 0.05
        bx(f"{name}_door{i}", lo, hi, D - 0.04, D - 0.022, z0, z1, m_cab, bev=0.004)
        fw = 0.055
        bx(f"{name}_door{i}_rl", lo, lo + fw, D - 0.022, D - 0.012, z0, z1, m_cab, bev=0.004)
        bx(f"{name}_door{i}_rr", hi - fw, hi, D - 0.022, D - 0.012, z0, z1, m_cab, bev=0.004)
        bx(f"{name}_door{i}_rb", lo + fw, hi - fw, D - 0.022, D - 0.012, z0, z0 + fw, m_cab, bev=0.004)
        bx(f"{name}_door{i}_rt", lo + fw, hi - fw, D - 0.022, D - 0.012, z1 - fw, z1, m_cab, bev=0.004)
        # brass bar handle near the top of the door
        hz = z1 - 0.075
        hc = (lo + hi) / 2
        hl = min(0.16, (hi - lo) * 0.45)
        d_h = wall + front_dir * (D + 0.012)
        if along == "y":
            rod(f"{name}_h{i}", (d_h, hc - hl / 2, hz), (d_h, hc + hl / 2, hz), 0.0055, 0.0055, m_handle)
            for e in (-1, 1):
                rod(f"{name}_h{i}s{e}", (wall + front_dir * (D - 0.012), hc + e * hl * 0.4, hz), (d_h, hc + e * hl * 0.4, hz), 0.004, 0.004, m_handle)
        else:
            rod(f"{name}_h{i}", (hc - hl / 2, d_h, hz), (hc + hl / 2, d_h, hz), 0.0055, 0.0055, m_handle)
            for e in (-1, 1):
                rod(f"{name}_h{i}s{e}", (hc + e * hl * 0.4, wall + front_dir * (D - 0.012), hz), (hc + e * hl * 0.4, d_h, hz), 0.004, 0.004, m_handle)


def _upper_cabinets(name, along, a0, a1, wall, front_dir, doors, m_cab, m_knob):
    def bx(nm, a_lo, a_hi, d_lo, d_hi, z0, z1, m_, bev=0.0):
        p0, p1 = wall + front_dir * d_lo, wall + front_dir * d_hi
        lo, hi = min(p0, p1), max(p0, p1)
        if along == "y":
            return bbox(nm, (lo, a_lo, z0), (hi, a_hi, z1), m_, bevel=bev)
        return bbox(nm, (a_lo, lo, z0), (a_hi, hi, z1), m_, bevel=bev)
    D = UPPER_D
    bx(name + "_carcass", a0, a1, 0.0, D - 0.02, UPPER_Z0, UPPER_Z1, m_cab)
    wd = (a1 - a0) / doors
    for i in range(doors):
        lo, hi = a0 + i * wd + 0.004, a0 + (i + 1) * wd - 0.004
        z0, z1 = UPPER_Z0 + 0.004, UPPER_Z1 - 0.004
        bx(f"{name}_door{i}", lo, hi, D - 0.02, D, z0, z1, m_cab, bev=0.004)
        fw = 0.05
        for nm, (al, ah, zl, zh) in (("l", (lo, lo + fw, z0, z1)), ("r", (hi - fw, hi, z0, z1)),
                                    ("b", (lo + fw, hi - fw, z0, z0 + fw)), ("t", (lo + fw, hi - fw, z1 - fw, z1))):
            bx(f"{name}_door{i}_{nm}", al, ah, D, D + 0.01, zl, zh, m_cab, bev=0.004)
        kx = (hi - 0.045) if i % 2 == 0 else (lo + 0.045)
        kd = wall + front_dir * (D + 0.022)
        if along == "y":
            sphere(f"{name}_k{i}", 0.014, (kd, kx, z0 + 0.06), m_knob)
        else:
            sphere(f"{name}_k{i}", 0.014, (kx, kd, z0 + 0.06), m_knob)


def _window(name, axis, wall, x0, x1, z0, z1, inward, frame_mat, cols, rows, frame_w=0.055, mull_w=0.045,
            row_split=None):
    """Window frame + panes in an opening. inward = +1/-1: the room-side direction across the wall."""
    mid = wall - inward * WALL_T * 0.45     # frame plane inside the wall thickness
    t = 0.06
    gm = window_glass()

    def bx(nm, a0, a1, zz0, zz1, d0=-t / 2, d1=t / 2, m_=frame_mat):
        if axis == "y":
            return bbox(nm, (a0, mid + d0, zz0), (a1, mid + d1, zz1), m_, bevel=0.006)
        return bbox(nm, (mid + d0, a0, zz0), (mid + d1, a1, zz1), m_, bevel=0.006)
    bx(name + "_fl", x0, x0 + frame_w, z0, z1)
    bx(name + "_fr", x1 - frame_w, x1, z0, z1)
    bx(name + "_fb", x0, x1, z0, z0 + frame_w)
    bx(name + "_ft", x0, x1, z1 - frame_w, z1)
    for i in range(1, cols):
        xm = x0 + (x1 - x0) * i / cols
        bx(f"{name}_mv{i}", xm - mull_w / 2, xm + mull_w / 2, z0, z1)
    splits = [z0 + (z1 - z0) * (row_split if row_split else i / rows) for i in range(1, rows)] if rows > 1 else []
    if row_split and rows == 2:
        splits = [z0 + (z1 - z0) * row_split]
    for i, zm in enumerate(splits):
        bx(f"{name}_mh{i}", x0, x1, zm - mull_w / 2, zm + mull_w / 2)
    # glass
    if axis == "y":
        card(name + "_glass", ((x0 + x1) / 2, mid, (z0 + z1) / 2), (1, 0, 0), (0, 0, 1), x1 - x0, z1 - z0, gm)
    else:
        card(name + "_glass", (mid, (x0 + x1) / 2, (z0 + z1) / 2), (0, 1, 0), (0, 0, 1), x1 - x0, z1 - z0, gm)


# ---------------------------------------------------------------------------------------- props

def _chair(name, x, y, fx, fy, m):
    root = _empty(name, (x, y, 0), rot=(0, 0, math.degrees(math.atan2(fy, fx)) - 90))
    sw, sd = 0.44, 0.42
    box(name + "_seat", (sw, sd, 0.036), (0, 0.01, SEAT_H - 0.018), m, bevel=0.014, parent=root)
    legs = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            top = (sx * (sw / 2 - 0.045), sy * (sd / 2 - 0.045), SEAT_H - 0.035)
            bot = (sx * (sw / 2 - 0.02), sy * (sd / 2 - 0.02) + (0.0 if sy > 0 else -0.015), 0.0)
            rod(f"{name}_leg{sx}{sy}", bot, top, 0.016, 0.019, m, parent=root)
            legs.append((bot, top))
    for sx in (-1, 1):
        rod(f"{name}_str{sx}", (sx * (sw / 2 - 0.035), -sd / 2 + 0.04, 0.17), (sx * (sw / 2 - 0.035), sd / 2 - 0.04, 0.17), 0.009, 0.009, m, parent=root)
    rod(name + "_strf", (-sw / 2 + 0.04, sd / 2 - 0.035, 0.2), (sw / 2 - 0.04, sd / 2 - 0.035, 0.2), 0.009, 0.009, m, parent=root)
    # back: two raked posts, a top rail, spindles
    by = -sd / 2 + 0.03
    for sx in (-1, 1):
        rod(f"{name}_post{sx}", (sx * (sw / 2 - 0.045), by, SEAT_H - 0.01), (sx * (sw / 2 - 0.04), by - 0.06, CHAIR_BACK_H), 0.017, 0.014, m, parent=root)
    rail = box(name + "_rail", (sw - 0.02, 0.028, 0.075), (0, by - 0.058, CHAIR_BACK_H - 0.035), m, bevel=0.012, rot=(-9, 0, 0), parent=root)
    for i in range(4):
        sx = -0.105 + i * 0.07
        rod(f"{name}_sp{i}", (sx, by + 0.002, SEAT_H - 0.005), (sx, by - 0.053, CHAIR_BACK_H - 0.07), 0.0085, 0.0075, m, parent=root)
    return root


def _kettle(loc):
    m_k = mat.principled("k_kettle", color=C("kettle"), rough=0.22, coat=0.6, coat_rough=0.08, spec=0.5)
    m_d = P("kettle_dark", "kettle_dark", rough=0.35)
    root = _empty("kettle", loc)
    prof = [(0.0, 0.0), (0.072, 0.0), (0.086, 0.008), (0.096, 0.035), (0.096, 0.07), (0.088, 0.105),
            (0.07, 0.135), (0.05, 0.152), (0.036, 0.158), (0.036, 0.166), (0.0, 0.166)]
    lathe("kettle_body", prof, m_k, parent=root, subsurf=2)
    lathe("kettle_lid", [(0.0, 0.165), (0.04, 0.165), (0.032, 0.174), (0.0, 0.178)], m_k, parent=root)
    sphere("kettle_knob", 0.014, (0, 0, 0.186), m_d, scale=(1, 1, 0.8), parent=root)
    tube("kettle_handle", [(0.0, -0.075, 0.13), (0.0, -0.06, 0.215), (0.0, 0.0, 0.245), (0.0, 0.06, 0.215), (0.0, 0.075, 0.13)], 0.009, m_d, parent=root)
    sp = rod("kettle_spout", (0.07, 0.0, 0.055), (0.15, 0.0, 0.135), 0.022, 0.011, m_k)
    sp.parent = root
    return root


def _mug(loc, rotz=0.0):
    m = mat.principled("k_mug", color=C("mug"), rough=0.3, coat=0.5, coat_rough=0.1)
    root = _empty("mug", loc, rot=(0, 0, rotz))
    prof = [(0.0, 0.0), (0.036, 0.0), (0.041, 0.006), (0.043, 0.05), (0.044, 0.094), (0.04, 0.097),
            (0.037, 0.094), (0.036, 0.012), (0.0, 0.01)]
    lathe("mug_body", prof, m, parent=root)
    tube("mug_handle", [(0.04, 0, 0.075), (0.068, 0, 0.07), (0.072, 0, 0.042), (0.04, 0, 0.026)], 0.0075, m, parent=root)
    cyl("mug_coffee", 0.0365, 0.002, (0, 0, 0.078), P("coffee", "coffee", rough=0.08, coat=0.5), parent=root)
    return root


def _water_glass(loc):
    root = _empty("glass", loc)
    gm = glass("tumbler", ior=1.5, rough=0.02)
    wm = glass("water", color=(0.92, 0.97, 1.0), ior=1.33, rough=0.0)
    im = mat.principled("k_ice", color=(0.95, 0.98, 1.0), rough=0.12, trans=1.0, ior=1.31)
    prof = [(0.0, 0.0), (0.03, 0.0), (0.033, 0.004), (0.036, 0.11), (0.0335, 0.11), (0.0305, 0.012), (0.0, 0.010)]
    lathe("glass_body", prof, gm, parent=root, subsurf=1)
    lathe("glass_water", [(0.0, 0.0125), (0.0296, 0.0125), (0.0316, 0.072), (0.0, 0.072)], wm, parent=root, subsurf=0)
    box("glass_ice", (0.022, 0.022, 0.02), (0.006, 0.004, 0.071), im, bevel=0.005, rot=(8, 5, 25), parent=root)
    return root


def _pen(loc, rotz):
    root = _empty("pen", loc, rot=(0, 0, rotz))
    rod("pen_barrel", (-0.065, 0, 0.0048), (0.06, 0, 0.0048), 0.0048, 0.0046, P("pen", "#1F2A44", rough=0.25, coat=0.5), parent=root)
    rod("pen_tip", (0.06, 0, 0.0048), (0.078, 0, 0.0048), 0.0042, 0.0008, P("pen_tip", "brass", metal=1.0, rough=0.25), parent=root)
    box("pen_clip", (0.045, 0.0025, 0.0015), (-0.04, 0, 0.0102), P("pen_tip", "brass", metal=1.0, rough=0.25), parent=root)
    return root


def _letter(loc, rotz, title=True, name="letter"):
    root = _empty(name, loc, rot=(0, 0, rotz))
    img = _np_image(name + "_page", _letter_page(3 if title else 4, title))
    pw, ph = 0.21, 0.297
    card(name + "_paper", (0, 0, 0.0006), (1, 0, 0), (0, 1, 0), pw, ph, img_mat(name + "_paper", img, rough=0.8, sheen=0.2), parent=root)
    if title:
        cu = bpy.data.curves.new(name + "_title", "FONT")
        cu.body = LETTER_TITLE
        cu.size = 0.022
        cu.space_line = 0.95
        o = _obj(name + "_title", cu, P("ink", "ink", rough=0.5), parent=root)
        o.location = (-pw / 2 + 0.017, ph / 2 - 0.058, 0.0009)
    return root


def _pendant(xy, bulb_z):
    x, y = xy
    root = _empty("pendant", (x, y, bulb_z))
    m_out = mat.principled("k_shade_out", color=C("shade_out"), rough=0.4, metal=0.25, coat=0.35)
    m_in = P("shade_in", "shade_in", rough=0.35)
    R = PENDANT_R
    zo = 0.016       # lifts the shell so the bulb (at the root) peeks just below the rim
    inner = [(0.03, 0.163), (R * 0.31, 0.152), (R * 0.6, 0.118), (R * 0.84, 0.05), (R * 0.955, -0.012), (R * 0.985, -0.045)]
    rim = [(R * 0.995, -0.053)]
    outer = [(R, -0.045), (R * 0.97, -0.01), (R * 0.86, 0.06), (R * 0.62, 0.13), (R * 0.32, 0.165), (0.035, 0.175)]
    prof = [(r, z + zo) for r, z in inner + rim + outer]
    shade = lathe("pendant_shade", prof, [m_out, m_in], parent=root)
    nseg = len(prof) - 1
    for i, poly in enumerate(shade.data.polygons):
        poly.material_index = 1 if (i % nseg) < len(inner) else 0
    cyl("pendant_cap", 0.032, 0.05, (0, 0, 0.2 + zo), m_out, parent=root)
    tube("pendant_cord", [(x, y, bulb_z + 0.24), (x, y, CEIL)], 0.0035, P("cord", "#141414", rough=0.5), smooth=False)
    cyl("pendant_canopy", 0.06, 0.025, (x, y, CEIL - 0.012), m_out)
    bulb = mat.emission("k_bulb", (1.0, 0.82, 0.55), BULB_EMIT)
    b = sphere("pendant_bulb", 0.048, (0, 0, 0.0), bulb, scale=(1, 1, 1.08), parent=root)
    _glow_only(b)                     # the point/spot lights sit inside it
    cyl("pendant_socket", 0.02, 0.05, (0, 0, 0.075), P("socket", "#2A2622", rough=0.4), parent=root)
    return root


def _fridge():
    x0, x1 = X_L, X_L + FRIDGE_D
    y0, y1 = FRIDGE_Y0, FRIDGE_Y1
    m_f = mat.principled("k_fridge", color=C("fridge"), rough=0.28, coat=0.4, coat_rough=0.12, spec=0.5)
    m_h = mat.principled("k_fridge_handle", color=C("fridge_handle"), rough=0.35, metal=0.6)
    bbox("fridge_body", (x0, y0 + 0.005, 0.02), (x1 - 0.04, y1 - 0.005, FRIDGE_H), m_f, bevel=0.06, segs=5)
    bbox("fridge_foot", (x0 + 0.05, y0 + 0.04, 0.0), (x1 - 0.08, y1 - 0.04, 0.04), P("fridge_foot", "#2A2B2E", rough=0.5))
    gap = 0.012
    bbox("fridge_door_lo", (x1 - 0.045, y0, 0.05), (x1, y1, FRIDGE_SPLIT - gap / 2), m_f, bevel=0.03, segs=4)
    bbox("fridge_door_hi", (x1 - 0.045, y0, FRIDGE_SPLIT + gap / 2), (x1, y1, FRIDGE_H - 0.02), m_f, bevel=0.03, segs=4)
    # vertical handles on the -Y edge of each door (the wide sees them)
    hy = y0 + 0.055
    for nm, za, zb in (("lo", FRIDGE_SPLIT - 0.42, FRIDGE_SPLIT - 0.08), ("hi", FRIDGE_SPLIT + 0.08, FRIDGE_SPLIT + 0.32)):
        bbox(f"fridge_handle_{nm}", (x1 + 0.012, hy - 0.013, za), (x1 + 0.03, hy + 0.013, zb), m_h, bevel=0.008)
        for zz in (za + 0.02, zb - 0.02):
            bbox(f"fridge_handle_{nm}_{zz:.2f}", (x1, hy - 0.008, zz - 0.012), (x1 + 0.014, hy + 0.008, zz + 0.012), m_h, bevel=0.004)
    # on top: a wooden bowl and a white jar
    top = FRIDGE_H
    lathe("fridge_bowl", [(0.0, 0.0), (0.09, 0.0), (0.13, 0.03), (0.15, 0.075), (0.14, 0.078), (0.12, 0.035), (0.0, 0.01)],
          wood("bowl_wood", "#B07A48", "#8A5A32"), loc=(x0 + 0.33, y0 + 0.34, top))
    lathe("fridge_jar", [(0.0, 0.0), (0.05, 0.0), (0.058, 0.04), (0.055, 0.12), (0.035, 0.15), (0.0, 0.15)],
          P("canister", "canister", rough=0.25, coat=0.4), loc=(x0 + 0.3, y1 - 0.11, top))
    sphere("fridge_jar_knob", 0.02, (x0 + 0.3, y1 - 0.11, top + 0.16), P("canister", "canister"))

    # paper on the doors: crayon drawings, notes, photos, held by magnets
    front = x1 + 0.0015
    U, V = (0, 1, 0), (0, 0, 1)
    items = [
        ("draw_house", _drawing_house(11), (y0 + 0.40, 0.86), 0.20, 0.25, -3),
        ("draw_figure", _drawing_figure(12), (y0 + 0.18, 0.52), 0.18, 0.24, 4),
        ("note_a", _note(13), (y0 + 0.27, 1.02), 0.13, 0.16, 2),
        ("draw_rainbow", _drawing_rainbow(14), (y0 + 0.43, 1.46), 0.19, 0.142, -4),
        ("photo_a", _photo(15), (y0 + 0.17, 1.62), 0.1, 0.074, 3),
        ("note_b", _note(16, paper=(0.99, 0.92, 0.5), lined=False), (y0 + 0.2, 1.38), 0.09, 0.09, -6),
        ("photo_b", _photo(17), (y0 + 0.5, 1.66), 0.09, 0.066, -5),
        ("draw_flowers", _drawing_flowers(18), (y0 + 0.45, 0.33), 0.17, 0.125, 2),
    ]
    mag_cols = ["#E0412F", "#F2C230", "#2E7BD6", "#3FAE54", "#E0412F", "#9A5BC8", "#F28A2E", "#2E7BD6"]
    for k, (nm, arr, (cy, cz), w, h, tilt) in enumerate(items):
        a = math.radians(tilt)
        u = Vector((0, math.cos(a), math.sin(a)))
        v = Vector((0, -math.sin(a), math.cos(a)))
        card("fridge_" + nm, (front + 0.0004 * k, cy, cz), u, v, w, h, img_mat(nm, _np_image(nm, arr), rough=0.75))
        top_c = Vector((front + 0.006, cy, cz)) + v * (h / 2 - 0.012)
        sphere(f"fridge_mag{k}", 0.011, tuple(top_c), P(f"mag{k}", mag_cols[k], rough=0.25, coat=0.5), scale=(0.55, 1, 1))
    # loose magnets
    rng = np.random.default_rng(5)
    for k in range(9):
        cy = rng.uniform(y0 + 0.08, y1 - 0.12)
        cz = rng.uniform(0.25, 1.7)
        sphere(f"fridge_magx{k}", 0.012, (front + 0.006, cy, cz), P(f"magx{k}", mag_cols[k % 8], rough=0.25, coat=0.5), scale=(0.55, 1, 1))
    # the family drawing taped to the side panel that faces the main wide
    side = y0 + 0.0035
    card("fridge_draw_family", (x0 + 0.36, side - 0.0015, 1.42), (1, 0, 0), (0, 0, 1), 0.3, 0.214,
         img_mat("draw_family", _np_image("draw_family", _drawing_family(19)), rough=0.75))
    for dx, mc in ((-0.13, "#E0412F"), (0.13, "#3FAE54")):
        sphere(f"fridge_side_mag{dx}", 0.012, (x0 + 0.36 + dx, side - 0.006, 1.51), P(f"smag{mc}", mc, rough=0.25, coat=0.5), scale=(1, 0.55, 1))


def _stove():
    x0, x1 = X_L, X_L + COUNTER_D
    y0, y1 = STOVE_Y0, STOVE_Y1
    m_body = mat.principled("k_oven", color=C("oven"), rough=0.3, metal=0.75)
    m_top = mat.principled("k_stove_top", color=C("stove_top"), rough=0.25, coat=0.3)
    m_panel = mat.principled("k_stove_panel", color=C("stove_panel"), rough=0.4, coat=0.2)
    m_brass = mat.principled("k_brass", color=C("brass"), rough=0.28, metal=1.0)
    m_black = P("knob", "#141517", rough=0.35)
    bbox("stove_body", (x0 + 0.02, y0, 0.08), (x1 - 0.03, y1, 0.88), m_body, bevel=0.01)
    bbox("stove_kick", (x0 + 0.02, y0 + 0.02, 0.0), (x1 - 0.06, y1 - 0.02, 0.08), P("kick", "#1E1F22", rough=0.6))
    bbox("stove_top", (x0 + 0.01, y0 - 0.003, 0.88), (x1 - 0.01, y1 + 0.003, 0.915), m_top, bevel=0.01)
    bbox("stove_back", (x0 + 0.01, y0, 0.9), (x0 + 0.07, y1, 1.0), m_top, bevel=0.01)
    bbox("stove_panel", (x1 - 0.035, y0 + 0.005, 0.75), (x1 - 0.005, y1 - 0.005, 0.875), m_panel, bevel=0.01)
    for i in range(4):
        ky = y0 + (y1 - y0) * (i + 1) / 5
        cyl(f"stove_knob{i}", 0.02, 0.022, (x1 + 0.006, ky, 0.812), m_black, rot=(0, 90, 0))
        box(f"stove_knob{i}_mark", (0.002, 0.004, 0.016), (x1 + 0.018, ky, 0.82), P("knob_mark", "#E8E4DA"))
    rod("stove_bar", (x1 + 0.035, y0 + 0.04, 0.715), (x1 + 0.035, y1 - 0.04, 0.715), 0.008, 0.008, m_brass)
    for e in (y0 + 0.06, y1 - 0.06):
        rod(f"stove_bar_s{e:.2f}", (x1 - 0.03, e, 0.715), (x1 + 0.035, e, 0.715), 0.006, 0.006, m_brass)
    bbox("oven_door", (x1 - 0.045, y0 + 0.01, 0.1), (x1 - 0.01, y1 - 0.01, 0.69), m_body, bevel=0.012)
    bbox("oven_glass", (x1 - 0.012, y0 + 0.1, 0.24), (x1 - 0.004, y1 - 0.1, 0.58),
         mat.principled("k_oven_glass", color=C("oven_glass"), rough=0.06, coat=1.0, coat_rough=0.02), bevel=0.01)
    # burners and cast-iron grates
    for i, (dx, dy) in enumerate(((0.17, 0.16), (0.17, 0.46), (0.43, 0.16), (0.43, 0.46))):
        cx, cy = x0 + dx, y0 + dy
        cyl(f"burner{i}", 0.045 if i % 2 else 0.036, 0.018, (cx, cy, 0.922), P("burner", "#2E2F33", rough=0.4, metal=0.5))
        tube(f"grate{i}", [(cx + 0.075 * math.cos(a), cy + 0.075 * math.sin(a), 0.94) for a in np.linspace(0, 2 * math.pi, 9)],
             0.006, m_top, smooth=False)
        for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
            tube(f"grate{i}_{a:.1f}", [(cx + 0.045 * math.cos(a), cy + 0.045 * math.sin(a), 0.94),
                                       (cx + 0.12 * math.cos(a), cy + 0.12 * math.sin(a), 0.94)], 0.006, m_top, smooth=False)
    # hood with a warm strip underneath and a chimney
    hx1 = X_L + 0.5
    m_hood = mat.principled("k_hood", color=C("hood"), rough=0.35, coat=0.2)
    bbox("hood", (X_L, y0 - 0.01, HOOD_Z0), (hx1, y1 + 0.01, HOOD_Z0 + 0.17), m_hood, bevel=0.02)
    bbox("hood_chimney", (X_L, y0 + 0.17, HOOD_Z0 + 0.17), (X_L + 0.26, y1 - 0.17, CEIL), m_hood, bevel=0.01)
    _glow_only(bbox("hood_strip", (hx1 - 0.08, y0 + 0.06, HOOD_Z0 - 0.002), (hx1 - 0.05, y1 - 0.06, HOOD_Z0 + 0.002),
                    mat.emission("k_strip", (1.0, 0.78, 0.5), 14.0)))


def _poly2d(x, z, poly):
    """Signed distance in the XZ plane to a closed polygon (negative inside)."""
    vx = np.asarray([p[0] for p in poly], np.float32)
    vz = np.asarray([p[1] for p in poly], np.float32)
    d = (x - vx[0]) ** 2 + (z - vz[0]) ** 2
    sgn = np.ones_like(x)
    n = len(poly)
    for i in range(n):
        j = (i - 1) % n
        ex, ez = vx[j] - vx[i], vz[j] - vz[i]
        wx, wz = x - vx[i], z - vz[i]
        t = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez), 0.0, 1.0)
        bx, bz = wx - ex * t, wz - ez * t
        d = np.minimum(d, bx * bx + bz * bz)
        c1, c2, c3 = z >= vz[i], z < vz[j], ex * wz > ez * wx
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        sgn = np.where(flip, -sgn, sgn)
    return sgn * np.sqrt(d)


def _garment(poly, t0, t1, length, r=0.018):
    """A hanging garment: the outline poly (x, z) extruded along y, thicker toward the hem (t0 -> t1 half-thickness)."""
    def f(Pp):
        x, y, z = Pp[..., 0], Pp[..., 1], Pp[..., 2]
        s = np.clip(-z / length, 0.0, 1.0)
        t = t0 + (t1 - t0) * s
        d2 = _poly2d(x, z, poly) + r
        dy = np.abs(y) - t + r
        q0, q1 = np.maximum(d2, 0), np.maximum(dy, 0)
        return np.sqrt(q0 * q0 + q1 * q1) + np.minimum(np.maximum(d2, dy), 0) - r
    return f


def _mirror(half):
    """Close a right-half outline (listed from the bottom centre-right, going up) into a symmetric polygon."""
    return half + [(-x, z) for (x, z) in reversed(half) if abs(x) > 1e-6]


def _front_recess(poly2, t_front, depth=0.012):
    """Region inside the 2D outline poly2 and in front of y = -t_front + depth (for carving openings)."""
    def f(Pp):
        return np.maximum(_poly2d(Pp[..., 0], Pp[..., 2], poly2), Pp[..., 1] + t_front - depth)
    return f


def _coat_cardigan():
    L = 1.0
    half = [(0.25, -L), (0.222, -0.42), (0.215, -0.13), (0.2, -0.078), (0.075, -0.02), (0.0, -0.05)]
    body = _garment(_mirror(half), 0.028, 0.042, L)
    # the open V and the gap down the front show the darker back panel
    vee = _front_recess([(-0.068, 0.0), (0.068, 0.0), (0.012, -0.46), (0.006, -L - 0.05), (-0.006, -L - 0.05), (-0.012, -0.46)], 0.03, 0.02)
    f = sdf.smooth_subtract(body, vee, k=0.006)
    bands = []
    for sx in (-1, 1):
        bands.append(sdf.capsule((sx * 0.075, -0.026, -0.02), (sx * 0.022, -0.036, -0.46), 0.02, 0.016))
        bands.append(sdf.capsule((sx * 0.022, -0.036, -0.46), (sx * 0.02, -0.042, -L + 0.02), 0.016))
    f = sdf.smooth_union(f, *bands, k=0.008)
    sleeves = []
    for sx in (-1, 1):
        sleeves.append(sdf.capsule((sx * 0.2, -0.012, -0.11), (sx * 0.245, -0.02, -0.74), 0.056, 0.05))
        sleeves.append(sdf.capsule((sx * 0.246, -0.02, -0.72), (sx * 0.25, -0.02, -0.81), 0.054))
    f = sdf.smooth_union(f, *sleeves, k=0.012)
    pockets = [sdf.box((sx * 0.12, -0.044, -0.79), (0.072, 0.008, 0.08), round_r=0.008) for sx in (-1, 1)]
    f = sdf.smooth_union(f, *pockets, k=0.004)
    f = sdf.displace(f, lambda Pp: 0.003 * np.sin(Pp[..., 0] * 52 + 3 * np.sin(Pp[..., 2] * 6)) * np.clip(-Pp[..., 2], 0, 1))
    return f, ((-0.34, -0.11, -1.06), (0.34, 0.08, 0.03))


def _coat_raincoat():
    L = 0.84
    half = [(0.215, -L), (0.18, -0.42), (0.172, -0.15), (0.15, -0.105), (0.1, -0.085), (0.105, -0.01), (0.082, 0.045), (0.0, 0.075)]
    body = _garment(_mirror(half), 0.03, 0.045, L, r=0.022)
    hood_open = _front_recess([(-0.06, 0.04), (0.06, 0.04), (0.075, -0.03), (0.0, -0.075), (-0.075, -0.03)], 0.032, 0.022)
    f = sdf.smooth_subtract(body, hood_open, k=0.01)
    sleeves = []
    for sx in (-1, 1):
        sleeves.append(sdf.capsule((sx * 0.15, -0.012, -0.13), (sx * 0.19, -0.02, -0.7), 0.05, 0.047))
    f = sdf.smooth_union(f, *sleeves, k=0.012)
    placket = sdf.box((0.012, -0.045, -0.47), (0.016, 0.006, 0.37), round_r=0.005)
    flaps = [sdf.box((sx * 0.1, -0.05, -0.6), (0.055, 0.007, 0.026), round_r=0.006) for sx in (-1, 1)]
    f = sdf.smooth_union(f, placket, *flaps, k=0.004)
    f = sdf.displace(f, lambda Pp: 0.004 * np.sin(Pp[..., 0] * 34 + 2 * np.sin(Pp[..., 2] * 5)) * np.clip(-Pp[..., 2] * 1.2, 0, 1))
    return f, ((-0.33, -0.11, -0.9), (0.33, 0.08, 0.11))


def _coat_wall():
    m_wood = wood("rail", "rail", "wood_dark", scale=1.0)
    m_hook = mat.principled("k_hook", color=C("door_hw"), rough=0.35, metal=0.7)
    yw = Y_B
    bbox("coat_rail", (RAIL_X0 - 0.05, yw - 0.022, RAIL_Z - 0.045), (RAIL_X1 + 0.05, yw, RAIL_Z + 0.045), m_wood, bevel=0.008)
    hooks = [0.44, 0.81, 1.02, 1.23]
    for i, hx in enumerate(hooks):
        tube(f"coat_hook{i}", [(hx, yw - 0.02, RAIL_Z), (hx, yw - 0.06, RAIL_Z + 0.005), (hx, yw - 0.075, RAIL_Z + 0.035)], 0.006, m_hook)
    # olive knitted cardigan on a hanger
    f, bnd = _coat_cardigan()
    cy = yw - 0.085
    _sdf_obj("coat_cardigan", f, bnd, 0.0045, mat.knit("k_knit_olive", C("olive"), scale=260.0), (hooks[0], cy, RAIL_Z - 0.04))
    for k in range(5):
        sphere(f"cardigan_btn{k}", 0.0095, (hooks[0] + 0.021, cy - 0.054, RAIL_Z - 0.04 - 0.52 - k * 0.1),
               P("btn", "#2C2A33", rough=0.3), scale=(1, 0.6, 1))
    tube("hanger", [(hooks[0] - 0.19, cy, RAIL_Z - 0.11), (hooks[0], cy, RAIL_Z - 0.045), (hooks[0] + 0.19, cy, RAIL_Z - 0.11)],
         0.008, wood("hanger_wood", "#B8834F", "#A06E3E"))
    tube("hanger_hook", [(hooks[0], cy, RAIL_Z - 0.045), (hooks[0], cy, RAIL_Z + 0.01), (hooks[0], yw - 0.07, RAIL_Z + 0.035)], 0.003,
         mat.principled("k_hook", color=C("door_hw"), rough=0.35, metal=0.7))
    # mustard raincoat
    f, bnd = _coat_raincoat()
    _sdf_obj("coat_raincoat", f, bnd, 0.0045,
             mat.principled("k_raincoat", color=C("mustard"), rough=0.4, coat=0.35, coat_rough=0.2, sheen=0.2),
             (hooks[1], yw - 0.085, RAIL_Z - 0.035))
    for k in range(5):
        sphere(f"rain_btn{k}", 0.0105, (hooks[1] + 0.012, yw - 0.085 - 0.054, RAIL_Z - 0.035 - 0.17 - k * 0.13),
               P("rbtn", "#3A3530", rough=0.3), scale=(1, 0.6, 1))
    # teal backpack with an orange front pocket
    bag = sdf.smooth_union(sdf.box((0, 0, -0.25), (0.155, 0.075, 0.2), round_r=0.07),
                           sdf.torus((0, 0, -0.045), 0.05, 0.013, euler=(90, 0, 0)), k=0.02)
    _sdf_obj("bag_teal", bag, ((-0.18, -0.1, -0.45), (0.18, 0.1, 0.03)), 0.005,
             mat.fabric("k_bag_teal", C("teal_bag"), rough=0.7, sheen=0.35), (hooks[2], yw - 0.1, RAIL_Z + 0.03))
    pocket = sdf.box((0, 0, 0), (0.12, 0.03, 0.08), round_r=0.03)
    _sdf_obj("bag_pocket", pocket, ((-0.14, -0.05, -0.1), (0.14, 0.05, 0.1)), 0.004,
             mat.fabric("k_bag_pocket", C("bag_pocket"), rough=0.7, sheen=0.35), (hooks[2], yw - 0.17, RAIL_Z - 0.3))
    # red-orange coat folded over the last hook
    def red(Pp):
        z = Pp[..., 2]
        s = np.clip(-z / 0.72, 0, 1)
        hw = 0.095 + 0.03 * s - 0.04
        q = np.stack([np.abs(Pp[..., 0]) - hw, np.abs(Pp[..., 1]) - (0.07 - 0.04), np.abs(z + 0.38) - (0.36 - 0.04)], -1)
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - 0.04
    red_f = sdf.displace(red, lambda Pp: 0.006 * np.sin(Pp[..., 0] * 60 + Pp[..., 2] * 8))
    _sdf_obj("coat_red", red_f, ((-0.16, -0.12, -0.78), (0.16, 0.12, 0.03)), 0.005,
             mat.fabric("k_coat_red", C("red_coat"), rough=0.8, sheen=0.4), (hooks[3], yw - 0.085, RAIL_Z + 0.01))

    # bench with shoes and a basket underneath
    m_b = wood("bench", "bench", "wood_dark", scale=1.0)
    bbox("bench_top", (BENCH_X0, yw - BENCH_D, BENCH_H - 0.04), (BENCH_X1, yw - 0.01, BENCH_H), m_b, bevel=0.01)
    bbox("bench_shelf", (BENCH_X0 + 0.04, yw - BENCH_D + 0.03, 0.1), (BENCH_X1 - 0.04, yw - 0.02, 0.125), m_b, bevel=0.006)
    for xx in (BENCH_X0 + 0.03, BENCH_X1 - 0.03):
        for yy in (yw - BENCH_D + 0.03, yw - 0.04):
            bbox(f"bench_leg{xx:.2f}{yy:.2f}", (xx - 0.022, yy - 0.022, 0), (xx + 0.022, yy + 0.022, BENCH_H - 0.04), m_b, bevel=0.006)
    m_shoe = P("shoe", "shoe", rough=0.5)
    for i, xx in enumerate((0.33, 0.42, 1.05)):
        box(f"shoe{i}", (0.09, 0.26, 0.08), (xx, yw - 0.2, 0.165), m_shoe, bevel=0.035, rot=(0, 0, 4 - 6 * i))
    box("bench_basket", (0.3, 0.26, 0.15), (0.72, yw - 0.19, 0.2), mat.fabric("k_basket", C("basket"), rough=0.8, sheen=0.2, scale=300.0, bump=0.6), bevel=0.02)


def _door():
    m_door = mat.principled("k_door", color=C("door"), rough=0.42, coat=0.15, coat_rough=0.3)
    m_cas = P("casing", "casing", rough=0.55)
    m_hw = mat.principled("k_door_hw", color=C("door_hw"), rough=0.3, metal=0.7)
    yb = Y_B
    cw = 0.07
    bbox("door_casing_l", (DOOR_X0 - cw, yb - 0.018, 0), (DOOR_X0, yb + 0.01, DOOR_H + cw), m_cas, bevel=0.005)
    bbox("door_casing_r", (DOOR_X1, yb - 0.018, 0), (DOOR_X1 + cw, yb + 0.01, DOOR_H + cw), m_cas, bevel=0.005)
    bbox("door_casing_t", (DOOR_X0 - cw, yb - 0.018, DOOR_H), (DOOR_X1 + cw, yb + 0.01, DOOR_H + cw), m_cas, bevel=0.005)
    for nm, a, b in (("jl", DOOR_X0, DOOR_X0 + 0.02), ("jr", DOOR_X1 - 0.02, DOOR_X1)):
        bbox("door_jamb_" + nm, (a, yb, 0), (b, yb + WALL_T, DOOR_H), m_cas)
    bbox("door_jamb_t", (DOOR_X0, yb, DOOR_H - 0.02), (DOOR_X1, yb + WALL_T, DOOR_H), m_cas)
    bbox("door_threshold", (DOOR_X0, yb - 0.01, 0), (DOOR_X1, yb + WALL_T, 0.014), wood("threshold", "#A88660", "#8B6A48"), bevel=0.004)
    # leaf: hinge empty at the left jamb, room-side face; the leaf extends +X when shut
    hinge = _empty("door_hinge", (DOOR_X0 + 0.02, yb + 0.005, 0), rot=(0, 0, -DOOR_OPEN_DEG))
    lw, lh, lt = (DOOR_X1 - DOOR_X0) - 0.04, DOOR_H - 0.025, 0.045
    box("door_leaf", (lw, lt, lh), (lw / 2, lt / 2, lh / 2 + 0.008), m_door, bevel=0.006, parent=hinge)
    # two panels of raised moulding on the room face (y < 0 in the leaf frame)
    for nm, z0, z1 in (("up", 1.13, 1.93), ("lo", 0.14, 1.0)):
        x0, x1 = 0.1, lw - 0.1
        mw = 0.022
        for k, (a0, a1, b0, b1) in enumerate(((x0, x1, z0, z0 + mw), (x0, x1, z1 - mw, z1), (x0, x0 + mw, z0, z1), (x1 - mw, x1, z0, z1))):
            bbox(f"door_mould_{nm}{k}", (a0, -0.009, b0), (a1, 0.0005, b1), m_door, bevel=0.005, parent=hinge)
    # lever handle, rosette, key escutcheon, peephole, closer
    hx = lw - 0.07
    cyl("door_rose", 0.026, 0.012, (hx, -0.006, 1.0), m_hw, rot=(90, 0, 0), parent=hinge)
    rod("door_lever_neck", (hx, -0.006, 1.0), (hx, -0.055, 1.0), 0.009, 0.009, m_hw, parent=hinge)
    rod("door_lever", (hx, -0.055, 1.0), (hx - 0.12, -0.06, 0.995), 0.009, 0.008, m_hw, parent=hinge)
    cyl("door_key", 0.014, 0.01, (hx, -0.005, 1.12), m_hw, rot=(90, 0, 0), parent=hinge)
    cyl("door_peep", 0.008, 0.012, (lw / 2, -0.006, 1.56), m_hw, rot=(90, 0, 0), parent=hinge)
    box("door_closer", (0.26, 0.05, 0.055), (0.24, -0.03, lh - 0.05), m_hw, bevel=0.01, parent=hinge)
    rod("door_closer_arm", (0.36, -0.05, lh - 0.04), (0.32, -0.12, lh + 0.04), 0.008, 0.008, m_hw, parent=hinge)
    return hinge


def _hallway():
    m_w = painted("hall_wall", "hall_wall", rough=0.8)
    m_f = P("hall_floor", "hall_floor", rough=0.55)
    y0 = Y_B + WALL_T
    y1 = y0 + HALL_LEN
    bbox("hall_floor", (HALL_X0, y0 - 0.01, -0.05), (HALL_X1, y1, 0.012), m_f)
    bbox("hall_ceil", (HALL_X0, y0, 2.45), (HALL_X1, y1, 2.55), m_w)
    bbox("hall_wall_l", (HALL_X0 - 0.1, y0, 0), (HALL_X0, y1, 2.5), m_w)
    bbox("hall_wall_r", (HALL_X1, y0, 0), (HALL_X1 + 0.1, y1, 2.5), m_w)
    bbox("hall_wall_end", (HALL_X0, y1, 0), (HALL_X1, y1 + 0.1, 2.5), m_w)
    # a pale door on the far wall and a skirting line, so the dark reads as space
    bbox("hall_door", (HALL_X0 + 0.55, y1 - 0.03, 0), (HALL_X0 + 1.4, y1, 2.0), P("hall_door", "hall_door", rough=0.6), bevel=0.006)
    bbox("hall_skirt_r", (HALL_X1 - 0.015, y0, 0), (HALL_X1, y1, 0.08), P("skirting", "skirting", rough=0.5))
    bbox("hall_skirt_l", (HALL_X0, y0, 0), (HALL_X0 + 0.015, y1, 0.08), P("skirting", "skirting", rough=0.5))


def _front_run():
    """Sink run on the front wall: base cabinets, sink + gooseneck tap, tiles, lit open shelf, a corner wall cabinet."""
    m_cab = mat.principled("k_cab", color=C("cab"), rough=0.45, coat=0.15, coat_rough=0.3)
    m_top = mat.principled("k_counter", color=C("counter"), rough=0.3, coat=0.2)
    m_brass = mat.principled("k_brass", color=C("brass"), rough=0.28, metal=1.0)
    m_steel = mat.principled("k_steel", color=C("steel"), rough=0.22, metal=1.0)
    m_kick = P("kick", "#1E1F22", rough=0.6)
    a0 = X_L + COUNTER_D
    _base_cabinets("front_base", "x", None, a0, FRONT_RUN_X1, Y_F, +1, 3, m_cab, m_top, m_brass, m_kick)
    # sink: a steel basin rim, dark well, gooseneck tap
    yy = Y_F + COUNTER_D / 2 + 0.02
    bbox("sink_rim", (SINK_X - 0.27, yy - 0.21, COUNTER_H - 0.002), (SINK_X + 0.27, yy + 0.21, COUNTER_H + 0.004), m_steel, bevel=0.006)
    bbox("sink_well", (SINK_X - 0.23, yy - 0.17, COUNTER_H - 0.16), (SINK_X + 0.23, yy + 0.17, COUNTER_H + 0.0045),
         mat.principled("k_sink_well", color=srgb("#5E6266"), rough=0.3, metal=0.9))
    ty = Y_F + 0.07
    cyl("tap_base", 0.025, 0.04, (SINK_X, ty, COUNTER_H + 0.02), m_steel)
    tube("tap", [(SINK_X, ty, COUNTER_H + 0.03), (SINK_X, ty, COUNTER_H + 0.27), (SINK_X, ty + 0.07, COUNTER_H + 0.33),
                 (SINK_X, ty + 0.15, COUNTER_H + 0.28), (SINK_X, ty + 0.17, COUNTER_H + 0.22)], 0.012, m_steel)
    # tiles behind the run
    _tiles("tiles_front", (FRONT_RUN_X1, Y_F + 0.001, COUNTER_H), (-1, 0, 0), (0, 0, 1), FRONT_RUN_X1 - X_L, TILE_Z1 - COUNTER_H,
           TILE, 0.005, 0.008, 21, tile_mat())
    # open shelf with the warm strip under it, and things on it
    sd = 0.25
    shelf_w = wood("shelf", "#D9B98E", "#B88E60")
    bbox("shelf_front", (a0, Y_F, SHELF_Z - 0.03), (FRONT_RUN_X1, Y_F + sd, SHELF_Z), shelf_w, bevel=0.006)
    _glow_only(bbox("shelf_strip", (a0 + 0.04, Y_F + sd - 0.05, SHELF_Z - 0.033), (FRONT_RUN_X1 - 0.04, Y_F + sd - 0.03, SHELF_Z - 0.029),
                    mat.emission("k_strip", (1.0, 0.78, 0.5), 14.0)))
    m_can = mat.principled("k_canister", color=C("canister"), rough=0.22, coat=0.5)
    m_lid = wood("lid", "#C79A68", "#A67A4C")
    for k, (x, r, h) in enumerate(((a0 + 0.16, 0.055, 0.17), (a0 + 0.3, 0.05, 0.14), (a0 + 0.43, 0.045, 0.12))):
        lathe(f"canister{k}", [(0.0, 0.0), (r, 0.0), (r + 0.003, 0.01), (r + 0.003, h), (0.0, h)], m_can, loc=(x, Y_F + 0.12, SHELF_Z))
        cyl(f"canister{k}_lid", r + 0.004, 0.022, (x, Y_F + 0.12, SHELF_Z + h + 0.01), m_lid)
    x = a0 + 0.62
    lathe("jar_glass", [(0.0, 0.0), (0.055, 0.0), (0.058, 0.01), (0.058, 0.19), (0.04, 0.2), (0.0, 0.2)],
          glass("jar", ior=1.45), loc=(x, Y_F + 0.12, SHELF_Z))
    lathe("jar_beans", [(0.0, 0.003), (0.052, 0.003), (0.052, 0.11), (0.0, 0.115)],
          P("beans", "beans", rough=0.5), loc=(x, Y_F + 0.12, SHELF_Z), subsurf=0)
    cyl("jar_lid", 0.045, 0.025, (x, Y_F + 0.12, SHELF_Z + 0.21), m_lid)
    # a plant at the right end of the shelf
    _plant("shelf_plant", (FRONT_RUN_X1 - 0.13, Y_F + 0.12, SHELF_Z), 0.05, 0.08, "trail", 31)
    # corner wall cabinet over the run
    _upper_cabinets("front_upper", "x", X_L + 0.001, X_L + 0.72, Y_F, +1, 2, mat.principled("k_cab_upper", color=C("cab_upper"), rough=0.45, coat=0.15), m_brass)
    # counter things: utensil crock, cutting board, dish soap
    crock = (FRONT_RUN_X1 - 0.18, Y_F + 0.14, COUNTER_H)
    lathe("crock", [(0.0, 0.0), (0.05, 0.0), (0.056, 0.02), (0.056, 0.15), (0.05, 0.155), (0.0, 0.14)], m_can, loc=crock)
    for k in range(4):
        a = k * 1.4
        top = Vector(crock) + Vector((0.03 * math.cos(a), 0.03 * math.sin(a), 0.36))
        rod(f"crock_spoon{k}", Vector(crock) + Vector((0, 0, 0.05)), top, 0.006, 0.006, wood("spoon", "#D7AE78", "#B98A55"))
        sphere(f"crock_spoon{k}_head", 0.024, tuple(top), wood("spoon", "#D7AE78", "#B98A55"), scale=(0.7, 0.35, 1.3))
    box("cutting_board", (0.32, 0.022, 0.42), (a0 + 0.35, Y_F + 0.035, COUNTER_H + 0.2), wood("board", "#D9B183", "#B9895A"), bevel=0.02, rot=(-10, 0, 0))


def _left_run():
    """Base cabinets along the left wall from the front corner to the stove, tiles, utensil rail, uppers."""
    m_cab = mat.principled("k_cab", color=C("cab"), rough=0.45, coat=0.15, coat_rough=0.3)
    m_top = mat.principled("k_counter", color=C("counter"), rough=0.3, coat=0.2)
    m_brass = mat.principled("k_brass", color=C("brass"), rough=0.28, metal=1.0)
    m_kick = P("kick", "#1E1F22", rough=0.6)
    _base_cabinets("left_base", "y", None, Y_F, STOVE_Y0, X_L, +1, 8, m_cab, m_top, m_brass, m_kick)
    # small filler between the stove and the fridge
    bbox("left_filler", (X_L, STOVE_Y1, 0.0), (X_L + COUNTER_D - 0.02, FRIDGE_Y0, COUNTER_H), m_cab)
    _tiles("tiles_left", (X_L + 0.001, Y_F, COUNTER_H), (0, 1, 0), (0, 0, 1), FRIDGE_Y0 - Y_F, TILE_Z1 - COUNTER_H,
           TILE, 0.005, 0.008, 22, tile_mat())
    _upper_cabinets("left_upper", "y", Y_F + COUNTER_D + 0.002, LEFT_UPPER_Y1, X_L, +1, 7,
                    mat.principled("k_cab_upper", color=C("cab_upper"), rough=0.45, coat=0.15), m_brass)
    # utensil rail with hanging tools
    m_steel = mat.principled("k_steel", color=C("steel"), rough=0.22, metal=1.0)
    m_wd = wood("spoon", "#D7AE78", "#B98A55")
    rx = X_L + 0.035
    rod("utensil_rail", (rx, RAIL_UT_Y0, RAIL_UT_Z), (rx, RAIL_UT_Y1, RAIL_UT_Z), 0.007, 0.007, m_brass)
    for e in (RAIL_UT_Y0 + 0.03, RAIL_UT_Y1 - 0.03):
        rod(f"utensil_rail_s{e:.2f}", (X_L, e, RAIL_UT_Z), (rx, e, RAIL_UT_Z), 0.005, 0.005, m_brass)
    tools = ["ladle", "spatula", "whisk", "spoon", "ladle", "masher", "spatula"]
    for k, t in enumerate(tools):
        y = RAIL_UT_Y0 + 0.12 + k * (RAIL_UT_Y1 - RAIL_UT_Y0 - 0.24) / (len(tools) - 1)
        top = (rx + 0.008, y, RAIL_UT_Z - 0.01)
        hand = m_wd if k % 2 else m_steel
        bot_z = RAIL_UT_Z - 0.2 - 0.04 * (k % 3)
        rod(f"tool{k}", top, (rx + 0.01, y, bot_z), 0.0055, 0.0055, hand)
        if t == "ladle":
            lathe(f"tool{k}_bowl", [(0.0, 0.0), (0.03, 0.012), (0.042, 0.035), (0.04, 0.04), (0.0, 0.03)], m_steel, loc=(rx + 0.03, y, bot_z - 0.04), rot=(0, -70, 0))
        elif t == "spatula":
            box(f"tool{k}_blade", (0.006, 0.065, 0.085), (rx + 0.01, y, bot_z - 0.04), m_steel, bevel=0.002)
        elif t == "whisk":
            for j in range(4):
                sphere(f"tool{k}_w{j}", 0.03, (rx + 0.012, y, bot_z - 0.055), m_steel, scale=(0.15 + 0.25 * (j % 2), 0.4 + 0.15 * j, 1.6), rot=(0, 0, 45 * j))
        elif t == "spoon":
            sphere(f"tool{k}_head", 0.026, (rx + 0.012, y, bot_z - 0.03), m_wd, scale=(0.4, 0.8, 1.3))
        else:
            box(f"tool{k}_head", (0.01, 0.075, 0.03), (rx + 0.012, y, bot_z - 0.02), m_steel, bevel=0.004)
    # a yellow sponge and a dish towel by the stove
    box("sponge", (0.09, 0.06, 0.03), (X_L + 0.48, STOVE_Y0 - 0.22, COUNTER_H + 0.015), mat.fabric("k_sponge", srgb("#F2C53A"), rough=0.9, scale=900.0, bump=0.5), bevel=0.008, rot=(0, 0, 18))
    box("towel", (0.012, 0.2, 0.3), (X_L + COUNTER_D + 0.012, STOVE_Y0 - 0.35, 0.68), mat.fabric("k_towel", srgb("#E7E1D2"), rough=0.9, sheen=0.3), bevel=0.005)


def _plant(name, loc, pot_r, pot_h, kind, seed):
    rng = np.random.default_rng(seed)
    m_pot = mat.principled("k_pot", color=C("pot"), rough=0.7)
    lathe(name + "_pot", [(0.0, 0.0), (pot_r * 0.75, 0.0), (pot_r, pot_h), (pot_r * 1.08, pot_h), (pot_r * 1.08, pot_h + 0.015),
                          (pot_r * 0.95, pot_h + 0.015), (0.0, pot_h * 0.85)], m_pot, loc=loc)
    bm = bmesh.new()
    top = Vector(loc) + Vector((0, 0, pot_h * 0.9))
    if kind == "bush":
        n = 22
        for i in range(n):
            a = rng.uniform(0, 2 * math.pi)
            el = rng.uniform(0.15, 1.2)
            L = rng.uniform(0.05, 0.08)
            c = top + Vector((math.cos(a) * math.cos(el) * L * 1.2, math.sin(a) * math.cos(el) * L * 1.2, math.sin(el) * L + 0.03))
            M = (_mat_from(c, a, el, (0.022, 0.006, 0.04)))
            bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0, matrix=M)
    elif kind == "rosette":
        for i in range(16):
            a = i * 2.4
            el = 0.25 + 0.06 * (i % 4)
            c = top + Vector((math.cos(a) * 0.035, math.sin(a) * 0.035, 0.02 + 0.004 * (i % 3)))
            bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0, matrix=_mat_from(c, a, el, (0.012, 0.008, 0.04)))
    elif kind == "upright":
        for i in range(9):
            a = rng.uniform(0, 2 * math.pi)
            h = rng.uniform(0.16, 0.3)
            c = top + Vector((math.cos(a) * 0.02, math.sin(a) * 0.02, h / 2))
            bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=1.0, matrix=_mat_from(c, a, 1.35 + rng.normal(0, 0.1), (0.018, 0.004, h / 2)))
    else:   # trailing
        for i in range(18):
            a = rng.uniform(0, 2 * math.pi)
            dr = rng.uniform(0.02, 0.09)
            c = top + Vector((math.cos(a) * dr, math.sin(a) * dr, 0.02 - dr * rng.uniform(0.3, 1.6)))
            bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0, matrix=_mat_from(c, a, rng.uniform(-0.6, 0.4), (0.02, 0.005, 0.028)))
    me = bpy.data.meshes.new(name + "_leaves")
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    lm = mat.principled("k_leaf" + kind, color=C("leaf") if kind != "upright" else C("leaf_dark"), rough=0.45, sss=0.15,
                        sss_radius=(0.4, 1.0, 0.3), sss_scale=0.01, coat=0.2)
    _obj(name + "_leaves", me, lm)
    cyl(name + "_soil", pot_r * 0.95, 0.004, tuple(Vector(loc) + Vector((0, 0, pot_h * 0.88))), P("soil", "soil", rough=0.9))


def _mat_from(c, yaw, pitch, scale):
    """Matrix placing a unit sphere as a leaf: centred at c, its long (z) axis tilted out along yaw by pitch."""
    from mathutils import Matrix
    R = Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(math.pi / 2 - pitch, 4, "Y")
    S = Matrix.Diagonal((*scale, 1.0))
    return Matrix.Translation(c) @ R @ S


def _radiator():
    m = mat.principled("k_radiator", color=C("radiator"), rough=0.3, coat=0.3)
    y = Y_F + 0.07
    n = 14
    for i in range(n):
        x = RAD_X0 + (RAD_X1 - RAD_X0) * (i + 0.5) / n
        bbox(f"rad_col{i}", (x - 0.03, y - 0.03, RAD_Z0), (x + 0.03, y + 0.03, RAD_Z1), m, bevel=0.025, segs=4)
    for z in (RAD_Z0 + 0.04, RAD_Z1 - 0.04):
        rod(f"rad_header{z:.2f}", (RAD_X0, y, z), (RAD_X1, y, z), 0.018, 0.018, m)
    for x in (RAD_X0 + 0.02, RAD_X1 - 0.02):
        rod(f"rad_pipe{x:.2f}", (x, y, 0.0), (x, y, RAD_Z0 + 0.04), 0.01, 0.01, m)
    cyl("rad_valve", 0.018, 0.05, (RAD_X1 + 0.03, y, RAD_Z0 + 0.04), P("valve", "#D8D5CE", rough=0.4), rot=(0, 90, 0))


def _sofa():
    m = mat.fabric("k_sofa", C("sofa"), rough=0.8, sheen=0.12, scale=700.0, bump=0.2)
    yb = Y_B
    y0 = yb - SOFA_D
    bbox("sofa_base", (SOFA_X0, y0, 0.1), (SOFA_X1, yb - 0.02, 0.42), m, bevel=0.05, segs=4)
    bbox("sofa_back", (SOFA_X0 + 0.02, yb - 0.24, 0.38), (SOFA_X1 - 0.02, yb - 0.02, 0.84), m, bevel=0.08, segs=5)
    for k, (a, b) in enumerate(((SOFA_X0, SOFA_X0 + 0.2), (SOFA_X1 - 0.2, SOFA_X1))):
        bbox(f"sofa_arm{k}", (a, y0 - 0.01, 0.1), (b, yb - 0.02, 0.64), m, bevel=0.08, segs=5)
    nseat = 2
    sw = (SOFA_X1 - SOFA_X0 - 0.4) / nseat
    for k in range(nseat):
        a = SOFA_X0 + 0.2 + k * sw
        bbox(f"sofa_seat{k}", (a + 0.005, y0 + 0.02, 0.4), (a + sw - 0.005, yb - 0.22, 0.52), m, bevel=0.05, segs=4)
        bbox(f"sofa_cush{k}", (a + 0.02, yb - 0.36, 0.5), (a + sw - 0.02, yb - 0.18, 0.86), m, bevel=0.08, segs=5, rot=(-8, 0, 0))
    for x in (SOFA_X0 + 0.08, SOFA_X1 - 0.08):
        for y in (y0 + 0.08, yb - 0.1):
            cyl(f"sofa_foot{x:.2f}{y:.2f}", 0.022, 0.1, (x, y, 0.05), wood("table", "table", "#C4A27A"), r2=0.028)
    box("sofa_throw", (0.35, 0.5, 0.12), (SOFA_X0 + 0.45, y0 + 0.35, 0.56), mat.knit("k_throw", srgb("#C9B79A"), scale=200.0), bevel=0.05, rot=(0, 0, 12))


def _curtains():
    m = mat.fabric("k_curtain", C("curtain"), rough=0.85, sheen=0.4, scale=500.0)
    rod("curtain_rod", (BWIN_X0 - 0.4, Y_B - 0.09, BWIN_Z1 + 0.14), (BWIN_X1 + 0.4, Y_B - 0.09, BWIN_Z1 + 0.14), 0.012, 0.012,
        mat.principled("k_hook", color=C("door_hw"), rough=0.35, metal=0.7))
    for nm, x0, x1 in (("l", BWIN_X0 - 0.13, BWIN_X0 + 0.04), ("r", BWIN_X1 - 0.04, BWIN_X1 + 0.16)):
        nx, nz = 40, 30
        z0, z1 = 0.02, BWIN_Z1 + 0.13
        verts, faces = [], []
        for j in range(nz + 1):
            z = z0 + (z1 - z0) * j / nz
            for i in range(nx + 1):
                t = i / nx
                x = x0 + (x1 - x0) * t
                y = Y_B - 0.12 + 0.03 * math.sin(t * 2 * math.pi * 3.5) * (0.8 + 0.2 * math.sin(z * 3))
                verts.append((x, y, z))
        for j in range(nz):
            for i in range(nx):
                a = j * (nx + 1) + i
                faces.append((a, a + 1, a + nx + 2, a + nx + 1))
        me = bpy.data.meshes.new("curtain_" + nm)
        me.from_pydata(verts, [], faces)
        me.shade_smooth()
        o = _obj("curtain_" + nm, me, m)
        so = o.modifiers.new("thick", "SOLIDIFY")
        so.thickness = 0.008


def _city(col):
    rng = np.random.default_rng(CITY_SEED)
    verts, faces, uvs, bld, mi = [], [], [], [], []

    def add_box(cx, cy, w, d, h, rot, b):
        z0, z1 = CITY_GROUND_Z, CITY_GROUND_Z + h
        ca, sa = math.cos(rot), math.sin(rot)
        loc2 = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
        pts = [(cx + ca * x - sa * y, cy + sa * x + ca * y) for x, y in loc2]
        base = len(verts)
        for (x, y) in pts:
            verts.append((x, y, z0))
        for (x, y) in pts:
            verts.append((x, y, z1))
        run = 0.0
        for i in range(4):
            j = (i + 1) % 4
            seg = math.dist(pts[i], pts[j])
            faces.append((base + i, base + j, base + j + 4, base + i + 4))
            uvs.extend([(run, 0), (run + seg, 0), (run + seg, h), (run, h)])
            run += seg
            bld.append(b)
            mi.append(0)
        faces.append((base + 4, base + 5, base + 6, base + 7))
        uvs.extend([(0, 0)] * 4)
        bld.append(b)
        mi.append(1)

    for i in range(CITY_N):
        a = rng.uniform(0, 2 * math.pi)
        r = CITY_R[0] + (CITY_R[1] - CITY_R[0]) * rng.random() ** 1.4
        w, d = rng.uniform(12, 30), rng.uniform(12, 30)
        h = rng.uniform(12, 34) + (rng.random() ** 3) * 70 + (r / CITY_R[1]) * rng.uniform(0, 30)
        add_box(r * math.cos(a), r * math.sin(a), w, d, h, rng.choice([0.0, math.pi / 2]) + rng.normal(0, 0.15), float(rng.random()))
    # nearer blocks straight across from each window so the views fill with lit windows
    for (cx, cy, w, d, h) in ((-10, -95, 24, 16, 38), (26, -110, 20, 18, 52), (-44, -120, 22, 20, 34), (10, -150, 28, 20, 75),
                              (30, 100, 20, 16, 40), (64, 115, 24, 18, 34), (-8, 130, 22, 20, 58), (95, 150, 26, 22, 70)):
        add_box(cx, cy, w, d, h, rng.normal(0, 0.08), float(rng.random()))
    me = bpy.data.meshes.new("city")
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new(name="UVMap")
    uvl.data.foreach_set("uv", np.asarray(uvs, np.float32).ravel())
    at = me.attributes.new("bld", "FLOAT", "FACE")
    at.data.foreach_set("value", np.asarray(bld, np.float32))
    me.polygons.foreach_set("material_index", np.asarray(mi, np.int32))
    me.update()
    o = bpy.data.objects.new("city", me)
    col.objects.link(o)
    me.materials.append(city_mat())
    me.materials.append(P("city_roof", "city_roof", rough=0.8))
    g = bpy.data.objects.new("city_ground", _box_mesh((600, 600, 1), "city_ground"))
    col.objects.link(g)
    g.location = (0, 0, CITY_GROUND_Z - 0.5)
    g.data.materials.append(P("city_ground", "city_ground", rough=0.9))
    return o


# ====================================================================================== build

def build(col=None):
    """Build the whole set into `col` (default: a new 'kitchen' collection). Returns the anchors dict."""
    global _COL
    col = col or scene.collection("kitchen")
    _COL = col
    sky_world()

    # ---------------- shell
    m_wall = painted("wall", "wall")
    m_ceil = painted("ceiling", "ceiling", rough=0.9)
    _wall("wall_left", "x", X_L, Y_F - WALL_T, Y_B + WALL_T, [], m_wall, -1)
    _wall("wall_right", "x", X_R, Y_F - WALL_T, Y_B + WALL_T, [], m_wall, +1)
    _wall("wall_back", "y", Y_B, X_L, X_R, [(DOOR_X0, DOOR_X1, 0.0, DOOR_H), (BWIN_X0, BWIN_X1, BWIN_Z0, BWIN_Z1)], m_wall, +1)
    _wall("wall_front", "y", Y_F, X_L, X_R, [(FWIN_X0, FWIN_X1, FWIN_Z0, FWIN_Z1)], m_wall, -1)
    bbox("ceiling", (X_L - WALL_T, Y_F - WALL_T, CEIL), (X_R + WALL_T, Y_B + WALL_T, CEIL + 0.1), m_ceil)
    bbox("subfloor", (X_L - WALL_T, Y_F - WALL_T, -0.1), (X_R + WALL_T, Y_B + WALL_T, 0.0), P("floor_gap", "floor_gap", rough=0.9))
    _herringbone("floor", X_L, X_R, Y_F, Y_B, FLOOR_PLANK_L, FLOOR_PLANK_W, 0.004, 0.012, 1, floor_mat())
    m_sk = P("skirting", "skirting", rough=0.5)
    bbox("skirt_back_a", (X_L, Y_B - 0.014, 0), (DOOR_X0 - 0.07, Y_B, SKIRT_H), m_sk, bevel=0.003)
    bbox("skirt_back_b", (DOOR_X1 + 0.07, Y_B - 0.014, 0), (X_R, Y_B, SKIRT_H), m_sk, bevel=0.003)
    bbox("skirt_right", (X_R - 0.014, Y_F, 0), (X_R, Y_B, SKIRT_H), m_sk, bevel=0.003)
    bbox("skirt_front", (FRONT_RUN_X1, Y_F, 0), (X_R, Y_F + 0.014, SKIRT_H), m_sk, bevel=0.003)

    # ---------------- door + hall
    hinge = _door()
    _hallway()

    # ---------------- kitchen
    _fridge()
    _stove()
    kettle_pos = (X_L + 0.43, STOVE_Y0 + 0.46, 0.946)
    _kettle(kettle_pos)
    _left_run()
    _front_run()

    # ---------------- windows
    _window("bwin", "y", Y_B, BWIN_X0, BWIN_X1, BWIN_Z0, BWIN_Z1, -1, P("win_frame_back", "win_frame_back", rough=0.45), 2, 2, row_split=0.68)
    bbox("bwin_sill", (BWIN_X0 - 0.05, Y_B - 0.06, BWIN_Z0 - 0.03), (BWIN_X1 + 0.05, Y_B + WALL_T * 0.5, BWIN_Z0), P("sill", "sill", rough=0.5), bevel=0.006)
    _curtains()
    _sofa()
    _window("fwin", "y", Y_F, FWIN_X0, FWIN_X1, FWIN_Z0, FWIN_Z1, +1, P("win_frame", "win_frame", rough=0.4), 2, 2, frame_w=0.07, mull_w=0.06, row_split=0.7)
    bbox("fwin_sill", (FWIN_X0 - 0.06, Y_F - WALL_T * 0.5, FWIN_Z0 - 0.035), (FWIN_X1 + 0.06, Y_F + 0.2, FWIN_Z0), P("sill", "sill", rough=0.5), bevel=0.008)
    _radiator()
    sill_z = FWIN_Z0
    _plant("plant_a", (FWIN_X0 + 0.25, Y_F + 0.1, sill_z), 0.075, 0.12, "bush", 41)
    _plant("plant_b", (FWIN_X0 + 0.62, Y_F + 0.1, sill_z), 0.07, 0.13, "upright", 42)
    _plant("plant_c", (FWIN_X0 + 0.92, Y_F + 0.11, sill_z), 0.05, 0.08, "rosette", 43)
    _plant("plant_d", (FWIN_X1 - 0.3, Y_F + 0.1, sill_z), 0.065, 0.11, "bush", 44)

    # ---------------- coat wall + sconce
    _coat_wall()
    m_brass = mat.principled("k_brass", color=C("brass"), rough=0.28, metal=1.0)
    sx, sy, sz = SCONCE_POS
    cyl("sconce_plate", 0.05, 0.02, (sx, Y_B - 0.01, sz), m_brass, rot=(90, 0, 0))
    rod("sconce_arm", (sx, Y_B - 0.02, sz), (sx, sy + 0.04, sz), 0.01, 0.01, m_brass)
    g = sphere("sconce_globe", 0.075, SCONCE_POS, mat.principled("k_globe", color=(1.0, 0.92, 0.8), rough=0.3,
                                                                   emit=(1.0, 0.8, 0.55), emit_strength=6.0))
    _glow_only(g)
    # the warm wash a frosted globe throws on the wall right around it (glow only, the light is L_sconce)
    halo = card("sconce_wash", (sx, Y_B - 0.004, sz), (1, 0, 0), (0, 0, 1), SCONCE_WASH_R * 2, SCONCE_WASH_R * 2, _wash_mat())
    _glow_only(halo)

    # ---------------- table, chairs, rug, the things on the table
    tx, ty = TABLE_C
    m_tab = wood("table", "table", "#D6B78E", rough=0.42, coat=0.25)
    box("table_top", (TABLE_W, TABLE_D, 0.04), (tx, ty, TABLE_H - 0.02), m_tab, bevel=0.014, segs=4)
    for sx_ in (-1, 1):
        box(f"table_apron_x{sx_}", (TABLE_W - 0.14, 0.022, 0.08), (tx, ty + sx_ * (TABLE_D / 2 - 0.06), TABLE_H - 0.08), m_tab, bevel=0.004)
        box(f"table_apron_y{sx_}", (0.022, TABLE_D - 0.14, 0.08), (tx + sx_ * (TABLE_W / 2 - 0.06), ty, TABLE_H - 0.08), m_tab, bevel=0.004)
        for sy_ in (-1, 1):
            lx, ly = tx + sx_ * (TABLE_W / 2 - 0.06), ty + sy_ * (TABLE_D / 2 - 0.06)
            rod(f"table_leg{sx_}{sy_}", (lx, ly, 0.0), (lx, ly, TABLE_H - 0.04), 0.022, 0.03, m_tab)
    m_ch = wood("chair", "chair", "#BF9564", rough=0.45, coat=0.15)
    for nm, (cx, cy, fx, fy) in CHAIRS.items():
        _chair(nm, cx, cy, fx, fy, m_ch)
    if RUG:
        box("rug", (2.1, 1.6, 0.012), (tx, ty, 0.018), mat.fabric("k_rug", C("rug"), rough=0.95, sheen=0.5, scale=900.0, bump=0.4), bevel=0.005)
    top = TABLE_H
    _mug((MUG_POS[0], MUG_POS[1], top), rotz=200)
    _water_glass((GLASS_POS[0], GLASS_POS[1], top))
    _letter((PAGE2_POS[0], PAGE2_POS[1], top), PAGE2_ROT, title=False, name="page2")
    _letter((LETTER_POS[0], LETTER_POS[1], top + 0.0008), LETTER_ROT, title=True, name="letter")
    _pen((PEN_POS[0], PEN_POS[1], top + 0.0012), PEN_ROT)
    _pendant(PENDANT_XY, PENDANT_BULB_Z)

    # ---------------- the city outside
    city_col = bpy.data.collections.new("kitchen_city")
    col.children.link(city_col)
    _city(city_col)

    def seat(cx, cy, fx, fy):
        return dict(pos=(cx, cy, SEAT_H), facing=(fx, fy, 0.0), yaw_deg=round(math.degrees(math.atan2(fy, fx)) - 90, 1))
    anchors = dict(
        table_top=(tx, ty, TABLE_H),
        table_size=(TABLE_W, TABLE_D),
        felix_seat=seat(*CHAIRS["chair_felix"]),
        felix_seat_end=seat(*CHAIRS["chair_end"]),
        june_seat=seat(*CHAIRS["chair_june"]),
        far_seat=seat(*CHAIRS["chair_far"]),
        door=dict(threshold=((DOOR_X0 + DOOR_X1) / 2, Y_B, 0.0), hinge=tuple(hinge.location), hinge_object="door_hinge",
                  open_deg=DOOR_OPEN_DEG, width=DOOR_X1 - DOOR_X0, height=DOOR_H, faces=(0.0, -1.0, 0.0),
                  hall_spot=((DOOR_X0 + DOOR_X1) / 2 + 0.15, Y_B + 0.55, 0.0)),
        stove=(X_L + COUNTER_D / 2, (STOVE_Y0 + STOVE_Y1) / 2, 0.915),
        kettle=kettle_pos,
        fridge=dict(front_center=(X_L + FRIDGE_D, (FRIDGE_Y0 + FRIDGE_Y1) / 2, FRIDGE_H / 2), faces=(1.0, 0.0, 0.0), height=FRIDGE_H),
        window=dict(center=((FWIN_X0 + FWIN_X1) / 2, Y_F, (FWIN_Z0 + FWIN_Z1) / 2), size=(FWIN_X1 - FWIN_X0, FWIN_Z1 - FWIN_Z0), faces=(0.0, 1.0, 0.0)),
        window_back=dict(center=((BWIN_X0 + BWIN_X1) / 2, Y_B, (BWIN_Z0 + BWIN_Z1) / 2), size=(BWIN_X1 - BWIN_X0, BWIN_Z1 - BWIN_Z0), faces=(0.0, -1.0, 0.0)),
        pendant=(PENDANT_XY[0], PENDANT_XY[1], PENDANT_BULB_Z),
        sconce=SCONCE_POS,
        mug=(MUG_POS[0], MUG_POS[1], TABLE_H),
        glass=(GLASS_POS[0], GLASS_POS[1], TABLE_H),
        letter=dict(pos=(LETTER_POS[0], LETTER_POS[1], TABLE_H + 0.0008), rot_deg=LETTER_ROT, size=(0.21, 0.297)),
        pen=dict(pos=(PEN_POS[0], PEN_POS[1], TABLE_H + 0.005), rot_deg=PEN_ROT),
        undershelf=((X_L + COUNTER_D + FRONT_RUN_X1) / 2, Y_F + 0.21, SHELF_Z - 0.035),
        undershelf_len=FRONT_RUN_X1 - (X_L + COUNTER_D) - 0.08,
        hood_light=(X_L + 0.435, (STOVE_Y0 + STOVE_Y1) / 2, HOOD_Z0 - 0.01),
        hall=((HALL_X0 + HALL_X1) / 2, Y_B + WALL_T + HALL_LEN * 0.55, 2.4),
        coat_hooks=dict(x=(0.44, 0.81, 1.02, 1.23), y=Y_B - 0.06, z=RAIL_Z),
        bench=((BENCH_X0 + BENCH_X1) / 2, Y_B - BENCH_D / 2, BENCH_H),
        room=dict(x=(X_L, X_R), y=(Y_F, Y_B), ceiling=CEIL),
    )
    return anchors


# ====================================================================================== lights

def light_rig(a):
    """The practical lights and the fill. Returns the light objects (in a 'kitchen_lights' collection)."""
    col = bpy.data.collections.get("kitchen_lights") or bpy.data.collections.new("kitchen_lights")
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    L = []
    px, py, pz = a["pendant"]
    # pendant: the bulb (the shade mesh cuts the cone), plus a soft disc under the shade that fills the pool
    L.append(scene.point_light("L_pendant", (px, py, pz), PENDANT_W, radius=0.04, color=WARM))
    L.append(scene.spot_light("L_pendant_pool", (px, py, pz - 0.01), (px, py, 0.0), PENDANT_SPOT_W, angle=PENDANT_SPOT_DEG,
                              blend=0.65, radius=0.05, color=WARM))
    if PENDANT_FILL_W > 0:
        L.append(scene.area_light("L_pendant_fill", (px, py, pz - 0.06), (px, py, 0.0), PENDANT_FILL_W, size=0.36, color=WARM, spread=110))
    sx_, sy_, sz_ = a["sconce"]
    L.append(scene.point_light("L_sconce", (sx_, sy_ + 0.03, sz_), SCONCE_W, radius=0.035, color=WARM_SOFT))
    ux, uy, uz = a["undershelf"]
    L.append(scene.area_light("L_undershelf", (ux, uy, uz), (ux, uy + 0.05, 0.0), UNDERSHELF_W, size=a["undershelf_len"], size_y=0.04, color=WARM,
                              spread=UNDERSHELF_SPREAD))
    hx, hy, hz = a["hood_light"]
    L.append(scene.area_light("L_hood", (hx, hy, hz), (hx, hy, 0.0), HOOD_W, size=0.05, size_y=0.48, color=WARM, spread=75))
    # city glow: an area light filling each window opening, aimed into the room
    wc, (ww, wh) = a["window"]["center"], a["window"]["size"]
    L.append(scene.area_light("L_window_front", (wc[0], wc[1] - 0.05, wc[2]), (wc[0], wc[1] + 3.0, wc[2] - 0.6), FWIN_W, size=ww, size_y=wh, color=COOL))
    bc, (bw, bh) = a["window_back"]["center"], a["window_back"]["size"]
    L.append(scene.area_light("L_window_back", (bc[0], bc[1] + 0.06, bc[2]), (bc[0] - 0.6, bc[1] - 3.0, bc[2] - 0.7), BWIN_W, size=bw, size_y=bh, color=COOL))
    hx, hy, hz = a["hall"]
    L.append(scene.area_light("L_hall", (hx, hy, hz), (hx, hy, 0.0), HALL_W, size=0.7, size_y=0.9, color=HALL_COL))
    # fill: cool sky bounce from the ceiling, a little warm bounce off the table
    rx, ry = a["room"]["x"], a["room"]["y"]
    fx, fy = FILL_XY
    L.append(scene.area_light("L_fill", (fx, fy, CEIL - 0.05), (fx, fy, 0.0), FILL_W, size=2.4, size_y=3.0, color=FILL_COL))
    tx, ty, tz = a["table_top"]
    L.append(scene.area_light("L_table_bounce", (tx, ty, tz + 0.02), (tx, ty, tz + 2.0), FILL_WARM_W, size=1.0, size_y=0.7, color=WARM_SOFT))
    for o in L:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
        o.visible_camera = False
        o.data.energy *= LIGHT_GAIN
        if o.name in ("L_fill", "L_table_bounce", "L_pendant_fill"):
            o.visible_glossy = False
    return L
