# sh-e (builder E) · No. 10 br + final + THE DARKROOM: working note

Resumed after the reset; everything below is committed and pushed; tsc is clean.

## Done
- **THE DARKROOM** `src/cinema/heroes/sh-darkroom.ts` (shared; API in its header and EDIT.md E block): room, trays (dark developer tray so the white sheet shows) + rocking liquids, tongs + ghost hand, drying line + test strips, luminous timer, enlarger, two safelights (`light.safelight`, `light.safelight2`), its own red env map (`new Darkroom(ctx.cin)`), THE DEVELOPING PRINT (composed one-point long exposure of the hall; darkest tones first, seeds first of all, amber gleam). `DR`, `darkroomLineY`, `SEED_PATH`, `drawNightExposure` exported. A uses it in the outro payoff.
- **Bridge** `sections/br.ts`: S1 door (creep in front of the racks to A's darkroom door, IN USE lamp light + red seam) · S2 answer sheets stamped ✓ CORRECT (top-down) · S3 seeds in the braids + tag + THE LOG SEES strip · S4 sheet into the developer, macro, seeds first · S5 three proof prints ticked · S6 C's critical line stops on "Not", fades on "now" · S7 calendar → SPRINGTIME MONDAY · S8 uplink plug + city · S8b panel NETWORK: CONNECTED. Helpers: `br-time.ts`, `br-seeds.ts`, `br-answers.ts`, `br-props.ts`, `br-paper.ts`, `br-hud.ts` (wraps the house caption `heroes/sh-caption.ts`).
- **Final** `sections/final.ts` on C's ChorusWorld (id 'final'): F1 crane + hook (two lines in 9:16) · F2 script across the glass, focus to INTERPRETED · F3 long bell aisle (cross 1, both walls) · F4 bell close-up with seeds streaming past · F5 under the line · F6 above the box, stop + fold · F7 printer (modest theorems) · F8a morning-report tiles · F8b dawn. Helpers: `final-time.ts`, `final-seeds.ts` (SeedThreads, SeedRiver).
- copy.ts E block: `DARKROOM`, `BR`, `FINAL`. EDIT.md E block: API, shot tables, recipes, commands.
- THE LOG's canonical program now carries my retimings (B: be77c5f, c32460f): ANSWERS CORRECT on br "right"; THEOREM ×3 on final line-7 "smart" − 0.45; RIEMANN NOT SOLVED on final "won't"; riemann/status/monitor/release tiles; 'network' → BR.network 0.8 s after br "world" ends. My local copies are removed.
- A has the final's end state (dawn 0.42, violet 1, seeds 0.22, shutter open, star hour ≈15.8).
- qa-fit, 16:9, 178–223.5: 0 overflows. (9:16 not run yet.)

## Round after the reset (commits c0b672b, e7c9de2, b362629, 4c5f650 and the darkroom seed glow)
- Bridge: S1 a 3/4 push onto the dressed darkroom door (frame, kick plate, push bar, seal, red haze); the hall's streams run in the bridge (were off); S2 a macro down a cascade of answer sheets (ANSWER lines in the printer's expanded mode, stamps beside them, short shutter); S3 knots of amber light at regular steps back from each answer (the repeated thought); S6 the whole critical line against the star-arc skylight from beside the tripod (the camera had been inside a rack); seeds glow amber in the print; portrait framings for S2, S5, S8b.
- Final: F3 inside the bell aisle (bells big on both walls); F7 follows the first THEOREM line out of the printer.
- Lyrics over black: the director's kit fix (film.dim 0.5, exit blur capped, glow fades with the line) makes previews and exits readable; verified at 182.45.
- qa-fit 178–223.5: 0 overflows in 16:9 and 9:16.

## Rubric (self, after this round)
| | Form | Light | Depth | Camera | Type | Sync | Idea | Lyrics | Clarity | Style |
|---|---|---|---|---|---|---|---|---|---|---|
| br 16:9 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| br 9:16 | 4 | 4 | 3–4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| final 16:9 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| final 9:16 | 4 | 4 | 3–4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
Weakest: S7 calendar and S8 plug are plain props (4 at best); F1's crane is dark at its start; F7's paper is pale under the troffer.

## Director review notes (51e1e1f, frozen for r1)
- Done: (1) "Connect me to the world" reads whole over the dark uplink shot; S8b (the green panel) is cut 0.72 s after "world" ends, after the line has left, and sets dark ink if a line is ever over it. (2) The calendar is now the outro's object (portrait paper page, curl, red band, stand, shadow) flipping to MONDAY; the uplink has a sodium rake, a cool rim, patched ports and hanging cables, seen from the left. (3) The door shot pushes closer (both aspects). (4) F1 opens on the star arcs and tilts down.
- Open for r2: ask sh-b to move the 'network' tile flip from "world" end + 0.8 s to + 1.1 s (S8b now cuts at + 0.72, so OFFLINE shows for only 0.08 s); the 9:16 Depth items (S2 macro, F4 background); the darkroom print polish for A's payoff; S4's resting tongs.

## Commands
- Bridge frames: `npx tsx render/frames.ts --video sixteen-3d --at 180.5,183.9,186.2,188.2,189.6,191.8,194.6,197.7,199.8,201.6 --out <scratch>/sh-e/bN --sheet` (+ `--w 1080 --h 1920`).
- Final frames: `--at 203.5,204.5,206,208.5,211,213,216.6,218.4,220.6,222.6`.
- Fit QA: `npx tsx render/qa-fit.ts --video sixteen-3d --from 178 --to 223.5` (+ `--w 1080 --h 1920`).
- Commit with the copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>`; EDIT.md: start "## E · BR + FINAL (builder E)", end "\n## ". Push: `git push origin main`.
