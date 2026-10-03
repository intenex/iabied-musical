# No. 12 "The World Doesn't End When You Die": live progress

Part of the overnight pipeline ([PIPELINE.md](PIPELINE.md)). The playbook is in [../13-handoff.md](../13-handoff.md).

## Facts

| | |
|---|---|
| Take | `songs/12-the-world-doesnt-end-when-you-die/audio/take1.m4a` (5:03 file; the song ends about 4:36, then the piano fades) |
| Score | `src/videos/the-world-doesnt-end-when-you-die/score.ts`, catalog id `the-world-doesnt-end-when-you-die` |
| Book | `docs/book/12-the-world-doesnt-end-when-you-die.md`; Ch. 9 "Ascension" (+ the Coda) |
| Voices | HER: `lead` (spoken first line: `spoken`); HIM (verse 2): `duet`; BOTH and the choir echoes: `choir` |

## Checklist

- [x] Take saved, stamps read
- [x] Score matched to the take's stamps: 68.0 BPM (onset autocorrelation, as the Style asks), bar grid on the chorus kick (LEAD_IN 2.0). The echo lines that carry the story ("Machines doubling every day", "Then doubling every hour") are `choir`, not optional backing
- [ ] **Aligned** — blocked on the aligner environment (PIPELINE.md, "For the user"). Then: `python3 tools/align/analyze.py --song the-world-doesnt-end-when-you-die --audio songs/12-the-world-doesnt-end-when-you-die/audio/take1.wav --asr-prompt --bpm 68`, QA (v1's and v3's first lines have 10 s default stamps), publish
- [ ] Book brief and Ch. 9 read; `docs/storyboard-12.md`
- [ ] Scaffold, builders, reviews, seams, release r1, phone cuts

## Next step

Book brief and Ch. 9, then the storyboard (on stamp times). Alignment waits for the environment.
