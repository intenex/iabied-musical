# Edit map · No. 17 "Ladder in the Dark" (video id `ladder-3d`)

Storyboard: `docs/storyboard-17.md` · brief: `docs/book/17-ladder-in-the-dark.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/ld-*.ts` · live progress: `docs/progress/17-ladder-in-the-dark.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–31.57 | intro (the rooftops at night; the companies' signs strike; the premise; rung 1 pays $10B) | A | `sections/intro.ts` |
| 31.57–56.52 | hook1 (one company's ladder: rungs 2–4, the cloud, "(boom)" to black, the `??`s) | B | `sections/hook1.ts` |
| 56.52–68.66 | v1 (the forest of ladders; hands on the rungs; one step's the last) | A | `sections/v1.ts` |
| 68.66–87.89 | boss (the 80% boss; BETTER ME THAN HIM; the badge flips to 1 IN 5) | C | `sections/boss.ts` |
| 87.89–112.83 | hook2 (the race: eight ladders in lockstep, past rung 4 to rung 6) | B | `sections/hook2.ts` |
| 112.83–124.80 | v2 (the world leaders; THEY WILL!; the Nixie calculator can't do the sum) | C | `sections/v2.ts` |
| 124.80–137.22 | loop (a rung pays; right back here; one more rung ×4) | D | `sections/loop.ts` |
| 137.22–153.18 | bridge (one world lab: every nation on one ladder; UNDER NEW MANAGEMENT; NOW HIRING; the flags spin, the dark doesn't change) | D | `sections/bridge.ts` |
| 153.18–178.27 | hook3 (the world ladder: the payoff; rung 7, more than the world earns) | E | `sections/hook3.ts` |
| 178.27–207.21 | outro (EASY CALL / HARD CALL; "Climb down.": the first look down, the people; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`: the slate, the companies' signs (generic, fictional), THE RUNG PLATES (seven rungs with exact payouts; rungs 5–7 marked as our arithmetic; Payout, Top rung?, `??`, SMARTER AI, `$`, EVERY RUNG PAYS ×5, the extrapolation plate, MORE THAN THE WHOLE WORLD EARNS IN A YEAR), the enamel DANGER plate, the boss (the bubble, the badge's two faces, the attributed "1 IN 5" and its caption), the leaders (NATIONAL SECURITY, THEY WILL!), the Nixie calculator and the digits it can't hold, the loop's Rich!, the world lab (its ring, the race plate, UNDER NEW MANAGEMENT, NOW HIRING), the verdict signs, the checked facts and the end card.

## Lyric looks (director)
`look.ts` › `CLIMB`: the narrator spoken in sign-painter caps on the kit's cream porcelain enamel plate (`display` on `enamel`: the intro and the outro), the narrator rapping in white neon tube (`tube` on `neon`), the gang chant in gold neon tube (`tube` on `neonGold`); the grounds' constants are the kit's (`kit/lyrics.ts` › TUBE, BACKER, PLATE). `ENAMEL_WIDTH_P` (0.77) caps the enamel plate's text width in 9:16 (a fraction of the frame; the kit's default is 0.86), so the plate (the text + 2 × the kit's 56 px pad) stands at least 64 px in from each edge (sweep 7, critic-k #6: two-row plates ran to ~20 px from both edges); the intro's and the outro's `lyrics()` use it through `spokenLook(portrait)`. **A long spoken line too cramped in 9:16:** raise it toward 0.778 (the 64 px limit) or let it wrap to three rows; 16:9 keeps the kit's default.

## The calm camera (the polish pass, 2026-10-23)
Every move in the film is ONE slow, eased, motivated move, or a still frame (the user's rule: never jerky, never fidgety). The helpers are in `sections/cam.ts`: `ease(t, t0, t1)` (minimum-jerk: no corner at a start or a stop; use it instead of `smooth`/`easeInOutCubic` for camera moves), `glideV3` (keyed holds), `steady` (a time filter for a camera that follows something discrete). Rules the pass found:
- **Never key a camera on a neon figure's slot** (`fig.slot('chest')`): a pose is a switch of tubes, so the slot jumps a few cm on every switch and the camera pops with it. Key on the ladder (`ladder.rungFrame(i).pos`) instead (boss `CAM_X_OFF`).
- **Never climb a camera a step per word** (a sum of `smooth()` steps): one `ease()` over the whole phrase (`X5_RISE`, `RACE_RISE`, hook 3 `PAST_RISE`).
- **Ease a tilt's pitch, not its aim point's height**: a linear aim bunches the turn where the aim passes lens height (`pitchY` in hook 1/3, intro S3, v1 F5).
- **A whip across a long lens is a cut**: the bridge's bays cut on "Nobody"; hook 3's 9:16 payoff cuts on "which"; the coda cuts down the facade on the beat.
- `levelShot` (ld-night) eases a target onto lens height over `LEVEL_SOFT` (no corner when a move crosses level).
- **A stomp's camera kick is `dip(kickAt(t, t0, tau), amp)`** (`sections/cam.ts`): one small downward dip that rises from rest over `KICK_RISE` (0.15 s) and settles (round 3, cam-b: it was `softHit`, whose two-frame attack at 30 fps jumped in one frame). Never the kit's `shake()` (a noisy wobble) or a bare `hit()` (a one-frame jump). The amplitudes are each section's `KICK`.
- **Hold the lens still when a neon figure switches pose** (round 3): a step is a one-frame switch of tubes, so under a moving camera (a crane at 40 px a frame) it reads as the whole frame jumping a rung (v2 W1 at 113.63). Time the move to rest at the switch, or make the shot one slow push that holds the figure before and after (`W1_CALM`).
- **Measure it:** `npx tsx tools/mvqa/campath.mts --video ladder-3d --base http://127.0.0.1:<port> [--w 216 --h 384] > cam.jsonl` then `python3 tools/mvqa/camana.py cam.jsonl` (per-shot screen px per frame, kinks, one-frame pops, whips; `--speed t0 t1` for a chart). After the pass: no whips, no pops; the biggest move is the tilt down at "Climb down." (≈77 px/frame at its peak, smooth).

## A · INTRO + V1 (builder A)

Files: `sections/intro.ts`, `sections/v1.ts`, `sections/a-time.ts` (every intro and v1 word by text: `introTimes(ctx)`, `v1Times(ctx)`, plus `beatAfter` / `downbeat` from the take's beat map), the shared heroes `src/cinema/heroes/ld-neon.ts` (THE NEON KIT) and `src/cinema/heroes/ld-night.ts` (THE NIGHT). Words: `copy.ts` › `A_INTRO`, `A_V1` (all from SHARED: the companies, the transformer's stencil, the DANGER plate and its rider). Uses B's `Ladder`, C's `Figure`, D's `CompanySign`, `EnamelPlate`, `RegisterSign`.

### Shared hero: THE NEON KIT (`src/cinema/heroes/ld-neon.ts`)
Full API in the file header (stable; it only grows).
- `new NeonSign()`: `tube(points | Curve, { gas, radius, closed, bend, paint, frame, mount, standoffs, electrodes, seed, gain, haloW })`, `tube2(frame, [[x, y]…], o)`, `text(str, { id, frame, box: {w, h}, style: 'block' | 'script', align, valign, maxCap, minCap, padding, tracking, lineHeight, maxLines, …tube opts })` (fitted to the box; overflows reported to qa-fit), `backer`, `raceway`, `wire`, `light(ids, { p0, p1, color, power })`, `build()`; per sub-frame `set(ids, level, warm?)`, `strikeAt(ids, t0, t, seed?)`, `electrodes(ids, glow)`, `update(cin, { master })`.
- The tube: glass with a near-white core and a saturated halo (a soft shell swept along it); clear neon (red), argon (blue, warms up over ~1.6 s), phosphor (gold, white; milky when off); legs back through the backer with electrode sleeves and clear standoffs; block letters bend each disconnected stroke as its own unit; script words are one tube with blacked-out jumpers between non-joining letters.
- Behaviours (pure, key on `sub.frameT`): `strike`, `unstrike`, `flicker`, `sputter` (the `??`), `chase`, `steps`, `dead`, `warm`.
- The light: `NIGHT.hook(ctx.group)` once per section; `NIGHT.gain` (4) calibrates the light neon throws on surfaces (lamps unscaled); `LD_U`/`LD_GLSL` (`ldShade`, `ldEnv`, `ldAtmos`, `ldTrans`) for any shader; `ldSurface({ color, rough, f0, wet, metal, env, emissive, vertexColors, side, grit, map })`.
- `Transformer.create({ label: SHARED.danger.voltage })` with a red pilot lamp (`update({ pilot, master })`).
- **Electrode sleeves** (`ELECTRODE`): each tube leg's sleeve on the backer's face is at most `frac` of the tube's standoff long, so it never stands in front of the glass (at 7 cm on a 3 cm standoff it cut dark bands across letters seen at an angle: "SMARIER", "lop rung?").
- **A lamp that must always light its plate** (`NightLight.pin`, `WorkLamp.pin`): the night keeps the 24 strongest lights for the camera; a work lamp near that cut-off fell in and out of the set frame to frame as the neon around it changed (a strobe). Set `plate.lamp.pin = true` for a plate a shot is about (bridge `PIN_PLATE_LAMPS`, sweep 7).
- **Sheet steel and the lid's reflection (sweep 7, #26-#29):** `ldSurface({ sheet })` gives a box-built can painted sheet steel (`SHEET`: lapped seams every `panel` m, rivet rows `rivet` m apart, rain runs `runs`, mottled paint `mottle`); the ladders' rung-plate cans use it (ld-ladder, one `seed` per column). `LD_U.ldEnvLift` scales what wet and glossy surfaces reflect of the sky (`ldEnv`) without changing the sky's own shading; ld-night sets it from `cloudLit` (`1 + (cloudLit − 1) × 3`), so under a lit lid (intro S3/S6, v1 F1, hook 2 R8, the bridge's slide, 9:16 W2, boss S1's wide) the unlit tube glass, the cans' seams and the rails catch the lid, and at `cloudLit` 1 nothing changes. The unlit bulbs carry a small Fresnel picture of the lid (ld-ladder `BULB_GLINT`). **Dark cans too dark under a lit lid:** raise the factor 3 in ld-night's `ldEnvLift`; **the dark glass lettering too legible:** lower it, or `BULB_GLINT`.
- **The lid's light on surfaces (sweep 7, critic-k #1-#3):** `LD_U.ldLidC` adds a lit lid's diffuse light in `ldShade` (full on a face that looks up, half on an upright one, none looking down), so unlit white enamel, the transformer's paint and the roof read under a glowing overcast instead of as black slabs. ld-night sets it from `night.update({ lidLight })` (0..1 of a full overcast, × the lid's own colour, so it follows `cloudLit` and `glow`); 0 everywhere but the shots that ask for it (intro `LID_LIGHT`, v1 `LID_LIGHT`). Near-black paint stays dark paint (the PAYOUT can is `#1C1215`): it lifts enamel and mid-tone paint, not the cans. **Enamel too pale before its lamp clicks:** lower that shot's `LID_LIGHT`; **the whole frame too lifted:** lower it or the shot's `LID`.
- **Tune the look of every sign at once here:** the tube's emission (`TUBE_FRAG`: the column and core gains), the halo (`HALO_*`, `uHaloGain` 0.55, shell radius 7 × tube radius), the light on surfaces (`NIGHT.gain`), the haze glow (`LD_U.ldScatter`).

### Shared hero: THE NIGHT (`src/cinema/heroes/ld-night.ts`)
- `await Night.create(cin, { layout: 'row' | 'forest' | 'centre' | 'rooftop', seed, roof, reflect, rain, city, towers, carve, towerBuilding, near })`; `night.update(cin, sub.t, { frameT, cloudBase (world y), blackout, windows, rain, haze, glow, lamps, wet, city })` after `cin.shot()`.
- Towers: `night.towers[i]` / `night.tower(i)` with `ladderFrame` (B's ladder: origin the foot platform, +Y up, face +Z), `footFrame` (D's company sign), `dangerFrame` (ladder-local x −2.4, y 12.0: the enamel DANGER plate above the rung plates). `makeTower()` for sections that place towers themselves.
- Layout constants: `SET` (the set roof, y 0, x ±34, z −14…18, a real mirror), `ROW` (eight towers 16 m apart at x −56…+56; 2–5 on the set roof at z −6), `CENTRE` (the world tower at (0, 3, −40) across a 13 m street), `STREET` (−36), `TOWER` (sizes).
- Rain: lit streaks (one per shutter, keyed on the frame's time) and drops right by the lens that bokeh into soft discs of the signs' colours (`update({ rain, lensDrops })`). Named framings: `view('rooftop'|'row'|'forest'|'foot'|'danger'|'macroRung', portrait, i, rung)`.
- The lid's light on surfaces: `update({ lidLight })` (0 = none, the default; see THE NEON KIT › the lid's light).
- The cloud's own light: `update({ cloudLit })` (1 = the night's default; above 1 it lifts the lid and the fog a tower's top vanishes into, warming toward sodium): v1 F1 `LID`, hook 2 R8 `TOPS.lid`, the bridge's slide `SLIDE_CAM.lid`, v2 W2 9:16 `W2_P.lid`. Keep it 1 in the "In the dark" frames and the blackouts. `Night.create({ blocks })` adds roofs for towers a section moves itself (the bridge's `TERRACE`).
- The skyline: `update({ skyline })` (0..1, ld-night `SKY`; 1 in every intro shot, `SKYLINE` in intro.ts; in v1's F1 forest wide only, `SKYLINE` in v1.ts; in every boss shot, `SKYLINE` in boss.ts, so the city never changes across his cuts): the far blocks fade up into a thinner cloud (`SKY.cloud` of its density) with their lit windows glowing through it (`SKY.glow`; `SKY.bright` ramps in over `SKY.brightFrom` m, so a near lit window keeps the night's default and doesn't burn white), the windows lit in irregular rows (`SKY.run`, `SKY.one`; office runs cool fluorescent), and the filler blocks' roofs get their furniture (`skylineProps`: coping, stair bulkheads, water tanks on stands, plant boxes, antenna masts) with red obstruction lights breathing slowly (`SKY.beat` s, `SKY.beacon`). Sweep 7 #23: without it, the far blocks the intro's low lens sees over the next roofs are the parts of them standing in the low cloud, flat grey boxes. At 0 (every other section) the night is exactly as before. **More lit windows:** `SKY.run` (runs), `SKY.one` (single windows); **brighter:** `SKY.bright`; **less cloud on the far blocks:** lower `SKY.cloud`.
- `levelShot(cin, pos, target, o)` = THE CAMERA RULE (a target below the lens is raised to level; only E passes `allowDown`). `windowRnd()` is the JS twin of the windows' GLSL hash.

### INTRO (0–31.57): the row at night; AI CORP.'s ladder (tower 3)
| shot | frame time | what | constants (intro.ts) |
|---|---|---|---|
| S1 roof | 0 → stomp + `OPEN_HOLD` (≈7.5) | a low lens at tower 3's foot: the electrician's caged work lamp on its conduit post beside the transformer (on the house circuit, so it burns before the breaker) rakes the sign can's unlit glass letters (AI CORP. reads before it strikes), the transformer's red pilot (`A_INTRO.transformer`), AI CORP.'s electrodes warming orange, the lattice against a dim lit lid; the sign strikes in front of the lens on the stomp (sweep 7: it opened on 7.5 s of near-black silhouettes) | `OPEN` (from/to; `pfrom`/`pto`/`plook` for 9:16: ≈9 → 7.7 m out so the whole 4.3 m sign is in the narrow frame, it read "ORP" from 4 m), `PILOT_ON`, `WARM`, `TRANSFORMER_AT`, `OPEN_HOLD`, `WORK_LAMP` (`at` the bulb, tower-local; `scale`; `power`; lit and pinned through the intro), `LID.s1`, `LID_LIGHT.s1` · `SKYLINE` (the skyline behind: lit windows in rows, water tanks and masts with slow red lights, fading up into the cloud; sweep 7 #23: flat grey boxes) |
| S2 wide | → "Picture" − `GLIDE_LEAD` | low over the wet set roof, the row receding left from tower 4 (AI & SONS) past AI CORP. and AI LAB: every company sign strikes in a cascade out from tower 3, each reflected in the puddles | `WIDE` (exposure too), `CASCADE`, `GLOW.s2`, `LID.s2`/`LID_LIGHT.s2` (= S1's, so the lid doesn't change on the cut) |
| S3 glide | → "Every" (13.78) | level glide to AI CORP. (fills the frame on "company"); one slow tilt UP the ladder from "ladder" to the cut, the lens backing off and rising a little | `GLIDE`, `GLIDE_CALM`, `EMBERS` (from the breaker on the stomp the hero ladder's dark rungs warm to embers through S2-S4, so the tilt climbs a faint ladder of paired embers; sweep 7), `LID.s3` (the cloud lid lit from below for this shot: the unlit ladder climbs black into a dim glowing ceiling, its top lost in it; sweep 7: dark steel on near-black) |
| S4 rungs | → "And" (21.16) | rungs 1–4 strike on the beats from "Every"; SMARTER AI tags on "smarter"; slide left to the PAYOUT column, the `$` crests on "more" | `RUNGS`, `RUNGS_CALM`, `TAG_STEP`, `DOLLAR_STEP` |
| S5 danger | → "First" (26.64) | a short slow crane up onto the dark DANGER plate (it starts near, rises `CRANE_CALM.rise`), looking up at it all the way: its lamp clicks on "blows", the rider plate on the second "and" | `CRANE`, `CRANE_CALM`, `PLATE`, `RIDER_LAG`, `S5_STANDBY`, `A_INTRO.danger`, `LID.s5`/`LID_LIGHT.s5` (sweep 7, #27: before "blows" the white enamel read as two black boxes; under the lit lid it's pale enamel with DANGER faintly legible, and the lamp's click is still the reveal) |
| S6 rung 1 | → 31.57 | rung 1 strikes on "rung:", PAYOUT $10,000,000,000 on "ten", TOP RUNG? on "billion", the `$` on "dollars."; the climber lights on "dollars." and steps on at the drum fill. 9:16 opens on rung 1 AND the whole PAYOUT plate (high enough that AI CORP.'s sign stays under the frame), then ONE eased move (pan, crane and push) from "billion" to the drum fill onto rung 1 and TOP RUNG? (sweep 2026-10-30 #17: it opened on the dark plate alone, 1.6 s of near-black with rung 1 striking off the right edge, and panned away as the number lit) | `S6` (16:9; 9:16's landing `pxTop`, `pdist`, `py`), `S6_P` (9:16's opening x, y, d and `after`: the move's start past "billion") · `S6_STANDBY` (S5's embers stay on the dark rungs) and `LID.s6`, `GLOW.s6` (the lid lit behind the ladder: sweep 7, the 0.4 s before rung 1 struck were near-black), `LID_LIGHT.s6` |
The breaker's flash on the stomp is `STOMP_FLASH` (a breath: 0.12 read as a grey glitch). Cloud base per shot `CLOUD`, the city's glow `GLOW`. The premise's rungs (S4) go dark at "blows" (out of frame) so rung 1 re-strikes in S6; hook 1 inherits rung 1, PAYOUT 1, TOP RUNG? 1, tag 1 and `$` 1 lit.

### V1 (56.52–68.66): the forest of ladders
| shot | frame time | what | constants (v1.ts) |
|---|---|---|---|
| F1 forest | → "see" − `LOOK_LEAD` | the skyline from above the set roof's parapet: `FOREST_N` labs, each climber stepping on its own beat loop; 16:9 at fov 34 so the forest stacks up in depth, the cloud lid low enough (`CLOUD.f1` 22) to swallow the towers' tops (sweep 7: fov 50, a thin band under black); the lid lit from below by the whole city, sodium-warm with its billows, so it reads as a glowing ceiling every lab climbs into (`LID.f1`, ld-night `cloudLit`; sweep 7: near-black at the night's default) | `SKY`, `CLOUD.f1`, `GLOW.f1`, `LID`, `FOREST_N`, `PLATED`, `STEP_P`, `SKYLINE` (the blocks behind the forest: lit rows, tanks, masts, fading up into the lid; sweep 7: flat grey boxes), `LID_LIGHT.f1` |
| F2 look | → "Hands" | the nearest lab's climber looks left on "see", right after it | `LOOKSHOT`, `LOOK_R`, `NEAR` |
| F3 hand | → "money" − `REG_LEAD` | the climber's raised arm, head and fist: the hand closes on the rung on "Hands" and the rung strikes (framed wide enough to read as a hand) | `MACRO`, `MACRO_FRAME` |
| F3b ring | → "Each" | D's RegisterSign on the tower: rings on "ring" (the `$` swells over-bright once and settles: never a strobe) | `REGSHOT`, `REGISTER`; `REGISTER_RING` (heroes/ld-signs.ts) |
| F4 step | → "One" | the step onto rung 4 on "step", SMARTER AI on "smarter", ×5 on "five", PAYOUT 4 on "pay" | `STEPSHOT` |
| F5 up | → 68.66 | from beside the TOP RUNG? column looking up it, one slow tilt from "last": on "Which" each `??` above strikes in turn and recedes into the cloud, the lid lit so the column climbs into a glowing ceiling (sweep 7, critic-k #3: mostly black, no cloud to see) | `UP`, `UP_CALM`, `F5_SHUTTER`, `QSTEP`, `LID.f5`, `LID_LIGHT.f5`, `CLOUD.f5` (the cloud's base over the near roof for this shot) |

### Recipes
- **A hit lands early or late:** the named leads at the top of `intro.ts` / `v1.ts`; words are found by text in `a-time.ts`.
- **Change the transformer's stencil, the DANGER plate or a company name:** `copy.ts` › SHARED (director); `A_INTRO` / `A_V1` say which shot uses which. Built at load (reload).
- **Every neon sign too bright/dim, halos too big:** ld-neon (see above); per section, `cin.grade.exposure`.
- **The opening (S1) too dark or too bright:** the work lamp's `WORK_LAMP.power` (its bulb and the glints on AI CORP.'s glass), then `LID.s1`/`LID_LIGHT.s1` (the lid and its light on the roof and the tower; keep S2's the same so the cut doesn't change the sky). **Move the lamp:** `WORK_LAMP.at` (tower-local; the post follows it).
- **An unlit plate reads too black or too pale before its lamp:** that shot's `LID_LIGHT` (intro, v1); 0 = the night as before.
- **A plate's lamp seems to do nothing (its plate lit only by the neon around it):** the night keeps the 24 strongest lights; pin it (`plate.lamp.pin = true`: v2 `PLATE_LAMP.pin`, bridge `PIN_PLATE_LAMPS`, intro `WORK_LAMP`).
- **QA:** `npx tsx render/qa-fit.ts --video ladder-3d --from 31.5 --to 56.6` and `--from 87.8 --to 112.9` (both aspects); `npx tsx render/qa-contact.ts --video ladder-3d --from 31.5 --to 44.7` and `--from 87.9 --to 100.8` (the climbs; hook 1 logs `hook1/climber`, hook 2 the hero tower's `hook2/climber`). Run them from a snapshot build (`--base`).
- **Re-render:** `npx tsx render/frames.ts --video ladder-3d --at 2,5,7.6,9.5,10.9,12,14.2,16,18.9,22.5,24.5,26,28.8,30,31.2 --out /tmp/a --sheet` and with `--w 1080 --h 1920`; v1: `--at 56.8,58.4,60.2,61.9,63.4,64.3,65.8,67.3,68.4`.

## B · HOOK1 + HOOK2 (builder B)

Files: `sections/hook1.ts`, `sections/hook2.ts`, `sections/b-hook.ts` (the hook's choreography from word times: which rung, plate and arrow lights when, the blackout and the kept `??`), `sections/b-time.ts` (every hook word by text: `hookTimes(ctx, 'hook1'|'hook2'|'hook3')`), the shared hero `src/cinema/heroes/ld-ladder.ts`. Words: `copy.ts` › SHARED.rungs / SHARED.plates (the plates' words), `LADDER_COPY` (the ×5 label), SHARED.companies (the climbers' chest plates: tower i wears companies[i]).

### Shared hero: THE LADDER (`src/cinema/heroes/ld-ladder.ts`)
Full API in the file header (stable; it only grows).
- `new Ladder({ env, rungs?: 14, plates?: 10, cage?, lights?, tags?, dollars?, x5?, seed?, payouts?, world?, width?, wrapAt?, wrapFrom? })`; add `ladder.group` to A's `tower.ladderFrame` (origin = the foot platform's centre, +Y up, the climbing face toward +Z).
- Scale: rung i at y = 1.0·i (rung 1 = $10B); rails 1.4 m apart; PAYOUT plates on the LEFT (x −1.4 out to ≈ −5…−7, growing with the number), TOP RUNG? on the RIGHT (x 1.4…3.3), 0.84 m tall; ×5 arrows in the gap at x ≈ −1.05; SMARTER AI tags 0.33 m under each rung; the `$` crest top-right on each PAYOUT (rung i has i); cage hoops from y 2.75, out to z ≈ 1.07.
- Per sub-frame: `ladder.update(cin, sub.t, { frameT, rungs, payout, top, tags?, dollars?, x5?, boom?, keep?, keepGain?, gain?, chaseRate?, lightGain? })`; each list is a count (lit since forever) or strike times by rung (index 0 = rung 1).
- `boom(t, tBoom, tBack, seed?)` = the blackout envelope (1 → 0 on one frame → re-strikes). **The return (round 3):** pass `back: { tBoom, tBack, seed }` in the LadderState and each RUNG (its tube and plates) comes back on its own stutter, `BACK.step` s per rung up the ladder; give every other sign its own `boomBack(t, tBoom, tBack, seed, delay)` (the climbers, the enamel plate, hook 3's flags, ring and crew) and the night `blackout: 1 − boomAmbient(t, tBoom, tBack)` (one smooth `BACK.ambient` s ramp). With one envelope for every light the stutter took the whole frame back to black twice (hook 1 54.53, hook 2 110.6, hook 3 176.0: it read as dropped frames). Tune `BACK` (ld-ladder) for all three hooks at once.
- Frames (world): `rungFrame(i, x?)`, `plateFrame(i, 'payout'|'top')`, `payoutSpan(i)`, `flagFrame(i, side, k?)`, `ringFrame()`, `local(x, y, z)`, `topLit(state, t)`, `contactBoxes(from, to)` (rungs and rails as boxes for `kit/contact.ts`).
- Extras per sub-frame: `standby` (0..1: the dark rungs' electrodes glow dull orange, the ladder going on up into the cloud), `keep` (a rung, a list or 'all': those `??`s sputter through the blackout) with `keepGain`.
- Shots: `framings.climb|plates|dark(ladder, i, portrait, u)`; `darkShot(ladder, i, portrait, tIn, tOut, darks, t, ft)` = THE "IN THE DARK" FRAME by construction (hook 1 on rung 5; D's loop on rung 6) with `DARK_CLOUD` (the cloud's notches above rung i).
- THE WORLD LADDER (D's bridge, E's hook 3): `{ world: true, width: 7.5 }`: mid-rails every 2.5 m, one tube per bay, no cage; from rung `wrapFrom` (5) each PAYOUT number wraps round its plate's outer corner (the last three groups on the front, the first digits on a side panel).

### HOOK 1 (31.57–56.52): one company's ladder (tower 3, AI CORP.), rungs 2–4
| shot | frame time | what | constants (hook1.ts) |
|---|---|---|---|
| S1a echo | 31.57 → "fifty" − `FIFTY_LEAD` (33.43) | rung 2 strikes on "Climb", the climber steps up; tower 4 in the right background strikes its rung on "(climb)" (the echo); a slow crane, a kick on each stomp | `camera('echo')`, `KICK`, `KICK_TAU`, `HERO_TOWER`, `ECHO_TOWER` |
| S1b step | → 2nd "Climb" (34.84) | close on the ladder and PAYOUT 2: $50,000,000,000 on "fifty" | `camera('step')`, `FIFTY_LEAD` |
| S2 list | → 3rd "Climb" (37.95) | along the PAYOUT column from its outer end; $250,000,000,000 on "two-fifty" | `camera('list')` |
| S3 trillion | → 4th "Climb" (41.07) | front-on PAYOUT 4, $1,250,000,000,000 on "trillion", held, then one pull back past the ladder on "and a quarter" | `camera('trillion')`, `TRILLION_PULL` |
| S4 into | → "In" (44.66) | rung 5 strikes (its PAYOUT stays dark: the book stops at rung 4); crane up the dark rungs as a TOP RUNG? `??` sputters on at rungs 6, 7, 8 ("nobody", "knows", "where"), the last at the cloud's edge where the ladder vanishes | `camera('into')`, `INTO_TOPS`, `INTO_CLOUD`, `INTO_EXPOSURE` |
| S5 dark | → "Every" (47.80) | THE "IN THE DARK" FRAME (`darkShot`, rung `DARK_RUNG` = 5); the cloud closes a notch on each "dark" (45.00, 46.56) | `DARK_RUNG`, ld-ladder `framings.dark`, `DARK_CLOUD` |
| S6 x5 | → "And" (50.15) | the ×5 arrows light one per word up the PAYOUT column while the camera rises in ONE slow move across the six words | `camera('x5')`, `X5_RISE`, `X5_LEAD`, `X5_LAND`; arrow times = b-hook `x5` |
| S7 top | → "(boom)" (51.24) | under the climber, tilting up into the black (eased in pitch) | `camera('top')`, `TOP_TILT` |
| S8 black | → "Nobody" (54.34) | black on one frame; the top lit rung's `??` sputters alone from "(boom)"'s end + `KEEP_LAG`; on "Nobody" the lights come back rung by rung (ld-ladder `BACK`), the night in one smooth ramp | `camera('black')`, `BLACK_EXPOSURE`, b-hook `KEEP_LAG`, ld-ladder `BACK` |
| S9 rack | → 56.52 | the lights re-strike; along the TOP RUNG? column, focus racking up it to rung 5 on "top" | `camera('rack')`, `AP.rack` |

### HOOK 2 (87.89–112.83): the race, eight towers in lockstep (A's row 0–7, companies[i])
| shot | frame time | what | constants (hook2.ts) |
|---|---|---|---|
| R1 row | 87.89 → "fifty" − `FIFTY_LEAD` | the row from its front left: eight rungs strike together on "Climb" | `camera('row')` |
| R1b fifty | → 2nd "Climb" (91.03) | close three-quarter on tower 2's $50,000,000,000, the others receding | `camera('fifty')`, `FIFTY_LEAD` |
| R2 pair | → 3rd "Climb" (94.15) | tower 4's PAYOUT 3 big, tower 3's beyond: $250,000,000,000 together | `camera('pair')`, `PAIR` |
| R3 file | → 4th "Climb" (97.26) | the diagonal file from tower 3's $1,250,000,000,000 | `camera('file')` |
| R4 past | → "ends" − `TUNNEL_LEAD` (99.74) | plates 5–6 front-on with the enamel plate (SHARED.plates.extrapolation; lamp on at "nobody"); rung 5 on "Climb", $6,250,000,000,000 on "nobody", rung 6 on "where", $31,250,000,000,000 on "ladder"; 9:16 holds on the enamel and the numbers' leading digits | `camera('past')`, `ENAMEL` (centre, size), `plan()` |
| R5 tunnel | → "In" (100.73) | inside tower 3's cage above the climber, looking up the hoops into the cloud by "ends" | `camera('tunnel')`, `TUNNEL_LEAD`, `TUNNEL_RISE` |
| R6 darkrow | → "Every" (103.90) | from the front right of tower 5, low (rung 4) and looking a little up along the whole row: tower 5's red `??`s, ladder, climber and gold column near at the right, 4, 3, 2… receding into rain and haze to the left; the cloud down a notch on each of the four "dark"s; one slow push along the row (sweep 7: was the row front-on from 62 m, a thin band of small lights under black) | `camera('darkrow')`, `DARKROW` (`l`/`p`: x, y, z, `ang`, `aimY`, `fov`; `push`, `haze`, `glow`), the cloud in `update()` |
| R7 race | → "And" (106.25) | front-on at tower 3's ×5 arrows chasing up between its PAYOUT column and its ladder a word at a time, the camera rising in one slow move | `camera('race')`, `RACE_RISE`, `CHASE(i)` (bulb chase speeds) |
| R8 tops | → "(boom)" (107.32) | low under the row, looking up its tops into the cloud, one slow tilt eased in pitch; the cloud lid lit from below so the lattices and dark rungs stand black against the ceiling they race into (sweep 7: dark steel on black). 9:16: low at tower 3's TOP RUNG? side looking up its red column, the ladder and the climber into the lid (it held the black gap between two towers) | `camera('tops')`, `TOPS` (`lid`, `a0`/`a1`, 9:16 `p`) |
| R9 redline | → "Nobody" (110.48) | black; the eight top `??`s sputter one by one from tower 2 rightward, a receding red line (9:16: close on tower 2's, the first to try) | `camera('redline')`, `REDLINE_STEP`, `KEEP_GAIN`, `BLACK_EXPOSURE` |
| R10 qrow | → 112.83 | the lights back; dolly along the row of TOP RUNG? signs, every one `??` | `camera('qrow')` |

### Recipes
- **A hit lands early or late:** the leads are in `b-hook.ts` (`TOP_LAG`, `TAG_LAG`, `DOLLAR_LAG`, `KEEP_LAG`) and each hook's `plan()` (which word strikes which PAYOUT). Words are found by text in `b-time.ts`, so a re-aligned take moves every hit.
- **Change a plate's words or a payout:** `copy.ts` › SHARED (director) or `LADDER_COPY` (B); the plates are built at load (reload).
- **Move a shot:** each shot is one `case` in `camera()` (ladder-local metres: x right, y up the ladder, z out of its face); the focus subject is `focusPoint()`. The camera rule (never look down) is enforced after.
- **Lyrics placement:** each section's `lyrics()`; the line sits high in the black, mid in the blackout. Each hook's "Nobody knows which one's the top one" arrives where the shot after the blackout keeps it (`NOBODY_ARRIVE` in look.ts, 0.45 s before "Nobody"): it used to arrive centred and jump on its first word as the shot cut (hooks 1-3, mv-sweep-5).
- **QA:** `npx tsx render/qa-fit.ts --video ladder-3d --from 31.5 --to 56.6` and `--from 87.8 --to 112.9` (both aspects); `npx tsx render/qa-contact.ts --video ladder-3d --from 31.5 --to 44.7` and `--from 87.9 --to 100.8` (the climbs; hook 1 logs `hook1/climber`, hook 2 the hero tower's `hook2/climber`). Run them from a snapshot build (`--base`).
- **Re-render:** `npx tsx render/frames.ts --video ladder-3d --at 33.8,45.3,53.0,55.9 --out /tmp/b` and again with `--w 1080 --h 1920`; hook 2: `--at 90.3,95.9,98.6,101.9,107.1,109.8,111.9`.

## C · BOSS + V2 (builder C)

Files: `sections/boss.ts`, `sections/v2.ts`, helpers `sections/c-time.ts` (word times by text), `sections/c-row.ts` (a row tower with B's ladder, a figure and D's company sign; the rung-lighting rule), `sections/c-signs.ts` (stencil neon, arrow signs); the hero `heroes/ld-figures.ts` (+ `heroes/ld-figures-shape.ts`). Words: `copy.ts` › `BOSS`, `V2`, `C_FIGURES`. Shots are picked on `sub.frameT` (`shotAt`), moves run on `sub.t`.

### Shared hero: THE CLIMBERS (`heroes/ld-figures.ts`; full API in its header)
- `new Figure({ role: 'climber'|'boss'|'leader'|'scientist', name?, ladder?, height? (1.8), poses?, seed?, light? (1), plate? })`; `group.add(f.group)`; every sub-frame `f.update(cin, sub.t, { ft: sub.frameT, pose, ladder, rung } | { at: { pos, quat } }, level?, strikeAt?, master?, flicker?, glass? })`.
- Poses (viewer's L/R): `stand`, `stop` (fists on the rails), `climbL`/`climbR` (a fist up on rung i+2, the other on its rail, a knee up), `lookL`/`lookR`, `pointL`/`pointR`, `shrug`, `downL`/`downR`. A pose is a whole set of tubes; changing pose is a switch (no in-betweens).
- `climbAt(ft, stepTimes, { from })` → `{ pose, rung }` (a rung per step, climbL/climbR alternating); `stepDownAt(ft, times, { from })`; `standOn(ladder, rung)`; `f.slot('headTop'|'chest'|'handL'|…)`; `f.spheres()` for qa-contact.
- `new Bubble({ kind: 'thought'|'speech', text, id, w, h, tail, arrow?, gas? })` + `.update(cin, ft, { pos, quat, level, strikeAt, arrowStrike, glass? })`.
- `new Badge({ front: { big, small }, back: { big, small }, id, radius, env })` + `.update(cin, sub.t, { ft, front, back, frontStrike, backStrike, spin: { t0, dur } })` (D's SignMount underneath).
- The figure's look lives in `ld-figures-shape.ts`: `BODY` (proportions, the tube gap), `spec()` (each pose's hands, feet, pelvis), `details()` (tie, lapels, sash, medal, coat, glasses, plate).

### Rules every C shot obeys
- A rung strikes when a climber reaches it: rungs up to feet + 2 (the fists' rung) are lit; a rung's PAYOUT and TOP RUNG? strike when the feet land on it (`c-row.ts` › `rungTimes(hist, 14, 2)` and `rungTimes(hist)`). Ladders carry the book's four plates only (`plates: 4`).
- The camera rule: every shot goes through `levelShot` (A's), targets level or up.
- Contact: every climber on a ladder is checked each frame against its rungs and rails (`c-row.ts` › `checkClimber`; `npx tsx render/qa-contact.ts --video ladder-3d --from 68.7 --to 87.8`, and 112.9–124.7).

### BOSS · 68.66–87.89 (`boss.ts`)
| time (on screen) | shot | what's on screen | copy | constants |
|---|---|---|---|---|
| start–"somebody" 70.18 | S1 (medium) | THE BOSS (tower 3, AI CORP.) climbs to rung 1 on "says", halts on "stop," (fists on the rails); 16:9 has him at the right third and his lit $10,000,000,000 whole at the left, 9:16 is tight on him | `BOSS.towers[3]` | `T_BOSS`, `BOSS_FIRST` |
| "Boss" 68.8–"Better" 71.90 | S1 (pull-back) | 16:9: one 3 s pull from "Boss" back to the three towers (`S1_PULL.lead`, ~25 px a frame at its peak; keyed on his ladder, never his figure: `CAM_X_OFF`); the rivals (towers 2, 4) climb past him to rung 3 on "somebody"/"climbs" and "else"/"higher"; he looks left, then right. 9:16 holds tight on him to "somebody", then CUTS along the row (`pswing`, `paim`): him near at the left, the right rival beyond, easing back `pdrift` m to "Better" (sweep 7: one 2.4 s swing out there peaked at 55 px a frame). The whole section's cloud lid is lit from below, one value (`LID`), so the towers' lattices read against it and the sky never changes across its cuts | `BOSS.towers` | `RIVAL_FIRST`, `RIVAL_TOP`, `T_LEFT`, `T_RIGHT` · 16:9 lands LOW on `S1_WIDE` (1.4 m over the roof, 23 m out, fov 50, looking up: the wet roof mirrors the three signs and the towers rise into the lit lid; sweep 7: from 27 m at chest height the three towers were small lights in a flat row) · `SKYLINE` (boss.ts, every shot: the city behind lit in rows, tanks and masts with slow red lights; sweep 7: grey boxes in the lid) |
| "Better" 71.90–"I'm" 75.26 | S2 | THE BOSS and his bubble big at the left, the right rival on the next tower at the right: BETTER ME THAN HIM strikes over every boss at once (each bubble turned to the camera, `s2Cam`); on "worse" THE BOSS's arrow strikes across the gap toward the rival (who re-strikes) and the rival's points back; on "liar" a red LIAR? tag beside each: each is the other's "worse one" | `BOSS.bubble`, `BOSS.liar` | `BUBBLE`, `ARROW_LEN`, `ARROW_NEAR`, `LIAR`, `s2Cam()` |
| "I'm" 75.26–"So" 77.92 | S3 (close) | the badge on his chest strikes gold on "eighty": 80% / SURE I CAN TAME IT | `BOSS.badgeFront` | `BADGE_R`, `BADGE_OUT`, `BADGE_DROP`, `GRADE.close*` |
| "So"–"Flip" 81.96 | S4 | double time: a pose every half beat, a rung on "duty", "get", "first" (1 → 4), each risen into over `CLIMB_GLIDE` (0.3 s, landing on the word; round 3: it jumped a whole rung in one frame), plates striking under him; each pose switch crosses over `POSE_EASE` (0.1 s: the frame he leaves fades as the next strikes, two in-between frames; round 3, cam-b: it snapped in one frame every half beat; `fade` in heroes/ld-figures.ts); the camera cranes with him in one smooth move (keyed on his ladder: no pop on each pose) | — | `HALF_BEAT`, `CLIMB_GLIDE`, `POSE_EASE`, `CAM_X_OFF` |
| "Flip"–"And" 84.24 | S5 (close) | the badge spins half a turn on its mount on "Flip" (square-on by ≈82.5), clear of his chest all the way round (`BADGE_OUT` = radius + `BADGE_CLEAR`; sweep 7: its back edge swept through his tie); the red back sputters, then strikes so it is fully lit on "five,": 1 IN 5 / IT KILLS EVERYONE (the lyric sits lower and wider in 16:9; `S5_FRAME` keeps the badge high enough that the two-row read-ahead stays below EVERYONE in both aspects, sweep 7) | `BOSS.badgeBack` | `FLIP_DUR`, `BACK_SPUTTER`, `BACK_LEAD`, `S5_LYRIC`, `S5_FRAME`, `BADGE_CLEAR` |
| "And"–end 87.89 | S6 | along the row from the right rival's right (S2's mirror): red "1 IN 5" speech bubbles strike over three other bosses on "bosses"; the enamel caption under the near one, its lamp on at "bosses" | `BOSS.quote`, `BOSS.caption` | `SPEECH`, `CAPTION` |

### V2 · 112.83–124.80 (`v2.ts`)
| time | shot | what's on screen | copy | constants |
|---|---|---|---|---|
| start–"national" 114.20 | W1 (push: `W1_CALM`, `W1_SHUTTER`) | level on tower 3, the foot sign and the climber above it both in frame: on "World" AI CORP.'s foot sign turns on its mount (D's SignMount) and comes round as its fictional flag (D's NeonFlag; every tower's does, 3 then 4, 5); on "leaders" the climber sign goes out and a leader (sash, medal, his flag as a pennant over his shoulder) strikes in its place, all inside one slow level push (round 3: the old push-and-crane was at its fastest as he stepped, so his one-frame neon step read as the frame jumping a rung); on "climbing," he steps up a rung in the near-still frame | `BOSS.towers`, flags `FLAG_OF` | `TURN`, `SWAP_GAP`, `MOUNT_H`, `FLAG_W`, `PENNANT`, `W1_CALM` (aim height `aimK`, push `dist0` → `dist1`, 9:16 `p…`), `W1_SHUTTER` |
| "national"–"No" 118.82 | W2 | frontal between the flag towers 3 and 4: NATIONAL SECURITY in stencilled neon strikes word by word; THEY WILL! arrows (mirror images) strike on "they" and "will,"; both leaders step up together on "get" and "me" (16:9: the lyric sits low and narrow between them, `W2_LYRIC_W`; 9:16: high in the black above the sign). 9:16 is low on the set roof and near, on a wide lens looking up: the two leaders' towers rise either side and lean in overhead, the sign and arrows between them, the cloud lid lit above, the roof's reflections below (sweep 7: from 36 m out the towers were tiny at the edges of a black frame) | `V2.security`, `V2.theyWill` | `SECURITY`, `ARROW`, `W2_LYRIC_W`, `W2_P` |
| "No"–"Is" 121.40 | W3 | the scientist beside the FATAL RUNG CALCULATOR (in the dark gap between the flag towers' plates; title strikes on "No"; the plates' lamps click on), Nixies dark; he shrugs on "fatal". 16:9 reads it left to right; 9:16 stacks it (title, DANGER ABOVE, Nixies, AI CHIPS?) | `V2.calcTitle`, `V2.plateBefore`, `V2.plateAfter` | `CALC`, `CALC_STACK`, `SCI`, `TITLE_UP`, `TITLE_LIGHT` · `CABINET` (sweep 7, critic-k #4: it was a featureless black box; now `buildCabinet`: sheet-steel instrument green-grey (`paint`), a top plate, a recessed `plinth`, a riveted `bezel` round a service panel with two `louvre` banks, a brass maker's `badge`, a range `knob` and two pilot `jewels`; 9:16 the panel stops at `stackTop` under AI CHIPS?), `PLATE_LAMP` (the plates' lamps' power, `pin`: unpinned they dropped out of the night's light set, so the orange title and Nixies alone lit the plates and DANGER read tan on red), `CAB_LAMP` (16:9: two small caged lamps on the cabinet's face lighting it; they click on `lag` s after the plates') |
| "Is"–end 124.80 | W4 (close) | DANGER ABOVE [Nixies] AI CHIPS?: they roll and show 257,000 on "two-fifty-seven"; 100,000 on "Nobody", 99,999, 8 on "can", ? in every tube on "do"; the scientist (head and shoulders, 16:9) points, then shrugs on "Nobody"; 9:16 the stack large and central, the lyric under it | `V2.tries` | `NIXIES`, `TRY_99999` |

### Recipes
- **Change a word:** `copy.ts` › `BOSS` / `V2` (the badge faces and the Nixie plates are split from `SHARED` there).
- **Move a hit:** every hit is a word in `c-time.ts` (`bossTimes`, `v2Times`); the per-shot leads are named constants at the top of `boss.ts` / `v2.ts` (`HALF_BEAT`, `BACK_SPUTTER`, `TRY_99999`, `TURN.stagger`, `SWAP_GAP`).
- **Reframe a shot:** each shot is a `case` in `update()`'s camera switch (16:9 and 9:16 positions side by side).
- **A climber's pose or rung:** `bossPose`/`rivalPose`/`bossHist`/`rivalHist` (boss), `leaderPose`/`leaderHist` (v2).
- **The figures' look:** `ld-figures-shape.ts` (`BODY`, `spec`, `details`); tube radius `DEF.tube` in `ld-figures.ts`.
- **The calculator's cabinet too dark or too bright (W3/W4):** `CAB_LAMP.power` (16:9), then `CABINET.paint`; its parts (louvres, badge, knob, jewels) are all in `buildCabinet` (v2.ts) with their sizes in `CABINET`. **DANGER ABOVE / AI CHIPS? too hot or too orange:** `PLATE_LAMP` (keep `pin`).

### Re-render
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video ladder-3d --at 69.9,73.6,76.9,80.0,83.3,85.6 --out /tmp/c-boss --sheet
npx tsx render/frames.ts --video ladder-3d --at 113.6,118.0,120.6,122.5,124.7 --out /tmp/c-v2 --sheet
# 9:16: add --w 1080 --h 1920 · text QA: npx tsx render/qa-fit.ts --video ladder-3d --from 68.6 --to 87.9 (and 112.8–124.8)
```

## D · LOOP + BRIDGE (builder D)

Files: `sections/loop.ts`, `sections/bridge.ts`, `sections/d-time.ts` (every word time, looked up by line text and word; the loop's two identical "One more rung." lines by `nth`), `sections/d-lab.ts` (the lab's window bays, the hung neon, the flag spinner). Words: copy.ts › SHARED (rungs 1–10, plates.extrapolation, loop.rich, worldLab, companies) and › `D_COPY` (the NOTICE header). Live note: `docs/progress/17-notes/ld-d.md`.

### LOOP (≈124.80–137.22): one more rung (hook 1's ladder: row tower 3, AI CORP.)
| shot | frame time | what | constants (loop.ts) |
|---|---|---|---|
| J jackpot | loopOn → "Then" (127.98) | the climber on rung 5; PAYOUT 5 strikes `$6,250,000,000,000` on "fine" (nothing explodes); a gold neon `Rich!` with chaser bulbs, hung on steel rods and arms from the tower (`RICH_HANG`; there, dark, from the shot's start; sweep 7: it floated in the air), blinks on over him on "somebody" and holds; a geyser of gold coins on "rich"; the enamel extrapolation plate on the tower, in frame through the loop (16:9) | `jackpotCam`, `RICH_*`, `COINS`, `COIN_*`, `EXTRA`, `KICK` |
| D dark | "Then" → 1st "One" (131.11) | hook 1's "In the dark" frame by construction: B's `darkShot` on rung `DARK_I` = 6 (the climber steps up on the cut, `STEP6_LEAD` = 0); the cloud closes a notch on "dark" and "pitch" | `DARK_I`, `STEP6_LEAD`, ld-ladder `darkShot` |
| C cycles ×4 (cranes min-jerk) | "One" ×4 → bridgeOn | four identical cycles: on "One" the next rung strikes and he steps up; on "more" the PAYOUT he left strikes (×5 again: $31.25T, $156.25T, $781.25T, $3,906.25T: SHARED.rungs 6–9); on "rung" the new rung's `??`; then a crane of exactly one rung to the same frame one rung higher; the staircase of ever-longer numbers | `cycleCam`, `CYCLE_*`, `CRANE_IN`, `CRANE_LAND`, `CYCLE_CLOUD` |

Lyrics: `low` in the jackpot and the cycles (over the oldest numbers), `high` in the dark frame (as hook 1). The grade is hook 1's (`GRADE`).

### BRIDGE (≈137.22–153.18): one world lab (A's 'centre' layout; B's world ladder with E's options)
| shot | frame time | what | constants (bridge.ts) |
|---|---|---|---|
| M merge | bridgeOn → "Still" (140.46) | the eight companies' towers (ld-night `makeTower`, B's ladders lit to rung 6 and racing, C's climbers) slide in along the lab's roofline from "Build" and huddle plate to plate (`SLIDE_END`: never through one another), seen low from over the street, looking up at them (`SLIDE_CAM`, one slow push; sweep 7: from over the set roof's edge they were small at the top of the frame over black); the lab's block has neighbours at its roof height out past the outermost tower (`TERRACE`, ld-night `blocks`; sweep 7: six of the eight towers slid through the air over the street); on "lab" the flash and the cut make them the world ladder (`FUSE_HANDOVER` 0: the towers and the world ladder never share a frame); the companies' signs drop forward from a row at the ladder's foot onto the parapet, side by side (`SIGN_FROM`, `SIGN_STAGGER`, `SIGN_FLY`); its rung 1 strikes ($10B), the ring strikes round to `ONE WORLD LAB · EVERY NATION` (WorldRing); the companies' signs land on the lab's parapet; the crew (E's CREW) abreast on rung 1 on "put"; every flag (E's FLAG_RUNGS × sides) up the rungs on "nation"; the NOTICE plate's lamp on "ladder". 9:16: the read-along hangs in the black above the ring from "put" through the pull back to "Still" (bridge `lyrics()`, shots `letters` and `widen` are one move; it dropped to the bottom on "nation", mv-sweep-5) | `SLIDE_*`, `SLIDE_CAM`, `TERRACE`, `RACE_RUNG`, `FUSE_*`, `FLAG_STEP`, `RACE`, `CLOUD.merge` |
| S still | "Still" → "Doesn't" (142.04) | from the crew over the NOTICE (ONE LAB: NO MORE RACE.; in 16:9 just below the frame) one slow crane (`STILL_CALM`, `STILL_FROM`) up past the crew and the flags, tilting up the dark rungs: the unlit rungs and rails silhouetted against the ring's top arc, their electrodes' dull embers (B's `standby`), into the cloud; a far TOP RUNG? starts sputtering its `??` on "dark" | `STILL_RISE`, `STILL_TILT`, `STILL_FROM` (where on that rise/tilt the crane starts, per aspect, the end frame unchanged; sweep 7, #36: the whole path in 1.6 s peaked at 38/42 px a frame, now it opens partway up on the crew and flags (9:16 with the NOTICE at the frame's foot; 16:9 with it just below the frame, the plates shot comes back to it) and peaks at 22.8/22.9; lower it for more of the climb, and re-run campath), `STILL_AIM0` (the aim raised from the first frame, sweep 7, critic-k #5: the ring's arched ONE WORLD LAB · EVERY NATION landed under the read-along plate, cut to "ONE … ION", and the crew opened under the read-ahead; raising it from the start rather than tilting further keeps the crane no faster), `STILL_STANDBY`, `FAR_TOP`, `CLOUD.still` |
| P plates | "Doesn't" → "It" (143.10) | the rider plate's lamp (under it) clicks on: STILL CLIMBING. Both plates' work lamps are pinned in the night's light set (`PIN_PLATE_LAMPS`, ld-neon `NightLight.pin`): ranked against the neon they dropped in and out of it, so in 9:16 the rider strobed at 142.5-143.0 (sweep 7) | `RIDER`, `PIN_PLATE_LAMPS` |
| W window | "It" → "Nobody" (144.78) | across the street, the lab's top-floor bay A: a flag sign flickering through nations, UNDER NEW MANAGEMENT strikes in violet on "charge" | `BAY_A_X`, `BAY`, `BAY_CAM.off` (the camera sits 3 m right of the bay it looks at, ~12° off the axis, so the steel box's reveal and the brick read in depth; sweep 7: 0.6, front-on and flat), `managerFlags` designs |
| H hiring | "Nobody" → "It" (146.96) | a CUT to bay B on "Nobody" (the long lens made a dolly a whip): NOW HIRING strikes on "Nobody"; the enamel card SOMEONE WHO KNOWS HOW TO TAME THE BLAST; `APPLICANTS ALIVE:` and a Nixie rolling from "alive" to 0 on "tame" | `BAY_B_X`, ALIVE_LABEL/ALIVE_N (split from SHARED) |
| F flag | "It" → "If" (149.68) | locked off, level with the flag sign standing on rung 1 (the top lit rung) in front of the crew, in the gap between the first two climbers' legs: it spins through every flag (one per half-turn), fastest on "flag", settling after "rung"; the dark above unchanged | e-world `SPINNER` (x, z, `w` 0.7: a flag turned face-on fits inside the gap; at 0.95 it sat across both climbers' legs, mv-sweep-3; hook 3 and the outro share it), `SPIN_STOP_LAG`, `FLAG_SHUTTER`, `CLOUD.flag` |
| C crane | "If" → end | one crane up the world ladder into the black, landing after "done" | `CLOUD.flag`, `CRANE_LAND` |

End state = E's hook 3 start (agreed with ld-e): rung 1 lit (payout, tag, `??`), the crew in 'stop' on rung 1, every flag lit, the ring lit with its beam running (no `on`), the spinner on design 0. Lyrics: `low` in the merge and the window shots, `high` elsewhere.

### Shared hero: THE SIGN SHOP (`src/cinema/heroes/ld-signs.ts`; full API in its header)
Built on A's neon kit and THE NIGHT's light model. Call `NIGHT.hook(ctx.group)` (or create A's Night) and `await signShopReady()` in setup.
- `EnamelPlate.create({ id, style: 'danger'|'caption'|'notice', head?, lines, redLines?, width?, height?, seed?, wear?, maxLines?, lamp?, lampSide?: 'top'|'bottom', lampPower? })` → `.group` (centre, face +z), `.update(t, { lamp: lampOn(t, tClick), level })`. A later line is a second (rider) plate with its own lamp.
- `new CompanySign({ name, sub?, cap?, seed?, dead?, shape?, paint?, light?, id? })` → `.group` (bottom centre), `.update(t, { on, level, cin, warm })` (warm = the electrodes' glow before the strike).
- `FLAGS` (14 fictional designs) · `new NeonFlag({ design, width?, seed?, pole?, light? })` → `.update(t, { level, on?, cin })`.
- `new SignMount({ height })`, `.setFaces(front, back?)`, `.update(sub.t, [spin(t0, dur, turns = 0.5, over = 0.12)])`, `.faceShowing`, `.edgeOn`, `spinAngle`.
- `NixieRow.create({ count, tubeHeight?, light? })` → `.update(t, { show, roll?: { t0, dur }, level, strikeAt? })` (`,` a comma cathode, `.` a point, `?` the symbol cathode).
- `new ChaserBorder({ width, height, shape?: 'rect'|'circle', spacing?, bulb?, color?, light? })` → `.update(t, { rate, period, level, mode })`.
- `new RegisterSign({ size?, coins?, light? })` (origin at its back centre) → `.update(t, { ring: t | [t…], on?, level, cin })` (A's v1).
- `new WorldRing({ text: SHARED.worldLab.ring })`, `.mount(worldLadder)` (at `RING`, ladder-local) → `.update(t, { on?, level, cin })` (no `on` = lit, beam running; E's hook 3 and outro).
- `ldPaint({ map, data?, clearcoat?, bump?, … })` and `nightLight(root, collect)` for textured surfaces and lights on THE NIGHT's model; `strike/unstrike/flicker/sputter/chase/steps/warm` re-exported from ld-neon.
- Strikes and flickers keyed on `sub.frameT`, motion (spins) on `sub.t`; multiply the blackout into `level`.

### Recipes
- **A number, a plate's words, a sign's words:** copy.ts (SHARED or `D_COPY`). Enamel and neon lettering refit to their boxes on reload.
- **The jackpot lands earlier/later:** PAYOUT 5 strikes on "fine" (`heroState`), `Rich!` on "somebody" (`RICH_BLINKS`, `RICH_BLINK_HZ`), the coins on "rich" (`COIN_LAG`, `COIN_POUR`).
- **The cycles' move:** `CRANE_IN` / `CRANE_LAND` (when the one-rung crane starts and lands), `CYCLE_EYE` / `CYCLE_AIM` (height and tilt), `CYCLE_RIGHT(_P)` (how much right of the ladder is in frame; the left edge is PAYOUT 9's end).
- **The merge's pace:** `SLIDE_LEAD` (before "Build"), the fuse on "lab" (`FUSE_LEAD`, `FUSE_HANDOVER`, `FUSE_FLASH`); the flags' cascade `FLAG_STEP`.
- **The spinner:** its spot, width and designs list (e-world `SPINNER`, shared with hook 3 and the outro), `SPIN_STOP_LAG`; the rate peaks on "flag" (FlagSpinner.turns).
- **The lab's windows:** `BAY_A_X`, `BAY_B_X`, `BAY`; signs hang in `bayA.inside` / `bayB.inside` (z between the facade and the glass at `proud`).
- **The rooms behind the bays** (`sections/d-room.ts`, interior mapping: one plane per bay whose shader traces the view into a box room and boxes of furniture, so it has parallax and real sides off-axis; sweep 7: it was one flat grey wall): bay A (`kind: 0`) is the BOARDROOM (a long table under a slim warm pendant, high-backed chairs both sides, wood panelling, the old bosses' portraits either side of a PALE PATCH and a bare hook where the last one hung); bay B (`kind: 1`) is the LAB FLOOR after hours (five screens facing the glass: a training curve and code, seven server racks along the back with their status lights, the far rows of ceiling troffers on, a whiteboard of diagrams on the side wall, the door to a lit corridor under its green exit sign). Levels: bridge.ts `ROOM` (`trof`, `pendant`, `screens`, `corridor`, the master `bulb`; `depth`). Layout (positions, sizes, which troffer rows are on: `trofOn`) is in the shader, in room metres (x across the opening, y up from its centre, z into the room). No words in the rooms (the exit sign is a pictogram).

### Re-render (both aspects)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video ladder-3d --at 125.0,126.5,127.5,128.1,129.8,131.3,133.3,136.3 --out /tmp/ld-loop --sheet
npx tsx render/frames.ts --video ladder-3d --at 137.4,139.4,140.9,142.5,144.4,146.3,148.2,151.0 --out /tmp/ld-bridge --sheet
# add --w 1080 --h 1920 for 9:16; qa: npx tsx render/qa-fit.ts --video ladder-3d --from 124.8 --to 153.2 (and --w 1080 --h 1920)
```

## E · HOOK3 + OUTRO (builder E)

Files: `sections/hook3.ts`, `sections/outro.ts`, and E's helpers `sections/e-*.ts` (below). Words: copy.ts › `E_HOOK3`, `E_OUTRO` + `SHARED` (rungs, plates, verdict, endCard, danger.voltage). Every hit keys to a sung or spoken word by text in `e-time.ts` (`eTimes(ctx)`: line text → word text, the k-th repeat; FB fallbacks are the take's own seconds). The outro's downbeats (`T.bars`) are counted from its own downbeat at the take's 76.96 BPM, because the score's warp squeezes the last bars.

### Hook 3 · ≈153.18–178.27 (`hook3.ts`): the world ladder, the payoff
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| W1 open | 153.18 → 2nd "Climb" | From the set roof's edge, low and level: the whole world ladder, its flags, the crew abreast on rung 1. Rung 2 strikes on "Climb". The companies step up, the nations echo on "(climb)". `$50,000,000,000` strikes on "fifty". | `camera('open')`, `KICK`, `G.setRoofZ`, `G.eyeY` |
| W2 column | → 3rd "Climb" | Low at the PAYOUT column's outer end, looking up it. `$250,000,000,000` strikes on "two-fifty". | `camera('column')` |
| W3 trillion | → 4th "Climb" | Front-on PAYOUT 4, `$1,250,000,000,000` on "trillion". Pull back on "and a quarter". | `camera('trillion')` |
| W4 past | → "In" | Rung 5 on the 4th "Climb", 6 on "nobody", 7 on "ladder" (`e-world.ts › ladderState`). The camera cranes up (one move: `PAST_RISE`, `PAST_LAND`) and arcs round the plates' corner until the wrapped `$156,250,000,000,000` reads across it. Over it, on one bracket, two enamel plates: MORE THAN THE WHOLE WORLD EARNS IN A YEAR, and above it the our-arithmetic caveat. The caveat's work lamp clicks on at the 4th "Climb" + 0.5 s. 16:9: the line sits high-right, narrow, clear of the caveat plate (`PAST_LYRIC_L`; round 3: it lay over the plate's right end at 164.5), through "In the dark" too (W4 and W5 are one shot; it slid to the middle on "ends" while sung, mv-sweep-5). | `camera('past')` (`ang`, `R`), `ENAMEL`, `PAYOUT_LAG`, `PAST_LYRIC_L` |
| W5 dark | → "Every" | The same frame, a slow push. The cloud closes a notch on each "dark". 16:9: the line keeps W4's high-right place (`PAST_LYRIC_L`). | `CLOUD` |
| W6 x5 | → "And" | The ×5 arrows light one per word while the camera rises up the price list in one slow move. | `camera('x5')`, `X5_RISE`, `T.chase` |
| W7 top | → "(boom)" | From under the crew, a tilt up into the black (eased in pitch). | `camera('top')`, `TOP_TILT` |
| W8 black | → "Nobody" | Black on one frame. From 0.4 s after "(boom)" every `??` sputters red in the black (`keep: 'all'`). | `camera('black')` |
| W9 payoff | → 178.27 | The lights come back on "Nobody" as neon does: the ring, then the plates rung by rung, the crew, the flags, each on its own stutter, the night in one smooth ramp (`World.update({ back })`, ld-ladder `BACK`); the whole ladder from the front-left, every PAYOUT readable to the dollar, every TOP RUNG? still `??`; 16:9 pans to the TOP RUNG? column (`PAYOFF_PAN`), 9:16 cuts to it on "which". | `camera('payoff')`, `PAYOFF_PAN`, `PAN_SHUTTER` |

Grade: `GRADE` (the hottest hook). Lyric placement: `lyrics()`. The line goes high in the black, low-right over the rungs in W4–W6 and W9 (never over a plate's numbers), and centred in the black until "Nobody knows…" arrives (`NOBODY_ARRIVE`: it comes in low-right, as W9 keeps it; in 16:9 it sits over the lowest `??` for those 0.45 s).

### Outro · 178.27–207.21 (`outro.ts`): the verdict, "Climb down.", the people
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| O1 wide | 178.27 → "Easy" −0.4 | From the set roof's right: the lit ladder and the dark verdict board beside the TOP RUNG? column. 9:16 aims right enough and starts far enough back that the board stays whole through the push, the TOP RUNG? column and most of the ring at the left (sweep 2026-10-30 #42: the board was cut, EASY CAL). | `camera('wide')`, `BOARD_AT`, 9:16 `WIDE_P` (x, z) |
| O2 easy | → "Hard" −0.5 | EASY CALL strikes on "Easy". IF WE KEEP CLIMBING, WE DON'T MAKE IT. strikes word by word as it's said; in 16:9 the read-along plate is quiet (smaller) for the line's whole time on screen (round 3: it switched mid-line and jumped size in one frame). | `camera('easy')`, e-verdict `BOARD`, `QUIET_TO` (outro.ts lyrics()) |
| O3 hard | → 189.25 | HARD CALL (a dashed tube, one wobbly letter: `BOARD.wobbly`). WHEN? strikes on "when." and then only sputters. | `camera('hard')` |
| O4 swell | 189.25 → "Climb" | The great hit: every tube surges (`BOARD.surge`). One pull back, continuing from the hard call's framing, to the board and the whole ladder. | `camera('swell')`, `SWELL` |
| O5 down | "Climb" 190.72 → the coda + `DOWN_LAND` (≈194.95) | One thump: everything above rung 2 goes dark (`FIRST_RUNGS`). Looking up from the set roof's edge (zoomed: `TILT.fovUp`), the crew steps down a rung on "down." (`stepDownAt`). Then the first tilt down in the film, one ≈2.6 s turn of the lens (the choir comes in as the lit windows appear): past the tower's foot, the transformer rack and its conduits into the AI CHIPS vent (`e-world.ts › POWER`), over the parapet into the street, landing on the reveal. | `TILT` (from, lead, shutter), e-coda `DOWN_LAND`, `downCam()` |
| O6 coda | 192.45 → 207.21 | The street below (e-street.ts), every window in lamplight. From the reveal (where the tilt lands and holds: `REVEAL.drift` 0, round 3, cam-b: a 0.5 m drift there was a second move straight after the tilt, still moving on the cut) the camera climbs down the facade in CUTS on the beat, three beats a floor pair, each hold a slow drift down and in: 8F (old man and cat; mother and baby), 5F (kitchen dance; homework), 2F (nurse; late supper), then the front door. The end card is a porcelain enamel NOTICE plate with a maker's-mark rider, held still to the last frame. | e-coda `DESCENT` (hold, fov, reveal, end, pairX), `CODA_CUTS` (bar, beats), `REVEAL`, `DOWN_LAND`, `DOOR`, `CODA_GRADE`/`GRADE.coda` · the people: e-folk `HAIR`, `DRESS`, `HAND`, `RIM` (their lamp's warm rim), `SILHOUETTE` |

### E's helpers (APIs in each file's header)
- `e-world.ts › World` is the shared world for hook 3 and the outro. D's `WorldRing` (`ring.mount(ladder)`) is at the foot. It holds ld-night 'centre' with `carve` + `centreBuilding: false` (E's street replaces the centre building), and B's `Ladder({ world: true, width: 7.5, plates: 7 })`. It also holds the crew (`CREW`), D's flags (`FLAG_RUNGS`: D's bridge hangs the same), the enamel plates (`ENAMEL`), and the power (`POWER`, outro only).
- `e-street.ts › Street, HERO, STREET` is the canyon. The hero block is 7 bays × 10 floors, its roof at world y 3.0 under the tower. Its facade has interior-mapped lamplit windows (wallpaper, a lamp, furniture, curtains, sheers, blinds), and the street is wet and mirrors them.
- `e-rooms.ts › HeroRooms, ROOM_CELLS, LAMPS` holds the six 3D rooms, each with its own window reveal, sashes, rain-beaded glass and curtains. Each lamp is a short-reach PointLight fill (`LAMPS.fill`) plus a soft shadow-casting spot (`LAMPS.spot`, `shadowMap`). The outro turns `renderer.shadowMap` on.
- `e-folk.ts › Folk, Cat, Baby` are the people, posed by joint angles. They read as silhouettes: `SILHOUETTE.amount` pulls every figure's colours toward a warm near-black, and each room's lamp sits behind or beside its people. Each has the outline a person has (sweep 7, critic-k #7: they read as smooth black mannequins, a ball head and lathe limbs): `HAIR` (the bun's size, the ponytail's and long hair's length, a crop's fullness, × the head's radius), `DRESS` (the top's hem over the waistband or a cardigan's down over the hips, `hem` in a spec: 'over' | 'cardigan' | 'none', the default 'none' for a dress; a collar; long sleeves' cuffs; rolled sleeves' two turns; the trouser leg's break over the shoe), `HAND` (a palm, the fingers together curling toward the palm, a thumb standing off it) and `RIM`, a warm rim from the room's own lamp: every figure material is a cloth sheen (MeshPhysicalMaterial `sheen`, cached per base material), so it catches its own lamp along the edges it lights and nothing where the lamp doesn't reach (`cloth`/`hair`/`skin` strengths, 0 = none; `rough` lower = a thinner rim). **The people too lit or too plain:** `RIM` (the strengths) before `SILHOUETTE.amount`; **a figure's hair or clothes:** its spec in e-rooms.ts (`hairStyle`, `hem`, `sleeves`, `skirt`). The old man and the mother at the cot wear cardigans (`hem: 'cardigan'`). `e-rooms.ts › SHEERS` sets the lit voile on the windows where people are closest (the kitchen, the homework desk, the nurse, the supper net). `NURSE_LAMP` places her lamp behind her.
- `e-verdict.ts › Verdict, BOARD` is the board (16:9 rows, 9:16 stack). Its painted face is `FACE` (graphite paint over riveted sheet panels, a faded pinstripe, rain runs and rust, grime toward the bottom; drawn once per layout, seeded) and its lamps `LAMPS` (caged work lamps on posts on the outrigger's rail, their arms out over the face: `x` along the top edge, `scale`, `up`, `power`; lit from the board's first frame, out on "Climb down.", pinned in the night's light set). Sweep 7: for the ~11 s of O2-O4 the board was a flat black rectangle round its tubes. Brighter or dimmer pool on the face: `LAMPS.power`; the face lighter or darker: `FACE.paint`, `FACE.grime`.
- `e-coda.ts › Coda, DOOR, DESCENT, codaCam` is the coda assembly and its camera. The door's stone jambs are `JAMB` (sweep 7, critic-k #10: at the end card's left edge the right jamb read as one flat grey band, "a downpipe"): dressed blocks in courses (`course` m), `wide` and `narrow` in turn (quoins), `joint` m joints over a mortar bed set back `mortar` m, `bevel` their arrised edges. **The jamb too busy or too plain at the end card's edge:** `JAMB.bevel` and `joint`; **blocks the other way round:** swap `wide`/`narrow`.

### Recipes
- **Move a hook-3 hit:** the rung, payout and enamel-lamp times are in `e-world.ts › ladderState` and `World.update` (keyed to `T.*`; `PAYOUT_LAG`). The crew's steps are in `crewPose`.
- **Change the verdict wording:** `SHARED.verdict` (director). Then check the fit: `qa-fit` (ids `ladder/outro/verdict-land/*`, `-port/*`).
- **Change the end card:** `SHARED.endCard` (lines 1–2 on the NOTICE plate; next, title and sub on the rider). The header word is `E_OUTRO.notice`. Plate sizes and placement are in `e-coda.ts › DOOR.plate / DOOR.rider`, and the hold framing in `DESCENT.end`.
- **Change who is in a window:** edit that room's builder in `e-rooms.ts` (`oldman`, `baby`, `dance`, `homework`, `nurse`, `supper`): Folk specs (clothes, hair) and the `tick(t)` pose. Move a room with `ROOM_CELLS`; the street shader opens those windows automatically.
- **The descent's rhythm:** `CODA_CUTS` in e-coda.ts (each cut as [bar, beats] on the outro's downbeats `T.bars`), `DOWN_LAND` (when the tilt lands on the reveal), `DESCENT.hold` (distances).
- **The SMARTER AI tags under the rungs:** ld-ladder `TAG_W` (0.8 m of words; the steel tag 8 cm wider): narrow enough that the cage's front bars (x ±0.47, 0.9 m out) never stand over the last letter (at 0.98 the I hid behind the right bar and every tag read SMARTER A; mv-sweep-3).
- **The flags and pennants on the world ladder:** `e-world.ts › STILE_FLAG_W`, `PENNANT` (both the bridge and hook 3/outro); a stile flag's distance outside the stile is ld-ladder `FLAG_OUT`. A leader carries his flag on a neon staff resting on his left shoulder (`Pennant`: `lean` the staff's angle out from upright, `len` its length, `w` the flag's width; the flag flies outward from the staff's top, mirrored so its hoist is on the staff). Sweep 7: it hung in the air beside his head with nothing holding it. Keep `lean` about 0.4–0.5: less and the staff runs inside his raised arm (climbL), more and the flag's far corner comes down onto his fist on the rail in the down poses (the outro's "Climb down.").

### Re-render (both aspects)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video ladder-3d --at 153.6,166.8,170.5,177.0 --out /tmp/e-h3 --sheet
npx tsx render/frames.ts --video ladder-3d --at 183.8,188.9,191.0,192.2,195.0,198.5,205.0 --out /tmp/e-out --sheet
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video ladder-3d --from 153.1 --to 207.2   # and with --w 1080 --h 1920
```

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). Renders and tsc need Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`); deploy Vercel with the default PATH (the signed-in global CLI).

- **Release (current):** `ONLY="17" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/ladder-in-the-dark/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video ladder-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/ladder-in-the-dark.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

This film uses **no downloaded models and no baked caches** (a worktree needs only the `node_modules` symlink; `tools/dev/filmtree.sh` links it). The old chunk and packaging scripts (`out/render-ladder-chunks.sh`, `out/pkg-ladder-*.sh`) no longer exist; releasesome.sh replaces them.

| what | value |
|---|---|
| id | `ladder-3d` |
| audio | `public/audio/ladder-in-the-dark.m4a` (207.2 s, 6216 frames at 30 fps) |
| slug | `ladder-in-the-dark` |
| release folder | `out/films-site/ladder-in-the-dark/r<N>` (r1 is the first release) |
| phone highlight | starts at 68.5: the boss's 80%, the flip to 1 IN 5 and the bosses who say it out loud, into hook 2's race |
| catalog | No. 17's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/ladder-in-the-dark/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/ladder-in-the-dark-720p.mp4` and `/films/ladder-in-the-dark-720x1280.mp4`
- `video: 'ladder-3d'`, `score: 'ladder-3d'`, and the real `minutes` (3.5)

## Re-render a single moment
```bash
npx tsx render/frames.ts --video ladder-3d --at 4.0,10.0,25.0,31.0,40.0,43.0,52.0,61.0,74.7,82.0,87.1,94.0,100.0,110.2,118.0,124.0,127.0,136.0,142.0,145.0,148.0,157.0,166.0,178.6,187.0,190.0,193.0,199.0,205.0 --out /tmp/ld --sheet
```
```bash
npx tsx render/frames.ts --video ladder-3d --at 4.0,10.0,25.0,31.0,40.0,43.0,52.0,61.0,74.7,82.0,87.1,94.0,100.0,110.2,118.0,124.0,127.0,136.0,142.0,145.0,148.0,157.0,166.0,178.6,187.0,190.0,193.0,199.0,205.0 --w 1080 --h 1920 --out /tmp/ld-p --sheet
```

## Open for r2 (from the builders' final reports, `docs/progress/17-notes/`, and the director's last review; status after the polish pass, 2026-10-23, `docs/progress/mv/17.md`)
- v1: the hand close-up read as a neon hook: **done** (`MACRO_FRAME`: the arm, head and fist). The forest in the 16:9 opening wide could be denser and nearer (A): open.
- boss S1 in 9:16: the rival is small in the distance: **better** (`S1_PULL`: a smaller swing, the boss stays in frame); v2 W1: the flags are emblems rather than big banners (C): open (a design choice).
- hook 2: R6 (the far row, front-on) is static: kept still (the calm-camera rule); R8 (under the row) is mostly steel and cloud; in 9:16, R9 shows one `??` (B): open.
- bridge: the towers are small at the start of the slide-in shot; the `??` far up in the cloud at 151–153 is small (D): open.
- coda: the child at homework is the smallest silhouette; the generic windows have only curtains and blinds (E): open.
- The crane into the dark at about 21.6 is now a short slow rise onto the DANGER plate (`CRANE_CALM`).
- Minor: at 84.2 the next line's pre-roll covers EVERYONE on the badge for 0.3 s; the 9:16 W2 lyric wraps to four lines.
