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
- [x] Aligned and QA'd: **424/424 words from audio** (3 lines anchored in `anchors.json` from the stem's band energies, checked against Whisper). `check-timing` ok. Published to `public/timing/first-try.json` and `public/audio/first-try.m4a`
  - Re-aligned 2026-10-03 04:40: the take sings the chorus tag "Nobody gets a second try!" three times at the end of ch1 (48.5, 52.1, 55.3) and twice in the final (163.7, 170.3), but the stamps list it once per chorus. Unprompted Whisper on the vocal stem hears every repeat; the score now has them (`chorus(id, t, tags)`), and v2 starts at 56.6 ("Once", not the stamp's 50.35). 7 lines anchored now (the new tags, "Once a", and the final tag's "try", which forced alignment had put inside the scat). The scat after the final tag ("da da da") isn't lyric words and isn't shown
- [x] Storyboard (5c5047e): one red line sorts the song (BEFORE | AFTER on an engineer's notebook page; the TRIES counters), photocopied into a punk zine in the choruses; patches and failure cards, letterpress, an odometer, a woodcut alchemist, a constructivist break. The 2026 verse-3 lines are the real event No. 04 tells (lyrics.md › Facts added, with sources)
- [x] Scaffold (769e0dc): video `try-3d`, palette `FT`, looks `VOICES`/`SPACE`/`CHORUS`, copy.ts SHARED (the gap, the counters, the header, the copier, the four probes' checked facts, the overflow numbers, the rules, the poster, end card), EDIT.md
- [x] Builder briefs: [13-first-try-briefs.md](13-first-try-briefs.md) (ft-a … ft-e)
- [ ] Builders, reviews, seams, release r1, phone cuts

## Open before the builders start

- **The beat grid is warped in two places** (the word times are right; only `clock.beat`/bar pulses are off there). Bars 77–81 (112.3–119.6 s, v3: two 2.16 s bars, then three 0.96 s) and the final from bar 99 (144.2 s: a 4.36 s bar, then 0.73 s bars; from 167 s on, 1.05 s bars to the end). The ch1 tag warp (bars 33–36) is fixed: the tags sit where they're sung. Find which score positions pull the grid in each region (as in No. 12's v3 and this ch1: a line placed at its stamp, not where it's sung) and re-align. The scan: `python3` over `scoreBeatTimes`, flag bars more than 25% off the median.

## Next step

Launch ft-a … ft-e from the briefs file when capacity and the weekly limit allow (after No. 12's builders are well along). Then reviews, seams, release r1, phone cuts.
