# Round 3, window 4 (2026-10-26 05:20 UTC): the last sprint

The user (2026-10-26 ~05:00 UTC): after the 05:20 reset, use the usage as fast as possible (no pacing); the user closes the laptop about 3 hours before the weekly reset (10:00 UTC), so **everything stops at about 07:00 UTC**. When the laptop closes, every agent and dev server dies mid-step.

## Every agent this window
- **HARD STOP 06:40 UTC.** Run `date -u` every ~10 tool calls. By 06:40 you must have landed QA-clean work on main (or pushed WIP to your branch), written your notes (RESUME HERE / your doc), stopped your dev server, and ended with your report. Start nothing after 06:30 that you can't finish by 06:40.
- Work fast: no waiting, no pacing. Batch your tool calls; run independent reads in parallel.
- Read `docs/progress/mv/brief.md` first (Round 3, the stall-avoidance rules, Rules). The round-2 release is LIVE (087adef4); round 3's fixes land on main for a later release on the user's word. Never deploy or release.
- The main checkout `~/code/iabied-musical` is read-only for you (read-only `git log`/`git show`); never run git in `~/Dropbox/code/iabied-musical`. Work in your own worktree (`git worktree add out/wt-<name> origin/main` for doc-only agents; `bash tools/dev/filmtree.sh <name> <port>` for builders, which also starts a dev server).
- Commit only your own paths (`git commit -m "..." -- <paths>`), rebase on origin/main, push to main, verify with `git merge-base --is-ancestor <sha> origin/main`. No attribution lines or model names in commit messages. Never git stash. Kill only your own PIDs.
- Reviewers write only their own doc (named in their prompt) and change no film files.
- Images: Read small (960x540 or crops; contact sheets at most ~1600x900), at most 4 per turn. Keep each tool call under ~5 minutes.
- Final report under 250 words: what landed (shas on origin/main) or what you found, ranked.

## Who owns what (window 4)
| agent | owns | port |
|---|---|---|
| mv-kit3 | src/cinema/kit/lyrics.ts (unsung-word contrast, balanced line breaks, panel hand-offs) | 5297 |
| mv-small | 9:16 small text: No. 09 (closing lines 171-190), No. 12 (plate labels 136-141), No. 14 (typewriter strip), No. 04 (HUD text) | 5281 |
| mv-1516 | No. 15 (page-turn glare on the banner 84, 110), No. 16 (radio aside 132.3 backing) | 5283 |
| mv-08g | No. 08 (final rise 9:16 49 px/f; ch2 E hop 150.4-151.1) | 5252 |
| mv-19f | No. 19 (back-of-cloth label 143-148; 9:16 alone reveal 161-163; sampler 218-221) | 5266 |
| mv-10s | No. 10 (SIX EEN light-writing 160.3 9:16; S8a close 99.7) | 5254 |
| probe-sweep | read-only: camera probe of all 19 films on main, both aspects -> docs/progress/mv/probe-sweep.md | 5285 |
| flash-red | tools/mvqa/flashmeter.py (adds a red-flash check) + sweep -> docs/progress/mv/flash.md (append) | none |
| cr-a, cr-b, cr-c | read-only code review of round 3's diffs (01-06 / 07-12 / 13-19) -> docs/progress/mv/codereview-{a,b,c}.md | none |
| clar-a, clar-b, clar-c | read-only clarity review (directive 3) of copy and lyrics (01-07 / 08-13 / 14-19) -> docs/progress/mv/clarity-{a,b,c}.md | none |
| pairs-a, pairs-b | read-only check of round 3's before/after clip pairs (01-09 / 10-19) -> docs/progress/mv/pairs-{a,b}.md | none |
