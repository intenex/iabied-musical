# pixar-body: resume note

Owner: **pixar-body** (rubric rows 5 body mechanics, 6 hands, 7 overlap and follow-through, and appeal below the neck). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-body. Scratch `<M>/pixar-body/` (`<M>` = the director's scratchpad, see pixar.md). What's built and its constants: look-toy.md › "pixar-body now".

Parked patches go in [patches/](patches/) (committed, so they survive a new machine); see RESUME HERE for the ones parked now.

Mine (after the face split, 00c36c00): `character.ts` (all but face.ts), `sculpt.ts` (hair, garments, hands, the body), `rig.ts`, `bake.ts`, `worker.ts`, `hands.ts`, `follow.ts`, the hand lab `src/cinema/labs/look-toy-hands.ts`.

## RESUME HERE (run 8, window 3, pixar-body-r9; wrapped 00:15 JST 2026-10-23 on the director's word)

**State:** nothing landed in code, and there's no WIP (no branch next-body-r9). The census got through 08 only before the wrap.
The server and worktree are removed.

**The census so far (HEAD 178b6499, `toy-qa --kinds cloth-through,skin-through --crops 0`, both aspects):**
- **08:** two items, both 9:16 only. Neither has been judged at full size yet: the stills hadn't rendered by the wrap.
  - **18.40, 9:16:** FELIX.top through his overshirt, a 1.9 cm, 24 px patch, side view (72 deg).
    - 0% of it is inside the overshirt's solid, and 38% of its edge has the overshirt 2 cm or more in front.
    - So it's the tee seen through an opening (the armhole or side gap between the sleeve tube and the body), not a hole.
    - This is the "moved" sliver from STAND_ARMS's QA (it was 18.5/18.9).
  - **11.50, 9:16:** JUNE.outer, i.e. her cardigan's sleeve tube (part 1) through the cardigan's own body (part 0).
    - A 0.2 cm, 7 px patch, front view, one sample.
    - It's the same knit material on both sides, so at most a shading seam.
    - This is the "JUNE.outer slivers in 10 films" class in keeper's run-6 QA, not the tee.
- **16, 01, 19:** not run (stopped at the wrap).

**09~speed-limits' "props out of place" (STAND_ARMS's base run):** not reproduced here. pixar-acting.md says the base was
re-run (`<M>/fsa6/base2`, not on this Mac) and gave the same counts as the new run. A base run that's wrong once and clean on
a re-run of the same code points to a load race in the QA run (props not yet placed when the scan started), not a code fault.
Unverified by me: to confirm, run `toy-qa --video book-09~speed-limits --kinds held-inside,float,penetration --crops 0`
twice on one build and compare.

**Next, in order:**
1. Look at 08 18.40 and 11.50 at full size (720x1280).
   - `npx tsx render/frames.ts --video book-08 --at 11.5,18.4 --w 720 --h 1280 --base <port> --out <dir>`
   - Crop the frame boxes: x 0.715-0.725, y 0.454-0.458 at 18.40; x 0.208-0.211, y 0.736-0.741 at 11.50.
2. Finish the census with `<scratch>/census.sh` (one film at a time: `toy-qa --kinds cloth-through,skin-through --crops 0`) on 16, 01, 19, 14, 07, 10, 15, 18.
3. Fixes, only if something shows:
   - For Felix's armhole view: close the sleeve-to-body gap under the arm in outerPiece (felix), or tuck the tee's side under
     the arm, as TEE_TUCK does at the front.
   - For June's sleeve-in-body seam: SLEEVE's tube blend at the shoulder.
   - Each fix gets a named constant and a `&toyoff=` switch, an A/B QA in both aspects, and clips `out/review/9-sliver-*`.

## RESUME HERE (run 4 stood down 2026-10-19; for a session on any machine)

**State:** nothing of run 4 is in the code. main stopped the run after the user watched the run-3 release ("fidgety and scary";
the new goal is calm and natural over critic scores), and pixar-body stood down. Everything built this run is parked as patches
in [patches/](patches/), each with a header (what, why, how it looked, its QA, how to apply); all four apply together on f8819bcb:
- `body-walk-weight.patch`: critic r17's "no weight in June's walk": a deeper bob (3.6 -> 5.5 cm), hip sway, a pelvis roll over
  the planted foot with the shoulders countered, a nod and chest bow after each contact, the box lagging. It makes the walk
  BIGGER: check it against the new calm direction before applying. QA notes in its header (re-run 14/16's walk kinds first).
- `body-hands-slim.patch`: slimmer fingers with gaps, more taper, a slimmer tapered thumb, the palm-up thumb swung out (critic r17's
  "fingers as one block, the thumb a blob"). A look change, no motion; QA'd clean on 01/14/16/19 (penetration fell).
- `body-chin-fist.patch`: the chin-on-fist overlay's fist 2.5 cm lower, under the jaw (critic r17's "fist in the lip").
- `body-felix-tee.patch`: Felix's tee neck hole wider (06's collar horns) and tucked 2.8 mm under the overshirt's fronts
  (cloth-through 01 14 -> 6, 19 9 -> 5). Garment-only.
- `body-cardigan-back.patch`: three tries at June's cardigan "sack" at the back; none fixed the silhouette (its header has the
  next try).
Earlier patches still parked: `body-table-fingers.patch`, `body-shoulder-bounce.patch`, `body-pinch-page.patch` (moot).

**Findings worth keeping (run 4):**
- Acting's sit (32334f2d) with follow-through on: the knot tips 37° on the descent (01 38.06), overshoots to -27° after the landing
  (38.35) and settles by 38.9. The knot's squash/stretch sits pinned at its limits (0.70 <-> 1.30) on every walk step and for the
  half second before the sit: a size flip every step. If the new direction wants calm, soften it first (follow.ts LOCKS knot
  `squash` 1.6 -> ~0.8, `squashMax` 0.3 -> ~0.2), which also calms the bun.
- Scratch probe (rewrite on a new machine, ~40 lines): a local, never-committed `joints(ts)` method on window.__toyQA in qa.ts
  (each actor's head/hips/chest/hands/feet world positions, every follow bone's position, turn and scale, every prop) driven by a
  playwright script through render/browser.ts openRenderPage with `&toyqa=1`.

## Run 3 RESUME (wrapped 2026-10-19)

**State:** HEAD has everything; nothing is uncommitted or running. Critic r16 scored body 3, hands 3, overlap 3 (was 2 for four critics). Parked patches: `patches/body-table-fingers.patch` (the planted hand's uneven fan: fails QA, the header says why and what to try), `patches/body-shoulder-bounce.patch` (an off-screen jump), `patches/body-pinch-page.patch` (moot since dd62681f).

**Setup on any machine:** the repo is the git clone at `/Users/intenex/code/iabied-musical` (R), never the Dropbox copy. Make a worktree: `git -C R worktree add --detach R/out/wt-body origin/main`, then link `node_modules` and `assets/models` from R. Start vite with `cd R/out/wt-body && nohup ./node_modules/.bin/vite --port 5207 --strictPort --host 127.0.0.1 > ../logs/vite-5207.log 2>&1 &`. Use Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`) and python3.11. For QA, a second worktree at origin/main on another port is the base. Rebase both to the same origin/main before you compare: a stale base gives polluted diffs. When you edit in one worktree, QA in another, so HMR doesn't reload a QA page.

**Done this run (critics r10-r16), by hash:**
- **Overlap (row 7):**
  - cbfa2e9c: chest-driven cardigan and overshirt fronts (`FRONT`, `ClothSpec.driver/inK/flare`), June's forehead sweep (`JUNE_SWEEP`), the quiff.
  - 650ddb99: the overshirt fronts as whole panels (`ClothSpec.src` twins).
  - de14c8cd, 96c1e7f6, 84059fa3: the knot's tip and squash, the loops.
  - 541aed15, 3857b150: slower springs on r12's spec, the quiff's volume in its own lock (`FELIX_QUIFF`).
  - 343476fe, b0be3b6b: the hair's bulk as a soft mass (`HAIR_MASS`, `LockSpec.shift`, `massWeights`), with a jiggle.
  - d475f130: the sweep no longer rides the mass (r16 MUST FIX, the hair hole at 19 52.82).
- **Hands (row 6):**
  - 60d3983b, 59a05677: the glass wrap.
  - b65cad31: `HANDS.brow`.
  - 951ff924: `HAND_SIDE`, the left hand's own fan.
  - dfd2384c: `HANDS.open` joints.
- **Body (row 5):** 507ad41b and 0b58c866, the walk (`WALK_BOB`, `BOX_WALK`).
- **Seated rests** (mine since r14; the boundary with acting is below under critic r14):
  - 13d9bf54: the palm-up side hand and `CUP_REST`.
  - 1b1b8f6b: the wrist.
  - 51ef1a9f: the cup's exemption for the touching hand only.
  - d2d99081: the 17 34.30 snap and the 02 lap hand.
  - 86b85978: `CHIN_LISTEN`, Felix's chin on his fist while he listens.
  - 6acea6ad: `CHIN_REST.lean` 0.1, and approxHeadPure takes the chin lean (`chinListenPure`). This was acting's ask; with it, 14 16.88/17.88 stay in the pinned 9:16 wide. It's done.
- **Garments and appeal:**
  - b7d5d768, 95330d26: the tee ribs.
  - 1eaffeda: the fringe.
  - df681b03: June's tee neck and the underarm's shading.
  - e8a4ea12: June's neck column.
  - cb20f6fa: the dark blocks on the trousers.
  - 77d75242: June's temple hair.
- **The 01 96.10 must-fix:** I diagnosed it (her lap hand was inside the cardigan's side drape), and acting fixed it in a7b469c5.

**Open, in order:**
1. **r16 hands (row 6 at 3).** None of these is started except (c).
   - (a) **Knuckle definition and taper at 480 px.** It's sculpt.ts's hand: the finger radii from base to tip, `FINGER_SLIM`, and a knuckle swell at each joint. Judge it in the hand lab (`--lab look-toy-hands --video easy-3d`) and in 01-felix-glass at the pack's 480 px.
   - (b) **A real thumb on the palm-up hand.** `REST_POSE.upFingers` in perform.ts (mine) leaves the thumb lying in the palm's plane. Give it `thumb`/`thumbRot` so it stands off the index side (see 01 listens, 19 dawn). Keep the turn under ~0.7 from the other rests: a slerp across 180° snaps, which is what happened at 17 34.30.
   - (c) **Vary the planted hand** (an uneven fan, a curl). The first try is parked in `patches/body-table-fingers.patch`: it put Felix's hand into the glass and June's into the laptop. Its header has the next try.
2. **r16 overlap: a settle after big moves.**
   - The 16 "Don't" whip (30.0-31.25) and the 01 sit (38.12-38.54). Not started.
   - My side is the hair and cloth after the stop: the mass's and the knot's overshoot, the fronts. Judge them as A/B strips, follow on over `&toyfollow=0`.
   - If the body itself must settle (a rebound in the spine), that's acting's pose.
3. **Felix's tee slivers through his open overshirt** (main: bring them back toward 21f0db2d's count).
   - At HEAD, 01 has 13 FELIX.top × outer cloth-through items. They're 0.3-0.9 cm patches at 15.9, 21.7, 55.6, 70.0, 82.7, 85.3, 90.3 and 101.0. 19 has 9-10. They rose with acting's torso poses (ffde8c5d).
   - **It isn't the fronts' swing.** With `&toyfollow=0` (panels at rest) 01 still has 13. With `FRONT.felix` trimmed (gain 1.6 → 0.9, max 0.3 → 0.14) it also still has 13. So trimming FRONT won't help.
   - The cause is linear skinning: the tee and the overshirt take different spine/chest weights where they overlap, so the torso's twist pulls them through each other.
   - Fixes to try:
     - (i) The tee takes the overshirt's weights where the overshirt covers it. In sculpt.ts, sample the outer's weights at the tee's vertices (as UNDER lifts do).
     - (ii) More clearance: the tee 2-3 mm further in under the fronts (sculpt.ts, Felix's top), checked at 06 16.4 and 19 60.2 so the rib and neckline still read.
   - Count them with: `npx tsx render/toy-qa.ts --base http://127.0.0.1:<port> --video book-01 --kinds cloth-through --crops 0 --out <dir>`, then `grep '^| [0-9]' <dir>/book-01-qa.md | grep -c FELIX`. Do the same on 19.
4. **The glass move, on hold** (keeper's `PROP_REST.glass` → [0.36, T, 0.31]). CUP_REST would then engage in 01 listens and 19 dawn. But the pickup (01 92.0, 4.1 cm), the laugh's passing hand (90.0) and the put-down (97.25) go into the moved glass. It needs acting's pickup and put-down re-aimed first. Main holds it; don't move the glass.
5. **Older:**
   - The cardigan flap in 01's sit (37.95-38.35). It needs a thigh-driven panel; what was tried is under critic r13 below.
   - The sleeve's drag as an arm drops.
   - `patches/body-shoulder-bounce.patch`.
   - 14 20.2, June's wrist into her cuff (hidden in the shot).
   - The bun at 16 counting-her.

**How to check (every commit):**
- `npx tsc --noEmit -p .` clean.
- toy-qa on 01, 14, 16 and 19, plus any film you touched, against a base worktree. Run one job at a time with `--workers 2` or fewer. Kinds: skin-through, cloth-through, penetration, self, jump, snap, strobe, framing, face-hidden. For the seated rests and hands, also 12 and 13: the laptop, the glass, the 13 0.60 fingers.
- Compare with `python3.11 tools/toyqa/qadiff.py <base> <new> <films>`. "No new issues" is against keeper's latest counts (pixar-keeper.md).
- In zsh, write film lists out explicitly: `for f in $F` doesn't split.
- Judge at the pack's scale. For A/B strips, render 12 fps frames of a pack moment (tools/gauntlet/moments.txt) with frames.ts, once as is and once with `--q '&toyfollow=0'`. Tile them at 480 px wide, and crop 2x on the figure.
- Debug flags: `&toyfollow=0`, `&toyrestforce=ID:variant` (forces a seated rest), `&toycuprestdebug`. `FOLLOW_LOG` in character.ts prints each lock's offset.
- The scratch helpers from this run (`strip.sh`, `abstrip.sh`, `abcrop.py`, `abdiff.py`) don't survive a new machine. They're ~15 lines each and easy to rewrite from the descriptions here.

## Run 3 log (2026-10-18/19, oldest first)

**Run 3 setup:** the repo is the clone at `/Users/intenex/code/iabied-musical` (R), never the Dropbox copy. My worktree `R/out/wt-body` (vite :5207); a second one for QA while I edit, `R/out/wt-body2` (vite :5208; copy my changed files in, QA there, so HMR never kills a QA page). Scratch `<M>/pixar-body/` (`<M>` = run 3's scratchpad, see the preamble). Helpers there (rewrite on another machine, ~15 lines each): `strip.sh <video> <t0> <dur> <shot|cam> <out.jpg> [q] [port]` (the pack's 12 fps strip, 960x540 frames tiled to 480 by packlib), `abdiff.py <dirA> <dirB> <out.png> [n]` (per-frame mean diff of two frame dirs, the n most different A over B over |A-B|x4).

**Run 3 so far:**
- **01 96.10 must-fix: not the thumb.** With 3f25bac0's thumb reverted it's still 5.1 cm at HEAD, with `&toyfollow=0` 5.6 cm. June's 'lap' rest laid her right hand ~1 cm down inside the seated cardigan's side drape, so the drape's edge covered it (29% of its outline in front, under the QA's 30% `SKIN_TOL.occluding`). Acting landed `REST_POSE.lapWho.june.up` 0.8 → 0.9 (a7b469c5): 01 96.0-96.3 and 19 61.0-62.2 (both 5.6 cm) clean. Side view before/after: `<M>/pixar-body/j1/side_ab.png`.
- **Overlap (row 7, r10's 2), this commit:** chest-driven fronts for June's cardigan and Felix's open overshirt (`FRONT`, `ClothSpec.driver/inK/flare`, `CLOTH.felix`), June's forehead sweep on its own bone turning about the cranium's centre (`JUNE_SWEEP`, the `sweep` lock), Felix's quiff bigger (gain 1.5, max 0.5; it sat pinned at 0.42). What reads where (the pack's cameras): the sweep in every June close-up (19-june-moved 51.5-52.3: the fringe drags ~1.5 cm down over her brow and settles: `<M>/pixar-body/s4/sw_ab.png`); the quiff in 01-felix-glass (24° on the lean, 20° on the 94.1 lift). The fronts barely show in the pack: in 01-felix-glass his fronts are behind the table; in 01-june-sits June is ~75 px tall in the 480 tile and her lap's hem is mostly the thighs' weight (only the hips' share swings). The bun is out of frame in the June close-ups and ~4 px in the wides.
- **The flesh's lag for the face** (`FLESH`, `fleshLag`, passed as `FacePose.lag`): pixar-face is adding the field and a flesh morph (cheeks, jowls, mouth corners as one soft mass) to read it.

**Later this window:**
- de14c8cd June's knot tips 33° and squashes 24% on 01's sit (was 24°), loops to 40°, zeta 0.32 (main: overlap again for the whole-body moments). Reads at full size and in 19's close-ups; 3-5 px at 01-june-sits' 75 px.
- 60d3983b the glass wrap's fingers diverge (fan 0.3/0.06/-0.2/-0.56) and the ring and pinky wrap round (tipK ~1). The real fix for "plank fingers" is the hand turned round the glass: sent acting `qT` about UP by 0.9·sg on holdPose0's seated glass frame (tested: `<M>/pixar-body/gt/gt2.png`); acting is landing it.
- b65cad31 HANDS.brow for the rub, with acting's placement sent (the hand in from the temple's side, fingers across the forehead: `<M>/pixar-body/rub/rubx.png`, `strip_new.jpg`).
- The overshirt fronts as whole panels (`ClothSpec.src`, twin bones per source): this commit if its QA is clean.
- Parked: `patches/body-pinch-page.patch` (HANDS.pinch's middle and ring resting on the page's back; at HEAD the middle's tip goes 8.5 mm through the letter: the critic's "dark fingertips", 01 at 2.1). It makes 19 37.42 (Felix's hand into the table as he lays the letter down, acting's path) 1.6 → 2.2 cm; apply it with acting raising that put-down ~6 mm.
- 650ddb99 Felix's open overshirt fronts as whole panels (`ClothSpec.src` twins of the hips, spine and chest). QA clean.
- Parked: `patches/body-shoulder-bounce.patch` (follow.ts `SHOULDER`, character.ts `shoulderLag`: each shoulder lags the chest's vertical moves into the clavicle's shrug). At gain 260 it's a faint bounce on 01's laugh (the pulses are 6 mm); it would also bounce on every walk step: judge a walk and QA skin/cloth before landing it.
- The hand lab shows presets past the eleventh at t = 24.. (24 = brow).
- The tees' necklines end in a rolled rib (`TEE_RIB`): June's my-job close (01 41.05) read as a neck plugged into a dark tube; Felix's crew neck in 06 at 16.4 reads as a T-shirt. Before/after: `<M>/pixar-body/rib/ab.png`, `rib2/j.png`, `rib3/s.png`.
- Measured FacePose.lag on 01's laugh: y ±1-1.6 cm on the pulses (face's 150/m gain saturates), z ±4.7 cm. pixar-face's 5ef49f71 reads it.

**Critic r11 (pack at de14c8cd: overlap still 2, "no visible lag in any strip"):**
- 541aed15: the quiff unpinned (gain 1.0, max 0.9, zeta 0.22: 13-25° through 01's 94.0-94.4 lift with an overshoot, 4-41° on the laugh's pulses); June's sweep to 0.13 rad, zeta 0.24 (~2 cm over her brow and back past it, 19 52.07-52.40). Tried and dropped: the quiff or Felix's whole front hair turned about the cranium's centre (a sliding wig).
- 59a05677: the glass wrap steps out of one plane (the index 3 mm off the wall and straighter, the pinky tucked under).
- b7d5d768: the tees' rolled neck rib.
- Asked acting for the walk's bob (2.5-3 cm a beat after each contact), sway (±2 cm), box dip (1.5 cm, 2-3 frames late) and lean back (~5°): the knot and hem swing once the body moves. Acting has the glass turn (holdPose0 seated glass frame about UP by 0.9·sg) and the brow placement.
- Lesson: a lock pinned at `max` through a long move reads as the sculpt; keep the big moves in tanh's straight part (lower gain, higher max) and let zeta ~0.22-0.3 give the overshoot after the stop. Turning hair about the cranium's centre only works for a separate lock (June's sweep); for a short-haired cap it slides the hairline.

- **The walk (main's handover from acting, critic r11 pair 16 and row 5: "the upper body locked to the box, no bob or sway")**, perform.ts `WALK_BOB`, `BOX_WALK`, `walkBobAt`, gait() and boxHold():
  - the cause: gait()'s bob (+1.6 cm at mid-swing) sat above the height the legs' reach allows and was clipped away every step (the step's endY cap), so June's head rode level at 1.214-1.220 m through 01's whole entrance walk;
  - now the pelvis drops `down` (3.6 cm at S 1.45) BELOW that capped height a beat after each contact (lowest at `at` 0.12 of the step, back up by the passing pose): her head bobs 1.219 ↔ 1.19 m per step;
  - the hips sway `sway` 0.27 of the stance foot's offset (was 0.2); the shoulders counter-turn `twist` 0.16 rad (was 0.12), half that carrying the box;
  - carrying the box: the torso leans back `BOX_WALK.lean` 0.09 rad, and the box trails the bob `delay` 0.24 of a step and dips `dip` 1.5 cm further (boxHold reads `BodyPose.step`, the gait's step share and carriage, which the character ignores).
  - QA (every kind but the face's, both aspects) on 01, 06, 13, 14 against HEAD: identical counts, nothing new or worse (foot-slide 0).

**Critic r12 (pack at 0a65b69e: overlap still 2, "nothing drags or settles"; spec: lag 2-4 frames, 10-20% overshoot, settled in 8-12 frames):**
- 3857b150: every hair lock 1.3-1.5 Hz at zeta 0.45-0.5 (at 2.4 Hz the lag peaked inside 2 frames and moved with the head), gains down; Felix's quiff volume moved from the cap into its own lock (`sculpt.ts FELIX_QUIFF` cap 0.65, grow 0.003) so the whole tuft swings; quiff max 0.42 (past it the lifted lock bared the scalp at 01 92.19: check any new quiff tuning at full size on 92.10-92.27).
- A/B strips at the pack's scale (`<M>/pixar-body/abstrip.sh <video> <t0> <n> <cam> <out.png>`: 12 fps frames with follow on and off, 480 tiles; `abcrop.py <dir> <x0,y0,x1,y1 at 480x270> <out> [first] [n]`: 2x crops): `t3/glass_crop.png`, `t3/moved_crop.png`, `t3/job_crop.png`, `t4/walk_crop.png`.
- 507ad41b + 0b58c866: the walk (main handed it over from acting): `WALK_BOB` (down 3.6 cm a beat after contact, below the legs' reach cap, which had clipped the old bob away; sway 0.27; twist 0.16; roll 0.06), `BOX_WALK` (lean back 0.09, the box a quarter step late, 1.5 cm extra dip). QA 01/06/13/14 identical.
- Not done: the sleeve dragging as the arm drops (rubs-face 46.25-46.34). June's rib cuff closes on the wrist ball with 3.5 mm and Felix's roll with 1.5 mm, so a swinging cuff shows skin; only the loose sleeve above the gather could move, a few mm. Parked as an idea.
- The shoulder bounce stays parked: on HEAD it adds an off-screen 4.7 cm jump (01 36.8-36.9) and self 3.4 -> 3.8 cm.
- 1eaffeda: June's fringe (`JUNE_FRINGE`) starts its drop toward her right temple past the near brow's middle: the brow acts below it (r12 further gap 3). 95330d26: Felix's tee rib 6.2 mm (r12's "chewed" neckline: the 3.8 mm tube came out ragged at the 3.2 mm mesh cell).
- Keeper's 16 46.00 (Felix's brow hand 2.7-3.1 cm into his head, the self kind): not HANDS.brow's curl (halved, still 2.7 cm); acting's RUB.brow.side 0.07 -> 0.095 clears it (tested, value sent to acting: `<M>/pixar-body/rubv/ab.png`).

**Critic r13 (pack at 1eaffeda: overlap 2 for the fourth time: "June's bun locked through a big head drop, Felix's hair a rigid shell, the hem doesn't swing in the walk"):**
- The hair's bulk as a soft mass (`HAIR_MASS`, `LockSpec.shift`, `massWeights`): this commit. At 480 px Felix's whole hair drags down over his brow on 01's 92.1 drop and settles (`<M>/pixar-body/t7/glass_crop.png`); June's on 19's 51.9-52.1 head move (`t8/moved_full.png`). `HAIR_SKIN.soft` 0.0045 → 0.009 clears 3857b150's scalp crack at 01 92.19 (flipped faces between the quiff and the cap).
- The walk's hem can't show in 01-june-enters: the box and her forearms cover it from the pack's camera (`t4/walk_hem.png`).
- 14 13.17 (June's leg 2.6 cm into the counter, acting's find) isn't the walk bob: 2.3 cm with every walk value at its pre-walk setting; only 30 fps QA sees it. Main gave it to pixar-fixer.
- 96c1e7f6: the knot's squash 1.6 (at most 0.3): the bun bounces a beat behind each step. b0be3b6b: the mass's `jiggle` (a 4 Hz spring on top) so the hair bounces on a laugh's pulses.
- df681b03: r13's cloth items: June's tee neck hole wider (`TEE_NECK_X` 0.68: no spikes either side of her neck), and the underarm keeps its own baked occlusion (`UNDERARM_AO`: the dark patch under the raised kettle arm was the bind pose's arm baked onto the side).
- A/B at the pack's scale (follow on over off, 2x crops of 480 tiles): `t8/moved_full.png` (19 51.83-52.33), `t10/walk_bun.png` (01 1.6-2.5), `t11/sit_crop.png` (01 37.7-38.45), `t7/glass_crop.png` (01 92.1-92.7).
- pixar-fixer's dd62681f gives the letter a page hold (HANDS.page, GRIPS.page): `patches/body-pinch-page.patch` is moot.
- 951ff924 `HAND_SIDE` (hands.ts, character.ts poseArm): the left hand's own fan in any preset (fans only: with per-side curls too, fingertips went 1.1 cm into the laptop on 16 and 19). Contact QA 01/14/16/19 unchanged; the QA's twin-hands kind (wrist poses) is acting's.

- 84059fa3: June's loops gain 0.7, max 0.9 (51° on 01's sit): the bun tips, flattens and stands back up in 01-june-sits' pack camera (`<M>/pixar-body/t15/sit_crop.png`).
- **Open (main gave it to me): the cardigan flap in 01's sit, 37.95-38.35.** In the pack's sit camera at full size a flat cream sheet juts forward over the far thigh with a ragged sliver through the near thigh's top (`<M>/pixar-body/flap/zh.png`: with `&toyhide=legs` it's the cardigan's front below the hips, thigh-weighted, swung level as the thigh rises; the "orange speck" is the yellow chair through the gap). The same with follow off. Tried: (1) more thigh weight on the front below the hips (lapWeights, k 0.7): no change; (2) the thighs' share there moved to the hips: the flap is gone in the sit, but seated the front hangs straight down past the seat like a skirt (01 70 wide, 19 60.6: `<M>/pixar-body/lap/z.png`, old left, new right). Next idea: a blend between the two by the thigh's angle is impossible in linear skinning; instead a cloth panel (follow.ts CLOTH) on the front below the hips driven by the thigh, or ask acting to keep the far knee lower until the pelvis has landed (the flap is the thigh rising before the hips settle).

**Critic r14 (7d09ecad: 3,4,4,4,3,3,2,3,4,3; largest gap "the seated body doesn't act"): main gave pixar-body the seated REST POSES.** Boundary agreed with pixar-acting: mine are REST_POSE, REST_WEIGHTS/restWeights, restArms (every variant's arm and hand placement), restSchedule/restScheduleAt, armsOnTable, lapLerp/lapMix, thighRest, the 'mug' variant, new rests (hand on glass, chin on knuckles, elbow, hand on forearm) and the avoidTableProps exemption for a hand on its own cup; acting's are REST_ATT, restPose's blending, SEAT_LIFE (the seated-life layer), acting.ts LISTEN/UPPER/POSTURE and the gestures.
- 13d9bf54: the side hand in the table rests turns palm up and open (`REST_POSE.sideUpturn` felix 0.85, june 0.6, `upFingers`, `upLift`); `CUP_REST` (acting's draft finished): Felix's hand touches his glass where it's in reach (a fingertip touch, `touchZ`; pure in t; eased with the chair). Felix's glass is 9 cm out of reach at its rest spot (01 listens, 19 dawn: `PROP_REST.glass`, keeper's); June's standing mug2 put her forearm into it (off). Tried and dropped: `flatFingers` for the flat hand (a 3.5 px strobe on 12 31.87, no visible gain).
- 1b1b8f6b: the palm-up hand bends back at the wrist (`upFingers.wrist` -0.4) so its fingers' backs rest on the table (the "fist over the paper" at 01 93.27 is that hand). 51ef1a9f: CUP_REST's avoidTableProps exemption only for the touching hand, this frame, while it's at the touch (`CUP_REST.keep`); `REST_POSE.onArm` (June's hand across her other forearm) built but OFF (her hand went under the other cuff, 16 57.6).
- d2d99081 (release items): `REST_POSE.sideUpturn.felix` 0.85 → 0.6 (a blend to a reach slerped across 180°: 17 34.30 wrist snap, keeper); `REST_POSE.lap.out` 1.8 → 2.1 (June's lap hand under her cardigan's front edge, 02 1.6/11.5-13.7, fixer).
- 77d75242 (critic r15 appeal): June's temple hairline down to the ear (`JUNE_TEMPLE`), the fringe's drop whole by -0.8.
- 86b85978 `CHIN_LISTEN` / `CHIN_REST` / `chinArm` / `chinListenW`: listening, Felix's far hand's fist under his chin as an overlay on whichever rest (the schedule untouched), over a stretch of ≥ 5 s between his lines, at most once in 18 s, clear of his hand events. 01 listens 57.8-60 (`<M>/pixar-body/t17/listens.jpg`). Tried and dropped first: changing the rest schedule (snapping changes to line ends, a chin weight): it reshuffled every seated film's rests and brought a dozen new QA items (`<M>/pixar-body/chin-schedule-v1.patch`).
  - Open: acting's LISTEN_MOVE / SEAT_LIFE lean the body after restArms, so the fist ends up in front of the face (01 58.6, `<M>/pixar-body/chinfinal/s.png`): asked acting to carry `arms[far].wrist` with the head by `chinListenW` (or damp their lean while it's on).
  - Open (keeper): Felix's tee through his overshirt 0.4-0.9 cm at the panel's edge as acting's torso twists (01 15.9, 21.7, 70.0, 90.3, 101.0; 16 16.4; 19 15.0, 39-41): invisible at full size; if it must go, lower `FRONT.felix` gain/max.
- Tried and dropped: a bigger knot gain for 16 counting-her's turn (34.84: the torus tilting reads little from the front); `HAND_STYLE` per-character fans (widened Felix's planted hand, the opposite of r15's ask).
- The glass move (`PROP_REST.glass` → [0.36, T, 0.31], keeper's probe): CUP_REST then engages in 01 listens and 19 dawn, but the pickup (01 92.0, 4.1 cm), the laugh's hand passing (90.0) and the put-down (97.25) go into the moved glass; recommended to main not to move it yet (needs acting's pickup/put-down re-aimed and a rest blend that goes round the cup).
- (was) Open (fixer's handover): Felix's fist floats ~2 cm over the paper at 01 93.27 (the 'table' rest's wrist 4.1 cm up, the table pass +0.9, the forearm pass +1.3): a fist rest wants the elbow off the table's edge or a flat hand.

**Next, in order (as of 84059fa3; superseded by RESUME HERE):**
1. **Overlap (row 7, still 2 at r13):** judge the next critic on HEAD's hair mass (343476fe, b0be3b6b), the knot's squash (96c1e7f6) and the slower locks (3857b150). If the bun still reads "locked": the loops as the main carriers (follow.ts loopL/loopR: gain 0.3, max 0.8 at 1.3 Hz; bigger loops would be a sculpt change, hairJune's chains, style kept). The sleeve's drag as an arm drops (r12, 16 46.25-46.34) needs a cuff/sleeve panel and room in the cuffs (June's rib bore is 3.5 mm): not started. The walk's hem is hidden by the box from 01-june-enters' camera.
2. Retry `patches/body-shoulder-bounce.patch` on acting's c33b913e laugh (it added an off-screen jump at 01 36.8 and self 3.4 -> 3.8 cm on its own).
3. 14 20.2 June's left wrist into her cuff (4.1 cm from a side probe, hidden in the shot; keeper: informational).
4. Fingers out of one plane in the presets (the glass's is done, 59a05677); the twinned rests are acting's.
5. The older items below.

## Run 2, second window (wrapped 2026-10-18 22:30 UTC)


**State:** nothing in flight, no patches parked, nothing running. HEAD has everything. My scratch worktrees (`<M>/pixar-body/wt` on :5207, `wtbase` on :5208) hold no work; a new machine makes its own (`git worktree add --detach <dir> origin/main`, link node_modules, `./node_modules/.bin/vite --port <p> --strictPort --host 127.0.0.1`). Critic r9 (on a3d9f7ad, `critic-r9.md`) scored overlap 2, hands 3, body 2.

**This window (run 2, second window, 20:35-22:30 UTC):**
- **3f25bac0, the thumb grows from the palm's side** (row 6; main's palm view at 6a130761: "the thumb grows out of the middle of the palm").
  - `hands.ts` `THUMB.root` [0.0122, -0.0048, 0.0078] → [0.016, -0.004, 0.0075], at the palm's thumb-side edge near the wrist. `dir` → [0.52, -0.46, 0.72] (~36° out from the fingers). The root radius is 0.0098 → 0.0088 (× FINGER_SLIM), so the wrist doesn't lump.
  - `THUMB_OPP.rest` 0.25: every pose's `thumb` is counted from it, so each preset's thumb tip lands within 1-2 mm of where it was (acting's TABLE/SIT_THIGH/LISTEN_CURL/BOX too; the counts in gestures.ts move 5 mm). `HANDS.wrap` re-tuned (thumb 0.55, thumbCurl 0.8).
  - Probes (scratch, ~40 lines each, easy to rewrite): pose every preset with `poseHand` + `handCapsules`, print the thumb tip and its deepest overlap into a finger, old against new.
  - Lab before|after: `<M>/pixar-body/w7/sheet3_ab_{0,1,2}.png` (backs, palms, thumb side), `rest_ab.png`.
  - QA: contact kinds 01/14/12 unchanged; 16 clean; 19 two hand-rub self items at the 1.0 cm line (24.12, 56.12, June's hand over hand, the class of the base's 50.63).
  - **It also brought a skin-through: 01 96.10-96.30, June's right hand 5.4 cm (patch) into her cardigan front as it drops to her lap.** Bisected: clean at f02ce257, there at 62ee14ee and at a05bf3f3; only 3f25bac0 touches the hands between them. A smaller mound (root x 0.0148, r0 0.0078) still gives 5.2 cm at 96.20, so it's the posed hand, not the mound's size. Job 1 below.
- **10c30c7c, follow-through that reads** (row 7, critic r9: "the bun rigid through the sit, the turn and Felix's lift; no lag or settle anywhere").
  - The cause: on 01's sit the head drops 30 cm in half a second, so the knot's lag reached 6-14 cm. At gain 1 it sat pinned at `max` (18°) for the whole move, with the loops pinned at theirs (26°), and both flipped side to side at the stops. A constant tilt reads as the sculpt.
  - `follow.ts` LOCKS now:
    - knot: hz 2.4, zeta 0.42, gain 0.4, max 0.45, squash 1.0, squashMax 0.16 (it goes 1° → 23° on the drop → 15° overshoot → 3°);
    - loops: zeta 0.36, gain 0.45, max 0.6 (up to 34°);
    - quiff: hz 2.4, zeta 0.36, gain 1.3, max 0.42 (12° → ~20° on 01's 94.1 lift).
  - CLOTH panels: zeta 0.36, gain 0.8, max 0.24. At gain 1.2 / max 0.35 the front swung into June's lap hand.
  - QA skin/cloth: 01, 16 and 19 the same as HEAD, 14 one fewer.
  - Strips, follow on over off: `<M>/pixar-body/w7/sitB/half{0,1}.png` (01 sit, the pack's camera), `liftB/both_s.png` (01 94.0-94.6). Visible at full size; **still subtle in the pack's 480 px tiles.**

**Next jobs, in order:**
1. **01 96.10 skin-through** (from 3f25bac0, above). Render 01 at 96.0-96.3 with a free camera on June's right hand (QA point ~ her right hip at the table's corner), with and without the thumb change: put `THUMB.root`/`dir`/`r[0]` back to the old values in a worktree and leave `THUMB_OPP.rest` at 0.
   - If it's the thumb swinging under the palm as the lap hand turns: give the lap hand (perform.ts `REST_POSE.lapWrist` / `HANDS.relaxed` on the lap) a lower `thumb` (acting's, so send the value),
   - or move the hand's lap target 1-2 cm off the cardigan (acting).
   - QA: `--video book-01 --kinds skin-through,cloth-through --crops 2`, ~5 min.
2. **Overlap that reads at the pack's scale (row 7, critic r9's 2).** Amplitude alone won't do it: the bun is small in a wide shot, and the cardigan and overshirt panels hang from the HIPS, which barely move when a seated character lifts or drops the chest.
   - Drive the fronts from the chest. Add the chest's matrix to `FollowSample` (character.ts `followSample`; keeper's look.ts only stores what it returns) and a `driver: 'hips' | 'chest'` on `ClothSpec`. Give `clothWeights` the spine's share for a chest panel, and add `CLOTH.felix` for his open overshirt fronts (pieces `['outer', 'top']`, so the tee moves with it).
   - Then June's cardigan fronts swing out on the sit's bend (01 37.8-38.2), and Felix's fronts flap on the 94.19 lift.
   - QA skin/cloth on 01/14/16/19: Felix's tee through his overshirt is the risk.
   - Look in the pack's own cameras (`tools/gauntlet/moments.txt`: 01-june-sits, 01-june-enters, 01-felix-glass), scaled to 480 px.
3. **The 14 kettle (critic r9 must-fix 4), with pixar-acting, who owns the pose.** At 0.77-1.35 in the pack's camera (`-0.6,1.5,-0.4,1.25,0.92,-1.7,46`), June's cuff goes into the kettle body and no hand shows on the handle. The carry is `set-props.ts` kettle `gripFrame` (GRIPS.wrap, the bar across the palm) and perform.ts's kettle hold (~line 4499). Not looked at this window.
   - First render 14 at 0.8, 1.0 and 1.3 in that camera, and with `&toyhide=outer` to see where the hand is.
   - Then either the hand on top of the handle with the fingers over the bar (acting's pose), or the cuff shorter on that arm.
4. **Hands (row 6):** "the fingers fan in one plane" (critic r9). Give the presets' fingers different curls per joint (`joints`) and a fan that steps up and down, not only across. Twinned flat palms on the table are acting's TABLE_FINGERS and rests (a05bf3f3 added asymmetric rests).
5. Older items still open:
   - 14, June's hands through her cardigan since 747b476a (16.30 R 7.2 cm landscape, 9.80 L 6.8 portrait, 13.40 L 6.0, 24.00 L 2.5). These are arm paths (acting's 622687c2 likely), not the drape. The fallback on my side is a slimmer cardigan hip at |x| ~0.13 (`outerPiece` june, the leg cones `d.thighR + 0.03`). The 14 skin pass at 10c30c7c shows 1 → 0 landscape.
   - Felix's tee through his overshirt (0.3-0.8 cm seated).
   - June's top through her cardigan at 19 18.9 (portrait).
   - "NEXT, in order" and "Open (older)" further down.

## Run 2, first window (17:15-19:25 UTC)

**Run 2 commits:**
- **d088b69f, the cuffs (critic r8):**
  - June's sleeve used to be a round-capped tube 2 cm wider than her wrist, running past it to 1.08, its cap hollowed: a thick ring with a hand floating in it. Now it runs loose to `JUNE_CUFF.gather` (0.5 down the forearm), narrows, and ends in a rib band (`ringBand`: a round-lipped ring, exact SDF). The band closes on the hand's wrist ball (`HAND_WRIST.r` + `gap` 3.5 mm, wall `rib` 7.5 mm, `len` 2.6 cm, `ribs` 30) at the wrist joint (`end` 1.0). Ending there, a wrist break turns the hand clear of it.
  - Felix's sleeve tube kept its round cap 3.4 cm past the roll, as a dome round the forearm cut by the hollow at a glancing angle (ragged, "a hole in a balloon"). The cap is now cut away past the roll's middle (`FELIX_CUFF.cutR`, `roll.at`), and the roll's inner edge stands 0.5 mm outside the opening (`roll.thick` 0.009), so the roll's own round edge is the lip.
  - QA (skin + cloth, both aspects) against keeper's `c/747b476a`: June's hands × cardigan went 01 4 → 2 and 14 5 → 2; 16 has 0 skin and 1 cloth (Felix's tee, known). The "new skin-through" at 765e75a8 was mostly this: the wrist breaks (a823d346) swinging the heel into the old over-long cuff.
- **9898375e, the 14 bustle:**
  - June's cardigan hugged the underside of her seat, so the back hem curved 5 cm in under it: a round bustle from behind, its flat underside a hard grey crescent, and a stepped ledge where the rib met it.
  - `DRAPE` (sculpt.ts, June's outer): below `top` (2 cm above the hip joint) her back is the section at that height carried down, `k` 0.9 of the way, faded in over z `back` [0, -0.08].
  - From 2 cm in front of the middle, the hip stood out into her hanging hand (14 16.3). Faded across the sides by |x| instead, the hem cracked where the fade began.
  - Seated (01 38.6) the back now meets the seat cleanly; before, the tucked hem showed ragged there.
  - QA (skin + cloth, both aspects): 01, 14 and 16 the same as after d088b69f.

- **6a130761, the hand shape** (main's row-6 call: "equal-width sausages with blunt tips, fanned evenly, June's thumb out at 90°"):
  - `hands.ts` `FINGER_SLIM`: every finger's and the thumb's radius × 0.88, the fingers' segments × 1.1 (the pinky 1.08), so they're longer than wide as a real finger is. `HAND_TAPER` [1, 0.88, 0.76, 0.6] gives narrower tips.
  - Softer middle-knuckle bumps (`HAND_SHAPE.pipUp` 0.16, `pipR` 0.7): at 0.26/0.78 they beaded the fingers like sausage links. A shallower palm hollow (`hollow` 0.0004): it read as a dish.
  - `HANDS.open`: the index straightest and apart, the middle and ring together, the pinky curled most and fanned off, the thumb in (0.1; it was -0.25, out to the side). `flat` gets a fan and its thumb in. `rest` and `relaxed` have their thumbs further along the index's side (0.12, 0.18).
  - QA contact kinds (8 fps, `kq.sh`) on 01/14/16 match HEAD (self 3, penetration 1, penetration 2 + self 1); the grips re-solve round the cups.
  - Stills: the hand lab `--lab look-toy-hands --video easy-3d --at 0,1 --w 2400 --h 1800` (crop 1500x700 at 400,300), 16 at 24.0 and 46.42, 01 at 93.27.

- **2bbe4af3, the bun's squash and tip** (critic r8: "the bun flips rigidly with the head and doesn't bob through the laugh"):
  - `follow.ts` `LockSpec.squash`/`squashMax`: the knot squashes and stretches with its lag along the lock (`character.ts` poseLocks scales the knot bone; the loops ride it). The knot is now `gain` 1, `max` 0.32, `squash` 0.7, `squashMax` 0.1.
  - With acting's laugh pulses (ec751b4d), the bun flattens and rises a beat behind each 'ha'. On the walk it bobs behind the steps.
  - QA skin + cloth (01 and 19, both aspects): the same classes as before.
  - Strips, follow on over off: 19 50.92-51.92 `&toycam=-0.95,1.4,1.6,-0.87,1.2,0.0,30` (crop 560:480:680:120); 01 1.25-2.17 `&toycam=-2.05,1.6,-0.3,0.5,0.8,-0.45,50` (crop 360:300:740:60); 14 1.42-2.34 with the pack camera (crop 400:360:860:0). Render each frame with frames.ts at 12 fps times, with and without `&toyfollow=0`.

**Evidence (regenerate on any machine):**
- The cuffs: `npx tsx render/frames.ts --video book-16 --at 32.6,33.1,33.6 --w 1080 --h 1920 --q '&toysamples=4'` (June) and `--video book-01 --at 82.5,83.5 --w 1080 --h 1920` (Felix's cuffs), plus `--video book-16 --at 24.0` (land).
- The bustle: `--video book-14 --at 1.2 --q '&toysamples=4&toycam=-0.6,1.5,-0.4,1.25,0.92,-1.7,46'` (the pack's camera; crop 360x300 at 900,480), and the cast lab's back view `--lab look-toy --video easy-3d --at 3`.
- Seated from behind: `--video book-01 --at 38.6 --w 960 --h 960 --q '&toycam=-1.9,0.5,-0.05,-1.02,0.45,-0.05,30'`.
- The cardigan's back profile offline: `tools/toycast/` has no copy; the probe is ~20 lines (march z from behind down x 0.04 in `_fields.outerPiece('june').parts[0].f`).
- Skin/cloth QA: `npx tsx render/toy-qa.ts --video book-NN --kinds skin-through,cloth-through --crops 2 --out <dir>` per film; compare with `python3 tools/toyqa/qadiff.py <base> <new> <films>`.

## Done (run 1, 2026-10-17/18)

- **3fb74bb3, five-finger hands** (`hands.ts`): 16 bones, knuckles, pads, `FingerPose` per finger, `handCapsules` for the QA and the table. Stills `<M>/pixar-body/round1/`.
- **de5a0cc3, round 2:** tapered fingers (`HAND_TAPER`), knuckles (`HAND_SHAPE`), the thumb's opposition kept to the index side (`THUMB_OPP`). Stills `<M>/pixar-body/round2/`.
- **Round 3 (this commit), the grip** (critic r2-body: "no thumb, no finger hierarchy, a bunch of bananas"):
  - `HAND_WRAP`: Pixar's glass hold. Index and middle on the wall (pads pressed), the ring half-curled just off it, the pinky lifted, a stepped fan; the thumb aimed along the tangent to the wall on the wrist's side and closed until its pad touches, opposite the fingers. New `FingerPose` fields `fan`, `thumbRot`, `thumbJoints`; `mixFingers` blends them.
  - `character.ts`: `CUP_GRIP`, `cupAxis`, `ToyCharacter.cupHold(kind)` and `handScale`: each hand's own cup axis and wall (the cup sits under the knuckle pads, z 0.05); `gripWorld`/`gripLocal` use it.
  - `HANDS.pinch` + `GRIPS.pinch`: tip-to-tip, the other fingers lifted above the page (the letter no longer passes through the fist). `HANDS.wrap/fist/point`: the thumb on the fingers, not through them.
  - QA (contact kinds, 8 fps, against a clean HEAD worktree): finger-through 01 6→0, 14 3→0, 16 4→0; penetration unchanged (01's letter put-down 2.7→2.9 cm, see below). Before/after: `<M>/pixar-body/r3/` (`t4/ab.png` the glass and the mug, `lab4/sheet.png` the lab, `letter_ab.png`).
  - **Needs pixar-acting's 4 edits in perform.ts to show** (agreed, they apply them after this hash): handForGrip's cups → `c.cupHold(kind)`, the 'mug' rest → `c.cupHold('cupM')`, holdPose0 glass/mug (both returns) → `c.cupHold(prop === 'glass' ? 'cupS' : 'cupM')`, drop CUP_FINGERS. Until then the hold uses HANDS.wrap round the moved cup.

- **Round 3b (this commit), the wrist, Felix's forearm and cuffs, the mug** (director: "a bracelet ring at the wrist"; critic r2: "a paw on a stump", the jagged forearm in the cuff, the oversized cuff ring):
  - `HAND_WRIST`: the hand's wrist is a ball at its pivot; Felix's forearm (`FORE`, `profiled`) is one smooth profile ending in the same ball (round cones joined end to end left a dark crack at each join).
  - `FELIX_CUFF`: the cuff hugs the forearm (gap 1.5 mm), a flat-backed hollow (`cappedAt`: the old round-ended one reached the elbow, where the sleeve is the upper arm's too, and swung through the forearm), the sleeve the forearm's alone from 0.06-0.16 down it (`cuffRigid`).
  - The mug held high, the thumb up by the rim (`CUP_GRIP.cupM` x, rise; `FingerPose.wrap.rise`).
  - QA (contact + skin/cloth kinds, landscape, against a clean HEAD worktree): 01/14/16 identical counts. Stills: `<M>/pixar-body/r3/w4k2/both.png` (the forearm bare and in its cuff), `r3/wp5/both.png` (both cuffs, portrait), `r3/t5/b.png` (the mug), `r3/wrist_land.png` (before/after).

## Window 3 (2026-10-18 02:00-04:10 UTC, the last window of the run)

- **6aaa1f2b, the follow-through tuned** (keeper's hook ab4ee640 made it live). The old springs pinned at `max` on the walk's 3-5 m/s² and flipped side to side in a frame (loops 23°, knot 12.6°, hem 7.4° all walk); the sag was figured at the soft spring (loops 17° from a head tilt at rest). Now 2-2.6 Hz (the lag peaks 2-3 frames behind at 12 fps, one overshoot), `gain` for size, the hang at `FOLLOW.hangHz` 4. Peaks: knot 8-11°, loops 15-18°, hem 7-9° on the walk; Felix's quiff 10-14° on the 92.1 lean and 94.1 lift. Tools: `&toyfollowlog`, `tools/toycast/follow.mts`, `followangles.py`, `followsim.py` (offline ODE of any spring over the logged motion). Strips (on over off): `<M>/pixar-body/w3/s13/{sit,lift,lean}/both.png`, `<M>/pixar-body/w5/s12/{walk,sit}/both.png` (the pack's free cameras).
- **13562a80**, pixar-face's neck lines in character.ts (the neck skinned between the neck and head bones when its piece has weights, no shadow map on it).
- **7110883f, Felix's cuffs**: `FELIX_CUFF.end` 0.4 down the forearm (at 0.32 the upper sleeve's inner wall cut the cuff's top lip as the elbow bent: "the forearm out through a torn hole in the sleeve", 01 92.8-93.9); the opening is the bare forearm's own profile grown by `gap` (a round one was cut by the forearm's belly: the stepped band / dark void inside); `ELBOW.blend`. QA vs keeper's f1e486f6: 16 skin-through 3->1, cloth-through 5->3; 14 skin-through 1->0 landscape (portrait still 5.7 cm at 11.2-12.4, keeper). Before|after: `<M>/pixar-body/w3/cuff_ab_land.png`, `p01i.png`, `m16i.png`.
- **a823d346, hands**: `FingerPose.wrist` [flex, deviate] (the whole hand about the wrist's ball; mixFingers blends it; 0 in grips); `HANDS.relaxed`/`rest` cascade index->pinky, the pinky fanned off, rest's wrist toward the pinky; the glass's pinky lower and apart (`HAND_WRAP` fan/lift/tipK): `<M>/pixar-body/w4/gl.png`. A break on `relaxed` pushed June's hands 1.1-1.4 cm into each other over the laptop (16 20.5, 22.0-22.1; QA self), so relaxed has none: acting sets `wrist` per pose (sent them values). The rub stays flat: curled or fanned, its fingertips sink into Felix's brow because perform.ts RUB lays the palm on the face (sent acting the placement change and the preset to switch to).
- **Checked, not mine or gone at HEAD**: the 06 T-shirt neckline renders clean at 4K at HEAD (pixar-face's neck work); Felix's tee "ghost arcs" at 01 94.10 don't reproduce at HEAD (acting's posture change 59e880ca and the neck's shadow fix both landed since); June's "5" at 01 41.05 is the head's shadow on her cardigan's shoulder plus the cardigan's collar crease (changes with `&toyhide=hair`): look again on the next pack before calling it fixed.

## Parked

- `<M>/pixar-body/parked-knot-squash.patch` (applies to HEAD a823d346; follow.ts + character.ts): squash and stretch on June's knot from its lag along the lock (`LockSpec.squash`, `squashMax`; the loops ride it), so the bun bounces a beat behind each step and squashes on the sit's landing; from in front a walk's lag is along the lock or toward the lens, where a turn can't show it. Unverified: render the walk with the pack's camera (01 1.25-1.84, `&toycam=-2.05,1.6,-0.3,0.5,0.8,-0.45,50`, `<M>/pixar-body/strip12.sh`), QA, then commit.

- Resumed 2026-10-18 (extension): the knot squash, softened (squash 0.5, max 0.08, knot gain 0.75), reads as a bun that dips and recovers 2-3 frames behind the step-off (`<M>/pixar-body/w6/bun.png`, on over off, 01 1.25-1.83, the pack's walk camera). It's still parked: at HEAD 765e75a8 the QA showed new skin-through on 01 (4.4 cm) and 14 (2 at 3.8 cm), hair can't cause them, and I had no baseline to prove it. Next: QA HEAD without the patch, then with it, and commit if they match. Acting is leaving the rub as it is (their gap 5).

## NEXT, in order

1. Tee ghost arcs (01 94.10) and June's "5" (01 41.05 shoulder): confirm on the next pack; if back, test `&toyhide=outer` (the tee's AO baked under the overshirt's collar edge, exposed as he bows: the top's `occ`) and the neck's shadow.
2. The ragged T-shirt neckline (06-window-two, the 19 collar): clean at HEAD in 06; check 19 at 60.2. If ragged, a crew-neck rib round the tee's opening (topPiece neck cut) hides the neck's intersection.
3. Felix's tee through his overshirt, 0.6-0.8 cm in seated shots (16 9.0-10.9, 13.0, 55.2; 14 13.1-14.0; 02, 10, 12, 19): the tee's weights vs the overshirt's (UNDER.lift) or a smaller tee.
4. June's top through her cardigan at 19 18.9 (portrait, 6.4 cm).
5. Felix's arm through his overshirt at 14 11.2-12.4 portrait (5.7 cm after 7110883f).
6. The overshirt's follow-through (CLOTH.felix: the open fronts and hem; clothWeights on 'outer' and 'top' together) and the parked knot squash.
7. A true pinch on the letter (thumb and index pads on opposite faces of the paper corner; `GRIPS.pinch` at the meeting).
8. The rub hand's placement with acting (preset ready in their message), and `wrist` on acting's own rests.

## Open (older)

- 14 at 40.10 s portrait, the 6.4 cm skin-through on June's left hand: the landscape skin pass no longer shows it; check the portrait.
- Breathing; the neck (pixar-face's); a wrist cock helper for acting (FingerPose.wrist above covers it).

## How to check

- The hand lab: `npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 14,15,18,19,21,22 --out <dir>` (cups from the fingers' side, the thumb's side, above); 0-13 the presets; 17 flat on the table. `<M>/pixar-body/lab.sh <dir> <times>` tiles them.
- Offline numbers: `tsx` probes beside hands.ts in a worktree (never committed): per-bone depth into a cup, thumb/finger overlaps per preset.
- Scenes from my worktree: `--base http://127.0.0.1:5207` (wt), a clean HEAD worktree on 5208 (`<M>/pixar-body/wtbase`) for baselines.
- Contact-kind QA (fast; the scratch script `kq.sh` won't exist on another machine): per film `npx tsx render/toy-qa.ts --base http://127.0.0.1:<port> --video book-NN --kinds penetration,finger-through,held-inside,held-float,self,drop-jump,pick --crops 0 --jump 0 --skin 0 --out <dir>/book-NN`, once on a clean HEAD worktree and once on yours, then `python3 tools/toyqa/qadiff.py <base> <new> book-01 book-14 book-16`. Skin and cloth: `--kinds skin-through,cloth-through --crops 2` (both aspects, ~5 min a film; `--from/--to` don't narrow the skin pass). Full: `tools/toyqa/finalqa5.sh` with `WT=<worktree> PORT=<port> NOCHECKOUT=1`.
