# Sweep 10: CJK read-along pins (`mv10-cjkpins`, Opus builder, 2026-12-13)

The audit behind this: `out/review/mv10/critic10/cjk-sync.md` (main checkout). Scripts: `out/review/mv10/critic10/cjksync/` (`audit.mts`, `analyze.mts`, `proposals.json`, `apply.py`, `prove.py`, `exitcheck.mts`, `ranges.py`).

## The rule (src/i18n/timing.ts `timeUnits`)

1. A translated line keeps its English line's first onset and last end; its units are `text` split at spaces (or `units`).
2. With `"at": [...]`, one entry per unit, unit j starts on the onset of English word `at[j]` (0-based in that line's aligned words) and runs to the end of the word before the next unit's.
3. Without it, units share the English words' sung time (rests cut out) by character weight, snapped near word edges, so a held word drags every later unit late (or early).
4. A wrong-length `at` is ignored without a word: the line falls back to the spread.

## What a pin changes on screen

- Nothing outside its own line, and never the line's entrance or position: the first unit stays on word 0, so `windowOf`'s `appear` and the layout anchor do not move. Layout and wrapping do not depend on unit times.
- Inside the line: when each unit's fill, onset pop and chromatic split, and in films that use it the bouncing ball, happen.
- Its exit, in 5 lines only: a line ends at `max(last unit t1, last unit t0 + 0.25)`, and the last unit's start + 0.08 (`REPEAT_HOLD`) times a close hand-off. Pinning the last unit onto a sung word shorter than 0.25 s moves the end:
  - 05 line 20, ja and zh-Hans: end 66.47 to 66.57. Close hand-off start 66.387 to 66.400, under one frame at 30 fps.
    - The next line's first word is 66.52, but this is a close swap: the older line goes at the hand-off start, not at its end. The new end does not pass the next line's entrance; there is still one line at a time.
    - Shot cut V2 G to H at 66.42 (`icecream/EDIT.md`): the old hand-off fade (66.387-66.453) already ran across it. The new one (66.400-66.467) crosses nothing the line used to end before.
  - 16 line 0, ja and zh-Hans: end 11.64 to 11.71, vanish 12.34 to 12.41. The next line appears at 12.52, and the premise-to-pinch cut is at `T.oh - PREMISE_OUT` (12.68, `alarm/sections/intro.ts`). Neither is crossed.
  - 18 line 0, zh-Hans: **skipped, unpinned again in commit C.** Its end would move from 9.36 to 9.32, which is before the shot 3 to 4 cut at `T.roar` (`shut/sections/intro.ts` `shotAt`). The kit holds a line to the look at its end (PLACE_HOLD `leaveOf` measures from `windowOf`'s end), so the line, which used to stay at the foot into shot 4, left at the cut. `director-pair-18-exit.jpg` at 9.41 shows it: there before, gone after. No pin can keep the end, because the last word "alive?" starts at 8.20 and the end needs a last unit starting at 9.11.
  - 02 line 49, zh-Hans was re-pinned `[0,2,5,9,10]` (多久 on "be", not "long") so its end is unchanged.
- Hero type that reads translated units: only `hopes/sections/ch-time.ts` (`filmLine(C1)`, "Oh, we have a hundred hopes..."), which is not pinned.
- The site's live overlay on clean cuts (`src/site/song/lyrics.ts`, `src/i18n/overlay.ts`) calls the same `timeUnits`, so it gets the same pins.

## What was pinned

- **Commit A, `d15a3061c`:** the round 9 must-fix lines, ja 15 and zh-Hans 18. These are the English lines whose word times changed in round 9 (held last words, `mv10-sync`) or that are new, where a unit lit more than 0.4 s off the word it stands for.
- **Commit B, `d20952211`:** ja 40 and zh-Hans 41 lines.
- **Commit C:** No. 18 line 0 zh-Hans unpinned again (see above). The net count for B is ja 40 and zh-Hans 40.
  - The worth-fixing lines already in the released films (over 0.6 s): ja 31, zh-Hans 34 (33 after C).
  - The other hand-read lines from `proposals.json` (round 9 lines within 0.4 s, and the 18 ja "breathe" lines).
- **No. 13 (`first-try`) untouched** (its builder has the files). Its leftover pins:
  - lines 0 and 1, ja and zh-Hans: `"at": [0, 1, 2, 3, 4, 5]` (in hand)
  - zh-Hans lines 12, 30, 51: `"at": [0, 1, 3, 4, 5, 6]`
- Pins follow meaning; where the Japanese or Chinese word order differs, they follow time order. Each choice is in `proposals.json` (`order`).

## Numbers (`audit.mts` run in this tree, `prove.py` against the audit of origin/main `a21e9c317`)

- Structural faults: 0. Every pinned unit (198 lines) starts exactly on its word's onset. Unpinned lines changed: 0. Newly pinned: 113 (ja 55, zh-Hans 58).
- Lines whose best ascending reading still leaves a unit off by more than 0.4 s or 0.6 s (the lower bound; pinned lines count 0):

| | Before, > 0.4 s | After, > 0.4 s | Before, > 0.6 s | After, > 0.6 s |
|---|---|---|---|---|
| ja | 110 | 66 | 41 | 1 (No. 13 line 1, in hand) |
| zh-Hans | 136 | 89 | 49 | 7 (No. 13 lines 1, 12, 30, 51; 18 line 0, skipped; 09 line 58 and 16 line 14 at 0.60) |

- By the brief's position-share rule (which over-counts reordered lines):
  - ja: > 0.4 s 503 to 448, > 0.6 s 264 to 217
  - zh-Hans: > 0.4 s 497 to 442, > 0.6 s 288 to 238
- Gates:
  - `npx tsc --noEmit -p .` clean.
  - `tools/i18n/check.ts` ja and zh-Hans: 1200/1200 lines.
    - Short units (under 0.12 s; a note, not a failure): ja 4, as before (04's 夏 0.04 s is gone, 18's その on "a" 0.11 s is new). zh-Hans 7, up from 3 (07 它的 0.10, 16 这种 0.06, 17 梯子 0.11 twice, each pinned on a short English word it carries).
  - `tools/align/check-timing.ts` 19/19, no timing file touched.

## How to pin a line (the recipe)

1. Open `public/lyrics/<lang>/<song>.json` and find the line by `"i"`. Number its English words from 0 in `public/timing/<song>.json` (`lines[i].words`), or read them in `cjk-sync.md`.
2. Add `"at": [0, ...]` after `"text"`: one entry per space-separated unit, strictly ascending, first 0. Each entry is the word the unit's meaning starts on; where the word orders differ, use time order.
3. Keep the last entry on a word at least 0.25 s before the line's last end (a word long enough), or the line's exit moves (see above).
4. Check: `npx tsx out/review/mv10/critic10/cjksync/audit.mts` in the tree with `AUDIT_OUT` set, then `prove.py` against the previous audit. Then `npx tsx tools/i18n/check.ts <lang>`.

## Release ranges (both aspects; `out/review/mv10/cjkpins/ranges/<NN>-<lang>.txt` in the main checkout)

Each pinned line, from 0.4 s before the earliest unit whose start or end moved (0.2 asked; 0.4 covers the bouncing ball's 0.3 s hop-in) to the kit's exit plus 0.2 s.
- The exit is end + 0.7, the later of the old and new end, or end + 2.2 for a song's last line.
- A lead's following echoes are held to their end + 0.28.
- Spans are merged where they touch. No. 10 and No. 13 have none.

| Film | Lang | Spans |
|---|---|---|
| 01 easy-call | ja | 69.68-73.27 (line 25), 133.46-137.12 (line 49), 209.14-212.73 (line 74) |
| 02 and-yet | ja | 151.32-155.04 (line 49) |
| 02 and-yet | zh-Hans | 50.87-54.98 (line 10), 72.76-78.22 (line 22), 151.32-155.04 (line 49) |
| 03 grown-not-crafted | ja | 47.98-54.20 (line 24), 82.65-85.84 (line 36), 91.58-94.78 (line 41), 119.14-125.40 (line 52), 148.82-153.72 (line 61), 178.58-184.74 (line 74) |
| 03 grown-not-crafted | zh-Hans | 47.98-54.20 (line 24), 82.65-85.84 (line 36), 91.58-94.78 (line 41), 119.14-125.40 (line 52), 178.58-184.74 (line 74) |
| 04 go-hard | ja | 39.62-46.15 (line 8, 9), 87.40-91.48 (line 23) |
| 04 go-hard | zh-Hans | 40.78-43.52 (line 8), 43.70-46.15 (line 9), 87.40-91.48 (line 23) |
| 05 ice-cream | ja | 62.82-67.47 (line 20) |
| 05 ice-cream | zh-Hans | 62.82-67.47 (line 20) |
| 06 correct-nest | zh-Hans | 168.20-174.20 (line 35) |
| 07 hopes-and-copes | ja | 4.94-11.50 (line 1), 109.26-115.52 (line 32), 128.02-139.14 (line 37) |
| 07 hopes-and-copes | zh-Hans | 4.94-11.50 (line 1), 109.26-115.52 (line 32), 128.02-139.14 (line 37), 141.60-146.39 (line 39) |
| 08 point-a-stick | ja | 131.34-135.65 (line 32), 199.46-207.77 (line 51) |
| 08 point-a-stick | zh-Hans | 128.36-135.65 (line 32), 194.16-207.77 (line 50, 51) |
| 09 could-a-superintelligence-do-that | ja | 46.58-51.91 (line 17), 115.54-121.26 (line 47), 157.30-163.20 (line 62), 165.73-171.95 (line 66) |
| 09 could-a-superintelligence-do-that | zh-Hans | 46.06-51.91 (line 17), 115.54-121.26 (line 47), 147.88-151.85 (line 57), 157.30-163.20 (line 62), 165.73-171.95 (line 66) |
| 11 sable-mini | ja | 113.26-118.18 (line 39), 161.26-165.96 (line 60) |
| 11 sable-mini | zh-Hans | 8.68-14.97 (line 2), 113.26-118.18 (line 39), 161.26-165.96 (line 60) |
| 12 the-world-doesnt-end-when-you-die | ja | 46.62-53.00 (line 3), 68.32-80.12 (line 6, 7), 122.34-134.01 (line 15), 185.70-190.71 (line 25), 204.44-210.61 (line 30), 227.72-234.94 (line 34) |
| 12 the-world-doesnt-end-when-you-die | zh-Hans | 74.67-80.12 (line 7), 81.06-87.58 (line 8), 122.34-134.01 (line 15), 204.44-210.61 (line 30), 234.64-242.04 (line 35) |
| 14 prompt-critical | ja | 30.91-34.89 (line 6), 82.10-87.93 (line 23, 24) |
| 14 prompt-critical | zh-Hans | 82.10-87.93 (line 23, 24) |
| 15 lead-into-gold | ja | 217.66-228.25 (line 61) |
| 15 lead-into-gold | zh-Hans | 197.88-206.40 (line 57), 217.66-228.25 (line 61) |
| 16 i-dont-want-to-be-alarmist | ja | 2.54-12.61 (line 0), 41.64-46.53 (line 9), 104.66-108.43 (line 32), 153.67-156.64 (line 44), 191.88-195.69 (line 57), 201.68-208.51 (line 59) |
| 16 i-dont-want-to-be-alarmist | zh-Hans | 2.54-12.61 (line 0), 14.38-18.28 (line 2), 164.62-169.71 (line 47), 201.68-208.51 (line 59) |
| 17 ladder-in-the-dark | zh-Hans | 31.29-35.73 (line 5), 37.55-45.14 (line 7, 8), 88.22-91.84 (line 23), 112.44-116.57 (line 32), 152.90-157.10 (line 46), 162.24-166.72 (line 49) |
| 18 shut-it-down | ja | 66.74-72.76 (line 19), 118.56-125.56 (line 35), 140.02-144.35 (line 40), 151.52-158.19 (line 43), 172.06-179.95 (line 50) |
| 18 shut-it-down | zh-Hans | 66.74-72.76 (line 19), 118.56-125.56 (line 35), 151.52-158.19 (line 43), 172.06-179.95 (line 50) |
| 19 where-theres-life | ja | 65.02-72.32 (line 7), 107.56-117.98 (line 16, 17), 140.98-148.12 (line 21), 183.42-190.87 (line 31), 229.18-235.93 (line 42), 262.32-270.11 (line 50), 272.00-277.14 (line 51) |
| 19 where-theres-life | zh-Hans | 65.02-72.32 (line 7), 107.56-114.70 (line 16), 141.28-148.12 (line 21), 183.42-190.87 (line 31), 229.18-235.93 (line 42), 262.32-270.11 (line 50) |

## Picture proof (16:9, 960x540, through the load gate)

The before frames are this branch with the sampled films' lyric files put back to origin/main `a21e9c317`, on the same dev server (5620). The 5619 tree, `out/wt-r19gates` at `3bf9c37d2`, has the same lyric files, but its `src` is 47 files behind: wave 7 changed Nos. 07, 08 and 15. So only the pins differ between the two.

Strips, in the main checkout at `out/review/mv10/cjkpins/director-pair-NN.jpg`, before on the left and after on the right, at sung-word onsets + 0.1 s:
- **15 line 61, ja**
  - 218.74: before still on そして; after 彼らも lights on "neither".
  - 219.88: before on 彼らも; after 近くなんか on "are".
  - 221.14: before still 彼らも; after ない on "they".
- **07 line 37, ja**
  - 129.66: before still 悪意でも; after 残酷さでもない on "not".
  - 131.9: before 残酷さでもない; after ただの熱 on "just".
  - 134.68: before still ただの熱; after 仕事 on "toil".
- **08 line 51, ja**
  - 200.26: 賢いほど lights on "smarter" after, not before.
  - 202.2: 見えない所を on "the more".
  - 203.36: 突いてくる on "where"; before, the line still sat on its first two units.
- **18 line 50, zh-Hans**
  - 174.18: 喘口气 lights on "breathe" after; before it was still unlit.
  - 172.7 and 173.7: both still on 让全世界, as they should be.
- **Exit frames at the old end + 0.05 s**
  - 16 line 0, ja and zh-Hans, at 11.69: pixel-identical before and after.
  - 05 line 20, ja and zh-Hans, at 66.52: the same frame with the hand-off 0.013 s later (the hashes differ; by eye the same two lines in the same places).
  - 18 line 0, zh-Hans, at 9.41: showed the cut problem, so that line was skipped (commit C).
- **Hashes of the decoded frames outside the lines, before against after:** all 8 equal.
  - 15 ja: 217.56, 226.85
  - 07 ja: 127.92, 139.24
  - 08 ja: 199.36, 207.87
  - 18 zh-Hans: 171.96, 180.05

Gated head: 0df64f618

## Landing review (Opus reviewer, 2026-12-13; ticket `out/review/mv10/critic10/pins-review.md` in the main checkout)

READY TO LAND. Merged origin/main (wave 8) cleanly at `06b06c870`; the diff against main is 31 ja/zh-Hans lyric files and this record, No. 13 untouched. An independent script (`out/review/mv10/critic10/pinsv/verify.mts`, the kit's `applyTiming` and `timeUnits`) proves every file differs from main only in `at` lists; 198 pinned lines (113 changed), 0 faults (one entry per unit, in range, ascending, first 0, every unit on its word's onset, starts unchanged); 0 unpinned lines changed. Moved exits, all of them: 05 line 20 ja and zh-Hans (end 66.47 to 66.57, fade 66.47-66.72 to 66.57-66.82) and 16 line 0 ja and zh-Hans (end 11.64 to 11.71, vanish 12.34 to 12.41). Correction to the note above: No. 05 has no `clearFirst` look, so its line 20 does not swap at 66.39/66.40; it stacks above line 21 and stays across the G to H cut at 66.42 before and after (the builder's own 66.52 frames show both lines); the pin keeps it 0.10 s longer, the new end passes line 21's first word (66.52) and no further cut. 16 line 0 passes neither line 1 (appears 12.52) nor the cut at 12.68. A second reading of 40 lines (20 per language, the 8 worst, every film with pins): 0 wrong; notes on 11 zh-Hans line 60 (reordered; the pins are the best ascending compromise). Ranges recomputed for all 113 changed lines: all covered by `out/review/mv10/cjkpins/ranges/`. 9:16 pairs (09 line 62 zh-Hans, 11 line 60 ja): the sung unit lights, the line sits where it sat; 4 of 4 frames outside the ranges hash-equal. Gates on the merge: tsc clean, i18n ja and zh-Hans 1200/1200, timing 19/19. The trailer, hero and tiles draw no film lyrics (plates with `&lyrics=0`, no shot with `lyrics: true`), so no pinned range reaches them.
