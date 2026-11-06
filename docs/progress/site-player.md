# site-player: stuck subtitles, and playback on any screen and any link (sweep 8)

## RESUME HERE

- **Done:** both notes, on branch `site-player`. Nothing deployed: the director merges and deploys.
- **Gated head:** the tip of `site-player` (typecheck, `seek-subs-check --net`, `watchdog-check`, `show-controls-check`, the lab below).
- **After merging:** the site change works on the live streams as they are. `render/hls.sh`'s new ladder takes effect at the next release's packaging, and it adds about a third more files per film (see "The ladder"), so check the 20,000-file cap first.
- **Worth a real test by the user:** one film on the HDMI TV in Chrome, and one on AirPlay from Safari (see "What can't be verified here").
- **Next command, to measure again:**
  ```
  bash tools/site/lab-serve.sh 5497 out/lab-dist      # a production build; pick a port nobody else uses
  npx tsx tools/site/playbacklab.mts --base http://127.0.0.1:5497 --label again
  ```

The user's notes (2026-11-06):
1. "if I pause the animation and go back to some earlier part of the video and then replay often the subtitles won't update"
2. "When I connect my laptop to my TV via HDMI and try to play the video often it looks like the video is freezing and playing super slowly ... we want this to play perfectly under any conditions even on crappy hardware ... ideally we buffer a ton of video"

## Note 1: stuck subtitles

**Root cause (reproduced, then fixed).** `seekFilm()` deferred a seek when `readyState < 2` to a one-time `loadeddata` listener. `loadeddata` fires once per source, so a second seek made while a first seek's fetch had readyState low waited for ever. The second seek was lost: the film played on from the first target, `pendingSeek` kept the second target, and `filmTime()` returned it for the rest of the film. Subtitles, the scrub bar and the clock all read `filmTime()`, so all three froze. A scrubber drag is several seeks in a row, so a drag or two quick clicks while paused was enough.

`tools/site/seek-subs-check.ts --only show` before the fix (Chrome for Testing, `book-01`):

```
FAIL a drag lands where it was let go (at 54.3, wanted 19.6)
FAIL paused, dragged far back, played: subtitles follow (28/28 wrong; t 61.37: shows ""Galvanic is pleased to offer you the po", wants "If anyone builds a superintelligence, th")
FAIL paused, dragged far back, played: clock follows (28/28 wrong)
FAIL two quick clicks far back, played: subtitles follow (28/28 wrong)
FAIL dragged while playing: subtitles follow (28/28 wrong)
10 FAILED
```

After: all ok, also with `--net` (a seek during a network drop, then the network back). The song page shares `seekFilm` and has its own check.

**The fix (`src/site/Player.tsx`).** The Safari quirk the deferral guards against applies only before a source's first frame. So the player remembers "first frame seen" per element (`framed`, reset on `emptied`), seeks directly once it has been seen, lands a waiting seek on any sign of a frame, and `filmTime()` lands one itself if it finds the element has a frame. Nothing else was stale: `cueAt`/`wordsAt` aren't memoised, and `RadioSlot`'s pending seek has its own stall limit.

## Note 2: why it froze, and what changed

**The strongest cause, confirmed as a fact about the site; as the cause of the TV freeze, the best guess.** Current Chrome answers "maybe" to `canPlayType('application/vnd.apple.mpegurl')`, and the player took any truthy answer to mean "play it natively". So on Chrome the site was on its built-in HLS player, and none of the hls.js settings applied. The lab's `engine` column shows `native` on every "before" row except the one that had already failed over to its MP4. That player held only 8-9 s ahead, and a network drop ended in an error card.

| what | before | now |
|---|---|---|
| Player | Chrome's built-in HLS whenever `canPlayType` was truthy | hls.js wherever MSE exists; the browser's own only on Apple's browsers (AirPlay, iPhone) and where there's nothing else. `playsHlsNatively` in `src/site/stream.ts`; `FilmPlayer`, `TrailerDialog`, `HeroLoop` all use it |
| Buffer ahead | about 8 s | 120 s on a desktop, or more at a low rung (`maxBufferSize` 120 MB, up to 600 s); 60 s on a phone or under 4 GB, 30 s at 2 GB or with Save-Data (`bufferBudget`) |
| Buffer behind | 30 s (when hls.js ran) | 90 s on a desktop, so going back doesn't refetch |
| Network drop | error card 5-12 s into the outage, then the MP4 or a skip | retries for ever on a network failure (hls.js's own rule stops at status 0 while `navigator.onLine` is true, which is what a flaky link looks like); gives up only when the host answers that the file isn't there. A "failure" while the site's own origin is unreachable isn't one: it waits and carries on (`networkDown`, `waitForNetwork`) |
| Decode errors | fell straight to the fallback | `recoverMediaError` at the same place, up to 4 times, before any fallback |
| Weak hardware | nothing | `capLevelOnFPSDrop` steps the rung down for good, and the cap carries to the next film; `watchPlayback` raises `playbackLoad`, which takes the costly effects off what's over the film |
| Stuck or crawling film | nothing | `watchPlayback`: nudges a film that isn't moving with data buffered, runs under 0.8x the wall clock, or has its picture stopped while its sound runs. Gentle first (a small seek, then pause and play, then a decoder restart); at most 4 tries until a minute of good playback; never touches a viewer's pause. On `devicechange` (audio moving to HDMI) it checks the clock after 3 s instead of 8 |
| A stall | a frozen frame | a quiet spinner after 0.9 s; the Show also shows one while a film on stage has nothing to show yet |
| Hand-off | next item starts 20 s before the end | also as soon as the current stream is all in, on a device with room (`roomyDevice`), so a link that comes and goes doesn't stall at the seam. It's drawn under the stage only for the last 20 s (Safari as before) |
| Page work per frame | the whole Show re-rendered up to 25 times a second (by reading the code; not profiled) | once a second while the chrome is hidden; the subtitles keep their own clock, so a frame no longer re-renders the player |

**The catch of a large buffer, handled.** A better rung reaches the screen only after everything buffered at the old one has played, up to two minutes later. So a deep cushion allows a bolder step up (`abrBandWidthUpFactor` 0.65, 0.75 past 20 s ahead, 0.85 past 45 s), and when the link comfortably carries a better rung, the buffered stretch ahead is swapped for it (`h.nextLevel = -1`, at most every 45 s; hls.js keeps what's about to play). A cost: on a fast link the Show now fetches well ahead (120 MB in the 45 s of `plain`, most of it the next film), so someone who leaves early has downloaded more. Save-Data turns this down.

**Compositing over the film** (`tools/site/overlay-audit.mts`, 3840x2160).
- **English:** nothing costly stays over a playing film. With the chrome hidden the Show has no blend, backdrop filter or canvas over it, and the sky is hidden. What's left is the spoken word's small glow in a scene's subtitles (`filter` on one word, about 30x45 px), which goes under load. The song page's title words keep `filter: blur(0)` but sit in a card at opacity 0.
- **ja and zh:** a real cost, now cut in `src/i18n/overlay.ts`. Three canvases at display size (up to 4K), with `plus-lighter` and a large CSS blur, were redrawn on every frame. Measured now, full frame at 4K in the Show: hud and glow 2560x1440, bloom 480x270, no CSS blur.
  - The canvases stop at 1440 px on the short side (the films themselves are 1080p).
  - The bloom is drawn at 270 px and blurred in its own canvas, not by the compositor. Safari has no canvas filter, so it keeps the CSS blur, on the small canvas (not run).
  - All of them leave the page while no line is up (by the code; no check catches that moment).
  - Under load the bloom goes first, then the additive blend and the resolution (720 px).
  - Before and after frames look the same at the two times compared (40 s and 75 s of Easy Call in zh-Hans, `tools/site/overlay-parity.mts`). Japanese and other films weren't compared.

## The ladder (`render/hls.sh`; next release)

| rung | CODECS before | CODECS now | bitrate |
|---|---|---|---|
| 1080p | `avc1.640032` (High 5.0, because `-preset slow` uses 5 reference frames) | `avc1.640028` (High 4.0, `-refs 4`) | unchanged |
| 720p | `avc1.64001f` (3.1) | same | unchanged |
| 480p | `avc1.64001f` (3.1) | same, audio 128k | unchanged |
| 360p | none | `avc1.4d401e` (Main 3.0), audio 96k | about 700 kbit/s average, 990 peak |

Closed GOPs are explicit (`-flags:v +cgop`). Checked with `ffprobe` on Easy Call cuts: levels 40 / 31 / 31 / 30, and the segments probed open on an I frame. The master's peaks match today's rungs within 2%. Quality wasn't compared by eye; the rate targets are the same and the one change is 4 reference frames instead of 5.

**For the release:** a fourth rung adds about a third more files per film. `out/i18n/films` holds 13,233 files today, so about 17,600 with the rung, against Cloudflare's 20,000 per project. Archive old revs first, as usual. `tools/trailer/hero.py` has its own ladder (`-preset slow`, no `-refs`), so the hero's 1080p is still Level 5.0. It's outside this builder's files, and it's a muted loop with an MP4 fallback.

## The lab: before and after

`tools/site/playbacklab.mts`, against the real streams, production builds, Chrome for Testing, one scenario at a time. "Before" is the site at `ec6c145df`. Stalls are count / total s. "Ahead" is mean / lowest s.

| scenario | engine | stalls | rungs (share of time) | ahead | error |
|---|---|---|---|---|---|
| plain: 720p viewport, no throttle | native → hls.js | 0 → 0 | 1080 84%, 480 16% → 720 86%, 480 14% (capped to the player's size) | 9 / 5.2 → 84 / 63 | |
| tv-5m: 4K viewport, 5 Mbit/s | native → hls.js | 0 → 0 | 480 100% → 720 84%, 480 16% | 8 / 3.6 → 29 / 5.2 | |
| tv-dpr2: 4K at DPR 2, 20 Mbit/s | native → hls.js | 0 → 0 | 1080 45%, 720 26%, 480 29% → 1080 88%, 720 12% | 8 / 3.8 → 54 / 6.4 | |
| link-1.5m | native → hls.js | 0 → 0 | 480 → 480 (no lower rung live) | 6 / 0.2 → 8 / 0.1 | |
| drops-song: 5 Mbit/s, out 15 s and 25 s | native, then MP4 → hls.js | card → 0 | 480 82% → 720 56%, 480 44% | 1 / 0 → 23 / 2.2 | **card at 30 s → none** |
| drops-scene: 5 Mbit/s, out 12 s and 30 s | native → hls.js | card → 1 / 11.2, resumed by itself | 480 100% → 720 81%, 480 19% | 5 / 0 → 10 / 0.1 | **card at 32 s → none** |
| slow-cpu: 4K, 8 Mbit/s, CPU 6x | native → hls.js | 0 → 0 | 720 64%, 480 36% → 720 100% | 8 / 3.5 → 38 / 9.2 | |
| crappy-all: 1.5 Mbit/s, CPU 6x | native → hls.js | 0 → 1 / 0.3 | 480 → 480 | 7 / 2.2 → 7 / 0.1 | |
| zh-tv: 4K, zh-Hans | native → hls.js | 0 → 0 | 1080 36%, 720 35%, 480 30% → 1080 69%, 720 31% | 8 / 3.6 → 56 / 12.7 | |
| zh-tv-cpu: 4K at DPR 2, zh-Hans, CPU 4x | native → hls.js | 0 → 0 | 1080 57%, 720 12%, 480 31% → 1080 79%, 720 21% | 8 / 3.3 → 55 / 8.9 | |

On the live ladder a 1.5 Mbit/s link is no better: it's at the lowest rung either way, and `crappy-all` gained one 0.3 s stall. The new rung is what fixes that case.

**With the new ladder** (`--ladder`, 110 s of Easy Call packaged by `render/hls.sh`):

| scenario | stalls | rungs | ahead |
|---|---|---|---|
| link-1.5m | 0 | 360 100% | 36 / 6.3 (live ladder: 8 / 0.1) |
| crappy-all | 0 | 360 100% | 32 / 5.5 (live ladder: 7 / 0.1, one stall) |

**How far to trust these:**
- The Mac was shared with the render crew, and the load average ran from 137 to 948. "Before" ran at the higher loads (455-948 against 137-398), so timing-sensitive columns aren't strictly paired. A second native run at load 412-748 gave the same pattern, including the error cards (`out/lab/site-player/discard/after3-wrong-server`; it hit another builder's server by accident, and that site was on the old player).
- Headless Chrome here used VideoToolbox, the hardware decoder, and CDP's CPU throttle doesn't slow it. So dropped frames stayed near zero on both sides (at most 1.3% before, 0.8% after, leaving out one 99.8% reading on before's `drops-scene`, taken after the film had failed), and the lab shows **no measured improvement in smoothness**, only in buffer, rung and recovery. Main-thread jank moved little and noisily (zh-tv-cpu 58 → 28 a minute, zh-tv 20 → 12, tv-dpr2 11 → 15), and the lower load on the "after" runs may explain the gains.
- The rung and buffer numbers also reflect what the machine could fetch at that moment.
- **The lab never reproduced the user's freeze.** No "before" row on a steady link shows a stall or a slow clock: rate stayed 0.998-1.000. So the switch away from the native player is the best-supported explanation, not a proven one.

**The guards, simulated** (`tools/site/watchdog-check.mts`; the trouble is faked in the page, so this tests the logic, not a real TV):
- a frozen clock with data buffered: a nudge
- a half-speed clock: a nudge
- a stopped picture: a nudge
- `devicechange` with a slow clock: a nudge in 3.5 s
- a viewer's pause: left alone, no nudge
- a third of the frames "dropped": load rises, the bloom goes, hls.js caps at 720p (no check covers the cap carrying to the next film)

**Other checks:**
- `show-controls-check`: all ok in landscape. In portrait, all ok up to the strip jump, where the check itself stops: the strip is hidden at that size, and the check tries to click it.
- `show-seams --from book-01 --lead 24`: sound gap 37 ms, no dip, chrome stays hidden. (Chrome measured 16-38 ms when `show-seamless` shipped.)
- Hero and trailer play through hls.js in Chrome.
- `webkit-smoke`: WebKit takes its own HLS, AirPlay's attribute is set, a drag lands and the clock follows. Smoke test only, run before the last two commits.

**One open flake:** a run on the old native player timed out once at 60 s after two quick seeks. It hasn't recurred on hls.js in the runs since. That's a handful of runs, not proof it's gone.

## What can't be verified here

- **A real HDMI TV.** The audio device's clock, a TV's audio wake-up, HDCP and the TV's refresh rate (30 fps on a 24 or 50 Hz mode judders, and no site can fix that). The watchdog's nudge is designed for a stuck or crawling audio clock, but it has only run against a faked one.
- **Real weak GPUs and hardware decode limits.** The lab's Mac decodes everything. Whether Level 4.0 helps a given TV or old laptop can't be measured here; it is what those decoders' specs ask for.
- **AirPlay.** Safari's own player keeps it open, and that's checked only as an attribute. The Show plays each item in a pooled element, so a route may not carry from one item to the next: unknown without a device. Chrome has no AirPlay for a page, only screen mirroring. An hls.js source is a `blob:` and can't be handed to a remote player, so from Chrome a TV shows it through mirroring or a cable.
- **iPhone.** Autoplay rules as before; WebKit headless doesn't enforce them.

## Files

- New: `src/site/stream.ts`; `tools/site/`: `playbacklab.mts`, `lab-serve.sh`, `lab.vite.config.ts`, `seek-subs-check.ts`, `watchdog-check.mts`, `overlay-audit.mts`, `overlay-parity.mts`, `webkit-smoke.mts`.
- Changed: `src/site/Player.tsx`, `ShowSlot.tsx`, `Show.tsx`, `media-pool.ts`, `styles.css`, `home/TrailerDialog.tsx`, `kit/HeroLoop.tsx`, `src/i18n/overlay.ts`, `render/hls.sh`, `tools/site/show-controls-check.ts`, `tools/site/show-seams.ts` (hls.js's source is a `blob:`, so they read the new `data-stream` on the `<video>`).
- `?playerdebug` on any page logs the player's decisions to the console and `window.__player.log`. Nothing is logged otherwise.
- `FilmPlayer`'s `lyrics` prop is unchanged (for `i18n-films`).
