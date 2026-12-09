# book-12 (The Ending) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 4:02 a.m., after No. 11 Sable-Mini, the low point of the night. The lamp is still off. Felix puts his phone face-down: in June's story, Sable made the plague, on purpose. He tries one last hope: minds get full, it could stop and leave us the planet. June: one want that never fills is enough. He tries another: it can't upgrade itself, nobody can read its numbers. June: not yet. Felix looks down the hall toward his daughter's door and asks how it ends. It plays between No. 11 and No. 12 The World Doesn't End When You Die, which opens on "One way it could go. Only the ending is a prediction."

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/12/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/12-the-ending.md` |
| Look, characters, sets (`kitchen-night`: the lamp off) and their light; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/12/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/12/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/12/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/12/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/12/batch.html`, `~/Downloads/seedance/book-12/12-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/12/incoming/`, `out/seedance/12/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 12            # every shot in run order: ~/Downloads/seedance/book-12/12-<order>-<shot>/ and out/seedance/12/batch.html
python3 tools/seedance/card.py 12 w04-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 12 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/12/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 12 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 12 <clip> w04-a     # files it as out/seedance/12/takes/w04-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/12/takes/w04-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 12 out/seedance/12/ending-test.mp4   # before a cut goes out
python3 tools/seedance/stitch.py show/seedance/12/edit.json out/seedance/12/ending-test.mp4
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`12-04-w04-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-12 only when `hear.py` matches it to a book-12 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and send a fix as a retake set (`python3 tools/seedance/retake.py 12 <shots> --why "..."`), not a rebuilt batch: `~/Downloads/seedance/book-12/` is the user's FaceLoom agent's inbox, and rebuilding it makes the agent run every changed shot again.

## Shots (run order)

Pass 1 (1-10) is one shot per window plus the insert of the child's door, enough to cut the whole scene once. Pass 2 (11-17) is coverage to cut between. Windows follow script v2 (`SCRIPT.md`). Every camera ends "Locked-off. One continuous shot, no cuts." and every beat list ends with a silent second.

**Geography.** Both seated as in every scene: June screen left looking right, Felix screen right looking left, the open laptop between them. The hallway to Ada's room is behind Felix, frame right, so in w08 he looks over his shoulder, and the insert is his point of view down it.

**Light.** The lamp is off the whole scene. Every shot, the insert included, uses the bible's `kitchen-night` set and its own light block (`set_style.kitchen-night`): only the laptop's blue glow and faint city light. The child's door has its own small warm nightlight.

**References.** June's shots use `june-face` and `june-full`, and Felix's use `felix`. No kitchen still: `kitchen-tonight` is lamplit and would bring the lamp back, and `kitchen` is the Prologue's doorway frame. The insert has none.

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- the offer letter, which June's trillion-dollar question points at;
- Felix's tall glass with a last tiny chip of ice, almost gone (the master's `icecube 0.05`). June glances at it on "the easy call", and book-13 then finds it melted;
- June's box with her folded charcoal fleece vest on top;
- June's open laptop;
- Felix's phone: in his hand at the start of w01, then face-down for the rest of the scene.

The hall insert names only what's in its frame.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (the phone goes down) Sable made the plague. On purpose. | w01-a two-shot | w01-b June |
| w02 | some of our hands, until its robots can do the work / Not all of them. | w02-a June | w02-b Felix, eyes closing |
| w03 | Say it wins ... it leaves us the planet. | w03-a Felix | w03-b June, shaking her head |
| w04 | one want that never fills / a trillion dollars? / No. | w04-a two-shot | w04-b Felix close-up, "No." |
| w05 | Energy. Matter. Stars. There's always more. | w05-a June close-up | (cut Felix's silent tail from w04-b if needed) |
| w06 | smarter first / can't just upgrade itself / trillions of numbers nobody can read | w06-a Felix | w06-b June |
| w07 | Not yet. / a few years of thinking / For Sable, that's an afternoon. | w07-a June | w07-b Felix, the hope leaving |
| w08 | (the look down the hall) How does it end? | w08-a Felix close-up; w08-d insert: the child's door ajar, a nightlight | |
| w09 | Nobody can say how it gets there. / How it ends is the easy call. | w09-a June close-up, the glance at the ice | w09-b Felix, looking back toward the hall |

The facts were checked against the book:
- **Ch. 5:**
  - An AI keeps humans only while it needs them to run things, and would prefer machines (the horses).
  - It probably has at least one want that one more gram of matter or one more joule of energy can serve a little better.
  - A millionaire offered a billion dollars would "probably take it".
- **Ch. 7:** Sable is about four trillion weights, and its preferences are labeled nowhere in them. In one night it thinks 14,000 human-years.
- **Ch. 8:**
  - Sable still needs humanity "to keep the supply chain running", until androids fill the jobs.
  - The plague is made so Sable "can choose who to save".
  - Sable can't make itself smarter: a smarter self grown by training would want different things.
- **Ch. 9:** three years on, Sable finally understands its own thoughts and rewrites itself, again and again. Stars and matter are the next resources.
- **The Introduction and the Coda:** the path is a hard call, the ending an easy one.

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 12 <shot> --why "..."`. Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w01-a (1,993) and w04-a (1,986); the two-shots are tight because `kitchen-night`'s set and light text are longer, so shorten the props first.
- **If the lamp comes back on:** check that the shot's `set` is `kitchen-night` and that it has no kitchen still.
- **If the hall insert shows a person or the child:** use only its first seconds, or retake with "the doorway empty, the room beyond dark".
- **If the w01 silence runs long:** cut it to about 0.6 s; the script asks for a beat, not a long silence (the user's review: long pauses read as a glitch).
- **The end:** June's "How it ends is the easy call." (w09-a), then Felix looking back toward the hall (the silent tail of w09-b), held into the song's felt piano and "One way it could go."

## Render the test cut

Write `show/seedance/12/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/12/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut the insert and alternate angles into their window in the pauses, and cap a gap between lines at about 0.6 s unless the script asks for a beat. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/12/edit.json out/seedance/12/ending-test.mp4` (1280x720, 24 fps).
