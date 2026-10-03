# ft-c · builder C · v2 (the probes) — resume note

**Status (2026-10-03, wrapped up for the usage limit):** first pass + round 1 committed (138c4f8, 44ddda6); tsc clean for my files. All eight shots build and render in both aspects; fit QA clean (56.4–82.2, both aspects). Review rounds 2–3 still to do (see Next).

## What's built
- `sections/v2.ts` — the section: shots S1–S8 chosen by frame time (`shotAt`), named tweakables at the top, `rowCam` / `endCam` / `spaceShot`, `poseViking` / `poseEnd`.
- `v2-time.ts` (word times by line text), `v2-cam.ts` (page framing), `v2-art.ts` (card faces, typewriter ink, sketches renderer, slips, LOST art), `v2-card.ts` (`ProbeCard`: the hinged card, its flip, stamps, `buildStampTool`), `v2-patch.ts` (embroidery program: twill, satin, tatami, radial letters, merrowed edge; the four generic designs), `v2-sketch.ts` (the pen sketches per probe, keyed to words), `v2-cord.ts` (Viking's twine, tags, paper antenna), `v2-meter.ts` (the UNDERSTOOD meter), `v2-grown.ts` (the tangle, heroes/growth.ts), `v2-space.ts` (stars, Earth, the red line in space, the probe, the wrench's space env).
- Words: `copy.ts` › `V2` (C block). Facts: `SHARED.probes`.

## Next
0. **First (director asked, 2026-10-03 16:xx): `v2PageArt(ctx, o?)`** in a new `sections/v2-pages.ts`, like `a-pages.ts` › `aPageArt`: rebuild v2's page (FtPage + FtGap counters + the four cards) and return `page.art(t)` at the end of v2, so ch2's scan copies the real page (cards on the RIGHT). The cards are 3D `ProbeCard`s, not `page.paper`, so register an `page.artLayer(...)` per card that draws its BACK canvas (after the flip: `card` back art + sketches drawn to t + its stamps: price, UNDERSTOOD, LOST) at the card's page rect on the right (x 0.18…13.38, row y ± CARD.h/2), plus layers for the Earth ink (already page ink), the slack twine + LINE HOME tag, the meter (a small flat drawing), the 0.000% stamp and slip (already page stamp/paper). Leave the tangle out (or a faint blue wash). Tell main the API when landed.
1. Round 2 review at full size, both aspects: S1 (wrench brightness/position vs lyrics), patch motifs (spacecraft shapes crude), tangle glow (more light, less stripes), S6 left half emptiness, Viking portrait framing.
2. EDIT.md › `## C · V2 (builder C)` block: shot table, recipes, commands.
3. Rounds 3+: score every rubric row per shot and aspect (incl. Style, Lyrics, Clarity) to 4+; final report to main.

## Commands
- Frames: `npx tsx render/frames.ts --video try-3d --at 56.8,58.3,60.2,61.8,63.5,65.2,67.3,68.8,70.2,71.8,73.3,74.7,76.2,77.4,78.5,80.0,81.5 --out <dir> --sheet` (add `--w 1080 --h 1920`)
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 56.4 --to 82.2` (and `--w 1080 --h 1920`)
- Commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== C · V2 (builder C)" "\n// =+ D · " src/cinema/songs/try/sections/v2*.ts`
