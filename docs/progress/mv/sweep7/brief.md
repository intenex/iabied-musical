# Sweep 7 (from 2026-10-31 14:00 UTC): the builders' brief

## Why this sweep

The user watched the live films and the trailer on 2026-10-31 and asked for everything to reach a **perfect 5 on every rubric row**, with the later films polished to the level of Nos. 01-03. Their notes, in their words where it matters:

1. **No. 15 Lead into Gold, ~38.9-42.8 s ("…and the serving woman, and you!")**: when the pop-up figures rise, "the heads of the figures are buried under the page that's standing upright in the back, and so it doesn't make sense that they can pop up through it". Look at the frame: four bowed figures with their heads hidden under the upright town page.
2. **Everywhere:** "through many of the music videos, collisions in objects that are unnatural like this are one of the main things that don't look natural. Please try to fix that."
3. **No. 04 Go Hard, the pour-out (59.5-62.0 s, `v1.ts` shot H; the trailer's `e-escape` shot is cut from 58.0):** the agents pouring out through the pipe into the world: "the world animation with the agents on the outside is very simplistic. Make this look way more polished and insanely sleek and impressive. This really stands out as one of the least polished frames."
4. "General things like that throughout": the later videos need the most work.

The five earlier sweeps checked text fit, framing, flashes and cuts at 1-2 frames a second. They didn't look closely at **contact** (the heads under the page went through all of them), and they didn't upgrade **plain shots**. Those are this sweep's two lenses, on top of everything in [../brief.md](../brief.md).

## Lens A: physical contact (find every unnatural collision)

A viewer should never see something that couldn't physically happen in the film's own medium. Look for:
- **pass-through:** anything through anything: heads, hands, bodies, props, cards, paper, pop-ups, flaps, folds, cloth, hair, type, particles, the camera itself through scenery;
- **buried or hidden contact:** a part that should be visible sits inside or under something (the heads under the page), or a figure rises, slides or swings through a surface that's in its way;
- **float and sink:** things that rest on something hover above it or sink into it (feet, bases, objects on tables, paper on paper); shadows that don't meet their object;
- **impossible mechanics:** a pop-up that couldn't fold or rise that way, a hinge that rotates through its own page, a hand that grips nothing, a held object that lags or slides in the hand, a flap that sweeps through the figures in front of it;
- **streams and swarms** (particles, pawns, streaks) that pass through solid things they should flow around, out of or over.

**How to find them.** Watch the release at speed first. Then go shot by shot with strips at 10-15 fps over every shot where something moves near something else, and zoom into each contact at full resolution (crop, don't shrink). A 1-2 fps scan misses these. Check both aspects: 9:16 often frames a contact differently.

**How to fix them.** Fix the cause, in the medium's own logic. Pop-ups rise in front of what stands behind them (move the figure's hinge line forward, shorten or re-pose the bow, lower the back page, or change the order things rise in); a held thing is parented to the hand; resting things are placed on the surface's real height. Never hide a collision with a cut, a blur or the camera, unless the shot is better for it anyway. A collision probe, `tools/mvqa/collide.mts`, is being built on `mv7-base`; the director will tell you when to rebase onto it. Until then, check by eye.

## Lens B: the weakest shots (make the plain ones sleek)

Rank every shot of your film by how finished it looks next to the film's own best shots, Nos. 01-03 (`public/films/{easy-call,and-yet,grown-not-crafted}-720p.mp4`) and the bar frames in `docs/img/bar/`. The bottom three to five shots are simplistic, placeholder-like, flat or under-lit, like No. 04's globe. Upgrade each to hero quality in the film's own medium ([15-style-fidelity.md](../../../15-style-fidelity.md)):
- real form and material, fine detail at full size;
- designed light (a motivated key, a rim, emission where the idea is);
- depth (foreground, focus, atmosphere);
- motion design with weight, follow-through and a calm, motivated camera.

Keep the beat, the lyric mapping, the timing and the story; change the execution. If a shot is broken beyond polish, rebuild it and say so in your record.

## The target

**5 on every rubric row** (`docs/07-cinema.md`'s rubric with Style, Lyrics and Clarity), at full size, in both aspects, for every section. Judge by eye at normal size. The user's rule still holds (2026-10-19, docs/13-handoff.md › the user's rules): calm and natural beats busy; never push an amplitude, a speed or a sculpt just to read in a thumbnail; cameras hold still or make one slow, eased, motivated move.

## Setup (each builder)

```
cd ~/code/iabied-musical && git fetch -q origin
git worktree add --detach out/wt-mv7-NN origin/mv7-base     # base = main + mv-sweep-6 (Nos. 10 and 12)
bash tools/dev/filmtree.sh mv7-NN <port>                      # links the assets, starts vite on your port; if the bash hangs, kill that bash (the server stays up)
cd out/wt-mv7-NN && git switch -c mv7-NN
```
- **Push only to your branch:** `git push -f origin HEAD:mv7-NN`, after every verified step. **Never push to main.** queue5 is releasing 15 films from main until about 03:00 UTC on 2026-11-01, and a film change on main mid-queue would ship with the wrong clean cuts. The director merges every `mv7-NN` branch after the queues finish, then releases the changed films at 1080p.
- When the director says `mv7-base` moved (the collision probe, a kit fix), commit your WIP, then `git fetch -q && git rebase origin/mv7-base`.
- **Your record:** `docs/progress/mv/sweep7/NN.md`, your own file, so branches never conflict. It opens with your RESUME HERE (what's done, what you're trying, the exact next command). Then a ranked defect table: `# | aspect | time (s) | what a viewer sees | notice 1-5 | lens A/B/other | status` (FIXED `<sha>`, or OPEN with why). Then your rubric scores per section, both aspects, for each review round.
- **Clip pairs for each landed batch:** `out/review/mv7/NN-<what>-{before,after}.mp4` (1280x720, or 720x1280 for a 9:16 fix, with sound) and one line in `out/review/mv7/NN.txt`: `<clip stem> | <plain sentence>`. Cut "before" from the newest live master with ffmpeg: `out/release/mv/eda55fa3/NN-<slug>-<WxH>.mp4` once that film's `done` line is in `out/release/mv/eda55fa3/release.log`, else `out/release/mv/cadf359a/` or `09dee62f/` (the song table in docs/13-handoff.md says which). Render "after" with `render/render.ts --from/--to`.
- **No whole-film renders.** The release renders them.

## Proof and gates (before every push)
- Frames at the moment, before and after, both aspects, at full size: `npx tsx render/frames.ts --video <id> --at <times> --out <dir> [--w 1080 --h 1920]`. Read them as crops or at 960x540 at most.
- `npx tsc --noEmit -p .` clean.
- `npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<port> --video <id>`: 0 failing.
- Any camera change: `tools/mvqa/campath.mts` + `camana.py` on both aspects (calm peaks under ~25 px a frame; no one-frame POPs).
- Any change to light or flashes: `tools/mvqa/flashmeter.py` on the after-clip.
- Hands holding things: `render/qa-contact.ts`.
- EDIT.md updated for everything you changed (shot table, named constants, recipes); every on-screen word in `copy.ts`; hits keyed to lyric words, never bare timestamps (directive 4).

## Rules (all of [../brief.md](../brief.md) › Rules still apply)
- Your files only: your film's folder `src/cinema/songs/<short>/`, its heroes `src/cinema/heroes/<prefix>-*.ts`, your record. Never edit shared files (`src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, `look/*`, other films, scores, timing, `src/content/*`, `src/i18n/*`, `tools/trailer/*`). Need one changed? Copy the helper into your folder, or describe the change in your report.
- Commit with `git commit -m "…" -- <your paths>`. `git diff --stat origin/mv7-base..HEAD` lists only your paths. Never `add -A`, `commit -a`, `stash`, `reset --hard`, or squash onto a shared ref. No attribution lines or model names.
- Kill only your own PIDs (record them; match on your port or worktree path). Name scratch scripts `mv7NN-*.sh`.
- Chrome for Testing only (render/browser.ts); never the user's Chrome.
- **The Mac is loaded** (queue5's three render lanes, a dozen builders): at most 2 render/QA processes of yours at a time, `--workers 2`, batch edits before probing (each page reload costs minutes under load).
- **Avoid stream stalls:** images at most 960x540 or crops, contact sheets at most 1600x900, at most 4 images a turn, tool calls under ~5 minutes (background long jobs). **Context budget:** after about 120 tool calls, or at a natural hand-off, update RESUME HERE, push, and end with your report; the director relaunches a fresh builder from it.
- **Usage limits:** when the director sends "WRAP UP": finish the current edit, tsc clean, commit and push to your branch, update RESUME HERE, stop your dev server, and end with your report.
- If your fix moves a section's `lyrics()` placement or timing, say so in your report (the director re-exports the ja/zh lyric looks). If a changed shot is in the trailer (`tools/trailer/edit5.json` shots with `"src": "<your film's key>"`, their `in` times), name it.
- Storage: delete frames and clips you no longer need (keep the clip pairs), stop your server when you finish.

## Final report (your last message, under 300 words)
What you fixed (shas on `origin/mv7-NN`), what's left (ranked), your last rubric scores per section in both aspects, the clip pairs, trailer shots touched, lyric-look changes, and any shared-file change you need.

## The crew (wave 1)

| film | builder | video id | short / heroes | port |
|---|---|---|---|---|
| 04 Go Hard (the globe; contact) | mv7-04 | gohard-3d | gohard / gh- | 5301 |
| 15 Lead into Gold (the pop-ups; contact) | mv7-15 | gold-3d | gold / gd- | 5302 |
| 10 Sixteen Hours | mv7-10 | sixteen-3d | sixteen / sh- | 5303 |
| 11 Sable Mini | mv7-11 | mini-3d | mini / mn- | 5304 |
| 12 The World Doesn't End | mv7-12 | world-3d | world / wd- | 5305 |
| 13 First Try | mv7-13 | try-3d | try / ft- | 5306 |
| 14 Prompt Critical | mv7-14 | pc-3d | pc / pc- | 5307 |
| 16 I Don't Want to Be Alarmist | mv7-16 | alarm-3d | alarm / al- | 5308 |
| 17 Ladder in the Dark | mv7-17 | ladder-3d | ladder / ld- | 5309 |
| 18 Shut It Down | mv7-18 | shut-3d | shut / sd- | 5310 |
| 19 Where There's Life | mv7-19 | life-3d | life / wl- | 5311 |
| the collision probe (`tools/mvqa/collide.mts`, on `mv7-base`) | mv7-probe | – | tools/mvqa | 5312 |
| scout: Nos. 01-03, 05-09 (lens A and B, read-only) | mv7-scout | – | – | – |

Wave 2 takes Nos. 05-09 (and conservative passes on 01-03) from the scout's findings as slots free up.
