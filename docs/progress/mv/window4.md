# Round 3, window 4 (2026-10-26 05:20 UTC): the last sprint

The user (2026-10-26 ~05:00 UTC): after the 05:20 reset, use the usage as fast as possible (no pacing); the user closes the laptop about 3 hours before the weekly reset (10:00 UTC), so the Mac sleeps at about 07:00 UTC and wakes an hour or two before the reset. Then: (the user's correction) no filler, only the highest-leverage real fixes, and nothing paced on purpose.

## Every agent this window
- **CHECKPOINT by 06:45 UTC, then keep going.** Run `date -u` every ~10 tool calls. Before 06:45: land QA-clean work on main (or push WIP to your branch) and bring your RESUME HERE up to date, so nothing is lost if the Mac sleeps mid-step. Then continue; checkpoint again every ~20 minutes (push + RESUME HERE). If the Mac sleeps, the director relaunches a fresh builder from your note when it wakes.
- Work fast: no waiting, no pacing; batch independent tool calls.
- Read `docs/progress/mv/brief.md` first (Round 3, the stall-avoidance rules, Rules). The round-2 release is LIVE (087adef4); round 3's fixes land on main for a later release on the user's word. Never deploy or release.
- The main checkout `~/code/iabied-musical` is read-only for you (read-only `git log`/`git show`); never run git in `~/Dropbox/code/iabied-musical`. Work in your own worktree (`bash tools/dev/filmtree.sh <name> <port>`, which also starts a dev server; if it hangs after vite starts, kill that bash, the server stays up).
- Commit only your own paths (`git commit -m "..." -- <paths>`), rebase on origin/main, push to main, verify with `git merge-base --is-ancestor <sha> origin/main`. No attribution lines or model names in commit messages. Never git stash. Kill only your own PIDs. At most 2 render/QA processes at once.
- Images: Read small (960x540 or crops), at most 4 per turn. Keep each tool call under ~5 minutes.
- Final report under 250 words: what landed (shas on origin/main), what's left ranked.

## Who owns what (window 4)
| agent | owns | port |
|---|---|---|
| mv-kit3 | src/cinema/kit/lyrics.ts (unsung-word contrast, balanced line breaks, panel hand-offs) | 5297 |
| mv-small | 9:16 text too small on a phone: No. 09 (closing lines 171-190), No. 12 (plate labels 136-141), No. 14 (typewriter strip), No. 04 (HUD text) | 5281 |
| mv-1516 | No. 15 (page-turn glare washes out the banner 84, 110), No. 16 (radio aside 132.3) | 5283 |
| mv-08g | No. 08 (final rise 9:16 49 px/f; ch2 E hop 150.4-151.1) | 5252 |
| mv-19f | No. 19 (back of the cloth 143-148; 9:16 alone reveal 161-163; sampler 218-221) | 5266 |
| mv-10s | No. 10 (SIX EEN light-writing 160.3 9:16; S8a close 99.7) | 5254 |
| mv-01s | No. 01 (the pre-chorus crane 115/178 px/f; ch2 pull-back/push) | 5272 |
| mv-cam-a | whole-film camera probe + fixes: Nos. 07, 05, 06 | 5286 |
| mv-cam-c | whole-film camera probe + fixes (camera only): Nos. 14, 12, 02, 03 | 5287 |
| mv-cam-d | whole-film camera probe + fixes (camera only): Nos. 16, 15, 09, 04 | 5289 |
| mv-1213 | No. 12 16:9 plate captions (137-141), No. 13 slow creeps eased to rest | 5291 |
| mv-cam-b | whole-film camera probe + fixes: Nos. 11, 13, 17, 18 | 5288 |
