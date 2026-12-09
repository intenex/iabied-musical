# Sweep 10, round 7 (from 2026-12-09 19:25 UTC; the week ends 2026-12-12 16:00 UTC)

The user, 2026-12-09 about 19:15 UTC: "you can go up to the 100% weekly usage cap now for whatever you need including more fixes I'm going to reset once you hit it". This lifts round 6's 95% cap. Usage at the start: all models 95%, Fable 58%. A Fable builder run costs about 1.23% of all models, so this round is three builder runs; the session may stop at 100% in the middle of anything.

## Where things stand
- Round 6 is on main (`3a7450d64`) and its releases are rendering: queue lines 461-488, 17 of 42 jobs done at 19:13 UTC (28 queue lines; ja and zh-Hans share a line), none failed. The after-queue script (`out/queue/queue16-after.sh`, trailer r12, hero, tiles, review kit) waits until no job is pending or running.
- The machine is loaded (two render lanes, three workers each) for many more hours.

## The builders (Fable)
Round 4's steps (`round4.md`, "Three aims" and "The builder") with round 6's changes 3 to 5 (`round6.md`: calm and natural, every frame a pure function of film time; new strings into `copy.ts` with ja and zh-Hans; shared files closed but for the kit builder), and these:
1. **The items are named below; no opening look at the whole film.** Start with `git merge origin/mv9-base`, the type check and your record's newest RESUME HERE, then item 1.
2. **Land-ready after every item.** When an item is gated: commit, push, and write `Gated head: <sha>` and the round's `changed:` lines so far (seconds; per aspect and per film where they differ) into your record, pushed. Usage may run out in the middle of your run; whatever is gated and recorded by then lands, the rest waits.
3. **Never touch** the main checkout, `out/queue`, `out/release`, `out/films-site` or another builder's worktree. Probes at 960x540, one render of yours at a time, and never edit `src/` while a render or QA script of yours runs.
4. Pairs go to `out/review/mv10/NN/r7/` (the kit: `out/review/mv10/kit/r7/`). About 150 tool calls, then the record, push, stop your dev server, report.

- **`r7-17`, No. 17** (branch `mv9-17`): (1) the 9:16 hooks' dark foot, the record's "Left, ranked" 1: a camera pass in `b-hook.ts`, shot by shot (31.57-41.07, 47.80-50.15, 87.89-99.74, 103.90-106.25), so the foot platform, its wet deck and the company's sign stand whole in the phone's frame; 16:9 does not change. (2) Then the record's next ranked items, one at a time (the scientist's reflection 118.8-121.4, one night sky across the wides, the lit windows 193.5-202.5, the closing NOTICE 202.5-207.2).
- **`r7-16`, No. 16** (branch `mv9-16`): (1) the lantern slides on a phone, the record's "Left, ranked" 1 (9:16: 28.0-30.1, 48.1-57.4, 98.2-103.6): the sheet as a hung thing, the picture and its read-along composed as one block; the 16:9 frames must not change. (2) Then the record's next ranked items.
- **`r7-kit`, the lyric kit** (branch `mv9-kit`; this round it also owns the song files of Nos. 15, 13 and 08 on that branch): (1) `wholeByFirst` waits while an older line is still strong on the same scroll, so No. 15 in 9:16 no longer prints two lines over each other at 77.63-77.87 and 165.20-165.40 (check en, ja and zh-Hans, both aspects). (2) `holdToCut` does not hold a line whose place is the same on both sides of the cut (what made No. 13's 23.10-23.17 worse). Both change only films that have the option on (No. 15 `BOOK`; No. 17 `CLIMB`, No. 13 `CHORUS`): list, per film, every range whose frames change, or show that none does. (3) Only with 40 calls left: No. 08's `scrim` opt-in.

## The director and the lander
- When the builders have reported (or after a reset, from each record's `Gated head:`): an Opus lander, `out/queue/merge.sh` per branch (the kit first), ranges from the `changed:` lines, queue lines appended after 488 (English, then ja and zh-Hans). The after-queue script waits for these too, so trailer r12 is cut once, from round 7's films.
- Then, when nothing is pending or running and the after-queue script has ended: the Dropbox move ("After round 6: retire the Dropbox copy" in `round6.md`).
- Next round's first job: the shared render determinism fix (open item 1 of the round 6 lander's entry in `README.md`), then a full render of every film.

## The user's word after the reset (2026-12-09 about 20:50 UTC)
The user, after resetting usage: "Don't go crazy just finish round 7 and anything that still needs polish to put it in a good state after that but no need to use up all usage just what needs to be used to put things in a great state".

What follows from it:
- **No round 8.** Round 7 lands and releases (the lander's entry in `README.md`), and that is the last builder round of this pass.
- **After the queue:** read `out/queue/rolling.log` from job 461 on and fix any failed job; trailer r12, hero and tiles (the after-queue script cuts them once, from round 7's films); then `bash tools/dev/retire-dropbox.sh` (a dry run) and `bash tools/dev/retire-dropbox.sh --go` when nothing is pending or running.
- **The shared render determinism item stays open** (the glyph atlas's load order, the GPU 2D canvas per page load, the browser relaunch on a retry): a viewer does not see it, and fixing it would need a full render of every film. The "next round's first job" above no longer stands.
