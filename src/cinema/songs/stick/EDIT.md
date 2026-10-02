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

Files: `sections/ch2.ts` (chorus 2 on the boards), `sections/final.ts` (the final chorus: the beach, the pull-back, the board of night), `sections/outro.ts` (only waves). Word times: `sections/ch2-time.ts` (the chorus's line + word lookups, `screenSpan()` for when a section is on screen, `FB_CH2`), `sections/final-time.ts` (`FB_FINAL`), `sections/outro-time.ts` (`FB_OUTRO`); every hit is found by the line's text then the word's text, and the `FB_*` seconds are only fallbacks. Helpers: `sections/ch2-hand.ts` (the player's codex hand, an extruded bark-paper cut-out), `sections/final-board.ts` (`NightBoard`: the board ruled in lattice light, screen-space lines, the lit square's firelight border), `sections/final-mind.ts` (`MIND`: where the mind hangs, shared by the final and the outro; builder E's br1 copies it). Words: `copy.ts` `CH2`, `FINAL`, `OUTRO` (+ `SHARED.endCard`). Heroes used (read-only): builder A's `ps-shore.ts` (`PsShore`, `SHORE`, `gradeShore`) and `ps-codex.ts` (`CodexFigure`, `FIGURE_POSES`), builder B's `ps-ship.ts` (`LatticeShip` at `toMind: 1`) and `ps-stick.ts` (`StickSet`, `arriveAt`, `AllowedCards`), builder C's `ps-boards.ts` (`Ladder`, `struck`, `hop`, `PoolLight`). Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots across a cut.

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| ch2 133.7 → "Point"² −0.14 | A | the chessboard of builder C's ladder (the same four boards as v2b): the paper king walled in behind its pawns (tag SAFE); on "stick" a ruled line from the dark beyond its own back edge strikes it from behind; it un-inks and tips onto its pawns on "fall" | ch2.ts | `CH2.safe` | `CHESS_FEN`, `A_PIECE`, `A_FROM`, `A_TIP`, `STICK_RULE`, `STICK_W`, `CAM.a/aP` |
| → "You"¹ −0.14 | B | the hidden-pieces board: a line out of the fog strikes the paper bishop; it tips on "gone" (tag HIDDEN PIECES) | ch2.ts | `CH2.fog` | `B_LEAD`, `B_PIECE`, `B_FROM`, `B_TIP`, `CAM.b/bP`, fog amount in `update()` |
| → "How"¹ −0.12 | C | the player's codex hand grips its queen (YOUR MOVE); the line arrives first, from off the board (FROM OFF THE BOARD), the queen tips, the hand jerks back; on "game" the camera lifts over the whole ladder and lines already ruled across the velvet converge on every board | ch2.ts, ch2-hand.ts | `CH2.move`, `CH2.offBoard` | `C_LEAD`, `C_PIECE`, `C_FROM`, `HAND_REACH`, `HAND_GRIP_H`, `HAND_LEN` (ch2-hand), `AHEAD_PER`, `CAM.c/cP/c2/c2P` |
| → "You"³ −0.22 | D | from above: HOW WAS / THAT ALLOWED? on codex glyph-cards lying across the squares (pieces under them step off for the shot), each struck from off the board on the held line's words | ch2.ts | `CH2.how` | `D_LEAD`, `HOW_SIZE`, `HOW_SIZE_P`, `HOW_RANKS`, `CAM.d/dP` (strike origins in `howState()`) |
| → "How"³ −0.3 | E | the knight on d4, attacked by two pawns: its planned L (d4 → d6 → e6) dashes itself in firelight (DODGE), e6 is already ruled round in lattice light with a faint construction line aimed at it (ALREADY AIMED HERE); on "dodge" it hops its L and the line meets it as it lands; it un-inks and tips | ch2.ts | `CH2.dodge`, `CH2.aimed` | `E_LEAD`, `E_FROM`, `E_TO`, `E_LINE_FROM`, `HOP`, `AIM_LEAD`, `L_DRAW`, `DASHES`, `E_SHUTTER`, `CAM.e/eP` |
| → 157.0 | F | from above: the empty square, a small pool of light closing on it, the chessboard's pool dimming | ch2.ts | — | `F_LEAD`, `F_POOL`, `CAM.f/fP` |
| final 205.0 → "Point"² −0.12 | A | the beach at night (builder A's shore): warriors at the circle's edge with blades raised at the sea, the skeptic at the waterline, the lookout scanning; the lattice mind far out over the sea; on "stick" a ruled line from the mind strikes w5, who un-inks on "fall" | final.ts | — | `WARRIORS`, `A_VICTIM`, `SKEPTIC_AT`, `LOOKOUT_AT`, `STICK_RULE`, `STICK_W`, `UNINK_TAIL`, `CAM.a/aP` |
| → "You"¹ −0.12 | B | higher and closer: two lines from the mind strike w1 and w2 at once on "stick" | final.ts | — | `B_LEAD`, `B_VICTIMS`, `CAM.b/bP` |
| → "How"¹ −0.1 | C | THE PULL-BACK: off the skeptic at the waterline, straight up until we look down on the lit circle: one square of firelight (a warm pool, its square bordered in fire) on a board of night, faint lattice rulings over the paper sand and sea drawing themselves outward and flaring on "game"; tags THE LIT CIRCLE / THE BOARD | final.ts, final-board.ts | `FINAL.circle`, `FINAL.board` | `C_LEAD`, `RISE_H`, `RISE_EARLY`, `SQUARE`, `BOARD_R`, `BOARD_LINES`, `BOARD_DARK`, `BOARD_MOON`, `SKY_FILL`, `SEA_Y`, `SEA_SLOPE`, `REVEAL_LAG`, `REVEAL_AT_GAME`, `POOL`, `FIRE_HIGH`, `CAM.c0/c1` |
| → "You"³ −0.25 | D | the camera tilts out to the horizon: HOW WAS THAT ALLOWED? stands huge on the board as unlit codex cards (a two-line sign in 9:16), each struck by a line from the mind on the held line's words; tag THE NEW SHIP | final.ts | `FINAL.how`, `FINAL.mind` | `D_LEAD`, `TILT`, `HOW_SIZE`, `HOW_SIZE_P`, `HOW_AT`, `HOW_AT_P`, `HOW_LEAN`, `HOW_GLOW`, `MIND_D`, `CAM.d/dP` |
| → "allowed"³ | E | the camera swoops back over the lit square and sinks toward it while thin ruled lines rule themselves toward it from every side; all arrive on the last "allowed" | final.ts | — | `E_LEAD`, `E_SWOOP`, `E_SINK`, `CONVERGE_N`, `CONVERGE_R`, `CONVERGE_W`, `CAM.e/eP` |
| → 229.3 | X | black (exposure 0, so the read-along finishes over it) | final.ts | — | `BLACK_LAG` |
| outro 229.3 → "This" −1.5 | A | out of black: the fire low and guttering; the skeptic seated on his stone, facing the fire, his back to the sea, running the whetstone along the obsidian edge in slow strokes; his calm say-scroll | outro.ts | — | `FADE_IN`, `FIRE_LOW`, `GUTTER`, `STROKE`, `SKEPTIC_AT`, `SHIELD_AT`, `CAM.a/aP`, `AP_A` |
| → "mind" | B | the crane up and back: the mind far out over the sea at the upper left, the lookout at the waterline looking out at it (thin whisper-scroll), the skeptic facing the fire with his back to it; focus racks to the mind on "ship", it brightens on "mind" | outro.ts, final-mind.ts | — | `CRANE_LEAD`, `CRANE_TAIL`, `RACK`, `MIND_GLOW`, `MIND_HOLD`, `LOOKOUT_AT`, `GLADE`, `CAM.b/bP`, `AP_B` |
| → 242 | C | hold; the fire gutters out; the end card bottom-left (16:9) / centred low (9:16) over the last waves | outro.ts | `SHARED.endCard` | `FIRE_LAG`, `FIRE_OUT`, `CARD_LAG`, `CARD_FADE`, `CARD_LEFT` |

Lyrics: each section's `lyrics()` spreads `VOICES` (look.ts). ch2 places the read-along per shot on a clean band of velvet or board edge (`LYRIC`), with the choir's answers "(and you fall)" / "(and you're gone)" at phone size (`BACKING_SCALE`, as ch1); the read-along goes `quiet` under the question cards (ch2 D, final D). The outro's two spoken lines sit low over the dark sand. The cast is told by the codex speech scrolls (builder A's `speak()`), the fonts and the colours; no credits anywhere (directive 5).

### Recipes

- **Change a tag or the end card**: `copy.ts` `CH2` / `FINAL` / `SHARED.endCard` (HUD text, live on reload).
- **Move a hit or a cut**: the shot starts are `shotAt()` in each file (each `X_LEAD` before its word); hits key to `T.<word>` (names in `ch2-time.ts` `ChorusFB`, `outro-time.ts` `FB_OUTRO`). A stick ARRIVES on its word (`arriveAt`, travel `STICK_RULE`).
- **Strike a different piece / a different warrior**: ch2 `A_PIECE`, `B_PIECE`, `C_PIECE`, `E_FROM`/`E_TO` (square names; the chess position is `CHESS_FEN`); final `A_VICTIM`, `B_VICTIMS` (w1..w5 in `WARRIORS`).
- **Move the mind** (both the final and the outro): `final-mind.ts` `centre` and `half`. Tell builder E (br1's `MIND_AT` copies it).
- **The board fainter / brighter / bigger squares**: final.ts `BOARD_LINES`, `BOARD_DARK`, `SQUARE` (one square holds the lit circle); the line look itself is `final-board.ts` (`uPx` width, the `0.34` brightness, distance fade, the firelight border).
- **The pull-back higher / the lit circle bigger from above**: `RISE_H`, `CAM.c1`; `POOL` (the warm pool's radius and strength), `FIRE_HIGH`.
- **The question cards**: ch2 `HOW_SIZE`/`HOW_SIZE_P` (lying on the squares, `HOW_RANKS` step off); final `HOW_SIZE`, `HOW_AT`, `HOW_LEAN`, `HOW_GLOW` (standing, unlit; 9:16 is `signAt()`).
- **More / fewer converging lines**: final `CONVERGE_N`, `CONVERGE_R` (start ring, m), `CONVERGE_W`.
- **The fire in the outro lower / out sooner**: outro `FIRE_LOW`, `GUTTER`, `FIRE_LAG`, `FIRE_OUT`; the end card follows `CARD_LAG` after the fire starts to die.
- **The sharpening faster**: outro `STROKE` (s per stroke; builder A's `sharpen` 0→1 runs the stone hilt to tip).
- **Re-frame a shot**: its `CAM` entry (16:9 / `…P` for 9:16); ch2's are offsets from the shot's subject square.
- **Re-render** the D sections' key frames (add `--w 1080 --h 1920` for 9:16):
  `npx tsx render/frames.ts --video stick-3d --at 135.4,136.8,138,139.4,141,143.5,145,147.8,150.5,153,155.8,207.7,209,210.3,212.8,215.5,217.3,219.9,222.7,225,227.3,230,232,234.5,236.8,240 --out /tmp/ps-d --sheet`

### Gotchas

- The grade's `fade` dims the HUD too (the read-along); the final's black and the outro's fade-up use `exposure` instead.
- The sea half of the board is a sloped plane that rides just over builder A's paper wave crests (they grow 1.2 cm taller per metre out); `SEA_Y`/`SEA_SLOPE` must match the sand half at the waterline or the rulings kink there.
- Figures are cards: they turn to face the camera (`turnTo`). Once the final's crane leaves the ground they keep the turn they had at the start of the rise, so nobody spins.
- The mind's brightness adds up at a distance: keep `MIND_GLOW` low (the final dims it further over the cards, `MIND_D`).

## E · BR1 + BR2 (builder E)

## Release (exact commands)

## Common edits (song-wide)

## Gotchas (song-wide)
