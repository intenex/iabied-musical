# No. 19 "Where There's Life" (the finale): live progress

The user sent the take on 2026-10-04 ≈22:00 PDT: "here's the final song 19 to complete after you finish 17 and 18." A prep agent (`prep-19`) does the score, alignment, storyboard, scaffold and briefs alongside No. 17's builder rounds and No. 18's prep; No. 19's builders (wl-a … wl-e) launch after Nos. 17 and 18 ship. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/19-where-theres-life/audio/take1.m4a` (4:51.6, Suno's file with 76 line stamps: `songs/19-…/work/stamps.srt`, gitignored, extracted with `ffmpeg -i take1.m4a -map 0:s:0 -f srt work/stamps.srt`). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav`. Vocal stem (htdemucs, cached): `songs/19-…/work/stems/37268399d82a318a/vocals.wav` |
| Tempo | (measuring) multi-lag onset autocorrelation on the HPSS percussive part, 30 s windows every 10 s: ≈70.95 BPM from ≈30 s to ≈150 s, ≈71.78 from ≈155 s to ≈230 s (chorus 2 and the double-time bridge), ≈71.6 in the final chorus; the opening piano (0–≈30 s) and the a cappella prayer (≈218–242 s) have no steady pulse. The Style asked 74 |
| Score | `src/videos/where-theres-life/score.ts`, catalog id `where-theres-life` (to write) |
| Book | `docs/book/19-where-theres-life.md`; Ch. 14 (all: `ref/book/chapters/14-where-theres-life-theres-hope.md`), Closing Words (`15-closing-words.md`), the end of the Intro, Ch. 13's opening WWII parable, the Ch. 14 endnotes in `99-notes.md` (all read) |
| Lyrics | `songs/19-where-theres-life/lyrics.md` (the take's differences go in its Revision notes) |
| Voices | THE NARRATOR (female, soft; spoken over a held choir chord before the final chorus; whispered "And win." in the outro), THE SKEPTIC (male baritone), the duet (both, on the choruses), the Choir ("You're not alone!", "Live well!", the a cappella prayer) |
| Medium | **Embroidery at dawn** (picked 2026-10-05, sent to the director): one long embroidered chronicle in the Bayeux idiom (wool and gold on linen), hanging along a civic hall whose tall east windows let the real dawn in; the last panel still on its frame |

## Checklist

- [x] Take saved (with its stamps) (80ac80bf)
- [ ] Score from the stamps
- [ ] Aligned (anchors, check-timing, sync-sheet QA), published `public/timing/where-theres-life.json` and `public/audio/where-theres-life.m4a`
- [ ] Book brief and chapters read; `docs/storyboard-19.md`
- [ ] Scaffold `src/cinema/songs/life/` (video `life-3d`), registered in `src/videos/index.ts`
- [ ] Builder briefs `docs/progress/19-where-theres-life-briefs.md` (wl-a … wl-e, ports 5251–5255; director 5250)
- [ ] PIPELINE.md row and log line; 13-handoff.md status row
- [ ] Builders (after Nos. 17 and 18 ship)

## Next step

**prep-19:** write the score `src/videos/where-theres-life/score.ts` from the stamps (section starts on the aligned downbeats where the beat runs, on the phrase starts in the rubato piano opening and the a cappella prayer), then align: `~/.venvs/iabied-align/bin/python tools/align/analyze.py --song where-theres-life --audio songs/19-where-theres-life/audio/take1.wav --asr-prompt --bpm <BPM>`. If this session ends, redo the prep from this file on No. 17's model (`docs/progress/17-ladder-in-the-dark.md`).
