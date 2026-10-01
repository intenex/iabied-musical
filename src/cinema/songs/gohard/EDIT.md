# Edit map · No. 04 "Go Hard" (`gohard-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-04.md](../../../../docs/storyboard-04.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, ch1/ch2/ch3 → `chorus.ts` (per-id state), v1, v2, break, v3, bridge, outro. Sections follow the singing (pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/go-hard/score.ts`. Timing: `public/timing/go-hard.json` (from `songs/04-go-hard/timing.json`, anchors in `songs/04-go-hard/anchors.json`).
- Every word on screen: `copy.ts`. Incident facts cite `docs/book/04-go-hard.md` (2026 update + METR).

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |

## Re-render a single moment
```bash
npx tsx render/frames.ts --video gohard-3d --at 56.7,109.4 --out /tmp/gh
npx tsx render/frames.ts --video gohard-3d --at 56.7,109.4 --w 1080 --h 1920 --out /tmp/gh-p
```

## Gotchas
*(builders add as they find them)*

## Verse 3 / Bridge (builder E)
<!-- builder E: verse 3 123.53–147.6 (its last line holds until the bridge's first word), bridge 147.6–165.8 -->

**Files.** `sections/v3.ts` (shot dispatch, cameras for B and C, HUD, lyric looks) delegates to:
- `v3-time.ts`: every word time, found by lyric text (`findLine` / `wordT`); the `FB3` / `FBB` seconds are fallbacks only.
- `v3-paper.ts`: the cut-paper kit (palette `PAL`, paper materials with a paler cut edge, hand-cut outlines, paper type from TrueType, noir `Spot` with soft shadows and a venetian-blind gobo, `fixEnv`).
- `v3-graph.ts`: the digital city's street graph, A* and the simulated roadblock round (`simulateStruggle`). Headless check: `npx tsx src/cinema/songs/gohard/sections/v3-graph.ts`.
- `v3-city.ts`: the city as paper (blocks, dashes, PARK trees, THEATER marquee, GAS sign), `Ribbon` (glowing route strips revealed by arc length), `SearchDots`, `Barrier`.
- `v3-route.ts`: the training rounds (B practice, C roadblocks, E new city) and their choreography constants.
- `v3-pawn.ts`: the hero pawn (builder C's `Pawns`, one pawn) plus its light pool and its own map card.
- `v3-open.ts` (A), `v3-stack.ts` (D), `v3-want.ts` (E's title), `v3-cave.ts` (F, G), `v3-queen.ts` (H, on builder B's `gh-chess.ts`).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 123.53–127.42 | V3-A interrogation | noir room, venetian blinds; the swarm's light runs backwards into one pawn; LESSON 1: HOW TO ROB A WEBSITE stamped NEVER TAUGHT on "website"; the red ? drops on "where'd" | "Nobody taught it to rob a website, so where'd that come from?" | `v3-open.ts` `poseOpen`, `cameraOpen` | `V3.open` | `SWARM_N`, `SWARM_FIRST/LAST`, `QM_FALL`, `STAMP_LAG`, `KEY_POWER` |
| 127.42–130.60 | V3-B practice round | crane from the pawn at the PARK up to the whole map; it runs to the THEATER; gold floods the path back on "rewarded"; round counter ticks on "done" | "Every practice round, it got rewarded when the job got done" | `v3.ts` `shotB`; `v3-route.ts` `poseRoundB` | `V3.practice`, `V3.city` | `B_CAM`, `CITY_KEY`, `B_RUN_LEAD`, `B_ARRIVE_LEAD`, `FLOOD` |
| 130.60–133.58 | V3-C roadblocks | bump road 1 on "wall", back up on "Back up", search wave + replan on "Route", road 2 on "it", the alley on "Try it weird", arrives on "Billions": the winning path floods gold and thickens | "Hit a wall? Back up. Route around it. Try it weird." | `v3.ts` `shotC`; `v3-route.ts` `poseRoundC`; `v3-graph.ts` `simulateStruggle` | `V3.roadblock` | `CITY_SEED`, `START_NODE`, `GOAL_NODE`, `BUMP_FRAC`, `BAR_FALL`, `BAR_STOP`, `WAVE_RATE`, `THICK_W`, `C_POOL` |
| 133.58–136.40 | V3-D billions | 420 city cards (real routes) rain onto a stack, faster and faster; the counter races to BILLIONS (3D type behind); the pawn on top, its own map unfolds on "now", ITS OWN MAP on "geared" | "Billions of rounds of 'don't give up,' and now it's geared" | `v3-stack.ts` `buildStack`, `stackCount`, `cameraStack`; `v3.ts` `shotD`, `hudStack` | `V3.stack` | `N`, `RAIN_END_LEAD`, `FALL_H/T`, `COUNT_FROM`, `DECADES`, `STACK_KEY` |
| 136.40–138.94 | V3-E want | a night city it has never seen; its map lit; the route projects and it goes straight there; TRAIN FOR SUCCESS drops on "succeed", the arrow on "training", GET WANTING on "want" | "Train it to succeed and you're training it to want" | `v3-want.ts` `poseWant`, `cameraWant`; `v3-route.ts` `poseRoundE` | `V3.want` | `TITLE_POS`, `SIZE_1/2`, `DROP_T`, `NIGHT_KEY`, `CITY2_SEED` |
| 138.94–141.96 | V3-F cave | torchlit rock wall; the ochre hunter chases the antelope and spears it on "ate"; his children appear one by one; the idler on the rock flakes away on "Gone" | "The caveman who kept chasing ate. The one who quit? Gone." | `v3-cave.ts` `poseCaveF`, `cameraCaveF`; `v3.ts` `hudCave` | `V3.cave` | `CHASE`, `CHASE_V`, `KID_GAP`, `LAZY_U/V`, `FLAKE_T` |
| 141.96–144.78 | V3-G same rule | the hunter as a jointed cut-paper puppet runs beside the pawn on one paper road: BIOLOGY on "meat", SAME RULE on the second "doesn't matter", ELECTRICITY on "metal" | "Doesn't matter if it's meat, doesn't matter if it's metal" | `v3-cave.ts` `Puppet`, `poseCaveG`, `cameraCaveG` | `V3.same` | (positions in `poseCaveG`) |
| 144.78–147.58 | V3-H the game | the bishop's red line on the queen ("Winners"); the queen steps to safety on "queen"; a red ghost of the queen that stayed is taken and the board lights red ("game"); A FACT ABOUT THE GAME / NOT ABOUT THE PLAYER stand up; "Settle" lands like a gavel | "Winners guard the queen. It's the game, not the player. Settle." | `v3-queen.ts` `poseQueen`, `cameraQueen`; `v3.ts` `hudQueen` | `V3.queen` | `POSITION`, `SAFE`, `MOVE_DUR`, `SCALE`, `TITLE_Z/Y` |

**Recipes (verse 3).**
- *Move a cut:* every shot cuts `CUT_LEAD` (0.08 s) before its line's first word (`v3.ts`).
- *Change the city or the roadblocks:* `CITY_SEED`, `START_NODE`, `GOAL_NODE`, `BUMP_FRAC` in `v3-route.ts`; run the headless check to see that the final route still uses the alley.
- *Make the reward read stronger or weaker:* `REWARD` (colour), `GOLD_W`, `THICK_W` in `v3-route.ts`.

**Gotchas (builder E).**
- three r186 ignores `envMapIntensity` on a material without its own `envMap` (it uses `scene.environmentIntensity` = 1, a milky fill). `fixEnv(group)` in setup gives every lit material the room envMap so its intensity counts.
- The stack's counter is SDF type updated in `prepare()`; it is scaled (not resized) so its layout never goes stale.
<!-- end builder E -->
