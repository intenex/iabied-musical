# No. 16 "I Don't Want to Be Alarmist": live progress

The user sent the take on 2026-10-04 (afternoon): "Once you're done with 14 and 15, here's 16 for you to work on." No. 14 ships first, then No. 15; No. 16's prep (score, alignment, book brief, storyboard, scaffold, briefs) runs alongside No. 15's last rounds, and its builders launch after No. 15 ships. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/16-i-dont-want-to-be-alarmist/audio/take1.m4a` (3:54.4, Suno's file with line stamps, sent by the user after the first mp3; the canonical take). The first mp3 (recorded from playback, no stamps) ran 0.064 s later; it was used for the first score and is no longer in the repo. WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav` |
| Tempo | ≈132.9 BPM ragtime swing (multi-lag onset autocorrelation, the same in every section; the Style asked 132); the bridge slows (solo piano, stop-time) |
| Score | `src/videos/i-dont-want-to-be-alarmist/score.ts`, catalog id `i-dont-want-to-be-alarmist`. Line starts came from a Whisper pass over the vocal stem (`songs/16-…/work/asr-raw.json`, gitignored) |
| Book | `docs/book/16-i-dont-want-to-be-alarmist.md`; Ch. 12 "I Don't Want to Be Alarmist" (`ref/book/chapters/12-i-dont-want-to-be-alarmist.md`) |
| Lyrics | `songs/16-i-dont-want-to-be-alarmist/lyrics.md`; the take sings them as written except the final chorus ("I don't wanna be alarmin'", "Wouldn't wanna make a scene / sound absurd"). Display: "lead" (sung "led"), "read" (sung "red"), "AI", "Midgley" |
| Voices | THE CROONER sung (`lead`) and spoken (`spoken`: the intro and the outro's tag); the barbershop backing sings only the parenthesized asides (`backing`) |
| Sections (aligned on the m4a) | intro 0 · v1 19.89 · ch1 41.62 · v2 70.55 · ch2 86.80 · v3 115.75 · today 133.93 · bridge 146.68 · final 173.98 · outro 206.74 · end 234.36 |

## Checklist

- [x] Take saved (6d1b0f0)
- [x] Score from a Whisper pass (no stamps in an mp3)
- [x] Re-aligned on the m4a (Suno's stamps agree with every section start within ~0.3 s): 479/479 words from the audio, eight starts anchored on the stem. First aligned on the mp3 (2577f80): 479/479 words from the audio, four starts anchored on the vocal stem (`anchors.json`: the intro's "Folks,", the final's "calmest", the first "I" of ch1 and ch2); sections land on whole bars at 132.9; `check-timing` ok; published `public/timing/i-dont-want-to-be-alarmist.json` and `public/audio/i-dont-want-to-be-alarmist.m4a`
- [x] Book brief and Ch. 12 + endnotes read in full; `docs/storyboard-16.md` (4fc8620, 4dc0e89): a night at a 1920s picture palace, THE TRANQUIL. The crooner's sound short and TEENY-TONE newsreels on nitrate film (silver tones, tints by the period's code, reading red and flame as the only stencil hues, art-deco intertitles, lantern slides, a halftone paper, a white-line cartoon); the house burns a little more each chorus behind a crooner who never turns around; the film burns in the gate on "no second ship" and the final chorus is live, in colour, in the burning theatre; the painted fire curtain drops for the Freon tag. THE GAUGE: a red needle (THE READING) and a black hand set by an ALARM knob (SAID ALOUD), six faces (parlour barometer, lead, ship, dose, radio, today), all six in a row in the final
- [x] Scaffold `src/cinema/songs/alarm/` (video `alarm-3d`), registered in `src/videos/index.ts` after `gold-3d` (d52131e): video (10 sections, `sectionAt` as Nos. 10–15), palette `AL`, look `REEL`, copy.ts SHARED, EDIT.md, placeholder sections; tsc clean, frames render
- [x] Builder briefs `docs/progress/16-i-dont-want-to-be-alarmist-briefs.md` (6696ba7): al-a intro + v1 (`al-film`, `al-house`), al-b ch1 + ch2 (`al-gauge`, `al-fire`), al-c v2 (`al-people`: the crooner, the quartet, every figure), al-d v3 + today + bridge (`al-press`), al-e final + outro; ports 5211–5215
- [ ] Kit (director, before or alongside the builders): the lyric grounds `intertitle` and `singalong` (see Next step); switch `look.ts` when they land
- [ ] Builders (after No. 15 ships), director reviews in both aspects, seams, release r1, phone cuts

## Next step

**State 2026-10-04 ~17:00 PDT:** al-b (ch1, ch2, al-gauge, al-fire; 4589fd23), al-d (v3, today, bridge, al-press; 1d85dbea) and al-e (final, outro; 4dd0f972) FINISHED with every row 4+ in both aspects, qa-fit clean (final frames in the director scratchpad `al-b/final-*`, `al-d/final-16x9`/`final-9x16`, `al-e/final-16x9`/`final-9x16`). al-a (intro, v1, al-film, al-house; 650f6dd, frames `al-a/final-l`, `final-p`) also FINISHED. al-c finished the cast (faces reworked, hats seated, re-baked; 9c59dc4e) but scored v2 at 3–3.5 on Form, Depth, Camera, Style, so it is on one more v2 round (ship detail, the lowering shot, foreground layers, motivated moves, the nitrate night). al-b is reframing the ch1 knob close-up at 46.6 (al-c's survey: every other section's closest crooner framing holds). Earlier note to al-c: al-c has the director's note that the crooner and the quartet read as mannequins at close range (rework the faces; send close-ups). Then: the director's full-film pass in both aspects from a snapshot, round-2 notes if needed, EDIT.md › Release (`alarm-3d`, slug `i-dont-want-to-be-alarmist`, phone highlight from the final ≈174, minutes 3.9), release r1 with chunked renders (copy `out/render-gold-chunks.sh` with names swapped) and a clean-worktree site deploy (docs/13-handoff.md gotchas), phone cuts. Then launch No. 17's ld-a … ld-e.

**Builders launched 2026-10-04 ~14:10 PDT:** al-a … al-e (background agents with the briefs prompt, this session's scratchpad), while No. 15's release renders. A kit agent (`kit-16`) is adding the `intertitle` and `singalong` lyric grounds to `kit/lyrics.ts` and switching `alarm/look.ts`. Critical path: al-a's `al-film` + `al-house`, al-c's `al-people` (the crooner), al-b's `al-gauge` + `al-fire`, al-d's `al-press`: relay each API as it lands. Then director reviews in both aspects (round-2 notes), the final pass, release r1 with chunked renders (as Nos. 14–15), phone cuts. If this session ends: relaunch each builder with the briefs prompt plus "You are resuming builder X; read your note `docs/progress/16-notes/al-x.md`…".
