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

## B · V2 + CH1 (builder B)

## C · V3 + ALONE + CH2 (builder C)

## D · BRIDGE + PRAYER (builder D)

Files: `sections/bridge.ts`, `sections/bridge-panel.ts` (Panel 7's stitch plan), `sections/prayer.ts`, `sections/prayer-sampler.ts` (the sampler's design on the counted grid), `sections/prayer-frame.ts` (the glazed frame, the glass and its dust, the sun-fade), `sections/d-label-shot.ts` (Panel 7's label and the shot that reads it, shared by both sections), `sections/d-time.ts` (every word time by text). Heroes: `heroes/wl-label.ts`, `heroes/wl-border.ts`. Words: copy.ts › `SHARED.panels.life` (Panel 7's captions and label), `SHARED.panels.sampler` (the verse, WROUGHT BY…, the label), D's block › `LABEL_KIT`.

### Bridge · 190.88–216.72 (Panel 7, p7 = x 36.5–42.5 on the north wall)
| time (word) | shot | on screen | constants |
|---|---|---|---|
| 190.88 → "Live" −0.3 | B0 | HERE THEY SPEAK UP, WRITE AND VOTE: letter, ballot, two talking; stitched in time-lapse, last stitch on "done" (192.38) | `VIEW.speak` |
| "Live" (194.90) | B1 | whip to AND THEN THEY LIVE WELL, couched in gold to "well!" +0.4 | `WHIP`, `VIEW.well` |
| "Bathe" 196.56 · "read" 198.24 · "play" 199.82 · "teach" 201.14 · "sing" 201.96 | B2 | a whip onto each vignette, arriving on its word; each stitched as it's sung (the tennis ball's flight to "tennis") | `VIEW.*`, `steps()` |
| "Laugh" 203.22 → "darts" 208.66 | B3 | the pub; the lens leans to the board from "pint"; the dart's flight from "game"; the dart and a kick on "darts" | `DART_KICK` |
| "Let" 209.92 → "human" 212.08 | B4 | homework, a kitchen dance, an old man and his cat; HERE IT FINDS THEM DOING HUMAN THINGS stitched by "human"; then the pull back along the panel | `PULL` |
| "Not" 213.92 → 216.72 (and on into the prayer to ≈218.0) | B5 | the frightened sheep in the lower border, then down to Panel 7's label (Lewis) from "frightened" to "in" | `SHEEP`, d-label-shot `P7_LABEL_X`, `HOLD0` |

### Prayer · 216.72–240.10 (the sampler on the south wall, x 37.5; then E's frame)
| time (word) | shot | on screen | constants |
|---|---|---|---|
| 216.72 → "May" −0.34 | P0 | Panel 7's label held (same camera as the bridge's last shot) | `CUT_LEAD` |
| "May" 218.32 → "Fade" 226.20 | P1 | the sampler between its windows; the verse cross-stitched word by word as sung (ids `sampler.w.00`…), the needle at the working cell; slow push to the verse | `WORD_MIN/MAX` |
| "Fade" → "And" 229.58 | P2 | locked-off time-lapse: line 4 on its words, then from "forgotten" the days: the east window's patch slides across, the rest is finished, the colours fade, dust on the glass | `LAPSE_*`, `DAYS`, `FADE_END`, `DUST_END`, `RUSH` |
| "And" 229.58 → "But" −2.75 | P3 | tilt down the faded verse to the house, the family, their dog, the apple trees, WROUGHT BY ALL OF US WHO WARNED | `LABEL_LEAD` |
| → "But" 236.36 | P4 | the sampler's label ("Its colours have faded in the sun, as its makers hoped") | |
| "But" → 240.10 | P5 | E's frame, macro on the needle: `pierce` 0→1 from "not" (236.80), `pull` 0→1 from "nothing." to the key change's hit (239.26, the first band onset after "nothing."), a kick on the hit; the dawn floods (A's step 5) | `PIERCE_DUR`, `HIT_KICK` |

### wl-label (the museum labels; everyone uses it)
- `await WlLabel.create(cin, { label, id, width?: 0.30, height?, body?: 0.0085, medium?, res? })` → `lab.set({ pos (wall point behind the card), yaw?, … })`; `lab.w/h`, `lab.face(u, v)`, `lab.normal()`, `lab.frameOn({ fov, aspect, fill?, offset?, box? })`, `lab.blockAt(k)` (0 heading, 1 object line, paragraphs, last = the AI line).
- `await titleBoard(cin, { width?: 1.0, height?: 0.7 })`: SHARED.title plus `LABEL_KIT.titleFoot`.
- `hall.hangLabel(lab, panelId, x)` hangs it at `LABEL.sill` (0.95 m to the top). Lit by the hall's analytic light (HALL_GLSL); meter label shots with `hallGrade(cin, t, { meter: { p: lab.face(), n: lab.normal() } })`.
- One type size per card; every block laid out with kit/fit.ts (qa-fit reports `life/<sec>/label/<k>`).

### wl-border (the borders, data)
- `borderPlan({ band: 'lower'|'upper', x0, x1, y0, h, specials?, goldThread?, edge?, seed? })` → a StitchPlan (wl-stitch schema; ids `border.<band>.<k>.<motif>.*`). Bars anchored at x = 0, so stretches tile.
- `BORDER_PANEL[panelId] = { lower, upper }`: the specials per panel (panel-local x): p2 a 'blank' span for B's dead, p4 'dogLion', p7 'sheep', one callback per panel up top ('ice', 'nest', 'wire', 'reactor', 'ladder', 'chip').
- `motifPlan(id, { x, y0, h, flip?, phase? })` one motif; `drawPlan(c, plan, view)` a Canvas2D preview.

### Recipes
- **Move a hit:** every hit is a word in `d-time.ts` (`dTimes(ctx)`, fallbacks in `FB`); the lead/lag constants are at the top of `bridge.ts` / `prayer.ts`.
- **Change a caption, a label line, a sampler line:** copy.ts › `SHARED.panels.life` / `.sampler` (the director's); the sampler's verse must keep 26 words in the order they're sung (its words key to the sung words one to one). Labels and the sampler are built at load: reload.
- **Move a vignette or re-pose a figure:** `bridge-panel.ts` (`P7.v` stretches; each vignette's function), then the camera's `VIEW` in `bridge.ts`.
- **Retime the stitching:** the `work.schedule(...)` calls in `bridge.ts` / `prayer.ts` setup (by id prefix).
- **The time-lapse:** `DAYS`, `LAPSE_AZ`, `LAPSE_ALT` (the east window's patch), `FADE_END`, `DUST_END` in `prayer.ts`.
- **Re-render:** `npx tsx render/frames.ts --video life-3d --at 191.3,195.6,198.5,200.2,203.5,208.9,212.5,214.5,216.3 --out <dir>` (bridge) and `--at 219.5,222.5,227.5,228.6,231.0,233.0,235.0,237.0,238.8,239.5 --out <dir>` (prayer); add `--w 1080 --h 1920` for 9:16. For long runs build a snapshot (`npx vite build --outDir <dir>/dist`, `npx vite preview --outDir <dir>/dist --port 5254`) and pass `--base http://127.0.0.1:5254`.
- **Text QA:** `npx tsx render/qa-fit.ts --video life-3d --from 190.8 --to 240.1` (and `--w 1080 --h 1920`).

## E · AI + FINAL + OUTRO (builder E)

## Release (director)
- Video id `life-3d`, catalog slug `where-theres-life`, audio `public/audio/where-theres-life.m4a`, timing `public/timing/where-theres-life.json`, length 291.57 s.
- Phone highlight start: (the director picks it at release; the final chorus's key change at ≈240.10 is the candidate).
- Re-render one moment (both aspects): `npx tsx render/frames.ts --video life-3d --at <t> --out <dir>` and the same with `--w 1080 --h 1920`.
- Release r1: as Nos. 14–17 (`docs/11-editing.md` › Re-release; chunked renders from an isolated worktree, `render/phone.sh`, `render/hls.sh` into `out/films-site/where-theres-life/r1`, 720p fallbacks, wrangler, the catalog `film` entry, the Vercel deploy from a clean worktree). Commands filled in at release.
