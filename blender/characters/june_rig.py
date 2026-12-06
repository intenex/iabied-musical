"""June's face and body rig, built in code on top of june.build().

    parts = june.build(col)
    rig = june_rig.rig(parts, col)        # -> Rig: armature, controls, keyframe helpers
    rig.root.location = ...               # place her in the set (she faces -Y in her own space)

Controls (all keyable through the Rig helpers):
  head: pitch / yaw / roll (degrees, shared 40 % neck, 60 % head)
  jaw: 0 closed .. 1 fully open (JAW_MAX_DEG)
  shape keys on the head: wide, round, smile, frown, brow_worry, brow_down, brow_up (brows follow)
  blink: 0 open .. 1 shut (lid pivots, BLINK_DEG)
  gaze: an empty the eyes track (rig.gaze), placed in the world
Every number that shapes a pose is named at the top.
"""
import math
import numpy as np
import bpy
from mathutils import Matrix, Vector, Euler, Quaternion

from lib import sdf as S, mat as M
from characters import june

JAW_MAX_DEG = 14.0
BLINK_DEG = 58.0
NECK_SHARE = 0.4
BONES = {  # name: (head, tail, parent)
    "root": ((0, 0.03, -0.46), (0, 0.03, -0.32), None),
    "chest": ((0, 0.03, -0.32), (0, 0.026, -0.165), "root"),
    "neck": ((0, 0.024, -0.165), (0, 0.016, -0.088), "chest"),
    "head": ((0, 0.016, -0.088), (0, 0.010, 0.100), "neck"),
    "jaw": ((0, 0.008, -0.031), (0, -0.062, -0.072), "head"),
}
MOUTH_CORNER = (0.0162, -0.0790, None)   # z comes from the slit
SHAPES = dict(  # displacement amplitudes (metres)
    wide=0.0034, round=0.30, round_push=0.0040, smile=0.0030, frown=0.0026,
    brow_worry=0.0036, brow_down=0.0022, brow_up=0.0032,
)


def _smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ weights and shapes

def head_weights(V):
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    head = _smooth(z, -0.125, -0.072)
    chest = 1.0 - _smooth(z, -0.205, -0.150)
    neck = np.clip(1.0 - head - chest, 0, 1)
    slit_z = june.P["slit"][0][2]
    ax = np.abs(x)
    tw = 0.0018 + 0.012 * np.clip((ax - 0.010) / 0.012, 0, 1)
    w = np.clip(0.5 - (z - slit_z) / tw, 0, 1)
    w *= np.clip((-y - 0.010) / 0.035, 0, 1)
    w *= np.clip(1.0 - (ax - 0.035) / 0.030, 0, 1)
    w *= np.clip((z + 0.115) / 0.035, 0, 1)
    jaw = w * head
    return dict(head=head - jaw, jaw=jaw, neck=neck, chest=chest)


def _corner_falloff(V, sigma=0.010):
    slit_z = june.P["slit"][0][2]
    cx, cy = MOUTH_CORNER[0], MOUTH_CORNER[1]
    out = []
    for s in (1, -1):
        c = np.array([s * cx, cy, slit_z], np.float32)
        out.append(np.exp(-((V - c) ** 2).sum(1) / (2 * sigma ** 2)))
    return out[0] + out[1]


def mouth_shapes(V):
    """Shape-key offsets for the head mesh (rest verts V) -> {name: (n,3)}."""
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    sx = np.sign(x)
    g = _corner_falloff(V)
    slit_z = june.P["slit"][0][2]
    A = SHAPES
    D = {}
    d = np.zeros_like(V); d[:, 0] = A["wide"] * sx * g; d[:, 1] = 0.0015 * g; d[:, 2] = 0.0006 * g
    D["wide"] = d
    lips = np.exp(-(x / 0.020) ** 2 - ((z - slit_z) / 0.012) ** 2) * (y < -0.060)
    d = np.zeros_like(V); d[:, 0] = -A["round"] * x * lips; d[:, 1] = -A["round_push"] * lips
    D["round"] = d
    cheek = np.exp(-((np.abs(x) - 0.040) ** 2 + (y + 0.060) ** 2 + (z + 0.025) ** 2) / (2 * 0.016 ** 2))
    d = np.zeros_like(V); d[:, 0] = 0.002 * sx * g; d[:, 1] = 0.0015 * g; d[:, 2] = A["smile"] * g + 0.0015 * cheek
    D["smile"] = d
    d = np.zeros_like(V); d[:, 2] = -A["frown"] * g
    D["frown"] = d
    D.update(brow_shapes(V))
    return D


def brow_shapes(V):
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    front = np.clip((-y - 0.035) / 0.02, 0, 1)
    inner = np.exp(-((np.abs(x) - 0.014) ** 2) / (2 * 0.011 ** 2) - ((z - 0.025) ** 2) / (2 * 0.012 ** 2)) * front
    whole = np.exp(-((np.abs(x) - 0.030) ** 2) / (2 * 0.020 ** 2) - ((z - 0.026) ** 2) / (2 * 0.012 ** 2)) * front
    A = SHAPES
    D = {}
    d = np.zeros_like(V); d[:, 2] = A["brow_worry"] * inner; d[:, 0] = -0.0008 * np.sign(x) * inner
    D["brow_worry"] = d
    d = np.zeros_like(V); d[:, 2] = -A["brow_down"] * inner; d[:, 0] = -0.0018 * np.sign(x) * inner
    D["brow_down"] = d
    d = np.zeros_like(V); d[:, 2] = A["brow_up"] * whole
    D["brow_up"] = d
    return D


def _add_shape_keys(obj, offsets):
    me = obj.data
    n = len(me.vertices)
    if not me.shape_keys:
        obj.shape_key_add(name="Basis", from_mix=False)
    co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    for name, d in offsets.items():
        k = obj.shape_key_add(name=name, from_mix=False)
        k.data.foreach_set("co", (co + d).astype(np.float32).ravel())
        k.slider_min, k.slider_max = -1.0, 1.5


def _verts(obj):
    me = obj.data
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", V)
    return V.reshape(-1, 3)


# ------------------------------------------------------------------ teeth and tongue

def teeth(col):
    slit_z = june.P["slit"][0][2]
    c = (0.0, -0.0615, 0.0)
    def row(z0, z1, r, name):
        cyl = lambda Pt: np.sqrt((Pt[..., 0] - c[0]) ** 2 + (Pt[..., 1] - c[1]) ** 2)
        f = lambda Pt: np.maximum.reduce([np.abs(cyl(Pt) - r) - 0.0016, np.abs(Pt[..., 2] - (z0 + z1) / 2) - (z1 - z0) / 2,
                                          Pt[..., 1] - (c[1] + 0.004)])
        f2 = lambda Pt: f(Pt) - 0.0006
        o = S.to_mesh(f2, ((-0.03, -0.09, z0 - 0.004), (0.03, -0.04, z1 + 0.004)), 0.0004, name, 2, col)
        M.assign(o, M.principled("june_teeth", color=june.COL["teeth"], rough=0.25, sss=0.2, sss_scale=0.002, spec=0.5))
        return o
    up = row(slit_z + 0.0008, slit_z + 0.0068, 0.0182, "june_teeth_up")
    lo = row(slit_z - 0.0068, slit_z - 0.0010, 0.0168, "june_teeth_lo")
    tg = S.to_mesh(S.ellipsoid((0, -0.064, slit_z - 0.0075), (0.0118, 0.016, 0.0048)),
                   ((-0.02, -0.085, slit_z - 0.016), (0.02, -0.04, slit_z)), 0.0005, "june_tongue", 2, col)
    M.assign(tg, M.principled("june_tongue", color=june.COL["tongue"], rough=0.35, sss=0.3, sss_scale=0.003))
    return up, lo, tg


# ------------------------------------------------------------------ the rig

class Rig:
    def __init__(self, arm, root, gaze, head_obj, brows, lids):
        self.arm, self.root, self.gaze, self.head_obj, self.brows, self.lids = arm, root, gaze, head_obj, brows, lids

    def _set_rot(self, bone, R_arm, frame):
        pb = self.arm.pose.bones[bone]
        M3 = self.arm.data.bones[bone].matrix_local.to_3x3()
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (M3.inverted() @ R_arm @ M3).to_quaternion()
        pb.keyframe_insert("rotation_quaternion", frame=frame)

    def head(self, frame, pitch=0.0, yaw=0.0, roll=0.0):
        """pitch + nods down, yaw + turns to June's left, roll + tilts toward her left shoulder (degrees)."""
        for bone, share in (("neck", NECK_SHARE), ("head", 1 - NECK_SHARE)):
            R = Euler((math.radians(pitch * share), math.radians(roll * share), math.radians(yaw * share)), "YXZ").to_matrix()
            self._set_rot(bone, R, frame)

    def jaw(self, frame, amount):
        self._set_rot("jaw", Matrix.Rotation(math.radians(JAW_MAX_DEG * amount), 3, "X"), frame)

    def shape(self, frame, name, value):
        for o in (self.head_obj, self.brows):
            kb = o.data.shape_keys.key_blocks.get(name) if o.data.shape_keys else None
            if kb:
                kb.value = value
                kb.keyframe_insert("value", frame=frame)

    def blink(self, frame, amount):
        for lp in self.lids:
            lp.rotation_euler = (math.radians(BLINK_DEG * amount), 0, 0)
            lp.keyframe_insert("rotation_euler", frame=frame)


def _bone_world(arm, name):
    b = arm.data.bones[name]
    return arm.matrix_world @ b.matrix_local @ Matrix.Translation((0, b.length, 0))


def _parent_to_bone(obj, arm, bone):
    mw = obj.matrix_world.copy()
    obj.parent = arm; obj.parent_type = "BONE"; obj.parent_bone = bone
    obj.matrix_parent_inverse = _bone_world(arm, bone).inverted() @ mw @ obj.matrix_basis.inverted()


def rig(parts, col):
    view = bpy.context.view_layer
    root = bpy.data.objects.new("june_root", None); col.objects.link(root)
    ad = bpy.data.armatures.new("june_rig"); arm = bpy.data.objects.new("june_rig", ad); col.objects.link(arm)
    arm.parent = root
    view.update()
    view.objects.active = arm
    for o in view.objects:
        o.select_set(o is arm)
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (h, t, par) in BONES.items():
        eb = ad.edit_bones.new(name); eb.head = h; eb.tail = t; eb.roll = 0.0
        if par:
            eb.parent = ad.edit_bones[par]
        eb.use_deform = True
    bpy.ops.object.mode_set(mode="OBJECT")
    view.update()
    head = parts["head"]
    # skin weights
    V = _verts(head)
    W = head_weights(V)
    for name, w in W.items():
        vg = head.vertex_groups.new(name=name)
        q = np.round(w, 3)
        for val in np.unique(q[q > 0.001]):          # one call per distinct weight, not per vertex
            vg.add(np.nonzero(q == val)[0].tolist(), float(val), "REPLACE")
    # shape keys (before the armature so they deform the rest shape)
    _add_shape_keys(head, mouth_shapes(V))
    _add_shape_keys(parts["brows"], brow_shapes(_verts(parts["brows"])))
    mod = head.modifiers.new("rig", "ARMATURE"); mod.object = arm
    head.modifiers.move(len(head.modifiers) - 1, 0)
    head.parent = arm
    # everything that rides on the skull or the jaw
    up, lo, tg = teeth(col)
    for o in [parts["hair"], parts["brows"], up] + [e for e in parts["eyes"] if e.parent is head]:
        _parent_to_bone(o, arm, "head")
    for o in (lo, tg):
        _parent_to_bone(o, arm, "jaw")
    for k in ("tee", "cardigan"):
        if k in parts:
            _parent_to_bone(parts[k], arm, "chest")
    # gaze: eye pivots track an empty
    gaze = bpy.data.objects.new("june_gaze", None); col.objects.link(gaze)
    gaze.location = (0, -1.0, 0)
    lids = []
    for e in parts["eyes"]:
        if e.name.startswith("june_eye_"):
            c = e.constraints.new("DAMPED_TRACK"); c.target = gaze; c.track_axis = "TRACK_NEGATIVE_Y"
        if e.name.startswith("june_lidpivot_"):
            lids.append(e)
    return Rig(arm, root, gaze, head, parts["brows"], lids)
