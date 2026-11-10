# Sweep 10 references: what to study, what to take, how to build it

For every graphics builder. Read the shared topics once, then your film's section. Written by the reference researcher, 2026-11-10; sections land in the order of the [brief](brief.md) (shared topics, then 18, 04, 11, 02, 17, 16, then the rest).

**How to read an entry.** Each reference says how I checked it:
- **[read]**: I opened the page in this session and read it.
- **[frames]**: I looked at its stills or frames in this session.
- **[known]**: I could not open it (blocked, video only, paywall) and describe it from prior knowledge. Check it yourself before leaning on a detail.

Links only. Nothing from these sources is copied into the repo; the notes are my own words. Don't download the videos; watch them in a browser.

**Our renderer in one paragraph** (so the build notes make sense): `src/cinema/cinema.ts` averages 8 to 16 sub-frames per frame across the shutter and a thin lens (a golden-angle spiral over the aperture disk, R2 pixel jitter), then bloom, halation, a filmic curve, grade, aberration, vignette and grain. The environment is one PMREM of three.js's `RoomEnvironment`. Shared files belong to the look lead; where a note below needs a shared change it says **shared wish**, and everything else can be done inside a film's own files.

## Contents

- [Shared: light for miniatures and tabletop](#shared-light-for-miniatures-and-tabletop)
- [Shared: materials](#shared-materials)
- [Shared: optics](#shared-optics)
- Shared: hands and skin, lyric type (landing next)
- Films: 18, 04, 11, 02, 17, 16, then 14, 10, 07, 05, 09, 01, 03, 06, 08, 12, 13, 15, 19 (landing in that order)

---

## Shared: light for miniatures and tabletop

The brief's target is "a real miniature set, lit and filmed by a good cinematographer with a macro lens". The two best sources are the people who do exactly that for a living: stop-motion directors of photography. Ranked.

### 1. *Isle of Dogs*: "Animal Kingdom", American Cinematographer (Tristan Oliver, director of photography) [read]
https://theasc.com/articles/animal-kingdom-isle-of-dogs

What the article describes (I read the text; the page's stills didn't load for me):
- **Eye lights.** A power LED inside a ping-pong ball, mounted on the camera close to the lens axis, on a dimmer. It gives each puppet a small round catchlight and a breath of fill. Flat light made faces hard to model, and this was the fix.
- **Practicals that really light the set.** Lanterns were cast resin with 12 V tungsten bulbs on dimmers, chosen over LEDs because tungsten goes warmer as it dims. Miniature 1-inch Fresnels on stands gave hard light at puppet scale.
- **A lit wall behind the subject.** In the sake bar the main source is a sheet of milk Perspex behind coloured bottles, lit from behind by bounced light. The subject is drawn by the bright soft plane behind it.
- **Lifting the black.** A spot aimed straight down lights the floor where the action is; LED strips hidden under a rear platform keep the back of the set from going to nothing.

Build it here:
- **Catchlight:** a small emissive disc or sphere parented to the camera, 2 to 4 degrees off the lens axis, visible only in reflections (keep it out of the camera's view frustum, or put it on a layer the main camera skips and a `CubeCamera` sees). For eyes and glossy props without a cube camera, add a `PointLight` at the same spot with intensity about 3 to 5% of the key and `castShadow = false`: it adds a specular dot and almost no diffuse.
- **Warm-when-dim practicals:** drive a practical's colour from its intensity. `T = mix(1900 K, 2900 K, level)`, convert to RGB once in the section file, and use the same colour for the emissive mesh and its `PointLight`. A dimmed bulb that stays white reads as an LED and as CG.
- **Lit backing:** a big emissive plane (or a `RectAreaLight` plus an emissive card of the same size) one or two set-depths behind the subject, at 0.3 to 0.6 of key brightness. It fixes "subject in a black void" (Nos. 02, 10, 11, 17) at almost no cost. Pitfall: `RectAreaLight` casts no shadows in three.js; pair it with a shadow-casting spot from the same direction at low intensity if you need the shadow.
- **Floor pool:** a `SpotLight` from directly above with a wide penumbra (0.6 to 1.0) so the subject stands in a pool that falls off to dark at the frame edges. This is the cheapest way to make a floor read as a floor.

### 2. *Guillermo del Toro's Pinocchio*: "How does cinematography work on a stop-motion film?", befores & afters (Frank Passingham, director of photography) [read]
https://beforesandafters.com/2022/12/14/how-does-cinematography-work-on-a-stop-motion-film/

What the interview describes:
- **One hard source as key, everything else bounced.** Tungsten units only for the key; all fill is indirect.
- **Key and fill swap temperature to change the mood.** Home scenes: a warm, rosy key. When the boy is alone in town the key turns cool blue and the fill goes warm, and the same church reads austere.
- **Light that moves so little you feel it, not see it.** To imitate passing cloud, a key drifted slightly over a shot. For a sunrise the key tracked 7 to 8 feet over about 10 seconds; less than that read as nothing.
- **Gobos.** The afterlife scenes use printed acetate patterns moving in opposite directions in front of the key, and coloured light raked low across sand.
- **A colour script**, tested before the shoot; lighting crews could vary fill colour only inside set limits.

Build it here:
- **Key to fill ratio:** key 1.0, fill 0.2 to 0.3, from a large bounce (a `HemisphereLight` tinted with the set's floor colour, or a `RectAreaLight` aimed from the fill side). Never two shadow-casting lights of similar strength: double shadows are the fastest tell of CG.
- **Temperature contrast:** pick a key and fill pair 1500 to 2500 K apart and name both as constants at the top of the section file (`KEY_K`, `FILL_K`). Swap them on the story's turn.
- **Breathing light:** multiply key intensity by `1 + 0.02 * noise(t * 0.15)` (a smooth value noise of the frame time, never `Math.random()`). Two percent is enough. Candle and fire: see No. 07.
- **Cookie on the key:** `SpotLight.map` takes a texture and projects it through the light. Draw a soft blotchy canvas once (three or four blurred dark shapes on white) and assign it. A flat grey wall or board (Nos. 04, 16, 18) gains shape immediately. Pitfalls: `SpotLight.map` needs `castShadow = true` to project in current three.js; a high-contrast cookie on a moving light crawls, so keep the cookie blurred and the light still or very slow.

### 3. Soft shadows from the sub-frames we already render: drei `AccumulativeShadows` and `RandomizedLight` [read]
https://drei.docs.pmnd.rs/staging/accumulative-shadows

What it is: a helper that re-renders the shadow map many times (40 to 100) with the light jiggled inside a small area and averages the results. The docs' pictures show what this buys: shadows that are sharp at the contact point and widen with distance, with soft occlusion gathering under objects, the look of an offline renderer.

Why it matters here: our renderer already averages 8 to 16 sub-frames per frame. **Move the key light to a different point on a small disc for each sub-frame and the accumulated frame has a true area-light penumbra for free.** No new pass.
- Build (**shared wish**, or film-local if your section has a per-sub-frame hook): give the key a `radius` (0.5 to 3% of its distance for a hard sun or Fresnel, 5 to 15% for a soft box). For sub-frame `k` of `n`, offset the light on a disc by the same golden-angle spiral the lens uses, with a different rotation so lens and light samples don't line up.
- Pitfalls: with only 8 samples a wide light shows 8 stepped shadow copies. Keep three.js's `PCFSoftShadowMap` on with `shadow.radius` 2 to 4 so each copy is already blurred, and raise the shadow map to 2048 or 4096 for the hero. Use the same offsets every frame; a pattern that changes per frame makes shadows shimmer. The shadow camera must be refitted, or made large enough, to cover the jitter.

### 4. Contact shadows and occlusion: N8AO and Bend Studio's screen-space shadows [read]
https://github.com/N8python/n8ao and https://www.bendstudio.com/blog/inside-bend-screen-space-shadows/

- N8AO is a drop-in ambient occlusion pass for three.js built for stability. Its README gives the settings: `aoRadius` one or two orders below scene scale, `intensity` 2 (subtle) to 5 (strong), `distanceFalloff` 1, 16 samples at medium and 64 at high quality, optional half-resolution. It tints occlusion with a `color`, which should stay dark but can lean to the set's bounce colour.
- Bend Studio's note (short; the detail is in the SIGGRAPH 2023 talk it links) describes marching the depth buffer a short way toward the light per pixel to catch the small contact shadows that shadow maps miss: under a chess piece's base, under a card's edge, where a prop meets a desk.
- Build: both need scene depth and so belong in the shared pipeline (**shared wish**, the look lead's list already has them). The cost multiplies by the sub-frame count if run per sub-frame; run occlusion once per frame on the centre sub-frame's depth and multiply it into the accumulated colour before bloom.
- Film-local today, no pass needed: **a blob under everything.** A flat quad just above the floor under each prop, `MultiplyBlending`, a radial gradient texture that is about 0.45 dark at the centre and 0 at 1.3 times the object's footprint, `depthWrite = false`. For walls and corners, vertex-colour or bake a dark gradient into the last 5% of each surface where it meets another. Stop-motion sets look grounded because every joint collects shadow and dust.
- Pitfalls: screen-space occlusion draws dark halos around objects in front of far backgrounds (cut with distance falloff), can't see what is off-screen (edges of frame lighten), and flickers under thin geometry (wires, paper edges). Check the two-second clip.

### 5. Haze and beams: "On Shaping Light", Maxime Heckel [read]
https://blog.maximeheckel.com/posts/shaping-light-volumetric-lighting-with-post-processing-and-raymarching/

What the article shows: light cones through arched doors with shadowed columns cutting dark slots in the beam, and a star behind asteroid rings. It is a post pass that marches each pixel's view ray up to scene depth, tests each step against the light's cone and the light's shadow map, weights by a Henyey-Greenstein phase function and accumulates with Beer's law. Blue-noise offset on the ray start let the author drop from 250 steps to 50 with a ten times larger step and no visible banding.
- Take: beams need **occluders inside them** to read (the dark slots are what sell it), a **phase function** so the beam brightens when you look toward the light, and **low density** (the asteroid scene uses fog 0.02).
- Build here: a per-film raymarched volume on a box mesh (we already do this for the theatre in No. 03) with 24 to 48 steps. Because we average sub-frames, jitter the ray start per sub-frame with the R2 sequence instead of blue noise: the banding averages away with no noise left. Pitfalls: the shadow-map lookup inside the loop is the cost, so use a 512 depth target; noise in the fog must scroll with frame time only; at 9:16 the beam can cross the lyric band, so cap its brightness there.

### If you only do three things
1. **One key with shape.** A spot with a soft cookie and a wide penumbra, fill at a quarter, and a pool on the floor. Name `KEY_*` and `FILL_*` at the top of the section.
2. **Ground everything.** A multiply blob under every object now; switch on the shared occlusion and jittered-key penumbra when the look lead ships them.
3. **Light something behind the subject.** A lit backing plane or an under-lit rear edge, so black is never empty.
