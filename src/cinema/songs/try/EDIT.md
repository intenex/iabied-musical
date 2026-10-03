# Edit map · No. 13 "First Try" (video id `try-3d`)

Storyboard: `docs/storyboard-13.md` · brief: `docs/book/13-first-try.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/ft-*.ts` · live progress: `docs/progress/13-first-try.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–10.7 | intro | A | `sections/intro.ts` |
| 10.7–23.3 | v1 | A | `sections/v1.ts` |
| 23.3–35.7 | pre | A | `sections/pre.ts` |
| 35.7–56.6 | ch1 | B | `sections/ch1.ts` |
| 56.6–82.2 | v2 | C | `sections/v2.ts` |
| 82.2–96.9 | ch2 | B | `sections/ch2.ts` |
| 96.9–125.8 | v3 | D | `sections/v3.ts` |
| 125.8–144.2 | br | E | `sections/br.ts` |
| 144.2–180 | final | E | `sections/final.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: THE GAP's labels, the TRIES counters, the notebook header, the copier's display, **the four probes' facts** (exactly the brief's checked Facts), the overflow numbers, the book's example rules for an AI, the poster's six words and the end card.

## A · INTRO + V1 + PRE (builder A)

## B · CH1 + CH2 (builder B)

**The chorus kit** `src/cinema/heroes/ft-chorus.ts` (shared; E reuses it in the final). Full API in the file header; summary:
- `chorusTimes(ctx, id)` finds every hook word by LINE text in that section (`T.l1 … T.tags[]`, the echoes told apart by their brackets); `chorusState(T, t, { leftBase, copiesPerBeat })` returns the choreography (scan, hook slam times, echo copy, sticker, rewind strain, copies, cross, stamp times, left counter, cues).
- Props: `Copier` (glass, light bar, lid, LCD, output slot), `ZineSheet` (a paper sheet with a copier-light band), `notebookArt` (STAND-IN page art) → `xerox` → `zineArt`, `RansomWord` (cut letters that slam), `StampMark` + `Stamper` (NOBODY), `CassetteDeck` (taped REW, the SECOND-CHANCE PLAN sticker), `CopyPile`, `drawZineCaption` (typed strip, HUD), `contactShadow`, `beatTicks`.
- Words: `copy.ts` › `CHORUS_KIT`; the LCD words are `SHARED.copier`.

**The set** `sections/ch1-set.ts` (`ChorusSet`, `PLACE`): desk, the red line across it, a copier each side of the line, pile, deck, the zine page, counters. The desk, the line and the counters are STAND-INs for A's `ft-page.ts` / `ft-gap.ts`.

| time | shot | file | copy | constants |
|---|---|---|---|---|
| 35.7 → "first" | S1 SCAN: under the glass, the bar sweeps the page | `ch1.ts` | — | `S1_CAM` |
| "first" → "No" | S2 HOOK: FIRST TRY! slams; echo copy slides in | `ch1.ts` | `CHORUS_KIT.hook` | `S2_CAM` |
| "No" → "You" | S3 TAPE: sticker on "second", push into taped REW, strain on "rewind" | `ch1.ts` | `CHORUS_KIT.cassette/sticker`, `CH1.tapeCap` | `S3_CAM`, `S3_PUSH_LEAD` |
| "You" → "First" | S4 PILE: copies pile left, truck across the line to COPIES: 1 | `ch1.ts` | `SHARED.copier`, `CH1.pileCap` | `S4_CAM`, `PILE_BASE` |
| "First" → 56.6 | S5 GANG: hook again, three NOBODY stamps, pull-backs | `ch1.ts` | `CHORUS_KIT.stamp`, `CH1.nobodyCap` | `S5_CAM`, `STAMPS`, `LEFT_BASE` |

Re-render: `npx tsx render/frames.ts --video try-3d --at 36.2,37.5,40,43.5,45.8,48.6,52.3,55.6 --out /tmp/ch1 --sheet` (add `--w 1080 --h 1920`).

## C · V2 (builder C)

## D · V3 (builder D)

## E · BR + FINAL (builder E)

## Release (director)
