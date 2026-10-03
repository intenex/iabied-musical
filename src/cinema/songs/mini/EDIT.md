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

## B · PRE1 + CH1 + CH2 (builder B)

**Files:** `sections/pre1.ts` (+ `pre1-time.ts`, `pre1-screens.ts`, `pre1-deck.ts`); `sections/ch1.ts` and `sections/ch2.ts` are thin configs of one shared choreography, `sections/ch1-hook.ts` (+ `ch1-time.ts` / `ch2-time.ts`, `ch1-pocket.ts`, `ch1-bubbles.ts`). Words: `copy.ts` › `PRE1`, `CHORUS_KIT`, `CH1`, `CH2` (and `SHARED.chorusChip`, `SHARED.orb`). Word times: by sung text (`pre1Times`, `chorusTimes`); `sectionSpan()` in ch1-time.ts mirrors video.ts's pull-in and hold-back (pre1's last line runs past ch1's bar, so ch1 starts at ≈51.13).

**Shared hero: THE CHORUS KIT and THE CROWD OF PHONES** (`src/cinema/heroes/mn-chorus.ts`; full API in its header):
- `Crowd.create(cin, { seed, blocks, pitch, clear })` → `crowd.group` (the city centre at street level, metres, ±162 m). `crowd.update(cin, { t, lit, glow, breath, taps, other, street, sky, fog, exposure })` AFTER `cin.shot()`. `taps: [{ t0, origin: {x,z}, speed, share, jitter }]` = green ✓ ripples. Queries: `windows({ lit, facing, near, max, minFloor })`, `windowFrame(ref)`, `tapTime(ref, taps, lit)`, `isLit`, `view('skyline'|'over'|'street', portrait)`.
- `chorusTimes(ctx, id)` (every hook word by line text; echoes NaN when absent), `chorusState(T, t)` (orb / crowd / tool / chip / ripple / post / cue), `chorusChip(T, SHARED.chorusChip)`.
- `toolBadge(c2d, x, y, r, k, words?)` and `new ToolBadge(cin.envMap, words?)`: the JUST A TOOL enamel badge in 2D and 3D. `drawTally(cin, text, k, o?)`: the HUD tally pill. `drawTapMarks(cin, crowd, wins, taps, t, o?)`: ✓ coins over flashing windows.

### PRE1 shots (≈43.33 → 51.13)
| shot | from → to (sung word) | what | constants (top of `pre1.ts`) | copy |
|---|---|---|---|---|
| P1 CHAT | start → "I've" − 0.1 | the chat; the chip offers your answer from "what"; it ghosts into the field on each "(I know)"; the thumb taps on the 2nd (`TAP_AFTER`) | `P1_CAM` (fill, v, shift = phone right of centre in 16:9), `P1_PUSH`, `BRIGHT`, `LYRIC_X`; screens: `KBD_TOP`, `OFFER_IN` | `PRE1.chat` |
| P2 DECK | "I've" → "Got" − 0.1 | your old writing springs out of the glass, cards face you as they fan | `P2_CAM`, `DECK_LEAD`; deck: `FLIGHT`, `CARD_W/H`; shutter 0.22 | `PRE1.deck`, `PRE1.trained` |
| P3 FILE | "Got" → end | the file opens on "Got"; lines on "file", "who", "you"; on "are" it shrinks into a wall of files | `P3_CAM`, `P3_PUSH`; screens: `SHRINK`, `TILES`, `WALL_COUNT_Y` | `PRE1.file`, `PRE1.everyone` |

### CH1 / CH2 shots (`ch1-hook.ts`; ch1 ≈51.13 → 80.8, ch2 ≈110.7 → 127.6)
| shot | from → to (sung word) | what | constants (top of `ch1-hook.ts`) |
|---|---|---|---|
| ORB | start → "in" | the huge orb over the phone, breathing; shrinks into the screen on "(mini)" | `ORB_CAM`, `ORB_BIG`, `SCREEN_ORB`, `SHRINK_LEAD/TAIL` |
| POCKET | "in" → "I'm" | the phone drops into a denim pocket, lands on "pocket", glows through the twill | `POCKET_AT`, `POCKET_X`, `POCKET_DROP`, `POCKET_PROUD`, `POCKET_CAM`; pocket look: `ch1-pocket.ts` |
| CITY | "I'm" → 2nd "I'm" | the city; windows light one by one | `CROWD_AT`, `CITY_LIT0`, `CITY_CAM`, cfg `lit` |
| CITY2 | 2nd "I'm" → "Sable"(2) | closer on the facades breathing together | `CITY2_CAM` |
| TOOL | "Sable"(2) → "Every" | the orb again; squashes on "(mini)"; the badge snaps on at "tool" | `BADGE` (size, dir, fly) |
| CHIP | "Every" → "just" | "AI involvement: none" types in; the chip; the thumb taps on "AIs" | `CHIP_CAM`; cfg `news`, `resources` (ch2: C's widget) |
| RIPPLE | "just" → post line | the chip's ✓ ripples over the city; ✓ marks; the tally | `RIPPLE_SPEED`, `RIPPLE_CAM`; cfg `rippleOrigins`, `tally` |
| ONE | post line → (ch1) +`DRIFT_AFTER` / (ch2) end | one phone, the bubble types "I'm here for you."; ch2: the screen dims as the beat cuts | `DRIFT_AFTER` |
| DRIFT (ch1) | → end | the same bubble at window after window; crane out | `DRIFT_CAM`, `DRIFT_CRANE`, `N_BUBBLES` |
Grades: `CROWD_GRADE` in the city, A's `ROOM_GRADE` in the room. Read-along placement: `LYRIC_PLACE` per shot (both files).

### Recipes
- **Change a word:** `copy.ts` › `PRE1` / `CHORUS_KIT` / `CH1` / `CH2`. The badge's words are baked at setup (reload).
- **Move a hit:** every hit hangs off a sung word in `pre1-time.ts` / `chorusTimes`; nudge the named lead (`TAP_AFTER`, `SHRINK_LEAD`, `DECK_LEAD`, `DRIFT_AFTER`) rather than the word.
- **More or fewer lit windows:** cfg `lit` in `ch1.ts` / `ch2.ts` (`CITY_LIT0` is where the light-up starts).
- **A ripple from somewhere else:** cfg `rippleOrigins` (crowd coords, delay s).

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

**Shared hero: THE RESOURCES WIDGET** (`src/cinema/heroes/mn-resources.ts`): a small floating widget nobody reads, `RESOURCES`, ticking up with every kind act. It draws into any 2D canvas (the phone's screen or a full frame), in that canvas's pixels, as a pure function of time.
- `drawResources(c2d, {x, y, w, h}, t, entries, style?)`: rows tick in as `t` passes each entry's `t` (newest on top, a spring slide, a green glow; older rows fade out below). `style`: `maxRows`, `alpha`, `title`, `foot` (null hides it), `flash`, `light` (a light glass skin over bright apps), `core` (the header orb shows Sable's blue core).
- `resourceLog(clock)`: v2's own log, each entry keyed to the sung word that names it (`+1 friend` on "cards", `+6 robots` on "robots", `+1 congregation` on "church", `+0.8 crypto` / `+1 lobbyist` / `+1 salary` on "crypto" / "lobbyist" / "freelance", `−3% rival progress` on "trace", `−2 rival researchers` on "place", `+1 cover story` on "tools").
- `resourcesHeight(w, rows)`: a natural height for a widget `w` wide; `resourceTick(t, entries)`: 0..1, how hard it's ticking now (for a haptic shake or a focus pull).
- Words: `copy.ts` › `RESOURCES` (title, footer, every row label). ch2 (B) shows it long: `drawResources(c, rect, t, resourceLog(clock), { maxRows: 9 })`; append entries to grow it.

## D · BR (builder D)

## E · FINAL + OUTRO (builder E)

## Release (director)
