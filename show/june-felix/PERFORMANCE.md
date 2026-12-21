# June & Felix · The December performance pass

[Open the offline player](review/performances/index.html) from a checkout.
Press **Play** at 1× with sound. The studio takes use the film poses,
props and soundtrack. The blue sweep makes it easier to see the face
and hands. The finished interludes on the site still use the earlier
performances.

## Claude handoff

**The source is ahead of the pictures.** The project already has 50-bone rigs, articulated fingers, facial controls and fitted lip surfaces. Keep the character designs, dialogue, music, cut timing and subtitles. The user prioritizes precise, expressive speech, followed by believable physical acting. The user asked to wrap up this pass on December 21.

| What to open | What it establishes |
| --- | --- |
| [Review player](review/performances/index.html) at `956222bac` | 35 studio excerpts including four paired comparisons. 5,386 frames and 42 visible release markers. These were made at different points during the pass. |
| [June’s spoon before and after](review/hands/June-spoon.mp4) and [the still](review/hands/June-spoon.png) | Scene 09, June's right hand at f885. The right panel shows the first corrected grip. [Live](review/performances/Live.mp4) and [Knock](review/performances/Knock.mp4) include that revision. Later thumb, skin and wrist work still needs fresh pictures. |
| [Native hand surface](hands.hpp) and [grip](grip.hpp) at `c2a3c9036` | Current source. The index curls at both joints, three fingers spread for the pickup, and the opposing thumb slides along the stem. The thumb branches from the palm. The skin yields where pads meet. The weighted wrist, release, phone, kettle, glass, paper, spoon, fist and blink or eye-rub work spans earlier commits too. |
| [Shutter](lip-shutter.hpp) at `23c9f7017` | Limits separation during motion blur in the moving head frame. [The geometric check](review/Shutter.csv) covered 83,828 speaker frames in 36 scenes. No splits above 0.035 mm at 1,763 pressed centres. Full-buffer spot checks included 01 f109. New lit footage remains outstanding. |
| [Blender cast](review/actors) and matching scenes at `3d3d12d8f` | The last matched lip checkpoint, built before the later hand work. The portable set passed 78 takes at 815 sampled frames, the full lip pass, and 3,143 send-off frames. Assembly matched 41,914 frames and 684 camera shots. The full apartment replay was interrupted after reporting frame 5,401. Repeat it after re-export. |

### Next hand pass

1. [Two outstanding flags](review/hands/Contact-flags.csv) came from a diagnostic that sampled every 19th frame in each mesh density. Inspect **01 f855, June left thumb against the palm**, and **15 f247, Felix left little finger against the palm**, including the approach and release. The depths are nearest-surface estimates. Use the actual triangle check below to confirm. Check **17 f1030–1143** for the staggered fingers on the page, including f1105. A sample cannot rule out other issues.
2. The [bone survey](review/hands/Bones-before-thumbnail.csv) passed 175,436 visible hand poses across 37 takes just before the last small thumbnail adjustment. The [final standard 09b surface pass](review/hands/Knock-skin.csv) passed all 708 hand poses including nails. The last 1.45 mm thumb slide cleared 57 sampled positions in each mesh density. Repeat the full motion, skin and prop suite on the new head. The 240 Hz spoon sweep passed before that last adjustment. Watch the whole 09 f839–1024 lift and 09b retreat at speed.
3. Keep [the joint motion](finger-motion.hpp), [wrist](wrist.hpp), [final contact solve](settle.hpp), [dessert](dessert.hpp), [page](clearance.hpp) and [eye rub](letter.hpp) in sync. The palm, web and thumb have explicit triangle ranges for shading and light transport. [Blender binding](library/rigging.py) handles the new 24 × 4 transition and older exports. Rebuild and test the new bind on a posed mesh. Fitted native skin and interpolated Blender weights can differ.
4. Keep production rendering paused. Once the machine has headroom, use the load-gated studio tool for short takes. Keep previous files until the replacement has been checked. Refresh the [player data](performance_review.py) only after updating all associated comparisons. [Pairing](pair_rehearsal.py) needs matching camera cuts. The original comparison poses came from `46cafa68f`.

### Commands for the next session

From the repository root on macOS, use the existing dependencies and check the [prerequisites](README.md). The first group generates pose data and CPU checks. Run one job at a time, beginning with the focused cases. An empty scene list runs the full hand survey including the send-off. The full surface check can take a long time.

```sh
src=show/june-felix
out=out/june-felix
mkdir -p "$out/qa"
node_modules/.bin/tsx render/load.ts
nice -n 18 node_modules/.bin/tsx "$src/motion.mts"
nice -n 18 node_modules/.bin/tsx "$src/motion.mts" 20
for fine in 0 1
do
  exe="$out/check-hands-$fine"
  nice -n 18 xcrun -sdk macosx clang++ -std=c++20 -O3 -DJF_FINE="$fine" "$src/check-hands.cpp" -o "$exe"
  nice -n 18 "$exe" --skin 09b 09 01 15 17 > "$out/qa/hand-focus-$fine.csv"
  nice -n 18 "$exe" --skin > "$out/qa/hand-skin-$fine.csv"
done
```

For the remaining checks, compile `check-NAME.cpp` the same way at both densities. Run each without arguments. Use `handles`, `gestures`, `table`, `phone`, `tumbler`, `offer`, `food`, `spoon`, `pointing`, `sleeves`, `steps` and `shutter`. Also run `check-shutter --mesh 01 109 108 110 57` with the binary you built. The hand report prints the first failing face pair in each take. Hand IDs 0, 1, 2, 3 mean June L, June R, Felix L, Felix R. Parts 0–3 run from index to little finger, 4 is thumb and 5 is palm.

When short previews are appropriate, choose unused output paths. The rehearsal command checks the load gate itself.

```sh
nice -n 18 bash "$src/build.sh"
node_modules/.bin/tsx "$src/rehearsal.mts" --list
nice -n 18 node_modules/.bin/tsx "$src/rehearsal.mts" Live "$out/review/Live-next.mp4"
nice -n 18 node_modules/.bin/tsx "$src/rehearsal.mts" Knock "$out/review/Knock-next.mp4"
```

For Blender 4.5 LTS, follow [the cast build](README.md#build-the-character-files) and [scene packaging](README.md#edit-a-scene-from-a-checkout). Build fresh bind meshes with `cast.sh` before `actions.sh`. A refresh of existing actions alone cannot change hand topology. Reopen the new actor files and test posed hands, lips, both cameras and prop timing. Replace the actors, actions, Apartment, Send-off and camera archives as one tested set. Keep each Git blob below 100 MiB. The local `out/june-felix/stage` projects are conveniences. The checked-in files and the commands below work on a fresh checkout.

## Where to look

| Take | Watch and listen for |
| --- | --- |
| [Maybe. Split the difference.](review/performances/Before-and-after.mp4) | June keeps both closures in “Maybe” and moves the P of “Split” from frame 834 to 835. On “smarter” Felix finishes the S before closing for M. He opens on 960, four frames later than before. |
| [A fleece vest!](review/performances/Fleece-vest.mp4) | June looks down during “congratulations”. Felix expects more, takes a quick breath and draws his lower lip back twice for F and V. |
| [That’s engineering](review/performances/Engineering.mp4) | The changing rhythm of Felix’s hands and eyes as he builds his case, stops and starts again. |
| [Good enough](review/performances/Treaty.mp4) | June’s shift in emphasis from “Not perfect” to “Good enough”. Watch for the quick opening on “perfect” at frame 647. |

Each pair shows the previous performance from `46cafa68f` on the left and
the revision on the right. The two panels have the same lens, cuts and
audio clock. Switch sides during playback to isolate either one.
Choose a speaker’s name to repeat a line, or a word to hear its lead-in
and release. The buttons under **Release frames** jump to an opening
whose preceding frame shows a visible seal. Choose **smarter** and use
**Before f956** and **Revised f960** under the timeline to compare the
two instants. Use the arrow keys to step.
Frame numbers here are zero-based within the scene, at 30 fps.

For a quieter test, watch Felix’s joke fade on
[“Safe as a teakettle”](review/performances/Teakettle.mp4). Listen to the
two catches of breath and the change on “fine”. In
[“Silver?”](review/performances/Silver.mp4), watch June answer before the
smile can settle. Continue with [the letter](review/performances/Offer.mp4)
and follow Felix’s eyes off the page.

For the hands, start with [the trackpad](review/performances/Scroll.mp4)
and [the keystrokes](review/performances/Typing.mp4). Compare Felix’s
[point in portrait](review/performances/Point.mp4) with the two
[“don’t” gestures](review/performances/Ada.mp4). Follow June’s elbow
through [the pour](review/performances/Pour.mp4), then watch her fingers
settle [on the cup](review/performances/Teacup.mp4). At
[the knock](review/performances/Knock.mp4) watch the spoon and the eyes.

## What was out of time

The starting set was the 13 cuts in `c09800206`, 00–11 including 09b.
For each orientation, the MP4 and the HLS rendition of the same size
carried the same coded pictures across 38,840 frames in total. The
backup audio decoded in step with the scene recording. The HLS origin
after its 1,024 samples of AAC priming differed by 0.20 ms.

A second check followed the mouths in the decoded pictures for scenes
01–11. It compared changes in the pixels around each mouth with changes
in the opening on the original rig. Across 21,768 usable samples, the
strongest match over offsets of −3 to +3 frames was at zero in both
views for both speakers. That checks the delivered files. It cannot
exclude a device or player adding latency.

Individual consonants were early, late or lost. The fixes keep the
audio, captions, cut points and scene durations fixed. The timing
changes live in [the phonetic cues](retakes.mts),
[the motion bake](motion.mts) and [articulation](diction.hpp).
The [recording marks](release-marks.tsv) stay separate from the
animation keys. Use the [full comparison](review/performances/Timing.csv)
to inspect an individual word. Negative error means the mouth opened early.

| Measured release | Within one frame before | Within one frame now | Mean absolute error now |
| --- | ---: | ---: | ---: |
| Starting 13 cuts | 118 / 204 | 204 / 204 | 11.6 ms |
| June across all takes | 162 / 252 | 252 / 252 | 10.9 ms |
| Felix across all takes | 108 / 187 | 187 / 187 | 11.3 ms |
| Both speakers across all takes | 270 / 439 | 439 / 439 | 11.1 ms |

The starting set is a subset of the last row. Six earlier releases
could not be identified. Those count as misses and have blank times in
the sheet. Mean absolute error over the 433 detectable earlier releases
was 31.3 ms. This is a regression test on the voices used to tune the
acting. A fresh recording needs its own listening pass and new marks.

The [speech check](check_releases.py) looks for at least two sealed
frames, then an opening of 1 mm. In “obviously” and “helpful” a B or P
moves straight to a V or F. The lower lip rolls back under the upper teeth
and the threshold is 0.6 mm. The animated mouth can start preparing
before a word is audible. A broad comparison of aperture and loudness
still peaks with the mouth leading by one frame.

| Other checks against the same recordings | Before | Revised |
| --- | ---: | ---: |
| S into M and vowels beside F or V | 64 / 143 | 143 / 143 |
| First full seal after a vowel | 7 / 138 | 138 / 138 |
| Sibilants at the teeth | 61 / 95 | 95 / 95 |
| M into TH in “something” | 0 / 11 | 11 / 11 |
| Vowel held until the following F or V | 4 / 78 | 78 / 78 |
| Rounded W into a vowel | 33 / 71 | 71 / 71 |

These checks overlap. The motion audit also covers 2,979 spoken words,
651 fitted closures and 94 rapid releases. The sight-line check found
four covered word frames in 52,952 observations across the two views.
They are the two frames in each camera where the box passes in front
of the speaker in the Prologue.

## Editing the performances

[June](review/actors/June.blend) and [Felix](review/actors/Felix.blend)
already have articulated hands and faces. Keep their rigs, the
[actions](review/actors/Performances.blend) and the scene packages from
the same checkout. The [cast guide](library/REPERTORY.md) covers appending
an action. To edit a syllable, select **Face** and **Lip detail** together.
The main expression sliders are still available for the rest of the face.

The native skin is nonlinear. The editable rig fits 42 corrective shapes,
then samples 165 places along the lip line. A moving mouth corner can fall
between two of the original 41 measurements. The additional curves close
that gap and keep the inner surface attached. The last 24 controls on
each lead move the lips in depth and lift the pair without changing their
separation. This matters most just before a V or F. Every correction is
an ordinary shape key and driver. No script needs to run at playback.

[The reopened-rig check](library/check_lips.py) evaluates saved facial
curves at every visible frame. It checks both pads against the recorded
positions in head space, the seal across the mouth, thirteen rows inside
each lip and the timing of the spoken releases. The submillimetre checks
are in the local coordinates of the head sculpt. The skeleton and props
are checked separately in stage coordinates.

Use Blender 4.5 LTS and a new output name. This example builds a
self-contained timeline with sound and both cameras from the checkout.
The first scene frame is Blender frame 1. To find a frame in a longer
assembly, add the local frame number to the scene’s
`start` value in the accompanying JSON.

```sh
src=show/june-felix
nice -n 16 bash "$src/edit.sh" Dialogue.blend 01 02 13 18
nice -n 16 bash "$src/edit.sh" --camera Conversation.blend 02 --shot 1 --hd
```

## Repeat the checks

On a Mac with the [project prerequisites](README.md), Python and NumPy,
run these from the repository root. They check the motion and the saved
excerpts without rendering the films.

```sh
src=show/june-felix
nice -n 16 node_modules/.bin/tsx "$src/motion.mts"
nice -n 16 bash "$src/audit.sh"
nice -n 16 python3 -B "$src/performance_review.py"
nice -n 16 python3 -B -m unittest discover -s "$src" -p 'test_*.py'
```

The [player checks](review/performances/Verification.json) record each
excerpt’s source frames, hashes, picture clock and audio measurements.
Every picture must have the next 30 fps timestamp. Audio is checked
against the corresponding 44.1 kHz recording for the whole clip and for
each third. The player opens directly from disk.

**Production rendering remains paused.** After the hold is lifted, review
a newly lit cut of 02 in both orientations at 1× with sound. Check June’s
“people building” and “Maybe”, then Felix’s “smarter”. Repeat on the
encoded stream and fallback MP4 using the [delivery checks](README.md#check-the-delivered-word-shapes).
The rehearsal takes and Blender playback do not establish how a new
release plays on a physical phone.
