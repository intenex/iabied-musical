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

Files: `sections/hook3.ts`, `sections/outro.ts`, and E's helpers `sections/e-*.ts` (below). Words: copy.ts › `E_HOOK3`, `E_OUTRO` + `SHARED` (rungs, plates, verdict, endCard, danger.voltage). Every hit keys to a sung or spoken word by text in `e-time.ts` (`eTimes(ctx)`: line text → word text, the k-th repeat; FB fallbacks are the take's own seconds). The outro's downbeats (`T.bars`) are counted from its own downbeat at the take's 76.96 BPM, because the score's warp squeezes the last bars.

### Hook 3 · ≈153.18–178.27 (`hook3.ts`): the world ladder, the payoff
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| W1 open | 153.18 → 2nd "Climb" | From the set roof's edge, low and level: the whole world ladder, its flags, the crew abreast on rung 1. Rung 2 strikes on "Climb". The companies step up, the nations echo on "(climb)". `$50,000,000,000` strikes on "fifty". | `camera('open')`, `KICK`, `G.setRoofZ`, `G.eyeY` |
| W2 column | → 3rd "Climb" | Low at the PAYOUT column's outer end, looking up it. `$250,000,000,000` strikes on "two-fifty". | `camera('column')` |
| W3 trillion | → 4th "Climb" | Front-on PAYOUT 4, `$1,250,000,000,000` on "trillion". Pull back on "and a quarter". | `camera('trillion')` |
| W4 past | → "In" | Rung 5 on the 4th "Climb", 6 on "nobody", 7 on "ladder" (`e-world.ts › ladderState`). The camera cranes up and arcs round the plates' corner until the wrapped `$156,250,000,000,000` reads across it, the enamel plate over it lit on "ends". | `camera('past')` (`ang`, `R`), `ENAMEL`, `PAYOUT_LAG` |
| W5 dark | → "Every" | The same frame, a slow push. The cloud closes a notch on each "dark". | `CLOUD` |
| W6 x5 | → "And" | The ×5 arrows light one per word, and the camera climbs the price list with them. | `camera('x5')`, `T.chase` |
| W7 top | → "(boom)" | From under the crew, a tilt up into the black. | `camera('top')` |
| W8 black | → "Nobody" | Black on one frame. From 0.4 s after "(boom)" every `??` sputters red in the black (`keep: 'all'`). | `camera('black')` |
| W9 payoff | → 178.27 | The lights come back: the whole ladder from the front-left, every PAYOUT readable to the dollar, every TOP RUNG? still `??`. | `camera('payoff')` |

Grade: `GRADE` (the hottest hook). Lyric placement: `lyrics()`. The line goes high in the black, low-right over the rungs in W4–W6 and W9 (never over a plate's numbers), and centred in the black.

### Outro · 178.27–207.21 (`outro.ts`): the verdict, "Climb down.", the people
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| O1 wide | 178.27 → "Easy" −0.4 | From the set roof's right: the lit ladder and the dark verdict board beside the TOP RUNG? column. | `camera('wide')`, `BOARD_AT` |
| O2 easy | → "Hard" −0.5 | EASY CALL strikes on "Easy". IF WE KEEP CLIMBING, WE DON'T MAKE IT. strikes word by word as it's said, and the lyric goes quiet while it does. | `camera('easy')`, e-verdict `BOARD` |
| O3 hard | → 189.25 | HARD CALL (a dashed tube, one wobbly letter: `BOARD.wobbly`). WHEN? strikes on "when." and then only sputters. | `camera('hard')` |
| O4 swell | 189.25 → "Climb" | The great hit: every tube surges (`BOARD.surge`). Pull back to the board and the whole ladder. | `camera('swell')`, `KICK` |
| O5 down | "Climb" 190.72 → 192.45 | One thump: everything above rung 2 goes dark (`FIRST_RUNGS`). Looking up from the set roof's edge (zoomed: `TILT.fovUp`), the crew steps down a rung on "down." (`stepDownAt`). Then the first tilt down in the film: past the tower's foot, the transformer rack and its conduits into the AI CHIPS vent (`e-world.ts › POWER`), over the parapet into the street. | `TILT` (from, lead, shutter), `downCam()` |
| O6 coda | 192.45 → 207.21 | The street below (e-street.ts), every window in lamplight. The camera climbs down in steps that land on the downbeats: 8F (old man and cat; mother and baby), 5F (kitchen dance; homework), 2F (nurse; late supper), then the front door. The end card is a porcelain enamel NOTICE plate with a maker's-mark rider, held still to the last frame. | e-coda `DESCENT` (hold, fov, reveal, end, step, plunge, pairX), `DOOR`, `CODA_GRADE`/`GRADE.coda` |

### E's helpers (APIs in each file's header)
- `e-world.ts › World` is the shared world for hook 3 and the outro. It holds ld-night 'centre' with `carve` + `centreBuilding: false` (E's street replaces the centre building), and B's `Ladder({ world: true, width: 7.5, plates: 7 })`. It also holds the crew (`CREW`), D's flags (`FLAG_RUNGS`: D's bridge hangs the same), the enamel plates (`ENAMEL`), and the power (`POWER`, outro only).
- `e-street.ts › Street, HERO, STREET` is the canyon. The hero block is 7 bays × 10 floors, its roof at world y 3.0 under the tower. Its facade has interior-mapped lamplit windows (wallpaper, a lamp, furniture, curtains, sheers, blinds), and the street is wet and mirrors them.
- `e-rooms.ts › HeroRooms, ROOM_CELLS, LAMPS` holds the six 3D rooms, each with its own lamp (short reach), window reveal, sashes, rain-beaded glass and curtains.
- `e-folk.ts › Folk, Cat, Baby` are the people, posed by joint angles.
- `e-verdict.ts › Verdict, BOARD` is the board (16:9 rows, 9:16 stack).
- `e-coda.ts › Coda, DOOR, DESCENT, codaCam` is the coda assembly and its camera.

### Recipes
- **Move a hook-3 hit:** the rung, payout and enamel-lamp times are in `e-world.ts › ladderState` and `World.update` (keyed to `T.*`; `PAYOUT_LAG`). The crew's steps are in `crewPose`.
- **Change the verdict wording:** `SHARED.verdict` (director). Then check the fit: `qa-fit` (ids `ladder/outro/verdict-land/*`, `-port/*`).
- **Change the end card:** `SHARED.endCard` (lines 1–2 on the NOTICE plate; next, title and sub on the rider). The header word is `E_OUTRO.notice`. Plate sizes and placement are in `e-coda.ts › DOOR.plate / DOOR.rider`, and the hold framing in `DESCENT.end`.
- **Change who is in a window:** edit that room's builder in `e-rooms.ts` (`oldman`, `baby`, `dance`, `homework`, `nurse`, `supper`): Folk specs (clothes, hair) and the `tick(t)` pose. Move a room with `ROOM_CELLS`; the street shader opens those windows automatically.
- **The descent's rhythm:** `DESCENT.plunge` (the first drop), `DESCENT.step` (each step's length, landing on `T.bars[6]`, `T.bars[7]`), and `DESCENT.hold` (distances).

### Re-render (both aspects)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video ladder-3d --at 153.6,166.8,170.5,177.0 --out /tmp/e-h3 --sheet
npx tsx render/frames.ts --video ladder-3d --at 183.8,188.9,191.0,192.2,195.0,198.5,205.0 --out /tmp/e-out --sheet
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video ladder-3d --from 153.1 --to 207.2   # and with --w 1080 --h 1920
```

## Release (director)
