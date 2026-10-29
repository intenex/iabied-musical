# pixar-release: the book films' release from main (resume note)

The release director's note for putting all 36 book films (src/show/scene-films.ts) live again from main's code: the
lip-sync work merged 2026-10-29 (3bd0d9c7 "Merge lips-r1": CMU phones, wav2vec2 phone timing, the lip peel, stress-timed
head accents; [pixar-lips.md](pixar-lips.md), [../../../research/lipsync-pro.md](../../../research/lipsync-pro.md)) and
everything else that landed for the toy look since the last book release (9e8a7639, 2026-10-21: the run-5 freeze
b1a79a09, re-pinned as P 2f18c131, book-14 at P2 44d1da03). The recipe: [pixar-keeper.md](pixar-keeper.md) › "The
release recipe". The user's bar: [../../pixar.md](../../pixar.md) › "THE USER'S VERDICT" (calm, natural, live-like beats
rubric scores; faces never scary; no camera jitter). 1080p only (1920x1080 and 1080x1920); no 4K until the user's final
pass.

## RESUME HERE (2026-10-29 ~17:00 UTC, started)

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
