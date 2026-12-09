# book-09b (A Knock) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 2:51 a.m., right after No. 09's game show. June and Felix are still grinning about it when three hard knocks hit the front door. They freeze, look at the door, look at each other: black. It is Act I's last beat, with no dialogue, and book-10 (The Neighbour) opens on the same door.

## Where things live

| what | file |
|---|---|
| The script these shots play (v2), and what changed from the master script and why | `show/seedance/09b/SCRIPT.md` |
| The master script (unchanged) | `show/book/09b-knock.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Both shots: setup, refs, props, camera, beats by second | `show/seedance/09b/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/09b/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The cut: which take, which frames, in order | `show/seedance/09b/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/09b/batch.html`, `~/Downloads/seedance/book-09b/09b-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/09b/incoming/`, `out/seedance/09b/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 09b            # both shots: ~/Downloads/seedance/book-09b/09b-<order>-<shot>/ and out/seedance/09b/batch.html
python3 tools/seedance/card.py 09b w01-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 09b --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/09b/incoming/
python3 tools/seedance/take.py 09b <clip> w01-a     # files it as out/seedance/09b/takes/w01-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/09b/takes/w01-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/stitch.py show/seedance/09b/edit.json out/seedance/09b/knock-test.mp4
```

There are no words, so `hear.py` can't tell which shot a clip is: go by the file name (`09b-01-w01-a.mp4`, `09b-02-w01-d.mp4`) and by looking at it (the door insert has no people). Set each take's `verdict` in `takes.jsonl` with a one-line why.

## Shots (run order)

| window | what happens | shot 1 | shot 2 |
|---|---|---|---|
| w01 | grins, spoon up / three knocks / the freeze, the spoon goes down / the look at the door / the look at each other / black | w01-a two-shot at the table (`june-face`, `june-full`, `felix`, `kitchen-tonight`) | w01-d insert: the shut front door shudders with each knock, a shadow under it (no refs) |

**Geography.** As in `kitchen-tonight.jpg`: June seated screen left facing right, Felix seated screen right facing left, the terracotta front door shut in the background between them, so turning to the door is a turn toward the back of the room.

**Props that hold** (book-01 lost the vest and the ice cube when only some prompts named them): the offer letter, June's mug, June's open laptop (it lights the room in book-10 once the lamp goes off), Felix's tall glass with one tiny ice cube, almost melted (the master's `icecube 0.2`), and June's box with her folded charcoal fleece vest on top. The door insert names only what's in its frame.

**No laughing.** The user's review of 2026-12-09 found Seedance's laughs unnatural, so the beats say "No one speaks or laughs" and the grins are silent.

## Recipes

- **The cut:** w01-a from its start to the first knock (about 3 s), w01-d for the knocks (about 2-5 s of the insert), back to w01-a for the freeze, the turn to the door and the look at each other (about 5-9 s), then black. Take the knocks' sound from one clip only (whichever sounds heavier), so it's three knocks, not six. Hold about 1 s of black before book-10.
- **If the knocks come out soft or there are more than three:** cut the sound from the other take, or lay the insert's knocks under the two-shot's picture with `"audio_file"` and `"audio_in_frame"` in `edit.json`.
- **If they laugh out loud anyway:** use the take from the knock on, and open on the insert instead.
- **If June is in the doorway** (the Prologue's first frame, `kitchen.jpg`): no shot here uses that still, so note it in the take's verdict and retake.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). w01-a is 1,985 and w01-d is 1,413.

## Render the test cut

Write `show/seedance/09b/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/09b/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Find the knocks with `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`, and the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`. Run `python3 tools/seedance/stitch.py show/seedance/09b/edit.json out/seedance/09b/knock-test.mp4` (1280x720, 24 fps).
