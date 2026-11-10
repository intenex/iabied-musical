# Edit map · No. 16 "I Don't Want to Be Alarmist" (video id `alarm-3d`)

Storyboard: `docs/storyboard-16.md` · brief: `docs/book/16-i-dont-want-to-be-alarmist.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/al-*.ts` · live progress: `docs/progress/16-i-dont-want-to-be-alarmist.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–19.95 | intro (the house; the premise card; "Maestro!") | A | `sections/intro.ts` |
| 19.95–41.69 | v1 (REEL 1 · 1921: Midgley and leaded gasoline) | A | `sections/v1.ts` |
| 41.69–71.15 | ch1 (the parlour; a wisp of smoke) | B | `sections/ch1.ts` |
| 71.15–86.87 | v2 (REEL 2 · 1912: the Titanic's lifeboats) | C | `sections/v2.ts` |
| 86.87–116.43 | ch2 (the parlour; the curtains alight) | B | `sections/ch2.ts` |
| 116.43–134.68 | v3 (REEL 3 · 1986: Pripyat's weddings; REEL 4 · TODAY: the godfather on air) | D | `sections/v3.ts` |
| 134.68–146.74 | today (the test AI that broke out; the two-week pause) | D | `sections/today.ts` |
| 146.74–174.05 | bridge (the white-line cartoon; the film burns on "no second ship") | D | `sections/bridge.ts` |
| 174.05–207.56 | final (live: the house is on fire) | E | `sections/final.ts` |
| 207.56–234.6 | outro (the fire curtain; Freon; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`: the slate, the house (THE TRANQUIL, the programme's title card), the newsreel (TEENY-TONE NEWS, its motto and monogram, the four reel cards), the premise card, THE GAUGE (its two needles, the ALARM knob, its six faces with their stops, readings and polite words), the estimates (each number with who said it; the rocket scale), the chorus's tiny-type card, the press masthead, the checked facts every card draws on, the Freon ad and the end card.

## Lyric looks (director)
`look.ts` › `REEL`: the crooner sung in Fraunces italic on the kit's `singalong` ground (a tinted lantern slide with the bouncing ball), spoken in Fraunces upright on the `intertitle` ground (a black art-deco title card), the barbershop asides in Big Shoulders caps on `gold`. The grounds, the ball and their constants (`CARD`, `SLIDE`, `BALL`) live in `src/cinema/kit/lyrics.ts`; change a voice in `look.ts` and no section changes.

## A · INTRO + V1 (builder A)

Sections: `sections/intro.ts`, `sections/v1.ts`. Word times (every hit, by text): `sections/a-time.ts` (`introTimes(ctx)`, `v1Times(ctx)`; fallbacks are the take's own seconds). Sets and art: `intro-set.ts` (the sound short's stage: the painted sunburst drape, velvet side drapes, standard lamp, aspidistra, its studio lights), `a-calendar.ts` (the year pad whose leaves fly back), `v1-lab.ts` (Midgley's 1921 lab: door, bench, glassware, the bottle, the pipette and its drop, the test engine that knocks then purrs, the wash stand and basin, the gauge's wall mount, `Smoke`), `v1-art.ts` (every canvas: the door's gilt lettering, the blackboard, the wall calendar, labels, the newspaper's photo, the ETHYL slide's ink and dyes), (mv7 w11) `press-cam.ts` (the press photographers' folding camera, shared with the wedding in v3: `PRESS_CAM` size, bellows, how far below the palm it hangs, its handle, how far out at rest; `pressCamera`, `posePressCamera`, `checkPressCamera` = the qa-contact check). Words: `copy.ts` › `A_INTRO`, `A_V1` (+ `SHARED.house`, `SHARED.premise`, `SHARED.newsreel`, `SHARED.facts.vacation`, `SHARED.gauge.faces.lead`). Shared heroes owned: `heroes/al-film.ts`, `heroes/al-house.ts`. Used: C's `al-people` (crooner, midgley, official, photographer), B's `al-gauge` (lead face), D's `al-press` (LanternSlide, Newspaper, PrintedCard calendar leaves).

### THE FILM STOCK · `heroes/al-film.ts` (shared hero; full docs in the file header)
(r2) Cuts are clean: r1 slipped the frame line into view for three film frames after EVERY cut (a 15–25 px jolt per cut); `CUT_SLIP` is now zero, and a splice's jump is `SPLICE` (3 px, rarer).
How it works: a camera-locked overlay (two full-frame quads drawn last in your group): a MULTIPLY pass (grain, flicker, hot-spot, gate, dark dust and scratches, the hair, the iris, the burn's char) and an ADD pass (white dust and scratches, the cue dot, the burn's lamp and glowing edges), in HDR before the tone curve. The grade never desaturates: the tint is a gain/lift/gamma after the tone curve, so stencil hues survive. All wear is a pure function of the film frame (24 fps from `sub.frameT`).
- **`new FilmStock(ctx.group, { seed })`** (one per section); **`film.look(cin, sub, o)`** LAST in update (after `cin.shot`: the gate weave turns the camera a hair). `o`: `tint` 'amber'|'night'|'sepia'|'rose'|'none', `tintAmt`, `tintTo` + `tintMix` (cross-dye), `exposure`, `contrast` [1.34], `halation` [0.6, neutral bloom], `hotspot`, `flicker`, `weave`, `grain`, `grainSize`, `wear` (or `dust`, `scratches`), `hair` 0..1, `gate` (rounded corners), `splices`, `cut` (shot's cut time: frame-line slip for 3 frames), `cueAt` (reel-change time(s): the cue dot in the 6 frames before), `iris { x, y (0..1), r (fraction of the half-diagonal; ≥1 open), soft }`, `burn { p 0..1, x, y, lamp }` (blister, spreading holes with glowing edges, the white lamp; lamp → 0 = dark), `freeze` (the film stops in the gate), `fade`, `on:false` (hide), `grade:false` (overlay only, keep the caller's grade).
- **`filmGrade(cin, o)`** (the grade part only) · **`filmT(sub, fps = 18)`** undercranked newsreel time · **`filmFrame(t)`**.
- **Silver:** `silver(tone)`, `silverMat(cin, tone, { rough, metal, env, clearcoat, sheen, emissive, map, side })`, `ortho('#hex')` (the tone a real colour takes on orthochromatic stock). Keep lights white on film.
- **Stencil colour:** `stencilDye(mesh, 'reading'|'flame', { density, offset, spill })` adds a misregistered transparent dye copy as the mesh's child (steps per film frame). Base mesh a light silver (≈0.7–0.8).
- **Intertitles:** `new Intertitle(ctx.group)`; `await loadFilmFonts()` in setup; `card.set(cin, spec)` in prepare (redraws only on change); `card.shoot(cin, { push 0..1, fov, brightness })` makes it fill the frame (or place `card.mesh`). `spec { style: 'reel'|'title'|'fact'|'dialogue'|'tiny'|'programme', text, kicker?, sub?, foot?, lines?, reel? (0..3 → SHARED.newsreel.reels), tiny?, reserve? (fraction of the height kept clear at the bottom for the lyric card), id? }`. Art deco: cream on black, a double keyline with stepped corners, fans, the TT monogram; fit.ts layout with a balanced rag. Also `drawCard`, `drawDecoFrame`, `drawMonogram` for your own canvases.
- **`filmScreenMaterial(map, { intensity })`** → `{ material, uniforms, update(t, { tint, tintAmt, wear, on, map, aspect }) }`: the print as a material (the house's screen). `FILM_GLSL_NOISE`: the noise chunk.

### THE TRANQUIL · `heroes/al-house.ts` (shared hero; full docs in the file header)
Metres: stage floor y = 1.05 (`HOUSE.stageY`), the proscenium opening 12.4 × 8.6 at z = −1.2, the apron edge z ≈ 0.75, the screen 8.8 × 6.6 at z = −4.3, the rows from z = 3 to ≈ 23 (+z = the audience), the booth port (0, 9.6, 25.45).
- **`const house = await House.create(cin)`**; `ctx.group.add(house.group)`; every sub-frame **`house.update(t, state)`**: `house` (house lights), `stars`, `beam` (projector beam, port glow, motes, the projector's light), `haze`, `screen { on, tint, tintAmt, wear, intensity, visible }`, `tabs` (0 closed … 1 open), `fireCurtain` (0 in the flies … 1 down), `follow { level, target, radius }`, `foot`, `pit`, `exit`, `fire { level, flicker }` (warm lights at the proscenium for B's fire).
- (mv7 w5) The valance's swags and its pelmet sit between the proscenium wall (z −1.2) and No. 16's fire-curtain line (z −1.4): `buildProscenium` › `SWAG` (z, depth). Deepen them or move them back and the outro's safety curtain comes down through them (collide row 22).
- `house.screenMap(texture)` (what the screen shows) · `house.screenMesh` · `house.fireCurtainMap(texture)` / `house.fireCurtainMat` (E's painted curtain) · anchors `house.at` (apron, stage, screen, booth, boxL, boxR, pit, aisle, footY, footZ, fireHem) · `house.size` · `house.mounts` (tabs [L, R], valance, proscenium, boothWall) · `house.frame(cin, 'wideBack'|'aisle'|'screen'|'apron'|'box'|'booth'|'stage'|'pit', { dolly, lift, pan, fov, aperture, focus })` · `houseGrade(cin, { exposure, bloom })` · `Beam` (a volumetric pyramid or cone through haze; the haze fades near the lens).

### Shot table: INTRO (0 → 19.95; constants at the top of `intro.ts`)
| time (word) | shot | tint | words | constants / where |
|---|---|---|---|---|
| 0 | HOUSE: THE TRANQUIL in the dark from the aisle among the hats; the beam strikes with a stutter; the tabs part on the programme card; (r3: the cut to the aisle at 1.0 s, `WIDE.cut`, from nearer, `DRIFT`, so the push stays calm though it ends earlier) the crane up and push into the screen, the film taking over | live colour | `SHARED.house.presents` (the screen's card) | `BEAM_ON`, `TABS`, `WIDE`, `DRIFT`, `FILM_IN`, `HOUSE_LIGHTS` |
| "Folks," − 0.5 | SHORT: the crooner before his painted drape; tips the boater on "Folks,", a little wave on "alarmist,". (r3) The cut comes `SHORT_LEAD` (0.5 s) before "Folks," so the first line's read-along, which pre-rolls 0.4 s before its word, arrives on him and not over the programme card's credits | amber | `A_INTRO.drapeBanner`, `drapeSub` (the drape) | `SHORT_LEAD`, `SHORT_LOOK`; `intro-set.ts` › `STAGE` |
| "the" 7.42 | PREMISE: the fact card, ≈5 s | none | `SHARED.premise.card` | `PREMISE_OUT` |
| "Oh," −0.24 | PINCH: close on him, finger and thumb pinched on "teeny" (the hand comes up over `PINCH_LEAD`) | amber | none | `PINCH_LEAD` |
| "one!" −0.06 | TINY: the vast frame, the tiniest type | none | `SHARED.premise.teeny` | `TINY` |
| "Why," +0.36 | PAD: the reel runs backwards: leaves fly back onto the pad, a year earlier each; 1921 slaps down on "ones." (r3: the slap dips the camera once and it settles, no shake) | sepia | `A_INTRO.years`, `padHead`, `padFoot` | `PAD_LAND`, `PAD_SLAP`; `a-calendar.ts` › `PAD`, `PAD_LAMP` (the desk lamp's pool on the pad: lit by the stage's faint fill alone it read as dark brown paper, L 0.04 against 0.07-0.09 either side; now ~0.11, mv-sweep-5) |
| "history's", "full" | FLASH: a reel card for 4 film frames each | sepia | `SHARED.newsreel.reels[A_INTRO.flashReels]` | `FLASH_FRAMES` |
| "Maestro!" −0.16 | MAESTRO: the finger snap (r3: one small eased dip of the camera, `MAESTRO.dip`, no shake; a splice-jump); the iris closes on his smile; the cue dot before 19.95 | amber | none | `MAESTRO`, `IRIS` |

### Shot table: V1 (19.95 → 41.69; constants at the top of `v1.ts`)
| time (word) | shot | tint | words | constants / where |
|---|---|---|---|---|
| 19.95 | REEL: the REEL 1 card | sepia | `SHARED.newsreel.reels[0]` | |
| "Thomas" −0.06 | DOOR: the lab door's lettering; it swings open on "Midgley"; the push through to him; the bottle raised on "notion" | sepia | `A_V1.door`, `bottle` | `DOOR`, `PUSH`; `v1-lab.ts` › `LAB` |
| "Put" −0.1 | PIPETTE: the drop falls into the fuel cup on "lead" (a ripple); the knocking engine purrs | sepia | none | `PIPETTE_LEAD`, `DROP`, `PURR_AFTER`; `Lab.engine` |
| "motor" −0.68 | SLIDE: the ETHYL lantern slide (the lantern's own colours) and its small print | lantern | `A_V1.ethyl` | `SLIDE_LEAD`, `SLIDE_FILL`, `SLIDE_UP`; `v1-art.ts` › `ethylInk`, `ethylDye` |
| "poison" −0.3 | GAUGE: red to POISON on "poison"; a gloved hand turns ALARM, black to NOT PROVEN on "proven" | sepia | `SHARED.gauge.faces.lead` | `GAUGE_LEAD`, `KNOB`, `OFFICIAL`, `V1_GRIP`; gauge calls in `setup()`. (mv7 w7) The hand GRIPS the knob from the front: the thumb's pad on its knurled side, the index's on the opposite edge of its face, the middle beside it (`hands: 'knob'`, al-people-parts `HAND_SHAPES.knob`). `V1_GRIP` is the hand's pose in the knob's own frame (`palmAt` where the palm point sits, `fing`, `palm`; solved on the rig's real fingertips, so change it only with a probe that measures the fingertips' gaps to the knob, as the sweep 7 record's window 7 describes), as the knob stands at `midDeg`; it turns with the knob (`follow` 1) and comes and goes `backOff` straight out from the face. `OFFICIAL` stands him in reach (yaw -2.15, turned toward the wall: square to it at 0.68 m his arm fell 84 mm short and the hand floated); moving him nearer brings his face into the 16:9 frame's top right. Check with `render/qa-contact.ts --from 30.6 --to 32.4` (`v1/official-hand-vs-gauge-case`) and `collide.mts --from 30.8 --to 32.3` and `--from 35.3 --to 36.8`, both aspects |
| "proven" +0.45 | TOLL: the toll card, what lead in the air cost (kept clear of the lyric handover under it) | none | `A_V1.toll` | `TOLL_AFTER`, `TOLL_RESERVE` |
| "gasoline"(2) +0.22 | BASIN: he rubs his hands in the basin of TETRAETHYL LEAD; the flash pans fire on "press" (flash, smoke); (mv7) the photographers hold the lamps like torches (`al-people.ts` › `ARMS.flash`, `al-people-parts.ts` › `FLASH_PAN`); (mv7 w11) and their press cameras under their left palms (press-cam.ts: the 'flash' left hand gripped nothing; qa-contact `v1/photographer-N-hands-vs-camera`); his hands work against each other in the gasoline (one forward as the other comes back, rings spreading on it) and on "press" he lifts them out, palms up, for the cameras (arms wash → shrug) | sepia | `A_V1.basin` | `BASIN_AFTER`; `Smoke`; `WASH` (rate, stroke, sway, lift, `show` = the lift round "press", `ring`) |
| "safe" −0.28 | SAFE: the black hand to SAFE AS CAN BE; red stays on POISON | sepia | (the gauge) | `SAFE_LEAD` |
| "be" −0.24 | PAGE: THE EVENING UNDERSTATEMENT spins in | sepia | `A_V1.page` | `PAGE` |
| "(Then" −0.05 | CAL: the 1923 leaf stamped LEAD POISONING (VACATION) tears off to LATER; AGAIN slams down on "second" (r3: the slam dips the camera once and it settles, no shake) | sepia | `SHARED.facts.vacation`, `A_V1.calendar` | `CAL_AT`, `TEAR`, `STAMP`, `SLAM_DIP` |
| "time!" end +0.08 | SMILE: his sincere smile; the iris closes | sepia | none | `SMILE_AFTER`, `IRIS` |

(sweep 8) **v1:** `GAUGE_CAM` is a long lens (d 1.5, fov 17: the sleeve is a sleeve, not a tube); `PIPETTE_STAND` (he stands beside the engine, reaching out) and a tighter `PIPETTE_CAM`; **CAL:** the desk is `v1-desk.ts` (`CAL_DESK`: oak, the blotter, spectacles, inkwell, pen, bottle, the lamp's power). **Intro:** `PINCH_CAM` (a medium shot, not a mask-filling close-up), `HAT_TIP` (the hand's rise), `STAGE_BACK` (the back light).

### Recipes
- **A card's words:** `copy.ts` › `A_INTRO` / `A_V1` (or `SHARED`); cards redraw on change. Canvases drawn in setup (the drape, door, blackboard, labels, slide, page, calendar) need a reload.
- **Move a hit:** the named constant in the table (positive = after the word). Every time is a word's aligned start (`a-time.ts`).
- **A shot's tint or wear:** the `film.look(...)` call in that shot's branch (`NEWS`, `SHORT_LOOK`).
- **The gauge's timing:** `gauge.ease`/`knob`/`tremble` in `v1.ts` › setup (keyed to `T.poison`, `T.proven`, `T.safe`).
- **The house's light levels:** `house.update(...)` in intro's HOUSE branch.

### Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video alarm-3d --at 1.0,4.0,9.0,13.5,17.2,18.4 --out /tmp/a-intro --sheet
npx tsx render/frames.ts --video alarm-3d --at 22.5,26.5,28.0,31.0,33.6,35.3,36.5,37.4,38.6,39.9,41.2 --out /tmp/a-v1 --sheet
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video alarm-3d --from 0 --to 41.7 --step 0.5   # and --w 1080 --h 1920
```

## B · CH1 + CH2 (builder B)

Sections: `sections/ch1.ts`, `sections/ch2.ts`. Helpers: `b-parlour.ts` (the set), `b-chorus.ts` (build, the lantern slides' art, `TinyCard`, `shootSlides`), `b-time.ts` (every word time and `reelChange`), `b-lab.ts` (gauge look-dev, `?gaugelab=1`). Words: `copy.ts` › `B_PARLOUR`, `B_CH1`, `B_CH2` and `SHARED` (gauge, estimates, calm). Shared heroes: `heroes/al-gauge.ts`, `heroes/al-fire.ts` (APIs below). Shots are chosen from `sub.frameT` in each file's `SHOTS` table (built in `setup` from word times).

### CH1 shot table (41.69 → 71.15; amber; the parlour, a wisp)
| time (≈) | shot id | what | words / keys | constants |
|---|---|---|---|---|
| 41.69–44.54 | `est` | the parlour, medium wide, slow push; the barometer at his left, the window at his back | "I don't want to be alarmist" | camera in `case 'est'` |
| 44.54–45.85 | `no1` | the quartet pops up behind the spindled rail (square on) | (no, no) | `QUARTET_SPREAD` |
| 45.85–48.11 | `knob` | he reaches back for ALARM without looking; black hand to TEENY on "scene"; 16:9: the read-along's card sits bottom left for this shot only, moving on the cut in and out (ch1 `lyrics()`; it used to slide left inside the quartet's shot under "(no, no)"); (mv7 w5) the megaphone lowers to his hip while he reaches (`REACH_MEGA`: at `MEGA_REST` his turn swung the cone across his belly in 9:16), and the drapes hang `DRAPE_OUT` from the window (b-parlour; at 0.12 his upper arm went through the right-hand drape) | make, scene | `REACH_LEAD`, `REACH_HOLD`, `REACH_MEGA`; `g.knob(...)` in setup; b-parlour `DRAPE_OUT` |
| 48.11–49.04 | `no2` | the quartet, closer from the right | (no, no) | |
| 49.04–57.41 | `slides` | the lantern: the irony slide (dissolving view to KILLS US ALL on "kills"), pushed to the 10% ad on "Say", to who-says-what on "twenty" | kills, Say, twenty | `GAIN`, `SLIDE_FILL`, `PUSH`, `DISSOLVE`, `TINT_SLIDE` |
| 57.41–58.96 | `mcu` | his medium close-up from the right; (r3) the knob shot's short key on his face and less diffusion, so his mouth reads against the bright window | alarmist (2nd) | `MCU_HALATION`, `KNOB_KEY` |
| 58.96–60.06 | `no3` | the quartet, low from the left | (no, no) | |
| 60.06–63.12 | `gauge` | the barometer close; the red creeps to WORRYING on "absurd" | absurd | `CREEP_LEAD`, `CREEP_LAND`, `GAUGE_D0/1`, `RED_START`, `BLACK_START` |
| 63.12–68.00 | `whisper` | the megaphone up to his lips, then turned round there, the bell landing on "whisper"; the camera eases back to the window: smoke, a lick of flame at the sill on "fire"; (r3c) the 9:16 pan ends at `WHISPER_PAN_X.port` so he stays whole at the narrow frame's right third | whisper, house, fire | `WISP`, `LICK`, `MEGA_REST`, `MEGA_UP`, `WHISPER`, `WHISPER_PAN_X` |
| 68.00–71.15 | `calm` | the tiny-type card (`SHARED.calm`); the cue dot before REEL 2 | words | `TINT_CARD`; `T.reelChange` |

### CH2 shot table (86.87 → 116.35; amber crossing to rose; the curtains alight)
| time (≈) | shot id | what | words / keys | constants |
|---|---|---|---|---|
| 86.87–89.66 | `low` | low past the barometer up at him; the lace burning at his back | "I don't want to be alarmist" | `LACE_LEVEL`, `LACE_FRONT` |
| 89.66–90.79 | `no1` | the quartet through a lit haze | (no, no) | `HAZE`, `HAZE_GREY` |
| 90.79–93.21 | `knob` | (r2) three-quarter from his left at eye level, the burning window behind him: his face, his hand on ALARM (ch1's grip, contact-checked) and the black hand that crept up in the heat, back to TEENY on "scene" | make, scene | `BLACK_CREPT`, `REACH_LEAD/HOLD`, `REACH_MEGA` (as ch1), `KNOB_CAM`, `KNOB_AIM`, `KNOB_FING/PALM/PINCH_OUT` |
| 93.21–94.14 | `no2` | the quartet through thicker haze, low | (no, no) | |
| 94.14–98.18 | `silo` | wide and low: his calm figure against the burning window; the fire flares on "kills" | kills | the silo light values in `update` |
| 98.18–103.60 | `slides` | the sober slides: 1 IN 100 (a rocket that carries people), pushed to WOULD YOU BOARD ONE AT 10 IN 100? on "between" | Say, between | `GAIN`, `SLIDE_FILL`, `PUSH` |
| 103.60–105.16 | `no3` | the quartet through the thickest haze | (no, no) | |
| 105.16–108.26 | `gauge` | the barometer from below right; the red climbs to ALARMING on "absurd" | absurd | `CLIMB_LEAD`, `CLIMB_LAND` |
| 108.26–113.14 | `whisper` | his close-up, the megaphone up and turned round (`WHISPER`); the camera pulls back as the fire climbs; it flares on "fire" | whisper, house, fire | `LACE_LEVEL[2]`, `LACE_FRONT[2]`, `WHISPER` |
| 113.14–116.35 | `calm` | the tiny card, and the push into its type finds his apology (`B_CH2.calmFoot`); the cue dot before REEL 3. (r3) One steady push from the cut to "words" (even in log-zoom, eased at both ends); in 9:16 it stops while "(the house is on fire)" still fits the frame | calmest → words | `CALM_ZOOM`, `CALM_ZOOM_PORTRAIT`, `CALM_PUSH_END` |

### Recipes
- **Change a slide's words:** `copy.ts` › `B_CH1.irony` / `B_CH1.ad`, `SHARED.estimates` (who says what; the rocket slides use `.scale`, `.board`), `B_CH2.rocket.odds`. Their layout is in `b-chorus.ts` › `chorusSlides` (boxes as fractions of the slide's window; the irony slide's KILLS US ALL is `KILLS_BOX`, one line inside the rose band with a margin all round, so it never runs to the slide's edges). SETUP: reload.
- **The sampler's words:** `B_PARLOUR.sampler`.
- **Move a gauge hit:** the `g.knob` / `g.ease` calls in each section's `setup` (keyed to `T.make`, `T.scene`, `T.absurd`); the lead/landing constants at the top of the file.
- **More or less fire:** ch1 `WISP`, `LICK` (the sill); ch2 `LACE_LEVEL`, `LACE_FRONT` (the lace: level and how far up it has climbed at the top, on "kills", on "fire"). Where the sill fire burns: `b-parlour.ts` › `SILL_FIRE`.
- **The set:** `b-parlour.ts` constants `ROOM`, `WINDOW`, `ARCH`, `BAROMETER`, `CROONER`, `LAMP`, `GRAMOPHONE`, `LACE_TONE`; lights in the constructor (`key`, `back`, `fill`, `lamp`); `TIEBACK` (b-parlour › buildWindow, mv7): the drapes' tie-back cord radius `r`, its `depth` and the rosette `hook`'s offset.
- **Where the lyric slide sits:** each section's `lyrics()` (per shot id).
- **The opening iris** (each chorus opens on him with an iris, the period's way back from a newsreel): `IRIS_LEAD`, `IRIS_OPEN` and `irisAt()` at the foot of each section file. The cue dot before the next reel is `cueAt: T.reelChange`.
- **Look-dev a gauge face:** `npx tsx render/frames.ts --video alarm-3d --q "&gaugelab=1" --at 42.5,43.5,44.5,45.5,46.5,47.5,48.5,49.5 --out /tmp/lab`.

### Re-render
```bash
npx tsx render/frames.ts --video alarm-3d --at 42.3,46.6,51.8,61.0,66.0,69.0 --out /tmp/b
npx tsx render/frames.ts --video alarm-3d --at 87.5,91.8,96.8,99.5,106.2,111.0,115.8 --w 1080 --h 1920 --out /tmp/b-p
npx tsx render/qa-fit.ts --video alarm-3d --from 41.7 --to 116.4
```

### THE GAUGE (`heroes/al-gauge.ts`) API summary
- `const g = await AlGauge.create(cin, { face, mode: 'film' | 'live', legend = true, glass = true })`; faces `'parlour' | 'lead' | 'ship' | 'dose' | 'radio' | 'today'` (words from `SHARED.gauge.faces`). `g.group` is in METRES at real size: origin at the case's back centre, +z out of the face; `g.size = { w, h, d }`.
- Red needle = THE READING (slim, arrow tip; stencil-dyed on film); black hand = SAID ALOUD (spade tip), driven by the brass ALARM knob. Layers out of the dial (m): red needle 0.004 (the ship face's pendulum bob a 2 mm disc on it), black hand 0.0075-0.0093, the flat window's brass frame from 0.0095 (`fr.position.z` 0.0115; mv7: at 0.009 its lip cut the black hand), glass 0.014. Keep a new part inside its layer. Panel meters (lead, dose) and the clinometer letter their stops outside the scale; the round faces inside, with a shorter black hand that points at its word.
- A `Stop` is a stop label (case-insensitive, or the face's reading/polite word, e.g. `'MORE THAN 50%'` = 0.57 on the radio) or a fraction 0..1 (polite end → the truth). `g.stopF(stop)`.
- `g.set(hand, t, to)` · `g.ease(hand, t0, t1, to, { over = 0.04, settle = 0.45, antic })` · `g.knob(t0, t1, to, { lag = 0.07 })` · `g.tremble(hand, t0, t1, amp = 0.006)` · `g.pin(t)` · `g.update(t)`.
- `g.anchor('hub' | 'knob' | 'face' | 'redTip' | 'blackTip' | 'legend' | 'top' | 'bottom' | 'center')`, `g.stopPoint(stop, rFrac)`, `g.knobGrip(t)` → world `{ pos, normal, axis }`, `g.knobAngle(t)`.
- `const row = await AlGauge.row(cin, { mode: 'live', height = 0.5, gap = 0.12, faces? })` → `row.group`, `row.gauges[face]`, `row.x[face]`, `row.settle(t0, step)`, `row.update(t)`.

### THE FIRE (`heroes/al-fire.ts`) API summary
- (sweep 8) Both fires draw **thin sheets inside the tongues**: `ridge3` (a ridged noise) advected through a two-scale sway (`heatLive`, `field`), on a harder ramp (`rampLive`: thin dark-red rims, a body of saturated orange, yellow where it's thick, white only in the core). The final's lens is stopped down so it keeps its form: `e-cam.ts › LENS` (apertures per shot; 0.03-0.06 threw the flames into blocky blobs).
- `const f = AlFire.create(cin, { mode, region, ceiling?, tongues?, embers?, puffs?, light = true, lightPower?, lightRange?, scale?, seed?, band?, intensity?, smokeColor? })`; `f.group` is the region's local frame (metres).
- Regions: `{ kind: 'line', a, b, h }` and `{ kind: 'box', w, d, h }` burn as licking instanced tongues; `{ kind: 'sheet', w, h, d? }` burns as ONE continuous field on the cloth: flames rise from the burning band's ragged foot and lick past a climbing FRONT (`band` = how deep the band reaches, fraction of h).
- `f.level(...)` 0..1.5 · `f.smoke(...)` · `f.front(...)` · `f.levelAt / smokeAt / frontAt(t)` · `f.flicker(t)`, `f.glowAt(t)` · `f.light` · `f.scorch(mat, { holes, holeDepth, edge, spread, blister, glow })` · `f.update(t)`.
- Film: fire is light in the print with the flame stencil a hair larger and off register; live: HDR temperature colour.
- (mv7 w11) **Live sheets** (the final's tabs, proscenium edges, valance, floor and the fire behind the screen's hole) burn as one heat field: tall rising noise carved by a profile (full at the ragged front, falling off over the licks above it, burning on through the band below it in soft patches, each patch with its own licks), coloured AND faded by a blackbody ramp (deep red rim → orange → yellow → white-hot core), so no edge is a threshold. Look constants: `LIVE_SHEET` (`lick` = how far above the front, `rise` = how fast the shapes climb, `patch` = how patchy the band, `patchLick`, `yellow`); per fire `opts.patch` (0 a solid wall, 1 islands over the char). Film-mode sheets (the parlour's lace) are unchanged.
- (mv7 w11) **Live smoke** is a soft volume (low-frequency billows, a round soft body that thins as it rises, lit warm by the fire, hot on its underside while low): `LIVE_SMOKE` (`size`, `alpha`, `lit`, `under`, `thin`); per fire `opts.smokeDrift` [x, y, z] m over a puff's life (a draught: +z rolls it out under the arch toward the house).

## C · V2 (builder C)

Section: `sections/v2.ts`. Helpers: `c-time.ts` (every word time, by line and word text), `c-ship.ts` (the liner at night, true scale), `c-sea.ts` (mv7: the rippled night sea and sky for the split's dinghy, `SEA`, `SEA_LIGHTS` (how many point lights the sea's glitter reads)), `c-deck.ts` (the boat deck at human scale: deck, lit deckhouse wall, rail with an opening, davits, falls and lifeboat, chairs, lifebuoys, the gauge's post). Words: `copy.ts` › `V2` and `SHARED` (newsreel reels[1], facts.sank, gauge.faces.ship). Shared heroes used: `al-film` (FilmStock, Intertitle, filmT), `al-gauge` (ship face), `al-press` (PrintedCard 'pass'), `al-people` (millionaire, friend, lady, sailors, the strolling couple). Shots are chosen from `sub.frameT` in the `shots` table built in `setup` from word times; newsreel subjects move on `filmT(sub, 18)`.

### V2 shot table (≈71.11 → 86.80, ch2's downbeat; night-blue; the split is amber | blue, in 9:16 a cut on "for")
| time (≈) | shot id | what | words / keys | constants |
|---|---|---|---|---|
| 71.11–72.30 | `reel` | the reel card REEL 2 · 1912 · THE UNSINKABLE SHIP, a slow push | Titanic's | `REEL_HOLD` |
| 72.30–73.90 | `ship` | the liner ablaze with light (lit windows, portholes, rails, banded funnels, rigging) on a black sea under the stars, a horizon glow; (mv7) her lights laid on the sea as columns broken by the ripples (c-ship `REFLECT`: only the lights are mirrored, stretched, seen through the glaze's ripple bands); a lifeboat afloat in the soft foreground with its lantern, two more far off; a tripod pan aft → bow (r3 cam: from rest on the cut to rest on the cut, `CAM_SPAN.ship`); her bow settles on "taking water" ((mv7 w11) to a full bow-down trim on "water", `SHIP_LIST` 0.6 → 1.0: 0.32 → 0.62 read dead level); (mv7 w11) one boat on the near side swung out and halfway down the black hull on its falls, lit, with a lantern ("they're lowering a boat": c-ship `LOWERING`); (mv7 w13) her boot-topping, the red bottom paint the silver print shows a little lighter than the black hull, up to 1.4 m above the waterline, rising out of the sea at the stern as the bow goes down (c-ship `BOOT`, `TONES.boot`) | taking, water | `SHIP_CAM`, `CAM_SPAN`, `SHIP_LIST`, `SHIP_SCALE`; c-ship `SHIP`, `TONES`, `LIST`, `GLOW`, `REFLECT`, `LOWERING` |
| 73.90–75.14 | `lower` | a crane down at the rail past the aft davit: No. 6 lowered in jerks, the falls running through the blocks, two sailors paying out the hauling parts hand over hand; (r3) the camera's tilt follows a smooth, eased version of the drop (the boat still jerks down inside it) | lowering | `LOWER_CAM` (from → to), `LOWER_DROP`, `LOWER_AIM`; c-deck `hauls`, `haulAt()` |
| 75.14–78.74 | `split` | the period split-screen, dollying along the deck past a deck lamp: amber, the lighted deck (lit windows, chairs, a strolling couple) \| blue, (mv7) a dinghy three-quarter on, near enough to read, alone on a rippled open sea, its bow lantern laying a glitter path to the lens, the horizon a faint glow (r3: a lamp on black water); no captions (the lyric names them); the dinghy bobs on "dinghy", rocks on "might float?" | deck, dinghy, might | `SPLIT` (camera, `dolly`, deck placement with the rail just left of the lens, dinghy and `dinghyYaw`), `SPLIT_P` (9:16), `SPLIT_SEA` (waterline, glitter), `DINGHY_FLOAT`; c-sea `SEA` (ripples, glints, horizon); the dye: `dyeQuad()` |
| 78.74–79.80 | `safer` | the millionaire's dialogue title | We're | `V2.safer` |
| 79.80–80.84 | `rail` | an arc past a lettered lifebuoy (soft) to the millionaire at the rail, facing us from outboard; focus racks to him on "millionaire" (r3 cam: the arc starts from rest on the cut, `CAM_SPAN.rail`); THE GAUGE (ship face) on its post behind him: black SAFER HERE, red leaning toward SINKING | said, millionaire | `RAIL_CAM` (from → to, `rack`), `BUOYS`; `gauge.ease(...)` in setup |
| 80.84–82.88 | `board` | (r3) high from forward and outboard over the bow, looking aft along the rail, a slow push: No. 8 hangs level with the deck mid-frame; the lady walks to the rail's opening facing out, steps over the gunwale and down into the boat (right to left), then turns to face her friend, who waves his handkerchief from "friend"; a newsreel photoflood from the camera's side lights her step; (r3c) 9:16 at `fovP` 43 aimed between her path and her friend (at 52 she stood a fifth of the frame tall) | and, friend, glee | `BOARD_CAM` (from → to, per aspect), `BOARD_KEY`, `BOARD_STEP` (walk, step, lift, `drop` = the part of the step spent going down to the boards, turn; (mv7 w4) the step eases on a sine over 1.05 s and the drop has its own clock, so she steps down rather than falls), `RAIL_GAP`, `BOARD_DROP` |
| 82.88–84.81 | `pass` | (mv7) the friend's printed pass RE-ADMIT ONE on the rail's teak cap by the opening, in its own pool of lamplight; (mv7 w9) his left hand comes along the rail from the right, fingertips on its stub, and slides it a little outboard toward the lady in No. 8, who sinks soft behind it as the boat starts down; seen from further along the rail (r3 shot it on black; w8 alone on the rail, looking down); TOMORROW MORNING stamped on "tomorrow", then a gentle push that ends on the cut | pass, tomorrow | `PASS_AT` (where it lies, the camera's elevation and azimuth, `low`, aperture), `PASS_HAND` (mv7 w9: where the friend stands, his yaw and lean, the index tip's spot on the stub, the fingers' direction, the elbow, the slide and its timing; a one-step correction puts the solved index tip on the stub), `PASS_KEY` (the pool: power, cone, the deck lights' `spill`; (mv7 w8) `flame`/`lantern`: the boat's lantern dimmed for the insert, its lady was a big bright blob over the card; `halation`), `PASS_RAKE` (mv7 w8: a second deck lamp along the rail, raking the varnished cap's grain and a sheen down its edge), `PASS_DIST`, `PASS_END`, `PASS_PUSH`, `PASS_DROP`; `V2.pass`. The rail's cap itself is `CAP` in `c-deck.ts` (mv7 w8: rounded, grained teak with a varnish; it shows in every deck shot, so check the rail and board shots after a change) |
| 84.81–85.60 | `down` | (mv7) low and close over the water by No. 8, looking up past the lady (lit by the bow lantern) at the riveted white strake with its lit portholes sliding up and her friend waving at the rail (r3: from 6 m out, a dark frame, the boat a grey blob); the camera goes down with the boat on the studio clock, from rest on the cut to rest on the cut | wait | `DOWN_CAM` (boat-relative, `focus`), `DOWN_DROP`, `CAM_SPAN.down`, `DOWN_HOLD`; c-deck `PORT_Y` (the top row of portholes), `platingTexture()` |
| 85.60–86.80 | `sank` | THE GAUGE close (its little lamp): red swings to SINKING, black still SAFER HERE; the card THE SHIP SANK BEFORE MORNING under it, against "…and see!" | wait + DOWN_HOLD | `SANK_CAM`; `SHARED.facts.sank` |

### Recipes (v2)
- **Change the pass or the dialogue title:** `copy.ts` › `V2` (reload: canvases are drawn at setup). The reel card's words are `SHARED.newsreel.reels[1]`; the last card is `SHARED.facts.sank`.
- **Move a cut:** the `shots` table in `setup` (each cut is a word time minus `LEAD`); the reel card's length is `REEL_HOLD`.
- **The gauge's needles:** the `gauge.set / ease / tremble` calls in `setup` (stops by label from `SHARED.gauge.faces.ship`).
- **The ship:** dimensions, tones and the list in `c-ship.ts` (`SHIP`, `TONES`, `LIST`; (mv7 w13) the boot-topping band's height `BOOT.top`, its tone `TONES.boot`: set it to `TONES.hull` to drop it); the wide shot's framing `SHIP_CAM` (ship units, filmed at `SHIP_SCALE`).
- **The deck set:** `c-deck.ts` (`DECK`); the rail's opening is `RAIL_GAP`. (mv7) Every lifeboat (the split's dinghy too) has clinker strakes and ribs (`clinker()`, `BOAT.strake`, `BOAT.rib`), bottom boards at `BOAT.floor` (the lady stands on them in `board`) and a bow lantern (`BOAT.lantern`, `deck.lantern`).

### Re-render (v2)
```bash
npx tsx render/frames.ts --video alarm-3d --at 71.5,72.8,74.4,76.5,78.5,79.3,80.4,81.6,83.4,84.6,85.4,86.4 --out /tmp/v2 --sheet
npx tsx render/frames.ts --video alarm-3d --at 71.5,72.8,74.4,76.5,78.5,79.3,80.4,81.6,83.4,84.6,85.4,86.4 --w 1080 --h 1920 --out /tmp/v2p --sheet
npx tsx render/qa-fit.ts --video alarm-3d --from 71 --to 87.1
```

### Sweep 9's constants (the critic's list, `docs/progress/mv/sweep9/16.md`)
| what | where | constant |
|---|---|---|
| the whisper is an aside: head and shoulders turn toward the window as the megaphone turns round (ch1 63-68, ch2 108-113), so the cone points across the frame and his face shows in three-quarter | `ch1.ts`, `ch2.ts` | `WHISPER_ASIDE` (`turn`, `twist`); the turned bell drawn onto his lips: al-people `MEGA_REV.close` |
| the open mouth: a lens that narrows to closed corners, a mid-dark inside, one band of upper teeth | `heroes/al-people-sculpt2.ts` | `OPEN_MOUTH` (`w`, `lens`, `soft`, `teeth`), `LIP`; the jaw's corners stay together: al-people-parts `JAW_RIG.pinch` (al-people-mat `JawSkin.pinch`); the inside's film tone `WARDROBE.inner`. Sculpt edits need `npx tsx tools/people/bake2.ts --used` (hash f377962c) |
| the quartet's "(no, no)" mouths open wider | `heroes/al-people.ts` | `QUARTET_SING.talk` |
| the "teeny" pinch: other fingers curled, palm turned in | `heroes/al-people-parts.ts`, `al-people.ts` | `HAND_SHAPES.teeny`, `ARM_POSES.pinch` |
| the engine's exhaust on the far side from Midgley | `sections/v1-lab.ts` | `EXHAUST` (`side`, `drift`, `grow`) |
| the red needle lands on "poison"; the toll card's length; the 9:16 gauge camera | `sections/v1.ts` | `RED_HIT`, `TOLL_AFTER` 0.25, `BASIN_AFTER` 0.5, `GAUGE_CAM.side` |
| the pass: RE-ADMIT ONE and its small line in the top band, TOMORROW MORNING stamped in the clear band under them | `heroes/al-press.ts`, `sections/v2.ts` | `PASS_LAYOUT`, `PASS_STAMP` |
| the official's face: a soft fill from the camera's side; less halation on the desk | `sections/d-desk.ts`, `v3.ts` | `FACE_FILL`, `BOUNCE.i`, `DESK_HALATION` |
| the doily's bow at the lace's top edge, tails above the printed oval | `sections/d-today.ts`, `today.ts` | `RIB_TIED`, `RIBBON_AT`, `BOW_AIM` |
| the megaphone at his chest for the row line (F6a): in 9:16 the bell read as a white egg; F6a row 2 at the lower bloom | `sections/e-stage.ts`, `e-cam.ts` | `MEGA_ROW`; `FACE_GLOW` on 'F6a row 2' |
| the end card keeps LADDER IN THE DARK on one line | `copy.ts` | `SHARED.endCard.next` (non-breaking spaces) |
| the ship gauge's title inside its maker's plate | `heroes/al-gauge.ts` | `FACES.ship.titleAt` |
| look-dev a forced mouth | `sections/v2.ts` | `?alpeople=crooner&hero=1&alhead=0&almouth=A` (A, E, O, F, closed) at 75.1 |

### THE PEOPLE: sweep 8's second sculpt (read this first)
No. 16's cast is sculpted in `heroes/al-people-sculpt2.ts` (`sections/people-gen.ts` switches the page to it; every section that builds a figure imports that file first). `al-people-sculpt.ts` stays as it was for No. 18, whose heads come from it, so nothing here reaches that film. **Bake with `npx tsx tools/people/bake2.ts`** (`--reuse <old hash> --keep <regex>` hard-links the pieces an edit can't have touched; `--used` bakes only what No. 16 builds; `--force <regex>` re-meshes pieces that are already linked). The release worktree needs `public/.cache/al-people/<hash of sculpt2>/`.
- **Tailoring:** `TAILOR` in the sculpt: the shoulder's slope and point, the sleeve head (skinned to the chest), each sleeve's radius up its length and its folds, where the jacket's fronts part below the button (`open`), the jacket's soft folds (`drape`, `tension`), how the sleeve hands over from chest to upper arm to forearm (`bind`, `armWeights`: a smooth hose from the shoulder, no ball and no ledge). The V is painted shirt with the collar's own shapes in its outline (`shirtPrims`): the regions go by the nearest primitive, so r1's shirt front baked as jacket above the waist. The long ties are painted the same way (`tiePaint`), or they never showed.
- **Eyes:** the sockets are carved last in `headSculpt` (`SOCKET`: width, height, depth, tilt, where the lower lid's rim runs), so the nose and cheeks can't fill them; the white is PAINTED on the eyeball (the regions go by the nearest primitive, and the eyeball's inner half lies inside the face's masses, so it baked as skin); the iris is dark, with no separate pupil (a second paint of one region overwrites the first: `bakeRegions`). To see what a head baked to, print a region map of its vertices (decodeGeo the .bin, front-most vertex per mm, the smallest of regA/regB).
- **Faces:** the period's screen make-up: a fine painted line under the eye (`EYE.lowLash`), a stronger lash on the lid, the lid a shade under the powder, a larger dark iris (`EYE.iris`), two soft brow arcs instead of one bar, a nasion. Film tones in `al-people-parts.ts › WARDROBE` (`.film`, No. 16's alone: No. 18 is live). `WARDROBE.skin.cav` is set in `people-gen.ts`.
- **How they stand and walk (`al-people.ts`):** `STANCE` (the weight on one leg, per figure), `WALK_CYCLE` + `legAt` (one leg in stance, the other swinging through; the hips ride so the lowest point of either shoe touches the floor; pass `stride` = speed ÷ steps a second, and ramp `walkAmt` over the first step), the arms swing against the legs. `ARM_EASE`: `armsAt` runs one minimum-jerk move from `lead` s before its key to `settle` s after it (no wind-up, no bounce). `handsAmt` eases a named hand shape in with a reach, so the fingers never pop. `HAND_SHAPES.teeny`: the 'pinch' pose's readable pinch. All of it is gated on `PEOPLE_SCULPT.gen === 2`.
- **Lamp by the lens:** `b-parlour.ts › lights.obie`, levels per shot in `OBIE` at the top of `ch1.ts`, `ch2.ts`: it fills the shadow under his nose in the close shots.
- **The knob shots:** `KNOB_STAND` (ch1, ch2): he stands further from the barometer and nearer the wall for that shot only, so his arm is seen whole; `KNOB_POLE`: the elbow out and low.

### THE PEOPLE (`heroes/al-people.ts`, owner C): API summary
- **Build in setup:** `const p = new AlPerson(role, { mode: 'film' | 'live', variant?, env: cin.envMap, detail?: 'hero' | 'crowd' }); group.add(p.group); await p.ready; p.speak(clock.linesIn(id))` (mouths from the aligned words).
- **Roles:** crooner (hero detail by default), barber 0–3, midgley, photographer 0–2, millionaire, friend, lady, sailor 0–2, groom, bride, technician, official. There is no role for the radio microphone.
- **Pose per sub-frame:** `p.update(sub.t, pose)`.
  - `pos`, `yaw`, `scale`; `film: true` with `frameT` undercranks a newsreel subject.
  - `look`, `lean`, `sway`, `twist`, `nod`, `tilt`, `turn`.
  - `arms`: a pose name or a mix (rest, sing, heart, wave, waveBig, tip, snap, pinch, present, shrug, point, hips, rail, hold, flash, wash, stamp, sweep, bow, offer = present held forward, in front of him, waveNear = the little wave kept in by his shoulder); `armsAt(t, keys)` for a performed timeline.
  - `ik` world wrist targets, with `wristFor(side, 'palm'|'grip'|'pinch'|'tip', point, fing, palm)`; (mv7 w5) `poleL`/`poleR` say where the elbow points (world), for an arm that must go round something (the final's knob reach).
  - `hands` shapes (relaxed, open, flat, fist, grip, point, pinch, snap, knob = v1's grip on ALARM).
  - `smile`, `mouth`, `talk`, `eyes`, `brow`.
  - `sub: { k: sub.k, n: sub.n }`: pass it (every section here does) so the mouth's in-betweens dither evenly across the frame.
  - `perform` 0..1: how much the head performs the words (default 1 once it has lines; 0 for a still head).
  - `hat` 0..1 tips the hat with the left hand.
  - The crooner's megaphone: `mega` 0..1 lifts it to his lips; `megaRev` turns it round.
  - `sit`, `walk`, `visible`.
- **Queries:** `anchor('head'|'mouth'|'eyes'|'chest'|'top'|'handL'|'handR'|'tipL'|'tipR'|'feet'|'hat'|'bell'|'lyric')`, `spheres()`. `lyricBeside(cin, p)` places a lyric beside the mouth.
- **The quartet:** `new AlQuartet({ mode, env })`; `asides(backingLines)` (mouths, and a "no, no" tilt on every "no"); `update(t, { pos, yaw, pop: q.popAt(t, [[up, down]]), spread, lookAt, ...pose })`; `q.men[0..3]`.
- **Files:**
  - `al-people-parts.ts`: the rig, WARDROBE (live colour and film silver per surface), each role's look, props, the worker pool and cache.
  - `al-people-sculpt.ts`: the SDF sculpts (`specFor` per role: tailoring and face; `MOUTHS`; `FACE`; cell sizes). (mv7 w10) `BodySpec.collar` 'low' (opt-in; only the official sets it): a lower shirt-collar band and a slimmer roll, so seen from above (the 9:16 desk, 122.3-123.6) the collar isn't a stiff white ring under his chin; (mv7 w12) the official now sets 'turndown': the low band plus two collar points (`COLLAR_POINT`, the right one's outline on the shirt front; x mirrored) lying on the shirt beside the knot, clipped 2.5 mm inside the jacket's V so a point can never stand on the jacket (w11's unclipped, longer points read as white teeth); (mv7 w14) under 'turndown' the shirt front, the points, the knot and the tie follow `hs`, the torso's height field falling back above `COLLAR_FALL.y0` to `proud` m in front of the band by `y1` and stopped at `top` (the torso's field is clamped above y 1.47, so the shirt's top had stood 2 cm proud of the throat as a flat ledge: from above, a white bar), the knot lifted into the fold (`COLLAR_FALL.knot`); check a collar edit on cross-sections of the baked body before rendering (`decodeGeo` the official-0-body-hero.bin, slice it at x = 0, 0.025, 0.045 over y 1.44-1.53: the shirt must run from the neck down to the knot with no step or slot); after a change re-bake only his body (`npx tsx tools/people/bake.ts official --reuse <old hash> --keep '^(?!body$)'`, then hard-link the other roles' files from the old hash's folder). No. 18 swaps every body geometry for its own sd-people sculpt, so a torso change here never reaches it.
  - `al-people-mat.ts`: region materials, cloth media.
  - `al-people-cache.ts` plus `tools/people/bake.ts`: the baked meshes.
- **How they talk (r2, the user's "the people talking look really unnatural"; all in `al-people.ts`):**
  - **The mouth** is continuous: the aligned syllables give how open it is, the lips' spread (round … wide), the F tuck and the m/b/p press, eased into and out of every syllable and blended across them; short syllables open less (`MOUTH`: attack, release, press, tuck, ampMin/ampFull, hold; `VOWELS`: each vowel's open and spread). It's shown through the library of replacement mouths in `al-people-sculpt.ts` › `MOUTH_SHAPES` (open levels 0–4 × round/neutral/wide, plus F; one function `mouthParams` makes them all, `MOUTH_OPEN` is a full open) and each sub-frame shows one of the two nearest, so a frame averages them and the mouth glides (`pickMouth`). The rest mouth by `pose.smile`: `MOUTH_REST`.
  - **The head** performs the words with eased bumps keyed on them: a lift into each phrase, a settle after it, a small nod and tilt into long or stressed syllables, a slow drift of turn/tilt/nod and the body's sway, the chest's breath and the brows (`PERFORM`). No sine bobbing anywhere (r1's choruses nodded on the beat).
  - **The quartet's pop** is an eased rise with a small overshoot (`POP`); the "no, no" tilt is `NO_NO`.
  - **The megaphone turned round** ("whisper") spins about its handle and lands side-on at his lips (`MEGA_REV`). (mv7 w7) Its path is `MEGA_PATH` (al-people): off his lips, out `away` along a line `side` rad round to his right and `rise` up, spun there (the bell out to his right first), then down and straight back in; drive `megaRev` LINEARLY (each phase eases itself). Straight out in front of him the arm is nearly straight and the turned bell lies along his forearm (window 6: the bell through his shirt and sleeve), and r2's spin at his lips swept the cone across his chin; out to the side his face stays clear (in 9:16 the cone leaves the frame for a moment). The sections lift it first, then turn it (`WHISPER` in ch1/ch2, `MEGA_TURN` 0.9 s in e-stage); after "fire" ch1/ch2 turn it back the same way (`WHISPER.back`), then lower it (`WHISPER.down`, `drop`) once the spin is done (r2 lowered it still turned round and the hand flipped). Changing the path? Probe `collide.mts --rig-self` over 62.9-64.3, 67.3-68.9, 108-109.5, 112.4-114, 195.3-196.6 and 200-201.3, both aspects (the handle's tube grazing his cuff, 2-5 mm, in the turned hold is the r2 pose, unchanged).
  - **The faces (sculpt):** `LIP` (the men's thinner, deeper-seated lips), `CLOSED_EYE` (a closed lid's lash line and fold, for a face with `eyesClosed`; since r3 no role has one), `HAIRLINE` (a continuous, soft hairline from forehead to sideburn); the film lip tone is `al-people-parts.ts` › `WARDROBE.lips`.
  - **(r3) The crooner's face** (review-a: in close-up "a stone bust whose lips move"): his eyes are open now (`specFor('crooner')` › `eyesClosed: false`, cheeks fuller 0.86 → 0.98), heavy-lidded and blinking (`al-people.ts` › `CROONER_EYES`: `rest` 0.84 rests the lid on the top of the pupil; under ~0.7 the lid hides the iris, so keep it high; `lift`/`accent` open them a touch into each phrase and on long stressed syllables; slower blinks). His **jaw is hinged**: the head and every replacement mouth turn about the jaw's hinge in the vertex shader (`al-people-mat.ts` › `JawSkin`, weights in `al-people-parts.ts` › `JAW_RIG`: the roles that have it, the hinge, the lips' parting line, the band, the cheeks' softening, the jaw's front), by `al-people.ts` › `JAW.max` (0.1 rad) × the continuous mouth's open, so his chin drops on the open vowels with the words; no re-bake for jaw edits. Only the crooner has it (No. 18's people share AlPerson: they're unchanged).
  - **(r3c) His singing mouth:** `al-people.ts` › `CROONER_MOUTH`: while he sings, the lips' spread eases toward `target` (round) by `round`, fully once the mouth is `full` open (his sculpted smile plus a wide vowel read as a grimace of teeth); the rest mouth between words (`MOUTH_REST.smile`) is unchanged. Crooner only; no re-bake.
  - **Look-dev a head:** `npx tsx render/frames.ts --video alarm-3d --q "&alpeople=crooner&hero=1&alhead=40" --at 75.1 --out /tmp/head` (any role; `alhead` = the camera's angle round the head, 0 = the front).
- **After editing a sculpt,** re-bake: `npx tsx tools/people/bake.ts` (writes gitignored `public/.cache/al-people/<hash>/`; the hash of the sculpt sources invalidates old bakes automatically; pages mesh live, slower, when a bake is missing). When an edit can only have touched some pieces (e.g. the mouths), copy the rest from the old bake: `npx tsx tools/people/bake.ts --reuse <old hash> --keep '^(body|arms|brow|lid)$'`. No. 18's sd-people builds on these heads: bake every role before landing a sculpt change.

## D · V3 + TODAY + BRIDGE (builder D)

Sections: `sections/v3.ts`, `sections/today.ts`, `sections/bridge.ts`. Word times (every hit, by text): `sections/d-time.ts` (`dTimes(ctx)`, fallbacks in `FB`). Sets: `d-pripyat.ts` (the town, the wedding window), `d-desk.ts` (the dosimetrist's desk), `d-radio.ts` (the studio, the radio), `d-today.ts` (the calendar, the 2026 page and its photo, the tea table and the ribbon), `d-cartoon.ts` (the cartoon's drawings and renderer), `d-darkhouse.ts` (the dark house after the burn), `d-cards.ts` (`shootCard`: A's intertitles framed high so the read-along slide sits below them). Words: `copy.ts` › `PRESS`, `D_V3`, `D_TODAY`, `D_BRIDGE` (+ `SHARED.facts`, `SHARED.newsreel.reels`, `SHARED.gauge.faces`). Shared hero: `src/cinema/heroes/al-press.ts`.

### THE PRESS · `heroes/al-press.ts` (shared hero; API summary, full docs in the file header)
Every press canvas is laid out with `kit/fit.ts`; words come from the caller's copy block, the masthead and motto from `SHARED.press`, the page's filler from `copy.ts › PRESS`. `mode: 'film'` (default) authors paper and ink in silver; `'live'` keeps newsprint, ink and stamp red.
- **`Newspaper.create(cin, { id, date, headline, deck?, photo?(c, w, h), caption?, photoCols?, ears?, seed? }, { mode? })`** → a 0.5 × 0.7 m front page of THE EVENING UNDERSTATEMENT at `page.group`'s origin, facing +z: masthead, ears, date line, banner headline, deck, six justified columns, a halftone photo screened in the shader from your continuous-tone canvas (white = paper), the fold. `page.spinIn(u)` (0 = a speck whirling far back, 1 = square to camera at home) · `page.light(k)` · `page.local(name)` / `page.rect(name)` / `page.world(name)` for 'page' 'masthead' 'headline' 'deck' 'photo' 'columns' · `frameDistance(fov, aspect, w, h, fill)`.
- **`LanternSlide.create(cin, { id, ink?(k), dye?(k), window?: 'round'|'oval'|'arch'|'rect', seed?, silver? })`** → `s.projected` (a plane `SLIDE.aspect` × 1, unlit: the lantern's picture on the screen, soft-edged window, faint keystone, hot-spot) driven by `s.project({ gain, push, next, soft, keystone, flicker, hot })` (push 0..1 slides the carrier to `next`); `s.plate` (the glass plate itself, lit; `s.backlight(k)`); `s.face` (the finished canvas). In `ink(k)` draw the lettering and picture (`k.title(text, box)`, `k.text(text, box)`, or `k.c` directly) inside `k.win`; in `dye(k)` fill flat colour regions in `AL.slide*`: they're laid as transparent dye that strays and pools.
- **`PrintedCard.create(cin, { id, kind, lines?, draw?(c, W, H), w?, h?, seed? }, { mode?, stock? })`**, kinds: `card` [text] · `doily` [heading, line] (die-cut paper lace) · `transcript` [heading, quote, source] (a ruled index card) · `pass` [line, small, serial] (a ticket with a perforated stub) · `calendar` [top, label, big numeral, note] (a tear-off leaf). `card.addStamp({ text, x, y, rot?, ink?: 'red'|'ink', size?, frame? })` → i; `card.stamp(i, k)` per sub-frame (0 = not yet, 1 = printed); `card.local('card'|'text'|'heading')`, `card.stampLocal(i)`; `card.pivot` (for your own flutter or flip).

### Shot table: V3 (on screen ≈116.35–134.62; cut constants at the top of `v3.ts`)
| time (word) | shot | tint | words | constants / where |
|---|---|---|---|---|
| v3On ≈116.35 | REEL3: A's reel card (`reel: 2`), framed by `shootCard` | none | `SHARED.newsreel.reels[2]` | ch2 flashes the cue dot before it (al-b) |
| "Chernobyl" +0.42 ≈117.66 | TOWN: the park, the Ferris wheel against the station's glow and plume; the glow flares on "blew" | night | none | `TOWN_AFTER_CHERNOBYL`; `TOWN_CAM` (d-pripyat) |
| "weddings" −0.14 ≈118.68 | WEDDING: the couple through the hall window; the flash on "weddings"; specks fall from "fallout"; (mv7 w9) the couple in a pool of the chandelier's light with a rim off the drape behind them, the room falling off into shadow, the lens on them with the window and the fallout soft in front; (mv7 w10) the window's sill at a hall's 0.9 m, so the lit outer sill is a foreground ledge above the lyric card in both aspects and the fallout settles on it (a speck whose fall crosses the sill's top stops there and stays, drift frozen; the sill carries what landed in the `settled` s before the fade-in, and more land on screen); the garland's paper rosettes and the drape's top in the room's shadow; the couple turned a little toward each other; (mv7 w11) the photographer holds a folding press camera under his left palm, its lens toward the couple (with only the flash pan raised, his hand at his head read as a salute; qa-contact `pripyat/photographer-hands-vs-camera`) | night | none | `WED_LEAD`; press-cam.ts `PRESS_CAM` (the press camera's size, bellows, where it hangs under his palm and out from his side at rest, its tone); `WED_FALL` (v3: the fade-in's lead/full, `settled`); `WED_CAM`; `WED_LIGHT` (d-pripyat: the key's pool, the rim, the room's fill and its height `roomAt`, the lens's focus point and aperture, the garland's tone); `WED_SILL` (the sill's height, the opening, the outer sill's depth, a settled speck's brightness `rest`); `WED_POSE` (the couple's places and yaws); `landOnSill` (the Dust shader patch; logs `[d-pripyat] shader patch … not found` if dust.ts's lines move); `Wedding.update` (flash, fallout, landFrom) |
| "Who" −0.16 ≈120.70 | DESK: the dose gauge pins OFF THE SCALE on "radiation"; the official's right fist brings the stamp down on "emotional" (HIGHLY EMOTIONAL); his left hand brushes the report off the desk on "Brushed", the ORDER under it | amber | `D_V3.desk` (report, order, stamp) | `DESK_LEAD`; `DESK_CAM`, `LAYOUT`, `STAMP`, `OFFICIAL`, `SWEEP`, `PALM` (d-desk). (mv7) The brush is a palm-down flick: the palm lands flat on the report (`PALM.inset` from its right edge), carries it `SWEEP.push` m in `SWEEP.contact` s and lets it slide on (`SWEEP.friction`); the report moves only while the palm is on it. If the palm floats, the arm can't reach: raise `SWEEP.lean`/`twist`, shorten `push`, or move him nearer with `OFFICIAL.dx`; probe with `?qadesk=1` (`window.__desk`: palm vs plan, onPaper) and `render/qa-contact.ts --from 120.7 --to 124.4`. (mv7 w4) `LAYOUT.port` is laid out as 16:9 (the gauge to his right, the report between, 0.3 m apart): moving him in put him inside the 9:16 gauge's case, his belly over the reading. Moving him or the report? Keep the gauge's case clear of his body in BOTH aspects (`collide.mts --from 118.6 --to 124.6 --w 1080 --h 1920`). (mv7 w5) `DESK_CAM.port` stands 0.18 m further back and a little higher, centred between gauge and report: the frame was 0.55 m wide for the 0.5 m layout and cut the report. (mv7 w6) `BOUNCE`: the lamp's light off the white report up onto him (a soft spot just above the paper aimed at his chest, no shadow, its cone above the desk top); he was a black mass behind the lamp's pool. Brighter or softer: `BOUNCE.i`; check `tools/mvqa/flashmeter.py` on a clip after any change. (mv7 w8) **He sits at his desk** (`OFFICIAL.sit`, `z` -0.74, `lean` 0.3, on `CHAIR`): standing and bent over it the camera saw only his belly and forearms. Both hands rest ON the desk the whole shot (`REST`): his right fist on the stamp standing behind the report's line (`REST.stamp`), lifted in an arc over the report for the blow (`STAMP.hover`, `STAMP.antic` the anticipation's rise; mv7 w9 lowered both: at the top the fist crossed his chin in 16:9) and set back down; his left palm flat at the report's right (`REST.palm`) until it hops onto the paper for the sweep and settles flat after; elbows down and out (`REST.pole`, `poleR`; `SWEEP.pole` lifts the left elbow while the palm carries the paper). The report stops on the desk short of the lamp (`SWEEP.friction` 3). `BOUNCE.aim` lifts the paper's bounce from his chest toward his face. Cameras lower and further back (`DESK_CAM`): his head and shoulders over the report in both aspects. 9:16 moves the gauge left and nearer the front and him `LAYOUT.port.dx` to his left (his right sleeve went through its case). Moving the stamp, the hands or the gauge? `collide.mts --from 120.6 --to 124.2 --rig-self` both aspects (the hand-in-cuff, collar and seated jacket rows are the rig's own, hidden) and `render/qa-contact.ts --from 120.7 --to 124.2`; `?qadesk=1` gives `window.__desk` (palm vs plan, head) |
| "aside" end ≈124.15 | REEL4: A's reel card (`reel: 3`); the cue dot flashes in the desk's last frames | none | `SHARED.newsreel.reels[3]` | `REEL4_AFTER_ASIDE` |
| "AI" −0.34 ≈125.12 | STUDIO: the empty studio, the carbon microphone, the ON AIR lamp strikes on "AI" | amber | `D_V3.studio` | `STUDIO_LEAD`, `LAMP_AFTER_AI`; `STUDIO_CAM` |
| "at" −0.05 ≈126.01 | SAID: dialogue title, "At least 10%." | none | `D_V3.said` | `SAID_LEAD` |
| "But" −0.16 ≈127.86 | RADIO: the radio's dial; red to MORE THAN 50% on "more"; black up to meet it and the transcript slides in on "said"; a slow creep in on the dial for the aside; the knob turns the black hand back to AT LEAST 10% on "down"; the quartet sings the aside in C's iris inset (bottom-left) | amber | `D_V3.transcript` | `RADIO_LEAD`, `DIAL_PUSH`, `INSET`, `RADIO_PLACE`, `ASIDE_GROUND` (mv-1516: the aside's dark feathered ground over the out-of-focus dial window, from "He" to the cut; drawn in v3's `hud()`, under the read-along; `ECHO_SIZE` mirrors the kit's echo size); `Radio.setTimeline` (d-radio) |
| "others" −0.18 ≈133.24 | RESPECT: fact title, held into today until ≈134.95; (r3c) in 9:16 the quartet's aside sits inside the card on two lines, clear of the inset (`RESPECT_PLACE`) | none | `D_V3.respect` | `RESPECT_LEAD`; `RESPECT_CARD` (d-cards), `RESPECT_PLACE` |

### Shot table: TODAY (on screen ≈134.62–146.68; constants at the top of `today.ts`)
| time (word) | shot | tint | words | constants / where |
|---|---|---|---|---|
| todayOn ≈134.62 | RESPECT (held) | none | `D_V3.respect` | |
| "Today" −0.85 ≈134.95 | CALENDAR: the leaves rip away, 1986 … 2026 (short shutter) | amber | `D_TODAY.calendar` | `CAL_LEAD`, `CAL_SHOT`, `CAL_SHUTTER`; `Calendar.update` |
| "Today" −0.06 ≈135.74 | PAPER: THE EVENING UNDERSTATEMENT spins in (`SPIN`), then reads slowly down to the photo of the forced test box round "broke" | none | `SHARED.facts.today` (headline, deck), `D_TODAY.paper`, `PRESS` | `PAPER_LEAD`, `SPIN`, `READ_DOWN`, `PAGE_FILL`; the photo is `paintTestBox` (d-today) |
| "makers" −0.42 ≈139.82 | TEA: the doily card on its salver, the today gauge (black to TWO WEEKS on "two weeks"), the near-silence held; the camera eases in on the bow, which ties itself on "sweet" | amber | `D_TODAY.doily` (`SHARED.facts.today.response`) | `TEA_LEAD`, `BOW_IN`; `Tea.setTimeline`, `Tea.layout`, `Ribbon` (d-today) |

(sweep 8) The engineer is drawn, not a circle on two curves: `d-cartoon.ts › engineer` (profile, spectacles, waistcoat, rolled sleeves, stool, a drafting board on its pedestal, a fan of lamplight, a wastebasket of drafts).

### Shot table: BRIDGE (on screen 146.68–173.98; constants at the top of `bridge.ts`; drawings in `d-cartoon.ts`)
| time (word) | beat | words | constants |
|---|---|---|---|
| bridgeOn 146.68 | TITLE: A TEENY-TONE CARTOON | `D_BRIDGE.title` | |
| "It's" 148.50 | the engineer and his board drawn on, then working | none | `DRAW_ON` |
| "salary" 153.06 | the PAY envelope over his eyes; the Sinclair credit | `D_BRIDGE.pay`, `SHARED.facts.sinclair` | `ENV_IN`, `ENV_ON`, `SINCLAIR_AFTER`, `SINCLAIR_BOX_L` (16:9: the credit over the left half, clear of the hanging lamp) |
| "And" 156.40 / "AI" 158.08 / "dream" 159.22 | the envelope becomes the balloon; his design glows; he looks up; the balloon fills the screen while he shrinks into the corner (r3: in 9:16 he sits whole inside the frame, above the read-along panel, `CORNER.port`; r2 cut his stool at the left edge) | none | `BALLOON_FILL`, `CORNER` |
| "cure" 160.44 / "sick" 160.96 | the bottle drawn on; flowers bloom | none | `BOTTLE_DRAW`, `BLOOM` |
| "reach" 161.44 / "stars" 161.82 | bottle → rocket, climbing; stars pop on | none | `TO_ROCKET` |
| "see" 162.84 | rocket → galaxy with cities | none | `TO_GALAXY` |
| "We" 164.56 / "sinking" 165.30 | galaxy → sea and the Titanic, going down | none | `TO_SEA`, `SEA_IN`, `SINK` |
| "build" 166.34 / "lifeboats" 166.80 | the second ship sails in; her lifeboats pop in one by one; the 1914 caption; (mv7 w11) in 9:16 the ships fill the width bow to aft funnel (the stern off the left edge; they were a thin band, the boats a few px tall) and the caption sits in the top band; the funnel and deck lines break behind each boat (d-cartoon `knock`), the boats a little smaller so they no longer overlap | `SHARED.facts.lifeboats` | `SAIL_LEAD`, `SAIL`, `POP`, `CAPTION_AFTER`, (mv7 w11) `SHIPS` (per aspect: `seaY`, `s`, `titanicX`, `shipX`, `sink`, `capY`, `enter`, `boat`) |
| "But" 170.16 / "AI" 170.48 | one ship; AI on her bow | `D_BRIDGE.ai` | `TO_ONE` |
| "no" 171.72 / "second" 171.90 / "ship" 172.28 | the film freezes on "no", blisters, burns through, the lamp dies. (r3) The holes stop at `BURN_PEAK` 0.5 (charred, glowing edges stay round the rim; r2 burned to a full frame of pure white for half a second), the lamp behind is a cream `LAMP.peak` 0.42 and goes out from "ship" + `LAMP.hold`, so the frames before the cut are dark and the cut to the dark house is clean (r2 cut from a mid-grey frame: the audit's one-frame blend at 172.667) | none | `BLISTER_LEAD`, `BURN_THROUGH`, `BURN_PEAK`, `LAMP`, `BURN_END_AFTER_SHIP` |
| ≈172.70 → 173.98 | the dark house: the booth port on fire, smoke rolling out, EXIT signs | none | `d-darkhouse.ts` |

### Recipes
- **A cut lands early or late:** change that shot's `*_LEAD` / `*_AFTER` constant at the top of `v3.ts` / `today.ts` (seconds before/after its word). Every cut is picked from `sub.frameT`.
- **A word on a card, the report, the order, the calendar, the doily, the cartoon:** `copy.ts` › `D_V3` / `D_TODAY` / `D_BRIDGE` (the facts' wording is `SHARED.facts`: ask the director). The newspaper's filler is `PRESS`. All are drawn at setup: reload.
- **The test-box photo:** `paintTestBox` in `d-today.ts` (continuous tone, white = paper; the press shader screens it). (mv7 w11) `PHOTO`: the halftone's `cell` (1.8 mm; the newsprint default 3.6 mm was too coarse for the subject), the lintel's `stencil` (SEALED · TEST), how many `cables` trail out of the open door; the cabinet is flash-lit against a dim wall, its door torn off its top hinge and hanging open toward us.
- **A gauge's needle timing:** `Desk.setTimeline` (d-desk), `Radio.setTimeline` (d-radio), `Tea.setTimeline` (d-today); stops by label (`SHARED.gauge.faces`).
- **The cartoon's drawings:** the shapes are functions in `d-cartoon.ts` (`engineer`, `envelope`, `balloon`, `bottle`, `bloom`, `rocket`, `galaxy`, `sea`, `liner`, `lifeboat`); the script is `drawCartoon()` in `bridge.ts`. Boil speed `BOIL_FPS`; line weight in `Cartoon.stroke`; (mv7 w11) the pen's pressure `PEN` (an open stroke swells mid-way and thins to its ends, `min`; a closed loop breathes, `loop`; long straight runs are drawn as several pen moves, `step`): each stroke is one filled ribbon with round ends; `Cartoon.knock(outline)` breaks the lines already drawn behind a thing drawn next (the funnels behind the lifeboats). (mv7 w13) The chalk: `CHALK` in `d-cartoon.ts` (a white line on black reads as chalk on a board): `halo` / `spread` / `dust` a dusty fringe of loose specks round each stroke, `tooth` / `teeth` the board's black showing through the line in clumped specks, `grain` the speck size (px at 1080 lines), `weight` the line's weight (chalk lays a broader line). The grain tiles are built once (`grainTile`) and get a fresh offset per boil drawing (`Cartoon.chalkFor`), so the chalk boils with the line; set `halo` and `tooth` to 0 for the clean pen line. (mv7 w14) The lettering (the title, the captions, PAY, AI: `Cartoon.text`) is chalk too, lightly: `LETTER_CHALK.tooth` (0.4) knocks the lines' tooth out of each text on a scratch canvas (`letterCtx`), no halo; 0 = crisp type (legibility first: check the 9:16 captions at full size after raising it).
- **The burn's centre:** `cart.frac([x, y])` in `bridge.ts` update (units; the ship's middle).
- **Where the read-along sits:** each section's `lyrics()` (16:9 one wide line, `width: 0.92, scale: 0.86`; 9:16 three short lines).
- **The radio aside's dark ground (v3, 132.3):** `ASIDE_GROUND` at the top of `v3.ts` (`alpha` its darkness, `padX`/`padY`/`feather` its size in type sizes, `inS` its fade-in); its place follows `RADIO_PLACE`. If the kit's echo size or font changes, update `ECHO_SIZE` so the ground still fits the words.

### Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video alarm-3d --at 117.6,119.6,122.9,123.9,125.7,126.8,129.6,130.8,133.0,134.0 --out /tmp/d-v3 --sheet
npx tsx render/frames.ts --video alarm-3d --at 135.3,136.9,138.9,141.4,146.2 --out /tmp/d-today --sheet
npx tsx render/frames.ts --video alarm-3d --at 147.5,150.8,153.6,159.8,161.9,163.4,165.8,167.4,170.8,172.0,173.2 --out /tmp/d-bridge --sheet
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video alarm-3d --from 116.3 --to 174 && npx tsx render/qa-fit.ts --video alarm-3d --from 116.3 --to 174 --w 1080 --h 1920
npx tsx render/qa-contact.ts --video alarm-3d --from 121 --to 124.4 --fps 24   # the official's hands vs the desk top
```

## E · FINAL + OUTRO (builder E)

One live world for both sections (`sections/e-stage.ts`, built once and kept in `ctx.shared.alE`, re-parented into whichever section is on screen), so the final → outro seam is one room and one camera. Words: `copy.ts` › `E_FINAL` (the easel's cards), `E_CURTAIN` (the fire curtain's header, hem notice, ads, the notice), `E_END` (+ `SHARED.estimates`, `SHARED.calm`, `SHARED.gauge`, `SHARED.freon`, `SHARED.newsreel`, `SHARED.endCard`). Word times: `sections/e-time.ts` (every hit by line text + word text; `FB` = the take's own seconds, used only if the aligner loses a word). Camera: `sections/e-cam.ts` › `shotsFor()` (one shot list for both sections; a shot is a cut chosen by the frame's time, moved through its keys on sub.t; keys stop unless `flow: true`).

Shared heroes used: A's `House` (live; its screen hidden, its fire curtain slot left up: mine drops), B's `AlFire` (live) and `AlGauge` (`row()` of five + the parlour barometer on its own tall stand), C's `AlPerson('crooner')` and `AlQuartet` (live).

### Files
| file | what |
|---|---|
| `sections/final.ts` | the final: grade (`GRADE`), fast-move shutter, lyric placement per shot (`LYRIC`) |
| `sections/outro.ts` | the outro: grade, shutter (the drop, the glide's moves, the pastes), lyric placement |
| `sections/e-stage.ts` | THE LIVE STAGE: placements (`CROONER`, `ROW` = the five era gauges low at the footlights, `PARLOUR` = his barometer on a tall stand at his left hand, `EASEL_AT`, `QUARTET` = offset from A's `house.at.boxR`, `SPOT_R`, `CURTAIN_Z`, `HEM_GAP`), light (`SPOT_GAIN`, `CART_SPOT_POWER`, `FIRE_ROOM`, `FIRE_LIGHT`, `SPOT_LEVEL`, `FOOT`, `HAZE`, `CART_SPOT`), the fire (`FLARE_T` = the whoomph on his first "I", `FIRE.*` level keys for the tabs, proscenium edges, valance, stage floor, booth and hem, `SHEET` = al-fire sheet band / intensity / scorch, `FLAME_SCALE`, (mv7 w11) `LIVE_FIRE` = each live sheet's `patch`, the floor fire's `front`/`band`, the fire behind the screen's hole as a sheet (`behind`: it was a box of instanced tongues that read as vertical streaks), the smoke's `drift` per fire and the floor's `smoke` share), embers (`EMBERS`), the row's settle (`ROW_SETTLE`), the crooner's performance (`ARMS`: (mv7) 'offer' on "calmest", forward, as 'present' put his hand into the parlour barometer at his left; `KNOB` = reach, release, lean, the grip's approach and `proud`, `backOff`, (mv7 w5) `pole` = where his elbow points on the reach: forward and low, so the arm comes round the case's side under the round dial (with the sung pose's elbow the upper arm went through the case); 'waveNear' on "alarmin'" and "Oh", 'offer' on "Freon" and "one" (the barometer stands at his left hand: 'wave' and 'present' touched it); `BOW`, `EXIT` + `exitPath`); (mv7 w5) the six brass stands: every cradle sits under the middle of its case's depth (`under()`, 0.08 deep, the parlour's 0.11 wide like the pendant it carries, its top at the case's real lowest point (`seat()`: the pendant's rounded bottom stood ~1 cm clear of it); they stood 0.06 behind the cases, which hung in front of them on nothing), the cartouche's state (`cartState`: puffs, the hole opening and mending, the wink), the end card's paste (`END_PASTE`); the knob's contact QA (two boxes: dial and pendant) |
| `sections/e-cam.ts` | the shot list (`shotsFor`), leads (`CUT`), the glide (`GLIDE`: order, arrivals, move, fill, `doilyLift` / `steamerLift` to see those two over the gauges and the easel), `HAZE_CLOSE` |
| `sections/e-easel.ts` | THE ANNUNCIATOR EASEL: four showcards (act, A TEENY CHANCE, the numbers with bulbs, the tiny card), the flip (`EASEL.FLIP` 0.3 s on a smootherstep, so the old card's back crosses the top of a close frame in two frames; at 0.46 it hung over the top edge ~5 frames, 181.97-182.13), `BACK`, `LEAN`), (mv7) the hanging `EASEL.HANG`: every card pivots on the crossbar's axis, threaded on two brass rings round the bar (`ring`, `tube`, `ringX`) through punched eyelets; the front stack and the flipped pile stack `space` apart from `base` either side of the axis, and a flipping card slides round the rings from the front of the stack to the back of the pile (`hangZ`); a landing card bounces back off the pile, never through it; the bulbs show from 0.06 s into card 1's flip until card 2 is nearly down. Sweep 6 gave each card its own pivot and small rings: the rings cut the neighbouring cards and a flipped card crossed the next (collide rows 10-17) |
| `sections/e-curtain.ts` | THE FIRE CURTAIN in 3D: base + panels + cartouche planes, the drop (`FC.FLY`, swing, ripple; (mv7 w5) the landing's swing pivots on the curtain's TOP edge, its fly lines, so only the hem swings: on the hem the top went 0.1 m through the valance), the bills' placement (`BAN_AT`, `SNIPE_AT`: low across the icebox so its face still winks) |
| `sections/e-curtain-art.ts` | its painting: layout (`CURTAIN`: size, panel rects in metres, px per metre), the base (gilt frames, valance swags and tassels, header scroll, hem notice, craquelure, varnish), the five ads, `Cartouche` (FREON! arc, the icebox, the globe, THE OZONE LAYER and its hole, the wink) |
| `sections/e-bill.ts` | `PasteBill` (unrolls from the top, wet paste drying), the prints: `BAN` notice, `SNIPE` (IT WORKED.), `END` playbill (size and placement `cx`, `cy`) |
| `sections/e-screen.ts` | the burned screen (`BURN`: hole centre, radius, raggedness; `SOOT`: the floor fire's soot on its lower part, the plume from the hole, (mv7 w12) the smoke line at the top (`top`, `topAmount`) and the soot tongues climbing from the floor fire (`tongueW`, `reach`, `tongueAmount`); `CLOTH`: (mv7 w12) the sewn panels (`seams`, the soot along them `seamSoot`) and the relief the fire's light rakes (`bump`: the weave, the seams, `pucker` the heat's folds round the hole; 0 = a flat plane)) |
| `sections/e-embers.ts` | embers over the stalls (bokeh past the lens) |
| `sections/e-art.ts` | canvas toolkit: brush fills, craquelure, sign-writer's lettering (`signText`, `arcText`), deco frames, paper, letterpress ink texture |
| `sections/e-time.ts` | word times |

### Shot table (aligned times; framings in `e-cam.ts`, events in `e-stage.ts` unless named)
| time | shot | what happens | constants / copy |
|---|---|---|---|
(sweep 8) `e-cam.ts`: `LENS` (each fire shot's aperture), `F0_LOOK` (F0's haze and bloom), F1 is tighter on the quartet (`fovF1`). `e-stage.ts`: `EXIT.steps`, `EXIT.setOff` (the walk's cadence and its ramp from standing).

| 173.98 → 174.03 | F0 spot | the follow-spot snaps on (a carbon-arc flutter) on him in the dark house the bridge hands over, his head haloed by the burned screen's glowing hole; on "I" (174.40) the fire WHOOMPS up across the stage (tabs, valance, proscenium edges, the stage floor under the screen, through the hole); push in | `SPOT_SNAP`, `SPOT_LEVEL`, `BURN`, `FLARE_T`, `FIRE.*` |
| 176.98 "(no, no)" | F1 box | the quartet pops up in the house-right box | `QUARTET`, `CUT.quartet` |
| 177.88 "Wouldn't wanna make a scene" | F2 knob | his left hand turns his barometer's ALARM down, (mv7 w5) the elbow forward and low so the arm comes round the front of the case (`KNOB.pole`): the black hand settles on TEENY on "scene"; the red stays at ALARMING, trembling; his face, hand and dial all sharp; (r3c) at a lower bloom (`FACE_GLOW`): the flames behind veiled him | `KNOB`, `PARLOUR`; e-cam `F2_KNOB`, `FACE_GLOW` |
| 180.60 "(no, no)" | F3 box low | the quartet from below the box | |
| 181.44 "Just a teeny chance..." | F4 easel | the card flips to A TEENY CHANCE on "teeny" | e-easel · `E_FINAL.easel.teeny` |
| 185.08 "Say ten percent..." | F5 numbers | no cut: the camera opens on F4's resting frame and pushes in over `F5_PUSH` (1.4 s, e-cam.ts) as the numbers card flips in on "ten" (round 3: it was a punch-in cut to the same card 1.3x closer); F4's read-along sits at `LYRIC.card` too; bulbs light on "ten" (the two 10s), "twenty" (1 IN 5), flash on "between" | `SHARED.estimates` |
| 188.76 "I don't wanna be alarmin'" | F6a row | the five era gauges settle one by one (red to its reading, black to its polite word): lead + ship, then a cut on "be" to dose + radio (r1 whipped across) | `ROW_SETTLE`; e-cam `ROW_CUT_LEAD` |
| 191.44 "(no, no)" | F6b box wide | the quartet, wide | |
| 192.28 "Wouldn't wanna sound absurd" | F6c parlour | today + his barometer; its red slams FIRE! on "absurd"; focus to his smile; (r3c) at a lower bloom (`FACE_GLOW`) | e-cam `FACE_GLOW` |
| 195.82 "So I'll whisper..." | F7 pull back | megaphone the wrong way round on "whisper"; the long pull back up the house (r3: no handheld shake); the fire flares on "fire"; (r3c) the close start (to "house") keeps a thin haze, low bloom and a smaller aperture, easing to the wide's by "fire" (r3 veiled his face milky) | `FIRE.*`, `EMBERS`; e-cam `F7_PULL` |
| 202.08 "In the calmest..." | F8a tiny card | the easel flips to the vast card with the tiniest type; push in until it reads | `SHARED.calm` |
| 204.88 "...little words" | F8b widest | the widest frame; he bows on "words"; (r3) its drift lands at the outro's start, where O0 picks up (no jump at the hand-off) | `BOW` |
| 207.62 "Oh, and Midgley?" | O0 drop | from the widest frame the fire curtain drops over the burning stage; push in (r3: from the outro's start to "Freon" − 0.25, about 2 s; r2 pushed 13 m in 0.9 s) | `FC`, `HEM_GAP`, `FIRE.hem` |
| 209.80 "Freon," | O1 freon | the cartouche's spot opens; puffs of cold gas; on "hole" the ozone layer tears open and the camera goes in | `CART_SPOT`, `cartState` · `SHARED.freon`, `E_CURTAIN.layer` |
| (sweep 8) | | the notice and the snipe no longer cover each other's words: `e-curtain.ts › BAN_AT`, `SNIPE_AT` (the snipe beside the notice, its left end on the margin); the cartouche's tagline fits inside the oval's chord (`e-curtain-art.ts`) | |
| 214.84 "banning" | O2 ban | (the same camera eases on from O1's framing, no cut) the notice unrolls over the icebox; the hole starts to mend; the IT WORKED. snipe on "one" | `curtain.ban/snipe.paste` · `E_CURTAIN.banHead/banSub`, `SHARED.freon.ban/worked` |
| 217.12 "Imagine that!" | O3 exit | the icebox winks; he tips his boater and walks off (9:16 wide enough for FREON! and the pasted notice: `O3_WIDTH_P` in e-cam.ts); (mv7 w5) he turns first (`EXIT.turnLead`), then walks off along +x easing `EXIT.back` m upstage over his first `EXIT.backOver` m (`exitPath`), behind the barometer's stand and off the proscenium's gilt sill (r3's straight line walked him into the barometer's case) | `EXIT`, `exitPath`, `cartState.wink`, `O3_WIDTH_P` |
| ≈219.5 … 226.8 | O4 glide | a cut to ETHYL on the button's first downbeat, then a glide: the unsinkable steamer, the two-week pause, TEENY-TONE NEWS, the teakettle, each arriving on a downbeat | `GLIDE` (`cutLead`) · `E_CURTAIN.ads` |
| ≈228.4 → 234.37 | O5 end card | the playbill unrolls over the centre on the button's last phrase; held still to the last frame | `END_PASTE`, `END` · `SHARED.endCard`, `E_END` |

### Recipes
- **Change a word:** `copy.ts` › `E_FINAL` / `E_CURTAIN` / `E_END` (or SHARED, the director's). All of it is painted at setup: reload.
- **Move a hit:** each is a word time plus a named lead (`CUT.*`, `KNOB`, `BOW`, `EXIT`, `END_PASTE`, the easel's `flips` / `bulbs` in `e-stage.ts`, `cartState`).
- **Reframe a shot:** `e-cam.ts` › `shotsFor()`: each shot is `{ id, from, keys: [{ t, pos, tgt, fov, focus?, flow? }], ap, haze? }`; framings are built from fixed points (the stage's placements, `curtainPt(xm, ym)` on the painting, `distFor` / `distForW`).
- **Fire bigger or smaller:** `e-stage.ts` › `FIRE.*` keys (levels 0..1.5, keyed to words) and `FLAME_SCALE`; the room's firelight `FIRE_ROOM`, `FIRE_LIGHT`.
- **Brighter or darker:** `final.ts` / `outro.ts` › `GRADE`; the spot `SPOT_GAIN`; the cartouche spot `CART_SPOT_POWER`; haze per shot (`haze` in `e-cam.ts`, `HAZE_CLOSE`), or per key (a key's `haze` / `glow` ease through the shot, as `F7_PULL` does).
- **Repaint an ad:** `e-curtain-art.ts` › `adEthyl` / `adSteamer` / `adKettle` / `adNews` / `adDoily`; panel rects in `CURTAIN.ads`.

### Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video alarm-3d --at 175.0,179.1,183.0,186.8,189.3,193.9,197.0,200.8,204.4,206.9 --out /tmp/al-e-final
npx tsx render/frames.ts --video alarm-3d --at 208.3,210.6,212.8,215.6,217.4,220.0,223.5,227.0,229.5,234.3 --out /tmp/al-e-outro
# portrait: add --w 1080 --h 1920 ; text audit: npx tsx render/qa-fit.ts --video alarm-3d --from 173.9 --to 234.37 (and --w 1080 --h 1920)
```

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). Renders and tsc need Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`); deploy Vercel with the default PATH (the signed-in global CLI).

This film uses **no downloaded models**, but the cast (THE PEOPLE) loads a **baked mesh cache** that is gitignored: the release worktree needs `public/.cache/al-people/` copied in from the main tree (re-bake first with `npx tsx tools/people/bake.ts` if a sculpt changed), plus the `node_modules` symlink. Without the cache the figures bake in the page and a render slows to a crawl.

- **Release (current):** `ONLY="16" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/i-dont-want-to-be-alarmist/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video alarm-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/i-dont-want-to-be-alarmist.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

(r1's history) Render in resumable chunks (`--from/--to` 600 frames at a time with `--audio /nonexistent`, then concat and add the audio), as Nos. 14–15 did: one background command is limited to 2 h and a long render can lose its browser. r1's script did 12 chunks per aspect, about 37 min for 16:9 and 30 min for 9:16.

| what | value |
|---|---|
| id | `alarm-3d` |
| audio | `public/audio/i-dont-want-to-be-alarmist.m4a` (234.4 s, 7031 frames at 30 fps) |
| slug | `i-dont-want-to-be-alarmist` |
| release folder | `out/films-site/i-dont-want-to-be-alarmist/r<N>` (r1 is the first release) |
| phone highlight | starts at 174.0 (the final: the house is on fire, the crooner whispering it at the footlights, the gauges, the fire curtain, Freon and the end card) |
| catalog | No. 16's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/i-dont-want-to-be-alarmist/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/i-dont-want-to-be-alarmist-720p.mp4` and `/films/i-dont-want-to-be-alarmist-720x1280.mp4`
- `video: 'alarm-3d'`, `score: 'alarm-3d'`, and the real `minutes` (3.9)

## Re-render a single moment
```bash
npx tsx render/frames.ts --video alarm-3d --at 8.0,30.6,46.6,60.0,78.0,95.0,125.0,140.0,160.0,179.1,200.0,222.0,232.0 --out /tmp/al
```
```bash
npx tsx render/frames.ts --video alarm-3d --at 8.0,30.6,46.6,60.0,78.0,95.0,125.0,140.0,160.0,179.1,200.0,222.0,232.0 --w 1080 --h 1920 --out /tmp/al-p
```

## Open for r2 (from the builders' final reports, `docs/progress/16-notes/`, and the director's last review)
- **The faces first.** The crooner, Midgley, the official and the quartet read as carved period figures, not real faces (r1 shipped them that way on purpose: it suits a 1920s sound short). Next: an eyelid crease that reads from below, mouth A/O shapes on the sung vowels, a subsurface-like wrap on the skin. The close-ups that lean on them: 13.5, 41.2, 46.6, the final's knob shots (C, then A, B, E re-check their close-ups).
- v2: the pass insert has no depth (a hand holding it, or the teak rail under it); the descent of the lifeboat is dim (C).
- ch1/ch2: more foreground layers in the quartet and close-up shots (a lamp fringe, the chair's edge); his arm reaching the knob is straight-ish (a bent elbow); the sheet fire could take a second field layer in depth for volume in the live house (B).
- v1: the pipette's drop is small; the house's proscenium band could take an acanthus relief and the boxes' canopies more detail (A).
- v3/bridge: a warmer room-light pool and more tenderness at the wedding; more drawn detail in the bridge's dream; a near-foreground bench and lamp in the town shot (D).
- final (9:16, ≈222): the easel's tiny card peeks in under the steamer during the glide (E).
