# book-14 (The Kettle) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 4:53 a.m., 22 minutes after book-13, the same kitchen. June puts the kettle on. Felix bargains: if we only get one try, then we go slow, watch every gauge, and stop the second it gets weird. June answers with Chernobyl, a nuclear plant where everybody wanted to be careful. When it went wrong, it went faster than anyone could stop it, and it couldn't even think. Felix finishes the thought ("And an AI can."), and the kettle starts to hiss. It plays between No. 13 First Try and No. 14 Prompt Critical, and hands off on "April. Nineteen eighty-six." to the song's spoken opening.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/14/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/14-the-kettle.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/14/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/14/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/14/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/14/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/14/batch.html`, `~/Downloads/seedance/book-14/14-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/14/incoming/`, `out/seedance/14/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 14            # every shot in run order: ~/Downloads/seedance/book-14/14-<order>-<shot>/ and out/seedance/14/batch.html
python3 tools/seedance/card.py 14 w04-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 14 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/14/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 14 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 14 <clip> w04-a     # files it as out/seedance/14/takes/w04-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/14/takes/w04-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/stitch.py show/seedance/14/edit.json out/seedance/14/kettle-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 14 out/seedance/14/kettle-test.mp4   # before the cut goes out
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`14-04-w04-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-14 only when `hear.py` matches it to a book-14 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and rebuild only the shots you mean to retake (`retake.py 14 <shots> --why "..."`). Rebuilding the whole batch makes the user's FaceLoom agent run every changed shot again.

## Shots (run order)

Pass 1 (1-7) is one shot per window, enough to cut the whole scene once. Pass 2 (8-15) is coverage to cut between, so the edit can show whoever is talking and cut in the pauses. Windows follow script v2 (`SCRIPT.md`). Every camera says "no cuts", and every beat list ends with a silent second. There are no inserts.

**Geography.** Felix sits at the table, screen right, looking left, for the whole scene. His singles have the night window behind him.
- w01 to w03: June stands at the stove, screen left. The stove and the teal kettle are behind her chair, where `kitchen-tonight` puts them. She fills the kettle and lights the flame, half turned away, glancing back at him.
- w03: on "So, tea." she walks to her chair and sits. From w04 both are seated, and June's singles have the stove and the kettle soft behind her.

**References.**
- Shots with June standing (w01-a, w02-b, w03-a) leave out `kitchen-tonight`, which has both of them seated. book-05 found it pulls a standing character into a chair. They carry `june-face` and `june-full` (and `felix` in the wide and the two-shot).
- Every seated shot uses `kitchen-tonight`.
- No shot uses `kitchen` (the Prologue's doorway frame).

**Props that hold in every shot** (the `props` field):
- the offer letter;
- two mugs;
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge;
- Felix's tall clear glass of plain water: the ice cube has melted, no ice left (the master's `@set icecube 0`);
- the teal kettle: in June's hands at the start of w01, then on the stove over a small blue flame. **It starts to hiss in w07** (the beats say when). In book-15 it shrieks.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (June puts the kettle on) Fine. Say we only get one try at a safe AI. | w01-a wide | w01-b Felix |
| w02 | Then we go slow. We watch every gauge, and the second it gets weird, we stop. | w02-a Felix | w02-b June at the stove, unconvinced |
| w03 | Tea? / It's five in the morning. / So, tea. (she sits) | w03-a two-shot | w03-b Felix |
| w04 | There was a nuclear power plant where everybody wanted to be careful. Everybody. Even the people standing right next to it. | w04-a June | w04-b Felix, he knows which one |
| w05 | Chernobyl? That was bad operators. They broke the rules! / Partly. They were under pressure. | w05-a two-shot | w05-b Felix |
| w06 | And when it went wrong, it went faster than anyone could stop it. And it couldn't even think. | w06-a June close-up | w06-b Felix, his face falls |
| w07 | And an AI can. / (the kettle hisses) April. Nineteen eighty-six. | w07-a two-shot, the kettle behind June | w07-b Felix looks at the kettle, w07-c June close-up, steam over her shoulder |

The facts were checked against the book, ch. 10 (the NUCLEAR REACTORS section):
- **Everybody wanted it safe:** the leaders ordered that reactors not explode, the engineers feared for their careers, and the crew's own lives were on the line.
- **Broke the rules, partly:** the crew raised all but eight control rods against a guideline of at least fifteen. The test had already been aborted three times.
- **Faster than anyone could stop it:** the emergency rods took about eighteen seconds, on the assumption that events would stay slow, and the crew had never seen the reactor change that fast.
- **It couldn't think:** reactors don't redesign themselves or fool their operators. The date is 26 April 1986.

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 14 <shot> --why "..."` (or `card.py 14 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w07-a (1,986), w05-a (1,969) and w03-a (1,966). The shared props line is the easiest thing to shorten.
- **If June sits down too early (w01, w02-b):** check the shot has no `kitchen-tonight` ref. If it still happens, add "standing at the stove" to its first beat.
- **If "Chernobyl" comes out garbled:** use the cleanest take of w05 (w05-a or w05-b) for that word. If neither says it clearly, the fallback line is "The Soviet one? That was bad operators." (the song names Chernobyl in its second line).
- **If the kettle hisses too early** (before "And an AI can."), take Felix's line from w07-b and cut to the two-shot or June's close-up for the hiss.
- **Pauses:** cap the gap between lines at about 0.6 s in the edit, except the beat after "And an AI can." (the first hiss, Felix's look), which can run about 1.5 s.
- **The end:** cut from Felix's look at the stove (w07-b) to June's "April. Nineteen eighty-six." with the steam behind her (w07-c, or the w07-a two-shot), and hold the hiss into the song's Geiger clicks and spoken date.
- **The side question** (`? side warning`) is its own film and is not shot here. It opens after "So, tea." (w03), before June sits with the power plant.

## Render the test cut

Write `show/seedance/14/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/14/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/14/edit.json out/seedance/14/kettle-test.mp4` (1280x720, 24 fps), then `voices.py 14` on the render and listen to every flagged line.
