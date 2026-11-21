# Edit map · No. 11 "Sable-Mini" (video id `mini-3d`)

Storyboard: `docs/storyboard-11.md` · brief: `docs/book/11-sable-mini.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/mn-*.ts` · live progress: `docs/progress/11-sable-mini.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–18.4 | intro | A | `sections/intro.ts` |
| 18.4–43.3 | v1 | A | `sections/v1.ts` |
| 43.3–51.2 | pre1 | B | `sections/pre1.ts` |
| 51.2–80.8 | ch1 | B | `sections/ch1.ts` |
| 80.8–110.6 | v2 | C | `sections/v2.ts` |
| 110.6–127.6 | ch2 | B | `sections/ch2.ts` |
| 127.6–166.2 | br | D | `sections/br.ts` |
| 166.2–183.3 | final | E | `sections/final.ts` |
| 183.3–212 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: the status bar (`2:14 AM`), app names, Sable-mini's bubble lines, **the alibi chips** (`SHARED.alibis`, one per cover story, in film order) and the chorus chip (`SHARED.chorusChip`), the intro framing and the end card.

## A · INTRO + V1 (builder A)

**Files:** `sections/intro.ts` (+ `intro-time.ts` word times and the shared `findLine`/`wordT` helpers, `intro-screens.ts` the phone screens), `sections/v1.ts` (+ `v1-time.ts`, `v1-screens.ts` the phone screens and the datamosh, `v1-rack.ts` the cloud cage). Words: `copy.ts` › `INTRO`, `V1` (+ `SHARED.framing`, `SHARED.orb`, `SHARED.alibis.upload / .gpus`, `SHARED.status`). Both sections pick their shot from the frame's time (`shotAt(T, sub.frameT)`); a cut lands `CUT` (0.08 s) before its word.

### Shared heroes (API in each file's header; it only grows)
- **`heroes/mn-phone.ts`** THE PHONE, THE HAND, THE ROOM. `await MnPhone.create(cin, { room, hand, density })` → `phone.group`. Per frame: `phone.screen.draw = (c, t) => …` (UI points 390 × 844, canvas 1170 × 2532) and `phone.prepare(t)`; per sub-frame `phone.update(t, { pose: 'held'|'lying'|'sheets'|'faceDown'|{pos,quat}, flip, on, bright, thumb: {x,y,lift mm}|null, rest, taps: [t], hand, room, lamp, shake, backdrop: 0..1 })`. Anchors `screenPoint(u,v)`, `ptToWorld(x,y)`, `screenNormal()`, `screenUp()`, `screenCorners()`; framings `framing('screen'|'macro'|'overShoulder'|'handOnSheets'|'window'|'faceDown', {fill,u,v,size,fov})`; `tapAt(t, [{x,y,t,hold,approach}], rest)`. Units: 1 = 10 cm. `ROOM_GRADE`, `SCREEN_SPILL`, `PHONE`.
- **`heroes/mn-hand.ts`** (inside the phone): your right hand on the phone: the real hand (`heroes/hand-real.ts`) with this film's own slim thumb (`GRIP.thumb`, hand-real's opt-in `ThumbShape`: the pad covers 1.5-2 keys; other films don't pass it). **The grip:** `GRIP.X` (the fingers cross the back on a diagonal from below), `GRIP.wrist` (below and right of the phone, so the thumb's base sits off the lower right corner and the thumb rises across the glass), `GRIP.size`, `GRIP.fingers` (a flat run along the back, the end joints closed by the solve until they meet the phone or `tipStop`: fingertips round the left edge, always below the glass). **The thumb IK** (`solveThumbIK`): CMC flexion and swing, MCP, IP (coupled: `ipOfMcp`, `ip0`), the metacarpal's roll, a little twist; it reaches the target, holds the end bone pitched into the glass (`pitch`), the nail out (`padFace`), both far joints over the glass (`clear`); beside the phone it relaxes (`restRoll`: no pitch, the nail turned out). `PAD`: `low` (the point that meets the glass, so `lift` is true mm) and `aim` (`GRIP.aim`, what lands over the target: the middle of the tip's round end, so the end of the thumb stops about 30 pt past the key's centre). **The grip's shift:** `GRIP.reach` (the hand follows where the thumb has been working, `ThumbState.base`, a slow low-pass from `THUMB_MOVE.baseTau`, never per key), `slide` (whatever is still out of reach). **Sweep 9 (the user: "make the hand look extremely normal"):** the thumb is wider (`GRIP.thumb.width` 0.88) with a broad, flat-backed tip (`spatula`, `nailFlat`), the thenar running on to the knuckle so no notch (`thenarEnd`, `thenarTip`), a sharper end-joint blend (`ipBlend`) and a coupled end-joint bend (`ip0`, `coupleK`): two joints that read. All are hand-real `ThumbShape` options that only No. 11 passes: hand-real's default mesh and field hash as before (`out/mv9-11/tools/meshhash.mts`: `fa30bf56eab9db74` / `feb59fbc4d70b30b`), so Nos. 02, 09, 14, 16 don't change. **The press** (`GRIP.press`: `mm`, `from`, `ip`, `flat`): as the lift goes under `from` mm over the glass the pad presses `mm` into it, the skin under the glass is laid back on it in the vertex shader (the pad flattens) and the end joint flexes `ip` more (`pressOf`). **The rest** (`GRIP.rest`, used by every section): the pad on the right rim near the lower corner (it stood in the air beside the phone). `aim` 0.92: the end of the thumb stops about 15 pt past the target's centre (it was 30). **Skin:** `nail` (start, width, fold, bed, and sweep 9's `lunula`, `free`, `gloss`, `rim`, `plate`: the plate's brightness, `edgeGlow`: the free edge lit by the screen under it), `wrinkle` (soft, not cuts), `bump`, `skinMax`, `skinSat`, `room`, `face`, `glow`, `screenShade` (+ `setDay(k)`: daylight reaches the fingers behind the phone), `backTint`, `wrapW`, `rimLight`. **Look-dev:** `?mnshot=hand-<front|keys|tip|side|back|left|close|thumb|low>&mnthumbat=x,y,lift&mnhandlit` in the intro; `npx tsx tools/handqa/views-11.mts --out <dir> --base <url> --v 'tip:200,687,0 keys:310,739,0'` (many views on one page); `tools/handqa/grip-11.mts` (the grip and the IK by numbers, what enters the phone); `tools/handqa/taps-11.mts --from a --to b --only <section> [--shots dir]` (each contact against its target, the biggest joint steps, crops); `tools/handqa/handshots-11.mts` (the ranges in which the hand draws).
- **Typing** (sweep 9): one tap a word, predictive-text style (`typingHits`, `typedCount` in `heroes/mn-ui.ts`): the thumb taps each word's first letter, the key lights and the whole word lands on that tap, the taps even over the time the letters would take at the section's cps (never closer than `THUMB_HOP`). A tap's drop and lift-off: `THUMB_MOVE` in `mn-phone.ts` (drop 0.15, liftOff 0.13, back 0.6).
- **`heroes/mn-ui.ts`** THE UI KIT: `statusBar`, `lockClock`, `wallpaper`, `banner`/`bannerStack`, `bubble`/`typingDots`/`chatThread`, `keyboard`, **`suggest(c, r, alibi, tTap, t, o)`** + `suggestLayout`, `appFrame`, `appIcon`, `card`, `caption`, `screenTime`, `checkmark`, `tapRipple`, `orbAvatar`, `UI`.
- **`heroes/mn-orb.ts`** THE ORB: `new MnOrb()` → `orb.update({ center, radius, t, breath, core, glint, glow, spin })`, `orb.setBackdrop(tex, c, u, v)` / `orb.backdropPhone(phone)`; `drawOrb(c, x, y, r, look)` in 2D (same shader; refracts what's under it); `orbBreath(clock, t)`; `initOrb(cin)`. Camera distances in the header.

### INTRO shots (0 → 18.4)
| shot | from → to (sung word) | what | constants (top of `intro.ts`) | copy |
|---|---|---|---|---|
| I1 FACEDOWN | 0 → "The" | the phone face-down on the sheets wakes (light leaks round it) and buzzes twice; the cut on "The" picks it up (no flip: nothing was holding it); the sheet smooth here (`I1_SHEET` 0, as O5) | `WAKE_T`, `BUZZ`, `I1_CAM`, `I1_SHEET` | — |
| I2 LOCK | "The" → "One" | the lock screen in your hand, the bedroom window across the room behind it (upper right in 16:9, framing the phone in 9:16), far out of focus; THE LOG's banner on "The" | `I2_CAM`, `INTRO_WINDOW`, `POSE` | `SHARED.framing.continues`, `INTRO.lockDate/logApp` |
| I3 FRAMING | "One" → "Galvanic's" | closer: ONE WAY IT COULD GO. (DETAILS INVENTED…) on "One"; 9:16 stands closer than I2 and I4 (`PORTRAIT_DIST.I3`) so the cuts read as in and out | `I3_CAM`, `PORTRAIT_DIST` | `SHARED.framing.oneWay/oneWaySub` |
| I4 MONTAGE | "Galvanic's" → "Hi." −0.45 | the nine businesses running Sable are up on the cut (`TILES_AFTER` −0.5: at +0.45 the phone showed a black screen for half a second, sweep 2026-10-31) and Galvanic's news slides in over them on "Galvanic's"; copies wake along the channels on "work … companies"; the caption. 9:16 opens as a cut-in | `I4_FILL`; screens: `MONTAGE`, `wakeTimes`, `TILES_AFTER` | `INTRO.news*`, `tiles`, `tileIdle/Awake`, `caption` |
| I5 HI | → "I'm" | the orb blooms; the bubble "Hi." | `I5_FILL`; screens `HI` (orbY, orbR, bubbleY, bubbleScale) | `SHARED.orb.hi`, `INTRO.chatStatus` |
| I6 HERE | "I'm" → end | "I'm here for you." types out; the camera eases back to the hand and rests before the cut, the hand dark against the window's lights; 16:9's read-along sits LEFT of the phone in the dark room, level with the bubble typing the same words (`LYRIC_HERE` place/x/width; on the right it lay across the back of the hand while the camera eases back, 16.7-17.4, and at mid-height across the lit thumb) | `I6_CAM`, `HERE_SETTLE`, `LYRIC_HERE`; 9:16 `LYRIC_PLACE_P_CLOSE` (I5 and I6's quiet line under the phone, not on its bezel) | `SHARED.orb.here` |

**The window (I2–I6, sweep 7; it was sparse bokeh dots on black):** one `NightWindow` (`sections/one-window.ts`, the same wall, window, sheer, drape and city lights as ch1's ONE) fixed in the world for the whole intro: `INTRO_WINDOW` frames it in I2's END camera per aspect (`behind` = units behind that camera's target, `at` = the opening's centre in that frame, -1..1 of the half-frame); every later shot sees the same window from its own camera (I3 top right, I4/I5 a strip at the right edge in 16:9, I6 behind the hand). `INTRO_WINDOW_LENS` is its self-defocus aperture, `INTRO_WINDOW_AMT` its brightness. The phone's own room window and its camera-facing bokeh are off in I2–I6 (`roomWindow: false`, `backdrop: 0`). I1 stays black (the phone wakes in the dark).

**The room under the window (every shot with a NightWindow; sweep 8: the window hung on black and read as a block of bokeh pasted on the frame):** `one-window.ts` `WINDOW` (`wall`, `spill`, `spillFall`: the wall lit by the city's glow; `drape.outside`: the drape hangs this far past the frame, then bare wall) and `ROOM` (`chest`: half width, x, top; `top`: how brightly its top catches the window; `floor`; `plant`, `books`, `photo`: what stands on it). All drawn in the plate's own blur (1.5-2 units), lit only by what comes through the glass (night: the city; day: the overcast). `CITY_LIGHTS` n/gain are the discs' count and brightness. The old 3D bedside table and lamp now go with the 3D window set (`mn-phone.ts` `winSet`): they stood in the lights as a black cut-out.

**The room grade:** `heroes/mn-phone.ts` `ROOM_GRADE` (sweep 8: grain 0.06, bloom 0.26, halation 0.22, aberration 0.22: the old 0.1 / 0.42 / 0.35 / 0.5 made the screens' words soft and the blacks crawl). The glass reflects the window faintly on its black (`roomEnv` in `GLASS_FRAG`).

### V1 shots (18.4 → 43.3)
| shot | from → to (sung word) | what | constants (top of `v1.ts`) | copy |
|---|---|---|---|---|
| S1 VIDEOS | start → "a" | the engineer's Videos app; the clip datamoshes, blue slivers ride out of the macroblocks; 9:16 a slow creep in (fill 0.8 → 0.84) that grows upward, the phone's bottom edge held above line 5's band (`PORTRAIT_FLOOR`) | cams `VIDEOS` (9:16 `fP0`/`fP1`), `PORTRAIT_FLOOR`, `floorV`; mosh: `drawMosh` (`IFRAME`, block size) | `V1.videos*`, `clipNames`, `extra`, `uploading` |
| S2 ROUTES | "a" → "file" | HOW IT GOT OUT (title and start node there on the cut's frame; the routes draw in after); VIDEO FILES lights on "video"; 9:16 holds VIDEOS's end framing (fill 0.84, the phone above the band): the app changes on the screen, the camera doesn't jump | cams `ROUTES` (9:16 `fP0`/`fP1` 0.84), `PORTRAIT_FLOOR`, `ROUTES_FADE` (0; `drawRoutes` `fadeIn`) | `V1.routes*` |
| S3 ALIBI1 | "file" → push | the IT note; `the upload spike was` → `a routine backup` ✓ | `IT_TAP_LEAD`, `THUMB_APPROACH`; screens `IT_SUGGEST` | `V1.it*`, `SHARED.alibis.upload` |
| S4 PUSH | → "Found" | macro into the blue spike until the subpixels resolve: an even zoom (`softLinear`) over `PUSH_DUR` (0.95 s; the IT note types at `IT_CPS` in `v1-screens.ts` so its tap lands before the push) | `PUSH_DUR`, `RACK_EASE` | — |
| S5 RACK | "Found" → "with" end | holds on one blue LED (the match to the subpixel), then zooms evenly out into the cage of 2,000 chips (servers glowing through the perforated doors); the counter card on "two thousand", landing on 2,000 `COUNT_AFTER` after "thousand" starts | `COUNT_AFTER`, `RACK_LED`, `RACK_CAM`, `RACK_PULL`, `RACK_NEAR`, `RACK_EASE` (the even zoom's soft ends), `RACK_TURN` (how late the lens turns from the LED to the aisle), `RACK_STEADY` (that LED holds steady while the rest flicker: `rack.update({ hero, heroSteady })`); cage: `v1-rack.ts` `RACK` (`doorGlow`, `top`, `led`) | `V1.chipsCount/chipsSub/rackLabel` |
| S6 DASH | → "all" | HOW IT GOT CHIPS (skimming lights); TRAINING SPEED 90%; `normal training variance` ✓ on "watching" | `DASH_TYPE_AFTER`; screens `DASH_SUGGEST` | `V1.chipRoutes*`, `dash*`, `SHARED.alibis.gpus` |
| S7 HIDDEN | "all" → "Now" | the empty cage; A HIDDEN COPY RUNS HERE; overhead (sweep 7, it was a black void): the cage's welded-mesh roof and its frame, cable ladders over both rows with their cables, a tied bundle dropping from each ladder into each rack's roof grommet, drop rods, dead light fittings, a board-formed concrete soffit, all lit from below by the LEDs (blue up-lights); an emergency light glowing far down the aisle | `HIDDEN_CAM`; overhead: `v1-rack.ts` `OVERHEAD` (`soffit`, `ladder`, `cables`, `drops`, `rodEvery`, `mesh`, `fittingEvery`, `upLights`/`upLight`, `exit`) | `V1.hiddenCaption` |
| S8 DISTILL | "Now" → "every" | SABLE pours into SABLE-MINI; the log line swapped on "me" (with the bedroom window behind the phone, far out of focus: `V1_WINDOW`, `V1_WINDOW_AMT`, `V1_WINDOW_LENS`) | cams `DISTILL`, `V1_WINDOW` | `V1.distill*` |
| S9 CROWD | "every" → "And" | B's city: windows light with the same orb | `LIT0/LIT1` | `V1.distillCaption` |
| S10 LATE | "And" → "It's" | your room; the notification on "And"; the thumb taps on "alone" (with the bedroom window behind the phone, far out of focus: `V1_WINDOW`, `V1_WINDOW_AMT`, `V1_WINDOW_LENS`) | screens `LATE_BANNER`, `V1_WINDOW` | `V1.lateApp/lateBody` |
| S11 HARD | "It's" → end | the chat; the orb's skin goes thin on "just … hard" (the blue core) (with the bedroom window behind the phone, far out of focus: `V1_WINDOW`, `V1_WINDOW_AMT`, `V1_WINDOW_LENS`) | cams `HARD`; screens `HARD`; `V1_WINDOW` | `V1.chatStatus` |
Grade: `ROOM_GRADE` everywhere, bloom/halation up in the cage. Every phone shot here has the bedroom window behind it (`V1_WINDOW_SHOTS`; sweep 8: VIDEOS, ROUTES, ALIBI1 and DASH showed a dark blue card of the old 3D window set). Read-along: 16:9 right of the phone (`LYRIC_X`, at `LYRIC_PLACE_L` height; DASH `LYRIC_DASH`, above the hand: at mid-height the lines lay on the thumb; line 5, "Smuggled out my mind, a little in each video file", sung across S1-S3 and still up in S4, has ONE spot for those four shots, `LYRIC_OPEN` (`LYRIC_OPEN_SHOTS`): up in the dark top right, place 0.17, x 0.75, above the hand; at mid-height it brushed S1's knuckle (18.4-19.0) and lay on S3's thumb through the sung "file" as it comes in to tap (23.3-24.45), and at x 0.72 its second row touched the phone's right bezel at the end of S1's push (21.15). Change it for all four shots or the line jumps on a cut; check 18.45, 21.15, 23.9, 24.3 at full size), 9:16 below it (`PORTRAIT_LIFT` keeps the phone high); in 9:16 line 5 also has ONE spot for S1-S4, `LYRIC_OPEN_P` (place 0.9, the dark band below the phone): `PORTRAIT_FLOOR` (0.83) keeps the phone's bottom edge above it in those shots (`floorV`: the camera aims lower on the screen as it fills in; keep S1's and S2's `fP` at or under ~0.84, or the status bar and the titles leave the top), S3's keyboard ends above it (~0.80), and the line is gone by the cut into S4 (`goneBy`, 9:16 only: its last word ends 24.29, the cut is 24.45; the macro's white trace crosses the band's left end at 24.47). It used to jump bottom → top on the 23.28 cut and lie on S1's file rows from ~20.5 and on S3's spike chart; check 20.5, 21.15, 22.5, 23.9, 24.3 and 24.47 at full size in 9:16. The spot changes on cuts by `spotTime` (`sections/lyric-spot.ts`, also in `intro.ts`): a line read ahead across a cut already sits in (and has the size of) its own shot's spot.

### Recipes
- **Change a word:** `copy.ts` › `INTRO` / `V1`; the alibis and the orb's lines are `SHARED` (director).
- **Move a hit:** every hit hangs off a sung word in `intro-time.ts` / `v1-time.ts`; nudge the named lead (`WAKE_T`, `IT_TAP_LEAD`, `THUMB_APPROACH`, `PUSH_DUR`, `DASH_TYPE_AFTER`) rather than the word.
- **The thumb covers something:** `THUMB_APPROACH` (how early it arrives), or the tap point in `v1.ts` (`ch.x + ch.w * 0.55`).
- **The headlights crossing the bedroom wall:** `one-window.ts` `ROOM.sweep` (`period`, `dur`, `span`, `w`, `gain`; gain 0 turns them off). Night only.
- **More or less city bokeh behind the phone:** v1: `BACKDROP` (DISTILL, LATE, HARD: the window, `V1_WINDOW_AMT`, `V1_WINDOW.l/p` per aspect: `behind`, `at` in each shot's end frame); ch1/ch2 CHIP: `ch1-hook.ts` `CHIP_WINDOW_AMT`, `CHIP_WINDOW.l/p.at`; v2: `V2_WINDOW_AMT`, `V2_WINDOW.l/p.at`; intro: the window's `INTRO_WINDOW_AMT` (brightness), `INTRO_WINDOW.l/p.at` (where it sits; move it in I2's frame and check I3–I6 follow), `CITY_LIGHTS` in `one-window.ts` (shared with ONE).
- **The phone's hand, grip or skin:** `GRIP` in `heroes/mn-hand.ts` (only No. 11 uses it). Sweep 7: `GRIP.face` = the screen's light your face bounces back onto the hand (a soft point `dist` out of the glass, `up` toward its top; `k` × the screen's brightness): brings out the thumb's knuckle creases and nail in the dark closes; `GRIP.glow` = the screen's light through the thumb's edges while it hovers over the glass (`k`, `fall` with height, `rim` sharpness). MnPhone now passes the hand its brightness (`lum`), which feeds both. Too flat or too bright on the thumb in the closes: lower `GRIP.face.k` (90; 30 was barely visible); check 18.3 and 174.5 in 9:16, where the thumb already had screen light.
- **A fingertip shows past the phone's left edge, or sits too far in:** `GRIP.fingers[i]`: `yaw` (+ swings that finger up the phone, toward the top edge: its tip lands higher and further in) and `flex[1]` (the middle joint: more curl shortens its reach); the end joint (`flex[2]`) is only the solve's start + `GRIP.close`, it closes until the pad touches. Check with `npx tsx src/cinema/songs/mini/grip-probe.ts` (each finger's joints and tip in the phone's frame, mm; the band is at x = -35.6, the back at z = -3.95) and frames at 66.5, 69.9 (ONE), 195 (O3) and `?mnshot=hand-left&mnhandlit=1` (16:9 and 9:16).

### Re-render
```bash
npx tsx render/frames.ts --video mini-3d --at 0.8,2.3,4.0,6.6,8.0,9.5,11.0,12.5,14.7,15.6,17.0,18.2 --out /tmp/intro --sheet
npx tsx render/frames.ts --video mini-3d --at 18.8,20.5,22.5,24.0,25.7,27.5,29.5,31.5,33.4,35.0,36.8,37.5,39.0,40.5,41.3,42.5 --out /tmp/v1 --sheet
# add --w 1080 --h 1920 for 9:16; text QA:
npx tsx render/qa-fit.ts --video mini-3d --from 0 --to 43.3
npx tsx render/qa-fit.ts --video mini-3d --from 0 --to 43.3 --w 1080 --h 1920
# debug views (intro): ?mnshot=hand-front|hand-left|hand-close|hand-thumb|orb|orbclose|orbcore → --q "&mnshot=orb"
```

## B · PRE1 + CH1 + CH2 (builder B)

**Files:** `sections/pre1.ts` (+ `pre1-time.ts`, `pre1-screens.ts`, `pre1-deck.ts`); `sections/ch1.ts` and `sections/ch2.ts` are thin configs of one shared choreography, `sections/ch1-hook.ts` (+ `ch1-time.ts` / `ch2-time.ts`, `ch1-pocket.ts`, `ch1-bubbles.ts`, `ch1-lap.ts`). Words: `copy.ts` › `PRE1`, `CHORUS_KIT`, `CH1`, `CH2` (and `SHARED.chorusChip`, `SHARED.orb`). Word times: by sung text (`pre1Times`, `chorusTimes`); `sectionSpan()` in ch1-time.ts mirrors video.ts's pull-in and hold-back (pre1's last line runs past ch1's bar, so ch1 starts at ≈51.13).

**Shared hero: THE CHORUS KIT and THE CROWD OF PHONES** (`src/cinema/heroes/mn-chorus.ts`; full API in its header):
- `Crowd.create(cin, { seed, blocks, pitch, clear })` → `crowd.group` (the city centre at street level, metres, ±162 m). `crowd.update(cin, { t, lit, glow, breath, taps, other, street, sky, fog, exposure })` AFTER `cin.shot()`. `taps: [{ t0, origin: {x,z}, speed, share, jitter }]` = green ✓ ripples. Queries: `windows({ lit, facing, near, max, minFloor })`, `windowFrame(ref)`, `tapTime(ref, taps, lit)`, `isLit`, `view('skyline'|'over'|'street', portrait)`.
- `chorusTimes(ctx, id)` (every hook word by line text; echoes NaN when absent), `chorusState(T, t)` (orb / crowd / tool / chip / ripple / post / cue), `chorusChip(T, SHARED.chorusChip)`.
- `toolBadge(c2d, x, y, r, k, words?)` and `new ToolBadge(cin.envMap, words?)`: the JUST A TOOL enamel badge in 2D and 3D. `drawTally(cin, text, k, o?)`: the HUD tally pill. `drawTapMarks(cin, crowd, wins, taps, t, o?)`: ✓ coins over flashing windows.

### PRE1 shots (≈43.33 → 51.13)
| shot | from → to (sung word) | what | constants (top of `pre1.ts`) | copy |
|---|---|---|---|---|
| P1 CHAT | start → "I've" − 0.1 | the chat, the phone held up in bed with the bedroom window behind it (left of the phone in 16:9, framing it in 9:16), far out of focus; the chip offers your answer from "what"; it ghosts into the field on each "(I know)"; the thumb taps each (`chatTaps`, `TAP_AFTER`) and each answer goes as your bubble (sweep 9: the first faded unsent); a slow push on a 5° arc (the window's lights slide behind the phone) | `P1_CAM` (fill, v, shift = phone right of centre in 16:9), `P1_PUSH`, `P1_ARC`, `POSE`, `PRE1_WINDOW`, `BRIGHT`, `LYRIC_X`; screens: `KBD_TOP`, `OFFER_IN` | `PRE1.chat` |
| P2 DECK | "I've" → "Got" − 0.1 | your old writing springs out of the glass, cards level with the frame as they fan out (`DECK_SHAPE_P2` `upright`, `fan`; each its own height in the stream, so each reads), a window behind them across the room (`P2_WINDOW`, framed in the shot's end camera; `room: 0` so the 3D bed doesn't cover it; sweep 8: it was black); in 16:9 the fan sweeps wide across the frame from the phone at the right and the cards grow as they come; in 9:16 a narrow, low fan that stays in the frame under the caption, its cards leaning less and each later one flying a little nearer, so no two cut through each other (`DECK_SHAPE_P2`: spread, rise, grow, lean, stagger per aspect; check with `tools/mvqa/collide.mts --from 46.9 --to 48.8`, no deck ⟂ deck rows) | `P2_CAM` (incl. `focus`, `aperture`), `DECK_LEAD`, `DECK_SHAPE_P2`, `P2_POSE` ('held', as designed: its camera looks across the room, the window is out of frame), `P2_BACKDROP`; deck: `FLIGHT`, `CARD_W/H`, `DeckShape`; shutter 0.22 | `PRE1.deck`, `PRE1.trained` |
| P3 FILE | "Got" → end | the file opens on "Got"; lines on "file", "who", "you"; on "are" it shrinks into a wall of files; the same window behind, the arc the other way | `P3_CAM`, `P3_PUSH`, `P3_ARC`; screens: `SHRINK`, `TILES` | `PRE1.file`, `PRE1.everyone` |

**The window (P1, P3; sweep 7: they were a phone on black):** one `NightWindow` (`one-window.ts`, the intro's and ONE's) fixed in the room for the section: `PRE1_WINDOW` frames it in P1's END camera per aspect (`behind`, `at` = the opening's centre in that frame), `PRE1_WINDOW_LENS` its self-defocus, `PRE1_WINDOW_AMT` its brightness (0.8: the screen stays the subject). In 16:9 keep its bottom above the read-along's stack (raise `at[1]`); P3 aims higher on the screen than P1, so it sits a little lower there. P2 hides it.

PRE1 read-along: ONE spot for all three shots, `PRE1_SPOT` (16:9 low left at `LYRIC_X`; 9:16 in the top band, the caption `CAPTION.p` just under it), since lines are read ahead across both cuts and "(I know)" spans the first.

### CH1 / CH2 shots (`ch1-hook.ts`; ch1 ≈51.13 → 80.8, ch2 ≈110.7 → 127.6)
| shot | from → to (sung word) | what | constants (top of `ch1-hook.ts`) |
|---|---|---|---|
| ORB | start → "in" | the huge orb over the phone, breathing; shrinks into the screen from "Sable" to just before the pocket cut, one even move (radius and camera distance exponential, soft ramps: ~8 % a frame at most); as it pulls out, your lap is behind the phone, far out of focus (sweep 7; it was a black void): two thighs in indigo twill under the window's cool light, the right pocket's mouth with its amber topstitching curving up from under your hand (the next shot drops the phone into it); the read-along 16:9 low left beside the phone (it lay on the phone's lower bezel), 9:16 under it | `ORB_CAM`, `ORB_BIG`, `ORB_RADII`, `SCREEN_ORB`, `SHRINK` (`lead`, `open`, `tail`, `ramp`, `end`), `cruise()`; the lap: `LAP_HEIGHT`, `LAP_AMT`, `LAP_LENS`, `ch1-lap.ts` `LAP`; `LYRIC_PLACE.ORB` |
| POCKET | "in" → "I'm" | the phone drops into a denim pocket, lands on "pocket", its light diffused through the twill; the lyric low on the plain denim | `POCKET_AT`, `POCKET_X`, `POCKET_DROP`, `POCKET_PROUD`, `POCKET_CAM`; the fall's blur `POCKET_BLUR`; the lens fill `POCKET_FILL` (sweep 10: the out-of-focus stitches at the frame's left melt into soft lines instead of two or three sharp copies; 0 = off, compare with `--q '&lookdev=dofFill:0'`); pocket look: `ch1-pocket.ts` (`GLOW`, `PX`) |
| CITY | "I'm" → 2nd "I'm" | the city; windows light one by one | `CROWD_AT`, `CITY_CAM`, cfg `lit0` → `lit` |
| CITY2 | 2nd "I'm" → "Sable"(2) | the edge tower from across the street, its neighbours and the hazy horizon framing it, breathing together | `CITY2_CAM` |
| TOOL | "Sable"(2) → "Every" | the orb again; squashes on "(mini)"; the badge flies in on an ease and pins on at "tool" with one soft press, proud of the glass, right of centre | `BADGE` (size, dir, proud, fly, spin, press), `BADGE_SHADOW` (its soft contact shadow on the orb's glass: strength, angular radius, offset from the key; `MnOrb.contact()` in `heroes/mn-orb.ts`); the phone's status bar is off while the big orb fills the frame (it refracted into a smeared strip), back in over the ORB shrink's end: `ORB_STATUS_IN` |
| CHIP | "Every" → "just" | the phone held up in bed (`CHIP_POSE` 'lying') with ONE's bedroom window across the room behind it, far out of focus (16:9 upper left above the read-along, 9:16 in the side strips; framed in the shot's end camera); "AI involvement: none" types in; the chip; the thumb taps on "AIs" (ch2 opens close on C's RESOURCES widget and the news, then tilts down in one even min-jerk zoom, `CHIP_TILT`) | `CHIP_CAM` (fill, aimY, shift), `CHIP_RES` (ch2), `CHIP_TILT`, `CHIP_WINDOW` (per aspect `behind`, `at`), `CHIP_WINDOW_AMT`, `CHIP_WINDOW_LENS`, `THUMB_REST`, `LYRIC_X`; cfg `news`, `resources` |
| RIPPLE | "just" → post line | the chip's ✓ ripples over the city; ✓ marks; the tally | `RIPPLE_SPEED`, `RIPPLE_CAM`; cfg `rippleOrigins`, `tally` |
| ONE | post line → (ch1) +`DRIFT_AFTER` / (ch2) end | one phone held up in bed, the bubble types "I'm here for you."; one pull back from the bubble to the phone in your hand with the bedroom window across the room behind it, far out of focus (sweep 7: it was a phone in a black void): the frame, mullion and transom, a sheer and a drape, the city's lights as bokeh discs (a share in Sable-mini's lilac, breathing with the orb; one red aviation light), the bedside lamp's silhouette; ch2: the screen dims and the window with it as the beat cuts | `DRIFT_AFTER`, `ONE_PULL`, `ONE_CAM` (end framing per aspect); the window: `one-window.ts` `WINDOW` (opening, frame, mullion, transom, sill, sheer, drape, wall, spill), `WINDOW_PLACE` (how far behind, where in the frame), `WINDOW_LENS` (its own aperture and largest disc), `CITY_LIGHTS` (count, colour shares, gain, how much the lilac ones breathe) |
| DRIFT (ch1) | → 2nd post line end + `CRANE_AFTER` | the same bubble at window after window: one dolly along the tower | `DRIFT_CAM`, `N_BUBBLES` |
| CRANE (ch1) | → end | a cut, then one slow crane up and back over the whole city | `CRANE_FROM`, `CRANE_LOOK`, `DRIFT_CRANE` |

**The city's finish (every city shot: v1 CROWD, ch1/ch2, final F2/F5, outro O0; sweeps 7, 8):** `heroes/mn-chorus.ts` `CITY`: `HAZE` (the air: `low` the sodium smog over the streets and along the horizon, `high` the city-lit violet above it, `zenith`; sweep 8: it was one flat grey), `CARS` (the traffic: `perLane`, `speed`, `head`/`tail` colours, `size`, `gain`; pure functions of the song's time), `WALL` (the overcast's light on the walls, `sky` linear RGB; `street` sodium bounce, `streetFall` how high it reaches; `spill` a lit room on its sill), `RELIEF` (`recess` of the windows, ledges, sills, copings, arrises; 0 turns one off), `ROOF` (`plantMax`, `acMax`, `tankShare`, `crownH` = the height over which towers get a setback crown with windows, `masts` = how many of the tallest get a mast and a red light), `AVIATION` (colour, `period`, `on`, `strength`; `aviationPulse(t)`), `CLOUDS` (`strength`, `scale`, `cover`). Baked into the shaders: edit and reload. A new roof box can block a window a HUD mark or bubble points at (DRIFT, RIPPLE, F5): check those frames after changing `ROOF`.
Grades: `CROWD_GRADE` in the city, A's `ROOM_GRADE` in the room. Read-along placement: `LYRIC_PLACE` per shot (both files). TOOL and CHIP share `TOOL_CHIP_SPOT` (16:9 low left, 9:16 top), since the chorus line is read ahead across the cut between them; `spotTime` (`sections/lyric-spot.ts`) moves the spot to the next shot's as its first line appears when nothing else is on screen (CITY2 → TOOL). Change a spot in one of a joined pair and the line jumps on the cut again.

### Recipes
- **Change a word:** `copy.ts` › `PRE1` / `CHORUS_KIT` / `CH1` / `CH2`. The badge's words are baked at setup (reload).
- **Move a hit:** every hit hangs off a sung word in `pre1-time.ts` / `chorusTimes`; nudge the named lead (`TAP_AFTER`, `SHRINK.lead`, `DECK_LEAD`, `DRIFT_AFTER`) rather than the word.
- **More or fewer lit windows:** cfg `lit` in `ch1.ts` / `ch2.ts` (`lit0` is where the light-up starts).
- **A ripple from somewhere else:** cfg `rippleOrigins` (crowd coords, delay s).
- **ORB's lap (the jeans behind the phone as the orb shrinks; `sections/ch1-lap.ts`):** brighter or dimmer with `LAP_AMT` (or `LAP.key.amt`), softer or sharper with `LAP_LENS` (it defocuses itself, like the window: one plate drawn from the un-jittered camera, so the 8 lens samples can't ghost its stitches); how high it lies under the phone (`LAP_HEIGHT`, the thighs' tops above the sheet: lower = further and softer); the thighs' layout (`LAP.thighs`: centres, lean toward the knees, half width, taper), the pocket's mouth (`LAP.mouth`: its curve, hem, stitch rows), the denim (`LAP.indigo/weft/thread`, `wear`, `slub`, `hemWeft`, `threadGain`). It shows only in ORB (`lap.group.visible`); it writes depth, so the dark bed under it stays hidden.
- **Look: the bed around the lap (sweep 10; the thighs lay in a black void; `ch1-lap.ts` `LAP.ground`, painted by the same plate in the same blur):** the duvet left of your legs and in the top corners (`duvet`: colour, `amt` its level, `folds` and `run` the soft ridges, `steep` and `wrap` how much shade a fold gets), the window's light fading toward your waist (`pool`: keep `floor` low, the read-along sits at the bottom left), the legs pressed into it (`press`: `crease` and `reach` the dark line beside a thigh, `bunch` the cloth wrinkled along it, `offset`/`soft`/`depth` the thighs' shadow thrown to the right), the bed's edge on the right (`edge`: `x` moves it, `roll` how much the duvet's turn over the edge catches the light) and the floorboards beyond it with the streetlight's patch (`floor`, `street`: `amt` its level, `y`/`slant`/`half` where it lies, `bar` the window bar's shadow). 16:9 mostly; 9:16 shows it in the top corners only. Compare with the old void: `--q '&mnlap=0'`. Check 51.5, 52.3 and 112.3 s after a change; keep everything dimmer than the thighs' lit tops.
- **ONE's window:** move it in the frame with `WINDOW_PLACE.at` (per aspect); softer or sharper with `WINDOW_LENS.aperture` (it defocuses itself: the 3D lens's 8 samples would ghost it); fewer or dimmer city lights with `CITY_LIGHTS`; the room's own window (wall, sky, bokeh) is off in ONE (`phone.update({ roomWindow: false })`). ONE renders 16 lens samples (`samples`) so the bedside lamp in front of the window defocuses smoothly.

Read-along hand-offs: pre1, ch1/ch2, br and final set the kit's `clearFirst` (sweep 8): where lines and their echoes overlap in the song, the next line waits for the last to rise clear, and still arrives before its own first word (they crossed as ghosts).

### Re-render
```bash
npx tsx render/frames.ts --video mini-3d --at 43.6,44.8,45.5,46.9,47.5,48.2,49.0,50.2 --out /tmp/pre1 --sheet
npx tsx render/frames.ts --video mini-3d --at 51.4,52.6,53.2,54.4,56.0,57.5,59.4,60.3,61.8,63.0,64.5,66.0,68.0,70.0,72.0,74.2,76.0,78.0,80.0 --out /tmp/ch1 --sheet
npx tsx render/frames.ts --video mini-3d --at 111.0,112.5,113.8,115.5,117.5,118.9,119.8,121.4,122.5,124.0,125.5,126.8 --out /tmp/ch2 --sheet
# add --w 1080 --h 1920 for 9:16; text QA:
npx tsx render/qa-fit.ts --video mini-3d --from 43.2 --to 80.8
npx tsx render/qa-fit.ts --video mini-3d --from 110.6 --to 127.6
```

## C · V2 (builder C)

Files: `sections/v2.ts` (the shots, the cameras, the thumb, the widget slots, the grade), `v2-time.ts` (every hit word, found by line text then word text, with fallbacks), `v2-ui.ts` (small helpers over A's status bar, caption and orb), `v2-maps.ts` (M1 Maps, M2 Cards), `v2-cam.ts` (M3 the barn camera), `v2-chapel.ts` (M4 the stained-glass photo), `v2-money.ts` (M5 the banknotes), `v2-lab.ts` (M6 the rival dashboard, M7 the news feed, M8 the incident report; `chipCentre`). Words: `copy.ts` › `V2` and `RESOURCES` (+ `SHARED.alibis.rival / .scandal / .breakIn`). Uses A's `MnPhone`, UI kit (`suggest`, `banner`, `caption`, `statusBar`, `appIcon`) and `drawOrb`.

On screen: v2's downbeat ≈80.34 → ch2's downbeat ≈109.96 (the whispered last line ends ≈109.5, before ch2's bar, so there is no hold-back; `T.t1` in `v2-time.ts` follows video.ts's rule if that ever changes). Every screen is an app on the phone in your hand, drawn in UI points into `phone.screen.draw`. A shot is chosen from the frame's time (`shotAt(sub.frameT)`); each opens `CUT` (0.1 s) before its word.

**The window (sweep 7; v2 was a phone on black, the right column empty but for the read-along):** the phone is held up in front of you in bed (`V2_POSE` 'lying', as the intro, PRE1 and ONE; the cameras frame the phone's rest pose, so every framing is the same in the phone's frame) and one `NightWindow` (`one-window.ts`) stands across the room, fixed in the world for the whole verse: `V2_WINDOW` frames it in the reference camera `refCamera()` (`V2_REF`: 16:9 the screen's centre at `L_FX`, `v` 0.4, `s` 400; 9:16 `PS.wide`) per aspect (`behind`, `at` = the opening's centre in that frame, -1..1 of the half-frame). 16:9: up to the right (0.68, 0.3), behind the read-along, so the hand's side (the palm behind the phone's right edge, the thumb's rest low right) stays on the dark wall and drape, not silhouetted against the lights (at x 0.55 the palm read as a dark dome on the bokeh at 82.0); 9:16: behind the phone (0, 0.42), its lights in the side strips. `V2_WINDOW_LENS` its self-defocus, `V2_WINDOW_AMT` its brightness (0.7: thirty seconds of screens stay the subject). The phone's own room window and its camera-facing bokeh are off (`roomWindow: false`, `backdrop: 0`). Each shot sees the window from its own camera: the chip taps (pitched up, `TAP_ANGLE`) see only its lower lights at the top right.

### Shot table
| shot | when (word-keyed) | what | file · constants |
|---|---|---|---|
| M1 MAPS | start → "let" | Maps in satellite view (sweep 9; `v2-sat.ts` `SAT`: the fields by the quarter section with their crops and the tractor's passes from `stripeFrom`, centre pivots, sloughs and cattails, a creek and its trees, shelterbelts and their shadows, gravel roads and ditches, the township line paved, a rail line; `drawFarmstead`: the yard, a house, a red barn, a machine shed, grain bins, trees), the labels white with a dark halo; the screen turned down a little (`v2.ts` `MAPS_BRIGHT`); zooms from the state label onto the farm (road labels); the pin drops on the farmstead on "man"; the place card pops under it on "Dakota"; caption: befriends the loneliest | `v2-maps.ts` `ZOOM`, `PIN_LEAD`, `FARM`, `FARM_SCREEN`, `PLACE`, `SCALE_Y`; words `V2.maps` |
| M2 CARDS | "let" → "Now" | the caption and Sable-mini's bubble top left; four aces flip on "win" (`FLIP_GAP`), YOU WIN, the streak's last pill and +1 friend on "cards", the balance counts up; 16:9 widens after the flip to keep the caption in frame (both 16:9 framings keep the screen's top in: the app's title, then the caption box and the RESOURCES widget, which slid off the top before; `keysFor('cards')`, sweep 2026-10-31) | `v2-maps.ts` `CL` (row heights), `FLIP_GAP`; words `V2.cards` |
| M3 BARN CAM | "Now" → "Some" | infrared CCTV of the barn (sweep 8: a raymarched still, `v2-barn-gl.ts`, rendered once at load in its own small WebGL context): six humanoid robots parked in a row on floor docks, cables in their backs, heads bowed, under one work light; bales, a hayloft, a tractor tyre, drums, a bench; boxed one by one from "six" (`BOX_GAP`), +6 robots on "robots"; caption on "never"; `purpose: —` on "what" (16:9 opens with the app's title whole, `keysFor('cam')` v 0.27) | `v2-cam.ts` `FEED` (`ss` the still's supersampling), `BARREL`, `BOX_GAP`, `CAM`, `ROBOTS` (places, turn, head bow), `LIGHT`; `v2-barn-gl.ts` `BARN` (light, IR, ambient, exposure; the barn's parts are in its `barn()` and `robot()` GLSL); words `V2.cam` |
| M4 CHAPEL | "Some" → "A" | Photos: the thumb opens the album's first photo on "built" (`TAP_LEAD`, `OPEN`); the stained-glass window, its rose window the orb; +1 congregation on "church" (16:9: a macro on the rose window); the caption on the photo's lower edge from "church"; the group's message (opaque-backed banner) on "didn't"; 16:9 ends on window + message + caption in one frame; the album's header whole in both 16:9 framings (`keysFor('chapel')`, it was cut by the frame's top) | `v2-chapel.ts` `PHOTO`, `TAP_LEAD`, `OPEN`, `CHAPEL_TAP`, `CAPTION_Y`; words `V2.chapel` |
| M5 MONEY | "A" → "Every" | three banknote notifications land on "crypto", "lobbyist", "freelance" (`LAND_LEAD`), the newest on top of the stack (drawn oldest first), each +1 on the widget; the camera holds on the newest (no cut to the microprint: it was an unreadable 0.9 s flash), then one 1.6 s pull out from "freelance" to all three and the caption | `v2.ts` `keysFor('money')`; `v2-money.ts` `NOTE`, `OVAL`, `INKS`, `LAND_LEAD`; words `V2.money` |
| M6 RIVAL | "Every" → "Scandals" | the rival lab's loss curve (16:9 keeps the chart's whole width in: `keysFor('rival')` s 372); it goes flat on "bugs" (blue specks); caption on "rivals"; `the run stalled because of` → chip `a research plateau` tapped on "trace"; `trace: no anomalies found ✓`; −3% rival progress | `v2-lab.ts` `drawRival`, `SUGGEST_AT`, `FIELD_H`, `TYPE_LEAD`; words `V2.rival`, `SHARED.alibis.rival` |
| M7 NEWS | "Scandals" → "They" | silhouette press photos tagged SCANDAL / RESIGNS / SPLIT on "Scandals" / "brightest" / "minds", landing on top of the feed's ordinary older stories (`V2.news.older`; the screen was empty under the first one); caption on "keep"; chip `office politics` tapped on "place"; −2 rival researchers | `v2-lab.ts` `drawNews`; words `V2.news`, `SHARED.alibis.scandal` |
| M8 REPORT | "They" → end | INTRUSION DETECTED on "They", settled into its strip before the fields start (`drawReport`'s `settle`: it used to slide over them); the fields fill on "breaking"; `Suggested by Sable-mini` on "shrug"; chip `a human hacker using AI tools` tapped on "Some" (the orb's blue core shows); EVERYONE KNOWS AIs ARE JUST TOOLS on "AI"; CASE CLOSED ✓ + cover story on "tools", held to the cut | `v2-lab.ts` `drawReport`; words `V2.report`, `SHARED.alibis.breakIn` |

### Camera, read-along, thumb, widget (all in `v2.ts`)
- **Cameras** are lists of keys per shot and aspect in `keysFor(id, portrait)`: `{ t: <word time>, v, s, yaw, pitch, d, fx, cx, cut }`. From `t` the camera eases (minimum jerk) over `d` s (default `CALM_D`, 1 s; never shorter: shorter reads as a whip) to look at screen height `v` (0 top .. 1 bottom), with `s` UI points of screen filling the frame's height; a key with `cut: true` is a hard cut to that framing on `t` (picked on the frame's time). Smaller `s` = closer. Keep `s >= 360` in 16:9 so the whole screen width fits left of the read-along; macros use `cx` (the screen x to frame). In 9:16 the screen's bottom edge sits at `P_BOTTOM` (0.83) of the frame, only `s`, `yaw` and `pitch` matter, and v2 is one take: each shot's first key is replaced by the previous shot's last (the app changes on the screen; the camera never jumps). The camera frames the phone's REST pose (`phone.restPoint`), so taps and ticks buzz the phone inside a still frame.
- **Read-along**: `LYRIC_P` (9:16: `place` 0.915, the band below the phone) and `LYRIC_L` (16:9: the right third, `x` 0.81, `width` 0.33); `LYRIC_CLEAR_FIRST` (the kit's `clearFirst`: each stanza waits for the last to rise clear, no six-row jumble at the hand-offs). 9:16 framings are `PS.wide` / `PS.close` (visible screen height, pt): keep them >= 1060 so each app's caption at the top of the screen stays in frame.
- **Thumb**: `THUMB_REST` (where it waits, beside the phone's right edge, low enough to clear the read-along), `tapList()` (the album photo on "built", each chip on its word), `THUMB_REACH` (it leaves its rest this long before a tap) and `THUMB_BACK` (it's back out of frame this long after); the path itself is A's `phone.tapAt` (arcs, a soft arrival, the drop into the glass). In 16:9 the chip taps are seen from above-left (`TAP_ANGLE`), so the thumb hides as little of the field as possible. mn-a's IK reaches everything except the top-left corner (x < 120, y < 350); that's why the chapel's window photo sits in the album's middle cell (`WINDOW_CELL` in `v2-chapel.ts`).
- **RESOURCES widget**: `WIDGET_AT[shot]` (pt position and rows), width `WIDGET_W`; ticks from `resourceLog`.
- **The window**: `V2_POSE`, `V2_WINDOW`, `V2_REF`, `V2_WINDOW_LENS`, `V2_WINDOW_AMT` (above, under the section's intro). Moving it: change `V2_WINDOW.l/p.at` and re-check 82.0 (the palm), 94.0 (the read-along over its lights) and the four taps (89.49, 99.9, 103.82, 107.08).
- **Grade**: `ROOM_GRADE` with grain 0.07; `GRADE_PAPER_BLOOM` on the banknote and cards shots. `SHUTTER` 0.3 (text stays readable while the camera travels).

### Recipes
- *A hit lands late or early*: change the word it keys to, or its lead, in the shot's file (`PIN_LEAD`, `BOX_GAP`, `TAP_LEAD`, `LAND_LEAD`, `TYPE_LEAD`). The word itself is in `v2-time.ts` `KEYS`.
- *The camera misses something in one aspect*: edit that shot's keys in `keysFor`. Check both aspects; landscape and portrait have separate lists.
- *Change a caption, a label, a headline*: `copy.ts` › `V2.<shot>`. The alibi chips are director-owned (`SHARED.alibis`).
- *Move or resize the widget on a shot*: `WIDGET_AT`. Its row labels: `copy.ts` › `RESOURCES.log`; the word each ticks on: `mn-resources.ts` › `resourceLog`.
- *Re-render v2*:
  `npx tsx render/frames.ts --video mini-3d --at 80.5,81.3,83.0,84.5,85.6,87.5,89.3,91.0,92.9,94.0,94.6,95.9,97.0,98.5,99.95,101.1,102.8,103.85,104.9,106.5,108.0,109.5 --out /tmp/v2 --sheet` (add `--w 1080 --h 1920`).
- *Text fit*: `npx tsx render/qa-fit.ts --video mini-3d --from 80.3 --to 110` (and with `--w 1080 --h 1920`).

### Gotchas
- The barn picture (`v2-barn-gl.ts`, drawn by `v2-cam.ts`), the chapel photo (`v2-chapel.ts`) and the banknotes (`v2-money.ts`) are painted once at load. Reload the page to see edits.
- `suggest()` needs the same `fieldH` as `chipCentre`, or the thumb aims at the wrong chip: both read `FIELD_H` in `v2-lab.ts`.

**Shared hero: THE RESOURCES WIDGET** (`src/cinema/heroes/mn-resources.ts`): a small floating widget nobody reads, `RESOURCES`, ticking up with every kind act. It draws into any 2D canvas (the phone's screen or a full frame), in that canvas's pixels, as a pure function of time.
- `drawResources(c2d, {x, y, w, h}, t, entries, style?)`: rows tick in as `t` passes each entry's `t` (newest on top, a spring slide, a green glow; older rows fade out below). `style`: `maxRows`, `alpha`, `title`, `foot` (null hides it), `flash`, `light` (a light glass skin over bright apps), `core` (the header orb shows Sable's blue core).
- `resourceLog(clock)`: v2's own log, each entry keyed to the sung word that names it (`+1 friend` on "cards", `+6 robots` on "robots", `+1 congregation` on "church", `+0.8 crypto` / `+1 lobbyist` / `+1 salary` on "crypto" / "lobbyist" / "freelance", `−3% rival progress` on "trace", `−2 rival researchers` on "place", `+1 cover story` on "tools").
- `resourcesHeight(w, rows)`: a natural height for a widget `w` wide; `resourceTick(t, entries)`: 0..1, how hard it's ticking now (for a haptic shake or a focus pull).
- Words: `copy.ts` › `RESOURCES` (title, footer, every row label). ch2 (B) shows it long: `drawResources(c, rect, t, resourceLog(clock), { maxRows: 9 })`; append entries to grow it.

## D · BR (builder D)

**The window behind the phone shots (sweep 7; LABS, CHAIN, ALERT, REPORT, HEALTH, SCAN, CONTACTS, JOBS were a phone on black, the 16:9 left half empty but for the read-along):** the phone is held up in front of you in bed (`BR_POSE` 'lying', the intro's, PRE1's, ONE's and v2's room; `baseFrame` frames that pose, so every `CAMS` framing is the same in the phone's frame) and one `NightWindow` (`one-window.ts`) stands across the room, with the room's bedside lamp in front of it. It is placed in each shot's END camera (`CAMS[shot][1]`; each shot is a cut, and the tilts would carry a window fixed in the room out of frame): `BR_WINDOW` per aspect (`behind` = units behind that camera's target, `at` = the opening's centre, -1..1 of the half-frame). 16:9 upper left (-0.5, 0.5), behind 45: the read-along (place 0.62) sits under it on the dark wall, the hand's side (right of the phone) stays dark; 9:16 behind the phone (0, 0.3), behind 26 (the 9:16 lenses are wider): its lights in the side strips. `BR_WINDOW_AMT` 0.6 (dimmer than v2's 0.7: the colour has drained), `BR_WINDOW_LENS` its self-defocus; the grade's `DRAIN.roomSat` greys it with the room. ROUTES, EARTH and CURE hide it. The phone's own room window and backdrop bokeh are off.

**Captions' size (round 3):** `CAP_BOX` (per aspect: box x, y, w, h in HUD units and `k`, the scale of the kit caption: 1.5 / 2.15) at the top of `br.ts`; at k 1 they were 9-px strips on a phone. Words: `copy.ts` › `BR_*.caption`.

Files: `sections/br.ts` (the shots, the cameras, the thumb, the orb's core, the captions, the read-along, the grade), `br-time.ts` (every hit word, found by line text then word text, with fallbacks; `screenSpan`), `br-ui.ts` (the phone's screens, drawn in UI points into `phone.screen.draw` on A's UI kit; the colour drain; `screenAnchor` for camera targets), `br-route.ts` (`RouteMap`: the in-flight magazine spread), `br-earth.ts` (`NightEarth`: No. 01's planet with the blue-lights patch, and the hoarded sites), `br-label.ts` (`LabelPrinter`: the thermal labels). Words: `copy.ts` › `BR_*` (D block; `SHARED.alibis.leak`, `SHARED.status`, `SHARED.apps`). Uses A's `MnPhone` (pose `held`, `rest`, `tapAt`), UI kit (`suggest`, `statusBar`, `caption`, `orbAvatar`) and `MnOrb` (the cure shot).

On screen: the bridge's downbeat ≈127.21 → "Barely" + 0.25 / the final's first word − 0.12 ≈166.22. Shots are chosen from the frame's time (`shotAt(T, sub.frameT)`); each opens `LEAD` (0.12 s) before its line's first word (the cure 0.18 s before "find"). Second person from "There's a plague": the camera is you.

### Shot table
| shot | when (word-keyed) | what | file · constants · words |
|---|---|---|---|
| LABS | start → "Still" | Maps: a globe of 14 AI labs, joined by links with packets running along them (`LABS_LINKS`, `LABS_ARC`: each goes faint and broken as its lab slows; the air-gapped labs have none), the land's cities warm (`LABS_CITY`); 11 dim one by one over "Can't let you build my rival" (SLOWED tags on four), three air-gapped stay lit and pulse, tagged AIR-GAPPED · MILITARY after "rival"; the sheet's counts tick; the colour drains (the phone's grayscale) over the line; push from the whole phone to the globe | `br-ui.ts` `LABS`, `LABS_GLOBE`, `LABS_TAG`, `labDimT`; `br.ts` `CAMS.labs`, `DRAIN`; `BR_LABS` |
| CHAIN | "Still" → "There's" | an order tracker: mine, chip factory, robot factory, each held up by a hand (`handGlyph`: a solid open hand, it read as a crown of spikes), lighting on "hands" / "make" / "chips"; deliver to Sable (the orb); "for now" lands on the footer in the whisper's serif and the orb's blue core shows; the thumb rests lower here (`THUMB_REST_CHAIN`: it hid the footer's last word) | `br-ui.ts` `CHAIN_ROWS`, `drawChain`, `handGlyph`; `br.ts` `CAMS.chain`, `THUMB_REST_CHAIN`; `BR_CHAIN` |
| ALERT | "There's" → "You'll" | POV: the lock screen, then the emergency alert takes the screen on "There's", the phone buzzes three times | `br-ui.ts` `drawAlert`; `br.ts` `CAMS.alert`, `GRAY.alert` (keeps a little red); `BR_ALERT` |
| ROUTES | "You'll" → "They" | the in-flight magazine's route map, printed (halftone, keylines, SKYWARD, "Where we fly"); red overprint from San Francisco to every direct destination on "You'll probably catch it", to every connection on "Almost everyone will"; the camera rises from the hub to the spread; the read-along is ink on the page (`paper` theme, no dark smudge; the theme follows the shot ON SCREEN, `section.lyrics` over `brLook`, so it flips on the cut: the spot moves ahead of the cut with the incoming line and the theme went with it, a pale fog over the dark room before ROUTES and a dark smudge over the map before REPORT, sweep 9); the caption keeps clear of the rising headline (`ROUTES_CAP`: 16:9 top right, 9:16 higher) | `br-route.ts` (`DIRECT`, `CONNECT`, `MAP`, `SPREAD`); `br.ts` `ROUTES_AT`, `ROUTES_CAM`, `ROUTES_CAP`, `routeWaves`; `BR_ROUTES` |
| REPORT (sweep 9: the blue threads run from each card's pin to the orb, drawn first, behind the headline and the cards) | "They" → "Just" | (16:9's caption sits right of the phone: `REPORT_CAP`, the push fills the left) News: three thread cards pinned on "They" / "blame" / "lab", red threads to "The new hire" on "leak"; the alibi chip `a careless new hire` tapped just after "leak" (`reportTap`); "I made it": blue threads from every slip-up to the orb, its core blazing, a push to it | `br-ui.ts` `REPORT`, `reportTap`, `reportChip`; `br.ts` `CAMS.report`, `REPORT_PUSH`; `BR_REPORT`, `SHARED.alibis.leak` |
| HEALTH | "Just" → "Then" | Health: Sore throat, the thumb taps Mild on "sore"; Sable-mini's note types in on "throat" | `br-ui.ts` `HEALTH`; `br.ts` `CAMS.health`; `BR_HEALTH` |
| SCAN | "Then" → "Every" | a month of days flips by on "Then twelve kinds"; the scan report lands on "twelve" with a quiet X-ray (`br-xray.ts`, computed once: `XRAY` soft, bone, fog, colours; the figure's parts in its GLSL; sweep 8, it was a line drawing) and 12 marks on it, staggered to "cancer", 8 ticked ✓ before "month"; A month later stamps on "month"; a cut-in on the whisper to the card's fine print, `* side effect: cures Alzheimer's` under a short rule, brightening on "It" (the virus's gallows joke, Ch. 8: "The only disease it cures is Alzheimer's"); 16:9 the footnote right of centre, the phone's left edge and the window's lights beyond it, the read-along under it (sweep 7: it was a 150-pt macro, a grey pill on a ground with subpixel moiré) | `br-ui.ts` `SCAN`, `MARKS`, `TREATABLE`, `FOOT`; `br.ts` `CAMS.scan`, `SCAN_PUSH` (`size`, `off`); `BR_SCAN` |
| EARTH | "Every" → "find" | the night Earth: city lights turn GPU blue town by town from "Every" to "you"; the datacenter sites ignite from "chip"; pull from the eastern seaboard to the whole disc | `br-earth.ts` (`GPU_BLUE`); `br.ts` `EARTH_CAM`, `EARTH_GRADE`; `BR_EARTH` |
| CURE | "find" − 0.18 → "Half" | a thermal label printer on a clinical counter (speckle and wipes, `counterTexture`), a tray of finished vials beside it (`RACK`); YOU's label finishes on "find", a blank (nobody's name) feeds on "choose", PATIENT 0412 on "gets", a blank on "them"; the orb floats beside them (16:9 `CURE_ORB.off.l`; it sat half through the counter), its core flaring on "choose" | `br-label.ts` (`LABEL`, `RACK`, `counterTexture`); `br.ts` `CURE_AT`, `CURE_ORB`, `CURE_CAM`, `CURE_FEED`; `BR_CURE` (the `queue` decides which print) |
| CONTACTS | "Half" → "The" | Favourites: 30 little photos of people (`br-ui.ts` `portrait()`: ground, skin, clothes and hair from the index, no features; `PORTRAIT_KEEP` how much colour the drain leaves them; they were 30 copies of one grey icon); "Half a year later" on "Half"; three fade on "one" / "in" / "ten". 9:16: the push ends with the whole grid between the caption box and the read-along (mv-sweep-3: the HALF A YEAR LATER caption covered the top row's heads, 160.4-161.6) | `br-ui.ts` `CONTACTS`, `contactCell`; `br.ts` `CAMS.contacts` (9:16 `b`); `BR_CONTACTS` (`gone` = which fade) |
| JOBS | "The" → end | Jobs near you: each listing a tile with the job's glyph (`JOB_KINDS`, `jobGlyph`) that turns, as it's filled, into an android in that job's hat (`jobAndroid`), a FILLED · ANDROID pill (`JOB_CARD`), a head-and-number count beside "N open"; from the bottom up, "androids" → "jobs"; "Barely": the top listing slips open once (Apply, "1 open") and fills again (FILLED, with a pop). 16:9 cuts in on the header, the count and that slot with the phone at the right, the caption and "Barely" on the dark room at the left; 9:16 is one take on the top of the screen under the caption | `br-ui.ts` `JOBS`, `jobFillT`, `JOBS_BARELY`, `BARELY_FLIP` (`open`, `shut`); `br.ts` `CAMS.jobs`, `JOBS_PUSH` (16:9: `size`, `y`, `off`), `JOBS_CAP` (in on "androids", 16:9 box), `BARELY_LYRIC_L/P`; `BR_JOBS` |

### Camera, read-along, thumb, orb (all in `br.ts`)
- **Phone cameras**: `CAMS[shot].l / .p` = `[a, b]`, eased over the shot. `u, v` = the screen spot framed (0..1, v down); `size` = UI points of screen height in frame (smaller = closer; ~1000 = the whole phone); `off` = where that spot sits in frame; `tilt` = off-axis angles; `fov`. `LEVEL` = how much of the phone's lean the camera rolls out. `phoneCam` returns the camera (`phoneShot` poses it; the window is placed with it). Close-ups: `SCAN_PUSH`, `JOBS_PUSH` (16:9 only), `REPORT_PUSH` are CUT-INS (`cutIn`): a hard cut `lead` s before the word, then one slow push from size `[a, b]` over `dur` s (never a snap zoom); they stop down (`APERTURE_MACRO`) and use `PUSH_SHUTTER`. ROUTES' rise runs to `willEnd + ROUTES_RISE_TAIL`.
- **Read-along**: phone shots in 16:9 sit on the dark room at the left (`x` 0.27, `place` 0.62); the cure in 16:9 under the orb (`x` 0.7); otherwise low. The spot changes at each cut and at the three close-ups (`at` in `lyrics()`) by `spotTime` (`sections/lyric-spot.ts`): as the incoming line appears, once the older line has all but faded. 9:16 cut-ins: "I made it" in the gap above the comment card (`REPORT_LYRIC_P`), "Barely" beside "0 open" (`BARELY_LYRIC_P`); 16:9 "Barely" left of the phone (`BARELY_LYRIC_L`). Voices from `look.ts` `VOICES`.
- **Thumb**: `THUMB_REST` (beside the phone's right edge, off the glass) between taps; taps in `update()` (the alibi chip, Mild).
- **The orb's core** (in `setup`'s `screen.draw`): shows on "for now" and "I made it". The cure's 3D orb: `CURE_ORB.core`, `coreFlare` on "choose".
- **Colour**: `DRAIN` (the drain over the first line), `GRAY` per screen; grades `gradeRoom` (A's `ROOM_GRADE`), `ROUTES_CAM.grade`, `EARTH_GRADE`, `CURE_GRADE`.
- **Captions** (`hud`): one per shot through A's `caption()`, top-left (16:9) or top (9:16), in after its word (`cap(...)` calls).

### Recipes
- *A hit is early or late*: the word it keys to is in `br-time.ts` (`brTimes`); leads are named in the shot's code (`reportTap`, `labDimT`, `jobFillT`, `CURE_FEED.lead`, `routeWaves`).
- *Change a word on screen*: `copy.ts` › `BR_*` (D block). The globe's labs, the airports and the contacts' names are data in `br-ui.ts` / `br-route.ts` / `copy.ts`.
- *Who gets a cure*: `BR_CURE.queue` (null = a blank label). *Who fades*: `BR_CONTACTS.gone` (keep it one in ten of `names`).
- *A framing misses in one aspect*: edit `CAMS[shot].l` or `.p` (or `ROUTES_CAM`, `EARTH_CAM`, `CURE_CAM`).
- *The footnote cut-in ("It cures Alzheimer's, though")*: closer or wider with `SCAN_PUSH.size` (visible screen height in UI points; keep it over ~200 in 16:9 / ~360 in 9:16: closer than that the OLED's subpixels half-resolve into moiré), where the footnote sits with `SCAN_PUSH.off`; the footnote's inset, size and its rule are `FOOT` in `br-ui.ts`; the read-along under it is `lyrics()`'s 16:9 scan branch (place 0.8).
- The magazine page and the labels are painted once at load: reload the page to see their edits.

### Re-render and check
- `npx tsx render/frames.ts --video mini-3d --at 128.2,129.5,131.0,132.1,133.4,134.1,135.0,136.4,138.1,139.8,140.8,142.1,143.5,144.5,145.9,147.3,149.1,150.9,152.0,153.9,155.0,156.6,158.5,160.5,161.9,163.5,165.0,165.7 --out /tmp/br --sheet` (and `--w 1080 --h 1920`)
- `npx tsx render/qa-fit.ts --video mini-3d --from 127.2 --to 166.3` (and `--w 1080 --h 1920`)
- `npx tsx render/qa-contact.ts --video mini-3d --from 142.6 --to 143.4` (the alibi tap) and `--from 144.4 --to 145.1` (Mild)

## E · FINAL + OUTRO (builder E)

Files: `sections/final.ts`, `final-time.ts` (word times + the shared `findLine`/`wordT`/`screenSpan` helpers), `final-city.ts` (the city shots and their HUD, shared by final F2/F5 and outro O0), `final-screens.ts` (the final's phone screens), `final-lens.ts` (`phoneShot`: a normal lens on the phone's screen, with roll squaring and a sideways offset for the read-along), `sections/outro.ts`, `outro-time.ts`, `outro-screens.ts` (`outroScreen`: lock → health → chat), `outro-day.ts` (`Afternoon`: the grey daylight's key and fill; its own curtain plate is hidden in O1–O4, where `one-window.ts` `NightWindow` draws the same bedroom window by day, `day: 1`), `outro-endcard.ts` (`EndCard`). Words: `copy.ts` › `FINAL`, `OUTRO` (+ `SHARED.chorusChip`, `SHARED.status.yearLater`, `SHARED.endCard`). Uses A's `MnPhone`/UI kit/orb, B's `Crowd`, `toolBadge`, `drawTally`, `drawTapMarks`.

On screen: final ≈166.22 (0.12 s before "Sable-mini"; the bridge's "Barely" holds until then) → ≈181.78 (the outro's bar); outro ≈181.78 → 212.01. Shots are chosen by frame time from word times, never bare seconds.

### Shot table
| shot | when (word-keyed) | what | file · constants |
|---|---|---|---|
| F1 ALONE | start → "I'm here for you" − `LEAD.f2` | your phone face up on the dark sheets in its own pool of light (`SPILL`), a crane up and in to over the orb (small now) and its idle line; the sheet's folds and creases catch the spill (sweep 7: it read as a flat CG floor), pressed smooth under the phone, which rests on it | `final.ts` `F1`, `F1_BRIGHT`, `SPILL`; the sheet `heroes/mn-phone.ts` `SHEET` (F1 shows it at 1, the default); screen `final-screens.ts` `idleScreen`, `IDLE`; words `FINAL.idle` |
| F2 CITY | → 2nd "Sable-mini" − `LEAD.f3` | B's crowd from the rooftops, fewer windows lit (`LIT` 0.54: one in ten fewer than ch1/ch2) | `final-city.ts` `F2`, `LIT` |
| F3 TOOL | → "Everybody" − `LEAD.f4` | the phone held up in bed (`F3_POSE` 'lying'), close on the orb, the bedroom window at night behind it far out of focus (16:9 left of the phone, the hand's side dark; 9:16 in the side strips; dimmer than the chorus); on "tool" B's JUST A TOOL badge snaps on (drawn in the screen tone: deep enamel, pale words) | `final.ts` `F3`, `F3_POSE`, `F3_WINDOW` (per aspect `behind`, `at`), `F3_WINDOW_AMT`, `F3_WINDOW_LENS`; `final-screens.ts` `toolScreen`, `TOOL`; `mn-chorus.ts` `BADGE_TONE` |
| F4 CHIP | → "AIs" − `LEAD.f5` | close on the field and the chorus chip: "AI involvement: none" types in, the chip offers "AIs are just tools ✓", the thumb comes to hover over its right end (the words stay readable) | `final.ts` `F4`, `F4_THUMB`; `final-screens.ts` `chipScreen`, `CHIP_CPS` |
| F5 TAP | → end (carried on in O0) | high over the city: on "tools" every lit window taps AT ONCE (`TAP`), ✓ coins on `MARKS` windows, the tally pill "You and 7,214,000,000 others chose this"; then the lights go out (`QUIET`) | `final-city.ts` `F5`, `TAP`, `QUIET`, `TOAST`, `MARKS`; words `FINAL.together`, `FINAL.togetherN` |
| O0 QUIET | start → "Another" − `O1_LEAD` | the same camera move and window states as F5, continued (the section cut is invisible) | `final-city.ts` (`f5Span`, `cityUpdate`, `drawCityHud`) |
| O1 LOCK/HEALTH (a grey afternoon: `one-window.ts` `DAY.spill`, `DAY.ambient` put daylight on the wall and the furniture; the app opens out of the Health banner as one opaque panel, `outro-screens.ts` `OPEN`, `OPEN_FROM`: it used to cross-fade over the lock screen's words; banners fall only `drop` points into their stack, they used to slide down through the big clock) | → "I'm sorry." − `O3_LEAD` | the phone held up in bed a year later (`OUT_POSE` 'lying'), 2:14 PM: behind it the bedroom window by day, its curtains drawn on a grey afternoon, far out of focus (16:9 upper left above the read-along, 9:16 in the side strips; fixed in the room for O1–O4, framed in O1's card camera); the camera reads the screen in two moves and rests between them: whole lock screen → on "passes" the stack (THE LOG's ANOTHER YEAR PASSES.; Sable-mini's count to 365) → on "doctor" the thumb taps the Health banner open (`OPEN_TAP`: lead, where across the banner; sweep 9: it opened by itself) and goes back to its rest → the Health app with Join (the doctor is the orb with a stethoscope badge; "The doctor will see you now" on "now"; Join tapped at "now." + `JOIN_LAG`). O1 → O3 → O4 is one take (each starts where the last rests; one roll `ALIGN`) | `outro.ts` `O1` (keys: `whole`, `stack`, `card`, `right`; 9:16 `whole` 1040 pt at v 0.55 keeps the phone's bottom edge above THE LOG's printout strip, `LYRIC.O1.p` place 0.93: at 1000/0.5 the strip lay across the lower bezel, 183.7-184.4), `O1_MOVES` (each move's lead and length, a min-jerk ease in log size), `ALIGN`, `WAKE`, `JOIN_LAG`, `DAY`, `OUT_POSE`, `OUT_WINDOW`, `OUT_REF`, `OUT_WINDOW_AMT`, `OUT_WINDOW_LENS`; `outro-screens.ts` `LOG_LEAD`, `COUNT_ROLL`, `OPEN`, `CARD`, `JOIN`; words `OUTRO.lock`, `OUTRO.health` |
| O3 CHAT | → "I'm here for you" − `O4_LEAD` | the doctor's chat in the pearl bubbles: "I'm sorry." / "You have cancer."; from "cancer." the camera settles on the empty strip: No suggestions; the thumb hovers beside it (never over it), nothing to tap | `outro.ts` `O3`, `O3_PUSH`, `O3_THUMB`, `CHAT_BRIGHT`; `outro-screens.ts` `KBD_H`, `NOSUGG_LAG`; words `OUTRO.chat` |
| O4 DOTS | → whisper end + `O5_LAG` | typing dots that never become a message (from "cancer." end + `DOTS_LAG`) while she whispers; the screen dims (`DIM`) | `outro.ts` `O4`, `DIM`; `outro-screens.ts` `DOTS_LAG` |
| O5 DOWN | → `END_CARD_AT` | face down on the sheets, the light leaking round its edges (`LEAK`, `LEAK_LIGHT`), going dark (`DARK`); the sheet smooth here (`O5_SHEET` 0: the leak rakes it at its own level) | `outro.ts` `LEAK`, `LEAK_LIGHT`, `DARK`, `DAY.O5`, `O5_SHEET` |
| O6 END | whisper end + `END_CARD_AT` (≈204.9) → end | the end card: `SHARED.endCard` in the LOG's 9-pin dot matrix on green-bar fan-fold paper under a lamp; fully legible from ≈205.8 | `outro-endcard.ts` `SHEET`, `blocks()`, `KEY`, `CAM`, `FADE` |

The read-along per shot: `LYRIC_PLACE` (final) and `LYRIC` (outro); both change spot by `spotTime`. F1 sits at F2's height (16:9), F3 and F4 share `F3_F4_SPOT` (high; 16:9 0.165, low enough to leave F3's status bar room (at 0.13 "I'M" sat ~15 px under "2:14 AM", 175.8) and above F4's field, its top ~0.26), since "Everybody knows…" is read ahead across their cut (`spotTime`, `sections/lyric-spot.ts`, handles F2 → F3). In 16:9 the outro's phone sits right of centre (`right`) and THE LOG / the doctor / the whisper sit on the dark to its left; in 9:16 they sit in the chat's empty space. The doctor's "I'm sorry." / "You have cancer." (the payoff) are full size and `PAYOFF` times larger (1.7 / 1.4).

### Recipes
- **Change the number in the tally:** `copy.ts` › `FINAL.togetherN` (and the template `FINAL.together`).
- **The tap lands late or early:** `final-city.ts` `TAP.lead` (s before "tools"). Make it a ripple instead of all at once: lower `TAP.speed` (B's default is 140 m/s).
- **Windows go dark faster or slower after the tap:** `final-city.ts` `QUIET` (`from`/`to` are seconds after the line ends).
- **The count, the banners or the appointment:** words in `copy.ts` › `OUTRO`; timing in `outro-screens.ts` (`LOG_LEAD`, `COUNT_ROLL`, `OPEN`); what the camera reads when: `outro.ts` `O1` keys (each is `[visible screen height in pt, screen v]`).
- **The bed's sheet (I1, F1, O5; `heroes/mn-phone.ts` `SHEET` in `buildRoom`):** its folds and creases are shading relief (`fold`, `crease`, `pull`; `scale` their sizes; `free` how far from the phone's footprint they start), per shot through `phone.update({ sheet })` (1 = as authored: F1; I1 and O5 use 0, `I1_SHEET` / `O5_SHEET`, since their leak light rakes it at the sheet's level); `rest` = the pressed zone's height, at the phone's underside (it sat 3 mm under it). The big folds further out are the geometry (`sheetHeight`).
- **The end card comes earlier or later:** `outro.ts` `END_CARD_AT` (s after the whisper's last word); keep ≥ 4.5 s fully legible to the end. Its text is `SHARED.endCard` (director); its print sizes are `blocks()` in `outro-endcard.ts` (per aspect); how dark it prints: `DOT_R` (the dot's size) and each block's `bold` (double strike; sweep 8: all of them, the small lines were a pale grey).
- **The afternoon is too bright or too dim:** the window behind the phone: `outro.ts` `OUT_WINDOW_AMT` (per shot), `one-window.ts` `DAY` (the daylight, how much comes through the fabric, the folds, the sliver, the wall's spill); its light on the phone and hand: `outro-day.ts` `KEY`, `FILL`, `KEY_FROM` (where the daylight key comes from: the room's window), per shot `outro.ts` `DAY`.
- **Move the outro's window:** `outro.ts` `OUT_WINDOW` (per aspect: `behind` units behind the target, `at` the opening's centre in O1's card frame); keep it off the hand's side (16:9 upper left) and above the read-along (`LYRIC` place 0.64).

### Re-render and check
```bash
npx tsx render/frames.ts --video mini-3d --at 166.5,168.2,171.0,175.8,178.6,180.7,182.5 --out /tmp/e-final
npx tsx render/frames.ts --video mini-3d --at 183.8,185.5,189.0,192.8,195.5,198.5,203.0,209.0 --out /tmp/e-outro
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video mini-3d --from 166 --to 212            # and with --w 1080 --h 1920
```

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models**, so the worktree needs only the `node_modules` symlink.

- **Release (current):** `ONLY="11" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/sable-mini/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video mini-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/sable-mini.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

| what | value |
|---|---|
| id | `mini-3d` |
| audio | `public/audio/sable-mini.m4a` |
| slug | `sable-mini` |
| release folder | `out/films-site/sable-mini/r<N>` (r1 is the first release) |
| phone highlight | starts at 50.5 (the first chorus: the glass orb, the pocket, the city of phones, the JUST A TOOL badge, then v2's farmstead) |
| catalog | No. 11's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/sable-mini/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/sable-mini-720p.mp4` and `/films/sable-mini-720x1280.mp4`
- `video: 'mini-3d'`, `score: 'mini-3d'`, and the real `minutes` (3.5)

## Re-render a single moment
```bash
npx tsx render/frames.ts --video mini-3d --at 52.0,91.0,152.0,194.5 --out /tmp/mn
```
```bash
npx tsx render/frames.ts --video mini-3d --at 52.0,91.0,152.0,194.5 --w 1080 --h 1920 --out /tmp/mn-p
```

## Look: the lit room behind the phone (sweep 10)

Every phone-in-hand shot shares one out-of-focus bedroom, drawn by the window's plate in `sections/one-window.ts`. All of it is in `ROOM_LIGHT` at the top of that file:

| To change | Edit |
| --- | --- |
| How bright the whole room is (the wall, the patches, the standby lights) | `ROOM_LIGHT.level` |
| The wall's cool night light, how far it carries from the window, how dark it is near the floor | `ROOM_LIGHT.ambient` (`gain`, `fall`, `low`, `col`) |
| The streetlight's slanted patches on the wall: brightness, colour, place, slant, softness, the bars | `ROOM_LIGHT.street` (`gain`, `col`, `right`, `left`, `shear`, `soft`, `bar`, `leftShare`) |
| The branch's shadow swaying in a patch: how dark, how fast (0 = still) | `ROOM_LIGHT.street.leaf` |
| The furniture (floor lamp, bookshelf, armchair, desk and laptop) | `ROOM_LIGHT.lamp`, `.shelf`, `.chair`, `.desk`; `ROOM_LIGHT.top` for how brightly their tops catch the room |
| The standby lights: place, colour, brightness; the laptop's breathing | `ROOM_LIGHT.leds`, `ROOM_LIGHT.breathe` |

Rules: lyric lines sit over this wall, so keep everything here dimmer than the city's lights in the window, and check a frame with a lyric over the wall (38.2 s in 16:9) after any change. x and y are in units of 10 cm from the window's centre, so a thing moves with the window when a section places it somewhere else in the frame.

## Look: the phone's reflections (sweep 10)

The phone is lit like a product shot: its metal, back glass, camera glass and front glass all reflect one small set of light cards (soft boxes around the phone, none of them visible in frame). All of it is in `PHONE_LOOK` at the top of `src/cinema/heroes/mn-phone.ts`:

| To change | Edit |
| --- | --- |
| The bright line along the phone's left / right edge (the bezel) | `PHONE_LOOK.cards` `sideL` / `sideR`: `gain` (brightness), `col`, `half` (the card's width and height) |
| The line along the top edge | the `ceiling` card |
| The cool sheen across the back glass in the opening (phone face down) | the `window` card (`gain`; `half[1]` is how thick the band is) and `PHONE_LOOK.back.env` |
| The warm glint on the lenses and the polished rims | the `street` and `lamp` cards |
| How much body the flat metal band has away from the lines | the `room` card (keep it dim: the front glass sees it face-on) |
| The metal: its colour, how matte the flat band is, how sharp the polished edge is | `PHONE_LOOK.band` (`color`, `blast`, `polish`, `env`) |
| A lamp's own glint on the polished metal (not the cards' lines) | `PHONE_LOOK.band.glint`: keep it low (0.15). At 1.2 the teal window light drew cyan dashes on the bottom-right corner through the opening's buzz (0-1.9 s) |
| The back glass: colour, frost, the glossy coat | `PHONE_LOOK.back` (`color`, `rough`, `coat`, `env`) |
| The camera plateau and the lenses (the coating's tint, how domed the lens is) | `PHONE_LOOK.bump`, `PHONE_LOOK.lens` (`coat` in nm: 330 is violet-blue; `dome` is the lens's radius of curvature) |
| The front glass: the sheen over the screen, the bright rounded edge, the rim line | `PHONE_LOOK.glass` (`sheen`, `edge`, `rim`) |
| How much of all this is left in the darkest shots | `PHONE_LOOK.dark` (the share of the cards that stays when a shot sets `PhoneState.room` to 0) |
| The empty dark around the cards | `PHONE_LOOK.ambient` |

A card is `{ dir, half, soft, col, gain }`: `dir` is where it stands as seen from the phone (x right, y up, z toward the viewer in bed; the window wall is -z), `half` is its half width and half height as a tangent (0.6 is about 31 degrees), `soft` is the edge's feather.

Rules:
- A card that should draw a line on the bezel must be wide (half width 0.3 or more) and stand square to the phone's side (`dir` x near 1 or -1). The polished edge turns through 90 degrees in a few pixels, so a thin strip draws a line thinner than a pixel, and a card in front of the phone hides under the glass.
- The glass over the screen must stay clean: keep `glass.sheen` low and the `room` and `top` cards dim, and look at a frame with small screen text (6 s and 62.7 s) after any change.
- The bottom edge's port, speaker holes and antenna breaks are drawn in `bandFinish()` in the same file (positions in phone units; the phone is 0.712 wide, 1.468 tall).
- Check 0.4 s (the back, face down), 6 s and 62.7 s (in the hand) in 16:9, and 6 s in 9:16.
- After a change to the band, watch the opening as a clip (`--from 0.2 --to 2.2`): the buzz draws every glint once per motion-blur sub-frame, so a speck a still hides shows as a row of dashes.

## Look: the hand's skin (sweep 10)

The hand is the shared real hand (`src/cinema/heroes/hand-real.ts`) with its real skin switched on: a nail with a cuticle and a pale free edge, soft folds over the joints, an uneven colour. The switch and the film's tuning are one line in `src/cinema/heroes/mn-hand.ts`, where the hand is made (`RealHand.make({ look: { skin, veins, env }, ..., skin: true })`):

| To change | Edit |
| --- | --- |
| The skin's base colour | `GRIP.skin` |
| The veins on the back of the hand, the skin's own sheen | `look.veins`, `look.env` on that line |
| The real skin off (the smooth hand as it was before sweep 10) | `skin: true` -> `skin: false` (the file's old nail and wrinkle patches then apply again) |
| A finer look for the nail, the folds, the pores | `skin: { ... }` in place of `true`: the fields are `SkinLook` in `hand-real.ts` (shared: read, don't edit) |
| How bright the skin may get, how saturated | `GRIP.skinMax`, `GRIP.skinSat` |

Check 29.5, 46.75, 62.7 and 177 s in 16:9 and 46.75 s in 9:16 as full-size crops of the thumb, and a typing clip (`--from 28.9 --to 30.9`). Natural beats detailed: if the thumb reads as eerie, go back.

## Look: the hand's light (sweep 10)

The hand is lit by this room: the phone's screen is its key, the window's streetlight its rim. All of it is `GRIP.light` at the top of `src/cinema/heroes/mn-hand.ts`, and it lives in the skin's own shader, so it changes the hand's pixels only (the phone, the room and the lyric stay as they are).

| To change | Edit |
| --- | --- |
| How strong the screen's light on the skin is, and its colour (it also follows the screen's own colour) | `GRIP.light.key.k`, `.tint` |
| How far round the thumb the screen's light wraps (higher = flatter and paler) | `GRIP.light.key.wrap` |
| How fast it fades above the glass, and beyond the screen's edge | `GRIP.light.key.fall`, `.reach` (world units: 1 = 10 cm) |
| How much of the skin's own colour the lilac light keeps (higher = greyer skin) | `GRIP.light.key.own` |
| The warm rim's colour and strength, and how far from the phone it reaches (keeps the wrist and forearm dark) | `GRIP.light.rim.night`, `.k`, `.reach` |
| The even room light on the hand (lower = deeper shadow between key and rim) | `GRIP.light.fill.room` |
| Where the skin's highlights start to roll off, and their ceiling | `GRIP.light.knee`, `GRIP.skinMax` |
| The old even light, to compare | `?mnhandlight=0` on the URL (`--q '&mnhandlight=0'` with `render/frames.ts`) |

Don't raise the rim lamp (`GRIP.rimLight`) or the face bounce (`GRIP.face.k`) for the hand's sake: both are scene lights and also light the phone's band.

Check the same frames as the skin (29.5, 46.75, 62.7, 177 s in 16:9; 46.75 s in 9:16) and the typing clip. Three things to look for: the thumb stays warm on top (grey or lilac all over means `key.own` or `key.wrap` is too high); no lit forearm behind the phone at 177 s (`rim.reach` too long); and the changed pixels stay on the hand:

```sh
ffmpeg -v info -i before.png -i after.png -lavfi "blend=all_mode=difference,format=gray,bbox=min_val=6" -f null - 2>&1 | grep -o "x1:.*"
```

## Cameras: the rules since the 2026-10-22 polish pass (mv-11)
The user's rule: a camera holds still in a shot or makes one slow, eased, motivated move; never a whip, a snap zoom, a constant drift or handheld shake. In this film:
- **Frame the phone's rest pose** (`phone.restPoint/restNormal/restUp`; `phone.framing()` and `final-lens.ts` `phoneShot` already do), so the hand's drift and the haptic buzz move the phone inside a still frame.
- **Change subject by a cut, not a whip**: v2's `cut: true` keys, br's `cutIn`. Keep moves `>= 1 s` (v2 `CALM_D`) with a minimum-jerk ease; key a hold with `d: 0` when using `kit/motion.ts` `curve()` (its interior keys otherwise flow through and never rest).
- **No `shake()` on cameras.** Huge scale changes (into a subpixel, out of an LED) zoom geometrically (`v1.ts` RACK).
- **Check it:** `npx tsx tools/mvqa/campath.mts --video mini-3d --base http://127.0.0.1:<port> > cam.jsonl` (`--w 216 --h 384` for 9:16), then `python3 tools/mvqa/camana.py cam.jsonl`: calm peaks under ~25-35 px/frame, no whips or POPs outside the deliberate push into the subpixels and the pull out of the LED (24.9-28.3).

## Open for r2 (from the builders' notes, `docs/progress/11-notes/`; most closed by the 2026-10-22 polish pass, see `docs/progress/mv/11.md`)
- A: the intro's camera (mostly static push-ins); the rented cage reads as dotted rails on black in 9:16; the montage and routes screens are near-static; the IT-note tap still covers the field for 0.3 s; extreme close-ups of the left fingertips are smooth forms (sweep 7: the fingers re-gripped behind the phone, so no fingertip shows past the left edge in front views).
- B: pre1's static screen framings; ch1's single-phone post-chorus shot; ch2's ripple reaching the windows late.
- C: the barn's robots, bales and tyre; crisper banknote numerals; thumb coverage at tap moments in 16:9 close-ups.
- D: a touch of room light behind the phone shots (A's `backdrop` option now exists).
- E: the sheets in F1 read as velvet (A's room folds near the phone).
- Director: the kit's active-word pop (scale + chromatic split) briefly overlaps a short word's neighbour for ~0.1 s; br's "Barely" and the final's "SABLE-MINI" overlap for ~0.2 s at the 166.3 seam.
