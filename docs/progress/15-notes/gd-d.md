# gd-d working note (No. 15 alch + rocket)

Builder D: sections **alch** (123.10–147.49) and **rocket** (147.49–173.55). Brief: `docs/progress/15-lead-into-gold-briefs.md` › gd-d.

## How it's built
- One gd-book for both sections, made once and kept in `ctx.shared.gdBridge`. It is re-parented into whichever section is on screen, so the page turns run straight across the alch → rocket cut. The world is `sections/d-bridge.ts`, a pure function of t.
- The spreads, in book order:
  - `d-end`: end of ch. 1.
  - `d-ch2`: PLATE XVI, the lab of computers with the GOLD flap, facing CHAP. II.
  - `d-stage`: the EMBLEM, facing THE KEYNOTE pop-up theatre.
  - `d-wishes`: A BLUEPRINT, facing the pop-up wishing well.
  - `d-rocket`: the mother and the table, facing ROCKET FOUR.
- Files: `alch.ts`, `rocket.ts` (the shots, as camera keys in `d-cam.ts`, and the lyrics). Pages and parts live in:
  - `alch-pages.ts`, `alch-lab.ts`, `alch-stage.ts`, `alch-wishes.ts`
  - `rocket-art.ts`, `rocket-spread.ts`
- Helpers:
  - `d-time.ts`: word times by text.
  - `d-art.ts`, `d-engrave.ts`: an Etch layer for painter's occlusion, with patch hatching that follows form.
  - `d-type.ts`: running heads, justified flow round the initial, the headpiece.
- Shared heroes used:
  - gd-book: pages, folds, flaps, pull-tab, `page.note`, light.
  - gd-crucible: `GdDial({ book, kind: 'safe' })`, a pasted slip mounted on my backdrop fold.
  - gd-figures: the bosses, mother, engineer.
- copy.ts block: `D · ALCH + ROCKET (builder D)` (D_ALCH, D_ROCKET).

## Done
- First pass of both sections: every line has its shot (commits 47de0cb and eb9318f).
- `bandBlue` for the slogans (director, c55811b).
- Reported the kit/lyrics banderole stray-line bug to the director: the tail's `c.stroke()` after the hatch loop.

## Next (round 2)
1. The light is flat grey in the morning: less morning, more candle, more contrast.
2. The stage: drop the proscenium's top band (it hides the dial); a higher camera so the dial clears the heads.
3. Stronger washes: the blueprint's azurite is invisible; the lab's racks.
4. The emblem: bigger, bolder line work; the arm's rectangular shadow needs alphaMap in its depth material.
5. The well's back fold: cut the gap between the posts.
6. The brain's folds: denser.
7. The table: grids of 20 × 5 with bolder bursts.
8. The children's faces; R1 over the mother's shoulder toward the rocket; the crowd's contrast.
9. EDIT.md block; qa-fit in both aspects; portrait review.

## Commands
```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video gold-3d --at 124.5,128.2,130.5,134,137,140.6,142.5,145,146.6 --out <scratch>/gd-d/rN
npx tsx render/frames.ts --video gold-3d --at 148.3,150.8,153,156,161.8,163.2,166,168.9,172.6 --out <scratch>/gd-d/rN
# add --w 1080 --h 1920 for portrait; qa: npx tsx render/qa-fit.ts --video gold-3d --from 123.1 --to 173.6
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/gold/copy.ts "// ============================================================== D · ALCH" "\n// =+ E · " <my files>
```
