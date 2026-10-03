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

| builder | sections | shared heroes | status (2026-10-03 00:00, paused at the usage limit) |
|---|---|---|---|
| sh-a | intro, outro | sh-hall.ts (+ sh-hall-tripod.ts), sh-trails.ts | heroes landed (e099f02 … 59da931; ghosts rebuilt as continuous smears). Intro first full pass (13 shots, ~3 after two look-dev rounds); outro built (12 shots incl. E's darkroom payoff and the end card), smoke-tested only. Note `10-notes/sh-a.md` (9169e55) |
| sh-b | v1, pre1 | sh-log.ts (+ font, printer, panel) | log pass 2 landed (01a047d, f942320) with E's canonical retimings. v1 and pre1 fully blocked, round 2 in both aspects; S1/S3/S5/P1/P3 below 4; EDIT shot table and qa-fit to do. Note `10-notes/sh-b.md` (e33459a) |
| sh-c | ch1, ch2 | sh-chorus.ts (AlarmBell, sableGlyphs, CriticalLine), ChorusWorld (sections/ch1-world.ts, shared with E) | ch1 3 rounds (S1, S2, S5 ≈4; S3, S6, S9 weak); ch2 blocked in 9 shots, no portrait pass yet. Note `10-notes/sh-c.md` (25a815d). Open: A's rail streams should stop at block ends; C's green log-voice tag is approved |
| sh-d | v2, pre2 | sh-caption.ts (the house caption) | v2 and pre2 built end to end; qa-fit passes both aspects; pre2 map shots, the chains, the woodcut god's face and lyrics over bright paper below 4. Note `10-notes/sh-d.md` (efcdfc3) |
| sh-e | br, final | sh-darkroom.ts | bridge (9 shots) and final (9 shots, on ChorusWorld 'final') built; hall shots ~3, darkroom/proofs/calendar/panel 4 on Style. Note `10-notes/sh-e.md` (43c2fea) |

## Next step

**Paused at the usage limit (2026-10-03 00:00; reset 03:20 PDT).** On resume, SendMessage each builder "RESUME: continue from your note; the window reset". Tell C: A fixed the rail streams so they stop at block ends (76fa264), and C's green log-voice tag is fine. A's two short stints after the first wrap fixed the intro's lens, banner and plate (2845cb3) and the I7 ghost hand (74ff196); A's ghost volume margin is now 0.22 m (B's ghosts inherit it). Then first director notes on each section at full size.
