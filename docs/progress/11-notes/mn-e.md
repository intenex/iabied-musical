# mn-e · builder E notes (No. 11 final + outro)

Last updated 2026-10-03, at the WRAP UP before the 08:20 reset. Commits: 6f40b6a (time modules, copy, end card), 68a72c3 (final first cut, outro helpers).

## Done
- **Word times:** `sections/final-time.ts` (`finalTimes`, plus shared helpers `findLine` / `wordT` / `wordEnd` / `lineSpan` / `screenSpan`) and `sections/outro-time.ts` (`outroTimes`). Every hit is keyed to sung text.
  - Spans from `sectionAt`: the final runs 166.22 → 181.78 and the outro 181.78 → 212.01. The outro starts at its bar, 1.8 s before "Another"; nothing pulls it in.
- **Copy:** the `E · FINAL + OUTRO` block in `copy.ts`, holding `FINAL` and `OUTRO`.
- **End card** (`sections/outro-endcard.ts`, class `EndCard`): `SHARED.endCard` printed in the LOG's 9-pin dot-matrix font (`heroes/sh-log-font.ts`) in ribbon ink on green-bar fan-fold paper. The sheet lies on the night's stack in a lamp pool, and the next sheet rises toward the printer.
  - Layout is fit-style: the largest dot pitch that fits each block. Overflows are reported to `window.__fitOverflows`.
  - Reviewed in both aspects and legible. It lights up at `hereEnd + END_CARD_AT` (6.0 s), about 204.9.
- **The final** (`sections/final.ts`, first cut, rendered once in 16:9):
  - F1: the phone on the sheets from above, the orb small.
  - F2: B's crowd, `lit` 0.48.
  - F3: the held phone. A wrench badge snaps on at "tool"; it is a stand-in, see below.
  - F4: macro on `suggest()` with `SHARED.chorusChip`.
  - F5: every window taps at once on "tools", then the city goes quiet.
  - Helpers: `final-city.ts` (the F2/F5 cameras, `cityTaps`, `cityLit`, `f5Span`, `cityMarks`, `drawCityHud`: the ✓ marks and the toast) and `final-screens.ts` (`idleScreen`, `toolScreen`, `chipScreen`, `togetherToast`, `toolBadge`).
- **Outro helpers, written but not yet wired into `outro.ts`:**
  - `outro-screens.ts`, where `outroScreen(c, t, T, look, tJoin)` runs three phases: lock → health → chat.
    - Lock: 2:14 PM, THE LOG banner ANOTHER YEAR PASSES., and Sable-mini's count rolling 1 → 365.
    - Health: opens on "doctor". The orb is the doctor, with a stethoscope badge. The status reads "The doctor will see you now" on "now", and Join is tapped.
    - Chat: "I'm sorry." / "You have cancer." in pearl bubbles. The keyboard strip shows **No suggestions**, then typing dots that never send.
    - It also exports `JOIN` and `stripCenter()`.
  - `outro-day.ts`, class `Afternoon`: a sheer curtain glowing grey behind A's window (it hides the night city), plus a cool daylight key and fill. `update(day)`.
- **`outro.ts` today:** it shows only the end card, for the whole outro.

## Next (in order)
1. **Wire `outro.ts`** with these shots. The plan is in my session; repeated here:
   - **O0**, start → `another − 0.15`: the city keeps going dark.
     - Uses `Crowd` and `cityShotF5(cin, crowd, t, ...f5Span(FT))`, `cityUpdate`, and `drawCityHud(..., f5Span(FT)[1])`, with `FT = finalTimes(ctx)`, so the cut at 181.78 is invisible.
     - The toast carries on until about 183.4.
   - **O1+O2**, → `sorry − 0.75`: one continuous slow push on the held phone. Use `framing('screen', { fill 0.8 → 0.86 })`.
     - In 16:9, shift the camera so the phone sits at about x 0.62, and put the log lines left: `x: 0.27`, `width: 0.36`, `place: 0.5`. In 9:16 use place 0.9.
     - `on` ramps 0 → 1 from 183.43.
     - Thumb: `phone.tapAt(t, [{ x: JOIN centre, t: tJoin = T.nowEnd + 0.3 }])`, and `taps: [tJoin]`.
     - `Afternoon.update(1)`.
   - **O3**, → `here − 0.2`: the chat. Macro, size 700 pt at v 0.42, easing to 420 pt at v 0.62 by about 196.5.
     - The read-along is `mode: 'quiet'`, because the bubbles carry the words.
     - After "cancer" the thumb hovers over `stripCenter()` with lift 4–6 and never taps.
   - **O4**, → `hereEnd + 1.7`: pull back, typing dots. `bright` 1 → 0.35 from `hereEnd + 0.3`.
   - **O5**, → `END_CARD_AT`: `pose 'faceDown'`, `framing('faceDown')`, light leaking. `on` 1 → 0 over about 202.5–204.3. Afternoon about 0.4.
   - **O6**: the end card. Hide the phone, crowd and afternoon groups (the end card lives in the same section group).
   - `phone.screen.draw = (c, t) => outroScreen(c, t, T, look, tJoin)`, and `phone.prepare(t)` in `prepare` during O1–O5.
2. **Final polish from round 1** (`/private/tmp/.../scratchpad/mn-e/f1/`):
   - F1: the sheets are invisible from above. Go lower and grazing so the glow pools on the sheets, and make the screen brighter.
   - F4: pass `sides: ['', '']` to `suggest` (A's side slot "the" draws under the wide chip). Frame the field and chip at v ≈ 0.59, size ≈ 260 pt. Keep the thumb out until the last 0.4 s.
   - F2: closer to one facade so interiors read (use `crowd.windows` / `windowFrame`).
   - F5: check that the ✓ marks now spread one per building. Make the flash bigger.
   - The toast now carries into O0.
3. **B's exports:** I asked mn-b to export the "JUST A TOOL" badge and the HUD tally (`CHORUS_KIT.tally`; ch1 uses 1,000 and ch2 1,000,000).
   - When they land, swap `toolBadge` in `final-screens.ts` for B's badge.
   - Consider showing the final's number in B's tally style too, for consistency.
4. **A's day option:** if the afternoon curtain doesn't hold up, ask the director for a `day` option on A's room.
5. **EDIT.md E block:** shot table, constants, recipes and commands. It is not written yet.
6. **Reviews and QA:** three or more full-size review rounds in both aspects at the brief's review times, plus `qa-fit` in both aspects and `qa-contact` on the Join tap and the strip hover.

## Resume commands
```bash
cd /Users/intenex/Dropbox/code/iabied-musical
git log --oneline -- src/cinema/songs/mini/sections/final*.ts src/cinema/songs/mini/sections/outro*.ts
SP=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/mn-e
npx tsx render/frames.ts --video mini-3d --at 166.5,167.5,168.2,169.4,171.0,172.5,174.4,175.0,175.8,177.0,178.0,179.5,181.0,182.5 --out $SP/r2 --sheet
npx tsx render/frames.ts --video mini-3d --at 183.8,185.5,187.6,189.0,190.5,191.8,192.8,193.8,195.5,197.2,198.5,200.5,203.0,206.0,209.0,211.5 --out $SP/r2o --sheet
# add --w 1080 --h 1920 for portrait
npx tsx render/qa-fit.ts --video mini-3d --from 166 --to 212
npx tsx render/qa-fit.ts --video mini-3d --from 166 --to 212 --w 1080 --h 1920
# commit my copy block:
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "E · FINAL + OUTRO (builder E)" "\Z" <my files>
```
