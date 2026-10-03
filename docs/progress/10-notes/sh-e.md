# sh-e (builder E) · No. 10 br + final + THE DARKROOM: working note

Paused at the director's WRAP UP (usage window, resets 03:20 PDT). Everything below is committed and pushed (last code commit 8c2f399); tsc is clean.

## Done
- **THE DARKROOM** `src/cinema/heroes/sh-darkroom.ts` (shared; API in its header and EDIT.md E block): room, trays (dark developer tray so the white sheet shows) + rocking liquids, tongs + ghost hand, drying line + test strips, luminous timer, enlarger, two safelights (`light.safelight`, `light.safelight2`), its own red env map (`new Darkroom(ctx.cin)`), THE DEVELOPING PRINT (composed one-point long exposure of the hall; darkest tones first, seeds first of all, amber gleam). `DR`, `darkroomLineY`, `SEED_PATH`, `drawNightExposure` exported. A uses it in the outro payoff.
- **Bridge** `sections/br.ts`: S1 door (creep in front of the racks to A's darkroom door, IN USE lamp light + red seam) · S2 answer sheets stamped ✓ CORRECT (top-down) · S3 seeds in the braids + tag + THE LOG SEES strip · S4 sheet into the developer, macro, seeds first · S5 three proof prints ticked · S6 C's critical line stops on "Not", fades on "now" · S7 calendar → SPRINGTIME MONDAY · S8 uplink plug + city · S8b panel NETWORK: CONNECTED. Helpers: `br-time.ts`, `br-seeds.ts`, `br-answers.ts`, `br-props.ts`, `br-paper.ts`, `br-hud.ts` (wraps the house caption `heroes/sh-caption.ts`).
- **Final** `sections/final.ts` on C's ChorusWorld (id 'final'): F1 crane + hook (two lines in 9:16) · F2 script across the glass, focus to INTERPRETED · F3 long bell aisle (cross 1, both walls) · F4 bell close-up with seeds streaming past · F5 under the line · F6 above the box, stop + fold · F7 printer (modest theorems) · F8a morning-report tiles · F8b dawn. Helpers: `final-time.ts`, `final-seeds.ts` (SeedThreads, SeedRiver).
- copy.ts E block: `DARKROOM`, `BR`, `FINAL`. EDIT.md E block: API, shot tables, recipes, commands.
- THE LOG's canonical program now carries my retimings (B: be77c5f, c32460f): ANSWERS CORRECT on br "right"; THEOREM ×3 on final line-7 "smart" − 0.45; RIEMANN NOT SOLVED on final "won't"; riemann/status/monitor/release tiles; 'network' → BR.network 0.8 s after br "world" ends. My local copies are removed.
- A has the final's end state (dawn 0.42, violet 1, seeds 0.22, shutter open, star hour ≈15.8).
- qa-fit, 16:9, 178–223.5: 0 overflows. (9:16 not run yet.)

## Rubric (self, current; three rounds 16:9, two in 9:16)
| | Form | Light | Depth | Camera | Type | Sync | Idea | Lyrics | Clarity | Style |
|---|---|---|---|---|---|---|---|---|---|---|
| br 16:9 | 3 | 3 (darkroom 4) | 3 | 3 | 4 | 4 | 4 | 4 | 4 | 3 (darkroom, proofs, calendar, panel 4; hall shots 3) |
| br 9:16 | 3 | 3 | 3 | 3 | 4 | 4 | 4 | 4 | 4 | 3 |
| final 16:9 | 3 | 4 | 3 | 4 | 4 | 4 | 4 | 4 | 4 | 3–4 |
| final 9:16 | 3 | 4 | 3 | 3 | 4 | 4 | 4 | 4 | 4 | 3–4 |
Not yet 4+ everywhere. The hall shots also rise as A refines sh-hall.

## Next, in order
1. Bridge: S2 still flat (light the sheets with the desk lamp's pool, warmer key; dot-matrix legible at full size); S3 beads bigger/brighter, more knots near camera, the braid composition more striking; S1 a foreground stream or rim so the hall reads around the door; S6 framing check in 9:16.
2. Final: F3 bells small (camera into the aisle nearer one wall, or a longer lens); F7 printer still washed (frame the THEOREM lines as they print; check feed timing now that B's program feeds); F8b dawn could use the tripod in silhouette against the paling skylight.
3. Darkroom polish (shared, for A's payoff): the print image (more designed trails, clearer amber seeds at develop 1), the hanging print's curl, the ghost hand's look.
4. Full round in both aspects at full size beside docs/img/bar and ref/styles; score; repeat until 4+.
5. qa-fit in 9:16; final report to the director (files, API summary, scores, frame paths).

## Commands
- Bridge frames: `npx tsx render/frames.ts --video sixteen-3d --at 180.5,183.9,186.2,188.2,189.6,191.8,194.6,197.7,199.8,201.6 --out <scratch>/sh-e/bN --sheet` (+ `--w 1080 --h 1920`).
- Final frames: `--at 203.5,204.5,206,208.5,211,213,216.6,218.4,220.6,222.6`.
- Fit QA: `npx tsx render/qa-fit.ts --video sixteen-3d --from 178 --to 223.5` (+ `--w 1080 --h 1920`).
- Commit with the copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>`; EDIT.md: start "## E · BR + FINAL (builder E)", end "\n## ". Push: `git push origin main`.
