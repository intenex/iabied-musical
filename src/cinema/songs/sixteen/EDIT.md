# Edit map · No. 10 "Sixteen Hours" (video id `sixteen-3d`)

Storyboard: `docs/storyboard-10.md` · brief: `docs/book/10-sixteen-hours.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · the night clock (run hour, INTERPRETED %): `night.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/sh-*.ts` · live progress: `docs/progress/10-sixteen-hours.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–45.8 | intro | A | `sections/intro.ts` |
| 45.8–67.4 | v1 | B | `sections/v1.ts` |
| 67.4–81.8 | pre1 | B | `sections/pre1.ts` |
| 81.8–108.2 | ch1 | C | `sections/ch1.ts` |
| 108.2–141.8 | v2 | D | `sections/v2.ts` |
| 141.8–151.4 | pre2 | D | `sections/pre2.ts` |
| 151.4–177.9 | ch2 | C | `sections/ch2.ts` |
| 177.9–201.9 | br | E | `sections/br.ts` |
| 201.9–223.6 | final | E | `sections/final.ts` |
| 223.6–273.7 | outro | A | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Look (sweep 10: the whole film)
`look.ts` `FILM_LOOK` is laid on every shot (`ShHall.create` sets `cin.filmLook`; every section builds the hall): `ao` (the dark in creases and corners), `contact` (the short shadow where a thing touches another), `film` (the tone curve: 1 = a film curve with deeper blacks and a real shoulder, 0 = the old soft curve).
- Less or more grounding everywhere: `FILM_LOOK.ao` / `.contact` (0 = off). A softer picture with lifted blacks: `FILM_LOOK.film` toward 0.
- One shot only: in that section's `update`, `cin.grade.ao = 0.4` (or `contact`, `film`); the grade resets every frame, so it holds only where you set it.
- The hand on the timer's key (I7, 19.5-22.6): `look.ts` `HAND_LOOK` is laid over the film's look on that shot only. `{ aoAngle: 0.4 }` = grounded, only real creases drawn (finger gaps, the grip on the key, the cuff); `{}` = exactly the film's look; `{ ao: 0, contact: 0 }` = no grounding on the hand. `&hand10=0` shows the hand as it was before round 2.
- The out-of-focus blur (round 2): `FILM_LOOK.dofFill` (1 = far things melt into one soft blur; 0 = the lens's eight separate copies, as before; up to 1.5 = creamier). It acts only where a shot has an aperture. `&fill10=0` shows the film without it. Check 20.9, 104.5, 226 (the light trails behind the plate camera) and 246.6.
- See the film as it was before: add `&look10=0` to the studio URL, or `--q '&look10=0'` to `render/frames.ts`.
- Check 3.4, 20.9, 49, 104.5, 141, 187.5, 235, 246.6, 260.5, 266 in both aspects (the printer, the hand on the timer, the hall, the tripod, the locks, the darkroom, the desk, the printout close, the dawn exterior, the office).

## The night clock (director)
`night.ts` maps song time to the run's hours by six word anchors ("Begin." 0:00, v2 "language" 1:00, ch2 "Sixteen" 4:00, br "Tomorrow" 8:00, final "Sixteen" 12:00, "Hour sixteen." 16:00). To move the night, edit `ANCHORS`; to change how fast the translators lose track, edit `INTERPRETED`. The log entries that print through the night are `SHARED.log` in `copy.ts` (each with its `at` hour).

## A · INTRO + OUTRO (builder A)

### Shared heroes (builder A)
- **THE HALL** `heroes/sh-hall.ts` (+ `sh-hall-tripod.ts`: `TRIPOD_HEAD` the head's height, `LEG_SPLIT` where the legs split). Full API in its header.
  - `const hall = await ShHall.create(cin, { reflect?, streams?, fieldGlsl?, fieldUniforms? })`, then each sub-frame `hall.update(cin, { t, field, banks, haze, dawn, stars, room, tripod, darkroom, floor, streams })`.
  - Layout: `HALL.slots` (tripod, lens, task, glass, printer/printerYaw, bench, panel/panelYaw, stack, door, exitPath, darkroom, aisle, skylight); `HALL.cams` + `hallCam(cin, name)`; `rackAt(side, row, block, j)` / `railAt(rack, server)`; `hall.anchor(name)`, `hall.gpu(i)`, `hall.isTask(i)` (12,854 task, 187,146 spare).
  - Grades: `gradeExposure(cin)`, `gradeLog(cin)`.
  - Tweak: rack/floor/haze shading constants in the GLSL at the top (`RACK_FRAG`, `FLOOR_SHADER`, `HAZE_FRAG` `uLedHaze`/`uFixHaze`/`uShaft`); star trails in `SKY_FRAG` (`dr` ring spacing, star width); the streams' mix in the constructor (`type` weights, speeds, widths).
- **THE TRAILS** `heroes/sh-trails.ts`:
  - `Trails` (baked JS paths via `add(fn, style)` or a GLSL family via `glsl` + `setData`; `build()`; `update(t, { exposure, open, close, gain, shift, tailFade }, cin.pxH)`)
  - `lightWrite` / `strokeText` / `STROKE_FONT` (light-painted words)
  - `Ghost` + `walkPath` (raymarched long-exposure people: `update(t, { at, smear, opacity, light })`)

### Shot table
| time | shot | file | copy | constants |
|---|---|---|---|---|
| 0 → "A" | I1 dark room, one tile (sweep 7, designed: it was a flat-lit printer in a grey void and the tile's flicker went unseen): the shot opens on black but for the hall's standby LEDs; the first tile flickers on behind the camera and its green is the key, a soft spot from the tile that swells with the flicker, models the printer and throws its and the stand's soft shadows on the floor and window wall; its reflection flickers on in the window glass; the hall's standby glow rims the paper and the stand's top through the glass | `sections/intro.ts` | — | `FIRST_TILE`, `FIRST_TILE_AT`, `CAM.I1`, `I1_KEY` (colour, power, cone, aim, `lag` the swell, shadow `map`/`soft`), `I1_RIM`, `I1_GREEN` (the room's green glow before the tile), `I1_ENV` (the printer's env reflections, dark/lit), `I1_REFLECT`, `I1_APERTURE`; the room's floor, front wall and window frame receive shadows (sh-hall.ts) |
| "A" → "One" | I2a the printer from front-left as the head starts; I2 the banner close (B's canonical): 16:9 down the print line from above its left end, A STORY. in perspective with the A and S large and the head sharp in front; 9:16 the first letter alone, the big A built of small A's (a square-on frame of the whole banner read as blank paper over a grey platen until ~6.0: #33, sweep 2026-10-31, mv-sweep-6) | intro.ts | — | `ROOM_ON_LAG`, `I2_CUT`, `CAM.I2a`, `CAM.I2` (`a`/`b` the camera's offsets from the print line, `tx`/`up` the aim along and above it, `ap` the aperture); the room's light in I2a-I3: `TROFFER_KEY` (below) |
| "One" → "Galvanic" | I3 framing line: square on the printer, low, a slow pull back against the dark glass. I2a-I3's light (sweep 7: it was even, the troffer's point light and the printer's env reflections, so I3 read flat): the troffer over the room's middle is the key, a soft downlight from its printer-side edge that stutters on with it and throws the paper's and the rack's shadows on the deck, the stand's on the carton and the paper below; the troffer's even point light and the printer's env reflections are dimmed; the panel's green stays as the fill | intro.ts | `INTRO.framing` | `PRINT_LAG`, `CAM.I3`, `TROFFER_KEY` (colour, power, `pos` on the troffer, `aim`, cone, `fill` the troffer's point light, `env` the printer's env reflections); sh-hall.ts `room.fill` |
| "Galvanic" → "New" | I4 the lab, car trails | `intro-exterior.ts` | `INTRO.sign`, `INTRO.galvanic` | `EXT.cams.park/door`, `EXT_AT` |
| "New" → "Two" | I5 SABLE LOADED (16:9: the read-along's strip two rows on the wall left of the panel, `I5_LYRIC_X`, `I5_LYRIC_W`; 9:16: the panel's first column alone, SABLE LOADED / ALARMS 0 / RIEMANN: IN PROGRESS, the next column just past the right edge; it showed cut in half, mv-sweep-3; dx 0.22 keeps even a sliver of it out of the shot's first second, sweep 2026-10-31). Keyed by the troffer: a soft downlight from its back edge aimed at the SABLE LOADED tile, so the light falls off down and across the panel and the wall above it catches the pool (sweep 7, eleventh pass: the troffer's even point light lit every tile the same flat grey) | intro.ts | `INTRO.modelLine`, `INTRO.sable` | `CAM.I5`, 9:16 `I5_P` (dx, fov), `I5_KEY` (colour, power, pos, `aim` from the SABLE LOADED tile, cone `angle`/`penumbra`, `fill` the troffer's even point light) |
| "Two" → "Sixteen" | I6 hall reveal, banks on | intro.ts | `INTRO.chips` | `BANK_STUTTER`, `CAM.I6` |
| "Sixteen" → +0.55 | I7 a real LEFT hand in a shirt sleeve (sweep 8: `heroes/sh-hand.ts`, No. 02's anatomical hand, mirrored; sweep 9: it read as a bare foot, the lens saw its palm and the curled fingers like toes) reaches in from the frame's left along its forearm, the wrist leading (min-jerk), and takes the brass butterfly key between the thumb (on the key's near face, its nail to the lens) and the bent index: the lens sees it three-quarter from the back, the knuckles above the tips, the cuff in frame. It winds the key 29 degrees as the red index sweeps to 16, the forearm staying put and the wrist bending (`ShHand.pose(open, arm)`), lets go and withdraws. The caption sits top right, clear of the hand, and returns to the centre at I7b's cut. A soft warm spot keys the hand and timer | intro.ts, `intro-hand.ts` (`TimerHand`), `heroes/sh-hand.ts` (`ShHand`) | `INTRO.shutter` | `I7_CAPTION`, `I7_KEY` (colour, power, pos, cone), `HAND_IN`, `HAND_REACH`, `HAND_LEAVE`, `FINGER_LAG`, `KEY_FROM`, `KEY_TURN` (= `TIMER.wound` in sh-hall-tripod.ts, −0.55), `CAM.I7` (`off`, `up`) (intro.ts); `PAD_AXIS`, `HAND_ARM`, `FOREARM`, `MIRROR`, `AWAY`, `COCK`, `GRIP_OPEN` (intro-hand.ts); `PINCH`, `OPEN`, `SLEEVE` (sh-hand.ts); the key and box in sh-hall-tripod.ts |
| → "The" | I7b stars through the skylight | intro.ts | `INTRO.shutter` | `SKY_CUT_LAG`, `CAM.I7b` |
| "The" → "Begin" − 1.7 | I8 the 1859 plate (sweep 8: inked heavier, `INK_K`, a toned field and the formula cut large in it; it read as blank paper); the job ticket under its binder clip at the page's top right lies on the page's curl (sweep 7: it lay flat and hung 2.5 cm off the edge, so the curled corner rose through its right half and PRIORITY: HYPE read cut); THE LOG's read-along line sits on its own torn strip of green-bar paper (the `printout` theme, same mono ink), not the ledger's soft scrim (eighth pass: over the lit plate its unsung words sat grey on the engraved foot and read weakly) | `intro-plate.ts` | `INTRO.riemann`, `INTRO.plate` (incl. `formula`, `formula2`), `INTRO.ticket` | `PLATE_SLIDE`, `PLATE_AT`, `CAM.I8`, `I8_SPOKEN` (the LOG voice's look in I8), `LYRIC_PLACE.I8`; `TICKET` (x, down, yaw), `PAGE_CURL` (side, corner, y0, gap; `pageLift`), `ZERO_LABEL_INSET` (the zeros' heights are measured and shrunk to fit inside the plate's border: in ja and zh-Hans the serif's digits ran 17 px over it; sweep 9) (intro-plate.ts) |
| "Begin" ± | I9 the shutter opens; a soft warm spot shows the camera's mahogany and brass (sweep 8: a flat black box) | intro.ts | — | `BEGIN_LEAD`, `BEGIN_HOLD`, `CAM.I9`, `CAM_KEY` |
| → 45.8 | I10a–c the blue wave, streams | intro.ts | `INTRO.light`, `SHARED.hourLabel` | `WAVE_SPEED`, `I10B_AT`, `I10C_AT`, `STREAM_GAIN` |
| 223.6 → "Hour" | O0 a clean cut to the tripod from its front right, the green window far behind | `sections/outro.ts` | — | `FROM_FINAL`, `CAM.O0` |
| "Hour" → "Results" | O1 shutter shuts, 16:00:00 (the lens alone: the timer under it stays out of frame in both aspects; 9:16 is framed tighter and higher for that, round 3); a soft warm spot shows the camera's mahogany, red bellows and brass (sweep 8) | outro.ts | — | `SHUT_DUR`, `TRAIL_HOLD`, `CAM.O1`, `CAM_KEY` |
| "Results" → "Several" | O2 the two engineers come back with coffee (sweep 8: clothed sculpted people, `sections/engineers.ts`, always from behind; they were raymarched see-through dummies with light bands behind them; the shutter closed at O1, so no long exposure here): the camera eases back from a close on the printer to their framing as they walk in past the lens and stop on the camera's side of the printer, left of it, turned to the printout, keyed by the troffer as in I2a-I3; the desk on the bench at the left is the room's warm practical | outro.ts; `engineers.ts` (`Engineer`, `CAST`, `WALK`, `MUG`, `followPath`); the lamp `deskLamp` (outro-sheet.ts) | `OUTRO.staff` | `RETURN_LAG`, `STAND` (`from`, `via`, `end`: their way over the floor), `WALK_SPEED`, `SECOND_AFTER`, `CAM.O2`, `O2_KEY`; the lamp `LAMP_BODY` (outro-sheet.ts) |
| "Several" → "Model" | O3 the contact sheet on the control-room bench under a desk lamp (sweep 7, lens B: it lay on the bench's flat grey under the room's even light, the loupe a white tub; the plainest shot in the film): the lamp's warm pool from back left keys the sheet and falls off over the desk, with real shadows (the loupe's long one, the marker's); the sheet (RC paper, a little curl, a soft contact shadow) on a green cutting mat (cm grid, rulers, knife scores); the red china marker that drew the circles beside it; the night's green-bar printout folded at the back left and the engineers' coffee at the back right, out of focus. A lower, longer lens than before (40° down, not 52°), so the desk recedes; in 16:9 the sheet sits above the read-along and ✓ MODEST — SHIP IT is clear of it (it was under "PROVEN.") | `outro-sheet.ts` (`ContactSheet`) | `OUTRO.sheetMark` | `SHEET_AT` (on the mat, 3 mm over the bench), `CAM.O3`, `DESK_DAWN` (the hall's dawn fill at the desk: the hemisphere and skylight sun reached the bench unshadowed, sh-hall.ts `dawnFill`) (outro.ts); `LAMP` (colour, power, pos, aim, cone, shadow map/softness), `MAT`, `MARKER`, `PRINTOUT`, `COFFEE`, `CURL`, `CONTACT` (outro-sheet.ts) |
| "Model" → "cannot" | O4 the loupe (a photographer's loupe: clear acrylic skirt, black knurled barrel, the lens showing the frame magnified) slides onto the violet frame in a still frame (aimed at its resting place); it rides up onto the paper as its skirt slides over the edge (`placeLoupe`). 9:16 (twelfth pass): the lens pans `CAM.O4.p.pan` (−0.008 m) so the loupe sits whole near the centre (its left rim ran off the frame), and THE LOG's line sits at the top as in O4b (`LYRIC_PLACE.O4.p` 0.13: at 0.86 it lay over the loupe's lens and rim and jumped to the top at the O4b cut) | outro-sheet.ts, outro.ts | — | `CAM.O4` (`pan`), `LYRIC_PLACE.O4`, `LOUPE_FRAME`, `LOUPE_R` |
| "cannot" → "Normal" | O4b INTERPRETED 0.3% (the lens a little above the readout, so the room light's reflection misses the label; 9:16 log line at the top, off PREPARE FOR RELEASE) | outro.ts | — | `CAM.O4b`, `LYRIC_PLACE.O4b` |
| "Normal" → "Prepare" | O5 framed on the NORMAL FOR NEW MODELS line; the paper feeds it into view and a red grease-pencil tick lands beside it (`greaseTick`). Keyed by the troffer as O2 (its soft downlight from above left rakes the paper, the bail bar and the platen get their blacks; the hall's dawn and the printer's env reflections dimmed), the lens a little higher, so the paper fills the frame and the platen is a thin dark foreground (sweep 7: a milky, low-contrast close, the lower half a grey printer body) | outro.ts | — | `CAM.O5` (`up`, and `a`/`b` y: how high the lens sits over the line), `O5_KEY` (power, env, dawn, fill), `O5_COL`, `O5_FEED`, `TICK_AFTER` |
| "Prepare" → "Good" | O6 darkroom payoff (E's hero): the print develops in the tray macro, is lifted (cut to the drying line as the tongs take it, `LINE_CUT` 0: later, the ghost hand on the tongs came down over the macro's lens as a pale blob) and is carried in by the hand, its forearm from the frame's right, and pegged up before O7's cut; the hand and the tongs withdraw along that forearm as the pegs take it (`TONGS_LINE`, sh-darkroom.ts; sweep 8) (sweep 7: the travel starts 0.05 s after the cut to the line, `CLIP_AT` 1.9 → 1.45, so the print rises into the frame at once; the line's frame stood empty for about a second). The safelight over the line reads as a lamp: a dark housing, a metal bezel and a red filter glass with the bulb's hotspot behind it (sweep 7: a flat face at 9x its colour blew out to a white-hot block with a glow round it; the same lamp is br S5's, soft at the right) | outro.ts; the safelight in `heroes/sh-darkroom.ts` | `OUTRO.payoff`, `OUTRO.developer` | `DEVELOP_DUR`, `LIFT_AT`, `CLIP_AT`, `CLIP_DUR`, `LINE_CUT`, `DARK_AT`, `TRAY_PUSH_END` (the push onto the print, glide, ends that long after "Prepare"; round 3); the glass `SAFE_GLASS` (`peak`, `edge`, `hot`, `frost`, `gasket`), `SAFE_GLASS_COL`, the bezel `BZ` (sh-darkroom.ts) |
| "Good" → +4.6 | O7 sunrise in the hall | outro.ts | — | `CAM.O7` |
| +4.2 → +8.8 | O8 the lab at first light (sweep 7, second pass: rebuilt, it was the film's plainest shot): the low sun off to the right rakes the facade (bronze fins stripe the spandrel band and coping with shadow, the precast end wall glows); the entrance hall projects in glass under a cantilevered canopy, lit warm inside (oak slats with the mark, pendants, a desk); planted islands with kerbs, shrubs and trees (columnar ones along the building); three sculpted saloons nose-in by the entrance; the night's rain leaves the asphalt damp with puddles that reflect the scene (the ground is a Reflector); every post, tree, car and the sign throws a real shadow (the sun's shadow map on a catcher over the shader ground); a dawn sky with the earth's shadow and the pink band opposite the sun, thin lit clouds. Seventh pass: a warmer, lower, more frontal sun (`SUN_DIR` (0.85, 0.16, 0.42), `SUN_POWER` 34, `EXT_DAWN` 0.6), so the spandrel band glows warm with the trees' shadows on it (it read overcast at normal size). Eighth pass: one broad puddle across the bays in the 16:9 foreground (`HERO_PUDDLE`) mirrors the lit entrance, the green windows, the tree and the sign, so the push travels onto the building's reflection instead of bare damp asphalt; the puddles' mirror has a faint ripple. The same set serves I4 at night (dry: no puddles) (the lit hall, the trees as silhouettes; the trails keep to the drive aisles) | intro-exterior.ts, `exterior-dress.ts` (`facade`, `lobby`, `car`, `tree`, `island`) | `INTRO.sign` | `SUN_DIR`, `SUN_POWER`, `SUN_SHADOW`, `WET` (puddles, damp, streak, darken, res), `HERO_PUDDLE` (the foreground puddle: centre, radii, ragged edge, ripple), `CLOUD_COVER`, `CLOUDS`, `MIST`, `CAR_SHADOW` (the contact shadow), `PARKED` (the cars), `SKY_DAWN_K` (intro-exterior.ts); `FACADE`, `LOBBY`, `CAR`, `TREE`, `ISLANDS`, `SIGN_Z` (exterior-dress.ts); `O8_BLOOM`, `O8_AT`, `EXT_DAWN`, `O8_PUSH` (outro.ts); `EXT.cams.morning` (16:9 lower and nearer; 9:16 from the right so the sign stands whole beside the lit entrance) |
| +8.8 → +13.5 | O9 the office at morning (sweep 8: a smaller aperture, `O9_APERTURE`, so the towers' flipping screens read, and a hazy far skyline, `SKYLINE`, in the left pane; sweep 7, rebuilt: it was the film's plainest shot): an oak desk at a tall window, low sun through it with real shadows (mullions, laptop, mug, calendar), the laptop flips to UPGRADED, SPRINGTIME MONDAY, a mug with backlit steam, a notebook in 9:16's foreground; across the street tower A (floor slabs, fins, the sky in its glass, turned 0.3; eighth pass: glass with rooms behind it, not a grid of flat tiles: clouds drifting across the panes, each pane its own tilt, blinds part-way down in some windows, the rooms' ceiling light bands, the slab's shadow in each reveal, the screens a little off-centre, a few rooms with none) whose screens flip one by one, tower B in haze behind, the sun's glow in the sky | `outro-office.ts` (`Office`: desk, window, laptop, mug, towers, light), outro-sheet.ts (`DeskCalendar`, `Windows`' facade shader) | `OUTRO.calendar`, `OUTRO.upgraded`, `OUTRO.upgradedSub`, `OUTRO.release` | `O9_AT`, `LAPTOP_FLIP`, `FLIP_DUR`, `CAM.O9`, `O9_BLOOM` (outro.ts); `DESK`, `WIN`, `SUN`, `FILL`, `MUG`, `STEAM`, `NOTEBOOK`, `TOWERS`, `SKY` (outro-office.ts); tower A's curtain wall `WIN_LOOK` (reflect, cloud, pane, blinds/blindMax, ceiling, reveal, empty) and `WIN_FRAG` (outro-sheet.ts). The office turns the renderer's shadow map on (as Nos. 02 and 08 do); only its sun casts |
| +13.5 → end (≥ 5 s) | O10 end card | outro.ts `endCard()` | `SHARED.endCard` | `END_CARD_AT` |

Word times: `sections/intro-time.ts` (`introTimes`, `outroTimes`; every hit keyed by line + word text).

### Recipes
- Move a cut: change the shot's start in `shotAt`/`shotStart` (intro) or `starts()` (outro); they key to words from intro-time.ts.
- Change a caption: copy.ts `INTRO` / `OUTRO`. Captions use the house look (`heroes/sh-caption.ts`).
- Re-render: `npx tsx render/frames.ts --video sixteen-3d --at 3.4,11,17,20.5,27,31.2,35 --out /tmp/a` (add `--w 1080 --h 1920`).
- The dawn exterior's light (O8; sweep 7): brighter morning `EXT_DAWN` (outro.ts; the sky, the ground and the facade all scale with it); the sun's angle `SUN_DIR` (lower y = longer shadows and a weaker sun on the ground; more z = more sun on the front of the facade) and its strength on the props `SUN_POWER` (intro-exterior.ts). I4 at night is unaffected (dawn 0). Check 259.0, 260.5, 262.2 in both aspects.
- The foreground puddle (O8; eighth pass): `HERO_PUDDLE` (intro-exterior.ts; x/z its centre in the set's metres, rx/rz its radii, `ragged` the edge's fbm, `ripple` the mirror's wobble on every puddle). Where to put it: the reflection of a point at height h seen from the lens at height c lies on the ground c/(c+h) of the way from the lens to the point, so with the 16:9 lens at 1.5 m the lit entrance (2 m up, z 3) mirrors at z ≈ 30, the green windows at z ≈ 38, the coping at z ≈ 42. It's dry at night (the wet mask needs dawn). Check 259.0, 260.5, 262.2 in both aspects. The tall frame's near puddle (O8 in 9:16; ninth pass): `HERO_PUDDLE_P` (intro-exterior.ts; the same fields), across the 4-8 m of asphalt the 9:16 push ends over; 16:9 sees only its far left edge at the bottom right.
- The dawn exterior (O8; sweep 7): move a tree or an island in `ISLANDS` (exterior-dress.ts; keep them off the drive aisles z 9-12 and 22-25, which the night's light trails use, and 5 m from the lamp posts at z 4); the cars in `PARKED`; less wet ground: `WET.damp` (the damp reflection) and `WET.puddle` (higher thresholds = fewer puddles); the sun's angle `SUN_DIR` (the sky, ground, facade and the shadow map all follow it). The props are lit by the sun and the hemisphere light only at dawn; at night they're silhouettes (I4).
- The engineers (sweep 8; `sections/engineers.ts`): who they are and what they wear `CAST` (SdPerson's roles and wardrobe, heroes/sd-people.ts); their walk `WALK` (stride, stance share, knee, arm swing, twist): the stance angle is tied to the stride so a standing foot stays planted, and the hips drop so the lowest foot is on the floor. Where they stop in O2: `STAND` (outro.ts; keep the stand and its feet clear, and keep them on the camera's side so we never see a face close). Check 230.8, 231.6, 232.4, 232.9 in both aspects.
- The control room in O2 (sweep 7): the troffer's key brighter or softer: `O2_KEY.power`/`penumbra`; the room around lighter: `O2_KEY.fill` (the troffer's even point light) or `O2_KEY.dawn`; the printer's sheen: `O2_KEY.env` (outro.ts). The desk lamp's body: `LAMP_BODY` (outro-sheet.ts; its bulb sits at `LAMP.pos`, so moving the light moves the lamp; keep it out of O3/O4: check 233.2 and 238.4 in both aspects). Check 229.5, 230.5, 232.5 in both aspects.
- The NORMAL FOR NEW MODELS close (O5; sweep 7): the key brighter or softer `O5_KEY.power`, the paper's sheen `O5_KEY.env`, the room around `O5_KEY.dawn`/`fill` (outro.ts); the line higher or lower in frame: `CAM.O5` `up` with the lens's y in `a`/`b` (raise both together to keep the paper square on). Check 245.4, 246.6, 248.2 in both aspects (the tick beside the line, clear of the read-along).
- The desk (O3/O4; sweep 7): the lamp's pool brighter or warmer: `LAMP.power`/`LAMP.color` (outro-sheet.ts); the room around darker or lighter: `DESK_DAWN` (outro.ts). Move a prop with its `at` (local metres from the sheet's centre, +z toward the lens; keep the printout and the coffee off the mat, z < −0.26, or they sink into its 3 mm). The loupe's resting place is `LOUPE_FRAME`; it slides there on "Model" and rides up onto the paper (`placeLoupe`). Check 233.2, 236.0, 238.4, 239.4 in both aspects; in 16:9 keep ✓ MODEST — SHIP IT above the read-along.
- The I8 ticket (sweep 7): move or turn it with `TICKET` (intro-plate.ts; its clip and `anchor('ticket')` follow); it lies `PAGE_CURL.gap` over the page's curl (`pageLift`), so a change to the curl carries it. Keep it on the page (x + 0.06 < `PAGE.w / 2`). Check 24.5, 26.0, 27.5 in both aspects.
- The I7 caption's place (sweep 7): `I7_CAPTION` in intro.ts (centre `x` and width `w` as shares of the frame, `lines`, per aspect); keep it clear of the hand coming down from the top left: check 20.4 and 21.0 in both aspects.
- The hand on the timer (I7; sweeps 8-9): its pose is `PINCH` (sh-hand.ts), how it opens `OPEN`. How it holds the key: `PAD_AXIS` (index → thumb, turning with the key) and `HAND_ARM` (the hand's own way back to the wrist), both in the mirrored box frame (`MIRROR` −1: a left hand); the forearm `FOREARM` stays put while the key turns and the wrist bends between (`ShHand.pose(open, arm)`, the sleeve rides the forearm's bone). Keep `KEY_FROM`..`KEY_TURN` (−1.05..−0.55) straddling −0.8, where the hand is square to the lens. The space is tight (the camera's base overhangs the key 0.15 m up; the three legs): `out/s/mv910/search-hand.ts` searched every way to hold it; any change, re-probe. After any change run `npx tsx render/qa-contact.ts --video sixteen-3d --base http://127.0.0.1:<port> --from 19.9 --to 22.2` (and `--w 540 --h 960`). The same hand works the darkroom's tongs (`TONGS_GRIP` in sh-darkroom.ts: where it pinches, the forearm's way, how far it withdraws).
- The exterior set (intro-exterior.ts) sits at z = 3000: anything positional in its shaders must use the set's own coordinates (the ground shader subtracts `uOrigin`).
- Text QA: `npx tsx render/qa-fit.ts --video sixteen-3d --from 0 --to 46` and `--from 223 --to 274` (+ `--w 1080 --h 1920`); both pass as of 2c14f9c.

## B · V1 + PRE1 (builder B)

### THE LOG: shared hero API (`heroes/sh-log.ts`, with `sh-log-font.ts`, `sh-log-printer.ts`, `sh-log-panel.ts`)
A wide-carriage dot-matrix printer on a steel stand, green-bar paper rising out of it and falling into a fan-fold stack behind (height from `nightHour`), and the annunciator panel. Pure functions of song time. The paper's type is a shader (a real 9-pin font drawn dot by dot from a tape texture), so it stays sharp at any close-up.

```ts
const log = await ShLog.create(ctx.cin, ctx.clock /*, { defaults, spoken, auto, panelDefaults, stack, env } */);
ctx.group.add(log.group, log.panel.group);           // place both at HALL.slots (printer, printerYaw; panel, panelYaw)
log.printLine('RESULT: MODEST ✓', T.smart, { stamp: true });   // your cue, keyed to a sung word
log.printSpoken(line) · log.banner('A STORY.', t) · log.feed(n, t) · log.cue('RESULT: MODEST', t)
log.panel.set('capability', t, 'on' | 'off' | 'blink' | 'flicker' | 0..1) · log.panel.relabel(key, t, text)
log.compile();                                         // after all calls
prepare: log.prepare(t)  ·  update: log.update(sub.t)
log.anchor('print' | 'head' | 'lid' | 'paperTop' | 'stackTop' | 'carton' | 'panel') · log.linePoint(k, t, col) · log.paperPoint(sMm, col) · log.jobs
```
- **Panel tiles** (`PANEL_KEYS`, 5 × 3 across the back wall, 4.4 × 1.6 m): SHARED.panel's eight, copy.ts `LOG.tiles` (`gpus`, `staff`, `network`, `cooling`, `power`) and `readout` (INTERPRETED, two cells tall).
- **Auto tear-off:** idle for 1.1 s, the printer lifts its newest lines 12 lines up, clear of the ribbon and bail, and pulls them back before it prints again. To make one line readable the instant it prints, `log.feed(2, t)` right after it.
- **Canonical program** (every section's tape and panel share it, so the history always agrees):
  - tape: copy.ts `LOG.before` (the end of training) and a form feed; the intro's spoken lines ("A story." as the banner page); every `SHARED.log` entry when the night reaches its hour, stamped `HH:MM:SS`, except those keyed to words (ANSWERS CORRECT on br "right"; the three THEOREM (MINOR) 0.45 s before the final's line-7 "smart"; RIEMANN HYPOTHESIS: NOT SOLVED on the final's "won't"); the outro's spoken lines.
  - panel: SABLE LOADED flickers on at the intro's "Sable"; the rest ripple on at "Begin."; RIEMANN blinks; STAFF ON SITE 3 → 0 on v1's "lab", "on", "tonight" (end); CAPABILITY on ch1's "smart"; NETWORK → `BR.network` 0.8 s after br's "world" ends; RIEMANN → `BR.riemann` on the final's "won't"; STATUS → `SHARED.morning.results` on the final's last "Just", MONITOR → `.normal` 0.4 s later; PREPARE FOR RELEASE warms to 0.25 on the final's last "smart" and lights on the outro's "release".
  - Turn off with `{ defaults: false }` (or `spoken: false`, `auto: false`, `panelDefaults: false`). To change a canonical cue, edit `canonical()` in `sh-log.ts` / `sh-log-panel.ts` (keyed by line + word text).
- **Timing:** spoken lines keep their exact word times (each word's characters strike across its aligned time); every other job queues around them, ~165 characters a second, a line feed after each line.
- **Tweak:** physical sizes, speeds, tear-off, stack heights in `PRINTER` (top of `sh-log.ts`; `PAPER_ALBEDO` for the stock); the printer body in `sh-log-printer.ts`; tile sizes and lamp gain in `PANEL` (`sh-log-panel.ts`); the font in `sh-log-font.ts`; the printer badge, lamps, buttons, panel title, extra tiles and prehistory in copy.ts `LOG`.

### Shot table (v1, pre1)
Shots are picked by the frame's time (`shotAt` in each file); cuts key to words from `sections/v1-time.ts` (`v1Times`, `pre1Times`).

| time | shot | file | copy | constants |
|---|---|---|---|---|
| 45.8 → "lights" − 0.04 | S1 the lit control room through the glass; three ghosts out through the door on "lab", "on", "tonight". 16:9 (sweep 7): from far down the main aisle, just behind and right of the tripod: the racks and their light trails lead to the lit window, the field camera (lens, timer) dark in the foreground right, the slow dolly passing it, the panel's green mirrored in the floor. 9:16 (sweep 7, ninth pass): 2.4 m from the glass at about eye height, left of the mullion, so the window's opening fills the tall frame: the lit troffer at the top, the panel's INTERPRETED / PREPARE FOR RELEASE column, the door, the engineers walking out as figures, the read-along on the bench under the window; the room lit up for it (`S1_KEY_P`), and the troffer's light bounced off the floor onto the ceiling (`S1_BOUNCE_P`, eleventh pass: the ceiling over the panel and the door was a black top third). The room keyed by its troffer (a soft wide downlight on the floor toward the door, with shadows). The engineers are clothed sculpted people with a planted walk (sweep 8, `engineers.ts`), their walk out leaving faint bands of light in the long exposure | `sections/v1.ts` | (panel: `LOG.staff`) | `S1_CAM`, `S1_DOLLY`, `S1_APERTURE`, `S1_KEY` (colour, power, pos, aim, cone, `fill` the troffer's point light, `env` the printer's reflections, shadow map/softness), `S1_KEY_P` (9:16's power and fill), `S1_BOUNCE_P` (9:16's ceiling bounce: colour, power, pos, cone, decay, range), `WALK_SPEED`, `GONE_AFTER`, `WALK_GAIN`, `DOOR_OPEN/CLOSE`; `CAST`, `WALK` (engineers.ts) |
| "lights" → "on" + 0.62 | S2a the printer alone on its stand, the hall's blue behind | v1.ts | (SHARED.log ALARMS RUNG) | `S2A_CAM` |
| → "Set" − 0.06 | S2b STAFF ON SITE counts to 0 (9:16: the tile's column whole from just under the SABLE-RUN-1 · STATUS plate, which runs past the tall frame's sides and read "ABLE-RUN-1 · STATU"; the read-along on the dark cabinet under the column; sweep 2026-10-31. 16:9, twelfth pass: aimed 11 cm over the STAFF tile (`down` −0.11) so the dark wall above the cabinet holds the line's tail at the top, `S2B_LYRIC_L` 0.095: it lay over MONITOR: ALL QUIET) | v1.ts | `LOG.staff` | `S2B_AFTER_ON`, `S2B_CAM` (`down`, `push` per aspect), `S2B_LYRIC_L` |
| "Set" → "A" − 0.1 | S3 the ten banks go out near to far, low in the main aisle | v1.ts | — | `S3_CAM`; bank times in `setup` (`banks`, "Set" → "light") |
| "A" → "times" − 0.08 | S4 macro: one server's LED rail, 100 Hz dashes | v1.ts, `v1-trails.ts` (`railDashes`, `railBezel`, `RAIL`, `HERO_LED`) | `V1.thought`, `V1.rail` | `S4_OFF`, `S4_TRACK`, `S4_FOV` |
| "times" → "Fourteen" − 0.12 | S5 a cut to the whole field from high over the hall, one slow rise; the web of links builds GPU to GPU | v1.ts, v1-trails.ts (`nerves`) | `V1.minds` | `S5_END`, `S5_RISE`; arc count/width in `nerves()` |
| "Fourteen" → 67.4 | S6 the sum on the printer (total on "Fourteen", years on "years", rate on "thinking", AT LEAST on "night"); the camera follows the sum softly through the feeds; a grad ND over the printer's blurred front under the read-along (`gradND` in `hud`, also P2b, ch1's S7/S8a, the final's F7) | v1.ts | `V1.sum`, `V1.years`, `V1.rate`, `V1.atLeast` | `S6_CAM` (`line`, `col`), `SUM_FOLLOW` (never looks back past the cut; round 3), `SUM_CPS`, `SUM_LIFT` |
| 67.4 → "One" − 0.1 | P1 the task cluster flares gold on "Thirteen"; maths in light; the tag's leader on a gold rack | `sections/pre1.ts`, `pre1-trails.ts` (`maths`, `mathStrokes`) | `PRE1.task`, `PRE1.maths` | `P1_CAM`, `P1_PUSH`, `P1_TAG_AT`, `SPARE_DIM` |
| "One" → "free" end + 0.18 | P2 the field alone (sweep 8: the hall's walls, roof, racks and floor hidden, `st.p2Hidden`): every chip a dot from high over the far end, a small gold cluster at the end of a vast blue field; the wake on "free" | pre1.ts, `pre1-haze.ts` (`HazeGlow`), pre1-trails.ts (`WAKE_GLSL`) | `PRE1.spare` | `P2_CAM`, `P2_FIELD` (the LEDs' size, gain, spare level), `WAKE_SPEED` |
| → "I" − 0.12 | P2b the printout of the split (SHARED.log's hour-0.4 pair cued here, found by their hour, `SPLIT_HOUR`, so every language matches) | pre1.ts | (SHARED.log LINES OF ATTACK, CHIPS ON TASK; sweep 9: CHIPS, never GPUs, everywhere on screen) | `P2B_CAM` |
| "I" → "be" end + 0.05 | P3 down the main aisle as the spare field's curls rise | pre1.ts, pre1-trails.ts (`curls`) | `PRE1.wonder` | `P3_PUSH`, `CURL_EXPOSURE`; curl shape in `CURL_GLSL` |
| → 81.8 | P4 the curls climb; tilt up to the skylight's star arcs (the push carries P3's speed on; the tilt and rise ease in) | pre1.ts | — | `P4_CAM`, `P4_TILT_IN` |

World (A's hall + B's log at the slots): `sections/v1-world.ts`. Thought-light along the racks: `streams()` in v1-trails.ts. HUD: captions and tags through the house kit (`heroes/sh-caption.ts`) via `v1-hud.ts` `caption()` / `tag()`.

### Recipes
- **Move a cut or a hit:** the cut list is `shotAt()` at the top of v1.ts / pre1.ts (word times from v1-time.ts). Print cues are in `setup()` (v1: the sum keyed to "Fourteen", "years", "thinking", "night"; pre1: `log.cue(...)` after "free").
- **Change a caption, tag or the sum's wording:** copy.ts `V1` / `PRE1` (the sum's lines are column-aligned: keep the spaces).
- **Change what the printer or panel says everywhere:** copy.ts `SHARED.log` / `SHARED.panel` (director) or `LOG` (builder B); canonical cues in `sh-log.ts` / `sh-log-panel.ts` `canonical()`.
- **The banks go out faster or slower:** `banks` in v1.ts `setup()` spreads them from "Set" to "light".
- **S1, the glass (sweep 7):** the framing `S1_CAM` (16:9 stands behind and right of the tripod down the aisle; keep the field camera clear of the door so the ghosts show), the push `S1_DOLLY`; the room's light `S1_KEY` (`power`, `aim` on the floor, `fill` the troffer's even light, `env` the printer's sheen; 9:16 takes `S1_KEY_P`'s power and fill, as its nearer lens sees the back wall and ceiling; the ceiling's glow in 9:16 is `S1_BOUNCE_P` (`power` brighter or dimmer, 0 off; `pos` moves the glow's centre over the ceiling; it sits above the engineers' heads, so they stay unlit by it); keep its lens clear of the window's mullions at x = ±2); the ghosts' smear `GHOST_SMEAR` and their walk bands `WALK_GAIN`. Check 46.2, 47.6, 49.6 in both aspects and run campath/camana over 45.3-50.5.
- **The bell aisle's walls (sweep 8):** `BELL_BAY` (ch1-world.ts): the painted bay behind each bell: `level` overall, `color` and `fall` the lamp's pool, `floor` how dark the panel gets away from it; each shot's `bays` in its `world.update` (S3, S4; C3, C4; F3, F4). Check 88, 91, 164.6, 168, 208.5, 211 in both aspects.
- **The split (P2; sweep 8):** the hall is hidden in P2 but its LEDs; their size, gain and the spare field's level are `P2_FIELD`; the view `P2_CAM`. Check 71 in both aspects: the gold cluster small at the far end, the field filling the frame.
- **The floor under the plan map (sweep 8):** `FLOOR_LEVEL`, `MapFloor` (pre2.ts; 14 × 7 m over the open floor). Check 146.5, 148.5, 150.2, 152.8.
- **More or fewer links in S5, curls in P3:** the count argument of `nerves(...)` / `curls(...)` in `setup()`.
- **Re-render:** `npx tsx render/frames.ts --video sixteen-3d --at 48.6,51,53.9,57.2,60.8,63.5,66.5 --out /tmp/b` and `--at 68.1,69.5,72.5,73.8,76.8,79,81` (add `--w 1080 --h 1920`). Text QA: `npx tsx render/qa-fit.ts --video sixteen-3d --from 45.7 --to 81.8` (both aspects).

## C · CH1 + CH2 (builder C)

Files: `sections/ch1.ts` (shots, cameras, grade, HUD, lyric places), `ch1-time.ts` (word times), `ch1-world.ts` (THE CHORUS WORLD, shared by ch1, ch2 and E's final chorus), `ch1-hud.ts` (captions and tags in the film's edge-print style), `ch2.ts` / `ch2-time.ts`; the hero `heroes/sh-chorus.ts`. Words: `copy.ts` CHORUS_KIT (the kit's defaults), CH1, CH2.

**A lone word on a read-along row** (round 3): `sections/lyric-width.ts` `LINE_WIDTH` gives a line a width keyed to its sung text (9:16 `p` / 16:9 `l`), held while that line is on screen; hooked into the lyrics() of ch1, ch2 and final ("LET THEM THINK I'M JUST A / LITTLE SMART", 9:16 0.68). Add an entry only if the line's neighbours fit on their own rows at that width (they share the look while both show).

### The chorus kit (`heroes/sh-chorus.ts`, API in its header; it only grows)
- `AlarmBell.create(cin, { env?, words?, scale?, card? })` → `.group` (origin = the wall mount, +z out of the wall), `.update({ t, ring?, strikes?, lamp?, alarm?, earYaw?, earPitch?, earAt?, listen?, card?, flutter? })`, `.anchor('gong'|'lamp'|'ear'|'mouth'|'card'|'plate')`. Card words: CHORUS_KIT.bellCard; plate: CHORUS_KIT.bellPlate. `drawEscapePictogram(c, x, y, size, ink)`.
- `BellRow.create(cin, { mounts, env?, words?, scale? })` → `.update({ t, show, listen, listenAt, ring, lamp, flutter })`.
- `sableGlyph(id, era)`, `sableLine(seed, count, era)` → `{ strokes, w, glyphs }` (body height 1, y up; era 0 round blue → 1 branched violet, continuous), `sableWrite(line, { origin, right, up, height, t0, t1 })` → `{ paths, penAt }` for A's Trails (keep: true or a short exposure), `glyphColor(era)`.
- `CriticalLine.create(cin, { height, zeros, width, words })` → `.update({ t, progress, stop, fold, show, glow })`, `.penY(progress, stop)`, `.penWorld()`, `.boxWorld()`. Words: CHORUS_KIT.line.
- `chorusTimes(ctx, id)` (every hook word by LINE text; ch1's seconds as fallbacks), `chorusState(T, t)` → `{ glyphs, bells{show,listen,pass}, pen{show,progress,stop,fold}, caption, print{modest,smart,tile}, cue{hook,language,alarm,listening,need,solve,wont,smart1,smart2,i} }`, `chorusPrints(T)`.

### The chorus world (`sections/ch1-world.ts`; STABLE: E's final chorus imports it)
`ChorusWorld.create(ctx, cfg)` · `prepare(t)` · `update(ctx, sub, { c, field?, breath?, ambientGain?, exposure?, glyphGain?, glyphExposure?, violet?, hookGain?, listenAt?, lineShow?, haze?, reflect?, roomLight?, tripod?, fills?, penLights?, streams?, dawn?, hall? })` (after `cin.shot`) · `firstBell()` · `jobLine(match)`; readonly `hall`, `log`, `row`, `line`, `glyphs`, `hooks`, `ambient`, `pens`, `aisleZ`, `cfg`. `cfg` (`WorldCfg`): `id`, `era`, `bells { cross, rows, sides }`, `line { pos, height, zeros }`, `streams` (Sable's script written in light: seed, count, origin, right, height, t0, t1), `hooks` (caps light-painted with A's stroke font), `log { prints, cues, tiles, feeds }`, `ambient`, `fills`.

### CH1 shot table (81.8 → 108.2; shots chosen by frame time, boundaries in `bounds()`)
| shot | from → to (word) | what | copy | constants |
|---|---|---|---|---|
| S1 HOOK | start → "Learned" −0.1 | behind the tripod down the aisle; SIXTEEN HOURS light-painted over it | CH1.hook | S1_CAM, S1_HOOK |
| S2 LANGUAGE | "Learned" → "Every" | long lens through the glass at the panel's INTERPRETED; the script written above it; focus racks on "they can't read"; the tag on the dark wall under the panel | CH1.interpreted | S2_CAM, S2_LINES, S2_TAG |
| S3 ALARMS | "Every" → "That" | down the bell aisle (cross aisle 0), the lens near one wall: a corridor of bells on the row ends' lit bays (sweep 8: tiny bells floating in black), lighting up outward; on "listening" every ear trumpet swivels to camera | CH1.alarms | S3_CAM, BELL_SHINE, `BELL_BAY` (ch1-world.ts: panel size, pool colour and falloff, level; `bays` in WorldUpdate) |
| S4 PASS | "That" → line 5 | the first bell close; the script streams past its ear; lamp green; ALARMS RUNG: 0 ✓ | CH1.rung | S4_CAM, S4_LINES |
| S5 SOLVE | line 5 → line 6 | the gold critical line over the task cluster; the crane follows the pen | CH1.riemann | LINE, S5_CAM |
| S6 WONT | line 6 → line 6's end + S6B_AFTER | level with the gap under the Q.E.D. box, still, far enough back (3.5 m 16:9, 3.1 m 9:16; sweep 9) that Q.E.D. is whole in its box above the gap: the pen climbs in and stops a hair short on "won't"; the caption under the gap, above the read-along | CHORUS_KIT.unsolved | S6_CAM, S6_GLOW, UNSOLVED_Y (check 94.6, 95.6, 96.6 in both aspects: Q.E.D. whole, the caption clear of it) |
| S6b FOLD | → line 6's end + S6_HOLD | the whole line, still (S5's end framing): it folds away like a carpenter's rule | CHORUS_KIT.unsolved | S6B_AFTER, S6B_CAM, S6_HOLD |
| S7 MODEST | → line 8 | the printer types RESULT: MODEST ✓ (re-timed onto "smart"); a still frame where the line spends the shot | SHARED.log entry | S7_CAM, PRINT_MODEST_LEAD, PRINT_FEED |
| S8a SMART | line 8 → "smart" −0.12 | close on the paper: the head types A LITTLE SMART ✓ on "Just" at the frame's foot (re-timed from its night hour, which put it behind the moving head in the shot's last frames), it's fed up at once and holds still and sharp in the middle through "a little smart" (round 3: the close used to be a blurred carriage) | CHORUS_KIT.print.smart | S8A_CAM (9:16 nearer: the line fills the width), S8A_PUSH (a 2.5 cm creep, glide), SMART_PRINT_LEAD, PRINT_FEED |
| S8b TILE | "smart" → line 8 end +0.35 | the panel's CAPABILITY: AS EXPECTED tile lights | SHARED.panel.capability | S8B_CAM |
| S9 AFTER | → end − S9B_BARS bars | the after-glow: the tripod timer's run hand close (a creep); sweep 7: nearer along the same line, so the dial fills about half the frame's height (it sat small in a mostly black frame); keep its bezel clear of the read-along; eighth pass, 16:9: turned toward the dial's face (63° → 50° off its axis), so the camera's cable release, which hangs 7 cm in front of the timer, no longer crosses the dial and its readout (keep it more than ~52° off axis and the cable crosses again) | — | S9_CAM |
| S9b SKY | the last S9B_BARS bars (a cut on a downbeat) | behind the tripod: one slow crane and a tilt of the lens up the aisle to the skylight's star arcs | — | S9B_BARS, S9B_CAM (`pitch`, `yaw`) |

### CH2 shot table (pre2's hold ends ≈154.2 → its last line ends +0.25 ≈178.6; ch2-time.ts; boundaries in `bounds()`)
Same world as ch1 (`config()` in ch2.ts): ERA 0.95 (the new violet script), VIOLET 0.7 on the field and streams, bells on rows 0–9 both sides (40), the line with ten zeros, turned to face the glass (`LINE.yaw`).
| shot | from → to (word) | what | copy | constants |
|---|---|---|---|---|
| B0 BUILD | start → line 1 | low in a cold aisle; lines of script written across it, deeper and deeper; the camera lifts into the hook | — | B0_CAM, B0_LIFT, B0_LINES |
| C1 HOOK | line 1 → line 2 | up through the skylight's star arcs; SIXTEEN HOURS light-painted under them (stacked in 9:16, 0.8 m lower so SIXTEEN sits under the main aisle's overhead lamp: its housing used to hide the T, "SIX EEN"; the 9:16 lens 0.2 m higher so the tripod's timer drops clear of HOURS; round 3) | CH2.hook | C1_CAM, C1_HOOK, C1_HOOK_P_DROP |
| C2 LANGUAGE | line 2 → line 3 | from the side through the glass at INTERPRETED (≈2%), the script across above the panel's band (clear of the read-along); focus racks on "they can't read" | — | C2_CAM, C2_LINES |
| C3 ALARMS | line 3 → line 4 | the bell corridor toward side −1 on its lit bays (sweep 8), forty ears turning to camera (9:16, round 3: the lens runs beside the back wall and looks down ITS row, so the first bells stand big at the frame's side; from the aisle's centre the narrow frame held a thin band of tiny bells) | — | C3_CAM (`p` for 9:16), C3_FOCUS, BELL_SHINE |
| C4 PASS | line 4 → line 5 | one bell's LISTEN FOR card close, the violet script racing past its ear | — | C4_CAM, C4_LINES |
| C5 SOLVE | line 5 → line 6 | the ten-zero line from behind, toward the green window; the crane rises, the aim follows the pen softly and eases to rest over the shot's last 0.8 s (round 3: it ran into the cut tilting) | — | LINE, C5_CAM, C5_FOLLOW, AIM_ROUND, C5_SETTLE (`settleClock`) |
| C6 WONT | line 6 → line 6's end + C6B_AFTER | over the empty box, still: the stop a hair short | — | C6_CAM, C6_GLOW |
| C6b FOLD | → line 6's end + C6_HOLD | C5's last framing of the whole line, still: the fold | — | C6B_AFTER, C6B_BACK, C6_HOLD |
| C7 MODEST | → line 8 | from the hall at the glass, nearer: the green room lit (`C7_ROOM`), the printer, the tall stack | (SHARED.log) | C7_CAM, C7_ROOM |
| C8 SMART | line 8 → end | the pull back down the main aisle, under the rack tops: one small green window at the end of a corridor of violet light (sweep 8: a crane over the rack tops showed big flat grey slabs) | — | C8_CAM |

### Recipes
- Move a cut: edit `bounds()` in ch1.ts / ch2.ts (each boundary is a word time ± a named lead).
- Change what a bell's card says: CHORUS_KIT.bellCard (copy.ts). It's drawn at setup: reload.
- The pen stops too far / too close to the box: `chorusState` → `pen.stop` (0.985 default) in heroes/sh-chorus.ts, or pass your own `stop` to `CriticalLine.update`.
- Re-time a printout: `PRINT_MODEST_LEAD`, or the `log.prints` / `log.cues` in `config()`.
- The bells too dark / too hot in the aisle: `BELL_SHINE` (ch1.ts, ch2.ts) and the aisle `fills` in `config()`.
- Re-render ch1: `npx tsx render/frames.ts --video sixteen-3d --at 82.5,83.5,84.7,85.4,86.2,87.3,88.5,90.5,91.2,92.1,93.6,94.4,96.2,97.2,98.5,99.9,100.9,103,106 --out /tmp/ch1 --sheet` (add `--w 1080 --h 1920` for 9:16).
- Re-render ch2: `npx tsx render/frames.ts --video sixteen-3d --at 155,158,159.3,160.5,161.7,162.6,163.9,165.2,167.4,168.1,168.9,170.3,171.3,172.5,174.0,175.2,176.7,177.6 --out /tmp/ch2 --sheet` (add `--w 1080 --h 1920`).
- Text fit: `npx tsx render/qa-fit.ts --video sixteen-3d --from 81.8 --to 108.2 --step 0.5` and `--from 154 --to 178.7` (each also with `--w 1080 --h 1920`); clean as of 2c4f406.

## D · V2 + PRE2 (builder D)

Files: `sections/v2.ts` (shots, cameras, grade, HUD, lyric placement), `v2-time.ts` (every hit keyed to a sung word; also `findLine`/`wordT`/`downbeats` for pre2), `v2-stream.ts` (Sable's notes: lines of C's script light-painted with A's trails), `v2-poster.ts` (the training poster), `v2-storm.ts` (the woodcut and the weather chart), `v2-picto.ts` (poster pictograms), `v2-print.ts` (paper, ink plates, halftone, creases), `v2-hud.ts` (edge-print captions, tags, the run readout); `sections/pre2.ts`, `pre2-time.ts`. Words: `copy.ts` `V2`, `PRE2`. Shared heroes used: A's hall and trails, B's log and panel, C's `AlarmBell`, `sableLine`, `glyphColor`, `drawEscapePictogram`.

On screen, v2 runs 108.2 → ≈144.4 (video.ts holds it past pre2's downbeat until "Half the chains don't hold" ends); pre2 runs ≈144.4 → ≈154.5 (held past ch2's downbeat until "If I get loose" ends). `v2Times().t1` / `pre2Times().t0/t1` are those on-screen ends.

### V2 shot table (shots chosen by `sub.frameT` in `shotAt`)
| time (take) | shot | what | constants / copy |
|---|---|---|---|
| 108.2 → 113.0 (db2) | A1 | down the main aisle: lines of Sable's script written across the aisle, piling up; the field lifted so the hall shows (sweep 8); run readout (16:9: the caption sits left of it, `HALL_CAP`) | `CAM.A1a/A1b`, `A1_FIELD_GAIN`, `STREAM` (v2-stream), `ERA`, `HALL_CAP`; `V2.hour.caption` |
| 113.0 → 117.8 (db4) | A2 | close on three HERO lines (eras step old → new), alone: the far notes hidden (sweep 8: words over words) | `CAM.A2a/A2b`, `HERO` (v2-stream); `V2.hour.caption2` |
| 117.8 → "But" | B | the guard (C's AlarmBell) on rack `GUARD.rack`; push lands on "guard", ear follows the nearest pen, a slow push onto the card from 1.0 s before "listen" to 0.75 s after "escape" (one min-jerk move, rest to rest, ≤22 px/f in 9:16) | `GUARD`, `CARD_PUSH_LEAD`, `CARD_PUSH_END`; `V2.guard.caption` |
| "But" → "Now" | C | the training poster on the control room's back wall: three still framings, cut on the words: whole → panel 2 on "words" → panel 3 on "yesterday" (beacon sweep); 9:16, round 3: a panel close stands back so the poster's printed foot sits above the read-along, which lies on the wall under the poster; sweep 7: nearer and aimed lower (`POSTER_PANEL_P` d 0.99 → 0.85, drop 0.13 → 0.18), so the panel fills the frame and the title band, which the narrow frame cut at both edges ("E GUARD LEARNED TO"), is out of it; thirteenth pass: the sheet has a blank paper band (`FOOT_DROP` px, v2-poster.ts) between the panels' captions and the printed foot, and grows by it at the bottom (`POSTER_AT` lowered by half of it, so the panels keep their place); 16:9's line at `POSTER_L.place` throughout (no jump at the cuts): on that band in the panel closes (the foot below the frame) and on the wall under the sheet in the whole framing (`POSTER_L.whole`, `.aim`); 9:16's close stands back for the taller sheet (`POSTER_PANEL_P` 0.85 / 0.18 → 1.01 / 0.255) | `POSTER_AT`, `POSTER_CUT`, `POSTER_CREEP`, `POSTER_PANEL_P`, `POSTER_L`, `BEACON`; `FOOT_DROP` (v2-poster.ts); `V2.poster` |
| "Now" → "He" | D | the woodcut → weather chart on "language" (01:00:00); 16:9's caption and tags stand left of the chart's title block; the chart holds to "He" (sweep 9: it cut at "overnight", leaving the caption and its two tags 1.8 s) | `STORM_AT`, `CHANGE`, `STORM_CAP`; `V2.storm`; the cut in `shotAt` (`T.he - CUT.E1`) |
| "overnight" → "so" | E1 | the guard low, violet new-era lines streaming past, far enough apart not to overprint (sweep 8: `STREAM.everyGuard`, `passExposure`); tags LISTENS FOR THIS / HEARS THIS; the read-along on the dark side under the guard | `CAM.E1a/E1b`, `E1_LYRIC`; `V2.deaf` |
| "so" → "all" | E2a | the panel: MONITOR: ALL QUIET blinks, then holds; a small creep toward it, eased to rest at both cuts (round 3). 9:16 (twelfth pass): the column STAFF / MONITOR / COOLING whole, the read-along on the cabinet's steel border under the grid (it lay on the COOLING tile's legend): the lens and aim drop, a wider lens, a smaller creep, `E2A_P` (`drop`, `fov`, `push`, `place`); 16:9 (thirteenth pass): Sable's line in dark ink on its pale scrim (the bridge S8b's treatment), on MONITOR's blank foot and the steel bezel between the rows, clear of QUIET and COOLING (it was the light serif on COOLING under the gradND, now off in 16:9), `E2A_L` (`theme`, `place`, `nd`) | `CAM.E2a`, `E2A_PUSH`, `E2A_P`, `E2A_L`; `log.panel.set('monitor', …)` in setup |
| "all" → "Half" | E2b | the printer types the SHARED.log monitor line (cued onto "them"); a still frame where the line spends the shot | `log.cue(…)` in setup; `V2.allClear.caption` |
| "Half" → "Half" + 0.3 | F | six padlocks with manila tags on a hasp bolted to a rack's perforated steel door (`RACK_DOOR`, sweep 9: a bar in black), under a warm work lamp (`F_LAMP`); the hero rack's three break on "just", between, and "broke": each body drops off its shackle's free leg, twists round the kept leg and tips under its staple, the tag swinging (`LOCK_BREAK`; sweep 9: they only lifted and flickered); the same hasp on racks down the aisle | `LOCK_RACKS`, `LOCK_Y`, `CAM.Fa/Fb` (16:9 holds on Fa, sweep 9: the drift cut HONEYPOTS; 9:16, sweep 7: `Fa.p` back and nearly square to the rack so all six locks and tags fit the tall frame; sixth pass: the row sat small in a dark field, so 9:16 makes one slow push (the house `glide`) from `Fa.p` at the shot's start along the same line of sight, 1.6x, landing on "broke"'s end on `Fb.p`: TRAPS, which holds, and the three that break, THE GUARD, SUBMISSION TRAINING, NO-ESCAPE RULE, big and whole (`F_PUSH_P` names the two words); if you move it, check 139.6 (all six, HONEYPOTS and NO-ESCAPE RULE whole) and 142.1 (TRAPS's lock and NO-ESCAPE RULE inside the frame) in 9:16), the `starts` in update; `V2.locks` (`broken` picks the hero rack's three) |
| "Half" + 0.3 → end | G | cables of thought-light cinched by heavy chain cuffs (v2-locks.ts `ChainedCables`; `CABLE.linkR`/`linkT`, sweep 8: bigger, nearer the lens), seen three-quarter down the hero cable; cuffs slip on "chains" / "hold" (freed stretches swell and brighten: `CABLE.freeGain`, `freeSwell`); the tag `V2.chains.tag` on a cuff | `CABLES`, `CUFFS`, `CAM.Ga/Gb`, `CUT.G` (negative: cuts after the word); `V2.chains` |

### PRE2 shot table (`sections/pre2.ts`, `pre2-map.ts`)
| time (take) | shot | what | constants / copy |
|---|---|---|---|
| ≈144.4 → "It's"(2) | P1 | high over the floor strip in front of the glass: plans fan out as light-paths from `ORIGIN`; Galvanic's box is floor tape, on a concrete slab in the room's spill (sweep 8, `MapFloor`, `FLOOR_LEVEL`: it floated in black; the printer is hidden in these high shots, where it hung in the black). 16:9 aims short of the glass (`CAM.P1a/P1b` l tgt z −2.85) so the printer stays out of the frame's top (it hung there cut, a white block from above; sweep 2026-10-31); 9:16's tall frame holds it whatever the aim, so a warm lamp nearly overhead lights it there (P1 only): the lid and the stack brighter than the paper's slope, the stand in a soft pool on the dark floor (it was an unlit flat T; mv-sweep-6) | `ORIGIN`, `PATH_LEAD`, `PATH_EVERY`, `CAM.P1a/P1b`, `PRINTER_LAMP` (9:16), `MAP` (pre2-map); `PRE2.plans`, `box`, `tape` |
| → "I" | P2 | over the tape's left edge: inside paths end dim, outside paths brighten and end bright; endpoints flare on "fact" (9:16, round 3: higher and wider over the box's middle, the whole box and its stencil left of the tape; 16:9, sweep 7: aimed short of the glass as P1 is, so the printer's stand no longer hangs cut at the top and the stencil rides above the read-along; the legend sits just under the caption, clear of the box's top tape; 9:16, sweep 7: its tall frame still holds the printer's stand at the top left at any aim, so P1's warm lamp over the printer stays on through P2, and the stand reads as a lit object, not an unlit white block that went dark at the cut) | `CAM.P2a/P2b` (16:9 `tgt` z: how far short of the glass), `P2_LEGEND_Y`, `PRINTER_LAMP` (9:16 P1 and P2); `PRE2.caption`, `legend` |
| → "If" | P3 | along the strip at the goal: the brightest endpoint swells into a box of light, `?` light-painted on it ("want") | `GOAL`, `MARK`, `CAM.P3a/P3b` (keep z > −3.8: the racks start at −4); `PRE2.goal`, `goalCaption` |
| → ≈154.5 | P4 | up and back over the map: the tape thins on each beat, inside paths lean out | `THIN_STEP`, `CAM.P4a/P4b` |

The house caption look (film-edge strip, edge-print yellow) is `heroes/sh-caption.ts` (builder D): `drawCaption(cin, text, { id, y, x?, w?, align?, a? | t,tIn,tOut, frame?, size?, lines?, glow? })`, `drawTag(cin, text, x, y, { id, a?, tx?, ty?, size?, color?, align? })`, `captionFade`, `CAPTION`. Words stay in each caller's copy block.

### Recipes
- **Move a cut:** `CUT` at the top of v2.ts (seconds before the word the next shot opens on).
- **Change a caption or label:** `copy.ts` `V2` (the poster, woodcut and chart are SETUP: reload the page).
- **Slow or speed the drift of Sable's script:** `ERA` keys in v2.ts (era 0 = round blue, 1 = branched violet); the close-up's three lines have their own eras in `HERO.lines` (v2-stream.ts).
- **Denser or sparser notes:** `STREAM.every` / `everyGuard` / `body` / `letterDur` (v2-stream.ts).
- **The guard's rack, height or size:** `GUARD` in v2.ts.
- **The poster's panel timings:** `POSTER_MOVE` (travel), the keys in `update` case 'C' (panel 2 on "words", panel 3 on "yesterday"); the red sweep: `BEACON`.
- **When the chart takes over:** `CHANGE` (lead before "language", duration).
- **The read-along over bright paper** (poster, woodcut/chart, printout): `gradND` in v2-hud.ts, called in hud() for shots C, D, E2b and 9:16's E2a (`from` = where the darkening starts, `alpha` = how dark).
- **The read-along over bright tiles in dark ink** (E2a 16:9; the bridge's S8b): give the lead voice `theme: 'paper'` (dark ink on its own pale scrim) in `lyrics()`, and drop the gradND under it (`E2A_L.nd`); place it on a tile's blank foot or the bezel between rows, never on a legend.
- **The god of thunder:** the profile head is drawn in `woodKey` (v2-storm.ts), in a 0..1 (u, v) box around `STORM.low` of size `HS`; `lock()` draws one gouged lock of hair or beard.

### Re-render
```bash
npx tsx render/frames.ts --video sixteen-3d --at 109,112,115,118,119.8,121,123,124.2,126,127.5,129,130.1,131.5,133,134,136,138,139.5,141 --out /tmp/v2 --sheet
npx tsx render/frames.ts --video sixteen-3d --at 112,121,126,130.1,134,138 --w 1080 --h 1920 --out /tmp/v2p --sheet
npx tsx render/frames.ts --video sixteen-3d --at 142.2,143.5,144.6,145.8,147.1,148.6,149.7,151,152,153.5 --out /tmp/pre2 --sheet
npx tsx render/qa-fit.ts --video sixteen-3d --from 108.3 --to 154.4 --step 0.5            # and --w 1080 --h 1920
```

## E · BR + FINAL (builder E)

**Shared hero: THE DARKROOM** `src/cinema/heroes/sh-darkroom.ts` (full API in its header). A real darkroom in metres under red safelights: the sink with three trays (DEVELOPER / STOP / FIX, liquids that rock and catch the lamp), tongs worked by a ghost hand, a drying line with pegs and test strips, a luminous timer, an enlarger, brown bottles, and THE DEVELOPING PRINT (a silver print of the night's long exposure whose image comes up with `develop`; the darkest tones first and the seeds first of all, with an amber gleam).

```ts
const dr = new Darkroom(ctx.cin);                  // its own red reflection map; words: copy.ts › DARKROOM (or pass your own)
dr.group.position.set(HALL.slots.darkroom.pos.x - 0.9, 0, 2.38); dr.group.rotation.y = Math.PI;   // behind A's door (as br.ts)
dr.update(sub.t, { develop, seeds, seedGlow, slide, lift, clip, rock, safelight, roomLight, enlarger, timer });
const f = dr.framing('trayMacro', ctx.cin.portrait); ctx.cin.shot(f.pos, f.target, { fov: f.fov });
// framings: wide · tray · trayMacro · line · timer · enlarger · safelight;  dr.printCenter(), dr.anchor('dev' | 'line' | …)
// dr.light { safelight, safelight2, room };  DR (local layout), darkroomLineY(x) (peg your own prints)
```

### BR · ≈178.65–202.36 (`sections/br.ts`; word times `br-time.ts`; words copy.ts `BR`)
Files: `sections/br.ts` (shots, cameras, captions, lyric places), `br-time.ts` (word times), `br-props.ts` (the door seam, proof prints, desk calendar, uplink), `br-answers.ts` (the answer sheets and their stamps), `br-seeds.ts` (the braids and amber beads), `br-hud.ts` (captions), `br-paper.ts` (green-bar printout, stamps and grease pencil in THE LOG's dot-matrix font; words from copy.ts BR).
**The captions are one track across the cuts** (`CAPS` in br.ts, round 3: each used to live and die with its shot and was readable for 0.3–1.1 s). Each comes in on its sung word and holds until the next one's word (`CAPS_FADE`), with balanced line breaks (`balance` in `heroes/sh-caption.ts`):
| caption (copy.ts `BR`) | in on | out at | over | fully legible |
|---|---|---|---|---|
| `captionAnswers` | "Tomorrow" | "So" | S1, S2 | ≈ 4.7 s |
| `captionSeeds` (S3's box beside THE LOG SEES) | "So" | "training" | S3, S4's start | ≈ 2.8 s |
| `captionGrow` | "training" | "and" (… be proud) | S4, S5's start | ≈ 3.2 s |
| `captionProofs` | "and" (… be proud) | "Not" | S5, S6's start | ≈ 2.4 s |
| `captionRiemann` + `captionReal` (9:16: one sentence a row, the aside on its own row; balanced, it broke "(IN" off row 2) | "The" | "And" (then) | S6 | ≈ 2.8 s |
| `captionRelease` (sweep 9: S7 had the Riemann caption over SPRINGTIME) | "And" (then) | "Connect" | S7 | ≈ 2.7 s |
| `captionShip` | "Connect" | the end | S8, S8b | ≈ 3.2 s |
To retime one: change its `at` (a `BrTimes` key: a word found by its line's text). To reword one: keep it short enough for its window (≈ 0.25 s a word + 0.5 s). The read-along keeps the low band throughout (S2 has a grad ND under it, `S2_ND`; S7 lifts it to 0.86).

| shot | starts | what | file / constants |
|---|---|---|---|
| S1 DOOR | screen start | the dark hall at hour 8 (heartbeat field), a short creep on A's darkroom door (its sign legible from the first frame), red seam under it; the IN USE lamp washes the painted block wall round the door and the leak pools on the floor, fading out from the threshold (sweep 7: the door floated in a black frame, too dark at phone size; the pool ran backwards, a hard red band 1.4 m out at the frame's bottom) | `S1`, `S1_EXPOSURE` (1.25), `DOOR_LAMP`, `DOOR_LAMP_POWER`, `FIELD`; `br-props.ts` DoorSeam, `WALL_WASH` (size, falloff, gain, block), `POOL_GAIN` |
| S2 ANSWERS | "That" − 0.14 | answer sheets on A's bench, ✓ CORRECT stamps thump on the words; caption `BR.captionAnswers` (from S1), the read-along low over a grad ND (`S2_ND`); 16:9's aim is lifted (`S2.l.lift`), so the top sheet's stamp stays clear of the caption | `S2`, `ANSWERS_AT`, `LAMP_AT`; `br-answers.ts` (FAN, STAMP, THUMP; `focusPoint`: the slide's Catmull-Rom path through the sheets, round 3) |
| S3 SEEDS | "So" − 0.12 | the braids of reasoning into the glass, amber beads pressed in on "hide"→"answer"; THE LOG SEES strip, caption `BR.captionSeeds` | `S3`, `BRAIDS`; `br-seeds.ts` |
| S4 DEVELOPER | "And" − 0.12 | the darkroom from `trayWide` (sweep 9: back and higher than 'tray', so the hand bringing the sheet in on its tongs is in the shot from its first frame, `TONGS_SLIDE.from`, and the tape DEVELOPER = TOMORROW'S TRAINING, `TAPE`, reads whole under the caption; the forearm comes from the right, side-on, `TONGS_GRIP.arm`: it pointed at the lens): the sheet slides into the developer, the camera sinks to the macro, the seeds come up first; after the slide the hand (a real hand in a sleeve, sweep 8) opens the tongs off the sheet, lays them in the tray, tips down on its ribs and the slat on the rim, lets go and withdraws along its forearm; caption `BR.captionGrow` | `S4.sink`, `TONGS_DOWN_DUR`; develop/slide/setDown in `update()`; the arc: `TONGS_DOWN` in `heroes/sh-darkroom.ts` (`setDown` param); where they rest: `TONGS_REST`, the spare tongs in the stop and fix trays `TONGS_SPARE` (after a change, re-probe: `npx tsx tools/mvqa/collide.mts --video sixteen-3d --base http://127.0.0.1:<port> --from 186 --to 194`; only the tongs' own hinge and the prints in their pegs may touch) |
| S5 PROOFS | "A" − 0.12 | three proof prints on the line, grease-pencil ticks on "few", "small", "proofs"; caption `BR.captionProofs` | `S5`; `br-props.ts` ProofPrints |
| S6 NOT NOW | "The" − 0.12 | C's critical line climbs, stops at `LINE.stop` on "Not", fades on "now"; caption `BR.captionRiemann` + `captionReal` (from "The") | `LINE`, `S6` |
| S7 CALENDAR | "And"(2) − 0.12 | desk calendar flips to SPRINGTIME MONDAY, red marker ring on "do"; caption `BR.captionRelease` (16:9 wider, so the read-along lies under the page, not on it; sweep 9: fov 43, aimed a little higher, so SPRINGTIME is whole under the caption); it stands on A's slate bench, a soft light from above and behind it laying a sheen on the bench round its foot (sweep 7: it seemed to hang in a dark void) | `CAL_AT`, `S7` (9:16's `tgt` low enough that the stand and the bench show), `CAL_RAKE` (the page), `CAL_POOL` (the bench; from behind so the page stays the rake's); `br-props.ts` DeskCalendar |
| S8 PLUG | "Connect" − 0.12 | the uplink plug slides home on "world", link light, ports wake; a short pull back inside the shot (9:16's share smaller: its way is longer, round 3); thirteenth pass: port columns 4-6 stay bare, so the read-along lies on bare ports and the dark shelf in both aspects, not on the defocused yellow and green boots and their cables | `UPLINK_AT`, `S8`, `S8_PULL` (per aspect); `br-props.ts` Uplink, `UPLINK_BARE_COLS` |
| S8b ONLINE | "world" end + 0.55 | the panel's NETWORK tile flips to `BR.network`; caption `BR.captionShip` | `S8B` |

### FINAL · ≈202.36–223.6 (`sections/final.ts`; times `final-time.ts`; words copy.ts `FINAL`, `CHORUS_KIT`, `SHARED.morning`)
C's ChorusWorld (`ch1-world.ts`) with `config()` here; amber seeds `final-seeds.ts` (SeedThreads on the racks, SeedRiver down the bell aisle).
| shot | starts | what | constants |
|---|---|---|---|
| F1 HOOK | start | crane down out of the roof to the tripod; `FINAL.hook` light-painted | `F1`, `F1_HOOK` |
| F2 LANGUAGE | line 2 − 0.1 | the new script across the glass, rack focus to INTERPRETED on "read" | `F2`, `F2_LINES` |
| F3 ALARMS | line 3 − 0.1 | the long bell aisle (cross 1, both walls), ears turn on "listening", script + seeds pour toward us | `BELLS`, `F3`, `AISLE_LINES` |
| F4 PASS | line 4 − 0.1 | close on one bell (nearest `F4.near`), script and seeds stream past | `F4` |
| F5 SOLVE | line 5 − 0.1 | under the critical line looking up; the aim follows the pen softly | `LINE`, `F5`, `F5_FOLLOW`, `AIM_ROUND` |
| F6 WONT | line 6 − 0.1 | above the Q.E.D. box: the stop (one slow drift back and a short tilt down the line, over the whole shot from `F6_MOVE_AT`: from "won't" it had only 0.6 s before F6b's cut, round 3); the floor's mirror nearly off (sweep 8: the skylight's arcs mirrored in it were a dark coiled blob); printer NOT SOLVED on "won't" | `F6`, `F6_TILT`, `F6_MOVE_AT`, `reflect` in `update()` |
| F6b FOLD | line 6 end + `F6B_AFTER` | the whole line from low three-quarter, still: it folds away | `F6B_AFTER`, `F6B`, `F6_HOLD` |
| F7 MODEST | line 6 end + `F6_HOLD` | the printer: THEOREM (MINOR) PROVEN ✓ ×3 on "smart" (a still frame where the line spends the shot) | `F7`, `PRINT_LEAD` |
| F8a REPORT | line 8 − 0.1 | the panel: RESULTS: EXCELLENT, NORMAL FOR NEW MODELS relabel and flicker on; RELEASE warms; caption `FINAL.report` on the dark band under the tiles | `F8A`, `REPORT`, `RELEASE_WARM`, `REPORT_CAP_Y` |
| F8b DAWN | line 8 end − 0.15 | behind the tripod: the first blue of dawn in the skylight (dawn → `DAWN.end` = 0.42 at 223.6) | `F8B`, `DAWN` |

### Recipes
- Move a hit: each shot's start is a named LEAD or a word in `br-time.ts` / `final-time.ts`; the prop hits are in `update()` keyed to `T.<word>`.
- Change a caption or label: copy.ts E block (`BR`, `FINAL`, `DARKROOM`). Captions use the house look (`heroes/sh-caption.ts`) through `br-hud.ts`.
- The print's image: `drawNightExposure()` in sh-darkroom.ts (the seeds: `SEED_PATH`, and the step along each stream).
- The hand on the tongs (sweeps 8-9): `TONGS_GRIP` (sh-darkroom.ts: `at` where it pinches them, m from the tips; `arm` the forearm's way, from the right and side-on to the lens: never at it; `leave` how far it withdraws as it lets go), `TONGS_SLIDE.from` (how high the sheet starts its slide: the hand must be in br S4's first frame), its sleeve `HAND_SLEEVE` (its far end is capped, sh-hand.ts); when it lets go `TONGS_DOWN.fade`. Darkroom builds await `dr.ready`.
- The safelight as the camera sees it (sweep 7): the glass's brightness `SAFE_GLASS.peak` (above ~2 the filmic curve turns it salmon, then white; 9 was the old white-hot block), its falloff to the rim `edge`, the bulb's hotspot `hot`, its colour `SAFE_GLASS_COL` (sh-darkroom.ts). The light it throws on the room is `SAFE_POWER` (and `SAFE2_K` for the pendant), separate. Check O6 at 251.6 and 252.6 and br S5 at 191.6 (16:9: soft at the right) in both aspects.

### Re-render
```bash
npx tsx render/frames.ts --video sixteen-3d --at 180.5,183.6,186.2,188.2,189.6,191.6,194.6,197.5,199.8,201.6 --out /tmp/sh-e/br --sheet
npx tsx render/frames.ts --video sixteen-3d --at 203,204.5,206,208.5,211,213,215.6,218.4,220.6,222.6 --out /tmp/sh-e/final --sheet
# add --w 1080 --h 1920 for portrait;  text QA: npx tsx render/qa-fit.ts --video sixteen-3d --from 177.9 --to 223.6
```

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models**, so the worktree needs only the `node_modules` symlink.

- **Release (current):** `ONLY="10" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/sixteen-hours/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video sixteen-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/sixteen-hours.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

| what | value |
|---|---|
| id | `sixteen-3d` |
| audio | `public/audio/sixteen-hours.m4a` |
| slug | `sixteen-hours` |
| release folder | `out/films-site/sixteen-hours/r<N>` (r1 is the first release, rendered at fc37e08) |
| phone highlight | starts at 81.5 (the first chorus: the hook light-painted in the hall, the bells listening, the gold line stopping short, "Just a little smart") |
| catalog | No. 10's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/sixteen-hours/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/sixteen-hours-720p.mp4` and `/films/sixteen-hours-720x1280.mp4`
- `video: 'sixteen-3d'`, `score: 'sixteen-3d'`, and the real `minutes` (4.6)

## Common edits (song-wide)
- **Change any on-screen word:** edit `copy.ts`. Each builder block above names the group for every shot; SHARED holds the run log, the morning report, the panel tiles, the edge print and the end card.
- **Move a hit to another word:** use the section's `*-time.ts` (each finds its word by line text, then word text, the k-th repeat when a word repeats). The chorus kit takes its word times from the caller.
- **Move the night** (which word is which hour of the run) or the INTERPRETED curve: `night.ts` (`ANCHORS`, `INTERPRETED`).
- **Retime after a new take:** re-run the aligner (docs/06-sync.md), check the sync sheet, then copy `songs/10-sixteen-hours/timing.json` to `public/timing/sixteen-hours.json`. Manual anchors: `songs/10-sixteen-hours/anchors.json`.
- **The hall's layout** (tripod, control room, printer bench, panel wall, darkroom door, skylight, camera framings): `HALL.slots` / `HALL.cams` in `heroes/sh-hall.ts`.
- **The lyric looks:** `look.ts` (Sable in light, `film`; THE LOG in ribbon ink on a torn strip of green-bar paper, `printout`; `clearFirst`: a new line waits for the old one to clear).
- **Colours:** `palette.ts`.

## Re-render a single moment
```bash
npx tsx render/frames.ts --video sixteen-3d --at 31.2,82.5,200.9,225.4 --out /tmp/sh
```
```bash
npx tsx render/frames.ts --video sixteen-3d --at 31.2,82.5,200.9,225.4 --w 1080 --h 1920 --out /tmp/sh-p
```

## Open for r2 (from the builders' notes, `docs/progress/10-notes/`; the 2026-10-23 polish pass's state is in `docs/progress/mv/10.md`)
- A: O2's hall behind the printer reads grey; the intro's 9.5 s repeats I1's framing; I10's wave against the lit banks (agree the dimming with B); I7b; O9 softness; a second portrait sweep.
- B: the LOG polish (the fan-fold stack's top page, ribbon re-ink, the window at a raking angle); P2b's camera (pan only after the line prints).
- C: stronger B0 and C8 images; S7 framing; a 12 fps motion check around the cuts and the fold.
- D: motion strips over each cut; a wider pre2 tape shot in portrait; more period detail on the woodcut.
- E: the 9:16 Depth items (the answer sheets, the final's bell close-up); the darkroom print's image; the tongs.
- Round 3 (mv-17c, 2026-10-26): judged at full size in both aspects for a first-time viewer. Fixed: D's "wider pre2 tape shot in portrait" (P2 cut the box in half; now the whole box and stencil). Not defects, left: the fan-fold top page and the ribbon (the printer close-ups read as a real green-bar log), the darkroom print (it reads as a print of Sable's light developing), the 9:16 answer sheets (the CORRECT stamps read).

## Gotchas (song-wide)
- **Captions a sentence a row** (round 3): the chorus aside `CHORUS_KIT.unsolved` (ch1 S6-S7) and 9:16's bridge Riemann caption go through `bySentence()` (`heroes/sh-caption.ts`: each '. ' a line break), so "(IN THIS STORY. / IN REAL LIFE IT'S STILL UNSOLVED.)" never leaves "UNSOLVED.)" alone on row 2. To reword one, keep each sentence to one row of its strip.
- **Calm cameras (the polish pass, 2026-10-23):** a shot holds still or makes one slow eased move inside its own bounds (`glide` in `sections/cam.ts`); no handheld `shake()` and no bumps on the kick anywhere. Never aim a camera straight at something that moves in steps (a printed line through the feeds and tear-offs, the pen climbing bead by bead, the sliding loupe): aim where it spends the shot (`steadyOn`) or follow it softly (`softFollow`, a Hann window of ±w s); round any clamp on an aim (`softMax`/`softMin`). A move that can't be slow becomes a cut (S5 in v1, S9b in ch1, the poster's framings in v2). Check every camera edit with the probe (docs/progress/mv/brief.md › The camera probe): calm peaks are under ~25 px a frame.
- **Shots and cuts:** choose a shot from `sub.frameT` and move within it on `sub.t`; otherwise the sub-frames of a cut frame blend two shots.
- **Look-at targets:** never read the live `cin.camera`; use fixed points.
- **The ghosts' render volume margin** is 0.22 m (`heroes/sh-trails.ts`): cameras closer than that to a ghost see inside it.
- **No credits inside the film** (CLAUDE.md directive 5), and no downloaded models.
