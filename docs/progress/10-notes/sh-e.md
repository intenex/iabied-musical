# sh-e (builder E) · No. 10 br + final + THE DARKROOM: working note

Keep this roughly current; it is the resume point if the session ends.

## Done (all committed and pushed)
- **THE DARKROOM** `src/cinema/heroes/sh-darkroom.ts` (shared; API in its header and in EDIT.md's E block): the room, trays + liquids, tongs + ghost hand, drying line + test strips, timer, enlarger, two safelights, own red env map, THE DEVELOPING PRINT (composed long exposure; darkest tones first, seeds first of all, amber gleam). `DR`, `darkroomLineY` exported. Commits 0f22c22, 9fe4ef5, f861a64.
- **Bridge** `sections/br.ts` (S1 door · S2 answers · S3 seeds · S4 developer · S5 proofs · S6 not now · S7 calendar · S8 plug · S8b NETWORK: CONNECTED) + `br-time.ts`, `br-seeds.ts`, `br-answers.ts`, `br-props.ts` (door seam, proof prints, desk calendar, uplink + city, desk lamp, door lamp light), `br-paper.ts`, `br-hud.ts` (wraps the house caption `heroes/sh-caption.ts`; clock chip; THE LOG SEES strip). Commits f861a64, 4e176a2, 4c12030.
- **Final** `sections/final.ts` (F1 hook · F2 language · F3 alarms · F4 pass · F5 solve · F6 won't · F7 modest · F8a report · F8b dawn) on C's ChorusWorld (`ch1-world.ts`, id 'final') + `final-time.ts`, `final-seeds.ts` (SeedThreads, SeedRiver). Commit 4e176a2.
- copy.ts E block: `DARKROOM`, `BR`, `FINAL`. EDIT.md E block: API, shot tables, recipes, commands (6ed08ff).
- Asked (via director): B to make my log cues/panel relabels canonical (ANSWERS CORRECT at br "right"; THEOREM ×3 at final line-7 "smart" − 0.45; RIEMANN NOT SOLVED at final "won't"; riemann/status/monitor/release/network tiles). Once B says it's in, delete the local copies in br.ts setup (log.cue / panel.relabel / panel.set) and final.ts config().log.cues + setup's REPORT loop. A has the final's end state (dawn 0.42, violet 1, seeds 0.22, shutter open).

## Review state (round 1–2 done in 16:9; portrait not yet reviewed)
Bridge: S2 sheets still flat/grey (camera too grazing: go more top-down so the dot-matrix text and green stamps read; the desk lamp should pool on them); S1 still very dark (door barely reads; needs a foreground stream or rim); S3 beads small (bigger, brighter, more knots near camera); S6 fine; S7 good; S8/S8b good.
Final: F3 bells too small (move camera into the aisle, nearer the walls); F4 left half black (the rack end: re-aim, the bell should fill a third); F7 printer washed out (lower exposure, frame the THEOREM lines as they print, maybe feed sooner); F8a lyric clashes with the bottom tile row (frame the panel higher, lyrics on the dark cabinet bottom or above); F8b dawn subtle (fine; A continues).

## Next
1. Fix the notes above; then a full round in BOTH aspects (`--w 1080 --h 1920`), at full size, against docs/img/bar and ref/styles; score every rubric row.
2. `npx tsx render/qa-fit.ts --video sixteen-3d --from 177.9 --to 223.6` both aspects.
3. Darkroom polish for A's payoff: the print's image (more designed trails, clearer seeds), the hanging print's curl, the ghost hand's look.
4. Final report to the director.

## Commands
- Frames: `npx tsx render/frames.ts --video sixteen-3d --at 180.5,183.6,186.2,188.2,189.6,191.6,194.6,197.5,199.8,201.6 --out <scratch>/sh-e/bN --sheet` (+ `--w 1080 --h 1920`); final: `--at 203,204.5,206,208.5,211,213,215.6,218.4,220.6,222.6`.
- Commit copy.ts block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>`; EDIT.md: start "## E · BR + FINAL (builder E)", end "\n## ".
