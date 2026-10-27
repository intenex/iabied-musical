# Homepage face detail evidence — Wave 124

This is an independent homepage face treatment. No film implementation, audio,
player, camera, pose, contact clock, globe fitting, eye aperture dimensions, or
gaze mapping was changed.

## Construction

- The existing continuous skin topology now places more rows immediately outside
  each upper and lower lid margin. A rounded upper roll (maximum 2.2 mm) and lower
  roll (maximum 1.5 mm) return smoothly into that same skin. The actual globe-contact
  boundary and both canthi retain zero added displacement.
- A thin dark warm contact edge, warm fleshy return and soft upper crease occupy
  those shared vertices. Their positions and pigment follow the same animated
  margin, including a full blink. There are no floating lashes, separate eyelid
  ribbons, or extra meshes. Normals remain shared across the retained patches.
- The existing eyeball shader adds a local soft upper-hood occlusion. Nine retained
  samples follow the actual animated upper lid; the falloff ends 16 mm below that
  margin and tapers away at the nasal corner. A matrix refreshed at draw time puts
  the eye surface in face coordinates after the gaze solver rotates the globe.
  The shadow therefore stays under the skin hood while the iris moves. The lower
  white, globe, iris size and gaze remain intact. Each eye retains its own uniforms
  and shares an explicit shader program cache key; no additional draw call results.
- A wider single vermilion seam and warmer lip pigment make the existing curved
  mouth surface more readable. Both lip patches use the authored lip material
  response: parent roughness .60 / specular intensity .24; child .62 / .22. Their
  previous skin-clone override (.84 / .12) is removed. Neither lip adds clearcoat.
- Mouth topology retains the established jaw and commissure spacing. An attempted
  denser mouth neighborhood failed the existing largest-jaw triangle-orientation
  test and was removed before visual review.

The candidate retains 11 face meshes per character. Master skin topology contains
9,219 vertices / 18,264 triangles for the parent and 9,225 / 18,252 for the child.
No additional textures, dependencies, remote services, persistence or jobs are used.

## Verification

Pinned Node 22.23.0, `--import tsx --test`, against
`family-face.test.ts` and `family-face-detail.test.ts`: **22 tests passed**.
These checks include real ray/triangle blink occlusion and oblique story-camera
coverage, globe burial outside the aperture, outward orbital triangles, mobile
lip/commissure orientation at the largest jaw poses, brow contact, shared skin
buffers, retained bounds and unchanged iris mapping. New checks cover smooth
zero-lift attachments, the lip material response actually used by both patches,
and the real retained shader samples and face transform through globe rotation
and backward seeks, including compilation after the pose has already changed.

The implementation test result establishes geometry and material invariants.
Rendered native-size acceptance remains the responsibility of the root capture
and independent visual review; this document does not claim movie-quality parity.

## Retention

This face-detail work created no build output, downloads, temporary scripts or
disposable artifacts in the source checkout. Source, tests and this diagnostic
note are retained; root-owned candidate renders and release evidence are managed
by the root task.
