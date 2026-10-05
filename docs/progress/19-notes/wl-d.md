# No. 19 · wl-d (bridge + prayer; the museum labels, the borders): working note

Brief: `docs/progress/19-where-theres-life-briefs.md` › Every builder and wl-d. Scratch: `<scratchpad>/wl-d/`. Port 5254 for snapshot runs.

## Done
- `heroes/wl-label.ts` (88375629): museum labels + the title board. API in the header and summarised to the director.
- `heroes/wl-border.ts` (2ce55842): the borders as stitch plans in wl-a's schema (bars, generic beasts, specials dogLion / dead / sheep, callbacks ice / nest / wire / reactor / ladder / chip, the gilt dawn thread), plus a Canvas2D stand-in `drawPlan`.
- `sections/d-time.ts`: word times for the bridge and prayer by text; the key change's hit is the first band onset after the spoken "nothing." (239.26 in this take, not 239.0).
- copy.ts › D block: `LABEL_KIT` (object lines, the title board's foot line).

## Plan
- **Bridge (Panel 7):** speak up, write and vote (done on "done") → AND THEN THEY LIVE WELL in gold on "well!" → vignettes whipped on the beat (bathe, read, tennis flipbook, teach, sing) → the pub table and the dart on "darts" → the pull back (HERE IT FINDS THEM DOING HUMAN THINGS) → the sheep in the dark in the lower border, then the Panel 7 label held into the prayer's first second.
- **Prayer:** the sampler on the south wall (x 37.5, z 11, facing north) between the windows. Lines 1–3 are cross-stitched as sung. On "Fade away" line 4 goes in; on "forgotten" the needle races through the rest while the days sweep past (sun patches through the east window, the colours bleach, dust on the glass). On "happily ever after" the camera tilts down to the house with the family; then the label. Then a snap to E's frame for the needle macro: `pierce` on "not", `pull` on "nothing." and taut on the hit (239.26).

## Waiting on
- wl-a: wl-stitch and wl-light commits (they're in the tree but uncommitted). Requested: a `StitchWork.fade(k)` for the sampler; wlLit for labels.
- wl-b: props (ballot box, pillar box, tub, net, dartboard, table) are fourth in B's queue.

## Commands
- `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- frames: `npx tsx render/frames.ts --video life-3d --at <t> --out <scratch>/wl-d/rN` (add `--w 1080 --h 1920`)
- commit copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/life/copy.ts "// ============================================================== D · BRIDGE + PRAYER (builder D)" "\n// =+ E · " <files>`
