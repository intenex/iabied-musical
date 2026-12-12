# Edit map · No. 09 "Could a Superintelligence Do That?" (video id `quiz-3d`)

Storyboard: `docs/storyboard-09.md` · brief: `docs/book/09-could-a-superintelligence-do-that.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/qz-*.ts` · live progress: `docs/progress/09-could-a-superintelligence-do-that.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–21.0 | intro | A | `sections/intro.ts` |
| 21.0–31.9 | ch1 | A | `sections/ch1.ts` |
| 31.9–54.9 | v1 | B | `sections/v1.ts` |
| 54.9–74.9 | v2 | C | `sections/v2.ts` |
| 74.9–85.9 | ch2 | E | `sections/ch2.ts` |
| 85.9–106.2 | v3 | C | `sections/v3.ts` |
| 106.2–122.1 | bonus | D | `sections/bonus.ts` |
| 122.1–138.2 | br1 | D | `sections/br1.ts` |
| 138.2–151.9 | br2 | D | `sections/br2.ts` |
| 151.9–170.9 | final | E | `sections/final.ts` |
| 170.9–191.6 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Polish-pass constants (rounds 2-3, 2026-10-23 to 26): where each lives and what it does
Each is named at the top of its file with the reason in its comment; the progress log is `docs/progress/mv/09.md`.

| constant | file | what it controls | to change |
|---|---|---|---|
| `PHONE_SIGNOFF_SCALE`, `ANNOUNCER_VOICES` | `sections/outro.ts` | the sign-off's read-along wears the announcer's look (display caps, cream: the score files these lines under `lead`, but the voice in the take is the announcer's); 9:16 only: it's set 1.32x, so the film's last argument reads on a phone (review-c item 3) | 1 for the film's size; keep the lines on two rows each |
| `SLAM_DIP`, `slamDip()` | `sections/cam-kick.ts` | the camera's dip when a plaque slams in (m, straight down; the row's kick is `DROP.kick` in `heroes/qz-plaques.ts`) | 0 for no dip; never shake() a camera |
| `softKick()` | `sections/cam-kick.ts` | an eased camera kick that leaves rest at zero speed (quadratic onset), peaks about `attack` s after the hit, settles over `tau` | use for any new camera kick; keep `hit()` for light and glow |
| `VERDICT.kick/attack/tau` | `heroes/qz-podium.ts` | the camera's small flinch on the ✕ / ✓ | `kick` 0 for none |
| `YES_KICK` | `sections/intro.ts` | I4's dip as YES bangs on (12.0) | `amount` 0 for none; a forward part stalls the pull-back |
| `I6_MID` | `sections/intro.ts` | the fixed point I6's close (the rule card) frames, where her head and card settle | move it if the pose changes |
| `I6_SET` | `sections/intro.ts` (+ `StudioLights.fohR` in `heroes/qz-studio.ts`) | I6, the hostess's first close-up, photographed in her own set (sweep 10 r4; it was on black with a halo): the strand curtain falls closed behind her `closeAt` s after "hostess" over `closeDur` (so I7 and chorus 1 have the set whole too); the follow spot at `follow` (was 1.5), the right front-of-house bank at `fill` of the left (the key comes from camera left, her other cheek in soft shade), a warm `rim` from upstage right (stage-local `pos`, `aimY`, `power`, `angle`), the upstage and midstage banks at `up` / `mid` so the curtain sits a stop under her, `exposure`, the lens at `aperture` with the focus `focusToEyes` of the way from the card to her eyes | `&qzclose=0` shows the old close on black; check 16.4, 17.2 and 18.3 in both aspects: her face sharp and calm, the card's ink crisp, the curtain soft |
| `I6_CAM`, `I6_PUSH` | `sections/intro.ts` | I6's close on her and the rule card: the camera's offset from `I6_MID` and lens per aspect, and how far it pushes in over the shot. 9:16 (sweep 10 r4): 2.35 m back with a 0.08 m push, so the card stays whole to the cut (from 2.1 m with 0.25 m it slid off the right edge: "ONLY TRICKS HUMA") | check 16.4 and 18.55 in 9:16: the card's right keyline inside the frame |
| `SUPER_AFTER` | `sections/intro.ts` | THE HOSTESS super comes in this long after "hostess" ends (after the read-along line has left) | keep ≥ 0.7 |
| `C4_CAM.p.fov` | `sections/ch1.ts` | the 9:16 DING close (lamp and bell both in frame) | |
| `creep()` | `sections/v3.ts` | v3's slow creeps, eased in and out (they were linear: kinks at the cuts) | |
| `CARD_CUT_P`, `L_CUT_P`, `FLOOR_P` | `sections/br2.ts` | 9:16: PREDICTED held, a cut to HAPPENED before "mind", then a close cut on plaque 5 before "more" | |
| `CEILING_CHASE`, `CEILING_PULSE`, `CEILING_HAZE` | `sections/br2.ts` | THE CEILING view: the bulb chase's speed, the studio bulbs' kick pulse (0: steady), the shaft haze's level | |
| `SHAFT.hazeInset`, `SHAFT.clear` | `sections/br2-tower.ts` | the haze box sits inside the walls (no z-fight flicker); the batten rows left out around the sign and the one that rode out of frame | keep the inset ≥ 0.3 |
| `SIGN_FACE_Z` | `heroes/qz-studio.ts` | every light box's lettered face sits 12 mm off its can (they z-fought: THE CEILING sign shimmered) | |
| `ROPE_CLEAR` | `heroes/qz-studio.ts` | near lift lines step out of THE CEILING sign's line of sight (one blacked out the first E) | |
| `A_AIM_JOLT` | `sections/final.ts` | 0: the final A camera's aim ignores the rams' jolt (the set bounces in a still frame) | |
| `G_PACE`, `gPace()` | `sections/final.ts` | final G's crane back paced in log-distance (its start is the riding set's own rise, not a camera fault) | |
| `S4_RACK_SAMPLES` | `sections/v1.ts` | camera 2's viewfinder after the focus rack (enough lens samples: no stepped copies) | |
| `KEY_MOUTHS`, `UPPER_LIP`, `MOUTH_INSIDE`, `MUZZLE_SOFT`, `FACE_AO` | `heroes/qz-puppets-sculpt.ts` | the replacement mouths (A wide and square, O round), the upper lip riding over the face, the teeth tucked under it, the soft muzzle and face shading | check `out/mv09/bin/regions.mts` and the look-dev sheets after any change |
| `openK`, `vowelOf()`, `LOOK_EASE`, `CROSS_LEAD`, `ARM_LAG` | `heroes/qz-puppets.ts`, `heroes/qz-perform.ts`, v1/v2/v3/bonus | how wide each puppet opens, which mouth a vowel takes, the eased head turns (eyes first), the arms folding back, the hand trailing the arm | |
| `GLOVE_GATHERS` | `heroes/qz-puppets-sculpt.ts` | wrinkle rings where the hostess's opera glove gathers at the wrist (sweep 7: 0; three crisp tori read as machined rings on a raised forearm) | keep 0; any gather must be soft and irregular |
| `STUB_TWIST` | `heroes/qz-puppets-parts.ts` | the hand's forearm stub keeps the wrist's twist about the forearm and undoes only its bend (sweep 7: undoing the twist too slid the stub's skin off the forearm as a second thin tube when she held a card up) | false restores the old stub |
| `B1_FOLLOW` | `sections/v3.ts` | v3 A and B1: the follow spot finds the hostess at her lectern (level, aim height, pool radius); under the left FOH alone her beehive shadowed the raised card arm into a dark grey tube (sweep 7) | level 0 for none; it changes only at the cuts |
| `CARD3`, `CARD_FILL`, `cardFill` | `sections/v3.ts`, `heroes/qz-puppets-parts.ts`, `heroes/qz-puppets.ts` | v3 A and B1 (sweep 10 r4): the question-three card. The lens sees the card's underside, which no lamp reaches (it was a solid black slab): she now reads it (`face` 'her', the printed side toward her and the lens) and the shadow side takes the set's bounce (`fill`; the pose's `cardFill`, 0 everywhere else; `CARD_FILL.tint` its colour) | `&qzcard3=0` shows the old slab; `fill` 0.42 reads as the cream card in shade; check 87.5 and 89.5 in both aspects |
| `TAG_HANG`, `FLIGHT.tagLag/tagDrop` | `sections/v2-computer.ts` | the v2 brass tags hang on brass S-hooks over the bin's front tag rail (sweep 7: they hung on nothing, a painted hole pressed into the wires): the rail stands `railOut` proud on three standoffs; the hook's `wire`, its loose top curl (`curl`, centreline radius) over the rail and back `tail`, the shank down in front of the rail, the bottom curl (`low`) through the tag's hole; the tag's top `gap` under the rail; the brass sheet's `depth`. Everything under the curl is in front of the rail, so each tag and hook fall straight down `fall` m from the flies and catch `tagLag + tagDrop` after the part lands (0.12 s: the DRIVES tag is on its hook before the cut to C), hop, swing in about the curl's contact to where the tag's weight hangs (about 8°, bottom in; `swingHz`, `swingTau`; never past the front wires) and rock on the hook (`sway`) | keep the curl loose enough that the bottom curl clears the rail as it falls (check the probe 57.2-60.4) |
| `REST` | `sections/v2-computer.ts` | where each v2 part comes to rest in the bin: x, z on the floor and its pose; the height is computed from the part's own geometry (`seat()` in `buildParts()`), so its lowest point sits on the floor wires (sweep 7, item 13: the Wi-Fi card, mics and speaker hung 3.5-3.8 cm over them, the first drive 1.9 cm, and the second drive sat inside the speaker and the first drive). The Wi-Fi card lies chip-down, tipped `tip` onto its bracket's edge and far end; the speaker rests on its magnets; the cut-away drive lies flat; the second drive stands on its long edge against the right-hand wall's wires, leaning `lean` (its label toward the middle; not the back wall: the parts fly in over the back rim) | keep the footprints apart (the speaker and the first drive clear by 0.7 cm); `lean` above 0.21 or it falls over; check 60.12 (both aspects) and 64.2 (9:16) |
| `S_LAB`, `LAB_CLICK`, `LabBench.counter()` | `sections/br1.ts`, `sections/br1-world.ts` | br1 S, the lab photo: 9:16 frames all of the photo and its caption (sweep 7: cropped on both sides and to "RK, YEAR ONE OF A THOUSAN"); the photo world's drum counter now shows real digits (upright, unmirrored, unstretched; it was never driven, so it showed junk), stands on the bench (it floated 4.5 cm over it) and rolls to 0001 on "work" | at the photo's halftone the digits are only ~4 cells tall: they read as a counter, not as numbers |
| `P_PANEL` | `sections/br1.ts` | br1 P, the panel's photo: a slow eased drift across it, start (a) and end (b) per aspect: the page point, the camera's height and setback over it, its sideways offset. 9:16 frames the whole photo and its caption, square to the page, with a small drift right and push in (sweep 7: the caption was cut at both ends all through the shot, "NEL, WHO ASKED NOT TO BE NAMED, GIVES ITS VERDIC") | 9:16: check the caption's two ends and the photo's keylines at 126.0 and 127.0 (the photo prints in over 124.94-125.54) |
| `Crowd`, `CLAP`, `LOOK`, `HEAD_FIT`, `E1_CROWD` | `heroes/qz-crowd.ts` (+ `qz-crowd-sculpt.ts`, `qz-crowd-worker.ts`), `sections/outro.ts` | outro E1's audience face on (sweep 9): seated puppets sculpted and painted like the cast (SDF pieces meshed once per page in workers by the puppets' mesher: two bodies, eight heads, a forearm and hand that claps about the elbow). Who sits where and in what colours is a fixed hash per seat (`SKIN`, `HAIR_YOUNG/OLD`, `SUITS`, `DRESSES`, `SHIRTS`, `TIES`, `LIPSTICK`…, one palette row per person); the heads are `HEADS` (face shape, expression, hair, hat, glasses); `CLAP` the rate, size, stagger and ease-in; `LOOK` how far heads and bodies turn to `E1_CROWD.look`; `HEAD_FIT` the head's size and drop on the neck | a new head: add it to `HEADS` and to `WOMEN`/`MEN`; check 184.6 and 185.6 in both aspects and a 15 fps strip of the hands |
| `HOUSE_BACK` | `sections/outro-house.ts` | outro E1, the house's back wall over the audience's heads: its face z (beyond E's camera at 16.4-17.2), size, the cross-aisle's height; the acoustic panels' size and cloth colour (low albedo: the studio's spots have no falloff, so the spill reads as a warm gradient, not a lit wall); the doors' x and size; the EXIT boxes (size, height over the door, glow; the word is `OUTRO.exit`); the booth window (x, sill, size, the monitors' colour and level) | shown only in E1 (`houseBack.group.visible` in outro.ts); check 185.0 in both aspects after a change |
| `FLY_LINE` | `sections/br2-cards.ts` | br2 L, the PREDICTED / HAPPENED cards hang on two steel cables that catch the light, each ending in a brass clamp (with a ferrule) over the card's top edge (sweep 7: the lines were unlit black, invisible on the dark set, so the cards hung on nothing) | `r` the cable's radius, `x` how far out (of the card's width), `clamp` its size |
| `PLATE_HOLE` | `sections/v2-props.ts` | a `plate({ hole: true })` has a real punched hole (radius as a fraction of its short side) with a thin brass eyelet on both faces; `Plate.hole` gives its centre, open radius and faces for a hanger | |
| the REMOVED sign's posts | `sections/v2-computer.ts` `buildTags()` | the sign stands on two chrome posts on the bin's top front rim, each clamped by a little sleeve (they stood 1 cm behind the rim, on nothing) | |
| `BARK_LOOK`, the bark shader | `sections/bonus-tree.ts` | the oak's furrow network (frequency round a branch and up it), drawn in the branch's own frame so it stays put while the trunk thickens (sweep 7: it read as a glossy black tube); `uBarkA/B` furrow and plate colours, `hb` the bump depth (m) | lower `furrows` for broader plates; check 110.6 and 118.6 |

| `SCALE.marks`, `SCALE.glass` | `sections/bonus-scale.ts` | the big dial's words: GRAMS, KILOS, TONS at 9, 12 and 3 o'clock inside the ticks, WEIGHT at 6 o'clock where the needle never goes, the needle at rest passes under TONS (sweep 8: WEIGHT lay across GRAMS and the TONS plate, the needle cut through TONS); the glass thin enough to keep the ink black | check 112.0 and 115.4, both aspects |
| `RULE_INK` | `sections/intro-rule.ts` | the rule card's second inks: deep tangerine under the reversed title, stamp red for NO MAGIC STICKS (sweep 8: pale orange on cream, 1.3:1) | |
| `I6_GRADE` | `sections/intro.ts` | I6's lower exposure, bloom and halation: the close on her and the card under the follow spot, all cream, was a halo with the card's ink washed out (sweep 8) | check 17.1 both aspects |
| `far` in the page shader | `sections/br1-paper.ts` | small type stays dark when the page is far from the lens (the mipmaps average it under the crisp ink threshold; sweep 8: body text faded to 1.2:1 in wide views of the page) | close views use the crisp threshold, unchanged |
| `D2_LYRIC_P`, `CAM.D2.l` | `sections/v2.ts` | D2's read-along off the EXHIBIT 2 plate (16:9: the camera aims a little lower, the line under the rim) and off the REMOVED sign (9:16: over the dome) | |
| dark ink in 9:16 | `sections/v1.ts` `lyrics()`, `sections/bonus.ts` `lyrics()` | the skeptic's lines sit on the scrim's bright panel above his head: `VOICES_ON_PAPER` in S6, S10, B4 (cream on cream was under 2:1) | |
| `D1_FOLLOW` | `sections/v3.ts` | v3 D1: a low follow on the hostess with the banks down for the daylight | 0 for none |
| `F1_CAPTION_P` | `sections/v2.ts` | F1 in 9:16: the plain caption under the film's box (at 0.2 it arrived on top of the grease pencil's MEMORY CHIPS) | check 68.8 and 69.6 |
| `F1_ECHO` | `sections/final.ts` | "(Yes!)" under the flaring sign, larger and gold: small cream italic was lost in the glare | |
| `RIBBON_LYRIC_L` | `sections/br2.ts` | 16:9, A and N: the line between the ribbon and the turntable, off the newspaper's white | |
| `LYRIC_PLACE.P` | `sections/br1.ts` | br1 P in 9:16: the line in gold on the dark above the page (at 0.86 it lay on the story's body text) | |
| `B8_LYRIC_P` | `sections/bonus.ts` | B8 in 9:16: the line under THE FLOOR's lit sign (at 0.86 its first row ran into the letters) | |
| `B1_LYRIC` | `sections/bonus.ts` | "Bonus round!" on the dark left of the board (16:9), at the foot (9:16) | v3's "Ooooh!" is still going out at v3's place above the panel until ~106.9 |
| `S12_CAPTION` | `sections/v1.ts` | S12's SO A SUPERINTELLIGENCE COULD DO IT TOO chip: 16:9 top right over the curtain (centred, it lay across the hostess's face on "already known!"; sweep 10 r3) | check 54.6-54.95 in 16:9 |
| `S12_KEY` | `sections/v1.ts` | S12's follow spot aimed halfway from plaque 1 to the hostess's chest, pool radius 1.35 m: it lights both (on the plaque alone she read as a dark bronze doll; sweep 10 r3) | `toHer` 0 for the plaque only |
| `HOSTESS_KEY` | `sections/bonus.ts` | the follow spot on the hostess in B1, B5 and B8 (level 0.9, aim height, pool radius), her soft warm key as in v1 and ch1 (sweep 10 r3) | `level` 0 for none; add a shot to `shots` |
| `NOTE_TAG`, `B6_TAGS` | `sections/bonus.ts` | B7's brass note and B6's molecule tags per aspect (card size, offset beside the leaf/slice in the camera's frame, pull to the lens, scale): 9:16 has a narrower two-row note and the tags inside the tall frame, off the leaf and the near branch (sweep 10 r3) | check 117.5-119.8 in 9:16 |
| `LYRIC_POOL` | `sections/bonus.ts` | B6-B7: a soft warm shade behind "It spins the air to wood, a factory run on sun!" (it sat on the white floor glare) | `a` 0 for none |
| `C_GUTTER` | `sections/br1.ts` | br1 C, 16:9: a feathered band of blank newsprint behind "Far too hard for any computer, however clever!" (the INSIDE box's lines and the photo caption showed through) | `a` 0 for none; `paper` is the lit page's tone |
| `E_BAND_P` | `sections/v3.ts` | v3 E in 9:16: a band of the baize under "One algae cell, too small to see…" from the cut, while the white page still fills the frame (`top` its edge, `feather`, `rgb` the baize as it renders, `a`); it dissolves into the real baize as the pull-back brings it in (`out`: the pull-back's progress). The line was cream on the kit's grey shade over white paper (sweep 10 r4) | `&qzband=0` shows the line on the page; if E's camera changes, check 100.7-101.4 in 9:16: the band's edge should meet the page's foot |
| `C_LYRIC_P`, `HELLO_EDGE_P` | `sections/br1.ts`, `sections/v2.ts` | 9:16 (sweep 10 r4): br1 C's "Far too hard for any computer, however clever!" in the hostess's gold on the dark floor under the page, right of centre (in the page's ink at 0.86 it left the paper after half a second: grey on the kit's grey ground; `&qzfar=0` shows it); v2 C's HELLO? centre held within 0.42 of the half-width so the whole word stays inside the tall frame | check 134.0-137.0 and 61.7-62.6 in 9:16 |
| `G2_LYRIC_L` | `sections/ch2.ts` | ch2 G2 in 16:9, "(Don't ask why!)": on the curtain at her left, level with her shoulder, as in chorus 1 (at 'low' it was printed across her gold dress and glove; sweep 10 r4) | `&qzaside=0` shows the old place; check 85.3 in 16:9 |
| `G_ASIDE` | `sections/final.ts` | final G in 16:9, "(Don't ask why!)": the line rides with the crane on the curtain over the hostess's beehive (`up` m above her hair's top, projected through the frame's camera; `min`/`max` clamp its height), so the DO THAT? sign passes without crossing it (sweep 10 r4) | `&qzaside=0` shows the old fixed place; watch 166.1-169.3 as a strip after any change to G's camera |
| `E_LYRIC_L` | `sections/v3.ts` | v3 E, 16:9: "One algae cell, too small to see…" in three or four narrow rows on the left page's margin, clear of the halftone cell from the first frame; `E_LABEL_LAG` (16:9) holds the plate's labels back until the pull-back has carried SOLAR PANELS clear of the rows' ends | check 99.7, 100.3, 100.5 and 102.0 |
| `HELLO_EDGE_P`, `HELLO_TOP_P` | `sections/v2.ts` | 9:16: HELLO? stays inside the tall frame (it left at the right edge) and below THE AI'S MIND label (its last bonk sat on it) | check 61.9-63.0 in 9:16 |
| `YEAR_DONE` | `sections/br2.ts` | the medal's 2024 finishes engraving this long after "twenty-four" starts, so it reads whole before the cut (it read for four frames) | check 143.5-143.8 |
| `showTag({ lines })` | `sections/bonus-tags.ts` | a tag's name may wrap to this many rows (2); the 9:16 note uses 3 | |
| `M_CAM_P`, `LYRIC_PLACE.M` | `sections/br1.ts` | br1 M in 9:16: the drift over the whole masthead and both ears (closer, they were cut at both edges over blank paper), and the line on the blank paper under it, left of the empty photo box and above the column | check 123.4, 124.0 and 124.8 in 9:16 |
| `I6_SUPER` | `sections/intro.ts` | I6, THE HOSTESS super's side, top (share of the frame's height) and size per aspect. 16:9 (sweep 10 r8): on the right, on the curtain under the rule card (on the left it lay over her mouth and chin as the push-in carried her face down, 17.2-18.6); 9:16 on her dress as before | `&qzsuper=0` shows the old place; check 17.2 and 18.3 in 16:9: her whole face clear, the plate clear of her raised forearm |
| `SNAP_LAG`, `A_CUT`, `ALPHA_ON`, `BOX_LYRIC_P` | `sections/br2.ts` | br2 A, the reveal on its word (sweep 10 r8): the chain leaps off the page `A_CUT` before "AlphaFold!" (`SNAP_LAG` = -`A_CUT`) and the cut to the ribbon falls on the word, so the glow blooms and the sign springs up while it is sung; the read-along moves to the ribbon's place on that cut and arrives whole (`wholeByFirst`), where it used to start as orange type on the newsprint (138.42-138.67). The orbit's clock (`T.alpha + A_CUT`) and the ribbon's spin (`T.alpha`) stay keyed to the word, so frames after about 140.6 are as before. `BOX_LYRIC_P`: 9:16's place while the camera is on the box, only there to differ from the ribbon's by more than the kit's tolerance (no line is drawn at it) | `&qzalpha=0` shows the old timing; check 138.4 (the box, no word), 138.433 (the ribbon, the word whole) and 138.6 in both aspects |
| `C_START_V`, `C_END_V`, `C_JOKE_ON` | `sections/br1.ts` | br1 C, where on the page the close on the computer box starts and ends (the page's v). 16:9 (sweep 10 r8) starts at 0.8: the paper's own joke caption (A COMPUTER TRIES. PROGRESS SO FAR: 0.0000%) prints in above the read-along's band and stays there (from 0.74 it rose through the sung line, 133.9-134.9); the band of blank newsprint (`C_GUTTER`) is whole from the cut | `&qzjoke=0` shows the old start; check 134.0, 134.5 and 134.9 in 16:9: the caption whole above the line |
| `E_LYRIC_P`, `B_ECHO_L` | `sections/ch2.ts` | ch2 (sweep 10 r8). E in 9:16: "If the laws of physics let it, and it's smart enough to try" narrower and left of centre, three rows clear of the marquee's bulb letters (TRY lay on the S of SUPERINTELLIGENCE). B in 16:9: the singers' "(Do that!)" inked dark and a little larger on their own cream screen (it was small white on cream) | `&qztry=0`, `&qzecho=0` show the old ones; check 81.5 and 82.6 in 9:16, 77.3 in 16:9 |
| `B5_LYRIC_P` | `sections/bonus.ts` | bonus B5 in 9:16 (sweep 10 r8): "It's the air!" and "It spins the air to wood…" right of the question card she tosses, on the dark floor (centred they were printed across the card). The second line goes back to the centre on the cut to the tree (B6) | `&qzair=0` shows the old place; check 114.9, 115.3 and 116.3 in 9:16 |
| `B1_LYRIC_P` | `sections/v3.ts` | v3 B1 in 9:16 (sweep 10 r8): question three's line in dark ink on the lectern's yellow front (in the hostess's gold the unsung words were gold on gold, the last row on the emblem): `place` and `ride` (the block goes down the frame with the lectern as the camera pushes; keep `ride` under the kit's 0.03), `scale`, `scrim` (the kit's pale pad, turned down); "Question three!" has gone by the cut (`goneBy`) | `&qzq3=0` shows the old gold; check 87.3, 88.6 and 89.7 in 9:16: four rows between the lectern's top and the emblem |
| `CHORUS_REPEAT` (`REPEAT_ON`) | `look.ts`; used by `sections/ch1.ts` (both aspects) and `sections/ch2.ts` (16:9) | the hook sung twice (sweep 10 r8): the repeat cross-fades in place and its highlight starts over (the kit's `repeatInPlace`); stacked, the first copy blurred out upward while the same words faded in under it (two ghost copies, 23.3-23.7 and 77.3). Not used by chorus 2 in 9:16 or by the final: a cut that moves the read-along falls between the two copies there, and with the option on the first copy changes (9:16: it isn't drawn) | `&qzrepeat=0` shows the old hand-over; check 23.4-23.7 and 77.2-77.6; before widening it, dump the lyric layer with and without (`tools/mvqa/kitdiff.sh`) and look for ranges outside the hand-over |
| `C5_PLACE_L`, `E_LYRIC_L`, `LEAD_ON` | `sections/ch1.ts`, `sections/ch2.ts` | 16:9, the conditions line after "(Ding ding!)" (sweep 10 r8): it came up a third of a second early, blurred, over the DING close (26.2-26.5, 80.1-80.4) because the two shots had the read-along in one place. Each of these puts the next shot's line just over the kit's tolerance (0.03) away, so the line waits for the cut and arrives whole on it (`wholeByFirst`); 9:16 E has `wholeByFirst` with `E_LYRIC_P` | `&qzlead=0` shows the old read-ahead; check 26.3 and 26.55, 80.3 and 80.6: nothing but "Ding ding!" before the cut, the line whole after |
| `EXTERIOR` | `sections/v3-lawn.ts` | THE STUDIO EXTERIOR behind the back door (sweep 10 r8; D1, D2 and E, 96.8-99.6 and 104-106.3): `cloth` (the painted sky: canvas size, where its `seams` hang in degrees from straight out the door, `brush` strength, how many `clouds`), `trees` and `hedge` (the scenic flats: z behind the door, height; the back row's tint), `flatGain` (their paint's brightness), `lamp` (the one "sun": lens radius, HDR `gain`, housing, barn doors), `rake` (how deep the lamp's long shadows lie on the turf; the exhibit's own shadows are written out in the grass shader's `rakeShade`: move them if the stand, sign or blade move), `wind` (how much of the old breeze is left). Painters: `skyClothTexture`, `treeFlatTexture`, `hedgeFlatTexture` | `&qzext=0` shows the old field (gradient sky, round hedges, even grass, a plain sun disc); check 97.0, 98.3, 99.4 and 105.2 in both aspects (9:16 shows the lamp) |
| (B5's ✕) | `sections/bonus.ts` `hud()` | the skeptic's red ✕ is drawn only off B5: it carried over the cut onto the hostess singing "It's the air!" | |
| `STUDIO.slots.signs.onAir`, `hangOnAir()`, `ON_AIR_Y` | `heroes/qz-studio.ts`, `sections/intro.ts` | the ON AIR box hangs higher (y 5.6): at 4.3 it hid APPLAUSE and the logo's first letters in every wide from the back of the house. The intro hangs it at 4.3 (`ON_AIR_Y`): I2 opens looking up at it and at 5.6 that pan ran at 50 px a frame | check 2.3 and the wides at 74.5, 186.5 |

## A · INTRO + CH1 (builder A)

Files: `sections/intro.ts` (+ `intro-time.ts` word times, `intro-card.ts` the test-card monitor, `intro-rule.ts` the house-rule card, `intro-hud.ts` the cast supers), `sections/ch1.ts` (+ `ch1-time.ts`). Shared heroes: `heroes/qz-studio.ts` (STUDIO NINE; parts in `qz-rig.ts` light rig, bulbs, beams and house materials · `qz-fx.ts` mirror deck, tinsel curtain, scrim singers · `qz-house.ts` audience and TV cameras · `qz-board.ts` the tote board) and `heroes/qz-chorus.ts` (the chorus kit). Words: copy.ts `STUDIO_WORDS`, `CHORUS_WORDS`, `INTRO`, plus `SHARED` (show name, rule, cast, ceiling sign).

### STUDIO NINE API (`heroes/qz-studio.ts`; the full reference is the file header)
- `const S = await QzStudio.create(cin, { reflect?, audience?, words?, panel? })`, then `ctx.group.add(S.group)`.
- Layout (metres, +z toward the audience): deck top y = 0, x −8.2…8.2, z −6.4…+3.4 (apron edge); house floor y = −1.0. `STUDIO.slots`: `lectern` (−3.5, 0, 1.5) yaw 0.3 · `podium` (3.5, 0, 1.5) yaw −0.3 · `mark` (0, 0, −0.6) · `curtain` z −3.15 · `plinth` (0, 0, 0.9), top at y 1.0 when risen · `floor` { pos (0, 0, 2.87), yaw 0, width 7.8 } · `board` · `scrim` · `logo` · `signs` · `portal` · `door` · `cams` · `audience` · `tower`. Named framings `STUDIO.cams` (house, wide, hostess, podium, lectern, plinth, board, floor, tower) via `studioCam(cin, name, o?)`.
- Groups: `S.stage` rides up with `rise` (parent anything standing on the set to it) · `S.house` (audience, cameras, bridge) · `S.plinthTop` (exhibits; turns and rises) · `S.outside` (beyond the back door; builder C).
- Every sub-frame after `cin.shot`: `S.update(cin, { t, ...studioBeat(ctx.clock, t), rise, lights: { foh, down, mid, up, back, follow, exhibit, spill, work }, follow: { target, radius }, special, haze, bulbs, chase, logo: { lit, words[5], letters, flare }, signs: { yes, yesFlare, applause, oooh, onAir, ceiling } (yes and onAir default to 1), curtain, curtainV, board: { lit, ding, would }, plinth: { rise, turn, dome, glow }, singers: { lit, punch, snap, sway }, audience: { lean, hands, clap, house }, cams: [{ tally, turret, pan, tilt, pos, screen }], door, tower, deck: { reflect, blur } })`, then `gradeStudio(cin)`.
- Tote board (setup): `S.board.land(row, T, text).set(row, t, text).riffle(row, t0).lamp(row, t, 'yes'|'no'|'off').compile()`; row 0 = headline (14 cells), rows 1–3 = body (18 cells + a ✓/✕ lamp).
- `S.anchor(name)` world points for callouts; `S.cams[i]` TvCam (`lensWorld()`, `tallyWorld()`, `viewfinder`); `S.env` the studio reflection map (or `qz-rig.ts` `qzLacquer/qzBrass/qzGold/qzChrome/qzSatin/qzGlass`).

### Chorus kit API (`heroes/qz-chorus.ts`)
- `const T = chorusTimes(ctx, 'ch2')` (every word by lyric text) · `chorusProgram(S.board, T, words?)` in setup · `const c = chorusState(T, t)` then `S.update(cin, { t, ...beat, ...c, ... })`; `c.cue` holds impulses for camera kicks (doThat, ding, yes, would, physics, smart).

### Shot table
Times are the aligned take's; every hit is keyed to a word (`intro-time.ts`, `ch1-time.ts` → the chorus kit's `chorusTimes`). The intro hands over to ch1 at ch1's bar (≈20.47, `video.ts sectionAt`), so ch1's C1 already plays the last of the applause.

| time | shot | on screen | file | copy group | constants |
|---|---|---|---|---|---|
| 0 → "Live" (1.84) | I1 | the 1960s test card on a monitor hung over the house: STUDIO NINE, a big 9, PLEASE STAND BY | `intro.ts`, `intro-card.ts` | `INTRO.testCard` | `MONITOR_AT`, `I1_CAM` |
| "Live" → "it's" (3.94) | I2 | from among the audience's heads: looking up at ON AIR as it snaps on, then the pan down and the push over the heads past camera 2 (its rear tally red) | `intro.ts` | `STUDIO_WORDS.signs.onAir` | `I2_CAM`, `I2_LOOK0`, `PRESHOW_BACK`, `PRESHOW_WORK` |
| "it's" → "and" (9.78) | I3 | a cut back to the centre aisle: the whole set lights up bank by bank on the announcer's words above the dark riser and rows of heads (the read-along sits on that dark band); the logo spells itself in bulbs (COULD A … SUPERINTELLIGENCE on "superintelligent" … DO THAT?); on "scary" the empty plinth rises under its dome | `intro.ts` | `SHARED.show` | `I3_CAM`, `BANK_WORDS`, `BACK_LEAD`, `SPELL_TAIL`, `PLINTH_UP`, `LYRIC_PLACE` |
| "and" → "Please" (13.58) | I4 | a crane to the YES sign: dark, then it bangs on at "YES!" (flare, camera kick) and stays lit all film; the plinth sinks back | `intro.ts` | `STUDIO_WORDS.signs.yes` | `I4_CAM`, `YES_FLARE`, `PLINTH_DOWN` |
| "Please" → 16.3 | I5 | the follow spot on the tinsel curtain; on "hostess!" it parts and THE HOSTESS steps through; APPLAUSE blinks from "hostess!" | `intro.ts` | `STUDIO_WORDS.signs.applause` | `I5_CAM`, `HOSTESS_FROM/TO`, `STEP_LAG`, `STEP_DUR`, `CURTAIN_DUR`, `APPLAUSE_HZ` |
| 16.3 → 18.6 | I6 | she holds the letterpress house-rule card up to camera; super THE HOSTESS · asks the questions; the tail of "Please welcome your hostess!" (16.3-16.75) in two rows on the dark right of her, under the card and her raised arm | `intro.ts`, `intro-rule.ts`, `intro-hud.ts` | `SHARED.rule`, `SHARED.cast.hostess/hostessSub` | `RULE_AT`, `I6_CAM`, `LYRIC_PLACE.I6` (`lx`/`lw`, `px`/`pw`: at 0.85 / 0.8 centred the line lay across her bust) |
| 18.6 → ch1 | I7 | MR. SOBERSKEPTIC at his podium, arms crossed; the split-flap nameplate riffles in; score 0; super THE SKEPTIC · says it can't be done | `intro.ts`, `intro-hud.ts` | `SHARED.cast.skeptic/skepticShort/skepticSub` | `SKEP_AT`, `I7_CAM` |
| ch1 start → "(Do" (23.06) | C1 | low wide on the hostess at her mark singing with the stick mic, in a singer's look (washes down, follow spot up, the curtain dimmed behind her); the logo above lights word by word with her words | `ch1.ts` | (logo: `SHARED.show`) | `C1_CAM`, `C1_LIGHTS`, `C1_HAZE`, `C1_CURTAIN`, `C1_EXPOSURE` |
| "(Do" → 2nd "Could" (23.74) | C2 | the three backing singers punch the air behind the frosted scrim (staggered, hands on hips); the read-along on the scrim's dark base | `ch1.ts` | — | `C2_CAM`, `C2_AIM` |
| → "(Ding" (25.74) | C3 | the crane wide from among the audience: the whole set, bulbs chasing; the logo lights again with the second line | `ch1.ts` | — | `C3_CAM` |
| "(Ding" → "If" (26.51) | C4 | close on the tote board's DING lamp and bell: two gold flashes, the striker on the bell's left snapping onto its lip on each "ding" | `ch1.ts` | — | `C4_CAM`; the bell, striker and lamp cage: `BELL`, `STRIKER`, `LAMP_CAGE` (qz-board.ts) |
| "If" → "Could it?" (29.46) | C5 | square on the tote board: COULD IT?, then PHYSICS ALLOWS IT? (✓ on "physics") and SMART ENOUGH? (✓ on "smart"). 16:9 crops the WOULD IT? panel out below so the read-along sits on the blank third row; 9:16 shows the whole board with the read-along high in the dark | `ch1.ts`, chorus kit | `CHORUS_WORDS.head/physics/smart` | `C5_CAM`, `LYRIC_PLACE` |
| "Could it?" → "Would" (30.14) | C6 | from behind the audience's heads: the YES sign flares white-hot on "(Yes!)", hands go up | `ch1.ts` | — | `C6_CAM` |
| "Would" → "why" (31.21) | C7 | the WOULD IT? panel slams over on its axle to NOT TONIGHT'S QUESTION · see songs 6–7 | `ch1.ts`, chorus kit | `CHORUS_WORDS.would/notTonight/see` | `C7_CAM` |
| "why" → end | C8 | close on the hostess: the wink | `ch1.ts` | — | `C8_CAM`, `C8_EXPOSURE` |

### Recipes
- **Change a sign, the rule card, a super, the test card or the tote rows:** edit the strings in copy.ts (`STUDIO_WORDS`, `CHORUS_WORDS`, `INTRO`, `SHARED`). They are drawn at setup, so reload the page before re-rendering. Every one of them is laid out with `kit/fit.ts`; the tote board holds 14 characters on the headline and 18 on a body row (`TOTE` in `heroes/qz-board.ts`).
- **Move a light-up hit to another word:** change `BANK_WORDS` (bank → a key of `intro-time.ts`) at the top of `intro.ts`.
- **Retime the YES bang, the curtain or the plinth:** `YES_FLARE`, `CURTAIN_DUR`, `PLINTH_UP` / `PLINTH_DOWN`. The hits themselves follow the words "YES", "hostess" and "scary".
- **Move the read-along in a shot:** `LYRIC_PLACE` at the top of `intro.ts` / `ch1.ts` (per shot, `l` 16:9 and `p` 9:16; the fraction of the frame height for the last row's baseline; ch1 also takes `lx` / `lw`, the 16:9 band's x and width, as C8's close sets the chant on the curtain left of her and, in 9:16, over her head; intro takes `lx` / `lw` and `px` / `pw`, the band's x and width per aspect, as I6 sets the line right of her). Keep it over a dark band (deck, riser, audience heads) and off the singers.
- **Move a camera:** each shot's `*_CAM` constant. `l` is 16:9 and `p` is 9:16; `a` → `b` is the move, `tgt` is the aim, `fov` is the vertical field of view.
- **The DING (all three choruses):** the flash's strength is `LAMP_CAGE.flash` (the amber glass) and `LAMP_CAGE.bulb` (the bulb inside); the striker's rest gap and swing are `STRIKER` (re-check the contact with `tools/mvqa/collide.mts` if you move the bell or the striker); the bell's shape is `bellProfile()` with `BELL` (all in `heroes/qz-board.ts`).
- **Chorus choreography (all three choruses):** `heroes/qz-chorus.ts` `chorusState` sets logo word pops, the DING flash, the YES flare, the WOULD IT? flip and the singers' punch. `chorusProgram` sets the tote rows and their ✓ lamps. ch2 and the final chorus pick up the change automatically.
- **Move a set piece:** `STUDIO.slots` in `heroes/qz-studio.ts`. It's shared by every section, so tell the director first.
- **Dim the tinsel curtain behind a singer:** `studio.update({ curtainLevel })` (1 = the full show; C1 uses `C1_CURTAIN`).
- **The studio's look:** lamp powers are in `LAMPS` (`heroes/qz-studio.ts`), the grade in `gradeStudio`, bulb brightness and wear in the `Bulbs` shader (`heroes/qz-rig.ts`), and flap wear in `wearFlaps` (`heroes/qz-board.ts`).

### Re-render (both aspects)
```bash
npx tsx render/frames.ts --video quiz-3d --at 1.0,2.5,5.0,6.5,9.0,12.3,14.5,16.0,17.5,20.0,21.6,23.3,24.5,26.0,27.5,28.6,29.9,30.6,31.5 --out /tmp/qz-a --sheet
```
```bash
npx tsx render/frames.ts --video quiz-3d --at 1.0,2.5,5.0,9.0,12.3,16.0,17.5,20.0,21.6,23.3,24.5,26.0,27.5,29.9,30.6,31.5 --w 1080 --h 1920 --out /tmp/qz-a-p --sheet
```
```bash
npx tsx render/qa-fit.ts --video quiz-3d --from 0 --to 32
```

## B · V1 (builder B)

Files: `sections/v1.ts` (the 14 shots, cameras, lights, puppets' performance, HUD, lyric placement; every tweakable at the top), `v1-time.ts` (every word time, found by lyric text, with fallbacks), `v1-exhibit.ts` (the phone, hub, speaker and its power light, the researchers' phone on its tripod; `ledSignal`), `v1-led.ts` (the LED macro set, built 20× below the deck), `v1-scope.ts` (the oscilloscope: CRT canvas, graticule, readout), `v1-hud.ts` (supers), `v1-props.ts` (materials), `v1-dev.ts` (puppet look-dev, not in the film). Shared heroes: `heroes/qz-puppets.ts` (+ `-parts`, `-sculpt`, `-mesh`, `-mat`, `-worker`) and `heroes/qz-podium.ts`. Words: copy.ts `V1`, `PUPPETS`, `PODIUM`.

### Shot table (v1, 32.08–54.98; shots are chosen by the frame's time)
| time | shot | on screen | file | copy | constants |
|---|---|---|---|---|---|
| 32.08 | S1 "Question one!" | the hostess takes card 1 from her lectern (`take`), holds it up on "one" (`cardUp`, its face out); the camera tilts up with the card from "Question" to `S1_TILT_END` after "one"; QUESTION 1 lands on the tote board; the WOULD IT? panel stays face down; the plinth rises | `v1.ts` | `V1.question`, `PUPPETS.card` | `S1_CAM`, `S1_PUSH`, `S1_TILT`, `S1_TILT_END`, `PLINTH_RISE`, `LYRIC_PLACE.S1` (9:16: right of her and the lectern, under her raised arm, wide enough that the next line, which arrives 0.4 s before the cut to S2, sets in four readable rows clear of her card) |
| 33.40 | S2 "A phone is plugged into a speaker with a tiny…" | the exhibit under the jar; one slow push toward the light over the whole shot (the cut to the macro on "power" lands the "tiny") | `v1.ts`, `v1-exhibit.ts` | `V1.phone` | `S2_CAM`, `S2_PUSH`, `S2_AIM`, `EX`, `EX_SCALE`, `LYRIC_PLACE.S2` (16:9: on the dark platter between the props and the brass rim, y 0.75; at 0.9 the gold line sat on the gold rim) |
| 35.94 | S3 "…power light" | the 3 mm LED macro (lens, cup, chip, wire) set in the speaker's front panel: bead-blasted black plastic, the grille's perforations below-left, POWER silk-screened left of the bezel (16:9 frames it; 9:16 shows the grille), the chip's faint green on the panel round the bezel | `v1-led.ts` | `V1.ledLegend` | `S3_CAM`, `S3_APERTURE`, `MACRO_SCALE`, `PANEL` (v1-led: grain, holes, grille field, legend size/gap/ink, spill) |
| 37.50 | S4 "Film that light and nothing else:" | camera 2 rolls in, its turret turns on "light" inside a steady frame (our camera rides its roll, not its turret); over its shoulder its viewfinder shows only the light; focus racks to the light on "nothing else"; a slow push from "light" to the cut | `v1.ts` | `V1.viewfinder` | `CAM2_FROM`, `CAM2_TO`, `S4_OVER`, `S4_PUSH`, `S4_SETTLED`, `LYRIC_PLACE.S4` (9:16: four rows left of centre, over the plinth's drum and then camera 2's dark body; at 0.9 they lay on THE FLOOR sign's lit letters) |
| 39.76 | S5a "can you steal the phone's secret…" | the phone's lock screen (padlock, SECRET CODE ••••••••) | `v1-exhibit.ts` | `V1.phone` | `S5A_DIST`, `S5A_FOV` |
| 41.50 | S5b "…code tonight?" | the hostess presents the question to the skeptic (looks at him on "tonight") | `v1.ts` | | `S5B_CAM` |
| 42.96 | S6 SKEPTIC "Pfft! Obviously not! …" | the scoff and raised brow on "Pfft", chin up on "Obviously not!", NO lamp on "not", points at the light on "little light", waves it off on "spill" | `v1.ts` (`skepticPose`) | `PODIUM.answer` | `S6_CAM` |
| 46.36 | S7 "Buzz!" | the verdict flash (red ✕, kick), buzzer lamp; he flinches | `v1.ts`, `qz-podium.ts` | | `S7_CAM`, `VERDICT` |
| 46.97 | S8 "It flickers with the secret," | the oscilloscope fills the frame: CH 1 dips with the phone's work; the super says what it means | `v1-scope.ts` | `V1.scope`, `V1.flicker` | `S8_DIST` (the push: log-distance min-jerk from rest at the cut, r3; 25.5 / 43.9 px a frame peak, starts 1.2 / 1.5, was 7 / 12), `SCOPE` |
| 48.54 | S9a "and some humans…" | the researchers' phone pops up on its tripod, filming the light | `v1-exhibit.ts` | — | `S9A_CAM`, `EX.rig` |
| 49.70 | S9b "…read it with a phone!" | CH 2 shows the bits read; the readout spells SECRET CODE: 3F 9A …; REAL RESEARCHERS DID THIS · 2023 from the shot's start to the cut (16:9 in the screen's empty lower grid over the readout, 9:16 on the scope's front under it) | `v1-scope.ts`, `v1-hud.ts` (`superCard`) | `V1.decode`, `V1.researchers` | `S9B_DIST`, `RESEARCHERS_CHIP` |
| 50.86 | S10 SKEPTIC "I thought this show stuck to the facts!" | the protest finger, leaning in | `v1.ts` | | `S10_CAM` |
| 52.68 | S11 "That's the fact!" | the hostess's delighted reveal (smile, brow, lean, `present`) | `v1.ts` (`hostessPose`) | | `S11_CAM` |
| 53.78 | S12 "It's already known!" | low on the apron: plaque 1 slams in on "known" (builder E's FloorRow), she winks; SO A SUPERINTELLIGENCE COULD DO IT TOO | `v1.ts` | `V1.ai`, `SHARED.plaques` | `S12_OFF`, `S12_FOV` |

### THE PUPPETS (`heroes/qz-puppets.ts`; the full API is its header)
- `new Puppet('hostess' | 'skeptic', { env })`, `await p.ready` (sculpts mesh once per page in Web Workers, ~3–7 s), `p.speak(lines)`: the words drive the puppet's singing, `heroes/qz-perform.ts` (polish pass 2026-10-23):
  - **LIPSYNC** (the mouth): a continuous opening per vowel family (A, E, O, the F/V tuck, the shut M/B/P), sized by each syllable's length and word (little words smaller, held notes full then easing), leading its sound by `lead`, opening over `attack` through the IN-BETWEEN replacement mouths (`MOUTH_TWEENS` in `qz-puppets-sculpt.ts`: A1, A2, E1, O1, smile1), dipping on consonants, closing at phrase ends. Swaps happen on whole frames (crisp stop motion).
  - **ACTING** (head and body): a posture per phrase (tilt, turn, lift, eased in before it and home after), a small dip of the head on stressed words (at most one per `stroke.gap` s; a rise from rest over `stroke.anticDur`, a pause at its top, the dip over `stroke.down` landing `stroke.lead` before the word, back over `stroke.up`, every leg minimum-jerk: round 3, mv-talk, the r2 antic started at full speed and the 0.15 s dip twitched the head, 17 -> ~10 mrad a frame), a breath before each phrase, blinks on some phrase starts and ends (idle blinks keep clear), the chest following the head `body.lag` late. `perform: 0..1` in the pose scales it.
- Every sub-frame: `p.update(t, { pos, yaw, frameT: sub.frameT, look | lookKeys, lookAmt, lean, sway, twist, nod, tilt, arms: 'present' | { mix } | (u) => armsAt(u, [[tWord, pose], …]), ik: { R, wR }, hands, smile, wink, brow, browL, browR, blink, eyesOpen, mouth, talk, perform, card, cardText, cardFace, mic, breathe, visible })`.
  - `arms` as a timeline `(u) => armsAt(u, keys)` gets overlapping action: the hand follows the arm `ARM_LAG.wrist` s late (every section uses it).
  - `lookKeys: [[t, point], …]` for a look that changes inside a shot: the eyes lead (`LOOK_EASE.eyes`), the head follows eased (`LOOK_EASE.head`). Never switch `look` mid-shot (the head snaps).
- Arm poses: rest, present, cardUp, mic, point, crossArms, scoff, protest, slam, shrug, podium, take, wave. A held-up card turns its face to the audience by itself (`cardFace` overrides).
- Queries: `anchor('head' | 'eyes' | 'mouth' | 'chest' | 'top' | 'handL' | 'handR' | 'card' | 'mic' | 'feet')`, `grip(side)`, `wristForPalm(side, p, n)`, `spheres()`, `cardBox()`.
- Never pass `cin.camera` as `look` (it holds the previous frame at sub-frame start): pass the shot's computed camera position.

### THE PODIUM, LECTERN AND VERDICTS (`heroes/qz-podium.ts`)
- `await Podium.create(cin, { name })`, `place({ pos, yaw })`, `update(t, { score, renameAt: { text, t }, answer, buzz, press, lights, flapGlow })`, `anchor(name)`, `buzzerTop()`, `topBox()`.
- `await Lectern.create(cin)`, `place`, `update(t, { taken, lift })`, `anchor`, `cardFrame()`, `topBox()`.
- Verdict: `verdict(t, tHit, 'buzz' | 'ding')` (add `kick` to the camera, pass `roll`), `applyVerdictGrade(cin, v)`, `drawVerdict(cin, t, tHit, kind)` in hud, `buzzLamp(t, tHit)`.

### Recipes
- **Move a hit:** every hit is a word time in `v1-time.ts` (`v1Times`); change the shot's offset constant in `v1.ts` (e.g. `CUT`, the `shots()` list, `PUSH_TINY`), never a bare second.
- **Change a word:** copy.ts `V1` (tags, macro labels, scope plate, supers, the decoded bytes `V1.decode.bytes` also drive the scope's bits), `PUPPETS.card`, `PODIUM`.
- **Reframe a shot:** its `S*_CAM` constant (l = 16:9, p = 9:16).
- **The puppets' acting:** `hostessPose` / `skepticPose` in `v1.ts` (arm keys on words, brow, lean, nod, wink; keyed looks `hLook` / `sLook`). The singing itself (mouth, head, breath, blinks) is the puppet's own: retune it in `heroes/qz-perform.ts` (`LIPSYNC`, `ACTING`); check a line's per-frame mouths in node with `npx tsx out/mv09/bin/lips.mts "<line text>" [voice]` (a scratch script; it prints the mouth and head per frame).
- **A mouth shape:** the key mouths are `KEY_MOUTHS` in `heroes/qz-puppets-sculpt.ts` (jaw, open, width, smile, pucker, teeth, tuck); the in-betweens follow from `MOUTH_TWEENS`. Look-dev: `--q "&qzdev=hostess&qzsheet=1" --at 40.3,40.4,40.5,40.6,40.7` (A, E, O, F, smile close).
- **Camera kicks:** only on hits (the verdicts' `VERDICT.buzzSpring` in `heroes/qz-podium.ts`, the plaque slams); there is no constant handheld drift anywhere (the user's camera rule).
- **A lyric clashes with something in a shot:** move that shot's band in `LYRIC_PLACE` (x, y, width; l = 16:9, p = 9:16). `v1.ts`'s bands also hold the next line's first 0.4 s when it arrives before the cut (S1 in 9:16): check that moment too, at full size.
- **A shot's super:** `superCard(...)` calls in `hud()` (text from copy.ts `V1`, y position, fade-in word).
- **Puppet look:** sculpts in `heroes/qz-puppets-sculpt.ts` (one comment per primitive), colours per region `LOOK` in `qz-puppets-parts.ts`, surface media in `qz-puppets-mat.ts`. Look-dev sheet: `npx tsx render/frames.ts --video quiz-3d --at 40,40.1,…,41.1 --q "&qzdev=hostess&qzsheet=1&qzlook=0,1.6,9" --sheet`.

### Re-render
```bash
npx tsx render/frames.ts --video quiz-3d --at 32.5,34.0,36.7,38.5,40.5,41.8,43.5,46.5,47.5,49.4,50.7,51.6,53.3,54.6 --out /tmp/v1 --sheet
npx tsx render/frames.ts --video quiz-3d --w 1080 --h 1920 --at 32.5,34.0,36.7,38.5,40.5,41.8,43.5,46.5,47.5,49.4,50.7,51.6,53.3,54.6 --out /tmp/v1p --sheet
npx tsx render/qa-fit.ts --video quiz-3d --from 31.5 --to 55          # and with --w 1080 --h 1920
# contact QA: run in 6 s windows (long runs hang); the report merges every hit of a part into one min–max range
npx tsx render/qa-contact.ts --video quiz-3d --from 32 --to 38
npx tsx render/qa-contact.ts --video quiz-3d --from 38 --to 44
npx tsx render/qa-contact.ts --video quiz-3d --from 44 --to 50
npx tsx render/qa-contact.ts --video quiz-3d --from 50 --to 55
```
Contact rules in v1: her card pinch (L.thumb, L.index, 4 mm) and fingertips on the lectern's card stack (3 mm) are allowed; his left palm is pinned to the podium top in the world (`PALM_ON_PODIUM`, the `ik` override) whenever a pose rests it there (`L_ON_PODIUM`), so leaning never pushes it through.

### Known issues
- Camera 2's hood (builder A, `qz-house.ts`) is a solid box over its viewfinder; v1 hangs its own viewfinder face on the hood's back (WORKAROUND in `v1.ts` setup).

## C · V2 + V3 (builder C)

Files (all in `sections/`): `v2.ts` (question two: the gutted computer) + `v2-time.ts` (word times; also exports the shared `findLine` / `wordT` / `wordEnd`), `v2-computer.ts` (the computer exhibit: case, board, chips, parts on springs, the REMOVED bin and its brass tags, the slamming panel, the SEALED band, and its X-ray density materials), `v2-radio.ts` (the radio rings and the phone on its stand), `v2-xray.ts` (the X-ray film around the case: the light box it hangs on, the film's clear edge and edge print, label, lead marker, ruler, DO NOT OPEN, grease-pencil ring/arrow/label), `v2-hud.ts` (the show's caption card, chips and v2's part cards `partCard()`, both sections), `v2-props.ts` (brass/chrome/lacquer materials, the studio-ish env, fitted printed `plate()`s, both sections). `v3.ts` (question three: the smallest factory) + `v3-time.ts`, `v3-blueprint.ts` (HIS GUESS: the pull-down blueprint chart and its self-drawing sheet), `v3-lawn.ts` (behind the back door: sky, lawn, sun, the daylight shafts and floor patch pouring in through the door, exhibit 3's blade under the brass magnifier), `v3-plate.ts` (PLATE 9: the open textbook on the grass, CMYK halftone shader, the dividing algae cell). Words: `copy.ts` C block (`V2`, `V3`). Heroes used: A's `qz-studio.ts` (set, board, plinth, door, outside, lights, signs, audience), B's `qz-puppets.ts` + `qz-podium.ts` (hostess, skeptic, podium, lectern, verdict flash), E's `qz-plaques.ts` (FloorRow: plaque 2 lands on v2 "Humans", plaque 3 on v3 "Ooooh!"). Every hit is keyed to a sung word through `v2-time.ts` / `v3-time.ts` (their `FB_*` seconds are only fallbacks). Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots.

### V2 shot table (54.9 → 75.1)
| time (word) | shot | what's on screen | file | copy | constants |
|---|---|---|---|---|---|
| start → "Rip" −0.12 | A | the hostess takes card 2 at her lectern, QUESTION 2 lands on the tote board behind her; cut on "two" to the plinth rising out of its trap with the computer under the bell jar, the bin and the phone stand beside it | `v2.ts` | `V2.question` | `CARD_LIFT`, `A_CUT`, `RISE_LEAD`, `RISE_END`, `CAM.A0/A1` |
| "Rip" → "Can" −0.12 | B | the jar flies off; on wifi / mics / speakers / every / drive a part springs out (a coil spring pops out of its socket and boings), arcs into the chrome wire bin REMOVED; its brass tag falls from the flies on a brass S-hook through its punched hole and catches on the bin's front tag rail (one hop, a small swing): WI-FI, MICROPHONES (can be run backwards as speakers), SPEAKERS, DRIVES (can be spun to make noise); the two parts whose removal needs a reason (mics, drives) get a big caption card (title + why) with a gold leader to the part in flight, from its word to the next | `v2.ts`, `v2-computer.ts`, `v2-hud.ts` (`partCard`) | `V2.bin`, `V2.parts`, `V2.exhibit` | `DOME_LEAD`, `TURN_B`, `FLIGHT` (computer), `REST` (computer: where each part rests), `TAG_HANG` (computer), `PLATE_HOLE` (v2-props), `BIN`, `LAYOUT.bin`, `PART_CARD` (l/p: place, width, size), `CAM.B0/B1` |
| "Can" → "Not" −0.1 | C | inside the case: the mind lights Cherenkov blue (socket, chips, pulses along the traces); a HELLO? flies to each empty socket and bonks; callout THE AI'S MIND | `v2.ts` (`helloPath`) | `V2.hello`, `V2.mind` | `MIND_LEAD`, `CAM.C0/C1` |
| "Not" → "It's" −0.08 | D1 | the skeptic at his podium, arms crossed, scoffs; his NO lamp; 16:9: "Not a peep! It's sealed up tight!" in two rows bottom right, right of the NO sign (the hostess's last line rises above it there) | `v2.ts` | — | `CAM.D1`, `D1_LYRIC_L` (16:9 place / x / width; at `low` the line lay across his chest and the desk's edge) |
| "It's" → "Ding" −0.1 | D2 | the side panel slams on (lands on "sealed", camera kick), the SEALED band wraps round from "up", the jar drops back on "tight" | `v2.ts`, `v2-computer.ts` | `V2.sealed` | `SLAM_DUR`, `BAND_DUR`, `DOME_DROP`, `CAM.D2` |
| "Ding" → "Work" −0.1 | E | THE VERDICT (sweep 8: a ✓ on the hostess read as if the skeptic had got it right): a two-shot of the sealed box and the skeptic. First "ding": the box answers his "Not a peep!": its power light comes on green, a YES lamp (the twin of his NO lamp) springs up inside the jar, gold ✓ on the box. Second "ding": red ✕ on his podium, his NO lamp still lit, he flinches. Both marks stay to the cut | `v2.ts`, `v2-verdict.ts`, `heroes/qz-podium.ts` (`drawVerdict` `hold`, `scale`) | `V2.yesLamp`, `PODIUM.answer` | `CAM.E`, `E_PUSH`, `VERDICT_MARKS` (each mark's offset from its subject and size), `YES_LAMP` (v2-verdict: place on the turntable, size, spring, glow, the power light) |
| "Work" → "radio" +0.28 | F1 | MEDIUM SWITCH: X-ray film of the sealed box on a lit light box (the opal panel and its tube bands round the film, the steel bezel, two spring clips on the top rail; the film's clear base with SAFETY FILM printed along it and code notches at the top right; metal bright, boards faint, hidden PSU parts), label SEALED, C., lead L, DO NOT OPEN; memory chips flash on the half beats; wax ring MEMORY CHIPS ("memory"/"chips"); on "hum" the rings leave the case, RADIO WAVES!; from "right" the caption | `v2.ts`, `v2-xray.ts`, `v2-computer.ts` (`setXray`) | `V2.film`, `V2.wax`, `V2.caption` | `XRAY_FIRE`, `F2_LAG`, `XRAY_GRADE`, `XRAY`, `XRAY_DENSITY`, `XRAY_FACE` (computer), `LIGHTBOX`, `FILM_EDGE` (v2-xray), `V2.film.edge`, `CAM.F1` |
| → plaque 2 −0.3 | F2 | close on the phone on its stand: the rings sweep over it, SIGNAL FOUND, HELLO types in on "radio song"; chip ONLY PHONES NEARBY CAN PICK IT UP; focus racks case → phone | `v2.ts`, `v2-radio.ts` | `V2.phoneHead`, `V2.phoneMsg`, `V2.nearby` | `G_LEAD`, `LAYOUT.phone/phoneYaw`, `CAM.F2` |
| → "Ooooh" −0.1 | G | from above the apron: plaque 2 falls past the lens and slams into its slot on "Humans" (E's FloorRow); the choir's line reads over the dark deck (no captions over it) | `v2.ts` | — | `G_LEAD`, `CAM.G` (aimed at plaque 2's real seat in setup) |
| "Ooooh" → +`H_CUT` | H1 | the OOOH! sign bangs on, close and legible; the audience's Ooooh! big in gold beside it; then REAL RESEARCHERS DID THIS · 2015 (after the choir's line) on the dark rail (portrait: at the top) | `v2.ts` | `V2.researchers` | `H_CUT`, `CAPTION_Y_H1`, `CAM.H1` |
| → end | H | from the back of the house over the audience's heads: the whole show, the OOOH! sign lit, the audience leaning in; SO A SUPERINTELLIGENCE COULD DO IT TOO over the dark heads | `v2.ts` | `V2.ai` | `CAPTION_Y_H`, `CAM.H` |

### V3 shot table (85.9 → 106.2)
| time (word) | shot | what's on screen | file | copy | constants |
|---|---|---|---|---|---|
| start → "What's" −0.1 | A | the hostess takes card 3; QUESTION 3 lands on the board (r3 cam: held still; its 10 % creep in 0.4 s was cut at its fastest) | `v3.ts` | `V3.question` | `CAM.A`, `A_CREEP` |
| → "sunlight" −0.5 | B1 | the hostess reads the question from her card (shot from her left: the curtain behind her, not the board) | `v3.ts` | — | `CAM.B1`, `LYRIC_PLACE.B1` (place / x / width per aspect; off her dress: 16:9 four rows right of her over the curtain's dark foot, the floor strip and the lectern's black top, short of the right-hand pillar; 9:16 four rows on the lectern's flat front) |
| → "Self" −0.1 | B2 | the tote board: SUNLIGHT, AIR, SOIL land in rows 1–3 on their words, each with its ✓ lamp; the board fills the left, the line sits beside it on the right (landscape) / below it (portrait), never across WOULD IT? | `v3.ts` (board program in setup) | `V3.inputs` | `CAM.B2` |
| → "fantasy" −0.27 | C1 | the skeptic scoffs at his podium; his NO lamp; 16:9: his line in four rows on the dark wall and green wainscot right of the pillar (the hostess's fading question rises above it there) | `v3.ts` | — | `CAM.C1`, `LYRIC_PLACE.C1` (16:9 place / x / width; at `low` the line lay across his jacket and the desk) |
| → "Look" −0.08 | C2 | MEDIUM SWITCH: the blueprint chart unrolls (on "fantasy"); the factory draws itself, labels, BUILDS A COPY OF ITSELF → dashed COPY ("wide"); 10 m dimension + AT LEAST ("Ten meters"); BUILD TIME months crossed off ("and years of"), YEARS? ("years"); title block HIS GUESS · SIZE: 10 m · TIME: YEARS? · NOT TO SCALE, NEVER BUILT stamped on "toil". Portrait pans the sheet from the factory to the calendar | `v3.ts` (`chartState`), `v3-blueprint.ts` | `V3.blueprint`, `V3.ten`, `V3.years`, `V3.months` | `CHART_AT`, `UNROLL_LEAD`, `UNROLL`, `LINES_DUR`, `CAM.C2`, `BP` |
| → "blade" −0.15 | D1 | "Look outside!": from the side of the house: the chart rolls up, the curtain parts, the back door rolls up: blue sky, a sunlit lawn and trees, warm shafts of daylight pouring through the door onto the deck; the tungsten banks and bulbs dim (`SUN_STUDIO`); the line inked dark over the sunlit haze (`VOICES_ON_PAPER`) | `v3.ts`, `v3-lawn.ts` | — | `ROLLUP`, `DOOR_LEAD`, `DOOR_DUR`, `TURN_LEAD`, `TURN`, `SUN_STUDIO`, `SUN_DIR` + `SHAFT` (lawn), `CAM.D1` |
| → "algae" −0.05 | D2 | on the lawn: EXHIBIT 3, one blade under a brass magnifier (its cells packed with chloroplasts in the lens); one slow push into the lens, at rest just before the cut; caption A SOLAR-POWERED FACTORY THAT BUILDS COPIES OF ITSELF | `v3.ts`, `v3-lawn.ts` | `V3.lawnSign`, `V3.grassTag` | `LAWN` (lawn), `DIVE_END` (the push ends this long before "algae"), `CAM.D2a/D2b` |
| → plaque 3 −0.3 | E | MEDIUM SWITCH: PLATE 9, the open textbook on the grass, CMYK halftone: one algae cell; labels SOLAR PANELS / ASSEMBLY LINES / BLUEPRINT ("cell" → "see"); scale bar A FEW MICRONS WIDE ("small"); the cell pinches into two on "copy" (fig. a, fig. b) | `v3.ts`, `v3-plate.ts` | `V3.plate`, `V3.cellParts`, `V3.size` | `E_PULL_END` (the pull back from the cell to the page ends this long after "see"), `DIVIDE_DUR`, `PLATE_AT`, `CELL_X` (plate), `uCell` (halftone screen), `CAM.E0/E1` |
| → "Ooooh" +`F2_CUT` | F | from above the apron: plaque 3 falls past the lens and slams on "Ooooh!" (E's FloorRow); the daylight calmed behind it (shafts, floor patch and sun key turned down) | `v3.ts` | — | `F_LEAD`, `F2_CUT`, `CAM.F` (aimed at plaque 3's real seat in setup) |
| → end | F2 | the gasp: the whole studio from the house in daylight, blue sky and lawn through the open door (only through it: the stage house's side walls close the wings while the door is open, `WINGS` in qz-studio.ts), the OOOH! sign lit; NATURE ALREADY BUILT ONE, SO A SUPERINTELLIGENCE COULD TOO over the dark heads | `v3.ts` | `V3.ai` | `F2_CUT`, `CAM.F2`, `WINGS` |

Lyrics: no lyric sits across another text (the WOULD IT? panel, captions, nameplates); captions come after the line they explain. Both sections spread `VOICES` (hostess gold serif, skeptic cream sans, choir display caps); placement per shot in each `lyrics()` (high over the bin and the apron shots, low elsewhere). On the textbook plate v3 uses `VOICES_ON_PAPER` over the left-hand page's empty lower half (landscape) and `VOICES` on the grass under the page (portrait). The audience's "Ooooh!" echo is scaled up (`backing` scale 2) in v2 H and v3 F.

### The quiz's logic (every verdict must be right)
He says it can't be done; it can. The mark always lands on who is right or wrong, never on the hostess for his answer: Q1 "Buzz!": red ✕ on him; Q2 "Ding ding!": gold ✓ and YES lamp on the sealed box, red ✕ on him (shot E, v2); Q3: no bell in the song; the door opens on the lawn and plaque 3 lands; bonus: ✕ ✕ on "The soil!" / "The sunlight!", ✓ on her "It's the air!". The bell always means the right answer: YES.

### Facts on screen (brief › Facts)
- Q2's removed parts and why mics and drives count are the book's; GSMem (memory radio to NEARBY phones) is 2015 (note 7). The rings fade out within ~2 m (`RadioRings` `reach`).
- The skeptic's factory: 10 m, smelts iron and copper, makes circuits, burns wood, never built (book). "Years" is his lyric bluster: shown only as YEARS? on HIS GUESS (the book says about a week).
- Algae cells: a few microns across, solar-powered, ribosomes, some copy themselves in hours (book).

### Recipes
- **Change a word**: `copy.ts` C block. Plates, tags, the bin sign, the lawn sign and the band are drawn at setup (reload); the blueprint, the plate page, the phone screen and the X-ray film redraw every frame.
- **Move a hit**: the named constant in the tables above; hits key to `T.<word>` from the time modules.
- **Part ejections**: which word ejects which part is the `eject` map in `v2.ts` setup; flight time/arc in `FLIGHT` (`v2-computer.ts`); where each part lies in the bin is `REST` (x, z, pose; `buildParts()` seats it on the floor wires from its own geometry).
- **The X-ray look**: density per material class `XRAY_DENSITY` and the face-on share `XRAY_FACE` (`buildXray()` in `v2-computer.ts`); the film base colour `XRAY.bg`, ink `XRAY.ink`; scatter and grain in `XRAY_GRADE` (`v2.ts`); the film furniture in `v2-xray.ts`: the light box (`LIGHTBOX`: the film's inset, the bezel, the panel's light into the glow pass, its tubes, the clips) and the film's edge (`FILM_EDGE`: the clear base, the soft collimation edge, the edge print's spacing, the notches).
- **The blueprint**: the drawing's geometry is `factory()` in `v3-blueprint.ts` (canvas px on a 2400×1600 sheet); timing in `chartState()` (`v3.ts`).
- **The plate**: the cell is drawn by `drawCell()` (`v3-plate.ts`); halftone screen size `uCell` (canvas px per dot), ink colours and misregistration in the page shader `FS`.
- **Re-render** (landscape; add `--w 1080 --h 1920` for 9:16):
  `npx tsx render/frames.ts --video quiz-3d --at 55.4,58.3,60.0,61.0,63.4,64.6,65.75,68.4,69.45,69.9,71.4,73.8 --out /tmp/qz-c-v2 --sheet`
  `npx tsx render/frames.ts --video quiz-3d --at 86.3,88.3,91.7,92.6,94.6,96.2,97.8,98.4,99.2,101.5,103.8,105.3 --out /tmp/qz-c-v3 --sheet`
- **Text QA**: `npx tsx render/qa-fit.ts --video quiz-3d --from 54.5 --to 75` and `--from 85.5 --to 106.5` (both aspects).

## D · BONUS + BR1 + BR2 (builder D)

Files (br2 adds `br2-tower.ts`, the endless shaft dressing): `sections/bonus.ts` (+ `bonus-time.ts` word times and the shared word helpers, `bonus-tree.ts` the oak, `bonus-co2.ts` the CO₂ kit models and the carbon rings, `bonus-scale.ts` the big dial scale, `bonus-lights.ts` the amber sirens, `bonus-tags.ts` the exhibit tags, `bonus-kit.ts` materials and the printed `Card`), `sections/br1.ts` (+ `br1-time.ts`, `br1-paper.ts` the 2008 front page and its photo world, `br1-world.ts` the panel desk, faceless panellists, 2008 computer, lab bench and the haze cone, `br1-protein.ts` the protein string / AlphaFold ribbon, `br1-stage.ts` the dark studio with one spot), `sections/br2.ts` (+ `br2-time.ts`, `br2-medal.ts` the laurel medal, `br2-cards.ts` the PREDICTED / HAPPENED cards and the exhibit rods). Words: copy.ts `BONUS`, `BR1`, `BR2` (+ `SHARED.plaques`). Built on A's `qz-studio.ts`, B's `qz-puppets.ts` / `qz-podium.ts`, E's `qz-plaques.ts`.

### Shot table
Every hit is keyed to a sung word by its text (`bonus-time.ts`, `br1-time.ts`, `br2-time.ts`, with take-1 fallbacks); the two buzzers and the ding are the first kick onset after the skeptic's word (`kickAfter`).

| time | shot | on screen | file | copy group | constants |
|---|---|---|---|---|---|
| 106.24 → "A" −0.12 | bonus B1 | the hostess at her lectern holds up her BONUS card; amber sirens spin on the tote board's cabinet top, between its DING lamps and the bell; BONUS ROUND lands on "round" | `bonus.ts`, `bonus-lights.ts` | `BONUS.head`, `BONUS.card` | `SIREN_X` (board-local x; they stand on `TOTE_TOP` from `heroes/qz-board.ts`, the cabinet top's height and mid-depth), `SIREN_SCALE` (0.8 fits the base on the 34 cm-deep top; sweep 7: they stood inside the DING lamps, past the front edge, 8 cm up), `SIREN` (bonus-lights; `rps` 0.8 and a soft `haze`/`light` keep the beams passing the lens under 3 flashes a second: photosensitivity, mv-flash) |
| → "so" −0.05 | B2 | macro on the acorn on the plinth (a slow push; tag A SEED · a few grams on "seed"); the bell jar flies; on "grows" a cut to the plinth as the acorn splits, the camera rising gently with the oak growing up through the set in time-lapse (r3 cam: one eased tilt that lands at rest on the cut to B3; it followed the surging crown and was cut at its fastest) | `bonus.ts`, `bonus-tree.ts` | `BONUS.seed` | `DOME_LEAD`, `GROW_END`, `THICK_TAIL`, `B2_MACRO_PUSH`, `B2_CUT`, `B2_RISE`, `B2_AIM`, `TREE` (bonus-tree) |
| → "The"¹ −0.1 | B3 | low from the house: the oak in the flies (held, a slow drift up); on "tons" a cut to the big scale as its needle slams to TONS; the tote board's three answer rows riffle face down | `bonus.ts`, `bonus-scale.ts` | `BONUS.dial` | `B3_CUT`, `SCALE_AT`, `SCALE_YAW`, `needleAt()` |
| → buzz² +0.12 | B4 | the skeptic at his podium: "The soil!" and "The sunlight!", each met by B's verdict flash ✕ (buzzer lamp, NO lamp); SOIL / SUNLIGHT land on the board on his words | `bonus.ts` | `BONUS.answers` | `SKEPTIC_AT()`, his `armsAt` keys |
| → "air"² −0.15 | B5 | the hostess at her lectern, framed from her right-front, the board above her: THE AIR! lands on "air", the ✓ (beside her, `B5_TICK`) and the DING; the wrong rows riffle to SOIL: MOSTLY ROCK and LIGHT ISN'T STUFF | `bonus.ts` | `BONUS.answers` | `B5_CAM`, `B5_TICK`, board program in `setup()` |
| → "a"² +0.1 | B6 | under the crown looking upstage into the sun pouring through the parted curtain and open back door; CO₂ kit models drift in the beam into the leaves (CO₂ FROM THE AIR on "air"); the hero comes apart on "wood": O=O floats away upstage (THE OXYGEN GOES), the carbon sits in its leaf with a soft halo (THE CARBON STAYS), then runs down the branches | `bonus.ts`, `bonus-co2.ts`, `bonus-tree.ts` | `BONUS.co2/oxygen/carbon` | `SUN`, `DOOR_LEAD`, `MOL_N`, `HERO_HOLD`, `HERO_DOWN`, `ATOM` (bonus-co2) |
| → "on" +0.35 | B7 | looking down onto a slice of the trunk that has slid out on brass rails: the carbons (the hero among them) land and set into rings as small inlays, pith outward; the brass label A TREE IS ABOUT HALF WATER… | `bonus.ts`, `bonus-tree.ts`, `bonus-co2.ts` | `BONUS.note` | one slow move over the shot; `CUT`, `CUT_LAG`, `CUT_SLIDE`, `RINGS` (capped to the slice's radius) |
| → 121.61 | B8 | THE FLOOR in front, the oak in the sun behind; plaque 4 EVERY TREE slams in on "sun!" (E's row lands it by itself) | `bonus.ts` | `SHARED.plaques` | B8 camera in `camFor`, `B8_LYRIC_L` (16:9: the read-along in two rows on the right, off THE FLOOR sign) |
| 121.61 → "Back" +0.9 | br1 O | the set goes black; the spot bangs on (`SPOT_AT`) on the plinth: the hostess beside it sings, the bell jar flies off a newspaper on the turntable; the masthead prints on "Back" | `br1.ts`, `br1-stage.ts` | `BR1.paper.masthead` | `SPOT_AT`, `DOME_OUT`, `HOSTESS_AT`, `BRIDGE_SPOT` (br1-stage), `O_POOL` (sweep 10 r3: lights down as one spot, the lamp's cone wider for a pool on her, the marquee bulbs as embers, the grade warmer; `&qzdown=0` shows the old grey dim); `SPOT_HELD` (sweep 10 r4: the spot is on from the cut, no dark frames and no snap; `&qzspot=0` shows the old bang, `SPOT_AT` after the cut) |
| → "experts" −0.35 | M | down onto the masthead (The Morning Naysayer); the year box prints 2008 on "eight" | `br1.ts`, `br1-paper.ts` | `BR1.paper.folio/year` | `PRINT.top/year` |
| → "Predict" −0.3 | P | across the live halftone photo: the faceless panel at its desk (EXPERT nameplates, a beige computer) nods as it swears; caption THE PANEL, WHO ASKED NOT TO BE NAMED… (9:16 frames the whole photo and its caption) | `br1.ts`, `br1-paper.ts`, `br1-world.ts` | `BR1.paper.photoCaption`, `BR1.nameplate` | `PRINT.photo`, `P_PANEL` |
| → "Never" −0.25 | B | the explainer box: WHAT IS A PROTEIN? prints on "Predict" with the live photo of the bead string (a long chain of building blocks); the body and WHAT SHAPE WILL IT FOLD INTO? print on "shape"; on "folds" the string's foot winds into a coil at the callout's pointer, and lets go on "Never!" | `br1.ts`, `br1-paper.ts`, `br1-protein.ts` | `BR1.paper.box` | `PRINT.box/boxQ`, `COIL` (br1-protein.ts), `LYRIC_PLACE.B` (both aspects: the read-along on the box's tint right of the chain) |
| → "That's" −0.25 | H | up off the page (over `H_RISE`): PROTEIN FOLDING: "NEVER" slams in on "Never!" (flash, kick) | `br1.ts` | `BR1.paper.head` | `PRINT.head`, `H_RISE`, `LYRIC_PLACE.H` (9:16: the read-along in gold on the dark above the page, and `.sub` through S's subhead half; 16:9: on the blank paper under the headline) |
| → "Far" −0.3 | S | the subhead prints on "thousand" and counts to 1,000 over "thousand years" (held, a slow drift); a cut to the lab photo on "lab", printed on "lab" (a slow drift over the whole photo and its caption; 9:16 pushes in a little), its drum counter rolling 0000 → 0001 on "work" | `br1.ts`, `br1-world.ts` (`LabBench`) | `BR1.paper.sub/subFinal/labCaption` | `COUNT_LAG`, `S_CUT`, `S_LAB` (l/p: start and end over the page), `LAB_CLICK`, `PRINT.sub/lab`, `LYRIC_PLACE.H` (9:16 subhead half) / `.lab` (9:16 lab half: on the panel photo's empty floor) |
| → 137.87 | C | the computer box: FAR TOO HARD FOR ANY COMPUTER over "Far too hard"; the photo and its live caption (PROGRESS SO FAR: 0.0001%) on "computer"; the ticker on "however"; one eased pull back to the whole front page, at rest `C_PULL` s after "however" | `br1.ts` | `BR1.paper.computerHead/computerCaption/ticker` | `PRINT.comp/ticker`, `C_PULL` |
| 137.87 → "(A" −0.15 | br2 A | a cut onto the explainer box (held); on "AlphaFold!" the printed chain leaps off the page; `A_CUT` after the snap a cut to the Cherenkov-blue ribbons over the plinth (a slow push, `A_PUSH`); the ALPHAFOLD · 2018–2022 tag springs up on its rod | `br2.ts`, `br1-protein.ts`, `br2-cards.ts` | `BR2.alpha` | `SNAP_LAG`, `A_CUT`, `A_PUSH`, `FOLD_AT`, `GLOW_RAMP`, `BLUE_LIGHT`, `TAG_LAG`, `ROD`, `FOLD` (br1-protein) |
| → "Nobel" −0.15 | N | a slow orbit round the ribbon (`N_START` → `N_END`); the A NARROW AI badge springs up on "narrow" | `br2.ts` | `BR2.narrow` | `ROD`, `N_START`, `N_END` |
| → "If" −0.1 | M | from where N ends, one slow push to the laurel medal as it swings in on its ribbon on "Nobel"; close on its face as 2024 is engraved over "Twenty twenty-four" (a spark rides the cut) | `br2.ts`, `br2-medal.ts` | `BR2.medal` | `M_PUSH_END`, `MEDAL_PIVOT`, `MEDAL_LEN`, `MEDAL_LEAD`, `swingAt()` |
| → "Nature's" −0.12 | L | a cut on "If" to the two-shot of the cards (held; 9:16 pans slowly card to card): PREDICTED (2008) drops on "life", HAPPENED on "mind"; a cut before "and" to THE FLOOR (16:9 square on the whole row, `SQUARE_ON`; 9:16 a close on slot 5 from house right, the HAPPENED card hanging above it, the plinth's ALPHAFOLD beside it, `FLOOR_P`), plaque 5 slams in on "more" | `br2.ts`, `br2-cards.ts` | `BR2.predicted/happened` | `CARD_AT`, `L_CUT`, `L_CUT_P`, `SQUARE_ON`, `FLOOR_P`, `dropAt()`, `FLY_LINE` (br2-cards: the cards' cables and clamps) |
| → 151.49 | F | square on THE FLOOR (16:9 all five lit plaques under the header; 9:16 the row's middle, `SQUARE_P`, the read-along on the dark riser below it, the hostess in a warm follow spot at stage left), a slow push (`SQUARE_PUSH`); on "floor!" a cut to a view high in the endless shaft (chase rails, lantern rows, haze) looking up at THE CEILING: ONLY THE LAWS OF PHYSICS, rising slowly to the cut to the final (the floor, then the ceiling) | `br2.ts`, `br2-tower.ts` | `SHARED.plaques.floor/ceiling` | `SQUARE_ON` (16:9: far enough back that all five plates, the payoff A NARROW AI too, sit whole inside the frame through the push), `SQUARE_PUSH`, `SQUARE_P` (9:16: the same slow push on a held lens), `CAM2_AT` (the show's camera 2 rolled aside to house left for br2: in its slot it stood in the 16:9 floor view's lower right), `SHAFT_CUT`, `SHAFT_VIEW`, `SIGN_AIM_UP`, `SHAFT` (br2-tower) |

Read-along: every section spreads `VOICES` (hostess serif gold, skeptic sans cream), except br1's page shots, which use `VOICES_ON_PAPER` (dark ink over the newsprint, its own paper scrim). Placement is `low` (16:9) / 0.84–0.86 (9:16) everywhere, except br1 B and H in 16:9 (`LYRIC_PLACE.B.l`: three rows on the explainer box's tint; at `low` the row lay on the box's story; `LYRIC_PLACE.H.l` 0.6: on the blank paper between the headline and the photos; at `low` it lay on the panel photo and its hanging chain; `LYRIC_PLACE.sub.l`: two rows on the panel photo's empty backdrop, clear of the chain and the box), bonus B8 in 16:9 (`B8_LYRIC_L`: two rows on the right over the dark deck under the skeptic; at `low` the line crossed THE FLOOR sign's lit letters), br1's 9:16 B, H and S's subhead half (`LYRIC_PLACE` in `br1.ts`: B on the explainer box's tint, H and the subhead half in the hostess's gold on the dark studio above the page, the lab half on the panel photo's empty floor under the desk: at 0.86 they lay on the paper's body text), v3 C1 in 16:9 (`LYRIC_PLACE.C1` in `v3.ts`: four rows right of the pillar, off the skeptic), v2 D1 in 16:9 (`D1_LYRIC_L` in `v2.ts`: two rows bottom right, right of the NO sign; at `low` it lay across the skeptic's chest), intro I6 in both aspects (`LYRIC_PLACE.I6` in `intro.ts`: two rows on the dark right of her, under the card; centred it lay across her bust), outro A in both aspects (`A_LYRIC` in `outro.ts`: 16:9 two rows on the curtain left of her head, 9:16 one row over her beehive; at `low` the line lay across her bust), the skeptic's two lines in 9:16 (`SKEPTIC_LYRIC_P`, above his head: the nameplate and score fill the lower frame); on THE FLOOR (br2 F) the header is framed above the lyric band, so the words sit on the dark riser.

### Recipes
- **Change any word on screen** (tote rows, tags, the newspaper's masthead, headline, story, ticker, captions, the medal, the cards): copy.ts `BONUS`, `BR1`, `BR2`. All are drawn into textures at setup (reload the page). The tote board takes 14 characters on its headline and 18 on a row. The newspaper's layout is `PAGE.rects` in `br1-paper.ts` (page coords, top-left origin); its body type is set justified at a size proportional to the column.
- **A newspaper element prints too early or late:** `revAt()` in `br1.ts` maps each element to its word; `PRINT` sets each roller's duration.
- **The halftone dots are too coarse / fine:** `PAGE.cell` (the screen's cell size in metres) in `br1-paper.ts`. The photo world's lighting (contrast of the halftone photos): `PhotoWorld` key/rim/pool lights.
- **The 2008 photos' framing:** `PhotoWorld` cameras (`C.photo/chain/lab/comp`) in `br1-paper.ts`.
- **The spot in the dark bridge:** `BRIDGE_SPOT` in `br1-stage.ts` (position, aim, cone, power, haze).
- **The chain photo's fold on "folds?":** `COIL` in `br1-protein.ts` (how many beads wind up, the coil's radius, rise a turn and slow turn, and how high above the string's uncurled foot it hangs: the press camera `C.chain` sees only the foot of the 5 m string, so the string pays down to keep the coil in the photo); the coil eases in on "folds" and out on "Never!" (`coil:` in `br1.ts` `prepare()`). Sweep 7: the old `curl` lifted the whole string out of the photo on the word. The protein also hangs in the panel photo (`C.photo`), so check both photos (H, 130.1).
- **The ribbon:** fold geometry in `buildFold()` (`br1-protein.ts`); its colours and glow in `RIB_FRAG`; the snap's wave and per-residue flight in `FOLD`; its size and spin `FOLD_AT` (`br2.ts`).
- **The tree:** crown size, trunk, leaf size and count in `TREE` (`bonus-tree.ts`); bark colours `uBarkA/uBarkB/uLichen`; the time-lapse curve `growCurve()`; when it grows `GROW_END`, `THICK_TAIL` (`bonus.ts`). The tree is grown once per page (cached in `ctx.shared.qzD_tree`).
- **The molecules:** sizes `ATOM`, how many `MOL_N`, the hero's split time = "wood"; the others split between "air" and "on" (`planMolecules()` in `bonus.ts`). The rings on the slice: `RINGS`; the slice: `CUT`. A carbon on its ring rides the slice (the `ride` offset `bonus.ts` passes to `Molecules.update`: where the slice is from fully out), so the inlays go home with it in B8 (sweep 7: they hung in the air where it had been, a dark ring of beads beside the trunk).
- **The sun:** `SUN` (lamp, aim, power, haze) and `DOOR_LEAD` in `bonus.ts`.
- **The thesis shot (THE FLOOR, then THE CEILING):** square on the finished row (`SQUARE_ON`, the push `SQUARE_PUSH`), then on "floor!" (`SHAFT_CUT` before it) a cut to a view high in the shaft looking up at the ceiling sign, rising from `SHAFT_VIEW.from` to `.to` by the section's end (l = 16:9, p = 9:16). The polish pass (2026-10-23) replaced the tilt and the 70 m climb (`climbCurve()`, `CRANE_*`, still in the file, unused) with this cut: at 150-200 px/frame it read as a rocket. The shaft's density, chase speed, haze and height: `SHAFT` in `br2-tower.ts`.
- **The hostess in br2's wide shots:** `HOSTESS_AT`, `HOSTESS_YAW`, her warm follow spot `HOSTESS_KEY` (`br2.ts`). She is hidden in the cards' two-shot (both aspects) and joins at the cut to THE FLOOR (16:9: only her forearm showed at the left edge).
- **The bonus canopy:** `CANOPY_CLEAR` (other molecules fade out within this distance of the lens), `CANOPY_SAT` (the canopy's grade), `HERO_HOLD`/`HERO_DOWN` (the hero carbon's pause in its leaf and its run to the slice).
- **9:16 skeptic lyric:** `SKEPTIC_LYRIC_P` (bonus.ts; above his head, clear of the nameplate).
- **Move a camera:** each shot's branch in that section's `camFor()`; `P ?` values are 9:16. br1's page shots all go through `overPage()`; 9:16 looks more steeply down (`PORTRAIT_STEEP`).

### Re-render (both aspects)
```bash
npx tsx render/frames.ts --video quiz-3d --at 106.8,108.6,110.2,111.5,113.1,114.0,115.4,116.9,117.5,119.4,120.3,122.6,124.5,126.0,128.6,130.3,132.2,135.6,137.5,138.6,139.0,140.2,142.9,144.4,145.9,147.0,149.0,150.6,151.45 --out /tmp/qz-d --sheet
```
```bash
npx tsx render/frames.ts --video quiz-3d --w 1080 --h 1920 --at 106.8,108.6,110.2,111.5,113.1,115.4,116.9,117.5,119.4,120.3,122.6,124.5,126.0,128.6,130.3,132.2,135.6,137.5,138.6,139.0,140.2,142.9,144.4,145.9,147.0,149.0,150.6,151.45 --out /tmp/qz-d-p --sheet
```
```bash
npx tsx render/qa-fit.ts --video quiz-3d --from 106 --to 152
```

### Gotchas
- The newspaper's photos are rendered from a separate photo world in `prepare()` once per frame: they don't motion-blur (it's print), and they only update when the frame is rendered through the song runtime.
- The tree's leaves and bark are grown at setup; the slice-out cutaway removes a band of the trunk in the bark shader (`uCut`), so any change to `CUT` moves both the gap and the slice.
- br1 and br2 each build their own Studio, page and photo world (one per section group); the page's print texture is shared through `ctx.shared.qzD_page`.
- Puppets and the rod tags read the camera position, so they are posed AFTER `cin.shot` in update() (the camera otherwise still holds the previous sub-frame's pose). Shots are chosen from `sub.frameT`.
- The haze cones (`HazeCone`, br1-world.ts) march from the cone's far wall back toward the lens, so they work with the camera inside the beam; `fall` sets how fast the beam fades along its length.

## E · CH2 + FINAL + OUTRO (builder E)

Files:
- `sections/ch2.ts`, plus `ch2-time.ts` (chorus word times by lyric text and `screenSpan`, shared with the final) and `ch2-stage.ts` (`EStage`: A's studio, THE FLOOR row on `studio.stage`, B's puppets, podium and lectern, used by all three of E's sections)
- `sections/final.ts`, plus `final-time.ts` (the final's word times with the held notes `tryHeld` and `whyHeld`) and `final-lift.ts` (the four scissor jacks under the rising deck, the machinery pit, the deck's steel underside)
- `sections/outro.ts`, plus `outro-time.ts` (the spoken words, and the buzzer and laugh cues), `outro-booth.ts` (the announcer's booth), `outro-plinths.ts` (the unlit storeroom: dust sheets, `?` tags, the bare work bulb) and `outro-tv.ts` (the CRT switch-off)
- Shared hero: `heroes/qz-plaques.ts` (the proof plaques and THE FLOOR)

Words:
- copy.ts `OUTRO`: the plinth tag, its stamp, HUMANITY
- `SHARED.plaques`, `SHARED.rule`, `SHARED.cast.skeptic`
- A's `CHORUS_WORDS` and `STUDIO_WORDS`

### THE FLOOR API (`heroes/qz-plaques.ts`; the full reference is the file header)
- **Row:** `const row = await FloorRow.create(cin, clock, { env? })`, then `row.place({ pos, yaw, scale })` at `STUDIO.slots.floor`, parented to `studio.stage` so it rides up.
- **Every sub-frame:** `row.update(t, { rise, count, lit (number | k => number), glow, header, chase, lamps, dust })` returns `{ kick, down }`.
  - The plaques land by themselves on their words: v1 "known!", v2 "Humans", v3 "Ooooh!", bonus "sun!", br2 "more" (`PLAQUE_CUES`; `lag` per plaque).
- **Anchors** (world): `row.anchor(k)` (the face centre of plaque k, 0-based), `row.slot(k)`, `row.headerAnchor()`, `row.normal()`; `row.kick(t)`.
- **Helpers:** `plaqueTimes(clock)`, `plaquesDown(clock, t)`, `dropState(t, tLand)`.
  - `dropState` returns `{ show, y, tilt, squash, impact, kick, dustAge, click, clickAmt, lamp, lit, landed, after }`.
  - `DROP` holds the drop's timings: fall height and duration, the click of light, lamp warm-up, dust life.
- **One plaque** (close-ups): `await Plaque.create(cin, { line, head?, id, res?, env? })`, then `p.set({ pos, yaw, pitch, scale, ...dropState(...) })`. `p.faceCentre()` gives its centre.
- **Sizes:** `PLAQUE` (1.10 × 0.48 m, 4.4 cm thick) and `ROW` (spacing 1.42 m, rail 7.8 × 0.40 × 0.46 m, lean 0.16 rad, seat 7 cm).
- **Look:**
  - engraved brass: wax-filled cut letters with a meniscus, a burnished halo round the cuts, buffing swirls, brushing, patina by the screws
  - text laid out with kit/fit (ids `quiz/plaque/head/*`, `quiz/plaque/line/*`, `quiz/plaques/header`)
  - `plaqueEnv(renderer)` is its own warm reflection map; callers on A's set pass `env: studio.env`

### Shot table

| time | shot | what's on screen | file | copy | constants |
|---|---|---|---|---|---|
| 75.1 → "(Do" | ch2 A, the pit | low in front of the rail: plaques 1–2 lit big at left, slots 3–5 dark, the hostess at her mark beyond; focus racks plaques → hostess | `ch2.ts` | SHARED.plaques | `CAM.a/aP`, `A_RACK`, `LEAD` |
| "(Do that!)" | ch2 B, the scrim | a long lens from the house past plaque 2 and the dark slots: the singers punch behind the frosted glass | `ch2.ts` | — | `CAM.b/bP`, `LEAD.b` |
| "Could"² | ch2 C, crane down | from high over the house to the rail, landing on the plaques | `ch2.ts` | — | `CAM.c/cP`, `C_SWING` |
| "(Ding ding!)" | ch2 D | the tote board's DING lamps (square to the board) | `ch2.ts` | A's | `BOARD_CAM.d/dP` |
| "If the laws…" | ch2 E | low past the lit plaques up at the board; ✓ on "physics" and "smart"; push | `ch2.ts` | A's | `CAM.e/eP`, `E_PUSH` |
| "Could it? (Yes!)" | ch2 F | from low under his podium, the skeptic squirms under YES flaring above him | `ch2.ts` | — | `CAM.f/fP` (t0 = aim), `F_FLINCH` |
| "Would it?" | ch2 G1 | from the audience past the show's TV camera, plaque 1 in the foreground: WOULD IT? flips to NOT TONIGHT'S QUESTION | `ch2.ts` | A's | `CAM.g1/g1P`, `G1_AIM` |
| "(Don't ask why!)" | ch2 G2 | the hostess, close, winks on "why" | `ch2.ts` | — | `CAM.g2/g2P`, `WINK`, `G2_LYRIC_P` (9:16: the aside low and left on the curtain's dark foot, off her bodice) |
| 151.0 → "(Do" | final A, lift-off | low and square from the house: all five plaques, THE FLOOR header; on "Could" the deck jolts and rises, the camera climbing with it a little slower, the first of the jacks opening under the fascia; TV camera 2 rolled aside | `final.ts` | SHARED.plaques | `CAM.a/aP`, `RISE`, `A_RIDE`, `A_EASE`, `TV_CAM2` |
| "(Do that!)" | final B | the scrim singers from below, the shaft's bulbs streaking down beyond (riding, wide-open shutter) | `final.ts`, `final-shaft.ts` | — | `CAM.b/bP`, `RIDE_SHUTTER` |
| "Could"² | final C, elevator | wide on a climbing crane: the set on its scissor jacks (`final-lift.ts`), opening below the fascia. The house's lighting bridge, its lanterns and ON AIR are hidden in this shot (`studio.showBridge`): the crane climbs past them and they cross the logo | `final.ts` | — | `CAM.c/cP`, `C_RIDE` |
| "(Ding ding!)" | final D | low along the top of the riding tote board: past the near DING lamp (soft, its bulb flaring in the amber glass) to the brass bell, its striker snapping onto the lip on each "ding", the far lamp beyond; one slow drift in (sweep 7: was the whole board square-on, empty rows, the lamps cropped off; 16:9 then moved 0.5 m out so the logo's far sputnik ball hides behind the dome instead of peeking over its shoulder like an ear: check the bell's outline at 156.95 and 157.6 after any `D_CAM.l` change) | `final.ts`, `heroes/qz-board.ts` | A's | `D_CAM.l/p` (offsets from the bell in the board's frame, aim, fov, aperture), `RIDE_SHUTTER`; the bell and lamps: `BELL`, `STRIKER`, `LAMP_CAGE` (qz-board.ts) |
| "If the laws…" → held "try" | final E | the conditions from the front-right with the shaft streaking past behind the board; then a cut to a crane just above the deck, the whole lit set on its jacks, the deck's top under the hostess's feet (sweep 8: the lens hung below the deck looking up through it at her feet; the ceiling stays far above: br2 owns the ceiling shot) | `final.ts` | A's | `CAM.e/eP`, `E_CLIMB` (`ride`, `up`, `look`), `TRY_GAP` (final-time) |
| "Could it? (Yes!)" | final F1 | YES from below: the camera hangs in the shaft's mouth as the apron, the plaques and the skeptic rise into frame under the flaring sign | `final.ts` | — | `F1_HANG` |
| "Would it?" | final F2 | the WOULD IT? flip in a wide: the whole set drifting up through the shaft's bulbs, the jacks under it | `final.ts` | A's | `F2_WIDE` |
| "(Don't ask why!)" → 170.4 | final G, crane back | out into the house air, ending above the deck's height: the whole set (about half the frame) high in the blazing shaft, her feet on the deck at the bottom of the frame, THE CEILING sign faint at the top | `final.ts` | — | `CAM.g/gP`, `G_END` (keep its height above `RISE.max`), `WHY_GAP`, `SHAFT_LEVEL` |
| 170.4 → "every" | outro A | THE BOOTH (sweep 8: the sign-off is a man's voice, the announcer's from the top of the show, and the hostess was lip-syncing it): the booth at the top of the house, no one in it: the chrome ribbon mic and its 9 flag, the VU meter's needle following the voice, the red ANNOUNCER light; through the window the house lights fall away to one spot on the hostess, tiny, silent | `outro.ts`, `outro-booth.ts` | `OUTRO.booth`, `INTRO.testCard.big` | `CAM.a/aP`, `A_LAMP`, `A_LYRIC`, `LIGHTS_DROP`, `BOOTH` (outro-booth: every part's place, per aspect where it differs; the sill's height sets how much of the stage shows over it, so the camera's height goes with it), `voiceLevel()` |
| "every trick…" | outro B, down the rail | near the rail's left end in the dark on a longer lens, plaque 1 soft in the foreground, the plaques receding to her at her mark (a slow drift in, 16:9 aiming from plaque 1 to her), each plaque lighting on every/trick/tonight/that/humans; focus racks to her holding up A's rule card, her mouth shut: she never says the sign-off (`EStage.create(ctx, { lines: null })`); 16:9 read-along high and left of her | `outro.ts` | SHARED.rule | `CAM.b/bP` (p0 → p1, aim t0 → t1), `B_DOF` (aperture, samples), `B_LYRIC`, `B_LYRIC_P` (9:16: the block higher, off the truss's gold rail), `PLAQUE_WORDS`, `PLAQUE_ON`, `CARD_LEAD` |
| "Imagine the ones we don't!" → "next" | outro C | a cut on "Imagine" to the dark storeroom, then a slow push down and in to the first row's readable `?` tags under one bare bulb in an enamel reflector, the sheets standing on an old concrete floor (joints, stains, faded spike tape, dust shed round each hem, a dark contact line where the cloth meets the floor) and throwing the bulb's shadows, a cold spill from the set filling them; rows running off into the dark (upstage beyond A's house wall). The stage's banks are out in this shot | `outro.ts`, `outro-plinths.ts` | OUTRO.plinthTag/plinthSub | `CAM.c/cP` (p1 → p2, t1 → t2), `DARK_AT`, `PLINTH_REVEAL`, `WORK_LIGHT`, `C_GRADE` (C's lower bloom and halation); `FLOOR`, `BULB`, `SPIKES`, `SECRET` (outro-plinths: sweep 10 r3, one warm theatre spot from above on the near rows, the bulb a dim practical, the cold spill at `spill`; `&qzsecret=0` shows the old wide bulb light) (`C_PAN` 0: the old whip is off) |
| "next week…" | outro D1 | the empty podium in a hard spot with a visible cone in the haze; the score goes blank on "contestant" | `outro.ts` | SHARED.cast.skeptic | `CAM.d1/d1P`, `PODIUM_SPOT`, `PODIUM_BEAM_DENS` |
| "…is all of humanity!" | outro D2 | the nameplate riffles to HUMANITY on "humanity"; the podium's (unlit) answer lamp is hidden in this close (`answerLamp: false`): near the lens, out of focus in the podium spot, it bloomed into a white slab at the top of the frame | `outro.ts` | OUTRO.contestant | `LEAD.d2` |
| 184.1 → +2 s | outro E1 | the reverse: the audience lit as the contestant, clapping: the seats hold `heroes/qz-crowd.ts`'s carved, painted puppets in the hostess and skeptic's medium (faces, hair, hats, glasses, hands with a thumb and four fingers; many ages and skin tones, 1960s suits and dresses), each clapping small and calm at their own rate from the buzzer, heads turned toward the podium and the lens (sweep 9: the everyday silhouette audience read as faceless egg heads face on; E1 hides those people with `studio.audiencePeople(false)`) (the podium's answer lamp hidden, as in D2: near the lens it bloomed into a white slab); beyond them the house's back wall at the top of the rake catches the spot's spill (fabric acoustic panels, the cross-aisle's doors with their EXIT boxes glowing red, the control booth's window lit by its monitors; sweep 7: the top half was empty black). Only E1 shows the wall (E's camera stands in front of it) | `outro.ts`, `outro-house.ts` | `OUTRO.exit` | `CAM.e1/e1P`, `AUDIENCE_SPOT`, `E1_LEN`, `E1_CROWD` (look point, clap start), `HOUSE_BACK` (outro-house); the crowd: `CLAP`, `LOOK`, `HEAD_FIT`, the colour lists `SKIN`, `HAIR_*`, `SUITS`, `DRESSES`… (qz-crowd.ts), the sculpts `HEADS` and the bodies (qz-crowd-sculpt.ts) |
| → 188.5 | outro E | from the back of the house, high enough that the row in front of the lens stays under the frame (sweep 8: one huge head stood in the middle of the stage): APPLAUSE flashing, YES on | `outro.ts` | A's | `CAM.e/eP`, `APPLAUSE_HZ` |
| 188.85 → end | outro F, switch-off | the picture on a tube (curvature, scanlines), squeezed to a phosphor line, a dot, its afterglow, black; no credits | `outro.ts`, `outro-tv.ts` | — | `OFF_LAG`, `CRT` (outro-tv) |

### Recipes
- **The punchline's light (outro C, 176.7-179.1):** `SECRET` in `outro-plinths.ts`: `pos` → `target` aims the warm spot (group-local, the near-left plinth is the origin), `angle` and `penumbra` set the pool's size and falloff, `power` its level, `spill` how much of the cold set spill (outro.ts `WORK_LIGHT`) is left in the dark. Check 177.2 and 178.6 in both aspects.
- **The bell jar's lights-down (br1 O, 121.6-123.3):** `O_POOL` in `br1.ts`: `angle` the lamp's cone (the haze cone keeps `BRIDGE_SPOT.angle`: a wider one greyed the frame), `bulbs` the ember level, `saturation` the shot's grade.
- **Move a plaque's landing:** change its `lag` in `PLAQUE_CUES` (`heroes/qz-plaques.ts`). Every section follows, because the row is a pure function of time.
- **Change a plaque's words:** edit `SHARED.plaques.lines` (director). Reload: the plaques are textures drawn at setup.
- **Re-time a chorus hit:** fix the timing (docs/06-sync.md). The hits key to words in `ch2-time.ts` / `final-time.ts`, and the cuts are `LEAD.*` before each word.
- **The shaft (the final's moving world):** `final-shaft.ts` `SHAFT` (where the bulb strings and rows sit, pitch, brightness); its level through the chorus is `SHAFT_LEVEL` in `final.ts`; riding shots streak it with `RIDE_SHUTTER`.
- **The final's rise:** `RISE` in `final.ts`:
  - `max`: metres by the end of the held "why"
  - `power`: the ease-in
  - `jolt`: the rams taking the weight

  The jacks open by themselves (`final-lift.ts`, `LIFT`: columns and rows, stages, the arms' size, the bulbs, the deck's underside, the pit's walls). No camera in this section may sit under the deck's plane: the deck's top is what she stands on.
- **The lyric clashes with engraved type:** change `lyrics()` placement in that section. The rule: high whenever plaques or a board sit low.
- **Cuts:** every section picks its shot from `sub.frameT`, never `sub.t`; otherwise a cut frame blends two shots inside its shutter. Fast moves get a per-shot `samples` / `shutter` override (ch2 A 14 samples; final E/G 12; outro C's old whip (`C_WHIP`, off since the polish pass: C is a cut)).
- **The outro's plinths:**
  - `DarkStudio.create(cin, { rows, cols, pitch })` and `DARK_AT` in `outro.ts`. Keep them beyond A's house wall (x 11.5, from z −2 forward) and the set's back wall (x < 10.5 at z −6.65).
  - The bulb: `lamp` in `dark.update`; `BULB` in `outro-plinths.ts` (position, power, cone, shadow map and softness). It is a shadow-casting spot pointing down (the reflector makes it a cone); the sheets draw only their far sides into its shadow map (`shadowSide` BackSide), or a one-surface cloth shadows its own lit face.
  - The floor: `FLOOR` (albedo, joint grid, the contact darkening `ao` / `aoNear` / `aoFar`, the shed `dust` width, the plane's extent) and `SPIKES` (tape marks by a sheet's corner). The contact follows each sheet's real hem (its footprint, flare and folds from `drapeGeometry`), so a new drape shape or a new placement needs no other change. The floor, the bulb and its shadow pass exist only while C is on screen (`light` > 0).
  - Too much orange haze over the lit tops: `C_GRADE` (bloom, halation) in `outro.ts`, or the tops' dust (`up * 0.75` in the sheet shader).
- **The switch-off:** `OFF_LAG` (after the laughter cue `LAUGH` in `outro-time.ts`), plus `CRT` timings in `outro-tv.ts`. The tube look is the Cinema's `grade.crt` and `grade.scanlines`.

### Re-render
```bash
npx tsx render/frames.ts --video quiz-3d --at 75.4,77.4,78.3,80.0,82.3,83.9,84.6,85.5,152.3,155.4,157.0,158.5,162.3,164.2,165.0,166.5,169.0,171.4,173.5,175.9,178.3,180.5,183.6,185.0,187.5,188.95,189.2 --out /tmp/qz-e
```
```bash
npx tsx render/frames.ts --video quiz-3d --at 75.4,82.3,155.4,162.3,169.0,175.9,178.3,183.6,185.0,188.95 --w 1080 --h 1920 --out /tmp/qz-e-p
```
```bash
npx tsx render/qa-fit.ts --video quiz-3d --from 74.5 --to 86
```
```bash
npx tsx render/qa-fit.ts --video quiz-3d --from 151.5 --to 191.6
```
Run both qa-fit commands with `--w 1080 --h 1920` too.

## Look (sweep 10)

- **The marquee bulbs** (every bulb row, ring and channel letter on the set): `BULB_LOOK` at the top of the `Bulbs` class in
  `heroes/qz-rig.ts`. `filament` (length, thickness, `heat` = how white-hot, `arch`, `coil`), `glass` (the globe's glow, hot
  middle and bright limb), `tired` (the slow waver of a worn bulb: `lo`, `hi`, `hz`; keep `hz` under 0.5, bulbs must never
  blink). The old frosted discs: add `&qzbulb=0` to the studio URL, or `--q '&qzbulb=0'` on `render/frames.ts`.
  Check a close-up (72.8, the ring beside OOOH!) and a wide (6.0), then a two-second clip on a chase for twinkle.
- **The bulbs' skirts** (the pool of warm light each bulb throws on the surface it is mounted on): `BULB_LOOK.skirt` in the
  same place. `gain` = how bright the pool is (0 = no skirts), `reach` = its radius in bulb radii, `lift` = a wider, softer
  pool, `paint` = how much of the surface's own colour it takes (keep it low on teal: a high value reads as cyan halos),
  `lo`..`hi` = the least and most a surface answers with. The mount is found by itself (`Bulbs.skirts(stage)` at the end
  of `QzStudio`'s build: a ray from each bulb back along its normal, up to `seek` radii); a bulb with nothing behind
  it gets no skirt. New bulbs get theirs with no extra step, as long as what they sit on is built before that call.
  Check 86.4 (the board's frame, the narrowest mount) and 158.0 (the posts), then a chase clip with the flash meter.

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models**, so the worktree needs only the `node_modules` symlink.

| what | value |
|---|---|
| id | `quiz-3d` |
| audio | `public/audio/could-a-superintelligence-do-that.m4a` |
| slug | `could-a-superintelligence-do-that` |
| release folder | `out/films-site/could-a-superintelligence-do-that/r<N>` (r1 is the first release) |
| phone highlight | starts at 151.5 (the key change: the set rises on the five-plaque floor through the final chorus, into "Imagine the ones we don't!") |
| catalog | No. 09's entry in `src/content/catalog.ts` |

- **Release (current):** `ONLY="09" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/could-a-superintelligence-do-that/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video quiz-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/could-a-superintelligence-do-that.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/could-a-superintelligence-do-that/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/could-a-superintelligence-do-that-720p.mp4` and `/films/could-a-superintelligence-do-that-720x1280.mp4`
- `video: 'quiz-3d'`, `score: 'quiz-3d'`, and the real `minutes` (3.2)

## Common edits (song-wide)
- **Change any on-screen word:** edit `copy.ts`. Each builder block above names the group for every shot. The SHARED block holds the show's name, the cast labels, the house rule, the five plaque lines and the end card.
- **Move a hit to another word:** use the section's `*-time.ts`. Each finds its word by line text, then word text (the k-th repeat when a word repeats). The chorus kit takes its word times from the caller (`ch1-time.ts`, `ch2-time.ts`, `final-time.ts`).
- **Retime after a new take:** re-run the aligner (docs/06-sync.md), check the sync sheet, then copy `songs/09-could-a-superintelligence-do-that/timing.json` to `public/timing/could-a-superintelligence-do-that.json`. The three manual anchors are in `songs/09-could-a-superintelligence-do-that/anchors.json`.
- **The set's layout** (lectern, podium, plinth, the plaque row, tote board, signs, cameras, audience, scrim, back door, fly tower): `STUDIO.slots` in `heroes/qz-studio.ts`. Builders place everything at those slots.
- **The puppets' poses, mouths and materials:** `heroes/qz-puppets.ts` (API in its header; sculpts in `qz-puppets-sculpt.ts`, paint in `qz-puppets-mat.ts`).
- **How many plaques are down at time t:** `plaquesDown(t)` in `heroes/qz-plaques.ts`, keyed to the five landing words.
- **The singers' lyric looks:** `look.ts` (hostess serif gold, chorus display gold, skeptic sans cream, announcer display cream).
- **Colours:** `palette.ts`. Cherenkov blue is reserved for intelligence; buzzer red for WRONG.

## Re-render a single moment
```bash
npx tsx render/frames.ts --video quiz-3d --at 29.9,54.3,149.6 --out /tmp/qz
```
```bash
npx tsx render/frames.ts --video quiz-3d --at 29.9,54.3,149.6 --w 1080 --h 1920 --out /tmp/qz-p
```

## Gotchas (song-wide)
- **Shots and cuts:** choose a shot from `sub.frameT` and move within it on `sub.t`; otherwise the sub-frames of a cut frame blend two shots (a double exposure).
- **Look-at targets:** never read the live `cin.camera` (it holds the previous frame's pose); use fixed points.
- **The mirror deck** is three's Reflector; its colour uniform must be passed explicitly (`qz-fx.ts`), or the deck renders grey.
- **The TV camera's viewfinder hood** (`qz-house.ts` TvCam) is a solid box, so its screen can't be seen from behind; v1 draws its own viewfinder inset. Tidy after r1.
- **No credits inside the film** (CLAUDE.md directive 5), and no downloaded models.
