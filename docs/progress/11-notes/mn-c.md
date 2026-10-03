# mn-c (builder C): No. 11 v2 + the RESOURCES widget: resume note

Resumed 2026-10-03 08:22. Everything below is committed and pushed.

## Done
- **The RESOURCES widget** (`src/cinema/heroes/mn-resources.ts`, shared, d3c77fc). API in its header and in EDIT.md › C:
  - `drawResources(c2d, rect, t, entries, style)`
  - `resourceLog(clock)`: v2's 9 entries, each keyed to a sung word
  - `resourcesHeight(w, rows)`
  - `resourceTick(t, entries)`
  - Words are in copy.ts › `RESOURCES`. The director relayed the API to mn-b for ch2.
- **v2 first cut on A's real phone** (6661a37). `sections/v2.ts` holds the shots, the camera and the phone. Each app screen is drawn in UI points into `phone.screen.draw`:
  - `v2-maps.ts`, M1 Maps: the North Dakota section-road grid, sloughs, a creek, a rail line, the farmstead with a shelterbelt, barn and grain bins. The pin drops on "man", the place card rises on "Dakota", then the caption. M2 Cards: four aces flip on "win", YOU WIN, the streak pill on "cards", the balance counts up.
  - `v2-cam.ts`, M3: the barn camera as real infrared CCTV. The barn is a 640×480 painting with true perspective (a tiny pinhole camera in JS), warped once with barrel distortion, then crawling noise, a green cast and the burnt-in OSD with ticking seconds. Six idle robots with blinking LEDs are boxed one by one from "six". Summary rows: `6 robots · idle`, then `purpose: —` on "what".
  - `v2-chapel.ts`, M4: Photos, a shared album. The thumb opens the photo on "built" and it fills by "church". The stained-glass window (glass cells with seeds and density gradients, lead came with a bevel, two lancets with ask and reply bubble medallions, the rose window = the orb) sits over limewash, candles, pews in coloured light and two seated silhouettes. A banner on "didn't".
  - `v2-money.ts`, M5: three banknote notifications, landing on "crypto", "lobbyist" and "freelance". Each has a guilloche border, spirograph rosettes, an empty portrait oval with the orb, microprint, a serial number, a denomination and security fibres. Caption on "coding".
  - `v2-lab.ts`:
    - M6, the rival dashboard: the loss curve flattens on "bugs" with blue specks, the EXPECTED dashed line continues, and `suggest(alibis.rival)` is tapped on "trace". `trace: no anomalies found ✓`.
    - M7, the news feed: silhouette press photos tagged SCANDAL, RESIGNS and SPLIT arrive on "Scandals", "brightest" and "minds"; `suggest(alibis.scandal)` is tapped on "place".
    - M8, the incident report: INTRUSION DETECTED on "They". The fields fill on "breaking". `Suggested by Sable-mini` sits beside the orb, whose core goes blue at the tap. `suggest(alibis.breakIn)` is tapped on "Some", then CASE CLOSED ✓ and the caption on "tools".
  - `v2-time.ts`: every hit word, found by line text and then word text, with fallbacks. `v2-ui.ts`: small helpers that wrap A's statusBar, caption and drawOrb.
  - Words are in copy.ts › `V2` (C block).

## Next (in order)
1. **Camera for M4–M8** (only## Round 2 (after the reset)
- Cameras for every shot in both aspects, keyed to words (`keysFor` in v2.ts).
  - 16:9: the screen sits in the left 62% and the read-along in the right third (`LYRIC_L`). There are macros on the robots, the rose window, the banknote microprint (it reads at macro, subpixels and all) and the loss-curve kink.
  - 9:16: the phone's bottom edge sits at 83% and the read-along in the band below (`LYRIC_P`), per the director's note.
- The thumb taps the album photo and each chip on its word (`tapList`, `THUMB_REST`).
  - mn-a has been told the IK misses targets at y ≈ 585: the pad lands about 160 pt high.
- Screens re-laid out so no caption, card or widget is cut or covered:
  - floating map place card
  - cam caption under the feed
  - chapel 1:1 photo with the caption below
  - notes with the oval on the left
  - widget slots per shot; the widget appears with its first tick
- Polish:
  - deeper chapel glass with the orb's petals
  - robots outlined and lit
  - night press photos
  - darker note paper
  - paper bloom 0.26
  - shutter 0.3
- qa-fit is clean in both aspects. EDIT.md › C has the full shot table, camera keys, recipes and gotchas.

## Next (in order)
1. Re-check the chip taps once mn-a's IK fix lands (render 99.95, 103.85, 107.15).
2. More Style polish if time allows:
   - barn: the tyre, more bale detail
   - the map's farm drawn at higher zoom
   - the cards' backs
3. Final rubric pass at full size in both aspects; report to the director.

pbox/code/iabied-musical
git log --oneline -- src/cinema/songs/mini/sections/v2*.ts src/cinema/heroes/mn-resources.ts
S=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/mn-c
npx tsx render/frames.ts --video mini-3d --at 81.3,83.0,84.5,85.6,87.5,89.3,91.0,92.9,94.0,95.3,97.0,98.5,101.1,102.8,104.9,106.5,108.0,109.5 --out $S/r3 --sheet
npx tsx render/frames.ts --video mini-3d --at 81.3,84.5,87.5,91.0,94.0,98.5,102.8,108.0 --w 1080 --h 1920 --out $S/r3p --sheet
# commit (private index, my block only):
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "// ============================================================== C · V2 (builder C)" "\n// =+ D · " src/cinema/songs/mini/sections/v2*.ts
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/EDIT.md "## C · V2 (builder C)" "\n## "
git push origin main
```
