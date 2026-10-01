# Edit map · No. 05 "Ice Cream" (`icecream-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-05.md](../../../../docs/storyboard-05.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, ch1/ch2/ch3 → `chorus.ts` (per-id state), v2, pre, v3, aside, bridge, outro. Sections follow the singing (the pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/ice-cream/score.ts`. Timing: `public/timing/ice-cream.json` (from `songs/05-ice-cream/timing.json`, anchors in `songs/05-ice-cream/anchors.json`).
- Every word on screen: `copy.ts`. The aside's facts cite `songs/05-ice-cream/lyrics.md` (revision notes, 2026-10-01).

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |

## Re-render a single moment
```bash
npx tsx render/frames.ts --video icecream-3d --at 37.6,158.5 --out /tmp/ic
npx tsx render/frames.ts --video icecream-3d --at 37.6,158.5 --w 1080 --h 1920 --out /tmp/ic-p
```

## Gotchas
- **Video-wide:** three r186 `scene.environment` overrides `envMapIntensity` on materials without their own envMap; assign `cin.envMap` explicitly to control reflections (docs/07-cinema.md).
- *(builders add as they find them)*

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
| 107.08–109.86 | V3 D x-ray | the camera rises over Mink's shoulder on "What I want's"; on "out" an X-RAY: INSIDE MINK lens opens through the candy shell and fills the frame by "sight": inside, the frosted canister with the blue glow (the hidden want), a lilac tag WANTS: ????; WHAT IT REALLY WANTS callout | "What I want's out of sight" | `v3.ts` `xrayLens`, `camAt('D')` (`CAM.dive`, `CAM.push`, `CAM.inside`), `hud`; `ic-mink.ts` pose `cut`, `inside`, `want` | `V3.inside` | `LENS_OPEN`, `LENS_R`, `LENS_FILL`, `DIVE_END_AFTER_SIGHT`, `IN_TAG` |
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
- three only renders opaque objects into the transmission buffer. So the hidden want (`wantMaterial`) is an opaque ShaderMaterial that raymarches its own glow, and it shows through the candy shell. Anything transparent inside the case won't show.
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
- `sections/ch-set.ts`: the one shared world (`chorusWorld`): the aisle, the hero tower on its plinth behind R3, the melted/frozen bowls on the counter in front of R2, ch1's shelf tag and its NO! stamps, the frost writing, builder B's two prediction bubbles, ch3's AI scoop behind R4 and its tag, the light rig (`lightProduct`: soft-box key, pink and mint gel rims; `inside` puts the key behind the glass), door numbers (`HERO`, `FROZEN_DOOR`, `FROST_DOOR`, `AI_DOOR`, `MISS_DOORS`), case tints `TINT`, the studio reflections (builder C's `studioEnv('day')`).
- `sections/ch-exhibits.ts`: ch2's cases R6–R9 (builder C's sweetener packets, chili, peacock feather and pill pack at display scale, each with verse 2's own tag) and the NEXT AISLE: AI door's sticker (Mink's face via builder D's `drawMinkFace`) and blue glow.
- Heroes (builder A, APIs in each header): `heroes/ic-scoop.ts` (scoops, cones, towers, tubs, the melted bowl, the AI's scoop), `heroes/ic-aisle.ts` (the freezer aisle: doors, frost/fog, frost writing and wiped writing, tints, day/night), `heroes/ic-tag.ts` (the shelf tag and the stamp).

Door map (right wall; door 0 is nearest the camera end): R2 counter (ch1) · R3 our tower (all) · R4 the AI's scoop (ch3) · R5 frost writing (ch1) · R6–R7 the guesses bounce (ch1) · R6 sugar, R7 chili, R8 peacock, R9 pill, R10 frost writing, R11 NEXT AISLE: AI (ch2).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 31.06–31.60 | CH1 OPEN | down the freezer aisle from its mouth (v1's dive lands here); the doors down both walls burst open on "Ice", nearest first, cold fog rolls out; a flash | "Ice cream!" | `chorus.ts` `camFor('open')`, `doorsFor` (cascade) | `AISLE` (sign, header) | `OPEN_EARLY`, `OPEN_DUR`, `OPEN_STAGGER` |
| 31.60–32.86 | CH1 BEAUTY | macro in the mint display case, sparkle bokeh behind: the strawberry scoop drops into the waffle cone on "cream" and squashes; the mint one lands on the echo | "cream! (Ice cream!)" | `camFor('beauty')`; `ic-scoop.ts` `Tower.pose` | — | `LAND_AFTER`, `FALL`, `HERO_GLOW`, `HERO_TINT`, `TINT.hero` |
| 32.86–35.14 | CH1 MISS | three-quarters onto the closed doors R6–R7: the aliens' guesses (builder B's bubbles: jet fuel, bear fat with honey and salt) float in and bounce off the glass on "saw" and "coming"; ALIEN GUESS #1 / #2 callouts; HARD CALL on "coming" | "Nobody saw it coming" | `camFor('miss')`, `update` (flight), `hud` | `CHORUS.miss`, `CHORUS.hard1` | `HIT_AFTER`, `HARD_AFTER` |
| 35.14–36.48 | CH1 STACK | crane up the tower: vanilla lands on "Ice", chocolate on the echo | "Ice cream! (Ice cream!)" | `camFor('stack')` | — | `LAND_AFTER`, `FALL` |
| 36.48–38.26 | CH1 FROZEN | the counter in front of R2: the same strawberry serving melted (left) and frozen (right); MELTED · SAME NUTRITION · NOBODY WANTS IT and FROZEN · … EVERYONE WANTS IT; frost crystallises round the glass behind on "frozen" | "And it has to be frozen" | `camFor('frozen')`, `bowlPos`, `doorsFor` (frost), `hud` | `CHORUS.melted`, `CHORUS.frozen` | `FROST_GROW`, `FROST_TO`, `BOWL_GAP`, `BOWL_GAP_P`, `BOWL_S`, `TINT.frozen` |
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
| 157.98–160.18 | CH3 AI | whip onto R4: behind the glass, a scoop glowing Cherenkov blue (THE AI'S ICE CREAM plate on the door), tag AN AI · TRAINED BY A LAB / DELIGHT → ????; WHAT IT WILL WANT: HARD CALL on "(Nobody" | "The AI's ice cream? (Nobody knows!)" | `cam23('ai')`, `hud23` | `CHORUS.aiTag`, `CHORUS.aiDoor`, `CHORUS.hard3` | `HARD_AFTER` |
| 160.18–161.78 | CH3 FOG | the glass fogs over from "won't" to "coming" (the tag too); only the blue glow is left | "And you won't see it coming" | `cam23('fog')`, `doors23` | — | `FOG_FROM`, `FOG_START` |
| 161.78–164.40 | CH3 EASY | two-shot: the fogged blue case (AN AI · TRAINED FOR DELIGHT · GOT ????) and our open case (HUMANS · TRAINED FOR ENERGY · GOT ICE CREAM), the open door edge-on between them; THAT IT WON'T BE WHAT YOU TRAINED: EASY CALL on "train"; the glow pulses on each "no" | "You don't get what you train for (no, no, no)" | `cam23('easy')`, `hud23` | `CHORUS.easy3`, `CHORUS.easyNames` | `EASY_AFTER`, `HERO_OPEN3` |
| 164.40–165.58 | CH3 TOWER | our tower again, the AI's blue light on its far side | "You get ice cream" | `cam23('towerAi')` | — | — |
| 165.58–167.47 | CH3 WIPE | the words are wiped clear through the fogged glass, blue light through the letters | "You don't get what you train for" | `cam23('wipe')`, `doors23` (write `wipe`) | `CHORUS.frost` | — |
| 167.47–169.79 | CH3 END | hold on the fogged blue door, a slow push; the letters mist back over; into the outro | "You get…" | `cam23('end')` | — | `REFOG` |

Throughout: the slate `SHARED.slate` + `CHORUS.chapter[0..2]`.

**Recipes (choruses).**
- **Move a hit.** Every time comes from `ch-time.ts` by word text (`T.cream1`, `T.no[k]`, `T.frozen`, `T.get6`, `T.train5`, …). Nudge it with the named lead/lag at the top of `chorus.ts` (ch1) or `ch-v23.ts` (ch2/ch3).
- **Move a cut.** `CUT_LEAD` (both files): each shot cuts this long before its line's first word. The span lists are `buildState` (ch1) and `spans23` (ch2/ch3).
- **Change a word.** `copy.ts` → `CHORUS` (tags, chips, callouts, the frost line, the stickers), `SCOOP` (tub labels), `AISLE` (the hanging sign and header strip). ch2's tags are verse 2's own (`V2.tags`) and its props print `PROPS`. SETUP (reload to see it): tags, stickers, tub labels, the sign, the frost writing; live: every HUD chip and callout.
- **Recolour a case.** `TINT` (ch-set.ts) for the tower, counter and AI cases; `EXHIBIT_TINT` (ch-exhibits.ts) for ch2's; `PASTELS` (chorus.ts) for the wide shots.
- **Re-light a product shot.** `PRODUCT_LIGHT` and `lightProduct(W, target, k, rims, inside)` in `ch-set.ts`; the per-shot calls are in `chorus.ts` (ch1, the `switch (sp.shot)` after the tag) and `update23`.
- **Re-render.** `npx tsx render/frames.ts --video icecream-3d --at 31.5,32.6,34.6,36.3,38.1,40.3,41.95,43.6,46.6,79.3,81.4,82.9,85.0,87.6,88.95,90.6,93.9,155.2,157.3,159.95,161.6,163.5,165.2,166.9,169.0 --out /tmp/ic-ch` (and again with `--w 1080 --h 1920`).

**Gotchas (choruses).**
- One world serves all three choruses: anything one chorus turns on (the AI scoop, ch2's exhibits, the bowls) must be turned off by the others. `update23` and ch1's `update` each set every piece's visibility.
- Shots are chosen by the frame's time (`sub.frameT`), never the sub-frame's, so a cut never blends two shots inside one frame's shutter.
- Materials patched in `onBeforeCompile` whose code depends on a closure variable need a `customProgramCacheKey` (three.js caches programs by source text): see `interiorEmissive` (ic-aisle) and `faceMaterial` (ic-tag).
- Door glass is alpha-blended, not transmission, so anything behind it (tubs, scoops, exhibits) shows; fog/frost are just more opaque white lit from inside.
- The cold fog only rolls in the wide shots (in a macro it hazes the lens). `fogEmitters` caps how many doors fog at once (10 here).
- ch2 reads `V2.tags` / `PROPS` from builder C's groups: renaming those keys breaks ch2's cases.
<!-- end builder A -->
