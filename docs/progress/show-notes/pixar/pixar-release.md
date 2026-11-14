# pixar-release: the book films' release from main (resume note)

The release director's note for putting all 36 book films (src/show/scene-films.ts) live again from main's code: the
lip-sync work merged 2026-10-29 (3bd0d9c7 "Merge lips-r1": CMU phones, wav2vec2 phone timing, the lip peel, stress-timed
head accents; [pixar-lips.md](pixar-lips.md), [../../../research/lipsync-pro.md](../../../research/lipsync-pro.md)) and
everything else that landed for the toy look since the last book release (9e8a7639, 2026-10-21: the run-5 freeze
b1a79a09, re-pinned as P 2f18c131, book-14 at P2 44d1da03). The recipe: [pixar-keeper.md](pixar-keeper.md) › "The
release recipe". The user's bar: [../../pixar.md](../../pixar.md) › "THE USER'S VERDICT" (calm, natural, live-like beats
rubric scores; faces never scary; no camera jitter). 1080p only (1920x1080 and 1080x1920); no 4K until the user's final
pass.

## RESUME HERE (2026-10-31 ~13:00 UTC: release 2 and book-01 r9 live; release 3 waits on anim-r2)

- **Live:** all 36 at release 2 (scene-films.ts de3dbf51, rendered from P3 7defc9c1). book-01 is at r9 (2aee2a8c, from P4 6fafaf08). In `tools/toycam/released.json`, every film's live is 7defc9c1 and book-01's is 6fafaf08.
- **The films site holds only the live revs now,** plus book-01's r8 (the r9 rollback) and r5 (tools/mvqa's deploy check). Release 1's revs and older are in the Dropbox `out/films-archive/<film>/<rev>`, so a rollback moves them back first.
- **Next: release 3, from branch `anim-r2`** (June and Felix round 2, each item behind a switch; its record is in pixar-anim.md on that branch). Run it once the branch is merged, through the same gates as release 2 (the sections below; the recipe in [pixar-keeper.md](pixar-keeper.md) › "The release recipe"):
  1. The freeze F5 is the merge.
  2. The full QA of all 36 at F5 and at live. Release 2's baselines were in a session scratchpad that is gone (`<B>`), so run the live baseline afresh: finalqa5.sh at 7defc9c1, and at 6fafaf08 for book-01.
  3. The camera finaldiff from live to F5, then the re-pin P5.
  4. The renders at 1080p: `render/queue.sh` from out/wtshow on :5182, each film at its live rev + 1 (book-00 r8, book-01 r10, …). That's about 10 h.
  5. Stale-scan the masters, run `render/release.sh`, and set released.json's live to P5.
- **Room first:** queue5 left the films site at 11,626 files on 2026-10-31 (13:09 UTC), and its 15-film release brings it to about 17,000, against Cloudflare's 20,000. Release 3 adds about 2,700 and mv-sweep-6's two films about 900, so count and archive before the renders write into out/films-site. Move the music videos' rollback revs or superseded book revs, never a live rev, and keep book-01/r5 (docs/13-handoff.md, the file caps).

## 2026-10-30 ~13:15 UTC: release 2 is LIVE (history)

- **Release 2 is live:** scene-films.ts de3dbf51 (all 36 at release 1's rev + 1: book-00 r7, book-01 r8, book-02 r6, ...
  `<B>/revs2.txt`), rendered from P3 7defc9c1 (the re-pin at F3 c2ad3f7c: anim-r1 on top of release 1); films deployed,
  the site deployed from de3dbf51. Checked: release.sh's fixed bundle check 36 ok; the live bundle holds all 36 revs;
  all 72 masters answer 200. All 72 masters stale-scanned: only the films' own holds (06 217, 00 6/44; stale-verify
  0.00-0.02). released.json: commit c2ad3f7c, live 7defc9c1 for every film.
- **book-01 r9 is live (2026-10-30 ~14:00 UTC):** Felix's new take of "A fleece vest!" (691c8226, the line 24.39-28.00, so
  everything after 28 s is 0.19 s later). speech-align.ts regenerated for it (90de3491: phonealign.py book-01 added the new
  clip's CTC letters to out/cache/phonealign/ctc.json; speechalign.mts re-fitted the 21 book-01 lines, no other film's
  entry changed); book-01 re-pinned at 90de3491 (P4 6fafaf08: its 38 pins after 28 s moved +0.19 s, otherwise identical;
  finaldiff P4 vs F4 0 moved); the full QA of book-01 at F4 against release 2: no face, teeth, lid or lip item; the
  body items move with the new line's acting (a hand reaching at the 9:16 frame's edge at 36.33, June's turn off screen
  at 37.5, cardigan and hand-at-side items not visible at full size). scene-films.ts 2aee2a8c, site from 2aee2a8c (it
  serves the new timing), masters 200; phone cut out/scenes/book-01_r9_540p.mp4. book-01~why-quit's timing changed only
  its generatedAt (no re-render). released.json: book-01 commit 90de3491, live 6fafaf08.
- **The live revs and the ones before** (keep both): release 2 (de3dbf51) and release 1 (c461302b: book-00 r6, book-01
  r7, ...). The revs before release 1 are superseded twice and can be archived when the films site needs room (it holds
  17,930 files; book-01/r5 must stay for tools/mvqa's deploy check).
- **Open (for the lips builder):** Felix's "Fine." (01 82.0-82.2) releases the f bite about 3 frames into the hiss. (Fixed on branch `anim-r2`, switch `fvhiss`, with the other parked items: [pixar-anim.md](pixar-anim.md) round 2.)

## 2026-10-30 ~10:30 UTC: release 2 rendering; its gates passed (history)

- **Release 2:** F3 = c2ad3f7c (anim-r1 merged at fe6b6b7b), re-pin P3 = 7defc9c1 (36 read-backs at c2ad3f7c, all checks
  clean; the pin tables unchanged: 599 the same). Renders since 08:45 UTC from out/wtshow (P3's build, :5182), queues
  E F G H (`<B>/tools/rq2.sh`, lists `<B>/rq{E,F,G,H}.txt`, revs `<B>/revs2.txt` = release 1's rev + 1: book-00 r7,
  book-01 r8, ...). To resume: rerun `bash <B>/tools/rq2.sh <Q> <B>/rq<Q>.txt` for an unfinished queue (lists disjoint).
- **Gates (release 1 = the baseline, `<B>/qa/F2` or `<B>/qa/F2face,<B>/qa/F`):** the full QA of all 36 at F3
  (`<B>/qa/F3`, diffs `<B>/qa/diffs3.txt`): 47 NEW/WORSE, all accepted classes (22 cardigan cracks/slivers, invisible at
  full size, 16 54.6's checked; June's hand 1 cm on the laptop in 16, 10, 13~ai-checks-ai, 04~real-case; 01 64.73 a finger
  at the frame's edge; off-screen elbows; 06's walk-away face-away; a 1.5 deg sub-frame head turn in 10's 9:16; strobe 3.0
  and snap 3.6 px; 13 1.9 June's hand at her coat in the dark wide, not visible); no teeth, lid, lip or face item. The
  camera finaldiff P vs F3 (`<B>/fd3`): no recut; 6 shots move 3.1-4.2 cm (the head drag), the rest under 3 cm.
- **Then:** all 36 packaged, stale-scan the 72 masters (`tools/dev/stale-scan.py`, then `stale-verify.mts` on flags),
  `git pull --ff-only` in the main checkout, `bash render/release.sh "<why>" $(cat <B>/revs2.txt)` (its bundle check
  now reads every script, 3e575a99), live checks, released.json's commit c2ad3f7c (set in P3) and live = 7defc9c1.
  The films site will hold ~18,100 files: no archiving needed (keep each live rev and the one before).

## 2026-10-30 ~08:00 UTC: release 1 is LIVE (history)

- **Release 1 is live:** scene-films.ts c461302b (all 36 at live rev + 1: book-00 r6, book-01 r7, ... `<B>/revs.txt`),
  rendered from P 0f0578a7 (the re-pin at F2 969ef922), films deployed to iabied-films, the site deployed from 270dad24
  (contains c461302b). Checked: the live bundle (the scene-films map now sits in the Header chunk, not main-*.js) has all
  36 new revs; all 72 masters answer 200. released.json's live = 0f0578a7 for every film.
  - render/release.sh's bundle check printed "FAIL bundle lacks" for all 36: since launch-r1's per-page code loading it
    greps only main-*.js. To fix (after the running release.sh ends): grep every JS asset index.html lists.
  - One stale frame was found and fixed before the deploy: book-16 1920x1080 frame 1280 (42.67 s; stale-verify 1.53),
    re-rendered and re-packaged (the stale package and master moved to out/held/stalegrab-*). book-06 217 and book-00 6/44
    are the films' own holds (stale-verify 0.00-0.02). All 72 masters scanned (`<B>/rel/stale.jsonl`).
  - Films site: the 19 round-2 music-video folders moved to Dropbox out/films-archive (6,794 files); 15,386 files at the
    deploy. Phone cuts: out/scenes/<id>_<rev>_540p.mp4 (release.sh, still writing at 08:00 UTC).
- **Release 2 (the coordinator's ask, 07:45 UTC):** F3 = origin/main at or after fe6b6b7b (anim-r1: head drag, walk rise,
  hold creep, finger wave; docs/progress/show-notes/pixar/pixar-anim.md, its accepted items: cardigan slivers, June's hand
  1 cm onto the laptop, 9:16 framing lines, two off-screen elbow flags). The same gates against release 1: the baseline
  QA is release 1's own (`<B>/qa/F2` for 25 films; for 01 16 19 14 10 12 02 05 11 13 15 the pooled `<B>/qa/F2face,<B>/qa/F`),
  the camera finaldiff P (live) vs F3, the re-pin at F3, renders at 1080p, archive (keep each live rev and the one
  before), deploy.

## 2026-10-30 ~04:00 UTC: P committed, renders running, gates 1-2 passed (history)

- **P = 0f0578a7** (the re-pin at F2 969ef922, on main): 36 read-backs at 969ef922 (no empty plans, masters = 2 x
  establish/wide shots, 14's afddeb2e establish kept), genapproved round-trips (589 entries the same, 10 only renumbered
  in 04 and 11, hand pins numerically identical); finaldiff P vs F2 on 04, 11, 01 both aspects: 0 cameras moved, px 0.00.
- **Renders** (since 00:02 UTC) from out/wtshow (P's build) on :5182: `<B>/tools/rq2.sh` queues A, B, C (lists
  `<B>/rqA2.txt`, `rqB2.txt`, `rqC.txt`; log `<B>/rel/log.txt`, per-run output `<B>/rel/<Q>-run<n>.out`; each reruns
  render/queue-served.sh, which skips packaged films). book-01 r7 and book-10 r4 were packaged by hand (render/hls.sh)
  after rq.sh's first watchdog killed a healthy HLS step (fixed in rq2.sh: HLS and master activity count, 45 min).
  To resume after a crash: `bash <B>/tools/rq2.sh <Q> <list>` for each queue whose films aren't all packaged (lists are
  disjoint: never run one film in two queues). The revs are `<B>/revs.txt` (each live rev + 1).
- **Gate 1 PASSED:** the full QA (finalqa5, both aspects) of 11 films at F and 25 at F2 against fresh live (44d1da03)
  runs, plus the face kinds (skin, cloth, teeth, lids, lips, iris, strobe, snap) of those 11 at F2: no new teeth, lips,
  lids, skin, pop, head-whip, snap, strobe or hidden-face regression; counts mostly fall (06 head-whip 8->0, 08 8->4, 13
  twin-hands 5->0, 16 strobe 2->0 ...). Judged at full size and accepted: 10's door foregrounds and Okafor's fingers at his
  robe; June's cardigan "cracks" (6-9 px at 720p, invisible); 07 24.0's one-sample top-through-cardigan (not visible);
  08 18.4 Felix's tee at his sleeve in a small 9:16 wide (not visible); 09~speed-limits 14.1 June's arm in a mug off frame;
  11 44.25 Felix's arm in the table off frame; 16 45.5 the brow rub's hand; 19 59.9 Ada's hand in the new 9:16 wide;
  13 2.70 a 9.0 rad/s turn in the 9:16 walk; 2-5% prop occluders in 9:16. Logs `<B>/qa/diffs.txt`.
- **Gate 2 PASSED** (lips by eye; see below). **Gate 3** (finaldiff live vs F2, `<B>/fd/`, `python3 <B>/tools/fdsum.py
  <B>/fd 5`): the main films are done and every move past 5 cm or recut is an intended change (MOVE_CUT sitSettle in 04,
  09, 16; LOOK_CUT 06; 04's close cut; 10's establish, OTS two-shot, held 9:16 wide and reaction cuts; 13/11 9:16 reaction
  cuts; 18's 9:16 establish, wide and closing close; 19's laugh close +12 cm and final 9:16 wide; 01's 9:16 wide;
  WIDE_WHOLE.widenPort's wider 9:16 wides; PHONE_READ in 11, the letter reads in 17/19). The sides are running.
- **Then:** finish gate 3 (the sides), wait for all 36 packages, archive the round-2 music-video folders (`<B>/tools/
  archive.sh --do ...`, only with no `wrangler pages deploy` running; never book-01/r5), `git pull --ff-only` in the main
  checkout, `bash render/release.sh "<why>" $(cat <B>/revs.txt)`, live checks, released.json's live, cleanup.

## 2026-10-29 ~23:10 UTC: the freeze moved to F2 (history)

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
