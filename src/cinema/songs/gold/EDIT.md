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

## A · INTRO + V1 (builder A)

## B · CHORUSES + DEATH (builder B)

### Shared heroes (B owns; full API in each file's header)
- **`heroes/gd-crucible.ts`**, the crucible and its two readouts, made ON A PAGE of gd-book: `{ book, page, x, y }` (page cm; the book's frame: +x right, +y up the page, +z out of the paper). Each part PRINTS its static ink and washes into that page (make it after drawing what lies behind it) and mounts its movable parts with `page.mount`. Without `page`, the printed parts become pasted slips in `part.group`.
  - `GdCrucible.create({ book, page, x, y, kind: 'gold'|'safe', link, layout: 'plate'|'tall' })` → `rig.dial`, `rig.protons`, `rig.furnace`, `rig.prepare(t)` (once per frame: the fire and the fumes), `rig.update(t)`, `rig.at(name)` (page cm) / `rig.point(name)` (world): 'dial' | 'pointer' | 'protons' | 'window' | 'crucible' | 'mouth' | 'fire' | 'center'; `rig.box` (page cm). The melt's ochre wash follows the dial (never gold).
  - `GdDial.create({ book, page, x, y, kind: 'gold'|'safe', title?, stops?, back? })`: the HOW GOLD IT LOOKS volvelle (or the azurite twin HOW SAFE IT LOOKS). `set(t, v)`, `turn(t0, t1, to)`, `creep(t0, t1, to)` (v in stops: 0 GREY … 4 SO CLOSE), `flip(t0, t1)` / `unflip` (the disc lifts on its thread, rights itself and turns over: the back's caption, its thread hanging loose, tied to nothing), `reading(t)`, `at(name)` (page cm: 'center' | 'pointer' | 'title' | 'stop0..4'), `update(t)`.
  - `GdProtons.create({ book, page, x, y, size? })`: the PROTONS wheel in the window of a pasted slip (82; an engraved nucleus of 82 balls). `set(t, n)`, `click(t0, to = 79, step = 0.32)` (one number per click, a paper detent's snap), `value(t)`, `at('window'|'label'|'caption'|'rim')`, `update(t)`.
  - `GdFurnace.create({ book, page, x, y })` (x, y = its foot): the athanor and the Hessian crucible, modelled in 3D and printed as an engraving (offscreen burin render with brick coursing); its fire, fumes and melt sheen are animated layers. `fire(t0, level, dur)`, `sheen(t0, t1, from, to)`, `fumes(t0, t1)`, `at('mouth'|'crucible'|'fire'|'top')`, `prepare(t)`, `update(t)`.
- **`heroes/gd-death.ts`**, Death: a jointed woodcut skeleton cut out of the book's paper, pinned with knotted thread. `GdDeath.create({ book, page, x, y, prop: 'hourglass'|'none', facing: 1|-1 })` → `group` (page.mount at its feet, ≈ 7.2 cm tall), `parts`, `pose(t0, { armL, armR, legL, legR, head, lean, bob }, dur)`, `dance(t0, t1, { step, amp })`, `update(t)`, `anchor('head'|'mouth'|'hand'|'feet'|'top')`.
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

## D · ALCH + ROCKET (builder D)

The bridge is ONE gd-book shared by both sections. `sections/d-bridge.ts` builds it once, keeps it in `ctx.shared.gdBridge`, and re-parents it into whichever section is on screen. So the page turns, the falling slips and the camera run straight across the alch → rocket cut at 147.49. Everything is a pure function of song time. Hits key to aligned words through `sections/d-time.ts` (`bridgeTimes()`: one object of word times by text, with fallbacks named `FB`). The camera is keyed poses (`d-cam.ts`: `aim(book, side, x, y, size, portrait, { elev, az, lift, ap })` aims at a page point; `key(t, dur, pose, push)` arrives at t after a minJerk move of dur, with 0 meaning a cut). rocket.ts continues alch's keys (`alchKeys`), so the move into rocket four is one move.

### Spreads (book order; each turn lifts the right page over to the left)
| spread | left page | right page | file |
|---|---|---|---|
| `d-end` | ch. 1's last line, the road-to-the-capital tail-piece, THE END OF THE FIRST CHAPTER | a fleuron, the catchword | `alch-pages.ts` |
| `d-ch2` | PLATE XVI: the lab of computers, the GOLD crucible FLAP over A MIND | CHAP. II: headpiece, title, historiated F, justified body, winged hourglass | `alch-lab.ts`, `alch-pages.ts` |
| `d-stage` | the EMBLEM (THE AI SHALL FIX THE AI): a robot drafting a robot; the drafting arm is a pinned part | THE KEYNOTE, a pop-up theatre. Folds, front to back: audience strip, proscenium wings, gd-c's 3 bosses, backdrop with gd-b's HOW SAFE IT LOOKS dial and the 4 slips on brass pins | `alch-stage.ts` |
| `d-wishes` | A BLUEPRINT: a truss bridge, dimensioned, washed azurite | THE WISHING WELL (front and back folds) and the reader's note | `alch-wishes.ts` |
| `d-rocket` | the mother (gd-c) and her questions; the table HOW OFTEN ROCKETS BLOW UP (100-rocket strips); the stamp row; the expert note and the fool's cap | ROCKET FOUR on its fold: hull door, children's porthole, the crowd inside; sky backdrop with the town; the engineer, and the boss folded behind him; PULL TO LAUNCH; the town note | `rocket-art.ts`, `rocket-spread.ts` |

### Shot table
| time (aligned word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| 123.10 (the bar) | A0 TURN | the leaf turns from `d-end` to `d-ch2`; the morning starts to grow | alch.ts, d-bridge.ts | D_ALCH.endPage | `TURN_CH2_DUR`, `A0_SIZE`, `A0_ELEV` |
| "Five hundred years later…" 123.44 | A1 OPENING | 16:9: the spread (the lab facing CHAP. II); 9:16: the opening page | alch.ts | D_ALCH.opening, SHARED.book.chapter2 | `MORNING_FROM/TO`, `MORNING_MAX`, `CANDLE_MORNING` |
| "They're making minds." 127.24 | A2 MINDS | push (9:16: cut) to the flap; it swings open on "minds" to show A MIND | alch.ts, alch-lab.ts | D_ALCH.lab | `A2_PUSH_LEAD`, `A2_SIZE`, `FLAP_LEAD`, `FLAP_DUR`, `FLAP_OPEN` |
| after "minds" | S0 TURN | the turn to the stage; the pop-ups rise as the spread opens | d-bridge.ts | | `TURN_STAGE_AFTER`, `TURN_STAGE_DUR` |
| "Listen to how they talk." 129.54 | S1 LISTEN | THE KEYNOTE, low and wide | alch.ts | D_ALCH.stage | `STAGE_ELEV`, `STAGE_LIFT`, `STAGE_SIZE` |
| slogans 132.14 / 136.62 / 138.50 | S2–S4 | each boss in turn speaks; the dial turns on "love" (2nd) / "wish" / "obey"; the slip drops onto its pin as the line ends | alch.ts, alch-stage.ts | D_ALCH.stage.slips | `BOSS_SIZE/ELEV/LIFT`, `DIAL_START`, `DIAL_STEPS` |
| "We'll get the AI to fix the AI…" 140.10 | S5 FIX | the dial reaches SO CLOSE on "AI"; across to the EMBLEM; the arm scribbles on "fix"; the reader writes the verdict | alch.ts, alch-stage.ts | D_ALCH.answer | `EMBLEM_AFTER`, `EMBLEM_SIZE`, `EMBLEM_Y`, `EMB` |
| after "you!" 143.31 | W0 TURN | the stage's leaf lifts, the pop-ups fold, the slips let go and float | d-bridge.ts | | `TURN_WISHES_AFTER/DUR`, `SLIP_LETGO`, `SLIP_FLOAT` |
| "Those aren't blueprints." 144.46 | W1 BLUEPRINT | A BLUEPRINT beside the well | alch.ts, alch-wishes.ts | D_ALCH.wishes | `WISH_SIZE` |
| "Those are wishes." 146.28 | W2 WISHES | low on the well: the slips drop in, one per `SLIP_IN_GAP`; the note writes itself | alch.ts, d-bridge.ts | D_ALCH.wishes.note | `WELL_SIZE`, `WELL_ELEV`, `SLIP_IN_GAP` |
| after "wishes" | R0 TURN | the turn to `d-rocket`; the rocket, the sky, the figures rise | d-bridge.ts | | `TURN_ROCKET_AFTER/DUR` |
| "My children are on that rocket!" 147.82 | R1 CHILDREN | two-shot (mother and rocket); the porthole opens on "children"; push to it (her two children); cut to the mother on "Tell" | rocket.ts, rocket-spread.ts | D_ROCKET.right.children | `R1_ELEV`, `TWO_AZ`, `TWO_SIZE`, `PORT_SIZE`, `PORT_LAND`, `PORT_MOVE` |
| "Relax! It won't!…" 152.00 | R2 RELAX | the engineer waves at the rocket's foot | rocket.ts | | `FIG_SIZE/ELEV/LIFT` |
| "Rockets blow up all the time…" 155.18 | R3 NUMBERS | down the table row by row; on "Show me how you know!" back to her with the table | rocket.ts, rocket-art.ts | SHARED.rocket.rows, tableHead | `TABLE_ELEV`, `TABLE_SIZE`, `RK.table`, `STRIP_W` |
| "Can't know until we launch it!…" 159.04 | R4 STAMP | the shrug, PULL TO LAUNCH twitches on "launch"; the note on "experts"; the stamp presses on "twenty" | rocket.ts, rocket-spread.ts | SHARED.rocket.note, claim; D_ROCKET.left.claimBy | `stampContact()`, `RS.stamp`, `STAMP_SIZE` |
| "Ten or twenty percent?!" 163.70 | R5 TEN | the two rows close: 1 burst in 100 over 10 to 20 | rocket.ts | | `STAMP_SIZE` |
| "Only crazy people say it's more!" 165.22 | R6 CRAZY | the fool's cap drops on the expert's note on "crazy" | rocket-spread.ts | | `RS.cap` |
| "That's how they talk about the AI." 167.78 | R7 TALK | the engineer folds down on "talk"; the AI maker behind him stands | rocket-spread.ts | D_ROCKET.right | `RS.engineer`, `RS.boss` |
| "And the rocket is all of us." 170.70 | R8 ALL | the whole rocket, low; the hull door opens on "rocket"; everyone aboard; "Today the town is everyone." | rocket.ts, rocket-spread.ts | SHARED.town.everyone | `ALL_SIZE`, `ALL_ELEV`, `RK.hull` |

### Light and grade
`d-bridge.ts`:
- `MORNING_MAX` (0.6) caps gd-book's morning, because full morning floods the paper flat.
- `CANDLE_MORNING` sets the candle level in the morning.
- `gradeBridge()` runs over `bookGrade` (`GRADE_CONTRAST`, `GRADE_EXPOSURE`, `GRADE_BLOOM`, `GRADE_HALATION`).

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

## Release (director)
