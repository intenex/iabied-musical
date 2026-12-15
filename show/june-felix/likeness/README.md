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
"$out/env/bin/python" -m pip install numpy 'scipy>=1.11'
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
and error in source pixels. `profiles.csv` gives additional samples along
feature boundaries. Blank projections indicate missing or occluded data.
`metrics.json` adds the camera, expression,
contour offsets, color readings and per-character distributions.

By default the audit reads the two production heads. Each one has a single
rest shape and a single hair groom. [performance.json](performance.json)
stores a lens, a facial performance and light settings for each marked
frame. These settings belong to this comparison only. The apartment
cameras, animation and lights are independent of them. For a repeatable
regression check, keep this file fixed between runs.

Use `--basis` for the neutral fitting mesh and its earlier camera and
expression settings. Use `--register` to solve for the lens and expression
from the same initial guess for either mesh. The fit in that mode uses
marked anatomical points only. To measure the effect of a model change,
keep the registration method the same and report which views contributed
to each statistic. The marked poses were used to tune the models.

In Python, `Measure(worker, principal=True)` and
`photographs(principal=True)` both select the production mesh. The separate
editable basis accepts custom arrays and is the default of the low-level
Python functions. Supplying an extra sculpt or comb to a principal raises
an error.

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
* The pupil check solves for the centre of the refracted iris on the
  deformed cornea. The separate iris ring check samples along rays
  from each marked centre in six-degree steps. It counts visible
  dark-to-light transitions into the sclera and measures distances
  only on rays with a resolved edge on both images.
* [Apertures](apertures.json) contains 426 hand-marked columns of the
  mouth. Each gives x and the y of the two inner lip edges, with an
  optional fourth value for the lower edge of the upper teeth. Distances
  are to the closest segment of each lip, except the two endpoints which
  use corresponding corners. Upper teeth are located by material and arch
  within two crop pixels horizontally. The sample count includes only
  visible matches. The JSON also reports how many columns were marked.
* The jaw and outer ear checks use signed distances normal to hand-traced
  outlines. The nostril check independently locates the dark centre in
  each image near the annotated opening, reporting failed detections
  separately. Its axes describe the second moment of the dark region.
  The column scan measures the position and spread of the local shadow
  in 11 sections per marked opening. It excludes contrasts below five
  levels on either side. Lighting and compression influence these readings.
* [Hairlines](outlines.json) contains 11 sets of hand-traced polylines,
  each stored as alternating x and y values. The check samples every 2.8
  crop pixels and measures the nearest visible boundary of the hair mass,
  interpolated at 44.1% coverage after smoothing with a 1.81 px Gaussian.
  These are one-way distances. An extra strand elsewhere will not increase
  this score. Samples along one line are strongly correlated.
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

## Small changes to a performance

The optional `Articulation` layer operates in skull coordinates, before
the fitted face is projected. A `Head` with no extra controls follows
the regular production curves. Pass `controls=` to `Measure.image` or
`Measure.points` to sample additional expressions. For rendering, open
`photographs(controls=True)` and set the `controls` array in each view.

The first 25 values are millimetres, in this order.

* Half-width and lateral motion of the mouth.
* Nine ordinates for the moving seam, from the character's negative X
  to positive X. The next nine change the gap between the lips. Both
  use uniform cubic B-splines. The gap fades to zero at the corners
  and stays sealed during lip contact.
* Upper dental height, slope and curvature, then lower dental height
  and curvature. Slope and curvature use X divided by 21 mm.

Values 25–56 also use millimetres.

* The first four adjust convergence, vertical disparity and the two iris
  radii. Vertical disparity has opposite signs on the two eyes.
* Next come four vertical offsets per lid, upper then lower, on each eye
  in turn. The curves fade at the canthi. On closure, both margins follow
  the same seam.
* Each brow has two horizontal offsets followed by four vertical offsets.
  Brow curves run from nose to temple. Lids and brows on the negative-X
  side precede their partners on the positive-X side.

Values 57–152 are 32 triples of X, Y and Z offsets in millimetres.
`Measure.layout(view)` returns the actor's centre and three radii for
each handle. At each point, divide its displacement from the centre by
the three radii. If the resulting squared length is r² below one, the
offset is weighted by (1 − r²)³. Adjacent handles add. The support and
its first two derivatives vanish at the boundary. The inverse transpose
of the local deformation gradient transports the shading normal.
Use `photographs(controls=True)` for 153 values. The Python functions
also accept the earlier 25 and 57 control tracks and fill unused entries
with zeros.

For finer articulation, use `photographs(extended=True)` and supply 225
values in `view['controls']`. The landmark probe recognizes the longer
vector directly. Shorter tracks are zero-padded in this mode.

* Values 153–196 move the lip pads. Seventeen knots move the centre line,
  seventeen adjust separation and two groups of five move the surface
  laterally and in depth. Only the open portion can change height
  independently on the two sides. The correction fades into the cheeks.
* Values 197–212 change which parts of the teeth and tongue are visible.
  The two arches each have height, slope, curvature and depth. The two
  inner lip rolls each have amplitude, slope and curvature. Upper comes
  before lower in each pair. The last two are tongue height and depth.
  Displacements use millimetres and the polynomials use X/21 mm.
* Values 213–224 adjust the shadow of the nasal wall on negative and
  positive X in turn. Each side has two offsets in local aperture radii,
  one tilt coefficient, two log scale factors and a log intensity.
  These controls change the shadow inside the modelled depression.
  Use the cage to move the actual wing, columella or bridge.

The final 92 entries of an orbital track let the eyes move under their
lids while the outer corner and brow move in depth. Use
`photographs(orbital=True)` for this 317-value form. Each group starts
with the negative-X side of the head.

* Values 225–232 give each iris two additional radius offsets in mm
  and two shear coefficients. The projected pupil probe uses the same
  tangent basis as the wet corneal surface.
* Values 233–304 give each eye 36 controls. Seven knots move the brow
  sideways, seven move it vertically, and six change the log thickness
  of its hair. Two sets of eight control the upper and lower lid curves
  from the medial to the lateral corner. These last corrections vanish
  at the middle and both ends, keeping the three anchors fixed.
* Values 305–316 move the orbital rim forward and back with six knots per
  side. Both the skin and the attached hair move. Their normals follow
  the local deformation.

`Measure.points(view, expression, mode=7, controls=values)` returns the
two material-space nasal undercuts. These can guide an animated sculpt.
The visible dark region depends on the light, pose and skin response.
The image audit measures it independently on the rendered pixels.

The same controls drive the face, mouth lining and dental surfaces,
including in views with the body present. The study does not replace
the film's speech timing.

## Combing the hair

Use `grooming.stations("June")` or `grooming.stations("Felix")` for the
detailed comb in the actor's local coordinates. It has 9,122 samples on
245 locks for June and 8,889 samples on 277 locks for Felix. Keep their
order when giving a view to `photographs(styled=True)`.

* `offsets` has four columns per station. The first three are translations
  in millimetres. The last is the natural log of the radius multiplier.
  Twisting, separate fibres and the shadow on the forehead follow the new
  centre line. `Locks(role).settle(offsets)` smooths the change in tangent
  and curvature independently along each lock.
* Optional `roots` is a quadratic spline field for the scalp, pins and loose
  fibres. Its shape is (16, 17, 16, 3) in Z, Y, X, XYZ order. Nodes are
  spaced 22 mm apart. Index [8, 6, 7] lies at the origin. The field also
  transports surface normals and strand tangents.
* A view without either array keeps the original style. Changes of cut
  take place before rendering and can be inspected from another angle.

## Head outline

`photographs(perimeter=True)` accepts the 317 controls above, then another
32 XYZ offsets. Their centres and radii are available from
`Measure.layout(view, perimeter=True)`. These volumes act after the brow
ridge. They let the temple follow the forehead independently of the
canthus, round the visible edge of the jaw, and fit the upper rim and
lobe of each ear separately. The same transformation and normal derivatives
apply to every embedded surface. Coordinates are in millimetres. Earlier
control arrays are zero-extended.

## Matched performances

[matched.py](matched.py) replays twelve fitted head and camera tracks for
51 seconds and two frames at 24 fps. The [curves](curves) archives contain
numeric rig controls only. They use the native head in its editable mode.
The films use the shared heads with their own animation, cameras and lights.

```sh
"$out/env/bin/python" -B "$study/test_matched.py"
"$out/env/bin/python" -B "$study/matched.py" --trajectories
```

Use `--take j2` for just June's turn or `--take f3` for Felix in profile.
The default output folder is `out/june-felix/likeness/matched`. Compare
`landmarks.csv` and `profiles.csv` with the source coordinates in the four
original clips. The latter includes both endpoints even if the far corner
of the mouth has turned out of sight. `metrics.json` also separates
interior lip samples from the endpoints. The short landmark list and
denser contour traces are independent readings. At the mouth corners
they can differ by several pixels.

The extra motion CSVs project 32 landmarks and 66 lip edge points per
frame. Only the 36 views in `views.json` have manual measurements.
The errors describe how precisely those control points were fitted.
They do not measure the accuracy of every pixel, the hidden side of a
face or performance on new dialogue.

To edit the take, read `TAKES['j2'].read()` in Python. Each row starts
with seven camera parameters, followed by 27 channels in `bench.CHANNELS`
order and 413 local controls. The latter comprise 57 muscle controls, 96
offsets in the internal cage, 44 lip controls, 16 dental controls, 12
nasal controls, 8 lens adjustments, 72 brow and lid controls, 12 orbital
adjustments and 96 offsets around the outer contour. The first frame
number in each archive is zero based. Camera positions use the crop for
the parent take. Projection into a marked view happens after perspective
division, preserving parallax as the head turns.

## Play the measured takes

The optional `motion` build renders the camera studies with their own
hair and lighting at 24 fps. The 30 fps book scenes use the production
rig and their existing spoken performances. They share the modelling
code. They do not use the studies' take-specific fits or silent clips.

```sh
"$out/env/bin/python" -B "$study/test_take.py"
"$out/env/bin/python" -B "$study/take.py" --check
"$out/env/bin/python" -B "$study/take.py" --still f2 --figure --size 1200
"$out/env/bin/python" -B "$study/take.py" j2 f3 --samples 8
```

Omit the take names for all 12. The default destination is
`out/june-felix/likeness/performances`. Use `--output DIR` for a separate
pass. The default crop isolates the head. Add `--figure` for the costume
and shoulders, which may extend beyond the measurement crop.

`surfaces/*.npz` holds the hair comb, sparse pigment coefficients and the
motion of guide hairs, highlights, lighting and the upper body. The same
record can be sampled at different resolutions. Surface coefficients are
fitted to the lighting and angle of each source take. They are not an
all-angle skin texture. `take.performance(name)` returns static arrays
and frame-indexed controls. Pass the former to `take.camera` and a row of
each of the latter to its renderer to vary the pose or light independently.
Rendered frames are RGB. The optional second result with `surfaces=True`
is the per-pixel coordinate pass for measurements.
