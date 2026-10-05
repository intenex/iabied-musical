# No. 18 "Shut It Down": live progress

The take landed on 2026-10-04 (evening) while No. 17's builders (ld-a … ld-e) were building. No. 18's prep (score, alignment, storyboard, scaffold, briefs) runs alongside them (agent prep-18); its builders (sd-a … sd-e) launch after No. 17 ships. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/18-shut-it-down/audio/take1.m4a` (3:16.0, Suno's file with line stamps: `songs/18-…/work/stamps.srt`, gitignored). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav` |
| Tempo | in progress |
| Score | `src/videos/shut-it-down/score.ts`, catalog id `shut-it-down` (draft) |
| Book | `docs/book/18-shut-it-down.md`; Ch. 13 (all), Ch. 14 (all), Ch. 13 endnotes 1–7 |
| Lyrics | `songs/18-shut-it-down/lyrics.md`; the take's differences go in its Revision notes |

## Checklist

- [x] Take saved (with its stamps) (51cbd8f2)
- [ ] Score from the stamps
- [ ] Aligned; anchors; sync-sheet QA; published timing and audio
- [ ] Book brief and Ch. 13, Ch. 14 and the endnotes read in full; `docs/storyboard-18.md`
- [ ] Scaffold `src/cinema/songs/shut/` (video `shut-3d`), registered after `ladder-3d`
- [ ] Builder briefs `docs/progress/18-shut-it-down-briefs.md` (sd-a … sd-e; ports 5241–5245, director 5240)
- [ ] PIPELINE.md and 13-handoff.md rows
- [ ] Builders (after No. 17 ships)

## Next step

prep-18 (resumed after the machine restarted on 2026-10-05; the first aligner pass was lost): run the first aligner pass (`~/.venvs/iabied-align/bin/python tools/align/analyze.py --song shut-it-down --audio songs/18-shut-it-down/audio/take1.wav --asr-prompt --bpm 120.2`), then set the score's section starts on the aligned downbeats and re-run.
