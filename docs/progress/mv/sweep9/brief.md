# Sweep 9 (from 2026-11-09 14:15 UTC): hill climb to as perfect as possible

The user, on a new account: "hill climbing to make the music videos as perfect as possible in every way", using every 5-hour window to 100% and the whole week to 100%. Sweep 8 is live: all 19 films in English, Japanese and Chinese. **Its builders never watched a finished film: they worked from stills and clips, and the whole masters have only passed automatic gates.** This sweep starts from the real released masters.

June and Felix's animation is out of scope (it will be replaced). This is the music videos.

## What the user has told us, in every sweep (the classes of mistake)

1. **Words.** Every on-screen word readable: no word over another word, no later stamp, card or label printed over earlier wording unless the shot means it and it still reads; nothing past its label, border, plate or card; nothing clipped; nothing centred wrong (a word's optical centre on its axis; the rows of a title centred on each other); no wrong or low-contrast colour; no empty stamp or blank label; no doubled caption.
2. **Contact.** Nothing passes through anything; nothing sits under or inside what it should land on; piles and streams don't interpenetrate; feet and bases on the ground, not floating or sinking; held things really in the hand; heads and limbs not buried; depth order right on everything that lands. Unnatural collisions are "one of the main things that don't look natural".
3. **Human motion and anatomy.** Hands have a thumb and four fingers with real proportions, in the film's medium; they move like a real person's: wrist leads, fingers follow, speeds on a smooth bell curve, no pop, no frozen hold then a jump. Walks plant their feet with no sliding, swing arms against legs, vary by person, keep spacing. Bodies aren't lollipops. No one-frame jerks.
4. **Sync.** A visual hit lands on the word it's keyed to, on the consonant's onset, within a frame or two, never a beat late. Read-along words appear as they are sung, from the aligner (`public/timing/<slug>.json`), never early by a line or late by a word.
5. **Meaning.** The picture must say what is sung and what happened (a wrong answer never gets a tick). Whoever visibly sings must be that voice. **Every lyric understood by someone who hasn't read the book and has no technical background:** what it says, what it refers to, why it matters, inside this song, since people land on any song. No unexplained jargon. An analogy says how it maps to AI. Wit that lands.
6. **Camera logic.** No angle that exposes the set's fakery: people standing on nothing, a camera under a floating stage, through a wall, inside a prop. Cameras stay calm: one eased, motivated move or none.
7. **Respect.** No lazy stereotypes in costume or caricature.
8. **Simplistic.** The plainest shots (flat, under-lit, placeholder-like, sparse, small subject in a bare frame, lollipop people, one thing sliding over a gradient) get rebuilt in the film's medium at hero quality. Each film is ranked against Nos. 01-03, which are the bar; **"the later videos are still clearly not at the same level"** (10-19 need the most lift).
9. **Style** ([15-style-fidelity.md](../../../15-style-fidelity.md)): it reads as a real piece made in its medium, never a tint.

Two more lenses for this sweep:

10. **What the patches left.** Sweep 8's masters were patched: changed ranges re-rendered over an older master (`out/queue/ranges/NN-*.txt`, `docs/progress/mv/sweep8/NN.md`). Look at every patch seam for a visible step: grain, exposure, a label that changes mid-shot, a lyric state that jumps, a pose that pops. Also any frame with red error text, a blank frame, a stale frame.
11. **At speed.** A film is watched at 24 fps. One-frame flashes, lyric pops, cuts that land mid-word for no musical reason, a hold with nothing moving where the music is moving, a caption that leaves before it can be read. Frame-difference spikes outside a cut are suspects.

**The standing rule: calm and natural beats busy** (the user, 2026-10-19, after a critic-driven pass made faces scary and cameras jittery). Never recommend or make faces scarier, cameras jumpier, motion bigger or effects showier to win a score. Aim for finished, natural, clear, witty.

## Files

- Newest masters, every film and language: `out/review/mv9/masters.tsv` (columns `nn slug id en16x9 ja16x9 zh16x9 en9x16 ja9x16 zh9x16`). Under `~/code/iabied-musical/`. Sound is in the masters.
- A film's song, words and times: `public/timing/<slug>.json`; book brief `docs/book/NN-<slug>.md`; storyboard `docs/storyboard-NN.md`; sweep 8's record `docs/progress/mv/sweep8/NN.md` (known OPEN rows, "left"); edit map `src/cinema/songs/<short>/EDIT.md`; words `src/cinema/songs/<short>/copy.ts`.
- The bar: `docs/img/bar/*.jpg` (Nos. 03's frames), and the masters of Nos. 01-03.

| film | video id | short / heroes | builder | port |
|---|---|---|---|---|
| 01 Easy Call | easy-3d | easy / ec- | mv9-01 | 5501 |
| 02 And Yet | andyet-3d | andyet / ay- | mv9-02 | 5502 |
| 03 Grown, Not Crafted | grown-3d | grown | mv9-03 | 5503 |
| 04 Go Hard | gohard-3d | gohard / gh- | mv9-04 | 5504 |
| 05 Ice Cream | icecream-3d | icecream / ic- | mv9-05 | 5505 |
| 06 Correct Nest | nest-3d | nest / cn- | mv9-06 | 5506 |
| 07 Hopes and Copes | hopes-3d | hopes / hc- | mv9-07 | 5507 |
| 08 Point a Stick | stick-3d | stick | mv9-08 | 5508 |
| 09 Could a Superintelligence | quiz-3d | quiz / qz- | mv9-09 | 5509 |
| 10 Sixteen Hours | sixteen-3d | sixteen / sh- | mv9-10 | 5510 |
| 11 Sable-Mini | mini-3d | mini / mn- | mv9-11 | 5511 |
| 12 The World Doesn't End | world-3d | world / wd- | mv9-12 | 5512 |
| 13 First Try | try-3d | try / ft- | mv9-13 | 5513 |
| 14 Prompt Critical | pc-3d | pc / pc- | mv9-14 | 5514 |
| 15 Lead into Gold | gold-3d | gold / gd- | mv9-15 | 5515 |
| 16 I Don't Want to Be Alarmist | alarm-3d | alarm / al- | mv9-16 | 5516 |
| 17 Ladder in the Dark | ladder-3d | ladder / ld- | mv9-17 | 5517 |
| 18 Shut It Down | shut-3d | shut / sd- | mv9-18 | 5518 |
| 19 Where There's Life | life-3d | life / wl- | mv9-19 | 5519 |

Port 5432 is Postgres. Check `python3 tools/mvqa/films.py --tsv` for slugs and ids.

## Part A: the critic (read-only)

You judge one film's released masters with fresh eyes, as a viewer who has never read the book. You change no code and run no dev server. Your list decides what the builder does next, so it must be true, specific, and ranked by what a viewer would notice.

**Read first, and no more than this:** this brief; your film's book brief; the top of sweep 8's record (RESUME HERE and OPEN rows); two or three bar frames; two or three frames of No. 01 or 03's master for comparison. Look up the storyboard or EDIT.md only when you need a section's name or a constant.

**How to look (ffmpeg only, `nice -n 10`, everything under `out/review/mv9/critic/NN/`):**
1. **The whole film, both aspects:** 1 fps sheets. Name every shot's plainness against the bar.
2. **Every sung line, both aspects.** Print the words and times from `public/timing/<slug>.json`, then take a frame at each line's middle and read it, in sheets you can actually read: 16:9 as 3x3 cells of 533x300, 9:16 as 5x1 cells of 320x569, then full-size crops of anything doubtful. For each line ask: is every word on screen as it's sung, readable, not on the subject, not over other words? What does the picture say, and would a lay viewer get what this line means and why? Note the lines where they wouldn't.
3. **Motion at speed:** 12-15 fps strips (`fps=15,crop=...,scale=...,tile=...`) around every moving contact, every hand, walk and landing, every lyric-hit, stamp, slam and number. For a hit, check the frame where it lands against the aligned word's `t0`.
4. **Spikes:** per-frame difference (`ffmpeg ... -vf "select='gt(scene,0.0)',metadata=print" ` or `signalstats`, or a small Python script over a low-res gray stream): list spikes that aren't cuts and look at them.
5. **Patch seams:** the newest ranges file for your film; take the frame before and after each seam, both aspects, and any seam inside a shot.

Images at most 960x540 or crops, sheets at most 1600x900, at most 4 images in a turn; each tool call under ~5 minutes. Delete frames you don't cite. **Budget: about 100 tool calls.** Quality beats coverage, but cover the whole film in both aspects at least at step 1 and 2.

**Write `out/review/mv9/critic/NN.md`** (write it early and keep adding: the limit can cut you off at any moment):
- **What was looked at**, honestly: which steps, which ranges, what you did not check.
- **One paragraph as a viewer:** what's wonderful, what lets it down, where it stands next to Nos. 01-03.
- **Rubric** per section, both aspects (Form, Light, Depth, Camera, Type, Sync, Idea, Lyrics, Clarity, Style), compact.
- **Defects, ranked by notice:** `# | aspect | time (s) | what a viewer sees | notice 1-5 | lens | the concrete fix in the film's own medium (file or constant if you can name it from EDIT.md) | frame path`. Only what you saw yourself in the master. A one-frame or sub-second fault counts if a viewer's eye would catch it. Don't pad: no taste notes dressed as defects, and never a note that asks for bigger, faster or busier.
- **Clarity:** the lines a lay viewer wouldn't get, with the smallest change in picture or caption that makes each land.
- **The three plainest shots** in the film, and in a sentence each, what hero-quality image in this medium would carry the same line.
- **Judged fine on purpose,** so a builder doesn't redo it.

**Rules:** read-only on the repo. No commits, no edits outside `out/review/mv9/critic/`, no renders through the browser, never the user's Chrome. Never run `pgrep -fl` or `ps e`; never print `.env.local`. Kill only your own PIDs. Work from `~/code/iabied-musical` (never git in `~/Dropbox/code/iabied-musical`).

**Final report (under 150 words):** the film's number, the top five defects in a line each, the rubric's lowest rows, the path of your file.

## Part B: the builder

You own one film. You fix what its critic found (`docs/progress/mv/sweep9/critic/NN.md`), best first, then its sweep 8 "left" list and language defects below, then the plainest shots. Check each critic row in the master before spending on it: critics can be wrong.

**Setup:**
```
cd ~/code/iabied-musical && git fetch -q origin
git worktree add --detach out/wt-mv9-NN origin/mv9-base
bash tools/dev/filmtree.sh mv9-NN <port>      # links assets, starts vite; if the bash hangs, kill that bash (the server stays up)
cd out/wt-mv9-NN && git switch -c mv9-NN
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
```
- Push only to your branch, after every verified step: `git push -f origin HEAD:mv9-NN`. Never push to main. The director merges and releases.
- **Your record:** `docs/progress/mv/sweep9/NN.md` (your own file). It opens with RESUME HERE (done, trying, the exact next command) and `**Gated head:** <sha>` (the newest commit that passed every gate). Then a defect table: `# | aspect | time (s) | what a viewer sees | notice | lens | status` (FIXED `<sha>` or OPEN with why). **List every changed range on one line** (`changed: 41.2-46.0, 88.0-91.5`, marked 16:9 or 9:16 if only one): the release re-renders only those. Write `RESUME HERE` before each risky try: **the 5-hour limit can cut you off mid-edit at any moment,** and a fresh builder resumes from your record and your branch alone.
- **Clip pairs:** `out/review/mv9/NN-<what>-{before,after}.mp4` (1280x720 or 720x1280, with sound), one line each in `out/review/mv9/NN.txt`. "Before" from the master in `masters.tsv`; "after" from `render/render.ts --from/--to`. **Watch your after-clip as a 15 fps strip before you call it done.**
- **No whole-film renders.** The release does those.

**Proof and gates (before every push):**
- Frames at the moment, before and after, both aspects, at full size: `npx tsx render/frames.ts --video <id> --base http://127.0.0.1:<port> --at <times> --out <dir> [--w 1080 --h 1920]`. Read them as crops or at 960x540 at most.
- `npx tsc --noEmit -p .` clean.
- `npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<port> --video <id>`: 0 failing. Also `--fitted`.
- Any camera change: `tools/mvqa/campath.mts` + `camana.py`, both aspects (peaks under ~25 px a frame; no one-frame pops).
- Any change to light or flashes: `tools/mvqa/flashmeter.py` on the after-clip.
- Hands holding things: `render/qa-contact.ts`. Near anything that moves: `tools/mvqa/collide.mts`.
- Words: `tools/mvqa/textaudit.mts --no-render` over the range you changed.
- `EDIT.md` updated (shot table, constants, recipes). Hits keyed to lyric words, never bare timestamps. Every on-screen word in `copy.ts`.
- A character- or material-wide change: list exactly which shots you inspected at full size in both aspects. Asking this has caught real regressions in every sweep.
- If you edit shader source, grep the console for `patch … not found`.

**Translation:** every film also renders in Japanese and Chinese by swapping `copy.ts` strings (`?lang=ja`, tables in `public/i18n/films/<lang>/<song>.json`). So: every drawn word comes from `copy.ts`; never lay text out by a hard-coded letter count; measure and fit (`kit/fit.ts`); never branch on a copy string's value. If you add or change a string in `copy.ts`, add it to both language tables, in your own words as best you can, and say so in your report so a reader can check it (Chinese: 演化 for "grown", no literal kin terms).

**Rules:**
- Your files only: `src/cinema/songs/<short>/`, its heroes `src/cinema/heroes/<prefix>-*.ts`, `public/i18n/films/*/<song>.json`, your record. Never edit shared files (`src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, `look/*`, other films, scores, timing, `src/content/*`, `src/i18n/*`, `tools/trailer/*`). Need one changed? Copy the helper into your folder, or say so in your report.
- Commit with `git commit -m "…" -- <your paths>`. Never `add -A`, `commit -a`, `stash`, `reset --hard`. No attribution lines, no model names. Clear, imperative messages.
- Kill only your own PIDs (match your port or worktree path). Never `pgrep -fl` or `ps e`. Never print `.env.local`.
- Chrome for Testing only (render/browser.ts); never the user's Chrome.
- At most 2 render or QA processes of yours at a time, `--workers 2`, batch edits before probing. Images at most 960x540 or crops, sheets at most 1600x900, at most 4 images a turn; tool calls under ~5 minutes (background long jobs).
- **Context budget:** after about 200 tool calls, or at a natural hand-off, update RESUME HERE, push, and end with your report. The director relaunches a fresh builder.
- If a fix moves a section's `lyrics()` placement or timing, say so. If a changed shot is in the trailer (`tools/trailer/edit5.json`, shots with your film's `src`), name it.
- Storage: delete frames and clips you no longer need (keep the clip pairs). Stop your server when you finish.

**Final report (under 250 words):** what you fixed (shas), the gated head, the changed ranges, what's left (ranked), clip pairs, trailer shots touched, lyric-look changes, shared-file changes needed.

## Language defects from sweep 8's gates (fix them with the film; unconfirmed on screen: look first)

English left on screen: No. 01 ja "1 YEAR" (v2, 83 s); No. 12 ja "1 MACHINE" (v3, 119 s); No. 04 ja and zh-Hans the source line "src: OpenAI & Hugging Face statement, Jul 2026" (v1, 56 s; a source line may stay English if it reads as a citation: decide and say so).

Ink past a canvas or printed border: No. 07 ja "？", "人", "）" (63 px at most, `hopes/sections/coda-art.ts:105`); No. 13 zh-Hans "！" (`heroes/ft-chorus.ts:1049`); No. 14 ja and zh-Hans "95" (`pc/sections/v3-plans.ts:933`); No. 10 ja and zh-Hans four figures (`sixteen/sections/intro-plate.ts:350`); No. 12 ja and zh-Hans the fireworks title (`heroes/wd-print.ts:1913`); No. 15 ja "18フィート" (`heroes/gd-print.ts:281`); No. 02 ja and zh-Hans two labels by 7-8 px (`andyet/sections/v2-paper.ts:149`); No. 18 ja "ろ！" and zh-Hans "它！" past the card by 7-8 px in 9:16 (`heroes/sd-cards-picture.ts:252`); No. 16 zh-Hans "沉" past the canvas by 28 px and "这艘船 ·" across the border by 15 px in 16:9 (`heroes/al-gauge.ts:1694`, `:1569`).

Reports: `out/i18n/audit/<lang>/<video>/report.json`. Check a language with `render/frames.ts`'s `--q '&lang=ja'` or the page param `?lang=ja`.

## Part C: window 2 on (2026-11-09 19:00 UTC)

**Owned by `mv9-kit` (shared code; don't fix these in your film, and don't copy a workaround into your folder):** blank or empty lyric plates between lines (`kit/lyrics.ts` `SWAP.ease`), the old line blinking back to full before it leaves, next-line pre-rolls showing on the old shot and jumping at the cut, old and new lines stacked for a moment at a handover, `hud.ts` callout second lines dark on a dark plate, and the render keeping a blank frame on a retry. If your critic lists one of these, mark it `KIT` in your table and move on. `mv9-kit` may change your film's `look.ts` swap options (No. 14's `swapEase`): rebase when the director says `mv9-base` moved.

**Frames a viewer sees for 1/30 s still count:** `out/review/mv9/probe/blackscan.tsv` lists one-off BLANK, FLASH and STALE frames found in every master (columns: nn, lang, aspect, kind, frame, time at 30 fps, values). Check your film's rows in the master; a STALE frame at the same time in every language is in the code (a pose or a clock that repeats a frame), not the encode.

**Automatic text audits at the sweep's base,** done with renders, both aspects: `out/review/mv9/probe/text-<id>.txt` (and `out/review/mv9/probe/text/<id>/`). Use them as a list of places to look, after your critic's list.

**The limit cuts agents off mid-edit.** When that happens the director resumes you with a message after the reset: check `git status` and your record, then carry on. Commit verified work early and often.
