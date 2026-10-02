# Edit map · No. 08 "Point a Stick" (video id `stick-3d`)

Storyboard: `docs/storyboard-08.md` · brief: `docs/book/08-point-a-stick.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/ps-*.ts` · live progress: `docs/progress/08-point-a-stick.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–23.6 | intro | A | `sections/intro.ts` |
| 23.6–43.9 | v1 | A | `sections/v1.ts` |
| 43.9–66.2 | pre | B | `sections/pre.ts` |
| 66.2–91.5 | ch1 | B | `sections/ch1.ts` |
| 91.5–112.7 | v2a | C | `sections/v2a.ts` |
| 112.7–134.5 | v2b | C | `sections/v2b.ts` |
| 134.5–157.5 | ch2 | D | `sections/ch2.ts` |
| 157.5–181.3 | br1 | E | `sections/br1.ts` |
| 181.3–206.8 | br2 | E | `sections/br2.ts` |
| 206.8–229.0 | final | D | `sections/final.ts` |
| 229.0–242 | outro | D | `sections/outro.ts` |

## A · INTRO + V1 (builder A)

## B · PRE + CH1 (builder B)

Files: `sections/pre.ts` and `sections/ch1.ts` (the shots; every tweakable constant is named at the top). Supporting files:
- `sections/pre-time.ts` and `sections/ch1-time.ts`: every word time for both sections, keyed by line text and then word text.
- `sections/pre-set.ts`: where the two speakers stand, the ship's place and glow in these sections, `MOCK_CAM` (the laugh set-up shared by pre's last shot and ch1's first), and `turnTo()`, which turns a paper cut-out to the camera and picks which way its profile looks.
- `sections/pre-diagram.ts`: the lookout's codex strip, with its ink layers and the lattice rule around the empty cell.

Words are in `copy.ts`: `PRE` (the strip's labels) and `B_STICK` (the chorus question's default words). The world (shore, fire, figures, the sheet with its two drawings, the driftwood stick) is builder A's (`heroes/ps-shore.ts`, `heroes/ps-codex.ts`). The ship, the stick and the cards are B's shared heroes (below). Shots are chosen by the sub-frame's time, and each shot cuts `CUT_LEAD` (0.1 s) before its first word.

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| pre 44.08 → "Tell" | P1 STRIP | THE LOOKOUT kneels at her codex screenfold (6.6 m of amate on the sand), with her turquoise scroll. CANOE inks on "boats", → SHIP on "bigger", BOW on "weapons". On "could be too" the BOW arrow runs the length of the strip, and the camera tracks it to the edge of the light, where the last panel is an empty picture cell. On "picture" its border is ruled in lattice light (diagonals, rays into the dark, ticks), and a faint cold light falls on the paper. | pre.ts, pre-diagram.ts | `PRE.diagram` | `STRIP_AT`, `STRIP_LOOKOUT`, `INK`, `OPEN_HOLD_LEAD`, `RULE_LEAD`, `RULE_DUR`, `P1_CAM` (open / panels / cell / push, per aspect) |
| "Tell" → "Then" (skeptic) | P3 DUO | the two across the fire, the circle tightening; she points at him. In 9:16 the shot is over his shoulder to her. | pre.ts | — | `P3_CAM`, `RADIUS` |
| "Then" → "Every" | P4 SLAM | THE SKEPTIC raises a blank amate sheet and slams it on the sand on "out" (camera kick) | pre.ts | — | `P4_CAM`, `SHEET_SCALE`, `SLAM_FALL`, `PLACES.sheet` (pre-set) |
| "Every" → "Show" | P5 DETAIL | from the sea side, the fire beyond: he leans over the blank sheet and jabs his blade at it on "Ev-", "de-", "-tail" | pre.ts | — | `P5_CAM` |
| "Show" → "Maybe" | P6 SHOW | arms flung out, daring her, the ship behind him | pre.ts | — | `P6_CAM` |
| "Maybe" → "And" | P7 DRAW | she kneels at the sheet. Her brush follows the ink as the figure pointing a stick draws on ("point" → "you") | pre.ts | — | `DRAW_LOOKOUT`, `P7_CAM` |
| "And" → "A" | P8 FALL | whispered: closer and quieter, the fire lower, a whisper scroll. The figure lying down draws on ("fall" → "dead"). | pre.ts | — | `P8_CAM`, `RADIUS.whisper`, `WHISPER_FIRE` |
| "A" → pre end 66.23 | P9 LAUGH | "A stick!": a jagged laugh scroll as he waggles a driftwood stick at her | pre.ts | — | `MOCK_CAM` (pre-set) |
| ch1 66.23 → "stick" | S0 MOCK | the same set-up continues, laughing | ch1.ts | — | `MOCK_CAM` |
| "stick" 66.98 → "(and" | S1 FIRST | HARD CUT WIDE. One ruled line runs from a ship gunport to the warrior at the circle's edge and flashes on arrival | ch1.ts | — | `S1_LEAD`, `S1_CAM`, `LINE_TRAVEL`, `W_AT`, `SHIP_AT` (pre-set) |
| "(and" → "Point" | S1b | "(and you fall)": closer on him. He holds full ink with the line touching him, then his contours un-draw stroke by stroke, the colour drains, and the blank tips into the sand | ch1.ts | — | `S1B_CAM`, `UNINK_END_LEAD` |
| "Point" → "You" | S2 SECOND | along the shore: a second line drops from the inland dark (high left) onto another warrior; "(and you're gone)" | ch1.ts | — | `S2_CAM`, `S2_FROM`, `W_AT_S2` |
| "You" → "How" | S3 THE GAME | the skeptic at the waterline, blade raised at the ship (sea frame right). Behind him, lines rule themselves silently out of the inland dark and three warriors go blank. Rack focus on "allowed". On "game" a lattice game board rules itself across the sand | ch1.ts | — | `S3_CAM`, `S3_PLACES`, `buildBoard()` |
| "How" (quick) → "You" | S4 ALLOWED | the cards stand up word by word on the quick line, then each word is struck as it's sung on the held line ("How" 77.60, "was", "that", "allowed"). In 9:16 the cards stack in two rows. The read-along goes quiet at the bottom | ch1.ts | `B_STICK.allowed` | `CARDS` (row, sizes, cameras), `CARD_RISE_LEAD` |
| "You" → "How" (last) | S5 DODGE | a warrior leaps on "dodge"; the line meets him in the air on "what"; he un-draws and falls blank by "understand" | ch1.ts | — | `LEAPER_AT`, `LEAP_HEIGHT`, `S5_FROM` |
| "How" (last) → 91.40 | S6 SHRINK | crane up: the circle shrinks and the fire gutters (`gutter`), blanks on the sand, the skeptic still facing the ship | ch1.ts | — | `S6` |

Read-along: placement per shot in `LYRIC` (landscape and portrait fractions). Backing answers are scaled by `BACKING_SCALE` (ch1). Per-shot exposure is in `EXPOSURE`. Both sections spread `VOICES` (look.ts).

### Shared hero: THE LATTICE SHIP (`heroes/ps-ship.ts`, owner B)

Metres at scale 1. The bow points along +x, the waterline is at y = 0, the hull is 24 m long and the mainmast reaches 26 m. `SHIP.length` 31 / `SHIP.height` 29.

```ts
const ship = new LatticeShip(cin, { width?: 1.6, intensity?: 2.4, defocus?: 0.4 });
group.add(ship.group);
ship.update(t, { draw: 0..1, glow: 1, toMind: 0..1, pos, scale: 1, heading: 0, bob: 1, construction?: 0..1, light: 1, detail: 1, width? });
ship.drawGlow(cin, amount);                // in hud(): the latticeCore halo into cin.glow
ship.anchor('bow'|'stem'|'stern'|'centre'|'mainTop'|'foreTop'|'mizzenTop'|'brain') / ship.anchor('gunport', 0..9)
ship.light (PointLight, already in the group) · ship.lightInfo() → { pos, color, intensity } (pass to PsShore.update as `ship`)
```

- `draw` draws stroke by stroke: construction first, then keel and hull, masts, sails, rigging, gunports.
- `toMind` folds every line into a lattice brain of the same line count:
  - the hull's battens become the cortex's folded contours;
  - the sails become its slices and the cerebellum's folia;
  - the masts and yards become neurons and the brain stem;
  - the rigging becomes connections.
- The brain sits at `SHIP.brainCentre` (local (0, 12.5, 0)), about 23 m long.
- `detail` is the level of detail: when the ship is small on screen, fine lines fade and far lines thin and dim, so it never blooms into a blob. 2 keeps more lines; it rises automatically with `toMind`.
- The line primitive is `heroes/ps-lattice.ts` (`SegBuilder`, `LatticeLines`, `dimensionLine`). It draws constant-pixel-width ribbons with an energy-conserving defocus, per-kind draw windows, visibility and width, a morph, and a level of detail.

### Shared hero: THE STICK + HOW WAS THAT ALLOWED? (`heroes/ps-stick.ts`, owner B)

```ts
const spec: StickSpec = { from, to, t0, speed? | dur? (0.32), hold? (1.2), fade? (0.45), exit?: 'retract'|'fade', glow?, ticks? (len/28), width? (1.5), flash? };
stickArrival(spec)                          // when it reaches `to` (start unInk from it)
arriveAt({ from, to, at: wordT0, dur })     // a spec that ARRIVES on a word
const sticks = new StickSet(cin, 32);       // many lines, 2 draw calls
sticks.update(t, specs);                    // per sub-frame → [{ arrive, progress, head, live }]
sticks.drawGlow(cin, t, specs);             // in hud()

const q = new AllowedCards(cin, { words?, lit? }); await q.ready; group.add(q.group);
q.update(t, { hits: [4 word t0s], shows?: [rise times], show?, hide?, layout: { centre, size, yaw, pose: 'stand'|'lie', lean, gap, stack, at? },
              from?: Vector3 | Vector3[], travel? (0.22), glow?, surface: 'sand'|'board'|'none' });
q.drawGlow(cin, t); q.cardCentre(i); q.cardTop(i);
```

Each card is amate with a cochineal border, step-frets and corner dots, and its word set in ink. A struck card recoils, its word redraws in ruled lattice light, and a ruled underline with ticks stays under it.

### Recipes

- **Move a hit**: change its lead constant at the top of the section, e.g. `CARD_RISE_LEAD`, `INK` (lead and duration per strip layer), `RULE_LEAD`, `LINE_TRAVEL`, or `UNINK_END_LEAD`. Every hit keys to a word from `*-time.ts`, so a re-timed take moves them all.
- **Change the strip's labels or the question's words**: `copy.ts` `PRE.diagram` and `B_STICK.allowed`. Both are drawn into canvases at setup, so reload the page.
- **Reframe a shot**: its `*_CAM` constant has `[pos, look]` per aspect (`land` / `port`), in metres in A's shore space (fire at the origin, sea toward −z, waterline z ≈ −5.4).
- **The ship too bright or too faint here**: `SHIP_GLOW` and `SHIP_LIGHT` in `pre-set.ts`.
- **Where a struck warrior stands**: `W_AT` (and `W_AT_S2`, `S3_PLACES`) in ch1.ts. The figure cards turn to each shot's camera automatically (`turnTo`).
- **Re-render**:
  - 16:9: `npx tsx render/frames.ts --video stick-3d --at 45,48,51,53,55.5,57,59,61.2,63.8,65.6,67.1,68.3,70.8,73,75.5,76.7,79.3,82.4,84.5,87.4,90 --out /tmp/ps-b --sheet`
  - 9:16: the same with `--w 1080 --h 1920`.

## C · V2A + V2B (builder C)

## D · CH2 + FINAL + OUTRO (builder D)

## E · BR1 + BR2 (builder E)

## Release (exact commands)

## Common edits (song-wide)

## Gotchas (song-wide)
