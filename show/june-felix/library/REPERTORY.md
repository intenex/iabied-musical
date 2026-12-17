# June & Felix · Cast

Each performer opens with a 22-second studio take. Press Space for playback.
Use F12 for the portrait light and painted materials. The solid view shows
the base pigments. Leave the Portrait lighting collection hidden in the
viewport. In the renderer, it supplies the paper sweep, camera and lights.

## Put a performance on the rig

1. Open a performer in Blender 4.5 LTS. File → Append → Performances.blend
   → Action. Choose a take named for that character. Keep Fake User on
   when appending several at a time so unused ones survive a save.
2. Select the armature in Object Mode. In the Dope Sheet, switch to Action
   Editor and choose that action. Set the end of the timeline to **Frames**
   from the action’s custom properties. The clips run at 30 fps.
3. Press Home in the 3D viewport to find the actor on their kitchen mark.
   The first movie frame is Blender frame 1. Entrance and Exit give the
   first and last visible frames. The performer holds their pose offstage.
4. To change a gesture, duplicate the action, select the armature and enter
   Pose Mode. Move **root** to reposition the actor. The **face_** controls
   are in Object Properties → Custom Properties on the armature. Each actor
   has 53 expression keys. The armature drives 31 of them, including gaze,
   speech and blinks. The fingers have individual joints.

June, Felix and Mr Okafor also have 42 corrective keys in **Lip detail**.
These capture the curl of a lip, the meeting of the two pads and changes
around the teeth as the jaw moves. Edit the named **Face** controls for
ordinary expression changes. When moving a syllable in time, box-select
both groups. The detail curves go with the mouth poses. Append a take
onto its matching performer from this edition.

Leave **Lip reference** muted. The portable rigs store the corrections as
small offsets from that key to keep the files compact. Removing it changes
the expression shapes.

## Put a performer in a room

Open a copy of Rooms.blend. File → Append → June.blend → Collection →
**June**. Turn off Instance Collections to edit the rig. Repeat for another
actor. The studio lights stay behind. Import actions as above. Clips with
the same scene number play together. Select an angle and adjust the light,
focus and props for your staging. Start from Apartment.blend for the original
camera moves, prop animation, timed lighting and dialogue.

These standard rigs are for blocking, new scenes and editing performances.
The fine film renders use added filaments, expression combinations and
moving cloth. The same actions fit both editions.
