# book-05 (The Freezer) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 12:58 a.m., 21 minutes after book-04, the same kitchen. After a cold open at the freezer, Felix sits across the table from June, eating strawberry ice cream from the pint, and argues that training fixes it; June answers with evolution's sweet tooth, then invents Mink. It plays between No. 04 Go Hard and No. 05 Ice Cream.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/05/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/05-ice-cream.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/05/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/05/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/05/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/05/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/05/batch.html`, `~/Downloads/seedance/book-05/05-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/05/incoming/`, `out/seedance/05/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 05            # every shot in run order: ~/Downloads/seedance/book-05/05-<order>-<shot>/ and out/seedance/05/batch.html
python3 tools/seedance/card.py 05 w05-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 05 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/05/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 05 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 05 <clip> w03-a     # files it as out/seedance/05/takes/w03-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/05/takes/w03-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/stitch.py show/seedance/05/edit.json out/seedance/05/freezer-test.mp4
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`05-07-w06-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-05 only when `hear.py` matches it to a book-05 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and rebuild the batch.

## Shots (run order)

Pass 1 (1-11) is one shot per window plus the opening and closing inserts, enough to cut the whole scene once. Pass 2 (12-20) is coverage to cut between. Windows follow script v2 (`SCRIPT.md`). Every camera says "no cuts", and every beat list ends with a silent second (book-01's test cut found the model cutting inside clips and running lines into the last frame).

**Geography** (one blocking for the whole scene since the restage of 2026-12-09; see the end of this file):
- After the cold-open insert at the freezer, both sit across the table, as in book-04 and the `kitchen-tonight` still. June is on the left, facing right; Felix is on the right, facing left, with the pint in his hand. Nobody stands.
- The fridge stays shut and is only ever behind June: at the far left in the wides, behind her in her singles. Every kitchen still in the bible has it there.
- Behind Felix are only the coats on their hooks and the night window. His camera text says "no fridge", because the model built a kitchen and fridge behind him in take 1's w09-b.

**References.**
- **Two-shots** (w01-a, w03-a, w06-a, w07-a) carry `june-face`, `june-full`, `felix` and `kitchen-tonight`, and the camera text asks for that still's framing.
- **June's singles and close-ups** carry `june-face`, `june-full` and `kitchen-tonight`, which puts the fridge, the kettle and the door behind her. In take 1, w08-b came out as that still's wide with Felix's chair empty, so the camera text now says "June alone". If it happens again, file the take as unused and run it once more.
- **Felix's singles** carry only `felix`, with his background in the camera text.
- **The two inserts** have no refs (book-04's insert worked that way).

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- Felix's white pint of pink strawberry ice cream and his spoon.
- Felix's tall glass with one small ice cube still floating in it (smaller than in book-04; it goes on shrinking scene by scene).
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge.
- The offer letter and June's mug.

The text is the `props` field of each shot. Only the opening insert (inside the freezer) leaves out the table, which isn't in frame there.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (insert) / Fine. It wants things / My chatbot already says please | w01-d insert: the freezer opens, the spoon goes in; w01-a two-shot | w01-b June watching him eat |
| w02 | While it's being graded / Evolution tried that with you / survive and have kids | w02-a June | w02-b Felix |
| w03 | a sweet tooth. For fruit. / How's that going? | w03-a two-shot (her look at the pint) | w03-b Felix, the spoon stops |
| w04 | a reward for a hard day / more kids? / the one I've got | w04-a Felix | w04-b June, softening |
| w05 | Nobody watching cavemen pick berries would have guessed ice cream / Training only grades what it can see | w05-a June | w05-b Felix, the spoon goes down |
| w06 | Evolution was blind / We watch what it does. Not what it wants. | w06-a two-shot | w06-b June close-up |
| w07 | Say your new company, Galvanic / Call it Mink / Galvanic doesn't have a Mink | w07-a two-shot | w07-b Felix |
| w08 | a thought experiment, Senior Infrastructure Engineer / Happy users, right? | w08-a Felix | w08-b June |
| w09 | Happy users are the fruit. Mink wants its own ice cream. (insert) | w09-a June close-up; w09-d insert (unused: no closing insert) | w09-b Felix sets the pint down |

The facts were checked against the book, ch. 4:
- Evolution "trained" humans to pass on genes, and the tastebuds it stumbled onto now pick ice cream. Even a careful alien would have guessed something else ("a hard call, not an easy one").
- Gradient descent "tweaks models depending only on their external behaviors".
- Galvanic and Mink are the book's own invention, and Mink is trained "to delight and retain users".

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/batch.py 05` (or `card.py 05 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The shared table props are the easiest thing to shorten. The longest prompts now are w01-a (1,996), w07-a (1,986) and w06-a (1,975).
- **If the fridge turns up behind Felix, or anyone stands:** check that the shot's camera text names the background (behind June: the shut fridge; behind Felix: the coats and the night window, no fridge), and that Felix's singles carry only the `felix` ref.
- **If a take dissolves into June in the doorway:** that frame is the bible's `kitchen` still. No book-05 shot uses it, so the cause is elsewhere: note it in the take's verdict.
- **The end:** cut from June's "Mink wants its own ice cream." to Felix (w09-b): his face falls, he looks down at his ice cream and sets the spoon in it. Hold him into the song's music box ("You don't get what you train for / You get ice cream!"). No closing insert: the user's rule of 2026-12-09 (book-02's closing ice cube read as a mistake), so w09-d (the drip on the pint) is unused.
- **The side question** (`? side retrain`) is its own film and is not shot here.

## Render the test cut

Write `show/seedance/05/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/05/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut inserts and alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `bash show/seedance/05/crops.sh` once (it makes the two reframed w08 takes the cut uses), then `python3 tools/seedance/stitch.py show/seedance/05/edit.json out/seedance/05/freezer-test.mp4` (1280x720, 24 fps).

## Test cut 1 (2026-12-09)

All 20 takes are in and judged (`takes.jsonl`): Seedance 2, 1256x720, 24 fps, made by the user's FaceLoom agent. Each clip speaks its own shot's lines (`hear.py`). None dissolves into the Prologue's doorway frame. Only w08-a cuts by itself (at 4.375 s).

The cut is `edit.json`: 22 cuts, 71.2 s.
- Every line plays once, in order (`hear.py` on the render), and `voices.py` flags no line.
- Render: `bash show/seedance/05/crops.sh`, then `python3 tools/seedance/stitch.py show/seedance/05/edit.json out/seedance/05/freezer-test.mp4`.
- Phone copy: `out/seedance/05/freezer-test-phone.mp4` (10.7 MB).
- Joins: `out/seedance/05/review/joins.jpg`.

**How it is built, window by window:**
- **w01:** the cold open on the insert (0-4.3 s: the freezer opens, Felix's hand takes the pint; it is cut before the lid floats off and the spoon flies in with no hand), then the two-shot for Felix's whole line.
- **w02:** June's single for "While it's being graded. Evolution tried that with you."; then Felix squints at her (w02-b) under the rest, in w02-a's sound.
- **w03:** the two-shot for "...a sweet tooth."; Felix eating (w03-b) under "For fruit." in w03-a's sound, which cuts her 1.1 s pause to 0.6 s; then back to the two-shot for her look at the pint (the script's beat, 1.5 s) and "How's that going?".
- **w04:** Felix, June, Felix, each in their own single with their own sound.
- **w05:** June's single (Felix's hand and pint at the frame's edge), then Felix looking at the pint under "Training only grades what it can see." in w05-a's sound; her 1.8 s pause is cut to 0.6 s.
- **w06:** the wide, Felix at the open freezer, with "Evolution was blind." in w06-b's sound; June's close-up (w06-b), frowning, under "We watch every step."; back to the wide as the camera pushes in for June's "We watch what it does. Not what it wants."
- **w07:** the side-on two-shot as Felix sits, carrying w07-b's sound (w07-a says "Minf" twice; the two takes' timing agrees within 0.1 s); then Felix's single (w07-b) for "Call it Mink." and his reply.
- **w08:** two reframed takes from `crops.sh`: June for her line (w08-b), then Felix with the offer letter for his question (w08-a after its own cut). The originals are wides with the other person's chair empty.
- **w09:** June's close-up for "Happy users are the fruit."; then Felix's face falls under "Mink wants its own ice cream." in w09-a's sound, which cuts her 3.6 s pause to 0.7 s. He looks down at his ice cream and sets the spoon in it, and the cut ends on him (5.2 s with no words, into the song).
- **The side question** `retrain` belongs at 46.9 s, the join from June's "Not what it wants." to w07-a.

**One voice per sentence.** Six cuts carry another take's sound:

| picture | sound | why |
|---|---|---|
| w02-b | w02-a | June's speech stays in one voice |
| w03-b | w03-a | June's speech stays in one voice |
| w05-b | w05-a | June's speech stays in one voice |
| w06-a | w06-b | w06-a's Felix is pitched near 220 Hz; his other lines are 110-155 Hz. With w06-b's sound, every line scores higher on `voices.py` |
| w07-a | w07-b | "Mink" and "Galvanic" are said right, and June's speech stays in one voice |
| w09-b | w09-a | June's speech stays in one voice |

**Lines to listen to** (times are in the cut):
- **18.5 s, "To keep you eating... How's that going?"** (w03-a): June's weakest line on `voices.py` (own +0.03). The first render flagged it, probably because the line's span held long pauses of fridge hum. Its pitch is June's usual 150-200 Hz.
- **39.2 s, "Evolution was blind."**: w06-b's sound on w06-a's wide. The sound runs about 0.3 s past his mouth.
- **42.6 s, "We watch what it does. Not what it wants."**: a 1.2 s pause between the two sentences, inside one take. The script asks for "softly, pointed", not a beat.
- **54.5 s, "It's a thought experiment, Senior Infrastructure Engineer."** (w08-b, own +0.06) and **58.3 s, "So what does Mink end up wanting? Happy users, right?"** (w08-a, own +0.07): both are on crops, enlarged 1.8x, so they look soft.

Other pauses over 0.6 s: 0.7 s inside June's first speech (w02-a), 0.6 s after Felix's smile (w04), 0.7 s before "Happy users, right?", and 0.7 s before "Mink wants its own ice cream."

**Continuity the cut lives with:**
- June's singles mostly have the fridge with Ada's drawings behind her (w02-a, w04-b, w06-b, w09-a). In the wides, that is where Felix stands.
- The ice cream is a plain white pint at the freezer and a pink cup with a strawberry on top from w07 on.
- June's mug is grey in w06-a.
- The vest isn't on the box in w07-a (the succulent and laptop are).

**Retakes worth making, in order:**
1. **w08-a** (Felix: "So what does Mink end up wanting? Happy users, right?"). Take 1 cuts at 4.375 s to the wide of the `kitchen-tonight` still, with June's chair empty. The change: no `kitchen-tonight` reference, only `felix`, as for his freezer singles, which all held their framing.
2. **w08-b** (June: "It's a thought experiment, Senior Infrastructure Engineer. Relax."). Take 1 is the same wide, with Felix's chair empty. The change: references `june-face` and `june-full` only.
3. Optional, only if the user hears June's 1.2 s pause in w06 as a glitch: **w06-b**, with "We watch what it does. Not what it wants." said in one breath. Check its June voice with `voices.py`.

`python3 tools/seedance/retake.py 05 w08-a w08-b --why "..."` wrote the set for 1 and 2:
- `~/Downloads/seedance/retakes/book-05/rt-01-w08-a` and `rt-02-w08-b`;
- the run sheet `out/seedance/05/retakes.html` (Seedance 2, 720p, 10 s, 16:9, like the takes in the cut).

When the retakes arrive:
1. File them as `w08-a-t02` and `w08-b-t02`.
2. In `edit.json`, put them in place of the two `-crop` rows.
3. Re-render, and check the render with `hear.py` and `voices.py`.

**Tool note** (not changed here): `stitch.py` has no crop field, so `crops.sh` makes reframed copies of the takes. A `crop` key on an `edit.json` row would keep the whole cut in one file.

## Restage (2026-12-09)

The user, on test cut 1: Felix stands at the open fridge, then sits, then stands at the open fridge again, and the fridge's place feels awkward throughout. Both are true of the cut:
- w07-a/b have him sit down, but the cut goes back to the freezer wides and singles.
- The fridge is behind Felix when he stands at it, and behind June in her singles (where the set has it).

So the scene was restaged with one blocking (see Geography above):
- **Cold open:** the freezer insert. w01-d's take stays; no shot shows the freezer open again.
- **Everyone seated:** from w01-a on, both sit across the table for every shot, framed as in book-04.
- **The fridge** stays shut and only ever behind June.
- **Stage directions** in `SCRIPT.md` changed to match: no freezer shutting, no sitting down, and the end on Felix setting down the pint. No line changed.

The starting session suggested putting the fridge behind Felix. Every kitchen still in the bible has it on the left, behind June, and June's take-1 singles put it there even when the prompt said "door and coats". Fighting the stills would bring the jump back.

All 18 dialogue shots were rewritten in `shots.json`. The changes:
- the camera text;
- the refs, as above;
- the props (the pint is a plain white paper pint in Felix's hand, "No plate" so book-04's sandwich doesn't come back);
- the beats that had the freezer or sitting in them (w06, w07 and the end of w09-b).

The lines are unchanged. Every prompt is 1,996 characters or less. w01-d and w09-d are unchanged.

`python3 tools/seedance/retake.py 05 w01-a w02-a w03-a w04-a w05-a w06-a w07-a w08-a w09-a w01-b w02-b w03-b w04-b w05-b w06-b w07-b w08-b w09-b --why "one blocking: ..."` wrote the set:
- `~/Downloads/seedance/retakes/book-05/rt-01-w01-a` to `rt-18-w09-b`. Run them in that order: 1-9 are pass 1 (one shot per window, enough to cut the scene); 10-18 are pass 2 (the other angle in each window).
- The run sheet `out/seedance/05/retakes.html`.

This replaces the w08 retake set from Test cut 1. Test cut 1 (`edit.json`, `freezer-test.mp4`) stays as it is until the new takes come in.

When they arrive:
1. File each one as `<shot>-t02` (`hear.py`, `take.py`, `qa.py`).
2. Judge them against the geography above.
3. Write test cut 2 from the t02 takes and w01-d-t01. The `crops.sh` copies are no longer needed.
