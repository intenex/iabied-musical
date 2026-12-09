# Edit map · No. 15 "Lead Into Gold" (video id `gold-3d`)

Storyboard: `docs/storyboard-15.md` · brief: `docs/book/15-lead-into-gold.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/gd-*.ts` · live progress: `docs/progress/15-lead-into-gold.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–18.1 | intro (the King's promise and rule) | A | `sections/intro.ts` |
| 18.1–45.6 | v1 (the brother's experiments; the whole town hangs) | A | `sections/v1.ts` |
| 45.6–58.6 | ch1 ("If I don't go") | B | `sections/ch1.ts` |
| 58.6–71.4 | death1 ("There is no winner but Death") | B | `sections/death1.ts` |
| 71.4–97.2 | v2 (the elders; name the reason) | C | `sections/v2.ts` |
| 97.2–110.1 | ch2 | B | `sections/ch2.ts` |
| 110.1–123.1 | death2 | B | `sections/death2.ts` |
| 123.1–147.5 | alch (the new alchemists) | D | `sections/alch.ts` |
| 147.5–173.6 | rocket (rocket four) | D | `sections/rocket.ts` |
| 173.6–196.3 | final (call and response; both on the last line) | E | `sections/final.ts` |
| 196.3–227.6 | outro (never close) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: the slate, the book's title page and its second chapter's heading, the King's decree (prize, rule, the stakes note), the crucible's two readouts (HOW GOLD IT LOOKS and its stops, the AI twin HOW SAFE IT LOOKS, the dial's back; PROTONS 82 / 79 and its notes), the town (who hangs; "Today the town is everyone"), the rocket's real numbers and the engineer's claim, the closing (the atom smasher's cost, the errata slip) and the end card.

## Lyric looks (director)
`look.ts` › `BOOK`: the storyteller's spoken lines in an upright roman on a pasted slip of laid paper (`roman` / `print`), the brother in vermilion ink on a banderole (`bandRed`), the sister in black ink (`bandInk`), both together in gold ink (`bandGold`). The banderole and print grounds are drawn by `kit/lyrics.ts` (`banderole()`, `printSlip()`).

## Look (sweep 10): the pop-up sits on the page
One control for the whole film, at the top of `src/cinema/heroes/gd-book.ts` beside `LIGHT`: **`GROUND_LOOK`** (`GdBook.create` lays it on every shot through `cin.filmLook`; every section builds the book).

| field | what it does | to change |
|---|---|---|
| `ao` 0.6 | the soft dark where card meets page, in the folds, the gutter, under lifted leaves and in the stage's well | lower toward 0.4 if a pale page greys around a standing piece; 0 switches it off |
| `aoTint` [0.3, 0.2, 0.14] | the colour of that dark: a warm brown (the page's bounce), never soot | [0, 0, 0] is a neutral dark |
| `contact` 0.6 | the short, tight shadow at the foot of each standing piece, toward the lamp that casts shadows (the candle; the shaft in the morning) | 0 switches it off |
| `film` 0.6 | the filmic curve's share: the page under the candle rolls off to cream, the desk goes deeper | 0 is the old curve; 1 is the full curve (darker desk) |

- The before of any shot: add `&ground=0` to the studio URL (or `--q '&ground=0'` to `render/frames.ts`).
- One shot only: set `cin.grade.ao = …` (or `contact`, `film`) in that section's `update`, after `bookGrade`; the grade is reset every frame.
- More options (the lens fill `dofFill`, `aoRadius`, `contactLength`): `docs/progress/mv/sweep10/look.md`, the recipe at its top.
- Proof pairs: `out/review/mv10/15/`. Record: `docs/progress/mv/sweep10/15.md`.

## Look (sweep 10): cut card has a thickness
Every piece of the book cut to an outline (the houses, the cards, the stage, the flaps with a `cut`) shows its wall where the lens looks past the outline at a slant: the card's pale core, bright toward the flame, dim away from it. One control, at the top of `src/cinema/heroes/gd-book.ts`: **`CARD`** (drawn in the paper shader, `PAPER_FRAG_MAP`; no new geometry).

| field | what it does | to change |
|---|---|---|
| `thick` 0.08 | the card's thickness in cm | 0 switches the wall off; 0.04 is thin paper, 0.12 greyboard |
| `graze` 0.3 | the widest the wall is ever drawn, at a glancing view (thick / graze) | raise toward 0.5 if a wall reads fat on a card seen edge-on |
| `core` [0.9, 0.86, 0.76] | the core's colour (linear): paler and less yellow than the aged face | the paper figures' modelled edges take it too (`gd-figures.ts` `edgeMat`, through `cardCore()`) |
| `turn` 0.7 | how far the wall's light turns from the face's toward a square-cut wall's | lower for a calmer edge (0 = lit as the face) |
| `slope` 0.12 | the reach (cm) the outline's direction is read over | wider is smoother on slanted edges |

- The before of any shot: add `&card=0` to the studio URL (or `--q '&card=0'` to `render/frames.ts`): no wall, and the figures' old tan edge.
- The cut outline is read with `textureLod` inside the wall's branch: with `texture2D` the wall drew in beads along slanted edges (38.3, the roofs).

## Look (sweep 10 round 3): the book has a place
In the low wides the book was a lit band in pure black: the oak's print is very dark and nothing stood behind the desk. One control, at the top of `src/cinema/heroes/gd-book.ts` beside `GROUND_LOOK`: **`ROOM`** (every section's book takes it).

| field | what it does | to change |
|---|---|---|
| `desk` 3.4, `reach` 58, `at` [-14, 2] | the oak gives back this many times more of the lamp in a soft pool round the book (centre `at`, world x and z; radius `reach` cm). It scales the wood's own colour, so shadows on the desk keep their depth | lower `desk` toward 2 if the desk competes with the page in a top-down wide; 1 = the oak as before |
| `far` 0.22 | the share of the lift that reaches the whole desk | 0 = the pool only |
| `even` 0.45 | evens the grain's contrast inside the pool (lifted as it was, the figure read as hard stripes at a low angle) | 0 = the grain as printed |
| `day` 0.35 | the share of the lift kept in the morning (123-172: the window's shaft already shows the wood) | |
| `bounce` 0.06 | the desk's light back onto the text block's edges (the tail edge faces the lens in the low wides and was a black band under the pages) | 0 = off |
| `wall` 0.4, `wallSeen` 0.55, `wallDay` 2.2, `wallZ` -164, `rail` 26 | the far wall: an oak dado under plaster, painted as the candle lights it (`wallTexture()`), unlit and soft; its level follows the candle and the morning | the lens only sees its foot, at the very top of the lowest shots; its main work is the sheen below |
| `sheen` 0.8, `sheenSoft` 4 | the wall's glow mirrored in the oiled oak by the view's angle: from low down, the desk beyond the book is a soft warm sheen that falls off, never black (31.9-34.1, 9:16's 174-195) | 0 = off; lower if the top of a low shot draws the eye from the scroll |

- The before of any shot: `&room=0`.
- The wall's colours are held grey and yellow: the film's warm grade turns any dim orange to red.

## Look (sweep 10 round 3): the Great Ring's lamp (197.2-206)
The fold-out lies 45 to 90 cm beyond the candle's reach, so the map that explains the line was the muddiest thing in its own shot. `sections/e-book.ts` **`PLATE_LAMP`**: a second warm flame held over the map, out of frame (a spot with no shadow pass, always in the scene at 0 so no shader is rebuilt).

| field | what it does | to change |
|---|---|---|
| `intensity` 1250 | the lamp's strength | 0 = off; above about 1500 the cutaway close (200.5-201.7) goes pale |
| `from` [4, 50, -24], `aim` [6, 0] | where it hangs from the ring's centre (x toward the fore-edge, y up, z toward the reader) and where its pool is centred | further toward -x it lights the page and the bill's red wafer goes pink (204.8) |
| `angle` 0.56, `penumbra` 0.85 | the pool's half-angle and soft edge | wider = flatter, and the page beside the plate is lit too |
| `p2` 0.35 | the share that comes up with the first panel; the rest with the second. It falls the same way as the plate folds back (205.75-206.5) | |

- The before: `&lamp=0`.
- **The plate's droop** (`sections/e-fold.ts` `PLATE_REST` 0.15 cm): the open plate's far edge rests this far above the desk, solved on the page's own slope at the fore-edge. Before, its last 5 cm went under the desk and the ring was cut by a ragged edge (hidden while the desk was black). `&droop=0` shows the old droop.
- **9:16's cutaway** (`sections/e-cam.ts` `O2_P_UP` 4 cm): the frame's centre this far up the plate from the cutaway, so the ring fills the upper half and the desk under the plate's foot is a fifth of the frame, not a third.

## Look (sweep 10 round 3): light through standing card
A `book.fold()` piece standing between the lens and a light was flat grey on the side we see. `src/cinema/heroes/gd-book.ts` **`CARD_THRU`**: each face of a standing fold glows with a share of the light falling on its other face (the candle, the morning's shaft, the window), through the paper shader's warm `uGdGlow`, set per fold every frame in `GdBook.poseThru()`.

| field | what it does | to change |
|---|---|---|
| `k` 0.22 | the share of the far face's light that comes through | 0 = off; at 0.3 the keynote's red curtains (141) glowed hot |
| `gobo` 0.5 | the share of the window's shaft a card takes on average through the leads | |

- The before: `&thru=0`. Seen most in the morning (123-173: the keynote's wings, the rocket's fins); by candle, on a fold at the page's foot.
- This light is not shadowed (a card's own shadow can't be told from another's in the shadow maps: wrapping three's `RE_Direct`, as `gd-figures.ts` does for cards with a modelled thickness, gave nothing on a one-plane fold). A fold deep in another piece's shadow still glows a little.
- Only `fold()` pieces: flaps, the cover and the fold-out's panels keep their tuned glows (`FLAP_GLOW`, `COVER_GLOW`, `PANEL_GLOW`).

## Small fixes (sweep 10 round 3, the critic's list)
| what | where | how |
|---|---|---|
| the engineer's stamp is as wide as its print (162.4-163.8) | `sections/rocket-spread.ts` `RS.stamp.w` 18.3 | the printed row is 17.8 x 2.35 cm (`rocket-art.ts` `stampImpression`); at 9.6 cm the print showed to both sides of the block while it was pressed. If the row's print changes width, change `w` with it. `&stamp=0`: the old block |
| the potions chest is first seen on the cut into the council (72.03) | `sections/v2.ts` (`chest.update(t, show)`), `c-props.ts` `Chest.update` | it showed from 2% of its rise, in the wide's last two frames (71.97, 72.00), a grey ghost on the page. Now it is not drawn before the shot that cuts in (`TURN_IN.at + TURN_IN.dur + TURN_WIDE_AFTER`). `&chest=0`: as before |
| the town's flap is printed like the plate round it (13.7-17.0, and near 37) | `sections/a-town.ts` `FLAP_MEADOW` | a footpath, a hedge of bushes with a gap for the path, a second flock, grass tufts on the flap's face (`pathX`, `hedgeY`, `hedgeStep`, `flock`, `tufts`). `&flap=0`: the face as before |

## Lyric hand-offs across a move of the scroll (sweep 10 round 3)
The rule stays: a scroll changes place only between lines. How to write it so the kit hands the two lines on cleanly (`look.ts`):

| what | where | how |
|---|---|---|
| the change comes a hair after the line's last word | `look.ts` `AFTER_LINE` (0.02 s) | `if (t < lineEnd + AFTER_LINE) return <the place it was sung in>`. On the word's own last instant the kit took the line for one sung across the move and drew its last frames in the new place |
| two lines in one voice with a move between them | `look.ts` `moveAt(t, change)`, `MOVE_SPAN` (0.6 s) | spread `...moveAt(t, lineEnd + AFTER_LINE)` into the looks on both sides: it switches the kit's swap-on-one-scroll (`BOOK.clearFirst`) off round the change, so the older line leaves where it was sung and the newer comes in at its own place. Used in `ch1.ts` (51.72 "Somebody worse…" to the dream's scroll, 55.06 to the pack's) and `ch2.ts` (16:9, 106.65) |
| a move must be more than 0.03 of the frame | `v1.ts` `WONT_PLACE_P` (0.145) | 9:16's "I won't fail!" sits at 0.145, the town's scroll after it at 0.1: at 0.09 the kit saw no move, and the scroll swelled for the next line under "fail!" and shrank back |
| a scroll that moves on a camera cut | `rocket.ts` `lyrics()` | key it to the cut's own time (`t < T.tell`, the dur-0 camera key), never a lead before it: 0.05 s early the scroll jumped a frame ahead of the cut (149.80) |

| the engineer's stamp in 9:16 | `rocket-spread.ts` `STAMP_HOVER` (z 18, zP 30, yP 12) | where the stamp comes down from and lifts away to. 9:16's tall frame held the 16:9 hover (18 cm over its row): the stamp appeared whole in one frame, sat three frames, then travelled, and parked again on its way out (162.43, 163.7). In 9:16 it starts `zP` cm up and `yP` cm up the page, out of frame, so it enters and leaves moving. If a new 9:16 framing of the row shows it parked again, raise `yP` |

| the shade under and beside a turning leaf (every page turn in the film) | `heroes/gd-book.ts` `TURN_SHADE` (depth 0.55, floor 0.12, in 0.08, ease 0.23, tip 0.75, land 0.07, pre 0.25, back 0.3), `book.shade(t, base)`, `CANDLE_SHADE` (0.72) | sweep 10 round 4. A lifted leaf stands between the candle and the far page for nearly the whole turn (its free edge trails and whips over in the last two or three frames), so with one hard shadow the page under the leaf was black (18.2-18.5) and lit again in one frame at each landing (55.20, 58.97, 71.90, 80.07, 84.83, 110.47, 124.13). Now the candle's shadow strength follows every scheduled turn: `depth` while the leaf stands (the page under it is dim paper from the first frame), thinning to `floor` over `ease` s, ending as the free edge comes down past `tip` of its swing (worked out from the turn's own `curl`: a curled leaf's edge trails to within three frames of the landing, a stiff one crosses two thirds of the way through: 80.07, 84.83), back to the level at rest over `back` s after it lands; a backward turn (the leaf lifts on the candle's side) thins to `floor` over `pre` s before it lifts, deepens over `ease` once its edge is past `tip`, and thins again before its last `land` s. `book.update` sets it every frame; a section with its own level at rest sets `book.light.candle.shadow.intensity = book.shade(t, <its level>)` after `book.update` (v1: 1; v2: the card turn's level; ch1: the town's 0.62, then 1; the ending: 1, and the riffle keeps one steady level, `RIFFLE_THIN.shadow`). Darker under the leaf: raise `depth` (above 0.7 it goes muddy); a softer landing: lower `floor` or lengthen `ease`. `&turn=0` on the studio URL: one hard shadow, as before |
| the candle through a turning leaf | `v1.ts` `TURN_THIN`, `v2.ts` `TURN_IN_THIN`, `ch1.ts` `TURN_THIN` (`through` 0.8, `ramp` 0.25; their `shadow` is no longer read: the shade is `TURN_SHADE`'s) | while the leaf turns the candle shines `through` it, eased over `ramp` s, so its far face is warm paper and not a dark slab. The leaf's light cap (`LEAF_CAP`) is off while `through` is on: if a leaf burns white under a banner, lower `through` |
| a leaf lit through that burns pale as it lands | `heroes/gd-book.ts` `book.update(t, { through, cap: true })` | `through` switches the leaf's light cap (`LEAF_CAP`) off; `cap: true` keeps it. v1 passes it for the turn back to the town (its leaf lands face-on to the flame: four pale frames and a drop of 15 at the landing in 9:16, 34.83-34.97) |
| the town's shadows (the dark bands across THE TOWNE) | `sections/a-town.ts` `TOWN_SHADE` (0.45), `TOWN_CAST` (false), `townShade(rest)` | sweep 10 round 4, critic #4. The candle is low and far to the left, so each standing house threw a shadow five or six times its height: black bars over the gutter and the right page's roofs, and off the book onto the desk (15.7-18.2, 34.9-45.6). The standing folds cast no shadow of their own (`TOWN_CAST`; the grounding keeps the dark at each foot) and while the town stands the candle's other shadows (the people, the flap) are `TOWN_SHADE` strong at rest: `intro.ts`, `v1.ts`, `ch1.ts` pass `townShade(<their level>)` to `book.shade`. Soft cast shadows instead: `&towncast=1` (or `TOWN_CAST` true); `&townshade=0.6` tries a level; `&bands=0`: as before |
| a card or scroll that lay on printed words or on the singer | each section's `lyrics()` | sweep 10 round 4, critic #3. 16:9: the first card beside the title page (`intro.ts` `TITLE_SLIP`, `&slip1=0`); "With the gold we'll feed the hungry…" one row across the dark above the cards (`final.ts` `BAND.vision`, `&vision=0`); the cutaway keeps the scroll at the foot under THE TUNNEL, CUT OPEN (`outro.ts`, `&cutaway=0`). 9:16: the decree's three cards (`intro.ts` `DECREE_SLIP_P`: top, foot, planks; `&slip2=0`); Death's first line at the frame's foot (`death2.ts` `LINE1_P`, `&line1=0`); "You only thought you were" above the page's head (`outro.ts` `BAND.thoughtTopP`, `&thought=0`). Each flag shows the old place |
| the room behind "And if you fail?" / "I won't fail!" (31.6-34.1) | `sections/v1.ts` `PAIR_ROOM` (room 4, roomP 3), `book.update(t, { room })` in `heroes/gd-book.ts` | sweep 10 round 6, critic 4 AAA 2. The low two-shot looks across the desk's dark side, away from the candle: the top third (16:9) and the top half (9:16) were pure black. `room` is the far wall's level in this shot as a multiple of `ROOM.wall`; the lens sees it mirrored in the oak beyond the book as a soft warm horizon. Cut to cut (`V.ifYouFail - CUT.pair` to the turn back), so nothing ramps. Brighter: raise it (10 reads as a lit olive floor; 2.5 is barely there). `&pairroom=0`: the before |
| the lamp going out on the end card (223.96-225.2) | `heroes/gd-book.ts` `SNUFF` (0.3 s) and `candleOut`; `sections/e-book.ts` `MOON` (0.2), `MOON_RISE` (1.2 s), `E.moon(t)`; `sections/final.ts` `MOON_EXPOSURE` (0.015) | sweep 10 round 6, critic 4 #8. The flame guttered on a sine for 0.7 s (half its level on the first frame) while the window's light rose in step with it: four frames of flutter, then a page brighter and paler than by the lamp. Now the flame falls once over `SNUFF`, the window's light comes up over `MOON_RISE` from the click (fast at first), and the page settles a little under its lamp-lit level. A darker dip: lengthen `MOON_RISE`. A brighter last page: raise `MOON_EXPOSURE` (the grade is steep here: 0 gives a mean luma of 88 of 255, 0.08 gave 118; by the lamp it is 102). `&snuff=0`: the before |
| 9:16's scales shot (80.3-84.0) | `sections/v2.ts` `SCALES_P` (dx 2.3, back 1.13) | sweep 10 round 6, critic 4 #7. The tall frame held the brother's arm at its left edge and half the sister at its right while she sings "And think of the cost if you're wrong!". The portrait lens aims `dx` cm further right on her page and stands `back` times as far off: the balance and the sister whole, the brother out of frame. 16:9 is untouched. `&scalesp=0`: the before |

Check a hand-off: frames every 1/30 s across it in both aspects (`out/mv915/bin/tstrip.sh`), no line in two places, no two lines on one scroll.

## Polish pass (2026-10-23, mv-15): the camera's rules, the talking figures, and every new constant
The user's rule for every camera here: **hold still within a shot, or make one slow, eased move; cut between framings, never whip; no handheld drift.** Every former whip is now a hard cut on a word (chosen by `sub.frameT`, so a cut frame never averages two shots), each held shot creeps in a few per cent, and every page turn is watched in a still wide of the spread. Check any camera edit with the probe (no edits while it runs: each reloads its page):
```bash
npx tsx tools/mvqa/campath.mts --video gold-3d --base http://127.0.0.1:<port> > cam.jsonl && python3 tools/mvqa/camana.py cam.jsonl   # add --w 216 --h 384 for 9:16
```
After the pass: no whips in either aspect; every 16:9 move peaks ≤ 28 px/frame (9:16 ≤ 44 at 1920 tall).

**A scroll changes place only between lines** (the moment the line before has been sung), never mid-line: each section's `lyrics()` switches on a line's end (ch1 `willEnd`/`skillEnd`/`illEnd`, final `death2End`/`illEnd`), and the rocket places a singer's scroll once per line from the singer's pose `BAND_AT` s into it.

| file | constants (top of the file) | what they do |
|---|---|---|
| `heroes/gd-figures.ts` | `TALK` (lead, openMin/openMax/openFull, phraseOpen, joins, smooth/smoothTaps, accent/accentPeak/stressDur, lift/liftLean/liftIn/liftOut/inhale, bodyLag/bodyK), `FOLLOW` (elbow, head, baby, over, zeta), `MOUTH` | how every paper figure talks: `say(words)` opens the mouth on each word's syllables (counted from its text by `syllables()`), half-open through a phrase, low-passed; the head lifts on long (stressed) words with weight and the body follows; `sing()` is an inhale then a gentle lift (no bob). The mouth is one shape: the open mouth grows down from the upper lip's line (`MOUTH`, in the head shader's `figMouth`). In every pose change the forearms, head and baby follow the upper arms a beat later (`FOLLOW`); a 'spring' pose overshoots about a tenth (`FOLLOW.zeta`) |
| `heroes/gd-death.ts` | `DANCE` (move, lag, hop), `MARCH_EASE` | Death's dance step: a smooth swing over `move` of each step, a hold, a hop through the swing, arms and skull `lag` s behind; a procession's march sets off and draws up gently |
| `heroes/gd-book.ts` | `COVERED_HIDE` | a mount on the page a landing leaf covers hides once the leaf's swing over it passes this (a flat figure stood a hair proud and poked through the landed leaf) |
| `sections/intro.ts` | `CAM` (deskPush, titlePush, kingPush, notePush, titleCut, kingCut, ruleHoldUntil, fullBack, noteCut, townCutP) | the establishing shot breathes in; cuts on "Long" (title) and "King"; the turns in the wide; one slow glide down the broadside (prize → rule, `curveV3`); the rule held, a slow pull back to the whole broadside; the note held to v1's downbeat (9:16 cuts in to the town after the turn) |
| `sections/v1.ts` | `CUT` (dial, shelf, yellow, decree, both, pair, wont), `CREEP`, `PEOPLE_GLIDE`, `LINE1_PLACE` | one slow glide to the furnace, then cuts: the dial on "brassy", the jars on "Boil", the dial on "yellow", the decree on "The King", dial + PROTONS on "I'm close!", the two singers on "And if you fail?" (9:16: her, then him on "I won't fail!"); a cut to the town on "If"; one slow glide down to the people from `PEOPLE_GLIDE` s before "Me"; the first line's scroll high over the desk during the glide (`LINE1_PLACE`); 16:9's wide of both singers: "I won't fail!" centred above the brother's cap (`BAND_OVER_CAP`, sweep 7 defect 24: beside his mouth it was clamped over his head) |
| `sections/ch1.ts` | `CUT` (r2, r3, wide, after), `CREEP` | R1 held; a cut to the lanes (one slow truck); a cut down to the brother and the note; the wide spread for each turn; the dream and the pack held, creeping in |
| `sections/death1.ts`, `death2.ts` | `IN_MOVE`, `LINE_IN`, `W2_CREEP` / `N2_CREEP` | one slow move in from the turn's wide (from the section's first frame); cuts to the notebook / dial page and back to Death as each line arrives |
| `sections/ch2.ts`, `b-road.ts` | `CUT_WIDE`, `CREEP`, `FOLLOW_SMOOTH`; `WALK_STEP`, `walkEase` | M1 follows the walking brother smoothed; cuts to M2, M3, M4, each held; the walkers set off and stop gently, stepping (sweep 8 block below) |
| `sections/v2.ts` | `TURN_WIDE_AFTER`, `HEADS_CREEP`, `SCALES_SETTLE`, `SISTER_UP`, `SISTER_HIGH_X` | the shot list gains a still `wide` for each of the three turns (from the folds to the landing); the heads shot is a held close on the elders; the scales aim at the town's pan where it hangs after the slam (never its live swing); no desk shake |
| `sections/d-cam.ts` | `cut(t, pose)` | a dur-0 key is a hard cut chosen by `frameT`; no handheld drift |
| `sections/alch.ts` | `CUTS` (landed, wide, word), `S1_MOVE`, `BOSS_MOVE` | one slow push from the spread to the flap; a cut to the spread for each turn; a slow crane to the keynote; each boss's framing over 1 s; cuts to the dial on "AI", the emblem, the well |
| `sections/rocket.ts` | `RCUT` (word, stamp, crazy), `DOOR_PUSH_FROM`, `TELL.atP` | the wide held into a cut to the porthole on "rocket" (the two-shot is gone); cuts on "Relax", "Rockets", "Show", "Can't", "experts", the stamp, "crazy", "That's", "And"; a slower push in through the door; 9:16 frames "Tell me why…" on the mother |
| `sections/rocket-spread.ts` | `SWIVEL` (lead, dur), `BOSS_SCALE` | the engineer and the AI maker stand back to back on one fold; on "talk" the pair swivels half round and the AI maker faces us (no figure folds through another); he is a little smaller, so he hides wholly behind the engineer until then |
| `sections/e-cam.ts` | `CUT` (word, click, bill, wide), `VISION_TILT`, `F8_FROM`, `O9_MOVE` | the final's whips across the gutter are cuts on each singer's first word; a slow tilt up to the vision; a cut back to the whole spread on the last "There"; one slow rise as everything folds; one slow move as the plate unfolds; cuts to the cutaway, the slip, the bill, the refold, the dials, today's dial, the last spread and the end card |
| `sections/final.ts` | (`placeScroll`) | the vision's low scroll holds for the whole of "With the gold…" |
| `sections/outro.ts` | `LINE_IN` (+ e-cam's exported `CUT`) | the long "Lead can turn to gold…" scroll is high from the line's arrival and changes place only on the camera's cuts (low on the slip shot) |
| `sections/d-bridge.ts` | `SLIP_STACK` (1.3 cm), `SLIP_ROCK_REST` (0.35), `SLIP_HOVER_STEP` (0.12) | the wishes slips (W0-W2, 143.7-147): they settle over the well's mouth one above another (the next to drop lowest, `SLIP_STACK` cm apart) and rock less as they settle (`SLIP_ROCK_REST` of the rock left), so a waiting slip never cuts through the one below; each later slip floats `SLIP_HOVER_STEP` × `SLIP_FLOAT` higher on its way over (sweep 7: before, all four settled at one height and sliced through each other, 145.5-146.8) |
| `sections/alch-well.ts` | `CURB` (rIn 4.45, wall 0.72, courses 4, courseH 0.74, blocks 15, gap 0.05, coping, wash, plaque) | the wishing well's curb (sweep 7 pass 10, lens B: it was a flat brick card in front of the posts' card, two loose cards from W1's high wide): a round wall of engraved dressed stone, staggered courses, a coping ring, the WISHES plaque (`D_ALCH.wishes.plaque`) bent round its face; it rises as a parallelogram fold whose top lies toward the reader (never across the posts' fold, which stands `WELL.backGap` behind it). `CURB.rIn` is also the printed shaft's radius (`WELL.r`); keep it above the slips' widest settle (`d-bridge.ts` › `SLIP_SPREAD`) |
| `sections/d-bridge.ts` | `SLIP_SPREAD` (0.7), `SLIP_SETTLE` (`CURB_H` + 0.5), `SLIP_SINK` (10) | how far apart the wishes slips drop into the well (all four inside the curb); how high the lowest settles over the mouth (above the coping, so none brushes the rim); how far each sinks into the shaft |
| `sections/e-fold.ts` | `BACK_SHOW_THROUGH` | the fold-out's panel backs show the plate's print through them, faint and mirrored |
| `sections/rocket.ts` | `NOTE_P` (x, size, up), `BAND_TELL`, `BAND_RELAX` | 9:16: the expert's-note and fool's-cap shots hold the cap and the whole note and aim up the page, so the scroll sits on the margin and the table's heading stays under the frame (mv-sweep-3; `CAP_UP_P` folded in); the mother's and the engineer's scrolls at fixed places in their shots |

**Round 3 (2026-10-26, mv-15b/mv-15c): the review's items.**

| file | constants (top of the file) | what they do |
|---|---|---|
| `heroes/gd-figures.ts` | `FigOpts.through` (the card's translucency, default 0), `fig.sink(t0, dur, depth?)` | a figure with `through` gets its own materials whose shader lets a light behind the card through (`FIG_FRAG_THROUGH` wraps three's `RE_Direct`): a figure turning on its fold past a side light glows warm with its print instead of going a black silhouette. `sink()` slides a figure straight down through a slit in the page (hidden once wholly under) |
| `sections/v2.ts` | `ELDER_THROUGH` (0.45) | every elder is printed on both sides (no white ghost when one turns) and lets the candle through mid-turn ("The elders never agree", 78.3–78.9) |
| `heroes/gd-figures.ts` | `FIG_EDGE` (0.9) | a translucent figure (`through` > 0: the elders) turned edge-on to the candle keeps `FIG_EDGE` × `through` of its light, so a turning elder no longer goes dark for 2-3 frames mid-turn (78.33, 78.77-78.87; mv-sweep 2026-10-30); 0 = as before |
| `sections/v2.ts` | `P_TWO` (broBack, broMargin, sisBack, sisMargin, azCard, azSwivel) | 9:16 two-shots on the principles card: the brother and the card on "Why are you so sure I'll fail?…" (his back, hat and raised arm `broBack` cm in from the frame's left), the card and the sister on "Why are you so sure you won't?…"; held, square to the card, lens offset toward the singer (`twoShot()`) |
| `sections/v2.ts` | `ROW_SCROLL_W` | 16:9: the council's and the row's scrolls run the frame's width, so a line is one row and the hand-off on "Go before the elders…" stays inside the frame's top |
| `sections/rocket-spread.ts` | `SWIVEL` (lead, dur, tuck, sinkAt, sink) | on "talk" the engineer tucks his arms in, the pair swivels, and from `sinkAt` of the way round the engineer slides down through the fold's slit behind the AI maker (no two heads, no four arms) |
| `sections/e-fold.ts` | `PANEL_GLOW` (0.45), `PANEL_GLOW_HOLD` (1.6) | the fold-out's panels are lit through by the candle while they stand up (`min(1, HOLD * sin(pi * p))` of `PANEL_GLOW`): the upright panel at 198.7 reads warm paper, never a cool grey card |
| `sections/final.ts` | `placeScroll` (`holdForCut`; e-cam `CUT.word`) | from the end of "…but Death!" to the cut to the brother's vision on "With", the scroll keeps her line's place and side, so his line inks in there and the scroll moves once, low, on the cut |
| `sections/ch1.ts` | `GESTURE` (lead 0.1, dur 0.7) | the brother's point on "If" and fist on "Somebody" start just after the cut and swing over 0.7 s with a small overshoot (at 0.4 s the arm crossed in one smeared frame) |
| `heroes/gd-book.ts` | `update(t, { through })`, `LEAF_GRAZE` (0.9), `GRAZE_BAND` (0.35) | photosensitivity (mv-flash): opt-in paper translucency on a turning leaf. The face turned away from the candle glows with `through` x the light on the other face, and within `GRAZE_BAND` of edge-on to the flame (just before a leaf lands) both faces keep `LEAF_GRAZE` x `through`, so a fast leaf is warm paper, never a dark slab strobing against the lit spread. Off (0) unless a section passes it |
| `sections/e-riffle.ts` | `RIFFLE` (step 0.55, dur 0.55) | photosensitivity: the riffle turns a leaf every 0.55 s (was 0.42, 3.5 flashes a second); each lands as the next lifts; the dials leaf lands by 210.0, before "You were never close" |
| `sections/e-book.ts` | `RIFFLE_THIN` (through 0.8, shadow 0.45, ramp 0.3, land 0.3) | while the riffle's leaves turn, the candle shines through them and the shadows lift to 0.45 (eased in and out) |
| `sections/ch1.ts` | `TURN_THIN` (through 0.8, shadow 0.25, ramp 0.25) | around ch1's two leaf turns (rivals -> dream, dream -> pack) the leaf is lit through and the shadows lift, so turn 1, in a wide between two cuts 0.9 s apart, no longer strobes (centre 3.5 -> 1.5 flashes a second) |
| `heroes/gd-book.ts` | `LEAF_CAP` (1.15; 0 = off), `LEAF_CAP_EASE` (0.3); the paper shader's `PAPER_FRAG_CAP` | mv-1516 (review-c item 2): a turning leaf rising toward the candle, above all its lagging free edge as it lands, turned square on to the flame, burned out white and its bloom hazed over the cream banner (84.5 "Why are you so sure", 110.5 "There is no winner", both aspects). Now, on the turning leaf only, each point's candle light is held to `LEAF_CAP` x what the open page gets at the same place (Lambert over distance^decay, per pixel; the whole outgoing light scaled), eased in over the turn's first and last `LEAF_CAP_EASE` of sin(pi u); off on a leaf lit through (`through` > 0: the riffle, ch1's turns, balanced for photosensitivity). Every turn is warm lit paper a touch brighter than the page, its edge crisp, the bloom untouched. Raise `LEAF_CAP` for a brighter leaf |
| (shared, for the director) | `kit/lyrics.ts` | blank slips at hand-offs (4.17–4.27, 7.63–7.73, 16.2–16.3): on the slip and banderole grounds the words fade out a frame or two before their ground does, and the next line's dim words ink in after its ground appears; a kit fix (the ground's fade following the words') would clear them in every film |

**Sweep 7 (2026-11-01, mv7-15): the pop-up people under the town's flap (the user's note, 38.9-42.8).**

| file | constants (top of the file) | what they do |
|---|---|---|
| `sections/v1.ts` | `FLAP` (lead 0.8, dur 0.75, open 0.5) | the flap is all the way up before the sister starts to rise ("Me"), its foot upright and its top curled back a little, so every head comes up in front of it (it used to lift with her, its foot at 76°) |
| `sections/v1.ts` | `PEOPLE.feetIn` (0.35), `PEOPLE.press` (0.4), `PEOPLE.nameDrop` (0.32) | the people's fold lines sit `feetIn` cm in from the flap's front edge (were 1.6): lying flat, heads toward the hinge, they fit wholly under the flap; rising, they swing up in front of the standing flap with 2-3 mm to spare (their heads used to lie past the hinge, under the standing page, and rise up through it). Lying flat their jointed layers close up (`press`) under the flap's hinge height. The names write `nameDrop` under the fold line |
| `sections/v1.ts` | `PEOPLE_TURN` (left -0.25, right -0.15) | every card is turned toward the candle (far left): the three on the right were turned away from it and stood as dark cut-outs |
| `sections/a-town.ts` | `TOWN_FOLK` › `fold` (gate, church, house1, house2, house4, cottage); `POPUP.folk` (0.3) in intro.ts | a figure standing 1.1-1.4 cm in front of a fold lies across that fold's hinge when flat (head up the page, under its card), so in the intro it rises WITH that fold on the same curve (parallel, the card always behind it); risen after it, its head swung up from under the standing card and through it (14.5-15.3). The square's people and the lane's child, clear of every fold, rise `POPUP.folk` s after the folds on their own stagger. v1 raises folds and folk together (one curve) |
| `sections/a-town.ts` | `TOWN_FLAP.z` (0.1), `TOWN_NOTE`, `TOWN_NOTE_P`, `townNote(portrait)` | the flap's hinge height off the page (it lies over the pressed people, so nothing pokes through it as it lifts); the reader's note under the town (intro and v1 share it, via `townNote`) moved 0.5 cm down, clear of the names; 9:16 writes it in two lines (`SHARED.decree.noteP`, box `TOWN_NOTE_P` centred under the people: in one line it ran past both edges of 9:16's people shot, 41-44 s; sweep 7, critic #4) |
| `heroes/gd-book.ts` | `book.flap(..., { z, cut })`; `FLAP_SHADOW` (spread 0.14, spreadRaised 0.28, opacity 0.42), `flapShadow` | a flap's hinge height off the page (default 0.02); with `z` its contact shadow stays on the page. Every flap's contact shadow is a tight falloff `spread` cm wide round its edge (`spreadRaised` for a flap raised on pressed figures); it was contactShadow's blur, which grows with the piece, a pale grey halo a centimetre wide round the notebook's cover (65-66 s), ch2's slip, the town's flap and the lab's (sweep 7). Wider/darker: raise `spread`/`opacity` |
| `sections/v1.ts` | `FLAP_GLOW` (0.18), `FLAP_GLOW_IN` (0.35) | the flap's back (the people's street) glows warm with the bounce off the lit page in front (gd paper `uGdGlow`, via `book.flap(...).glow(front, back)` and a-town `update({ flapGlow })`), eased in with the lift: no black slab as it swings up (38.3-38.5), no cool grey card while it stands |
| `sections/ch1.ts` | `RIVALS[i].at` | each rival's fold line (spread cm), clear of every standing fold's base, the gutter's curve and the other rivals for the 4.4 cm it lies across: at lane1, lane2, lane3 and squareL they lay under house1, across the gutter and under house3, and rose up through the houses (47.2-51.7) |
| `heroes/gd-figures.ts` | `FigOpts.press`, `PRESS_OPEN` (0.25) | a figure lying flat closes its jointed layers up to `press` of their depth (so a flap can lie over it); they open out over the first `PRESS_OPEN` of a rise |

**Check a change to the flap or the people** with the clearance sum in `docs/progress/mv/sweep7/15.md` (the head's path against the flap's curl) and frames at 38.3, 38.6, 39.0, 39.6, 40.5, 40.9, 43.0 in both aspects: no head under or through the standing flap, no figure over the closed one.

**Sweep 7, pass 3 (2026-11-01, mv7-15): every page turn's contacts (the collision probe's list) and the plain shots.**

| file | constants (top of the file) | what they do |
|---|---|---|
| `heroes/gd-book.ts` | `LEAF_CURL` (0.42); a turn step's `curl` (`book.schedule([{ t, show, dur, curl }])`, default 1) | how far a turning leaf's free edge leads as it lifts and lags as it lands. A leaf that carries standing folds or a mounted part turns as stiff card (`curl: 0`): with the curl, the rigid folds glued across the page cut through the bending leaf and through both pages. Used on the town's leaf (`TURN2_CURL` in intro.ts, 13.66: the decree's pasted broadside stood off the curling leaf and showed through its back as a pink streak, 9:16 14.30), the keynote stage's leaf (143.35), the well's (147.3), the pack's (crucible and dial, 58.5), the riffle's last leaf (the gold dial on its back, 209.9) and the dials' leaf (220.8) |
| `sections/d-bridge.ts` | `POPUP_LEAF_CURL` (0) | the curl of the stage's and the well's leaves (wishes and rocket turns) |
| `sections/b-pack.ts` | `PACK_LEAF_CURL` (0) | the curl of the pack's leaf on the turn to Death's woodcut (ch1 and death1 share it) |
| `sections/e-book.ts` | `TURN_END.curl` (0) | the dials' leaf on the turn to the end, and the riffle's last leaf (landing as the dials' left page) |
| `sections/alch-stage.ts` | `STAGE.prosc.w`, `STAGE.audience.w` (19.4, were 21.6) | the two front folds stop 1.3 cm short of the gutter's curve: their straight base, glued across it, swung into the left page as the leaf turned (143.5-143.7) |
| `sections/d-bridge.ts` | `FLAP_SHUT` (0.05, 0.5 of `TURN_STAGE_DUR`) | the lab flap (the old crucible under its cobweb) shuts as the stage's turn lifts the leaf, so the leaf lands on a closed flap (it stood open and the landing leaf cut through it, 129.4) |
| `sections/d-bridge.ts` | `SLIP_LETGO` (0.48, was 0.3), `SLIP_POP` (y 1.2, z -2.6, dur 0.3), `SLIP_RISE` (x 0.8, y 3.2, z -2 cm) | the wishes slips let go once the backdrop lies folded flat on the near-upright leaf (they lie past its head there) and are blown up and back, clear of its sweep (the leaf's head swept through the lowest slip, 143.7-143.9); then they float over to the well |
| `sections/e-dials.ts` | `FLIP.lift` (3.4 cm) | how high the hand lifts a dial's disc to turn it over on "never" / "neither": it clears the disc's radius (3.05) edge-on (2.4 dipped it through the page for a frame, 211.7 and 219.1) |
| `sections/e-fold.ts` | `BACK_SHOW_THROUGH` (0.1, was 0.18), `BACK_TINT` (#E8D2A6, 0.42), `BACK_WASH_THROUGH` (0.3); `book.piece(..., { backPaint })` | the fold-out panels' backs are warm laid paper with the plate's colours faintly through (they read as a cool grey card, 197.5-198.8) |
| `sections/alch-stage.ts` | `DRAPE` (folds 13, spread 0.55, crest 0.32, lit 0.3, deep 1.0, ground 0.74, shadow #1F3763 at 0.42) | the keynote backdrop's drapery (sweep 7, lens B, 129-143.4): a deep azurite stage curtain in folds of uneven width, each lit to a spared crest on the candle's side and turning into a shadowed flank with a second, deeper wash; 14 even folds of one tone read as corrugated tin at full size. More velvet: raise `shadow.alpha` or `ground`; calmer: lower `spread` |
| `sections/ch2.ts` | `MAP_LIGHT` (fill 0.15, expo 1.0, in 0.8, contrast 0.12, vignette 0.5) | ch2's map light (sweep 7, lens B): the cool window fill and the room's ambient drop to `fill` of the rig's while the map is on screen, so the candle rakes across it warmer and deeper; the grade's contrast gains `contrast` and the lens's falloff `vignette` (pass 10: at fill 0.4 alone M1 still read as a pale page filling the frame); eased in over `in` s from the section's start and out over the wide before the turn to death2. Raise `fill` toward 1 and `vignette`/`contrast` toward 0 for the flatter look |
| `sections/b-road.ts` | `SLIP_BACK` (through 0.12, ink 0.7, inset 0.35, wash 0.12, ornY -0.1), `SLIP_MOTTO` (y -0.55, h 1.25, size 0.5), `MINI.ground` (0.12) | the vision slip's verso ("his Dreame", lifted toward the lens on "feed", 104.6-106.8): the cloud showing faintly through the paper, mirrored; a double rule, the emblem's motto WHAT THE GOLD WOULD BUY (`CH1.dreamMotto`, ch1's dream page's own) in engraved caps by the hinge, turned so it reads upright once flipped, with a pair of printer's fleurons above it; a light ochre wash. Under the slip the page carries only the miniature (the map's washes in the slip's box are lifted with its ink), hand-coloured by `b-dream.ts` › `paintDreamMini` over a light ochre ground (sweep 7, critic #3: a small pale sepia roundel and a blank cream card) |
| `sections/b-road.ts` | `MAP_COLOUR` (ground 0.3, wood 0.5, hill 0.36, roofs 0.55); `scatter()` | ch2's map hand-coloured as the period did it: a fuller ground, every wood a deeper green, every hill umber-ochre, each town's roofs vermilion (it read washed out, 97-106) |
| `sections/b-road.ts` | `CITY` (X 13.9; `front` walls y 4.4, 5.6 x 1.8; `back` towers y 7.1, 5.0 x 6.2), `CITY_FOLD` (back 0.62, front 0.5 s before the turn, over 0.42 s); `cityWalls`, `cityTowers` (the engraving, wash and cut of each card); `city()` prints only the hill and the yard now | THE KING'S CITY stands up off ch2's map as two engraved, hand-coloured cards (sweep 7, defect 7: the race's goal as a pop-up, the map's own town-in-elevation stood on its fold), seen in M2 (100.3-103.4); it stands from the section's start and folds flat before the leaf turns to death2 (`road.city.foldAt(turn)` in ch2.ts and death2.ts). The cards' glue tabs are hidden (no blank paper over the print). Their footprints clear the rivals' last steps (X 10.1) and lie flat without overlapping: moving the city or its cards, keep the back card's fold line behind the walls' flat reach (front.y + front.h) and X - w/2 > 10.6 |
| `sections/b-dance.ts`, `death1.ts` | `MARBLE` (row, wave, period, alpha, cols); `COVER_GLOW` (0.22); `book.flap(..., { backPaint })` | the notebook's open cover shows a combed marbled endpaper inside its calf turn-in, lit by the bounce off the page as it opens (a dark hatched slab before, 65-68) |
| `sections/b-dance.ts` | `LABEL_WASH` (color #b89e74, alpha 0.75) | the notebook's paper label is an aged buff paper (a multiply wash over the label only, in the flap's `paint`): left bare (the page's cream) it burned to clipped white as the cover lifts its face to the candle (66.2-66.4, both aspects; sweep 7, pass 17); now its hottest is a warm buff under the page's own highlights, and at rest it reads as an old label on the calf. Paler: lower `alpha` (at 0.4-0.7 of a paler buff it still clipped) |
| `sections/b-dance.ts`, `death1.ts` | `QUILL` (pot base centre, r, h; the quill's nib, tip, bow; `drawQuillVignette`, `paintQuillVignette`); `W2` (16:9 y NOTEBOOK.y + 2.6; 9:16 wP 18.0, xP -0.35, yP NOTEBOOK.y + 1.0); `NOTE_HOPE` | W2's left page (65.2-68.45): an engraved vignette printed above the open cover's place, the brother's quill laid across a dry stoneware inkwell with a cobweb in its mouth (no recipe was ever written; the leaves stay empty); 16:9 W2 frames 0.6 cm higher so it fills the upper left (its top stays under the parable's last line: raise `W2.y` past ~+2.8 and the parable shows cut at the frame's top); the note "No recipe. Only hope." sits over the notebook, right of the inkwell (sweep 7: before, the left 60% was bare paper until the cover lifted). 9:16 W2 holds the page's width (pass 15: at 14 cm the parable's letterpress, 16.8 cm wide, ran off the left edge): the chapter head and the parable whole, the vignette, the notebook, and the cover lying open at the left; narrower than ~17.6 cuts the parable or the open cover. Move the vignette: `QUILL.pot`/`nib`/`tip` together (keep the shaft resting on the lip: at the pot's x the shaft's y ≈ the lip's far edge) |

**Sweep 7, pass 4 (2026-11-01, mv7-15): Lens B on the rocket's left page (the table and HER QUESTIONS were flat print).**

| file | constants (top of the file) | what they do |
|---|---|---|
| `sections/rocket-spread.ts` | `FLIP` (spread 0.55, dur 0.42, to 2.3, zeta 0.62, z, card 0.96, fat 0.74, px 260) | the table's bursts are die-cut card stars lying over their cells, a tiny rocket printed on their backs; on the row's word ("Rockets BLOW up all the TIME when no one WANTS them to") the row's cards flip up on their top edges, left to right over `spread` s, with a hair of spring, and lean back up the page so the red burst faces the camera; the cell under each prints where the rocket blew up (`rocket-art.ts` › `scorch`). Row 2's single burst sits at cell 78 (x 8.04), clear of the stamp's footprint |
| `sections/alch-wishes.ts` | `MEADOW` (`rule` gap 0.08, back 0.06, foot 0.38; `clumps` 84, `perClump` 3-7, `tuft` heights; `flowers` 26; `path` the flagstones' line, size, count; `clear` the note's ground; `glaze.deep`, `glaze.sun`) | the wishing well's page (W0-W2, 143.4-147.8): an engraved meadow, ruled ground heavier toward the page's foot, tufts in clumps (larger toward the foot), a few wildflowers, a flagstone path from the page's foot (right of the note) to the curb, the green deepening toward the foot and a warm ochre patch at the back left; the note under the well keeps a clean ground. Livelier: raise `clumps`; a quieter ground: lower `rule.foot` |
| `sections/alch.ts` | `OPENING_LIGHT` (fill 0.2, contrast 0.14, vignette 0.35, expo 0.95, in 0.6, out TURN_STAGE_DUR + 0.3) | the opening's light (A1/A2, 123.4-128.6; sweep 7, pass 13, lens B): the room's fill (window + ambient, which the morning lifts x3 / x3.8) held to `fill` as the morning grows, so the leaded window's shaft carries the morning across CHAP. II while the candle warms the lab's plate; the grade's contrast, falloff and exposure eased in as the leaf lands; all give way to the full morning in the held wide of the turn to the keynote (from the cut to the wide, `CUTS.wide` before the turn, to `out` s after it starts), so the turning leaf carries the change and the crane down to the keynote runs under its unchanged light. It read as a pale page filling the frame. Flatter: raise `fill` toward 1, `contrast`/`vignette` toward 0, `expo` toward 1 |
| `sections/v2.ts`, `c-art.ts` | `ROW_LIGHT` (fill 0.2, expo 0.92, contrast 0.1, vignette 0.4); `LAYOUT.council.note` (x -4.9, w 11.0), `noteP` (x -2.5, y -8.4, w 8.8, h 4.0), `rowCap` (x -4.0, w 10.8) | the row shot's set-up (74.74-77.62; sweep 7, pass 16, critic #7: it read dim and flat, the falling alchemists low-contrast tan on cream): as ch2's `MAP_LIGHT`, the window fill and the ambient drop to `fill` for the shot, so the candle rakes and the standing cut-outs throw their shadows toward the gutter; the grade gains `contrast` and `vignette`, the exposure `expo` (it was `ROW_EXPOSURE` 0.86 with the full fill). Cuts in and out with the shot. The reader's note under the row is two lines under its middle (16:9 breaks after "lab,"; 9:16's narrower box sets it a hair smaller) and the caption "The Alchymists of this Towne." sits under the row, right of its middle: in one line across the page "Today:" and the caption ran off the frame's left edge as the shot pushes toward the brother (75.9-77.6, both aspects). Flatter: `fill` toward 1, `contrast`/`vignette` toward 0 |
| `sections/v2.ts`, `c-art.ts` | `ROW_P` (9:16 only: `from`/`to`/`you` each `pos` [x, up, toward] over the left page's foot and `tgt` [x, y, up]; `fov` 58); `LAYOUT.council.noteSetP` (size 0.82, lines 3) | 9:16's row shot (74.74-77.62; sweep 7, pass 17): aimed down the page (tgt y -5.2 -> -6.6, up 3.4 -> 1.0) the frame's lower 40% was the page's bare foot under the note (G3's margin). Now the lens sits a little higher and aims higher up the page, so the page fills more of the frame (the chapter's head under the scroll), and the reader's note is written large in three lines ("Today: stop every / AI lab, your own / included."), so the note and the page's foot (G3) fill the lower third; the same moves (the eye settles as they fall, 0.6 of the push toward the brother on "you included"). 16:9 unchanged. The note starts writing on the lyric word `ROW_NOTE_FROM.p` ("stop", pass 18: on "every" the frame's lower third, the note's place, stood bare for the shot's first 0.4 s, 74.74-75.14; 16:9 `l` "every"); it is written by "trying" + 0.35 s. Lower in the frame: raise the `tgt` ups or move their `y` up the page; the note's box must stay inside both the start frame's right edge (x < ~6.6) and the pushed end's left (x > ~-3.0) |
| `heroes/gd-book.ts`, `sections/b-dance.ts` | `book.flap(..., { cut })` (and `flapShadow(..., cut)`); `COVER_ROUND` (0.3), `coverOutline()`, `cutNotebookCover` | a flap can be cut to an outline (as `fold`'s `cut`), and its contact shadow follows it. The notebook's cover is cut to its worn, rounded outline (sweep 7, pass 16: the flap was its whole square, so a pale washed corner showed past the rounded print at full size, 65-68); its inside's turn-in follows the same outline. Rounder corners: raise `COVER_ROUND` |
| `sections/alch.ts` | `A1_LYRIC` (x 0.66, place 0.92) | 16:9's spoken slip over A1/A2 ("Five hundred years later…", "They're making minds.", 123.1 to the cut to the stage's spread): low and right, on the opening page's foot under the tail-piece as the push starts and beside the GOLD flap as it lands, so it never covers PLATE XVI's caption or the furnace (sweep 7, pass 16, critic #6: centred low, it sat over the plate's caption "Their furnaces…"). One place for both lines, so the hand-off never jumps; 9:16 keeps its place on the opening page's blank foot |
| `sections/b-dream.ts` | `DREAM_GLAZE` (`sky` #8AAEDD k 0.78, top 10.4, fade -0.4; `fields` verdigris k 0.5, below -3.7); `dreamGlazes()`; `paintDreamMini`, `MINI_GLAZE` (1.25) | the dream emblem (ch1 D, 51.9-55.1): the colourist's glazes bloom into the whole vision, the sky's blue on "feed" (with the bread) and the fields' green on "cure" (with the physic); the cloud, horn and goods keep their own colours. Stronger: raise `k`. `dreamGlazes()` holds every glaze's mask, colour and strength; ch2's miniature (M3) prints them whole into the map's wash (`paintDreamMini`, each at its strength times `MINI_GLAZE`) |
| `sections/rocket-art.ts` | `SKY` (`rule` gap 0.085, low 0.05, high 0.5, from 1.0, to 14; `wash` glazes: rose glow, three blues; `bank`, `high` clouds; `cloudShade`; `birds`; `townTone`, `townWash`; `meadow` alpha 0.66, stray 0.08); `skyHillPts` (the hills' outline, shared by the engraving and the meadow's wash); `skyDraw`, `skyPaint` | the launch field's sky backdrop (R0-R8, 147.8-173): an engraver's evening sky, hand-coloured in glazes (a rose glow over the hills, the blue deepening upward), cumulus over the town and high clouds spared white and shaded underneath, a few birds, the town engraved firmer with a slate wash. Deeper sky: raise the blues' alpha or `rule.high`; more cloud: add to `bank` (keep x clear of the rocket, |x| > 3) The meadow (pass 13) is laid inside the hill line, the sky's glazes lifted out under it, so the hills are green to their crest and the houses stand on them (it was a straight band 3.2 cm up the fold whose edge ran above the hills and through the houses) |
| `sections/rocket-art.ts` | `ROW_BURSTS` (30, 7, 1), `stripOrder`, `stripAt`, `cellXY`, `tinyRocket`, `scorch`, `regBurst`; `hundred(…, flip)` | the strips' drawing, shared by the page and the flip cards (the same scattered order) |
| `sections/rocket-art.ts` | `QB` (x 4.7, y 8.45, w 8.8, h 4.6; `sheet` w 7.7, h 3.55, y 0.42); `qBoardDraw`, `qBoardPaint`, `qSheetDraw` | HER QUESTIONS on a little drafting board (engraved grain, an oak wash, a ledge with her boxwood slide rule) with the sheet of questions pinned on it by two brass pins (its foot lifts a hair off the board); the ids `gold/rocket/q-head`, `q-0..2` are now on the sheet |
| `sections/rocket-spread.ts` | `QRISE` (from 0.1, dur 0.8, lean 0.7) | the board rises on its foot once the leaf is down (`from` s after the landing; rising earlier it would poke from the landing leaf's underside), leaning back `lean` rad from upright |
| `sections/rocket.ts` | `TABLE_ELEV` 36 (was 58), `TABLE_SIZE` 11.2 (was 13.5), `TABLE_X` -0.8; `TABLE_ELEV_P` 42, `TABLE_UP_P` 2.6 | R3 comes in low and close, so the flipped bursts stand with their shadows and the rows beyond fall soft; 9:16 keeps the table's width, lower, aimed up so the mother and her board stand whole above it |
| `sections/rocket.ts` | `NOTE_L` (up 0.9, size 13.6) | 16:9: the expert's-note shots ("experts", "crazy") hold the questions' board whole above the note and her caption above the scroll |
| `sections/rocket.ts` | `NOTE_SHIFT` (6.4, was 1.6) | 16:9: the expert's-note shots ("experts" 161.0, "crazy" 165.2) lean this far left (cm): the whole left page, the mother whole with her caption ("A mother, and an engineer herself."), the fool's cap, the note and her questions' board at the right; the launch field's sky backdrop, standing across the gutter, stays out of the frame (sweep 7, pass 13: at 1.6 its end stood in the right fifth as a pale slab sliced by the frame, read as a translucent wedge). Lower it and the backdrop's end comes back in at the right edge |

**Sweep 7, pass 5-6 (2026-11-01, mv7-15): Lens B on the outro's plain pages (THE BILL, the two dials).**

| file | constants (top of the file) | what they do |
|---|---|---|
| `sections/e-fold.ts` | `BILL` (x, y -8.25, w 18.6, h 7.5, pitch 0.95, lift 0.26, free, tint, wafer); `drawBill`, `paintBill`; `P1.bill.y` -4.75, `P1.total.y` -12.7 | THE BILL is a leaf from an account book tipped in on P1 (it was type on the page): buff paper with a ledger's red margin and money-column rules and pale blue feint, pasted at its head with two red wafers. Flat under the folded plate, its foot springs up `lift` cm as P2 swings clear (`free`: P2's open state) and lies flat again before the plate folds back, so the candle rakes across it and it shadows the page. It sits under the PROTONS slip's foot and above the SUMMA line, where the red total is still written on the page (`gold/outro/total`). The ids `gold/outro/billHead`, `bill0-3`, `billN3`, `goldHead`, `gold` are now on the slip Hidden while the folded plate covers it (`o.p2` ≤ 0.01: its wafers flickered through the plate 0.2 mm above). Its red rules are two-point burins with `taper: 0` (a two-point burin with a taper draws nothing) |
| `sections/e-mount.ts` | `MOUNT` (w 15.6, h 14.4, corner, thick 0.08, window 6.42), `MOUNT_RULES` (inset, rule, gap, the rim's cut / dentils / hairline), `MOUNT_WASH` (ground 0.7, margin 0.3, rim 0.36, stray, pool, tide, grain), `MOUNT_PIGMENT`, `MOUNT_STARS` | each dial in a volvelle's mount, as the period's instrument books framed theirs: a pasteboard board pasted over the page (`e-dials.ts` › `buildDials`), engraved with double border rules, a dentil ring round its round window (the ring inscribed in the frame, tangent to its top and bottom rules), a gilt fleuron and star in each spandrel and a few engraved stars; hand-coloured in the dial's own pigment (his vermilion, the twin's azurite) as a colourist laid it: a wash a little off the rules, stopping short of a bare bezel round the window, darker where the pigment pooled, granulated, with a tide line at its edges. Its height is the page's room between the year line and the box below (bottom at -3.8, the box at -4.1); the window clears the scale (5.2), the disc's flip (3.72) and the loose thread laid out when it is turned over (its frayed end at 6.34) |
| `sections/e-book.ts` | `RIFFLE_THIN.land` 0.3 | the riffle's lit-through glow fades over the dials leaf's last `land` s, so it is gone as that stiff leaf lands (it held full glow to the landing and popped dark there, 210.07-210.13: a fourth flash a second in the 16:9 top-left); the lifted shadows still ease back after the landing (`ramp`) |
| `sections/b-dance.ts` | `ROAD_LEAF_CURL` 0 (used by `ch2.ts`, `death2.ts`) | the road's leaf turns to Death's second woodcut (110.1) as stiff card, like the pack's (`PACK_LEAF_CURL`): it carries the standing pop-ups and the dial's page; with the usual curl it bent through the dial's page (probe: 53 px, now at most 8 px for single frames) |

**Check a turn's contacts** with the probe over it (`npx tsx tools/mvqa/collide.mts --video gold-3d --base http://127.0.0.1:<port> --from <t0> --to <t1> [--w 1080 --h 1920] --png <dir>`); a fold glued near the gutter or a curl above 0 on a leaf that carries parts shows up there first.

**Sweep 8 (2026-11-06, mv8-15): the film's light and every word on its ground.**

| file | constants (top of the file) | what they do |
|---|---|---|
| `heroes/gd-book.ts` | `LIGHT.candleIntensity` 7200 (was 11000), `windowIntensity` 0.16, `ambient` 0.04 | the whole film: the paper sat far over white (the post's shoulder held it at cream), so the ink's small albedo x too much light rose to tan (ink 135,84,0 on the rocket's table) and the pages lost their falloff. Now the paper is its full cream, the ink near black. Brighter pages: raise it; every section's own exposure (`EXPOSURE_LEFT`, `ROW_LIGHT`, `MAP_LIGHT`) sits on top |
| `look.ts` | `BOOK.clearFirst` true | a line sung straight into the next swaps in place on its scroll (kit `clearFirst`, same voice) or waits for the older line to rise clear (other voice): stacked, the rows crossed the scroll's edge or each other (33.7, 48.8, 158.8). Lyric-look change: re-export ja/zh |
| `sections/d-light.ts` | `MORNING`, `HOUSE`, `PAGE`, `DUSK`, `FULL`, `shotLightKeys` | the bridge's light shot by shot (fill, shaft, candle, exposure, contrast, vignette), over the rig and the grade, keyed to the word times; a key with `dur` 0 falls on a cut (frame time). See the file's header |
| `sections/alch-stage.ts` | `STAGE_LIGHT` (`foot`, `pool`, `dial`, `flames`) | the keynote lights itself: the footlights (one low warm source moved along the row each sub-frame, soft tall shadows on the curtain), a white pool on whoever is speaking (`lead`, `move`, `rest`), a narrow lamp on the dial, nine little additive flames over the printed cups. They come up as the house lights go down (`lampsIn`, d-bridge.ts) and go off on the cut to the wide (`lampsOff`) |
| `sections/rocket-spread.ts` | `BOSS_SHOWS` (0.46), `CABIN_LAMP` | the AI maker stays hidden until the swivel's edge-on moment (his lectern and hand stuck out past the engineer); a warm lamp on the decks comes up as the hull door opens (R8) |
| `sections/rocket.ts` | `TABLE_ELEV` 42, `TABLE_AP` 0.4, `TABLE_MOVE` (lag, dur); `NOTE_P` (x 0, size 23.5, up -1.0, elev 66, band 0.17) | R3 a little higher and stopped down so every row's words are sharp, its moves over 0.95 s; 9:16's note shots from high over the page hold the mother, her caption, the cap, the note, the board and the whole table, the scroll in the dark above the book (`band`), (narrower cut the caption, "neer herself.") |
| `look.ts`, `video.ts` | `HANDOFF` (gap 0.75, straight 0.25, exit 0.1), `handoffLook` | a line handed straight on (next line within `straight`, or `gap` on a high scroll) is gone `exit` s after its last word: with two voices the older line rises out of the way from 0.4 s before the new line, and on a high scroll it rose off the frame, cut in half. Every section's look gains it in video.ts (`handed`); a section's own `goneBy` wins (final.ts: his line gone by the cut to the gutter) |
| `sections/v1.ts`, `ch1.ts` | `FIRE_LIGHT` (color, intensity 44, decay 1.8, z 1.6, in 0.9) | the furnace lights its wall: a warm, breathing point light at the fire's mouth from "Heat" until the leaf lifts (and over the pack's spread) |
| `heroes/gd-death.ts` | `STEP_HOP` (h 0.26, rock 0.085, phase 0.14) | a procession's walkers hop and rock from foot to foot on each place moved, a little out of phase (the strip pushed them along as a block) |
| `sections/rocket-art.ts` | `MOTHER_CAP_Y` 4.7, box x -7.6; the running head left of the board | the caption close under her feet, a little right of her (it hung under the low scroll); the running head no longer behind her questions' board |
| `sections/ch1.ts` | `R_B0`, `R_B1`; `NOTE_R` | R2 is a slow drift with every rival in frame (a 12 cm truck smeared the roofs); the reader's note on the rivals goes in a blank cartouche cleared from the meadow's print (it was written over the windmill and bushes) |
| `sections/v2.ts`, `c-art.ts` | `lyrics` row place 0.085; `SISTER_HIGH` (`l`, `p`); `LAYOUT.principles.noteRecipesP`, `noteBurdenP` | 16:9's row scroll over the heads, not across them; her rise's high look stands back so the card's title is below the scroll and both notes are whole; 9:16 stacks the two notes under the card (the recipes note was cut by the frame through 88-96) |
| `sections/ch2.ts`, `death2.ts`, `final.ts`, `outro.ts` | `lyrics` (`BAND.xF6`, `BAND.foot`) | 16:9 scroll places clear of printed words: M2 low left (not over THE KINGS CITIE), M4 high left (not over the dial's title or the slip's caption), N1 over the wide's page heads, N2 low right (not over the dial's names), F6 left of her head, O1 under the book's foot (not over THE GREAT RING) |
| `sections/v1.ts`, `alch-stage.ts` | `DIAL` (brassy, yellow, close); `dial.turn(s.key - 0.35, s.key + 0.2)` | a dial's turn lands just after its word starts (it started on the word and arrived 0.6 s later) |
| `sections/e-fold.ts` | `PANEL_GLOW` 0.26 (was 0.45) | the fold-out panels' lit-through glow under the new candle |
| `sections/b-road.ts` | `WALK_STEP` (len 1.5, hop 0.13, lean 0.075) | the map's walkers step like paper dolls: still on one foot, then rocking onto the other as they move a step forward, a hair off the map only while moving (they slid with a yaw wobble). Replaces `WALK_ROCK` |
| `heroes/gd-figures.ts` | `GESTURE_EASE` (k 1.3, min 0.36, max 0.72, lead 0.3, over 0.1); `FOLLOW` (zeta gone) | every 'spring' pose is now a quick gesture with a bell-shaped speed, mid-swing on its word, a hair of overshoot, no speed kink where a joint lands. The damped spring crossed the whole arc in about 3 frames (the engineer's wave at 152, every point and fist) |
| `sections/e-vision.ts` | `VINK`, `VW`, `VISION_WASH`, `BANK_SLIT` | the vision of plenty is the one thing in full colour: black ink, hand-coloured coats, bread, bed and gown, a glory of gold leaf, on the backdrop's monochrome red print. The cloud bank slides up into a slit along the top border (a clip plane in the hinge's frame), so it never stands in the air |
| `heroes/gd-figures-costume.ts` | `handShape('open')`; the `coif` block in `head()` | an open hand has a thumb and four cut fingers (a mitten before); the coif shows chestnut hair under a frilled linen edge and ties (she read as bald). Character-wide: see `docs/progress/mv/sweep8/15.md` for the shots checked |
| `heroes/gd-figures-costume.ts` | `ALCHEMIST_GOWN` | the rival alchemists in deep pigments, each his own, darker than the roofs and the page (ch1's rivals, v2's row, the map's walkers, the final's rivals) |
| `heroes/gd-book.ts` | `DESK_PROPS` (ink, books, crucible, pigs, dividers); `buildDeskProps` | the things on the desk round the book, modelled and lit by the candle: the inkwell and quill in every wide, the stacked books, the crucible with its pigs of lead and the brass dividers in the opening only (`opts.cover`: behind low shots they floated in the dark). All clear of the book and of the fold-out's sweep (right of the book, \|z\| < 17) |
| `sections/rocket.ts` | `SHOW_Y` (-2.0); `TABLE_CREEP` (0.45); `NOTE_P`; lyrics place 0.915 on R3 (16:9) | "Show me…" aims down the page so the table's rows stand above the low scroll; 9:16's note shots hold the whole upper page and the table's heading above the scroll, no bare desk over it; 16:9's R3 holds the whole table above the scroll, creeping down a little on each row's word |
| `sections/e-cam.ts`, `outro.ts` | `O4_AIM` (l 2.1, p -1.5); `BAND.bill`, `billP`, `thought`, `thoughtP` | O4 is aimed so the slip above the bill is out of the frame (9:16: the plate's title whole at the top) and the scroll sits under the red total on the page's blank foot; "You only thought you were" on the frame's foot, under the dial's title as the camera moves in |
| `sections/ch1.ts`, `v2.ts`, `ch2.ts`, `alch.ts` | `lyrics` | more scroll places clear of printed words: the pack over the page's head (not over A YELLOW SHEEN), her rise right of centre (16:9), 9:16's M1 over the cartouche and M2 in the dark over the book (not over GREY), W1 under the book's foot (not over the blueprint's scale) |
| `sections/intro-art.ts`, `e-dials.ts` | the motto's ribbon | the ribbon's curve halved and MAKE HASTE SLOWLY centred on it (it sat low and crossed its edge) |
| `heroes/gd-book.ts` | `woodTextures` | a walnut brown with a quieter figure: under the lower candle the red-brown crushed to red blotches on black |
| `heroes/gd-book.ts` | `EDGE` (px, leaves, perGathering, base, leaf, gathering, sprinkle) | the text block's edges: fewer, bolder leaves in gatherings, a bump map, red sprinkle; the 260 hairlines averaged to a flat olive band |
| `sections/intro-art.ts` | `COMB` (row, wave, period, drift, alpha, vein, cols) | the title's marbled pastedown is a fine Dutch comb like the notebook's cover (a stone marble on a coarse grid: blotches with stair-stepped black edges). Busier: a bigger `wave`, `alpha` |
| `sections/a-art.ts` | `BIRD_HOUSE` (dark, lit, front, line, roof, wall) | the town plate's printed houses recede so the pop-ups and the rivals read (a heap of red and black bars, 47-52 and 34-45). Busier: toward 0.88, 0.34, 0.22, 0.042, 0.82, 0.55 |
| `sections/ch1.ts` | `RIVALS[].lean`; `D_A`, `D_B`; `R_A.xP` | the two rivals on the gutter's curve stand straight; the dream plate's title whole; 9:16's R1 stands left of him, so the plate's key is whole |
| `sections/v2.ts` | `lyrics` heads, scales: width `ROW_SCROLL_W`; `CARD_TURN_SHADOW` | a line leaving as these shots cut in stays one row, in frame (it re-wrapped to two and rose off the top, 77.7, 80.6); the card's sweeping shadow held soft through its turn |
| `sections/c-props.ts` | `CARD_TURN_LIGHT` (glow, cap) | the principles card keeps its light through the half turn (olive, then a burn to white, 92.0-92.5). Stronger glow: brighter front mid-turn; `cap`: how bright the back may go, in units of its light at rest |
| `sections/b-road.ts`, `ch2.ts` | `RIVER_PTS`; `BOUNDS[2]`; the home town's tag; `lyrics` M2 | the river and the shire's bound run clear of the dial's names; "our Towne" on a pasted tag sized from the words; M2's scroll in two rows on the left page, moving only at the cut |
| `sections/death1.ts` | `COVER_TURN_GLOW` | the notebook's cover stays lit as its leaf lands (black until the leaf was nearly flat, 59.1) |
| `sections/alch.ts` | `lyrics` fallback | "Listen to how they talk" in 16:9 on the left page's blank foot, clear of the plate's caption |
| `sections/v1.ts` | `cams().pair` | 16:9's two-shot stands back and aims right, so the plate's caption and the reader's note on his page are whole |
| `sections/e-cam.ts`, `outro.ts` | `F6_P`, `O9_P`; `placeScroll` | 9:16: the PROTONS slip whole on "You don't know how", the box under the dial out of the frame on "You only thought you were", the scroll high over the slip shot (it covered the bill's last lines) |
| `heroes/gd-book.ts`, `gd-crucible.ts`, `sections/e-fold.ts` | `tightShadow(w, h, spread, opacity, z)` | a slip's or a leaf's contact shadow with a hair of falloff (contactShadow's blur grows with the piece: a pale rounded box round the PROTONS slip and THE BILL) |
| `heroes/gd-figures-costume.ts` | the `calf` branch of `body()`; the mother's `arms` | a skirt above the ankle (hem > 0.1) has stockinged legs and low shoes under it (two brown cones); the mother has open hands, no props (a stump at the end of a pale strip) |
| `sections/death1.ts`, `death2.ts` | the race note's and both town notes' 9:16 boxes; `N1_CP` | 9:16 sets the long reader's notes in two or three lines inside the frame (they ran off both edges, 63-65, 115-117, 119-120) |
| `sections/alch.ts`, `alch-stage.ts` | the MINDS key (9:16); the emblem's note (9:16) | 9:16: the lab stands back, its shelf labels whole and its caption below the frame; the note on the AI fixing the AI inside the frame |
| `sections/ch1.ts` | `R_CP` | 9:16's R3 holds the note, the plate's key and the brother whole (the key's second column was cut) |
| `sections/intro.ts` | `cams().king` (9:16); the purse's `visible`, `scale` | 9:16's King closer, the title's big letters below the frame; the purse swells into his hand and stays to the cut (a pop in, and a blink out four frames before the cut) |
| `sections/e-cam.ts` | `FP` (f1, f2, f3, f5: `dx`, `size`), `O13_L` | 9:16's final shots hold the PROTONS card whole beside him; 16:9's end card shows the errata whole |
| `sections/e-dials.ts` | the end card's `E.sub` | one row (its last word hung alone) |
| `sections/e-fold.ts` | `FIELD_MIX` (meadow, plough, hedgeSide, hedgeTop) | the Great Ring's patchwork calmer: more meadow, fewer orchards and hedges, so the ring and the town read first |
| `heroes/gd-book.ts` | the desk's stacked books (`pm` colour, `stack[].tint`) | darker page edges, lighter calf: they read as two yellow planks in the opening |

**Sweep 9 (2026-11-09, mv9-15): the critic's list from the released masters (`docs/progress/mv/sweep9/critic/15.md`, record `docs/progress/mv/sweep9/15.md`).**

| file | constants (top of the file) | what they do |
|---|---|---|
| `sections/v2.ts` | `ROW_L` (from / to / you: `pos` [x, up, toward], `tgt` [x, y, up]; `fov` 46) | 16:9's row shot (74.7-77.6) as `ROW_P` is 9:16's: the eye higher, aimed up the page, a short push on "you": every standing head stays a head or more under the scroll (it tilted down and pushed in, so the brother's head went under the scroll on "you included"). Heads higher in frame: lower `tgt`'s up or push `you` nearer |
| `sections/c-time.ts` | `wThink` (the 2nd "Think") | word lookups match case-insensitively: "And think of the cost…" holds its own "think" first. Any repeated word in a line needs its `k` (the push to the town's pan began a line early and cut THE COST OF STOPPING out) |
| `sections/c-art.ts` | `SCALES_CAP` (x, w, h) | the caption under the balance in two lines, centred under it, inside the scales shot in both aspects |
| `sections/ch1.ts` | `levelLean()`, `LEVEL` (1); `RIVAL_SLIDE` (up 0.55, ink, extra); `R_B0`/`R_B1` `y` 4.6, `yP` 4.4; lane1 `at` [-3.6, -1.8] | each rival stands plumb: the lean that cancels the page's slope across its feet in its own plane (on the gutter's curve they tipped 20-40 degrees). They rise straight up out of hairline slits on their words (lying flat on the plate they read as bodies across the roofs). The lanes shot is aimed up the plate: the brother (16:9) and the key (9:16) are below the frame |
| `sections/b-road.ts` | `MAP_TITLE` (x0, x1, y0, y1) | the map's title cartouche, title in two rows, sits wholly under the vision slip once it is lifted over it (WHAT THE GOLD WOULD BUY left a stump, "THE ROA"). Keep it inside the slip's lifted box (X -16.5..-9.1, Y 8.1..13.1) and clear of the town at (-11.5, 8.0) |
| `sections/ch2.ts` | `M3` (y +0.3, w 18.6) | the slip shot holds the title and then the lifted verso whole under the frame's top |
| `sections/v1.ts` | `PNOTE` (dur 1.3, size 0.64, h 2.0) | "The colour changes. The atom doesn't." writes from the first "close" and stands whole ~2 s before the cut (it was still writing at the cut) |
| `sections/death1.ts` | `RACE_NOTE` (from 0.15, dur 1.6) | the race note writes from the second line's "There" and stands whole to the cut |
| `sections/death2.ts` | `N1_B` x -3.0, `N1_BP` (9:16 x 0.6, wP 14.5) | the night line's shot holds Death at its head (9:16 had him off the frame for both "There is no winner but Death") |
| `sections/alch.ts` | `WELL_LYRIC` (place 0.065, x1 0.4, x2 0.32) | 16:9's "Those aren't blueprints. Those are wishes." over the desk at the frame's top (at its foot it lay over the well's note) |
| `sections/alch-wishes.ts` | `DIM_IN` (0.45) | a blueprint dimension's figure is measured in the film's language and kept inside the border (ja "18フィート" crossed it) |
| `copy.ts` | `SHARED.rocket.rows[].n` | the table's counts in words, ABOUT THIRTY / SIX TO EIGHT / ABOUT ONE IN 100: the face's flat-topped 3 read as a 5. Keep a 3 out of a short, bold figure in this face where it must be read |
| `sections/e-split.ts` | `CAPS` (l, r; 9:16 lP, rP) | the final's page captions ("His reasons…", "Her answer…") narrower, up to three lines, under the figures, so the low close shots cut less of them |
| `sections/e-cam.ts` | `cutawayAt` (on the outro's "with"); `CUT.click` = e-fold `CLICK_CUT`; `O3_P_X` (1.6); `FP.f2` (dx 1.9, size 16.5) | the tunnel's cutaway is cut to on "with" and held ~1.2 s; 9:16's slip shot is centred on the page so THE BILL is whole; 9:16's F2 holds THE WINNER sign |
| `sections/e-fold.ts` | `CLICK.after` (0.75), `FACT_IN` (0.1), `CLICK_CUT` (0.25), `noteEnd` = "far", `TOTAL_WEIGHT` (760), `CUTAWAY_P` | the clicks start later (the cutaway first), the fact writes as the slip shot opens and stands whole to the cut to the bill on "far"; the red total in a heavier pen; 9:16's cutaway caption is the short `E_OUTRO.cutawayP` |
| `heroes/gd-book.ts` | `NOTE_RED_RGB`; `note(..., { weight })` | a reader's note in red ink is a dark vermilion (in the printed red, thin, it read pale orange) |
| `copy.ts` | `A_BOOK.runningHead`, `SHARED.book.title` (WORKE), `E_DIALS.yearL` (1525) | WORKE, not VVORKE (every running head now comes from copy); "in the year 1525", five hundred years before today |

## A · INTRO + V1 (builder A)

Files: `sections/intro.ts`, `intro-art.ts` (the title page, the text page, the gate, the broadside and its woodcut border, the wax seal, the purse, the marbled pastedown), `v1.ts`, `v1-art.ts` (the workshop room, jars, decree on the wall, furnace wall), `a-time.ts` (word times), `a-town.ts` (THE TOWN, shared), `a-art.ts` (facades, bird's-eye houses, walls, trees, fields, river, ashlar). Shared heroes: `heroes/gd-book.ts`, `heroes/gd-print.ts`. Words: `copy.ts` › `A_BOOK`, `A_TOWN`, `A_INTRO`, `A_V1` (+ `SHARED.book`, `.decree`, `.protons.note`, `.town`).

### Shots
| time (aligned word) | shot | file › function | copy | constants |
|---|---|---|---|---|
| 0 → 1.26 | the closed book on the desk; the cover swings open (the camera breathes in) | `intro.ts` › `shotAt` (desk) | — | `COVER`, `CAM.deskPush` |
| 1.26 "Long" → 4.2 | a cut to the engraved title page; a cut on "King" to the King, who rises, holds out his purse on "promise", folds flat before the turn | `intro-art.ts` › `drawTitlePage`; `intro.ts` setup (king) | `SHARED.book`, `A_INTRO.plinthL/R/motto` | `KING`, `TITLE_KING`, `CAM.titleCut/kingCut` |
| 4.22 → 5.08 | page turn to the decree spread | `intro.ts` › `book.schedule` | — | `TURN1` |
| 5.1 → 7.98 | the broadside on the gate: BY THE KING, the prize (16:9: the slip in the right margin) | `intro-art.ts` › `drawBroadside`, `drawGatePlate` | `SHARED.decree`, `A_INTRO.decreeFoot/gate*` | `BROADSIDE`, `RULE_BOX` |
| 8.94 "frauds" | the King's wax seal drops on the rule (the camera holds: no kick) | `intro-art.ts` › `WaxSeal`; `intro.ts` update | — | `SEAL`, `SEAL_AT` |
| 9.9 → 13.66 | the rule clause, then the whole broadside with its border of townsfolk | `intro.ts` › `shotAt` (rule → full) | — | — |
| 13.66 → 14.58 | page turn on "whole hometown" to the town | schedule | — | `TURN2` |
| 14.6 → 18.09 | the town stands up (folds + people) in the wide; a cut to the reader's note as it writes itself after "them", held to v1's downbeat | `a-town.ts`; `intro.ts` | `SHARED.decree.note`, `A_TOWN` | `POPUP` (`folk`), `TOWN_FOLK.fold`, `NOTE`, `CAM.noteCut/notePush` |
| 18.09 → 18.9 | the town folds flat, the leaf turns to the workshop | `v1.ts` | — | `TURN_W`, `FOLD_DOWN` |
| 18.82 → 25.0 | the furnace; dial → BRASSY on "brassy" (21.22); the jars on "sulfur"; → A YELLOW SHEEN on "yellow" (23.76) | `v1.ts`; `v1-art.ts` › `drawRoom`, `vessel` | `A_V1.jars` | `DIAL` |
| 25.14 → 28.3 | the decree on the wall, its purse of gold, on "fortune" | `v1-art.ts` › `drawWallDecree` | `A_V1.wallDecree`, `SHARED.decree.head` | `WS.decree` |
| 28.34 → 31.7 | CLOSE! on "close", nudged on "so close"; PROTONS 82; the note writes from "feel" | `v1.ts` | `SHARED.protons.note` | `DIAL`, `PNOTE` |
| 31.94 / 33.28 | a cut to the two singers: the sister stands up in the doorway: "And if you fail?"; "I won't fail!" (9:16 cuts between them; his scroll high, over his cap) | `v1.ts` (sister, brother) | — | `WS.sister`, `WS.brother`, `CUT.pair/wont` |
| 33.8 → 34.66 | the leaf turns back to the town | schedule | — | `TURN_T` |
| 38.08 → 43.7 | the flap lifts all the way (by "Me"); the people, lying flat under it with their heads toward its hinge, stand up in front of it one by one as she names them; a reader's hand writes "his sister" (on "Me") and "the neighbours" under their feet; the King's rule under them (9:16: in two lines) | `v1.ts` (row) | `SHARED.town`, `SHARED.decree.note` / `noteP` | `FLAP`, `PEOPLE` (feetIn, press, nameDrop), `PEOPLE_TURN`, a-town `TOWN_FLAP.z`, `TOWN_NOTE`, `TOWN_NOTE_P` |
| 43.7 → 45.64 | the whole town (ch1's rivals rise from here) | `v1.ts` | — | — |

### Recipes
- **Change any word**: `copy.ts` › `A_INTRO` / `A_V1` / `A_TOWN` / `A_BOOK` (or `SHARED` via the director). Plates are drawn at setup: reload.
- **Move a hit**: everything keys to words in `a-time.ts` (`introTimes`, `v1Times`): change the word or the offset constant at the top of `intro.ts` / `v1.ts`, never a number in the shot code.
- **Re-frame a shot**: `cams()` in `intro.ts` / `v1.ts` (each a `view(target, dist, elev°, azim°)`; 9:16 has its own values). Targets are fixed points set at the end of setup (`P.*`).
- **The dial's readings**: `v1.ts` setup, `rig.dial.turn(...)` (stops 0 GREY … 4 SO CLOSE). PROTONS never moves in v1.
- **Who stands under the flap**: `v1.ts` setup, `names` (role, x, word time, label). Their fold lines (`PEOPLE.feetIn`) and height are set so they fit under the flap and rise in front of it: re-check (sweep 7 block) if you change either, or the flap's size or opening.
- **The town's people / pop-ups**: `a-town.ts` › `TOWN_FOLK`, `FOLDS`, `TOWN_SPOTS`.
- **Light and grade (film-wide)**: `gd-book.ts` › `LIGHT`, `bookGrade`.

### Shared heroes (API summaries; full API in each file's header)
- **gd-book** (`heroes/gd-book.ts`): `GdBook.create(cin, { at, cover })`; `book.spread(name)` → `{ left, right }` pages; `page.draw` (ink: `INKC.black/red/gold`), `page.paint` (washes), `page.plate(rect)`, `page.text`, `page.note` (written into the paper, between t0 and t1), `page.mount(x, y, z)`, `page.point`; `book.schedule([{ t, show, dur }])` page turns; `book.update(t, { morning, candle, cover })`; materials `gdPaperMaterial`, `gdInkMaterial`, `gdKeyline`, `book.engrave`, `book.adopt`; movables `book.volvelle/flap/pullTab/fold/piece`; `contactShadow`; light `LIGHT`, `bookGrade`, `candleOut`; `book.framing(name, portrait, o)`, `book.anchor`. Debug: `?gdbare`.
- **gd-print** (`heroes/gd-print.ts`): engraving in page cm: `burin`, `hatch` (parallel / bend / rings / flow, cross-hatch by tone, woodcut), `stipple`, `outline`, `borderRules`, `gouge`, `setType`, `dropCap`, `fleuron`, `ruleOrn`, `manicule`, `washPath`; paths `pathCm`, `smooth`, `ellipsePts`, `rectPts`.
- **The town** (`sections/a-town.ts`): `TownPlate.build(book, name, { flap })`, `town.update(t, { raise, flap })`, `town.spot(name)`, `town.point(name)`, `townFolk(book, town)`, `drawTownView(c, S, box)`, `TOWN_SPOTS`, `TOWN_FLAP`.

### Re-render and QA (Node 22)
- Stills: `npx tsx render/frames.ts --video gold-3d --at 1,2.5,5.5,8.5,11,14,17,19.5,21,23.5,26.5,29,30.5,32.3,33.6,35.5,37.5,40,42.5,44.5 --out <dir> --sheet` (add `--w 1080 --h 1920`).
- Text fit: `npx tsx render/qa-fit.ts --video gold-3d --from 0 --to 45.6` (and `--w 1080 --h 1920`). Passes for A's ids in both aspects (the remaining setup overflows belong to other blocks).

## B · CHORUSES + DEATH (builder B)

Four sections, one book each (every section builds its own `GdBook`): ch1 45.64–58.95 (held to "still!"), death1 –71.44, ch2 97.22–110.55 (held), death2 –123.10. Hits key to words through `sections/b-time.ts` (`chorusTimes(ctx, 'ch1'|'ch2')`, `deathTimes(ctx, 'death1'|'death2')`). Every on-screen word: `copy.ts` › `CH1`, `DEATH1`, `CH2`, `DEATH2`, `GD_CRUCIBLE`. Camera: `sections/b-cam.ts` › `pageShot(page, x, y, { w, tilt, yaw, fov, aspect, lift })` (w = cm of page across the frame's width; tilt = rad from straight down toward the reader). Leaves turn on downbeats (`book.schedule`); the section on either side of a turn builds both spreads so the hand-off is seamless (`b-dance.ts` › `turnTime`, `turnTime2`, `turnShot`, `TURN_DUR`).

### Shot table
| time | shot | file | copy | constants |
|---|---|---|---|---|
| 45.64–≈47.2 | R1 the brother in the town's meadow, low ("If I don't go") | `ch1.ts` | — | `R_A`, `BROTHER_AT`, `BROTHER_H` |
| ≈47.2–≈51.9 | R2 across the pop-up town: rival alchemists rise on someone / will / Somebody / worse / half; R3 down to the brother and the note | `ch1.ts` (gd-a's `a-town.ts` TownPlate, gd-c figures) | `CH1.noteRivals` | `RIVALS`, `RIVAL_H`, `R_B0`, `R_B1`, `R_C`, `R_CP` |
| ≈51.9–≈55.1 | D the emblem: hand, horn of plenty, the town; washes bloom on "feed", "cure"; the note | `ch1.ts`, `b-dream.ts` | `CH1.dreamMotto`, `dreamVerse`, `noteDream` | `D_A`, `D_B`, `BLOOM`, `DREAM`, `TURN1_LEAD`, `TURN_THIN` |
| ≈55.1–58.95 | P the brother beside his furnace; the dial creeps past CLOSE! on "first", "still"; the leaf turns to the woodcut | `ch1.ts`, `b-pack.ts` | `CH1.packChapter`, `packPlate` | `P_A`, `P_B`, `PACK` (brother, rig, dialFirst/Still), `TURN2_LEAD` |
| 58.95–≈65.2 | W1 THE DAUNCE OF DEATH woodcut: the line steps into the grave on each "Death"; the note on the 2nd | `death1.ts`, `b-dance.ts` | `DEATH1.head`, `plate`, `sign`, `noteRace` | `W1_A`, `W1_B`, `WOOD`, `DEATH1_WALKERS`, `STEP_LEAD`, `STEP_DUR`, `BECKON` |
| ≈65.2–≈68.45 | W2 the brother's notebook: the page's printed vignette (his quill across a dry inkwell, a cobweb in its mouth) at the upper left; its cover lifts on "how", "hope" writes itself; the note on "only", over the notebook | `death1.ts`, `b-dance.ts` | `DEATH1.bookTitle`, `bookTitleHand`, `bookHope`, `noteHope`, `chapter`, `text` | `W2`, `NOTE_HOPE`, `NOTEBOOK`, `QUILL`, `FLAP_OPEN`, `EXPOSURE_LEFT` |
| ≈68.45–71.44 | W3 Death at the grave; the brother goes in on "Death" | `death1.ts` | — | `W3_A`, `W3_B` |
| 97.22–≈100.3 | M1 walking with the brother out of "our Towne" on the map | `ch2.ts`, `b-road.ts` | `CH2.mapTitle`, `mapSub`, `home`, `capital`, `scale` | `FOLLOW`, `WALK` |
| ≈100.3–≈103.4 | M2 the other towns' alchemists on their roads, THE KING'S CITY standing at the roads' end; the note on "worse" (9:16 wider, `M2P`, so the note and the city are both whole) | `ch2.ts` | `CH2.noteRoads` | `M2`, `M2P`, `ROAD.note` |
| ≈103.4–≈106.5 | M3 "his Dreame": the cloud slip lifts on "feed" over its top hinge and lies flipped above, its verso the emblem's motto WHAT THE GOLD WOULD BUY; under it the emblem in miniature, hand-coloured (16:9's frame top cuts the flipped slip above the motto; 9:16 holds it whole) | `ch2.ts`, `b-road.ts`, `b-dream.ts` | `CH2.vision`, `CH1.dreamMotto` | `M3`, `VISION_OPEN`, `ROAD.vision`, `SLIP_BACK`, `SLIP_MOTTO`, `MINI_GLAZE` |
| ≈106.5–110.55 | M4 the dial in the map's corner to SO CLOSE ("first") and past ("still"), PROTONS 82; the leaf turns | `ch2.ts` | — | `M4`, `M4P`, `DIAL` |
| 110.55–≈116.8 | N1 the night woodcut: the whole town in the chain dance; the note on the 2nd "Death" | `death2.ts`, `b-dance.ts` | `DEATH2.noteTown` | `N1_A`, `N1_B`, `N1_C`, `DEATH2_WALKERS`, `scheduleDeath2` |
| ≈116.8–≈119.9 | N2 the dial at SO CLOSE beside PROTONS 82 ("you only hope"); the note on "only" | `death2.ts`, `b-dance.ts` (`DANCE2_LEFT`) | `DEATH2.chapter`, `text`, `noteHope` | `N2`, `N2P`, `EXPOSURE_LEFT` |
| ≈119.9–123.10 | N3 Death at the grave, the last of the town going in | `death2.ts` | — | `N3_A`, `N3_B` |

### Recipes
- **Move a hit** (a rival rising, the line stepping, the dial creeping): change the word it keys to (`RIVALS[i].word`, `scheduleDeath1/2`, `schedulePack`, `ch2.ts` creeps) or the lead constants (`STEP_LEAD`, `TURN1_LEAD`, …). Times are word t0s from `b-time.ts`.
- **Change who walks into the grave**: `DEATH1_WALKERS` / `DEATH2_WALKERS` in `b-dance.ts` (kinds: alchemist 0–3, brother, washer, sister, woman, man, child, elder; pose 'run' | 'chain'); the woodcut drawings are in `heroes/gd-b-woodcut.ts`.
- **A note in the wrong place or unreadable**: its box is in the section's setup (page cm, top-left); 9:16 may use its own box (`ch1.ts` dream note; the town's King's rule: a-town `townNote`, `TOWN_NOTE_P`).
- **The miniature's colour or the slip's motto** (M3): stronger or weaker glazes `MINI_GLAZE` (b-dream.ts; each glaze's own strength is in `dreamGlazes`); the motto's words are `CH1.dreamMotto` (shared with ch1's dream page), its place and size `SLIP_MOTTO` (b-road.ts; it must stay within about 2 cm of the hinge, or 16:9's frame top cuts it).
- **Reframe a shot**: the shot constants at the top of each section (x, y page cm; w / wP cm across the frame in 16:9 / 9:16; tilt rad). Keep the read-along (`lyrics()` per shot) off the plate's key detail.
- **Woodcut look** (line weights, hatching): `b-dance.ts` › `drawDanceWoodcut`; Death and the walkers: `gd-b-woodcut.ts`.

### Re-render and QA
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video gold-3d --at 46.2,49.5,53.6,56.6,61.0,66.8,70.6,99.5,103.0,105.8,108.5,113.0,118.4,121.6 --out /tmp/gd-b
npx tsx render/frames.ts --video gold-3d --w 1080 --h 1920 --at 46.2,49.5,53.6,56.6,61.0,66.8,70.6,99.5,103.0,105.8,108.5,113.0,118.4,121.6 --out /tmp/gd-b-p
npx tsx render/qa-fit.ts --video gold-3d --from 45.6 --to 71.5 && npx tsx render/qa-fit.ts --video gold-3d --from 97.2 --to 123.1
```

### Shared heroes (B owns; full API in each file's header)
- **`heroes/gd-crucible.ts`**, the crucible and its two readouts, made ON A PAGE of gd-book: `{ book, page, x, y }` (page cm; the book's frame: +x right, +y up the page, +z out of the paper). Each part PRINTS its static ink and washes into that page (make it after drawing what lies behind it) and mounts its movable parts with `page.mount`. Without `page`, the printed parts become pasted slips in `part.group`.
  - `GdCrucible.create({ book, page, x, y, kind: 'gold'|'safe', link, layout: 'plate'|'tall' })` → `rig.dial`, `rig.protons`, `rig.furnace`, `rig.prepare(t)` (once per frame: the fire and the fumes), `rig.update(t)`, `rig.at(name)` (page cm) / `rig.point(name)` (world): 'dial' | 'pointer' | 'protons' | 'window' | 'crucible' | 'mouth' | 'fire' | 'center'; `rig.box` (page cm). The melt's ochre wash follows the dial (never gold).
  - `GdDial.create({ book, page, x, y, kind: 'gold'|'safe', title?, stops?, back? })`: the HOW GOLD IT LOOKS volvelle (or the azurite twin HOW SAFE IT LOOKS). `set(t, v)`, `turn(t0, t1, to)`, `creep(t0, t1, to)` (v in stops: 0 GREY … 4 SO CLOSE), `flip(t0, t1, { lift?, rest? })` / `unflip` (the disc lifts on its thread, rights itself and turns over: the back's caption, its thread loose, tied to nothing; `rest: true` lays it back down face down with the thread trailing across the page), `reading(t)`, `at(name)` (page cm: 'center' | 'pointer' | 'title' | 'stop0..4'), `update(t)`.
  - `GdProtons.create({ book, page, x, y, size?, nucleus? })`: the PROTONS wheel in the window of a pasted slip (82; an engraved nucleus of 82 balls unless `nucleus: false`). `set(t, n)`, `click(t0, to = 79, step = 0.32)` (one number per click, a paper detent's snap), `value(t)`, `at('window'|'label'|'caption'|'rim')`, `update(t)`.
  - `GdFurnace.create({ book, page, x, y })` (x, y = its foot): the athanor and the Hessian crucible, modelled in 3D and printed as an engraving (offscreen burin render with brick coursing); its fire, fumes and melt sheen are animated layers. `fire(t0, level, dur)`, `sheen(t0, t1, from, to)`, `fumes(t0, t1)`, `at('mouth'|'crucible'|'fire'|'top')`, `prepare(t)`, `update(t)`.
- **`heroes/gd-death.ts`**, Death and his procession, cut in wood (drawings in `heroes/gd-b-woodcut.ts`).
  - `GdDeath.create({ book, page, x, y, prop: 'hourglass'|'none', facing: 1|-1 })` → `group` (page.mount at his feet, ≈ 7.6 cm tall: the victor's laurel, the hourglass hanging upright from his near hand), `parts`, `pose(t0, { armN, armF, legN, legF, head, lean, bob }, dur)`, `dance(t0, t1, { step, amp })` (a paper puppet's step: a quick move, a hold), `update(t)`, `anchor('head'|'mouth'|'hand'|'feet'|'top')`.
  - `GdProcession.create({ book, page, ground, entry, grave, walkers, spacing?, start?, depth?, floor? })`: woodcut walkers on a slot, `step(t0, dur)` (one place; the front one steps down into the grave), `march(t0, t1, places)`, `at(i, t)`, `update(t)`. Uses clipping planes (`renderer.localClippingEnabled`); a walker wholly past the plate's edge or down in the earth is hidden (`WALKER_CUT_MARGIN`, gd-death.ts), so the queue waiting left of the plate no longer lies flat under the gutter's curve (the probe's death2 rows, 111.5-120.7).
- B's bridge to the book: `heroes/gd-b-paper.ts` (alpha-ink canvases → the book's ink; cut paper parts; animated ink and wash layers; the offscreen engraver). Canvas helpers: `heroes/gd-b-art.ts`.
- Words: `copy.ts` › `SHARED.dial`, `SHARED.protons`; the twin's stops and back and the nucleus caption in `GD_CRUCIBLE` (B's block).

## C · V2 (builder C)

### Shared hero (C owns; full API in the file's header)
- **`heroes/gd-figures.ts`**, THE PAPER FIGURES: jointed paper dolls cut from the book's own laid paper (gd-book `GD_PAPER_GLSL`, a MeshStandardMaterial, so the candle/window light and shadows reach them; `book.adopt(fig.group)`), engraved in the shader from tone/phase fields (burin hatching that follows each form and swells in shadow, a crossing family in the darks, stipple on faces and hands), keylines and features as hand-cut strokes, hand-colour washes and gold leaf; brass split pins at neck, shoulders and elbows; a glued foot-tab in front and a sliding strut behind; printed both sides (a turn shows it facing the other way). Drawings: `heroes/gd-figures-costume.ts` (the roles) on `heroes/gd-figures-art.ts` (the drawing kit).
  - Units: cm on the page. `fig.group` origin = the feet on the page (the fold's hinge), +x right, +y up the page, +z out of the paper; raised 0 = flat (head +y), 1 = standing (head +z, facing −y, toward the reader). A standard man is `FIG.height` = 7.6 cm.
  - `new GdFigure({ role, variant?, height?, scale?, facing?: 1|-1, raised?, stand?, back?: 'print'|'plain', env? })`; roles: brother (v1 satchel), sister, king, washer (+ baby), townsman 0–3, townswoman 0–3, child 0–1, elder 0–4, alchemist 0–3, boss (+ lectern), mother, engineer.
  - `pose(t0, name | {armN, elbowN, armF, elbowF, head, lean, bob, baby}, dur, 'smooth'|'spring')` (names in `POSES`), `raise(t0, dur)`, `lower(t0, dur)`, `setRaised(v)`, `turn(t0, dur)`, `sing(t0, t1)`, `say(words)`, `update(t)`.
  - `anchor(name)` / `world(name)`: 'mouth' | 'band' | 'head' | 'top' | 'chest' | 'feet' | 'handN' | 'handF'; `facingNow(t)`; `size`; `parts`.
  - `bandLook(cin, fig, o?)` → the lyric scroll's place/x/align/width beside the singer's mouth (spread into `lyrics()`).
- Recipes: a new role or variant = a case in `buildRole()` (costume.ts) built from `body()`, `head()`, `upperArm()`/`forearm()` options; a new pose = an entry in `POSES`; line density = `FIG.freq`; a figure's colour = the wash options in its role case.

### V2 (71.44–97.22): the elders and the burden of proof
Files: `sections/v2.ts` (shots + tweakables at its top), `c-time.ts` (every hit keyed to a sung word by text), `c-art.ts` (the printed pages; `LAYOUT` = where every figure, prop, note and caption stands, page cm), `c-props.ts` (`Chest`, `Balance`, `PrinciplesCard`; constants `CHEST`, `BALANCE`), `c-figlab.ts` (the figures' look-dev bed, not in the film). Words: `copy.ts` › `GD_V2`.

| time (aligned word) | shot (`shots()` id) | spread · what happens | copy group | constants |
|---|---|---|---|---|
| 71.44–74.74 (S "Go…tight!") | `council` | c-council: the leaf lands (`TURN_IN`); the chamber wall rises, the table rises on "elders", the five elders stand up one by one (`ELDERS_STAGGER`); the sister pleads (`plead`), points at the chest on "lock" and the padlock snaps (`Chest.snapAt(T.lock)`) | `GD_V2.council` (heads, chap., text, plate caption, chest) | `TURN_IN`, `ELDERS_STAGGER`, `LAYOUT.council.*`, `CHEST` |
| 74.74–77.62 (Y "Stop every alchemist…tonight!") | `row` | the left page from above: the town's alchemists fold flat on Stop / every / alchemist / trying, the brother last on "included"; the reader's note writes itself (every → trying; 9:16 Stop → trying, `ROW_NOTE_FROM`); on "you included" a push toward the brother as he folds (9:16 aimed higher, the note written large in three lines over the page's foot, `ROW_P`) | `council.rowCaption`, `council.note` | `FOLD_DOWN`, `ROW_LIGHT`, `ROW_P` (9:16), `ROW_NOTE_FROM`, `LAYOUT.council.note/noteP/noteSetP/rowCap/rowX` |
| 77.62–79.5 (E "The elders never agree on a thing!") | `heads` | the brother springs back up (`shrug`); a push in to the five elders: the PULL tab slides out on "elders" and snaps back on "thing", their heads whip about (`HEADS_A` on "elders", `HEADS_B` on "thing"), the middle elder turns his blank back on "never" (`ELDER_BACK`, printed one side only), two swivel away on "agree" (`ELDERS_TURN`) | `council.pull` | `HEADS_A`, `HEADS_B`, `ELDER_BACK`, `ELDERS_TURN`, `LAYOUT.council.pull` |
| 79.5–84.33 (E "And think of the cost!" · W "And think of the cost if you're wrong!…lost!") | `scales` | page turn (`TURN_SCALES`) to c-scales: the ledger (left page, and in the cost pan); the town rises in the other pan on "cost"; on "wrong!" the town's side slams down (spring), the desk jolts; on "Think of all…" in to the town's pan | `GD_V2.scales` (ledger rows, sum, pan tags, caption) | `TURN_SCALES`, `BALANCE.tiltCost/tiltTown`, `LAYOUT.scales.*` |
| 84.33–87.34 (N "Why are you so sure I'll fail?") | `name` | page turn (`TURN_PRIN`) to c-principles; everyone pops up as the leaf lands; a medium on the brother (hands on hips), the card rising behind him; the recipes note writes itself at his feet after "fail?". 9:16 (mv-sweep-3): a close on the brother alone and whole, from his front-left and a little above, the card just past the frame's right edge (a medium from the front cut it, "THE PRINCI"; holding it whole twinned the card two-shot); the card stands up before the cut to it (`CARD_RISE.p`), and the scroll sits high and centred, where the card two-shot keeps it | `principles.noteRecipes` | `TURN_PRIN`, `LAYOUT.principles.*`, `NAME_P` (9:16: x, up, az, el, dist, fov, creep), `CARD_RISE` |
| 87.34–90.82 (N "Name the reason that says I can't!") | `card` | close and square on the card, held almost still so it reads: THE PRINCIPLES OF ALCHEMY · which prove that it CANNOT be done · I.–IV. blank · (The Authour hath found none.); the brother's pointing hand at the left, then his fist up on "can't" | `principles.title/front/frontNote` | `CARD_FILL`, `CARD_SHIFT` (16:9: the frame's centre left of the card, so the sister is out of frame; at 2.2 she stood half cut by the right edge), card type sizes in `PrinciplesCard` |
| 90.82–93.82 (C "Why are you so sure you won't?") | `swivel` | from the right, closer and still: the card swings round, landing on "won't" (`CARD_TURN`), its back as blank: which prove that it CAN be done · (Nor any of these neither.) | `principles.back/backNote` | `CARD_TURN`, `CARD_FILL` |
| 93.82–97.22 (C "You can't name the one that says you can!") | `sister` | the sister close with her scroll (she points on "can't"), then up and back to a high look down at the note writing itself at her feet: Whoever risks the town must show how it works. | `principles.noteBurden` | `LAYOUT.principles.noteBurden` |

Lyrics: the scroll sits in the band above the figures' heads, beside the singer (`bandAbove()` in v2.ts, built on gd-figures' `bandLook`), centred over the page in `row` and `scales`.

Recipes:
- **Move a figure, prop or note:** change its entry in `c-art.ts` › `LAYOUT` (page cm; the printed ground under a figure follows it).
- **Change any word:** `copy.ts` › `GD_V2` (the ledger's rows and sum, the card's two faces, the notes, the captions).
- **Retime a hit:** it keys to a word in `c-time.ts` (`v2Times`); e.g. the padlock is `T.lock`, the fold-downs `[T.stop, T.every, T.alchemist, T.trying, T.included]`, the slam `T.wrong`, the card's turn `T.wont`.
- **A page turn earlier/later:** `TURN_IN`, `TURN_SCALES`, `TURN_PRIN` at the top of v2.ts (downbeats: 79.50, 84.33). Pop-ups fold flat `FOLD_BEFORE` s before a leaf turns over them and rise after it lands (every `.raise()/.lower()` and `Balance.rise()/fold()` in setup), so nothing stands up through a landing leaf.
- **ch1's town folds flat before its leaf bends** (`TOWN_FOLD` in ch1.ts: from 0.4 s before turn 1 to 0.05 s into it; sweep 7): the right page's folds ride the lifting leaf, and still standing as it curled they crossed its bend (51.93-52.13). A stiff leaf (curl 0) fixed it too but landed with a brighter jump (centre 1.5 -> 2.5 flashes a second). As the leaf lands, the lying rivals and brother are pressed wholly under the paper (`LIE_PRESS`: 8 mm sink once flat; their layer stack poked up through the landing leaf at 52.33-52.47).
- **The elders slide up out of slits** behind their council table (`ELDERS_SLIDE` in v2.ts: up, downLead, downStagger, down, the slit's ink and extra width; `stand: 'none'`, no glue tab; sweep 7): lying flat with their heads toward the reader they lay across the flat table, which rose through them, and their heads swept up through the standing table (72.1-72.9). They slide down from just after "thing", all under before the table (folding back toward the wall) reaches their slits. Moving `LAYOUT.council.eldersY` or `tableY`, keep the slits behind the table's standing face.
- **The leaves to the scales and the principles** turn as stiff card (`V2_LEAF_CURL` 0, top of v2.ts; sweep 7, defect 19): they carry the council's folds and chest, and the folded balance. With the usual curl the scales' leaf lagged over the right page past upright and swept through the rising balance's left pan (79.87-80.13).
- **The chest is a pop-up box** (`Chest.rise()/fold()` in c-props.ts, timed by `CHEST_RISE` in v2.ts and `FOLD_BEFORE`): it folds flat as a parallelogram (front and back hinge on their bottom edges, the lid slides back) before the scales' leaf turns, and stands up as the council's leaf lands. It used to stand on the turning leaf and blink out mid-turn.
- **The balance stands up and folds like weighted brass** (c-props.ts, above `class Balance`: `FOOT_R`, `PAN_REST`, `PAN_CORD_MIN`, `PLUMB_IN`): it rocks on its foot's rim (never sinks into the page), the pans hang plumb from their hooks and rest on the page with their cords drawn up while the hooks are low; only in the first / last `PLUMB_IN` of the rise does it ease back to the old rigid fold, hidden flat. Before, folding rigidly sank the bowls, the foot and the standing town through the page (84.1-84.33).
- **The elders' heads:** `HEADS_A` / `HEADS_B` (rad per elder), `ELDERS_TURN` (which swivel round).
- **A figure's pose:** the `.pose(t, name | {armN, elbowN, …}, dur, 'spring')` calls in v2.ts setup (pose names: gd-figures `POSES`).
- **A camera:** the `case '<shot id>'` blocks in v2.ts update (16:9 and 9:16 values side by side as `P ? portrait : landscape`).

Re-render v2 (Node 22): `npx tsx render/frames.ts --video gold-3d --at 72.2,73.5,75.2,76.8,78.5,79.8,81.3,83.0,85.6,88.4,89.6,91.4,92.2,92.9,93.9,95.4,96.8 --out <dir> --sheet` and again with `--w 1080 --h 1920`; text QA: `npx tsx render/qa-fit.ts --video gold-3d --from 71.4 --to 97.2` (+ `--w 1080 --h 1920`).

## D · ALCH + ROCKET (builder D)

The bridge is ONE gd-book shared by both sections. `sections/d-bridge.ts` builds it once, keeps it in `ctx.shared.gdBridge`, and re-parents it into whichever section is on screen. So the page turns, the falling slips and the camera run straight across the alch → rocket cut at 147.49. Everything is a pure function of song time. Hits key to aligned words through `sections/d-time.ts` (`bridgeTimes()`: one object of word times by text, with fallbacks named `FB`). The camera is keyed poses (`d-cam.ts`: `aim(book, side, x, y, size, portrait, { elev, az, lift, ap })` aims at a page point; `key(t, dur, pose, push)` arrives at t after a minJerk move of dur, with 0 meaning a cut). rocket.ts continues alch's keys (`alchKeys`), so the move into rocket four is one move.

Files (helpers): `d-art.ts` (builder D's engraving toolkit: burin, hatch, wash, txt; ink and hand-colour drawing for alch + rocket).

### Spreads (book order; each turn lifts the right page over to the left)
| spread | left page | right page | file |
|---|---|---|---|
| `d-end` | ch. 1's last line, the road-to-the-capital tail-piece, THE END OF THE FIRST CHAPTER | a fleuron, the catchword | `alch-pages.ts` |
| `d-ch2` | PLATE XVI: the lab of computers, the GOLD crucible FLAP over A MIND | CHAP. II: headpiece, title, historiated F, justified body, winged hourglass | `alch-lab.ts`, `alch-pages.ts` |
| `d-stage` | the EMBLEM (THE AI SHALL FIX THE AI): a robot drafting a robot; the drafting arm is a pinned part | THE KEYNOTE, a pop-up theatre. Folds, front to back: audience strip, proscenium wings, gd-c's 3 bosses, backdrop with gd-b's HOW SAFE IT LOOKS dial and the 4 slips on brass pins | `alch-stage.ts` |
| `d-wishes` | A BLUEPRINT: a truss bridge, dimensioned, washed azurite | THE WISHING WELL (a round stone curb, `alch-well.ts`, and the posts' fold behind it) and the reader's note | `alch-wishes.ts`, `alch-well.ts` |
| `d-rocket` | the mother (gd-c) and her questions; the table HOW OFTEN ROCKETS BLOW UP (100-rocket strips); the stamp row; the expert note and the fool's cap | ROCKET FOUR on its fold: hull door, children's porthole, the crowd inside; sky backdrop with the town (`SKY`); the engineer, and the boss folded behind him; PULL TO LAUNCH; the town note | `rocket-art.ts`, `rocket-spread.ts` |

### Shot table
| time (aligned word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| 123.10 (the bar) | A0 TURN | the leaf turns from `d-end` to `d-ch2`; the morning starts to grow | alch.ts, d-bridge.ts | D_ALCH.endPage | `TURN_CH2_DUR`, `A0_SIZE`, `A0_ELEV` |
| "Five hundred years later…" 123.44 | A1 OPENING | 16:9: the spread (the lab facing CHAP. II), then one slow push to the flap; 9:16: a cut to the opening page | alch.ts | D_ALCH.opening, SHARED.book.chapter2 | `MORNING_FROM/TO`, `MORNING_MAX`, `CANDLE_MORNING`, `CUTS.landed`, `OPENING_LIGHT`, `A1_LYRIC` (16:9's slip low right) |
| "They're making minds." 127.24 | A2 MINDS | push (9:16: cut) to the flap; it swings open on "minds" to show A MIND | alch.ts, alch-lab.ts | D_ALCH.lab | `A2_PUSH_LEAD`, `A2_SIZE`, `FLAP_LEAD`, `FLAP_DUR`, `FLAP_OPEN` |
| after "minds" | S0 TURN | the turn to the stage; the pop-ups rise as the spread opens; the opening's light gives way to the full morning in this wide | d-bridge.ts, alch.ts | | `TURN_STAGE_AFTER`, `TURN_STAGE_DUR`, `OPENING_LIGHT.out` |
| "Listen to how they talk." 129.54 | S1 LISTEN | THE KEYNOTE, low and wide | alch.ts | D_ALCH.stage | `STAGE_ELEV`, `STAGE_LIFT`, `STAGE_SIZE` |
| slogans 132.14 / 136.62 / 138.50 | S2–S4 | each boss in turn speaks; the dial turns on "love" (2nd) / "wish" / "obey"; the slip drops onto its pin as the line ends. 9:16 hangs narrower three-line slips on its own pins between the dial's board and the frame's edges, all four whole in S5 (16:9's corner pins cut them, "WILL / T OBEY", ~141; sweep 2026-10-31) | alch.ts, alch-stage.ts | D_ALCH.stage.slips | `BOSS_SIZE/ELEV/LIFT`, `DIAL_START`, `DIAL_STEPS`; `STAGE.slips/slip` (16:9), `STAGE.slipsP/slipP` (9:16) |
| "We'll get the AI to fix the AI…" 140.10 | S5 FIX | the dial reaches SO CLOSE on "AI"; across to the EMBLEM; the arm scribbles on "fix"; the reader writes the verdict | alch.ts, alch-stage.ts | D_ALCH.answer | `EMBLEM_AFTER`, `EMBLEM_SIZE`, `EMBLEM_Y` (16:9: the whole emblem, motto to note, above the lyric), `EMBLEM_P` (9:16), `EMB` |
| after "you!" 143.31 | W0 TURN | the stage's leaf lifts, the pop-ups fold, the slips let go and float | d-bridge.ts | | `TURN_WISHES_AFTER/DUR`, `SLIP_LETGO`, `SLIP_FLOAT` |
| "Those aren't blueprints." 144.46 | W1 BLUEPRINT | A BLUEPRINT beside the well | alch.ts, alch-wishes.ts | D_ALCH.wishes | `WISH_SIZE` |
| "Those are wishes." 146.28 | W2 WISHES | low on the well: the slips drop in, one per `SLIP_IN_GAP`; the note writes itself | alch.ts, d-bridge.ts | D_ALCH.wishes.note | `WELL_SIZE`, `WELL_ELEV`, `SLIP_IN_GAP` |
| after "wishes" | R0 TURN | the turn to `d-rocket`; the rocket, the sky, the figures rise | d-bridge.ts | | `TURN_ROCKET_AFTER/DUR` |
| "My children are on that rocket!" 147.82 | R1 CHILDREN | the wide spread as the leaf lands and the mother and the rocket stand up; the porthole opens on "children"; a cut to it on "rocket" (her two children); on "Tell" a cut to the mother from her left, low, with her questions and the rocket in frame (9:16: she and her questions' board across the frame, her caption whole under her; pass 15, critic #5: at 17 cm across she was a small figure in a bare frame) | rocket.ts, rocket-spread.ts | D_ROCKET.right.children | `PORT_SIZE`, `RCUT.word`, `TELL` (9:16: `atP`, `sizeP` 13.6, `liftP` 3.0; narrower cuts "A mother, and an engineer herself." at the left or the board at the right) |
| "Relax! It won't!…" 152.00 | R2 RELAX | the engineer waves at the rocket's foot | rocket.ts | | `FIG_SIZE/ELEV/LIFT` |
| "Rockets blow up all the time…" 155.18 | R3 NUMBERS | down the table row by row (9:16: each row close, `ROW_P`: wide enough that the heading and HER QUESTIONS stay whole, mv-sweep-3); on "Show me how you know!" back to her with the table | rocket.ts, rocket-art.ts | SHARED.rocket.rows, tableHead | `TABLE_ELEV`, `TABLE_SIZE`, `ROW_P`, `RK.table`, `STRIP_W` |
| "Can't know until we launch it!…" 159.04 | R4 STAMP | the shrug, PULL TO LAUNCH twitches on "launch"; the note on "experts"; the stamp presses on "twenty" | rocket.ts, rocket-spread.ts | SHARED.rocket.note, claim; D_ROCKET.left.claimBy | `stampContact()`, `RS.stamp`, `STAMP_SIZE`, 16:9 `NOTE_L`, `NOTE_SHIFT` (the note), 9:16 `NOTE_P` (the note) and `ROW_P` (`up`: the stamp's row with the mother whole above) |
| "Ten or twenty percent?!" 163.70 | R5 TEN | the two rows close: 1 burst in 100 over 10 to 20 (r3 cam: one 0.75 s move from "percent", landing just after the repeated "Ten"; it was a 0.45 s lurch on the word) | rocket.ts | | `STAMP_SIZE`, `R5_MOVE`, 9:16 `ROW_P` (`up`) |
| "Only crazy people say it's more!" 165.22 | R6 CRAZY | the fool's cap drops on the expert's note on "crazy" | rocket-spread.ts, rocket.ts | | `RS.cap`, 16:9 `NOTE_L`, `NOTE_SHIFT`; 9:16 `NOTE_P` |
| "That's how they talk about the AI." 167.78 | R7 TALK | the engineer and the AI maker, back to back on one fold, swivel half round on "talk": the AI maker faces us | rocket-spread.ts | D_ROCKET.right | `RS.engineer`, `RS.boss`, `SWIVEL`, `BOSS_SCALE` |
| "And the rocket is all of us." 170.70 | R8 ALL | the whole rocket, low; the hull door opens on "rocket" on everyone aboard (gd-c figures on three lamp-lit decks: the sister, the brother, children, the washing-woman and her baby, an elder, townsfolk, the mother, an AI maker in his gown); push in through the door from "all"; the spoken slip right of the hull (16:9); "Today the town is everyone." | rocket.ts, rocket-spread.ts, rocket-art.ts | SHARED.town.everyone | `ALL_SIZE`, `ALL_ELEV`, `CROWD_SIZE(_P)`, `CROWD_SHIFT`, `CREW`, `CREW_DEPTH`, `DOOR_Z`, `RK.hull`, `CABIN` |

### Light and grade
`d-bridge.ts`:
- gd-book's `morning` (up to `MORNING_MAX`, from "Five" to "minds") is a shaft of daylight through a leaded window across the book.
- `CANDLE_MORNING` sets the candle level in the morning.
- `gradeBridge()` runs over `bookGrade` (`GRADE_CONTRAST`, `GRADE_EXPOSURE`, `GRADE_BLOOM`, `GRADE_HALATION`).

### Lyric scrolls
A singer's scroll sits beside the singer, never over the figure. `d-cam.ts › bandClear(cin, fig, { side, gap, tails, minW, maxW })`:
- it projects the figure's head, hands, chest and feet, and sets the scroll on the side with room, its last row at mouth height;
- with no room on either side it goes above the head, or low in the frame.

The slogans wear `bandBlue`, low under the stage (`alch.ts › lyrics`).

### Recipes
- **Retime a hit:** each section file's constants are in seconds after or before a named word. Word times come from `d-time.ts`, and the turns from `TURN_*` in `d-bridge.ts`.
- **Change a printed word:** edit `copy.ts` › `D_ALCH` / `D_ROCKET`, then reload; pages are drawn at setup.
  - Sizes come from `kit/fit` boxes in the drawers.
  - The chapter body flows round the initial (`d-type.ts` › `flow`), so any length works.
- **Change the dial's path:** `DIAL_START` and `DIAL_STEPS` in `d-bridge.ts` (stops 0 RUDE … 4 SO CLOSE). The turns key to each slogan's word in `Bridge.build`.
- **Move a part:**
  - the stage layout is `STAGE` (alch-stage.ts), the emblem `EMB`, the lab `LAB`, the well `WELL`;
  - the rocket parts are `RK` (rocket-art.ts) and `RS` (rocket-spread.ts).
- **Change a reframing:** use `aim(…)` arguments in `alchKeys()` / `buildKeys()`. Size is the cm of page across the frame's short side; `elev` is degrees above the page; `lift` is cm above the paper, for standing pop-ups.
- **Engraving density:** every hatch is in cm (`gap`).
  - Patch hatching through `Etch.patch` (d-engrave.ts) follows the form.
  - Lines go through `burinD` (a densified gd-print burin; a 2-point gd-print burin vanishes).

### Re-render (Node 22)
```
npx tsx render/frames.ts --video gold-3d --at 124.5,128.2,130.5,134.6,137.2,142.8,145,146.6 --out /tmp/gd-d
npx tsx render/frames.ts --video gold-3d --at 148.3,149.4,150.8,153,156.5,163.4,166,168.9,172.6 --out /tmp/gd-d
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video gold-3d --from 123.1 --to 173.6        # and with --w 1080 --h 1920
```

## E · FINAL + OUTRO (builder E)

One book for both sections (`sections/e-book.ts`, `at` 0.56, kept in `ctx.shared.gdE`): the page turn from the split spread to the fold-out crosses the final → outro cut. Words: `copy.ts` › `E_FINAL`, `E_OUTRO`, `E_TRIALS`, `E_DIALS`, `E_END` (+ `SHARED.protons`, `SHARED.dial`, `SHARED.closing`, `SHARED.endCard`, `A_INTRO.motto`). Word times: `sections/e-time.ts` (every hit by line text + word text). Camera: `sections/e-cam.ts` › `shotKeys()` (one key list for both sections; a key = a framing that arrives at t after a move of dur s; `cut: true` = a hard cut chosen by the frame's time).

### Files
| file | what |
|---|---|
| `sections/final.ts` | the final's section: lyric placement per singer (`BAND`), the grade (`eGrade`: the candle's moon exposure, the ending's `DUSK`), the shutter for whips and turns |
| `sections/outro.ts` | the outro's section: lyric placement (high over the plate, the cutaway and the bill; low over the slip), the riffle's shutter |
| `sections/e-book.ts` | the book, the spreads in order, the turn plan (`TURN_FOLD`, `TURN_END`, riffle steps), the candle's arc (`CANDLE`: final, plate, late; `CANDLE_OUT_AFTER`; `MOON` = gd-book's window shaft after the snuff) |
| `sections/e-split.ts` | THE SPLIT SPREAD: pages (the road, the grave), the churchyard backdrop, the mound fold, the figures, Death on its own hinge, the PROTONS slip on its easel in the gutter, the reader's note, all the final's choreography (word times). Positions: `SPOT`; the landing `LAND`; the fold-down `FOLD`; the cloud `CLOUD`; the sick man `SICK` |
| `sections/e-vision.ts` | the brother's backdrop (red): town, road, castle, the VISION (diners, sickbed, physician), the sliding cloud bank (IF I GO, `SLIDE`), the sick man on his rivet |
| `sections/e-fold.ts` | THE FOLD-OUT: P1 = the right page (title, diagram, PROTONS slip, the fact note, THE BILL and the red total), P2 + P3 pieces (the country, the ring `RING`, the town for scale, the cutaway `CUT` = an offscreen 3D engraving of the tunnel and its magnets); roll-fold hinges; timing `UNFOLD`, `REFOLD`, `CLICK`, `NOTE_DUR`, `TOTAL_AFTER` |
| `sections/e-riffle.ts` | THE RIFFLE: five trial spreads (`RIFFLE`: lead, step, dur, leaves; the leaves lit through by e-book's `RIFFLE_THIN`) |
| `sections/e-dials.ts` | THE TWO DIALS (`DIAL_AT`, `FLIP`) and THE END (the ERRATA slip `ERRATA`, the colophon = the end card, the printer's device with its fire out) |
| `sections/e-art.ts` | drawing helpers: `furniture`, `nucleus`, `printedDial`, `cloud`, `offScale` |
| `sections/e-scroll.ts` | `scrollIn()`: measures the lyric banderole exactly as the kit lays it out (text, body, swallowtails, shadow) and narrows / slides / lifts the shot's placement so the whole scroll stays `MARGIN` px inside the frame; both sections' `lyrics()` end with it |

### Shot table (aligned times; the framings are in `e-cam.ts` › `shotKeys`, the events in the files named)
| time | shot | what happens | file › constant / copy |
|---|---|---|---|
| 173.55 | F0 cut | the leaf lands on the split spread (the argument page glimpsed); backdrops and the gutter slip stand up; the brother rises with the backdrops, in front of them | e-split `LAND`, `RISE`, `BROTHER_RISE_AT` · `E_FINAL.pre` |
| 174.22 "If I don't go" | F1 brother | 'point'; a rival alchemist shoots up out of a slit in the road on "someone" | e-split choreography, `SLIT`, `slitUp` |
| 177.82 "There is no winner" | F2 sister (a cut across the gutter) | 'stop' (she slid up out of her slit just before the cut); Death slides up out of the earth on "Death" | e-split `RISE.death`, `SLIT`; e-cam `CUT.word` |
| 180.84 "Somebody worse" | F3 brother (a cut) | the shabbiest rival shoots up out of his slit on "worse"; the brother points on "half" | e-cam `CUT.word` |
| 184.28 "There is no winner" | F4 wide (a cut) | Death dances (gd-death `DANCE`); both rivals sink down their slits on "Death" | e-cam `CUT.word` |
| 186.90 "With the gold" | F5 brother (a cut) → a slow tilt up to the vision | the cloud bank slides up on "feed"; the sick man sits up on "cure"; the scroll low for the whole line | e-split `CLOUD`, `SICK`; e-vision `SLIDE`; e-cam `VISION_TILT` · `E_FINAL.cloud` |
| 189.98 "You don't know how!" | F6 cut to the gutter | PROTONS 82 close; the sister points on "how"; the reader's note writes on the road beside the slip; the cloud slides back on "hope" | e-split `NOTE_BOX`, `SPOT.card`, `EASEL`, `STRUT_LEAN` · `E_FINAL.note` |
| 192.38 "There is no winner but Death" (both) | F7 wide (a cut) | gold scroll centred; Death's hourglass up on "Death" | final.ts `BAND.xC` |
| ≈194.2–196.6 | F8 | one slow rise over the book as everything folds flat (the backdrops and mound first, the brother `FOLD.figs` later onto them; the sister and Death sink down their slits); the page turns to the fold-out as stiff card (`TURN_FOLD.curl` 0); the flat left backdrop hides under the landing leaf past `BD_COVER_U` | e-split `FOLD`, `BD_COVER_U`, e-book `TURN_FOLD`; e-cam `F8_FROM` · `E_OUTRO.foldBack` |
| 197.20 "Lead" | O1 | once the leaf lands, one slow move up and back as P2 then P3 swing open over the desk; the wide plate | e-fold `UNFOLD` · `E_OUTRO.title/ring/town` |
| 200.84 "atom smashers" | O2 cutaway (a cut on "atom") | the tunnel cut open, its blue magnets | e-fold `CUT` · `E_OUTRO.cutaway` |
| ≈201.7 | O3 slip | PROTONS clicks 82 → 79 (one number per 0.32 s); the reader's note | e-fold `CLICK`, `NOTE_DUR` · `SHARED.protons.fact` |
| 203.68 "far more than it's worth" | O4 bill (held still) | THE BILL (an account-book leaf tipped in, its foot sprung up off the page) and its whole total in frame; the red total writes on the page under it from "far", done before "worth" | e-fold `BILL`, `TOTAL_AFTER`, `TOTAL_DONE` · `E_OUTRO.bill`, `SHARED.closing.smasherCost` |
| ≈205.6 | O5 (a cut) | the plate folds back, seen whole | e-fold `REFOLD` |
| 206.64 "You didn't fail" | O6 riffle | five trials turn by, a leaf every 0.55 s, lit through: the dial creeping, PROTONS 82, NOT GOLD | e-riffle `RIFFLE` · e-book `RIFFLE_THIN` · `E_TRIALS` |
| 210.78 "never" | O7–O8 | the brother's dial (in its vermilion volvelle mount) turned over and laid down | e-dials `FLIP`, e-mount `MOUNT` · `SHARED.dial.back` |
| 213.94 "thought" | O9 | in on its back and the loose thread | |
| 218.06 "neither" | O10–O11 | a cut across the gutter on "And": today's dial turned over too | `GD_CRUCIBLE.safeBack` |
| ≈220.7 → 222.2 "they" | O12 | the twin's back held ~1 s, then the page turns to the last spread; the errata slip drops once the leaf lands and is pasted down as "they" ends | e-book `TURN_END`, e-dials `ERRATA` · `SHARED.closing.errata` |
| ≈223.9 → 227.6 | O13 | the candle is snuffed; the colophon (the end card) in the window's light, held still to the last frame | e-book `CANDLE_OUT_AFTER`, `MOON` · `SHARED.endCard`, `E_END` |

### Recipes
- **Change a word:** `copy.ts` › the E blocks (or SHARED, the director's). Everything is drawn at setup: reload.
- **Move a hit:** the constants named in the table (they key to word times through `e-time.ts`); a figure's pose times are in `e-split.ts` › "the choreography".
- **The final's figures and the backdrops (sweep 7).** The backdrops stand 4-6 cm behind the figures, and a figure lying flat on a fold reaches 8-10 cm back up the page: lying, its head was under the standing backdrop and it rose up through it (the user's complaint about the town's flap, here). So: the brother, who rises at the landing, rises with the backdrops (`BROTHER_RISE_AT`, he leads them: in front all the way) and folds after them (`FOLD.figs`); the two rivals, the sister and Death, who come up later on their words, slide up out of hairline slits in the road (`slitUp`: `setRaised(1)` + two `sink()`s; the slit drawn by `slit()`, `SLIT`) and go back down them (the rivals on "Death" at 185.68, the sister and Death in the fold-down). To make a figure fold up instead, it must lie flat in front of the backdrop: its fold line at least its height + 0.3 cm in front of `SPOT.backdrop.y`.
- **The PROTONS slip's easel in the gutter (174.07-195.07)** stands on the pages' own curve (`EASEL`, `STRUT_LEAN` in e-split.ts): the pages rise out of the gutter (1.1 cm right, 1.45 cm on the thicker left within the foot's span), so the easel hinges `EASEL.clear` above the highest page point under it, its foot is a card band whose lower edge is cut to the gutter's profile (sampled from `book.surfacePoint`), the two struts' feet are cut to the rise under them and fold flat against the slip's back while it lies (`-STRUT_LEAN * cardUp`), and its contact shade lies on the curve. The camera's 'card' target is the gutter's floor (`base`), not the hinge. (Sweep 7, defect 18: the flat foot strip and the slip's corners dug 0.8-1.5 cm into both pages.) To move the slip up or down, change `EASEL.slipIn` (how far its foot stands above the hinge) or `EASEL.clear`.
- **The landing leaf (173.2-174.05)** turns as stiff card (`LAND.curl` 0 in e-split.ts, passed in e-book.ts › `build`): it carries the backdrop's left half and the vision folded flat on its back; with the book's usual curl (1) the flat folds stood off the bending leaf and crossed it and the page (173.6-174.0, sweep 7 defect 18).
- **Reframe a shot:** `e-cam.ts` › `shotKeys()`: each key is `key(arrival, moveDur, view(target, sizeCm, portrait, { elev, az, lift, ap }), { push, cut })`; `size` is cm of page across the frame's short side; targets come from each builder's `at(name)` (fixed points).
- **Lyric scroll placement:** `final.ts` › `BAND` and `placeScroll()`; `outro.ts` › `BAND` and `placeScroll()`; every placement then passes through `e-scroll.ts` › `scrollIn()` (the in-frame clamp; its `MARGIN`).
- **The light:** `e-book.ts` › `CANDLE` (levels), `CANDLE_OUT_AFTER`, `MOON`; the end's window shaft: `SHAFT_SHIFT` (aim) and `SHAFT_BLUR` (a soft window gobo, so no lattice cuts the end card); `final.ts` › `MOON_EXPOSURE`, `DUSK`.
- **A fact on the bill:** `copy.ts` › `E_OUTRO.bill` / `gold` (sources in the comment above it).

### Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video gold-3d --at 175.5,179.6,185.9,188.6,191.2,193.5 --out /tmp/gd-e-final
npx tsx render/frames.ts --video gold-3d --at 199.6,200.7,202.9,204.8,207.6,212.6,219.8,222.0,226.5 --out /tmp/gd-e-outro
# portrait: add --w 1080 --h 1920 ; text audit: npx tsx render/qa-fit.ts --video gold-3d --from 173.5 --to 227.6 (and --w 1080 --h 1920)
```

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models** (everything is drawn and modelled in code), so the worktree needs only the `node_modules` symlink. Renders and tsc need Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`). Deploy Vercel with the default PATH (the signed-in global CLI). Render in resumable chunks (`--from/--to`, then concat and add the audio), as No. 14's r1 did: one background command is limited to 2 h and a long render can lose its browser.

| what | value |
|---|---|
| id | `gold-3d` |
| audio | `public/audio/lead-into-gold.m4a` (227.6 s) |
| slug | `lead-into-gold` |
| release folder | `out/films-site/lead-into-gold/r<N>` (r1 is the first release) |
| phone highlight | starts at 174.0 (the final's split stage: "If I don't go" against "There is no winner but Death", the PROTONS 82 in the gutter, both voices in gold, then the Great Ring fold-out, 82 → 79, and the bill) |
| catalog | No. 15's entry in `src/content/catalog.ts` |

- **Release (current):** `ONLY="15" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/lead-into-gold/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video gold-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/lead-into-gold.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/lead-into-gold/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/lead-into-gold-720p.mp4` and `/films/lead-into-gold-720x1280.mp4`
- `video: 'gold-3d'`, `score: 'gold-3d'`, and the real `minutes` (3.8)

## Re-render a single moment
```bash
npx tsx render/frames.ts --video gold-3d --at 8.5,29.0,42.5,63.0,88.4,107.5,137.0,164.0,173.2,193.0,204.5,214.5,227.4 --out /tmp/gd
```
```bash
npx tsx render/frames.ts --video gold-3d --at 8.5,29.0,42.5,63.0,88.4,107.5,137.0,164.0,173.2,193.0,204.5,214.5,227.4 --w 1080 --h 1920 --out /tmp/gd-p
```

## Open for r2 (from the builders' final reports, `docs/progress/15-notes/`, and the director's last review)
- v1 (9:16, 32.3–33.6): the banderoles touch the figures' heads in the two-shot (`bandLook` up); the brother is small in the 16:9 furnace shot (a closer cut on "calamine") (A).
- ch2: the map could carry more period detail and colour, and its walkers are small in the opening walk shot; ch1's dream shot leaves the left page mostly empty in 16:9; the woodcuts could take uneven inking (B).
- v2: more character in the elders' faces at council distance; the page turn at 84.5 blows out briefly in the glowing leaf (C).
- alch/rocket: the backs of the opened flaps and the hull door are plain; the slips could settle more slowly into the well (D).
- final/outro: the vision's diners are simple; the fold-out's countryside gets busy at the wide framing; the back of the folded plate is plain (E).
- rocket (9:16, 165.6): "Only crazy people say it's more!" sits over the table's heading letters (D).
