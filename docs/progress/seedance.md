# Seedance scenes: June and Felix's book films made with Seedance 2.5

**Status (2026-12-05, Mac session):** the user chose **route A** (they press Generate in Faceloom; everything else is scripted). **All 26 shots of book-01 are written** (script v3, `show/seedance/01/shots.json`, run sheet `out/seedance/01/batch.html`, per-shot folders in `~/Downloads/seedance/batch/`), so the user can run them back to back: pass 1 (1-14) cuts the scene once, pass 2 (15-26) is coverage. The odds line checks out against the book (ch. 12: experts' 10 and 20 percent). **Next step:** as each download arrives, `watch.py` brings it into `out/seedance/01/incoming/`; look at it (`qa.py`), decide which shot it is, file it (`take.py`), judge it, and if a fix applies to every shot (bible), rebuild the batch and tell the user. Edit map: `show/seedance/01/EDIT.md`.

## Phase 0 findings (2026-12-05, Mac session)

Read on https://faceloom.com/legal/acceptable-use (the Mac session opened only the public site and this page, never the studio or the account):

- **Automation is prohibited.** The policy bans driving the studio or its API with scripts, bots, browser automation or headless browsers, and names AI agents and agent-controlled browsers (including a desktop AI app's own browser) operating the account or submitting generations. Generations must be started by the person, in Faceloom's own interface.
- **Enforcement:** suspension and closure of the account, with no refund of anything, a lifetime payment included. So the Claude in Chrome loop in this plan would put the user's lifetime seat at risk, and is off the table on Faceloom.
- **Unlimited Seedance limits:** unlimited covers Seedance up to **720p and 10 s per clip**; anything larger spends credits. **One covered video at a time** per account, and no queueing ahead. A monthly fair-use budget (by provider cost) sits behind "unlimited"; after it, covered videos slow down rather than cost credits. At busy times a 720p clip may come through Faceloom's own upscale path.
- So the final quality on Faceloom is 720p (not 1080p) unless credits are spent.

## Routes (for the user to pick)

- **A. The user clicks, Claude does everything else (recommended for Faceloom).** Claude writes each shot's prompt and reference stills into a "next shot" card; the user pastes it into the studio and presses Generate themselves, then saves the clip into a watched folder (`out/seedance/01/inbox/`). Claude picks it up at once: QA (contact sheet, line-start frames, identity, hands, lip-sync), ledger, keep or retry with a named change, the next card, and the stitch. The user's part is about 30 s per clip. Keeps the account within the policy.
- **B. Seedance 2.5 through a paid API (fully automatic).** BytePlus ModelArk or an aggregator (Atlas Cloud, CometAPI, Segmind and others list it; availability and rates must be checked first). Third-party estimates put it near $0.09–0.12 per second at 480p and $0.21–0.23 per second at 720p, i.e. about $1 per 10 s test and $2–2.3 per 10 s final. book-01 at the plan's estimate (25–50 tests, 20–30 finals) would be roughly $70–120; all 22 scenes perhaps $1.5k–2.6k. Claude can run the whole loop unattended with no account risk.
- **C. Mix:** prompts are found cheaply on the API at 480p (B), and the final 720p takes are made by the user on Faceloom with the cards (A).

**The ask (the user, 2026-12-05):** replace the June and Felix conversations between the songs with videos made by Seedance 2.5 on the user's Faceloom subscription (unlimited Seedance 2.5 generations). Reports say accounts get banned for generating too much too fast, so start sparingly. Drive the user's real Chrome with the Claude in Chrome extension, on the Faceloom page they already have open. Test at 10 s, 480p, 16:9. Before every click, check that the button reads "Generate · Unlimited", so no credits are spent. Automate the loop (generate, wait, review, next) and stitch the 10 s clips into one seamless scene, then make higher-quality versions once the prompts are reliable. Also rewrite the script to be more engaging and convincing, in the format of the user's cut. Talk to the user in Japanese.

## The reference: the user's cut

`scene01-anim-full-phone.mp4` (93.5 s, 1280x720, 30 fps; not in the repo, uploaded to the cloud session of 2026-12-05). Its look is the target: stylised feature-animation CG.
- **June:** dark hair in a loose bun, oatmeal knit cardigan, charcoal tee, brown eyes; carries a cardboard box with a succulent and a laptop.
- **Felix:** dark wavy hair, stubble, chambray shirt over a mustard tee; at the table with the offer letter, an orange mug and a water glass.
- **Kitchen at night:** sage-green cabinets, terracotta front door, coat hooks with olive and mustard coats, teal kettle on the stove, a fridge with a child's drawings, a pendant lamp over a pale wood table, herringbone floor, a big window on a night city.

Its script is newer than `show/book/01-prologue.md`. ElevenLabs transcript (start times in s; speakers inferred from the lines):

```
  1.7 JUNE  Don't sign that.            41.1 FELIX Right about what?
  3.3 FELIX June, it's midnight.        42.4 JUNE  If anyone builds a mind smarter than every one of us
  5.2       Ada's asleep.                          at everything, the way we build AI now, everyone dies.
  6.6 JUNE  You texted me 11 exclamation 52.6 FELIX Everyone?
            marks.                       53.8 JUNE  Everyone.
 10.0 ?     He can't stop grinning.      56.1 FELIX That letter is how I take care of her.
 11.9 FELIX Galvanic wants me.           58.6       I'm signing it at 9:00.
 13.8       I'd be building the computers 60.4 JUNE Then give me till 9:00.
            for the smartest AI on Earth. 63.0 FELIX Fine.
 17.8       There's a fleece vest.       64.5       One, they're not idiots over there.
 19.6 JUNE  Everybody gets the vest.     67.1       If it were that dangerous, they'd stop.
 21.6       I have three.                69.5 JUNE  Ask them the odds.
 23.7 FELIX Is that your desk?           71.1 FELIX And?
 25.4 JUNE  I quit today.                72.2 JUNE  One in 10, one in five.
 28.7       I walked away from four      75.0       Then they go back to their desks.
            years of stock.              78.0 FELIX Okay, but you say it like it's certain.
 31.6 FELIX You did what?                80.9       You can't even tell me when.
 35.1       Why would you do that?       82.9 JUNE  No.
 36.7 JUNE  Because if I'm right,        83.9 FELIX Ha!  84.6 So you don't know.
            it's worth nothing.          86.4 JUNE  Your ice cube, will it melt?
 39.8       So is yours.                 89.3 FELIX Obviously.   90.6 What?
```

Problems found in it: "He can't stop grinning." is a stage direction that got voiced; the cut stops at "Obviously." so the ice cube never pays off and there's no handoff line into the song; "four years" contradicts the side question `book-01~why-quit` ("I tried. Three years."); "One, they're not idiots" reads like a numbering slip.

## Constraints

- **Where it runs.** Faceloom is open in the user's own Chrome on the Mac. Only a Claude Code session on the Mac with Claude in Chrome can drive it. A cloud session can't: on 2026-12-05 the Mac (`Bens-MacBook-Pro-5`) offered no folder to cloud sessions, and cloud sessions have no Chrome extension tools. The cloud session can write the script, voice it (ElevenLabs is connected there), build the tools and the shot list, and push them.
- **No credits, ever.** Click only when the button reads "Generate · Unlimited" (with Seedance 2.5, 10 s, the intended resolution and 16:9 set). Any other label: don't click, stop, report.
- **Pacing (the ban reports).** One generation at a time, never in parallel. After each one finishes, review it, then wait at least 3 minutes. At most 8 generations an hour and 20 a day for the first three days; raise slowly only if nothing odd happened. Stop and report on any warning, captcha, rate-limit or "unusual activity" message, a failed or very slow generation, or a changed page layout. Never retry blindly. Read Faceloom's terms on automation and fair use before the first run.
- **Look.** Every scene uses the look of the user's cut. No real living people. No credits inside films.

## The method

1. **The voice track is the master clock.** Dialogue stays our ElevenLabs track (`public/show/audio/book-NN.m4a`, Sarah and Roger from `show/cast.json`; word times in `public/show/timing/book-NN.json`). Voices stay identical across all 22 scenes, and every cut point comes from word times. Seedance's own audio is muted (or kept only for foley).
2. **Lip-sync.** First choice: give Seedance the 10 s audio slice of the voice track as an audio reference (if Faceloom's Seedance 2.5 accepts audio input). Fallback: the line in the prompt, then the clip conformed to our track. Last resort: cover long lines with the listener's reaction or an over-the-shoulder shot. The pilot decides which.
3. **Shoot coverage, like a real film.** The scene is split into windows of about 10 s on line boundaries. Each generation is one camera setup over one window: a wide, June's single, Felix's single, an over-the-shoulder or an insert. Because every clip sits on the same audio clock, the edit can cut between any two on a line boundary, which is what makes the stitch seamless. A dialogue scene cuts; it doesn't need one endless take. Where a continuous move must cross two windows, the next generation starts from the last frame of the one before.
4. **The bible.** Reference stills (June close-up and full figure, Felix close-up and full figure, the kitchen wide, the props) cut from the user's cut, plus one fixed style block and one negative block, used in every prompt. Saved in `show/seedance/bible/`.
5. **The prompt template.** `[setup and lens] + [who is where, prop state at this moment] + [action, by second: 0–3 s …, 3–7 s …] + [who speaks, who listens] + [camera move] + [style block] + [negatives]`. Change one thing per retry and log why.
6. **Review every take.** A 1 fps contact sheet plus frames at each line start: identity (face, hair, wardrobe), hands and fingers, props and set continuity, eye-lines and the 180° rule, lip-sync, warping, watermarks. Verdict: keep, keep part (with in/out), or retry with a named change. Every take goes in the ledger.
7. **Stitch.** An edit list (`shots.json`: window, setup, chosen take, in/out on the timeline) → ffmpeg: conform to 30 fps, match colour shot to shot, cut on line boundaries (J and L cuts), master audio from the voice track, the next song's vamp under the end. Dissolves only where the camera is continuous.
8. **The handoffs.** The start comes out of book-00 (the title is the fine print on the offer letter, so 01 opens on a close-up of the letter and the pen). The end is an extreme close-up of the ice cube in the glass on "That's the thing about the future, Felix.", cutting on the downbeat into Easy Call's black and Cherenkov opening.
9. **Release.** Final takes at the best resolution Faceloom offers for Seedance 2.5. 16:9 master, then 9:16 (a reframe of the 16:9 per shot, with separate 9:16 generations only for two-shots that don't survive the crop). `render/hls.sh` → `out/films-site/book-01/r10` → `SCENE_FILMS['book-01'] = 'r10'` in `src/show/scene-films.ts`, then deploy films and the site. If the script changed, the new timing JSON ships with it (the site reads it). Phone cut under 30 MB, sent to the user.

## Files (built to be edited)

- `show/seedance/bible/`: reference stills and the style and negative blocks.
- `show/seedance/01/shots.json`: each window and setup, its prompt, refs, the chosen take and its in/out.
- `show/seedance/01/takes.jsonl`: the ledger (time, setting, prompt hash, button label seen, result, verdict, why).
- `show/seedance/01/EDIT.md`: how to redo one shot, re-stitch, and release.
- `tools/seedance/`: `shots.ts` (window skeleton from the timing JSON), `prompt.ts` (bible + shot → prompt), `qa.py` (contact sheets, line-start frames, checks), `stitch.py` (edit list → master), `phone.sh`.
- Raw takes in `out/seedance/01/takes/` (never committed).

## Phases

| | phase | where | done when |
|---|---|---|---|
| 0 | Faceloom check: model, 10 s, 480p, 16:9, which inputs exist (reference images, first/last frame, audio), the button label, downloads, watermark, terms | Mac | the UI is written down here, one test generation made |
| 1 | Script v3 agreed with the user, voiced, timed | cloud or Mac | `show/book/01-prologue.md` and its timing JSON on main |
| 2 | Bible and shot list | cloud | `show/seedance/bible/`, `shots.json` |
| 3 | Pilot: 3 setups of one window (a single with a long line, a wide, an insert), about 6–10 generations | Mac | a lip-sync method and a prompt pattern that works 2 times in 3 |
| 4 | Every window at 480p, stitched, reviewed at full size, iterated | Mac | the whole scene plays with no visible seam; the user's notes taken |
| 5 | Final takes at full quality, 16:9 and 9:16, HLS, release | Mac | live on `#/show` as book-01 r10 |
| 6 | The other 21 scenes, one at a time | both | |

Estimate for book-01: about 10 windows; 25–50 test generations at 480p (2–3 days at the starting cap), then 20–30 final generations.

## Open questions for the user (2026-12-05)

1. OK to run phases 0, 3, 4 and 5 in a Claude Code session on the Mac (`~/code/iabied-musical`) with Claude in Chrome?
2. Keep the ElevenLabs voices as the master track (recommended), or use Seedance's own voices? **Answered (the user, 2026-12-09): Seedance's own voices, for now.** The cuts keep each take's sound; `voices.py` catches a line that comes out in the wrong voice. Converting every line into Sarah and Roger (speech-to-speech) stays an option for later; it needs `.env.local` with the ElevenLabs key on this Mac, which the `~/Documents/iabied-musical` checkout doesn't have yet.
3. How was the shared cut made (which tool; was audio given as a reference)? Is its script the newest, and where is its source?
4. Is script v3 (below) the right direction?
5. Is 9:16 needed at launch, or 16:9 first?

## Script v3 (draft, 2026-12-05; for the user's review)

Built on the user's cut, which is already better than the repo version: a cold open on the goal ("Don't sign that."), real stakes on both sides (her stock, his daughter), and the builders' own odds. v3 fixes its problems and puts the ending back. The odds line sets up scene 16's "Ten percent, remember?". To check against the book before voicing: the odds the labs give, and "three years" for June's time at the lab. Target 85–95 s.

```
(11:52 p.m. Close on the offer letter: FELIX's pen over the signature line. A key in the door.)
JUNE:  [from the doorway] Don't sign that.
FELIX: [hushed] June. It's midnight. Ada's asleep.
JUNE:  You texted me eleven exclamation marks.
FELIX: [can't stop grinning] Galvanic wants me. I'd be building the computers for the smartest AI on Earth.
       [holds up the letter] And there's a fleece vest.
(JUNE drops her box on the table. A fleece vest sits on top.)
JUNE:  Everybody gets the vest. I have three.
FELIX: ...Is that your desk?
JUNE:  The contents. The desk stayed. It has a bright future.
JUNE:  I quit today. Walked away from three years of stock.
FELIX: You did *what*?
JUNE:  If I'm right, it's worth nothing anyway. [nods at his letter] So is yours.
FELIX: Right about *what*?
JUNE:  If anyone builds a mind smarter than every one of us, at everything, built the way we build AI now:
       everyone dies.
FELIX: Everyone.
JUNE:  Everyone. Including the people who built it.
FELIX: [quiet, a hand on the letter] This is how I take care of her. I sign at nine.
JUNE:  Then give me till nine.
FELIX: ...Fine. Till nine. But they're not idiots over there. If it were that dangerous, they'd stop.
JUNE:  Ask them the odds.
FELIX: And?
JUNE:  One in ten. Some say one in five. [beat] Then they go back to their desks.
FELIX: Okay, but you say it like it's *certain*. You can't even tell me when.
JUNE:  No.
FELIX: Ha! So you don't know!
JUNE:  [nods at his glass] Your ice cube. Will it melt?
FELIX: ...Obviously.
JUNE:  Which corner goes first? What second is it gone?
FELIX: Nobody could tell you that.
JUNE:  But you know how it ends.
(Extreme close-up: the ice cube, turning in the glass.)
JUNE:  [soft] That's the thing about the future, Felix.
-> No. 01 Easy Call: "Some things about the future, you can't know..."
```

## Paste-ready prompt for the Mac session

"Continue the IABIED musical from ~/code/iabied-musical. Read CLAUDE.md and docs/progress/seedance.md (fetch branch claude/blissful-galileo-46vgj7 if it isn't on main). Use Claude in Chrome on the Faceloom tab I already have open. Do phase 0 only, and talk to me in Japanese: write down what the Seedance 2.5 page offers, make one 10 s, 480p, 16:9 test generation, and click Generate only if the button reads 'Generate · Unlimited'. Follow the pacing rules in that file exactly."

**book-02 (So Far), 2026-12-08:** all 16 takes filed and judged (`show/seedance/02/takes.jsonl`). Test cut 2 is `out/seedance/02/so-far-test.mp4`: 69.7 s, every line once, in order. It opens on the phone insert, then w01-a's two-shot (`show/seedance/02/edit.json`). Next: the user listens to the voice change at the first cut. Retakes use `kitchen-tonight`; open items are in the edit map's Test cut 2 section.

**The user's review of book-02, book-03 and book-04, 2026-12-09.** Fixed now:
- 02: no ice-cube insert at the end; the scene ends on the two-shot.
- 04: Felix's "...In a sense." takes its sound from w02-a, so it no longer comes out in another voice.
- New check, `tools/seedance/voices.py NN <cut>`: run it on every cut before it goes out, and listen to each flagged line (see "One voice per character" in `show/seedance/01/EDIT.md`). The root cause stays: Seedance makes up the voices anew in every clip. Only one fixed voice per character would end it, for example each line converted into the cast's ElevenLabs voices (Sarah, Roger) with speech-to-speech, which keeps the mouth timing. The user's call for now: keep Seedance's voices (see open question 2).
- 04's "Say that again. Louder." is unclear to a first-time viewer. The proposed line is in `show/seedance/04/EDIT.md`, waiting for the user.

For later (the user: no change needed now; do it when a scene is next retaken or recut):
- **Pauses that read as a glitch,** e.g. after June's "...it gets shorter". Cap the gap between lines in the edit (about 0.6 s unless the script asks for a beat), and write shorter silent beats into `beats`.
- **Laughs sound unnatural.** Ask for "a small smile" or "amused" rather than laughing, and cut a laugh out where the take allows.
- **Hard names get mispronounced** ("Abraham Lincoln" in 02). Swap such names for ones the model says reliably.
- **Show whoever is talking.** A cut to the listener during a line can look like a mistake. Prefer the speaker; when the listener is on screen, they should visibly react (a look, a smile, a lowered sandwich) so it reads as meant.

**2026-12-09, fresh sessions (not forks).**
- **book-05:** test cut 1 is `out/seedance/05/freezer-test.mp4`, 71.2 s; w08-a and w08-b are in the retake set.
- **book-06:** test cut 1 is `out/seedance/06/ninety-one-test.mp4`, 49.5 s, cut from the takes that had arrived; the pass-2 clips are still to come.
- **book-07 to book-19:** each has script v2, `shots.json`, an edit map and a built batch in `~/Downloads/seedance/book-NN/` (09b is two silent shots). Every script v2 waits for the user's OK. Book-10's Okafor shots wait until his reference still exists. Book-17 to 19 bring the bible's `kitchen-grey` and `kitchen-dawn` sets with their own light (`set_style`).
- Each scene's own `show/seedance/NN/EDIT.md` has the details.

**book-04 (Going Hard), 2026-12-08:** all 17 takes filed and judged (`show/seedance/04/takes.jsonl`). Test cut 1 is `out/seedance/04/going-hard-test.mp4`: 65.4 s, every line once, in order, with Felix's reverses cut from pass 2 and four listener cutaways that keep the speaker's sound (`show/seedance/04/edit.json`). The Prologue's doorway frame hit w04-a and w06-b and shows behind the insert; the cut avoids all three. Next: the user's verdict on the cut and on script v2, then a w01-d retake (macro, no reference; see the edit map's Test cut 1 section).

**book-03 (The Greenhouse), 2026-12-06:** script v2 for the user's review (`show/seedance/03/SCRIPT.md`): Felix's sandwich becomes the training example ("peanut butter and…": the untrained first guess is "giraffe", and a program nudges every number toward "jelly", from Ch. 2's recipe), and June turns her succulent toward him on "You build the greenhouse. Nobody builds the plant." The button ("Once upon a…" / "Time." / "You're a chatbot.") is unchanged. 17 shots over 7 windows (`show/seedance/03/shots.json`, edit map `show/seedance/03/EDIT.md`); batch in `~/Downloads/seedance/book-03/`, run sheet `out/seedance/03/batch.html`. Next: when the takes are downloaded, the same intake, review and stitch as book-01.

**book-03 (The Greenhouse), 2026-12-08:** all 17 takes filed and judged (`show/seedance/03/takes.jsonl`). Test cut 2 is `out/seedance/03/greenhouse-test.mp4`: 68.4 s, every line once, in order (`show/seedance/03/edit.json`). It opens on the wide, June's singles carry her explanation, the two-shot shows her lifting the succulent, and five cuts take their sound from the speaker's take, so each sentence keeps one voice. No take shows the Prologue's doorway frame. Next: the user's verdict on the cut and on script v2.

**book-05 (The Freezer), 2026-12-07:** script v2 for the user's review (`show/seedance/05/SCRIPT.md`). Four lines change so a first-time viewer can follow it:
- "Mine says please" names the chatbot.
- "comes out sideways" becomes "Nobody watching cavemen pick berries would have guessed ice cream." (ch. 4's hard call).
- Galvanic is introduced as Felix's new company.
- Felix's guess "Happy users, right?" gets "Happy users are the fruit. Mink wants its own ice cream."

20 shots over 9 windows (`show/seedance/05/shots.json`, edit map `show/seedance/05/EDIT.md`): Felix at the open freezer screen right until w06, then seated. Every prompt names the pint, the ice cube and the vest, and the freezer shots with Felix leave out `kitchen-tonight`. Batch in `~/Downloads/seedance/book-05/`, run sheet `out/seedance/05/batch.html`. Next: when the takes are downloaded, the same intake, review and stitch as book-01.

**book-06 (Ninety-One), 2026-12-07:** script v2 for the user's review (`show/seedance/06/SCRIPT.md`). Three changes:
- Felix's "Anything that smart" becomes "An AI that smart".
- Primes get a picture: "numbers that won't make neat rows. Six makes two rows of three. Seven won't."
- June maps it to AI as a joke: "A mind that smart will know exactly what we call right. And care about it the way you care about ninety-one." (ch. 5's girl-bird: they'd know in an instant, and not care).

June holds Ada's homework at the open window instead of nodding at the fridge. 16 shots over 7 windows (`show/seedance/06/shots.json`, edit map `show/seedance/06/EDIT.md`): both stand at the window, no kitchen still in the refs, and every prompt names the homework, the ice cube and the vest. Batch in `~/Downloads/seedance/book-06/`, run sheet `out/seedance/06/batch.html`. Next: when the takes are downloaded, the same intake, review and stitch as book-01.
