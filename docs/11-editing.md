# Editing a finished video

**Standing directive.** Every video is built to be edited. Small fixes will keep coming: a label, a fact, a hit that lands a frame late, a lyric that reads on the wrong colour. A future editor (human or AI) who has never seen the code must be able to find the right file, make the change, check it, and re-release in minutes.

This page is the general cookbook. Each video's own map is `src/cinema/songs/<id>/EDIT.md`. It has the shot table, the exact files and constants, and worked commands with real times.

| video | site id | edit map | on-screen words | score | timing |
|---|---|---|---|---|---|
| No. 01 Easy Call | `easy-3d` | `src/cinema/songs/easy/EDIT.md` | `src/cinema/songs/easy/copy.ts` | `src/videos/easy-call/score.ts` | `public/timing/easy-call.json` |
| No. 03 Grown, Not Crafted | `grown-3d` | `src/cinema/songs/grown/EDIT.md` | `src/cinema/songs/grown/copy.ts` | `src/videos/grown-not-crafted/score.ts` | `public/timing/grown-not-crafted.json` |

## The rules every video follows (so edits stay easy)

1. **All on-screen words live in `copy.ts`.** This covers HUD labels, chips, callouts, board rows, stamps, captions and end cards. Section files import them. Lyrics are the exception: they come from the score.
2. **Every hit is keyed to a lyric word by its text, never to a bare timestamp.** Sections look words up from the aligned timing (`findLine` / `wordT` style helpers), so a re-timed take or a corrected anchor moves every hit with it. Fallback seconds are named constants, never inline numbers.
3. **Tweakable constants are named at the top of each section file,** with a one-line comment: lead times before a word, camera positions, grade values, samples and shutter.
4. **Each section file starts with a comment** saying which shots it owns, what each shot shows, and which lyric lines it covers.
5. **Facts carry their source** in a comment next to the string in `copy.ts`, usually a pointer to `docs/book/NN-*.md`.
6. **Text drawn into canvas textures at setup** still reads its words from `copy.ts`. Remember that it only refreshes when the page reloads.

## Recipes

### Change a word on screen
1. Find it in `copy.ts` (search for the visible text).
2. Edit it. The dev server hot-reloads.
3. Re-render the moment (below).
4. Watch for fixed-width text. Split-flap rows and cells have fixed column widths, listed in the video's EDIT.md under Gotchas.

### Fix a fact or number
1. Check it against the song's brief, `docs/book/NN-*.md` "Facts for the screen".
2. If it's an outside fact, verify it and add the source to the brief.
3. Change it in `copy.ts`, and update its source comment.

### Move a hit earlier or later
Find the named lead/lag constant for that shot in the section file (the EDIT.md shot table names it) and change it. Positive values usually mean "after the word". Re-render frames a few tenths of a second either side of the word.

### A lyric word is timed wrong
Timing comes from the aligner, so never hand-edit timing JSON.
1. Add or adjust a manual anchor in `songs/<NN-slug>/anchors.json` (see docs/06-sync.md, stage 7b). `null` keeps the model's time; `nth` picks a repeated line.
2. Re-run the aligner: `python3 tools/align/analyze.py --song <id> --audio songs/<NN-slug>/audio/<take>.wav`
3. Check it: `npx tsx tools/align/check-timing.ts <id>`
4. Open the sync sheet for that stretch: `python3 tools/align/syncsheet.py --song <id> --from <s> --to <s> --bars 2 --out /tmp/x.png`
5. Copy the new timing to `public/timing/<id>.json` if the pipeline didn't.

Every hit keyed to that word moves automatically.

### Change a lyric's text (a misheard or misspelled word)
1. Edit the line in `src/videos/<id>/score.ts`.
2. Keep the word count unless you're also re-aligning.
3. If the sung spelling differs from the display spelling (e.g. Suno is given "led" so it sings the metal, but the screen should show "lead"), keep the display spelling in the score.

### Change where or how the lyrics sit in a shot
Each section's `lyrics(ctx, t)` returns a look: `place`, `x`, `align`, `theme` (night / paper / red / blue), `font`, `scale`, `mode: 'quiet'`. Lines take the look of the section that owns them, so a pickup into the next section already wears that section's look.

### Lyric words sit off their plate, slip, scroll or card
Don't nudge them: every ground is centred on its words by the kit (docs/09-lyrics.md, "The ground"). Find out what's off and where:
```bash
npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:5178 --video <id>
```
It lists each film's worst offset and least clearance, with the line and time. A new ground (a new theme's panel) records itself for the check with `fitGround(...)` (src/cinema/kit/lyricfit.ts): its edge, the edge ink must stay inside, and the box the words are centred in.

### Change colour, light or camera for a shot
Use the named constants at the top of the section file. The grade is set per shot in `update()` (`cin.grade.*`), and the camera in `cin.shot(...)`.

### A fast move looks smeared or doubled
Shorten the shutter for that shot with the section's `shutter` option (0.15–0.3 for page turns, drops and whips). Raise `samples` only if needed.

### Text runs off a card, plate or sign
Lay it out with `src/cinema/kit/fit.ts`: `fitText(c, text, box, { id, family, weight, maxSize, padding, … })`, then `drawFitted`. The kit wraps and shrinks the text to the box, inside its padding, and reports anything that still can't fit. Then check the whole film:
```bash
npx tsx render/qa-fit.ts --video <id>
```
It steps through the film with a text audit switched on (`?qafit=1`), lists every overflow with the time it first appears, and exits 1 if there are any. Run it with `--w 1080 --h 1920` too.

Caps set in the middle of their box (`upper: true`, the default `valign`) sit centred on their cap band, the face's own cap height down to the baseline; mixed case keeps its em block (its descenders need the room). Check how fitted text sits in its boxes across a film: `npx tsx tools/mvqa/textfit.mts --base <dev server> --fitted --video <id>`.

## Re-render one moment (both aspects)

The dev server runs at http://127.0.0.1:5178 (`npm run dev`).

```bash
npx tsx render/frames.ts --video easy-3d --at 31.42,31.6 --out /tmp/check
```
```bash
npx tsx render/frames.ts --video easy-3d --at 31.42,31.6 --w 1080 --h 1920 --out /tmp/check-p
```

- Add `--sheet` for a contact sheet.
- `frames.ts` deletes its target PNGs first, retries six times if a hot reload interrupts it, and exits non-zero if it fails. A stale image can never pass for a new one.

## Prove an edit changed only what you meant (pixel check)

Use this for refactors and "invisible" fixes.

1. Render the same timestamps before and after the change, **in the same order and batches**.
2. Compare each pair: `magick compare -metric AE before.png after.png null:` (pixel count). Add `-metric PSNR` for the dB figure.
3. Judge it against the noise floor. The renderer is *nearly* deterministic: rendering the same code twice is usually bit-identical, but GPU noise makes a few shots differ by a few levels in up to a few hundred pixels:
   - the falling glass and the planet in No. 01
   - the bridge barley in No. 01
   - some lottery frames in No. 01
   Measure the floor by rendering the unchanged code twice.
4. A real text change shows up as 50+ levels at glyph edges.

The copy.ts refactors of both films were verified this way. The scripts and tables are described in each EDIT.md.

## Re-release after an edit

Releases are versioned, so the live film never breaks mid-update.

**The current release command (since 2026-10-30; use this, the manual recipe below is what it automates).** From the repo root, with the films by number:

```bash
ONLY="NN" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &
```

It renders 1920x1080 and 1080x1920 (`--crf 20 --maxrate 16M`) from that commit in its own worktree (`out/wt-release2`, :5292), checks every render, packages HLS into the next `out/films-site/<slug>/rN`, makes the 720p fallbacks, deploys the films site with wrangler (never `--force`; first move superseded revs to `out/films-archive`, the 20,000-file cap), then commits the catalog and deploys the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. The Japanese/Chinese read-along cuts and lyric looks follow it (docs/13-handoff.md › How to continue, steps 3-4). One render by hand: `npx tsx render/render.ts --video <id> --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/<slug>.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

1. **Final render from an isolated worktree** at the committed HEAD, so no half-finished edit leaks in:
   ```bash
   git worktree add --detach out/wt HEAD
   ```
   ```bash
   ln -s "$PWD/node_modules" out/wt/node_modules
   ```
   Films that use real 3D models (docs/models.md) also need the gitignored models folder:
   ```bash
   ln -s "$PWD/assets/models" out/wt/assets/models
   ```
   ```bash
   cd out/wt && npx vite build --outDir ../dist-rc --emptyOutDir
   ```
   ```bash
   npx vite preview --outDir ../dist-rc --port 5180 --strictPort --host 127.0.0.1
   ```
   Then, from `out/wt` in another shell, render both aspects. This is the 16:9 command; repeat with `--w 1080 --h 1920` and a `_1080x1920` output name:
   ```bash
   npx tsx render/render.ts --video <id> --workers 2 --w 1920 --h 1080 --base http://127.0.0.1:5180 --crf 20 --maxrate 16M --audio public/audio/<song>.m4a --out ../<id>_final_1920x1080.mp4
   ```
2. **Phone cuts** (under 30 MB, for sending):
   ```bash
   bash render/phone.sh out/<id>_final_1920x1080.mp4 <highlight_start> 45
   ```
   Repeat for the 1080x1920 render.
3. **HLS:** package into a NEW version folder, never overwrite a live one:
   ```bash
   bash render/hls.sh <landscape.mp4> <portrait.mp4> out/films-site/<slug>/r<N+1>
   ```
4. **Fallback MP4s** (720p, about 39 MB, two-pass 1250k) go in `public/films/<slug>-720p.mp4` and `<slug>-720x1280.mp4`.
   ```bash
   ffmpeg -y -i out/<id>_final_1920x1080.mp4 -vf "scale=1280:720" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -pass 1 -an -f mp4 /dev/null
   ```
   ```bash
   ffmpeg -y -i out/<id>_final_1920x1080.mp4 -vf "scale=1280:720" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -maxrate 2500k -bufsize 5000k -pass 2 -c:a aac -b:a 128k -movflags +faststart public/films/<slug>-720p.mp4
   ```
   Repeat with the 1080x1920 render, `scale=720:1280` and `<slug>-720x1280.mp4`. In zsh scripts, write `${w}:${h}`, never `$h:flags`: zsh reads `:f` as a modifier. The files are gitignored and ship in the Vercel build.
5. **Deploy the films:**
   ```bash
   npx wrangler pages deploy out/films-site --project-name iabied-films --branch main
   ```
   `out/films-site` must still contain every live release folder. Never pass `--force`.
   The project holds at most 20,000 files: check `find out/films-site/ -type f | wc -l` plus the new folder's count first, and archive superseded folders if needed (docs/13-handoff.md › "Before any release").
6. **Point the catalog at the new folder** (`src/content/catalog.ts`, the song's `film` URLs). Commit, then deploy the site:
   ```bash
   bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes
   ```
7. **Verify** that the master playlists return 200 and that the live site plays the new version. Then remove the worktree.

## Publish a film from this Mac

For the Mac in `~/Documents/iabied-musical` since 2026-12-21. It has no `out/films-site`, so the live projects (`iabied-films`, `iabied-films-ja`, `iabied-films-zh-hans`, `iabied-clean`) are **never deployed from here**: a deploy replaces the whole project, and the films that aren't in the folder would be gone. A song released from here gets **a project of its own**, `iabied-<song>`, with all three languages in it: `<song>/<rev>`, `ja/<song>/<rev>` and `zh-hans/<song>/<rev>`, built in `out/pages/iabied-<song>/`. A deploy then never needs another song's files on this small disk and can't take another film down. To add to a project later, first put back every revision the site still uses (download it from the live address if the folder is gone).

**A song played by our own company** (docs/numbers.md), all of it:

1. **Serve the commit you release**, with this checkout's frames:
   ```bash
   git -C out/wt checkout --detach <sha> && (cd out/wt && npx vite build --outDir ../dist-rc --emptyOutDir)
   ```
   and `vite preview --outDir ../dist-rc --port 5180 --strictPort --host 127.0.0.1` from `out/wt`, with `PLATES_DIR` set to this checkout's `out/plates`. Japanese and Chinese films need the lettering too: `curl -sI http://127.0.0.1:5180/.cache/i18n-fonts/NotoSansJP-VF.ttf` must show about 9.6 MB. If it doesn't, copy the main checkout's `public/.cache/i18n-fonts` into `out/dist-rc/.cache/` (a page without it stops with "faces for ja are missing").
2. **Make it:** `bash render/staged.sh <song>`, then the same with `ja` and `zh-Hans`: frames, films, checks, stream, 720p files. It skips what is done, so run it again after a stop. The frames take the graphics card; they go ahead of the June and Felix films (`tools/dev/go-first.sh`), which wait and carry on by themselves.
3. **Watch the film** before it goes out, 16:9 and 9:16, with the read-along.
   - **Its tile, poster and share card**, from the same frames: `CARD_AT=<s> bash tools/site/tile.sh <song> <in> <length> <still at>`, list the song in `PREVIEWS_MOVED` (`src/site/home/media.ts`), then `npx tsx scripts/og-cards.ts --only <song> --posters out/site/cards`. Frame the card in `FRAME` there so the title clears the face. Look at both.
4. **Deploy the stream** (never `--force`; at most 20,000 files a project):
   ```bash
   npx wrangler pages project create iabied-<song> --production-branch main   # once
   npx wrangler pages deploy out/pages/iabied-<song> --project-name iabied-<song> --branch main
   ```
5. **Point the site at it:** `python3 tools/site/point.py <song> en=r20 ja=r8 zh-Hans=r8 tile=r1` (only what is live already; it checks) changes the song's `film` URLs in `src/content/catalog.ts` (English), `revs` and `moved` in `src/i18n/film-revs.json` (`moved`: `https://iabied-<song>.pages.dev/ja` and `…/zh-hans`). Commit and push.
6. **Deploy the site** from the clean worktree `out/wtsite`, which is linked to the Vercel project `iabied-musical` (it serves everyonewilldie.com; the project called `everyonewilldie` is something else). Check out the commit there, copy the new 720p files from this checkout's `public/films/` into its own (all 38 must be there), then
   ```bash
   bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes --scope intenexs-projects
   ```
   To link it again: `npx vercel link --project iabied-musical --scope intenexs-projects --yes`.
7. **Check it live:** both master playlists answer 200 and the song plays on the site in all three languages (`npx tsx tools/site/songpage.mts <site> <song> <out> [ja|zh-Hans]`). Then delete the song's `out/masters/*.mp4` and `out/plates/<song>`; they can be made again, and the disk is small.

**A film in which only some seconds change** (a cutout or one restaged shot, and no master on this Mac):

```bash
python3 tools/mvqa/livepatch.py ice-cream en 59.1667-63.1334      # song, language, the new shots in seconds, cut to cut
```

It downloads the live stream, renders those seconds from the page served in step 1, checks that the frame before and after each range is the live film's, lays the new seconds in, and packs the result so that every 4 s piece that didn't change stays byte for byte the live one. Its output goes where step 4 deploys from; then steps 3 to 7 as above.

**A song that already has its own project:** before step 4 run `python3 tools/mvqa/keeplive.py <song>`. A deploy is the whole folder, so it puts the versions that are live now beside the new ones; without them the film stops on the site until step 6. At the release after that, delete the older version from `out/pages/iabied-<song>` first.

**Compare a site build with what is live** before the first deploy from a new machine: `npx vercel api "/v6/deployments/<id>/files"` lists the live files. Only code in `assets/` may differ (done on 2026-12-22: nothing else was missing).

## Builders: how to keep a new video editable from day one

- Create `copy.ts` before the first shot, and never type a visible string into a section file.
- Resolve every hit through the lyric-text helpers. Name every lead, lag and fallback.
- Keep one section, or one clearly named shot group, per file, with a header comment listing shots and lyric lines.
- Write `EDIT.md` as you go: add a shot-table row for every shot you build. The director rejects a section whose words aren't in `copy.ts` or whose shots aren't in the table.
