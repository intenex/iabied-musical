# No. 16 "I Don't Want to Be Alarmist": live progress

The user sent the take on 2026-10-04 (afternoon): "Once you're done with 14 and 15, here's 16 for you to work on." No. 14 ships first, then No. 15; No. 16's prep (score, alignment, book brief, storyboard, scaffold, briefs) runs alongside No. 15's last rounds, and its builders launch after No. 15 ships. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/16-i-dont-want-to-be-alarmist/audio/take1.mp3` (3:54.6), an mp3 recorded from Suno playback: **no embedded line stamps**. WAV beside it is gitignored: `ffmpeg -i take1.mp3 -ar 44100 -ac 2 take1.wav` |
| Tempo | ≈132.9 BPM ragtime swing (multi-lag onset autocorrelation, the same in every section; the Style asked 132); the bridge slows (solo piano, stop-time) |
| Score | `src/videos/i-dont-want-to-be-alarmist/score.ts`, catalog id `i-dont-want-to-be-alarmist`. Line starts came from a Whisper pass over the vocal stem (`songs/16-…/work/asr-raw.json`, gitignored) |
| Book | `docs/book/16-i-dont-want-to-be-alarmist.md`; Ch. 12 "I Don't Want to Be Alarmist" (`ref/book/chapters/12-i-dont-want-to-be-alarmist.md`) |
| Lyrics | `songs/16-i-dont-want-to-be-alarmist/lyrics.md`; the take sings them as written except the final chorus ("I don't wanna be alarmin'", "Wouldn't wanna make a scene / sound absurd"). Display: "lead" (sung "led"), "read" (sung "red"), "AI", "Midgley" |
| Voices | THE CROONER sung (`lead`) and spoken (`spoken`: the intro and the outro's tag); the barbershop backing sings only the parenthesized asides (`backing`) |
| Sections (aligned) | intro 0 · v1 19.95 · ch1 41.69 · v2 70.62 · ch2 86.87 · v3 115.81 · today 133.99 · bridge 146.74 · final 174.05 · outro 206.80 · end 234.6 |

## Checklist

- [x] Take saved (6d1b0f0)
- [x] Score from a Whisper pass (no stamps in an mp3)
- [x] Aligned and QA'd (2577f80): 479/479 words from the audio, four starts anchored on the vocal stem (`anchors.json`: the intro's "Folks,", the final's "calmest", the first "I" of ch1 and ch2); sections land on whole bars at 132.9; `check-timing` ok; published `public/timing/i-dont-want-to-be-alarmist.json` and `public/audio/i-dont-want-to-be-alarmist.m4a`
- [ ] Book brief and Ch. 12 read in full; `docs/storyboard-16.md`
- [ ] Scaffold `src/cinema/songs/<short>/`, registered
- [ ] Builder briefs
- [ ] Builders (after No. 15 ships), director reviews in both aspects, seams, release r1, phone cuts

## Next step

Read `docs/book/16-i-dont-want-to-be-alarmist.md` and Ch. 12 in full, then write the storyboard (the lyrics.md "Visual treatment" proposes a 1920s newsreel and period print; pick a code-drawable medium per directive 5 and docs/15-style-fidelity.md, distinct from No. 14's control room and No. 15's engraved book).
