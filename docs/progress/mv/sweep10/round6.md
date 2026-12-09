# Sweep 10, round 6 (from 2026-12-09 04:54 UTC; the week ends 2026-12-12 16:00 UTC)

The user, 2026-12-08: "please continue on this until you use up the entire 100% weekly usage". Same request as round 4: every music video as flawless and as triple-A film quality as possible, the later films first.

## Where things stand
- Rounds 4 and 5 are released in en, ja and zh-Hans (queue lines 421-458, main `12f4c7772`). Two Japanese jobs failed and kept their older release: No. 15 (line 444) and No. 11 (line 448), both "timestamp discontinuity"; an Opus agent (`r6-hygiene`) has them, with No. 04's green fault at 147.7 s, the sable-mini tile and the storage cleanup (65 GB free at the start).
- Trailer, hero and tiles are at r11 (rollback r10); the review kit on the Desktop is fresh.
- Usage at the start: all models 62%, Fable 2%. **All models is the limit this week**: a Fable builder run costs about 1.7% of it, so 38% is about 17 builder runs plus landing. No critics this round.
- Round 4's verdicts (out of 10, `out/review/mv10/critic4/NN.md`): 01 7, 02 6.5, 03 8, 04 6.5, 05 6, 06 7, 07 7, 08 6.5, 09 7, 10 6.5, 11 7, 12 7, 13 7, 14 7, 15 7, 16 6, 17 4, 18 6, 19 7. Every film had one builder run since; 05, 10, 14, 17 and 18 had two.

## The builder (Fable)
The three aims and the steps are round 4's (`round4.md`, "Three aims" and "The builder"), with these changes:
1. **You are your own critic for the first 20 calls.** After round 4's step 1, look at the film as released: a contact sheet of the newest English master in both aspects (`python3 tools/mvqa/masters.py <slug> 1920x1080` and `1080x1920` give the files; one frame every 6 s, tiles 480 px wide, read as two or three sheets). Check that what your record says rounds 4 and 5 changed is there and looks right.
2. **Pick 3 to 5 items, ranked, and write them into your record before you build**, in this order: (a) anything broken or regressed that a viewer sees; (b) the critic's rows that are not done, first "the single change that would lift it most" if it did not land in full; (c) your record's "left, ranked"; (d) what your own look at the sheets found: a shot that reads as drawn, flat or empty beside its neighbours, a cut that jars, a lyric that is hard to read.
3. **Calm and natural over flashy.** No new effect that pulls the eye from the lyric, no shake, nothing that shimmers or flickers by chance. Every frame must be a pure function of film time (no random numbers, no wall clock, no state carried from frame to frame): renders run in chunks and patches.
4. **Words:** a new or changed on-screen string goes into `copy.ts` with its ja and zh-Hans text where the film's other strings have theirs; say so in your report (the lander rescans the word lists and runs the language gates).
5. Shared files stay closed (`src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`): write a wish in your record. One builder (`mv9-kit`) works the lyric kit's wishes this round.
6. Pairs go to `out/review/mv10/NN/r6/`. End with `Gated head: <sha>` and `changed:` lines (seconds) in the record, pushed.

## The director and the lander
- Wave 1 (from 2026-12-09 04:54 UTC): Nos. 19, 18, 17, 16, 15, 14, 13 and the kit. Wave 2 when wave 1 reports: 12, 11, 10, 08, 05, 04, 02. Second runs for the weakest (17, 16, 18, 05) if the budget holds. Nos. 01, 03, 06, 07, 09 only after that.
- The lander is an Opus agent, launched when a wave has reported: `out/queue/merge.sh` per film, ranges from the `changed:` lines, the word lists and language gates, the queue (English first, then ja and zh-Hans; `GATE=warn LANES=2 WORKERS=3`), then an after-queue script for trailer r12, the tiles and the review kit (model: `out/queue/queue15-after.sh`).
- Launch the lander by 90% of all models at the latest; it writes the handoff itself.

## After round 6: retire the Dropbox copy (the user, 2026-12-09: "Yes, after round 6")
Once the release queue and the after-queue script have finished and nothing is running: move what `~/code/iabied-musical` still borrows from `~/Dropbox/code/iabied-musical` into the checkout (`out/films-site`, `.env.local`, `ref/book`, `assets/models`, `ref/styles`, No. 01's stems, and the archives `out/films-archive`, `out/lang-archive`, `out/clean-archive`), replace the symlinks, repoint the paths in `tools/mvqa/filmroom.py`, `tools/mvqa/repack.sh`, `tools/trailer/build.py`, the trailer queue scripts and `tools/align/onset-audit.py`, copy the app's memory notes to the `~/code` project, check a films deploy dry run, then tell the user the folder can be deleted. The deletion itself is the user's step.

## The cap (the user, 2026-12-09): stop at 95% of the week's usage
"okay actually go up to 95% weekly usage limit then you can stop". Launch nothing whose cost would carry all models past 95%; a Fable builder run measured about 1.23% this round. The lander and the handoff come out of the same 95%.
