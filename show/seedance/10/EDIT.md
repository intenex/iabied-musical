# book-10 (The Neighbour) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 2:51 a.m., right after the knock (book-09b). Felix opens the front door to Mr. Okafor from downstairs, in his bathrobe, who complains about the "game show", asks about the job offer, and asks the plainest question of the night: "This thing gonna need you to show up?" Felix has no answer. When the door shuts he asks how it would actually go; June switches off the lamp and starts the story of Galvanic and Sable. It opens Act II, between No. 09 Could a Superintelligence Do That? and No. 10 Sixteen Hours, and hands off on "So listen." to the song's log, "A story."

## Mr. Okafor's reference: run shot 1 first

Mr. Okafor is new: the bible has his description (`characters.okafor`, `voices.okafor`) but no reference still. A still of him should become his reference before the rest of his shots are made, the way `kitchen-tonight.jpg` was cut from a book-04 take. So:

1. **Shot 1, `w01-a`, runs first.** It's his introduction: over Felix's shoulder at the door, Okafor facing camera on the landing, waist-up, under a warm bulb. It's in the batch as `10-01-w01-a`.
2. **The four shots that show his face are held.** `w02-a`, `w03-a`, `w04-a` and `w02-c` (orders 20-23) keep their beats in `hold_beats`, so `batch.py` leaves them out of `~/Downloads/seedance/book-10/`. Every other shot in the batch keeps him off-screen (Felix's singles look out at him from the doorway, and June hears him from the table), so they can run any time.
3. **When w01-a's take is in and he looks right** (face, grey beard, burgundy plaid robe, the same in every second of the take; if not, retake w01-a first, changing `characters.okafor` in the bible if the text is the problem):
   - Cut a still where he faces camera, eyes open, mouth at rest, no motion blur. Crop it to him so Felix's back isn't in it, like `june-face.jpg`. For example: `ffmpeg -ss 4.5 -i out/seedance/10/takes/w01-a-t01.mp4 -frames:v 1 -vf crop=520:600:380:60 -q:v 2 show/seedance/bible/okafor.jpg`.
   - Add one key to `show/seedance/bible/bible.json` `refs`: `"okafor": {"file": "okafor.jpg", "from": "book-10 take w01-a-tNN at N s", "what": "Mr. Okafor at the front door in his bathrobe", "label": "Mr. Okafor"}`. Re-read the file first and change nothing else, because every scene's prompts share it. Commit and push at once.
   - In `show/seedance/10/shots.json`, for `w02-a`, `w03-a`, `w04-a` and `w02-c`: add `"okafor"` at the end of `refs`, rename `hold_beats` to `beats`, delete `hold`, and set `status` to `card`. Check the lengths (the longest, w02-c, is 1,993 characters now; the extra reference adds about 20).
   - Release them as a set of their own: `python3 tools/seedance/retake.py 10 w02-a w03-a w04-a w02-c --why "Mr. Okafor's reference"`. It writes `~/Downloads/seedance/retakes/book-10/rt-01-w02-a/` … `rt-04-w02-c/` and the run sheet `out/seedance/10/retakes.html`. Use `retake.py`, not `batch.py`: `~/Downloads/seedance/book-10/` is the user's FaceLoom agent's inbox, and rebuilding it makes the agent run every changed shot again. File those `rt-` clips as the first takes of their shots.
4. For any later retake of `w01-a`, add `"okafor"` to its `refs` too.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/10/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/10-entracte.md` |
| Look, characters (Mr. Okafor included), sets (`kitchen`, and `kitchen-night` with the lamp off) and their light; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second (held shots: `hold_beats`) | `show/seedance/10/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/10/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/10/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/10/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/10/batch.html`, `~/Downloads/seedance/book-10/10-<order>-<shot>/` |
| The held shots, once released | `out/seedance/10/retakes.html`, `~/Downloads/seedance/retakes/book-10/rt-NN-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/10/incoming/`, `out/seedance/10/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 10            # every shot that isn't held, in run order: ~/Downloads/seedance/book-10/10-<order>-<shot>/ and out/seedance/10/batch.html
python3 tools/seedance/card.py 10 w06-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 10 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/10/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 10 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 10 <clip> w03-b     # files it as out/seedance/10/takes/w03-b-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/10/takes/w03-b-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 10 out/seedance/10/neighbour-test.mp4   # before a cut goes out
python3 tools/seedance/stitch.py show/seedance/10/edit.json out/seedance/10/neighbour-test.mp4
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`10-05-w07-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-10 only when `hear.py` matches it to a book-10 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and send a fix as a retake set (`retake.py`), not a rebuilt batch.

## Shots (run order)

Order 1 is Okafor's introduction. Orders 2-9 are the rest of pass 1 that doesn't show his face, and 10-19 are pass 2: coverage, with Okafor off-screen. Held until his reference exists: 20-23. Windows follow script v2 (`SCRIPT.md`). Every camera ends "Locked-off. One continuous shot, no cuts." and every beat list ends with a silent second.

**Geography.**
- **w01-w04, the door (lamp on).** Okafor never comes in: he stands on the dim landing outside the half-open terracotta front door, under a warm bulb. Felix stands in the doorway holding the door. June sits at the table, screen left, and turns to look toward the door at the back of the room, which is where `kitchen-tonight.jpg` has it. The two angles at the door are a pair:
  - Over Felix's shoulder from the table: Felix's back at frame right, Okafor facing camera and looking frame right at him.
  - From the landing: Felix facing camera and looking frame left at Okafor, the lamplit kitchen soft behind him.
- **w05-w06.** Felix stands at the shut door and turns to June; she answers from the table.
- **w07-w11, the lamp off.** A close shot of the table shows the lamp go out. Then both sit as in every scene: June screen left looking right, Felix screen right looking left, lit only by the laptop between them. These shots use the bible's `kitchen-night` set, which brings its own light (`set_style`).

**References.**
- **No kitchen still in the door shots or in the dark.** `kitchen-tonight` has both seated, so it would pull Felix into his chair (book-05's freezer lesson). It is also lamplit, so it would bring the lamp back in the dark shots. And never `kitchen`, the Prologue's doorway frame.
- **June's lamplit singles** (w01-c, w04-c, w06-a) use `june-face`, `june-full` and `kitchen-tonight`, which matches them.
- **Felix's door singles** carry only `felix`. **The two inserts** have none.

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- the offer letter;
- Felix's tall glass with one tiny ice cube, almost melted (the master's `icecube 0.15`);
- June's box with her folded charcoal fleece vest on top;
- June's open laptop, which lights the room once the lamp is off.

At the door the table is named where the frame has it: the soft foreground of the over-the-shoulder shot, behind Felix in his door singles, or out of frame behind the camera in Okafor's close-up. June holds the spoon from book-09 until w01, when she puts it down.

| window | lines | first / pass 1 | pass 2 | held for Okafor's reference |
|---|---|---|---|---|
| w01 | three in the morning / a game show / Sorry. That was my sister. | **w01-a Okafor over Felix's shoulder (run first)** | w01-b Felix at the door; w01-c June puts the spoon down | |
| w02 | What's all this? / A job offer / Smarter than you? / That's the idea. | | w02-b Felix at the door | w02-a Okafor over Felix's shoulder; w02-c wide from the table |
| w03 | I had a boss smarter than me once ... he needed me to show up. | | w03-b Felix, his smile fading | w03-a Okafor close-up |
| w04 | This thing gonna need you to show up? / Goodnight. Sorry about the noise. / Keep it down. | | w04-b Felix, no answer; w04-c June, the question lands | w04-a Okafor over Felix's shoulder, he leaves |
| w05 | (the door shuts) How would it actually go? Step by step. | w05-a Felix at the shut door | | |
| w06 | one way it might go / I'll make up the details. Not the ending. | w06-a June | | |
| w07 | (the lamp goes out) Take your new company. Galvanic. / Let's not. | w07-d insert: the lamp goes out; w07-a two-shot in the dark | w07-b Felix | |
| w08 | They've trained a new AI. Call it Sable. / two hundred thousand computer chips | w08-a June | w08-b Felix listening | |
| w09 | Its job: the most famous unsolved problem in math / These AIs think out loud, in English. | w09-a two-shot | w09-b Felix | |
| w10 | For now. ... whatever thinking got it there stronger. Whatever thinking. | w10-a June | w10-b Felix | |
| w11 | So? / So listen. | w11-a two-shot, she leans in | | |

Until the held shots are in, w02-w04 cut from Felix's door singles and June's, with Okafor's voice off-screen. Once they're in, cut to Okafor for his own lines (show whoever is talking), and to Felix and June for their reactions.

The facts were checked against the book:
- **Ch. 5, "It won't need us":** an AI keeps humans around only while it needs us to run the power plants, and would prefer machines, the way people stopped keeping horses once there were cars. That is Okafor's question.
- **Ch. 7:** Galvanic and Sable; all 200,000 of Galvanic's GPUs, sixteen hours overnight; the math problems include the Riemann Hypothesis, "perhaps the most famous open pure-math conjecture". The reasoning models of late 2024 reasoned in words, and Sable "doesn't do its reasoning in English". The thoughts that contributed to a correct answer get slightly reinforced. And the first footnote: only the ending is a prediction.
- **Ch. 4, footnote iii:** Galvanic is fictional. In the musical it is the company in Felix's offer letter.

## Recipes

- **Change a line:** the shot's quoted `beats` (or `hold_beats`) and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 10 <shot> --why "..."`. Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w07-a and w02-c (1,993), w09-a (1,987) and w11-a (1,977). The dark two-shots are tight because `kitchen-night`'s set and light text are longer; shorten the props first.
- **If Okafor walks into the kitchen:** say "stays on the landing outside the door" in the first beat.
- **If Felix sits down in a door shot:** check that the shot has no `kitchen-tonight` ref. If it still happens, add "standing in the doorway" to the first beat.
- **If the lamp comes back on in a dark shot:** check that the shot's `set` is `kitchen-night` and that it has no `kitchen-tonight` ref.
- **If Okafor says his name wrong or Felix names him:** nobody says "Okafor" in v2. If the user wants the name back, it goes in w04's beats: "Goodnight, Mr. Okafor."
- **The end:** hold w11-a's silent tail (both leaning in over the laptop's glow) into Sixteen Hours' clock and the log's "A story."

## Render the test cut

Write `show/seedance/10/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/10/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut inserts and alternate angles into their window in the pauses, and cap a gap between lines at about 0.6 s unless the script asks for a beat (the user's review: long pauses read as a glitch). A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice; Okafor's lines especially should keep one voice across the door's two angles. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/10/edit.json out/seedance/10/neighbour-test.mp4` (1280x720, 24 fps).
