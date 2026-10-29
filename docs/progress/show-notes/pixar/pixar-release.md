# pixar-release: the book films' release from main (resume note)

The release director's note for putting all 36 book films (src/show/scene-films.ts) live again from main's code: the
lip-sync work merged 2026-10-29 (3bd0d9c7 "Merge lips-r1": CMU phones, wav2vec2 phone timing, the lip peel, stress-timed
head accents; [pixar-lips.md](pixar-lips.md), [../../../research/lipsync-pro.md](../../../research/lipsync-pro.md)) and
everything else that landed for the toy look since the last book release (9e8a7639, 2026-10-21: the run-5 freeze
b1a79a09, re-pinned as P 2f18c131, book-14 at P2 44d1da03). The recipe: [pixar-keeper.md](pixar-keeper.md) › "The
release recipe". The user's bar: [../../pixar.md](../../pixar.md) › "THE USER'S VERDICT" (calm, natural, live-like beats
rubric scores; faces never scary; no camera jitter). 1080p only (1920x1080 and 1080x1920); no 4K until the user's final
pass.

## RESUME HERE (2026-10-29 ~23:10 UTC: the freeze moved to F2; the re-pin is running)

- **F2 = 969ef922** (the director's call at ~22:20 UTC: lips-r2 in, anim-r1 out). F = ff869f2c was the first freeze.
  **Live = 44d1da03.** Trees: out/wt-props = F on :5188, out/wt-k2 = F2 on :5190, out/wt-rel = live on :5189 (all three
  `vite build` + `vite preview` of their dist); out/wt-kdev = the commit tree (readback writes into it).
- **F vs F2 is mouth-only, proven:** the toy diff is lipsync.ts, speech-align.ts, a face-rig.ts comment and two
  cmu-lexicon keys ("fifteen", "four": no line's word text, so acting.ts STRESS_TIME never sees them); lipsyncAt feeds only
  perform.ts's face-channel block. lipstrace/lipsdiff F vs F2: mouth channels differ on ~8,000 of 45,902 frames (the
  intended lips-r2 changes). `<B>/tools/ident.mts` (camAt every 0.2 s, every actor's rigid head points every 0.5 s, both
  aspects, all 36 films) F vs F2: 16,000 cameras and 142,384 head points IDENTICAL (`<B>/ident/identcmp.txt`). So gate 1's
  body and camera results at F carry over to F2.
- **Gate 1 (finalqa5 vs live, qadiff), done at F for 01 16 19 14 10 12 02 05 11 13 15 and at F2 for 18:** no new
  teeth, lips, lids, skin, pop, head-whip, snap, strobe or hidden-face regression. NEW items judged at full size and
  accepted: 10's door foregrounds and Okafor's fingers at his robe (the 10 camera changes, accepted classes); June's
  cardigan "cracks" of 6-9 px at 720p in 01, 11, 12, 15, 16, 18 (invisible at full size, `<B>/chk/b12-crack.jpg`,
  `b16-crack.jpg`); 16 45.50 the brow rub's hand (acted); 19 59.88 Ada's hand in the new 9:16 wide; 13 2.70 a 9.0 rad/s head
  turn in the 9:16 walk (the threshold); 11 44.25 Felix's arm in the table, off frame. Running: `<B>/tools/lane2.sh`
  (log `<B>/qa/lane2.log`) the full QA of the other 25 films at F2 and live; lane 3 (`<B>/qa/lane3.log`) the face kinds
  (skin, cloth, teeth, lids, lips, iris, strobe, snap) of the 11 at F2.
- **Gate 2 (lips by eye):** lips-r1 at F natural and accurate, a frame's lead by design; lips-r2's clips fix the pressed
  lips on "In 2015" (02 17.6-18.9) and the syllabic l of "people"; full size at F2: Felix's "AI" (01 16.9-17.0) and "a.m."
  (21.8-21.9) read as excited and natural, as live's: the "AI" accent is left as it is. Parked for the lips builder:
  Felix's "Fine." (01 82.0-82.2) releases the f bite about 3 frames into the hiss.
- **Next:** the re-pin at F2 (`readback.sh out/wt-k2 5190 969ef922 <all 36>` from out/wt-kdev, log `<B>/rb/log.txt`), the
  recipe's checks, genapproved.py, P on main, finaldiff P vs F2 = 0 moved, then the renders from P (each film's live rev
  + 1, `<B>/revs.txt`), while the QA, the live-vs-F2 finaldiff (`<B>/tools/fd.sh`) and the lips review finish. Nothing
  deploys until every gate passes.

## The start (2026-10-29 ~17:00 UTC; superseded by the RESUME HERE above)

- **F = ff869f2c** (origin/main when the release started; the toy code since is unchanged by the site commits after it).
  **Live = 44d1da03** (P2: every film's live render is P 2f18c131's code, book-14's P2's; P2 = P + 14's pins, so one tree
  at 44d1da03 stands for all 36).
- **Trees and ports (mine):** out/wt-props at F, built (`vite build --outDir $PWD/dist`), `vite preview` on :5188;
  out/wt-rel at 44d1da03, built, `vite preview` on :5189; out/wt-kdev = the commit tree. Not mine: :5240/:5241,
  :5260-:5264, :5292, out/wt-release2, out/i18n, out/queue, out/trailer (the main session's music-video queue,
  out/queue/mv-queue.log, finished at a "done" or "STOP" line).
- **Scratch:** `<B>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/182719fa-16a0-4fd8-9b98-69414f0be436/scratchpad/book-release`
  (`tools/lane.sh` the QA lane, `tools/wait-lane.sh` its waiter, `tools/pair.sh` + `tools/lipsq.sh` the live-vs-F
  lip-sync pairs, `qa/{F,live}` the finalqa5 outputs, `lips/` the pairs).
- **The last release's QA baselines are gone** (they were in a cleared scratch), so the baseline is a fresh finalqa5 of
  44d1da03 with the same QA code (render/toy-qa.ts and qa.ts are unchanged since 44d1da03): `tools/lane.sh` runs each
  film at F, then at live, one job at a time (the main queue's GPU rule), CROPS=6; then
  `python3 tools/toyqa/qadiff.py <B>/qa/live <B>/qa/F <films>`.

**Steps, in order (state per step as it goes):**
1. Gate: full QA of F and live, all 36 films, both aspects; qadiff live -> F; every NEW/WORSE item judged at full size. RUNNING.
2. Gate: lip-sync by eye, live vs F, full size, both aspects (pairs in `<B>/lips/`): Felix's stressed "AI" at the jaw
   maximum (01 16.82, 10 13.16, 11~balance 9.36), June's closes (01 39.6-44, 19 50.2-56.4), 16 29.4-32, 01 81.5-87.8. RUNNING.
3. Gate: `tools/toycam/finaldiff.sh` live (:5189) vs F (:5188), SHOTS = out/wt-props, all 36 films; judge every moved
   shot (contact sheets of F, full-size checks).
4. Re-pin at F (readback.sh from out/wt-kdev, released.json, genapproved.py, the recipe's checks: no plans file empty,
   every dropped pin's shot gone, masters = 2 x establish/wide shots, 14's establish unchanged), commit P, finaldiff P vs F
   = 0 moved.
5. Release once mv-queue.log is finished: `bash render/show-release.sh worktree P`, `render/queue.sh A P <id:rev…>`
   (each film's live rev + 1; out/films-site and the films-archive both hold earlier revs), `render/release.sh`.
6. Films-site cap: 18,217 files at the start; the 36 new revs add ~2,690 and the main session's 01/16 release ~724, so
   before the films deploy move the round-2 music-video folders (catalog.ts's older rev of each song; never a live rev)
   to `/Users/intenex/Dropbox/code/iabied-musical/out/films-archive/<dir>/<rev>`. Keep book-01/r5: tools/mvqa's release
   scripts check that `out/films-site/book-01/r5/landscape/master.m3u8` exists before they deploy.
7. Live checks (bundle revs, masters 200), released.json's live = the release commit, phone cuts, cleanup.
