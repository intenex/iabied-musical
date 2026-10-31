# The Pixar pass: live checklist

**State on 2026-10-31:** the gauntlet runs are history. Read THE USER'S VERDICT below; it still sets the bar for all of June and Felix's animation. Since then:
- lips-r1, lips-r2 and anim-r1 were merged and released as book-film releases 1 and 2 ([show-notes/pixar/pixar-release.md](show-notes/pixar/pixar-release.md));
- round 2 of the animation is on branch `anim-r2` ([show-notes/pixar/pixar-anim.md](show-notes/pixar/pixar-anim.md) on that branch).

The RESUME HERE blocks below are each run's record. The current state is in docs/13-handoff.md › RESUME HERE.

Read first: [../17-pixar-bar.md](../17-pixar-bar.md) (the ask, the bar, the rubric) and [pixar-briefs.md](pixar-briefs.md) (the builders, the critic, the smoothing agent).

## THE USER'S VERDICT ON THE PIXAR PASS (2026-10-19 evening) — read this first

The user watched the run-3 renders (cf33357e) against the live films (83b9c6ff) and said it got **worse**:
- "the faces are less facelike and kind of scary looking"; "their faces look super weird under the chin, way too hollow and sharp";
- "the camera is super jittery and fidgety and jumps around a ton and isn't smooth at all and constantly moving";
- "Identify what went horribly wrong here when you were increasing the quality of these and fix it and figure out how to make things actually natural and good";
- "the Overture is totally unnecessary in the giant wasted space it takes up there - just a simple lead in that's quick to the first video could be really good let's try that. No wasted space at all, focus on making this super efficient throughout for these small animations between everything."

**What went wrong (the director's diagnosis):** the gauntlet loop optimised for blind critics scoring 480 px strips against Pixar trailer frames, and the director told every builder to make each change "read in the 480 px tile". That pushed every amplitude past natural: bigger head accents, torso poses on every stressed word, a listener that changes posture on a clock, a body that never parks, bigger jaws and toothy mouths, face sculpts with sockets, creases and a carved, hollow underside to the jaw. The camera got STEADY_TALK (a dead zone, then a catch-up follow of the head), EYE_BAND, and more cuts (01: 35 shots against the live 25, a cut every 3.1 s against 4.4 s; 16: 16 against 12; 19: 20 against 16), so it moves all the time.

**The user's clarification (same evening):** "we need to improve quality way beyond the live films currently are at but without the bad regressions; really study Pixar films and make it like that level of quality", and "keep all the obvious bugs you fixed and all of that like making sure people don't pass through objects etc; make the speaking and the moving and all the animated interactions of the people and objects etc all look insanely natural; that's a huge part of the work to make this look super good". So **Pixar stays the target; the live 83b9c6ff is only the floor** (nothing scarier, jitterier or busier than live). Pixar's real qualities are the goal: soft, appealing faces; steady, deliberate cameras; clear poses held with restraint, moving on thought beats; subtle secondary motion; natural speech; clean, weighted interactions with objects and furniture. Every defect fix stays.

**Run 4 status (end of run 4, 2026-10-19 ~21:30 PDT, weekly usage ~93%; every builder wrapped, all work pushed, notes current):**
- **Landed (on main):** faces back to the live round head, no hollow jaw, sockets or creases, gentler speech (pixar-face 073c9d9c, 20e257e8, ec15b382), clean lids and laugh (2c5277cd), lip-sync timing (22e979fc) and "the"/"she" with their vowel (f53e277c); a calm camera (pixar-keeper ba76bc15: REACT reaction cuts off, so live's shot counts; a051744a CALM rest-lock framing; fb65fc6c pins through the retime map); calm acting (pixar-acting f08ff798), the grief mouth (eff3aed1), the glass grip closing on contact (8b256417), the sit with weight (32334f2d), the 19 greet contrast (998c2d76); body's chin on fist, Felix's tee and a softer bun (ee547adc, 099bfc1c, b3f0104c); the 6.5 s overture and 4 s of trimmed pauses (show-editor).
- **Also landed after the wrap:** the kettle hangs low and is lifted, with a beat on the handle (pixar-acting e79986f3, 9c71eb2a); three natural-speech fixes, vowels no longer eaten by F/V or closures, misread words like "one" and "making" (pixar-face fe265339, 2bbf480d).
- **The user reviews locally** at `out/review/index.html` (section 0, "the latest, all fixes together", re-rendered at 98e5b2c1 with the kettle clip 14 0–4) and `out/scenes/watch.html` (the run-3 films). **Next: the user's verdict on section 0.** Then the open items below, then a release render only after the user approves (every film re-rendered: book-00 at r5+, the retimed 10/11/12/14/15/16/19; re-pin at the freeze).
- **Open, in order:** the 19 twin-pose (parked as patches/acting-twin-rest.patch, 5de8292c: 19's two mirrored stretches go but a new one appears at 18.9–19.9 and June's left hand touches the laptop at 4.75/18.25; the header has the next try and the full-QA plan; pixar-acting.md); natural speech continued (pixar-face.md: other mis-read words via peaks.mts, a continuous jaw through fast syllables, a settled mouth between phrases); the held-close eye-line (01 16.4–19.5 Felix's bow, 16 8.25–8.5: lift that close's framing at the next freeze; pixar-keeper.md); the cardigan's back bulge and body's parked hands/walk patches (judge against the calm direction); show-editor's open levers (the stems-dependent trims, the intermission card, book-20).

**Pacing (show-editor, 2026-10-19):** the overture is now a 6.5 s lead-in (9ecd445c; was 44 s; book-00 needs a new revision, r5) and 4.0 s of pure pauses were trimmed in 10, 11, 12, 14, 15, 16 and 19 (3859d4cd..774f001c; tools/voice/retime.ts, src/show/retime-map.ts `beforeRetime`). **Do NOT deploy the site from HEAD until 00, 10, 11, 12, 14, 15, 16 and 19 are re-rendered**: the site reads the timing JSON for subtitles, so the live films' subtitles would drift by up to 1 s. Open levers (show-notes/show-editor.md): 4 vamp-internal beats (~1.6 s, need the song stems), TAIL 0.8→0.5 (~6 s, stems), 15's unheard kettle second, the intermission card's 8 s hold, book-20's 105 s. Never run `voice.ts scene NN` without ELEVENLABS_API_KEY (it silently overwrites the mix with scratch voices).

**The new direction (overrides the critic bar):** natural, calm and appealing, judged against the live 83b9c6ff, which the user preferred: faces with the live version's soft, round shapes (nothing hollow or sharp under the chin); a camera that holds still in a shot and cuts no more than live; acting that moves on real beats and otherwise stays still; the overture as a quick lead-in of a few seconds; no dead air in the scenes between the songs. **Do NOT deploy the cf33357e renders** (the "RELEASE" block below is superseded: render and release again only after the user approves the calm version). Run 4 builders were re-briefed on this at ~18:30 PDT: pixar-face (natural faces, the chin), pixar-keeper (a calm camera, the cut count), pixar-acting (calm motion), show-editor (the overture lead-in and the pacing); pixar-body stood down.

**Run 5 (2026-10-19 ~22:20 PDT, weekly usage 94%): the user's verdict on run 4's clips.** "Okay this is really really good it's clearly way better than before great job." The run-4 direction is right; keep it. Their notes, in their words:
- "June's laughing face is really weird and not attractive looking make it look way more attractive when she laughs and normal" → pixar-face-r5.
- Lip-sync: "really, really good and impressive - can you make it even better? … make the mouths move just like a real human might when speaking with incredibly high yet still very natural and nice looking precision … pushing it to the final degree of quality" → pixar-face-r5.
- "the eye movements are a little jerky and all over the place … make those way more smooth and natural just like a real person" → pixar-acting-r5.
- "when Felix points when he says 'don't use ada' the hand points to the side not at June" (16 at ~30–31.75 s; gestures.ts BIG_POINT goes "out to the hand's own side") → pixar-acting-r5.
- "the plant in the corner has a pot that keeps rotating and spinning like a fan" → **fixed, 8ea0abff** (the soil disc's top sat level with the closed pot's lid at 0.42 m and z-fought; it's now 6 mm higher; checked on 19 at 50–57 s, `out/review/plant-fix-19-50-57.mp4`).
- The user asked to watch every film at the latest version before giving the next notes: **`out/review/full/index.html`** (all 36 scenes, 1280x720 with audio, rendered at f6f2940e by `out/review/full/run.sh` from the builds out/wtshow :5182 and out/wtshow2 :5183; logs `out/review/full/q{A,B}.log`; a missing mp4 means it isn't done, so re-run the script with the ids, which skips finished files).
- Builders: pixar-face-r5 (out/wt-face; laugh and lip-sync) and pixar-acting-r5 (out/wt-acting; eyes and points), both fresh, both told to commit small QA-clean steps, keep their RESUME HERE current and leave before/after clips at `out/review/7-{face,acting}-*.mp4`.
- **Paused 2026-10-19 ~22:50 PDT (the user went offline):** both builders were told to wrap (commit or park WIP as a patch, update their RESUME HERE, push). The full-show renders were 9/36 done and keep running locally while the Mac is awake; if it slept, `bash out/review/full/resume.sh` restarts the servers and both queues (it drops cut-off mp4s and skips finished ones).
- **Run 5 resumed 2026-10-20 ~09:45 UTC (18:45 on the Mac's clock, now JST) on a fresh account (5-hour window and weekly at 0%).** The Mac slept from ~02:40 to 18:37 JST with the full-show renders at 15/36; the queues picked up again on wake. Builders relaunched fresh from their RESUME HERE: **pixar-face-r5b** (out/wt-face; the laugh from the measured diagnosis, then lip-sync; the laugh's perform.ts side goes to acting as a patch) and **pixar-acting-r5b** (out/wt-acting; the eyes plan DART → LISTEN → UPPER.cut → LIFE look → eyes lead turns, then Felix's point). The user's rule for this stretch: run each 5-hour window to ~95%, wrap up, resume after the reset, until the run-5 work is done. The director's `<M>` is now `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad`.
- **The full-show review renders are complete (2026-10-20 19:19 JST):** all 36 at f6f2940e in `out/review/full/` (book-07 timed out on load under the machine's load and was re-rendered; all 36 checked: audio, "wrote" in the log, linked from index.html). They predate the plant fix 8ea0abff (the page says so).
- **Run 5, landed and approved by the director at full size (2026-10-20):** June's laugh, face side 904bb5bf + perform side 90f6c6bb (open, bright eyes and a D smile with the upper teeth instead of a gape and sleepy lids); ivory teeth 1d22cb14; lip-sync coarticulation 9272f2bb (shapes over 2-3 frames, MIN_WORD, a laugh's tag warm); calm eyes 16a11d9a (0.4-0.9 shifts/s of 3-5 deg, from 1.0-1.7/s of 12-18 deg; eyes lead turns); Felix's point at June f8717ddc (16 29.5-31.8, held through both "Don't"s; 08's point holds too). The user's clips: `out/review/index.html` section 7 (regenerate with `python3 out/review/mk7.py`). Next: pixar-face-r5b (Felix's laughs, more lip-sync, the pale lid disc in a laugh) and pixar-acting-r5c (9:16 QA of run 5, June's 01 walk glance, the 19 twin-pose, object interactions). At the next freeze run finaldiff on 01, 16, 19 (the eyes move heads a little more on look-aways).
- **Run 5's first window on the new account wrapped 2026-10-20 ~14:05 UTC (~80%; resets 14:40 UTC).** Also landed and director-approved: Felix's laughing eyes + the lid shells a shade darker 252b165c, a hearty laugh's mouth open between "ha"s b5d8adb8, the vowel kept before a closure 91de1f66, misread words d8dd2f12/4df8cbee ("you/to/do" oo, "out/how/down" ow, "one" with its w), fast words keep a small opening 17f32bea; SEAT_TWIST 1ff64d59/d0a7d777 (a seated look far round turns the head and shoulders: June's side-eye in 18 is gone), GLANCE.own 751a6b30 (eyes reach the glass/letter before the hand), PUT_REST c40dadd4 (a beat on a set-down cup), GLANCE.subjOut a6bdbc3b (11's phone pickup no longer whips the head). Every film these move was A/B QA'd in both aspects with the skin pass (pixar-acting.md, pixar-face.md). **Camera pins to finaldiff at the next freeze: 01, 03, 05, 08, 09, 11, 12, 13, 14, 15, 18, 19.** Parked with headers (show-notes/pixar/patches/): acting-walk-look (June's 01 walk glance; 13/15 head-whips to fix), acting-twin-felix (19 twin-pose, Felix sits back; not QA'd), acting-twin-sub (dropped), acting-glance-listen (not QA'd), acting-laugh-peaks (the "ha" pulses snapped to the audio's peaks via src/show/laugh-peaks.ts; 09 regressed, the fix is in its header), face-lid-taper (the pale lid-shell outline), face-vowel-open/face-misread-* (see pixar-face.md).
- **The user's review page:** `out/review/index.html` section 7 (12 before/after pairs; `python3 out/review/mk7.py` regenerates it). **A full-show re-render at the wrap's HEAD (8e4aa2ee, with face's last landing 6910dada: "something/what" said uh, "-body" ah) started 13:51 UTC** and runs through the reset: `bash out/review/fullrev.sh HEAD full-r5` → `out/review/full-r5/index.html` (two queues on :5184/:5185 from out/wtrev; each queue makes a second pass that retries cut-off films).
- **Next window (after 14:40 UTC):** check full-r5 (36 mp4s, spot-check frames); relaunch fresh builders from their notes on the parked items in order (acting: walk-look's fixes, twin-felix QA, laugh-peaks without LAUGH.quiet, glance-listen; face: misread sweep, lid shells); then the work waits on the user's notes on full-r5 and section 7. Release only after the user approves (pixar-keeper.md › the release recipe, with the finaldiff list above).
- **Run 5, second window (from 14:46 UTC 2026-10-20, resets ~19:40 UTC):** fresh builders pixar-acting-r5e (out/wt-acting: laugh-peaks → walk-look → twin-felix → glance-listen → 11's phone jump) and pixar-face-r5d (out/wt-face: "me" after a closure → the silent mid-word e → the misread sweep → the lid-shell outline → the lip-sync clips from main). full-r5 at 27/36.
- **full-r5 is complete (15:12 UTC):** all 36 at 8e4aa2ee in `out/review/full-r5/` (checked: audio, "wrote", durations equal to full/; the plant pot is fixed in them). It's the version for the user's next notes; out/review/index.html section 7 links it.
- **Run 5, second window, landed (director-checked at full size where visible):** acting af5dd7eb laugh pulses on the audio's peaks, 87e018cb WALK_LOOK (+ the lens rule), 3c4d87e9 19's opening (Felix sits back with the letter), 647925a8 PUT_CALM (13's "One try." lunge eased), fe729b3b (11's phone pickup smear), 2d2193f2 AWAY_LENS (thinking glances in one's own close keep the face to the lens: 18, 18~enforce, 14~warning, 06, 08); face 52e2b287/ee7a5cfa/fc4593f7/aabc7c28 (speech: vowels after closures and before T/D, silent e, unstressed syllables, ~120 misread words from a sweep of all 830 words, B/P closures in the gap), 11694eee (lid shells taper), **a69ec084 EYE_AIM: both eyes meet on the person** (each eye aimed down its own splayed socket, 20 deg apart: the walleye and most "eyes look away" findings in every film); keeper cbd498c6 JUMP_CUT/MOVE_CUT (no near-identical cuts, no close carrying a sit: shot counts 05 16→14, 06~learn-values 7→6, 10 20→17, 11 11→10, 13 16→13, all under live), a0146f13 INSERT_BEHIND (01's glass insert), 395b70b8 the overture's one dissolve. The fresh-eyes review that drove much of this: show-notes/pixar/review-r5.md. Parked: acting-cup-release, acting-glance-listen, keeper-strobe-jaw (for keeper: 11 35.6's stacked teeth). **Finaldiff list for the freeze (union so far): 01, 03, 05, 06, 08, 09, 11, 12, 13, 14, 15, 18, 19, 08~air-gap, 14~warning, 18~enforce (+ the laugh pulses nudge 02, 04, 13~ai-checks-ai) — with keeper's cut changes, re-read every film's pins.**
- **Second window's end (2026-10-20 ~18:25 UTC, ~83%):** keeper also landed a812fa76 (hand re-pins: 14~warning's closes at eye level, 06's window close, 01's "You quit?" single, 16 31.99 / 01 9.23 framed higher), ab0056fd (06~learn-values' 9:16 jump), 78f63146 (STROBE follows the jaw: 11 35.6's stacked teeth). Every finding of review-r5.md is fixed except 10's walk-in (left: SIT_GLANCE) and 17's letter (pixar-acting-r5f on it until 19:20 UTC). The user's page `out/review/index.html` section 7 has 38 before/after pairs. **full-r6 (all 36 at 15314d41) is rendering** into out/review/full-r6 (fullrev.sh; ~1.5 h). **Next window (after 19:40 UTC):** check full-r6 (36 mp4s), run a fresh-eyes review of it like review-r5 (also the three side scenes r5 skipped: 13~ai-checks-ai, 15~the-cures, 16~the-number, and the 9:16 aspect on a few films), route findings to fresh builders; open lists in each builder's RESUME HERE (face: the vowel between two closures, a stress list for long words, the lower lid's edge; acting: cup release, glance-listen, the 06 walk snap so MOVE_CUT can cover plain walks; keeper: 9:16 wides past the edge after sits, 10's fast 9:16 pan). Then the work waits on the user's notes; release only on their approval (the finaldiff/re-pin list above + keeper's: 04, 06, 06~learn-values, 09, 10, 14~warning, 16, 00).
- **THE RELEASE (the user, 2026-10-21 ~05:40 JST: "things definitely look better though there's still room to go on everything keep working but deploy everything to the live site that's been made").** Freeze F = b1a79a09 (run 5's last toy code + the Observatory session's site feature). out/films-site was 19,480 files (Cloudflare Pages allows 20,000): the never-deployed, user-rejected run-3 packages (cf33357e, 36 folders, 2,760 files) and 105 Dropbox conflicted copies were MOVED (not deleted) to `~/Dropbox/code/iabied-musical/out/films-archive/{run3-cf33357e,conflicted-copies}`; films-site is 16,615 files with every live folder kept. Steps: (1) pixar-keeper-freeze runs the recipe's 0-4 (full QA of F on all 36 films both aspects on out/wt-props :5196 + out/wt-k2 :5190 — :5186/:5188 belong to the Observatory session's servers —, finaldiff against out/wt-rel :5189, re-pin all films, commit P); (2) the director: `bash render/show-release.sh worktree P`, out/wtshow2 checked out and built at P, both served by absolute path on :5182/:5183, `WORKERS=3 bash render/queue-served.sh out/wtshow 5182 $(cat out/release/qA.txt)` and the same for out/wtshow2 5183 qB.txt (revs = live+1, the same list as run 3's); (3) `bash render/release.sh "the Pixar pass, run 5 (freeze P)" <all 36 id:rev>`; (4) verify live (both masters 200, the bundle, the site plays), send the phone cuts. The site deploy builds HEAD, which includes the Observatory: check it builds and its tests pass first. Builders hold toy-code commits until P lands.
- **Release renders started 2026-10-20 22:21 UTC at P = 2f18c131** (pixar-keeper-freeze's re-pin of all 36 films at F b1a79a09, on top of d61b4730 the eased EYE_AIM {converge 0, splay 0.5}; pin tables identical, 114 stale pins dropped, MOVE_CUT closes pinned; retimed films' pins read back in released timing). out/wtshow and out/wtshow2 built at P (bundle main-DG52bYkS.js), served on :5182/:5183; `queue-served.sh` A (out/release/rqA.log, qA.txt) and B (rqB.log, qB.txt), WORKERS=3, into out/films-site/<id>/<live rev + 1>. A queue that stops: re-run the same command (packaged films are skipped, a stopped package is moved to out/held). When both say QUEUE DONE: `bash render/release.sh "the Pixar pass, run 5 (freeze 2f18c131)" $(cat out/release/qA.txt out/release/qB.txt)`, then verify and send the phone cuts. Next round (held until the release renders are done, built locally meanwhile): pixar-acting-r6 (know→shrug, the temple gesture by the head, 06's look pace, the side seeds by script order, then the head-short-of-the-eye-line cheat); camera: 10's line crossing (Okafor flips sides at 2.5/15.5/17.5) and review-r6's camera items; 04 47.233 Felix's one-frame finger pop (acting/body).
- **Next round, parked while the release renders (2026-10-20 ~23:20 UTC):** the freeze QA of F passed on all 36 films (no blockers; new minor: 04 47.233 Felix's one-frame finger flick, 08 13.93 a 25 deg one-frame look back over the shoulder seen from behind). pixar-acting-r6's commits are on the branch `next-acting-r6` (NOT main; 4 commits on bd8a57c5, cherry-pick cleanly onto main): ba1a3976 KNOW (QA clean), afb72ed4 LOOK_FACE/LOOK_PACE (06's whip; check other films' standing look changes before pushing), 68f3488c the side seeds by script order (09~speed-limits, 17~china, 05~retrain, 08~air-gap: A/B QA + re-pin needed; 08~air-gap's camera at 10.0 frames June oddly), 5d37fd44 notes + parked acting-temple-head.patch and acting-head-lens.patch. **The eye-line root cause (for the camera builder first):** look.ts cheatCtx cheats eyes toward the UNPINNED default framing in every pinned film without a `cheat` rule (01-11, 13, 16 + sides): 19-26 deg off the real lens in 07/01, 52-81 deg in 10; fix it to cheat toward the pinned camera, then acting's HEAD_LENS. Also 10's line crossing (Okafor flips screen sides at 2.5/15.5/17.5). After the release: land these, then the rest of review-r6.md.
- **book-14 renders from P2 = 44d1da03** (P dropped 14's eight 9:16 pins: a read-back crashed under load and wrote an empty plans-port.txt; P2 restores them; keeper checked every other film's read-back: no other loss). out/wtrev built at P2, served on :5184; `bash render/scene.sh book-14 r3 http://127.0.0.1:5184 3` (out/release/r14.log). Queue B skips book-14 once it is packaged. All other films render from P (identical code but for 14's pins).
- **A third release queue C (00:08 UTC)** on out/wtrev (P2 44d1da03, :5184; identical to P for every film but 14) takes the last four films of each list in reverse (out/release/qC.txt, rqC.log): A and B skip them once packaged. Done by 00:08: book-01 r6, book-10 r3, book-14 r3. If a queue dies, re-run its exact command (`WORKERS=3 nohup bash render/queue-served.sh <tree> <port> $(cat out/release/q?.txt)`; packaged films skip).
- **Next round, camera (parked on branch `next-keeper-r6`, pushed; merges cleanly with `next-acting-r6`):** bdda44d7/adcc022a/28f783a0 `cheatCam`: the eye-line cheat aims at the shot's REAL pinned camera in every film (cheat vs real camera from the face: 07 24-25 deg -> 0-1, 01 OTS 19-21 -> 1, 10 OTS on Okafor 52-56 -> 1-4, Okafor's single 111 -> 2, 18 up to 58 -> 2-3, 17 up to 55 -> 0-3; `&toycheatreal=0` for A/B); d9eb6495 10's 16:9 two-shot pinned on the OTS side of the line (a real two-shot across the doorway). **Director's call on 10's 16:9 establish: take the candidate `&toycam=-1.2,1.9,-1.5,1.5,1.1,0.2,64` (keeper-r6/st2/sheet3.jpg row C1: Okafor visible screen-left in the doorway, Felix opening the door, June from behind in the foreground): it puts the establish on the OTS side and shows who is at the door.** After the release: merge next-keeper-r6 and next-acting-r6 into main, then the full A/B QA of all 36 films (eye-lines move in every film), re-pin at the next freeze.
- **Run 6 is built on branches (2026-10-21 ~04:45 UTC), none on main yet; all merge cleanly:** `next-acting-r6b` (= next-acting-r6 + next-keeper-r6 + main, then: HEAD_LENS capped ~11 deg, the temple finger placed on the posed head, 01 insert release/flick eased, 17's letter held (hands.ts finger spread: director-approved), 04 47.233 and 08 13.93 fixed; QA windows listed in pixar-acting.md), `next-face-r6` (BETWEEN, STRESS 151 words, LID_TONE_D, ow/silent w, CLOSE.ant, hiatus, REDUCED_OO, squeezed runs, SPEECH_ALIGN: the mouth fitted to the clean ElevenLabs clips, generated src/show/speech-align.ts: within a frame of the voice 45%→73%, within 2 frames 71%→89%; vowels under half 48→11; jaw chatter 5.42→5.08/s), `next-keeper-r6` (cheatCam: the eye cheat at the real camera; 10's two-shot; **take the 16:9 establish candidate `&toycam=-1.2,1.9,-1.5,1.5,1.1,0.2,64`**). Only single frames and offline probes so far. **After the release:** merge the three into an integration branch, run the full A/B QA of all 36 films in both aspects (skin pass, face kinds, strobe/snap) against the release, render clips with audio for the sync (01 36-48 and 84-88, 16 28-34, 19 50-57, 10 64.5-65) and the eye-lines (07 2-11.5, 01 49-56, 10 1.7-27.5) and add them to out/review section 7, fix what QA finds, land on main, render a full-r7 for the user, and release again at the next freeze (re-pin every film).
- **RELEASED 2026-10-21 05:35 UTC (the user's approval, 05:40 JST: "deploy everything to the live site that's been made").** All 36 book films are live at the run-5 freeze (cameras re-pinned at b1a79a09 = 2f18c131; book-14 at 44d1da03): scene-films.ts 9e8a7639 (each film's rev +1: book-00 r5, book-01 r6, … list in out/release/q{A,B}.txt), the films deploy (Cloudflare iabied-films, all 72 masters 200), the site from 9e8a7639 (Vercel; includes the Observatory session's site work; all 36 revs in the live bundle), checked in the browser (the show streams book-01/r6 with subtitles). Phone cuts sent: out/scenes/<id>_<rev>_540p.mp4. out/films-site 19,303 files (Cloudflare's limit is 20,000: before the NEXT release, archive superseded revs the way the run-3 packages were archived, to out/films-archive/, never delete; the live revs must stay). **Next: run 6's integration** (the entry above: merge next-acting-r6b, next-face-r6, next-keeper-r6; the full A/B QA against this release; clips with audio; land; full-r7; the next release on the user's word).
- **Run 7 started alongside run 6's integration QA (2026-10-21 ~07:45 UTC; 5-hour window 8%, resets 10:40 UTC):**
  - **Run 6's eye-line fix did NOT fix 01's OTS on Felix (49-56).** The director checked the 8-* clips at full size. The pose log's look target is June, and gaze.mts at 52 gives to-June -139 and look -150 (screen bearings, ±180 = into the lens). But the rendered irises sit hard screen-right, away from June, in every frame. This is the same with &toycheatreal=0, &toyeyeaim=0,0 or &toyheadlens=0, and the same in the release. 10's OTS on Okafor is better but his irises are still screen-left of centre, not on Felix. It looks like a mirror about the lens in the eye rig. The existing gaze tools measure the intent, not the rendered eye. Frames: `<M>/d8/`.
  - **pixar-face-r7** (out/wt-face, :5192/:5194, branch `next-face-r7` from run6) takes three items in order: (1) this eye fault: a probe of the rendered eye direction, the cause, then a whole-show sweep of rendered eyes vs their targets; (2) lip-sync judged frame by frame on the 8-speech clips, then the fit's leftovers; (3) June's laugh at full size.
  - **pixar-acting-r7** (out/wt-acting, :5211-5215, branch `next-acting-r7` from run6) takes review-r6's leftovers in order: 11's phone in frame (clarity), 09~speed-limits' spoon, 04's opening sit tail, 13's cup release, 08's shoulder swing, then glance-listen.
  - Both builders are light-load only until the integration QA is done. Their clips go to `out/review/9-*`.
  - The user's page section 8 is `python3 out/review/mk8.py`; it says honestly that 01 isn't fixed yet.
  - Camera items left for after the integration: 04's 21 s hold, 14's lamp bead on June's bun, 9:16 wides past the edge after sits, and 10's fast 9:16 pan.
- **Run 6 is on main (5385517a, 2026-10-21 ~08:20 UTC).**
  - The integration QA (pixar-keeper-int, all 36 films in both aspects against the release) found no blockers and no face items NEW or WORSE. 10's camera items were fixed on run6: 6536aa46, 3a62d75d CHEAT_PORCH, and 9a8b6566 (the 16:9 two-shot is now Okafor's OTS from the room; the fov-80 doorway lens was rejected by the director).
  - Acting regressions go to pixar-acting-r7 as its first fixes: 16 45.23 brow-rub 2 cm into the forehead (HEAD_LENS under a hand placed for the unturned head), 16 42.83 9:16 flick, 13/15 twin-pose, 15 9:16 twin-hands, and small ones.
  - finaldiff: 16:9 cameras within 0.4-2.2 cm. One camera regression: 08~air-gap 10.87-13.52, Felix's single sees him from behind (keeper's next step).
  - **The 01/10 eye-line cause (pixar-face-r7):** the 3D eyes DO aim at the partner, but the lids and eye-hole stand in front of the ball. The opening the lens sees is centred ~12 deg + 0.41 x the lens yaw out from the socket axis, so face-on irises read 7-10 deg toward the nose (crossed) and three-quarter pairs read as looking away. The fix, face.ts EYE_READ, turns each eye by its lens's opening offset plus a lead toward the target. The director asked for frames at 1280x720 and 540p before the sweep (no walleye, no audience eye contact in an OTS).
  - The user's page section 8 has 18 before/after pairs.
  - Next: land the eye fix and the acting regressions on main, then `bash out/review/fullrev.sh HEAD full-r7` for the user (render through the reset).
- **Run 7 on main, first window (to 2026-10-21 ~09:45 UTC).** Each step was QA'd whole-film in both aspects against main before landing.
  - **Face:** 6e144c5b EYE_READ (pixar-face-r7). Each eye turns for the opening its lens sees, and both take the weighted mean of their seen reads, so the pair reads parallel and toward the target. Director-approved at 720p and 540p: 01 52, 01 87, 10 9/22, 07 5, 16~the-number 10, 15 44.5. The eye pass is clean on all 36 films. Off switch: `&toyeyeread=0`. The eyeline sweep of all films is running.
  - **Acting (pixar-acting-r7):**
    - 379ee15b HEAD_CLEAR: a brow rub or facepalm hand stays off the posed head; fixes 16 45.23.
    - bf89f33e: the PHRASE_TABLE edge eased; fixes 16 42.83, 12 39.27 and 15 22.60.
    - 96103a54/9d543f36 PHONE_READ: 11's phone is up in the close, its screen lighting his face.
    - WALL_CLEAR is parked as patches/acting-wall-clear.patch.
  - **Camera (pixar-keeper-int):**
    - 1cd7cae3: 08~air-gap re-pinned.
    - 19d46d1a: 04's 21.4 s close cut at 30.37 (`@shot ots JUNE`).
    - d67a322f: the lamp bead at 1.77 m (off June's bun in 14).
    - 52c65ef4: HOLD_WIDES; 10's 9:16 wide at 41.82 holds still.
    - 7a100492: MOVE_CUT waits sitSettle 1.6 s (04 3.45→4.70, 09 OTS, 16 9.06→10.31).
  - **The user's page:** section 9 (`python3 out/review/mk9.py`) has 6 pairs: four eye clips, the phone, the brow rub.
  - **full-r7 is rendering:** `bash out/review/fullrev.sh HEAD full-r7` at 9d543f36 → out/review/full-r7 (out/wtrev :5184/:5185, started 09:43 UTC, ~1.5 h).
  - **Next:**
    - Keeper: the 9:16 wides past the edge after sits (a follow change; whole-show QA).
    - Acting: the twins (13 LOOK_BACK.tail, 15 from CHEAT_REAL), 09~sl elbow, the cup release, 08's swing, glance-listen.
    - Face: lip-sync frame by frame, then June's laugh.
    - At the next freeze, re-pin every hand pin with a readback check (10, 08~air-gap, 04's new OTS, the MOVE_CUT pins).
- **Run 7, second window (10:40-12:45 UTC 2026-10-21), paused at 76% (resets 15:40 UTC).**
  - **On main:**
    - Face:
      - bb426ab1: the silent l ("talk/walk/would").
      - f7b44af6 SMILE_CHEEK: June's smile lifts round apples instead of nose-to-mouth ridges.
      - ba4005ae NECK_AO off: the "jowl line" under every jaw was the occlusion bake counting the neck. Colour only; it was director-approved from orbits and collar crops.
      - In QA at the pause: the teeth fix (TEETH.smile, TEETH_SHOW.k, LAUGH_FACE.teeth): the laugh's teeth curve and stay ivory instead of one glowing bar.
    - Acting:
      - d6b2a127 LOOK_BACK.behind: 13's twin-pose back to the release's level.
      - Built on next-acting-r7, in QA: STAND_ARMS (each character's own hanging-arm habit, against the mirrored twin-hands) and WALL_KEEP (06's open-window hand no longer through the wall and glass).
    - Camera (pixar-keeper-int, finished and stopped):
      - 4efa4d48: 19's laugh close 12 cm higher.
      - 4d6309f5 WIDE_WHOLE.widenPort 1.3: 9:16 wides that can't hold everyone widen and hold still; 20 wides in 14 films.
      - Before them (09:00-10:00): 1cd7cae3, 19d46d1a, d67a322f, 52c65ef4, 7a100492.
      - At the next freeze, check every hand pin reads back.
  - **full-r7** (all 36 at 9d543f36, eye fix included, before the laugh work) is complete in out/review/full-r7: durations equal full-r6's, audio in all. **pixar-review-r7** (fresh eyes) is reviewing it; findings go to `<M>/review-r7/findings.md`, then into show-notes/pixar/review-r7.md.
  - The user's page: section 9 (`python3 out/review/mk9.py`) has 8 pairs: eyes x4, phone, brow rub, 13 lookback, June's laugh.
  - **RESUME HERE (after 15:40 UTC):**
    1. face-r7 and acting-r7 resume themselves at 15:42: land the teeth, STAND_ARMS and WALL_KEEP.
    2. Write review-r7.md from the reviewer's findings and route them: camera items to a fresh keeper (model opus, out/wt-k2/wt-kdev, :5196-5199), acting to acting-r7, face to face-r7.
    3. Face continues with lip-sync timing (envcorr.mts 0.421) and r-rounding.
    4. When the round's fixes are in, run full-r8 (`bash out/review/fullrev.sh HEAD full-r8`) for the user. A release only on the user's word; before it, archive superseded revs (films-site at 19,303 of 20,000).
- **Run 7, third window (from 15:41 UTC 2026-10-21).**
  - The second window ended at 99% after the pause; the builders' WIP was saved on their branches. 2bcb0c34 is review-r7.md: no blockers. The director judged what the reviewer didn't reach: eye-lines fixed, June's laugh natural, lip shapes right.
  - **Running:**
    - pixar-face-r7: the teeth, SPEECH_VOWEL (WIP 6435e6ec), r-rounding, and 07's blink-open jump.
    - pixar-acting-r7: STAND_ARMS and WALL_KEEP, then 11's phone-close head drop and lens stare, 13's "One try." lunge, 16~the-number's hands-up, 13~ai-checks-ai's opening sit, 10 26.00's head nudge, and the temple pose three times.
    - **pixar-keeper-r7b** (new): 15's fridge highlight, 14~warning's blown-out cardigan, and checking 19's raised laugh close.
  - **Next:** full-r8 when these land.
  - **Wrapped at 18:40 UTC at ~80%; the next window opens at 20:40 UTC.**
  - **Landed this window:**
    - Face:
      - 7909f798 SPEECH_VOWEL: vowels take their length from the clean voice. envcorr 0.421 -> 0.436.
      - 80b3f183 EYE_FAR: June's far eye keeps her smile in three-quarter views.
      - b9a3baab: the eye-motion probe and survey. Eye motion is calm; the one fault is eyes pinned at 20° in long held looks.
      - r-rounding is right as it was. The "basement" vowel fit was dropped.
    - Keeper:
      - 4d4bd001: 14~warning's clean single.
      - cc570d66 RIM_CLEAR: no fridge streak in 15/05; 14/10 patches gone.
      - fc867ff3: the centred lens, so soft areas no longer shift.
      - 19's laugh close left as it is.
    - Acting:
      - 9b519c08/01c78ceb WALL_KEEP.
      - f77ba940 PHONE_READ.hold: 11's ending, no head drop or lens stare.
      - f2268dc8: side seeds, so June is seated from 13~ai-checks-ai's first frame.
      - 0917e1e5 RATIO: "one in ten" counts one finger.
      - ad31641a REACH_FACE: 13's "One try." keeps his face readable.
      - 66177ea8: listening tilts ease over 0.4/0.9 s; fixes 10 26.0.
      - fc10bde5: HEAD_LENS on the eyes; fixes 07 19.66's stall.
      - 8805fa54 MIND_AS: two of the three temple poses varied.
      - 8b5cd8a2 &toyoff.
      - STAND_ARMS parked (patches/acting-stand-arms.patch).
  - **Running through the pause:**
    - Acting's combined whole-show QA lane, about 6-7 h a side: base 9d543f36 into `acting-r7/fall/base` (:5212), new 8b5cd8a2 into `acting-r7/fall/new` (:5213).
    - **full-r8** (`bash out/review/fullrev.sh a80d3ebb full-r8`, :5184/:5185): all 36 films with everything above except AWAY_LENS.
  - **RESUME HERE (after 20:40 UTC):**
    1. Check full-r8 is complete: 36 mp4s with audio, durations equal to full-r7. Link it at the top of section 9 (mk9.py intro) and tell the user.
    2. Resume face-r7 on AWAY_LENS (HEAD_LENS is on main).
    3. Resume acting-r7 to qadiff the combined lane, then bisect and fix anything new.
    4. If the weekly limit allows, run a fresh-eyes review of full-r8 (opus, one agent, a token budget). Otherwise leave full-r8 for the user.
    5. The weekly limit (87% at 18:30) runs out in the next window: wrap everything cleanly before it does. A release only on the user's word.
- **Run 7, fourth window (from 20:43 UTC 2026-10-21; weekly 87% at the start).**
  - full-r8 is complete: 36 mp4s with audio, and every duration equals full-r7's. It's linked at the top of section 9 of out/review/index.html (mk9.py).
  - Resumed: face-r7 on AWAY_LENS, and acting-r7 on the combined lane's qadiff (both sides on book-01 at 20:45, with about 23 films a side to go).
  - Started: reviewer review-r8, one opus agent with no code edits, a 2.5 h budget and findings in `<M>/review-r8/findings.md`. It checks:
    - that r7's items are fixed;
    - the films r7 never reached (18, 18~enforce, 00, 19, 16~the-number after 17.5);
    - a whole-show pop scan.
  - **review-r8** is done (docs/progress/show-notes/pixar/review-r8.md). There are no blockers, and r7's items are all confirmed fixed. Its items were routed:
    - **face-r7**: the pinned eyes, which are AWAY_LENS's test cases (18~enforce 12.5, 18 15, 14~warning 11.6, 19's far eye), then the double blinks (12 29.7, 13 56.8).
    - **acting-r7**: after its qadiff, 18's closing-line pout and stiff Felix, the 18 2.0 pencil cup and the 05 55.4 temple pose.
    - **pixar-keeper-r7b**: 18 56.3-59.3, June's button on the back of her head, and Felix's silver hair rim in 18 (low priority).
  - **Keeper done (d14720aa, notes 76f1d925).** 18's closing line is now a close on June's face (`@shot close JUNE` in 18-the-plan.md, cut at the same 56.30, pinned like her 40.77 close). It's QA-clean in both aspects: Felix's twin-hands in 18 went from 2 to 1, and 18~enforce is identical. **At the next freeze's re-pin, add 18 i 10 to the hand pins to check.** The pair is on the review page as 9-closing.
    - Felix's silver hair is parked. The cause is the window's area light, and three.js can't limit it to certain objects, so any fix changes every film's hair and needs a whole-show look session.
  - **Face done (83d046d5).** AWAY_LENS is perform.ts `EYE_HOLD` (2a669657, 60a04ffc, 9f579818). In a long held look away, the head turns and dips with the eyes after a beat, so the irises settle off their limit: 18~enforce 12.5 goes from about 20°/26° to 14°/16°. The switch is `&toyeyehold=0`.
    - Also: `TURN_BLINK.apart` fixes the double blinks at 12 29.9 and 13 57.1, and `EYE_FAR.read` 0.4.
    - QA-clean on 18, 18~enforce, 14, 11 and 08~air-gap (11's cloth-through went from 4 to 3). Lids and irises are as the base in 12, 13 and 19.
    - Still open: the lid and iris check on the other 26 films, the pucker holes, and eyes held at their limit by other rules (14 14.07 LOOK_BACK, 11 43.1 reading, 18 15-17 HEAD_LENS).
    - The pair is on the review page as 9-awaylens.
  - Acting's f2217826 MIND_AS.held: 05 55.4's "thought experiment" is now an open hand, not the temple.
  - **Acting done (notes bbd37062).**
    - ab016e88: in 18's ending, WARM_OPEN gives June's "stadium." an open palm, and LISTEN.button has Felix take her answer in with a soft laugh out at 58.65 (also in 05's ending).
    - review-r8 #8 (18's pencil jar) is parked as `patches/acting-wall-reach.patch`. It was clean in 18, but in 06 it pushed Felix's forearm 3.3 cm into his chest.
    - The combined lane has 21 of 36 films diffed with nothing new from acting. The new lines are the body's tee slivers and the keeper's accepted 9:16 items. The other 15 films are still running on :5212/:5213; diff them with `bash <M>/acting-r7/tools/fdd.sh > <M>/acting-r7/fall-diff.txt`, then grep for NEW or WORSE.
  - **Wrapped at 22:45 UTC (weekly 93%).** All builders are stopped and main is a6946902. Running through the end of the week:
    - **full-r9**: `bash out/review/fullrev.sh a6946902 full-r9`, log `out/logs/fullrev-r9.log`. It's all 36 films with everything above: EYE_HOLD, the single blinks, 18's closing close and button, and 05's open hand.
    - **The combined QA at a6946902** on 18, 05 and 18~enforce in both aspects, base `&toyeyehold=0` against new HEAD: `<M>/combo-r9/run.sh`, which writes `<M>/combo-r9/diff.txt` and ends with COMBO-ALLDONE.
    - Acting's lane: the other 15 films.
    - Face's lid and iris check on the other 26 films (:5192/:5194, see pixar-face.md).
  - **23:58 UTC (weekly 94%): the user asked for the weekly limit to be used to 100%, ideally within 45 minutes, with everything resumable.** These were started, each told to write its RESUME HERE before trying anything and to push WIP as patches or branches:
    - face-r7: the pucker holes.
    - acting-r7: the next try on acting-wall-reach.patch.
    - keeper-r7b: Felix's hair as an opt-in switch, off by default.
    - Reviewer review-r9-eyehold: r8 against r9 for EYE_HOLD regressions, findings in `<M>/review-r9/findings.md`.
    - **If the limit cut them off, read each builder's RESUME HERE and `<M>/review-r9/findings.md` first.**
    - 00:15 UTC (95%): added reviewer review-r9-lips, a lip-sync survey of 8-10 new samples on full-r9, with findings in `<M>/review-r9-lips/findings.md`. Route its faults to face.
    - 00:40 UTC: keeper's `&toyhairwin=0.15,0.5` (707991e4, off by default; notes a3a75013) turns Felix's hair from silver back to dark brown at the window in 18. It's byte-identical to main when off, with stills in `out/review/10-hairwin-*.jpg`. The keeper is now running the whole-show window look and would make it the default only if every shot is clean.
    - 00:50 UTC (weekly 97%): the combined QA at a6946902 is clean on 18 (both aspects) and 05 (landscape), with the same counts as `&toyeyehold=0`; 18~enforce is still running. review-r9-lips is on a second pass of about 6 samples in 02, 04, 07, 12, 16~the-number, 17~china and 19, appending to `<M>/review-r9-lips/findings.md`. **If the cut-off stops it, copy any new samples into review-r9.md.**
    - 00:58 UTC: acting landed 81d29eee, WALL_KEEP.reach with a body floor, QA-clean on 06, 18 and 18~enforce. 18's pencil jar is fixed and 06's forearm stays clear, so all of review-r8's acting items are done. The combined lane is at 35 of 36 with nothing new from acting; only 18~enforce is left, with the command in pixar-acting.md (042805fc). Acting is now on the 08/13 head swing in walks.
    - 00:32 UTC: added reviewer review-r9-portrait, a 9:16 spot check at a6946902 via frames.ts on :5184, findings in `<M>/review-r9-port/findings.md`. Route framing items to the keeper.
    - **00:30 UTC: review-r9-eyehold found a regression from EYE_HOLD (director-confirmed at 15 15.3).** In downward holds, the head bows until the mouth is hidden, often mid-line:
      - 15 15.3-16.9, Felix (strong);
      - 17 35.0-36.9, Felix (strong);
      - 13 61.6-63.9, Felix;
      - 01 92.3-94.0, Felix;
      - 02 3.8-4.4, where Felix's laugh is shrunk.
      Sideways holds improved (18~enforce confirmed). 14~warning 11.6 is unchanged, and 18 15-17 is only slightly better. The findings are in `<M>/review-r9/findings.md`. It's routed to face-r7: cap or drop the downward pitch, and damp it while speaking or laughing. **No release with EYE_HOLD as it is at a6946902.** If face-r7 didn't land a fix, either fix it first or switch it off by default (`&toyeyehold=0` is the off switch).
    - **01:15 UTC: the bow is fixed, on main as f196119c (fix 08c2a311).** EYE_HOLD.pitch.down is 0.06 rad, against 0.25 sideways, and is zeroed while speaking or laughing. 15, 17, 13, 01 and 02 match `&toyeyehold=0`, and 18~enforce keeps its sideways turn. QA-clean on those six films in both aspects, apart from one edge-of-band framing flag at 17 36.875. Director-checked on face-r7/v/h3_sheetA.png. **full-r10 is rendering at f196119c** (`out/logs/fullrev-r10.log`, about 1.5 h). Next run: check it, then swap section 9's link from full-r9 to full-r10.
    - Face then started the W of "one": a 40 ms W key at pucker 0.7 that the jaw doesn't wait for. A WIP fix is in patches/face-wone-wip.patch, not QA'd or judged.
    - Face's lid and iris check finished clean on all 26 films (fab4c770).
    - Combined QA on 18 is clean, with the same counts as `&toyeyehold=0`. The diff in combo-r9/run.sh had a path bug, so for 05 and 18~enforce rerun `python3.11 tools/toyqa/qadiff.py <M>/combo-r9/base/land <M>/combo-r9/new/land book-NN`, and the same with port.
- **Run 8 (from 04:30 UTC 2026-10-22; the user reset the limits early and said to continue).**
  - full-r10 (f196119c) is complete: 36 films with audio, durations equal to full-r9. It's linked at the top of section 9 in place of full-r9.
  - The scheduled `iabied-pixar-run8-resume` is disabled, since this director is running. Re-create one at the next weekly wrap.
  - The keeper landed two phone-cut fixes at the end of run 7:
    - aa15b718: 10 41.8's 9:16 wide keeps June in frame;
    - 0174b8c3: 13 63.9's "One try." on Felix, with live's reaction cuts restored.
  - Neither is in full-r10. WALK_SIDE isn't on main yet: its push was rejected unnoticed, and it's now 56bc99e1 on next-acting-r8, pending the sweep.
  - Resumed builders:
    - **face-r7: lip-sync**, from review-r9: the W of one/once, quiet lines opening wide, the open on "a", the final "oo", fast rounding, the pucker holes.
    - **keeper-r7b: the 9:16 blockers**: 19's final wide, 13's establish, then the visible 9:16 items and the hair look.
    - **acting-r7**: the WALK_SIDE sweep, then the eyes held at their limit by its own rules (14 14.07 LOOK_BACK, 11 43.1 reading, 18 15-17 HEAD_LENS, 14~warning 11.6), then STAND_ARMS.
  - Face landed a9226134 (merged as 7a606f97, confirmed on origin/main). The W of one, once, one's, someone, anyone, everyone and no one is now a 0.09 s full pucker with the jaw waiting. It's clean on all 27 films in the face pass; envcorr went 0.4363 -> 0.4357. Director-checked at 03~look-inside 12.8, and the pair is on the review page as 9-wone. Face is now on quiet lines opening wide.
  - Face landed 2379dc88 JAW_CEIL (confirmed on origin/main). Above a knee of 0.55, a syllable's jaw eases toward a ceiling set by the line's mood: 0.85 untagged, 0.72 quiet, 0.68 hushed, intense unchanged at 1.0. envcorr went 0.436 -> 0.459 and one-frame jaw jumps 1654 -> 1165. The face pass is clean on 9 films in both aspects, and the off switch is `&toyjawceil=0`. Director-checked at 13~ai-checks-ai 17.9, and the pair is on the review page as 9-quiet. Next from face: the silent w of "two", ROUND_WAIT and STRESS.secMax, in the whole-show face pass.
  - Keeper landed 49e227f8: 13's 9:16 establish keeps Felix. 19's final 9:16 wide has a clip pair (9-port-19) showing Ada in the doorway; the landing report is pending.
  - Landed and confirmed on origin/main:
    - keeper 4056335e: 19's final 9:16 wide holds Ada's entrance and Felix. With aa15b718, 0174b8c3 and 49e227f8, all four 9:16 blockers in review-r9 are fixed.
    - acting 49c3c28c: WALK_SIDE, clean against today's main; only 13 moves.

    The four 9-port pairs and 9-walkside are on the review page.
  - Acting found that 14~warning 11.6's corner eyes are face.ts EYE_READ's extra turn for the lens (a three-quarter single), so they belong to face. It's trying LENS_FAR (key `lensfar`) for 18 15-17. The keeper is testing the hair cap (`&toyhairwin`) as the default, after its whole-show stills came back clean.
  - Face landed 34b5e827, confirmed on origin/main: lip-sync batch 2 plus the pucker holes. It covers the silent w of "two", ROUND_WAIT, STRESS.secMax, LIPS_MIN, REDUCED_LIPS, and SEAL.mid/PUCKER.hole/FUNNEL.sealMid. The face pass is clean on all 34 speaking films, envcorr 0.459. Director-checked at 17~china 6.9, and the three 9-lips2 pairs are on the review page. Still open: "we" at 07 28.7 (FV_OVER).
    - The aligner work is next. 6.3% of words have voice peaks too far from the aligner for the fit to accept, and 262 syllables are fitted onto a hiss.
      - Step A, voiced peaks only (envcorr 0.465), is in patches/face-voiced-fit-wip.patch.
      - Step B, still to do, lets a word with no voiced peak borrow a neighbour's surplus peak. That's the fix for "eighty-six".
  - The keeper landed 1c114759 (confirmed on origin/main): HAIR_WIN on by default, cap 0.4, warm 0.5. Felix's hair stays brown at the window in 18 and 18~enforce. Director-checked at 18 13.75: browner, with a faint cool sheen left at the back. The keeper's whole-show stills were clean.
    - It's now on the visible 9:16 items: 18 23.37 in QA, 01 29.9, 06 1.7 and 10 15.5.
    - A whole-show speaker-in-frame scan of 9:16 wides found two more lost reaction cuts (10 72.4, 11 23.8). Their fix is in QA.
  - **The keeper's 9:16 work is done (cfb9b02f), all confirmed on origin/main.**
    - The blockers: 19 (4056335e), 13 at 0 (49e227f8), 10 at 41.8 (aa15b718) and 13 at 63.9 (0174b8c3).
    - The visible items: 06 1.70 (65c16fb6), 10 14.86 (d208f355), 01 29.07 (6c686ba0) and 18 23.37 (59621445).
    - The lost reaction cuts: 10 "So listen." and 11 "Our?" (5a941a33).
    - The hair cap on by default (1c114759).
    - A whole-show speaker-in-frame scan is clean in 16:9. 9:16 leaves 11's "Our?" first 0.6 s (as live) and 10 46.06, where Felix's 0.75 s line is off-screen in the switch-walk wide; I accepted that rather than add a cut.
    - **New hand pins for the next re-pin:** 13 two FELIX i 13; 10 wide i 12; 19 wide i 15; 13 establish i 0 plus HOLD_WIDES; 06 close i 1; 10 two OKAFOR i 5; 01 wide i 5; 18 wide i 5; 10 two JUNE i 17 (released t0 73.39); 11 two JUNE i 4. Plus 18 i 10 from run 7.
    - Every pair is on the review page.
    - The keeper's 9:16 check of the 22 films the spot check didn't cover is clean, with no changes (61fdf450). It noted, but didn't fault, June's dark foreground head in 05's establish and wide, Felix's soft hand in 15's over-the-shoulder, and 08's laptop lid. Every 9:16 film has now been looked at.
  - Acting landed 514416b2, SEAT_TWIST.reach 1.3/1.45. June's eyes come off the corners in her smiling close at 18 15.0-16.6, and heads move up to 8° in 00, 01, 14, 14~warning, 18, 18~enforce and 19. PICK_PITCH is in QA, and 14 14.07 is diagnosed.
  - Face landed 51208f38 (merged as 1bcb698e, confirmed on origin/main), the voiced fit.
    - speechalign.mts fits a syllable only to a voiced peak. A one-syllable word with no voiced peak borrows a surplus peak from the word before, at most 0.25 s, 32 times over the show.
    - src/show/speech-align.ts is regenerated. No timing JSON was touched and voice.ts was not run.
    - envcorr went 0.459 -> 0.466 and closures are unchanged; vowel visibility is slightly lower on unstressed syllables. The face pass is clean on all 34 films.
    - 14's "eighty-six" says "six" with the voice. The pair is on the review page as 9-voicefit.
    - Left: six's first s, "we" at 07 28.7 (FV_OVER) and "your" at 04 7.5 (MISREAD.oo).
  - Acting landed 849d3a1e PICK_PITCH (confirmed on origin/main). In 11 at 43.1, Felix's head dips up to 0.15 rad toward the phone on the table before he picks it up, only while he isn't speaking. Only 11 moves, with the same counts. The pair is 9-pickpitch, and 9-seatreach covers 18's eyes.
    - Held eyes: 18 15-16.6 and 11 43.1 are fixed. 14 14.07 is open: the head lags the eyes during a fast body turn to sit, which needs head pacing; see pixar-acting.md.
    - 14~warning 11.6 (EYE_READ's lens turn) and 18 16.8 (EYE_HOLD's onset) were routed to face.
    - STAND_ARMS v3 is starting.
  - **Face wrapped (a89c6c32), six landings this window**, all confirmed on origin/main: a9226134 (W of one), 2379dc88 (JAW_CEIL), 34b5e827 (batch 2 and the pucker holes), 51208f38 (voiced fit), 69b5e44d ("your" rounded) and 958df91d (EYE_HOLD.thing: a held look at an object turns the head about 0.4 s sooner, 18 16.8).
    - 14~warning 11.6: measured in the camera's view, the pair reads toward June in both aspects with EYE_READ; easing it undid approved shots, so it was reverted. It needs the reviewer's exact frame and aspect before any change.
    - Open: "we" at 07 28.7, six's first s, and "FAC-tories", which wasn't reproduced. FIT_MAX is kept as a knob.
  - Acting wrapped (539295ea).
    - On main: WALK_SIDE, SEAT_TWIST.reach and PICK_PITCH.
    - Parked: patches/acting-turn-reach.patch (14 14.07; it whips heads on walks in 08 and 13) and patches/acting-stand-arms.patch v3 (it adds 4 cm wrist jumps at 15 2.60 and 10.63 where the arms switch poses).
  - **Window 1 of run 8 wrapped at 07:40 UTC (5-hour 70%+, weekly about 12%).** All builders are stopped.
    - **full-r11** is rendering at 539295ea into out/review/full-r11 (16:9, log out/logs/fullrev-r11.log).
    - **full-r11-port** is new: all 36 phone cuts at 720x1280 with audio (out/review/fullrev-port.sh, out/review/full-r11-port).
  - **(Done; history.) RESUME HERE (window 2, after the 09:30 UTC reset):**
    1. Check full-r11 and full-r11-port: 36 mp4s each with audio, durations equal to full-r10. Link both at the top of section 9 (mk9.py intro) in place of full-r10, and tell the user.
    2. Run a fresh-eyes review of full-r11 with both aspects, one or two opus reviewers. Cover:
       - the lip-sync batch (JAW_CEIL and the voiced fit change every film; watch for mumbly or under-open mouths on normal lines);
       - WALK_SIDE, SEAT_TWIST, PICK_PITCH and EYE_HOLD.thing;
       - the 9:16 framing against the keeper's fixes;
       - the hair.
       Route findings to face, acting and keeper.
    3. Open items:
       - Face: "we" at 07 28.7, six's first s, and 14~warning 11.6 (needs the exact frame and aspect).
       - Acting: 14 14.07 (turn-reach, with head pacing during a fast body turn) and STAND_ARMS v3's pose-switch jumps.
       - Body: the cardigan/tee slivers (not visible at full size).
    4. Before any release, which happens only on the user's word: re-pin every hand pin (the keeper's list above, plus 18 i 10 and 14~warning's single), archive superseded revs, and do the release recipe in pixar-keeper.md.
  - **Window 2 started at 09:20 UTC** (5-hour 77% before the 09:30 reset, weekly 13%). full-r11 had all 20 main films in 16:9, and full-r11-port had 18; the side scenes were still rendering. Started, all opus, no code edits for the reviewers:
    - **review-r11-lips:** review-r9's lip-sync faults, r10 against r11; 8-10 fresh samples checking for JAW_CEIL or voiced-fit regressions on normal lines; June's laugh. Output `<M>/review-r11-lips/findings.md`.
    - **review-r11-act:** a pop scan of all 36; WALK_SIDE, SEAT_TWIST, PICK_PITCH, EYE_HOLD.thing and the bow fix, r10 against r11; the hair; 14~warning 11.6's exact frame; Felix's point. Output `<M>/review-r11-act/findings.md`.
    - **review-r11-port:** the keeper's 9:16 fixes, then a whole-show 9:16 pass. Output `<M>/review-r11-port/findings.md`.
    - **pixar-face-r8:** "we" 07 28.7 (sequence the W after the F's hold), then six's first s, then forwarded findings.
    - **pixar-acting-r8:** STAND_ARMS v4 (one eased weight over every hanging-arm source), then 14 14.07 (head pacing in a fast body turn), then forwarded findings.

    Both builders land QA-clean steps on main with checked pushes, and write their RESUME HERE before each try.
  - **10:06 UTC: full-r11 and full-r11-port are complete.** Both have 36 films with audio, durations equal to full-r10, and the phone cuts at 720x1280. Both are linked at the top of section 9 in place of full-r10; full-r11-port/index.html is a copy of full-r11's page with narrower players.
  - **review-r11-lips is done.** No regressions, and the W and quiet-line faults are fixed (review-r11.md). Its faults went to face, worst first:
    - June's post-laugh eye pop at 19 51.0-51.4 (director-confirmed);
    - six's i, too wide;
    - "we";
    - 01 31.5's early tongue;
    - the 2-frame pucker blur.
  - **review-r11-port is done.** Every keeper fix holds; 06 1.70 is only better. Its two visible faults went to a fresh keeper, pixar-keeper-r8 (trees wt-k2/kdev/props, ports 5196-5199):
    - 18~enforce 0-3.13: June stares into the lens in the 9:16 opening wide (director-confirmed);
    - 06 7.0-8.13: the back of Felix's head.

    The keeper also has the 9:16 settle after cuts, plus the subtle items in review-r11.md.
  - **review-r11-act (interim):** four NEW 16:9 jump cuts (director-confirmed), from the 9:16 reaction cuts that 5a941a33 and 0174b8c3 restored:
    - 13 66.10 and 67.80
    - 11 24.30
    - 10 72.57

    Routed to the keeper as its priority: make those cuts 9:16-only. Eye items went to face: the exact frames of 14~warning 11.83 and 13.03 in 16:9, and 19 28-34's far iris. Notes went to acting: 14 34.5's quick turn and the point's stiff hold. The rest is in review-r11.md.
  - Keeper landed 3fd63be6, confirmed on origin/main. The 9:16 opening wides of 18~enforce (0-3.13) and 18 (0-1.70) are now shot from 16:9's side: Felix speaks facing us, and June looks up at him instead of into the lens. Director-checked on a strip; the live release had the stare too. The cause was the eye-line cheat pushing a seated look into LOOK_BACK's band; acting is to scan for the same path elsewhere.
  - **review-r11-act is done.** Its final report adds nothing beyond the interim. Its alternative cause for the jump cuts, the framing following SEAT_TWIST's heads, went to the keeper to check against r10 before fixing.
  - Face landed 4873bc75, confirmed on origin/main: LOUD, FIT.lineMap and FIT.hiss.
    - Six's s brings the teeth together for 3 frames, and its i is smaller (jaw 0.52 -> 0.40). Director-checked on a strip; the pair is 9-six.
    - LOUD is show-wide: a syllable's jaw scales by 1 + 0.025 per dB against its line's median, clamped to -10..+3 dB.
    - envcorr went 0.4651 -> 0.4730, and the face pass is clean on all 34 films. The off switch is `&toyloud=0`.
    - I asked face for evidence that normal lines don't go mumbly: jawpeaks, the 8 biggest stressed-syllable losses, and 9-loud pairs for 01 10.3 and 05 47.6.
    - **LOUD accepted as is.**
      - Jaw p50/p90 by mood barely move: untagged 0.62/0.79 -> 0.61/0.79, intense p50 0.60 -> 0.64.
      - 2 of 480 stressed content words lose more than 0.12, both phrase-final.
      - On the director's mouth crops of 01 10.3-12.9, before and after are nearly identical.
      - Pairs: 9-loud for 01, 05 and 18. The pre-existing pucker hole on "Good" (18 22.5) is on face's later list.
  - Acting landed d6433ae5 TURN_SIT, confirmed on origin/main. At 14 14.07 June's look stays within her head's and eyes' reach as she turns to sit; her eyes are asked 8-14 deg, down from 53-78.
    - Only sits move (04, 09, 10, 13, 14, 15 and 16; heads by 11 deg at most), and the QA counts are the same in both aspects. The old turn-reach patch is removed.
    - Director-checked on a 6 fps strip: natural, no new motion. The pair is 9-turnsit.
    - STAND_ARMS v6 is in whole-show QA, and the LOOK_BACK cheat scan is running.
  - **Eye-line items found by measurement (12:20 UTC):**
    - **14~warning 11.6-13.2, Felix's single.** Face measured it: June is 58 deg off the lens as seen from Felix. His head already points at her (about 44 deg round), and his eyes turn only 5-7 deg in their sockets. So the corner-iris read is the camera angle. Routed to the keeper: re-aim the single nearer June's eye-line (under about 30 deg), keeping the hand pin's eye level.
    - **The cheat into LOOK_BACK.** Acting's scan of all 36 films in both aspects found the lens cheat pushing a look on a person past LOOK_BACK's band at these spots:
      - 18 and 18~enforce, the 9:16 establish (fixed by the keeper's 3fd63be6);
      - 10 16:9 30.6-31.0: Felix turns from Okafor at the door to the lens at about 31.2. Visible, and not caught by the reviewers;
      - 10 9:16 31.6-32.8;
      - 13 3.0-3.2;
      - 06 9:16 0.0-0.4;
      - 15 2.2.

      The fix is CHEAT_BACK (branch next-acting-r8-cheatback, key `cheatback`): a cheat never pushes a look on a person further round than 0.5 rad past the true look, or past LOOK_BACK.max. It lands after STAND_ARMS if the QA is clean.
  - Keeper landed 70bd09d5 (and 594e87da, two scripts' exec bits), confirmed on origin/main. **The four 16:9 jump cuts are fixed.**
    - The restored reaction cuts now play in 9:16 only, through `@shot port <spec>` (director.ts PORT_SHOT, one shot list per aspect). full-r10 had no cut at any of the four, so the cause was the restored cuts, not SEAT_TWIST.
    - The 16:9 shot lists of 10, 11 and 13 equal f196119c's, with cameras within 2 mm and 0.05 deg. The 9:16 cameras and speaker scan are unchanged.
    - QA counts are the same, and 13's cloth goes 1 -> 0.
    - Director-checked on a 30 fps strip of 13 67.7-67.9: before jumps, after is a smooth move. The pair is 9-jumpcut.
    - The keeper is now on 14~warning's single, which measures 58 deg off-lens in 16:9 and 38 deg in 9:16. The try swings it toward June's eye-line: 29 deg in 16:9 (a clean over-the-shoulder) and 27 deg in 9:16.
  - Face landed 86fd170c LAUGH_GLOW, confirmed on origin/main; it touches only perform.ts's laugh lines.
    - Out of a laugh, the squint (at most 0.2) and cheeks (0.15) ease out over 1.2 s, and the upper lids rest 0.05 lower.
    - The worried brow, the brow pulse, UPPER's raise and the accent return over 0.7 s, not 0.2-0.35 s. At 19 51.27-51.40 the inner brow had jumped 0.26 -> 1.30.
    - The toy-qa counts are the same on 19, 01, 02, 09, 14 and 13~ai-checks-ai, in both aspects.
    - Director-checked on an eye strip at 51.1-51.9: the brows come in lower and flatter, with no white above the iris. Soft, not startled. The pair is 9-laughglow.
  - The keeper's diagnosis of the rest of the 9:16 items:
    - **06 7.0-8.13:** Felix turns about 180 deg through the window side to the homework, so no camera keeps his face; the live release has the same. The fix is editorial, (a) in both aspects: cut to the homework insert on his look, about 7.2, after his line. The keeper builds it after 14~warning's single, as a rule that cuts an insert on a look at its prop; a shot-list diff must show it fires only in 06.
    - **The settle after cuts (06 1.70, 08 1.70, 10 33.23):** the camera is still from the first frame; the blur is the subject finishing a move, which covers about 3x more of a 9:16 frame. Left alone.
    - **18 51.43's shirt:** the tee turns into the window's backlight. A show-wide light change, so left alone.
  - Keeper landed f0a5cbac, confirmed on origin/main. **14~warning's single now swings toward June's eye-line:** Felix's look is 58 -> 29 deg off the lens in 16:9 (now an over-June's-shoulder) and 38 -> 27 deg in 9:16.
    - QA: 16:9 other-in-single 0 -> 1 (her shoulder, intended); the 9:16 laptop occluder 8 -> 17%, below his chest.
    - Director-checked: he clearly looks at her, and the face reads frontal and warm. The pairs are 9-eyeline and 9-port-14~warning.
    - Polish asked, if cheap: the 16:9 foreground is about 30% blurred cardigan with no head (close to review-r7's old note). A sliver of her hair or jaw, or less shoulder, would help.
  - Acting landed 79b72fdb STAND_ARMS, confirmed on origin/main. Each character has their own hanging-arm habit, with the fingers following the forearm, carried by one weight that eases round sits and stands.
    - Whole-show QA, 36 films in both aspects, against `&toyoff=standarms`:
      - twin-hands go down in 13 (5 -> 0), 15, 08, 16, 18, 13~ai-checks-ai, 06~learn-values and 10;
      - 06 penetration 3 -> 1, and 18~enforce skin-through 2 -> 0;
      - v1's failures stay gone;
      - two harmless new lines: 08's tee sliver moved, and 09~speed-limits' base run loaded with its props out of place.
    - Director-checked on a 2 fps strip of 15 4.8-8: natural, no jumps. The pair is 9-standarms.
    - CHEAT_BACK is next, narrowed to the LOOK_BACK cap only, so 06's two-shot cheat and 13's walk are untouched. It fixes 10 31.2.
  - Keeper landed ecd4ee45, confirmed on origin/main: the 9:16 wides of 05~retrain (0-3.60) and 06~learn-values (0-4.80 and 13.15) frame the speaker, not the empty table.
    - QA counts are the same in both aspects.
    - Director-checked on stills: Felix is bigger and central in 05~retrain, and both figures are larger in 06~learn-values. Pairs in 9-port-*.
    - 06 LOOK_CUT's shot-list diff over 36 films, both aspects, changes only 06 (the close runs 1.70-7.20, the insert from 7.20). Its QA is running.
    - The 14~warning shoulder polish is being probed: about 18% shoulder at the same 29 deg eye-line.
  - Keeper landed 8cf13715 and a5c980bc, both confirmed on origin/main.
    - **8cf13715 (06 LOOK_CUT):** the homework insert cuts on Felix's look at 7.20, not 8.13. Off switch `&toylookcut=0`.
      - Only 06 changes in either aspect, the QA counts are the same, and there's no jump before the cut.
      - Director-checked: about 0.25 s of his turn, not 1 s of the back of his head. Pairs: 9-lookcut and 9-port-06.
    - **a5c980bc (14~warning shoulder polish):** June's shoulder is about 17% of the frame, not 30%, with the eye-line at 30 deg. Director-checked. **The keeper's list is done; it's wrapping.**
  - Face landed 7845eb02 FV_W, confirmed on origin/main. In "if we" (07 28.7), the f's bite holds 2 frames, then the lips round for the w. It fires 7 times; the face pass is clean and envcorr is unchanged. Director-checked on a mouth strip; the pair is 9-fvw.
  - **Window 2 wrapped at 13:45 UTC (5-hour 79%, weekly 26%). The user is switching accounts: a NEW SESSION ON ANOTHER ACCOUNT takes over from here.** Keeper and acting are wrapped; face was told to stop and push. Every landing this window is checked on origin/main and director-checked on frames:
    - **face:** 7845eb02 FV_W, 4873bc75 LOUD and six's s, 86fd170c LAUGH_GLOW;
    - **acting:** d6433ae5 TURN_SIT, 79b72fdb STAND_ARMS v6;
    - **keeper:** 3fd63be6 (18 and 18~enforce 9:16 establish), 70bd09d5 PORT_SHOT (the four 16:9 jump cuts), f0a5cbac and a5c980bc (14~warning's single), ecd4ee45 (05~retrain and 06~learn-values 9:16 wides), 8cf13715 LOOK_CUT (06).

    out/review/index.html section 9 has 56 pairs, every one described.
  - **Face's last two landings (on origin/main, not yet director-checked; full-r12's review covers them):**
    - a9d11486, LEAD.th and TH_RISE: the TH tongue comes out with its sound, at 01 31.5;
    - c555bd4e, EYE_FAR.read 0.8: 19 28-34's far iris sits nearer the middle.

    Face's WIP is on branch next-face-r8:
    - cb01401a, TONGUE_OUT_JAW plus SPELL.ooLax for "Good" at 18 22.5's hole. Its face pass was stopped part-way.
    - cd2622dc, the pucker blur parked as patches/face-wrel-wip.patch. That patch exists only on that branch.
  - **14:00 UTC: full-r12 is rendering at fb3dd3fc** (origin/main at the wrap, with every landing above):
    - out/review/full-r12 (16:9, log out/logs and qA/qB.log);
    - out/review/full-r12-port (9:16), on :5184/:5185.

    Both index.html pages are written. The renders are nohup'd and take about 1.5 h.
  - **Window 3 started 14:15 UTC on another account** (5-hour 0%, weekly 95%). The user asked to use the weekly limit to 100% within about 20 minutes on real work, with everything resumable. The director's `<M>` is `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad`. full-r12 was rendering (2/36 16:9, 1/36 9:16 at 14:15). Six opus agents started, each told to write its RESUME HERE before every try and push WIP to a branch:
    - **pixar-face-r9:** the TH tongue (TONGUE_OUT_JAW), the 19 far-iris clip pair, "Good"'s hole (SPELL.ooLax), the pucker blur; WIP branch next-face-r9.
    - **pixar-acting-r9:** CHEAT_BACK try 2 (QA and land), then 14 34.5's look pacing; WIP branch next-acting-r9.
    - **pixar-acting-r9b:** 16's point hold (gestures.ts); WIP branch next-acting-r9b.
    - **pixar-keeper-r9:** 14~warning 11.85/13.07 Felix's eye-line in his single (routed from face), the 9:16 settle after cuts, relwide/widescope/regtimes reading the 9:16 list; WIP branch next-keeper-r9.
    - **review-r12-a / review-r12-b:** the window-2 landings at full size, pop scans of full-r12 against full-r11 (16:9 / 9:16), LOUD on more lines, a 2 fps watch; findings in show-notes/pixar/review-r12.md.
    - Added at 14:22 UTC: **review-r12-c** (lip-sync of full-r12, its section of review-r12.md), **pixar-face-r9b** (the tongue band in 01 30.80-30.87's laugh; WIP branch next-face-r9b, worktree out/wt-face-r9b), **storage-audit** (report in docs/progress/storage-2026-10-22.md; removes only regenerable build outputs, defers old worktrees to the user).
    - Added at 14:32 UTC (the burn was slow: weekly still 95%): **pixar-face-r9c** (the W's pucker blur, taken from face-r9; branch next-face-r9c), **pixar-acting-r9c** (14 34.5's look pacing, taken from acting-r9, who does CHEAT_BACK then the scan's other cases; branch next-acting-r9c), **pixar-body-r9** (the cardigan/tee slivers; branch next-body-r9), **pixar-keeper-r9b** (18 51.43's shirt in the backlight: diagnose, land only a scoped fix; branch next-keeper-r9b), **review-r12-d** (the 15 side scenes and live | r12 against the floor).
    - 14:40-14:50 UTC: the Mac's load average hit ~650 (builders' QA lanes plus full-r12), so every builder was told to cap itself at 2 QA lanes / 2 render workers. Added CPU-light reviewers: **review-r12-e** (live | new side-by-sides of the 21 main films at out/review/lvn/index.html, one-line verdicts), **codereview-face-r8** and **codereview-acting-r8** (read-only code review of run 8's landings; findings in review-r12.md).
    - **15:07 UTC: the user reset the usage limits (5-hour and weekly both 0%) and asked to go back to the normal crew and keep going.** Wrapping (each lands only QA-clean work, else pushes WIP and an exact RESUME HERE): face-r9b, face-r9c, acting-r9b, acting-r9c, keeper-r9b, body-r9, review-r12-d, review-r12-e. Staying: **face-r9** (then r9b's laugh tongue and r9c's pucker blur from their notes), **acting-r9** (CHEAT_BACK, then r9c's look pacing and r9b's point hold), **keeper-r9** (then r9b's shirt diagnosis), **review-r12-a/b/c** (16:9, 9:16, lip-sync; a also takes d's leftover side scenes). The code reviewers finish their one pass. The QA-lane cap goes back to 4 once the extras stop.
    - 15:15-15:45 UTC, the extras wrapped (none landed code; each left an exact RESUME HERE): keeper-r9b's CLOTH_WIN (dcd73748 on next-keeper-r9b, off by default, unrendered; the note also offers leaving it, since a back-lit front goes dark) -> keeper-r9 after its list; acting-r9c's look-pacing diagnosis (lookTurn finishes 0.28 s after the cue; the 260 deg/s is more than the head's 189 by design, so the body adds to it) and acting-r9b's POINT_LIVE (72627ca0 on next-acting-r9b; the aim is NOT low, his hand sits at chest height) -> acting-r9; face-r9b's laugh-tongue cause (the jaw opens ~3 frames before the upper lip lifts; fix (a) drops the resting tongue in laughs) and face-r9c's W_EASE (be4ecedc on next-face-r9c) -> face-r9; body-r9's census (08 only: two 9:16 slivers, unjudged at full size) stays in pixar-body.md.
    - **NEW MUST-FIX (worse than the live floor), from review-r12-e's live | new of 01 (out/review/lvn/):** 01 42.2-43.1, June's close on "My job was making sure the AI...": half-closed lids, eyes forward/down, mouth corners up, so she reads sleepy or sly; live has her eyes open and on Felix, worried. Present since full-r10 at least (director's crops `<M>/dir/lids-r10-r12.png`). Routed to face-r9 (lids, mouth corners) and acting-r9 (where she looks). Only 01 of the 21 main films has a live | new pair so far; the rest is worth finishing (review-r12-e's section of review-r12.md has the method and the retime mapping).
    - **~17:00 UTC: full-r12 is complete** (36 + 36 mp4s with audio, durations equal to full-r11 in both aspects) and linked at the top of section 9 (mk9.py intro swapped; previous: full-r11). Reviews of it, in review-r12.md: 16:9 (a) no new jumps on all 20 main films, every window-2 landing natural; 9:16 (b) all 36 clean, no blockers; lip-sync (c) FV_W, six, LOUD and the laugh's eyes fixed, the TH still wrong (face's fix in QA), new: the late f at 17 9.2 / 19 43.9 and a tongue-rise interior glitch (18 22.77, 03~look-inside 13.73-14.23, 19 44.33); the code reviews' LAUGH_GLOW brow drop and STRESS.secMax CONFIRMED on frames (f). All routed to face-r9 / acting-r9.
    - **Keeper-r9's list is done:** 97839ce1 (14~warning's single nearer June's eye-line, both aspects; clips 9-eyeline/9-port-14~warning-11.3-13.5-r9), 033e9f20 (reaction cuts per aspect), 04932124 (the tools read the 9:16 list). The 9:16 settles are subject motion (the camera holds from the first frame); left. **CLOTH_WIN is NOT landed and waits for the user's word** (dcd73748 on next-keeper-r9b; it brightens Felix's back-lit tee at 18 51.4-55.5 from dark brown-ochre to ochre, face unchanged; stills out/review/9-shirtback-book-18-*.jpg). **14~warning's re-pin values changed** (they replace step 4's): land single FELIX i 2 (t0 11.54) ang -0.86 (every key), k 0.55, z 0.8, lead 0, dy 0.25; port single FELIX i 2 (t0 11.54) ang -0.8 (every key), k 1, z 1, lead 1, dy 0.25. The keeper is now on review-r12-b's optional 9:16 items.
    - **Correction (~17:15 UTC): 01 42.2-43.1 is NOT a must-fix.** review-r12-e's live | new pairs were misaligned: an input `-ss` on the live fMP4 HLS lands on the next 4 s segment, so live was read ~3 s late (out/review/lvn/hls-seek-check-01.png). Aligned on the release render (out/scenes/book-01_1920x1080.mp4, which matches the HLS at 42 dB), live has June's lids just as low (out/review/lvn/book-01-42.1-lids-aligned.png); acting's gaze.mts found the same look in live. It's polish now (face's lids, acting's look-away lever). review-r12-f fixed the script (live from out/scenes) and is redoing the pairs. **For any live | new work: read live from out/scenes/<id>_<WxH>.mp4 with an accurate seek, never an input -ss on the HLS.**
    - Face landed **31fbbc23** (TONGUE_OUT_JAW: the TH's tongue draws back as the jaw opens; LEAD.th 0.01, TH_RISE 0.06 over two frames; `&toythjaw=0` off), on origin/main. Director-checked on a mouth strip of 9-th3-book-01-30.6-32.4 (`<M>/dir/th3.png`): the tongue no longer lies flat over the lip in a wide-open mouth; a small tip shows as the TH begins. Modest, natural. review-r12-a and -b are done (no new faults in either aspect; review-r12.md); review-r12-f is redoing live | new with live read from out/scenes.
    - Keeper landed **3ce52896** (9:16 pins: 08~air-gap 3.37-10.87 June's line framed closer, fov 40 -> 26; 05~retrain's 9:16 close z 1 -> 0.8 so the laptop glow no longer fills the bottom third; occluders 1 -> 0 and 2 -> 0; clips 9-port-08~air-gap-3.0-11.2-r9, 9-port-05~retrain-3.3-10.5-r9). Left: 05 44.5's wide (the master holding Felix's face) and 06's 8.3 s homework insert (`&toylookcut=0` gives live's 7.5 s back; a cut to June would add one the live edit lacks). **Add to the release re-pin list:** book-08~air-gap port ots JUNE i 1 (t0 3.37) ots {D 1.5, th 0.38, hk 0.35, fov 26}; book-05~retrain port ots JUNE i 1 (t0 3.57) adj z 0.8; book-05~retrain port ots JUNE i 3 (t0 11.98) adj z 0.8. The keeper's list is empty (CLOTH_WIN waits on the user; then the release re-pin).
    - Face landed **942c7b79** (LAUGH_GLOW's brow let-go eases in over the laugh's fade; was a one-frame drop 0.45 s before a laugh's end), on origin/main. Director-checked on a brow strip of 9-glowin-book-13~ai-checks-ai-13.6-15.4 (`<M>/dir/gi.png`): the double-exposed drop frame is gone; the brows lower smoothly. **pixar-face-r10b** started (~17:40 UTC) in the keeper's slot, on face.ts items (the laugh's tongue band, the tongue-rise glitch, 01 43.8's lid band, June's lid rest polish); face-r9 keeps the lipsync.ts items (W_EASE, secMax, the late f, "Good", THER-mostat, 11 38.70).
    - Face landed **ae6da645** (STRESS.like 0.5: a listed secondary stress with a more open vowel than the primary's opens half way toward its own height; `&toystresslike=0` off) and 10263f02 (a partial `&toyjawceil=` no longer makes the jaw NaN), on origin/main. Director-checked "afternoon" (12 45.19) on a mouth strip of 9-stress-book-12-44.4-46.4 (`<M>/dir/st12.png`): the "af" now opens to a real vowel for 3 frames instead of a slit; natural. **pixar-acting-r10b** started (~18:20 UTC) on 14 34.5's look pacing, then 16's point hold, then two minor live-floor items (05 55.2 and 14 31.5 lost their gestures: the temple taps were removed on purpose but the replacements sit below the close's frame). acting-r9 keeps CHEAT_BACK (try 7, timeboxed ~45 min, then park), WALK_SIDE's flip, TURN_SIT's take-up, the 01 42.2 look-away polish, 06 1.70.
    - **review-r12-f finished live | new on all 21 main films** (out/review/lvn/index.html; live read from out/scenes): better than live in 04, 06, 10, 11, 12, 18; the rest the same; worse only the two lost gestures above (minor, acting). The code reviews' frame checks are under each finding in review-r12.md.
    - Face landed **36af95dd** (W_EASE: "one"'s w lets its pucker go with the jaw; the vowel's jaw rises over 0.12 s), on origin/main. Director-checked on a 9:16 mouth strip of 9-wblur-book-10-19.6-21.4-port (`<M>/dir/wb.png`): the smeared frame with the grey line across Okafor's mouth is gone; pucker, a clean half-open frame, then the vowel. Natural.
    - **~19:05 UTC: full-r13 is rendering at e0b56358** (out/review/full-r13 16:9 via fullrev.sh, out/review/full-r13-port 9:16 via fullrev-port.sh; servers :5184/:5185 from out/wtrev; both index pages written). It adds since full-r12: the TH (31fbbc23), LAUGH_GLOW's ease-in (942c7b79), STRESS.like (ae6da645), the jawceil guard (10263f02), W_EASE (36af95dd), 14~warning's single (97839ce1), reaction cuts per aspect (033e9f20), the 9:16 pins for 08~air-gap and 05~retrain (3ce52896). When both have 36 mp4s with audio and durations equal to full-r12, swap section 9's intro (mk9.py) to full-r13, rebuild (mk8.py, mk9.py) and run a short review like review-r12's.
    - Face landed **f86590a0** (ALIGN.share 0.08: a word's voice fit that took the next word's syllable is dropped; `&toyalignshare=0` off), on origin/main; not in full-r13. Director-checked on a mouth strip of 9-latef-book-17-8.4-10.0 (`<M>/dir/lf.png`): "If we" now bites the f with "If", then rounds for the w, then opens; before, the rounding came first and the bite landed on "we". CHEAT_BACK try 8 is QA-clean on 10 (squashed on next-acting-r9-land; 01's QA pending). full-r13 is slow (load ~540 with four render queues and the builders' QA): 4/36 in each aspect at 19:45 UTC.
    - Acting landed **fcc5080e CHEAT_BACK** (try 8; only where the lens is 100-120 deg round behind the body, let go of through walks; the lens fade keeps the cheat from turning a look past 0.6 x how far round the true look already is; never past LOOK_BACK.max), on origin/main; not in full-r13. Scope: 10, 06 Felix 1.0-1.25, 01 June's walk-in 3.25-5.25 (up to 27 deg); the rest under 6 deg. QA 10 and 01 both aspects: head-whip 7 -> 5, the rest the same. Director-checked on 4 fps strips of 9-cheatback{,-port}-book-10-29.5-33 (`<M>/dir/cb.png`, `cbp.png`): in 9:16 Felix no longer turns his face to the lens and whips back at 31.37; he stays toward the door and Okafor. acting-r9 is on WALK_SIDE.cam (23087f3f) and TURN_SIT's gate (86676db3) on next-acting-r9.
    - Face landed **6c1b7fd3 + 83976037 "Good"** (MIN_WORD.voice: a word's lips form no earlier than its own vowel allows; the lax oo as UL, a loose rounding; the face tools count UL as rounded), on origin/main. Its commit title says "WIP" but its face pass on all 34 speaking films, both aspects, was clean before the push (`<M9>/qa/GD`; face-r9 confirmed). Director-checked on a mouth strip of 9-good-book-18-21.4-23.4 (`<M>/dir/gd.png`): the dark keyhole 5-6 frames before the voice is gone; closed lips, then a soft oval on the vowel. Under face passes: next-face-rjaw (THER-mostat, R vowels), next-face-loudlips (JAW_CEIL's lip ratio vs LOUD).
    - Acting-r10b landed **852bbf26 POINT_LIVE** (16 29.9-31.6: Felix's held point settles and drifts instead of freezing; `&toyoff=pointhold`), on origin/main; QA-clean per its note. Director-checked on a 4 fps strip of 9-pointhold-book-16-28.5-32.5 (`<M>/dir/ph.png`): subtle at strip size, no jumps, the pose as before. acting-r10b is on LOOK_THING's timing (14 34.5) and tried MIND_LIFT for the lost gestures; acting-r9 found WALK_SIDE.cam and TURN_SIT's gate latent so far (no film moves) and is scoping THINK_BACK (01 42.2's look-away side). full-r13: 13/36 16:9, 12/36 9:16 at 20:00 UTC.
    - **~20:40 UTC: the user changed tack.** This is the final round of the book-scene (Pixar) edits for now; they'll give directed feedback later. The work moves to polishing the music videos (docs/progress/mv/README.md). The four Pixar builders were told to land what's clean within ~20 min, park the rest and wrap. acting-r10b wrapped: POINT_LIVE landed (852bbf26); **parked on next-acting-r10b (head e01a0255): LOOK_THING** (14 34.5 seated looks at a thing at ~150 deg/s, waiting for the looker's word; scope 14, 13, 01, 17, 09b; QA pending) **and MIND_LIFT** (the gestures that replaced the temple tap ride 12 cm higher so the close sees them: 05 55.8, 14 32.0, 07~a-little-care; QA pending); the exact commands are in pixar-acting.md's RESUME HERE. full-r13 (e0b56358) keeps rendering at low priority (niced); when both aspects have 36 films, swap section 9 to it as before.
    - **The book-scene round's final state (~21:45 UTC; all four builders wrapped, every landing checked on origin/main):**
      - **face-r9** (nine landings, each face pass 0 issues): 31fbbc23 TH, 942c7b79 LAUGH_GLOW ease-in, ae6da645 STRESS.like, 10263f02 jawceil guard, 36af95dd W_EASE, f86590a0 the late f (ALIGN.share), 6c1b7fd3 + 83976037 "Good", 89416310 ROUND.rJaw (THER-mostat), e9935d4d loud lips. Parked: next-face-lids (mouth corners on worried lines, 2aabb83d).
      - **face-r10b:** 8c0d6d5f LAUGH_TONGUE (01 30.8's band), 4ddb53dd TONGUE_JAW (the tongue-rise streaks/card; visible flicks 2791 -> 155), e0c286c0 TONGUE_SEAT (19 44.33). Parked: FACE_STROBE (761d4304 on next-face-r10b; the 01 43.8 9:16 blink drawn as stacked edges; render cost and QA pending), LIDS.stack (60cff54c on next-face-r10b-lids; June's down-look lid a little higher; no face pass yet).
      - **acting-r9:** fcc5080e CHEAT_BACK, 83a9a6dd WALK_SIDE's band gate, 58cf271f TURN_SIT's short walk. Parked: THINK_BACK (patches/acting-think-back.patch, next-acting-r9-think 898182e7; reads better on 01 but moves ~20 films' thinking glances).
      - **acting-r10b:** 852bbf26 POINT_LIVE. Parked: LOOK_THING and MIND_LIFT (next-acting-r10b e01a0255).
      - **None of these after e0b56358 is in full-r13.** The next whole-show render (full-r14) should be made at the head once the user's directed feedback starts the next book-scene round. Each builder's RESUME HERE has its open list and exact commands.
    - **full-r13 (e0b56358) and full-r14 (8bdadcb1) are complete** (36 + 36 each, audio, durations equal) and **full-r14 is linked at the top of section 9** (it has every landing of the book-scene round). The user reviews it and gives directed feedback next.
    - **If the limit cut them off:** read each builder's RESUME HERE (window 3 section) and review-r12.md first, then continue this block's steps 1-5 below (full-r12's check and mk9.py swap are still the director's).
  - **RESUME HERE (run 8 window 3, a new session on any account; written 13:45 UTC 2026-10-22):**
    0. **Read first, in this order:**
       - CLAUDE.md;
       - this file's top section "THE USER'S VERDICT";
       - this run-8 block;
       - docs/progress/show-notes/pixar/review-r11.md (the full-r11 reviews and where each finding went);
       - each builder's RESUME HERE: pixar-face.md, pixar-acting.md, pixar-keeper.md.

       **Standing rules:**
       - Never deploy or release without the user's word.
       - Every browser is Playwright's Chrome for Testing (`channel: 'chromium'`), never the user's Chrome; tell every builder.
       - Use Opus (`model: "opus"`) for every agent.
       - Commit small and push to main; no attribution lines or model names in commits.
       - Verify every landing: the push's exit status, then `git fetch && git merge-base --is-ancestor <sha> origin/main`.
       - Never run git in ~/Dropbox/code/iabied-musical. Work in ~/code/iabied-musical.
       - Natural and calm beat critic scores.
       - Run each 5-hour window to about 90-95%, and use the weekly limit to 100% while keeping everything resumable: builders write their RESUME HERE before each try and push WIP as branches or patches.
    1. **full-r12 (started 14:00 UTC at fb3dd3fc).** Check `ls out/review/full-r12/*.mp4 out/review/full-r12-port/*.mp4 | wc -l` and `pgrep -f render/render.ts`. If it's neither running nor complete, the scripts skip finished films, so re-run them; if main has moved, render at the new head under a new name:
       - `bash out/review/fullrev.sh <sha> full-r12` builds out/wtrev, serves :5184/:5185 and renders 16:9 in two queues; it skips finished films.
       - Once both servers answer, run `bash out/review/fullrev-port.sh full-r12-port` (9:16 at 720x1280 from the same servers).
       - (full-r12-port/index.html is already written.)

       When both have 36 mp4s with audio and durations equal to full-r11 (an ffprobe loop), swap section 9's intro in out/review/mk9.py from full-r11 to full-r12 and full-r12-port. Rebuild with `python3 out/review/mk8.py && python3 out/review/mk9.py`, then tell the user what's new since full-r11:
       - **lip-sync:** "we", "six", the loudness rule, June's softer post-laugh eyes;
       - **acting:** June's turn to sit at 14 14.07, the standing-arms habit;
       - **camera:**
         - the four 16:9 jump cuts gone (9:16 keeps the reaction cuts);
         - 18 and 18~enforce's 9:16 opening without June's lens stare;
         - Felix looking at June in 14~warning;
         - 06's cut to the homework on Felix's look;
         - 05~retrain's and 06~learn-values' 9:16 wides on the speaker.
    2. **A short fresh-eyes check of full-r12**, one or two opus reviewers, no code edits, ffmpeg only, findings written after every item:
       - a frame-difference pop scan of all 36 in both aspects, against full-r11;
       - each landing above at its time;
       - LOUD on 6-8 more normal lines;
       - a whole-show 2 fps watch for anything unnatural.

       Use review-r11's method (scratch folders `<M>/review-r11-*`) as the model.
    3. **Builders' next items** (each builder's RESUME HERE has the detail):
       - **face:** the TH tongue leading the sound at 01 31.47; 19 28-34's far iris (EYE_FAR.read); the 2-frame pucker blur; the pucker hole on "Good" at 18 22.5.
       - **acting:**
         - CHEAT_BACK try 2: code on branch next-acting-r8-cheatback (3c588594), tsc-clean, no QA yet. It fixes Felix turning from Okafor to the lens at 10 31.2-32.0 in 16:9, and its parked try's 9:16 head-whip at 31.20.
         - 14 34.5's look pacing.
         - 16's point hold, held dead level.
       - **keeper:** nothing open but the release re-pin. Left as agreed:
         - the 9:16 settle after cuts at 06 1.70, 08 1.70 and 10 33.23 (subject motion);
         - 18 51.43's shirt in the backlight (a show-wide light change);
         - tools relwide/widescope/regtimes reading only the 16:9 shot list.
       - **body:** the cardigan/tee slivers (not visible at full size).
    4. **Before any release, only on the user's word:**
       - Re-pin every hand pin: the run-8 window-1 list above plus 18 i 10, and pixar-keeper.md's window-2 list:
         - 18 and 18~enforce port establish i 0;
         - 14~warning single FELIX i 2, land ang -0.78 / k 0.6, port ang -0.7;
         - 05~retrain port establish i 0;
         - 06~learn-values port establish i 0 and port wide i 4.
       - Archive superseded revs; never delete.
       - Follow the release recipe in pixar-keeper.md.
    5. At the next weekly wrap, re-create a one-time scheduled resume task. The weekly limit resets 2026-10-26 10:00 UTC.
  - **RESUME HERE (run 8, after the weekly reset on 2026-10-26 10:00 UTC):**
    0. A one-time scheduled task, `iabied-pixar-run8-resume`, fires at 2026-10-26 10:10 UTC and starts a fresh director with these steps. If a director is already running, it should stand down.
    1. `git pull`. **full-r10 (f196119c, with the bow fix) was rendering at the cut-off: check 36 mp4s with audio and durations equal to full-r9, then link it in place of full-r9.** full-r9 is done: 36 films with audio and durations equal to full-r8, linked at the top of section 9 with a note on the EYE_HOLD downward-bow fault, at 00:30 UTC on 10-22. Once face's EYE_HOLD fix is on main, render full-r10 (`bash out/review/fullrev.sh <commit> full-r10`) and swap the link.
    2. Read `<M>/combo-r9/diff.txt`, acting's lane (fdd.sh) and face's lid and iris check. Route anything NEW or WORSE to its builder: face for EYE_HOLD or the blinks, acting for WARM_OPEN or LISTEN.button.
    3. Open items, in order:
       - Face: **EYE_HOLD's downward bow first (review-r9.md; a must before any release)**, then review-r9's lip-sync items: the W of "one"/"once" (10 of 10 fail), quiet lines opening wide (5 films), the widest open on the letter "a" rather than the stress, unstressed vowels as wide as stressed ones, fast "we"/"was"/"broke" rounding, the final "oo" of two/to/do/who, and "eighty-six". Then the pucker holes on rounded vowels ("Don't" at 16 30.8, "sure" at 01 40.9), and eyes held at their limit by other rules (14 14.07 LOOK_BACK, 11 43.1 reading, 18 15-17 HEAD_LENS, 14~warning 11.6).
       - Acting: **WALK_SIDE did NOT reach main.** acting's push of 4c53f87f was rejected, and its loop misread git's output as success. It's re-applied as 56bc99e1 on branch next-acting-r8 and lands only after the whole walk-film sweep. Every other landing reported in run 7 was checked on origin/main at 05:00 UTC 10-22: 08c2a311, 81d29eee, aa15b718, 0174b8c3, d14720aa, ab016e88, f2217826, 60a04ffc, 9f579818, 2a669657, 707991e4. The earlier WALK_SIDE claim follows: It's QA-clean on 13 and 08 in both aspects, and 13's shoulder-to-shoulder swing is now one turn. Check the other walk films with a look behind: 01, 05, 06, 10, 14, 15, 18, 19 and the side scenes. The off switch is `&toyoff=walkside`. (History: WALK_SIDE was WIP on next-acting-r7d (off switch `walkside`): it fixes 13 3.0-3.4 but adds a 46° step at 08 13.9. Its next step is to make the hard gate a weight, or hold the entry side for the whole walk; see pixar-acting.md.) Then STAND_ARMS. The wall reach is done (81d29eee). The combined lane (9d543f36 vs 8b5cd8a2) is complete over all 36 films with nothing new from acting, and its servers are stopped.
       - Keeper: **the 9:16 wides that drop the speaker or the scripted actor (review-r9.md: 19's final wide loses Ada and Felix, 10 41.8, 13 0-6.9, 13 63.9). These come before any release that ships phone cuts.** The keeper checked them against the live release (d505594c, 4bcbe395). **10 41.8 and 13 63.9 are regressions from newer rules**; 13 63.9 is a lost reaction cut, since live cut to Felix for his line. 19's end and 13's start are already in the live release. The fix plan is in pixar-keeper.md, and the hair cap WIP is saved as a patch. Then the window light on Felix's hair (`&toyhairwin`, opt-in; the whole-show look).
    4. A release only on the user's word. Before one: archive superseded revs (never delete) and re-pin every hand pin, including 14~warning's single and 18 i 10.
- **RESUME HERE (run 5):** (1) `git pull`; check the full renders are complete (36 mp4s in out/review/full, else run resume.sh); (2) read pixar-face.md and pixar-acting.md › RESUME HERE and relaunch both builders fresh (model "opus") on the open items there (the laugh, lip-sync, eyes, the point at June), with the same brief as run 5 (the user's notes above); (3) add the 7-* before/after clips to out/review/index.html for the user; (4) the user's notes on the full renders come next; release only after the user approves.

## Run 3 (started 2026-10-19 00:00 UTC on the 18-core M5 Mac, `Macbook-Pro-14-M5-128GB`)

**Where the work lives now:** a git clone OUTSIDE Dropbox, `~/code/iabied-musical` (R). The Dropbox copy (`~/Dropbox/code/iabied-musical`) was half-synced from the other Mac (its git objects were missing, its tree days stale), so run 3 never runs git there. Gitignored assets are linked into R from Dropbox: `.env.local`, `ref/book`, `out/films-site` (25 GB, all 56 folders), `assets/models`; `public/.cache` and `public/films/*.mp4` are copies; `ref/pixar/` was rebuilt with `tools/gauntlet/fetch-ref.sh` (the user approved the download, 2026-10-19).
- Worktrees and ports: R on :5178 (shared, the director's), `out/wt-face` :5191, `out/wt-body` :5207, `out/wt-acting` :5211, `out/wt-props` :5188 (keeper's QA). Builders commit in their own worktree and push `HEAD:main`.
- `<M>` for run 3: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/f357b1fc-1d35-416d-b848-fa0eda5fe374/scratchpad` (the builders' shared preamble for run 3 is `preamble-run3.md` there; its text is the briefs' preamble with the paths above).
- Sign-ins: Vercel is signed in; **wrangler's token expired** (the user runs `npx wrangler login` before the films deploy); gh is signed in.
- This Mac renders about 6x faster than Bens-MacBook-Pro-5: a full release of the 36 films should take well under the 10 h measured there.

## RESUME HERE (end of run 3, 2026-10-19 ~14:45 UTC; for run 4 after the weekly reset, Friday 2026-10-24 16:00 UTC)

**(SUPERSEDED: do not deploy these renders, see the user's verdict above) THE RELEASE: RENDERED, DEPLOY PENDING (2026-10-19 ~16:40 PDT).** The user decided to release the run-3 version now. All 36 films are rendered and packaged in `out/films-site` at the freeze **cf33357e** (the re-pin of f4759fcb: 35 films' cameras read back, finaldiff 0 moved). The films deploy failed three times on the user's airplane wifi, so the site was NOT deployed and `scene-films.ts` was reverted to the live revs (a88f2298). **To finish, on a good network:**
- `cd ~/code/iabied-musical && bash render/release.sh "the Pixar pass, run 3 (freeze cf33357e)" book-01:r6 book-05:r5 book-15:r3 book-02:r4 book-03:r5 book-12:r4 book-08:r4 book-07:r4 book-17:r3 book-09:r4 book-04~real-case:r5 book-01~why-quit:r3 book-07~a-little-care:r5 book-18~enforce:r3 book-08~air-gap:r3 book-06~learn-values:r3 book-03~look-inside:r3 book-09b:r4 book-10:r3 book-13:r3 book-19:r3 book-18:r3 book-16:r3 book-11:r4 book-04:r5 book-00:r5 book-06:r4 book-14:r3 book-16~the-number:r3 book-09~speed-limits:r3 book-15~the-cures:r3 book-17~china:r3 book-13~ai-checks-ai:r3 book-14~warning:r3 book-11~balance:r3 book-05~retrain:r3` (the lists are also in `out/release/qA.txt` and `qB.txt`). It re-sets the revs, commits, deploys the films (wrangler is signed in), waits for every master to answer 200, then deploys the site from HEAD and makes the phone cuts (`out/scenes/<id>_<rev>_540p.mp4`, send them with SendUserFile).
- The site deploy builds HEAD: if run-4 builder code is on main by then, that's fine (the scenes play as pre-rendered HLS streams), but check the site plays.
- `out/films-site` has 19,416 files (Cloudflare Pages allows 20,000 per deployment on the free plan) including 105 Dropbox "conflicted copy" files; before the NEXT release, prune revs no longer live (ask the user first) or the deploy will exceed the limit.
- The freeze QA: 17 films at f4759fcb and all 15 sides at cf33357e: nothing blocking (known classes only; 18 51.8 and the 09~speed-limits temple hand checked at full size).
- `render/queue-served.sh` renders against an already-served build (the preview tool's launch.json entries served the stale Dropbox copy's old build; serve release builds by absolute path).

**Run 4 (started 2026-10-19 ~16:40 PDT, the user: "keep making these films flawless Pixar quality", use the weekly limit to 100%, wrap up near it with a full handoff):** pixar-face, pixar-body, pixar-acting, pixar-keeper relaunched fresh on critic r17 (worktrees out/wt-face :5191, wt-body :5207, wt-acting :5211, wt-props :5188; `<M>` = the director's scratchpad, recreated after a reboot wiped run 3's).

**Where it stands:**
- HEAD (run 3's last code: 77835383 face/acting/body/fixer, then c9310685 face; notes to 4e65cb03 and after) is the best version yet. **Nothing from the Pixar pass is released**; all 36 book films are live at 83b9c6ff.
- Blind critics this run (score table below): r11 3,3,3,3,3,3,2,3,3,2 → **r14 3,4,4,4,3,3,2,3,4,3**, **r16 3,4,4,4,3,3,3,3,4,3** (overlap 3), **r17 3,4,3,4,3,3,2,3,4,4** (polish 4, no must-fix). Steady at 4: face, eyes, acting. Oscillating 3–4: lips, polish. Stuck at 3: appeal, body, hands, posing. Overlap 2–3.
- The bar (two blind critics in a row at 4+ on every row) is not met.
- **The user's release decision (2026-10-19 ~15:00 UTC): release the current best version now** ("freeze, full QA, re-pin, render and release all 36 films, and send the phone cuts"; the user runs `npx wrangler login`). The freeze is HEAD 9c69bbd6 (code as of c9310685/77835383). After the release, run 4 continues the gauntlet toward the bar for a later release.
- Every builder's note in `show-notes/pixar/` opens with a RESUME HERE for run 4: pixar-face.md, pixar-body.md, pixar-acting.md, pixar-keeper.md (the release recipe and the freeze tooling), pixar-fixer.md (the release sweep of 15 films and its accepted items). Parked patches with headers: `show-notes/pixar/patches/` (acting-lift-open, body-table-fingers, face-june-lower-face, keeper-glass-move, body-pinch-page, body-shoulder-bounce).
- A scheduled task `iabied-pixar-resume-run4` fires once at 2026-10-24 09:15 PDT to resume as director.

**Next session, in order:**
1. **Setup** (the clone `~/code/iabied-musical`, see "Run 3" below): `git pull`; `bash tools/toyqa/preflight.sh`; worktrees and vite per builder (face 5191, body 5207, acting 5211, keeper 5188 in out/wt-props + 5190 in out/wt-k2, fixer 5213, the release tree out/wt-rel at 83b9c6ff on 5189; restart any that died); relaunch the five builders FRESH (model "opus") from pixar-briefs.md + the run-3 preamble ([pixar-preamble-run3.md](pixar-preamble-run3.md): the briefs' preamble with the clone path, worktrees and "commit in your worktree, push HEAD:main"; fill in `<M>`) + their notes.
2. **Critic r17's largest gap (acting + body): June's weight.** The walk-in has no bob (01 1.60–2.10), and the sit is a straight-legged post then a 0.25 s drop (37.37–38.04) with no lean, head over knees, overshoot or settle; bun and hem never lag. Target frames in critic-r17.md › 3.
3. **The rows stuck at 3** and their named causes:
   - appeal (face + body): June's lower face a soft pouch in three-quarter (the parked face-june-lower-face.patch reshapes rig.ts FACE.june; untested), the cardigan's sack bulge at the back;
   - lips (face): open vowels still slits in three-quarter (the jaw doesn't travel enough; "job", "was", "years"), F/V tuck not reading;
   - hands (body): fingers as one block, a blob thumb, mirrored hands on "nine" and "Yeah, bug";
   - posing (acting): two-shots with matching silhouettes (one high/one low, one open/one closed), June's vertical poses with arms pinned;
   - overlap (body): critics split 2–3; it reads where the head moves big (r16 saw it), not on June's walk and sit, which need the weight first.
4. **The loop** as in run 3: a pack (`bash tools/gauntlet/pack.sh <commit> <dir> all 5199`, ~13 min here; move the .key.json out of the pack folder), a fresh blind critic with [pixar-critic-brief-run3.md](pixar-critic-brief-run3.md) (the briefs' critic text, made path-exact, plus the calibration line ("a 4 means clearly past 3 toward Pixar's description, with only minor gaps"), the verdict saved, a score row, the gaps relayed. **The run-3 lesson: every change must read in the pack's 480 px tiles, not only at full size.**
5. **Release** after two critics in a row at 4+ (or per the user's decision): pixar-keeper.md › "The release recipe". The user runs `npx wrangler login` first (expired 2026-10-19); vercel and gh are signed in; `out/films-site` (25 GB, 56 folders) is linked from Dropbox. This Mac renders far faster than the old one.

## Run 2's end state (history)


**Where it stands:**
- HEAD d61c6ef9 holds run 2's code; only docs commits came after it.
- **Nothing from the Pixar pass is released.** All 36 book films are live at 83b9c6ff (`scene-films.ts`).
- The bar is two critics in a row scoring 4+ on every rubric row. The latest blind critics are r9 (a3d9f7ad: 3,3,3,3,2,3,2,3,3,2) and r10 (d61c6ef9: 3,3,3,3,3,3,2,3,3,3); see the score table below.
- Every builder's note in `show-notes/pixar/` opens with a RESUME HERE written for another machine.
- How to set up a new machine for this thread: [../13-handoff.md](../13-handoff.md) › "The current thread".

**Next session, in order:**
1. **Setup**, from 13-handoff.md:
   - `tools/toyqa/preflight.sh`;
   - `tools/gauntlet/fetch-ref.sh` (ask the user before downloading);
   - one worktree and dev-server port per builder.

   Then relaunch the four builders fresh from [pixar-briefs.md](pixar-briefs.md) and their notes, with model "opus".
2. **The must-fixes** (they'd stop a release):
   - **June's legs pass through the chair** at 01 36.95–37.20 (acting). The fix is parked as `show-notes/pixar/patches/acting-chair-gap.patch`. It clears 01 but breaks 16's sit, which uses the same path; the patch header lists what broke.
   - **June's right hand goes into her cardigan:**
     - 5.4 cm at 01 96.10, from body's 3f25bac0 (the thumb root moved the lap hand);
     - 5.3–5.6 cm at 19 61.7–62.2 (acting).
   - **The 14 kettle** (acting with body): June's raised arm sinks into her jaw at 0.10–0.68, and her cuff goes into the kettle with no hand showing at 0.77–1.35.
   - Anything critic r10 marks MUST FIX ([critic-r10.md](show-notes/pixar/critic-r10.md)).
3. **Critic r10's largest gap: the talking face is locked.**
   - During a line the brows, forehead and head hold one pose, and only a small mouth moves.
   - The fix: a brow or head accent on every stressed word, a jaw 1.5–2× its neighbours that moves the chin's outline, and a new held brow shape at each phrase break.
   - That's acting's accents (acting.ts `LIFE`/`UPPER`) driving face's channels at a size that reads; the amplitude may need face's rig.
   - Critic r10 › "The single largest gap" has the frame-by-frame target for 01 "job" at 40.13–40.30.
4. **Critic r9's largest gap, still open: the body acts, not just the face.**
   - No seated rest with both palms flat on the table. Acting's a05bf3f3 (`REST_ATT`) is a first step.
   - Laughs (acting's 52466c8f) and listeners must read in the shipped wides and from the pack cameras.
   - The siblings mirror each other in the 19 dawn wide; break that.
5. **Then each builder's own list:**
   - **face:**
     - the mouth's inside;
     - Felix's eye-corner smudge and June's lash wing on the new socket;
     - the goggle lower lids;
     - stressed words at 1.5×.
   - **body:**
     - cardigan and overshirt fronts driven by the chest, so the overlap reads;
     - fingers out of one plane.
   - **keeper:**
     - watch 63d40130's key swing in 16 6.0–7.2 as a 12 fps strip;
     - QA HEAD;
     - Okafor's parity under the close light.
6. **The loop:**
   1. Render a pack: `bash tools/gauntlet/pack.sh <commit> <dir> all 5199`.
   2. Run a fresh blind critic (pixar-briefs.md › "The critic").
   3. Save its verdict to `show-notes/pixar/critic-rN.md` and add a row to the score table.
   4. Relay the largest gap to its builder.
7. **Release** only after two critics in a row score 4+ on every row.
   - The recipe is in [pixar-keeper.md](show-notes/pixar/pixar-keeper.md).
   - It takes about 10 h of rendering on a 10-core Mac.
   - The user signs in to wrangler and vercel themselves.

**Notes for the next director:**
- Since a377b446 the pack's free-camera moments are lit as wides; the close light shows only on its "shot" moments. Compare r10 and later critics with r9 with that in mind.
- Since 3b57f473 each moment in a category gets a different Pixar reference in its pair.
- Critic r8 wasn't blind (it judged ours against the bar directly) and scored higher (3,4,4,4,3,3,3,3,3,3). Compare the blind critics, r9 onward.
- Usage in run 2:
  - four fresh builders burned about 0.55–0.65% of a 5-hour window per minute;
  - a critic took about 8%;
  - each builder's read-in cost about 2%.
- Dropbox keeps renaming three tracked tools into conflicted copies (see 13-handoff.md). Never commit the deletions.

### History of the runs

**Run 2 (the user, 2026-10-18 17:05 UTC):** keep going to 90% of this 5-hour window (it resets 20:30 UTC), then through the next window to 90%, then leave everything committed and documented so a session on another computer and account can continue. The weekly limit reset at 07:00 UTC (0% at 17:05). At 17:15 the four builders relaunched fresh (model "opus") on critic r8's open items: pixar-acting the listener track, the laughs, Ada and the kettle; pixar-face the jaw sliver, June's cheek crease, the mouth amplitude and the lids; pixar-body the cuffs, the 14 cardigan backface, the hands and the bun; pixar-keeper a fresh QA baseline at 747b476a, the skin-through bisect and the close-up light. Plan: builders to ~85%, a review pack rendered at HEAD in the pause, a critic at the start of the next window, builders relaunched on its gap, a last pack and critic, then the cross-machine handoff.

**Run 1 (the user, 2026-10-17 ~17:00 UTC):**
- Work until Sunday midnight Pacific, **2026-10-18 07:00 UTC**, when the weekly limit resets. Then stop and report: before/after clips plus resume notes.
- Stop at **90% of each 5-hour window** (the user, 18:55 UTC; it was 80%) and resume right after it resets. Send builders the wrap-up at about 85%.
- Use gauntlet loops; compare honestly with Pixar.
- When it passes, re-render and release all 36 book films and send the phone cuts.

**The user's answers (2026-10-17):**
- Download the official Pixar trailers as the bar (done, `ref/pixar/trailers/`).
- Keep the characters and rebuild them at Pixar fidelity.
- Release when it passes.
- Stop at the weekly reset.

**Which machine:** this run is on `Bens-MacBook-Pro-5` (10 cores, 64 GB), not the 18-core Mac that finished the 83b9c6ff batch on 2026-10-13. Renders here are about 6× slower.

**Release blocker:** Cloudflare (`npx wrangler login`) and Vercel (`vercel login`) are signed out on this machine. The user signs in. Without that, renders are packaged locally and the release waits.

**Git:** Dropbox had split `main` into a conflicted copy (2026-10-15), so this checkout sat at 28461e60 while origin had the finished batch (0b3bd5bd). The two conflicted-copy files were moved to the director's scratchpad (`git-conflicted/`) and main rebased onto origin. If `git fetch` ever says "bad object refs/heads/main (… conflicted copy …)", do the same.

**Live now:** all 36 films at 83b9c6ff (scene-films.ts). The Pixar release takes each film's next revision (00 goes to r5, so the custom overture moves to r6).

**State (2026-10-18 06:35 UTC):** the run is over. At 05:55 the user asked to run to 100% of the window with a single fixer; pixar-fixer landed r8's three must-fixes (note: `show-notes/pixar/pixar-fixer.md`): 93cffaed (Felix's jaw band softened; a thin lavender sliver remains at the jaw's bottom edge in 16, probably another mesh), facf93f8 (June's collar roll kept outside her neck), 26244a87 (the 14 1.7 s head snap: the over-the-shoulder side now comes from the master wide, not the shot camera). Unchecked: `SKIN_UNDER_HUE` on 19 at 60.6 and 06. So in (2) below only the jaw sliver and the kettle reaction are left. **State (04:55 UTC):** the run is over. The user extended window 3 to 97% at 04:25; face, acting and body resumed for one short round and wrapped at ~85% (HEAD ba795d00, all notes current). The last critic (r8-final on 36327c46, not blind) scored 3,4,4,4,3,3,3,3,3,3: face, lips and eyes reached 4 for the first time; nothing is released (two 4+ critics in a row on every row are still needed, a full release takes about 10 h here, and wrangler and vercel are signed out). **Next session, first:** (1) QA HEAD against a fresh baseline: pixar-body saw NEW skin-through at 765e75a8 on 01 (4.4 cm) and 14 (3.8 cm) that nobody has traced (bisect 36327c46..765e75a8 and the window-3 commits); keeper's QA of b10daa5b in `<M>/pixar-keeper/c/b10daa5b/` is unread. (2) r8's must-fixes: Felix's jaw band in warm light (face/keeper), June's neckline clipping in closes (body), the 14 1.68→1.77 head snap (acting). (3) r8's largest gap, a listener track (acting). Then relaunch the four fresh from their notes and run the gauntlet; release only after two critics in a row score 4+ on every row (freeze → toy-qa on all films → finaldiff and re-pin → `render/queue.sh` → `render/release.sh` → phone cuts).

## Run 1's schedule (2026-10-17/18, UTC; history)

| window | what |
|---|---|
| until 21:00 (stop at 80%) | wave 0: bar, rubric, pack, baseline critics, builders launched; wave 1 rounds |
| 21:00 – 02:00 | wave 1 → smoothing → wave 2; freeze at the end, then the release renders run through the pause |
| 02:00 – 07:00 | review renders, release in running order, phone cuts; fixes only for flagged films; 07:00 stop and report |

## Builders

| name | owns | resume note |
|---|---|---|
| pixar-face | face.ts, sculpt-face.ts, face-rig.ts, materials.ts, lipsync.ts (since run 1), the face lab, tools/toyface/ | show-notes/pixar/pixar-face.md |
| pixar-body | character.ts, sculpt.ts, rig.ts, bake.ts, worker.ts, hands.ts, follow.ts, the hand lab | show-notes/pixar/pixar-body.md |
| pixar-acting | perform.ts, poses.ts, acting.ts, gestures.ts, src/show/director.ts, tools/toyact/ | show-notes/pixar/pixar-acting.md |
| pixar-keeper | qa.ts, toy-qa.ts, look.ts, look-approved.ts, set*.ts, tools/toy* | show-notes/pixar/pixar-keeper.md |
| pixar-fixer (run 3) | release blockers across files, small and surgical, owners told first; the release sweep of the films outside 01/14/16/19 | show-notes/pixar/pixar-fixer.md |
| director (main) | tools/gauntlet/, render/*.sh, these docs, scripts and timing | this file |

In run 2 each builder worked in its own worktree on its own dev server (face 5191, body 5207, acting 5211, keeper 5188 in out/wt-props) and copied its files into the shared tree only to commit. In run 3 (the clone outside Dropbox) each builder committed in its own worktree and pushed HEAD:main; the fixer used out/wt-fixer on 5213, keeper a second server out/wt-k2 on 5190.

## Scores (critic rounds)

| round | commit | 1 appeal | 2 face | 3 lips | 4 eyes | 5 body | 6 hands | 7 overlap | 8 pose | 9 acting | 10 polish | largest gap |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| r0 (baseline) | eae1c251 | 2 | 1 | 2 | 2 | 2 | 2 | 1 | 1 | 1 | 2 | the mouth is a slot on a rigid face; mitten hands flat and twinned; one pleasant face for every line; unfinished neck and cuff joins ([critic-r0.md](show-notes/pixar/critic-r0.md)) |
| r1-body | 3fb74bb3 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | the hands are frozen clamps: parallel untapered fingers, never re-grip, twinned palms down; the 16 face rub missing ([critic-r1-body.md](show-notes/pixar/critic-r1-body.md)) |
| r2-body | de5a0cc3 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 | 2 | 2 | the grip has no thumb and no finger hierarchy (four equal fingers stacked on the glass and the mug); hands twinned; no contact; a paw on a tube forearm ([critic-r2-body.md](show-notes/pixar/critic-r2-body.md)) |
| r3-face | 9c0baeaa | 2 | 2 | 2 | 2 | 3 | 3 | 2 | 3 | 2 | 2 | the upper face is dead: brows are rigid bars that never bend or move skin, cheeks never push the lids, the lab's ten expressions are near-identical; scene mouths at a quarter of the lab's amplitude; wrong O/U/FV visemes; tongue through the lip, a lone tooth ([critic-r3-face.md](show-notes/pixar/critic-r3-face.md)) |
| r4-acting | 0b8fd2fe | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 2 | 2 | 3 | each line is one held pose on a locked head and square torso under a default pleasant face: no posture for the emotion, no new key pose per phrase; eye-lines miss the partner; twinned two-shots; listeners static ([critic-r4-acting.md](show-notes/pixar/critic-r4-acting.md)) |
| r5-body | e12f7648 | 3 | 3 | 2 | 3 | 2 | 3 | 2 | 3 | 3 | 1 | the body snaps between held poses: the sit still drops in ~2 frames (37.95→38.12), the look-up and the glass in one frame (94.10→94.19), the facepalm in 2; no anticipation, arc, overshoot or trailing secondary. Must-fix: the torn sleeve, the eye drawn through the palm, the 94.1 pop ([critic-r5-body.md](show-notes/pixar/critic-r5-body.md)) |
| r6-body | 4507625c | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 2 | 3 | 2 | June's sit has no weight and is unchanged: mannequin stand, a 2-frame drop (37.95→38.12), twinned straight arms out; the walk a flat scissor glide with the box welded on; no follow-through visible (follow.ts was inert at this commit; keeper's hook ab4ee640 came after). Must-fix: the sit, the twinned arms, a grey slab on Felix's temple in the rub ([critic-r6-body.md](show-notes/pixar/critic-r6-body.md)) |
| r6-acting | 4507625c | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 2 | 2 | 2 | one held face per line and frozen listeners: brows, lids, head and the free hand set once while the mouth runs (12 9.96–12.88, 16 22.54–25.04); the 01 listener's eyes on the table for 3 s; Ada static. Must-fix: a one-frame head swivel (19 59.23), the mouth interior under Felix's jaw (19 still) ([critic-r6-acting.md](show-notes/pixar/critic-r6-acting.md)) |
| r6-face | 4507625c | 2 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 2 | a talking mouth on a dead upper face: brows and gaze fixed for whole lines (01 39.80–42.13, 16 29.92–32.09, 16 32.51–34.84) although the lab shows the rig can knit, lift, squint and push the cheeks; no OO/W/R pucker in any scene; no jaw or chin, goggle lower lids. Must-fix: June's neck steps and crumple, Felix's lavender neck, a scratch on Felix's brow bridge ([critic-r6-face.md](show-notes/pixar/critic-r6-face.md)) |
| r8-final (not blind: ours against the ref bar directly) | 36327c46 | 3 | 4 | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 3 | between lines nobody thinks: listeners, holds and laughs frozen or face-only (01-felix-listens 56.91–59.83, Ada at 19 60.56, June's laugh 19 50.98). Must-fix: Felix's dark jaw band in warm light, June's neckline clipping in closes, a head snap at 14 1.68→1.77 ([critic-r8-final.md](show-notes/pixar/critic-r8-final.md)) |

| r9 (blind pairs again) | a3d9f7ad | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 3 | 3 | 2 | the body doesn't act, only the face: laughs, listens and emotion beats on a locked torso with both palms flat on the table (01-felix-ha 89.55–90.22 in the shipped wide, 01-felix-listens, 16 June in the foreground, the 19 dawn wide mirrored). Must-fix: June's legs through the chair (01 36.95–37.20), a white smear off the table edge by Felix's glass (01/16 wides), an exposure pop in the 14 kettle pack moment (1.68–1.77). Also: M/B/P closures missed (40.30, 45.67, 91.05), June's profile eye a grey lens in OTS, the bun rigid at 12 fps ([critic-r9.md](show-notes/pixar/critic-r9.md)). Blind and harsher than r8, which judged ours against the bar directly |
| r10 (blind) | d61c6ef9 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 3 | the talking face is locked: brows, forehead and head hold one pose per line, only a small, low mouth moves, stressed words get no bigger shape (01-june-my-job 39.80–42.13, 01-felix-fine-till-nine 81.46–84.13, 16-june-counting-her 32.68–34.84). Then: big beats don't change the silhouette (16 "Don't." point across his own chest), seated bodies locked with both palms flat, plank fingers on the glass and a paddle hand on the brow, no visible overlap, a weightless walk. Must-fix: June's kettle arm across her face (14 0.10–0.68, and a one-frame drop at 0.68→0.77). Should-fix: Felix's blue-black lips under the blue key (12), ripple smile creases, a lump at June's mouth corner ([critic-r10.md](show-notes/pixar/critic-r10.md)). Body 2→3 and polish 2→3 against r9 |
| r11 (blind) | de14c8cd | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 2 | the talking face still doesn't accent the words: head and brows hold one value per line, stressed words no bigger (01 fine 82.21–82.79, my-job 39.80–41.30, 16 counting-her 32.84–33.68 "NOT", 19 moved 52.07–53.32). Then: no visible follow-through at the pack's scale, laughs as held masks on a planted body, F/V and OO/W misread, dead listeners and twinned palms, generic hands on numbers. Must-fix: June through the chair (fixed in 1b799f62 after the pack); fix before release: plant stalks over June's lips (01 enters 3.10–3.52) ([critic-r11.md](show-notes/pixar/critic-r11.md)). Polish 3→2 on those two |
| r12 (blind) | 0a65b69e | 3 | 3 | **4** | 3 | 3 | 3 | 2 | 3 | 3 | 3 | the body doesn't take part in the talking: torso, shoulders and hands parked while the face talks; gestures small, against the body, slow and held (12 say-it-wins 9.96–12.88 one claw for 2.9 s; 16 dont-use-ada slumped with the mug; 16 cut-in the mug the whole line). In closes the face now accents the words; in mid shots it doesn't. Then: no visible overlap, frozen listeners, stuck-on features (the far brow past the silhouette, the fringe over June's near brow, no jaw plane), generic hands on numbers, locked knees at the kettle. Must-fix: Felix's letter floats (01 0.60–3.52); June's neck steps in her 9:16 closes. Also: Felix's chewed tee neckline, a two-frame head drop at 01 92.10 ([critic-r12.md](show-notes/pixar/critic-r12.md)). First 4 on any row from a blind critic (lip-sync) |
| r13 (blind) | 1eaffeda | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 3 | the torso is a locked block: chest, shoulders and spine never move on a stressed word, a laugh or a peak; gestures arrive and hold (19 moved 50.90–53.32 June's laugh, 01 ha, 16 counting-her, 01 listens 2.75 s frozen). Then: no visible secondary motion, the OO/W pucker a nub with a dark hole that overstays, opinion-less listeners, no contrapposto at the kettle, generic hands. Must-fix: the OO a black hole in 12's close (10.63, 11.88–11.96). Also: a one-frame laugh onset (19 50.90→50.98), neckline spikes, a dark patch on the cardigan under 14's kettle arm ([critic-r13.md](show-notes/pixar/critic-r13.md)). Lips 4→3 on face's 0986c4d2 OO |
| r14 (blind) | 7d09ecad | 3 | **4** | **4** | **4** | 3 | 3 | 2 | 3 | **4** | 3 | the seated body doesn't act: a rigid vertical torso, level shoulders, idle hands back to twinned downward claws (19 dawn, 01 listens 56.91–59.83 frozen below the neck, 01 fine, 01 ha after the laugh). Rule: no frame with both hands resting alike, no 1 s window without torso motion. Then: stressed open vowels too small ("years" 52.15, "was" 40.47), no visible secondary motion, a weightless walk, the kettle silhouette, June's chin and neck. Must-fix: a stair-stepped dark rectangle on June's jeans (01 sits). Also hands hovering over the table ([critic-r14.md](show-notes/pixar/critic-r14.md)). Four rows at 4 for the first time |
| r15 (blind) | aa3234e9 | 3 | 3 | 3 | **4** | 3 | 3 | 2 | 3 | 3 | 3 | the torso is locked, so emotion never reaches the silhouette: vertical spines, level shoulders in every seated shot (16 counting-her 32.51–34.93, 16 cut-in 22.54–24.96, 01 fine 81.46–84.13). Rule: every stressed word moves the chest or shoulders, a new torso pose per idea, never vertical or level in a seated close. Then: no overlap, a weak jaw with T/S/N rendering open and the mouth sliding onto the far cheek in three-quarter, one generic cupped palm, egg heads, a mild listener. Must-fix: the chair slides out by itself (01 36.95–37.12, June's hand never grips it); fingers probably in Felix's forehead in the rub (16 45.67–46.09). A head snap at 16 34.84→34.93 ([critic-r15.md](show-notes/pixar/critic-r15.md)). Face, lips and acting each 4→3 against r14 |
| r16 (blind) | 55cf456d | 3 | **4** | **4** | **4** | 3 | 3 | **3** | 3 | **4** | 3 | emotion lives only above the collar: in big beats the seated body holds one stock pose (16 counting-her 32.51–34.93: the outline the same at 32.6, 33.0, 33.8; 16 cut-in; 01 ha; Ada frozen at 19 dawn). Its frame-by-frame target: a hand to the sternum, the shoulders to the ears, an exhale and curl with the hands to the lap; no stock forearms-on-table pose past ~1 s through a stressed line. Then: generic hands (no knuckles, one flat splayed hand), third characters frozen, the sit's 3-frame drop, June's pear-shaped lower face and grey night teeth, follow-through after big moves. Must-fix: a one-frame hole in June's hair (19 52.82) ([critic-r16.md](show-notes/pixar/critic-r16.md)). Overlap 3 for the first time (six 2s before); four rows at 4 again |
| r17 (blind) | 77835383 | 3 | **4** | 3 | **4** | 3 | 3 | 2 | 3 | **4** | **4** | June's body has no weight and nothing on her drags: the walk-in's head on a flat line (01 1.60–2.10), the sit a straight-legged post then a 0.25 s drop (37.37–38.04). Then: the jaw doesn't travel and the lower face a pouch, corners don't carry emotion, two-shots don't contrast, block fingers, dead holds. No must-fix. Minor: a fist in the lip in 01 listens, a tee collar spike in 06, the cardigan's sack bulge in 14 ([critic-r17.md](show-notes/pixar/critic-r17.md)). Polish 4 for the first time; the last critic of run 3 |

## Log

- **14:45 UTC, the end of run 3** (weekly usage ~83%; the five builders wrapped with notes for run 4). Critic r17 (blind, 77835383): 3,4,3,4,3,3,2,3,4,4, polish 4 for the first time and no must-fix; its largest gap is June's weight (the walk and the sit). Before/after clips (live 83b9c6ff on top, HEAD 4e65cb03 below) went to the user: 16 "I'm not using her", 01 Felix's "Ha!", 01 Felix listening, 01 June's "My job" (rendered with tools/toycast/chunk2.sh, SPECS="before:5189 after:5196"). The scheduled task iabied-pixar-resume-run4 resumes at 2026-10-24 09:15 PDT. The user's release decision is pending.
- **13:10 UTC, critic r16 (blind) on pack r16 at 55cf456d**: 3,4,4,4,3,3,3,3,4,3, the best of the run: overlap reaches 3 after six critics at 2, and face, lips, eyes and acting are at 4 again. The largest gap: emotion only above the collar (the arms and outline never change in a big beat). Must-fix: a one-frame hole in June's hair at 19 52.82. Weekly usage 76%; the plan is to wrap the builders at about 85% and leave everything resumable for after the weekly reset (Friday 16:00 UTC) unless the user decides on a release before then.
- **10:40 UTC, critic r15 (blind) on pack r15 at aa3234e9**: 3,3,3,4,3,3,2,3,3,3. Face, lips and acting each a point under r14 (critics differ by about a point; r15 names T/S/N rendering open with the tongue out and a mouth sliding onto the far cheek, which are new). The largest gap is r13's and r14's again, now as a rule for speakers too: the seated torso must move on stressed words. New must-fixes: the chair sliding out by itself in 01's sit (the gap approach moves the chair, June's hand never grips it) and fingers probably in Felix's forehead in 16's rub. Weekly usage 64%.
- **07:00 UTC, critic r14 (blind) on pack r14 at 7d09ecad**: 3,4,4,4,3,3,2,3,4,3: face, lips, eyes and acting at 4, the best blind score yet (the brief gained a one-line calibration of what a 4 is). The largest gap: the seated body doesn't act. The director's own look at 01-felix-listens agrees: both forearms flat and twinned for 3 s; acting's breath and lean (4e073b90) don't read at 480 px. The lesson for every builder: a change must read in the pack's 480 px tile, not just at full size. Must-fix: an artifact on June's jeans in 01's sit. Weekly usage 49% (about 3.5%/h with five builders).
- **04:35 UTC, critic r13 (blind) on pack r13 at 1eaffeda**: 3,3,3,3,3,3,2,3,3,3. Lip-sync fell back to 3: face's 0986c4d2 OO (drawn in more, sealed) reads as a nub with a black hole in 12's cool close (MUST FIX) and overstays into the next vowel. The largest gap is r12's again, pinned on the torso: the chest, shoulders and spine stay locked through laughs, grief and listening (acting's r12 job hadn't landed). Overlap still 2: secondary motion needs primary torso motion to trail, so acting's torso and body's springs go on the same moments (19 moved's laugh, 01 sits, 01 listens).
- **03:30 UTC, critic r12 (blind) on pack r12 at 0a65b69e**: 3,3,4,3,3,3,2,3,3,3: lip-sync 4 (the first 4 from a blind critic), polish back to 3. Its largest gap: the body doesn't take part in the talking. Pack r12 lacked keeper's STEADY_TALK (29f62b08: the close camera had been cancelling the head's moves, 01 39.8-42.1 showed 1.3% of the frame for 6 cm of head travel; now 4.9%), acting's listeners and grid, body's walk and face's round 4. Relayed; pixar-fixer launched for the release blockers outside the rubric's focus (the own-chair sit paths in 04/09/10/13/15, the floating letter, the neck step, the tee neckline, the 92.10 drop) so the owners stay on the gaps.
- **02:35 UTC, critic r11 (blind) on pack r11 at de14c8cd** (the pack took 13 min here): 3,3,3,3,3,3,2,3,3,2. Pixar won all 16 pairs. The largest gap is the same as r10's: the talking face doesn't accent the words; the first accent pass (b1281dbc, 098cc574) is too small to read in the 480 px tiles, and the close camera may be following the head. Relayed: acting the head and brow accents at 2–3x and the laughs; face F/V, OO/W and the brow shapes; body overlap in the closes; keeper the plant over June's lips, the door-handle tangency and whether STEADY eats the head accents. All three run-2 must-fixes are landed (d4b77b52, a7b469c5, 1b799f62).
- **2026-10-19 00:00 UTC, run 3 starts** on the M5 Mac (5-hour window 1% at the 23:50 reset, weekly 25%). Setup as above. The four builders relaunched fresh (model "opus") on critic r10: acting the three must-fixes (the kettle arm, the chair legs, the 19 cardigan hand) then the talking face's accents, the big beats and the seated rests; face the jaw and chin travel and the mouth's size on stressed words, then r10's face should-fixes; body the 01 96.10 skin-through, then overlap read in the pack's cameras (chest-driven fronts), then hands on props; keeper a fresh QA baseline at 21f0db2d, 63d40130's swing, every builder commit, and the freeze tooling (out/wt-rel at 83b9c6ff on :5189).
- **23:30 UTC, the end of run 2** (usage about 86% of the second window). Critic r10 (blind) ran on pack r10 at d61c6ef9 and scored 3,3,3,3,3,3,2,3,3,3. Body and polish rose from 2 to 3 against r9, and Pixar still won all 16 pairs. Its largest gap is the locked talking face. Its one must-fix is June's kettle arm across her face (14 0.10–0.68).
  - Before/after clips (live 83b9c6ff on top, d61c6ef9 below) went to the user: 01 "Ha!", 01 Felix listening, 19 June's laugh, 19 Ada at dawn. To regenerate them, check out the two commits in worktrees served on :5193 and :5194, then run `SPECS="before:5193 after:5194" zsh tools/toycast/chunk2.sh <film> <from> <to> <dir> <tag>`.
  - Nothing is released. Every note is current for a session on another machine.
- **22:30 UTC, run 2's second window wrapped at 76%** (20:35–22:30; four fresh builders on critic r9; HEAD d61c6ef9). Pack r10 rendered at d61c6ef9 and critic r10 ran on it.
  - **acting:**
    - f50e6bf5: the back rest's hand at the table edge, and the 01 57.03 strobe;
    - a05bf3f3: a body attitude per seated rest (`REST_ATT`, off with `&toyrestatt=0`);
    - 52466c8f: laughs with the body (an anticipation, the head back about 16°, the shoulders up, a curl between pulses).
    - Parked: the chair fix (`patches/acting-chair-gap.patch`).
  - **face:**
    - dbcafec8: June's jaw line rolls toward the ear (`JAW_SOFT`; the grin's mask edge);
    - f22ae705: M/B/P closures shut and pressed, and "AI" stressed;
    - cc95404e: OO as a round hole;
    - c71664d5: an eye socket (`EYE_ORBIT`; June's profile eye sits inside her cheek; her lash wing is hidden for now);
    - c3f7c28b: the mouth's inside darker.
  - **body:**
    - 3f25bac0: the thumb grows from the palm's side (it caused the 01 96.10 cardigan item);
    - 10c30c7c: follow-through that swings and settles instead of pinning at its limit.
  - **keeper:**
    - 199b3f47: the pins round-trip at the freeze;
    - f02ce257: env.sh and preflight.sh for another machine;
    - 62ee14ee: the floating caustic smear (r9 must-fix);
    - a377b446: a smaller rim panel with no room spill, and free cams lit as wides (r9 must-fix: the kettle pop);
    - 63d40130: the close key swings instead of flipping in 16's sit.
  - **director:**
    - 3b57f473: distinct refs per pair;
    - 0afe038e: the render scripts find Node 22 on any machine;
    - aac3df15: 13-handoff.md › "The current thread".
- **20:35 UTC, run 2's second window started** (0% at the 20:30 reset). Critic r9 (blind) ran on pack r9 (a3d9f7ad) and scored 3,3,3,3,2,3,2,3,3,2. Its largest gap: the body doesn't act, only the face. The four builders were relaunched fresh from their notes, and each got r9's items.
- **19:35 UTC, run 2's first window wrapped at 86%** (17:15–19:30, four fresh builders; HEAD a3d9f7ad, every note's RESUME HERE written for another machine). Pack r9 renders at a3d9f7ad in the pause; critic r9 runs at 20:30.
  - **acting:** the listener track: thought glances away and back with a blink, reactions on stressed words, a curling hand, weight shifts, no speaker's face held past ~0.75 s (b2e6482a); laughs that pulse the head and shoulders, the eyes squeezed, June's hand to her chest, Felix's table slap (ec751b4d); Ada's entrance: an eye rub, a look from one to the other, a weight shift, a smile on "bug"; June and Felix greet her differently (4d7e5c31); June at the kettle turns back to Felix on "One", eyes first with a blink, and sags on "Fine." (622687c2); hanging and lap hands kept out of the cardigan (300c07fd). Checks in `tools/toyact/` (45b10e8f).
  - **face:** the jaw strap/sliver was geometry: the carve stopped short of the neck (b188e47f); laugh eyes arch into crescents, OO/W pout more, the speech gain follows each tag (25935039); the crescents keep the iris (4633cd08).
  - **body:** June's sleeve closes on her wrist in a rib cuff, Felix's cuff ends at its roll (d088b69f); 14's cardigan bustle (9898375e); slimmer tapered fingers, an uneven open hand (6a130761); the bun squashes and bobs a beat behind (2bbe4af3); the heel seam (43454ac0); a nearly flat palm with soft pads (efc26d06).
  - **keeper:** a new QA baseline at 747b476a (14's head-whips 8→0, snaps 4→0); the bisect of the leftovers to d7b3eaee; the close-up light: a camera-relative key, a warm soft rim, softer hair shadows in face shots (2b5bf83a, 44de0846, 94ff8cb7; `&toyclose=0` turns it off).
  - Director: `tools/gauntlet/fetch-ref.sh` rebuilds the Pixar bar on another machine (e440009b); pack.sh runs with any Python with Pillow (e2f18c3c).
  - **Open (QA at e35dfe79):** June's hands through her cardigan in 14 (16.3, 9.8, 24.0; acting's arm paths, probably LOOK_TWIST/ARRIVE_SHIFT), a 1.1 cm hand graze at 19 50.62, a finger strobe 01 57.07. Dropbox on this Mac keeps renaming three tracked tools (finaldiff.sh, finalqa5.sh, regsweep.sh) into conflicted copies because a second Mac ("Bens-MacBook-Pro") syncs the folder; git has them (`git checkout -- <file>`), never commit the deletions.
- **06:35 UTC, a single fixer to 100%.** The user asked to keep going to 100% with one fixer. pixar-fixer (fresh, 240k tokens, 05:58–06:33): 93cffaed, facf93f8, 26244a87, note f5f48ed1. Director's check of `<M>/pixar-fixer/cmpj.png`: the strap is clearly lighter at 01 89.6 and 16 24.0 but a lavender edge still shows under the jaw in 16; the collar's skin poke at 01 39.8 is gone (`cmpcolz.png`). Usage 90% → ~95%.
- **04:55 UTC, the extension and the final score.** At 04:25 the user asked to run this window to 97%. pixar-face, pixar-acting and pixar-body resumed (keeper stayed stopped): 7184c1a2 (a visible F/V bite), bf4d6724 (the lower lip's point smaller), 445bf0ba (14's head snap at 16.0). The resumed builders' large contexts burned ~1.2%/min, so they wrapped at 81–85%. The final critic, r8-final on 36327c46 (pack `<M>/packs/r8-final`; not blind, ours against `ref/pixar/bar` directly, so not strictly comparable with r6), scored 3,4,4,4,3,3,3,3,3,3. Before/after clips (live 83b9c6ff | 36327c46) for 16 "Don't use Ada", the 01 sit, 01 "Ha!" and the glass, 01 listens and 19 dawn are in `<M>/bafinal/` and were sent to the user.
- **04:05 UTC, the end of window 3 and of the run** (68% at the wrap-up; the builders stopped at the director's call so the last critic fits under 90%). What landed this window:
  - **Critics r6** (face, body, acting on 4507625c) scored 2–3 on every row; two of them named the same largest gap: a talking mouth on a dead upper face.
  - **pixar-acting:** June's sit with weight over ~8 frames, hand planted, hips on an arc, squash, then a slump toward Felix (0198688f, 7b317f05); a brow key per phrase, flashes and head accents on stressed words, eye cuts with blinks, listeners that move every ~0.5 s (8ea81c74); the 19 one-frame head swivel fixed and Felix's lids open on "Don't use Ada" (0851bd69); Felix's look-up led by the chest (59e880ca); a listener counters the speaker's lean, and a shrug on "Fine." (2aaf1add); the 14 head snaps at 12.93/14.80 and Felix's hand in his thigh (d7b3eaee).
  - **pixar-face:** one warm, round neck with no seam, stripes or lavender (76097ac1, b64878a7); `lipsync.ts` (handed over from acting) rounds OO/W/R/SH, drops the jaw on stressed vowels, evens the torn corner (2255fefd); the open O is an oval (b10daa5b). Parked: the F/V bite.
  - **pixar-body:** follow-through tuned to read (6aaa1f2b); the torn sleeve fixed (7110883f); wrist breaks, finger cascades, the glass pinky (a823d346). Parked: the bun's squash.
  - **pixar-keeper:** the follow hook (ab4ee640); whole-body review cameras (9885c3e5); 14's establish shows the kettle hands (afddeb2e); a slower camera on big moves, softer face shadows, June's table skin evened (d4f17561); the shelf plant off Felix's crown (a4cc882c); QA kinds for a hand into its own face and head-whip (19190e24, 921fde91); dawn skin re-balanced (17368a08).
  - The pack tool re-saves both sides of a blind pair, so a checksum can't reveal ours (93d842c7).
- **02:01 UTC, window 3 started** (0%; weekly 45%; this window and the week both reset at 07:00 UTC, the run's end). The four builders relaunched FRESH (model "opus") from the briefs, their notes and critics r3–r5, each with its note's first-jobs list. Critics r6-face, r6-body and r6-acting launched on the packs rendered in the pause at HEAD 4507625c (`<M>/packs/r6-*`); they write to `<M>/packs/critic-r6-*.md`.
  - **The release can't fit in this run:** keeper's timing (`<M>/pixar-keeper/timing/result.txt`) is 12 s of film in 119 s (16:9) plus 144 s (9:16) at 3 workers, so about 22× real time. The 37 timings total 25.6 min, so a full release is about 9.4 h plus HLS packaging, against 5 h left (and wrangler and vercel are still signed out). The release waits for after the run: freeze, then `render/queue.sh` from the freeze commit, then `render/release.sh` in running order.
- **23:00 UTC, window 2 paused at 83%** (37 commits since 21:05). Scores across this window's rounds: r3-face 2,2,2,2,3,3,2,3,2,2 → r4-acting 3,3,3,3,2,3,2,2,2,3 → r5-body 3,3,2,3,2,3,2,3,3,1 (polish 1 for three must-fix defects, two of them fixed since).
  - **Landed this window:**
    - **Face:** the morph-target face rig, with lips, teeth, tongue and a jaw (9c0baeaa); a jaw line, chin and nose bridge (1510608f); the upper face, with brows that bend, crescent eyes and creases, plus the visemes (5bcf6773); soft creases (161d5264).
    - **Acting:**
      - gestures keyed to the words, asymmetric rests, darts and blinks (04e49691);
      - the tags beating the base smile, the 16 rub and reaction cuts (0b8fd2fe);
      - the sit's first rework (e12f7648);
      - lip-sync on the face channels (5bc17d0d);
      - neutral when a line isn't warm (d0593c58);
      - posture per line and head keys per phrase (d24ed7c0);
      - the rub moved to the brow ridge (0802a3c0);
      - the glass lowering slowly (f1e486f6).
    - **Body:** the opposed-thumb grip (7199538b); the wrist ball, a tapered forearm and cuffs that hug, which ended the torn sleeve (74182273); follow-through, inert until keeper applies the look patch (4507625c).
    - **Keeper:** skin parity at the chairs (6f5c8175); lip-cross in mm (f6b1066e); pins that survive reaction cuts (540eb5a0); resumed shots keeping their framing (aa840743).
    - **Director:** close-ups for seven big lines held in wides (de46ba5a, 2b31f74f).
  - **First at 02:00:**
    1. Relaunch the four fresh from their notes. Each note opens with its next jobs:
       - acting: the sit (still ~2 frames at 37.95→38.12 in pack r5), the 01 94.1 head turn, posture per phrase;
       - body: the follow-through patch to keeper and tuning, the true pinch, the finger cascade and wrist break;
       - face: the neck hue and throat stripes, the lid discs;
       - keeper: the head QA diffs, a hand-vs-own-head check, June's parity at the table in the 01 15 close, the release timing.
    2. Run the critics on the packs rendered during the pause at HEAD (`<M>/packs/r6-{face,body,acting}`).
- **21:05 UTC, window 2 started** (the 5-hour window reset to 0%; weekly 34%; the next reset is 02:00 UTC). All four builders were relaunched FRESH (same names, model "opus") from the briefs, their notes and the critic files. Each works in its own worktree and port (face 5191, body 5207, acting 5211, keeper 5188) and copies into the shared tree only to commit.
  - Their first jobs: pixar-face lands the morph rig (lip-cross, and the chin into the collar), with keeper calibrating the face checks. pixar-acting lands round 1 (Felix's thigh in the table leg, June's hand in the laptop, strobes, 01 97.07). pixar-body does the grip penetrations, then critic-r2's thumb and finger-hierarchy grip, the forearm taper, the cuffs, and the follow-through. Keeper QA's each commit and measures one film's release-render time (that decides the freeze).
- **19:10 UTC, paused again at about 83%** (the user raised the stop to 90% at 18:55; the builders resumed and were wrapped up again).
  - **Lesson:** resuming builders that carry about 420k tokens of context cost about 8% of the window just to reload. From now on, relaunch them FRESH (same names) from the briefs, their notes and the critic files. Once they're running, let them run to about 87% before the wrap-up call.
  - **New:**
    - de5a0cc3: tapered fingers, knuckles, a fingertip cup grip (pixar-body round 2);
    - 135eb72f: the strobe sampler follows the five-finger hand (keeper).
  - **Still parked (not committed):**
    - pixar-face's rig: QA on 01 gives lip-cross 24 (the check may be uncalibrated; look at a frame first) and a 4.1 cm penetration (the chin into the collar on jaw opens).
    - pixar-acting's round 1: in `<M>/pixar-acting/wt`; small QA items left.
    - pixar-body's hair follow-through.
  - **Grip items for pixar-body:** Felix's hand 4.7 cm into the glass (01 92.5–96.6) and into the mug (all of 16); the letter put-down 2.9 cm into the table (01 28.38); June's hand 1 cm into the laptop (14, 16); a 6.4 cm skin-through on her left hand (14 40.10 portrait).
  - **Pack r2-body** (de5a0cc3) is rendered; its critic runs next.

- 18:40 UTC, **paused at about 70% of the 5-hour window** (the user's 80% stop; the reset is at 21:00). Every builder stopped with a committed note.
  - **Committed:**
    - the face split, the channel API and the face lab `look-toy-face` (fbc6590d);
    - the five-finger hands (3fb74bb3);
    - the keeper's QA kinds and baseline for 01/14/16;
    - refcut.sh.
  - **Built but parked, NOT committed (QA first after the reset):**
    - pixar-face's morph-target face rig: sculpted lips, a mouth cut open along the lip line, interior, teeth, a tongue on an arcing jaw, 38 morphs. In `<M>/pixar-face/wip/`.
    - pixar-acting's round 1: gestures keyed to the words, asymmetric rests (twinning in 01 down from 53 s to 1.3 s), eye darts, blinks, listening. In the worktree `<M>/pixar-acting/wt` and `wip-round1.patch`, with 7 small QA items open.
    - pixar-body's hair follow-through (June's knot and loops, Felix's quiff; a pure damped-spring convolution). In `<M>/pixar-body/inflight/` plus a look.ts patch for keeper.
    - keeper's strobe update for five fingers: `<M>/pixar-keeper/look-strobe-hands5.patch`.
  - **Packs ready for critics,** with blind pairs: `<M>/packs/r0-base` (the baseline, 32 pairs) and `<M>/packs/r1-body` (the hands, 10 pairs).
  - **The bar:** `ref/pixar/bar/` has 10–12 images per category. ref-curator was finishing INDEX.md.

- 18:35 UTC: in so far:
  - 00c36c00: the face split (a pure move).
  - 0d547e65: the face channel API (face-rig.ts, FacePose.ch).
  - 82a3bebd, d6fec404: keeper's QA for five fingers, twinning, framing, teeth/tongue/lids.
  - 3fb74bb3: pixar-body's five-finger hands (hands.ts, the hand lab look-toy-hands).
  - edc90ec5: the gauntlet pack tools.
  - The baseline pack r0-base is rendered (40 images plus the lab; no pairs yet, since the bar is still being curated).
  - pixar-acting's round 1 is in QA (word gestures, asymmetric rests, eye darts, listener reactions, nod/shake).

- 2026-10-17 17:45 UTC: plan approved. yt-dlp installed; six official Pixar trailers downloaded (205 MB) to `ref/pixar/trailers/`. ref-curator is building `ref/pixar/bar/`. Rubric `docs/17-pixar-bar.md` and the briefs written.
