"""Lookdev turnaround for a character's head: front, three-quarter and profile in one strip,
next to the reference crop, for side-by-side review.

    bash blender/run.sh blender/characters/lookdev.py -- --who june [--samples 64] [--views front,3q,side]
Writes out/blender/lookdev/<who>_<view>.png and <who>_strip.png.
"""
import os, sys, time, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import importlib
import bpy
from mathutils import Vector
from lib import scene as SC

a = SC.args()
who = a.get("who", "june")
samples = int(a.get("samples", 64))
views = a.get("views", "front,3q,side").split(",")
out = os.path.join(SC.ROOT, "out/blender/lookdev")

SC.reset()
SC.render_setup(width=720, height=720, samples=samples, motion_blur=False, exposure=float(a.get("exposure", -1.6)))
SC.world((0.18, 0.17, 0.17), 0.6)
t0 = time.time()
mod = importlib.import_module(f"characters.{who}")
parts = mod.build()
print(f"BUILD {time.time() - t0:.1f}s")
# warm key from front-left, cool rim from behind-right, soft fill
SC.area_light("key", (-0.5, -0.8, 0.45), (0, 0, 0), 60, size=0.6, color=(1.0, 0.86, 0.72))
SC.area_light("rim", (0.5, 0.6, 0.3), (0, 0, 0), 40, size=0.4, color=(0.6, 0.75, 1.0))
SC.area_light("fill", (0.7, -0.6, -0.1), (0, 0, 0), 12, size=1.0, color=(0.9, 0.9, 1.0))
target = (0, -0.02, -0.005)
cams = {
    "front": ((0, -0.62, 0.0), 85),
    "3q": ((-0.40, -0.47, 0.03), 85),
    "side": ((-0.62, -0.02, 0.0), 85),
    "bust": ((-0.25, -1.05, -0.06), 60),
}
paths = []
for v in views:
    loc, lens = cams[v]
    cam = SC.camera(f"cam_{v}", loc=loc, target=(0, 0, -0.13) if v == "bust" else target, lens=lens)
    t1 = time.time()
    paths.append(SC.render_still(os.path.join(out, f"{who}_{v}.png")))
    print(f"RENDER {v} {time.time() - t1:.1f}s")
print("PATHS", " ".join(paths))
