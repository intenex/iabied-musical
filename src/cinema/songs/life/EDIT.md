# Edit map · No. 19 "Where There's Life" (video id `life-3d`)

Storyboard: `docs/storyboard-19.md` · brief: `docs/book/19-where-theres-life.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/wl-*.ts` · live progress: `docs/progress/19-where-theres-life.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–16.73 | intro (the hall before sunrise; the title board; the glide along the hanging) | A | `sections/intro.ts` |
| 16.73–44.62 | v1 (Panel 4, 1972: the plane parts, the fall, EASY CALL: SHE'LL DIE, SHE LIVED in gold; the dawn's first step) | A | `sections/v1.ts` |
| 44.62–71.67 | v2 (Panels 1–2: two bombs, the second sun; the nuclear war stitched in advance: the fire, the fallout, the dead; the first stitch lifted) | B | `sections/v2.ts` |
| 71.67–86.94 | ai (the last panel on its frame: the race in ink, the inked IT and thesis; nobody's built it yet; the gold needle beside the IF) | E | `sections/ai.ts` |
| 86.94–121.54 | ch1 (the war unpicked; the work stitched in its place; AND THERE WAS NO NUCLEAR WAR; the dawn's second step) | B | `sections/ch1.ts` |
| 121.54–135.12 | v3 (Panel 3, 1962: B-59, three officers must agree; LAUNCH, LAUNCH, NO; the dawn's third step) | C | `sections/v3.ts` |
| 135.12–163.04 | alone (Panel 5: each thinks they're the only one; the back of the cloth, one thread; the signatures; "You're not alone!": the sun through the linen) | C | `sections/alone.ts` |
| 163.04–190.88 | ch2 (Panel 6: the procession of everyone; they lift up their voice) | C | `sections/ch2.ts` |
| 190.88–216.72 | bridge (Panel 7: speak up, write and vote; then live well: bath time, reading, tennis, teaching, singing, a pint and darts; the frightened sheep) | D | `sections/bridge.ts` |
| 216.72–240.10 | prayer (the sampler: may we be wrong; it fades in the sun; then the needle pierces the last panel: "But we will not…") | D | `sections/prayer.ts` |
| 240.10–280.75 | final (full morning: the gold IF, the thesis stitched and never struck, every hand raised, the sun rising behind the frame) | E | `sections/final.ts` |
| 280.75–291.57 | outro ("And win.": the sun clears the sill; the needle in the cloth; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## The polish pass (2026-10-23, mv-19; docs/progress/mv/19.md)
- **Calm cameras.** A shot holds still or makes one slow, eased move; a change of picture is a clean CUT a few frames before its word (each section's `CUT` / `CUT_LEAD`), chosen on `sub.frameT`. No whips, no kicks or handheld on hits (`KICK`, `DART_KICK`, `HIT_KICK`, `KICK_PUSH` are 0), no camera following discrete steps.
- **`sections/cam.ts`** holds the helpers: `mj` / `ease` (minimum-jerk), `glide(t, keys)` (a monotone path through keyed values, still at its ends: the bridge's walk, v1's fall-to-tag), `steady(f, t, lo, hi)` (rounds off any corner in a path), `cutAt`; and (round 3) `picTravel(f)` + `evenK(S, s)` + `cruise(u, ramp)`: retime a long move between two framings so the picture moves evenly, with jerk-free ramps and an even cruise (a move from close to far otherwise races at its start; the final's rise off the frame uses it).
- **Check a camera change** with the probe: `npx tsx tools/mvqa/campath.mts --video life-3d --base http://127.0.0.1:<port> --from <s> --to <s> [--w 216 --h 384] > cam.jsonl; python3 tools/mvqa/camana.py cam.jsonl` (calm is under ~25 px/frame; no whips, no pops).
- **Gold that must read** (the three payoffs) is couched bold: `width` on a gilt text (v1's SHE LIVED 0.0046, Panel 2's `GOLD_BAND.giltW`, Panel 5's `GOLD_W`, Panel 7's `GILT_W`); the two big ones sit on walnut banderoles (`GOLD_BAND`, `P5.goldGround`).

## Shared words (director)
`copy.ts` › `SHARED`:
- the slate and the museum's title board;
- every panel's stitched captions in the Bayeux idiom and its museum label (heading, lines, and the line that maps it to AI): `bombs`, `war` (the fate stitched in advance, its three tags, the work that replaced it), `b59` (the votes), `fall` (the verdict tag, SHE LIVED, the border's Ecclesiastes), `alone` (the lonely scroll, the reveal, the signatures), `voices` (the procession's banderoles), `life` (the vignettes), `sampler` (the verse, WROUGHT BY), `last` (the inked race, IT, the thesis, the IF, THE REST IS NOT STITCHED YET);
- the checked `facts` and the end card.

## Lyric looks (director)
`look.ts` › `LIFE`:
- the narrator in madder-red italic on a parchment banderole (`serif` on `bandRed`);
- the skeptic in black upright (`roman` on `bandInk`);
- both and the choir in gold (`serif` on `bandGold`);
- the narrator's spoken line and whisper on a printed slip (`roman` on `print`).

`stitch`, `goldwork`, `sampler` and `label` grounds are proposed for the kit (storyboard › The voices on screen); `look.ts` switches to them when they land, and no section changes.

## The dawn (A's wl-hall)
`dawn(t)` lights every shot; its steps are keyed to sung words (v1 "lived.", ch1 "Rise", v3 "here", alone "alone!", the final chorus, outro "And win."). To move a step, change its word key in wl-hall's header table, never a bare time.

## A · INTRO + V1 (builder A)

Files: `sections/intro.ts`, `sections/intro-chronicle.ts` (the chronicle before 1945, PANELS.c0), `sections/v1.ts`, `sections/v1-panel.ts` (Panel 4 as stitch plans: `panel4()`, `sceneA/B/C`, the layout `P4`), `sections/a-time.ts` (word times), `sections/a-lookdev.ts` (kit look-dev, swapped in by a `wlt` query param). Shared heroes: `heroes/wl-stitch.ts` (THE NEEDLEWORK KIT), `heroes/wl-hall.ts` + `heroes/wl-light.ts` (THE HALL AND THE DAWN). Words: `copy.ts` › `SHARED.title` (the title board), `SHARED.panels.fall` (Panel 4's captions, verdict tag, SHE LIVED, AND LIVES, both labels) and A's block (`A_INTRO.chronicle`).

### Shots
| time (word) | file · shot | what | constants |
|---|---|---|---|
| 0 | intro · S1 | by the north wall at the cloth's height at the west end: the chronicle recedes from the near left (HERE RAIDERS COME BY SEA, the plague year, AND THE WORLD DID NOT END) to the east window's hairline of dawn, E's frame silhouetted, a needle's glint; one slow push along it (0.5 px/frame; 9:16 nearer the wall on a longer lens, 0.9). Sweep 7 (critic-w2 #2): it was low over the floor in the hall's middle, a bare grey box with the hanging a strip at the left edge | `S1` (`from`/`to`/`target`, 9:16 `pfrom`/`pto`/`ptarget`, `fov`/`pfov`, `aperture`, `focus`), `NEEDLE_GLINT` |
| ≈7.2 (the swell) | intro · S2 | the rise to the title board (the eye stays on the board, so the cut lands with it whole), held still ≥ 2.5 s | `SWELL` (a-time.ts), `S2` (`aim` / `paim`: how much of the rise the aim makes) Sweep 7: seen a little from the west (`S2.off`/`poff`) so the board stands on the wall with the chronicle receding beyond it; `TITLE_FILL`; the board's coating mottle `TITLE_MOTTLE` (wl-label.ts). |
| 11.0 | intro · S3 | the glide east along the chronicle (raiders by sea, a plague year, AND THE WORLD DID NOT END), far enough from the wall to stay calm, at an even pace with eased ends (≈25 px/frame; 9:16 27) | `GLIDE_T0`, `S3`, `GLIDE_RAMP` |
| 16.73 (v1 downbeat) | v1 · S1 | Panel 4 seen a little from the west (sweep 7: S1-S7 at `ANGLE.yaw`°, the cloth receding east, the near and far cloth soft; they were square-on): the airliner whole, HERE A BOMB TEARS A PLANE APART; slow push | `S1`, `ANGLE` (yaw, pyaw, ap, pap) |
| "tore" 20.36 | v1 · S2 | a cut to the airliner parted; its torn threads stitch in; a slow drift | `CUT`, `S2`, `CUT_IN` |
| "A" 24.62 | v1 · S3 | down the cloth with the falling cabin (six steps), drifting on to the tag in the same glide | `S3`, `P4.fuse` |
| "she'll" 29.36 | v1 · S4 | the verdict tag EASY CALL: SHE'LL DIE stitched with its needle (the glide arrives on it, no jump) | `S4`, `TAG` |
| "Easy" 31.94 → "lived." 33.46 | v1 · S5 | one slow pull back to the tag and the linen beside it (setting off just before "Easy", on the held tag); SHE LIVED couched in gold on "lived." (gilt needle), held whole to "limp"; AND LIVES at the fall's caption's end; the dawn's first step | `S5`, `PULL_LEAD`, `PULL_LAND`, `LIVED` |
| "limp" 35.04 | v1 · S6 | a cut to her walk in a still frame: eight figures stitched one after another along the row, her days passing (the cap off, the hair greying: v1-panel `AGE`); 9:16 the first four, then a cut to the last four; her soles and stick on the walk's ground line (sweep 7: she walked ~5 mm over it) | `WALK`, `walkStart`, `P4.walk`, `AGE`; v1-panel `WALK_LINE` |
| "All" 38.62 | v1 · S7 | a cut to the lower border: the living dog past the dead lion; a slow push on "living" | `S7`, `P4.dogLion` |
| "hope," 41.46 (+0.35) | v1 · S8 | a cut to the labels on the wall: Ecclesiastes (border) and Panel 4's, high, the tape under them (9:16: one, then a cut to the other) | `LABELS` (`aimDrop`) |

### Recipes
- **Move a hit:** every time is a word from `a-time.ts` (`v1Times`) plus a named constant at the top of `v1.ts`.
- **Change a word:** Panel 4's are `SHARED.panels.fall` (the director's); the chronicle's are `A_INTRO.chronicle`.
- **Move or redraw a motif on Panel 4:** `v1-panel.ts` › `P4` (panel-local metres: x from the panel's west edge, y from the hem). Ids: `fall.plane.whole/parted`, `fall.fuse.<k>`, `fall.tag.*`, `fall.lived`, `fall.cap.*`, `fall.walk.<k>`. The dog and lion sit in wl-d's border (`BORDER_PANEL.p4`, panel x 3.95 = `P4.dogLion`).
- **Re-frame a shot:** `clothEye(x, y, dist, …)` with the shot's constants; 16:9 / 9:16 distances side by side (`dist` / `pdist`). Sweep 7: every cloth shot (S1-S7) is seen from `ANGLE.yaw`° west of square-on (9:16 `pyaw`; 0 gives the old square-on `squareEye`), the aim moved west so the frame's edges land where the square-on shot's did, and the lens opened (`ANGLE.ap` / `pap`) so the near and far cloth soften. The labels (S8) stay square-on.
- **The walk's pace:** `WALK.dur` (each figure's stitching) and `WALK.end`; figures start evenly from the cut on "limp" (`walkStart`). Her ageing along the row: `AGE` in v1-panel.ts.
- **Look-dev the kit:** `npx tsx render/frames.ts --video life-3d --at 2 --q "&wlt=200&wlp=p7&wlx=2.0&wld=0.2" --out <dir>` (light at song time `wlt` on a test plan; `&wlplan=p4` for Panel 4; toggles `wlfz`, `wldec`, `wllin`, `wlmote`, `wlroom`, `wlsky`, `wlmeter`).

### wl-stitch API (summary; the full header is in the file)
Plans are data (`StitchPlan { items: Stitch[] }`, metres, x right, y up; ids dotted). Kinds: `stem` (`rows: 2` bold) · `split` · `running` · `gilt` (couched pairs; `width` = the whole stroke) · `laid` (couched; `metal` for gold) · `satin` · `knot` · `cross` · `ink` · `text` (Roman capitals fitted to a box, style `stem` | `gilt` | `cross` | `ink`; overflow → qa-fit). `new StitchWork(plan, { surface, at, back, inkUnder, ink, stack, fuzz, relief })`; `schedule(prefix, t0, t1)`, `scheduleTimes(prefix, starts, dur)`, `unpick(prefix, u0, u1)`, `hide`, `show`, `edge(prefix, t)` (the working edge for a `Needle`), `bounds`, `backThread(path, …)`, `fade`, `backlit`, `inkOpacity`, `update(t)` (pass `sub.frameT` for stepped time-lapse). A later fill hides what's under it while it's stitched (no stacking; `stack: true` opts out). `ClothSurface`, `Linen`, `Needle`, `Strand`, `layoutText`, `flipbook`, `crossCells`, `STITCH` (sizes).

### wl-hall / wl-light API (summary)
- The oak benches (sweep 7: joined, they were slabs): wl-hall `BENCH` (`x` centres, `z` line, `seat` height, the top's `len`/`depth`/`top`/`round`, `leg`, `inset`, `apron`/`rail`, the H-stretcher's `stretch` at `low`). Seen in the intro S1 (far right).
`new Hall()` (room, windows, the morning outside, the hanging in runs R1/R2/R3 on rail and tapes, motes); `hall.update(sub.t, cin)` every sub-frame; `hall.addWork(plan, panelId, opts)`, `hall.addBorders(run, { x0, x1, bands, skip })`, `hall.hangLabel(lab, panelId, x)`, `hall.linenOf(run)`, `hall.motes(box)`. `PANELS`, `RUNS`, `HANGING` (0.50 m, borders 0.08, hem y 1.30), `panelFrame`, `panelPoint`, `panelSurface`, `panelAt`, `squareOn`, `hallPlace('title' | 'sampler' | 'frame')`, `FRAMINGS`. The dawn: `initDawn(clock)` in setup, `dawn(t)`, `DAWN_STEPS` (each step keyed to a sung word; move a step by its word there), `sunAt(p, t)` and `irrAt(p, n, t)` in JS, `hallGrade(cin, t, { meter: { p, n } })` (exposure from the light on the subject), `HALL_U` / `HALL_GLSL` (`sunMask`, `hallIrr`, `hallSpec`, `hallTrans`, `hallKey`, `hallFog`), `wlLit(material)`.

### Re-render
`npx tsx render/frames.ts --video life-3d --at 2.0,6.0,8.5,11.0,14.0,16.5 --out <dir>` (intro), `--at 17.5,20.6,21.9,24.9,26.2,29.7,32.2,33.8,34.9,35.4,38.9,40.6,44.1 --out <dir>` (v1); add `--w 1080 --h 1920` for 9:16. For long runs build a snapshot (`npx vite build --outDir <scratch>/dist`, `npx vite preview … --port 5251`) and pass `--base http://127.0.0.1:5251`.

## B · V2 + CH1 (builder B)

Files: `sections/v2.ts`, `sections/ch1.ts`, `sections/v2-panel.ts` (Panels 1 and 2 as stitch plans), `sections/b-time.ts` (word times), `sections/b-shot.ts` (region framing, the exposure meter), `heroes/wl-figures.ts` (THE STITCHED PEOPLE). Words: `copy.ts` › `SHARED.panels.bombs`, `SHARED.panels.war` (captions, tags, label) and B's block (`B_PANELS`: the war caption's split round WAR).

### Shots
| time (word) | file · shot | what | constants |
|---|---|---|---|
| 44.62 (section) | v2 · S1 | Panel 1, 1945: HERE TWO BOMBS END A WAR, two bombs over two towns, two soldiers walking home (9:16 trucks along the caption at an even pace, 26 px/frame) | `R_1945`, `R_1945b`, `R_1945_P`, `R_1945_RAMP` |
| "H-bomb" 47.84 | v2 · S2 | 1952: on "second" the second sun stitched (cloud, then the sun), held on the island; a cut on "shore" to the ship, THESE MEN WONDER AT A SECOND SUN (9:16, sweep 7: the tall frame cut THESE and SUN, so it trucks east as the caption is stitched, from THESE at the frame's west edge to SUN at its east, framed on the hanging and seen 38° from the east, 22 px/frame at most) | `SECOND_DUR`, `WONDER_CAP_DUR`, `R_ISLAND`, `R_SHIP`, `SHIP_TRUCK_P` (9:16: `ramp`, `edge`, `yaw`; the ends come from the caption's stitched bounds), `CUT` |
| "Anyone" 52.82 | v2 · S3 | Panel 2, the war stitched in advance; the caption stitched as sung, WAR on "war"; the follow is one steadied path that comes to rest on the caption (9:16 on WAR; sweep 7: framed on the hanging, seen 36° from the west, 24.6 px/frame at most) | `CAP_A_LEAD`, `WAR_DUR`, `CAP_B_DUR`, `R_FOLLOW` (`steady`, `taps`), `SETTLE_*` (9:16 `SETTLE_P.steady` / `taps`: the follow averaged wide and dense, so it glides at one pace), `ANGLE.ps3` |
| "They were right" 58.58 | v2 · S4 | THE FIRE ("fire,"), a cut on "the" to THE FALLOUT ("fallout,"), a cut on the third "right" to THE DEAD ("dead"), each held; THE DEAD is framed near on its tag with the dead lying under it (9:16 its own width and height in the frame) | `TAG_DUR`, `R_FIRE`, `R_FALLOUT`, `R_DEAD`, `R_DEAD_P`, `R_DEAD_P_TOP` |
| "They were only wrong" 65.42 | v2 · S5 | 16:9 opens on the whole war caption (HERE COMES THE NUCLEAR WAR / AS ANYONE COULD SEE) and pushes evenly onto WAR (9:16 from WAR's line); a needle lifts its stitch on "decide" | `NEEDLE_IN`, `LIFT_WINDOW`, `R_WORD_A_L` (16:9 start), `R_WORD_A/B`, `WORD_RAMP` |
| 86.94 (pickup) | ch1 · L1 | Panel 2 wide; WAR drawn out. 9:16 (sweep 7): framed on the hanging (it was a band over a bare wall), 36° from the west, trucking slowly from HERE at the frame's west edge to WAR at its east as WAR is drawn out (8.4 px/frame) | `WAR_OUT`, `R_WIDE`; 9:16 `P_WAR` (`yaw`; `edge`: the linen beyond HERE and WAR at the frame's edges) |
| "breath" 90.62 | ch1 · L2 | close on the caption; the rest of it drawn out; holes and ink left. 9:16 (sweep 7): framed on the hanging, cut round to 36° from the east, trucking slowly west from WAR at the frame's east edge to HERE at its west as the rest is drawn out (8.3 px/frame) | `CAP_OUT_DUR`, `R_CAP`; 9:16 (sweep 7) `P_CAP` (`yaw` −36: cut round from the east, trucking west with the needles; `edge`) |
| "We can un-write" 94.26 | ch1 · L3 | missiles drawn out; HERE THEY UN-WRITE …; the long table, HERE THEY TALK FOR FORTY YEARS; the hotline | `MISSILES_OUT_DUR`, `UNWRITE_DUR`, `TALK_AT/DUR`, `HOTLINE_AT/DUR`, `R_SEA`; 9:16 (sweep 7) `P_UNWRITE` (`yaw` 40, `lead`, framed height `h1`, centre `top0`→`top1`, `edge`, `bal` = where the frame sits in the room the captions leave, `settle` s after the last stitch: framed on the hanging 40° from the west, one slow move east from HERE THEY … that eases back a little and settles with the un-write caption whole, held; 6.5 px/frame) Sweep 7: the table is stitched first, then both coasts' negotiators behind it, then its caption (`TALK_ORDER`, stitch-order.ts). |
| "If we lift up our voice" 97.64 | ch1 · L4 | the dead drawn out of the border, the living stitched with hands raised by "voice" (9:16: held still at panel-x 4.55, two voices large, the hem just over the lyric tape) | `DEAD_OUT_DUR`, `VOICES_LEAD`, `R_BORDER`, `L_BORDER_TOP` (16:9), `P_BORDER` (9:16 `x`, `portraitW`, `top`); v2-panel `VOICE_H`, `VOICE_ARM`. Sweep 7: the cloth comes down to just over the read-along (no band of bare wall), 9:16 nearer |
| "Where there's life" (2nd) 100.38 | ch1 · L5 | HERE THEY SIGN, HERE THEY COUNT EACH OTHER'S MISSILES; a walnut banderole laid, then AND THERE WAS NO NUCLEAR WAR couched on it in bold gold | `SIGN_AT/DUR`, `COUNT_AT/DUR`, `BAND_AT`, `AFTER_AT/DUR`, `R_SIGN` → `R_AFTER` (9:16 `hangRegion` at `P_AFTER.x`); v2-panel `P2X.after`, `GOLD_BAND` Sweep 7: the signers sit on chairs (v2-panel `P2X.signBack`, wl-figures `stool()`); order `SIGN_ORDER`; 9:16 framed on the hanging (it was a band across the middle of the tall frame). |
| "It's not over" 103.84 | ch1 · L6 | the museum label under Panel 2, held | `LABEL_X` |
| "Rise" 107.96 | ch1 · L7 | the pull back along the hall; the dawn's second step. Sweep 7 (window 9, critic-w2 #3: it ended on ~65% blank wall): it ends by the wall at the hanging's height looking west along it, the chronicle filling the upper half and receding to the east window's light, the exposure eased down a third of a stop so the linen keeps its colour; one eased glide (16:9 6.5, 9:16 10.2 px/frame, no kinks) | `RISE_FROM`, `RISE_TO` (16:9 end `pos`, `target`, `fov`), `RISE_TO_P` (9:16 end, its own `fov`), `RISE_EXPOSURE` (the end's exposure trim, eased in with the move; 1 = the meter's), `RISE_PACE` (`end` the hold before "And"; the screen-speed warp `p`, `b` fit the old end out in the hall: `on` false in both aspects now, refit before turning it on) |
| "And win" 114.18 | ch1 · L8 | macro: city B whole, the holes and ink of the flames that never burned, in the sun's first raking light | `R_HOLES` (set from the fire's bounds) |

### Recipes
- **Move a hit:** every time is a word from `b-time.ts` (`v2Times`, `ch1Times`) plus a named constant at the top of the section file.
- **Change a caption:** `copy.ts` › `SHARED.panels.bombs` / `.war`; the war caption's split follows `SHARED.panels.war.fate` automatically.
- **Move or redraw a motif:** `v2-panel.ts` (`P1`, `P2X` hold every position, panel-local metres). Ids say what is scheduled or unpicked: `war.*` (the fate), `work.*` (the work), `p1.*`, `p2.*`.
- **Re-frame a shot:** the `R_*` regions (panel-local centre and the size that must fit above the lyric tape); `b-shot.ts › regionPose` handles both aspects.
- **9:16 is one beat per frame** in ch1's L3–L5: the `P_*` regions and `P_CUT` / `P_VOICE_HOLD` at the top of `ch1.ts` (the un-write caption in the unpicking's own framing `R_CAP2` → a cut to the table `P_TABLE`, held; the voices → the counting; L5 opens on the gold caption alone, its banderole laid and the gold couched in it).
- **HERE A HOTLINE IS STRUNG** sits on two short lines west of the un-write caption: `P2X.hotlineCap`.
- **Change a shot's angle:** `ANGLE` at the top of `v2.ts` / `ch1.ts`: degrees off square-on, + from the west (the cloth recedes east), − from the east (sweep 7: 22° on every cloth shot, as v1's; they were 7-17°). `apK` / `papK` open the lens with the eye's distance (b-shot `apK`: the aperture as a share of it), so the near and far cloth soften and the region's centre stays sharp; 0 closes it to the old 0.0018. `regionPose`'s `yaw` moves the aim toward the near side so the frame's edges land where the square-on shot's did. In 9:16 a region keeps half its width (`portraitW`).
- **9:16: frame the hanging, not the wall** (sweep 7): `b-shot.ts › HANG_P` (`y`, `h`: the hanging's centre and the height that sets the distance; `top`: where its centre sits down the tall frame, the rail at the top, the hem just over the read-along) with `hangRegion(panel, x)` + `hangOpts()`; `hangEdges(cin, yaw)` gives where the frame's west and east edges meet the cloth (the ship's truck uses it). Used by v2's ship and S3 follow and ch1's L1, L2 and L5 in 9:16. `hangAt(panel, x, h)` + `hangAtOpts(top)`: the same framed a little looser (`h` m of height, its centre `top` down the frame), ch1's L3; `hangEdges(cin, yaw, pfov, h)` takes that height.
- **The ink under the unpicked war:** `GHOST_INK` in `ch1.ts` (the un-write caption is stitched over it).
- **The stitcher's lamp (OFF; sweep 7 tried it for Light and didn't land it):** wl-light `setHallLamp` / `lampAt` (a warm point source every wl shader, the meter and the gold's glints read; `setHallLight` turns it off each sub-frame). v2 places it per shot from `lampSubject()` with `LAMP` (`k` 0 = off); A/B without editing: `?wllamp=k,dx,dy,out[,amb,ex,warm]` (e.g. `npx tsx render/frames.ts … --q "&wllamp=1.2"`): `amb` 1 leaves the lamp out of the exposure meter (`lampAt`'s `metered` false: it lights over the hall's exposure), `ex` then trims that exposure, `warm` 0-1 is its colour from white to the flame (`lampColour`). Its colour is `LAMP_COL` (wl-light; `lampColour` with the `warm` param). Findings in docs/progress/mv/sweep7/19.md › windows 6 and 7.
- **Look at a plan without the browser:** import it in a scratch tsx script, `planToSVG(plan)`, `rsvg-convert`.

### wl-figures API (summary; the full header is in the file)
`figure({ role, pose, phase, id, height, facing, seed, detail, hold, colors, outlineOnly, ink })` → plan + anchors (mouth, eye, head, top, hand, farHand, feet, hip, holdTip); roles `ROLES`; poses `pose(name, phase)`; `banderole`, `flipbook`, `place`, `merge`, `asInk`; props: airliner, fuselage, cloud, waves, destroyer, depthCharge, torpedo, submarine, house, bust, horse, rider, tree, town, flames, sun, island, secondSun, bomb, missileArc, longTable (`drop`), teletype, treaty, ballotBox, pillarBox, tub, tennisNet, dartboard, poleBanner, procession (`EVERYONE`); `planToSVG` / `drawPlan2D` previews. Types (`P2`, `Stitch`, `StitchPlan`) are wl-stitch's, re-exported.

### Re-render
`npx tsx render/frames.ts --video life-3d --at 45.8,48.1,49.2,50.8,53.1,57.4,60.2,61.5,64.0,65.8,69.9,71.4 --out <dir>` (v2), `--at 87.4,91.0,94.9,97.4,99.6,100.9,104.3,108.4,110.5,114.7,117.7,121.2` (ch1); add `--w 1080 --h 1920` for 9:16.

## C · V3 + ALONE + CH2 (builder C)

Files: `sections/v3.ts`, `alone.ts`, `ch2.ts` (the shots), `sections/v3-panel.ts`, `alone-panel.ts`, `ch2-panel.ts` (Panels 3, 5 and 6 as stitch plans, timeless, with their word-keyed schedules `panel3Sched` / `panel5Sched` / `panel6Sched`), `sections/c-time.ts` (word times, by line and word text), `sections/c-stage.ts` (`CStage`: the hall, each panel's StitchWork, D's borders, the stepped time-lapse, the metered grade; `frameRect` / `backPose` cameras; `poseNeedle`; the lectern), `sections/c-hanging.ts` (the other panels on C's halls for the wide shots), `sections/c-plan.ts` (geometry, `Sched`, holes so no fill lies under another: `cutHoles`, `silhouette`, `houseHoles`, `relay`). Words: `copy.ts` › `SHARED.panels.b59`, `.alone`, `.voices` (captions, votes, scrolls, banners, labels) and C's block (`C_V3`: the boat's and ship's names, A NUCLEAR TORPEDO; `C_ALONE`: the letter's head and its line; `C_CH2`: HERE THEY COME OUT OF THEIR HOUSES and the groups' names).

### Shots
| time (word) | file · shot | what | constants |
|---|---|---|---|
| 121.54 (pickup "Cuban") | v3 · ship | the destroyer on its Bayeux sea; HERE DEPTH CHARGES FALL ON A SUBMARINE on "Cuban Missile Crisis,"; the drums sink one under the other from "Missile"; the bursts and a camera kick on "Crisis," | `FRAMES.ship`, `KICK`, `KICK_TAU`; v3-panel `FALL`, `BURSTS` |
| "Crisis," + 1.05 | v3 · sub | a short, slow move along the cut-away submarine to the bow tube; the warhead and A NUCLEAR TORPEDO on "nuke:" | `SUB_CUT_AFTER_CRISIS`, `FRAMES.sub` |
| "three" 125.48 | v3 · rule | the three officers and HERE THREE OFFICERS MUST ALL AGREE TO FIRE (9:16: two holds under the caption, a cut on "had") | `FRAMES.rule`, `HOLD_PUSH` |
| "Two" 128.46 | v3 · launch | LAUNCH on "said", LAUNCH on "launch." (banderoles up through the hull into the sky) | `FRAMES.launch` Sweep 7: the second banderole stands lower (v3-panel `P3.scrolls`), clear of the caption's THREE. |
| "said" (2nd) 130.46 | v3 · no | the third officer's arm stitched up on "no.", NO; held on the hand; a cut on "One voice," to AND NOBODY FIRED beside it, held | `NO_CUT_WORD`, `FRAMES.no` |
| "here" 132.30 | v3 · hall | a cut to the hall at eye level along the hanging toward the crossing screen and the east window, one slow push (the dawn's third step), exposed down so the window doesn't wash it out | `HALL_PUSH`, `HALL_END`, `HALL_EXPOSURE`, `HALL_BLOOM` Sweep 7: the lens close by the north wall at the hanging's height (`HALL_END`), the chronicle receding from the near left, `HALL_APERTURE`. |
| 135.12 (pickup "Wouldn't") | alone · row | one slow truck along the houses to "alone,"; IS IT ONLY ME? worked one after another; the caption | `FRAMES.row`; alone-panel `P5.houses`, `P5.scroll` |
| "alone," 143.20 | alone · back | a cut to the back: knots, the mirrored work, ONE THREAD from window to window (wl-stitch backThread); a small museum label on the back of the cloth over the last houses, PANEL 5 · SEEN FROM BEHIND / One red thread joins every house. (top of the frame, both aspects); held still on it to "so", then one slow truck back up the row along the thread | `ROUND_LAND`, `BACK_TRUCK_WORD`, `BACK_LABEL` (x, y, w, body), `FRAMES.back`; words `C_ALONE.backLabel`; alone-panel `panel5Back` |
| "Twenty" 148.68 | alone · sign | the letter (its head on "Twenty"), the signatures faster and faster to "names", the pull back; HERE OVER A THOUSAND … on "thousand". 9:16 (mv-sweep-3): the cloth in the frame's middle over the read-along, and the move trucks from the letter to the field, landing on WHO BUILD AI SIGN THEIR NAMES whole (the left edge in the gap after THOUSAND; it cut the caption at both edges) | `FRAMES.sign` (9:16 `b`: move its x and width together, or the edge lands in a word); alone-panel `SIGN_POW`, `P5.sigs`, `P5.field` Sweep 7: every name stands apart in its row and column (alone-panel `SIG_SHAPE`, `SIG_CELL`: the loops' heights, the size in the cell, the jitter, the stroke). |
| "Asking" 155.56 | alone · label | Panel 5's label on a lectern before the screen (9:16: the card edge to edge, drifting down it). Sweep 7: the lectern is honey oak with its grain and softened edges, the card standing on a brass ledge; 16:9 reads it from a little below square-on | `LECTERN_AT`, `LABEL_VIEW`; c-stage `LECTERN_LOOK`, `lectern()` |
| "You're" 161.06 | alone · reveal | the screen in the sun from behind (ramped from 0), the one thread's shadow joining houses and signatures; a walnut band laid on "You're not", THEY WERE NOT ALONE couched in bold gold on it on "alone!" (its own work: no back threads); one slow push from the screen to the houses and the gold (9:16: one slow, even pan along the band, near, the cloth in the tall frame's middle just over the read-along, ending on NOT · ALONE whole), metered on the gold, no sunlit air | `BACKLIT`, `REVEAL_FROM`, `REVEAL_END`, `REVEAL_EXPOSURE`, `FRAMES.gold` (9:16), `GOLD_PAN_RAMP`; alone-panel `P5.gold`, `P5.goldGround`, `GOLD_W` |
| 163.04 | ch2 · houses | four houses, a person stepping out of each on "Where there's life, there's hope"; HERE THEY COME OUT OF THEIR HOUSES | `FRAMES.houses`; ch2-panel `P6.houses` |
| "Where" (2nd) 166.68 | ch2 · forms | the needle works east walker by walker, each a step on in the stride (the stitched flipbook); 9:16 opens on the tail's first walker as it is stitched (mv-sweep-3: it opened east of the needle on bare linen) | `FRAMES.forms`; ch2-panel `needleTimes`, `P6.x0` |
| "We" 170.26 | ch2 · find | HERE THEY FIND EACH OTHER on "un-write"; each group's name as it's finished | `FRAMES.find`; ch2-panel `groups()` |
| "If" 173.64 | ch2 · voice | the head's poles rise and the banners are worked on "lift … voice"; HERE THEY LIFT UP THEIR VOICE; a still frame (`KICK_PUSH` 0). Sweep 7: the banners hang under the caption's band (the outer two lay under its letters) | `FRAMES.voice`; ch2-panel `P6.poleRise` (keep each banner's top under `P6.capY0`), `P6.banner` |
| "Where" (3rd) 176.34 | ch2 · label | Panel 6's label on the wall under the procession (in shade) | `LABEL_X`, `LABEL_EXPOSURE` |
| "It's" 179.72 | ch2 · edge | the working edge: walkers only in ink; the needle stitches the next one ("not over, not done") | `FRAMES.edge`; ch2-panel `P6.inkN` |
| "Rise" 183.82 | ch2 · hall | low along the procession, craning up and back on the held "humanity" (9:16 its own eyes nearer the wall on a longer lens: the procession across the tall frame) | `HALL_WIDE` (`a`, `b`; 9:16 `pa`, `pb`) |
| "win" 190.36 | ch2 · win | the banners in full sun | `FRAMES.win` |

### Recipes
- **Move a hit:** every time is a word from `c-time.ts` (`v3Times`, `aloneTimes`, `ch2Times`); a panel's stitching windows are in its `panelNSched(T)` (`[id prefix, t0, t1]`); shot cuts are in each section's `shots()` with `CUT_LEAD`.
- **Re-frame a shot:** `FRAMES` at the top of each section file: `[centre x, centre y, width, height, yaw°, pitch°]` on the panel (panel-local m), `land` (16:9) and `por` (9:16), start `a` and end `b`. `frameRect` keeps the bottom quarter clear for the read-along line (`room`).
- **Move or redraw a motif:** the layout constants at the top of each `*-panel.ts` (`P3`, `P5`, `P6`). The people and props are wl-b's (`figure`, `submarine`, `house`, `poleBanner` …); `groundsStopShort` / `houseHoles` / `cutHoles` keep any fill from lying under another.
- **Change a word:** `copy.ts` (SHARED for captions, votes, scrolls, banners, labels; C's block for the boat's and ship's names, the letter, the houses' caption and the groups' names). Panel text is fitted to its box by the kit; check with qa-fit.
- **The signatures:** how many (`P5.sigs`), where (`P5.field`), how fast (`SIGN_POW`: bigger = slower at first, faster at the end).
- **The reveal's strength:** `BACKLIT.after` (the sun through the linen and the thread's shadow; 1 = physical); the thread itself: `panel5Back` (madder, width 0.003).
- **The other panels in the wide shots:** `c-hanging.ts` (looked up by name; a missing panel is skipped).
- **Exposure:** every shot meters on its subject (the cloth or the label: `METER_N`); a label in a sun patch: move it (`LABEL_X`, check with `sunAt`) or lower `LABEL_EXPOSURE`.

### Re-render
`npx tsx render/frames.ts --video life-3d --at 122.0,123.2,125.2,125.9,127.5,129.4,131.1,132.3,132.7,134.3,134.8 --out <dir>` (v3), `--at 135.5,136.4,138.6,143.5,147.0,149.0,150.9,153.4,157.3,159.3,162.0,162.7` (alone), `--at 163.5,167.2,170.8,175.6,176.8,180.2,184.3,186.8,190.2` (ch2); add `--w 1080 --h 1920` for 9:16. QA: `npx tsx render/qa-fit.ts --video life-3d --from 121.5 --to 190.9` (and `--w 1080 --h 1920`). With other builders saving, render from a snapshot (`--base http://127.0.0.1:<port>`, see the brief).

## D · BRIDGE + PRAYER (builder D)

Files: `sections/bridge.ts`, `sections/bridge-panel.ts` (Panel 7's stitch plan), `sections/prayer.ts`, `sections/prayer-sampler.ts` (the sampler's design on the counted grid), `sections/prayer-frame.ts` (the glazed frame, the glass and its dust, the sun-fade), `sections/d-label-shot.ts` (Panel 7's label and the shot that reads it, shared by both sections), `sections/d-time.ts` (every word time by text). Heroes: `heroes/wl-label.ts`, `heroes/wl-border.ts`. Words: copy.ts › `SHARED.panels.life` (Panel 7's captions and label), `SHARED.panels.sampler` (the verse, WROUGHT BY…, the label), D's block › `LABEL_KIT`.

### Bridge · 190.88–216.72 (Panel 7, p7 = x 36.5–42.5 on the north wall)
| time (word) | shot | on screen | constants |
|---|---|---|---|
| 190.88 → "Live" | B0 | HERE THEY SPEAK UP, WRITE AND VOTE: two talking, a letter posted, a ballot cast (the caption's order); the talkers by "up", the letter and ballot by "done" (192.38); a slow push (9:16: a cut after "up" to the letter and ballot). Sweep 7: the voter's hand grips the ballot as it goes into the slot (it hung hidden at the box's side, gripping nothing) | `VIEW.speak/speakB`, `cuts9`; bridge-panel `VOTE_ARM` Sweep 7: the mother's letter stands in the pillar box's slot, her hand over the box gripping its edge (bridge-panel `LETTER`: it was held at the cap beside the slot); the voter grips his ballot (`VOTE_ARM`). |
| "Live" (194.90) → "Let" | WALK | 16:9: one slow walk east along the panel (no whips): AND THEN THEY LIVE WELL couched in gold to "well!" +0.4, then bath time ("Bathe"), reading ("read"), tennis ("play": the ball's flight), teaching ("teach,"), singing ("sing") pass the frame's middle as each is sung and stitched; it settles on the pub ("Laugh"), leans to the board from "pint"; the dart lands on "darts" in a still frame. 9:16: one vignette per frame, a clean cut on each word | `WALK` (keys: word + dt → panel-x), `LEAN`, `CUT`, `VIEW.*`, `cuts9` Sweep 7: the bath's tub before the children (`BATHE_ORDER`), the children cut at the tub's rim with the water on it, so they sit in it (bridge-panel `TUB`: they were cut 4 mm over the rim and sat on the tub); the pub's table on "Laugh", the friends behind it on "friends", the pints on "pint" (`PUB_ORDER`). |
| "Let" 209.92 → "doing" | FAR | 16:9: the wall from the east, every vignette receding in the sun, held (a slow push) | `PULL`, `PUSH` |
| "doing" 211.58 → "Not" | FINDS | the homework, the kitchen dance (no shelf of plates: it read as balls), the old man and his cat, and beside them IT, the last panel's AI, only drawn in ink (it inks itself on "comes"), so HERE IT FINDS THEM DOING HUMAN THINGS has its IT; the caption stitched in this shot (9:16: from "Let", then a cut on "human" to the old man, his cat and IT) | `FINDS_STITCH`, `VIEW.finds/findsB`, `IT_INK`; bridge-panel `FINDS_IT`, `KITCHEN_PLATES` Sweep 7: the homework child sits on a chair (`HOMEWORK_CHAIR_BACK`, bridge-panel.ts). |
| "Not" 213.92 → "in" | SHEEP | the frightened sheep in the lower border, in the shade just east of the sun patch's edge (Panel 7 x 5.0; the people in the sun beside them), a slow push | `SHEEP`, wl-border `BORDER_PANEL.p7` |
| "in" 215.52 → 216.72 (and on into the prayer to ≈218.0) | LABEL | a cut to Panel 7's label (Lewis), held (9:16: the whole card, filling the width) | d-label-shot `P7_LABEL_X`, `HOLD0`, `READ9_SPLIT` (off) |

### Prayer · 216.72–240.10 (the sampler on the south wall, x 37.5; then E's frame)
| time (word) | shot | on screen | constants |
|---|---|---|---|
| 216.72 → "May" −0.34 | P0 | Panel 7's label held (same camera as the bridge's last shot) | `CUT_LEAD` |
| "May" 218.32 → "Fade" 226.20 | P1 | the sampler between its windows; the verse cross-stitched word by word as sung (ids `sampler.w.00`…), the needle at the working cell; slow push to the verse (both aspects open near, the sampler centred clear above the read-along: 9:16 about three quarters of the width, 16:9 a quarter; it opened as a tiny frame on a bare wall) | `OPEN` (`d`, `ty`; `d9`, `ty9` for 9:16), `WORD_MIN/MAX` |
| "Fade" → "And" 229.58 | P2 | locked-off time-lapse: line 4 on its words, then from "forgotten" one slow day: the east window's patch slides across once, swelling in and out (`LAPSE_AZ`, `LAPSE_ALT`, `LAPSE_SUN`, `LAPSE_SWELL`), the rest is finished (`RUSH`), the colours fade (the kit's `w.fade`, to `FADE_END`), dust on the glass (`DUST_END`); exposure × `LAPSE_EXPOSURE`. Never more than one day per `DAY_MIN` s: each day is a swell of light (photosensitive safety; six days in 1.5 s flashed ~4 times a second) | `DAYS`, `DAY_MIN` |
| "And" 229.58 → "But" −2.75 | P3 | tilt down the faded verse to the house, the family, their dog, the apple trees, WROUGHT BY ALL OF US WHO WARNED | `LABEL_LEAD` |
| → "But" 236.36 | P4 | the sampler's label ("Its colours have faded in the sun, as its makers hoped") | |
| "But" → 240.10 | P5 | E's frame, macro on the IF's first stitch (`anchor('ifStart')`): `pierce` 0→`PIERCE_MAX` from "not" (236.80) over `PIERCE_DUR`, `pull` 0→1 from "nothing." to the key change's hit (239.26, the first band onset after "nothing."), the gold I is couched as the thread is drawn and is whole on the hit (`stitch.if` → `FRAME.ifSplit` from `I_FROM_PULL` of the pull; E's final starts from the same constant); the lens holds through the hit as the dawn floods (A's step 5; no kick, no pull back: `MACRO.reveal` false); E's final cuts in at 240.10 | `MACRO`, `MACRO_AP`, `HIT_KICK` (0) |

### wl-label (the museum labels; everyone uses it)
- `await WlLabel.create(cin, { label, id, width?: 0.30, height?, body?: 0.0085, medium?, res? })` → `lab.set({ pos (wall point behind the card), yaw?, … })`; `lab.w/h`, `lab.face(u, v)`, `lab.normal()`, `lab.frameOn({ fov, aspect, fill?, offset?, box? })`, `lab.blockAt(k)` (0 heading, 1 the title = the AI line, 2 object line, 3.. paragraphs; a label with no `ai`: 0 heading, 1 object line, 2.. paragraphs).
- **The card's layout (sweep 7, critic-w2 #1):** the cards were paragraphs (up to ~90 words held 2-5.5 s under a sung line). Now the label's `ai` line is the card's large TITLE right under the heading (`LABEL_TITLE` in wl-label: `k` × the body size, `weight`, `lineHeight`, `before`), the one line a viewer must read at speed; the object line and at most two short lines are the small print. **Recipe, change a card's words:** `copy.ts` `SHARED.panels.<panel>.label` (`ai` = the title, `lines` = the small print). Keep the title readable in about half the hold and the whole card about one glance (the holds are in the `Label` doc in copy.ts); a 9:16 framing that indexes blocks (`ai.ts` `LABEL_BOX`, `alone.ts` label steps, `d-label-shot.ts` `readBlocks`) follows the block order above.
- `await titleBoard(cin, { width?: 1.0, height?: 0.7 })`: SHARED.title plus `LABEL_KIT.titleFoot`.
- `hall.hangLabel(lab, panelId, x)` hangs it at `LABEL.sill` (0.95 m to the top). Lit by the hall's analytic light (HALL_GLSL), the stock matched to the lime-wash's albedo; in a shot that READS a label, meter on it (`hallGrade(cin, t, { meter: { p: lab.face(), n: lab.normal(), k: 1, key: 0.5 } })`) and call `labelGrade(cin)` right after (no bloom or halation: their glow off the stock greys the ink).
- One type size per card; every block laid out with kit/fit.ts (qa-fit reports `life/<sec>/label/<k>`).

### wl-border (the borders, data)
- `borderPlan({ band: 'lower'|'upper', x0, x1, y0, h, specials?, goldThread?, edge?, seed? })` → a StitchPlan (wl-stitch schema; ids `border.<band>.<k>.<motif>.*`). Bars anchored at x = 0, so stretches tile.
- `BORDER_PANEL[panelId] = { lower, upper }`: the specials per panel (panel-local x): p2 a 'blank' span for B's dead, p4 'dogLion', p7 'sheep', one callback per panel up top ('ice', 'nest', 'wire', 'reactor', 'ladder', 'chip').
- `motifPlan(id, { x, y0, h, flip?, phase? })` one motif; `drawPlan(c, plan, view)` a Canvas2D preview.

### 9:16 (director round 2)
- One vignette at a time fills the tall frame's width: `VIEW[*].x9/w9` in bridge.ts; the cloth's hem at `HEM9` of the frame, the lyric tape just under it.
- Captions wrap narrow over their own vignette in 9:16: `CAP9` in bridge-panel.ts (centre, width). The first, the pub's and the last captions are stitched in two halves there, split after `BRIDGE_COPY.speakSplitAfter / pubSplitAfter / findsSplitAfter` (copy.ts, D block; no new words), ids `life.speak.vote.cap`, `life.pub.game.cap`, `life.finds.human.cap`. `panel7(portrait)` builds the plan per aspect.
- Labels are printed narrower in 9:16 (`LABEL_W` in d-label-shot.ts) and held whole, filling the width, the card's top at `TOP_FRAC` of the frame so the lyric keeps the bottom (`readBlocks` with one group). `READ9_SPLIT` (d-label-shot.ts, off since round 3) reads a group of blocks at a time instead, cutting at `READ9_SECOND` (d-label-shot.ts and prayer.ts); it read as the same card leaping up in one frame, so only use it for a card too tall to hold whole.

### Recipes
- **Move a hit:** every hit is a word in `d-time.ts` (`dTimes(ctx)`, fallbacks in `FB`); the lead/lag constants are at the top of `bridge.ts` / `prayer.ts`.
- **Change a caption, a label line, a sampler line:** copy.ts › `SHARED.panels.life` / `.sampler` (the director's); the sampler's verse must keep 26 words in the order they're sung (its words key to the sung words one to one). Labels and the sampler are built at load: reload.
- **Move a vignette or re-pose a figure:** `bridge-panel.ts` (`P7.v` stretches; each vignette's function; `clipAbove` keeps only what shows above a table or the bath water), then the camera's `VIEW` in `bridge.ts` (`TOP16`/`TOP9` set where the cloth sits in the frame; `KEY` the exposure meter's key).
- **Retime the stitching:** the `work.schedule(...)` calls in `bridge.ts` / `prayer.ts` setup (by id prefix).
- **The time-lapse:** `DAYS` (keep it at 1-2: `DAY_MIN` guards it), `LAPSE_SWELL`, `LAPSE_AZ`, `LAPSE_ALT` (the east window's patch), `FADE_END`, `DUST_END` in `prayer.ts`. Check the light with `ffmpeg -i clip.mp4 -vf "scale=64:-1,signalstats,metadata=print:key=lavfi.signalstats.YAVG" -f null -` on a clip of 226.6-230.2: one smooth swell, never three up-downs in a second.
- **Re-render:** `npx tsx render/frames.ts --video life-3d --at 191.3,195.6,198.5,200.2,203.5,208.9,212.5,214.5,216.3 --out <dir>` (bridge) and `--at 219.5,222.5,227.5,228.6,231.0,233.0,235.0,237.0,238.8,239.5 --out <dir>` (prayer); add `--w 1080 --h 1920` for 9:16. For long runs build a snapshot (`npx vite build --outDir <dir>/dist`, `npx vite preview --outDir <dir>/dist --port 5254`) and pass `--base http://127.0.0.1:5254`.
- **Text QA:** `npx tsx render/qa-fit.ts --video life-3d --from 190.8 --to 240.1` (and `--w 1080 --h 1920`).

## E · AI + FINAL + OUTRO (builder E)

Files: `sections/ai.ts`, `sections/final.ts`, `sections/outro.ts`, `sections/e-time.ts` (every word time, by line and word text), `sections/e-hanging.ts` (every panel the builders export, added to the final's hall in its morning state), `sections/e-card.ts` (the end card), `sections/e-sun.ts` (the sun's disc drawn hot for the outro), `heroes/wl-frame.ts` (THE LAST PANEL ON ITS FRAME), `heroes/wl-frame-plan.ts` (the panel as a stitch plan, ids below), `heroes/wl-frame-art.ts` (the panel's composition in cm: layout, the sunrise, IT, the stand-in horseman). Words: `copy.ts` › `SHARED.panels.last` (caption, IT, thesis, IF, label, THE REST IS NOT STITCHED YET), `SHARED.endCard`, and E's block (`E_FRAME.notes`: the designer's notes GOLD / WALNUT / DO NOT STITCH; `E_OUTRO.card`).

### Shots
| time (word) | file · shot | what | constants |
|---|---|---|---|
| 71.67 (section) | ai · east | the frame before the great east window, grey light; the lyric over the glass | `EAST` |
| "race" 72.64 | ai · race | the racers half stitched; HERE THEY RACE TO BUILD AN AI SMARTER THAN US inks itself | `INK_DUR.caption`, `CUT.race`, `RACE_STITCH` |
| "AI" 73.76 | ai · it | IT draws itself in ink (mask, eyes, arms, scroll); DO NOT STITCH beside it | `INK_DUR.it`, `CUT.it` |
| "Build" 75.86 | ai · thesis | IF ANYONE BUILDS IT, EVERYONE DIES inked across the top; 16:9 (sweep 7) near and a little from the west: the IF whole by the rolled left edge, the thesis large, the race below it running off east, the borders' callbacks above (it was the whole frame square-on: much blank linen, the thesis small and pale); a slow push. 9:16 (sweep 7, pass 4): the same idea in the tall frame, nearer and 32° from the west, so the cloth recedes east and fills the frame's middle: the inked IF whole at the near (left) side, ANYONE BUILDS IT, / EVERYONE DIES whole beside it, the race receding under it, the borders above (it was the whole panel square-on, a thin band between the window and the bench) | `INK_DUR.thesis`, `CUT.thesis`, `THESIS_L` (16:9) / `THESIS_P` (9:16): aim `x`/`y` on the cloth, the frame's width `w` at the aim, `fov`, `yaw` from the west, `push` |
| "But" 79.16 | ai · macro | IT up close: only ink, not one stitch; its scroll above the tape | `CUT.macro` |
| "yet," end 81.81 | ai · label | the museum label on its stand (`LABEL_KIT.lastMedium`); 9:16 frames its printed text whole, filling the width (sweep 7: the card is a title and two short lines) | `LABEL_LIFT`, `LABEL_EXPOSURE`, `LABEL_BOX` |
| "decide" 83.88 | ai · needle | the inked IF whole, its sun round it, the needle threaded with gold parked right of it, held to the chorus | `CUT.needle`, `NEEDLE_L` (16:9), `NEEDLE_P` (9:16), `FRAME.needle` (wl-frame: the needle's place) |
| 240.10 (section) | final · hall | the film's first image's axis in full morning: low over the floor down the hall to the great east window and the frame; one slow push over the key change's tail (the hit is D's, 239.26). Sweep 7: the eye just east of the crossing screen on a longer lens, so the frame on its trestles against the window is the subject (from the west end it was an empty floor, the frame a speck in haze behind the screen's post) | `HALL_EAST` (from, to), `HALL_LONG` (width at the frame per aspect, lift, air) |
| "Where" 241.86 | final · chron | the whole chronicle along the north wall in the sun, from Panel 2 at the near edge to the far end; one slow push along it (9:16 on a longer lens nearer the wall: the hanging's near end about half the tall frame) | `CUT.chron`, `CHRON` (`l`, `p`: from, to, target, fov; `focus`, `ap`) |
| "Where" (breath) 244.92 | final · if | the gold IF couched letter by letter (outline, then fill), the needle at the working edge | `IF_COUCH`, `FRAME.ifSplit`, `FRAME.ifLine` |
| "We" 249.06 | final · holes | Panel 2 in the sun: HERE THEY UN-WRITE A FATE ALREADY WRITTEN over the unpicked war's holes and ink, the table below; a slow push | `UNWRITE` (sweep 7: `dy` aims under the caption so HERE THEY TALK FOR FORTY YEARS stays above the read-along in 16:9) |
| "fate" 250.12 | final · ink | the inked race on the last panel, held: the fate already written | `CUT.ink` |
| "If" 252.50 | final · voices | Panel 2's lower border, held: the living stitched with hands raised one after another (both east of the signing table and west of the counting, 16:9 at panel x 4.6, 9:16 at 4.55: the voices whole and large, the dead's outlines between them, the fields over them; the table's cloth used to be cut by the 16:9 frame's top) | `VOICES`, `VOICES_HOLD` (`x`, `y`, `dist` per aspect); the voices' size and cheer: v2-panel `VOICE_H`, `VOICE_ARM` (their hands stop under the border's top rule) |
| "Where" (life, 2nd) 255.24 | final · borders | the last panel's upper border: the callbacks (01 ice, 06 nest, 12 birds, 14 reactor, 17 ladder, 18 chip); 16:9 aimed high and near enough that the gold IF under it stays out of frame (it was cut in half by the bottom edge, 255.2-258.5) | `BORDERS` (`dist`, `y` per aspect) |
| "It's" 258.58 | final · thesis | the gold IF and the whole thesis beside it (never cut at the edge), the walnut letters stitched one by one; IT still only ink; a slow push (9:16: the IF and the whole thesis) | `THESIS`, `THESIS_L`, `THESIS_P` |
| "Rise" 262.72 | final · rise | the camera on the line from the stitched sun to the real one, following it as it climbs; the sun a disc through the linen behind the gold IF, a warm glow between the I and the F (`RISE_SUN`: at 1 it burned a white hot spot there, mv-sweep-3); the stitched sun couched (9:16: the IF alone) | `SUNLINE`, `SUN_STITCH`, `FRAME.bloom`, `RISE_SUN`, `RISE_BACK`, `RISE_BLOOM`, `AIR`, `FRAME.ifAloneW` |
| "And" 272.40 | final · win | THE REST IS NOT STITCHED YET on "win!" (9:16 framed close: the line fills about two thirds of the width), then the rise off the frame to the sun over its top: retimed so the picture moves evenly (an even ~30 px/frame cruise in both aspects, at rest before the outro's cut; 9:16 starts as the line's last stitch lands, its picture travels further from the close framing) | `REST_STITCH`, `REST_P` (9:16), `RISE_OFF` (`after`, `dur`, `ramp`), `RISE_OFF_P` (9:16); sweep 7: `RISE_OFF_WINDOW` (the exposure eases to the window's as the camera leaves the frame, so the window's land and sky read instead of a blown haze) |
| 280.75 (section) | outro · sill | on the whispered "And win.": close on the frame, on the eye-to-sun line, craning up so the sun rises from behind the top stretcher and clears it over the gold IF; exposed for the window; the disc drawn hot. 16:9 frames the IF and its sun at the left third (clear of the read-along slip) with the whole thesis beside it | `SILL` (from/to: where the line crosses the frame), `SILL_DX` (16:9), `EXPOSURE.sill`, `SILL_BLOOM` (1.2: more veils the window and swallows the disc), `BACK_SILL`, `AIR_SILL`, `SUN_DISC` (e-sun) |
| "win." end + 0.35 | outro · needle | the needle beside the finished gold IF | `SILL_AT` |
| 291.57 − 5.2 | outro · card | the end card on its own oak label stand on the floor in front of the frame, below the cloth's hem; held to the last frame: 16:9 the last panel whole on its frame (the IF, the thesis, the race, THE REST IS NOT STITCHED YET), the shelf of tools, the card in front at the left; 9:16 the IF and the thesis whole over the card. Sweep 7 (critic-w2 #4): it was propped on the tool shelf over the cloth's lower border, a sticker | `CARD_HOLD` (≥ 4.5), `CARD_CAM` (`dist`, `up`, `fov`, `aim` per aspect), `STAND` (`ahead`, `y`, `lean`, `dx` per aspect), `LAND_CARD`, `PORTRAIT_CARD`, `CARD` (e-card); wl-frame `cardStand`, `CARD_STAND` |

### The last panel's ids (`wl-frame-plan.ts`; state progress in `frame.update` drives them)
`last.race.ink.<k>` / `last.race.st.<k>` (horseman k inked / half stitched, with `.mallet`), `last.ground.*`, `last.hills.*`, `last.sun.ink` / `last.sun.st.*` (the gilt ring and rays), `last.if.ink.*` / `last.if.st.<I|F>.line* | .fill`, `last.thesis.ink.*` / `last.thesis.st.*`, `last.caption.ink.*`, `last.it.*` (body, folds, arms, suckers, mask, maskShade, eyes, pupils, hatch, marks, scroll, label: never stitched), `last.note.*` (GOLD, WALNUT, DO NOT STITCH), `last.rest`, D's `border.upper.*` / `border.lower.*` / `border.dawnThread` and their inked continuation `last.border.ink.*`.

### Recipes
- **Move a hit:** every time is a word from `e-time.ts` (`eTimes`) plus a named constant at the top of the section file (`CUT`, `INK_DUR`, `IF_COUCH`, `THESIS`, `SUN_STITCH`, `REST_STITCH`, `RISE_OFF`, `SILL_AT`, `CARD_HOLD`).
- **Change a word on the panel:** `copy.ts` › `SHARED.panels.last` (director) or `E_FRAME.notes` (mine). The panel's plan is rebuilt at load (reload to see it).
- **Move something on the panel:** `wl-frame-art.ts` › `layout()` (cm, centred; everything scales with the hanging's height). The IT drawing is `itDrawing()`; the sunrise is `hills()` and `sun()`.
- **The frame itself** (rollers, trestles, shelf, tools, label stand, the parked needle, the bloom): `FRAME` at the top of `wl-frame.ts`.
- **The needle's thread** (wl-frame `poseNeedle`): parked, the gold hangs from the eye to the linen below; working (`mode: 'work'`), it sags from the eye down to the last stitch at the working edge, in the work's own thread (walnut wool at the thesis and THE REST, gold at the IF and the sun: `nd.thread()`); piercing, it trails from the eye to its loop while the eye is in front and only comes out of the hole once the eye is through (sweep 7: it used to run back inside the shaft).
- **The end card:** its words are `SHARED.endCard`; its size is `CARD` in `e-card.ts`; it stands on its own stand (wl-frame `cardStand`, built only by the outro; the stand's parts `CARD_STAND`): where and how it leans is `STAND` in `outro.ts` (keep `y` low enough that the card's top stays under the shelf, so it never covers the cloth), the shot is `CARD_CAM` with `LAND_CARD` / `PORTRAIT_CARD` (9:16: never crop the IF or a word of the thesis). `EndCard.place` (on the shelf) is the old placement, unused.
- **A shot looks washed or too dark:** each section meters on its subject (hallGrade's `meter`) and scales by `EXPOSURE[shot]` (final, outro) or `LABEL_EXPOSURE` (ai). The label and the card are read with `labelGrade(cin)` (no bloom) and metered incident on themselves (`k: 1`).
- **Glare or haze on the IF:** the hall's sunlit air per shot is `AIR` (final) / `AIR_SILL` (outro); the panel's backlight is the frame state's `back` (`RISE_BACK`, `BACK`, `BACK_SILL`); the sun through the cloth is `FRAME.bloom` (core, halo, wide, k).
- **9:16 crops a word of the thesis:** the IF-alone framing's width is `FRAME.ifAloneW` (wl-frame); the outro's 9:16 shots use `PORTRAIT_X/W` and `PORTRAIT_CARD`; the final's 9:16 thesis shot `THESIS_P`.
- **See the plan without the browser:** in a scratch tsx script, stub `fetch` for `/fonts/...` to read from `public/` (the IF's outlines load Fraunces), then `planToSVG((await lastPlan(SHARED.panels.last)).plan)` (wl-figures) and `rsvg-convert` the SVG.
- **The final's hall:** every panel and the borders of beasts are hung by `e-hanging.ts` (`BORDER_RUNS`).
- **Nobody sits or stands on air (sweep 7):** a seated figure gets `stool({ seat: fig.anchors.hip[1] })` (wl-figures.ts) placed at its own x and stitched before it; when a figure must be stitched after its support but drawn behind it, keep the plan order (it decides which fill lies over which) and reorder the TIMES with `stitchInOrder(work, t0, t1, groups)` (sections/stitch-order.ts).
- **The rise off the frame too fast or too slow:** `RISE_OFF` (9:16: `RISE_OFF_P`) in final.ts (`after` "win!", `dur`, `ramp`: the share of the move spent speeding up and slowing down; peak speed = average / (1 − ramp)). It is retimed on the picture's travel (cam.ts `picTravel`/`evenK`), so changing either framing keeps it even; check with the probe (`--from 272 --to 281`).
- **The sun hidden in the sill shot:** the disc sits on the eye's line over the IF's centre, so it rises where the IF stands across the frame: keep it clear of the read-along (centred, high) with `SILL_DX` (16:9; 9:16 uses `PORTRAIT_X`); a bigger `SILL_BLOOM` veils it.
- **Debug a blank frame:** add `--q '&wlfhide=bloom,work,linen,needle,bite,slate,placed'` to frames.ts to hide parts of the frame.

### wl-frame API (summary; the full header is in the file)
`WlFrame.create(cin)` puts the frame at the hall's frame place. Add `frame.group`, then call `frame.update(t, state)` every sub-frame, after the hall's update.

The state:
- `ink { race, it, thesis, caption }`
- `stitch { race, thesis, if, sun, hills, rest, border }`
- `needle { mode: 'parked' | 'pierce' | 'work' | 'none', pierce, pull, at }`
- `back`, `bloom`, `glint`, `lod`

Queries:
- `anchor(name)`: panel, it, itLabel, if, ifStart, sun, thesis, caption, race, lead, needle, rest, tools, label, roll, top
- `point(xcm, ycm)` and `cloth(xm, ym)` give world points; `normal()`
- `framing(name, portrait)`: hall, square, it, if, ifAlone, needle, race, thesis, rest, tools, sun, label, last (in 9:16 'if' and 'needle' are 'ifAlone')
- `sunLine(dir, dist)`, `labelPlace()`, `shelf(x, back)`, `ifLocalX()`, `needleHoles()`
- `work`: the panel's StitchWork

### Re-render
```
npx tsx render/frames.ts --video life-3d --at 72.1,72.9,74.2,76.2,77.9,81.0,82.6,84.2,86.6 --out /tmp/e-ai
npx tsx render/frames.ts --video life-3d --at 241.0,245.6,249.6,251.0,253.8,256.5,260.0,265.0,268.0,274.5,279.0 --out /tmp/e-final
npx tsx render/frames.ts --video life-3d --at 281.2,283.4,284.8,286.6,289.6,291.5 --out /tmp/e-outro
```
Repeat each with `--w 1080 --h 1920`.

## Release (director)
- Video id `life-3d`, catalog slug `where-theres-life`, audio `public/audio/where-theres-life.m4a`, timing `public/timing/where-theres-life.json`, length 291.57 s.
- Phone highlight start: (the director picks it at release; the final chorus's key change at ≈240.10 is the candidate).
- Re-render one moment (both aspects): `npx tsx render/frames.ts --video life-3d --at <t> --out <dir>` and the same with `--w 1080 --h 1920`.
- Release r1: as Nos. 14–17 (`docs/11-editing.md` › Re-release; chunked renders from an isolated worktree, `render/phone.sh`, `render/hls.sh` into `out/films-site/where-theres-life/r1`, 720p fallbacks, wrangler, the catalog `film` entry, the Vercel deploy from a clean worktree).
- **Release (current):** `ONLY="19" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/where-theres-life/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video life-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/where-theres-life.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).
