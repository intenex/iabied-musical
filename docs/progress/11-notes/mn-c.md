# mn-c (builder C): No. 11 v2 + the RESOURCES widget: resume note

Wrapped up 2026-10-03 for the usage-window reset. Everything below is committed and pushed (HEAD at wrap: 6661a37).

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
1. **Camera for M4–M8** (only M1–M3 have moves; the rest use a static `aim(…, 900/700)`). In 16:9, push into the region that matters. M5: track the newest note, macro on the microprint around "lobbyist", pull back on "coding task" to show the stack and the widget ticking. M6: tilt from the chart down to the chip for the tap on "trace". M8: close and dark, then pull back to the phone in the hand at about 109.6 for ch2.
2. **Thumb**: aim at each `suggest()` layout's chip for its tap (`phone.tapAt(t, [{x: chip centre, y, t: tTap}])`, with tTap added to `taps`). M4 taps CHAPEL_TAP on "built". Right now the thumb only hovers at (330, 760).
3. **Layout clashes seen in the r2 portrait frames**:
   - The RESOURCES widget covers the caption and headlines on rival, news and report. Move it per shot in `WIDGET_AT` (v2.ts), or shorten it to 1 row.
   - The chapel banner is translucent over the album header, so put an opaque backing under it.
   - A's fingers wrap the left edge at pt x < 60, y 560–700. Keep content clear of that area. The money notes' app and title text currently sit under a finger: move the text block right of the oval.
4. **Lyric zone**: in portrait, set `place: 0.86` and keep screen content above pt 700. In 16:9, choose per shot (the maps place card already uses 'high').
5. **Medium polish (Style row)**:
   - Notes: darker paper (they bloom white); stronger, crisper engraving lines; engraved hatch inside the numerals; a luminous oval glow, not the muddy multiply.
   - Robots: more detail (panel lines, hands, joints).
   - Barn bales: less blobby.
   - Map: maybe sparser pivots.
6. **Grade per shot**: the room (ROOM_GRADE) versus inside the screen (cleaner). Bloom on white notes.
7. **QA**:
   - `npx tsx render/qa-fit.ts --video mini-3d --from 80.8 --to 110.7`, both aspects
   - `render/qa-contact.ts` around each tap
   - three or more review rounds at full size against `docs/img/bar/` and `ref/styles/`
   - EDIT.md › C: the shot table, recipes and constants

## Resume commands
```bash
cd /Users/intenex/Dropbox/code/iabied-musical
git log --oneline -- src/cinema/songs/mini/sections/v2*.ts src/cinema/heroes/mn-resources.ts
S=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/mn-c
npx tsx render/frames.ts --video mini-3d --at 81.3,83.0,84.5,85.6,87.5,89.3,91.0,92.9,94.0,95.3,97.0,98.5,101.1,102.8,104.9,106.5,108.0,109.5 --out $S/r3 --sheet
npx tsx render/frames.ts --video mini-3d --at 81.3,84.5,87.5,91.0,94.0,98.5,102.8,108.0 --w 1080 --h 1920 --out $S/r3p --sheet
# commit (private index, my block only):
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "// ============================================================== C · V2 (builder C)" "\n// =+ D · " src/cinema/songs/mini/sections/v2*.ts
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/EDIT.md "## C · V2 (builder C)" "\n## "
git push origin main
```
