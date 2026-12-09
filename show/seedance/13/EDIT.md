# book-13 (The Engineer) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 4:31 a.m., the same kitchen, the lamp off. It opens Act III. June turns the lamp back on, and Felix stands up to make the engineer's case: every technology was dangerous, and we tested and fixed it. June agrees, then turns it around. Every test happens *before* (while the AI is too weak to hurt us), and it only counts *after* (once it can stop you), so it has to work the first time. His ice cube has melted. It plays between No. 12 The World Doesn't End When You Die and No. 13 First Try, and hands off on "One try." / "One." to the song's count-in.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/13/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/13-first-try.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/13/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/13/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/13/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/13/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/13/batch.html`, `~/Downloads/seedance/book-13/13-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/13/incoming/`, `out/seedance/13/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 13            # every shot in run order: ~/Downloads/seedance/book-13/13-<order>-<shot>/ and out/seedance/13/batch.html
python3 tools/seedance/card.py 13 w04-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 13 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/13/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 13 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 13 <clip> w04-a     # files it as out/seedance/13/takes/w04-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/13/takes/w04-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/stitch.py show/seedance/13/edit.json out/seedance/13/engineer-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 13 out/seedance/13/engineer-test.mp4   # before the cut goes out
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`13-04-w04-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-13 only when `hear.py` matches it to a book-13 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and rebuild only the shots you mean to retake (`retake.py 13 <shots> --why "..."`). Rebuilding the whole batch makes the user's FaceLoom agent run every changed shot again.

## Shots (run order)

Pass 1 (1-10) is one shot per window, enough to cut the whole scene once. Pass 2 (11-21) is coverage to cut between, so the edit can show whoever is talking and cut in the pauses. Windows follow script v2 (`SCRIPT.md`). Every camera says "no cuts", and every beat list ends with a silent second. There are no inserts (the user, 2026-12-09: no unexplained inserts).

**Geography.** June sits at the table, screen left, looking right, for the whole scene.
- w01: the kitchen is dark (only the city's blue glow) until June, seated, pulls the pendant lamp's cord. Then Felix stands.
- w01 to w07: Felix stands at his side of the table, screen right, leaning on it with both hands and looking down at her. The night window is behind him; the terracotta door and coats are behind June and in the two-shots.
- w07: he sinks back into his chair on "So it has to...". From w08 both are seated (book-04's framings).

**References.**
- Shots with Felix standing (w01 to w07) leave out `kitchen-tonight`. That still has both of them seated, and book-05 found it pulls a standing Felix into his chair. His standing singles carry only `felix`; the standing two-shots carry `june-face`, `june-full` and `felix`.
- June's singles and every seated shot (w08 to w10) use `kitchen-tonight`.
- No shot uses `kitchen` (the Prologue's doorway frame).

**Props that hold in every shot** (the `props` field, the same text in all 21):
- the offer letter on the table;
- June's mug;
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge;
- Felix's tall clear glass of plain water. **The ice cube has melted:** no ice is left (the master's `@set icecube 0`). w10 pays it off: he looks into the glass ("It melted."). If a take shows an ice cube in the glass before w10, the payoff breaks: note it in the verdict, and don't use that take's glass in the cut.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (the lamp comes on) No. I've listened to your scary stories all night. Now you listen to an engineer. / Okay. | w01-a wide: June pulls the lamp cord, Felix stands | w01-b Felix stands into the light |
| w02 | Every big technology was dangerous ... That's engineering. | w02-a Felix standing | w02-b June listening, nodding |
| w03 | You're right ... Thank you. / That's the problem. / How is that the problem? | w03-a two-shot | w03-b June |
| w04 | Every test you run on an AI, you run while it's too weak to hurt us. That's before. | w04-a June | w04-b Felix listening |
| w05 | You fix what you can see ... That's after. Whatever you missed, you missed. | w05-a June close-up | w05-b Felix, his hands press flat |
| w06 | We'll get warnings ... / Maybe. Honestly, I can't rule that out. | w06-a two-shot | w06-b Felix |
| w07 | ...the first one smart enough not to warn you. / So it has to... (he sits) | w07-a two-shot | w07-b June close-up |
| w08 | Work the first time. Hard things only work the first time ... | w08-a June close-up | w08-b Felix seated, listening |
| w09 | Nobody understands what's inside these AIs. Not even the people who build them. | w09-a over Felix's shoulder onto June | w09-b Felix: the letter, then the glass |
| w10 | It melted. / You knew it would. Easy call. / One try. / One. | w10-a two-shot over the glass | w10-b Felix close-up with the glass, w10-c June close-up |

The facts were checked against the book:
- **Before and after** (ch. 10's opening): tests can only happen before the gap, while the AI is too weak to resist changes to its goals, and they have to work after it, on the first try.
- **Warnings** (ch. 13): a grand warning sign is possible, but a superintelligence wouldn't give a fair warning. Ch. 12 adds that nobody knows when an AI starts faking its tests.
- **Nobody understands what's inside** (ch. 10 and ch. 2): AI is grown, not crafted.
- **Engineering does learn by crashing** (ch. 10): the hilltop jumpers before the Wright brothers. The song's verse 1 sings bridges and planes.

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 13 <shot> --why "..."` (or `card.py 13 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w10-a (1,993), w03-a (1,985) and w01-a (1,984). The shared props line is the easiest thing to shorten.
- **If Felix sits down while he should be standing (w01 to w07):** check the shot has no `kitchen-tonight` ref. If it still happens, add "standing" to its first beat.
- **If the lamp is on from the first frame of w01-a or w01-b:** cut in after the lamp moment (about 2 s), or open on June's pull of the cord in the other take.
- **Pauses:** cap the gap between lines at about 0.6 s in the edit, except the beat before "It melted." (Felix looking into the glass), which can run about 1.5 s.
- **The end:** cut from the w10 two-shot (or Felix's w10-b) to June's "One." (w10-c), and cut on her last breath into the count-in ("One! Two! One, two, three, four!"). Don't hold a silent tail: the count-in is the joke.
- **The side question** (`? side ai-checks-ai`) is its own film and is not shot here. It opens between June's "...not to warn you." and Felix's "So it has to..." (w07).

## Render the test cut

Write `show/seedance/13/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/13/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/13/edit.json out/seedance/13/engineer-test.mp4` (1280x720, 24 fps), then `voices.py 13` on the render and listen to every flagged line.
