# Sweep 10, round 9 (from 2026-12-12 20:15 UTC; the week ends 2026-12-19 16:00 UTC)

The user, 2026-12-12 about 20:15 UTC, after the weekly usage reset: "please continue hill climbing using up as much Fable 5.2 and Opus 5.5 usage as possible to get every video into perfect condition for release in the most optimal high value and leverage fashion".

The user, about 20:25 UTC, after the Mac had restarted under round 8's release renders: "You can stop the current renderings no need to release them or whatever you can just start rendering once you complete all the current hill climbing etc and yes let's set load limits I want to be able to use the computer well while things render so we want to make sure to keep a margin of usability on the computer as things render in the background and also be dynamic and take lower priority whenever other heavy load tasks are running as I'll be programming other things too and under no circumstances should we ever crash and overload things to the point that windowserver stops running etc remember these as standing rules going forward".

Everything in [round8.md](round8.md) holds (and through it [round4.md](round4.md): the three aims, calm and natural over all of them, phones as equals; [round6.md](round6.md)'s builder changes 3 to 5; [round7.md](round7.md)'s builder rules 2 and 3). This page gives the changes. Three things are different from round 8:

1. **A week, not ten hours.** The machine sets the pace, never the clock. An agent may wait a long time for the GPU; that is fine. Quality over speed.
2. **No release renders during the round.** The release daemon is down and stays down until the round's last landing. Each film renders once, at the round's final commit.
3. **Critics look at main itself**, from sheets drawn by the film's renderer. There are no masters of main's state.

## Where things stand

- Every round 8 ticket is on main (films as of `7428b7699`; main has moved on with tools only). Released since: Nos. 10, 16, 04, 05, 07 in English. Still at round 7's state on the site: the other fourteen English films and every ja and zh-Hans film. Their 33 queue jobs wait in `out/queue/rolling.txt`; the round 8 lander's entry in [README.md](README.md) lists them.
- The Mac restarted on 2026-12-12 at 18:26 UTC: two render lanes with three workers each (twelve full-size WebGL pages), dozens of leaked test browsers and two probes; WindowServer stopped answering. Hence the load gate (`render/load.ts`) and "The load rules" below.
- No. 19's text check never hung because of the film: under a busy GPU a frame's command buffer is dropped and Chrome's GPU process waits on it for ever. The gate now ends such a page after four minutes and the tools retry. No. 19's whole-film text fit passes in both aspects (106 lines, 0 failing).
- The user's own app Irodori often holds 50 to 100% of the GPU. While it does, the gate allows one test browser, slowed. Expect it.
- Worktrees `out/wt-mv9-NN`, branches `mv9-NN`, dev ports 55NN, records `docs/progress/mv/sweep10/NN.md`, as before. **The base is `origin/main`** (`git merge origin/main`); `origin/mv9-base` is retired, do not merge it.
- Usage at the start: Fable 0%, all models 0%. In round 8 a critic cost about 1.2% of the Fable week and a builder run about 3%; 1% of Fable is about 0.54% of all models.

## The load rules (every agent, every command)

The user's rule is in `CLAUDE.md` ("The Mac stays usable"). In practice:

1. **Everything that opens a render page goes through the gate** (`launch()` in `render/browser.ts`; every tool in `render/` and `tools/` does). Never set `LOAD_GATE=off`, never start a browser any other way, never the user's Chrome.
2. **A waiting or slow probe is the gate working.** `[load] waiting for a render slot` and `[load] paused between frames` mean wait. Do not kill it and try again. Run any command that may pass four minutes in the background and wait for its notice. `npx tsx render/load.ts` shows who holds the slots and why.
3. **One browser job of yours at a time.** Stills before clips, 960x540 before full size; full size only for the final pair. A whole-film pass (`--fitted`, `film-audit`, a kit diff over the film, any render) is a long job: start it with `LOAD_CLASS=bulk` in front, so short checks go ahead of it.
4. **`nice -n 10`** in front of `npx tsc`, `ffmpeg`, a build, or anything else heavy; one of each at a time. **ffmpeg always with `-threads 2`** (right after `ffmpeg`), and Python audio or image work with `OMP_NUM_THREADS=2` in front: a few agents each using all 18 cores push the load average past the gate's limit, and then every render on the machine pauses.
5. **Node 22:** start every shell command with `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH` (the shell's default is Node 16, which fails with `styleText`).
6. **"the page did not answer in 240 s; its browser was closed"** is the busy GPU, not your film: run the command again (most tools carry on by themselves). The same frame failing three times is worth a line in your report.
7. **Leave nothing running.** Stop your dev server and any background command before you report. If your tools die all at once, the Mac restarted: write RESUME HERE and stop.
8. **Never print other processes' command lines or environments** (added 2026-12-13: a `pgrep -fl` put secrets from the user's other programs into an agent's transcript). No `pgrep -fl`, `pgrep -a`, `ps e`, `ps -ww`, `ps aux` without a filter that keeps only your own tool's name, and no `env` or `printenv`. To see what is rendering, use `npx tsx render/load.ts`; to find your own process, `pgrep -f '<your tool and port>'` (pids only). If secrets do appear in your output, say so in your report and repeat none of them.
9. **The render slot is the scarce thing, not your calls** (added 2026-12-13). While the gate allows one browser, a dozen checks share it. Batch: one `frames.ts` call with every time you need (`--at a,b,c`), not one call a frame; decide from the code first and render to confirm, not to explore; never render a frame you can reason out; hash proofs of a few frames, not dozens. **No job of yours holds a browser for more than five minutes while others wait** (`npx tsx render/load.ts` shows the line): at most eight frames a launch while the gate is in `yield`, then close and queue again. A frame drawn on a fresh page costs a whole page load: at most four of those in a proof, and only where the question is frame order.

## The critic (read-only, Fable, about 60 tool calls)

Round 8's critic, with these changes:

- Your file: `out/review/mv10/critic9/NN.md`; your frames and helpers under `out/review/mv10/critic9/NN/`. Write the file early and keep adding to it. Edit nothing else anywhere.
- **The film as main has it** is in `out/review/mv10/critic9/sheets/NN/L/` (16:9) and `/P/` (9:16): `sheet_SSSS.jpg` holds 16 frames from second SSSS on, each stamped with its film time; `f_TTTT.T.jpg` is every second at 960x540 or 540x960. Start from the sheets. **Where `sheets/NN/RANGES.txt` exists, the sheets hold only those film times** (what round 8 changed, with margins); at every other time the English release on disk is main's film, frame for frame, at 30 fps: `out/films-site/<catalog id>/<newest rev>/landscape/v1080/index.m3u8` and `portrait/` (ffmpeg reads it; `-threads 2`, `nice -n 10`). Make your own 1 fps sheets and 30 fps strips from it there. For Nos. 04, 05, 07, 16 and 17 the release on disk is main's film throughout and there are no sheets.
- **More frames** (a strip across a cut or a landing, a lyric's exact moment, a full-size crop): from `~/code/iabied-musical`, `npx tsx render/frames.ts --base http://127.0.0.1:5619 --video <id> --w 960 --h 540 --at 12.0,12.033,12.067 --out out/review/mv10/critic9/NN/<name>` (9:16: `--w 540 --h 960`). The director's dev server on 5619 serves main; if it is down, say so in your report and work from the sheets. At most 12 such calls, at most 12 frames each; at most 4 full-size frames (`--w 1920 --h 1080`) in all, for a crop that decides a row. Tile strips with ffmpeg. Word times: `public/timing/<slug>.json`.
- **Regression check first (about 12 calls):** the rows of `out/review/mv10/critic8/NN.md` and every `changed:` line under "Round 8" in `docs/progress/mv/sweep10/NN.md`. Mark each `fixed`, `still there` or `worse`. Round 8's picture changes by Fable builders had no independent look: look hardest there.
- Then the whole film in both aspects, every sung line in both aspects, strips where things touch, land or cut.
- **A new first list, "Release blockers":** anything that must not ship as it is, because a stranger would call it a mistake or would not follow what the section says about AI. Then round 4's four lists, sized `S`, `M`, `L` as in round 8, then "The run" (three to five rows for one builder run, blockers first), then the verdict line in round 8's form.
- Final report, under 150 words: the regression count, the blockers, the run's rows in a line each, the verdict line, your file's path.

## The second look (read-only, Fable, about 40 tool calls; added 2026-12-13 after all 19 films landed)

One critic a film looks at what round 9 changed, as main has it, before the release renders.

- Your file: `out/review/mv10/critic10/NN.md`; helpers and frames under `out/review/mv10/critic10/NN/`. Write the file early. Edit nothing else anywhere.
- **Read first:** the first critique `out/review/mv10/critic9/NN.md` (its blockers and "The run"), the director's `NN-check.md`, the landing ticket `NN-review.md`, the `changed:` lines under "Round 9" in `docs/progress/mv/sweep10/NN.md`, and this film's line in `out/review/mv10/critic10/ranges/INDEX.md` (what changed, where, in which aspect).
- **The pictures:** `out/review/mv10/critic10/sheets/NN/L/` (16:9) and `/P/` (9:16), drawn from main: `sheet_SSSS.jpg` (16 frames from second SSSS on, each stamped with its film time) and `f_TTTT.T.jpg` (one frame a second, 960x540 or 540x960). `RANGES.txt` there lists the film times drawn: only what round 9 changed, with half a second each side. No RANGES.txt means the whole film.
- **More frames** as in "The critic" above (`render/frames.ts` from the director's server on 5619), but at most 8 calls of at most 8 frames, and at most 4 full-size frames in all. **Glow, paleness and darkness are never judged from the small frames** (the bloom spreads wider at 960x540 than at 1920x1080): a row about them needs a full-size frame, or it is not a row.
- **What to write:**
  1. Each round 9 change, in both aspects: `good`, `still there`, `worse` or `new problem`, with the film time and what a viewer sees.
  2. Anything else wrong inside the changed ranges (a regression, a lyric that is hard to read or badly placed, something cut by the frame).
  3. **Release blockers**, strictly: what a stranger would call a mistake, or what would stop them following what the section says about AI. Most films should have none.
  4. **What is left**, at most five rows for the whole film, ranked: the first critique's rows that were not done (the record says which were tried and reverted, and why) and anything new, each with a size (`S`, `M`, `L`), the film time, the aspect, and what right looks like. Calm and natural outranks flash.
  5. The score now (x/10) and one verdict line: `RELEASE AS IS` or `FIX FIRST: <rows>`.
- Final report, under 120 words: the count of `good` / other marks, the blockers, the rows left in a line each, the score and verdict, your file's path.

## The builder (Fable for pictures; Opus for words, timing, placement, gates, and for second runs)

Round 8's builder, with these changes:

1. **Start:** `git status` in your worktree, `git merge origin/main`, the type check, your record's newest RESUME HERE, then `out/review/mv10/critic9/NN.md`. Your items are its "Release blockers" and "The run" unless your prompt names others. Check each row in the picture first: critics can be wrong.
2. **The load rules above.** Time is not your limit; the GPU is shared and often slow. Plan fewer, better probes. About 150 tool calls.
3. **One item at a time, land-ready after each:** gated, committed, pushed, `Gated head: <sha>` and the round's `changed:` lines so far in your record under a "Round 9" heading, pushed.
4. **For every picture change, a `director-pair.jpg`** in `out/review/mv10/NN/r9/<item>/`: before on the left, after on the right, 1400 px wide, one for each aspect the change touches. The director and the checker look at these, so make them tell the truth: the same film time, the weakest frame of the change, not the best.
5. **Shared files stay closed.** If an item needs a change in a shared hero that only your film uses, ask in your record: name the file, show `git grep` of its importers, and propose a flag that is off by default and bit-identical when off. The director may grant a narrow exception; without it, write a wish and move on.
6. Pairs and clips go to `out/review/mv10/NN/r9/`. End as in round 8: RESUME HERE, push, stop your dev server, report under 200 words.

## Reviewers, checks and the lander

- **Reviewer** (`r9v-NN`, Opus, about 50 calls, mostly reading) when a film's builders are done: every frame a pure function of film time, flag defaults, new strings in `copy.ts` with ja and zh-Hans, `EDIT.md` true to the code, and above all that the record's `changed:` lines cover every range the diff touches. It writes `out/review/mv10/critic9/NN-review.md`, first line `READY TO LAND at <sha>` (the branch head that includes the record's commits) or `HOLD: ...`.
- **Fable check** (`r9k-NN`, about 15 calls, read-only) before an Opus builder's picture change lands: each change `land`, `revert` or `fix: ...` in `out/review/mv10/critic9/NN-check.md`, from the `director-pair.jpg` files and its own frames.
- **Lander** (`r9-lander`, Opus): lands tickets with `out/queue/merge.sh` in waves, as the round 8 lander's entry in `README.md` describes: ranges from the `changed:` lines, word lists and language gates where a string changed, the log under "Round 9" in `README.md`. **It does not start the release daemon.** It keeps `out/queue/rolling.txt` true so that each film and language renders once at the round's final commit: a film's pending line carries the union of its unreleased round 8 ranges (`out/queue/ranges/NN-7428b769.txt`) and its round 9 `changed:` lines. Jobs 530 (09 en) and 531 (18 en) were killed mid-render on 2026-12-12; they must start afresh from the final commit, and their leftovers (`out/wt-rolling-530-en`, `out/wt-rolling-531-en`, partial folders under `out/release/mv`) go when the queue next runs.

## The release (after the round's last landing; the director says when)

One lane, at low priority, with nothing else rendering: `touch out/queue/site-defer`, `bash tools/mvqa/siteflush.sh start`, then `nice -n 10 env GATE=warn LANES=1 WORKERS=2 bash tools/mvqa/rolling.sh start`, English first, then ja and zh-Hans; then the after-queue script (`out/queue/queue17-after.sh`: trailer r13, hero, tiles, the review kit). The daemon does not survive a restart of the Mac: start it again by hand. Then a release check of every film in the three languages, the log's `FAIL` and `note gate` lines, the fault scan, the handoff.

## Usage and order

- Both buckets go as far as good work takes them by 2026-12-19 16:00 UTC; nothing is spent to fill them. The machine is the limit: at most five builders and three reading agents (critics, reviewers, checkers) at a time, fewer if the gate's queue grows long.
- Order: the director draws the sheets (`tools/mvqa/filmsheets.mts`, lowest round 8 verdicts first); each film's critic starts when its sheets are done; each film's Fable builder starts when its critic reports; Opus second runs, reviewers and checks follow; the lander lands in waves; a second critic look at the films that changed most, if the buckets allow; then the release.
- The director's running notes: `out/review/mv10/critic9/DIRECTOR.md` (untracked). If the session died: read it, then each record's "Round 9" for a `Gated head:` newer than main.

## Budget and waiting (added 2026-12-12 23:35 UTC)

Fable's week stood at 35% three and a half hours after the reset (a builder run costs about 3% of it, a critic 1.2%, a
picture check 0.45%, and every turn of the director about 0.1% while its context is large). So, on the user's earlier
word (Fable directs and critiques, Opus builds when Fable runs low):

- **Fable**: the director, every film's critic, and the picture check of every builder run's pairs (`r9k-NN`).
- **Opus**: every builder run from here on, every reviewer, the lander, text and timing work. A picture change by an
  Opus builder lands only on a `land` from the Fable check.
- **Builders at once**: three while the gate is in `yield` (one browser), five otherwise. The render slot is the
  bottleneck; more builders only end their budgets with gates not run.
- **Do not stop to wait.** Each time an agent ends its turn to wait for a background command, the director pays for a
  turn. Run a check in the foreground with a ten-minute timeout (`timeout: 600000`); background it only when it must
  outlast that, and then wait for it with one foreground command (`until [ -f <its done file> ]; do sleep 20; done`,
  the same timeout) rather than by stopping.
- **The load gate takes turns** (`render/load.ts`, `turnAfterS`/`turnS`): a long job that has stood paused three
  minutes behind short checks gets 75 s of its own. Merge `origin/main` before you start so your tree has it.

- **The gate has a waiting line (since 2026-12-13).** A check that waits now takes a free slot in the order it came, so a two-second clip is no longer passed by younger checks for an hour. It only works for a tree whose `render/load.ts` has it: **the first thing every agent does in its worktree is `git merge origin/main`**, and an agent whose check has waited more than twenty minutes stops that check itself, merges `origin/main`, and starts it again. `npx tsx render/load.ts` now lists who is waiting and for how long.
