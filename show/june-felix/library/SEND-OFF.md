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

The two Shutter actions give Cycles a 0.42-frame exposure. On the first
picture of each shot the exposure goes forward from that picture. On
the last it goes backward. The angle narrows briefly as the birds pass
the camera. To change the edit, move the stepped keys for Shutter and
Position with the cut points. For a sharp pose study, switch off Motion
Blur under Render Properties.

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
  river reads the ferry's position and heading for the wake. Edit
  Tide's Long waves modifier for the long swell. The Tide material adds
  sixteen wave trains, the V at the bow, crossing waves inside it and
  the two jets of aerated water trailing the propellers.
* The sky, haze, wake and deformation graphs are made of Blender nodes.
  No handler, external simulation cache or auto-run script is required.

## Adjust the morning light

In Working lights, Softbox and Window edge move with the performance.
Their power and colour have keys. Adjust Exposure to shift a whole
track. The other lights stay with the street and the rooms.

* Morning silk, Sill reflected and Break in the clouds catch June’s bun
  and Felix’s curls at the open window. Their links exclude faces, hands
  and clothing.
* Library sill and Sun on the spines reach the plants and shelves in
  Mr Okafor’s room. Off the books lights him and the coffee. His red
  flannel follows the fabric UVs around the belt and cuffs.
* Glancing sun and Pavement return follow Ada’s wardrobe and satchel.
  The area lights on the avenue reach the tree canopy separately.
* Turn off Shop glazing in the Outliner to work on the price cards
  behind the five panes. The bread displays and the darker, backed
  door panels have independent finishes. Moving Bakery moves the glass.
* The 28 neighbouring windows have six panes each, parented to their bays.
  In Solid mode the glazing is wireframe. The upper and lower rows sit in
  separate recesses. Their reflections move as the camera rises.
* Along the avenue shares the direction of First light. It leaves the
  distant skyline out of the shadow calculation so Ada, the traffic and
  the trees can cast shadows onto the sunlit pavement. Rotate First light
  to change the direction on the pavement, the brickwork and the river
  together. Wet asphalt has separate controls for the exposed aggregate,
  wheel tracks and puddles. Flagstones and the granite kerb use their own
  grain and surface relief.

## Move the weather

The Cumulus volume in Weather begins 632 m above the set. Its material
reads two packed fields at each point along the viewing ray. Each holds
96 layers, sampled continuously through the bank. Density and optical
depth carry the density and the accumulated cloud cover toward the
sun, zenith and ground. Cloud turbulence carries the changing eddies.
Leave both images in Non-Color with Channel Packed alpha. Their fourth
channels are part of the data.

In the Volumetric clouds material, change the Easting and Southing
branches to vary the wind. Film seconds in that material, the World and
Tide control the three clocks. Select Cumulus in the Outliner. The box appears
as wire in the viewport. Its footprint is 33 km across. Keep the
camera's far clip at 32 km for the whole flight. A shorter clip can cut
off the back of the volume.

Sun on the waves follows First light, with separate energy and angular
size for water reflections. Open sky adds a broad fill to the ferry
and steelwork. Light linking keeps both lamps off the faces. To change
the distant haze, edit the shared River haze group.

For faster lighting tests, toggle the Weather collection's viewport
visibility or raise the viewport volume step rate in Cycles. Keep
Weather enabled for final frames.

## Render

Cycles uses its own shading, hair, lights, clouds and water. This is
an editable version of the shot, so small differences from the finished
film are expected. F12 renders a frame. Landscape and Portrait write
to separate preview folders. Save a copy before revising the performance.
Send-off.json contains both camera edits and the smaller moments from
the screening room. Its first and last fields include both Blender
endpoints. The in and out fields give half-open intervals in the movie.
