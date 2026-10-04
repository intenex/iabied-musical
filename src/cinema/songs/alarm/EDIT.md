# Edit map · No. 16 "I Don't Want to Be Alarmist" (video id `alarm-3d`)

Storyboard: `docs/storyboard-16.md` · brief: `docs/book/16-i-dont-want-to-be-alarmist.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/al-*.ts` · live progress: `docs/progress/16-i-dont-want-to-be-alarmist.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–19.95 | intro (the house; the premise card; "Maestro!") | A | `sections/intro.ts` |
| 19.95–41.69 | v1 (REEL 1 · 1921: Midgley and leaded gasoline) | A | `sections/v1.ts` |
| 41.69–71.15 | ch1 (the parlour; a wisp of smoke) | B | `sections/ch1.ts` |
| 71.15–86.87 | v2 (REEL 2 · 1912: the Titanic's lifeboats) | C | `sections/v2.ts` |
| 86.87–116.43 | ch2 (the parlour; the curtains alight) | B | `sections/ch2.ts` |
| 116.43–134.68 | v3 (REEL 3 · 1986: Pripyat's weddings; REEL 4 · TODAY: the godfather on air) | D | `sections/v3.ts` |
| 134.68–146.74 | today (the test AI that broke out; the two-week pause) | D | `sections/today.ts` |
| 146.74–174.05 | bridge (the white-line cartoon; the film burns on "no second ship") | D | `sections/bridge.ts` |
| 174.05–207.56 | final (live: the house is on fire) | E | `sections/final.ts` |
| 207.56–234.6 | outro (the fire curtain; Freon; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`: the slate, the house (THE TRANQUIL, the programme's title card), the newsreel (TEENY-TONE NEWS, its motto and monogram, the four reel cards), the premise card, THE GAUGE (its two needles, the ALARM knob, its six faces with their stops, readings and polite words), the estimates (each number with who said it; the rocket scale), the chorus's tiny-type card, the press masthead, the checked facts every card draws on, the Freon ad and the end card.

## Lyric looks (director)
`look.ts` › `REEL`: the crooner sung in Fraunces italic (the sing-along), spoken in Fraunces upright (a dialogue intertitle), the barbershop asides in Big Shoulders caps in straw gold. Until the kit's intertitle and sing-along grounds land they stand in as `serif` / `roman` on `night` and `display` on `gold`; `look.ts` switches them and no section changes.

## A · INTRO + V1 (builder A)

## B · CH1 + CH2 (builder B)

Sections: `sections/ch1.ts`, `sections/ch2.ts` (in progress). Shared heroes: `src/cinema/heroes/al-gauge.ts` (THE GAUGE), `src/cinema/heroes/al-fire.ts` (THE FIRE). Full APIs in each file's header; summaries below.

### THE GAUGE (`heroes/al-gauge.ts`) API summary
- `const g = await AlGauge.create(cin, { face, mode: 'film' | 'live', legend = true, glass = true })`; faces `'parlour' | 'lead' | 'ship' | 'dose' | 'radio' | 'today'` (words from `SHARED.gauge.faces`). `g.group` is in METRES at real size: origin at the case's back centre, +z out of the face; `g.size = { w, h, d }`.
- Red needle = THE READING (slim, arrow tip, crescent tail; stencil-dyed on film); black hand = SAID ALOUD (broad spade tip, in front), driven by the brass ALARM knob.
- A `Stop` is a stop label (case-insensitive, or the face's reading/polite word, e.g. `'MORE THAN 50%'`) or a fraction 0..1 (polite end → the truth). `g.stopF(stop)`.
- `g.set(hand, t, to)` · `g.ease(hand, t0, t1, to, { over = 0.04, settle = 0.45, antic })` · `g.knob(t0, t1, to, { lag = 0.07 })` (the knob turns, the black hand follows) · `g.tremble(hand, t0, t1, amp = 0.006)` · `g.pin(t)` (the red needle slams the stop pin) · `g.update(t)` every sub-frame.
- `g.anchor('hub' | 'knob' | 'face' | 'redTip' | 'blackTip' | 'legend' | 'top' | 'bottom' | 'center')` (local), `g.stopPoint(stop, rFrac)` (local), `g.knobGrip(t)` → `{ pos, normal, axis }` (world: where fingertips meet the knob's rim, turning with it), `g.knobAngle(t)`.
- `const row = await AlGauge.row(cin, { mode: 'live', height = 0.5, gap = 0.12, faces? })` → `row.group` (centred on x = 0, bottoms on y = 0), `row.gauges[face]`, `row.x[face]`, `row.settle(t0, step)` (every red to its reading, every black to its polite word, one after another), `row.update(t)`.

### THE FIRE (`heroes/al-fire.ts`) API summary
- `const f = AlFire.create(cin, { mode: 'film' | 'live', region, ceiling?, tongues?, embers?, puffs?, light = true, lightPower?, lightRange?, scale?, seed? })`; `f.group` is the region's local frame (metres).
- Regions: `{ kind: 'line', a: [x,y,z], b: [x,y,z], h }` (a sill, a hem, footlights), `{ kind: 'box', w, d, h }` (a bed of fire), `{ kind: 'sheet', w, h, d? }` (a curtain or wall in the xy plane, y 0..h; the fire climbs as its front rises).
- `f.level(keys | t0, t1, from, to)` 0..1.5 (0.1 a wisp, 0.3 a lick, 1 ablaze) · `f.smoke(...)` (default follows the level) · `f.front(...)` (sheet: how far up it has climbed) · `f.levelAt / smokeAt / frontAt(t)` · `f.flicker(t)` and `f.glowAt(t)` (to flicker rim lights elsewhere) · `f.light` (a PointLight: white on film, flame-orange live) · `f.scorch(mat, { holes, edge })` chars a Standard/Physical material behind the fire (holes = burning cloth) · `f.update(t)` every sub-frame.
- Film: fire is light in the print with the flame stencil dye cut a little large and off register (stepping per film frame); live: HDR fire.

## C · V2 (builder C)

## D · V3 + TODAY + BRIDGE (builder D)

Sections: `sections/v3.ts`, `sections/today.ts`, `sections/bridge.ts`. Word times (every hit, by text): `sections/d-time.ts` (`dTimes(ctx)`, fallbacks in `FB`). Sets: `d-pripyat.ts` (the town, the wedding window), `d-desk.ts` (the dosimetrist's desk), `d-radio.ts` (the studio, the radio), `d-today.ts` (the calendar, the 2026 page and its photo, the tea table and the ribbon), `d-cartoon.ts` (the cartoon's drawings and renderer), `d-darkhouse.ts` (the dark house after the burn), `d-cards.ts` (`shootCard`: A's intertitles framed high so the read-along slide sits below them). Words: `copy.ts` › `PRESS`, `D_V3`, `D_TODAY`, `D_BRIDGE` (+ `SHARED.facts`, `SHARED.newsreel.reels`, `SHARED.gauge.faces`). Shared hero: `src/cinema/heroes/al-press.ts`.

### THE PRESS · `heroes/al-press.ts` (shared hero; API summary, full docs in the file header)
Every press canvas is laid out with `kit/fit.ts`; words come from the caller's copy block, the masthead and motto from `SHARED.press`, the page's filler from `copy.ts › PRESS`. `mode: 'film'` (default) authors paper and ink in silver; `'live'` keeps newsprint, ink and stamp red.
- **`Newspaper.create(cin, { id, date, headline, deck?, photo?(c, w, h), caption?, photoCols?, ears?, seed? }, { mode? })`** → a 0.5 × 0.7 m front page of THE EVENING UNDERSTATEMENT at `page.group`'s origin, facing +z: masthead, ears, date line, banner headline, deck, six justified columns, a halftone photo screened in the shader from your continuous-tone canvas (white = paper), the fold. `page.spinIn(u)` (0 = a speck whirling far back, 1 = square to camera at home) · `page.light(k)` · `page.local(name)` / `page.rect(name)` / `page.world(name)` for 'page' 'masthead' 'headline' 'deck' 'photo' 'columns' · `frameDistance(fov, aspect, w, h, fill)`.
- **`LanternSlide.create(cin, { id, ink?(k), dye?(k), window?: 'round'|'oval'|'arch'|'rect', seed?, silver? })`** → `s.projected` (a plane `SLIDE.aspect` × 1, unlit: the lantern's picture on the screen, soft-edged window, faint keystone, hot-spot) driven by `s.project({ gain, push, next, soft, keystone, flicker, hot })` (push 0..1 slides the carrier to `next`); `s.plate` (the glass plate itself, lit; `s.backlight(k)`); `s.face` (the finished canvas). In `ink(k)` draw the lettering and picture (`k.title(text, box)`, `k.text(text, box)`, or `k.c` directly) inside `k.win`; in `dye(k)` fill flat colour regions in `AL.slide*`: they're laid as transparent dye that strays and pools.
- **`PrintedCard.create(cin, { id, kind, lines?, draw?(c, W, H), w?, h?, seed? }, { mode?, stock? })`**, kinds: `card` [text] · `doily` [heading, line] (die-cut paper lace) · `transcript` [heading, quote, source] (a ruled index card) · `pass` [line, small, serial] (a ticket with a perforated stub) · `calendar` [top, label, big numeral, note] (a tear-off leaf). `card.addStamp({ text, x, y, rot?, ink?: 'red'|'ink', size?, frame? })` → i; `card.stamp(i, k)` per sub-frame (0 = not yet, 1 = printed); `card.local('card'|'text'|'heading')`, `card.stampLocal(i)`; `card.pivot` (for your own flutter or flip).

### Shot table: V3 (on screen ≈116.35–134.62; cut constants at the top of `v3.ts`)
| time (word) | shot | tint | words | constants / where |
|---|---|---|---|---|
| v3On ≈116.35 | REEL3: A's reel card (`reel: 2`), framed by `shootCard` | none | `SHARED.newsreel.reels[2]` | ch2 flashes the cue dot before it (al-b) |
| "Chernobyl" +0.42 ≈117.66 | TOWN: the park, the Ferris wheel against the station's glow and plume; the glow flares on "blew" | night | none | `TOWN_AFTER_CHERNOBYL`; `TOWN_CAM` (d-pripyat) |
| "weddings" −0.14 ≈118.68 | WEDDING: the couple through the hall window; the flash on "weddings"; specks fall from "fallout" | night | none | `WED_LEAD`; `WED_CAM`; `Wedding.update` (flash, fallout) |
| "Who" −0.16 ≈120.70 | DESK: the dose gauge pins OFF THE SCALE on "radiation"; HIGHLY EMOTIONAL stamped on "emotional"; the report swept off on "Brushed", the ORDER under it | amber | `D_V3.desk` (report, order, stamp) | `DESK_LEAD`; `DESK_CAM`, `LAYOUT` (d-desk) |
| "aside" end ≈124.15 | REEL4: A's reel card (`reel: 3`); the cue dot flashes in the desk's last frames | none | `SHARED.newsreel.reels[3]` | `REEL4_AFTER_ASIDE` |
| "AI" −0.34 ≈125.12 | STUDIO: the empty studio, the carbon microphone, the ON AIR lamp strikes on "AI", the programme board | amber | `D_V3.studio` | `STUDIO_LEAD`, `LAMP_AFTER_AI`; `STUDIO_CAM` |
| "at" −0.05 ≈126.01 | SAID: dialogue title, "At least 10%." | none | `D_V3.said` | `SAID_LEAD` |
| "But" −0.16 ≈127.86 | RADIO: the radio's dial; red to MORE THAN 50% on "more"; black up to meet it and the transcript slides in on "said"; closer on the dial for the aside; the knob turns the black hand back to AT LEAST 10% on "down" | amber | `D_V3.transcript` | `RADIO_LEAD`, `DIAL_LEAD`; `Radio.setTimeline` (d-radio) |
| "others" −0.18 ≈133.24 | RESPECT: fact title, held into today until ≈134.95 | none | `D_V3.respect` | `RESPECT_LEAD`; `RESPECT_CARD` (d-cards) |

### Shot table: TODAY (on screen ≈134.62–146.68; constants at the top of `today.ts`)
| time (word) | shot | tint | words | constants / where |
|---|---|---|---|---|
| todayOn ≈134.62 | RESPECT (held) | none | `D_V3.respect` | |
| "Today" −0.85 ≈134.95 | CALENDAR: the leaves rip away, 1986 … 2026 | amber | `D_TODAY.calendar` | `CAL_LEAD`; `Calendar.update` |
| "Today" −0.06 ≈135.74 | PAPER: THE EVENING UNDERSTATEMENT spins in (`SPIN`), then reads down to the photo of the forced test box on "broke" | none | `SHARED.facts.today` (headline, deck), `D_TODAY.paper`, `PRESS` | `PAPER_LEAD`, `SPIN`, `READ_DOWN`, `PAGE_FILL`; the photo is `paintTestBox` (d-today) |
| "makers" −0.42 ≈139.82 | TEA: the doily card on its salver, the today gauge (black to TWO WEEKS on "two weeks"), the near-silence held; the ribbon ties its bow on "sweet" | amber | `D_TODAY.doily` (`SHARED.facts.today.response`) | `TEA_LEAD`; `Tea.setTimeline`, `Tea.layout`, `Ribbon` (d-today) |

### Shot table: BRIDGE (on screen 146.68–173.98; constants at the top of `bridge.ts`; drawings in `d-cartoon.ts`)
| time (word) | beat | words | constants |
|---|---|---|---|
| bridgeOn 146.68 | TITLE: A TEENY-TONE CARTOON | `D_BRIDGE.title` | |
| "It's" 148.50 | the engineer and his board drawn on, then working | none | `DRAW_ON` |
| "salary" 153.06 | the PAY envelope over his eyes; the Sinclair credit | `D_BRIDGE.pay`, `SHARED.facts.sinclair` | `ENV_IN`, `ENV_ON`, `SINCLAIR_AFTER` |
| "And" 156.40 / "AI" 158.08 / "dream" 159.22 | the envelope becomes the balloon; his design glows; he looks up; the balloon fills the screen | none | `BALLOON_FILL` |
| "cure" 160.44 / "sick" 160.96 | the bottle drawn on; flowers bloom | none | `BOTTLE_DRAW`, `BLOOM` |
| "reach" 161.44 / "stars" 161.82 | bottle → rocket, climbing; stars pop on | none | `TO_ROCKET` |
| "see" 162.84 | rocket → galaxy with cities | none | `TO_GALAXY` |
| "We" 164.56 / "sinking" 165.30 | galaxy → sea and the Titanic, going down | none | `TO_SEA`, `SEA_IN`, `SINK` |
| "build" 166.34 / "lifeboats" 166.80 | the second ship sails in; her lifeboats pop in one by one; the 1914 caption | `SHARED.facts.lifeboats` | `SAIL_LEAD`, `SAIL`, `POP`, `CAPTION_AFTER` |
| "But" 170.16 / "AI" 170.48 | one ship; AI on her bow | `D_BRIDGE.ai` | `TO_ONE` |
| "no" 171.72 / "second" 171.90 / "ship" 172.28 | the film freezes on "no", blisters, burns through, the lamp dies | none | `BLISTER_LEAD`, `BURN_THROUGH`, `BURN_END_AFTER_SHIP` |
| ≈172.70 → 173.98 | the dark house: the booth port on fire, smoke rolling out, EXIT signs | none | `d-darkhouse.ts` |

### Recipes
- **A cut lands early or late:** change that shot's `*_LEAD` / `*_AFTER` constant at the top of `v3.ts` / `today.ts` (seconds before/after its word). Every cut is picked from `sub.frameT`.
- **A word on a card, the report, the order, the board, the calendar, the doily, the cartoon:** `copy.ts` › `D_V3` / `D_TODAY` / `D_BRIDGE` (the facts' wording is `SHARED.facts`: ask the director). The newspaper's filler is `PRESS`. All are drawn at setup: reload.
- **The test-box photo:** `paintTestBox` in `d-today.ts` (continuous tone, white = paper; the press shader screens it).
- **A gauge's needle timing:** `Desk.setTimeline` (d-desk), `Radio.setTimeline` (d-radio), `Tea.setTimeline` (d-today); stops by label (`SHARED.gauge.faces`).
- **The cartoon's drawings:** the shapes are functions in `d-cartoon.ts` (`engineer`, `envelope`, `balloon`, `bottle`, `bloom`, `rocket`, `galaxy`, `sea`, `liner`, `lifeboat`); the script is `drawCartoon()` in `bridge.ts`. Boil speed `BOIL_FPS`; line weight in `Cartoon.stroke`.
- **The burn's centre:** `cart.frac([x, y])` in `bridge.ts` update (units; the ship's middle).
- **Where the read-along sits:** each section's `lyrics()` (16:9 one wide line, `width: 0.92, scale: 0.86`; 9:16 three short lines).

### Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video alarm-3d --at 117.6,119.6,122.9,123.9,125.7,126.8,129.6,130.8,133.0,134.0 --out /tmp/d-v3 --sheet
npx tsx render/frames.ts --video alarm-3d --at 135.3,136.9,138.9,141.4,146.2 --out /tmp/d-today --sheet
npx tsx render/frames.ts --video alarm-3d --at 147.5,150.8,153.6,159.8,161.9,163.4,165.8,167.4,170.8,172.0,173.2 --out /tmp/d-bridge --sheet
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video alarm-3d --from 116.3 --to 174 && npx tsx render/qa-fit.ts --video alarm-3d --from 116.3 --to 174 --w 1080 --h 1920
```

## E · FINAL + OUTRO (builder E)

One live world for both sections (`sections/e-stage.ts`, built once and kept in `ctx.shared.alE`, re-parented into whichever section is on screen), so the final → outro seam is one room and one camera. Words: `copy.ts` › `E_FINAL` (the easel's cards), `E_CURTAIN` (the fire curtain's header, hem notice, ads, the notice), `E_END` (+ `SHARED.estimates`, `SHARED.calm`, `SHARED.gauge`, `SHARED.freon`, `SHARED.newsreel`, `SHARED.endCard`). Word times: `sections/e-time.ts` (every hit by line text + word text; `FB` = the take's own seconds, used only if the aligner loses a word). Camera: `sections/e-cam.ts` › `shotsFor()` (one shot list for both sections; a shot is a cut chosen by the frame's time, moved through its keys on sub.t; keys stop unless `flow: true`).

Shared heroes used: A's `House` (live; its screen hidden, its fire curtain slot left up: mine drops), B's `AlFire` (live) and `AlGauge` (`row()` of five + the parlour barometer on its own tall stand), C's `AlPerson('crooner')` and `AlQuartet` (live).

### Files
| file | what |
|---|---|
| `sections/final.ts` | the final: grade (`GRADE`), fast-move shutter, lyric placement per shot (`LYRIC`) |
| `sections/outro.ts` | the outro: grade, shutter (the drop, the glide's moves, the pastes), lyric placement |
| `sections/e-stage.ts` | THE LIVE STAGE: placements (`CROONER`, `ROW`, `PARLOUR`, `EASEL_AT`, `QUARTET`, `SPOT_R`, `CURTAIN_Z`, `HEM_GAP`), light (`SPOT_GAIN`, `CART_SPOT_POWER`, `FIRE_ROOM`, `FIRE_LIGHT`, `SPOT_LEVEL`, `FOOT`, `HAZE`, `CART_SPOT`), the fire's arc (`FIRE.*` level keys, `FLAME_SCALE`), embers (`EMBERS`), the row's settle (`ROW_SETTLE`), the crooner's performance (`ARMS`, `KNOB`, `BOW`, `EXIT`), the cartouche's state (`cartState`: puffs, the hole opening and mending, the wink), the end card's paste (`END_PASTE`) |
| `sections/e-cam.ts` | the shot list (`shotsFor`), leads (`CUT`), the glide (`GLIDE`: order, arrivals, move, fill), `HAZE_CLOSE` |
| `sections/e-easel.ts` | THE ANNUNCIATOR EASEL: four showcards (act, A TEENY CHANCE, the numbers with bulbs, the tiny card), the flip (`EASEL.FLIP`, `BACK`, `LEAN`), the bulbs |
| `sections/e-curtain.ts` | THE FIRE CURTAIN in 3D: base + panels + cartouche planes, the drop (`FC.FLY`, swing, ripple), the bills' placement |
| `sections/e-curtain-art.ts` | its painting: layout (`CURTAIN`: size, panel rects in metres, px per metre), the base (gilt frames, valance swags and tassels, header scroll, hem notice, craquelure, varnish), the five ads, `Cartouche` (FREON! arc, the icebox, the globe, THE OZONE LAYER and its hole, the wink) |
| `sections/e-bill.ts` | `PasteBill` (unrolls from the top, wet paste drying), the prints: `BAN` notice, `SNIPE` (IT WORKED.), `END` playbill (size and placement `cx`, `cy`) |
| `sections/e-screen.ts` | the burned screen (`BURN`: hole centre, radius, raggedness) |
| `sections/e-embers.ts` | embers over the stalls (bokeh past the lens) |
| `sections/e-art.ts` | canvas toolkit: brush fills, craquelure, sign-writer's lettering (`signText`, `arcText`), deco frames, paper, letterpress ink texture |
| `sections/e-time.ts` | word times |

### Shot table (aligned times; framings in `e-cam.ts`, events in `e-stage.ts` unless named)
| time | shot | what happens | constants / copy |
|---|---|---|---|
| 173.98 → 174.03 | F0 spot | the follow-spot snaps on (a carbon-arc flutter); him on the apron, his head haloed by the burned screen's hole with fire beyond; the tabs and proscenium ablaze; push in | `SPOT_SNAP`, `SPOT_LEVEL`, `BURN`, `FIRE.*` |
| 176.98 "(no, no)" | F1 box | the quartet pops up in the house-right box | `QUARTET`, `CUT.quartet` |
| 177.88 "Wouldn't wanna make a scene" | F2 knob | his left hand turns his barometer's ALARM down: the black hand settles on TEENY on "scene"; the red stays at ALARMING, trembling | `KNOB`, `PARLOUR` |
| 180.60 "(no, no)" | F3 box low | the quartet from below the box | |
| 181.44 "Just a teeny chance..." | F4 easel | the card flips to A TEENY CHANCE on "teeny" | e-easel · `E_FINAL.easel.teeny` |
| 185.08 "Say ten percent..." | F5 numbers | the numbers card flips in on "ten"; bulbs light on "ten" (the two 10s), "twenty" (1 IN 5), flash on "between" | `SHARED.estimates` |
| 188.76 "I don't wanna be alarmin'" | F6a row | the five era gauges settle one by one (red to its reading, black to its polite word): lead + ship, a slide, dose + radio | `ROW_SETTLE` |
| 191.44 "(no, no)" | F6b box wide | the quartet, wide | |
| 192.28 "Wouldn't wanna sound absurd" | F6c parlour | today + his barometer; its red slams FIRE! on "absurd"; focus to his smile | |
| 195.82 "So I'll whisper..." | F7 pull back | megaphone the wrong way round on "whisper"; the long pull back up the house; the fire flares on "fire" | `FIRE.*`, `EMBERS` |
| 202.08 "In the calmest..." | F8a tiny card | the easel flips to the vast card with the tiniest type; push in until it reads | `SHARED.calm` |
| 204.88 "...little words" | F8b widest | the widest frame; he bows on "words" | `BOW` |
| 207.62 "Oh, and Midgley?" | O0 drop | from the widest frame the fire curtain drops over the burning stage; push in | `FC`, `HEM_GAP`, `FIRE.hem` |
| 209.80 "Freon," | O1 freon | the cartouche's spot opens; puffs of cold gas; on "hole" the ozone layer tears open (THE OZONE HOLE) and the camera goes in | `CART_SPOT`, `cartState` · `SHARED.freon`, `E_CURTAIN.layer` |
| 214.84 "banning" | O2 ban | the notice unrolls over the icebox; the hole starts to mend; the IT WORKED. snipe on "one" | `curtain.ban/snipe.paste` · `E_CURTAIN.banHead/banSub`, `SHARED.freon.ban/worked` |
| 217.12 "Imagine that!" | O3 exit | the icebox winks; he tips his boater and walks off | `EXIT`, `cartState.wink` |
| ≈219.5 … 226.8 | O4 glide | ETHYL, the unsinkable steamer, the two-week pause, TEENY-TONE NEWS, the teakettle, each arriving on a downbeat of the button | `GLIDE` · `E_CURTAIN.ads` |
| ≈228.4 → 234.37 | O5 end card | the playbill unrolls over the centre on the button's last phrase; held still to the last frame | `END_PASTE`, `END` · `SHARED.endCard`, `E_END` |

### Recipes
- **Change a word:** `copy.ts` › `E_FINAL` / `E_CURTAIN` / `E_END` (or SHARED, the director's). All of it is painted at setup: reload.
- **Move a hit:** each is a word time plus a named lead (`CUT.*`, `KNOB`, `BOW`, `EXIT`, `END_PASTE`, the easel's `flips` / `bulbs` in `e-stage.ts`, `cartState`).
- **Reframe a shot:** `e-cam.ts` › `shotsFor()`: each shot is `{ id, from, keys: [{ t, pos, tgt, fov, focus?, flow? }], ap, haze? }`; framings are built from fixed points (the stage's placements, `curtainPt(xm, ym)` on the painting, `distFor` / `distForW`).
- **Fire bigger or smaller:** `e-stage.ts` › `FIRE.*` keys (levels 0..1.5, keyed to words) and `FLAME_SCALE`; the room's firelight `FIRE_ROOM`, `FIRE_LIGHT`.
- **Brighter or darker:** `final.ts` / `outro.ts` › `GRADE`; the spot `SPOT_GAIN`; the cartouche spot `CART_SPOT_POWER`; haze per shot (`haze` in `e-cam.ts`, `HAZE_CLOSE`).
- **Repaint an ad:** `e-curtain-art.ts` › `adEthyl` / `adSteamer` / `adKettle` / `adNews` / `adDoily`; panel rects in `CURTAIN.ads`.

### Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video alarm-3d --at 175.0,179.1,183.0,186.8,189.3,193.9,197.0,200.8,204.4,206.9 --out /tmp/al-e-final
npx tsx render/frames.ts --video alarm-3d --at 208.3,210.6,212.8,215.6,217.4,220.0,223.5,227.0,229.5,234.3 --out /tmp/al-e-outro
# portrait: add --w 1080 --h 1920 ; text audit: npx tsx render/qa-fit.ts --video alarm-3d --from 173.9 --to 234.37 (and --w 1080 --h 1920)
```

## Release (director)
