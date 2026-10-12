# look-toy: the Designer Toy look for the book scenes (resume note)

Owner now: **toy-scenes** (took over from look-toy, 2026-10-08). Scratch `<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/58104d53-7599-43bc-acef-e150686fcecf/scratchpad` (QA helpers `tools/qaall.sh <tag> <videos>` for the cast kinds incl. unoperated, `tools/qacam.sh` for the camera kinds). Mine: `src/cinema/look/toy/{character,rig,sculpt,materials,bake,worker,poses,perform,look}.ts` and `src/cinema/labs/look-toy*.ts`. **toy-props** owns `set*.ts` (set, props, lights, the openings in `set-openings.ts`), `src/cinema/look/exterior/*` and the interaction QA (`render/toy-qa.ts`). The director owns `src/show/*`, scripts and timing.

The whole show is Designer Toy now (Lumen retired, c7543ff8): 10–13 play in the dark kitchen in this look too.

## toy-cloth now

Owner: **toy-cloth** (`sculpt.ts`, `materials.ts`: the figures' geometry and garments), since 2026-10-11. Scratch `<M>/toy-cloth/` (`<M>` as below). Skin- and cloth-through findings come from toy-props; I send it a hash to re-check.
- **Worktrees:** `<M>/toy-cloth/wt` on :5203 (the commit under test, with edits on top), `wtb` on :5204 (a base); both at 4b9bd59c, clean. `wt2`/`wt3` (no server) are for offline tests. Start a server with `./node_modules/.bin/vite --port 520x --strictPort --host 127.0.0.1` from the worktree (node_modules is a symlink to the repo's).
- **Renders and QA:** run them in the foreground, one at a time. A render takes 20 s.
  - Background jobs (run_in_background, or a command moved to the background at the 600 s limit) and zsh `&` jobs (BG_NICE) run at nice 5. Under the shared load (100-400) they starve: no frame in 50 min.
  - Parallel headless renders stall too.
- **Tools** (`<M>/toy-cloth/tools/`):
  - `arm-range.mts <repo> <id> [--side R] [--from --to --step] [--shoulder]`: the offline range test. It bends the elbow or moves the shoulder by LBS, as three.js does, and counts under-layer points (T-shirt, forearm) that leave the sleeve.
    - "Inside" means the winding number against the sleeve filled, with the real tube's weights (`part` 1), plus the real body part.
    - It's the only check for a part showing through its own other part (the 08 band): the ID pass can't tell that apart (toy-props).
  - `win.sh`: skin-through on time windows.
  - `one.sh`, `pairs.sh`, `crops.sh`: report renders.
  - `where.mts`: an actor's joints. `near.mts book-NN WHO t x,y,z`: the joints nearest a QA record's point.
  - Offline bakes: `bakeone.mts <repo> <id> <piece>` (time one piece), `earao.mts` (the ear bowl's occlusion), `handao.mts` (the hand's), `headfloor.mts` (where a head's occlusion sits low).
  - `matdbg.patch` (on materials.ts, not committed): `&toymatdbg=N` splits a render's light (1 the baked occlusion, 2 no clearcoat, 3 no key/fill/glow, 4 no sheen, 6 no specular, 7 indirect only, 8 direct only). It found the ear and knuckle cause in minutes.
  - `gap.mts`: the sleeve-to-trunk clearance in bind.
  - `wts.mts`: bone shares near the elbow.
  - `patch-*.py`: the edits as scripts.
- **The sleeve class, done** (accepted by the director; 06 and 08 QA clean @c0669e71):
  - **Cause.** In bind the upper arm sits 0.4-5 cm inside the torso down to the elbow. A one-piece garment therefore had no inner sleeve there, only the shirt's side, weighted up to 0.9 to spine/hips/thigh, and it tore open when the arm moved away from the body.
  - **a08ec1df:** Felix's sleeves become separate tubes (`parted`, `Skinned.parts`).
  - **79a8b9b5:**
    - The tube takes the body's weights under the stub (`bakeSkinArm`; at a08 the tube showed through the stub's back as the arm swung, 08 13.6 s).
    - The union occlusion round the top of the arm (`bakePartAO`).
    - The stub is shorter (`SLEEVE` flat 0.12, end 0.35).
    - The T-shirt takes the overshirt's weights round the top of the arm (`UNDER`, sampled 1.2 cm out).
    - A `part` attribute (0 body, 1 sleeves) for the ID pass.
  - **3aea09c5:** June's cardigan and top the same way, plus `ROLL_AO`, the lighter occlusion under her collar roll behind the neck.
  - **Range test (arm 30-90 deg forward, out or across):** 0 except the arm straight out sideways (Felix 163, June 218 points at 90 deg, under the arm).
- **Tried and dropped:**
  - toy-cast's weight sampling alone: the layers tear together.
  - A lining tube: lighter patches with torn edges.
  - Carving a fillet out of the old garment: jagged slivers.
  - Okafor's skirt carved round his hands (a hollow inside the skirt; the front still covered them) and cut flat at the sides (boxy): replaced by the squeeze (`OK_HANDS`).
  - Seam darkening along the crossing: dark patches.
  - Matching the stub's weights to the tube's: it tore the armpit.
- **Since (accepted by the director):**
  - **7cc56ee3, the tube's top follows the shoulder (`CAP`).** The body's shoulder stood 6-12 mm proud of the tube and met it in a 10 deg crease, a lighter cap with an edge. Shared normals and occlusion didn't take it out. The tube now takes the body's shape 0.8 mm inside it on the arm's outer side.
    - It stays within 7.5 cm of the upper arm, to 0.45 of it, at most 1 cm inward of the arm's axis. From the joint's plane, the shirt's side came in and showed the T-shirt.
    - It uses `T.eval`, not the finished field (50x slower).
    - Measure it with `ledge.mts`.
  - **36cfe2ce, under-layers take the outer's weights everywhere (`UNDER`).** This fixed Felix's T-shirt at 10's shoulder (3.5 cm -> 0) and June's forearm line in 08.
  - **458e30af, Okafor's pyjama top takes the robe's weights at the robe's nearest surface (`SURFACE`).** 10 at 32.1 s: 4.0 cm / 84 px -> 1.5 cm / 11 px, a faint fold line. Sampled 1.2 cm out it was still the robe's inside.
  - **81bd7256, the ears' bowls by rays (`HOLLOW_AO`, `EAR_AO`), every character.** bakeAO's taps count a hollow's depth at every tap, so anything over 2.3 mm deep sat at the 0.25 floor: Felix's ear was a dark grey disc in shadow (17 at 36 s). The bowl is now 0.62-0.82.
  - **4b9bd59c, the hand by rays per finger chain (`HAND_AO`).** The grooves between the merged fingers were at the floor and showed as grey streaks on gripping knuckles. No vertex is under 0.62 now.
  - **d54a9b57, Okafor's robe in parts.**
    - The sleeves are tubes, and his pyjama top is parted too (standard `UNDER`; 458e30af's `SURFACE` removed).
    - The skirt is drawn in 1.32x where his hands hang (`OK_HANDS`). The skirt is skinned to the thighs, which bind holds 40 deg forward, so the band is laid in bind by the thigh's turn to standing.
    - A little flare and soft folds below the hands (`OK_SKIRT`).
    - The belt is a soft tie on the robe's body, flat under the hanging sleeve (`BELT`).
    - 10 0-33.4 s: 245 -> 0. Sheets: `<M>/toy-cloth/robe/final/`.
    - Tools: `hangs.mts`/`hangpt.mts`/`thighs.mts` (posed joints and QA points in the hips' frame); the `qacam` debug view (`&toyqa=1&qacam=...`).
  - **10197969, far-tap occlusion (`AO_FAR`).** In an empty bin the sculpt's field is only the distance to the nearest box, so the 5-tap bake's far taps (7.5 cm) read phantom cloth: round blots on Felix's rolled cuffs and forearms. The sleeves' and bare forearms' Tagged now have an 8 cm margin. Shading only. Check with `matdbg.patch` mode 1; `rollao.mts`, `taps.mts`, `probe.mts` trace a vertex's taps.
  - **5c8b7636, the robe's front falls flat (no bust; 10's blocker).** The V opened down to the belt and split his belly into two mounds.
    - `OK_WRAP`: the wrap crosses on his lower chest.
    - `OK_FRONT`: the robe and top are built on 0.4 of his belly, and `okSides` draws both in 1.07 times just over the belt.
    - `OK_CINCH`: gathers across the front.
    - `BELT`: the tie is flat and sunk, under 0.064 from the hanging sleeve; that fixed the tick.
    - 10: 0. Sheets: `robe/final3/`.
    - A before frame must be rendered from current main: other builders' pose commits move the sleeves.
  - **b9a63c3a, the robe gathers into its belt.** Each skirt point is turned by its thigh's share of its weight, not the whole turn (that drew in the front under the belt: a shelf and an apron-like panel). The narrowing holds across the hands only. `OK_CINCH` draws the robe in 8 mm at the belt. 10: 0. Sheets: `<M>/toy-cloth/robe/final2/` (old | d54a9b57 | b9a63c3a).
- **Renders under load:** use `&toysamples=4` for look checks (the adaptive cap stalls a frame for tens of minutes). Run one headless job at a time, in the foreground (the director's rule).
  - At 4 samples a moving hand renders as 4 stepped copies, which look like banding (13 at 66.5 s). Check with `&toysamples=1` before calling it a shading defect.
  - Felix's forearm "bands" (01 at 30 s) are only the wrist: a 3 px crease ring about 4% darker where the hand meets the forearm. The forearm itself is smooth (`fore/`). Softening it means matching the hand's wrist cone to the forearm's end (not done).
- **Open:**
  - The arm straight out sideways (60-90 deg: Felix 17-163, June 35-218 points under the arm), low priority: no film has it.
  - Jagged slivers along the tube/body crossing, extreme close-ups only.
  - toy-props' three cloth items (09b 4.9-5.9 s, 09 29.3 s, 13 66.5 s) are the tops in their own garments' designed open fronts, framed by an arm or the spoon (accepted). Proof: with the top hidden (`&toyhide=top`) the slot's floor shows.
  - The arm straight out sideways: no film has it (14-19 stage only a point and rub-eyes); closed by the director. The crossing sliver stays (invisible at shot scale).

## toy-cast now

Owner: **toy-cast** (character, rig, bake, worker, poses, perform and the labs; sculpt and materials went to toy-cloth on 2026-10-11), since 2026-10-10. Scratch `<M>/toy-cast/` (`<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/db9723b4-f8ad-4c0f-a332-81ee67adbbf8/scratchpad`).
- **Running jobs:** one headless job at a time (toy-qa, frames or render), `--workers 2` or fewer, in the foreground (the director's rule). `tools/qa1.sh <tag> <base> <video>` runs jump, strobe and snap on one film into `qa-<tag>/`.
- **Worktrees:** `wt` :5193, `wt2` :5194 (HEAD, the baseline), `wt3` :5195 (the state under test), `wt5` :5189 (debug builds: `split2/dbg.py` adds `fing` to the pose log). `wt4` :5196 is idle.
- **Tools** (`<M>/toy-cast/tools/`):
  - `posejump.mts book-NN t0 t1 --step 0.002 --rel --stages`: poses the scene on a fine grid (no render). It finds a pop and the stage that made it.
  - `fing.mts` and `fstep.py`: the fingers, wrist quaternions and stage wrists per sub-frame. `stw.mts`: the stage wrists at given times. `elb.mts`: the elbows.
  - `rates.sh` / `yaw.mts`: the largest hip, shoulder and face yaw rates. `face.mts`, `headrate2.mts`: head speeds. `lookarr.mts` + `latable2.py`: eye-line arrivals.
  - `reachdbg.mts`, `tabledbg.mts`, `leanst.mts`: the reach, table and lean passes. `ahp.mts`: approxHeadPure against the posed head. `snsum.py`, `tot.py`: QA summaries.
- **Committing a class:** `split2/mk.sh <classes> <dir>` builds a file state onto HEAD from the class scripts. `split/commit_state.sh <dir> "<msg>"` commits perform.ts and character.ts from that state through a private index, then pushes.
- **Accepted since 2026-10-11** (each QA'd jump + strobe + snap on every film):
  - 2e5c1f88: expressions eased over windows (`EXPR_EASE`, the exact integral of the actor's grid). Expression snaps went from 149 to 15.
  - 369abe09: the reading pose's NaN when a read has no end.
  - 13b4b50a: head turns capped (`LOOK_RATE`, `LOOK_TURN_MAX`) and anticipated, so they arrive on the word. Looks behind are paced (`LOOK_BEHIND`).
  - 31133b65: a withdrawn reach keeps its lean and arms to the end (`ReachGoal.at`, `scale`).
  - 5dfb9a6c: the hands-apart push follows each hand's freedom. Sitting arms blend in fully.
  - 2293a465: table clearance ramps in (`TABLE_CLEAR_GAP`, `TABLE_CLEAR_ONSET`).
  - 518fdc84: a prop's take-up, from the rest grip to the held one (`PICK_TAKE`): 09's spoon, 11's phone.
  - 9f849ebd: the fingers blend into reading and showing. The forearm lift fades at the table's edge (11).
  - ec36c61f: a seated shrug or spread stays over the table (`SPREAD_SEAT`): the sawtooth in 02 and 07.
  - 7cb4ea3e: seated arms aim at the table from the posed pelvis, within the rig's reach (`SIT_REACH`): 10's elbows.
  - 04638b0a: the eyes' behind-fade starts later (`BEHIND_FADE`).
  - cb49cc57: the head follows a look at a place further (`LOOK_PLACE_SHARE`): 12's doorway.
  - b715ebaa: the hand's ways out of the table share over 3.5 cm (`TABLE_CLEAR_BLEND`): 10's fingers at 49.0 s, 6.3 -> 3.8 px.
- **Accepted since, 14-19 (cbad9cf9..a408ecca, one class each, QA'd together on every film):**
  - cbad9cf9: a one-handed carry lets go of the body's clearance over its last quarter (`PUT_CLEAR_FADE`): 16's 1.20 s snap.
  - 1518f61b: lap-to-table hands on the sitting arms' arc where the straight way dips under the edge (`lapMix`, `LAP_ARC`).
  - cb24c436: standing feet before a walk that's due (`STAND_TURN.due`, `dueFaceT`): 14's handovers at 14.51/14.79 s.
  - 13c55c2a: seated hands within reach through the sit's end and in every rest pose (`SIT_REACH`, `reachIn`): 14 at 17.0 s, 16 at 9.40 s.
  - 18eae408: the kettle carried by its top handle, held props lifted over the counter (`COUNTER_CLEAR`), let go of upward (`PUT_OFF_TOP`), its table obstacle to the handle's top.
  - a404a845: a standing put-down at a stretch bends in (`PUT_LEAN.stand`): 14's hob.
  - ba860ca7: each step's stretch ends with the pelvis midway between the feet (`bound`): the hip dip at every walk start; 14's shin in the counter.
  - e92ebd48: a walk out of a chair to the side steps out past it (`CHAIR_ROUND.aside`, `hit`): 15's Felix through his chair.
  - a408ecca: a page laid face down turns over in the hand: 19 at 37.5 s.
- **Accepted since, 12 and the eyes:**
  - 1a416fd1: the fingers open from the hold's shape over the put-down's first part (`PUT_FINGERS`): 12's hand into the table at 1.38 s.
  - 901553d0: both eyes aim at the target as seen from between them, parallel, no splay (`EYE_AIM` converge 0, splay 0): eyes in 3/4 closes read as looking one way.
  - 262265a4: **the white eyes** (`EYE_TURN`). An eye turns at most 0.35 rad in its socket (soft from 0.25). The head takes what the eyes can't, within the neck's limit and under the behind-fade (added after the fade, the head swung back from a look behind at twice the speed: 19's June at 59.2 s). Seen from the side, an eye turns away from the lens at most 0.04 rad and up or down at most 0.1. The lens is the camera that draws the eye: `ToyCharacter.eyesFor` runs from the ball's, lids' and lash's onBeforeRender, once per lens per pose. The pose's cheat camera was 40 deg off for 01 at 36.4 s, and 00's last shot is framed by the exterior look. iris-hidden 0 over 00, 01, 12-19 and the sides (14 had 74 samples). Reframes accepted: 14~warning's portrait June close and 15's June close at 15 s. The "dark crescent" (11 at 43.8 s, 13 at 61.8 s as released) was the iris turned edge-on into the corner; the ball is a whole sphere, so no turn opens a gap.
- **Cast status:** 12-19 and their sides cast ready @262265a4. 13 stays as released. Left: 15 at 13.87 s, off screen, 3.4 cm (a lap hand under the table's end as the chair scoots in: needs a table-underside class); 18 at 51.40 s, Felix off screen, 3.4 cm (same at HEAD before the eye fix); 16~the-number's laptop replay, 1.1 cm, and 19's phone arm, 1.0 cm (the director's to judge). The kettle grip went to toy-props (df39fe3b).
- **In the main tree, not committed:** `markSlotPure` (class S), a pure slot for approxHeadPure's marks and walk ends. Re-test 06 first (06's Felix off screen, 13.9 cm, at 8.97-9.03 s).
- **Next:** the acting/appeal prototype in `wt5` (anticipation, overlap, follow-through springs as pure functions of t, slow in/out: `CARRY_ARC`, `SETTLE`, `GLANCE`, `LAG`, `SIT_SETTLE`, `STAND_ANTIC`; class scripts `split2/classq.py`, `classh.py`). The director sees before/after chunks (both aspects) and speed graphs first; nothing gets committed until then. Renders run from 262265a4: tell the director before pushing anything that changes 12 or 14-19.
- **Tools since:** `irisall.sh <tag> <base> <videos>` (iris-hidden alone), `camcmp.mts <video> <A> <B> [step]` (camera poses both aspects and joints, A against B; `VERB=1` lists every moved sample on stderr), `eyedbg.mts` (with a `__toyEyeDbg` hook patched in), `qaall.sh <tag> <base> <videos>` (jump, strobe, snap and the contact kinds in one run), `qac.sh`, `qan.sh`; `split2/mk2.sh <classes> <file>` builds a state (K M N V Z J U Y I O S, in that order); `cdbg.mts`, `avdbg`/`lapdbg` hooks (debug patches, never committed); `joints.mts`, `blk.mts`, `path.mts` (`PR=<worktree>`).
- **Tried and dropped:** the lean-back's lap hand put up on the table's edge as the chair scoots in (its elbow came down into the table's end, 1-1.4 cm, 03, 11~balance; or its fingers met the laptop) or drawn back along the thigh (into her waist) or out to its side (still under the table's end); the clearance kept at a carry's landing; a headroom limit on the standing bend (approxHead too rough under the hood; toy-props raised the hood instead); smoothing the look's release or the chair heading (new face jumps in 04, foot jumps in 13); rewriting the table push as one move, a chamfer or up-only (penetration, new jumps); elbow skin variants (handed to toy-cloth as `elbow-skin-class.patch`).
- **Pure-pose rule (toy-camera relies on it):** pose() carries no state between calls. The only caches are per scene: scans, eye-line tracks, arrival facings and exits.

## toy-camera now

Owner: **toy-camera** (look.ts: the camera planner, the skin exposure, the eye light, the grade), since 2026-10-10. Scratch `<M>/toy-camera/` (`<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/db9723b4-f8ad-4c0f-a332-81ee67adbbf8/scratchpad`). Tools in `<M>/toy-camera/tools/`: `pans.sh <tag> NN t0 t1 dt [port|land]` (the follow pan per sub-frame from `&toycamdebug`), `followscan.sh <tag>` (which wides follow, and every master, 01–13 both aspects), `skin.sh` (as the shared one, output in my scratch), `head.mts NN ID t0 t1 dt` (approxHeadPure and its step), `worked.mts NN` (hand-worked prop changes), `hunks.py` (commit chosen hunks of a file).

- **Done (2026-10-10):**
  - d267f61c, **13's portrait follow** (job 1): followAim's no-fit hold widens with the misfit (FOLLOW_KEEP.spread); the most claimed head keeps head and shoulders inside 0.9 of the half-width (FOLLOW_KEEP, kept at t too, by each head's mean share of being the lead); walkers get look room (from walks only: the approximate head steps at a stand-up); a follow's mean is ±0.8 s in 0.05 s steps (non-follow wides unchanged: ±0.6 s in 0.15 s); heads beside or behind the lens fade out (FOLLOW_FADE). 13's opening: June whole 2.0–3.8 s, then the pan hands over to Felix 3.9–5.0 (June leaves by the left edge ~4.0–4.4 as the camera turns to him for "Now you listen to me"); no camera continuity items in the establish (toy-props' cam-jump).
  - 5182859f, pickWide: a head the master can't pan to (behind it, or past 1.2 rad) costs WIDE_UNSEEN 2 per sample. Only 10's portrait lamp-off wide (42.62) changes in 01–13 (door camera → (−1.90, 1.55, 2.22)): the follow now stays on June to the switch and back instead of swinging a radian and stepping 0.4 rad as she passed the lens.
  - 23eeceac, **10's 35.9 s skin** (job 2): EXPOSE_GAIN 'door-handle' takes `shut` 0.85 with the door shut (0.78 from half open): Felix 0.34 land / 0.33 port against June's 0.36, same hue; the door-open numbers unchanged.
- **Job 3, done (36644554):** toy-props' `cam-jump` over 00–13, 09b and every side, both aspects: 0–2 items per scene, each ≤ 0.3°, nothing inside a frame (was dozens per scene in their sweep0). 00's one item (6.60 s) is the exterior's flight (toy-props). In look.ts:
  - STEADY: a single, close, OTS, two-shot or insert frames each head (and the subject's eyes, crown and hands, an insert's prop) as posed at the frame times round t, averaged (Gaussian 0.08 s), the poses cached per shot (`steadyHeads`; `&toysteady=0` for A/B). A pose pop no longer moves the frame.
  - The camera's moment is clamped to its shot (`fc`); a portrait close's held page eases in and out (`pageWeight`, PAGE_EASE; the aim's hand blended over PAGE_HAND, the left when level, as before); the pull out of padded solids is continuous (`camDepth`, PULL_SOFT); a NEAR_SOFT margin counts only ahead of the lens (`softAhead`); the eye-line cheat's camera stands on approxHeadPure and `markSpot(st.to, 0, id)`; plans pose the cast with the shot-start cheat on the marks (`pctx`) and a held page as in/out (`planning`).
  - Wides: follow judged from the unpushed master; the follow is a soft convex balance (FOLLOW_SOFT); exits fade (FOLLOW_FADE); a wide whose middle pan holds no whole head follows (FOLLOW_HEAD_R; `&toyfollowold` for A/B); generated masters within WIDE_AZ 0.8 rad.
  - **look-approved.ts: the released films' plans and masters** (182 plans, 64 masters, read back from each release commit with `tools/planscan.sh` + `tools/relwide.mts`, written by `tools/genapproved.py`). A released film's shot matching index, kind, subject and start (APPROVED_T0) plays that plan/master. Delete an entry to let the search choose (a defect, or a change the director approved). 02's last shot has none (the approved June single). Re-generate after a release: planscan at the release commit, then genapproved.
  - Debug: `&toycamsub`, `&toyfollowtrace=t0,t1`, `&toyfollowold`, `&toyadjtry=<ang>`, `[toy-widescore]`.
- **The framing diff vs the released films** (`<M>/toy-camera/driftREL.txt`, `tools/cs3cmp.py` on `c2-REL` vs `c2-FINAL`): masters and plans identical; what's left is the cast (0.2–2.8°, faces up to ~20% in 02's portrait OTS). Pairs `<M>/toy-camera/rp-d1/`, `rp-d2/`, `r01/`, `pairs-rel/`. Servers for A/B: worktree `wt-rel` (any release commit) on :5198, `wt` (HEAD look) :5197, `wtb` (frozen live) :5199.
- **Follows in 01–13 (portrait only):** 02 44.73, 10 0 / 31.26 / 42.62 / 48.34, 13 0 / 23.48 / 49.56.
- **Open (toy-props, at f9701c3c), for when those scenes come:** 14: lens-near up to 100% in portrait, foreground 13–19%, the 3 s OTS looks away from June at the stove, and a whole-view flip (141°, 1.2 m) inside the 12.79 OTS at 13.53 s (land). 18: whole-view flips of 100–150° at 13.23 and 14.20 s (land, between frames) and INSIDE frames at 9.667, 18.73, 19.40, 48.27 s (portrait); 18~enforce the same at 18.16 and 25.6 s (portrait); the kettle in front of June. Portrait occluders 2–13% in 11, 11~balance, 12, 14~warning, 15, 15~the-cures, 16, 16~the-number, 17, 17~china, 19; cam-jump 11: 15 (worst 11.3°), 16: 23 (18.7°), 19: 21 (12.6°) before this work. Reports `<M>/toy-props/j2/`.
- **85839c0b, single → OTS (the director's rule, 2026-10-10):** a single or close whose best plan still has the other actor on > OTHER_OTS.share (0.2) of the frame at its worst sample and never < hold (0.15) plays as an over-the-shoulder over them (`ShotPlan.asOts`, `playedKind`). The share is the QA's other-in-single: `otherRayShare`, 16×9 rays against `bodyOf` (capsules as qa.ts castSolids), first hit before the subject; calibrated against the QA within ~2 points (10: 0.215 vs 22%, 0.111 vs 13%). The framing is `bestAsOts` (AS_OTS): the other a soft 14–24% foreground, lens ≥ 0.45 m from them, the subject's head on the third away from them (`otsPose(..., lens, third)`), the subject's size as in the single, the open leaf counted (leafShare, leafFrame), searched over fov (degrees) 17–30 land / 30–40 port, D, th (then to 0.01), hk. Debug `[toy-asots]` (the shares, the pick), `[toy-asots-top]`, `[toy-othershare]` (the final frame's share, under &toycamdebug). For the QA: `window.__toyPlayed = { t0, kind }` (asked toy-props to skip other-in-single when it reads 'ots').
  - Turns only 10's Okafor singles, landscape: 9.60 (QA Felix 22% → 23%, eyes on the left third, the door's 13% foreground at 11.13 gone) and 25.72 (28% → 25%). Portrait: Felix 0–5%, no turn, frames identical. Released plans unchanged (`tools/planscan2.sh` + `tools/plancmp2.py` vs `plans-REL`: all equal except 02's approved last-shot June single). 11–20 and the sides: no other shot turns (`plans-OTSU/`). Pairs (before | after, full size, both aspects, start/middle/end): `<M>/toy-camera/pairs-ok4/`.
  - In a doorway the swing trades the other's shoulder against the open leaf: 10's Okafor, th 0.48 → 0.56 takes Felix 23% → 15% and the leaf 0 → 19%; the pick is th 0.49–0.50.
- **Director accepted 85839c0b and 10's camera** (2026-10-10): the portrait door edge at 25.75–26.75 s and the 54.3 s dark skin gap accepted. 10 waits only on toy-cast (June's walk face-away 43.5–46.6, overspeeds, the 49.0 arm). 10's sheets `<M>/toy-camera/r2-10/`, QA `qa10-r2/`, `qa10-r2p/`.
- **c3a89a84, SIDE_LOCK (the 14 and 18 flips):** a planned single/close/OTS records its samples' side of the line (`ShotPlan.sideAt`, a point SIDE_LOCK.far 30 m out) and every frame is framed from it (shotCam swaps `base.pos` for it; the master is used only for its side there). Samples on both sides (the master on the line): both sides planned, the better face kept (`[toy-side-lock]`). Samples all on one side keep it, however near the line (choosing the face side within ~10° also turned 14's 1.70 OTS and 8.57/10.27 singles for their whole length: the director's call). Count of frames on a changed side: `&toysidediff` → `globalThis.__toySideDiff`, `tools/sidediff.mts <video> <base> <asp>` / `tools/sidediff.sh` (every frame in the QA's fast mode, ~40 s a film): only 14 12.79, 18 land 12.75, 18 port 1.70/6.54/14.45/25.07/40.77, 18~enforce port 10.58; 0 elsewhere in 10–20, the sides and the released films. cam-jump 14/18/18~enforce 0 (were 3/7/1). Pairs `<M>/toy-camera/pairs-fl2/`.
  - 8b39ab49 (the director's narrower rule, accepted): a single/close (as played) whose face is turned past side-on (SIDE_LOCK.away) at most samples, the master within asin(SIDE_LOCK.near 0.17) of the line at most samples, is planned both sides, the better face kept. Moves exactly 14 land 8.57 (June at the stove), 18 port 12.75 and 18~enforce port 8.88 (Felix at the window), whole shots; pairs `<M>/toy-camera/pairs-fa/`. 20 (exterior) on hold for the user's track; its jumps passed to toy-props, low priority.
- **1f1e19cf, STROBE (adaptive shutter sub-frames, the director's render blocker):** `ToyLook.prepare` poses + frames the scene at STROBE.probes 5 moments across the shutter (`this.frame` with sub.k −1), projects `strobePoints()` (each figure's eyes, brows, nose, mouth corners, chin, ears, cranium extremes, forearm joint, hand bones + finger tips; held props' `localShape` points) and a 3×3 room grid at the focus and behind it; n = ceil(fastest stretch × (probes−1) / STROBE.px 2.5) at a 1920 px long side, 4..24; `samples` is a getter (scene-section reads it after prepare; song.ts → cin.samples, so the QA's fast-mode passes pose the same sub-frames). NaN for a feature off stage / not in hand at any probe; travel clipped at 1.1 of the half-frame. `&toysamples=<n>` forces n, `&toystrobelog` → `globalThis.__toySamples[t] = { n, px, pan }`, `[toy-strobe]` under &toycamdebug. STEADY's Gaussian now tapered to 0 at the window edge (the cut-off stepped the camera 1–2 px twice a frame). The cast's obstacles read `set.presentAt(name, f)` (781ed169).
  - Stats (`tools/strobestats.mts`/`.sh`, fast mode, every frame): `<M>/toy-camera/strobe2/table.md`: 0.1–12.6% of frames > 4, ≤ 1.2% at the cap, sub-frames ×1.00–1.15 per film; ~90 ms per sub-frame at 1080p here (`tools/strobetime.mts`); the batch 386 → ~432 min (+12%). Crops `strobe2/crop-01p-19.400.jpg`, `crop-01l-96.400.jpg` (fastest pan, 98 px). At the cap thin bright edges keep faint 4 px lines (asked the director about cap 48). toy-props' strobe/snap kinds (`--kinds strobe,snap`) check it; June's nose snaps in 03~look-inside (4.10, 9.33 s) passed to toy-cast.
- **01 36.13 s (toy-cast's cheat-camera step):** not reproduced at 1d09cc1a or 5199702c (cam0 and the eye targets continuous to ~1 mm; jump QA clean there); toy-cast withdrew it (old look.ts in their sweep tree; their probe read plan/steady poses from __toyPoseLog).
- **011095db (accepted cap 48):** STROBE.max 48; the room's travel is toy-props' grid (5×5 over the whole frame at the focus and at `setDepth`, the room's far side or the first SOLIDS box; edge clip 1.25). Final table `<M>/toy-camera/strobe2/table48.md` (per-frame dumps `dump48/`): batch 386 → ~435 min (+13%), 25 frames at the cap; toy-props' sweep there: only 06 port 7.27 s (Felix's head 3.5 px, a head-speed case for toy-cast). The exterior (00, 20) has toy-props' own sampler (9fd4f40d).
- **11 camera, ready (sent to the director, waiting on the order after 13):** sheets `<M>/toy-camera/r1-11/`, QA `qa11-r1/`, `qa11-r1p/`: no camera items in landscape; portrait prop occluders 2–6% (the carton in front of Felix 2.5–7.6 and 43.8–47.8 s, body not face); cast snaps (June's nose 9.53/12.60/28.13/30.13, Felix's fingers 43.83, the phone 43.93) are toy-cast's.
- **Since (all accepted unless noted):** b8f920e4 the eye-line cheat's camera at the output frame's time (cheatCtx reads the Blocking at frameT: 06's brow snap at 2.2 s, Felix's walk ending with both estimated heads on one spot); e2d9264e then **52ed619b, the phone read in the hand** (PHONE_GLOW: a soft cool SpotLight `phoneSpot` from the screen aimed 7 cm under the eyes, the skin's screen glow at a quarter, a cool catchlight in the iris; 11's close lit cheek 0.25 → 0.30, hue barely cooler; toy-props' screen glow 13a5364f); **8b6c309b STROBE**: held props by their whole box's 8 corners then their parts (01's carried box 9.1 px → 0), the palm's far end, 9 probes (07 land 15.03 4.6 → 3.4 px). Left for toy-cast: 09 2.667 finger snap, 10 49.0 / 07 port 15.03 at the cap.
- **Pending from toy-cast:** `markSlotPure` (approxHeadPure on the Performer's mark slots): when it lands, switch cheatCtx's fallback `markSpot(st.to, 0, id)` to `markSlotPure(this.scene, state.actors, st, tc)` and diff the released films' follow pans and cheat (told toy-cast and the director).
- **12, 11, 15 accepted** (sheets `<M>/toy-camera/r2-12/`, `r1-11/`, `r2-15/`; QA `qa12-r2*`, `qa-book-15-r2*`).
- **c009474f, CAM_BODY:** the single's adjust keeps the lens 0.45 m off any body (`bodyCost` in bestAdjust).
- **d931c9e7, 14 (the director's options 1 and 2, no restage):** SIDE_LOCK.away 90° → 60° (1.05 rad): a single/close on the line whose face turns past it at most samples takes the face side only where a clear camera there sees ¾ of the face (FACE_MAX) at most samples (`sees`), else the master's side; `awayOts`: a scripted OTS facing away the same way plays as a single on the face side (`planFrom(base, single)`; 14 portrait 8.57 "Tea?"); SET_NEAR (furniture within 0.8 m filling > 6% of a 6×4 ray grid, the plant padded 0.3) a cost in bestOts, bestAdjust and the side choice (14's Felix single from the window side stood in the plant); OTS_HOLD: an OTS whose pair's line turns > 0.6 rad holds its camera at the middle sample's pose (push 0) and pans (`ShotPlan.otsHold`; 14's 12.79 swing, 0 overspeed/jump/strobe 12.7–14.7). `&toyplanlog` → `globalThis.__toyPlans` (`tools/planlog.sh` OUT dir, `tools/plandiff.py`): vs the old HEAD, 0 plans differ in every released film and side, 11 move: 13 port 25.18; 14 land 1.70/10.27/12.79, port 1.70/8.57/10.27/12.79; 18 port 25.07/36.52; 18~enforce port 3.11 (pairs `<M>/toy-camera/pairs-mv/`, `a14o-port.jpg`, `a14hf/`). 14 land's counter at 8.6–10.3 s reads as a frame edge (`14-land-counter-fg.jpg`); the portrait laptop at 13% accepted.
- **Held (the director): look room** for a single looking at a place or thing (`lookRoomPoint`, `lookRoom`, LOOK_ROOM in the working look.ts, not committed): waits on toy-cast's fix of Felix's eyes toward the doorway in 12 (46.91); then before/after at 47.5–49.8 s and 17's 34.08 s turn, then commit (`tools/lookroom.sh`).
- **16 and 16~the-number accepted** (sheets `<M>/toy-camera/r1-16*/`, QA `qa-book-16*-r1*`): the close following June's sit (6.5–8.4 s overspeed) the accepted case; the strobe there is toy-cast's hand snaps (told them).
- **Released films pinned and checked (accepted):** d6d6e7a1 pinned the sides released since the table (06~learn-values, 09~speed-limits at 1f1e19cf; 03~look-inside, 05~retrain, 08~air-gap at 13a5364f), an approved plan now carries `sideAt`; eb6455ec pinned 01~why-quit (31133b65) and corrected two side masters that `tools/relwide.mts` had read under the parent's id (it now takes the side's own id). Every re-release checked at its render hash with `tools/relcheck.sh "<commit> <video...>"` (planscan: every plan shot pinned; widediff: 0 moved wide frames): 01 r4, 03 r3, 05 r3, 07~a-little-care r3, 09b r2, 06 r2, 08 r2, 04 r3, 04~real-case r3 and the sides. **After every release:** planscan + relwide (`R=<wt-rel> npx tsx tools/relwide.mts NN [side]`) at the render commit, then `genapproved.py plans-REL3 masters` (keep the hand header), and relcheck.
- **6f82de6c, whole heads in the unreleased wides (accepted):** WIDE_WHOLE (each whole head, PORTRAIT_HEAD_R, inside 0.92 of the half-width when everyone fits) and `wideFit` (the lens widened up to 1.2× in tan, the same all shot, from the master, when that is enough); not for films in APPROVED_WIDES. 34 wides move (portrait two-shots at the table 1.06–1.2×; 18's landscape wides hold June's foreground head whole). Tools: `tools/widediff.sh <out> <baseA> <baseB> <video...>` (pans and `fit` per wide frame), `tools/widepairs.sh <out> <A> <B> <asp> <video...>` (before | after sheets, `<M>/toy-camera/wp/`).
- **4f1148e9, the push at each sub-frame (accepted, not gated):** a shot's u read at the sub-frame's own moment (fc in frame()); 10's 0.8 push stepped 0.29° a frame at 73.9 s (toy-props' cam-jump).
- **Since (all accepted):** 33b709f8 HELD_COVER (a prop in the subject's own hand over their face costs the single's adjust/OTS/as-OTS; moved only 17's letter single); 11~balance's camera at 7cb4ea3e; 17, 17~china (`r3-17*/`); c9cc4cac SKIN_DAY (the grey hour's window light on the skin: 18 0.50-0.54 → 0.35-0.43; only 17, 18 and sides); f79659fc localBox/localShape skip `userData.fx` meshes (the kettle's steam, toy-cast's 16 snap); 13 and 13~ai-checks-ai at 3aeb7edf with **FOLLOW_NEXT** (a follow's last second leans to the next shot's subject: 13's portrait opening cut mid-pan; moves 6 portrait wide ends in 10, 13, 13~ai, 14, 15, pairs `<M>/toy-camera/pairs-fn/`); bbb49281 pinned 11 r2, 11~balance r1 (7cb4ea3e) and 02's last shot, with **APPROVED_RULES** (look-approved.ts: the wide rules a pinned film was released with: `whole` 6f82de6c, `next` 3aeb7edf; without an entry pinning switches them off).
- **Pin every release** (the director sends "NN released @hash"), all in the repo since 910b6265: `tools/toycam/readback.sh <wt-rel> 5198 <hash> NN` (checks wt-rel out, writes `tools/toycam/readback/book-NN/`: commit, shots, plans per aspect, masters), list the film in `tools/toycam/released.json` with that commit, add its APPROVED_RULES entry in look-approved.ts's hand header (a film released at 262265a4 or later: `{ whole, next, fx, cheat, room }`) and the header's release list, `python3 -I tools/toycam/genapproved.py` (writes the tables from the listed films only; `--check` to compare), tsc, copy look-approved.ts into `<M>/toy-camera/wt` (:5197), `tools/toycam/finaldiff.sh <out> http://127.0.0.1:5198 http://127.0.0.1:5197 NN` (every shot at 5 times, both aspects: cameras and pixels): 0 moved, then commit `src/cinema/look/toy/look-approved.ts tools/toycam` (git add the new readback folder). All released films are pinned (00-19 and every side; 12 178b4521, 17~china bef00115, 18 cbd02893, 18~enforce 1ac061a2, 19 ad99fc94, the last four at bf057767). Next: the re-release batch's pin checks (finaldiff each film's re-render tree against its pin) once toy-cast's prototype revision lands.
- **Committed since (all accepted):** fb7e19e9 TANGENT (a background shape touching the head outline: the plant's leaves rebuilt from set-room's seeded draws, the clock, SOLIDS boxes, the window opening, mullions and transom, the hall doorway; rays through a ring 1.5/8 px past an ellipse round the cranium (`skullOf`), an edge in the band past 2 of 13 angles or a shape poking out; where the chosen adjust has one, bestAdjust searches again within 0.5 rad of swing and 0.4 m of rise; 14 shots moved in 14-19, pairs `<M>/toy-camera/pairs-tg11/`); e86bcbbc, c0226851, ceeb750c, 699b0249 pins of 10, 16, 16~the-number, 13 and 13~ai-checks-ai (the table now carries `asOts` with the OTS lens and third); 88bcc45d SIDE_LOCK.profile (a scripted OTS whose master's side sees only the back takes the face side's profile: 14's stove shot from the sink's end); 818cc0a2 the eye-line cheat's camera on the plan's side or at a held OTS's camera (cheatCtx calls shotPlan; 18's portrait face pops and 14's 13.33 s step); 33716fab LOOK_ROOM for looks at places only (LOOK_AT; turns only 12's 46.91); ccc743a0 SKIN_DAWN (a face out of the dawn sun's beam takes 0.8 more key: 19's June 0.28-0.33 → 0.35-0.41).
- **Camera ready (sent):** 12, 14, 14~warning, 15, 15~the-cures, 17, 17~china, 18, 18~enforce @ceeb750c (14 and 14~warning @818cc0a2), 19 @ccc743a0. Released and pinned: 00-13 (but 12), the sides, 16, 16~the-number; rules in APPROVED_RULES.
- **057c7706, a pinned film's insert keeps its release box (the director's option b; accepted, and HEAD's hand at 98 s stays):** `insertBox` measures an insert's prop with its effect meshes (`userData.fx`) for films in APPROVED_PLANS without APPROVED_RULES `fx` (13, 13~ai-checks-ai, 10, 16 and 16~the-number are marked fx). Cause: 14838271 + f79659fc took the glass's contact shadow out of its box, so 01's ice-cube insert came 0.272 m from the glass, not r4's 0.348 m. Against the release, the cameras are within 1 mm in both aspects for 01 (96.6-100.4 s, r4 31133b65) and 06 (8.4-15.2 s, r2 eb128b82; homework is a FIXED_INSERT). Sheets `<M>/toy-camera/pairs-fix/` (`tools/pairsq.sh` logs each frame's `[toy-final]` camera). Only 01 and 06 have inserts (shot lists of every scene and side). Seen there, not the camera: Felix's hand after 01's put-down (cast and cloth since r4; the hands' box with fx gives the same frames) and 06's kettle (toy-props).
- **Since 057c7706 (all sent; 81fa8645 accepted):** f5228d7f pinned 14 and added APPROVED_RULES `cheat` (818cc0a2, the cheat camera on the plan's side or at its OTS hold) and `room` (33716fab, LOOK_ROOM), which had been off for every pinned plan, and the table's `otsHold` (14's 12.79 OTS); without them 19 of 50 frames per aspect moved. 81fa8645: a wrapped kitchen (00's, from the overture) is framed from the wrapped master whatever the table says (`ToyLook.chooseWide`); d6d6e7a1 had pinned a stray 00 r1 master, so Felix turned from the lens at the 00→01 cut (toy-cast's bisect); 00's entry now only marks it released. `[toy-cheat]` (&toycamdebug) prints the frame's cheat camera. 910b6265 the checked-in pin pipeline (above) and 14~warning; f0b14ea1 15; dc39efed 15~the-cures; 8abfee25 17. **Pin sweep** (every live film at its live render commit vs the HEAD pin, finaldiff): no rule gaps; camera moves 0-5.4 cm, all heads the cast moved (Felix's standing head 2-4 cm higher in 03, 08, 10's OTS; June's in 08~air-gap's close), pixels the cast/cloth/set since each render; the table is in the director's message (live render commits: 00, 01, 01~why-quit 31133b65; 02, 07, 11, 11~balance 7cb4ea3e; 03, 05, 07~a-little-care, 03~look-inside, 05~retrain, 08~air-gap 13a5364f; 04, 04~real-case 5dfb9a6c; 06, 08 c0669e71; 09 9f849ebd; 09b, 06~learn-values, 09~speed-limits 1f1e19cf; 10 5c8b7636; 13, 13~ai-checks-ai 3aeb7edf; 16, 16~the-number a8507bc3).
- **Open (low priority):** toy-cast's frames.ts note (several times in one call, a later-then-earlier frame black or another shot; not reproduced at ceeb750c on 16, release workers only go forward); 17's stair-stepped lit patch under Felix's fist (the director judges it in the render; the pendant/key shadows are in set.ts, toy-props'); 18's off-screen 3.4 cm step at 51.40 s.
- **The load rule:** one headless job at a time; waits in loops of under 10 min (longer foreground commands move to the background).

## Where things stand (2026-10-09 ~13:00 UTC, toy-scenes' fifth session) — READ FIRST

- **Released:** 00–08 (Act I complete as films; 08 r1). 09/09b passed (director rendering). Mine now: **10 and 13**.
- **Done this session (pushed):** 07, 08, 09, 09b passes (48d152e8, 5d8942e2, 31d9c79f, 37bf3acc); then
  - **1d76b9eb, the wall switch and the chair:** `switchHand` (perform.ts, SWITCH, INDEX_TIP): the hand on the switch's side (from the `lamp-switch` mark's facing) reaches REACH before the PropState's `since`, the index fingertip on LAMP_WALL_SWITCH + 1.2 cm along the wall's normal, a 6 mm press at since + 0.1, off after PULL (or as the walk back sets off). `faceYawAt` holds the body to the mark while the hand works (the head may turn to the talker). `chairOffset` treats a queued walk as still seated (the chair snapped home under June as she rose). `roundChair`/CHAIR_ROUND: a walk between a chair and a spot behind it goes round the chair's side (step out, along it, round its back corner), the chair sliding in once she's clear and out while she comes along it (`chairRoundShares`); such walks take shorter steps (gait `stepScale` 0.6) with each plant kept to its own side of the other foot (WIND_SIDE; never the closing plants). Only 10, 13 (June) use it; 15's Felix→stove is excluded (far end to the side).
  - **08e2f22a:** standing hanging hands sway with the hips (Okafor's forearm in his robe).
  - QA now: **10 cast 0, 13 cast 0** (unoperated lamp clean in both), 08/09/09b cast 0 after both changes. 06/07 regression was running at the time of writing (`<M>/toy-scenes/qa-sw10/`).
- **Since (pushed):** 12b0e0a8 13's skin (standing at a chair: direct 0.62; Felix 0.42 vs June 0.40–0.41 in singles; wides June 0.37 vs Felix 0.43, her face turned); 1a2d2290 the **half door** (toy-props' `half` = 50°, the director's `@do FELIX open door half` in 10): Felix holds the free edge (`edgeHold`/`edgeGrip`, EDGE_HOLD) through to the push that shuts it, facing kept; and `followAim` follows whoever the moment is about when a wide would lose everyone (13's portrait opening). **13: cast 0, camera 0** (landscape; sheets `<M>/toy-scenes/b13-r1/{land,port}-sheet.jpg`, made before the follow fix). **10: cast 0.**
- **3fc06bd6 (10's porch coverage):** the open door's leaf is an occluder in the single/close/OTS searches (`leafCover`); a shot the coats crowd (`fgClutter`, FG_CLUTTER, ray grid within 2 m) is re-planned from the other side of its line (`mirrorAcross` the master; `plan.base` carries the mirrored wide to the render) if that clears them and keeps the face within FACE_MAX (FG_SIDE). Okafor's shots (1.70, 9.60, 18.35, 25.72) now see him past Felix through the half door. 14's 12.79 keeps its plan.
- **82215ba5, 56e4f13d (10's door coverage, continued):** with the door open a single/close/OTS may stand on the landing when the subject's whole head shows through the doorway (`onLanding`, `camClearAt`, LANDING_HEAD; the render skips keepInRoom/keepOutOfSolids for it): Felix's door shots now see his face from the landing over Okafor's shoulder. Cameras keep LEAF_CLEAR 0.45 m from the open leaf; the leaf filling the frame within 1.1 m costs (`leafFrame`, LEAF_FG); masters with the coats at the lens are marked down (FG_WIDE in pickWide); the mirrored side is taken if the face is within FACE_MAX on average (max +0.2).
- **10's camera QA: 10 small items** (`<M>/toy-scenes/qacam-c10e/`): the door's edge 8–13% within 1.1 m at moments, the coats 19% in the opening establish (0–1.63 s; Okafor hidden there too), the coats 7% over Felix in the landing two-shot (14.9 s), the door 2% over June far behind. **10 cast QA 0.** FG_WIDE changes no master in 00/01/14/20 (checked).
- **06ff5801:** 10's skin (EXPOSE_GAIN 'door-handle' 0.78): Felix at the latch from the landing 0.44–0.45 vs Okafor 0.40–0.46, June 0.36; 0.30 vs June 0.32 in the opening wide.
- **Sent 10 and 13 to the director** (sheets `<M>/toy-scenes/b10-r1/`, `b13-r1/`, `e13/`), with the open items: Okafor's singles at 9.60/25.72 show 20–30% of Felix's head (single sliver rule); the opening establish; the door edge; shot-list questions (43.48 "ots JUNE OKAFOR" shows June from behind at the switch; 35.88 "close FELIX" faces the shut door).
- **Director's review (latest):** 13 passed (rendering from c095c9ff). 10 needs: (1) Felix's head to a sliver in Okafor's shots at 4.2, 10.5, 22.0, 27.6 s (now ~30%); (2) DONE a321355a: an OTS whose partner is off stage at mid-shot plays as a single; (3) **lamp-off skin** (10 from 47 s, 13's dark opening): faces read a much deeper tone in the dark: keep the hue, siblings within 10%, a cool fill (moon/laptop) so the lit cheek reads ~60–70% of its lamp-on value, not 30%; measure and report; (4) cheap fixes if possible: the coats in the opening wide, the door's edge. Then fresh sheets both aspects. The director's script changes: `@do FELIX look JUNE` after the door shuts (35.88 close sees his face), `@shot now wide` before the switch.
- **Tried and reverted for (1):** single→OTS fallback (Felix's head still big, overlapping Okafor's chin); heavier other-head weights when the door is open (DOOR_TALK: the mirrored plans then hugged the leaf, the coats side came back). Next idea: let the single/OTS on Okafor stand on the kitchen side further from Felix's line with a longer lens (raise MAX_SWING for door talks, or a dolly-out step), or keep the mirrored plan and tighten the lens round Okafor's crown (TIGHT_STEPS) when otherInFrame > 0.06.
- **(3) DONE 12c487bf:** DARK_FILL (look.ts): with the lamp off a soft neutral fill on the skin's key channel from the camera side: lit cheeks 0.25–0.27 (≈ 2/3 of lamp-on 0.40–0.42), same hue (sRGB g/r 0.71, b/r 0.53), June/Felix within 6% (Felix walking in the dark at 47.5 s 0.226). Only lamp-off moments change (`dark` is the lamp's own state).
- **Director's decisions (latest):** half at ~65° (done: set-openings `half` 0.62, 3b9780ac), the lamp-off fill approved, (4) accepted as is, the 35.88 close needs a planner fix (a single/close on someone who turns should be planned from where the face points).
- **Done since:** 3b9780ac (65° door; an OTS on someone out on the landing plays as a single: Okafor's shots now singles with Felix's head 10–20% at the edge; `standIn`: a single/close whose other has gone frames toward the subject's look target); 3607d833 (EDGE_HOLD.reach 1.55: at 65° the edge was out of reach and the push landed with no hand; 10 cast QA 0); ccfa3dd9 (a landing camera stays on the porch at render: 8.18 had pulled back into Felix's head); the last commit (pickWide marks down masters with a head behind the coats: the opening wide rises over them).
- **35.88 close, still from behind:** Felix's `look JUNE` (33.85) is cleared by the Blocking before 35.88 (look undefined from ~35.5), and `face porch` (set at t 0) keeps his body to the shut door; nothing faces the room. Tell the director: a `@do FELIX face JUNE` (turning the body) would let the close see him; or plan the close from the look's direction for the whole shot (sample-majority look target via `standIn` at the shot's first sample).
- **Reported (latest):** 65° door results, the 35.88 close needs `@do FELIX face JUNE` (director's script); 5ed28f5b frames a gone partner's single/close toward the shot's majority look target. Sheets `<M>/toy-scenes/b10-r3/` (its 8.18 frame predates ccfa3dd9; re-render after the director's face change).
- **Since:** the director's `face JUNE` (492c782c) landed; the 35.88 close sees Felix's face (r4 sheets `<M>/toy-scenes/b10-r4/`). f3d0df9f (a coat-filled frame takes the mirrored side with the face up to FACE_MAX+0.1: the portrait two at 14.9 s), 8fdd744b (big standing turns: two half-turns over the whole stretch, hips ≤ 0.75 rad ahead of the planted feet; the face JUNE turn crossed Felix's legs). **10: cast 0, camera 10 small (the door edge 13% at moments, the coats in the opening wide; accepted by the director).** A regression cast QA of 01–09b and 13 for 8fdd744b was running (`<M>/toy-scenes/qa-rg1/`): if anything regressed, the cause is 8fdd744b's standFeet/hips clamp.
- **Regression done (23eb450a):** 8fdd744b clean on 02–09b and 13; 01's new 3.0 s slide fixed (arrival turns stood the old way: STAND_TURN.settled).
- **NOW (director's order):** (1) 13's portrait double image at 2.3–2.9 s (13 r1 held: two lamps/laptops/chairs offset ~5% of frame, June translucent at left; reads as a blend of two cameras: suspect `followAim`'s follow mode (my 1a2d2290) switching per sample within the ±0.6 s averaging, or motion-blur sub-frames sampling a camera that jumps between sub-frames); fix it; (2) add a QA check for frame-to-frame camera jumps/blends that double the image, run over every portrait and landscape 01–13; (3) the 0.32/0.36 skin at 10's 35.88 close (raise EXPOSE_GAIN 'door-handle' 0.78 → ~0.85 if a one-liner, else tell the director). Then send '10 ready' and '13 ready'.
- **Next (old):** when the director's `face JUNE` lands, re-render 10's sheets both aspects; meanwhile 01's 4 self-contacts (June's right forearm vs pelvis standing at the table 28.9–36.3 s, 2.1 cm; her left forearm/hand vs pelvis/waist at the walk start 36.5 s, 6.3 cm: `<M>/toy-scenes/qa-sw12/`), then 11.

## Earlier: where things stood at ~05:13 UTC (fourth session)

- **Released:** 00 (r2), 01 (r2), 02, 03, 04 (r1), 05 (r1). **06 and the wedge class fix are reported together, waiting for the director's notes.**
- **The wedge class fix (6d155156, then 36e123c7):** a single or close-up frames the other's held props out whole.
  - Any part of a prop in the frame costs INTRUDE.base (1.0, spread over the plan's 4 samples) plus the share inside; held props are sampled over each mesh's own box (`localShape`, ≤ SHAPE_MAX points), not the box round all of it (the crate-and-plant's box corners are air: a phantom intrusion swung 01's Felix close off his letter).
  - When swings, rises, dollies and lead changes leave some in, the lens tightens round the crown (TIGHT_STEPS: single to 0.72, close to 0.9; `adjustCam(..., z, crown)` keeps the crown's place in the frame) and may dolly in further (DOLLY_STEPS_TIGHT to 0.5, DOLLY_DEEP_COST past 0.7: the near lens swells arms). A tightened plan is accepted only if it clears with a margin (TIGHT_CLEAR edge 1.15) at the samples and 5 more moments (TIGHT_CHECKS), and then holds its angle (no pan keys).
  - Over-the-shoulders still count only the share in frame (INTRUDE_OTS, ×3).
  - Changed plans (regression vs before, `<M>/toy-scenes/plancmp/`, `reg3-*.out`): 03's June singles 25.6, 48.4 and the 52.2 single; 05's 47.4 and 55.0; 01 portrait June 5.3, 22.5 and Felix 24.3; small nudges in 01's Felix close 9.2 (keeps the letter), 02's 7.5 and 04's 7.1 June singles. Masters unchanged except 06's establish.
  - **Open (director's call): the lamp's pull-cord bead** hangs at 1.36 m beside June's chair since aa216476 and shows as a lit blob in many table singles (05's 50.2 s at the top edge). Framing it out like a held prop (tried: FIXED_BLOCKERS) re-planned most of 01's and 02's table coverage (OTS → singles, deep dollies), so it is not in. Options: frame it out anyway and re-review 01–05; shorten the cord except in 10 and 13; or a half-rise to a higher bead for the switch.
  - Before/after: `<M>/toy-scenes/wedge-land-sheet.jpg` (03 27, 31.6, 36, 49.4, 53.97; 05 50.2, 57.8), `wedge-port-sheet.jpg` (01 7.29, 23.37, 26.67); full frames `wedge-before/`, `wedge-after/`.
- **06 (window spots 1.0 m apart, 8d684d96):** Felix's singles (15.5, 33.9 s) dolly in to see June as a sliver (k 0.5, z 0.9); the establish no longer picks a camera pressed into the left wall behind June (generated masters stand WIDE_NEAR 1.8 m from every head; the set's wide wins); the window key gains follow MARK_SLOTS (b0f828c3). Sheets `<M>/toy-scenes/b06-r5/{land,port}/book-06_sheet.jpg`, turn strips `b06-turn1/`, `b06-turn2/`.
- **Queued by the director (after 06):** 07 (clean), 08 (the point gesture 18.4–19.3 s upper arm 5.7 cm into the chest; foot slide 1.63 s; legs cross 13.63 s; the 13.5 s shot behind Felix at the counter has the lamp shade and bead at top right), 09 (the spoon microphone: a hold after `gesture raise` keeps the hand up, the bowl at her mouth, until her next gesture or drop; 09b seeds it raised), 10 (the lamp switch: a seated reach up with a little lean to LAMP_SWITCH, the hand on the bead as the light goes, 13's switch-on too; Okafor's forearm 1.1–1.3 cm in his pelvis 10.1–12.4 and 27.1–28.9 s, his feet cross 4.5 cm at 32.63 s; Felix's hand off the door 32.9–33.0 s; the lens against Okafor's robe at 9.0 and 17.25 s, the coats and backpack against the lens at 34.6 s). toy-props' lists: `docs/progress/show-notes/toy-props.md`.
- **Polish later:** 00's last-frame box pose to match 01 (overture r3); 16's seeded kettle put-down lands 8.7 cm from June's hand.
- **Timing changes under us** (re-voices and restagings). Never hard-code times; pick frames with the shots tool.

### Done in the fourth session (05, 06, the wedge)

- 05 (passed, released r1): 24b03a0d (a prop picked by its side never goes to a hand already named; the push-close above the hips is a shoulder-height nudge with the hand that needs the least turn), a3f88eb7 (a single counts the other's head by its disc), b84e763e (key gains at the table and the freezer), 926a5780 (June's lids rest just above her irises).
- 06: e5798caf (shared-mark slots first come, first served; a walk ends at its walker's slot; standing turns eased over ±0.45 s, feet planted and stepping on the arc), e114acaf (the fixed insert on the PRIME NUMBERS sheet), 8aee9522 (the skin key in a level camera's frame, window gains, June's laptop glow only near it), f22e3250 (seeded put-downs not replayed; an elbow lifted over a standing prop).
- Scratch tools (this session's scratchpad `<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/58104d53-7599-43bc-acef-e150686fcecf/scratchpad`): `tools/shots.mts`, `tools/facelum2.py`, `tools/skin.sh`, `tools/plancmpA.sh <NN> [port]` (re-render each single/close/OTS midpoint small and diff its `[toy-plan]` against the saved `plancmp/<NN>-<asp>/B.plan`, the plans before this session's camera work). `&toycamdebug` now also logs `[toy-wide]` (the master picked per shot) and `[toy-intrude]` (what a frame's single still shows of a blocker).

### Done in the third session (04, the skin, the cut)

- **04's four QA items (44e5650e):** the sandwich held end for end when its landing would bend the wrist back (`slabFlip`, the phone's rule generalised: FLIP_PROPS); the seat-standing spot just behind the hip (SEAT_STAND −0.04, was +0.04) with the chair slid out 0.32 m (CHAIR_OUT, was 0.24), so the thighs clear the table as the walk turns in; the scoot steps each foot in turn, lifted before it travels (`scootAt`, SCOOT_STEP; SCOOT dur 0.8, lead 0.9); a walk setting off to the left leads with the left foot, and the swinging sole is moved the shortest way out of the planted one's (beside, ahead of the toe or behind the heel, never across: SOLE); leaning back in a chair the neck takes back half the lean (HEAD_LEVEL) so the face stays level.
- **Over-the-shoulders (ab9f0b2d):** OTS_MAX_ERR.land 6 → 5 (good plans score ~2; 5–6 is the search at its widest swing); an OTS whose foreground head is out of the frame for most of the shot AND sees the subject past FACE_MAX plays as a single (`fgOut`). 04's June OTS at 7.1 and 11.8 s were side-on profiles with no Felix; in portrait nearly every OTS was.
- **Skin parity, third pass (0165d436):** see below.
- **The overture's last frame (f85981a3):** HANDOFF (book-00): its rest schedule settles over the last 1.6 s into the first pick of a calm schedule, which is 01's t = 0 pose; Felix's head and skin key at 00's 44.1 s now equal 01's frame 0.
- **Measuring:** the `[toy-face]` debug log projects with the shot's own camera at the page's aspect (it used a stale lens: portrait numbers were wrong). Cheek meter that sizes its box to the face (the old 6%-of-width box measured a small face's whole head): `python3 -I <scratchpad>/facelum2.py <dir> <log>` (this session's scratchpad: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/`, with `skin.sh <tag> <NN> <times> [port]` that renders and measures).

### Skin parity, third pass (look.ts EXPOSE, character.setSkinDirect)

- The model reads the set's own spots (`set.lights`: place, aim, cone, penumbra): the pendant aims 8 cm toward Felix, so his seat is well inside its cone and June's at its edge, ~1.8× apart (the old model assumed a straight-down axis and leaned on the entry light to explain the asymmetry). The entry and work lights count at their LIGHT strength beside the pendant's.
- Less than the seated reference → the warm key as before (k 12.5). More → a **flag** on the skin (toyDirect × (ref + floor·ref)/(level + floor·ref), floor 2.0, never under 0.55), judged whole-head over the hips at head height so a turn or lean never swings it.
- EXPOSE_GAIN: the key ×2 just inside the front door (dark walls, only the entry light overhead). Measure other standing marks as their scenes come (the porch, the stove, the window, the doorway at dawn) and add entries if they read dark.
- The laptop's glow reaches only faces in front of its screen (Felix behind the lid caught a cyan cast).
- Measured lit cheeks (facelum2, linear Y): 04 closes Felix 0.37 / June 0.35, singles 0.33–0.34 / 0.36–0.37, wide 0.35/0.34; 01 t = 0 Felix 0.44 / June 0.43 (both aspects; was 0.27/0.11), t = 2 0.33/0.32; 02 within 8%. Felix's lit cheek still reads a touch greyer than June's (his stubble, her blush), the same brightness.
- Known gap: 01 at ~3 s (June walking in, Felix turned to her) June 0.36 vs Felix 0.30.

### Done in the second session (02 and 03)

- **Skin parity (bf564676).** The old parity key went through the screens' "glow" channel (`toyGlow`, a mostly-grey albedo: pale peach, not brown) and its facing factor fired at the table, so June read 50% brighter and pinker than Felix in her closes. Now:
  - `materials.ts` has a second channel, `toyKeyDir/toyKeyCol`, lit on the skin's own colour with wrap; `character.setKey()` drives it; `toyGlow` is the screens' only.
  - `look.ts` EXPOSE models the pendant like the set's spot (`lampLevelAt`: the 1/(1+(d/ref)²) falloff, the cone 1.02 rad with its 0.78 penumbra as three.js attenuates it, the face's facing with a wrap floor) plus the entry light (EXPOSE_ENTRY, rel 1.0 for this softened falloff). The reference is a face seated at the table (`seatedLevel()`, the mean of the two seats): no key there; standing at the table (above the cone), the counter and the entry get `k` × the shortfall from the camera side tilted up and leaning toward the lamp (`lampSide`).
  - June's laptop glow on her skin is LAPTOP_LIT (0.3) of its dark-kitchen strength while the lamp is on.
  - **Measuring:** `frames.ts --q '&toycamdebug'` logs `[toy-face] t ID eye u,v cheekL u,v cheekR u,v` (0..1 of the frame) and `[toy-skin]` (lampLev, deficit, eI); `python3 -I <M>/tools/facelum.py <dir> <log>` prints each cheek's median linear Y and sRGB. Results: 02 June close 20.8 0.42 vs Felix close 33.2 0.46; June 39.1 0.37 vs Felix single 15.6 0.41; 03 Felix at the counter 0.43–0.45, standing at the table 0.45–0.50, June's closes 0.43–0.47. Keep lit cheeks within 10% in every scene.
- **The phone put-down (0ae2f236).** The landing was computed face-up while the set lays the phone face-down, so the hand reached under the table and the wrist bent back (the phone inside the forearm). `facedownAt()` gives the landing as the set lays it; `phoneFlip()` holds the phone end for end when its landing would point the fingers at the elbow (decided once per hold, pure; the grip shift flips with it); 'palm' landings use flat fingers; the hand is free again as it withdraws (so it rests on the top and clears the glass). Pick-ups reach for the phone as it lies.
- **Two free hands keep a hand's width apart** (HANDS_APART, any part to any part): June's hands met behind the laptop in 02 at 56.6 s.
- **Cameras and solids (f0edd938).** `camClear()` in look.ts: never inside set-layout's SOLIDS (padded CAM_CLEAR), never over the counter run at any height, never outside the walls. The OTS, single and wide searches reject such places; an OTS with no clear place to stand, or whose best plan scores worse than OTS_MAX_ERR (landscape 6, portrait 24: portrait scores run higher), plays as a single on its subject (`plan.asSingle`); `keepOutOfSolids()` is the per-frame net. 03's two black over-the-shoulders (the camera in the kitchen units behind Felix) are gone.
- **Lead room:** a landscape single may give up its lead room toward the other (LEAD_STEPS, `adj.lead`) to keep what they hold out of the edge (Felix's sandwich in June's singles).
- **Portrait closes and singles** solve the distance and the aim for the camera's tilt (it stays at eye height), so the crown keeps its headroom (it was cropped on Felix's singles and June's closes).

### Engine changes to fold in as I reach their scenes (the director, 9dd6726c)

1. **The lamp is switched by hand:** `@do NAME switch lamp off|on` (10 at ~42.6 s, 13 at 0 s; June seated). The Blocking gives `lamp` a `since` (op.t + REACH, no walk from a chair or the table mark) and `by`. perform.ts: the free hand reaches up to the cord's bead at `LAMP_SWITCH` (set-layout, (−0.19, 1.6, −0.05)) from since − REACH, pulls on `since`, lets go within `PULL` (0.3 s, exported from blocking.ts); a lean or half-rise if the seat is far. Add the `switch` verb to scanOps/operationAt beside open/close. 13~ai-checks-ai seeds it instantly.
2. **`@shot insert homework`** in 06 at ~8.25 s: an insert with no holder on the PRIME NUMBERS sheet on the fridge door ((1.9, 1.12), `LOOK_AT.homework`). The insert planner must frame fixed set props too (the sheet whole and readable, a slow push).
3. **05:** Felix holds the spoon in his left hand from t = 0 with the carton in the right; the push-close with both hands full is the hip check.
4. **12:** the phone put-down at 0.8 s; **15:** Felix leaves for the stove at 0.4 s (a 1.3 s walk) as the kettle shrieks.
5. **toy-props' audit (reports in `<M>/toy-props/qa/NN/book-NN-qa.md`):** `slotOf` ranks by id string ('FELIX' < 'JUNE'), so Felix takes slot 0 the moment he sets off and bumps June to slot 1 (06's pop at 0.63 s and the walk-through): rank by arrival instead; 05's push-close lunge at 39.5–40.4 s (foot slides, the right hand into his head, the head into the leaf) and the arm brush on the fridge at 46.4 s; 04 and 09: the thigh in the table at the sit; seeded first-frame holds replaying (16's kettle tilts 90° and floats for 1.1 s); 10: the head at the ajar leaf's edge (the lever is 0.40 m from the mark, the edge 0.27 m). Optional: a backpack on Ada in 19. The window slots are 0.68 m apart now (MARK_SLOTS.window).

## The director's standing notes (apply in every scene)

- **The family:** June, Felix and Ada share one skin, hair and eyes (rig.ts FAMILY). They must read the same tone in every light.
  - Skin-exposure parity (look.ts EXPOSE) keeps faces off the lamp within about 10% of a face at the table, measured with `tools/skinlum.py`.
  - **Open check (toy-props):** June may read lighter than the family brown in lamp-lit close-ups (the parity adding glow where the lamp is behind her). Measure a June close and a Felix close under the lamp, and tune EXPOSE's facing factor or target if they differ by more than 10%.
- **June's face:** her lids rest open, and the tags drive her expression: worried is wider with brows up, tired is brief, tender is soft. She must never read as sleepy.
- **The box and its plant** never cover a face, or Felix's hands at the ice-cube beat (look.ts faceCover, COVER_PROPS).
- **Singles and closes** see at least three-quarters of the face: within FACE_MAX (0.85 rad) of where it points, on the master's side. They are never through the other actor, and the other's head is at most a sliver (SINGLE_SLIVER). OTS slivers are soft (OTS_SLIVER).
- **Portrait closes and singles** are sized by height: headroom over the crown, the eyes high, down to mid-chest. The whole head stays in frame; a held page may crop.
- **Every hand and prop contact** is suspect. Check it with toy-qa and 12 fps strips around staged moments.

## Open QA items per scene (mine)

- **01 (31 QA issues, the r1 leftovers):** the box against June's arms at the put-down (~28.2 s); the hip check's shoulders on the ajar door (0.75–1.0 s); Felix's resting right forearm 1.1 cm into the table and phone; the glass held-inside his left forearm at the pick-up and put-down (92.5, 96.6 s); a 2.25 s leg cross. (Gone in this session: her sit's thigh, her 39 s foot slides, the 2.38 s feet.)
- **00 → 01 cut:** matches now (toy-props' WRAPPED_MASTER 591bfcdd, then f85981a3 for Felix's rest pose).
- **04:** the sandwich travels ~45 cm onto the plate at the release (off camera; the plate is out of reach: toy-props).
- **05:** the push-close with the freezer at 45° (bar 0.45 m from freezer-handle, so a bent arm, no lunge); the turn away from the fridge (46.25–46.63 s). See "Where things stand".
- **06:** QA 0 (the slot pop, the walk-through, the foot slides and the leg cross are gone: e5798caf).
- **10:** Felix's head grazes the ajar door's edge (15–33 s). Keep it on his side.
- **13:** check Felix's thigh at the table edge after the seatStand change.
- **14 and 16:** check the kettle in June's left hand (it was tipped before the mirror fix).
- **15:** foot slides.
- **20:** the door-hold pose (toy-props' brief: a hand on the free edge at `door-hold`, off within 0.15 s of the let-go); June's shins on standing (~17 s); Ada's foot slides.
- toy-props' side-question QA reports are in `scratchpad/toy-props/sides/`.

## What's built (beyond the predecessor's rig, sculpts, materials and base performance)

- **Camera (look.ts)**
  - Frozen at t = 0 for sub-frames before the scene starts (`atZero`), so the overture's cut to frame 0 is clean.
  - **Per-shot plans** (`shotPlan`): the cast is posed at 4 times across the shot and the search runs once per shot, so it is pure and never pops mid-shot.
    - OTS: angle, distance and height (`bestOts`). The camera stands with a standing foreground actor. The foreground head is a sliver, and props held by the other actor stay out of the frame.
    - Singles and closes: swing, rise, dolly and lead (`bestAdjust`) to keep the other actor's held props wholly out, then a tighter lens round the crown with a deeper dolly if needed (TIGHT_STEPS, DOLLY_STEPS_TIGHT, checked clear at TIGHT_CHECKS). Never past the 180° line, never into profile, never inside the other actor.
  - **Portrait closes and singles are sized by height** (`portraitSingle`, PORTRAIT_CLOSE/SINGLE): headroom above the crown (`crownWorld`), eyes high, down to mid-chest or the waist.
    - Aimed between the skull's centre and the eyes.
    - Pulled toward a held page or phone, and 12% wider for it.
  - **Establishing shots and wides pan to keep every head in frame** (`followAim`, FOLLOW_MARGIN). It's pure, from the Blocking, and `openingCam` uses it too.
  - Debug flags:
    - `&toycam=x,y,z,tx,ty,tz[,fov]` gives a free camera.
    - `&toycamdebug` logs plans, the final camera and ops.
    - `&toypropdebug=<prop>`, `&toyopdebug`, `&toyrestdebug`.
- **Acting (perform.ts)**
  - **Doors, the window and the freezer by hand** (`scanOps`, `operationAt`).
    - The hand reaches the handle REACH before the Blocking's `since`, tracks it through the swing and lets go at OPERATE.release. On a close it lets go once the push has landed (the closer finishes it).
    - It stays on while the actor stays put with the handle in reach.
    - The body turns to the handle and leans if it's far.
    - With both hands full: a hip check on the leaf's room face (BUMP).
    - A queued walk (walkT = 0) counts as standing.
  - **Props**
    - Cups are gripped round the wall: GRIPS cupS/cupM/cupL, CUP_FINGERS, from the holder's side (`cupFromSide`).
    - A left hand uses the true mirror of the right-hand grip (`mirrorGrip`). `resolveHold` hands the set gripWorld·used⁻¹·setGrip, so `set.hold` keeps its right-hand meaning.
    - Held props keep 3 cm clear of the torso and head (`clearOfBody`).
    - Put-downs: one-handed props go out over the spot, turn to lie, then go down. Two-handed props move as one piece on an arc (`boxHold`).
  - **Box:** standing still, it swings round to the side away from the master camera and rests low (BOX_REST). It comes back in front before a walk or a put-down.
  - **Reading and showing:** the head pitch is capped while reading (READ_PITCH, `pitchMax`); READ sets where the page sits. Shown pages go toward the other person, never across the body (SHOW).
  - **Contacts**
    - Free and holding hands clear the glass, mugs, carton, kettle and a box on the table (`avoidTableProps`).
    - A hand over the table is lifted until its lowest point rests on the top (`handLowest`, third pose pass).
    - A wrist in front of the chest takes its elbow out.
  - **Legs**
    - Sit and stand: the feet step under the table early in a sit, and back first when standing. The hips ride the chair (CHAIR_OUT).
    - Walking feet sit to the sides of their own facing, so the legs don't cross on turns.
  - The folded-arms rest is gone. The toy's forearms can't fold without meeting.
- **Cast (character.ts, sculpt.ts)**
  - June's hair covers the sides behind the ear down to the nape.
  - `handLowest`, `crownWorld`, and roots named `toy-<id>` for the QA.

## book-01 round 2 (sent 2026-10-08)

- Before: `scratchpad/toy-scenes/b01-before/{land,port}` (old timing).
- After: `scratchpad/toy-scenes/b01-after/{land,port}` plus `land-sheet.jpg` and `port-sheet.jpg`.
- QA: `scratchpad/toy-scenes/qa01-final/book-01-qa.md`.
- **QA leftovers**
  - The box's open flaps against June's sleeves as she sets it down (~28.2 s).
  - A capsule-level graze of Felix's upper arm on his chest putting the letter down.
  - June's thigh against the table top as she sits (~37.4 s). Her standing spot (SEATS front, 0.1 m from the hip) is only 7.6 cm from the table edge. That's a layout question for toy-props and the director: stand further out, with the chair pulled out further.
  - The legs crossing for one frame at the walk start (~2.3 s).
  - Felix's resting hand near his mug, about 2 cm.

## Left to do

- Scenes 02 → 19 per the release order, each with the QA. Staged moments:
  - kitchen visits in 03, 05, 08, 14, 15;
  - the freezer in 05 (the push-close and swing clip are flagged by the QA);
  - the window in 06;
  - the spoon "microphone" in 09 and 09b;
  - Okafor at the door in 10;
  - the phone in 11, 12 and 18;
  - the kettle in 14–16 (16: the kettle was upside down in June's left hand, so check it after the mirror fix);
  - Ada in the doorway in 19.
- **book-20 door-hold pose** (toy-props' brief):
  - At `door-hold`, one hand on the open door's free edge (leafMatrix × local (0.0225, y, 0.88)), the right hand away from Ada's line.
  - The hand comes off within 0.15 s of the `close door` let-go.
- **Director's condition (01 after 28 s):** the box and plant never hide a face or Felix's hands at the ice-cube beat. If a camera puts the plant in front of a face, nudge that camera, not the box.

## How to run checks

```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video book-01 --at 1.4,9,24,55 --out <dir>                  # 16:9 stills
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 1.4,24 --out <dir>     # 9:16
npx tsx render/frames.ts --video book-01 --q '&toycam=wide' --at <12 fps list> --out <dir>   # motion strip from the master
npx tsx render/frames.ts --video book-01 --q '&toycam=0,1.25,0.95,0.6,0.85,0.05,34' --at 58 --out <dir>   # a free close-up camera
npx tsx render/toy-qa.ts --video book-01 --out <dir> [--crops 0] [--issues 3,9]       # interaction QA (toy-props' tool)
npx tsx <scratchpad>/toy-scenes/tools/shots.mts 01        # the shot list, lines and events from the current timing
npx tsx <scratchpad>/toy-scenes/tools/blk.mts 01 JUNE 0.5,1,2   # an actor's Blocking state at times
python3 -I <scratchpad>/toy-scenes/tools/skinlum.py frame.png x0,y0,x1,y1 ...   # median skin luminance per box (parity checks)
```

If the scratchpad tools are gone, they're about 15 lines each:
- `shots.mts`: parseScript plus the Director over the timing JSON, printing d.shots and the events.
- `blk.mts`: `new Blocking(timing, cast, defaults).at(t)`.
- `skinlum.py`: PIL; keep pixels where r > g > b, take the median of linear Y.

Preview MP4: build into `<scratchpad>/dist-toy` (`npx vite build --outDir … --emptyOutDir`). The static server on 5181 serves that folder. Then run `npx tsx render/render.ts --video book-NN --w 960 --h 540 --workers 4 --base http://127.0.0.1:5181 --crf 20 --audio public/show/audio/book-NN.m4a --out <file>`.
