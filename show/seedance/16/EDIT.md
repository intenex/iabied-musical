# book-16 (Alarmist) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 5:33 a.m., 19 minutes after book-15, the same kitchen, the night's one real fight. June pours the tea.
- Felix: if it were this dangerous, the labs would say so. June: they do (ten percent that it kills us all), nicely, and then they go back to work.
- Felix: it's marketing. June: then explain me; she quit her lab job over this.
- Felix: ten percent isn't that much. June: ten percent of everyone, and everyone includes Ada. Felix: "Don't use my daughter." June: "I'm not using her. I'm counting her."
- June admits nobody knows the real number, and asks whether he'd put Ada on a plane with those odds.
- "You're being alarmist" proves nothing either way.

It plays between No. 15 Lead into Gold and No. 16 I Don't Want to Be Alarmist, and hands off on "Nobody does." to the song's crooner ("Folks, I don't want to be alarmist, but...").

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/16/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/16-alarmist.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/16/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/16/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/16/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/16/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/16/batch.html`, `~/Downloads/seedance/book-16/16-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/16/incoming/`, `out/seedance/16/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 16            # every shot in run order: ~/Downloads/seedance/book-16/16-<order>-<shot>/ and out/seedance/16/batch.html
python3 tools/seedance/card.py 16 w04-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 16 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/16/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 16 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 16 <clip> w04-a     # files it as out/seedance/16/takes/w04-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/16/takes/w04-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/stitch.py show/seedance/16/edit.json out/seedance/16/alarmist-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 16 out/seedance/16/alarmist-test.mp4   # before the cut goes out
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`16-04-w04-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-16 only when `hear.py` matches it to a book-16 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and rebuild only the shots you mean to retake (`retake.py 16 <shots> --why "..."`). Rebuilding the whole batch makes the user's FaceLoom agent run every changed shot again.

## Shots (run order)

Pass 1 (1-8) is one shot per window, enough to cut the whole scene once. Pass 2 (9-19) is coverage to cut between, so the edit can show whoever is talking and cut in the pauses. This is the fight, so both characters have a close-up for each of their hard lines (w04 to w05, w08). Windows follow script v2 (`SCRIPT.md`). Every camera says "no cuts", and every beat list ends with a silent second. There are no inserts.

**Geography.** Felix sits at the table, screen right, looking left, his hands around a mug of tea, for the whole scene. His singles have the night window behind him.
- w01: June stands at the table on the left and pours the tea from the teal kettle (Felix carried it to the table in book-15).
- w02: she sits at the start, and stays seated, screen left. Her singles have the stove and the terracotta door behind her.

**References.**
- w01-a (June standing, pouring) leaves out `kitchen-tonight`, which has both of them seated; book-05 found it pulls a standing character into a chair.
- Every other shot uses `kitchen-tonight`.
- No shot uses `kitchen` (the Prologue's doorway frame).

**Props that hold in every shot** (the `props` field, the same text in all 19):
- two mugs of tea;
- the teal kettle on a folded tea towel on the table;
- the offer letter;
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge;
- Felix's tall clear glass of plain water, no ice left (the ice cube melted in book-13).

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (June pours the tea) The people running these AI labs aren't stupid. If it were really this dangerous, they'd say so. | w01-a two-shot, June pouring | w01-b Felix, the tea poured into his mug |
| w02 | They do. Ten percent that it kills us all. They just say it nicely. Then they go back to work. | w02-a June | w02-b Felix, hiding in his tea |
| w03 | Or it's marketing ... a great ad. / Some of it is. Then explain me. I quit my lab job over this. What am I selling? | w03-a two-shot | w03-b Felix, no answer; w03-c June |
| w04 | Ten percent's not nothing. But it's not that much. / Ten percent of everyone, Felix. Everyone includes Ada. | w04-a over Felix's shoulder onto June | w04-b June close-up |
| w05 | Don't. Don't use my daughter. / I'm not using her. I'm counting her. | w05-a two-shot | w05-b Felix close-up, w05-c June close-up |
| w06 | Maybe it's less. Maybe it's more. Nobody knows. Would you put her on a plane with those odds? | w06-a June close-up | w06-b Felix, shaken |
| w07 | You're being alarmist. / Maybe. But that word doesn't tell you if I'm right. The argument does. | w07-a two-shot | w07-b Felix |
| w08 | I'm just saying. I don't want to be alarmist. / Nobody does. | w08-a two-shot | w08-b Felix close-up, w08-c June close-up |

The facts were checked against the book:
- **"They do", and politely** (ch. 12): an expert's "only 10 percent", a Nobel winner's "at least 10 percent", executives' one in five, and a head of government's "I don't want to be alarmist". The book credits all of them with courage for speaking at all.
- **"Some of it is"** (ch. 12): some people may gain from others' fear, but that is no reason to refuse every argument from someone with an incentive.
- **"Nobody knows"** (ch. 12): nobody knows the point of no return, and the authors give no percentage for their own view.
- **The plane** (ch. 11): the show's version of the rocket dialogue, a mother told "10 to 20 percent".

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 16 <shot> --why "..."` (or `card.py 16 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w03-a (1,950), w04-a (1,930) and w05-a (1,924).
- **If June is already seated in w01-a:** it only costs the pour; cut to w01-b, where her hand and the kettle pour into Felix's mug.
- **The fight (w04 to w05) is the scene's centre:** cut on the speaker each time. June's close-up (w04-b) is for "Ten percent of everyone, Felix. Everyone includes Ada.", Felix's (w05-b) for "Don't use my daughter.", June's (w05-c) for "I'm counting her." Then hold the short silence on Felix's hand dropping (w05-a or w05-b), about 1 s, not more.
- **If a take cries or sobs on "I'm counting her.":** keep it only if it sounds natural. "Close to tears" means a catch in the voice, not crying.
- **Pauses:** cap the gap between lines at about 0.6 s in the edit, except that silence after "I'm counting her.".
- **The end:** cut from Felix's sheepish "I don't want to be alarmist." (w08-b) to June's "Nobody does." and her sip of tea (w08-c), and cut on it into the song's record crackle and the crooner's "Folks, I don't want to be alarmist, but...".
- **The side question** (`? side the-number`) is its own film and is not shot here. It opens between the plane question (w06) and "You're being alarmist." (w07).

## Render the test cut

Write `show/seedance/16/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/16/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/16/edit.json out/seedance/16/alarmist-test.mp4` (1280x720, 24 fps), then `voices.py 16` on the render and listen to every flagged line.
