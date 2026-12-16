# The apartment

Open Apartment.blend in Blender 4.5 LTS. Everything needed for the
timeline lives inside the file, including the recorded voices, the set
artwork and the actors who appear in the selected scenes. The full
project opens on Felix reading the offer. A shorter selection without
the Prologue opens in the first included scene.

## Find a shot

* Choose Landscape or Portrait in the scene menu. The two cameras share
  the same actors, props and lights. Editing a gesture changes both views.
* Each marker names the first frame of a film. The Scene list text block
  gives the exact ranges for this edit. In the full project, the overture
  starts at frame 1 and the Prologue starts at frame 320. The side
  questions follow the main story. A selection starts at frame 1.
* The timeline runs at 30 fps. To match a frame in a movie, add its local
  frame number, starting at zero, to the scene's first Blender frame.
  The screening room gives this number for the full project.
* Press Space to play. The Video Sequencer has a packed stereo strip per
  scene, aligned to the first picture. Audio sync can skip pictures on a
  slow machine. Step with the arrow keys for precise animation work.

### Export the dialogue

Use stereo, 44,100 Hz, 16-bit PCM and a mixdown accuracy of 1,470 samples
for a sample comparison with the packed WAVs. Blender 4.5.1 can append a
copy of the last buffer to a standalone mixdown. The full project has
41,914 pictures, exactly 61,613,580 stereo sample frames. For a selection,
replace 61613580 below with the last frame number times 1470. This
command writes a second file ending precisely with the picture.

```sh
ffmpeg -i mix.wav -af atrim=end_sample=61613580 -c:a pcm_s16le dialogue.wav
```

## Change a performance

Choose the armature with the actor's name in the Outliner. In the NLA
Editor select an acting strip and press Tab to edit its action. Enter Pose
Mode to move joints. Key the face_ sliders on the armature to adjust
expression and speech. Press Tab in the NLA Editor again to leave the strip.
The actor's meshes carry separate visibility keys for entrances and exits.
Select the armature and look under Object Properties, Custom Properties,
Detail to see which edition of the cast is in this project. All four use
the same edition and the same names for the controls.

The preview opens in solid mode. Press Z and choose Rendered to inspect
the final materials. Toggle overlays from the viewport header to see bones
and selection outlines. Hide the City collection while blocking close shots.

The Props and furniture collection keeps doors on their hinges, the paper
on its lower edge and the chairs on the floor. Look in Object Data
Properties for the letter curl, the spoonful, the sandwich bite, the
kettle lid and the water stream. The teal mug has separate controls for
the water level and the moving ripples. The splash beads travel on their
own track. The four directional keys on the tumbler tip the water
surface, moving its contact with the glass at the same time.

On the letter, a curl of 1 bends the corners by 32 mm. Watch the top
edge in Morning when Felix puts the page down. The curve briefly exceeds
1 and dips below zero as the sheet springs back. Keep both sides of
that motion when editing the key.

The ice has a frosted outer shell with trapped air. Its Door and Window
material controls follow those same tilts. Below the waterline, rays
pass directly between ice and water. Chill on the Crystal material
regulates the condensation as the cube shrinks. The table material follows
the position and height of the Tumbler object to place its contact shadow
and caustic. To move the drink, move that object and the ice together.

Burner and Steam are Cycles volumes. Their wire boxes show the limits of
the simulation in solid view. The gas ring flickers on its own time
track. The Steam object follows the spout, trails the whistle as Felix
lifts the kettle, and moves to the surface in the mug during the pour.
The controls in each material travel with the project.

The letter and phone use separate visible objects for their changes of
artwork. Edit a screen or page in its packed image. The overture uses
the Clause, Subtitle and Cover nodes to introduce the lines of type and
turn the letter over.

## Dress and light the room

The tabletop and each board in the parquet have their own grain direction.
Use the Grain UV map and Pigment colour attribute to re-stain an individual
piece. Keep the thickness and bevel modifiers live to change the joints.

The Lustre attribute stores the original polish of each part, including
the keys, the metal trim and the lid of the kettle. Kiln and Glaze follow
individual tiles. Crust and Baker keep the holes and toast marks on each
slice of the sandwich when Felix takes a bite. The paper fibres follow
the letter through its curl. The vanilla in the carton and on the spoon
share a Softening slider. It picks up a sheen before the scoop subsides.

The dimmers are on the light data and the matching emissive materials.
The landing stays lit when the wall switch goes off. The freezer has a
door contact and a separate light for the spill. The laptop light moves
with the screen. To change the time of day, adjust the First light sun
and the Daybreak and Direct sun values on the Sky, Masonry and Apartments
materials. Each block of the City mesh has editable night, dawn and sun
colours.

The softbox illuminates the cast and the letter. Look under Light Linking
to change which objects receive a particular light. Street return fills
the wall behind June after dark. Paper return is the low card at Felix's
end of the table. Window air is a volume. In the morning its shafts of
sunlight respond to the window bars, the moving paper and the actors.

Record sleeves, From the sofa and Past the lampshade light the framed
photographs, wood, vinyl and fabric at the far end of the room. Parchment
light follows the lamp over the settee. Hall bounce stays on beyond the
doorway when the wall switch is off. By the hooks follows the switch.
Light linking keeps all six sources off the actors.

Each camera has its own compositor. The Distant light pass follows the
city materials, and Distance gate keeps their out-of-focus highlights
behind the foreground. Street defocus adds the extra blur needed for the
miniature at the back of the set. Fade controls the rise from black on the
opening title. Leave compositing on for a finished render.

## Change the shutter

Cycles integrates motion over 0.42 of a frame, centred on each picture.
At a cut the last picture looks back over half the exposure and the first
one looks forward. A one-frame insert has zero exposure time. Each scene
has its own stepped Shutter and Position keys. Move them along with the
cut points if you change the edit. Turn off Motion Blur under Render
Properties for sharp pose studies.

## Render a new angle

Make a copy of the project before changing the original performance.
Select the camera or its data in the Graph Editor to change placement,
focal length or focus. F12 renders the current view in Cycles. Both scenes
use the working lights of the horizontal setup. The two scenes write to
separate preview directories beside the file.

The project is an editable interpretation of the animation. Solid mode
simplifies colour and omits texture detail. Cycles adds the packed artwork
and materials. The finished films use their own hair, cloth, facial tissue,
water optics, atmospheric effects, lighting and finishing.

Apartment.json lists every camera cut. The first and last fields are
inclusive Blender frames. The in and out fields are zero-based local movie
frames with an exclusive end. Keep this file beside the project for the
screening room. Blender can open the project on its own.
