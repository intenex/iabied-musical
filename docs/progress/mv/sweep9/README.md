# Sweep 9: the director's log (newest first)

Brief: [brief.md](brief.md). The user's rule: 100% of every 5-hour window, resume at each reset, until 100% weekly. Weekly resets 2026-11-15 07:00 UTC.

## 2026-11-10 05:45 UTC, window 4: sweep 10 takes over

Window 3 ended at 100% at about 01:40 UTC. Merged since: No. 16 `1f6fe436a`, No. 17 at its gated head `4da110f29`, No. 19 `b2f37f4d2`; all queued for release in three languages. The user then asked for a graphics pass on Fable 5.2: **the work continues in [../sweep10/README.md](../sweep10/README.md)**. Sweep 9's unfinished builders (02-07, 09, 11, 14; 08 and 01 never gated) are picked up by sweep 10's film builders, who land the in-flight work first. Still owed from sweep 9: second passes for 10, 11, 13; the trailer `edit5.json` check (shots changed in 10 and 12); ja/zh strings to check in 15, 18, 10, 11.

## 2026-11-10 00:10 UTC, window 3 open (resets 05:00 UTC; weekly 27%)

Window 2 hit 100% at about 20:35 UTC and cut off the kit and builders 10, 12-19. All resumed by message at 00:01.

**Merged (releases held for the kit):** No. 10 `mv9-10` (gated `ada94b6f2`) as `22067dc2c`: the timer hand, the darkroom sleeve, the locks that break, Q.E.D. whole, CHIPS for GPUs everywhere (whole-film re-render), the ja/zh plate labels. No. 13 `mv9-13` (gated `d796a4cd0`) as `555008b0e`: HIJACKED clear in 9:16, the twine, LANDED!, the wings on "hit the floor", RUPTURE, zh ransom letters upright. No. 18 reports gated `831c7d89f` (still working): it found every 9:16 stunt word BLANK in ja and zh-Hans (the block alphabet has no kana or hanzi), now typeset; No. 18's ja/zh 9:16 masters need a whole re-render.

**Second passes owed (their records' RESUME HERE list the rows):** No. 10 (P2 the split, O3 the desk, rows 8, 9, 12-18, 20; trailer `edit5.json` check, the hand and locks changed a lot), No. 11 (running again), No. 13 (after-clips for hijack and s5open, the under-lit verses, rows 6, 8, 11-13, 16, 9:16 of 15, 14, 19).

**00:27:** No. 12 `mv9-12` (gated `fb11475e5`) merged as `658124128`: the android rebuilt in porcelain, people who walk and swing their arms (spot-checked at full size), walkers one by one, calmer moves; left #18, #15, #13, #9, #10, ja 9:16 plate over the cartouche at 210.5. Trailer shot `b-probes` changes. Builder 02 started (owns `kit/hand-motion.ts` `tapCurve` this sweep, with a check of every film that calls it).

**00:52:** No. 15 `mv9-15` (gated `aa4bc5ae0`) merged as `365250976`: the scroll off the brother's head, the scales held through the line, the rivals upright, THE BILL whole in 9:16, the colour note read in time, the ja blueprint label. Whole-film re-render; No. 15's ja/zh lyric looks need re-exporting; new ja/zh strings to check (THE TUNNEL, CUT OPEN; the table counts; THE GOLDEN WORKE; the end card's break). Left: 17, 14, 21, 23, 18, 23b, the title's red on brown.
**01:00:** No. 14's first builder ran out of context ungated at `f27a71e1f`: the hands rebuilt film-local in `heroes/pc-hand.ts` (`hand-real.ts` untouched); director checked the steer and lever after-clips, they read as a real man's hand. Regression: the OFF-lever thumb goes 21 mm into the handle (234.2-235.6). `mv9-14b` started to fix it, gate, then the wall flicker (#7) and rows 9-24. Builder 01 started.

**Running:** `mv9-kit`; builders 11, 14b, 16, 17, 18, 19; new builders 09, 07, 06, 05, 04, 03, 02, 01 (named `mv9-NN`). Not started: 08. Wake-up at 05:01 UTC; backstop `iabied-mv9-backstop-w1` at 05:12 UTC.

## 2026-11-09 20:30 UTC, window 2 at about 90% (RESUME HERE at the 00:00 UTC reset)

Burn: 17% -> 89% of the window in 72 minutes with 11 agents (weekly 16% -> 26%). A full window is about 14% of the week, so about five windows remain this week; the weekly limit, not the windows, is what binds.

**Merged:** No. 11 `mv9-11` (gated `ca91843e9`) into main as `872cf8d49`: the thumb and hand (`hand-real` opt-in options; its default mesh hash unchanged, so Nos. 02, 09, 14, 16 are untouched), typing tied to taps, the bridge's fog, M1 as a satellite view, six clarity strings in en/ja/zh. **Release held** until `mv9-kit` merges (the kit changes every film's lyric swaps, so a release now would be rendered twice). No. 11 left: D10 the pocket drop's ghost copies, D13 the denim drum in a void, D8 the flat palm, D14 the 9:16 late banner, the ja 16:9 line at 22.6 touching the frame's top.

**Kit** (`mv9-kit`, record `kit.md` on its branch): faults 1-3 committed (`fdd8e4a14`, `a7f4f9023`, `e6f09e6ec`); hud and render fixes uncommitted in `out/wt-mv9-kit`; no gated head yet.

**At the reset, in order:** resume every agent the limit cut off (kit first) with SendMessage; resume `mv9-11` on its open list; start builders 09, 07, 06, 05 as the first of the remaining films; merge the kit the moment it's gated, then each gated film, and queue their releases (full renders, since the kit touches every film).

## 2026-11-09 19:05 UTC, window 2 open (resets 2026-11-10 00:00 UTC)

Window 1 ended at 100% at about 15:15 UTC (weekly 14%). It cut off `mv9-kit` (worktree `out/wt-mv9-kit`, uncommitted edits to `kit/lyrics.ts`, `hud.ts`, `render.ts`, `patchrelease.sh`) and critic 18 (file at 21 lines); both resumed by message at 19:02. Probes finished: all text audits, collide for every film (`out/collide/`), the blank-frame scan of all 114 masters (`probe/blackscan.tsv`, times now at 30 fps: the masters are 30 fps). Brief Part C added (what the kit owns, the scan, the audits, resuming).

Running: `mv9-kit`, critic 18, builders `mv9-19 16 12 14 10 13 15 17 11` (ports 55NN; worktrees `out/wt-mv9-NN`; records `NN.md` here on each branch). Next to start as slots free: 18 (after its critic), 09, 07, 06, 05, 04, 03, 02, 01, 08.

If this session is gone: each builder's branch `mv9-NN` and its record's RESUME HERE say where it stopped; resume by SendMessage if the agent is listed, else start a fresh builder with the same prompt plus "continue from your record".

## 2026-11-09 14:58 UTC, window 1 near 100% (RESUME HERE at the 19:00 UTC reset)

Burn: 19 critics took the window from 1% to 85% in 42 minutes, 12% of the week (about 340k tokens and 150 tool calls each). So a full window is about 7.5M agent tokens, about 14% of the week: about 15 builder runs a window, about 100 in the week.

Critics: lists in `critic/NN.md` (copied from `out/review/mv9/critic/NN.md`; frames beside them). If a film's list is thin or was cut off (check for its "Defects" table and "Judged fine" section), relaunch that critic first with SendMessage or a new agent told to continue its file. Probes run detached, no usage: `out/review/mv9/probe/run.log` (text audits in `probe/text-<id>.txt` and `probe/text/<id>/`, then `out/collide/`), and `probe/blackscan.tsv` (one-off BLANK, FLASH, STALE frames in all 114 masters; No. 02 16:9 has black frames at 77.567 and 160.100).

**Shared faults the critics found (fix once, in shared code, before the film builders):**
1. **Blank lyric plates:** `src/cinema/kit/lyrics.ts` `SWAP.ease` draws an empty slip or banderole for 6-8 frames between lines, and the older line blinks back to full before it (panel path about lines 599-636, `clearFirst`). Seen in Nos. 12, 13, 19; expect others. No. 14's opt-in `swapEase` was a local patch.
2. **Blank retry kept by the render:** `render/render.ts` can keep a blank frame on a retry (critic 02). Fix it, then patch the frames that `blackscan.tsv` lists.
3. **`hud.ts` callout second lines** dark on a dark plate (No. 01 `CALLOUT_SUB`; other films may share it).
4. **Pre-roll lines** appearing on the old shot then jumping at the cut (No. 01 at 46, 110, 185, 189).

**Clarity, a pattern to look for in every film:** songs that never say they're about AI (No. 06 never says AI at all; No. 03's bridge and analogies don't map). Directive 3 says each song stands alone.

**Window 2, in order, starting the moment it resets:**
1. `mv9-kit`: one builder on the shared faults above, on branch `mv9-kit` from `mv9-base`, merged first (it changes `kit/*`, so it needs a check of every film that uses the changed paths; list them).
2. Film builders from Part B of the brief, each given its `critic/NN.md`: 19, 16, 12, 14, 10, 13, 15, 17, 18 first, then 11, 09, 07, 06, 05, 04, 03, 02, 01 and 08. 8-10 at once while no release renders.
3. When the window's budget is gone: merge what's gated, queue patch releases, render through the wait. Trailer after the sweep's films.

## 2026-11-09 14:15 UTC, window 1 (resets 19:00 UTC)

Sweep 8 is live in all three languages and nothing is running. Base: `mv9-base` = main 28d490c04. No builders yet. All 19 critics launched at 14:14 UTC over the released masters (`out/review/mv9/masters.tsv`); each writes `out/review/mv9/critic/NN.md`. As they report, their files go in `critic/` here and the builders start, later films first.

**Next, in order:**
1. Copy the critics' files here, spot-check the top rows in the masters, rank the films.
2. Builders `mv9-NN` from Part B of the brief, 7-8 at once while no release renders, about 3 while one does.
3. When a window runs out: merge what's gated, queue patch releases (`out/queue/rolling.txt`, ranges in `out/queue/ranges/NN-<sha8>.txt`, `touch out/queue/site-defer` and `bash tools/mvqa/siteflush.sh start` first), and let them render through the wait.
4. At the sweep's end: trailer r10 if its shots changed, tiles, review kit (`python3 tools/offline/review-kit.py`), storage cleanup.
