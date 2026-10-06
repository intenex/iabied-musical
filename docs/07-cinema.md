# Cinema: building music videos at the reference bar

**The bar is [08-quality-bar.md](08-quality-bar.md) and its frames in `docs/img/bar/` (No. 03 final). Match or beat them; nothing ships below them.** The second reference, for style fidelity (a medium carried through its material, details, type and wit), is [15-style-fidelity.md](15-style-fidelity.md).

Read this before building any section. Also read: the song's storyboard (`docs/storyboard-NN.md`, what to build), its book brief (`docs/book/NN-slug.md`, what every line means, [10-book.md](10-book.md)), and [06-sync.md](06-sync.md) (how timing works).

## Why take 1 looked crude, and what changed

See `docs/img/quality-gap.jpg`: take-1 frames on the left, the reference on the right (mexicat's P(doom) video, which is pure TypeScript too). There were five root causes:

1. **The wrong primitive.** Everything was Canvas2D: lines, circles and text on flat layers, plus a glow. A mask was an ellipse with a smile, a DNA helix was two sine curves, a neural net was dots. Nothing had form, light or material. The reference renders real 3D: lit surfaces with detail, occlusion, depth, and a camera moving through space.
2. **No optics.** The frames had no motion blur, no depth of field, no filmic response. Everything was sharp, flat and computer-clean. The reference has heavy motion blur, shallow focus and grain.
3. **Breadth over depth.** Take 1 had about 50 shots, most around 50 lines of code: one idea per lyric line, each executed shallowly. The reference has fewer ideas, each carried by a deep hero asset (its shoggoth alone is hundreds of lines of shader).
4. **Reviewing thumbnails.** Contact sheets at 320 px hide crudeness. Nothing was ever compared side by side with the reference at full size.
5. **A real-time mindset.** The engine was tuned to run live in a browser. Offline rendering can spend 1 s per frame, which buys raymarched creatures, 8–16 sub-frame accumulation, and hundreds of thousands of instances.

**The fix is the Cinema renderer** (`src/cinema/`): three.js in HDR. Each frame averages N sub-frames spread across the shutter and a thin lens, which gives true motion blur, bokeh depth of field and anti-aliasing, exactly and deterministically. Then comes bloom, halation, an AgX filmic curve, a grade, lens aberration and grain, with a crisp Canvas2D HUD on top. Videos render offline, and the site streams the finished MP4.

## The visual language: CHERENKOV, in 3D

- **World:** deep black void (`#05070B`) with slow murk. Objects are **engraved**: bone-white lines (`#ECE6D8`) on near-black forms. Lines follow the form and thicken in the key light, and they vanish into shadow. (See `src/cinema/kit/engrave.ts` and the shoggoth shader.)
- **Light:** the bone key light comes from the upper left. The **Cherenkov-blue** rim (`#3D7BFF`, HDR) comes from behind. Cherenkov is also the colour of *growth, intelligence and emission*: it breathes out of crevices, runs through veins and glows in irises.
- **Signal red** (`#FF3B2F`) is for warnings only: errors, threats, WRONG, the blackmail line, deceptive eyes. **Dawn** (`#FFB35C`) is for the finale of the whole musical only; don't use it here.
- **Paper:** bone paper exists as *physical objects* in the 3D world (printouts, pages, a typewriter sheet), lit and bending. It is no longer the flat background.
- **Type:**
  - Big Shoulders Display 900 is the hero type, huge and 3D, living in the scene.
  - Fraunces (serif, italic) is for lyric captions and poetry.
  - Martian Mono is for machine/HUD voices and data.
  - Inter Tight is for UI (chat windows).
- **HUD:** thin instrument lines, tracking rings and callouts attached to 3D points (use `cin.project`), labels in Martian Mono on filled chips. It is precise and sparse, like film UI (Territory Studio), never clip-art.

## Non-negotiables for every shot

1. **A hero with real form.** It must be lit and detailed, with silhouette complexity and material. No flat icons, no "a circle means X".
2. **Depth.** Foreground, midground and background layers; something crossing close to camera helps. Use the aperture (0.03–0.12) and choose a focus distance on purpose.
3. **The camera moves.** Dolly, crane, orbit, push-in, rack focus, whip. Ease it; never go linear. Add a handheld shake of 0.005–0.03 units on hits.
4. **Type lives in the space.** 3D text is in the scene (occluded, lit, defocused), or the HUD tracks 3D points. Lyric captions are optional, since most lines are carried by the hero visual.
5. **Sync.** Anything the voice triggers keys off aligned **word times** (`clock.linesIn(id)[i].words[j].t0`), not bars. Beat-driven motion uses the clock (`clock.T(bar, beat)`, `clock.audio.kickP(t)`).
6. **Motion craft.** Anticipation, overshoot and overlap (letters stagger 20–40 ms), follow-through. Nothing pops on or off without a transition, except deliberate hard cuts on downbeats.
7. **One idea at a time, done deeply.** If a line has no strong visual, hold the hero shot and let the camera travel; don't invent a new cheap gag.
8. **Read-along lyrics, always.** Every sung line is on screen, word-synced, styled into each shot through the section's `lyrics(ctx, t)` hook. See [09-lyrics.md](09-lyrics.md).
9. **Explain the book.** Every line's image makes its meaning, and its source in the book, clear to someone who never read it, with wit on top. Read the song's brief (`docs/book/NN-slug.md`) and the chapters it cites (`ref/book/chapters/`) before building. See [10-book.md](10-book.md).

## API (what you build with)

**A section module** `src/cinema/songs/grown/sections/<name>.ts` has a default export `CinemaSection`:

```ts
const section: CinemaSection = {
  async setup(ctx) { /* build meshes/materials once; add to ctx.group; await text readiness */ },
  prepare(ctx, t) { /* once per output frame: change text content here (setText) */ },
  update(ctx, sub) { /* per SUB-frame at time sub.t: pose everything + camera (ctx.cin.shot) + grade */ },
  hud(ctx, t) { /* Canvas2D overlay in design units on ctx.cin.hud (short side = 1080) */ },
  samples: 8,     // optional per-section override
};
```

- **`ctx.cin`** (`Cinema`):
  - `shot(pos, target, {fov, focus, aperture, roll})` poses the camera.
  - `grade` (exposure, bloom, halation, vignette, aberration, grain, lift/gamma/gain, saturation, contrast, flash, flashColor, fade, glitch) is reset each frame; set it in update.
  - `scene.background` is a THREE.Color.
  - `project(p)` gives HUD coordinates.
  - `W, H, cx, cy, portrait` describe the frame, and `hud` is the Canvas2D context.
  - `lensUniforms` is for materials that defocus themselves.
- **`ctx.clock`** (`Clock`):
  - `t, bar, beat, section, sbar` (bars into the section), `sp` (0..1 through the section).
  - `T(bar, beat)` gives seconds, `sec(id)`, `range(id)`, `rel(id)` (bars since that section's start).
  - `linesIn(id)` returns lines with `t0, t1, words[{text, t0, t1}]`, `voice` and `detected`.
  - `audio.kickP(t, width)` and `audio.snareP(t, width)` are beat pulses 0..1.
- **`ctx.group`** is your THREE.Group, shown only while your section plays.
- **Kit:**
  - `kit/text3d.ts`:
    - `text3d(str, {font, size, color, intensity, anchorX, anchorY, letterSpacing, maxWidth, lit, outlineWidth, strokeWidth, fillOpacity})` creates SDF 3D text.
    - `GlyphRun(str, opts)` makes per-letter meshes, each with a `.home` position, for kinetic type.
    - `setText(t, str)` changes content; call it from `prepare`.
    - Fonts: `display` (Big Shoulders 900), `display700`, `serif`, `serifBold`, `serifItalic`, `mono`, `monoMed`, `sans`, `sansBlack`.
  - `kit/engrave.ts`: `engraveMaterial({mode:'contour'|'axis'|'hatch', freq, axis, warp, glowAmt, ...})`; call `withGlow(geometry)` first.
  - `kit/anim.ts`: `seg, smooth, easeOutExpo, easeInOutCubic, easeOutBack, hit, spring, hash, noise1, shake, path`.
  - `atmosphere.ts` provides `Atmosphere` (the void background, drawn first).
  - `dust.ts` provides `Dust(cin.lensUniforms, n)` (bokeh motes).
  - `heroes/shoggoth.ts`: `Shoggoth` with `update(t, params)` (grow, agitation, pulse, eyesOpen, gaze, mask, maskLift, crack, glow, pos, scale, yaw) and `eyesOnScreen(cin)`.
  - `hud.ts`: `callout, frameMarks, mono, HUD` colours. `callout(…, color, k, valueColor)`: `k` scales the label (≈1.6 for phone-legible), `valueColor` sets the sub-line (pass dark ink on paper sets). `kit/verdict.ts` takes `subInk` for the same reason.
  - `glsl/common.glsl.ts`: `NOISE` (hash, vnoise, fbm3) and `SDF` (smin, smax, sdRoundCone, qrot) chunks for your own shaders.
- **Raymarched heroes:** copy the pattern in `heroes/shoggoth.ts`. A full-screen quad whose `onBeforeRender` reads the jittered camera matrices; the fragment shader marches, shades and writes `gl_FragDepth`, so it composites with meshes and gets motion blur and DOF for free.

## Rules of the house

- **Pure functions of time.** Frames render in parallel and out of order. No `Math.random`, and no state carried between frames (use `hash`). `update` runs once per sub-frame and must fully pose the scene for `sub.t`.
- **Choose shots from `sub.frameT`, move within them on `sub.t`.** A frame's sub-frames are spread across the shutter. If a cut is picked from `sub.t`, the sub-frames of the frame where the cut lands straddle it: half render one shot and half the next, which double-exposes the cut frame. Pick which shot is on screen (its id, start and end, and anything that switches visibility on a cut) from `sub.frameT`, the output frame's time, and keep `sub.t` for motion inside the shot. (Found by No. 09's builder E.) The grade is applied once per frame from whatever the last sub-frame set, so a grade or light switch keyed on `sub.t` wears the next shot's grade on a cut frame: key those on `sub.frameT` too. Older films (Nos. 01, 02, 05, 08) were swept for this on 2026-10-05; check any film you re-release.
- **Build geometry in `setup`**, then animate transforms, uniforms and instance matrices. For many objects use `InstancedMesh` or points with shader-side animation.
- **Performance budget:** at most about 1.2 s per frame at 1920×1080 with 8 samples on this machine (frames.ts prints ms per frame). Raymarch loops need bounding volumes.
- **Stepped copies (too few sub-frames):** deep defocus and fast moves average only `samples` sub-frames, so a far candle or a whip pan can show as 8–12 separate copies instead of a blur. Look for it at full size in every shallow-focus shot. Fix it in the section (`samples` as a function of t, raised only through that shot, e.g. And Yet's `TAIL_SAMPLES`), or narrow the aperture. For a release, render with `--q '&spp=3'` (render.ts and frames.ts): `spp` multiplies every section's samples (capped at 64) and costs render time in proportion.
- **Environment light leaks into every material unless you take control of it.** The Cinema sets `scene.environment` (a RoomEnvironment PMREM). In three r186, any Standard, Physical, Lambert or Phong material *without its own `envMap`* has `envMapIntensity` overridden to `scene.environmentIntensity` (1). That gives a flat, milky fill that kills noir key light and gobo shadows. To control it, set `mat.envMap = cin.envMap` explicitly; then `envMapIntensity` works (about 0.01–0.03 for noir paper). Found by Go Hard builder E.
- **Both aspect ratios.** 1920×1080 and 1080×1920 must both compose well. Check `ctx.cin.portrait` and adjust fov, framing and type size.
- **Ownership.** Edit only your section files. New helpers go in new files prefixed with your section name (e.g. `sections/v2-helix.ts`, or `heroes/<name>.ts` for a new hero). Don't edit shared files (`cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, `heroes/shoggoth.ts`, `video.ts`, the score, the timing). If a shared file has a bug or needs a feature, say so in your report. Don't make git commits.

## Natural motion and contact

The user's rule since No. 02 r2: a hand on screen must move like a real hand, with weight, arcs and follow-through ("the hand moving the ape right now is really robotic"), and it must never pass through what it touches ("please make sure slip ups like this don't happen"). Two kits make that the easy path. Their full APIs are in their file headers.

**Why moves look robotic.** A chain of single eased ramps between words (`seg()` → `smooth()`) stops dead at every key, travels in straight lines and moves every part at once. Real moves anticipate, travel on arcs, leave quickly and land softly, overshoot and settle, and their parts don't move together: the wrist leads, the fingers trail, each finger a beat after the last.

**`kit/motion.ts`** (pure functions of time, like everything else):
- easing and springs: `minJerk`, `easeIO(u, pIn, pOut)` (a quick start and a long soft landing), `hold`, `springStep` (overshoot and settle), `springKick` (a recoil), `wobble`;
- paths and keys: `curveV3(t, [{ t, p, d? }])` (a smooth path through keyed via points, ends at rest; use it instead of `path()` + ease), `arc`, `move(t, t0, t1, { antic, over })`;
- overlap: `stagger(t, t0, dur, step, order)` with `CLOSE_ORDER` / `OPEN_ORDER` (fingers closing or opening one after another), `followV3` (a spring chasing a path: lag and follow-through), `sway`;
- gestures: `reach` (arc, pre-shape, staggered close), `knock` / `knocks` (rise, hang, strike, contact squash, recoil, trailing fingers; per-tap options), `place` (press, heavy lift, arc, soft touchdown, release).

**`kit/contact.ts`**: a held thing is never posed on its own path beside the hand. It hangs from a **grip frame** (`gripLocal(pose, 'card' | 'pinch')`, between the thumb pad and the fingers) and the hand is placed from it (`handForGrip`, `handForPoint`). At release it leaves with the grip's velocity (`releaseFlight`). `contactCheck(label, t, hand.spheres(), boxes, { allow })` logs every frame's clearance when the page runs with `?qacontact=1`.

**The hand hero** (`heroes/cards-hand.ts`) gives grip poses tuned against the probe (`HAND_POSES.hold` for a card by its edge, `HAND_POSES.pick` for a small piece pinched at its head), thumb IK (`thumbTip`), wrist `deviate`, per-digit blends (`mixPoseDigits`, `nudgePose`), the collision proxy (`Hand.spheres()`) and a `sleeve` length option (lengthen it when the camera is close enough to see the sleeve's open end). `heroes/cards.ts dealMotion()` deals a card in one motion: the hand carries it by its edge, pitches it off the fingertips and the card slaps down on its word.

**Patterns that worked (No. 02):**
- **Key the object, hang the hand on it.** The intro keys the ape piece's pinch point (a `curveV3` carry, then `place`), and the hand follows through the grip frame: the fingers sit on the piece by construction.
- **Aim the forearm, bend the wrist.** Solve the wrist and deviation every frame so the forearm points back at the shoulder or elbow. The hand can then turn freely (a pinch, a tap seen side-on) while the arm stays anatomically plausible.
- **Taps come from the wrist.** Rotate the hand about the wrist by the knock's `wrist` angle (about 75% of the lift), then place it from the fingertip pad. The forearm then barely moves, as in a real tap.
- **Secondary motion only where physics allows it.** A pinched piece swings about the pinch axis, and only while it is off the board.
- **Check the light on the hand.** A hand lit by a nearby practical meant for something else blows out (the intro's "Me?" pool). Take that light out of the hand's key.

**Proof, before sign-off:** `npx tsx render/qa-contact.ts --video <id> --base <server>` steps the film's contact windows (listed in the script) at 12 fps and exits 1 on any interpenetration. Pure hand logic can also be probed in node without a browser: export the section's pure functions and run them against `handSpheres` + `probe` (the No. 02 intro exports `introHandForTests`).

## The review loop (this is the quality system)

A dev server with HMR runs at `http://127.0.0.1:5178`.

1. **Stills at the sync moments**, full size:
   `npx tsx render/frames.ts --video grown-3d --w 1920 --h 1080 --out /tmp/<you>/r1 --at 42.9,44.8,48.4`
   Then open each PNG at full size (the Read tool). Never judge from a contact sheet alone.
2. **Compare side by side with the bar.** First `docs/img/bar/*.jpg` (our own finished frames, the house bar), then `ref/study/*.png` (full-res reference frames, e.g. `sh_35.6.png`, `mx_44.png`), `ref/frames/_mexicat_*/sheet_*.jpg`, and `docs/img/quality-gap.jpg`. Ask honestly: *would this frame hold up next to the reference?*
3. **Motion check.** Render 2–4 s of your section at 12 fps into a strip: `--at` with a list of times 1/12 s apart, then `--sheet`. Look for pops, dead moments, linear moves, stiff type.
4. **Portrait check:** `--w 1080 --h 1920` at 3–4 key moments.
5. **Score each shot 1–5 on the rubric** below. Iterate until every shot scores at least 4 on every row. That means **at least three rounds of look-dev per shot**. The first version is never the one.

| rubric | 1 | 5 |
|---|---|---|
| Form | flat icons, primitives | sculpted, detailed silhouette, readable at any size |
| Light & material | unlit / uniform glow | key/rim/emission designed, materials read (engraved, porcelain, glass, obsidian) |
| Depth & optics | everything on one plane | layered depth, deliberate focus, bokeh, motion blur |
| Camera | static or linear | motivated, eased moves; energy matches the music |
| Type | overlaid captions | type as architecture: in-space, lit, choreographed, or HUD tracking 3D |
| Sync | approximate | hits land on word onsets and downbeats |
| Idea | literal clip-art | the argument made visible in one striking image |
| Lyrics | missing, late, clashing or unreadable | every line readable as it's sung, integrated into the shot, flashy, never fighting the HUD |
| Clarity | pretty but unrelated; you'd need the book to get it | a non-reader understands what the line means and why, from the picture alone, and smiles at the wit |
| Style | generic CG with a tint | it reads as a real piece made in its medium: that medium's material, details, typography and wit ([15-style-fidelity.md](15-style-fidelity.md)) |
