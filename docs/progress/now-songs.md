# now-songs: What Now at dawn (WP-E) and the Songs index (WP-G)

Builder: `now-songs`. The brief is [docs/site-builders.md](../site-builders.md); the plan is [docs/site-review.md](../site-review.md) sections 2, 3.6, WP-E and WP-G.

## RESUME HERE

- **Branch `site-now`**, worktree `/Users/intenex/code/iabied-musical/out/wt-now` (from main 42fb3a61). Not merged, not deployed.
- **State:** building. What Now first, then Songs.
- **Next:** see the checklist below.
- **Commands:**
  - dev (port 5273): `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3 ./node_modules/.bin/vite --port 5273 --strictPort --host 127.0.0.1` (the media server: `python3 /Users/intenex/code/iabied-musical/tools/trailer/serve.py 8790`)
  - typecheck: `npx tsc --noEmit -p .`
  - screenshots (Chrome for Testing): from the worktree, `npx tsx ../now-songs/shoot.ts <outDir> http://127.0.0.1:5273 <spec.json>`; the script and specs are in `/Users/intenex/code/iabied-musical/out/now-songs/` (gitignored).

## Checklist

- [ ] What Now: `src/site/now/`, words in `src/site/copy/now.ts`, routed at `#/now` and `#/act`
- [ ] Songs: the filter by the six ideas, seen marks, the programme feel
- [ ] Screens at 1440x900 and 390x844, reduced motion, keyboard
- [ ] Two rounds of self-critique

## Sources read

- Book: chapters 13, 14 and the Closing Words in full (`ref/book/chapters/`, not committed).
- Briefs: `docs/book/18-shut-it-down.md`, `docs/book/19-where-theres-life.md`.
