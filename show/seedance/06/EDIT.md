# book-06 (Ninety-One) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 1:21 a.m., 23 minutes after book-05. June has opened the kitchen window; one star hangs over the city. She holds Ada's prime-number homework. Felix joins her with his glass and argues that a smarter AI would be a kinder one. He gets 91 wrong, and June turns it into "knowing isn't caring". It plays between No. 05 Ice Cream and No. 06 Correct Nest, and hands off on "Somebody might. Somewhere." to the song's birds.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/06/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/06-the-birds.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/06/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/06/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/06/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/06/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/06/batch.html`, `~/Downloads/seedance/book-06/06-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/06/incoming/`, `out/seedance/06/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 06            # every shot in run order: ~/Downloads/seedance/book-06/06-<order>-<shot>/ and out/seedance/06/batch.html
python3 tools/seedance/card.py 06 w03-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 06 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/06/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 06 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 06 <clip> w03-a     # files it as out/seedance/06/takes/w03-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/06/takes/w03-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/stitch.py show/seedance/06/edit.json out/seedance/06/ninety-one-test.mp4
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`06-04-w03-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-06 only when `hear.py` matches it to a book-06 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and rebuild the batch.

## Shots (run order)

Pass 1 (1-9) is one shot per window plus two inserts (the homework, the star), enough to cut the whole scene once. Pass 2 (10-16) is coverage to cut between. Windows follow script v2 (`SCRIPT.md`). Every camera says "no cuts", and every beat list ends with a silent second.

**Geography.** Both stand at the open kitchen window for the whole scene: June screen left, looking right; Felix screen right, looking left, as in every scene.
- The two-shots look in from just outside the window, so the warm kitchen is behind them and the city light is on their faces.
- The singles are three-quarter views with the same light.
- The last insert looks out from inside, at the star.

**References.** No kitchen still is used. `kitchen.jpg` is June in the doorway with her box, and `kitchen-tonight.jpg` has both of them seated, and here they stand at the window (book-04 found that singles lean hard on a set still). June's shots use `june-face` and `june-full`; `june-full` is a standing figure, which suits this scene. Felix's use `felix`. The two inserts have no refs. The room and the window come from the bible's set text and each shot's props.

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- Ada's homework sheet in June's hands ("PRIME NUMBERS" in crayon over rows of dots).
- Felix's tall glass with one small ice cube still floating in it. He carries it to the window, sips it on "Nobody cares about prime numbers", and sets it on the sill in w07-b, which is where the star insert finds it.
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge, on the table behind them.
- The open window and the one star.

The two inserts name only what's in their frame: the sheet, and the glass on the sill.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | An AI that smart would figure out what's right / Smarter means wiser. Wiser means kinder. | w01-a two-shot, Felix joins her | w01-b June listening |
| w02 | Ada's homework / numbers that won't make neat rows / Six makes two rows of three. Seven won't. | w02-a June; w02-d insert: the homework sheet | w02-b Felix looking at the sheet |
| w03 | Is ninety-one prime? / ...Yes. / Seven rows of thirteen. / Okay. Ow. | w03-a two-shot | w03-b Felix, the wince |
| w04 | Now you know. Do you care? / a house of prime bricks / Why would I want that? | w04-a June | w04-b Felix, baffled |
| w05 | Exactly. Knowing isn't caring. / A mind that smart will know exactly what we call right. | w05-a June close-up | w05-b Felix, it lands |
| w06 | the way you care about ninety-one / Nobody cares about prime numbers. | w06-a two-shot | w06-b June |
| w07 | Somebody might. Somewhere. (insert) | w07-a June close-up, looking at the star; w07-d insert: the star over the city | w07-b Felix looks up too |

The facts were checked against the book, ch. 5:
- **Correct numbers:** the birds' correct heap can't be laid out as a rectangle with more than one row and more than one column. Six is not prime (2 × 3) and seven is.
- **91:** it is 7 × 13, the "devilish lie" that fools people until someone lays out the rectangle.
- **The girl-bird:** the aliens "would know the answer in an instant", and that is "not the same as" caring. The chapter applies this to powerful AIs, which "would not choose to build a future full of happy, free people".
- **The screen:** never put a 91-dot grid on screen. The model can't count dots, and a wrong grid would contradict the line, so the homework shows only small rows of dots.

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/batch.py 06` (or `card.py 06 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The shared props are the easiest thing to shorten. The longest prompts now are w06-a (1,994), w03-a (1,993) and w01-a (1,985).
- **If a two-shot puts them back at the table:** the room text names the table and pendant lamp, so say "standing at the open window" again in the first beat.
- **If the homework's crayon letters come out garbled:** cut around them (the insert is cut under June's line, so a second or two is enough), or retry the insert with "the title out of focus".
- **The end:** cut from June's "Somewhere." (w07-a) to Felix looking up (w07-b), then to the star (w07-d). Hold the insert into Correct Nest's storyteller ("Once, around a faraway star, there lived a people of birds.").
- **The side question** (`? side learn-values`) is its own film and is not shot here.

## Render the test cut

Write `show/seedance/06/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/06/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut inserts and alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/06/edit.json out/seedance/06/ninety-one-test.mp4` (1280x720, 24 fps).

## Test cut 1 (2026-12-09)

**Takes.** 11 of the 16 shots are in: pass 1 (w01-a to w07-d) plus w01-b and w02-b. All are Seedance 2 at 1256x720, 24 fps, filed and judged in `takes.jsonl`.
- No take cuts inside itself (`scdet`).
- None shows or dissolves into the Prologue's doorway frame, since no kitchen still was used.
- The props held. The homework is in every June shot except w04-a, where it's out of frame. The ice cube is in every glass, and the vest is on the box wherever the box shows.
- Two shots break the blocking:
  - w01-a looks in from inside the kitchen rather than from outside the window.
  - w05-a puts June by the table, with Felix's hand and glass in front. Halfway through, the front door behind her opens by itself onto the night city and a star.
- The two inserts are silent. Whisper's words for them are made up. w07-d's hum after 5 s is replaced in the cut.
- On w02-d's sheet, the circled numbers include a 4, which isn't prime. That's small on screen, and the insert plays for 2.3 s.

**The cut.** `edit.json`: 13 cuts, 49.5 s, every line once and in order (checked with `hear.py` on the render). The joins are in `out/seedance/06/review/joins.jpg`.

| cut time | shot | what plays |
|---|---|---|
| 0.00 | w01-a | June at the window, the star; Felix walks in with his line (it starts off-screen at 0.3 s, and he's in frame by 1.9 s) |
| 7.00 | w02-a | "Ada's homework." |
| 8.25 | w02-b, sound from w02-a | Felix looks down, proud: "Primes." |
| 9.62 | w02-d, sound from w02-a | the sheet: "numbers that won't make neat rows." |
| 11.92 | w02-a | June taps the sheet: "Six makes two rows of three. Seven won't." |
| 15.62 | w03-a | the whole window: 91, "...Yes.", "Seven rows of thirteen.", "Okay. Ow." |
| 25.12 | w04-a | "Now you know. Do you care?" |
| 27.54 | w02-b (0-0.6 s), w04-a's room tone | Felix, caught. Hides 1.5 s of an unscripted 2.0 s pause |
| 28.12 | w04-a | the bricks; Felix, off-screen: "Why would I want that?" |
| 32.00 | w05-a | "Exactly. Knowing isn't caring." / "A mind that smart..." |
| 39.12 | w06-a | "...the way you care about ninety-one." / "Nobody cares about prime numbers." |
| 44.33 | w07-a | June looks up: "Somebody might." |
| 45.71 | w07-d, sound from w07-a | her view through the window to the star: "Somewhere."; the star holds 2.9 s into Correct Nest |

- **The side question** `learn-values` belongs at about 35.3 s. That's the 0.86 s pause in w05-a between "Knowing isn't caring." and "A mind that smart...".
- **Gaps** are 0.6 s or less, except:
  - w03-a's three beats: 1.7 s before "...Yes." (Felix thinking), 1.1 s before "Seven rows", and 2.2 s before "Okay. Ow." (he realises, then winces). The script asks for the first and third, but they're long.
  - Inside w04-a: 0.94 s before "Do you care?", then 1.05 s after it (Felix's reaction shot).
  - About 0.86 s at three places: where the side question sits, and before and after Felix's "Nobody cares about prime numbers." (the second is June turning to the star).
- **Not cut in a take:** w01-b, which has June looking into the room, away from the star.

**Lines to listen to** (`voices.py 06`):
- **Flagged: Felix's "Why would I want that?" (30.5 s).** It sounds like neither of them. Pitch puts it at 220-300 Hz; Felix's other lines are 90-150 Hz and June's are 150-210 Hz. It was voiced inside June's single (w04-a), and no other take has the line yet. w04-b, Felix's single, is the fix: his face, and his own "Why would I want that?" in place of w04-a's sound. Check its voice with `voices.py`.
- **Weak, not flagged:**
  - June's "And care about it..." (39.2 s) is lower than her other lines (148 Hz).
  - In the cut, Whisper hears it as "You don't care about it...": w06-a starts in the middle of "and".
  - June's "Somebody might. Somewhere." scores nearer to neither voice than her other lines.
- **Felix's laugh in "Okay. Ow." (23.7 s)** was asked for as "a small laugh". Listen for whether it sounds natural.

**Pass 2 still to come** (`06-12` to `06-16`), and what each adds:
- **w03-b (Felix: "...Yes." / "Okay. Ow.")**: cutting between it and the two-shot can shorten w03's 1.7 s and 2.2 s beats, and puts his wince close.
- **w04-b (Felix: "Why would I want that?")**: the fix for the flagged voice, with the speaker on screen. It's also a better reaction to "Do you care?" than w02-b's first second.
- **w05-b (Felix: it lands)**: carries "A mind that smart..." with June's sound, so the door that opens by itself in w05-a is never seen. It also bridges June at the window (w04-a) to June by the table (w05-a).
- **w06-b (June: "And care about it...")**: her line from its start, possibly in a voice closer to her others.
- **w07-b (Felix looks up too)**: his face between "Somebody might." and the star.

**Retakes worth making,** in order, once pass 2 is in, and only for what it leaves broken:
1. **w04-b,** if its Felix voice doesn't match his other lines. The change: "Felix, baffled, in his usual low, easy voice", with no pause before the line.
2. **w05-a,** if w05-b can't carry the second sentence. The change: June standing at the open window, framed like w04-a, with the front door shut and out of shot.
3. **w02-d.** The change: on the sheet, only crayon dots and no numbers or circles (six dots in two rows of three, seven dots in one row).
4. **w07-a,** optional. The change: "Somewhere." right after "Somebody might.", for an ending where it stays on June's face instead of playing over the star.

Render: `python3 tools/seedance/stitch.py show/seedance/06/edit.json out/seedance/06/ninety-one-test.mp4`. Phone copy: `out/seedance/06/ninety-one-test-phone.mp4` (8 MB).

## Test cut 2 (2026-12-09): all 16 shots in

**Pass 2 takes** (`06-12` to `06-16`), filed and judged in `takes.jsonl`. None cuts inside itself (`scdet`).
- **w03-b: unused.** Felix sits at the table holding a terracotta mug, not standing at the window with his glass (no ice cube). w03 stays on the two-shot, long beats and all.
- **w04-b: in.** His reaction to "Do you care?" (in place of w02-b's first second), and "Why would I want that?" on screen, in his own take's sound.
- **w05-b: in.** Felix's smile falls under June's "A mind that smart..." (w05-a's sound), so the door that opens by itself in w05-a is never seen.
- **w06-b: in.** June's "And care about it..." with the "and" whole, at 162 Hz (nearer her other lines than w06-a's 148 Hz). Felix's reply stays on the w06-a two-shot.
- **w07-b: in.** Felix looks up as the star brightens, under "Somewhere." (w07-a's sound), then the star. His glass has a stem in this take, for 1.2 s.

**The cut.** `edit.json`: 17 cuts, 50.1 s, every line once and in order (`hear.py` on the render). Joins: `out/seedance/06/review/joins.jpg`. Phone copy: `out/seedance/06/ninety-one-test-phone.mp4` (6.7 MB). Test cut 1's `edit.json` is in git history.

**Still to listen to** (`voices.py 06`):
- **Flagged: Felix's "Why would I want that?" (30.7 s)** is still in a voice like neither of them (218 Hz), now on screen. Both takes that have the line say it high. **Retake set ready:** `~/Downloads/seedance/retakes/book-06/rt-01-w04-b/` and `out/seedance/06/retakes.html`. w04-b now carries only his line, "in his usual low, easy voice", with June silent (her lines come from w04-a). When it is in, cut its line in place of take 1's at 28.7 s and check it with `voices.py`.
- Whisper still hears June's "And" as "You don't" in the cut, though it hears "and" in w06-b alone: the word is very short at the clip's first frame.
- "Somebody might. Somewhere." is weak, not flagged, as before.
