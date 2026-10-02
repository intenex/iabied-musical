# Edit map · No. 07 "Hopes and Copes" (video id `hopes-3d`)

Storyboard: `docs/storyboard-07.md` · brief: `docs/book/07-hopes-and-copes.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/hc-*.ts`.

Builders fill in their rows and recipes; the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–16.6 | intro | A | `sections/intro.ts` |
| 16.6–32.1 | v1 | A | `sections/v1.ts` |
| 32.1–52.4 | v2 | B | `sections/v2.ts` |
| 52.4–66.1 | v3 | B | `sections/v3.ts` |
| 66.1–79.5 | v4 | C | `sections/v4.ts` |
| 79.5–93.7 | ch | C | `sections/chorus.ts` |
| 93.7–117.4 | patter | D | `sections/patter.ts` |
| 117.4–138.1 | interlude | D | `sections/interlude.ts` |
| 138.1–147.5 | final | E | `sections/final.ts` |
| 147.5–184.0 | coda | E | `sections/coda.ts` |

## INTRO + V1 (builder A)

_Shot table (time · shot · what's on screen · file · copy group · constants), shared hero APIs, and recipes for common edits._

## V2 + V3 (builder B)

Files: `sections/v2.ts`, `sections/v3.ts` (shots, constants at the top), `sections/v2-time.ts` (every word time for both verses, keyed by text), `sections/v2-set.ts` (the office + the theatre on the desk at `OFFICE.theatre`), `sections/v2-letter.ts` (the letter run: envelope → card → stamp → tally, on builder A's heroes), `sections/v2-ledger.ts`, `sections/v2-map.ts`, `sections/v2-watts.ts`, `sections/v3-pets.ts`, `sections/v3-art.ts`. Words: `copy.ts` `V2`, `V3`. Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots across a cut.

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| v2 32.3 → "The" | A | the letter shoots from the tube, the camera follows it down; card No. 2 slides out, the chorus line prints on it | v2.ts, v2-letter.ts | `V2.card` | `A_SHOOT`, `A_CAM`, `A_FOV`; `SLIDE_AFTER` (v2-letter) |
| "The" → "That" | B | the economists' ledger: the theorem and the book's table (Lowtechnia 10 h / 10 h, Hightechistan 2 h / 1 h), the trade diagram; the dip pen writes BOTH GAIN ✓* (a real theorem) from "profit" | v2.ts, v2-ledger.ts | `V2.ledger` | `LEDGER_AT`, `B_DIST`, `B_ELEV`, `B_FOV`, `B_WRITE_TAIL`; `LEDGER.verdict` |
| "That" → "they" | C | the magnifier slides onto the fine print, settling on "survive": *Assumes both countries go on existing. | v2.ts, v2-ledger.ts | `V2.ledger.fine` | `C_DIST`, `C_ELEV`; `LEDGER.lensR`, `.mag`, `.lensRestU` |
| "they" → "And" | D | the theatre's header, then the curtain rolls up on A MAP OF TWO NATIONS; from "take" to "anyway" the machine's blue ink floods LOWTECHNIA (us) | v2.ts, v2-map.ts | `V2.map` | `D_CURTAIN_LEAD`, `D_FILL`, `D_LIFT` |
| "And" → "It" | E | a paper woman, the ONE HUMAN dial (springs to 100 W on "hundred"), a glowing 100 W Edison bulb (lights on "burn") | v2.ts, v2-watts.ts | `V2.dial`, `V2.bulb` | `E_WOMAN_X`, `E_DIAL_X/Z/R`, `E_BULB_X/H`, `E_SPRING` |
| "It" → "it'd" | F | the balance: her pan rises as the machine's blue goods (made from the same 100 W) pile into the other, tipping on "would" | v2.ts, v2-watts.ts | `V2.balance` | `F_SPAN`, `F_HEIGHT`, `F_GOODS`, `F_TILT` |
| "it'd" → v2 end | G | card No. 2: the stamp on "thrive", PREMISE NOT MET; tally 1 → 2 | v2.ts, v2-letter.ts | `V2.verdict` | `G_PRINT`, `G_PRINT_YAW`, `G_DIST`, `G_ELEV`; `SLAM` (v2-letter) |
| v3 52.5 → "cats" −0.55 | A | letter No. 3: card IT WILL KEEP US AS PETS (engraved cat on a cushion), the line prints | v3.ts, v3-art.ts | `V3.card` | `A_SHOOT`, `A_CAM` |
| → "We" | A2 | the curtain's roller rises across the cushion: a real cat curled on it, on "cats" | v3.ts, v3-pets.ts | — | `A2_LEAD`, `CUSHION_X`, `CAT_H` |
| "We" → "end" −0.35 | B | the cat pads off; the wolf prowls on, lit cold; on "dog" it spins (with a puff) into a Labrador that takes the cushion; the board flies in, wolf → dog (we bred a better wolf); on "built" the PATENT AUTOMATIC HOUND rolls on, key turning | v3.ts, v3-pets.ts | `V3.bred`, `V3.hound` | `WOLF_FROM/TO`, `SPIN`, `HOUND_FROM/AT`, `BOARD_AT` |
| → "And" | C | the pale parlour couch: muddy prints across it as the dog walks ("muddy" → "couch"); the hound beside it, spotless; the shop card flies in on "couch"; SOLD flips over on "breed" | v3.ts, v3-pets.ts | `V3.shop`, `V3.sold` | `COUCH_X`, `SHOP_AT` |
| "And" → "mind" | D | THE GRAND EXHIBITION: blue-lit things win the rosettes (BEST IN SHOW on "best", 2nd and 3rd on "anything"); a paper man in a top hat on the floor, HUMAN · not placed | v3.ts, v3-pets.ts, v3-art.ts | `V3.podium` | `PODIUM_X`, `MAN_X`, `MAN_H` |
| "mind" → v3 end | E | card No. 3: the stamp on "need", BETTER BREED AVAILABLE; tally 2 → 3 | v3.ts, v2-letter.ts | `V3.verdict` | `E_PRINT`, `E_PRINT_YAW`, `E_DIST` |

Per-shot exposure lives in `GRADE` at the top of each section (the paper close-ups sit in the lamp's hot pool).

### Shared hero: the Theatre of Proofs (`heroes/hc-theatre.ts`, owner B)

Metres. `th.root` origin = the proscenium's foot on the desk (+z toward the audience); the stage floor is at `THEATRE.FLOOR_Y`; actors go in `th.stage` (origin = centre of the playing area on the floor; x ±0.25, z ±0.11, +z downstage). Opening `OPEN_W × OPEN_H` = 0.56 × 0.38 at scale 1; the office puts it at `OFFICE.theatre` (scale 0.8).

```ts
const th = await Theatre.create({ env: cin.envMap, title?, sub?, slots?: 3, candles?: 9, lights?: 3, shadows?: false });
group.add(th.root); th.root.position.copy(OFFICE.theatre.pos); th.root.scale.setScalar(OFFICE.theatre.scale);
th.paint(slot, (c, w, h) => { ... });        // paint a backdrop (2048 × 1400 canvas); from prepare() for animated drops
th.paintWings((c, w, h, side, i) => { ... }); // repaint the wing flats (transparent = cut away)
th.slotMesh(slot) / th.slotSize               // add overlays to a backdrop (they fly with it)
th.update({ t, curtain: 0..1 (1 = up), drops: [1, 0, 0], footlights: 1, flicker: 1, glow: 0.5, tint, stageKey: 1, keyAim, keyTint });
curtainCurve(t, tUp, tDown?, dur?)           // 0..1 with a settle; th.frontShot({ portrait, fill, lift, side, fov, aim }) → { pos, target, fov, focus }
th.stageWorld(local) / th.openingWorld()
PAINT.ground / sky / wash / hatch / ink / label / vignette   // hand-tinted engraving helpers for backdrops
```

Gotchas: the stage is lit by its own footlights and the `stageKey` spot in the flies (the office lamp can't reach inside the box). A bright cream backdrop needs the shot's exposure lowered (~0.85). The curtain is an act-drop that rolls up onto its roller (it never leaves the box).

### Shared hero: the paper people (`heroes/hc-silhouette.ts`, owner B)

```ts
const s = new Silhouette({ kind: 'man' | 'woman' | 'child' | 'youth', figure: 'bust' | 'full', mode: 'cutout' | 'portrait' | 'standee' | 'card',
  height: 0.12, facing: 1 | -1, hat?: boolean, arm?: 0..1, frame?: 'gilt' | 'ebony', env: cin.envMap, pieces?: 120, seed?, shadows? });
group.add(s.root);                                   // feet (or bust base) on its origin, facing +x, card in the x/y plane
s.update({ t, fade?: 0..1, apart?: 0..1, drift?: Vector3 (world), spread?, sway?, glow?, tint? });
s.pieceCount; s.pieceWorld(i); s.headWorld(); s.size
drawSilhouette(c, kind, x, y, h, { figure, facing, hat, arm, color })   // 2D, for engravings and cards
```

Gotchas: black paper reads as a silhouette only against a light ground (a cream backcloth, a card): on a dark set it vanishes. `apart` tears the shape into torn paper tiles that lift and drift (builder D's atoms can take over from `pieceWorld(i)`).

### Recipes

- **Change any word** (ledger, map labels, dial, tags, board, shop card, SOLD, podium, verdicts): `copy.ts` `V2` / `V3`, then reload (they're drawn at setup).
- **Move a cut**: the `cuts` object in each section's `setup()` keys every cut to a word in `v2-time.ts`; change the word or `CUT_LEAD`.
- **Re-time a hit** (the flood, the dial's spring, the pen, the spin, the hound's roll, the rosettes): find it in `update()`; each is `seg(t, T.<word>, ...)`. Word names: `FB_V2` / `FB_V3` in `v2-time.ts`.
- **Re-frame a shot**: the shot's camera constants at the top (`*_DIST`, `*_ELEV`, `*_FOV`, `*_CAM`; `l` = 16:9, `p` = 9:16), or its branch at the bottom of `update()`.
- **Brighter / darker shot**: `GRADE[shot].exposure`.
- **Repaint a backdrop**: v2 `paperSky` / `nightCloth` (v2.ts), the map (`v2-map.ts`), v3 `parlour` / `showHall` (`v3-art.ts`).
- **Swap the stage props' places**: the stage-local x constants (`E_*`, `CUSHION_X`, `COUCH_X`, `PODIUM_X`, `MAN_X`, `HOUND_AT`).
- **Re-render** v2 + v3 key frames: `npx tsx render/frames.ts --video hopes-3d --at 33,36.5,40,43.5,46.5,50,52,54.5,57.5,58.6,61,64,65.9 --out /tmp/hc-b --sheet` (add `--w 1080 --h 1920` for 9:16).

## V4 + CHORUS (builder C)

_Shot table (time · shot · what's on screen · file · copy group · constants), shared hero APIs, and recipes for common edits._

## PATTER + INTERLUDE (builder D)

_Shot table (time · shot · what's on screen · file · copy group · constants), shared hero APIs, and recipes for common edits._

## FINAL + CODA (builder E)

_Shot table (time · shot · what's on screen · file · copy group · constants), shared hero APIs, and recipes for common edits._

## Release

_The director fills this in._
