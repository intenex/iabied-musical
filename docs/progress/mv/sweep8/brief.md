# Sweep 8 (from 2026-11-06 10:30 UTC): the builders' brief

The user watched everything live (sweep 7's release) and gave 22 notes, then asked for an aggressive hill climb on **the music videos and the site only** until the weekly limit resets (2026-11-07 16:00 UTC). June and Felix's animations are out of scope (they will be replaced later); only the site's technical handling of them is in scope.

The user's closing words: "go through the videos and fix all the specific things I mentioned and then very carefully comb through all the videos for the same kind of errors and same class of mistakes all throughout all the other films even when not mentioned explicitly here since if the mistake was made once here somewhere it wasn't caught as a quality thing and probably was made elsewhere as well. Also really focus on the later few videos and make them better they're still clearly not at the same level of quality as the earlier videos."

## The notes, by film (the user's words)

**No. 02 And Yet** (hands: builder mv8-hands)
- "early on when the human player guy with the rings on his fingers is moving the Apes the hand movement is still jerky and when he taps the table it jerks a bit and isn't a smooth motion at all but very jerky hill climb a lot here and make it super natural and not jerky at all and just like a real human moving his hand and tapping smoothly"

**No. 03 Grown, Not Crafted**
- "the 15 14 3 part the 14 number in the animation pops up too slowly to sync to the words make it pop faster to sync perfectly to when 14 is said"

**No. 05 Ice Cream**
- "the alien looking through the telescope still phases through the telescope a bit make sure they don't collide and no objects collide with each other or overlap in a way through any of the videos when they shouldn't"

**No. 07 Hopes and Copes**
- "all the letters everywhere still overlap a bit - sometimes some of the letters are under other objects like at the beginning where all the letters are flowing into a box there's another letter later that drops to the left of the wooden box holding all the prior letters and it falls *under* the box and is partially covered by it fix every instance of things like this everywhere through all the films make sure this never happens anywhere"
- "The labels Lowtechnica and Hightechistan aren't in the borders and the text overflows the borders fix all problems like this too and make sure all text is perfectly visible and within the right borders in all the music videos everywhere"
- "All the letters that flow out for the massive hopes and copes list in the end all overlap too and collide and all of that make sure that is fixed and everything like this is fixed"

**No. 09 Could a Superintelligence Do That?**
- "After the second question when the song goes "Ding Ding" on the screen it shows a correct checkmark even though the guy answered the question wrong it shouldn't say he got the answer right because he got it wrong so fix that visually in some creative way to show that he got it wrong and the AI can in fact do it"
- "The floating stage towards the end is weird to see them from on a floating stage standing on nothing when the view falls under the stage and we see everyone like the hostess just floating on nothing fix that so it looks more natural or remove that weird angle that we're seeing for some reason or whatever"
- "At the very end the woman shouldn't be the one voicing the "and remember folks etc" since that's a male voice and she's a woman just don't have anyone voicing it or something"
- (Trailer, the director's job after this film lands: "have the Yes actually light up like in the actual thing Could a superintelligence do that right now it's weird that it doesn't actually light up")

**No. 11 Sable-Mini** (the hand itself: builder mv8-hands)
- "The finger that clicks on the phone is super weird looking with too many articulated joints and super unnatural when it moves and how it looks fix that and make the hand look extremely normal"
- "the finger on the hand doing the clicking is clicking is a bit too high make it more accurate"

**No. 12 The World Doesn't End When You Die**
- "The androids walking to the factory ... are super weird and walk weird and so do the humans and it's overall way too simplistic make them look way better and make sure they don't collide or whatever and just look way way better than they do now while still fitting into the aesthetic. Also a little racist I think to have the humans wearing the japanese rice farmer hats or whatever lol so maybe change that too. Both humans and androids way too simplistic here so hill climb here a bit making them better"

**No. 13 First Try**
- "one of the earlier stamps of a stamp coming down doesn't actually show any text when it gets stamped so fix that and make sure all the stamps actually show text correctly"
- "a lot of the wording overlaps itself with later stamps and overall there's text throughout all the music videos here and there that are hard to read sometimes and overlap with other text or have wrong coloring or whatever look carefully through all of this and fix it all"
- "The To in the Nobody should be allowed to try isn't centered make sure everything is centered and aligned throughout"

**No. 14 Prompt Critical** (hands: builder mv8-hands)
- "The hand in Prompt Critical that presses the emergency stop is still super weird looking"
- "basically throughout whenever you do any hand kind of movements or human related motions they look weird make this super natural looking too hill climb a lot here"

**Nos. 15-19 (and 10-14)**: "really focus on the later few videos and make them better".

## The lenses (the classes of mistake; every film, every shot)

The user's point: each note is one instance of a class that earlier sweeps let through. Comb for all of them. **Sweeps at 1-2 fps miss these: use strips at 10-15 fps around anything that moves near anything else, and read every word at full size in both aspects.**

1. **Words.** Every on-screen word readable: nothing overlapping other text; no later stamp, card or label printed over earlier wording unless the shot means it and it still reads; no text overflowing its label, border, plate or card; nothing clipped; nothing centred wrong (a word's optical centre on its axis; rows of a title centred on each other: the "To"); no wrong or low-contrast colouring; no empty stamp, blank label or missing text where text should be.
2. **Contact.** Nothing passes through anything; nothing sits under or inside what it should land on (the letter under the box); piles and streams don't interpenetrate (letters stack, fan or fly with separation); feet and bases on the ground; held things in the hand; the depth order of everything that lands. `tools/mvqa/collide.mts` and `render/qa-contact.ts` help, but only your eyes count.
3. **Human motion and anatomy.** Hands have a thumb and four fingers with three joints each, real proportions, nails and knuckles in the film's medium. They move like a real person's: the wrist leads, fingers follow with a slight delay, curls are coupled (the far joint about two thirds of the middle one), speeds follow a smooth bell curve, a tap rises and falls with no pop, no frozen hold followed by a jump. Walks plant their feet with no sliding, swing arms against legs, vary by person, keep spacing and don't intersect. Bodies aren't lollipops. No one-frame jerks: check with 15 fps strips and a velocity plot where you can.
4. **Sync.** A visual hit lands on the word it's keyed to: the number pops on the consonant's onset, within a frame or two, never a beat late. Check every counted or named thing against its aligned word (`public/timing/<id>.json`).
5. **Meaning.** What the picture says must match what is sung and what happened. A wrong answer never gets a tick. Whoever visibly speaks or sings must be that voice (a woman isn't lip-synced to a man's voice; mouths move only for their own lines). Every lyric's image must be understood by someone who hasn't read the book (directive 3).
6. **Camera logic.** No angle that exposes the set's fakery: people standing on nothing, a camera passing under a floating stage, through a wall, or inside a prop. Cameras stay calm, one eased motivated move or none.
7. **Respect.** No lazy stereotypes in costume or caricature (the conical hats). Fix any you find.
8. **Simplistic.** Rank your shots against Nos. 01-03. The plainest ones (flat, placeholder-like, lollipop people, sparse) get rebuilt in the film's medium at hero quality.

Plus the standing rule: **calm and natural beats busy** (the user, 2026-10-19; `docs/13-handoff.md`). Never make faces scarier, cameras jumpier, or motion bigger to win a score.

Start from your film's `docs/progress/mv/sweep7/NN.md` RESUME HERE "left" list too.

## Setup (each builder)

```
cd ~/code/iabied-musical && git fetch -q origin
git worktree add --detach out/wt-mv8-NN origin/mv8-base
bash tools/dev/filmtree.sh mv8-NN <port>      # links assets, starts vite on your port; if the bash hangs, kill that bash (the server stays up)
cd out/wt-mv8-NN && git switch -c mv8-NN
```
- Push only to your branch: `git push -f origin HEAD:mv8-NN`, after every verified step. Never push to main. The director merges and releases.
- When the director says `mv8-base` moved: commit your WIP, `git fetch -q && git rebase origin/mv8-base`.
- **Your record:** `docs/progress/mv/sweep8/NN.md` (your own file). It opens with RESUME HERE (done, trying, the exact next command) and a `**Gated head:** <sha>` line (the newest commit that passed every gate). Then a defect table: `# | aspect | time (s) | what a viewer sees | notice 1-5 | lens | status` (FIXED `<sha>` or OPEN with why). **List every shot you changed with its time range** (`changed: 41.2-46.0, 88.0-91.5`): the release re-renders only those.
- **Clip pairs:** `out/review/mv8/NN-<what>-{before,after}.mp4` (1280x720 or 720x1280, with sound) and one line per pair in `out/review/mv8/NN.txt`. "Before" comes from the live master: `out/release/mv/9b67c96d/NN-<slug>-<WxH>.mp4`; Nos. 03 and 11 are in the older releases (`out/release/mv/*/03-*`, `11-*`). "After": `render/render.ts --from/--to`.
- **No whole-film renders.** The release does those.

## Proof and gates (before every push)
- Frames at the moment, before and after, both aspects, at full size: `npx tsx render/frames.ts --video <id> --at <times> --out <dir> [--w 1080 --h 1920]`. Read them as crops or at 960x540 at most.
- `npx tsc --noEmit -p .` clean.
- `npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<port> --video <id>`: 0 failing. Also `--fitted`.
- Any camera change: `tools/mvqa/campath.mts` + `camana.py`, both aspects (peaks under ~25 px a frame; no one-frame pops).
- Any change to light or flashes: `tools/mvqa/flashmeter.py` on the after-clip.
- Hands holding things: `render/qa-contact.ts`.
- `EDIT.md` updated (shot table, constants, recipes). Hits keyed to lyric words, never bare timestamps. Every on-screen word in `copy.ts` (directive 4).
- A character- or material-wide change: list exactly which shots you inspected at full size in both aspects. (Asking this caught real regressions in earlier sweeps.)
- If you edit shader source, grep the console for `patch … not found`.

## Translation is coming: write for it
On-screen text will soon be rendered per language (Japanese, Simplified Chinese, more later) by swapping the strings in `copy.ts` (branch `i18n-films`). So:
- Every drawn word comes from `copy.ts`, including ones you add. No words hard-coded in sections or heroes; if you find one, move it.
- Never lay text out by a hard-coded letter count or fixed per-letter positions. Animate over `[...str]`, measure with `measureText`, fit with `kit/fit.ts`, so another script still fits its box.
- Never branch on a copy string's value in logic. Key logic to ids or lyric words.

## Rules
- Your files only: your film's folder `src/cinema/songs/<short>/`, its heroes `src/cinema/heroes/<prefix>-*.ts`, your record. Never edit shared files (`src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, `look/*`, other films, scores, timing, `src/content/*`, `src/i18n/*`, `tools/trailer/*`). Need one changed? Copy the helper into your folder, or say so in your report.
- Commit with `git commit -m "…" -- <your paths>`. Never `add -A`, `commit -a`, `stash`, `reset --hard`. No attribution lines, no model names. Use clear, imperative messages.
- Kill only your own PIDs (match your port or worktree path). Never `pgrep -fl` or `ps e` (they print secrets). Never print `.env.local`.
- Chrome for Testing only (render/browser.ts); never the user's Chrome.
- The Mac is shared by a big crew: at most 2 render/QA processes of yours at a time, `--workers 2`, batch edits before probing.
- Images at most 960x540 or crops, contact sheets at most 1600x900, at most 4 images a turn; tool calls under ~5 minutes (background long jobs).
- **Context budget:** after about 200 tool calls, or at a natural hand-off, update RESUME HERE, push, and end with your report. The director relaunches a fresh builder.
- If a fix moves a section's `lyrics()` placement or timing, say so. If a changed shot is in the trailer (`tools/trailer/edit5.json`, shots with `"src": "<your film's key>"`), name it.
- Storage: delete frames and clips you no longer need (keep the clip pairs). Stop your server when you finish.

## Final report (your last message, under 300 words)
What you fixed (shas on your branch), the changed time ranges, what's left (ranked), your last rubric scores per section in both aspects, the clip pairs, trailer shots touched, any lyric-look changes, any shared-file change you need.

## The crew

| film | builder | video id | short / heroes | port |
|---|---|---|---|---|
| 01 Easy Call | mv8-01 | easy-3d | easy / ec- | 5401 |
| 02 And Yet | mv8-02 | andyet-3d | andyet / ay- | 5402 |
| 03 Grown, Not Crafted | mv8-03 | grown-3d | grown / (grown) | 5403 |
| 04 Go Hard | mv8-04 | gohard-3d | gohard / gh- | 5404 |
| 05 Ice Cream | mv8-05 | icecream-3d | icecream / ic- | 5405 |
| 06 Correct Nest | mv8-06 | nest-3d | nest / cn- | 5406 |
| 07 Hopes and Copes | mv8-07 | hopes-3d | hopes / hc- | 5407 |
| 08 Point a Stick | mv8-08 | stick-3d | stick | 5408 |
| 09 Could a Superintelligence | mv8-09 | quiz-3d | quiz / qz- | 5409 |
| 10 Sixteen Hours | mv8-10 | sixteen-3d | sixteen / sh- | 5410 |
| 11 Sable-Mini | mv8-11 | mini-3d | mini / mn- | 5411 |
| 12 The World Doesn't End | mv8-12 | world-3d | world / wd- | 5412 |
| 13 First Try | mv8-13 | try-3d | try / ft- | 5413 |
| 14 Prompt Critical | mv8-14 | pc-3d | pc / pc- | 5414 |
| 15 Lead into Gold | mv8-15 | gold-3d | gold / gd- | 5415 |
| 16 I Don't Want to Be Alarmist | mv8-16 | alarm-3d | alarm / al- | 5416 |
| 17 Ladder in the Dark | mv8-17 | ladder-3d | ladder / ld- | 5417 |
| 18 Shut It Down | mv8-18 | shut-3d | shut / sd- | 5418 |
| 19 Where There's Life | mv8-19 | life-3d | life / wl- | 5419 |
| hands in 02, 11, 14 (then any other film's) | mv8-hands | – | see its own prompt | 5420 |
| text audit probe | mv8-probe | – | tools/mvqa | 5421 |
| on-screen translation core | i18n-films | – | see its own prompt | 5422 |
| site player | site-player | – | src/site, render/hls.sh | 5423 |

Check `tools/mvqa/films.py --tsv` for the exact video id before you start; the table's ids are from memory.
