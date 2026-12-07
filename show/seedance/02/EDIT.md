# book-02 (So Far) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio; everything else is scripted here, and no tool here touches Faceloom.
The scene: 12:04 a.m., twelve minutes after the Prologue, the same kitchen. Both are seated at the table the whole time. Felix starts on his phone and puts it face-down on "Pencil. Noted."
On the table: the offer letter, the mug, June's box with the vest, and the Prologue's ice cube, half melted. It plays between No. 01 Easy Call and No. 02 And Yet.

## Where things live

| what | file |
|---|---|
| The script (lines kept word for word; "2015" is written out as "twenty fifteen" so it is spoken that way) | `show/book/02-a-fable.md` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/02/shots.json` |
| Every take; the exact prompt of each; the cut | `show/seedance/02/takes.jsonl`, `show/seedance/02/prompts/`, `show/seedance/02/edit.json` (made once takes come in) |
| Per-shot folders (refs + prompt.txt) and the run sheet | `~/Downloads/seedance/book-02/02-<order>-<shot>/`, `out/seedance/02/batch.html` |

## The loop

```bash
python3 tools/seedance/batch.py 02            # rebuild the per-shot folders and the run sheet after any change to shots.json or bible.json
python3 tools/seedance/watch.py 02 --all      # bring a batch of downloads into out/seedance/02/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 02 <clips...>   # which window each clip is, word times
python3 tools/seedance/take.py 02 <clip> w03-a
python3 tools/seedance/qa.py out/seedance/02/takes/w03-a-t01.mp4
python3 tools/seedance/stitch.py show/seedance/02/edit.json out/seedance/02/so-far-test.mp4
```

## Shots (run order)

Pass 1 (1-9) is one shot per window plus two inserts, enough to cut the whole scene once. Pass 2 (10-16) is coverage to cut between.
Geography as in book-01's two-shots: June on the left facing right, Felix on the right facing left. June's singles have the fridge and the teal kettle behind her; Felix's have the night window.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | the chatbot: who invented the sandwich / Abraham Lincoln / it cited a source | w01-a two-shot, w01-d insert (the phone) | w01-b June, not laughing |
| w02 | the list of things it can't do / write it in pencil / Pencil. Noted. But it's decades away | w02-a June | w02-b Felix, the phone goes down |
| w03 | 2015: centuries / now: a few years / They're selling something | w03-a over Felix onto June | w03-b Felix |
| w04 | Split the difference / You'd still start worrying tonight / We're the smartest thing there is | w04-a Felix | w04-b June |
| w05 | would you have bet on us / No claws. No venom. Just a brain / And the brain won | w05-a June | w05-b Felix |
| w06 | That's all intelligence is ... Predict. Steer. | w06-a June close-up | w06-b Felix listening |
| w07 | And nobody does it better than us / So far | w07-a Felix, w07-b the ice cube (the last image) | w07-c two-shot |

The facts were checked against the book: the 2015 skeptics' "hundreds of years" and the CEOs' few years are in ch. 12; "no armor, no claws, no poison" and predict and steer are in ch. 1.

## Recipes

- **Retry one shot with a change:** edit its `camera`, `props` or `beats` in `shots.json`, then `batch.py 02`. Keep each prompt under 2,000 characters; `batch.py` flags any that are longer.
- **The ending:** cut from "So far." on Felix (w07-a) to the ice cube (w07-b) and hold it into And Yet. Use w07-b's tail after its own "So far." so the line plays once.
