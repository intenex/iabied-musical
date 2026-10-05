# Edit map · No. 17 "Ladder in the Dark" (video id `ladder-3d`)

Storyboard: `docs/storyboard-17.md` · brief: `docs/book/17-ladder-in-the-dark.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/ld-*.ts` · live progress: `docs/progress/17-ladder-in-the-dark.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–31.57 | intro (the rooftops at night; the companies' signs strike; the premise; rung 1 pays $10B) | A | `sections/intro.ts` |
| 31.57–56.52 | hook1 (one company's ladder: rungs 2–4, the cloud, "(boom)" to black, the `??`s) | B | `sections/hook1.ts` |
| 56.52–68.66 | v1 (the forest of ladders; hands on the rungs; one step's the last) | A | `sections/v1.ts` |
| 68.66–87.89 | boss (the 80% boss; BETTER ME THAN HIM; the badge flips to 1 IN 5) | C | `sections/boss.ts` |
| 87.89–112.83 | hook2 (the race: eight ladders in lockstep, past rung 4 to rung 6) | B | `sections/hook2.ts` |
| 112.83–124.80 | v2 (the world leaders; THEY WILL!; the Nixie calculator can't do the sum) | C | `sections/v2.ts` |
| 124.80–137.22 | loop (a rung pays; right back here; one more rung ×4) | D | `sections/loop.ts` |
| 137.22–153.18 | bridge (one world lab: every nation on one ladder; UNDER NEW MANAGEMENT; NOW HIRING; the flags spin, the dark doesn't change) | D | `sections/bridge.ts` |
| 153.18–178.27 | hook3 (the world ladder: the payoff; rung 7, more than the world earns) | E | `sections/hook3.ts` |
| 178.27–207.21 | outro (EASY CALL / HARD CALL; "Climb down.": the first look down, the people; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`: the slate, the companies' signs (generic, fictional), THE RUNG PLATES (seven rungs with exact payouts; rungs 5–7 marked as our arithmetic; Payout, Top rung?, `??`, SMARTER AI, `$`, EVERY RUNG PAYS ×5, the extrapolation plate, MORE THAN THE WHOLE WORLD EARNS IN A YEAR), the enamel DANGER plate, the boss (the bubble, the badge's two faces, the attributed "1 IN 5" and its caption), the leaders (NATIONAL SECURITY, THEY WILL!), the Nixie calculator and the digits it can't hold, the loop's Rich!, the world lab (its ring, the race plate, UNDER NEW MANAGEMENT, NOW HIRING), the verdict signs, the checked facts and the end card.

## Lyric looks (director)
`look.ts` › `CLIMB`: the narrator spoken in cream roman (`roman` on `night`), the narrator rapping in cold condensed caps (`display` on `night`), the gang chant in gold condensed caps (`display` on `gold`). A `neon` ground and an `enamel` ground are proposed for the kit (storyboard › The voices on screen); `look.ts` switches to them when they land and no section changes.

## A · INTRO + V1 (builder A)

## B · HOOK1 + HOOK2 (builder B)

## C · BOSS + V2 (builder C)

## D · LOOP + BRIDGE (builder D)

### Shared hero: THE SIGN SHOP (`src/cinema/heroes/ld-signs.ts`)
Full API in the file header (stable; it only grows). Files: `ld-signs.ts` (company signs, flags, mounts, chasers; re-exports the rest), `ld-signs-enamel.ts` (porcelain enamel plates, the caged work lamp), `ld-signs-nixie.ts` (the Nixie row), `ld-signs-tube.ts` (the tube layer: a local stand-in for A's `ld-neon.ts`, swapped in that one file when the kit lands; `strike`, `flicker`, `chase`).
- `await signShopReady()` once in setup (the enamel's sign-painter fonts).
- `EnamelPlate.create({ id, style: 'danger'|'caption'|'notice', head?, lines, redLines?, width?, height?, seed?, wear?, maxLines?, lamp?, lampPower?, env })` → `.group` (centre, face +z), `.update(t, { lamp: lampOn(t, tClick), level })`. Words are fired in: a later line is a second (rider) plate with its own lamp.
- `new CompanySign({ name, sub?, cap?, seed?, dead?, shape?: 'box'|'arrow'|'banner', light?, env })` → `.group` (bottom centre), `.update(t, { on: tStrike, level })`, `.width`, `.height`.
- `FLAGS` (14 fictional designs) · `new NeonFlag({ design, width?, seed?, env, light? })` → `.update(t, { level, on? })`.
- `new SignMount({ height, width?, env })`, `.setFaces(front, back?)`, `.update(sub.t, [spin(t0, dur, turns = 0.5, over = 0.12)])`, `.faceShowing(t, spins)`, `.edgeOn(t, spins)`; `spinAngle(t, spins)`.
- `NixieRow.create({ count, tubeHeight?, env })` → `.update(t, { show: '257,000', roll?: { t0, dur }, level, strikeAt? })` (right-aligned; `,`/`.` light the previous tube's point; `?` the symbol cathode; space = dark).
- `new ChaserBorder({ width, height, spacing?, bulb?, color? })` → `.update(t, { rate?, period?, level?, mode?: 'chase'|'all'|'blink' })`.
- Key strikes and flickers on `sub.frameT`, motion (a mount's spin) on `sub.t`. Multiply the blackout into `level`.

## E · HOOK3 + OUTRO (builder E)

## Release (director)
