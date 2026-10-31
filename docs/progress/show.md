# The Show: live checklist

**State on 2026-10-31: the RESUME HERE below is history (2026-10-13).** The Show is live in three languages, with all 36 book films at release 2 and book-01 at r9. The current state and the next steps are in docs/13-handoff.md › RESUME HERE. The book films' release record is [show-notes/pixar/pixar-release.md](show-notes/pixar/pixar-release.md), and the Show's QA is [show-qa.md](show-qa.md). The release steps below still describe the scripts (render/queue.sh, render/release.sh).

Read first: [docs/16-the-show.md](../16-the-show.md), the plan and the scene engine.

## RESUME HERE (resumed on the new Mac 2026-10-13 ~17:00 UTC)

**THE RE-RELEASE BATCH IS DONE (2026-10-13 ~20:20 UTC).** All 36 live films are re-released at 83b9c6ff: the eye fix, the acting pass, the chin-hump fix, the flat coats, 11's phone and 01's insert. 00 r4, 01 r5, 10 r2 and 12 r3; every other main scene at its next revision; every side at r2 (04~real-case and 07~a-little-care at r4).
- The director reviewed each film at full size (`out/review/sheet.sh <id>`: landscape plus portrait).
- All 72 masters return 200 with curl; Python's urllib gets 403 from Cloudflare's bot filter, so check with curl. The live bundle has all 36 entries.
- The new Mac renders about 6× faster: with `WORKERS=5` on two queues, the 33 films took about 3.5 hours.
- Phone cuts are in `out/scenes/*_<rev>_540p.mp4`. Not sent one by one, to keep the user's feed clear.
- Not done: toy-props' QA of the 14 sides at 83b9c6ff, released on the director's sheets instead. Run it after the weekly reset (toy-props' note).

**Next:**
1. **The score:** the user is listening to cue A at level B under 02, and cue F under 14 (`out/score-test/`). On their word: cue C, then wire `score:` into tools/voice, then re-mix and re-mux the scenes' audio (audio-only new revisions).
2. **book-20 and the custom overture** (00 r5) wait on the user's Suno tracks.
3. The later-pass list in the paused section below.

**The new Mac (an M5 Pro with 18 cores and 137 GB):** `out/films-site` (56 entries), the worktrees, `node_modules`, the score toolchain and the sign-ins (wrangler, vercel, gh) all came across, and tsc is clean.
- **SSH isn't unlocked yet.** `~/.ssh/id_ed25519` needs its passphrase in the new keychain, and the user runs `ssh-add --apple-use-keychain ~/.ssh/id_ed25519`. Until then, push over HTTPS with the gh login: `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push https://github.com/intenex/iabied-musical.git main`, then `git update-ref refs/remotes/origin/main HEAD`. `render/release.sh` falls back to that by itself.
- Both batch queues are running with `WORKERS=5`. The previews (show-release, show-release-2) were started with the preview tool.
- The kettle test was rebuilt in seconds here (the old scratchpad didn't come across) and re-sent to the user: `out/score-test/14-with-kettle-cue_B.mp4`, the same numbers as before.
- **Usage:** the weekly limit was at 96% on resume and resets 2026-10-17 16:00 UTC. No builders are running. The 14 sides' QA waits for the reset; release them on the director's full-size sheet.

## (Paused 2026-10-12 ~17:30 UTC for the move to a new Mac; the state below is as of then)

**First:** do the one-time setup in [docs/13-handoff.md](../13-handoff.md) › "On a new machine". Check that `out/films-site/` came across before any films deploy. Then `git log --oneline -15` and `git status`; the tree was clean at the pause.

**Where things stand:**
- **Every book scene from 00 to 19, with all 15 sides, has a released film (36 films).** Only book-20, the curtain call, waits, on its music.
- **The re-release batch at `83b9c6ff`** carries the eye fix, the acting pass, June's chin-hump fix, the flat coats, 11's phone, 01's insert framing and the 00→01 cut.
  - Released from it: 00 r4, 01 r5 and 10 r2, all live and verified, with their phone cuts sent.
  - The other 33 films are not rendered yet.
- **Batch QA at 83b9c6ff (toy-props):** all 21 main films are cleared, plus 01~why-quit. The other 14 sides aren't QA'd. The per-film residue and the resume command are in [show-notes/toy-props.md](show-notes/toy-props.md) › "RESUME HERE".
  - Accepted classes: hands at their own cuffs, open fronts, small portrait occluders, the 1 cm laptop graze, and accepted face-away walks.
- **Camera pins (toy-camera):** all 36 films are pinned (`tools/toycam/released.json`). The 83b9c6ff finaldiff finished for all 36 (`tools/toycam/checks/finaldiff-83b9c6ff.txt`). Every camera move of 3–10 cm follows a head the acting pass moved, by posture or a look; none comes from the pins. The biggest:
  - 13 at 66.2–66.6 s (10.5 cm)
  - 15 at 11.4–11.7 s (7 cm)
  - 05~retrain and 08, 6 cm
  - 01's insert at 96.45 s (5.8 cm, the glass in Felix's hand)

  The director judges these in each film's sheet. 01 r5's looked right.

**Next, in order:**
1. **Render the rest of the batch** from 83b9c6ff, two queues. Start the `show-release` and `show-release-2` previews first.
   - `bash render/queue.sh A 83b9c6ff book-13:r2 book-02:r3 book-03:r4 book-04:r4 book-06:r3 book-09:r3 book-09~speed-limits:r2 book-01~why-quit:r2 book-08~air-gap:r2 book-11~balance:r2 book-05~retrain:r2 book-15:r2 book-19:r2 book-12:r3 book-18~enforce:r2`
   - `bash render/queue.sh B 83b9c6ff book-05:r4 book-16:r2 book-11:r3 book-08:r3 book-07:r3 book-09b:r3 book-16~the-number:r2 book-04~real-case:r4 book-07~a-little-care:r4 book-13~ai-checks-ai:r2 book-06~learn-values:r2 book-03~look-inside:r2 book-17:r2 book-14:r2 book-18:r2 book-15~the-cures:r2 book-17~china:r2 book-14~warning:r2`
   - Run each in the background with a monitor on its `===` lines. A film whose folder already holds both masters is skipped.
   - Every revision above was 404 on the films site at the pause.
2. **QA the 14 sides at 83b9c6ff** with toy-props' command (its note).
3. **Release** each film once its render and QA are clean. Review one full-size sheet (landscape plus portrait), then `bash render/release.sh "<why>" id:rev [id:rev ...]`.
   - It sets the entries, runs tsc, commits, deploys the films with retries, checks the masters and only then deploys the site, and makes the phone cuts.
   - Send the phone cuts with SendUserFile.
   - toy-camera's pins already cover the re-renders. Four attribution probes (16, 17, 11, 09) are optional; the command is in its note.
4. **The score:** waiting on the user.
   - Cue A under 02 is at level B unless the user picks A (`out/score-test/`).
   - Cue F "the-kettle" under 14 is sent; the files are in [show-notes/show-score.md](show-notes/show-score.md).
   - Cue C "small-hours" comes after the user's word. Score re-releases can be audio-only re-muxes.
5. **For a later pass:**
   - the from-behind eye (`show-notes/patches/toy-cast-eyeback.patch`, not working yet)
   - markSlotPure (`patches/toy-cast-markslotpure.patch`, re-test 06)
   - 01: June's forearm 7 cm into her pelvis at 36.5 s (2 samples), and the box let-go 1 cm at 28.6 s
   - 04: Felix's hand 1.6 cm into the table at 30.25 s
   - 08: June's hand 1.4-2 cm at 18.1 s
- **Holds:** book-20 and the user's custom Suno overture. That one will be 00 r5, since 00 r4 is taken.
- **Builders:** none is running. Re-brief from [show-briefs.md](show-briefs.md) and each note in [show-notes/](show-notes/) (toy-cast's is in `look-toy.md`). Pass `model: "opus"` on every Agent call.
- **Tools in the repo:**
  - `render/queue.sh` and `render/release.sh`
  - `tools/toyqa/` (QA wrappers) and `tools/toycast/` (cast checks)
  - `tools/toycam/` (pins, readback, finaldiff)
  - `tools/score/` (setup.sh for a new machine)
- **Usage:** the weekly limit was 90% at the pause and resets 2026-10-17 16:00 UTC.

## Done

- **The book: 22 scenes, pass 2** (`show/book/`), with `@do`/`@set` staging in every scene.
- **Voices:** every scene voiced with Eleven v4. Sarah plays June, Roger plays Felix, Bill plays Okafor. Clips are in `show/voice/`; audio and timing are in `public/show/`.
- **`#/show` player:** a radio play until a scene's film exists.
- **Scene engine:** `src/show/stage/` plus `src/show/director.ts`. Grey preview: `?look=preview`.
- **The user's look decision (2026-10-08):** Designer Toy for the kitchen, Lumen for Act II (whenever the lamp is off).
- **Revised the same day: one style throughout, Designer Toy.** Lumen is retired (c7543ff8), and the lamp-off scenes (10 after the switch, 11, 12, 13 until lamp-on) play in the dark toy kitchen.

## The user's notes, 2026-10-08 (after the book-01 and curtain previews)

1. **The voices are too flat, June especially.** Example: after Felix whispers "It made the plague", they both talk normally when both should be anxious; also the fleece-vest scene.
   - Sample for approval: `show/voice-sample/` (README there). Two scenes re-directed with detailed v4 tags on every line, and June and Felix at stability 0.25 and style 0.5. Before/after files are in `out/voice-sample/` and were sent.
   - **Approved** ("extremely good" for 12; the 01 notes were fixed in v2).
   - **The whole book is re-voiced** (712986f0, voice-director): every scene and side question is directed. JUNE and FELIX are at 0.25/0.5, OKAFOR at 0.3/0.45. About 1,424 credits spent (16,122 left). qa.py is clean apart from number formats and two intended cut-offs. The book runs 1,381 s (+69 s).
   - **Spot-checks sent to the user:** Alarmist, Ice Cream and Okafor (`out/voice-sample/6–10`). **Approved by the user (2026-10-08).**
   - **Note for the next site deploy:** the live 11/12 r1 films have the OLD audio baked in, but subtitles come from timing, which is now new. Either drop 11/12 from `scene-films.ts` (they fall back to radio plays with the new voices) or replace them with their toy versions in the same deploy.
2. **Animation issues with objects:** crossed arms fusing; the letter inside Felix's chest; the water glass (no water, looks upside down); the curtain-call door opening through Felix and Ada with nobody opening it. "Figure out a way to catch things like that."
   - Doors are now opened by hand (abd8fb72).
   - toy-props is building the interaction QA tool, which every scene runs before review.
3. **Music:** the user has Suno credits for background music. The prompts are in `docs/show-music.md` (eight cues), waiting for the user's takes in `songs/show-cues/<cue>/`.
5. **"Brother and sister should be the same race."** June, Felix and Ada now share one warm brown skin tone, hair and eyes, with a family nose and brow line; Mr. Okafor is unchanged (15432528, c08ec518). The lineup was sent to the user.
6. **The ice-cube beat** in 01 now holds on Felix with the glass, then cuts to an insert of the ice cube (the Director's new `insert` shot, 4cb24a56).
4. **Side questions** now render like scenes (c7543ff8): ids `book-NN~side`, staged as the kitchen stands at the side's place in its scene.


## Released

- **book-02 r1 (So Far, Designer Toy), 2026-10-08.** Rendered from 53fd4cd9 (the 5181 release base).
  - Streams: `iabied-films.pages.dev/book-02/r1` (both 200). Live in `#/show/book-02`, verified in the browser (58.1 s, plays from the release stream).
  - Phone cut: `out/scenes/book-02_r1_540p.mp4`, sent to the user.

- **book-01 r1 (Designer Toy, the expressive re-voice), 2026-10-08.** Rendered from 5bfb6abf.
  - Streams: `iabied-films.pages.dev/book-01/r1` (both 200). Live in `#/show/book-01`, where the film loads in the browser (108.5 s).
  - Phone cut: `out/scenes/book-01_r1_540p.mp4`, sent to the user.
  - The render's portrait pass crashed once (headless page closed) and was re-run on its own.

- **book-11 and book-12, r1 (Lumen), 2026-10-08.** Rendered from 7f914020.
  - Streams: `iabied-films.pages.dev/book-1{1,2}/r1`. Live in `#/show`, verified in the browser.
  - Phone cuts: `out/scenes/*_540p.mp4`, sent to the user.
  - **Re-release 11 and 12 as r2 from Lumen commit a948ae70 or later.** It fixes the box (now on the floor), the props and June's eye-line, for continuity. Batch it with the first release of 10 and 13.

## Built, waiting to release

- **book-00 (overture, 44 s) and book-20 (curtain call, 105 s)**, by the "overture" builder.
  - Code: `src/cinema/look/exterior/` (EDIT.md, copy.ts). Music: `tools/voice/medley.ts`.
  - Before release, the user should listen to both medleys.
  - Open: the overture's final frame should match the prologue's first shot. That waits on look-toy exporting `openingCam(scene, portrait, aspect)` from `toy/look.ts`; the overture picks it up automatically once it exists.
- ~~Lumen 10, 11 r2, 12 r2 and 13~~: dropped (one style). 11 and 12 r1 (Lumen) stay live until their toy versions replace them.

## In progress (builders, 2026-10-08)

- **toy-scenes** (from 14:10 UTC): took over from look-toy and toy-set, and owns all of `src/cinema/look/toy/*`.
  - First: book-01 round 2 (notes below), plus the look-side ghosting at 0.0.
  - Then 02…09, 09b, the toy halves of 10 and 13, then 14…19. It sends sheets per scene and moves on; the director reviews and sends notes.
  - Resume note: `docs/progress/show-notes/look-toy.md`.
- **look-lumen, toy-set, look-toy, overture:** done. Their sessions have ended.
- **Overture/curtain previews** were sent to the user to hear the medleys: `out/scenes/book-{00,20}_preview_540p.mp4`.
  - The curtain roll no longer carries model credits (f806f488).

## Next steps

1. **Release a scene** (done this way for 11 and 12). Render it from a clean worktree at the release commit:
   1. `git worktree add --detach out/wtshow HEAD`
   2. Symlink `node_modules`.
   3. `vite build`, then `vite preview --port 5182`.
   4. `bash render/scene.sh book-11 r1 http://127.0.0.1:5182`, and the same for `book-12`.
   5. Add the scenes to `src/show/scene-films.ts`.
   6. `wrangler pages deploy out/films-site` (never `--force`).
   7. Site deploy as in 13-handoff.md step 9.
2. **Review book-01** from look-toy at full size, in both 16:9 and 9:16. Then release scenes in order as they pass.
3. **Overture and curtain call** (`book-00`, `book-20`): a city exterior, the titles, and the stem medleys. Not started; offer it to toy-set after the kitchen.
4. **Play-along polish:** side-question clips need renders too, or they stay radio plays.

## book-01: review round 2 (2026-10-08, from the r2 preview and full-size stills)

- Preview sent to the user: `out/scenes/book-01_preview-r2_540p.mp4` (9.5 MB).
- The overture now ends on the prologue's first frame (d3e00520).
- Notes for the toy builder:
  1. **Reading close-up (9–20 s):** Felix's head pitches so far down that the close-up shows the crown of his head. Cap the head's share of the reading pitch (eyes do the rest), and keep the letter in frame.
  2. **Portrait close-ups are too tight** (9, 20 and 38 s at 1080×1920): the head fills the frame and the top is cut off. In 9:16 a close-up should be a medium close: headroom above the hair, eyes on the upper third, down to mid-chest. Size by height, not width.
  3. **Portrait entrance (2 s):** June is half out of the frame at the left edge. Re-aim the portrait opener so both she and the box are fully in frame, or let it follow her.
  4. **June's hair:** the hair cap stops high on the sides and back, so the side of her head reads as bald behind the ear (38, 56 and 80 s). Pulled-back hair should cover the sides down to the nape.
  5. **Landscape OTS slivers (8–20 s):** the near "sliver" there is the open box flap, a bright beige wedge. When the near shoulder is out of frame, keep props out of the edge, or let the sliver be June's shoulder or hair.

## Resume here (after the 19:10 UTC usage reset, 2026-10-08)

**RESUMED ON A FRESH ACCOUNT (director, 2026-10-10 ~20:30 UTC; usage 0%, weekly resets 2026-10-17 16:00 UTC). Read this first.**
- **13's portrait double image is only half fixed.** fd5abb3a fixed the camera (the room behind is single now), but a motion chunk (`<M>/d13/chunk.mp4`, 1.8–3.4 s portrait, `<M>` = this session's scratchpad in show-briefs.md) shows June's pose doubled inside single frames at about 2.1 s (her round-the-chair walk to the switch, mid-walk) and 2.9 s (the walk's arrival). Also June's head is half outside the left edge from 2.3 to 3.4 s (the follow wide). 13 stays held.
- **Three builders now** (show-briefs.md): `toy-cast` (perform and the cast), `toy-camera` (look.ts: camera and light on faces), `toy-props` (set and QA). The old toy-scenes job is split by file so the cast can run a scene ahead of the camera. toy-props first adds a sub-frame continuity check ("jump") to the QA and runs it over every released film.
- **The continuity sweep (toy-props, 2026-10-10; the QA's new `jump`/`cam-jump` kinds, default from now on): every released film doubles somewhere on screen.** At each film's own release commit, visible doubles (a step of 3 cm or more inside one frame) land/port: 00 r2 6/6 (Felix's head snaps ~180° inside the frames at 42.63 and 44.63 s: two heads), 01 r3 15/13, 02 9/9, 03 3/5, 04 7/8, 05 6/8, 06 10/11, 07 6/6, 08 10/10, 09 10/9, 09b 7/7, the two sides 3–4; plus 2–6 camera steps inside frames per film. Causes: arms snapping on time thresholds (most), whole-body turn steps, walk legs, heads following camera steps; camera re-plan pops and the first frame of a shot (sub-frame 0 before the shot's t0). Reports: `<M>/toy-props/jump/rel/all/summary.md`, `<M>/toy-props/jump/sweep0/summary.md`. **Plan:** toy-cast and toy-camera fix the classes globally first; then all 13 released films are re-released (each after a jump QA of 0 visible doubles), batched with 10 r1 and 13 r1.
- **Then:** 10 r1 and 13 r1 together from one fresh build (13's held r1 was never deployed: its master playlist is 404 on the films site, so the re-render overwrites `out/films-site/book-13/r1`), then 11, 12, 14…19 as they pass.
- **toy-props job 2 accepted (~22:50 UTC):** the set side of 11, 12, 14–19 is clean. The director kept the later grey hour (f9701c3c: 15 deep blue, 16 slate, 17 grey, so 17's "black to grey" lands). The QA gained face-hidden and a fov fix for fast scans (45b5c582), so toy-camera re-runs its sign-offs. Open items routed: 17's letter in front of Felix's face at 34.9–37.1 s, 01 portrait 19.38 s; the camera flips 100–150° inside shots in 14 (13.53 s) and 18. **Job 3a (now):** a regression sweep of the 13 live films, live render vs HEAD at the same times, before the re-release batch (`<M>/toy-props/regress/`).
- **toy-cast: 13's June doubles fixed (~00:15 UTC):** 2.1 and 2.9 s read single in both aspects (`<M>/toy-cast/c13/`), and the cast jumps across 00–13, 09b and the sides are down from 386/729 to 9/48 (2ec36737). A sweep at 75283292 is running. New, found at full size in those chunks: **a dark round pit at the back of June's neck**, above the collar, in every back view (`<M>/dir/nape-*.png`). This must be fixed before any render, and toy-props checks in job 3a whether the live films have it. Also, June's pivot at 13's 1.85–2.0 s turns about 180° in about 0.4 s and smears; toy-cast is to slow it, or send the director the blocking change.
- **toy-props job 3a accepted (~01:00 UTC; `<M>/toy-props/regress/summary.md`):** shot lists and timing are identical at HEAD for all 13 live films, so every difference comes from the look. The director's verdicts:
  - **Rejected:** 01's opening at HEAD, both aspects (00's last 6 s cut to it). It bisects to 37bf3acc's 0.6 m keep-out; toy-camera restores the live frontal two-shot at the door. Also rejected: 06's portrait establish (Felix cut by the edge); toy-camera restores it.
  - **Accepted:** 02's portrait last shot as a June single (31d9c79f; her "So far."), and 09b's spoon microphone over June's mouth at 4.8–5.0 s (intended).
  - **03 and 05:** Felix has been at June's table spot since d526b904. toy-props' fix (48a619af, 87698265) waits on toy-cast's and toy-camera's markSpot one-liners. 08 and 09 shift 15 cm with it.
  - **05 portrait 12.6–29.3 s:** Felix's mug and plate are big in the foreground. It's re-checked after the spot fix.
  - **June's nape pit** has been in the model since at least Oct 8, and it shows at HEAD in 06's and 13's openings. It must be fixed before any render (toy-cast).
  - toy-camera's continuity work, not yet committed, brings 01–13 and 09b to 0–2 cam-jump items each (largest 1.0°).
  - **Next, job 3b:** toy-props re-runs the pairs at toy-camera's commit, then the final QA, with "NN QA clean" per film.
- **toy-cast's report accepted (~02:20 UTC):**
  - **The nape pit is fixed (d045b384).** June's cardigan roll ended inside her nape, and its end cap came through the skin. The collars (June's roll, Okafor's shawl and Felix's collar) now go round the back of the neck outside the skin. The director checked the crops at full size (`<M>/toy-cast/nape/before-medium.png`, `after2-medium.png`, `after3-june.png`).
  - **Released films with the pit:** only 06 r1, both aspects, at 0–1.63 and 36.88–47.88 s. The re-release fixes it.
  - **13's pivot is down from 445°/s to a 357°/s peak (21b7556d).** The script stays as it is: that's a brisk real turn, and a new `@do` line would shift the src lines the timing events point to. The director judges six full-size frames (1.80–2.05 s) once 13 is clean. If they read as a double, the change is `@do JUNE go lamp-switch 2.2` before the switch.
  - **The markSpot one-liners landed (e3e00228).** Felix is back at (0.05, −0.70), and cast QA is 0 on 03, 05, 08 and 09.
  - **Counts at 5dffc457:** cast steps inside a frame 4 land / 4 port, and pops between frames 37/38, over 00–13, 09b and the sides. Four more fixes are being swept: eye-lines turn round the front, looks aim at the prop itself, seated reaches use the real shoulder, and the head follows its look while walking again (06's opening).
- **toy-camera's framing work accepted (36644554, ~02:45 UTC):**
  - **The released films keep their framing.** `src/cinema/look/toy/look-approved.ts` pins every released plan and master (182 plans, 64 masters), read back from each film's release commit.
  - **Restored:** 01's opening is the live two-shot again, and 00's landing follows it. 06's portrait opening and 05's portrait June single are back too. The 05 single had lost its camera to a coats keep-out margin, which now counts only ahead of the lens.
  - **Drift:** what remains comes from the cast. It's 0.2–2.8° and 3–10 cm on most shots; the largest are 02's portrait OTS and 08's OTS/two. The director checked the pairs at full size and they read as the same shots (`<M>/toy-camera/driftREL.txt`, `rp-d1/`, `rp-d2/`).
  - **cam-jump:** 0–2 items per scene, each 0.3° or less, and none inside a frame. 00's exterior flight at 6.60 s (1.2°) is toy-props'.
  - **10's Okafor singles (9.6, 25.7 s):** Felix holds the door between the room and Okafor, so his shoulder fills 22–28% of the frame. The director's call: play them as OTS over Felix, on purpose. The script is not changed; the planner gets a general rule that a single which can't clear the other actor becomes an OTS over them. 10's portrait 42.62 left-shelf strip is accepted.
- **toy-props job 3b accepted (~03:00 UTC; `<M>/toy-props/regress-3b/`):** at 36644554, all 13 live films match their releases, apart from small reframes that are none of them worse. 08 differs by design: Felix is at his own table spot, 15 cm right. 00's last frame cheats Felix toward the lens, and it cuts to 01 cleanly. 00's cam-jump is now 0 (9da85952, the overture's focus rack). Next is the job 3 final QA, "NN QA clean" per film: 10 and 13 first, then the 13 live films.
- **Revision folders for the batch** (checked on the films site 2026-10-11: every one below is 404, and none exists locally except 13 r1):
  - 00 r3, 01 r4, 02 r2, 03 r3, 04 r3, 05 r3, 06 r2, 07 r2, 08 r2, 09 r2, 09b r2, and both sides r2.
  - 10 r1. 13 r1 was never deployed, so its re-render overwrites the local folder.
  - **11 r2 and 12 r2:** the Lumen 11 r1 and 12 r1 are deployed (200), though they aren't in the map.
  - 14–19 r1.
  - **The custom overture becomes 00 r4.**
- **Job 3 final QA, first pass at 9da85952 (~03:30 UTC; `<M>/toy-props/final/`):**
  - **Clean:** 00, 08 and both sides. The camera passes everywhere: cam-jump 0–2 per film, each 0.3° or less.
  - **Not clean, all cast, with toy-cast:**
    - 10: Felix's head 17 cm at 33.0 s, and June's arm doubled at 49.0 s.
    - 01: the letter put-down at 28.43 s; Felix's head and glass at 92.4 and 96.8 s; the portrait letter at Felix's mouth at 19.4 s.
    - 02 at 43.4 s; 04 and 07 at 25.5 s; 05 at 48.5 s; 09 at 2.7 and 28.4 s.
    - 13 (the glass at 61.33 s).
  - **Accepted as minor:** 03 at 25.67 s, 06 at 24.37 s and 09b at 4.33 s, all 1.6 cm or less.
  - **Renders wait for toy-cast's walk-head commit.** It restores the released films' head-follows-look on walks: 06's opening had Felix's back to the lens. Then toy-props re-checks the clean films at that hash.
  - toy-cast's order: 01 (released together with 00), 10, 13, 02, 04/07, 05, 09.
- **Walk-head fix in (f0e2b1bf, with c92c81c3, c56c8890 and 59a0b5b1), and the first renders are running (~04:15 UTC):**
  - toy-props re-checked at 5199702c with the new face-away kind: a walking actor's face turned from the lens, compared with the released film's own run.
  - **Both sides QA clean @5199702c.** They are rendering at r2 from `out/wtshow`, built at 5199702c and served by "show-release" on :5182 (logs in `out/logs/side0{4,7}-r2.log`).
  - **08 isn't clean:** at 13.47–14.1 s Felix walks to the counter with the back of his head to the lens, where live 08 has him looking back at June over his shoulder (`<M>/toy-props/final/fa08/pairs.jpg`). It goes back to toy-cast, next after 10's 33.0 s (cb0806a0).
  - **Side questions still to film at r1,** queued for QA after the live films: 01~why-quit, 03~look-inside, 05~retrain, 06~learn-values, 08~air-gap, 09~speed-limits, and 13~ai-checks-ai with 13. 11~balance and 14–18's sides come with their scenes.
- **The two sides are released at r2 (~05:20 UTC, d9392db0):**
  - Rendered at 5199702c; the director checked the contact sheets in both aspects, and the lengths match r1 (25.1 and 21.1 s).
  - The films site is deployed and all four masters return 200. 13's never-deployed r1 was moved to `out/held/book-13-r1` first, so it isn't uploaded; it stays 404.
  - The site is deployed from d9392db0, and the live bundle has both sides at r2. Verified live: asking "Has that actually happened?" in Play-along plays `book-04~real-case/r2`.
  - Phone cuts sent: `out/scenes/book-0{4~real-case,7~a-little-care}_r2_540p.mp4`.
  - **Rendering now from the same build:** 03 r3, 06 r2 and 09b r2, all QA clean @5199702c (`out/logs/book-*-r*.log`).
  - **Director's calls:**
    - 10's June walk away to the wall switch (44.3–45.1 s) is accepted as blocking.
    - 01's letter put-down: Felix's phone moves 4 cm to (0.50, −0.21), since every film it touches is re-rendered or unreleased.
    - 10's portrait door edge at 25.75–26.75 s is accepted.
    - Okafor's neck reads as a long gourd in his OTS, so the pyjama collar goes up (toy-cast).
  - **toy-camera:** 85839c0b, a single that can't clear the other actor plays as an OTS; it turns only 10's two landscape Okafor shots. 10's camera is ready; the 14 and 18 flips are next (hold each shot's side of the line).
- **06 r2 is held (~06:40 UTC):** the director's full-size review of the render (5199702c) found a hole in Felix's shirt under his collar at the back. A bright, skin-coloured, two-lobed gap shows in the close behind him at the window, 7.2–8.1 s, in both aspects (`<M>/dir/s06/land-collar-7.5.jpg`, `port-collar.jpg`). It looks like neck skin seen between d045b384's new collar band and the shirt's back neckline. The QA didn't catch it.
  - **The package is moved to `out/held/book-06-r2-collar`** (never deployed). 06 re-renders at r2 after the fix.
  - **toy-cast:** a must-fix, ahead of 01.
  - **toy-props:** a new check for skin showing through clothing, run over every back view at 5199702c. 03 r3 and 09b r2 deploy only after it clears them. The two deployed sides were checked by hand: Felix is never seen from behind there.
  - **Fixed in cd63cf1e (toy-cast, sculpt only):** the collar band now blends into the shirt behind the neck, and June's roll and Okafor's shawl were closed the same way.
- **Strobe doubles, a new must-fix class (~08:00 UTC):** the show renders 4 shutter samples a frame (`look.ts` `samples = 4`). A fast move in a close-up therefore shows 3–4 distinct copies rather than a blur, like Felix's head turn at 01 portrait 19.4 s, with three sets of brows and eyes about 20 px apart at 1080p (`<M>/toy-cast/read01f/book-01_0019.400.png`). Each step is under 1 cm, so the 3 cm jump check passes it. The fix:
  - **toy-camera:** adaptive samples per frame, from the screen-space travel of faces, hands, props and the camera across the shutter, so neighbouring sub-frames are 3 px apart or less at the output resolution (n from 4 to 24).
  - **toy-props:** a strobe QA kind, run over every film and over the renders already made.
  - **toy-cast:** a head-turn speed cap (eased, a peak of about 180–200°/s; snaps only where the script calls for one).
  - **All renders hold until the adaptive samples are in.** 03 r3 and 09b r2 deploy only if strobe clears them; the deployed sides are checked too.
- **toy-props' new checks (eeaacfb5, 5a86315b):** `--kinds skin-through` works from an ID pass and flags skin walled in by clothes or poking out of them. `--kinds strobe` flags any feature's step between sub-frames over 3 px at the output resolution, and now runs in every jump run.
  - **Strobe at 5199702c fails 03 r3** (June's head turn at 19.4 s, 22 px) **and 09b r2** (Felix's head at 3.1 and 4.3 s, 16–18 px). Both are moved to `out/held/` and re-render into the same never-deployed folders.
  - **The deployed sides strobe too:** 04~real-case's fingers at 14.5 px, and 07~a-little-care's head at 15.7 px. They re-release at r3 after the fix.
  - **Skin-through at HEAD d89988f2:**
    - 06: the opening's collar at 2.9–3.1 s (cd63cf1e fixed only the 7.5 s pose), and a sleeve crack at 1.0 s.
    - 08: Felix's elbow through his sleeve at 13.5–13.9 s.
    - 09~speed-limits: June's wrist through her cardigan sleeve at 10.5–17.1 s, plainly visible.
    - These are toy-cast's top priority, as classes. 06~learn-values' 9 px cuff sliver is accepted.
- **Full sweeps (toy-props, ~09:45 UTC; `<M>/toy-props/report-skin-strobe/strobe-table-ea20ef50.md`):**
  - **Skin-through at 5199702c:** Felix's collar shows a hole in every back view of him: 06, 08, 10 (31.3–32.9 s), 18~enforce, and 06~learn-values. There are sleeve and elbow cracks in 06, 08 and 18~enforce, and June's wrist shows in 09~speed-limits. The other 20 films are clean. The cuff cases are accepted as hands at their own cuffs (05's thumb, Okafor's fingertips).
  - **Strobe at ea20ef50:** every film is over 3 px except 06~learn-values. The worst are 06 at 41 px, 01, 05 and 07 at 28–31 px, and 09, 13, 09b and 02 at 17–21 px.
  - **New kind, snap (99ddcb98):** a single pop inside a frame, which more samples can't smooth. The worst are June's head in 16~the-number, 05 and 10 at about 49 px, and in 06 at 45 px. These go to toy-cast with the head-turn cap.
  - The camera's whole-image travel is now measured at the set behind each grid point, so 00's city flight reads 8 px instead of 47.
- **Adaptive shutter samples are in (toy-camera, 1f1e19cf):**
  - Each frame probes the shutter 5 times and picks n so that neighbouring sub-frames are at most 2.5 px apart at a 1920 px long side, with n from 4 to 24. The steady camera's averaging window is now tapered.
  - The director checked the crops at full size (`<M>/toy-camera/strobe2/crop-01p-19.400.jpg`, `crop-01l-96.400.jpg`): one smooth blur where there were 3–4 copies.
  - 0.1–12.6% of frames need more than 4 sub-frames, and the whole batch's render time goes up about 12% (~432 min).
  - **The cap goes up to 48** (the director's call), for the cabinet handles in 01's 96.4 s pan; that adds 1–2%.
  - toy-props ports the same sampler to the exterior look (00 and 20), then runs the full sweep at the final hash.
- **The 4 px rule (the director):** strobe and snap items up to 4.0 px are accepted as invisible. The 3 px target stays.
- **Released at 1f1e19cf (~03:00 UTC, site deployed from b8f920e4):** 09b r2, plus two first side films, 06~learn-values r1 and 09~speed-limits r1. All were QA clean on every kind, including strobe, snap and skin-through. The director checked the contact sheets at full size. All six masters return 200, the live bundle has them, and 09b plays from `book-09b/r2`. Phone cuts were sent.
- **Still live with strobe:** 04~real-case r2 and 07~a-little-care r2. They re-release at r3 when they pass.
- **A fourth builder, toy-cloth (2026-10-11):** it owns sculpt.ts and materials.ts (the garments), split off toy-cast because the cast was the bottleneck. It takes the skin-through sleeve, elbow and collar classes, starting from toy-cast's in-flight elbow patch. Its brief is in show-briefs.md. toy-cast keeps the acting: face and head snaps, the head-turn cap, hand speeds, then the cast for 11–19.
- **The render queue (~05:30 UTC):**
  - **Rendered at 13a5364f and reviewed at full size:** 03 r3, 03~look-inside r1, 05~retrain r1 and 08~air-gap r1. 05 r3 and 07~a-little-care r3 are rendering. All six deploy together.
  - **Next, from a second release build:** 00 r3, 01 r4 and 01~why-quit r1, QA clean @31133b65. The build is `out/wtshow2` at 31133b65, served on :5183 (launch config "show-release-2"; `.claude/launch.json` is untracked).
- **Cast and camera:**
  - **toy-cast:** eased expressions 2e5c1f88 (snaps over 4 px: 149 → 15), the head-turn cap 13b4b50a (angle-scaled at about 190°/s; no look lags its cue), and 01's box put-down 31133b65. Next come the fingers, then the look-behind class (06, 08, 10, 13).
  - **toy-camera:** the phone light on Felix in 11 (52ed619b) and 8b6c309b, with the probe now following a held prop's whole box. 11's and 12's cameras are signed off.
  - **14:** the coverage saw backs, with the master near the line. The director's call is a 0.45 m keep-off from the other actor, plus a face side widened to about 60° for near-line singles and closes. No restage, since that would need the timing re-assembled.
  - **toy-cloth:** Felix's overshirt and tee get separate closed sleeve tubes. His sleeve tore open in the bind pose, so this closes 06 and 08. The over-the-shoulder forearm flags are a QA false positive (8cb996c8).
- **Released at 13a5364f (~06:30 UTC, site deployed from 9b87fe90):** 03 r3, 05 r3, 07~a-little-care r3, and the first 03~look-inside, 05~retrain and 08~air-gap side films (r1).
  - The director reviewed every one at full size, and the lengths match the live versions.
  - All 12 masters return 200. 03 r3's portrait read 404 straight after the deploy, then 200 on a retest, which was propagation.
  - The live bundle has all six, and 05 plays from `book-05/r3`.
  - Small cloth-through items shipped by the director's call: Felix's tee speck (6–10 px) in 03 and 05, already gone at ebe36c52.
- **cloth-through (toy-props 7ebb5d22, with the `part` attribute support in 224c7f9e):** it catches an undershirt showing through the outer layer. At ebe36c52 it finds June's cardigan notch in 01 (28.5–36.3 s, shipped in 01 r4), 13's tee through the cardigan at 2.1–2.4 s, 10's tee at Felix's neck, and small June cardigan items in 06, 06~learn-values, 08, 09, 09b, 09~speed-limits, 10 and 14~warning. All are with toy-cloth. 18 films are cloth clean.
- **06 and 08 were held:** in a08ec1df the sleeve tube showed through the shoulder stub as a darker band on Felix's swinging arm (08 at 13.5–14 s). Fixed in 79a8b9b5 (Felix's sleeves) and 3aea09c5 (June's cardigan tubes). Both films are QA clean @c0669e71; the director accepted 08's few-px cardigan crease. **They're rendering at r2 from `out/wtshow` at c0669e71 on :5182.**
- **Released at 31133b65 (~08:05 UTC, site deployed from de3e19c3):** 00 r3 and 01 r4 together, plus the first 01~why-quit side film (r1). The director reviewed them at full size; the lengths match (44.1 and 108.5 s), and the cut from 00 into 01 still matches. All six masters return 200, the live bundle has them, and 01 plays from `book-01/r4`. Phone cuts sent. **The custom overture becomes 00 r4.**
- **Released (~11:00 UTC, site deployed from ef4938f7):** 06 r2 and 08 r2 at c0669e71, and 04 r3 and 04~real-case r3 at 5dfb9a6c. The director reviewed them at full size and the lengths match. All eight masters return 200, and 06 plays from `book-06/r2`.
- **09 r2 is rendering** at 9f849ebd (QA clean): the spoon fixed in 518fdc84, the table push in 2293a465.
- **13's blocking change (the director, f40060db):** `@do JUNE go lamp-switch 2.4` before the switch, with the timing re-assembled from cached clips (0 credits). The lines are unchanged and the later events' src lines are +1. The body's turn round the chair drops to 3.4–3.9 rad/s.
- **Load:** the machine reached load 560 on 10 cores, with nine headless jobs at once. The rule now is one headless job per builder at a time, `--workers` 2 or fewer, in the foreground. Release renders keep 3 workers.
- **09 r2 released (~11:10 UTC, site deployed from 7cb4ea3e).** Phone cut sent.
- **02 r2 and 07 r2 are rendering** at 7cb4ea3e (QA clean) from `out/wtshow2` on :5183. toy-cast's seated-spread fix ec36c61f cleared the sawtooth, and 7cb4ea3e fixed 10's elbows. **These are the last two live films on the old renders.** Once they deploy, every live film has passed every check.
- **toy-camera:**
  - eb6455ec pins 01~why-quit and fixes the side films' masters, which had been read under the parent's id.
  - Every re-release matches its pins.
  - 6f82de6c: whole heads in the unreleased portrait wides (34 wides; 0 in released films).
  - 4f1148e9: a push reads each sub-frame's own moment (no judder).
  - 16's camera is signed off; 17 is next.
- **toy-cloth:** 7cc56ee3, the shoulder now runs on into the sleeve, with the edge across the upper arm gone. (a) June's top between her sleeve and the open cardigan front is accepted as a true view. (b) Felix's tee at 10's neck is next.
- **02 r2 and 07 r2 released (~13:30 UTC, site deployed from dca53c81). Every live film now passes every check.** Phone cuts sent.
  - Live: 00 r3, 01 r4, 02 r2, 03 r3, 04 r3, 05 r3, 06 r2, 07 r2, 08 r2, 09 r2 and 09b r2.
  - Live sides: 01~why-quit r1, 03~look-inside r1, 04~real-case r3, 05~retrain r1, 06~learn-values r1, 07~a-little-care r3, 08~air-gap r1 and 09~speed-limits r1.
- **11 r2 and 11~balance r1 released (~14:20 UTC, site deployed from 7ca43bcd).** 11 is the first new scene in the toy style since 09b. Phone cuts sent.
- **10 r1 is re-rendering at b9a63c3a with Okafor's new robe** (QA clean), from `out/wtshow2` on :5183. toy-cloth's d54a9b57 and b9a63c3a give separate sleeve tubes, a skirt drawn in only where his hands hang, a belt that wraps and gathers the robe, and the plaid gap gone. The earlier 284cc5a5 render (old robe, never deployed) is kept in `out/held/book-10-r1-oldrobe`.
- **13 r1 and 13~ai-checks-ai r1 released (~18:30 UTC, site deployed from 03458590).** Phone cuts sent. toy-camera pins them.
- **10 r1 is rendering at 5c8b7636.** That's the third robe pass: in toy-cloth's 5c8b7636 the wrap crosses the chest, so the rounded lobes above the belt no longer read as a bust. The b9a63c3a render is held in `out/held/book-10-r1-lobes`. 10 is QA clean @5c8b7636.
- **10 r1 released (~21:00 UTC, site deployed from a4f305c0).** Both masters return 200, the live bundle has `"book-10":\`r1\``, and the phone cut was sent. Every scene from 00 to 13 is now live except 12, which still plays as a radio play.
- **toy-cast: 14–19 and their sides are cast ready @a408ecca** (cbad9cf9..a408ecca): the carry's clearance at the landing (16's 1.20 s snap), the lap-to-table arc, standing feet before a walk, seated reach through the sit's end, the kettle carried by its handle and clear of the counter, the standing bend to the hob, walk step stretches (the hip dip), the chair side-step (15) and the face-down page (19). Cast QA counts: 14 11 → 3, 15 → 2 (off screen), 16 7 → 1. Left: 1.0–1.9 cm contacts (the kettle handle against the forearm, with toy-props; the laptop replay in 16~the-number; Felix's arm on his phone in 19), an off-screen 3.4 cm lap hand under the table in 15 at 13.87 s, and camera-side face-point steps in 14 and 18 (with toy-camera). Next for toy-cast: 12's cast, then 13's chair corner.
- **Disk: 33 GB free** at 21:00 UTC. Each release is about 1–2 GB. Check before each chain.
- **16 r1 released (~23:00 UTC, site deployed from 4d2865dc).** Rendered at a8507bc3, after toy-props' df39fe3b kettle grip: June's fingers now show over the handle. Both masters return 200, the live bundle has it, and the phone cut was sent. The a408ecca render was stopped for the grip. 16's camera has no tangent cost (fb7e19e9 came after it); toy-camera pins it.
  - June's singles were checked for a line cross (toy-camera's geometry at 9.9 s): the camera is on the right side, and her head and eyes aim at Felix. The cross-eyed read in three-quarter closes comes from per-eye convergence plus the socket splay. toy-cast's fix makes the eyes parallel (EYE_AIM converge 0, splay 0) and is approved; it lands after a QA. All films get the new eyes in a later re-release batch.
- **The final QA at 05609783 and 4d2865dc (toy-props):**
  - **Clean:** 14 and 14~warning (camera items only), 15, 15~the-cures, 16, 17~china, 18~enforce, and 12 (camera items only).
  - **Accepted by the director:** the face-away whitelists for 14 (June from the stove) and 15 (Felix to the kettle), 17's letter at Felix's face, and the cuff patterns.
  - **Open:**
    - 16~the-number: June's hand 1.1 cm into the laptop at 0.4–0.75 s. It's rendering, and the director judges it at full size.
    - 17: June at 7% of Felix's single at 34.25 s, one sample (toy-camera).
    - 18: Felix's face pops 5.2 cm between frames in portrait at 5.23 and 56.23 s. The eye-line cheat's own camera flips; it's a must-fix for toy-camera.
    - 19: Felix's forearm 1 cm into his phone at 37.5 s, judged in the render.
- **toy-camera:** 10 pinned (e86bcbbc); the tangent cost committed (fb7e19e9: 14, 14~warning, 15, 16 portrait, 18, 18~enforce and 19 moved, all neutral or better). It's on the 14 sign-off next, then the cheat-camera flip.
- **toy-cast:** 13's chair corner is left as released (a gait time-warp isn't worth it). Next: the parallel eyes, then an appeal pass (anticipation, overlapping action, follow-through settles, speed graphs; the user's link to a motion-design article), prototyped on one scene with nothing committed until the director has seen it.
- **The scene score (the user, 2026-10-11): written in code instead of Suno, and every download approved.** The toolchain is outside the repo in `~/.local/share/iabied-score/`: sfizz built from source, a Python venv, and six free libraries (3.4 GB: Salamander piano, Sneakybass, Bigcat cello, Smolken bass, VSCO 2 CE, VCSL). A new builder, `show-score`, is briefed in show-briefs.md. Its first job is cue A "midnight-kitchen" under 02, delivered as the cue alone, 02 r2 re-muxed, and a phone cut for the user.
- **Score test sent to the user (2026-10-12 ~00:00 UTC):** cue A under 02, as mix A at the brief's level and mix B with the score 3 dB louder (`out/score-test/`), plus the theme alone. The director leans to B, since at A the room tone masks the score on phones. Waiting on the user's choice. show-score commits its tools and goes on to cues F (the-kettle) and C (small-hours).
- **ALL RENDERS HELD (2026-10-12 ~00:10 UTC): white eyes.** In 14 r1 at 818cc0a2, Felix's irises turn fully out of sight when he looks far to the side (1.0, 13.2 and 35.6 s; stills in `<M>/dir/r14/`). The partial renders of 14 and 17 were stopped, and the 14~warning, 15, 15~the-cures, 17~china, 18, 18~enforce, 12 r2 and 19 queues were cancelled.
  - toy-cast is checking whether the parallel eyes (901553d0) cause it, and adding a turn limit, so an eye stops before its iris passes the lid and the head takes the rest.
  - toy-props is adding an `iris-hidden` QA kind and checking the live films for it.
  - When the fix lands, re-render everything from that hash. Every film from 12 to 19 is camera ready and QA clean apart from this (19 at ccc743a0, with SKIN_DAWN lifting June's dawn key).
- **The fix: 262265a4 (EYE_TURN, toy-cast).** An eye turns at most 0.35 rad in its socket, and the head takes the rest. Each eye turns for the camera that draws it. iris-hidden is 0 over 00, 01, 12–19 and their sides, and jump/strobe/snap are unchanged.
  - Two framings follow the bigger head turn, and the director accepted both with no pin: 14~warning's portrait June close (she reads three-quarter where she was near-profile behind her hair) and 15's June close (5 cm).
  - **Renders restarted 2026-10-12 ~09:22 UTC at 262265a4.** Queue A on :5182 (`out/wtshow`): 14, 14~warning, 15, 15~the-cures, 17~china. Queue B on :5183 (`out/wtshow2`): 17, 18, 18~enforce, 12 r2, 19. All are r1 except 12 r2, and every folder was 404 on the films site. Logs: `out/logs/rel-<id>-<rev>.log`. Queue scripts: `<M>/q2622{a,b}.sh`.
  - Release each one only after toy-props' full QA at 262265a4 (running) and a full-size review.
  - The old white-eye 14 render is kept for show-score's cue F test at `out/held/book-14_818cc0a2_whiteeyes_1920x1080.mp4`.
- **Released at 262265a4 (2026-10-12):** 14 r1, 14~warning r1, 15 r1 and 17 r1, each with both masters at 200, the bundle entry, and the phone cut sent. toy-camera pins each one with the five rules (whole, next, fx, cheat, room) plus otsHold, checked by `tools/finaldiff.sh`.
  - 17's portrait pass hung for 80 minutes at frame 180, with the workers idle. It was killed and re-run alone. The monitor now flags any render log silent for 15 minutes.
- **June's chin-hump (toy-cast, classT, pending commit):** while a character talks, a rest change toward chin-on-hand lifted the hand 4–9 cm to the chest for about 0.6 s. 1518f61b's LAP_ARC made it bigger. It's in 14, 15, 16, 17, 17~china, 18, 18~enforce and 19; 12, 14~warning and 15~the-cures don't have it. The fix restores the release behaviour (the hand slides onto the table).
  - 18 was stopped 3 minutes in. The queues are now `<M>/q3a.sh` (15~the-cures at 262265a4, then 17~china and 19) and `<M>/q3b.sh` (12 r2 at 262265a4, then 18 and 18~enforce). Each waits for `<M>/fixhash.txt` (write the fix's hash there), then rebuilds its worktree at that hash and checks the served build.
  - 14, 15, 16 and 17 get the fix in the re-release batch.
- **00→01 cut (toy-camera, 81fa8645):** a stray scratch file pinned 00's master from r1, so the cheat turned Felix away at 00's end. The wrapped master now always wins. The table generator is to read an explicit checked-in list.
- **Every book scene from 00 to 19 now has a film (2026-10-12 ~13:50 UTC).** At bf057767, with the eye fix and the chin-hump fix: 17~china, 18, 18~enforce and 19 r1. Earlier, at 262265a4: 12 r2, 14, 14~warning, 15, 15~the-cures and 17 r1. Each one was reviewed at full size, deployed and verified, its phone cut sent, and its cameras pinned by toy-camera (finaldiff showed 0 cameras moved). Only book-20 (the curtain call) waits, on its music.
  - Release steps now go through `<M>/release.sh <id> <rev>`. It retries the films deploy and deploys the site only once both masters return 200. 18's first films deploy failed on Cloudflare ("Failed to publish your Function"), and the old chain still deployed the site, so 18 pointed at a 404 for about 5 minutes.
- **THE RE-RELEASE BATCH IS RENDERING (2026-10-12 ~15:30 UTC) at 83b9c6ff:** all 36 live films, each at its next unused revision (`<M>/batch-revs.txt`; every one was 404 on the films site).
  - What it carries:
    - 262265a4 EYE_TURN and bf057767 classT (the cast)
    - 83b9c6ff: the acting pass (CARRY_ARC, SETTLE, SIT_SETTLE, STAND_ANTIC, LAG for the head and arms (the body's is 0), GLANCE cheated to the lens, and LAP_ARC only for lap hands)
    - 39e32742: 11's phone
    - 24b31859 and 53609841: the coats
    - 057c7706: 01's insert at r4 framing
    - 81fa8645: the 00→01 cut
  - The queues are `<M>/qbatch{a,b}.sh` on :5182 and :5183, in priority order: 01, 00, then the main scenes, the sides, 14/15/17, then 12/18/19 and the rest. An existing folder is skipped.
  - **To release:** wait for toy-props' one-line QA clear per film, review one sheet at full size, then `<M>/release-multi.sh id:rev ...`. It sets the entries, runs tsc, commits, deploys films and site with checks, and makes the phone cuts. Send the phone cuts. toy-camera's finaldiff of all 36 pins at 83b9c6ff is running.
  - 00 goes to r4, so the user's custom Suno overture will take r5; update the comment in scene-films.ts.
  - The user got the acting before/after (15 and 16 chunks) and cue F's test.
  - Not in the batch: the from-behind eye (toy-cast's wt4 prototype, not working yet; a later pass) and 01's box let-go (1 cm).
- **The re-release batch, as planned** (every live film, after toy-props' sweep): the eye fix; toy-cast's appeal pass (CARRY_ARC, SETTLE, SIT_SETTLE, STAND_ANTIC, LAG, slow in/out, and GLANCE with a cheat to the lens; being revised); the chin-hump fix; the from-behind eye; 01's forearm at 36.5 s; 11's phone in the forearm; the coats' hems; and 01's insert at r4 framing (057c7706).
- **The re-release batch (toy-camera):** released films keep their framing. The pins hold, the parallel eyes move no camera, and the cheat-camera fix runs only for unpinned plans. One batch will carry the new eyes, the acting pass if approved, and the score.
- **13 r1 and 13~ai-checks-ai r1 (done):** rendered at 3aeb7edf from `out/wtshow` on :5182.
  - toy-camera's 3aeb7edf adds FOLLOW_NEXT: a follow's last second hands the frame to the next subject, so 13's portrait opening no longer cuts mid-pan on the new walk.
  - June's walk to the switch is whitelisted, as in 10.
  - The stale held 13 r1 package, rendered before every fix and never deployed, was deleted. It's rebuildable from git.
- **Set changes (toy-props):** 6e20c404 moves the stove mark nearer, and the hob's front burners to a real 17 cm in. 5953589a gives Felix his own hob spot in 15. Continuity: the kettle sits 10 cm further forward on the hob than in the released films.
- **toy-cloth:** 81bd7256 (the ear bowls) and 4b9bd59c (the finger grooves). Felix's grey ear disc and knuckle streaks came from the baked occlusion.
- **toy-props 5303d0d0:** from 17, the kettle is back on the hob. No table spot kept it out of June's closes.
- **Calls on 18:**
  - toy-camera's c9cc4cac fixes the grey-hour skin.
  - The leaf "hat" on Felix's head gets a planner background-tangent cost.
  - toy-props moves the kettle's rest spot in 17 and 18 away from June's place.
- **Note for the user:** `out/` (50 GB of renders and builds) isn't excluded from Dropbox. Its syncing likely adds to the load. Excluding it would also remove it from Dropbox's cloud copy, so that's the user's call.
- **What blocks the unreleased films:**
  - 10: June's fingers jitter at 49.0 s (toy-cast), and Felix's tee crescent (toy-cloth).
  - 13: the look-behind commit with the new walk (toy-cast), then "13 ready" (toy-camera).
  - 11: QA clean @9f849ebd; it renders at a hash that has the whole-heads wides (6f82de6c or later), after a re-check.
  - 12: the doorway eye-line (toy-cast), then the look-room rule (toy-camera).
  - 14–19: the cast lists and camera sign-offs (16 is signed off).
- **Next renders, as each film passes:**
  - 06 r2, 08 r2, 03 r3, 03~look-inside, 05~retrain and 08~air-gap, which wait on snaps and skin;
  - the two sides at r3;
  - 01 with 00 r3, then 02, 04, 05, 07, 09, 10 and 13.
  - **Also accepted:** 08 QA clean @bcea172d (Felix's walk look restored). Five new sides are clean @bcea172d: 03~look-inside, 05~retrain, 06~learn-values, 08~air-gap and 09~speed-limits. Okafor's neck is fixed (0a487036). June's table spot moves to z −0.58 (6f6cc03b), which changes only 01, 14 and 16. The phone moves to (0.46, −0.21) (f3b8f2fb).

**STATE AT THE WEEKLY CUTOFF (director, 2026-10-09 ~14:50 UTC, weekly 100%). Read this first.**
- **Live films (src/show/scene-films.ts):** 00 r2, 01 r3, 02 r1, 03 r2, 04 r2, 05 r2, 06 r1, 07 r1, 08 r1, 09 r1, 09b r1, plus the side films 04~real-case r1 and 07~a-little-care r1. Act I is complete. book-20 is on HOLD (custom Suno track); the custom overture comes as 00 r4 (00 r3 is the re-release).
- **13 r1 rendered (4b6820c3) but is HELD.** Its portrait opening has a double image at 2.3–2.9 s: two lamps, two laptops, and June translucent at the left edge, as if a crossfade or blend between two cameras. Landscape and the rest are clean. toy-scenes is to find the cause, fix it, and add a QA check for doubled frames over 01–13 (released films too). Then render **13 r2** (with 8fdd744b's stepped turns) and **10 r1** together from one fresh HEAD build. Don't add `'book-13': 'r1'`.
- **10: reviewed, not passed.** Script fix c095c9ff: Felix turns to June after shutting the door (the close at 35.9 s saw his back); June's switch plays `@shot now wide`. Sent to toy-scenes:
  1. Keep Felix's head to a sliver in Okafor's singles (4.2/10.5/22.0/27.6 s; now about 30%).
  2. Planner bug: an over-the-shoulder whose partner has exited. It must fall back to a single.
  3. Lamp-off skin (10 from 47 s, 13's dark opening). Faces read as a deeper skin tone: add a cool fill so the lit cheek is about 60–70% of its lamp-on value, keeping the hue and sibling parity.
  4. Cheap fixes for the coats in the opening wide and the door edge.
  Update: (2) a321355a and (3) 12c487bf are done (lamp-off cheeks about two-thirds of lamp-on, same hue). The coats and the door edge are accepted as they are. For (1), the director chose `half` at about 0.62 (65°), adding door-handle +15 cm in z if that's not enough. The 35.88 close needs a planner fix: plan from where the face points through the line after a `look`.
  **10 passed director review** (b10-r4, p15): the door at 65° (3b9780ac), Felix's hand riding the edge (3607d833), Felix faces June after the door (492c782c, so the 35.88 close sees him), the lamp-off skin fill. Waiting on toy-scenes: (1) the regression pass for 8fdd744b (big standing turns stepped in two half-turns) over 01–09b and 13; (2) Felix's close 0.32 vs June 0.36 (11%), if it's a one-line fix; then "10 ready".
  Then render 10 r1. Then 11, 12, 14…19 with toy-props' per-scene lists (toy-props.md). Side questions still to film: 01~why-quit, 03~look-inside, 05~retrain, 06~learn-values.
- **Engine features added this session:** `@shot now <spec>` (a gap cut), trailing `@beat`s hold the scene open, `switch lamp` at the wall (`lamp-switch` mark), `open door half`, side films (clip ids in scene-films), the iPhone seek fix (seekFilm/filmTime).
- **Release base:** show-release preview on :5182 serving out/wtshow/dist (`bash render/show-release.sh worktree HEAD`); never rebuild during a render. Check disk first. zsh doesn't word-split variables.
- **Resume:** the scheduled task `iabied-show-resume` fires 2026-10-12 10:07 UTC (heartbeat check, then this file, then relaunch both builders on Opus from show-briefs.md and their notes).

**Director (the main session, 2026-10-09 ~01:25 UTC; the 5-hour window reset at 00:10, next 05:10; weekly 70%, resets 2026-10-12 10:00 UTC):**
- The user: keep going until the 5-hour window hits 95%, then continue after it resets; **use the weekly limit fully, to 100%** (the user, 2026-10-09 04:05 UTC; no 90% pause, no reserve). Two builders cost about 2% weekly an hour. toy-props now runs ahead of toy-scenes on the set side (07 → 10) so neither idles.
- Builders relaunched on Opus: toy-scenes at 23:45 UTC, toy-props at 00:35 UTC.
- **04 passed** (sheets `<M>/toy-scenes/b04-r4/{land,port}/`, QA 0 by both builders; 44e5650e, ab9f0b2d). The skin parity is done (0165d436: the pendant aims toward Felix, now modelled), and so is the overture cut (591bfcdd WRAPPED_MASTER, f85981a3 the rest pose): June and Felix within 10% everywhere measured.
- **Rendering from 3ed45182** (the 5181 build): 04 r1, then 01 r2 (the parity, and the portrait over-the-shoulders become three-quarter singles), then 00 r2 (the cut's skin match; still the current medley). One background chain; logs in `out/scenes/rel-{04r1,01r2,00r2}.log`. Check `pgrep -fl "render.ts --video"` before re-running any of them. Then add `'book-04': 'r1'`, `'book-01': 'r2'` and `'book-00': 'r2'`, deploy films and the site, and verify.
- **04 r1 is released (02:15 UTC):** films deployed, site deployed from b84e763e, both master playlists 200, the live bundle has `book-04: r1`, it plays at `#/show/book-04` (50.9 s), phone cut `out/scenes/book-04_r1_540p.mp4` (6.1 MB) sent.
- **Phone seek fix live (e35ed68f):** on iPhone, Safari's own HLS player left a seek made at readyState 1 (Resume, the switch to the portrait cut) pending for good, so the film played while the clock and the scrub bar froze. `seekFilm`/`filmTime` in `src/site/Player.tsx` wait for `loadeddata` and skip no-op seeks. Reproduced and verified in the iOS simulator's Safari (Resume, then a scrub tap to 1:58, both advancing), and on desktop.
- **The disk filled up (02:00 UTC)** mid-render: the Mac's 1.8 TB is almost all the user's own data, so 01 r2 died with ENOSPC. I cleared the temp scratch (the user OK'd it); ~16 GB free after. **Check `df -h /System/Volumes/Data` before a render chain** (each scene is ~1–2 GB with HLS). 01 r2 and 00 r2 are re-rendering from the same 3ed45182 build (`out/scenes/rel-{01r2,00r2}.log`).
- **00 r2 and 01 r2 are released (03:30 UTC, ab57b1db):** the cut checked from the renders' own frames in both aspects (framing, light, skin match; only June's box changes angle at the cut, relayed as polish for r3). Streams 200, site deployed from ab57b1db, the live bundle has `book-00: r2`, `book-01: r2`, and 01 plays from its r2 stream. Phone cuts `out/scenes/book-0{0,1}_r2_540p.mp4` sent. The custom Suno overture becomes 00 r3.
- **05 r1 is released (03:50 UTC):** rendered from f22e3250 (the show-release build on :5182), streams 200 (the portrait playlist was 404 for a few seconds after the upload, then 200), site deployed from bf6a2f0e, the live bundle has `book-05: r1`, it plays (66.3 s), phone cut `out/scenes/book-05_r1_540p.mp4` (8 MB) sent.
- **06:** restaged by the director (8935cf1f): June and Felix turn to each other at 15.63 s, after the homework insert, so the room-side cameras see both faces; June turns back to the star at 36.83 s. Portrait passes per toy-scenes (b06-r3). The landscape singles need the window spots about 1.0 m apart (now 0.68 m), relayed to toy-props; then toy-scenes re-plans the landscape. toy-scenes is also doing the bright-edge wedge class fix (June's singles in 03 and 05).
- toy-props moved the plate to (0.30, −0.27) and the mug to (0.13, −0.33) (505f898a): 04's forearm-in-mug is gone (QA 0). That's after 04 r1 and 05's build, so it lands from 06 on (the mug may move between scenes).
- **08 r1 is released (12:30 UTC): Act I is complete as films** (00–09b). From d05df7ae, streams 200 (landscape 404 for a few seconds), site deployed from 6a18fe00, plays (45.5 s), phone cut sent. Next: 10 (the wall switch is in, 1d76b9eb, and cast QA is 0; the door's `ajar` goes from 25° to about 50° on the set side so Okafor can be seen past Felix, then toy-scenes re-plans the porch coverage away from the coats), 13 (cast QA 0; camera and sheets next), then 11–19.
- **09 and 09b r1 are released (12:00 UTC):** from 31d9c79f, streams 200, site deployed from edea0fa1, 09 plays (34.1 s), phone cuts sent. 08 r1 renders next from a fresh HEAD build (queued; `out/scenes/rel-08r1.log`).
- **01 r3 is released (11:15 UTC):** from 2be64288, streams 200, site deployed from 82639acc, plays (108.5 s), phone cut sent. **08, 09, 09b** reviewed: four notes back to toy-scenes (08 portrait two-shots, 08 Felix 3.96 s skin, the mic pose; 08's walk to the counter is now on a wide, 53c5e48a), then release them together. **The lamp is switched at the wall** beside the hall doorway (a58067f6): no cord high enough to clear faces was in reach, even standing at the table's corner. `switch lamp` walks to a `lamp-switch` mark (toy-props is adding it); 10 and 13 send June there and back. The cord is decoration again, its bead at about (−0.25, 1.6, −0.07), the released films' spot (a15f4885). **09 and 09b r1 are rendering** from 31d9c79f; 08 releases after its bead check.
- **The weekly limit (90% at 09:55 UTC) will run out around 15:00 UTC today; work stops until 2026-10-12 10:00 UTC.** The scheduled task `iabied-show-resume` is re-armed for 2026-10-12 10:07 UTC with a current, self-contained prompt (heartbeat check, then this file). **01 r3** is rendering from 2be64288 (`out/scenes/rel-01r3.log`; the box put-down is clean after d526b904, QA 4 self-contacts); release it with the usual steps when it's packaged.
- **The first side-question films are released (08:40 UTC):** `book-04~real-case` and `book-07~a-little-care` r1 (scene-films keys are clip ids; the player plays a side's film when one exists, since 66d6c501). Verified live: asking the side in Play-along plays its film. Next sides: 01~why-quit (the box blob), 03~look-inside (the sandwich sliver, laptop back, bead), 05~retrain (minor slivers), 06~learn-values (the slotOf tie): toy-scenes items, then render.
- **07 r1 is released (08:10 UTC):** from eb128b82, streams 200, site deployed from 03703399, plays (43.7 s), phone cut sent.
- **03, 04 and 05 r2 are released (07:40 UTC):** from eb128b82 (the wedge fix, and the plate and mug layout); streams 200 (04's portrait playlist was 404 for a few seconds after the upload), site deployed from 26e3c921. Live map: 00 r2, 01 r2, 02 r1, 03 r2, 04 r2, 05 r2, 06 r1. No phone cuts sent for these polish r2s. 07 r1 is rendering, then the first side films, 04~real-case and 07~a-little-care (the player supports side films since 66d6c501). **01 r3** is waiting on toy-scenes (QA 32 → 8) and toy-props' table-spot and box move.
- **06 r1 is released (06:05 UTC):** rendered from eb128b82 (show-release on :5182), streams 200, site deployed from 0f34af91, plays (40.4 s), phone cut `out/scenes/book-06_r1_540p.mp4` sent. 03/04/05 r2 are rendering from the same build, then 07 r1 (07 passed, b07-r1). **Don't rebuild out/wtshow until that queue is done.**
- **06 passed** (toy-scenes' b06-r5; QA 0). The wedge class fix is in (6d155156, 36e123c7): singles frame the other character's held props out. **Next release batch:** once toy-props puts the lamp bead back to ~1.6 m (the switch becomes a half-rise; at 1.36 m it showed in table singles), build HEAD and render 06 r1, then 03 r2, 04 r2 and 05 r2 (the wedge fix, plus the plate and mug layout, so 03–06 match).
- **Engine: `@shot now <spec>` (68381986)** cuts where it sits in a gap and holds through its subject's next line. Used in 11 (the chime, Felix's close at 42.06 s), 12 (the look down the hall, 46.91 s) and 13 (the melted ice, 60.93 s). 13 also sits Felix back down on June's "Work the first time…" so the glass is in reach. 09b is restaged (to the door, to each other, then the blackout; 5.9 s), and the assembler now counts trailing beats (1fe0ad45).
- toy-props ran ahead on the set side: 07–13 done (fixes in 09, 09b, 10, 11); it's going on through 19. Its "for toy-scenes" lists are in its note. toy-scenes goes on with 07 → 10.
- The freezer now opens 45° (8a62f192). toy-props is moving the plate within Felix's reach (the 04 sandwich jumps 45 cm onto it, off camera), then it idles until it's asked for an independent QA. toy-scenes is on 05 (the freezer push-close and the fridge turn), then 06 (`slotOf` name order, foot slides).

**Handover from the scheduled-run director (2026-10-08 ~21:15 UTC):** it saw the main session directing and stood down (its session-local resume is cancelled; the `iabied-show-resume` task stays disabled, its SKILL.md current). In its last steps it released **book-03 r1** in full: films deployed (`7f550507`), site deployed (from cf1cd0ac), both master playlists 200, the live bundle has `book-03: r1`, the film plays at `#/show/book-03` (55.6 s), phone cut `out/scenes/book-03_r1_540p.mp4` (6.7 MB, sent to the user). It also removed the duplicate `book-03` key in `scene-films.ts` (dff18e3d; tsc was failing on it). Both builders (toy-scenes at 04, toy-props idle) are stopped, with current notes; relaunch them on Opus from `docs/progress/show-briefs.md`.

**Director (the main session, 2026-10-08 ~21:10 UTC):**
- **book-00 r1 (the overture) and book-03 r1 are released** (b277b297; site deployed from b277b297, with the seek-bar fix). The user lifted the overture's hold ("the overture is already in the website, so you might as well put the film there"); it has the current medley, and the custom Suno overture will be r2. **book-20 stays on HOLD** (the user named only the overture). All 184 stream files of 00 and 03 return 200; both films play live; phone cuts `out/scenes/book-{00,03}_r1_540p.mp4` sent.
  - Lesson: never start a second render of a scene while one may still be running (both write the same mp4s, tmp frames and HLS folder). The first 00 render only looked dead (slow at the kitchen transition; a `ps | grep … | head` was cut off by app processes); its late HLS rewrite made the first wrangler upload miss the portrait folder. Check with `pgrep -fl "render.ts --video book-NN"`.
- **Seek bars fixed** (80828bc0): after a click the show's bar kept seeking on every mouse move (the chrome's `onPointerUp` stopPropagation kept pointerup from the window listener). `src/site/drag-seek.ts` captures the pointer; both the show's and the songs' bars use it. Verified in the browser: a click seeks once, a drag follows and stops on release.
- **Model rule:** always the newest Opus (now Opus 5.5) for every session and builder, `model: "opus"` on Agent calls (`~/.claude/CLAUDE.md`, `CLAUDE_CODE_SUBAGENT_MODEL=opus`).
- **Open (toy-scenes): June at the door vs Felix under the lamp** at 01's first frame (and the overture's last): June's cheek reads deep brown (linear Y ~0.11) and Felix's pale peach (~0.27, desaturated), so in that wide they read as different skin tones again. At the table they match (03). Bring a face off the lamp in the same frame within parity, and keep lamp-lit skin from washing out to pale peach; then 00/01 r2.
- **Polish (03):** June's landscape singles (25–50 s) keep Felix's lamp-lit sandwich as a bright wedge at the right edge.


**Wrap-up (director, 2026-10-08 ~20:25 UTC, the 5-hour window at ~72%; resets 00:10 UTC):**
- **Model rule (the user, 2026-10-08): always Opus 5.5, never Fable.** Relaunch both builders with `model: "opus"` on the Agent call (the 2026-10-08 evening builders ran on Fable).
- toy-scenes was told to wrap up at the start of 04 (its note says where 04 stands); toy-props was asked for 03's QA and stops after it.
- **02 r1 is released** (4c95b914; streams, site and phone cut done). **03 is next:** `bash render/show-release.sh worktree HEAD <the 5181 folder>`, then `bash render/scene.sh book-03 r1 http://127.0.0.1:5181 3`, then the same deploy steps. QA on 03 and its side is 0 issues (toy-props).
- toy-scenes stopped at 04 (QA 4 issues: the sandwich put-down inside the forearm at 30.0 s, the thigh into the table at the sit 1.9–2.5 s, feet touching at 1.88, a foot slide at 3.88; see its note).
- The resume: the scheduled task `iabied-show-resume` could not be re-armed from the unattended run (the scheduled-tasks tools need a person's approval); its SKILL.md is updated to the current state, so "Run now" (or re-arming it) resumes correctly. A session-local one-shot also fires at 00:17 UTC if this app session is still open.

**State (director session resumed 19:20 UTC):**
- **book-01 r1 is released and verified live** (both master playlists 200, the live bundle has `book-01: r1`, the phone cut was sent).
- **book-02 passed (director, on the release build at 53fd4cd9):** parity within about 10% and the same hue (bf564676), the phone put-down physically right (0ae2f236), QA 0 issues (toy-props' re-run too). **Rendering for release** from the 5181 build (`out/scenes/release-02-r1.log`); if a session resumes mid-way, check `out/films-site/book-02/r1`, else re-run `bash render/scene.sh book-02 r1 http://127.0.0.1:5181 3` after `bash render/show-release.sh worktree 53fd4cd9 <the folder 5181 serves>`.
- **book-03 passed (director, from toy-scenes' r3 sheets):** cameras never inside SOLIDS (f0edd938; the black OTS gone), portrait headroom checked at full size, parity at the counter. **Release it next** from HEAD (73bfff5b or later), batched with 02's deploy.
- **13:** the lamp's switch-on now plays (73bfff5b, a beat before the pull). toy-props' cord pull is in (f31c2fc6); the QA judges lamp changes like doors.
- ~~book-02 is held for two toy-scenes fixes~~ (done; kept for the record) (director's check at full size from 1a0065b5, stills in the director scratchpad `dir/b02/`):
  1. Skin parity: June's cheeks measure about 50% brighter than Felix's under the same lamp (median linear Y 0.54–0.59 vs 0.35–0.38 in the 20.8 s and 33.2 s closes; foreheads match at 0.68 vs 0.65), and pinker. EXPOSE's parity key overshoots on her camera-side cheeks. Target: within 10%, same hue.
  2. The phone put-down (14.1–14.9 s, on camera in Felix's single): the phone disappears into his forearm from 14.2 to 14.7 s and pops out onto the table at 14.8 s; the hand sweeps through the table top.
  Everything else in 02 passes: framing in both aspects, portrait closes sized by height with headroom, lids open, the acting on the tags.
- **Builders relaunched 19:20 UTC** from `docs/progress/show-briefs.md`: `toy-scenes` (02's two fixes, then 03 with its black OTS and dark Felix, then 04…19 in order, one scene per turn) and `toy-props` (props-and-states audit of 02–20 and the sides, the night-passing sheet, the 06 window slots, the obstacle footprints, independent QA per released scene).
- **Engine batch (director, 9dd6726c):** `@do NAME switch lamp off|on` (the lamp by its cord, `since`/`by` like an opening; 10 and 13 use it), beats in a gap push the staging after them (assemble.ts), `@shot insert homework` in 06, 12's put-down at 0.8 s, 15's walk at 0.4 s, 05's spoon in Felix's left hand; those scenes re-timed from the cache (no credits). toy-scenes adds the hand on the cord and the fixed-prop insert; toy-props the cord pull.
- **toy-props' first turn (87465de3, b0c55192):** the props-and-states audit (in its note), the freezer door at 57° so the push-close lands, the spoon in the carton, the window slots 0.68 m apart, `SOLIDS`/`insideSolid` in set-layout for the camera, the moon crossing the window through the night. Night sheet approved (`<M>/toy-props/night-sheet-r2.jpg`).
- **book-00 and book-20: HOLD** (custom Suno tracks; `docs/show-music.md` §1). toy-props' r2 previews are complete in the previous session's scratchpad (`toy-props/book-{00,20}-preview-960x540-r2.mp4`). The 00 → 01 cut now matches (57ba8786: Felix looks up at June over the overture's last 1.5 s). Open for 00's re-render: in the exterior look Felix's face is over-exposed next to 01's first frame (toy-props, exterior/look.ts).

**Steps (for a session that resumes mid-way):**
1. Heartbeat and usage, `git log --oneline -30`, both resume notes, then `docs/progress/show-briefs.md` to relaunch the builders.
2. Release each scene as it passes (`render/show-release.sh` does the worktree steps):
   1. `bash render/show-release.sh worktree HEAD <dist>`: a clean worktree at the release commit, built into `<dist>`. In the 2026-10-08 evening session the `show-release` preview tool was declined (an automated run), so the build went into the folder a leftover `vite preview` already serves on :5181 (the previous session's scratchpad `dist-toy`); with the preview tool, use the default dist and the `show-release` preview on :5182.
   2. `bash render/scene.sh book-NN r1 http://127.0.0.1:<port> 3` (both aspects plus HLS into `out/films-site/book-NN/r1`).
   3. Add `'book-NN': 'r1'` to `src/show/scene-films.ts`; commit and push.
   4. `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main` (never `--force`).
   5. `bash render/show-release.sh site` (the site from a clean worktree at HEAD).
   6. Verify: both master playlists 200, the live bundle has the entry, the film plays at `#/show/book-NN`.
   7. `bash render/phone.sh out/scenes/book-NN_1920x1080.mp4 0 45`, rename the 540p to `book-NN_r1_540p.mp4`, SendUserFile.
3. The user's open asks: Suno cues (`docs/show-music.md`); the optional `out/` deletions; the end-card credits on 05/06.

## If a session ends mid-way

- Builders from a dead session don't carry over.
- Re-brief new ones from this file and from 16-the-show.md › The scene engine.
- Check `git log --oneline -20` for what each builder last pushed.
