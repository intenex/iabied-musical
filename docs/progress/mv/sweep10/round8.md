# Sweep 10, round 8 (from 2026-12-12 06:00 UTC; the week ends 2026-12-12 16:00 UTC)

The user, 2026-12-12 about 05:55 UTC: "continue hill climbing ... make all the music videos 1-19 not the June and Felix animations just the music videos as perfect as possible in every way ... use up 100% of the fable allocation because my weekly usage resets tomorrow at 8am so finish it all up before then but only on the highest leverage tasks ... use it all up completely without stopping early but that all work is saved but only use it on important things".

This reopens the pass that `README.md` closed on 2026-12-11. Everything in [round4.md](round4.md) holds (the three aims, calm and natural over all of them, phones as equals), with [round6.md](round6.md)'s builder changes 3 to 5 and [round7.md](round7.md)'s builder rules 2 and 3. This page gives the changes.

## Where things stand
- Rounds 6 and 7 are live for every film in en, ja and zh-Hans; trailer, hero and tiles are at r12. Main is `1b8e220e6`; `origin/mv9-base` equals main. No daemon, no render, no builder is running, so the GPU is free.
- The checkout is `~/code/iabied-musical` only (the Dropbox copy is gone). Worktrees `out/wt-mv9-NN`, branches `mv9-NN`, dev ports 55NN, records `docs/progress/mv/sweep10/NN.md`.
- Usage at the start: Fable 7%, all models 20%. Fable is the limit; 1% of Fable costs about 0.54% of all models. A critic is about 1.2% of the Fable week, a builder run about 3%.
- Nos. 01, 03, 06, 07 and 09 have had no builder since round 5. No film has had an independent look since round 4's critics: rounds 6 and 7 shipped on the builders' own checks.

## The critic (read-only, Fable, about 60 tool calls)
Round 4's critic (`round4.md`, "The critic", which builds on [../sweep9/brief.md](../sweep9/brief.md) Part A and its list of the user's classes of mistake), with these changes:
- Your file: `out/review/mv10/critic8/NN.md`; frames and helpers under `out/review/mv10/critic8/NN/`. Write the file early and keep adding to it. Edit nothing else anywhere.
- Masters: the newest English ones, `python3 tools/mvqa/masters.py <slug> 1920x1080` and `1080x1920` (the slug is the folder name under `songs/`).
- **Regression check first (about 12 calls):** the rows of `out/review/mv10/critic4/NN.md` and every `changed:` line your film's record `docs/progress/mv/sweep10/NN.md` gives for rounds 5, 6 and 7. Look at each in the released master and mark it `fixed`, `still there` or `worse`.
- Then the whole film in both aspects (1 fps sheets), every sung line in both aspects (is each word there, on time, readable, clear of faces and edges?), motion strips where things touch, land or cut.
- The four lists of round 4, each row with times in seconds, the aspect, and a size: `S` (under 20 builder calls), `M` (20 to 60), `L` (more).
- **Then "The run":** the three to five rows one builder run of 150 calls should take, in order. First what a stranger would call a mistake, then the single change that lifts the film most, then the cheapest rows of the AAA gap. Say plainly if the film deserves no run.
- End with the verdict line: `Verdict: N/10 against a major-label studio lyric film in this medium; builder runs it deserves next: 0, 1 or 2; the single change that would lift it most: ...`.
- Images you read: at most 960x540 or crops, sheets at most 1600x900, at most 4 a turn. One ffmpeg at a time.
- Final report, under 150 words: the regression count, the run's rows in a line each, the verdict line, your file's path.

## The builder (Fable, about 150 tool calls)
Round 4's builder with round 6's changes 3 to 5 and round 7's rules 2 and 3, and:
1. **Start (10 calls at most):** `git status` in your worktree, `git merge origin/mv9-base`, `npx tsc --noEmit -p .`, your record's newest RESUME HERE, then `out/review/mv10/critic8/NN.md`. Your items are that file's "The run" unless your prompt names others. Check each row in the picture before you spend on it: critics can be wrong.
2. **One item at a time, land-ready after each:** gated, committed, pushed, and `Gated head: <sha>` plus the round's `changed:` lines so far (seconds; per aspect, and per language where they differ) written into your record under a "Round 8" heading, pushed. The Fable bucket can run out in the middle of your run; what is gated and recorded by then lands, the rest waits.
3. **Every frame is a pure function of film time** (no random numbers, no wall clock, no state carried between frames). Nothing that shimmers, boils or strobes by chance. If a change is not clearly better at full size in both aspects, revert it and say so.
4. **Words:** a new or changed on-screen string goes into the film's `copy.ts` with ja and zh-Hans where its other strings have theirs. Say so in your report.
5. Shared files stay closed (`src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, shared heroes, scores, timing): write a wish in your record.
6. Never touch the main checkout, `out/queue`, `out/release`, `out/films-site` or another builder's worktree. Probes at 960x540; one render of yours at a time, `--workers 2`; never edit `src/` while a render or QA script of yours runs. Renders use Chrome for Testing only (`render/browser.ts`), never the user's Chrome.
7. Pairs go to `out/review/mv10/NN/r8/`. At the end: RESUME HERE (done, verified, not verified, the exact next command, what is left ranked), push, stop your dev server, and report under 200 words (round 4's list).

## The director and the lander
- 19 critics at once from 06:10 UTC. As each reports, its film's builder starts, at most nine builders at a time, the lowest verdicts and the five untouched films first. What Fable is left after every film has had its run goes to second runs by verdict and by what each builder's report leaves ranked.
- **The lander is an Opus agent** (the director runs on Fable and stops when the Fable bucket is empty). It starts when the first wave has reported and by 70% of the Fable week at the latest. It lands each record's newest `Gated head:` with `out/queue/merge.sh` (procedure: the round 6 and round 7 lander entries in `README.md`), ranges from the `changed:` lines, word lists and language gates where a builder added a string, queue lines after 495 (English first, then `ja zh-Hans`), `GATE=warn LANES=2 WORKERS=3 bash tools/mvqa/rolling.sh start` once builders no longer need the GPU (`LANES=1` while some still run), then an after-queue script for trailer r13, hero, tiles and the review kit (model: `tools/trailer/queue16-after.sh`), the release log's `FAIL` and `note gate` lines, the fault scan, and the handoff (`README.md` top entry, `docs/13-handoff.md` "Now").
- A film with a second run in flight is held until that run reports, so each film renders once.
- If the session died: read each record's "Round 8" for a `Gated head:` newer than main and land it; `out/review/mv10/critic8/NN.md` holds each film's list whether or not a builder took it.

## The user's second word (2026-12-12 about 06:32 UTC): Opus builds when Fable runs low, and all models goes to 100% too
"when you're running low on fable usage by the way you can have fable 5.2 direct and critic but build with opus 5.5 or whatever until you use up 100% of opus 5.5 credits as well by the time the weekly usage resets in 10 hours".

What follows from it:
- **Both buckets end at 100%** by 2026-12-12 16:00 UTC: the Fable week and all models.
- **Keep about 10% of the Fable week for the director and for critics.** Once the first runs are placed, new builders are Opus (`model: opus`, names `r8o-NN`), on the same branches and worktrees, one builder per film at a time.
- **An Opus builder's items** are the rows of `out/review/mv10/critic8/NN.md` that the film's Fable builder did not take (its record's "Round 8" says which landed), words, placements, timing and gates first, then the picture rows. Same rules as "The builder" above.
- **A Fable check before an Opus picture change lands:** a short read-only Fable critic (about 15 calls, `out/review/mv10/critic8/NN-check.md`) looks at the Opus builder's before/after pairs in `out/review/mv10/NN/r8/` in both aspects and marks each change `land`, `revert` or `fix: ...`. The lander lands only what is marked `land`. Word, placement and timing fixes that pass the gates need no check.
