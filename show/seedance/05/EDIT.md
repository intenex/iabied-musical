# book-05 (The Freezer) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 12:58 a.m., 21 minutes after book-04, the same kitchen. Felix eats strawberry ice cream from the pint at the open freezer and argues that training fixes it; June answers with evolution's sweet tooth, then invents Mink. It plays between No. 04 Go Hard and No. 05 Ice Cream.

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

**Geography.** June sits at the table, screen left, looking right, for the whole scene, as in every scene so far.
- w01 to w06: Felix stands at the open freezer, screen right, looking left and a little down at her. The fridge with Ada's drawings and the freezer's cold light are behind him; the terracotta door and coats are behind June.
- w07: he carries the pint to the table and sits across from her.
- w07 to w09: the seated framings of book-04 (Felix's singles have the night window behind him). June's background stays the door and coats, so the fridge never seems to jump behind her.

**References.**
- **Freezer shots** (w01 to w06) with Felix in them leave out `kitchen-tonight`. That still has both of them seated, and book-04 showed singles leaning hard on a set still, so with it Felix would be pulled into his chair. Felix's freezer singles carry only `felix`. The freezer two-shots carry `june-face`, `june-full` and `felix`, and the room comes from the bible's set text.
- **June's singles and the seated shots** (w07 to w09) use `kitchen-tonight`, which matches them.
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
| w06 | (the freezer shuts) Evolution was blind / We watch what it does. Not what it wants. | w06-a two-shot | w06-b June close-up |
| w07 | (Felix sits) Say your new company, Galvanic / Call it Mink / Galvanic doesn't have a Mink | w07-a two-shot | w07-b Felix sits into frame |
| w08 | a thought experiment, Senior Infrastructure Engineer / Happy users, right? | w08-a Felix | w08-b June |
| w09 | Happy users are the fruit. Mink wants its own ice cream. (insert) | w09-a June close-up; w09-d insert: a pink drip runs down the pint, the ice cube turns | w09-b Felix sets the spoon down |

The facts were checked against the book, ch. 4:
- Evolution "trained" humans to pass on genes, and the tastebuds it stumbled onto now pick ice cream. Even a careful alien would have guessed something else ("a hard call, not an easy one").
- Gradient descent "tweaks models depending only on their external behaviors".
- Galvanic and Mink are the book's own invention, and Mink is trained "to delight and retain users".

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/batch.py 05` (or `card.py 05 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The shared table props are the easiest thing to shorten. The longest prompts now are w01-a (1,993), w07-a (1,990) and w06-a (1,964).
- **If Felix sits down during a freezer shot:** check that the shot has no `kitchen-tonight` ref. If it still happens, add "standing" to the first beat.
- **If a take dissolves into June in the doorway:** that frame is the bible's `kitchen` still. No book-05 shot uses it, so the cause is elsewhere: note it in the take's verdict.
- **The end:** cut from June's "Mink wants its own ice cream." (w09-a) to Felix setting the spoon down (w09-b), then to the drip on the pint (w09-d). Hold the insert into the song's music box ("You don't get what you train for / You get ice cream!").
- **The side question** (`? side retrain`) is its own film and is not shot here.

## Render the test cut

Write `show/seedance/05/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/05/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut inserts and alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/05/edit.json out/seedance/05/freezer-test.mp4` (1280x720, 24 fps).
