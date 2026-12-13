# Sweep 10 round 11: No. 19's cold page (first page in a browser against later pages)

Builder (Opus), branch `mv9-19`, worktree `out/wt-mv9-19`, port 5519. Ticket: `out/review/mv10/critic10/pure-review.md` "Worries".
Tool: `tools/mvqa/coldpage.mts` (one gated browser, N fresh pages of a film drawing the same times, page k against page 1).
Scratch (frames, plans, scripts): `/private/tmp/claude-501/s/807348720690/scratchpad/cold/` (not kept). Pictures:
`out/review/mv10/19/r11/cold/` in the main checkout.

**Gated head: b25d165ce** (origin/main merged through wave 20, 0a264343c; `tsc` 0; `tools/i18n/check.ts ja zh-Hans --song
where-theres-life` 53/53 each, 0 short units; `film-strings.mts --missing --lang ja,zh-Hans life-3d`: 1 missing each, main's
own, 0 new; the scan's rewrite of `public/i18n/films/en/where-theres-life.json` reverted).

**changed: none** (every language, both aspects). The fix leaves a browser's first page pixel-identical to main's, and every
release chunk is drawn on its browser's first page (below). Only multi-page tools (QA probes) now draw the release's look on
their later pages too.

## 1. Reproduced (960x540 and 540x960, one browser)
- Main: page 1 differs from page 2; page 2 = page 3 = page 4 by md5 (20.0 and 186.0, 16:9).
  - 16:9: 20.0 42,696 px over 2/255, max 9; 60.0 13,352, max 9; 100.0 35,431, max 13; 133.7 13,409, max 67 (box y 130-539);
    186.0 12,514, max 32; 285.0 49,254, max 11; 10.0 209, max 5; 240.0 0 (not the hall).
  - 9:16: 20.0 34,444, max 11; 60.0 18,498; 100.0 19,098; 133.7 17,561, max 68 (lower half); 186.0 10,097, max 13; 285.0 65,659,
    max 12; 10.0 3, max 3; 240.0 0.
  - Full size, the reviewer's numbers exactly: 9:16 133.7 72,868 px over 2, max 64, box y 797-1919; 16:9 20.0 187,785, max 15.
- A different film first (grown-3d at 30, then No. 19 twice): No. 19's first page still has the first-page look (same md5 as
  a fresh browser's), its second page the later look. So it is No. 19's own: something the browser keeps from No. 19's page.
- Two launches give the same first-page md5: each look is deterministic.

## 2. The cause
- The floor and the linen are pure shaders, no textures. Their random numbers are sine hashes:
  `heroes/wl-hall.ts:238` `float h11(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }` (the floorboards: each
  board's tone, length, grain phase), and in `heroes/wl-stitch.ts:512` (the same `h11`) and `:1144` (`hh`, `fract(sin(dot(p,
  vec2(12.9898, 78.233))) * 43758.5453)`) for the linen. `sin` of numbers in the thousands, times 43758, keeps only the
  digits a GPU's `sin` least agrees on.
- Chrome keeps the shader programs a page compiled and gives them to a later page of the same browser that asks for the
  same shader source. A program reused that way draws the hash differently from the freshly compiled one (proven: making
  every page's source unique, below, gives every page the first-page picture, pixel for pixel). The walls' noise
  (`hash13`, no sine) does not change; only the sine-hash surfaces do.
- In plain words: the hall's floor and cloth patterns come from a "random number" recipe so sensitive that the GPU's
  freshly built and its reused copy of the same program round it differently.

**The right picture is the first-page look.** Every release chunk is drawn on its browser's first No. 19 page (section 3), so
the released film, and the reviewers' fresh-browser frames, have it.

## 3. What the release shows
- `render/render.ts`: each worker (`Lane`) launches its own browser and opens one page for its whole chunk
  (`Lane.open`, lines 111-115); every restart (blank frame, section error, timeout) closes that browser and launches a new one.
  The duration probe uses its own browser too. So every released frame is drawn on the first No. 19 page of its browser.
  `tools/mvqa/patchfilm.py` renders its ranges with `render.ts` (2 workers a range), so patches are first pages too.
- The released English 16:9 (`out/release/mv/patch-56e60c64-j461/19-where-theres-life-1920x1080.mp4`, 8747 frames; master
  chunks of 2187 frames, patch splices 1959, 2716, 4829, 5288, 5710, patch worker joins 2338, 5059, 7229):
  - Neighbour differences of the lower half (mean |d| / px over 8) across the joins sit inside the run of their neighbours:
    2187: 1.86 (neighbours 0.68-2.00); 2338: 2.20 (1.04-2.32); 4374: 5.81 (4.91-5.74); 5059: 5.04 (5.03-6.23); 7229: 0.75
    (0.75-3.00). The patch splices 2716, 4829, 5288, 5710 fall on cuts (47-67 mean on the cut frame, ~0-2 either side).
  - Which look, frame by frame: frames 2337/2338 and 5058/5059 against fresh renders of main at full size, over the pixels
    where first and later pages differ: 2337 mean |release - first| 4.80 against |release - later| 23.32 (91.6% of pixels
    closer to first); 2338 5.17 against 23.50 (90.4%); 5058 3.18 against 4.81; 5059 3.34 against 4.66. Both sides of both
    joins are the first-page look.
  - **No step: none, measured.** `release-joins.jpg`: per row, release N-1 | release N | first page N | later page N, 2x crops
    (row 1 the linen at 77.93, row 2 at 168.63).

## 4. The fix (No. 19's own file)
- `heroes/wl-light.ts` (imported only by No. 19's `wl-*` heroes and `songs/life`): `PAGE_KEY`, a random comment line at the
  head of `HALL_GLSL`, which every wl shader includes. Each page's shader sources are then unique, so the browser never hands a
  page another page's compiled programs; every page compiles afresh and draws the first-page look. A comment: no pixel
  depends on it. Within a page three.js still shares programs (the key is constant per page).
- `EDIT.md` "Frame purity: the page key" says what and why, and the check command.

## 5. Proof
- Fixed, one browser, pages 1, 2, 3, at 10, 20, 60, 100, 133.7, 186, 240, 285, both aspects (960x540, 540x960): 0 px over
  0/255 everywhere except 10.0 (1 px at 1/255, both aspects); md5-equal at 7 of the 8 times.
- Fixed against main, first page against first page, the same 8 times, both aspects: 0 px differ (16:9 10.0: 1 px at 1/255).
  Later page against later page: the old later-page difference, as listed in section 1 (the intended change).
- Full size: fixed page 2 = main page 1 exactly at 16:9 20.0 and 9:16 133.7 (0 px). `director-pair.jpg`: first page (before) |
  later page (before) | fixed; 9:16 133.7 with a 2x crop of the floor, 16:9 20.0 with a 2x crop of the linen.

## 6. The other 18 films (16:9 960x540, page 1 against page 2 in one browser, no warm-up; 20, 90, 160 s)

| film | 20 | 90 | 160 |
|---|---|---|---|
| alarm-3d | 0 px, max 0 | 0, max 0 | 0, max 0 |
| andyet-3d | 0, 0 | 0, 0 | 0, 0 |
| easy-3d | 0, 1 | 0, 0 | 0, 1 |
| gohard-3d | 0, 0 | 0, 1 | 0, 0 |
| gold-3d | 0, 1 | 0, 0 | 0, 1 |
| grown-3d | 0, 0 | 0, 1 | 0, 0 |
| hopes-3d | 0, 1 | 0, 1 | 0, 0 |
| icecream-3d | 0, 1 | 0, 1 | 0, 0 |
| ladder-3d | 0, 0 | 0, 0 | 0, 0 |
| mini-3d | 0, 0 | 0, 0 | 0, 0 |
| nest-3d | 0, 0 | 0, 0 | 0, 0 |
| pc-3d | 0, 0 | 0, 1 | 0, 1 |
| quiz-3d | 0, 0 | 0, 0 | 0, 1 |
| shut-3d | 0, 0 | 0, 0 | 0, 0 |
| sixteen-3d | 0, 1 | 0, 1 | 0, 1 |
| stick-3d | 0, 0 | 0, 1 | 0, 1 |
| try-3d | 0, 1 | 0, 0 | 0, 0 |
| world-3d | 0, 0 | 0, 0 | 0, 0 |

(px over 2/255, max.) **Findings: none.** No other film's later page differs from its first by more than 1/255.

## How to run (for the README's tools list)
- `npx tsx tools/mvqa/coldpage.mts --video <id> --at t1,t2 --base http://127.0.0.1:<port> --out <dir>` (one gated browser,
  three fresh pages, page 2 and 3 against page 1): run it on any new film, and on any film whose shaders gain a `sin()` hash
  or whose shared shader source is reworked. Pass: 0 px over 2/255. (Not yet in `docs/11-editing.md` or the sweep README:
  the lander adds the line.)

## Landing review (Opus, 2026-12-13): READY TO LAND
Ticket `out/review/mv10/critic10/19cold-review.md`. origin/main moved to 9d545fd52 during the review (wave 22, No. 09 files
only) and is merged (8f82bfafb). Diff: `heroes/wl-light.ts` (imported only by No. 19's wl heroes and `songs/life`),
No. 19's `EDIT.md`, records, `tools/mvqa/coldpage.mts`. `PAGE_KEY` is made once at module load (`Math.random`, which
nothing in the repo seeds or patches) and appears only in a GLSL comment. Every GLSL sine hash in No. 19 sits in a program
that carries the key: FLOOR_FRAG, SKY_FRAG, AIR_FRAG, LINEN_FRAG and wl-frame's fragment include `HALL_GLSL`; DECAL_FRAG
(`hh`, the linen decals) does not, but its vertex shader DECAL_VERT does, so the linked program is still unique per page
(and frames agree). Frames (960 wide, five launches, 30 frames): branch pages 1-3 equal (0 px over 0) at 16:9 20, 133.7,
186, 240 and 9:16 20, 133.7; main bites (16:9 133.7 13,409 px over 2, max 67; 9:16 133.7 17,561, max 68); branch page 1
md5-equal to main page 1 at all six. **changed: none** confirmed. Gates: tsc 0; i18n 53/53 each; missing scan 1 each,
main's own, 0 new (the English list rewrite reverted).
