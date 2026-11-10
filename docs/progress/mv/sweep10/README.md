# Sweep 10: the director's log (newest first)

Brief: [brief.md](brief.md). The graphics pass, on the user's word of 2026-11-10: Fable 5.2 for graphics agents, 100% of every 5-hour window, until 100% weekly or the Fable weekly limit. Weekly resets 2026-11-15 07:00 UTC. Sweep 9's log: [../sweep9/README.md](../sweep9/README.md).

## 2026-11-10 06:02 UTC, window 4 at 77% (RESUME HERE at the 10:00 UTC reset)

**Burn on Fable:** 12 agents took the window from 21% to 77% in 18 minutes (about 3% a minute), weekly all models 43% -> 51%, weekly Fable 5% -> 20%. So one full window is about 14% of the week and about 27% of the Fable week, and lasts about 35 minutes with 12 agents. **About three more windows of Fable remain this week** (windows 5, 6, 7: 10:00, 15:00, 20:00 UTC Nov 10), and the all-models week runs out at about the same time. Spend them on depth, not breadth.

**Plan:**
- **Window 5 (10:00 UTC):** resume the same twelve by SendMessage to their names (`mv10-refs`, `mv10-look`, `mv10-hand`, `mv10-02 03 04 05 06 07 11 14 18`): they are young and hold what they learned; a fresh start would pay to learn it again. Tell each: get to a gated head with a clear, visible lift this window, record first. The look lead's first batch merges the moment it's gated (`out/queue/merge.sh mv10-look "<msg>"`, no film numbers: defaults leave frames identical), then each film's gated head with its number, so its release queues.
- **Window 6 (15:00 UTC):** the films not yet touched, worst gaps first, with the shared look options and references ready: 17, 16, 10, 09, 01, 13, 19, 08, 12, 15. One builder each, prompt pattern below.
- **Window 7 (20:00 UTC):** second passes where the pairs show the most left, then land everything: merges, the queue (it renders without a session), trailer r10 if shots changed, the review kit, the handoff. Keep about 3% of the week for that.
- If "Weekly · Fable" runs out first: no new graphics design; Opus agents only gate, land and release.

**State at 06:00:** the in-flight sweep 9 work has been landed on its branches by builders 05, 07, 11, 14 (pushed; not yet reported gated, not merged). 03 and 04 merged the base. References on main so far: the renderer note, shared light, shared materials. `mv10-look` and `mv10-hand` haven't pushed yet. Builder 05 dropped once on a network error and was resumed. Releases: 18 done in three languages; 12 ja packaging; then 12 zh-Hans, 16/17/19 en, their ja/zh, then ja/zh of 10, 13, 15, 11.

## 2026-11-10 05:45 UTC, window 4 (resets 10:00 UTC; weekly 41%, Fable 0%)

**Sweep 9 state carried in.** Merged and releasing in full (the kit changed every film's frames): kit, Nos. 10, 11, 12, 13, 15, 18, and now 16 (`1f6fe436a`), 17 at its gated head (`4da110f29`; its tip `631b4b215` has an ungated `bridge.ts` change, left on the branch) and 19 (`b2f37f4d2`). Window 3's Opus builders were cut off at 100% and are not resumed (reloading their contexts costs too much); sweep 10's builders land their uncommitted work first (Part C step 1): worktrees 02, 03, 04, 05, 06, 07, 11, 14 have uncommitted edits; 09 and 17 have unmerged commits; 08 was never started.

**Releases.** The daemon now runs one lane (`GATE=warn LANES=1 WORKERS=3`) so builders' test renders stay quick. English first: 16, 17, 19 en, then their ja and zh-Hans, then ja and zh-Hans of 10, 13, 15, 11 (lines 49-52 of `rolling.txt` were moved to the end; the queue counts lines, so they're commented, not deleted). An unstarted line always renders the newest main (`requeue.py` in `merge.sh`).

**The director's look at all 19 films:** contact sheets in `out/review/mv10/sheets/`; the classes and a per-film table are in the brief.

**Running (all `model: "fable"`):** the reference researcher (`mv10-refs`), the look lead (`mv10-look`), the hands builder (`mv10-hand`), film builders `mv10-NN` for 02, 03, 04, 05, 06, 07, 11, 14, 18. Next as budget allows: 09, 16, 17, 19, then 01, 08, 10, 12, 13, 15.

**If this session is gone:** each record's RESUME HERE says where its builder stopped. Start a fresh builder with the prompt pattern below; don't resume old agents by message.

> You are sweep 10's graphics builder for No. NN <title> (video id X, folder `src/cinema/songs/<folder>`, heroes `src/cinema/heroes/<pfx>-*.ts`), branch `mv9-NN`, worktree `out/wt-mv9-NN`, port 55NN. Work in `~/code/iabied-musical` (never use git in `~/Dropbox/code/iabied-musical`). Read `docs/progress/mv/sweep10/brief.md` in full and follow Part C, starting with step 1.
