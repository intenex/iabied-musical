# Start here: handoff for a new session

This is the one page a fresh Claude session (any account, any machine) reads to keep working on the IABIED musical with full context. It covers the user's rules, the status of every song, the open threads, and the exact production playbook. Everything a session learned that isn't obvious from the code is written here or in the docs it links. **Nothing lives only in one session's memory.**

## START HERE ON A NEW ACCOUNT (written 2026-11-01 16:55 UTC; updated 2026-11-08 02:30 UTC, sweep 8 finished)

**Now (2026-11-08 02:30 UTC, sweep 8 finished; the account that ran it stopped at 94% weekly, then its week reset at 16:00 UTC Nov 7, so it reads 2% with a new week to Nov 14 16:00 UTC; the 95% stop was for the old week, and what to spend now, on any account, is the user's call):** the user gave 22 notes and asked for a hill climb on the music videos and the site only (June and Felix's animation is out of scope; it will be replaced). Brief with every note verbatim: `docs/progress/mv/sweep8/brief.md`. **Everything has finished: every agent's work is merged, all 59 release jobs are done (all 19 films in English, Japanese and Chinese), and trailer r9 and hero r9 are live. Nothing that needs a session is running.** The user has said more feedback is coming: it goes first. The open question to the user: fix the language films' text defects (item 8 below) now, or leave them. That session's transcript: `~/.claude/projects/-Users-intenex-Dropbox-code-iabied-musical/c6649aa9-e1e7-43b8-b3cf-c0ffbd3c4be8.jsonl`.

- **Live:** the subtitle fix; hls.js everywhere but Apple browsers (Chrome's "maybe" for HLS had put it on its built-in player); 120 s+ buffers, retries, a watchdog; site fixes (`docs/progress/site-critic.md`); 演化 and 伙计 in Chinese; 相棒 in Japanese. Every English film's sweep 8 version is on Cloudflare and in `src/content/catalog.ts` (all English jobs finished by 05:07 UTC Nov 7), and so is every ja and zh-Hans film (`src/i18n/film-revs.json`; the last, No. 16 zh-Hans, at 20:48 UTC Nov 7). The site loop's last deploy (23:09 UTC Nov 7, from b4e9e826c) carried the last catalog commit to the live site.
- **Merged on main and released in all three languages:** every film's sweep (`docs/progress/mv/sweep8/NN.md`: defects, changed ranges, what's left), the real hand (`hands.md`), word timing corrected in all films (`sync/README.md`), translated on-screen words in ja and zh-Hans (`docs/progress/i18n-films.md`, `i18n-ja.md`, `i18n-zh.md`, `ja-reader.md`, `zh-reader.md`; add a language: `docs/i18n-add-a-language.md`).
- **The release queue:** `bash tools/mvqa/rolling.sh status` (needs `GATE=warn LANES=2 WORKERS=3 bash tools/mvqa/rolling.sh start` after a reboot or a kill; it resumes). Jobs: `out/queue/rolling.txt` (every film in English first, then ja and zh-Hans), log `out/queue/rolling.log`. A failed job logs FAIL and the queue moves on; to retry, `rm out/queue/rolling.state/<line>-<lang>.failed` and it reruns on the next `start`. All 59 jobs on 40 lines are done and none failed. The daemon still runs, idle (pid `out/queue/rolling.pid`), and starts any line appended to `rolling.txt` (`<NN> <sha> [en] [ja] [zh-Hans]`). `out/queue/merge.sh <branch> "<message>" [NN ...]` merges to main from `out/wt-director` and moves unstarted jobs to the new sha; never start a language job from a sha missing a merged film. Copies of `merge.sh`, `requeue.py` and `push-main.sh` are in `tools/mvqa/`, in case `out/` is lost.
- **Site deploys (2026-11-07 00:45 UTC):** Vercel refused the site: `Too many requests - try again in 24 hours (more than 5000, code: "api-upload-free")`, the free plan's daily file uploads, reached by 18 deploys in 14 h. An `--archive=tgz` upload is refused too. So films go to Cloudflare and the catalog to main as usual, but the live site stays behind until a deploy gets through. While `out/queue/site-defer` exists, jobs skip the site step and `tools/mvqa/siteflush.sh` (`bash tools/mvqa/siteflush.sh start` after a reboot; pid `out/queue/siteflush.pid`, lines tagged `[site]` in `rolling.log`, output `out/queue/siteflush.log`) deploys origin/main under the deploy lock, at most every 3 h, trying hourly while refused. A deploy carries every commit before it. It removes the flag and exits when the queue has ended and the site has all of main. The trailer's own site step isn't deferred and can stop while the limit holds (its commit is on main by then, so the loop deploys it): rerun its command to finish its checks. The limit lifted about 4 h after the first refusal: the loop's deploy got through at 04:35 UTC (site from f7184032b), so "24 hours" is the most it can last, not what it lasted. A job copies `patchrelease.sh` once at its start (`$OUT/patchrelease.run.sh`) and every retried pass runs that copy, so a fix reaches only jobs that start after it lands on the main checkout; a job already running fails the old way (Nos. 12, 13 and 01 did, with films and catalog already released, and were moved to `.done` by hand). **The loop has ended** (02:09 UTC Nov 8: every job done, the live site has all of main) and removed the flag, so jobs deploy the site themselves again, one deploy per job. Before queueing more than a few jobs, `touch out/queue/site-defer` and `bash tools/mvqa/siteflush.sh start` again, so a dozen jobs cost a few site deploys, not a dozen.
- **Trailer r9 is live** (17:03 UTC Nov 7, site from 29dc91ba2; rollback `TRAILER_REV = 'r8'` and a site deploy). All three languages and both aspects played through hls.js with no stalls or fatal errors, and the site's own player streams `trailer/r9/landscape/v1080`. Its log's `FAIL playback check` at 17:03 was the check's bug, not the trailer's: `tools/mvqa/hlsplay.mts` opened the films site's root, which has no page; fixed. Its note that the bundle didn't show "r9" was false too: the minifier writes `${t}/r9`. `c-yes` now shows YES lit (the user's note). Its note about a cut 0.16 s from the end of `c-board` is harmless: the board cuts to the Earth on the film's own cut and `c-earth` continues the same take. Tiles are at r9.
- **Hero r9 is live** (18:54 UTC Nov 7, site from 165d0e36b; rollback `HERO_REV = 'r8'` and a site deploy). It was the trailer's one FAIL: the trailer kept the hero at r8 ("new hard cuts windows.py can't clear in lightsout"), because No. 01's lights-out take now starts at 126.29 (was 126.02) and still ends at 129.78, so it lasts 3.49 s, while the hero's window at speed 0.67 needs 3.57 s. `tools/trailer/hero-r9.sh` (a one-off job, finished) played the window at 0.62 from 126.367, found no new hard cuts in either aspect, byte-matched all 36 hero files on the films site, checked the bundle and played the loop through hls.js. At 02:15 UTC Nov 8 the homepage streamed `trailer/r9/hero/landscape` at 1080p. Lesson from its one stop: a tool that runs ffmpeg inside a `while read` loop eats the list unless it gets `< /dev/null`.
- **Failure watcher (each session starts its own):** `bash tools/mvqa/watch-queue.sh`, as a background command. It only reads, and it exits, which wakes the session, on a real failure in the queue, the trailer, the hero job or the site loop, when everything has finished, or after 30 h; its header says what each exit means. It dies with the session that started it. It exited `ALL FINISHED` at 02:10 UTC Nov 8, so nothing is left to watch: start it again when new jobs are queued.
- **If the Mac reboots:** only the idle queue daemon is lost. Restart it with `GATE=warn LANES=2 WORKERS=3 bash tools/mvqa/rolling.sh start` when jobs are queued. The keep-awake has exited, since nothing unattended is running.
- **Not finished, ranked:**
  1. No. 17's second pass was gated and merged (mv8-17c): its GL render was checked on 50-70 s only, and defect #33's fix in 16:9 only: spot-check 9:16 at 191.67-191.8 in the released master.
  2. No. 13's master for English lost its dev server briefly during a dry run (job 2): spot-check 9:16 for red error text or stale frames.
  3. No. 07's 9:16 comb was done on stills 4 s apart; left: a card edge past the frame at 58.9-59.4, "But would" crossing a handle at 148-150 (`07.md`). No. 16: mouths stiff, the official's face dark at the desk (`16.md`).
  4. `mv8-12b`, `mv8-15b`, `mv8-07b` skipped some gates at WRAP UP: each record's top says which.
  5. A human native reader for the items in `zh-reader.md` and `ja-reader.md`.
  6. Real device checks: an HDMI TV, AirPlay, iPhone. The playback lab can't prove these; Chrome's built-in player was the best-supported cause, never reproduced (`docs/progress/site-player.md`).
  7. Posters and tiles are English in other languages.
  8. Language gates: `GATE=warn` releases a language film even when its text gate fails, so read every `note gate` line in `rolling.log` when the queue ends (the reports are in `out/i18n/audit/<lang>/<video>/report.json`). All 19 reports are read (the last three at 02:15 UTC Nov 8). **Small real defects, already released:** English left on screen: No. 01 ja "1 YEAR" (v2 83), No. 12 ja "1 MACHINE" (v3 119), No. 04 ja and zh-Hans the source line "src: OpenAI & Hugging Face statement, Jul 2026" (v1 56; decide whether a source line stays English). Ink past a canvas or printed border: No. 07 ja "？", "人", "）" (63 px at most, `hopes/sections/coda-art.ts:105`), No. 13 zh-Hans "！" (`heroes/ft-chorus.ts:1049`), No. 14 ja and zh-Hans "95" (`pc/sections/v3-plans.ts:933`), No. 10 ja and zh-Hans four figures (`sixteen/sections/intro-plate.ts:350`), No. 12 ja and zh-Hans the fireworks title (`heroes/wd-print.ts:1913`), No. 15 ja "18フィート" (`heroes/gd-print.ts:281`), No. 02 ja and zh-Hans two labels by 7-8 px (`andyet/sections/v2-paper.ts:149`), No. 18 ja "ろ！" and zh-Hans "它！" past the card's canvas by 7-8 px in 9:16 (`heroes/sd-cards-picture.ts:252`), No. 16 zh-Hans "沉" past the canvas by 28 px and "这艘船 ·" across the drawn border by 15 px in 16:9 (`heroes/al-gauge.ts:1694`, `:1569`). **False alarm:** No. 05 in both languages (the code panel caught mid-typing; code stays English on purpose). None of these was checked on screen yet: look at each in its released master first. The queue has ended, so they can be fixed together (the user hasn't said whether to now): fix, merge, then append one job per film and language to `out/queue/rolling.txt`, with the site deferred as in "Site deploys" above. That's 17 film versions across 11 films.
  9. No. 13's language films were cut from d0139903, before the native readers' edits: re-render them if those edits matter there.
  10. The offline review kit (`~/Desktop/IABIED Review`) was refreshed at 02:20 UTC Nov 8 with every film's sweep 8 English master (19 songs, 37 scenes, 111 files). Its 30-minute job isn't running, so rerun `python3 tools/offline/review-kit.py` after each release (it clones, so it costs no disk).
- **Director's desk:** `out/wt-director` (detached). The sweep 8 builders' worktrees are gone: their staged and untracked files were all already in git history, and their branches are pushed.
- **Storage (the user's session-end rule), done at 02:20 UTC Nov 8:** removed 42 superseded English masters from `out/release/mv` (17 GB: every master in `9b67c96d`, `3a21a128`, `9e4ae66f`, `patch-b14cc662-j1` and `-j2`; each had a newer master of the same film and aspect, the one `tools/mvqa/masters.py` picks as a patch's base) and four finished worktrees (`wt-mv8-{09,15,16,18}`, 1.5 GB). The review kit's refresh released its clones of the old masters. `out/` went from 202 to 184 GB, and free disk from 168 to 186 GiB. **Kept on purpose:** the newest master of every film, language and aspect (114 files, 50 GB: patch bases and the review kit's source); `out/i18n` (`sites/` and `films/` are the language and clean-cut deploy sources, `masters/` the clean cuts' bases, `audit/` the gate reports for item 8); `out/trailer` (its own cleanup kept r9's shots and plates, plus local copies of site revs r2, r4 and r8); `out/review` (sweep 8's before/after clips, for the user's feedback); `out/wt-rolling-commit` (the daemon's). `git grep` a folder's path before removing it. **Keep** `public/.cache/al-people/{f75bb76f,b29e84a6,ac0eefce}` and `public/.cache/sd-people/a80679fd`.

**Paste-ready prompt for another session:** "Continue the IABIED musical from ~/code/iabied-musical (never use git in ~/Dropbox/code/iabied-musical). Read CLAUDE.md and the top 'Now' section of docs/13-handoff.md. Sweep 8 is finished and everything is live in all three languages; nothing unattended is running. If you queue release jobs, start `bash tools/mvqa/watch-queue.sh` as a background command: it wakes you if they need attention. My newest feedback comes first, then work through 'Not finished' on the music videos and the site; June and Felix's animation is out of scope. Opus for every agent. Never run pgrep -fl or ps e, never print .env.local, Chrome for Testing only, kill only your own PIDs."

**Earlier (2026-11-04 21:50 UTC, the THIRD account; SWEEP 7 IS COMPLETE, everything is live, nothing is running; weekly 86% used, resets 2026-11-08 07:00 UTC):** The round the user asked to finish (02:00 UTC Nov 4: "finish all outstanding items and deploy the latest versions of everything") is done. No builders, queues or agents are running. What's live:
- **All 19 films** at sweep 7's final heads. queue10 re-released 17 of them from main 9b67c96d (live 09:52 UTC Nov 4, catalog 1ec7224b6, `out/release/mv/9b67c96d/revs.tsv`); 03 and 11 didn't change. The ja/zh looks were re-exported. The song table below is current.
- **Clean cuts** (no lyrics) of all 19 on iabied-clean. In `src/i18n/films.ts`, `CLEAN_LIVE` has easy-call at **r7**: queue10 cut it, but its live check missed it, so this was fixed by hand in 52f58fc9a. Lesson: check each queue's live list against its films list.
- **Trailer r8 and hero r8** (queue11, live 20:25 UTC Nov 4, site a8c5ea6f0): the 2:30 trailer in en/ja/zh in both aspects, and the 82.5 s hero loop, both cut from the released films. To roll back, set `TRAILER_REV = 'r7'` and `HERO_REV = 'r6'` in `src/site/home/media.ts` and deploy the site. QA's one flag (n-end+0.07, a fade-up from black) was accepted. Record: docs/progress/trailer.md › RESUME HERE.
- **Programme tiles:** all 19 are r8 cuts. queue12 re-cut the 10 whose windows crossed a shot cut that moved (7e3bce6c4; live 20:36 UTC, all 40 files byte-checked). Pages sends no `content-length` on a HEAD over HTTP/2, so check live files by GET and md5.
- **main** is 7e3bce6c4 plus this docs commit. Push main only with `bash out/mv7dir/push-main.sh`, run from `out/wt-director` (it keeps the main checkout level with origin).

**Storage** (the user's session-end rule): over this account's session, `out/` went from 272 GB to 100 GB and free disk from 126 to 305 GB.
- The last pass (21:45 UTC Nov 4) removed 37 GB:
  - r7's trailer archive `out/trailer/archive-r7`;
  - the 295 plates that the r8 edit and hero don't use;
  - r7's masters and the old caption layers;
  - the stale hero masters.
- Earlier passes removed:
  - the superseded clean-cut masters and review renders;
  - the trailer r1–r6 masters;
  - the redundant `fallback/` and `prev-films/` copies in old releases;
  - the sweep-7 builder scratch and its 21 finished worktrees (their branches are on origin);
  - the old masters in releases 9e4ae66f and 3a21a128.
- **Kept on purpose:**
  - the r8 trailer masters `out/trailer/trailer8*`, the r8 edit's 94 plates and its shot caches, so a caption fix rebuilds in minutes;
  - the phone cuts in `out/trailer/site/r8`;
  - `03-grown-not-crafted-*` and `11-sable-mini-*` in the old releases. The offline review kit copies them; its job `out/mv7dir/kit-refresh.sh` runs every 30 min, last "19 songs … ok".
- **Not touched:**
  - other threads' worktrees: `wt-k2`, `wt-kdev`, `wt-props`, `wt-rel`, `wt-site-kit`, `wtpack-5199` (3 edits), `wtrev`, `wtshow`, `wtshow2`;
  - `wt-mv7-base` (sweep 7's base, pushed);
  - `out/scenes`;
  - **KEEP** `public/.cache/al-people/f75bb76f` and `b29e84a6` (No. 16's bakes).

**GitHub over HTTPS:** GitHub's Git Operations incident (09:48 UTC Nov 4) refused SSH keys. Since then this repo's `.git/config` sends `git@github.com:` over HTTPS with gh's credentials (`url.https://github.com/.insteadOf`, `credential.https://github.com.helper`). Once `ssh -T git@github.com` greets you again, you can remove both with `git config --local --unset url.https://github.com/.insteadof; git config --local --unset credential.https://github.com.helper`. Leaving them is fine too: HTTPS works the same.

**What's left (all optional, the user's call):**
1. A next polish round. Each film's `docs/progress/mv/sweep7/NN.md` RESUME HERE ends with a ranked "left" list.
2. The one final 4K pass. The user's rule is 1080p until then. Merge `bloom-4k` (c5002447) first, then every film and the trailer re-render at 4K.
3. 30 s and 15 s social cuts of the trailer: a new edit file that reuses the r8 shots.
4. A real iPhone/Safari check of seamless play-all.

The trailer's phone cuts (`out/trailer/site/r8/trailer-1280x720.mp4` and `-720x1280.mp4`) went to the user.

**Paste-ready prompt for another account:** "Continue the IABIED musical from ~/code/iabied-musical (never use git in ~/Dropbox/code/iabied-musical). Read the top 'Now' paragraph of docs/13-handoff.md first. Sweep 7 is complete and everything is live (19 films, clean cuts, trailer and hero r8, programme tiles); nothing is running. Do the task the user gives you; for another polish round, start from each film's docs/progress/mv/sweep7/NN.md 'left' list. Opus for every agent. Push main only with out/mv7dir/push-main.sh. Never run pgrep -fl or ps e, never print .env.local, Chrome for Testing only, kill only your own PIDs."

Never `pgrep -fl`/`ps e` (secrets). Chrome for Testing only. Kill only your own PIDs. The Mac may sleep (clamshell), so check the clock after any long silence.

**Earlier (2026-11-02 19:45 UTC, back on the THIRD account; window resets 00:30 UTC Nov 3, weekly 22% used, resets 2026-11-08 07:00 UTC):** the fourth account lost API access at ~18:30 UTC and its five builders died mid-edit; their uncommitted edits are saved in `out/mv7dir/wip/mv7-NN-dead-1102-1936.patch` and they were relaunched (mv7-14i, mv7-02f, mv7-17k, mv7-13i, mv7-19k) to verify or drop that WIP and carry on. **The user's rule is now 80% of each 5-hour window**, then stop and resume at the reset. queue8 is on its films deploy (try 2), then catalog, site, looks, clean cuts; queue9 (16 films) is armed behind it. The live state is the newest block of the sweep-7 log on mv7-base.

**Earlier (2026-11-02 13:55 UTC, a FOURTH account; window 1 resets 17:50 UTC, weekly resets 2026-11-09 10:00 UTC):** the user's rule is now **every 5-hour window to a full 100%**, resume the moment it resets, highest-value work until the week is spent. queue8 is on its last 9:16 renders, then packages, re-exports looks, cuts clean cuts and deploys by itself; queue9 is armed behind it. Running: builders mv7-17i, mv7-11h, mv7-12h, mv7-19i (each verifying its film's outage WIP first), a read-only code review of queue9's pinned diffs (`out/review/q9-review/findings.md`), critics critic-k (17 16 14) and critic-l (10 09 06 02) into `out/review/critic-w2/`. **Launch queues detached:** `bash out/mv7dir/detach.sh out/queue/queueN.out bash out/queue/queueN.sh` (an app restart at ~14:47 UTC SIGTERMed every queue started with plain `nohup … &`; after any restart check `pgrep -f queue8.sh`/`queue9.sh`/`kit-refresh.sh` and rerun what died: they resume). The live state is the newest block of the sweep-7 log (`git show origin/mv7-base:docs/progress/mv/sweep7/README.md`). A new director reads that block, relaunches whatever was cut off from each film's RESUME HERE, and carries on with the list below.

**Earlier (2026-11-02 12:55 UTC, the third account hands off; weekly 22% used on it):** **queue8** merged all 19 films into main 9e4ae66f (02:06 UTC) and is still releasing them: all 19 16:9 masters and 9:16 01-10 rendered; 11, 12, 13 9:16 were rendering slowly at 12:40 UTC (a ~6 h network outage from ~06:50 UTC and ~20 agents loaded the Mac); then its HLS, looks, clean cuts and deploys run by themselves. **queue9 is ARMED** behind it (go: 05 07 09 10 13 14 16 18 19; pins refreshed 12:50 UTC, trial merge + tsc clean); after every new Gated head: `bash out/mv7dir/mv7dir-pins9.sh --write`. **No agents running.** Every builder branch is pushed; nine carry **UNVERIFIED WIP commits on top of their gated heads** (08, 10, 11, 12, 15, 17, 18-record, 19: the list and shas are in the sweep-7 log's newest block; patches in `out/mv7dir/wip/`): a builder resuming one verifies that WIP first or drops it. **Fresh critic notes** for 12 films: `docs/progress/mv/sweep7/critic-w2/` on mv7-base (02 06 09 10 14 16 17 not yet covered). Builder rules for a burst: `out/mv7dir/builder-rules-w2.md`; critic rules: `out/mv7dir/critic-rules-w2.md`. **Next, in order:** (1) check queue8/queue9 (step 2 below); (2) relaunch builders (~3-4 while queue8 renders) from each record's RESUME HERE plus its critic-w2 note, the WIP films first (17's env lift, 11's phones, 12's coils, 19's L2-L3, 08's fold flare, 10's O2, 15's opening light); (3) a read-only code review of queue9's pinned diffs before queue9 starts; (4) critics for 02 06 09 10 14 16 17; (5) the trailer r8 after queue8 + queue9 (shots listed in the sweep-7 log; add 01 `o-fall`: the critic flags the outro collapse). The user's window rule: run each 5-hour window to 90%, then wait for its reset (the usage-limit memory has the burn data: 20 agents is the cap; CPU caps the burn at ~40-45%/h while a release renders).

**Earlier (23:15 UTC Nov 1, the second account at weekly 100%):** window 7 gated new heads for 06 (6577ba65), 08 (a7da25a6), 10 (85bfea9e), 11 (12c2b076), 12 (52e7a7a2), 13 (de9a34ca), 14 (42e16a4d), 15 (20d4968c), 16 (8536f4b4), 17 (da6a4f07), 18 (72564afb), 19 (a66addcc), plus 02 (2ce051d5) and 09 (e2fc5902) from window 6; queue8's pins hold all of them (all 19 films, trial merge + tsc clean). No builders running (23:30 UTC): every window-7 builder finished, gated and pushed; start new ones from each film's RESUME HERE in the order below. queue7 is on its clean cuts (16 of 19 at 23:14 UTC, ~20 min each: "done" ~00:15-01:00 UTC); queue8 then merges and releases by itself. Push main ONLY with `bash out/mv7dir/push-main.sh` (it keeps the main checkout level with origin, which the queues commit and deploy the site from). The order after the five: 18, 15, 12, 11, 08, 06, 01, 05, 07, 10, 09, 02, 03, 04 (each film's RESUME HERE ranks its items; the sweep-7 log has the detail). The review kit was broken 17:17-20:25 UTC (0 songs) and is fixed (2f9cb8327); check `out/mv7dir/kit-refresh.log` reads 19 songs. Backstop `iabied-mv7-backstop-w8` fires 01:25 UTC if no director is alive.

The weekly limit on this account runs out around 22:00-23:30 UTC on 2026-11-01. Everything is pushed; nothing lives only in a session. A new session (any account) picks up like this, in order:

1. **Work in `~/code/iabied-musical`** (never git in `~/Dropbox/code/iabied-musical`). Read CLAUDE.md, this page (the blocks below are newest first), and `git show origin/mv7-base:docs/progress/mv/sweep7/README.md` (the director's log: every film's state and gated heads). Heartbeat: `date +%s > out/director-heartbeat`.
2. **The releases.** `tail -5 out/queue/queue7.log out/queue/queue8.log`; `pgrep -f queue7.sh; pgrep -f queue8.sh`. queue7 (main 4edb0492, all 19 films) is deployed and live; at 20:00 UTC it was on its clean cuts (7 of 19, ~15 min each, so "done" ~23:00 UTC). **Don't push to main until queue7.log shows "ok CLEAN_LIVE + looks committed"**: its last step commits from the main checkout ~/code/iabied-musical, whose tree is dirty with the new looks, so its rebase can't run; it then deploys the site from that checkout. The director fast-forwarded the checkout to origin/main at 20:20 UTC (`git merge --ff-only origin/main`) so the deploy carries the new Overture and seamless play-all. If main must move before then, fast-forward the checkout again right after. queue8 (nohup) waits for queue7's "done", then merges `out/queue/queue8-pins.txt` and releases `queue8-go` (all 19 films at their newest Gated heads; ~12 h with looks and clean cuts). Once queue8 logs its merges, newer Gated heads go in a **queue9**: `sed 's/queue8/queue9/g; s/wt-merge8/wt-merge9/; s/wt-clean8/wt-clean9/; s/clean8.log/clean9.log/; s/looks8.log/looks9.log/; s/queue7/queue8/g'` over queue8.sh and over out/mv7dir/mv7dir-pins8.sh (old pins = queue8-pins.txt), check the result by eye, nohup it. After queue8: the trailer r8 (shot list in the sweep-7 log; window 7 adds `r-corp` and `r-rungs`, No. 17's new skyline). If either logged STOP (e.g. the laptop slept or went offline mid-deploy), fix the cause and rerun it (`nohup bash out/queue/queueN.sh > out/queue/queueN.out 2>&1 &`; finished steps are skipped). Until queue8 logs its merges, refresh its pins after every new Gated head: `bash out/mv7dir/mv7dir-pins8.sh --write` (paths checked, trial merge + tsc). After queue8: the trailer r8 (shots listed in the sweep-7 log) and a queue9 for later heads (copy queue8.sh: `sed 's/queue8/queue9/g; s/queue7/queue8/g'` pattern, and mv7dir-pins8.sh the same way).
3. **The user's offline review kit**: `~/Desktop/IABIED Review/index.html` (every music video + June & Felix film in running order, notes export). `out/mv7dir/kit-refresh.sh` (nohup) rebuilds it every 30 min; if it isn't running, restart it. If the user sends an exported notes file, turn every note (film, time, aspect) into builder tasks.
4. **Shipped 17:25 UTC: the new Overture** (show-overture merged at 9ec3346b9; book-00 r8 live on the films site; the site deployed): the show's title is the last clause in the fine print of Felix's offer letter, then one pull-back onto the prologue's first frame (10.6 s). Follow-up idea: a translated caption over it for ja/zh viewers. **Shipped 17:38 UTC: seamless play-all** (show-seamless merged at 87bb0287f, site deployed): the next item preloads 20 s ahead into reused video elements and cuts with no fade (Chrome +9 to +35 ms, WebKit -131 to +70 ms; record docs/progress/show-notes/seamless.md). Open: one real iPhone/Safari check (no "Tap to play"; if the first hand-off sounds early, lower START_LAG's Safari value in src/site/Show.tsx).
   Earlier note: **Two show builds in flight** (their branches and records are pushed): **show-overture** (a new, short overture that flows into the prologue; record `docs/progress/show-notes/overture-r8.md`; stages book-00 r8 in out/films-site/book-00/r8 without deploying) and **show-seamless** (no pause between items in the Show's play-all; record `docs/progress/show-notes/seamless.md`). When a branch's record says done: review its clips/numbers, merge it into main, then deploy (films site for the overture's r8 with wrangler, never `--force`, under the 20,000-file cap; the site with `bash render/show-release.sh site`), but never while a queue is mid-deploy. If unfinished, relaunch a builder from its record's RESUME HERE.
5. **Keep polishing (sweep 7)**: builders `mv7-NN` (Agent, model opus) per the sweep-7 brief (`docs/progress/mv/sweep7/brief.md`) and each film's `docs/progress/mv/sweep7/NN.md` RESUME HERE (the next items are ranked there). ~4 builders at once; while a release renders (3 lanes) keep it to ~3 (GPU). Require each builder to name exactly which shots it inspected at full size in both aspects (asking caught real regressions in 02, 06, 08, 09, 12, 13, 16, 18, 19).
6. **The user's rules for usage**: use the whole weekly limit; run every 5-hour window to 100% and start the next window's work the moment it resets (don't wait for a timer); keep going to 100% even after preparing a handoff; everything pushed and resumable.

## RESUME HERE (2026-10-31 23:15 JST = 14:15 UTC; sweep 7 on a new account)

**The user's new notes (2026-10-31, first message on the new account):** use the whole new week (weekly resets 2026-11-02 10:00 UTC) on the highest-value polish, every film to **5 on every rubric row**, later films first. Pause at 97% of each 5-hour window and resume at its reset. Their examples:
- No. 15 at ~38.9-42.8 s: pop-up figures bow with their heads buried under the upright page behind them.
- Unnatural collisions between objects across many films are "one of the main things that don't look natural".
- No. 04's pour-out onto the globe (59.5-62.0 s, and the trailer's `e-escape` shot from 58.0) is "very simplistic": make it "insanely sleek and impressive".

**15:30 UTC, 2026-11-01 (backstop director w6):** queue7 is packaging main 4edb0492's 19 films (HLS 8/19 at 15:26). queue8's pins refreshed: 14 films (01 02 05 06 07 09 10 12 14 15 16 17 18 19) at their newest Gated heads, trial merge + tsc clean. Builders live: 05, 09, 14, 16, plus mv7-06g (the nuzzle) and mv7-15h (the banderole, the contact pass). This director stays on through the 20:00 UTC reset and the ~95% weekly handoff (no w7 backstop could be scheduled unattended). The sweep-7 log on mv7-base has the detail.

**Sweep 7** (brief: [progress/mv/sweep7/brief.md](progress/mv/sweep7/brief.md) on branch `mv7-base`):
- `mv7-base` = main f410ef68 + mv-sweep-6 (b1445032) + the brief (eb7b853d).
- Builders `mv7-NN` work on branches `mv7-NN` in `out/wt-mv7-NN` (ports 5301-5311) on Nos. 04, 15, 10-14, 16-19.
- `mv7-probe` builds `tools/mvqa/collide.mts`, an interpenetration probe, on `mv7-base`, then writes per-film candidate lists to `docs/progress/mv/sweep7/collide/NN.md`.
- Scouts `mv7-scout-a` (01-03, 05) and `mv7-scout-b` (06-09) write `docs/progress/mv/sweep7/scout-{a,b}.md`; wave 2 fixes those films.
- Records: `docs/progress/mv/sweep7/NN.md` on each branch (RESUME HERE first). Nothing goes to main while queue5 runs.
- **When the builders finish:** queue7 (below) merges the `mv7-NN` branches into main and releases their films; then rebuild the trailer.

**Window 2 (19:00-20:40 UTC, 2026-10-31) is done** at 84% of the window (weekly 29%): 19 builder runs over all films but 03, every one reported and pushed to its `mv7-NN` branch. Each film's branch head, what landed and what's left (ranked) are in `docs/progress/mv/sweep7/README.md` on `mv7-base`, which also has **window 3's order** (6-7 builders at once; the owed gates first, so the newest heads can be pinned). A backstop task (`iabied-mv7-backstop-w3`, 00:25 UTC) starts a director if this session has gone quiet.

**queue7 replaces queue6** (stopped 19:45 UTC before it did anything; its log ends "STOP superseded"). `out/queue/queue7.sh` (log `out/queue/queue7.log`, running) waits for queue5's "done" AND for the director's go:
- `out/queue/queue7-pins.txt`: `<name> <sha>` per line, `mv7-base` first, then each `mv7-NN` at a verified head;
- `out/queue/queue7-go`: the film numbers to release (10 and 12 always: mv-sweep-6 is in mv7-base).
- Then: merges them into main from out/wt-merge7 (a docs/progress conflict keeps both sides; any other conflict skips that branch and drops its film), tsc, push; releases the films with releasesome.sh; their looks; their clean cuts; deploys; CLEAN_LIVE; site.
- **Provisional pins are in** (written 20:45 UTC, trial-merged onto main with tsc clean): 17 films (all but 03 and 07), each at its newest fully gated head; the list and why some heads are held back are in the sweep-7 log. queue5 ends ~09:00 UTC (it still has its looks and 15 clean cuts), so update the pins at the end of window 3 and again in window 4 before 09:00, trial-merging first. If this session died, a new one does that, checking each branch's `git diff --stat origin/mv7-base...origin/mv7-NN` touches only its own film's paths.
- **15:40 UTC, the user's new asks (keep doing them across accounts):** (1) **offline review kit** at `~/Desktop/IABIED Review/index.html` (every music video + June & Felix book film in running order, notes export), built by `python3 tools/offline/review-kit.py`, refreshed every 30 min by `out/mv7dir/kit-refresh.sh` (nohup); keep it current after every release. (2) **a new Overture** that flows into the prologue (be creative; still short): builder on branch `show-overture`, record `docs/progress/show-notes/overture-r8.md`, stages book-00 r8 without deploying. (3) **seamless play-all** (no pause between a scene and the next music video): builder on branch `show-seamless`, record `docs/progress/show-notes/seamless.md`, site player preload/swap, no deploy. The director merges (2) and (3) into main after checking them, then deploys (not while a queue is mid-deploy). (4) Keep working until the weekly limit is fully used, even after preparing the account switch.
- **14:43 UTC: queue8 ARMED** (`out/queue/queue8.sh`, nohup, log `out/queue/queue8.log`): after queue7's 'done' it merges `queue8-pins.txt` and releases `queue8-go` = 01 02 05 06 07 09 12 15 16 17 18 19. Refresh the pins with `bash out/mv7dir/mv7dir-pins8.sh --write` after each builder's new Gated head, until queue8 logs its merges. No. 18 needs the baked cache `public/.cache/sd-people/a80679fd/` (keep it). After queue8: the trailer r8 (the shot list is in the sweep-7 log).
- **05:37 UTC: queue7 MERGED all 19 films into main (4edb0492)** and is releasing them (~12 h: 1080p, looks, clean cuts, deploys). mv7-base was fast-forwarded to it; builders rebase onto mv7-base. Gated work from here waits for queue8 (write it from queue7.sh's pattern once queue7 logs 'done'; pins from `out/mv7dir/mv7dir-pins.sh`, adapted to queue8 files). No. 01's page 4 mind (29eb17f5) was held out: not yet checked in 9:16.
- **04:29 UTC: queue7 RE-ARMED** (`mv7dir-pins.sh --write`): all 19 films at their newest Gated heads, trial merge + tsc clean; it merges and releases once queue5's last 2 clean cuts end (~05:00). Work gated after it merges goes in the next release (queue8: copy queue7.sh's pattern). After queue7: rebuild the trailer r8 for the changed shots listed in the sweep-7 log (04 e-escape/b-queen, 05 e-cheat/e-news/ice1-4, 08 v-ship, 10 r-hours, 14 c-hot, 18 c-stadium/c-world, 19 c-rest).
- **Window 3 (00:00-05:00 UTC, Nov 1):** the user's rule is now **100% of every 5-hour window** (no WRAP UP for its end; builders run through the reset). queue7-pins.txt holds every film's newest `Gated head` (all 19 films, No. 03 included; trial-merged + tsc clean at 02:39); rebuild it with `bash out/mv7dir/mv7dir-pins.sh` (add `--write` to also write queue7-go and release). queue5's clean cuts slowed under load (10/15 at 02:05 UTC), so it ends ~05:00-07:00; keep refreshing the pins until queue7 logs its merges. Per-film detail and the trailer shots that changed: the sweep-7 log on mv7-base.
- **HELD (23:00 UTC):** queue5's release finished at 21:29 UTC and its clean cuts end ~03:45 UTC, so queue7 would have started on the 20:45 pins. `out/queue/queue7-go` is EMPTY on purpose (the list is in `queue7-go.saved`) so window 3's gated heads make this release. **Re-arm it at the end of window 3 (~04:45-05:00 UTC):** take each branch's `**Gated head:** <sha>` line (top of its RESUME HERE in `docs/progress/mv/sweep7/NN.md`), write queue7-pins.txt (mv7-base first), trial-merge onto origin/main with tsc, then write queue7-go (add 07 if its 9:16 gate passed). `out/queue/queue7-hold.sh` (nohup, log `queue7-hold.log`) restores the saved list at 05:30 UTC if nobody does.
- After it: rebuild the trailer (r8) where a film shot changed (No. 04's `e-escape` from 58.0 ends on the new globe; delete those films' stale plates in out/trailer/plates first), per out/trailer/build7.sh.

## Earlier RESUME HERE (2026-10-31 22:20 JST; still accurate for queue5 and the branches)

**The user's standing ask (2026-10-30/31):** keep improving the music videos and June and Felix's animation ("hill climbing until everything is as perfect as possible"), use the weekly budget to 100%, and make it easy for another Claude Code account to continue. Never stall between steps; deploys need no review; 1080p only until the user calls the 4K pass. The commands are in [How to continue](#how-to-continue) below.

**Live** (https://iabied-musical.vercel.app):
- **Music videos** (`src/content/catalog.ts`; the song table below has the slugs): as of 2026-11-07, 01 r13, 02 r14, 03 r10, 04 r9, 05 r12, 06 r11, 07 r11, 08 r13, 09 r11, 10 r11, 11 r10, 12 r12, 13 r12, 14 r12, 15 r11, 16 r12, 17 r12, 18 r12, 19 r12.
  - Twelve come from cadf359a (catalog ace39e36, 2026-10-31 09:25 JST): the text alignment, merge cd0d1ab2, plus the overnight sweep's 27 fixes.
  - 02, 08, 09, 13, 14, 17 and 18 come from 09dee62f, which adds mv-sweep-2's fixes (catalog 3dbcc5fd, 22:02 JST, queue4).
- **Clean cuts** (the Japanese and Chinese read-along, drawn over a lyric-free film; `CLEAN_LIVE` in `src/i18n/films.ts`, commit 09dee62f): 18 films re-cut after cadf359a and mv-sweep-2; hopes-and-copes is still r1.
- **Book films** (`src/show/scene-films.ts`): all 36 at release 2 (lips-r1 + lips-r2 + anim-r1, de3dbf51), and book-01 at r9 (Felix's re-recorded "A fleece vest!", 2aee2a8c).
- **Trailer r7 and hero r6** (`src/site/home/media.ts`; the trailer in English, Japanese and Chinese).
- **The site** in three languages (song notes, The Argument, Credits, evidence, Sources: b408dd82), with the Show's watch-through fixes (ce326240, 45269759).

**Running unattended** (check with `tail -3 out/queue/queue5.log out/release/mv/eda55fa3/release.log` and `pgrep -f queue5.sh`; never start a second copy):
1. **queue4 is DONE** (`out/queue/queue4.sh`, 22:04 JST). It released 02 08 09 13 14 17 18 from 09dee62f with `tools/mvqa/releasesome.sh` (`out/release/mv/09dee62f/release.log`, times in UTC). Live checked.
2. **queue5 v2** (`out/queue/queue5.sh`, log `out/queue/queue5.log`) has been running since 22:08 JST. The file on disk is now v2.1, swapped in by rename, so the running copy is undisturbed. v2.1 pins the release sha in `out/queue/queue5-sha.txt` (eda55fa3…), never archives a folder listed in the release's revs.tsv, and serves the clean cuts and the looks export from a worktree pinned at that sha (out/wt-clean5, removed at the end).
   - v1 merged mv-sweep-4 (with mv-sweep-3) at 3534e994 and was stopped a minute into its release. `out/release/mv/3534e994` is abandoned.
   - v2 merged mv-sweep-5 in a scratch worktree (out/wt-merge5). The sweep note's conflict was resolved by keeping both sections (`git merge-file --union`; a conflict anywhere else STOPs). tsc passed, and main is at **eda55fa3**.
   - It moved every music video's non-live revs to the Dropbox `out/films-archive`, leaving the films site at 11,626 files.

   Its steps from here:
   - re-release 01 02 03 05 07 08 10 11 12 14 15 16 17 18 19 at 1080p from eda55fa3 (`out/release/mv/eda55fa3/release.log`, about 6 h of renders);
   - start a no-reload server on the released code (:5263) and re-export all 19 films' ja/zh lyric looks (`out/queue/looks5.log`);
   - re-cut the 15 clean cuts at CLEAN_LIVE + 1 (`out/queue/clean5.log`);
   - move the clean revs below CLEAN_LIVE to the Dropbox `out/clean-archive` (it STOPs above 19,900 files) and deploy iabied-clean. The older clean revs were archived by hand at 21:50 JST, 9,594 files;
   - commit CLEAN_LIVE with `public/lyrics/looks`, push, and deploy the site.

   It ends with "done" or "STOP <why>".
   - **If queue5 dies** (no pid, and its log doesn't end in "done" or "STOP"), rerun it: `nohup bash out/queue/queue5.sh > out/queue/queue5.out 2>&1 &`. It skips the merges, resumes the eda55fa3 release and goes on with the looks, clean cuts and deploys. On a STOP, read its line, fix the cause, then rerun.

**Branches being worked, in merge order.** All three merge cleanly with main today (dry runs at 22:15 JST). **Don't merge a branch that changes films (mv-sweep-6, anim-r2) into main until queue5.log says "done":** the site deploys from main, so a film change merged mid-queue would go out with the wrong clean cuts. accuracy-audit changes copy only and is safe to merge at any time. An agent's work exists only as its pushed commits: if its session is gone, read its record, check `git log origin/<branch>`, then finish or merge what's there. (mv-sweep-3, -4 and -5 are merged and releasing.)
3. **mv-sweep-6: DONE, ready to merge after queue5's "done"** (head b1445032; builder finished 22:50 JST, worktree removed). Its three fixes:
   - No. 12, 16:9: the "never" plate shot is reframed so the algae's flagella and the ribosome's protein chain aren't cut (`NEVER_PAD`, `GRASS_DROP`), about 118-150 s;
   - No. 10: the banner close-up (#33) is rethought in both aspects, about 4.9-6.8 s;
   - No. 10, 9:16: a lamp over the printer seen from above (`PRINTER_LAMP`), about 144-146 s.
   The test merge on main conflicts only in docs/progress/mv/sweep-2026-10-30.md: keep both sections. Then, after tsc, release `ONLY="10 12"` with tools/mvqa/releasesome.sh, archive the clean revs below CLEAN_LIVE, re-cut the clean cuts of sixteen-hours and the-world-doesnt-end-when-you-die at CLEAN_LIVE+1, deploy iabied-clean, and bump CLEAN_LIVE. Re-export the looks of those two films too (`npx tsx tools/i18n/looks.ts sixteen-hours the-world-doesnt-end-when-you-die --base <server at the sha>`): the fixes move cameras, not lyric hooks, so they should come out unchanged. Then commit and deploy the site. Quickest is a copy of out/queue/queue5.sh trimmed to these two films, waiting on queue5.log's "done".
4. **accuracy-audit: MERGED** (2026-10-31 ~22:45 JST, branch head d8d7a85f). About 517 claims were checked against the book and 49 fixed, in English, Japanese and Chinese, across the song notes, The Argument, What Now and the homepage. The record is `docs/progress/accuracy-audit.md`. No separate deploy: queue5's site deploys ship it (the release's own at its end, then queue5's last). The 2026 "after the book" footnotes in 04, 05, 13, 16 and 19 weren't checked against a source.
5. **anim-r2** (head 1df43b80, from main 586b6482; its builder finished at 22:35 JST and removed its worktrees) is round 2 of June and Felix's animation, five fixes, each behind a switch (all off = main, checked frame for frame):
   - `fvhiss`: Felix's "Fine." holds the F bite until the vowel;
   - `hiatus`: "liar", "nuclear" and "idiot" get both syllables;
   - `otheraim`: 01 at 36.3, Felix's hand no longer jumps 8.5 cm;
   - `cheatwalk`: 06's walk-away no longer turns the back of his head to the lens;
   - `breathtalk`: the breath follows his speech.
   Two curtain-call (20) snaps are parked as patches in docs/progress/show-notes/pixar/patches/. The before/after clips are in `out/review/anim-r2-*`. Its record is the round-2 RESUME HERE in pixar-anim.md on the branch (`git show origin/anim-r2:docs/progress/show-notes/pixar/pixar-anim.md`). It merges cleanly with main and ships as book-film release 3 through the keeper's gates ([pixar-release.md](progress/show-notes/pixar/pixar-release.md): freeze, QA against live, finaldiff, re-pin, render at 1080p, release.sh).

**Continuing on another account (the user's plan, 2026-10-31 22:25 JST):** at 100% weekly on this account the user opens a new session on another account. No resume is scheduled here. The new session reads CLAUDE.md and this page, checks queue5 (above), then takes the three branches in the order given. Their builders were cut off at the old account's limit, and each left its RESUME HERE. Builders on the new account need their own worktrees: the old ones (out/wt-accuracy, out/wt-mv-sweep-6, out/wt-anim-r2*) may still be there, so reuse them, or remove their links by exact path and then remove the worktree.

**Then** keep hill-climbing the music videos. Sweep each film at full size in both aspects for anything a viewer would notice (text fit, clipping, glitches, frozen frames, timing against the lyrics), fix in batches on a branch, re-release at 1080p, deploy and check live. The process and the per-film notes are in docs/progress/mv/.

**Waiting on the user** (don't block on these):
- the rights questions (docs/progress/credits.md §3);
- two script slips that need re-voicing: scene 16 says "that plane" before the plane is introduced, and scene 14's side question says "a real company" where No. 04 says two;
- the domain move (the recipe below) and analytics, if wanted;
- a real-iPhone check of the Show's auto-advance;
- Vercel serving about 1 Mbps to this Mac (check from another network);
- mainland China access (Google Fonts, and probably the hosts, are blocked);
- the lyrics the accuracy audit found stronger than the book (a change means a new take; details in docs/progress/accuracy-audit.md): No. 09's "the experts swore ... Never!" on protein folding (the book: no consensus, and the usual objection was "slow"), plus minor ones in 15, 10 and 02;
- the final 4K pass.

## How to continue

Work in `~/code/iabied-musical`. Never run git in the Dropbox copy; only `out/films-site`, `out/films-archive` and `out/clean-archive` live there, reached by path. Every step below is resumable: read its log before rerunning anything.

**0. Look first.**
```
cd ~/code/iabied-musical && git fetch -q && git log --oneline -15 origin/main
tail -3 out/queue/queue5.log                                 # a queue ends with "done" or "STOP <why>"
pgrep -f queue5.sh; pgrep -f releasesome.sh; pgrep -f render/render.ts; pgrep -f tools/i18n/clean.sh   # pids only
ls -t out/release/mv | head -3                               # the newest release folders; tail -5 <folder>/release.log (UTC)
for b in mv-sweep-6 accuracy-audit anim-r2; do git log -1 --date=short --format="$b %h %ad %s" origin/$b; git merge-base --is-ancestor origin/$b origin/main && echo "  (merged)"; done
```

**1. A queue that died** (no pid, and its log doesn't end in "done" or "STOP"):
- **queue5 pins its sha** (`out/queue/queue5-sha.txt`), so just rerun it: `nohup bash out/queue/queue5.sh > out/queue/queue5.out 2>&1 &`.
- A release is keyed to its commit (`out/release/mv/<sha8>/`). For a queue that doesn't pin its sha, a rerun after main moves would start a new release. Resume such a release with the same sha instead: `ONLY="<NN NN …>" nohup bash tools/mvqa/releasesome.sh <sha> 3 > out/queue/release-resume.out 2>&1 &`. It ends with "done: all N released".
- If you finish a queue's steps by hand, mark it done so anything waiting on it goes on: `echo "$(date +%H:%M) done (finished by hand)" >> out/queue/<queue>.log`.
- **Mind a queue's git steps when you push.** A queue fetches, then pushes a moment later. A push to main in between makes its push fail:
  - queue5's merge push falls back to merging origin/main and pushing again (that step is done);
  - releasesome.sh's catalog push retries five times;
  - queue5's CLEAN_LIVE push has one try. If queue5.log says "FAIL commit or push", rebase the main tree and push its commit by hand: `git -C ~/code/iabied-musical fetch -q && git -C ~/code/iabied-musical rebase -q origin/main && git -C ~/code/iabied-musical push origin HEAD:main`.
- queue5 keeps its film list and revs in `out/queue/queue5-films.txt`, marks the looks export with `out/queue/queue5-looks.done`, and skips finished cuts. Run as v2.1, it renders the clean cuts from out/wt-clean5, pinned at the sha. The copy running now started as v2, though, and renders them and the looks from the main checkout. So until queue5 says "done", change `~/code/iabied-musical` only with docs or copy-only commits; nothing that changes films.

**2. Merge a branch.** A branch that changes films waits until queue5.log (or the queue before it) says "done": the site deploys from main, and a film change merged mid-queue would ship with the wrong clean cuts. A copy-only branch can merge at any time.
```
cd ~/code/iabied-musical && git fetch -q && git status --short && git rebase -q origin/main
git merge --no-ff origin/<branch> -m "Merge <branch>: <what it fixes>"
#   a sweep branch may conflict in docs/progress/mv/sweep-2026-10-30.md: keep both passes' sections, git add it, git commit
npx tsc --noEmit -p .
npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<no-reload port> --video <video id, e.g. grown-3d>   # 0 failing per film touched
git push origin HEAD:main
```
The films whose pixels change are listed in the branch's section of the sweep note. Release them (step 3) and re-cut their clean cuts (step 4). Copying `out/queue/queue5.sh` with a new wait line, branch and film lists does steps 2 to 4 unattended.

**3. Release music videos,** at 1080p:
- **Make room first.** `find out/films-site/ -type f | wc -l` must stay under Cloudflare's 20,000 per deploy. queue5 v2's archive left 11,626 files at 22:09 JST on 2026-10-31, and its 15 new revs bring it to about 17,000. A song's rev is 280-470 files. So before it packages, a release moves its films' non-live revs to `~/Dropbox/code/iabied-musical/out/films-archive/<slug>/<rev>`. Move, never delete. Never move the rev `src/content/catalog.ts` points at, and keep `book-01/r5`: the release scripts check it. The python block in `out/queue/queue5.sh` does this for a list of slugs.
- `ONLY="10 12" nohup bash tools/mvqa/releasesome.sh $(git rev-parse HEAD) 3 > out/queue/release-<name>.out 2>&1 &` (the films by number)
- Watch `out/release/mv/<sha8>/release.log`. The steps are the renders (each film and aspect about 35-40 min with 3 jobs), the checks, HLS and the 720p fallbacks, the films deploy (wrangler, never `--force`), every master answering 200, the catalog commit and push, the site deploy and the live-bundle check. It ends with "done: all N released"; rerun the same command to resume. A failed render's log is `logs/<NN>-<WxH>.log`.

**4. Clean cuts** (the Japanese and Chinese read-along), for every re-released film, from the same code:
- **Make room first.** Move the clean revs below CLEAN_LIVE from `out/i18n/films/<id>/<rev>` to `~/Dropbox/code/iabied-musical/out/clean-archive/<id>/<rev>` (move, never delete; the same 20,000 cap). This was done for queue5 at 21:50 JST on 2026-10-31: 27 revs and 9,594 files moved, leaving out/i18n/films at 6,795 files (about 11,465 after queue5's 13 cuts).
- Start a server that never reloads: `nohup npx vite --config tools/i18n/vite.norld.config.ts --port 5263 --strictPort --host 127.0.0.1 > out/i18n/norld-5263.log 2>&1 &`.
- For each film, move its old masters aside, because clean.sh reuses a master that exists: `mkdir -p out/i18n/masters/superseded; for wh in 1920x1080 1080x1920; do mv out/i18n/masters/<id>-$wh.mp4 out/i18n/masters/superseded/<id>-$wh.before-<rev>.mp4; done`. Then cut it: `REV=<CLEAN_LIVE rev + 1> SPP=<3 for and-yet, else empty> WORKERS=3 BASE=http://127.0.0.1:5263 bash tools/i18n/clean.sh <id>`.
- Deploy with `npx wrangler pages deploy out/i18n/films --project-name iabied-clean --branch main --commit-dirty=true`. Check that both `https://iabied-clean.pages.dev/<id>/<rev>/{landscape,portrait}/master.m3u8` answer 200.
- Set the revs in `CLEAN_LIVE` (`src/i18n/films.ts`), run tsc, then `git commit -m "Read-along: …" -- src/i18n/films.ts`, push, and run `bash render/show-release.sh site`.
- **If a film's read-along moved,** re-export its lyric looks before the site deploy. A changed section `lyrics()` hook, lyric look or timing all count. The live overlay places the Japanese and Chinese lines from `public/lyrics/looks/<song-id>.json`; `git log -- public/lyrics/looks` shows when each was last exported. Run `npx tsx tools/i18n/looks.ts <song-id …> --base http://127.0.0.1:<port>` against a dev server for the merged tree (about 1-3 min a film), then commit the JSON.

**5. A site-only change** (accuracy-audit): merge it, run `npx tsc --noEmit -p .` and `npx tsx tools/i18n/notes-check.ts`, push, then `bash render/show-release.sh site` (it builds from a clean worktree at HEAD and prints SITE DEPLOYED; retry once). Check the changed pages live in all three languages.

**6. Book films** (anim-r2 is release 3). The recipe is [pixar-keeper.md](progress/show-notes/pixar/pixar-keeper.md) › "The release recipe"; the last run's record is [pixar-release.md](progress/show-notes/pixar/pixar-release.md).
1. `bash tools/toyqa/preflight.sh`. Merge anim-r2 (step 2); the freeze F is the merge.
2. The QA worktree `out/wt-props` at F, with vite on :5188. Run the full QA of all 36 at F and at live (`tools/toycam/released.json`'s live: 7defc9c1, and 6fafaf08 for book-01) with `tools/toyqa/finalqa5.sh`, then `python3 tools/toyqa/qadiff.py <live out> <F out> <films>`. Judge every NEW or WORSE item at full size; the accepted classes are in docs/progress/show-notes/toy-props.md. The last baselines were in a session scratchpad, so expect to rerun live.
3. The cameras: `tools/toycam/finaldiff.sh` from live (`out/wt-rel`, :5189) to F (:5188). Judge every moved shot.
4. The re-pin: `tools/toycam/readback.sh`, released.json, `python3 -I tools/toycam/genapproved.py`, tsc, commit P. A finaldiff from P to F must move 0 shots.
5. Make room: a full book release adds about 2,700 files to out/films-site (step 3's rule). Then render: `bash render/show-release.sh worktree <P>` (out/wtshow, the "show-release" preview on :5182), then `bash render/queue.sh A <P> book-NN:<live rev + 1> …`. All 36 take about 10 h at 1080p. Stale-scan the masters with `tools/dev/stale-scan.py`, and run `tools/dev/stale-verify.mts` on any flag.
6. `bash render/release.sh "<why>" book-NN:<rev> …`. It sets scene-films.ts, commits, deploys the films and then the site, and makes the phone cuts. Then set released.json's live to P and check live (masters 200, the bundle holds every rev).

**7. Standing rules** (the user's; every session and agent):
- Render at 1080p (1920x1080 and 1080x1920) until the user calls the final 4K pass.
- Never pass `--force` to wrangler. Never delete a release folder: move it to `out/films-archive` or `out/clean-archive` in the Dropbox folder.
- Use `pgrep -f <pattern>` for pids only. Never `pgrep -fl` or `ps e`: they print command lines and environments with keys. Never print `.env.local`.
- Never run `tools/voice/voice.ts scene NN`. Without the voice key it silently overwrites a scene's mix with scratch voices, and re-voicing waits on the user.
- Use Chrome for Testing only (render/browser.ts; `bash tools/dev/cft.sh <tree>` after checking out an old commit), never the user's Chrome.
- Commit small, `git fetch && git rebase origin/main`, and push to main after every commit: queues and other sessions push too.
  - Commit only your own paths (`git commit -m … -- <paths>`). Never use `git add -A`, `commit -a`, `stash` or `reset --hard`.
  - No attribution lines or AI model names.
- The unattended queues own ports 5263, 5291 and 5292 and the worktrees `out/wt-release` and `out/wt-release2`. Leave them alone while a queue runs.
- Run every session and agent on the newest Opus (`model: "opus"`).
- Decide yourself and keep going: deploys need no review, and rollback is the net. The user signs in to Cloudflare, Vercel and GitHub themselves.

## History (newest first)

Each line is a finished step; the records are in the notes it names.
- **2026-10-31:**
  - All 19 films were re-released at 1080p from cadf359a (the text alignment, merge cd0d1ab2, plus the overnight sweep's 27 fixes) and went live at 09:25 JST (catalog ace39e36). Records: [progress/text-align.md](progress/text-align.md), [progress/mv/sweep-2026-10-30.md](progress/mv/sweep-2026-10-30.md).
  - mv-sweep-2 was merged (bfb810c1), and queue3 re-cut 18 clean cuts (CLEAN_LIVE 09dee62f, 18:13 JST).
  - queue4 released mv-sweep-2's films (22:02 JST). queue5 merged mv-sweep-3 and mv-sweep-4 (3534e994), then, as v2, mv-sweep-5 (eda55fa3), and is releasing 15 films (RESUME HERE).
  - mv-sweep-6, anim-r2 and accuracy-audit were cut and are being worked.
  - The cadf359a masters showed one-frame hitches at No. 02's 9:16 frame 3631 and at No. 09's frame 2014 in both aspects. No. 09's is the encoder's own copy (mv-sweep-4).
- **2026-10-30, evening:**
  - book-01 r9, Felix's re-recorded "A fleece vest!" (2aee2a8c);
  - book-film release 2, anim-r1 on top of lips-r1 and lips-r2 (de3dbf51);
  - the Show's watch-through fixes (show-qa ce326240, show-qa-2 45269759; [progress/show-qa.md](progress/show-qa.md));
  - trailer r7 (1146405d).
- **2026-10-30, day:**
  - hero r6 and No. 06 r5, with the bullfinch flock in place of the "personal use only" sparrow ([progress/credits.md](progress/credits.md) §2);
  - the song notes, The Argument, Credits, evidence and Sources in Japanese and Chinese (b408dd82), and the translators' accuracy fixes (fcda731a);
  - book-film release 1, lips-r1 and lips-r2 (c461302b; [progress/show-notes/pixar/pixar-release.md](progress/show-notes/pixar/pixar-release.md)), then anim-r1 merged (fe6b6b7b);
  - No. 01 r6 (the glass falls by real physics) and No. 16 r5 (fac29d76);
  - launch hardening (408394ef; [progress/launch.md](progress/launch.md)), the whole Show in Japanese and Chinese (9cba9fb8; [progress/i18n.md](progress/i18n.md)) and /credits (4f337abd);
  - trailer r5 and r6 in three languages, and hero r5 ([progress/trailer.md](progress/trailer.md)).
  - The user: never stall between steps.
- **2026-10-29:**
  - The user: make executive decisions, deploy the latest without waiting for review, and render at 1080p until the final pass.
  - Every page was rebuilt on the homepage's night kit. The builders' brief is [site-builders.md](site-builders.md), and each package has its note in docs/progress/.
  - Trailer r3 and r4, and hero r4.
  - The read-along in Japanese and Chinese for all 19 songs (i18n-lyrics, 33870c92), with the clean cuts on the Pages project iabied-clean.
  - Pointless labels were removed from 18 films, and Easy Call's glass and ice fixed (the 406a5ade release).
  - Frozen frames were traced to the frame grab and fixed with a GPU fence (1a884104).
- **2026-10-28:** the trailer (tools/trailer/, edit map in its README) and the new homepage (src/site/home/), released as trailer/r1.
- **2026-10-22 to 10-26: the music-video polish pass.** The record is [progress/mv/README.md](progress/mv/README.md), with the builders' brief [progress/mv/brief.md](progress/mv/brief.md), one note per film (`progress/mv/NN.md`), the fresh-eyes reviews (review-a.md, review-b.md) and the cut audit (cuts-audit.md).
  - Round 2 went live 2026-10-25 (d8e0d942).
  - Round 3 went live 2026-10-26 (b474a583): every region at or under 3 flashes a second, the read-along's legibility, smoother talkers, calmer cameras, phone-size text.
  - The user's review site is `python3 tools/mvqa/review_server.py 8765`, and their notes land in `out/review/mv/feedback.md`. If there are new notes, they come first.
- **2026-10-17 to 10-22: the Pixar pass on the Show's characters** (June, Felix, Ada and Okafor in the 36 book films). It ran as gauntlet loops with blind critics; run 5 was released 2026-10-21 (scene-films 9e8a7639). After run 3 the user ruled that calm, natural and live-like beats rubric scores (the rules below).
  - The record: [progress/pixar.md](progress/pixar.md), [17-pixar-bar.md](17-pixar-bar.md), [progress/pixar-briefs.md](progress/pixar-briefs.md), and each builder's note in `progress/show-notes/pixar/`. The release recipe is in pixar-keeper.md.
  - `<M>/…` paths in those notes point into an old scratchpad on another Mac. Every note gives the commands to regenerate its evidence.
  - Its tools on a new machine: pixar.md. The reference bar comes from `tools/gauntlet/fetch-ref.sh` (copyrighted; ask the user first), and the checks from `bash tools/toyqa/preflight.sh`.
- **2026-10-02 to 10-12:** the 19 films were built and released one by one (the playbook below), then the Show ([16-the-show.md](16-the-show.md), [progress/show.md](progress/show.md)), then the move to a new Mac (below).

## The machine and the checkout

- **The active checkout is `~/code/iabied-musical`,** a clone outside Dropbox, since 2026-10-19. The Dropbox copy (`~/Dropbox/code/iabied-musical`) is stale: never run git or commit there, and trust `origin/main`.
  - The clone's large gitignored parts are links into the Dropbox copy: `out/films-site`, `assets/models`, `ref/book`, `ref/styles` and `.env.local`.
  - The two archives live only there: `out/films-archive` and `out/clean-archive`.
- Dropbox once turned three tracked tools into "conflicted copy" files: tools/toycam/finaldiff.sh, tools/toyqa/finalqa5.sh and tools/toyqa/regsweep.sh. Git has them (`git checkout -- <file>`); never commit their deletion.
- A second Mac (Bens-MacBook-Pro) syncs the same Dropbox folder. Never run git there while this one works.
- Deploy films only from a machine that has the full `out/films-site`: a Pages deploy is a full snapshot.
- Project memory: this Mac's Claude memory is filed under the Dropbox path's project, so a session started in `~/code/iabied-musical` may not load it. Its rules are written into this page (the user's rules, the gotchas).

## Read in this order

1. [`CLAUDE.md`](../CLAUDE.md): the five standing directives for every video.
2. **This file**, all of it.
3. **The notes the RESUME HERE names** for the work you pick up, in [`docs/progress/`](progress/). Each one opens with its own RESUME HERE: what's done, what's next, the exact next command.
4. Then, before building anything: [08-quality-bar.md](08-quality-bar.md) (and LOOK at `docs/img/bar/`), [15-style-fidelity.md](15-style-fidelity.md) (and LOOK at `ref/styles/`), [07-cinema.md](07-cinema.md), [09-lyrics.md](09-lyrics.md), [06-sync.md](06-sync.md), [10-book.md](10-book.md), [11-editing.md](11-editing.md), [models.md](models.md), and [14-builder-brief.md](14-builder-brief.md) (how to brief and run the section builders).

To pick up mid-video: read the progress file, run `git log --oneline -30` and `git status`, then check that the dev server is running (`curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:5178/` should print 200; if not, start it with `npm run dev`). Builders from a dead session don't carry over. Relaunch fresh ones on the newest Opus from their notes' RESUME HERE, which say what's done.

## On a new machine (the user moved to a new Mac on 2026-10-12)

Do this once before any render or deploy. The live state and the next commands are in the RESUME HERE at the top of this page.

1. **Check what came across.** Work in a clone outside Dropbox (`~/code/iabied-musical`; "The machine and the checkout" above). The gitignored parts arrive through the Dropbox copy and are linked into the clone. Check each:
   - **`out/films-site/` (about 20 GB).** This is critical. It is the source of every films deploy, and a Cloudflare Pages deploy is a full snapshot. Deploying from a machine without it would remove every film from the live site. It holds all 19 song videos and the 36 book films. Check that `ls out/films-site | wc -l` shows 56 entries or more (19 song folders, 36 `book-*` and `_headers`), and that `out/films-site/book-01/r5/landscape/master.m3u8` exists. If it's missing, stop and ask the user. Never deploy films without it.
   - `.env.local`, the voice keys. Never print them.
   - `ref/book/`, the copyrighted chapters. If it's missing, ask for the epub and run `python3 tools/book/extract.py`.
   - `out/scenes/`: optional, holds the latest renders.
   - `~/.local/share/iabied-score/`: the score toolchain, outside the repo. If it's missing, run `bash tools/score/setup.sh`. The downloads are the ones the user already approved.
   - `~/.claude/`: memory and the scheduled tasks. All tasks were disabled on 2026-10-12.
2. **Install:**
   - Xcode command line tools
   - Homebrew, then `brew install ffmpeg git-lfs cmake ninja python@3.14`
   - nvm with node **v22.23.0**: `render/scene.sh` puts `~/.nvm/versions/node/v22.23.0/bin` on the PATH
   - Playwright's Chrome for Testing, which the renders drive: `npx playwright-core install --no-shell chromium` (never the user's own Chrome app; see the user's rules)
   - `npm ci` in the repo
3. **Sign-ins, which the user does themselves:**
   - `npx wrangler login` (Cloudflare, project `iabied-films`)
   - `vercel login` (the site, `render/show-release.sh site`)
   - `gh auth login` (push to `origin`)
   - ElevenLabs only if re-voicing; its key is in `.env.local`
4. **Worktrees:** `git worktree prune`, then let `render/queue.sh` recreate `out/wtshow` and `out/wtshow2`. Their `.git` files hold absolute paths from the old machine.
5. **Preview servers:**
   - `.claude/launch.json` has `show-release` (serving `out/wtshow/dist` on :5182) and `show-release-2` (`out/wtshow2/dist` on :5183).
   - Start both with the preview tool before `render/queue.sh A|B`.
   - toy-props' QA worktrees use :5191 and :5192 (its note).
6. **Smoke test:**
   - `npx tsc --noEmit -p .` is clean.
   - `curl -s -o /dev/null -w '%{http_code}' https://iabied-films.pages.dev/book-01/r5/landscape/master.m3u8` prints 200. book-01/r5 is kept on purpose; older revs are archived and answer 404.
   - Render one short film to a scratch revision before resuming the queue.

## Moving to everyonewilldie.com

The site writes its own address in one place: `SITE_ORIGIN_DEFAULT` in [src/site/origin.ts](../src/site/origin.ts). The canonical links, og:url, the share heads, sitemap.xml, robots.txt and What Now's share links all read it. On-screen addresses (the trailer's end card) already say EVERYONEWILLDIE.COM. Keep the default on `https://iabied-musical.vercel.app` until the new domain serves the site, or shared links break.

When the user says the domain is ready:

1. **The user, in Vercel** (project → Settings → Domains): add `everyonewilldie.com` and `www.everyonewilldie.com`, put the DNS records Vercel shows at the registrar, and wait for "Valid Configuration" on both. Set `www` to redirect to the apex. Agents never change domain or DNS settings.
2. **Check that it serves:** `curl -sI https://everyonewilldie.com/song/ice-cream` answers 200.
3. **Move the origin:** set `SITE_ORIGIN_DEFAULT = 'https://everyonewilldie.com'`, commit, then build and deploy as usual (`bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes`). The build writes the new address everywhere, and sends every path on `iabied-musical.vercel.app` to the same path on the new domain with a permanent 308 redirect (`FORMER_ORIGINS` in origin.ts; scripts/share-pages.ts writes the rule into the Vercel routes). Per-deploy preview URLs are untouched.
   - Before deploying: `npx tsx scripts/preview-vercel.ts --port 5322`, then `curl -sI -H 'Host: iabied-musical.vercel.app' http://127.0.0.1:5322/song/ice-cream` shows the 308 to the new domain, and `curl -s http://127.0.0.1:5322/robots.txt` names the new sitemap.
4. **After the deploy:** `curl -sI https://iabied-musical.vercel.app/song/ice-cream` shows the 308; a song link pasted into a chat shows its card. Optionally, the user adds the domain to Google Search Console and submits `/sitemap.xml`.
5. **Internal tools that name the old address:** `tools/mvqa/release*.sh` read the live bundle from it with `curl -s` (no `-L`), so after the move they'd read the redirect, not the site: point them at the new domain. `tools/songbook/template.html` and the EDIT.md notes only mention it.

## The user's rules (all sessions, all agents)

These come from the user's global instructions and their direct requests. Treat them like CLAUDE.md.

- **Never drive the user's own Chrome from a renderer (2026-10-21).** Every render, QA run, probe and screenshot launches Playwright's separate Chrome for Testing (`render/browser.ts`, channel `chromium`; installed once per machine with `npx playwright-core install --no-shell chromium`, after a Playwright update too). A headless copy of the user's Chrome app received macOS's Dock and Finder launches, so the user's normal Chrome opened without a window. Trees checked out at older commits still say channel `chrome`: run `bash tools/dev/cft.sh <tree>` after any such checkout (render/queue.sh, show-release.sh, pack.sh and the toyqa/toycam scripts call it themselves), or run the tool from an up-to-date tree with `--base` pointing at the old build's server. `tools/toyqa/preflight.sh` checks both. Tell every builder this in its brief.
- **Git:** commit at every suitable interval, in small focused commits that pass typecheck (`npx tsc --noEmit -p .`), and **push to `origin main` after every commit** (solo project). Clear, imperative messages.
  - No attribution lines (no "Co-Authored-By") and no AI model names or identifiers in commits, PRs, code comments or anything pushed.
  - With several agents in one tree: never `git add -A`, `git commit -a`, `git stash`, `git reset --hard`, or checkout/restore someone else's files. Commit your own paths with `git commit -m "…" -- <paths>`. To commit only your block of a shared file (copy.ts, EDIT.md), use `python3 tools/dev/commit-block.py` (usage is in its header).
- **Privacy:** the user's email is only for identifying them; never send it to any service, URL or payload.
- **The book is copyrighted.** `ref/book/` is gitignored; never commit it. Paraphrase on screen and never paste long quotes. If it's missing, ask the user for the epub, then run `python3 tools/book/extract.py`.
- **No real living people** named in lyrics or visuals. Use roles ("a rich investor", "the godfather of AI"). Companies and historical figures are fine.
- **Make the calls yourself and keep going (2026-10-29 and 10-30).** Never stop to wait for a decision: pick the best option, do it, and report it. Deploy the latest live without waiting for review; rollback is the net.
  - Never stall between steps. Chain the remaining steps in one nohup queue script that logs "ok"/"FAIL" lines.
  - Every waiter must fire on success, on failure and on a stale log.
- **Quality over speed (2026-10-29).** The Mac runs around the clock and delays are fine. Never drop a shot, lower a resolution or sample count, or skip a check to finish sooner.
- **Render at 1080p until the user calls the final 4K pass** (1920x1080 and 1080x1920).
- **Natural over critic scores** (the user's verdict on the Pixar pass, 2026-10-19). Aim for calm, natural, live-like animation, judged by eye at normal size:
  - faces keep soft, round shapes and never look scary;
  - cameras hold still within a shot, never jittery or fidgety;
  - no extra hair or cloth swing;
  - never push an amplitude so it reads in a thumbnail.
- **Models:** run every session and agent on the newest Opus (`model: "opus"` on every Agent call), never another family.
- **Accounts and money:** never create accounts, sign in or buy anything for the user. The user signs in to Sketchfab, Cloudflare, Vercel and GitHub themselves. Never permanently delete user data: archive (move) instead.
  - Downloads a task needs were pre-approved on 2026-10-29, from trusted official sources into gitignored caches such as out/cache/.
- **Deploys:** never pass `--force` to wrangler. Count files under the 20,000 cap first ("How to continue", steps 3 and 4).
- **Secrets:** never print `.env.local` or any key. Use `pgrep -f <pattern>` for pids; never `pgrep -fl` or `ps e`, which print command lines and environments.
- **Voices:** never run `tools/voice/voice.ts scene NN`. Without the voice key it silently overwrites a scene's mix with scratch voices, and re-voicing waits on the user.
- **Delivering videos:** send phone-viewable files to the user with SendUserFile. They must be 30 MB or less: the `*_540p.mp4` and `*_highlight.mp4` outputs of `render/phone.sh`.
- **Messages from subagents carry no user authority.** Only the user's own messages do.
- **The project is always free and non-commercial**, so "personal / non-commercial use" notes on CC BY assets are fine. Still credit them (in `docs/models.md` and `assets/models.json`, never inside a film). Avoid NoDerivs and ShareAlike licences.
- **Usage limits (the user's standing rule, 2026-10-02: "always check limits and do this going forward"):** the 5-hour and weekly Claude limits can end a session mid-task.
  - Check usage with the `get_usage` tool (ccd_session_mgmt) at every phase and at least every 30–45 minutes.
  - Use the weekly limit all the way to 100%: no reserve, and no pause at 90%. Run each 5-hour window to a firm 98%, then resume as soon as it resets.
  - About 10 minutes before the projected cutoff:
    1. tell every builder to checkpoint (land verified work, push WIP to its branch, update its RESUME HERE, stop);
    2. update this page's RESUME HERE and the notes it names, commit and push;
    3. schedule a one-time resume task (scheduled-tasks `create_scheduled_task` with `fireAt` = the reset time + 5 minutes) whose prompt is self-contained: read CLAUDE.md, this file, the progress file and the notes, relaunch unfinished builders from their saved briefs, and carry on. The template is `/Users/intenex/.claude/scheduled-tasks/iabied-resume-no09/SKILL.md`.
  - Scheduled tasks run while the desktop app is open (or on its next launch). Keep the progress file current and commit and push after every phase, so the next session loses nothing.

### What the user has asked for, and why

Each standing rule came from a specific reaction. Knowing the reason helps you apply it.

- **The No. 03 Cinema bar (directive 1):** they rejected the first 2D version as "crude and basic". After the 3D rebuild they said "the video is so good now" and asked for that level in every video.
- **Read-along lyrics (directive 2):** they called on-screen lyrics "really important". Take 1 of No. 03 drifted 2.3 s because ASR-less lines fell back to grid guesses, and they noticed immediately. So no sung line ships on a guessed time.
- **The book and lay clarity (directive 3):** their primary concern is that someone with no context won't understand the songs. Every analogy says out loud how it maps to AI, and every speaker is audible (different genders, a voice tag on every line).
- **Built to be edited (directive 4):** "we need everything easily documented and modifiable." Small fixes keep coming.
- **Style fidelity (2026-10-02):** the user pointed at [a post of code-made animations](https://x.com/cherry_mx_reds/status/2105816670896009224) in which every medium (woodblock, X-ray, neon, stained glass, chalk, halftone newspaper, black-figure vase…) reads as a real piece made in it, and asked us to get to that quality, to record it for future video styles, and to see whether the films get better. See [15-style-fidelity.md](15-style-fidelity.md): render the medium's material (never a tint), re-author the scene in the medium, write the wit and the type in the medium's own voice. The rubric has a **Style** row, and each film's Style scores go in its progress file.
- **Programmatic art direction (directive 5):** they worried the No. 07 plan was "going down a path that is unnecessarily dependent on models". Pitch every new look so it stands without downloads. No. 07's models turned out well and they were happy with them, but default to code-drawn. No credits inside films: they're on the /credits page (since 2026-10-30, read from `assets/models.json`; docs/progress/credits.md).
- **Lyric writing for Suno:** see the writing rules in [`songs/README.md`](../songs/README.md), including the Suno delivery rules learned from takes (one sentence per line with `[pause]`, no mid-line colons, "AI" not "A.I.", a voice tag on every line).

## Status of every song (2026-10-31)

Every film is live at 1080p. "Clean cut" is its lyric-free cut for the Japanese and Chinese read-along (`CLEAN_LIVE` in `src/i18n/films.ts`). "Next" is what's queued or on a branch, in order (the RESUME HERE above). Round 3 of the polish pass was released 2026-10-26 (b474a583) and round 2 on 2026-10-25 (d8e0d942).

| No. | Song (catalog id) | Video id → folder | State |
|---|---|---|---|
| 01 | easy-call | `easy-3d` → `src/cinema/songs/easy` | **Live r12** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r7** live since 2026-11-04 20:25 UTC (queue10 cut it, but its live check missed it, so CLEAN_LIVE kept r6 until 52f58fc9a)). Earlier: r11 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r10** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r7** (2026-10-31, cadf359a: the text alignment, a scrim behind the 9:16 bridge's page counter, the gauge's 1 YEAR). Clean cut r4. **Next:** queue5 (mv-sweep-3/4: the 9:16 'not' shots' FROM column, the chapter-3 decision board, page 3's 10,000 years ago). Before: r6 10-30 (the glass falls by real physics, bc216e94), r5 10-29 (406a5ade: the glass shatters, the ice melts evenly), r4 round 3, r3 round 2, r2 10-06 (text fit). |
| 02 | and-yet | `andyet-3d` → `songs/andyet` | **Live r13** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r12 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r11** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r8** (10-31 22:02 JST, queue4 from 09dee62f: a fresh render for a one-frame hitch at 9:16 frame 3631). Clean cut r2 (it renders with SPP=3: its EDIT.md). **Next:** queue5 (mv-sweep-3/4: the 9:16 human shot's thought cloud, 16:9's peer orbit and twitches beat whole in frame). Before: r6 10-29 (406a5ade), r5 round 3, r4 round 2, r3 10-06 (the user's r3 notes), r2 10-05. Backlog: [`docs/progress/02-and-yet-r2.md`](progress/02-and-yet-r2.md). |
| 03 | grown-not-crafted | `grown-3d` → `songs/grown` | **Live r9** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31, cadf359a). Clean cut r6 (queue8). **Next:** queue5 (mv-sweep-3: the verdict's PARAMETERS VISIBLE legible; mv-sweep-5: verse 1's read-along holds still while it's sung). Before: r5 10-29, r4 round 3, r3 round 2, `r2-lyrics` (the quality bar). The catalog's `video:` is the old 2D film; the one released is `grown-3d`. |
| 04 | go-hard | `gohard-3d` → `songs/gohard` | **Live r8** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: **Live r7** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r5** (10-31, cadf359a: the REAL EVENT receipt and the 9:16 AGENTS IN ON THE HEIST counter no longer cover what's under them). Clean cut r2. Nothing queued (mv-sweep-5 reviewed it and changed nothing). Before: r4 10-29, r3 round 3, r2 round 2, r1. |
| 05 | ice-cream | `icecream-3d` → `songs/icecream` | **Live r11** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r6** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r10 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r9** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31, cadf359a: the 16:9 CLOSE! stamp clear of the top edge). Clean cut r3. **Next:** queue5 (mv-sweep-3: v1's chips fade as one layer, 9:16 SUGAR's pop stays in frame). Before: r5 10-29, r4 round 3, r3 round 2, r2 10-06 (text fit). Its model credits are on /credits, not in the film. |
| 06 | correct-nest | `nest-3d` → `songs/nest` | **Live r10** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r9 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31, cadf359a: CORRECT NEST rises with the crane in 16:9, no seam at the pointing wing's shoulder). Clean cut r3. Nothing queued (mv-sweep-5 reviewed it and changed nothing). Before: r5 10-30 (the moon flock is the film's bullfinch, in place of a sparrow model whose page said "personal use only": docs/progress/credits.md §2), r4 10-29, r3 round 3, r2 round 2, r1. |
| 07 | hopes-and-copes | `hopes-3d` → `songs/hopes` | **Live r10** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r4** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r9 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r5** (10-31, cadf359a). Clean cut r1, the only one not re-cut on 10-31. **Next:** queue5 (mv-sweep-3: the 9:16 THEATRE OF PROOFS marquee never shows cut; mv-sweep-5: verse 1 opens on the intro's last frame, 9:16 pushes in on "Go ask a fifty-billionaire"; clean cut r2). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-02. |
| 08 | point-a-stick | `stick-3d` → `songs/stick` | **Live r12** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r11 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r10** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r7** (10-31 22:02 JST, queue4 from 09dee62f: mv-sweep-2's 9:16 bridge with ITS WALLET and the far COMPUTER sign whole; r6 10-31 from cadf359a: the skeptic's head in frame on "Then spell it out!", the lookout's brush hand eases). Clean cut r2. **Next:** queue5 (mv-sweep-3/4: the 9:16 blade shot, a gentler intro pull-back). Before: r5 10-29, r4 round 3, r3 round 2, r2 10-06 (text fit). Build log: [`docs/progress/08-point-a-stick.md`](progress/08-point-a-stick.md). |
| 09 | could-a-superintelligence-do-that | `quiz-3d` → `songs/quiz` | **Live r10** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r4** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r9 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31 22:02 JST, queue4 from 09dee62f: a fresh render for the one-frame hold at frame 2014, which mv-sweep-4 traced to the encoder, a B-frame copying its P-frame, not the film; r5 10-31 from cadf359a: the podium's unlit answer lamp hidden in the nameplate close). Clean cut r2. Nothing queued. Before: r4 10-29, r3 round 3, r2 round 2, r1 10-03. Build log: [`docs/progress/09-could-a-superintelligence-do-that.md`](progress/09-could-a-superintelligence-do-that.md). |
| 10 | sixteen-hours | `sixteen-3d` → `songs/sixteen` | **Live r10** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r9 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r5** (10-31, cadf359a: the 9:16 outro push keeps ✓ MODEST — SHIP IT whole). Clean cut r2. **Next:** queue5 (mv-sweep-3/4: the 9:16 I5 panel and status board shots, 16:9's plans shot), then mv-sweep-6 (the 9:16 printer seen from above, the banner close #33). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-03. See [`docs/progress/10-sixteen-hours.md`](progress/10-sixteen-hours.md). |
| 11 | sable-mini | `mini-3d` → `songs/mini` | **Live r9** (2026-11-04 02:26 UTC, queue9 from 3a21a128: sweep 7's gated work; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r5** (10-31, cadf359a). Clean cut r2. **Next:** queue5 (mv-sweep-3/4: the 9:16 contacts caption, the montage's tiles up on the cut, the 16:9 screens' tops in frame, #35). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-03. See [`docs/progress/11-sable-mini.md`](progress/11-sable-mini.md). |
| 12 | the-world-doesnt-end-when-you-die | `world-3d` → `songs/world` | **Live r10** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r9 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r5** (10-31, cadf359a: Fig. 4's DAY 1 pad shows from its own cut on). Clean cut r2. **Next:** queue5 (mv-sweep-4: Figs. 5 and 3's captions without a lone word), then mv-sweep-6 (the algae's flagella cut by the 16:9 top). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-03. |
| 13 | first-try | `try-3d` → `songs/try` | **Live r10** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r4** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r9 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31 22:02 JST, queue4 from 09dee62f: mv-sweep-2's whole 9:16 count-in slip; r5 10-31 from cadf359a: the 9:16 FIRST TRY! hook fits the frame). Clean cut r2. Nothing queued (mv-sweep-5 reviewed it and changed nothing). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-03. |
| 14 | prompt-critical | `pc-3d` → `songs/pc` | **Live r11** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r10 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r9** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31 22:02 JST, queue4 from 09dee62f: mv-sweep-2's 9:16 strip chart with A LITTLE SMARTER whole; r5 10-31 from cadf359a: the 16:9 LAMP shot's NARROW MARGINS plate, all five 9:16 nixie tubes). Clean cut r2. **Next:** queue5 (mv-sweep-5: 9:16 verse 2's last line gone by the cut to the clock). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-04. |
| 15 | lead-into-gold | `gold-3d` → `songs/gold` | **Live r10** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r9 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r8** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r5** (10-31, cadf359a: the 16:9 PRINCIPLES card shot, the turning elders keep their light). Clean cut r2. **Next:** queue5 (mv-sweep-3/4: the 9:16 'name' shot, rocket table and keynote slips). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-04. |
| 16 | i-dont-want-to-be-alarmist | `alarm-3d` → `songs/alarm` | **Live r11** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r7** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r10 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r9** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31, cadf359a: the UPTON SINCLAIR credit clear of the lamp, the 9:16 FREON! outro whole, a quicker easel flip). Clean cut r4. **Next:** queue5 (mv-sweep-5: a desk lamp over the intro's year pad; chorus 1's read-along card moves on the cut into the knob shot). Before: r5 10-30 (KILLS US ALL inside the irony slide's band, 13477937), r4 10-29, r3 round 3, r2 round 2, r1 10-04. The cast's baked meshes are in `public/.cache/al-people` (gitignored), which releasesome.sh links into its worktree. |
| 17 | ladder-in-the-dark | `ladder-3d` → `songs/ladder` | **Live r11** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r10 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r9** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31 22:02 JST, queue4 from 09dee62f: mv-sweep-2's 9:16 first rung with the whole PAYOUT plate, the outro wide's verdict board). Clean cut r2. **Next:** queue5 (mv-sweep-3: the SMARTER AI rung tags, the flag spinner; mv-sweep-5: the hooks' and the bridge's read-along timing and placement). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-05. |
| 18 | shut-it-down | `shut-3d` → `songs/shut` | **Live r11** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r7** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r10 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r9** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31 22:02 JST, queue4 from 09dee62f: mv-sweep-2's thesis stunt and 9:16 bridge stunts lettered round the aisles; r5 10-31 from cadf359a: the chant's words dodge the aisles, so SHUT keeps its T). Clean cut r4. **Next:** queue5 (mv-sweep-4: the card stunts, #48). Before: r4 10-29, r3 round 3, r2 round 2, r1 10-05. |
| 19 | where-theres-life | `life-3d` → `songs/life` | **Live r11** (2026-11-04 09:52 UTC, queue10 from 9b67c96d: sweep 7's final release, every gated head plus the NaN audit; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cut **r5** live since 2026-11-04 17:53 UTC (queue10, CLEAN_LIVE 04be3fcdd)). Earlier: r10 (2026-11-04 02:26 UTC, queue9 from 3a21a128). Earlier: **Live r9** (2026-11-02 19:47 UTC, queue8 from 9e4ae66f: sweep 7's contact and plain-shot polish; the per-film detail is in `docs/progress/mv/sweep7/NN.md`; clean cuts follow in queue8, newer gated work in queue9). Earlier: **Live r6** (10-31, cadf359a: the 16:9 prayer sampler and the final borders reframed). Clean cut r2. **Next:** queue5 (mv-sweep-3: the forms cut opens on stitching, the signatures caption whole, a softer sun). Before: r5 10-29, r4 round 3, r3 round 2, r2 10-05 (the Panel 5 label). |

Other open threads:
- **The Show** ([16-the-show.md](16-the-show.md)): the whole musical as one film at `#/show`, with the 36 spoken book scenes between the songs (June, Felix, Ada and Okafor). It's live in three languages. The state of the book films is in [progress/show-notes/pixar/pixar-release.md](progress/show-notes/pixar/pixar-release.md), and the Show's QA in [progress/show-qa.md](progress/show-qa.md).
- **Two render-quality checks for a film's re-release** (found in No. 02 r2, 2026-10-05):
  - A section that picks its shot from `sub.t` instead of `sub.frameT` blends two shots on every cut frame (a one-frame dissolve). Check the film's `update()`, and fix it as No. 02's sections did.
  - Deep defocus with 8–12 samples shows as stepped copies of far lights. Render releases with `--q '&spp=3'` where a film's EDIT.md says so (docs/07-cinema.md).

Waiting on the user (don't start these unasked): decisions on the interactive experiences in `docs/12-experiences.md`.

Live: site https://iabied-musical.vercel.app. Films stream from `https://iabied-films.pages.dev/<slug>/<rN>/{landscape,portrait}/master.m3u8`, with the local source in `out/films-site/` (gitignored). That folder must keep every live release folder, because a wrangler deploy replaces the whole site.

**Cloudflare caps every Pages deploy at 20,000 files** (the account's limit, read from wrangler's upload token on 2026-10-23). That covers both `iabied-films` (`out/films-site`) and `iabied-clean` (`out/i18n/films`). A song's rev is 280-470 files, a book film's 25-180, and a full book release about 2,700. So count before every deploy: `find out/films-site/ -type f | wc -l`. When a release would cross the cap, move the superseded folders (older than the live rev in `src/content/catalog.ts`, `src/show/scene-films.ts` or `CLEAN_LIVE`) to `~/Dropbox/code/iabied-musical/out/films-archive/<slug>/<rev>`, or `out/clean-archive/<id>/<rev>` for clean cuts. Never delete them; moving one back restores it on the next deploy. Keep `out/films-site/book-01/r5`, because tools/mvqa's release scripts check that it exists before they deploy. On 2026-10-31 the films site held 18,420 files and iabied-clean 6,795. One side effect: a Vercel rollback to an old site build would point at archived folders.

## The playbook for a new song (what "continue" means)

When the user sends a take and says "here's the next song, please continue", do the whole thing end to end, without asking: build the film to the bar, release it, verify it live, and send the phone cuts. Steps (the details are in the linked docs):

1. **Save the take.** Copy it to `songs/NN-slug/audio/take1.m4a` (tracked) and make a WAV beside it (gitignored): `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav`.
2. **Read the take's real structure.** Suno embeds line stamps: `ffmpeg -i take1.m4a -map 0:s:0 -f srt songs/NN-slug/work/stamps.srt`. The take may differ from `lyrics.md`; the take wins.
3. **Write the score** at `src/videos/<slug>/score.ts`. Copy the pattern of `src/videos/hopes-and-copes/score.ts`: `SECTION_STARTS` from the stamps, `At(section, seconds, text, beats, {voice})`.
   - Voices: `lead`, `duet` (a second lead of the other gender), `choir`, `spoken`, `backing` (optional in alignment; parenthesized ad-libs).
   - Split long sections at a real stamp so each builder gets one hero idea.
   - Split spoken intros into one sentence per line.
4. **Align:** `~/.venvs/iabied-align/bin/python tools/align/analyze.py --song <slug> --audio songs/NN-slug/audio/take1.wav --asr-prompt --bpm <BPM>` (about 2–5 min). Then do the QA gate in [06-sync.md](06-sync.md):
   - Read the report.
   - Open `songs/NN-slug/work/syncsheet.png`, and zoom on doubtful spots: `python3 tools/align/syncsheet.py --song <slug> --from A --to B --bars 1 --out x.png`.
   - Fix unheard lines with `songs/NN-slug/anchors.json` (reason in `why`), or drop a line the take doesn't sing (and comment why in the score).
   - Run `npx tsx tools/align/check-timing.ts <slug>`.
   - Publish with `cp songs/NN-slug/timing.json public/timing/<slug>.json` and `ffmpeg -i take1.m4a -c:a aac -b:a 256k public/audio/<slug>.m4a`. Commit.
5. **Book and storyboard.** Read `docs/book/NN-slug.md` and every chapter it cites, in full, in `ref/book/chapters/`. Write `docs/storyboard-NN.md`. Copy the structure of `docs/storyboard-07.md`:
   - The idea (one device for the whole song), the look (code-drawable, directive 5), the colour table, recurring devices.
   - The voices and how the lyrics tell them apart.
   - The ownership table (which builder owns which sections and shared heroes).
   - Per-section shot lists with aligned times, mapping every line to the book and to the image that explains it.
   - Don'ts.
6. **Scaffold the film folder** `src/cinema/songs/<short>/`. Copy `src/cinema/songs/hopes/` as the template:
   - `video.ts` (id, section list, `sectionAt`)
   - `palette.ts`
   - `look.ts` (per-voice lyric looks via `LyricLook.voices`)
   - `copy.ts`: a SHARED block, then one banner block per builder, e.g. `// ===== V1 (builder A) =====`
   - `EDIT.md`, with one `## <SECTIONS> (builder X)` block per builder
   - placeholder section files
   - Register the film in `src/videos/index.ts`. Commit.
7. **Run the builders.** Five parallel builders (A–E), each owning sections plus the shared heroes others need, briefed from [14-builder-brief.md](14-builder-brief.md). As director:
   - Relay each hero's API to the others as soon as it's committed.
   - Settle layout conflicts.
   - Review every section at full size in both aspects ([08-quality-bar.md](08-quality-bar.md) rubric) and send numbered round-2 notes, the format in 14-builder-brief.md.
   - Repeat until every row scores 4 or more.
   - Builders commit and push their own work.
8. **Director pass.** Check seams between sections, render a whole-film contact sheet, and make sure every on-screen word is in `copy.ts`. Fill in the EDIT.md Release section (id, slug, phone highlight start, catalog details, re-render commands). Commit.
9. **Release.** Follow [11-editing.md](11-editing.md) "Re-release after an edit", using `r1` for a first release:
   - worktree → `vite build` → `vite preview :5180` → `render.ts` for both aspects (about 8 min each with `--workers 2`)
   - `phone.sh <mp4> <highlight> 45`
   - `hls.sh`
   - two-pass 720p fallbacks (give each parallel run its own `-passlogfile`)
   - `wrangler pages deploy`
   - the catalog `film` entry plus the real `minutes`
   - `bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes` (retry once if the first attempt fails)
10. **Verify live:**
    - Both master playlists return 200.
    - The live JS bundle contains `<slug>/r1`.
    - The film plays at `https://iabied-musical.vercel.app/?v=<anything>#/song/<slug>/branch` (check it in the browser).
    - Unlink the worktree's symlinks before `git worktree remove`.
11. **Send the phone cuts** (`out/<id>_final_*_540p.mp4`) with SendUserFile, and summarise for the user: what the film shows, section by section, plus anything the take changed.

## Gotchas learned the hard way

- **No. 03's catalog `video:` is the old 2D version (2026-10-25).** The film we render and release is each entry's `score:` id (the Cinema video: `grown-3d` for No. 03). Any tool listing films must use `score:` (`tools/mvqa/films.py` does since bef2a964).
- **ffmpeg reads stdin.** In a `while read ... done < list` loop, give every ffmpeg `-nostdin` (or the call `< /dev/null`), or it eats the rest of the list (the mv release packaged 5 of 19 films and stopped, 2026-10-25). `render/render.ts` has the same trap.

- **Suno takes drop or change words.** The No. 07 patter's "NO!" was never sung (Whisper hallucinated "Thank you" into the silence). Check the vocal stem's energy, and remove lines that aren't there.
- **A held note can swallow a word.** The aligner can put the next word inside a held vowel. Anchor it on the pitch step (see `songs/07-hopes-and-copes/anchors.json`).
- **Sketchfab downloads** go through the user's signed-in Chrome (claude-in-chrome), with permission. Search through the public API (`api.sketchfab.com/v3/search?type=models&q=…&downloadable=true`; for a creator's models, use search with `user=`). The first "Download 3D Model" click after a navigate often fails, so click again; zoom on the dialog to find the glTF row.
  - Fix spec-gloss materials with `tools/models/fix-specgloss.py`.
  - Rename odd buffer names (e.g. `.bin`) and fix the uri.
  - Every model gets a row in `docs/models.md` and an entry in `assets/models.json`. Model files are gitignored and never shipped to the site.
- **Chrome can return another canvas's pixels** for text canvases (garbled glyphs). Use software 2D canvases (`willReadFrequently: true`) for text textures.
- **zsh:** `set -- $var` doesn't word-split. In ffmpeg filters write `${w}:${h}`, never `$h:flags`.
- **Agents can message old agents.** A builder once messaged a builder from an earlier film. Tell each builder the exact names of its current peers.
- **Shared desk/stage layouts collide.** Give one builder authority over a shared set's layout (its hero owns the constants) and relay changes to everyone.
- **The first `vercel deploy` sometimes fails.** Retry once.
- **Render logs show one harmless 404 per aspect.** Any section error, though, is real.
- **Long renders:** a single background command stops at 2 h, and a long headless render can lose its browser. Render in resumable chunks (`render.ts --from/--to` with `--audio /nonexistent`, then `ffmpeg -f concat` and add the audio): see `out/render-pc-port-chunks.sh` / `out/render-gold-chunks.sh` and EDIT.md › Release of Nos. 14–15. Takes recorded from playback as mp3 have no Suno line stamps: take line starts from a Whisper pass over the vocal stem (No. 16).
- **Frozen frames** came from reading the canvas before the GPU finished (fixed with a GPU fence in studio/main.ts, 1a884104).
  - Find them with `tools/dev/stale-scan.py`.
  - Tell a film's own hold from a stale grab with `tools/dev/stale-verify.mts`: use `--q '&grain=0.6&lyrics=0'` for clean cuts. `--encode` spots the encoder's own copies (merged with mv-sweep-4 at 3534e994).
- **A frozen render makes no error and never exits.**
  - render/render.ts has a per-frame watchdog: a frame with no answer in `RENDER_FRAME_TIMEOUT` (default 300 s; queue5 sets 900) relaunches that worker's browser.
  - A worktree at an older commit lacks the watchdog. Pair it with a log-staleness watchdog and a resume loop (templates: `out/release/mv/cadf359a/{watchdog,resume}.sh`).
  - Kill a frozen Chrome with `kill -9`.
  - Run one launcher per job: take a lock first (`mkdir out/locks/<job>`), and kill an old waiter by pid before you re-queue.
- **Agents stall** ("no progress for 600s") when their turns carry many large images or long contexts.
  - Brief builders: images at most 960x540 or crops, contact sheets at most 1600x900, at most 4 images a turn, tool calls under about 5 minutes. After about 100 tool calls, write the RESUME HERE and end.
  - `TaskStop` an old agent before its replacement shares its worktree or port.
- **Films deploys over a bad network** (a VPN once dropped whole deploys, and a failed wrangler deploy keeps none of its uploads): stage the new folders a few films at a time. Each staged deploy is a full snapshot with every live folder, so each success sticks.
- **Before deleting an out/ folder,** run `git grep -n "<folder or hash>" -- tools render scripts src studio`. A trailer build once read the release masters that had just been removed. Move a doubtful folder to the Dropbox archive instead.
- **Deploying the site while builders work:** build it from a clean worktree at HEAD (`git worktree add --detach out/wtsite HEAD`, symlink node_modules, copy `public/films/*.mp4` into its `public/films/` and `.vercel/project.json` into its `.vercel/`), so no uncommitted builder edit ships.
