# No. 17 "Ladder in the Dark": live progress

The user sent the take on 2026-10-04 (afternoon): "When you're done with 15 and 16 here's 17." No. 15 has shipped; No. 17's prep (score, alignment, storyboard, scaffold, briefs) ran alongside No. 16's builder rounds, and its builders launch after No. 16 ships. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/17-ladder-in-the-dark/audio/take1.m4a` (3:27.2, Suno's file with line stamps: `songs/17-…/work/stamps.srt`, gitignored). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav` |
| Tempo | ≈76.96 BPM minimal hip-hop stomp (multi-lag onset autocorrelation on the percussive split: 77.0, the same in every section, the double 154 just below; the aligned downbeats fit 76.96; the Style asked 78) |
| Score | `src/videos/ladder-in-the-dark/score.ts`, catalog id `ladder-in-the-dark`. Section starts on the aligned downbeats; line positions from the stamps. Verse 1 is split at "Boss says" (v1 / boss), verse 2 at "Maybe the next rung's fine" (v2 / loop) |
| Book | `docs/book/17-ladder-in-the-dark.md`; Ch. 12 (the ladder, the CERN passage; `ref/book/chapters/12-i-dont-want-to-be-alarmist.md`), Ch. 13 (all), Ch. 14's opening, endnotes 17 and 20–25 |
| Lyrics | `songs/17-ladder-in-the-dark/lyrics.md`; the take sings them as written, except that hook 2 sings "In the dark, in the dark" twice and verse 2 sings "One more rung. One more rung." twice. Display: "AI" (sung "A.I.") |
| Voices | THE NARRATOR, one cold male voice: spoken (`spoken`: the intro, the outro) and rapping (`lead`: the verses, the bridge); THE GANG CHANT (`choir`: the hooks, with "(climb)" and "(boom)" inside its lines) |
| Sections (aligned) | intro 0 · hook1 31.72 · v1 56.70 · boss 69.18 · hook2 87.89 · v2 112.83 · loop 125.29 · bridge 137.76 · hook3 153.34 · outro 178.27 · end 207.21. On screen (`sectionAt`): hook1 ≈31.57, v1 ≈56.52, boss ≈68.66, loop ≈124.80, bridge ≈137.22, hook3 ≈153.18 (sung pickups pull in) |
| Music landmarks | the first giant stomp-clank at 6.80; each hook's held choral "Climb" on every downbeat; after each "(boom)" the voices stop and a wordless choir holds ≈3 s; the beat stops completely for "Climb down." (190.72–192.4); a 13 s coda with the full choir from 192.45, fading 205.5–207.2 |

## Checklist

- [x] Take saved (with its stamps)
- [x] Score from the stamps (f12e2471): 76.96 BPM, LEAD_IN 0.543, ten sections on whole bars (hook1 8, v1 4, boss 6, hook2 8, v2 4, loop 4, bridge 5, hook3 8, outro 10)
- [x] Aligned (f12e2471): **409/409 words from the audio, 0 interpolated**; 24 lines anchored on the vocal stem in `songs/17-ladder-in-the-dark/anchors.json`, each with its "why":
  - the hooks' held choral "Climb" (neither model hears it, CTC p 0.00): every one sits on its bar's downbeat where the chord enters (the stem dips and rises there; Suno's stamps agree), the "(climb)" echo after the consonant gap ≈0.86 s later;
  - hook 1's words from the stem and the forced aligner run on single bars; hooks 2 and 3 (a dense gang chord, CTC p ≈ 0) from hook 1's twin bars by DTW on the stem's MFCCs, cross-checked with their own onsets and Whisper;
  - hook 1's "In the dark" (the model had squeezed it onto "ends"), "Every rung", "And the top one (boom)" and "Nobody knows" (CTC put it on a wordless choir note 1.6 s early); hook 2's two "In the dark" lines (four beats of "dark"), "more" and "And the top one (boom)";
  - the loop's four "One more rung." (the stem repeats every 1.55 s, two beats);
  - the intro's "Every rung up" (interpolated into silence) and the outro's "Easy to call:" (interpolated after the words).
  - Every line's first word checked against the vocal stem in 20–50 ms steps: none in silence or on a decay. `check-timing` ok; sections on whole bars. Published `public/timing/ladder-in-the-dark.json` and `public/audio/ladder-in-the-dark.m4a`
- [x] Book brief and Ch. 12, Ch. 13, Ch. 14's opening and the endnotes read in full; `docs/storyboard-17.md` (2e9ae59d): **THE LADDER, one colossal neon sign at night**: every AI company's steel sign tower on the rainy rooftops, rungs of neon that strike only when a climber reaches them; THE RUNG PLATES (a gold PAYOUT sign with the exact price beside every rung against a red TOP RUNG? whose `??` never lights); animated neon climbers (the 80% boss and his badge that flips to 1 IN 5, the world leaders, a scientist); porcelain enamel plates for every warning and caption; Nixie tubes that can't do the sum; "(boom)" a blackout of every tube and window; one world lab merging every ladder, still climbing into the same dark; the camera never looks down until "Climb down.", then the city's lit windows and the people in them: everyone
- [x] Scaffold `src/cinema/songs/ladder/` (video `ladder-3d`), registered in `src/videos/index.ts` after `alarm-3d` (7ae925ea): video (10 sections, `sectionAt` as Nos. 10–16), palette `LD`, look `CLIMB`, copy.ts SHARED, EDIT.md, placeholder sections; tsc clean, frames render
- [x] Builder briefs `docs/progress/17-ladder-in-the-dark-briefs.md` (61ca85d0): ld-a intro + v1 (`ld-neon`, `ld-night`), ld-b hook1 + hook2 (`ld-ladder`), ld-c boss + v2 (`ld-figures`), ld-d loop + bridge (`ld-signs`), ld-e hook3 + outro; ports 5231–5235 (director 5230)
- [x] Kit (9cc2e638): the `neon` / `neonGold` / `enamel` lyric grounds in `kit/lyrics.ts` (constants `TUBE`, `BACKER`, `PLATE`): each word a glass tube (the hairline of Big Shoulders stroked round; phosphor-milky when off) on a wet blue-black backer (bolts, beads and rivulets catching the colour), striking at its t0 with a stutter whose steps each last about a frame at 30 fps (unlit → on → on → dim → on → dim → steady, checked frame by frame), a white-hot core, the spill on the backer and a modest halo in the bloom (a strong one bloomed into a blob); the cut-out flickers off when the line leaves. The narrator's spoken lines: Big Shoulders caps fired on a cream porcelain enamel plate (work-lamp hot spot, glaze band, ink keyline, bolt holes chipped to iron with rust bleeding down). `look.ts` CLIMB switched; the builders were told
- [ ] Builders: **ld-a … ld-e launched 2026-10-04 ≈19:15 PDT** (background agents of the main session, while No. 16's 9:16 release render finished; their notes go to `docs/progress/17-notes/ld-*.md`). Then director reviews in both aspects (round-2 notes), seams, release r1, phone cuts

Film seconds per builder (on screen): ld-a 43.7 (+ two heroes), ld-b 49.9 (+ the ladder), ld-c 31.2 (+ the climbers), ld-d 28.4 (+ the sign shop), ld-e 54.0 (incl. the 13 s coda and the end card).

## Director review log

- 2026-10-04 ≈20:05, ld-c's boss v1 and v2 v1 (snapshot c57a8627, review worktree `out/dir17` with its build served on :5230). Strong: the 80% badge, the flip to "1 IN 5 · IT KILLS EVERYONE", NATIONAL SECURITY with THEY WILL!, the Nixies. Notes sent:
  1. BETTER ME THAN HIM: upright and bigger; the "worse" arrow lands on a visible rival.
  2. The lyric covers the enamel caption in 16:9 at 85.6.
  3. The flip is edge-on on "Flip" in 16:9.
  4. PAYOUT fragments at the frame edge (69.9).
  5. The leaders and flags don't read (113.6).
  6. The calculator: plates behind CALCULATOR, the scientist only an arm, and a weak 9:16 frame.
- 2026-10-04 ≈20:50, ld-d's loop v1 and bridge v1 (snapshot d930391f, 16:9). Strong: Rich!, the staircase of PAYOUTs, the NOTICE "ONE LAB: NO MORE RACE." with STILL CLIMBING., NOW HIRING · APPLICANTS ALIVE → 0, the crew abreast. Notes sent:
  1. The lyric sits over the PAYOUT numerals in the loop (use 'high').
  2. "Right back here" in 16:9 loses the leading digits (B asked for a 16:9 darkShot fix).
  3. The merge reads tiny inside the ring.
  4. 147.6 looks like a downward angle (the camera rule).
  5. The crane into the black needs the sputtering `??` above.
- 2026-10-04 ≈20:40: github.com stopped resolving in DNS. Builders commit locally; the background watcher pushes main when it's back.
- 2026-10-05 ≈04:00, after the crash: every agent resumed. ld-c (boss, v2) and ld-d (loop, bridge) reported done; reviewed their final frames full size in both aspects and **accepted**.
- 2026-10-05 ≈04:30, full-film pass (snapshot 5fcd3dc3, 87 frames per aspect, every 3 s plus every seam). ld-e reported done. Fixed the seam at 124.8 myself (af99c832: v2's lyrics() goes 'high' after its end, so V4 rises out above the loop's line). Notes sent:
  - ld-a: the same seam fix at 68.66 in v1.ts; v1's 9:16 opening wide is a thin strip; lift the 1–5 s opening a little.
  - ld-b: hook 1's "nobody knows where the ladder ends" (≈43) is murky (needs the rungs fading into cloud with a `??`); hook 2's 9:16 opening (88) is mostly black.
  - ld-d: "still the dark" (≈142) is nearly black in both aspects.
  - ld-e: the coda's people read as mannequins; make them lamplit silhouettes, with diffusion.
- 2026-10-05 ≈05:30: ld-d's fix for "still the dark" (8dedaf85) and ld-e's coda silhouettes (669a201e) were reviewed and **accepted**. The kit fix 1d4c0f7c: with the 'high' placement an older line rises by its own height (9:16 at 143 no longer overlaps). C, D and E are done.
- 2026-10-05 ≈06:20: ld-b reported done (9062b166) and its fixes were **accepted**: hook 1's S4 now has the `??` column fading into the cloud, and hook 2's 9:16 opening is closer. One release blocker in ld-a's kit went to ld-a: a field of blocky red squares around hook 2's close `??` in 9:16 (≈109.6–110.2). The suspect is ld-night's low-res wet-roof mirror. Waiting on ld-a's final report.
- 2026-10-05 ≈05:40: ld-a reported done (0d954fca; the grit fix f29f6ae3 smooths the blocky glow). **Final full-film pass at 30d10550**, 92 frames per aspect: every builder's fix and every seam holds in both aspects (the brighter opening, hook 1's `??` column, the 68.66 and 124.8 hand-offs, the hanging fix at 143, the 142 ladder, the coda silhouettes, the end card). **Director sign-off.**
- 2026-10-05 ≈05:50: **release r1 rendering**: worktree `out/wt17` (detached at 30d10550, node_modules symlink, no caches needed), build `out/dist-rc17` served on 127.0.0.1:5183, `bash out/render-ladder-chunks.sh` (600-frame chunks, 6216 frames, both aspects; log `out/render-ladder.log`; rerun to resume). Phone highlight 68.5 s (the boss into hook 2). No. 18's builders were launched alongside it.

## Next step

**Release r1 is rendering** (see the last log line). When `out/render-ladder.log` says LADDER-RENDERED:
1. Check the joins: frame-difference across each chunk boundary in both finals, and spot-check a few frames.
2. `bash out/pkg-ladder-land.sh` and `bash out/pkg-ladder-port.sh` (phone cuts plus HLS to `out/films-site/ladder-in-the-dark/r1`, plus the 720p fallbacks in `public/films/`).
3. `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main` (never --force).
4. Catalog: No. 17 gets `minutes: 3.5`, `video: 'ladder-3d'` and a `film` block (r1 m3u8s, the 720p fallbacks, score 'ladder-3d').
5. Clean-worktree Vercel deploy (copy `public/films/*.mp4` and `.vercel/project.json`, symlink node_modules; `bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes` with the default PATH).
6. Verify live (playlists 200, the bundle contains `ladder-in-the-dark/r1`, playback in the browser), send the phone cuts, and write EDIT.md › Release and r2.

If the render dies: restart the preview (`cd out/wt17 && npx vite preview --outDir ../dist-rc17 --port 5183 --strictPort --host 127.0.0.1`) and rerun the script; it skips finished chunks.
