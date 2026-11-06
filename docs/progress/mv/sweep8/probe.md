# Sweep 8: the text audit probe

**RESUME HERE.** Done: the tool, all 19 films in both aspects, the lists, and the eye's marks on the top of each list. Nothing is running. To re-audit a film after fixes: make a worktree (`tools/dev/filmtree.sh`) and run `npx tsx tools/mvqa/textaudit.mts --base http://127.0.0.1:<port> --video <id> --record`, then `--report <id>`. Tool: `tools/mvqa/textaudit.mts` + `tools/mvqa/textaudit-page.ts`. Per film lists: `docs/progress/mv/sweep8/text/NN.md`; crops: `out/review/mv8/text/NN/` in the main checkout; the eye's marks: `docs/progress/mv/sweep8/text/marks.json` (id -> REAL/MAYBE/NOISE: note). Rewrite a list from saved findings and marks: `npx tsx tools/mvqa/textaudit.mts --report 13`. More crops for saved findings: `--recrop 13 --record`.

## Use (film builders)

```
npx tsx tools/mvqa/textaudit.mts --base http://127.0.0.1:<port> --video <id> [--aspect landscape,portrait] [--from s --to s] [--no-render] [--crops 30]
```
`--no-render` is hooks only (about 2 minutes for a film; legibility and crops need renders, about 4). `--from/--to` checks one shot. Prints the ranked list; JSON and crops in `out/text-audit/<id>/`. It's a list of places to look, not a gate: ids in `marks.json` say what the eye already called. The tool's header says what each kind means and what it can't see.

Known good catches it was tuned on: No. 07's LOWTECHNIA and HIGHTECHISTAN over the coast (31%, 43% of their size), URANUS under NEPTUNE on the pie chart; No. 13's TO left of its disc (8.8% of the disc), PASSED over ANSWERS HONESTLY, CRITICAL's arc over the gauge's 100 and 125.

## Result of the all-films pass (against mv8-base 823320f55: sweep 7's films, before this sweep's fixes)

Lists: `docs/progress/mv/sweep8/text/NN.md` (REAL first, then MAYBE, unlooked by rank, NOISE last; every row has the time, the words, what they hit, the call site and a crop). A mark covers a finding id, which is the same in both aspects.

Shared causes the eye found (not one film's bug):
1. **`kit/fit.ts` centres by advance, not ink.** `fitText` sets `x = box centre - w/2` with `w = max(measured width, ink width)`, and the measured width counts trailing tracking and the side bearing, so tracked words land left of centre by half of that: 216 of the 252 near-centred left-drawn words the audit measured sit left, not right (LESSONS 6.5 px of 286, PICKED 7.9 of 376). A one-line fix in the kit (centre the ink), but it moves many words a few px, so it's the director's call.
2. **`hud.ts:68`, the callout's second line,** 1.2-1.4:1 in Nos. 01 and 08, and crossed by strokes in No. 12: it has no ground of its own.
3. **The small section slugs** ("CH1 · GROWN, NOT CRAFTED", "PRE-CHORUS · THE WATERSHED", "NO. 07 · HOPES & COPES") are per-film and under 1.7:1 on anything bright, and in Nos. 04, 05, 07 they print across big prop words.
4. **Pink or salmon ink on cream under a warm lamp** washes out in Nos. 07, 09, 13, 14, 16 (gauges, dials, labels). Darken the ink or take the lamp off it.

Honest limits. Rows marked by eye are the top of each film's list, one look per drawing: "not looked at" rows exist in every film, mostly small prop text low down. Contrast on a 3D or prop word is the spread of pixels in its box, so a textured ground flatters it and a word turned away reads as low; a dark drop shadow round HUD type reads as low too (No. 10's BEGIN, No. 14's GONE). The audit doesn't see text inside a shader or a baked image. Its "copy never seen" list at the end of each record is a hint for blank carriers, not a finding. It did not find No. 13's blank stamp by itself: the eye still has to find that one.
