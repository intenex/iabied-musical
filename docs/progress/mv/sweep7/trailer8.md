# Trailer r8, the hero and the tiles: queue11 (mv7-trailer8, 2026-11-04)

## RESUME HERE

- **queue11 is armed** (detached, `out/queue/queue11.out`). It waits for queue10's `done` and then releases the homepage's media at the films' latest state, unattended. It can take a day to start; after that, about 8 to 11 hours of render, package and upload.
  - Log: `out/queue/queue11.log`. It has `ok`, `note` and `FAIL` lines and ends with `done` or `STOP <why>`.
  - Markers and step logs: `out/queue/queue11/`.
- **To rerun** (after a STOP, a reboot or a fix): `bash out/mv7dir/detach.sh out/queue/queue11.out bash out/queue/queue11.sh`. It skips the steps that are finished. The lock is `out/locks/queue11`.
- **What's left for the director** once it logs `done`:
  - Update `docs/progress/trailer.md`'s RESUME HERE: r8 is live, r7 is the rollback, and say where the hero is.
  - Offer the phone cuts: `out/trailer/site/r8/trailer-1280x720.mp4` and `-720x1280.mp4`, ~22 MB each.
  - Play the trailer once in each language and aspect.
- `out/trailer/build8.sh` (the 2026-11-02 draft for queue9's sha, never run) now refuses to start, and `r8-plan.md` says it's superseded. queue11 reuses that plan's cache analysis and its QA gates.

## What queue11 does (`out/queue/queue11.sh`, in the style of queue10.sh)

0. **Waits** for queue10's run (since its last `queue10 start` line) to log `done`, then for `out/locks/queue10` to go.
   - If queue10 logs `STOP`, queue11 logs STOP and exits.
   - The sha comes from `out/queue/queue10-sha.txt`.
   - It needs 30 GB free (r8 takes ~25). If there's less, it logs STOP; free some space and rerun.
1. **Moves r7's caches aside, once.** The 94 plates (47 film shots × 2 aspects) and their composed shots go to `out/trailer/archive-r7/` (`refs.tsv` lists them). Nothing is deleted.
   - `build2.py` caches a plate by its name, and a composed shot by edit fields. Neither key carries the film's code, so without this step r8 would reuse r7's pictures.
2. **Sets up a worktree and server.** `out/wt-trailer8` is checked out at the sha, with the same links queue10 makes. Then `tools/dev/cft.sh` runs and a no-reload server starts on **:5264**.
   - queue11 kills only a listener whose working directory is its own worktree. If any other process holds the port, it logs STOP.
3. **Cards** (`cards.ts`, en, ja and zh-Hans) are re-rendered only when one is missing or older than `cards.html`, `cards.ts` or the edit.
4. **Trailer r8:** `build2.py --edit tools/trailer/edit5.json --name trailer8`, both aspects.
   - en goes first and renders every plate (`--pages 3`).
   - Then a stale-frame scan of the 94 new plates (`tools/dev/stale-scan.py`). A flagged plate is re-rendered once. If its frames repeat, it's the film's own hold. If they differ, it logs STOP; `touch out/queue/queue11/stale.ok` to accept and rerun.
   - Then ja and zh-Hans.
   - Every master must run the timeline's length (149.99 s).
   - It logs a note if a narration line needed a new ElevenLabs voice-isolation clip. That happens only if a narration line's timing changed; the sfx kit is never regenerated.
5. **The hero and the tiles** are rendered in the worktree, from its own `tools/trailer/hero.py` and `previews.py`. Its `hero.json` says `rev: r8`, so the main checkout's tracked files stay clean while it runs.
   - A plan (`out/queue/queue11/hero-plan.tsv`) marks each hero plate and each tile as changed or not. "Changed" means the film's code (`src/cinema/songs/<film>`, `src/videos/<song>`) or the shared cinema code (`src/cinema` outside songs, `studio`) differs between main at the plate's time and the sha.
   - Unchanged hero plates are hard-linked in by name, so they're reused. Changed ones render fresh.
   - **The hero ships only if its loop has no hard cut that r6's loop lacks** (flash.py on both mezzanines, ±0.25 s). Otherwise it logs FAIL and `HERO_REV` stays r6. One film moving a cut into a hero shot can't block the trailer.
   - A tile ships only if `flash.py` finds no cut in it. Otherwise r7's tile is kept (FAIL line).
   - The shipped shots' new plates go into `out/trailer/plates`, and the ones they replace (every size, including the old 4K/1440p reuse plates) go to `out/trailer/archive-r7/plates-hero/`. A later hero.py run in the main checkout then starts from current plates.
   - After this step the server and worktree are removed; a rerun that has to build again makes them again.
6. **QA**, which STOPs on any of these:
   - `flash.py` finds a one-frame FLASH in any master;
   - a cut inside a shot that r7's lists (`out/trailer/qa5/trailer7*-cuts.txt`) don't have, within 0.25 s of the shot's edge (a sliver);
   - more black runs than r7;
   - `audit.py` on the mix: a peak above −0.5 dBFS, or more boundary click flags than r7's mix.

   A new cut further inside a shot is a `note` line to look at. To ship after a look: `touch out/queue/queue11/qa.ok` and rerun. To fix instead: change edit5.json (`trimHead`/`trimTail`/`in`), move that shot's `out/trailer/shots/<id>-*.mov` and the `trailer8*` masters aside, then rerun.
7. **Packages** `out/trailer/site/r8` with `package_trailer.sh trailer8 r8 {en,ja,zh-Hans}`. That is the script that made r7: `package7-*.log`, `out/trailer/build7.sh`.
   - The hero and the tiles are already beside them.
   - Every master file is checked, and nothing may be over 24 MB.
8. **Films site.** `out/trailer/site/r8` is rsynced into `out/films-site/trailer/r8` (the Dropbox films site, where r6 and r7 live).
   - **Cap:** if the site would hold 19,900 files or more, superseded trailer revs (never r8, nor the live trailer and hero revs) and music-video revs older than the catalog's live rev go to the Dropbox `out/films-archive`. They're moved, never deleted. If it's still over, it logs STOP.
   - It deploys with `python3 tools/mvqa/deploy-staged.py out/films-site iabied-films out/queue/queue11/films-staged.log 32 trailer/r8`, after waiting for any running `wrangler pages deploy` to end.
   - It retries each master, fallback, poster, tile and (if shipped) hero file until it answers 200.
9. **The site.**
   - `git fetch` and `git rebase --autostash origin/main` in the main checkout.
   - In `src/site/home/media.ts`: `TRAILER_REV = 'r8'`, `TRAILER_LENGTH` from the master (2:30), and `HERO_REV = 'r8'` if the hero shipped.
   - Also `index.html`'s og:image and twitter:image, `scripts/og-cards.ts`'s POSTERS, and `tools/trailer/hero.json`'s rev (when the hero shipped).
   - Then tsc, a commit of exactly those files, and a push (5 tries).
   - Then `bash render/show-release.sh site`. It checks for `SITE DEPLOYED` and that the live homepage's og:image says r8, deploying a second time if needed.
10. **Cleanup:** if the films site is over 19,000 files, it archives superseded trailer revs. It keeps r8 and the rollback r7, and keeps r6 unless the hero moved to r8. Then it logs `done` with the rollback: `TRAILER_REV = 'r7'` (and `HERO_REV = 'r6'`) plus a site deploy.

## The changed shots it picks up

- **The trailer:** all 47 film shots, both aspects.
  - r7's plates came from four older code states, from 2026-10-29 04:06 to 20:34 JST (r8-plan.md section 1). Every shot's own section has changed since: the 2026-11-02 plan found 1–24 commits per shot before queue9 and queue10.
  - Named visible changes include 04 `e-escape` and `b-queen`, 05 `e-news` and `e-cheat`, 08 `v-ship`, 10 `r-hours` and `r-sable` (9:16), 17 `r-corp` and `r-rungs`, 18 `c-stadium` and `c-world`, 12 `b-probes`, 01 `o-ice`, `v-tower` and `n-call` (9:16), and 04 `e-escape`'s NaN fix.
  - So queue11 re-renders all 94 plates and doesn't try to pick a subset.
- **The hero:** the plan run against today's origin/main (3371be24) marks **all 52 hero plates changed**. They date from 2026-10-28/29, and every film has had 10 to 51 commits to its own code since. queue10's sha only adds to that.
- **The tiles:** the plan marks **all 19 changed**. Their plates date from 2026-10-28, before the GPU-fence fix for stale frames. r5 to r7 copied the tiles forward without re-cutting them.
- **So, expected:** trailer r8, hero r8 and new tiles, all in `trailer/r8`. The site then reads both revs from r8, and r6 becomes archivable.
- **Sound, captions and cards are unchanged unless queue10 changes them.** The mix is rebuilt from `songs/*/timing.json`, `public/audio` and the translations at the main checkout, which queue10 leaves at its release sha. queue11 logs a note if the checkout's trailer inputs differ from the sha.

## The test (TEST=1, 2026-11-04)

`TEST=1 bash out/queue/queue11.sh` ran every step that doesn't need queue10's sha, against origin/mv7-base 30284a24. It took 15 minutes (18:19 to 18:34 local) beside queue9's upload, with one render process at a time.

- **The test edit:** the ending, 17.2 s. It has n-call (a sync shot), the title card and n-end, the `impact_b`/`braam_big` sfx, the c-end overlay and its captions. The cards are renamed `q11-*`, so the real cards weren't overwritten.
- **Steps 0 to 2:** the sha, the live revs (r7/r6) and the refs (the test's 4 plates; edit5.json lists 94) were all fine. The cards rendered. The server on :5264 came up on the test worktree, and `own_listener` (the cwd check) found it.
- **Step 4:** both draft masters ran 17.233 s. The stale scan flagged frame 129 of both n-call plates. The re-render repeated it ("the film's own hold"), so the stale path ran end to end.
  - Since then, a flag at the same frames in both aspects counts as the film's hold without a re-render. The classifier was checked on the test's data.
- **Step 5:** the plan marked 4 of 4 hero plates and 1 of 1 tiles changed. hero.py rendered a 2-shot test loop (2 s shots) at r8test: HLS for both aspects, posters and both loop MP4s, 22 files, no cuts. previews.py cut the sable-mini tile (4 files).
  - The real-mode cut comparison was unit-tested on r6's own loop: identical gives nothing new, an added cut is caught, and a missing baseline counts every cut.
- **Step 6 (QA):** flash.py, blackdetect and audit.py ran. Peak −1.62 dBFS, 0 click flags. The gate code compared against r7's lists; it doesn't STOP in TEST, since the test edit's shot offsets differ from r7's.
- **Step 7:** package_trailer.sh made `out/trailer/site/r8test` with 77 files (89 MB). It has the same layout as r7: `landscape/` and `portrait/` HLS, both fallbacks, both posters, `og-1200x630.jpg`, `hero/`, the loop MP4s and `previews/`. Nothing was over 24 MB.
- **Frames checked by eye:** the departure board (n-call), the title card, the end card with the "Where there's life… there's hope" caption, the hero poster (the moon) and the tile poster (the city).
- **Step 9's edits** ran on copies of media.ts, index.html, og-cards.ts and hero.json. The diff was exactly r7→r8, r6→r8, "r5 to r8", both og/twitter images and the posters. TRAILER_LENGTH stays 2:30.
- **Not run:** the films deploy, the 200 checks, the commit/push and the site deploy, by design. These are queue10's own commands: deploy-staged.py, `git push origin HEAD:main`, `render/show-release.sh site`.
- **Test outputs deleted** (about 0.9 GB) by exact path: the 4 test plates, 6 shot caches, the q11test masters, mix and captions, the q11-* cards, site/r8test, the audit PNG, and the test worktree and its lock.

## Decisions and open items

- **The hero rev:** the hero ships in r8, beside the trailer. A hero that fails its cut check stays r6 (FAIL line) instead of stopping the trailer.
- **Cards:** queue11 re-renders the cards only when one is missing or older than its inputs.
  - Today the real run will re-render them: `cards.html` (r6's caption plates) and `edit5.json` (r7's capStyle) both changed after the cards were rendered on 10-28/29.
  - The Latin faces are local files (`public/fonts`). The ja/zh CJK faces load from Google Fonts with an explicit `document.fonts.load` wait, as they did for r5 to r7.
- **The final 4K pass** is untouched. queue11 renders at 1080p (the user's rule).
- Nothing in queue11 needs the user's decision.
