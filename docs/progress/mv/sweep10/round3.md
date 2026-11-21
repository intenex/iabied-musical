# Sweep 10, round 3 (2026-11-21 04:20 UTC to the weekly reset at 16:00 UTC)

The user, 2026-11-21 04:00 UTC: use the whole Fable allotment before the plan resets in 12 hours, on the highest-value work, to "make every single music video ... as flawless and as triple AAA high quality as possible", "especially ... the later music videos as those have had less work done on them", tokens used efficiently. June and Felix's animation stays out of scope.

This page replaces the brief's "Late starters" pacing. Everything else in [brief.md](brief.md) holds (Part C, the rules that outrank flash, file ownership), and so do sweep 9's gates ([../sweep9/brief.md](../sweep9/brief.md) Part B).

## What changed since round 2

- **No 5-hour window on this plan.** Nobody is cut off every 25 minutes. The Fable week can still run out at any moment before 16:00 UTC, so commit and push after every verified step and keep RESUME HERE true.
- Round 2's window E (2026-11-11 23:10 UTC) left work on the branches that never reached main: 01 (4 commits), 04 (8), 06 (2), 09 (1), 11 (4), 14 (4), 16 (7), 17 (4), 18 (10), 19 (3), `mv10-look` (3). Some worktrees also hold uncommitted edits. **A film's first job this round is to gate that work or revert it.**
- The release daemon renders merged heads unattended (English first). A gated head the director merges before about 14:00 UTC reaches the site today.

## Two aims, in this order

1. **Flawless.** Nothing a viewer would call a mistake: a lyric word that is hard to read or late, a thing that floats, clips through another, pops, boils or strobes, a hand or face that reads eerie, a frame that is empty or muddy for no reason, text past its card, a seam. A fresh critic is looking at every film's newest master (both aspects); its list is `out/review/mv10/critic3/NN.md` when it exists. Check each row in the picture before you spend on it: critics can be wrong.
2. **AAA.** The lift your record ranks next: light with a key, a fill and a rim; materials with detail at two or three scales; grounding; optics with intent; people and hands that read as real; type made of the film's material. Inside the film's own medium, calm, lyrics as legible as before.

## How a builder works this round

1. **Land (first 30 minutes at most).** `git status` and `git diff` in your worktree; your record's RESUME HERE; `git log origin/main..HEAD`. Gate what is built (the gate list in your record), or revert it. `git merge origin/mv9-base`, `npx tsc --noEmit -p .`. Push. Put `Gated head: <sha>` and `changed:` in your record.
2. **Then lifts, biggest first**, one at a time, each gated and pushed before the next starts. The director names the first in your prompt. A lift needs: named constants at the top of the file, a `?flag=0` that shows the before, `EDIT.md` updated, a before/after pair in `out/review/mv10/NN/` in 16:9 and 9:16 that you looked at, a two-second clip for anything that could shimmer, the gates.
3. **Budget: about 150 tool calls.** Then update RESUME HERE (done, verified, not verified, the exact next command), push, stop your dev server, and report. A fresh builder takes the next lift from your record.
4. **The machine is shared** by about ten builders, the critics and a release render: 18 cores, one GPU. Probe at 960x540 first; full size only for the final pairs; clips two seconds at 1280x720; `--workers 2`; one render of yours at a time; images you read at most 960x540 or crops, sheets at most 1600x900, at most 4 images a turn; tool calls under about 5 minutes (background longer ones).
5. **Report (under 200 words):** the gated head, each lift in a line with its flag and changed ranges, what you looked at in which aspect, what was not run, what's left ranked, shared wishes, trailer shots touched.

A gated head with one clear lift beats three half-built ones. If something is not clearly better at full size, revert it and say so.

## The critic (read-only)

Sweep 9's brief, Part A, with these changes: the masters are the newest English ones (`python3 tools/mvqa/masters.py <slug> 1920x1080` and `1080x1920`); the file is `out/review/mv10/critic3/NN.md`; about 80 tool calls; and two lists instead of one: **defects** (ranked by how much a viewer would notice) and **the AAA gap** (the five shots that look least like a photographed, lit, expensive production in this film's medium, each with the concrete change that would close the gap). Never a note that asks for bigger, faster or busier, or for a different style.

## The director

Merges gated heads with `out/queue/merge.sh`, keeps the queue English-first, looks at one pair per head, logs under "Round 3" in [README.md](README.md). Later films get the first builders and the most passes: 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, then 09 to 01.
