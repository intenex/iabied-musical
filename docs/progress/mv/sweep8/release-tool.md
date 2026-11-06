# Patch releases: render only what changed (builder mv8-release)

A full release renders 38 masters (about 4.6 h on 3 lanes), re-encodes every film at every rung and re-uploads it all. With three languages that's 114 masters. These tools make a fix cost what the fix touches. Branch `mv8-release`.

## RESUME HERE
The tools were merged to main and the director started the real daemon at 16:48 UTC on 2026-11-06 (`out/queue/rolling.log`). Branch `mv8-release` holds three later small commits. Patches, HLS patches, fallback splices and the rolling daemon are proven in dry runs on real masters. When this was written, the last stretch had not yet run for real: `wrangler` deploy from these scripts, the push to main and `show-release.sh site` from the clean worktree (the commit and the site's vite build were rehearsed, not the push or `vercel deploy`). The daemon's first job is their first test, so read its log when it gets there. The 9:16 aspect was only proven through the patches of Nos. 01, 12 and 15, not surveyed.

## The tools (all in `tools/mvqa/`)

| Tool | What it does |
|---|---|
| `patchfilm.py` | Re-renders given ranges and splices them into a master by stream copy. Everything outside keeps the old H.264 packets. Proves it. |
| `drift.mts` | `check`: samples the served code against a master (every 4 s and both sides of every shot cut) and reports what differs beyond encoder noise. `compare`: the same metric between two videos. |
| `hlspatch.py` | New HLS rev that re-encodes only the segments a patch touches. The rest stay byte-identical, so Cloudflare doesn't re-upload them. |
| `fallbackpatch.py` | The same idea for the 720p fallback MP4s. |
| `repack.sh` | New rev from existing masters, with fallbacks. Uses `hlspatch.py` when it can, a full `render/hls.sh` pack when it can't. |
| `patchrelease.sh` | The resumable queue step: patches, checks, room, packaging, deploy, catalog, site, in as many batches as the file cap needs. |
| `filmroom.py` | Moves superseded revs to the Dropbox archive. Live revs, book films and the trailer stay. |
| `checkpack.py` | A rev covers its whole film: every playlist complete, every file there, none over 25 MiB. |
| `watchdog.py` | Retries a failed pass, kills and retries a stalled one. `patchrelease.sh` runs itself under it. |
| `catalog-revs.py` | Points `src/content/catalog.ts` or `src/i18n/film-revs.json` at new revs. |
| `masters.py` | The newest master of a film and aspect. |
| `hlsplay.mts` | Plays a rev through hls.js in Chrome for Testing across given moments on every rung. |

`render/render.ts` gained `--warm`, `--warm-from` and `--warm-step` (see "Determinism"). `render/hls.sh` takes `-` to skip an aspect and encodes the two aspects in parallel.

## The rolling release (`tools/mvqa/rolling.sh`)

A detached daemon: it takes jobs from `out/queue/rolling.txt` as they arrive and needs nobody watching.
```
bash tools/mvqa/rolling.sh start
echo "05 <sha> en ja zh-Hans" >> out/queue/rolling.txt
bash tools/mvqa/rolling.sh status
```
- A job line is `<NN> <sha> [en] [ja] [zh-Hans]` (no language = en). Each language is its own job. Jobs start in order, up to `LANES` at once (default 2), and a film-language waits for an earlier job of the same film-language.
- A job renders both aspects in full. If `out/queue/ranges/<NN>-<sha8>.txt` exists and the newest master is from an older commit, it patches instead.
- Each job runs `patchrelease.sh`: render or patch, checks, packaging (encoders niced), then, holding one deploy lock across all jobs, archive, deploy, 200s, catalog or `film-revs.json` from a clean worktree (`out/wt-rolling-commit`), push with retries, site deploy, live check.
- Lines in `out/queue/rolling.log`, tagged `[NN lang]`, start `ok`, `note`, `CHECK`, `FAIL` or `done`. A job that fails its passes (`PASSES`, default 3; a stalled pass is killed after `STALE_MIN`, default 90) logs `FAIL` and the queue moves on. To retry one: `rm out/queue/rolling.state/<line>-<lang>.failed`.
- Restarts: every step is resumable. After a crash or reboot, `start` picks every job up where it was. It doesn't start itself after a reboot: that would need a login item, which is the user's to add.

One slip to know about: the first rolling dry run shared a port and a worktree name with the real daemon's job 2 (No. 13 at b14cc662), and its cleanup at 16:58 UTC killed that job's vite server and removed its worktree mid-render. The render finished on the pages it had loaded, with no failed asset loads in its logs, and a drift check of its 16:9 master against the code found nothing beyond noise across 238 samples (the 9:16 check wasn't finished). A dry run now has its own ports and worktree names.

## How to use them

One film, one aspect:
```
python3 tools/mvqa/patchfilm.py --video easy-3d --master out/release/mv/9b67c96d/01-easy-call-1920x1080.mp4 \
  --w 1920 --h 1080 --base http://127.0.0.1:<port> --ranges 41.2-46,88-91.5 \
  --audio public/audio/easy-call.m4a --out <new.mp4>
```
Add `--drift` to fail if the code changed anything outside the ranges, or `--auto` to grow the ranges to cover it. Add `--q '&lang=ja'` for a language, `--plan` to see the keyframe-rounded plan and stop, `--full` to decode the whole film in the check.

A release, unattended:
```
nohup bash tools/mvqa/patchrelease.sh <sha> <list> > /dev/null 2>&1 &
tail -f out/release/mv/patch-<sha8>/release.log
```
`<list>` has one film a line: `NN ranges [16:9|9:16]`, where ranges is a file or inline seconds. `NN -` renders nothing and only makes a new rev from the master as it is, for a ladder change. `DRY=1` runs the whole path to a local folder. `LANG_CUT=ja` releases a language.

Re-package after a ladder change, without deploying: `bash tools/mvqa/repack.sh <slug...>`.

## Layout

| | English | A language (`ja`) |
|---|---|---|
| Masters | `out/release/mv/<run>/NN-<id>-<WxH>.mp4` | `out/i18n/masters/ja/<id>-<WxH>.mp4` |
| Site root | `out/films-site/` | `out/i18n/sites/ja/` |
| Pages project | `iabied-films` | `iabied-films-ja` (lowercased, created if missing) |
| Rev path | `<id>/<rev>/{landscape,portrait}/master.m3u8` | the same |
| Archive | Dropbox `out/films-archive/<id>/<rev>` | Dropbox `out/lang-archive/ja/<id>/<rev>` |
| Live table | `src/content/catalog.ts` | `src/i18n/film-revs.json` |
| Page params | none | `&lang=ja`, and `&spp=3` for No. 02 |

`out/release/mv/packs.tsv` records which master each rev was packaged from (`<id> <lang> <rev> <landscape master> <portrait master>`). `hlspatch.py` runs only if the patch's base was packaged as the live rev; older English releases are read from the `revs.tsv` beside their masters.

## The 20,000-file cap

Numbers from `out/films-site` on 2026-11-06, with the four-rung ladder (`render/hls.sh` on main, cce181129):

| | Files |
|---|---|
| On the site now | 18,725 |
| Music videos, live revs (three rungs) | 6,794 |
| Music videos, superseded revs | 6,106 |
| Book films | 3,084 |
| Trailer r6, r7, r8 and `_headers` | 2,741 |
| 19 films, 2 aspects, 4 rungs | **9,046** |

- Book films, trailer and 19 new revs alone: 14,871, which fits.
- With the old live revs still up during the switch: 21,665, which doesn't. The old revs must stay until the catalog flips.
- So `patchrelease.sh` works in batches: archive what's superseded, deploy the films that fit under 19,900 (about 15), flip the catalog, deploy the site, and repeat. It refuses to deploy above 19,900.
- Archiving trailer r6 and r7 (1,778 files) would make all 19 fit at once, at 19,887. Nothing does that automatically.
- Each language has its own project: 9,046 files per full set of revs, so two sets (18,092) fit.

## The masters' shape

Every `render.ts` master has uniform timestamps (512 ticks a frame at timescale 15360, starting at decode time -1024). Its keyframes are closed-GOP IDRs, each with decode position equal to display position, on average 2.5 s apart and at most 8.3 s. So cutting at a keyframe is frame-exact, and the fallback in the brief (re-encoding a small piece up to the next keyframe) was never needed. The tool refuses a master without that shape.

Stream-copy proof with no render at all: splitting No. 01's master at two keyframes and concatenating the pieces gives all 6,816 packets byte-identical, timing included.

## Audio

`patchfilm.py` copies the master's AAC when `--audio` is the same song, so the audio is untouched to the bit. It re-encodes only if the song differs by more than -25 dB. A fresh AAC encode of the same song does not match the masters' bytes: 8,848 of 9,785 packets differ on No. 01, at about -35 dB against the song. ffmpeg went from 8 to 9 on Nov 4, after the masters were made, which is the likely reason (not confirmed).

## Packaging speed

Under this crew's load (300 to 900), a full `render/hls.sh` pack ran 8 to 15 times slower than real time:

| 40 s of a real master | Seconds |
|---|---|
| 3 rungs, one process (hls.sh) | 532, 336 |
| 3 rungs, one process per rung | 415, 457 |
| 4 rungs, one process | 607 |

So one process per rung gains nothing (the mean is the same within noise, and each process decodes the film again), and it isn't used. The two aspects now encode in parallel, which helps only when the machine has room: a whole 178 s film, both aspects at 3 rungs, took 1,902 s at load 400 to 600. The 4,334 s of all 19 films, in both aspects, is a job for when the crew has finished.

The real bottleneck is upload. The Mac's uplink has measured 80 to 250 KB/s, and a new encode changes every segment's bytes. `hlspatch.py` fixes both:

| Patch | Segments re-encoded | Time under load | To upload | A full pack's upload |
|---|---|---|---|---|
| No. 01, 16:9 only, 3 rungs | 7 of 57 | 825 s | 36 MB | about 580 MB |
| No. 01, both aspects, 3 rungs | 2 of 57 in each | 730 s | 18.5 MB | about 580 MB |
| No. 12, 9:16 only, 3 rungs | 3 of 76 | 585 s | 18.3 MB | |
| A 40 s clip, 16:9, 4 rungs | 2 of 11 | 206 s | 10.4 MB | |

How it works: each touched span runs through a copy of `render/hls.sh` itself, so the ladder and colour path have one source of truth. The rung's target bitrate is 1.2 times what the old encode spent on those seconds (1.7 times if that's over 1 dB short), with one extra segment in front that warms the rate control and is thrown away. The new video track and the old segment's audio track are then assembled at the old segment's timing. Measured against the master, the patched spans came out within about 0.4 dB of the old rev at every rung. It falls back to a full pack if the rung set or the SPS/PPS differ, as the first release on a new ladder must.

hls.js in Chrome for Testing (`hlsplay.mts`) plays across the seams of the patched revs on every rung: no errors, at most one 100 ms stall on a loaded machine.

A lesson kept in the code: the first version went through a lossless FFV1 intermediate, which turned the masters' full range into limited. The SPS check caught it. The copy of `hls.sh` now reads the master directly.

**The fallbacks.** Two-pass x264 picks each file's own `pic_init_qp`, so the live 720p fallbacks can't be spliced: their first patch is a full two-pass encode, about 18 minutes per aspect under load. `repack.sh` now encodes them with `stitchable=1`, so a film's later patches splice: on a 40 s test clip, 373 of 1,202 frames in 65 s, with the rest byte-identical. An untouched aspect keeps its live fallback, and so does a ladder-only rev.

**ffmpeg 9's concat.** Its demuxer converts H.264 to Annex B by default, and that adds the parameter sets to the keyframes of files ffmpeg 9 encoded. Patched packets aren't then the old ones. `patchfilm.py` and `fallbackpatch.py` pass `-auto_convert 0`. A patch on top of a patched master is proven: No. 05, 5,225 of 5,225 packets byte-identical.

## Determinism

The drift check's metric: frames shrunk to 1/8 size by area average, which cancels the encoder's zero-mean noise, then compared per tile in R, G and B. A frame differs if 2 or more tiles moved 32 or more (0-255), or the whole frame's brightness shifted 3 or more.

Frames aren't always a pure function of time. The survey sampled all 19 films at 16:9 against the code at 9b67c96d, 3,938 samples, every 4 s and both sides of every shot cut. Nos. 03 and 11 have masters from older commits, and that didn't matter.

| Result | Films |
|---|---|
| Identical beyond noise (worst tile 13 to 35), at any jump | 01, 06, 07, 08, 11, 12, 15, 16, 17, 18, 19 |
| A few samples differ when reached by a jump, and match with the history below | 03 (67.8, 137.6, 197.1 s), 04 (56.6 s), 05 (21.9, 108 s), 09 (53.7, 106.3 s), 10 (168, 168.7 s), 14 (87.8 s) |
| A whole shot depends on what ran before it | 02, 05, 13 |

The three that need fixing, if a builder is in those files anyway:

| Film and time | What happens | Likely cause |
|---|---|---|
| No. 02 pre-chorus, 56.8-68.8 s | The first frame after a jump has a wrong camera; the next frames match the master. | `cardCam` reads a card pose left by the previous frame (not confirmed). |
| No. 05 ch2 opening, 77.9-78.7 s | A floor glow appears unless the page has visited an earlier section. Starting at 63 s isn't enough; starting at 45 s, about where the master's worker began, matches. | Not found. |
| No. 13 twine, 70.3-76 s | Coarse or fine stripes. A straight run from the worker's start matches; one frame every 6 doesn't. | `this.curve.getLength()` in `v2-cord.ts` caches the arc length of the curve's first pose (`curve.points = pts` doesn't invalidate it), so the first visible frame sets the stripes for the shot. |

No. 14 at 87.8 s also needs a straight run. So the look of those shots can depend on where a release's 4 workers happen to start.

What the tools do about it:
- **Every render worker** renders the two frames before its first (`render.ts --warm 2`).
- **A patch replays the history its master's worker had:** one frame a second from where that worker started (at most about 75 frames per worker).
- **A patch checks its own margins:** rounding out to keyframes renders frames nobody asked to change. If any of those differ from the master, it renders again after a straight run from the worker's start. What still differs is logged as `CHECK`: the code changed it.
- **The drift check retests** flagged samples the same way, sparse then straight (a straight run only if 20 or fewer are left), before calling them changes.

A frame inside the asked range with no margin to show it could still carry a history error unseen. That's the remaining gap.

Proof: each of these patches re-rendered its frames from 9b67c96d, the commit the masters came from, and the patched frames came back unchanged beyond encoder noise.

| Patch | Frames | Packets outside, byte-identical | Decoded frames | Worst tile inside |
|---|---|---|---|---|
| No. 01, 16:9 | 527 of 6,816 | 6,289/6,289 | 6,289/6,289 (whole film) | 27 |
| No. 12, 9:16 | 516 of 9,096 | 8,580/8,580 | 8,580/8,580 (whole film) | 26 |
| No. 05, 16:9, over the glow shot | 239 of 5,335 | 5,096/5,096 | 175/175 (around the splices) | 25 |
| No. 02, 16:9, over a worker seam and into the pre-chorus | 288 of 6,294 | 6,006/6,006 | 168/168 (around the splices) | 23 |
| No. 13, 16:9, the twine, after a straight replay | 136 of 5,399 | 5,263/5,263 | 148/148 (around the splices) | 37 |
| No. 05 again, on that patched master | 110 of 5,335 | 5,225/5,225 | 214/214 (around the splices) | 16 |

Sensitivity, tested with deliberate edits to No. 01 in a worktree, then reverted:
- A lyric moved 5 px: caught, worst tile 141 across 347 tiles.
- A 3% exposure lift in a dark section: not caught at the final thresholds. Most samples moved less than noise, about 0.3 of a level.
- One extra letter in the tiny, faint slate text: not caught (worst tile 18, noise reaches 30). Scales of 1/4 and 1/2 don't help, because the noise rises with the signal.

So the drift check guards against real under-reporting, not the smallest edits.

No. 02: the English masters were rendered without `spp=3`. `releasesome.sh` passes no `--q`, though its EDIT.md says `spp=3` for a render by hand, and frames at default samples match the masters. A language's No. 02 uses `&spp=3` (`langrelease.sh`), and `patchrelease.sh` follows both.
