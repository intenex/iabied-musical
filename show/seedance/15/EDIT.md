# book-15 (The Alchemist) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 5:14 a.m., 21 minutes after book-14, the same kitchen.
- The kettle book-14 put on is shrieking. Felix shuts it off and holds it up as proof that you can stop a thing when it acts strange. June answers that a smart AI won't act strange: it will behave perfectly while you're watching.
- Then Felix gives the reason he actually believes: if he turns the job down, someone worse takes it. June calls it the alchemist's argument. Alchemists had recipes and no idea why they worked, every one of them felt close, and so does everyone building AI. The field's own odds are ten or twenty percent, and they're still lighting the furnace.

It plays between No. 14 Prompt Critical and No. 15 Lead into Gold, and hands off on "So, yes." to the song's storyteller ("Long ago, a King made a promise.").

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/15/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/15-the-alchemist.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/15/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/15/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/15/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/15/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/15/batch.html`, `~/Downloads/seedance/book-15/15-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/15/incoming/`, `out/seedance/15/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 15            # every shot in run order: ~/Downloads/seedance/book-15/15-<order>-<shot>/ and out/seedance/15/batch.html
python3 tools/seedance/card.py 15 w05-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 15 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/15/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 15 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 15 <clip> w05-a     # files it as out/seedance/15/takes/w05-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/15/takes/w05-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/stitch.py show/seedance/15/edit.json out/seedance/15/alchemist-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 15 out/seedance/15/alchemist-test.mp4   # before the cut goes out
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`15-05-w05-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-15 only when `hear.py` matches it to a book-15 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and rebuild only the shots you mean to retake (`retake.py 15 <shots> --why "..."`). Rebuilding the whole batch makes the user's FaceLoom agent run every changed shot again.

## Shots (run order)

Pass 1 (1-9) is one shot per window, enough to cut the whole scene once. Pass 2 (10-19) is coverage to cut between, so the edit can show whoever is talking and cut in the pauses. Windows follow script v2 (`SCRIPT.md`). Every camera says "no cuts", and every beat list ends with a silent second. There are no inserts: the kettle is seen in the wide and over June's shoulder.

**Geography.** June sits at the table, screen left, looking right, for the whole scene. The stove is behind her (where `kitchen-tonight` has it), so the shriek and the steam are over her shoulder.
- w01: Felix jumps up from his chair (screen right), hurries round to the stove, turns off the flame, and carries the kettle back to the table. He sets it on a folded tea towel, where it stays for book-16.
- w02: he sits during June's answer. From w03 both are seated, in book-04's framings (Felix's singles have the night window behind him).

**References.**
- w01-a (the wide) and w02-a (Felix standing, then sitting) leave out `kitchen-tonight`, which has both of them seated; book-05 found it pulls a standing character into a chair.
- Every other shot uses `kitchen-tonight`.
- No shot uses `kitchen` (the Prologue's doorway frame).

**Props that hold in every shot** (the `props` field):
- the offer letter;
- two mugs;
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge;
- Felix's tall clear glass of plain water: the ice cube has melted, no ice left;
- the teal kettle: shrieking on the stove at the start of w01 (said in the beats), then on a folded tea towel on the table from w02.

**"Lead."** The w05 beats tell the model it is the metal, rhymes with "bed". The song's Suno take had the same trap (its lyrics spell it "led"). If a take still says "leed", use the other w05 take for that sentence (`audio_file`), or retake it.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (the kettle shrieks) Okay. It's off. / See? It acts strange, you shut it down. | w01-a wide: Felix shuts it off | w01-b June, unimpressed |
| w02 | A kettle warns you. A smart AI won't. It'll behave perfectly while you're watching. (he sits) | w02-a two-shot | w02-b June close-up |
| w03 | Here's the argument I actually believe. If I turn down this AI job, someone worse takes it. | w03-a Felix, the letter under his hand | w03-b June, taking it seriously |
| w04 | Isn't it better if someone like me is in the room? / the alchemist's argument / The what? | w04-a two-shot | w04-b Felix |
| w05 | Alchemists spent centuries trying to turn lead into gold. They had recipes, but no idea why they worked. | w05-a June | w05-b Felix listening |
| w06 | And every one of them felt close. / And I'm the alchemist. / Everyone building AI is. Even the careful ones. | w06-a two-shot | w06-b Felix close-up |
| w07 | Ask them the odds it kills everyone. / ten percent. Some say twenty. | w07-a over June's shoulder onto Felix | w07-b June |
| w08 | And they're still lighting the furnace. / There's a story about an alchemist and his sister. | w08-a June close-up | w08-b Felix, he perks up |
| w09 | Is the alchemist handsome? / He's an idiot. / So, yes. | w09-a two-shot | w09-b Felix close-up, w09-c June close-up |

The facts were checked against the book:
- **The alchemists** (ch. 11's parable): recipes without the principles behind them. The young alchemist feels close, and goes because someone worse would go instead.
- **The odds** (ch. 12 and ch. 11): an expert's "only 10 percent", a Nobel winner's "at least 10 percent", and executives' one in five. The rocket dialogue gives "10 to 20 percent". These are the field's numbers, not the authors'.
- **The AI that behaves while watched** (ch. 10 and ch. 12): reactors don't fool their operators, and nobody knows when an AI starts faking its tests.
- **"Someone else would do it"** (ch. 12): this is the incentive the book names.

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 15 <shot> --why "..."` (or `card.py 15 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w04-a (1,996), w01-a (1,993) and w06-a (1,992). The shared props line is the easiest thing to shorten.
- **If Felix is already seated at the start of w01-a or w02-a:** check the shot has no `kitchen-tonight` ref. In w01 it matters most: the cut needs him at the stove with the kettle.
- **If the kettle stays on the stove after w01:** it only matters for book-16's opening, where June pours from it at the table. Note it in the verdict; book-16's prompts put the kettle on the table either way.
- **Laughs:** "So, yes." is written as a grin, not a laugh (the user, 2026-12-09). If a take laughs, cut it out after "yes".
- **Pauses:** cap the gap between lines at about 0.6 s in the edit, except the beat before "Here's the argument I actually believe." (Felix looking at the letter), which can run about 1.5 s.
- **The end:** cut from Felix's "So, yes." (w09-b or the w09-a two-shot) to June's small fond smile (w09-c), and cut on it into the song's harpsichord and storyteller ("Long ago, a King made a promise.").
- **The side question** (`? side the-cures`) is its own film and is not shot here. It opens between "And they're still lighting the furnace." and "There's a story about an alchemist..." (both in w08).

## Render the test cut

Write `show/seedance/15/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/15/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/15/edit.json out/seedance/15/alchemist-test.mp4` (1280x720, 24 fps), then `voices.py 15` on the render and listen to every flagged line.
