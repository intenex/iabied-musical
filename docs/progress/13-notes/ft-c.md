# ft-c · builder C · v2 (the probes) — resume note

**Status (2026-10-03, session 2):** done for this pass. v2PageArt landed (7a57440); the chorus scans use the real pages (30d54f2: ch1 = A's PRE page, ch2 = v2's page, 56 px/cm, 30:38 sheets, the zine marker placed per page); round 2 fixes (d3fd6d8); EDIT.md › C · V2 block (cb2d893). Fit QA clean for 35.6–56.6, 82.1–97 and 56.4–82.2 in both aspects; tsc clean. Self-scored 4 on every rubric row in both aspects. Final review frames: scratchpad `ft-c/final` and `ft-c/finalp`.

## What's built
- `sections/v2.ts` — the section: shots S1–S8 chosen by frame time (`shotAt`), named tweakables at the top, `rowCam` / `endCam` / `spaceShot`, `poseViking` / `poseEnd`.
- `v2-time.ts` (word times by line text), `v2-cam.ts` (page framing), `v2-art.ts` (card faces, typewriter ink, sketches renderer, slips, LOST art), `v2-card.ts` (`ProbeCard`: the hinged card, its flip, stamps, `buildStampTool`), `v2-patch.ts` (embroidery program: twill, satin, tatami, radial letters, merrowed edge; the four generic designs), `v2-sketch.ts` (the pen sketches per probe, keyed to words), `v2-cord.ts` (Viking's twine, tags, paper antenna), `v2-meter.ts` (the UNDERSTOOD meter), `v2-grown.ts` (the tangle, heroes/growth.ts), `v2-space.ts` (stars, Earth, the red line in space, the probe, the wrench's space env).
- Words: `copy.ts` › `V2` (C block). Facts: `SHARED.probes`.

## Next (polish if time allows)
- The tangle could glow a more saturated blue (v2-grown.ts `uCher`, `uEmit`, the point light; v2.ts `TANGLE_DIM`, `TANGLE_BLOOM`).
- The typed reports on the cards come out faint in ch2's zine copy (the xerox drops thin grey type; the stamps, prices and sketches read). Options: darker type in `cardBack`, or a higher `PAGE_PX`.
- Kit (not mine): at each line change the outgoing lyric line briefly overlaps the incoming one at the same place.

## Commands (Node 20+: `export PATH=~/.nvm/versions/node/v22.23.0/bin:$PATH`; node 16 breaks tsc and playwright)
- Frames: `npx tsx render/frames.ts --video try-3d --at 56.8,58.3,60.2,61.8,63.5,65.2,67.3,68.8,70.2,71.8,73.3,74.7,76.2,77.4,78.5,80.0,81.5 --out <dir> --sheet` (add `--w 1080 --h 1920`)
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 56.4 --to 82.2` (and `--w 1080 --h 1920`)
- Commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== C · V2 (builder C)" "\n// =+ D · " src/cinema/songs/try/sections/v2*.ts`
