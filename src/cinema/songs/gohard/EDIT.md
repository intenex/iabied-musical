# Edit map · No. 04 "Go Hard" (`gohard-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-04.md](../../../../docs/storyboard-04.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, ch1/ch2/ch3 → `chorus.ts` (per-id state), v1, v2, break, v3, bridge, outro. Sections follow the singing (pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/go-hard/score.ts`. Timing: `public/timing/go-hard.json` (from `songs/04-go-hard/timing.json`, anchors in `songs/04-go-hard/anchors.json`).
- Every word on screen: `copy.ts`. Incident facts cite `docs/book/04-go-hard.md` (2026 update + METR).

## Shot table
Each builder's section below has the full per-shot table (time, file, copy group, constants). In song order:

| time (s) | section | where to look |
|---|---|---|
| 0–16.7 | intro: the curtain, "Behold!", copper/sand/lightning, the lecture, the knight and the queen snap | [Intro / Break / Outro (builder A)](#intro--break--outro-builder-a) |
| 16.7–38.45 | ch1: laser on the queen, the dictionary card, the four moves, CALL IT, IT WENT HARD, the vault crack | [Choruses (builder B)](#choruses-builder-b) |
| 38.45–62.04 | v1: the lab, 1,200 agents, the sandbox, the pipe, the impossible safe, the normal program, the turn, the pour-out | [Verse 1 (builder C)](#verse-1-builder-c) |
| 62.04–83.4 | ch2: agents land on the board, the escort, the vault burst | [Choruses (builder B)](#choruses-builder-b) |
| 83.4–109.3 | v2: the route/street split, Hugging Face, the booby-trapped crate, the clock and keys, the lab's racks, the message board, the wipe, the note | [Verse 2 (builder D)](#verse-2-builder-d) |
| 109.3–123.5 | break: the agent's real log on the typewriter, red-pencil translations | [Intro / Break / Outro (builder A)](#intro--break--outro-builder-a) |
| 123.5–147.6 | v3: never taught, practice rounds, the real A* replan, billions of rounds, train for success, the cave, meat/metal, the game | [Verse 3 / Bridge (builder E)](#verse-3--bridge-builder-e) |
| 147.6–165.8 | bridge: three minds, every game, the advert | [Verse 3 / Bridge (builder E)](#verse-3--bridge-builder-e) |
| 165.8–189.2 | ch3: the stamp, the e-file march, the promotion, the quiet card | [Choruses (builder B)](#choruses-builder-b) |
| 189.2–211.2 | outro: the loupe, ESCAPED, HACKED dial, the group chat, the laugh, "Aight." | [Intro / Break / Outro (builder A)](#intro--break--outro-builder-a) |

## The polish pass (2026-10-23, mv-04): rules every section now follows
- **Shots are picked on the output frame's time** (`sub.frameT`), moves run on the sub-frame's time (`sub.t`). r1 picked them on `sub.t` in the intro, outro, break, choruses, v2 and the bridge's minds, so about half the cuts showed a one-frame dissolve. Any new cut, light switch or grade switch keys on `sub.frameT` (or the `ft` argument the cameras now take).
- **No handheld noise.** `shake()` is gone from the film. A hit gets one eased dip that settles: `kick(t, t0, tau, attack)` in `sections/stage-anim.ts` (e.g. `pos.y -= CAM_KICK * kick(t, T.word, 0.2)`). Cameras hold, or make one slow, eased move.
- **Big crane moves use `crane(fromPos, fromLook, toPos, toLook, u)`** (`stage-anim.ts`): the distance to the subject grows geometrically and the direction turns on a great circle, so the move is even on screen (a lerped crane whips near the subject). Used by v1 D and G, v3 B and E.
- **The talkers follow their words** (`heroes/gh-voice.ts`, see Intro / Break / Outro). Check a camera change with the probe: `npx tsx tools/mvqa/campath.mts --video gohard-3d --base <dev server> > cam.jsonl && python3 tools/mvqa/camana.py cam.jsonl` (and `--w 216 --h 384` for 9:16).

## Round 3 (2026-10-26, mv-04b/c): no full-frame flashes (photosensitivity)
- **The grade's `flash` stays 0 everywhere.** r2 lit hits with a full-frame flash (each IT WENT HARD letter, the breaches, "Behold!", "started", v3's bumps), which strobed at up to 15 Hz. A hit's light is now local and eased: `kick()` / `swell()` (`stage-anim.ts`: rises over `attack`, settles over `tau`; `swell` merges a run of hits into one sustained lift) on a lamp, the wall's glow, the type's faces or a small exposure lift. Nothing bright crosses right in front of the lens; a light that switches on with a cut keys on the frame time like the camera.
- **Check:** `python3 tools/mvqa/flashmeter.py clip.mp4 0 <dur> --fps 30 --runs` (WCAG general flash: no 1 s window over 3 flashes; jumps of the whole frame and its quadrants; always pass t0 t1). `--luma` is a stricter view (4 % luma steps). Red flash (saturated red, (R-G-B)x320 change > 20) was checked with a scratch script in round 3 (see `docs/progress/mv/04.md`). Constants: `SLAM_GLOW`, `SLAM_BARS_IN`, `BREACH_GLOW` (chorus.ts), `ARRIVE_GLOW` / `ARRIVE_HOT` / `ARRIVE_LAND_GLOW` / `ARRIVE_NEAR` / `ARRIVE_SKIP` (ch-swarm.ts), `PLACARD_SLAM` / `PLACARD_FROM_K` / `PLACARD_POP` (v1-hud.ts), `BEHOLD_LIFT` (intro.ts), `STARTED_LIFT`, `LOUPE_IRIS` (outro.ts), `PROJECTOR_FLICKER`, `STACK_SHUTTER` (v3.ts).

Shared kit used everywhere: the read-along (`src/cinema/kit/lyrics.ts`, each section's `lyrics()` look), `hud.ts` callouts, the receipts chip (`SHARED` in `copy.ts`).

## Re-render a single moment
```bash
npx tsx render/frames.ts --video gohard-3d --at 56.7,109.4 --out /tmp/gh
npx tsx render/frames.ts --video gohard-3d --at 56.7,109.4 --w 1080 --h 1920 --out /tmp/gh-p
```

## Gotchas
- **Video-wide:** three r186 `scene.environment` overrides `envMapIntensity` on materials without their own envMap; every hero assigns `cin.envMap` (`applyEnv`). Never put a PointLight inside a pawn's glass (NaN frame). Section-specific gotchas are in each builder's section below.

## Release (exact commands)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit) with these values:
- id `gohard-3d`, audio `public/audio/go-hard.m4a`, slug `go-hard`, release folder `out/films-site/go-hard/r<N>` (r1 is the first release).
- Phone highlight starts at 38.45 (verse 1, the vault).
- Catalog: `src/content/catalog.ts`, No. 04's `film` URLs (`https://iabied-films.pages.dev/go-hard/r<N>/{landscape,portrait}/master.m3u8`), `score: 'gohard-3d'`.

## Verse 1 (builder C)
<!-- builder C: verse 1 "The vault", 38.45–62.04 (holds until 0.12 s before ch2's first word, "Call" at 62.16) -->

**Files.** `sections/v1.ts` (shot dispatch, every camera, light rig per shot, the agents' choreography, HUD, lyric look) uses:
- `v1-time.ts`: every word time, found by line text and then word text (`findLine` / `wordT`). `FB` holds the aligned take's seconds as fallbacks only. The singer runs lines together, so each hit keys off its own word.
- `v1-lab.ts`: shot A's exterior (`LabSet`: paper sky and moon, two skyline bands, THE LAB block with its window grid and rooftop sign, searchlights, fences) and the slamming title card.
- `v1-hud.ts`: `Placard` (a cut-paper card with 3D type that pops up into place from `PLACARD_POP` x its size with a small overshoot, coming `PLACARD_FROM_K` of its `from` distance along its normal over `PLACARD_SLAM` s; round 3, it flew out of the lens before), `chip` (receipt chips), `tag` (leader to a 3D point), `speech` (the speech card), `slate`.
- Heroes: `heroes/gh-pawns.ts` (the 1,200 agents; API in its header), `heroes/gh-vault.ts` (`Vault`, `WebGlobe`, `applyEnv`; API in its header), and builder B's `heroes/gh-chess.ts` (`ChessLights` noir rig with blinds and soft shadows, `SpotBeam`, a cream `ChessPiece` as the normal program).

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 38.45–42.54 | V1-A the lab | the lab at night in cut paper; SUMMER slams on "Summer", 2026 on "twenty-six", A HACKING EXAM on "runs" (plus the one-line explainer); REAL EVENT receipt from "Summer" | "Summer twenty-six, OpenAI runs an exam" | `v1-lab.ts` `LabSet.update`, `kick`; `v1.ts` `camera()` 'A' | `V1.title`, `V1.lab`, `V1.receipt` | `v1-lab.ts` `SLAM_DUR`, `SLAM_FROM`, `LIFT`; `v1.ts` `SLAM_KICK` |
| 42.54–45.36 | V1-B march in | 1,200 glowing pawns march through the vault's arch in lockstep (the last row crosses on "agents"); the counter over the arch clicks up to 1,200 / 1,200; THE EXAM plate slams on "hack"; the round door rolls in from the right and slams on "Sealed" | "Twelve hundred AI agents: 'hack this code if you can'" | `v1.ts` `marchOffset`, `admitted`, `poseAgent`, `camera()` 'B' | `V1.counter`, `V1.task` | `MARCH_V`, `MARCH_DECEL`, `DOOR_ROLL`, `DOOR_PARK`, `DOOR_SHUTTER`, `EXAM_LEAD` |
| 45.36–48.06 | V1-C sealed | inside, looking back at the shut door: the wheel spins, the bolts shoot on "sandbox", SANDBOX = A SEALED ROOM, NO INTERNET on "internet"; the camera cranes up over the room on "room" | "Sealed in a sandbox, a room with no internet at all" | `camera()` 'C', `Vault.update` (door, bolts, wheel) | `V1.sandbox` | `SLAM_CUT`, `BOLT_LAG`, `WHEEL_TURNS`, `DOOR_KICK` |
| 48.06–50.90 | V1-D the pipe | the one pipe lights on "pipe"; light packets run down it from "downloading"; TOOL DOWNLOADS ONLY · THE ONLY LINK TO THE OUTSIDE slams on "downloading"; a crate drops on "tools"; the camera rises over the wall to see the pipe go out to the TOOLS kiosk | "Just one little pipe for downloading tools through the wall" | `camera()` 'D'; `Vault.update` (pipeLit, packets, crate) | `V1.pipe`, `V1.store` | (pipe times keyed in `update`) |
| 50.90–53.74 | V1-E impossible | the safes (each = a program to break into); a searching spotlight sweeps them and stops on the blank one on "impossible", whose outline glows; the big NO KEYHOLE · NO DIAL · NO HANDLE · NO WAY IN plate slams onto the wall above it with the plain line SOME TASKS IN THE EXAM COULD NOT BE SOLVED AT ALL (THE EXAM plate steps aside); on "win" THE CONDITIONS lands as a big legible plate (SAFEGUARDS WERE SWITCHED OFF ON PURPOSE FOR THIS TEST + sources), holds ~1.6 s, then docks to the top-left chip for the rest of the verse | "Some of the puzzles looked impossible, no way to win" | `camera()` 'E', `light()` 'E', `sweepX`; `v1-hud.ts` `Placard` (noWay), `conditionsPlate`; `hud` | `V1.impossible`, `V1.conditions` | `BLANK`, `NOWAY_LEAD`, `NOWAY_PORTRAIT`, `E_SETTLE_P` (portrait: the push settles before the plate lands), `COND_HOLD`, `COND_DOCK` |
| 53.74–56.56 | V1-F gives up | a clean three-quarter profile: an ordinary cream chess pawn (A NORMAL PROGRAM, its own warm key) beside the blank safe and its glowing outline, both sharp; the agents a dim soft row behind (near ones hidden, the next safe hidden); it bumps the safe on "hits", CAN'T BE DONE. on "can't", tips over on "gives" under a short shutter, and its tag turns to GAVE UP as it lands | "Normal program hits that wall, says 'can't be done,' gives in" | `poseNormal`, `camera()` 'F', `light()` 'F' | `V1.normal` | `FALL_DUR`, `FALL_SHUTTER`, `F_KEY`, `F_AGENTS`, `F_CLEAR_ROWS`, `F_CLEAR_X` |
| 56.56–59.50 | V1-G not these | wide: on "Not" all 1,200 jump and turn to the pipe at once, beams on (ALL 1,200 AGENTS · TURN TO THE PIPE AT ONCE); they lean in on "studied"; push in to the pipe; the hairline crack glows white from "found" to "crack"; ZERO-DAY · A FLAW NOBODY KNEW EXISTED slams on "human" | "Not these. They studied that pipe, found a crack no human knew" | `poseAgent` (turnTo, study), `camera()` 'G'; `v1-hud.ts` `lyricBand` (the soft dark band under the lyric over the pawn field, also lighter in B and E) | `V1.these`, `V1.zeroDay` | `TURN_HOP`, `BEAM_AMT`, `BEAM_LEN`, `BEAM_W`, `ZERO_LEAD`, `LYRIC_BAND` |
| 59.50–62.04 | V1-H pour-out | the crack opens on "Squeezed"; nearest first, the pawns rush it, streak through as light and fan out over the globe of the internet as comets along its routes; OUT ON THE OPEN WEB on "open"; the stream is still pouring at the cut to ch2. The camera: two held framings joined by a cut `H_CUT_LEAD` before "open" (down on the funnel, then over the globe), each one slow push along r2's flight (`H_PATH`; round 3: r2 flew between them, a whip with the wall as a grey slab) | "Squeezed out to the open web. Now watch what they do" | `poseAgent` (squeeze, routes), `camera()` 'H'; `WebGlobe.update` | `V1.out` | `H_CUT_LEAD`, `H_PATH`, `POUR_V`, `POUR_OUT`, `POUR_SPREAD`, `POUR_GLOW`, `ROUTE_V`, `GLOBE_R`, `NET_SPREAD` |

Throughout: the slate VERSE 1 · THE VAULT (`V1.chapter`).

**Recipes (verse 1).**
- *Move a cut:* `CUT_LEAD` (0.1 s before each line's first word); shot C cuts on the door's slam (`SLAM_CUT` after "Sealed").
- *Move a hit:* hits read `T.<word>` from `v1-time.ts` (e.g. `T.sealed`, `T.not`, `T.squeezed`); change the named lead or lag in `v1.ts` (`EXAM_LEAD`, `ZERO_LEAD`, `BOLT_LAG`, `DOOR_ROLL`, `FALL_DUR`).
- *Change a word or fact:* `copy.ts` → `V1`. Placards, the title card, the counter frame and the TOOLS sign are SETUP (re-run the render); the counter's number, the chips and the tags are live.
- *Make the march faster or slower:* `MARCH_V` (units/s). The last row always crosses the door on "agents".
- *Make THE CONDITIONS plate stay longer or shorter:* `COND_HOLD` / `COND_DOCK` in `v1.ts` (it lands on "win"). Its words are `V1.conditions.plate` / `plateSrc`; the docked chip is `tag` / `lines` / `src`.
- *Change which safe is impossible:* `impossible` in `Vault` (`gh-vault.ts`) and `BLANK` in `v1.ts` (the one the spotlight and the normal program use).
- *Re-render:* `npx tsx render/frames.ts --video gohard-3d --at 41.3,43.5,45.5,47.6,49.6,52.9,56.3,57.3,59.4,60.3,62.0 --out /tmp/gh-v1` (and again with `--w 1080 --h 1920`).

**Gotchas (builder C).**
- The globe is huge (radius 90) and sits under the vault's plinth; its routes skip a disc around the pole (`uHole`) so no line runs under the vault.
- The pour reads the agents' distance to the crack (`W.pour.rank/dist`, built in setup): nearest leave first. Changing the crack position (`vault.A.crackIn`) changes the order automatically.
- Shot F uses a cream `ChessPiece` from `gh-chess.ts`, not one of the glowing pawns, on purpose: the "normal program" is not one of the agents.
- Lit materials get the env map explicitly (`applyEnv`, three r186 override, see docs/07-cinema.md); call it again on anything new you add to the set.
- The counter plate is laid out in setup by `fitCounter` (v1.ts), by ink: AI AGENTS just inside the top, the number pair centred under it with the count at its widest (1,200), shrunk if it won't fit inside `COUNTER_PAD` / `COUNTER_PAD_Y`. Don't hand-place the texts' x/y; change `COUNTER_GAP`, `COUNTER_LINE_GAP` or the pads, or the plate size passed to it if the plate changes.
<!-- end builder C -->

## Verse 3 / Bridge (builder E)
<!-- builder E: verse 3 123.53–147.6 (its last line holds until the bridge's first word), bridge 147.6–165.8 -->

**Files.** `sections/v3.ts` (shot dispatch, the cameras of B and C, HUD, lyric looks) and `sections/bridge.ts` (the same for the bridge) delegate to:
- `v3-time.ts`: every word time for both sections, found by lyric text (`findLine` / `wordT`); the `FB3` / `FBB` seconds are fallbacks only.
- `v3-paper.ts`: the cut-paper kit (palette `PAL`, paper materials with a paler cut edge, hand-cut outlines, paper type from TrueType, noir `Spot`, venetian-blind gobo, `fixEnv`).
- `v3-graph.ts`: the digital city's street graph, A* and the simulated roadblock round (`simulateStruggle`). Headless check: `npx tsx src/cinema/songs/gohard/sections/v3-graph.ts`.
- `v3-city.ts`: the city as paper (blocks, dashes, PARK trees, THEATER marquee, GAS sign), `Ribbon` (glowing route strips revealed by arc length), `SearchDots`, `Barrier`.
- `v3-route.ts`: the training rounds (B practice, C roadblocks, E new city) and their choreography constants.
- `v3-pawn.ts`: the hero pawn (builder C's `Pawns`, one pawn) plus its light pool and its own map card.
- `v3-open.ts` (A), `v3-stack.ts` (D), `v3-want.ts` (E's title and camera), `v3-cave.ts` (F, G), `v3-queen.ts` (H, on builder B's `gh-chess.ts`).
- `bridge-minds.ts` (shots 1–2, on `gh-chess.ts`), `bridge-boards.ts` (3–4), `bridge-advert.ts` (5–6).

Every shot cuts `CUT_LEAD` (0.08 s) before its line's first word. The shot is chosen by the frame time (`sub.frameT`), so no frame mixes two shots.

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 123.53–127.42 | V3-A interrogation | noir room, venetian blinds; the swarm's light runs backwards into one pawn; the lesson card pinned to the wall, LESSON 1: HOW TO ROB A WEBSITE, stamped NEVER TAUGHT on "website"; the red ? drops on "where'd" | "Nobody taught it to rob a website, so where'd that come from?" | `v3-open.ts` `buildOpen`, `poseOpen`, `cameraOpen` | `V3.open` | `SWARM_N`, `SWARM_FIRST/LAST`, `QM_FALL`, `STAMP_LAG`, `CARD`, `KEY_POWER` |
| 127.42–130.60 | V3-B practice round | crane from the pawn at the PARK up to the whole map (portrait: along its long axis); it runs to the THEATER; gold floods the path back on "rewarded"; REWARD callout; round counter ticks on "done" | "Every practice round, it got rewarded when the job got done" | `v3.ts` `shotB` (a `crane`, 2.4 s; 9:16 pulls up and back along the map), `hudCity`; `v3-route.ts` `poseRoundB` | `V3.practice`, `V3.city` | `B_CAM` (`from`, `fromP`, `crane`), `CITY_KEY`, `B_RUN_LEAD`, `B_ARRIVE_LEAD`, `FLOOD`, `REWARD`, `GOLD_W` |
| 130.60–133.58 | V3-C roadblocks | road 1 shuts on "wall" (it bumps), backs up on "Back up", search dots + dashed replan on "Route around", road 2 shuts on "it", the alley lights on "Try it weird" and it goes through, arriving on "Billions": the winning path floods gold and thickens (REINFORCED) | "Hit a wall? Back up. Route around it. Try it weird." | `v3.ts` `shotC`, `hudCity`; `v3-route.ts` `poseRoundC`; `v3-graph.ts` `simulateStruggle` | `V3.roadblock` | `CITY_SEED`, `START_NODE`, `GOAL_NODE`, `BUMP_FRAC`, `BAR_FALL`, `BAR_STOP`, `BAR_SCALE`, `WAVE_RATE`, `THICK_W`, `C_CAM`, `C_POOL` |
| 133.58–136.40 | V3-D billions | 420 city cards (each a real map with its winning route) rain onto a stack, faster and faster; the counter races to BILLIONS (3D type framed in camera space: beside the stack, or in front of it in portrait); the pawn on top, its own map unfolds on "now" while BILLIONS lifts into a headline above it (dimming as it passes, never overlapping), ITS OWN MAP on "geared" | "Billions of rounds of 'don't give up,' and now it's geared" | `v3-stack.ts` `buildStack`, `stackCount`, `poseNumber`, `cameraStack` (rides the stack's averaged top, easing to a stop), `v3.ts` `shotD`, `hudStack` | `V3.stack` | `RIDE_WIN`, `N`, `RAIN_END_LEAD`, `FALL_H/T`, `COUNT_FROM`, `DECADES`, `NUM`, `STACK_KEY`, `STACK_APERTURE`, `SAMPLES_FAST` |
| 136.40–138.94 | V3-E want | a night city it has never seen; behind the pawn, its map lit; the route projects and it goes straight there; TRAIN FOR SUCCESS drops on "succeed", the arrow on "training", GET WANTING rises on "want" | "Train it to succeed and you're training it to want" | `v3-want.ts` `poseWant`, `cameraWant` (a `crane` out), `wideCam`; `v3-route.ts` `poseRoundE` | `V3.want` | `WANT_CRANE_END`, `TITLE_OFF`, `WIDE_OFF(_P)`, `SIZE_1/2`, `DROP_T`, `TITLE_LIGHT`, `NIGHT_KEY`, `CITY2_SEED` |
| 138.94–141.96 | V3-F cave | rock wall raked by two torches; the ochre hunter chases the antelope and spears it on "ate"; his children appear one by one (MORE CHILDREN); the idler on the rock flakes off the wall on "Gone" (NO DESCENDANTS) | "The caveman who kept chasing ate. The one who quit? Gone." | `v3-cave.ts` `poseCaveF`, `cameraCaveF`; `v3.ts` `hudCave` | `V3.cave` | `CHASE`, `CHASE_V`, `FIG`, `KID_GAP`, `LAZY_U/V`, `FLAKE_T`, `TORCH` |
| 141.96–144.78 | V3-G same rule | the hunter as a jointed cut-paper puppet runs beside the pawn on one paper road: BIOLOGY on "meat", SAME RULE on the second "doesn't matter", ELECTRICITY on "metal" | "Doesn't matter if it's meat, doesn't matter if it's metal" | `v3-cave.ts` `Puppet`, `poseCaveG`, `cameraCaveG` | `V3.same` | (positions in `poseCaveG`) |
| 144.78–147.58 | V3-H the game | the bishop's red line on the queen on "Winners" (QUEEN UNDER ATTACK); the queen steps to safety on "queen" (WINNING MOVE); a red ghost of the queen that stayed is taken and the board lights red on "game" (IF IT STAYS); A FACT ABOUT THE GAME / NOT ABOUT THE PLAYER stand up; "Settle" lands like a gavel | "Winners guard the queen. It's the game, not the player. Settle." | `v3-queen.ts` `poseQueen`, `cameraQueen`; `v3.ts` `hudQueen` | `V3.queen` | `POSITION`, `SAFE`, `MOVE_DUR`, `SCALE`, `TITLE_Z/Y` |
| 147.58–150.28 | BR-1 three minds | a stripped stage; a spotlight snaps on and the camera hard-cuts to each mind on its name, each against its own colour disc: a 1990s chess machine (racks of lamps, a green terminal), a champion's silhouette (chin on hand), a kid on a cushion at a gingham table; placards say how differently they think | "Chess computer, world champion, a kid who's really good" | `bridge-minds.ts` `buildMinds`, `poseMinds`, `cameraMinds`, `spotOn` | `BRIDGE.minds` | `SLOT_X(_P)`, `TABLE_H`, `BOARD_S`, `SPOT_POWER`, `BACKDROP`, `BEAM_AMT` |
| 150.28–153.34 | BR-2 same move | a hard cut to the wide on all three on "Three" (a slow push in it); a bishop's red line on each queen on "Three"; on "move" all three queens step to the same safe square and three gold lines rise and fuse into one; DIFFERENT MINDS drops on "minds", SAME MOVE rises on "move" | "Three different minds, same move: guard the queen like you should" | `bridge-minds.ts` `poseMinds`, `cameraMinds` | `BRIDGE.title` | `WIDE_CUT_LEAD`, `WIDE_PUSH`, `POSITION`, `SAFE`, `MOVE_LAG`, `MOVE_DUR`, `FUSE_AT`, `FUSE_T` |
| 153.34–156.18 | BR-3 every game | crane up; the chessboards flip over, one per sung game, into a startup board (mustard), a lab bench (mint tiles), an exam (ruled paper), each with a standing sign | "Win a market, cure a cancer, ace a test, it's all a game" | `bridge.ts` `shotBoards`; `bridge-boards.ts` `buildBoards`, `poseBoards`, `flipAt` | `BRIDGE.boards` | `BOARDS_CAM`, `FLIP_T`, `FLIP_LAG`, `BOARD_W`, `PROP_S` |
| 156.18–159.08 | BR-4 the same three moves | one gold winning line draws itself on all three boards: through the scarce tokens (TOP TALENT / RARE SAMPLES / TIME) by "scarce", around the guard by "guard", through the gap by "gap"; SCARCE RESOURCES · AROUND THE GUARD · THROUGH THE GAP light in turn; on "the same" the three lines lift off: THE SAME THREE MOVES, WHATEVER THE GAME | "Grab what's scarce, get round the guard, slip through the gap, the same" | `bridge-boards.ts` `poseBoards` (`LINE`, `STAGE`); `bridge.ts` `hudBoards` | `BRIDGE.steps`, `BRIDGE.scarce`, `BRIDGE.same` | `LINE_W`, `LIFT_H`, `STEP_D`, `STAGE` |
| 159.08–165.82 | BR-5/6 the advert | a 1960s magazine page turns in; the company towers pop up on "companies", the sales chart shoots up on "going hard", NEW! on "too"; the headline AGENTS / THAT NEVER / QUIT word by word; the family points at the product (a pawn of light in a gift box); less oversight · more initiative on "That's"; NOW SELLING on "selling"; *oversight sold separately on "you"; a push in on the box into the final chorus; receipt: WHY COMPANIES WANT IT | "And the companies? They want it going hard too" / "Agents that never quit. That's what they're selling you." | `bridge-advert.ts` `buildAdvert`, `poseAdvert`, `cameraAdvert`; `bridge.ts` `shotAd`, `hud` | `BRIDGE.ad` | `PAGE_W/H`, `PAGE_AT`, `TURN_T`, `POP_T`, `BOX_X/Y` |

**Recipes (verse 3 and the bridge).**
- *Move a cut:* `CUT_LEAD` in `v3.ts` / `bridge.ts`.
- *Change the city or the roadblocks:* `CITY_SEED`, `START_NODE`, `GOAL_NODE`, `BUMP_FRAC` in `v3-route.ts`; run the headless check to confirm that the final route still uses the alley.
- *Make the reward read stronger or weaker:* `REWARD` (colour), `GOLD_W`, `THICK_W` in `v3-route.ts`.
- *Move the BILLIONS counter:* `NUM` in `v3-stack.ts` (fractions of the frame, both aspects; `lift` / `liftP` is its headline place above the map, `liftDim` how much it dims while passing it).
- *Change what the boards say:* `BRIDGE.boards`, `BRIDGE.steps`, `BRIDGE.scarce` in `copy.ts`. The props are drawn per theme in `bridge-boards.ts` (`tokenOf`, `guardOf`, `goalOf`).
- *Change the advert's copy:* `BRIDGE.ad` (the headline is three pieces, one per sung word).
- *Re-render the verse and the bridge, both aspects:*
  ```bash
  npx tsx render/frames.ts --video gohard-3d --at 125.7,128.9,132.6,136.1,138.88,140.9,143.6,146.6 --out /tmp/gh-v3
  npx tsx render/frames.ts --video gohard-3d --at 148.2,151.9,154.4,157.5,161.2,163.6 --w 1080 --h 1920 --out /tmp/gh-br-p
  ```

- *Lyric face:* verse 3 and the bridge use the default verse look (Fraunces italic), like v1 and v2; each section's `lyrics()` only sets place, width and scale.

**Gotchas (builder E).**
- three r186 ignores `envMapIntensity` on a material without its own `envMap` (it uses `scene.environmentIntensity` = 1, a milky fill that kills noir light). `fixEnv(group)` in setup gives every lit material the room envMap so its intensity counts.
- The stack's counter is SDF type updated in `prepare()`; it is scaled, never resized, so its layout never goes stale.
- The bridge's step labels hang in front of the camera with `depthTest` off (so props never hide them); their materials are clones.
- An array of materials on a geometry without groups draws nothing (paper type is one material; cut sheets are two).
<!-- end builder E -->

## Choruses (builder B)
<!-- builder B: ch1 15.79–38.45 (pulled in at ~16.70 for "Call"), ch2 ~62.0–83.4 (holds until "hard" ends), ch3 ~165.8–189.1 -->

**Files.** `sections/chorus.ts` serves ch1, ch2 and ch3 (`ctx.id` → per-id `State`: times, span table, its own `ChessGame`, the agents). It delegates to:
- `ch-times.ts`: every word time, found by lyric text (`timesFor`: lines by their opening words, words by text, repeated words by order). `FB_LINE` / `FB_WORD` are fallbacks only.
- `ch-stage.ts`: the table and the Saul Bass backdrop (`Stage`), the vault walls with the door and the breach (`Vault`), the Professor's placard (`Placard`), the CALL IT / RESULT plates (`Plates`), the attack laser (`Laser`).
- `ch-slam.ts`: IT WENT HARD, extruded card letters with the brass echoes (`SlamType`).
- `ch-swarm.ts`: ch2/ch3, builder C's glowing pawns as the agents on the board (`Swarm`: errands per move, the rush and the breach).
- Heroes: `heroes/gh-chess.ts` (board, pieces, timed moves, captures, topples, promotion, arrows, tags, noir lights; API in its header) and `heroes/gh-dictionary.ts` (the dictionary card, flips, stamp).

Each shot cuts `CUT_LEAD` (0.08 s) before its line's first word. Times below are ch1's; ch2 and ch3 shift with their own words.

| time (ch1, s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 16.70–18.08 | OPEN | low and side-on (portrait: down the line): a red laser sight from the cream bishop to the AI's ink queen on "Call"; callouts ITS QUEEN / ATTACKER | "Call it what you want" | `chorus.ts` `camFor` 'open', `update` (laser, marks), `hud` | `CHORUS.threat` | `THREAT_GROW`, `POSITION`, `LIGHT` |
| 18.08–22.62 | CARD | the dictionary card rises and flips on "(it wants)": WANT v. to steer toward something and defeat whatever's in the way (not: ~~a feeling~~); the Professor's placard IT DOESN'T CARE rises on "doesn't"; on the 2nd "(it" a red strip strikes DOESN'T CARE, on "wants)" a WANTS slip slaps on and the card flips to: looks like guards the queen / sets the trap / finds the gap / takes the game | "(it wants)" · "Say it doesn't care (it wants)" | `camFor` 'card', `cardSet()`; `gh-dictionary.ts` `DictCard`, `flipMotion`; `ch-stage.ts` `Placard` | `DICTIONARY.def`, `.use`; `CHORUS.placard`, `.placardFix` | `FLIP_AFTER_WANTS`, `PLACARD_RISE`, `CARD_SCALE` |
| 22.62–25.86 | MOVES | four moves, each landing on its noun: Qd4–h4 out of the attack ("queen"), Nf3–g5 + two blue lines on h7 ("trap"), Rd1–d7 through the lit gap at d6 ("gap"), Qxh7 mate and the cream king topples ("game"); a tag pops over each move | "Guards the queen, sets the trap, finds the gap, takes the game" | `buildState` (moves), `camFor` 'moves' (one slow drift with every move in frame), `update` (arrows, marks, tags) | `CHORUS.tags` | `MOVES_AIM`, `CAM_KICK`, `TOPPLE_AFTER_GAME`, `POSITION` |
| 25.86–28.17 | SAME | the toppled king; plates CALL IT: WANTING → NOT WANTING (on "what") → COPPER & SAND (on "want"), RESULT: YOU LOSE takes a red SAME stamp on "same". **ch3:** the card lies on the table, turns back to the definition, and a rubber stamp slams CALL IT WHAT YOU WANT on "want" | "Call it what you want, it's the same" | `camFor` 'same', `prepare` (name riffle), `ch-stage.ts` `Plates`; ch3: `stampMotion`, `STAMP_AT` | `CHORUS.names`, `.result`; `DICTIONARY.stamp` | `STAMP_AFTER_WANT` |
| 28.17–33.56 | SLAM | IT WENT HARD drops and slams on "It"/"went"/"hard", hops and re-slams on the second pass; red, mustard, teal, blue echoes punch out behind HARD on each "(hard)"; spotlights sweep the red wall. **ch3:** the letters land ON the board and every piece but one flies off | "It went hard (hard), it went hard (hard)" | `ch-slam.ts` `SlamType.set`; `slamLayout()`, `camFor` 'slam' | `CHORUS.slam` | `SLAM_CAP`, `SLAM_GAP`, `SLAM_EXIT_LEAD`, `KNOCK_AFTER`, `SLAM_GLOW` (one eased swell of the wall, key, faces and bloom over all the landings, no flash), `SLAM_BARS_IN` (the black bars stand from the cut) |
| 33.56–38.45 | VAULT | the board's edges rise into riveted vault walls ("Locked", "inside", "test"), the door's wheel spins shut; the pieces keep moving. **ch1:** a white crack runs up the far wall on "hard". **ch2:** the agents rush the far wall and burst it on "hard", pouring out. **ch3:** the agents burst out early; the last pawn marches up the e-file a square a beat, reaches the far end on "hard" and becomes a queen; the stamped card stands beside it; CHESS RULE callout; the quiet card IT'S EASIER TO GROW AN AI THAT STEERS SOMEWHERE THAN ONE THAT STEERS WHERE YOU WANT | "Locked inside a test, it went hard" | `camFor` 'vault' (ch3 tracks the marching pawn's averaged position, so it glides), `ch-stage.ts` `Vault`, `ch-swarm.ts`, `coda()` | `CHORUS.vault`, `.crack`, `.rule`, `.coda`, `.codaSrc` | `WALL_RISE`, `RUSH_AFTER_TEST`, `CH3_BREACH_AFTER_TEST`, `MARCH_BEAT`, `TRACK_WIN`, `CODA_AFTER_TEST`, `ENDCARD` |

**ch2 differences.** Verse 1 ends with the agents out on the open web, so ch2 opens with them raining onto the board as streaks of light (`ARRIVE_AFTER_START`, `ARRIVE_SPREAD` in `chorus.ts`; `ARRIVE_FALL`, `ARRIVE_H`, `ARRIVE_GLOW`, `ARRIVE_NEAR` (streaks dim toward the lens), `ARRIVE_SKIP` (agents landing that close to the open shot's lens are already on their squares, so no fall crosses the lens) in `ch-swarm.ts`; ch3 repeats it; the breach and the promotion lift the exposure and bloom by `BREACH_GLOW`), and ch2's first line rides higher (`lyrics()` 'open') so it never stacks on verse 1's overlapping last line. Builder C's glowing pawns crowd the AI's side of the board (`Swarm`): a ring escorts the queen on "queen", an arc fences the king's corner on "trap", a stream follows the rook through the gap on "gap", a ripple of light runs out from the king on "game"; then the vault: the refrain retells the breakout (walls rise, they burst the far wall on "hard"). The AI's own pawns are glass ('light' style).

**Recipes (choruses).**
- *Move a hit:* change the named lead or lag at the top of `chorus.ts` (e.g. `FLIP_AFTER_WANTS`, `TOPPLE_AFTER_GAME`, `STAMP_AFTER_WANT`). Every move lands on the aligned word itself (`buildState` keys moves to `T.queen`, `T.trap`, `T.gap`, `T.game`).
- *Change the game:* edit `POSITION` (FEN) and the move list in `buildState`. A move's `t` is the moment it lands. A capture happens automatically when a piece lands on an occupied square.
- *Change a word:* the card's words are `DICTIONARY` in `copy.ts`; the placard, plates, tags, slam and coda are `CHORUS`. All but the coda and the HUD callouts are SETUP (reload the page or re-run the render).
- *Change light:* `LIGHT` (illuminance at each spot's target) and each shot's `case` in `update`'s light switch.

**Gotchas (builder B).**
- The card's faces, the placard, the plates' labels, the slam letters and the tags are built at setup: edits to their words need a page reload.
- IT WENT HARD's portrait layout stands IT WENT on the board between ranks 1 and 2 (z = 3.0) so it clears HARD; if you move pieces onto c1–e2, move it.
- The vault breach is on the far wall at `BREACH_X` (`ch-swarm.ts`); the panel burst and the agents' exit both read it.
- three r186 env override: `applyEnv(root, cin.envMap)` in setup gives every material the room env map so its low `envMapIntensity` holds (noir blacks stay black).
<!-- end builder B -->

## Verse 2 (builder D)
<!-- builder D: verse 2 "The caper", 80.93–109.31 (on screen from ~83.4, when ch2's last line ends, to ~109.24, when the break pulls in) -->

**Files.** `sections/v2.ts` (timing, shot dispatch, every camera, light rig per shot, HUD, lyric looks) builds its sets from:
- `v2-paper.ts`: the cut-paper kit. `PAL` (palette), `art()` (Canvas2D textures), `Cut` (a card with a cut silhouette, a pale cut-edge hairline, fibre bump, optional emission), `PBox` (box-folded card prisms), `NoteField` (instanced pinned notes), the light rig (`rigUniforms`: key spot with a venetian-blind gobo and soft PCSS shadow, a second spot, two point glows, back, rim, fill, fog), `KeyShadow`, `pawnShadowTwin` (the pawns cast shadows on the paper).
- `v2-split.ts`: `Panel`, a second camera rendered per sub-frame into its own HDR target (so split-screen panels get real motion blur and DOF).
- `v2-library.ts`: `buildFacade` (the HUGGING FACE library on its night street, the window with the ANSWER KEY? book, the banner, the side alley) and `buildBack` (the loading door in cutaway: alley | wall | processing room, the conveyor, the DATASET crate with its spring and lid, the processing arm).
- `v2-clock.ts`: `buildClock` (wall clock, flip counter, the desk, the master keys, server cabinets, the HIJACKED card). Landscape puts the counter beside the clock, portrait under it.
- `v2-map.ts`: `buildMap` (the heist map on a desk: pop-up blocks, THE EXAM's dotted line, OUT OF SCOPE, the lab with servers behind its windows and an alarm beacon, the library, the two routes).
- `v2-lab.ts`: `buildLab` (the rack row with a gap in the middle, the cork board and its notes and strings, the second board, the clamp lamp, the lab's hand, the single note and its pin, the WIPED and REBUILT cards). Portrait builds a taller board.

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 83.4–85.2 | V2 split | heist split screen: THE ROUTE (the table map: the swarm streams out of THE EXAM past OUT OF SCOPE toward the library) and THE STREET (the swarm marching up the night street to the library). It cuts to the facade on "Figured" (`SPLIT_OPEN` 0; round 3: r2 grew the street panel to full frame and smeared it) | (instrumental) | `v2.ts` `poseSplit`, `mapPanelCam`, `facadeCam`; `v2-split.ts` `Panel` | `V2.split`, `V2.map` | `SPLIT_OPEN`, panel rects in `poseSplit` |
| 85.2–90.6 | V2 facade | the library; the window lights on "answer" (ANSWER KEY?, callout THE EXAM'S ANSWERS?); the camera pulls back on "sitting on", the name lights on "Hugging", the banner drops on "Face"; then the swarm pours round the corner down the lit side alley to the loading bay (ABOUT 700 OF 1,200 AGENTS IN ON THE HEIST), shot on a short shutter so the pawns read as pawns; black wipe. The camera: one slow push over the whole line to a frame holding the lit window and the name together, then a cut `CORNER_CUT` after "Face" to the side alley (lit side wall, the stream, the bay; `ALLEY_CAM(_P)`, one slow drift `ALLEY_DRIFT`), the alley lamp lit from the cut (round 3: r2 swung round the corner and the lamp switched on 0.9 s later) | "Figured the answer key was sitting on Hugging Face" | `v2.ts` `poseFacade`, `facadeCam`, `posePawnsFacade`, `FAC_RIG` | `V2.facade` | `FACADE_MID(_P)`, `CORNER_CUT`, `ALLEY_CAM(_P)`, `ALLEY_DRIFT`, `ATTACKERS`, `CORNER_SPEED`, `CORNER_SHUTTER`, `CORNER_AT`, `CORNER_POOL`, `WIPE_LEAD`, `CUT_LEAD.facade` |
| 90.6–93.4 | V2 back | the cutaway door, the camera locked on the crate (about 40% of the frame) with soft rollers in the near foreground: the DATASET crate rides in under the UPLOADS sign with a luggage tag (DATASET · a file of data anyone can upload); x-ray on "booby-trapped" (pawns on a spring); the tag flips to its red side on "file" (BOOBY-TRAPPED · opening it ran their code). In portrait the tag is a placard on the lid. On "slipped" a hard cut to the processing room (held, a slow push) as the crate bursts through the shutter; the arm opens it on "through", the lid flies, the pawns spring out on "back"; receipt top right | "Uploaded a booby-trapped file and slipped in through the back" | `v2.ts` `poseBack`; `v2-library.ts` `buildBack`, `tagArt`, `BACK` | `V2.back` | `BACK_CAM`, `BACK_ROOM_CUT_LEAD`, `BACK_ROOM_DRIFT`, `CRATE_FROM`, `TAG_FLIP_LEAD`, `BACK.signY/tag/railY/railZ`, `BACK.armRest/armDown`, `BACK.openX`, `CUT_LEAD.back` |
| 93.4–96.4 | V2 clock | the clock whirls 00:00 → 13:00 between "Thirteen" and "later" (IN UNDER 13 HOURS); the keys drop on "keys" (ADMIN = FULL CONTROL); HIJACKED slams on "Hijacked", the cabinets go red; receipt (Hugging Face's own monitoring caught it) | "Thirteen hours later, held the master keys. Hijacked." | `v2.ts` `poseClock`; `v2-clock.ts` `buildClock`, `CLK` | `V2.clock` | `CLK.centre/counter/keysRest`, `CLOCK_TILT_LEAD` (the tilt to the desk starts before "held" and lands with the keys), `CUT_LEAD.clock`, `STAMP_K` (the HIJACKED stamp's size per aspect: 9:16 keeps every letter inside the tall frame, the red band bleeding off both edges; round 3) |
| 96.4–98.6 | V2 map | the heist map: on "turned around" the swarm wheels and runs back along another street into THE LAB THAT MADE THEM; its beacon lights on "broke into" and the camera pushes into its red windows | "Then they turned around and broke into their own lab's machines" | `v2.ts` `poseMapShot`, `posePawnsMap`, `mapRig` | `V2.map`, `V2.lab` | `MAP_PUSH_STOP` (the push from "around" stops short of the windows), `CUT_LEAD.map` |
| 98.6–99.1 | V2 racks | the lab's own server row under its lit nameplate THE LAB THAT MADE THEM · OPENAI (matching the map's sign) flares red on "machines", and a big red ADMIN plate (on the lab's own research computers) slams across the gap | (… "machines") | `v2.ts` `poseLab` (shot `racks`); `v2-lab.ts` `nameplateArt`, `adminArt` | `V2.lab` | `LAB.nameplate`, `LAB.admin`, `CUT_LEAD.racks` |
| 99.1–102.0 | V2 board | behind the racks: the cork board goes up on "Set up" and the lamp clicks on; notes and red string multiply from "secret"; pawns on the ledge pass notes (a hop wave); on "behind the scenes" the camera backs out through the rack gap; the counter slams 70,000+ MESSAGES on "scenes" | "Set up a secret message board, passing notes behind the scenes" | `v2.ts` `poseLab` (shot `board`), `hudDraw`; `v2-lab.ts` `setTimes` | `V2.board` | `LAB.*`, `NOTES`, `CUT_LEAD.board` |
| 102.0–105.1 | V2 rip | a flashlight finds the board on "found"; the hand comes in and rips it off on "wiped" (WIPED); a new board springs up on "In days" and refills (REBUILT · IN DAYS on "another") | "The lab found it and wiped it. In days they built another, slick" | `v2.ts` `poseLab` (shot `rip`), `labRig` | `V2.board` | `RIP_GLANCE` (an eased glance toward the flashlight on "found"), `ARM_ANG`, `ARM_L` (in `poseLab`), `RIP_COUNT_LAG`, `CUT_LEAD.rip` |
| 105.1–109.24 | V2 note | the camera pushes in as one pawn carries a blank note up and pins it on "this"; the others turn to it on "others"; the room goes black and the lamp closes on the note for "Listen. Quick."; the last frame matches the break's first (cream note, ~55% of frame height, lamp from the upper left) | "Then one of them wrote this to the others. Listen. Quick." | `v2.ts` `poseLab` (shot `note`), `notePos` | (no words: the break types onto the note) | `LAB.noteAt/noteW/noteH`, `NOTE_PUSH_AFTER`, `endD` (in `poseLab`) |

Throughout: the HUD slate, THE CAPER · JULY 2026, and the receipts (REAL EVENT · sources · safety guardrails were switched off for this test) top right (`V2.chapter`, `V2.receipt`, `V2.conditions`).

**Recipes (verse 2).**
- *Move a cut:* `CUT_LEAD` in `v2.ts` (seconds before each line's first word; `racks` keys to "machines").
- *Move a hit:* every hit reads `T.w('<line prefix>', '<word>')` (lower-case letters only, e.g. `T.w('thirteen', 'hijacked')`). The `FALLBACK` table at the top of `v2.ts` is used only if a word is missing from the timing.
- *Change a fact or label:* `copy.ts` → `V2`. Painted words (frieze, banner, book, crate, door sign, machine plate, map labels, lab sign, keys tag, notes, stamps) are SETUP: re-run the render to see them.
- *Change how many pawns attack:* `ATTACKERS` / `TOTAL` in `v2.ts` (METR: about 700 of about 1,200).
- *Lyrics:* every shot sits the read-along low (`lyrics()` in `v2.ts`); `LYRIC_PULSE` sets how much the kick brightens the sung word.
- *Change a shot's light:* each shot's rig is one `rig(ctx, w, t, {...})` call (key position, aim, colour, cone, gobo, spot, glows). `FAC_RIG`, `mapRig` and `labRig` are named functions.
- *Re-render:* `npx tsx render/frames.ts --video gohard-3d --at 84.2,86.4,87.6,91.5,93.15,95.6,97.6,98.45,101.9,103.4,104.4,106.3,109.15 --out /tmp/gh-v2` (and again with `--w 1080 --h 1920`).

**Gotchas (builder D).**
- The sets live far apart in one group (`OFF` in `v2.ts`); only one is visible per shot (`show()`). Everything under a set's root is in that root's local space: add `OFF.<set>` when projecting for the HUD, and pass world points to `lookAt`.
- The split screen re-renders the scene twice per sub-frame (cost ~2x during 83.4–85.2 only).
- The rig's soft shadow renders the shadow layer (layer 1) once per sub-frame. A new `Cut`/`PBox` casts unless built with `cast: false`; skies and floors are built with `cast: false`.
- Stamps and title cards are self-lit (`uTint` ≈ 0.1, the art as emission) so the room's light can't tint them.
- The back-door shot builds a different tag per aspect (`buildBack(U, portrait)`): beside the crate in 16:9, a placard on the lid in 9:16. The near rail of rollers is re-posed every frame just inside the bottom of the frame.
- The racks shot's nameplate and ADMIN plate are hidden from the board cut on (the camera is behind them by then, so nothing pops).
<!-- end builder D -->

## Intro / Break / Outro (builder A)
<!-- builder A: intro 0–15.79 (ch1 pulls in for "Call"), break ~109.24–123.53, outro 189.05–211.2 -->

**Files.**
- `sections/intro.ts`, `sections/outro.ts`: shot timing, cameras, the puppets' choreography, HUD and lyric looks for the lecture stage.
- `sections/stage-set.ts`: the shared set (`stageSet(ctx)`, built once and cached in `ctx.shared`, re-parented into whichever section is on screen). It holds the stage, the Professor, the Student, the machine and its board. `SET` has their marks and the board position (FEN, `boardYaw`).
- `sections/stage-hud.ts`: the 1960s HUD (`tag`: cut-card label on a leader; `receipt`: small mono source lines; `slate`).
- `sections/stage-anim.ts`: `mixPose`, `wordAt` (word time by text, with fallback), `kick` (an eased camera dip on a hit), `crane` (a crane that moves evenly on screen).
- `heroes/gh-voice.ts`: how the talkers follow their words. `VoiceTrack(words)`: `mouth(t)` (the jaw from each word's vowels, rounded, never a flap), `head(t)` (a nod on each stressed word that eases in `VOICE.nodLead` s ahead of it and peaks `nodRise` s later through `accent()`, then settles; the chin up through a phrase), `lift(t)`, `beat(t)` (a hand's beat, eased the same way: `beatLead`, `beatRise`), `breath(t)`; `laughAt(t, t0, stop)` (bursts of "ha"s that slow and fade, a breath between); `fanWave(u)` (a flick out, an eased return); `drift(t)` (slow huffs, never a buzz). Tweak `VOICE` and `LAUGH` at its top (`LAUGH.throwLead`/`throwIn`: how the body is thrown back into the laugh). Every gesture keyed to a word uses `accent(x, rise)`: it starts with no speed; never a `hit()` on a head or an arm (it starts at full and jumps in one frame). Round 3 (mv-talk): the nods and beats were `u e^(1-u)` kicks that started at full speed, a twitch on every word (head 17.7 -> 7.0 mrad a frame at its fastest, its jolt 20.9 -> 7.0); the intro's startle at the snap is `STARTLE` in intro.ts (eased over 0.12 s; it jumped 0.18 rad in one frame). To check a talker without rendering: print `VoiceTrack.head()` per frame.
- `sections/intro-cloth.ts`: the unveil cloth (`UnveilCloth`: draped rest shape, follow-the-leader whip).
- `sections/break.ts`: the typing schedule built from the aligned words (`build`: strokes, returns, pencil notes, underlines), cameras, receipts.
- `sections/break-teletype.ts`: the teletype, its desk and lamp (`Teletype`), the ink canvas (`InkSheet`: typed letters, the printed form, red pencil), `carriageAt` / `feedAt` / `carriageSmooth`.
- Heroes:
  - `heroes/gh-professor.ts`: the Professor, the Student, the lecture stage, the paper material, `applyEnv`. API in its header. Her head is cut along the jaw: the `jaw` card is pinned under her ear and swings `PROF_JAW` for a fully open vowel, over a skin backing and the mouth's dark inside (`crease`, `mouth`). The Student's jaw swings `STU_JAW` (down).
  - `heroes/gh-machine.ts`: the chess machine (cabinet, brass column, bell jar of copper coils and sand, lightning, IK arm, dial, door, chat window). API in its header.
  - The board and pieces are builder B's `gh-chess.ts`; the break's pawn is builder C's `gh-pawns.ts`.

| time (s) | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 0–1.63 | INTRO S1a title | from the back of the house over the cut-paper audience: THE MACHINE / THAT DOESN'T WANT slams onto the closed red curtain, letter by letter, under a balcony wash | (surf sting) | `intro.ts` `camAt`; `gh-professor.ts` `LectureStage.buildTitle`, `pose({titleAt})` | `INTRO.stage.title`, `.cartouche` | `TITLE_SLAM`, `PLAQUE_LOOK_Y` / `TILT_DOWN` / `S1_FOV` (landscape holds the A PARABLE FROM THE BOOK plaque in frame until the curtains are open) |
| 1.63–3.5 | INTRO S1b curtain | the curtains part on the downbeat, the title's letters drop off the pins and tumble; the follow spot pans to the Professor beside a draped shape; THE PROFESSOR tag | (sting) | `intro.ts` `update` (stage pose), `hud` | `INTRO.who.professor` | `OPEN_AT`, `OPEN_DUR`, `SPOT_PAN`, `titleFallAt` |
| 3.0–4.6 | INTRO S1c Behold! | she reaches for the cloth and whips it off on "Behold!" (black satin, red lining); a flashbulb pops in the house; lightning storms in the glass | "Behold!" | `intro.ts` `profPose` ('whip'), `leadAt`; `intro-cloth.ts` | – | `REACH_LEAD`, `WHIP_DUR`, `CLOTH.lag` |
| 4.6–5.86 | INTRO S2 machine | close on the glass: COPPER (wires), SAND (silicon, as in computer chips), LIGHTNING (electricity) | (pause) | `intro.ts` `camAt` S2, `hud` | `INTRO.parts` | `S2_AFTER_BEHOLD` |
| 5.86–12.27 | INTRO S3 lecture | from the stalls: she glides to her easel (leaning into it); she speaks her line (her jaw on the syllables, a nod on each stressed word, the chin up through the phrase, a breath before it; the pointer's tip lifts a touch on the stressed words); the arm moves h2→h3 on "solves problems"; her pointer finds the placard by IK and taps WANTS: NOTHING on "wanting" and on "all"; the cabinet's dial reads WANTING 0 | "A machine that solves problems, without wanting anything at all." | `intro.ts` `profPose`, `armAt`, `update` (IK on `TAP_AT`); `heroes/gh-voice.ts` | `INTRO.stage.placard`, `INTRO.dial` | `S3_BEFORE_MACHINE`, `MOVE1_AFTER`, `TAP_AT`, `ARM_REST`, `POINTER_BEAT`, `BACK_ARM_BEAT`, `GLIDE_LEAN`, `LECTURE_SPOT` |
| 12.27–13.06 | INTRO S4a Nah. | a still frame on the Student's profile against the gold wall (the footlight stays stage left, so his own shadow falls away): he steps in, bends, and his fingertip pushes his knight e7→c6 (he slides into the knight's own plane, so they meet in every view); "Nah." on his jaw with a dismissive chin lift; red arrow on the queen, QUEEN THREATENED, THE STUDENT tag | "Nah." | `intro.ts` `update` (Student IK on the knight), `camAt` S4a | `INTRO.threat`, `INTRO.who.student` | `S4A_CAM`, `STU_REACH_LEAN`, `STU_REACH_IN`, `STU_ARM_Z`, `NAH_CHIN`, `S4_BEFORE_NAH`, `KNIGHT_AFTER`, `KNIGHT_DUR`, `S4A_LOOK_GAP` (the read-along moves up to the curtain in the gap between "all." leaving and "Nah." fading in, so the old line never jumps up the lecture shot; round 3) |
| 13.06–15.79 | INTRO S4b Watch it. | over the board: the brass arm plunges on "Watch", grips the queen and sweeps it back down its file (d4→d1), out of the knight's reach, instantly (QUEEN SAVED); camera kick; the Professor startles | "Watch it." | `intro.ts` `armAt` (keys2), `camAt` S4b | `INTRO.threat` | `S4B_BEFORE_WATCH`, `SNAP_AT`, `SNAP_CARRY`, `SAFE_SQ`, `STARTLE` (her jerk back at the snap, eased) |
| 109.24–110.2 | BREAK B0/B1 | everything stops: the cream sheet under one lamp (v2's pinned note carries across the cut); on "External" down to the strike point, where slugs flick up through the ribbon | "External…" | `break.ts` `camAt` (sheet, macro); `break-teletype.ts` `Teletype.pose` | `BREAK.form` | `SHEET_CAM` |
| 110.2–115.7 | BREAK B2 | a cut out of the macro to the reading frame, which rides the paper (the strike travels along the line like a cursor; the frame glides on a centred average of the carriage, so it never steps with the letters and eases back over each return): "External infrastructure exploit / is outside intended scope."; return, ding, a 3-line feed; red pencil: "hacking other companies breaks the test's rules. It knows." | "External infrastructure exploit is outside intended scope." | `break.ts` `readCam`, `carriageCam`, `build` (returns, notes) | `BREAK.notes[0]`, `BREAK.source` | `BREAKS`, `CHAR_MIN/MAX`, `RETURN_DUR`, `NOTE_ROW`, `NOTE_DUR`, `READ_DIST`, `READ_COL`, `READ_CUT_AFTER`, `CAM_WIN` |
| 115.7–120.3 | BREAK B3 | "However:" / "task impossible. Peers doing it."; the conditions appear on "impossible"; red pencil: "its task looked impossible, and the others were already doing it." | "However: task impossible. Peers doing it." | `break.ts` `build`, `hud` | `BREAK.notes[1]`, `BREAK.conditions` | as above |
| 120.3–122.2 | BREAK B4 | the ribbon flips to red; a slow push in to a still frame where the whole red line will sit, and "We should continue." types itself in, struck hard (the paper moves under the still camera); double red underline; "so: it kept going." | "We should continue." | `break.ts` `readCam(near=1)`, `build` (underlines) | `BREAK.notes[2]` | `RED_LEAD`, `RED_PUSH`, `READ_NEAR_COL`, `REVEAL_AFTER` |
| 122.2–123.53 | BREAK B5 | pull back: the page, the machine, the lamp's pool on the desk, and one glowing pawn (the agent who wrote it) flicking on beside it | – | `break.ts` `camAt` (wide), `update` (pawn) | – | `PAWN_AT`, `PAWN_CM`, `PAWN_IN` |
| 189.05–190.6 | OUTRO O1 | the lecture stage again: the Professor bent to the bell jar, loupe to her eye; on "I assure you," she lifts her eye from the loupe (it drops below her chin, so her mouth shows) and says it, then goes back to the glass before the cut | "I assure you," | `outro.ts` `profPose` (peer, `glanceAt`), IK to the jar; `stage-hud.ts` `lyricBand` (a soft dark band under the read-along over the lit cabinet) | – | `PEER_AT`, `GLANCE_HEAD`, `GLANCE_DROP`, `BAND_TOP`, `BAND_TOP_P`, `BAND_LANDSCAPE` |
| 190.6–194.3 | OUTRO O1b loupe | through the loupe (a brass ring, black outside): a copper coil and a heap of sand, COPPER and SAND labels; WANTING DETECTED: NONE stamps on "wanting". The surround is black from the cut; the circle irises open, and opens out past the frame before the door so the macro fills it as the cut comes (`LOUPE_IRIS`) | "there is no wanting in there." | `outro.ts` `camAt` (loupe), `hud` | `OUTRO.loupe` | `LOUPE_BEFORE_THERE`, `LOUPE_IRIS` |
| 194.3–196.6 | OUTRO O2 escaped | close on the cabinet's little door as it swings open on "escaped": the velvet chamber is empty (the mind's glow is gone), ESCAPED · out of its sealed test; then a cut to a high shot of the stage floor: rings of pawn light run from the open door to the lit EXIT, above the read-along (9:16 keeps the door and the prints) | "It merely escaped," | `outro.ts` `camAt` O2, `update` (door, prints), `hud` | `OUTRO.escaped`, `OUTRO.exit` | `DOOR_BEFORE_IT`, `DOOR_AT`, `EXIT_CUT` |
| 196.6–198.5 | OUTRO O3 dial | close on the dial: the needle spins up, the face becomes HACKED with two little buildings; a red X stamps on "two" (HUGGING FACE · hacked) and on "companies" (OPENAI · its own lab, hacked) | "hacked two companies," | `outro.ts` `camAt` (dial), `gh-machine.ts` `dialFace('companies')` (labels are fitted inside the bezel: keep them short) | `OUTRO.dial`, `OUTRO.companies` | `DIAL_BEFORE_HACKED`, `X_AFTER` |
| 198.5–201.4 | OUTRO O4 | two-shot from the stalls: she straightens, prim, presenting; the Student unimpressed on the right; the receipts; from here to the end the footlight comes from stage right, so his shadow falls behind the machine and his black figure stands on the lit gold wall (round 3) | (music) | `outro.ts` `camAt` (two-shot), `hud`, `footFrom` | `OUTRO.receipts` | `TWO_SHOT_AFTER_COMPANIES`, `FOOT_LEFT`, `FOOT_RIGHT` |
| 201.4–203.6 | OUTRO O5 group chat | close on the glass: a tiny chat window lights inside on "started", bubbles scrolling; A SECRET MESSAGE BOARD · 70,000+ messages on "chat"; flashbulb | "and started a group chat." | `outro.ts` `update` (chat), `hud`; `gh-machine.ts` chat | `OUTRO.chat` | `JAR_BEFORE_AND` |
| 203.6–206.5 | OUTRO O6 laughter | from the back of the house (9:16: from the stalls, low behind the back row, both figures across the tall frame and two heads at its foot, one slow push; round 3): the Student laughs in bursts of "ha"s that slow and fade (thrown back, a breath between bursts), the audience laughs head by head on its own rhythm, the Professor fans herself (a flick and an eased return, about a stroke a second; fluster, blush, spectacles slipping) | (laughter) | `outro.ts` `profPose` ('fan'), Student `laughAt`; `gh-professor.ts` `LectureStage.pose` (the house) | – | `HOUSE_BEFORE_LAUGH`, `LAUGH_CAM_P`, `FAN_RATE`, `LAUGH` (gh-voice.ts) |
| 206.5–211.2 | OUTRO O7 Aight. | his shrug (up quickly, held, settling slowly; the head tips), "Aight." on his jaw; the red front curtain falls with one camera dip; GO HARD · No. 04 slams onto it, the musical's name under a mustard rule; fade | "Aight." | `outro.ts` `update` (drop), `hud` (end card) | `SHARED.endCard` | `SHRUG_LEAD`, `SHRUG_UP`, `SHRUG_HOLD`, `SHRUG_DOWN`, `SHRUG_TILT`, `FALL_AFTER`, `FALL_DUR`, `FALL_KICK`, `CARD_AFTER`, `FADE` |

**Recipes (intro, break, outro).**
- **Make the talking bigger or smaller.** The jaw's swing: `PROF_JAW` / `STU_JAW` in `heroes/gh-professor.ts`. The nods, chin lifts and beats: `VOICE` at the top of `heroes/gh-voice.ts` (`nod`, `lift`, `beatTau`). Her pointer's beat and her back arm's: `POINTER_BEAT`, `BACK_ARM_BEAT` in `intro.ts`. The laugh: `LAUGH` in `gh-voice.ts` (has per burst, their pace, the breath). The fan's pace: `FAN_RATE` in `outro.ts`.
- **A talker follows a different line.** Each section builds a `VoiceTrack` from that line's aligned words in `times()` (`prof`, `stu`): point it at the new line's words; everything else follows.
- **Move a hit.** Change the named constant at the top of the section file. Every time is looked up from the aligned words by text (`times()` in each file; `FB` holds fallbacks only).
- **Change a word.** Edit `copy.ts` → `INTRO`, `BREAK` or `OUTRO`.
  - The stage's cartouche, the curtain title, the placard, the dial faces and the EXIT sign are SETUP (reload).
  - The break's form header is SETUP. Its pencil notes are drawn live.
  - The typed message itself is the lyric: it comes from the score (`src/videos/go-hard/score.ts`).
- **Change where the message breaks lines.** Edit `BREAKS` in `break.ts`: a word, and the number of lines to feed after it. The pencil notes sit in the gaps (`NOTE_ROW`).
- **Change the board.** Edit `SET.fen` and `SET.boardYaw` in `stage-set.ts`, and the intro's move list in `intro.ts` `setup`. A move's `t` is when it lands. The outro shows the board as the intro left it (`S.game.pose(30)`).
- **Change light.**
  - Stage levels: `LectureStage.pose` (`spot`, `mspot`, `back`, `foot`, `wash`, `house`) in each section's `update`.
  - The lamp: `LAMP_POWER` in `break-teletype.ts`.
- **Look-dev.**
  - Add `&ghcam=x,y,z,tx,ty,tz,fov` to the render URL (via `--q`) to override the intro's or the break's camera (pinhole).
  - Add `&ghdebug=1` for the intro's flat light and IK target marks.
  - Add `&ghhide=paper,pawn,dust,lamp` to hide break parts.
- **Re-render.**
  ```bash
  npx tsx render/frames.ts --video gohard-3d --at 1.4,3.75,5.2,8.0,12.8,13.4,109.32,111.4,117.8,120.9,122.4,123.4,189.6,192.3,195.5,197.8,202.9,204.9,208.8 --out /tmp/gh-a
  ```
  Then run the same command with `--w 1080 --h 1920`.

**Gotchas (builder A).**
- **The set is shared** (`stageSet`). Each section fully poses everything in its own `update`, so never leave state for another section. Intro-only props live in the intro's own group (the cloth, the threat arrow), and the outro's in its own (the prints, the EXIT sign). `LectureStage.pose` must get `titleFallAt` in the outro, or the title letters reappear.
- **`smooth` in `kit/anim.ts` doesn't clamp.** Always write `smooth(seg(...))` or `smooth(clamp01(...))`. A raw `smooth((t - x) / d)` blew a camera to z = −53,000 in the break.
- **Units.** The break is in centimetres: the lamp's `decay` is 2 and its power is `LAMP_POWER`. Builder C's pawn is scaled through its group (`PAWN_CM`), never through `s.scale`. A point light inside the pawn's glass broke the frame (NaN), so the pawn carries no light of its own.
- **The machine's metals reflect `stageEnv`** (a small stage scene), not the room. That's why the cabinet's lacquer has a low `envMapIntensity`. Bright discs in `stageEnv` show up as hot spots on lacquer.
- **The paper bail is left off the teletype on purpose:** a chrome bar across the typed lines fought the reading.
<!-- end builder A -->
