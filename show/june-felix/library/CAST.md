# June & Felix

## Pose a character

The Blender files include the painted meshes, packed textures, body rig,
facial controls and a portrait lighting setup. Each opens in an A-pose.
Units are metres. The timeline runs at 30 frames per second.

When both editions are present, `characters/detail` carries the extra
filaments, brow growth, eyelid folds, tooth bevels and fingertip surfaces
for close-ups. Both editions have the same bones, facial controls and
rest pose. Check the armature’s Detail property. Transfer an action by
name, without copying mesh indices between editions.

Choose the character's armature in the Outliner and enter Pose Mode.
Enable In Front on the armature to see the joints through the clothes.
Move the whole performer with the root. The centre, legs, arms and fingers
have separate bone collections. The 50 bones use forward kinematics.

Choose the Relax action on the armature in the Action Editor. Frame 1
starts in the bind pose, frames 25–49 hold a narrower stance with the
hands down, and frame 73 returns to the bind pose. Duplicate the action
before editing it to keep a copy of the original.

## Act with the face

Select Face and open Object Data Properties → Shape Keys. There are 53
controls. Use the sliders, or hover over a value and press I to keyframe it.

* Try warmth, listen, doubt, laugh, surprise or resigned on its own. Blend
  between two expressions for a change of thought.
* Each say_ key includes jaw, lips, teeth and tongue. Fade from one sound
  to the next. Aim for a total of one or less across the speech keys.
  Return to zero for rest and use say_MBP for a firm two-lip seal.
* Use blink by itself or blinkLeft and blinkRight for separate lids.
  The look directions are from the actor's point of view and include lid
  movement. Turn the head as well for large changes in direction.
* Use the isolated jaw, lip, cheek and brow keys for small adjustments.
  Combining several full-strength mouth poses can cause intersections.

The camera, paper sweep and lights live in the Portrait lighting collection.
It is hidden in the editing viewport. Use Render Image to see the setup or
enable the collection to adjust it.

## Move between applications

Each GLB holds a skinned character, material maps and named morph targets.
The light rig and Relax action are in the Blender edition. A glTF viewer
needs skinning, morph targets, vertex colours and tangent-space normal
maps for the full look. Use soft area lights and a cooler rim.

The film renderer evaluates all facial controls together and has its own
light transport, corneal refraction, hair response and cloth dynamics.
The portable materials approximate that look. Use the film source under
`show/june-felix` for exact re-renders.
