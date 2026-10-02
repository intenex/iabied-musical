# Builder C (qz-c) resume note · v2 + v3 of No. 09 (quiz-3d)

State at hand-off (2026-10-02): both sections are built end to end in Studio Nine with the real heroes (A's qz-studio, B's qz-puppets / qz-podium, E's qz-plaques), all three style-fidelity medium switches are in, text-fit QA passes in both aspects, EDIT.md block written. Last commit: see `git log --oneline -- src/cinema/songs/quiz/sections/v2.ts` (49e6d4b at the time of writing).

## Commits (oldest first)
fe0be6d v2 first pass (stand-ins) · 9aecc2b v2 in Studio Nine + X-ray film + B/E heroes · 104c58c v3 first pass (blueprint, lawn, plate) · 26e50fd EDIT.md block · 1807694 sky dome / plate gutter / house shot · ac365db Wi-Fi card, case lamp · d8350d3 blueprint unroll on the cut, bolder lines · 369e880 lens dive fills the frame · 49e6d4b portrait framings (v2 A1, D1).

## Done
- v2 (54.9–75.1), shots A, B, C, D1, D2, E, F1 (X-RAY FILM medium switch: density materials `setXray()`, label SEALED, C. · 1 COMPUTER · AP, lead L, DO NOT OPEN, grease-pencil MEMORY CHIPS / RADIO WAVES!), F2 (phone close-up, HELLO), G (plaque 2), H (house shot over the audience, OOOH! sign, audience lean).
- v3 (85.9–106.2), shots A, B1, B2 (board rows SUNLIGHT/AIR/SOIL + lamps), C1, C2 (BLUEPRINT medium switch on a pull-down chart: title block HIS GUESS · SIZE: 10 m · TIME: YEARS? · NEVER BUILT · NOT TO SCALE), D1 (door rolls up to daylight), D2 (blade under the brass magnifier, dive into the lens), E (TEXTBOOK PLATE medium switch: CMYK halftone shader, PLATE 9 caption, cell divides on "copy"), F (plaque 3).
- Shot choice already uses `sub.frameT` in both update()s (the director's double-exposure rule); `sub.t` only drives motion. Re-check if any new per-shot branch is added.
- qa-fit: 0 overflows, 54.5–75 and 85.5–106.5, both aspects.

## Next, in order
1. Review rounds 3+ at full size, both aspects, scoring every rubric row incl. Style; record scores in the final report. Frames: `/private/tmp/claude-501/.../scratchpad/qz-c/` is session scratch and will be gone; re-render.
2. v2 polish: A0 the hostess's card shows its green back to camera (B's card faces her +z; try her yaw toward camera or ask B); REMOVED enamel sign and the bin's top rim still bloom a little (lower `chrome` env on the wire, or the studio `exhibit` light); the H shot's OOOH! sign is small (A's sign size; maybe a slow push toward it); flying parts read small at landscape B (consider FLIGHT.fly 0.6 / bigger lift).
3. v2 X-ray: optional richer hidden internals (drive bay screws, cable connectors); the rings are dense in the X-ray (ringGain 0.6) and cross the caption top.
4. v3 polish: D1 daylight reveal could be crisper (special power 650, haze 0.3, `D1` grade); the hostess is not seen in D1 (her turn/point toward the door exists, camera D1 doesn't show her; an over-the-shoulder variant was too cluttered). F background behind plaque 3 is bright (special 350 in F). Portrait D1/F check after any change.
5. v3 plate: deep black type (ink is 0.09 grey after light); maybe a period colour bar or registration marks in the margin (wit), and an EASY detail like a library stamp. Keep the lyric over the left page (landscape) / below the page (portrait).
6. Delete `sections/v2-standin.ts` (unused) once nobody needs it; update EDIT.md (it says safe to delete) and add `DIVE_END` (v3 D2 dive end) to the v3 table.
7. Final report to the director.

## Files (all `src/cinema/songs/quiz/sections/`)
v2.ts, v2-time.ts (shared findLine/wordT/wordEnd), v2-computer.ts (exhibit, bin, tags, panel, band, X-ray materials), v2-radio.ts (RadioRings, PhoneStand), v2-xray.ts (film furniture, wax marks), v2-hud.ts (caption card, chip; used by v3 too), v2-props.ts (materials, env, fitted plate(), canvas helpers; used by v3 too), v2-standin.ts (unused), v3.ts, v3-time.ts, v3-blueprint.ts, v3-lawn.ts (Outside: sky, lawn, sun, blade, magnifier, stake sign; exports lawnTexture), v3-plate.ts (TextbookPlate). Words: copy.ts C block (V2, V3). Edit map: EDIT.md "C · V2 + V3".

## Key constants
v2: LAYOUT (bin per aspect, phone, phoneYaw per aspect), RISE_LEAD/RISE_END, A_CUT, CARD_LIFT, DOME_LEAD, TURN_B, MIND_LEAD, SLAM_DUR, BAND_DUR, DOME_DROP, XRAY_FIRE, F2_LAG, G_LEAD, CAPTION_Y_G, CAM.*, XRAY_GRADE; v2-computer: PC, BIN, FLIGHT, XRAY.
v3: CHART_AT, UNROLL_LEAD, UNROLL, LINES_DUR, ROLLUP, DOOR_LEAD, DOOR_DUR, TURN_LEAD, TURN, DIVE_END, DIVIDE_DUR, F_LEAD, PLATE_AT, CAM.*; v3-blueprint: BP; v3-lawn: LAWN; v3-plate: PLATE, CELL_X, uCell.

## Review commands
- `npx tsx render/frames.ts --video quiz-3d --at 55.4,56.0,58.3,60.0,61.2,63.4,64.7,65.75,68.4,69.45,69.95,71.4,72.5,74.0 --out <dir> --sheet` (add `--w 1080 --h 1920`)
- `npx tsx render/frames.ts --video quiz-3d --at 86.4,88.5,91.8,92.8,94.7,96.4,97.6,98.6,99.5,100.2,101.5,102.7,103.9,105.2 --out <dir> --sheet`
- `npx tsx render/qa-fit.ts --video quiz-3d --from 54.5 --to 75` and `--from 85.5 --to 106.5 --step 0.5`, both aspects.
- Frames render ~0.2–0.5 s each (well under budget).

## Known issues / notes
- Plaque 2 lands on "Humans" (E's PLAQUE_CUES), so v2 cuts to the apron 0.3 s before (G_LEAD).
- The case is posed from `studio.plinthTop` each sub-frame but lives in ctx.group (so the X-ray can hide the studio). S.update must run after the first cin.shot; focus is set by a second cin.shot after posing.
- The plate world sits at PLATE_AT (200, 0, 0), lit by its own shader; the studio group is hidden in that shot.
