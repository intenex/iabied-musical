# book-09 (The Game) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. See [docs/progress/seedance.md](../../../docs/progress/seedance.md).

The scene: 2:28 a.m., 22 minutes after book-08, the same kitchen. Felix, who stood through book-08, drops into his chair: "weapons we don't have a word for" could be said about anything, so give him something real, no magic. June makes it a game with one rule (only tricks humans or nature have already pulled off), won't let him argue "would", and turns her teaspoon into a game-show microphone. It plays between No. 08 Point a Stick and No. 09 Could a Superintelligence Do That?, and hands off on "Live! From the kitchen table!" / "Oh no." to the song's announcer ("Live from Studio Nine…"). June's loud host voice is what brings the downstairs neighbour's knock in book-09b.

## Where things live

| what | file |
|---|---|
| The script these shots speak (v2), and what changed from the master script and why | `show/seedance/09/SCRIPT.md` |
| The master script (unchanged until the user agrees v2) | `show/book/09-the-game.md` |
| Look, characters, set, sound and avoid blocks; reference stills (shared with every scene) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/09/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/09/takes.jsonl` (one JSON line per take, made by `take.py`) |
| The exact prompt of each take | `show/seedance/09/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/09/edit.json` (24 fps frame numbers; written once the takes are in) |
| Run sheet, per-shot folders (refs + prompt.txt) | `out/seedance/09/batch.html`, `~/Downloads/seedance/book-09/09-<order>-<shot>/` |
| Raw takes, review sheets (not committed) | `out/seedance/09/incoming/`, `out/seedance/09/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 09            # every shot in run order: ~/Downloads/seedance/book-09/09-<order>-<shot>/ and out/seedance/09/batch.html
python3 tools/seedance/card.py 09 w03-a       # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 09 --all      # waits until downloads stop for 5 minutes, brings them into out/seedance/09/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 09 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/take.py 09 <clip> w03-a     # files it as out/seedance/09/takes/w03-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/qa.py out/seedance/09/takes/w03-a-t01.mp4   # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/retake.py 09 w06-a --why "..."   # a retake set with today's prompts, in ~/Downloads/seedance/retakes/book-09/
python3 tools/seedance/stitch.py show/seedance/09/edit.json out/seedance/09/game-test.mp4
~/.venvs/iabied-align/bin/python tools/seedance/voices.py 09 out/seedance/09/game-test.mp4   # before a cut goes out: flags a line in the wrong voice
```

Clips saved into `~/Downloads/seedance/videos/` are named after their folder (`09-03-w03-a.mp4`), so the shot is in the name. Other scenes' clips land in the same folders in the same weeks, so file a clip as book-09 only when `hear.py` matches it to a book-09 shot. Then set each take's `verdict` in `takes.jsonl` (keep, keep part with the seconds used, or unused) with a one-line why, change one thing in `shots.json` (or `bible.json` if it applies to every scene), and make a retake set with `retake.py`. Rebuilding `~/Downloads/seedance/book-09/` makes the user's FaceLoom agent run every changed shot again, so don't rebuild the batch for a retake.

## Shots (run order)

Pass 1 (1-6) is one shot per window, each showing whoever speaks, enough to cut the whole scene once. Pass 2 (7-14) is coverage to cut between: each speaker's single in every exchange, and Felix's face under June's rules. Windows follow script v2 (`SCRIPT.md`). Every camera is locked-off and says "no cuts", and every beat list ends with a silent second.

**Geography.** Felix drops into his chair at the start of w01 (he stood through book-08, behind that chair). From then on both sit at the table: June screen left, looking right; Felix screen right, looking left, as in every scene. June's singles have the shut terracotta door and coats behind her ("shut" because in book-06 a door behind June opened by itself); Felix's have the night window. The two-shots are side-on across the table, w06-a a closer medium two-shot so the spoon reads; w04-a looks over Felix's shoulder at June.

**References.** Every shot uses `kitchen-tonight` (both seated, nobody at the door), never `kitchen` (the Prologue's doorway frame). Felix ends up seated in w01 too, so it fits there. June's shots add `june-face` and `june-full`, Felix's add `felix`; two-shots and the over-the-shoulder carry all four.

**Props that hold in every shot** (book-01 lost the vest and the ice cube when only some prompts named them):
- The offer letter on the table.
- June's mug with a teaspoon in it. The spoon becomes her microphone in w06, so it's in every prompt from the first, and it doesn't appear from nowhere.
- Felix's tall glass with one little rounded ice cube, mostly melted, still floating in it (the master sets it at 0.22, smaller than in book-08).
- June's box with her folded charcoal fleece vest on top, one sleeve over the edge.

The text is the `props` field of each shot, the same in all 14. No inserts (the user, 2026-12-09: no unexplained inserts).

**Acting notes in the beats** (the user's review of 2026-12-09):
- No laughs. Felix's "Oh no." is "a pained little smile, no laugh, a hand over his eyes". June's host is "a showy host smile", not a laugh.
- June's "Live! From the kitchen table!" is "suddenly loud". Keep the take with the loudest one: it brings the neighbour's knock in book-09b.
- Answers come "at once", and June "cuts in" on Felix's unfinished question, so no gap reads as a glitch.
- The listener reacts in every single: Felix's eyebrows go up at "Fine. A game.", he leans in at the rules, nods at "no magic", shuts his mouth with his finger still up at "Don't ask why.", and his eyes widen at the host voice.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (Felix sits) You said it'd beat us with weapons we don't even have a word for yet. | w01-a two-shot, Felix drops into his chair | w01-b Felix sits into the frame |
| w02 | You can say that about anything / Give me something real. No magic. / Fine. A game. | w02-a Felix | w02-b June |
| w03 | I name a trick / a superintelligence, smarter than all of us put together | w03-a June | w03-b Felix, intrigued |
| w04 | One rule: no magic / humans, or nature, have already pulled off | w04-a over Felix's shoulder onto June | w04-b Felix nods |
| w05 | And it's could, not would / why would it even want to... / Different question. Don't ask why. | w05-a two-shot | w05-b Felix, w05-c June |
| w06 | (the spoon) Live! From the kitchen table! / Oh no. | w06-a medium two-shot | w06-b June with the spoon, w06-c Felix |

The facts were checked against the book:
- **Superintelligence:** the introduction, AI "smarter than any living human, smarter than humanity collectively".
- **The rule:** ch. 6, the authors agree to "pretend that nobody in the big boats is allowed to have magic sticks" and to use only attacks that "human science does understand pretty well"; and "Some lower bounds on what a superintelligence could do are given by Nature" (a blade of grass and algae that copy themselves on sunlight, trees built mostly out of air). So the rule says "humans, or nature".
- **Could and would:** ch. 5 argues the motive, ch. 6 the means: "It doesn't matter what AIs want unless they're able to get it."
- **The quiz show:** ch. 6 stages its evidence as a quiz show called "Could a superintelligence do that?" ("Studio Nine" is the song's own joke).

## Recipes

- **Change a line:** the shot's quoted `beats` and its `lines`; every shot of that window carries them. The script is `SCRIPT.md`.
- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/retake.py 09 <shot> --why "..."`. Take numbers come from the ledger.
- **Keep every prompt at 1,996 characters or less** (`batch.py` prints each length and flags anything over 2,000). The shared props line is the easiest thing to shorten. The longest prompts now are w05-a (1,992), w06-a (1,987) and w01-a (1,902): shorten the props before adding anything to those two.
- **If June's two words overlap Felix's unfinished question in w05:** that's the intent (she cuts in); if they come out on top of each other, cut his "want to..." short and start her line on the next frame, or take her line from w05-c.
- **If the spoon comes out as a real microphone, or isn't there:** retake that shot with the spoon named again in the first beat; the props line already names it.
- **If Felix laughs out loud on "Oh no.":** cut on the end of the word, before the laugh, or use w06-c's take of it.
- **The end:** cut from June's "Live! From the kitchen table!" (w06-b, the spoon close) to Felix's "Oh no." (w06-c), then back to the medium two-shot (w06-a) with June still holding the spoon up, held silent into the song's announcer. No insert.
- **The side question** (`? side speed-limits`) is its own film and is not shot here. In the master it sits after "Don't ask why.", between w05 and w06.

## Render the test cut

Write `show/seedance/09/edit.json` as for book-01: an ordered JSON array of `{"file": "out/seedance/09/takes/<take>.mp4", "in_frame": N, "out_frame": M, "what": "..."}`, half-open ranges on a 24 fps timeline. Cut each line once; cut alternate angles into their window in the pauses. A cutaway can carry another take's sound with `"audio_file"` and `"audio_in_frame"`, so a sentence keeps one voice. Find speech with the take's `.hear.json` and `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`; find the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

Run `python3 tools/seedance/stitch.py show/seedance/09/edit.json out/seedance/09/game-test.mp4` (1280x720, 24 fps), then `voices.py` on the render.
