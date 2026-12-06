# book-01 (the Prologue) in Seedance: edit map

Route A (the user's choice, 2026-12-05): the user presses Generate in Faceloom's Video Studio; everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here ever touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

## Where things live

| what | file |
|---|---|
| Look, characters, set, sound and avoid blocks; reference stills | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/01/shots.json` |
| Every take: settings, prompt hash, source file, verdict | `show/seedance/01/takes.jsonl` (one JSON line per take) |
| The exact prompt of each take | `show/seedance/01/prompts/<prompt_sha>.txt` |
| Cards, raw takes, review sheets (not committed) | `out/seedance/01/cards/`, `out/seedance/01/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 01           # every shot, in run order: ~/Downloads/seedance/batch/NN-<shot>/ (refs + prompt.txt) and out/seedance/01/batch.html
python3 tools/seedance/card.py 01 w01-a      # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 01           # waits for the user's next download in ~/Downloads, copies it to out/seedance/01/incoming/
python3 tools/seedance/qa.py <clip>          # sheet.png (1 fps), beats.png (each beat start), audio.wav, probe.json
python3 tools/seedance/take.py 01 <clip> w03-a   # files it as out/seedance/01/takes/w03-a-tNN.mp4 + a takes.jsonl line
```

Which shot a clip is gets decided by looking at it (the user may skip or reorder). Then set the take's `verdict` in `takes.jsonl` (keep, keep part with in/out, or retry) with a one-line why, change one thing in `shots.json` or `bible.json`, rebuild the batch, and run `watch.py` again.

## Shots (run order)

Pass 1 (1-14) is one shot per window plus the two inserts, enough to cut the whole scene once. Pass 2 (15-26) is coverage to cut between. Windows follow script v3 (`docs/progress/seedance.md`):

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | Don't sign that / It's midnight / eleven exclamation marks | w01-a wide, w01-d insert (pen) | w01-b June, w01-c Felix |
| w02 | Galvanic wants me ... fleece vest | w02-a Felix | w02-b two-shot, the box lands |
| w03 | the vest / your desk / bright future | w03-a two-shot | w03-b June |
| w04 | I quit / You did what / worth nothing | w04-a June | w04-b Felix |
| w05 | So is yours / Right about what (5 s of dialogue, then a reaction hold) | w05-a over June onto Felix | |
| w06 | the thesis | w06-a June close-up | w06-b Felix listening |
| w07 | Everyone / the builders / I sign at nine | w07-a two-shot | w07-b Felix |
| w08 | Give me till nine / they'd stop | w08-a over June onto Felix | w08-b June |
| w09 | the odds (book ch. 12: 10 and 20 percent) | w09-a June | w09-b two-shot |
| w10 | You can't tell me when / So you don't know | w10-a Felix | w10-b two-shot |
| w11 | the ice cube | w11-a two-shot, glass between | w11-b insert, glass |
| w12 | Nobody could / you know how it ends / the future | w12-a June, w12-b ice cube | w12-c Felix |

## Recipes

- **Change how June or Felix looks in every shot:** edit `characters` in `bible.json` (and the stills if the change is visual).
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`; `card.py` numbers the take itself.
- **Change a line:** the lines are in the shot's `beats` (quoted) and its `lines` list; the master script is `show/book/01-prologue.md`.
- **Keep the prompt under 2,000 characters** (`card.py` prints `prompt_chars`); Faceloom's field limit is not documented.

## Render the 480p test cut

Save an ordered JSON array in `out/seedance/01/edit.json` after reviewing the takes.
Each row names a file relative to the edit and a half-open frame range on a 30 fps timeline.
For example, `{"file":"takes/w01-a-t01.mp4","in_frame":12,"out_frame":96}` uses frames 12 through 95.
Cut the insert and alternate angles into their dialogue windows so lines play once.
Use the tail of the ice-cube shot to set the cut into Easy Call.

Run `python3 tools/seedance/stitch.py out/seedance/01/edit.json out/seedance/01/prologue-test.mp4`.
The default uses each take’s audio. For a voice-led edit, add `--master-audio path/to/aligned-dialogue.wav`
once the track matches the script and the selected frame ranges. The renderer checks the final frame
count and audio duration before replacing the output. Review the rendered joins and song downbeat by ear and eye.
