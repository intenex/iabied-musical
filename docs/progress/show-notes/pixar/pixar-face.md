# pixar-face: resume note

The face: rubric rows 1 (appeal of the head), 2 (expression), 3 (the mouth's shapes) and 4 (the eyes and lids). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-face. What's built, the constants and the recipes: [../look-toy.md](../look-toy.md) › "pixar-face now".

## RESUME HERE (run 5, third session, 2026-10-20; short window; for a session on any machine)

`<M3>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad/face-r5c` (`wctx.mts <wt> <film> <SPEAKER> <word t0>`: a word, its neighbours, the char times and each 30 fps frame's jaw and lip shapes; `cl1.mts`: closures.mts listing the one-frame closures; QA logs `<M3>/qa/n1`).

**Landed: `17f32bea` step 1, fast words with no jaw (the user's list item 1; lipsync.ts `VOWEL_ROOM.open`, `short`, `release`, `shutMoved`; was parked as `patches/face-vowel-open.patch`).** Why they had none: the aligner's letters inside a word are an even split, so "from" (01~why-quit 2.24, 0.08 s) gave its o 0.03 s; the F's hold and 0.09 s release ran over it from one side and the M's lead and rise from the other, and the mouth went from the bite straight to the closure (jaw 0.06-0.10 throughout). The fix: after a vowel under `short` (0.09 s) an F/V or closure forms no earlier than `open` (0.06 s) into it (moved later, never past its own sound); an F/V before such a vowel holds none of the way in and lets go over `release` (0.07 s); a closure keeps its hold and release (cut, "be", "body" shut one frame, closures.mts) and one that was moved stays shut `shutMoved` (0.075 s). Measured: lowpeaks under 0.12, 18 -> 10 words ("from", "give", "of" gone; what's left is "you"/"to" whose vowel is the lips' small oo, and "me" 01 87.01 at 0.11, "would"); "from" now 0.20, 0.27 for two frames; "Give" (01 86.87) 0.26 (was 0.10); "So-" of "Somewhere" (06 38.93) 0.25 (0.07). closures.mts: none never shut; its one "one frame" is the probe's window (06 38.97: the M moved to its sound, shut 3 frames). snaps (one-frame changes over 0.3): jaw 1809 -> 1896, mouthClose 1838 -> 1850, funnel 1972 -> 2022, lipTuckD 1002 -> 960 (more movement where there was none, no new snap kind). QA (face kinds + strobe/snap, `<M3>/qa/n1`, build on :5195) on 01, 16, 19, 14, 12: identical to 8ea0abff. Full size: `<M3>/from_cmp.png` (Felix's "from", 01~why-quit 2.207-2.307 at 30 fps; top main before, bottom after: the bite, a small open "uh" with the teeth, the M). **Review clips re-rendered from main 17f32bea** (wt-face-after rebuilt, :5198 restarted): `out/review/7-face-lipsync-01-36-48-after.mp4`, `7-face-lipsync-16-28-34-after.mp4`. Possible follow-up: "me" after a closure (the vowel's jaw key ends at its sound's end - 0.04 s, before the M has let go: let a short vowel's jaw key run to the closure's release).

**Landed: `6910dada` step 2, misread words (the user's list item 2; was `patches/face-misread-some-what-body.patch`).** `MISREAD.uh` += something (11 in the scripts), somebody (10), someone, somewhere, sometimes, somehow, somewhat (their "some" was a rounded "oh", funnel 1.15), what (20), what's, whatever ("ah" at 0.95 -> "uh" 0.6); `MISREAD.body`: the o of nobody (18), somebody, everybody, anybody, body, copy is the short "ah" (AW), was "oh". Per frame (wctx.mts): "something" (19 FELIX 7.40-7.43) was "soh-", now an open "uh" (jaw 0.60); "Nobody" (01 FELIX 90.52-90.62) its "bo" was funnel 1.0-1.15, now an "ah". Full size: `<M3>/misread_cmp.png` (top main before, bottom after: 19 7.400, 7.433 and 01 90.557, 90.590 at 2x). QA (face kinds + strobe/snap, `<M3>/qa/n2`) on 01, 16, 19, 14, 12: the same issue tables as 8ea0abff; suspect-sample counts 01 191 (192), 19 42 (41), 14 160 (159), all under the issue threshold. The review clips were rendered at 17f32bea, before this (they show "from"; re-render from main to show these). Known, pre-existing: the silent mid-word e of "somebody", "someone" takes a vowel's weight and is eaten between the M and the B. The rest of the top-160 words read right (word.mts sweep: say, every, want, can't, just, first, smart(er), isn't, go, I'm, weird, build, watch, careful, even, only, number, work, more, country, there, wrote, why, they'd, real, yet).

**Next, in order:** (1) re-render the two lip-sync "after" clips from main (`<M>/bin/clips.sh 5198 after book-01:36:48:lipsync book-16:28:34:lipsync`, after rebuilding out/wt-face-after at main and restarting its :5198 preview: vite preview doesn't see a rebuilt dist); (2) "me" after a closure (01 87.01, jaw 0.11): the short vowel's jaw key ends at its sound's end - 0.04 s, before the M has let go; let it run to the closure's release; (3) the silent mid-word e of "somebody", "someone", "sometimes" (reweigh gives it a vowel's weight: no jaw of its own, quiet); (4) the lid-shell outline below.

**Step 3 (lid-shell outline, `patches/face-lid-taper.patch`):** not started.

## RESUME HERE, run 5 second session (superseded by the above), 2026-10-20 JST evening; for a session on any machine)

`<M>` for this session = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad/face-r5b` (helpers in `<M>/bin`: `lab.sh`, `scene.sh <name> <film> <times> [crop]`, `grid.py`, `qa.sh`, `clips.sh`).

**Landed (steps 1-3 of the first session's plan below):** `904bb5bf` June's laugh, the face side (face.ts `VISEMES.laugh`, `CHEEK_KNEE`, `LAUGH_FACE` keyed on the new `FacePose.laugh`; look-toy.md "Run 5: June's laugh"); the perform.ts side is `patches/face-laugh-perform.patch`, applied by pixar-acting-r5b as `90f6c6bb` (LAUGH_JAW, LAUGH_CHEEK, LAUGH_LIDS, LAUGH_WORRY, `laugh: laughU`, plus its LAUGH_AFTER: UPPER's mouth keys and the accent come back over 0.35 s after a laugh, the rest of the user's 19 51.18 "Three" note). The director approved the laugh at full size (19 50.4-51.3). QA with the patch (toy-qa face kinds + strobe/snap, both aspects, 01/16/19/14/12): identical to 8ea0abff. Without the patch LAUGH_FACE is inert (no FacePose.laugh) and the laugh is only smaller (VISEMES.laugh) with the cheeks capped (CHEEK_KNEE).
- Before/after stills: `<M>/s19head` (HEAD) vs `<M>/s19d` (all of it), `<M>/s19d/ba.png` (side by side at review scale), `<M>/s01d/june.png`, `felix.png`, `<M>/s19e` (the laugh into "Three").
- Measured (chlog, 19 50.2-51.3, with the patch): jaw 0.16 between the "ha"s and 0.44 on them (was 0.34 <-> 1.01), cheekRaise 0.77 (1.3), upperLipRaise 0.72 on the "ha"s (0.26), blink 0.1 between (0.35), browInnerUp 0.42 (0.68).

**Landed:** `1d22cb14` the teeth a raised upper lip shows lit as ivory (face.ts `TEETH_SHOW` k 2.5: in the scenes' low warm light the band of teeth on an F, an S, an open vowel or a laugh was darker than the lips, a grey gum guard; (160, 123, 96) -> (186, 154, 127) on 19 52.18 "fix"; 12's blue-lit mouth unchanged). Stills `<M>/t19cmp.png`, `<M>/t12cmp.png`, `<M>/tL.png`.

**Landed:** `9272f2bb` lip-sync: shapes form over 2-3 frames (`LIPS` rise 0.08, closeRise 0.06, fall 0.09; `JAW` rise 0.08, fall 0.09), a held vowel's jaw eases back (`JAW.sag`), a word the timing squeezes after a pause starts earlier (`MIN_WORD`: "And" 0.02 s, "Three" 0.012 s, 110 words), each speaker's habitual side (`SPEECH_SIDE`), a laugh's tag is warm (`LAUGH_MOOD`). Probe: `npx tsx tools/toyface/snaps.mts $PWD 30 [films]` (per-frame jumps of the speech channels, the jaw's turns per second): the 99th-percentile one-frame change over the show's films, jaw 0.55 -> 0.45, closure 0.73 -> 0.59, pucker 0.67 -> 0.55, funnel 0.69 -> 0.54; the jaw's turns 5.75 -> 5.40 a second of speech. QA (face kinds + strobe/snap, 01/16/19/14/12, with the laugh patch): identical to 8ea0abff. Strips (30 fps, B = 8ea0abff, A = after): `<M>/lip_strip.png` (01 "My job was making"), `<M>/fl_strip.png` (16 "Don't use Ada"), `<M>/fx_strip.png` (19 "fix it from"), `<M>/s19e/crops.png` (the laugh into "Three": no corners-down snap).

**Landed:** `252b165c` (QA face kinds + strobe/snap on 19, 14, 01, 09 and 13~ai-checks-ai over main 90f6c6bb: identical to 8ea0abff) (1) the laughing eyes revised after Felix's laughs (09 32.0, 13~ai-checks-ai 14.2, 14 10.5 showed narrow slits with a white sliver over a low iris, and a hearty laugh's squeeze stayed half shut): `LAUGH_FACE.eyes` `squeeze` [0.45, 0.65] (the upper lid closes on an eased step of the blink: a soft laugh's small squeeze narrows from below, a hearty laugh's "ha" shuts in arcs), `upKeep` 0.25 (was 0.75), `pitchKeep` 0; stills `<M>/ol/felix_bde.png` (B = 8ea0abff, D = upKeep 0.75, E = this), `<M>/ol/all.png` (every Felix laugh, before | after). (2) `LID_TONE` (k 0.86, warmer): the lid shells a shade darker than the face; they were lighter than all the skin round them, a pale disc in three-quarter (the director's note, 19 50.7/51.0): `<M>/lid2/z.png`, `<M>/lid5/cmp.png` (at rest, before | after). Modest: the disc's outline is the shell's step (LID_FOLD's ring, LID_SKIN off since run 4); next options in "Next" below.

**Landed:** `91de1f66` lip-sync: the vowel before a closure or an F/V keeps its room while the lips form (`LipKey.riseFrom`, `LIPS.minRise`); `tools/toyface/closures.mts` (every M/B/P shut 2+ frames at 30 fps). Then `d8dd2f12` `MISREAD.oo`: "you" (58 in the scripts), "to" (45), "do" (15), "who", "two", "into", "through", "move" said with a small rounded "oo" (U, jaw 0.32), not an open "oh" or "oh-oo"; "does"/"doesn't" a short "uh". Stills `<M>/oo/all.png` (01 10.75 "to", 11.17-11.2 "you"; before | after). QA (face kinds + strobe/snap, 01/16/19/12/14): identical to 8ea0abff.

**Landed:** (the commit after d8dd2f12, see `git log -- src/cinema/look/toy/lipsync.ts`; QA face kinds + strobe/snap 01/16/19/12/14: identical to 8ea0abff) more words the spelling misreads (lipsync.ts): a y inside a word before another vowel ends its own syllable ("every-one", "any-one": grouped "yo", "one" was said "ee"); `MISREAD.wOne` (the w of "one", "once", "everyone": a brief pucker into the vowel, `wLips`, `wLead`); `MISREAD.shortE` ("have" 12x and "give" 7x were "hayv"/"guyv", "live", "notice"…); `MISREAD.ee` ("machine", "police"); "everyone", "anyone", "handsome" in `uh`; `OU_OW`: an ou is "ow" (A gliding to U: "out" 14x, "our", "about", "thousand") and "how", "down", "now" open their o, unless the word is a small oo ("would" 15x, "could", "should"), an uh ("country", "enough"), an or ("your", "four"), an aw ("thought") or an -ous schwa; all were one "oh-oo" at 0.74. Check words with `npx tsx tools/toyface/word.mts $PWD word...` (each frame's jaw and lip shapes for a word said over 0.4 s). lowpeaks: "you" now 4 words under 0.12 jaw (its vowel is in the lips, a small oo).

**Review clips (1280x720, audio; before = 8ea0abff on :5194 from out/wt-face-b4, after = main 4df8cbee on :5198 from out/wt-face-after (with acting's eyes, the point and both laugh patches), both builds served by absolute path):** `out/review/7-face-laugh-19-50-57-{before,after}.mp4`, `7-face-laugh-01-30-33-*`, `7-face-laugh-09-31-34-*` and `7-face-laugh-14-9.5-12.5-*` (Felix), `7-face-lipsync-01-36-48-*`, `7-face-lipsync-16-28-34-*`. Script: `<M>/bin/clips.sh <port> <tag> film:from:to:what ...`.

**Applied by pixar-acting-r5c as `b5d8adb8`:** `patches/face-laugh-hearty.patch` (perform.ts LAUGH_JAW `hearty` 0.35, `soft` 0.7: a full laugh's mouth stays open between its "ha"s; with 90f6c6bb Felix's hearty laughs closed to a toothy grin between them, 09 32.0, 01 89.55). Stills `<M>/ol/hearty2.png`.

**Next:** (1) the lid discs further: LID_TONE was a modest step; a stronger lid-base occlusion (LID_FOLD.str 0.42) changed nothing measurable (mean 0.13 of 255 over the eye); LID_SKIN back on at k 0.15 blended the upper lid's top into the skin (better in three-quarter, `<M>/lid9/z50.png`, `z44.png`) but drew an ageing crease arching over a near-shut lid (Felix 16 31.4, `<M>/lid9/z16.png`): no. A smaller face ring (LID_FOLD.r 0.97) changed nothing (the dark band over the lid is the socket's own shading, not the ring). A shell tapered away from its edge (lidField's outer radius in toward the inner by 0.6 of the thickness, y 0.3-0.9 r) softened the top edge in three-quarter but the thinned shell (0.6 mm, under the bake's 0.9 mm cells) meshed with a scratch on the dome's top (01 44.7, `<M>/tap/z44.png`); at k 0.5 with a 0.6 mm lid bake it's clean but mixed (softer in three-quarter, a touch crisper on Felix's near-shut lid): parked as `patches/face-lid-taper.patch` (header: what, what was seen, not QA'd). The lids stay at LID_TONE. (2) Lip-sync: `tools/toyface/lowpeaks.mts` (8 words under 0.12 jaw, all very fast: "from" 80 ms, "give", "me", "of"), `tools/toyface/closures.mts` (every M/B/P shuts at least 2 frames at 30 fps), `snaps.mts`; listen-check lines for misread vowels.

## RESUME HERE, run 5 first session (superseded by the above; wrapped early, 2026-10-19 ~23:00 PDT)

**The user's run-5 notes for the face** (their words, after the run-4 clips: "really really good… clearly way better than before"):
- "June's laughing face is really weird and not attractive looking make it look way more attractive when she laughs and normal".
- Lip-sync: "really, really good and impressive - can you make it even better? … make the mouths move just like a real human might when speaking with incredibly high yet still very natural and nice looking precision … pushing it to the final degree of quality". Targets: coarticulation (blend, never snap), lips leading the sound by 1-2 frames, jaw sized to stress, full M/B/P closure, F/V lip on the teeth, rounding for OO/W, relaxed rests between phrases, subtle asymmetry; never busy or chattering.

**Landed this run:** a look-dev probe only (no change to any pose or render): face.ts `&toyfacelog` (each posed face's clamped channels, blink, lids, squint and mouth to `globalThis.__toyFaceLog[id]`) and `tools/toyface/chlog.mts` (prints them per frame from a served build: `npx tsx tools/toyface/chlog.mts --base http://127.0.0.1:5191 --video book-19 --who june --from 50.1 --to 51.3 --step 0.0833`). Committed with this note (see `git log -- tools/toyface/chlog.mts`). No review clips yet (none in out/review/7-face-*).

**What's wrong with June's laugh (measured, 19 at 50.2-51.27; the tag is [softly, moved, a tired laugh]; her other laugh is 01 at 30.73-31.6 [a sad little laugh]).** chlog at 50.35-50.93:
- jawOpen bounces 0.34 <-> 1.01 every ~0.25 s (perform.ts: the laugh viseme's open 1 × bounce plus LAUGH_JAW.jaw 0.3): a gaping "ahh" four times, on a SOFT, tired laugh. perform's bounce divides the pulse by lg.k, so the laugh's `amp` (soft 0.7) never reaches the mouth.
- cheekRaise 1.2-1.3 (clamped; perform LAUGH_CHEEK 1.05 + mouthToCh's 0.42): the cheeks balloon sideways, a wide, jowly lower face (the pear the user hates), and the lid shells show as pale discs round the eyes.
- blink 0.35 between the "ha"s (perform LAUGH_LIDS.between) up to 1.0 at the peaks, with squint 0.6 + the cheek's push (1.38, LID_CRESCENT full, upDown 0.2): the upper lids hang at half, heavy and sleepy, not happy crescents.
- browInnerUp 0.68 with outer 0.28 (the "moved" affect): a worried brow over a gaping mouth.
- fleshY swings -1..+1 on each pulse (5 mm jowl bounce).
- The mouth's shape: upperLipRaise only 0.26, so the upper lip covers most of the upper teeth; the corners sit at the lip line while the jaw drags the bottom down: a bucket/trapezoid with a thick, everted lower lip and the tongue showing (lab still of the in-scene peak: `<M>/face-r5/lab0/cur.png`; scene crops `<M>/face-r5/laugh19a/crop3.png`; `<M>` = this run's director scratchpad, regenerate with the commands here).
- Pixar's (ref/pixar/bar/laugh/insideout2_23.92.jpg, elemental_34.55.jpg, luca_37.65.jpg): a wide D-shaped opening, the upper teeth showing in a band under a raised upper lip that curves up to the corners, the corners up and back, a thin lower lip in a U; the cheeks round UP into apples under the eyes (the face doesn't widen); the lower lids pushed up into crescents with the upper lids relaxed (or squeezed shut in an arched line only at a peak); brows relaxed or lifted, not worried.

**Next, exact steps:**
1. In the lab, find the appealing laugh first (front + three-quarter, `--lab look-toy-face --video easy-3d --at 0,20 --q '&ch=<json>&blink=<b>'`). First variant to judge (rendered, not yet looked at): `<M>/face-r5/lab/v1.png` = jawOpen 0.6, upperLipRaise 0.8, lowerLipDepress 0.3, lipCornerPull 1.2, lipStretch 0.3, cheekRaise 0.8, squint 0.5, browInnerUp 0.3, browOuterUp 0.4, blink 0.
2. Then, in my files: face.ts `VISEMES.laugh` (used ONLY by perform's laugh lerp) toward open ~0.55, smile ~1, teeth up; face-rig.ts `mouthToCh` / a laugh corrective in face.ts poseChannels (a soft cap on cheekRaise above ~0.85, more upperLipRaise and corners held up as jawOpen and lipCornerPull rise together, the lower lip thinned (a little lipRollInD) instead of everted); maybe less LID_CRESCENT.upDown so the upper lid stays up while the lower lid makes the crescent.
3. Write the perform.ts side as a patch for pixar-acting (don't edit perform.ts): LAUGH_JAW (floor 0.4, jaw 0.3 -> smaller), the laugh mouth scaled by the laugh's amp (soft/tired/moved laughs a smaller, closed-to-half-open chuckle), LAUGH_LIDS.between 0.35 -> ~0.1, LAUGH_CHEEK 1.05 -> ~0.7, and the affect's worry brow eased under a laugh. Send it to pixar-acting.
4. QA (01, 16, 19, 14, 12), commit, push; review clips `out/review/7-face-laugh-19-50-57-{before,after}.mp4` ("before" from a build at 8ea0abff) and one more laugh (01 at 30-33).
5. Lip-sync: start with the mouth between phrases (lipsync.ts rests against perform's UPPER_MOUTH), then coarticulation and lead at 24 fps on one line per character (`tools/toyface/lsync.mts`, `peaks.mts`). Also seen at 19 51.18: right after the laugh, "Three" goes from smile 0.39 to corners down 0.38 (0.68 by 51.27) and a pucker in ~2 frames: check that the mood's corners ease in.

## RESUME HERE, run 4 (superseded by run 5's above) (end of run 4, 2026-10-20 ~04:45 UTC)

**The direction changed (the user, 2026-10-19).** Having watched run 3's renders against the live 83b9c6ff, the user said the faces had got worse: "less facelike and kind of scary looking", "super weird under the chin, way too hollow and sharp". Then: "we need to improve quality way beyond the live films currently are at but without the bad regressions; really study Pixar films and make it like that level of quality", "keep all the obvious bugs you fixed", and "make the speaking ... look insanely natural". So the target is still Pixar, with live as the floor. Natural and appealing beats the critics' "reads at 480 px". Pixar faces are soft, round volumes with clean simple shapes; the expression comes from the brows, lids, cheeks and mouth corners moving together subtly; no sockets, creases or carved jaws.

**Run 4's face commits** (pushed; see `git log --grep "the user"`):
- `22e979fc` lip-sync timing: lipsync.ts `SOUND_W` gives a word's vowels their share of its time (the voice's character timings split words evenly, and the B of "job" shut the lips a frame after the vowel opened); sculpt-face.ts `TUCK.up` 3 mm (F/V's lip on the teeth, no dark gap). (Its REDUCED 0.65 / GAIN.func 0.85 were later lowered to 0.5 / 0.8.)
- The head back to the live round silhouette. The hollow, sharp underside was `APPEAL.jawCut` (a plane carved under the jaw to a crease at the neck). The pear and "no chin" came from `APPEAL.chin`, `CHIN_DEF`, `JAW_TAPER` and June's `NECK_THICK`. All are off, with the old values in comments; Felix's `jawCorner` too.
- The eyes and the creases: `EYE_ORBIT` and `LID_SKIN` are off (puffy rings round a closed eye, sockets: an older, tired face). materials.ts `WRK_*` is a hint only (crow's feet and chin dimpling off).
- Gentler speech: face-rig.ts E/I/S keep the lips nearer the teeth (no toothy grin); `PUCKER` narrow 0.4, fwd 0.006 (no duck pout); lipsync.ts `GAIN` content 1.12, emph 1.3, stressK 0.2, max 1.3; `SQUARE` 0.35/0.3/0.3; `CORNERS.scale` 0.6 (a calm mouth between phrases).
- Stills: `<M>/pixar-face/live_head_fixed.jpg` (live | HEAD | fixed), `cmpC_myjob.jpg`, `cmpC_land.jpg`, `cmpC_felix.jpg`; Pixar ref `pixar_ref_luca_121.60.jpg`. `<M>` is the run-4 director session's scratchpad.

**Parked (don't apply without re-judging against "natural and appealing"):** `patches/face-lipsync-grief-square.patch` (held grief corners, angry square), `face-jaw-open-036.patch` (a bigger jaw: no), `face-june-lower-face-v2.patch` (June's heart-shaped lower face; maybe later as a gentle option on the round head).

**The eyes' pass (main's notes on the fixed faces: lumpy smile lids and bags, puffy shut lids; main approved "c" plus the upper lid's squeeze), pushed with the commit "Toy faces: clean Pixar lids":** face.ts `LID_SHUT.flat` 0.22 (a shut lid flush with the face), sculpt-face.ts `LID_FOLD` str 0.22, r 1.02 (the lids' rim shading and the eyes' ring on the face softer and tighter), face.ts `LIDS.cheek` 0.6 (the smile's cheek lifts the lower lid less: no pad, no bag), `LID_CRESCENT` up 0.36, upDown 0.2 (the laugh's squeeze from the upper lid). Stills: `<M>/pixar-face/shut/eyes_before_a_c.png` (committed | a | c), `laugh_b_c_e.png` (laugh: committed | c | c + squeeze). Tried and dropped: a thinner lower lid (rig.ts `LID.lowerOuter` 1.036) speckled, since the mesh (0.9 mm cells) can't resolve a 1 mm shell. Not tried: the eyeballs deeper (`ADULT_EYE.proud` 0.22 down). Without a socket it shrinks the visible eye (its cap over the face from 0.63 r to 0.53 r at 0.15) and risks iris-hidden.

**Natural speech, first fix (pushed with the commit 'Speech: "the" and "she" said with their vowel'):** a final e was silent even as a word's only vowel, so "the" and "she" had none (the jaw held at TH/SH through "thuh"); now silent only after another vowel. REDUCED 0.5, GAIN.func 0.8. Sheet: `<M>/pixar-face/s24b_sheet.jpg`. Per-word jaw peaks: `npx tsx tools/toyface/peaks.mts <worktree> book-01 JUNE 39.7 42.6`.

**Natural speech, second fix (pushed with the commit "Speech: room for the vowel"; QA-clean):** lipsync.ts `VOWEL_ROOM`. An F/V's minimum hold (`LIPS.fvMin`) stops `hold` 0.3 of the way into the vowel after it, and its lead starts no earlier than `lead` 0.6 through the vowel before it. A closure's hold stops there too but stays shut at least `closeFloor` 0.05 s, so M/B/P still read. Words with a vowel and no jaw over all films went from 40 to 6 of 2976: "five", "people", "for", "me" and "be" had none, the F and the V or the P and the P covering the vowel. Find them with `npx tsx tools/toyface/lowpeaks.mts <worktree> 0.12`. Stills: `<M>/pixar-face/vr/vr_cmp.png` ("five" 14 11.5, "people" 02 21.6; before/after rows). The opening is small on such quick words, as it should be.

**Natural speech, third fix (pushed with the commit "Speech: words the spelling misreads"; QA-clean):** lipsync.ts `MISREAD` and `LONG_OPEN`. "one", "some", "done", "come", "love", "other", "nothing" and similar words are said with a short "uh" (an A at `MISREAD.uhJaw` 0.6), not the long, rounded "oh" the final e gave; "one" is in the scripts 36 times. A single a/i/o before one consonant and a suffix (-es, -ed, -ing, -er, -en) is long, as before a final e: "making" 0.92 -> 0.64, "takes", "times", "writing". `MISREAD.short` lists the exceptions ("having", "water", "never"...). To add a word the rules get wrong, put it in a MISREAD set.

**State at the end of run 4:** all of the above is pushed and QA-clean (01/16/19/14, plus 12 for the speech: no face items). My tree is clean, and no WIP patch is left. The QA worktree out/wt-face-qa (vite :5193) runs `tools/toyface/qa4.sh` in two lanes (01 | 16 19 14), about 35 min. Nobody (user, main or a critic) has judged the faces after the eyes' pass and the "the" fix yet.

**Next, in order:**
1. The next verdict (the user's or main's) on the faces after the eyes' pass. Then appeal beyond live: study ref/pixar/trailers/*.mp4 at full speed; candidates are a softer lip colour and shape at rest (the live version had a line), the eyes' catchlights and the lids' line, and the cheeks' roundness in a smile.
2. Natural speech (the user: "insanely natural"). Render a whole line at 24 fps (`render/frames.ts --w 540 --h 960 --at <t0+k/24>` and crop the face) beside a Pixar talking close: `ffmpeg -ss 121.35 -t 0.75 -i ref/pixar/trailers/luca.mp4 -vf fps=24,...`. Then:
   - Other words the letter rules get wrong: `tools/toyface/lowpeaks.mts` (6 left under 0.12) finds the ones with no jaw. Wrong vowels (an "oh" for an "uh") need a listen: read a line's shapes with `tools/toyface/lsync.mts` and add misread words to lipsync.ts `MISREAD`.
   - The jaw through fast syllables: between two syllables of a word the jaw's keys overlap (one falls while the next rises over the consonant), so it dips to about half, not shut, which is natural. It shuts only on a closure, F/V or T/D/N/S (`CLOSE`, `FV_JAW`, `ALV`). Check that at 24 fps on a long word before changing anything.
   - Look for any mouth shape that still exaggerates at full size (the pucker on "sure", the A on stressed words).
   - Make the mouth settle between phrases, against acting's own mouth keys (UPPER_MOUTH).
3. The old open items (below) only where they make the face more appealing.

## Run 3's resume (superseded by run 4's above; end of run 3, 2026-10-19 ~13:00 UTC)

**State.** The face work is all pushed; the last face commit is `c9310685`. The blind critics through run 3:
- r10: appeal 3, face 3, lips 3, eyes 3.
- r14/r16: face 4, lips 4, eyes 4, appeal 3.
- r15 had lips at 3, from the tongue/T-N regression, since fixed.
- r16's pack was 55cf456d. These later commits haven't been judged by a critic yet: a2bc9479, 3fbd1695 (lid skin), c9310685 (teeth, forehead, W).

**Setup on any machine.**
- Use the repo clone (never a Dropbox copy). Make a worktree with its own vite, as in pixar.md/13-handoff.md, and one more detached worktree for QA, so editing goes on while toy-qa runs.
- QA command: `WT=<qa worktree> PORT=<its vite> tools/toyface/qa4.sh <out> book-16 book-14 book-19 book-01`, the face kinds plus self, skin, cloth and penetration. On a busy machine allow ~45 min.
- The jaw's peak per word, offline: `npx tsx tools/toyface/peaks.mts <worktree> book-01 JUNE 39.7 46.1`. Per frame: `tools/toyface/lsync.mts`.
- `<M>` paths below are the run-3 Mac's scratchpad; regenerate stills with the commands in "How to check (run 3)".

**Open items, in order:**
1. **June's lower face front-on** (r16 appeal: "a pear-shaped jowl", 01 my-job_land 39.80, 19 moved_land). It's parked as `patches/face-june-lower-face.patch`: rig.ts FACE.june's jaw narrower and the cheeks higher, a heart not a pear. pixar-body agreed pixar-face may commit it. The header lists the checks: QA, keeper's skin parity on the cheek, the collar when she looks down, the lab's visemes. If it's still too subtle, go further on the same ellipsoids (jaw r x toward 0.09, cheek c y 0.095). A domain warp in sculpt-face was tried and dropped (see below).
2. **Lid discs in three-quarter** (r15). `LID_SKIN` softened the top and bottom edges; the sides of the disc remain. Next ideas: extend LID_SKIN round the eye's corners (an azimuth term), or a crease line at the shell's top.
3. **Mouth corners asymmetric in speech** (r16 "shapes always symmetric"). CORNERS has been in since c45b9e8b and wasn't in r16's pack. Check the next critic; amplitudes are in lipsync.ts `CORNERS.phrase`/`accent`.
4. **Watch the jaw's size** vs "shapes happen inside the lips" (r15). GAIN.content is 1.22. A further step is `JAW.open` 0.36 (sculpt-face), but check MOUTH_BAG (the laugh's corners) and the tongue's teeth-through on 12 13.8 after.
5. The older list below: the mouth's inside in the cool light, Felix's eye-corner smudge with EYE_ORBIT, June's lash wing on the socket, the keyhole between a pucker and an open vowel.

**Not mine, seen in my QA:**
- FELIX.top vs outer cloth-through grew to 9-16 in 01, 19 and 14. It appeared between 4da005e9 and 55cf456d, likely acting's ffde8c5d torso poses.
- JUNE.handL vs the laptop (1.1 cm).
- r16 #4: Felix's fist into his chin in the rub at 16 45.42 (body/acting).

**Done in run 3:**
- `098cc574` the jaw on stressed words. lipsync.ts sizes each word by its stress (acting.ts wordStress since 3833e7e1): content words up, function words reduced (`GAIN`, `REDUCED`). The short o of a closed syllable is `AW` (an open, lightly rounded ah). Closures lead less (`LEAD.close`, `LIPS.closeRise`). Result: 01 "job" 0.85 against "was" 0.40, and the chin's outline drops ~5% of face height on "job". `JAW_THIN`: the cheeks come in as the jaw drops. The brows' raise is ×1.6 (`BROW.innerUp`/`outerUp`: 1 is a quarter of the brow-to-lid gap, 1.3 a third) and slides along the forehead's curve (`upAlong`). Acting's accents (0.95-1.3) ride it.
- `3833e7e1`:
  - the knit stops `BROW.knitUp` above the brow, which fixes Felix's forehead ridge at 06 16;
  - `BROW.mid` 14 mm;
  - crow's feet are one soft fold (materials.ts `WRK_CROW_ANG`/`SPREAD`);
  - the lump beside the near mouth corner is gone (`CORNER.mod` sunk and smaller: it stood proud of the cheek in three-quarter, 01 40.13-41.05);
  - the flesh's follow-through: the channel `fleshY` (sculpt-face.ts `FLESH`) from `FacePose.lag` (pixar-body's character.ts `fleshLag`, follow.ts), `FLESH_LAG` gain 150/m, at most 1 (5 mm). The cheeks pulse on 01's "ha"s.
- QA of both (16, 14, 19, 01; face kinds + self, skin, cloth, penetration): no face items. 3833e7e1: 16 penetration 2, self 1, cloth-through 1; 14 penetration 1, skin-through 1; 19 cloth-through 1, penetration 5; 01 self 3 (the sit at 36.5), cloth-through 3, skin-through 1 (June's cardigan and hand).

- `13c2b66a`:
  - **The closed seam** (main at 01 40.30: a jagged bright line along a closed M/B/P). The lower lip's cut edge near the corners was partly the chin's skin share (lipD's lat()), which mouthClose doesn't shut. With the jaw at 0.06 the lips stood open in a hairline crack and the lit teeth showed through. Now `lowLip` is 1 on the lower edge out to the corners. Open speech is unchanged (lip + skin shares sum to the same).
  - `MOUTH_SHADE` (face.ts): the teeth and tongue darken while the mouth is barely open.
  - **12's blue-black mouth.** The laptop's blue light and the key lit the teeth blue-white in a black inside. The lips themselves were fine. Fixes: the teeth and tongue take materials.ts `TOY_WARMLIT` (`warmLit`: SKIN_COOL and SKIN_WARM on a non-skin material); `TEETH_LOOK.direct` is 0.5; `MOUTH_INNER_GLOW`/`KEY` (the glow and the exposure key on the teeth inside the mouth); `MOUTH_IN_NEAR` warmer (a red-brown inside). 12 12.42's upper teeth went from (42,41,50%) to (40,33,35%).
  - lipsync `SQUARE`: an angry line's stressed words get a square mouth, the teeth showing (Felix's "Don't.", 16 29.96).

- `0986c4d2` (committed as 3f06884c before the rebase), for critic r11 (blind, de14c8cd with 098cc574: 3,3,3,3,3,3,2,3,3,2; `critic-r11.md`):
  - **F/V bites.** The FV viseme's upper lip is lifted 0.6 (0.95 bared the teeth); `TUCK` brings the lower lip's edge up 1.6 mm and rolls it out, so the upper teeth rest on it. lipsync `FV_OVER`: during the bite the neighbours' pucker, funnel, lower-lip drop and corner pull give way ("future" was a pucker at 01 91.55, "Fine" a grimace at 82.21).
  - **OO is a centred pout.** face.ts `ROUND_OVER.sym` evens out the one-sided channels and mouthSide under rounding. `ROUND_OVER.sealLips`: a sealed pucker drops its lips' lift off the teeth (an S before "sure" had parted the whole mouth round the pucker). `PUCKER.narrow` 0.58. materials.ts `MOUTH_LINE_SEAL` removes the closed line from the hole to the corners, and `MOUTH_IN_RIM` shades the lips' wet inner side (lip-coloured, partly lit) at the parting. `MOUTH_SHADE.seal`.
  - **The worry brow.** `BROW.innerIn` pulls the inner ends together; materials.ts `WRK_WORRY` makes a crease between the brows when browInnerUp and browDown ≥ ~0.3 are on together. `WRK_FOREHEAD`/`WRK_KNIT` are stronger, so they read at 480 px (16 32.93 "not": `<M>/pixar-face/brow16/abz.png`).
  - face.ts `LID_SHUT`: a shut eye is flattened along its look (the round caps, r10).
- `a0c46713`, for critic r12 (blind, 0a65b69e: lip-sync 4, appeal 3; `critic-r12.md`):
  - **The brows lie on the forehead** (`BROW_FIT`). Each point of the brow's line sits on the forehead's surface (a binary search along the frame's z on headExact). The outer end sinks and thins (`sink`, `taper`), and the relief is `BROW_FLAT` 0.38 of its height. Before, the brow was a fixed arc flatter than the forehead: its ends stood off the temple, and the far brow read as a horn past the outline in three-quarter (lab 0021-0030, 01 83.2). Lab before/after: `<M>/pixar-face/brow3/brow3e.png`.
  - `BROW_DROP`: June's brows are 5 mm lower, so they act below her fringe. faceFields and the creases take `A.browL[1]`.
  - `CHIN_DEF`: a groove between the lower lip and the chin; June's chin pad sits a little forward (r12: "no jaw or chin plane"). It's mild; a stronger jaw plane is still open.
  - `NASOLABIAL` (no dip, wider), `SMILE_CORNER.back` 0.0024, `WRK_UNDER` 0.0006: a smile's fold is a soft cheek volume (`<M>/pixar-face/smile/smile.png`).
- `d2210d5a`: `LIDS.upSquint` 0.08 (r12: heavy-lidded smiles); browDown's bunch is a round bump (`BROW.bunchR`: the x/y step product was a pale box between the brows on the worried face); June's `BROW_DROP` 0.003, since pixar-body's 1eaffeda raised her fringe.
- `9834891c` and `7d09ecad`, critic r13's MUST FIX (blind, 1eaffeda: lip-sync fell to 3 on the OO; `critic-r13.md`). 0986c4d2's draw-in and seal had gone too far: a nub with a black dot, a black smear in 12's light. Now `PUCKER` narrow 0.48, fwd 0.0095, a bigger hole (`hole`, `holeW`/`sealW` 0.66), and the hole's rims roll out (`evert`, `evertY` in sealH). materials.ts `LIP_PURSE` gives a lip-coloured ring; `MOUTH_IN_RIM` is wider and lit more. face.ts `MOUTH_SHADE.seal` 0.9 and `.round` 0.6 darken the teeth in a round mouth. face-rig.ts `SEAL.open` [0.12, 0.35, 1] lets the seal go into the next vowel; R's pucker is 0.55, so it never seals. Before/after: `<M>/pixar-face/oo3/oo3b.png`, `oo3/c/row.png`.
- (`7d09ecad`) face.ts `PUCKER_OPEN`: a pucker yields to the funnel as the jaw opens and never exceeds 1.1. At 12 11.92 the W's pucker (1.26) over "want"'s opening jaw made a jagged star. `MOUTH_SHADE.round` 0.8 and `roundMin` keep the teeth dark inside a pout. Before/after: `<M>/pixar-face/oo3/d/d.png`.
- `8f0a011d`: lipsync `LEAD.fv` 0.065, `LIPS.fvMin` 0.12 and `FV_OVER.half` (the next vowel's stretch halved under the bite), so an F before a vowel ("fix", "from", 19 52.98/53.32) bites for 3 frames. `TH_OVER_FV`: a TH's tongue takes an F's tuck away ("of them", 12 13.8: keeper's tongue 1.5 mm through the lip and chin).
- `e22f3cf8`: face.ts `LID_CRESCENT` from 0.15 and to 1.3, so a smile's lower lid arches instead of sitting flat as a separate pad (r13). Lab: `<M>/pixar-face/lids/lidsb.png`.
- `1b4d4401`, for critic r14 (blind, 7d09ecad: face 4, lips 4, eyes 4, appeal 3; `critic-r14.md`):
  - **Stressed open vowels bigger.** `JAW.open` is 0.32 (0.24) with the lips' share at `JAW.lipK` 0.82 of it, so the chin drops further and the face lengthens. The A viseme's jawOpen is 0.85 and lipsync `GAIN.func` 0.78.
  - **June's chin and neck.** `JAW_TAPER`, a domain warp of rig.ts FACE.jaw in `jawSDF`, narrows the jaw toward the chin (June 16%, Felix 12%). `NECK_THICK` makes June's neck 14% thicker at its foot, tapering to its own radius at the head. Thicker all the way up, the neck's top showed inside a wide-open mouth as pale crescents at the corners; watch for that if the neck changes again.
  - `TONGUE.out` 0.0048 and `outUp` 0.0045 fix TH's tongue through the chin at 12 13.8. 8f0a011d's TH_OVER_FV wasn't the cause. `MOUTH_IN_RIM_X`.
  - Lab and scene before/after: `<M>/pixar-face/r14/` (`lab.png`, `row2.png`, `e_mouth.png`, `e_16.png`).
  - The corner channels' amplitudes that read at 480 px were sent to pixar-acting.
- `f91bf65c`, approved by main from before/after stills (`<M>/pixar-face/chin2/prof.png`, `pa.png`, `lab.png`): **a chin of its own.** June's `APPEAL.chin` is lower, further forward and fuller (c [0.024, 0.09], r 0.028/0.026/0.021, k 0.02); Felix's likewise, milder. `jawCut.front` is 6 mm lower; `JAW_TAPER` June 0.22, Felix 0.16. The next step, if a critic still asks, is the chin's front 3 mm further forward; main chose this step over that one.
- `c45b9e8b`: **the corners in speech** (main's ask for r14's "mouth corners rarely pull"). lipsync.ts `CORNERS`, `MOODS`: each phrase has a leading corner, the side alternating, with a mood shape from the tag in force (wry/warm/hurt/angry/neutral), eased so the mouth rests lopsided between words, plus a corner accent on stressed words (wordStress ≥ 1.2). pixar-acting was asked to scale its own mouth keys while speaking. Strip: `<M>/pixar-face/corn/rows.png`.
- `be146761` (committed as 0d67e9aa): `MOUTH_BAG` is wider and higher (y 0.007, ry 0.03, rx 1.08). With JAW.open 0.32, the neck's top showed past the bag's corners as pale "fangs" in a laugh. `<M>/pixar-face/fang/hzp.png`.
- `4da005e9`, for critic r15 (blind, aa3234e9: lips fell 4 → 3; `critic-r15.md`):
  - **T/D/N/S closed, the tongue behind the teeth.** lipsync `ALV` brings the jaw down to 0.14, by `pre` 0.85 before a vowel and `post` 0.5 after the word's last vowel; it comes late and fast, like a closure. `TONGUE_JAW`: the tongue tip rises only with the jaw nearly shut. "Ten", "percent's" and "not" (16 22.62-23.54) had been open mouths with the tongue out.
  - **No smear in three-quarter.** face.ts `STRETCH_ASYM` 0.15 caps the difference between the two sides' stretch. CORNERS' angry mood presses a corner down instead of stretching one side (16 30.17).
  - `<M>/pixar-face/r15/c.png`.
- `a2bc9479`:
  - `GAIN.content` 1.22 and `stressK` 0.28 open content words further (r15: "the jaw barely drops").
  - face.ts `LIDS.worryOpen` 0.12: the grief brow opens the eyes (r15: counting-her "sleepy more than hurt").
  - An x doesn't close the jaw.
  - `LID_AO_ALB` is named but unchanged. Lid discs in three-quarter (r15) are still open: darker lid AO barely showed, and a longer LID_FOLD.reach blotched the lids as they turned (`<M>/pixar-face/disc/zb.png`). Next idea: a crease line at the shell's top edge, or shading the shell's base toward the face's normal.
- `3fbd1695`: sculpt-face.ts `LID_SKIN`. Beyond the eye's opening (above 0.85 rad, below 0.8 rad of elevation) a sphere at the lid shells' outer radius joins the head, so the lids fold out of the skin rather than sitting on it as discs (r15). `<M>/pixar-face/disc/ze.png`.
- `c9310685` (committed as a284e01e), for critic r16 (blind, 55cf456d: face 4, lips 4, eyes 4, appeal 3; `critic-r16.md`):
  - teeth a warmer ivory, darkening toward warm brown in the mouth's shadow (`TEETH_LOOK.shade`): no more "gum guard" olive;
  - one soft forehead fold (materials.ts `WRK_FOREHEAD_Y`/`_W`), where a row of cos folds read as scratches;
  - lipsync `W_HOLD`: the jaw waits for a W's pucker ("want", 12 11.96).
- **Tried and dropped: slimming June's jowls front-on** (r16: "a pear-shaped jowl"). The patch is `<M>/pixar-face/lowertaper.patch` (`LOWER_TAPER`, `lowerWarp`): a domain warp narrowing the lower cranium, jaw and cheeks.
  - Scaled whole, the face caved in round the unwarped muzzle: a dark wedge from the lips to the cheek in profile.
  - With the middle kept (x0), it left a crease where the taper began.
  - Stills: `<M>/pixar-face/pear/lab.png`, `labc.png`.
  - Next: reshape the base ellipsoids in rig.ts FACE (jaw r x, cheek c y higher, cranium; pixar-body's file, ask first), so the cheeks sit higher and the jaw narrower. The lips' frame re-measures itself (mouthFrame), but check the lab's visemes and the lip QA.
- **Tried and dropped: a jaw plane** (`<M>/pixar-face/jawplane.patch`, sculpt-face.ts `JAW_PLANE`): each side of the lower face cut 2-3 mm flat by a plane facing out, down and forward, inside a soft region. On the round face it made a facet with a crease along its edge, a jowl line from the mouth to the ear in profile (`<M>/pixar-face/jp/jp.png`, `jpc.png`). A jaw for r12/r13 needs a different idea: a narrower lower face in the base ellipsoids (rig.ts FACE.jaw, pixar-body's file), or a soft taper toward the chin, not a cut.
- **A fragility for pixar-acting** (told them): a sculpt-face-only change flipped acting's knit/lift accent at 01 40.167. Their accent parity reads geometry.

**Next, in order:**
0. Whatever critic r15 names on the face. June's neck (pixar-fixer has her neck step).
1. r11's smile creases at the mouth corners and outer eyes (19-ada-at-dawn at 60.23, full size): check them after 3833e7e1's single crow's foot. The mouth corner's double fold is lipCornerPull's corner pit (z −0.0034) plus NASOLABIAL.
2. Felix's mouth in 12 still reads as a dark hole with stripes at the pack's scale. If the critic says so again: the tongue's magenta under the blue light, and the inside's black near the lips.
2. The smile's stacked creases at June's mouth corner (19 at 60.23, the lab's t 21): the nasolabial fold plus a second short crease under the corner, from lipCornerPull's corner pit (its z −0.0034). Make it one fold.
3. Closed lids standing proud as round caps (16 counting-her portrait at 33.76).
4. The open "o" wider (critic: about a third of face width): AW and A are narrow beside Pixar's; try lipStretch on A/AW, or a wider mouth (hw) as a design change.
5. The older list below: the mouth's inside, Felix's eye-corner smudge with EYE_ORBIT, June's lash wing, the goggle lower lids, the keyhole between a pucker and an open vowel.

## Run 2's resume (superseded) (written 2026-10-18 ~22:45 UTC, end of run 2; for a session on any machine)

HEAD of the face work: `c3f7c28b`. Critic r9 (blind, on a3d9f7ad: appeal 3, face 3, lips 3, eyes 3; `critic-r9.md`) named these face items; the first three are done in this window, the rest are next, in order. Each says what was found, what was tried, and how to check. Tools in the repo: `tools/toyface/` (oo.mts: the mouth's opening offline, no browser; lsync.mts: the speech channels per frame; prof.mts, cheekx.mts, stills.sh); look-dev views `?toydbg=N` (materials.ts); the lab's `&ch={...}&blink=` (look-toy-face.ts). Set up a worktree with its own vite as in "How to check" below; judge at full size beside `ref/pixar/bar/` (rebuild the bar on a new machine with `tools/gauntlet/fetch-ref.sh`).

**Done this window (2026-10-18 20:35-22:45 UTC):**
- `dbcafec8` June's jaw line rolls round toward the ear (`JAW_SOFT`, r8's grin "mask edge" at 19 51.07-51.82).
- `f22ae705` M/B/P close: during a closure the jaw channel comes up to `CLOSE.jaw` and the lip-parting shapes (funnel, lips off the teeth, tongue) give way (lipsync.ts `CLOSE`, `LIPS.closeMin` 0.085 = 2 frames). r9: the mouth was open with the teeth showing on "job" (01 40.30), "being" (16 45.67) and "predict" (01 91.05): the jaw channel stayed at the vowel's height and a rounded vowel's funnel parted the lips. Acronyms ("AI") count as stressed: "AI" opens 1.34× "was" (r9 asked ~1.5×: `GAIN.emph`).
- `cc95404e` the round OO and `c71664d5` the eye in its socket:
  - OO/W/"sure"/"we're" part in a small round hole, not a slot: new morphs `sealA`/`sealB`/`sealF`/`sealH` (face-rig.ts `SEAL`, `sealOf`; sculpt-face.ts `PUCKER.sealW`, `sealP`, `hole`, `holeW`): under a strong pucker the jaw's and the funnel's parting is taken back at the lips' sides and the middle opens on a softened ellipse; the seal gives way as the jaw opens wide (`SEAL.open`) and shuts with `mouthClose`. The drawing-in is even across the mouth (`narrowM`, `PUCKER.flat`; round in x, the middle drew in most and the hole came out a diamond) with the sides coming forward onto the mouth's arc (`arcFwd`, `PUCKER.arc`); `PUCKER.narrow` 0.45 and `FUNNEL.narrow` 0.2 (even, they reach the corners). face.ts `ROUND_OVER` skips its lip raise under a sealed pucker (it opened slits to the corners). Measure: `npx tsx tools/toyface/oo.mts <out> june U,W,O,R` (U 14×12, W 15×9, "sure" 18×14; O 38×21 unchanged). Offline lip-cross (`<M>/pixar-face/tools/lipx.mts`, RAND=200): 0.
  - The eye sits in a socket from the side (sculpt-face.ts `EYE_ORBIT`, June/Felix/Ada): an ellipsoid beside each eye's outer half brings the temple and cheekbone forward round it, so in profile and from behind the brow and cheek make the outline (r9: June's foreground eye a grey lens past her cheek, 16 at 24.0 and 31, 01 at 89.5; the lab's 0020/0022 goggle eyes). June's lash wing is off while it's on (`LASH_WING`: buried, its tip a loose speck).
  - QA (face kinds + self + skin/cloth/penetration, `--jump 0`) on 16/19/14/01: 16 penetration 2, self 1, cloth-through 1; 19 skin-through 1, cloth-through 3, penetration 5; 14 penetration 1; 01 self 3, cloth-through 2, skin-through 1 (June's right hand in her cardigan at 96.1, acting's, in the baseline). All within keeper's 747b476a baseline; iris-hidden, lid-through, teeth-through, lip-cross 0. June's closes checked at full size in both aspects (01 39.8, 16 33.76, 19 51.4 and 54): no specks, the wing gone cleanly (`<M>/pixar-face/w2/jc/`).
- Before/after stills: `<M>/pixar-face/w2/` (mc/ the r9 moments, before | after; lc/ the lab; tri107.png, stc/tri19.png the jaw line).

**Next, in order:**
1. **The mouth's inside in the cool light** (r9: "a flat lavender or black mouth interior", 12 at 10.79 and 11.96-12.38): the tongue lit lavender by the moon's direct light. Tried at the wrap: `TONGUE_LOOK.direct` 0.4 and a darker red, `TEETH_LOOK.direct` 0.8 (face.ts; `c3f7c28b`, colour only: the tongue is darker and redder at 12 10.79, still a little purple). Check 12 10.79 at full size; next would be an occlusion inside the mouth that deepens with a small opening.
2. **A dark smudge at the outer eye corner** with `EYE_ORBIT` (Felix, 12 at 10.79, screen right eye): the baked occlusion in the crevice between the lid shell and the socket's side. Try the orbit's centre lower (`c[1]`), or less `LID_FOLD` there. And seat June's lash wing on the socket's surface to bring it back.
3. **The goggle lower lids** (r8, still): `EYE_MOUND` (sculpt-face.ts, OFF) was tried again: the skin rose over the iris at the nose side (lab t0: the iris cut). A sphere's blend can't tell the opening from the rim; it needs an aperture: the mound minus a cone round each eye's look.
4. **Stressed words bigger**: "AI" 1.34× "was"; r9 wants ~1.5× with a head nod on it (the nod is pixar-acting's).
5. **A pucker into an open vowel** ("want", 12 at 11.96): the seal lets go from jawOpen 0.2 to 0.55 (`SEAL.open`); in between, for a frame, the opening is a keyhole.
6. **The pale tab under Felix's ear** (19 at 60.6, `JAW_BACK`): unchanged by `JAW_SOFT`.
7. The neck's top in profile; June's eyeball in profile at the inner side; the brows bending more (the older list below).

## Run 2's first window: its resume list (19:35 UTC; items 1 and 2 done in the second window, 3 and 4 carried into the list above)

HEAD of the face work: `4633cd08` (+ notes to `9d35becd`). Critic r8's face items left, in order. Each says what was found, what was tried, and how to check. Tools in the repo: `tools/toyface/` (prof.mts, cheekx.mts, lsync.mts, stills.sh); look-dev views `?toydbg=N` (materials.ts); the lab's `&ch={...}&blink=` (look-toy-face.ts). Set up a worktree with its own vite as in "How to check" below; judge at full size beside `ref/pixar/bar/` (rebuild the bar on a new machine with `tools/gauntlet/fetch-ref.sh`).

1. **June's cheek crease in her grin** (19 51.07-51.82; render `npx tsx render/frames.ts --video book-19 --at 51.07,51.4,51.65 --out <dir> --q '&toysamples=4'`, look at the screen-left cheek, x 440-800 y 380-700). Found: the "mask edge" is the JAW LINE, the rounded edge of the jaw's carve (sculpt-face.ts `APPEAL.june.jawCut`, k 0.026), seen from below as her head tips back in pixar-acting's laugh: the face's side turns sharply into the carved underside from the ear to the chin. `?toydbg=2` shows the band where the world normal turns from up to down; `?toydbg=3` shows no toyShade there (not JAW_UNDER). Tried and dropped: ending the cheek's lift above the jaw line (the cheek bump squashed below its centre; no visible change); `jawCut.k` 0.04 (softer near the chin, the line stays by the ear). Next: a jaw plane meeting the face at a shallower angle near the ear (`jawCut.back`), or a wider rounding only toward the back; check the lab (t 20-59, `&who=june&dy=-0.11&fov=20`) and 19 at 51.4, 01 at 39.8, 16 at 33.76; keep the jaw defined (row 1). QA: skin-through and self on 06 and 14 (head turns), then 01/14/16.
2. **The round OO pout** (01 40.97 "sure", 41.80 "we're"; close camera: `tools/toyface/stills.sh` frames or a `&toycam=` 0.5 m in front of the mouth). Done so far: the pucker draws the corners in harder and further forward (`PUCKER.narrow` 0.65, `fwd` 0.013, `FUNNEL.narrow` 0.3, U/W visemes with more funnel, the cap `ROUND_OVER.narrowMax` 0.85; past 1 the mouth's halves crossed in a crack). It is narrower and forward but still a slot from the front, with the old point at the lower lip's middle. Tried: a parted hole at the middle (`PUCKER.hole`, now 0): both lips came to a point, a diamond. Cause of both: the pucker narrows linearly in x and the jaw's lower-lip profile (`JAW.ell`) is compressed by it. Next: a corrective under pucker + jaw that drops the lower lip's SIDES (a U, not a V), and a parting whose outline follows the lips' own edge as an ellipse. Lab: t 12-14 front, 32-34 three-quarter, `&who=june&fov=10&dy=-0.085`.
3. **The goggle lids** (row 1; critic r8: "the lab sheet's lower lids are big round discs"). Ready to switch on: `EYE_MOUND.on` (sculpt-face.ts, committed OFF): a sphere 0.97 × the eye's radius in each eyeball, blended into the face (k 0.3 r), so the skin rises round each eye to the lids' rims. Tried on at 19:30 UTC: in the lab (June, t 1 and 21) the lower lids read as soft folds instead of discs and the eyes sit in sockets; in 16 at 24.0 (Felix) and 19 at 60.6 they look set in, a little smaller; face-kind toy-qa (`--kinds teeth-through,lid-through,lip-cross,iris-hidden --jump 0 --crops 0`) on 16, 14, 01: 0 issues. Not yet checked: the full QA (self: a hand to the face, 16's brow rub at 45.4; skin-through), Felix and Ada in the lab, the laugh's crescents with it, a ring of LID_FOLD occlusion round each eye. Turn on, check those, commit.
4. Smaller: a pale flat tab under the ear (the jaw carve's back wall, `JAW_BACK`; 19 at 60.6, Felix three-quarter; a slant back opened holes under the hair: shade it or soften the wall); the neck's top in profile (lab t 40).

## Run 2 log (2026-10-18 17:15-19:35 UTC)

- **(1) The jaw sliver: done, `b188e47f`.** It was geometry, not shading. The jaw's carve (`APPEAL.jawCut`) stopped at a cylinder 1.35 neck radii round the neck's axis, so the head kept an uncarved collar 2 cm proud of the neck under the whole jaw. Its wall, with the concave fillet into the jaw's underside, faced UP once the head pitched or rolled: lit by the room from above, a lavender strip (the shader's down-facing fixes never touched it, since it faced up). Found with the new `?toydbg=2` and `7` views (materials.ts). Now the carve stops 8 mm inside the neck piece (`APPEAL_NECK_CLEAR`), so the neck rises straight into the jaw's underside. Before/after, same frames: 01 89.6 and 16 24.0 (warm), 06 16.88, 16 33.76, 19 52.15 and 60.6, 12 11.46, 01 39.8. Regenerate: `tools/toyface/stills.sh <dir> <base>` (the before: `APPEAL_NECK_CLEAR.cyl` 1.35). The profile: `X=0 npx tsx tools/toyface/prof.mts felix` (the head's and the neck's outlines under the jaw).
  - QA (keeper's full toy-qa, every kind, both aspects) on 16, 14, 19 and 01: identical to keeper's baseline at 747b476a, kind for kind.
  - Left: a pale flat tab under the ear (the carve's back wall, `JAW_BACK`), seen in 19 at 60.6 on Felix in three-quarter; it was there before too. A slant back (`JAW_BACK.slant`) opened holes under the hair; next try shading it (extend `jawUnderShade` to vertices below the jaw plane just behind `jawCut.back`) or a gentler wall.

- **(3) The mouth's amplitude and (5) the laugh: `25935039`.**
  - lipsync.ts: a word's gain from the tag in force at it (`gainAt`, tagTimes), quiet 0.86 and hushed 0.7 (01's line 8 is tagged "quietly" then "frightened, almost angry", and was all quiet); the jaw's cut under rounding from rounded vowels only (a W's pucker took "was" down 40%); "we're"/"here"/"were" r-coloured. Measured with `npx tsx tools/toyface/lsync.mts book-01 JUNE 40.8 42.0` (the channels per frame, no browser).
  - OO/W: `PUCKER.narrow` 0.65 (was 0.5), `fwd` 0.013, `FUNNEL.narrow` 0.3, U/W visemes with more funnel, the cap `ROUND_OVER.narrowMax`. Better (narrower, forward, the O round) but the OO is still a narrow slot from the front, not Pixar's small round pout: see the next jobs.
  - The laugh's eyes: `LID_CRESCENT` (on a hard squint the lids and the lash arch: the middles stay, the sides come down; the lower lid capped at `lowMax` so the crescent shows the iris, fixed in `4633cd08` after pixar-acting's laugh showed white slivers at 19 51.4), `LIDS.squeeze` (a shut eye under squint closes high). Stills of the fix: 19 at 51.07, 51.4, 51.65. The values for a Pixar laugh were sent to pixar-acting (cheekRaise 1.2-1.25, squint 0.6, blink 0.9-1 on each "ha", 0.3-0.5 between).
  - F/V on "future" (01 91.55): already visible at close range since 7184c1a2 (the critic's r8 pack predates it); in the wide it's small.

## Done (pushed)

- `00c36c00`: the face split out of `character.ts` and `sculpt.ts` (a pure move). `0d547e65`: the channel API. `fbc6590d`: the face lab.
- `9c0baeaa`: **the morph-target rig.**
  - The parts: sculpted lips, a cut mouth, teeth, a tongue on an arcing jaw, the mouth's far wall (`MOUTH_BAG`, the mesh `mouth`).
  - Fixed: `LIP_SEAL` (no lip-cross), the corner specks, the jaw's normals.
  - Keeper: clean against the baseline.
- `1510608f`: **appeal and corners.**
  - The jaw line (`APPEAL.jawCut`), chin pads, Felix's jaw corners, a nose bridge and nostril wings.
  - The lips thin into the corners (`CORNER`, `MOUTH_CORNER_*`). A smile raises a nasolabial fold (`NASOLABIAL`).
  - `JAW.open` is 0.24.
- **Critic r3-face (on 9c0baeaa)** scored rows 1–4 at 2. Its largest gap: the upper face is dead. Critic r4-acting (0b8fd2fe) raised rows 1–4 to 3.

- `5bcf6773`: **the upper face and the visemes.**
  - The brows bend (`BROW`), and the lids follow the face (`LIDS`).
  - A new channel, `chinRaise` (`CHIN_RAISE`); stronger `CHEEK` and corner-depress fields.
  - Creases from the channels (`toyWrinkles`, `WRK_*`); the lab's expressions stronger and asymmetric.
  - Visemes:
    - O is rounder; U and W pucker (`PUCKER`, `FUNNEL`, through a round soft region).
    - FV shows the top teeth (`TUCK`).
    - The L and TH tongues (`TONGUE`); the lower teeth are level; A shows the upper teeth.
    - `JAW.ell` is 0.38.
  - Felix's chin is one pad. The lips are deeper (`LIP_*`). The stubble and speckle grain is filtered.
  - My QA on 01/14/16 (the face, skin and penetration kinds): no face items. The rest are hands, the top and the outer layer (pixar-body's).
  - Stills are in `<M>/pixar-face/`: `ex2/felix`, `ex1/june` (the expressions), `vis1`, `vis2` (the visemes).

- `161d5264`: **the creases, broad and soft** (`WRK_*`, about 3× wider). Each side's weight blends across the middle, and the knit's pull to the middle stops at the middle (crossing it, the sides folded over into a hairline up the forehead).

## Window 3 (2026-10-18, 02:00-07:00 UTC)

- `76097ac1` (+ pixar-body's `13562a80` in character.ts): **one neck.**
  - The head has no neck stub (`NECK_JOIN.stub` false). The neck piece rises into the head (`top`, `topR`) and is skinned between the neck and head bones (`blend`), so where it enters the head's underside (a clean crease, the jaw line over the throat) never moves on the head. Checked: its top stays inside the head at every turn (`<M>/pixar-face/neck/cover.mts`), 06's head turns QA clean for the neck.
  - Its shade under the head is baked, `toyShade` (materials.ts), and it takes no shadow map (the chin's texels drew a jagged wedge down the throat). Its occlusion is smooth in the distance to the head (`ao`, `aoFade`).
  - Tried and dropped: a fillet from the neck onto the head (cut where it lies on the head's skin, its edge sparkled and opened a crack onto the inside of the neck).
  - Skin colour (materials.ts): Felix's "pewter/lavender" band under the jaw was the moon's blue DIRECT light on the strip the lamp doesn't reach (found by zeroing the light terms). `SKIN_COOL` brings a cool direct light on skin back toward the skin's hue; `SKIN_WARM` (the predecessor's patch) for the indirect; `STUBBLE_UNDER`, `SKIN_UNDER_SPEC` where the skin faces down; `JAW_UNDER` (sculpt-face.ts) shades the jaw's underside.
  - The brow bridge (critic r6, 16 31.4-32.1): `BROW.bridge` (browDown squeezed a crease across the bridge) and the knit's creases as bells (`WRK_KNIT_W`).
- `b64878a7`: **the neck round and graded** (the director: "a paper cutout"): `NECK_ROUND` darkens it toward its sides as they turn from the lens (its toyShade carries a +2 mark), the occlusion deepest at the crease and fading over 4 cm.
- The r6 "grey slab" on Felix's temple in the rub is the hand's cast shadow (keeper softened the pendant's shadow); the r6 "mouth interior under the jaw" (19) was the old stub and the pewter band.
- `2255fefd`: **the mouth in the scenes rounds, and the lids fold.** lipsync.ts is mine since window 3 (the director moved it from pixar-acting; keep `lipsyncAt`'s signature and return shape, acting uses `jaw` for its press between words).
  - lipsync.ts: `ROUND` (rounded shapes spread into their neighbours, the jaw opens less under them), `JAW_OF` and `GAIN.emph` up, magic-e long vowels, open or r-led u and r-coloured vowels round, a word-initial y is a glide.
  - face.ts `ROUND_OVER`: a rounded mouth cancels the smile's corner pull and stretch; an open jaw evens the one-sided corner channels (the torn wedge, 16 23.54).
  - sculpt-face.ts `LID_FOLD`: the lid shells' occlusion takes the face, the face's takes the eyes; lid material aoAlb 0.45 (face.ts). The lids read less like discs.
- `b10daa5b`: **an open rounded mouth is an oval**: `ROUND_OVER.corners` (the corners down a little when rounded and open) and `FUNNEL.oval` (the funnel parts the lips on an ellipse). The point at the lower lip's middle is smaller, not gone.
- QA this window: 06 skin-through/self/penetration (the head-turn case) clean for the neck; 16 lip-cross/teeth-through/lid-through/iris-hidden 0 issues at 2255fefd. Keeper's skin parity at d4f17561: lamp-lit cheeks barely moved; SKIN_COOL dimmed the dawn faces ~11%, keeper compensated (17368a08).

- `7184c1a2` (after the 04:00 pause, the window extended): **a visible F/V.** "Fine." starts at 82.17 (01), not 82.06: the critic's frame was before the F. During the F the jaw was already dropping into the "i". Now the jaw channel is held near shut while F/V is on (lipsync.ts `FV_JAW`; only the channel: the `jaw` lipsyncAt returns stays as spoken, or acting's press between words closes the lips), the bite holds `LIPS.fvMin` 0.1 s, FV's upperLipRaise 0.95. Before/after: `<M>/pixar-face/fv2/fv.png` (82.14-82.22).
- `bf4d6724`: `ROUND_OVER.corners` 0.4 -> 0.65: the lower lip's middle point smaller again (`<M>/pixar-face/oval/sc3.png`).

## The next gaps, in order

1. **The point at the lower lip's middle** on open rounded vowels (smaller since b10daa5b). Its cause: the jaw's lower-lip drop (`JAW.ell` profile, faceFields' jawMask) is compressed when the pucker draws the corners in, so the lip's middle drops most; `ROUND_OVER.corners` and `FUNNEL.oval` only soften it. Next: a pucker-and-jaw corrective that drops the lower lip's sides (a new channel, or a shaped field in lipPucker that only shows with the jaw).
2. **The neck's top in profile** (seen in the lab at t 40, `<M>/pixar-face/prof/b40.png`, after 76097ac1): from the side, the neck under the jaw and ear reads as a dark brown collar band (the baked shade and occlusion near the head, `NECK_JOIN.shade`/`ao`, strongest where the head's underside is close behind the jaw). Lighten them toward the back of the neck (weight by the normal's z), and check the front views stay graded.
3. **June's eyeball past her cheek line in profile** (critic r6, ada_fg.jpg): the eye sits `proud` 0.22 r out of the face (rig.ts ADULT_EYE). An orbital fill behind the outer eye corner, or a smaller `proud`, checked in the lab's profile (t 40-59) and three-quarter (20-39).
4. **The brows bend more** on the inner and outer keys at the same channel values (`BROW.innerUp`, `sadDrop`, `outerUp`; the director: they slide and rotate as one shape).
5. **The jaw and chin plane** in three-quarter: the mouth slides onto a jowl with a hard dent at the near corner (01-june-my-job_land x820-940 y640-680; `CORNER`, `APPEAL.jawCut`).
6. **The goggle lids**: still visible shells; next would be a socket rim in the head sculpt so the shells' edges tuck under skin (the eye is proud of a convex face, no socket: the shell meets the face in a circle of radius ~0.74 r).

## How to check (window 3 additions)

- Mouth close-ups at the critics' moments: `<M>/pixar-face/lips/run.sh <out>` (cameras in `lips/cams.txt`; `SIDES="a:5191"` for after only).
- The neck: `<M>/pixar-face/neck/cover.mts` (does the neck's top stay inside the head at every turn), `shape.mts`, `aoprobe.mts`; the throat close-up camera in `neck/` renders (01 94.19 FELIX, 01 40.5 JUNE).
- Debugging a colour on the skin: zero one light term at a time in materials.ts' lights block (the pewter band was the direct light, found that way).

## Parked at the 23:00 UTC wrap-up (window 2; the neck items below are DONE in window 3)

- **The neck is mauve in shadow** (critics r3, r4; keeper measured it: hue 348° against the cheek's 16°, at 16 24.04). It's the light: the neck sits in the head's shadow under a blue room.
  - Tried: `<M>/pixar-face/wip/skin-warm.patch` (a `TOY_SKIN` define; the indirect diffuse on skin pulled to its own hue, `SKIN_WARM`). It barely changed it.
  - So the blue also comes from the specular, the clearcoat and the sheen reflecting the room. Next: warm or damp those on skin where it's occluded or shadowed (e.g. scale `indirectSpecular` and the clearcoat by the AO, or tint them toward the albedo), or ask keeper for a warm under-chin bounce.
  - Measure against keeper's crops `<M>/pixar-keeper/neck16.png` and `neck01.png`, then have keeper re-run skin parity.
- **Stripes under Felix's jaw and on his throat** (critic r5: 01-june-enters still; the port strip at 94.19). pixar-body says they're in `neckField` (sculpt-face.ts, mine).
  - The close-up: `<M>/pixar-face/throat/book-01_0094.190.png`, a free camera from `tools/headpos.mts` (`DIST=0.7 TY=-0.12 DY=-0.1`).
  - The diagnosis: under the jaw, the head's neck stub (`headUnder`'s cone, radius 1.03→1.0 × neckR) and the neck piece (`neckField`, 1.0→0.97 × neckR) run parallel about 1 mm apart, so they interleave in stripes. The stub's end makes June's U seam.
  - The fix to try: make the two surfaces cross at an angle, not run parallel. Taper the stub inside the neck piece quickly below the jaw (e.g. 1.03 × nr at y −0.01, down to 0.85 × nr at −0.04): the change is then one clean line, ideally hidden in the jaw's shadow. Then match the shading across it (the neck piece's AO and colour against the stub's).
  - Check head turns at 06 2.9 and 7.5 s (the old note: the stub's foot swung out through the shirt).
  - Tried at the wrap-up and parked: `<M>/pixar-face/wip/neck-stub-taper.patch` (`NECK_STUB`: waist 1.03 × nr at y −0.006, foot 0.8 × nr at −0.045). It's worse: the stub becomes a bulb under the jaw, wider than the neck piece, with a step below it (`<M>/pixar-face/throat2/`). Also tried the other way round: the neck piece's top at 1.07 × nr, over the stub. Far worse: the two interleave in stripes all over the throat (`<M>/pixar-face/throat3/`). The neck piece rides the neck bone and the stub rides the head, so whenever the head turns they cross in a pattern; no radius makes two near-coincident surfaces safe.
  - Next, structurally: keep the stub at least 3 mm clear of the neck piece wherever it shows, with its end inside the collar. Or make the visible neck one mesh: the neck piece alone from the collar up into the jaw, with the head carrying no stub below the jaw's underside, and the junction hidden by the jaw's own overhang (`APPEAL.jawCut` gives it one now). Check head turns (06 at 2.9 and 7.5 s) and skin-through.
- **June's neck seam at the chest:** the head's neck stub ends in a U on the neck piece.
- **The lid discs** (the director at 5bcf6773): each lid shell shows its round outer edge as a skin-coloured disc round the eye (smile, laugh, angry, tired, skeptical). Blend the lids into the cheek and brow: maybe fade the lid's outer rim into the skin (an alpha or AO edge), shrink the shell's reach, or let the face skin cover the shell's edge.
- **The facepalm** (16, 45.8 and 46.25; critic r5, a MUST-FIX) is penetration, not draw order. No face material changes depthTest or renderOrder. The proud eyeball comes out through a palm laid on the face, and the fingertips go into the open mouth. Reported to main for pixar-acting / pixar-body (the hand's target sits about 1 cm off the face). Crops: `<M>/pixar-face/palm/pair.jpg`.

## Window 2's next gaps (superseded by window 3's list above)

1. **The neck** and **the lid discs** (above).
2. **The visemes in the scenes are pixar-acting's** (amplitude, "AI", mouthClose, the lead). I've told them the channel changes.
3. **The eyes** (row 4): a cornea highlight, a wet line on the lower lid, the lids' shapes (heavy-lidded subtext).
4. **The teeth:** a gum line and softer ends. The modiolus bulges look lumpy on a pucker (`CORNER.mod`).

## How to check

- **My worktree:** `<M>/pixar-face/wt`, with vite on `:5191` (`npx vite --port 5191 --strictPort --host 127.0.0.1` from inside it).
  - Sync it with `git -C <wt> fetch`, then save my edited files, `git checkout -- .`, `git checkout --detach origin/main`, and copy them back. A checkout refuses while my files differ from the new HEAD's.
  - Render against it with `--base http://127.0.0.1:5191`.
- **Offline tools** (`<M>/pixar-face/tools/`, run from inside the worktree with `npx tsx ../tools/<x>.mts`):
  - `lipx.mts [id] [res]`: keeper's lip-cross check, emulated. `RAND=200` fuzzes it.
  - `chin.mts`: the jaw against the lower teeth.
  - `bag.mts <id> dy dz ry rz rx`: the mouth's bag inside the head.
  - `headpos.mts <video> <ACTOR> <t,…>`: a free camera in front of a face.
- **Keeper's lip view:** `npx tsx tools/toyqa/lipview.mts book-01 22,39.8,101.6 <out> --base http://127.0.0.1:5191`.
- **The lab:**
  - The expressions: t 0–9, with `--q '&who=felix'`.
  - The visemes: t 10–19, with `--q '&fov=10&dy=-0.085'`.
  - The corners: `&fov=6&dy=-0.1&dx=0.04`.
- **QA:** `npx tsx render/toy-qa.ts --video book-NN --out <dir> --crops 0 --base http://127.0.0.1:5191 --jump 0 --kinds skin-through,cloth-through,iris-hidden,teeth-through,lid-through,lip-cross,penetration,self`. That's about 20 minutes for 01, 8 for 14 and 10 for 16.
