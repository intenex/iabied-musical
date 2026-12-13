# Sweep 10 round 10: frame purity (draw order)

Builder `mv10-pure` (Opus). Branch `mv10-pure`, worktree `out/wt-r19gates`, dev port 5619. Scratch, probes and pairs:
`out/review/mv10/pure/` (main checkout): `probe.ts` (one gated launch, each page a fresh page drawing its times in order,
every copy of a time compared with the copy drawn first on a page: pixels over 0, 2 and 4 levels, max, box, crop),
`proof.sh` (four launches: fresh-first, after an earlier, after a later, after a far time, each launch opening with a
warm-up page in the same shot), `frames.sh`, `cmp.ts`, `pair.sh`.

**Gated head: 1a1b9832f** (origin/main merged through wave 17, 3633eea9e; `tsc` 0; `tools/i18n/check.ts ja zh-Hans`
ice-cream 62/62, correct-nest 52/52, where-theres-life 53/53, 0 short units; `film-strings.mts --missing --lang ja,zh-Hans
life-3d icecream-3d nest-3d`: 0 new (the 1 ja/zh string it lists for where-theres-life is main's, no copy touched); the scan's
rewrite of `public/i18n/films/en/where-theres-life.json` reverted).

## The sites

| film | site | time | class (1920x1080 unless said) | cause | fix | proof |
|---|---|---|---|---|---|---|
| 03 grown-3d | outro | 224.8 | **GONE.** en 16:9, zh-Hans 16:9, zh-Hans 9:16 and zh-Hans 960x540, fresh against after 220, 225.5, 160, 8.5 and after 5.5, 7.3, 8.5 (the reviewer's intro history): md5-equal every time. The reviewer's server was stale (03-review "Worries"). | none found | none (nothing changed in No. 03) | `pure/03-*` |
| 05 icecream-3d | v1 F/G taste scan | 22.04 | **STATE.** After 21.0: 109,676 px over 2/255, max 99; after 20.52: 58,032, max 100; after 25: 31,658, max 104; box x 793-1919, y 128-752: the SUGAR/SALT/REWARD labels and their glow turned differently. | `sections/v1.ts:525` passed `face: cin.camera.position` to `scan.update` (`v1-scan.ts:219` `lookAt`) before `cin.shot` (v1.ts:546) posed the camera: the labels faced the frame drawn before (fresh page: the default camera). | `TasteScan.face()` called right after `cin.shot` (v1.ts, `if (inSpace) W.scan.face(...)`). | 16:9 and 9:16, 20.8, 21.5, 22.04, 22.3: fresh = after 20.6 = after 22.4 = after 60, md5. ja 22.04 fresh = after 20.6 = after 25. 20.42 and 25.96 md5 = main. Pair `pure/05-scan/{L,P}/director-pair.jpg` (in order: 21.8 max 11 in 27 px, 22.2 max 5; 22.0, the first frame after the cut, max 47: main faced F's camera there). |
| 06 nest-3d | v3 B | 110 | **STATE, first frame of a page.** Fresh 110 against after 106 / after 30: 24,108 px over 2, 3,413 over 4, max 85, whole frame (the landing glow's light). After 106 = after 30. Also found: **140 (shot G)** fresh against after 30: 1,322,711 px over 2, max 120 (camera aimed elsewhere), and G depended on order (after 138.75 / 144.2 / 30 all different hashes). | (1) `cn-nest.ts` `rowWorld/gridWorld/centreWorld` call `group.updateMatrixWorld(true)` (self and children): the parents' world matrices were the identity until a page's first render, so G's camera (`gridCentreWorld`), B's `landGlow` and the crowd's look were off on any page's first frame (any render chunk's first frame). (2) `v3.ts` shots C and G passed `mark: W.inst.bearingTo(far)` before `W.inst.update` posed the gimbal: the dial read the gimbal of the frame drawn before. | (1) `v3-fest.ts` `Festival.posed()` (`updateWorldMatrix(true, false)`) before every world position; v3.ts:731 uses `W.fest.rowWorld(row)`. (2) `v3.ts` `instPose()`: pose, then read the mark, pose again with it (two `update` calls, microseconds). cn-nest and cn-birds are No. 06's own heroes, untouched; cn-compass is shared (hopes, nest), untouched. | B 109.3, 110, 112, 114.3; C 115, 116.5, 117, 120; G 139, 140, 142, 144; both aspects: fresh = after earlier = after later = after 30, md5 (except below). ja 140 fresh = after 30 = after 144.2. Outside: 108.9 (9:16), 114.6, 114.8, 120.68, 138.56, 144.4 md5 = main (16:9 108.9 and 112.0 differ only as a page's first frame: main's bug). In order, B is md5 = main; G changes in the dial only (max 7-15 in under 10 px). Pairs `pure/06-v3B/`, `pure/06-v3G/`. |
| 06 nest-3d | v3 B remainder | 110 | **NOISE-level, left.** 110 after a later time (113.5, 114.6) against fresh: 8 px over 2, max 7 (16:9); 13 px, max 15 (9:16), in the heap's stones; 109.3: max 2. Same on main. | not found (not the parents, not the mark, not the shadow box; heap matrices are set every frame) | none | `pure/proof/06B*/` |
| 06 nest-3d | v3 C 9:16 116.5 | | 1 px at 1/255 after 114.85: noise | | | |
| 18 shut-3d | chorus3 sky | 157.69 | **NOISE.** Deterministic: fresh twice md5-equal; after 157.6 / 30: max 2, 0 px over 2; after 160: 121,879 px at exactly 1/255 (the sky's dither, top band), 0 over 2. | sky gradient by 1 level with GPU state; not traced (sub-visible) | none | `pure/18-L*/` |
| 18 shut-3d | run to run | 230 | **NOISE.** Two fresh pages: 6 px at 1/255. | renderer | none | `pure/18-L2/` |
| 19 life-3d | the dust motes | 134, 186.5 | **STATE.** 134 after 133.5: 38 px over 2, max 66 (single motes moved); after 135: max 9. 186.5: up to 1,678 px at 2/255. | `heroes/wl-hall.ts` `Hall.update` (every section calls it before `cin.shot`) copied the lens's `uBaseView/uBaseProj/uFocus/uCoC/uPxH` values: the motes were projected with the frame drawn before's camera (fresh page: identity). | The mote material shares the lens's uniform objects (written by `applyLens` after the section's update, before the render). wl-hall is No. 19's own hero (`git grep -l wl-hall -- src/cinema/songs`: life only). | 16:9 and 9:16, 133.6, 134, 134.3, 134.6: fresh = after 133.4 = after 134.9 = after 60, md5; 186.5 fresh = after 186 = after 187.5 = after 60. ja 134 fresh = after 133.5 = after 60. In order: a mote moves by about a pixel (16:9 134.0: 47 px over 2, max 18; 9:16 133.7: 96 px, max 85). Pair `pure/19-motes/{L,P}/` and `crop133.7P.jpg`. |

## Cold page (renderer noise, measured once, left)
- 03 30 s, three pages in one fresh browser: md5-equal (no cold-page offset).
- 05 60 s, three pages: md5-equal. 05 22.04: the FIRST page in a browser to draw shot G differs from later pages in 181 px at 1/255 (twice reproduced): a browser-level warm-up (shader cache), not film state. Hence each proof launch opens with a warm-up page in the same shot.

## Sweep for the same pattern (listed, not fixed: the probe did not show them)
- 05: `sections/v3.ts:518` reads `cin.camera.matrixWorld` after `cin.shot` but before anything updates it (the frame before's orientation, for a ring edge); `sections/intro.ts:368` `W.ghost.update(cin.camera, ...)` (order against the intro's `cin.shot` not checked).
- 06: `sections/ch-shots.ts:493, 728, 916` pass `mark: X.bearingTo(...)` before `update` (the chorus instruments: the same pattern as v3 C/G; `instPose`'s two-call fix fits); cn-nest's `*World()` are used before a first render in intro, v1, v2 and ch-hud (`cin.project`): a page's first frame only. Wish for cn-compass (shared, hopes and nest): `bearingTo` with `updateWorldMatrix(true, true)`.
- 19: no other copies of lens values (`grep lensUniforms` in life and wl-*: only wl-hall); `hall.lod` is redone after `cin.shot` by every section.

## changed: (every language, both aspects)
- `changed: 05 icecream-3d 18.30-25.86` (shots E, F, G: the scan shows from 20.45 to 22.42; E included for its last frames).
- `changed: 06 nest-3d 114.70-120.58, 138.66-144.88` (shots C and G: the dial). Frames of A and B drawn in order are md5 = main; a release chunk that STARTED inside v3 has a wrong first frame in the current film: to repair those too, `100.6-144.88`.
- `changed: 19 life-3d 0-291.57` (the whole film: every section is the hall and the dust is everywhere; in order the change is a pixel's shift of single motes, invisible: the lander may choose to land the code and re-render only with the next change).
- 03, 18: none.

## Landing review (Opus, 2026-12-13)
**READY TO LAND; no re-render owed.** Ticket `out/review/mv10/critic10/pure-review.md`; scratch, plans, hashes and crops in
`out/review/mv10/critic10/purev/` (`probe2.ts`, `plans/`, `cmp.txt`, `pics/`). The diff touches only the three films' song folders and
`heroes/wl-hall.ts` (imported by No. 19 alone); no kit, `cinema.ts` or `song.ts`. The code orders are right: the labels face the
camera after `cin.shot`; `Festival.posed()` and `instPose()` read world matrices posed this sub-frame (two `update` calls, cheap);
the motes share the lens's own uniform objects, which `applyLens` writes per sub-frame before the render. No other shot uses the
changed helpers. In-order main against in-order branch (each T drawn right after T-1/30, as the release renderer draws; the same
plan on both sides where browser history matters): 05 20.6 / 22.3 same; 21.3 0.4k px over 2/255, max 17 (sub-pixel); 21.967, the
first frame after F's cut to G, 25.7k px over 2, max 51 (16:9), 15.7k, max 61 (9:16): on main the labels still faced F's camera
for that one frame, turned by about 4-5 px: invisible in motion; 06 C 114.8 / 117.6 / 120.5 and G 138.7 / 141.8 / 144.8, both
aspects: 0-3 px over 2 (max 6); 19 20 / 186 / 240 same, 133.7 30 px over 2 (65 in 9:16, ja 32), single motes about a pixel.
Elsewhere (05 12, 60, 150; 06 30, 80, 180; both aspects; ja 60 / 80): md5-equal to main. Purity confirmed on fresh pages
(05 21.3, 21.967; 06 117.6, 141.8; 19 133.7). No. 06 B 110 remainder: 8 px over 2, max 7 (the heap's stones), invisible.
Found and left: the first No. 19 page in a browser draws the linen and the floor differently from later pages (9:16 133.7:
72.9k px over 2, max 64; fresh = after a later time on later pages, so not film state). Gates: `tsc` 0; i18n ja / zh-Hans
1200/1200 (no short unit in these films); missing scan 0 new (its rewrite of the en list reverted).
