# No. 01 "Easy Call": the user's three notes of 2026-10-29 (labels, the glass, the ice melt)

Film: `src/cinema/songs/easy/` (video `easy-3d`, edit map `EDIT.md`, words `copy.ts`). Worktree
`~/code/iabied-musical/out/wt-easyfix`, branch `film-easy-call-fix` (cut from main f48cbdce). Dev server for renders:
the no-reload one, from the worktree, on **:5296** (:5281 and :5282 belong to another agent's `wt-labels` trees):
`npx vite --config tools/i18n/vite.norld.config.ts --port 5296 --strictPort --host 127.0.0.1` (restart it after
every code edit: it never reloads). Evidence (gitignored): `~/code/iabied-musical/out/easyfix/{before,after}/`.

The notes, in the user's words:
1. **Labels:** "Remove the labels for the streetlight and school and Ferris wheel. It's totally pointless ... I genuinely
   cannot understand why the streetlight, school and Ferris wheel were labeled; they're totally irrelevant and everyone
   knows what they are." Then review every other label and caption with the same standard.
2. **The glass:** "The glass should shatter in the end as it falls, perfectly in the animation." (ch3's fall,
   ~185.7-189.6 s, after the board with MELTED.)
3. **The ice melt:** "When the ice melts in the 'Normality always ends' screen it unnaturally sticks a bit as it melts
   halfway through, where it doesn't melt evenly and the middle is preserved a bit. Fix that and make it all perfect."

## RESUME HERE

- [x] 1. Labels: removed the pointless ones (list below); copy.ts, the section files and EDIT.md updated.
- [x] 2. The melt: one even melt with no stall and no preserved middle (break.ts `meltAt`/`iceShape`/`drops`, heroes/ice.ts CITY `iceUnit` from `cityIce`; the sliver is gone). Evidence below.
- [x] 3. The shatter: ch3's glass lands on "fall" (188.78) and shatters in slow motion (ch-fall.ts, ch-fall-glass.ts SHATTER build, new ch-fall-shatter.ts). ch1/ch2 untouched (bit-identical). Evidence below.

- [x] 4. ~~Release from this branch~~: cancelled by the coordinator (2026-10-29): all 19 films are released together
      from one commit with `tools/mvqa/releaseall.sh`, and the clean cuts are rendered after that. The full renders
      started here were stopped; nothing was packaged, deployed or pointed at a new rev (the catalog is unchanged).
- [x] 5. Verified with short clips and contact sheets in both aspects, the glass also at the trailer's half speed
      (below, "Evidence").

Next step: none on this branch; it is ready to merge into the coordinator's release commit.

## What was found (before)

- **The melt** (break.ts `meltAt`, heroes/ice.ts `iceUnit` CITY): `meltAt` was a sum of three separately eased ramps
  (0.18 + 0.45 + 0.37), so its rate fell to ~0.05/s around the second "ends" (179.1-179.5 s) and climbed again: the
  stall. And from melt 0.82 a fixed slab, the "sliver" (`uSliver`), stood at the height of the rooftops while the
  block melted down around and below it: a lid of ice floating over the town (180.0-180.9 s), which then vanished in
  one frame at melt 0.99 (`ice: m < 0.99`), before the last "ends". Before frames: `out/easyfix/before/break-{l,p}/`.
- **The fall** (ch3, ch-fall.ts `variantOf` 2): the glass decelerates to a stop an inch above the floor on "fall"
  (smoothstep descent), the water tongue already reaching the floor with no splash, and the shot cuts at 189.56.
  Before frames: `out/easyfix/before/fall3-{l,p}/`.

## The label review (2026-10-29)

The standard (the user's): keep what a lay viewer needs (numbers that matter, the board's words, verdicts, real-event
context, what an analogy stands for); remove labels that name obvious objects or add nothing.

**Removed**
| where | label | why |
|---|---|---|
| break (175.5-178.0) | SCHOOL, FERRIS WHEEL, STREETLIGHT | the user's note: everyone knows what they are |
| break | ORDINARY LIFE · FROZEN AS IT IS | the NORMALITY gauge already says what the town is |
| break (181.2-) | LIGHTS: ON | the town's lights are plainly on; the HARD CALL chip carries the point |
| v2 flyer (86.5-87.4) | ELEVATOR, TWIN PROPELLERS, RUDDERS | the Flyer's parts don't matter to the forecast |
| v1 G (28.6-30.4) | BALL #nn · ? (three tags) | every ball already prints its "?" |
| v1 B (19.7) | STORM | only repeated the sung "storm" |
| pre1/pre2 dive | GRADIENT ↓ DOWNHILL | only repeated the sung "downhill", in jargon |
| pre1/pre2 dive | ELEVATION n m | invented numbers counting down (decorative pseudo-data, the cross-film standard of docs/progress/film-labels.md) |
| pre2 map (100.4-) | FLOW RULE · GRADIENT DESCENT / x ← x − η∇h | a formula and a term no lay viewer can use in two seconds |

**Kept** (each passes the standard)
| where | label | why |
|---|---|---|
| everywhere | the slates (No. 01 · EASY CALL · …) and the faint timecode | which film and section this is (people land on any song); film-UI texture, not object labels |
| intro | DEPARTURES · THE FUTURE, every board row, DEPARTS/STATUS words | the departures board is the film's device |
| intro | FORECAST: 1000 YRS · a famous forecast · 1901 | real-event context for the riffling 1000 YRS |
| all | every EASY CALL / HARD CALL / NO chip and its reason line | the song's argument, line by line |
| v1 A | PLATE I · THE ICE CUBE, PLATE II · THE TICKET | titles for the book's two parables, not tags on objects |
| v1 A | ICE 0 °C · 10 g, WATER 80 °C · STEAMING | the temperatures set up the 74 °C endpoint |
| v1 B | ZOOM ×100,000,000 · FIELD 3 nm; ≈ 3.3 × 10²³ molecules, ~10¹³ collisions | why one molecule is unpredictable: scale and numbers |
| v1 B | H₂O #4,812,337 · PREDICTED PATHS 40 · FAILED k / 40 | the hard call made visible |
| v1 D | THERMAL VIEW / NAKED EYE, the TEMPERATURE graph, ONE TEMPERATURE · 74 °C | the easy call made visible (numbers that matter) |
| v1 F | the whim tags (BIRTHDAY, LUCKY, …), NUMBER-PICKING METHOD · ANY | the book's "whatever whims you use", with wit |
| v1 G | THE DRAW · 69 BALLS · EACH ONE ? | the count behind the odds |
| v1 H | P(JACKPOT) 1 in 292,201,338 = 0.00000034 % | the number that makes it an easy call |
| pre1 | ROUTE A ? …, ROUTE FORECAST · CONFIDENCE, DROP 0001 · ROUTE computing… | the forecaster's guesses that fail (the hard call) |
| pre1 | THE SEA · every path ends here; PATHS TRACED / END IN THE SEA (100%) | the misty flat is the destination, and every path ends there |
| pre2 | the route names, NEXT BREAKTHROUGH, SUPERINTELLIGENCE · EVERY ROUTE ENDS HERE, AI ROADMAP | what the rivers and the sea stand for |
| fall | IMPACT: CERTAIN · TIME: — · WHEN DOES NOT MATTER; LOWEST POINT ABOVE FLOOR | the line's meaning (the outcome is certain, the time isn't) |
| planet | COULD BUILD IT · SITES; ANY LAB / ANY COUNTRY / …; IT · SUPERINTELLIGENCE; EVERYONE ≈ 8.2 BILLION; PROJECTION · IF BUILT; BUILDERS INCLUDED; EVERYONE · EVERYWHERE; NOT BUILT | who "anyone" is, what "it" is, who "everyone" is, and that it hasn't happened |
| v2 | 1901 · KILL DEVIL HILLS; 1901 GLIDER · lift ⅓; WILBUR; the gauge; 17 DEC 1903 …; ACTUAL: 2 YEARS … | real-event context for the Wright brothers' forecast |
| v2 | AI CAPABILITY JUMPS …, the milestones and cards, WHEN: ??? | real AI jumps that no one called on time |
| v2 | IF PHYSICS ALLOWS IT · CALLED IN ADVANCE, the blueprints, EXISTENCE PROOF · 1.4 KG | the book's existence-proof argument |
| v2 | RACKS ONLINE n / 530 | says the blocks filling the brain are computers coming online (the brain → datacenter) |
| bridge | the page counter, the deep-time ruler, O₂ · NEW WASTE GAS, OLD LIFE · POISONED, FIRST LAND PLANTS, FIRST FARMS → TOWNS → CITIES, THE CITY · OUTGROWN, A MIND · WIRING ITSELF | real-event context and the acceleration the bridge is about |
| break | NORMALITY n % | what the town in the ice stands for |
| outro | STATUS · NOT BUILT · LIGHTS ON · EVERY CONTINENT; the end card | the lights = everyone still here; the film's title |

## The shatter (how it was built, 2026-10-29)

- **Timing:** ch3's "fall" is sung at 188.75; the glass lands 0.03 s later (`IMPACT_AFTER_FALL`), still coming down at
  the shot's slow motion (`IMPACT_SLOPE` 0.6: 1.65 units/s, about 1/23 of a real 75 cm drop), so the crack web is on
  the word, the crown and the scatter build through beat 3 (189.04) and the shot cuts on beat 4 (189.56).
- **Physics (slowed 23x):** the pieces ride the falling glass until each reaches the floor (the near side first, the
  base last), then bounce and skid out under the slowed gravity (0.2 units/s²); chips fly out from the strike and
  glint; the water sheet spreads exponentially with a crown of fingers that throws beads.
- **Look:** each piece is the tumbler's own raymarched glass cut by its fracture planes (same refraction, Fresnel,
  total internal reflection and thick-edge glow as the whole glass); the chips are thin flat glass (reflection, a lamp
  glint, straight transmission); the water is the same refractive water as the spill. The Cinema's shutter blurs it all.
- **Fracture check** (no glass in no piece; almost none in two): `npx tsx tools/dev/easy-fracture-check.ts` (it samples
  the wall at 28,800 points: 0 in no piece, 7 in two; 43 pieces, 3-24 planes each, built in well under a second).
- **Checks:** ch1 and ch2's falls are bit-identical to main (49.9 s differs in 230 px at 53 dB, the glass's known GPU
  noise); `render/qa-fit.ts` is clean on 185.6-189.6 and 173.8-181.5 in both aspects; the camera probe
  (`tools/mvqa/campath.mts` + `camana.py`, `out/easyfix/qa/`) shows ch3's fall no faster than before (16:9 peak 77.5 ->
  69.9 px/frame; the one-frame pop at 185.80 when the glass tips is old, also at 46.23 and 110.17, not touched); the
  flash meter (`tools/mvqa/flashmeter.py`) on the new clips matches the live ones (at most 1 flash a second, the cuts).

## Evidence (gitignored, on this Mac: `~/code/iabied-musical/out/easyfix/`)

- **Clips with sound** (`clips/`): `01-{melt,shatter}-after-{1920x1080,1080x1920}.mp4` (this branch, release settings;
  the 16:9 ones cut from a full 16:9 render that was then deleted) beside `01-{melt,shatter}-before-r4-{1280x720,720x1280}.mp4`
  (the live r4 fallbacks). melt = 173.4-182.2, shatter = 185.4-190.4.
- **The trailer's half speed** (`clips/`): `01-shatter-halfspeed-trailerstyle-{1920x1080,1080x1920}.mp4`, rendered with
  tools/trailer/plates.ts exactly as the trailer renders slow motion (true in-between frames every 1/60 s of film,
  picture only, spp=3), 187.9-189.55; one full frame `halfspeed-189.35-1920.png`.
- **Contact sheets** (`clips/`): `sheet-melt-{before,after}-{16x9,9x16}.jpg`, `sheet-shatter-{before,after}-{16x9,9x16}.jpg`
  (12 fps from 188.6 to the cut), `sheet-shatter-halfspeed-{1920x1080,1080x1920}.jpg`; `melt-before-after.jpg` (6 fps,
  177.6-181.4, before above after); `after/shat6-l24/strip.jpg` and `after/shat7-p24/strip.jpg` (24 fps, both aspects).
- **Stills** before (`before/`, main f48cbdce) and after (`after/`): the labels `labels-l/` (19.8, 29.0, 40.0, 86.7,
  101.0, 177.0, 181.35) and `labels-p/`, the dives without readouts `labels-dive/` and `labels-dive-p/` (40.0, 103.5), the break `break-{l,p}/` vs `melt1-l/`, `melt2-p/`, `melt2-end/crop-sheet.jpg`
  (12 fps, the last film going), the fall `fall3-{l,p}/` vs `shat5-{l,p}/`, `shat6-l24/`, `shat7-p24/`.
