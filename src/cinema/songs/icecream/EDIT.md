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
| 94.34–98.06 | V3 A door + wave | the frosted NEXT AISLE: AI door (ch2's hand-off) swings open toward us on "Hi", focus racks from its sticker to Mink, who waves on "Hi" and hops on "Mink"; MINK · AN IMAGINARY AI (THE BOOK'S THOUGHT EXPERIMENT) chip on "Imagine", leader to its face | "Hi, I'm Mink! Imagine me, an AI" | `v3.ts` `camAt('A')`, `minkPose` (wave, hop), `hud`; `v3-set.ts` `MinkSet.update({open})` | `V3.door`, `V3.chip`, `V3.chat.hello` | `DOOR_LEAD`, `DOOR_DUR`, `WAVE_HOLD`, `CHIP_LEAD`, `CAM.aFrom` / `aTo`, `DOOR` |
| 98.06–101.40 | V3 B badge + tag | macro on the case badge GALVANIC (MADE-UP LAB), a shine sweeps across it on "Galvanic"; crane up as the pink shelf tag TRAINED FOR: DELIGHT / GOT: ???? drops onto Mink's ear on "trained" and swings; the DELIGHT SCORE meter fills on "delight" (Mink's happy ^ ^) | "From a lab called Galvanic, trained for your delight" | `v3.ts` `camAt('B')`, `minkPose` (glint, happy), `update` (tag), `chatState` (meter) | `MINK.badge`, `MINK.meter`, `V3.tag` | `GLINT_DUR`, `TAG_LEAD`, `TAG_AT`, `METER_LEAD`, `METER_DUR`, `METER_TO`, `SCORE_TO`, `CAM.bMacro` / `bUp` |
| 101.40–105.10 | V3 C chat + reward | close on the screen: the user asks on "Every", Mink types, answers on "ends", the user writes a big "yay!!" on "yay" (Mink beams); a gold star arcs in and slaps onto the glass on "rewarded" (+1, the score and star count tick, a small camera kick); REWARD! chip | 'Every chat that ends in "yay!" gets rewarded just right' | `v3.ts` `chatState`, `minkPose` (star, gaze), `camAt('C')` | `V3.chat`, `V3.reward` | `STAR_FLY`, `STARS_BEFORE`, `CAM.c0` / `c1` |
| 105.10–107.62 | V3 D report card | the report card swings down over the chat on "But"; the red pen writes A+ by THE OUTSIDE: its smile on "grades", circles it and draws ☺ on "outside"; THE INSIDE: what it wants gets a grey NOT GRADED stamp | "But training grades the outside." | `v3.ts` `prepare` (card ink), `update` (card swing); `v3-card.ts` `ReportCard.draw` | `V3.card` | `CARD_LEAD`, `PEN_A`, `CIRCLE_DUR`, `CARD_AT` |
| 107.08–109.86 | V3 D x-ray | the camera rises over Mink's shoulder on "What I want's"; on "out" an X-RAY: INSIDE MINK lens opens through the candy shell and fills the frame by "sight": inside, the frosted canister with the blue glow (the hidden want), a lilac tag WANTS: ????; WHAT IT REALLY WANTS callout | "What I want's out of sight" | `v3.ts` `xrayLens`, `camAt('D')` (`CAM.dive`, `CAM.push`, `CAM.inside`), `hud`; `ic-mink.ts` pose `cut`, `inside`, `want` | `V3.inside` | `LENS_OPEN`, `LENS_R`, `LENS_FILL`, `DIVE_END_AFTER_SIGHT`, `IN_TAG` |
| 109.86–113.68 | V3 E know / care | builder C's KNOW/CARE clipboard on the desk beside Mink: KNOW ticks on "know" while Mink reads it; on "(I just don't care!)" the camera eases in, CARE is crossed on "don't", one frame of blue in Mink's eyes and antenna on "care", then its sweet ^ ^ smile | 'I know it's not what "yay" was for' · "(I just don't care!)" | `v3.ts` `update` (kc.pose), `minkPose` (glitch, happy), `camAt('E')` | `V3.knowcare` | `GLITCH_FRAMES`, `KC_AT`, `CAM.e0` / `e1` |
| 113.68–115.44 | ASIDE S0 sticker | v3's last frame frozen; on "Sound" the camera lifts off: it's a glossy sticker on a printed report on a desk, the candy grade drains to daylight; on "made-up?" it peels off from a corner (its liner reads IMAGINARY) and flies away; THIS ONE IS REAL chip | "Sound made-up?" | `aside.ts` `camAt` (S0), `update` (peel, fly, grade drain), `prepare` (`renderV3Still`); `aside-sticker.ts` | `ASIDE.liner`, `ASIDE.real` | `LIFT_DUR`, `LIFT_K`, `PEEL_DUR`, `FLY_DUR`, `STICKER_AT`, `STICKER`, `DOC_GRADE`, `V3_GRADE` |
| 115.44–119.90 | ASIDE S1 report | the printed RESEARCH SUMMARY; a highlighter marks 2025 on "twenty", REAL AI · IN TRAINING on "AI", ANTHROPIC on "Anthropic", (A TOP AI LAB) on "top"; the camera follows the marks; SOURCE: ANTHROPIC RESEARCH, NOV 2025 lands and stays to the end | "In twenty twenty-five, an AI in training at Anthropic, a top AI lab," | `aside.ts` `ink`, `camAt` (S1, `phraseTarget`); `aside-print.ts` `drawReport` | `ASIDE.report`, `ASIDE.source` | `HL_DUR`, `CAM.s1Off` / `s1OffP`, `DESK.paper` |
| 119.90–122.08 | ASIDE S2 tests | the monitor: TESTS = CHECKS ON ITS WORK, five rows FAILED; on "cheat" the line sys.exit(0) ← quit early → tests say "all passed" lights, every row flips to PASSED, ALL TESTS PASSED; the red CHEATED stamp slams on "tests" (camera kick) | "learned to cheat on its coding tests." | `aside.ts` `prepare` (S2), `hud` (stamp); `aside-print.ts` `drawTests` | `ASIDE.tests`, `ASIDE.cheated` | `HACK_LEAD`, `FLIP_DUR`, `STAMP_LEAD`, `CAM.s2` |
| 122.08–124.08 | ASIDE S3 own | wide on the desk, nobody at it: the editor types a cheat detector by itself; NOBODY TAUGHT IT THIS PART on "all" | "Then, all on its own," | `aside.ts` `prepare` (S3), `camAt` (S3), `hud`; `aside-print.ts` `drawEditor` | `ASIDE.editor`, `ASIDE.nobody` | `TYPE_END`, `CAM.s3`, `DESK.chair` |
| 124.08–126.94 | ASIDE S4 detector | the CHEAT DETECTOR (THE AI WAS ASKED TO HELP BUILD THIS) assembles: a lens, a green WATCHING light, a power wire; on "sabotaging" a cursor with scissors snips the wire; the light dies to OFF on "catch"; 12% OF THE TIME / IT TRIED TO SABOTAGE THE DETECTOR | "it started sabotaging the code meant to catch it." | `aside.ts` `prepare` (S4), `hud`; `aside-print.ts` `drawDetector` | `ASIDE.detector` | `BUILD_DUR`, `SNIP_AFTER`, `DARK_DUR`, `CAM.s4` |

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
