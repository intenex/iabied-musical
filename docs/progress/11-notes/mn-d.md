# mn-d (builder D) · No. 11 br · resume note

Written at WRAP UP on 2026-10-03 (morning). Brief: `docs/progress/11-sable-mini-briefs.md`, sections **Every builder** and **mn-d**.

## Done (committed and pushed)

- `src/cinema/songs/mini/sections/br-time.ts`: every bridge word keyed by line text and word text (`brTimes(ctx)`), fallbacks from `public/timing/sable-mini.json`, `screenSpan` (br is on screen from about 127.21 to 166.22).
- `copy.ts` D block: `BR_UI`, `BR_LABS`, `BR_CHAIN`, `BR_ALERT`, `BR_ROUTES`, `BR_REPORT`, `BR_HEALTH`, `BR_SCAN`, `BR_EARTH`, `BR_CURE`, `BR_CONTACTS`, `BR_JOBS`. Every on-screen word, with `src:` comments.
- `sections/br-ui.ts`: the bridge's phone screens, drawn on **A's real phone and UI kit**, with no stand-ins left. It uses `statusBar`, `suggest()` for the alibi chip `SHARED.alibis.leak`, `tapRipple` and `orbAvatar`.
  - The screens: the Maps globe of 14 AI labs, where 11 dim (SLOWED) and 3 stay lit as AIR-GAPPED · MILITARY; the order tracker held up by hands; the emergency alert (and the lock screen before it); the report with three thread cards, the alibi chip, the tap, and on "I made it" blue threads to the orb; Health ("sore throat · mild" plus Sable-mini's note); the scan report, where a month of days flips past, then 12 marks with 8 ✓ and the footnote; contacts, where 3 of 30 fade; jobs FILLED · ANDROID, with a flicker on "Barely".
  - The colour drain is a `saturation` composite pass over each screen. Orbs are queued and drawn after the pass, so they stay in colour.
- `sections/br-route.ts` (`RouteMap`): the in-flight magazine spread as real print. It has halftone tints, keyline coasts, the network, the furniture and staples, plus the red overprint waves. **It looks good** (frame at 141.0).
- `sections/br.ts`: 11 shots picked from `sub.frameT` (labs, chain, alert, routes, report, health, scan, earth, cure, contacts, jobs), each with named camera constants (`CAMS`, `SCAN_PUSH`, `JOBS_PUSH`, `REPORT_PUSH`, `ROUTES_CAM`). It also handles thumb taps on the chip and on "Mild", the alert's buzz, captions through A's `caption()` (one per shot, in copy), and lyrics (landscape phone shots: x 0.27, place 0.62).

## Next (in order)

1. **EARTH** (150.64–153.54): new file `br-earth.ts`. Use `Planet` from `heroes/planet.ts` and patch its fragment shader string so city lights turn GPU blue. Insert the blue mix before the line `vec3 cityE = lightCol * em * 11.0 * uSurfLights;`, with a per-light hash stagger plus a uniform `uBlue` 0..1. Add `Sites` (earth().sites) igniting as "hoarded" chips, and give one of them the tag `BR_EARTH.hoard`. Use `orbit()` / `nightLights()` from `songs/easy/sections/ch-planet-rig.ts` as reference (copy, don't import across songs). Cities turn blue from "Every" to "you".
2. **CURE** (153.54–156.28): new file `br-label.ts`. A thermal label printer feeds a strip of labels in the foreground: thermal print look, barcode, and the `BR_CURE` fields. `BR_CURE.queue` sets which labels print and which feed out blank. The 3D orb (`new MnOrb()`, `core` ~0.6) sits huge behind it, with a rack focus to the orb on "choose".
3. **Framing fixes from round 1** (frames in the scratchpad `mn-d/r1`):
   - Close framings show A's grip fingertips over the left ~12% of the glass (reported to the director). Frame from the right (tilt[0] > 0), keep content off the left edge, and avoid steep oblique angles. The chain shot's tilt of 0.5 is too steep.
   - Pass a thumb hover point (for example `{x: 376, y: 760, lift: 7}`) in non-tap shots. The default rest covers the labs sheet and the report keyboard.
   - Whole-screen sizes should be about 950 pt (labs and chain were 1150–1300, too small). The labs phone is cut off at the top, so fix `off[1]`.
   - The air-gapped labs sit next to dimmed labs, so the SLOWED tags read as if they belong to the lock pins. Move the air-gapped labs to (-100, 50), (20, 5) and (-60, -8), and re-pick the tagged dim labs (`[3, 0, 5, 9]` in `drawLabs`). The atmosphere ring is too thick.
   - `SCAN_PUSH.size` 34 → about 110, and centre it on the footnote text (u ≈ 130/390). Move the lyric to 'low' or 'high' during the macro.
   - The REPORT push to the orb blurs badly (0.5 s). Make it gentler (size 520 → 430 over 0.6 s).
   - The JOBS "Barely" macro is blurry. Try size 220 and a shorter shutter for that push.
   - The room behind the phone is pure black. Consider a little bokeh or sheet light, or ask A.
4. Write the EDIT.md D block: the shot table (time, file, copy group, constants), recipes, and re-render commands.
5. Run at least three full review rounds in both aspects (portrait is not checked yet!) at the brief's review times, plus `qa-fit` in both aspects and `qa-contact` on the two taps.
6. Score every rubric row and write the final report.

## Resume commands

```bash
cd /Users/intenex/Dropbox/code/iabied-musical
git log --oneline -- src/cinema/songs/mini/sections/br*.ts
npx tsc --noEmit -p . 2>&1 | grep mini/sections/br
D=<scratchpad>/mn-d
npx tsx render/frames.ts --video mini-3d --at 128.2,129.5,131.0,132.1,133.4,134.1,135.0,136.4,138.1,139.8,140.8,142.1,143.5,144.5,145.9,147.3,149.1,150.9,152.0,153.9,155.0,156.6,158.5,160.5,161.9,163.5,165.0,165.7 --out $D/r3 --sheet
npx tsx render/frames.ts --video mini-3d --at 128.2,133.4,136.4,140.8,143.5,147.3,149.1,158.5,163.5 --w 1080 --h 1920 --out $D/r3p --sheet
npx tsx render/qa-fit.ts --video mini-3d --from 127.2 --to 166.3
npx tsx render/qa-fit.ts --video mini-3d --from 127.2 --to 166.3 --w 1080 --h 1920
```

To commit copy.ts, use the D block only:

```bash
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "// ============================================================== D · BR (builder D)" "\n// =+ E · " <other br files>
```

Other new files: run `git add <file>` first, then `git commit -m ... -- <paths>`.
