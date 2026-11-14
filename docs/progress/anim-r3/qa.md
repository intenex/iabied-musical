# anim-r3: integration QA (qa)

## RESUME HERE

**State (2026-11-13, 21:30):** one pass done. No source changed. Swept ten films other than 01 with stills every 4 s
(book-02, 05, 06, 10, 11, 12, 14, 16, 19, 20 at 960x540, `&toysamples=4`) plus three 9:16 stills of 01, at
**d4546a5fe**; re-rendered 19 key frames at **166d4b1b9** (the head when I finished) to see which findings survive.
Interaction QA (`render/toy-qa.ts`, landscape, `--jump 0 --skin land --crops 8`) on 01, 14, 16, 19 at d4546a5fe against
the round's start e19c840e4, diffed with `tools/toyqa/qadiff.py`.

**Every film loads and renders. No black or blank frames, no camera inside a head or a wall. Ada and Okafor are intact**
(10, 19 at 62 s, 20). The dark wide in 10 at 46 s is the baseline's (lights off), not a regression.

**Next step for whoever continues:** re-run the sweep at the new head after the owners' fixes
(`out/r3/qa/sweep.sh <id> <duration>`, then `python3 out/r3/qa/tile.py <id>`), and the portrait half of the QA
(`--scanport`, `--skin both`), which I skipped for time.

## 1. The visual sweep, ranked (how bad x how often)

Times are film seconds. "Still there" = seen again at 166d4b1b9.

| # | what | where | owner |
|---|---|---|---|
| 1 | **The lid shells read as goggles.** A pale oval with a hard rim around each eye whenever the lids are lowered or closed; with open eyes a light crescent under the iris, so June looks ill in warm closes. Uncanny, in every film. Still there. | 01 9:16 60 (worst), 41; 12 30; 10 66; 11 14; 16 34, 38; 14 10; 19 50 (Felix); 11 46 (Felix) | eyes (shell rim and fit), skin (its tone) |
| 2 | **Felix's lower lids bulge into heavy bags when he looks down**; in wides the eyes read ghoulish. Still there. | 10 14, 30 (worst); 12 26; 16 6 | eyes, face |
| 3 | **June's loose strands are hard black scribble lines** across the temple and cheek and a black bar in front of the ear; from behind and in wides they are thick ropes. Every June shot. Still there. | 01 9:16 41, 60; 02 2-10, 46; 06 18, 30; 14 26-38; 20 6 | hair |
| 4 | **Hairlines are a hard jagged cut-out edge** (Felix's forehead and temple in every close; June's fringe sits as a lighter flat cap with a seam to the rest). | Felix 02 34, 06 2-6, 10 30, 19 38; June 01 9:16 41, 02 38-46 | hair |
| 5 | **A hole in Felix's overshirt** at the left shoulder by the collar, skin-coloured, seen from behind. Still there. | 06 2 | cloth |
| 6 | **June's neck is a tall wide tube with a tone step ("bib" line)** where it meets the chest above the tee. | 01 9:16 41, 60; 05 34, 38; 16 34; 19 54 | body (the neck's root), skin |
| 7 | **Hair turns flat black, no strands**, in the dim films, while it is brown with detail under the pendant. | 10 50-70; 11 10-50; 12 22-50 | hair |
| 8 | **June's mouth pulls sideways into a sneer** on a grimace or a wide vowel; with heavy lids at the stove it is a smirk. | 02 46; 16 26, 38, 42; 14 10 | lips, face |
| 9 | **A white glow outline around the cardigan** against dark backgrounds in June's closes. | 02 18-46; 14 26-38; 16 22-42; 01 9:16 41, 60 | cloth (fuzz rim) or the lens bloom: light has no builder |
| 10 | **Felix's stubble is pepper dots with a hard chin-strap edge** in mids; a dotted patch seen from behind. | 02 34; 05 42; 16 14-18; 20 6 | hair (stubble) |
| 11 | **Props not gripped:** the pen lies across Felix's open hand; the letter rests against flat fingers. | 02 2-14; 19 2-14 | hands |
| 12 | A white-blue hard patch on Felix's nose bridge and eye by the open fridge; a white rim along his face edge. | 05 2; 14 2-6 | skin sheen, light (no builder) |
| 13 | June's bun is cut by the top of frame in most of her closes. | 02, 11, 14, 16 closes | cameras (no builder) |
| 14 | Through the window pass Felix's eyes are purple-blue smears (seen at d4546a5fe only). | 20 10 | eyes |

**Fixed while I worked:** the whites glowing blue-white in dim scenes (12 2, 6; 10 50; 11 26 at d4546a5fe) are warm and
calm at 166d4b1b9 (the eyes builder's ec519ad3b). The rim of #1 is thinner there but still reads.

## 2. Interaction QA, d4546a5fe against e19c840e4 (landscape)

Counts base -> new: **14** penetration 2 -> 3, skin-through 1 -> 6. **16** penetration 5 -> 6, skin-through 0 -> 1,
face-hidden 1 -> 2. **19** penetration 0 -> 8, skin-through 0 -> 2, cloth-through 0 -> 1. **01** skin-through 0 -> 11, edge-prop 0 -> 1, cloth-through 2 -> 0, self 2 -> 2, penetration 1 -> 1.

New pass-throughs, deepest first:

| depth | film, time | what | owner |
|---|---|---|---|
| 3.9 cm | 01 49.3-56.7 | June's left wrist seen through the cardigan cuff | cloth (cuff), hands |
| 3.6 cm | 19 19.0-21.4 | the same wrist and cuff, from three-quarters behind | cloth, hands |
| 3.3 cm | 01 89.8-92.3; 16 22.2-24.3 | the same | cloth, hands |
| 2.3 cm | 19 56.6 | the same | cloth, hands |
| 1.9 cm | 01 0-1.7 | Felix's neck through the tee's collar (also 01 26.5-31.5, 77.1-77.9; 14 8.2-13.8, up to 1.5 cm) | cloth (neckline), body (neck) |
| 1.4 cm | 19 36.75 | Felix's right arm through the phone | acting |
| 1.0-1.1 cm | 19 x7 (5.5, 32.6-39.5, 57.8-62.3); 16 10.1; 14 25.4, 39.5 | June's left hand into the laptop (the larger hands) | hands |
| 1.1 cm | 14 12.38 | Felix's right hand into the sandwich | hands |

Under 2 cm nothing reads in the audience's frame; the cuff items read as a wrist inside a sleeve. 14's old 4.1 cm
wrist-in-cuff item (20.2 s) is 3.6 cm now.

Also new in 01, framing (cameras, no builder): June's box and arm in Felix's close, 9.25-16.5 s (16% and 8% of the frame).

Not new, still open: 01 36.63-36.88 June's left forearm 4.0 cm through her own hip as she sits (4.5 cm at the
baseline; acting).

## Evidence (under `~/code/iabied-musical/out/r3/qa/`, gitignored)

- `sheets/<film>_NN.jpg`: contact sheets, 2 across by 3 down, 4 s apart from 2 s, row by row. `sweep/<film>/`: the stills.
- `sweep/01v/`: 01 at 9:16 (17, 41, 60). `head/`: the 19 re-renders at 166d4b1b9; `sheets/head_A.jpg`, `head_B.jpg`.
- `qa-new/book-NN/`, `qa-base/book-NN/`: reports, JSON, crops and sheets of the two QA runs.
- `base/`, `base10/`: a few baseline stills (the old toy design) for comparison.

## How this was run

Worktrees: `out/wt-r3-qa` (d4546a5fe, port 5462; kept, it holds branch `r3-qa`), and two detached ones I removed at
the end, `out/wt-r3-qa-base` (e19c840e4, port 5463) and `out/wt-r3-qa-head` (166d4b1b9, port 5562): make them again
with `git worktree add --detach <dir> <commit>` and the brief's links. Each was served frozen with
`tools/i18n/vite.norld.config.ts`; all three servers are stopped. Scripts: `out/r3/qa/sweep.sh`,
`tile.py`, `qa.sh`. This Mac's ffmpeg has no drawtext, so the sheets carry no time labels: read them by position.

## Asks

None of mine. The list above is the ask to each owner. Cameras and light have no builder this wave (#9, #12, #13 and
the 01 framing item need one).

---

# qa2: the second sweep (the films the first pass did not see)

## RESUME HERE

**State (2026-11-14, 06:45 UTC):** one pass done at **0692d15e5**. No source changed. Swept with stills every 4 s
(960x540, `&toysamples=4`), every sheet read: book-00, 03, 04, 07, 08, 09, 09b, 13, 15, 17, 18 and the side scenes
`book-01~why-quit`, `03~look-inside`, `05~retrain`, `08~air-gap`, `11~balance`, `14~warning`, `16~the-number`,
`17~china`, plus `18~enforce` (added when 18 showed a fault). Re-rendered the first list's key frames at 1920x1080 and
nine 9:16 stills (01, 16, 19).

**Every film loads and renders; no black or blank frames; no camera inside a head.** One real failure: the camera
behind a wall in book-18 and book-18~enforce (below). The dark wide in book-13 at 0-4 s is the lights-off beat before
June reaches the switch, not a failure.

**Next step for whoever continues:** after the fixes, re-run `out/r3/qa2/sweep.sh <id> <duration>` and
`python3 out/r3/qa2/tile.py <id>` for 18, 18~enforce and two June-heavy films (07, 14~warning); then the side scenes
nobody has swept yet: `04~real-case`, `06~learn-values`, `07~a-little-care`, `09~speed-limits`, `13~ai-checks-ai`,
`15~the-cures`.

## 1. The sweep, ranked (how bad x how often)

| # | what | where (film seconds) | area |
|---|---|---|---|
| 1 | **The camera is behind a wall, landscape only.** The frame is a dark wall plane; Felix (by the window) is hidden or cut by its edge. Portrait is fine. The pinned Felix shots with a small positive `ang` and `z` 0.9 in `look-approved.ts`: "book-18" land i 1, 3, 7; "book-18~enforce" land i 2. Felix's other shot in 18 (i 9, `ang` -0.6) clears the wall. | 18: 1.7-6.5 and 12.75-14.45 (fully hidden), 36.5-40.8 (left half wall); 18~enforce: 8.9-10.6 (wall at 9, a blurred smear through it at 10) | camera |
| 2 | **June's lowered lid is still a paler oval with an edge, with a pale streak from the outer eye corner to the temple** (it reads as a spectacle arm). Near-closed eyes show white slits. Closed lids (a blink) are clean now. | 07 18, 26, 30, 38; 13 30, 54; 15 42; 14~warning 6-18; 01 9:16 60 | eyes |
| 3 | **Hairlines are a hard sawtooth cut-out**: June's fringe and the lock in front of her ear, Felix's forehead. Every close. | 03 14, 22; 04 6, 26; 07 2-10; 15 18, 22, 38, 50; 02 34 | hair |
| 4 | **June's mouth pulls to one side into a sneer** on a grimace; on "oo" the opening is a black hole with dark lip edges, set off-centre. | 03 22; 07 26; 08 34; 13 30; 15 38; 17 18, 22; 16 26, 42 | lips |
| 5 | **Felix's trouser waistband tab pokes up through the hem of his tee** at the belly: a navy knob on the mustard. | 08 2 (any standing mid with his belly in frame) | cloth |
| 6 | **Felix's lower lids are dark bags when he looks down**; in wides his eyes read as dark hollows. | 13 14, 38; 03 38, 46; 04 42; 10 30; wides 04 2, 09 2 | eyes, face |
| 7 | **Half of June's face pokes in at the frame edge** in Felix's mediums (a cut-off eye and cheek at the left edge); once Felix's head is a sliver at the top right of hers. | 08 2, 6; 03 38, 46; 13 26; 13 18 | camera |
| 8 | **June's bun is still cut by the top of frame** when her head is bowed or the close is tight. | 07 18; 08 22; 14~warning 6-18; 04 30 | camera |
| 9 | **Hair is flat black with no strands in the dim films**; there the cream cardigan goes dark taupe with pale stripes at the cuff. | 11~balance 2-14; 13 0-4; 12 30; 10 66 | hair, light |
| 10 | **June's bowed close is a glower**: carved creases between the brows, a heavy dark lid band, a wide pout. Half-closed eyes elsewhere read glazed. | 14~warning 6-18; 13 54; 15 42 | face, acting |
| 11 | **Felix standing: hips forward, leaning back, arms held off the body with open palms.** | 04 2; 08 14, 18, 42; 13 6, 22, 26, 50 | body, acting |
| 12 | **The letter stands between two open, splayed hands** (fingers flat in front of the page, no grip). The sandwich in 03 is a bright self-lit yellow wedge held by the fingertips. | 01 9:16 17; 03 38, 46 | hands, set |
| 13 | A ragged crease line across the chest of Felix's tee. | 04 6; 19 9:16 38 | cloth |

Not findings: the teal kettle on the table in 16~the-number (its story); the orange blur at the left of 10 at 14 and
30 (the camera is in the fridge); Felix's closed eyes at 13 10 (a blink, and clean).

## 2. The first list's top items, re-checked at 0692d15e5

| item | frames | verdict |
|---|---|---|
| lid "goggles" | 12 30, 10 66, 19 50 (closed lids) | **fixed**: skin-toned lids, a lash line, no rim |
| | 01 9:16 60; 16 34 | **better, not fixed**: no glow, but a paler oval with an edge and the temple streak when the lids are low (#2 above) |
| Felix's lower-lid bags | 10 14 | **better** (soft) |
| | 10 30 | **not fixed**: dark crescents under both eyes |
| June's strands | 02 46 | **better**: no black scribbles across the cheek |
| hairline | 02 34 (Felix), 02 46 (June) | **not fixed** (#3 above) |
| the cardigan's outline | 16 22-42 | **fixed**: no white glow |
| June's mouth | 16 38; 14 10 | **better** (a soft smirk) |
| | 16 26, 42 | **not fixed**: a sideways sneer with teeth |

## 3. 9:16 (01 at 17, 41, 60; 16 at 26, 34, 42; 19 at 38, 50, 54)

Framing of the closes is good: heads whole (June's bun included), eyes about a third of the way down, nothing cut.
The defects seen there are the ones above (#2 at 01 60, #3, #4 at 16 26 and 42, #12 at 01 17).

## Evidence (under `~/code/iabied-musical/out/r3/qa2/`, gitignored)

- `sheets/<film>_NN.jpg`: contact sheets, 2 across by 3 down, 4 s apart from 2 s, row by row (no time labels).
- `sheets/re18_seconds.jpg` (book-18 landscape at 0.5, 1, 3, 4, 5 / 7, 8, 9, 11, 12 / 13, 15, 16, 17, 35 / 36, 37, 39,
  40, 41 / 52, 53, 55, 56, 57 s), `re18_port.jpg` (portrait 3, 13, 38, 54), `re18e_seconds.jpg` (18~enforce 7, 8, 9,
  11, 12, 13, 14), `re13_open.jpg` (13 at 0.5-4 s).
- `sheets/recheck_A.jpg` (12 30, 10 66, 19 50, 10 14, 10 30, 14 10), `recheck_16.jpg` (22-42), `recheck_02.jpg` (34, 46),
  `v_01_16.jpg`, `v_19.jpg` (9:16), `crops_A.jpg` (08 2 the tee, 14~warning 10), `crops/` (07 26, 15 38, 15 42, 01 9:16 60).
- `cited/`: the full stills named above.

## How this was run

Worktree `out/wt-r3-qa2` (branch `r3-qa2`, at 0692d15e5), served frozen with `tools/i18n/vite.norld.config.ts` on port
5482 (stopped). Scripts in `out/r3/qa2/`: `sweep.sh <id> <duration>`, `shot.sh <id> <w> <h> <times> <outdir>`,
`tile.py <id>`. Nineteen films' stills (about 150) rendered in under two minutes, six films at a time.

## Asks

Cameras: #1 (the only failure), #7, #8. Eyes: #2, #6. Hair: #3, #9. Lips: #4. Cloth: #5, #13. Face and acting: #10, #11.
Hands: #12.
