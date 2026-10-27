# Homepage mouth and opposing light diagnosis

Wave 127 reviewed the actual Wave 126 opening desktop frame, opening/request samples, worried canonical frame, the Wave 124 film references, and the separate toy character references. The opening parent's broad purple-gray region extended from the nasal underside through the cheek and chin; it was much larger than the real mouth cavity. The worried frontal pose was cleaner. Film frames establish material and focal quality, not a specific family facial model.

The face and lip patches share the same freshly recomputed normal buffer. The cavity and teeth are separate, bounded meshes. No stale patch normal, mouth-colored cheek material, or shared cavity material was found. The existing jaw and lip topology tests passed without modification.

## Rejected C1 form experiment

C1 added actual adult oral/cheek support, tapering before the orbit, temples, and jaw outline. It changed upper oral surface normals substantially without touching pigment, lights, acting, or gaze. All 49 existing face/detail, gaze, sustained-acting, and body-contact tests passed. Nevertheless, the independent native-size review found the broad dark wedge effectively unchanged. Its added muzzle mass was therefore removed, and no regression test was added to preserve rejected geometry. The rig returned to SHA-256 `792a18a0549e5e4f0fbf0f4e03f50d34d8ce0d3deb423cd836a76211f9b329dd`. All 24 face/detail tests passed again after restoration.

## World-space lighting evidence

With that original rig restored, a pure Node geometry inspection reconstructed the actual paused chapter-0 pose at 5.2 seconds, including full body/head transforms. Representative vertices were selected near the oral plane, cheek, and chin. The dot products below compare their transformed unit normals with directions toward the actual light centers.

| Parent surface | World position | Warm-key center dot | Existing-return center dot |
| --- | --- | ---: | ---: |
| Upper oral plane | (-0.5636, 1.9769, 0.5262) | -0.3550 | 0.8533 |
| Near cheek | (-0.5167, 1.9908, 0.4061) | -0.5461 | 0.6120 |
| Chin | (-0.6140, 1.8840, 0.4762) | -0.4337 | 0.5070 |

The warm key is centered at (-2.2, 2.5, 2.15), with intensity 12.6. The opposing return is centered at (0.9, 2.05, 1.9), with intensity 1.2 and cool color `#c8d7ec`. The exposed parent surfaces turn away from the warm-key center while facing the much weaker return. The child's oral surface faces the warm-key center strongly (dot 0.9903), so simply raising a large return risks washing out the child and table.

These are center-direction measurements, not a full radiance integral over the finite rectangle, a shadow visibility calculation, or pixel acceptance. They explain the likely cause and guide the controlled render experiment.

## Controlled pixel diagnosis

Root captured four release-only diagnostic variants at the same C1 pose/camera, retained under `out/observatory-qa/one-hundred-twenty-seventh/`: `diagnostic-no-contact.jpg`, `diagnostic-no-sun.jpg`, `diagnostic-no-tint.jpg`, and `diagnostic-warm-return.jpg`. Removing contact shading, sun shadows, or the blue shadow-grade multiplier independently retained the broad dark wedge. A stronger warm opposing return removed it, while overlighting the child/table. This identifies opposing surface illumination as the highest-impact correction and rejects further blind muzzle inflation.

Final acceptance requires the tuned, focused room return to retain rounded cheek/chin modeling and skin color at the identical opening yaw, together with native phone, worried/request, blink, and ending checks. The diagnostic warm-return frame alone is not an accepted final lighting result or film-quality claim. The source renderer was not edited by the character-form investigation; root owns the final light change and verification.

No dependencies, builds, source-tree output directories, temporary scripts, downloads, or hosted jobs were created by this investigation. Only this diagnostic note remains; C1 geometry was removed.

## Rejected C2 light-plane placement

C2 retained the existing warm rectangular return, narrowed it to 0.55 × 0.8 m, placed its center at (0.1, 2.05, 0.75), and aimed it at (-0.56, 1.98, 0.526). Its intensity changed from 6 to 4.4 during recognition. The native concern frame exposed a sharp vertical light/dark division across the child's hair and face. This candidate is rejected.

Independent geometry inspection confirms that the light's one-sided plane passes through the child. At the held concern pose (chapter 2, 5.2 seconds), child skin vertices span signed plane distances of -0.2018 to +0.4274 m; at the held request pose (chapter 3, 5.8 seconds), they span -0.1770 to +0.4521 m. Three's retained LTC area-light shader explicitly returns zero behind the emitter plane. This explains an abrupt cutoff that cannot be removed by tuning surface color or facial form. The parent remains entirely on the emitting side in those samples. These measurements identify the geometric discontinuity; they do not measure its pixel severity.

## Rejected C3 near-field return

C3 moves that same existing return to (1.05, 2.05, 0.75), retaining its aim point, dimensions, warm color, light count and rendering passes. Its greater distance requires a different intensity: 26.5 before recognition, easing to 18 during concern. The empty-room branch remains at intensity 0.045 with its previous position, dimensions, aim and cool color. The light still follows the existing authored chapter clock; no new clock, shadow map, object allocation during updates, or service is introduced.

The independent finite sweep checked all mesh vertices under both complete head groups, including hair, eyes and ears. It sampled chapters 0–3 every 0.25 seconds from 0 through 90 seconds; response times 0–18 seconds every 0.25 seconds after request starts at chapter times 1.85, 6, 20 and 80 seconds; and a 1,000-second hold in each chapter. Across 1,740 fixtures and 222,135,360 transformed vertex evaluations, the minimum signed distance in front of the C3 emitter plane was +0.1470 m. The closest sample was the child's outer ear at the initial opening pose. This is substantial measured clearance for the tested fixtures, not an exhaustive mathematical proof over continuous time.

A separate 24 × 24 midpoint integration over the actual rectangle estimated direct diffuse influence at a representative transformed upper oral-surface vertex, using the actual vertex normal, emitter normal, inverse-square distance and positive surface/emitter cosines. Relative to C2, the C3 return predicts approximately 99.4% of the parent's opening oral illumination, 64.2% in the held concern pose, and 66.8% in the held request pose. The representative child oral vertex receives no positive diffuse contribution from the C3 return in those three samples; its normal faces the other way. These predictions motivated retaining opening readability while reducing the parent's pale concern appearance.

That integration excludes occlusion, the material's specular/LTC approximation, other lights, environment lighting, exposure, grading, camera visibility and perceptual quality. It is not rendered-image evidence. The two existing lighting tests passed freshly after C3, covering finite cue joins, held behavior, invalid clocks and the physical tablet emitter. Native review then rejected C3: the seam was gone, but the child's opening right cheek became a near-white flat region, and the shoulder lost form. The oral-vertex prediction missed the much stronger influence on other surfaces facing the close source. A later integration over every geometrically camera-facing head-mesh vertex predicted a C3 opening child peak near 39.6, against a parent oral value near 3.1. Those are direct-diffuse proxy units, not rendered luminance. C3 remains historical evidence, not an accepted solution.

## Rejected C4 opening overfill

C4 retains the same single source and aim point, moves its center to (1.05, 2.05, 3), and broadens it to 1.2 × 1.5 m. The intensity is 22.5 before recognition, easing to 14 during concern. The empty-room branch remains unchanged. Moving forward increases the child's distance from the source, reducing the large difference between the closest child cheek and the farther parent oral plane. It also removes the one-sided plane from both heads' acting region.

The comparison now examines every geometrically camera-facing mesh vertex under both complete head groups in the held opening, concern and request poses, rather than only an oral sample. A 10 × 10 midpoint integration predicts an opening child peak near 6.2 and 95th percentile near 5.5, substantially below C3's approximately 39.6 peak and 19.7 percentile, while retaining approximately 93% of the C2 parent oral return. These vertex percentiles depend on mesh sampling density; they are not surface-area percentiles. Camera-facing vertices can still be occluded by hair or another part of the head. The integral's previous material, occlusion, grading and perceptual limits still apply.

The existing two lighting tests passed freshly after C4. The updated plane sweep, complete head-distribution estimates and exact source hashes are retained alongside the C3 history in `out/observatory-qa/one-hundred-twenty-seventh/lighting-plane-review.json`. Its numerical predictions did not establish readable skin, rounded facial form, a preserved focal hierarchy or acceptance; native review supplied the subsequent finding below.

Native phone review then found that C4 removed the seam and cheek glare, restored coherent skin, and improved the adult's smile, but overfilled the paper, drawing hand, cardigan and sweater. C4 is rejected for that opening light balance. The retained source placement and size addressed the geometric and near-field problems; its intensity still needed reduction.

## C5 reduced return — native review accepted

C5 keeps C4's position, aim, dimensions, color, source count, rendering passes and empty-room branch. Only the existing intensity envelope changes: 15 before recognition, easing to 10 during concern, with the empty-room intensity still 0.045. The C4 finite head-plane clearance remains applicable because no geometry or source transform changes. No new vertex sweep is required for this intensity-only change.

Direct diffuse predictions scale linearly with source intensity: C5's opening return is two-thirds of C4, while the held concern/request return is five-sevenths of C4. The predicted child opening head peak decreases from approximately 6.22 to 4.15, and its vertex-based 95th percentile from approximately 5.50 to 3.66. These remain return-only numerical predictions with the same visibility, material and sampling limits; they do not establish paper, cloth or skin appearance. The two existing lighting tests pass freshly after C5, along with full TypeScript checking and the isolated production build.

Independent native visual review accepted C5 as a meaningful local mouth-light repair after inspecting 58 original homepage captures: four settled opening/concern views at desktop and 390 pixels, all 25 retained opening-motion frames, all 26 request-motion frames, the held phone request, and 320-pixel request/ending views. The parent’s oblique smile is clearer without the former muddy cheek-sized patch. Both characters retain coherent skin color, and neither the C2 plane seam nor C3 near-field glare recurs in these observations. The lower C5 return preserves more hand and cloth form than C4. The empty-room atmosphere remains intact.

The 120 opening observations cover literal chapter time 0.282–8.457 seconds; the 125 request observations cover chapter time 0.558–8.910 seconds and request time 0.282–8.633 seconds. DOM records precede their screenshots. The finite samples show observed turns, blinks, tablet contact and the approach to the support close-up; they do not establish continuous video quality, sustained frame rate, physical-device performance or novice comprehension. No captured browser errors or document overflow occurred in the checked views. Paper and skin remain fairly bright, and facial modeling, eye proportions and acting still fall short of the requested film-quality bar. Geometry, gaze, camera and choreography retain the previous implementation. Exact source bindings and the independent verdict are retained in the Wave 127 evidence directory.
