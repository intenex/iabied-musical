# ft-e resume note (No. 13, br + final), 2026-10-03 (resumed session, rounds 4 and 5)

## Done (all committed and pushed; round 4 in 80486b5, round 5 in 8536779)
- **br** (125.6–144.3): the trailer, printed as a white-line woodcut in space.
  - S1 probe, S2 gauge, S3 lock, S4 grown, S5 alchemist, S6 flood. Files: `br.ts`, `br-world.ts`, `br-wood.ts`, `br-art.ts`, `br-hud.ts`, `br-flood.ts`.
  - Round 4: the cuts are spaced by eye. Each cut has its own jog and weight, a stronger taper and a tremor, and the default `warp` is 0.38.
  - Round 4: the alchemist's face is lifted (`ALCH_FACE`), in a hood with a 90° opening. His beard now hangs forward over the robe (before, it was buried inside it), and the caption is narrowed so it no longer covers his head.
  - Round 5: the 9:16 alchemist is framed low, so the robe clears the read-along. The flood is framed inside the page in 9:16 (`CAM.l/p`).
- **final** (144.3–180): P poster, F1 scan, F2 hook, F3 rewind, F4 crossing, F5 after, F6 NOBODY, F7 scat, F8 last stamp, END.
  - Round 4: TRY is bigger, and the loud-hailer is now printed: a paper cone, halftone shade, keyline and paper shout lines, in both `LAYOUT`s.
  - Round 4: the crossing's wide shows THE GAP and its post, and its words print light.
  - Round 4: the end card's left counter no longer blows out. `satinCounters` / `PAD_STEEL` in `final-set.ts` are also used by the flood. The old tweak never ran because `placeOn` re-parents the counters.
  - Round 4: the rewind's probe page is C's real `v2PageArt`. The stand-in and `FINAL.rewind.probes` are removed.
  - Round 5: the crossing's caption is on from just after the cut (`CROSS_CAP_IN`, about 4 s to read) and its text is tighter. The scat's counters are both whole in frame in both aspects (`F7_CAM`).
- END: the slips land about 172.9 and hold to 180, about 7 s.
- qa-fit for 125.6–180 is clean in both aspects. The director's "0/50/100" overflow was C's v2 meter, not the gauge.
- EDIT.md › E is current.

## Next (if there's more time)
1. br S1: BEFORE | AFTER at the top of the probe shot is clipped by the print margin.
2. F3 rewind: the read-along is dark ink over a mixed desk and paper. It reads, but it's the weakest lyric contrast in the final.
3. The F4 caption's fade-in could be a slap (scale pop) like the other slips.

## Commands
```
SP=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/ft-e
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH     # playwright needs node >= 20
npx tsx render/frames.ts --video try-3d --at 126.4,127.2,128.0,129.4,131.0,132.6,134.2,135.9,137.5,139.5,141.5,143.5 --out $SP/rN --sheet      # add --w 1080 --h 1920
npx tsx render/frames.ts --video try-3d --at 144.5,145.3,146.2,147.2,148.5,149.7,151.0,152.3,153.0,154.8,156.5,158.3,160.6,162.2,163.8,165.5,167.5,169.5,170.5,172.5,175.0,177.5,179.5 --out $SP/fN --sheet
npx tsx render/qa-fit.ts --video try-3d --from 125.6 --to 180      # and --w 1080 --h 1920
npx tsc --noEmit -p .
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/EDIT.md "## E · BR + FINAL (builder E)" "\n## "
git push origin main
```
