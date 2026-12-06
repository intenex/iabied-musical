"""June's medium close-up in the night kitchen, built and animated entirely in code.

It remakes the reference cut (~/Downloads/scene01-anim-full-phone.mp4) from 72.03 s to 77.30 s, where
June says "One in ten. One in five. Then they go back to their desks." The audio is the cut's own; the
lip-sync comes from the word times (Whisper, in WORDS) split into visemes.

    bash blender/run.sh blender/shots/june_mcu.py -- --still 40 [--samples 48]    # one frame, for review
    bash blender/run.sh blender/shots/june_mcu.py -- --frames 1-127 [--samples 64] # the shot, as PNG frames
    bash blender/shots/finish.sh june_mcu 72.033 5.267                             # mp4 with audio + side-by-side
Frames go to out/blender/shots/june_mcu/ (out/ is gitignored).
"""
import math
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

from lib import scene as SC  # noqa: E402
from sets import kitchen  # noqa: E402
from characters import june, june_rig  # noqa: E402

# ------------------------------------------------------------------ timing
SHOT = "june_mcu"
REF_IN, REF_OUT = 72.033, 77.300          # seconds in the reference cut
FPS = 24
N_FRAMES = 127
LEAD = 0.04                               # mouth shapes lead the sound slightly (s)

# word, start, end (seconds in the cut), phonemes as (viseme, weight)
WORDS = [
    ("One", 72.10, 72.32, [("U", 1), ("A", 1.4), ("N", 0.8)]),
    ("in", 72.32, 72.50, [("E", 1), ("N", 1)]),
    ("ten", 72.50, 73.02, [("T", 0.6), ("E", 1.4), ("N", 0.8)]),
    ("One", 73.50, 73.60, [("U", 1), ("A", 1.4), ("N", 0.8)]),
    ("in", 73.60, 73.76, [("E", 1), ("N", 1)]),
    ("five", 73.76, 74.44, [("F", 0.8), ("A", 1.4), ("E", 0.6), ("F", 0.8)]),
    ("Then", 74.92, 75.14, [("TH", 0.7), ("E", 1.3), ("N", 0.8)]),
    ("they", 75.14, 75.28, [("TH", 0.6), ("E", 1.4)]),
    ("go", 75.28, 75.44, [("K", 0.6), ("O", 1.4)]),
    ("back", 75.44, 75.74, [("M", 0.7), ("A", 1.4), ("K", 0.7)]),
    ("to", 75.74, 75.90, [("T", 0.6), ("U", 1.4)]),
    ("their", 75.90, 76.06, [("TH", 0.6), ("E", 1.0), ("R", 0.8)]),
    ("desks", 76.06, 76.94, [("T", 0.5), ("E", 1.3), ("S", 0.8), ("K", 0.5), ("S", 0.9)]),
]
# viseme: (jaw 0..1, wide, round)
VISEMES = {
    "REST": (0.04, 0.0, 0.0), "A": (0.80, 0.25, 0.0), "E": (0.42, 0.65, 0.0), "O": (0.58, 0.0, 0.75),
    "U": (0.18, 0.0, 1.0), "M": (0.0, 0.0, 0.15), "F": (0.10, 0.25, 0.0), "TH": (0.22, 0.3, 0.0),
    "T": (0.24, 0.35, 0.0), "N": (0.20, 0.3, 0.0), "K": (0.28, 0.2, 0.0), "S": (0.10, 0.55, 0.0),
    "R": (0.28, 0.0, 0.45),
}
JAW_SCALE = 0.9                           # she is tense: a little less open than full

# acting: (time s, value) curves, keyed as given
HEAD = [  # time, pitch, yaw, roll (degrees): small nods on the stressed words, a bitter shake at the end
    (72.03, 1.0, -2.0, 3.5), (72.55, 3.5, -1.0, 4.0), (73.05, 0.5, -2.5, 3.0), (73.55, 1.0, -1.5, 3.0),
    (73.95, 4.0, -0.5, 4.5), (74.50, 1.5, -3.0, 3.0), (74.95, -0.5, -4.5, 2.0), (75.45, 1.5, 1.5, 3.0),
    (75.95, 0.5, -2.0, 4.0), (76.45, 2.5, 2.5, 4.5), (77.30, 1.0, 0.5, 4.0),
]
BROWS = [  # time, worry, down
    (72.03, 0.65, 0.0), (72.6, 0.8, 0.0), (73.9, 1.0, 0.0), (74.6, 0.7, 0.2), (75.6, 0.5, 0.45),
    (76.5, 0.55, 0.5), (77.3, 0.6, 0.35),
]
FROWN = [(72.03, 0.35), (74.5, 0.45), (76.9, 0.55), (77.3, 0.5)]
BLINKS = [73.18, 74.62, 76.98]             # blink starts (s)
GAZE_SHIFTS = [  # time, offset from Felix's eyes (metres, world): a glance down while she thinks
    (72.03, (0, 0, 0)), (74.45, (0, -0.06, -0.10)), (74.85, (0, 0, 0)), (76.2, (0, 0.03, 0.0)), (77.3, (0, 0, 0)),
]

# ------------------------------------------------------------------ staging (metres, world)
EYE_Z = 1.17                              # June's eye height, seated
SEAT_FWD = 0.05                           # her head sits a little forward of the chair centre
CHEAT = (0.0, 0.95, 0.0)                  # a film cheat: slide her (and the camera) toward the stove so the
                                          # stove, kettle and fridge sit behind her as in the reference
FELIX_EYES = (1.40, 0.02, 1.24)           # where she looks (Felix at the table's end, cheated with her)
CAM_LENS, CAM_FSTOP, CAM_DIST = 85.0, 2.2, 1.70
CAM_ANGLE = 23.0                          # degrees off her facing, toward her right
CAM_HEIGHT = 0.02                         # above her eyes
CAM_AIM = (0.0, 0.0, -0.045)              # aim point relative to her eyes (world)
CAM_SHIFT = (0.07, -0.015)                  # lens shift: puts her a little left of centre, as in the reference
EXPOSURE = -1.1
ROOM_LIGHT_SCALE = 1.0                   # the kitchen's own lights, dimmed for this shot (night, she is the subject)
LOOK = "AgX - Medium High Contrast"
# character lights (on top of the kitchen's practicals): offset from her eyes in her frame
# (forward = toward Felix, left = her left, up), power W, size m, colour
CHAR_LIGHTS = {
    "key": ((0.85, 0.35, 0.45), 18.0, 0.7, (1.0, 0.80, 0.62)),
    "rim": ((-0.55, -0.55, 0.55), 20.0, 0.5, (0.55, 0.68, 1.0)),
    "fill": ((0.9, -0.5, -0.1), 2.5, 1.2, (0.95, 0.85, 0.80)),
    "hair": ((-0.35, 0.25, 0.85), 9.0, 0.5, (1.0, 0.78, 0.58)),
}


def t2f(t):
    return 1 + (t - REF_IN) * FPS


def frame_of(t):
    return round(t2f(t))


# ------------------------------------------------------------------ build

def stage():
    a = SC.args()
    SC.reset()
    sc = SC.render_setup(width=1280, height=720, samples=int(a.get("samples", 64)), fps=FPS, motion_blur=True,
                         exposure=float(a.get("exposure", EXPOSURE)), look=LOOK)
    sc.render.resolution_percentage = int(a.get("pct", 100))
    t0 = time.time()
    anchors = kitchen.build()
    kitchen.light_rig(anchors)
    print(f"[shot] kitchen {time.time() - t0:.1f}s")
    col = SC.collection("june")
    parts = june.build(col)
    r = june_rig.rig(parts, col)
    print(f"[shot] june {time.time() - t0:.1f}s")
    seat = anchors["june_seat"]
    fx, fy = seat["facing"][0], seat["facing"][1]
    yaw = math.atan2(fy, fx) + math.pi / 2
    eye = Vector((seat["pos"][0] + fx * SEAT_FWD, seat["pos"][1] + fy * SEAT_FWD, EYE_Z)) + Vector(CHEAT)
    r.root.location = eye
    r.root.rotation_euler = (0, 0, yaw)
    fwd = Vector((fx, fy, 0)); left = Vector((-fy, fx, 0)); up = Vector((0, 0, 1))
    # camera
    ang = math.radians(CAM_ANGLE)
    cdir = fwd * math.cos(ang) - left * math.sin(ang)
    cam_loc = eye + cdir * CAM_DIST + up * CAM_HEIGHT
    aim = eye + Vector(CAM_AIM)
    near_eye = eye + left * (-0.03 if CAM_ANGLE > 0 else 0.03) + fwd * 0.06
    cam = SC.camera("cam_" + SHOT, loc=tuple(cam_loc), target=tuple(aim), lens=CAM_LENS, fstop=CAM_FSTOP,
                    focus=tuple(near_eye))
    cam.data.shift_x, cam.data.shift_y = CAM_SHIFT
    # character lights
    for name, (off, power, size, colr) in CHAR_LIGHTS.items():
        loc = eye + fwd * off[0] + left * off[1] + up * off[2]
        lo = SC.area_light("C_" + name, tuple(loc), tuple(eye), power, size=size, color=colr)
        lo.light_linking.receiver_collection = col      # light June only, never the set behind her
    for o in bpy.data.objects:
        if o.type == "LIGHT" and not o.name.startswith("C_"):
            o.data.energy *= ROOM_LIGHT_SCALE
    if sc.world and sc.world.node_tree:
        for n in sc.world.node_tree.nodes:
            if n.type == "BACKGROUND":
                n.inputs[1].default_value *= ROOM_LIGHT_SCALE
    for m in bpy.data.materials:                      # glowing strips, bulbs, city windows
        if m.name.startswith("june") or not m.node_tree:
            continue
        for n in m.node_tree.nodes:
            if n.type == "EMISSION":
                n.inputs["Strength"].default_value *= ROOM_LIGHT_SCALE
            elif n.type == "BSDF_PRINCIPLED" and n.inputs["Emission Strength"].default_value > 0:
                n.inputs["Emission Strength"].default_value *= ROOM_LIGHT_SCALE
    # Felix's chair would poke into frame edge; the reference has no chair there
    for o in bpy.data.objects:
        if o.name.startswith("chair_felix"):
            o.hide_render = True
    sc.frame_start, sc.frame_end = 1, N_FRAMES
    return sc, r, eye


# ------------------------------------------------------------------ animation

def _interp(keys, t):
    if t <= keys[0][0]:
        return keys[0][1:]
    for (t0, *a), (t1, *b) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            u = (t - t0) / (t1 - t0); u = u * u * (3 - 2 * u)
            return tuple(x + (y - x) * u for x, y in zip(a, b))
    return keys[-1][1:]


def viseme_track():
    """(time, jaw, wide, round) keys from the words: each phoneme at its share of the word, rests in gaps."""
    keys = [(REF_IN, *VISEMES["REST"])]
    prev_end = REF_IN
    for _, s, e, ph in WORDS:
        if s - prev_end > 0.16:
            keys.append((prev_end + 0.06, *VISEMES["REST"]))
            keys.append((s - 0.06, *VISEMES["REST"]))
        tot = sum(w for _, w in ph); t = s
        for v, w in ph:
            dur = (e - s) * w / tot
            j, wd, rd = VISEMES[v]
            keys.append((t + dur * 0.5 - LEAD, j * JAW_SCALE, wd, rd))
            t += dur
        prev_end = e
    keys.append((prev_end + 0.08, *VISEMES["REST"]))
    keys.append((REF_OUT, *VISEMES["REST"]))
    return keys


def animate(r, eye):
    for t, j, wd, rd in viseme_track():
        f = t2f(t)
        r.jaw(f, j)
        r.shape(f, "wide", wd)
        r.shape(f, "round", rd)
    for t, p, y, ro in HEAD:
        r.head(t2f(t), p, y, ro)
    for t, w, d in BROWS:
        r.shape(t2f(t), "brow_worry", w)
        r.shape(t2f(t), "brow_down", d)
    for t, v in FROWN:
        r.shape(t2f(t), "frown", v)
    r.blink(1, 0.0)
    for t in BLINKS:
        f = t2f(t)
        r.blink(f, 0.0); r.blink(f + 2, 1.0); r.blink(f + 3, 1.0); r.blink(f + 6, 0.0)
    base = Vector(FELIX_EYES)
    for t, off in GAZE_SHIFTS:
        r.gaze.location = base + Vector(off)
        r.gaze.keyframe_insert("location", frame=t2f(t))
    # saccades read as snaps, not drifts
    if r.gaze.animation_data and r.gaze.animation_data.action:
        for fc in _fcurves(r.gaze.animation_data.action):
            for kp in fc.keyframe_points:
                kp.interpolation = "CONSTANT"


def _fcurves(action):
    if hasattr(action, "fcurves") and len(action.fcurves):
        return action.fcurves
    out = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in strip.channelbags:
                out += list(bag.fcurves)
    return out


def main():
    a = SC.args()
    sc, r, eye = stage()
    animate(r, eye)
    out = os.path.join(SC.ROOT, "out", "blender", "shots", SHOT)
    if a.get("still"):
        f = int(a["still"])
        t0 = time.time()
        p = SC.render_still(os.path.join(out, f"still_{f:04d}.png"), frame=f)
        print(f"[shot] still {f}: {time.time() - t0:.1f}s -> {p}")
        return
    f0, f1 = (int(x) for x in str(a.get("frames", f"1-{N_FRAMES}")).split("-"))
    if a.get("blend"):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f"{SHOT}.blend"))
    os.makedirs(out, exist_ok=True)
    sc.render.filepath = os.path.join(out, "f_")
    sc.frame_start, sc.frame_end = f0, f1
    t0 = time.time()
    bpy.ops.render.render(animation=True)
    print(f"[shot] frames {f0}-{f1}: {time.time() - t0:.1f}s")


main()
