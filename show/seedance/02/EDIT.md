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
- **The ending:** end on the two-shot (w07-c) and hold its silent tail after "So far." (Felix's smile fading) into And Yet. No ice-cube insert at the end: the user, 2026-12-09, saw it as a mistake. w07-b is unused.

## Test cut 1 (2026-12-07)

15 of the 16 takes came in (all Seedance 2 at 720p, 1256x720, 24 fps, made by the user's FaceLoom agent); **w01-a, the opening two-shot, is missing**. The cut is 70.7 s, `out/seedance/02/so-far-test.mp4`, and plays every line once, in order:
w01 opens on the phone insert (w01-d), with June's deadpan (w01-b) laid over the middle of Felix's line. Then June, Felix (w02); over Felix's shoulder onto June for the whole of w03; June, Felix, then June over his shoulder for the end of his line (w04); June (w05); June's push-in with a cutaway to Felix listening (w06); the two-shot for both last lines and the ice cube held silent into And Yet (w07).
Three cutaways keep one voice through a line by taking their sound from another take (`audio_file` in `edit.json`): June over Felix's chatbot line, June over the end of "We're the smartest thing there is", and Felix over June's "Find the move...".
**The reference still pulls takes back to the Prologue.** `kitchen.jpg` is the Prologue's first frame (front door open, Felix pen to the letter). w04-a and w07-a cut themselves to that frame (8.54 s and 2.71 s), so neither is used past that point, and w02-a stages June against the door and coats. For any retake, swap `kitchen` for `kitchen-tonight` (both seated, nobody at the door; added to the bible by the book-04 session) in that shot's `refs`. Rebuilding `~/Downloads/seedance/book-02/` makes the agent run again every shot whose files changed, so change only the shots you mean to retake.
Unused: w03-b (garbled line, last word cut off), w05-b (June's lines missing, Felix writes on the letter, "won" cut off), w07-a (the model cuts in the middle of "us").

## Test cut 2 (2026-12-08)

w01-a came in, so all 16 takes are filed. The cut is now 69.7 s (1,672 frames), same file, and still plays every line once, in order.
- **The opening:** the phone insert (w01-d) carries "I asked my chatbot who invented the sandwich.", then the cut goes to w01-a's two-shot in its pause (w01-a from 4.33 s, Felix looking down at the phone, matching the insert). There he turns the phone to June for "Abraham Lincoln. ... It cited a source." She stays deadpan in the same frame. That two-shot is the first time the scene shows the room and both of them.
- **Why not all of w01-a:** both Whisper models (large-v3 and large-v3-turbo, also run on the phrase alone) hear "chat beat" for "chatbot" in w01-a.
- **The trade-off:** Felix's voice changes at that cut, from w01-d's to w01-a's, between his first and second sentence (pitch about 147 Hz in w01-d's against 136 Hz in w01-a's). Listen to it.
- **Fallback:** the old opening (w01-d with w01-b's June laid over the middle, one voice) is in git at 9ac11ee24.
- w01-a has no model cuts (scdet 12) and the door stays shut throughout.
- w01-b is now unused.

To fix next: the ice cube in w07-b is still a full cube, not the half-melted one the script wants. The kitchen behind June changes between w02-a (door and coats) and her other singles (fridge and kettle). A w01-a retake with `kitchen-tonight` could carry the whole line in one voice, if it says "chatbot".

## The user's review (2026-12-09)

- **The ice cube is gone from the end.** The cut now ends on w07-c's two-shot, held silent to its last frame (10.0 s) into And Yet; w07-b is no longer used. 13 cuts, 66.9 s (`out/seedance/02/so-far-test.mp4`, phone copy `-phone.mp4`).
- `voices.py 02` flags only June's "So far." (short line, weak measure): listen to it.
- For later (no change yet): "Abraham Lincoln" came out mispronounced. If the line is retaken, use a name that is easy to say.
