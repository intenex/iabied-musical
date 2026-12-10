# book-01 (the Prologue) in Seedance: edit map

Route A (the user's choice, 2026-12-05): the user presses Generate in Faceloom's Video Studio; everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here ever touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

## Where things live

| what | file |
|---|---|
| Look, characters, set, sound and avoid blocks; reference stills | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/01/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/01/takes.jsonl` (one JSON line per take) |
| The cut: which take, which frames, in order | `show/seedance/01/edit.json` (24 fps frame numbers) |
| The exact prompt of each take | `show/seedance/01/prompts/<prompt_sha>.txt` |
| Cards, raw takes, review sheets (not committed) | `out/seedance/01/cards/`, `out/seedance/01/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 01           # every shot, in run order: ~/Downloads/seedance/batch/NN-<shot>/ (refs + prompt.txt) and out/seedance/01/batch.html
python3 tools/seedance/card.py 01 w01-a      # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 01           # waits for the user's next download in ~/Downloads, copies it to out/seedance/01/incoming/
python3 tools/seedance/watch.py 01 --all     # or a whole batch: waits until downloads stop for 5 minutes, brings them all in
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 01 <clips...>   # Whisper: which window each clip is, word times (<clip>.hear.json)
python3 tools/seedance/intake.py 01         # the hourly check: every new clip in ~/Downloads/seedance/videos (by content), heard, filed with its own prompt, QA'd
python3 tools/seedance/retake.py 01 w11-a w01-b --why "..."   # a retake set with today's prompts: ~/Downloads/seedance/retakes/book-01/rt-NN-<shot>/ + out/seedance/01/retakes.html
python3 tools/seedance/qa.py <clip>          # sheet.png (1 fps), beats.png (each beat start), audio.wav, probe.json
python3 tools/seedance/take.py 01 <clip> w03-a   # files it as out/seedance/01/takes/w03-a-tNN.mp4 + a takes.jsonl line
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 01 out/seedance/01/prologue-test.mp4   # before a cut goes out: flags any line whose voice isn't that character's
```

**One voice per character.** Seedance makes up the voices anew in every clip, so a line cut in from another take can come out in someone else's voice (the user heard it on Felix's "...In a sense." in book-04, 2026-12-09). Run `voices.py` on every render before sending it, listen to each flagged line, and fix a real change by taking that line's sound from a take where the voice matches (`audio_file`, `audio_in_frame`, lined up with the mouth).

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

## Render the test cut

The cut is `show/seedance/01/edit.json`, an ordered JSON array. Each row names a take (from the repo root) and a half-open frame range on a 24 fps timeline, the rate Seedance delivers; `what` says what plays there.
For example, `{"file":"out/seedance/01/takes/w01-a-t01.mp4","in_frame":36,"out_frame":86}` uses frames 36 through 85 (1.5 s to 3.58 s).
To find a cut point, read the take's word times in `out/seedance/01/incoming/<clip>.hear.json` and cut in a pause. Whisper puts the first word of a clip at 0.0 s, so use `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -` for where speech really starts.
A cutaway can carry another take's sound: add `"audio_file"` and `"audio_in_frame"` to the row, so a sentence keeps one voice while the picture shows the listener (w06: Felix's face under June's "everyone dies").
Some takes contain the model's own camera cuts (w01-a-t02 at 6.75 s, w01-d at 6.25 s, w05-a at 5.04 s and 6.88 s); `ffmpeg -i <take> -vf scdet=threshold=12 -f null -` lists them.
Cut the insert and alternate angles into their dialogue windows so lines play once.
Use the tail of the ice-cube shot to set the cut into Easy Call.

Run `python3 tools/seedance/stitch.py show/seedance/01/edit.json out/seedance/01/prologue-test.mp4` (1280x720, 24 fps; each take is scaled to cover the frame and centre-cropped; `--fps` and `--size` change that).
The default uses each take’s audio. For a voice-led edit, add `--master-audio path/to/aligned-dialogue.wav`
once the track matches the script and the selected frame ranges. The renderer checks the final frame
count and audio duration before replacing the output. Review the rendered joins and song downbeat by ear and eye.

## Test cut 1 (2026-12-06)

20 takes, all Seedance 2 at 720p (1256x720, 24 fps) except w01-a-t01 (864x496), made by the user's FaceLoom agent. The cut is 115.4 s, uses 19 of them (w01-a-t02 is unused) and plays every line of script v3 once, in order:
pen insert, wide, Felix, June (w01); Felix, then the two-shot where the box lands (w02); two-shot, June (w03); June, Felix, June (w04); then one take per window from w05 to w11; June, then the ice cube melting to an empty glass for the last line (w12).
Known problems: each take has its own voices, so June and Felix sound a little different from cut to cut; the sets behind the singles and the wides don't match; June walks in twice (w01 and w02-b, so only the box landing of w02-b is used); Felix's "Everyone." and June's echo run together (w07-a); there is a 3 s pause in w07-a before "This is how I take care of her".

## Props that must hold in every shot (2026-12-07)

The model left out the vest and the ice cube although the prompts named them (June's box held binders in w01-a, w01-b and w02-b; no glass before w10 had ice; w11-a, the ice-cube shot, had none). Every book-01 shot's `props` now says it in plain words: June's box always shows her folded charcoal fleece vest on top, one sleeve over the edge; Felix's tall clear glass always has one big ice cube floating in it (half-melted from w11 on). Retakes for the shots in the cut that break this: `python3 tools/seedance/retake.py 01 w11-a w01-b w01-a w02-b w05-a w07-a w08-a`, with the settings of the takes already in the cut (`retake_settings` in shots.json: Seedance 2, 720p).
Never write the retake set into ~/Downloads/seedance/batch: the user's FaceLoom agent reads that folder.

**The room reference (2026-12-07).** `kitchen.jpg` is this scene's first frame (June in the doorway with her box). Other scenes' takes using it as the room reference cut or dissolved back to that frame mid-shot: book-04 (w04-a at 2.2 s) and book-02 (w04-a at 8.54 s, w07-a at 2.71 s).
- Only the w01 shots keep it, because there the doorway is right.
- w02-a, w02-b, w03-a, w03-b and w04-a use `prologue-table`: June standing at the table, her hand on the vest on her box.
- Every shot from w04-b on uses `prologue-seated`: both seated, the box with the vest on the table.
- Both stills are frames of this scene's own takes, with the door shut.
- Test cut 2 has no fallback frame: scored against `kitchen.jpg`, only the opening wide (3.0–4.8 s) is close.
- The retake folders written on 2026-12-06 still carry `kitchen.jpg`. Rebuild them with the retake.py line above before they are generated.

## Test cut 2 (2026-12-07)

The seven pass-2 takes (w06-b to w12-c) are in: Felix's face for "everyone dies" (June's sound runs on from w06-a), a silent Felix beat in place of most of w07's 3 s pause, June's single for "Then give me till nine", the two-shot for "Then they go back to their desks" and for June's "No.", the whole ice-cube exchange on the w11-b insert (the only glass with a visible cube), and Felix's own "Nobody could tell you that" and no-answer before the cube melts. 29 cuts, 114.0 s; every line once, in order (checked with hear.py on the render).

## Test cut 3 (2026-12-09): the props retakes in

The seven retakes from the props retake set were downloaded on 2026-12-08 into `~/Downloads/seedance/videos/retakes-book-01/`. `intake.py` read only the top of `videos/` then, so they sat unfiled until 2026-12-09; it now reads `retakes-book-NN/` too. Filed as w11-a-t02, w01-b-t02, w01-a-t03, w02-b-t02, w05-a-t02, w07-a-t02, w08-a-t02.
- **In:** w02-b (the box lands with the charcoal vest on top, on "And there's a fleece vest."), w05-a (the vest over the box's edge), w07-a (the ice cube in his glass; "Everyone." and June's echo now apart), w08-a (the ice cube), w11-a (both faces past the glass with one big cube, in place of 9 s of the w11-b insert; a 0.6 s w11-b insert shortens the beat before "...Obviously.").
- **Out:** w01-a-t03 and w01-b-t02. The box still holds a plant and a binder, w01-a-t03 cuts itself at about 6 s, and w01-b-t02's door jumps at 8 s. The w01 shots stay on take 1.
- **Voices:** June's lines in w07-a-t02 measured like Felix's (own -0.12), so her "Everyone." and "Including the people who built it." take w07-a-t01's sound on t02's picture (same length; the second ends 0.19 s before her mouth stops). w02-b-t02's unscripted "Oh!" at 8.9 s is replaced with its own room tone.
- **The cut:** `edit.json`, 35 cuts, 113.2 s, every line once and in order (`hear.py`). Phone copy: `out/seedance/01/prologue-test-phone.mp4` (14.6 MB).
- **Still to listen to** (`voices.py 01`, both unchanged from test cut 2): June's "The contents. The desk stayed. It has a bright future." (26.1 s, w03-b) and "That's the thing about the future, Felix." (102.3 s, w12-b) measure nearer Felix.
