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
- [x] Book brief and Ch. 7 read; `docs/storyboard-10.md` (9791c33): one night in two pictures, a sixteen-hour long exposure of the GPU hall cut against Galvanic's green-bar log; the developer is the "last gradients"
- [x] Scaffold (5910883): video `sixteen-3d`, palette `SH`, looks (Sable in `film` light, the log in `ledger` ink), the night clock `night.ts`, copy.ts SHARED, EDIT.md
- [~] Builders launched 2026-10-02 ~23:10 (briefs: [10-sixteen-hours-briefs.md](10-sixteen-hours-briefs.md); notes in `10-notes/`)
- [ ] Reviews, seams, release r1, phone cuts

## Builders

| builder | sections | shared heroes | status |
|---|---|---|---|
| sh-a | intro, outro | sh-hall.ts, sh-trails.ts | briefed |
| sh-b | v1, pre1 | sh-log.ts | briefed |
| sh-c | ch1, ch2 | sh-chorus.ts (AlarmBell, sableGlyphs) | briefed |
| sh-d | v2, pre2 | none | briefed |
| sh-e | br, final | sh-darkroom.ts | briefed |

## Next step

Builders are working. Relay hero APIs as they land; first-pass notes on each builder's first frames; round-2 reviews; then seams and release.
