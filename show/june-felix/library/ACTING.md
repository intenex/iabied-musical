# Acting clips

These .blend copies open on a 22-second studio performance at 30 fps. Press
Space to play. The original rig files one folder up are kept in a clean
A-pose with unconstrained facial sliders.

Select the armature in Object Mode, change the Dope Sheet to Action Editor
and choose a clip for the performer. Frame 1 is the first frame of the
matching movie. Each action has its own frame range. Set the playback
range to that action when switching. For clips from the book, use Frame All
in the viewport. Both actors keep the original kitchen coordinates.

The root carries the path on the floor. The pelvis contains the change of
height. Body, hand and individual finger keys can be edited in Pose Mode.
The rig's Object Properties → Custom Properties has a set of face_ sliders
for lips, brows, gaze and eyelids. Each uses a built-in single-property
driver so one action controls the face and body. The On stage channel marks
entrances and exits. The rig holds its last pose while off stage.

To retime a word, select the **Face** and **Lip detail** curve groups
together. The 42 lipDetail keys on June, Felix and Mr Okafor capture
changes such as the corners turning inward on an O while the jaw stays
open. They can take positive or negative values. The **Lip edge** array in
that group keeps the top and bottom lips together near a moving corner.
It also shapes the inside of the mouth. On June and Felix the last 24
channels keep the pads level and guide them towards the teeth during
F and V sounds. They preserve the opening. Keep these curves with
the matching actor and edition. Edit the ordinary jaw, smile and tongue
sliders first. A change to the jaw alone can open a seal on an M or P.

These are editable performances on skinned models. The set, props, camera
work and sound remain in the films. The 3D renderer evaluates non-linear
expressions, cloth, lighting and contact geometry that a portable skeleton
and additive shape keys can only approximate.
