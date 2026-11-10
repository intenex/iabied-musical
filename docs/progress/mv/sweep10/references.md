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

---

## Shared: materials

The brief's second class is "plastic materials: one colour and one roughness per object". The fix is the same in every medium: the right base values, detail at three scales, roughness that varies, bevelled edges, and an environment worth reflecting.

### 1. Filament's material guide (Romain Guy and Mathias Agopian, Google) [read]
https://google.github.io/filament/Filament.md.html

The clearest written account of the physically based material model three.js also uses, with the reasoning and reference numbers. What I took from the text:
- **Metals carry their colour in the specular.** Base colour for a metal is its reflectance: gold (1.00, 0.85, 0.57), brass (0.98, 0.90, 0.59), copper (0.97, 0.74, 0.62), aluminium (0.91, 0.92, 0.92), silver (0.97, 0.96, 0.91), all sRGB, all bright (170 to 255). A dark "brass" is wrong; darken it with dirt and oxide, which are not metal.
- **Non-metals reflect about 4%** (index 1.5). Water 2%, skin 2.8%. Never below 2%.
- **Clear coat** is a second, always smooth-ish, non-metal layer over the base: lacquer, car paint, varnish, glazed ceramic, a soda can. The base keeps its own roughness under it.
- **Anisotropy** stretches the highlight across the brushing direction; it needs a tangent that follows the brushing (around a lathe-turned part, along a brushed plate).
- **Cloth** drops the usual specular for a sheen lobe that lights up at grazing angles. Velvet: dark base, colour in the sheen. Cotton and denim: colour in the base, sheen at the base's brightness.

### 2. three.js `MeshPhysicalMaterial` [read]
https://threejs.org/docs/pages/MeshPhysicalMaterial.html

The levers, with the values I'd start from per medium:

| Surface | Settings |
|---|---|
| Lacquered wood, enamel, glazed card | `clearcoat` 1, `clearcoatRoughness` 0.05 to 0.15, base `roughness` 0.5 to 0.7 with grain in it |
| Brushed brass or steel | `metalness` 1, `roughness` 0.25 to 0.4, `anisotropy` 0.6 to 0.8, rotation along the brushing |
| Polished chrome or a pinball | `metalness` 1, `roughness` 0.03 to 0.08, and a rich environment |
| Felt, velvet, thread, wool | `sheen` 1, `sheenRoughness` 0.4 to 0.6, `sheenColor` a lighter tint of the base, base `roughness` 1 |
| Paper and card | `roughness` 0.85 to 0.95, `sheen` 0.2, a fibre bump; coated stock adds `clearcoat` 0.3 at roughness 0.3 |
| Glass over a gauge or a phone | `transmission` 1, `thickness` to scale, `ior` 1.5, `roughness` 0 to 0.05, plus smudges in the roughness |
| Wax, ice cream, thin paper, skin edges | no built-in scatter: add the back-light term from "Hands and skin" below |
| Cellophane, oil, soap film | `iridescence` 1, thickness 100 to 400 nm |

Pitfalls: the docs say plainly that the material needs an environment map; each extra lobe costs shader time (clearcoat and sheen are cheap, transmission is not: it adds a full extra scene pass per render, times our sub-frame count, so use it on one hero only and fake the rest with an opaque glossy shell and a fresnel-weighted `opacity`).

### 3. *Toy Story 4*'s antique store, fxguide [read; captions only, the stills didn't load]
https://www.fxguide.com/?p=248971

The closest big-studio work to "a miniature world shot with a macro lens". From the article:
- **Dust is a dial.** A layer of dust over the whole set, turned up or down per scene. A before and after pair in the article is captioned as dust control.
- **Scale comes from small flaws.** Slight bends and visible welds on a metal grid are named as what makes the toys' size believable.
- **Wear is procedural.** One toy's ageing and wood grain were written as procedural textures so artists could iterate fast.
- **Practical lights are calibrated first** (colour temperature and intensity per bulb), then the shot is exposed for them, then lamps are switched off or a sunbeam added for mood. Day and night were mostly an exposure change.
- **Bokeh comes from the render**, not from a post blur.

Build it here: a per-film `DUST` constant (0 to 1) that (a) lightens and roughens upward-facing surfaces by `smoothstep(0.6, 1.0, normal.y) * DUST`, (b) adds a few dozen instanced fibres and specks on horizontal surfaces near the hero, and (c) thickens in corners. Keep it at 0.1 to 0.25; more reads as neglect.

### 4. Detail at three scales without texture files [known: Inigo Quilez's "texture repetition" and Ben Golus's "Normal Mapping for a Triplanar Shader"; both sites refused my fetches this session]
https://iquilezles.org/articles/texturerepetition/ and https://bgolus.medium.com/normal-mapping-for-a-triplanar-shader-10bf39dca05a

The recipe these two articles support, as I know them:
- **Three scales, always.** Large (blotches a third of the object wide that shift colour by 3 to 6% and roughness by 0.1), medium (the grain: wood rays, weave, brush marks, paper fibre, casting pits), small (sparkle, pores, dust, only within about a metre of the lens).
- **Roughness variation reads more than colour variation.** Fingerprints, wipe marks and handling wear change only the gloss. A low-frequency noise of plus or minus 0.1 on `roughness` plus a few smeared ellipses near where a hand would touch is the single cheapest "real" cue on brass, glass, lacquer and phone screens.
- **Triplanar projection** (sample the detail along x, y and z and blend by the normal) puts grain on any procedural mesh with no UVs. Blend normals with the "whiteout" method from the Golus article, not a plain mix, or detail flattens on the diagonals.
- **Break repetition** by offsetting or rotating the pattern per cell and blending across cell borders (the Quilez article's cheap variants cost 2 to 4 samples).
- **Bevel every edge.** No real edge is sharp; a bevel of 1 to 2% of the part's size catches a thin highlight line that defines the form. On procedural geometry add the bevel in the mesh; for wear, lighten and roughen the bevel faces.
- Pitfalls (shimmer): any detail finer than about 2 pixels must fade out. Multiply bump strength by `smoothstep(1.0, 0.25, fwidth(p * freq))`. Bump on glossy surfaces sparkles frame to frame; widen the highlight where normals vary: `rough = sqrt(rough*rough + min(0.18, 2.0 * (dot(dFdx(n), dFdx(n)) + dot(dFdy(n), dFdy(n)))))`. Our sub-frames help, but check the two-second clip.

### 5. Light the reflection, not the object: *Light: Science and Magic* (Hunter, Biver, Fuqua) [known: a book, not online]
The standard text for photographing metal and glass. Its core idea: a polished surface shows only what it reflects, so you light it by placing large bright shapes where the surface "looks". A long strip box makes the clean bright line down a brass tube or a chrome ball; glass is drawn either by bright edges on a dark field or dark edges on a bright field.

Build it here: our one `RoomEnvironment` gives every film the same anonymous room. For each film's hero metal and glass:
- Render the film's own set into a cube once per shot (`THREE.CubeCamera` at the hero, then `PMREMGenerator.fromCubemap`) and assign it as that material's `envMap`. Now brass reflects the stars, the pinball reflects the playfield, the phone reflects the bokeh.
- Add **light cards**: two or three emissive rectangles (a long strip, a big soft square, a small hot disc) on a layer only the cube camera sees. Position them so the highlight runs along the form.
- Pitfalls: a cube from one point is wrong for big flat mirrors (use `Reflector` for floors, see Nos. 09 and 17); re-render the cube only on cuts, never per frame, and never per sub-frame.

### If you only do three things
1. **Give metal and glass something to reflect**: a per-film cube with light cards.
2. **Vary roughness** at large and medium scale on every hero surface, and bevel its edges.
3. **Pick the right lobe**: clearcoat for lacquer and enamel, sheen for cloth and paper, anisotropy for brushed or turned metal.

---

## Shared: optics

We already have true thin-lens depth of field, bloom, halation, a filmic curve and grain. The brief says they are "generic". These references are about making each one specific.

### 1. Halation, Dehancer's article [read]
https://www.dehancer.com/learn/article/halation

What it says: halation is a local red-orange halo around bright sources, speculars and hard contrast edges, caused by light scattering back through the film; it sits alongside bloom and the two are meant to be used together. Their controls separate a **source limiter** (how bright a pixel must be to cause it), a **local radius** (the tight halo), and a **global** term (a faint warm lift in mid-tones, mostly noticed on skin).
- Today ours is the bloom buffer tinted (1.0, 0.28, 0.12): the same width as bloom, so it reads as "orange bloom".
- Take: halation is **tighter than bloom and hugs the edge** of the hot thing; bloom is wide and neutral. A neon tube, a filament, a candle flame and a white intertitle letter each get a thin red-orange rim just outside the white.
- Build (**shared wish**): a second, small blur (radius about 0.3 to 0.6% of frame height) of the image above a high threshold (about 1.5 times white), tinted (1.0, 0.35, 0.15), added before the tone curve. Pitfalls: on large bright areas (a pale paper sky, No. 01) it turns the whole edge pink, so gate it by local contrast or lower it per film; it must never tint lyric type that is meant to be white.
- Film-local now: put the rim in the emitter itself. A tube or bulb shader can add a narrow red-shifted skirt outside its core.

### 2. *Stranger Things* main titles, Art of the Title (Michelle Dougherty, Imaginary Forces) [read] [frames]
https://www.artofthetitle.com/title/stranger-things/

What I saw: nine frames of huge hollow red letterforms drifting across black, each stroke a hot thin line with a soft red skirt, small white credits between them. In the interview the designer says they studied 1980s optical titles "looking for the mistakes": light passing through a film mask gives soft, slightly uneven edges, tiny grain inside the letters, colour that shifts as a title fades down (theirs goes red in the fade), and a faint jitter in the light. They shot light through a real film mask as reference and rebuilt it digitally, with scanned 35 mm grain on top. A veteran title designer warned them not to overdo it: 1980s opticals were smooth.
- Take, for any glowing type or emitter: uneven edge, grain inside the bright area, a colour shift on fades, and **slow, fluid motion**. It is flashy without a single flash.

### 3. Bokeh that looks like a lens [read: Toy Story 4 article above; search summaries of optical vignetting write-ups, including Richard Rosenman's]
https://richardrosenman.com/elevating-photorealism-why-cats-eye-bokeh-optical-vignetting-are-essential-for-after-effects-compositors/

- *Toy Story 4* got its bokeh from the render and chose depth of field per shot by hand. We do the first already; do the second on purpose (below).
- Real out-of-focus highlights are not flat discs. Toward the frame edge the lens barrel clips them into lemon shapes whose long axis is tangent to a circle round the centre; wide open they have a slightly brighter rim; stopped down they take the shape of the blades.
- **Our pitfall:** with 8 to 16 aperture samples, a small bright point out of focus becomes 8 to 16 dots, not a disc. That is why `dust.ts` draws particles that blur themselves from `cin.lensUniforms`.
- Build (film-local): draw every small bright background light (No. 11's city, No. 17's far signs, No. 09's bulbs, No. 02's lamps, No. 06's bright stars) as a sprite sized by `uCoC`, and shape the sprite: disc with a rim 15% brighter than the middle, clipped by a second disc offset toward the frame centre by `0.35 * r * distance from centre` (the lemon), with a faint blue-yellow fringe on opposite sides. For a "vintage" film use a 6- or 8-blade polygon.
- **Focus with intent:** name `FOCUS_A`, `FOCUS_B` and the pull's start word in the section file; ease over 0.5 to 0.8 s; land the pull on the sung word. Tie field of view to focus by 1 to 2% (real lenses "breathe"); it is tiny and it removes the CG stillness. Keep the lyric's subject plane inside the sharp zone.

### 4. Grain: "Realistic Film Grain Rendering" (Newson, Delon, Galerne; IPOL 2017) [read: abstract page only]
https://www.ipol.im/pub/art/2017/192/

The paper models grain as actual silver grains, which is why real grain is not noise added on top. What follows is from my knowledge of the paper and of film scans:
- Grain is **strongest in mid-tones**, nearly absent in clipped white and weak in deep black; it is slightly soft (a grain is bigger than a pixel at 1080p); colour film has three independent layers, so there is a little chroma in it.
- Build (**shared wish** if not already so): amplitude times `4 * L * (1 - L)` on tone-mapped luminance, a 1.5 pixel blur of the hash, chroma at a third of the luma amplitude, hashed on (pixel, frame number). Per film: 0.03 to 0.05 for clean media (enamel, pastel, phone), 0.06 to 0.08 for the silent film and the lab.
- Pitfalls: per-pixel white noise at 0.06 costs video bitrate and turns to blocks in the HLS ladder; an earlier grain hash here made a grid pattern (see `docs/08-quality-bar.md`), so look at a flat grey frame at 400%.

### 5. The tone curve and hot colours [known: three.js `AgXToneMapping`, after Troy Sobotka's AgX]
https://threejs.org/docs/#api/en/constants/Renderer

The point for this sweep: a saturated emitter must go **white at its core** and keep its colour only in the falloff around it. A neon tube that is flat saturated pink from edge to edge is the main reason it reads as drawn. Check each film's emitters (Nos. 17, 09, 14, 02, 10): drive the core to 4 to 10 times white in linear light and let the curve take it to white. If the core clips to a pure primary instead, mix 15 to 30% white into the emitter's centre by hand.

### If you only do three things
1. **Hot cores, coloured skirts**: every emitter white in the middle, colour in the falloff, a thin warm halation rim.
2. **Shape the bokeh of small lights** as sprites (rim, lemon clip at the edges), and pull focus on a named word.
3. **Grain by tone**, soft, and checked on a flat frame for pattern and boil.
