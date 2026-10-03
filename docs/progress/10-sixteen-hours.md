# No. 10 "Sixteen Hours": live progress

Part of the overnight pipeline ([PIPELINE.md](PIPELINE.md)). The playbook is in [../13-handoff.md](../13-handoff.md).

## Facts

| | |
|---|---|
| Take | `songs/10-sixteen-hours/audio/take1.m4a` (4:34; 99.9 BPM synthwave) |
| Score | `src/videos/sixteen-hours/score.ts`, catalog id `sixteen-hours` |
| Book | `docs/book/10-sixteen-hours.md`; Ch. 7 "Realization" |
| Voices | SABLE (the AI, solo female): `lead`. THE LOG (robotic announcer, spoken intro and outro): `spoken` |

## Checklist

- [x] Take saved, stamps read (5e1bc30)
- [x] Score matched to the take. Two stamp fixes: v2 line 1 is at 119.4 and ch2 line 1 at 159.3 (see the score header)
- [~] Aligned, first pass: every section anchored, 374/382 words from audio. **QA still to do.** Zoom the sync sheet on the 8 interpolated words, anchor them in `anchors.json` if needed, re-run, `check-timing`, then publish to `public/`:
  - "Sixteen" at the start of ch1 (82.3) and ch2 (159.15);
  - "could" in ch1 and the final;
  - "a little smart" in ch1 (97–99.6);
  - "Tomorrow" (br, 179.16)
- [ ] Book brief and Ch. 7 read; `docs/storyboard-10.md`
- [ ] Scaffold, builders, reviews, seams, release r1, phone cuts

## Next step

Alignment QA (above), then publish the timing and audio, then the storyboard.
