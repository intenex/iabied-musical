# The Show: live checklist

Read first: [docs/16-the-show.md](../16-the-show.md), the plan and the scene engine.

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

**State:**
- **book-01 r1 is released** (see Released). (It was rendering for release from 5bfb6abf (clean worktree `out/wtshow`, `show-release` preview on :5182; log `out/scenes/release-01-r1.log`).
  - If the session ended mid-release: check whether `out/films-site/book-01/r1` exists. If it doesn't, re-run `bash render/scene.sh book-01 r1 http://127.0.0.1:5182 3`, after rebuilding the worktree at that commit or later.
- **Done: the rest of the book-01 release:**
  1. Add `'book-01': 'r1'` to `src/show/scene-films.ts`, then commit and push.
  2. `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main` (never `--force`).
  3. Deploy the site from a clean worktree (see 13-handoff step 9; copy `.vercel/project.json` into it).
  4. Verify that `https://iabied-musical.vercel.app/#/show/book-01` plays the film.
  5. Send the user the 540p phone cut (`out/scenes/book-01_*`; encode to ≤30 MB if needed).
- **book-02** is approved (toy-scenes). Release it next, the same way, after a quick check with its latest commits.
- **toy-scenes** was on 03; its resume note is `docs/progress/show-notes/look-toy.md`. Order: 03…09, 09b, 10–13 (dark kitchen), 14…19.
- **toy-props** has finished the QA tool, the glass, doors and the closer, the dark kitchen, dawn, the fourth floor, the bow fixes and the entry light. Next: the side-question QA (15 sides), then fresh 00/20 previews (the overture restaged so June is already inside with the door ajar, matching 01's first frame). Resume note: `docs/progress/show-notes/toy-props.md`.
- **book-00 staging (`tools/voice/medley.ts`, `--stage-only`):** add `FELIX look JUNE` over the overture's last ~1.5 s, so his gaze matches 01's first frame (toy-scenes).
- **Check before releasing anything after 01:** toy-props saw June reading much lighter than the sibling brown in lamp-lit close-ups. That may be toy-scenes' new skin-exposure parity key overshooting. Compare June and Felix close-ups under the lamp (02, 03) and keep their skin tone matched (the user's "same race" note).
- **book-00 and book-20: HOLD, don't release** (the user, 2026-10-08). Custom Suno tracks will replace the medleys; the prompts are in `docs/show-music.md` §1. When the takes land in `songs/show-cues/{overture,curtain-call}/`, wire them in (medley.ts or a new `score:` path), re-key the shots, preview, and send them to the user before any release.
- **The user's open asks:** Suno cues (`docs/show-music.md`, waiting for takes in `songs/show-cues/`). Still unanswered: the optional `out/` deletions, and the end-card credits on 05/06.

**Steps:**
1. Run `git log --oneline -30` and read both resume notes.
2. Finish the book-01 release (above).
3. Re-brief toy-scenes and toy-props as fresh agents from their notes, with the same file ownership as before: toy-scenes owns character, rig, sculpt, materials, bake, worker, poses, perform and look; toy-props owns set*, exterior/* and the QA tool.
4. Review each scene's sheets plus the toy-qa report, and release scenes in order.

## If a session ends mid-way

- Builders from a dead session don't carry over.
- Re-brief new ones from this file and from 16-the-show.md › The scene engine.
- Check `git log --oneline -20` for what each builder last pushed.
