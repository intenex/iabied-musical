# pixar-anim: the rest of June and Felix's animation (resume note)

**State on 2026-10-31:** the RESUME HERE below is round 1's (branch `anim-r1`). That round is merged into main (fe6b6b7b) and live in book-film release 2 (de3dbf51). Round 2 is branch `anim-r2`, and its RESUME HERE lands above round 1's when it merges. Until then, read it on the branch: `git show origin/anim-r2:docs/progress/show-notes/pixar/pixar-anim.md`.

The user (2026-10-29), after the mouths: "also raise the rest of their animation toward Toy Story or Moana 2". The items are
[docs/research/lipsync-pro.md](../../../research/lipsync-pro.md) §4 "Beyond the mouth": overlap, weight, moving holds, hands
and two-shots. The standard is the user's verdict in [../../pixar.md](../../pixar.md): calm, natural, appealing; felt rather
than noticed; never bigger, busier or uncanny; every earlier fix stays.

## RESUME HERE (round 2, 2026-10-31, branch `anim-r2` from origin/main 586b6482; nothing merged, released or deployed)

**State at the checkpoint (2026-10-31 ~22:40 JST):** landed on the branch, each behind its switch and verified: `fvhiss`,
`hiatus`, `breathtalk`, `otheraim`, `cheatwalk` (items 1, 2, 5, 6, 7 below). Parked as patches with their diagnosis: 20's
June whip at 4.20 (`patches/anim2-cheat-still.patch`) and 20's Felix snap at 0.63 (`patches/anim2-glance-back.patch`).
Proven: all switches off = main (lips 45,907 frames; bodies 36/36 films 16:9 + 01/06/20 9:16). Window QA at HEAD clean
but for one 9:16 glass occluder (accepted class). **The exact next step:** the director's look at the clips listed under
each item (out/review/anim-r2-*); then the release recipe (pixar-release.md / pixar-keeper.md: freeze at anim-r2 merged
into main, the full finalqa5 of all 36 films against the live release 2 + qadiff, the camera finaldiff and re-pin (breath
and the cheat cap move heads mm-cm), 1080p renders, release.sh). To verify a switch: `&toyoff=<name>` in a page (node
`TOY_OFF=<name>`), `animr2` for all of round 2; lips `npx tsx tools/toyface/lipstrace.mts <tree> <out.json>` +
`python3 tools/toyface/lipsdiff.py`, bodies `bash tools/toyanim/probeall.sh` + `python3 tools/toyanim/animdiff.py`.

The ask (the user, 2026-10-31): "fix up the June and Felix animations in every way you can": the parked lip and body items
from release 2's QA, then small feature-quality touches (breath tied to speech, eyes on thought changes, listeners), each
behind its own switch, judged by eye at full size. A later session releases it through the keeper's gates
([pixar-release.md](pixar-release.md): freeze, QA vs live, finaldiff, re-pin, 1080p renders, release.sh).

**Where:** branch `anim-r2` (from origin/main 586b6482), pushed after every step. Its worktree `out/wt-anim-r2` (node_modules,
public/.cache, assets/models, ref/book, ref/styles linked from the main tree), the proof trees `out/wt-anim-r2-probe` (the
commit under test, :5434) and `out/wt-anim-r2-ref` (origin/main, :5431) and the dev vite :5430 (tools/i18n/vite.norld.config.ts
with its own cache dir) were all removed at the wrap, with the scratch: to go on, `git worktree add out/wt-anim-r2 anim-r2`
and link those five again (tools/toyqa/env.sh `toyqa_wt` does node_modules and the models). The evidence that stays is the
clips in out/review/anim-r2-* and the numbers here.

**Switches** (anim.ts `anim2On`; `&toyoff=a,b` in a page, `TOY_OFF=a,b` in node; `animr2` = all of round 2 off = main as
released, and `animr1` turns them off with round 1's):
| item | switch | where |
|---|---|---|
| a word's first vowel after its F/V starts where the voice starts it (the bite holds through the hiss) | `fvhiss` | lipsync.ts FV_HISS, fitWord's `fvK` |
| two vowels side by side said as two syllables where the voice does | `hiatus` | lipsync.ts HIATUS, hiatusOf; speechalign.mts ALT.H / ALT.HS |
| the chest and shoulders breathe in before each phrase and out through it | `breathtalk` | perform.ts BREATH_TALK, speechPhrases, breathAt |
| a gesture aims at someone not yet posed by their estimated head, not their mark | `otheraim` | perform.ts OTHER_EST (targetPoint) |
| walking, the lens cheat stops short of the head's behind-fade | `cheatwalk` | perform.ts CHEAT_WALK (pointOf's cheat) |

**The items:**
1. **Felix's "Fine." (`fvhiss`).** The voice (01, clean clip in scene time, 10 ms frames): Felix's sigh, then the "f" hiss
   82.15-82.38 and the voiced "ai" from 82.383. The mouth (lipsch): the bite full from 82.08, let go 82.22-82.31 and the
   jaw open (0.8) by 82.25, an "ah" over 0.15 s of "fff". The warp (fitWord) runs a word's onset straight to its first
   syllable's energy peak (82.46), so the vowel started at 82.32 where the voice starts it at 82.40 (the generator's vowel
   anchor, which SPEECH_VOWEL only ever uses to lengthen). Now an F/V word's first vowel takes that anchor also when it's
   later (keeping half the vowel's warped length): the bite holds to 82.30, is half let go at 82.35 and gone at 82.383, the
   voice's voicing. The bite's half-release before the voice's voicing (fvscope, every word-initial bite): 01 Fine. 0.117 ->
   0.038 s, 10 fable. 0.087 -> 0.037, 07 first. 0.074 -> 0.049, 02 Find 0.065 -> 0.040, 04 finds 0.061 -> 0.036, 09 Fine.
   0.058 -> 0.037; 25 words change, all within a frame of the design's lead (the F/V key leads by 0.065 + STUDIO's 0.033).
   Mouth strip at full size (frames 82.17-82.43 of the clip pair): before, the open "ah" at 82.27-82.30 while the voice hisses; after, the
   upper teeth on the lower lip through 82.30, opening into the "ai" at 82.37-82.40. Clip:
   `out/review/anim-r2-fvhiss-book-01-81.8-82.9-land-{before,after,pair}.mp4` (1920x1080, lipspair FULL=1).
2. **Two vowels as two syllables (`hiatus`).** cmuaudit's hiatus words: nuclear x3, whoever x2, liar, idiot, layer,
   Obviously, unfalsifiable. The generator now fits the split word to the voice's own peaks as an alternative fit (ALT.H
   100000 + the word's index; ALT.HS 110000 with a syllabic consonant), read only with the switch on; speech-align.ts gained
   only those six keys (every existing fit byte for byte, checked by parsing old and new). The voice gives the split its own
   peaks in 6 of the 10: whoever (01, 17), liar (13~ai-checks-ai), idiot (15), nuclear (17~china), layer (18); Obviously
   (01), unfalsifiable (09) and nuclear in 18 and 18~enforce say it without the extra peak and stay as they were. With the
   split, each syllable gets the dictionary's vowel and stress (PHONES, STRESS's hand list): "liar" was "leer" (one I key)
   and is "LIE-er" (A, I, then the R vowel, two jaw beats 0.81 and 0.35); "nuclear" was "NAH-clear" and is "NOO-klee-er";
   "idiot" gets its "ee" before the "uh". Clips (1920x1080 lipspair, the mouth enlarged):
   `out/review/anim-r2-hiatus-book-17~china-9.2-10.2-land-pair.mp4`, `-book-13~ai-checks-ai-8.9-9.9-land-pair.mp4`,
   `-book-15-59.2-60.1-land-pair.mp4` (and their -before/-after).
3. **20 at 4.20, June's head whip (PARKED, `patches/anim2-cheat-still.patch`).** In the curtain call June sits watching Ada
   (her look ADA 1.0-7.0) as Ada leaves behind her chair. The eye-line cheat (EYE_CHEAT 0.35 in the establish) lerps the look
   toward the lens in space; with Ada walking round close behind June and the lens on her other side, the cheat turned the
   look 77-179 deg and its point came within 0.26 m of her eyes. At 4.1-4.27 CHEAT_BACK's cap let go of a 1.5 rad cheat as
   Ada's true bearing fell through CHEAT_BACK.behind, the cheated bearing moved 8 rad/s, and LOOK_BACK's band turned that
   into a 3.9 rad swing of the held point in three frames (63 + 74 deg at 4.20, both aspects); at 4.617 the lerped point
   passed through her head and the cap released, 140 deg back in one frame. The patch's CHEAT_STILL (still, the cheat lets
   go of someone walking within 1.4-2 m where the lerp's point comes near the eyes or they're round behind) makes it one
   turn from her right shoulder to her left at 3.8-4.1 (LOOK_BACK's band at Ada's pace, peak 23 rad/s for ~10 ms), with
   GLANCE_REACH (the GLANCE lens limit compared the head's reach-held look with the bare look unheld: a 6.9 deg step in
   0.5 ms at 4.068 once the cheat was gone). Parked because its "round behind" test also lets go of the cheat that keeps a
   seated watcher's face to the lens as the other walks in behind them: Felix's head turned away, blurred, as June walked
   in, 01 at 1.33 (frames of 01 1.33, 04 1.0, 08 1.67, 16 6.67 with and without); broader versions turned faces away in 04 1.0, 08 1.7, 16 6.7 and changed looks in
   14 of 36 films; without the "behind" test the 4.20 whip stays. Next try in the patch header (the cheat as a turn round
   the front for a target behind, or LOOK_BACK's band eased by the target's angular speed). Clips of the parked option:
   `out/review/anim-r2-cheatstill-book-20-2.8-5.6-{land,port}.mp4` (before | the patch, at cad61788).
4. **20 at 0.63, Felix's "teleport at the door" (PARKED, `patches/anim2-glance-back.patch`).** The head turns 69 deg in a
   frame as he sets off for the door. GLANCE's limit on the head (the face no further from the lens than the bare look) is
   measured unwrapped; with his back to the lens (rB -2.6..-3.1 rad) the glance to the door handle counts as "away" and is
   held off until the walk's turn carries the bare look across straight away from the lens, then let through in one frame.
   Letting the limit go near straight-away (GLANCE_BACK, in the patch) moved the whip to 0.45-0.52 (75 deg in four frames):
   the raw head look itself sweeps 178 deg in 0.13 s there (LOOK_BACK's walk take-down and the null look turning with the
   body under the eased chain). The patch's header has the diagnosis and the next try.
5. **01 at 36.33, Felix's hand at the 9:16 frame's edge (`otheraim`).** Not the framing: his right hand jumped 8.5 cm in
   1/120 s at 36.31 (both aspects; at 30 fps inside one frame), at the bottom edge of the 9:16 OTS on June. The cast is posed
   one by one, so the first one's gestures aim at the others before their bodies exist, at their state's mark or seat; as
   June's sit was cued at 36.31 (her line's end), the point his "You quit?" offer aimed at went from where she stood at the
   box to her chair 0.9 m away. Aimed at the Blocking's estimate of her head (approxHeadPure) his hand's largest step there
   is 1.2 cm per 1/120 s, and it reaches toward where she is. Clips: `out/review/anim-r2-otheraim-book-01-35.6-37.0-{port,land}.mp4`.
6. **06's walk-away face (`cheatwalk`).** Felix walks to June at the window on his line, his back to the establish's lens.
   CHEAT_BACK's cap and lens fade are let go of through a walk (they swept in a frame as a walker's body turned), so the
   cheat turned his look 92 deg toward the lens behind him, 120-152 deg from his front, and the rig's behind-fade
   (BEHIND_FADE.walk 2.5 rad) turned his head back to the front: the back of his head to the lens, 141 deg from it at 1.6
   (the release QA's face-away). Walking, the cheated look on someone in front (the true look under 1.5-1.9 rad round) is
   now held to 2.1 rad from the front: his face 93-112 deg from the lens through 1.0-1.7, a lost profile, and his head's
   fastest turn there 173 deg/s (662). Its own scope run (on against `&toyoff=cheatwalk`, 16:9, 3 fps, at e9ab6121) changed
   06, 08 (Felix 3.7 cm of the face point at 14.0, not looked at), 15 (2 mm) and 13: June at 2.6-3.4 walking with Felix
   crossing behind her, where the cap flipped her head shoulder to shoulder at 1,400 deg/s; hence the "in front" condition
   (5616a030): 13 and 08 (13-15 s) are now identical to cheatwalk off; 06 keeps its fix. Tried first and dropped: fading the cheat out through such a walk (the
   way's direction against the lens): no cheat at all turned his head to June, 133-146 deg from the lens at 1.0-1.4.
   Clips: `out/review/anim-r2-cheatwalk-book-06-0.4-2.4-{land,port}.mp4`.
7. **Breath tied to speech (`breathtalk`).** The chest and shoulders (body.breath) were a fixed 3.6 s sine straight through
   the lines. Each phrase (a line's words up to a 0.6 s pause, where acting's BREATH parts the lips and lifts the head) now
   breathes in over the 0.45 s before its first word (a short phrase to 0.7, deeper by 0.15 a second, at most 1.25: past the
   resting cycle's top for a long one), out to 0.1 by its end, and back to the resting cycle over 0.8 s. Subtle by design:
   Felix's shoulders differ from the old cycle by at most 2 mm through 01 79-90 (the breath's whole range is a 0.03 rad
   clavicle roll and chest pitch). Clip: `out/review/anim-r2-breath-book-01-81.0-85.0-land.mp4`; at 1280 px a side it
   doesn't read, by design. If the director wants it seen, BREATH_TALK.deep 1.6 is the lever.
8. **Eyes on thought changes, listeners: not changed.** acting.ts already blinks on line starts, sentence ends, thought cuts,
   pauses, reactions and breaths (BLINK), darts the eyes between the other's (DART), cuts them away and back in pauses
   (LIFE), and gives the listener nods, brow flashes and a building smile on the speaker's beats (NOD, BROW_FLASH,
   SMILE_BUILD, reacts); a listener that moves on a clock is what the user rejected in run 4. No change found that wasn't
   either already there or busier.

**Proofs and QA (2026-10-31):**
- **Off = main.** The lips: lipstrace + lipsdiff, every channel of every speaker of the 37 timing files at 30 fps (45,907
  frames), `TOY_OFF=animr2` against origin/main 586b6482: IDENTICAL (checked after fvhiss, hiatus and again at HEAD). The
  bodies: probeall + animdiff (every joint, head and face point, follow-through turn, face channel and the camera) of all 36
  book films at 3 fps in 16:9, the branch at cad61788 with `&toyoff=animr2` (:5434) against main (:5431): 36 of 36
  IDENTICAL; in 9:16 01, 06 and 20 at HEAD (see below). Every round-2 path is gated on its anim2On switch, so the switches
  removed since cad61788 (cheatstill, glancereach) and cheatwalk's after it don't touch the off state.
- **Window QA** (render/toy-qa.ts, every kind, the continuity and skin passes in both aspects and the 9:16 scan, all on
  against `&toyoff=animr2`, qadiff): the lips' windows (01 80.5-86.5, 17~china 9.0-10.4, 13~ai-checks-ai 8.7-10.1, 15
  59.0-60.4): nothing new or worse, no face record (teeth, lids, lips). 01 35.5-37.2 (otheraim): jump 2 -> 0 (the hand), one
  NEW 9:16 occluder, the glass on 2.8% of the frame in Felix's single at 36.50-36.62 (the class release 2 accepted); the same
  at HEAD. 06 0.3-2.6 at HEAD (cheatwalk): nothing new; the face-away record stays (the walk is away from the lens) but its
  worst goes 142 -> 111 deg (16:9) and 133 -> 108 (9:16) at 1.57. By eye at full size (frames of 06 1.3 and 1.55, both
  aspects, cheatwalk off | on): at 1.55 the back of his head -> his cheek and eye in a lost profile toward June.
- **Scope** (all on against off, 36 films 16:9 at 3 fps, at cad61788 with cheatstill still in): the lips' words, every
  speaking frame by mm (breath), the first-posed actor's aimed gestures by <= 1 cm (otheraim; 01 36.3-37.3 16.8 cm, the
  intended reach), and head turns of 8-29 cm of the face point in 01, 04, 05, 06, 08, 09, 10, 13, 14, 15, 16, 20, plus a
  camera change in 14 at 12.67: those were cheatstill's (frames: it turned faces from the lens), since parked. At HEAD the
  body changes are the breath (mm, every speaking frame), otheraim (<= 1 cm but 01's reach) and cheatwalk (06's walk; see
  item 6); the release's full finalqa5 + finaldiff of all 36 films is the check of that.

**Next:** the director's look at the clips (each item's above); then the release recipe (freeze, the full QA of every film against the live
release, the camera finaldiff and re-pin: the breath and the cheats move heads by mm-cm, so expect small framing moves),
renders at 1080p, release.sh. Parked for later: 20 at 0.63 (the patch), 20's June turn at 3.8 (one fast turn, LOOK_BACK's
band), 20 7.55 and 8.33-8.85 (Felix's door close and walk to the window: 24-36 deg steps in a frame, on main, not looked at).

## Round 1, runs 2-3 (2026-10-30, branch `anim-r1`, merged to main and released as release 2)

**Run 3, the director's calls** (main merges anim-r1 after the current book release renders, for a second book release):
- **Felix keeps main's deeper dip** (`weight`: WALK_RISE.downOf, 97cc4413): the rise stays, the dip after contact is main's
  3.6 cm for him; June and Ada keep the 2.6 cm. The shirt speck at 20 0.90 is gone (0.83-0.97 at 1080p, the speck scan 0).
  His per-step head swing, main -> now: 20's first walk 2.6 -> 4.1 cm (largest 4.4 -> 5.3), 08 12.8 2.5 -> 3.9, 15 10.8 2.8 ->
  3.6, 06 3.6 -> 4.7 (the capped stride; its largest swing, the lunge's, 7.8 -> 8.2 with the start), 20's entrance 3.6 -> 5.0;
  the head's fastest vertical move 0.71-1.69 m/s on main -> 0.71-1.09 now (no jolt). June's walk-in (run 1): 3.5 -> 4.4 cm.
  By eye (clips `anim-r1-felixwalk-book-15-10.4-12.4-land`, `-book-20-0.4-2.0-land`, `-book-08-12.5-14.2-land`, main's walk |
  now): a step that rises over the stance leg, calm, no lunge or bob.
- **15 at 11.0, the thumb in the trouser leg**: Felix's swinging hand passes his thigh with the wrist 12.3 cm from the thigh's
  axis on main and on the branch alike (the QA flags it or not by a few px of the view). New switch `walkhand` (perform.ts
  WALK_HAND): his walking hands swing 1.2 cm (at S 1.45, by the walk's carriage) further out: 13.3 cm. The item is gone.
- **Merged origin/main f5645fb4** at cd2b90b1, then 890ad6b1 (site and i18n only; no conflicts). Identity, every switch off against main (05cdb7fd on a reference
  vite; f5645fb4 adds only src/i18n): 74 of 74 IDENTICAL (37 films x 2 aspects, 10 fps).
- **QA of every walk of Felix's** (main's probes: 03, 04, 05, 06, 08 x3, 09, 10, 13 x2, 15 x3, 20 x3; 16 windows, every kind,
  both aspects, every switch on against all off in the same window; `<S>/r3/qa10`): 20's speck, its 3.5 upper-arm line and a
  penetration gone; June's 20 4.20 head-whip and the 0.63 teleport (main's); 06's face-away a step later in the turn; 13's
  June lines at 0.60 and 1.90 (run 1's); two "jumps" of Felix's right elbow off screen in 9:16, 2 cm in a frame and slower
  than its neighbours: 09 at 1.87 (walkhand; at 60 fps the elbow there runs 0.8-1.9 m/s on main too, a gesture through the
  walk) and 15 at 11.87 (with walkhand and weight off too). Nothing else.

**Where:** worktree `out/wt-anim` on `anim-r1`, origin/main 969ef922 (lips-r2) merged in at 6f490805 (no conflicts: main
touched none of the branch's files; origin/main has moved on since, 05cdb7fd still merges cleanly). The identity proof used a
reference worktree at 969ef922 on vite :5301, removed after. Both vites are stopped; to probe or render again: in `out/wt-anim`,
`npx vite --host 127.0.0.1 --port 5300 --strictPort` (main for a comparison: the branch with `&toyoff=animr1`, proven identical).
Don't edit `src/` while a probe, QA or clip runs on that vite: it reloads the page and the run dies or mixes code (it cost a
rerun in run 2). `<S>` as below.

**Switches** (anim.ts `animOn`; `&toyoff=a,b`, `TOY_OFF=a,b`; `animr1` = all off): run 1's six (table below) and run 2's:
| item | switch | where |
|---|---|---|
| no stride longer than the legs allow | `stride` | perform.ts STRIDE_CAP (gait's step count) |
| the cheeks' follow-through calm: a stiffer, damped spring, a soft ceiling | `fleshcalm` | follow.ts FLESH_CALM, face.ts FLESH_SOFT, character.ts fleshLag |
| the acting's word-timed accents on the voice's word times | `voicewords` | acting.ts VOICE_WORDS, wordTimes; perform.ts (jabs, reading look, GLANCE_CLIP) |
| Felix's walking hands a little clear of his trouser legs (run 3) | `walkhand` | perform.ts WALK_HAND, walkArms |

And with `holdlife` or `overlap` on, the flesh's lag is measured on the head as asked (character.ts fleshLag on
headTargetMatrix): the follow-through's samples are posed without the trailing layers, so the trail itself read as a lag (2.6 mm,
0.4 of fleshY, in 01's seated close). 7333f1fc.

**Landed in run 2** (each pushed): d34c49d5 stride; 7333f1fc the flesh on the head as asked; e03a2685 fleshcalm; 6f490805 merge
of main 969ef922; 579f9361 probeall FPS; e4f0a664 voicewords; ce4adeb1 voicewords keeps its random choices (seeds on the line's
times) + tools/toyanim actplan.mts and actdiff.py.

**5. Stride (`stride`).** gait's step count rounds the walk's length by a nominal step (`round(L / stepLen)`), so a short walk
rounded down to two or three steps took strides as long as the leg and the hips sank to keep both feet in reach. STRIDE_CAP
k 0.8: a step is never longer than 0.8 of thigh and shin (Felix 0.61 m, June 0.58); such a walk takes one step more. Scope (every
film, stride on against off, 10 fps): 3 of 37 films change, all others IDENTICAL; June's walks never reach the cap.
| walk | deepest head dip under standing | widest stance |
|---|---|---|
| 06 Felix to the window 0.8-2.0 | 15.0 -> 8.5 cm | 74.5 -> 53.4 cm |
| 20 Felix in at the door 3.0-3.8 | 14.2 -> 7.9 cm | 74.1 -> 53.0 cm |
| 20 Ada 0.5-1.6 | 6.4 -> 4.4 cm | 40.8 -> 31.4 cm |
| 20 Ada 3.4-7.4 | 7.0 -> 6.3 cm | 44.0 -> 41.0 cm |
| 19 Ada 58.5-59.5 | 6.5 -> 4.6 cm | 40.7 -> 32.2 cm |
Felix's highest head through the walk 5.8 -> 1.1 cm under standing in 06 (4.6 -> 1.3 in 20), the stance knee as the other
foot passes 39 -> 28 deg (standing is ~20). By eye (the clips, both aspects): a step, not a lunge.

**6. The cheeks' follow-through (`fleshcalm`).** On main the flesh is a 2.8 Hz spring at zeta 0.35 read through a hard clamp
(FLESH_LAG 150 a metre, at most 1 = 5 mm). A walk's steps (June's walk-in steps ~4 a second, her head bobbing 3 cm) drive it
past resonance: the lag runs to 3-5 cm, fleshY sits at +1 or -1 in 33 of 49 frames of 01's walk-in and flips between them in
a frame (10 mm of cheek, jowl and mouth corner). At full size (01 2.1-2.6, June's face ~350 px wide; `<S>/fl/lowface.jpg`,
main | calm | none) the +1 frames puff the cheek over the mouth's corner and the -1 frames drop it, against the render without
flesh the jaw line moves 1-2 px and the shading 6-8 levels (p99), every half step: a bounce, and the face critic's "5 mm jowl
bounce" in June's laugh (19 50.4) is the same thing. Calm: a 6 Hz spring at 0.6 (a cheek rides its skull and settles without
ringing) through 0.3 x tanh(150 x lag / 0.3). Measured on the study's windows (`<S>/fl/set-main`, `set-b`):
| moment | main: max fleshY, most in a frame | calm |
|---|---|---|
| 01 walk-in (June) | 1.00 (5 mm), 2.00 (10 mm) | 0.30 (1.5 mm), 0.59 (2.9 mm) |
| 13 walk (June / Felix) | 1.00, 2.00 / 1.00, 1.51 | 0.30, 0.60 / 0.30, 0.39 |
| 14 OTS walk (June) | 1.00, 2.00 | 0.30, 0.59 |
| 16 7.4-10.4 (June's walk and sit) | 1.00, 1.97 | 0.30, 0.54 |
| laughs: 01 30.6 June, 19 50.2 June, 01 89.2 Felix | 1.00, 1.00, 1.00 | 0.27, 0.27, 0.29 |
| 01 39-45 June's seated close | 0.83 | 0.16 |
Small, not gone: a nod still lifts the cheeks ~0.15 (0.7 mm), a laugh's "ha" 1.3 mm.

**7. The acting on the voice's word times (`voicewords`).** lips-r2 moved 433 of 2,979 words onto the span the voice says them
in (lipsync.ts voiceWordSpans, WORD_SPAN); the mouths moved, the acting didn't: 39 words start over 0.3 s off the voice and 64
are off at an end (tools/toyanim/voicewords.mts lists them: "So," 09~speed-limits 0.99 s late, "Honestly?" 16~the-number 0.53,
June's two "Whatever"s in 10 0.31 and 0.40, "center." 18~enforce 0.44). With it on, acting.ts `wordTimes` gives each word as
the voice says it: wordsOf's start and end, STRESS_TIME's syllable (at the same share of the word) and the gaps; the tag
affects' starts, the breaths before a line, the eye darts' snap, POINT_HOLD's jabs, the reading look and GLANCE_CLIP read it
too. Kept: the words' stress (wordStress, so the jaw and the acting accent the same words) and every random choice, seeded on
the line's own times (Word s0/s1, Stroke sS): the voice moves a word's nod, flash and stroke, it doesn't re-roll which hand or
which key (before that seed fix June's "Whatever" shrugs in 10 swapped hands). The voice's own rhythm re-phrases a little: a
pause the voice really makes gets its breath, look-away and posture key, strokes it brings close chain into one phrase
(actdiff over every film's plans: 77 actor plans, 8 identical, 7 only moved in time, 62 with counts +-1 here and there: posture
keys, brow keys, breaths, blinks; 3 gesture phrases merge or split: 05 June, 06 Felix, 12 Felix).

**Proofs and QA (run 2):**
- Off = main: every film in both aspects (37 x 2, posed at 10 fps from 0: every joint, the head's and face's points, the
  follow-through's turns and the flesh's lag, the face's channels, the camera), the merged branch at ce4adeb1 with
  `&toyoff=animr1` against main 969ef922 (`out/wt-anim-ref` on :5301): 74 of 74 IDENTICAL. (Before the merge, the same check
  over 48 film-aspects against fac29d76 was IDENTICAL too.) The scopes: `stride` on against off changes 3 films (06, 19, 20),
  the other 34 IDENTICAL; `voicewords`, compared plan by plan (tools/toyanim/actplan.mts + actdiff.py), as in item 7.
- The stride's QA (every kind, both aspects, `&toyoff=stride` then on, every walk it changes: 06 0.4-2.5, 19 58.0-60.0, 20
  0.1-8.0; `<S>/qa3`): no new foot slide, sink or pop. qadiff: 19 the same; 06 one face-away "worse" (Felix's back to the lens
  as he walks to the window, 122 -> 142 deg at 1.57: the staging, a step later in the turn); 20: June's head turn at 4.20 (62 deg
  in a frame, both aspects, on main too) 66 -> 69 rad/s inside the 9:16 frame (off screen there) with a 4.1 cm sub-frame jump
  over the QA's line, and Felix's arm brushing Ada as she passes him, on main too: FELIX.upperR|ADA.head 1.2 cm at 5.22 ->
  FELIX.handR|ADA.upperL 1.6 cm at 5.35 (her steps changed; by eye the same brush, half behind him: `<S>/cv/c20.jpg`).
- The merged branch's QA against main (finalqa5's two runs, every kind, both aspects; 06 20 19 16 01 13 15 10 04 08 14;
  `<S>/qm/main`, `<S>/qm/merged2`, `<S>/qm/qadiff.txt`): 33 NEW or WORSE lines. Each was run again in its own window on the
  merged branch with every switch on and with `animr1` (= main), and where it differed, with each switch group off (`<S>/qa5`
  to `<S>/qa9`):
  - Not the switches (in the same window with every switch off too, or the same motion): 10's sliver at 66.3; run 1's list (10
    31.00 head-whip, 31.10 Okafor's hand, 56.75 and 16 32.88 the laptop, 57.77 the finger snap; 13 0.60 strobe, 1.90 skin; 01's
    9:16 framing at 31.8); 20's snap at 0.63 (the teleport at the door that main's run calls "back of the head", ours "head
    side"); 20's head-whip at 4.20 (June's 62-deg turn in a frame, on main too); 01's "jump" at 64.73 (June's hand through the
    wipe at 60 fps moves the same to 0.08 m/s with voicewords on and off: the QA's line).
  - `weight` (run 1's shallower dip; **resolved in run 3**: Felix keeps main's dip): **20 at 0.90, for one frame, the seat of
    Felix's trousers showed through the back of his overshirt** (a dark oval ~20 x 8 px at 1080p, his back to the lens; the QA reads it as his left hand through a crack;
    `<S>/cv/sp6.jpg`: on | weight off | all off). Main's dip (WALK_RISE.down 0.036) clears it; capping the hips' extension
    doesn't (tried, `<S>/cv/perform-cap.ts`; the speck sits in a band of pelvis heights, 0.770-0.780 at that frame: a tight
    fit of the shirt's back hem over the seat). Parked for the director: (a) Felix's dip back to 0.036 (a bouncier walk), or
    (b) ease that hem (pixar-body's sculpt). Felix's back-view walks in 06 and 13 scan the same with weight on and off.
  - `stride`: 20 at 3.5 Felix's upper arm 4 cm into his chest (QA geometry, the arm hanging close; by eye nothing) where main
    had his hand 3.8 cm through the door at 3.75 (`<S>/cv/s35.jpg`).
  - `voicewords`: 16 at 54.6 (9:16) "June's top through her cardigan", 177 px: by eye her top in the cardigan's open front
    between her raised forearm and her body (`<S>/cv/c16.jpg`), no defect; 15 at 11.0 Felix's fingertips 22 px into his
    trouser leg; 14 at 28.0 a 0.2 cm cardigan sliver (6 px at 720x1280).
  - Several switches together (no one group alone): cardigan slivers of 0.2-0.3 cm (6-16 px) at 19 46.9, 16 46.8, 15 33.5
    and 38.1, 08 24.4; and three 9:16 occluder lines (a glass or a carton over 2-3.5% of the frame: 04 41.88, 01 36.38, 15
    40.75) where the cameras follow the moved heads.
- The voice-timed acting's own QA (`voicewords` on against off, every kind, both aspects, every gesture phrase it changes
  outside those 11 films: 27 windows, `<S>/qa4`): a 0.2 cm sliver (01~why-quit 12.5), a 0.7 cm sliver (17 1.6), June's hand
  1.0 cm onto the laptop (13~ai-checks-ai 19.25; the class of run 1's laptop lines), a 9:16 carton occluder (09 31.8).

**Review clips** (out/review/, before | after with sound):
- `anim-r1-stride-book-06-0.3-2.6-land.mp4` and `-port`; `anim-r1-stride-book-20-2.6-5.6-land.mp4` and `-port`.
- `anim-r1-flesh-book-01-1.0-2.8-land.mp4` and `-port`; `anim-r1-flesh-book-19-49.9-51.6-land.mp4` (June's laugh).
- `anim-r1-voicewords-book-10-65.6-70.8-land.mp4` and `-port` (June's two "Whatever" shrugs on the voice);
  `-book-12-12.6-14.4-land` ("full."), `-book-13-67.2-69.0-land` ("One."), `-book-09~speed-limits-16.8-19.0-land` ("So,").

**Found on main (for the keeper):** 20 at 4.20 June's head turns 62 deg in one frame (a whip, both aspects); Felix's arm and
Ada brush as she passes him at the door (20 5.2-5.35, 1.2-1.6 cm); Felix's hand 3.8 cm through the door at 20 3.75 (the stride
moves it off); the QA's verdicts still depend on a run's window (13 1.90, the laptop lines).

**Next:** the director's review of the clips. On a merge to main: the
release recipe's camera re-pin and finaldiff (the trailed heads and the voice-timed accents move a close's framing by a few px),
then the release. Tools added in run 2: voicewords.mts (the moved words), actplan.mts + actdiff.py (a switch's effect on the
acting plans), animprobe's fleshLagY, probeall's FPS.

## Run 1 (2026-10-30, branch `anim-r1`)

**Where:** worktree `out/wt-anim` on `anim-r1` (from origin/main fac29d76); node_modules, public/.cache, assets/models,
ref/book and ref/styles linked from the main tree. `<S>` (this Mac only) =
`/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/182719fa-16a0-4fd8-9b98-69414f0be436/scratchpad/anim`.

**Switches** (src/cinema/look/toy/anim.ts `animOn`; `&toyoff=a,b` in a page, `TOY_OFF=a,b` in node; `animr1` = all off):
| item | switch | where |
|---|---|---|
| moving holds: the head creeps into its poses | `holdlife` | follow.ts HOLD_CREEP, character.ts holdCreep |
| overlap: the head trails the chest's tips and rolls | `overlap` | follow.ts HEAD_DRAG, character.ts headDrag |
| weight: the walk's passing-pose rise | `weight` | perform.ts WALK_RISE (gait) |
| fingers that ripple through a gesture | `fingerwave` | hands.ts FINGER_WAVE (mixFingers' `wave`), gestures.ts mixArm, perform.ts mixArms |
| a two-handed gesture's hands out of step | `handlag` | perform.ts HAND_LAG, actingHands, trailHand |
| the resting hand yields while the other gestures | `restyield` | perform.ts REST_YIELD, otherPhraseW, phraseEnvelope |

With `holdlife` or `overlap` on, the acting reads the head as asked (character.ts `headTargetMatrix`, used by perform.ts
EYE_HOLD), never the trailed one: on the dragged head EYE_HOLD's soft threshold flipped and Felix's head turned 0.2 rad less
looking up from his glass (01 92.8-93.8; found by the scope probe, fixed in 0285c154).

**Landed on `anim-r1`** (each pushed): 768d5ec6 tools; 879129ed holdlife + overlap; 756a85af weight, fingerwave, handlag;
d1a39da3 HEAD_DRAG off world yaw (a head leads a turn); 57844ff0 restyield; 0285c154 headTargetMatrix for EYE_HOLD; f934f94f
notes; 6c76846d FINGER_WAVE 0.1 -> 0.06 (the QA's two finger strobes). Docs: e6a61fb0, 67358be9, e5bb6186 and this note.

**The items** (numbers from `tools/toyanim`, posed fast at 30 fps; base = main fac29d76):
1. **Overlap.** HEAD_DRAG: the head trails the chest's tips and rolls by 0.4 of a 1.6 Hz spring's lag (at most 0.08 rad), the
   neck taking 0.4: a sit's lean, a laugh's arch and curl, a lean in break through the spine to the head and settle a beat
   later. Felix's laugh, 01 89.3-90.4: the head's peak turn 7.1 -> 6.3 deg a frame and it carries on 0.5 deg a frame for
   0.2 s after (before: 0.1), at most 1.9 deg off its old line; June's sit in 16 (8.1): a few px of head lag, no neck kink
   (strips `<S>/ab16sit.jpg`). The hair and cloth springs were left as they are: they work (16's close: June's sweep 3.6 deg on
   a head move, the knot 8, the loops 24; Felix's quiff 10-18 deg through 01's laugh) but read as a cap moving 3-5 px; more
   amplitude is what the user called fidgety in run 4 (the knot's squash was halved then).
2. **Weight.** WALK_RISE: over the passing pose the pelvis rises up to 2.4 cm above the stride's double-support height (eased
   into the legs' reach at the standing knee's bend), and the dip after contact is 2.6 cm (was 3.6). June's walk-in (01 1.2-2.6):
   the head's low-to-high per step 3.5 -> 4.4 cm, its highest 2.7 -> 0.6 cm under standing, the stance knee as the other foot
   passes 43 -> 35 deg (standing is ~20): it dips after contact and vaults up instead of gliding crouched. The cameras don't
   bob with it (14's OTS walk: the camera's place within 0.1 mm, its aim a slow 4-6 px higher). Walks round a chair (short
   steps) already stood tall and only round off at the standing bend. Sits and stands left as they are: since critic r17 they
   have their weight shift, lean, lowering and settle (PRE_SIT, SIT_PATH, SIT_SLUMP); 01's sit, the critic's example, is off
   screen in both aspects; the sits that show (16 8.1 establish, 14 16.8 and 10 46.9 wides) read as a lean, a reach to the
   table, a lowering and a settle.
3. **Moving holds.** HOLD_CREEP: the head's turn on the chest trails what the acting asks by 0.2 of a 0.9 Hz, zeta 0.8 spring
   (at most 0.08 rad): a nod, a tilt or a new eye-line arrives at ~4/5 and creeps the rest in, a settle instead of a dead stop.
   Head accents move 0-1 frame later and change by at most 0.34 deg (16 31.5-36.6). Dead holds were already rare in the films as
   released: with every tracked point under 0.3 px a frame at 1080p and the face still for 0.4 s or more, 01 1% (Felix 0.4 s),
   16 0-3%, 19 0% (the render's last bar runs on past the voice and holds, but the release cuts at the audio's end); critic
   r17's 16 34.01-34.59 is 33.6-34.2 in today's timing and moves 0.3-1 px a frame there.
4. **Hands.** FINGER_WAVE: through a gesture's blend each finger runs 0.06 of it behind the one before, index to pinky (so the
   index leads a hand opening and the pinky leads it closing back); the ends and every grip are unchanged (at 0.1 two fast
   strokes' fingers strobed 3.1-3.5 px, 01 57.63 and 04 3.97: gone at 0.06). HAND_LAG: a
   two-handed phrase's second hand plays it 0.08 s behind (01's "Earth." at 17.3, "Till nine." and June's "nine.", 19 37.4, 04's two "big"
   phrases, 16's lap at 33.5, 18 34.5); the hand trails 4-6 cm at its fastest. REST_YIELD: Felix's "Yeah, bug" (19 60.5-61.5)
   is a one-handed offer beside the other hand's palm-up rest, two open palms; the resting hand now gives back half its
   upturn while the other gestures and curls. **Two-shots:** critic r17 meant contrast (one high, one low; one open, one
   closed) in 06's window pair and 19's ending. Felix's head is 4 cm over June's in the world; the lens lines them up in some
   shots (04~real-case: 69% of the frames within 0.15 of a head's height; 19's ending wide). Not changed: a posture rule that
   moves the listener on each turn is the "listener that changes posture on a clock" the user rejected; restyield and handlag
   break 19's mirrored hands; the lens height is the keeper's.

**Proofs and QA (2026-10-30):**
- **Off = main.** Every film in both aspects (37 x 2), posed from 0 at 30 fps (`tools/toyanim/probeall.sh` + `animdiff.py`:
  every joint, the head's and the face's points, the follow-through's turns, the face's channels, the camera): with
  `&toyoff=animr1` 74 of 74 IDENTICAL to main's build. The fingers aren't in that probe: by construction (every new path is
  gated, and a blend's `wave` 0 is main's arithmetic) and checked in node, mixFingers with the wave off and poseHand on it equal
  main's for all 1,800 blends of the presets.
- **Scope** (`<S>/report*/scope.txt`, all on against main): joints move over 1.5 cm only in walks (the rise, 2-3.5 cm), the
  two-handed phrases (4-9 cm at their fastest) and a few resting hands' yields (1.3-1.8 cm); heads within 2-4 deg of main;
  the cameras' aim within 6.1 px at 1080p (14's OTS on June walking, 13.7; 08's and 03's on Felix walking 1.9-2.9 px; the
  95th percentile 0 everywhere) and their place within 8 mm: the framing follows the walk's higher passing pose, smoothly.
- **The QA:** tools/toyqa/finalqa5.sh (every kind, both aspects) on 01 04 06 08 10 13 14 15 16 19 against main's build, then
  qadiff. The NEW items my changes caused were the two finger strobes of FINGER_WAVE at 0.1; at 0.06 the continuity pass
  (jump, head-whip, strobe, snap; both aspects) on all ten matches main's (`<S>/qa/cont2`). Every other NEW item reproduces
  with every switch off in a window run on this build, or comes and goes between identical runs, so it is the QA's own
  variance at its borderlines, not the change: 10's 10.9 rad/s head-whip at 31.00 (9:16), Okafor's hand 1.1 cm at 31.10 and
  June's hand 1.0 cm into the laptop at 56.75; 16's laptop at 32.9 and three 0.2-0.4 cm cardigan slivers; 08's 0.2 cm sliver;
  13's 3.0 px finger strobe at 0.60; 15's 3.6 px wrist strobe at 57.23; 10's 3.6 px finger snap at 57.77; 01's 9:16 framing at
  31.88 (0% out). Otherwise the counts are equal or fewer (13 head-whip 5 -> 3, 04 penetration 21 -> 20, 14 3 -> 2). The
  scan and skin kinds ran at 0.1; the wave at 0.06 is closer to main.
- **Found on main, not mine (for the keeper):** the QA's verdicts depend on a run's start: the same code flags June's left
  hand 5.6 cm through her cardigan in 13 at 1.90 (246 px at 1280x720, the establish; `<S>/qv/s13-none/crops/`) from a window
  starting at 1.5 and not from 1.8 or a whole-film run, and 10's laptop contact likewise. And Felix's first step in 06 (0.9-1.2)
  dips his head 16 cm under standing (20 at 3.0-3.8: 15 cm; the other walks 6-10): strides too long for his legs (gait's step
  count), a lunge in the establish; WALK_RISE doesn't touch it (1 cm shallower).

**Review clips** (before | after, with sound; out/review/):
- `anim-r1-hands-book-01-82.9-84.8-land.mp4` (and `-port`): Felix's "Fine. Till nine.": the hand of four trails the hand of five
  up and down; the fingers ripple.
- `anim-r1-hands-book-19-59.8-62.4-land.mp4`: "Yeah, bug. It's morning.": the table hand relaxes as the other offers.
- `anim-r1-hold-book-16-31.8-35.4-land.mp4` (and `-port`): June's "I'm not using her. I'm counting her.": the head settles
  into each move.
- `anim-r1-overlap-book-01-89.0-91.2-land.mp4`: Felix's "Ha!": the head trails the laugh's arch and curl.
- `anim-r1-weight-book-14-12.9-14.7-land.mp4` (and `-port`), `-book-01-1.0-2.8-land`, `-book-13-0.3-3.4-land`: the walks.
- `anim-r1-all-book-16-6.0-12.8-land.mp4`, `anim-r1-all-book-19-49.8-56.6-land.mp4`: everything together.

**Parked / not done (and why):**
- More hair and cloth swing: the springs are physical and visible in a diff, but more is the fidgetiness of run 4. If a critic
  still asks: the sweep's gain (follow.ts LOCKS june sweep 0.8) before anything on the bun.
- A breath locked to speech (inhale before a line, out through it): the breath is a fixed 3.6 s sine (perform.ts
  `body.breath`); the head's own lift before a line exists (acting.ts BREATH). A phase-warped sine through the line starts
  would do it; not tried.
- countFingers(3) leaves the pinky up (curl[3] unset: ring 0.06 + HAND_CASCADE 0.1), so a "three" would show four; no film
  counts three today.
- The face's flesh lag (face.ts FLESH_LAG, gain 150 a metre) sits at its limits through every walk on main (fleshY -1/+1 in
  3-frame plateaus, 01 1.4-2.4) and swings -0.75..0.82 in a seated close (01 39-45): a cheek bounce worth pixar-face's look.
- 06's lunging first step (above): a stride cap in gait's step count would fix it; it moves every walk's foot plants, so it
  wants its own QA.

**Tools** (tools/toyanim, committed): animprobe.mts (a film posed fast: camera, joints, heads, follow, face per frame),
probeall.sh (whole films in a lane), animdiff.py (two probes: IDENTICAL or the differences and their spans), camdelta.py,
holds.py (dead holds on screen), walkbob.py (the walk's low/high and stance knee), moves.py (where walks, sits and stands show),
headmove.py, headturn.py, strip.sh + abpair.py (frame strips and before/after pairs), clippair.sh (the review clips),
report.sh (identity, scope, holds and walks over three probe folders).

**Next:** the director's review of the clips; on a merge, the release recipe's camera re-pin and finaldiff (the trailed
heads move a close's framing by up to a few px), then the release.
