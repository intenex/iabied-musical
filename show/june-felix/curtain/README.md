# Curtain call

The last scene has its own camera and light bake. It reads the duration and
the groove, lift and button cues from `public/show/timing/book-20.json`. The
result is a clean performance for the existing edit. The credits, film
heroes, score and final card stay in the show. The 36 book films keep their
own release list.

## Rehearse

Use the [same local tools and apartment light bake](../README.md#make-the-films)
as the dialogue scenes. Run the following from the repo root.

```sh
src=show/june-felix
out=out/june-felix
node_modules/.bin/tsx "$src/motion.mts" 20
xcrun -sdk macosx clang++ -std=c++20 -O2 "$src/curtain/check.cpp" -o "$out/check-curtain"
"$out/check-curtain"
bash "$src/build.sh" --fine --curtain
bash "$src/light.sh" --curtain 256 10.8
```

The check looks at both framings and the moving rig. It measures wrist
turns, coffee-cup tilt and the separation between finger capsules and
glaze, including the bands around the mug. It checks Ada's planted foot and
the leg lengths throughout the step. [Sightline](sightline.hpp) checks each
featured face and the mug against the static sets at both aspect ratios.
During the pullback it also tests both edges of Felix's face. Review the
actual picture for moving occluders, focus and reflections.

## Scout a shot

This example renders the six seconds of Mr Okafor's toast in widescreen.
The arguments after `scene` select the scene, first frame and frame count.
The raster and shutter sample count come first. Change both raster sizes
to `720 1280` and `720x1280` for the vertical camera.

```sh
set -o pipefail
JF_GI=12 "$out/curtain-fine" 1280 720 8 scene 20 1513 180 |
  ffmpeg -nostdin -v error -f rawvideo -framerate 30 -pixel_format rgba \
    -video_size 1280x720 -i pipe:0 -an -c:v libx264 -crf 15 \
    -vf 'scale=out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p' \
    -colorspace bt709 -color_trc bt709 -color_primaries bt709 \
    -movflags +faststart "$out/toast.mp4"
```

While rebuilding the street, `JF_SCOUT=1` substitutes direct sunlight and
an approximate sky fill for the street atlas. Rebuild the atlas after
changing any static exterior geometry. Leave `JF_SCOUT` unset to use it.
The main apartment also needs its usual `light.bin`.

## Stage directions

* [Edit](edit.hpp) and [photography](photography.hpp) define the seven
  shots. The first includes the move out through the kitchen window and
  down to the flat below. Both aspects use that same physical path.
* [Movement](movement.hpp) carries the lever with the door and constrains
  the arms as June and Felix wave. [Cast](cast.hpp) handles the two
  downstairs performances. The thumb counterposes the fingers across the
  cup. The cup and its plume of steam follow the right wrist.
* [Front room](front-room.hpp) places the library, radio, woven panel,
  reading lamp and plants downstairs. The street and room use millimetres
  on the apartment grid. [Daylight](day.metal) traces two diffuse bounces
  and [street shading](street.metal) adds the moving shadows.
* [Arcade](arcade.hpp) builds the bakery, counter and entrance. The glass
  reflects the [opposite block](neighbourhood.hpp) and Ada as the crane
  passes the awning. The reflected camera is measured at the centre of the
  shutter. The street pass keeps the earlier apartment lighting intact.
* [Bays](bays.hpp) builds the other rooms. The [planters](planter.hpp) and
  [ironwork](ironwork.hpp) extend into the street. [Illumination](illumination.hpp)
  reflects the opposite side of the street and blends the glass after the
  actors. Reversed depth in the perspective camera keeps prints and trim
  separate even from the far pavement.
