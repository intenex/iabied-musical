# The prop room

Open Props.blend in Blender 4.5 LTS and press F12 to render the tabletop
in Cycles. The opening is an example using collection instances. The
Asset Browser, set to Current File, shows all 25 collections. Each has a
photograph, a description and tags. Search for Controls to find the
articulated pieces. The dimmers, hinges and water use ordinary Blender
drivers. Automatic script execution can stay off.

## Take a prop to a new scene

1. Choose File → Append, open Props.blend and open Collection.
2. Select a collection starting with JF ·. Turn off Instance Collections
   in the file browser options for direct access to the parts.
3. Find the empty named after the piece, ending in · Move. It is the
   parent of the whole asset. Put the empty on a surface or parent it to
   a hand. Units are metres.
4. Under Object Properties, open Custom Properties. Hover over a slider
   for its range and purpose. To set a key, hover and press I. Use linear
   interpolation to play a sequence of sampled positions evenly.

For static set dressing you can leave Instance Collections on. All
instances of the same collection follow its one performance. To change
the controls independently, append fresh data with Reuse Data off.
Append the collection as a unit so the controls and the driven parts
stay together. The artwork is packed in the file.

## Try these moves

* Set Open on the laptop to zero to close the lid. Display controls
  brightness separately. The phone’s three Page settings are the message,
  the news and the reply. Use constant interpolation between phone pages.
* Raise the kettle’s Cap from 0 to 4. The teal mug’s Fill slides the tea
  up by 24 mm. Set Ripple to −1 for a still drink. Animate 0 to 71 over
  71 frame intervals for the original pour ripples at 30 fps.
* On Ice water, Door and Window tilt the liquid in two directions.
  Ice moves the cube up as it shrinks, reduces the dew and hides the cube
  at zero. Reflection adjusts the warm highlight.
* In Vanilla, Scoop cuts into the surface and Thaw fills in the track as
  the ice cream melts. Softening controls the gloss on the spoon and the
  carton independently. Empty draws the spoonful into the bowl.
* Animate Flight from 0 to 16 for one complete wingbeat. Repeat the first
  16 pictures to loop it. Move the parent empty for the flight path.
* Place the pendant by its ceiling fitting and the swift by its body.
  The letters pivot at their lower edge. Curl 0 is flat and Curl 1
  bends the far corners by 32 mm. In the full library the slider runs
  from −0.0625 to 1.03125. To sketch the landing in *Morning*, key
  Curl at 1.022 on frame 1093, 0.472 on 1100, 0.017 on 1106, −0.054
  on 1109 and 0 on 1116. Count local film frames from zero. On
  Overture, use Clause, Subtitle and Cover for the opening reveals.

The set’s timed effects, including the steam, falling stream, splash
beads and projected caustic on the maple, remain in Apartment.blend.
This library has no soundtrack, timeline actions or actor dependencies.
