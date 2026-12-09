# book-18 (The Plan) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 6:09 a.m., the same kitchen, still grey before sunrise, the first birds outside. Felix, at the window, says it can't be done; June lays out the plan (every country, count the chips, stop publishing new recipes) and admits it's heavy-handed. It plays between No. 17 Ladder in the Dark and No. 18 Shut It Down.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/18/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/18-the-plan.md` |
| Look, characters, set, light, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json` (set and set_style `kitchen-grey`), `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/18/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/18/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/18/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/18/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/18/batch.html`, `~/Downloads/seedance/book-18/18-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/18/incoming/`, `out/seedance/18/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 18            # every shot in run order: ~/Downloads/seedance/book-18/18-<order>-<shot>/ and out/seedance/18/batch.html
python3 tools/seedance/card.py 18 w05-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 18 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/18/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 18 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 18 <clip> w03-a     # files it as out/seedance/18/takes/w03-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/18/takes/w03-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/retake.py 18 w05-a --why "..."   # a retake set with today's prompts (never rebuild the whole batch for one shot)
python3 tools/seedance/stitch.py show/seedance/18/edit.json out/seedance/18/plan-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 18 out/seedance/18/plan-test.mp4   # before the cut goes out: one voice per character
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`18-05-w05-a.mp4`), so the shot is in the name. File a clip as book-18 only when `hear.py` matches it to a book-18 shot (book-17 shares the room and the light). Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why. Change one thing in `shots.json` (or `bible.json` if it applies to every scene), and make a retake set for that shot. **Don't rebuild the whole batch once the user's FaceLoom agent has started on it:** it reads `~/Downloads/seedance/book-18/`, and a rebuild makes it run every changed shot again.

## Shots (run order)

Pass 1 (1-9) is one shot per window, enough to cut the whole scene once. Pass 2 (10-18) is coverage, so the edit can show whoever is talking and cut in the pauses. Windows follow script v2 (`SCRIPT.md`). Every camera ends "Locked-off. One continuous shot, no cuts.", and every beat list ends with a silent second.

**Geography.** June sits at the table, screen left, looking right and a little up. Felix stands at the big window, screen right (behind his chair, where the window has been in every seated scene), looking out with his back half to her.
- For his retorts ("That's impossible.", "You can hide a lab.", the recipe line) he glances back over his shoulder or turns halfway.
- At w08 ("And what am I supposed to do?") he turns from the window to face her, and stays turned for w09.
- June's singles have the terracotta door and coats behind her; Felix's singles have the pale grey sky.

**Light (the bible's `kitchen-grey`)**, as in book-17: soft, cool grey-blue light before sunrise, the pendant lamp a small warm glow. The first two beats of w01 add the birds outside. No book-18 prompt says "night" (checked on every built prompt).

**References.** No kitchen still: `kitchen-tonight` is a night frame with both seated, so it would pull the light back to night and Felix into his chair (book-05 found that a seated still pulls a standing Felix down). Two-shots carry `june-face`, `june-full` and `felix`; June's singles `june-face` and `june-full`; Felix's singles `felix`. Never `kitchen`.

**Props that hold in every shot** (the `props` field): the offer letter, two mugs of tea, Felix's tall clear glass with only water left in it (the Prologue's ice cube melted in book-13, so no prompt asks for ice), and June's box with her folded charcoal fleece vest on top, one sleeve over the edge. The vest matters here: it is the "fleece vest" of Felix's last joke.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | So what's the plan? You can't stop technology / every country on Earth to agree | w01-a wide two-shot, Felix at the window, birds | w01-b Felix at the window |
| w02 | Not technology. Just the race to build smarter and smarter AI. And yes. Every country | w02-a June | w02-b Felix, listening, jaw tight |
| w03 | That's impossible / We've done it before. Every country on Earth signed the treaty that fixed the ozone hole | w03-a two-shot | w03-b June |
| w04 | And almost every country signed the one that stopped nuclear weapons spreading. Not perfect. Good enough / You can hide a lab | w04-a June | w04-b Felix, the retort over his shoulder |
| w05 | You can't hide a stadium full of computer chips / hundreds of thousands, from a handful of factories | w05-a June close-up | |
| w06 | So you count the chips. Everybody watches everybody's / a cheaper recipe... a basement | w06-a two-shot | w06-b Felix, turning to her |
| w07 | So you stop publishing new recipes / count the chips while it's still a stadium | w07-a June | w07-b Felix, it sinks in |
| w08 | It's heavy-handed. I know. I like it better than extinction / And what am I supposed to do? | w08-a two-shot, he turns from the window | w08-b Felix turns |
| w09 | I'm one guy with a fleece vest / So is everybody in a stadium | w09-a two-shot | w09-b June close-up, w09-c Felix |

The facts were checked against the book (ch. 12, 13 and 14); `SCRIPT.md` gives the source of each line and marks the two facts that come from outside the book (the ozone treaty's universal ratification, and the handful of chip factories).

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 18 <shot> --why "..."` (or `card.py 18 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w01-a (1,911), w03-a (1,910) and w06-a (1,895).
- **If Felix sits down or stands at the table instead of the window:** add "standing at the window" to the shot's first beat; if it still happens, use a Felix single from pass 2 for that window.
- **If a take comes out with night light** (amber lamp, black window): check that the shot's `set` is `kitchen-grey` and that it has no `kitchen-tonight` ref. A frame of a good book-17 or book-18 grey take can become a `kitchen-grey` reference still for retakes.
- **If an ice cube appears in Felix's glass:** the prompts only say "only water left in it". Cut around it, or retake.
- **Long pauses read as a glitch** (the user's review, 2026-12-09): keep the gap between lines to about 0.6 s in the cut unless the script asks for a beat.
- **Show whoever is talking.** June talks most of w02 to w08, so cut to Felix's pass-2 reactions only in pauses, or under her line with her sound (`audio_file`, `audio_in_frame`) when he visibly reacts (w02-b's jaw, w07-b's hand to his neck).
- **The end:** June's "So is everybody in a stadium." on her close-up (w09-b), then Felix taking it in (w09-c's last seconds: a small smile, a look back out at the sky), into the song's crowd chant.
- **The side question** (`? side enforce`) is its own film and is not shot here. It opens after "I like it better than extinction." (inside w08: cut there, between June's line and Felix's turn).

## Render the test cut

Write `show/seedance/18/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/18/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/18/edit.json out/seedance/18/plan-test.mp4` (1280x720, 24 fps), then `voices.py` on the result before it goes out.
