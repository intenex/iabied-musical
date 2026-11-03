# Edit map · No. 07 "Hopes and Copes" (video id `hopes-3d`)

Storyboard: `docs/storyboard-07.md` · brief: `docs/book/07-hopes-and-copes.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/hc-*.ts`.

Builders fill in their rows and recipes; the director completes the release section.

## The polish pass (2026-10-23, mv-07): talkers and cameras
Progress and defect list: `docs/progress/mv/07.md`. Rules this pass added (keep them when editing):
- **The talkers speak their lines.** `sections/speech.ts` turns a line's aligned words into a jaw (per syllable: `JAW` lead/attack/release/sag, m/b/p closures), eased head nods on stressed words (`ACCENT`: each nod starts `lead` s before its word, peaks `rise` s later and settles, `accent()`; never a sine, and never a spring struck on the word, which starts at full speed: round 3 found every nod twitching on its word's first frame, the dame's head ~50 mrad in one frame, now ~13; `DAME_ACT.dip` 0.3), the breath before a line (`PHRASE`) and a question's lift (`ASK`); `lineTalk(ctx, section, text)` finds a line by its text.
  - **The debunker's shadow** (`heroes/hc-office.ts` DameCutout): a hinged jaw (`DAME_JAW_MAX`, `DAME_HINGE`, `DAME_MOUTH`) in a refined profile; `DamePose` gained `jaw`, `plumeLag`, `elbow`, `wrist`. `sections/dame-act.ts` `dameAct()` performs her: speech, the slide's lean and settle (`DAME_ACT.slide*`), the plumes trailing, the raised arm's lift and the glove's flourish. Intro A2 (`DAME_PUSH`, `DAME_LAND`, `FLING` antic/over/settle/trail, `SETTLE`), final A (with the company), coda H (her "So. A meaningful death?").
  - **The young man** (coda A/H) is a jointed paper puppet: `heroes/hc-puppet.ts` `PaperPuppet` (head on a neck brad, jaw `JAW_MAX`, shoulder/elbow `REST_ARM`, stouter trousers). `coda.ts` `YOUTH_ACT` (jaw, nods, the slide's lean, the open hand on "meaningful", looking up at her in H); the push in A ends on a two-shot `A_TWO` that keeps him whole while he speaks.
  - **The billionaire's laugh** (`v4-study.ts` `LAUGH`): thrown back as it breaks out, smooth "ha" heaves dying away (it was an abs(sin) metronome); `laughT` = seconds since it broke out.
  - **The final's company** stands still and draws breath together before the first "We" (`BREATH`); no sine sway.
- **Cameras hold or make one slow move; anything faster is a cut on a word, picked on `sub.frameT`.** Probe: `npx tsx tools/mvqa/campath.mts --video hopes-3d --base <server>` then `python3 tools/mvqa/camana.py` (release: 5 whips in 16:9, 8 in 9:16; now none). The cuts and their constants:
  | where | was | now | constants |
  |---|---|---|---|
  | v2 A, v3 A (letter arrives) | the camera panned after the flying letter | on the tube as it fires, a cut on the action to the blotter | `ACTION_CUT` (v2-letter.ts) |
  | v4 A | a 1.7 s swing down across the card | read it from above; a cut on "Earth" to the low view to the orrery | `A_CUT_LEAD` |
  | v4 C | a 0.55 s push down to the pies | a cut on "hundred" to the SAME SLIVER insert | `C_CUT`, `C_INSERT.lead` |
  | v4 D | tracked the lead ant, swung up to the wide, punched in to the print | a still view by the palace gate (`D_STILL`, `MACRO_SHUTTER`), a cut on "ants" to the wide, a cut to the print | `D_WIDE_CUT`, `VERDICT_CUT` |
  | chorus A | a 1.35 s crane off the stage | v4's verdict held, a cut on "hundred" to the high wide, a slow pull back | `A_CUT_LEAD`, `A_DRIFT` |
  | chorus C | the aim chased the hopping glass | the aim holds; the glass hops in a still frame | `C_CAM.aim` |
  | chorus D | 2 m through the doorway in one move | ease toward the door as it opens, a cut on "favorite" in to the plinth | `D_APPROACH`, `D_CUT_LEAD`, `D_EASE_IN` |
  | chorus E | five full kicks | one eased dip per NO (the camera pass, kick.ts) | `E_DIP` |
  | patter B / D | fast pushes | B: a longer push (`B_PUSH`); D: the wide holds, a cut on "good" to the verdict | `D_PUSH`, `D_CUT_LEAD` |
  | final A | a 1.6 s crane across the room | the stage pushes in a little, a cut on "We" to the swirl | `SWIRL_CUT`, `STAGE_PUSH` |
  | coda B | a 1.7 s swing up into the doorway | the card under the blade, a cut on "something" into the room | `B_CUT_LEAD`, `B_PUSH` |
  | coda C/D | a per-shot drift popped at the C/D cut | one drift across both | — |
  | coda E | a quick move to the sheet's foot | slower | `E_FOOT` |
  | coda G | a 1.6 s crane off the book | opens on the wall, a slow drift | — |
  | intro C → D | a 5 cm pop, then a crane | C's drift eased (`C_DRIFT`); D opens on E's overhead framing with a cut | `C_DRIFT`, `D_LAG` |
  | intro A2, E | a one-frame jolt; lens kisses on each print | a soft kick on "gentlemen" (springKick); no kisses | — |
  | v1 A, B (9:16) | a 1 s push then a linear creep; a pan chasing the team through clamps | one eased push over the line (`A_PUSH_END`); three held framings joined by eased pans (`PAN_P`) | — |
  | everywhere | a constant handheld drift (1-4 mm noise) | none; kicks only on impacts | — |
  | every slam (camera pass, 2026-10-26) | `shake()` / a `hit()` drop at full on the impact's frame: a one-frame POP (29.9, 51.9, 65.8, 79.2, 92.7, 107.2, 111.2), then a wobble | one dip straight down from rest, bottom 0.15 s after the slam, settled by ~0.6 s (`sections/kick.ts` `kickEnv`/`kickAt`/`kickDip`, `KICK_RISE`); no kick on the tube's thunks or letters' landings; v4's dip stops at the verdict cut (the chorus opens on that framing); patter J holds | v1 `SLAM_DIP`, v2 `SLAM_DIP` `TAKE_NUDGE`, v3 `SLAM_DIP`, v4 `SLAM_DIP`, chorus `E_DIP`, patter `KICK`, coda `NO_DIP` `CLOSE_DIP`, final `BUTTON_DIP` |
  | v1 E (camera pass) | a 0.6 s push cut 0.37 s in, at full speed | the tally insert holds still | `E_IN` |
- **The final's swirl keeps off the wall** (`WALL_MARGIN`).
- **Sweep 7 (mv7-07): things that should be mechanical are.** The young man (coda A/H/I) is a real toy-theatre figure: `heroes/hc-puppet.ts` extrudes each jointed part as card (`CARD_T`, its board core at the cut edges), faced in black paper bronzed in gold (`BRONZE`: hair, ear, collar, lapel, buttons, cuffs, fingers, trouser creases, shoe welts), on brass split pins, tailored trousers and real shoes (`STOUT_LEGS`, `STOUT_SHOES`), standing in a varnished foot block. The team is in harness (`v1-stage.ts` `Harness`, `HARNESS`). The last letter comes out of the tube rolled (`LAST_ROLL`).
- **The stamp never shows see-through copies**: every section's `shutter` closes to `SLAM_SHUTTER` round its slams (`sections/slam-shutter.ts`, `SLAM_WINDOW`); the five NOs (chorus E) take 20 samples so the stamps near the lens defocus smoothly.
- **The animals walk** (v3): the cat, wolf and Labrador models carry only idle clips, so `v3-pets.ts` `GAIT` swings each leg (`LEGS`) about the animal's sideways axis from the DISTANCE it covers (pass `gait: { dist, amount, kind }` to `Animal.pose`): `walk` (wolf, Labrador) or `bound` (the cat's dash, `CAT_GO`). If a new rig swings backwards, flip `GAIT.sign`.
- **The flood never flies through the lens**: in the last-letter shot (patter H) the flood letters still in flight are hidden (`FLOOD_FLIGHT`).
- **Round 2 (review-a)**: the young man starts clear of the candle (`YOUTH_CLEAR`, coda.ts); the patter's NO flash is a breath (`NO_FLASH`, patter.ts, keyed on the frame's time); chorus A and v4 D hang their lyrics from the top (`place: 'high'`, so an outgoing line rises only by its own height, clear of the slate); the 9:16 v1 pans are sine-eased and the pasture pan starts earlier (`PAN_LEAD`, `PAN_TAIL`); the theatre's printed face dims in the limelight (hc-theatre `face`, `THEATRE_FACE` in final.ts, `THEATRE_FACE_H` in coda.ts); the 9:16 final A frames the stage close (`STAGE_FILL_P`, `STAGE_AIM_P`).
- **Lyrics clear the slate**: v1 B (16:9 place 0.21) and v4 D (`LYRIC.D`) sit low enough that a two-line hand-off's outgoing line doesn't run over NO. 07 · HOPES & COPES.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–16.6 | intro | A | `sections/intro.ts` |
| 16.6–32.1 | v1 | A | `sections/v1.ts` |
| 32.1–52.4 | v2 | B | `sections/v2.ts` |
| 52.4–66.1 | v3 | B | `sections/v3.ts` |
| 66.1–79.5 | v4 | C | `sections/v4.ts` |
| 79.5–93.7 | ch | C | `sections/chorus.ts` |
| 93.7–117.4 | patter | D | `sections/patter.ts` |
| 117.4–138.1 | interlude | D | `sections/interlude.ts` |
| 138.1–147.5 | final | E | `sections/final.ts` |
| 147.5–184.0 | coda | E | `sections/coda.ts` |

## INTRO + V1 (builder A)

Files: `sections/intro.ts` (+ `intro-time.ts` word times, `intro-title.ts` the broadside, cast cards and match), `sections/v1.ts` (+ `v1-time.ts`, `v1-stage.ts` the miniatures and the painted street, `v1-props.ts` the power-house vignette, glue pot and timeline card). Words: `copy.ts` INTRO, V1, and the shared heroes' defaults HC_WORDS. Every hit is keyed to a sung word through `intro-time.ts` / `v1-time.ts`; the only bare times are the intro's orchestral cues (MATCH_STRIKE, LAMP_CLICK, A_CUT, FOOT_ON: the take's onsets, there are no words to key to).

### Shot table
| time (s) | shot | what's on screen | file | copy group | constants |
|---|---|---|---|---|---|
| 0 → 2.49 | intro A1 | black; the door glows blue behind the dark lamp; a match flares, its light finds the banker's lamp; on the downbeat the pull chain tugs and the lamp clicks on | `intro.ts` + `intro-title.ts` (Match) | — | MATCH_STRIKE, LAMP_CLICK, A1_CAM/TGT/FOV/APERTURE, MATCH_FROM/TO, MATCH_OUT, GRADE_A1 |
| 2.49 → "The" | intro A2 | hard cut to the wide office; theatre footlights pop on; "Ladies": a limelight snaps on the wall and HER shadow sweeps in (plumed hat), "gentlemen": arm flung toward the door; her playbill drops down the wall into the limelight beside her: DRAMATIS PERSONAE · THE DEBUNKER · she answers every letter | `intro.ts` | SHARED.cast, INTRO.debunkerSub, INTRO.castHead | A_CUT, FOOT_ON, A2_CAM/TGT/FOV, LIME_LEAD, DAME_FROM/TO, CARD_LAG/SLIDE, DEB_CARD_AT/SCALE |
| "The" → "around"+0.15 | intro C | low across the blotter: the tube thunks, letter 0 lands (TO THE SUPERINTELLIGENT MACHINE · c/o THE FUTURE · From: HUMANITY); focus racks to the door on "machine", back on "surely"; four letters into the tray on "keep us all around" | `intro.ts` | SHARED.address, SHARED.door | SHOT_LAG, ENV_REST, C_CAM/TGT/FOV/APERTURE, RACK, TRAY_WORDS |
| → "The" (hopes) | intro D | the camera cranes up; the blank broadside floats down onto the blotter | `intro.ts` | — | D_LAG (the cut), C_DRIFT, SHEET_DROP, SHEET_LAND |
| "The" → v1 | intro E | the broadside prints: No. 07 · THE OFFICE OF ("The"), HOPES letter by letter ("hopes"), & COPES* ("copes"), the footnote *cope (n.) …; the chorus's card slides in ("And"); the tally slides in (RECEIVED 000 · GRANTED 0) | `intro.ts` + `intro-title.ts` (Broadside, CastCard) | INTRO.broadside, INTRO.footnote, SHARED.cast, SHARED.tally | SHEET_AT/YAW, E_CAM/TGT/FOV, LETTER_STAGGER, PRESS, FOOT_LAG, CHO_CARD_AT, TALLY_AT, TALLY_LAG |
| 16.74 → "It'll" | v1 A | letter No. 1 lands on the pile; its card slides out: PROPOSITION No. 1 · IT WILL NEED US with the power-house vignette; the chorus's line prints on it word by word; "(true, for now)" pencils on from "power" | `v1.ts` + `v1-props.ts` (drawPowerStation) | V1.card, V1.note | SHOT_LEAD, SLIDE_DELAY/DUR, ENV1_REST, CARD_AT/YAW, PRESS, NOTE_DUR, A_CAM/TGT/FOV (their start is intro E's last frame, `INTRO_E_END` in intro.ts: the cut into v1 is one continuous move; lens and focus carry over too) |
| "It'll" → "or" | v1 B | the Theatre of Proofs: curtain up on a cobbled street at dusk (sweep 7, lens B: the backcloth is painted in true one-point perspective from the stalls camera, so its road runs on from the stage: brick and stucco terraces with six-over-six sashes, some lit, cornices, chimney pots and coal smoke; the horse trades' shops, SADDLER, CORN & HAY, FARRIER, LIVERY STABLES, their goods against the lit glass; gas lamps down both pavements; the church's tower and spire at the far end against the sunset; a floor cloth carries the setts, kerbs and flags down the stage to the curtain line, sett for sett, with a trap cut for the signpost. It was flat tan facades and a pale grid of a road standing up off the boards); the team pulls the carriage on, tosses heads on "Not a chance"; the Model T putters on ("motorcar"); the team is in harness (sweep 7: a pole and neck yoke between the horses, a whiffletree each, traces from the hames to the splinter bar, the reins over the dashboard onto the box seat); on "horse" it is unhitched (the traces come off and are looped up on the hips, the reins drape over the backs, the pole drops on its hinge to the boards) and walks off under PASTURE → ("pasture"). The street's middle wings (and the left back wing) are slid out so the team and the motorcar come on between flats, never through one. Portrait pans with the action | `v1.ts` + `v1-stage.ts` (`Team`, `Carriage`, `Harness`, `paintStreet`, `streetCloth`) | V1.pasture, V1.shops | CURTAIN_LEAD, B_FILL, B_PUSH, B_FOLLOW_P, STAGE_KEY, FOOTLIGHTS, GRADE_STAGE, TEAM_FROM/STOP/EXIT, WALK_RATE, TOSS_DUR, CAR_FROM/PARK/DUR/Z (`CAR_Z` the motorcar's depth on the stage), ROAD_Z, HITCH_GAP, UNHITCH_DUR, DROP_DUR, WINGS_OUT, SIGN_AT; v1-stage.ts `HORSE_X` (each horse's centre line as a fraction of the pair's half width), `HARNESS` (every strap's anchor on the team, radii, the loose ends' swing), `BAR_RAW`; `STREET` (the camera's eye and distance the perspective is drawn from, the road, kerb and house-front widths, the setts and flags, the lamps, the dusk colours, `groundMatch`, the floor cloth's extent) |
| "or" → "And" | v1 C | slow push-in on the GLUE pot beside the theatre | `v1.ts` + `v1-props.ts` (GluePot) | V1.glue | C_LEAD, GLUE_AT, C_CAM/TGT/FOV/APERTURE, LABEL_TURN (v1-props) |
| "And" → "keeping"−0.2 | v1 D1 | the timeline card full frame (9:16: the vertical layout, steps stacked top to bottom): NEEDED → SUBSTITUTE FOUND → NOT NEEDED; on "robots" it flips HORSES → PEOPLE (horses → people, the motorcar → its robots in Cherenkov blue, pasture → not kept); the read-along sits on the desk below it | `v1.ts` + `v1-props.ts` (TimelineCard, `vertical`) | V1.timeline | TL_AT, TL_SLIDE, D1_FILL/RAISE/TILT/FOV/PUSH, FLIP_LEAD/STAGGER/DUR |
| → "keeping"+0.64 | v1 D2 | cut to card No. 1, the print spot centred: the stamp drops into frame on "keeping": SEE: HORSES, large | `v1.ts` | V1.verdict | D2_LEAD, D2_DIST/ELEV/FOV/RAISE, PRINT_AT/ROT/SCALE, SLAM_O, SLAM_DIP (kick.ts), GRADE_DESK |
| → v2 | v1 E | insert on the brass tally: HOPES & COPES RECEIVED rolls 000 → 001 · GRANTED 0 | `v1.ts` | V1.received, SHARED.tally | E_CUT, TALLY_LAG, E_CAM, E_FOV, E_IN (held still) |

The intro leaves a pile on the blotter (broadside, letter 0, the chorus card, the tally); v1 keeps it where it was (`INTRO_REST` in `intro.ts`).

### Shared heroes (builder A): the API in short
Full APIs are in each file's header comment.

**`heroes/hc-office.ts` — the Office of Hopes & Copes.** Metres; y = 0 is the desk top; the camera usually sits at +z looking at the back wall.
- `await HcOffice.create(cin, { props?, dust?, shadowSize? })` → add `office.group`.
- Every sub-frame: `office.set(state, sub)`. State: `t, lamp, lampWarm, lampRock, chain, fill, door, doorBreath, doorAjar, doorOpen, behindGlow, heat, dust, limelight, dame: { x, y, size, pose: 'idle'|'mc'|'still'|'point'|DamePose, time }, flap, jolt, show: { tray: false, … }`.
- Layout: `OFFICE` (desk size, floorY, wallZ, door, `theatre: { pos, scale }`, `slots`: lamp, blotter, card, inkwell, tray, tube, stampRack, theatre, tally, globe, orrery, glue).
- Helpers: `tubeMouth()`, `tubeFlap(t, shots)`, `tubeThunk(t, shots)`, `lampPos()`, `doorCentre()`, `office.behind` (the machine's side of the door), `office.lights`, `gradeOffice(cin, o)`, `OFFICE_GRADE`, `officeMat(cin, params)`, `brassMat(cin)`, `restyle(root, cin)`, `drawSlate(cin, a)`, `damePose()`, `DAME_POSES`.
- Light: real three.js lights (lamp spot with soft jittered shadows, warm fill and bounce, blue RectAreaLights at the door, the limelight). Give your MeshStandardMaterials `envMap = cin.envMap` and a low `envMapIntensity` (or use `officeMat`).
- Her shadow is a cut-out that only the shadow maps see: it shows only where the limelight lights the wall (`limelight > 0`).
- The pneumatic tube (sweep 7): the spout tilts down to the blotter by `SPOUT_TILT`, its lip, dark bore, flap and the letters' exit (`tubeMouth()`) on one axis (the spout used to tilt up, its lip ring ~3 cm above a flap hinged in the middle of the opening). The flap is spun brass (`FLAP`: radius, thickness, the rolled `bead` round its rim, the turning `rings` and their `rough`ness, the `aniso`tropic sheen across them, the hinge `knuckle` on a lug at the top of the lip; `spunBrassMat`, `flapProfile`); the maker's plate PNEUMATIC DESPATCH sits `PLATE_ROUND` round the chamber from the spout, clear of the flap in v1 E's insert. Intro C's letters (5.34 and the four tray letters, 8.78-9.6) leave the bore rolled and spring open past the mouth with the flap held wide, as v2/v3 A: `tubeExit()` + `EXIT_RUN` (`dur` rolled along the bore until clear, `blend` into the flight, `open` the roll springing flat) and `exitFlaps()` in v2-letter.ts The rolled envelope (`Envelope.curl()`) shows the flat envelope's faces where they are flat (the address outside, facing up, the seams inside), so a roll that hands back to the flat letter mid-shot (intro C) shows the same face across the hand-over. v4 A's card and patter A1's card leave rolled too: `PropositionCard.curl()` (hc-letter.ts; the card's printed face outward, so it springs open face up; `rollSection` is the roll's cross-section shared with `Envelope.curl()`, `TubeRoll` its parameters) posed by `tubeExitPose()` (v2-letter.ts: `tubeExit`'s maths for any sheet's length, returning the pose, the roll and `w`, the hand-over to the flight, by which v4 blends the card's flip so it doesn't turn in the bore); the flap is held wide for v4 A's card (`exitFlaps` in v4's office) and for patter A1's card and E's deed (`exitFlaps`; the flood's letters keep `tubeFlap`'s thunk). Every shot with the tube shows it: intro C (5.4), v1 E (30.4-31.5), v2 A (32.2), v3 A (52.5), v4 A (66.2), chorus A (79.9-83), patter A1/E/H (93.8, 108, 114.6-116). Check them in both aspects after a change.

**`heroes/hc-letter.ts` — the hopes.**
- `new PropositionCard(cin, { number, hope, line?, vignette?(c, w, h), note?, seed? })`; `card.set({ pos, yaw, lift, tiltX, tiltZ, bend, flex, printed, note, dim, show, scale })`; `card.faceAnchor` (put prints here); `card.wordAt(i)`; `printedAt(t, wordT0s, press)`.
- `new Envelope(cin, { to?, care?, from?, number?, seed? })`; `env.set({ pos, yaw, lift, tiltX, tiltZ, flip, open, show, scale })`.
- Motion: `flight(t, tShoot, office.tubeMouth(), { pos, yaw }, { dur, skid, spin, arc })`, `flightEnd()`, `slideOut()`.
- `new Tally(cin)`; `tally.set({ pos, yaw, received, plus, granted, show })`; `tallyRoll(t, [[time, value], …])`. A brass plate leaning on a wedge, number wheels behind real windows; labels come from `SHARED.tally`.
- `new LetterPile(cin, { count, kind: 'envelope'|'card', copes, seed })`: one InstancedMesh; `pile.pose(i, p)`, `pile.commit()`; layouts `heapSlot`, `pour`, `swirl`.

**`heroes/hc-stamp.ts` — the verdict.**
- `await HcStamp.create(cin)`; `stamp.set({ pos (the die's contact point), yaw, scale, ...slam(t, wordT0, o) })`.
- `slam()` returns `height, squash, tilt, show, impact, flex, jolt, after`: feed `after` to `kickEnv()` (sections/kick.ts) for the camera's dip (never `impact`: it's at full on the impact's frame), `flex` to `card.set`, `jolt` to `office.set`.
- `pump(t, t0, t1, rate)` gives the patter's blur.
- `new InkPrint(cin, words | lines, { w, h, border, seed, color })` on `card.faceAnchor`; `print.set(inkMotion(t, wordT0))`.

**`heroes/hc-art.ts`** holds the canvas helpers for the house hand: `laidPaper`, `deckleMask`, `inkText` (letterpress with uneven ink), `hatch`, `hatchRect`, `fleuron`, `ruleBorder`. Canvases are software (`willReadFrequently`) on purpose.

### Recipes
- **Change a word**: `copy.ts` INTRO / V1 / HC_WORDS (the card kicker, foot, postage, tube plate). Card and broadside words are drawn at setup, so reload the page.
- **Move a hit**: the named constant in the shot table (e.g. `FLIP_LEAD` for the timeline flip, `TALLY_LAG` for the tally, `CARD_LAG` for her cast card). The stamp lands ON its word (`slam(t, T.keeping)`); change the word in `v1.ts` to move it to another word.
- **Re-frame a shot**: each shot has `X_CAM` (start, end) / `X_TGT` / `X_FOV` with `l` (16:9) and `p` (9:16) values at the top of the section file.
- **The lamp too hot / too dim**: `KEY_POWER` in `hc-office.ts` (film-wide), or a shot's grade (`GRADE_DESK`, `GRADE_A1`, `GRADE_WIDE`).
- **Her shadow**: where she lands (`DAME_TO`), how big (`dame.size`), her pose (`DAME_POSES` in `hc-office.ts`), the limelight (`LIME_POS`, `LIME_ANGLE`, `LIME_POWER`).
- **The miniatures**: scale `MINI` in `v1-stage.ts` (1/16); coat / hair / varnish tones `HORSE_TONE`, `HAIR_TONE`, `VARNISH`; walk speed `WALK_RATE`; where the team stops `TEAM_STOP`; where the car parks `CAR_PARK`.
- **The street (v1 B, C)**: `paintStreet` and `streetCloth` in `v1-stage.ts`, laid out by `STREET`. A house front is drawn flat (`drawHouse`: brick, sashes, cornice, chimney, shop or door) and projected column by column; `terrace(side)` lists the houses near to far (the first four on each side are placed by hand: length, height, colour, which `V1.shops` sign). Change a shop's sign in `copy.ts` (`V1.shops`); its window goods follow the index (0 saddles and collars, 1 sacks and a bale, 2 horseshoes and an anvil, 3 a stall with a horse over the half door). Darker or lighter dusk: `skyTop`, `skyLow`, `haze`. If the road shows a step where the backcloth meets the floor cloth, tune `groundMatch` (multiplied over the backcloth's road at its foot). If the stalls camera moves (`B_FILL`, `frontShot`'s aim or lift), set `STREET.eye`/`dist` to the new eye height and distance, or the painted road won't line up with the stage.
- **Re-render**: `npx tsx render/frames.ts --video hopes-3d --at 3.4,6.5,12.5,15,19,22,25,28.5,30.4 --out /tmp/hc-a --sheet` (add `--w 1080 --h 1920` for 9:16).

## V2 + V3 (builder B)

Files: `sections/v2.ts`, `sections/v3.ts` (shots, constants at the top), `sections/v2-time.ts` (every word time for both verses, keyed by text), `sections/v2-set.ts` (the office + the theatre on the desk at `OFFICE.theatre`), `sections/v2-letter.ts` (the letter run: envelope → card → stamp → tally, on builder A's heroes), `sections/v2-ledger.ts`, `sections/v2-map.ts`, `sections/v2-watts.ts`, `sections/v3-pets.ts`, `sections/v3-art.ts`. Words: `copy.ts` `V2`, `V3`. Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots across a cut.

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| v2 32.3 → "The" | A | the letter shoots from the tube (the flap blows wide and stays wide while it's in the mouth; it leaves the 56 mm bore rolled and springs open past the mouth, sweep 7: it came out as a flat 235 mm sheet across the whole tube), a cut on the action to the blotter; card No. 2 slides out, the chorus line prints on it. v3 A is the same beat (its flap never opened before) | v2.ts, v3.ts, v2-letter.ts | `V2.card` | `A_SHOOT`, `A_CAM`, `A_FOV`; `SLIDE_AFTER`, `ACTION_CUT`, `EXIT` (out by the cut, the roll), `EXIT_HOLD` + `exitFlap()` (v2-letter) |
| "The" → "That" | B | (read-along: v2's look sets the kit's `clearFirst`, sweep 7: "…the way that nations do!" runs straight into "The economists…", and the new line used to rise in under the old one while "do!" was still sung; now it waits until the old line has risen) the economists' ledger: the theorem and the book's table (Lowtechnia 10 h / 10 h, Hightechistan 2 h / 1 h), the trade diagram; the dip pen writes BOTH GAIN ✓* (a real theorem) from "profit" | v2.ts, v2-ledger.ts | `V2.ledger` | `LEDGER_AT`, `B_DIST`, `B_ELEV`, `B_FOV`, `B_WRITE_TAIL`; `LEDGER.verdict` |
| "That" → "they" | C | the magnifier slides onto the fine print, settling on "survive": *Assumes both countries go on existing. | v2.ts, v2-ledger.ts | `V2.ledger.fine` | `C_DIST`, `C_ELEV`; `LEDGER.lensR`, `.mag`, `.lensRestU` |
| "they" → "And" | D | the theatre's header, then the curtain rolls up on the map of two nations; from "take" to "anyway" the machine's blue ink floods LOWTECHNIA (us) | v2.ts, v2-map.ts | `V2.map` | `D_CURTAIN_AFTER`, `D_CURTAIN_DUR`, `D_FILL`, `D_LIFT`; v2-map.ts `LABEL` (the names' places and size: sweep 7, HIGHTECHISTAN ran past the proscenium's right edge in both aspects) |
| "And" → "It" | E | a paper woman, the ONE HUMAN dial (springs to 100 W on "hundred"), a glowing 100 W Edison bulb (lights on "burn"), against the painted parlour wall (sweep 7: damask on an ogee lattice, picture and dado rails, panelled wainscot, the lamp's pool; it was a bare wash) | v2.ts, v2-watts.ts | `V2.dial`, `V2.bulb` | `E_WOMAN_X`, `E_DIAL_X/Z/R`, `E_BULB_X/H`, `E_SPRING`, `PARLOUR` (v2.ts `paperSky`) |
| "It" → "it'd" | F | the balance: her pan rises as the machine's blue goods (made from the same 100 W: blued-steel cogs, cut crystals, faceted orbs, each landing on its flat; sweep 7, they were plain cubes) pile into the other, tipping on "would" | v2.ts, v2-watts.ts | `V2.balance` | `F_SPAN`, `F_HEIGHT`, `F_GOODS`, `F_TILT`, `F_BACK_P`, `F_DRIFT_P` (9:16 distance and drift: both tags in frame, the marquee's letters above it); v2-watts.ts `GOODS_BASE`, `GOODS_HALF` |
| "it'd" → v2 end | G | card No. 2 from above: the stamp drops on "thrive" and lifts out fast; PREMISE NOT MET held large in the card's clear field (the vignette is a small engraving above it); tally 1 → 2 | v2.ts, v2-letter.ts | `V2.verdict` | `G_PRINT` (= `VERDICT_FIELD`), `G_PRINT_YAW`, `G_PRINT_SCALE`, `G_DIST`, `G_ELEV`, `G_RAISE`; `SLAM`, `VIGNETTE_K` (v2-letter) |
| v3 52.5 → "cats" −0.55 | A | letter No. 3: card IT WILL KEEP US AS PETS (engraved cat on a cushion), the line prints | v3.ts, v3-art.ts | `V3.card` | `A_SHOOT`, `A_CAM` |
| → "We" | A2 | the curtain's roller rises across the cushion: a real cat curled on it, on "cats" | v3.ts, v3-pets.ts | — | `A2_LEAD`, `CUSHION_X`, `CAT_H` |
| "We" → "end" −0.35 | B | the cat pads off; the wolf prowls on, lit cold; on "dog" it spins (with a puff) into a Labrador that takes the cushion; the board flies in, wolf → dog (we bred a better wolf); on "built" the clockwork hound rolls on, key turning | v3.ts, v3-pets.ts | `V3.bred` | `WOLF_FROM/TO`, `WOLF_ENTER`, `wolfWalk` (sweep 7: on from the wings after the cut at a steady prowl, a body behind the cat), `SPIN`, `HOUND_FROM/AT`, `BOARD_AT` |
| → "And" | C | the pale parlour couch: big wet-brown pawprints trail across the seat and up the right arm as the muddy-legged dog walks ("muddy" → "couch"); the hound beside it, spotless; the shop card is up from the cut; SOLD flips over on "breed"; 9:16 pans from the couch to the hound on "buy" | v3.ts, v3-pets.ts | `V3.shop`, `V3.sold` | `COUCH_X`, `PRINTS_SEAT`, `PRINTS_ARM`, `PRINT_SIZE`, `SHOP_AT`, `C_HOUND_DX/YAW/Z`, `C_PAN_P` |
| "And" → "mind" | D | the show, in a great exhibition hall of iron and glass (the painted drop `showHall`: a glazed vault on iron ribs to a fan window, galleries with gas globes, exhibitors' stands, a red carpet, the crowd in the stands, banners and bunting): on three show plinths (painted wood, a moulded base, a brass cap and baize) the machine's own favourite things from the cabinet win the rosettes (a grown crystal BEST IN SHOW on "best", the mirror sphere 2nd and the knot of light 3rd on "anything"); a paper man in a top hat (a jointed bronzed card puppet like the coda's young man) holds his ticket out on a string from his hand, HUMAN · not placed (9:16 aims `D_LIFT_P` high, so the THEATRE OF PROOFS marquee stays above the frame, mv-sweep-3). Sweep 7 lens B: it was a pale striped tent, bare spinning primitives on plain blocks and a flat black standee | v3.ts, v3-pets.ts (`Podium`, `PODIUM`), v3-art.ts (`showHall`, `SHOW_HALL`), heroes/hc-cabinet.ts (`makeThing`), heroes/hc-puppet.ts (`handWorld`, `HAT_BRIM`) | `V3.podium` | `PODIUM_X`, `MAN_X`, `MAN_H`, `MAN_ARM`, `TICKET_W`, `TICKET_DROP`, `TICKET_Z`, `TICKET_STRING_R`, `D_LIFT_P`; v3-pets.ts `PODIUM` (heights, base, cap, things, thingScale, rosetteR, rosetteDrop); v3-art.ts `SHOW_HALL` (vanishing point, ribs, springing, floor, crowd rows) |
| "mind" → v3 end | E | card No. 3 from above: a quick slam on "need" (the section ends 0.4 s later), BETTER BREED AVAILABLE held large in the clear field; tally 2 → 3 | v3.ts, v2-letter.ts | `V3.verdict` | `E_PRINT`, `E_PRINT_YAW`, `E_PRINT_SCALE`, `E_SLAM`, `E_DIST`, `E_RAISE` |

Per-shot exposure lives in `GRADE` at the top of each section (the paper close-ups sit in the lamp's hot pool); the stage shots share `STAGE` (no lifted blacks, contrast 1.24, a firmer vignette).

### Shared hero: the Theatre of Proofs (`heroes/hc-theatre.ts`, owner B)

Metres. `th.root` origin = the proscenium's foot on the desk (+z toward the audience); the stage floor is at `THEATRE.FLOOR_Y`; actors go in `th.stage` (origin = centre of the playing area on the floor; x ±0.25, z ±0.11, +z downstage). Opening `OPEN_W × OPEN_H` = 0.56 × 0.38 at scale 1; the office puts it at `OFFICE.theatre` (scale 0.8).

```ts
const th = await Theatre.create({ env: cin.envMap, title?, sub?, slots?: 3, candles?: 9, lights?: 3, shadows?: false });
group.add(th.root); th.root.position.copy(OFFICE.theatre.pos); th.root.scale.setScalar(OFFICE.theatre.scale);
th.paint(slot, (c, w, h) => { ... });        // paint a backdrop (2048 × 1400 canvas); from prepare() for animated drops
th.paintWings((c, w, h, side, i) => { ... }); // repaint the wing flats (transparent = cut away)
th.slotMesh(slot) / th.slotSize               // add overlays to a backdrop (they fly with it)
th.update({ t, curtain: 0..1 (1 = up), drops: [1, 0, 0], footlights: 1, flicker: 1, glow: 0.5, tint, stageKey: 1, keyAim, keyTint });
curtainCurve(t, tUp, tDown?, dur?)           // 0..1 with a settle; th.frontShot({ portrait, fill, lift, side, fov, aim }) → { pos, target, fov, focus }
th.stageWorld(local) / th.openingWorld()
PAINT.ground / sky / wash / hatch / ink / label / vignette   // hand-tinted engraving helpers for backdrops
```

Gotchas: the stage is lit by its own footlights and the `stageKey` spot in the flies (the office lamp can't reach inside the box). A bright cream backdrop needs the shot's exposure lowered (~0.85). The curtain is an act-drop that rolls up onto its roller (it never leaves the box).

### Shared hero: the paper people (`heroes/hc-silhouette.ts`, owner B)

```ts
const s = new Silhouette({ kind: 'man' | 'woman' | 'child' | 'youth', figure: 'bust' | 'full', mode: 'cutout' | 'portrait' | 'standee' | 'card',
  height: 0.12, facing: 1 | -1, hat?: boolean, arm?: 0..1, frame?: 'gilt' | 'ebony', env: cin.envMap, pieces?: 120, seed?, shadows? });
group.add(s.root);                                   // feet (or bust base) on its origin, facing +x, card in the x/y plane
s.update({ t, fade?: 0..1, apart?: 0..1, drift?: Vector3 (world), spread?, sway?, glow?, tint? });
s.pieceCount; s.pieceWorld(i); s.headWorld(); s.size
drawSilhouette(c, kind, x, y, h, { figure, facing, hat, arm, color })   // 2D, for engravings and cards
```

Gotchas: black paper reads as a silhouette only against a light ground (a cream backcloth, a card): on a dark set it vanishes. `apart` tears the shape into torn paper tiles that lift and drift (builder D's atoms can take over from `pieceWorld(i)`).

### Recipes

- **Change any word** (ledger, map labels, dial, tags, board, shop card, SOLD, podium, verdicts): `copy.ts` `V2` / `V3`, then reload (they're drawn at setup).
- **Move a cut**: the `cuts` object in each section's `setup()` keys every cut to a word in `v2-time.ts`; change the word or `CUT_LEAD`.
- **Re-time a hit** (the flood, the dial's spring, the pen, the spin, the hound's roll, the rosettes): find it in `update()`; each is `seg(t, T.<word>, ...)`. Word names: `FB_V2` / `FB_V3` in `v2-time.ts`.
- **Re-frame a shot**: the shot's camera constants at the top (`*_DIST`, `*_ELEV`, `*_FOV`, `*_CAM`; `l` = 16:9, `p` = 9:16), or its branch at the bottom of `update()`.
- **Brighter / darker shot**: `GRADE[shot].exposure` (also `bloom`, `halation`, `contrast`).
- **The read-along**: each section's `lyrics()` returns ONE placement for the whole verse (`'low'`; 0.84 in 9:16), so no line jumps or changes size at a cut. Shots are framed so their hero sits above it: if a new framing puts something under the words, move the camera's aim (the hero rises in frame when the aim moves toward the camera), not the lyrics.
- **9:16 stage shots**: `PORTRAIT_LIFT` (top of each section) raises the theatre shots' aim so the spare height shows the backcloth.
- **The letter run** (both propositions): `v2-letter.ts` (`SLIDE_AFTER`, `ENV_BACK`, `ENV_LIFT`, `SLAM`; `cameraA`/`cameraG`).
- **Repaint a backdrop**: v2 `paperSky` / `nightCloth` (v2.ts), the map (`v2-map.ts`), v3 `parlour` / `showHall` (`v3-art.ts`).
- **The show (v3 D)**: the hall's layout is `SHOW_HALL` in `v3-art.ts` (`vx`/`vy` the vanishing point, `ribs`, `spring` the galleries' height, `floor` where the crowd's stands begin, `crowdRows`); the plinths and their winners are `PODIUM` in `v3-pets.ts` (`things`: any of the cabinet's `ItemId`s, 1st to 3rd; `thingScale`; `rosetteDrop` keeps the rosette under the brass cap, and the rosette's tails end above the moulded base, so check the 3rd's short plinth after changing `heights`). The man is `PaperPuppet({ kind: 'man', hat: true })`; his arm `MAN_ARM`, and the ticket hangs `TICKET_DROP` under his hand's grip (`handWorld()`), `TICKET_Z` in front of his card. After any change here run `npx tsx render/qa-contact.ts --video hopes-3d --base <server> --from 62.5 --to 66` (the ticket and its string never touch his figure, his block or the boards).
- **Swap the stage props' places**: the stage-local x constants (`E_*`, `CUSHION_X`, `COUCH_X`, `PODIUM_X`, `MAN_X`, `HOUND_AT`).
- **Re-render** v2 + v3 key frames: `npx tsx render/frames.ts --video hopes-3d --at 33,36.5,40,43.5,46.5,50,52,54.5,57.5,58.6,61,64,65.9 --out /tmp/hc-b --sheet` (add `--w 1080 --h 1920` for 9:16).

## V4 + CHORUS (builder C)

Files: `sections/v4.ts` (+ `v4-time.ts` word times, `v4-set.ts` the set shared by v4 and the chorus, `v4-orrery.ts` the orrery, `v4-study.ts` the billionaire's study on the toy stage, `v4-pie.ts` the two 0.2% pie cards, `v4-hud.ts` paper tags and the pencil hairline), `sections/chorus.ts` (+ `ch-time.ts` word times, `ch-glass.ts` our magnifying glass). Shared hero: `heroes/hc-cabinet.ts` (ITS FAVOURITE THINGS, reused by builder E). Words: `copy.ts` V4, CHORUS, CABINET. Every hit keys to a sung word by its text through `v4-time.ts` / `ch-time.ts` (fallback seconds there are only used if the aligner loses a word). Models: `orrery`, `gentleman`, `top-hat`, `ant` (credits in `docs/models.md`, never in the film).

The set is built once (`getWorld(ctx)` in `v4-set.ts`, cached in `ctx.shared`) and re-parented into whichever section is playing, so v4's last frame and the chorus's first frame are the same stage, the same verdict on the boards.

### Shot table
| time (s) | shot | what's on screen | file | copy group | constants |
|---|---|---|---|---|---|
| 66.2 → "It's" | v4 A LETTER | letter No. 4 shoots from the tube and lands on the blotter turned to us: PROPOSITION No. 4 · IT WILL LEAVE US EARTH with an engraved solar system; the chorus's line prints on it word by word; from "Earth" a cut to a toy-photographer's low view a few centimetres off the desk: the brass orrery on its turned mahogany stand, lit from inside by its own Sun (the planets' day sides face it, the brass catches it), the theatre's footlights beyond; focus racks onto it by "space" | `v4.ts` shotA, `v4-orrery.ts` | V4.card | SHOOT_LEAD, A_FLIGHT (the card's flight: it leaves the bore rolled, `tubeExitPose`), A_CARD_YAW, A_CAM (read, l/p), A_LOW (the low view: cam/look from the orrery's foot, creep, fov; l/p), A_EXPOSURE, RACK_LEAD, RACK_DUR, SUN_LIGHT + STAND (v4-orrery) |
| "It's" → "Go" | v4 B ORRERY | close on the orrery; on "point-two" every planet springs to a size whose AREA is its MASS (Jupiter swells, Saturn grows, Earth shrinks to a speck); tag "each planet resized to its real mass" on Jupiter; the pie card EVERYTHING ORBITING THE SUN, BY MASS (EARTH = 0.2%); on "percent" a vermilion pencil joins the pie's sliver to Earth (0.2% = EARTH); on "starting" the tag IT STARTS HERE · the nearest planet gets used first, and a blue ring on Earth | `v4.ts` shotB, `v4-orrery.ts`, `v4-pie.ts` | V4.orrery, V4.planetPie | RESIZE_FREQ, B_CAM / B_CAM_P (arc), B_LEAN (the lean in to Earth on "starting"), B_PIE_YAW, B_PIE_P, ARMS + B_ORBIT_AT (v4-orrery), JUPITER_MASS_R, SUN_GLOW, SUN_LIGHT (the lamp in the Sun, dimmed with its glow in the mass view), STAND, ORRERY_WIDTH |
| "Go" → "To" | v4 C STUDY | the toy theatre's curtain rises on a painted study: a top-hatted gentleman at his desk, his back to us against a bright window (no face); on "hundred" the camera pushes down into an insert of the two pie cards at the foot of the stage, big enough to read (16:9 side by side, 9:16 one behind the other): EARTH 0.2% · EARTH = 0.2% of everything orbiting the Sun, and HIS FORTUNE · THE ASK 0.2% · $100,000,000 of $50,000,000,000 = 0.2%; on "million" a pencil joins the two slivers: SAME SLIVER | `v4.ts` shotC, `v4-study.ts`, `v4-pie.ts` | V4.moneyPie, V4.sameSliver | CURTAIN_LAG, PIE_LEAD, C_FILL (l/p), C_PUSH_P (9:16: once the curtain is up the camera pushes in from the whole proscenium on the gentleman, landing at the insert's cut; he stood ~30x70 px in the wide, mv-sweep-5), C_INSERT (the SAME SLIVER insert: pie places, camera, lens, lead/dur; l/p), STAGE_LIGHT, STAGE_EXPOSURE |
| "To" → ch | v4 D ANTS | a still view by the palace gate, looking down over the footlights on a column of real ants (sweep 7: well in at the cut, the gate's place and the whole palace in the frame) marching across the boards to the red carpet of a little ornate palace (stucco, arched windows, gilt domes and finials, copper-green onion domes, pennants), which pops up on "palace" (focus racks and tilts up to it); up over the footlights on "ants": he bursts out laughing (big heaves, head back) and flicks the letter up over his shoulder, high past his hat; it lands on the boards beside where the stamp comes down on "agrees": 0.2% · DECLINED; the camera punches in on the print (the chorus opens on the same framing); "He can afford it. He just doesn't care about ants." and the tally tag (4) | `v4.ts` shotD, `v4-study.ts` | V4.stamp, V4.why, V4.tally, V4.palace | MARCH_LEAD, MARCH_DUR, D_STILL, MACRO_SHUTTER, D_WIDE_CUT, D_CAM (from/to/look), LAUGH_LAG, TOSS_DUR, TOSS_ARC + the laugh shader (v4-study), PALACE / PALACE_TONE (v4-study), LETTER_LAND, STAMP_LAG, D_SLAM, VERDICT_CUT, VERDICT_CAM / VERDICT_GRADE / STAGE_INK / STAGE_SOAK (v4-set), SLAM_DIP (kick.ts; 0 after the verdict cut), PLACE.stagePrint (v4-set), TALLY_TAG (v4-hud), ANT_WALK / ANT_WALK_RATE (v4-study) |
| 79.6 → "And" | ch A AVALANCHE | held on v4's verdict and its note; letters start raining into the theatre on "Oh"; the camera cranes up and back over the desk as the tube pours a paper avalanche, every card a different hope (CHORUS.copes); six readable hope cards tumble past the lens from "hopes"; the brass tally spins 4 → 100 between "hundred" and "copes", then 100+ (GRANTED: 0) | `chorus.ts` shotA | CHORUS.copes, CHORUS.copeNo, CHORUS.tally, V4.why | A_HOLD, A_CRANE, A_WIDE (l/p), POUR (lag, rate, centre, radius, slide: sweep 7, each card slides out of the 56 mm bore rolled and unrolls in flight, hc-letter `pour(..., { roll })`), TALLY_FROM, CH_TALLY / CH_TALLY_YAW (where A's brass tally stands), VERDICT_CAM (v4-set), HERO_COPES (v4-set) |
| "And" → "He" | ch B WASTEBASKET | the toy stage: his back to us; letters rain from the flies into his wicker wastebasket until it overflows; he flicks one in on "billionaire" | `chorus.ts` shotB, `v4-study.ts` (rain) | — | B_CAM (l/p), FLICK_LAG, STUDY.rainRate/rainFall (v4-study); the letters in the basket stay inside its wicker (`BASKET_PROFILE`, `BASKET_FIT`: each letter's centre is moved in from the wall, or up where the basket is too narrow, so no corner pokes through; sweep 7) |
| "He" → "We" | ch C HUNTING | he faces us behind THE DAILY FORTUNE (the paper hides his face), not looking; our brass magnifying glass stands up over our letters low in the frame, its lens facing us, hopping from letter to letter (frantic, then each hope held) with the hope magnified and readable in it; on "you're" focus racks from him to the glass | `chorus.ts` shotC, `ch-glass.ts` | CHORUS.newspaper, CHORUS.lensFind | C_CAM (l/p: camera, glass offset, aim, lens), C_HOPS, C_SPREAD, RACK_C_LEAD, RACK_C |
| "We" → "No" | ch D CABINET | THE MACHINE door swings wide on "We", into the office toward us (`DOOR_IN`, hc-office `LEAF_IN`: swung away, the 0.86 m leaf went through the cabinet 0.4 m behind the doorway); behind it the glass cabinet ITS FAVOURITE THINGS lights shelf by shelf and its doors open; the camera pushes through the doorway to the one empty plinth, picked out on "things": HUMANITY · not selected | `chorus.ts` shotD, `heroes/hc-cabinet.ts` | CABINET | DOOR_OPEN, DOOR_IN, LIT_LAG, BEHIND_GLOW, D_CAM / D_CAM_P, PLACE.cabinet / cabinetH (v4-set) |
| "No" → patter | ch E NO ×5 | five hope cards on the blotter (NO_COPES); five stamps, one slam per sung "no", left to right (portrait: a staggered column), red NO on each | `chorus.ts` shotE | CHORUS.no, CHORUS.copes | E_ROW (spots, spotsP, cam), E_SLAM, NO_COPES (v4-set), NO_INK (v4-set) |

Lyrics: v4 A/B/C and the chorus B lyrics sit low (`LYRIC` at the top of each section file, [landscape, portrait]); v4 D and the chorus A/C/D/E sit high over the dark top of the frame. Both sections spread `VOICES` (chorus = letterpress caps, the debunker = serif italic).

### Facts on screen (all from the brief)
- Earth = 0.2% of everything orbiting the Sun (by mass). Never "of all the mass". The pie uses NASA masses (`MASS` in `v4-orrery.ts`): Jupiter 71%, Saturn 21%, Neptune 4%, Uranus 3%, the four rocky planets 0.4% together.
- The orrery's mass view: radius ∝ √mass, so the area you see is proportional to mass (Jupiter ×2.3, Earth 1/18 of Jupiter across).
- $100,000,000 of $50,000,000,000 = 0.2%. Both slivers are drawn the same: 0.72° at twelve o'clock with a loupe (`SLIVER`, `PIE_GEOM` in `v4-pie.ts`).
- The billionaire is a generic backlit figure, his back or his newspaper to us (no face, no likeness).

### ITS FAVOURITE THINGS (`heroes/hc-cabinet.ts`): the API in short
A tall glass-fronted Victorian display cabinet: ebonised mahogany, brass, a gilt frieze with the header, blue velvet inside, three shelves of four turned ebony plinths. Eleven things the machine would rather make, lit from within in Cherenkov blue (crystal lattice, a perfect cube on its corner, a star probe, a levitating mirror sphere, an endless knot, a geodesic shell, 100 watts of cubes, a star wrapped in collectors, a Menger fractal, spiral No. 7, a grown crystal), and one EMPTY plinth on the middle shelf with the cabinet's one engraved brass label: HUMANITY · not selected.
- `const cab = new Cabinet({ env: cin.envMap, height?: 2.0, lights?: true, labels?: CABINET })`; `await cab.ready` (labels drawn); add `cab.group` (origin on the floor at the footprint's centre, +z = the glass front). Builder C stands it in `office.behind` at `PLACE.cabinet` (v4-set), seen through THE MACHINE door with `office.set({ doorOpen, behindGlow: 0.1 })`.
- Every sub-frame: `cab.update({ t, glow?: 0..1, lit?: 0..1 (shelves light bottom to top), open?: 0..1 (its glass doors), empty?: 0..1 (a pale spot on the empty plinth; its label brightens), flash?: 0..1, frost?: 0..1 (glass reflections) })`.
- Points (world): `cab.emptyWorld()` (top of the empty plinth), `cab.emptyLabelWorld()`, `cab.itemWorld(id)`, `cab.headerWorld()`, `cab.centreWorld()`; `cab.size`, `cab.slots`.
- Look: light levels in `LIGHT` (shelf lights, velvet glow, the spot); layout in `L` and `ORDER` at the top of the file; words in `copy.ts` CABINET (reload after editing).
- `beam?: 0..1` (final B only): the museum spot on the empty plinth, `BEAM` at the top of hc-cabinet.ts (`from` the lamp's place relative to the empty place, `aimH`, `angle`, `penumbra`, `power`, `color`, `shaft` the dust shaft's opacity). The lining is `VELVET` (the pile's `sheen` colour and `sheenRough`, the back's `fold` depth and fold `widths`); the folds hang forward of the back board, clear of every plinth. A change to `VELVET` shows in every cabinet shot: check ch D (91.5-93, its close on the empty plinth) and final A/B in both aspects.

### Recipes
- **Change a word**: `copy.ts` V4 / CHORUS / CABINET. The pie cards, the cabinet labels, the newspaper, the lens views and the card titles are drawn at setup: reload the page. The hope titles in the avalanche: `CHORUS.copes` (the first 16 go on the instanced pile; `HERO_COPES` and `NO_COPES` in `v4-set.ts` pick the readable ones).
- **The v4 → chorus seam**: both sections frame the verdict print with `verdictCam()` (`VERDICT_CAM` in `v4-set.ts`); v4 cuts in `VERDICT_CUT` after the die lands and must do so before the chorus takes the screen (just before "Oh"), so keep `VERDICT_CUT` under ~0.5 s.
- **Move a hit**: the named constant in the shot table. The stamp lands on "agrees" + `STAMP_LAG`; the five NOs land ON each "no" (`T.no[k]`); the planets resize on "point-two" (`T.point`, spring `RESIZE_FREQ`); the door swings on "We".
- **Re-frame**: v4 `A_CAM` (reading the card), `A_LOW` (the low view to the orrery), `B_CAM` / `B_CAM_P`, `D_CAM`, `D_STILL` (the ant macro); chorus `A_WIDE`, `B_CAM`, `C_CAM`, `D_CAM` / `D_CAM_P`, `E_ROW.cam` (landscape / portrait values side by side). The study shots use builder B's `theatre.frontShot()`.
- **The orrery's arrangement**: `ARMS` (each arm's angle and drift) and `B_ORBIT_AT` in `v4-orrery.ts`; it is calibrated to shot B's camera, so change both together. Size on the desk: `ORRERY_WIDTH`; place: `PLACE.orrery` (relative to `OFFICE.theatre.pos`). It stands on a turned mahogany stand (`STAND` in `v4-orrery.ts`: foot flare, brass ring, overhang) built at setup to the measured height of the posed model's base disc, so the disc always sits on the ring and the foot on the desk (sweep 7: without it the orrery floated 5 cm over the desk). The Sun is its lamp: `SUN_LIGHT` (power, reach, colour; a point light at the Sun ball's centre, no shadows), scaled with the caller's `sun` like `SUN_GLOW`.
- **The billionaire**: darkness `MAN_TONE`, which way he faces `STUDY.manYaw` / `STUDY.faceFront`, the window rim light in `Study` (`rimLight`, `backLight`), the laugh in the vertex shader (search "belly laugh").
- **The ants**: count `STUDY.ants`, size `STUDY.antLen`, route `STUDY.antPath`, gait `ANT_WALK` (the clip's walking stretch) and `ANT_WALK_RATE`.
- **Re-render**: `npx tsx render/frames.ts --video hopes-3d --at 67,70.5,72.3,74,77,79.2,81,84.5,87.5,89.3,91.5,92.9,93.5 --out /tmp/hc-c --sheet` (add `--w 1080 --h 1920` for 9:16).

## PATTER + INTERLUDE (builder D)

Files: `sections/patter.ts` and `sections/interlude.ts` (shots; every tweakable constant at the top), `sections/patter-time.ts` and `sections/interlude-time.ts` (every word time, keyed by the line's text and then the word's text; `PATTER_HIT`), `sections/patter-props.ts` (the lace valentine, the deed that unrolls with its ribbon and wax seal, and `SolidPrint`, the SMART ≠ GOOD impression with its drawn ≠), `sections/patter-hud.ts` (the paper tags, the woodtype counter, the caption slip, used by both sections), `sections/interlude-globe.ts` (the turning globe: brick chimneys that double, smoke, steam, the sea's boil glow, the hot rim and its light on the desk), `sections/interlude-thermo.ts` (the desk set's thermometer: the `barometer` model with a crisp 0–400 °C scale and a rising column laid over it), `sections/interlude-person.ts` (the paper woman, drawn by builder B's `drawSilhouette`, who comes apart from the edges in), `sections/interlude-atoms.ts` (the engraved H/O/C/N tokens), `sections/interlude-paper.ts` (letters on the desk that brown and curl), `sections/interlude-haze.ts` (real refraction heat haze over the globe). Words: `copy.ts` `PATTER`, `INTERLUDE`. Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots across a cut.

Heroes used: builder A's office (`HcOffice`: lamp, `lampRock` swing, `jolt`, `flap`, `heat`, `lampWarm`, door glow), letters (`PropositionCard`, `Envelope`, `LetterPile` + `pour`, `Tally` + `tallyRoll`, `flight`, `printedAt`) and stamp (`HcStamp`, `slam`, `pump`, `InkPrint`, `inkMotion`); builder B's theatre (curtain down, continuity) and paper-person drawing (`drawSilhouette`, inside `interlude-person.ts`); No. 06's brass mind-instrument (`heroes/cn-compass.ts` `MindInstrument`, variant `alien`, with this film's words SMART / GOOD). Models: `globe`, `barometer` (one of its three finishes, `Wood 01`), plus A's `lamp`, `desk`, `stamp`.

### Shot table: PATTER (93.82–116.75)

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| 93.82 → "grows" −0.1 | A1 | the tube fires card No. 101 (IT WILL GROW MORE MORAL, an engraved owl in a mortarboard under the halo it hasn't got); it skids onto the blotter. Its print band is left clean on purpose (no printed line: the read-along carries it) so the verdict lands on blank paper | patter.ts | `PATTER.moral` | `A1_SHOOT` (it's in the air at the cut, still springing open from the roll it left the tube in: `tubeExitPose`, `PropositionCard.curl`), `CUT_LEAD`, A1 in `camFor` |
| → "Smart" −0.1 | A2 | the brass instrument: the SMART lever climbs in steps as "grows more wise" is sung; the GOOD needle never moves; tags SMART × 1 → × 1,000,000 and GOOD · unchanged | patter.ts | `PATTER.instrument`, `PATTER.readout` | `SMART_FROM/TO`, `SMART_STEPS`, `GOOD_BEARING`, `INSTR_AT/H/YAW`, `INSTR_GLASS` |
| → "Won't" (2) −0.1 | B | high over the card: the stamp's shadow, then SMART ≠ GOOD (heavy woodtype, drawn ≠) lands on "not" in the card's clean band; the camera pushes in until it fills the frame | patter.ts, patter-props.ts | `PATTER.verdictWords` | `B_WORD`, `PRINT_B`, `VERDICT_SIZE`, `VERDICT_STAMP`, `B_PUSH`, `B_CLOSE`, `STAMP_HOVER`, `PAPER_EXPOSURE` |
| → "Smart" (2) −0.1 | C | a lace valentine (To the Machine, with all our love, from Humanity; IT WILL CHOOSE LOVE) flutters down through the lamp light, its heart toward the camera, which follows it down; it lands over the first verdict | patter.ts, patter-props.ts | `PATTER.valentine` | `C_FROM`, `REST.val`; `FLUTTER_FACE`, `FLUTTER_SWAYS`, `VAL_LAYOUT` (patter-props) |
| → "Won't" (3) −0.1 | D | wide, the lamp behind: SMART ≠ GOOD again, harder, on "Smart", in the valentine's plain panel under its heart; the desk jolts and the lamp swings (every shadow swings with it); push in to the verdict | patter.ts | `PATTER.verdictWords` | `D_WORD`, `PRINT_D`, `D_CLOSE`, `SWING`, `KICK` |
| → "Only" −0.1 | E | top down: a rolled deed shoots from the tube, lands, and unrolls on "law": DEED OF PROPERTY · YOUR NEIGHBOURHOOD, a plan of the street, red ribbon, wax seal LAW | patter.ts, patter-props.ts | `PATTER.deed` | `E_SHOOT`, `E_UNROLL`; the flap held wide while the deed is in the mouth (`exitFlaps`, `EXIT_HOLD` in v2-letter.ts) |
| → after "neighborhood" | F | close on the deed: VALID WHILE NEEDED on "needs" | patter.ts | `PATTER.verdictDeed` | `F_WORD`, `PRINT_F` |
| 112.16 → +0.85 → +1.65 | G1–G3 | the flood (orchestra): letters pour from the tube faster and faster (7 → 110 a second), burying the blotter; the stamp thumps over the pile on the beat; the brass tally rolls past 250 | patter.ts | `PATTER.flood`, `PATTER.tally` | `FLOOD_N`, `FLOOD_RATE`, `G2_AT`, `G3_AT`, `G3_AIM`, `PUMP_RATE`, `PUMP`, `PUMP_SHUTTER`, `PILE`, `PILE_THICK`, `SHUTTER_FLOOD`, `SAMPLES_FLOOD`; sweep 7: `FLOOD_SLIDE` (each letter slides out of the bore rolled), `FLOOD_ARC` (low, short arcs), `FLOOD_AREA` (the letters land on the pile's half by the tube), `PUMP_SPOT` (the stamp works the front-left half), `DODGE` (each letter's spot turns round the pile until its flight misses the stamp), `DEED_LIFT` (letters landing over the deed rest on it) |
| "Won't" (4) −0.1 | H | one last letter, half out of the tube (No. 251, addressed TO THE SUPERINTELLIGENT MACHINE), the flap pushed up; it travels rolled (sweep 7: a flat 235 mm envelope came out of the 56 mm bore), a scroll that loosens a little past the mouth (`Envelope.curl()` in hc-letter.ts) | patter.ts | `PATTER.last` | `LAST_OUT`, `LAST_FLAP`, `LAST_ROLL` |
| `PATTER_HIT` − 0.32 | I | wide, side on: the giant stamp sinks into frame, then slams down on everything on the orchestra hit (the take sings no "NO!") | patter.ts | — | `PATTER_HIT` (patter-time.ts), `I_LEAD`, `NO_SINK`, `NO_SCALE`, `SHUTTER_HIT` |
| `PATTER_HIT` + 0.2 | J | from above: NO printed over the whole pile | patter.ts | `PATTER.no` | `J_AT`, `NO_ROT`, `NO_FLOAT` |
| `PATTER_HIT` + 0.72 → end | K | a beat of black (the interlude fades up out of it) | patter.ts | — | `NO_HOLD` |

### Shot table: INTERLUDE (116.75–136.84)

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| 116.75 → "It" −0.12 | K | lights-out (after the patter's 0.28 s beat of black): the office dark but for the door's blue glass and the lamp's dying filament; the room's light comes back up into A (sweep 7: it was a second of pure black, read as a dropped stream) | interlude.ts | — | `LIGHTS_OUT` (the ember, the fill, the exposure), `FADE_IN` |
| → "You're" −0.1 | A | the room fades up; a slow low arc round the antique globe turning in the lamp's last warm light; the MACHINE door behind glows steady and calm (no breathing); the lamp dims | interlude.ts, interlude-globe.ts | — | `GLOBE_AT/H`, `SPIN_RATE`, `SPIN_PHASE`, `LAMP_A`, `GRADE_A` |
| → "And" −0.1 | B | at desk level, a black paper woman stands whole against the door's blue glass for a beat; from "atoms" she comes apart from the edges in (thin parts first, a faint warm edge; the wooden foot is left) as 22 engraved atom tokens (C, H, O, N) lift off where the front reaches and arc into the door's light, kept in focus; tag YOU · carbon · hydrogen · oxygen · nitrogen | interlude.ts, interlude-person.ts, interlude-atoms.ts | `INTERLUDE.atoms`, `INTERLUDE.atomsNote` | `SIL_AT/H/YAW`, `N_ATOMS`, `B_START`, `B_RELEASE`, `B_DRIFT`, `B_FADE`, `B_GOAL`, `B_CAM`, `B_APERTURE`; `RIM_W` (person), `ATOM_D`, `TUMBLE` (atoms) |
| → "till" −0.1 | C | close on the globe's crown, the door's glass behind: one factory (a brick works with a slate gable and a tapering stack: soot ring, dark cap, glowing furnace mouth) sprouts on "factories", then they double every `GEN_DT` (1, 2, 4 … 512) with the counter FACTORIES · each one builds another; smoke rises from each stack; the air starts to shimmer | interlude.ts, interlude-globe.ts, interlude-haze.ts | `INTERLUDE.factories` | `SEED_DIR`, `GEN_DT`, `GENS`, `C_CAM`, `C_AIM`, `C_PUSH`; `CH_GAP`, `MOUTH_GLOW`, `factoryGeometry()` (globe) |
| → "Not" −0.1 | D | the desk set's thermometer in macro (a glass tube in two brass wire clips over an engraved scale): FACTORIES / a few hundred °C names the band up the scale on "oceans", then the red column climbs past WATER BOILS / 100 °C on "boil"; the light turns heat-orange | interlude.ts, interlude-thermo.ts | `INTERLUDE.thermo` | `THERMO_AT/YAW/H`, `TEMP_START/BOIL/END`, `D_CAM`, `D_SHIFT`, `THERMO_TAGS`, `FACT_TAG`; interlude-thermo.ts `GLASS`, `MENISCUS`, `CLIPS`, `ENGRAVE`, `SPIRIT_GLOW` |
| → 136.84 | E | the slow pull-back: a smoking, steaming globe glowing hot on a heat-orange desk, the letters browning and curling, heat haze, the blue door beyond; the caption NOT MALICE · JUST HEAT ("malice", then "heat") | interlude.ts, interlude-paper.ts | `INTERLUDE.caption` | `E_FROM/TO`, `CAPTION_AT`, `SHEETS`, `SHEET_BROWN/CURL`, `HEAT_LIGHT`, `HAZE`, `GRADE_HOT` |

The heat (`heatAt`) starts at "hotter" and is full by "heat"; the lamp's level (`lampAt`) and warmth follow it. Exposure for the patter's paper close-ups is `PAPER_EXPOSURE` (the lamp's pool is hot).

### Recipes

- **Change any word** (the cards, the valentine, the deed, the verdicts, the flood's hopes, the tags, the counter, the thermometer marks, the caption): `copy.ts` `PATTER` / `INTERLUDE`, then reload (card, valentine, deed, atoms and the thermometer scale are drawn at setup).
- **Move a cut**: `starts()` in each section keys every cut to a word in its `*-time.ts`; change the word or `CUT_LEAD`.
- **Move a stamp to another word**: `B_WORD`, `D_WORD`, `F_WORD` (patter.ts) take any key of `FB_PATTER` (patter-time.ts).
- **Move the last NO**: it's keyed to the orchestra hit, `PATTER_HIT` in patter-time.ts (the film's one bare-time hit: there's no sung word). Everything after it (`J_AT`, `NO_HOLD`) follows.
- **Make the lamp swing more or less**: `SWING` (amplitude per slam, decay, frequency); keep each peak (~0.8 × the amplitude) under 0.09 rad, or the shade swings into the theatre's gilt column on the desk's left (sweep 7).
- **The chorus avalanche's look (A, 79.7-82.9)**: `A_WIDE_GRADE` in chorus.ts (exposure, bloom, halation per aspect). **Photosensitivity:** in 9:16 the letters tumbling through the lamp's pool flicker the middle of the frame; round 3 dimmed the portrait wide (exposure 0.8, bloom 0.14) and took it from 4.5 to 1.5 flashes a second. After a change, render 80.5-84.5 at 720x1280 and run the flash meter.
- **Letters out of the tube (chorus A, patter G)**: they leave the 56 mm bore rolled (one turn about the long side, `LetterPile`'s `aCurl` in the vertex shader and its shadow materials), slide out in `slide` s and unroll over the first `unroll` of the flight (hc-letter `PourRoll`; `POUR.slide`, `FLOOD_SLIDE`). Only the part out of the mouth is drawn (`LetterPose.out`). The flood's letters dodge the stamp (`DODGE`): after moving `PUMP_SPOT`, `FLOOD_AREA` or `FLOOD_ARC`, run `npx tsx tools/mvqa/collide.mts --video hopes-3d --base http://127.0.0.1:<port> --from 112.2 --to 114 --maxinst 200` (the stamp's die pressing paper on the pile, 5 mm, is its work).
- **The flood faster or slower**: `FLOOD_RATE` [first, last] letters per second (only the curve's shape: all `FLOOD_N` letters always leave between the flood's start and end); `FLOOD_N` letters in all. **Photosensitivity:** the stamp's `PUMP_RATE` must stay at or under ~2.4 a second (round 3: at 7 it strobed the frame at 4-4.5 flashes a second). After a change, render 111.5-115.5 in both aspects and run `python3 tools/mvqa/flashmeter.py <clip> 0 4 --fps 30 --runs` (round 3: at most 2.0).
- **More or fewer factories**: `GENS` (512 = 2⁹); their pace `GEN_DT`; spacing `CH_GAP` (interlude-globe.ts logs how many it planted; keep it ≥ 2^GENS); their shape in `factoryGeometry()`; the mouths' glow `MOUTH_GLOW`; where the first stands: `SEED_DIR`.
- **SMART ≠ GOOD's look or size**: `SolidPrint` (patter-props.ts) draws the words and the ≠; `VERDICT_SIZE` and `PRINT_B` / `PRINT_D` place it on the card's clean band and the valentine's panel (`VAL_LAYOUT`). Keep it on clean paper: on printed paper it stops reading.
- **The paper woman coming apart**: `B_START` / `B_RELEASE` (when, how long), `RIM_W` (the warm edge), the field blend in `interlude-person.ts` (edges and thin parts go first, her core last); the atoms: `N_ATOMS`, `ATOM_D`, `B_DRIFT`, `B_FADE`; `ATOM_CLEAR` (an atom that lets go low on her starts at least this high over her foot's base, so it never grows up through the sheet she stands on).
- **The thermometer's reading**: `TEMP_START`, `TEMP_BOIL` (passes 100 °C on "boil"), `TEMP_END`; its scale runs `SCALE_MIN`–`SCALE_MAX` (interlude-thermo.ts).
- **The thermometer's glass** (interlude-thermo.ts): one lathe-turned envelope (bulb, neck, bore, domed top) drawn by a small shader that reflects three lights set once in interlude.ts's setup (`setLights`: the lamp's bulb behind it, the room's bounce in front, the door's glass). `GLASS`: `key` (the lamp's warm line, times the lamp's level each frame), `keyExp` (its sharpness), `sheen` (its soft spread), `fill` (the soft line down the front, over the spirit), `rim` (the door's cool line), `edge` (the silhouette hairline), `wall` (the dark of the walls seen edge-on), `core` (the clear middle's veil), `thread` (the empty bore above the spirit), the radii `r`, `bulbR`, `spiritR`. `MENISCUS` (the spirit's dished top and the glass's line there), `CLIPS` (the brass wire clips' heights), `ENGRAVE` (the ticks' and numbers' cut: shadow above, lit lip below, filled cream), `SPIRIT_GLOW` (the spirit's glow, base + per unit of the reading).
- **The thermometer's tags** (interlude.ts): `THERMO_TAGS` (offsets from the 100 and 300 marks, px, per aspect; right of the scale in both), `FACT_TAG` (FACTORIES comes up on "oceans" + [0] over [1] s; WATER BOILS rises from "start" to "boil"). Words: `INTERLUDE.thermo` (`boils`/`boilsAt`, `factories`/`factoriesAt`: each tag's two lines).
- **The heat's look**: `heatAt()` (when), `GRADE_HOT`, `HEAT_LIGHT`, `HAZE`, `SHEET_BROWN`, `SHEET_CURL`.
- **Debug a camera**: append `&dcam=x,y,z,tx,ty,tz,fov,aperture` to the render URL (`--q "&dcam=…"` in frames.ts) to override the shot's camera.

### Gotchas

- The globe model's ball and stand are separate meshes; `HeatGlobe` finds the ball by name, takes its pole axis from the UV rows, and reads land and sea from its map (a warm-ink test), so the chimneys stand on the printed continents.
- The `barometer` file holds three finishes of the same desk set side by side; `DeskThermometer` keeps one (`finish`, default `Wood 01`) and fits only the visible one.
- The instrument's additive glass dome flares hard under the lamp: `INSTR_GLASS` softens it on our instance only.
- `HcStamp.set()` lifts a scaled stamp by `height × scale × 0.6`, so the giant NO's `NO_SINK` heights are small numbers.
- On a section's first frame the scene hasn't been rendered yet: `HeatGlobe.update()` refreshes its parents' world matrices itself (otherwise frame one aims the camera at a stale globe).

### Re-render (both aspects)

```bash
npx tsx render/frames.ts --video hopes-3d --at 95,98.5,101.5,104.5,108,110.5,113.5,115,115.7,116.3,119,123,126.5,128.8,132.5,136 --out /tmp/hc-d --sheet
npx tsx render/frames.ts --video hopes-3d --at 95,98.5,101.5,104.5,108,110.5,113.5,115,115.7,116.3,119,123,126.5,128.8,132.5,136 --w 1080 --h 1920 --out /tmp/hc-d-p --sheet
```

## FINAL + CODA (builder E)

Files: `sections/final.ts` (the final chorus), `sections/coda.ts` (the coda; shots, cameras and constants at the top), `sections/final-time.ts` and `sections/coda-time.ts` (every word time, found by the line's text then the word's text; `FB_*` are the aligned take's seconds, used only if a word goes missing). Coda props: `coda-art.ts` (all canvas art: the P.S. card, the vignette cards, the locket, the specification, the pencil note, the book's cover and pages, the paper hand), `coda-paper.ts` (`PaperCard`: paper in the office light that lets light through when backlit, with a `faceAnchor` for builder A's `InkPrint`), `coda-light.ts` (the candle and its lights, the crack's blue blade with its shadow casters, `wallCaster()`), `coda-lattice.ts` (the grown lattice behind the door, on No. 03's `heroes/growth.ts`), `coda-book.ts` (THE STORY OF US, `riffle()`), `coda-props.ts` (paper hand, locket, pencil, pencil note), `coda-burn.ts` (the blue burn: a full-frame layer drawn last). Words: `copy.ts` `FINAL`, `CODA` (+ `SHARED.endCard`; the final's letters carry the film's own hopes from `V2`–`V4`, `PATTER`, `CHORUS`; the plinth note restates `CABINET.empty`). Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots across a cut. Every place is relative to builder A's `OFFICE` (`rel(BLOT, …)`, `DOOR_L`), so a new office layout carries the coda with it.

### Shot table

| time (word) | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| final 136.8 → "We"² −0.35 | A | the swell: the company on the toy stage in the footlights; every letter lifts off the desk; by the first words the crane has landed right of the theatre on the hero: a hollow vortex of letters round the open MACHINE door, in front of ITS FAVOURITE THINGS (the theatre and the dame's shadow soft and dim at the edge, `SECONDARY`); a slow push | final.ts | film hopes, `FINAL.tally` | `LIFT_FROM`, `LIFT_SPREAD`, `SWIRL_N`, `SWIRL_SCALE`, `AXIS`, `ORBIT_R`, `CLIMB`, `TURN`, `WIDE`, `GATHER`, `SWIRL_CAM`, `CRANE_TAIL`, `SWIRL_PUSH`, `SWIRL_AP`, `SECONDARY`, `FOOT`, `STAGE_KEY`, `STAGE_EXPOSURE`, `COMPANY`, `DAME_X`; 9:16's stage view `STAGE_FILL_P`, `STAGE_AIM_P`, `STAGE_LIFT_P` (a little from above: the marquee's letters above the frame, the letter-strewn desk below, mv-sweep-3) |
| → final end 146.9 | B | the empty HUMANITY plinth between its glowing neighbours, picked out by a warm museum spot from the machine's dark room (sweep 7): it catches the plinth's top and brass and the label, throws the plinth's shadow back onto the case's velvet (hung in soft folds, with a real pile's sheen) and lights an empty pool over it, where nothing's shadow falls, a faint shaft in the dust; letters glide onto the shelf round it and flutter past, clear of the lens and of the spot's near beam (sweep 7: in 9:16 a letter passing a few cm from the spot's lamp bloomed into a white square a third of the frame wide); the button chord flashes the cabinet; the light sinks toward the coda, the spot last. 9:16 is closer and lower, the plinth two thirds down under the pool | final.ts, heroes/hc-cabinet.ts (`BEAM`, `VELVET`) | `CABINET.empty` | `B_LEAD`, `B_CAM`, `B_CAM_P`, `B_PUSH`, `FALL_N`, `SHELF_N`, `FALL_CLEAR` (the fallers' distance from the lens per aspect, the beam's wedge they keep out of: `reach`, `spread`, `side`, `scatter`, `lamp`; hc-cabinet `beamWorld()`), `EMPTY_SPOT`, `BEAM_RISE`, `BEAM_SINK`, `BUTTON_LAG`, `SINK` (the cabinet's place: v4-set.ts `PLACE`) |
| coda 146.9 → "To" −0.3 | A | the candle; the young man's paper standee slides his handwritten card across the blotter (rest on "meaningful"): *P.S. Would it at least be meaningful?*; focus racks flame → card on "But"; push in until it reads | coda.ts | `CODA.card` | `YOUTH`, `SLIDE`, `CARD_AHEAD`, `CARD_SKID` (`CARD_REST` is derived), `CARD_YAW`, `YOUTH_YAW`, `CANDLE` |
| → "Will" −0.3 | B | on his card (16:9: from low, him whole beside it, the MACHINE door beyond): the blade of blue falls across it as the door opens ("replaced"); then a cut on "something" down the crack's axis into the doorway: the grown lattice, one big structure with a great trunk, glowing in the machine's dark room ("something smarter") | coda.ts, coda-light.ts, coda-lattice.ts | — | `B_LEAD`, `AJAR`, `AJAR_DUR`, `CRACK_CAM_D`, `CRACK_EYE`, `BEHIND_GLOW_B`, `LATTICE_OFF`, `LATTICE_SIZE`, `LATTICE_GLOW`, `CRACK`, `B_SIDE_P` (9:16: his block and hand out of frame), `B_LOW` (16:9, sweep 7: low in front of his card looking up the desk to the MACHINE door, him whole on his block beside the card, so the crack opens and its blade comes down the desk to the card in one frame; `beam`/`crack` soften the sheet and the light for this view, which looks toward the gap) |
| → "Will"³ −0.3 | C | his paper hand holds the engraved cards up into the light: LAUGHTER ("laugh"), WONDER ("gasp"); the light goes straight through | coda.ts, coda-art.ts, coda-paper.ts | `CODA.vignettes` | `C_LEAD`, `HOLD`, `RISE_LEAD`, `SWAP`, `HAND_H`, `CRACK_CD` |
| → "It" −0.3 | D | LOVE ("love"); then a locket lowered on its chain ("loved") opens on two profiles ("ones" → "yours"), *yours* inside the lid; nothing changes | coda.ts, coda-props.ts | `CODA.vignettes.hands`, `CODA.locket` | `D_LEAD`, `LOCKET_TOP`, `LOCKET_PUSH` |
| → "It"² −0.3 | E | the patent specification APPARATUS FOR WONDER, LAUGHTER & LOVE · to be built into a thinking machine; the camera moves from the title ("could") to the blank Fig. 1 ("no one knows how") to the foot; a pencil writes *(so far)* under *specification: not yet known* on "So far" | coda.ts, coda-art.ts, coda-props.ts | `CODA.spec` | `E_LEAD`, `SPEC_AT`, `SPEC_YAW`, `NOTE_AT`, `WRITE_DUR`, `CANDLE_E`, `FILL_E`, `E_LYRIC_SWITCH` (9:16: the line moves from above the sheet to below it at the sentence break before "But"; it moved on the sung "how.", mv-sweep-5) |
| → "It"³ −0.55 | F | THE STORY OF US riffles back (a hundred letters, the planets, the cat, two nations, the power station, the motorcar, the telescope, the press, the ships, the first song, the first fire) to Chapter One (a hand on a cave wall) on "story", and closes | coda.ts, coda-book.ts | `CODA.book` | `F_LEAD`, `BOOK_AT`, `BOOK_YAW`, `RIFFLE_DUR`, `CLOSE_DUR`; coda-book.ts `LEAF_TRANSLUCENCY`, `LEAF_SOFT` |
| → "So" −0.45 | G | the wall of portraits (a cut from the book, a slow drift in): the silhouette portraits fade one by one (It, know, what, we, mid-we, were), then their frames; the candle's wash reads the damask to the frame's left edge, and the theatre's header stays below the frame (sweep 7: the left third was black, the header a hot block cut by the frame's foot under the lyric) | coda.ts | — | `G_LEAD`, `G_CAM` (pos per aspect from the door's left edge, drift, fov), `WALL`, `FADE_DUR`, `FRAME_FADE`, `WALL_WASH`, `WALL_AIM`, `PORTRAIT_ENV`, `PORTRAIT_CARD` |
| → "NO" −0.45 | H | low by the young man, then a crane up over the theatre: the debunker's shadow returns on the bare wall beside the open door, still; his card in the candlelight | coda.ts | — | `H_LEAD`, `DAME_X`, `DAME_UP`, `CRACK_H` |
| → burn | I | "NO!": the biggest stamp of the night comes down on his card, lifts, NO in vermilion | coda.ts | `CODA.stamp` | `I_LEAD`, `I_CAM`, `I_FOCUS` (sweep 7: from in front, him whole on his block beside his card), `NO_SCALE`, `NO_PRINT`, `NO_TILT`, `NO_HOLD`, `NO_LIFT`, `CRACK_I`, `DOOR_I` |
| "NO!" +0.35 → 184 | J | the desk ignites in Cherenkov blue from the bottom-left corner and burns to black in 0.6 s; a few embers; the end card, fully up by ~182.7 and held to the end | coda.ts, coda-burn.ts | `SHARED.endCard` | `BURN_LAG`, `BURN_DUR`, `BURN_ORIGIN`, `BURN_SHUTTER`, `EMBER_FADE`, `CARD_LAG`, `CARD_FADE` |

Lyrics: `lyrics()` in each file spreads `VOICES` (or `VOICES_ON_PAPER` over the specification). The young man's question is small (`spoken` scale 0.78) and low; the last "NO!" sits high (0.2, scale 1.25) and holds over the end card. No model credits anywhere in these sections (directive 5).

### Recipes

- **Change any word** (the P.S., the vignette captions, *yours*, the specification, the pencil note, the book's pages, NO): `copy.ts` `CODA` / `FINAL`, then reload (canvas art is drawn at setup).
- **Move a cut or a hit**: the shot starts are `starts()` in each section (each `X_LEAD` before its word); hits are `seg(t, T.<word>, …)` in `update()`. Word names: `FB_CODA` (coda-time.ts), `FB_FINAL` (final-time.ts).
- **The card arrives earlier/later**: `slideK()` (coda.ts) runs from "But" to "meaningful"; he travels `SLIDE`, the card rides `CARD_AHEAD` in front of him and skids `CARD_SKID` on; `CARD_REST` (where the stamp lands) is derived from those.
- **A held card rises sooner**: `RISE_LEAD` (before its word) and `SWAP` (the swap's length); the order of cards and their words is `HELD`.
- **The door opens wider / narrower**: `AJAR` (builder A's `doorOpen`; 0.65 ≈ 65°); the shadow casters and the lattice's keep-out (it grows only beyond the open leaf) follow it, using hc-office.ts `LEAF_AJAR` / `LEAF_OPEN`.
- **The lattice brighter / busier**: `LATTICE_GLOW` (coda.ts); `uEmit`, `uSignal`, `uAct` in `Lattice.update()` (coda-lattice.ts).
- **The riffle faster / the book closes later**: `riffle(t, T.it2 + 0.05, T.storyEnd, …)` and `RIFFLE_DUR` (each leaf's turn; the leaves leave on an even beat and the last lands on "story"); the cover closes from `T.storyEnd + 0.08` over `CLOSE_DUR`. **Photosensitivity:** the riffle is a flash risk (round 3: it strobed at 7.5-8 a second). After any change to the riffle, the leaves' light (`LEAF_TRANSLUCENCY`, `LEAF_SOFT` in coda-book.ts) or the F camera, render 168.5-172.5 in both aspects and run `python3 tools/mvqa/flashmeter.py <clip> 0 4 --fps 30 --runs`: every region must stay at or under 3 flashes in 1 s (round 3: TL 1.5 in both aspects).
- **A different order of portraits fading**: `fadeAt` in `update()` (one word per portrait, in `WALL` order).
- **The burn sooner / slower / from another corner**: `BURN_LAG` (after "NO!" lands), `BURN_DUR`, `BURN_ORIGIN` (uv, y up); the end card comes `CARD_LAG` after the burn starts and fades up over `CARD_FADE`.
- **The swirl thicker / slower**: `SWIRL_N`, `CLIMB`, `TURN`, `ORBIT_R` (final.ts).
- **Re-frame a shot**: its branch in `camFor()` (positions are relative to `BLOT`, `CARD_REST`, `HOLD`, the door); `P` is 9:16.
- **Look-dev a camera**: add `--q "&hccam=x,y,z,tx,ty,tz,fov"` to a frames.ts call (both sections honour it).
- **Re-render** the final and coda key frames:
  `npx tsx render/frames.ts --video hopes-3d --at 139,142.5,145.5,148.5,151.5,155,157.5,160.5,164.5,166.8,171,175.5,178.6,181.8,182.3,183.5 --out /tmp/hc-e --sheet` (add `--w 1080 --h 1920` for 9:16).

### Gotchas

- Things lying on the blotter sit at `OFFICE.slots.card.y` (`BLOT_Y`), the blotter's top: at y = 0 they vanish inside it.
- The lattice must stay in front of builder A's flat backdrop in the machine's room (0.9 m behind the wall) or the backdrop cuts it into fragments (`LATTICE_OFF.z` + half `LATTICE_SIZE.z` < 0.9).
- The crack's light lives behind the wall; `wallCaster()` (an invisible caster the shape of the wall with the doorway cut out) and the leaf's copy keep it to a blade. The final uses the same caster so the office lamp stops at the wall.
- The candle's lights sit just above the flame; its wax is unlit (vertex-coloured glow). Out of focus the flame hands over to a self-defocusing disc (`lensFix()`, call it after `cin.shot`).
- The burn is a clip-space quad (`renderOrder` 10000, no depth): it covers the scene but not the HUD, so the lyric "NO!" and the end card ride over the black.

## Release (exact commands)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). Symlink `assets/models` into the worktree, because the office props, horses, dogs, ants and the gentleman are real models (docs/models.md).

| what | value |
|---|---|
| id | `hopes-3d` |
| audio | `public/audio/hopes-and-copes.m4a` |
| slug | `hopes-and-copes` |
| release folder | `out/films-site/hopes-and-copes/r<N>` (r1 is the first release) |
| phone highlight | starts at 79.5 (the chorus: the avalanche, the cabinet, then the patter's SMART ≠ GOOD and the NO) |
| catalog | No. 07's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/hopes-and-copes/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/hopes-and-copes-720p.mp4` and `/films/hopes-and-copes-720x1280.mp4`
- `video: 'hopes-3d'` and `score: 'hopes-3d'`

## Common edits (song-wide)
- **Change any on-screen word:** edit `copy.ts`. Each builder block above names the group for every shot.
- **Move a hit to another word:** use the section's `*-time.ts`. It finds each word by line text, then word text. The one bare-time hit is `PATTER_HIT = 115.62` in `patter-time.ts` (the take sings no "NO!" there; an orchestra hit takes its place).
- **Retime after a new take:** re-run the aligner (docs/06-sync.md), check the sync sheet, then copy `songs/07-hopes-and-copes/timing.json` to `public/timing/hopes-and-copes.json`.
- **Change the desk layout:** edit `OFFICE` in `heroes/hc-office.ts`. Every section reads positions from it (the theatre slot, the blotter, the tube, the tally, the door). The coda's light casters follow `LEAF_AJAR` / `LEAF_OPEN`.
- **Change the two lyric voices:** edit `look.ts` (the chorus in letterpress caps, the debunker in serif).
- **Colours:** `palette.ts`. Cherenkov blue is reserved for the machine.

## Re-render a single moment
```bash
npx tsx render/frames.ts --video hopes-3d --at 30.3,99.5 --out /tmp/hc
```
```bash
npx tsx render/frames.ts --video hopes-3d --at 30.3,99.5 --w 1080 --h 1920 --out /tmp/hc-p
```

## Gotchas (song-wide)
- **Canvas text:** draw card, label and paper art on software canvases (`willReadFrequently`, see `heroes/hc-art.ts`). With sub-frame jitter, Chrome sometimes returned another canvas's pixels and garbled the glyphs.
- **Stale matrices on a section's first frame:** call `updateWorldMatrix(true, …)` before aiming a camera through a model's `matrixWorld`.
- **Shadows:** `HcOffice.create` turns on renderer shadow maps (PCF) for the whole film.
- **three r186:** `scene.environment` overrides `envMapIntensity` on materials without their own envMap; `restyle()` in hc-office assigns `cin.envMap` explicitly.
- **No credits inside the film** (CLAUDE.md directive 5). Model credits live in `docs/models.md`.
