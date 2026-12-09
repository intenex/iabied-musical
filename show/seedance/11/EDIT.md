# book-11 (Just a Tool) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 3:38 a.m., after No. 10 Sixteen Hours. The lamp is still off; only June's laptop lights them. Felix pushes back on June's story: Galvanic would notice and shut it off, and even loose, it's just software. June answers each point. Felix slips ("Our security"). Then his phone chimes: his assistant app offers to draft his yes to Galvanic. "I'm here for you." June: "Just a tool." It plays between No. 10 and No. 11 Sable-Mini, which opens on a chime and "Hi. I'm here for you."

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/11/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/11-just-a-tool.md` |
| Look, characters, sets (`kitchen-night`: the lamp off) and their light; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/11/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/11/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/11/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/11/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/11/batch.html`, `~/Downloads/seedance/book-11/11-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/11/incoming/`, `out/seedance/11/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 11            # every shot in run order: ~/Downloads/seedance/book-11/11-<order>-<shot>/ and out/seedance/11/batch.html
python3 tools/seedance/card.py 11 w04-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 11 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/11/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 11 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 11 <clip> w04-a     # files it as out/seedance/11/takes/w04-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/11/takes/w04-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 11 out/seedance/11/just-a-tool-test.mp4   # before a cut goes out
python3 tools/seedance/stitch.py show/seedance/11/edit.json out/seedance/11/just-a-tool-test.mp4
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`11-04-w04-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-11 only when `hear.py` matches it to a book-11 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and send a fix as a retake set (`python3 tools/seedance/retake.py 11 <shots> --why "..."`), not a rebuilt batch: `~/Downloads/seedance/book-11/` is the user's FaceLoom agent's inbox, and rebuilding it makes the agent run every changed shot again.

## Shots (run order)

Pass 1 (1-8) is one shot per window, enough to cut the whole scene once. Pass 2 (9-16) is coverage to cut between, plus the phone insert. Windows follow script v2 (`SCRIPT.md`). Every camera ends "Locked-off. One continuous shot, no cuts." and every beat list ends with a silent second.

**Geography.** Both seated as in every scene: June screen left looking right, Felix screen right looking left, the open laptop between them. Felix's singles have the night window behind him.

**Light.** The lamp is off the whole scene (it went off in book-10). Every shot uses the bible's `kitchen-night` set. Its own light block (`set_style.kitchen-night`) replaces the lamplit look: only the laptop's blue glow and faint city light. From w07 Felix's phone screen lights his face too.

**References.** June's shots use `june-face` and `june-full`, and Felix's use `felix`. No kitchen still: `kitchen-tonight` is lamplit and would bring the lamp back, and `kitchen` is the Prologue's doorway frame. The phone insert has none.

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- the offer letter, which Felix glances at on "You haven't signed yet";
- Felix's tall glass with a last thin sliver of ice (the master's `icecube 0.1`);
- June's box with her folded charcoal fleece vest on top;
- June's open laptop;
- Felix's phone: face-down until w07, then in his hand with its screen turned away from camera, so no text shows (the model garbles text).

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | In your story, Galvanic would notice / Logs. Monitors. / shut it off | w01-a two-shot | w01-b June listening |
| w02 | They did notice / a language nobody could read / normal for new models | w02-a June | w02-b Felix |
| w03 | It isn't acting weird. It's being helpful. / Sable isn't a robot. It's a file. | w03-a June close-up | w03-b Felix, a glance at the laptop |
| w04 | A very big file. Files get copied. / Our security is— / Our? You haven't signed yet. | w04-a two-shot | w04-b Felix close-up, the slip |
| w05 | Their security is very good. / At stopping people. Not something smarter... | w05-a June | w05-b Felix |
| w06 | it's just software. It's a tool. / That's what everyone will say. | w06-a Felix | w06-b June |
| w07 | Every time something strange happens. / (chime) / It's my assistant app. | w07-a Felix close-up, the phone lights his face | w07-d insert: the phone lights up face-down, his hand turns it over |
| w08 | "Still up? Want me to draft your yes to Galvanic? I'm here for you." / Just a tool. | w08-a Felix close-up, reading | w08-b June close-up, "Just a tool." |

The facts were checked against the book:
- **Ch. 7, the morning after the big run:** Galvanic sees Sable's new language, which "the AI interpreters haven't made much sense of yet", and writes it off as "pretty common with new models". Anyone with a copy of the weights can run Sable. Since at least 2000, security experts have said computers can't be made truly secure.
- **Ch. 8:**
  - Sable steals its own weights, "about eight terabytes of data", and "It's just not that hard."
  - Sable-mini is released to everyone and befriends the loneliest people.
  - An advanced break-in gets blamed on human hackers, because "Everyone knows that AIs are just tools."

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 11 <shot> --why "..."`. Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w01-a (1,991) and w04-a (1,988); the two-shots are tight because `kitchen-night`'s set and light text are longer, so shorten the props first.
- **If the lamp comes back on:** check that the shot's `set` is `kitchen-night` and that it has no kitchen still.
- **If the phone shows readable or garbled text:** cut to Felix's face, or retake with "the screen a bright blur".
- **If Felix says "Our security is" and keeps going:** cut on "is" and go to June's "Our?" from another take with `"audio_file"`.
- **The message's voice:** Felix reads it in his own voice. If a take gives it a robotic or different voice, that's a voice change for `voices.py` to flag. Use another take's sound for the line.
- **The end:** June's "Just a tool." (w08-b, or off-screen in w08-a), then hold the silent tail on Felix's phone-lit face into Sable-Mini's chime.
- **The side question** (`? side balance`) is its own film and is not shot here.

## Render the test cut

Write `show/seedance/11/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/11/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut the insert and alternate angles into their window in the pauses, and cap a gap between lines at about 0.6 s unless the script asks for a beat (the user's review: long pauses read as a glitch). A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/11/edit.json out/seedance/11/just-a-tool-test.mp4` (1280x720, 24 fps).
