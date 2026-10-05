# No. 18 "Shut It Down": live progress

The take landed on 2026-10-04 (evening) while No. 17's builders (ld-a … ld-e) were building. No. 18's prep (score, alignment, storyboard, scaffold, briefs) runs alongside them (agent prep-18; the machine restarted overnight and prep-18 resumed on 2026-10-05); its builders (sd-a … sd-e) launch after No. 17 ships. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/18-shut-it-down/audio/take1.m4a` (3:16.0, Suno's file with 71 line stamps: `songs/18-…/work/stamps.srt`, gitignored). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav` |
| Tempo | ≈120.2 BPM stadium stomp that pushes a little (multi-lag onset autocorrelation, lags 1–8 beats, on the HPSS percussive part: 120.18 over the whole take, 118.5 → 121.6 in 30 s windows from the intro to the last chorus, the half 60.1 and two-thirds 80.1 below it; the aligner's piecewise grid 120.43, median \|tracker − grid\| 17 ms; bars of 2.018 s in the intro, 1.98 s in the bridge and last chorus; the Style asked 118) |
| Score | `src/videos/shut-it-down/score.ts`, catalog id `shut-it-down`. Section starts on the aligned downbeats, each with its real bar count; line positions from the stamps refined to the aligned first words, mapped onto bars section by section (so the tempo push never moves a line). Verse 2 is split at "Put the AI chips" (v2 / rules), the bridge at "If everyone believed a quarter of it" (bridge / quarter) |
| Book | `docs/book/18-shut-it-down.md`; Ch. 13 (all), Ch. 14 (all), Ch. 13 endnotes 1–7 (`ref/book/chapters/99-notes.md`) |
| Lyrics | `songs/18-shut-it-down/lyrics.md`; the take sings them as written, except that **the third chant of every chorus is sung three times** ("Shut it down! (Shut it down!) (Shut it down!)") and **the crowd shouts verse 1's "DIES!"** (its own `choir` line in the score). Display: "AI" (sung "A.I.") |
| Voices | THE NARRATOR, one defiant female voice: sung (`lead`: the verses, pre-choruses, the chorus's own lines, the bridge) and spoken (`spoken`: the intro's question, the outro's four asks); THE CROWD (`choir`: every "Shut it down!", echoes inside the line, and "DIES!") |
| Sections (aligned) | intro 0 (bar 0 at 0.48) · v1 20.66 · pre1 40.80 · chorus1 52.85 · v2 72.86 · rules 80.85 · pre2 92.83 · chorus2 104.78 · bridge 124.67 · quarter 140.54 · chorus3 158.36 · outro 182.07 · end 195.97. On screen (`sectionAt`): v1 ≈20.26, pre1 ≈40.24, chorus1 ≈52.06, v2 ≈72.20, rules ≈79.94, pre2 ≈92.22, chorus2 ≈103.97, quarter ≈140.30, chorus3 ≈157.59 (sung pickups pull in); bridge (124.67) and outro (182.07) switch on their downbeats |
| Music landmarks | verse 1 is stop-time (the stomp and bass drop out every other bar: 22.68, 26.71, 30.74); "DIES!" is the crowd's shout (35.28–36.1); each chorus's "And let the whole world breathe" drops the band (66.87, 118.71) and floats "breathe" over stomp-claps; **the band stops dead under "Illegal, flat"** (86.84–88.84); the quarter's first half drops almost to nothing (140.54–148.47), the beat returns on "Moms and dads" (148.47), a drum build at 154.4; **the final chorus opens a cappella** (crowd and narrator alone, 158.36–166.27) and the band slams back in on "Not a pause" (166.27); silence under "Talk about it." (189.98–191.96), a great hit at 191.96, the crowd's quiet "Shut it down." (193.42) |

## Checklist

- [x] Take saved (with its stamps) (51cbd8f2)
- [x] Score from the stamps: 120.2 BPM, twelve sections on whole bars (intro 10, v1 10, pre1 6, chorus1 10, v2 4, rules 6, pre2 6, chorus2 10, bridge 8, quarter 9, chorus3 12, outro 7), lines mapped per section
- [x] Aligned: **407/407 words from the audio, 0 interpolated**; 18 lines anchored on the vocal stem in `songs/18-shut-it-down/anchors.json`, each with its "why":
  - every crowd chant (the intro's two; the nine chorus chant lines), read off the stem's 3–10 kHz band (each "Sh" a 0.1–0.2 s fricative, each "down" a burst after a gap) and spectrograms, cross-checked chorus against chorus (each chorus sings them at the same offsets from its downbeat) and against Whisper; CTC heard them at p 0.0–0.4;
  - the third chant's two extra repeats (Whisper hears all three; the stem shows three "Sh"/"d" pairs one second apart);
  - line starts the models put 60–180 ms late (after a breath, inside a fricative or on the vowel): "It's not one reckless" 20.38, "It doesn't take" 44.58 / 96.48, "Just a world" 46.44, "You don't have to agree on jobs" 124.88 (interpolated into a held note before), "Vote" 184.40, "lawfully" 186.74.
  - Every line's first word checked against the vocal stem's dB in 20 ms steps (full band and 3–10 kHz): none in silence or on a decay (the flagged earlier onsets are breaths before the bridge and quarter lines, the decays of "planes", "rack" and "miracle", and the crowd's "down" under "And"). Sync sheet read row by row. `check-timing` ok; sections on whole bars. Published `public/timing/shut-it-down.json` and `public/audio/shut-it-down.m4a`
- [x] Book brief and Ch. 13, Ch. 14 and the Ch. 13 endnotes read in full; `docs/storyboard-18.md`: **THE STANDS, one giant card stunt** (the medium approved by the director, with three notes: the real medium up close, every picture named, never mass games): a floodlit concrete bowl of 100,000 seats, a two-sided card in every one; the crowd flips its cards on the chant and the stands become one picture read from across the field (the race, the sort, DIES as a stadium of black cards, the map, the treaty's seals, World War II's planes, the 1% section, the racks, the garage, the stamp, the Earth breathing); a hand-operated scoreboard names every picture and counts UNWATCHED 24 → 12 → 3 → 0 (THE COUNT); one empty seat whose card still lies on it is "that means you" (YOUR CARD); nobody can see the picture from their own seat and it only works if everyone flips together (Ch. 14's common knowledge); the quarter in the dark, phone torches, everyone seeing everyone; moms, dads, cops and soldiers marching onto the track; the final chorus a cappella, then the band and UNWATCHED 0; the outro's four asks on the back of your instruction card and the floodlights going off
- [ ] Scaffold `src/cinema/songs/shut/` (video `shut-3d`), registered after `ladder-3d`
- [ ] Builder briefs `docs/progress/18-shut-it-down-briefs.md` (sd-a … sd-e; ports 5241–5245, director 5240)
- [ ] PIPELINE.md and 13-handoff.md rows
- [ ] Builders (after No. 17 ships)

## Next step

prep-18: the scaffold `src/cinema/songs/shut/` (video, palette, look, copy, EDIT.md, placeholder sections; register `shut-3d` after `ladder-3d`; tsc; render frames at 5 and 60 s), then the briefs.
