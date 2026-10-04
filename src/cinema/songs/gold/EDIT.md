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

## E · FINAL + OUTRO (builder E)

## Release (director)
