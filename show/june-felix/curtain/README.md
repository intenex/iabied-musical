# Curtain call

[![The ferry under the suspension bridge at sunrise](../review/harbour.jpg)](../review/curtain.mp4)

[Watch the finale in the musical](https://everyonewilldie.com/show/book-20) ·
[Download the silent cut](../review/curtain.mp4) · 104.77 seconds · 720p

The last scene has its own camera and light bake. It reads the duration and
the groove, lift and button cues from `public/show/timing/book-20.json`. The
result is a clean performance for the existing edit. The credits, film
heroes, score and final card stay in the show. The 36 book films keep their
own release list.

## Screen the bows with the existing cue

The film plays over the original instrumental reprise. The title card
and the same music are available if the stream fails. To check the cut
locally, make the four silent prints first. Then run these commands from
the repository root.

```sh
src=show/june-felix
out=out/june-felix
nice -n 17 python3 -B "$src/curtain_preview.py" --output "$out"
nice -n 17 python3 -B "$src/curtain_preview.py" --output "$out" --verify
node_modules/.bin/tsx "$src/programme.mts" "$out"
```

Open `index.html` in the screening folder. Under **Curtain call** choose
**Score**. The Save link follows the selected version. Press B for a
bookmark that remembers the score, camera, resolution and frame.

The previews live in `curtain-call/preview/` and `uhd/curtain-call/preview/`.
Add `--hd` to both commands to score the two HD prints alone, before a 4K
pass. Each pairs one silent print with the existing `public/show/audio/book-20.m4a`.
The checks compare every compressed audio and video packet, its timestamps,
the audio priming and both track lengths against the originals. Playback
requires no access to the stems, song films or the internet.

To check the transition in the musical's own player, run the following
command and open [the local finale](http://127.0.0.1:5196/show/book-20).
The override lasts only while this local preview is running.
The [streaming edition](../RELEASE.md) uses the same two scored HD prints.

```sh
node_modules/.bin/tsx "$src/local.mts" "$out" 5196 --curtain
```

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

To change how they look at each other and at us: `ADA_CHIN` in [attention.hpp](attention.hpp) is how far
Ada's chin stays down as she looks up at the window (higher, and the shot is of the underside of her
jaw); June's and Felix's farewell faces are the `e.…` lines in `pair()` in [movement.hpp](movement.hpp).
Brows go up evenly and the lower lids come up with the smile.

The check looks at both framings and the moving rig. It measures wrist
turns, coffee-cup tilt and the separation between finger capsules and
glaze, including the bands around the mug. It also checks planted feet
and the clearance of the actual fingertip meshes above the sill. On
the way to the door, the check samples the soles against both rugs and
the landing. The [door check](check-door.hpp) measures Felix’s five
fingertips against the lever during the pull and the panel during the
hold. It checks the hand against both handles, the lock and the swinging
door at 240 Hz, then measures the clearance of the other sleeve as he
steps around the latch. At the closest pass it measures depth clearance between
the full meshes of Ada and Felix in columns 26 mm wide and high. Compile
with `-DJF_FINE=1` as well to check the finer tessellation. When Ada
looks up, it traces rays to her from both eyes of both actors and measures
their gaze controls. During the featured beats it traces camera sightlines
through the set and the three moving casements. The test samples eyes,
temples during the pullback and the cup. On both waves and the group
shot, it projects the fingers and checks their distance from the other
hand and from a 120 mm circle around each actor’s eye line. Review the picture for the
rest of the silhouette and for occlusion by another actor.

## Print the performance

For a first viewing, use the rehearsal bake and omit `--with-hd`.
The example below bakes more light samples, then prints HD from the
same exposure as each 4K frame. Use the same flags with `--verify`
to read back both sizes. The check can run without the light and
motion caches. Keep the source timing file and the render reports.

```sh
bash "$src/light.sh" --curtain 1536 7.4
python3 "$src/movies.py" --curtain --fine --height 2160 --with-hd --samples 18 --rays 24
python3 "$src/movies.py" --curtain --fine --height 2160 --with-hd --samples 18 --rays 24 --verify
python3 "$src/stills.py" --curtain 2540 --fine
```

Use `--output` to choose the screening folder. The silent movies go
under `curtain-call/landscape` and `curtain-call/portrait`. Add `uhd/`
in front for the 4K prints. The report records the seven cut frames from
the compiled edit and the three timing cues. The first frame is zero.
The player can use these numbers without opening the medley.

To rebuild the small preview at the top of this guide, print the two
still frames and make a silent copy from the HD movie.

```sh
for frame in 1199 2642; do
  nice -n 10 python3 "$src/stills.py" --output "$out" --fine --curtain "$frame"
done
nice -n 10 bash "$src/samples.sh" --curtain "$out"
```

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
* [Departure](departure.hpp) sets the stride lengths, foot plants and
  weight transfer on the run from the back hall. The feet follow the
  arc around the jamb. The [short hair at the collar](neckline.hpp)
  follows Felix's skull as the camera comes up behind him. The high
  view of Ada shows the [cardigan facing and padded straps](wadding.hpp)
  under the webbing, fitted to the same seam lines as the sweater.
* [Movement](movement.hpp) curls the fingers around the inside lever,
  lets the door coast as they release and guides the thumb around the
  edge for the hold. [Crossing](crossing.hpp) steers the free hands
  past the knees and the coats. June settles her fingers on the closed
  laptop and lifts her hands one at a time as she gets up.
  [Cast](cast.hpp) handles the two
  downstairs performances. [Attention](attention.hpp) follows the handoff
  from Ada to each other and then to the audience. [Casement](casement.hpp)
  shares hinges between the glass, the frame and the camera check.
  The cup and its plume of steam follow the right wrist.
* The [projecting bay](oriel.hpp) supports the kitchen window. Its
  brackets, planted returns and narrower ledge let the cast lean out
  and see the pavement. [Street](street.hpp) places the original
  apartment parts after reading their static light map.
* [Front room](front-room.hpp) places the library, radio, woven panel,
  reading lamp and plants downstairs. The street and room use millimetres
  on the apartment grid. [Daylight](day.metal) traces two diffuse bounces
  and [street shading](street.metal) adds the moving shadows.
* [Plane trees](planes.hpp) generate their lobed leaves in 3D. The
  canopy filters skylight from a density grid made from the leaf areas.
  The vertices in the image, glass and shadows share a wind field.
  [Framing](framing.hpp) skips street geometry outside the lens. A
  96 mm margin covers leaf travel. `JF_NO_CULL=1` draws the whole block
  to compare framing. Sunlight and indirect rays always see it.
* [Falling leaves](drift.hpp) start on stems surveyed on the two nearest
  trees. Set a landing time, position, size, dye and seed per leaf. The
  solver adjusts wind and release time, integrates at 240 steps per second
  and checks the street against the petiole and rim. The same moving mesh
  goes into the window reflections, direct shadows and the shutter pass.
  [Check](check.cpp) tests face clearance in both gates and the landings.
* [Motors](motors.hpp) builds the red and mint cars. The light bake
  records seven panoramic reflection maps on the same coordinates as
  the car bodies and the road. Each layer holds radiance and a sky mask.
  The glass, paint, metal and damp tarmac sample them with parallax
  correction and blur according to roughness. Rebuild the street atlas
  after changing the cars, adding scenery or moving a capture site.
* The [bicycle](bicycle.hpp) and [shop](arcade.hpp) share the same
  [scored bread](oven.hpp). The bicycle, flowers, spokes, wickerwork
  and stand are geometry. The bread and pastry names, intercom numbers
  and hanging sign use the street's own [sheet of lettering](tickets.hpp).
  The renderer draws it locally when it opens the set.
* [Weather](weather.hpp) holds a 12 km repeating density volume above
  the street. [Cloud light](weather.metal) integrates sunlight through
  it, then samples the sunlit edges, shadowed bottoms and finer eddies
  along each sightline at the centre of the shutter. The extra 11% of
  the gate covers the camera rotation during an exposure. The sun is
  also the source used for the tree shadows and car reflections.
* The [coast](coast.hpp) continues beyond the cast's block, past the
  [rooftops](roofs.hpp) to the [suspension bridge](suspension.hpp).
  Survey the river in metres and place the outer frame at a scale of
  1000. The [harbour](harbour.hpp) keeps this mesh separate from the
  street atlas. Recompile after changing it. The gate follows the crane,
  including after it passes the edge of the street.
* Across the water, the [skyline](skyline.hpp) follows the floors and
  window spacing of each block. The bridge cables have separate collars
  oriented by their local slope. In the landscape view, the test projects
  the tops of the glass buildings and the gallery over the last stretch
  of the rise. It checks for clear space on each side of the pylons.
* The [embankments](embankment.hpp) have a path, lights and landing
  steps. The nearest plane trees have separate sprays of folded leaves.
  Their rest coordinates hold the mottled colour in place. A common
  vertex transform moves them in the sun, river and camera passes.
  The windows in [harbour shading](harbour.metal) use the facade's
  orientation to intersect a room behind each pane. Tenants on the
  same floor share some lights and blinds. The random keys stay fixed
  as the camera moves.
* The [ferry building](exchange.hpp) has a raised ticket hall, two
  covered piers and a four-faced clock. Its eight hands follow the
  wall time in the opening scene data. The test checks each pointer
  against that time and traces the front dial through the cables in
  both camera moves, once the camera has reached the river.
* [Traffic](traffic.hpp) gives the two lanes different speeds and
  timetables. The contact points on the two axles determine pitch
  across successive chords of the deck. [Passage](passage.hpp) sends
  those transforms to the sun, mirror and eye. The road check clips
  the waterfront mesh to a clear envelope 7.82 m wide and 3.81 m high,
  then tests the four tyres of every vehicle at picture rate.
* Three [swifts](flight.hpp) come over the roofs on world-space
  trajectories. Each banks with its acceleration, alternating flaps
  and glides on the same [wing rig](../swifts.hpp) as *The Plan*.
  The check bounds the entire flight with intervals of 1/120 s. At
  eight or more samples the renderer eases to a shorter exposure and
  triples sampling during the nearest pass, capped at 64.
* The [ferry](ferry.hpp) is a 28.62 m passenger boat. Set the mean
  course, through speed and wandering turn there. The deck passengers,
  lifting water at the bow, ballistic spray and after flag travel
  with it. The water shader reconstructs the earlier course behind
  the propellers. It lights the divergent and transverse waves with
  the same sun and reflections as the crossing. The check projects
  the hull and mast and tests their passage against the bridge.
* The [wharves](wharves.hpp) hold the dock cranes, cargo and warehouses.
  The [barge](barge.hpp) rocks independently of the quay. The ends of its
  ropes stay on the bollards and the inner ends follow the capstans. The
  check tests the rope triangles against the pile caps, and the hull
  and its tyre fenders against the outer row of piles.
* The [river](harbour.metal) has a reflected camera below the waterline,
  a sun projection covering both banks and a moving field of normals.
  The same shadow map lights a [volume of mist](mist.hpp). A second
  lens can visit the river with `scout`, using the same millimetre
  coordinates as the original set. For instance, use these values to
  frame the glasshouse at 70 seconds.

```sh
echo '20 2100 -15912 15310 -41371 -24750 4757 -66133 24629 1.6' \
  | "$out/curtain-fine" 1920 1080 8 scout \
  | ffmpeg -v error -f rawvideo -pix_fmt rgba -s 1920x1080 -i - \
      -frames:v 1 -update 1 "$out/glasshouse.png"
```
* [Crane](crane.hpp) starts on the last window move, takes the previous
  velocity from that lens and settles on the last card. Its marks carry
  the eye, focus distance, unwrapped pan, tilt, field width per unit of
  focus distance and aperture. [Check](check.cpp) samples the turn
  at 30 fps, checks for a reversal and checks the sun and the two lights
  on each visible tower. The tall frame holds the far tower.

## Check the picture

Build the [continuity checker](../README.md) and pass `--curtain` to
check the finished send-off against its seven cuts. Run again with
`"$out/uhd"` as the output location to inspect the 4K masters.

```sh
xcrun -sdk macosx clang++ -std=c++20 -O3 "$src/continuity.cpp" -o "$out/continuity"
nice -n 10 python3 "$src/continuity.py" --output "$out" --curtain
```

## Open the editable exterior

Run after motion, fitting and the four cast libraries. This export
reads the final actor motion and both camera tracks directly from
the scene. It also compares the rebuilt street and harbour against
the native geometry before splitting them into editable objects.
The export also samples the native 3D atmosphere on the GPU. It uses
the cells and accumulated optical depths from the film, with the same
wind shear and moving fine turbulence in Cycles. The finished Blender
file needs neither the renderer nor the movie prints.

```sh
nice -n 10 bash "$src/stage.sh" --curtain --fine "$out"
nice -n 10 node_modules/.bin/tsx "$src/programme.mts" "$out"
```

Use `--fine` with the detailed performance files. This also selects the
sill height and finger contacts fitted to the smaller pads of the close-up
hands. Omit it to use the lighter rigs with their own contact points. The [Blender guide](../library/SEND-OFF.md) describes
the controls. A second Blender process reopens Send-off.blend after
the source directory has moved. It checks every frame of both camera
tracks, all 50 bones on each visible actor, face controls, folding
sashes, the bag, mug, birds and traffic. It also evaluates the wind,
spray and moorings on selected frames. It compares all 96 slices of each
packed volume to the original field, including the interpolation borders,
and checks the time tracks for the sky and water. See `checks/send-off.json`
for the measurements. This build leaves Apartment.blend intact.
