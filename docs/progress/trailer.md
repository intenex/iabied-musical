# The trailer and the homepage (2026-10-28; r8 live 2026-11-04)

The user's ask (2026-10-28): "make the absolute best banger trailer that maximally teases and compels people to watch the musical", and then make the homepage "as absolutely visually stunning and creative as possible". Constraints:

- Avoid June, Felix and character animation, since those may be replaced with generated video later.
- Focus on the songs.
- Music from the songs, the films, newly generated music, and ElevenLabs are all allowed.

This replaces an earlier silent homepage preview (`public/landing/musical-*`, `src/site/MainLanding.tsx`, `MusicalInvitation.tsx`). Those files are still in the repo, but the homepage no longer uses them.

## RESUME HERE (2026-12-11, trailer r12 is live)

**r12 is live: trailer, hero loop and all 19 tiles, in en, ja and zh-Hans** (released 06:01 UTC as `4eea75bf6`, the site deployed from it at 06:04; r11 stays on the films site as the rollback: `TRAILER_REV = 'r11'`, `HERO_REV = 'r11'` in `src/site/home/media.ts` plus a site deploy; r10 is archived). It is cut from the films as released at `027057c7f` (sweep 10 rounds 6 and 7) with `tools/trailer/queue16-trailer.sh` (queue14's script with REV r12, r11 as baseline) under `tools/trailer/queue16-after.sh`, which waited for the release queue, built with `RELEASE=0`, read the FAIL lines, released, and refreshed the review kit. Logs: `out/queue/queue16-trailer.log`, `out/queue/queue16-after.log`.

- **The first try failed 12 passes** (`AttributeError: module 'build' has no attribute 'DROP'`): `build2.py`'s voice-isolation cache key named the Dropbox root. Fixed in `027057c7f`; the 29 cached voice clips were hard-linked to their new keys so nothing was re-isolated.
- **Checks:** hero, no new hard cuts in either aspect (one window moved: `core` in 179.9 to 180.0, off a cut at film time 179.93); tiles 19 new; inside-shot cuts en 25/29, ja 24/28, zh-Hans 24/28 (16:9/9:16), none new against r11 but the one below; audio peak -1.01 dBFS and 1 click flag, both the same as r11; playback through hls.js passed. The frozen-frame scan re-rendered 11 ja and 13 zh-Hans plates twice and kept them (the films' own holds). The release script's line "the live bundle didn't show r12" is a false alarm: it reads the main bundle, and the revs live in the lazy `media-*.js` chunk, which says r12 twice and r11 nowhere (checked by hand).
- **Known, left as is:** the English 9:16 master (`out/trailer/trailer12-1080x1920.mp4`) has 4,497 frames where the others have 4,499: the frames at 138.700 and 138.733 s, the last two of `n-call` (the Earth at night) before the title card, are missing, so the frame at 138.667 holds for 0.1 s. The QA reported it as "a cut 0.07 s into n-end". The shot file and its plate are whole (240 frames, no gaps), so the frames were lost when the master was assembled. Not visible (the shot drifts by 0.1 luma a frame). A rebuild of that one master from the kept shots would fix it; check `ffprobe -show_entries packet=pts_time` for gaps over 0.034 s after any build.
- **Kept for the next build:** r12's plates and shots (`out/trailer/plates`, `out/trailer/shots`, 35 GB) and its masters; the release removed r11's (43 GB).

## Earlier (2026-11-21, trailer r10; r11 followed on 2026-11-27 UTC as `12f4c7772`)

**r10 is rendering, not released.** (2026-11-22 04:21 UTC: restarted after a kernel panic stopped it at about 21:40 UTC; en and ja were already built and were skipped, zh resumed.) Sweep 10 round 3 released all 19 English films from main 2ac317639 with a new look, so the trailer, hero and tiles (r9, cut from sweep 8's films) lag them. `out/queue/queue14-trailer.sh` (tracked copy `tools/trailer/queue14-trailer.sh`: queue13 with REV r10, r9 as baseline and rollback, 2 render pages, the site via siteflush while `out/queue/site-defer` exists) was started at 14:57 UTC from bc0d996de with `RELEASE=0`: plates, windows, frozen-frame scans and masters in en/ja/zh-Hans, the hero, the 19 tiles, the automatic QA, then packages into `out/wt-trailer10/out/trailer/site/r10` (= `out/trailer/site/r10`), and it stops there. r9 took about 11 h for the same steps. Log `out/queue/queue14-trailer.log`; pid in `out/locks/queue14-trailer/pid`. Nothing about r10 is live.

Next, in order:
1. Wait for `RELEASE=0: stopped after packaging` in the log (a STOP line means the watchdog retries; after 12 passes, read the step's log under `out/queue/queue14-trailer/`). Check the FAIL lines: a hero FAIL keeps the hero at r9 (the r9 fix was `tools/trailer/hero-r9.sh`), a tile FAIL keeps r9's tile.
2. Look before releasing: full-size frames of every shot of `out/trailer/trailer10-1920x1080.mp4` and `-1080x1920.mp4` next to `trailer9-*` (calm, no strobing, lyrics and titles legible, the end card says EVERYONEWILLDIE.COM), and the QA in `out/queue/queue14-trailer/qa/`.
3. Release (films site deploy under the deploy lock with the file-cap check, the commit and push, the site): `bash out/mv7dir/detach.sh out/queue/queue14-trailer.out bash out/queue/queue14-trailer.sh` (finished steps are skipped). While `out/queue/site-defer` exists it pushes and waits for `tools/mvqa/siteflush.sh` to deploy; it rewrites the q13 block below as the new live record.
4. Rollback after it: `TRAILER_REV = 'r9'`, `HERO_REV = 'r9'` in `src/site/home/media.ts` and a site deploy (r9 stays on the films site).

<!-- q13 -->
**Live: trailer r12 and hero r12, since 2026-12-11 06:01 UTC** (queue16, from 027057c7f; log `out/queue/queue16-trailer.log`, findings `out/queue/queue16-trailer/qa/`). Rollback: `TRAILER_REV = 'r11'`, `HERO_REV = 'r11'` in `src/site/home/media.ts` and a site deploy. Windows moved by `tools/trailer/windows.py`: edit e-log1 landscape 110.26 -> 110.16666666666667; edit e-log1 landscape 110.16666666666667 -> 110.3; edit e-log1 landscape 110.3 -> 110.16666666666667; hero core 179.9 -> 180.0. Phone cuts: `out/trailer/site/r12/trailer-1280x720.mp4` and `-720x1280.mp4`, the same under `ja/` and `zh-Hans/`.
<!-- /q13 -->

**The next trailer build (r12, after the next release queue) must make the sable-mini tile.** r11 kept r10's: its window (76.8 s, 3.4 s, rendered 4.0 s with the 0.6 s loop fade) ran past the shot cut at 80.367 s, so `flash.py` saw a cut (`out/queue/queue15-after.log`). `tools/trailer/previews.json` now picks 70.5 s for 3.8 s (70.5-74.9 rendered): the "I'm here for you" windows, inside the shot 70.167-76.133 s, no cut in the en, ja and zh-Hans masters (2026-12-09).

- **Live:** trailer **r8** and hero **r8**, both since 2026-11-04 20:25 UTC (queue11, site a8c5ea6f0).
  - The trailer runs 2:30 in English, Japanese and Chinese, cut from the films as released at 9b67c96d (sweep 7), from films site `trailer/r8`. Its edit is unchanged (`tools/trailer/edit5.json`); only the film plates were re-rendered.
  - The hero is the 82.5 s loop at 1080p from the same films, served from `trailer/r8`.
  - In `src/site/home/media.ts`: `TRAILER_REV = 'r8'`, `TRAILER_LENGTH = '2:30'`, `HERO_REV = 'r8'`, `TRAILER_LANGS = ['ja', 'zh-Hans']`. `index.html`'s og:image points at r8.
  - **Rollback:** `TRAILER_REV = 'r7'`, `HERO_REV = 'r6'`, then a site deploy. The films site keeps `trailer/r6`, `r7` and `r8`.
  - The programme tiles live in `trailer/r8/previews`. 9 were re-cut by queue11. The other 10 crossed a shot cut that moved in the new films, so queue11 kept r7's; queue12 (`out/queue/queue12.sh`) re-cut all 10 at new windows (7e3bce6c4, `tools/trailer/previews.json`), each inside one shot of the live clean master, live since 20:36 UTC (all 40 files byte-checked against the live site). So all 19 tiles are r8 cuts.
  - **Checking live files:** Cloudflare Pages answers a HEAD over HTTP/2 with no `content-length`, so a size check by HEAD never matches (queue12's looped until it was stopped). Compare a GET's md5 instead: `curl -s URL | md5 -q`.
- **QA note:** queue11's QA flagged "n-end+0.07" in the English landscape cut. It is the fade-up from the one black frame after the title card (the same in ja/zh and in r7), not a sliver, so it was accepted (`out/queue/queue11/qa.ok`).
- **Nothing is pending.** The last build is `out/queue/queue11.sh` (plates → masters → QA → packages → films deploy → site), and the release masters are `out/trailer/trailer8*-{1920x1080,1080x1920}.mp4`. The r8 shot caches stay in `out/trailer/shots` so a caption fix rebuilds in minutes. r7's plates, masters and old caption layers were deleted after r8 went live.
- **A film's later fixes don't reach the trailer** until it's rebuilt and packaged as a new rev (tools/trailer/README.md). Rebuild only if a shot it uses got a visible fix; queue11's stale scan finds them.
- **Open, only if the user asks:**
  - 30 s and 15 s cuts for social (a new edit file reusing the shots);
  - the final 4K pass, on the user's word only. Branch `bloom-4k` (c5002447) merges for it, then every 4K plate is re-rendered (the old 4K hero plates were stale and are deleted); the hero takes about 2.5–3 h at 4K.
- **To ship a new rev,** follow "To release a new version" below, or copy queue11.sh with a new REV.

## State at r1 (2026-10-28; history: the RESUME HERE above is current)

- **RELEASED 2026-10-28 (the user's go).** Films site deploy `16c615f7` added `trailer/r1` (241 files; the site now holds 16,701). The site was deployed from 86aafce6 via `render/show-release.sh site`: the first try failed with `fetch failed`, and a retry of the prebuilt upload from `out/wtsite` went through. Verified live: the homepage loop, the 19 tiles, `og:image`, and trailer playback with sound over HLS. Logs: `out/release/trailer-r1/`.

- **Trailer r1 is built**: `tools/trailer/` (edit map: [tools/trailer/README.md](../../tools/trailer/README.md)).
  - A 1:58 cut in 16:9 and 9:16, cut from the 19 released films (b474a583 masters).
  - No characters, read-along lyrics in sync, code-drawn cards, and an ElevenLabs sound kit.
  - The mix is -14 LUFS integrated, with true peak at -1 dBTP or below.
  - Masters: `out/trailer/trailer-1920x1080.mp4` and `trailer-1080x1920.mp4`. Phone copies were sent to the user: `IABIED-trailer-r1-720p.mp4` and `-9x16.mp4`.
- **The new homepage**: `src/site/home/` (`Home.tsx`, `TrailerDialog.tsx`, `programme.ts` for every word it shows, `media.ts`, `home.css`), routed from `App.tsx` for `#/`. The page runs as one night at the theatre:
  - It opens in the dark on the silent trailer loop, and the title lands word by word as it does in the trailer.
  - "Play the trailer" opens a full-screen HLS player that ends on a curtain call.
  - Below come the premise, "What you'll understand by dawn" (the argument in six steps, each linked to its songs) and "Tonight's programme" (19 live film tiles by act).
  - The finale is "Where there's life, there's hope", with the sky warming from midnight to dawn as you scroll.
- **Media** are packaged in `out/trailer/site/r1/` by `tools/trailer/package.sh`. They're served in production from `https://iabied-films.pages.dev/trailer/r1/`.

## To release a new version

Deploys need no review (the user, 2026-10-29: rollback is the net).
1. Package it: `bash tools/trailer/package_trailer.sh <name> <rev>`, plus `… <rev> ja` and `… <rev> zh-Hans` (tools/trailer/README.md).
2. Copy it into `out/films-site/trailer/<rev>`. Check that `find out/films-site/ -type f | wc -l` stays under 20,000; if not, archive superseded folders (docs/13-handoff.md, the file caps).
3. Deploy the films site: `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main`. Never use `--force`, and never deploy while a release's own films deploy runs.
4. Check that `https://iabied-films.pages.dev/trailer/<rev>/landscape/master.m3u8` returns 200.
5. Set `TRAILER_REV`, `TRAILER_LENGTH` and `HERO_REV` in `src/site/home/media.ts`, and the og:image in `index.html` and `scripts/og-cards.ts`. Commit and push.
6. Deploy the site with `bash render/show-release.sh site`, then check the live bundle.

## Next, if the user wants more

- Notes on the cut:
  - Each hook is one shot in `edit.json`.
  - The audio checks are `audit.py` and `listen.py`.
- A 30 s and a 15 s cut for social. Make them from the same edit file: a new `edit-30.json` reusing the shots.
- The hero loop is `loop.json`.


## Round 2 (2026-10-28, the user's notes on r1)

The user loved the homepage and asked for six things, in this order:

1. **The trailer is too choppy and the music jumps.** Make it cohesive, tell one story, and render new content as needed.
2. **The hero loop** should be more stunning, less repetitive and more cohesive.
3. **Upscale the background videos to each visitor's bandwidth and screen.**
4. **Load:** would the site survive huge traffic, and how do we make it?
5. **Japanese and Simplified Chinese lyrics**, swappable and extensible to any language.
6. **The rest of the site** rebuilt to the homepage's level: "review everything with a very critical eye … you can basically redo literally everything".

Pause at about 98% of each 5-hour window and resume at the reset.

### Done so far

- `src/cinema/song.ts`: `?lyrics=0` on the studio page renders a clean plate with no read-along lyrics. It's frame-exact with the release, minus the lyric.
  - Render speed is about 11 fps at 1080p with `spp=3`, so a whole film takes about 11 minutes.
  - This unlocks lyric-free footage, 4K hero loops, and live lyrics in other languages.
- **Trailer r2 design (`tools/trailer/edit2.json`, built by `build2.py`):**
  - The music is one continuous spine from the title song No. 01, joined only on bar lines. Narration comes from other songs' vocal stems (spoken lines only, so no key clashes), and the spine ducks under it.
  - The picture is laid shot by shot on the spine's bar grid, from lyric-free plates.
  - Captions are the trailer's own word-timed karaoke, drawn by the `captions` kind in cards.html.
  - Story (2:37):
    - cold open (the No. 01 intro)
    - race (v1 instrumental under the No. 17 ladder narration and No. 10's "Two hundred thousand computer chips")
    - thesis (pre1 and ch1 sung, cut on "…I can tell you all" before the title line)
    - a silent bar
    - evidence (v2 and pre2 instrumental under No. 16's crooner, No. 05's real 2025 sabotage story and No. 04's "We should continue")
    - deep time (the bridge choir, then "Humanity was on the brink…", then No. 08's "This time, the ship is a mind")
    - climax (the whispers, then ch3, the title board and "But nobody's built it yet / We can still decide")
    - outro (the stop, "And I thought you should know", the title card, then the end card under "Where there's life… there's hope")
  - The mix is checked with `audit.py` and with `listen.py`, which now describes the music spine and narration to the reviewer instead of the shot list.
- **Hero v2**: `tools/trailer/hero.py` + `hero.json`.
  - 15 lyric-free shots telling one story, from the theatre's marquee lights to the gold "IF" at dawn.
  - True slow motion: speed < 1 renders extra frames.
  - Rendered at 3840x2160 (1440x2560 for tall screens), joined by 0.7 s dissolves into a seamless loop, packaged as video-only HLS (2160/1440/1080/720/480).
- **Tiles**: `previews.py` now renders lyric-free plates and writes a 1280x720 cut and a 640x360 `-sm` cut.
- **Homepage code (uncommitted until the r2 media exist):**
  - `media.ts` gains `hero`, `preview(id, large)`, `lowBandwidth()` and `bandwidthGuess()`.
  - `Home.tsx`'s `HeroLoop` plays HLS: natively on Safari, through hls.js elsewhere (capLevelToPlayerSize, an ABR estimate seeded from navigator.connection, a 120 s back buffer for a seamless loop), with the r1 MP4 loop as fallback.
  - Tiles pick the large cut by tile pixel width × DPR.
  - TODO before shipping:
    - Add an `error` handler on the hero video for Safari's native HLS so it falls back to the MP4.
    - Set `TRAILER_REV = 'r2'`.

### Next steps

1. Review the r2 landscape draft (`out/trailer/t2-1920x1080-draft.mp4`). Fix the picture and mix, render the masters (`build2.py --name trailer2`), make phone cuts and send them to the user.
2. Run `hero.py` (4K plates, about 15–20 min), then `previews.py`. Package the trailer HLS into `out/trailer/site/r2/` (`render/hls.sh`, the fallbacks and posters as in `package.sh`).
3. Load-proofing:
   - Move the heavy media off Vercel: `public/films` (1.4 GB fallbacks), `public/audio` (140 MB) and `public/landing` (44 MB, unused) go to Cloudflare (R2 or a second Pages project), or are dropped.
   - Rate-limit `/api/talk`, which has no limit at all; `/api/observatory` only has per-instance caps. Use the Vercel WAF or an in-code budget.
   - Check cache headers.
4. Multilingual lyrics:
   - `drawLyrics` (src/cinema/kit/lyrics.ts) needs only `cin.hud`/`cin.glow` 2D contexts, `W`/`H`/`portrait` and `clock.lines`, so the site can draw lyrics live over lyric-free films.
   - Plan:
     - Export each film's per-line LyricLook with a probe run (`?looks=1`).
     - Add `lyrics/<lang>/<song>.json` (line index → translated text, with phrase spaces for the karaoke sweep).
     - Add CJK fallback fonts to the lyric font stacks. Ask the user before downloading fonts; Google Fonts at runtime needs no download.
     - Render all 38 films lyric-free (about 7 h).
     - Host them in a second Cloudflare Pages project: the films site is near its 20k-file cap.
     - Add a language switch to the player.
5. Rebuild the rest of the site (Show, Theater, Doubt, Map, Act, Explore/Research).
   - Codex is still pushing explore/observatory work to main: tell the user, and coordinate before touching its files.

### State at 2026-10-28 ~22:45 JST

- **Trailer r2 is built:**
  - `out/trailer/trailer2-1920x1080.mp4`, 2:37. The phone copy `IABIED-trailer-r2-720p.mp4` was sent to the user.
  - The portrait master is rendering: `build2.py --name trailer2`, log `out/trailer/trailer2-build.log`.
  - Plates are rendered in batches by `tools/trailer/plates.ts`; each film loads once.
- **Load:**
  - `/api/talk` is now limited: 12 calls per IP per 10 minutes, 8 streams and 400 calls an hour per instance, size caps, only known song ids in the prompt, and `TALK_DISABLED=1` as a kill switch.
  - Hashed assets and fonts are cached as immutable (`scripts/build-vercel.sh`).
  - A homepage visit costs Vercel about 215 KB. Media are on Cloudflare (no bandwidth fees).
  - The remaining risk is Vercel's Hobby limits (100 GB a month, about 400k visits), past which the project is paused. The options for the user: Vercel Pro, or the static shell on Cloudflare Pages with only the APIs on Vercel.
- **Next:**
  1. Portrait master, then a phone copy.
  2. `hero.py` (4K), then `previews.py`.
  3. Package r2: trailer HLS via `render/hls.sh trailer2-1920x1080.mp4 trailer2-1080x1920.mp4 out/trailer/site/r2`, plus fallbacks, posters and the OG image as in `package.sh`.
  4. Test locally with `VITE_TRAILER_BASE=http://127.0.0.1:8790/r2`.
  5. Ask the user before deploying.
  6. Then the multilingual lyrics, then the rest of the site.

### r3 (the user, after r2: "way better… still too many unnatural cuts between the music of easy call and the other bits… not AAA… keep grinding until it's flawless")

- **Music:** a composed score (`tools/trailer/score.py`, ElevenLabs `music_v2_5` chunk plan) carries the story.
  - It runs 96 s in six sections (cold open, race, machine, evidence, revelation, build) in D minor at 120 BPM, with room left for narration.
  - Variant C was picked by analysis (`score_check.py`: D minor, cleanest dynamic arc) and by the audio model ("most professional… stops dead on the last beat").
  - Kept files: `out/trailer/score/{a,b,c}.mp3` and their plans.
- **Then the title song itself,** from its whispered break (173.45) to the end: the real final chorus, the title line, "nobody's built it yet / we can still decide", the stop and "Where there's life… there's hope".
  - That's one music join, at the score's dead stop, masked by a reverse swell and an impact.
- **Narration:** in the score's open spaces with light ducking (-3 dB) and a shared small room (`voVerb`).
- **Edit:** `tools/trailer/edit3.json`, built by `build2.py --edit tools/trailer/edit3.json --name t3|trailer3`. The builder now takes `songs.<key>.file` (a Score with a beat grid from `bpm` and `offset`).
- **Running:** the r3 landscape draft (`out/trailer/t3-build.log`), and `package2.sh` for r2 (hero 4K, then previews).
- **Next:** review the r3 draft; make masters for both aspects; phone copies to the user; repackage into site/r3 (set `hero.json` rev to r3 or keep r2 for the hero); test locally; ask before deploying.

### Parallel work (2026-10-28 ~23:40 JST)

- **Agent i18n-lyrics** (its own worktree and branch): the looks export, ja + zh-Hans translations for all 19 songs, the live lyric overlay over lyric-free films with a language switch, two test films rendered clean, and `docs/progress/i18n.md`. Merge its branch after review.
- **Agent site-kit** (its own worktree and branch): the shared design kit from the homepage, the header and phone menu, favicon and titles, and the Show's lobby. Its notes are in `docs/progress/site-rebuild.md`.
- **docs/site-review.md** (committed): the critique and the rebuild plan.
  - Next packages after these two: the song page as a "programme note" (after the i18n merge, since both touch the player), "The Argument" (Doubt and Map merged), "What Now" (Act), the Songs index, and hardening.
  - Open decision for the user: Explore/Observatory. Codex is still committing there. Pause it and hand it over, brief it with the shared kit, or only link to it.
- **Running:** `build2.py --edit tools/trailer/edit3.json --name trailer3` (log `out/trailer/trailer3-build.log`) and `package2.sh` (r2 hero 4K and previews). When both finish:
  1. Make the r3 phone copies and send them.
  2. Package the trailer3 masters into the site media rev: `package2.sh` uses `trailer2-*`, so point it at `trailer3-*` and bump the rev to r3.
  3. Test locally, then ask the user before deploying.

### State 2026-10-29 00:05 JST

- **Trailer r3 masters are done:** `out/trailer/trailer3-1920x1080.mp4` and `trailer3-1080x1920.mp4`. The r3 720p phone copy was sent to the user. The 9:16 phone copy is still to make (two-pass, about 28 MB, as before).
- **Hero 4K:** the first run hung on plate 14 (pc 179.5 at 4K). It was restarted with `hero.py` (log `out/trailer/hero.log`), with 11 of 15 plates cached.
  - `previews.py` hasn't run yet.
  - If pc 179.5 hangs again at 4K, swap that shot or render it at 2560x1440 and upscale.
- **Do not deploy main yet.** Main's `media.ts`/`Home.tsx` (committed) ask for `-sm` previews and hero files at TRAILER_REV r1, which doesn't have them, so tiles would lose their posters.
  - The fix ships with the media release: package into `out/trailer/site/r3`, which needs trailer3 HLS + fallbacks + posters + og, the hero, `loop-1280x720.mp4` / `loop-720x1280.mp4`, and the previews.
  - Then set `TRAILER_REV = 'r3'` (media.ts has an uncommitted loop-path change too).
  - Copy to `out/films-site/trailer/r3`, deploy the films site, deploy the site, all after the user's go.
- **Branch `site-kit`** (worktree `out/wt-site-kit`) is ready to merge: the design kit, the header and menu, the Show lobby and a Songs page. Expect small conflicts in Home.tsx/home.css (the hero film and tile moved into the kit). Notes in `docs/progress/site-rebuild.md`.
- **Branch from agent i18n-lyrics:** still running.

### 2026-10-29 ~00:50 JST: the next steps then

1. **Hero:** `hero.py` is running (log `out/trailer/hero.log`).
   - The 4K landscape plates are all cached. The finale's two shots (life 241.7 and 244.8) hang at 4K, so they were rendered at 2560x1440 and upscaled into the 4K plate names.
   - Then come the 9:16 plates at 1440x2560, the loops, and HLS into `out/trailer/site/r2/hero/` plus `out/trailer/site/r2/loop-1280x720.mp4` / `loop-720x1280.mp4`.
2. **Tiles:** `~/.venvs/iabied-align/bin/python -u tools/trailer/previews.py` writes into `out/trailer/site/r2/previews/` (hero.json rev r2).
3. **Assemble the r3 media folder:**
   - Move `site/r2/hero`, `site/r2/loop-*.mp4` and `site/r2/previews` into `site/r3/`.
   - Package trailer3 into `site/r3/`: run `render/hls.sh out/trailer/trailer3-1920x1080.mp4 out/trailer/trailer3-1080x1920.mp4 out/trailer/site/r3`, then the fallbacks, posters and og image as in `package2.sh` (with `trailer3-*` and `trailer3-timeline.json`).
   - Delete `site/r2`; r2 was never released.
   - Check nothing is over 24 MB.
4. **Flip the site to r3:** set `TRAILER_REV = 'r3'` in `src/site/home/media.ts` and the og:image path in `index.html`.
   - Test locally with the `trailer-media` server (8790, serves `out/trailer/site`) and Vite with `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3`.
   - Check: the hero streams HLS (look at the video's currentSrc and level), the tiles have posters, the trailer plays with sound, phone and desktop.
5. **Release (the user's go needed):**
   - `cp -R out/trailer/site/r3 out/films-site/trailer/`
   - `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main` (count files under 20k)
   - `bash render/show-release.sh site`; if it fails with "fetch failed", retry `npx vercel deploy --prebuilt --prod --yes` in `out/wtsite`.
   - Verify live.
6. **Agents:** i18n-lyrics is still running (its branch: merge after review). site-kit is merged (b7e4c1a6).
   - Next site packages are in `docs/site-review.md`: song page (after i18n), The Argument, What Now, Songs filter, hardening.
   - Ask the user about Explore/Observatory (Codex).

### 2026-10-29 ~01:45 JST
- **r3 media folder** (`out/trailer/site/r3`): trailer3 HLS + fallbacks (22 MB each) + posters + og are done.
  - A background step moves the hero (4K/1440x2560 HLS, 53 s loop), the `loop-*.mp4` fallbacks and the previews from `site/r2` into `site/r3` when `previews.py` finishes (`out/trailer/previews.log` ends with "moved").
  - Delete the rest of `site/r2` (never released).
- **Branch `i18n-lyrics`** (agent done; worktree `out/wt-i18n`) is ready to merge.
  - ja + zh-Hans for all 19 songs, the looks export, the live overlay with a language switch, and two clean films (03, 18) in `out/i18n/`.
  - Release steps in `docs/progress/i18n.md`. The user's go is needed: a new Cloudflare Pages project for the clean films, and 17 more clean renders (4–9 h).
- **Waiting on the user:**
  - Go for the r3 release (films + site).
  - The Observatory decision.
  - Go for the i18n hosting and renders.

### 2026-10-29 ~04:30 JST: r3 is live; r4 and hero r4 in progress

The user, 2026-10-29: make executive decisions, never stop to wait, deploy the latest of everything (rollback is the net), re-render the 4K finale instead of upscaling, take over the Observatory (Codex is idle), create the clean-films project.

**Live now**
- Films deploy 2db7c752: `trailer/r3` (17,174 files on the films site).
  - Trailer r3 HLS and fallbacks.
  - The 4K hero: all 15 shots at true 4K. The two finale plates rendered fine on retry, with `plates.ts` now restarting a hung browser.
  - The previews, the loops and the og image.
- Site deployed from da4f65ce: media.ts at r3 (the button says 2:30), the i18n merge and the night kit.
- Clean films: the Pages project `iabied-clean`, with 03 and 18 live; the other 17 are rendering (`out/i18n/run-clean.sh`, log `out/i18n/clean.log`). Each finished film gets:
  1. a whole-folder deploy of `out/i18n/films`;
  2. a `CLEAN_LIVE` entry in `src/i18n/films.ts`;
  3. a site deploy.

**New tools**
- `?hud=0` on the studio page: a picture-only plate (no section HUD, captions or frame chrome).
- `tools/trailer/scan.py`: picture-only scans of every film at 1 fps, as contact sheets in `out/trailer/scan/<key>-N.jpg`, for picking shots.
- `build2.py` shots take `speed` (true slow motion) and `hud` (the edit's `hud` sets the default).

**Critique of r3 (from a contact sheet, 1 frame per 1.25 s)**
- 0:10–0:16 is near-black: the narration "Some things… you can." plays over nothing.
- The films' HUD (frame labels, timecodes, small captions) competes with the trailer's own captions.
- The climax's two images are the weakest in the cut: c-sunrise (life 241.7) is a beige interior, and c-gold (life 244.7) is giant "IF" letters.
- The end runs about 11 s of static cards.

**r4 plan (edit4.json, from edit3.json; same music spine)**
- **Cold open:** the ice cube in a glass (easy 17–18) → the molecules (easy 19–22, "you can't know") → cut to the melted water glass (easy 186) on "you can." (10.58). All in slow motion.
- `hud: false` by default. Keep the HUD only where the words are the story (the alarmist's card, the "real event" badges): check each with a hud=0 test frame.
- New climax images from the scans.
- The end card over moving picture.

**Hero r4:** a new story loop of the most striking picture-only shots from the scans, longer (about 80–100 s) so it repeats less, rendered at true 4K with `hud=0` → `trailer/r4` (or hero-only under r3/hero2).

### 2026-10-29 ~06:15 JST: r4 from the user's ten notes and a director's pass (edit4.json, `--name trailer4`)

The user's notes on r3, and the fix for each:
1. **"Some things about the future, you can't know" said twice.** Narration lines matched timing lines by prefix, so "Some things..." took the whole first line. `line_words` now tries an exact line first.
2. **Ladder's narrator carried band bleed.**
   - Every narration clip now goes through ElevenLabs' voice isolator (`/v1/audio-isolation`, cached in out/trailer/vo-iso). The isolator needs 4.6 s or more, so clips are padded to 5 s and trimmed back.
   - Checked by transcribing each isolated clip against its raw stem.
3. **The sound before "Folks".** The recording's "Folks," is radio-filtered and sits on vinyl crackle, and the isolator drops it. The line now starts at "I don't want to be alarmist, but…" (`words: [1, -1]`, pre 0.32 s).
4. **"200,000 computer chips" had no context.** It now reads "New AI model, Sable. / Two hundred thousand computer chips. / Sixteen hours, overnight." over the film's "SABLE LOADED / GPUs ON LINE 200,000" board and the tunnel.
5. **"…make it talk" cut too soon.** Grown 50.4 now runs 3 bars and is read in silence, ending on the neuron burst.
6. **The agent's line needed context and should end on "We should continue."**
   - The new beat: "ONE OF THE AGENTS TO THE OTHERS" (Go Hard 110.2), then the agent log typed in sync with the robot's full message. The picture shows the words, so no captions there (`caption: false`).
   - A teletype effect plays under the typing.
7. **The breakout.** Go Hard 58.4: the pipe, "ZERO-DAY", the swarm pouring out, and the glass dome bursting, with a glass-burst effect on the hit.
8. **"This time, the ship is a mind" lacked context.** The parable's own line "And out on the water, there's a ship." (Point a Stick 15.8) now plays over the ship appearing on the night sea, then "This time, the ship is a mind." as it becomes the brain.
9–10. **Easy Call's labels, the glass that should shatter, and the uneven ice melt.** These are film fixes, done by the `easy-call-fix` agent (branch film-easy-call-fix → films r5, clean r2). The trailer's Easy Call shots and the hero's ice/glider/lights-out shots get re-rendered once it lands; add the `glass_shatter` effect on the cold-open glass then. The label clean-up across the other films is the `film-labels` agent (branch film-labels).

**The director's pass:**
- The punchline "Oh, just a teeny one!" lands on the alarmist's KILLS US ALL card, with the line placed so "kills" hits the card.
- Two bars of the score's steady machine build are repeated, a clean edit on downbeats with the spine as two score segments, `score` and `score2`. That gives +4 s, so the trailer runs 2:34.
- The end lockup sits over Correct Nest's sun rising in the dark (171.4 at 0.35x), with "Where there's life… there's hope."; the end card is transparent.
- The build's reactor flash starts on the glowing rods (pc 180.2), not the gauge.
- Picture-only plates (`hud: false`) are the edit's default; the real-event badges stay (e-news, e-log).

**Next:**
1. Review the r4 landscape (contact sheet plus listen.py), then build portrait (`--aspect portrait`).
2. After the Easy Call fix lands, delete its trailer plates and rebuild.
3. Package to `out/trailer/site/r4` (HLS, fallbacks, posters, og), set `TRAILER_REV='r4'` and `TRAILER_LENGTH='2:34'`, deploy the films site and the site.

### 2026-10-29 ~09:30 JST

**Running:**
- **The all-film release:** `tools/mvqa/releaseall.sh 406a5ade 3`, log `out/release/mv/406a5ade/release.log`. It renders 38 masters, then packages HLS, deploys the films site, repoints the catalog and deploys the site.
- **The hero r4 rebuild:** 26 shots with the 4K ice, Grown's eye and its smiley mask. It's queued and starts once the log shows "ok all 38 renders checked", so the GPU is free for its heaviest frames; log `out/trailer/hero-r4b.log`, `PLATE_FRAME_TIMEOUT=1800`.
- **The trailer4 rebuild, both aspects:** on the :5263 no-reload server (current code), log `out/trailer/trailer4-build.log`. It carries the fixed Easy Call shots and Grown from `grown-3d`.

**Found:** the trailer tools' song map pointed Grown at the old `grown-not-crafted` video, while the release plays `grown-3d`. All three edits are fixed, and stale plates from the old video were purged.

**Quality over speed (the user):** never drop shots or resolution to save time. Frames that come back blank are re-grabbed (plates.ts).

**Then:**
1. Check the trailer4 masters: contact sheet, blackdetect on new plates, listen.py.
2. `bash tools/trailer/package_trailer.sh trailer4 r4`.
3. Once the hero finishes, copy `out/trailer/site/r4` to `out/films-site/trailer/r4` (it has the trailer, hero, previews and loops). Count files under 20k, then run the films deploy.
4. In media.ts set `TRAILER_REV='r4'`, `HERO_REV='r4'`, `TRAILER_LENGTH='2:30'`; change index.html's og:image to r4. Then deploy the site.
5. Clean cuts for all films from 406a5ade (clean.sh, REV r2 for easy/grown/shut/alarm, r1 for the rest; Ladder's r1 stays), deploy iabied-clean, update `CLEAN_LIVE`.
6. Merge site-hardening when it reports, then deploy.
7. Storage cleanup: out/trailer/shots, old plates and the scan videos.

### 2026-10-29 ~14:15 JST

**Frame review of the r4 masters found five problems; all are fixed in the edit, and the rebuild is running** (`build2.py --edit tools/trailer/edit4.json --name trailer4`, log `out/trailer/trailer4-build.log`, PLATE_FRAME_TIMEOUT=600):
- e-log2 cut away before "We should continue." finished typing: it now plays at 1.15x and ends on the typed line (the voice lands on it).
- e-escape ended on a 10-frame flash of Go Hard's chessboard: it now starts at 58.0 (after the film's cut at 57.97) and ends before the board (62.07). The glass burst moves to +2.67.
- v-shore showed the Aztec warrior's spear and head (no characters in the trailer): it now starts at 21.15 at 0.7x, after he leaves frame, and stops before the 24.0 close-up with the rowers.
- Portrait only: the Sixteen Hours board cut the "200,000" tile in half. Shots now take `portrait`/`landscape` overrides (build2.py `view()`); portrait r-sable plays the board-to-corridor beat at 1.5x with the film's HUD label "200,000 computer chips. Each one runs a piece of Sable."
- Audio: Easy Call entered inside the previous phrase's tail (a blip, and the film's own 5-frame black). The song now starts at 173.72, in the gap before "Nor-"; the cut is 149.99 s.
Checked fine: no black frames, the glass bursts on the 14.87 sound, the ice melts evenly, the onsets of the narration lines are intact (listen.py's other flags measured as noise).

**Also running:**
- **The release:** `out/release/mv/406a5ade/resume.sh` reruns releaseall.sh until "done: all 19 released". Hopes and Copes landscape froze for 3 h (0% CPU), so `watchdog.sh` kills any render whose log stops for 15 min; the next pass renders it again. render.ts now has its own per-frame watchdog (12a537ec).
- **Hero r4:** `out/trailer/hero-r4b-queue.sh` starts after "ok all 38 renders checked" (log `out/trailer/hero-r4b.log`).
- **Clean cuts:** `out/i18n/run-clean2.sh` (log `out/i18n/clean2.log`) starts at the same point: r2 for easy/grown/alarmist/shut, r1 for the other 14, And Yet at SPP=3. When it prints ALL DONE: deploy `out/i18n/films` to iabied-clean, and set `CLEAN_LIVE` in src/i18n/films.ts to all 19.

**Then:** QA the rebuilt masters (contact sheets for both aspects, the five fixes at full size), `bash tools/trailer/package_trailer.sh trailer4 r4`, then once the hero lands, follow steps 3-4 above (the r4 copy, the films deploy, media.ts to r4 with TRAILER_LENGTH 2:30, the og:image, the site deploy).

## Round 5 (2026-10-29 evening, the user's notes on r4)

The user called r4 "an absolute banger" and listed fixes:
- the glass fall is unnatural, the water stilted, and the fall is too slowed down;
- show the ice cube melting fully to warm, for longer;
- voice "nobody knows how the numbers make it talk";
- an extra frame flashes under "200,000 computer chips, 16 hours overnight";
- text overflows (KILLS US ALL);
- drop the second 10% slide;
- the screen after the numbers line flashes too fast;
- Japanese and Simplified Chinese versions;
- the end card's site should be EVERYONEWILLDIE.COM, the domain it moves to before release.

**r5 = `tools/trailer/edit5.json`** (commits e6d16c4c, c795911d, 37f28b7b):
- **Flashes.** A per-plate cut map found one- and two-frame slivers of the films' next shots in r-sable (portrait), m-card, e-news, e-log1, plus a 0.7 s dark shot at the end of m-neurons. Every in-point and speed now sits clear of its film's cuts.
  - Sixteen Hours is three 1-bar shots: the board, the lit hall on "chips", and the timer wound to 16 on "sixteen hours".
  - The QA script is `out/trailer/qa5/qa.sh <name>`. The cut map is in the session scratchpad `platecuts.py`; copy it into tools/trailer if you need it again.
- **The melt.** o-warm (easy 22.37, x0.495, 4 s, with the film's HUD) shows the cube melting to warm. The fall (o-fall) plays at 0.9, was 0.45.
- **The 10% beat.** m-kill (the irony slide), then m-ten: NOW WITH ONLY 10%! held 2 s (alarm 53.10 at x0.33). The who-says-what slide is gone.
- **The numbers line.** tools/trailer/vo/numbers.mp3 is an ElevenLabs IVC clone of No. 10's narrator ("IABIED trailer narrator (sixteen)"; the ice narrator was cloned too), take sixteen-eleven_v4-1, picked by gpt-audio over three passes. Its words were aligned with ElevenLabs forced alignment. m-neurons drops the film's lyric; the caption track shows the line.
- **Read time.** c-try starts at 146.25 (NOBODY SHOULD BE ALLOWED TO TRY! holds), c-rest at 274.75.
- **Captions** wrap into up to 3 rows inside the title-safe width (layoutRows in cards.html).
- **KILLS US ALL** sits inside its band in the alarm film itself (13477937, `KILLS_BOX`). The film needs a re-release: `ONLY="16" bash tools/mvqa/releasesome.sh <sha>`, together with No. 01 once the fall lands.
- **Japanese and Chinese.** `build2.py --lang ja|zh-Hans`, `cards.ts --lang`; see tools/trailer/README.md. The site's player picks the language (TrailerDialog, `TRAILER_LANGS` in media.ts, empty until r5 is live).
- **Renders.** Chrome now launches without the GPU watchdog (d3719c0f). A heavy frame on the shared GPU had been killing the GPU process, giving blank frames and then a hang.

**Running:**
- `out/trailer/build5.sh` (log build5.log) builds en, then ja, then zh-Hans.
- The film release 406a5ade (resume.sh, watchdog.sh) is packaging, then its films and site deploys.
- The clean cuts (`out/i18n/run-clean2.sh`).
- Builders on branches:
  - `fall-r1`: the Easy Call fall with real physics, worktree out/wt-fall, port 5285;
  - `grown-4k`: grown-3d renders black at 3200 px and wider, worktree out/wt-grown4k, port 5287;
  - `lips-r1`: June and Felix lip-sync, out/wt-lips.
- **The hero r4** waits for grown-4k. Two waiters had launched it twice; both copies were killed. Rerun ONE copy after the fix: `hero.py --aspect both --pages 1 --base <a server with the fix>`.

**Next:**
1. QA en/ja/zh: `bash out/trailer/qa5/qa.sh trailer5` (and trailer5-ja, trailer5-zh-Hans) and look at the sheets at full size.
2. Package: `bash tools/trailer/package_trailer.sh trailer5 r5`, plus `... r5 ja` and `... r5 zh-Hans`. Copy `out/trailer/site/r4/previews` into r5/previews.
3. Copy into out/films-site/trailer/r5, count files under 20k, deploy the films site (not while the release's own deploy is running).
4. In media.ts set TRAILER_REV r5 and TRAILER_LANGS ['ja','zh-Hans']; point index.html og:image at r5. Then deploy the site and check the live bundle.
5. When fall-r1 lands: merge it, then r6 (o-fall re-timed to the new physics), the Easy Call and Alarm films via releasesome.sh, and their clean cuts at r3.

### Update 2026-10-29 ~20:15 JST: frozen frames, and 1080p until the final pass

- **Frozen and black frames came from the frame grab, not the films** (the grown-4k builder; merged 1a884104).
  - `__grab` read the canvas while the GPU was still drawing. macOS aborts GPU work that blocks a reader for about 5 s (log: kIOGPUCommandBufferCallbackErrorTimeout), then ignores the process's later GPU work, with no error in Chrome.
  - Heavy frames on a busy GPU therefore came back as the previous frame (a stutter) or black, and the page hung.
  - `__grab` now waits on a GPU fence (studio/main.ts `gpuDone`). 1080p output is byte-identical.
  - Both render servers, :5263 (the language cuts) and :5264 (the trailer and hero), were restarted on it.
- **The frozen-frame detector:** the session scratchpad's stale.py. It flags a frame identical to the one before while the picture around it moves; film grain makes real frames always differ.
  - A flag that reproduces on a fresh render, or shows in both aspects, is the film's own hold (Alarm's projector steps every 5th frame, typing pauses, the nixie counter). A flag that vanishes was stale.
  - Trailer r5: o-fall and c-world had a stale frame each. The 16 flagged plates were re-rendered; the old ones are in out/trailer/plates/stale-r5/.
  - The 406a5ade release masters are being scanned (out/trailer/qa5/release-stale.txt). Films with stale frames get re-released at 1080p with the fix (releasesome.sh), in one batch with No. 01's fall and No. 16's slide.
- **1080p until the user calls the final pass** (the user, 2026-10-29; memory render-1080p-until-final).
  - Never start a 4K pass without their explicit go.
  - The hero is now r5 at 1080p (tools/trailer/hero.json `sizes`, with `reuse`: the existing 4K/1440p plates scaled down). Plates with stale frames are set aside in out/trailer/plates/stale-hero/; the run is out/trailer/hero-r5.sh, under the lock out/locks/hero-r5.
  - The 4K bloom match waits on branch `bloom-4k` (c5002447). Merge it only for the final 4K pass, then re-render every 4K plate.
- **Measured costs** (for planning):
  - all 19 films, both aspects: about 5.5 h at 1080p, about 22–27 h at 4K;
  - the hero: about 35 min at 1080p, 2.5–3 h at 4K.

### Update 2026-10-29 ~22:00 JST: the live films are clean of frozen frames; the hero shots are single takes

- **The live films.** The 406a5ade release masters were scanned with tools/dev/stale-scan.py; the flags are in out/trailer/qa5/release-stale.jsonl.
  - The 575 frames that repeat in one aspect only were re-rendered with tools/dev/stale-verify.mts (out/trailer/qa5/release-verify.txt).
  - 566 are the films' own holds (a fresh render repeats them; median difference 0.06).
  - 9 differ slightly, 0.5–0.89, a one-frame pause in slow movement that's invisible at speed. They are in Lead into Gold (9.40, 11.53 portrait, 12.03, 41.97, 203.57 s), Hopes and Copes (100.03; 172.87 portrait), Prompt Critical (13.80) and Point a Stick (12.23 portrait).
  - No re-release needed for this. They'll be fixed the next time those films are released.
- **Trailer r5 masters.** A build stopped mid-shot had cached the landscape title card empty, which cut the master at 138.77 s. Shots are now written atomically (1a7f287c) and the master was rebuilt. Both English masters are 149.99 s and pass QA.
- **The hero.**
  - 18 of the 26 shots crossed one of their film's own cuts, so the loop flashed between angles. They were moved into single takes with 0.1 s margins (737d966e); the cut map is in this session's notes.
  - hero.py now times its dissolves from whole frames.
  - The re-render is out/trailer/hero-r5.sh (log hero-r5.log).

### Update 2026-10-30 ~01:40 JST: r5 ships (trailer in three languages, hero r5)

- **Built and checked:** six masters (en, ja, zh-Hans; landscape and portrait), each 149.994 s, passed `out/trailer/qa5/qa.sh`. Packaged into out/trailer/site/r5 (961 files: the three languages under r5/, r5/ja/, r5/zh-Hans/; the hero under r5/hero; previews copied from r4).
- **The hero r5** is the 1080p pass: an 82.5 s loop, every shot a single take, dissolves only (HLS 480p-1080p, 854-1920 tall).
- **Deploy:** r5 copied into out/films-site/trailer/r5 (18,217 files, under the 20k cap) and deployed to iabied-films; then media.ts points at r5 (TRAILER_REV, HERO_REV, TRAILER_LANGS ['ja','zh-Hans']), and index.html's og:image and scripts/og-cards.ts's posters at r5.
- **Phone cuts** sent to the user: out/trailer/site/r5/trailer-720x1280.mp4, trailer-1280x720.mp4, ja/ and zh-Hans/ trailer-720x1280.mp4.
- **After the site is live on r5:** archive out/films-site/trailer/r3 (the old hero) to the Dropbox out/films-archive/trailer/r3; keep r4 as the rollback until r5 has been live a while.
- **Still to do from round 5:** the Easy Call and Alarm film re-release and their clean cuts at r3 (out/queue/mv-queue.sh, log out/queue/mv-queue.log), then all 19 clean cuts live (src/i18n/films.ts CLEAN_LIVE).

### Update 2026-10-30 ~03:00 JST: r6 = r5 with three caption fixes (a frame sweep of every language)

A sweep of the ja and zh-Hans cuts every 3 s, then full-size checks against English and the films' own frames, found three places where the captions fought the picture:
- **The departure board (2:01-2:03), translations only.** "If anyone builds it, everyone dies" is spelled by the board, so English has no caption there; the Japanese and Chinese lines sat on the board's departure list. Translation-only lines now get a feathered dark plate (cards.html `captions`).
- **e-cheat (0:53-0:60), every language.** The film's ALL TESTS PASSED bar slides in exactly where the captions sit. The film sets its lyrics at the top in dark ink; the trailer now does the same for that shot.
- **e-news (0:48-0:52), every language.** White captions sat on the white research-summary page. Same fix: top, dark ink, as the film.
- **How:** a shot's `capStyle` in edit5.json (per aspect: `top`, `ink: "dark"`, `plate`); build2.py gives each caption line the style of the shot it starts in. Check a caption change in seconds with `npx tsx tools/trailer/cards.ts --edit tools/trailer/edit5.json --spec out/trailer/trailer5-captions.json --at 53.9,58.6 [--aspect portrait] [--lang ja]` (writes out/trailer/stills/captions-*.png; composite over the shot from out/trailer/shots).
- **Build:** out/trailer/build6.sh (`--name trailer6`, the same shots from the cache): en, ja, zh-Hans masters, QA, packages into out/trailer/site/r6 (the hero stays r5). Then films deploy, `TRAILER_REV = 'r6'`, og images to r6, site deploy, new phone cuts.

### Update 2026-10-30 ~20:50 JST: r7 live (one portrait caption)

- A portrait sweep of r6 (every 3 s) found one more clash: at 1:53-1:55 (c-try, the NOBODY SHOULD BE ALLOWED TO TRY poster) the line "It's an easy call" ran into the poster's sticker in every language. c-try's `capStyle` now sets portrait captions at 0.885 of the height on a plate, below the sticker; landscape was already clear.
- A caption line now takes the style of the shot it overlaps most (that line starts 0.38 s before the cut into c-try).
- The songs' audio comes from the canonical takes (public/audio/<id>.m4a, what every release muxes), not from a release folder: the r7 mix matches r6 (0 ms offset, differences 37 dB down, the same loudness).
- r7 = r6's landscape masters plus new portrait masters (out/trailer/build7.sh), packaged into trailer/r7 with the hero still in r6. Live 2026-10-30 20:50 JST (site 1146405d); trailer/r5 archived, r6 is the rollback (and holds hero r6).
