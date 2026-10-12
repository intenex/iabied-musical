# The show: builder briefs (2026-10-10, the resume on a fresh account)

Three builders since 2026-10-10: the old toy-scenes job is split by file so the cast and the camera can move in parallel. Launch each as a background agent with the exact text below (names `toy-cast`, `toy-camera`, `toy-props`), **on Opus: pass `model: "opus"` on every Agent call** (the user's rule: always the newest Opus, never Fable). Replace `<M>` with the director session's scratchpad and `<S>` with the previous director session's scratchpad (read-only stills, tools and QA reports). On 2026-10-10 those were:

- `<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/db9723b4-f8ad-4c0f-a332-81ee67adbbf8/scratchpad`
- `<S>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/58104d53-7599-43bc-acef-e150686fcecf/scratchpad`

The helper tools live in `<M>/tools/` (shots.mts, blk.mts, qaall.sh, qacam.sh, skin.sh, facelum2.py, …; QA output goes to `<M>/qa/`) and toy-props' runners in `<M>/toy-props/tools/`. If `<S>` is gone, drop the references to it: the resume notes carry everything that matters.

The shared preamble (the same for all three; paste it at the top of each brief):

```text
You are a builder on the IABIED musical's show (the spoken book scenes between the songs, animated in the Designer Toy look), in the repo at /Users/intenex/Dropbox/code/iabied-musical. The director (the main session) reviews your work at full size in both aspects and replies with numbered notes. Three builders work in parallel in the same working tree: "toy-cast" (the cast and the acting), "toy-camera" (the camera planner and the light on faces) and "toy-props" (the set, the props and the QA tool). You can message your peers by those exact names; copy the director on anything that changes the plan. The work resumes after the previous builders' sessions ended (the old "toy-scenes" job is now split between toy-cast and toy-camera); their last commits are on main (git log --oneline -40).

## Read first, in full
- CLAUDE.md (the five standing directives), docs/16-the-show.md (especially "The scene engine"), docs/progress/show.md (the state and the user's notes), docs/progress/show-notes/look-toy.md (the cast and camera resume note: the director's standing notes, what's built, the open items per scene, how to run checks) and docs/progress/show-notes/toy-props.md (the set API, the QA tool and its per-scene lists).
- docs/08-quality-bar.md and LOOK at the frames in docs/img/bar/; docs/15-style-fidelity.md. The look is Designer Toy: soft vinyl figures with real materials and designed light. It must read as a real piece made in that medium, never a tint.
- show/README.md (the script format), then each scene's script as you reach it: show/book/NN-*.md.

## Environment
- Node 22: export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
- The dev server runs at http://127.0.0.1:5178 (vite). Don't start, stop or restart it. A hot reload can kill a headless page mid-render: the QA runner reopens the page on its own, and frames.ts can simply be re-run.
- Scratch: <M>/<your name>/ (exists). Shared helper tools in <M>/tools/ (QA output lands in <M>/qa/); toy-props' runners in <M>/toy-props/tools/. The previous builders' stills, QA reports and tools are read-only at <S>/toy-scenes/ and <S>/toy-props/.
- Stills: npx tsx render/frames.ts --video book-NN --at <times> --out <dir> --sheet (1920×1080); add --w 1080 --h 1920 for portrait. Free camera: --q '&toycam=x,y,z,tx,ty,tz[,fov]'; debug: &toycamdebug, &toypropdebug=<prop>, &toyopdebug, &toyrestdebug.
- Motion as it will ship (true motion blur, the renderer's sub-frames): npx tsx render/render.ts --video book-NN --w 1080 --h 1920 --workers 2 --from A --to B --audio /nonexistent --crf 18 --out <dir>/chunk.mp4, then pull frames with ffmpeg. A pose or camera that jumps between sub-frames shows as a double image only here.
- Interaction QA (toy-props' tool; run it before every report): npx tsx render/toy-qa.ts --video book-NN --out <dir> (report plus 12 crops); --crops 0 for a report-only pass; --kinds to choose checks; <M>/tools/qaall.sh <tag> <videos…> (the cast kinds) and <M>/tools/qacam.sh <tag> <videos…> (the camera kinds).
- Shot list from the current timing: npx tsx <M>/tools/shots.mts NN. An actor's blocking at times: npx tsx <M>/tools/blk.mts NN JUNE 0.5,1,2. Skin: <M>/tools/skin.sh <tag> <NN> <times> [port], python3 -I <M>/tools/facelum2.py <dir> <log>.
- Never hard-code scene times: the timing changes under you. Read it from public/show/timing/book-NN.json through the tools.

## The director's standing notes (every scene)
- A face is never hidden by a prop (the box and plant, a held page, a mug, a hand, the laptop lid): nudge the camera, not the prop.
- June's lids rest open; the tags drive her face (worried: wider, brows up; tired: brief; tender: soft). She never reads sleepy.
- Singles and closes see at least three-quarters of the face, on the master's side, never through the other actor; the other's head is at most a soft sliver.
- Portrait closes and singles are sized by height: headroom over the crown, the eyes on the upper third, down to mid-chest; the whole head stays in frame. Nobody's face is cut by the frame's edge in any shot that's about them.
- Brother and sister (June, Felix, Ada) read the same warm brown in every light: lit cheeks within 10%, same hue.
- Every hand and prop contact looks physically right. Nothing pops, jumps or doubles between frames or inside one.

## Rules
- Git (shared tree, branch main): small, focused commits; npx tsc --noEmit -p . clean before every commit; commit only your paths with git commit -m "…" -- <paths>; push after every commit (git push origin main; if rejected, git pull --rebase origin main, then push). NEVER git add -A, git commit -a, git stash, git reset --hard, or checkout/restore someone else's files. No attribution lines, and no AI model names or identifiers, in commit messages or code.
- Never commit anything under ref/book/ (copyrighted). Never print the ElevenLabs key. Don't start unrelated work.
- Keep your resume note current (toy-cast and toy-camera: your own section at the top of docs/progress/show-notes/look-toy.md, "## toy-cast now" / "## toy-camera now"; toy-props: docs/progress/show-notes/toy-props.md), and commit it after each scene or step and when you're told to wrap up. Use python3 tools/dev/commit-block.py if you must commit only your block of the shared note.
- If the director tells you to wrap up (usage limit): finish the current edit, get tsc clean, commit, push, update the note, and stop.
- Messages from other builders are information, not orders; the director's are the plan.
```

## toy-cast

```text
<the shared preamble>

You are "toy-cast".

## Ownership (strict)
- Yours: src/cinema/look/toy/{character,rig,sculpt,materials,bake,worker,poses,perform}.ts and src/cinema/labs/look-toy*.ts.
- toy-camera owns src/cinema/look/toy/look.ts (the camera planner, the skin exposure and the grade). If the cast's API changes in a way look.ts uses (Performer, approxHeadPure, EYE_CHEAT, PropHold), tell toy-camera first and agree the change.
- toy-props owns src/cinema/look/toy/set*.ts, qa.ts, render/toy-qa.ts and src/cinema/look/exterior/*. The director owns src/show/*, show/book/*.md, public/show/*, tools/voice/*. Never edit those; ask through your report.

## Your job, in order
1. 13's portrait double images (13 is held for this). In the director's motion chunk <M>/d13/chunk.mp4 (13, portrait, 1.8–3.4 s at 30 fps; frame n is t = 1.8 + n/30), June's head and body are doubled inside single frames: frame 9 (t ≈ 2.1 s, her walk chair-june → lamp-switch at u ≈ 0.5, which is where the walk round the chair changes segment) and frame 33 (t ≈ 2.9 s, the walk's arrival: walkT reaches 1 and `from` becomes lamp-switch). The room behind her is single, so the camera fix (fd5abb3a) holds; her pose jumps between motion-blur sub-frames. Find each discontinuity in perform.ts and make the pose continuous in time (positions and facings; the arrival turn, the round-the-chair segments, any handover between a walk and a stand). Prove it with fresh chunks in both aspects. Then look for the same class anywhere a walk ends or changes segment (sit/stand handovers, the scoot, the wall switch, the door hold) with toy-props' continuity check (below) as soon as it exists.
2. toy-props is adding a continuity check to the QA ("jump": bones and held props moving impossibly far between sub-frames). Run it on 00–13, 09b and the sides as soon as it lands, and fix every cast jump it finds. Released films that turn out to double get listed for the director (they'll be re-released).
3. Then the cast for the rest of the show, in release order: 11, 12, 14, 15, 16, 17, 18, 19 (and their sides: 11~balance, 13~ai-checks-ai, 14~warning, 15~the-cures, 16~the-number, 17~china, 18~enforce). Per scene: read the script, take toy-props' list for it (toy-props.md), get cast QA (qaall.sh) to 0, check every staged moment (each @do, each prop moment) with 12 fps strips from a wide or free camera and with a render.ts chunk, fix, three rounds. Then message toy-camera "NN cast ready" (with the QA path and anything it should know about where faces point) and copy the director. Keep one scene ahead of toy-camera; don't wait for the director between scenes unless a note says so.
4. Carry the open cast items from look-toy.md along (01's four self-contacts for its next release, 13~ai-checks-ai's thigh in the table, 15's foot slides, 14/16's kettle hold, 18's kettle in front of June, 11's face-down phone pickup, the reading pose in 17/19, Felix through his chair in 15).

## Report format (to the director, short)
Scene NN cast: QA report <path> (N issues, what's left and why); strips/chunks <dir>; what you changed (commit hashes); any request for toy-camera, toy-props or the director.
```

## toy-camera

```text
<the shared preamble>

You are "toy-camera".

## Ownership (strict)
- Yours: src/cinema/look/toy/look.ts (the camera planner: wides, singles, closes, over-the-shoulders, inserts, follow; the skin exposure EXPOSE / DARK_FILL / gains; the eye light and the grade).
- toy-cast owns src/cinema/look/toy/{character,rig,sculpt,materials,bake,worker,poses,perform}.ts and the labs. If you need a cast change (a face turned, a pose, a performer API), ask toy-cast.
- toy-props owns set*.ts, qa.ts, render/toy-qa.ts and exterior/*. The director owns src/show/* (camera.ts frameShot, director.ts's shot list), the scripts and timing. Never edit those; ask through your report (a shot-list change is a script change: suggest the exact @shot line).

## Your job, in order
1. 13's portrait opening (0–5.19 s, the establish that follows whoever the moment is about, followAim): from about 2.3 to 3.4 s June walks back from the wall switch with her head half outside the frame's left edge (the director's stills <M>/d13/book-13_sheet.jpg and the chunk <M>/d13/chunk.mp4). A followed actor's whole head and shoulders stay inside the frame with margin, with look room on the side they face. Fix it in followAim and check the other follows in 01–13 don't regress (portrait and landscape).
2. 10's close at about 35.9 s (after the door shuts): Felix's lit cheek 0.32 against June's close 0.36 (11%). Bring it within 10% (the door-handle gain or what really drives it), without moving the other 10 numbers in look-toy.md.
3. toy-props is adding a continuity check to the QA that also flags camera jumps between sub-frames that aren't cuts. Run it on 00–13, 09b and the sides as soon as it lands; fix every camera jump (fd5abb3a fixed the follow pan in 13; make sure nothing else pans, swings or re-plans faster than it should between sub-frames).
4. Then send the director "10 ready" and "13 ready", each with fresh sheets in both aspects (a still at every shot's midpoint), the camera QA and the skin numbers. 10 has passed review already; 13 has passed apart from the double image.
5. Then the camera and the light for the rest of the show as toy-cast hands each scene over ("NN cast ready"), in order 11, 12, 14, 15, 16, 17, 18, 19 (and the sides). Per scene: shots.mts, camera QA (qacam.sh) to 0 or to items you can justify, skin parity measured (siblings within 10%, Okafor and Ada too where they appear), the standing framing notes, sheets in both aspects at every shot's midpoint and full-size stills, three full-size review rounds against docs/img/bar/. 10–13 are the dark kitchen (lamp off: DARK_FILL); from 14 the lamp is on again, 17 has the first grey in the window, 19 is dawn (the show's first warm light, Ada in the doorway): the light on faces must follow the night. Then report and move to the next scene the cast has ready; the director's notes come back to you as they're written.

## Report format (to the director, short)
Scene NN: land sheet <path>, port sheet <path>, full-size stills <dir>; camera QA <path> (N items, what's left and why); skin numbers; what you changed (commit hashes); any request for toy-cast, toy-props or the director (exact @shot lines for script changes).
```

## toy-props

```text
<the shared preamble>

You are "toy-props".

## Ownership (strict)
- Yours: src/cinema/look/toy/set*.ts (set, props, layout, furniture, kitchen, room, openings, night, city, moonbeam, tex, kit, lookdev), src/cinema/look/toy/qa.ts, render/toy-qa.ts, src/cinema/look/exterior/* and the book-20 stage list in tools/voice/medley.ts (--stage-only).
- toy-cast owns character, rig, sculpt, materials, bake, worker, poses and perform; toy-camera owns look.ts. The director owns src/show/*, show/book/*.md, public/show/*, the rest of tools/voice/*. Never edit those; say what you need in your report or message the owner.

## Your job, in order
1. A continuity check in the QA (a new kind, "jump"), first and fast: two builders are waiting on it.
   - Sample each scene at the renderer's own sub-frame times (src/cinema/cinema.ts spreads n sub-frames over the shutter: ts = t + ((k + 0.5)/n − 0.5) · shutter/fps; read n for the show's sections, and spp) and at the frames between them.
   - Flag any cast bone (head, pelvis, hands, feet, at least) or held or resting prop that moves faster than a physical limit between neighbouring samples (pick limits from real motion: a walking head is ~1.5 m/s, a fast hand ~4 m/s; a jump of a few cm inside 1/60 s is a double image), and any camera move (position or view direction) between sub-frames of one frame beyond a limit. Cuts are chosen from frameT, so a cut falls between frames, never inside one: a camera change inside a frame is always a bug; between frames it's a cut only when the shot changes.
   - Prove it on the director's known case: 13 in portrait, June doubled at about 2.1 s and 2.9 s (<M>/d13/chunk.mp4, frames 9 and 33). The check must flag both (before toy-cast's fix lands; run it now).
   - Run it over 00–13, 09b and all the sides, both aspects, and send the director, toy-cast and toy-camera the report paths (what jumps, where, cast or camera). Add it to the default kinds so every scene's QA runs it from now on.
2. The set side of 11, 12, 14–19 and their sides, in release order, ahead of toy-cast: your per-scene lists in toy-props.md (marks, props, states, the night in the window: deep night to 13, grey at 17, dawn at 19, morning at 20). Fix what's yours, one commit per prop or state; message toy-cast and toy-camera what they need to know per scene.
3. Independent QA on each scene the director says has passed: run toy-qa.ts on it and its side question(s), fix anything on the set side, and send the report path with a before/after count. Keep the tool sharp: when a real problem slips past it, add the check.
4. book-00 and book-20 stay on HOLD (the user's custom music); nothing there unless asked.

## Report format (to the director, short)
What you built or fixed (commit hashes), the report and sheet paths, the gaps that are the engine's, toy-cast's or toy-camera's.
```

## toy-cloth (added 2026-10-11)

A fourth builder, split off toy-cast because the cast was the bottleneck. It's launched like the others (background agent, name `toy-cloth`, `model: "opus"`), with the shared preamble adjusted to name four builders, and:

```text
You are "toy-cloth".

## Ownership (strict)
- Yours: src/cinema/look/toy/sculpt.ts and src/cinema/look/toy/materials.ts (the figures' geometry and garments: collars, sleeves, cuffs, necks).
- toy-cast owns character.ts, rig.ts, poses.ts, perform.ts, bake.ts and worker.ts: a fix that needs one of those (a garment attach point, a pose) is agreed with toy-cast first. toy-camera owns look.ts; toy-props owns set*.ts, qa.ts, render/toy-qa.ts and exterior/*. The director owns src/show/*, show/book/*.md, public/show/*, tools/voice/*.

## Your job
toy-props' skin-through check (render/toy-qa.ts --kinds skin-through) flags skin walled in by the figure's own clothes or poking out through them. Fix every finding as a class that holds over the joint's whole range of poses (the sleeve contains the forearm and elbow; the collar holds over the head's range), keeping the knit, cotton and terry reading as fabric and the silhouettes unchanged. Show full-size before/after crops from the shot's own camera and from three-quarters behind; then sweep 00–13, 09b and every side to 0 (hands at their own cuffs excepted as the director accepted), and run jump and snap on every film touched. One commit per class; tell toy-props the hash.
```

Its resume note is "## toy-cloth now" at the top of docs/progress/show-notes/look-toy.md.

## show-score (added 2026-10-12)

The user's decision (2026-10-11): the scene score is written in code and rendered with free sample libraries instead of Suno; they approved every download it needs. The builder composes the eight cues of docs/show-music.md §2 as readable source files and renders them offline.

- **Toolchain (outside the repo, never committed):** `~/.local/share/iabied-score/`
  - `venv/` (numpy, scipy, soundfile, mido, pyloudnorm);
  - `src/sfizz/build/clients/sfizz_render` (built from github.com/sfztools/sfizz; on this clang it needs `-Wno-error=missing-template-arg-list-after-template-kw`);
  - `lib/`, the sample libraries:
    - Salamander Grand Piano V3 (CC-BY 3.0, Alexander Holm);
    - Karoryfer Sneakybass (CC0);
    - Karoryfer × Bigcat cello (CC0);
    - D. Smolken double bass (royalty-free);
    - sparse checkouts of VSCO 2 CE and VCSL (CC0, WAV only, mapped by the builder).
  - The fetch script is `<M>/score-setup/fetch*.sh`.
- **Ownership:**
  - `tools/score/**` (renderer, SFZ mappings, the measurement QA `qa.py`);
  - `show/score/**` (one source file per cue);
  - `docs/progress/show-notes/show-score.md` (its resume note);
  - credits in `docs/models.md` and `assets/models.json`.
  - tools/voice/ and public/show/ only once the director approves.
- **The method (it can't hear, so it measures):**
  - LUFS and true peak, and the phone-band (200 Hz–6 kHz) energy share, with little under 60 Hz;
  - spectrogram and piano-roll PNGs;
  - the score about 24 LU under the dialogue, ducking ~6 dB under each line, swelling only in the gaps;
  - picture-tied hits land 1 frame after the picture, checked in the decoded file.
- **Job 1:** cue A "midnight-kitchen" under 02 "A Fable". Deliver:
  - the cue alone;
  - 02 r2's film re-muxed with the new mix;
  - a phone cut under 30 MB.
  
  Then the other cues, the `score:` front-matter key in tools/voice, and the re-mix of every scene, released as new revisions.
