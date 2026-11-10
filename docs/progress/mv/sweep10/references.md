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
- [Shared: hands and skin](#shared-hands-and-skin)
- [Shared: lyric type](#shared-lyric-type)
- [Films: the short list](#films-the-short-list)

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

---

## Shared: hands and skin

The house rule stands above every reference here: **calm and natural beats impressive**. A hand that is a little soft and plainly lit reads as a hand. A hand with every pore sharpened reads as a medical model. `heroes/hand-real.ts` already has the anatomy; what the sheets show missing is how light behaves on it.

### 1. "Cinematography with Soul", Pixar RenderMan stories [read]
https://renderman.pixar.com/stories/cinematography-with-soul

Pixar's own account of lighting skin in *Soul*. What it says:
- **Skin is lit differently by tone.** Lighter skin takes its shape from the diffuse; darker skin takes its shape from the **specular**, and getting that specular right was most of the work. So a broad soft source that leaves a long sheen along the back of the hand and the knuckles matters more than any texture.
- **Keep the scatter colour simple.** They reduced the variation in the under-skin tint and let the surface colour carry the differences.
- **A back light is the base** for separating figures from a dark room.
- They studied a photographer and a cinematographer known for dark, warm, low-key interiors, and aimed for richness in the low end, not brightness.

Take: one large soft source for the sheen, one warm back or rim light, and shadows that go **warm red-brown, never grey**.

### 2. Light through thin flesh: Barré-Brisebois and Bouchard, "Approximating Translucency…" (GDC 2011) [known: the talk page returned only its intro; parameter names confirmed from search summaries of the slides]
https://www.ea.com/frostbite/news/approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look
and the three.js demo that uses the same idea [read]: https://threejs.org/examples/webgl_materials_subsurface_scattering.html

The cheapest effect that makes a hand alive: when a light is behind or beside it, the thin parts (finger edges, webs between fingers, the fingertip around the nail, the ear-like rim of the thumb) **glow orange-red**.
- The term: `back = pow(saturate(dot(V, -(L + N * DISTORTION))), POWER) * SCALE`, then `light += lightColor * (back + AMBIENT) * thinness * SCATTER_COLOR`.
- Start from `DISTORTION` 0.3, `POWER` 4, `SCALE` 1.5, `AMBIENT` 0.05, `SCATTER_COLOR` (1.0, 0.25, 0.12).
- `thinness` needs no baked map on our hand: it is a field we already know. Use `1 - smoothstep(0.004, 0.012, local radius)` along each digit, 1 on the webs, 0 on the palm and wrist.
- Pitfalls: too much and the hand is a wax candle (keep the glow under a third of the lit side's brightness); it must respect the light's shadow or fingers glow inside a closed fist.
- This is the term that makes **No. 11's screen light** work: the phone is a light source behind the fingertips that wrap its edge.

### 3. The terminator and the shadow colour [known: Eric Penner's "Pre-Integrated Skin Shading" (SIGGRAPH 2011 course); I didn't open the slides this session]
https://advances.realtimerendering.com/s2011/

What to take without building the full method: on skin, the band where light turns to shadow is **redder and more saturated** than either side, and it is wider where the surface curves tightly (fingers) than where it is flat (the back of the hand).
- Build: with wrap lighting already in `skinMaterial`, tint the wrap zone. `band = smoothstep(-0.25, 0.1, NdotL) * (1 - smoothstep(0.1, 0.45, NdotL))`, then `diffuse.rgb += band * vec3(0.25, 0.04, 0.02) * lightColor`.
- Tint contact shadows and creases the same way: multiply by (0.55, 0.30, 0.25), not by grey.

### 4. What the eye checks on a hand, in order [from looking at our own contact sheets beside real hands; no single source]
1. **The nail.** A nail is a separate, glossier material with its own highlight (`roughness` about 0.25 against skin's 0.5, a faint clear coat), a paler free edge, a pale half-moon at the root, and skin that rises around it in a fold. A highlight that crosses from skin onto the nail unbroken is the toy look.
2. **Colour zones.** Knuckles, fingertips and the heel of the palm are redder; the back of the hand is yellower and shows blue-green veins faintly; the palm is paler and pinker than the back. Plus or minus 5 to 8% in hue is enough.
3. **Specular breakup.** Skin's sheen is broken by fine creases that run across the knuckles and along the back of the hand. A crease bump that only changes the highlight (not the colour) is the cheapest "pores" there are. Roughness 0.45 to 0.6; specular 2.8% per the Filament table.
4. **Squash at contact.** A fingertip pressed on glass, a card or a switch flattens and whitens slightly at the pad; the nail bed blanches. A pad that stays round on a surface floats.
5. **A rest pose that isn't symmetrical.** Fingers curl more from index to little finger; the little finger sits apart; the thumb never lies in the palm's plane.
6. **Fine hair and fuzz are not needed.** At our distances they only add shimmer.

### 5. Hands that hit their marks: *Soul*'s piano playing, befores & afters [read]
https://beforesandafters.com/2020/12/11/how-midi-files-houdini-and-the-art-of-animation-made-piano-play-possible-in-pixars-soul/

What it says: the keys were driven from the recorded performance data so every key went down at the true time; animators filmed the real pianist from several angles; and they **placed the whole hand first, then layered the fingers**, because a misplaced hand puts fingers in the wrong place to land on time.
- Take: it is our rule for hits keyed to lyric words, applied to hands. The contact frame is fixed by the aligned word; the wrist path is built backward from it; fingers come last. Any hand whose finger arrives by sliding has a wrist in the wrong place.

### If you only do three things
1. **Back-light glow in thin flesh** (the translucency term), with a red-brown shadow tint.
2. **Nails as their own material** with their own highlight, and a soft broad sheen along the back of the hand.
3. **Flatten the pad at every contact** and ground it with a tight warm contact shadow.

---

## Shared: lyric type

Our lyric kit already draws each film's words in the film's own medium (tube, enamel plate, wool, engraved label). The brief asks for type that is "made like the medium (foil, emboss, neon tube, engraved, stitched), lit by the scene, with a highlight that crosses the sung word". These references are about the *lit by the scene* half.

### 1. *Stranger Things* main titles (Imaginary Forces), Art of the Title [read] [frames]
https://www.artofthetitle.com/title/stranger-things/

Covered under optics above; the lesson for lyric type:
- The letters are not drawn, they are **exposed**: light through a mask. So the edge is soft and uneven, the brightness inside a stroke is not flat, grain lives inside the letter, and when a word fades its **colour shifts** (toward red) instead of only dimming.
- Motion is slow and continuous. Letters slide to their marks; nothing snaps.
- Build in the kit (**shared wish**) for any glowing theme (`neon`, `neonGold`, `film`, `intertitle`, `fire`): a stroke's brightness varies plus or minus 6% along its length (low-frequency noise keyed to position); edge alpha comes from a blurred copy, not a hard fill; fade-out goes through a warmer, redder tint for the last 40%.

### 2. *Panic Room* main titles (Picture Mill and ComputerCafe), Art of the Title [read] [frames]
https://www.artofthetitle.com/title/panic-room/

What I saw: clean white capitals hanging in the air between Manhattan buildings, in daylight, sized like architecture, with the perspective, sun direction and softness of the plate. The interview says the letters were built in 3D, matched to each location's light, and given shadows and reflections on the buildings around them; the director's test was whether a viewer could tell if a title was projected or physically there.
- Take: type reads as *in the film* when it obeys three things from the shot: **the key's direction** (one lit face, one shaded), **the lens** (it defocuses with its plane), and **the ground** (it casts onto, and is reflected by, what is near it).
- Build (film-local): for one hero line per section, set the words as real geometry or a textured plane in the scene (`kit/text3d.ts`), with `castShadow`, and let the lyric kit run `mode: 'quiet'`. For the overlay lines, borrow the shot's key: pass the key's screen-space direction into the look so bevels and drop shadows fall the right way (below).

### 3. Bevel, emboss and foil from a distance field: Chris Green (Valve), "Improved Alpha-Tested Magnification for Vector Textures and Special Effects" (SIGGRAPH 2007) [known: the paper is a PDF I didn't open; the summary of its contents is from search results and prior reading]
https://cdn.akamai.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf

The paper shows that once a glyph is stored as distance-to-edge, outline, glow and soft shadow are one-line effects. The step it doesn't spell out, and the one we want: **the gradient of the distance field is a surface normal for the letter's edge.**
- `h = smoothstep(0.0, BEVEL_W, dist)` is a height (flat top, rounded shoulder). `n = normalize(vec3(-dFdx(h), -dFdy(h), BEVEL_Z))`. Light `n` with the shot's key direction and a tight specular.
- **Foil** (gold, copper, holographic card): base colour from the Filament table, `spec = pow(max(dot(n, H), 0.0), 60.0)`, plus a broad streak that depends on position: `streak = smoothstep(0.0, 0.5, sin(dot(uv, STREAK_DIR) * 6.0 + sweep))`. A slightly crinkled normal (low-amplitude noise) is what makes foil look like foil and not chrome.
- **Emboss or deboss** (paper, leather, engraved brass): no colour change at all; only the lit shoulder and the shaded shoulder. Deboss flips the normal. Fill the engraving with paint (black or red wax) at 80% so the metal shows at the worn edges.
- **Letterpress ink**: a slightly darker rim where ink squeezed to the edge, a paler, mottled middle (`ink *= 0.9 + 0.1 * noise(uv * 400)`), and a faint deboss shoulder.
- **Enamel sign**: glossy fill with a soft highlight band, a thin raised metal line between colours, chips at the edges showing dark steel and a rust stain running down from each chip.
- In a 2D canvas kit the same thing is a few passes: blur the glyph mask to get `h`, take its x and y differences for `n`. Pitfalls: bevel width under 1.5 px shimmers as type moves (snap line positions to whole pixels while a line is static); CJK glyphs have thin counters that fill in when `BEVEL_W` is wider than a quarter of the stroke.

### 4. The highlight that crosses the sung word [from the kit's own fill sweep; reference for the feel is any slow light pass over foil or a neon tube warming up]
The sweep is the flashy part, and it can stay calm:
- **A band of light, not a colour swap.** As a word is sung, a soft bright band (width about 1.2 em, peak 1.6 times the lit level) travels across it in the word's own duration, leaving the word in its "lit" state behind it. On foil it is a specular streak; on neon the gas brightens from one electrode to the other; on engraved plate a lamp reflection slides across; on thread the sheen turns as if the cloth moved; on a split-flap the lamp catches each flap's top edge in turn.
- **The scene answers.** For 0.2 to 0.4 s after a stressed word, add 3 to 6% of the type's colour to the nearest surface (a glow on the desk, the hand, the wall). That is what makes overlay type feel present, and it is one uniform.
- **Readability rules** that survive every medium: body of the letter at least 4.5:1 against what is behind it in both aspects; sung and unsung states differ in brightness, not only hue; nothing behind a line changes brightness by more than 20% while the line is up; ja and zh lines get 10% more size and no bevel wider than their thinnest stroke.

### 5. Words made of the world: Katy Perry "Birthday" lyric video (dir. Aya Tanimura, 2013), People's Graphic Design Archive [read: the archive's description; I did not watch the video]
https://peoplesgdarchive.org/item/8847/katy-perry-birthday-lyric-video

The archive describes a lyric video with no digital type at all: words piped in frosting, cut from cake, laid out in sprinkles, spelled in candles, on banners, with a camera moving across the table.
- Take: the strongest version of "integrated" is when the hero prop *is* the line. Each of our films has such a surface: flaps (01), playfield inserts (02), chess notation sheets (04), the shop's menu board and sprinkles (05), engraved limb scales (06), wax seals and letterheads (07), cue cards (09), terminal phosphor (10), phone notifications (11), cartouches (12), stamps (13), gauge faces and label strips (14), banners (15), intertitles (16), tubes (17), cards (18), stitches (19).
- One hero line per section set this way is worth more than polish on every overlay line.

### If you only do three things
1. **Light the type with the shot's key**: bevel or emboss from the glyph's distance field, shaded from the same side as the scene.
2. **Make the sung-word sweep a travelling band of light** in the medium's own terms, and let the nearest surface answer it.
3. **Set one hero line per section into the world** as a lit, shadow-casting object, with the overlay quiet.

---

## Films: the short list

Cut to a few lines per film to fit the budget: the one or two references to study and the single technique that would lift the film most. **Unless an entry is marked [read] or [frames], I did not open it this session**; these are from prior knowledge, so check the link before leaning on a detail. The shared sections above carry the build detail each entry points to.

**No. 18, stadium card stunt**
- Study: "Card stunt", Wikipedia [read] https://en.wikipedia.org/wiki/Card_stunt (one person per seat, a book of cards each, images change as a flip that runs through the stand); the Arirang Mass Games backdrop, Koryo Tours [frames: one wide photo, a mosaic map and lettering made of thousands of cards, visibly uneven row to row] https://koryogroup.com/blog/14-interesting-north-korea-mass-games-facts; Andreas Gursky's *Pyongyang* photographs (2007).
- Build: **per-seat variation.** Each card is an instance with its own tilt (pitch and yaw within 4 degrees), height (within 2 cm) and flip delay (a wave across the stand plus up to 80 ms from a hash of the seat). Satin card stock (`clearcoat` 0.3) under one floodlight direction then glints seat by seat as a flip passes. Above and beside each card put a head, shoulders and two forearms (three instanced shapes; skin, hair and shirt colour per instance). Far away, fade the people to a per-seat colour with `fwidth` so they don't shimmer.

**No. 04, chess table in a vault**
- Study: *Searching for Bobby Fischer* (1993, photographed by Conrad Hall): one hard source raking across the board, pieces as dark shapes with one hot edge. *The Queen's Gambit* (2020) for lacquered pieces under a top light.
- Build: **a low hard key and clear coat on turned pieces.** Key 15 to 25 degrees above the board, from the side, shadow-casting, jittered over a small disc per sub-frame (shared light 3). Pieces as `LatheGeometry` with `clearcoat` 1, `clearcoatRoughness` 0.08 over a grained base, so each shows one tall highlight line and throws a shadow three squares long. Felt gets `sheen`; the board's lacquer reflects the pieces faintly.

**No. 11, phone in a hand**
- Study: *Her* (2013, photographed by Hoyte van Hoytema): the device lights the face and fingers, warm city bokeh behind. Any Apple iPhone product film: a thin bright line along the bezel, glass with a soft gradient reflection and smudges.
- Build: **the screen is the key light.** A screen-sized light whose colour is the average of what the screen shows that frame, falling off with distance squared, with the thin-flesh glow on the fingertips that wrap the edge (shared hands 2) and a tight warm contact shadow under each finger. `RectAreaLight` only lights standard and physical materials and casts no shadow, so the hand's own shader needs the term written in.

**No. 02, pinball table, night grove**
- Study: *E.T.* (1982, photographed by Allen Daviau), the forest at night: mist lit from behind, trunks as dark columns with a rim, beams between them. *Special When Lit* (2009 documentary) for pinball macro: the ball mirrors the whole playfield, inserts glow from under translucent plastic.
- Build: **back-light the grove through ground mist.** Moon behind the redwood, aimed toward the lens; mist as a slab whose density falls with height (shared light 5), so the trunk gets a rim and casts a dark shaft toward the camera; ferns and needles on the ground catch the same rim. On the table, a per-shot cube map at the ball (shared materials 5).

**No. 17, neon in rain**
- Study: Sébastien Lagarde, "Observe rainy world" (2012) https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/ : wet surfaces go darker and more saturated, puddles are mirrors, reflections on rough wet ground stretch vertically. Liam Wong's Tokyo night photographs https://www.liamwong.com/ ; *Blade Runner 2049* (photographed by Roger Deakins).
- Build: **a wet ground that reflects by puddle.** Planar reflection (`Reflector`, half resolution) sampled with a vertical blur that lengthens with distance and with `1 - puddle`; base colour times 0.5 where wet; ring ripples keyed to frame time. Tubes get a white core, a coloured skirt, a glass sheath with its own highlight line, blacked-out joins and metal standoffs.

**No. 16, silent film**
- Study: F. W. Murnau's *The Last Laugh* (1924, photographed by Karl Freund) https://en.wikipedia.org/wiki/The_Last_Laugh_(1924_film) : it is about a hotel doorman and his coat; hard arc light, glowing whites, deep soft blacks. *The Lighthouse* (2019) for the look of early blue-sensitive stock.
- Build: **an early-stock print, not a sepia tint.** Luminance from `dot(rgb, vec3(0.05, 0.55, 0.40))` (reds go dark, skies go white), wide soft halation on whites, gate weave under 0.15% of frame height at 1 to 2 Hz and lamp flicker under 1.5%, both from frame-number noise. The black frame sits at 2 to 3% with grain and a faint scratch, so it reads as film and not a dead screen.

**No. 14, reactor console**
- Study: photographs of the Hanford B Reactor control room https://en.wikipedia.org/wiki/B_Reactor ; HBO's *Chernobyl* (2019, photographed by Jakob Ihre): grey-green painted steel under top light, every gauge glass holding a reflection.
- Build: **gauges in three layers.** A recessed printed face, a needle 2 to 3 mm above it casting a soft offset shadow, and a glass disc that carries only a reflection of a light card plus dust in its roughness; the parallax between needle and scale does the rest. Painted steel: bare metal on bevels, chips with a dark primer rim, slotted screws at hashed rotations.

**No. 10, lab at night**
- Study: *Ex Machina* (2014, photographed by Rob Hardy): rooms lit by their own fittings, layered reflections in glass. *The Social Network* (2010): faces lit by monitors, and never an empty black background.
- Build: **monitors as lights, practicals in the dark.** Each screen lights the desk and whoever faces it with its own average colour, with a spill on the desk surface; then three to five dim sources at depth (status lamps, a desk lamp's pool, a far window) drawn as shaped bokeh sprites (shared optics 3), and dust in the one beam.

**No. 07, desk of letters and an orrery**
- Study: Joseph Wright of Derby, *A Philosopher Lecturing on the Orrery* (about 1766) https://en.wikipedia.org/wiki/A_Philosopher_Lecturing_on_the_Orrery : one hidden lamp inside the group, brass rings as dark arcs with hot edges. The candle scenes of *Barry Lyndon* (1975).
- Build: **the candle is a real point light at the flame.** `decay` 2, about 1900 K, intensity `1 + 0.04 * noise(t * 1.3) + 0.02 * noise(t * 4.1)`, position wandering 1 to 2 mm so shadows breathe; the wax rim glows with the thin-flesh term. Paper: fibre bump, a torn deckle edge with a paler rim, stamps embossed from their distance field (shared lyric type 3).

**No. 05, pastel ice-cream shop**
- Study: Six N. Five's and Peter Tarka's pastel still-life renders https://sixnfive.com/ : one huge soft key, shadows filled with the neighbour's colour (never grey), gloss beside matte. Tabletop food film macro of ice cream: a torn, crystalline body, a glossy melt line, light in the thin edges.
- Build: **a scoop in three zones** from one noise mask. Torn body (`roughness` 0.7, fine bump, sparse frost sparkles faded by `fwidth`), melt at the base and in drips (`clearcoat` 1, `roughness` 0.05), and a thin-edge glow in the flavour's colour (shared hands 2).

**No. 09, game-show stage**
- Study: the *Who Wants to Be a Millionaire?* set: a dark glossy floor, beams made visible by haze. *Quiz Show* (1994) for 1950s studio light.
- Build: **a glossy floor with rough reflections.** `Reflector` at half resolution, blurred by distance from the reflected thing, stronger at grazing angles, broken by scuffs in the roughness. Bulbs: a filament core at 6 to 10 times white with a warm skirt; velvet with the colour in `sheen`; haze cones kept thin (density about 0.02).

**No. 01, split-flap board**
- Study: Solari boards, "Split-flap display", Wikipedia https://en.wikipedia.org/wiki/Split-flap_display ; Oat Foundry's and Vestaboard's product films: thin, slightly bowed leaves, a dark hinge gap, the lower half sitting in the upper half's shadow.
- Build: **per-flap imperfection under a top light.** Each flap gets a hashed rest angle (within 1.5 degrees), a slight bow, satin plastic (`roughness` 0.35 with a streak), a lower half 8 to 12% darker with a soft shadow line under the hinge, and ink worn at the flap edge. The pale opening: paper fibre, a side-light gradient, and one soft shadow from something out of frame.

**No. 03, blue particle growth**
- Study: Andy Lomas, *Cellular Forms* https://www.andylomas.com/cellularForms.html ; Maxime Causeret's "Order from Chaos" for Max Cooper (2016): dense growth reads as solid form because neighbours shadow each other and one side is lit.
- Build: **particles that shadow each other.** Write particle density into a coarse 3D grid (about 64 cubed) once per frame, march it toward the key and darken each particle by what lies between it and the light; jitter the march per sub-frame to hide banding. Put a lit card behind the glass plaque (the quality bar's own lesson).

**No. 06, brass instruments among stars**
- Study: *Game of Thrones* main titles (Elastic), Art of the Title https://www.artofthetitle.com/title/game-of-thrones/ : brass clockwork under one hot source, shallow focus at model scale. Astrolabes and sextants at the History of Science Museum, Oxford https://www.hsm.ox.ac.uk/ : bright where brass reflects a light, near black where it reflects the room, dark wax in the engraving, tarnish in the recesses.
- Build: **give the brass a room to reflect, and tarnish its hollows.** A per-shot cube map with light cards (shared materials 5); a patina mask from cavity plus noise that mixes bright metal toward a darker, rougher brown-green non-metal in crevices and around engraved figures. Stars: many faint and few bright, colour by temperature, the brightest as sprites.

**No. 08, paper puppets, firelight**
- Study: Lotte Reiniger's *The Adventures of Prince Achmed* (1926) https://en.wikipedia.org/wiki/The_Adventures_of_Prince_Achmed : cut silhouettes over back-lit layered tissue, visible hinges. Hari and Deepti's paper-cut light boxes: stacked layers, each deeper one warmer and dimmer.
- Build: **thickness and gaps between layers.** Extrude each sheet 0.3 to 0.5 mm with a paler cut edge, set layers 5 to 20 mm apart, and make the fire a low flickering point light so each layer throws a moving soft shadow on the next; back layers take transmitted warm light.

**No. 12, woodblock print**
- Study: David Bull's printing videos, Mokuhankan https://mokuhankan.com/ : pigment brushed on a block, the baren leaving faint curved streaks, a hand-wiped gradation that is never even. Kawase Hasui's prints https://en.wikipedia.org/wiki/Hasui_Kawase .
- Build: **print it block by block.** Each colour is its own layer multiplied onto the paper: mask times wood-grain density (0.9 to 1.0 along one direction) times baren mottling, with paper tooth left as tiny unprinted flecks and its own offset of 0.3 to 0.8 px. The key block goes last, faintly embossed under raking light. Gradations get a noise-warped edge.

**No. 13, graph-paper desk**
- Study: Annie Atkins's graphic props for film https://www.annieatkins.com/ : documents feel real through uneven ink, stamps, typewriter drift and ageing. Macro photographs of rubber-stamp impressions: heavy at stroke edges, starved in the middle, fainter on one side.
- Build: **a stamp that was pressed.** Ink = mask times an edge-heavy profile from the distance field times mottling times a pressure gradient across the stamp, rotated 2 to 4 degrees, bleeding half a pixel along the fibres. Pencil lines get a faint grazing sheen. The red frame is paper too: fibre, uneven red, a lamp's falloff.

**No. 15, pop-up book**
- Study: the pop-up book sequence in *Paddington 2* (2017, Framestore): white cut edges, soft shadows between layers, light through sheets, miniature depth of field. Robert Sabuda's pop-ups https://robertsabuda.com/ : score lines, tabs, a slight curl in every panel.
- Build: **shade the folds.** A soft dark gradient 3 to 6 mm wide in each valley, a thin bright line on each mountain crease, a slight bow in every panel, and a bounce tint from the facing page; halftone dots fade to their average tone with `fwidth`.

**No. 19, embroidered tapestry**
- Study: the Bayeux Tapestry's online viewer, Bayeux Museum https://www.bayeuxmuseum.com/en/the-bayeux-tapestry/discover-the-bayeux-tapestry/explore-online/ : wool laid in parallel and held by crossing threads, stem-stitch outlines, linen showing between. Nicos Livesey's embroidered animation "Tharsis Sleeps" (2014): the stitch direction is the drawing.
- Build: **a stitch-direction field.** Per region, a direction drives a normal map of rounded parallel threads with a twist stripe, `sheen` high and the highlight stretched across the threads; gallery light at 10 to 20 degrees to the wall so each thread shades the linen beside it. Fade thread detail finer than 2 px to its average tone.
