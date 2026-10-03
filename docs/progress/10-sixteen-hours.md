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
- [x] Aligned and QA'd. 382/382 words from audio: 374 by the models, 8 interpolated words and 1 misplaced line anchored in `anchors.json` (the three choruses sing over the same track, so cross-correlating the vocal stem places ch1 = ch2 - 76.85 s and final = ch2 + 43.29 s; each chorus word comes from its CTC twin; "Tomorrow" sits on the whispered T at 179.50). `check-timing` ok, 64/64 lines detected. Published to `public/timing/sixteen-hours.json` and `public/audio/sixteen-hours.m4a`
  - Note (2026-10-02 22:25): the base miniconda install (`~/miniconda3/bin`, the aligner's Python) was removed at 21:45, likely to free disk space (the disk is 97% full). The anchors were applied with the aligner's own `apply_anchors` (scratch script, arena-env Python, no downloads); a full re-run needs the environment back (librosa, demucs). Nos. 11 and 12 can't be aligned until it is
- [ ] Book brief and Ch. 7 read; `docs/storyboard-10.md`
- [ ] Scaffold, builders, reviews, seams, release r1, phone cuts

## Next step

Book brief and Ch. 7, then `docs/storyboard-10.md`.
