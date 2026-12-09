# book-17 (The Race) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 5:51 a.m., the same kitchen, the window gone grey before sunrise. Felix makes the race argument ("If we stop, they win."); June answers that nobody owns an AI smarter than everyone, so the race has one winner, and it's the AI. It plays between No. 16 I Don't Want to Be Alarmist and No. 17 Ladder in the Dark.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/17/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/17-the-race.md` |
| Look, characters, set, light, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json` (set and set_style `kitchen-grey`), `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/17/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/17/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/17/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/17/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/17/batch.html`, `~/Downloads/seedance/book-17/17-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/17/incoming/`, `out/seedance/17/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 17            # every shot in run order: ~/Downloads/seedance/book-17/17-<order>-<shot>/ and out/seedance/17/batch.html
python3 tools/seedance/card.py 17 w04-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 17 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/17/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 17 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 17 <clip> w03-a     # files it as out/seedance/17/takes/w03-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/17/takes/w03-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/retake.py 17 w04-a --why "..."   # a retake set with today's prompts (never rebuild the whole batch for one shot)
python3 tools/seedance/stitch.py show/seedance/17/edit.json out/seedance/17/race-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 17 out/seedance/17/race-test.mp4   # before the cut goes out: one voice per character
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`17-04-w04-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-17 only when `hear.py` matches it to a book-17 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why. Change one thing in `shots.json` (or `bible.json` if it applies to every scene), and make a retake set for that shot. **Don't rebuild the whole batch once the user's FaceLoom agent has started on it:** it reads `~/Downloads/seedance/book-17/`, and a rebuild makes it run every changed shot again.

## Shots (run order)

Pass 1 (1-8) is one shot per window, enough to cut the whole scene once. Pass 2 (9-17) is coverage: the other character's single for each window, so the edit can show whoever is talking and cut in the pauses. Windows follow script v2 (`SCRIPT.md`). Every camera ends "Locked-off. One continuous shot, no cuts.", and every beat list ends with a silent second.

**Geography.** Both seated at the table the whole scene, as in every seated scene: June screen left looking right, Felix screen right looking left. June's singles have the terracotta door and coats behind her; Felix's have the big window behind him, a pale grey sky now. The two-shots are side-on across the table with the window behind Felix.

**Light (the bible's `kitchen-grey`).** The set text names the grey sky in the window; the set's own `style` replaces the night look with soft, cool grey-blue light before sunrise and the pendant lamp as a small warm glow. No book-17 prompt says "night" (checked on every built prompt). The next scene, book-18, uses the same light; book-19 turns to `kitchen-dawn`.

**References.** No kitchen still. `kitchen-tonight` is a night frame (amber lamp, black window), and its label would put "the kitchen tonight" into the prompt, so it would pull the shots back to night; book-06 ran without a kitchen still and kept the room. Two-shots carry `june-face`, `june-full` and `felix`; June's singles `june-face` and `june-full`; Felix's singles `felix`. Never `kitchen` (the Prologue's doorway frame, which takes dissolve into).

**Props that hold in every shot** (the `props` field):
- the offer letter (by Felix's hand; in his hands from w07's end, when he picks it up);
- two mugs of tea (June poured them in book-16);
- Felix's tall clear glass, with only water left in it: the Prologue's ice cube melted in book-13 (`@set icecube 0`), so no prompt asks for ice;
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | Say I turn this job down / Say Galvanic stops building AI tomorrow | w01-a wide: the grey window, Felix rubs his eyes, taps the letter | w01-b Felix |
| w02 | Somebody else won't. Another company. Another country. If we stop, they win / Win what? | w02-a Felix | w02-b June |
| w03 | An AI smarter than everyone on Earth. On our side / Nobody has an AI like that, Felix. It has itself | w03-a over Felix's shoulder onto June | w03-b Felix, thrown |
| w04 | Not if the good guys build it first / Good guys, bad guys. Nobody knows how to make a mind that smart do what they want | w04-a June | w04-b Felix, his certainty draining |
| w05 | Whoever builds it first doesn't own it. They just went first | w05-a June close-up | w05-b Felix, it sinks in |
| w06 | So the race... / ...has one winner. And it's not a country. It's the AI | w06-a two-shot | w06-b June |
| w07 | Who gets silver? / Everybody ties for last (he picks up the letter) | w07-a two-shot | w07-b Felix, the smile fades |
| w08 | And every smarter one pays more / Every step up | w08-a two-shot, both look out at the grey sky | w08-b Felix with the letter, w08-c June close-up |

The facts were checked against the book:
- The race logic is ch. 12: no single company can stop the field, and no world leader wants to fall behind while foreign AI companies climb.
- "It has itself" and the race's one winner are the Introduction: you don't "have" a superintelligence, the superintelligence has itself, and the only winner of an AI arms race would be the ASI itself.
- "Good guys, bad guys" is ch. 13 (not a matter of the most virtuous faction racing ahead; a superintelligence won't just do what its makers wanted) and ch. 14 (nobody has the knowledge or skill to make one that does their bidding).
- Galvanic is the book's invented company (ch. 4).

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 17 <shot> --why "..."` (or `card.py 17 <shot>` for one card). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The shared table props are the easiest thing to shorten. The longest now are w01-a (1,939), w07-a (1,906) and w03-a (1,889).
- **If a take comes out with night light** (amber lamp, black window): check that the shot's `set` is `kitchen-grey` and that it has no `kitchen-tonight` ref. Once a good grey take is in, a frame of it (both seated, the grey window) can become a `kitchen-grey` reference still in the bible for retakes, as `kitchen-tonight` was made from book-04.
- **If an ice cube appears in Felix's glass:** the prompts only say "only water left in it". Cut around it, or retake the shot.
- **If a take dissolves into June in the doorway:** that frame is the bible's `kitchen` still. No book-17 shot uses it, so note it in the take's verdict.
- **Long pauses read as a glitch** (the user's review, 2026-12-09): in the cut, keep the gap between lines to about 0.6 s unless the script asks for a beat. w05 is a short window (one sentence of June's), so trim its silent tail.
- **Show whoever is talking.** Each window has both singles (or a two-shot), so cut to the speaker. When the listener is on screen during a line, use a take where they visibly react, and take the sound from the speaker's take (`audio_file`, `audio_in_frame`) so each sentence keeps one voice.
- **The end:** June's "Every step up." on her face (w08-c) or on the two-shot (w08-a), then hold the silent tail, both looking at the grey sky, into the song's spoken intro ("Picture every AI company on a ladder in the dark.").
- **The side question** (`? side china`) is its own film and is not shot here. It opens after "Everybody ties for last." (the w07 join).

## Render the test cut

Write `show/seedance/17/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/17/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/17/edit.json out/seedance/17/race-test.mp4` (1280x720, 24 fps), then `voices.py` on the result before it goes out.
