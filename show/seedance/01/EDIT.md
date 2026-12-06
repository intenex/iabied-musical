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
python3 tools/seedance/card.py 01 w01-a      # card -> out/seedance/01/cards/, refs + prompt.txt -> ~/Downloads/seedance/next/, prompt on the clipboard
python3 tools/seedance/watch.py 01           # waits for the user's download in ~/Downloads, files it as out/seedance/01/takes/<shot>-tNN.mp4
python3 tools/seedance/qa.py out/seedance/01/takes/w01-a-t01.mp4   # sheet.png (1 fps), beats.png (each beat start), audio.wav, probe.json
```

Then set the take's `verdict` in `takes.jsonl` (keep, keep part with in/out, or retry) with a one-line why, change one thing in `shots.json` or `bible.json`, and make the next card.

## Recipes

- **Change how June or Felix looks in every shot:** edit `characters` in `bible.json` (and the stills if the change is visual).
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`; `card.py` numbers the take itself.
- **Change a line:** the lines are in the shot's `beats` (quoted) and its `lines` list; the master script is `show/book/01-prologue.md`.
- **Keep the prompt under 2,000 characters** (`card.py` prints `prompt_chars`); Faceloom's field limit is not documented.
