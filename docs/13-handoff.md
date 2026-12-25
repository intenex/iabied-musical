# Start here

The one page to read before working on the IABIED musical. It holds only what is true now. When something changes, edit it here; don't stack dated status entries on top. History belongs in `git log`.

## Where things stand (2026-12-25)

**The user's current request**, in this order:
1. Radically improve the June and Felix animation in the scenes between the songs. **Live since 25 December.**
2. Rebuild the figures in three music videos, with a new direction for each: No. 07 *Hopes and Copes*, No. 16 *I Don't Want to Be Alarmist*, No. 09 *Could a Superintelligence Do That?*
3. Redo the figures that open and close No. 04 *Go Hard*, the people and models in No. 02 *And Yet*, and the birds in No. 06 *Correct Nest*.
4. Then improve everything else that can be better. New scenes from scratch are welcome.

The user said to download and use whatever helps, and not to stop for permission. **Never make anything with Seedance and never ship a frame of it.** The old clips may be watched as a reference for movement and design, nothing more.

**The top priority inside all of it** (the user, 2026-12-21): the 3D characters have to be perfect in their rigging, so that they always move naturally, and in their design and detail. How they are built: [characters.md](characters.md).

**Live from this request:** all the June and Felix scenes and the curtain call, with the finished cast; Nos. 07 and 09 (new films from end to end), No. 04's opening and closing, and the figure fixes in No. 03 (the actor), No. 05 (the peacock and the tiger), No. 10 and No. 18, all in three languages. What is staged where: [numbers.md](numbers.md).

**How the cast got here** (the user, 2026-12-23): the characters "aren't nearly as good as I want them to be"; natural and flawless in every way first, and only then the final renders. That was done on 23 and 24 December: hanging arms, resting hands, fewer steps when turning, new faces, new clothes. Hold any new figure to the same bar before its final frames. The songs drawn before that (07, 09, 04) are being drawn again with this cast. The running log: [progress/release-2026-12.md](progress/release-2026-12.md).

**What is left:** Nos. 16, 06 and 02, then 07, 09 and 04 again, then the homepage loop and the trailer, film by film: [11-editing.md](11-editing.md), "Publish a film from this Mac". One render at a time uses the graphics card (`tools/dev/gpu-lane.sh`, `give-way.sh`, `go-first.sh`): a page drawn while a native render runs silently loses pictures.

**What is live:** the site ([everyonewilldie.com](https://everyonewilldie.com), also iabied-musical.vercel.app), all 19 music videos in English, Japanese and Simplified Chinese, and all the June and Felix scenes. Nos. 02, 06 and 16, the loop and the trailer are still the old ones.

| What | Where it's made | Which version is live |
|---|---|---|
| Music videos | `src/cinema/` (three.js), one folder per song in `src/cinema/songs/` with its own `EDIT.md` | `src/content/catalog.ts`; Japanese and Chinese in `src/i18n/film-revs.json` |
| June and Felix scenes | [`show/june-felix/`](../show/june-felix/README.md) (C++ and Metal). **The only engine for these scenes.** | `src/show/scene-films.ts` |
| The Show, one continuous film | [16-the-show.md](16-the-show.md) | `#/show` on the site |
| The interactive lab | `src/observatory/`, notes in [observatory/](observatory/) | `/explore/` |

**Old June and Felix engines, not in use:** `src/cinema/look/toy/` with `tools/toy*` and `tools/gauntlet`, and the `blender/` experiment. Don't build on them. (`show/june-felix/library` and its Blender export are current.)

## Read next

1. [`CLAUDE.md`](../CLAUDE.md): the five standing directives.
2. For June and Felix: [`show/june-felix/README.md`](../show/june-felix/README.md) and [`PERFORMANCE.md`](../show/june-felix/PERFORMANCE.md).
3. For a music video: its `EDIT.md`, `docs/storyboard-NN.md` and `docs/book/NN-slug.md`, then [08-quality-bar.md](08-quality-bar.md) (look at `docs/img/bar/`), [15-style-fidelity.md](15-style-fidelity.md), [07-cinema.md](07-cinema.md), [09-lyrics.md](09-lyrics.md), [06-sync.md](06-sync.md), [10-book.md](10-book.md), [11-editing.md](11-editing.md) and [models.md](models.md).
4. For parallel builders: [14-builder-brief.md](14-builder-brief.md).

Work in progress is logged in `docs/progress/<name>.md`, one short file per piece of work, ending with the exact next step. Delete the file when the work ships.

Some code comments and `EDIT.md` files cite older notes under `docs/progress/`. Those were finished logs, removed on 2026-12-21. To read one: `git show 511b0dd62:docs/progress/<file>`. Remote branches named `mv7-*`, `mv9-*`, `mv11-*`, `next-*`, `r3-*` and `anim-*` are old experiments; ignore them.

## Before any release: check this machine

A Cloudflare Pages deploy **replaces the whole project**. Deploying from a folder that lacks the live films removes them from the site.

- `out/films-site/` is the source of the `iabied-films` project and must hold every live revision. **It is missing on the Mac used on 2026-12-21** (`~/Documents/iabied-musical`), and so are `.env.local` and `assets/models/`. New films go to separate projects from there (`iabied-films-2`, `-2-ja`, `-2-zh-hans`): [11-editing.md](11-editing.md), "Publish a film from this Mac". Never deploy a partial folder.
- The same applies to `out/i18n/films` (`iabied-clean`) and `out/i18n/sites/<lang>` (`iabied-films-ja`, `iabied-films-zh-hans`).
- June and Felix have their own project, `iabied-interludes-2`, with checks for this in [RELEASE.md](../show/june-felix/RELEASE.md).
- A project holds at most 20,000 files. Count first: `find out/films-site/ -type f | wc -l`. A song's revision is 280 to 470 files. To make room, move superseded revisions to `out/films-archive/<slug>/<rev>`; never delete them. Keep `out/films-site/book-01/r5`, which the release scripts look for.
- Never pass `--force` to wrangler.

Setting up a Mac: Xcode command line tools, `brew install ffmpeg git-lfs cmake ninja python@3.14`, Node 22, `npm ci`, `npx playwright-core install --no-shell chromium`. The user signs in to Cloudflare (`npx wrangler login`), Vercel and GitHub. If `ref/book/` is missing, ask the user for the epub and run `python3 tools/book/extract.py`.

## The user's rules

- **Write to the user in English.**
- **Model:** the newest Opus for every session and agent (`model: "opus"` on every Agent call).
- **Git:** small, focused commits that pass typecheck (`npx tsc --noEmit -p .`), pushed to `origin main` after every commit. No attribution lines or AI model names. With several agents in one tree, commit only your own paths (`git commit -m "…" -- <paths>`); never `git add -A`, `stash`, `reset --hard`, or restoring someone else's files.
- **Decide and keep going.** Pick the best option, do it, report it. Deploy without waiting for review; rollback is the net.
- **Quality over speed.** Never drop a shot, a resolution, a sample count or a check to finish sooner.
- **Natural over showy** in character animation. Judge by eye at normal size: soft, round faces that never look scary, cameras that hold still within a shot, no extra hair or cloth swing.
- **The Mac stays usable.** Follow the load rules in `CLAUDE.md`; everything that opens a render page goes through `render/load.ts`.
- **Never the user's own Chrome** for renders and checks: Playwright's Chrome for Testing only.
- **Never delete the user's data.** Archive instead.
- **The book is copyrighted.** `ref/book/` is never committed. Paraphrase on screen.
- **No real living people** in lyrics or visuals; use roles. Companies and historical figures are fine.
- **No credits inside films.** Record them in `docs/models.md` and `assets/models.json`; `/credits` reads them. The project is free and non-commercial. Avoid NoDerivs and ShareAlike licences.
- **Accounts and money:** never create accounts, sign in or buy anything for the user.
- **Secrets:** never print `.env.local` or a key. Use `pgrep -f` for process ids, never `pgrep -fl` or `ps e`.
- **Voices:** never run `tools/voice/voice.ts scene NN` without the voice key: it silently replaces a scene's mix with scratch voices. `show/voice/*.mp3` are paid clips; never delete them.
- **Sending videos:** 30 MB or less (`render/phone.sh`).

**Why these rules exist:** the user rejected the first 2D video as "crude and basic" and called No. 03 in 3D "so good", so that is the bar. They noticed lyrics that drifted 2.3 seconds at once, so no line ships on a guessed time. Their first worry is that someone with no context won't follow the songs, so every analogy says how it maps to AI. They found the old-timey puppets in No. 09 "kind of horrific looking" and the sepia look unappealing.

## The playbook for a new song (what "continue" means)

When the user sends a take and says "here's the next song, please continue", do the whole thing end to end, without asking: build the film to the bar, release it, verify it live, and send the phone cuts. Steps (the details are in the linked docs):

1. **Save the take.** Copy it to `songs/NN-slug/audio/take1.m4a` (tracked) and make a WAV beside it (gitignored): `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav`.
2. **Read the take's real structure.** Suno embeds line stamps: `ffmpeg -i take1.m4a -map 0:s:0 -f srt songs/NN-slug/work/stamps.srt`. The take may differ from `lyrics.md`; the take wins.
3. **Write the score** at `src/videos/<slug>/score.ts`. Copy the pattern of `src/videos/hopes-and-copes/score.ts`: `SECTION_STARTS` from the stamps, `At(section, seconds, text, beats, {voice})`.
   - Voices: `lead`, `duet` (a second lead of the other gender), `choir`, `spoken`, `backing` (optional in alignment; parenthesized ad-libs).
   - Split long sections at a real stamp so each builder gets one hero idea.
   - Split spoken intros into one sentence per line.
4. **Align:** `~/.venvs/iabied-align/bin/python tools/align/analyze.py --song <slug> --audio songs/NN-slug/audio/take1.wav --asr-prompt --bpm <BPM>` (about 2–5 min). Then do the QA gate in [06-sync.md](06-sync.md):
   - Read the report.
   - Open `songs/NN-slug/work/syncsheet.png`, and zoom on doubtful spots: `python3 tools/align/syncsheet.py --song <slug> --from A --to B --bars 1 --out x.png`.
   - Fix unheard lines with `songs/NN-slug/anchors.json` (reason in `why`), or drop a line the take doesn't sing (and comment why in the score).
   - Run `npx tsx tools/align/check-timing.ts <slug>`.
   - Publish with `cp songs/NN-slug/timing.json public/timing/<slug>.json` and `ffmpeg -i take1.m4a -c:a aac -b:a 256k public/audio/<slug>.m4a`. Commit.
5. **Book and storyboard.** Read `docs/book/NN-slug.md` and every chapter it cites, in full, in `ref/book/chapters/`. Write `docs/storyboard-NN.md`. Copy the structure of `docs/storyboard-07.md`:
   - The idea (one device for the whole song), the look (code-drawable, directive 5), the colour table, recurring devices.
   - The voices and how the lyrics tell them apart.
   - The ownership table (which builder owns which sections and shared heroes).
   - Per-section shot lists with aligned times, mapping every line to the book and to the image that explains it.
   - Don'ts.
6. **Scaffold the film folder** `src/cinema/songs/<short>/`. Copy `src/cinema/songs/hopes/` as the template:
   - `video.ts` (id, section list, `sectionAt`)
   - `palette.ts`
   - `look.ts` (per-voice lyric looks via `LyricLook.voices`)
   - `copy.ts`: a SHARED block, then one banner block per builder, e.g. `// ===== V1 (builder A) =====`
   - `EDIT.md`, with one `## <SECTIONS> (builder X)` block per builder
   - placeholder section files
   - Register the film in `src/videos/index.ts`. Commit.
7. **Run the builders.** Five parallel builders (A–E), each owning sections plus the shared heroes others need, briefed from [14-builder-brief.md](14-builder-brief.md). As director:
   - Relay each hero's API to the others as soon as it's committed.
   - Settle layout conflicts.
   - Review every section at full size in both aspects ([08-quality-bar.md](08-quality-bar.md) rubric) and send numbered round-2 notes, the format in 14-builder-brief.md.
   - Repeat until every row scores 4 or more.
   - Builders commit and push their own work.
8. **Director pass.** Check seams between sections, render a whole-film contact sheet, and make sure every on-screen word is in `copy.ts`. Fill in the EDIT.md Release section (id, slug, phone highlight start, catalog details, re-render commands). Commit.
9. **Release.** Follow [11-editing.md](11-editing.md), "Re-release after an edit", using `r1` for a first release:
   - worktree → `vite build` → `vite preview :5180` → `render.ts` for both aspects (about 8 min each with `--workers 2`)
   - `phone.sh <mp4> <highlight> 45`
   - `hls.sh`
   - two-pass 720p fallbacks (give each parallel run its own `-passlogfile`)
   - `wrangler pages deploy`
   - the catalog `film` entry plus the real `minutes`
   - `bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes` (retry once if the first attempt fails)
10. **Verify live:**
    - Both master playlists return 200.
    - The live JS bundle contains `<slug>/r1`.
    - The film plays at `https://iabied-musical.vercel.app/?v=<anything>#/song/<slug>/branch` (check it in the browser).
    - Unlink the worktree's symlinks before `git worktree remove`.
11. **Send the phone cuts** (`out/<id>_final_*_540p.mp4`) with SendUserFile, and summarise for the user: what the film shows, section by section, plus anything the take changed.

### Render faults: the scan (added 2026-11-25)

The release gates checked frames against the code, never the master against itself, so faults the render or the encoder left behind (the Mac short of memory) shipped: two black frames inside a pull-back (No. 19 16:9 279.23), green decode blocks (19 9:16 180.40), single bloomed or dark frames, and 2.6 s freezes while the song went on (16 16:9 23.30). `tools/mvqa/faultscan.py <master.mp4>` finds them in one quarter-size decode (about 2 minutes on a quiet Mac, 10 under load): a TSV of `start end frames type verdict detail`, types `black`, `flick`, `green`, `frozen`, verdict `sure` or `maybe`. A freeze is sure only when a sung word starts inside it (the song's `timing.json`), so held title and end cards pass. Designed moments it would flag go in `tools/mvqa/faults-designed.tsv`.
- **In every release:** `patchrelease.sh` (so `rolling.sh` jobs too) scans each master it makes while the render server is up (`tools/mvqa/faultfix.sh`): a sure fault is re-rendered once as a patch on that master and scanned again. One still there logs `FAIL NN slug WxH: faults left after a re-render: ...`; the job stops unless `GATE=warn`, which releases it anyway. `NO_FAULTSCAN=1` skips it.
- **The fault list:** `out/queue/faults/<slug>-<lang>-<WxH>.txt` (lang `en`, `ja`, `zh-Hans`) holds the newest master's sure faults as ranges padded by 0.5 s. The next patch of that film, language and aspect adds them to its ranges (`note ... re-renders the base's faults too`), and the job rewrites or removes the file after its own scan. To get the listed faults fixed with nothing else: an empty `out/queue/ranges/<NN>-<sha8>.txt` and a job line in `out/queue/rolling.txt` (a patch job with no ranges of its own still patches them; without the ranges file the job is a full render).

## Gotchas learned the hard way

- **No. 03's catalog `video:` is the old 2D version (2026-10-25).** The film we render and release is each entry's `score:` id (the Cinema video: `grown-3d` for No. 03). Any tool listing films must use `score:` (`tools/mvqa/films.py` does since bef2a964).
- **ffmpeg reads stdin.** In a `while read ... done < list` loop, give every ffmpeg `-nostdin` (or the call `< /dev/null`), or it eats the rest of the list (the mv release packaged 5 of 19 films and stopped, 2026-10-25). `render/render.ts` has the same trap.

- **Suno takes drop or change words.** The No. 07 patter's "NO!" was never sung (Whisper hallucinated "Thank you" into the silence). Check the vocal stem's energy, and remove lines that aren't there.
- **A held note can swallow a word.** The aligner can put the next word inside a held vowel. Anchor it on the pitch step (see `songs/07-hopes-and-copes/anchors.json`).
- **Sketchfab downloads** go through the user's signed-in Chrome (claude-in-chrome), with permission. Search through the public API (`api.sketchfab.com/v3/search?type=models&q=…&downloadable=true`; for a creator's models, use search with `user=`). The first "Download 3D Model" click after a navigate often fails, so click again; zoom on the dialog to find the glTF row.
  - Fix spec-gloss materials with `tools/models/fix-specgloss.py`.
  - Rename odd buffer names (e.g. `.bin`) and fix the uri.
  - Every model gets a row in `docs/models.md` and an entry in `assets/models.json`. Model files are gitignored and never shipped to the site.
- **Chrome can return another canvas's pixels** for text canvases (garbled glyphs). Use software 2D canvases (`willReadFrequently: true`) for text textures.
- **zsh:** `set -- $var` doesn't word-split. In ffmpeg filters write `${w}:${h}`, never `$h:flags`.
- **Shared desk/stage layouts collide.** Give one builder authority over a shared set's layout (its hero owns the constants) and relay changes to everyone.
- **The first `vercel deploy` sometimes fails.** Retry once.
- **Render logs show one harmless 404 per aspect.** Any section error, though, is real.
- **Long renders:** a single background command stops at 2 h, and a long headless render can lose its browser. Render in resumable chunks (`render.ts --from/--to` with `--audio /nonexistent`, then `ffmpeg -f concat` and add the audio): see `out/render-pc-port-chunks.sh` / `out/render-gold-chunks.sh` and EDIT.md › Release of Nos. 14–15. Takes recorded from playback as mp3 have no Suno line stamps: take line starts from a Whisper pass over the vocal stem (No. 16).
- **Frozen frames** came from reading the canvas before the GPU finished (fixed with a GPU fence in studio/main.ts, 1a884104).
  - Find them with `tools/dev/stale-scan.py`.
  - Tell a film's own hold from a stale grab with `tools/dev/stale-verify.mts`: use `--q '&grain=0.6&lyrics=0'` for clean cuts. `--encode` spots the encoder's own copies (merged with mv-sweep-4 at 3534e994).
- **A frozen render makes no error and never exits.**
  - render/render.ts has a per-frame watchdog: a frame with no answer in `RENDER_FRAME_TIMEOUT` (default 300 s; queue5 sets 900) relaunches that worker's browser.
  - A worktree at an older commit lacks the watchdog. Pair it with a log-staleness watchdog and a resume loop (templates: `out/release/mv/cadf359a/{watchdog,resume}.sh`).
  - Kill a frozen Chrome with `kill -9`.
  - Run one launcher per job: take a lock first (`mkdir out/locks/<job>`), and kill an old waiter by pid before you re-queue.
- **Agents stall** ("no progress for 600s") when their turns carry many large images or long contexts.
  - Brief builders: images at most 960x540 or crops, contact sheets at most 1600x900, at most 4 images a turn, tool calls under about 5 minutes. After about 100 tool calls, write the RESUME HERE and end.
  - `TaskStop` an old agent before its replacement shares its worktree or port.
- **Films deploys over a bad network** (a VPN once dropped whole deploys, and a failed wrangler deploy keeps none of its uploads): stage the new folders a few films at a time. Each staged deploy is a full snapshot with every live folder, so each success sticks.
- **Before deleting an out/ folder,** run `git grep -n "<folder or hash>" -- tools render scripts src studio`. A trailer build once read the release masters that had just been removed. Move a doubtful folder aside instead.
- **Deploying the site while builders work:** build it from a clean worktree at HEAD (`git worktree add --detach out/wtsite HEAD`, symlink node_modules, copy `public/films/*.mp4` into its `public/films/` and `.vercel/project.json` into its `.vercel/`), so no uncommitted builder edit ships.
