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
- First pass of both sections (47de0cb, eb9318f). Round 2 (e3b3670), EDIT.md block (36c39f9), round 3 (c20ccf1).
- `bandBlue` for the slogans (director, c55811b).
- Reported a kit/lyrics banderole stray-line bug; the director fixed it (5d84594).
- Round 2:
  - morning capped, firmer grade;
  - every gd-print line densified (a two-point burin vanishes; see `burinD`);
  - keynote wings, floor, banner; emblem rebuilt; blueprint wash; well cut; table strips; faces; R1 two-shot.
- Round 3:
  - the slogan framings show the whole dial;
  - the hull door is rigid and carries the porthole; R8 pushes in to the crowd;
  - the cap sits in the margin; the flap shows through; the slips are layered.
- qa-fit, both aspects: none of mine (the remaining overflows are other builders' pages and notes).

## Director round 2 (done, 28dcca5 and the EDIT.md commit after it)
- Scrolls never over a singer (`bandClear`).
- The rocket's crew is gd-c figures on three lamp-lit decks.
- Colour and contrast: stronger washes, gd-book's morning shaft; my own shaft was removed.
- "Tell me why" composed with her questions and the rocket in frame.
- 9:16: the table rows close.
- qa-fit OK in both aspects.
- Frames: `gd-d/final2-16x9`, `gd-d/final2-9x16`.

## Next
- The 9:16 pass is done (b657361). Final review frames are in the session scratchpad `gd-d/final-16x9` and `gd-d/final-9x16`, at the brief's review times.
- Waiting on the director's notes. Ideas still open:
  - give the GOLD flap's back and the hull door's back more tone;
  - a slower settle as the slips sink into the well;
  - the morning light is subtle: a visible shaft from the window across the CHAP. II spread.
- If the dev server keeps reloading, render from the snapshot: `npx vite build --outDir <scratch>/gd-d/dist --emptyOutDir`, serve it with `npx vite preview --outDir <scratch>/gd-d/dist --port 5204 --strictPort --host 127.0.0.1 &`, and pass `--base http://127.0.0.1:5204`.

## Commands
```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video gold-3d --at 124.5,128.2,130.5,134,137,140.6,142.5,145,146.6 --out <scratch>/gd-d/rN
npx tsx render/frames.ts --video gold-3d --at 148.3,150.8,153,156,161.8,163.2,166,168.9,172.6 --out <scratch>/gd-d/rN
# add --w 1080 --h 1920 for portrait; qa: npx tsx render/qa-fit.ts --video gold-3d --from 123.1 --to 173.6
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/gold/copy.ts "// ============================================================== D · ALCH" "\n// =+ E · " <my files>
```
