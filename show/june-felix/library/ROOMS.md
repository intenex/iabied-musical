# At home

Open Rooms.blend in Blender 4.5 LTS for a new June and Felix shot.
You start behind the table, looking past the pendant to the window.
The set includes the street, the sitting room, the landing, Ada’s hall
and the packed artwork. Measurements are in metres. The cast, their
dialogue and the original edit live in Apartment.blend.

## Set the scene

1. Select **At home** in the Outliner. In Object Properties, expand
   Custom Properties. Hover over any value and press I to set a key.
2. In **Angles**, select a camera and press Ctrl + Numpad 0 to make it
   active. Each lens has its own focus distance and stop. For the shot
   from the landing, set Front to 0.84. For the freezer insert, set
   Freezer to 0.954. Leave the other door at zero.
3. Use F12 for the finished light, city defocus and diffusion. The
   solid viewport shows the base pigments. The scene is set up for
   3840 × 2160, 30 fps, 16-bit RGB PNG and a nine-blade aperture.

## Light and time

**Sunrise** starts at zero for manual control. Set it to one and
scrub frames 1–1201 for a night in the apartment. The practicals
switch off at 446. After midnight is marked at 601, the first blue
in the windows at 929 and morning at 1201. The clock moves from
23:42 to 06:38 in 40 seconds. Return Sunrise to zero to restore
your manual values. The cue has its own action on **Light cues**.

| Control | What it moves |
| --- | --- |
| Lamps | Pendant, sconces, cooker lights, reading lamp, switch and reflected light |
| Sky | Window and room fill, street, sky and air |
| Sun | Direct sunlight on the furniture, floor and walls. Raise Sky first. |
| Bokeh | Extra spread of the miniature city lights in the compositor |
| Front | Front door and light from the landing |
| Casement | Window sash and its handle |
| Freezer | Door, interior lamp and cool spill on the kitchen |
| Hour, Minute | The starting time at frame 1. Use fractional minutes for seconds. |
| Rate | Dial seconds per second of playback. Use 1 for real time, 0 to hold. |

The front door takes priority where the two doors share floor space.
The second leaf approaches its stop as the front door opens. **Circuits**
carries the resulting positions and light levels. Key the controls on
**At home**, leaving Circuits free to follow them. Keep Rate constant
during a take. It multiplies elapsed time from frame 1.

## Use in another scene

For the same optics, start with a copy of Rooms.blend. To use your own
cameras and world, choose File → Append → Rooms.blend → Collection →
**June and Felix · Rooms**. Turn off *Instance Collections* to edit the
objects. The furniture, switches, moving parts, practical lights and
clock come together. The cameras, world and compositor stay with the
original scene. Set the new scene to 30 fps for the same clock speed.
The controls work with automatic script execution disabled.

Use Props.blend for individual handheld pieces. For a new performance,
append the cast from the character library. In a new scene, light the
actors for their new marks. The practicals and window light here are
set for the empty rooms.
