# The apartment

Open Apartment.blend in Blender 4.5 LTS. Everything needed for the
timeline lives inside the file, including the recorded voices, the set
artwork and the four actors. The project opens on Felix reading the offer.

## Find a shot

* Choose Landscape or Portrait in the scene menu. The two cameras share
  the same actors, props and lights. Editing a gesture changes both views.
* Each marker names the first frame of a film. The Scene list text block
  gives all 36 ranges. The overture starts at frame 1. The first dialogue
  scene starts at frame 320. The side questions follow the main story.
* The timeline runs at 30 fps. To match a frame in a movie, add its local
  frame number, starting at zero, to the scene's first Blender frame.
  The screening room can show that number for the current picture.
* Press Space to play. The Video Sequencer has a packed stereo strip per
  scene, aligned to the first picture. Audio sync can skip pictures on a
  slow machine. Step with the arrow keys for precise animation work.

### Export the dialogue

Use stereo, 44,100 Hz, 16-bit PCM and a mixdown accuracy of 1,470 samples
for a sample comparison with the packed WAVs. Keep the first 61,613,580
stereo sample frames, exactly 41,914 pictures. Blender 4.5.1 can append a
copy of the last buffer to a standalone mixdown. This command writes a
second file ending precisely with the picture.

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

The dimmers are on the light data and the matching emissive materials.
The landing stays lit when the wall switch goes off. The freezer has a
door contact and a separate light for the spill. The laptop light moves
with the screen. To change the time of day, adjust the First light sun
and the Daybreak and Direct sun values on the Sky, Masonry and Apartments
materials. Each block of the City mesh has editable night, dawn and sun
colours.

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
