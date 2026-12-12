# Edit map · No. 08 "Point a Stick" (video id `stick-3d`)

Storyboard: `docs/storyboard-08.md` · brief: `docs/book/08-point-a-stick.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/ps-*.ts` · live progress: `docs/progress/08-point-a-stick.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–23.6 | intro | A | `sections/intro.ts` |
| 23.6–43.9 | v1 | A | `sections/v1.ts` |
| 43.9–66.2 | pre | B | `sections/pre.ts` |
| 66.2–91.5 | ch1 | B | `sections/ch1.ts` |
| 91.5–112.7 | v2a | C | `sections/v2a.ts` |
| 112.7–134.5 | v2b | C | `sections/v2b.ts` |
| 134.5–157.5 | ch2 | D | `sections/ch2.ts` |
| 157.5–181.3 | br1 | E | `sections/br1.ts` |
| 181.3–206.8 | br2 | E | `sections/br2.ts` |
| 206.8–229.0 | final | D | `sections/final.ts` |
| 229.0–242 | outro | D | `sections/outro.ts` |

## A · INTRO + V1 (builder A)

Files: `sections/intro.ts`, `sections/v1.ts` (the shots; every tweakable constant is named at the top of each, with a comment). Supporting files:
- `sections/intro-time.ts`: every word time for both sections (`introTimes`, `v1Times`), keyed by line text and then word text, with fallbacks from the aligned take.
- `sections/intro-hud.ts`: `caption()` (big display title + serif sub on a tracked point, paper or lattice style), `tagAt/tag()` (small chips), `readout()` (a centred stamp or chip).
- `sections/intro-fire.ts`: the flint-strike sparks.
- `sections/v1-tally.ts`: the skeptic's tally board (the amate board on stakes, its glyph cards, the two counts and the verdict).

Words are in `copy.ts`: `INTRO` and `V1` (one comment per shot). Cast names come from `SHARED.cast` (YOU). The ship is builder B's (`heroes/ps-ship.ts`); the measuring rule is B's `dimensionLine` in `heroes/ps-lattice.ts`. Shots are chosen by frame time (`shotAt` in each file).

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| 0 → "Fifteen" −0.35 | I1 FIRE | black, conch, waves: a macro on the cold painted brazier; three flint strikes throw sparks into the coals (the take's snare hits), the coals glow; on the drum the fire catches and the LIT CIRCLE opens on the warriors while the camera pulls back to the wide (it creeps from 2.26 s, before the first flint strike: `PULL_LEAD` 4.0, sweep 7: 9:16 peak 39.6 -> 24.9 px/frame with no kink as it leaves the macro, 16:9 28.6 -> 18.0; the first strike is still in the macro, the third at the bowl's rim with the warriors coming into view, the catch as the circle opens on them) | intro.ts, intro-fire.ts | — | `FLINT`, `CATCH`, `CIRCLE_OPEN`, `PULL_LEAD`, `PULL_SHAPE`, `I1_MACRO`, `I1_WIDE`, `I1_AP` (the macro's shallow aperture: the line behind the bowl soft until the pull-back racks to it), `MOON_DARK`, `FILL_DARK` |
| "Fifteen-nineteen." 8.02 | I2 DATE | the 1 Reed year card springs up out of the sand on the sea side of the fire and inks itself | intro.ts | — | `REED_AT`, `REED_YAW`, `REED_LEAD`, `REED_INK`, `I2_CAM` |
| "The coast of Mexico." 9.72 | I3 MAP | the codex map strip on two stakes inks itself left to right: the lake city, hills, a footprint trail, the Gulf coast; the camera tracks it, then rises over its coast end to the real shore | intro.ts | — | `BANNER_AT`, `BANNER_YAW`, `BANNER_Y`, `STAKE_H`, `I3_TRACK`, `I3_UP`, `MAP_LEAD`, `MAP_TAIL` |
| "You're an Aztec warrior." 12.76 | I4 YOU | a push past the flame and the lookout (speaking: turquoise scroll) to the warrior in the middle of the line | intro.ts | — | `I4_CAM`, `I4_TGT`, `LOOKOUT_AT`, `LINE_KINDS`, `LINE_FACE`, `LINE_LEAN`, `LINE_YAW` |
| "And out on the water…" 15.80 | I5 HORIZON | over the warriors' heads to the horizon; focus racks from YOU to infinity; the lattice ship draws itself (construction first) from "water"; its far construction (sea grid, long rays) fades while the hull completes, so the finished galleon stands clean (`FAR_FADE`), the hull's own construction eases to `SHIP_CONS.after` | intro.ts | — | `I5_CAM`, `I5_TGT`, `RACK`, `SHIP_AT`, `SHIP_HEADING`, `SHIP_LEAD`, `SHIP_TAIL`, `SHIP_DRAW_WIDTH`, `FAR_FADE`, `SHIP_CONS` |
| "Bigger than any boat…" 18.52 → 23.98 | I6 SHIP | the galleon completes, its light on the paper waves; the lens narrows; caption A SPANISH SHIP · from across the ocean | intro.ts | `INTRO.ship` | `I5_CAM.fov` (3 values) |
| "It's bigger than a war canoe" 24.10 | S1 CANOE | long lens on the ship broadside; a codex war canoe (14 m, paddlers) springs up in front of the hull, stern to stern; the lattice measuring rule draws on "canoe". The ship's lines dim so the paint reads | v1.ts | — | `SHIP_AT`, `SHIP_HEADING`, `COMPARE_Z`, `COMPARE_Y`, `COMPARE_LIFT`, `COMPARE_GLOW`, `RULE_Y`, `RULE_STEP`, `RULE_TICK`, `S1_CAM`, `S1_AIM`, `CANOE_LEAD`, `RULE_DRAW` |
| "bigger than a temple wall" 26.30 | S2 TEMPLE | the canoe sinks back; a temple platform (20 m) rises in its place: the hull is longer, only the masts rise above it | v1.ts | — | `TEMPLE_LEAD`, `TEMPLE_SCALE`, `S2_FOV` |
| "Bigger than a fleet of ours" 29.32 | S3 FLEET | five everyday canoes (4.6 m, life-size paddlers) spring up end to end along the rule, one per word: together still shorter than the hull | v1.ts | — | `FLEET_STEP`, `FLEET_WORDS`, `FLEET_EXTRA` |
| "how'd they build it at all?" 31.30 | S4 BUILD | down to the water by the bow; the ship's construction lines flare, its sea grid and perspective rays rising with them (only here: the rest of v1 shows the ship without them) | v1.ts | — | `S4_CAM`, `S4_AIM`, `S4_GLOW`, `FAR_LEAD` |
| SKEPTIC "Count the warriors…" 33.68 | S5 TALLY | by the fire, his black-and-red scroll unfurling; on the amate tally board five flags pop up on "warriors it could carry"; on "we have more upon the sand" two feathers and ten flags (the camera widens to the warriors on the sand). Captions THEIR WARRIORS = 100, OUR WARRIORS = 1,000; then the stamp THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN | v1.ts, v1-tally.ts | `V1.tally` | `SKEPTIC_AT`, `LOOKOUT_AT`, `BOARD_AT`, `BOARD_YAW`, `S5_CAM`, `S5_P_CLEAR` (9:16: the warrior behind his mouth steps aside), `TALLY` (layout, `lead`, `pop`) in v1-tally.ts |
| "Sharpen your obsidian" 39.68 | S6 BLADE | the skeptic holds his macuahuitl out before the fire; a sharp glint travels along the obsidian blades. 9:16 (mv-sweep-3): further back and barely sliding, so his face and hands stay at the left and the whole blade is in frame (he slid out by 40.8 and the blade floated alone) | v1.ts | — | `S6_POSE`, `S6_CAM` (`off`, `fov`, the slide `from`/`to`, per aspect), `GLINT` |
| "we will meet them where they land" 41.94 → 44.08 | S7 LAND | low at the waterline: he plants his shield in the wet sand (it lands on "land"), inside the circle's rim; the ship glows on the sea beyond | v1.ts | — | `S7_SKEPTIC`, `S7_SHIELD`, `S7_CAM`, `S7_FOV` |

Read-along: `lyrics()` at the bottom of each file spreads `VOICES` (look.ts) and sets `place` per shot (intro: high over the horizon in I5–I6 and over the map in I3; v1: low). Shutter and samples per shot: `shutter` / `samples` in each file.

### Shared hero: THE SHORE (`heroes/ps-shore.ts`, owner A)

Metres, y up. The brazier stands at the origin (`SHORE.fire`), the flame's heart at `SHORE.flameY` 0.95. The sea lies toward −z (`SHORE.seaDir`); the waterline is at z ≈ `SHORE.waterZ` −5.4, inside the default lit circle (`SHORE.radius` 6.5). Sand x ±220, z −14…+160; painted sea floor to z −1600; sky dome r 1800 (it raises `cin.camera.far` to 2600).

```ts
const W = new PsShore(cin, { shadows?: true, rows?: 26, sparks?: 90 });
ctx.group.add(W.group);
// every sub-frame, AFTER cin.shot():
W.update(cin, { t, fire: 0..1, radius: 6.5, intensity: 1, flicker: 1, gutter: 0..1, sparks: 1, smoke: 1,
                moon: 1, fill: 1, sky: 1, stars: 1, sea: 1, glade: 1, ship: ship.lightInfo(), shadows: true });
W.fire / W.moonLight / W.hemi; W.flameHeart(); W.flameTop(); W.waterZ(x)
SHORE.slots: line[7], you, lookout, skeptic, shield, water, card, cardL, seat, edgeL, edgeR
SHORE.cams: wide, fireClose, horizon, high      shoreCam(cin, name)      gradeShore(cin, { exposure, warm, vignette, bloom, grain })
```
Every material is a MeshStandardMaterial, so any light (the ship's) falls on the sand and waves. `fire: 0` is out (no flame, no light, cold coals). Paper (sand, codex cards) has a soft knee on the firelight, so it saturates instead of glowing. Stars fade to the sky's average as they defocus; the sand's fibres fade to its average tone from far away.

### Shared hero: THE CODEX PEOPLE AND GLYPHS (`heroes/ps-codex.ts`, owner A)

Drawings in centimetres, y up, origin at the feet; figures face +x (`face: -1` mirrors). Every piece is painted on canvas into an atlas (paint + ink with each stroke's draw order + obsidian gloss), traced and extruded into card.

```ts
await codexReady();
const fig = new CodexFigure(cin, 'lookout' | 'skeptic' | 'you' | 'w1' | 'w2' | 'w3' | 'w4' | 'w5');
fig.pose({ t, pos, yaw, face, scale, lean, head, arm: [sh, el], backArm: [sh, el], stride, lift, leap,
           seat, sharpen, kneel, hold: 'none'|'conch'|'brush'|'stick'|'whetstone', propGrip, grip,
           armTo, backArmTo, armToWorld, backArmToWorld, bend, shieldPlant, shieldAt,
           unInk: 0..1, tipDir, draw: 0..1, glint, glintAt, lift2, show });
fig.speak(t0, t1, { kind: 'say' | 'laugh' | 'whisper', words: [t0s], size });   // the codex speech scroll
fig.world(part, x, y); fig.mouthWorld(); fig.headWorld(); fig.handWorld('front'|'back'); fig.bladeWorld(u); fig.shieldWorld(); fig.propTipWorld()
FIGURE_POSES: idle, ready, point, cheer, scan, plant, leap, dodge
// cards (same ink: draw / unInk)
reedCard, glyphCard(cin, 'dot'|'flag'|'feather'), numeralRow, footprintCard, mapStrip, sheetCard (layers 'pointer', 'fallen'),
canoeCard(cin, { paddlers, length }), templeCard, shieldCard;   new CodexCard(cin, { box, anchor, res, paint(pen), layers })
card.set({ pos, yaw, tilt, roll, scale, draw, unInk, lift2, show }); card.world(x, y); card.layer(i)
```
`unInk`: 0–0.58 the strokes rewind (last drawn first), 0.3–0.75 the colour drains to blank paper, 0.75–1 the blank card tips back into the sand. `seat: 1` (skeptic) lays the blade across his knees with a whetstone in his near hand; `sharpen` runs it hilt → tip and the glint follows. `seat: 1, knap: [strike times]` (skeptic) knaps instead (`heroes/ps-knap.ts`): the core, its pad, the hammerstone, the flakes and the macuahuitl laid by are parts of his atlas. Speech scroll colours come from the figure (lookout turquoise, skeptic obsidian with a red edge and a paper margin, warriors maize).

### The talking (heroes/ps-talk.ts, the polish pass of 2026-10-23)

The singers' faces follow their own aligned words. Every codex head is cut like a puppet's: the upper face and a hinged jaw (`JAW_HINGE`, in front of the ear) with an eyelid; under the jaw the upper piece is painted as the cheek, the upper teeth and the dark inside of the mouth, so the opening never shows the night.
```ts
fig.listen(voiceWords(ctx.clock, 'lookout'));   // sections/talk.ts: the lookout sings `lead`/`spoken`, the skeptic `duet`
fig.pose({ …, talk?: 0..1 (1), mouth?: scale (1), blinks?: [extra blink times] })
```
- The jaw opens just ahead of each syllable's vowel (a, o wide; e middling; i, u small), holds on a held note and closes between syllables and words; a whisper opens it half; a `'laugh'` speech adds ha-ha breaths after its words.
- The head nods a little on each word (content words more) and lifts through each phrase; the chest inhales before a phrase; the near hand beats on the stressed words (not while it holds a world point); the eyes blink at irregular intervals.
- The speech scroll (volute) starts in front of the lips (`SCROLL.gap`), unfurls over the first word, swells a little with the voice and, when the line ends, lets go of the mouth and drifts off (`SCROLL` in ps-codex.ts). Two per figure, so a new line's scroll can unfurl while the last one leaves.
- Tweakables: `TALK` in ps-talk.ts (`jawOpen`, `nod`, `nodLead`/`nodRise`, `lift`, `beatLead`/`beatRise`, `beatArm`, `breath`, the blinks).
- **Every gesture keyed to a word uses `accent(x, rise)`** (ps-talk.ts): it starts with no speed `lead` s before the word, peaks `rise` s later and settles. Never `hit()` on a head or an arm: it starts at full and the part jumps in one frame (round 3, mv-08e: the nods and beats were `u e^(1-u)` kicks that started at full speed, a twitch on every word's first frame; the head's peak speed went 13.6 -> ~6 mrad a frame). To check a talker without rendering: print `VoiceTrack.head()` per frame (the per-frame change should never jump on a word's first frame).
- S5's counting arm (the shield arm): `S5_ARM` in v1.ts (it rises to the board as the first flag pops, then dips `tap` rad on each flag's pop from `tallyTimes()` in v1-tally.ts, relaxes after "sister"); the chin lifts: `S5_SISTER_LIFT`, S7's `S7_LAND_LIFT`.
- The skeptic's laugh ("A stick!", pre P9 → ch1 S0): `laughAt()` in `sections/laugh.ts` (`LAUGH`: breaths a second, decay, the head tipping back, the stick's waggle), one laugh across the cut.

### Recipes (A)

- **Change a caption** (A SPANISH SHIP, the tally): `copy.ts` `INTRO` / `V1`. Captions are drawn each frame (no reload needed).
- **Move a hit**: the named lead constant in the shot table (e.g. `REED_LEAD`, `CANOE_LEAD`, `TEMPLE_LEAD`, `TALLY.lead`), positive = earlier. The fire's catch is `CATCH` (a drum onset, no word).
- **Make the fire bigger or smaller in a shot**: pass `radius` / `intensity` / `gutter` to `W.update()`; the intro's opening is `CIRCLE_OPEN`.
- **Change the honest scale**: the rule measures the ship's own stern-to-stem length; the canoe is `canoeCard(cin)` (14 m), the fleet's canoes `FLEET_STEP` (4.6 m) each, the temple `TEMPLE_SCALE` (× 18 m). Keep the copy lengths in step.
- **Change the tally numbers**: the glyph counts are in `v1-tally.ts` (`row1` = 5 flags, `row2` = 2 feathers + 10 flags) and the words in `V1.tally`.
- **Edit a codex drawing**: the figure painters are `figureParts()` / `drawHead()` / `drawShield()` / `drawMacuahuitl()` in `ps-codex.ts`; card painters are the `*Card` factories. Canvas art is built at setup (reload to see it).
- **Re-render**: `npx tsx render/frames.ts --video stick-3d --at 8.3,13.3,19.5,25,30.5,37,42.5 --out /tmp/a` (add `--w 1080 --h 1920` for 9:16).

## B · PRE + CH1 (builder B)

Files: `sections/pre.ts` and `sections/ch1.ts` (the shots; every tweakable constant is named at the top). Supporting files:
- `sections/pre-time.ts` and `sections/ch1-time.ts`: every word time for both sections, keyed by line text and then word text.
- `sections/pre-set.ts`: where the two speakers stand, the ship's place and glow in these sections, `MOCK_CAM` (the laugh set-up shared by pre's last shot and ch1's first), and `turnTo()`, which turns a paper cut-out to the camera and picks which way its profile looks.
- `sections/pre-diagram.ts`: the lookout's codex strip, with its ink layers and the lattice rule around the empty cell.

Words are in `copy.ts`: `PRE` (the strip's labels) and `B_STICK` (the chorus question's default words). The world (shore, fire, figures, the sheet with its two drawings, the driftwood stick) is builder A's (`heroes/ps-shore.ts`, `heroes/ps-codex.ts`). The ship, the stick and the cards are B's shared heroes (below). Shots are chosen by the sub-frame's time, and each shot cuts `CUT_LEAD` (0.1 s) before its first word.

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| pre 44.08 → "Tell" | P1 STRIP | The shot opens on THE LOOKOUT singing, with her turquoise scroll. She kneels behind her codex screenfold (6.6 m of amate on the sand) and inks it in the codex idiom: the contours draw on, then each glyph's flat colour floods in.<br>• CANOE on "boats"<br>• → SHIP on "bigger"<br>• BOW on "weapons"<br>• On "could be too", the bow's bold arrow runs the whole strip and off its end into the dark past the tightened circle; the strip framing pans slowly after it (9:16; 16:9 holds and the arrow runs out of the right edge), and on "What" a cut to the empty codex frame standing there in the dark (no whip).<br>• Its big "?" inks on "can't".<br>• On "picture" the frame's border is ruled in lattice light (rays into the dark, ticks), with a faint cold light on it.<br>The rule is hidden after this shot. | pre.ts, pre-diagram.ts | `PRE.diagram` | `STRIP_AT`, `STRIP_LOOKOUT` (and `_P` for 9:16), `FRAME_AT`, `FRAME_POSTS` (sweep 7: the empty frame hangs on two posts planted in the sand behind its side borders, its foot `hang` m off the sand; it stood balanced on its edge on nothing), `CELL_KEY` (sweep 7: a cold moon key from up and right of the lens, on from the cut on "What" to the cut to P3, lays a pool of light on the sand round the frame and casts its shadow; it was a flat card in a black void), `INK`, `HAND_DRAWS` (the glyphs her brush draws: canoe and bow), `REACH_IN` / `REACH_OUT` (her hand eases onto a glyph 0.3 s before it inks and off 0.35 s after, through the codex figure's `armMix`; it used to snap between the pen and pointing in one frame, 45.73, 47.73, 48.27), `MARK_DUR`, `FRAME_LIFT`, `OPEN_HOLD_LEAD`, `P1_SETTLE` (the open → panels move: 4.4 s from the cut, settling into the pan after "weapons", both aspects since sweep 7's twelfth pass; 16:9 was ~3.15 s landing on "then", 24.4 px/frame -> 18.3), `P1_ORBIT` (both aspects rise on an orbit about a look point gliding from her to the strip, `orbitRise`: the view turns evenly and the distance grows geometrically; the straight lerp pulled back hardest mid-rise), `P1_PAN_TRUCK` (how much of the arrow pan the camera travels: 9:16 trucks, no turn), `P1_LYRIC`, `P1_LYRIC_W`, `P1_LYRIC_X`, `P1_LYRIC_SCALE` (16:9 read-along: the strip's line in two balanced rows in the top band, in the gap between her headdress and the skeptic's shield; the cell's above the frame with the same width, x and scale, so nothing moves at the cut on "What"; sweep 7: it was one row that crossed the top of her head), `RULE_LEAD`, `RULE_DUR`, `RADIUS.tight` (the circle tightens by "could", so the strip's end is dark), `P1_CAM` (open / panels / cell / push, per aspect; sweep 7: 16:9's panels framing is wider and a little higher, so her headdress stays in the frame and the read-along's top band is the sea, not her arm), `P1_CUT_LEAD`, `P1_PAN` (per aspect: 9:16 0.8; 16:9 0 since sweep 7's thirteenth pass, the panels framing holds and the arrow runs out of the right edge, so the skeptic's shield stays clear of the read-along), `P1_PAN_LEAD` (the pan after the arrow starts on "weapons", a slow drift; it was the film's fastest move); glyph art and labels: `GLYPH`, `STRIP` (pre-diagram) |
| "Tell" → "Then" (skeptic) | P3 DUO | the two across the fire, the circle tightening; she points at him. In 9:16 the shot is over his shoulder to her. | pre.ts | — | `P3_CAM`, `RADIUS` |
| "Then" → "Every" | P4 SLAM | THE SKEPTIC (his shield driven into the sand at his back on P3's "do", `SHIELD_DOWN`) holds a blank amate sheet by its top edge in his near fist (`hold: 'fist'`), the sheet hanging out toward her clear of his face; he raises it at her on "spell" and drives it down onto the sand on "out", the fist with it (one soft camera dip); 16:9's `P4_CAM` and `P5_CAM` frame his head while he sings | pre.ts | — | `P4_CAM`, `SLAM_DIP`, `SHEET_SCALE`, `HELD_SCALE`, `P4_GRIP` {low, high, slam} (drawing cm), `GRIP_ALONG`, `GRIP_DROP`, `SLAM_FALL`, `SHIELD_DOWN`, `PLACES.sheet` (pre-set) |
| "Every" → "Show" | P5 DETAIL | from the sea side, the fire beyond: he's down on one knee at the sheet's edge (`P5_STEP` nearer it) and jabs his near fist down at it on "Ev-", "de-", "-tail"; the moon at the camera's back keys his front (`P5_MOON`) | pre.ts | — | `P5_CAM`, `P5_JAB`, `P5_KNEEL`, `P5_STEP`, `P5_MOON` |
| "Show" → "Maybe" | P6 SHOW | arms flung out, daring her, the ship behind him | pre.ts | — | `P6_CAM` |
| "Maybe" → "And" | P7 DRAW | from above: she kneels at the sheet's near-left corner and bows over it, painting (A's `hold: 'brush'`, `kneel`, `propTipToWorld`: the brush's POINT is put on the paper, found on her card's plane along the camera ray so the touch is true on screen), the skeptic's legs and shield looming at the right. A's codex drawing of a warrior holding a long level stick draws on ("point" → "you") under the brush point; it flicks out along the stick and lifts as the ruled line runs on | pre.ts | — | `DRAW_AT`, `BRUSH_LEAN`, `BRUSH_TILT`, `BRUSH_FIGURE_END`, `BRUSH_FLICK_X`, `BRUSH_LIFT`, `BRUSH_HOP`, `P7_CAM` |
| "And" → "A" | P8 FALL | whispered: closer and quieter, the fire lower, a whisper scroll. The figure lying down inks itself ("fall" → "dead") while she sits back | pre.ts | — | `P8_CAM`, `RADIUS.whisper`, `WHISPER_FIRE` |
| "A" → pre end 66.23 | P9 LAUGH | "A stick!": he raises the driftwood stick (a performed move) and laughs from "stick": ha-ha breaths dying away, the head tipping back, the mouth open on each, the stick waggling a beat behind; a jagged laugh scroll | pre.ts, laugh.ts | — | `MOCK_CAM` (pre-set), `LAUGH` (laugh.ts) |
| ch1 66.23 → "stick" | S0 MOCK | the same set-up continues, the same laugh carried across the cut | ch1.ts, laugh.ts | — | `MOCK_CAM`, `LAUGH_FB` |
| "stick" 66.98 → "(and" | S1 FIRST | HARD CUT WIDE. One ruled line runs from a ship gunport to the warrior at the circle's edge and flashes on arrival | ch1.ts | — | `S1_LEAD`, `S1_CAM`, `LINE_TRAVEL`, `W_AT`, `SHIP_AT` (pre-set) |
| "(and" → "Point" | S1b | "(and you fall)": closer on him. He holds full ink with the line touching him, then his contours un-draw stroke by stroke, the colour drains, and the blank tips into the sand, falling with weight over its last `TIP_DUR` s and landing in shot (sweep 7: it tipped in 0.27 s into a smear), the shot's shutter `TIP_SHUTTER` | ch1.ts | — | `S1B_CAM`, `UNINK_END_LEAD`, `TIP_DUR`, `TIP_SHUTTER`, `unInkTip()` |
| "Point" → "You" | S2 SECOND | along the shore: a second line drops from the inland dark (high left) onto another warrior; "(and you're gone)" (the same topple as S1b: `TIP_DUR`, `TIP_SHUTTER`) | ch1.ts | — | `S2_CAM`, `S2_CREEP` (eased rest to rest), `S2_FROM`, `W_AT_S2`, `TIP_DUR` |
| "You" → "How" | S3 THE GAME | the skeptic at the waterline, blade raised at the ship (sea frame right). Behind him, lines rule themselves silently out of the inland dark and three warriors go blank, one on each of "know", "allowed" and "know". Rack focus on "allowed". On "game" a lattice game board rules itself across the sand under everyone's feet | ch1.ts | — | `S3_CAM`, `S3_PLACES`, `BOARD_GLOW`, `buildBoard()` (cells, extent) |
| "How" (quick) → "You" | S4 ALLOWED | the cards stand up word by word on the quick line, then each word is struck as it's sung on the held line ("How" 77.60, "was", "that", "allowed"). In 9:16 the cards stack in two rows. The read-along goes quiet at the bottom | ch1.ts | `B_STICK.allowed` | `CARDS` (row, sizes, cameras), `CARD_RISE_LEAD` |
| "You" → "How" (last) | S5 DODGE | a warrior leaps on "dodge"; the line meets him in the air on "what" and holds while his ink drains, retracts into him, and he falls blank by "understand" | ch1.ts | — | `LEAPER_AT`, `LEAP_HEIGHT`, `S5_FROM`, `S5_LINE_OUT`, `S5_LINE_FADE` |
| "How" (last) → 91.40 | S6 SHRINK | crane up: the circle shrinks and the fire gutters (`gutter`), blanks lying on the sand where they fell, across the view so they read as fallen from above (`S6_FALL`, each one's direction; sweep 7: tipped away from the crane they read as grey figures standing), the skeptic still facing the ship | ch1.ts | — | `S6`, `S6_FALL` |

Read-along: placement per shot in `LYRIC` (landscape and portrait fractions). Backing answers are scaled by `BACKING_SCALE` (ch1). Per-shot exposure is in `EXPOSURE`. Both sections spread `VOICES` (look.ts).

### Shared hero: THE LATTICE SHIP (`heroes/ps-ship.ts`, owner B)

Metres at scale 1. The bow points along +x, the waterline is at y = 0, the hull is 24 m long and the mainmast reaches 26 m. `SHIP.length` 31 / `SHIP.height` 29.

```ts
const ship = new LatticeShip(cin, { width?: 1.6, intensity?: 2.4, defocus?: 0.4 });
group.add(ship.group);
ship.update(t, { draw: 0..1, glow: 1, toMind: 0..1, pos, scale: 1, heading: 0, bob: 1, construction?: 0..1, farConstruction?: 0..1, light: 1, detail: 1, width? });
ship.drawGlow(cin, amount);                // in hud(): the latticeCore halo into cin.glow
ship.anchor('bow'|'stem'|'stern'|'centre'|'mainTop'|'foreTop'|'mizzenTop'|'brain') / ship.anchor('gunport', 0..9)
ship.light (PointLight, already in the group) · ship.lightInfo() → { pos, color, intensity } (pass to PsShore.update as `ship`)
```

- `draw` draws stroke by stroke: construction first, then keel and hull, masts, sails, rigging, gunports.
- `construction` is the construction lines' visibility; `farConstruction` (default 1) is the share of it given to the
  far construction, the sea grid and the long perspective rays that run up to 90 m past the hull (they draw and fold
  with the rest, as kind `FAR` in ps-ship.ts). 0 leaves only the hull's own dimension lines, lofting arcs and mast
  crosses. Sweep 7: the rays read as stray wires across the sky once the ship was built, so the intro fades them as
  the hull completes (`FAR_FADE`), v1 shows them only in S4's flare (`FAR_LEAD`), and br1's fold keeps them at 0
  (`FOLD_CONS.far`); pre and ch1 (construction 0.18) and the mind (final, br2, outro) keep the default.
- `toMind` folds every line into a lattice brain of the same line count, drawn as an anatomist's engraving in light
  (sweep 7; it was 8 nested side profiles and 8 slices, which read as a wire tangle with stripes):
  - the hull's battens become the outline, the midline, the lateral and central fissures and half the sulci (the
    labyrinth of grooves between the gyri) on each hemisphere's side;
  - the rigging becomes the other half of the side's sulci, plus the three axons between the cells;
  - the sails become the sulci on the crown and underside, and the cerebellum's folia (the fine detail: the rest);
  - the masts and yards become neurons and the brain stem.
  - It reads as a solid: lines on the brain's far side dim, the near face sits a little under its rim, and beads of
    light ("thoughts") run slowly along the folds. Knobs: `MIND_LOOK` {shade, pulse} and `BRAIN_DRAW` {sulci (false =
    the old profiles), wave (the gyri's spacing), warp} in ps-ship.ts; `PULSE` {speed, width, gain} and `MIND_SMALL` {px, dim} (small on screen, the sulci, the cells' dendrites and the
    axons step back to a faint texture so the outline and the fissures carry the shape) in ps-lattice.ts;
    `ship.update({ mindShade, pulse })` overrides per shot.
- The brain sits at `SHIP.brainCentre` (local (0, 12.5, 0)), about 23 m long.
- `detail` is the level of detail: when the ship is small on screen, fine lines fade and far lines thin and dim, so it never blooms into a blob. 2 keeps more lines; it rises automatically with `toMind`.
- The line primitive is `heroes/ps-lattice.ts` (`SegBuilder`, `LatticeLines`, `dimensionLine`). It draws constant-pixel-width ribbons with an energy-conserving defocus, per-kind draw windows, visibility and width, a morph, and a level of detail.

### Shared hero: THE STICK + HOW WAS THAT ALLOWED? (`heroes/ps-stick.ts`, owner B)

```ts
const spec: StickSpec = { from, to, t0, speed? | dur? (0.32), hold? (1.2), fade? (0.45), exit?: 'retract'|'fade', glow?, ticks? (len/28), width? (1.5), flash? };
stickArrival(spec)                          // when it reaches `to` (start unInk from it)
arriveAt({ from, to, at: wordT0, dur })     // a spec that ARRIVES on a word
const sticks = new StickSet(cin, 32);       // many lines, 2 draw calls
sticks.update(t, specs);                    // per sub-frame → [{ arrive, progress, head, live }]
sticks.drawGlow(cin, t, specs);             // in hud()

const q = new AllowedCards(cin, { words?, lit? }); await q.ready; group.add(q.group);
q.update(t, { hits: [4 word t0s], shows?: [rise times], show?, hide?, layout: { centre, size, yaw, pose: 'stand'|'lie', lean, gap, stack, at? },
              from?: Vector3 | Vector3[], travel? (0.22), glow?, surface: 'sand'|'board'|'none' });
q.drawGlow(cin, t); q.cardCentre(i); q.cardTop(i);
```

Each card is amate with a cochineal border, step-frets and corner dots, and its word set in ink. A struck card recoils, its word redraws in ruled lattice light, and a ruled underline with ticks stays under it.

A line lives `hold` s after it arrives, then retracts into its target over `fade` s and is gone (sweep 7: `stickState` didn't clamp the exit, so a retracted line grew back out of its target and on past its start as a long ray for as long as its spec stayed listed: rays across ch2 D's cards and E's board through the black pieces, the strikes standing in ch1's and the final's skies, a line on ch2 F's empty square). To keep a line on screen longer, raise its `hold`.

### Recipes

- **Move a hit**: change its lead constant at the top of the section, e.g. `CARD_RISE_LEAD`, `INK` (lead and duration per strip layer), `RULE_LEAD`, `LINE_TRAVEL`, or `UNINK_END_LEAD`. Every hit keys to a word from `*-time.ts`, so a re-timed take moves them all.
- **Change the strip's labels or the question's words**: `copy.ts` `PRE.diagram` and `B_STICK.allowed`. Both are drawn into canvases at setup, so reload the page.
- **Reframe a shot**: its `*_CAM` constant has `[pos, look]` per aspect (`land` / `port`), in metres in A's shore space (fire at the origin, sea toward −z, waterline z ≈ −5.4).
- **The ship too bright or too faint here**: `SHIP_GLOW` and `SHIP_LIGHT` in `pre-set.ts`.
- **Where a struck warrior stands**: `W_AT` (and `W_AT_S2`, `S3_PLACES`) in ch1.ts. The figure cards turn to each shot's camera automatically (`turnTo`).
- **Re-render**:
  - 16:9: `npx tsx render/frames.ts --video stick-3d --at 45,48,51,53,55.5,57,59,61.2,63.8,65.6,67.1,68.3,70.8,73,75.5,76.7,79.3,82.4,84.5,87.4,90 --out /tmp/ps-b --sheet`
  - 9:16: the same with `--w 1080 --h 1920`.

## C · V2A + V2B (builder C)

Files: `sections/v2a.ts` (+ `v2a-time.ts`: the word times and the shared `findLine`/`wordT` helpers), `sections/v2b.ts` (+ `v2b-time.ts` word times, `v2b-hud.ts` the readout chips used by both sections, the W beat paints builder D's board, `final-board.ts`, over the real shore). Shared heroes: `heroes/ps-forge.ts` (the forge, used only by v2a/v2b) and `heroes/ps-boards.ts` (THE FOUR BOARDS, reused by builder D in ch2; also exports `woodcutMaterial`, which the forge uses). The last beat of v2b uses builder A's `heroes/ps-shore.ts`; the blueprint and the rip use builder B's `heroes/ps-lattice.ts`. Words: `copy.ts` C block (`V2A`, `V2B`, `BOARDS`). Every hit is keyed to a sung word by its text through `v2a-time.ts` / `v2b-time.ts` (fallback seconds there are only used if the aligner loses a word).

### Shot table
| time (s) | shot | what's on screen | file | copy group | constants |
|---|---|---|---|---|---|
| 91.4 → "blueprints" | v2a A FORGE | black; the hearth flares; a woodcut forge (carved timber wall, stone hearth, anvil, bench, the blacksmith in cut paper); the banderole A THOUSAND YEARS AGO; on "fridge" a lattice-blue rip tears open in the dark; a glowing rolled blueprint tumbles out of it on "back" and lands on the anvil | `v2a.ts` A, `ps-forge.ts` (Rip, Blueprint) | V2A.title | HEARTH_UP, TITLE_IN/OUT, RIP_LEAD, RIP_OPEN, DROP_LEAD, CAM.A0/A1 |
| "blueprints" → "Blacksmith" | v2a B BLUEPRINT | top-down on the anvil: the sheet unrolls and draws itself in ruled lattice light (the machine in elevation, six numbered parts, ticks, an empty title block); on "forge" NO INSTRUCTIONS INCLUDED rings the empty title block | `v2a.ts` B, `ps-forge.ts` buildBlueprint | V2A.noInstructions | UNROLL, DRAW_DUR, CAM.B, BP_SCALE (forge) |
| "Blacksmith" → "and" | v2a C HAMMER | he hammers at the anvil (IK arm), sparks on each blow; on each blow a part pops onto the bench (cylinder, piston, coil, trough, valve, nozzle); the blueprint now pinned on the wall | `v2a.ts` C | — | BLOW1_LAG, BLOW5_LAG, BLOW6_LAG, RAISE, CAM.C, `hitsOf()` |
| "and" → "Squeeze" | v2a D WHAT FOR | he steps back and scratches his head; a cut-paper ? curls above him on "what" | `v2a.ts` D | — | Q_LEAD, CAM.D |
| "Squeeze" → "Built" | v2a E CUTAWAY | the front of the cylinder and trough lift off: the piston squeezes the air (atoms pack and glow), the thermometer rises, SQUEEZE → HOT; a cut on "and" (cool): water runs past the coil carrying the heat off, WATER CARRIES THE HEAT AWAY; a cut on "let it out": the valve wheel turns; a cut on "and it runs": the wide, the air rushing out as pale vapour, the thermometer plunges; "runs cold": the insert on ice ferns spreading over the valve, nozzle and trough, RELEASE → COLD. Each framing holds with a slow push (no quick pans) | `v2a.ts` E, `ps-forge.ts` Device | V2A.tags, V2A.thermo | CUT_LEAD, PRESS_DUR, FROST_R, INSERT_LEAD, INSERT_TAG (l/p), CAM.E1–E5, E_CUT_LEAD, E_PUSH |
| "Built" → "and" | v2a F HANDS | his hand on the frosted pump handle, frost creeping over his fingers | `v2a.ts` F | — | CAM.F |
| "and" → end | v2a G MISSING RULE | the torn-out page, just outside the hearth light, lit cold: THE MISSING RULE · squeeze a gas → it heats · let it expand → it cools; he stands at his anvil, his back to it; THE LAW HE NEVER LEARNED | `v2a.ts` G, `ps-forge.ts` card, `sections/v2-pull.ts` | V2A.missing, V2A.missingCallout, V2A.rules | CARD_LIGHT, CAM.G (= `L_START` in v2-pull.ts). Sweep 7: G holds, then from "how" (`L_PULL_AFTER`) the pull-back to the whole forge starts here and runs on through the match cut into v2b L, one move on one clock (`forgePull`, `pullClock`); G no longer pushes in 6% and cuts back to the un-pushed framing |
| 112.9 → "Tic" | v2b L LADDER | the same forge, now a diorama on black velvet; pull back to the whole diorama, the rip glows on "mind" (A MIND THAT KNOWS MORE RULES); on "knows more rules than" four pools switch on in a line, one board each with its placard: THE LADDER. Sweep 7: the 16:9 wide sees the line from its side, so the four boards climb the frame from lower left to upper right like rungs (`L_END.l`; it looked straight down the line, the boards in a column with black either side); the pools spill onto the velvet round each board, dust drifts in the beams, and a cool moon skims the velvet behind the line, so the boards not yet lit wait in moonlight (`GALLERY`) | `v2b.ts` L | V2B.mind, V2B.title, BOARDS.rungs | POOL_ON, FORGE_AT, FORGE_SCALE, L_HEARTH, L_END, L_WIDE_IN, L_END_BY; in `sections/v2-pull.ts` (shared with v2a G): L_START, L_MID, L_PULL_AFTER (the pull-back starts this long after v2a's "how"), L_MID_HOLD, L_WIDE_LEAD, `pullBack()`; GALLERY {spill, motes, beamL, beamLP (9:16), beamT, rim, rimP (9:16), velvet, tttL}; in ps-boards: LADDER_RIM (the moon's place, angle, power, tint), MOTES (count, size, drift, gain) |
| "Tic" → "Chess" | v2b T TIC-TAC-TOE | a whole game plays (a draw); from "there's" the whole tree (1 → 3 → 12 → 38 positions, up to symmetry) draws above the board as a fan of tiny paper boards; the outcome rim lights on "whole". The same gallery light as L (the velvet lit round the board, dust in thinner beams). Sweep 7: the haze cone is thin (`GALLERY.beamT` 0.2: before the tree it filled the empty half of the frame), and the 16:9 close aims lower and wider (`CAM.T.l` aim 0.8 m, fov 45; push `T_PUSH`) so the board sits above the read-along and the whole tree with its outcome rim fits under the top edge | `v2b.ts` T | — | TTT_GAME, TTT_STEP, TREE_DUR, CAM.T, T_PUSH, GALLERY.beamT |
| "Chess" → "Hide" | v2b C CHESS | the ink rook lands on your back rank, your king topples on "lose"; the tree runs off the page into the dark: MOVES: UNKNOWN · RESULT: KNOWN; "understand": down to the fallen king, the mate's rule-lines glow in firelight: THE CAGE = THE RULES | `v2b.ts` C | V2B.chessReadout, V2B.cage | ROOK_LAG, CHESS_TREE_DUR, CAM.C, CAM.C2, C2_FROM, C2_LAND (per aspect: 16:9 from "but" to landing on "cage"; 9:16 from "lose" as the king topples to 0.3 s after "cage", just before the cut), `C2_GEO` (per aspect: 9:16 pushes in on `pullBack()` with an even zoom, `fovGeo`; 16:9 keeps the straight lerp), `CAM.C2.p` (its fov 60 = C's: a pure dolly, the end a little wider than the old 52), `CAGE_CHIP` (the chip's square and px lift per aspect, on clear floor off the ink rook) |
| "Hide" → "change" | v2b F FOG | fog rolls over half the board, pieces move inside it: PIECES: HIDDEN | `v2b.ts` F | V2B.fogReadout | FOG_MOVES, CAM.F |
| "change" → "world" | v2b E EDGELESS | the frame dissolves, the squares run on into the dark under a faint moon, the pool shrinks: RULES: UNKNOWN · they were always there, you just never learned them; on "now" a cut (no dive) to high over the one square that lights with a fire, looking down at the match cut's angle | `v2b.ts` E | V2B.edgeReadout | CRANE_PITCH, CRANE_D0, W_LEAD, NOW_CUT_LEAD, CAM.E |
| "world" → end | v2b W THE WORLD | match cut: the same square is now builder A's real beach seen from high above (the fire, tiny codex figures and their long shadows, the paper sea beyond), the board PAINTED on the world in codex ink (final-board.ts `NightBoard`, the final's board: cochineal frame lines with black contours and bar motif, a Maya-blue wash on alternate squares, day-count dots), the lit square's border warmed by the fire; the crane keeps rising: THE BEACH · one lit square | `v2b.ts` W, `final-board.ts` | V2B.beach | WORLD_SQUARE, CRANE_RISE (l/p), W_RISE_END (lands at rest before the cut), SKY_FILL, BOARD_LINES (ink strength), BOARD_DARK (the wash), BOARD_MOON, SEA_Y, SEA_SLOPE, SEA_WATER (the sea half painted as codex water, the paper rows lying flat under it: the shore's `lay`), HIGH_BLOOM, HIGH_HALATION, BEACH_PEOPLE |

Lyrics: both sections spread `VOICES` (the lookout, serif, night) and sit low (`place` 0.89 / 0.86 in v2a, 0.88 / 0.86 in v2b); the night theme's scrim keeps them legible over paper, frost and velvet alike. Readouts (`v2b-hud.ts`) stay 64 px from the edges and clear of the lyric band.

### Facts on screen (all from the brief)
- The fridge cycle is the book's: compress → hotter; tepid water carries away the heat above room temperature; expand → colder than before. Plain air works. No explanation came with the design.
- The tic-tac-toe tree is the real one up to symmetry (1, 3, 12, 38 positions for the first three moves; `tttTree()` in ps-boards computes it). The chess rung's mate is a real back-rank mate (`CHESS_POSITION` is the board you see, before the rook lands).
- "change the rules" is never the opponent rewriting physics: the caption says the rules were always there.

### THE FOUR BOARDS (`heroes/ps-boards.ts`): the API in short (full API in the file header; it only grows)
- `await boardsReady()`. All four: `new Ladder(cin, { ttt, chess, fog, edge })` (rungs at `LADDER.*` on black velvet), or one rung alone: `new ChessRung(cin, { position, moves, topples })`, `new TttRung(cin, { moves: [{ at, t }] })`, `new FogRung(...)`, `new EdgeRung(...)`. Place a rung with `rung.group.position/rotation` (keep `rung.group` unscaled; `rung.board` is already scaled, `RUNG_SCALE` = 0.5 m per square).
- Every sub-frame: `rung.set({ t, sub, light, radius, beam, show, placard, mod, ... })`. TttRung + `tree`, `outcomes`; ChessRung + `tree`, `cage`; FogRung + `fog`, `cover`; EdgeRung + `edge`, `sea`, `beach`, `beachAt`.
- Strike a piece (the stick): `mod: (id, p) => { if (id === 'g8') Object.assign(p, struck(t, tHit, dir)) }` → its ink un-draws stroke by stroke with a lattice hairline, drains to blank paper, then it tips (`STRIKE` timings). Hop a knight: `Object.assign(p, hop('g1', 'f3', u))`. Ids are START squares.
- Lookups: `sq('e4')` (board space, as gh-chess), `rung.sqWorld('e4')`, `rung.pieceWorld(id, 'top'|'head'|'base'|'center')`, `rung.poolCentre()`, `rung.game.squareOf(id, t)`, `rung.game.posOf(id, t)`, `edge.beachWorld()`.
- Also exported: `InkPiece` (any piece on its own), `woodcutMaterial(o)` (the woodcut ink-on-paper look: screen-constant hatch, `uUnInk`, `uFrost*` frost from a point, `frostTexture()` ice ferns), `PoolLight`, `velvetMaterial`, `TreeFan`, `tttTree`, `FogVolume`.

### THE FORGE (`heroes/ps-forge.ts`) in short
- `await forgeReady()`; `const F = new Forge(cin, { hits, room? })` (`room: false` = the diorama without floor/wall, as v2b stands it on the velvet); `F.set(cin, pose)` every sub-frame (after `cin.shot`); `F.smith.pose(...)`, `F.smith.strike/reachF/reachB(target)` (planar IK); `F.anchor(name)` world points; `F.glow(cin)` in hud() for the lattice halo.
- Layout `FORGE` (anvil, bench, hearth, rip, card, sheet, title, pinned); light `KEY_COL`, `KEY_POS`, `KEY_POWER`, `BOUNCE_POWER`; the blueprint size `BP_SCALE`; the cold tag's default place `COLD_TAG_AT`.

### Recipes
- **Change a word**: `copy.ts` C block (`V2A`, `V2B`, `BOARDS`). Everything printed on paper (the banderole, tags, thermometer, rule sheet, missing-rule card, placards, tree cards) is drawn at setup: reload the page.
- **Move a hit**: the named constant in the shot table (e.g. a hammer blow: `BLOW*_LAG`; the frost insert: `INSERT_LEAD`; the pools: `POOL_ON`; the match cut: `W_LEAD`). Hits key to `T.<word>` from the time modules.
- **The frost**: how far and how fast it spreads: `frostR` in `v2a.ts` update (driven by "and", "runs", "cold") and `FROST_R`; its look: the fern texture `frostTexture()` and the frost block in `woodcutMaterial` (ps-boards).
- **The woodcut hatch**: spacing on screen `px` (default 9 px), strength `line` per material, cross-hatching `cross`.
- **The tic-tac-toe close (T) in 16:9**: the board must stay above the read-along and the outcome rim (drawn on "whole") under the top edge: if you move `CAM.T.l` or `T_PUSH.l`, check 118.6 and 122.2 (the rim's top had ~6 px at fov 43 with a 0.03 push). The moon behind the line and the wide's haze have their own 9:16 values (`GALLERY.rimP`, `beamLP`): the high portrait wide sees the moon's pool alone past the line, and the four cones merge into one plume.
- **The ending**: one square's size over the world `WORLD_SQUARE`, the crane `CRANE_PITCH` / `CRANE_D0` / `CRANE_RISE`, the shore's light from above (`S.shore.update(...)` in v2b, `SKY_FILL`).
- **Re-render**: `npx tsx render/frames.ts --video stick-3d --at 92.5,95.5,98,99.3,101,102.8,104,105,107.3,109.9,111.2,114,116.5,119,121.5,123.8,125.5,128.3,129.5,130.9,132.3,133.4 --out /tmp/ps-c --sheet` (add `--w 1080 --h 1920` for 9:16).

## D · CH2 + FINAL + OUTRO (builder D)

Files: `sections/ch2.ts` (chorus 2 on the boards), `sections/final.ts` (the final chorus: the beach, the pull-back, the board of night), `sections/outro.ts` (only waves). Word times: `sections/ch2-time.ts` (the chorus's line + word lookups, `screenSpan()` for when a section is on screen, `FB_CH2`), `sections/final-time.ts` (`FB_FINAL`), `sections/outro-time.ts` (`FB_OUTRO`); every hit is found by the line's text then the word's text, and the `FB_*` seconds are only fallbacks. Helpers: `sections/ch2-hand.ts` (the player's codex hand, an extruded bark-paper cut-out), `sections/final-board.ts` (`NightBoard`: the board PAINTED on the paper world in codex ink (sweep 7; it was a glowing lattice grid): a multiply layer of cochineal frame lines with black contours and the question cards' bar motif, a Maya-blue wash on alternate squares, 1-13 day-count dots per square, lit by the moon and the fire like the paper under it; an additive layer only warms the lit square's border; the look's sizes are `BOARD_INK`; the sand half is painted on the crumpled sand's own geometry (`ground`), the sea half rides over the wave crests; in the final the sea half's squares are also painted as codex water under the ink (`water: true`: pale wavy lines along the shore, each stretch ending in a crest that curls over, foam beads in its wake, on indigo paint; the look's sizes are `BOARD_WATER`), and builder A's paper wave rows lie down flat under that paint as the ink spreads (ps-shore's opt-in `lay`, which only the final passes)), `sections/final-mind.ts` (`MIND`: where the mind hangs, shared by the final and the outro; builder E's br1 copies it). `sections/final-label.ts` (`paperLabel`: the final C's labels as codex paper slips, sweep 7). Words: `copy.ts` `CH2`, `FINAL`, `OUTRO` (+ `SHARED.endCard`). Heroes used (read-only): builder A's `ps-shore.ts` (`PsShore`, `SHORE`, `gradeShore`) and `ps-codex.ts` (`CodexFigure`, `FIGURE_POSES`), builder B's `ps-ship.ts` (`LatticeShip` at `toMind: 1`) and `ps-stick.ts` (`StickSet`, `arriveAt`, `AllowedCards`), builder C's `ps-boards.ts` (`Ladder`, `struck`, `hop`, `PoolLight`). Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots across a cut.

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| ch2 133.7 → "Point"² −0.14 | A | the chessboard of builder C's ladder (the same four boards as v2b): the paper king walled in behind its pawns (tag SAFE); on "stick" a ruled line from the dark beyond its own back edge strikes it from behind; it un-inks and tips onto its pawns on "fall" | ch2.ts | `CH2.safe` | `CHESS_FEN`, `A_PIECE`, `A_FROM`, `A_TIP`, `STICK_RULE`, `STICK_W`, `CAM.a/aP` |
| → "You"¹ −0.14 | B | the hidden-pieces board: a line out of the fog strikes the paper bishop; it tips on "gone" | ch2.ts | — | `B_LEAD`, `B_PIECE`, `B_FROM`, `B_TIP`, `CAM.b/bP`, fog amount in `update()` |
| → "How"¹ −0.12 | C | the player's codex hand comes down on an arc that ends in a straight drop and pinches its queen's crown between finger and thumb by "know"; the line arrives first, from off the board (FROM OFF THE BOARD); on "allowed" the hand flinches back along the arm and withdraws the way it came, and the queen tips; the hand throws a painted shadow on the board behind the queen from the board's own lamp, and the queen darkens in its shade while held (sweep 7: it cast none and looked pasted over the shot); on "game" a cut to high over the whole ladder (a slow drift up), where lines already ruled across the velvet converge on every board: 16:9 aimed at the row's middle so the four pools sit mid-frame, 9:16 from beyond the first board looking along the row so the four boards climb the tall frame above the read-along (sweep 7: they sat in the top half over black, and 9:16 cut the first board at the left edge) | ch2.ts, ch2-hand.ts | `CH2.offBoard` | `C_LEAD`, `C_PIECE`, `C_FROM`, `HAND_REACH`, `HAND_OVER`, `HAND_LAYER`, `HAND_SHADE_Q`, `SHADE` (ch2-hand), `GRIP_CLOSE`, `GRIP_OPEN`, `CROWN_H`, `RECOIL_LAG`, `RECOIL_HZ`, `RECOIL`, `RETREAT_LAG`, `RETREAT`, `HAND_LEN`, `GRIP`, `TIP_Y` (ch2-hand), `AHEAD_PER`, `C_WIDE_LEAD`, `C_WIDE_RISE`, `CAM.c/cP/c2/c2P` |
| → "You"³ −0.22 | D | from above: HOW WAS / THAT ALLOWED? on codex glyph-cards lying across the squares (pieces under them step off for the shot), each struck from off the board on the held line's words | ch2.ts | `CH2.how` | `D_LEAD`, `HOW_SIZE`, `HOW_SIZE_P`, `HOW_RANKS`, `CAM.d/dP` (strike origins in `howState()`) |
| → "How"³ −0.3 | E | the knight on d4, attacked by two pawns: its planned L (d4 → d6 → e6) dashes itself in firelight, e6 is already ruled round in lattice light with a faint construction line aimed at it (ALREADY AIMED HERE); on "dodge" it hops its L and the line meets it as it lands; it un-inks and tips | ch2.ts | `CH2.aimed` | `E_LEAD`, `E_FROM`, `E_TO`, `E_LINE_FROM`, `HOP`, `E_TIP` (which way the struck knight tips: into the empty d5 between the pawns on d6 and e5; sweep 7: it fell through the black knight on f6), `KNIGHT_TIP`, `E_AIM`, `E_FOLLOW` (the camera's light follow of the hop), `AIM_LEAD`, `L_DRAW`, `DASHES`, `E_SHUTTER`, `CAM.e/eP` |
| → 157.0 | F | from above: the empty square, a small pool of light closing on it, the chessboard's pool dimming | ch2.ts | — | `F_LEAD`, `F_POOL`, `CAM.f/fP` |
| final 205.0 → "Point"² −0.12 | A | the beach at night (builder A's shore): warriors at the circle's edge with blades raised at the sea, the skeptic at the waterline, the lookout scanning; the lattice mind far out over the sea; on "stick" a ruled line from the mind strikes w1 (`A_VICTIM`), who un-inks on "fall" (the lookout stands up the beach to his left, clear of him from both A cameras) | final.ts | — | `WARRIORS`, `A_VICTIM`, `SKEPTIC_AT`, `LOOKOUT_AT`, `STICK_RULE`, `STICK_W`, `UNINK_TAIL`, `CAM.a/aP` |
| → "You"¹ −0.12 | B | higher and closer: two lines from the mind strike w1 and w2 at once on "stick" | final.ts | — | `B_LEAD`, `B_VICTIMS`, `CAM.b/bP` |
| → "How"¹ −0.1 | C | THE PULL-BACK: off the skeptic at the waterline, straight up (the lens itself pitching down on the rise's own clock as the crane lifts, `RISE_TILT` (round 3: on the eased progress it held back, then flicked the horizon up past him); the climb accelerating, `RISE_ACCEL`) until we look down on the lit circle: one square of firelight on a board painted across the moonlit paper sand and sea (codex ink spreading outward from the lit square, its own border warming on "game"); the labels THE LIT CIRCLE / THE BOARD as codex paper slips (final-label.ts `paperLabel`: THE LIT CIRCLE on amate with ink type and a fire-coloured pen ring round the square, THE BOARD on black paper with cotton type; Big Shoulders title, a cochineal rule, a Fraunces italic gloss, a pen leader). Sweep 7: the 9:16 top is lower (`RISE_P_TOP` 0.56 -> 0.38: the lit square about two thirds of the width, its neighbours' edges and the sea's squares above it; 0.3 lost the board) and the rise lands 0.1 s after "on" (`RISE_LAND` -0.1; keep it above -0.14, the cut): 9:16 29.6 -> 25.4 px/frame, 16:9 22.7 -> 22.1, no kinks; THE BOARD's 9:16 ring sits on the sea square above the lit one (`BOARD_TAG_SQ`; the old square left the frame) | final.ts, final-board.ts, final-label.ts | `FINAL.circle`, `FINAL.board` | `LABEL_K`, `LIT_LABEL`, `BOARD_TAG_SQ`, `C_LEAD`, `RISE_H`, `RISE_LAND`, `RISE_RAMP`, `RISE_P_TOP`, `RISE_ELEV`, `RISE_TILT`, `RISE_AZ`, `SQUARE`, `BOARD_R`, `BOARD_LINES`, `BOARD_DARK`, `BOARD_MOON`, `SKY_FILL`, `SEA_Y`, `SEA_SLOPE`, `SEA_WATER`, `SEA_LAY`, `REVEAL_LAG`, `REVEAL_AT_GAME`, `FIRE_HIGH`, `HIGH_BLOOM`, `HIGH_HALATION`, `CAM.c0/c1` |
| → "You"³ −0.25 | D | a cut on "How"¹ out to the horizon (it opens `D_SETTLE` below the view and tilts up onto it by "How"²): HOW WAS THAT ALLOWED? stands huge on the board as unlit codex cards (a two-line sign in 9:16), each struck by a line from the mind on the held line's words; THE NEW SHIP captioned as the intro captions A SPANISH SHIP (intro-hud.ts `caption`, lattice style) | final.ts, intro-hud.ts | `FINAL.how`, `FINAL.mind` | `SHIP_CAP`, `D_LEAD`, `D_SETTLE`, `D_SETTLE_BY`, `HOW_SIZE`, `HOW_SIZE_P`, `HOW_AT`, `HOW_AT_P`, `HOW_LEAN`, `HOW_GLOW`, `MIND_D`, `D_NEAR`, `CAM.d/dP` |
| → "allowed"³ | E | a hard cut back over the lit square (it sinks toward it) while the mind's sticks rule themselves ACROSS the painted board toward it from far intersections on every side (just over the paper, ticked like every stick); all arrive at the circle's edge on the last "allowed" | final.ts | — | `E_LEAD`, `E_SWOOP` (0 = cut), `E_SINK`, `CONVERGE_N`, `CONVERGE_R`, `CONVERGE_W`, `CONVERGE_Y`, `CONVERGE_END`, `CONVERGE_GLOW`, `CONVERGE_SPREAD`, `CAM.e/eP` |
| → 229.3 | X | E's last framing holds (the lines arrived on the lit square) while the light goes out over `X_FADE` s (exposure and the halos, so the read-along finishes over it, low where E's was); black for the last ~0.7 s, then the outro fades up (sweep 7: it cut to pure black with HOW WAS THAT ALLOWED? centred on it like a title card) | final.ts | — | `BLACK_LAG`, `X_FADE`, `xFade()` |
| outro 229.3 → "beach" end + 0.35 | A | out of black: the fire low and guttering; the skeptic seated on his stone, facing the fire, his back to the sea, knapping obsidian: the core in his near hand on a leather pad over the knee, a hammerstone in the far hand (aim, two rubs of the platform, cock, swing, a flake struck off the edge on "beach" and once a bar after, follow-through, recoil, a look at the new edge); the flakes fall and stay on the sand; his macuahuitl leans on the stone beside him; a warm bounce off the sand lights the work; his calm say-scroll | outro.ts, heroes/ps-knap.ts | — | `FADE_IN`, `FADE_POW` (the fade-up's ease-out: it leaves black fast so the brazier's bright rim never floats alone, sweep 7), `FIRE_LOW`, `GUTTER`, `KNAP_LAG`, `KNAP_EVERY`, `KNAP_JITTER`, `KNAP_N`, `KNAP_SAMPLES`, `BOUNCE`, `SKEPTIC_LIFT`, `SKEPTIC_AT`, `SHIELD_AT`, `CAM.a/aP`, `AP_A`; the moves: `KNAP` in ps-knap.ts |
| "beach" end + 0.35 → "mind" end + 0.25 | B | the crane up and back, one min-jerk move over the whole gap between the two lines (sweep 7: the position along its arc and the lens's pan and tilt on one clock; it was a 4.6 s in-out cubic with the aim sliding from 3 m to 55 m on a second smoothstep: 9:16 peak 38 -> 16.4 px/frame, 16:9 28 -> 13.2, no kinks; A holds still before it, at the framing its old push ended on): the mind far out over the sea at the upper left, the lookout at the waterline looking out at it (thin whisper-scroll), the skeptic facing the fire with his back to it; focus racks to the mind on "ship", it brightens on "mind" | outro.ts, final-mind.ts | — | `CRANE_AFTER`, `CRANE_LAND`, `CRANE_ARC`, `RACK`, `MIND_GLOW`, `MIND_HOLD`, `LOOKOUT_AT`, `GLADE`, `CAM.b/bP`, `AP_B` |
| → 242 | C | hold; the fire gutters out; the end card high in the night sky (right of the mind in 16:9, centred in 9:16) over the last waves, set in the film's print: the title in Big Shoulders with a soft halo and a faint fire glow, a cochineal rule, the sub-line in tracked Fraunces caps (9:16's No. 08 in Fraunces italic) | outro.ts | `SHARED.endCard` | `FIRE_LAG`, `FIRE_OUT`, `CARD_LAG`, `CARD_FADE`, `CARD_RIGHT`, `CARD_Y`, `CARD_Y_P`, `CARD_TITLE`, `CARD_SUB`, `CARD_RULE` |

Lyrics: each section's `lyrics()` spreads `VOICES` (look.ts). ch2 places the read-along per shot on a clean band of velvet or board edge (`LYRIC`), with the choir's answers "(and you fall)" / "(and you're gone)" at phone size (`BACKING_SCALE`, as ch1); the read-along goes `quiet` under the question cards (ch2 D, final D). The outro's two spoken lines sit low over the dark sand. The cast is told by the codex speech scrolls (builder A's `speak()`), the fonts and the colours; no credits anywhere (directive 5).

### Recipes

- **Change a tag or the end card**: `copy.ts` `CH2` / `FINAL` / `SHARED.endCard` (HUD text, live on reload). The final's C labels are paper slips (`final-label.ts`: `paperLabel` with `tone` 'light' or 'dark', sized by `LABEL_K` in final.ts); D's THE NEW SHIP uses the intro's `caption` (`SHIP_CAP`); the end card's faces and sizes are `CARD_TITLE`, `CARD_SUB`, `CARD_RULE` in outro.ts.
- **A struck figure must read clear of whoever stands in front of him**: final A's victim is `A_VICTIM` (w1 in `WARRIORS`); the lookout stands at `LOOKOUT_AT`, up the beach to his left (from CAM.a / CAM.aP she covered him). Check A at 208.6-209.4 in both aspects after moving either.
- **Move a hit or a cut**: the shot starts are `shotAt()` in each file (each `X_LEAD` before its word); hits key to `T.<word>` (names in `ch2-time.ts` `ChorusFB`, `outro-time.ts` `FB_OUTRO`). A stick ARRIVES on its word (`arriveAt`, travel `STICK_RULE`).
- **Strike a different piece / a different warrior**: ch2 `A_PIECE`, `B_PIECE`, `C_PIECE`, `E_FROM`/`E_TO` (square names; the chess position is `CHESS_FEN`); final `A_VICTIM`, `B_VICTIMS` (w1..w5 in `WARRIORS`).
- **Move the mind** (both the final and the outro): `final-mind.ts` `centre` and `half`. Tell builder E (br1's `MIND_AT` copies it).
- **The board fainter / bolder / bigger squares**: final.ts `BOARD_LINES` (ink strength 0..1), `BOARD_DARK` (the wash), `SQUARE` (one square holds the lit circle), `SKY_FILL` / `BOARD_MOON` (the moonlight the paint is seen by); the paint itself is `BOARD_INK` in `final-board.ts` (band and contour widths, wobble, wash inset, the bar motif's spacing, the dots) and its colours `uRed` / `uBlack` / `uWashCol` (palette cochineal, ink, Maya blue). The ink multiplies the lit paper, so it can't glow: to make it read, light the paper. v2b's W beat uses the same board (its own `BOARD_*` constants).
- **The final's painted sea (C-E) brighter / busier / calmer**: final.ts `SEA_WATER` (`k` its strength, `light` the moon's level on it, `fire` the fire's warmth on the nearest squares, `wash` the checker over it as a part of the sand's: at full strength the checker read as a blue tiled floor out to the horizon in D); the paint's look is `BOARD_WATER` in `final-board.ts` (`gap`/`lineW`/`amp`/`wave` the lines, `every`/`curlR`/`turns`/`gapK` the crests, `beads`/`beadR`/`beadGap` the foam, `underOff`/`underW`/`underK` each line's dark under-stroke, `strokes` the brush's streaks in the ground, `pitch` the glancing edge where it fades) and its colours `uWaterGround` / `uWaterFoam` (palette seaDeep + Maya blue, Maya blue + cotton). `SEA_LAY` sets how far behind the ink's front the paper rows have lain down (`behind`, `soft`, m): too little and they stand through the paint in stripes. Re-check C 214.0-214.5, D 216.5/219.5 and E 225.5 in both aspects.
- **The pull-back higher / the lit circle brighter from above**: `RISE_H`, `CAM.c1`; `FIRE_HIGH` (the fire's intensity and radius as we rise); `HIGH_BLOOM` / `HIGH_HALATION` keep it from turning into a glow-ball; `POOL` (an optional warm decal, off at 0); `SKY_FILL` / `BOARD_MOON` light the paper world outside it (keep them low: the square must be the only warm bright thing).
- **The question cards**: ch2 `HOW_SIZE`/`HOW_SIZE_P` (lying on the squares, `HOW_RANKS` step off); final `HOW_SIZE`, `HOW_AT`, `HOW_LEAN`, `HOW_GLOW` (standing, unlit; 9:16 is `signAt()`).
- **More / fewer converging lines**: final `CONVERGE_N`, `CONVERGE_R` (start ring, m), `CONVERGE_W`.
- **The outro's crane slower / sooner / a different landing**: its window is `CRANE_AFTER` (after "beach" ends) to `CRANE_LAND` (after "mind" ends), one `minJerk` clock for the arc (`CRANE_ARC`), the pan, the tilt, the lens and the focus; the held close is `CAM.a`/`aP`, the landing `CAM.b`/`bP` (outro.ts). A longer window is gentler; then re-run campath + camana on 229-242 in both aspects (calm under ~20 px/frame).
- **The fire in the outro lower / out sooner**: outro `FIRE_LOW`, `GUTTER`, `FIRE_LAG`, `FIRE_OUT`; the end card follows `CARD_LAG` after the fire starts to die.
- **The knapping (outro)**: when he strikes: `KNAP_LAG` (after "beach"), `KNAP_EVERY` (s between strikes), `KNAP_JITTER`, `KNAP_N` in outro.ts. How each strike moves (the ready, the aim, the rubs, the cock, the swing's arc, the follow-through, the recoil, the look, the flakes' flight): `KNAP` in `heroes/ps-knap.ts` (body cm, seated). The pieces: `CORE_AT`/`CORE_SHAPE` (the core in the near hand), `HAMMER` (the stone in the far fist), `HOLD_LOCAL`. After any change run `npx tsx src/cinema/songs/stick/probes/knap-probe.ts`: it steps the outro at 240 fps and fails if the stone or the fist ever overlaps the core (contact itself is a paper-edge touch).
- **The chess hand (ch2 C)**: the grip is the gap between the index pad and the thumb (`GRIP` in ch2-hand.ts, canvas px; `TIP_Y` and `HAND_LEN` keep its size); ch2.ts puts that gap on the standing queen's crown (`CROWN_H`). The hand is cut in two at the thumb's base (sweep 7; a single flat card stood in front of the crown and never held it): the hand and its index finger stand `HAND_LAYER` squares behind the crown along the lens's line of sight, the thumb (a thin card) `HAND_LAYER` in front, each scaled about the lens so the picture is one painted hand; the crown then hides the finger's pad and the thumb's tip covers the crown. Keep `HAND_LAYER` above the crown's radius (0.2 grazed it: re-run `tools/mvqa/collide.mts --from 139.5 --to 142.5`, both aspects, after any change). The thumb turns on its base (`THUMB` {pivot, open, closed} in ch2-hand.ts): it closes on the crown over `GRIP_CLOSE` round "know" and springs open over `GRIP_OPEN` with the flinch. The reach: `HAND_REACH` (its sideways part dies first, so it lands with a straight drop), `HAND_OVER`; the flinch on "allowed": `RECOIL_LAG`, `RECOIL_HZ`, `RECOIL`; the withdrawal: `RETREAT_LAG`, `RETREAT` (don't let it hover after the flinch: from this low camera the pawns behind the queen sit right above it on screen, and a parked hand frames one). Check 140.0-142.4 at 15 fps in both aspects. Its shadow (sweep 7): the two layers cast none (theirs fell off the board); `SHADE` in ch2-hand.ts is a painted soft capsule laid on the board along the line the board's lamp throws from the pinch to the forearm (`from`/`to` hand-local squares, `width`, `alpha`, `tail`, `rise`: it fades as the grip rises, `color`, `blur`); `HAND_SHADE_Q` in ch2.ts darkens the queen while the grip is on it (`handOver()`). In 16:9 the queen's base sits behind the read-along, so the shadow shows on the squares behind and right of the queen.
- **Re-frame a shot**: its `CAM` entry (16:9 / `…P` for 9:16); ch2's are offsets from the shot's subject square.
- **Re-render** the D sections' key frames (add `--w 1080 --h 1920` for 9:16):
  `npx tsx render/frames.ts --video stick-3d --at 135.4,136.8,138,139.4,141,143.5,145,147.8,150.5,153,155.8,207.7,209,210.3,212.8,215.5,217.3,219.9,222.7,225,227.3,230,232,234.5,236.8,240 --out /tmp/ps-d --sheet`

### Gotchas

- **Round 3, pre P1's read-along (mv-08c, 2026-10-26):** in 16:9 the line ran across the kneeling lookout's head for the whole strip shot (and wrapped "too" alone). Now `P1_CAM.land.open` leaves headroom over her (the line runs over the sea and stars), `panels` keeps her at the left edge, and the strip's line is one row (`P1_LYRIC_W`) right of centre (`P1_LYRIC_X`, `P1_LYRIC_SCALE`) in the top band (`P1_LYRIC.strip`); after the cut to the empty frame the line sits above it (`P1_LYRIC.cell`, the `cell`/`push` look points raised). The open → panels move takes ~2 s (`P1_SETTLE` 1.3, both aspects: 16:9 peak 59 -> 38 px/frame, 9:16 52). The 9:16 framing and read-along are unchanged. If her head and the line meet again after a framing change, move `P1_LYRIC_X` right before touching the cameras.
- **Round 3 cameras (mv-08c, 2026-10-26):** ch1 S5 the leap: the camera's aim no longer follows the leaper's position frame by frame (it started panning 0 -> 14 px in one frame at his push-off, the 82.23 POP); it pans on its own min-jerk (`S5_PAN` [before "dodge", after "what"], `S5_PAN_FOLLOW`), peak 30 -> 23 px/frame, no pop. br1 C: the settle onto the standing figure (the pose br2 opens on) runs `C_SETTLE` round "stand" on a min-jerk instead of 0.95 s on an in-out cubic (16:9 55 -> 30 px/frame, 9:16 85 -> 56). The constant handheld drifts (`shake(t, const)`) are gone from intro, v1 and v2a (cameras hold still); br1 K's box kick is on `softHit()`. Whole-film probe after: no whips and no one-frame pops in either aspect.
- **Round 3 camera constants (mv-08b, 2026-10-26):** intro `PULL_LEAD` 0.8 (the pull-back starts barely moving before the catch; 9:16 peak 79 -> 64 px/frame, 16:9 50 -> 41). Final C `RISE_TILT` [0.05, 0.6] is now a fraction of the rise's TIME (`riseClock`), not its eased progress (16:9 59 -> 45, 9:16 88 -> 70, no reversal). Final D: the tilt to the horizon turns the lens's direction on a great circle (a quaternion slerp) instead of easing the aim point 260 m out, and `TILT` 2.0 (16:9 64 -> 31, 9:16 81 -> 38); it settles as the first strike lands on "How"². (Replaced by a cut on "How"¹, mv-08g, below.) To make a move gentler: lengthen its window, then re-run `tools/mvqa/campath.mts` + `camana.py` on its range in both aspects.
- **Round 3 (mv-08e, 2026-10-26):** intro I3 holds on the finished map after its track (`I3_TRACK_TAIL`; the rise off the map is gone: 16:9 47 -> 28 px/frame, 9:16 62 -> 21); I4 is two shots cut on "warrior" (`I4_CUT`): the wide of the fire pushes in over `I4_WIDE` of the path, the close on YOU creeps from `I4_CLOSE` (it used to truck past the flame: 9:16 58 -> 15, no white flare). v1 S3 9:16's zoom on the canoes: `S3_P_ZOOM` (min-jerk over the whole shot, 57 -> 21); S7's camera dip on "land": `S7_LAND_DIP` (accent, no shake). v2b L: the first move starts on the cut (`L_CUT_LEAD`), the second runs "mind" → `L_END_BY` before the cut, both through `pullBack()` (the distance grows geometrically, the aim moves in step; it starts at rest on the cut: 9:16 peak 85 -> 61 px/frame, 16:9 59 -> 43). br2: the post stands at the cut on "An" (`POST_POP`, `POST_CLOSE_UP`, which sweep 7 replaced with `D_OPEN`); D's pull-backs min-jerk; E framed on the settled document (`DOC_SCALE`, `DOC_TILT`).
- **A camera on an impact gets one `dip()` (sections/kick.ts)**: it eases down a centimetre or so and settles (the `accent()` shape), never a handheld `shake()` (a half-second wobble) and never `hit()` (full on the impact's frame: a one-frame pop). Its depth and timing are a named `Dip` at the top of each section (`IMPACT_DIP`, `S4_DIP`, `S5_DIP` in ch1; `HIT_DIP` in ch2 and final; `SLAM_DIP` in pre; `K_BOX_DIP` in br1; `S7_LAND_DIP` in v1). The camera probe (`tools/mvqa/campath.mts` + `camana.py`) flags any that slip back.
- The grade's `fade` dims the HUD too (the read-along); the final's black and the outro's fade-up use `exposure` instead.
- The sea half of the board is a sloped plane that rides just over builder A's paper wave crests (they grow 1.2 cm taller per metre out); `SEA_Y`/`SEA_SLOPE` must match the sand half at the waterline or the rulings kink there.
- Figures are cards: they turn to face the camera (`turnTo`). Once the final's crane leaves the ground they keep the turn they had at the start of the rise, so nobody spins.
- The mind's brightness adds up at a distance: keep `MIND_GLOW` low (the final dims it further over the cards, `MIND_D`).
- The final's shot D pushes the camera's near plane out to `D_NEAR` (3 m) so the huge cards' paper and backing don't z-fight at that distance; `hud()` puts it back to `NEAR` every frame.
- In the outro's 9:16 framing the lookout turns to face the mind (it sits on the other side of her in the tall frame).

## E · BR1 + BR2 (builder E)

Bridge 1 (157.0–181.3) and bridge 2 (181.3–~204.96: the final pulls in 0.25 s after "see"), all on builder A's night beach. Book: Ch. 6 "no hands" (@Truth_Terminal, "that already happened", eager helpers), "not stuck in a computer any more than you're stuck in a brain", "where it would hit" (biology, the brain, "maybe, maybe not"). Words: `copy.ts` BR1, BR2 and SIGNALS. Word times: `sections/br1-time.ts`, `sections/br2-time.ts` (line text + word text; FB_* fallbacks). Every hit below is keyed to the quoted word.

### Shot table

| time | shot | what's on screen | file | copy | constants |
|---|---|---|---|---|---|
| 157.0 → "there's" −0.35 | br1 A | the 1 Reed year card in the sand turns over on "later" to TODAY; the fire dies to embers and a phone rises in the brazier (a cool screen glow); the ship quiet on the horizon | `br1.ts` | BR1.yearCard | FLIP_DUR, FIRE_AFTER, FIRE_FADE, CARD_AT, MIND_GLOW.A |
| → "a" −0.25 | br1 S | the lattice ship on the horizon; it folds into the brain from "wood" to "mind" (B's `toMind`); S and M are one continuous shot (same lens and aim at the boundary, the glow eased across it); mid-fold only the hull's own construction swells (`FOLD_CONS`: the far rays swept the sky as streaks) | `br1.ts` | | FOLD_LEAD, `FOLD_CONS` (mid-fold the hull's construction lines swell to `flare`; the far construction, sea grid and rays, stays at `far`, 0 since sweep 7: folding it streaked the sky), MIND_GLOW.S, SM_EASE, M_AIM_DROP |
| → "Oh" −0.3 | br1 M | the mind over the paper sea | `br1.ts`, `br1-mind.ts` | — | — |
| → "Are" −0.12 | br1 K | the skeptic (A's figure, shield planted) scoffs ("Oh please", a performed flick); a cut on "trapped" over his shoulder to the mind as the COMPUTER cube rules itself round it (the lens narrowing slowly); a cut on "It" back on him, his own hand raised and shaken on "It", "even", "hands" (no snap zooms) | `br1.ts`, `br1-mind.ts` | BR1.box | BOX_PAD, BOX_LABEL (br1-mind.ts), SKEPTIC_AT, SHIELD_AT, K_CUT_LEAD, K_PUSH, K_B2_FOV, K_B3_SETTLE, K_SHAKE, MIND_GLOW.K, SEA_MOON, SEA_SHIPLIGHT |
| → 181.3 | br1 C | the lookout presents her cut-paper anatomy figure on the sand (pool of light), the boxed mind behind; the camera pushes in on the head; on "skull" the SKULL frame closes round the head; then ONE pull-back from the skull to the standing figure (endCam), its distance growing geometrically, the aim dipping a little mid-pull so the legs are in frame: the whole body comes into view as pulses run down the spine on "Signals" and "down", and he stands into the wide on "stand" (sweep 7: it was a drop down the spine and a bounce back up onto the stand, overlapping: 9:16 35.4 -> 20.9 px/frame, kinks 178.6-180.1 -> none; 16:9 21.5 -> 17.2 (the push in; the pull peaks 11), kink 179.8 -> none) | `br1.ts`, `br1-stage.ts`, `br1-shots.ts` | SIGNALS.skull | STAND_LEAD, STAND_DUR, C_EASE (the push in), `C_PULL` (the pull-back's window: after "skull" ends, after "stand" ends), `C_AIM_DIP`, PULSE_GAP, STAGE.figure/lookout, endCam, `C_LYRIC` (the 16:9 read-along's place and x, below and right of his reaching hand) |
| 181.3 → "ships" | br2 A | br1's last framing holds: he points at the map; the pulse runs down his arm and out of his fingertip; a cut to the ENVELOPE at the Gulf coast as the cable runs in over the map and lands ("email"), the envelope inking itself | `br2.ts`, `br2-cards.ts` | BR2.email | CABLE_LEAD, CABLE_DUR, A_CUT_LAG, A_SETTLE, `CABLE_FOOT` (m: where the cable ends in front of the envelope card, clear of its face) |
| → "A" | br2 B | the dashed route lights from the Gulf across the Atlantic ("ships"); the paper cargo ship sails it from "cargo", tracked side-on; a soft lamp washes the whole chart, as in A after its cut (`MAP_WASH` on the body light, hung at `F_LAMP`'s place, so the paper continents read; the key keeps the envelope / the ship brightest) | `br2.ts` | | ROUTE_DUR, SHIP_DUR, SHIP_FROM, SHIP_TO, PLACE.route, `MAP_WASH`, `mapWash()` |
| → "An"² −0.2 | br2 C | the phone line reaches CALL on "phone", ORDER on "fires", LAUNCH on "missile"; each inks itself (a missile in its frame: nothing fired); one still framing of the whole chain with a slow drift from rest on the cut | `br2.ts`, `br2-cards.ts` | BR2.chain | CHAIN_INK, PLACE.chain, C_TRACK, C_DIST, C_TRACK_END |
| → "Official" −0.12 | br2 D | the AI's POST stands at the cut, whole in the frame's upper two thirds with the read-along on the dark sand below (`D_OPEN`; sweep 7: it opened on a close of the blank card), its lattice-brain avatar already drawn and glowing on "AI", the card inking itself from the cut over `POST_INK_DUR` ("I'd like money to rent my own computer."); the rich investor (a faceless black-paper silhouette, `INVESTOR_GLOW` 0: hc-silhouette's glow is an emissive over the whole paper, and at 0.7 it read as a tan cut-out) on "rich"; coins arc into ITS WALLET from "sent", which counts to $50,000 over "fifty thousand". 9:16 sets the wallet lower and right, whole in frame (`PLACE.walletP`; it was cut by the left edge, TS WALLET, over the post's corner) | `br2.ts`, `br2-cards.ts` | BR2.post, BR2.wallet | POST_POP, D_OPEN, POST_INK_DUR, INVESTOR_LAG, `INVESTOR_GLOW`, COINS, PLACE.post/investor/wallet/walletP |
| → "hands" −0.3 | br2 E | "Official.": DOCUMENTED · 2024 (@Truth_Terminal, small) lies back on the map; the clay stamp prints ALREADY HAPPENED on "happened" and leaves upward | `br2.ts`, `br2-cards.ts` | BR2.doc, BR2.stamp | STAMP_LAG, STAMP_HOLD, STAMP_LIFT, DOC_TILT, PRINT, PLACE.doc |
| → "And"² −0.12 | br2 F | the other cards gone: in 16:9 the whole world in frame (9:16: toward the post), under a lamp opened to the whole chart; paper hands pop up across it ("hands" → end of "everywhere"), each with a coin, and once each is up a fine ruled lattice line with measured ticks runs from the AI's avatar to its fingertips; then down to the post as cheering fans pop up ("cheering" → "free"), 250,000 FOLLOWERS | `br2.ts` | BR2.post.followers | HAND_N, HAND_SIZE, REACH, F_WIDE, F_LAMP, FAN_N, CITIES |
| → end | br2 G | the knowledge map, carried by the body: he holds a stone out into a tight pool, his body dim, his head dark but drawn, its outline and features under a dark wash (`REGIONS.head` 0.28, sweep 7: at 0.1 a pure black disc). The three labels stand on wooden stakes planted in the sand, written from the cut (sweep 7: they hung in mid-air across his torso and arm): one stake just past the stone carries THE BRAIN at his head's height and PHYSICS ("we know how stones fall") under the stone; BIOLOGY's stake stands behind him at his waist, his painted heart clear between them. br1's skull box leaves at the cut. The ruled line from the mind arrives in the dark head on "hits"; "maybe, maybe not (we don't know these rules)" from "where". The 16:9 read-along sits low left of BIOLOGY's stake (`G_LYRIC`). 9:16 pans left and trucks right (`G_P`) so the far COMPUTER sign is whole (it read MPUTER) | `br2.ts` | BR2.knowledge | REGIONS, OFFER, STONE_POOL, BODY_LIGHT, K_TAG, `K_POSTS` (gap/gapP, scaleP, drop, bio, brain, z, w, under, over, roll), LINE_LAG, LINE_DUR, `G_P`, `G_LYRIC` |

Read-along: lookout in `VOICES` serif/night, skeptic sans/fire (look.ts), always over the dark sea, sky or sand: `low` in 16:9 in every shot; in 9:16 br1's beach shots (A–K) sit in the dark sky band (`PORTRAIT_SKY`, 0.11) and the skull shots and br2 at the bottom (0.84–0.88). Placements only change between lines, so no line moves while it's on screen. Over the sea shots the moon's glade and the ship's light on the foam are kept low (`GLADE`, `SEA_MOON`, `SEA_SHIPLIGHT`) so the unsung words keep their contrast. The skeptic's three phrases and the lookout's line also unfurl codex speech scrolls (`speak()` in br1 setup).

### Heroes and helpers (builder E)

- `heroes/ps-signals.ts` (the bridge's diagrams; API in its header):
  - `AnatomyFigure`: the cut-paper codex person (skull with brain, spine, nerves, leg bones with a knee hinge, a heart). `update({ t, stand, point, pointAmt, pulses: [{ t0, speed?, branches: 'legs'|'arm'|'all' }], brain, nerves, skullBox, regions: { body, head }, seat, stone })`; `finger()`, `brainWorld()`, `headWorld()`, `hipWorld()`, `stoneWorld()`, `AnatomyFigure.fingerTime(pulse)`; `PULSE_SPEED` (cm/s).
  - `Thread` (a glowing signal line that draws itself and carries pulses), `Glints` (points of light), `PaperPiece` (cut card with thickness, canvas art, optional emissive art, `redraw()`), `SignalMap` (the dark codex world map, draped over a height function; `ll(lon, lat)`, `route([...])`), `cargoShip()`, `clayStamp()`, `Hands`, `Fans`, `GLYPH`, `amate()`, `paperMat()`.
- `sections/br1-stage.ts`: `DiagramStage` (the figure and the map on A's sand, the warm key pool), `STAGE` (where the figure, the lookout and the map stand), `sandMeshY()` (the drawn sand's height, read from the shore's sand mesh: the map drapes over it), `sandY()` (A's smooth sand formula, for feet and cameras).
- `sections/br1-mind.ts`: `MIND_AT` (reads builder D's `final-mind.ts` MIND: one mind, one place, in br1, br2, the final and the outro), `MindBox` (the COMPUTER cube), `LatticeLabel` (ruled lattice type).
- `sections/br1-shots.ts`: `SCREEN_LIGHT` (the phone's glow), `endCam()` (br1's last framing = br2's first).
- `sections/br2-cards.ts`: the codex cards painted with A's Pen (envelope, CALL/ORDER/LAUNCH, post, wallet with live type, document, tags) and the lattice bot avatar.

### Recipes

- **Change any word** (TODAY, COMPUTER, the post, $50,000, the region notes, the caption): `copy.ts` BR1 / BR2 / SIGNALS. Cards are drawn at load: reload the dev page. The wallet and follower numbers are live (`prepare()`).
- **Move the year card's turn / the fold / the box / the stand**: `FLIP_DUR`, `FOLD_LEAD`, `boxK()` (from "trapped" to "box"), `STAND_LEAD`/`STAND_DUR` at the top of `br1.ts`. C's camera: the push in on the skull runs "Are" -> "skull" (`C_EASE`); the pull-back to the stand is `C_PULL` (it must land before br2 opens on `endCam` at ~181.35), `C_AIM_DIP`; after a change re-run campath + camana on 175-182 in both aspects.
- **The envelope inks late or early**: `CABLE_LEAD` (the pulse leaves the fingertip this long before "email") and `CABLE_DUR` in `br2.ts`; the envelope inks when the cable lands (`envInkT()`).
- **Move the stamp's hit**: `STAMP_LAG` (+ = after "happened"); `STAMP_HOLD`/`STAMP_LIFT` for how long the print is covered.
- **The mind is too bright / too faint**: `MIND_GLOW` and `MIND_HALO` per shot (br1.ts), `MIND_GLOW` (br2.ts). Its place and size are D's `final-mind.ts`.
- **More or fewer hands, bigger hands**: `HAND_N`, `HAND_SIZE`, `CITIES` (lon/lat) in `br2.ts`. Fans: `FAN_N`.
- **The AI's reach lines (br2 F)**: `REACH` in `br2.ts`: `width`/`intensity` (keep them fine and dim: 'max' blending, so the bundle at the avatar never blooms), `lift0`/`lift` (how high each arc rises for its length), `at`/`dur` (each pen starts `at` s after its hand springs up and lands on its fingertips over `dur` s; a line never waits in the air for its hand), `tick`/`tickLen` (the measured ticks; `tick: 0` drops them), `glow` (the halo in `hud()`). The wide's framing: `F_WIDE` (16:9 only; keep every city inside the frame, LA at the left and Tokyo at the right edge are the limits); its light: `F_LAMP`. Check 194.5-199.5 at 10 fps in both aspects (lines must not cut through a standing hand).
- **The knowledge map's light levels**: `REGIONS` (paper brightness of body/head), `STONE_POOL` (the stone's spot), `BODY_LIGHT`.
- **The knowledge labels (br2 G)**: they stand on stakes (`K_POSTS` in br2.ts): `gap`/`gapP` how far past the held stone the right stake stands (16:9 / 9:16; keep his pointing finger clear of it and PHYSICS's board inside the 9:16 frame's right edge), `drop` PHYSICS's top under the stone, `brain` THE BRAIN's board over his head's centre (clear of the arm), `bio` BIOLOGY's stake behind his waist (its board clear of his back, its stake clear of the 16:9 read-along's right end, `G_LYRIC`), `scaleP` the 9:16 board size. The words are `BR2.knowledge` in copy.ts (a longer PHYSICS note widens its board: re-check 9:16). Check 199.8, 201.5, 204.4 in both aspects.
- **Re-render** (both aspects):
  `npx tsx render/frames.ts --video stick-3d --at 159,164,166,172.5,174.8,177.6,179.6,180.9,182.2,183.6,185.9,188.6,191.3,193.9,195.7,198.3,203.6 --out /tmp/br`
  and again with `--w 1080 --h 1920`.

### Gotchas

- br2 leaves the screen ~204.96 (video.ts hold-back), not at the score's bar line: anything after "see" has under a second.
- Cards and the ship are paper standees: a camera looking along their edge sees nothing (the ship is tracked side-on for this reason).
- The map drapes over the sand mesh itself through `sandMeshY()` (its vertices every 2 m, flat triangles between; it reads ps-shore's `sand` geometry, so it follows any change there). It used A's smooth formula `sandY()` until sweep 7, which dips up to 2.6 cm under the drawn mesh in hollows: with the map's 2.2 cm lift (`STAGE.map.lift`), the sand broke through near the map's south edge (x 8.9, z 3.2) as a crumpled tan lobe. Don't lower the lift under ~1 cm. Feet and cameras still use `sandY()` (if A changes the sand formula, update it).
- Lattice pieces (the cube, labels, the avatar, the reach) are B's `LatticeLines`: their halo is drawn in `hud()` (`drawGlow`), so a missing halo means a missing call there.

## Release (exact commands)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models**, so the worktree needs only the `node_modules` symlink.

- **Release (current):** `ONLY="08" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/point-a-stick/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video stick-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/point-a-stick.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

| what | value |
|---|---|
| id | `stick-3d` |
| audio | `public/audio/point-a-stick.m4a` |
| slug | `point-a-stick` |
| release folder | `out/films-site/point-a-stick/r<N>` (r1 is the first release) |
| phone highlight | starts at 59.5 ("Maybe they point a stick at you", then "A stick!", the whole first chorus, and into the fridge) |
| catalog | No. 08's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/point-a-stick/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/point-a-stick-720p.mp4` and `/films/point-a-stick-720x1280.mp4`
- `video: 'stick-3d'`, `score: 'stick-3d'`, and the real `minutes` (4.0)

## Common edits (song-wide)
- **Change any on-screen word:** edit `copy.ts`. Each builder block above names the group for every shot. Captions and tags are drawn by the sections and the codex cards from those strings.
- **Move a hit to another word:** use the section's `*-time.ts`. Each finds its word by line text, then word text. The chorus lookups are shared by ch1, ch2 and the final (`ch2-time.ts` for D's sections, `ch1-time.ts` for B's).
- **Retime after a new take:** re-run the aligner (docs/06-sync.md), check the sync sheet, then copy `songs/08-point-a-stick/timing.json` to `public/timing/point-a-stick.json`. The two manual anchors are in `songs/08-point-a-stick/anchors.json`.
- **Move the mind:** edit `MIND` in `sections/final-mind.ts`. The bridge, the final and the outro all read it, so it stays one object in one place (where the intro's ship stood).
- **The beach layout** (brazier, waterline, slots, framings): `SHORE` in `heroes/ps-shore.ts`. The brazier is at the origin, and the sea lies toward −z.
- **The two singers' lyric looks:** `look.ts` (lookout serif/night, skeptic sans/fire, choir display). Each figure's speech scroll comes from `fig.speak()` in the section that shows it.
- **Colours:** `palette.ts`. Lattice blue is reserved for the ship, the stick and the mind.

## Re-render a single moment
```bash
npx tsx render/frames.ts --video stick-3d --at 67.4,164.5 --out /tmp/ps
```
```bash
npx tsx render/frames.ts --video stick-3d --at 67.4,164.5 --w 1080 --h 1920 --out /tmp/ps-p
```

## Gotchas (song-wide)
- **Paper near the flame:** codex paper and sand use a soft knee on firelight (ps-codex/ps-shore 84f8bdb). If a new card glows white near the brazier, give it the same material path, not more bloom.
- **Lattice lines:** use `heroes/ps-lattice.ts` (constant pixel width). The ship's lines are max-blended, so overlaps never sum to a white mass; plain `LatticeLines` default to additive (`blend: 'max'` if they bloom).
- **Far camera clip:** `PsShore.update()` raises `cin.camera.far` to 2600 m for the horizon, and it stays raised for later sections.
- **Overheads (final, end of v2b):** cut the fire's bloom from above and use the night-tinted fill, or the lit circle turns into a glowing orb. The sand and stars fade their fine detail with distance and defocus.
- **Canvas text:** codex cards paint on software canvases (deterministic, no `Math.random`).
- **No credits inside the film** (CLAUDE.md directive 5), and no downloaded models.

- **Round 3 (mv-08d, 2026-10-26):** v2b E, the cut on "now": the board's pool goes out (to `POOL_LEFT`) and the one square's fire comes up in the wide from `LIGHTS_OUT_FROM` after "rules" until the cut, so the close over the square opens dark and holds still; its exposure is `NOW_EXPOSURE` (per aspect), its aperture switches on the cut frame. final C, the rise: the lens aims at a point sliding from c0's sea target to the lit square over `RISE_TILT` of the rise's clock (a crane tilting down as it rises), the bearing squares with the board over `RISE_AZ` while still low. br1 K: the near arm's point `K_POINT` and the show-your-hand pose `K_SHOW` (forearm up in front of the face, the mouth clear) on "It doesn't even have hands!". Check: v2b 129.6-133.8 (luma steps, no flash), final 211.6-216.6 (probe), br1 173-175.5 at 10 fps, both aspects.
- **Round 3 (mv-08f, 2026-10-26):** v2b L is two shots: the pull-back to the forge diorama lands just before a cut on "more" (`L_MID_HOLD`, smoothstep), then the wide of the line of boards pulls back slowly from `L_WIDE_IN` of `L_END` (`L_WIDE_LEAD`; the rip's readout cuts out with the forge): 9:16 61 -> 30 px/frame, 16:9 43 -> 18. Every impact `shake()` is a `dip()` (ch1 S1/S2/S4/S5, ch2 A/B/C/E, final A/B, pre P4, br1 K). The final rise lands as the tilt starts, `RISE_LAND` before "on", its distance on `glide()` with `RISE_RAMP`, the 9:16 top lower (`RISE_P_TOP`): 9:16 66 -> 49, 16:9 41 -> 36.5. v1 S5 9:16: `S5_P_CLEAR`. pre P5: `P5_JAB`. Check: v2b 112-119, final 211.5-219 (probe, both aspects), 34-37 9:16 (the scroll on open sea), 56-57.6 at 30 fps.
- **Round 3 (mv-08g, 2026-10-26):** final C, the rise: it starts 1.2-2 m farther back along its view and a little right (`CAM.c0`/`c0P`; the brazier's bowl stays out of the first frame), the 9:16 top is lower (`RISE_P_TOP` 0.56), the crane's elevation runs on the rise's own clock (`RISE_ELEV`; on the eased progress it was a min-jerk of a min-jerk and the square bobbed in frame), `RISE_RAMP` 0.18, `RISE_TILT` [0, 0.8], `RISE_AZ` [0, 0.5] (earlier sweeps the near brazier in faster, later rolls the board), landing on "on" and holding to the cut: 9:16 49 -> 29.6 px/frame, 16:9 36.5 -> 22.7. Final D is a cut on "How"¹ (the C -> D shot change, as the cards appear): it opens `D_SETTLE` below its view and tilts up onto it by "How"² + `D_SETTLE_BY` (the old 79-degree tilt from straight down peaked 46 px/frame 9:16, and the shot change blinked the tags, the overhead grade and the shadows out mid-move); D 9:16 10.6, 16:9 9.1. ch2 E: the follow of the knight's hop is a light min-jerk (`E_AIM`, `E_FOLLOW`; 9:16 32 -> 10.8, no kinks). Intro I1: the pull-back starts on the third flint strike (`PULL_LEAD` 1.5) and front-loads its distance (`PULL_SHAPE`): 9:16 64 -> 46.5, 16:9 41 -> 33.6, no kink at the cut. Check: final 211.5-219.5, ch2 149-155, intro 4-8.5 (probe, both aspects); the rise's real subject (the fire) also enters the frame calmer in 9:16 (77 -> 37 px/frame; `tools/mvqa` has no tracker for it: project the point through the campath poses).
- **Round 3 (mv-08g, the 9:16 probe's worst moves):** pre P1: the pan after the arrow ("could be too") trucks along the strip in 9:16 (`P1_PAN_TRUCK.port` 1; a turn while looking steeply down spun the strip in the frame), `P1_SETTLE` 2.0 (52 -> 39 px/frame). br1 C: the push on the skull and the move down the spine on a min-jerk (`C_EASE`; an in-out cubic peaks at 3x its mean on a corner), the stand's settle `C_SETTLE` [0.65, 0.2] (it must land before br1 hands over to br2 at ~181.35, where the camera is endCam exactly) (56 -> 35). v2b C: the move down to the fallen king lands on "cage" (`C2_FROM`, `C2_LAND`; 51 -> 32). Check: 44-50, 175-182.4, 123-129 (probe, both aspects).
- **Round 3 (mv-08g, the probe's never-rests):** ch1 S2's creep along the shore eases from rest on the cut to rest before the next (`S2_CREEP`, min-jerk; it was linear, 1.5 px/frame from cut to cut). v2b W's crane lands at rest `W_RISE_END` after "stage" ends, before the cut to chorus 2 (it ran 0.3 s past the cut). Whole-film probe of main after mv-08g, both aspects: no whips, no one-frame pops, no never-rests; 9:16 peaks: intro 46.5, pre P1 39, outro 38, br1 C 35, v2b C 32, br2 B 31, v2b L 30, the final rise 30; 16:9 peaks: P1 37, br2 B 34, intro 34, the rest under 30.

## Sweep 8 (2026-11-06): what changed, shot by shot, and where to tweak it

| shot | what it does now | file | constants |
|---|---|---|---|
| intro I2 | "Fifteen-nineteen." in dark ink on the lit sand (`VOICES_ON_PAPER`), the kit's pale pad under it turned down to a faint lift (7.70-9.47) | `intro.ts` lyrics | `I2_SCRIM` (0 no pad .. 1 the kit's white oval; QA on any tree: `&lyricscrim=0.3`) |
| v1 S6 | the read-along's ground: the frame's foot darkens in `hud()` | `v1.ts`, `scrim.ts` | `S6_SCRIM` |
| pre P1 | the cell's line sits lower, so the strip's line stacked over it isn't cut by the frame's top | `pre.ts` | `P1_LYRIC.cell`, `goneBy` in `lyrics()` |
| ch1 S4 | the cards are unlit paper, so HOW stays black by the fire | `ch1.ts` | `CARDS_FLAT` |
| ch1 S5 | he leaps away from the line and from the skeptic, to the right; the skeptic stays at the left in 16:9, out of the frame in 9:16; w2's blank is left out of this shot | `ch1.ts` | `S5_FRAME` (`aim`, `drift`), `S5_PAN_FOLLOW`, `LEAP_DIST` |
| ch1 S6 | the read-along sits low, off the two figures | `ch1.ts` | `LYRIC.S6` |
| v2a B | 16:9: the read-along goes above the blueprint; its line has gone before the next arrives | `v2a.ts` | `B_LYRIC_SKY`, `B_LYRIC_GONE` |
| v2a E | SQUEEZE → HOT over the trough in 16:9, whole in the frame | `v2a.ts`, `ps-forge.ts` | `SQUEEZE_TAG_L`, `tags.squeezeAt`, `SQUEEZE_TAG_AT` |
| v2a G, v2b L | he holds up an OPEN hand on "his own two hands": fingers, nails, tendons, frost as a lace | `ps-forge.ts`, `v2a.ts`, `v2b.ts` | `pose({ openHand })`, `OPEN_FINGERS`, `HAND_FROST` |
| all forge | his fists: four curled fingers, creases, a thumb across with a nail | `ps-forge.ts` | `FIST_F`, `FIST_F_THUMB`, `FIST_B`, `FIST_B_THUMB` |
| ladder | the placards carry a faint light of their own | `ps-boards.ts` `Placard` | `emissiveIntensity` |
| ch2 C | the hand: thumb and index pinch, the middle, ring and little fingers fan behind, each a paper piece turning on its knuckle a beat after the thumb; it leaves the frame after the flinch | `ch2-hand.ts`, `ch2.ts` | `FINGERS` (`c`, `r`, `tone`, `z`, `spread`, `curl`, `lag`), `EXIT` |
| ch2 callouts | larger, FROM OFF THE BOARD in the black above the board | `ch2.ts` | `CALLOUT_K`, `OFF_BOARD_AT` |
| ch2 D | unlit cards (the ink stays dark under the lamp); the read-along's ground | `ch2.ts`, `scrim.ts` | `HOW_FLAT`, `D_SCRIM` |
| all cards | a struck word keeps dark letters with a blue edge after its flash | `ps-stick.ts` `AllowedCards` | `STRUCK_HOLD`; constructor `{ lit: false, flat: [r, g, b] }` |
| ch1 S4 | the 16:9 push is gentler, so the row of cards stays inside the frame; the refrain's repeat fades in place (also ch2 D, final D) | `ch1.ts` | `CARDS_PUSH_L`, `repeatInPlace` |
| v2a D | he leans back where he stands (his legs are one fixed piece: stepping back slid his feet) | `v2a.ts` | — |
| br1 K | his scoff in the sky band in 16:9 too; his shown hand leans out past his speech scroll | `br1.ts` | `SCOFF_SKY`, `SCOFF_X`, `K_SHOW` |
| br1 C | the SKULL tag clear of its frame | `ps-signals.ts` | `tag.root.position` |
| br2 D | the rich man: a broader black cut-out in front of a gold coin; coins fall from him and skip along the sand under the post's words, into the wallet's right edge; the counter lands before the cut; 16:9: the far COMPUTER sign is hidden behind the post | `br2.ts`, `br2-cards.ts` | `RICH_COIN`, `COIN_PATH`, `coinY()`, `COIN_GLOW`, `COUNT_LEAD`, `COUNT_LAND`, `boxShown()`, `richCoinCard` |
| br2 E | the document whole above the read-along with the whole wallet beside it (16:9) or over it (9:16); the post is hidden | `br2.ts` | `E_FRAME`, `E_WALLET`, `settledDoc()` |
| br2 F | the follower count right of the BOT badge; the fans are little paper people with their arms up; the read-along's ground | `br2-cards.ts`, `ps-signals.ts`, `br2.ts` | `FOLLOWERS_AT`, `fanOutline()`, `paintFan()`, `FANS_SCRIM` |
| final B | no smoke or sparks past the lens (the camera stands over the brazier) | `final.ts` | `B_NO_PLUME` |
| outro | her last line in the night sky in both aspects | `outro.ts` | `lyrics()` |
| all codex figures | the fist has four knuckles, creases and its own thumb; the open hand shows four fingers | `ps-codex.ts` | `fist()`, `openHand()` |

**Recipe: a read-along on a bright or busy shot.** Prefer moving it (`place`) to clear ground. If there's none, `lyricScrim(cin.hud, cin.W, cin.H, from, alpha)` (`sections/scrim.ts`) from the section's `hud()` darkens the frame's foot under the lyrics.

## Sweep 10 (2026-11-10): the look

**Card with thickness (every codex figure and card).** The face of each card reads its own cut (the paint's alpha) and turns a narrow band at the cut into a bevel: the side nearest the fire catches it, the far side falls into shade, a fire behind leaves a warm rim and a little light through unpainted paper, and close up the fibre has relief. Nothing in it moves by itself: it only follows the lights.

- Where: `CARD_LOOK` at the top of `src/cinema/heroes/ps-codex.ts`. The before: add `&card=0` to the URL (or `--q '&card=0'` to `render/frames.ts` and `render/render.ts`).
- Wider or narrower edge: `bevelCm` (width on the card), `bevelMinPx` (the least it measures on screen, so a wide shot keeps it), `bevelMaxTexels` (the most the atlas can carry).
- Stronger or weaker: `tilt` (how far the bevel leans), `shade` (how dark the far side goes, 0 = none), `rim` (the lit side's lift, 0 = none), `thru` (light through paper).
- Fibre relief: `fibre` (depth; 0 = off), `fibreNear` and `fibreFar` (cm of card per pixel where it is whole and where it is gone).
- Known look: a small card glued on a larger one of the same paper (the flags on the tally cloth, 36 s) now shows its own cut as a faint lighter band. Lower `rim` if it reads as an outline.

**The film's shared look (sweep 10 round 2: grounding and the film curve, every shot).** One card now sits on the next: a soft warm dark where the shield lies over the body, where the man stands on the coin, under a base on the sand and under the chess pieces. The film curve gives a deeper night sky and richer firelit paper. Nothing in it moves by itself.

- Where: `FILM_LOOK` at the foot of `src/cinema/songs/stick/look.ts`; every section's `setup` lays it with `layFilmLook(ctx.cin)`. The before: add `&look10=0` to the URL (or `--q '&look10=0'` to `render/frames.ts` and `render/render.ts`).
- More or less grounding: `ao` (0 = off; above 0.5 the flags glued on the tally cloth get a halo), `aoRadius` (its reach in metres; a figure is 1.75 m; keep it under 0.1), `aoTint` (the dark's colour; black reads as soot), `contact` (the dark right under a base; 0 = off).
- More or less of the film curve: `film` (0 = the old curve; 1 burns the firelit sand orange), `filmContrast` (1.2 here; the kit's 1.35 is harder).
- One shot only: in that section's `update`, set the field on the grade every frame the shot runs, for example `cin.grade.ao = 0` (the grade is reset every frame). To try values without editing: `&lookdev=ao:0.3,film:0.8` on the URL.
- Known look: the flags on the tally cloth (36 s) take a narrow warm shade all round, as glued paper does. If it reads as an outline, set `cin.grade.ao = 0.2` in `sections/v1.ts`'s `update` while the tally sheet is up.

## Sweep 10 round 3 (2026-11-20): the critic's defects

Each fix has a flag that shows the before: `&r3<name>=0` on the studio URL (`--q '&r3dusk=0'` on `render/frames.ts`), or `&r3=0` for all of them (`r3On()` in `look.ts`).

| flag | time | aspect | what changed | file · constants |
|---|---|---|---|---|
| `dusk` | 238.1-242 | both | the fire's death: embers stay (the fire never quite reaches 0), the figures' front moon and self-light fall, a cool moon from the sea rakes the sand and throws long shadows, so the last image is one lit picture | `sections/outro.ts` · `DUSK` (`ember`, `front`, `lift`, `back`, `backDir`, `backBox`) |
| `fall` | 68.6-69.0 | both | "and you fall": the blank turns on its feet as it topples, so it falls across the lens, not straight away from it | `sections/ch1.ts` · `FALL_TURN` (rad; sign = which way), `FALL_TURN_SPAN` |
| `coil` | 103.5-105.45 | both | "cool it, let it out": one held shot trucking from the trough (E2) to the valve (E3), no cut on "let"; the WATER sign holds to just before "and it runs" | `sections/v2a.ts` · `E23_MOVE` (start after the cut on "and", land before the next cut), `WATER_HOLD` |
| `skull` | 175.6-181.3 | 9:16 | the skull line in the sky over the mind's box, off his neck, chest and spine | `sections/br1.ts` · `C_LYRIC_P` |
| `hand` | 107.6-113 | both | the smith's frosted hand: frost a lace (cover `HAND_FROST_AMT`), fingers relaxed together | `heroes/ps-forge.ts` · `HAND_FROST_AMT`, `OPEN_FINGERS_R3` |
| `beam` | 66.8-67.4 | both | chorus 1's first line cuts in `S1_LEAD` before "stick" and lands on the word in `S1_TRAVEL` | `sections/ch1.ts` · `S1_LEAD`, `S1_TRAVEL` |
| `forge` | 91.5-113 | both | the hearth as the forge's key: its fill reaches further and higher (planks and the upper wall glow near the fire, fall off away from it; 9:16's top third is wall, not black), the camera-side bounce cut to 0.45 so the smith is lit from the hearth's side | `heroes/ps-forge.ts` · `FORGE_FALLOFF` (`fill`, `reach`, `fillY`, `bounce`) |
| `laugh` | 65.2-66.3 | 16:9 | "A stick!" in the sky left of his head | `sections/pre.ts` · `P9_SKY` |
| `chess` | 137.5-140 | 9:16 | the B line inked dark on the lit square (paper theme), no pad | `sections/ch2.ts` · `B_INK_ON` |
| `bowl` | 212.2-214.4 | 9:16 | the C line on the sand below the brazier | `sections/final.ts` · `C_SAND_P` |
| `laughv` | 65.2-66.2 | 9:16 | "A stick!" in the sky above the ship and his head, off his thigh | `sections/pre.ts` · `P9_SKY_V` |
| `preroll` | 66.2-66.85 | both | ch1 S0 keeps P9's framing, so "Point a" (and its dim pre-roll) sits where "A stick!" did, in the sky; S1's hard cut takes it to its own place | `sections/ch1.ts` · `S0_SKY_ON` (reads `P9_SKY`, `P9_SKY_V` from `pre.ts`) |
| `temple` | 28.9-29.2 | both | the temple card folds flat over the last 0.3 s of S2 instead of vanishing in one frame | `sections/v1.ts` · `TEMPLE_FOLD` |
| `banner` | 91.5-95 | both | A THOUSAND YEARS AGO fits inside the banner's lit face (the fit counts the letter spacing; the first A sat on the forked tail) | `heroes/ps-forge.ts` · `BANNER_FIT` |
| `scroll` | 93.8-94.9 | both | the blueprint falls straight down out of the rip, then swings to the anvil, so it passes right of the banner, not through AGO | `heroes/ps-forge.ts` · `SCROLL_DROP_STRAIGHT` (fraction of the fall spent straight down) |
| `cage` | 123.4-128.6 | 16:9 | the chess shot's foot darkens under the read-along (`lyricScrim`), so the unsung half reads on the lit squares | `sections/v2b.ts` · `C_SCRIM` (`from`, `alpha`) |
| `card` | 194.7-197.3 | 9:16 | F's high view trucks east so the chatbot card's right border stays inside the frame through the push | `sections/br2.ts` · `F_P_TRUCK` (m) |

Recipes: make the end darker or lighter: `DUSK.back` (the sand) and `DUSK.front` (the figures); more or less ember: `DUSK.ember` (0.05-0.1; above about 0.18 flames return). The truck at "let" too fast: raise `E23_MOVE[0]` toward 0 (it starts sooner); check `tools/mvqa/campath.mts` over 102-107 (peak under 25 px a frame).

## Sweep 10 round 4 (2026-11-25): the phone frame and the dark stretches

Each change has a flag that shows the before: `&r4<name>=0` on the studio URL (`--q '&r4room=0'` on `render/frames.ts`), or `&r4=0` for all of them (`r4On()` in `look.ts`; the forge hero and `v2-pull.ts` read the same flags).

| flag | time | aspect | what changed | file · constants |
|---|---|---|---|---|
| `room` | 91.4-116 | both | the forge is a lit room: the plank wall is a two-block print (a wood tone under the black key block) that the hearth lights, bright near the fire and falling away; a soft shadowless wash keeps the far wall and floor a dim warm room; v2a's wall runs past the frame's edge; the diorama in v2b L keeps the wall, floor, tools and rule sheet as a stage set, so the match cut holds; the frost stays on the machine (no white pool on the floor); v2b opens at v2a's light and eases down | `heroes/ps-forge.ts` · `FORGE_ROOM` (`wood`, `vary`, `seam`, `grain`, `wash`, `washReach`, `washAt`, `set`, `wide`); `sections/v2b.ts` · `L_WASH`, `L_MATCH` |
| `frame` | 110.2-115.9 | 9:16 | the smith and THE MISSING RULE card both whole in the phone frame: the card stands beside him, G frames the two, the pull-back lands on the whole set with the hearth and the card inside. 16:9: the unlit card is hidden in A's wide, where it stood half outside the left edge | `sections/v2-pull.ts` · `G_CARD_P`, `L_START.p`, `L_MID.p`; `sections/v2a.ts` (the `card` and `cardAt` lines) |
| `open` | 0-8.7 | both | the film opens on a moonlit beach, not a near-black frame: before the fire the moon is the key (the sand's creases, the sea, the bowl), the sky's fill reaches the bowl's paint and the waiting warriors, and the frame is not held a stop down; all three ease to the fire's own levels as the circle opens | `sections/intro.ts` · `OPEN_NIGHT` (`moon`, `fill`, `exposure`) |
| `hit` | 66.8-67.8 | 9:16 | chorus 1's first hit inside the phone frame: S1's wide stands 2.4 m further back and wider, so the struck warrior with his flash, the whole ship and the moon are all in | `sections/ch1.ts` · `S1_CAM.port` |
| `cards` | 76.2-81.4 | 9:16 | HOW / WAS / THAT / ALLOWED? keep a margin at both edges from the first card to the last: the camera stands 0.9 m further back and pushes in 0.1 m, not 0.5 | `sections/ch1.ts` · `CARDS_CAM_P`, `CARDS_PUSH_P` |
| `sign` | 103.8-105.3 | 9:16 | WATER CARRIES THE HEAT AWAY stays whole through the truck from the trough to the valve: the sign hangs where both ends of the truck see it, a little smaller, and the truck stops 0.1 m short | `sections/v2a.ts` · `WATER_SIGN_P` (`at`, `scale`, `e3x`); `heroes/ps-forge.ts` `tags.waterAt`, `tags.waterScale` |
| `pull` | 86.4-91.4 | both | the chorus pull-back keeps the whole ship in frame: the crane rises less and pulls back as it rises, its aim holds the horizon inside the top of the frame (9:16: the aim sits between the fire and the ship, and it starts 3 m further back so the lookout is inside); a wash of sea runs from the last paper row to the horizon, so the sea meets the sky (it was a black bar that grew as the camera rose) | `sections/ch1.ts` · `S6_R4` (`from`, `to`, `aim`, `fov` per aspect), `FAR_SEA` (`z0`, `z1`, `near`, `far`, `lift`) |
| `ground` | 238.1-242 | both | the last shot's ground: once the fire is out the moon from the sea is strong enough that the sand's creases and the long shadows under the figures, the shield and the bowl carry to the last frame | `sections/outro.ts` · `GROUND.back` (replaces `DUSK.back` while the flag is on) |
| `mitt` | 112.9-118.3 | both | the smith's raised hand in the forge wide is the same cream card as his sleeve: no frost on it in the diorama, where the lace closed into a solid white | `sections/v2b.ts` · `L_HAND_FROST` |
| `moon` | 67.8-71.8 | 9:16 | "(and you fall)" sits under the moon in open sky, not across it; S2's lines keep the same place so the hand-over on the cut stays in place | `sections/ch1.ts` · `S1B_SKY_P` (in `LYRIC.S1b` and `LYRIC.S2`) |
| `frost` | 106.4-110.1 | 9:16 | the frame's foot darkens under the read-along while white frost fills it (the frost insert and F), so the unsung words read; it switches on and off on cuts only | `sections/v2a.ts` · `FROST_SCRIM_P` (`from`, `alpha`), drawn in `hud()` with `sections/scrim.ts` |

Recipes (round 4):
- **The pull-back higher or lower:** `S6_R4.*.to` (the crane's end) with `aim[1]`: the horizon must stay under the top edge by the ship's height, and the fire above the read-along at 0.88. The far sea's colour: `FAR_SEA.near` (at the last wave row) to `FAR_SEA.far` (at the horizon).
- **A 9:16 wide that must hold two things at the frame's edges** (the first hit, the cards): move the camera back along its own view before widening the lens; then check the first and last frame of the shot, since both shots drift or push.
- **The opening brighter or darker before the fire:** `OPEN_NIGHT.moon` (the sand and sea; above about 6 the warriors are brighter before the fire than after it, and the catch stops being an event), `OPEN_NIGHT.fill` (the figures' and the bowl's colours), `OPEN_NIGHT.exposure`.
- **The forge darker or lighter away from the fire:** `FORGE_ROOM.wash` (0 = only the hearth's own light; above about 4 the wall goes evenly bright and the smith stops being the brightest thing). The wall's colour: `wood`; rounder or flatter boards: `seam`.
- **The card's place on a phone:** `G_CARD_P` (its foot, forge-local metres; the smith stands at x -0.85). If you move it, check 110.5, 112.9 and 115.7 in 9:16: the card's left edge and the hearth must both stay inside.
- **The diorama's set:** `FORGE_ROOM.set` (`wall` [x0, x1, top], `floor` [x0, x1, z0, z1]); `wall`'s top is v2a's 5 m so the cut shows no edge in 9:16.


## Sweep 10 round 6 (2026-12-09): the black frames that were left

Each change has a flag that shows the before: `&r6<name>=0` on the studio URL (`--q '&r6sand=0'` on `render/frames.ts`), or `&r6=0` for all of them (`r6On()` in `look.ts`).

| flag | time | aspect | what changed | file · constants |
|---|---|---|---|---|
| `sand` | 86.3-91.4 | both | the chorus pull-back's beach is moonlit: a cool moon from the sea rakes the sand's creases and throws the two standing figures' long shadows toward the lens, rising a little as the fire gutters, so the warm circle shrinks on a cold beach, not into black (over half of the 9:16 frame was black) | `sections/ch1.ts` · `S6_MOON` (`k` [at the cut, at the end], `dir`, `at`, `box`) |
| `cut` | 91.4-92.1 | both | the cut into the forge lands on a lit room: the hearth already burns at 0.55 on the first frame and swells to full (from 0 the first frames were black: a dip to black between two lit shots) | `sections/v2a.ts` · `HEARTH_FROM` (with `HEARTH_UP`) |
| `map` | 184.1-199.8 | both | bridge 2's cards stand on a lit chart, not on black: the chart's warm wash (on in A and B only before) stays on in C, D, E and F, hung over the station the camera looks at, so the phone row, the post, the wallet and the DOCUMENTED card lie on dim painted paper with their shadows on it (9:16: the lower 45% of the frame was empty black) | `sections/br2.ts` · `MAP_WASH_K` (a share of `MAP_WASH.intensity` per shot), `mapWash(st, k, over)` |
| `shins` | 33.7-38.3 | 16:9 | "Count the warriors it could carry, / sister, we have more upon the sand" stands on the open sand under the tally board, right of the front warrior's feet and left of the stake (it ran across his shins) | `sections/v1.ts` · `S5_LYRIC` (`x`, `scale`) |
| `beach` | 229.4-230.7 | 16:9 | "We'll beat them on the beach." sits on the open sand under the fire bowl's stones, right of his sandal (it ran across the bowl's foot and stones) | `sections/outro.ts` · `A_LYRIC` (`place`, `x`) |
| `rig` | 102.27-102.7 | both | the cut into the squeeze rig lands on the settled cutaway: the cylinder's casing and the trough's lid are already lifted and the thermometer hung on the first frame, so the first thing that moves is the piston on "Squeeze" (they opened across the cut: four unsettled frames). 9:16: the thermometer, outside the phone frame there but for a strip of its edge, is hidden until the cut to the trough | `sections/v2a.ts` · `R6_RIG` (in `forge.set`'s `cut` and `thermo`) |

Recipes (round 6):
- **The pull-back's beach brighter or darker:** `S6_MOON.k` (above about 1.8 at the end the read-along's ground gets too pale; at 0 the beach is black). Longer or shorter shadows: the y of `S6_MOON.dir` (lower = longer). If the crane's framing grows, grow `box` so no shadow leaves the map.
- **Bridge 2's chart brighter or darker under the cards:** `MAP_WASH_K.C` to `.F` (0 = black, as before; above about 2.5 the chart goes evenly brown and C's warm pool under the phone line is lost). The wash hangs over each shot's camera target; B keeps it over the chart's centre.
- **A 16:9 read-along beside a figure's feet:** give the shot's `lyrics()` an `x` (the block's centre) and, if the gap is narrow at the end of a camera move, a `scale` a little under 1; check the first and last frame of the shot (`S5_LYRIC` at 33.8 and 38.2, `A_LYRIC` at 229.5 and 230.6).

## Sweep 10 round 8 (2026-12-12): the critic's run

Each change has a flag that shows the before: `&r8<name>=0` on the studio URL (`--q '&r8aztec=0'` on `render/frames.ts`), or `&r8=0` for all of them (`r8On()` in `look.ts`).

| flag | time | aspect | what changed | file · constants |
|---|---|---|---|---|
| `aztec` | 13.6-15.6 | both | after the cut on "warrior", "You're an Aztec warrior." stands in the night sky beside YOU (16:9: high, between his head and the right warrior's; 9:16: over his head, right of the moon). It kept the wide's place at the foot and lay across his shins (9:16) and his shield's feathers (16:9) | `sections/intro.ts` · `I4_CLOSE_LYRIC` (`l`, `p`: `place`, `x`) |
| `foot` | 52.3-54.6 | both | "What if they have weapons we can't picture? / Tell me then, what will you do?" stays in the night sky across the cut on "Tell", where the line already stands, and no longer drops across the fire bowl's foot and stones | `sections/pre.ts` · 16:9 `P1_LYRIC.cell` (with `P1_LYRIC_W`, `P1_LYRIC_X`, `P1_LYRIC_SCALE`), 9:16 `P3_SKY_V` |
| `bloom` | 44.1-49.4 | 9:16 | on the strip, "But if their boats are bigger, / then their weapons could be too" stands one row higher and a little left, clear of the flame's tip and the fire's bloom as the pan brings the bowl in under it. The next line now arrives with the cut on "What" (whole as the word is sung), on the night sky, instead of fading in over the bloom | `sections/pre.ts` · `P1_STRIP_V` (`place`, `x`) |
| `hop` | 181.7-183.0 | both | the envelope's shot is one eased move from the cut in to the cut to the ship: the close framing on the card settles in and goes on half-way toward the higher framing over the route's start, the lamp with it. It jumped from the one framing to the other on "ships" (a jump cut, 0.6 s after one cut and 0.6 s before the next) | `sections/br2.ts` · `ENV_MOVE` (`l`, `p`: how far toward B's framing), `envCam()`, `envMoveU()` |
| `moon` | 205.5-209.0, 235.0-242.0 | 9:16 | the paper moon's disc is out of the sky where the phone frame's edge cut it: the final chorus's wide (half a disc at the left edge) and the outro from the crane's end to the last frame (a sliver in the corner beside the title). Its glow and its light stay | `heroes/ps-shore.ts` · `update({ moonDisc })`; `sections/final.ts`, `sections/outro.ts` · `R8_MOON` |
| `verdict` | 38.3-39.7 | 16:9 | the stamp "THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN" stands on the sand under the board's foot, right of the front warrior's feet (it lay across his shins) | `sections/v1-tally.ts` · `VERDICT_L` (`x`, `y`: its centre) |

Recipes (round 8):
- **The envelope's move bigger or smaller:** `ENV_MOVE.l` / `.p` in `br2.ts` (0 = the close framing held, the route's head leaves the phone frame before the cut; 1 = all the way to B's framing, 25 px a frame in 16:9 and 48 in 9:16). Check with `tools/mvqa/campath.mts --from 181 --to 183.6` in both aspects.
- **The moon back in a 9:16 framing:** drop `moonDisc` from that section's `W.shore.update` (or frame it whole first: the disc is 0.86 degrees across, `SHORE.moonDir`).
- **A read-along's place after a cut inside one sung line:** return another look from the shot's `lyrics()` from the cut's time on (a line sung across a cut follows the look; it is not held). Keep its `place` or `x` more than 0.03 away from the next shot's look, or the next line's read-ahead will come early into this shot (`I4_CLOSE_LYRIC` against I5's; `P3_SKY_V` against `LYRIC.P4`).
- **A line that must wait for its cut** (because the look before the cut differs): add `wholeByFirst: true` to the look after the cut, so the words are whole as the first one is sung (`P1` in 9:16 after the cut on "What").
