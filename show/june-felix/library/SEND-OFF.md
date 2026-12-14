# Curtain call

Open Send-off.blend in Blender 4.5 LTS. This is the silent picture for
book 20. The 36 dialogue and overture films have a separate project,
Apartment.blend. Nothing here depends on a music video, an external movie
clip or a running exporter.

Choose Landscape or Portrait in the scene menu. The cameras share the
same world and actors. The timeline begins at frame 1. Subtract one to
find the zero-based frame in the screening room. The Timeline markers and
Shot list text block give the seven shots, including the uninterrupted
flight over the roof at the end.

## Change a gesture

Each actor has a single 30 fps action in the NLA Editor. Select the strip
and press Tab to edit it. Use Pose Mode for the bones and the armature's
face_ controls for expressions. The entrance and exit keys live on the
performer's meshes. Some actors have more than one entrance.

Mr Okafor's cup follows his right hand. The extra curls at the nape of
Felix's neck follow his head. Ada's rolled collar and the padded parts of
her straps move with her chest. The small corrective keys on Ada facing
reproduce the shifting webbing. The little axes beside each attachment
follow the relevant bone without inheriting its stretch.

The three sash frames have separate tracks. Each carries its own sheet
of glass. The header and the glazing on the floor below stay fixed.
Transparent panes show as wire outlines in Solid mode.

## Work on the street

* The block contains 30 bays, the oriel, shop, ironwork, parked cars,
  pavement and the downstairs room. Toggle the surrounding collections
  in the Outliner for quicker work on the acting.
* Open the materials Three swifts, Fired clay and Wet asphalt to adjust
  the distemper, brick courses and street markings. The bakery prices
  and mailboxes share a packed print sheet.
* The plane trees and the embankment have editable wind modifiers. The
  twenty loose leaves have independent paths from branch to landing.
* Each swift has its own banking flight and a cycle of wing shapes plus
  a sustained glide. The bridge traffic, all four clock faces and the
  two boats are separately keyed.
* The Moorings and Waterline empties define the two fixed references for
  the lighter's ropes and the height of the spray beside the ferry. The
  river reads the ferry's position and heading for the wake.
* The sky, haze, wake and deformation graphs are made of Blender nodes.
  No handler, external simulation cache or auto-run script is required.

## Render

Cycles uses its own shading, hair, lights, clouds and water. This is
an editable version of the shot, so small differences from the finished
film are expected. F12 renders a frame. Landscape and Portrait write
to separate preview folders. Save a copy before revising the performance.
Send-off.json contains both camera edits and the smaller moments from
the screening room. Its first and last fields include both Blender
endpoints. The in and out fields give half-open intervals in the movie.
