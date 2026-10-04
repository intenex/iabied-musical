# No. 14 "Prompt Critical": live progress

Part of the pipeline ([PIPELINE.md](PIPELINE.md)); the user added it on 2026-10-03 at 22:40 ("please do as much as you can on it same as before mindful of usage and then continue when usage resets and finish up"). The playbook is in [../13-handoff.md](../13-handoff.md). **The user's usage rule (2026-10-03):** keep going until usage is 100% used (the 5-hour window, resuming after each reset, and the weekly limit), and keep all work resumable by another session on a different account: commit and push everything, keep this file's Next step exact.

## Facts

| | |
|---|---|
| Take | `songs/14-prompt-critical/audio/take1.m4a` (4:52; dark cinematic industrial ballad at 104.96 BPM, not the 88 the Style asked). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav` |
| Score | `src/videos/prompt-critical/score.ts`, catalog id `prompt-critical` |
| Book | `docs/book/14-prompt-critical.md`; Ch. 10 "A Cursed Problem", the NUCLEAR REACTORS section (`ref/book/chapters/10-a-cursed-problem.md`); the teakettle from Ch. 12 |
| Lyrics | `songs/14-prompt-critical/lyrics.md`, the 2026-10-03 clarity pass (whole sparks instead of percents; brake rods introduced before their speed-up tips). The take sings them as written |
| Voices | THE ENGINEER spoken (intro, definitions, build, outro): `spoken`; sung (verses): `lead`. THE GAUGE (female chant: both hooks, "Stop!"): `duet` |
| Sections (stamps) | intro 0 · v1 35.98 · def 80.43 · hook 93.11 · v2 117.13 · build 147.37 (the instrumental drop ≈178–191 sits at its end) · v3 191.49 · final 236.81 · outro 263.78 · end 292.0 |
| Environment | Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH` (the shell defaults to 16). Deploy Vercel with the default PATH (the signed-in global CLI) |

## Checklist

- [x] Take saved, stamps read (`songs/14-prompt-critical/work/stamps.srt`, gitignored work dir)
- [x] Score from the stamps (4e87323)
- [ ] Aligned and QA'd (`~/.venvs/iabied-align/bin/python tools/align/analyze.py --song prompt-critical --audio songs/14-prompt-critical/audio/take1.wav --asr-prompt --bpm 104.96`), beat-grid warp scan, published to `public/timing/prompt-critical.json` and `public/audio/prompt-critical.m4a`
- [ ] Book brief and Ch. 10 re-read; `docs/storyboard-14.md`
- [ ] Scaffold `src/cinema/songs/pc/` (video `pc-3d`), registered in `src/videos/index.ts`
- [ ] Builder briefs `docs/progress/14-prompt-critical-briefs.md` (pc-a … pc-e)
- [ ] Builders, director reviews in both aspects, seams, release r1, phone cuts

## Next step

Aligning (started 2026-10-03 22:55). Then the QA gate, the warp scan (as No. 13: flag bars more than 25% off the median in `scoreBeatTimes`; fix by placing lines where they're sung and over the beats they take), publish, then the storyboard.
