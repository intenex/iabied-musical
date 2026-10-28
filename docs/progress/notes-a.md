# notes-a: programme notes for eight songs (2026-10-29)

Writer **notes-a** writes the song pages' programme notes (WP-B in [../site-review.md](../site-review.md)) for:
and-yet, go-hard, correct-nest, hopes-and-copes, point-a-stick, could-a-superintelligence-do-that, sixteen-hours, sable-mini.
One file per song: `src/site/copy/songs/<id>.ts`, a default-exported `SongNote` (format: `src/site/copy/songs/types.ts`).

## RESUME HERE

- **Branch:** `site-notes-a`, worktree `out/wt-notes-a` (from `main` at 42fb3a61). Push the branch only; never main.
- **State:**

| song | written | checked | pass 1 | pass 2 |
|---|---|---|---|---|
| and-yet | yes | yes | | |
| go-hard | yes | yes | | |
| correct-nest | yes | yes | | |
| hopes-and-copes | yes | yes | | |
| point-a-stick | yes | yes | | |
| could-a-superintelligence-do-that | yes | yes | | |
| sixteen-hours | | | | |
| sable-mini | | | | |

- **Next:** the next unwritten song in the table. For each: read its brief `docs/book/NN-slug.md`, the chapters it cites (`/Users/intenex/code/iabied-musical/ref/book/chapters/`, never committed), the sung lines in `songs/NN-slug/timing.json`, `docs/storyboard-NN.md` and the catalog entry; write the note; check; commit; push.
- **Commands** (from the worktree):
  - `npx tsx tools/site/check-notes.ts and-yet go-hard correct-nest hopes-and-copes point-a-stick could-a-superintelligence-do-that sixteen-hours sable-mini`
  - `npx tsc --noEmit -p .`
  - `git push origin site-notes-a`

## Conventions used

- `line` and `words` are copied exactly from `timing.json` (straight apostrophes); everything else uses the site's curly quotes and apostrophes.
- `at` is the sung start time (`lines[].t0`) of the lyric that names the image, checked against the storyboard's shot at that time.
- `book` names the chapter as its heading spells it ("Chapter 1, Humanity’s Special Power"); "(endnote)" when the gloss leans on the book's endnotes.
- Where the lyric and the book differ, the gloss follows the book and says so (for example, And Yet's "It won't be long").

## Log

- And Yet: 5 rows, 12 notes; `open` says the timing is the book's hard call.
- Go Hard: the 2026 sandbox breakout is after the book; its notes say so (`book`: "After the book: a 2026 incident") and state the conditions (safety restrictions off, some puzzles impossible); `open` gives both readings.
- Correct Nest: the knowing/caring split, Chapter 1's steering, the crafted-care caveat in `open`.
- Hopes and Copes: each hope with the book's answer; `open` says the chapter argues motive, not means.
- Point a Stick: the conquest note names allies and smallpox (the book's endnote and the brief) so guns aren't the whole story; no donor named.
- Could a Superintelligence Do That?: the skeptic's "years" corrected to the book's week; the AlphaFold Nobel by role.
