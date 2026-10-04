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
- **`heroes/gd-crucible.ts`**, the crucible and its two readouts. Units: cm on the page (local +x right, +y up the page, +z out of the paper); `o.scale` = world units per cm.
  - `GdCrucible.create({ scale, kind: 'gold'|'safe', link, layout: 'plate'|'tall' })` → `rig.group`, `rig.dial`, `rig.protons`, `rig.furnace`, `rig.update(t)`, `rig.anchor('dial'|'pointer'|'protons'|'crucible'|'mouth'|'fire')`. The melt's ochre wash follows the dial (never gold).
  - `GdDial.create({ kind: 'gold'|'safe', scale, title?, stops?, back? })`: the HOW GOLD IT LOOKS volvelle (or the azurite twin HOW SAFE IT LOOKS). `set(t, v)`, `turn(t0, t1, to)`, `creep(t0, t1, to)` (v in stops: 0 GREY … 4 SO CLOSE), `flip(t0, t1)` / `unflip` (the disc lifts on its thread and turns over: the back's caption, the thread tied to nothing), `reading(t)`, `anchor('center'|'pointer'|'title'|'stop0..4'|'knot'|'back')`, `update(t)`.
  - `GdProtons.create({ scale })`: the PROTONS wheel in its window. `set(t, n)`, `click(t0, to = 79, step = 0.32)` (one number per click, a paper detent's snap), `value(t)`, `anchor('window'|'label'|'caption'|'rim')`, `update(t)`.
  - `GdFurnace.create({ scale })`: the athanor and the Hessian crucible as 3D engravings. `fire(t0, level, dur)`, `sheen(t0, t1, from, to)`, `anchor('mouth'|'crucible'|'fire'|'top')`, `update(t)`.
- **`heroes/gd-death.ts`**, Death: a jointed woodcut skeleton cut out of paper, pinned with knotted thread. `GdDeath.create({ scale, prop: 'hourglass'|'none', facing: 1|-1 })` → `group` (origin between the feet, ≈ 7.2 cm tall), `parts`, `pose(t0, { armL, armR, legL, legR, head, lean, bob }, dur)`, `dance(t0, t1, { step, amp })`, `update(t)`, `anchor('head'|'mouth'|'hand'|'feet'|'top')`.
- Words: `copy.ts` › `SHARED.dial`, `SHARED.protons`; the twin's stops and back in `GD_CRUCIBLE` (B's block). Paper, ink and light are a marked stand-in (`heroes/gd-b-standin.ts`) until gd-a's `gd-book.ts` lands; then they switch behind the same API.

## C · V2 (builder C)

## D · ALCH + ROCKET (builder D)

## E · FINAL + OUTRO (builder E)

## Release (director)
