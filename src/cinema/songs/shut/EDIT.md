# Edit map · No. 18 "Shut It Down" (video id `shut-3d`)

Storyboard: `docs/storyboard-18.md` · brief: `docs/book/18-shut-it-down.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/sd-*.ts` · live progress: `docs/progress/18-shut-it-down.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–20.26 | intro (the bowl wakes; the race to build an AI smarter than every human; the crowd's first two chants) | A | `sections/intro.ts` |
| 20.26–40.24 | v1 (the sort: one lab? the good guys? no reins; IF ANYONE, ANYWHERE … EVERYONE, EVERYWHERE; "DIES!" a stadium of black cards; you can't wall off the air) | A | `sections/v1.ts` |
| 40.24–52.06 | pre1 (the clock reads NOW; WHO? US; no miracle; the one missing card: you) | C | `sections/pre1.ts` |
| 52.06–72.20 | chorus1 (THE COUNT: the map's AI chips ringed by watchers, UNWATCHED 24 → 12; the treaty's seals; not a pause, a promise or a press release; the Earth breathes) | B | `sections/chorus1.ts` |
| 72.20–79.94 | v2 (World War II: 60–80 million, 600,000 planes; the whole stadium is the war, one section is 1%) | C | `sections/v2.ts` |
| 79.94–92.22 | rules (every rack counted; nine chips in your garage, unwatched: ILLEGAL; DO NOT PUBLISH) | C | `sections/rules.ts` |
| 92.22–103.97 | pre2 (the same questions; every empty seat fills at once) | C | `sections/pre2.ts` |
| 103.97–124.67 | chorus2 (UNWATCHED 12 → 3; the hidden site's power draw and the somberly written letter) | B | `sections/chorus2.ts` |
| 124.67–140.30 | bridge (the stands disagree on jobs, robot war and everything else, then all flip to WE'D RATHER LIVE) | D | `sections/bridge.ts` |
| 140.30–157.59 | quarter (a quarter of the cards up in the dark; the torches; everyone sees everyone; moms, dads, cops, soldiers; the march) | D | `sections/quarter.ts` |
| 157.59–182.07 | chorus3 (a cappella, then the band; UNWATCHED 0; the whole bowl becomes the Earth and breathes) | E | `sections/chorus3.ts` |
| 182.07–195.97 | outro (your instruction card's back: call, vote, march, talk; the floodlights go off; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`: the slate; what "it" is (the fixture board's TONIGHT · THE RACE TO BUILD AN AI SMARTER THAN EVERY HUMAN ALIVE · VS · EVERYONE ALIVE, the race's finish banner); the chant; verse 1's sort (THE FIX? and its three questions, NO, the reins, the air); the thesis in three parts; the pre-chorus (NOW, WHEN?, WHO?, US, NOT EASY. JUST EVERYONE., YOU); THE COUNT (the map's caption, WATCHED / UNWATCHED and its steps 24 → 12 → 3 → 0, the watchers, the power draw, the letter); the treaty; the three gestures and the real thing; World War II's checked numbers and the stadium arithmetic; the rules (FINE, eight chips, why the line is low, the recipe, DO NOT PUBLISH); the bridge's two-sided disagreements and WE'D RATHER LIVE; the quarter's CARDS UP; the outro's four asks; the number of nations; the checked facts; the end card.

## Lyric looks (director)
`look.ts` › `RALLY`: every sung word is a flip card (the kit's `card` ground: `kit/lyrics.ts` › `FLIP`, themes `cardRed` / `cardBone`, font `card`).
- The crowd's chants and "DIES!" are white on red stock.
- The narrator sung is black on bone stock.
- The narrator spoken (the intro's question, the outro's four asks) is plain roman on the printed slip (`print`).
- Each card is held up back-out with its word ghosted on the back, and flips face-out through edge-on just before its word.
- To retime the flip, change `FLIP.early` / `FLIP.land` (s); for the rock, `FLIP.rock` / `FLIP.rockT`; for the size, `FLIP.size`.
- A section only places its line (place, x, align).
- `RALLY.clearFirst` (round 3): when a line is sung straight into the next, the old line rises clear before the new one inks in (it waits the kit's `CLEAR_FIRST`, 0.2 s of the 0.4 s read-ahead), so the two never cross row over row. To go back to the kit's default hand-off, delete `clearFirst`.

## Timing (director)
`public/timing/shut-it-down.json` from `tools/align` (407/407 words from the audio); the crowd's chants and a few line starts are anchored on the vocal stem in `songs/18-shut-it-down/anchors.json` (each with its "why"). Every chorus's third chant is sung three times ("Shut it down! (Shut it down!) (Shut it down!)"), and verse 1's "DIES!" is the crowd's own line. To fix a word's time: `docs/11-editing.md` › A lyric word is timed wrong.

## A · INTRO + V1 (builder A)

Files: `sections/intro.ts`, `sections/v1.ts`, and A's helpers `sections/a-time.ts` (every hit by line text → word text, the k-th repeat; stomps from the take's kick onsets via `kickNear`; FB fallbacks are the take's own seconds) and `sections/a-pics.ts` (the stunt pictures, drawn with B's card helpers in apparent space: `race`, `labs`, `ramp`, `horse`, `bandWords`, `wallWind`; `layoutOf` says where the three bands fall in a picture). Words: copy.ts › `A_INTRO`, `A_V1` (both built from `SHARED`: it, chant, sort, thesis). Shot choice keys on `sub.frameT` (`shotAt`); every cut is a word plus a named constant at the top of the file. Pictures are black on white paper on purpose: dark grounds read as the crowd between the cards from across the field.

**Words on the stands are whole in frame while they're read (the director's rule).** `sections/a-cams.ts`: every stand shot uses `framed(pos, span, aspect, { push })`, which holds the whole picture's span of stand inside the side margins with its top under the lyric's band (`FRAME`), and a push only ever ends on that exact fit. 9:16 sees a narrower slice from across the field, so each section builds its stunt program per aspect (`stunt(portrait)`) over `STAND_U.farP` / `nearP`; the 9:16 camera stands in an aisle of the opposite stand (`aislePos`). Inside a picture, words stay inside their own band's span (`a-pics › Layout.bx`: the balcony is narrower than the front row from across the field).

**9:16 (round 2):** the camera stands in a balcony aisle of the opposite stand (`AISLE_EYE`) and frames a slice about as wide as the stand is tall (`STAND_U.farP`/`nearP`, `FRAME.ptop`/`pbottom`/`pside`), so the picture fills from under the lyric to ≈75% of the height. Narrow pictures (`a-pics › narrow`) re-flow to fit whole: three labs, one climber a side, a smaller horse, two racers a lane. Their words use the stunt's block alphabet (`a-font.ts`, 5 × 7, a card per pixel): short words in picture space, placed between the aisles (`blockTextAvoid`); the thesis and the banners' word in seat space (`seatWords` / `bandSeatWords`: every stroke one card in every row, letters pushed off the aisles). The banners show one word in 9:16 (`A_INTRO.finishShort`, `A_V1.finishShort`); the board carries the sentence. 9:16 pictures read straight from that camera (`a-cams › eye`).

### Intro · 0–≈20.26 (`intro.ts`): the bowl wakes; the race; the first chants
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| S1 wakes | 0 → "The" 3.58 | Two shots cut on the second stomp, each one min-jerk move from rest to rest: (a) at the SW pylon's foot, a slow crane up looking up its caged ladder at the lamp head as it clanks on; (b) over the SW rim, rising over the parapet as the bowl comes up into frame; the floodlights clank on pylon by pylon on the stomps (SW, NW, NE, SE; each head's banks a beat apart), haze blooming. | `RISE.a`, `RISE.b` (from, to, look0, look1), `PYLON_ORDER`, `BANK_GAP`, `DARK_EXPOSURE`; stomps `a-time › introTimes.stomps` |
| S2 race | → "than" 6.94 | The money shot (`VIEWS.opposite`, u 0.25): THE RACE wipes in on the far stand; racers a stride per beat (`raceBeats`), visors chip blue on "AI", the finish banner `A_INTRO.finish` up on "smarter". | `S2` (aim, lens), `FAR_U`; `a-pics › race`, `RACE_FINISH` |
| S3 fixture | → 10.57 (downbeat) | C's board square on: TONIGHT; THE RACE TO BUILD AN AI SMARTER THAN EVERY HUMAN ALIVE landing word by word as spoken (last word just before "alive?"), VS · EVERYONE ALIVE on "alive?"; held ≥ 2.5 s. | `S3` (lens), `board.drop(...)` in setup |
| S4 chant | → "down!" 12.48 + `S4_HOLD` | The far stand from lower down: on "Shut" the race flips to red from the centre out, SHUT IT DOWN! by "down!". | `S4`, `S4_HOLD` |
| S5 cards | → "Shut"(2) − `S6_LEAD` | Up close: from over the apron behind the far stand's front-wall rail, looking up the rake at the red cards in hands (every fan ≥ 3 m from the lens, where B's near fans hold up), a slow dolly along the wall; 14 sub-frames for smooth defocus. | `S5`, `S5_SAMPLES` |
| S6 bowl | → v1 | High over the near stand (9:16 in over its rim): on "Shut" the rest of the bowl flips red round from the far side; in the silence the cards come down (ripple, a few late). Pitched so the far rim sits under the lyric (`aimUnder`). | `S6` (crane, `top`/`ptop`), `DOWN_DUR` |

### V1 · ≈20.26–≈40.24 (`v1.ts`): the sort; the thesis; DIES; the map
Stop-time: the bars from 22.68, 26.71 and 30.74 have no stomp, and those bars are the scoreboard's (`T.bare`); the bowl's NOs land on the next stomps (`T.noLab`, `T.noGood`).
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| S1 labs | → 22.68 | Money shot: a skyline of AI labs (a chip-blue chip on each) wipes in; "reckless" flares; "company" a red padlock on the middle one; the others keep building (cranes, floors a beat). | `FARCAM`; `a-pics › labs`, `LABS` |
| S2 board | → "lab" + `Q1_OUT` | THE FIX? / CLOSE ONE RECKLESS LAB? landing on "lab". | `BOARDCAM` (lens, drop so the lyric sits under the board) |
| S3 NO | → "flag" − `RAMP_LEAD` | The ramp's camera (S3 and S4 one camera, one push): the far stand's white NO on red on the stomp, the rest of the bowl red. | `CAM.ramp` |
| S4 ramp | → 26.71 + `Q2_SLIP` | White hats and black hats racing up one black ramp from both ends to the same banner; the white hats flash on "good". | `RAMPCAM`; `a-pics › ramp`, `LEFT_JERSEYS`, `RIGHT_JERSEYS` |
| S5 board | → "bad" + `Q2_OUT` | LET THE GOOD GUYS WIN THE RACE? landing on "bad". | `BOARDCAM` |
| S6 NO | → "no" − `HORSE_IN` | The horse's camera (S6 and S7 one camera, one push): NO again on the stomp. | `CAM.horse` |
| S7 horse | → 30.74 | Muybridge's horse (black on white, four frames, two a beat), its blanket chip blue `A_V1.horse`, red reins loose; on "reins" both hats reach and miss. | `HORSECAM`; `a-pics › horse`, `GALLOP` |
| S8 board | → "If" | NOBODY CAN HOLD THE REINS (slid in on "anyone"), the caption A MIND THAT SMART WON'T JUST DO WHAT ITS MAKERS WANT landing on "grab". | `BOARDCAM` |
| S9 thesis | → "everyone" − 0.3 | The far stand turns white; IF ANYONE (balcony) on "anyone", ANYWHERE (back) on "anywhere", BUILDS IT (front) on "builds", each set letter by letter round the aisles (below). 16:9 sits the stand under the line's two lyric rows (`THESIS_TOP`). | `FARCAM`, `THESIS_TOP`; the phrases split from `A_V1.thesisIf` at its commas |
| S10 reverse | → "DIES!" 35.28 | The near stand from the far one, held: EVERYONE on "everyone", EVERYWHERE on "everywhere"; on "everywhere" the rest of the bowl lifts blank cards too (`EVERY_UP`). | `CAM.money`, `THESIS_TOP`; 9:16 span `a-cams › STAND_U.nearP` |

**The thesis stunt is lettered round the aisles** (sweep 2026-10-30 #4; `v1.ts › THESIS_LETTERS`, false = the old squeezed layout, whose aisles ran through letters and whose tunnel mouths ate them: "IF A▮NVONE", "ANYWHER E"). Every letter's box sits on cards only, and a dynamic programme over the letters' columns (`a-font › placeLetters`) prices the gaps: the aisles go to the word gaps and to copy.ts's `A_V1.thesisSplits` (ANY|ONE, ANY|WHERE, EVERY|ONE, EVERY|WHERE: an aisle there reads as one word parted) first, a wide aisle or a tunnel mouth inside a word costs the square of its width, a gap that would leave one letter alone costs `lone`, the other gaps stay even. 16:9: `a-pics › stuntLine`, constants `LINE` (the letter gap follows the band's thinnest aisle, `even`; the letters widen together over `stretch`, priced by `size`; under 0.8 they break up on the grid); 9:16: `a-font › seatLine` in seat space, constants `SEAT_LINE` (`stairs` = an aisle's apparent width in seats), the 9:16 near span moved a third of a section (`STAND_U.nearP`) so EVERY | ONE and EVERY | WHERE fall on whole sections. The trailing commas are dropped when lettered (the lyric carries them). Now 16:9 reads IF ANYONE / ANY WH ERE (WHERE can't fit one section: its tunnel aisle falls between H and E) / BUILDS IT, EVERY ONE / EVERYWHERE; 9:16 IF ANY ONE / ANY WHERE / BUILDS IT, EVERY ONE / EVERY WHERE.
| S11 DIES | → "It" 36.20 | A hard cut on the crowd's "DIES!" to high over the far rim: every card in the stadium black whole on the cut's first frame (a `snap` cut flip, no turn: the frame before stays the clean EVERYWHERE; `DIES_EDGE` 0 moves cut and cards together), held, a slow push (no camera shake). | `DIESCAM`, `DIES_PUSH`, `DIES_EDGE` |
| S12 map | → "problem" − `EARTH_CUT` (0.35) | B's world map (`paintWorld`) flips in on the far stand (gaps closed; 9:16 shows the old world at true shape, `MAP_WIN`), one country walled in red; the slow push rests on the cut (round 3, cam-b: it ran on to "problem" and was cut mid-move). | `a-pics › wallWind`, `WALL_LL`, `MAP_WIN`, `EARTH_CUT` |
| S13 board | → "wall" − `Q3_BACK` | THE FIX? / BAN IT AT HOME? on "problem", the caption IF IT'S LEGAL ANYWHERE, SOMEONE BUILDS IT THERE. | `BOARDCAM` |
| S14 wind | → pre1 | The map: the wall rises on "wall"; the wind's white streamlines cross every border and the wall from "off", a step a beat. | `wallWind` |

### Shared heroes (A): THE STADIUM and THE NATIONS
`heroes/sd-stadium.ts` (re-exports `sd-stadium-map.ts`, `sd-stadium-light.ts`; parts in `sd-stadium-parts.ts`) and `heroes/sd-seals.ts`; their full API is in each file's header.
- Bowl: metres, y up, field centre = origin, north (scoreboard) = −z. 100 sections × 25 rows × 40 seats in three bands (band 0 lower front 1–27, band 1 lower back 28–61, band 2 upper 62–100). `SEATS` (pos, yaw, sec, row, col, tier, band, u, v, tread), `seatIndex`, `seatFrame`, `bowlPoint(u, v)`, `SECTIONS`, `AISLES`, `TUNNELS`, `GATES` (band 0's aisle feet: steps down the front wall), `TRACK`, `FIELD`, `BOWL`.
- `Stadium.get(cin)` once; every update `st.attach(ctx.group)` then `st.pose(cin, sub.t, { banks, haze, beams, sky, city, near, wet })`. Banks: `bankOn`, `bankOff`, `bankLevel`; pylons NE, SE, SW, NW, four banks each. Shared light for custom shaders: `SDL_U` + `SDL_GLSL` (`sdlShade`, `sdlShadeV` with `seatVisibility()`, `sdlFog`), `setExtraLights`.
- `boardFrame` (C's board), `VIEWS` (opposite, aerial, pylon, pitchside, rowLevel, seatPOV, board).
- Nations: `NATIONS`, `nationOfSection`, `NATIONS_SPREAD`, `sealColors`, `sealPixels`, `drawEmblem`, `drawBanner`, `drawWaxSeal`, `drawBadge`.

### Recipes (A)
- **Move a hit:** the word lookups are in `a-time.ts`; the shot edges are the constants at the top of `intro.ts`/`v1.ts` (e.g. `Q1_OUT`, `S4_HOLD`).
- **Change a question, the thesis, the banner:** copy.ts › `A_V1`/`A_INTRO` (they read `SHARED`; the thesis splits at its commas into one phrase per band).
- **A picture reads wrong:** its painter is in `a-pics.ts`; keep a line of text inside one band (`bandWords`), and prefer black marks on white paper.
- **Floodlights:** `intro.ts › banks()` and `PYLON_ORDER`; a bank is `bankOn(t, tOn)`; all banks 0 leaves only the sky's glow.
- **Re-render A's moments:** `npx tsx render/frames.ts --video shut-3d --at 1.5,3.0,6.5,9.8,12.5,13.5,16.6 --out /tmp/a` and `--at 21.7,23.7,24.9,26.5,29.9,31.6,33.4,35.5,39.6`; add `--w 1080 --h 1920`. Long runs: build a snapshot (`npx vite build --outDir <dir> --emptyOutDir`, `npx vite preview --outDir <dir> --port 5241 --strictPort --host 127.0.0.1`) and pass `--base http://127.0.0.1:5241`.

## B · CHORUS1 + CHORUS2 (builder B)

Files: `sections/chorus1.ts`, `sections/chorus2.ts`, and B's helpers `sections/b-time.ts` (every chorus word by line text → word text, the n-th repeated line, the k-th repeated word; FB = chorus 1's seconds + each chorus's offset), `sections/b-chorus.ts` (the CHOREOGRAPHY: what every card in the bowl does on which word, as card-section layers and waves; the regions; the scoreboard's program), `sections/b-pics.ts` (the PICTURES, laid out band by band on the far stand: chant, treaty, signature, seals, tick, the three gestures, the letter, the meter; per-seat `sealOfSeat`, `oceanOfSeat`; E imports them too), `sections/b-cam.ts` (eases; `moneyShot` = A's `VIEWS.opposite` with headroom for the lyrics, climbing and widening in 9:16). Shared heroes: `heroes/sd-cards.ts` (+ `-picture`, `-geo`, `-glsl`) and `heroes/sd-map.ts`. Words: copy.ts › `B_CARDS` (the stencil), `B_CHORUS` (the stunt's words, the board's captions; built from `SHARED`). Shot choice keys on `sub.frameT` (`shotAt`); every cut is a word plus a named constant at the top of the section file.

### Shared hero: THE CARD SECTION (`heroes/sd-cards.ts`; full API in its header)
- **One per film:** `const cards = CardSection.shared(ctx.cin)` in setup; `cards.attach(ctx.group)` then `cards.update(cin, sub, frame)` every sub-frame. A two-sided card (40 × 34 cm) in each of A's 100,000 seats, held by its fan; lit by A's floodlights (SDL_U, with A's per-seat pylon visibility); fans within 18 m sculpted (hands round the card edge, hair, knit, hoods, ponchos, the stencilled `SEC 37 / ROW 12 · SEAT 9` on the back), the rest as mid or far fans by on-screen size, one frustum-culled draw per section.
- **Pictures** (`cards.picture(region, p => …)`, one cell per card): `fill`, `rect`, `text` (Big Shoulders via kit/fit.ts, thresholded; `stretch` widens it to fill its band), `shape`, `disc`, `ring`, `poly`, `line`, `blit`, `swap`. Inks `INK.*` (red, white, black, chip, gold, green, orange, violet, sea, land, ice, stock); `CLEAR` keeps what's below; `DOWN` lowers the cards. Regions `{ u0, u1, v0, v1, tiers, secs, from, gaps, name }` (`from` = read straight from there, `cardsEye(u)` = the money shot's platform; `gaps: false` runs a picture across the promenade and balcony; names key a shared cache: prefix them with your section).
- **Per frame** `{ base, layers, waves, up, stand, missing, fillEmpty, lights, eye, life }`: layers `{ t0, region, picture | (t) => Picture | ink | fn(seat), flip, clean, tight }` (only cards whose ink changes flip; flips `cut`, `ripple`, `wipe`, `rows`, `ring`, `scatter`, `round`, `world`); `cards.wave(t0, lapsPerSec, { laps, startU, dir, span, amp, width, ink, band })` (up to 4); `cards.holdersUp(f, t0, dur, from)`, `cards.standing(f, …)`. Frames: `regionCentre`, `picturePoint(region, px, py)`, `seatCard(i)`, `inkAt(i)`. Grade for card shots: `CARD_GRADE`.
- Knobs: `FLIP_DUR` 0.2 s, `RAISE_DUR` 0.42 s, `HOLD` 0.76 m (sd-cards.ts); card size `CARD_W/CARD_H` (sd-cards-geo.ts); latecomers 1.2 %, wrong colours 0.2 % per layer, empty seats 0.5 % (CardOpts); the shade on fans behind a raised card (sd-cards-glsl.ts › `vShade`). Sweep 7: the near fans' hands (sd-cards-geo.ts › `HAND_NEAR`: one hand round the edge, four touching fingers on the face, the heel of the hand at most `out` 2.4 cm past the edge) and the cards' sideways drift and sway (sd-cards-glsl.ts › `ROW_DRIFT`: smooth along each row, so neighbours drift together and the ≈8 cm between their cards stays clear for their hands; random per-seat offsets put two neighbours' hands palm in palm).

### Shared hero: THE COUNT's MAP (`heroes/sd-map.ts`)
- `const T = countTimes(ctx.clock)` (see per chorus, the hang on each chorus's second "down!)", chorus 2's pulse and circle); `unwatchedAt(t, T)` 24 → 12 → 3 → 0 at the hangs (C's `board.count`).
- `paintWorld(p, rect?, { lon0, lon1, lat0, lat1, sea, land, ice })`; `paintCount(p, t, T, { only, flash, redUntil, earth })`; `mapLayer(cards.picture(region), T, opts)` → `(t) => Picture`.
- Data: `CLUSTERS` (24: every continent; the last three on small islands of no real country), `SITES`, `HIDDEN` (22, the Indian Ocean island), `ringInks(site)` (five nations' seal colours); Miller projection (76 N … 55 S); the slide and the rings' timing `SLIDE`.

### CHORUS 1 · 52.06–72.20 (`chorus1.ts`): THE COUNT begins, UNWATCHED 24 → 12
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| S1 chant | 52.06 → "(Shut" − 0.08 | The money shot: the far stand flips from the Earth to SHUT / IT / DOWN! from its centre out on "Shut", by "down!" | `moneyShot`, `HEADROOM`; b-chorus `CHANT_RIPPLE` |
| S2 echo | → "Every" − 0.12 | From the NW pylon: the echo runs the red round the bowl both ways, the whole bowl red by "down!)" | `VIEWS.pylon(3)`; `ECHO_ROUND` |
| S3 map | → "chip" + `MAP_HOLD` | The money shot from higher: the far stand wipes into the world map, 24 chip clusters haloed red; they flash on "chip" | `MAP_HOLD`; sd-map `FLASH` |
| S3b board | → "see" − `RINGS_LEAD` | The board square-on, every row filled (sweep 7: the head and both long rows stood empty, an unfinished panel): THE COUNT · EVERY AI CHIP THAT COULD BUILD A SMARTER AI · GOAL: UNWATCHED 0 · WATCHED 0 · UNWATCHED 24 · COUNTED BY WATCHERS FROM MANY NATIONS | board framing in `update`; the program `b-chorus › chorusBoard` (`BOARD_RINGS_LAG`), words copy.ts `B_CHORUS.board1` (`head`, `goal`, `map`, `rings`) |
| S4 rings | → `RINGS_END` | Long lens on the map's east: clusters slide into their sites on "see", the watchers' rings close seat by seat | `RINGS_AT`, `RINGS_FOV`; sd-map `SLIDE` |
| S5 hang | → "Every" (nation) − 0.1 | The board's score row: 24 lifted, 12 hung on the crowd's "down!)"; WATCHED 12; COUNTED BY WATCHERS FROM MANY NATIONS | b-chorus › `chorusBoard` |
| S6 seals | → "sign" − 0.12 | From the SW pylon: every section raises its own nation's seal, round from the far stand | `SEALS_ROUND` |
| S7 treaty | → "Not" − 0.1 | The money shot (16:9 from inside the crowd): THE TREATY; the signature on "sign", five seals stamped on "mean", the tick on "it"; S7 and S8 are one camera and one slow push ("sign" → third "Shut"); 16:9 holds the stand low enough that the two-row "Not a pause, … / release" hangs in the sky over it (round 3) | `TREATY_FOV`, `TREATY_HEADROOM`; b-pics `treatyPic`, `signaturePic`, `sealsPic`, `tickPic` |
| S8 not | → "Shut" (3rd) − 0.1 | S7's camera, still pushing: PAUSED · BACK SOON on a lab door, WE PROMISE / TO BE CAREFUL with crossed fingers, FOR IMMEDIATE RELEASE; each face down (blank backs) on the next stomp. BACK SOON is white on the black door: in 16:9 the door is the two sections round the middle aisle, BACK and SOON (PAU | SED on the sign) each in its own section hugging the aisle; 9:16 the same sections, the words lettered on their seats (sweep 2026-10-31 #48: PA▮SED, BA▮CK); every line of the three gestures is lettered round the aisles (Per aspect › The stunts' words) | `LEAD`; b-pics gestures, `PAUSE_ON_SECTIONS`, `PAUSE_MARGIN`, `PAUSE_DOOR`, `PAUSE_SUB`, `STAND_*`; layout `secs` (`SEC_MIN`, `SEC_TRIM`) |
| S9 crane | → "And" − 0.1 | From behind a west-stand row, already looking across at the far stand: one slow min-jerk crane up into the haze, the far stand red, three echoes as waves | `CRANE` (rise, toField); `ECHO_WAVE` |
| S10 earth | → 72.20 | Rising off the money shot: the red lifts (the clusters' halos too), the rest of the bowl the Earth's ocean and cloud, one breath round on "world" | `EARTH_RISE`; `BREATH`, `EARTH_ROUND` |

### CHORUS 2 · 103.97–124.67 (`chorus2.ts`): UNWATCHED 12 → 3; the island and the letter
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| S1 chant | 103.97 → "(Shut" − 0.08 | From the SW pylon's platform: SHUT / IT / DOWN! | `VIEWS.pylon(2)` |
| S2 echo | → "Every" − 0.12 | From the NE pylon looking south: the red runs away round both sides | `VIEWS.pylon(0)` |
| S3 map | → "chip" + `MAP_HOLD` | High over the west rim: the map wipes in (right to left), the clusters flash | `moneyShot(from v 0.98)` |
| S4 board | → "see" − `RINGS_LEAD` | The board square-on, every row filled as in chorus 1 (THE COUNT, the map's name, GOAL: UNWATCHED 0, WATCHED 12 · UNWATCHED 12, who counts) | `BOARD_CAM.face`; the program `b-chorus › chorusBoard` |
| S5 rings | → `RINGS_END` | The map's west (lines low over the track): the Americas', Europe's and Africa's clusters into their sites | `RINGS_AT`, `RINGS_FOV` |
| S6 hang | → "Every" (nation) − 0.1 | The score row from the side: the 3 hung crooked; WATCHED 21 | `CROOKED` |
| S7 meter | → "mean" − 0.1 | From a crane over the pitch looking north (9:16 its narrower slice): UNEXPLAINED POWER DRAW on the board over the north end's meter, needle into the red | `NORTH_SHOT`, `METER`; b-chorus `NORTH_EYE`, `NORTH_U` |
| S8 island | → "Not" − 0.1 | The map's Indian Ocean: the island pulsing gold (lines low) | sd-map `HIDDEN`, `T.pulse` |
| S9 gestures | → "press" − `GEST_CUT` | From the pitch: the north end flips the gestures up and face down under the board's caption | `GEST_CUT` |
| S10 letter | → "Shut" (3rd) − 0.1 | The money shot: the sealed letter, wax of five nations, labelled A SOMBERLY WRITTEN LETTER; 16:9 holds the stand low so "release" hangs in the sky (round 3) | b-pics `letterPic`; `LETTER_FOV`, `LETTER_HEADROOM` (with S11) |
| S11 ring | → "And" − 0.1 | 16:9 stays in the letter's seat inside the crowd, easing in toward the island: the map back, the bowl red, three waves; the island ringed red on the last "down!)" | `RING_PUSH`; sd-map `T.circle` |
| S12 breathe | → 124.67 | High over the west, turning: the red lifts, the ocean round the map, the breath both ways | `BREATHE_AIR`; `BREATH2` |

### Per aspect (round 2)
- **9:16 re-flows every picture** (`planFor(portrait)` in each section): the far stand's pictures are laid out in the frame of the 9:16 money shot (sd-cards `Region.view`: a seat's cell is where it lands in that camera's frame, so every band spans the frame's width), shot from the opposite balcony's aisle with A's `framed` (a-cams), the stunt from just under the lyric to about 75% of the height. The north end's pictures in chorus 2 are likewise laid out in the 9:16 crane's frame (`NORTH_SPAN_P`). The map's 9:16 window is A's (Europe, Africa, Asia: `MAP_WIN.p`).
- **16:9 from inside the crowd:** the map, the treaty and the letter are shot from low in a seat of the opposite stand (`crowdShot`, `CROWD` in b-cam.ts): the seats right by the lens empty, two rows down the fans' raised cards and one head soft along the foot of the frame (`missing`, `down` passed to cards.update); 32 lens samples on those shots (`CROWD.samples`: 16 stepped the soft cards into copies).
- **Tunnel mouths:** the 16:9 far stand is centred at u 0.279 (`FAR_C`, `FAR_U`) so the words of bands 0 and 2 sit between their vomitories (content `CONTENT_WIDE`); band 1's words keep above its front-row tunnels (b-pics `BAND1_TUNNEL`). The 9:16 slice `FAR_SPAN_P` holds none in bands 0 and 2.
- **Picture layouts:** painters read a picture's measured bands and content span (`laidOut`, `layoutOf`); a picture without one uses `BANDS_Y` and `CONTENT` (E's chorus 3).
- **The chant dodges the aisles** (b-pics `CHANT_DODGE`, `CHANT_SLIDE`, `CHANT_NARROW`, `CHANT_SPLIT`): on a measured layout each word of SHUT / IT / DOWN! keeps its size and band but slides and narrows to where its strokes lose least to the aisles (a stroke across an aisle costs `CHANT_SPLIT` cells), so an aisle falls between letters: before, SHUT's T lost its left arm in 16:9 ("SHUI", 52.9-53.6, 64.8-67.0) and IT's T was split by 9:16's middle tunnel aisle. Chorus 3's pictures have no measured layout and are unchanged.
- **The stunts' words are lettered round the aisles** (sweep 2026-10-31 #48; b-pics `STAND_LETTERS`, false = the typeface across the band as before): THE TREATY, WE PROMISE / TO BE CAREFUL, FOR IMMEDIATE RELEASE, A SOMBERLY / WRITTEN LETTER (and in 9:16 PAUSED · BACK SOON) lost letters wherever an aisle or a tunnel mouth fell ("THE TREA▮TY", "PROM▮ISE", "REL▮ASE", "A S▮MBERLY"). Every painter's line goes through b-pics `standWords`:
  - **16:9** (a measured layout carries `cells`): set letter by letter as the thesis (a-pics `stuntPlan`), every letter's box on cards, the aisles only in the word gaps and at copy.ts `B_CHORUS.splits` (syllables: TREA|TY, PROM|ISE, CARE|FUL, IM|ME|DI|ATE, RE|LEASE, SOM|BER|LY, WRIT|TEN, LET|TER, PAU|SED). Spacing `STAND_LINE` (a tight 3-cell letter gap, a split kept to a letter gap's width: `splitSoft: false`; holes only straight up and down, `holeDiag: false`, because the far stand's curving front rows step across the picture's rows in diagonal seams). Each line tries heights from its box down to `STAND_ROWS.min` and widths `STAND_STRETCH`, centred on its box or on the band's rows that run the whole span (the north end is an arch from the pitch), and takes the best score: each aisle inside a word 1 (`nonSplit` 10 off a split), less `size` × height and `width` × stretch, plus `cost` × the layout's price. The press release's heading takes two bands (copy.ts `releaseTall`: FOR IMMEDIATE / RELEASE, the type in band 0).
  - **9:16** (b-chorus `SEAT_WORDS_P`; chorus3 `GESTURES_LETTERED`): the words are left out of the picture and lettered on the band's seats in the stunt's block capitals, a card per stroke (a-font `seatLinePlan`, as the 9:16 thesis and bridge), over the picture: `seatInks` gives every seat's ink and the layers take it as `fn` (b-chorus `seatFace`). Spacings `STAND_SEAT` in turn (SEAT_LINE's, then the font's one-card gap, then the alphabet's narrow cut a-font `G4`: CAREFUL is one card wider than a section at the tightest), the first with no aisle off a split. PAUSED and BACK SOON sit on the sign's and the door's own sections (the `span` of `standWords`).
  - **Chorus 3** (`chorus3.ts › GESTURES_LETTERED`): 16:9 all three gestures on the far stand's measured layout; 9:16 laid out in the gestures shot's own frame (a view region `chorus3/far-p`, the camera at the push's middle: they ran off the tall frame, "VVE PROMISE").
  - Now 16:9: THE | TREA|TY; WE | PROM|ISE; TO | BE | CARE|FUL; FOR | IMME|DIATE; RE|LEASE; A | SOM|BERLY; WRIT|TEN | LETTER. 9:16: THE | TREATY; WE | PROMISE; TO BE | CAREFUL; FOR | IMMEDI|ATE; RE|LEASE; A SOM|BERLY; WRITTEN | LETTER; PAU|SED, BACK | SOON.
- **9:16's rest of the bowl leaves the far view out** (`Region.notIn`, b-chorus `chorusRegions`): the money shot's view sees past `FAR_SPAN_P`, and `others` (the red echo after each chant, the seals, the ocean) used to repaint those seats, so the chant read SHU / I / DOWN! from the first echo on (53.3 and 64.8-67.0; sweep 2026-10-30). Any new 9:16 region cut round `FAR_SPAN_P` should take `notIn: far` too.

### Recipes
- **Change a stunt word** (SHUT / IT / DOWN!, THE TREATY, PAUSED, BACK SOON, WE PROMISE / TO BE CAREFUL, FOR IMMEDIATE RELEASE, the letter's label): copy.ts › `B_CHORUS`; the painter in `b-pics.ts` letters it round the aisles (`standWords`). A new long word wants its syllables in `B_CHORUS.splits` (an aisle may part it there and nowhere else). Restart the no-reload server, then re-render the shot in both aspects.
- **Move a flip:** the layer's `t0` in `b-chorus.ts` (`chorusLayers` / `chorus2Layers`) is a word from `b-time.ts` minus a named lead (`LEAD`, `CHANT_RIPPLE`, `ECHO_ROUND`, `SEALS_ROUND`, `EARTH_ROUND`).
- **Move a cut:** the `cuts` list in the section's `shotAt` (each a word ± a named constant).
- **Change a caption on the board:** `chorusBoard` in `b-chorus.ts` (words from `B_CHORUS.board1` / `board2`).
- **The count's numbers:** sd-map `CLUSTERS` (which chorus brings each in, which site) and `unwatchedAt`; the hang times are the crowd's "down!)" (`countTimes`).
- **A picture reads crooked from a camera:** its region's `from` must be that camera's position (`cardsEye(u)` for the money shot; `NORTH_EYE` for chorus 2's north end).
- **The cards look washed or salmon:** keep `CARD_GRADE` (low bloom and halation, saturation 1.3).
- **A lyric row sits on a stunt word** (16:9, from inside the crowd): raise the shot's headroom (`TREATY_HEADROOM` in chorus1, `LETTER_HEADROOM` in chorus2; b-cam `crowdShot`'s 4th argument, a fraction of the frame: higher = the stand lower in frame). A two-row line needs about +0.07 over the default -0.045.
- **A white word on a dark shape loses letters:** its text box must stay inside the shape (white on the white cards round it vanishes), e.g. `PAUSE_SUB` inside `PAUSE_DOOR`; and lay the picture out on the region's measured bands (`laidOut(p, layoutOf(...))`, as `chorusPictures` and chorus 3's `PAUSE_MEASURED` do) so its shapes span whole sections, aisle to aisle.

### Re-render
```bash
npx tsx render/frames.ts --video shut-3d --at 52.9,55.4,57.0,59.9,61.9,65.3,68.9 --out /tmp/b-c1 --sheet
npx tsx render/frames.ts --video shut-3d --at 104.5,107.8,111.6,114.7,118.7,121 --out /tmp/b-c2 --sheet
```
Add `--w 1080 --h 1920` for 9:16. QA: `npx tsx render/qa-fit.ts --video shut-3d --from 52 --to 72.2` and `--from 103.9 --to 124.7` (both aspects).

## C · PRE1 + V2 + RULES + PRE2 (builder C)

Files: `sections/pre1.ts`, `v2.ts`, `rules.ts`, `pre2.ts`, and C's helpers `sections/c-time.ts` (every hit by line text → word text; `preTimes(ctx, 'pre1' | 'pre2')`, `v2Times`, `rulesTimes`; FB fallbacks are the take's own seconds), `sections/c-world.ts` (`CWorld`: A's stadium, B's shared card section, the board, the seat card at YOUR seat `GAP` = SEC 37 · ROW 12 · SEAT 9, D's people; slow loads finish in the section's `prepare()`), `sections/c-pics.ts` (the stunt pictures, drawn with B's helpers: `wordPic`, `earthPic` (an orthographic globe on B's coastlines), `usPic`, `planesPic` / `planesInk`, `onePercentPic` / `onePercentInk`, `racksPic`, `garagePic`, `verdictPic`, `pagePic`; regions `NORTH` (the north end's middle under the board, read from the south platform), `FAR` / `FAR_ROUND` (the east stand, read from the west platform; ROUND keeps the gaps so a globe reads round); `stands(portrait)` gives each aspect's set (9:16 draws on the middle of each stand), `regionFov(...)` fits a lens to a picture, and `TOP_INSET` keeps words in a stand's top band inside its middle (the upper tier is farther from the lens, so it covers less of the picture's width)). Words: copy.ts › `C_SEATCARD`, `C_PRE1`, `C_V2`, `C_RULES`, `C_PRE2` (facts from `SHARED.pre`, `SHARED.ww2`, `SHARED.rules`, `SHARED.count`). Shots key on `sub.frameT` (`shotAt`), each cut a word plus a named constant at the top of its file. The board's program (what each slot says, when) is in each section's `setup()`.

### PRE1 · ≈40.24–52.06 (`pre1.ts`)
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| C1 clock | → "when?" 41.82 | The long lens from the south platform on the board's clock: every numeral NOW; the hands spin and stop on "when?". | `CLOCK_FOV`, `SPIN` |
| C2 when | → "If"(2) + `LEAD2` | A hard cut on "when?" to the board over the north end, which flips WHEN? from the centre out; a slow creep in. 9:16: C2–C4 are one framing of the north end with one push ("when?" → "It"). | `WHEN`, `northPushP` |
| C3 who | → "who?" − `US_CUT` | Cut in on the north end: WHO? wipes across it. | `WHO_FOV`, `WHO_AT` |
| C4 us | → "It" 44.58 | In the aisle beside a south-stand row of D's people: on "who?" they point at themselves; the north end beyond answers US. | `ROW` (seats, camera), `US_AT` |
| C5 board | → "world" 46.84 | The board from a crane over the north end of the field: the fixture's race line tips out, NOT EASY. JUST EVERYONE. pushed in on "miracle" (the board doesn't repeat the sung line). | `CRANE`, `MIRACLE_AT`, `NOTEASY_LEAD` |
| C6 earth | → "live" 47.82 | The money shot (west platform): the east stand flips into the Earth on "world" but for YOUR card; one slow push toward the hole. | `EARTH`, `MONEY`, `FIND` (zoom, toGap; per aspect) |
| C7 gap | → "means" 48.56 | From above and behind: YOUR empty seat, the card lying on it with the slip (SEC 37 · ROW 12 · SEAT 9 · YOU); D's people either side with their cards up. | `GAPCAM` (sweep 7: fov 29 / 44, so the neighbours' near shoulders no longer fill both thirds as grey blobs; a camera further back or straight down can't see the card past YOUR seat's own back), `NEIGHBOURS`, `BEHIND` |
| C8 pov | → "you" + `POV_TAIL` | Point of view: your hands come up, pick the card up and lift it on "you" (one flowing move); the head makes one eased tilt from the seat to the far stand (round 3: 48°, 9:16 41°, over 1.18 s, finishing a beat after the card and resting before the cut; 37 / 40 px a frame at 1080 / 1920 tall, was 52 / 58). | `POV` (pick, lift, look, pitch0 / ppitch0, pitch1 / ppitch1, fov), `POV_TAIL` |
| C9 whole | → chorus 1 | The money shot: YOUR card flips up, the Earth whole; a slow crane up and back. | `LAST_CARD`, `PULL` |

### V2 · ≈72.20–79.94 (`v2.ts`)
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| V1 poster | → "sixty" 73.30 | The south platform on the north end and the board: a home-front poster (white aircraft on sea blue, a step a beat) on "World"; WORLD WAR II on "Two". Searchlights (sweep 7: the board stood small in a flat empty sky, the plainest board in the film): four wartime searchlight beams stand up into the haze from the city beyond the north end through the whole verse, the inner pair either side of the board, the outer pair leaning in to cross high over it, each sweeping slowly. | `POSTER`, `POSTER_RIPPLE`; `c-pics › PLANES`; `SEARCHLIGHTS` (heroes/sd-searchlights.ts: `beams`, `width`, `power`) |
| V2 numbers | → "planes" 75.76 | V1's camera, one min-jerk push from "World" to "million" + `POSTER.settle` (2.4 s, round 3): 60–80 MILLION MOBILIZED on "million", 600,000 AIRCRAFT on "thousand". | `POSTER` (boardFov, settle), `CUE` |
| V3 bowl | → "war." 76.82 | High over the south rim: the formation spreads round the whole bowl on "planes" (a card a plane). | `AERIAL`, `SPREAD` |
| V4 whole | → "one" 78.40 | The platform wide: 600,000 PLANES = THIS STADIUM FULL, SIX TIMES OVER (cap), OUR ARITHMETIC ON THE BOOK'S FIGURES (the NEXT panel), THE WHOLE STADIUM = WORLD WAR II on "war.". | `WIDE`, `CUE` |
| V5 one | → "percent" + `ONE.cut` | The platform wide held: every section dark (black) but sec 62 under the board, holding a little ringed world map with seats to spare. | `ONE` (sec) |
| V6 close | → rules | A hard cut in to board and section, a slow creep: ONE SECTION = 1% on "percent", STOPPING THE RACE: LESS THAN 1% (red) on "same"; the lyric beside the board. | `ONE` (fov, cut, creep) |

### RULES · ≈79.94–92.22 (`rules.ts`)
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| R1 racks | → "count" 82.80 | The money shot: a row of chip-blue server racks on "chips", watchers in seal colours walk in on "watchers", the racks numbered from "rival". | `MONEY`, `RACK_IN`, `WATCH_DUR`, `RACK_TAIL`; `c-pics › RACKS` |
| R2 count | → "Nine" 84.04 | The board: THE RULES and the count, on "count" (the board doesn't repeat the sung rule); 9:16 wide enough that the whole face stays in frame through the push (round 3). | `CRANE` (pfov, ppush for 9:16) |
| R3 garage | → "Illegal" 87.12 | The north end under the board: a garage, door up, eight finned chips each tagged FINE; the ninth slides in on "Nine"; 8 TOP AI CHIPS (2024'S BEST) on "chips"; the red ring on "unwatched?". 9:16's sign is `C_RULES.garageP` (GARAGE: YOUR GARAGE was unreadable in the slice); the lyric sits under the stand in 16:9 and low over the pitch in 9:16 (R3 and R4, round 3). | `NORTH_SHOT`, `NINE_DUR`, `RING_DUR`, `NORTH_LYRIC` |
| R4 silence | → "A" 88.20 | The band stops: NINE, UNWATCHED: / ILLEGAL in one flip; NOBODY KNOWS THE FATAL NUMBER, SO THE LINE IS SET LOW on "flat"; the garage's framing held still (one camera with R3). | `NORTH_SHOT.silenceFov` |
| R5 recipe | → pre2 | The money shot: the journal page RECIPE: A SMARTER AI typed in row by row; on "publish" the red stamp DO NOT PUBLISH in one flip (no camera kick). | `TYPE_TAIL`, `MONEY` |

### PRE2 · ≈92.22–103.97 (`pre2.ts`)
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| Q1 clock | → "when?" 93.78 | From the north end of the track straight up at the clock through the haze; the hands spin to "when?". | `UP`, `SPIN` |
| Q2 when | → "If"(2) + 0.2 | From the SW pylon's platform: WHEN? on the north end (drawn for the pylon's eye). | `PYLON` |
| Q3 who | → "who?" 95.76 | The money shot: WHO? on the east stand. | `MONEY` |
| Q4 us | → "It" 96.48 | Q3's camera, still pushing slowly in: US with an arrow either side pointing down at the stand itself. | `MONEY.push`, `US_AT` |
| Q5 board | → "world" − 0.05 | Up at the board from the track: NOT EASY. JUST EVERYONE. | `BOARDUP` |
| Q6 earth | → "means" 100.48 | From high in the west stand: the Earth (the Americas) full of empty seats. | `EARTH`, `HIGH`, `GAPS` |
| Q7 sit | → "you" + 0.08 | From behind: a nurse, a kid and their mum, a farmer sit down into the gaps (min-jerk drops, staggered), carrying their cards at the chest, and lift them round "you" (a touch of overshoot). Sweep 7: the card used to lie on a lap fixed to the chest while the body folded (the thighs swung up through it, the hands held nothing), and the kid's card sat between his neighbours' raised forearms: the adults either side sit a little wide (`SIT.spread`). | `SITTERS`, `SITCAM`, `SIT` (`carry`, `spread`) |
| Q8 whole | → chorus 2 | Every gap fills at once (`fillEmpty`) and the Earth is whole; a slow pull back. | `PULL` |

### Shared heroes (C): THE SCOREBOARD and THE SEAT CARD
`heroes/sd-board.ts` and `heroes/sd-seatcard.ts`; full API in each file's header.
- **Scoreboard** (frame: origin = the face's bottom centre, +z to the field; 30 × 14.6 m face, the NOW clock on top, a NEXT panel hung on chains below; it stands on A's `boardFrame` by default). `new Scoreboard({ id, env })`, `await board.ready()`, add `board.group`; program in setup: `set(slot, text)`, `drop(slot, text, t)` (word boards tip in, the last lands at t), `slide(slot, text, t)` (the row pushed in from the side), `hang(slot, text, t, { lift })` (plates on hooks: lifted off, dropped on, a swing), `clear(slot, t)`, `count(fn, t0, t1, slot)` (a plate at each step of B's `unwatchedAt`), `clock(t, { turns, h, m })`; per sub-frame `board.update(t, { floods, windows: [l, r], clock, level })`. Slots: `head`, `line1` (2 lines), `line2`, `nameL` [`numL`] `nameR` [`numR`], `cap` (2 lines), `next`. Text: one board per word, ` · ` a dot board, `\n` a forced break; options `{ ink: 'black' | 'red', tone: 'white' | 'yellow' }`. Cameras: `board.view(name, portrait, fov)`, `board.slotWorld(slot)`, `board.world(x, y, z)`.
- **The board's light** (sweep 7: it read flat and evenly green, like an illustration): sd-board `BOARD_LIGHT`. The floodlight pylons only wash the board (`fill` 0.55 of their light on everything else: every board material goes through `boardLit`) and the four gooseneck work lamps over the top edge throw warm pools down the face (`lampPower` 260 cd, `lampAngle`, `lampPenumbra`, `aimY` the height on the face each aims at): scallops of light under each lamp at the top, falling off toward the caption row. With the floods off the lamps are the board's only light, and the shader turns them down to `darkPower` (40) with the pylons' level, so the quarter's dark and the outro's full time keep their top row legible. A brighter or flatter board: `fill` up (flatter) or `lampPower` down; check the line1 words at full size (they burn out over about 300 cd).
- **Seat card** (frame: A's SeatFrame of the seat). `new SeatCard({ id, env, words: C_SEATCARD, front })`, `await sc.ready()`, `sc.place(seatFrame(i))`; per sub-frame `sc.update(t, { hands, pick, lift, lap, turn, underline: [p0..p3], flip, life })`; `sc.setFront(colour)`, `sc.eye()`, `sc.cardCentre()`, `sc.cardPoint(x, y, z)`, `sc.world(x, y, z)`. The hands' grip (thumb pose, tilt) is `GRIP` at the top of the file.

### Recipes (C)
- **Move a hit:** the word lookups are in `c-time.ts`; the shot edges and leads are the constants at the top of each section file (e.g. `US_CUT`, `MIRACLE_AT`, `CUE.*`, `NINE_DUR`).
- **Change a caption or a picture's words:** copy.ts › `C_PRE1` / `C_V2` / `C_RULES` / `C_PRE2` / `C_SEATCARD` (the facts read `SHARED`). The board picks the type size itself (kit/fit.ts); a two-line slot takes `\n` to force the break.
- **A picture reads wrong:** its painter is in `c-pics.ts` (apparent space: x cells across, y cells × aspect down); the north end and the east stand are drawn as three bands (gaps closed), one idea per band; keep words in the top band within `TOP_INSET`; round shapes want a region with gaps kept (`FAR_ROUND`). A word cut off at the frame's edge: the shot's lens comes from `regionFov` (raise its margin).
- **Verse 2's searchlights:** `v2.ts › SEARCHLIGHTS` (each beam's lamp, lean, tilt and slow sweep; `power` brighter or dimmer, `width` thinner); the shaft is drawn by `heroes/sd-searchlights.ts` (lit haze round the beam's axis, fading with height). `LIGHTS.pose(t, 0)` turns them off.
- **The count's board (choruses 1 and 2):** `b-chorus › chorusBoard`; its words copy.ts `SHARED.count` (`title` THE COUNT, `goal` GOAL: UNWATCHED 0) through `B_CHORUS.board1`.
- **YOUR seat:** `C_SEATCARD.sec/row/seat` (and `GAP` in `c-world.ts` follows it); the card's front colour is the Earth's ink at that seat (`cellOf`).
- **Re-render C's moments:** `npx tsx render/frames.ts --video shut-3d --at 40.5,41.9,42.4,43.0,44.3,45.9,47.3,48.3,49.0,50.5 --out <dir>`, `--at 72.4,73.3,74.6,75.95,76.5,77.5,79.0,79.7`, `--at 80.8,82.6,83.3,85.6,86.5,87.5,89.8,91.5`, `--at 93.0,94.2,95.2,96.0,97.0,99.5,100.7,102.5`; add `--w 1080 --h 1920`. Long runs: a snapshot on port 5243 (`npx vite build --outDir <dir> --emptyOutDir`, `npx vite preview --outDir <dir> --port 5243 --strictPort --host 127.0.0.1`, then `--base http://127.0.0.1:5243`).

## D · BRIDGE + QUARTER (builder D)

Files: `sections/bridge.ts`, `sections/quarter.ts`, `sections/d-time.ts` (every word time, by line text and word), `sections/d-pics.ts` (the bridge's and the quarter's card pictures, painted with B's helpers), `sections/d-march.ts` (THE MARCH: aisles → gates → track), `sections/d-lookdev.ts` (the people's look-dev, `?sdlook=line|row|crowd` at any bridge time). Shared hero: `src/cinema/heroes/sd-people.ts`. Words: copy.ts › SHARED (`disagree`, `quarter`, `chant`) and › `D_PEOPLE` (the card's stencilled seat). Live note: `docs/progress/18-notes/sd-d.md`.

### BRIDGE (124.67–140.30): agree on nothing but this (the far stand = the WEST stand's straight, read from the east stand)
| shot | frame time | what | constants (bridge.ts unless noted) |
|---|---|---|---|
| J jobs | bridgeOn → "jobs" end + `SEAM_LAG` | the money shot of the west stand; every bank dies on the downbeat but one warm bank (`KEEP`); LEFT half orange on "agree" (AI \| TAKES / OUR \| JOBS, a worker frowning at a robot), RIGHT half violet on "jobs" (AI \| MAKES / US \| RICHER, smiling). 9:16: the slice `SPLIT_P` either side of the seam, held whole under the lyric with a slow push (a-cams `framed`) | `KEEP`, `DIE_LAG`, `EXPOSURE.wide`; d-pics `WEST_U`, `SEAM_AISLE`, `SIDE`, `workerAndRobot`, 9:16 `SPLIT_P` (`SPLIT_SIDE`), `jobsInks` |
| S seam | → 2nd "You" (128.88) | from the apron, a long lens up the seam aisle (the halves meet at it): two neighbours either side holding opposite colours turn to each other, lean toward the aisle and point at each other across it, laughing (each hand leaves the card's edge on an arc) | `SEAM_ROW`, `SEAM_CAM`, `POINT`; the laugh itself: `LAUGH_HA` (heroes/sd-people.ts: irregular eased "ha"s, not a sine; round 3) |
| R robots | → 3rd "You" (132.84) | a high wide from the south-east: on "agree" the upper tier flips violet NO KILLER ROBOTS, on "robot" the lower tier orange ROBOTS, NOT PEOPLE, / ON THE FRONT LINE (only two quadrants change: the lines of disagreement cross). 9:16: high in the east stand straight across, the slice `SPLIT_P` whole, drifting | `ROBOT_CAM`; 9:16 `PORTRAIT_R`; d-pics `robotsPictures`, 9:16 `robotsInks` |
| A anything | → "anything" (134.16) | low across the field: the west stand's three disputes, one per band, seams that don't line up (CATS \| DOGS, TEA \| COFFEE, PINEAPPLE ON PIZZA: YES \| NO); every other section round the bowl one side of a short dispute, its other side beside it | d-pics `ANY_WEST`, `ANY_ROUND`, `ANY_LOOK` |
| W whole | → "live" + `BOARD_LAG` | the pull-back over the bowl as every bank strikes again (`RELIGHT_STEP`); on "live" every stand flips together: WE'D RATHER / LIVE, white on red | `RELIGHT_STEP`, `EXPOSURE.aerial`; d-pics `liveInks` |
| O one ask | → "marching" | the scoreboard: ONE ASK. NOTHING ELSE BUNDLED. tips in word by word (cap row) | `BOARD_LAG` |
| M marching | → end | from the middle of the seam aisle behind the front rows (seats by the lens left empty), across the field at the east stand's WE'D RATHER LIVE: the people in front stand up with their cards on "marching" | `MARCH_ROW`, `MARCH_CAM` (y, focus, aimV, aisle), `FRONT`, `CLEAR_BY_LENS`, `STAND_FRAC`, `STAND_DUR` |

Lyrics: `high` (the night above the rim) in the wides and the board, `low` in the seam and the marching shot.

### QUARTER (140.30–157.59): a quarter, and knowing everyone else does
| shot | frame time | what | constants (quarter.ts) |
|---|---|---|---|
| D dark | quarterOn → "quarter" + `CUT.board25` | the west stand: on "If" every bank dies one after another (`KILL_STEP`; the lamps' glass glows orange and cools) and the cards come down (`DOWN_DUR`); moonlight from the east (`MOON`); from "believed" a quarter of the cards go back up: SHUT IT DOWN!, faint | `KILL_STEP`, `DOWN_DUR`, `MOON`, `DARK_SKY`, `EXPOSURE.dark` |
| C count | → "quarter" + `CUT.alone` | the scoreboard under its work lamps: CARDS UP [25%] hung on "quarter" | board cues in setup |
| L alone | → "everyone" (144.84) | behind one woman (a nurse, `ALONE`: just north of the chant's letters) in the dark west stand, her card up; one eased glance to her left (`GLANCE`); torches come on round her one by one from "knew" (`TORCH`); she turns round from "that" | `ALONE`, `ALONE_CAM`, `TORCH` |
| P pov | → "else" + `CUT.wide` | her eyes, turned round: the rows behind her holding up a wall of red cards in their torchlight (they see each other); on "else" the banks strike again over them (`STRIKE_STEP`); the look up the rows is one eased tilt that starts and rests on its cuts (round 3, cam-b: it was linear) | `EXPOSURE.pov`, `POV_TILT` |
| W wide | → "too" + `CUT.board100` | the west stand as the banks strike on one by one and everyone stands and lifts their card: solid by "too" | `STRIKE_STEP` |
| O hundred | → "Moms" + `CUT.row` | the scoreboard: CARDS UP [100%] swinging on its hooks, AND EVERYONE CAN SEE EVERYONE ELSE'S; 16:9 sits the board lower and a touch smaller so the lyric hangs over the clock, not across it (round 3) | board cues in setup; `BOARD100_HEADROOM`, `BOARD100_BACK` |
| R row | → "Would" (151.92) | behind one row of the east stand (`ROW`), one slow min-jerk track along it (16:9 holds all four; `ROW_CAM`), BACKLIT (the banks behind the camera dimmed, the far stand's SHUT IT DOWN! the brightest thing, a warm rim from the far side): each one centred on their word: a mum turning to the baby on her back (her hand to his mitten), a dad with his hands round his daughter's shins as she waves her card (his elbows down at his sides: `sd-people.ts › DAD_GRIP`), a police officer, a soldier. The row stands looser than its seats (`ROW_PLACE`, sweep 7: at the 0.48 m pitch their jackets and the dad's elbows crossed their neighbours); the seat beyond each end is empty | `ROW`, `ROW_CAST`, `ROW_BEATS`, `ROW_BEAT_HOLD`, `ROW_CAM` (back, land, port), `ROW_PLACE` (spread, back), `BACKLIT.row` |
| A aisles | → "right" (154.36) | a crane coming down (12.5 → 8.5 m, one min-jerk move) over the track at the south of the east straight, looking NORTH up it, the way the march goes and the walk then walks: people stream down the aisles and the gate stairs on the right and flow away up the track, backlit by the north pylons (the walk's light: the south ones down to 0.12), every marcher's shadow laid back toward the lens; the bowl's haze and beams up, the apron dry (sweep 7: it was a plain high wide looking south, evenly lit) | `AISLES_CAM` (u0, u1, d, y [from, to], aimD, aimY, fov, fovP), `BACKLIT.aisles` (dim, level, cards, haze, beams, wet), `EXPOSURE.aisles`; d-march `MARCH` |
| K walk | → end | walking with them on the track at shoulder height (a steadicam: a faint step bob `WALK.bob`, no shake), BACKLIT from ahead (`BACKLIT.walk`); a stranger (the hi-vis builder) falls in step beside the lens on "you": walking just ahead, he angles in from off the frame's right edge (one min-jerk drift, per aspect `STRANGER.land` / `.port`, never near the lens: round 3); from "right" every card in the bowl turns white round the bowl (chorus 3 starts from white) | `WALK`, `WALKERS`, `STRANGER`, `WHITE_DUR`, `BACKLIT.walk`; d-march `MARCH` Sweep 7: the walkers hold their cards overhead (`WALK_CARD` 1.42 ± `WALK_CARD_SPREAD` 0.05, the stranger `STRANGER_CARD` 1.45): at 1.2 every card hid behind its walker's head and the walkers read as raised empty hands. |

Lyrics: `high` in the wides, the board and the alone shot, `low` in the POV, the row and the walk.

### Shared hero: THE PEOPLE (`src/cinema/heroes/sd-people.ts`; full API in its header)
- **Hats made by `lathe()` face outward whatever their profile's direction** (sweep 7): the hard hat's and the police cap's profiles ran top-down, so their shells were inside out, the near wall culled and the far wall's inside showing behind the head (the walk's stranger: hair through his hat, the brim a line across his eyes). A new lathed hat needs no care about point order.
- **The forms** are No. 18's fork of No. 16's sculpts, `heroes/sd-people-sculpt.ts` › SD BODIES (No. 16 keeps its own file): a present-day top per person (quilted puffer, parka, jumper, hoodie with its hood down in folds, work jacket, uniform with shirt collar and tie, chef's whites, long coat, scrubs) with volume, a hem band below the hip and a collar; sleeves with a deltoid, an elbow with soft folds at its crook and a rib cuff; trousers that break over the shoe; trainers and boots (their soles: `SOLE`, a slab whose plan follows the upper a few mm proud with a round heel; sweep 7: a box ran 4-5 cm past the heel, a white shelf that glowed in the walk's rim light); a knit scarf with stripes of random widths and a fringe. Which body each role wears: `heroes/sd-people-cast.ts` (`sdBodyFor`, `rigFor`); colours, hats and props: sd-people.ts (`roleDef`, `fanDef`, `WEAR`). The body is swapped onto the No. 16 rig (same bones, hands and donor head).
- **Bake after editing a sculpt** (live meshing costs seconds per body and can time a section's setup out): `npx tsx tools/people/sd-bake.ts` writes `public/.cache/sd-people/<hash>/` (gitignored; the hash of the sculpt sources keys it, so stale files are never used). **A release worktree needs it too:** run the bake there, or link the main tree's `public/.cache` into it (No. 16's `public/.cache/al-people` is needed as well: the rigs and heads).
- `new SdPerson(role, { variant, env, card: { front, back }, seat: [sec, row, col] | null, torchLight? })`; `await p.ready`. Roles: mom (baby on her back), dad (a child on his shoulders), cop, soldier, nurse, farmer, cook, teacher, student, grandma, builder, kid, fan (the variant picks body, head, skin, hair, colours, hat).
- `p.update(sub.t, { seat (A's SEATS index) | pos, yaw, sit, card (0 lap … 1 face … 1.5 overhead), cardFlip, cardOn, look, turn, laugh, talk, point, reach { side, at, amt, hand }, torch, torchOn, walk, lean, sway, nod, frameT, visible, child })`.
- Queries: `anchor(name)`, `cardFrame()`, `cardBox()`, `spheres()` (kit/contact.ts).
- **Hands on cards (the polish pass):** a held card is gripped by its BACK, palms flat on the holder's side (`HOLD_PALM`, `HOLD_SHAPE`: the thumb lies out along it), so the stunt face stays clear and the hands hide behind it from the field. While a card is up the elbows point out and down (`HOLD_ARMS`: the arms mix takes the 'hold' pose's elbow; with the rest pose's elbow they swung straight out sideways). A `reach` from a hand that holds the card travels from the card's edge to its point on an arc (`REACH_ARC`; the caller eases `amt`, which may overshoot 1 a touch), never via the rest pose; `hand: 'point'` lands a forefinger's tip on the point.
- `new SdCrowd({ n, seed, env, detail: 'near' | 'far', shadows })`, `crowd.update(t, (i, m) => { x, y, z, yaw, walk, walkAmt, up, sky, flip, color, back, ground, visible })`; `crowd.seedOf(i)`. `ground` is the floor's height under the feet when the marcher is above it (stepping down a stair), where its shadows fall (default y).
- **Shadows on the ground** (sweep 7: the instanced marchers floated, pasted on the track, the stairs and the field, because the ground's shaders take no shadow maps): every `SdCrowd` draws, multiplied into whatever ground is under each marcher, a soft contact shadow round the feet and a cast shadow from each lit pylon (and a far extra light, the quarter's moon), laid away from it, as long as the body over the lamp's height, as dark as that lamp's share of the light at the feet (so a switched-off pylon casts none, and they fade with the haze). Knobs: sd-people `CROWD_SHADOW` (`blob` the contact's darkness and size `blobX`/`blobZ`, `cast` and `castW` the cast shadows', `height`, `maxLen`, `farRange`). Sculpted people get the same from `new SdShadows(n)` (`set(i, x, groundY, z, yaw, scale)`, `hide(i)`, `commit()`): the walk's walkers and stranger have one (quarter `walkShadows`). The shadow quads are double-sided on purpose (one-sided, half of them were culled: the first try at this never drew).
- `new SdTorches(n, env)`, `torches.update((i, m) => { x, y, z, yaw, pitch, on, visible })`.
- `TRACK`, `trackPoint(s, lane)`, `trackLap(lane)` (A's track), `crowdField(n, rect, seed)`, `preloadSdPeople(roles)`, `SEAT_H`, `CARD`.
- People are seen from behind, in profile or small; never a close face (No. 16's faces were its weak point).

### Card pictures (d-pics.ts)
- Every line of card text sits in ONE band (never across the promenade or the balcony) and is designed round the aisles, as real stunts are: `bandWords` gives each word its own run of whole sections (in proportion to its length; `sectionBoxes`, `MIN_SEATS`) and the whole line one letter size.
- **Both aspects, every word whole in frame:** `westRegions(portrait)`. 16:9 paints the west straight (`WEST_U`); 9:16 paints the disputes, the chant and WE'D RATHER LIVE into the slice a portrait lens sees (`PORTRAIT_U`, region names `…-p`), and the jobs halves and the robot tiers into `SPLIT_P`, a slice either side of the seam aisle (`SPLIT_SIDE`: wide enough that every word falls between two aisles). Sweep 2026-10-30 #10: they used to keep the whole straight under a 74° portrait lens, a fifth of the frame tall and cut at both edges.
- **9:16's split words are lettered in seat space** (`jobsInks`, `robotsInks` → `seatPicture`): the stunt's block capitals, a card per stroke, spaced round the aisles by a-font › `seatLine` (as 9:16's thesis), over the pictures' grounds and figures; the bridge's layers take them as `fn` (bridge › `layers(portrait)`). The halves are a section and a half wide, where the typeface broke up on the grid and d-pics' own `bandWords` ran aisles through words.

### Recipes
- **A disagreement's words:** copy.ts › SHARED.disagree (jobs, robots, anything, agree, one). Lines split with `halves` (or at the comma for the robots' long line); the sections they sit in come from `bandWords`.
- **Which side is which colour:** d-pics `SIDE` (a: orange, b: violet); the anything disputes' colours `ANY_LOOK`; WE'D RATHER LIVE white on red (`liveInks`).
- **The seam's fist bump earlier/later:** bridge `BUMP` (seconds after the seam shot starts).
- **The floods:** bridge `KEEP` (the bank that stays on), `RELIGHT_STEP`; quarter `KILL_STEP`, `STRIKE_STEP`, `MOON` (how bright the dark is), `QUARTER`, `QUARTER_UP`, `DARK_ZOOM` (the 25%: the cards left down show their black side); `BACKLIT` (the row's, the aisles' and the walk's backlight: which pylons dim, the cards' boost, the warm rim; the aisles' also the bowl's `haze`, the `beams` and how `wet` the concrete is).
- **A person's clothes:** the shape in sd-people-cast.ts › `sdBodyFor` (then bake), the colours in sd-people.ts › `roleDef` / `fanDef` (`wear`: jacket = the top, trim, shirt = the layer at the neck, tie = scarf stripe A or the tie, extra = stripe B or hi-vis tape).
- **How many cards go up in the dark:** quarter `upRamp` (0.25 from "believed" to "quarter"; all from "else" to "too").
- **The row's cast and who lands on which word:** quarter `ROW_CAST`, `ROW_BEATS` (index into the cast).
- **The row's spacing:** quarter `ROW_PLACE`: `spread` (× the 0.48 m seat pitch, added per place from the row's middle; the camera's track follows the same places) and `back[k]` (m behind the seat's line, per cast index, − in front: staggered ±0.13 so neighbours' raised elbows pass one in front of the other; the mum back with her baby, the dad forward, clear of it; ±0.08 left the card-holders' elbows 4-6 cm into each other as the shot opened). Tighter than 0.26, or less stagger, and the probe finds the elbows in the neighbours again (`npx tsx tools/mvqa/collide.mts --video shut-3d --from 147.9 --to 151.9 --fps 10 --batch 1 --maxinst 80`, both aspects).
- **The dad's arms (his hands round his daughter's shins):** `sd-people.ts › DAD_GRIP`: `shin` (how far down her shin from the knee he grips, m) and `arms` (the elbow direction, an ArmMix of poses defined on both sides: `shrug` down, `hold` out and down). The rest pose's elbow (back) swung both upper arms out level at shoulder height like wings, a hand gripping nothing seen from behind, 5 cm into both neighbours.
- **Hats and props** (sd-people.ts, `hat()` / the props switch): the hard hat's ridge is a tube through the dome's own profile knots (sweep 7: a straight bar stood clear of the dome at both ends); the student's backpack is `BACKPACK` (a rounded pack, a darker front pocket, a grab loop; it was an ellipsoid that read as a dark oval).
- **No rig props:** the sculpted people are built on No. 16's rigs, whose photographers carry a flash pan in the right hand (and others a hanky or a megaphone); `SdPerson` strips every child of the hands but the hand itself (sd-people, after the body's materials), so they hold only their cards.
- **The march:** d-march `MARCH` (speed, headway, the row it starts from, the apron, lanes, how many hold cards up, `stepDown`: how far past a nosing a marcher takes to land on the step below; their feet follow the aisle's half-steps, row 0's edge and the gate's flight, `groundLevels`, instead of a straight line through the steps); it walks down A's `GATES` (the steps on the front wall's face); quarter `MARCH_U` (which stand's aisles), `MARCH_N`, `MARCH_T0` (when the first set off, off screen); the walk: `WALK`, `WALKERS`, `WALK_CLEAR`, `WALK_CARD`, `STRANGER`.
- **Contact QA:** d-time `HOLD_ALLOW` (what may touch a held card); sd-people `HOLD_PALM`, `HOLD_SHAPE`; `npx tsx render/qa-contact.ts --video shut-3d --from 127.3 --to 128.8` (the seam), `--from 143.4 --to 144.8` (her), `--from 148.4 --to 151.9` (the row), `--from 138.8 --to 140.3` (the marching rows).

### Re-render (both aspects)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video shut-3d --at 124.9,125.6,126.2,127.5,128.9,129.6,130.2,130.7,132.0,132.9,133.6,134.2,135.0,135.9,136.8,137.3,137.8,138.8,139.3,140.0 --out /tmp/sd-bridge --sheet
npx tsx render/frames.ts --video shut-3d --at 140.5,141.3,142.5,143.2,143.9,144.5,144.9,145.6,146.0,146.5,147.5,148.5,149.2,150.4,151.2,152.0,152.4,153.5,154.4,155.0,156.4,157.3 --out /tmp/sd-quarter --sheet
# add --w 1080 --h 1920 for 9:16; qa: npx tsx render/qa-fit.ts --video shut-3d --from 124.6 --to 157.6 (and --w 1080 --h 1920)
```

## E · CHORUS3 + OUTRO (builder E)

Files: `sections/chorus3.ts`, `sections/outro.ts`, and E's helpers `sections/e-*.ts` (below). Words: copy.ts › `E_CHORUS3`, `E_OUTRO` + `SHARED` (chant, count, treaty, notThese, asks, endCard) and `C_SEATCARD` (the slip C prints). Every hit keys to a sung or spoken word by text in `e-time.ts` (`eTimes(ctx)`: line text → word text, the k-th repeat; FB fallbacks are the take's own seconds); every cut is a word plus a named lead in `e-shots.ts › CUT`.

### Chorus 3 · ≈157.59–182.07 (`chorus3.ts`): UNWATCHED 0; the whole world breathes
A cappella from 158.36 (the floodlights at half: `FLOODS.half`); the band and every bank slam back on the downbeat under "pause" (`T.band`, 166.27; `FLOODS.warm`, `KICK.slam`, `g.flash`).
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| E1 voices | 157.59 → "(Shut" 158.67 | From a camera mast over the marchers packed on the field, looking at the far (east) stand: SHUT / IT / DOWN! (B's `chantPic`, a word per band) flips in from the centre out on "Shut"; on the a cappella downbeat (158.36) the floodlights drop to half. | `camera('voices')`, `VOICES_CAM`, `SPREAD.far`, `FLOODS` |
| E2 echo | → "Every" 160.10 | The crowd's echo runs round the rest of the bowl from the far side; a high wide over the marchers, drifting gently up and back. | `camera('echo')`, `ECHO_CAM`, `SPREAD.echo` |
| E3 map | → "Shut" 162.30 | The money shot (A's `VIEWS.opposite`): the map at UNWATCHED 3; the last clusters ringed on "see". | `camera('map')`, `MAP` (stand-in until B's sd-map) |
| E4 zero | → "nation" 164.24 | The scoreboard's score row and caption (EVERY AI CHIP THAT COULD BUILD A SMARTER AI): the operator lifts the 3 on "(Shut" (162.66) and hangs the 0 on "down!)" (163.26); WATCHED 24 follows; a slow push that stops before the 0 lands. | `camera('zero')`, `ZERO_CAM`, `E_CHORUS3.watchedLag` |
| E5 nations | → "Not" 165.72 | From the south-west pylon across the bowl: every section's seal at once (A's `nationOfSection`, `sealPixels`); on "mean" each is stamped (a round seal on card stock); the slow pan rests on the cut to "Not" (round 3, cam-b: it ran 0.24 s past it). | `camera('nations')`, `NATIONS_REST`, `e-pics.ts › SEAL`, `sealInk` |
| E6 gestures | → the band (166.27, "pause") | The money shot at half light, held at half light to the cut: the first company gesture (B's `pausePic`: PAUSED · BACK SOON on a lab door) flips up on "Not"; laid out on the stand's measured bands like choruses 1-2, so its door spans whole sections and no aisle cuts the B (round 3). | `camera('gestures')`, `GESTURE`, `PAUSE_MEASURED` |
| E6b slam | → +0.75 s | Cut on the band's downbeat under "pause" (166.27; round 3: the slam used to land 0.2 s inside E6, a one-frame exposure pop over the whole frame): the north end from a camera tower on the field: every bank blazing, the scoreboard between the pylons, the haze lit, the marchers' red cards below. | `camera('slam')`, `SLAM_CAM`, `CUT.slam`, `CUT.slamLen` |
| E7 gestures2 | → "Shut" 169.54 | Back on the far stand, fully lit: PAUSED already face down (the cards' blank backs); WE PROMISE TO BE CAREFUL (fingers crossed behind its back) up on "promise", down; FOR IMMEDIATE RELEASE up on "press", down after "release": all three face down for good. | `camera('gestures2')`, `GESTURE` |
| E8 waves | → "And" 172.46 | High over the south-west: three red waves run round the white bowl, each wider than the last (B's `wave` with a red band), the marchers' cards thrown up as each crosses the field; the bowl red after the third "down!)". | `camera('waves')` (E8 + E9 one aerial move: `AERIAL.wave` → `tilt1`, `h1`), `WAVES` |
| E9 breathe | → 182.07 | The red lifts off (white stands: the paper shows through); the marchers inside the track lay their cards flat to the sky: the Earth seen from above (`e-earth.ts`), north up the frame, turning a flip frame per beat (`GLOBE_TURN`); a ring of sky-blue air round it breathes in and out (`AIR`); on "breathe" a sea-blue wave runs round the white stands and keeps going (`BREATH`). A slow aerial rising to nearly straight down. | `camera('breathe')`, `AERIAL`, `FIELD_SKY` |

### Outro · 182.07–195.97 (`outro.ts`): after the rally; the lights go off
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| F1 card | 182.07 → "March," 185.54 | Your seat (SEC 37 · ROW 12 · SEAT 9, C's `SeatCard`): your hands hold the card in your lap, the slip already turned over on its tape hinge from the cut's first frame (`TURN.turned`; false brings back the 0.38 s turn, which read as a glitch right after the cut): AFTER THE RALLY; each ask underlined in pencil over its spoken line; the card and the lens dead still so the print reads crisp on every frame. 9:16: the eye leans back a touch (`PORTRAIT_EYE`) and the lens widens so the whole card fits the width, the asks in the middle third, your lap (denim thighs, `LAP`) under the card. Every camera aims at the turned slip's centre from C's exported `SLIP`, so a change to the card's layout keeps the framing. | `camera('card')`, `CARD_CAM`, `PORTRAIT_EYE`, `LAP`, `TURN`, `UNDERLINE` |
| F2 track | → "Talk" 189.46 | From high in the west stand over the north bend: the marchers leaving round the track (D's `SdCrowd` on `trackPoint`), loose, cards carried; on "loudly" they lift them overhead and the river turns red. Sweep 7: backlit from the north pylons over the bend (the two south ones, behind and beside the lens, down to a quarter), so every marcher has a rim and lays its shadow toward the lens. | `camera('track')`, `MARCH`, `TRACK_LIGHT` (dim, level, exposure) |
| F3 talk | → 190.62 | Back in your seat, the card raised a little (`TALK_POSE`; 9:16: the card stays in the lap and the lens looks over it, `lookP`, `fovP`): the slip sharp, its last line underlined on "Talk"; beyond it, soft, the rows in front (D's `SdPerson`s, `NEIGHBOURS`) turning to each other, talking; their cards rest on their laps (`FRONT_CARD`, a hold height: at 0.05 one went 4 cm into his thighs through F1). | `camera('talk')`, `NEIGHBOURS`, `TALK_POSE`, `FRONT_CARD` |
| F4 fulltime | → 195.97 | The scoreboard over the north stand: in the silence the operator brings in the end card (`E_OUTRO.fullTime` on the head board; `SHARED.endCard` line 1 and line 2 in the two long rows; its title and sub on the caption row; its next on the NEXT FIXTURE panel under the face) beside WATCHED 24 · UNWATCHED 0; the great hit (191.96) every card comes up at once (the stand's top rows under the board); on "Shut" / "it" / "down." the floodlights go off pylon by pylon, bank by bank (A's `bankOff`); the board under its own work lamps is the last light, held to the end (legible from ≈191.3, ≥ 4.5 s). | `camera('fulltime')`, `FULL_CAM`, `END_CARD_AT`, `LIGHTS_OFF`, `HIT` |

### E's helpers (APIs in each file's header)
- `e-time.ts › eTimes` every word time; `nextBeat`, `lastBeat`.
- `e-shots.ts › chorusShot`, `outroShot`, `CUT`: which shot is on screen (by frame time).
- `e-world.ts › EWorld`: A's stadium (attached), B's card section (the film's one shared `CardSection.shared(cin)`, attached to the section on screen), D's packed field crowd (`FIELD_SPACING`, `FIELD_JITTER` (loose, off the grid), `FIELD_GAP` (the nearest two may stand 0.52 m apart: relaxing passes push closer pairs apart; sweep 7: the jitter alone left ~1000 marchers within 0.45 m, shoulders and raised arms in each other); chorus 3 only, posed once per frame through `fieldKey`) and C's scoreboard on A's `boardFrame`, posed together per sub-frame.
- `e-pics.ts`: the far stand's region (`FAR`, `REST`), the chant picture, the seals in every section (`sealInk`, `SEAL`), the globe on the field (`GLOBE`, `GLOBE_TURN`, `fieldEarth`).
- `e-earth.ts`: the orthographic globe seen from above on the ground (No. 01's coastlines from `heroes/planet.ts`).
- `e-inks.ts`: card colours by name (B's `INK`), for the marchers' cards.

### Recipes
- **Move a cut:** `e-shots.ts › CUT` (lead in seconds before/after its word).
- **The 0 lands earlier/later:** it hangs on the crowd's "down!)" (`T.zero`); the lift-off is pinned to "(Shut" (`T.echoShut2`). Both in `chorus3.ts › setup`.
- **The globe:** its size and tilt `e-pics.ts › GLOBE`, which longitude faces up first and how far it turns per beat `GLOBE_TURN`; the air ring `chorus3.ts › AIR`.
- **The end card:** words in `SHARED.endCard` (director) and `E_OUTRO.fullTime`; which board carries which line and when it lands `outro.ts › setup` and `END_CARD_AT`; the framing `FULL_CAM` (land/port).
- **Camera kicks:** none. The film's handheld shakes and chant kicks were removed in the polish pass (cameras hold still or make one eased move; the cards carry the hits).
- **The card shots ghost or wobble:** `outro.ts` poses your card still (`life: 0`) before aiming the camera at it, then poses it live; keep that order (aiming at the live card made the first sub-frame of each frame aim at the last frame's card).
- **Which lights go off on which word:** `outro.ts › LIGHTS_OFF.groups` (pylons 0 NE · 1 SE · 2 SW · 3 NW), `bankGap`, `fade`.

### Re-render (both aspects)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video shut-3d --at 158.3,159.6,161.9,163.5,165.4,166.4,168.5,170.3,173.5,178 --out /tmp/e-c3 --sheet
npx tsx render/frames.ts --video shut-3d --at 182.6,184.8,187.5,189.8,190.4,191.5,192.1,193.7,195.9 --out /tmp/e-out --sheet
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video shut-3d --from 157.5 --to 196   # and with --w 1080 --h 1920
```

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). Renders and tsc need Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`); deploy Vercel with the default PATH (the signed-in global CLI).

**Baked caches (gitignored) are required.** The people load baked meshes from `public/.cache/sd-people/` (bake with `npx tsx tools/people/sd-bake.ts`) and No. 16's `public/.cache/al-people/`. In the release worktree, link the main tree's cache: `ln -s "$PWD/public/.cache" out/wt18/public/.cache`. Without the cache, the figures mesh in workers in the page and a render slows to a crawl.

Worktree: `git worktree add --detach out/wt18 main`, then link `node_modules` and `public/.cache`. Build and serve: `cd out/wt18 && npx vite build --outDir ../dist-rc18 --emptyOutDir && npx vite preview --outDir ../dist-rc18 --port 5184 --strictPort --host 127.0.0.1`.

Render in resumable chunks with `bash out/render-shut-chunks.sh` (600 frames, both aspects, 5879 frames; a rerun skips finished chunks; one background command is limited to 2 h). Package with `bash out/pkg-shut-land.sh` and `bash out/pkg-shut-port.sh`, then `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main` (never --force).

| what | value |
|---|---|
| id | `shut-3d` |
| audio | `public/audio/shut-it-down.m4a` (195.97 s, 5879 frames at 30 fps) |
| slug | `shut-it-down` |
| release folder | `out/films-site/shut-it-down/r<N>` |
| phone highlight | starts at 157.6, for 38 s: chorus 3's a cappella opening, UNWATCHED 0, every nation's seal, the gestures face down, the waves, and the Earth on the field |
| catalog | No. 18's entry in `src/content/catalog.ts`: `film` URLs `https://iabied-films.pages.dev/shut-it-down/r<N>/{landscape,portrait}/master.m3u8`, fallbacks `/films/shut-it-down-720p.mp4` and `/films/shut-it-down-720x1280.mp4`, `video: 'shut-3d'`, `score: 'shut-3d'`, `minutes: 3.3` |

## Re-render a single moment
```bash
npx tsx render/frames.ts --video shut-3d --at 4.5,13.5,25.5,34.5,43.5,52.9,61.5,67.5,76.5,79.5,85.5,91.5,100.5,112.5,118.5,127.5,133.5,139.5,142.5,148.5,157.4,163.5,166.5,178.5,184.5,190.5,193.5 --out /tmp/sd --sheet
```
Add `--w 1080 --h 1920` for 9:16.

## Open for r2 (from the builders' notes, `docs/progress/18-notes/`, and the director's last review)
- Up close, the people are stylised clothed figures, not photoreal; faces stay hidden (D).
- The POV hands' skin could use subsurface warmth under the floods (C).
- The wide money shots could use more depth of field (C, B).
- ~~The crossed-fingers pictogram reads only as a gold fist (B).~~ Polish pass: a black hand under a gold jacket hem, the index crossed over the middle finger with a white edge (b-pics `PROMISE_HAND`).
- ~~Two 9:16 words split by a wide tunnel aisle ("ANYWHER E", "EV ERYONE"), as a real stunt letters round its aisles (A).~~ Sweep 2026-10-30 #4: the thesis is lettered round the aisles in both aspects (V1 › The thesis stunt is lettered round the aisles).
