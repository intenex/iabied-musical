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
- [x] Book brief and Ch. 14, Closing Words, the Intro's end, Ch. 13's opening and the Ch. 14 endnotes read in full; `docs/storyboard-19.md` (395b9207): **one long embroidery in the Bayeux idiom** (wool and gold on unbleached linen, stem stitch and laid-and-couched fills, plant dyes, deadpan "HERE …" captions, borders of beasts) hanging the length of a civic hall at dawn, chronicling the times the world was sure it was finished and wasn't: 1972 the flight attendant's fall (EASY CALL: SHE'LL DIE, then SHE LIVED in gold); 1952 the second sun ("THESE MEN WONDER AT A SECOND SUN") and the nuclear war **stitched in advance and then unpicked** in chorus 1 (needle holes left, the work stitched in its place); 1962 B-59 (three officers must agree: LAUNCH, LAUNCH, NO); the people who each think they're alone, one thread on the back of the cloth, revealed by the sun through the linen on "You're not alone!"; a procession; a life lived well (Lewis's list in the Bayeux idiom); a cross-stitch sampler praying to be wrong that fades in the sun. **The last panel is unfinished on its frame**: the race to build AI only ever drawn in ink (nobody's built it), the thesis stitched in dark wool and never struck through, the IF couched in gold that blazes when the sun clears the sill on "And win.". Recurring device THE DAWN: the real sunrise through the hall's windows, rising a notch with each un-written fate. Museum labels say how each panel maps to AI. The director approved the medium (2026-10-05) with notes (real embroidery with relief, fibre, raking light and hang; caption + label per panel; roles only; decorative callbacks; a lyric ground proposal), all in the storyboard
- [x] Scaffold `src/cinema/songs/life/` (video `life-3d`), registered in `src/videos/index.ts` after `shut-3d` (95d1319e; committed from a private index so prep-18's uncommitted `shut-3d` line stayed out): video (12 sections, `sectionAt` as Nos. 10–17), palette `WL`, look `LIFE` (stand-ins on banderoles; `stitch` / `goldwork` / `sampler` / `label` grounds proposed), copy.ts SHARED, EDIT.md, placeholder sections; tsc clean, frames render (5 s, 60 s)
- [x] Builder briefs `docs/progress/19-where-theres-life-briefs.md` (15b06de8): wl-a intro + v1 (`wl-stitch`, `wl-hall`), wl-b v2 + ch1 (`wl-figures`), wl-c v3 + alone + ch2, wl-d bridge + prayer (`wl-label`, `wl-border`), wl-e ai + final + outro (`wl-frame`); ports 5251–5255 (director 5250)
- [x] PIPELINE.md row and log line; 13-handoff.md status row
- [ ] Builders (after Nos. 17 and 18 ship): their notes go to `docs/progress/19-notes/wl-*.md`. Then director reviews in both aspects (round-2 notes), seams, release r1, phone cuts

Film seconds per builder (on screen): wl-a 44.6 (+ two heroes), wl-b 61.7 (+ the people), wl-c 69.3, wl-d 49.2 (+ the labels and the borders), wl-e 66.7 (+ the last panel; incl. the end card).

## Director review log

- 2026-10-05 ≈10:30–11:20: the heroes landed and were relayed: wl-label, wl-figures, wl-border, wl-frame, wl-stitch and wl-hall. Kit bugs fixed along the way: brown threads (inside-out tubes), NaN frames, ink decals that timed out the GPU, and timed no-stacking.
- **wl-d (bridge + prayer) accepted** after round 2 (7c4f7eea): 9:16 shows one vignette per frame with its wrapped caption, and the labels are read block by block. The whole gold I is couched on the 239.26 hit.
- wl-b (v2 + ch1) is on round 2: the payoff caption AND THERE WAS NO NUCLEAR WAR was cut at the frame edge (102.9), and 99.6 was nearly empty.
- wl-a (intro + v1), wl-c (v3 + alone + ch2) and wl-e (ai + final + outro) are building; not reviewed yet.

- 2026-10-05 ≈12:05:
  - **Accepted:**
    - **wl-a** (intro + v1). The chronicle, the airliner parting, EASY CALL: SHE'LL DIE, SHE LIVED in gold, the limp flipbook, and the dog and lion.
    - **wl-b** (v2 + ch1) after round 2, with 9:16 showing one beat per frame (d671bfb6, 529f04e9).
    - **wl-d** (bridge + prayer), with the sampler rehung on the pilaster (943e8638).
  - **Kit:** the gilt colour-space fix (55b4c925) makes the gold saturated in sun.
  - **Still open:**
    - **wl-c:** round 2. The gold reveal THEY WERE NOT ALONE at ≈160 has to read, and ch2 ends too wide (190.5).
    - **wl-e:** round 2. Glare washes out the final's sun shots (262–275), the whispered "And win." at 281–283 is too far, and the 9:16 IF shots crop the thesis.
  - **Next, once C and E report:**
    - the full-film pass in both aspects, then the seams;
    - release r1 (291.6 s; adapt `out/render-shut-chunks.sh` → `render-life-chunks.sh`, id `life-3d`, slug `where-theres-life`, TOTAL = 8748);
    - the phone highlight 247.0 for 44 s (the final chorus into the gold IF and the end card); scripts ready: out/render-life-chunks.sh (TOTAL 8747, port 5185, worktree out/wt19), out/pkg-life-{land,port}.sh.

- 2026-10-05 ≈12:15:
  - **wl-c accepted** after round 2 (fa1d3884). THEY WERE NOT ALONE is couched in gold on a walnut band and reads clearly, and ch2 ends on the head of the procession.
  - **For r2, check one fact:** Panel 5's label says "if people believed even a sixteenth of the danger", while No. 18 sings "a quarter". Confirm it against the book (ref/book) and make the two agree.
  - **Waiting only on wl-e's round 2.**

- 2026-10-05 ≈12:05: **wl-e accepted** after round 2 (89edf935, 84bfde50). The sun is one disc behind the IF, the gold IF reads rich, the whispered "And win." is close with the sun rising over the frame, the 9:16 IF shots frame the IF alone, and the end card holds. **All five builders are accepted.**
- 2026-10-05 ≈12:06: **release r1 started before the full-film pass**, to beat the usage limit.
  - Worktree `out/wt19` at a9120dba (moved from 84bfde50 to take wl-e's last 9:16 framing fixes; chunks 00–02, 0–60 s, were unaffected and kept), with node_modules and public/.cache linked.
  - Build `out/dist-rc19`, served on 127.0.0.1:5185.
  - A background chain starts `bash out/render-life-chunks.sh` (log `out/render-life.log`) once No. 18's render prints SHUT-RENDERED.
  - **Do the full-film director pass on the rendered finals** (extract frames from `out/life-3d_final_*.mp4` every 3 s plus the seams): v1 16.73 · v2 44.62 · ai 71.67 · ch1 86.94 · v3 121.54 · alone 135.12 · ch2 163.04 · bridge 190.88 · prayer 216.72 · final 240.10 · outro 280.75. If a seam needs a fix, commit it, rebuild dist-rc19, delete only the affected chunk files in `out/life-chunks-*`, rerun the script, and re-join.

- 2026-10-05 ≈13:20: **LIFE-RENDERED** (both aspects 291.57 s). **Full-film director pass** on the finals (`out/review19/{l,p}`, every 3 s, contact sheets `out/review19/sheet_*.jpg`): the sections flow, every seam's lyric hands over cleanly, and the dawn rises across the film. Both aspects hold, apart from mid-whip blur frames, which are by design. **Director sign-off; no re-render needed.**

- 2026-10-05 ≈13:45: **RELEASED r1.**
  - **Phone cuts:** 27.3 / 20.9 MB (16:9) and 27.3 / 20.7 MB (9:16), all sent to the user.
  - **HLS r1:** 6 variants × 75 files, plus the 720p fallbacks (50.6 MB each).
  - **Deploy:** wrangler 39937d4b, every playlist and segment 200. Catalog fec8bfc9. Vercel from a clean worktree at fec8bfc9 (READY, aliased); the live bundle has `where-theres-life/r1`.
  - **Verified** playing in the browser: the r1 landscape master, advancing.
  - **This completes all 19 films.**

- 2026-10-05 ≈14:00: **r2 in progress: the Panel 5 label fix** (46330e74). Ch. 14 gives both thresholds in consecutive sentences: a quarter → everyone walks out to shut it down (No. 18's line); a sixteenth → treaties within the month. The label now states both, so it agrees with No. 18. Checked in both aspects at 156.5, 158.5 and 160.0.
  - **Re-render:** only chunks 07–08 (140–180 s) in both aspects. The r1 versions were moved to `out/life-chunks-*/r1-replaced/` and the r1 finals to `out/r1-finals/`.
  - **Build:** worktree `out/wt19` at 46330e74, served on :5185.
  - **Running chain:** `out/render-life-chunks.sh` (log `out/render-life-r2.log`), then `out/pkg-life-r2-{land,port}.sh` into `out/films-site/where-theres-life/r2`.
  - **Remaining:** wrangler deploy, catalog URLs r1 → r2, Vercel deploy from a clean worktree, verify, send the new 540p cuts, mark RELEASED r2.
- 2026-10-05 16:10: **RELEASED r2.** The finals show the new Panel 5 label in both aspects (checked at 158.5). Wrangler deploy df1ba033: every r2 playlist and segment returns 200 (450 files). Catalog e7447dd9 (r1 → r2). Vercel from a clean worktree at e7447dd9 (READY, aliased; the live bundle main-CMViYHzk.js has `where-theres-life/r2`). Verified playing live at 1080p from 158 s. The new 540p cuts were sent.

## Next step

**Done: released r2 2026-10-05** (r1 the same day). The Panel 5 fact is reconciled. Open for any later r3:
- reconcile Panel 5's "a sixteenth" with No. 18's "a quarter" against the book;
- the builders' open items are in their notes in `docs/progress/19-notes/`;
- write EDIT.md › Release from No. 18's (id `life-3d`, slug `where-theres-life`, 291.57 s / 8747 frames, worktree `out/wt19` with node_modules and public/.cache linked, `out/render-life-chunks.sh` on port 5185, `out/pkg-life-{land,port}.sh`, highlight at 247.0 for 44 s).
