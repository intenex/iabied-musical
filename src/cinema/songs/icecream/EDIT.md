# Edit map · No. 05 "Ice Cream" (`icecream-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-05.md](../../../../docs/storyboard-05.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, ch1/ch2/ch3 → `chorus.ts` (per-id state), v2, pre, v3, aside, bridge, outro. Sections follow the singing (the pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/ice-cream/score.ts`. Timing: `public/timing/ice-cream.json` (from `songs/05-ice-cream/timing.json`, anchors in `songs/05-ice-cream/anchors.json`).
- Every word on screen: `copy.ts`. The aside's facts cite `songs/05-ice-cream/lyrics.md` (revision notes, 2026-10-01).

## Shot table
Each builder's section below has the full shot table (time, file, copy group, constants). In song order:

| time (s) | section | where to look |
|---|---|---|
| 0–10.41 | intro: the TRAIN key clicks on "You- you- you", EXPECTED: A BALLERINA, the comb and the maker's plate, the cone pops up on "ice", the ICE CREAM title, the push into the mirror | [Intro / Verse 1 / Outro (builder B)](#intro--verse-1--outro-builder-b) |
| 10.41–31.06 | v1: Earth a million years ago, the saucer and the two toy aliens, the campfire through the scope, jet fuel neat, WRONG, the taste scan, the honeyed bear fat, CLOSE! / BUT NO!, the dive into the supermarket | [Intro / Verse 1 / Outro (builder B)](#intro--verse-1--outro-builder-b) |
| 31.06–47.54 | ch1: the doors burst open, the tower, the bubbles miss + HARD CALL, melted vs frozen, the TRAINED FOR → GOT tag with NO! ×3, the frost hook, the endless aisle | [Choruses (builder A)](#choruses-builder-a) |
| 47.54–70.35 | v2: EVOLUTION's capsule machine (one job), tastebuds → WANT, OFF TARGET, fake sugar, the chili, the peacock and the tiger, the stork at NO DELIVERIES, the tag rail | [Verse 2 / Pre-chorus (builder C)](#verse-2--pre-chorus-builder-c) |
| 70.35–77.94 | pre: the sweetener's fine print and the KNOW ✓ / CARE ✗ card; the two cones in love | [Verse 2 / Pre-chorus (builder C)](#verse-2--pre-chorus-builder-c) |
| 77.94–94.34 | ch2: evolution's exhibits behind the doors, the tag rail, the NEXT AISLE: AI sticker | [Choruses (builder A)](#choruses-builder-a) |
| 94.34–113.68 | v3: Mink waves, the GALVANIC badge, yay → star, the report card, the X-ray to the blue scoop in a jar, KNOW ✓ / CARE ✗ | [Verse 3 / Spoken aside (builder D)](#verse-3--spoken-aside-builder-d) |
| 113.68–126.94 | aside: the IMAGINARY sticker peels, the 2025 report, ALL TESTS PASSED + CHEATED, NOBODY TAUGHT IT THIS PART, the snipped detector, 12% | [Verse 3 / Spoken aside (builder D)](#verse-3--spoken-aside-builder-d) |
| 126.94–154.89 | bridge: the night aisle, HUMANS vs MINK door pairs (cages, yay-puppets, glitch-word candies, the peacock vs angry Mink), the flood, the blank paperback | [Bridge (builder E)](#bridge-builder-e) |
| 154.89–169.79 | ch3: the lights slam on, the AI's blue scoop + HARD CALL, the glass fogs, HUMANS vs AN AI + EASY CALL, the hook wiped through the fog | [Choruses (builder A)](#choruses-builder-a) |
| 169.79–177.93 | outro: the music box winds down, the top scoop turns blue, the lid shuts on "cream", the end card | [Intro / Verse 1 / Outro (builder B)](#intro--verse-1--outro-builder-b) |

Shared kit used everywhere:
- the read-along (`src/cinema/kit/lyrics.ts`, each section's `lyrics()` look);
- the palette (`palette.ts`);
- the shared heroes: `ic-scoop`, `ic-aisle` and `ic-tag` (A); `ic-musicbox` and `ic-saucer` (B); `ic-gacha`, `ic-peacock`, `ic-knowcare`, `ic-props` and `ic-studio` (C); `ic-mink` (D). The API is in each file's header.

## Re-render a single moment
```bash
npx tsx render/frames.ts --video icecream-3d --at 37.6,158.5 --out /tmp/ic
npx tsx render/frames.ts --video icecream-3d --at 37.6,158.5 --w 1080 --h 1920 --out /tmp/ic-p
```

## Gotchas
Video-wide gotchas (section-specific ones are in each builder's section below):
- **The env map:** three r186's `scene.environment` overrides `envMapIntensity` on any material without its own envMap. Assign `cin.envMap` explicitly to control reflections (docs/07-cinema.md).
- **Transmission:** three renders only opaque objects into the transmission buffer, so anything inside a `transmission` glass shell disappears. Glass with contents uses the additive glass in `ic-saucer.ts` (`addGlass()`, `jellyVinyl()`).
- **Shadows:** `renderer.shadowMap` is on for the whole film (v3 and the aside enable it). Only lights with `castShadow` cast shadows.
- **Shader programs:** materials patched in `onBeforeCompile` whose code depends on a closure variable need `customProgramCacheKey`. three.js caches programs by source text.
- **Real 3D models:** the tiger, stork and campfire people come from `assets/models/` (docs/models.md). A missing model fails the strict release render.

## Release (exact commands)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit), symlinking `assets/models` into the worktree too, with these values:
- **id:** `icecream-3d`
- **audio:** `public/audio/ice-cream.m4a`
- **slug:** `ice-cream`
- **release folder:** `out/films-site/ice-cream/r<N>`. r1 is the first release.
- **phone highlight:** starts at 29.0, the dive into the supermarket and chorus 1.
- **catalog:** No. 05's entry in `src/content/catalog.ts`:
  - `film` URLs: `https://iabied-films.pages.dev/ice-cream/r<N>/{landscape,portrait}/master.m3u8`;
  - fallbacks: `/films/ice-cream-720p.mp4` and `/films/ice-cream-720x1280.mp4`;
  - `video: 'icecream-3d'` and `score: 'icecream-3d'`.

## Common edits
- **Change any on-screen word:** `copy.ts`. The group is named in each shot row. Labels built at load (marked SETUP) need a reload.
- **Move a hit to another word:** the section's `*-time.ts` finds each word by line text and word text. Change the word there, not a number.
- **Retime after a new take:** re-run the aligner (docs/06-sync.md) and copy `timing.json` to `public/timing/ice-cream.json`. Every hit follows its word.
- **Swap a real 3D model:** add the file to `assets/models/` and its entry to `assets/models.json`. The section that uses the id picks it up (docs/models.md).

## Intro / Verse 1 / Outro (builder B)
<!-- builder B: intro 0–10.41 · v1 10.41–31.06 (holds through "cold:" until 0.25 s after it ends, never past ch1's "Ice" − 0.12) · outro 169.79–177.93 -->

**Files.**
- `sections/intro.ts`: the intro's shots A–E (`shotStart` / `shotAt`), the key's ratchet (`keyTurns`, `snap`), the lid (`lidAt`), the cylinder (`cylAngle`), the pop (`coneAt`, `irisAt`, `spinAt`), every camera (`camera()`), the light per shot (`look()`), the lyric look.
- `sections/intro-time.ts`: every intro hit keyed to its word (`introTimes`; the 2nd and 3rd stutter of "You- you- you" come from the vocal stem's envelope between "You" and "don't", `vocalOnsets`); the shared `findLine` / `wordT` / `wordEnd` helpers. `FB_INTRO` = fallbacks only.
- `sections/intro-set.ts`: the music box's set (`BoxSet`: the mint satin cloth with radiating folds, black velvet, the light rig `key` / `side` / `rim` / `kick` / `top` with a soft-shadow key; `SetLook` levels per shot; `SET_POWER`). The outro uses it too.
- `sections/intro-title.ts`: the ICE CREAM title (`IntroTitle`: extruded Fraunces 700 with a deep round bevel, a mint glaze dripping from each letter's top, letters springing up one by one; the mono sub line).
- `sections/intro-ghost.ts`: the ballerina that isn't there (`GhostBallerina`: a dashed gold outline on the empty spindle, gone in a flash when the cone pops).
- `sections/intro-sparkle.ts`: `BokehLights` (fairy-light bokeh that draws its own lens blur; `minCoC` holds a background plate soft) and `SparkleBurst` (four-point star glints). Both project normally in the mirror (`mainCamera`).
- `sections/v1.ts`: verse 1's shots A–I (`starts` / `shotAt`), the aliens' performance, the bubbles, the scan, every camera (`camFor()`), the grade, the HUD, the lyric look. The space set is raised `SPACE_Y` above the town; the campfire sits at `CAMP_AT`; the town and builder A's aisle own the origin.
- `sections/v1-time.ts`: every v1 hit keyed to its word (`v1Times`; `FB_V1` fallbacks only).
- `sections/v1-earth.ts`: `DayEarth`, the sunlit Earth from orbit (No. 01's hand-traced coastline map from `heroes/planet.ts`, climate colours, ice caps, clouds, the atmosphere rim; no city lights except `city` for the dive's "today"; one campfire at `FIRE_LL`).
- `sections/v1-camp.ts`: the scope's view (`Campfire`: the savanna at dusk, an acacia, grass, the fire with flames and embers, five hunter-gatherers sculpted from joints by `human()`, firelit and faceless; the eater's forearm lifts berries on "eat"; `CAMP_CAM`).
- `sections/v1-scan.ts`: the taste scan (`TasteScan`: a pink hologram tongue lying across the frame, three clusters of tastebuds wired up to a mint REWARD lamp, the labels).
- `sections/v1-dive.ts`: the town (`Town`: daylight sky, the cloud deck, the parking lot and cars, the candy-box store with SUPERMARKET painted on its roof, the open skylight `TOWN.skylight`).
- `sections/v1-hud.ts`: builder B's HUD (`chip`, `leader`, `EDGE` = 64).
- `sections/outro.ts` / `outro-time.ts`: the outro's shots A–E and its word times (`outroTimes`: the take sings "Ice cream" twice; the lines are found by text, the 1st and 2nd occurrence).
- Heroes (shared, API in each header): `heroes/ic-musicbox.ts` (`MusicBox`, `ConeFigurine`, `jingleNotes`, `icStudio` reflection maps 'candy' / 'space', `applyIcEnv`, `normalMapFrom`) and `heroes/ic-saucer.ts` (`Saucer`, `ToyAlien`, `ScopeIris`, `drawScopeHUD`, `PredictionBubble`, `addGlass`, `jellyVinyl`).
- Uses: builder A's `heroes/ic-tag.ts` (the music box's shelf tag, `drawStamp`), `heroes/ic-scoop.ts` (the figurine's cone and scoops, the AI scoop), `heroes/ic-aisle.ts` (where the dive lands).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 0–1.51 | INTRO A the key | black velvet; a soft spot finds the brass wind-up key engraved TRAIN on the pink lacquer box, a pink shelf tag on a string from its bow (TRAINED FOR: A BALLERINA / GOT: blank); the key snaps a third of a turn on each stutter of "You- you- you" (the third brings TRAIN level again), the tag swings, the camera kicks | "You- you- you" | `intro.ts` `keyTurns`, `snap`, `tagSwing`, `camera('A')`; `intro-time.ts` `vocalOnsets` | `INTRO.key`, `INTRO.tag` | `CLICK_TURN`, `A_HOLD`, `SPOT_IN`, `TAG_SIZE`, `TAG_STRING`, `TAG_HOLE` |
| 1.51–3.76 | INTRO B the box | the camera arcs round the corner to the whole box on mint satin; the key ticks on "get", "what", "you"; the lid unlatches on "train" and lifts | "don't get what you train for" | `intro.ts` `camera('B')`, `lidAt`, `look('B')` | — | `TICK_TURN`, `LID_LAG`, `LID_DUR` |
| 3.76–6.72 | INTRO C the movement | (the jingle) along the open movement: the engraved maker's plate TRAINING MOVEMENT · No. 05 in front of the steel comb, whose teeth pluck the pinned brass drum, one tooth per note of the take's own music box; the crane up to the empty stage, where a dashed gold outline of a ballerina stands on the spindle (the one you were promised), the mirror behind | — | `intro.ts` `cylAngle`, `camera('C')`; `ic-musicbox.ts` `setTune`, `jingleNotes`, `plateTexture`; `intro-ghost.ts` | `INTRO.plate` | `CYL_START`, `CYL_SPEED`, `CYL_RAMP`, `C_SPLIT`, `GHOST_IN`, `GHOST_H` |
| 6.72–8.51 | INTRO D the pop | over the case: the iris shudders on "You", opens on "get"; on "ice" the ballerina outline flashes away and the cone figurine (strawberry and mint, builder A's ice cream) springs up on the spindle (short shutter) and spins; a star-sparkle burst on "cream" | "You get ice cream!" | `intro.ts` `irisAt`, `coneAt`, `spinAt`, `camera('D')`; `intro-sparkle.ts` `SparkleBurst` | — | `IRIS_LEAD`, `POP_LAG`, `POP_SPRING`, `POP_SHUTTER`, `SPIN_RATE` |
| 8.51–10.41 | INTRO E the title | the wide hero: the tag's GOT row writes in (ICE CREAM!), ICE CREAM lands letter by letter in glazed candy type above the lid, No. 05 · YOU DON'T GET WHAT YOU TRAIN FOR under it; then the push over the cone into the mirror, which fills with stars (cut to space) | — | `intro.ts` `camera('E')`; `intro-title.ts` `IntroTitle.update` | `INTRO.title`, `INTRO.sub`, `INTRO.tag` | `FILL_LAG`, `FILL_DUR`, `TITLE_LAG`, `SUB_LAG`, `TITLE_CAP`, `TITLE_POS`, `PUSH`, `STARS` |
| 10.41–12.02 | V1 A orbit | out of the stars, tilt down to Earth a million years ago (sunlit, no city lights) as the chrome saucer glides in over the limb; EARTH · 1,000,000 YEARS AGO | "Aliens up in" | `v1.ts` `camFor('A')`, `saucerPos`; `v1-earth.ts` `DayEarth` | `V1.earth` | `A_LEN`, `EARTH_R`, `ALT`, `SUN_DIR`, `SAUCER_FROM`, `GLIDE` |
| 12.02–13.14 | V1 B the aliens | a slow orbit round the bubble canopy: the little mint alien (antennae) at the brass scope's eyepiece, the lilac one with the clear cranium and the candy brain beside it; focus racks from one to the other | "orbit," | `v1.ts` `camFor('B')`; `ic-saucer.ts` `ToyAlien.pose` | — | `B_ORBIT` |
| 13.14–14.78 | V1 C the scope | the scope's iris view (screen-space, brass rim, reticle), shot low across the fire: hunter-gatherers (the real rigged Neanderthal model, four instances) as true black silhouettes against the dusk afterglow, a thin warm rim on the fire side only: a man on a log holding a haunch on a stick over the fire, a hunter in profile with an upright spear, a child reaching to the fire, a cross-legged eater who lifts berries to the mouth on "eat"; HOMINIDS · EAST AFRICA · 1,000,000 YEARS AGO | "watching cavemen eat" | `v1.ts` `camFor('C')`; `v1-camp.ts` `campPoses()` (the poses, as data), `poseRig` (aims each Biped bone along its segment), `Campfire.update`, `silhouetteMaterial`; `kit/models.ts` `loadModel('neanderthal')`; `ic-saucer.ts` `ScopeIris`, `drawScopeHUD` | `V1.scope` | `CAMP_AT`, `CAMP_CAM` |
| 14.78–18.30 | V1 D jet fuel | the little alien's thought bubble grows on "Trained" (TRAINED BY EVOLUTION · TO CRAVE: ENERGY); a jerrycan appears in it on "Someday"; the push in: it pours JET FUEL neat into a rocks glass on a pink napkin, the stream landing on "jet" (PREDICTION #1 · JET FUEL, NEAT · THE MOST ENERGY THEY'LL EVER MAKE) | "Trained to crave energy! Someday they'll drink jet fuel, neat!" | `v1.ts` `grow`, `jetPour`, `camFor('D')`; `ic-saucer.ts` `PredictionBubble('jetfuel')` | `V1.trained`, `V1.jet`, `V1.canLabel` | `JET_AT`, `BUBBLE_R`, `GROW`, `POUR_LEAD`, `PRODUCT_KEY` |
| 18.30–20.52 | V1 E WRONG | both aliens face us; THE SMARTER ALIEN · STUDIES THEIR TONGUES (its brain lights); the camera pushes toward the bubble across "No, no" as it pokes it; it pops into droplets on the second "no" (a camera kick) as a red WRONG stamps over it | "Smarter alien said, 'No, no," | `v1.ts` `camFor('E')`, `poke`; `PredictionBubble.update({ pop })`; `drawStamp` | `V1.smart`, `V1.wrong` | `POP_LEAD`, `WRONG_LAG`, `E_PUSH_LEAD`, `E_PUSH`, `E_KICK` |
| 20.52–21.94 | V1 F the taste scan | a pink hologram tongue lies across the frame; three clusters of tastebuds wired to a mint REWARD lamp light one per word: SUGAR, SALT, FAT (a pulse runs up each wire, the lamp flashes); TASTE SCAN · TASTEBUDS WIRED TO REWARD | "it's sugar, salt, and fat" | `v1.ts` `camFor('F')`; `v1-scan.ts` `TasteScan.update({ lit })` | `V1.scan` | `SCAN_AT`, `SCAN_S` |
| 21.94–25.86 | V1 G bear fat | the smarter alien's bubble: a product shot of an irregular slab of raw bear fat (ivory, soft marbling, a streak of pink meat, torn edges) on a cream plate (PREDICTION #2 · BEAR FAT + HONEY + SALT · MORE SUGAR, SALT & FAT THAN ICE CREAM); from "honey" translucent amber honey pours from a dipper, pools across the top and runs down the sides in drips; salt crystals fall from "salt" and settle "on top of that" | "They'll eat bear fat drenched in honey, salt flakes on top of that!" | `v1.ts` `honeyAt`, `saltAt`, `camFor('G')`; `PredictionBubble('bearfat')` | `V1.bear` | `FAT_AT`, `PRODUCT_KEY` |
| 25.86–27.34 | V1 H close, but no | CLOSE! (mint) stamps on "(Close!)", BUT NO! (red) over it on "(But no!)"; the camera eases back to the smarter alien | "(Close!) (But no!)" | `v1.ts` `camFor('H')`, `hud`; `drawStamp` | `V1.close`, `V1.butNo` | (stamp placement in `hud`) |
| 27.34–31.06 | V1 I the dive | a crash zoom from the whole planet into its sunlit side as a counter rolls a million years down to TODAY and the night side lights up; white through the clouds; the store and its lot from the air, SUPERMARKET painted on the roof; down through the open skylight and the swoop to the mouth of builder A's freezer aisle (A's own world, posed by `poseOpening`), landing exactly on ch1's first camera | "Walk into the supermarket, look what's in the cold:" | `v1.ts` `camFor('I')`, `divePhase`; `v1-dive.ts` `Town`; `ch-set.ts` `chorusWorld`, `poseOpening` | `V1.dive` | `COUNT`, `WHITE`, `IN_LEAD`, `ZOOM_FROM`, `ZOOM_INTO`, `DIVE_SPIN`, `DIVE_SHUTTER`, `CH1_CAM`, `TOWN` |
| 169.79–171.49 | OUTRO A wind-down | the cut from ch3's fogged door to the music box under a cooler, dimmer spot; the cone still turning, the key unwinding | — | `outro.ts` `camera('A')`, `spinAt`, `look()` | — | `SPIN0`, `KEY_RATE`, `CYL0`, `CYL1` |
| 171.49–172.87 | OUTRO B the AI's scoop | over the case: on "Ice" the top scoop becomes the AI's (builder A's 'ai' scoop: pale blue, glowing from inside, a blue light on the satin and mirror), a blue glint on "cream" | "Ice cream" | `outro.ts` `glowAt`, `camera('B')` | — | `GLOW`, `BLUE_LIGHT` |
| 172.87–175.85 | OUTRO C slowing | a slow push on the blue scoop and its reflection; the figurine slows to a stop; the comb plucks the box's last notes, a touch detuned | — | `outro.ts` `camera('C')`, `cylAngle` | — | `SPIN0` |
| 175.85–177.05 | OUTRO D the lid | wide front: the figurine sinks back into the box and the lid swings shut, landing on "cream" with a small bounce; the spot goes out | "Ice cream" | `outro.ts` `sinkAt`, `lidAt`, `camera('D')` | — | `D_LEAD`, `LID_CLOSE`, `SPOT_OUT` |
| 176.96–177.93 | OUTRO E end card | ICE CREAM · No. 05 / IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL on black, and under it 3D MODELS with one CC BY credit line per model (tiger, stork, Neanderthal) | — | `outro.ts` `hud`, `MODEL_IDS`; `kit/models.ts` `credits()` (lines from `assets/models.json`) | `SHARED.endCard`, `OUTRO.creditsHead` | `CARD_LAG`, `SPOT_OUT` |

The tag on the key reads `OUTRO.tag` in the outro (GOT: ????).

**Recipes (intro, verse 1, outro).**
- *Move a hit:* every hit reads a word time from `intro-time.ts` / `v1-time.ts` / `outro-time.ts` (e.g. `T.ice`, `T.no2`, `T.cream2`); change the named lead or lag in the section file (`POP_LAG`, `IRIS_LEAD`, `POUR_LEAD`, `POP_LEAD`, `LID_CLOSE`).
- *The key's clicks:* `T.clicks` = the first "You" plus the next two vocal onsets before "don't" (`vocalOnsets`, threshold 0.18). If a re-timed take moves them, they follow; `FB_INTRO.stutter2/3` only apply if the envelope is missing.
- *Change a word:* `copy.ts` → `INTRO`, `V1`, `OUTRO`, `SHARED.endCard`. SETUP strings (the TRAIN engraving, the tags, the title, the scan's labels, the jerrycan, the roof sign) need a reload.
- *The comb's notes:* the pins come from the take's high-band onsets (`jingleNotes(clock, t0, t1)`); each pin is placed so it reaches the comb exactly at its note given the cylinder's angle function. Change the cylinder speed (`CYL_SPEED`, `CYL0` / `CYL1`) and the pins re-space themselves.
- *The dive's landing:* inside the store v1 re-parents builder A's shared chorus world (`chorusWorld`) and poses it with A's `poseOpening(W, cin, t)` (ch1's set before "Ice", and ch1's grade, eased in over 0.5 s), so the last frame of v1 is ch1's first. `CH1_CAM` must equal builder A's `chorus.ts` 'open' camera at its first frame (landscape / portrait). If A changes it, copy the values here.
- *Re-render (both aspects):*
  ```bash
  npx tsx render/frames.ts --video icecream-3d --at 0.7,1.62,3.0,5.0,7.2,8.3,9.2,9.9,11.7,12.6,14.3,15.8,17.8,20.0,21.6,24.6,26.9,27.7,28.6,30.95,170.3,172.3,176.7,177.5 --out /tmp/ic-b
  npx tsx render/frames.ts --video icecream-3d --at 0.7,1.62,3.0,5.0,7.2,8.3,9.2,9.9,11.7,12.6,14.3,15.8,17.8,20.0,21.6,24.6,26.9,27.7,28.6,30.95,170.3,172.3,176.7,177.5 --w 1080 --h 1920 --out /tmp/ic-b-p
  ```
- *Re-pose a caveman:* edit his joints in `v1-camp.ts` `campPoses()` (metres, the figure faces +x, its left is -z); each Biped bone of the Neanderthal model is aimed along its segment every sub-frame (`poseRig`); `place` puts him by his pelvis (sitting, `pelvisY`) or his feet (standing). Move the haunch with `SPIT_OVER`.
- *Model credits:* any CC BY model used in this film must be in `MODEL_IDS` (outro.ts); its line comes from `assets/models.json`.
- *Look-dev camera:* append `--q "&iccam=x,y,z,tx,ty,tz,fov,aperture"` to override the camera in `intro.ts` / `v1.ts` (world units; v1's space set is at y + 1000).

**Gotchas (builder B).**
- Anything inside a transmission-material shell is invisible (three only puts opaque objects in the transmission buffer). The canopy, the bubbles, the cranium and the rocks glass use `addGlass()` (additive reflections) so what's inside shows.
- The mirror is a live `Reflector`: the bokeh points switch off their own lens blur for any camera other than the Cinema's (`mainCamera`), or they'd smear in the reflection.
- The figurine's AI scoop swap is binary (mint → 'ai' scoop) on `glow > 0`; the outro hides the switch on "Ice" with a cool bloom flash.
- `drawStamp` sizes are in pixels (design units), not world units.
- v1's space set sits 1000 units up and the campfire 3000 units out: the scope view (shot C) hides the space group and vice versa; the camera far plane (400) doesn't clip the Earth because it's a full-screen raymarch.
<!-- end builder B -->

## Verse 2 / Pre-chorus (builder C)
<!-- builder C: v2 47.54–70.35 (ch1's "(ice cream!)" holds until 47.54; v2 holds through "skip the babies, see?"), pre 70.35–77.94 (holds through the last "(We just don't care!)") -->

**Files.**
- `sections/v2.ts`: verse 2's shots A–I (cut points `starts` / `shotAt`, every camera `camera()`, the light per shot `light()` / `slotRig()`, the machine's choreography `crankTurns` / `needle`, the capsule drop `capsulePose`, the chili drop `chiliDrop`, the jungle `poseJungle` with the tiger's performance as data `tigerPose(t)`, the stork's flight as data `storkPose(t)` and `poseDoor`, the row's souvenirs `poseRowProps`, HUD, lyric look).
- `sections/v2-time.ts`: every v2 and pre hit keyed to its word (`v2Times`, `preTimes`; `FB` / `FBP` fallbacks only).
- `sections/v2-set.ts`: the showroom (`Showroom`: the gradient sweep, the lacquer floor over a real mirror, the backdrop glow, the haze beam, the bokeh), product `Pedestal`s and the light `Rig` (soft-shadowed key, two rims, a top spot, a fill) that v2 and pre share.
- `sections/v2-tongue.ts`: shot B's prize (`TonguePrize`: the tongue on a stand, its tastebuds, the wires and the WANT marquee).
- `sections/v2-prizes.ts`: the row of pedestals and the chrome rail where every prize's shelf tag hangs (`PrizeRow`, `ROW`, `RAIL_Y`, `slotTop`), and shot D's packets (`PacketRain`).
- `sections/v2-jungle.ts`: shot F's clearing (`Jungle`: instanced grass with a gap the tiger peers through, ground, canopy, leaves, motes), `TigerHead` (cat eyes and bold stripes in a slit of sun), `TigerLeap` (the pounce), `JUNGLE` (where the eyes are, the pounce path).
- `sections/v2-stork.ts`: shots G–H (`Stork`: a white stork in flight with black flight feathers, an orange-red bill and legs, the bundle; `FrontDoor` with the NO DELIVERIES sign and the hook for the pill pack).
- `sections/v2-hud.ts`: builder C's HUD (`slate`, `chip`, `tagLine` (a leader to a 3D point, clamped ≥ 64 px from the edges), `ledger` (portrait shot I's TRAINED FOR → GOT list)).
- `sections/pre.ts`: the pre-chorus's two shots (packet choreography `packetPose`, cameras, light, the two cones, the tag and the heart).
- `sections/pre-kitchen.ts`: the kitchen counter (`Kitchen`: counter, tiles, the window, jars, the cone stand), `IcedCoffee`, `Heart`.
- Heroes (shared, API in each header): `heroes/ic-gacha.ts` (EVOLUTION's capsule machine, `Capsule`), `heroes/ic-peacock.ts` (the peacock, `PeacockFeather`; also used by builders A and E), `heroes/ic-knowcare.ts` (the KNOW/CARE card; also builder D's v3), `heroes/ic-props.ts` (`SweetenerPacket`, `GrainStream`, `Chili`, `PillPack`; also builder A's ch2 doors), `heroes/ic-studio.ts` (`studioEnv` reflection maps 'day' / 'warm' / 'jungle', candy / jelly / chrome / glass / satin materials, canvas label helpers).
- Uses: builder A's `heroes/ic-tag.ts` (every TRAINED FOR → GOT tag) and `heroes/ic-scoop.ts` (the pre's two cones, `Tower`), builder B's `heroes/ic-musicbox.ts` (`ConeFigurine`, the winking cone on the last pedestal).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 47.54–51.40 | V2 A the machine | the showroom in the dark, rims only; the key, the pink spot, the marquee bulbs and the EVOLUTION letters snap on with "Evolution"; the chrome crank turns once on "job" and the capsules churn in the globe; on "genes" the needle swings onto the dial's mint ON TARGET arc (ONE JOB · PASS THE GENES ALONG, a DNA helix) and the camera settles on the dial; EVOLUTION chip | "Evolution had one job: just pass the genes along" | `v2.ts` `camera('A')`, `crankTurns`, `needle`, `light('A')`; `ic-gacha.ts` `Gacha.pose` | `PROPS.gacha`, `V2.machine` | `LIGHTS_LEAD`, `CRANK_DUR`, `CRANK_TURNS`, `NEEDLE_DUR`, `BEAM_AMT`, `HALO_AMT`, `GRADE` |
| 51.40–53.88 | V2 B tastebuds | a long-lens product shot on the first pedestal: a capsule drops onto it on "Gave", bounces, pops open on "tastebuds": a glossy tongue springs up, its buds glow (TASTEBUDS · built to find energy); on "wanting" light runs down its wires and the WANT marquee lights (WIRED TO: WANTING · taste it → want more); THE MACHINERY tag swings onto the rail | "Gave us tastebuds, gave us wanting," | `v2.ts` `capsulePose`, `camera('B')`; `v2-tongue.ts` `TonguePrize.pose` | `V2.want`, `V2.buds`, `V2.wanting`, `V2.tags.tongue` | `DROP_LEAD`, `DROP_H`, `POP_LEAD`, `PULSE_LEAD`, `PULSE_RUN` |
| 53.88–55.14 | V2 C went wrong | close on the dial and the chute: on "went" the needle swings, on "wrong" it pins in the red OFF TARGET arc, the machine shudders, bulbs stutter and capsules spit out at the lens (short shutter); WENT WRONG · FOR EVOLUTION'S ONE JOB · (NOT FOR US: WE LOVE IT) | "and it all went wrong" | `v2.ts` `camera('C')`; `Gacha.pose` (haywire, spit) | `V2.wrong` | `C_LEAD`, `HAYWIRE_RAMP`, `SPIT_LAG`, `SPIT_N` |
| 55.14–57.50 | V2 D fake sugar | top-down: pastel sweetener packets rain onto the pink pedestal; the hero packet lands face-up on "sugar" (SWEET · 0 kcal); on "zero" it springs upright into a chrome holder as the camera tilts up, and its tag (TRAINED FOR: ENERGY · GOT: FAKE SUGAR (0 CAL)) swings onto the rail | "Fake sugar, zero calories," | `v2.ts` `camera('D')`; `v2-prizes.ts` `PacketRain.pose`; `ic-props.ts` `SweetenerPacket` | `PROPS.packet`, `V2.tags.sugar` | `RAIN_LAG`, `HERO_LEAD`, `UP_LEAD`, `PACKET_SCALE` |
| 57.50–59.16 | V2 E peppers | low on a glossy red chili dropping onto its pedestal on "peppers"; on "burn" it flares: ember veins crawl along the pod, heat wisps rise, a warm flash; the tag (ENERGY → PAIN, ON PURPOSE · PLANTS MADE IT TO HURT US) swings in | "peppers made to burn" | `v2.ts` `chiliDrop`, `camera('E')`, `light('E')`; `ic-props.ts` `Chili.pose({ heat })` | `V2.tags.chili` | `CHILI_LAG`, `CHILI_SCALE`, `FLARE_UP` |
| 59.16–61.14 | V2 F the fan | a jungle clearing: from the side, the peacock's long train trails on the ground (A PREY ANIMAL · should be hard to spot); it rises from "Peacock" and is a full fan by "tail" while the camera swings to the front; on "big" a pull-back shows the size of it (ITS TAIL · huge · heavy · bright · why? peahens pick it) | "Peacock with a tail so big" | `v2.ts` `poseJungle`, `camera('F')`, `light('F')`; `ic-peacock.ts` `Peacock.pose({ fan, shiver })` | `V2.prey`, `V2.fan` | `FAN_START`, `FAN_FULL` |
| 61.14–62.16 | V2 F2 the eyes | insert: through a screen of grass blades, amber cat eyes open in the dark on "tiger", a slit of sun across bold black stripes | "the tiger" | `v2.ts` `tigerPose`, `camera('F2')`, `light('F2')`; `v2-jungle.ts` `TigerHead` | — | `EYES_CUT`, `EYES_LAG`, `JUNGLE.EYES` |
| 62.16–63.12 | V2 F3 the pounce | wide again: on "turn" an orange-and-black striped blur crosses close past the lens (short shutter) and the peacock is gone; loose eyespot feathers drift down through the sun; the feather tag (GENES → PREDATOR BAIT) has gone onto the rail on "big" | "gets a turn" | `v2.ts` `tigerPose`, `poseJungle` (feathers), `camera('F3')`; `Jungle.leap` | `V2.tags.peacock` | `POUNCE_CUT`, `LEAP_LEAD`, `LEAP_DUR`, `LEAP_SHUTTER`, `FEATHERS`, `JUNGLE.LEAP_FROM` / `LEAP_TO` |
| 63.12–66.42 | V2 G the stork | a pastel front door on a pink wall: a white stork flies in from the left with a bundle in its bill and slows in front of the door; the pill tag (TRAINED FOR: BABIES · GOT: blank) drops in beside the door on "babies" | "Trained us all for babies, so we" | `v2.ts` `storkPose`, `poseDoor`, `camera('G')`; `v2-stork.ts` `Stork.pose` | `V2.tags.pill` | `DOOR_AT`, `ARRIVE_LAG`, `STORK_SCALE`, `PILL_TAG_SCALE` |
| 66.42–69.28 | V2 H no deliveries | closer: NO DELIVERIES · THANK YOU, STORK on the door, the big calendar pill pack on its hook beside it; the stork reads it, shrugs on "skip" while the tag's GOT fills in by hand: THE PILL; it turns and flies off with its bundle | "Found a way to have the fun and skip the babies," | `v2.ts` `storkPose` (shrug, turn), `camera('H')`; `FrontDoor`, `PillPack` | `V2.door`, `PROPS.pill`, `V2.tags.pill` | `SHRUG_DUR`, `FILL_DUR`, `PILL_SCALE` |
| 69.28–70.35 | V2 I the diagram | back in the showroom, a fast pull-back over the row: every prize on its pedestal (the tongue, the packets, the chili, a peacock feather, the pill pack, the cone figurine) and every tag on one rail: TRAINED FOR → GOT; EVOLUTION'S PRIZES chip; the cone figurine winks (a star glint) on "see?"; portrait adds the tags as a list (the ledger) | "see?" | `v2.ts` `camera('I')`, `poseRowProps`; `v2-prizes.ts` `PrizeRow.poseTag`; `v2-hud.ts` `ledger` | `V2.rail`, `V2.ledger`, `V2.tags.*` | `I_LEAD`, `WINK_LAG`, `ROW`, `RAIL_Y` |
| 70.35–74.20 | PRE P1 the label | a warm kitchen macro, a two-shot that keeps the whole KNOW/CARE clipboard (OUR CHECKLIST) in frame on the right with the sweetener packet's fine print left of centre; KNOW ticks on "know" (focus on the card), focus racks to the packet and a highlighter swipes EVOLVED TO FIND: ENERGY on "sweet" and THIS PACKET: 0 kcal on "for" while the camera creeps in; on "(We just don't care!)" the camera pulls back, the packet tears on "just", tips over the iced coffee and pours, and CARE is crossed on "care" | "We know it's not what sweet was for" · "(We just don't care!)" | `pre.ts` `packetPose`, `camera('P1')`; `ic-props.ts` `SweetenerPacket`, `GrainStream`; `ic-knowcare.ts` `KnowCare.pose`, `strokeP` | `PROPS.packet.back`, `PRE.card1` | `TWO` / `TWO_P` (the two-shot, 9:16), `RACK_LEAD`, `KNOW_LEAD`, `CARE_LEAD`, `HL_LEAD`, `HL_DUR`, `TEAR_DUR`, `POUR_LAG`, `CARD_SCALE`, `P_PACKET` / `P_GLASS` / `P_CARD` |
| 74.20–77.94 | PRE P2 the cones | two cones (strawberry, mint) lean together in a chrome stand; the same clipboard (what love was for) ticks KNOW on "know"; a glossy heart balloon pops up over them on "love", its tag reads EVOLVED FOR: BABIES (SAYS NATURE); on "care" CARE is crossed and the tag flips over: STILL: IN LOVE · WE KNOW · WE DON’T CARE; they keep leaning | "We know it's not what love was for" · "(We just don't care!)" | `pre.ts` `update` (P2), `camera('P2')`; `pre-kitchen.ts` `Heart`; builder A's `Tower`, `ShelfTag` (flip) | `PRE.card2`, `PRE.coneTag`, `PRE.coneTagBack` | `FLIP_DUR`, `CONE_SCALE`, `CONE2_YAW`, `P_CONES` |

Throughout: the slates VERSE 2 · EVOLUTION'S CAPSULE MACHINE (`V2.chapter`) and PRE-CHORUS · READ THE LABEL (`PRE.chapter`).

**Recipes (verse 2, pre-chorus).**
- **Move a hit.** Change the named lead or lag at the top of `v2.ts` / `pre.ts` (the table names it). Every time is a word looked up by text in `v2-time.ts`; `FB` / `FBP` are fallbacks only.
- **Change a word.** `copy.ts` → `PROPS` (what's printed on the machine, the packets and the pill pack), `V2`, `PRE`. SETUP (reload to see it): the machine's brand and dial, the WANT letters, the packets' print, the pill pack, the door sign, every shelf tag and the KNOW/CARE cards. Live: the chips, callouts, the slate and the portrait ledger.
- **Swap in a real tiger or stork model.** The performances are data: `tigerPose(t)` (head visible, eyes open, eye glow, pounce progress along `JUNGLE.LEAP_FROM → LEAP_TO`) and `storkPose(t)` (position, heading, flap phase and amplitude, spread, shrug, pitch, scale). Replace `TigerHead` / `TigerLeap` (`v2-jungle.ts`) or `Stork` (`v2-stork.ts`) with a model that reads the same numbers; nothing else changes.
- **Change the machine.** `heroes/ic-gacha.ts`: `GACHA` (sizes, the dial's `onTarget` and `sweep`), `CAPSULE_COLORS`, `drawDial` (the face). The needle value 0.38 is ON TARGET, 1.0 is pinned OFF TARGET.
- **Change the peacock.** `heroes/ic-peacock.ts`: the train's rows (lengths, counts, eye size) in the constructor, the ocellus colours in `FEATHER_GLSL`, the body's regions in `BODY_GLSL`; `pose({ fan })` lifts over 0..0.6 and spreads over 0.25..1.
- **Change the light or grade.** v2: `light()` per shot, `slotRig()` for the pedestal shots, `GRADE`, `BEAM_AMT`, `HALO_AMT`; the room's colours in `Showroom` (`v2-set.ts`). Pre: `light()` and `GRADE` in `pre.ts`, the window and tiles in `pre-kitchen.ts`.
- **Re-render.**
  ```bash
  npx tsx render/frames.ts --video icecream-3d --at 48.3,50.7,52.4,53.7,54.95,55.9,57.0,58.7,59.6,61.0,61.75,62.38,62.9,64.6,66.2,68.6,69.9 --out /tmp/ic-c
  npx tsx render/frames.ts --video icecream-3d --at 70.9,71.9,72.7,73.85,75.9,77.6 --out /tmp/ic-c
  ```
  Then run both again with `--w 1080 --h 1920`.

**Gotchas (builder C).**
- three only renders opaque objects into the transmission buffer, so translucent things inside a transmissive shell vanish. The machine's globe, the iced-coffee tumbler and the cornea over the tiger's eyes are additive glass (black base colour, env reflections and clearcoat only), so the capsules, the drink and the irises show.
- The showroom floor is a lit, slightly transparent lacquer plane over a real mirror (`Reflector`); the floor hides itself during the mirror's pass (`Showroom`). The door set turns the mirror off.
- The highlighter on the packet's fine print multiplies the paper (`CustomBlending`, DstColor × src), so the ink stays dark under it.
- `studioEnv()` builds a PMREM per renderer and mood, cached. Every lit material in builder C's files gets its env map explicitly (`applyStudioEnv`): the r186 env override.
- The rail's posts stand only beside the machine (x = ±0.32): posts at the row's ends caught the lens at the edge of the pedestal close-ups.
- The prize row is hidden in the machine's own shots (A, C) so the rail doesn't cut across the machine.
- The tiger insert's light is mostly baked into its face shader (`tigerFace`'s band) on top of a very narrow key, so the face stays in shadow and only the eyes and the stripes across them read. The grass in front of the face is hand-placed (`TigerHead`'s blades), never random, so the eyes are never covered.
- Shutter: 0.28 for the pounce (`LEAP_SHUTTER`), 0.5 elsewhere; the haywire spit runs under the default.
- The shelf tag's fonts have no ♥ glyph: write words on tags (the cones' back says IN LOVE).
- The crank's haywire spin stops at the end of shot C (`crankTurns`), or the globe's capsules smear in shot I.
<!-- end builder C -->

## Verse 3 / Spoken aside (builder D)
<!-- builder D: v3 94.34–113.68 (pulls in for "Hi", holds through "(I just don't care!)"), aside 113.68–126.94 -->

**Files.**
- `sections/v3.ts`: verse 3's shots A–E (cut points `shotAt`, cameras `CAM` / `camAt`, Mink's pose per shot `minkPose`, the chat `chatState`, HUD chips, the lyric look). Exports `renderV3Still()` (the aside freezes v3's last frame with it).
- `sections/v3-time.ts`: every v3 hit keyed to its word (`v3Times`, `FB` fallbacks), plus the line/word finders the aside reuses.
- `sections/v3-set.ts`: Mink's desk (`MinkSet`: the violet-to-raspberry sweep, the lilac lacquer desk, candy keyboard, mug of pencils, bokeh, the key/rim/kicker/fill lights `LIGHT`) and the NEXT AISLE: AI door (`DOOR`).
- `sections/v3-card.ts`: the report card (`ReportCard`: the printed card, the red pen's A+, circle and ☺, the grey NOT GRADED stamp).
- `sections/v3-hud.ts`: the HUD chips for both sections (`chip` with a leader to a tracked point, `pill` for the source line, `slate`; styles `CANDY`, `BLUE`, `DOC`). Everything stays ≥ 64 px from the edges.
- `sections/aside.ts`: the aside's shots S0–S4 (cuts, cameras, the sticker's peel and flight, the grade drain from candy to daylight, HUD, lyric look).
- `sections/aside-time.ts`: every aside hit keyed to its word (`asideTimes`, `FB`).
- `sections/aside-set.ts`: the real desk in daylight (`DeskSet`: birch desk, pale wall, window blinds, grey monitor and keyboard, white mug, plant, empty chair, the printed summary as a live canvas; `DESK`, `PAPER`, `DAY`).
- `sections/aside-print.ts`: what's printed and on screen (`drawReport` with its highlighter strokes, `drawTests`, `drawEditor`, `drawDetector`).
- `sections/aside-sticker.ts`: the vinyl sticker (`Sticker`: a page-curl peel in the vertex shader, the IMAGINARY liner; `STICKER`).
- Hero: `heroes/ic-mink.ts` (Mink: the case, the chat window, the avatar, the hidden blue want). API in its header; builder E (bridge) and builder A (ch2 sticker) use it.
- Uses: builder A's `heroes/ic-tag.ts` (the TRAINED FOR: DELIGHT and WANTS: ???? tags, the CHEATED stamp via `drawStamp`), builder C's `heroes/ic-knowcare.ts` (the KNOW/CARE card) and `heroes/ic-studio.ts` (`studioEnv('day')` for the candy reflections).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 94.34–98.06 | V3 A door + wave | the frosted NEXT AISLE: AI door (ch2's hand-off) swings open toward us on "Hi", focus racks from its sticker to Mink, who waves on "Hi" and hops on "Mink"; MINK · AN IMAGINARY AI (THE BOOK'S THOUGHT EXPERIMENT) chip on "Imagine", leader to its face | "Hi, I'm Mink! Imagine me, an AI" | `v3.ts` `camAt('A')`, `minkPose` (wave, hop), `hud`; `v3-set.ts` `MinkSet.update({open})`; the sticker is `ic-mink.ts` `drawNextAisleSticker` (ch2's door uses the same call) | `V3.door`, `V3.chip`, `V3.chat.hello` | `DOOR_LEAD`, `DOOR_DUR`, `WAVE_HOLD`, `CHIP_LEAD`, `CAM.aFrom` / `aTo`, `DOOR` |
| 98.06–101.40 | V3 B badge + tag | macro on the case badge GALVANIC (MADE-UP LAB), a shine sweeps across it on "Galvanic"; crane up as the pink shelf tag TRAINED FOR: DELIGHT / GOT: ???? drops onto Mink's ear on "trained" and swings; the DELIGHT SCORE meter fills on "delight" (Mink's happy ^ ^) | "From a lab called Galvanic, trained for your delight" | `v3.ts` `camAt('B')`, `minkPose` (glint, happy), `update` (tag), `chatState` (meter) | `MINK.badge`, `MINK.meter`, `V3.tag` | `GLINT_DUR`, `TAG_LEAD`, `TAG_AT` (9:16 `TAG_AT_P`), `METER_LEAD`, `METER_DUR`, `METER_TO`, `SCORE_TO`, `CAM.bMacro` / `bUp` |
| 101.40–105.10 | V3 C chat + reward | close on the screen: the user asks on "Every", Mink types, answers on "ends", the user writes a big "yay!!" on "yay" (Mink beams); a gold star arcs in and slaps onto the glass on "rewarded" (+1, the score and star count tick, a small camera kick); REWARD! chip | 'Every chat that ends in "yay!" gets rewarded just right' | `v3.ts` `chatState`, `minkPose` (star, gaze), `camAt('C')` | `V3.chat`, `V3.reward` | `STAR_FLY`, `STARS_BEFORE`, `SCREEN_BLOOM`, `CAM.c0` / `c1` |
| 105.10–107.62 | V3 D report card | the report card swings down over the chat on "But"; the red pen writes A+ by THE OUTSIDE: its smile on "grades", circles it and draws ☺ on "outside"; THE INSIDE: what it wants gets a grey NOT GRADED stamp | "But training grades the outside." | `v3.ts` `prepare` (card ink), `update` (card swing); `v3-card.ts` `ReportCard.draw` | `V3.card` | `CARD_LEAD`, `PEN_A`, `CIRCLE_DUR`, `CARD_AT` (9:16 `CARD_AT_P`), `SCREEN_BLOOM` |
| 107.08–109.86 | V3 D x-ray | the camera rises over Mink's shoulder on "What I want's", then swings behind it; on "out" an X-RAY: INSIDE MINK lens opens through the candy shell and fills the frame by "sight". Inside is the hero: a frosted specimen jar holding the AI's ice cream (builder A's blue `Scoop` on a `Cone`, flavour 'ai', the same blue scoop as the last chorus's fogged door), soft through the frost. The butter tag WANTS: ???? / NOT GRADED · NOT SEEN drops in beside it after "sight"; WHAT IT REALLY WANTS rings the scoop. The ears, fan, cables, star stickers, mug and report card are cleared for the close-up | "What I want's out of sight" | `v3.ts` `xrayLens`, `camAt('D')` (`CAM.dive`, `CAM.push`, `CAM.inside`, `insideFovP`), `minkPose` (scoop, clean), `hud`; `ic-mink.ts` pose `cut`, `scoop`, `clean`, `want` | `V3.inside` | `LENS_OPEN`, `LENS_R`, `LENS_FILL`, `LENS_FILL_LEAD`, `DIVE_END_AFTER_SIGHT`, `SCOOP_AFTER_OUT`, `SCOOP_GLOW`, `RING_R`, `IN_TAG` / `IN_TAG_P`, `IN_TAG_AFTER_SIGHT`, `INSIDE_LIFT_P`; the jar's size `MK.want` in `ic-mink.ts` |
| 109.86–113.68 | V3 E know / care | builder C's KNOW/CARE clipboard on the desk beside Mink: KNOW ticks on "know" while Mink reads it; on "(I just don't care!)" the camera eases in, CARE is crossed on "don't", one frame of blue in Mink's eyes and antenna on "care", then its sweet ^ ^ smile | 'I know it's not what "yay" was for' · "(I just don't care!)" | `v3.ts` `update` (kc.pose), `minkPose` (glitch, happy), `camAt('E')` | `V3.knowcare` | `GLITCH_FRAMES`, `KC_AT`, `CAM.e0` / `e1`, `E_SHIFT_P` (9:16) |
| 113.68–115.44 | ASIDE S0 sticker | v3's last frame frozen; on "Sound" the camera lifts off: it's a glossy sticker on a printed report on a desk, the candy grade drains to daylight; on "made-up?" it peels off from a corner (its liner reads IMAGINARY) and flies away; THIS ONE IS REAL chip | "Sound made-up?" | `aside.ts` `camAt` (S0), `update` (peel, fly, grade drain), `prepare` (`renderV3Still`); `aside-sticker.ts` | `ASIDE.liner`, `ASIDE.real` | `LIFT_DUR`, `LIFT_K`, `PEEL_LAG`, `PEEL_DUR`, `FLY_DUR`, `STICKER_AT`, `STICKER`, `DOC_GRADE`, `V3_GRADE` |
| 115.44–119.90 | ASIDE S1 report | the printed RESEARCH SUMMARY; a highlighter marks 2025 on "twenty", REAL AI · IN TRAINING on "AI", ANTHROPIC on "Anthropic", (A TOP AI LAB) on "top"; the camera follows the marks; SOURCE: ANTHROPIC RESEARCH, NOV 2025 lands and stays to the end | "In twenty twenty-five, an AI in training at Anthropic, a top AI lab," | `aside.ts` `ink`, `camAt` (S1, `phraseTarget`); `aside-print.ts` `drawReport` | `ASIDE.report`, `ASIDE.source` | `HL_DUR`, `CAM.s1Off` / `s1OffP`, `S1_LOOK_P`, `DESK.paper`, `DAY` (the sun through the blinds) |
| 119.90–122.08 | ASIDE S2 tests | the monitor: TESTS = CHECKS ON ITS WORK, five rows FAILED; on "cheat" the line sys.exit(0) ← quit early → tests say "all passed" lights, every row flips to PASSED, ALL TESTS PASSED; the red CHEATED stamp slams on "tests" (camera kick) | "learned to cheat on its coding tests." | `aside.ts` `prepare` (S2), `hud` (stamp); `aside-print.ts` `drawTests` | `ASIDE.tests`, `ASIDE.cheated` | `HACK_LEAD`, `FLIP_DUR`, `STAMP_LEAD`, `CAM.s2` / `s2P` |
| 122.08–124.08 | ASIDE S3 own | wide on the desk, nobody at it: the editor types a cheat detector by itself; NOBODY TAUGHT IT THIS PART on "all" | "Then, all on its own," | `aside.ts` `prepare` (S3), `camAt` (S3), `hud`; `aside-print.ts` `drawEditor` | `ASIDE.editor`, `ASIDE.nobody` | `TYPE_END`, `CAM.s3` / `s3P`, `DESK.chair` |
| 124.08–126.94 | ASIDE S4 detector | the CHEAT DETECTOR (THE AI WAS ASKED TO HELP BUILD THIS) assembles: a lens, a green WATCHING light, a power wire; on "sabotaging" a cursor with scissors snips the wire; the light dies to OFF on "catch"; 12% OF THE TIME / IT TRIED TO SABOTAGE THE DETECTOR | "it started sabotaging the code meant to catch it." | `aside.ts` `prepare` (S4), `hud`; `aside-print.ts` `drawDetector` | `ASIDE.detector` | `BUILD_DUR`, `SNIP_AFTER`, `DARK_DUR`, `CAM.s4` / `s4P` |

**Recipes (verse 3, aside).**
- **Move a hit.** Change the named constant at the top of `v3.ts` / `aside.ts` (the table names it). Every time is looked up by word text in `v3-time.ts` / `aside-time.ts`; `FB` holds fallbacks only.
- **Change a word.** `copy.ts` → `MINK` (the badge, the chat header, the meter, the input field), `V3`, `ASIDE`.
  - SETUP (reload to see it): the badge, the door sticker, the shelf tags, the report card's print and the sticker's liner.
  - Live: the chat bubbles, the meter label, the report's highlighter, the monitor's screens and every HUD chip.
- **Change a fact in the aside.** Check it against the sources in `songs/05-ice-cream/lyrics.md` (revision notes, 2026-10-01). Edit `ASIDE` and keep each string's `src`. The study's own numbers: the sabotage attempts were 12%. The test rows are a labelled RE-CREATION.
- **Change Mink's look.** `heroes/ic-mink.ts` (shared with E's bridge and A's ch2 sticker). Its header documents every pose param. The case colours are `shellMat`, `caseU.uFace` and `uWall`. The want's glow is `wantMaterial`.
- **Change the light.** v3 uses `LIGHT` in `v3-set.ts` (key, rim, kicker, fill) and the grade `GRADE` at the top of `v3.ts`. The aside uses `DAY` in `aside-set.ts` and `DOC_GRADE` in `aside.ts`.
- **Re-render.**
  ```bash
  npx tsx render/frames.ts --video icecream-3d --at 94.62,96.3,99.4,100.9,102.9,103.9,106.6,107.75,108.6,111.0,113.15,113.4 --out /tmp/ic-d
  npx tsx render/frames.ts --video icecream-3d --at 114.25,114.45,116.4,118.9,120.8,121.45,123.3,125.0,126.6 --out /tmp/ic-d
  ```
  Then run both again with `--w 1080 --h 1920`.

**Gotchas (builder D).**
- three only renders opaque objects into the transmission buffer. So from outside the case, the hidden want is an opaque ShaderMaterial (`wantMaterial`) that raymarches a soft scoop-on-a-cone glow, and it shows through the candy shell. The real frosted glass jar with builder A's scoop (`pose.scoop`) is transmissive, so it only shows through an x-ray cut (`pose.cut`), never through the shell.
- **shadowMap is on for the whole film** (v3 and the aside enable `renderer.shadowMap` at load, and every section sets up at load, so it's deterministic). Only lights you set `castShadow` on cast shadows.
- In the x-ray close-up the report card is hidden from just after "out": seen through the candy shell's edge it refracts into white streaks.
- The case is one mesh with per-vertex regions (`aReg`: face, pocket walls, shell) blended in the shader. Don't split it into material groups: the triangle split stair-steps.
- The X-RAY lens is a screen-space hole (`pose.cut`, render pixels from the bottom-left). The HUD ring hides its hard edge. The lens centre tracks `anchor('want')`.
- `renderV3Still()` renders v3's last frame (pinhole, no post) into the aside's sticker once per page load, in the aside's first `prepare`. If v3 is broken, the sticker falls back to a flat Mink face (`fallbackStill`).
- v3's lyric look is the machine voice (blue mono, low). The aside's is plain Inter Tight, high (`paper` theme on daylight). The monitor shots are framed with headroom so the lyric sits on the wall, not the screen.
- PCFSoftShadowMap is gone in three r186 (it falls back to PCF). Shadow softness comes from `shadow.radius`.
- 9:16: the aside's monitor turns on its pivot (`DESK.monitorTall`, a 1000×1600 canvas). The screen drawings in `aside-print.ts` lay themselves out from the canvas size, so a change to a screen must be checked in both aspects.
- v3's lyric look sets `backFont: 'mono'`, so Mink's backing echo "(I just don't care!)" is drawn in the machine voice.

## Bridge (builder E)
<!-- builder E: bridge 126.94–154.89 (the chorus slams on at 154.89; its first word is 155.04) -->

**The idea.** The freezer aisle at night. The camera walks one wall of doors. Each rung of Mink's ladder is a PAIR of doors side by side: the human world's twin on the left (warm, its plate HUMANS · EVOLUTION GOT…) and Mink's twist on the right (Cherenkov blue, MINK · THE AI GETS…). Each door lights on its word, each has its tag, and Mink's GOT row is written on the key word. The chip ONE WAY IT COULD GO · NOT A PREDICTION stays the whole bridge (the book: none of the vignettes are predictions). The ladder HUD (top left; one line under the chip in portrait) lights the current rung.

**Files.**
- `sections/bridge.ts`: the shot dispatch (`shotAt`, cuts `CUT_LEAD` before each line), the walking camera (`walkCam`, `truckStart`), the flood and rack shots, the door states passed to the aisle, the grade (mis-registration jolts on each door), the HUD (`chip`, `ladder` / `ladderCompact`, `gauge`, `youCallout`, `tokenCallout`, `whyMark`) and the lyric look.
- `sections/bridge-time.ts`: every word time, found by line text then word text (`bridgeTimes`, `LINES`); `FB` holds fallbacks only.
- `sections/bridge-set.ts`: the night set on builder A's `heroes/ic-aisle.ts` (`NightSet`: rung pairs on the LEFT wall at doors `PAIRS`, the lit door plates `PLATE_V`, the wall frame `wallPt(u, v, w)`, door-local content groups under A's cabinet anchors, `RACK_U`).
- `sections/bridge-rungs.ts`: everything behind the eight doors and the tags (`Rungs`): when each door lights (`DOOR_ON`, the `STUTTER`), the light pool (`POOL`, `POOL_POWER`, `POOL_AT`), the props' scales and spots, the tags (`TAG_SCALE`, `TAG_HANG_V`), the flood tag (`FLOOD_TAG`) and its static strip (`StaticStrip`, `STATIC_UV`).
- `sections/bridge-cages.ts`: pair 0's two sheds (`Shed('human' | 'hen')`, `SHED` layout, `PERSON_SCALE`), built true-size and then slid into the 0.72 m cabinet by FORCED PERSPECTIVE toward the pair shot's eye (`forced`, `applyForced`; `SHED.zNear / zFar / zK`). Also `paperPerson()` (the "you" of pair 1).
- `sections/bridge-puppets.ts`: the yay-puppets (`Marionettes`: lacquered turned-wood dolls with hinged jaws, cross-bar controls, strings recomputed per pose, the YAY! bubbles, the paper "you" yanked out on "swap").
- `sections/bridge-tokens.ts`: the glitch-word candies (`TokenCandies`: the real tokens as glowing mono type in cellophane wrappers; the hero token's three parts light on "Solid / Gold / Magic-karp").
- `sections/bridge-angry.ts`: the red candy-plastic chat bubbles (`AngryBubbles`).
- `sections/bridge-world.ts`: the unrecognisable world (`Flood`: one raymarch on a full-screen quad writing depth: gyroid sponges, twisted rings, gimbals, crystal spines per door cell; `uClearZ` keeps the rack clear).
- `sections/bridge-rack.ts`: the paperback spinner rack (`SpinnerRack`: invented retro covers drawn at setup, the blank cover and its shelf-talker).
- `sections/bridge-kit.ts`: small shared pieces (paper materials and cut-out outlines, canvas labels, fog/frost textures, glow cards, `setEnv` / `fixEnv`).
- Heroes used (other builders'): `ic-aisle.ts` (A: the aisle, night mode, `shelves:false`, `walls`, `tint`, `fogEmitters`), `ic-tag.ts` (A: every tag), `ic-props.ts` (C: `PillPack`, `SweetenerPacket`), `ic-peacock.ts` (C: the fan, clipped to its case), `ic-mink.ts` (D: Mink grinning, its screen's angry messages).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 126.94–128.26 | BR-A night aisle | the aisle after closing: one tube stutters on, every freezer glows faintly blue, the sign IF MINK GETS / WHAT IT WANTS, the rack far off at the end; a low slow push and rise | (instrumental) | `bridge.ts` `update` (shot A camera, `wake`) | `BRIDGE.sign`, `BRIDGE.chip` | `A_CAM`, `NIGHT_GLOW`, `A_TUBE_U`, `SET_LIGHT` |
| 128.26–131.96 | BR-B wall of smiles | long lens into Mink's door (pair 0, R) on "Zero": rows of painted smiles glowing in the dark; the case lamp barely on; Mink's tag TRAINED FOR: DELIGHT, GOT: EXACTLY "DELIGHT" written on "trained"; the DELIGHT gauge swings up on "smiles" and pins on "exactly" (PINNED); ladder: 0 TWISTS · THE FAIRYTALE | "Zero twists: I want your smiles, exactly what they trained" | `bridge.ts` `walkCam` (k = 0), `gauge`; `bridge-rungs.ts` `pose` (smiles), `bridge-cages.ts` `Shed.pose` | `BRIDGE.mink.zero`, `BRIDGE.gauge`, `BRIDGE.ladder` | `ZOOM_FOV(_P)`, `ZOOM_AT`, `LAMP_DARK` |
| 131.96–135.80 | BR-C caged smilers / hen shed | zoom out on "Cheapest": the shed lights on "Humans": paper people in candy cages, HAPPY drips (every drop falls together on "drip"); the twin door lights on "cages": a battery-hen shed in the same paper; Mink's tag flips to CAGED SMILERS · THE CHEAPEST SMILES, LIKE A FACTORY FARM | "Cheapest smiles? Humans in cages, happy on a drip, contained" | `bridge.ts` `walkCam` (`ZOOM_OUT`); `bridge-rungs.ts` `pose`; `bridge-cages.ts` | `BRIDGE.twins[0]`, `BRIDGE.mink.cages`, `BRIDGE.drip` | `ZOOM_OUT`, `DOOR_ON`, `SHED`, `PERSON_SCALE` |
| 135.80–139.68 | BR-D yay-puppets | truck to pair 1 on "One"; Mink's door lights on "twist": a paper person (YOU callout); the pill pack's door lights on "pill"; on "swap" the paper you is yanked up and out; three marionettes drop in on "puppets" (tag: YAY-PUPPETS); the camera pushes in; on each "yay" all three jaws clack, arms shoot up and YAY! bubbles pop | 'One twist, like the pill: swap you for puppets singing "yay, yay, yay"' | `bridge.ts` `walkCam` (k = 1, `PUPPET_PUSH`), `youCallout`; `bridge-puppets.ts` `Marionettes.pose` | `BRIDGE.twins[1]`, `BRIDGE.mink.puppets`, `BRIDGE.yay`, `BRIDGE.you`, `BRIDGE.pill` | `TRUCK_DUR`, `TRUCK_LEAD`, `PUPPET_PUSH`, `PUPPET_FLOOR`, `PILL_SCALE` |
| 139.68–143.40 | BR-E glitch-word candies | truck to pair 2; sweetener packets light on "fake"; Mink's door on "gibberish": three glowing token candies (" SolidGoldMagikarp", " attRot", " PsyNetMessage"; tag GIBBERISH); push in on "Solid": the hero token lights in three parts on "Solid / Gold / Magic-karp"; callout A REAL GLITCH-WORD FOUND INSIDE AN AI, 2023; sparkle on "sweet"; back out on "tastes" | 'Like fake sugar: gibberish, "Solid Gold Magic-karp," tastes sweet today' | `bridge.ts` `walkCam` (k = 2, `TOKEN_PUSH`), `tokenCallout`; `bridge-tokens.ts` | `BRIDGE.tokens`, `BRIDGE.tokenFoot`, `BRIDGE.tokenSub`, `BRIDGE.twins[2]`, `BRIDGE.packet` | `TOKEN_PUSH`, `PACKET_SCALE` |
| 143.40–147.10 | BR-F peacock / anger | truck to pair 3; the peacock's door lights on "peacock's" and the tail fans on "tail"; Mink's door on "I like": on "angry" Mink grins, red bubbles burst out, its screen fills with angry messages (tag: ANGER), the lyric turns red for the word; on "Nobody" a big ? with a leader from Mink's mouth, NOBODY KNOWS WHY on "knows" | "Like a peacock's tail: I like you angry. Nobody knows why" | `bridge.ts` `walkCam` (k = 3), `whyMark`, `lyrics`; `bridge-rungs.ts` `pose`, `prepare`; `bridge-angry.ts` | `BRIDGE.twins[3]`, `BRIDGE.mink.anger`, `BRIDGE.angry`, `BRIDGE.angryChat`, `BRIDGE.why(Sub)` | `PEACOCK_SCALE`, `MINK_SCALE` |
| 147.10–151.26 | BR-G the flood | the camera turns down the aisle (short shutter); every door ahead swings open on "Twist" (left wall) and "twist" (right), cold fog rolls out, impossible blue forms grow out of the cabinets into the aisle; a tag swings in overhead: GOT: blue static, written on "recognize" (focus racks to it); ladder: TWIST ON TWIST · REAL LIFE | "Real life? Twist on twist: a world you wouldn't recognize" | `bridge.ts` `update` (shot G camera, door states); `bridge-world.ts` `Flood`; `bridge-rungs.ts` (flood tag) | `BRIDGE.mink.unknownFoot` | `TURN_DUR`, `FLOOD_CAM`, `FLOOD_GROW`, `FLOOD_Z`, `FLOOD_DOOR0`, `FLOOD_TAG`, `STATIC_UV` |
| 151.26–154.89 | BR-H the spinner rack | close on a drugstore rack of retro sci-fi paperbacks (THE ROBOT REVOLT, THE EVIL CEO, …) among the receding forms; it spins, slows and stops on "like" with the blank cover facing us: THE REALISTIC ONE · NOBODY WROTE IT; the tube dies after "that."; dark until the chorus slams on | "Nobody would want to read a story like that." | `bridge.ts` `update` (shot H camera, `spin`, `die`); `bridge-rack.ts` | `BRIDGE.rack` | `RACK_CAM`, `RACK_TURNS`, `RECEDE`, `DARK_LAG`, `DARK_FLOOR`, `BLANK_LAST`, `SAMPLES_RACK`, `RACK_U` |

**Recipes (bridge).**
- **Move a hit.** Each is keyed to its word in `bridge-time.ts` (`bridgeTimes`). When a door lights: `DOOR_ON` in `bridge-rungs.ts`. Cuts: `CUT_LEAD`. The trucks: `truckStart` and `TRUCK_DUR` in `bridge.ts`.
- **Change a word.** `copy.ts` → `BRIDGE`. SETUP (reload): the door plates, the tags (Mink's GOT values and foots, the twins' tags), the IV-bag label, YAY!, the tokens, the angry bubbles, the rack's covers and shelf-talker, the aisle sign. Live: the chip, the ladder, the gauge, YOU, the token callout, the ?, Mink's on-screen messages.
- **Swap a rung's twin or twist.** The content of door (k, 'L' | 'R') is built in `Rungs.build` and posed in `Rungs.pose`; each sits in `set.content(k, side)` (door-local metres: x along the wall, y = height, z out of the glass, the cabinet runs back to z ≈ -0.72).
- **Change the light.** The aisle's night level `SET_LIGHT`, the other doors' glow `NIGHT_GLOW`, the case tints `CASE_TINT`, the dark separator doors `SEPARATORS`, the pooled case lamps `POOL_POWER` / `POOL_AT`, the grade `GRADE` (mis-registration: `G.aberration` / `G.glitch` jolt on each door's word).
- **The ending.** The tube dies `DARK_LAG` after "that." (exposure sinks to `DARK_FLOOR`); the blank cover then glows `BLANK_LAST` times brighter, the last thing lit before the chorus slams on.
- **Samples.** 8 per frame; the flood `SAMPLES_FLOOD` (10) and the rack `SAMPLES_RACK` (16: the defocused door frames behind it split into streaks at 8). The rack's aperture is `RACK_CAM.ap`.
- **Re-render the bridge, both aspects.**
  ```bash
  npx tsx render/frames.ts --video icecream-3d --at 127.6,129.9,131.2,134.8,136.9,139.1,141.9,145.5,146.3,149.9,153.4 --out /tmp/ic-e
  npx tsx render/frames.ts --video icecream-3d --at 127.6,129.9,131.2,134.8,136.9,139.1,141.9,145.5,146.3,149.9,153.4 --w 1080 --h 1920 --out /tmp/ic-e-p
  ```
- **Lyric look.** Mink is the machine voice: blue Martian Mono, low; red only while "angry" is sung (`lyrics()` in `bridge.ts`, `RED_LEAD`). The kit themes a whole line, so the line is red for exactly that word's duration.

**Gotchas (builder E).**
- The bridge has its own instance of A's `Aisle` (doors 0..25). Rung pairs use the LEFT wall only (A's choruses use R(3..8) in their own instance). The single doors between pairs (`SEPARATORS`) are emptied and dark so each lit pair stands alone.
- `onBeforeCompile` materials whose closures differ only by captured values share ONE program unless `customProgramCacheKey` differs (A fixed this in the aisle's interiors; `bridge-kit.ts` `paperMats` keys by tile size).
- A merged geometry without groups draws NOTHING with a material array: the paper heads use `paperMats(...)[0]` (the faces were floating with no heads until this was found).
- The sheds are forced perspective toward `PAIR_EYE_W` / `PAIR_EYE_V` (`bridge-rungs.ts`): moving the pair-0 camera far from that eye shows the trick (the rows shear). The drips are posed true-size and forced per frame.
- The peacock's fan is wider than its door: its materials get two clipping planes at the case walls (`renderer.localClippingEnabled` is set in setup).
- The house fonts have no shade glyph (▒), so the flood tag's GOT row is a shader strip of blue static (`StaticStrip`), revealed on "recognize"; `BRIDGE.mink.unknown` stays ''.
- Only opaque objects reach the transmission buffer: everything glowing behind A's door glass here is opaque or additive (no transmission shells around the tokens).

## Choruses (builder A)
<!-- builder A: ch1 31.06–47.54 · ch2 77.94–94.34 · ch3 154.89–169.79 (one module, chorus.ts; per-id state) -->

**Files.**
- `sections/chorus.ts`: the module for all three choruses. ch1's shots (spans `buildState`, cameras `camFor`, door states `doorsFor`, the light rig, HUD, lyric look); it dispatches ch2 / ch3 to `ch-v23.ts`. Samples and shutter per shot.
- `sections/ch-v23.ts`: ch2's and ch3's shots (`spans23`, `cam23`, `doors23`, `update23` (props, light, grade), `hud23`, `lyrics23`).
- `sections/ch-time.ts`: every chorus hit keyed to its word: the line by its text (the k-th line when it repeats), then the word by its text (`chorusTimes`). `FB` / `FB3` hold the aligned take's offsets from each chorus's first "Ice", used only if the aligner ever loses a word.
- `sections/ch-set.ts`: the one shared world (`chorusWorld`): the aisle; the hero tower on a pink pedestal IN THE AISLE in front of the open, stocked R3 freezer (`towerX`, `PEDESTAL_OUT`, `PEDESTAL_Y`); the melted/frozen bowls on the counter in front of R2 (ch1); ch1's shelf tag hanging in R3's doorway and its NO! stamps; the frost writing; builder B's two prediction bubbles with a soap-film rim (`BubbleRim`) and trails; ch3's AI scoop behind R2 and its tag (`AI_TAG_STRING`); the light rig (`lightProduct`: soft-box key and gel rims, `inside` puts the key in the case's top corner; `lightTower`: a dimmed soft box + a tight key spot + the cold backlight from inside R3, values in `HERO_LOOK`); door numbers (`HERO`, `FROZEN_DOOR`, `FROST_DOOR`, `AI_DOOR`, `MISS_DOORS`); case tints `TINT`, `CASE_PASTELS`; `CH1_GRADE`; the studio reflections (builder C's `studioEnv('day')`). Also `poseOpening(W, cin, t)`: the aisle as ch1's first frame shows it (builder B's v1 dive calls it to land seamlessly).
- `sections/ch-exhibits.ts`: ch2's cases R6–R9 (builder C's sweetener packets, chili, peacock feather and pill pack at display scale, each with verse 2's own tag) and the NEXT AISLE: AI door's sticker (Mink's face via builder D's `drawMinkFace`) and blue glow.
- Heroes (builder A, APIs in each header): `heroes/ic-scoop.ts` (scoops, cones, towers, tubs, the melted bowl, the AI's scoop), `heroes/ic-aisle.ts` (the freezer aisle: doors, frost/fog, frost writing and wiped writing, tints, day/night), `heroes/ic-tag.ts` (the shelf tag and the stamp).

Door map (right wall; door 0 is nearest the camera end): R2 the dark case behind the counter (ch1) / the AI's scoop (ch3) · R3 the stocked freezer standing open behind our tower, which stands in the aisle (all) · R5 frost writing (ch1) · R6–R7 the guesses bounce (ch1) · R6 sugar, R7 chili, R8 peacock, R9 pill, R10 frost writing, R11 NEXT AISLE: AI (ch2).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 31.06–31.60 | CH1 OPEN | down the freezer aisle from its mouth (v1's dive lands here); the doors down both walls burst open on "Ice", nearest first, cold fog rolls out; a flash | "Ice cream!" | `chorus.ts` `camFor('open')`, `doorsFor` (cascade) | `AISLE` (sign, header) | `OPEN_EARLY`, `OPEN_DUR`, `OPEN_STAGGER` |
| 31.60–32.86 | CH1 BEAUTY | macro on the tower's pedestal in the aisle, the open stocked freezer behind it as bokeh, a cold backlight rim, fog rolling low: the strawberry scoop drops into the waffle cone on "cream" and squashes; the mint one lands on the echo; the first drips start to run | "cream! (Ice cream!)" | `camFor('beauty')`; `ic-scoop.ts` `Tower.pose` | — | `LAND_AFTER`, `FALL`, `DRIP_AFTER`, `DRIP_DUR`, `TOWER_FROST`, `HERO_LOOK` (ch-set.ts), `MACRO_SET_LIGHT`, `PRODUCT_GRADE` |
| 32.86–35.14 | CH1 MISS | three-quarters onto the closed doors R6–R7: the aliens' guesses (builder B's bubbles, iridescent soap-film rims and trailing bubbles: jet fuel, bear fat with honey and salt) float in and bounce off the glass on "saw" and "coming"; ALIEN GUESS #1 / #2 callouts; HARD CALL on "coming" | "Nobody saw it coming" | `camFor('miss')`, `update` (flight, trails), `hud` | `CHORUS.miss`, `CHORUS.hard1` | `HIT_AFTER`, `HARD_AFTER` |
| 35.14–36.48 | CH1 STACK | crane up the tower: vanilla lands on "Ice", chocolate on the echo | "Ice cream! (Ice cream!)" | `camFor('stack')` | — | `LAND_AFTER`, `FALL` |
| 36.48–38.26 | CH1 FROZEN | the counter in front of R2 (a dark case behind): the same strawberry serving melted (a cream pool with a glossy skin and unmelted bits, left) and frozen (rime on its ridges, right); MELTED · SAME NUTRITION · NOBODY WANTS IT and FROZEN · … EVERYONE WANTS IT; frost ferns grow in from the case's edges on "frozen" | "And it has to be frozen" | `camFor('frozen')`, `bowlPos`, `doorsFor` (frost), `hud` | `CHORUS.melted`, `CHORUS.frozen` | `FROST_GROW`, `FROST_TO`, `BOWL_GAP`, `BOWL_GAP_P`, `BOWL_S`, `TINT.frozen` |
| 38.26–40.92 | CH1 TAG | the shelf tag swings in beside the tower: HUMANS · TRAINED BY EVOLUTION / TRAINED FOR: ENERGY / SO YOU GET: ENERGY? / THE OBVIOUS GUESS; a red NO! on each "no" | "You don't get what you train for (no, no, no)" | `camFor('tag')`, `update` (tag swing, stamps) | `CHORUS.tag.front`, `CHORUS.tag.no` | `STAMP_AFTER` |
| 40.92–42.06 | CH1 GOT | the tag flips on "get": GOT: ICE CREAM (FROZEN!) / PREDICTED BY: NOBODY; the camera pulls back to the tower and the cherry lands on "cream" | "You get ice cream" | `camFor('tag')` (`back`), `Tower.pose` (cherry) | `CHORUS.tag.back` | `FLIP_DUR`, `LAND_AFTER` |
| 42.06–43.84 | CH1 FROST | square onto R5: each word freezes onto the glass as it's sung | "You don't get what you train for" | `camFor('frost')`, `doorsFor` (write) | `CHORUS.frost` (MIRRORS THE LYRIC) | — |
| 43.84–47.54 | CH1 AISLE | pull back and swing round down the endless aisle; the doors light in a wave on "something" and fling open on "(ice cream!)"; a flash | "You get something weird and sweet (ice cream!)" | `camFor('aisle')`, `doorsFor` (wave) | — | `AISLE_STAGGER` |
| 77.94–78.66 | CH2 OPEN | the doors burst open again on "Ice" (the tower stands finished, no cherry yet) | "Ice cream!" | `ch-v23.ts` `cam23('open')`, `doors23` | — | — |
| 78.66–79.80 | CH2 SUGAR | the fake-sugar case (pink): three sweetener packets; verse 2's tag PRIZE · FAKE SUGAR / ENERGY → FAKE SUGAR (0 CAL) | "cream! (Ice cream!)" | `caseCam`; `ch-exhibits.ts` | `V2.tags.sugar`, `PROPS.packet` | `EX_TAG`, `EXHIBIT_TINT` |
| 79.80–82.16 | CH2 CHILI | the hot-pepper case (butter): the chili flares with heat on "coming"; tag PAIN, ON PURPOSE | "Nobody saw it coming" | `caseCam`, `Exhibits.pose` (heat) | `V2.tags.chili` | `HEAT_RISE` |
| 82.16–83.66 | CH2 PEACOCK | the peacock case (teal): one eyespot feather in a slim vase; tag GENES → PREDATOR BAIT | "Ice cream! (Ice cream!)" | `cam23('peacock')` | `V2.tags.peacock` | — |
| 83.66–85.26 | CH2 ROWFROST | the row of four cases from up the aisle; frost crystallises over all of them on "frozen" | "And it has to be frozen" | `cam23('rowfrost')`, `doors23` | — | `ROWFROST_GROW`, `ROWFROST_TO` |
| 85.26–87.90 | CH2 RAIL | the row of tags (sugar, chili, peacock); a red NO! on each tag, one per "no" (portrait: a quick pan to each tag); EVOLUTION'S PRIZES chip | "You don't get what you train for (no, no, no)" | `cam23('rail')`, `hud23` | `CHORUS.exhibitsChip`, `CHORUS.tag.no` | `STAMP_AFTER` |
| 87.90–89.02 | CH2 TOWER | back to our tower and its tag (GOT: ICE CREAM); the cherry lands on "cream" | "You get ice cream" | `cam23('tower2')` | — | `LAND_AFTER` |
| 89.02–90.82 | CH2 FROST | the words freeze onto R10's glass | "You don't get what you train for" | `cam23('frost2')` | `CHORUS.frost` | `FROST2_DOOR` |
| 90.82–94.34 | CH2 NEXT | truck on and swing square onto the NEXT AISLE: AI door (Mink's face, TRAINED THE SAME BLIND WAY, a blue glow inside); a push in; the doors flash on "(ice cream!)". Builder D's v3 opens on the same door | "You get something weird and sweet (ice cream!)" | `cam23('next')`, `doors23` | `CHORUS.next` | `NEXT_DOOR` |
| 154.89–156.46 | CH3 SLAM | the bridge's night aisle (one tube); on "Ice" the lights slam back on, brighter than before, a white flash; the doors burst open | "Ice cream! (Ice cream!)" | `cam23('slam')`, `update23` (mode, grade) | — | `SLAM_EARLY` |
| 156.46–157.98 | CH3 TOWER | crane up our finished tower (cherry on top) | "Nobody saw it coming" | `cam23('tower3')` | — | — |
| 157.98–160.18 | CH3 AI | whip onto R2: behind the glass, a pale-blue scoop glowing Cherenkov from inside (THE AI'S ICE CREAM plate on the door), tag AN AI · TRAINED BY A LAB / DELIGHT → ????; the row WHAT IT WILL WANT: [HARD CALL] lands on "(Nobody" | "The AI's ice cream? (Nobody knows!)" | `cam23('ai')`, `hud23` (`callRow`) | `CHORUS.aiTag`, `CHORUS.aiDoor`, `CHORUS.hard3` | `HARD_AFTER`, `AI_TAG_Z_P` (portrait tag position) |
| 160.18–161.78 | CH3 FOG | the glass fogs over from "won't" to "coming" (the tag too); only the blue glow is left | "And you won't see it coming" | `cam23('fog')`, `doors23` | — | `FOG_FROM`, `FOG_START` |
| 161.78–164.40 | CH3 EASY | two-shot: our tower before its open freezer (HUMANS · TRAINED FOR ENERGY · GOT ICE CREAM) and the fogged blue case (AN AI · TRAINED FOR DELIGHT · GOT ????); a second row THAT IT WON'T BE WHAT YOU TRAINED: [EASY CALL] lands on "train" under the HARD CALL row (each claim on its own chip's row); the glow pulses on each "no" | "You don't get what you train for (no, no, no)" | `cam23('easy')`, `hud23` (`callRow`) | `CHORUS.easy3`, `CHORUS.easyNames` | `EASY_AFTER`, `HERO_OPEN3` |
| 164.40–165.58 | CH3 TOWER | our tower again, the AI's blue light on its far side | "You get ice cream" | `cam23('towerAi')` | — | — |
| 165.58–167.47 | CH3 WIPE | the words are wiped clear through the fogged glass, blue light through the letters | "You don't get what you train for" | `cam23('wipe')`, `doors23` (write `wipe`) | `CHORUS.frost` | — |
| 167.47–169.79 | CH3 END | hold on the fogged blue door, a slow push; the letters mist back over; into the outro | "You get…" | `cam23('end')` | — | `REFOG` |

Throughout: the slate `SHARED.slate` + `CHORUS.chapter[0..2]`.

**Recipes (choruses).**
- **Move a hit.** Every time comes from `ch-time.ts` by word text (`T.cream1`, `T.no[k]`, `T.frozen`, `T.get6`, `T.train5`, …). Nudge it with the named lead/lag at the top of `chorus.ts` (ch1) or `ch-v23.ts` (ch2/ch3).
- **Move a cut.** `CUT_LEAD` (both files): each shot cuts this long before its line's first word. The span lists are `buildState` (ch1) and `spans23` (ch2/ch3).
- **Change a word.** `copy.ts` → `CHORUS` (tags, chips, callouts, the frost line, the stickers), `SCOOP` (tub labels), `AISLE` (the hanging sign and header strip). ch2's tags are verse 2's own (`V2.tags`) and its props print `PROPS`. SETUP (reload to see it): tags, stickers, tub labels, the sign, the frost writing; live: every HUD chip and callout.
- **Recolour a case.** `TINT` (ch-set.ts) for the tower, counter and AI cases; `EXHIBIT_TINT` (ch-exhibits.ts) for ch2's; `PASTELS` (chorus.ts) for the wide shots.
- **Re-light a product shot.** `PRODUCT_LIGHT` and `lightProduct(W, target, k, rims, inside)` in `ch-set.ts`; the tower's macro look is `HERO_LOOK` (case tint, freezer glow, backlight, key split) and `lightTower`. The per-shot calls are in `chorus.ts` (ch1, the `switch (sp.shot)` after the tag) and `update23`.
- **Move the tower or the AI's case.** `towerX` / `PEDESTAL_OUT` / `PEDESTAL_Y` and `AI_DOOR` in `ch-set.ts`. If you move ch1's opening camera (`camFor('open')`), tell builder B: v1's dive lands on it (`CH1_CAM` in `sections/v1.ts`).
- **Re-render.** `npx tsx render/frames.ts --video icecream-3d --at 31.5,32.6,34.6,36.3,38.1,40.3,41.95,43.6,46.6,79.3,81.4,82.9,85.0,87.6,88.95,90.6,93.9,155.2,157.3,159.95,161.6,163.5,165.2,166.9,169.0 --out /tmp/ic-ch` (and again with `--w 1080 --h 1920`).

**Gotchas (choruses).**
- One world serves all three choruses: anything one chorus turns on (the AI scoop, ch2's exhibits, the bowls) must be turned off by the others. `update23` and ch1's `update` each set every piece's visibility.
- Shots are chosen by the frame's time (`sub.frameT`), never the sub-frame's, so a cut never blends two shots inside one frame's shutter.
- Materials patched in `onBeforeCompile` whose code depends on a closure variable need a `customProgramCacheKey` (three.js caches programs by source text): see `interiorEmissive` (ic-aisle) and `faceMaterial` (ic-tag).
- Door glass is alpha-blended, not transmission, so anything behind it (tubs, scoops, exhibits) shows; fog/frost are just more opaque white lit from inside.
- The cold fog only rolls in the wide shots (in a macro it hazes the lens). `fogEmitters` caps how many doors fog at once (10 here).
- ch2 reads `V2.tags` / `PROPS` from builder C's groups: renaming those keys breaks ch2's cases.
- Builder B's v1 borrows this world for its last ~1.8 s (`poseOpening`); anything new you add to the world must be hidden there too (add it to `poseOpening`'s hide list).
- RectAreaLights need `initAreaLights()` once (ic-scoop.ts); the world calls it. The renderer's shadow map is on film-wide (builder D enables it); none of the chorus lights cast shadows.
<!-- end builder A -->
