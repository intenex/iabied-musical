# r3-body: June's and Felix's proportions and the forms of their bodies and clothes

Brief: [brief.md](brief.md). Mine: `rig.ts` (DIMS, the bind pose), `sculpt.ts` except the hair, `character.ts`, `bake.ts`,
`worker.ts`, the cloth panels in `follow.ts`, `labs/look-toy.ts`. Branch `r3-body`, dev server :5456, a frozen copy of my
tree :5656 (for QA while editing), the baseline (origin/anim-r3 at 6b5d75da3, worktree `out/wt-r3-body-base`) frozen on :5556.
Scratch: `~/code/iabied-musical/out/r3/body/`.

## RESUME HERE

**State:** part 1 step 1 (the proportions) landed. Part 1 step 2 (the body's forms: sloped shoulders, a slimmer waist and
limbs) is next, then part 2 (the garments' forms) and part 3 (skinning at the shoulders, elbows, wrists, neck).

**Landed**
- step 1, the proportions (`rig.ts` DIMS, `character.ts`): June `headScale` 0.78, Felix 0.80. Each head's pivot (`head`,
  the top of the neck) is raised by exactly what the eyes came down inside the smaller head (June 0.33 -> 0.358, Felix
  0.33 -> 0.355 sculpt units), so **the eye level is where it was**: eye-lines, hand-to-face targets and the cameras'
  eye bands are unchanged, and the freed height is neck. June's neck 0.050 -> 0.043 (slender), Felix's 0.054 -> 0.056;
  shoulders out 8% (June `shoulderX` 0.118 -> 0.128) and 9.5% (Felix 0.126 -> 0.138). Hips, spine joints, limb lengths,
  the shoulder joint's height and the hands are untouched. `character.ts` pose(): the look's eye point now takes the head's
  scale (it read the unscaled anchors). Ada and Okafor are unchanged.
  - How `headScale` is applied: `character.ts` scales `headGroup`, and everything of the head is its child or reads its
    world matrix: the face, eyes, lids, brows, teeth (`ToyFace`), the hair and its lock bones, the QA's cranium/face solids
    (`qa.ts` via `c.head.matrixWorld`), the look's head outline, `perform.ts` hand-to-head contacts (4409, 5767) and
    `gestures.ts` temple (296). The neck piece and the jaw's carve read `headScale` in `sculpt-face.ts`. Nothing else
    needed a fix.
  - **Framing (for r3-light):** the eyes are where they were. The crown is lower (June 5.6 cm, Felix 5 cm), the chin
    higher (about 3.6 cm), the head 22% / 20% narrower. So pinned closes have that much more headroom and the head fills
    less of the frame; a close framed on the eyes stays centred. Wides read as before with smaller heads.

**Verify:** `npx tsx render/frames.ts --video book-01 --at 30,41,58,84 --out <dir> --base http://127.0.0.1:5456 --q '&toysamples=4'`;
16 at 8.4, 24, 33.7, 45.6 (the face rub lands on the forehead); 19 at 12, 37, 51; 14 at 1 (the kettle), 16.3.
QA: `npx tsx render/toy-qa.ts --video book-01 --crops 0 --base <frozen server> --out <dir>/book-01`, then
`python3 tools/toyqa/qadiff.py <base dir> <new dir> book-01`.

**Switches:** set `headScale: 1, head: 0.33` (and the old `neckR`, `shoulderX`) in DIMS to get the toy proportions back.

## Asks

- r3-face: the neck now shows about 9 cm between the collar and the jaw. It is still a straight column (`neckField`):
  it wants a taper and a trapezius flare at its foot; I am sloping the shoulders up to meet it in the garments.
- r3-light: see "Framing" above.
