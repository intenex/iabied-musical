# Sweep 8: the text audit probe

**RESUME HERE.** Tool: `tools/mvqa/textaudit.mts` + `tools/mvqa/textaudit-page.ts`. Per film lists: `docs/progress/mv/sweep8/text/NN.md`; crops: `out/review/mv8/text/NN/` in the main checkout; the eye's marks: `docs/progress/mv/sweep8/text/marks.json` (id -> REAL/MAYBE/NOISE: note). Rewrite a list from saved findings and marks: `npx tsx tools/mvqa/textaudit.mts --report 13`.

## Use (film builders)

```
npx tsx tools/mvqa/textaudit.mts --base http://127.0.0.1:<port> --video <id> [--aspect landscape,portrait] [--from s --to s] [--no-render] [--crops 30]
```
`--no-render` is hooks only (about 2 minutes for a film; legibility and crops need renders, about 4). `--from/--to` checks one shot. Prints the ranked list; JSON and crops in `out/text-audit/<id>/`. It's a list of places to look, not a gate: ids in `marks.json` say what the eye already called. The tool's header says what each kind means and what it can't see.

Known good catches it was tuned on: No. 07's LOWTECHNIA and HIGHTECHISTAN over the coast (31%, 43% of their size), URANUS under NEPTUNE on the pie chart; No. 13's TO left of its disc (8.8% of the disc), PASSED over ANSWERS HONESTLY, CRITICAL's arc over the gauge's 100 and 125.
