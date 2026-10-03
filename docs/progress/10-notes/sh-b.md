# sh-b (builder B) · No. 10 v1 + pre1 + THE LOG · notes

Last updated after round 3 (post-reset). Everything below is committed and pushed (HEAD 345100f or later); `npx tsc --noEmit -p .` is clean.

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

## Round 3 (after the reset): done
- v1: S1 reframed across the window (three ghosts and the door, shorter smear); S2a the printer alone on its stand; S3 low in the main aisle, banks out near to far; S5 a persistent web of arcs, GPU to GPU; S6 tracks the sum block; paper albedo 0.8.
- pre1: the gold-tinted task cluster in P1; the haze glow only seen from above (P2); P3 a push down the main aisle with whole-spiral curls into P4; portrait framings for S1 and P2.
- qa-fit is clean over 45.7–81.8 in both aspects. The EDIT.md block B shot table and recipes are committed (f472a14).

## Rubric state (self, after round 3, full size, both aspects)
Rows: Form / Light / Depth / Camera / Type / Sync / Idea / Lyrics / Clarity / Style.

| shot | scores | note |
|---|---|---|
| S1 ghosts | 4/4/4/4/–/4/4/4/4/4 | |
| S2a printer | 4/4/4/4/–/4/4/4/4/4 | |
| S2b tile | 4/4/4/4/4/4/4/4/4/4 | |
| S3 banks | 4/4/4/4/–/4/4/4/4/4 | |
| S4 macro | 4/4/4/4/4/4/4/4/4/4 | tracks along the rail |
| S5 web | 4/4/4/4/4/4/4/4/4/4 | |
| S6 sum | 4/4/4/4/5/4/5/4/5/5 | |
| P1 cluster | 4/4/4/4/4/4/4/4/4/4 | |
| P2 split | 4/4/4/4/4/4/5/4/5/4 | |
| P2b printout | 4/4/4/3/5/4/4/4/4/5 | |
| P3 curls | 4/4/4/4/4/4/4/4/4/4 | |
| P4 rise | 4/4/4/4/–/4/4/4/4/4 | |

## After round 3
- S4 tracks along the rail and pushes in (Camera row now 4). S5 has a 0.22 shutter for its first 0.45 s (the whip out of the rack). Motion strips checked: the S5 pull back (58.84–60.1) and the P2 wake on "free" (72.0–72.9).

## Director review (approved) and the last fixes before the r1 freeze
- S1: the engineers are long-exposure smears (2.2 s smear, opacity 0.24, never still before they go, walk bands as A's outro); the 9:16 framing is tight so the window fills the frame (6ce8f07).
- P2b: I tried tracking the lens with the head across the split line, but it blurred the print mid-pan; not committed. The static framing stays.

## Next, if time allows
- P2b: a slower camera move that keeps the print sharp (pan only after the line is printed, then push in).
- THE LOG polish: the fan-fold stack's top page; the ribbon re-ink cycle; the window's tint at a raking angle.
- Refresh after other builders' hall/trail changes.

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
