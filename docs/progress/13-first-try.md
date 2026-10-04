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
- [x] Builders (five), director reviews in both aspects, seams, **released r1** 2026-10-03 22:35, phone cuts sent

## Next step

**Released (r1)** 2026-10-03 22:35 from the worktree at 7d97a15: HLS at `iabied-films.pages.dev/first-try/r1` (both playlists 200), 720p fallbacks, catalog `film` entry (f207c01), Vercel production (bundle main-0rT822Px.js); verified playing live (180.0 s from r1). Phone cuts sent (21.6 MB each, highlight from 35.7). Open for r2: `src/cinema/songs/try/EDIT.md` › Open for r2.

**2026-10-03 22:25 (main director):** all five builders done (ft-c: v2PageArt, the choruses scan the real pages, v2 round 2; ft-d: v3 to 4+; ft-e: br + final to 4+). Director review in both aspects (55 frames each) and seams (16 frames around 8 cuts) signed off; small items to EDIT.md › Open for r2. **r1 rendering** from the worktree at 7d97a15 (scratchpad `release-try.sh`; Node 22). Then wrangler, catalog, Vercel, verify, phone cuts (highlight 35.7).

**Resumed 2026-10-03 21:15 (main director, at the user's request):** ft-c, ft-d, ft-e relaunched fresh from their notes (the earlier agents ended with the previous process). ft-c also owns the choruses' S1 scan swap (ch1 → `aPageArt(ctx, 'pre')`, ch2 → `v2PageArt(ctx)`); ft-e owns the 0/50/100 gauge overflow. Weekly 83% at resume: builds first, then the director review; release may wait for the weekly reset (2026-10-05 03:00).

**Paused 2026-10-03 16:45 at the usage limit (window reset 19:00 PDT; weekly reset 2026-10-05 03:00).**
- ft-a **done** (intro, v1, pre; page-art API; 4+ both aspects; note `13-notes/ft-a.md`). ft-b **done** (ch1, ch2, kit).
- ft-c (v2) wrapped after round 1: all shots render; next (note): `v2PageArt(ctx, o?)` for ch2's scan (cards on the right), round 2 (wrench, patches, tangle, S6's empty left, Viking 9:16), EDIT.md › C, rubric.
- ft-d (v3) wrapped after ~4 rounds 16:9 / 2 in 9:16: next (note): S6 slip under the lyric, S4a glow, 9:16 pass, motion strips, report.
- ft-e (br + final) wrapped, all built: next (note): round-3 checks, poster TRY bigger, alchemist's face, woodcut lines less regular, counter blow-out; **plus** qa-fit's 0/50/100 overflow is E's reactor gauge (`br-art.ts:249`, fitText id `<id>/num`).
- **On resume:** SendMessage ft-c, ft-d, ft-e "RESUME: continue from your note; the window reset" (+ the overflow to ft-e). Director: swap ch1/ch2's S1 stand-in to `aPageArt(ctx, 'pre')` (and ch2 to `v2PageArt` when C lands it), then the director review, seams, release r1.

**2026-10-03 15:25 (main director):** ft-b done (both choruses and the kit; note `13-notes/ft-b.md`). ft-c (v2), ft-d (v3) and ft-e (br + final) launched; ft-a resumed for polish and to expose the page's art for B's scan and E's final (landed aba93fc: `page.art(t, o?)` / `artTexture`, and `aPageArt(ctx, 'v1'|'pre')` in `sections/a-pages.ts`; relayed to ft-e. **Still to do:** ch1/ch2's S1 scan still uses the `notebookArt` stand-in; ft-b is finished, so swap it to `aPageArt(ctx, 'pre')` during the director's polish pass or a short ft-b resume). Then reviews, seams, release r1, phone cuts.

**2026-10-03 14:05:** ft-a and ft-b launched (briefs as written; this session's scratchpad). ft-c, ft-d, ft-e launch as No. 12's builders finish.

Launch ft-a … ft-e from the briefs file when capacity and the weekly limit allow (after No. 12's builders are well along). Then reviews, seams, release r1, phone cuts.
