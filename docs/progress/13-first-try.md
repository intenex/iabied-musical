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
  - Beat grid fixed 2026-10-03 12:45 (word times unchanged, max difference 0; no bar more than 25% off the median now). Three score lines pulled the grid: v3's "Twenty twenty-six" at its stamp over 8 beats (now where it's sung, 117.02, over 9), the final's first line at its stamp 146.89 (sung 149.54), and the final's held "First … try!" over 2 beats (now 6). The first final tag's four grid-placed words are pinned in `anchors.json` at their old times (the new grid would have moved them 0.55 s late; Whisper agrees with the old)
- [x] Storyboard (5c5047e): one red line sorts the song (BEFORE | AFTER on an engineer's notebook page; the TRIES counters), photocopied into a punk zine in the choruses; patches and failure cards, letterpress, an odometer, a woodcut alchemist, a constructivist break. The 2026 verse-3 lines are the real event No. 04 tells (lyrics.md › Facts added, with sources)
- [x] Scaffold (769e0dc): video `try-3d`, palette `FT`, looks `VOICES`/`SPACE`/`CHORUS`, copy.ts SHARED (the gap, the counters, the header, the copier, the four probes' checked facts, the overflow numbers, the rules, the poster, end card), EDIT.md
- [x] Builder briefs: [13-first-try-briefs.md](13-first-try-briefs.md) (ft-a … ft-e)
- [ ] Builders, reviews, seams, release r1, phone cuts

## Next step

**2026-10-03 15:25 (main director):** ft-b done (both choruses and the kit; note `13-notes/ft-b.md`). ft-c (v2), ft-d (v3) and ft-e (br + final) launched; ft-a resumed for polish and to expose the page's art for B's scan and E's final (landed aba93fc: `page.art(t, o?)` / `artTexture`, and `aPageArt(ctx, 'v1'|'pre')` in `sections/a-pages.ts`; relayed to ft-e. **Still to do:** ch1/ch2's S1 scan still uses the `notebookArt` stand-in; ft-b is finished, so swap it to `aPageArt(ctx, 'pre')` during the director's polish pass or a short ft-b resume). Then reviews, seams, release r1, phone cuts.

**2026-10-03 14:05:** ft-a and ft-b launched (briefs as written; this session's scratchpad). ft-c, ft-d, ft-e launch as No. 12's builders finish.

Launch ft-a … ft-e from the briefs file when capacity and the weekly limit allow (after No. 12's builders are well along). Then reviews, seams, release r1, phone cuts.
