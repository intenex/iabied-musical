# book-07 (The Hopes) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 1:44 a.m., 23 minutes after book-06, back at the kitchen table with the window shut. Felix, quieter now, lists the reasons an AI smarter than us would keep us anyway: it needs us, it trades, it keeps pets, it leaves. June calls them comforting stories, and turns to the one thing any AI would want whatever else it wants: not to be switched off. It plays between No. 06 Correct Nest and No. 07 Hopes and Copes, and hands off on "Go on. All of them." to the song's announcer ("Ladies and gentlemen! … The hopes! And the copes!").

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/07/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/07-the-copes.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/07/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/07/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/07/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/07/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/07/batch.html`, `~/Downloads/seedance/book-07/07-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/07/incoming/`, `out/seedance/07/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 07            # every shot in run order: ~/Downloads/seedance/book-07/07-<order>-<shot>/ and out/seedance/07/batch.html
python3 tools/seedance/card.py 07 w04-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 07 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/07/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 07 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 07 <clip> w04-a     # files it as out/seedance/07/takes/w04-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/07/takes/w04-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/retake.py 07 w03-a --why "..."   # a retake set with today's prompts, in ~/Downloads/seedance/retakes/book-07/
python3 tools/seedance/stitch.py show/seedance/07/edit.json out/seedance/07/hopes-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 07 out/seedance/07/hopes-test.mp4   # before a cut goes out: flags a line in the wrong voice
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`07-04-w04-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-07 only when `hear.py` matches it to a book-07 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and make a retake set with `retake.py`. Rebuilding `~/Downloads/seedance/book-07/` makes the user's FaceLoom agent run every changed shot again, so don't rebuild the batch for a retake.

## Shots (run order)

Pass 1 (1-7) is one shot per window, each showing whoever speaks, enough to cut the whole scene once. Pass 2 (8-16) is coverage to cut between: each speaker's single for every exchange, the listener's face under the other's lines, and a last two-shot for the hold into the song. Windows follow script v2 (`SCRIPT.md`). Every camera is locked-off and says "no cuts", and every beat list ends with a silent second.

**Geography.** Both sit at the table for the whole scene, the window shut (they stood at the open window in book-06): June screen left, looking right; Felix screen right, looking left, as in every scene.
- June's singles have the shut terracotta door and coats behind her (book-05's seated framing). "Shut" is in every one, because in book-06 a door behind June opened by itself onto the night.
- Felix's singles have the night window behind him.
- The two-shots are side-on across the table; the over-the-shoulders look across it.

**References.** Every shot uses `kitchen-tonight` (both seated, nobody at the door), never `kitchen` (the Prologue's doorway frame, which pulled earlier takes back to June in the doorway). June's shots add `june-face` and `june-full`, Felix's add `felix`; two-shots and over-the-shoulders carry all four.

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- The offer letter and June's mug on the table.
- Felix's tall glass with one small half-melted ice cube still floating in it. The master sets it at 0.38 of its first size, smaller than in book-05 and book-06; it goes on shrinking scene by scene.
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge.

The text is the `props` field of each shot, the same in all 16. No inserts: the user saw the ice-cube insert at the end of book-02 as a mistake (2026-12-09), so this scene stays on faces.

**Acting notes in the beats** (the user's review of 2026-12-09):
- No laughs. "I'd be a great pet." says "no laugh"; "Making excellent points." is "a small grin".
- Answers come "at once", so no gap between lines reads as a glitch.
- Felix counts the hopes on his fingers (one, two, three, four), so the list visibly grows and June's "You know what you're doing?" reads.
- The listener reacts in every single: June raises an eyebrow and lowers her mug under the list; Felix's grin fades at "Coping"; his relief fades at "if we switch it off"; he swallows at "At first."

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | Say we build an AI smarter than all of us. And it doesn't love us. | w01-a two-shot | w01-b Felix |
| w02 | It still needs us to run the power plants / trades with us / keeps us as pets | w02-a Felix, counting on his fingers | w02-b June listening |
| w03 | I'd be a great pet / Space is huge / You know what you're doing? | w03-a over June's shoulder onto Felix | w03-b June |
| w04 | Making excellent points / Coping. Comforting stories / a reason it would have to let us live | w04-a June | w04-b Felix, the grin fades |
| w05 | It doesn't have to hate us / It doesn't. But whatever it wants, it can't get it if we switch it off | w05-a two-shot | w05-b June close-up, w05-c Felix |
| w06 | Nobody has to teach it that / So it'd stop us switching it off / Politely. At first. | w06-a over Felix's shoulder onto June | w06-b Felix |
| w07 | I've got more / Go on. All of them. | w07-a June close-up | w07-b Felix, w07-c two-shot |

The facts were checked against the book, ch. 5:
- **The hopes:** "It won't need us" (humans running the power plants and making the chips), trade (the law of comparative advantage), pets (dogs, not wolves), and "They won't leave us alone" (Earth is 0.2 percent of the solar system's mass outside the Sun). The authors have heard "more than a hundred different hopes and copes".
- **The off-switch:** "So long as we can switch the AI off, we might do just that." The AI needn't share "our evolved fear of death"; a switched-off AI just can't get what it wants.
- **No hate needed:** "You wouldn't need to hate humanity to use their atoms for something else."

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 07 <shot> --why "..."`. Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The shared props line is the easiest thing to shorten. The longest prompts now are w03-a (1,960), w01-a (1,953) and w07-c (1,952).
- **If Felix laughs out loud on "I'd be a great pet.":** cut the laugh out (the line ends before it), or take the line from w02-b's sound (June's single has his line off-screen).
- **If the model leaves a long gap between two lines:** cut it under a listener's single from pass 2 (book-06 found unscripted pauses of 1-2 s), keeping the speaker's sound with `audio_file`.
- **If the door behind June opens by itself:** cut away from that second; the camera text already says "shut".
- **The end:** cut from Felix's "I've got more." (w07-b) to June's "Go on. All of them." (w07-a), then hold the two-shot (w07-c, Felix taking a breath) silent into the song's orchestral flourish. No insert.
- **The side question** (`? side a-little-care`) is its own film and is not shot here. In the master it sits after "At first.", between w06 and w07.

## Render the test cut

Write `show/seedance/07/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/07/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/07/edit.json out/seedance/07/hopes-test.mp4` (1280x720, 24 fps), then `voices.py` on the render.
