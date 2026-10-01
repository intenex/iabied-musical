# Edit map · No. 02 "And Yet" (`andyet-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-02.md](../../../../docs/storyboard-02.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, pre1 → `pre.ts`, ch1/ch2/ch3 → `chorus.ts` (per-id state), v2, bridge, outro.
- Score: `src/videos/and-yet/score.ts`. Timing: `public/timing/and-yet.json` (from `songs/02-and-yet/timing.json`, anchors in `songs/02-and-yet/anchors.json`).
- Every word on screen: `copy.ts`.

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |

## Common edits
*(filled in as the sections are built: see docs/11-editing.md for the general recipes)*

## Re-render a single moment
```bash
npx tsx render/frames.ts --video andyet-3d --at 69.8,80.1 --out /tmp/ay
npx tsx render/frames.ts --video andyet-3d --at 69.8,80.1 --w 1080 --h 1920 --out /tmp/ay-p
```

## Gotchas
*(builders add as they find them)*

## Bridge (builder E)

**124.00–154.04** (the bridge holds the screen from 0.12 s before "Now" until 0.12 s before ch3's first word; see `video.ts` sectionAt). Cold: candles out, the beat gone, one figure of light.

Files: `sections/bridge.ts` (the shots, camera, grade, HUD, lyric placement), `bridge-time.ts` (every word time, found by lyric text), `bridge-speed.ts` (chip, neuron, division), `bridge-statues.ts` (marble skin, bubble, the AI's clock), `bridge-einstein.ts` (the bust sculpt and its copies), `bridge-vault.ts` (racks, brain, plaster mold), `bridge-hands.ts` (the sketch, the sign), `bridge-calls.ts` (No. 01's call chips; exported for ch3). Heroes: `heroes/lightplayer.ts` (the new player; shared with A and C), `heroes/ay-bridge-mc.ts` (marching cubes for the SDF sculpts). Words: `copy.ts` → `BRIDGE`.

| time (s) | shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| 124.0–128.6 | S1 the new player | a seed of light on "god"; the eighth chair slides in on "pulls"; the figure grows from its brain down on "chair"; the AI piece grows in its hand on "and", its arm of light stretches over the board and sets it on NOW on "AI" | Now a new god pulls a chair up, and its piece is AI | bridge.ts · `s1` | (none) | `SEED_LEAD`, `CHAIR_DUR`, `GROW_DUR`, `PIECE_GROW`, `PLACE_LEAD`, `PLAYER_SCALE`, `AI_AT`, `APE_AT` |
| 128.6–133.6 | S2 inventory card | the gods' card slides in by the AI piece, one row per word (claws, shell, body, brain); on "Sound" the ape's own verse-1 card beside its piece and the gold-ringed hand freezes mid-point | No claws, no shell, no body, just a brain. Sound like mine? | bridge.ts · `s2` | `BRIDGE.card`, `BRIDGE.apeCard` | `CARD_SCALE`, `HAND_SCALE`, `HAND_IN`, `HAND_AT` |
| 133.6–136.3 | S3 the chip | a chip with a clock in its heart: the hand is a solid disc of light; BILLIONS / SECOND on "billions" | And a computer chip ticks billions of times a second | bridge.ts · `s3`, bridge-speed.ts · `Chip`, `Gauge` | `BRIDGE.speed.chip/chipRate` | `SPEED_AT`, `Speed.L` |
| 136.3–139.3 | S4 the neuron, the division | the neuron's clock sweeps once a second (one tick per spike); 100 / SECOND on "hundred"; line 1 types on "Lowball", the handicap on "math" | Fast brain cell fires a hundred. Lowball the math, I reckon | bridge-speed.ts · `Neuron`, `TypeLine`, `Speed.update` | `BRIDGE.speed.cell/cellRate/eq1/eq2/eq2note` | the reveal windows in `Speed.update` |
| 139.3–141.9 | S5 10,000× | = 10,000× FASTER slams on "ten" (camera kick, flash); on "To" the instruments fold into the board and we push to the player's head | Still ten thousand times quicker. To a mind like that | bridge.ts · `s3` | `BRIDGE.speed.result/resultSub` | the `away` fold, `hit(t, T.ten)` shake |
| 141.9–144.0 | S6 statues | the human pieces turn to veined marble from the base up; the bubble gets out "Hello" a letter at a time while the AI's clock turns one full hour: 1 WORD / HOUR | We're statues talkin' one word an hour, flat | bridge.ts · `s6`, `s6cam`; bridge-statues.ts | `BRIDGE.statues` | `FREEZE_DUR`, `HUMANS_AT`, `HAND_S6` |
| 144.0–146.4 | S7 Einstein | a light bust of Einstein pasted in doubling waves (1, 2, 4 … 44) down the bright spiral; COPIES n counter, caption, note | Copy-paste an Einstein, never gets old | bridge.ts · `s7`, `layoutEinsteins`, `e7cam`; bridge-einstein.ts | `BRIDGE.einstein` | `N_EINSTEIN`, `PASTE_LEAD`, `PASTE_GAP` |
| 146.4–147.2 | S8 the vault | one human brain on a plinth; a thousand racks of light rise row by row across the board behind it | Bigger memory, | bridge.ts · `s8`; bridge-vault.ts · `Vault` | `BRIDGE.memory.brain/vault` | `VAULT_AT`, `VAULT_GAP`, `VAULT_SCALE` |
| 147.2–149.2 | S8b self-edit, the mold | the skull lattice opens on "upgrades", the core's old wiring burns out and an ordered new section grows in by "mind"; light leaks through the plaster cast's cracks, which burst on "breaks" | upgrades its own mind, breaks the mold | bridge.ts · `s8b`; bridge-vault.ts · `Mold`; lightplayer `open`/`rewire` | `BRIDGE.memory` | `OPEN_DUR` |
| 149.2–150.6 | S9 six fingers | a pencil sketch draws itself on an easel: a hand with six digits; 6 FINGERS callout (red) | AI drew six-finger hands, | bridge.ts · `s9`; bridge-hands.ts · `Sketch.paint` | `BRIDGE.hands` | `EASEL_R`, `EASEL_SIDE`, `DRAW_DUR` |
| 150.6–151.7 | S9b the gods laugh | reverse across the table: the masks laugh and shake; the painted sign ILLUSTRATORS' JOBS ARE SAFE pops up | you laughed, you felt so strong | bridge.ts · `s9`, `masks` | `BRIDGE.hands.sign` | the `cM` camera in `s9` |
| 151.7–154.0 | S10 the floor, the calls | the wrong hand erases and a right one draws in, shaded (5 FINGERS, blue); the sign is lowered; HOW SOON: HARD CALL on "ever", WHERE IT ENDS: EASY CALL on "be." | That's as dumb as it's ever gonna be. It won't be long. | bridge.ts · `s9`, `hud`; bridge-calls.ts · `drawCalls` | `BRIDGE.calls`, `BRIDGE.hands` | `REDRAW_DUR`, `callsLayout` |

### Common edits (bridge)
- **Change any word** (card rows, labels, the division, the bubble, the sign, the chips): `copy.ts` → `BRIDGE`. 3D labels and the sign are built at setup (reload the page).
- **Move a hit**: every time is a lyric word looked up in `bridge-time.ts` (e.g. `T.ai`, `T.billions`, `T.lowball`, `T.ten`, `T.breaks`); shift it with the named lead/duration at the top of `bridge.ts`.
- **Cut points between shots**: `Bridge.shotAt` (each shot opens `CUT_LEAD` before its first word).
- **The player's look** (thread colour, skin lines, brightness): `heroes/lightplayer.ts` uniforms `uCher`/`uHot` and the `SHELL_FRAG` line frequencies. It is shared with the outro and ch3, so check those too.
- **Grade**: `GRADE` at the top of `bridge.ts`.

### Gotchas (bridge)
- `bridge.ts` owns 124.00–154.04, not the score's 122.55–153.32 (`video.ts` hold-back rule). `ctx.clock.range('bridge')` still reports the score's range; the bridge uses its own word times.
- Cards (`heroes/cards.ts`): `set({ pos })` is world; `lift` and the slide-in `from` are card units inside the scaled `card.group`.
- The marble statues are a second skin over B's pieces sharing their skeletons (`marbleSkin`), so a piece re-sculpt in `pieces.ts` carries over automatically.
- The sketch is a canvas redrawn in `prepare()` (it only repaints when its draw progress changes).
