# Homepage orbital form — wave 125

This is a geometry and iris-proportion pass on the homepage family. The protected film, songs, audio, player and render implementation are outside this change. No additional textures, dependencies, passes, jobs or hosted usage were added.

## Diagnosis

The wave 124 native screenshots show a broad white capsule in the child eye-leading look and the parent turn. The iris is near the corner even when its center is numerically inside the eye. The old adult opening was 146 mm wide against a 78 mm full height; its sphere radius was 170 mm. The child opening was 150 mm wide against 87 mm height on a 150 mm sphere. This made a wide white span on a comparatively flat surface.

The UV and physical rotation are consistent: UV `(0.5,0.5)` lies on the opening axis, while the fitted sphere center is medial and below that axis. The gaze controller deliberately calibrates that radial normal, rotates the retained sphere around its fitted center and cancels the authored UV offset. Existing reconstruction tests independently recover the painted pupil and the optical ray. No double movement or sign error was found. The center-only gaze bound does allow iris clipping during large turns; this change retains that behavior and the same attention targets, head participation and explicit optical residual rather than changing the story's gaze direction.

## Form changes

| Proportion | Adult before / after | Child before / after |
| --- | --- | --- |
| Aperture half-width | .073 / .064 | .075 / .066 |
| Globe radius | .170 / .138 | .150 / .130 |
| Upper / lower height | .046/.032 → .047/.029 | .052/.035 → .052/.032 |
| Lid arch power | .55 / .60 | .51 / .56 |
| Iris radius in texture pixels | 59 / 67 | 62 / 70 |

The narrower, rounder opening wraps the more curved sphere. Upper openness remains for the welcoming expression, while less lower white is exposed. The fit is solved again against the actual facial perimeter; maximum perimeter error is 2.47 mm adult and 2.83 mm child, within the retained 3.5 mm invariant. The eye line, outer head profile, brow/cheek expression, mouth and contact envelope remain authored as before. Physical iris size is now .05234 adult and .05277 child. One shared normalized iris-radius function supplies both the painted texture and rig metadata.

## Same-camera baseline comparison

The comparison imported the frozen baseline directly from `/Users/intenex/.codex/local-builds/iabied-observatory-release-zg7h0qax` (root reports HEAD `36f9b8ed`) and the source candidate, with no source copies. **Both used the baseline camera** at every fixture. A 149-point uniform disc over 90% of the painted iris was reconstructed onto each retained sphere. A point counted only if the camera ray hit that front sphere point and no skin triangle was closer. The counts include actual gaze, head orientation, near/far eye and occlusion.

| Opening time | Adult baseline → candidate, left/right | Child baseline → candidate, left/right |
| --- | --- | --- |
| 1.85 | 80/78 → 72/76 | 93/90 → 77/75 |
| 2.20 | 72/74 → 62/63 | 93/90 → 76/75 |
| 2.55 | 70/72 → 60/60 | **20/90 → 33/73** |
| 3.22 | 66/60 → 55/57 | **21/85 → 39/71** |

Counts alone fall when a physically larger iris extends behind the lid. Multiplying the visible fraction by squared physical iris radius gives a uniform UV-area index: all inspected eyes improve, with the child's worst far eye improving approximately 2.10× at 2.55 and 2.37× at 3.22. The smallest opening gain is about 3% on the child's near eye at 2.55. This is a geometric area diagnostic, **not** a projected pixel-area measurement or an art-acceptance claim. Request fixtures at chapter 3 time 3.5 and time 18/response 5.7 also increased this index for every eye. The child far iris remains partly occluded, so native phone pixels still decide whether the capsule issue is sufficiently resolved.

## Verification

All pre-existing face, detail and gaze tests were retained without weakened thresholds. The final orbital-worker combined run passed 32/32 face, detail and gaze tests after both new regressions. Root performs the independent full-project and rendered verification.

The new iris-area test covers opening times 1.85, 2.20, 2.55 and 3.22, checks both eyes and fails the old far-eye counts at the two worst turns. The new closure test checks the center and eight points across 85% of the larger iris, both lateral/downward authored UV extremes and oblique view slopes −.25/0/.25. Real skin must precede the actual globe at every point. Existing outward triangle, spherical fit, aperture coverage, orbital skin burial, replay/seek, optical target and closed-blink tests also pass.

Native screenshot and motion review belongs to the root/independent art critic. No final film-parity, full timing-quality or sustained performance claim is made here. No build, typecheck, Git operation or browser session was run in the source checkout by the orbital worker. Only small source/test/document edits were created; no task-owned intermediates require cleanup.
