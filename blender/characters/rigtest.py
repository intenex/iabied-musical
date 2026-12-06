"""Pose test for June's rig: renders a row of expressions (one frame each) for review.

    bash blender/run.sh blender/characters/rigtest.py -- [--samples 32]
Writes out/blender/lookdev/rig_<pose>.png and rig_sheet.png.
"""
import os, sys, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import bpy
from lib import scene as SC
from characters import june, june_rig

a = SC.args()
out = os.path.join(SC.ROOT, "out/blender/lookdev")
SC.reset()
SC.render_setup(width=540, height=540, samples=int(a.get("samples", 32)), motion_blur=False, exposure=-1.6)
SC.world((0.18, 0.17, 0.17), 0.6)
col = SC.collection("june")
parts = june.build(col)
r = june_rig.rig(parts, col)
SC.area_light("key", (-0.5, -0.8, 0.45), (0, 0, 0), 60, size=0.6, color=(1.0, 0.86, 0.72))
SC.area_light("rim", (0.5, 0.6, 0.3), (0, 0, 0), 40, size=0.4, color=(0.6, 0.75, 1.0))
SC.area_light("fill", (0.7, -0.6, -0.1), (0, 0, 0), 12, size=1.0, color=(0.9, 0.9, 1.0))
SC.camera("cam", loc=(-0.22, -0.62, 0.0), target=(0, -0.02, -0.02), lens=85)
r.gaze.location = (-0.3, -1.0, 0.0)

POSES = {
    "neutral": {},
    "ah": dict(jaw=1.0, wide=0.2),
    "ee": dict(jaw=0.35, wide=1.0),
    "oo": dict(jaw=0.3, round=1.0),
    "worry": dict(brow_worry=1.0, frown=0.6, jaw=0.15),
    "blink": dict(blink=1.0, brow_down=0.6),
    "turn": dict(yaw=-18, pitch=6, roll=5, smile=0.7),
}
paths = []
for i, (name, p) in enumerate(POSES.items()):
    f = i + 1
    r.head(f, p.get("pitch", 0), p.get("yaw", 0), p.get("roll", 0))
    r.jaw(f, p.get("jaw", 0))
    r.blink(f, p.get("blink", 0))
    for k in ("wide", "round", "smile", "frown", "brow_worry", "brow_down", "brow_up"):
        r.shape(f, k, p.get(k, 0.0))
for i, name in enumerate(POSES):
    paths.append(SC.render_still(os.path.join(out, f"rig_{name}.png"), frame=i + 1))
args = ["ffmpeg", "-y", "-loglevel", "error"]
for p in paths:
    args += ["-i", p]
args += ["-filter_complex", "".join(f"[{i}]" for i in range(len(paths))) + f"hstack={len(paths)}", os.path.join(out, "rig_sheet.png")]
subprocess.run(args, check=True)
print("SHEET", os.path.join(out, "rig_sheet.png"))
