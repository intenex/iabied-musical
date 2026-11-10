# Sweep 10: the director's log (newest first)

Brief: [brief.md](brief.md). The graphics pass, on the user's word of 2026-11-10: Fable 5.2 for graphics agents, 100% of every 5-hour window, until 100% weekly or the Fable weekly limit. Weekly resets 2026-11-15 07:00 UTC. Sweep 9's log: [../sweep9/README.md](../sweep9/README.md).

## 2026-11-10 10:22 UTC, window 5 at about 80% (RESUME HERE at the 15:00 UTC reset)

**Burn:** the twelve resumed at 10:02; the window was at 49% by 10:13 and 74% by 10:20 (about 4% a minute). Weekly 54% -> 64%, Fable 28% -> 46% so far; a full window is about 14% of the week and 24% of the Fable week. After this window: about 68% weekly, 52% Fable. Two more Fable windows fit (6 and 7); Fable ends with window 7, leaving about 5% of the week for landing on Opus.

**Merged this window (all queued; an unstarted queue line renders the newest main):**
- `mv10-look` batch 1 (`7f76f4405`, code `20a7f08f8`): opt-in grounding (ambient occlusion and contact shadows, reach follows the focus distance) and a filmic tone curve. Recipe: `cin.filmLook = { ao: 0.7, contact: 0.6, film: 1 }` once per film, or `cin.grade.ao = …` per shot; try with `&lookdev=ao:0.7,contact:0.6,film:1`. Mesh films take grounding; shader-only films (easy, grown, world, life) take `film` only. Its soft lights, keyed bloom, halation and grain are in the code but not judged: not for builders until batch 2. Record: `look.md`. Owed by the look lead: 9:16 pairs, a third film, the shimmer clip, timed cost; the re-hash of defaults on `20a7f08f8` was 3 of 5 when it reported (the director read the diff: two unset reaches inside the grounding pass only).
- No. 02 `75f7ec6d1` (`eab081324`): `tapCurve` rises from the running height, the intro hand's finger-led taps. `kit/hand-motion.ts` now belongs to `mv10-hand`.
- No. 11 `413ac5e3f` (`6f8aab2b4`): the void behind the phone is a lit, out-of-focus bedroom. Next: the phone's band, glass edge and camera bump; the hand's screen key; the lap shot's void.
- No. 07 `1c963318a` (`ecf84e375`): sweep 9 rows 4, 5, 7, 8, the ja pen fit, desk light step 1 (small). Next: stronger pool and cool rim, paper relief, leather, wax, brass. Flash meter and collide not yet run on the light.
- No. 14 `fcacab104` (`5b2a30e5d`): the lamps light the panel round them; the OFF thumb. Next: the spill at 38-46 and 150-164 unviewed, painted steel, engraved plates, glass.
- No. 06 `022844ce0` (`6a78ee2cc`): sweep 9's clarity notes, the brass's first look pass (modest). Next: the glass dome, the engraved scale, patina.
- References finished on main (`d95ba94f7`): five shared sections and a short list for all 19 films (film references mostly unopened; the file says so).
- Tooling: `deploy-staged.py`'s chunk ceiling heals (`1373fa332`); uploads were at about 6 MB a minute.

**Not yet reported gated:** 03, 04, 05, 18 (records pushed), 02's board reflection, `mv10-hand` (nothing pushed at 10:02).

**Window 6 (15:00 UTC), in order:** resume by SendMessage whoever was cut off mid-step with visible work near a gate (their records' RESUME HERE say; ask each for its state first if unsure); tell every film builder to merge `origin/mv9-base` and switch grounding on where it has meshes; merge gated heads; then start the untouched films with what budget is left, worst gaps first: 17, 16, 10, 09, 01, 13, 19, 08, 12, 15 (prompt pattern below, plus "use the look recipe in `look.md` and the film's lines in `references.md`"). Twelve agents drain a window in about 25 minutes, so give each one job it can gate in that time.
**Queue order:** move the English lines of sweep 10's films ahead of sweep 9's ja and zh-Hans lines (comment the old lines, append them again at the end), so the user sees the graphics pass first.

## 2026-11-10 06:02 UTC, window 4 at 77%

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
