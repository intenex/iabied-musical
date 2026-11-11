# Sweep 10: the director's log (newest first)

Brief: [brief.md](brief.md). The graphics pass, on the user's word of 2026-11-10: Fable 5.2 for graphics agents, 100% of every 5-hour window, until 100% weekly or the Fable weekly limit. Weekly resets 2026-11-15 07:00 UTC. Sweep 9's log: [../sweep9/README.md](../sweep9/README.md).

## 2026-11-11 03:30 UTC, round 2 on a second account (RESUME HERE)

The user switched accounts at about 03:10 UTC ("Great limits have been hit please continue"), so the Fable budget is back. **Usage at 03:25 UTC:** 5-hour window 3% (resets 08:10 UTC), weekly all models 0%, weekly Fable 1% (both reset 2026-11-15 07:00 UTC). At 03:32, six minutes after ten builders started: window 22%, weekly 3%, Fable 6%.

**Round 1 is on main for every film except 09, 12 and 15** (and 02's second commit, which failed its gate). Agents from the old account are not reachable: every builder starts fresh from its record with the prompt pattern at the foot of this file, plus "round 2; lift 1 is on main; `git merge origin/mv9-base` first; follow Late starters; one named lift".

**Window A, started 03:26 UTC, all on Fable 5.2** (names `mv10b-NN`; each has one lift it can gate in about 25 minutes, pushes as it verifies, and keeps RESUME HERE true):
- `mv10b-look`: the ambient occlusion faults (out-of-focus pieces near the lens, slits between fingers), then a bloom cap, halation and grain judged, a coating on `addGlass`.
- `mv10b-12` (first sweep 10 builder): the print as a real woodblock print on paper, film-wide.
- `mv10b-15` (first sweep 10 builder): the pop-up book as real card under a lamp.
- `mv10b-09`: finish and gate the marquee bulbs (`&qzbulb=0`), then the stage floor.
- `mv10b-02`: fix the tip's two faults (the glint pop near 100.6, the bloom at 140), gate it, then the redwood's grove.
- `mv10b-05`: `dofFill` on the macros, the outro cone's light 170-178, the shared look where clearly better.
- `mv10b-04`: the shared look section by section, the vault's walls, then the pieces up close.
- `mv10b-06`: the rest of the brass step (environment reflections, engraved scale, patina), then the stars.
- `mv10b-18`: the wides (falloff across the stand, laps darker than heads, lamp halos in the sky, the lap cards' speckle).
- `mv10b-11`: the cyan specks at 0-1.9 s, the real skin (`skin: true`), the hand's light, `dofFill` on the pocket drop.

**Window B (from the 08:10 UTC reset):** second lifts for 01, 03, 07, 08, 10, 13, 14, 16, 17, 19 from their records' RESUME HERE; then third passes on the weakest films. A window with ten builders lasts about 30 minutes, so a week holds about four Fable windows per account.

**When the Fable week is used up again:** Opus only gates, merges and releases (gate gaps on merged lifts: ja/zh text audits, collide, lyric contrast), then trailer r10 (`tools/trailer/edit5.json`: No. 10's five shots, No. 12, No. 02's `c-fire`, any 01/08/17 shots), tiles, the review kit, the ja/zh strings in 15, 18, 10, 11.

**The director's part:** look at one pair per gated head at small size, `merge.sh <sha> "<msg>" NN`, move the film's `en` line ahead of the ja/zh block, log it under "Landed (round 2)" here. Queue at 03:30: No. 16 en r14 live, No. 10 en rendering, then 17, 08, 01 en, then ja/zh for 17 films. Backstop `iabied-mv9-backstop-w1` armed for 08:22 UTC.
- 04:15 UTC, No. 05 `3595c23dc` -> main `ca078e4e6`: real lens blur behind the macros (`FILM_LOOK = { dofFill: 1 }` in `look.ts`, laid by every section's setup), the outro cone lit as golden waffle (`CONE_LIGHT` in `sections/outro.ts`, 171.49-175.85); changed all; gate: tsc, textfit 132 measured 0 failing, blank scan clean, flash meter same, two clips watched; not run: `--fitted`, ja/zh audits, collide, campath, 9:16 clips. The shared look was judged twice and left off (`ao` draws each scoop's curl seam dark, `film` burns the cones). Left: music box enamel, freezer glass, soften the scoop seam then retry `ao: 0.5`. Wishes: `ao` should skip narrow designed creases; `film` needs a toe lift for warm mid-darks.
- 04:15 UTC: window A hit 100%. Cut off before a merge: `mv10b-look` (`aoBounce`), `mv10b-12` (3 commits, not gated), `mv10b-09` (lift 1 gated at `0ba57d7d7` but for the text audit), `mv10b-02` (the look fix gated, the grove light started), `mv10b-04` (nothing pushed), `mv10b-18` (the wides' level tuned), `mv10b-11` (real skin on, the hand's light started).
- 08:15 UTC, **window B started** (usage at 08:13: window 2%, resets 13:10 UTC; weekly 14%; Fable 28%). Resumed by message, same agents: look, 12, 09, 02, 04, 18, 11. New Fable builders for second lifts: `mv10b-01`, `mv10b-03`, `mv10b-07`, `mv10b-08`, `mv10b-14`, `mv10b-16`. Next as slots free: 10, 13, 17, 19. Releases since 04:15: No. 10 r13, No. 13 r14, No. 19 r14, No. 17 r14 (en); the queue holds 08, 01, 15, 06, 05 en, then ja/zh for 17 films. Backstop re-armed for 13:22 UTC.
- 08:40 UTC, look `f6ba3c44b` (tip `cd4702d22`) -> main `ab5d54564`: `aoAngle` (the slope a neighbour must rise above before it occludes; default 0.3 inside `ao`, `aoAngle: 0` is the old behaviour): no dark streaks on a hand in focus (the director looked at No. 10's hand at 20.9). The grounding job is closed. `aoBounce` was tried and dropped. Films: No. 10 can drop `HAND_LOOK`; No. 02 its per-shot `ao: 0` at 72.5, 80.2, 107.5; No. 11's hand should try `ao` again; No. 05's scoop seams may already be thinner. Gate: the default path identical at three probes; films with `ao` on look the same at four frames; not run: 9:16 pairs, a clip, timed cost. Next for the lead: No. 05's seam, the `film` toe lift, the bloom cap.
- 08:50 UTC, No. 11 `9157bf3e3` (tip `2c46ddfc0`) -> main `8e30a621a`: the opening's cyan dashes gone (`PHONE_LOOK.band.glint` 1.2 -> 0.15; cyan in 0 of 60 frames), real skin on the hand (nail, cuticle, joint folds); changed 0-204; gate: tsc, textfit 142 measured with 1 failing (the lap shot's row at 112.3, there since round 1), fitted clean, flash and blank clean on both clips; not run: ja/zh audits, collide (it analysed 0 frames), cost. Left: the hand's light (parked as `out/mv10-11/step3-hand-light.patch`), `dofFill` on the pocket drop, the lap shot; try `ao` on the hand again now `aoAngle` is in.
- 08:50 UTC, No. 02 `1f0ad377c` -> main `0a1f3b0bf`: the film curve off in verse 2 and the bridge (`GRADE.film = 0` in `v2.ts`, `bridge.ts`); the glint at 100.57 and the lyric band at 140 are main's picture; changed 0-89, 98-124, 154-210; gate: flash meter same as main (2 jumps, both main's), blank 0, textfit 118/0, fitted 39/0; not run: 9:16 at 100 and 140, text audits, collide. Left: the grove light behind the redwood (in flight), grounding at 24.5, 72.5, 80.2, 107.5.
- 08:50 UTC, No. 09 `0ba57d7d7` (tip `36068beda`) -> main `8498a3f95` (its first sweep 10 lift): the marquee bulbs as hot filament in warm glass, a warm pool on each mount following the chase, tired bulbs waver at 0.3 Hz instead of an 11 Hz blink (`BULB_LOOK` in `heroes/qz-rig.ts`, `&qzbulb=0`); changed all; clear in mid shots, little in wides; gate: tsc, pairs in both aspects, the chase clip (0 transitions, 0 jumps), cost 1.12x, lyric bands unchanged, textfit 0 failing, the text audit identical; not run: ja/zh audits, fitted, collide, blank scan. Left: the shared look (a dark band by V1's cable, lyric band 15% darker: needs the key named), the house floor, haze, velvet sheen. Its ja/zh line was added to the queue.
- 08:58 UTC, No. 12 `58a380fdf` (tip `c0d01fb19`) -> main `aeebc1d56` (its first sweep 10 lift): every print shot reads as a sheet photographed under the bench lamp: paper relief, unprinted flecks (eased on dark inks), the baren's rub, a lamp falloff shared by the margin; fixed to the sheet, no time term (`PHOTO` in `heroes/wd-print.ts`, `?wdphoto=0`); changed 0-131, 170-258, 284-303; gate: tsc, textfit 82/0, fitted 238/0, live ja/zh/en 615/0, lyric slip pixels identical, blank and flash on two clips, no boil, cost 1.0-1.2x; not run: textaudit, 9:16 clips, clips watched (sampled as stills), collide (0 solids). Left: hand-wiped bokashi, the key block's impression, deckle and shadow at the sheet's edge, the margin seam on the blank sheet (0-9 s). Its ja/zh line was added to the queue. Trailer: shot `b-probes` changes again.
- 09:10 UTC, No. 11 step 2 `bbb9a855c` (tip `d114b728c`) -> main `ff17d03c0`: the hand is lit by its room: the screen is its key (lilac on the skin facing the glass), the streetlight a warm rim with a reach, a lower fill, a soft shoulder on the skin's clip; only the hand's pixels change (`GRIP.light` in `heroes/mn-hand.ts`, `?mnhandlight=0`); changed 18-48, 60-66, 76-84, 96-104, 118-126, 150-200; gate: tsc, textfit 142 with the old lap-shot row at 112.3 still failing, fitted 630 clean, flash 0 and blank 0 on the typing clip; not run: ja/zh audits, collide, cost pair, the day shots, 9:16 past 46.75. Left: `dofFill` on the pocket drop, the lap shot.
- 09:20 UTC, look `bf823cbc0` -> main `6e6c1616a`: `aoWidth` (opt-in; creases narrower than that share of the reach draw no line, the wide shading stays; `cin.filmLook = { ao: 0.5, aoWidth: 0.3 }`, per shot `cin.grade.aoWidth`; default 0 = frames identical). The lead's finding: with `aoAngle` No. 05's scoop seam is already a faint trace, so No. 05 can take `ao` now. Next from the lead: `filmToe`, then the bloom cap (`bloomCap` per shot works on No. 02 at 140).
- 09:20 UTC, No. 07 `7c6dd2a19` (tip `bdbe66746`) -> main `5655f07f9`: the blotter is leather (pebbled grain in relief, a polished middle, raised corner pieces, a worn gilt border; `BLOTTER` in `heroes/hc-office.ts`, `?blotter=0`); changed 5.3-20.3, 32.0-41.3, 52.0-55.0, 66.0-68.5, 79.0-116.0, 137.0-167.7 (from the shot table); gate: pairs in both aspects, lyric bands no lighter, blank and flash clean on 98-100, no boil; not run: collide (owed since round 1), text audits, ja/zh frames, a 9:16 clip, cost. Left: `dofFill` in `OFFICE_LOOK`, paper relief and deckle, the coda candle as a point light, wax rims, brass, oiled wood.
- 09:20 UTC, No. 08 `7bce0504a` (tip `68faa153d`) -> main `448c11d50`: the film's own shared look in every section (`FILM_LOOK` in `songs/stick/look.ts`: `ao 0.4`, `aoRadius 0.07`, warm `aoTint`, `contact 0.6`, `film 0.6`, `filmContrast 1.2`; `&look10=0`): the house recipe haloed the tally flags and `film: 1` burned the firelit sand; changed all; gate (the builder's own): tsc, textfit 128/0, fitted 0, lyric contrast not lower, the 36-38 clip clean, cost 1.02x; not run: ja/zh audits, collide, other clips. **Skim the forge (96-134) and the chess board (140-160) in the release.** Left: fire key falloff, ground under Br2's cards, forge rim, embers.
- 09:20 UTC, No. 01: nothing changed. Its second lift (the lacquer mirrors the hall, `?lacquer=1`, `LACQUER_LOOK` in `heroes/ec-lacquer.ts`) is parked off by default on `mv9-01` `3eb15bebe`: at full size the rail went flat navy (the hall's blue rim light colours any bent lacquer face) and a mirrored bulb sat above the lyric. Not merged. Left: the lacquer with the record's fixes, the `film` curve per section, the mind at 166-173.
- 09:28 UTC, look `2381e25ef` -> main `4d021487d`: `filmToe` (opt-in, 0..1; below mid grey the curve's contrast eases toward 1; `cin.filmLook = { film: 0.5, filmToe: 0.6 }`, per shot `cin.grade.filmToe`; default 0 = frames identical). The lead's measure on No. 05's cone at 76.0: most of the burnt look is saturation the curve adds above mid grey, so No. 05's line is `{ film: 0.5, filmContrast: 1.15, filmToe: 0.6 }` (plus `ao: 0.5, aoWidth: 0.3`). Untried on dark sets (No. 04, No. 02's grove). Next from the lead: the bloom cap.
- 09:28 UTC, No. 16: nothing changed (`mv9-16` `74650701f`, not merged). Finding: No. 16 never switched the renderer's shadow maps on, so no `castShadow` light in it throws a shadow. Its second lift (the lab's light with real shadows, `LAB_LIGHT` in `sections/v1-lab.ts`, `&alshadow=1`) is parked: better on the lab wide at 23.5 and the parlour wide at 42, worse at 35 (a shadow over the middle photographer's face) and 47.3 (the hat brim over his eyes). Left: fix those two shots, shadow maps film-wide through `video.ts`, gate.
- 09:28 UTC, No. 18 reported gated `a5862f96d` (tip `dc2a909d2`): the wides' key from the scoreboard end with a falloff along the stands, lamp halos, the crowd shaded at distance. **Held for the director's look:** the crowd under the scoreboard at 7-11 s went from about 30 to about 8 of 255 and the closes are about 10% dimmer (pairs `out/review/mv10/18/r2-8.000-*`, `r2-22.000-*`).
- 09:28 UTC: window B at 95%. Still running when this was written: look (bloom cap), 02 (grove light), 04, 14, 03, 10, 13, 17, 19, 11 (pocket drop). At the 13:10 UTC reset: resume each by message, then start No. 05 on the lead's line above, No. 16 on its two shots, No. 01 on its lacquer fixes, No. 06, No. 15, No. 09 (the shared look per shot with `aoAngle`/`aoWidth`).
- 13:15 UTC: window C started (resets 18:10 UTC; weekly 28%, Fable week 55%). Releases since 09:30: No. 02 r16 en, No. 09 r12 en; No. 12 en rendering. Resumed by message: look, 02, 04, 14, 03, 10, 13, 17, 19, 11, 18 (18 with the crowd fix). Resumed for a next lift: 05 (the lead's line), 16 (its two shadow shots), 01 (lacquer or the `film` curve), 06, 15, 09 (the shared look per shot). Backstop 18:22 UTC.
- 13:20 UTC, look `14eaf978b` -> main `45ace6007`: `bloomCap` (opt-in; a pixel hotter than the cap feeds the bloom as if it were the cap, the picture untouched; `cin.grade.bloomCap = 1.6` on a shot or in `cin.filmLook`; 1.5-2 for hot type and bright cards, 3 and up only catches lamps and glints). Try: No. 02 at 140 (the bridge's type), No. 05's macro glints, any shot where type blooms into the lyric row. Not done: a 9:16 pair. In hand: per material `capLight`, then No. 09's and No. 01's notes.

**Landed (round 2):**
- 04:05 UTC, look `5716386e9` -> main `6cd19a452`: grounding holds near the lens (`aoNear`, part of `ao` and `contact` now; `aoNear: 0` is the old behaviour). A piece or a hand in front of the focus plane no longer goes black (No. 02 at 24.5 and 80.2; the director looked at the three-column pair). Not fixed: a hand in focus keeps dark lines between fingers (the lead is trying an opt-in `aoBounce`). Films with `ao` on and foreground pieces get it on their next render: 04, 05, 07, 13, 14, 15, 16; No. 02 can drop its per-shot switch-offs at 24.5 and 80.2.
- 04:06 UTC, No. 15 `4ca37ba93` (tip `af2043dd8`) -> main `d2ad7de2c`: the pop-up book grounded on every shot (`GROUND_LOOK` in `gd-book.ts`, `?ground=0`); changed all. Gate: tsc, textfit 0 failing, fitted 0 off, flash and blank on one clip, contrast not lower at three scrolls, cost 1.04x; not run: ja/zh audits, textaudit, collide. A modest, clean lift (the director looked at 141.4). Left, ranked: pale core and edge light on cut card, litho grain and ink sheen, light through standing leaves, the gutter and page curl. `15 en` runs ahead of the ja/zh block (lines 159-175 commented `# moved 04:07`).
- 04:08 UTC, No. 06 `b12ad5ca9` (tip `53447ae1f`) -> main `1e0e04237`: the compass's scale as an engraved gilt-brass chapter ring (the clear part; the director looked at the 82 crop), a window and warm bounce in the metal, brushed against polished faces, patina (`ROOM_LOOK` in `cn-compass.ts`, `?cnroom=0`); changed 36-54, 67-78.7, 79.2-100.6, 115-120, 132-166.4, 204.5-229. Gate: tsc, a clip 82-84 clean, lyric boxes within +0.28 luma; not run: language audits, collide, pairs past 150. The shared look was tried and not kept (`film:1` shows nothing; `ao` blackens the small flock at 44). Left: star field depth, grounding on the macros only, nests and heaps. Wish: a per-material bloom cap. `06 en` runs ahead of the ja/zh block.
- **Usage at 04:03 UTC:** window 79%, weekly 11%, weekly Fable 21% (37 minutes, ten builders).

## 2026-11-11 01:15 UTC, backstop director on Opus (window 8)

**Usage at 01:12 UTC:** window 8 0% (resets 06:10 UTC), weekly all models 92%, weekly Fable 100% (resets 2026-11-15 07:00 UTC). So: no new graphics design; Opus only gates, lands and releases.
- **Merged:** No. 17's gated head `9fa5c4aeb` (row 9, the ring's letters from "lab", 137.6-139.6) -> main `fad4df594`. Its `en` line was moved ahead of the ja/zh block (lines 125-139 commented `# moved 01:13`, re-appended after `17 en`).
- **Queue:** the rolling daemon is alive (07 en released 01:12, 03 en rendering at 01:13); siteflush is alive.
- **Gating (Opus agent `mv10-gater2`):** 08 `ef295b688` (card look), 01 `1ef84dcf0` (flaps as real objects), 17's tip `a98dcdbf6` (rain as the lens sees it), in that order; it records gated heads on the branches and does not merge. The director merges each gated head with `merge.sh <sha> "<msg>" NN` and moves its `en` line ahead of ja/zh.
- **Landed 01:44 UTC** (gated by `mv10-gater2`: tsc, textfit 0 failing, blank 0, flash at or under 1.5/s, no boil or pop; collide and ja/zh textaudit not run):
  - No. 08 `7f3190c36` -> `b5da58d81`: the card look (`CARD_LOOK`, `&card=0`); changed 0-92, 134-242. Known: a faint light band on the glued flags at 36.5 (`CARD_LOOK.rim` lowers it).
  - No. 01 `38d82636a` -> `7eeb473bb`: the flaps as real objects (`ec-flapreal.ts`, `?flapreal=0`); changed 0-16, 42-78, 106-138, 182-227. The director looked at the 45.2 pair: deeper gaps, navy ink, a lit hinge pin; a clear lift.
  - No. 17 `10e864786` -> `fdaba06a5`: the rain as a lens sees it (`RAIN_LOOK`, `&rainlens=0`); changed all.
  - Queue: `17 en`, `08 en`, `01 en` run ahead of the ja/zh block (lines 141-156 commented `# moved 01:45`); ja/zh lines for 17, 08, 01 added at the end. Trailer shots from 01/08/17 not checked (trailer r10 is owed for No. 10 anyway).
- **Nothing gateable is left.** The rest needs Fable design (resets 2026-11-15 07:00 UTC): 09's bulbs, 02's tip (failed its gate), 12, 15, and the second passes in each record's RESUME HERE. The queue renders without a session.
- **Not touched (need Fable design):** 09 (bulbs in progress), 02's tip (failed gate), 12, 15.

## 2026-11-10 21:00 UTC, the Fable week is used up

**Usage at 20:56 UTC:** window 7 78%, weekly all models 91%, weekly Fable 100%. Weekly resets 2026-11-15 07:00 UTC. Window 6 (15:02-15:58) went to 100% in 55 minutes with up to 16 agents; window 7's Fable work ran 20:03-20:53. A full window was about 13% of the week and about 26% of the Fable week.

**The director session cannot switch its own model** (`set_session_model` is refused), so after the Fable limit it stops; landing runs on Opus agents (the lander and `mv10-gater`). The user can pick Opus in the model menu to continue in that session.

**Merged in window 6 (all pushed; queued):**
- No. 18 `482e5499c`: cards as coated, bowed stock with a sheen band, a warm key and cool fill per stand (collide not run).
- No. 05 `8c0d68625`: the baked waffle cone. Left: the outro cone light at 170-178 is near black; tubs, glass, enamel.
- No. 04 `05fde04f9`: the choruses in a low key with long shadows, lacquered pieces, contact shadows, the shared look. Left: wood grain, felt, the look in other sections; 9:16 textaudit has 2 HIGH at 22.75-23.88 that predate the pass.
- No. 06 `7111855ed`: the brass instrument's glass dome (`?cnglass=0`). Left: engraved scale, patina, the look recipe.

**Released since then (English):** 11, 14, 05, 02, 06, 07; No. 16 ja and zh-Hans; No. 17 ja was deploying at 20:55. 14 en and 11 en rendered `a1b03664b` and 07 en rendered `7111855ed`, so none of them has its window 6/7 lift yet.

**Landing (Opus, 21:00 on):** see "Landed" below, updated as each merge goes in.

**Built but not gated, on branches** (`mv10-gater` works through 16, 10, 13, 19, 02's tip):
- 16 `58e3b92da`: the parlour's arc as a pool of light (`ROOM_LIGHT` in `b-parlour.ts`, `?allight=0`); tsc, textfit 0 failing, pairs rendered; changed 41.69-71.15, 86.87-116.43.
- 10 `c1b7d2d14`: the shared look film-wide (`FILM_LOOK` in `look.ts`, off on the I7 hand, `&look10=0`); tsc, textfit, six 16:9 pairs clearly better; all five trailer shots change.
- 13 tip `af4473726`, lift at `15c96be15`: the lamp as a key with soft shadows (`heroes/ft-page.ts`), grounding and film curve on lamp-lit shots (`&lamp=0`); tsc and five 16:9 pairs only.
- 19 `9ea07ca26`: thread lustre (`THREAD_LOOK` in `wl-stitch.ts`, `?wlthread=0`); boil unchecked, the hull's ridges are about 3 px apart.
- 02 tip `81f27a994`: the film curve film-wide, grounding on the pale map 98-113. Open: the flash meter on 97.6-101.6 reads 4 jumps against the master's 2; the bridge type at 140 blooms more.
- 17 `a98dcdbf6`: rain streaks, work in progress.
- 01 `1ef84dcf0`: flaps as real objects under one side key (`heroes/ec-flapreal.ts`), not gated.
- 08 `ef295b688`: cut edges that catch the fire, tsc clean, not gated.
- 09 `98776b143`: marquee bulbs, in progress.
- Nos. 12 and 15 had no sweep 10 builder.

**Shared wishes reported:** ambient occlusion blackens out-of-focus pieces near the lens and draws dark slits between fingers (No. 02 at 24.5, 72.5, 80.2, 107.5; No. 10's hand); `collide.mts` should fail when it analyses 0 frames; `render.ts` needs `--audio` for `hopes-3d`; a coating option on `addGlass`; a per-material bloom cap; a measured cost for grounding in `look.md`.

**Records:** each film's own RESUME HERE is `docs/progress/mv/sweep10/NN.md` on branch `mv9-NN` (worktree `out/wt-mv9-NN`); `look.md` on `mv10-look`, `hand.md` on `mv10-hand`.

**Next:** when a session resumes on Opus, gate and merge what is built, nothing new. When Fable budget returns (2026-11-15 07:00 UTC, or another account), resume the film builders from their records, nearest to a gate first.

### Landed

Merged on Opus, 21:01-21:05 UTC (each by `out/queue/merge.sh`, tsc clean, pushed; one before/after pair looked at per film):
- `mv10-look` `438e9c522` -> main `25ad72d99`: the lens fill, opt-in `grade.dofFill` (`cin.filmLook = { dofFill: 1 }`); defaults identical.
- `mv10-hand` `aa922eec6` -> main `d2861d99a`: the real skin as an opt-in (`skin: true` on `RealHand.make/create`); defaults identical.
- No. 14 `a646beb4e` -> `c2bd96c5e`: orange-peel paint and slotted screws (190-204). Pair at 196: calm, the note legible.
- No. 07 `ed3f27f44` -> `c242eb6bf`: grounding and the film curve film-wide, the tighter lamp pool, the cool rim. Pairs at 16.5 and 110: calm, lyric unchanged. Collide not run (no geometry moved).
- No. 03 `754397461` -> `4fb6e184e`: the deep's beams capped, 6 ray-march steps. Looked at the 6-step clip `out/review/mv10/03/clip/burst.mp4` (four consecutive frames and a six-frame strip): calm, no boil. Still not run: 9:16 clips, ja/zh textaudit.
- No. 11 `9b0eebcef` -> `86accde36`: the phone as a product shot. The cyan dashes on the phone's bottom-right corner at 0-1.9 s (16:9) were looked at full size at 0.4 s: a few specks on a moving, out-of-focus edge; a viewer won't notice them at normal size. Fix them in a later pass (`PHONE_LOOK`, `heroes/mn-phone.ts`).
- No. 02 `0832fe144` -> `8f612b229`: the base merge and its record only (pixel-identical). The tip `81f27a994` is with the gater.
- No. 16 `cd88cc02e` (gated by `mv10-gater`) -> `1467a148a`: the parlour's arc as a pool of light (41.69-71.15, 86.87-116.43). Pair at 65.5: calm, lyric legible.
- No. 10 `03102066b` (gated by `mv10-gater`) -> `f1e2b94af`: the shared look film-wide (`FILM_LOOK`). Pairs at 187.5, 3.4, 104.5, 246.6: a clear, calm lift. **Trailer r10 owed:** all five of No. 10's trailer shots change (r-sable 13.0, r-chips 16.75, r-hours 19.95, r-tunnel 37.3, hours 104.0).

- No. 13 `1ea45e146` (gated by `mv10-gater`) -> `4954a3f8c` (21:28): the lamp as a key with soft shadows, grounding and the film curve on lamp-lit shots (changed: all; certainly 0-35.7, 56.6-82.2, 96.9-118, 141.9-144.2). Pairs at 62 and 113.5: calm, lyrics legible. Not run: textaudit, collide, ja/zh, measured lyric contrast. Its `en` line was moved ahead of the ja/zh block (English now 18, 04, 14, 07, 03, 11, 16, 10, 13).

- No. 19 `7b453fe39` (gated by `mv10-gater`) -> `00b3bb053` (21:58): thread lustre (`THREAD_LOOK`); changed every stitched shot, subtle at full frame, no added shimmer measured. Pair at 52.48: calm, the stitch reads. Not run: textaudit, ja/zh, 9:16 clips, measured lyric contrast.
- **No. 02's tip `81f27a994` FAILED its gate and stays on `mv9-02`** (record `ddf54603a`): the film curve adds a one-frame card-glint pop near 100.6 that is not a cut, and the bridge's bloom at 140 reaches the lyric row. Its gated head on main is `0832fe144`.
- **Final English order:** 18, 04, 14, 07, 03, 11, 16, 10, 13, 19; then ja and zh-Hans of 19, 10, 13, 15, 11, 02, 03, 04, 05, 06, 07, 14, 18, 16. `mv10-gater`'s list is closed.

**Queue after the merges (`out/queue/rolling.txt`, one lane, 17 zh-Hans running at 21:05):** English first: 18, 04, 14, 07, 03, 11, 16, 10; then ja and zh-Hans of 19, 10, 13, 15, 11 (lines 77-81 moved to the end), then ja and zh-Hans of 02, 03, 04, 05, 06, 07, 14, 18, 16. The duplicate `05 en` and `06 en` lines (84, 86) are commented: those films' English already rendered `7111855ed`. A later merge's `en` line lands after the ja/zh block: move it ahead (comment it as `# moved …` and re-append the ja/zh lines after it).

## 2026-11-10 10:22 UTC, window 5 at about 80% (RESUME HERE at the 15:00 UTC reset)

**Burn:** the twelve resumed at 10:02; the window was at 49% by 10:13 and 74% by 10:20 (about 4% a minute). Weekly 54% -> 64%, Fable 28% -> 46% so far; a full window is about 14% of the week and 24% of the Fable week. After this window: about 68% weekly, 52% Fable. Two more Fable windows fit (6 and 7); Fable ends with window 7, leaving about 5% of the week for landing on Opus.

**Merged this window (all queued; an unstarted queue line renders the newest main):**
- `mv10-look` batch 1 (`7f76f4405`, code `20a7f08f8`): opt-in grounding (ambient occlusion and contact shadows, reach follows the focus distance) and a filmic tone curve. Recipe: `cin.filmLook = { ao: 0.7, contact: 0.6, film: 1 }` once per film, or `cin.grade.ao = …` per shot; try with `&lookdev=ao:0.7,contact:0.6,film:1`. Mesh films take grounding; shader-only films (easy, grown, world, life) take `film` only. Its soft lights, keyed bloom, halation and grain are in the code but not judged: not for builders until batch 2. Record: `look.md`. Owed by the look lead: 9:16 pairs, a third film, the shimmer clip, timed cost; the re-hash of defaults on `20a7f08f8` was 3 of 5 when it reported (the director read the diff: two unset reaches inside the grounding pass only).
- No. 02 `75f7ec6d1` (`eab081324`): `tapCurve` rises from the running height, the intro hand's finger-led taps. `kit/hand-motion.ts` now belongs to `mv10-hand`.
- No. 11 `413ac5e3f` (`6f8aab2b4`): the void behind the phone is a lit, out-of-focus bedroom. Next: the phone's band, glass edge and camera bump; the hand's screen key; the lap shot's void.
- No. 07 `1c963318a` (`ecf84e375`): sweep 9 rows 4, 5, 7, 8, the ja pen fit, desk light step 1 (small). Next: stronger pool and cool rim, paper relief, leather, wax, brass. Flash meter and collide not yet run on the light.
- No. 14 `fcacab104` (`5b2a30e5d`): the lamps light the panel round them; the OFF thumb. Next: the spill at 38-46 and 150-164 unviewed, painted steel, engraved plates, glass.
- No. 06 `022844ce0` (`6a78ee2cc`): sweep 9's clarity notes, the brass's first look pass (modest). Next: the glass dome, the engraved scale, patina.
- References finished on main (`d95ba94f7`): five shared sections and a short list for all 19 films (film references mostly unopened; the file says so).
- Tooling: `deploy-staged.py`'s chunk ceiling heals (`1373fa332`); uploads were at about 6 MB a minute.

**Merged after this entry was first written (10:22-10:26):**
- No. 05 `35bb7d563` (`f52ee2438`): the scoop's skin (`SCOOP_LOOK` in `heroes/ic-scoop.ts`: spade drag lines, torn crumb, a frosty body, a melt film). Its branch has since gained the baked waffle cone (`a01bfd34e`, not reported gated).
- No. 02 `99bb06ea6` (`a1b03664b`): the board and the wood ring in black lacquer that mirrors the room (`heroes/ay-lacquer.ts`, `godtable.ts`; a planar mirror per sub-frame). Every shot that sees the board changes; the trailer's shot `c-fire` (116.7) sees it. Its base merge (`6fc139ca6`, local) is not gated.

**The window stood at 95% at 10:24** (weekly 67%, Fable 52%), so these were not sent and are window 6's first messages:
- **No. 18** reported a partial gate on `fe170318b` (build `5b9767595`): coated, bowed card stock with a sheen band in the closes (the director looked at 13.5: a clear lift, reads as glossy stock), a warm key and cool fill per stand. Passed tsc, textfit (660, 0 failing), blank, flash, stunt contrast, ja/zh 9:16 at 22.0 and 56.0. Its `textaudit --no-render` hadn't reported. **Merge it when that's clean** (`merge.sh fe170318b "<msg>" 18`, or its newer gated head). Next for it: the evenly lit wides and the crowd.
- **The grounding recipe has not gone to 03 (shader-only: `film` only), 06, 11 or 18.** 02, 04, 05, 07, 14 have it.
- The look lead's record now says the default hashes are identical on `20a7f08f8` and has the 9:16 pair (`16bebbfe2`, on its branch, not merged: merge it with batch 2). Batch 2's first item is the depth of field's ghost copies of out-of-focus objects (seen in No. 05's tubs at 32.3 and No. 11's pocket drop), then a per-film environment with light cards, an opt-in glass option, a per-material bloom cap, then halation and grain.
- `mv10-hand` pushed work in progress (`a6f2e78c3`: the real skin as an opt-in shader: nails, folds, palm lines, relief, scatter). Not gated.
- Branch tips not reported gated: 03 `a96c3aee9` (the deep's beams capped), 04 `01f3d9fa2`, 06 `c471ea2ed` (the glass dome in flight), 07 `aeb7e154e`, 11 `444d441bf`, 14 `790ca0211` (the spill checked at 38-46, 88-91, 150-164: nothing toned).

**Queue at 10:26 (done; one lane):** 16 en deploying (slow line), then 17 en, 19 en, then sweep 10's English: 11, 14, 05, 02, 06, 07, then ja and zh-Hans of 16, 17, 19, 10, 13, 15, 11. `merge.sh` appends a film's `en` line at the very end: when the film already has an unstarted `en` line, comment the new one (line 82 was a second `02 en`); otherwise move it ahead of the ja/zh block.

**Window 6 (15:00 UTC), in order:** resume by SendMessage whoever was cut off mid-step with visible work near a gate (their records' RESUME HERE say; ask each for its state first if unsure); tell every film builder to merge `origin/mv9-base` and switch grounding on where it has meshes; merge gated heads; then start the untouched films with what budget is left, worst gaps first: 17, 16, 10, 09, 01, 13, 19, 08, 12, 15 (prompt pattern below, plus "use the look recipe in `look.md` and the film's lines in `references.md`"). Twelve agents drain a window in about 25 minutes, so give each one job it can gate in that time.
**Queue order:** sweep 10's English lines run ahead of sweep 9's ja and zh-Hans lines (done at 10:24), so the user sees the graphics pass first. Keep it that way after each merge.

## 2026-11-10 06:02 UTC, window 4 at 77%

**Burn on Fable:** 12 agents took the window from 21% to 77% in 18 minutes (about 3% a minute), weekly all models 43% -> 51%, weekly Fable 5% -> 20%. So one full window is about 14% of the week and about 27% of the Fable week, and lasts about 35 minutes with 12 agents. **About three more windows of Fable remain this week** (windows 5, 6, 7: 10:00, 15:00, 20:00 UTC Nov 10), and the all-models week runs out at about the same time. Spend them on depth, not breadth.

**Plan:**
- **Window 5 (10:00 UTC):** resume the same twelve by SendMessage to their names (`mv10-refs`, `mv10-look`, `mv10-hand`, `mv10-02 03 04 05 06 07 11 14 18`): they are young and hold what they learned; a fresh start would pay to learn it again. Tell each: get to a gated head with a clear, visible lift this window, record first. The look lead's first batch merges the moment it's gated (`out/queue/merge.sh mv10-look "<msg>"`, no film numbers: defaults leave frames identical), then each film's gated head with its number, so its release queues.
- **Window 6 (15:00 UTC):** the films not yet touched, worst gaps first, with the shared look options and references ready: 17, 16, 10, 09, 01, 13, 19, 08, 12, 15. One builder each, prompt pattern below.
- **Window 7 (20:00 UTC):** second passes where the pairs show the most left, then land everything: merges, the queue (it renders without a session), trailer r10 if shots changed, the review kit, the handoff. Keep about 3% of the week for that.
- If "Weekly · Fable" runs out first: no new graphics design; Opus agents only gate, land and release.

**State at 06:00:** the in-flight sweep 9 work has been landed on its branches by builders 05, 07, 11, 14 (pushed; not yet reported gated, not merged). 03 and 04 merged the base. References on main so far: the renderer note, shared light, shared materials. `mv10-look` and `mv10-hand` haven't pushed yet. Builder 05 dropped once on a network error and was resumed. Releases: 18 done in three languages; 12 ja packaging; then 12 zh-Hans, 16/17/19 en, their ja/zh, then ja/zh of 10, 13, 15, 11.

## 2026-11-10 05:45 UTC, window 4 (resets 10:00 UTC; weekly 41%, Fable 0%)

**Sweep 9 state carried in.** Merged and releasing in full (the kit changed every film's frames): kit, Nos. 10, 11, 12, 13, 15, 18, and now 16 (`1f6fe436a`), 17 at its gated head (`4da110f29`; its tip `631b4b215` has an ungated `bridge.ts` change, left on the branch) and 19 (`b2f37f4d2`). Window 3's Opus builders were cut off at 100% and are not resumed (reloading their contexts costs too much); sweep 10's builders land their uncommitted work first (Part C step 1): worktrees 02, 03, 04, 05, 06, 07, 11, 14 have uncommitted edits; 09 and 17 have unmerged commits; 08 was never started.

**Releases.** The daemon now runs one lane (`GATE=warn LANES=1 WORKERS=3`) so builders' test renders stay quick. English first: 16, 17, 19 en, then their ja and zh-Hans, then ja and zh-Hans of 10, 13, 15, 11 (lines 49-52 of `rolling.txt` were moved to the end; the queue counts lines, so they're commented, not deleted). An unstarted line always renders the newest main (`requeue.py` in `merge.sh`).

**The director's look at all 19 films:** contact sheets in `out/review/mv10/sheets/`; the classes and a per-film table are in the brief.

**Running (all `model: "fable"`):** the reference researcher (`mv10-refs`), the look lead (`mv10-look`), the hands builder (`mv10-hand`), film builders `mv10-NN` for 02, 03, 04, 05, 06, 07, 11, 14, 18. Next as budget allows: 09, 16, 17, 19, then 01, 08, 10, 12, 13, 15.

**If this session is gone:** each record's RESUME HERE says where its builder stopped. Start a fresh builder with the prompt pattern below; don't resume old agents by message.

> You are sweep 10's graphics builder for No. NN <title> (video id X, folder `src/cinema/songs/<folder>`, heroes `src/cinema/heroes/<pfx>-*.ts`), branch `mv9-NN`, worktree `out/wt-mv9-NN`, port 55NN. Work in `~/code/iabied-musical` (never use git in `~/Dropbox/code/iabied-musical`). Read `docs/progress/mv/sweep10/brief.md` in full and follow Part C, starting with step 1.
