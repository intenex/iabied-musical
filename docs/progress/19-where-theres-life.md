# No. 19 "Where There's Life" (the finale): live progress

The user sent the take on 2026-10-04 ≈22:00 PDT: "here's the final song 19 to complete after you finish 17 and 18." A prep agent (`prep-19`) does the score, alignment, storyboard, scaffold and briefs alongside No. 17's builder rounds and No. 18's prep; No. 19's builders (wl-a … wl-e) launch after Nos. 17 and 18 ship. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/19-where-theres-life/audio/take1.m4a` (4:51.6, Suno's file with 76 line stamps: `songs/19-…/work/stamps.srt`, gitignored, extracted with `ffmpeg -i take1.m4a -map 0:s:0 -f srt work/stamps.srt`). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav`. Vocal stem (htdemucs, cached): `songs/19-…/work/stems/37268399d82a318a/vocals.wav` |
| Tempo | ≈70.9 BPM gospel-pop (multi-lag onset autocorrelation on the HPSS percussive part in 30 s windows every 10 s: 70.95 from ≈30 s to ≈150 s, 71.75 through chorus 2 and the bridge (≈155–230 s), 71.6 in the final chorus; cross-checked by beat tracking the accompaniment stem: 70.8 / 71.72 / 71.17, residuals 120 / 22 / 38 ms). The opening piano and the a cappella prayer have no pulse; the band stops dead at 119.5–121.7, 149–155.5, 165–173.8 and 244–250. The aligner's grid is one fit at 70.88 (the score's BPM): right for the first half, up to half a bar out of step with the music from chorus 2 on, so beat motion there keys to the kick/snare onsets. The Style asked 74 |
| Score | `src/videos/where-theres-life/score.ts`, catalog id `where-theres-life`. 70.88 BPM, LEAD_IN 3.186 (bar lines on the aligned downbeats 16.73 + n × BAR); 12 sections on whole bars (v1 8, v2 8, ai 5, ch1 10, v3 4, alone 8, ch2 8, bridge 8, prayer 7, final 12, outro 3+); line positions from the stamps. Verse 2 is split at "Now they race" (v2 / ai), verse 3 at "Wouldn't it be silly" (v3 / alone) |
| Book | `docs/book/19-where-theres-life.md`; Ch. 14 (all: `ref/book/chapters/14-where-theres-life-theres-hope.md`), Closing Words (`15-closing-words.md`), the end of the Intro, Ch. 13's opening WWII parable, the Ch. 14 endnotes in `99-notes.md` (all read) |
| Lyrics | `songs/19-where-theres-life/lyrics.md`; the take sings them as written (its Revision notes › Take 1). Display: "AI" (sung "A.I.") |
| Sections (aligned) | intro 0 · v1 16.73 · v2 43.87 · ai 70.99 · ch1 87.92 · v3 121.75 · alone 135.28 · ch2 162.30 · bridge 189.34 · prayer 216.40 · final 240.10 · outro 280.75 · end 291.57. On screen (`sectionAt`): v2 ≈44.62, ai ≈71.67, ch1 ≈86.94 (the pickup "Where there's"), v3 ≈121.54, alone ≈135.12, ch2 ≈163.04, bridge ≈190.88, prayer ≈216.72 (held lines and pickups move the switch) |
| Music landmarks | solo piano, rubato, 0–≈44 (a low swell at ≈7–8; the narrator's verse over it from 17.20); the band enters ≈45.0 with the skeptic; organ and strings from chorus 1 ("life" on the downbeat 87.92); the band stops dead 119.5–121.7; drops out 149–155.5 and 165–173.8; the bridge's double-time drums ≈191–214; the prayer a cappella 218.3–≈227 (a soft pad to ≈236); the spoken line over a held choir chord 236.36–238.96; **the key change's full-band hit at ≈239.0** (still the prayer section on screen until 240.10); the band drops out 244–250.5; "And win!" 272.40, held to ≈276; the whisper "And win." 280.92; piano to 291.57 |
| Voices | THE NARRATOR, female and soft (`lead`; `spoken` over the held choir chord before the final chorus; `whisper` for the outro's "And win."), THE SKEPTIC, male baritone (`duet`), BOTH TOGETHER and THE CHOIR (`choir`: every chorus, "You're not alone!", "Live well!", the a cappella prayer) |
| Medium | **Embroidery at dawn** (picked 2026-10-05, sent to the director): one long embroidered chronicle in the Bayeux idiom (wool and gold on linen), hanging along a civic hall whose tall east windows let the real dawn in; the last panel still on its frame |

## Checklist

- [x] Take saved (with its stamps) (80ac80bf)
- [x] Score from the stamps (575400a5, grid pinned in the alignment commit): 70.88 BPM, LEAD_IN 3.186, twelve sections on whole bars
- [x] Aligned: **408/408 words from the audio, 0 interpolated**; 12 lines anchored on the vocal stem in `songs/19-where-theres-life/anchors.json`, each with its "why":
  - each chorus's held "humanity" and its "And win" (the models put "And" on "humanity": ch1 114.18, ch2 189.98 under the continuous choir (forced aligner, Whisper's "win" and the stem's dip at 190.32 agree), the final 272.40);
  - the whispered "And win." (280.92, 282.06; the gap-fill had 281.18 at confidence 0.44);
  - the final chorus's first "Where" (241.86: CTC had it 0.18 s early, in silence under the band's hit);
  - chorus 1's pickup "Where" (87.06, after the held "decide" breaks);
  - v1's "a bomb" and "the old" (interpolated: 19.72/19.86, 42.82), v2's "Nineteen" (45.46) and "They" (58.58), each 0.1 s late on the vowel.
  - Every line's first word checked against the vocal stem in 20–40 ms steps (and the sync sheet, zoomed on the held choruses): none in silence or on a decay; the rest sit within 60–80 ms of the consonant's onset, as CTC does. `check-timing` ok; sections on whole bars. Published `public/timing/where-theres-life.json` and `public/audio/where-theres-life.m4a`
- [ ] Book brief and chapters read; `docs/storyboard-19.md`
- [ ] Scaffold `src/cinema/songs/life/` (video `life-3d`), registered in `src/videos/index.ts`
- [ ] Builder briefs `docs/progress/19-where-theres-life-briefs.md` (wl-a … wl-e, ports 5251–5255; director 5250)
- [ ] PIPELINE.md row and log line; 13-handoff.md status row
- [ ] Builders (after Nos. 17 and 18 ship)

## Next step

**prep-19:** commit the storyboard `docs/storyboard-19.md`, then the scaffold `src/cinema/songs/life/` (registered in `src/videos/index.ts`), the briefs, and the PIPELINE / handoff rows. (Re-aligning, if ever needed: `~/.venvs/iabied-align/bin/python tools/align/analyze.py --song where-theres-life --audio songs/19-where-theres-life/audio/take1.wav --asr-prompt --bpm 70.88`, about 25 min on a loaded machine with the ASR cached, then `npx tsx tools/align/check-timing.ts where-theres-life` and copy `songs/19-where-theres-life/timing.json` to `public/timing/`.) If this session ends, redo the prep from this file on No. 17's model (`docs/progress/17-ladder-in-the-dark.md`).
