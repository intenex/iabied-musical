# book-04 (Going Hard) in Seedance: edit map

Same route and tools as book-01 ([show/seedance/01/EDIT.md](../01/EDIT.md)): the user presses Generate in Faceloom's Video Studio, and everything else is scripted here. Faceloom's acceptable-use policy forbids agents and browser automation, so no tool here touches Faceloom. Book-04's batch is in its own folder, `~/Downloads/seedance/book-04/`, not in `~/Downloads/seedance/batch/`.

## Where things live

| what | file |
|---|---|
| Look, characters, set, sound and avoid blocks; reference stills (shared with book-01) | `show/seedance/bible/bible.json`, `show/seedance/bible/*.jpg` |
| Every shot: lines, setup, refs, props, camera, beats by second | `show/seedance/04/shots.json` |
| Every take: settings, prompt hash, source file, verdict, the seconds used | `show/seedance/04/takes.jsonl` (made by `take.py`) |
| The exact prompt of each take | `show/seedance/04/prompts/<prompt_sha>.txt` |
| The cut: which take, which frames, in order | `show/seedance/04/edit.json` (24 fps frame numbers) |
| Run sheet, raw takes, review sheets (not committed) | `out/seedance/04/batch.html`, `out/seedance/04/takes/`, `<take>-qa/` |

## The loop

```bash
python3 tools/seedance/batch.py 04           # every shot in run order: ~/Downloads/seedance/book-04/04-<order>-<shot>/ (refs + prompt.txt) and out/seedance/04/batch.html
python3 tools/seedance/card.py 04 w05-a      # or one shot's card (refs + prompt.txt in ~/Downloads/seedance/next/, prompt on the clipboard)
python3 tools/seedance/watch.py 04 --all     # waits until downloads stop for 5 minutes, brings them into out/seedance/04/incoming/
~/.venvs/iabied-align/bin/python tools/seedance/hear.py 04 <clips...>   # Whisper: which window each clip is, word times
python3 tools/seedance/qa.py <take>          # sheet.png (1 fps), beats.png, audio.wav, probe.json
python3 tools/seedance/take.py 04 <clip> w03-a   # files it as out/seedance/04/takes/w03-a-tNN.mp4 + a takes.jsonl line
python3 tools/seedance/stitch.py show/seedance/04/edit.json out/seedance/04/going-hard-test.mp4
```

Which shot a clip is gets decided by its words (`hear.py`) and by looking at it (`qa.py`). Cut in pauses: Whisper puts a clip's first word at 0.0 s, so take real speech starts from `ffmpeg -i <take> -af silencedetect=noise=-38dB:d=0.3 -f null -`, and list the model's own camera cuts with `ffmpeg -i <take> -vf scdet=threshold=12 -f null -`.

## Script v2 (draft, 2026-12-06; for the user's review)

Built on `show/book/04-going-hard.md` (the voiced version, 51 s) and Chapter 3, "Learning to Want". It keeps everything that works: the thermostat that finds the landlord's password, "it's always password", the agents, the side question, and "Say that again. Louder." handing off to the song's Professor. Three changes:

1. **A cold open with no words.** The ice cube from the Prologue, smaller now, and Felix's sandwich landing beside it: 45 minutes have passed and nobody has gone to bed.
2. **Felix says the audience's objection out loud:** "It doesn't *feel* anything." The book is explicit that "want" here means outward behavior, steering to win, and says nothing either way about feelings ("between you and your dictionary"). In the voiced version that distinction was only implied by "from the outside".
3. **June's definition becomes her answer to that objection:** "Didn't say it feels. It steers toward something, and it gets past whatever's in the way." It's the same idea as the song's "wanting is just what succeeding looks like from the outside".

```
(12:37 a.m. Close on the glass: the ice cube is smaller now. A plate with a towering sandwich lands beside it.
 FELIX drops back into his chair. JUNE sits across from him with a mug.)
FELIX: [settling in, reasonable] Okay. So it's grown. [confident] But it doesn't *want* anything.
       [amused] A calculator doesn't want to calculate.
JUNE:  [dry, curious] Does your thermostat want the room at seventy?
FELIX: [an easy little shrug, natural] In a sense.
JUNE:  [deadpan] Make it smarter. The landlord turns the heat down... so it finds the landlord's password.
FELIX: [laughing under his breath] Is the password "password"?
JUNE:  It's always "password." [quieter] That's what wanting looks like from the outside.
FELIX: [chewing, dismissive] From the outside. It doesn't *feel* anything.
JUNE:  Didn't say it feels. It steers toward something, and it gets past whatever's in the way.
(FELIX lowers the sandwich.)
JUNE:  [quiet, uneasy] And the new ones aren't chatbots. They're agents.
       [low, steady] Give them a job, they do it on a computer, alone, for hours.
JUNE:  [pointed] And we reward them for getting it done.
   ? side real-case "Has that actually happened?"   (the side film, unchanged)
FELIX: [unconvinced, stubborn] It's still a machine that solves problems. Without wanting anything at all.
JUNE:  [a tired half-smile, gently] Felix. It won't stop until the problem's solved.
       [quiet, certain] That's what wanting *is*.
-> No. 04 Go Hard: the Professor, "Behold!..."
```

About 150 words, so about 60 s. If the user agrees, `show/book/04-going-hard.md` gets the two new lines and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).

## Shots (run order)

Pass 1 (1-9) is one shot per window plus the opening insert, enough to cut the whole scene once. Pass 2 (10-17) is coverage to cut between. June sits screen left looking right, Felix screen right looking left, as in book-01. Every camera says "no cuts" and every beat list ends with a silent second, because book-01's test cut found the model cutting inside clips and running lines into the clip's last frame.

| window | lines | pass 1 | pass 2 |
|---|---|---|---|
| w01 | (insert) / So it's grown / a calculator | w01-d insert: ice cube, the sandwich lands; w01-a two-shot, Felix sits | w01-b June |
| w02 | the thermostat / In a sense / Make it smarter | w02-a June | w02-b Felix |
| w03 | the landlord's password / Is the password "password"? | w03-a two-shot | w03-b Felix, the laugh |
| w04 | It's always "password" / from the outside / It doesn't feel anything | w04-a Felix | w04-b June |
| w05 | Didn't say it feels / it steers toward something | w05-a June close-up | w05-b Felix, lowers the sandwich |
| w06 | agents / alone, for hours | w06-a over Felix's shoulder onto June | w06-b Felix close-up |
| w07 | we reward them / a machine that solves problems | w07-a two-shot | w07-b Felix |
| w08 | Say that again. Louder. | w08-a June | w08-b Felix |

## Recipes

- **Retry one shot with a change:** edit that shot's `camera`, `props` or `beats` in `shots.json`, then `python3 tools/seedance/batch.py 04` (or `card.py 04 <shot>`).
- **Change a line:** the shot's quoted `beats` and its `lines`; every shot in the window has the same lines.
- **Keep each prompt under 2,000 characters** (`batch.py` flags anything longer). The shared table line in `props` is the easiest thing to shorten.

## Takes so far (2026-12-07)

Six pass-1 takes in (w01-d to w05-a), all Seedance 2 at 1256x720, 24 fps, made by the user's FaceLoom agent; verdicts and the seconds to use are in `takes.jsonl`. Every line is spoken in its window, and no take cuts inside itself (the "no cuts" line works). w01-a, w02-a, w03-a and w05-a are good. The insert (w01-d) is usable from 4.0 s, but it came out medium, not macro, with June standing in the doorway behind.
**w04-a needs a retake:** Felix's single dissolves at 2.2 s into the Prologue's first frame. That frame is the bible's `kitchen.jpg` (June in the doorway with her box). Singles with only two references (Felix plus the kitchen) lean on it hardest.

The fix, made in `shots.json` for every book-04 shot: the kitchen reference is now `kitchen-tonight` (`show/seedance/bible/kitchen-tonight.jpg`, a frame of w01-a-t01 with both seated and nobody at the door), and the insert has no reference and a macro framing.
The agent had already queued shots 8-17 from `~/Downloads/seedance/book-04/` with the old reference, and that folder is one of its inboxes, so it is left as it is. The fixed versions of w04-a and of the six Felix singles still to come (w02-b, w03-b, w05-b, w06-b, w07-b, w08-b) are a retake set: `python3 tools/seedance/retake.py 04 w04-a w02-b w03-b w05-b w06-b w07-b w08-b` writes `~/Downloads/seedance/retakes/book-04/rt-NN-<shot>/` and `out/seedance/04/retakes.html`.

## Test cut 1 (2026-12-08)

All 17 takes are in and judged (`takes.jsonl`), all made with the old `kitchen` reference. The cut is `edit.json`: 18 cuts, 65.4 s, every line once and in order (checked with `hear.py` on the cut), no frame of the Prologue's doorway. Render it with `python3 tools/seedance/stitch.py show/seedance/04/edit.json out/seedance/04/going-hard-test.mp4`; the joins are in `out/seedance/04/review/joins.jpg`.

How it is put together:
- **Pass 2 carries the reverses.** Each window opens on its pass-1 shot and cuts to the other character in a pause: w02 June / Felix / June, w03 two-shot then Felix's grin, w07 two-shot then Felix.
- **Cutaways keep one voice per sentence.** Four cuts show the listener and take their sound from the speaker's take (`audio_file`): June over Felix's calculator line (w01-b with w01-a), Felix chewing (w05-b with w05-a), Felix losing his grin (w06-b with w06-a), and Felix on "Louder." (w08-b with w08-a).
- **w04 is w04-b alone.** June's single holds both her lines and Felix's, since w04-a dissolves into the Prologue at 2.2 s.
- **The side question `real-case`** belongs at 51.0 s of the cut: the w07-a to w07-b join, between June's "getting it done." and Felix's reply.

What the Prologue frame did to this batch: it hit 2 of 17 takes (w04-a dissolves into it at 2.2 s; w06-b opens on it and cuts away at 2.83 s), and it shows small in the background of the insert (June in the far doorway). The other five Felix singles came out clean.

Still worth a retake, in order:
1. **w01-d**, the insert: June stands in the doorway behind the glass. `shots.json` already has the macro version with no reference. It is not in the retake folder.
2. **w04-a** (optional): Felix's own single for w04, if the cut should show him on "It doesn't *feel* anything."
3. **w06-b** (optional): the clean part already serves the cut.

The fixed versions of w02-b, w03-b, w05-b, w07-b and w08-b in `~/Downloads/seedance/retakes/book-04/` are no longer needed.

## The user's review (2026-12-09)

- **"...In a sense." changed voice.** It was Felix's single (w02-b) with its own sound, between two of June's lines from w02-a, and the user heard a different voice. Both rough measures (timbre, and Whisper's encoder) put w02-b's version nearer June. The cut now keeps w02-b's picture but takes the sound from w02-a, after w02-a's extra "Oh," (`audio_in_frame` 78, so w02-a's "in" at 3.60 s lands on Felix's mouth at w02-b 4.22 s). Both measures put that version nearer Felix. The line is short, so `voices.py` can't judge it either way: listen to it. Still 65.4 s.
- `voices.py 04` also flags June's "Didn't say it feels..." (w05-a): it is lower (about 147 Hz against her usual 160-190) and sounds nearer Felix than June on that measure. Listen to it.
- **"Say that again. Louder." isn't clear.** It means "listen to yourself". A machine that won't stop until it solves the problem is what June has just called wanting. It is also a cue: the song's Professor opens by booming Felix's own sentence ("Behold! A machine that solves problems, without wanting anything at all."). A first-time viewer knows neither of those yet. The user chose the replacement (2026-12-09): JUNE: "Felix. It won't stop until the problem's solved. That's what wanting *is*." The song's Professor then booms Felix's claim, and the song takes it apart.

**Retake set (2026-12-09).** `python3 tools/seedance/retake.py 04 w02-b w08-a w08-b` wrote `~/Downloads/seedance/retakes/book-04/rt-01-w02-b`, `rt-02-w08-a`, `rt-03-w08-b` and the run sheet `out/seedance/04/retakes.html` (Seedance 2, 720p, 10 s, 16:9, like the takes in the cut).
- **w02-b**: Felix answers "In a sense." in his usual easy voice, with no hesitation before it (the "..." and "wary of a trap" are gone from the line and the beat), so it sounds like the rest of the scene. In the cut it replaces the borrowed w02-a sound; check it with `voices.py`.
- **w08-a**: June's new last line. It takes the place of "Say that again." / "Louder." in the cut.
- **w08-b**: Felix, arms folded, hears it, then his arms come down and he leans in, worried, into the song. Optional: the old w08-b's silent tail can carry the new line if this one fails.

## Test cut 3 (2026-12-09): the two retakes in

`rt-01-w02-b` and `rt-02-w08-a` were downloaded and filed as `w02-b-t02` and `w08-a-t02` (`rt-03-w08-b` was not made; it isn't needed). `edit.json`: 19 cuts, 64.9 s, every line once and in order (`hear.py` on the render). Phone copy: `out/seedance/04/going-hard-test-phone.mp4` (8.0 MB).
- **"In a sense." (15.1 s)** is now w02-b-t02's own picture and sound: Felix, smiling at the letter, answers at once, with no wary beat. The borrowed w02-a sound is gone. `voices.py` puts it at 190 Hz, own -0.09 (not flagged, but near the floor). His "It's still a machine..." (50.0 s, unchanged) is also 188 Hz, so Felix runs 115-190 Hz across this scene.
- **The last line (54.5 s)** replaces "Say that again." / "Louder.". w08-a-t02 cuts itself from June at the table to her close-up at 3.75 s, mid-sentence (`scdet` scores it 5.8, under the threshold of 12, so check by eye). The cut plays the medium shot to "until the", then Felix with arms folded (w08-b) under "problem's solved.", then her close-up for "That's what wanting is." 1.0 s of the take's 1.8 s pause is cut. Felix's two shots in this ending come from `rt-03-w08-b` (w08-b-t02, filed the same evening): arms folded, his smile going as he hears the line, then his arms come down, worried, into the song. Its own June voice isn't used, and the last shot's room tone is w08-b-t01's silent tail. 64.6 s after this change.
- **Still flagged:** June's "Didn't say it feels..." (33.4 s, unchanged from test cut 2) sounds more like the other voice on the rough measure (147 Hz). Listen to it.
