# No. 13 "First Try": live progress

Part of the overnight pipeline ([PIPELINE.md](PIPELINE.md)); the user added it on 2026-10-02 at 22:40. The playbook is in [../13-handoff.md](../13-handoff.md).

## Facts

| | |
|---|---|
| Take | `songs/13-first-try/audio/take1.m4a` (3:00 file; the song ends about 2:46) |
| Score | `src/videos/first-try/score.ts`, catalog id `first-try` |
| Book | `docs/book/13-first-try.md`; Ch. 10 "A Cursed Problem" |
| Voices | THE NARRATOR: `lead`; the gang (count-in, story shouts, the a cappella line): `choir`; the "(First try!)" echo: backing |

## Checklist

- [x] Take saved (c124c04), stamps read
- [x] Score matched to the take's stamps: 165.4 BPM by onset autocorrelation (the Style asked 172; the choruses sit exactly 32 bars apart), bar grid on the chorus downbeats (LEAD_IN 0.83)
- [ ] **Aligned** — blocked on the aligner environment (PIPELINE.md, "For the user"). Then: `python3 tools/align/analyze.py --song first-try --audio songs/13-first-try/audio/take1.wav --asr-prompt --bpm 165.4` (convert the m4a to wav first, as for the others), QA, publish
- [ ] Book brief and Ch. 10 read; `docs/storyboard-13.md`. Check the verse-3 line "Twenty twenty-six: AIs on a test, sealed up tight" against the brief (the book's own precedent is the 2024 container escape)
- [ ] Scaffold, builders, reviews, seams, release r1, phone cuts

## Next step

Book brief and Ch. 10, then the storyboard. Alignment waits for the environment.
