# June and Felix · reference study

This optional local study compares the animated meshes with 36 views of
June and Felix. It reads the same skin, lip, brow, cornea, tooth and hair
geometry as the film. You can use the projection check without any videos.
The production renderer and Blender library do not read these annotations
or any reference pixels.

From the repository root on Apple silicon with Xcode command line tools,
Python 3.10 or later and FFmpeg installed, use a local environment.

```sh
study=show/june-felix/likeness
out=out/june-felix/likeness
python3 -m venv "$out/env"
"$out/env/bin/python" -m pip install numpy scipy
bash "$study/build.sh"
"$out/env/bin/python" -B "$study/test_bench.py"
"$out/env/bin/python" -B "$study/audit.py" --output "$out/fixed"
"$out/env/bin/python" -B "$study/audit.py" --register --output "$out/refit"
```

Add `--images` to render isolated heads. For side-by-side studies, point
`--clips` at the directory holding the four original 24 fps videos named
in [views.json](views.json). The tool verifies their SHA-256 hashes before
measuring. Keep this output private with the footage.

```sh
nice -n 10 "$out/env/bin/python" -B "$study/audit.py" --clips "$HOME/Downloads" --output "$out/pairs"
```

Each PNG puts the source crop at left and a fresh render at right.
`landmarks.csv` gives the reference frame, source and projected coordinates
and error in source pixels. `metrics.json` adds the camera, expression,
contour offsets, color readings and per-character distributions.

## Reading the comparison

* The marks cover closed and parted lips, exposed teeth, spread vowels,
  rounded lips, smiles, squints and different head turns. Each character
  has one common shape. Several poses come from the same shot. These
  are calibration observations, so the scores describe fit to the
  chosen frames and cannot establish accuracy on unseen frames.
* The default uses fixed optical, expression and light settings. Use this
  to compare changes to the rig. `--register` starts from an independent
  initial guess for each pose and varies the camera and 23 facial controls
  with a robust least squares fit. It keeps the shape and lighting fixed.
* Coordinates count from the top left of a 1280 × 720 frame. Frames start
  at zero. Each `crop` holds x, y and side in pixels. The 512-square crop
  has subpixel coordinates with the first pixel centre at (0.5, 0.5).
  All distances are converted back to the source scale. A null coordinate
  means unmeasured. The four lid and two lip aperture marks have only
  vertical measurements. A vertical error cannot measure lip width.
* The first 16 landmarks include eye corners, four nose anchors, the
  corners and centre of the mouth, chin and ear poles. These are projected
  anatomical points. Visible edges can be offset from those points due
  to perspective and occlusion, especially on the far cheek and under
  hair. The second 16 add pupils, lids, brows and lip edges. See
  [bench.py](bench.py) for the exact order, including the expression
  channels. Camera values are pixels per millimetre, projected centre x
  and y, yaw, pitch, roll in degrees and distance in millimetres.
* The jaw and outer ear checks use signed distances normal to hand-traced
  outlines. The nostril check independently locates the dark centre in
  each image near the annotated opening, reporting failed detections
  separately. Its axes describe the second moment of the dark region.
  Lighting and compression influence this measurement.
* The Metal surface pass identifies visible materials and undeformed
  coordinates on the skin. The RGB mean absolute error is calculated
  channel by channel over these regions, then averaged equally over
  views on the 0–255 display scale. Misregistration and changes in
  lighting both contribute. Hair can cover different backgrounds in
  each image. The metrics do not resolve individual subpixel fibres.
* Each light uses two azimuth and elevation pairs in radians for key
  and rim, three linear RGB triples for key, fill and rim and one exposure
  value. The book scenes have their own lighting, lenses, gestures,
  acting beats and synchronized dialogue.
