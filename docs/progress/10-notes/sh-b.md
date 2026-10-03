# sh-b (builder B) · No. 10 v1 + pre1 + THE LOG · notes

Last updated at the WRAP UP before the 03:20 PDT usage reset. Everything below is committed and pushed (HEAD 345100f or later); `npx tsc --noEmit -p .` is clean.

## Done
- **THE LOG** `src/cinema/heroes/sh-log.ts` (API in the file header and in EDIT.md › B), plus:
  - `sh-log-font.ts`: the 9-pin font and the banner page
  - `sh-log-printer.ts`: the printer's body (shell, platen and knob, finned head on chrome rods, ribbon, sloped smoked window, bail and rollers, pull tractors, lamps, legends, badge)
  - `sh-log-panel.ts`: the annunciator panel, 5 × 3 legend windows (shader-lit frosted acrylic), a two-cell INTERPRETED readout, TEST/ACK/RESET
  - The paper is a shader: a tape of strike times drawn dot by dot (bars, tractor holes, perforations, ribbon ink). It has an auto tear-off (idle 1.1 s → newest lines lift 12 lines).
  - Canonical log: LOG.before (prehistory) and a form feed; the intro's spoken lines (banner A STORY.); SHARED.log by night hour, with E's word cues (ANSWERS CORRECT on br "right"; THEOREM (MINOR) at final "smart" − 0.45; RIEMANN: NOT SOLVED on "won't"); the outro's spoken lines.
  - Canonical panel: ripple at "Begin."; STAFF ON SITE 3 → 0 on v1 "lab"/"on"/"tonight"; CAPABILITY on ch1 "smart"; E's tiles (NETWORK: CONNECTED 0.8 s after br "world" ends, RIEMANN: NOT SOLVED, the morning report on "Just", release warm-up); PREPARE FOR RELEASE on the outro "release". **All of E's requested retimings are in.**
- **v1** `sections/v1.ts` (+ v1-time, v1-world, v1-trails, v1-hud). Shots:
  - S1: ghosts leaving the control room, seen through the glass
  - S2a: the printer types ALARMS RUNG: 0
  - S2b: the STAFF ON SITE tile
  - S3: banks off, one per eighth note from "Set" to "light" (crane)
  - S4: the rail macro (server bezel, hero LED, 100 Hz dashes, tags)
  - S5: the pull back with the nerves
  - S6: the sum on the printer (adding-machine tape, column-aligned) and the THOUGHTS TONIGHT counter (ledger strip)
- **pre1** `sections/pre1.ts` (+ pre1-trails, pre1-haze). Shots:
  - P1: the gold task cluster from behind the tripod, with light-painted maths
  - P2: the reverse angle from the far corner, the gold cluster glowing in the haze small by the glass, the wake on "free" sweeping at the lens; tags and the ledger sum
  - P2b: the printout of the split (cued)
  - P3: the curls and the caption
  - P4: the rise to the skylight and the star arcs
- Captions and tags use the house kit `heroes/sh-caption.ts` (through v1-hud.ts `caption()`/`tag()`). `ledger()` (the green-bar strip) is mine.

## Rubric state (self, after round 2; not yet 4+ everywhere)
Rows: Form / Light / Depth / Camera / Type / Sync / Idea / Lyrics / Clarity / Style.

| shot | scores | note |
|---|---|---|
| v1 S6 sum | 4 / 3 / 4 / 3 / 4 / 4 / 4 / 4 / 4 / **4** | the strongest shot: a real printout |
| v1 S4 macro | 3 / 4 / 4 / 3 / 4 / 4 / 4 / 4 / 4 / 3 | |
| v1 S2b tile | 4 / 4 / 3 / 3 / 4 / 4 / 4 / 4 / 4 / 4 | |
| v1 S1 ghosts | 3 / 3 / 3 / 3 / – / 4 / 3 / 4 / 3 / 3 | A rebuilt the ghosts (59da931); re-check |
| v1 S3 banks | 3 / 3 / 3 / 3 / – / 4 / 3 / 4 / 3 / 3 | |
| v1 S5 nerves | 3 / 3 / 3 / 3 / – / 4 / 3 / 4 / 4 / 3 | the arcs still read as scratches |
| pre1 P2 | 3 / 4 / 3 / 3 / 3 / 4 / 4 / 4 / 4 / 3 | now reads: small gold cluster vs vast field, the wake at the lens |
| pre1 P1, P3, P4 | about 3 | |

## Next, in order
1. Re-render v1 + pre1 in both aspects after A's ghost/tripod rebuild (59da931) and C/E/A's latest. Check S1 portrait (the new framing) and S6/P2b portrait (wider, centre column 21/24).
2. P1: make the gold cluster read harder. Maybe a lower, wider angle with the haze glow; the tripod is now a mahogany field camera, so keep it in frame as the anchor.
3. S5: rebuild the nerves as fewer, brighter, thicker arcs with heads, settling on a clear wide image by "minds". S3: richer crane, banks clunking off with a visible flicker.
4. P3: the curls are still busy; fewer, more elegant spirals; maybe a lower camera among the racks.
5. S6: consider an in-world mechanical counter (a Veeder-Root totaliser on the printer stand) in place of the HUD ledger.
6. THE LOG polish: paper lighting (warmer, a key from the troffer), ribbon re-ink cycle, the fan-fold stack's top page; and the panel up close. The window's tint needs a check at a raking angle.
7. EDIT.md B block: a shot table for v1/pre1 (times, files, copy keys, constants) and recipes. Then `qa-fit` in both aspects; three full review rounds against docs/img/bar and ref/styles.

## Resume (commands)
```
S=<scratchpad>/sh-b
npx tsx render/frames.ts --video sixteen-3d --at 47,48.6,50.2,52,53.7,55.5,57.2,59.2,60.5,62.2,63.5,65,66.5 --out $S/r3 --sheet
npx tsx render/frames.ts --video sixteen-3d --at 47,48.6,50.2,52,53.7,55.5,57.2,59.2,60.5,62.2,63.5,65,66.5 --w 1080 --h 1920 --out $S/r3p --sheet
npx tsx render/frames.ts --video sixteen-3d --at 68.1,69.5,70.3,72,73.8,75.1,76.4,77.2,79,81 --out $S/p3 --sheet
npx tsx render/frames.ts --video sixteen-3d --at 68.1,69.5,70.3,72,73.8,75.1,76.4,77.2,79,81 --w 1080 --h 1920 --out $S/p3p --sheet
npx tsx render/qa-fit.ts --video sixteen-3d --from 45.7 --to 81.8
npx tsx render/qa-fit.ts --video sixteen-3d --from 45.7 --to 81.8 --w 1080 --h 1920
```
Commit copy.ts with `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== B · V1 + PRE1 (builder B)" "\n// =+ C · " <files>`. EDIT.md uses start "## B · V1 + PRE1 (builder B)" and end "\n## ".

## Open asks
- None blocking. The director knows the caption kit is in use. A's ghost rebuild needs a visual re-check in S1.
