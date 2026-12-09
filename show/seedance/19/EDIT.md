# book-19 (Morning) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 6:38 a.m., the same kitchen, the night's first warm light. Felix remembers the interviewers who were quietly worried too, admits he doesn't know it's safe, turns the letter face-down, and decides to ask the room at nine who else is worried. Ada comes to the doorway, dressed for school. It plays between No. 18 Shut It Down and No. 19 Where There's Life, the finale.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/19/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/19-morning.md` |
| Look, characters, set, light, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json` (set and set_style `kitchen-dawn`), `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/19/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/19/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/19/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/19/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/19/batch.html`, `~/Downloads/seedance/book-19/19-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/19/incoming/`, `out/seedance/19/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 19            # every shot in run order: ~/Downloads/seedance/book-19/19-<order>-<shot>/ and out/seedance/19/batch.html
python3 tools/seedance/card.py 19 w06-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 19 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/19/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 19 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 19 <clip> w06-a     # files it as out/seedance/19/takes/w06-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/19/takes/w06-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/retake.py 19 w06-a --why "..."   # a retake set with today's prompts (never rebuild the whole batch for one shot)
python3 tools/seedance/stitch.py show/seedance/19/edit.json out/seedance/19/morning-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 19 out/seedance/19/morning-test.mp4   # before the cut goes out: one voice per character
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`19-06-w06-a.mp4`), so the shot is in the name. File a clip as book-19 only when `hear.py` matches it to a book-19 shot (w11-b, Ada's entrance, has one line, so check it by eye). Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why. Change one thing in `shots.json` (or `bible.json` if it applies to every scene), and make a retake set for that shot. **Don't rebuild the whole batch once the user's FaceLoom agent has started on it:** it reads `~/Downloads/seedance/book-19/`, and a rebuild makes it run every changed shot again.

## Shots (run order)

Pass 1 (1-11) is one shot per window, enough to cut the whole scene once. Pass 2 (12-21) is coverage, so the edit can show whoever is talking and cut in the pauses, plus Ada's entrance up close. Windows follow script v2 (`SCRIPT.md`). Every camera ends "Locked-off. One continuous shot, no cuts.", and every beat list ends with a silent second.

**Geography.** Both seated at the table the whole scene: June screen left looking right, Felix screen right looking left. The big window behind Felix is full of sunrise, so he is rim-lit and June's face takes the warm light. June's singles have the terracotta door and coats behind her. Ada appears at the hall doorway at the back of the room, between them (w11-a's wide shows the doorway; w11-b is the doorway alone).

**Light (the bible's `kitchen-dawn`).** The set text has the pendant lamp off and the sun coming up over the city; the set's own `style` is low, warm golden sunrise light across the table and faces, long soft shadows, a pale peach sky. This is the first warm light of the night after book-17 and book-18's grey (`kitchen-grey`). No book-19 prompt says "night" (checked on every built prompt).

**References.** No kitchen still: `kitchen-tonight` is a night frame (amber lamp, black window) and would pull the sunrise back to night. Two-shots carry `june-face`, `june-full` and `felix`; June's singles `june-face` and `june-full`; Felix's singles `felix`; Ada's doorway shot (w11-b) has none. Never `kitchen`.

**Ada.** Nine, Felix's daughter, silent (`show/cast.json`). The bible has no Ada, so her look is written into the beats of w11-a and w11-b: warm brown skin (the family's), dark curly hair in two puffs, dressed for school, a small backpack. If she becomes a recurring Seedance character, she belongs in the bible's `characters` (a shared change, for the session that owns the bible).

**Props that hold in every shot** (the `props` field):
- the offer letter: in Felix's hands for w01 to w06; he lays it face-down in w06 (`@set letter facedown`); face-down in front of him from w07 on;
- two mugs of tea;
- Felix's tall clear glass, with only water left in it: the Prologue's ice cube melted in book-13, so no prompt asks for ice;
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | When Galvanic interviewed me for this job, three people asked what I thought about AI safety. Quietly | w01-a wide, the first sunlight on the table | |
| w02 | Like they were hoping I'd say something / What did you say? / I said it would be fine | w02-a Felix | w02-b June |
| w03 | They looked so relieved. And so disappointed / They were worried too. Everybody thinks they're the only one | w03-a two-shot | w03-b June close-up |
| w04 | I don't know if you're right about all of it / Neither do I. Not all of it | w04-a over June's shoulder onto Felix | w04-b June |
| w05 | But you don't put everyone on Earth on a rocket because it might be fine | w05-a June close-up | w05-b Felix, looking down at the letter |
| w06 | You wait until you know it's safe. Do you know that? / No. (the letter goes face-down) | w06-a two-shot | w06-b Felix, his hands and the letter |
| w07 | I was supposed to sign this at nine. I'll still go. Not to sign | w07-a Felix, his hand on the letter | |
| w08 | I'm going to stand up in that room and say, "Hands up if you're worried too." | w08-a Felix close-up | w08-b June, worry and pride |
| w09 | And if nobody raises a hand? / Then I'll go first | w09-a two-shot | w09-b Felix close-up |
| w10 | Three years trying to make AI safe. Turns out I needed one kitchen table / Don't get cocky | w10-a two-shot | w10-b June close-up |
| w11 | (Ada in the doorway) Yeah, bug. It's morning | w11-a wide with the doorway | w11-b Ada in the doorway, w11-c Felix close-up |

The facts were checked against the book (ch. 14: the rocket standard, and the officials who each think they're alone); `SCRIPT.md` gives the source of each change.

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 19 <shot> --why "..."` (or `card.py 19 <shot>`). Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The longest now are w11-a (1,984), w01-a (1,944) and w10-a (1,908); Ada's description in w11-a is the first thing to shorten.
- **If a take comes out with night light** (amber lamp, black window) or grey light: check that the shot's `set` is `kitchen-dawn` and that it has no `kitchen-tonight` ref. A frame of a good sunrise take can become a `kitchen-dawn` reference still for retakes.
- **If Ada doesn't appear, or a stranger does:** the bible's avoid block says "extra people", and Ada is the one extra person here. Retake w11 with "Ada, the only other person in the room" in her first beat, or cut her entrance from w11-b.
- **If the letter is face-up after w06** or comes back into Felix's hands: cut on w06-b's hands, and use pass-2 singles that keep it out of frame.
- **If an ice cube appears in Felix's glass:** the prompts only say "only water left in it". Cut around it, or retake.
- **Long pauses read as a glitch** (the user's review, 2026-12-09). Keep the gap between lines to about 0.6 s. Felix's look at the letter before "No." is the one scripted beat: about 1 s.
- **Show whoever is talking.** Each window has the speaker's single or a two-shot. Cut to the listener only where they visibly react (w05-b's look at the letter, w08-b's worry and pride), with the speaker's sound (`audio_file`, `audio_in_frame`).
- **The end:** Ada's entrance (w11-b, or w11-a's wide), Felix's "Yeah, bug. It's morning." on his close-up (w11-c), then hold the silent tail in the sunlight into the finale's solo piano. Don't end dark.

## Render the test cut

Write `show/seedance/19/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/19/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/19/edit.json out/seedance/19/morning-test.mp4` (1280x720, 24 fps), then `voices.py` on the result before it goes out.
