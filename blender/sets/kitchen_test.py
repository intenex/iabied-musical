"""Build the kitchen set with its lights and render it from cameras that match the reference video.

    bash blender/run.sh blender/sets/kitchen_test.py -- --view wide
    bash blender/run.sh blender/sets/kitchen_test.py -- --view all --samples 96
    bash blender/run.sh blender/sets/kitchen_test.py -- --view felix,june --pct 50 --samples 32   # quick look

Views (reference = ~/Downloads/scene01-anim-full-phone.mp4 at the time given):
  wide   0.5 s  behind Felix's right shoulder: table foreground right, door centre-left, fridge left, coats, window right
  felix  16 s   from June's side across the table at Felix: the big window, radiator, sink run, lit under-shelf behind him
  june   74 s   over Felix's end of the table at June: tiled wall + utensils, stove + teal kettle, fridge with drawings
  two    84 s   the two-shot across the table toward the door, coats and window
Writes out/blender/kitchen/<view>.png (out/ is gitignored) and prints render seconds per view.
"""
import math
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from mathutils import Matrix, Vector  # noqa: E402

from lib import scene  # noqa: E402
from sets import kitchen  # noqa: E402

# loc, target, lens (mm), f-stop, focus point, yaw offset (deg, + turns the view left), roll (deg),
# hide: object-name prefixes hidden for this view (e.g. June's chair, absent from the reference wide)
# door: the front door's swing for this view in degrees (default kitchen.DOOR_OPEN_DEG; 0 = shut, as at 84 s)
VIEWS = {
    "wide": dict(loc=(0.0, -2.25, 1.38), target=(0.0, 1.75, 0.768), lens=33.0, fstop=2.8, focus=(0.2, -0.25, 0.9),
                 hide=("chair_june",)),
    "felix": dict(loc=(0.55, 0.05, 1.08), target=(0.50, -1.75, 0.89), lens=38.0, fstop=2.8, focus=(0.42, -1.55, 1.1),
                  hide=("chair_far",)),
    "june": dict(loc=(1.30, -2.35, 1.22), target=(-0.36, -0.93, 1.15), lens=80.0, fstop=5.6, focus=(-0.36, -0.93, 1.15),
                 yaw=-3.0, hide=("chair_felix",)),
    "two": dict(loc=(0.55, -3.00, 1.25), target=(0.55, 2.0, 0.99), lens=30.0, fstop=4.0, focus=(0.55, -0.93, 0.95),
                hide=("chair_felix", "chair_far"), door=0.0),
}

def make_camera(name, v):
    loc, tgt = Vector(v["loc"]), Vector(v["target"])
    d = tgt - loc
    if v.get("yaw"):
        d = Matrix.Rotation(math.radians(v["yaw"]), 3, "Z") @ d
    cam = scene.camera(name, loc=tuple(loc), target=tuple(loc + d), lens=v["lens"], fstop=v.get("fstop"),
                       focus=v.get("focus"))
    if v.get("roll"):
        cam.rotation_euler.rotate_axis("Z", math.radians(v["roll"]))
    return cam


def main():
    a = scene.args()
    views = list(VIEWS) if a.get("view", "wide") == "all" else str(a.get("view", "wide")).split(",")
    samples = int(a.get("samples", 96))
    pct = int(a.get("pct", 100))
    scene.reset()
    sc = scene.render_setup(samples=samples, motion_blur=False, exposure=float(a.get("exposure", 0.0)))
    sc.render.resolution_percentage = pct
    t0 = time.time()
    anchors = kitchen.build()
    kitchen.light_rig(anchors)
    print(f"[kitchen] built in {time.time() - t0:.1f}s")
    out_dir = os.path.join(scene.ROOT, "out", "blender", "kitchen")
    if a.get("blend"):
        import bpy
        os.makedirs(out_dir, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "kitchen.blend"))
    import bpy
    for v in views:
        sc.camera = make_camera("cam_" + v, VIEWS[v])
        hide = VIEWS[v].get("hide", ())
        for o in bpy.data.objects:
            if o.name.startswith(("cam_", "L_")):
                continue
            top = o
            while top.parent:
                top = top.parent
            o.hide_render = any(top.name.startswith(h) for h in hide)
        bpy.data.objects["door_hinge"].rotation_euler.z = -math.radians(VIEWS[v].get("door", kitchen.DOOR_OPEN_DEG))
        t1 = time.time()
        path = scene.render_still(os.path.join(out_dir, f"{v}.png"))
        print(f"[kitchen] {v}: {time.time() - t1:.1f}s -> {path}")
    for k, val in anchors.items():
        print(f"[anchor] {k} = {val}")


main()
