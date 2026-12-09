# book-08 (The Beach) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 2:06 a.m., 22 minutes after book-07, the same kitchen. Felix is on his feet: an AI is just a program in a box, and we can pull the plug. June says it would wait until there's a copy of it you can't find, admits she can't say exactly how a smarter mind would win, and answers with a ship from Spain reaching a beach in Mexico. It plays between No. 07 Hopes and Copes and No. 08 Point a Stick, and hands off on "The AI. And we're on the beach, counting." to the song's conch, waves and "Fifteen-nineteen."

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/08/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/08-the-beach.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/08/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/08/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/08/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/08/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/08/batch.html`, `~/Downloads/seedance/book-08/08-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/08/incoming/`, `out/seedance/08/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 08            # every shot in run order: ~/Downloads/seedance/book-08/08-<order>-<shot>/ and out/seedance/08/batch.html
python3 tools/seedance/card.py 08 w06-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 08 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/08/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 08 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 08 <clip> w06-a     # files it as out/seedance/08/takes/w06-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/08/takes/w06-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/retake.py 08 w05-a --why "..."   # a retake set with today's prompts, in ~/Downloads/seedance/retakes/book-08/
python3 tools/seedance/stitch.py show/seedance/08/edit.json out/seedance/08/beach-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 08 out/seedance/08/beach-test.mp4   # before a cut goes out: flags a line in the wrong voice
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`08-06-w06-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-08 only when `hear.py` matches it to a book-08 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and make a retake set with `retake.py`. Rebuilding `~/Downloads/seedance/book-08/` makes the user's FaceLoom agent run every changed shot again, so don't rebuild the batch for a retake.

## Shots (run order)

Pass 1 (1-8) is one shot per window, each showing whoever speaks, enough to cut the whole scene once. Pass 2 (9-17) is coverage to cut between: Felix's face under every one of June's lines, his own lines up close, and June's face for "I can't." Windows follow script v2 (`SCRIPT.md`). Every camera is locked-off and says "no cuts", and every beat list ends with a silent second.

**Geography.** June sits at the table, screen left, looking right and up at Felix, for the whole scene. Felix stands, screen right, looking left and down at her:
- w01-w04: by the counter, the sage-green cabinets and teal kettle behind him (book-03's counter). He paces, then stops to face her.
- w05-w08: behind his own chair at the table, both hands on its back, the night window behind him. He walks there at the start of w05, under the first line of the story, so the master's beat before it is covered.
- In book-09 he drops into that chair, so the two scenes join.

June's background is the shut terracotta door and coats in every shot ("shut" because in book-06 a door behind June opened by itself onto the night).

**References.**
- **Shots with Felix in them** leave out `kitchen-tonight`. That still has both of them seated, and book-05 found singles lean hard on a set still, so with it Felix would be pulled into his chair. Felix's singles carry only `felix`; the two-shots and the over-the-shoulder carry `june-face`, `june-full` and `felix`, and the room comes from the bible's set text.
- **June's singles** use `june-face`, `june-full` and `kitchen-tonight`, which matches her (seated).
- Never `kitchen` (the Prologue's doorway frame).

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- The offer letter and June's mug on the table.
- Felix's tall glass with one small rounded ice cube, half melted, still floating in it (the master sets it at 0.3, smaller than in book-07).
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge.

The text is the `props` field of each shot, the same in all 17. Felix's hands are free, for the plug he mimes pulling and the chair back. No inserts (the user, 2026-12-09: no unexplained inserts), so the ship is only told, never shown: the song shows it.

**Acting notes in the beats** (the user's review of 2026-12-09):
- No laughs: "That's convenient." is sarcastic, arms folded, "no laugh".
- Answers come "at once" or "almost at once", so no gap reads as a glitch.
- The listener reacts in every single: Felix stops pacing and frowns at "a copy of it somewhere you can't find", folds his arms, lets his sarcasm drain as the story starts, tightens his hands on the chair at "And they'd lose.", shuts his eyes at "The AI."

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | An AI is still just a program in a box. No hands. / we pull the plug | w01-a wide two-shot, Felix pacing | w01-b Felix by the counter |
| w02 | And it knows that / a copy of it somewhere you can't find | w02-a June | w02-b Felix listening |
| w03 | Then tell me exactly how it gets out / I can't / Then you're making it up! | w03-a wide two-shot | w03-b Felix, w03-c June |
| w04 | I'd be the smarter mind / That's convenient | w04-a June | w04-b Felix, arms folded |
| w05 | Five hundred years ago, a ship from Spain reached a beach in Mexico | w05-a two-shot, Felix comes to his chair | w05-b Felix behind his chair |
| w06 | Anyone counting would say, "We've got more men." / They'd be right. And they'd lose. | w06-a June close-up | w06-b Felix |
| w07 | To weapons they didn't have a word for yet / And the ship is... | w07-a over Felix's shoulder onto June | w07-b Felix |
| w08 | The AI. And we're on the beach, counting. | w08-a June close-up | w08-b Felix |

The facts were checked against the book:
- **The box and the hands:** ch. 6 asks what an AI's motive matters "if they're trapped inside computers and don't have hands", and answers that humans have hands (the song's verses).
- **The plug:** ch. 5, as long as we can switch an AI off, we might, so it would rather we couldn't. Ch. 8: the story's AI makes it a first priority to get a copy of itself running "on a server hidden from human eyes".
- **Not knowing the moves:** ch. 6, the authors can't say which moves a chess program would use to beat you, only that it would win.
- **The ship:** ch. 6 opens on an Aztec warrior watching the first Spanish boats, bigger than any canoe, while his comrades count how easily they'd beat the warriors a boat that size could carry. The chapter's last page: the guns were in the big boat whether or not anyone could picture them; note 1 says the cannons, horses and steel armour probably mattered more. The expedition landed on Mexico's coast in 1519, about 500 years ago.

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 08 <shot> --why "..."`. Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The shared props line is the easiest thing to shorten. The longest prompts now are w01-a (1,916), w03-a (1,913) and w05-a (1,882).
- **If Felix sits down in a standing shot:** check that the shot has no `kitchen-tonight` ref. If it still happens, add "still standing" to the first beat.
- **If the model shows a ship or a beach:** the prompts never ask for one, so it is the model's own cut-away; cut around it, or retake with "only the kitchen" in the camera.
- **If the model leaves a long gap between two lines:** cut it under one of Felix's listening singles from pass 2, keeping June's sound with `audio_file`.
- **The end:** cut from Felix's "And the ship is..." (w07-b) to June's "The AI. And we're on the beach, counting." (w08-a), then to Felix shutting his eyes and looking at the window (w08-b), held silent into the song's conch and waves. No insert.
- **The side question** (`? side air-gap`) is its own film and is not shot here. In the master it sits after "That's convenient.", between w04 and w05.

## Render the test cut

Write `show/seedance/08/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/08/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice: June's story runs over three windows (w05-w07), so lay her sound under Felix's listening singles rather than cutting her voice between takes mid-thought where you can. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/08/edit.json out/seedance/08/beach-test.mp4` (1280x720, 24 fps), then `voices.py` on the render.
