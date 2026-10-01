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

## Verse 1 / Pre-chorus (builder B)

**Verse 1 · 35.60–56.86** (v1 holds the screen until 0.12 s before the pre-chorus's first word; see `video.ts` sectionAt) and **pre-chorus · 56.86–68.80**, on ay-a's gods' table. Every god's piece stands at `homePos(id)`, the ape on track square 1 (`sections/v1-stage.ts`, continuing the intro).

Files: `sections/v1.ts` (shots, cameras, masks, grade, HUD, lyric placement), `v1-time.ts` (every word time, found by lyric text; also the `findLine`/`wordT` helpers the pre-chorus uses), `v1-stage.ts` (where the pieces stand, their scale, the key/rim lights), `v1-props.ts` (the blueprint pickup truck, the brass lens), `v1-hud.ts` (the players tally, chips, ring callouts, the checklist, the footnote), `sections/pre.ts` (cards, seals, god hands, cameras), `pre-pile.ts` (the pile's rest poses, exported for ch1). Heroes: `heroes/pieces.ts` (THE PIECES, shared; sculpt kit in `heroes/pieces-sculpt.ts`), ay-c's `heroes/cards.ts` (cards, seals, hands), ay-a's `heroes/godtable.ts`. Words: `copy.ts` → `V1`, `PRE`.

| time (s) | shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| 35.60–38.50 | A tiger, redwood | under the tiger mask as it lights; push to the bronze tiger, claws spring on "claws"; whip to the redwood, it shoots up 3× on "height" and the camera rises to its mask; tally rows TIGER CLAWS, REDWOOD HEIGHT | Tiger-god got claws, redwood-god got height | v1.ts · `poseCamera` (A), `godFrame`, `underMask` | `V1.tally`, `V1.tags` | `MASK_IN`, `WHIP_LEAD`, `CLAW_LEAD`, `CLAW_DUR`, `GROW_DUR`, `TALK_GLOW` |
| 38.50–41.24 | B scorpion | the obsidian scorpion coils and strikes on "poison" (venom drop glints), jabs again on "fight" | Scorpion-god got poison, and he's itching for a fight | v1.ts · `poseCamera` (B) | `V1.tally` | `STRIKE_LEAD` |
| 41.24–44.32 | C whale, truck | the brain lights in the lapis whale on "brain"; a blueprint pickup truck balloons out of its head (BRAIN SIZE · AS SUNG on "pickup"), deflates on "truck": (really ≈ 8 kg · 6× yours); holds 0.5 s into the bacteria line | Whale-god got a brain the size of a pickup truck | v1.ts · truck block in `update`, `hud`; v1-props.ts · `TruckGhost` | `V1.whale` | `TRUCK_LEN`, `TRUCK_OUT`, `C_HOLD`, `CORRECTION_HOLD` |
| 44.32–46.34 | D bacteria | low across the table, the colony creeps off its dish like frost; PLAYING FOR 3.5 BILLION YEARS on "winning" | Bacteria-god been winning since the world was muck | v1.ts · `poseCamera` (D), `hud` | `V1.bacteria` | the `spread` window in `update` |
| 46.34–47.24 | E1 the gods look | from the ape's square, up at the masks turning to look down at us ("look") | Then they look at my apes: | v1.ts · `poseCamera` (E), `masks` | (none) | `POV_END_LEAD` |
| 47.24–48.86 | E2 the lens | the brass lens swings between camera and ape on "apes"; ARMOR ✗ FANGS ✗ STING ✗ land on the words; tally row APE NONE | no armor, no fangs, no stings | v1.ts · lens block, `hud`; v1-props.ts · `Lens`; v1-hud.ts · `checklist` | `V1.checklist`, `V1.tally.rows.ape` | `LENS_IN`, `LENS_SIZE`, `LENS_GAP` |
| 48.86–51.40 | F inventory | C's inventory card slides in beside the ape; SIZE SMALL, CLAWS 0, SHELL 0, POISON 0 on "little", "got", "any", "things" | Skinny little primates, don't got any of the things | v1.ts · card block, `poseCamera` (F) | `V1.inventory` | `CARD_LAND_AFTER`, `CARD_SCALE` |
| 51.40–53.53 | G smallpox | under the smallpox mask as it laughs, the lantern-virion pulsing with each laugh; footnote: artistic license | Smallpox-god laughing, "I infect 'em and they die" | v1.ts · `masks` (laugh), `poseCamera` (G); v1-hud.ts · `footnote` | `V1.smallpox` | `laughPulse` offsets in `update` |
| 53.53–56.86 | H the tap, the brain | the ape piece sags on "die"; the gold-ringed hand taps its head on "now" and it springs up; the brain lights as wiring on "brain": THE BRAIN | …and they die" / I said "For now." The trick's the brain behind their eyes. | v1.ts · hand block, `poseCamera` (H), `hud` | `V1.brain` | `SAG_LEAD`, `TAP_IN`, `TAP_OUT`, `BRAIN_IN`, `HAND_SCALE` |
| 56.86–59.50 | P1 tiger card | over the ape-god's shoulder: the tiger-god's hand slaps NO CLAWS · NO FANGS · SNACK beside the ape on "No"; its seal presses on "tiger-god" | "No claws? No fangs? That's a snack!" (Said the tiger-god) | pre.ts · `cardCam`, card loop in `update` | `PRE.cards.tiger` | `SLAP_LAG`, `SLAP_DUR`, `HOLD`, `LIFT`, `FROM_OUT`, `FROM_UP`, `HAND_SCALE` |
| 59.50–62.06 | P2 scorpion card | NO STING · NO SHELL · NO COMEBACK; seal on "scorpion-god" | "No sting? No shell? No comeback!" (Said the scorpion-god) | pre.ts · `cardCam` | `PRE.cards.scorpion` | as P1 |
| 62.06–65.48 | P3 redwood card | TOUCH THE SKY? · 300 FT slaps on "Touch"; cut to the redwood's foot looking up its full height with a 300 FT ruler; back to the card for the seal on "redwood-god" | "Touch the sky? Baby, I'm three hundred feet!" (Said the redwood-god) | pre.ts · `poseCamera` (redwood beat), `hud` ruler | `PRE.cards.redwood`, `PRE.redwood` | `REDWOOD_AFTER`, `SEAL_BACK` |
| 65.48–68.02 | P4 bacteria card | BRAINS: NONE · RECORD: UNBEATEN; seal on "bacteria-god" | "Brains? I got none, and I've never been beat!" (Said the bacteria-god) | pre.ts · `cardCam` | `PRE.cards.bacteria` | as P1 |
| 68.02–68.80 | P5 the pile | crane up over the four sealed cards round the tiny ape; the masks lean in (ch1 opens here) | (tail) | pre.ts · `poseCamera` (s 4); pre-pile.ts | (none) | `PILE_AFTER`, `PILE` |

### Common edits (verse 1, pre-chorus)
- **Change a word** (tally rows, tags on the bases, the whale correction, the checklist, the inventory rows, the footnote, THE BRAIN, the card fronts and backs, the 300 FT ruler): `copy.ts` → `V1` / `PRE`. Base tags and card art are built at setup (reload).
- **Move a hit**: word times live in `v1-time.ts` (`T.claws`, `T.height`, `T.poison`, `T.pickup`, `T.truck`, `T.checks`, `T.rows`, `T.now`, `T.brain` …) and `pre.ts` `preTimes` (`T.slap[i]`, `T.seal[i]`); shift with the named leads at the top of `v1.ts` / `pre.ts`.
- **Cut points**: `shotAt` in each file (every cut lands `CUT_LEAD` before its line's first word; shot C holds `C_HOLD` into the next line).
- **Where a piece stands / how big**: `v1-stage.ts` (`spotOf`, `GOD_SCALE`, `APE_SCALE`, `APE_SQUARE`); it must match the intro (ay-a) and ch1's pile (`pre-pile.ts`).
- **A piece's look or animation**: `heroes/pieces.ts` (shared by the intro, choruses, verse 2 and the bridge: check them too). Its header documents every param.
- **Grade**: `GRADE` at the top of `v1.ts` / `pre.ts`.

### Gotchas (verse 1, pre-chorus)
- v1 owns 35.60–56.86, past the score's 56.02 (`video.ts` hold-back); `v1Times().t1` is the real end.
- Pieces use their own reflection environment (`hallEnvironment()` in pieces.ts), not `scene.environment`: with no per-material `envMap`, three r186 forces `envMapIntensity` to 1 and the bases go milky silver.
- Cards rest on the track tiles (`GT.tileY`); at table height they hide under the tiles. Pile cards step up 4 mm each so overlaps never z-fight.
- `pre-pile.ts` is imported by ch1 (ay-c) to rebuild the identical pile: change `PILE` and the chorus follows.
- The lens is real transmission glass (MeshPhysicalMaterial): it needs something lit behind it, so it always sits between the camera and the ape.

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
