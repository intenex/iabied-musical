# No. 03 "Grown, Not Crafted" (Cinema): the edit map

A practical guide for changing this film without reading all 15,000 lines of it. The general cookbook for every video is [docs/11-editing.md](../../../../docs/11-editing.md); this page is the map for this one.

- **Site id:** `grown-3d` (catalog song `grown-not-crafted`)
- **Every on-screen word:** [`copy.ts`](copy.ts)
- **Storyboard:** [docs/storyboard-03.md](../../../../docs/storyboard-03.md) · **Book brief (facts):** [docs/book/03-grown-not-crafted.md](../../../../docs/book/03-grown-not-crafted.md)
- **Live preview:** `http://127.0.0.1:5178/studio/?video=grown-3d&t=44.8` (click to play or pause; `npm run dev` if the server isn't running)

## 1. How this video is put together

[`video.ts`](video.ts) is the whole film in under 50 lines. It names the score, the audio and the timing file, and maps every score section id to a module:

| section id | time (s) | module | helpers it owns |
|---|---|---|---|
| `intro` | 0.24–9.68 | [`sections/intro.ts`](sections/intro.ts) | `intro-*.ts` (typewriter, paper, instrument, title, glyph atlas, lamp look) |
| `v1` | 9.68–26.66 | [`sections/v1.ts`](sections/v1.ts) | `v1-flap.ts`, `v1-lattice.ts`, `v1-panes.ts` (+ intro's instrument, lamp, type) |
| `pre1` | 26.66–41.75 | [`sections/pre1.ts`](sections/pre1.ts) | `heroes/losscape.ts` |
| `ch1` `ch2` `ch3` | 41.75–68.08 · 113.05–139.17 · 172.53–198.31 | [`sections/chorus.ts`](sections/chorus.ts) (one module, varies by `ctx.id`) | `chorus-type.ts`, `chorus-grown.ts`, `chorus-code.ts`, `chorus-panel.ts` |
| `drop1` `drop2` | 68.08–79.33 · 139.17–148.47 | [`sections/drop.ts`](sections/drop.ts) | `drop-tunnel.ts` |
| `drop3` | 198.31–218.53 | `sections/drop.ts` → [`sections/drop-tower.ts`](sections/drop-tower.ts) | `bridge-shog.ts` (the cracking shoggoth) |
| `v2` | 79.33–94.33 | [`sections/v2.ts`](sections/v2.ts) | `v2-*.ts` (printout, helix, child, lattice, curve, HUD helpers) |
| `pre2` | 94.33–113.05 | [`sections/pre2.ts`](sections/pre2.ts) | `pre2-glass.ts`, `pre2-frost.ts`, `pre2-extrude.ts`, `pre2-canyon.ts` |
| `bridge` | 148.47–172.53 | [`sections/bridge.ts`](sections/bridge.ts) (a dispatcher) | `bridge-hole.ts`, `bridge-stop.ts`, `bridge-sea.ts`, `bridge-theatre.ts`, `bridge-mask.ts`, `bridge-threads.ts` |
| `outro` | 218.53–225.87 | [`sections/outro.ts`](sections/outro.ts) | `outro-lamp.ts` (+ intro's typewriter, paper, lamp) |

Each module exports a `CinemaSection` (`src/cinema/song.ts`):

- `setup` builds everything once.
- `prepare` runs once per output frame (text changes, per-shot `samples`).
- `update` runs per sub-frame and poses the scene, camera (`cin.shot`) and grade (`cin.grade`).
- `hud` draws the Canvas2D overlay.
- `lyrics` styles the read-along line.

Every module is a pure function of time.

**Shared state.**
- The three choruses share one module and one built world (`chorus.ts` builds it once and caches the times per id in `timesCache`).
- The two tunnel drops keep one state each in `drop.ts`'s `states` map; `drop3` builds a `Tower` there instead.
- `intro`, `v1` and `outro` all pose the same lamp uniforms (`sections/intro-look.ts`).
- `sectionAt` in `video.ts` pulls a chorus in early for its sung pickup ("It talks" starts 0.12 s before its first word).

**Timing comes from three places:**
- **The score:** `src/videos/grown-not-crafted/score.ts` (sections, bars, lyric text). It's shared with the old 2D video; only read it.
- **The aligned take:** `public/timing/grown-not-crafted.json` (a copy of `songs/03-grown-not-crafted/timing.json`). It holds word starts, the beat grid, and kick and snare onsets. Audio is `public/audio/grown-not-crafted.m4a`.
- **The aligner's inputs:** `songs/03-grown-not-crafted/` (the take `audio/take1.wav`, the work files and the sync sheet). It has no `anchors.json` yet; create one if a word needs a manual anchor (see recipe 3.7).

Sections read word times at runtime (`ctx.clock.linesIn(id)[i].words[j].t0`), usually matched by the line's text. **The seconds in the code are fallbacks**, used only if a line is missing from the timing. They're named `FB_*` near the top of each file, or held as class-field defaults in the bridge shots.

## 2. Shot table (film order)

Times are from the current take; every cut keys off a sung word, so it moves if the timing changes. "copy" is the group in `copy.ts`. Key constants live at the top of the named file; an entry like "words `fif` `four`" means the hits key off those sung words (the `Wt` keys in `v1.ts`).

### Intro and verse 1

| time (s) | section / shot | on screen | lyric | file · function | copy | key constants |
|---|---|---|---|---|---|---|
| 0.24–2.12 | intro A | looking down into the basket of typebars as the lamp warms | – | `intro.ts` · `update` (camera branch `t < tB`) | `INTRO.hud`, `INTRO.typewriter` | `FB_B`, `HUD_IN`, `GRADE`, `SAMPLES_BASKET` |
| 2.12–4.50 | intro B | macro on the print point; each letter strikes on its word; the probability instrument rises; the m types itself in blue light; "the last keystroke written by a person was the i" | Once upon a ti— · (m) | `intro.ts` · `buildStrikes`, `camB`, `update`; `intro-instrument.ts` | `INTRO.keystrokes`, `INTRO.instrument` | `FB_M`, `T_THINK`, `SAMPLES_STRIKES`, `STRIKES_WIN`, `B_OFF`, `B_OFF_P` |
| 4.50–7.55 | intro C | crane up: our line is one of thousands; the corpus sparks blue; tracker chip | – | `intro.ts` · `camC`, `hud` | `INTRO.crane`, `INTRO.corpus` | `T_C`, `T_C1`, `CRANE_SMOOTH`, `CRANE_SMOOTH_EASE` |
| 7.05–9.68 | intro D | GROWN, NOT CRAFTED assembles from flying corpus glyphs; cut to black on the downbeat | – | `intro.ts` · `titleLayout`; `intro-title.ts` | `INTRO.title` | `T_D`, `SAMPLES_TITLE`, `FB_END` |
| 9.68–12.00 | v1 S1 | face-down cards under one lamp | (instrumental) | `v1.ts` · `camAt` (s1) | – | `GRADE`, `SAMPLES_FIELD`, `S2_BLEND_LEAD` |
| 12.00–15.76 | v1 S2 | O N C stand up and split-flap into 15 14 03; the digits slam out on each number's first consonant (13.84, 14.31, 14.85); each card's letter in a chip above it | Turn the letters into numbers · Fifteen, fourteen, three | `v1.ts` · `standOf`, `slamOf`, `camAt` (s2); `v1-flap.ts`; `word-anchors.ts` (the true starts of "fourteen" and "three") | `V1.flaps`, `V1.slamDigits`, `V1.cards` | words `turn` `into` `fif` `four` `three`; `SLAM_FREQ`, `SLAM_DAMP` (how fast a digit crosses full size: ~0.1 s, on the word's vowel) |
| 15.76–17.44 | v1 S3 | fast pull back: a trillion slots flip to random | Fill a trillion slots with random | `v1.ts` · `camAt` (s3) | – | `SAMPLES_STACK` |
| 17.44–19.54 | v1 S4 | the field lifts into six glass panes; heights become weights | Call 'em weights and let 'em be | `v1.ts` · `camAt` (overview); `v1-panes.ts` | – | `GAP`, `OVER_AIM_DROP`, `PORTRAIT_TILT` (9:16) |
| 19.54–20.88 | v1 S5 | light climbs the stack pane by pane | Multiply 'em, add 'em up | `v1.ts` · `hops`, `litTimes`, `camAt` (cascade) | – | words `mult` `em1` `add` `em2` `up` |
| 20.88–22.72 | v1 S6 | every negative cell shuts | Every negative to zero | `v1.ts` · `camAt` (relu) | – | words `neg` `zero` |
| 22.72–24.72 | v1 S7 | the output pops; the instrument guesses; the big serif b | Out pops a guess, "the next letter's b" | `v1.ts` · `update` (output), `hud` | `V1.guess` | `OUT` |
| 24.72–26.66 | v1 S8 | red flash; the b cracks red; the chip of the right answer (e) turns red; the gradient ∇ forms and sinks | Wrong. So here's the hero: | `v1.ts` · `update`, `hud` | `V1.guess` (`targetIndex`) | `NAB_SINK`, `GRADE.wrongFlash` |

### Pre-chorus 1, chorus 1, drop 1

| time (s) | section / shot | on screen | lyric | file · function | copy | key constants |
|---|---|---|---|---|---|---|
| 26.66–30.88 | pre1 needles | a field of needles (one per weight) tilts up, then down | Every weight · (a little bigger) · Every one · (a little smaller) | `pre1.ts` · `pose` (`'needles'`) | `PRE1.slate` | `FB_BARS`, `GRADE` |
| 30.88–33.24 | pre1 nudge | chase the bead downhill, one step per stressed word; the STEP counter | Nudge it toward the answer | `pre1.ts` · `pose` (`'nudge'`), `idxAt` | `PRE1.nudge` | |
| 33.24–34.66 | pre1 again | four jump cuts, each deeper; the surface flattens; STEP races into the millions | Do it again and again and again | `pre1.ts` · `pose` (`'again'`, `setups`) | `PRE1.again` | |
| 34.66–36.52 | pre1 rain | text rain into the landscape | Trillions of words, months on end | `pre1.ts` · `pose` (`'rain'`) | – | |
| 36.52–38.20 | pre1 racks | crane up: the valley floor is a data centre | Hundreds of millions to spend | `pre1.ts` · `pose` (`'racks'`) | – | |
| 38.20–40.64 | pre1 numbers | skimming the ocean of numbers, low and fast; READ BY A HUMAN 0 / 1,000,000,000,000 | Nobody reads the numbers · Nobody could. | `pre1.ts` · `pose` (`'numbers'`) | `PRE1.numbers` | |
| 40.64–41.22 | pre1 then | everything drains to black but the bead | And then... | `pre1.ts` · `pose` (else branch) | – | |
| 41.22–44.78 | ch1 burst | the bead bursts into growth; crane up and down the tunnel; BUILD struck by a branch, GREW overgrown | It talks · We didn't build it, we grew it | `chorus.ts` · `shotBurst` | `CHORUS.build`, `CHORUS.grew` | `FB_BARS`, `ROOT`, `BUILD_POS`, `GREW_POS` |
| 44.78–48.33 | ch1 grown1 | GROWN made of branches; the "not crafted" plate shatters on "crafted" | Grown, not crafted · (grown, not crafted) | `chorus.ts` · `shotGrown(…, false)`; `chorus-grown.ts` | `CHORUS.grown`, `CHORUS.plate` | `GROWN_POS`, `GROWN_PORTRAIT_PULL` (9:16) |
| 48.33–53.60 | ch1 city | inside the growth: a city of firing activations | Nobody knows how the numbers make it talk | `chorus.ts` · `shotCity` | – | |
| 53.60–57.86 | ch1 reveal | 3-bar gap: the growth gathers into a form; eyes open on the kicks (ch1: silhouette, two eyes) | (instrumental) | `chorus.ts` · `shotReveal`, `gapBeats` | `SHARED.eyeLabels` (ch2/ch3 only) | `SHOG_POS`, `SAMPLES_REVEAL` (20: the fast tentacles blur, not comb), `SAMPLES_SHOG*` |
| 57.86–59.58 | ch1 write | `function intelligence() {}` with a blinking cursor; it crumbles into branches on "grew" | We didn't write it, we grew it | `chorus.ts` · `shotWrite`; `chorus-code.ts` | `CHORUS.write` | `CODE_POS`, `CODE_PORTRAIT_PULL` (9:16) |
| 59.58–62.90 | ch1 grown2 | GROWN again, the thing behind it | Grown, not crafted · (grown, not crafted) | `chorus.ts` · `shotGrown(…, true)` | `CHORUS.grown` | |
| 62.90–66.53 | ch1 panel | the recipe as a glass checklist; boxes tick on We / know / how / to / make; COMPLETE on "it" | We know how to make it | `chorus.ts` · `shotPanel`; `chorus-panel.ts` | `CHORUS.panel` | `PANEL_POS`, `PANEL_CH1` (ch1 only: the creature right behind the glass in ch1's own light, a cold glow behind it in the murk so it reads as a silhouette; ch2 and ch3 keep their own creature setups in `shotPanel`), `ATMO_GLOW_DIR` / `ATMO_GLOW_COL` (the chorus sky's glow every shot starts from) |
| 66.53–68.08 | ch1 made | hard cut, face to face with it; every eye stares on "what"; glitch on "made" | We don't know what we made | `chorus.ts` · `shotMade` | – | |
| 68.08–79.33 | drop1 tunnel | a corridor of giant extruded phrases rushing past on the beat; each chop slams in as a 3D lockup and the camera punches through; the creature through breaches; the walls fall open on it in the last bar; fade to black | Grown, not crafted ×3 (71.10, 72.98, 74.86) | `drop.ts` · `setupTunnel`, `updateTunnel`; `drop-tunnel.ts` | `DROP.tunnelRows`, `DROP.hud` | `TUNNEL_SPEED`, `BEAT_SURGE`, `PUNCH_AFTER`, `CHOP_LAYOUT`, `BREACHES`, `GRADE`, `SWEEP_MIN_GAP` (a snare this soon after the last light sweep launches none: drop1's snare fill flashed the 9:16 top right 3.5×/s) |

Drop 1 beats: walls breach at 69.24, 70.65 and 76.59. Lockups punch through at 72.65, 74.72 and 76.43. The walls open from 76.68.

### Verse 2, pre-chorus 2

| time (s) | section / shot | on screen | lyric | file · function | copy | key constants |
|---|---|---|---|---|---|---|
| 79.33–81.21 | v2 A1 | macro grazing the continuous-feed printout as it feeds toward us | Like a mother with a printout | `v2.ts` · `update` (camera `t < TT.db[1]`), `feedAt` | – | `SAMPLES`, `GRADE` |
| 81.21–83.00 | v2 A2 | long lens down the coil of paper | Three billion letters long | `v2.ts` · `update` (A2) | – | |
| 83.00–84.38 | v2 B | C-A-T-T-C-A lifts off the paper, one letter per sung eighth; the complements snap in | C-A-T-T-C-A, | `v2.ts` · `update` (pairs) | `V2.basePairs` | `CUT_B_LEAD`, `LETTER_LEAD` |
| 84.38–86.82 | v2 C | on "will" the ribbon twists into a double helix; particles assemble a curled child; red flicker on "wrong" | will my baby · Grow up kind or grow up wrong? | `v2.ts` · `update` (B/C camera); `v2-child.ts`, `v2-helix.ts` | – | `FB.will`, `FB.kind`, `FB.wrong`, `WILL_AIM_FROM`/`WILL_AIM_TO` and `WILL_PULL_FROM`/`WILL_PULL_TO` (the aim's swing to the child and the pull-back into the wide after "will", both sine-eased so the swoop stays slow) |
| 86.82–88.69 | v2 D | spiralling down the helix groove | Read it for a hundred years · Still learn nothing in the end | `v2.ts` · `update` (D) | – | `HELIX_T0` |
| 88.69–89.88 | v2 D′ | the child's face, close; it never resolves | (end of "Still learn nothing…") | `v2.ts` · `update` (D′) | – | |
| 89.88–91.98 | v2 E | the child dissolves into the lattice of numbers | You can see every number, baby | `v2.ts` · `update` (E); `v2-lattice.ts` | – | `FB.you` |
| 91.98–94.33 | v2 F | pull back: the lattice is galaxy-sized; PARAMETERS VISIBLE 100.000 % over UNDERSTOOD 0.000% (the visible line legible, a step quieter than UNDERSTOOD: it was 14 px in the dim grey, mv-sweep-3) | Doesn't mean you comprehend | `v2.ts` · `update` (F), `hud` | `V2.verdict` | `FB.doesnt`, `VERDICT_VISIBLE` (size, sizeP, color, up) |
| 93.90–97.24 | pre2 P1 | frosted-glass chat windows; numbers flow into the reply, which decodes on "learned" (then "nobody wrote this sentence" on its leader); a second reply pops on "talk" | And the numbers learned to talk | `pre2.ts` · `prepare` (`decode`), `update`, `hud` | `PRE2.chat`, `PRE2.chatHud` | `FB.learned`, `FB.talk`, `SAMPLES`, `GRADE` |
| 97.24–100.52 | pre2 P2 | the lights behind the glass die on And / one / night / one; one red rim; red typing dots on "said" | And one night, one said | `pre2.ts` · `update` (lights) | – | `FB.and` … `FB.said` |
| 100.52–106.66 | pre2 P3 | the message as red extruded type smashing through four panes, one per phrase; handheld, glitch, strobe | "I can use it to expose you, and blackmail you, and destroy you" | `pre2.ts` · `update` (red type, threat camera); `pre2-glass.ts`, `pre2-extrude.ts` | `PRE2.threat`, `PRE2.threatHud` | `FB.hits` (100.52 / 101.32 / 103.00 / 104.90), `PANES`, `PH_SIZE`, `PH_TRACK` (the letters' tracking; the bevels need it to stay apart), `PH_SCALE_DAMP` (each letter's scale settles a few percent past full size; a lively scale grew letters through their neighbours) |
| 106.66–109.32 | pre2 P4 | a terminal types `grep -rn "blackmail" ./model`; fly down a canyon of code; 0 results | Nobody wrote that line | `pre2.ts` · `prepare`, `update` (canyon); `pre2-canyon.ts` | `PRE2.terminal`, `PRE2.canyonCode` | `FB.nobody`, `FB.wrote`, `FB.line`, `CAM_END`, `RES_Z`, `TERM_GONE_AFTER_WROTE` (the terminal leaves with the cut on "wrote": the canyon's lens starts at the panel's depth and would fly through its glass) |
| 109.32–111.60 | pre2 P5 | the code turns into numbers; rise over a city of weights; 0 LINES ("0" on "single", LINES on "line.") | Nobody wrote a single line. | `pre2.ts` · `update` (canyon rise) | `PRE2.zeroLines` | `FB.single`, `FB.line2` |
| 111.60–112.54 | pre2 P6 | everything falls away into black | And then... | `pre2.ts` · `update` (`fall`, fade) | – | `FB.then` |

### Chorus 2, drop 2, bridge

| time (s) | section / shot | on screen | lyric | file · function | copy | key constants |
|---|---|---|---|---|---|---|
| 112.54–139.17 | ch2 | the chorus again, night and bigger: half-revealed creature with eye callouts in reveal and made | as chorus 1 | `chorus.ts` (variant `v = 1`) | as chorus 1 | as chorus 1 |
| 139.17–148.47 | drop2 tunnel | the corridor again (leans blue); the last lockup never punches through: the whole corridor funnels into one bone point, the period the bridge begins on | Grown, not crafted ×3 (142.35, 144.22, 146.08) | `drop.ts` · `updateTunnel` (`isD2`, `collapse`) | `DROP.tunnelRows`, `DROP.hud` | `BREACHES.drop2` |
| 148.47–159.58 | bridge hole | the sentence over an engraved grid sends threads of attention into its period; on "period" the dot collapses into a black hole; words orbit; the next line rises as a ring; the pangram is torn in | It gathers its thoughts on the period · Builds a world on the dot at the end · The quick brown fox jumps over the lazy dog | `bridge-hole.ts` · `HoleShot.setup/update/hud`; `heroes/singularity.ts` | – (the 3D words are the sung words) | `FADE_IN_FROM`, `FADE_IN_TO`, `HUD_IN`, `RS`, `GRADE`, `RING_PORTRAIT_SCALE` (9:16: the line-2 ring's type is set smaller so it arches inside the tall frame) |
| 159.58–160.55 | bridge stop | one huge ink dot on bone paper, perfectly still | (Stop.) | `bridge-stop.ts` · `StopShot` | – | `GRADE`, `DOT_R` |
| 160.55–165.95 | bridge sea | a sailing ship on an engraved ocean and a jet above, converging on SAME SHORE; x-ray of their cores on "Different" | A sailboat and a plane can reach the same shore · Different machines, a different core | `bridge-sea.ts` · `SeaShot`; `heroes/vessels.ts` | `BRIDGE.sea` | class fields `tLine` `tPlane` `tSame` `tDiff` `tCore`; `SEA_WIDE` (the wide's fov and look x per aspect: 9:16 wider so the ship's bow is in frame) |
| 165.95–169.70 | bridge theatre | a figure in one spotlight; masks snap on (plays / every / drunk) and it sways; on "Still" it rights itself; on "knows" the rack is named | An actor who plays every drunk in the bar · Still drives home sober, he knows who they are | `bridge-theatre.ts` · `TheatreShot`; `heroes/theatre.ts` | `BRIDGE.theatre` | `FB_PLAYS`, `FB_EVERY`, `FB_DRUNK`, `HOUSE_FILL` (the dim work light that keeps the velvet folds, the wings and the boards legible round the spot; it comes up with the spot on "actor"), `RACK_916` (9:16 only, after the whip: `fov`, a slow `push` along the lens with no pan, `lookX`, the callouts' `lead`; keeps THE FOOL and the smiley's callout inside the frame), class fields |
| 169.70–172.53 | bridge mask | the friendly mask, product-lit; pull back: it's held by a tentacle of the shoggoth; eyes open on "Doesn't"; it cracks on "friend" | Train it to talk like a friend all you like · Doesn't make it your friend | `bridge-mask.ts` · `MaskShot` | `BRIDGE.mask`, `SHARED.eyeLabels` | class fields `tTrain` `tDoesnt` `tFriend`; `SAMPLES_MASK` in `bridge.ts` (14 until "Doesn't") |

Bridge cuts are set in `bridge.ts` from line onsets:
- `stop` is "(Stop.)".
- `sea` is "(Stop.)" + `SEA_AFTER_STOP`.
- `theatre` is "An actor…" − `THEATRE_LEAD`.
- `mask` is "Train it…" − `MASK_LEAD`.

### Chorus 3, drop 3, outro

| time (s) | section / shot | on screen | lyric | file · function | copy | key constants |
|---|---|---|---|---|---|---|
| 172.53–198.31 | ch3 | the chorus at maximum: no "It talks"; colossal creature, all eleven eyes | as chorus 1 (no "It talks") | `chorus.ts` (variant `v = 2`) | as chorus 1 | `IT_LEAD_NO_PICKUP` |
| 198.31–215.00 | drop3 tower | the chant stacks into a tower: one ring of WE DON'T KNOW WHAT WE MADE per repetition, word by word; rings turn against each other; the shoggoth rises behind, one eye per chant | We don't know what we made ×9 (tier 0 slams in on the downbeat; then 198.96, 200.79, 202.63, 204.48, 206.34, 208.17, 210.66, 212.52) | `drop-tower.ts` · `Tower.setup/update/hud` | `TOWER.phrase`, `SHARED.eyeLabels` | `EYE_ORDER`, `GRADE`, `FALL_TIP` / `FALL_ROLL` (how a letter falls in: it tips back about its own baseline and barely rolls, so it never swings through its neighbours), `LAND_REBOUND` (lands on the ring below and rebounds up, never sinks into it) |
| 215.00–218.53 | drop3 tail | letters shake loose, turn into DNA (A C G T) and fall like sparks; fade | (backing chant) | `drop-tower.ts` · `update` (`dt > 0` branch) | `TOWER.dna` | `SPILL_NOT_BEFORE`, `SPILL_AFTER_FULL`, `SPILL_POP` / `SPILL_OUT` (each letter pops up and out first, so it clears the ring below before falling past it) |
| 218.53–221.32 | outro | the typewriter and lamp, tiny in the dark; "Nobody knows" types itself, no hands | Nobody knows | `outro.ts` · `buildStrikes`, `update` | `OUTRO.hud` | `FB_RET`, `RETURN_AFTER`, `GRADE` |
| 221.32–225.42 | outro | carriage return; the second "Nobody knows"; the camera settles on the m's column; end card from 224.52 | Nobody knows | `outro.ts` · `carriageX`, `hud` | `OUTRO.endCard` | `FB_L2`, `DESCENT_SMOOTH`, `DESCENT_SMOOTH_EASE` |
| 225.42–225.87 | outro | the last m glows blue, the only light left; the lamp goes out | (m) | `outro.ts` · `update` | `OUTRO.modelToken` | `FB_M`, `LAMP_OFF_AFTER_M` |

**Chorus shot times for ch2 and ch3.** Every cut keys off a word; see `shotAt()` in `chorus.ts`.

| shot | ch1 | ch2 | ch3 |
|---|---|---|---|
| burst | 41.22 | 112.54 | 172.53 |
| grown1 | 44.78 | 116.04 | 175.50 |
| city | 48.33 | 119.49 | 178.93 |
| reveal | 53.60 | 124.80 | 184.14 |
| write | 57.86 | 128.78 | 188.07 |
| grown2 | 59.58 | 130.91 | 190.24 |
| panel | 62.90 | 134.04 | 193.22 |
| made | 66.53 | 137.51 | 197.08 |
| ends | 68.08 | 139.17 | 198.31 |

## 3. Common edits

### 3.1 Change a label or readout
1. Search `copy.ts` for the visible text. Groups are in film order with the time each is on screen.
2. Edit the string. For a function such as `(n: string) => \`KEYSTROKE ${n}\``, edit the text around `${…}` and keep the slot. The section formats the number.
3. If the group is marked **SETUP**, reload the studio page; texture and geometry text is built once.
4. Check the **FIXED WIDTH** notes and the gotchas below, then re-render the moment (section 4).

### 3.2 Retime a hit
Hits key off word onsets, so first decide whether the *word* is wrong (3.7) or the *offset* is.
1. Find the shot in the table above. Its function holds expressions like `seg(t, Wt.wrong, Wt.wrong + 0.15)` or `hit(t, T.build + 0.05, 0.12)`. The number after the word is the lag in seconds (negative means "before the word").
2. Shot cuts:
   - pre1: `shotAt()`.
   - chorus: `shotAt()`.
   - bridge: `SEA_AFTER_STOP`, `THEATRE_LEAD`, `MASK_LEAD`.
   - intro: `T_C`, `T_C1`, `T_D`.
   - v2: `CUT_B_LEAD`.
   - drop: `PUNCH_AFTER`.
3. Re-render frames 0.1–0.3 s either side of the word, in both aspects.

### 3.3 Change a colour or grade
- Each section's base grade is a `GRADE` object at the top of its file. The chorus and pre1 apply theirs in `baseGrade()`; each chorus shot then adds flashes in its own `shot*` function.
- Per-shot extras (flashes, glitch, fades) sit at the end of `update` under `// ---- grade`.
- Colours of light and material are set in `update` (lamp uniforms `lamp.u*`, `atmo.mat.uniforms.u*`, material uniforms).
- House palette: bone `#ECE6D8`, Cherenkov `#3D7BFF`, signal red `#FF3B2F` (warnings only), HUD colours in `src/cinema/hud.ts` (shared: don't edit).

### 3.4 Change a camera move
Every section poses the camera with `cin.shot(pos, target, { fov, focus, aperture, roll })`:

| section | camera code |
|---|---|
| intro | `camB` and `camC` near the top of `intro.ts` (B offsets `B_OFF` / `B_OFF_P`), plus the A and D branches in `update` |
| v1 | `camAt()` in `v1.ts`, one inner function per shot (`s1`, `s2`, `s3`, `overview`, `cascade`, `relu`, then S7/S8) |
| pre1 | `pose()`, one `if (shot === …)` branch per shot (`pos`, `tgt`, `fov`, `aperture`, `roll`); the jump-cut setups are the `setups` array in the `'again'` branch |
| chorus | the bottom of each `shot*` function (`// camera`) |
| drop | `updateTunnel` (`// ---- camera`); tower: `Tower.update` (`// ---- camera`) |
| v2 | `update`, `// ---- camera ----`, one branch per shot |
| pre2 | `update`, `// ---- camera ----`; the canyon branch evaluates the camera on a shortened shutter (`CANYON_CAM_SHUTTER`) so the code stays readable |
| bridge | each shot class's `update` |
| outro | the `path([...])` at the end of `update` |

- Portrait (`cin.portrait`) usually widens the fov or pulls the camera back in the same place. Check both aspects.
- Keep moves eased. If a fast move ghosts, shorten the shutter (3.6) rather than adding samples.

### 3.5 Adjust lyric placement or theme for a shot
Each section's `lyrics(ctx, t)` returns the look of the read-along line (`src/cinema/kit/lyrics.ts`):
- `place`: `'high'`, `'low'` or 0..1 down the frame
- `x` and `align`
- `width`
- `theme`: `'night'`, `'paper'`, `'blue'` or `'red'`
- `scale`
- `mode`: `'quiet'` shrinks it when hero type already shows the words
- `pulse`

Lines take the look of the section that owns them, so a pickup pre-rolling under the previous shot already wears its own look.

| section | how its `lyrics()` look is set |
|---|---|
| v1 | switches `LYRIC_LEAD` (0.4 s) before each new line, but not before the line it replaces is sung out (`upEnd`, `zeroEnd`: the gaps after "Multiply 'em" and "Every negative" are shorter than the lead); 9:16 keeps "Every negative to zero" up with its neighbours (the read-along bounced top-bottom-top in one shot) |
| chorus | one placement; `quiet` during BUILD/GREW, GROWN and the panel |
| drop | `quiet` (the lockups and tiers spell the words) |
| v2, pre2, bridge | per shot |
| intro, outro | on the paper |

Change the returned object for the shot (it branches on the same shot times as the table). Don't move a line mid-shot: consecutive lines overlap in time.

### 3.6 Change samples or shutter
`samples` (sub-frames per frame) and `shutter` (fraction of a frame, default 0.5) are per section. Several grown sections set `section.samples` in `prepare` per shot:
- intro: `SAMPLES`, `SAMPLES_BASKET` (shot A's deep defocus), `SAMPLES_STRIKES`, `SAMPLES_TITLE`
- v1: `SAMPLES`, `SAMPLES_FIELD` (S1-S2's deep defocus), `SAMPLES_STACK`
- chorus: `SAMPLES`, `SAMPLES_REVEAL` (the reveal: its tentacles whip, so 20), `SAMPLES_SHOG`, `SAMPLES_SHOG_FULL`, chosen in `prepare` by shot
- bridge: the `samples` function in `bridge.ts` (`SAMPLES_HOLE`, `SAMPLES_MASK` 14: at 6 the mask's tentacle combed, `SAMPLES`)
- v2: `SAMPLES` (12)
- pre2: `SAMPLES` (14); the canyon camera alone uses `CANYON_CAM_SHUTTER` of the shutter

No grown section sets `shutter` yet. To shorten it for one shot, add `shutter: (ctx, t) => (inThatShot ? 0.25 : 0.5)` to the section (0.15–0.3 for whips and drops). Budget: about 1.2 s per frame at 1920×1080. The raymarched shoggoth shots are the expensive ones.

### 3.7 Fix a lyric word's timing
Never hand-edit the timing JSON. Follow [docs/06-sync.md](../../../../docs/06-sync.md):
1. Look at the stretch first:
   ```bash
   python3 tools/align/syncsheet.py --song grown-not-crafted --from 83 --to 86 --bars 2 --out /tmp/x.png
   ```
2. Add a manual anchor in `songs/03-grown-not-crafted/anchors.json`. Create it in the same format as `songs/01-easy-call/anchors.json`: `{ "section", "text", "words": [t or null, …], "why" }`; `nth` picks a repeated line, and `null` keeps the model's time. Each anchor must sit on visible syllable energy, and its `why` says so.
3. Re-run the aligner:
   ```bash
   python3 tools/align/analyze.py --song grown-not-crafted --audio songs/03-grown-not-crafted/audio/take1.wav --asr-prompt
   ```
4. Check it, and re-read the sync sheet (`songs/03-grown-not-crafted/work/syncsheet.png`):
   ```bash
   npx tsx tools/align/check-timing.ts grown-not-crafted
   ```
5. Copy `songs/03-grown-not-crafted/timing.json` to `public/timing/grown-not-crafted.json`, then re-render the moment. Every hit keyed to the word moves with it.

**The quick way for one word: [`sections/word-anchors.ts`](sections/word-anchors.ts).** It holds this film's word starts that the aligner got wrong, in the shape of `anchors.json`, and applies them to the film's clock before the first frame, so the hits and the read-along move together. Add a row; nothing else changes. It only reaches the film: the site's read-along reads `songs/03-grown-not-crafted/timing.json`, so a row there also belongs in `anchors.json` and the timing file (a shared file, the director's call; sweep 8's record has the patch).

Known exception: C-A-T-T-C-A (verse 2) is deliberately placed on straight eighths from bar 3 of the verse, because the aligner collapses the spelled letters. See `times()` in `v2.ts` and `LETTER_LEAD`.

### 3.8 Swap a fact
1. Check the brief's "Facts for the screen" and its drift list in [docs/book/03-grown-not-crafted.md](../../../../docs/book/03-grown-not-crafted.md).
2. Change the string or number in `copy.ts` and update its `src:` comment.
3. Watch the knock-on fact that appears in more than one place: **15 14 03** is in `V1.flaps` (glyphs and sequences) and `V1.slamDigits`.

## 4. Re-render a single moment

The dev server runs at http://127.0.0.1:5178 (`npm run dev`). `frames.ts` renders 1920×1080 by default; add `--w 1080 --h 1920` for the phone cut. It deletes its target PNGs first and retries if a hot reload interrupts it. Open the PNGs at full size.

| section | moment | 16:9 | 9:16 |
|---|---|---|---|
| intro | the model's m and the instrument | `npx tsx render/frames.ts --video grown-3d --at 4.10 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 4.10 --w 1080 --h 1920 --out /tmp/check-p` |
| v1 | the b cracks on "Wrong" | `npx tsx render/frames.ts --video grown-3d --at 24.80,25.90 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 24.80,25.90 --w 1080 --h 1920 --out /tmp/check-p` |
| pre1 | the data centre | `npx tsx render/frames.ts --video grown-3d --at 37.20 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 37.20 --w 1080 --h 1920 --out /tmp/check-p` |
| chorus | GROWN (ch1), the panel (ch2), the made stare (ch3) | `npx tsx render/frames.ts --video grown-3d --at 45.60,135.50,197.80 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 45.60,135.50,197.80 --w 1080 --h 1920 --out /tmp/check-p` |
| drop1/2 | a chop lockup; the funnel into the period | `npx tsx render/frames.ts --video grown-3d --at 72.20,148.10 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 72.20,148.10 --w 1080 --h 1920 --out /tmp/check-p` |
| v2 | the child on "wrong" | `npx tsx render/frames.ts --video grown-3d --at 86.40 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 86.40 --w 1080 --h 1920 --out /tmp/check-p` |
| pre2 | the threat through the glass; 0 results | `npx tsx render/frames.ts --video grown-3d --at 103.20,108.60 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 103.20,108.60 --w 1080 --h 1920 --out /tmp/check-p` |
| bridge | black hole, theatre, mask | `npx tsx render/frames.ts --video grown-3d --at 155.80,166.30,171.80 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 155.80,166.30,171.80 --w 1080 --h 1920 --out /tmp/check-p` |
| drop3 | the tower; the DNA tail | `npx tsx render/frames.ts --video grown-3d --at 211.00,216.50 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 211.00,216.50 --w 1080 --h 1920 --out /tmp/check-p` |
| outro | the end card and the last m | `npx tsx render/frames.ts --video grown-3d --at 225.50 --out /tmp/check` | `npx tsx render/frames.ts --video grown-3d --at 225.50 --w 1080 --h 1920 --out /tmp/check-p` |

- For motion, render a strip 1/12 s apart with `--sheet` (e.g. `--at 44.70,44.78,44.87,44.95,45.03,45.12 --sheet`).
- For a 4K check, add `--w 3840 --h 2160 --q '&spp=3'` (the hero plates' settings). A reveal frame then takes 10–25 s; see "4K and long frames" in section 6.
- `docs/img/bar/` holds approved frames to compare against (`003.40-typewriter-macro.jpg`, `045.60-grown-type.jpg`, …).

## 5. Release after an edit

**Document-only for agents:** don't release or deploy without the user's go-ahead. Every step below changes what the public sees.

1. **Commit**, then render from an isolated worktree at that commit, so ongoing work can't leak in:
   ```bash
   git worktree add --detach out/wt HEAD
   ```
   ```bash
   ln -s "$PWD/node_modules" out/wt/node_modules
   ```
   ```bash
   cd out/wt && npx vite build --outDir ../dist-rc --emptyOutDir
   ```
   ```bash
   npx vite preview --outDir ../dist-rc --port 5180 --strictPort --host 127.0.0.1
   ```
   Then, from `out/wt` in a second shell, render both aspects (each takes 10–20 minutes):
   ```bash
   npx tsx render/render.ts --video grown-3d --workers 2 --w 1920 --h 1080 --base http://127.0.0.1:5180 --crf 20 --maxrate 16M --audio public/audio/grown-not-crafted.m4a --out ../grown-3d_final_1920x1080.mp4
   ```
   ```bash
   npx tsx render/render.ts --video grown-3d --workers 2 --w 1080 --h 1920 --base http://127.0.0.1:5180 --crf 20 --maxrate 16M --audio public/audio/grown-not-crafted.m4a --out ../grown-3d_final_1080x1920.mp4
   ```
   `--audio` is required: the renderer would otherwise look for `public/audio/grown-3d.m4a`.
2. **Phone cuts** (under 30 MB, for sending). These write `_540p.mp4` and `_highlight.mp4` next to each render; 38 is the highlight start in seconds, 45 its length:
   ```bash
   bash render/phone.sh out/grown-3d_final_1920x1080.mp4 38 45
   ```
   ```bash
   bash render/phone.sh out/grown-3d_final_1080x1920.mp4 38 45
   ```
3. **HLS into a new versioned folder.** The live release is `r2-lyrics`; segments are cached as immutable, so never overwrite a live folder. Name the next one `r3-<what changed>`:
   ```bash
   bash render/hls.sh out/grown-3d_final_1920x1080.mp4 out/grown-3d_final_1080x1920.mp4 out/films-site/grown-not-crafted/r3-<what-changed>
   ```
4. **Fallback MP4s** (720p H.264, two-pass about 1250k, about 39 MB): regenerate `public/films/grown-not-crafted-720p.mp4` and `public/films/grown-not-crafted-720x1280.mp4` from the new renders (docs/11-editing.md, step 4). The folder is gitignored.
5. **Deploy the films to Cloudflare Pages.** `out/films-site` must still contain every live release folder, because a Pages deploy replaces the whole site. Today that means `grown-not-crafted/r2-lyrics` (until the catalog stops pointing at it), the new `r3-…`, and `easy-call/r1`. Never pass `--force`.
   ```bash
   npx wrangler pages deploy out/films-site --project-name iabied-films --branch main
   ```
   Then check that `https://iabied-films.pages.dev/grown-not-crafted/r3-<what-changed>/landscape/master.m3u8` (and `portrait`) return 200.
6. **Point the catalog at it.** In `src/content/catalog.ts`, on song `grown-not-crafted`, change `film.landscape` and `film.portrait` from `…/grown-not-crafted/r2-lyrics/…` to `…/r3-<what-changed>/…`. Keep `score: 'grown-3d'`. Commit and push.
7. **Deploy the site to Vercel:**
   ```bash
   bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes
   ```
8. **Verify** that https://iabied-musical.vercel.app plays the new version in both orientations, then remove the worktree:
   ```bash
   git worktree remove out/wt
   ```

## 6. Gotchas

- **Hard cuts inside a section must be registered (one-shot cut frames).** A frame averages its sub-frames across the shutter, so a cut that falls inside it would blend two shots into a one-frame dissolve. Each section holds its sub-frames on the output frame's side of its cuts with [`sections/cutlock.ts`](sections/cutlock.ts): the chorus and pre1 bisect their `shotAt()` (pre1's `cutKey()` adds the time-lapse jump cuts), while intro (`tB`), v2, pre2 and the sea (`tDiff`) list their cut times at the top of `update`. **If you add a hard cut, add it there**, or that cut's frame may show both shots. The bridge already picks its shot on `sub.frameT`; the drops and the outro have no inside cuts.
- **Smoothed camera paths.** The intro crane and the outro descent are averaged over a short window by [`sections/camsmooth.ts`](sections/camsmooth.ts) (`CRANE_SMOOTH`, `DESCENT_SMOOTH`), because `path()` runs each Catmull-Rom segment at its own speed and the speed stepped where segments join. Edit the path points as before; the smoothing follows.
- **Per-id shared state.** `ch1`, `ch2` and `ch3` are one module with one world:
  - Anything you change in `buildWorld` (meshes, text, materials) changes all three choruses. Branch on `V(ctx.id)` (0, 1, 2) to vary one.
  - Times are cached per id in `timesCache`.
  - `drop1` and `drop2` share `drop.ts` with one state each; `drop3` is the tower.
  - `section.samples` is a module field that `prepare` rewrites every frame, so set samples there, not in `setup`.
  - `intro`, `v1` and `outro` share the lamp uniforms in `intro-look.ts`. Each poses them fully every sub-frame, so a change in one section's lamp code doesn't leak, but a change to `intro-look.ts` hits all three.
- **The typewriter's frame of reference.** The platen and paper stay put; the typebars, slugs, card scale and the whole body (`TypewriterBody.group`: keys, frames, spools, rail) ride `Typewriter.carriage`, which steps with each letter. Anything that belongs to the platen must go in `Typewriter.group` instead: the chrome return lever is `TypewriterBody.lever`, added there by `intro.ts` and `outro.ts` (on the carriage it slid through the platen knob as a line was typed).
- **The 30 s setup timeout.** Each section's `setup` must finish within 30 s (`song.ts`), or that section renders as a red error line. Big extrusions (the drop tunnel, the tower, 0 LINES, the intro title), long corpus or canyon text, and new fonts all add setup time. Render a frame right after a big text change to make sure.
- **Canvas-texture and geometry text only refreshes on setup.** Reload the page after editing anything marked SETUP in `copy.ts`. Some atlases also cache at module level (`flapAtlas`, `glyphAtlas`, `corpusTexture`). This covers:
  - the flap faces, the corpus, keycaps and typebar slugs
  - the "not crafted" plate
  - the canyon code
  - every 3D or extruded word: the title, the digits, the b, BUILD/GREW, GROWN, the panel, the code, the tunnel rows, the chat, the threat, the terminal, 0 LINES, SAME SHORE, the tower
- **Text that must fit a fixed width or count:**
  - **Fixed box:** `INTRO.crane.lineChip` (150 px chip).
  - **Flap faces:** at most two characters per flap (`V1.flaps.glyphs`), and every string in `V1.flaps.sequences` must also be in `glyphs`. Each face's cap band is centred on the card's split by the face's measured cap height (`flapAtlas`, v1-flap.ts; until 2026-10-30 a fixed 0.36 em set them ~10 px high). Check: `npx tsx tools/mvqa/textfit.mts --base <dev server> --flaps --video grown-3d`.
  - **Glass panel:** `CHORUS.panel.rows` must fit the glass, 6.4 units wide (4.3 in 9:16 at a smaller size); rows tick on five sung words.
  - **Chat:** bubbles wrap at a fixed width.
  - **Counts tied to the picture or the song:**

    | copy entry | count | tied to |
    |---|---|---|
    | `V1.cards.letters` | 3 | cards |
    | `CHORUS.panel.rows` | 5 | ticks |
    | `V2.basePairs.top` / `bottom` | 6 letters each | sung eighths |
    | `PRE2.threat` | 4 phrases | panes and sung hits (sizes in `PH_SIZE`) |
    | `BRIDGE.theatre.masks` | 6 | rack; the first three are worn, the last is the friendly one |
    | `BRIDGE.mask.persona` | 4 rows | |
    | `SHARED.eyeLabels` | keyed by eye index (0–10) | the shoggoth hero's `EYES`; an eye without an entry gets no callout |

  - **Typewriter:** every typed letter must have a typebar in `INTRO.typewriter.typebarSlugs`.
  - **Portrait end card:** `OUTRO.endCard.titlePortrait` is the title split over two lines.
- **The shoggoth is a shared hero** (`src/cinema/heroes/shoggoth.ts`; also used by a look-dev lab). The grown sections label its eyes only from `SHARED.eyeLabels` (keyed by eye index); the hero's own labels are never shown. Don't edit the hero for wording.
- **HUD letter spacing carries over between frames.** `kit/lyrics.ts` sets `letterSpacing` on the HUD canvas outside a save/restore, and `Cinema.begin()` doesn't reset it. So a frame's HUD text spacing depends on the frame rendered just before it. A still rendered on its own can differ by a pixel or two from the same frame in the film. When comparing stills before and after an edit, render the same list of times in the same order. This is a shared-kit issue, reported, not a grown bug.
- **Small GPU noise.** Re-rendering the same frame can differ by a few pixels at one or two levels out of 255 (PSNR above 80 dB). Anything visible is a real change.
- **4K and long frames.** The raymarched creature is the expensive part of this film. With `spp=3` (what `tools/trailer/plates.ts` renders) a ch2 reveal frame is 60 sub-frames of it: 3–7 s of GPU per frame at 1080p, 10–25 s at 3840×2160.
  - Until 2026-10-29, any frame past about 5 s of GPU work came back pure black or as a copy of the previous frame, at any size, and the page could then hang. `__grab` read the canvas while the GPU was still drawing it, so Chrome's readback waited on the GPU, and macOS aborts GPU work that has kept something waiting for about 5 s. Chrome reports nothing: no GL error, no context loss.
  - The fix is in the studio page, not in this film: `__grab` (`grabWhenDrawn` and `gpuDone` in `studio/main.ts`) now waits for the GPU to finish before it reads. Same pixels as before; 4K renders frame after frame.
  - The homepage hero's two Grown plates (`creature` at 126.6 and `smiley` at 170.0 in `tools/trailer/hero.json`) render at 3840×2160 and 1440×2560 through `tools/trailer/plates.ts` as they are.
  - Scaled down to 1080p, a 4K frame is the film's frame. Two things in the shared renderer are sized in pixels, so they differ at 4K in every film: the bloom (seven mip levels at any size) reaches half as far across the frame, and the grain is finer. The bloom shows most on the ch3 burst at 172.53, the last frames of the `smiley` plate. With bloom and grain off, the 4K and 1080p frames match (PSNR 34–45 dB).
  - If black or repeated frames ever come back, look for the timeout in the system log: `/usr/bin/log show --last 10m --predicate 'eventMessage CONTAINS "kIOGPUCommandBuffer"'` ("Caused GPU Timeout Error", then "Ignored (for causing prior/excessive GPU errors)").
