# Sweep 10: the shared look (look lead)

## Recipe (film builders: read this section; use only what is marked gated)

Every option is off by default: a film that sets nothing renders exactly the frames it rendered before.

**How to switch an option on**
- For the whole film, once at build: `cin.filmLook = { ao: 0.7, contact: 0.6, film: 1 }`. It is laid on the default grade every frame, before the section's `update`.
- For one shot, in the section's `update`: `cin.grade.ao = 0.7` (the grade is reset every frame, so set it every frame the shot runs).
- To look without editing a film: add `&lookdev=ao:0.7,contact:0.6,film:1` to the studio URL, or `--q '&lookdev=...'` to `render/frames.ts`. Vectors are `a/b/c` (`aoTint:0.3/0.2/0.14`). `&lookdev=ao:0.7,groundView:true` shows the grounding alone on grey.

**Gated options (batch 1, on main since `7f76f4405`)**

| option | call | start value | notes |
|---|---|---|---|
| Ambient occlusion | `grade.ao` (0..1.5) | 0.7 (0.4 to 0.5 on dark props and on flat paper sets; up to 0.9 for toys and boards) | `aoRadius` in world units (unset: 0.06 x the focus distance, so it follows the shot's scale; set it to pin it through a focus pull). `aoTight` (0.22: the dark line at a contact, as a fraction of the radius). `aoTint` ([0,0,0]; a warm dark like [0.3,0.2,0.14] reads as bounce on paper and wood). `aoKeep` ([2.5,6]: scene-light range where hot pixels keep their light) |
| Contact shadows | `grade.contact` (0..1) | 0.6 | `contactLength` in world units (unset: 0.025 x the focus distance). `contactLight`: a light or a world position. Unset, it takes the brightest visible light with `castShadow`; with no such light it does nothing (quiz 34.49), so name the key: `cin.grade.contactLight = keyLight` |
| Film curve | `grade.film` (0..1: a mix from the old curve to a filmic one with a real shoulder; mid-grey holds) | 1 (0.6 on dark sets and on pale paper films) | `filmContrast` (1.35; 1.2 is gentler in the blacks). `filmDesat` (0.6: how fast highlights go to white) |

**Gated option (batch 2, `25a7effd3` on `mv10-look`): the lens fill**

| option | call | start value | notes |
|---|---|---|---|
| Lens fill | `grade.dofFill` (0..1.5) | 1 | The depth of field drew 8 separate copies of anything far out of focus (No. 05's tubs behind the cone, No. 07's Saturn rings). With the fill on, the copies melt into one soft blur; what is in focus and the lyric are untouched. Film-wide: `cin.filmLook = { dofFill: 1 }` (add it to the film's other look fields). One shot: `cin.grade.dofFill = 1` in that section's `update`. Try it first with `&lookdev=dofFill:1`. It needs an aperture (`cin.lens.aperture > 0`) and does nothing without one. 1.3 to 1.5 is creamier; below 1 the copies start to show again |

- Switch it on in: **No. 05** (every macro), **No. 07** (the table-top shots), **No. 11** (the pocket drop and the close shots). Any other mesh film (02, 04, 06, 09, 10, 13, 14, 15, 16, 17) with a shot where the background or foreground breaks into copies: check that shot with `&lookdev=dofFill:1`, then set it film-wide. The shader-only films (01, 03, 12, 19) gain nothing: their pictures write no depth.
- Limits: only what writes depth is filled. An additive sprite or a pane of glass (`depthWrite: false`) takes the blur of the surface behind it; over the empty far plane it is left as before. Small glints on a surface that is only just out of focus keep faint copies (the fill there is under a pixel).
- Cost: none measurable on No. 05's macro (60 frames at 1080p, 0.38 s a frame with and without, rendered side by side).
- Proofs in `out/review/mv10/look/`: `doffill-icecream-32.30-before-after.jpg`, `doffill-icecream-32.30-crop-before-after.jpg` (full size), `doffill-hopes-69.82-before-after.jpg`, `doffill-icecream-32.30-916-before-after.jpg` (9:16), `doffill-icecream-32.3-2s-before-after.mp4` (two seconds, before | after; frame-to-frame change in the blurred background 3.49 with the fill against 3.77 without: no added shimmer).

**Gated (round 2, step 1, `5716386e9` on `mv10-look`): grounding holds near the lens**

- Nothing to set: it is part of `ao` and `contact`. `cin.filmLook = { ao: 0.7, contact: 0.6 }` now holds on a shot with a piece or a hand in front of the focus plane, so those shots need no per-shot `ao: 0`.
- What was wrong: the grounding's reach is one size in world units (a share of the focus distance). A piece much nearer than the focus plane was smaller than that reach, so all of it counted as a crease: No. 02's ape piece at 24.5 went black, the fist at 80.2 went dark.
- What it does now: in front of the focus plane the reaches shrink with the distance (the same reach on screen as at the focus plane), and what the lens blurs away there loses its grounding. At and behind the focus plane the picture is as before.
- `aoNear: 0` brings the old behaviour back. It is there for look-dev pairs (`&lookdev=aoNear:0`), not for films.
- A hand that is in focus is the next block (`aoAngle`).
- Cost: a few sums per pixel, no added texture reads; not timed.
- Proofs in `out/review/mv10/look/`: `aonear-andyet-off-before-after.jpg` (No. 02 at 24.5, 72.5, 80.2, 107.5: off | before | after), `aonear-andyet-crops-before-after.jpg` (the hand at 107.5 at full size, the hand at 72.5, the piece at 24.5), `aonear-sixteen-before-after.jpg` (No. 10 at 3.4 and 20.9: the printer a touch lighter at its near edge, the rest the same). No. 07 at 69.82 and 30: the same to the eye and by measure.

**Gated (round 2, step 2, `f6ba3c44b` on `mv10-look`): no dark streaks on a hand in focus (`aoAngle`)**

- Nothing to set: `ao` now uses `aoAngle: 0.3`. `cin.filmLook = { ao: 0.7, contact: 0.6 }` holds on a hand close-up, so No. 10 can drop `HAND_LOOK` and No. 02 its per-shot `ao: 0`.
- What was wrong: the occlusion counted every neighbour that rose above the surface at all, and counted near ones most. Fine, shallow modelling (the tendons on the back of a hand) drew dark streaks.
- What it does now: a neighbour occludes by how far it rises above a slope of `aoAngle` (the sine of the angle; 0.3 is 17 degrees). Real creases and contacts (a piece on a board, a finger on a key) keep their weight.
- To tune one shot: `cin.grade.aoAngle = 0.2` keeps more of the soft shading in shallow hollows; `0.4` leaves only real creases. `aoAngle: 0` is the old behaviour (look-dev pairs: `&lookdev=aoAngle:0`).
- Cost: one square root per sample (12 a pixel); not timed.
- Proofs in `out/review/mv10/look/`: `aoangle-sixteen-20.9-before-after.jpg` (No. 10's hand, full size), `aoangle-sixteen-20.9-off-0.2-0.35.jpg` (off | 0.2 / 0.35 | 0.35 with a bounce lift that was tried and dropped), `aoangle-andyet-hands-off-0-0.2-0.35.jpg` (No. 02 at 107.5 and 72.5), `aoangle-films-before-after.jpg` (No. 10 at 3.4 and 235, No. 07 at 69.82 and 30: the same to the eye).

**Gated (round 2, step 3, `bf823cbc0` on `mv10-look`): `ao` leaves designed seams alone (`aoWidth`)**

- No. 05's wish: with `ao: 0.5` each scoop's curl seam drew as a hard dark line. Most of the fix was already in step 2: with `aoAngle` at its default the seam is a faint trace, so No. 05 can take `ao` now. `aoWidth: 0.3` removes the trace.
- Call: `cin.filmLook = { ao: 0.5, aoWidth: 0.3 }` (per shot `cin.grade.aoWidth`; look-dev `&lookdev=ao:0.5,aoWidth:0.3`). Default 0: every crease counts, frames identical.
- What it does: neighbours nearer than that share of the wide reach count less and less, so a crease narrower than it draws no line. The wide shading (between the stacked scoops, under the cone) stays. It also softens the tight line at a contact, so use it where seams read as dirt, not everywhere.
- Cost: none.
- Proof: `out/review/mv10/look/aowidth-icecream-157.6-none-old-angle-width0.3.jpg` (No. 05 at 157.6, full size: no `ao` | `ao: 0.5` with the old estimator | `ao: 0.5` today | with `aoWidth: 0.3`). `aoWidth: 0.5` looks the same as 0.3 there.
- Try it: No. 05; any film where a modelled seam or panel gap draws as a line with `ao` on.

**Gated (round 2, step 4, `2381e25ef` on `mv10-look`): a toe lift in the film curve (`filmToe`)**

- Call: `cin.filmLook = { film: 0.5, filmToe: 0.6 }` (0..1; per shot `cin.grade.filmToe`; look-dev `&lookdev=film:0.5,filmToe:0.6`). Default 0: the curve as it was, frames identical.
- What it does: below mid grey the curve's contrast (`filmContrast`, 1.35) eases toward 1, channel by channel, so a warm mid-dark keeps its green and blue instead of going toward burnt, and shadows hold their level. Mid grey and everything above it don't move.
- Its size on No. 05, measured on the cone at 76.0 (darkest level / mean saturation): no `film` 59 / 26.5; `film: 0.5` 54 / 30.5; with `filmToe: 0.6` 58 / 30.1; with `filmContrast: 1.15` as well 61 / 28.2. So the toe gives the darks back, and the rest of "burnt" in a high-key film is saturation from the contrast above mid grey: **No. 05's line is `{ film: 0.5, filmContrast: 1.15, filmToe: 0.6 }`**. At 32.3 the toe changes nothing: that frame sits above mid grey.
- Cost: none.
- Proof: `out/review/mv10/look/filmtoe-icecream-76-none-film0.5-toe0.6-contrast1.15toe0.6.jpg` (the cones at 76.0, full size: none | `film: 0.5` / with `filmToe: 0.6` | with `filmContrast: 1.15` too).
- Try it: No. 05. Not yet tried on a dark set, where it should matter more (No. 04, No. 02's grove: anywhere `film` sinks warm shadows).

**Gated (round 2, step 5, `14eaf978b` on `mv10-look`): a cap on what feeds the bloom, per shot or film (`bloomCap`)**

- Call: `cin.grade.bloomCap = 1.6` on the shot, or in `cin.filmLook` (look-dev `&lookdev=film:1,bloomCap:1.6`). Unset: the bloom as it was, frames identical.
- What it does: a pixel hotter than the cap feeds the bloom as if it were the cap. The picture itself is untouched: only the glow around it shrinks.
- Values, from No. 02 at 140 with `film: 1` (the bridge's big type bloomed into a white blob above the lyric row): at 1.6 the type is crisp with a tight glow and the lyric is as before. At 3 almost nothing changes there: that type is wide, not hot. So 1.5 to 2 for hot type and bright cards; 3 and up only catches lamps and glints.
- Cost: none.
- Proof: `out/review/mv10/look/bloomcap-andyet-140-film1-off-1.6.jpg` (full size: top `film: 1`, bottom with `bloomCap: 1.6`).
- Try it: No. 02 at 140, No. 05's macro glints, any shot where type or a card blooms into the lyric row. Not done: a 9:16 pair.

**Gated (round 2, step 6, `0d9312c99` on `mv10-look`): a bloom cap for one material (`capLight`)**

- Call: `import { capLight } from '../cinema.ts'` (the path from your file), then `capLight(material, 1.2)` once, after any other `onBeforeCompile` patch on that material. It returns the material. Nothing calls it by default, so frames are identical until a film does.
- What it does: that material's light is clamped at the cap (scene light: 1 is paper white), hue kept, before it reaches the frame. Below the cap its picture is the same; above it the highlight goes flat at the cap, which the curve shows as near white anyway. It stops feeding the bloom the way an HDR glint does, and thin specular lines crawl less (the clamp is before the multisample resolve). It also caps that material's out-of-focus discs.
- Values, from No. 06 at 82.5 with the brass at `aniso: 0.5` (the setting the builder had to revert). Dark sky beside the instrument, 0..255: 11 at base; 91 with anisotropy uncapped (the veil); 30 with `capLight(brass, 2)`; 10 with `capLight(brass, 1.2)`. So 1.2 for polished metal that mirrors a hot light, 2 if some glow is wanted, 3 and up for glints only. At 1.2 the rings are still lit all the way round: whether `aniso: 0.5` is the look is No. 06's call (try 0.2 to 0.3 with the cap).
- Per shot: `material.userData.lightCap.value = 3`.
- A custom `ShaderMaterial` needs `#include <tonemapping_fragment>` in its fragment shader; without it the helper warns in the console and leaves the material alone.
- Cost: none measurable (one multiply per fragment).
- Proof: `out/review/mv10/look/caplight-nest-82.5-base-aniso0.5-cap2-cap1.2.jpg` (base | `aniso: 0.5` / with cap 2 | with cap 1.2).
- Try it: No. 06 (the brass, so the rings can take anisotropy and a brighter window card), No. 02's big type material if `bloomCap` on the whole shot takes too much from the rest, any film with a small lamp or polished edge that veils the lyric.

**Gated (round 2, step 7, `a786a6e69` on `mv10-look`): a contact line on a macro, not a band (`aoReach`)**

- Line: `cin.grade.aoReach = 0.02` in the macro shot's frame code (with `ao` on), or `aoReach: 0.03` in `cin.filmLook` for a film that is all table-top. Look-dev: `&lookdev=ao:0.5,aoReach:0.02`. Unset, frames are identical.
- What it is: the grounding's reach as a share of the focus distance, when `aoRadius` is unset. The default is 0.06. Because the reach follows the focus distance, it is the same share of the frame in every shot (about a ninth of the frame height at the focus plane). That suits a room; on a macro it is several widths of a thin thing (a cable, a stem, a wire), so the surface behind it takes a wide dark band.
- Values, from No. 09 at 40.0 with `ao: 0.5` (the cable beside the phone): 0.06 (unset) a band about three cable widths wide and a dark halo round the plug; 0.03 a band about one cable width; 0.015 a contact line. So 0.015 to 0.03 on macros; leave wides alone.
- `aoRadius` (world units) still wins when set: use it to pin the reach through a focus pull. `aoReach` is the one to put in a film-wide look, because it travels from shot to shot.
- Cost: none (one uniform's value).
- Proof: `out/review/mv10/look/aoreach-quiz-40.0-none-ao0.5-reach0.03-reach0.015.jpg` (1:1 crops: none | `ao: 0.5` / with `aoReach: 0.03` | with `aoReach: 0.015`).
- Try it: No. 09 (40.0 and its other close shots of the phone and cable), No. 05's macros, No. 06's close instrument shots, any film where `ao` draws a band behind a thin thing near a surface.

**Gated (round 3, step 2, `kit/env.ts`): a room for metal, lacquer and glass to reflect**

- What it is: a procedural room (a floor, walls, a ceiling and up to 8 soft light cards: a window with glazing bars, a warm bounce, a lamp, a strip) drawn by one shader and prefiltered once into an environment map. No assets, the same on every run, about 15 ms once per room (cached), nothing added to a frame. Nothing calls it by default.
- Try it without editing a film: `&envdev=desk` on the studio URL, then any of `,k:1.2` (strength) `,fill:0.2` `,turn:40` (degrees) `,blur:0.01` `,up:z` `,all:1`. Without `all:1` only shiny materials take it (metal, roughness 0.35 or less, a clearcoat, glass); with it the whole set is lit by the room too.
- The calls (in a film's setup, after its meshes exist):
  - `import { envRoom, useEnv, shiny } from '../../kit/env.ts'` (the path from your file)
  - `const use = useEnv(root, envRoom(cin, 'desk', { turn: 30 }), 1, { only: shiny });` Every shiny material under `root` reflects the room. `use.set(0.6)` per shot; `use.turn(radians)` to slide the window over the metal with a move.
  - **`fill`** (`envRoom(cin, 'console', { fill: 0.15 })`, 0..1.5, default 1) scales the room's walls and its broad front card. 1 keeps flat metal plates lit. On glass, gloss paint and dark sets that fill is a milky veil: use 0.1 to 0.25 there, and only streaks and glints are left.
  - `filmEnv(cin, 'studio', 1)` makes a room the film's default environment (fill light included) for materials without a map of their own.
  - Your own room: `envRoom(cin, { ...ROOMS.desk, cards: [...ROOMS.desk.cards, { at: [150, 20], size: [8, 60], color: 0xffffff, power: 5 }] })`. A card is `at: [turn, rise]` degrees from the subject (turn 0 = +z, where the camera usually stands; 90 = +x; rise 90 = overhead), `size` in degrees, `power` in scene light (1 = lit paper; a window 4 to 8), `soft`, `round`, `bars`.
- The rooms and who should try them:

| room | what is in it | try it on |
|---|---|---|
| `desk` | a tall cool window high left (2 x 3 panes), a warm bounce low right, a lamp behind, a lamp-warm front card | No. 13 (odometer, wrench, rule, binding), No. 07 |
| `console` | two fluorescent strips overhead, green-grey walls, amber glow from below, a cool doorway behind | No. 14 (gauge and nixie glass, chrome frames and screws) |
| `evening` | a dusk-blue window left (2 x 2 panes), a warm shaded lamp right, its glow on the ceiling | No. 02 (the lens, the balance, the stand), No. 11, No. 16 |
| `night` | a small moon high left, a cool line behind, one warm practical | No. 06, No. 10, No. 17 (not judged on a film yet) |
| `arcade` | a magenta tube left, a cyan tube right, a warm marquee of panels overhead | No. 09, No. 02's pinball metal (not judged on a film yet) |
| `studio` | a big softbox overhead, a cool and a warm rim strip behind, a table bounce | No. 04's lacquer, No. 05, anything neutral (not judged on a film yet) |

- Three things to know before judging it:
  1. **A flat plate shows one patch of the room**: what lies in its mirror direction. Polished curves (a lens, a tube, a knob, a rounded edge) show the cards; a flat brushed plate shows a gradient at most. If a plate goes dark, the room is turned wrong for that shot: `turn` it. A film whose up isn't +y passes `up` and `front` to `envRoom`.
  2. **An environment is also the fill light.** That is why `only: shiny` is there. Without it, matte paper and walls take the room's (dimmer, shaped) fill.
  3. **`envMapIntensity` starts to count.** three ignores it on a material with no map of its own (it took the default room at 1). After `useEnv` it multiplies. A material built with 0.3 gets 0.3.
- Cost: none per frame (every Standard material already reads an environment map).
- What the proofs show (full size, before | after, `out/review/mv10/look/`; each made with `&envdev=`, no film edited):
  - **No. 14 at 100.0**, `console,fill:0.15,k:0.6` (`env-pc-100-console-before-after.jpg`, `-916-`): the nixie tubes' glass takes the ceiling tubes as thin streaks over each dome and a line down each side, and stays clear; in 9:16 the GONE lamp's bezel becomes a chrome ring and the screws catch light. The gloss paint is shiny too and lifts a little (the deep green shadows go paler): **give the room to the glass and chrome roots only**, not the panel. At `fill: 1` the glass went milky: keep it at 0.1 to 0.25 in this film.
  - **No. 02 at 48.0**, `evening,fill:0.25` (`env-andyet-48-evening-before-after.jpg`, `-916-`): the lens's brass rim reads as a round bar lit all the way round instead of two thin highlights, the handle as a tube; the glass stays dark and clear. A modest, clean gain. At `fill: 1` the lens took a grey veil.
  - **No. 13 at 104.8**, `desk` (`env-try-104.8-desk-before-after.jpg`, `-916-`): the brushed odometer is almost the same (a slightly stronger gradient on the plate, the plinth and the GUESS plate a touch darker). Brushed brass is too rough to show cards: **no clear gain on this shot**. The room should earn its place on the film's polished parts (the wrench, the rule's edge, the binding), which were not in a shot I found; a first, darker version of the room with no front card turned the plate black, which is why every room has one.
- Not judged on a film: `night`, `arcade`, `studio` (the same code; their values are first guesses). `use.turn()` follows three's `envMapRotation.y`; its sense against the baked `turn` was not checked. No clip: the map is fixed, nothing in it changes with time.
- Default path: quiz 34.49, world 54.58, ladder 120.18 hash the same with the kit and the `envdev` hook in.

**Round 3, step 3: No. 17's "hollow" out-of-focus tubes at 142.5: not a renderer fault at release size; nothing changed**

- What was reported (17.md): with `dofFill: 1` a thin bright tube far out of focus draws as two parallel lines.
- What the frame shows at release size, with `dofFill: 1` and without: in 16:9 (1920x1080) the tubes behind the NOTICE plate (the raised fists above its top edge, the letters above the lyric plate) are single solid soft strokes at 1:1 and at 3x. In 9:16 (1080x1920) the figures stand clear of the plate: every tube is one solid line; the pairs of parallel lines there are the figures themselves (each limb is drawn as an outline, two tubes).
- Where the two lines do show: in a 960x540 probe of the 16:9 frame the same far strokes come out as a two-lobed band (`thin-ladder-142.5-probe540-vs-1080-fill1-fill0.png`: top the probe at 4x, then 1080p with the fill, then without). The tubes' minimum width in pixels and their halo don't shrink with the frame while the lens's blur does. **Judge this shot at 1920x1080, not at probe size.**
- Tried and reverted: `dofFar` (the fill treating what wrote no depth as standing at a given distance, with a nearer-only spread and no leak of a blurred background over an in-focus edge). A real gap in the fill (it leaves the empty background alone, and its 12-point look-around misses anything a few pixels wide), but at 142.5 it changed almost nothing (mean difference 0.06% in 16:9, 0.08% in 9:16) and it blurred the near rain as if it were far (`thin-ladder-142.5-916-fill1-vs-far.jpg`). Not clearly better, so it is not in the code. If a film shows a thin out-of-focus thing against a background with no depth staying as separate copies at full size, that is the fix to rebuild: a second fill shader where no-depth pixels take `min(uCoc * abs(1/far - 1/focus), uMaxR)`, a tap behind the centre reaches only as far as the centre's own radius, and sprites that defocus themselves are left out.

**Gated (round 3, step 4, `heroes/ic-saucer.ts`): a coating on `addGlass`**

- Call: `addGlass({ envK: 1.3, coat: 0.3 })`, or `coat: { k: 0.3, tint: 0xdfe8ff, far: 0x7bffc0, edge: 0.8 }`. Glass built without `coat` is the material it always was (no shader patch, the same program). Try it first with `&glasscoat=0.3` on the studio URL (k : tint hex : far hex : edge): it coats every `addGlass` that has no coat of its own.
- What it is: `addGlass` is glass that only adds its reflections. Bare, it mirrors 4% of the room square-on, so a face turned to the lens (a gauge, a dome, a phone) is nearly invisible. `k` raises that floor (0.3: 13%; 1: 34%), the clearcoat's own Fresnel still takes it to full at a glancing angle; `tint` and `far` colour the reflections square-on and at the rim (a coated lens: violet `0xa88bff` to green `0x7bffc0`); `edge` (default 0.5) brightens the glancing rim, the bright line round a dome or a bevel.
- Values: **0.2 to 0.3, white**, for gauge glass, a dome over a dial, a watch crystal, phone glass (add `tint: 0xdfe8ff, edge: 1` for a phone's cool bevel line). A coloured coat at 0.3 or less. The reflection lies over whatever is behind the glass, as on real glass: at `k: 0.5` with the violet coat No. 06's dome put a violet veil on the black needle and its word. Where a word sits behind the glass keep `k` at 0.3 or under, or lower `envK`.
- It reflects what the material's environment holds: pair it with a room from `kit/env.ts` at `fill: 0.15` (streaks, no veil).
- Cost: none measurable (three sums per fragment of glass).
- Who: No. 14 (gauge faces and the meter wall, if their glass moves to `addGlass`; today they are film-local materials), No. 11 (the phone's front glass, the same), No. 05 (the saucer's canopy and the bubble: `coat: 0.2`), No. 06 uses its own `domeGlass()` and needs nothing.
- Proof: `out/review/mv10/look/coat-nest-82.5-bare-violet0.5-0.3.jpg` (No. 06 at 82.5 with `?cnglass=0`, so the dome is plain `addGlass`; 1:1 from a 960x540 frame: bare | `0.5` violet to green with `edge: 0.8` | `coat: 0.3`) and `coat-nest-82.5-before-after.jpg` (full size: bare | `coat: 0.3`). One film, 16:9 only.

**Judged (round 3, step 5): halation and stable grain. Both stay off by default; a recipe for the films that want them**

- **Grain, the calm setting: `cin.filmLook = { grainRate: 6, grainSize: 1.6, grainSoft: 1 }`** (look-dev `&lookdev=grainRate:6,grainSize:1.6,grainSoft:1`). The default swaps a one-pixel pattern 12 times a second; this crossfades a 1.6 px pattern 6 times a second. Measured on a two-second clip of No. 05 (32 to 34 s, 1280x720, the release's `grain=0.6`), frame-to-frame change of the fine detail in three flat regions (0..255): default 2.34 / 1.57 / 2.31; this 1.75 / 1.04 / 1.85, a quarter to a third calmer, and the clip is 36% smaller at the same quality (2.95 MB against 4.64 MB at crf 16), so a master at a fixed bitrate keeps more bits for the picture. `grainSize: 1.6, grainSoft: 1, grainMids: 1` at the default rate is only 5 to 9% calmer and puts more grain on pale walls: not recommended for high-key films. `grainRate: 0` (one still pattern: paper tooth) was not run.
  - **Not judged by eye in motion** (I can measure a clip, not watch it): a slow crossfade can read as grain that swims. Watch `out/review/mv10/look/grain-icecream-32-2s-rate6-size1.6-soft1.mp4` beside `grain-icecream-32-2s-default.mp4` before a film takes it. Stills at 2x: `grain-icecream-33-default-size1.6mids-rate6.png`.
  - Who should try it: the films with large flat dark or pale fields where the encode crawls (Nos. 02, 10, 11, 17; No. 05's walls). The paper films (12, 13, 15, 19) have their own tooth and should leave it.
- **Halation: off unless the film's medium is film stock or neon (Nos. 16, 17). There: `{ halo: 0.4, haloRadius: 0.6, halation: 0 }`**, and never above 0.4.
  - At `halo: 0.8` every hot white takes an orange-pink fringe: No. 09's phone screen icon at 34.49 and No. 17's white tube figure at 120.18 go pink, and the read-along's sung words pick up a warm edge (the lyric's own glow feeds the same blur). At `0.4` with `haloRadius: 0.6` the frame is close to the default's built-in tint (`halation: 0.25`) with a slightly tighter warm ring.
  - It adds no flicker: the two-second clip with `halo: 0.4` measures 2.39 / 1.59 / 2.33 against the default's 2.34 / 1.57 / 2.31.
  - Proofs: `halo-quiz-34.49-base-0.8-0.4r0.6.jpg` (1:1 from a 960x540 frame), `halo-ladder-120.18-base-0.8.jpg`, `halo-icecream-32-2s-halo0.4-radius0.6.mp4`. 16:9 only; no full-size pair; the lyric's white under `halo` was looked at on No. 09 and No. 17 at probe size only.
- Still not judged: `cin.softLight`, `bloomThreshold` / `bloomKnee` / `bloomFalloff`, `grainMids` on a dark film.

**Which films gain from what** (counted in each film's own folder; shared heroes are not counted, so check with `groundView:true`: if the view shows your objects in grey with dark creases, grounding works on that shot)

| No. | id | class | use |
|---|---|---|---|
| 01 | easy-3d | shader-only | `film` |
| 02 | andyet-3d | mesh | `ao`, `contact`, `film` |
| 03 | grown-3d | shader-only (a few meshes) | `film`; `ao` only where `groundView` shows it |
| 04 | gohard-3d | mesh | `ao`, `contact`, `film: 0.6` (dark set) |
| 05 | icecream-3d | mesh | `ao`, `contact`, `film` |
| 06 | nest-3d | mostly shader, some meshes with shadows | `film`; `ao` where `groundView` shows it |
| 07 | hopes-3d | mesh | `ao`, `contact`, `film` |
| 08 | stick-3d | mixed (few materials of its own) | `film`; check `groundView` |
| 09 | quiz-3d | mesh | `ao: 0.5`, `contact` with `contactLight` named, `film` |
| 10 | sixteen-3d | mesh | `ao`, `contact`, `film` |
| 11 | mini-3d | mixed (meshes, no shadow lights of its own) | `ao`, `film`; `contact` needs `contactLight` |
| 12 | world-3d | shader-only | `film` |
| 13 | try-3d | mesh | `ao`, `contact`, `film` |
| 14 | pc-3d | mesh | `ao`, `contact`, `film` |
| 15 | gold-3d | mesh | `ao`, `contact`, `film` |
| 16 | alarm-3d | mesh | `ao`, `contact`, `film` |
| 17 | ladder-3d | mesh (few shadow lights) | `ao`, `film`; `contact` with `contactLight` named |
| 18 | shut-3d | mixed (few materials of its own) | `film`; check `groundView` |
| 19 | life-3d | shader-only (a few meshes) | `film`; `ao` only where `groundView` shows it |

**What to watch for**
- Grounding needs depth: only what writes depth takes part (not additive sprites, not a full-screen shader void).
- An invisible mesh that still writes depth casts occlusion. If a dark patch appears from nowhere, find it with `groundView:true` and set `depthWrite: false` on the culprit.
- On a dark prop whose only detail is a faint rim light in a recess (quiz's speaker ring), the occlusion sits right on that rim and the detail goes: use `ao: 0.4` to `0.5`, or `aoTint: [0.3, 0.3, 0.3]`.
- On a dark set (gohard's vault) `film: 1` takes near-black walls down to black: start at `film: 0.6`, or keep 1 with `filmContrast: 1.2`.
- After switching `film` on, check the film's own `exposure` and `contrast`: a film that pushed `contrast` to fight the old curve's flatness should come back toward 1.
- A hero's own rim light (a Fresnel term such as `uRimCol * pow(1.0 - max(dot(N, V), 0.0), 4.0)`; `flapboard.ts` has nine, `sd-cards-glsl.ts` too) must read the flat normal. If a bevel, wave or rounded edge bends `N`, keep `vec3 N0 = N;` before the bend and use `N0` in the rim; and keep the rounded edge off a face thinner than about 4 x the bevel width, or the whole face bends. Found by No. 01 (the parked lacquer turned a thin rail flat navy at 45.2); its fix is `089e57eaa` on `mv9-01` (`heroes/ec-lacquer.ts`: `ecN0`, and the `smoothstep` on `vEcHalf`). Nothing in the renderer takes part in this: no look option bends a normal.
- Judge every change at full size in 16:9 and 9:16; the lyric must read as before.

**Not gated yet: do not use** (in the code, run without errors, not judged): `cin.softLight(light, radius)`, `bloomThreshold`/`bloomKnee`/`bloomFalloff`, `grainMids`. Halation and the grain options were judged in round 3 (above): off by default, one recipe each.

Proofs (full size, before | after) in `out/review/mv10/look/`: `ground-gohard-80.26-before-after.jpg`, `ground-hopes-69.82-before-after.jpg`, `film-hopes-69.82-before-after.jpg`, `ground-film-gohard-80.26-916-before-after.jpg` (9:16, all three on).

## RESUME HERE

Branch `mv10-look` (on `origin/mv9-base` of 2026-11-21, merge `84f068ddd`), worktree `out/wt-mv10-look`, dev server 5590 (`bash tools/dev/filmtree.sh mv10-look 5590`; if the bash hangs, kill that bash, the server stays up; it was stopped at the end of round 3). Files: `src/cinema/cinema.ts` (the renderer), `src/cinema/look.glsl.ts` (every sweep 10 shader, so `post.glsl.ts` and the default path stay untouched), `src/cinema/kit/env.ts` (the rooms), `src/cinema/heroes/ic-saucer.ts` (`addGlass`'s `coat` only). Don't edit any of them while a test render runs: the dev server reloads the page under it.

Two traps from round 3:
- **The session scratchpad is shared by every agent of the session.** Another builder overwrote my `fr.sh` mid-run and three of my frames landed in its worktree (removed). Keep helpers and frames in a folder with your own name, never at the scratchpad's top level.
- `render/render.ts` needs `--audio public/audio/<song>.m4a` for a film whose id isn't the audio's name (`icecream-3d` is `ice-cream.m4a`); without it the clip dies at once.

Round 3's five jobs: **1 landed** (`84f068ddd`). **2 `kit/env.ts` gated** (`6a039c330`). **3 answered, nothing changed** (No. 17's tubes are solid at release size; `dofFar` tried and reverted). **4 the coat on `addGlass` gated** (`46cd2ed0b`). **5 halation and grain judged** (off by default, a recipe each; the grain recipe is measured, not watched).

Next, in the order of what films gain:
1. **The rooms on the films that asked**, with their builders: No. 14's glass and chrome roots (`console`, `fill: 0.15`), No. 02's lens, balance and stand (`evening`, `fill: 0.25`), No. 13's polished parts (the wrench, the rule's edge, the binding: find the shot; the brushed odometer gains nothing). Judge `night` on No. 06 or No. 10, `arcade` on No. 09, `studio` on No. 04: their values are first guesses. Check `use.turn()`'s sense against the baked `turn`.
2. **The coat on a second film**: No. 05's saucer canopy and bubble (`coat: 0.2`; find the shot in `icecream/EDIT.md`), and a 9:16 pair on No. 06. No. 14 and No. 11 would have to move their glass to `addGlass` first.
3. **Someone with eyes on motion watches the two grain clips** and says whether `grainRate: 6, grainSize: 1.6, grainSoft: 1` swims.
4. Round 2's kit wishes, still open: (f) No. 02, a helper that gives a section the lyric block's screen rows; (g) No. 03, a scene-colour copy so glass can refract; (h) No. 13, pressed-ink and graphite surfaces in `kit/surface.ts`.
5. Owed from earlier rounds: the lens fill's 9:16 clip and a shot with glass in front of a blurred background; a two-second grounding clip; the timed cost of `ao` / `contact`; `cin.softLight` on a shot with a hard shadow edge.

Default hash after every change: render these frames at 1920x1080 with `render/frames.ts` and compare `shasum` (first 12 hex) to this table. (gohard 80.26 and hopes 69.82 left the table: both films switch look options on now, so they no longer prove the default path. Ladder's frame changed with the film, not with the renderer.)

| frame | sha at `84f068ddd` (round 3) | before (round 2) |
|---|---|---|
| quiz-3d 34.49 | 47d9afbf55b9 | 5f7b9e062cdd (the film changed: the crowd) |
| world-3d 54.58 | fe58f6128a2a | 65481ec66c1e (the film changed) |
| ladder-3d 120.18 | a1d4c973a5a4 | a1d4c973a5a4 |

## Gated head

`46cd2ed0b` (round 3, step 4: the coat on `addGlass`), on `6a039c330` (round 3, step 2: `kit/env.ts`). Each was followed by the three default frames hashing the same as the table (quiz 34.49, world 54.58, ladder 120.18), and No. 05 at 32.3 with `ao: 0.5` hashing the same before and after both (`f1d01faf8d49` at 960x540). `npx tsc --noEmit -p .` clean at both. Not run this round: any film's text audits (no film file changed), a 9:16 pair for the coat, a clip for the rooms (nothing in them moves).

Before them: `84f068ddd` (round 3, step 1: round 2's three commits landed on `origin/mv9-base` of 2026-11-21). The look files are byte-identical to `a786a6e69` (`git diff a786a6e69 84f068ddd` on `cinema.ts`, `look.glsl.ts`, `post.glsl.ts`, `atmosphere.ts`, `dust.ts`, `glsl/`, `kit/` is empty); ladder 120.18 still hashes `a1d4c973a5a4`; quiz and world changed with their films, so the table above holds the new shas. `aoReach` pairs on two films: No. 09 at 40.0 (round 2) and No. 05 at 32.3 (`aoreach-icecream-32.3-ao0.5-reach0.02.jpg`: the wide dark flank on the scoops goes, the crease between them stays).

Before it: `a786a6e69` (round 2, step 7: `aoReach`). Before it: `0d9312c99` (round 2, step 6: `capLight`), `14eaf978b` (round 2, step 5: `bloomCap`), `2381e25ef` (round 2, step 4: `filmToe`), `bf823cbc0` (round 2, step 3: `aoWidth`), `f6ba3c44b` (round 2, step 2: `aoAngle`), `5716386e9` (round 2, step 1: grounding holds near the lens), `25a7effd3` (the lens fill, `grade.dofFill`) and batch 1 (`20a7f08f8`: grounding and the film curve), the last two on main.

- `npx tsc --noEmit -p .` clean.
- Default path byte-identical: quiz 34.49, world 54.58 and ladder 120.18 hash the same before `5716386e9`, after it, and after `f6ba3c44b`; quiz and world again after the merge `cc5c080e2`, after `bf823cbc0`, after `2381e25ef` and after `14eaf978b`; all three after `0d9312c99`; quiz and world after `a786a6e69`.
- Films with `ao` on: No. 10 at 3.4, 20.9, 235 and No. 07 at 69.82, 30, before and after each step: never darker; after `aoAngle` the same to the eye apart from the hand.
- Not done: 9:16 pairs for these two steps, a clip, the timed cost.

## Audit: what the renderer does today

One frame = 8 sub-frames (shutter time + thin-lens aperture on a golden-angle spiral + R2 sub-pixel jitter) rendered into a half-float 4x MSAA target and averaged; then a glow overlay, a 7-mip bloom, and one final pass (aberration, bloom, tinted bloom called "halation", exposure, AgX, lift/gamma/gain, contrast, saturation, vignette, sRGB, the HUD, CRT, flash/fade, grain).

| area | today | gap | sweep 10 answer |
|---|---|---|---|
| Grounding | shadow maps only (PCF), no occlusion anywhere | objects float: no contact darkening under pieces, in creases, where props meet tables | `ao` + `contact` (depth-only, per sub-frame, accumulates clean) |
| Shadows | hard-edged PCF at one fixed softness; no penumbra growth | shadows read as CG stickers | `softLight`: the light moves across its own area per sub-frame, so the accumulation is a true penumbra |
| Reflections | films that use Standard/Physical mostly have no environment, so metal and lacquer reflect black | brass, lacquer, glass look like plastic | `kit/env.ts`: procedural rooms with light cards |
| Material detail | flat roughness and colour on most props | surfaces have no scale cues | `kit/surface.ts` (triplanar bump, roughness breakup, clearcoat/sheen presets) |
| Tone curve | AgX minimal: soft, low contrast, desaturates highlights early | flat mids, weak whites | `film` |
| Bloom | 7 mips of everything, no threshold | bloom greys the whole frame instead of keying on hot pixels | `bloomThreshold`, `bloomKnee`, `bloomFalloff`, a per-material cap |
| Halation | a tint on the bloom, not a separate spread | no red-orange fringe around hot edges | `halo`, `haloTint`, `haloRadius` |
| Grain | new noise every frame, luma-flat | sizzles in flat fields, same in shadows and whites | `grainRate`, `grainSize`, `grainSoft`, `grainMids` |
| Depth of field | thin lens through accumulation, 8 lens points | 8 ghost copies of anything far out of focus | `dofFill` |
| Lyric type | flat emissive | not part of the shot's light | later: opt-in type materials with a highlight crossing the sung word |

## Wishes from film builders

- No. 05, No. 11: the depth of field's ghost copies (batch 2, first). A per-film environment with light cards (soft window, warm bounce).
- No. 06 (brass compass under a glass dome): an opt-in glass option (a coating tint and an inner reflection), and a per-material cap on what feeds the bloom (anisotropic brass rings mirrored the HDR moon and the bloom veiled the dial, so anisotropy was reverted).
- The reference researcher (`references.md` on main), in its order: the key light moved per sub-frame for true soft shadows (`cin.softLight`, built, to prove), contact occlusion (batch 1), tight halation around hot cores (`halo`, built, to prove), tone-weighted grain (`grainMids`, built, to prove).

## Log

- Window 1: the audit, the design, `look.glsl.ts` and the `cinema.ts` hooks (grounding, soft lights, film curve, keyed bloom, halation, grain). First grounding test on `gohard-3d` 80.26: pieces sit on the board and wall seams gain depth, but the single-pass version stippled (dotted rings on the cream pieces). Rebuilt as two passes (a 4x4 ordered rotation, then a 4x4 depth-aware average, shifted half a pixel by sub-frame parity).
- Window 2: stipple gone with the two-pass grounding (gohard 80.26). On hopes 69.82 the fixed world-unit reach (0.6) blacked out the table-top set, so the unset reach now follows the focus distance; both films ground cleanly at `ao:0.7,contact:0.6`. The film curve alone on hopes: richer mids, held blacks, cleaner whites. All options together on hopes: no shader errors. The five default hashes identical on `20a7f08f8`. A 9:16 pair on gohard with `ao`, `contact`, `film` on: the lyric reads, the pawns ground, the reds deepen; the black walls go to black at `film: 1`.
- Window 2, later: quiz 34.49 split by option. `film: 1` alone is fine. `ao: 0.7` takes the speaker's ring away: the ring only read through a faint rim light in its recess, and the occlusion sits on it (the term itself is clean in `groundView`). `contact` alone does nothing there: no visible shadow-casting light, so it needs `contactLight`. Soft lights on gohard 80.26: patch means equal to the baseline, no hard edge in the shot to judge.
- Window 6: the recipe moved to the top with each film's class; batch 2 order from the director (depth of field first).
- Windows 6 and 7: the lens fill built and gated (`25a7effd3`). No. 05 at 32.3: the tubs behind the cone were 8 copies each and are now one soft blur; the scoops, the cone and the lyric are as they were (16:9 and 9:16). No. 07 at 69.82: Saturn's ring copies melt, the sun and the card hold. A two-second clip of No. 05 shows no added shimmer, and the frame time is the same with and without. The five default frames hash identical.
- Round 2, window 1: merged `origin/mv9-base` (a fast-forward). The near-lens grounding fault found and fixed (`5716386e9`): the reach in world units made a near piece all crease, and the estimator's darkness grows as the reach shrinks against the piece. `nearK = min(z / focus, 1)` scales the reaches and the sum; a fade on the near-side lens blur (0.8% to 4% of the frame height) drops grounding from what the lens blurs away. No. 02: the ape piece at 24.5 and the fist at 80.2 are clean, the hand at 72.5 a little lighter, the in-focus hand at 107.5 unchanged. `aoBounce` built for the in-focus hand, not judged yet.
- Round 2, window 2: the in-focus hand. No. 10 at 20.9 split by option: the streaks are the occlusion, not the contact shadow (`contact: 0` keeps them). A bounce lift (Jimenez's fit on the lit colour) at 1.5 and 3 only softened them. An angle bias in the estimator (`aoAngle`) removes them at 0.2 and cleanly at 0.35; default 0.3, gated `f6ba3c44b`.
- Round 2, window 3: `origin/mv9-base` merged (`cc5c080e2`). No. 05's seam at 157.6 split by option: the old estimator draws the curl seam as a dark line, the angle bias already takes it to a trace, and `aoWidth: 0.3` (a floor on the width of a crease that counts) removes the trace; gated `bf823cbc0`.
- Round 2, window 3, later: `filmToe` gated (`2381e25ef`). Measured on No. 05's cone: the toe returns the darks (54 back to 58, 59 without `film`); the saturation the curve adds above mid grey needs `filmContrast: 1.15`.
- Round 2, window 3, later still: `bloomCap` gated (`14eaf978b`). No. 02 at 140: 1.6 pulls the big type's glow in tight; 3 does almost nothing, because that type is wide and only a little over the threshold, not hot.
- Round 2, window 4: `capLight` gated (`0d9312c99`). No. 06 at 82.5 with the brass at `aniso: 0.5`: the veil in the dark sky goes from 91 to 10 with a cap of 1.2 (11 at base).
- Round 2, window 5: `aoReach` gated (`a786a6e69`). No. 09 at 40.0: the band behind the cable is the reach (0.06 x the focus distance is the same share of the frame in every shot); 0.03 leaves about one cable width, 0.015 a contact line. No. 01's navy rail: the hero's own rim term on a bent normal, fixed in its own file; the rule went into What to watch for.

- Round 3 (2026-11-21, one sitting): landed round 2 on the new base (`84f068ddd`). `kit/env.ts` (`6a039c330`): six rooms of light cards; the first, dark version turned No. 13's odometer black (a flat plate mirrors one patch of the room), so every room got lit walls and a front card; that fill then lay on No. 14's nixie glass and No. 02's lens as a milky veil, so `fill` scales it (0.15 to 0.25 on glass and dark sets). No. 17's hollow tubes: solid at 1920x1080 and 1080x1920, two-lobed only in a 960x540 probe; `dofFar` tried, changed 0.06%, reverted. The coat on `addGlass` (`46cd2ed0b`): at 0.3 No. 06's dome reads as glass over the dial, at 0.5 violet it veils the needle. Halation at 0.8 turns whites pink and fringes the lyric; grain at rate 6, size 1.6, soft 1 measures a quarter to a third calmer and encodes 36% smaller.
