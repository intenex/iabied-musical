# book-03 (The Greenhouse) in Seedance: edit map

Same route and tools as book-01 (`show/seedance/01/EDIT.md`). The user presses Generate in Faceloom's Video Studio; everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here ever touches Faceloom or puts jobs where an automation submits them. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/03/SCRIPT.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/03/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/03/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/03/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/03/edit.json` (24 fps frame numbers; written after the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/03/batch.html`, `~/Downloads/seedance/book-03/03-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/03/incoming/`, `out/seedance/03/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 03            # every shot in run order: ~/Downloads/seedance/book-03/ and out/seedance/03/batch.html
python3 tools/seedance/card.py 03 w01-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 03 --all      # waits until downloads in ~/Downloads stop for 5 minutes, brings them all into out/seedance/03/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 03 out/seedance/03/incoming/*.mp4   # which window each clip is, word times
python3 tools/seedance/take.py 03 <clip> w03-a     # files it as out/seedance/03/takes/w03-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/03/takes/w03-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav
```

Clips saved into `~/Downloads/seedance/videos/` instead of `~/Downloads` are named after their folder (`03-05-w05-a.mp4`), so the shot is in the name; copy them with `cp ~/Downloads/seedance/videos/03-*.mp4 out/seedance/03/incoming/`. Check each one's window with `hear.py` anyway. book-02 and book-04 are generated in the same weeks and land in the same `~/Downloads`, and `watch.py` brings in any new video, so file a clip as book-03 only when `hear.py` matches it to a book-03 shot with high recall.
Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why. Change one thing in `shots.json` (or `bible.json` if it applies to every scene) and rebuild the batch.

## Shots (run order)

Pass 1 (1-9) is one shot per window plus two inserts, enough to cut the whole scene once. Pass 2 (10-17) is coverage to cut between. Windows follow script v2 (`SCRIPT.md`). Geography: Felix starts at the counter (sage cabinets, kettle behind him) and sits down at the table after w03; June stays at the table (the night window behind her).

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | Say it gets smart / Somebody wrote it / fix the line | w01-a wide, w01-d insert (the sandwich) | w01-b Felix at the counter |
| w02 | What line? / the weird thing / Nobody wrote it | w02-a two-shot | w02-b June |
| w03 | I build the computers / the greenhouse, the plant | w03-a two-shot over June, w03-d insert (the succulent) | w03-b Felix |
| w04 | Go on / random numbers / "peanut butter and…" | w04-a June | w04-b Felix listening |
| w05 | "giraffe" / nudges toward "jelly" / That's training | w05-a two-shot across the table | w05-b Felix |
| w06 | And? / And it talks / nobody can read those numbers | w06-a June close-up | w06-b Felix |
| w07 | just predicting the next word / Once upon a… / Time / You're a chatbot | w07-a two-shot | w07-b Felix, w07-c June |

## Recipes

- **Change a line:** the lines are in the shot's `beats` (quoted) and its `lines` list; every shot of that window carries them. The script is `SCRIPT.md`; the master script is `show/book/03-the-greenhouse.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/batch.py 03` (or `card.py 03 <shot>`); take numbers come from the ledger.
- **Keep every prompt under 2,000 characters** (`batch.py` flags longer ones). The table props text is shared by most shots, so trimming it trims them all.
- **If a take dissolves into June in the doorway:** the `kitchen` ref is the Prologue's first frame (June at the door with her box). Swap it for `kitchen-tonight` (both seated, nobody at the door; added by book-04) in that shot's `refs`. None of the 17 takes shows it (every frame's SSIM against kitchen.jpg is 0.29 or less).
- **A cutaway keeps the speaker's voice:** give the cut `"audio_file"` (the speaker's take) and `"audio_in_frame"`, so the picture shows the listener while the sentence keeps one voice. Test cut 2 does this five times (the succulent insert, Felix's "Go on." and sandwich look in w04, his snort in w05, his face under June's last line in w06).
- **Takes that end mid-word:** w01-a's "fix the line." runs past the take's end, so the cut takes that sentence from w01-b. w06-a's "why." ends right at the take's end, so its sound runs 0.4 s into stitch.py's silent padding before w07.
- **The end:** cut out on June's "You're a chatbot." and Felix's frozen face, into No. 03's typewriter ("Once upon a ti—").

## Render the test cut

Write `show/seedance/03/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/03/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut inserts and alternate angles into their window in the pauses. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/03/edit.json out/seedance/03/greenhouse-test.mp4` (1280x720, 24 fps).

## Test cut 1 (2026-12-07)

11 of the 17 shots came back (all of pass 2 plus w07-a and the two inserts), Seedance 2 at 720p (1256x720, 24 fps), made by the user's FaceLoom agent. Pass 1's w01-a, w02-a, w03-a, w04-a, w05-a and w06-a are not in yet.
The cut (`show/seedance/03/edit.json`, 70.1 s) uses all 11 and plays every line of script v2 once, in order:
sandwich insert, Felix, insert, Felix (w01, the insert hides w01-b's repeated "Somebody wrote it."); June, a Felix cutaway, June (w02, the take's 4 s pause cut to about 2 s); Felix, the succulent insert, a Felix cutaway, the insert (w03); Felix's singles for w04 to w06; two-shot, June, Felix frozen (w07).
Known problems: w04 to w06 are 30 s of Felix's face with June off-screen for her explanation and "And it talks", until w04-a, w05-a and w06-a arrive; each take has its own voices; Felix makes the sandwich at the table, not the counter, and the open jelly toast of w01 to w03 is a whole sandwich from w04.

## Test cut 2 (2026-12-08)

All 17 shots are in (Seedance 2, 720p, 24 fps, from the user's FaceLoom agent). `hear.py` matched each of the six new pass-1 clips to its own shot (recall 0.95 to 1.0). None has a cut of the model's own, and none shows the Prologue's doorway frame.
The cut (`show/seedance/03/edit.json`, 20 cuts, 68.4 s) uses 16 takes (w03-b is unused). Whisper hears every line of script v2 once, in order. Loudness is -21.3 LUFS.

| window | picture | sound |
|---|---|---|
| w01 | sandwich insert; the wide (Felix at the counter, June at the table) for the first three lines; Felix's single for "It does something weird…" | each take's own |
| w02 | two-shot over June ("What line?", Felix's answer); June's single ("There isn't one. Nobody wrote it.") | own |
| w03 | two-shot over June: Felix's lines, she lifts the succulent, "You build the greenhouse."; the succulent insert, a leaf lights up | w03-a throughout |
| w04 | Felix ("Go on."); June's single; Felix looks at his sandwich ("peanut butter and…"); June | w04-a throughout |
| w05 | two-shot across the table ("giraffe"); Felix snorts mid-bite; two-shot | w05-a throughout |
| w06 | Felix ("And?"); June's close-up ("And it talks." / "Nobody wrote that."); Felix's worried face under her last line | w06-b, then w06-a |
| w07 | as in test cut 1: two-shot, June, Felix frozen | own |

Known problems: each take still has its own voices, so June and Felix sound a little different from window to window (and within w01 and w02). Felix stands at the counter in w01-a and w03-a, but at a table in w01-b. The open jelly toast of w01 to w03 is a whole sandwich from w04.
