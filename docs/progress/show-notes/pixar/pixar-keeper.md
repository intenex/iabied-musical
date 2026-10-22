# pixar-keeper: the QA, the camera and the light through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-keeper. Rubric row 10 (polish) and keeping the show releasable while pixar-face, pixar-body and pixar-acting change the cast. Mine: `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`, `src/cinema/look/toy/look.ts`, `look-approved.ts`, `set*.ts`, `tools/toyqa/*`, `tools/toycam/*`, `tools/toycast/*`.

## RESUME HERE (run 8, window 3, pixar-keeper-r9b: 18 51.43's shirt in the window's backlight; wrapped 15:10 UTC, nothing landed)

`<S9b>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/keeper-r9b`
(frames: `r11/seq/ltile.jpg`; contact sheets of 06, 06~learn-values, 18 and 18~enforce: `scan/`). The director called the
wrap before the first probe. Nothing is on main but these notes. The tree and the :5228 server are removed.

**Diagnosis (full-r11, 1280x720 and 720x1280; the same in both aspects):**
- **What it looks like:** at 18 51.40-51.56 Felix stands side-on to the window, and its light falls on the front of his
  olive tee, which reads mustard. By 51.64 he has turned to the lens with his back to the window. From then to the
  shot's end (~55.5) the tee is a muddy dark brown under a face that stays bright. The change happens over his quick turn,
  in about 0.1 s.
- **Which light:** the window is set.ts's area light (`window`, LTC), and an area light lights only surfaces that face it,
  so the front of the tee gets none of it. The face holds its tone because the exposure key and CLOSE_LIGHT's key
  (look.ts ~2530-2580, `c.setKey`) go to the skin only, by design ("clothes keep the room's light"). The tee gets only
  FILL_FLOOR's table bounce (0.4 at the window) and the env. In the grey hour (SKIN_DAY: the window up about fourfold),
  the gap between the bright window and the dark front is the show's largest.
- **Which material:** the clothes, mostly the tee (olive jersey). The navy overshirt darkens too but still reads navy.
  It isn't the hair: HAIR_WIN already handles that.
- **Where else:** only here. In 18, Felix's other window shots (2-7, 13, 40-43) and 18~enforce 9-10 are side-on to the
  glass, so the window lights the tee and it reads well. In 06 and 06~learn-values at night (Felix facing the lens at the
  window, 06 16 and 34-36), the dark tee reads as a natural night. No other film has a figure at the window (winscan).

**The proposed fix: CLOTH_WIN.** WIP on the branch `next-keeper-r9b` (dcd73748, tsc clean, opt-in: share 0 by default,
so nothing changes). Not judged yet: no frames were rendered.
- In the grey hour only, a figure's clothes take `share` of the warm key its skin gets from the camera side.
- The key's direction is closeKeyV or eDir.
- The share is full within 0.25 m of the window's rectangle (the chest's distance) and none from 1 m out.
- The clothes are every material but the skin, the hair, the face and the teeth (character.ts `setClothKey`).
- The scale is gh × the window's nearness. 06's night has gh 0, so it is excluded by construction, and so is every
  frame away from the window.
- `&toyclothwin=<share>[,<near>,<far>]` tries values; `off` is the off switch.
- If it reads well, make the default share 0.3-0.4. Then only 18 51.4-55.5 should change.

**Next steps, in order:**
1. `git worktree add --detach out/wt-keeper-r9b origin/next-keeper-r9b`, then rebase it on origin/main.
2. Start the dev server: `npx vite --port 5228 --strictPort --host 127.0.0.1`.
3. Render stills of 18 at 51.5, 51.8, 53.0 and 55.0, both aspects, with `--q '&toyclothwin=0.35'` against no flag
   (render/frames.ts, `--w 1280 --h 720` and `--w 720 --h 1280`).
4. Judge at full size: is the tee olive in a soft light, the face unchanged, nothing veiled?
5. Check the key's wrap on the overshirt's inner side. If it glows, multiply the key by vAO for non-skin materials in
   materials.ts. That is a no-op elsewhere, since cloth's key is 0 on every other frame.
6. If clean, run the whole-show stills in both aspects (only 18 51.4-55.5 may differ) and the QA of 18, 18~enforce, 06
   and 06~learn-values against main.
7. Make the clip pair `out/review/9-shirtback-book-18-50.0-53.0-{before,after}.mp4`.
8. Set the default share, keep `off`, and land. look-approved.ts is not touched.

**If the user prefers it:** this is a light change on one shot, so they could also pick "leave it" (the darkening is
physically what a back-to-the-window front does). The proposal and the frames are enough for them to choose.

## RESUME HERE (run 8, window 3, pixar-keeper-r9, 14:10-18:45 UTC 2026-10-22, with review-r12-b's optional items from 17:30; wrapped)

**Reopened (17:30 UTC): review-r12-b's optional 9:16 items (the director: fix only what's clearly better and calm),
stills in `<R12b>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-b/i3/`:**
(a) 08~air-gap 3.4-10.9 9:16, June's 7 s line as a small figure under the lampshade (08ag-pp.jpg): a tighter 9:16 pin;
(b) 05 44.5-46.4 9:16, June speaks from behind in the wide (05-43-pp.jpg): likely leave (the wide is Felix's);
(c) 06 7.20-15.53, the homework insert holds 8.3 s over June's whole line (both aspects): only by moving an existing cut
(no extra cut beyond live); (d) 05~retrain 9:16 June's close, the laptop glow washes the bottom third (05r-glow-pp.jpg):
a tighter 9:16 close instead of a light change. Trees: out/wt-k2 rebuilt at main on :5197, out/wt-kdev dev :5198
(probe.sh swaps one pin line; run it with BLK=0, the plans table: without it the regex finds nothing after the wides
table and the frames are of the unchanged pin). (a) and (d) chosen (`<S>/p/ag-full7.jpg` a1; `<S>/p/rt-sheet.jpg` z 0.8: no glowing table, the laptop as the
foreground, her raised finger in frame; z 0.7 cuts the lid). (b) left: the 05 wide is Felix's master and the 9:16 can't show
June's face without losing his; a 2 s line in lost profile reads as film grammar. (c) left: putting June on screen for "Is
ninety-one prime?" needs one cut more than live (insert -> June -> Felix's "...Yes."), and the script/edit is not the
keeper's; review-r12 read the 8.3 s insert as the scene's explanatory beat, fine; `&toylookcut=0` would give live's 7.5 s.
**LANDED 3ce52896 (18:40 UTC, on origin/main):** (a) and (d). QA both aspects vs main: 9:16 occluder 1 -> 0
(08~air-gap) and 2 -> 0 (05~retrain), every other kind the same, 16:9 untouched. Clips (sentences in mk9.py's DESC):
out/review/9-port-08~air-gap-3.0-11.2-r9-{before,after}.mp4, 9-port-05~retrain-3.3-10.5-r9-{before,after}.mp4.
**Hand pins for the next re-pin (add to the list):** book-08~air-gap port ots JUNE i 1 (t0 3.37), APPROVED_PLANS: ots
{D 1.5, th 0.38, hk 0.35, fov 26}; book-05~retrain port ots JUNE i 1 (t0 3.57) and i 3 (t0 11.98): adj z 0.8 (ang 0.52
and every key, k 1, dy 0, lead 1, asSingle kept). Servers stopped and dists removed again at 18:45.

**Agreed with face-r10b (18:55 UTC):** it may land FACE_STROBE in look.ts strobePoints: 5 head-space points per face
(the lids' edge middles and the tongue tip, from face.ts strobePoints) after the jaw's two, `&toyoff=facestrobe` off,
for 01 44.07's lid band (a blink drawn as 3-4 stacked edges). My conditions: always 5 points per figure (NaN when
hidden), fresh vectors, toyoff parsed in look.ts with a byte-identical off check, the sub-frame cost (`&toystrobelog` sum
of n on 01, 16 and 19, both aspects) in its commit, and the QA's strobe/snap and continuity kinds. No camera or pin
change.

**State at the wrap (17:20 UTC):** the whole list is done. Landed and confirmed on origin/main (`git merge-base
--is-ancestor`): 97839ce1 (14~warning's single, both aspects), 033e9f20 (PORT_SHOT's reaction cuts per aspect; 4fb73863
before it is an empty commit with the same message), 04932124 (the tools' aspect flag), 781c512e (review-r12.md's three
rows that 04932124 dropped, restored). Not landed: CLOTH_WIN (below). Nothing uncommitted; no WIP branch (next-keeper-r9
was never needed: every step landed). Servers :5196-:5198 stopped; out/wt-k2, out/wt-kdev and out/wt-props parked at
main with their build outputs removed.
- **CLOTH_WIN (keeper-r9b's dcd73748 on next-keeper-r9b), judged, NOT landed:** stills of 18 at 51.5/51.8/53.0/55.0
  (16:9) and 51.8/53.0 (9:16), off against `&toyclothwin=0.35` (`<S>/cw/`; for the user: out/review/
  9-shirtback-book-18-51.5-55.0-off-top-vs-clothwin0.35-bottom.jpg and 9-shirtback-book-18-port-53.0-off-left-vs-
  clothwin0.35-right.jpg). Side-on to the glass (51.5) nothing changes; facing the lens (53-55) the tee goes from a dark
  ochre-brown to a brighter ochre, the overshirt a touch lighter, the face unchanged, nothing veiled (mean frame change
  1.5-2 of 255). Scoped (one shot) but a modest gain, not clearly better, and it changes the approved look and adds to
  character.ts (body's): left opt-in on its branch for the user's word. review-r12-b also read the tee as no longer dark
  by 51.67 in full-r12.
- **For the director:** pixar.md's RESUME HERE step 4 still lists 14~warning's pins as "land ang -0.78 / k 0.6, port ang
  -0.7"; they are now land ang -0.86 k 0.55 z 0.8 lead 0 dy 0.25 and port ang -0.8 k 1 z 1 lead 1 dy 0.25. mk9.py's DESC
  has the two new clip pairs (`*-r9`).
- **Tool fix:** `<S>/tools/pushstage.sh` now pins origin/main's sha once (it raced another agent's fetch and dropped their
  rows) and refuses `@` (it took the file from out/wt-kdev, not the edited tree: the empty 4fb73863). Copy it from here.

`<S>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/keeper-r9`
(the window-2 tools copied there: w14.sh, probe.sh, qa.sh, landclip.sh, portclip.sh, tools/{allshots,camlog,poselog2}.mts,
tools/pushstage.sh). Ports: 5196-5199 only (5188 is the Observatory's; 5184/5185 and out/wtrev are full-r12's: never touch).
Trees: out/wt-k2 = origin/main built (`vite preview` :5197), out/wt-kdev = vite dev :5198 (probes), out/wt-props =
candidates (:5196). WIP branch: `next-keeper-r9`.

**The list (the director's, in order):**
1. **14~warning 11.85 / 13.07 (16:9), Felix's single:** face's eyeline (pixar-face.md, "Eyes (12:10 UTC") says June is
   58 deg off the lens from Felix, his head round to her, his eyes 5-7 deg in their sockets, so his look reads away. Fix
   with the camera (the single's lens nearer his eye-line to June) or the singles' cheat, keeping a5c980bc's shoulder
   (~17% of frame) and f0a5cbac. Both aspects; allshots diff over 36 films (only 14~warning moves); QA counts the same;
   clips out/review/9-eyeline-book-14~warning-*; land if clean; add the new hand pin to the re-pin list.
2. The 9:16 settle after cuts (06 1.70, 08 1.70, 10 33.23): look again at full size; hold the frame from the cut only if
   a camera settle clearly reads as drift and the fix is clean.
3. relwide/widescope/regtimes read the 9:16 list too (an aspect flag), so the release re-pin and finaldiff cover the
   phone cuts.

**Found (14:35 UTC):** face's "58 deg" was measured at 12:10 UTC, BEFORE f0a5cbac/a5c980bc landed (13:05/13:24 UTC). At
origin/main (ee6dbd88) eyeline gives tgt-lens 30 deg in 16:9 and 27 in 9:16 (`<S>/eyl-head-*.txt`). From Felix the lens
is 25 deg off June horizontally and 17 deg below her eyes (camera y 1.14 at his seated eye level, June's head 1.43):
`<S>/cam-head-land.jsonl`. Per eye the pair diverges (one eye ~at the lens, the other past June: EYE_AIM's splay), which
is face's; the camera can only shrink the angle. Frames: `<S>/f/head-land/`, eyes `<S>/f/head-eyes.jpg`.
**Tries (15:30 UTC, 16:9, `<S>/p/eyl-<tag>.txt`, sheets `<S>/p/w14-{d012,e123,f123}.jpg`; ang k z lead dy -> tgt-lens):**
d0 -0.78 0.6 0.8 0 0 (main) 30; d1 dy 0.2 27; d2 -0.9 0.6 0.8 0 0.2 21 (her shoulder ~35%: too much); e1 -0.78 dy 0.45 a
high clean single, no June, head cut at 13.07 (no); e2 -0.86 dy 0.45; e3 -0.86 dy 0.3 (her head blur top-left, ~25%);
f1 -0.86 0.5 0.8 0 0.3: 23 deg, shoulder a corner sliver (~8%, gone by 13.07); f2 -0.82 0.6 0.8 0 0.2: 25, ~22%;
f3 -0.9 0.5 0.85 0 0.25: 21, ~25%. toTgt stays 20 in every try: the eyes' splay (face's), not the camera.
g1 -0.86 0.55 0.8 0 0.25: 23 deg, her shoulder ~15-20% and her head's blur top-left (sheet `<S>/p/w14-g12.jpg`): CHOSEN.
9:16 (`<S>/p/w14-port.jpg`; main -0.7 1 1 1 0: 27 deg, the laptop big in front): p1 dy 0.25 26; **p2 -0.8 1 1 1 0.25: 22
deg, June's sleeve at the left edge, the laptop lower: CHOSEN**; p3 -0.8 0.8 1 1 0.25: 24.
**LANDED 97839ce1 (16:45 UTC, on origin/main):** 16:9 23 deg, 9:16 22 deg (from 30/27). QA both aspects vs main
(`<S>/qa-w14-diff.txt`): 16:9 other-in-single 1 -> 0, 9:16 laptop occluder 17% -> 9%, the rest identical; allshots: every
film's shot lists unchanged. Frames `<S>/f/new-sheet.jpg`. Clips (rendering at the landing): out/review/
9-eyeline-book-14~warning-11.3-13.5-r9-{before,after}.mp4 (16:9) and 9-port-14~warning-11.3-13.5-r9-{before,after}.mp4.
**Hand pins for the next re-pin (replace window 2's 14~warning pair):** book-14~warning land single FELIX i 2 (t0
11.54), APPROVED_PLANS: adj ang -0.86 (and every key), k 0.55, z 0.8, lead 0, dy 0.25; book-14~warning port single
FELIX i 2 (t0 11.54): adj ang -0.8 (and every key), k 1, z 1, lead 1, dy 0.25.

**Item 2, the 9:16 settles (checked 16:30 UTC, camlog at 9:16, `<S>/tools/camlog.mts`):** no camera settle in any of
the three. The camera's pos/yaw/pitch are constant to 0.04 deg from the cut's first frame; the subject moves: 06 1.70
Felix's head enters from past the right edge (screen u 1.06 -> 0.67 -> 0.43 over 0.2 s), 08 1.70 Felix slides to the
centre (0.19 -> 0.02), 10 33.23 is the cut itself (still from 33.27). review-r12-b read them at full size the same way
(a brief jolt on the cut, as in r11). Nothing to hold; left. The only lever is the edit's (cut those closes a few frames
later, after the turn: director.ts, acting's) or acting (start the turn earlier).

**Now (16:55 UTC): item (d), keeper-r9b's CLOTH_WIN (dcd73748, branch next-keeper-r9b; touches character.ts, body's,
with setClothKey).** Applied to out/wt-kdev (dev :5198) on origin/main; stills of 18 at 51.5, 51.8, 53.0, 55.0 both
aspects, `--q '&toyclothwin=0.35'` vs none, into `<S>/cw/`. Next if cut off: `cd out/wt-kdev && git checkout -q -- . &&
git checkout -q --detach origin/main && git show dcd73748 | git apply`, then the frames (render/frames.ts --base
http://127.0.0.1:5198). Land only if tightly scoped and clearly better; the default share stays 0 unless it is.

**Added by the director (15:20 UTC), after the list:** (a) and (b) LANDED (033e9f20, 04932124). (c) noted: LOOK_CUT
moves 06's insert to 7.20 in BOTH aspects (live 16:9 cut at 8.01: the 16:9 close i 1 is 0.8 s shorter, the insert 0.8 s
longer; `&toylookcut=0` is the old cut); the hair window's switch is `&toyhairwin=off` (materials.ts says so, and no doc
names `&toyoff=hairwin`; materials.ts is face's, so it isn't wired to toyoff). The list as given: (a) review-r12.md "Code review: acting and keeper run 8": PORT_SHOT
keeps only the 9:16 list's reaction cuts (director.ts 246-250) and acting.ts 1444/1471's listener nods, brow flashes and
blinks read that list in 16:9 too: make `reactions` follow the aspect (a getter over reactPort/reactLand) or note why not;
(b) the tools' aspect flag also for toycast/scene.mts and ahpcheck.mts (regsweep's 9:16 pass misses 9:16-only cuts);
(c) notes: LOOK_CUT moves 06's insert to 7.20 in BOTH aspects (live 16:9 cuts at 8.01); `&toyoff=hairwin` does nothing,
the switch is `&toyhairwin=off`: fix the docs or make both work; (d) then keeper-r9b's CLOTH_WIN (dcd73748 on
next-keeper-r9b): land only if tightly scoped and clearly better (the approved look must not change without the user).

## RESUME HERE (run 8, window 2, 10:30-13:30 UTC 2026-10-22: review-r11-port's 9:16 items and the director's adds; wrapped)

**State at the wrap (13:30 UTC):** every item is landed on main and confirmed with `git merge-base --is-ancestor`:
db162fd2 (note), 3fd63be6 (18/18~enforce 9:16 establish), 70bd09d5 + 594e87da (PORT_SHOT; the scripts' exec bits),
f0a5cbac + a5c980bc (14~warning's single toward June's eye-line, then less shoulder), ecd4ee45 (05~retrain and
06~learn-values 9:16 wides), 8cf13715 (06 LOOK_CUT). Nothing uncommitted; the WIP branch next-keeper-r8 is deleted (all
of it landed). Servers :5196-:5199 stopped; out/wt-k2, out/wt-kdev and out/wt-props parked at main, their build outputs
removed. Clip pairs are in out/review with their sentences in mk9.py's DESC.
- **Tools (scratch `<M>/keeper-r8w2/`):** `tools/camlog.mts` + `camtab.py` (the camera per t from `__toyQA.camAt`, every
  actor's head, facing, look point and look name, and the subject's screen position), `tools/poselog2.mts` (per aspect),
  `tools/allshots.mts` (every film's shot list in both aspects in one process: diff two trees in seconds), `probe.sh`
  (swap one pin line in out/wt-kdev and grab frames), `w14.sh` (a single's swing + eyeline.mts), `qa.sh` (build
  out/wt-props, finalqa5 against out/wt-k2's main, qadiff; it waits on the two QA jobs only), `landclip.sh` (1280x720)
  and `portclip.sh` (540x960). The pushstage.sh in `<M>/keeper-r8/tools/` now keeps each file's git mode.
- **Open, none blocking:** 18 51.43's tee in the window's backlight (the close key lights the face only; a show-wide light
  change); the 9:16 settles at 06 1.70, 08 1.70 and 10 33.23 are the subject finishing a move into a still frame (an edit
  or acting change if ever wanted); acting could keep the eye-line cheat from pushing a seated look past LOOK_BACK's band
  (the cause of 18~enforce's stare, fixed here by the camera's side).
- **At the next re-pin:** the hand pins below; readback.sh now writes shots-port.txt for films with `@shot port` cuts (10,
  11, 13) and genapproved.py matches their 9:16 plans against it.

**The list (the director's, in order):** (1) 18~enforce 0-3.13, the 9:16 opening wide: June stares into the lens through
Felix's question; (2) 06 7.0-8.13, the back of Felix's head fills the 9:16 close; (3) the 9:16 frames settling after a
cut (06 1.70, 08 1.70, 10 33.23); (4) if cheap: 05~retrain 0-3.60, 06~learn-values' tall wide, 18 51.43's shirt.
Findings: `<M>/review-r11-port/findings.md`. Scratch: `<M>/keeper-r8w2/` (probe.sh swaps one pin in out/wt-kdev,
`tools/poselog2.mts` logs head, look point and look target per aspect). Trees: out/wt-k2 = origin/main built, `vite
preview` :5197; out/wt-kdev = vite dev :5198 (probes); out/wt-props = candidates, :5196. WIP: branch `next-keeper-r8`.

**Landed:**
- **18~enforce 0-3.13 and 18 0-1.70, the 9:16 opening wide** (the commit "18 and 18~enforce: the 9:16 opening wide sees
  Felix's face..."). June's look target is Felix all through, but the 9:16 establish (pinned at [-1.64,1.55,2.22], the
  same in both films since 10-12, so also in the live release and full-r10) stood on her far side from him. The eye-line
  cheat (look point lerped 0.35 to the lens) took her look round behind her (+159 deg off her seat's facing; Felix is at
  +123) into LOOK_BACK's band, which hands the look to the camera's shoulder: a straight lens stare. Now the establish
  stands on 16:9's side, further back (pos [1.3,1.5,1.7], target [-1.0,1.25,-1.1], fov 52): Felix speaks facing us,
  June looks up at him. QA both aspects: counts identical but 18~enforce skin-through 2 -> 0; the 9:16 cut-jumps of her
  head swinging back from the lens (25 and 23 cm) are gone. Clips `9-port-18~enforce-0-3.13-*`, `9-port-18-0-1.70-*`.
  **For acting (not a camera fault in general):** any wide whose lens stands on the far side of a seated looker from her
  target can do this; the cheat's lerp shouldn't push a look past LOOK_BACK's band.
- **10 72.59, 11 24.32, 13 66.13 and 67.83: the restored reaction cuts play in 9:16 only** (the commit "The restored
  reaction cuts play in 9:16 only..."). In 16:9 each was a second, nearly identical two-shot, a one-frame jump of 24-50 px
  (review-r11); full-r10 (f196119c) had no cut at any of them (camAt). PORT_SHOT (director.ts): `@shot port <spec>` is an
  override in the 9:16 list only; the director builds a list per aspect, and `director.portrait` (set by scene-section.ts
  from the cinema) picks it. 16:9's lists of 10, 11 and 13 equal f196119c's, and its camera there matches f196119c's within
  2 mm. **Tools:** shots.mts takes `ASP=port`; finaldiff.sh and planlog.mts use each aspect's list; readback.sh writes
  `shots-port.txt` where the lists differ and genapproved.py uses it for 9:16 plans (relwide.mts, widescope.mts and
  regtimes.mts still read the 16:9 list). Clip `9-jumpcut-book-13-65.5-68.5-*` (16:9).

- **14~warning 11.54-13.24, Felix's single swings toward June's eye-line** (the commit "14~warning: Felix's single
  ... swings toward June's eye-line"). June was 58 deg off the lens from him in 16:9 (38 in 9:16), so his eyes read as a
  sideways glance. Swing (i 2) 16:9 -0.15 -> -0.75 (an over-the-shoulder, June's back soft at the left), 9:16 -0.44 ->
  -0.7; eyeline.mts: 29 and 27 deg. QA: 16:9 other-in-single 0 -> 1 (her shoulder, meant), 9:16 laptop occluder 8 -> 17%.
  Clips `9-eyeline-book-14~warning-11.3-13.5-*`, `9-port-14~warning-11.3-13.5-*`.
  Then the director's polish (the commit "14~warning: the over-the-shoulder ... takes less of June's shoulder"): 16:9
  k 0.8 -> 0.6 and ang -0.78, her shoulder ~30% -> ~17% of the frame at 30 deg; other-in-single 14% -> 6%.

- **05~retrain 0-3.60 and 06~learn-values 0-4.80 / 13.15-16.55: the 9:16 wides frame the speaker** (the commit
  "05~retrain and 06~learn-values: the 9:16 wides frame the speaker..."). 05~retrain's establish from the back left
  (pos [-1.4,1.55,2.4] -> [-0.04,1.3,-0.27] fov 52): Felix centred at the stove. 06~learn-values' establish and 13.15 wide
  ([-0.15,1.45,3] -> [-0.75,1.25,-1.0] fov 48): the pair at the window centred, twice the size. QA: counts identical.

- **06 7.20: the homework insert cuts on the look** (the commit "06: the homework insert cuts on the look..."). LOOK_CUT
  (director.ts): an `@shot insert <prop>` cuts 0.05 s past a `@do <who> look <prop>` in the gap before its line, never
  before the last line ends; `&toylookcut=0` is the old cut. The director chose it, both aspects. Shot lists of all films,
  both aspects: only 06 changes. QA: counts identical. Clips `9-lookcut-book-06-5.5-9.5-*` (16:9), `9-port-06-5.5-9.5-*`.

**Hand pins for the next freeze's re-pin (this window; each must read back as pinned, look-approved.ts):**
- book-18 port establish i 0 (t0 0), APPROVED_WIDES: pos [1.3, 1.5, 1.7], target [-1.0, 1.25, -1.1], fov 52;
- book-18~enforce port establish i 0 (t0 0), APPROVED_WIDES: the same;
- (SUPERSEDED by window 3's 97839ce1: ang -0.86 k 0.55 dy 0.25 / port ang -0.8 dy 0.25) book-14~warning land single FELIX i 2 (t0 11.54), APPROVED_PLANS: adj ang -0.78 (and every key), k 0.6, z 0.8, lead 0,
  dy 0 (it replaces run 7's -0.15 pin of this shot);
- book-14~warning port single FELIX i 2 (t0 11.54), APPROVED_PLANS: adj ang -0.7 (and every key), k 1, z 1, lead 1;
- book-05~retrain port establish i 0 (t0 0), APPROVED_WIDES: pos [-1.4, 1.55, 2.4], target [-0.04, 1.3, -0.27], fov 52;
- book-06~learn-values port establish i 0 (t0 0) and port wide i 4 (t0 13.15), APPROVED_WIDES: pos [-0.15, 1.45, 3],
  target [-0.75, 1.25, -1.0], fov 48.
Code, not pins (they survive genapproved): PORT_SHOT's `@shot port` lines in 10, 11 and 13 (the 9:16 pins 10 i 17, 11 i 4
and 13 i 13 index the 9:16 list, readback.sh's shots-port.txt), and LOOK_CUT (06's insert at 7.20; 06 has no insert pin).
Plus run 7's list below.

Diagnosed and left (the director agreed): the settle items (in all three
the camera holds still from the first frame; the subject is finishing a walk or turn, 06 1.70 Felix arriving at the window,
08 1.70 a step, 10 33.23 a lean; a 9:16 frame is narrower, so the same move is a bigger share of it) and 18 51.43's tee
(the window's backlight as he turns; the close key lights the face only, a show-wide light change).

## RESUME HERE (run 7, 2026-10-22 ~01:00-06:45 UTC, with the reset at 04:35: 9:16 WIDE BLOCKERS from the spot check at a6946902, and the hair window light; wrapped)

**State at the wrap (06:45 UTC):** every item on the coordinator's list is landed on main, and each is confirmed with
`git merge-base --is-ancestor`. Nothing is uncommitted. My servers :5196-:5199 are stopped, and out/wt-k2, out/wt-kdev
and out/wt-props are parked at main. Scratch: `<M>/keeper-r8/`.
- Tools: `tools/speakscan.mts` (the speaker-in-frame scan below), `rimscan.mts`, `winscan.mts`, `windist.mts`,
  `pushstage.sh` (it now confirms the push landed on origin/main), `portclip.sh` (540x960 clip pairs with audio),
  `mknotes2.py` (writes this section in place).
- **pushstage: pass explicit file paths, never `path=@`.** `@` takes the file from out/wt-kdev. bce1b4b5 pushed
  unQA'd pins that way, and 0b999a42 reverted them.

**The rule followed:** a 9:16 wide keeps the speaker and the scripted actor in frame, and Ada's entrance outranks a
centred set. First checked against the live release (run 5, out/wt-rel :5189; `port/live/live.jpg`):
- 19's final wide and 13's establish were the same in live (pre-existing).
- 10 41.8 was mine: 52c65ef4's hold kept the door, and June walked out.
- 13 63.9, 10 72.4 and 11 23.8 are reaction cuts that live had and main's shot list merged away. A 9:16 "two" frames its
  subject, so the other's line played off-screen. The camera rules weren't the cause (`&toywidenold` and
  `&toyfollowold` change nothing).

**Landed (each QA'd with finalqa5/qadiff in both aspects against main; clip pairs in `out/review/`):**
- **10 41.82-47.54, aa15b718.** The held 9:16 wide is re-aimed at June's side, her chair to the wall switch (target
  [-1.25, 1.25, -0.05], fov 58 -> 66). New now that she's in frame: a head-whip and a 3 px strobe as she turns, and a hand
  skin-through not visible at 1080x1920. The left shelf is a dark 14% foreground. **The trade-off:** Felix's 0.75 s line at
  46.06 is now off-screen at the door.
- **13 63.89-69.50, 0174b8c3.** `@shot two FELIX` and `@shot two JUNE` restore live's cuts. The new 9:16 two FELIX is
  pinned (i 13).
- **19 59.84-63.03, 4056335e.** The final 9:16 wide comes from the front right, higher (pos [1.0, 1.7, 2.6], target
  [-0.19, 1.05, -0.15], fov 66): Ada in the doorway, June, and Felix speaking, all clear. A probe from the corner lined Ada
  up behind June.
- **13 0-6.89, 49e227f8.** The 9:16 establish stands back against the front wall at fov 74, aimed between them, and it's
  held (HOLD_WIDES 'book-13'). Felix's face stays in while he speaks, and June walks to the switch. A try from the front
  right showed only the back of his head.
- **06 1.70, 65c16fb6.** The 9:16 close's swing goes -0.56 -> -0.45, and June's blurred hair is out.
- **10 14.86, d208f355.** The 9:16 two OKAFOR swings 0.81 -> 0.95, a clean OTS instead of a sliver of Felix's hair.
- **01 29.07, 6c686ba0.** The 9:16 wide aims right and lower: Felix is whole, with less ceiling.
- **18 23.37-25.07, 3dbf5a8a then 59621445.** The 9:16 wide comes from the room's middle (pos [0.5, 1.5, 1.6], target
  [-1.2, 1.25, -1.0], fov 56). Felix speaks with his face to the lens, and June is in the foreground. Before, he had his
  back to us and her face was cut.
- **10 72.59 and 11 24.32, 5a941a33.** `@shot two JUNE` restores live's cuts for "So listen." and "Our?", and the new
  9:16 shots are pinned.
- **The hair window light, 1c114759** (after 707991e4, 9d84bf39 and 7ef8cba0): HAIR_WIN is on by default at cap 0.4,
  warm 0.5. It caps the window's area light on hair near the glass only, and `&toyhairwin=off` plays the old look.
  - Only 06, 06~learn-values, 18 and 18~enforce have heads within 1 m of the glass (`winscan`).
  - 06's night window is under the cap: 0 px change, and its cool rim stays.
  - In 18 and 18~enforce, Felix's hair reads dark brown instead of silver.
  - QA of 18, 18~enforce, 06 and 09: identical. Off, it renders byte-identical to the old main.

**Review-page sentences** (clip pairs `out/review/9-port-<film>-<t0>-<t1>-{before,after}.mp4`, 540x960 with audio):
- 19 59.84-63.03: In 9:16 the film's last shot now shows Ada arriving in the doorway, June at the table and Felix
  speaking, where before it held June alone and cut Felix to a sleeve.
- 13 0-6.89: In 9:16 the opening now keeps Felix's face while he speaks the first line, with June crossing to switch off
  the lamp, where before it followed her and lost him.
- 10 41.82-47.54: In 9:16 June now stays in frame while she speaks and gets up to switch off the light.
- 13 63.89-69.50: In 9:16 Felix's "One try." now plays on him, with the live release's cut restored, where before it
  played on June.
- 06 1.70-4.00: In 9:16 Felix's close at the window no longer has June's blurred hair over the left of the frame.
- 10 14.86-16.50: In 9:16 Okafor's shot at the door is a clean over-the-shoulder, not a sliver of Felix's hair at the
  edge.
- 18 23.37-25.07: In 9:16 Felix now speaks to the lens at the window, with June in the foreground, where before he had
  his back to us and her face was cut at the edge.
- 01 29.07-31.00: In 9:16 Felix is whole at the table while he speaks, with less empty ceiling above.
- 10 70.89-74.17 and 11 22.62-26.02: In 9:16 June's short lines ("So listen.", "Our?") now cut to her, as in the released
  films, instead of playing over Felix.
- Hair (`9-hair-18-12.75-14.45-{before,after}.mp4`, 1280x720): At the dawn window in 18, Felix's dark hair no longer
  reads silver-grey; it stays brown with a soft rim.

**Hand pins for the next freeze's re-pin** (each must read back as pinned):
- 13 port two FELIX i 13 at 66.13;
- 10 port wide i 12 at 42.62;
- 19 port wide i 15 at 60.54;
- 13 port establish i 0, and HOLD_WIDES 'book-13' port t0 0;
- 06 port close FELIX i 1;
- 10 port two OKAFOR i 5;
- 01 port wide i 5 at 29.07;
- 18 port wide i 5 at 23.37;
- 10 port two JUNE i 17 at released t0 73.39 (10 plays 0.80 s early);
- 11 port two JUNE i 4 at 24.32.

HOLD_WIDES and the HAIR_WIN default are code, so they survive genapproved.

**The whole-show check** (`speakscan.mts`, every spoken line of all 36 films, 4 fps; it flags a wide, establish or
two-shot whose speaker is out of frame or within 4% of an edge for at least 40% of the line). It caught the 19 and 13
blockers on the old build. On main now:
- 9:16 (`speak-port-*.txt` and the re-scan): only 10's 46.06 trade-off, and 11's first 0.6 s of "Our?" before the
  reaction cut, which is the director's timing and the same as live.
- 16:9 (`speak-land-*.txt`): none.

**The 9:16 sheet check of the 22 films the spot check didn't see (06:37-06:45 UTC): no clear faults; nothing changed.**
Main at c855f165, 540x960 stills at every shot's first frame (+0.05 s) and midpoint (`<M>/keeper-r8/ps/<film>/sheet.jpg`;
`ps/stackA.jpg`, `stackB.jpg` and `stackC.jpg` stack the side scenes).
- **Fine:** 02, 03, 07, 08, 11 (its restored cut at 24.32 reads), 12, 17, 01~why-quit, 03~look-inside, 04~real-case,
  05~retrain, 06~learn-values, 07~a-little-care, 09~speed-limits, 09b (one establish), 11~balance, 13~ai-checks-ai,
  15~the-cures, 17~china and 18~enforce (its establish keeps June's face in the foreground). Every close and single
  has a whole face. The heads are tight under the top in some closes, with a bun cut, the usual close crop. The OTS
  shoulders are soft blobs at the edge, never over the subject's face.
- **Noted, not faults:**
  - 05's establish (0.05-0.85) and wide (25.66-26.89): June's head is a dark shape cut by the left edge in the
    foreground, with Felix whole at the stove.
  - 15's OTS June (23.93-25.84): Felix's hand is a soft blue shape at the bottom right.
  - 15's close Felix at 15.20 opens on his bowed head as he looks down (acting).
  - 08's closes on June have the laptop lid along the bottom.

**Open:** 10's 0.75 s Felix line at 46.06 is off-screen in the 9:16 switch-walk wide. A cut would break the scripted wide,
so it's left. The spot check's SUBTLE items (13 21.78, 19 8.07 and 10 31.5 two-shots reading as singles; small figures
in 06's wides) are unchanged.

## RESUME HERE (run 7, fourth window: review-r8's keeper items; 2026-10-21 ~20:45-21:50 UTC; wrapped)

**State at the wrap (2026-10-22 ~00:30 UTC):** item 2 landed (d14720aa); item 7 has an opt-in switch on main (707991e4, off by default) waiting for a whole-show look. Nothing is uncommitted. My servers
:5196-:5199 are stopped. out/wt-k2, out/wt-kdev and out/wt-props are clean at main. Scratch: `<M>/keeper-r8/` (`e18/` the
closing shot, `hair/` the window rim, `c/m527` and `c/e18` the QA). The clip pair is
`out/review/9-closing-book-18-55-59.3-{before,after}.mp4` (1280x720 with audio; before = main 527e90b6, after = d14720aa's
code).

**Now (2026-10-22 ~00:40 UTC): HAIR_WIN's whole-show look.** These are the steps, each pushed as it lands:
1. The fade measures the distance to the window's rectangle, not its whole plane. The plane runs along the back wall, so
   it also reached heads at the stove and the fridge.
2. Scan every film for heads within 1 m of the window in a shot (`tools/winscan.mts` in `<M>/keeper-r8`).
3. Main-vs-switch stills (0.15,0.5) of those shots, both aspects, into `out/review/11-hairwin-*`. Three stills 0.1 s apart
   where a head crosses the fade.
4. If they're clean: QA 18, 18~enforce, 06 and 09, then make it the default with the switch kept as the off-switch.
   Otherwise it stays opt-in, with what's worse written here.

Done so far: step 1 is 9d84bf39. Step 2 (all 36 films, 2 fps, head centres): only four films have a head within 1 m
of the glass, all in front of the window at 0.30-0.60 m:
- 06 and 06~learn-values: Felix and June, every shot;
- 18 and 18~enforce: Felix, every shot.

June in 08 and 09 never comes within 1 m, so the switch doesn't touch them. Output: `<M>/keeper-r8/winscan-*.txt`.

**Step 3, the first finding (worse): night.** In 06 (night, the window dim), the window gives Felix's quiff a cool blue rim
as he comes to the glass (1.8-2.0). The switch turns it a dimmer warm grey: a lost night rim
(`<M>/keeper-r8/hwl/fade/fade-zoom.jpg`, off on top). There's no seam through the fade (06 1.4-2.0 in 0.1 s steps, both
aspects). A fixed scale and warmth is wrong for a dim window. **The next try:** cap the window light's brightness on the
hair near the glass instead (its colour scaled down only above a cap, warm 0). The dawn glare in 18 would be tamed and
the night's cool rim kept.

**Hair state when the priority changed (2026-10-22 ~01:00 UTC):** the cap version is
`docs/progress/show-notes/pixar/patches/keeper-hairwin-cap.patch`. It applies on main and is tsc clean, but nothing has
been judged. Renders at 0.4,0.5 and 0.25,0.5 of 18 at 14.0 and 06 at 2.0 were under way into `<M>/keeper-r8/hwc/`. To pick
up: rebuild with the patch, compare 18 14.0 (dawn, should be dark brown) and 06 2.0 (night, should keep its blue rim) on
and off, then redo the near-window stills (`<M>/keeper-r8/hwlook.sh`, step 3) before any default. Main still has the
scale version (9d84bf39), opt-in and off.

**Landed:**
- d14720aa: 18's closing line ("So is everybody in a stadium.", 56.30-59.33) plays on June's face (review-r8 item 2).
  - It was the room's wide from the counter side, with June in the foreground from behind.
  - `@shot close JUNE` before the line in show/book/18-the-plan.md makes that shot a close on June. It's the reverse of
    Felix's single, with the same cut at 56.30, and the film ends on her smile.
  - Pinned as the planner frames it, the same as her close at 40.77 (look-approved.ts i 10 close JUNE, swing 0, both
    aspects). The two dead wide pins at i 10 are removed.
  - The shot count and every cut time are unchanged. Every other shot's plan reads back identical in both aspects
    (`e18/plan-*.log`).
  - QA of 18 and 18~enforce, both aspects: twin-hands 2 -> 1 in 18 (Felix's hands in the old wide), nothing new or worse.
  - **A hand pin for the next freeze's re-pin.**
- 707991e4: HAIR_WIN, an **opt-in switch, off by default** (the coordinator's request, 2026-10-21 ~23:58 UTC):
  `&toyhairwin=<scale>[,<warm>]` scales and warms the hair's light from the window's area light only, and only near the
  glass. It takes all of it within 0.25 m of the window's plane and none from 1 m out. materials.ts picks the window out
  of the area lights by its half-size; a third value 1 takes every area light, for diagnosis.
  - The finding: that light is the whole cause. At 0 the hair is dark brown (`<M>/keeper-r8/hw/hw14crop.jpg`), and it's
    far over-exposed this near the glass: 0.5 and 0.35 still read silver (the tone curve's shoulder), 0.15 reads dark
    brown with a soft sheen (`hw/hw14b.jpg`).
  - The candidate is **0.15,0.5**. Stills, main on the left, the switch on the right:
    `out/review/10-hairwin-18-{0002,0014,0038}.000.jpg` (and `-916` for 14.0 and 38.0 in 9:16). 01's hair under the lamp
    is unchanged, 0 pixels (`10-hairwin-01-0040.000.jpg`, `-0083.300.jpg`).
  - Off, it's byte-identical to main (18 at 2/14/38, 01 at 40/83.3).
  - **Next:** a whole-show look with the switch on (every film, both aspects, the singles and closes near the window:
    June at the sash in 06/08/09, Felix in 18/18~enforce). Then decide whether to make it the default, with a QA of the films
    it touches.
  - The WIP patch `docs/progress/show-notes/pixar/patches/keeper-hairwin.patch` is superseded by 707991e4 (kept as a
    record).

**Parked (superseded by 707991e4 above; the diagnosis is kept):**
- **Felix's silver hair in 18's window singles (review-r8 item 7).** It's the window's area light (set.ts `window`, the
  sky through the glass), not the close-up light: `&toyclose=0` renders the same (`hair/hair1.jpg`).
  - He stands with his head within about 30 cm of the window's plane. There the area light gives nearly its full
    luminance, and its cool grey-blue on the dark brown hair (sheen already tinted to the hair's own colour) reads as
    greying.
  - There's no light linking in three.js. A fix would be a hair-only scale on the window light's share, or a warmer hair
    response under cool light. Either touches every film's hair, so it isn't the small, safe step this needed. Left for a
    session with time for a whole-show look.

## RESUME HERE (run 7, third window: review-r7's camera and look items; 2026-10-21 ~15:45-17:40 UTC; wrapped)

**State at the wrap:** all four items done. Landed on main: 4d4bd001 (14~warning's single), cc570d66 (RIM_CLEAR, 15's
fridge streak), fc867ff3 (the centred lens). 19's laugh close was checked and left as it is, and 10's 26.0 "focus pulse"
went to acting as a head roll (both below). 13~ai-checks-ai 0-0.6 (June dropping into her chair) stays with acting; not
touched. Nothing is uncommitted. My servers :5196-:5199 are stopped, and out/wt-k2, out/wt-kdev and out/wt-props are clean at fc867ff3 (rebuild wt-k2 when main moves).
**At the next freeze's re-pin,** add 14~warning's landscape single (i 2: ang -0.15, z 0.8, lead 0) to the hand pins to
check (it must read back as pinned). RIM_CLEAR and LENS_CENTRED are code and survive genapproved.

Scratch: `<M>/keeper-r8/`. `tools/`: `rimscan.mts` (the rim panel's furniture scan, every film both aspects, posed fast,
~30 s a film), `ab.sh` (main :5197 against a probe, frame pairs), `strobelog.mts` (each frame's sub-frame count),
`poselog.mts` (an actor's spine and head keys), `pushstage.sh` (commit files on top of origin/main from a temporary
index; nothing in a tree changes), `sheet.py`. `c/` holds the QA runs (`main` = 07915bd1 on :5197). Per item: `l19/` (19's
laugh), `f15/` and `rim/` (the rim), `w14/` (14~warning), `f10/` (10's OTS), `ident2/` (the non-toy identity check).
**Trees and ports:** out/wt-k2 = main 07915bd1 (the A/B base) on :5197; out/wt-kdev = the commit tree on :5199; out/wt-props
= probes on :5196/:5198. For a probe, `&toyadjset=t0:ang:k:dy:lift` sets a close or single's adj. In wt-props only (not
committed), a 5th and 6th field took z and lead.

**Landed on main (each QA'd whole film, both aspects, against main):**
- 4d4bd001: 14~warning's single on Felix ("That was small.", 11.54-13.24) is a clean single in 16:9. It had June's
  standing cardigan as a blown-out mass over the left quarter, her head cut off (review-r7 item 8). No swing alone cleared
  her: toward her front she became a face cut at the frame's top (`w14/sweep2.jpg`); behind her, her back filled the frame
  (`w14/sweep.jpg`). The landscape pin (i 2) is now swing -0.15, z 0.8, lead 0 (was -0.48, 1, 1). Checked at 20 fps for
  her edge: clean all shot (`w14/v1-left.jpg`). The 9:16 pin was already clean and is unchanged. QA 14~warning, both
  aspects: other-in-single 1 -> 0, nothing new or worse. **A hand pin for the next freeze's re-pin** (check it reads back
  as pinned).
- cc570d66: RIM_CLEAR. The close-up rim's panel (a real 25 cm area light 55 cm behind the head) keeps 4 cm clear of the
  furniture (SOLIDS but the chairs and the freezer's swing). It moves in along its line and shrinks with the distance, so
  the light on the head stays the same. In 15's single at the stove (3.4-10.6) it stood 4-5 cm inside the freezer door's
  corner: the hot white streak beside Felix's head (review-r7 item 7; `f15/rim-ab2.jpg`).
  - What it touches (`rimscan.mts` over every film, both aspects, 2 fps):
    - 05: 2-10 and 39-43, the same fridge glare;
    - 05~retrain: 10.5-11.5;
    - 14: 9-10, a white patch on the fridge beside June's bun;
    - 10: the close at 33.5-36.5, a lit wedge on the wall behind Felix (the coats; the panel goes to its 0.2 m minimum);
    - 06, 18 and 18~enforce: the plant's leaves, nothing visible;
    - 15 in 9:16: the hood.
  - A/Bs in `rim/` (`rim-zoom.jpg`). The hair rims read as before.
  - QA of the eight films, both aspects (`c/main` -> `c/rim`): identical counts.
  - `&toyrimclear=0` turns it off; `&toyrimlog` lists the frames it acts on.
- fc867ff3: LENS_CENTRED. The depth of field is the sub-frames' aperture samples, and the golden spiral's first n points
  don't average to the lens's middle (n 4: +0.14/+0.09 of the radius, n 5: -0.09/+0.03). Every soft thing moved by a
  fraction of its blur wherever STROBE's count changed for a frame.
  - cinema.ts Lens.centred (off by default) takes the mean off; only the toy look sets it (`&toylensold` plays the old).
  - 10's soft foreground ear at the 5 -> 4 and 4 -> 5 frames (26.07, 26.13): frame-to-frame change 0.65 -> 0.39 grey
    levels on average.
  - Non-toy films are untouched: 12 frames of grown-3d, andyet-3d, ladder-3d and gohard-3d are byte-identical to main
    (`ident2/`). Main against itself differs by 1 px at 1 level on a repeat, the GPU's noise.
  - QA of 10 and 19, both aspects: identical counts.

**Looked at, not changed:**
- **19's laugh close (49.5-56.6) on main, both aspects at full size.**
  - 9:16: the bun stays in frame the whole shot. Its top sits 5-8% below the frame's top, 12% at the head-back peak
    (50.3-50.4). Natural.
  - 16:9: the close crops through the top of the bun for the whole shot except 50.3-50.65. Her head goes back in the
    laugh and the bun drops into frame, then leaves again as she leans in toward the lens (50.7-51.2). The lean motivates
    that crop, and it then holds (`l19/options.jpg`, top row).
  - 4efa4d48's 12 cm rise isn't what crops it: the same pin at dy 0 measures within a few px (`l19/sd0`).
  - The alternatives are all worse:
    - Keeping the bun whole after 51.2 needs the eyes at 56% or lower (lift -0.10 or more). That's too much headroom, and
      past EYE_BAND's knee.
    - Lift -0.04/-0.05 (eyes at 50-51.5%) holds the bun to 51.1, then leaves its top grazing the frame's edge for 1.7 s
      (bottom row).
    - Lift +0.035 (eyes at 43%) crops the bun all shot, tighter.
  - Left as it is.
- **10 at 25.97-26.03, the foreground ear's "focus pulse" in Okafor's OTS: it's motion, not focus.**
  - The focus distance is constant: the camera is static and Okafor's head is steady.
  - Felix's head roll key (the pose log's `face.head.roll`) goes -0.010 -> -0.066 rad over 25.94-26.04, about 32 deg/s.
    It moves the soft foreground head 15 mm, 58 px at 1080.
  - Its motion blur raises the strobe's travel from 2.6 to 11.7 px and the sub-frame count from 4 to 5. That's why the
    ear reads softer for those frames.
  - Sent back to acting with the numbers (the director, 2026-10-21).
  - Underneath it, a lens flicker of my own: the aperture spiral's middle moved with the sub-frame count. Fixed in
    fc867ff3 (above).

## RESUME HERE (run 7, camera steps on main after run 6 landed; 2026-10-21 08:15-12:35 UTC; wrapped)

**State at the wrap (12:35 UTC):** nothing uncommitted; my servers :5196/:5197/:5199 stopped (out/wt-rel :5189 left
alone). Today's camera steps on main, in order: 1cd7cae3 (08~air-gap single), 19d46d1a (04's long close cut),
d67a322f (14's lamp bead, a set change), 52c65ef4 (10's 9:16 wide held, HOLD_WIDES), 7a100492 (MOVE_CUT waits for the
chair scoot: 04/09/16 cuts later), 4efa4d48 (19's laugh close raised 12 cm), 4d6309f5 (9:16 wides widen up to 1.3).
Details per step below. **Next:** the camera items from the fresh-eyes review of full-r7 (a new keeper session after
the 15:40 UTC reset).

**At the next freeze's re-pin (read this first):** genapproved.py --check differs from the read-backs because of hand
pins that a read-back must reproduce: 10's 16:9 establish (APPROVED_WIDES i 0, C2) and door two-shots (16:9 i 5 now
Okafor's OTS-as-single twoAs z 0.85; 9:16 i 5 ang 0.81), 08~air-gap's single (i 2, ang -0.55, landscape z 0.8), 04's new
OTS at 30.37 (i 7), the MOVE_CUT pins moved to 4.7 (04 close, 09 OTS) and 10.31 (16 close) with their keys shifted, and
19's laugh close (i 13, dy 0.12). After the read-back, check each comes back as pinned (tools/tabcmp.py's way: entry
for entry), and that 04/09/16's MOVE_CUT shots read back at their new starts. HOLD_WIDES (look-approved.ts header) and
the bead (set-layout.ts LAMP_SWITCH) are hand-kept and survive genapproved. patches/keeper-widen-port.patch is
superseded by 4d6309f5 (kept for its probe notes).

**Open camera classes (accepted for now, worth a look in the full-r7 review):** 9:16 follow wides still pan where a
widen up to 1.3 can't hold everyone (the follow keeps the one moving and lets the other go to the edge); 10's door-leaf
edge in Okafor's own shots (9.6-11.3, 18.4-28.5) grew a few points with the cheat turning his head; 9:16 prop occluders
2-4% (glass, carton) where the cameras follow heads; 10's 16:9 "two-shot" at the door is an OTS (a true two-shot there
would stand in the wall).

**Run 6 is on main: 5385517a** (merge of `run6` 81678fae into origin/main; no film-code difference from run6, so its QA
and finaldiff stand). The acting regressions the run-6 QA found went to pixar-acting-r7 (16 45.23 brow-rub into the
forehead, 16 42.83 9:16 flick, the 13/15 twin-pose/hands, the small ones); the 01/10 eye-lines are pixar-face-r7's.

**How I run a camera step now** (the director: one QA-clean step at a time pushed to main; window + whole-film QA in both
aspects against main before the step): out/wt-k2 at main 5385517a serves :5197 (the A/B base; rebuild it when main's
film code moves); out/wt-kdev is the commit tree, its build on :5199 (never rebuild it while a QA or render runs from
it: build probes elsewhere); out/wt-props builds probe variants into dist-* folders served on :5196/:5198
(`<M>/keeper-int/setpin.py <film> <asp> <i> '<plan json>'` rewrites one pin). QA: finalqa5.sh NOCHECKOUT=1 on each
server into `<M>/keeper-int/c/<commit>`, then qadiff base -> new. Push: `git fetch; git rebase origin/main` (main moves
with docs and the Observatory) then `git push origin HEAD:main`.

**Landed on main (each QA'd whole film, both aspects, against main):**
- 1cd7cae3: 08~air-gap's single on Felix re-pinned for his new counter mark (swing -0.55; landscape z 0.8). QA clean.
- 19d46d1a: 04's 21.4 s close on June cut at her second line (`@shot ots JUNE` in show/book/04-going-hard.md; the
  new shot at 30.37 pinned like 11.81's OTS-as-single, landscape 0.88/k 0.8, 9:16 0.6). The other cuts keep their
  times and kinds (later pins match by start). QA identical counts.
- d67a322f: the lamp's pull-cord bead up under the rim (set-layout.ts LAMP_SWITCH y 1.6 -> 1.77): off June's
  bun in 14's OTS 12.79-14.67 in both aspects. Framing couldn't clear it (otsHold 9-17 cm lower or 25 cm sideways only
  moved it to the bun's edge: `<M>/keeper-int/b14/sheet2-3.jpg`); 03's standing single checked. QA of 14 and 03,
  both aspects: identical counts.

- 52c65ef4: 10's 9:16 wide 41.82-47.54 (42.62 released) holds still (look-approved.ts HOLD_WIDES, hand-kept above the
  generated tables; look.ts skips followAim for it). It followed June to the lamp switch beside the lens and back and
  Felix in from the door: ~70 deg of pans in 5.7 s, up to 51 deg/s; the action spans the room's width (no 9:16 frame
  holds it; two other 9:16 camera places still panned 47 deg/s). Held, June walks out to the switch and back in, the
  room going dark tells the switch. QA 10 against main: strobe 4 -> 1; new and accepted: June's face 18% past the left
  edge at 42.88 (she walks out), Felix's hanging twin-hands 41.9-46.0 in view (acting's class), an off-screen head-whip,
  a 13 px skin-through as June gets up at 41.90.
- the MOVE_CUT commit after 52c65ef4: MOVE_CUT waits for the chair scoot after a sit (director.ts `sitSettle` 1.6 s; pixar-acting-r7
  measured 04's "sit tail": Felix and his chair sliding in 46 cm, perform.ts SCOOT). Moves exactly 04's close and 09's
  OTS 3.45 -> 4.70 and 16's close 9.06 -> 10.31 (every film's shot list compared); their pins moved with them (t0;
  keys' dt -1.25; 16's leftover swing key flattened). QA 04/09/16 both aspects (`c/6d2b44dc`, the same code before the
  rebase): 04 strobe 1 -> 0, 16 strobe 2 -> 0, 09 the same; new, one sample each, the 9:16 establish's follow now
  running through the scoot: June's face 20% past the left edge at 04 2.50, Felix's 18% past the right at 16 8.00 (the
  9:16-wide class below), and two 6 px tee slivers in 16.

- 4efa4d48: 19's laugh close on June (50.1-56.6) raised 12 cm in both aspects (pin dy 0 -> 0.12): the lens at her eye
  height looked up under her jaw as she tipped her head back laughing (pixar-face-r7's laughzero frames; the user: her
  laugh should look attractive and normal). A/B crops `<M>/keeper-int/l19/ab.jpg`. QA of 19 against main: identical.
- the commit before this note (f5fcf994 before the rebase): 9:16 wides that can't hold everyone widen up to 1.3 and hold still
  (WIDE_WHOLE.widenPort, every film in 9:16; `&toywidenold` plays the old limits). Fixes the 9:16 wides past the edge
  after sits (04 2.5, 09 2.36, 14 16.75, 16 8.0/9.69). Scope (`tools/toycam/widescope.mts "?toywidenold" NN [side]`,
  node, no render; its "fov A->B" reads new->old): 20 portrait wides in 14 films (the commit message lists them).
  Window A/B of all 20 against main (`<M>/keeper-int/winqa.log`): framing items gone in 04, 09, 09b, 16; 13~ai-checks-ai
  snap 3 -> 0; a twin-hands now in frame in 13~ai-checks-ai; otherwise identical. Whole-film QA of the 14 films, both
  aspects, into `<M>/keeper-int/c/w-f5fcf994` against `c/da61e318` (four lanes; full-r7 had finished): port framing
  1 -> 0 in 04, 09, 09b, 16 (14 3 -> 2), 13~ai-checks-ai snap 3 -> 0; new and accepted: a twin-hands now in frame in
  13~ai-checks-ai (acting's class), an 8 px tee sliver in 16 at 9.30 (9:16), a cloth-through at 07 24.00 (9:16, June's
  waist from the side; nothing shows at 1080x1920, `<M>/keeper-int/c07/z.jpg`).

**Looked at, not changed:**
- genapproved.py --check differs since run 6 (the hand pins: 10's establish and door two-shots, 08~air-gap, 04's new
  OTS, the MOVE_CUT pins): the next freeze's read-back re-reads them; check each comes back as pinned.

## RESUME HERE (run 6 integration, 2026-10-21 from ~05:45 UTC; on the branch `run6`, not main)

Scratch: `<M>/keeper-int/` (`lanes.sh` the QA lanes, `clips.sh` the review clips, `c/0280b274` the QA, `fd/log.txt` finaldiff,
`est/` 10's establish stills). **Trees and ports:** out/wt-kdev = the `run6` commit tree, its build served on :5199 (the clips'
"after", finaldiff's B); out/wt-kbase = 44d1da03 (the release; new worktree), served on :5198 (the clips' "before",
finaldiff's A); out/wt-props :5196 and out/wt-k2 :5197 = vite preview builds of 0280b274 (the QA, two lanes each). Not
mine: 5182-5185, 5186/5188/5191/5193/5195 (another session's Observatory), 5189 (out/wt-rel, live 83b9c6ff, keep it).

**Integration (`run6`, pushed, not main):** origin/main 63ce6225 + merge next-acting-r6b (360dc3c6; it holds next-acting-r6 and
next-keeper-r6) + merge next-face-r6 (12078d0e), both clean; tsc clean. 0280b274: 10's 16:9 establish (i 0 in APPROVED_WIDES)
is keeper-r6's candidate C2 (-1.2,1.9,-1.5 -> 1.5,1.1,0.2, fov 64), the director's call. Single-frame check (`est/sheet.jpg`:
rows old pin | the candidate forced on 44d1da03 | the new pin on run6): the door centre-left with Felix, June from behind at the
right. With the real pin Felix opens to this lens (face to camera, hand back on the handle) where the forced-camera candidate
showed his back: the establish's performer camera is its pin (look.ts ctx.cam = the pinned wide), so this is expected.
`&toycheatreal=0` doesn't change it (`est/sheet2.jpg`).

**The A/B QA: done, all 36 films, both aspects (2026-10-21 05:49-07:59 UTC), no blocker.** run6 at 0280b274 in four lanes
(`lanes.sh`, finalqa5.sh NOCHECKOUT=1, CROPS=6) into `c/0280b274`; base = the freeze's QA of F (`<M>/keeper-freeze/c/b1a79a09`;
F = the release's code but d61b4730's eyeballs and identical re-pins). `qadiff-all.txt` (58 NEW/WORSE lines), judged at full
size from window-QA crops (`chk/`). Reported to the director with owners:
- Face kinds (teeth/lid/lip/iris) and strobe: nothing NEW or WORSE in any film. **The 01/10 eye-lines are NOT fixed**
  (the director: the rendered irises sit away from the partner whatever the cheat; pixar-face-r7 owns the eye rig).
- Acting: 16 45.23 Felix's brow-rub hand 2 cm into his forehead (visible, both aspects); one-sub-frame hand snaps 16 42.83
  (9:16 June 16.6 px, visible), 15 22.60 (9:16 19.2 px, at the edge), 12 39.27, 08 25.60 (off-screen); 09~speed-limits
  14.12 June's elbow 1.6 cm into the mug (below frame); 06~learn-values 2.47 Felix's hand ~3 cm into the sill (hidden);
  twin-pose 13 2.6-3.75, 15 24-25.75 and twin-hands 15 9:16 5.1-7.75 WORSE.
- Body: JUNE.outer cloth-through slivers (0.2-0.3 cm, 6-9 px, one sample each) in 10 films: the tee-sliver class.
- Camera: 9:16 prop occluders 2-4% (glass/carton/sandwich: 01, 02, 05~retrain, 08~air-gap, 09, 09~sl, 12, 17~china), the
  accepted class (cameras follow heads the cheat/HEAD_LENS moved). 10's door items: fixed (below); left the door-leaf edge
  a few points bigger in Okafor's own shots (9.6-11.3, 18.4-28.5; his head moved with the cheat).
- Better than the release: 04 jump 2->0/snap 1->0, 06 head-whip 8->0/strobe 2->0, 08 face-hidden 1->0 (9:16 2->0) and
  head-whip 8->4, 17 framing 3->1, 10 occluder 4->1, 08~air-gap twin-hands 2->0, 17~china twin-pose 1->0.

**Camera fixes on run6 (each QA'd: window QA, and 10's whole film at 9a8b6566 in `c/9a8b6566`):**
- 6536aa46: 10's 9:16 two-shot (i 5, played as a single on Okafor) swung 0.72 -> 0.81: with CHEAT_REAL Okafor's head sits
  ~5 cm further from the door and the pin landed 10 cm nearer the open leaf, which covered his face (`two/sheet2-3.jpg`).
- 3a62d75d: CHEAT_PORCH (look.ts cheatCam): with the door open a cheat camera past the wall is held inside the landing's
  box; it was pulled into the room beside the faces until it crossed the porch's z edge at 17.13 (10's 9:16 OTS on Felix)
  and jumped back out: both heads 2-3 cm in a sub-frame, Okafor's 12 deg. Only 10 uses the landing.
- 9a8b6566: 10's 16:9 two-shot (the director: replace d9eb6495's). Its camera stood inside the half-open door leaf (2 cm
  from the outer face, culled faces) at fov 80: a bulging wide-angle two-shot. A true two-shot is impossible here (the
  pair's line crosses the wall through the doorway; square to it is inside the wall; from the landing Okafor shows his
  back: `two2/sheet.jpg`), so it plays as Okafor's OTS from the room: i 7's plan + twoAs, z 0.85 (fov 30). Stills
  `two3/still/`. 10's whole film: the lens-near/foreground/occluder door items and the 17.13 jumps are gone.

**finaldiff run6 vs 44d1da03** (`fdkeep.sh` = finaldiff keeping per-shot data in `fd/k/`; `fdshots.py <fd> <film> <asp>`
lists every moved frame): 16:9 cameras hold to 0.4-2.2 cm (STEADY on heads); 9:16 singles/OTSes up to 9 cm where the
head moved (01 24.3-27.9, 17 34-38, 19 9.8-36: the lower letter hold): framing the same relative to the head (A/B
frames checked); 10's establish and two-shots intended; 00, 09b unmoved. All 36 done (`fd/log.txt`, ALLDONE 08:15):
the sides whose staging changed with the script-order seeds (68f3488c) move by design: 05~retrain's single on Felix
(143 cm: he's at the freezer, framed well), 09~speed-limits' closes (7-16 cm, no spoon, framed well), 17~china's 9:16
single (33 cm, no letter, framed well), and **08~air-gap's single on Felix 10.87-13.52 (67-72 cm): with Felix at the
counter its pinned swing (-0.32 land, -0.24 port) sees him in profile from behind his shoulder: re-pin it** (probes
`ag/sheet2.jpg`: ang -0.55 shows his face but keepOutOfSolids pulls the lens in to fov 60; try a tighter z). 14~warning's
closes 3-4 cm (heads).

**Clips** (`clips.sh`, before :5198 = out/wt-kbase at 44d1da03, after :5199 = out/wt-kdev at run6, 1280x720 with audio,
audio checked with `audchk.py`): out/review/8-<what>-<film>-<from>-<to>-{before,after}.mp4, 18 pairs (the director's list +
speech-remember-10-62.5-66.5). Never rebuild a served dist while something renders from it: two after-clips were
re-rendered for that (`stale/`).

**Next:** the next freeze re-pins every film (the eye-lines and heads move everywhere; 10 gains its 9:16 two-shot ang
0.81 and the 16:9 two-shot plan in the read-back: check them round-trip). Land run6 on main when the director says.

## RESUME HERE (run 6, 2026-10-21 ~00:15 UTC; on the branch next-keeper-r6, not main)

Run 6 was code and light probes only, while the release rendered (no QA, no renders, no finaldiff). Scratch:
`<M>/keeper-r6/` (`cc-*.txt` the cheat-camera probes, `st/` full-size A/B stills, `st2/` the line probes). Tree: out/wt-kdev,
detached at origin/main 59f7d77a plus my commits, pushed to `origin/next-keeper-r6` (merge them into main after the
release): bdda44d7, adcc022a, d9eb6495, 28f783a0 and this note. Servers used: :5216 (dist-b4 = 59f7d77a), :5217
(bdda44d7), :5218 (dist2, 28f783a0); all stopped.

**bdda44d7 + adcc022a + 28f783a0, CHEAT_REAL (look.ts `cheatCam`): the eye-line cheat aims at the shot's real camera.**
- The cause (pixar-acting's item 4): `cheatCtx` gave the performer frameShot's UNPINNED framing for every pinned film
  without APPROVED_RULES' `cheat`, and in the films with it (and for searched plans) the plan's side or held OTS camera
  without its swing. The singles' 0.12 cheat (0.35 in two-shots) turned the eyes toward a phantom lens.
- Now every single, close, OTS and two-shot cheats to `cheatCam`: the plan's camera on the Blocking's approximate heads
  (approxHeadPure): the plan's base or side (FG_SIDE, sideAt), the stand-in, otsPose and OTS_HOLD, the swing (swingAt),
  rise and dolly (adjustCam), and keepInRoom/keepOutOfSolids (with frame()'s landing exception). Pure in t: no posed
  cast, no last frame (the crown, portraitSingle's size, EYE_BAND and LOOK_ROOM are left out; they move the lens by
  centimetres). Plan searches are untouched (they run with `marks`/`planning`), so no plan or pin changes.
- `&toycheatreal=0` plays the old cheat (for A/B). The rule's `cheat` flag now only matters with that switch off.
- Cheat camera against the real one, seen from the subject's face (`cheatcam.mts`, landscape; before -> after):
  - 07 close of Felix 3/6/9: +25/+24/+25 -> 0/-1/-1 deg.
  - 01 OTS on Felix 50/53/55: -21/-21/-19 -> -1/-1/+1.
  - 10 OTS on Okafor 3/5/20/24: +53/+56/+52/+52 -> +1/+2/+4/+4; Felix's OTS 8.5: -49 -> +4 (17.0: +6);
    Okafor's single 11.0: +111 -> +2; the two-shot 15.8 (after d9eb6495's pin): +6 Okafor, +11 Felix.
  - 18 (a rule film): OTS on Felix 3.5 -52 -> +2; OTSes on June 8.0/27.0 +58 -> +3; Felix's single 13.5 -6 -> +2;
    June's closes 16.0/42.0 +27/+3 -> +2/+3.
  - 17 (a rule film): Felix's singles 13.5/35.0 +39/+55 -> 0/+3; June's closes 17.0/28.0 -19/-20 -> -1/-2; her single
    33.0 -36 -> 0.
  - The residue is the Blocking's head estimate against the posed head (Felix at 10's door: 17 cm).
- Full size (`st/ab-*.jpg`, before above, after below): 07 6.0 Felix's look slightly less to the far side; 10 5.0
  Okafor's eyes come off the frame's right edge onto Felix and the lens (before they looked past Felix's head); 01 53
  Felix's eyes on June; 18 8.0 June's eyes a little nearer the lens; 17 35.0 (reading the letter) unchanged. Small, as
  a 0.12 cheat should be; nothing else changed in those frames.
- **It moves eye-lines (not cameras) in every film with faces**, so the next round's full A/B QA takes all 36 (base the
  release commit, after = next-keeper-r6 merged): the eye-line share, the held-close eye-lines (the sit-close 56-60%
  class), and the cast's heads (the cheat turns heads a little and STEADY follows heads, so expect sub-cm camera moves in
  finaldiff; a shot moving more is a bug). The biggest changes should be where the phantom was furthest: 10's door
  (1.7-27.5), 01's OTSes, 07's closes, 18's OTSes, 17's singles. The freeze's re-pin: re-read every film after the merge
  (readback/genapproved); the pins should come back identical (the plans don't depend on the cheat).

**d9eb6495, 10's line crossing (landscape).** Geometry (heads: Felix 1.98,-0.18; Okafor 2.82,-0.65): every single and
OTS at the door is planned from the line's landing side (FG_SIDE bases near -1.45,1.5,0.36; Okafor screen-left of
Felix). The establish (pinned wide 2.1,1.8,1.93) and the unpinned two-shot at 14.86 (15.5-16.5 as it plays, from
3.62,1.62,1.80) were on the master's side.
- **The two-shot: fixed.** Pinned (landscape, i 5) with 16.56's mirrored wide as its base. Before, from the master's
  side the wall hid Felix and it played as Okafor alone by the door; now a two-shot across the doorway, Okafor left on
  the landing, Felix right in the door (`st/ab-10-two-15.8.jpg`, `st2/sheet2.jpg`). Felix's shoulder is cut at the right
  edge; the faces are whole.
- **The establish: proposed, not pinned.** In landscape it ends before 1.7 and Okafor isn't on screen in it; Felix faces
  screen-right to the door, so the cut to Okafor's OTS (Okafor left, looking right) flips the implied direction. Any
  camera on the OTS side sees June from behind (she faces the master), so it's a trade the director/user should make:
  candidate C2 `&toycam=-1.2,1.9,-1.5,1.5,1.1,0.2,64` (`st2/sheet3.jpg`: the kitchen left, the door centre-left with Felix
  at it and Okafor coming in left of him, June at the laptop from behind at the right). C1 (-1.5,1.85,-0.6) puts June's
  head as a dark blob in the corner: no. To take C2: replace 10's landscape establish in APPROVED_WIDES (i 0) with it.
- 9:16 is already on the OTS side throughout (its establish at -1,1.45,-1.6, its two-shot played as an OTS on Okafor,
  its OTSes; `st2/port.jpg`). Its two-shot at 15.8 is half door leaf in the foreground (the accepted door/coat class).
- Re-QA 10 in both aspects with the rest (the two-shot is a camera change: check its cut in and out, 14.5-17.5).

**Left (run 6), in order:**
1. After the release renders: merge next-keeper-r6 into main (check it against next-acting-r6, which may touch
   perform.ts's use of ctx.cam/cheat), then the full A/B QA of all 36 films, both aspects, and finaldiff (cameras should
   hold to sub-cm except 10's two-shot 15.5-16.5 landscape).
2. The director's (or the user's) call on 10's landscape establish: C2 above, or keep it (Okafor is never on screen in
   it; only Felix's facing implies the side).
3. The re-pin at the next freeze: every film (the eye-lines move everywhere; 10 gains its landscape two-shot pin).

## RESUME HERE: THE RELEASE FREEZE (2026-10-21, F = b1a79a09; the user approved releasing this version)

The director runs step 5 (render and release); mine are the recipe's steps 0-4 below. Scratch: `<M>/keeper-freeze/` (tools in `tools/`).
- **Trees and ports (this freeze).** `out/wt-props` :5196 and `out/wt-k2` :5190 serve vite preview builds of F (`vite build --outDir "$PWD/dist" --emptyOutDir`, then `vite preview --outDir "$PWD/dist" --port P --strictPort --host 127.0.0.1`). `out/wt-rel` :5189 is the live 83b9c6ff (a dev server; keep it). `out/wt-kdev` is the commit tree (at F, then P). Not mine: 5182-5185, 5186/5188 (Observatory), 5191-5199 but 5196 (pixar-face-eyes).
- **Step 2, the full QA of F**: four lanes (two per server, `<M>/keeper-freeze/lanes.sh`, `finalqa5.sh` with `NOCHECKOUT=1`) into `<M>/keeper-freeze/c/b1a79a09`. Whole-film baselines on this machine: run 4's cf33357e for 01, 14 (`<run-4 M>/pixar-keeper/c/cf33357e`), 16, 19 (`c/cf33357e-b`) and the 15 sides (`R/out/release/qa/c`); for the other main films, run 5's window QAs (`<M>/keeper-r5/qa1..qa4`, base/new) and toy-props.md's accepted list. (In zsh a film list in a variable needs `${=L}`; run the lanes from bash.)
- **Step 3, F against the live release**: `finaldiff.sh` into `<M>/keeper-freeze/fd1` (SHOTS = wt-props). Every film's cameras move against live (the whole Pixar pass: run 3's pins, run 4's calm camera and shot counts, run 5's cuts), so the judging is a contact sheet of every shot of F, both aspects (`tools/sheets.sh <port> <film…>`: landscape from `out/review/full-r6`, which is F's film code at 15314d41; 15314d41..F changes no film code, only the browsers' channel), and full-size checks of anything odd (`tools/chk.sh <port> <film> <t,…>`).
- **Step 4, the re-pin at F**: `readback.sh out/wt-props 5196 b1a79a09 <every film>` from out/wt-kdev. **The retimed films** (10, 11, 12, 14, 15, 16, 19: `retimed` in their timing, since 4da926ae, after the pins' f4759fcb): the pins match a shot by its start in the released timing (look.ts maps through beforeRetime), but a read-back logs starts in the commit's timing. So readback.sh now saves each film's `retimed` passes (`retimed.json`) and genapproved.py maps the starts back through them (a read-back without the file is left as it is: the old ones were in the released timing). Round-trip hazards checked: every plan at F is pinned ("approved") or a RESUME_CUT resume (genapproved skips those, so P resumes as F does); a searched plan pinned at P would lose the eye-line cheat's freedom and LOOK_ROOM in films without those APPROVED_RULES (look.ts 1026, 1511), so drop such a line rather than pin it; no wide is a resume (`tools/resumewide.py`).

**Done (2026-10-21 ~22:50 UTC):**
- **P = 2f18c131 pushed** (the re-pin of F, rebased on d61b4730, face-eyes' EYE_AIM: the one toy-code commit allowed after F; it turns only the eyeballs).
  - **P2 (the commit after it) fixes book-14's 9:16.** The read-back's portrait render of 14 crashed under load (a dead browser: frames.ts retries on the same browser), and readback.sh wrote an empty plans-port.txt. So P dropped 14's eight 9:16 pins: finaldiff P vs F, 14 port, 28 of 50 cameras moved, up to 2.2 m. 14 re-read, its plans-port.txt is F's (the two retimed starts aside).
  - **Check after any read-back** (mine missed it at first): every pin of F that P lacks must belong to a shot that no longer exists (the 'wrongly dropped' check in `tools/tabcmp.py`'s notes); every film's masters = 2 x its establish/wide shots; no plans file empty.
  - Pin tables against F: 441 plans and 136 masters identical, 0 changed. 114 pins dropped for shots that no longer exist.
  - Added: the MOVE_CUT closes (04 and 09 at 3.45, 16 at 9.06; their swing keys now carry negative dt, the same clock), and 06~learn-values' searched wide at 13.15.
  - 14's establish is still afddeb2e's.
  - released.json lists every film at b1a79a09; its "live" stays 83b9c6ff until the director's release goes live: then set it to the release commit.
- **finaldiff P vs F** (`fd2.sh`, P built in out/wt-kdev on :5187), both aspects: 0 cameras moved and px mean 0.00 in 01, 04, 05, 06, 06~learn-values, 09, 10, 11, 12, 13, 14~warning, 15, 16, 18~enforce, 19 and 14 land (the MOVE_CUT closes, the new wide, the hand re-pins, and six retimed films among them). At P2 (44d1da03, with d61b4730's eyes), 14 in both aspects: 0 of 50 cameras moved, px mean max 0.10-0.15 (the eyes).
  - The other films' pins are identical entry for entry (`tools/tabcmp.py b1a79a09`). Their finaldiff lanes were stopped when the director's release render started, to spare the Mac.
  - The pushed P with d61b4730's eyes against F (`fd3.sh`, :5190): 16 land 0 cameras moved, px mean max 0.09 (inside the eyes).
  - Trees after the freeze: out/wt-props at F, out/wt-k2 at 2f18c131, out/wt-kdev at P2; no servers of mine left running.
- **The QA of F, all 36 films, both aspects: no blocker.** NEW and visible but minor (judged at full size):
  - **04 47.233** (landscape only): Felix's right fingers pop 9.9 cm inside one frame (snap 128 px), so a blurred hand flicks up for one frame at the right edge of June's single, by the sandwich (`<M>/keeper-freeze/chk/04/zoom.jpg`). For acting/body: the take-up.
  - **08 13.93**: Felix's look back over his shoulder while he walks to the stove in the wide, 25 deg in one frame (23.6 rad/s), seen from behind and small. The same class as 06 6.87's accepted whip; acting's WALK_LOOK hand-back.
  - Everything else is a known or accepted class: laptop grazes, cuffs and slivers, twin-hands/pose, portrait occluders, the 05 carton fingers, 06's window hand, 10's door and coat foregrounds, the 10 31.4/33.0 whips (the fixer's 9:16 cheat), the 13 opening walk, 19's phone arm, the sit-close eye-lines 56-60% (11 43-50, 12 46, 15 15-17, 16 26.5), and the 9:16 wides that lose a face at the edge after sits (09 2.25, 14 16.75, 19 59.8).
- **F against live** (`fd1`, the 11 run-5 camera films): every film moves against live, from the whole Pixar pass. The big moves are the intended ones:
  - MOVE_CUT: 04 and 09 1.7-3.4, 16 6-9.
  - JUMP_CUT: 06~learn-values two -> wide, 13 66-68, 10 30.5-31.2.
  - The retime offsets in 10, 11 and 16.
  - The small ones (5-35 cm) are run 4's calm camera and the cast's heads.
  - The contact sheets of every shot of F, both aspects (`<M>/keeper-freeze/sheets/*.jpg`), show nothing badly framed beyond the classes above.

## RESUME HERE (run 5, 2026-10-21; for a session on any machine)

**The brief (run 5).** It comes from the fresh-eyes review of the full-show renders at 8e4aa2ee (`out/review/full-r5/`; findings in `<M>/review-r5/findings.md`):
- one-frame camera jumps inside held shots;
- closes that had to carry a sit (16 6.1-9.0, 04 1.7-4.5);
- closes from the wrong side or over the other's head (18, 18~enforce, 14~warning, 06, 01 37.8);
- the held-close eye-lines;
- the overture's title blink.

The director added two more: the 01 glass insert's hand "in" the glass, and pixar-face's strobe-jaw patch. The user's camera direction still holds: hold still within a shot, cut no more than the live films, and move only on a real move, eased.

**Where things are (run 5).**
- `<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad`. My scratch is `<M>/keeper-r5/`, with its tools in `tools/`.
- My trees serve BUILDS, never the dev server: `vite build --outDir "$PWD/dist" --emptyOutDir`, then `vite preview --outDir "$PWD/dist" --port P --strictPort --host 127.0.0.1`.
  - `out/wt-kdev` :5192 is the dev tree. Its HEAD stays at its base 52f34db3, and commits go on top of origin/main from a temporary index with `<M>/keeper-r5/tools/pushstage.sh <base> <msg> path=file…`. Pass `<base>` as the last commit of mine that touched those paths; the script refuses a path someone else changed upstream.
  - `out/wt-props` :5188 is the A/B base, at 52f34db3.
  - `out/wt-k2` :5190 is at 8e4aa2ee, the clips' "before".

**Landed (run 5, pushed to main):**
- **395b70b8, the overture: one dissolve** (exterior look.ts `CITY_IN`, cards.ts `Cards.veil`).
  - The cause: the window's fade-up was the grade's whole-frame fade. It took the half-faded title to black for two frames at 2.85, then brought it back as a ghost over the window.
  - Now a black veil between the world and the type clears over CITY_IN while the title fades out over TITLE_OUT.
- **cbd498c6, director.ts JUMP_CUT and MOVE_CUT** (and look.ts `pinnedPlan`, ShotCue `cut`).
  - JUMP_CUT: no cut between two two-shots, or between a single and an OTS on the same face. Those were the review's one-frame "camera jumps": 11 24.32, 13 66.13/67.83, 10 72.59, 05 14.73/23.69, 06~learn-values 14.85, and 10 25.42.
  - MOVE_CUT: a cut onto a single, close or OTS of someone sitting down or standing up, with the walk to or from the seat, waits for the move to end plus 0.35 s. From a wide, that shot holds; otherwise the cut is to the wide. A walk alone doesn't wait: see the WALK_LOOK hand-back below.
  - Moved: 16 close 6.06 -> 9.06, 04 close 1.70 -> 3.45, 09 OTS 1.70 -> 3.45. Skipped: 13 OTS 5.19 and 10 OTS 45.84, so the wide holds through the sit.
  - Counts: 05 16 -> 14, 06~learn-values 7 -> 6, 10 20 -> 17, 11 11 -> 10, 13 16 -> 13. Every other cut keeps its time and kind (`tools/toycam/shots.mts`).
  - A moved close keeps its released pin (`pinnedPlan` matches at `shot.t0` or `shot.cut`; its swing keys keep their clock).
  - Motion (cammot/motion.py, landscape, 52f34db3 -> this): 16 aim 0.71 -> 0.27 deg/s, the fastest pan 19.2 -> 1.6 deg/s, still 65 -> 69%; 04 max 4.5 -> 1.4; 13 max 3.5 -> 1.0.
- **a0146f13, the insert sees past a hand behind the prop** (look.ts `INSERT_BEHIND`).
  - 01's glass insert: Felix's far hand rests on the letter behind the glass, and through the glass it read as in the water.
  - The search goes round to the nearest angle that sees past it: landscape 0.0 -> 0.6 rad (the same composition, the hand beside the glass); 9:16 0.0 -> -0.6.
- **a812fa76, hand re-pins and LIFT** (look.ts `liftCam`/`adj.lift`, `&toyadjset`; the read-backs + look-approved.ts):
  - 14~warning, June's closes 4.92 and 13.24: landscape 1.5/dy 0, was 0.82/dy 0.4, a high angle over Felix's head; 9:16 1.2/dy 0.1.
  - 06 close of Felix (1.70, landscape): -0.4/dy 0.1, was -0.88/dy 0.4, over June's head.
  - 01 single of Felix (36.30, landscape): -0.3/dy 0.2, was -0.64/dy 0.4. June's head swept through it as she sat.
  - Lifts: 16 close of June 31.99 (released 32.39): 0.045 landscape, 0.02 in 9:16 (her dip to 59% at 40.2-41.3 now at most 54%). 01 close of Felix 9.23: 0.025 (the 16.75 nod).
- **ab0056fd, a held two-shot never lands on the face of the shot beside it.** JUMP_CUT's merged two-shot in 9:16 plays as an OTS on its subject, so 06~learn-values's ran into Felix's own OTS at 16.55. It now gives its subject to the other speaker, or with face shots on both speakers either side plays the exchange in the wide (06~learn-values 13.15-16.55).
  - The final cut probe of every film, both aspects: no cut under 0.06 frame heights.
  - The punch-ins under 0.1 (01 92.20 and 105.22 in 9:16, 19 25.54) were there before; judge them at the next pass.
- **78f63146, STROBE follows the jaw** (pixar-face's keeper-strobe-jaw.patch, applied): 11 35.6's stacked lower teeth (the review's "pale grey lower lip") are one smooth blur; QA 11 33-38 clean in both aspects.

**The A/B QA of run 5** (`<M>/keeper-r5/qa1`, `qa2`; `wqadiff.sh`; base 52f34db3 on :5188), with nothing else new beyond tee slivers:
- 01 95.5-101.5: landscape jump 1 -> 0.
- 16 0-13.9: framing 1 -> 0. New: a 3.0 px wrist strobe at 9.47; in 9:16, Felix 18% past the establish's edge at 7.79-7.96, and a 0.8 cm hand crack at 8.50.
- 04 0-8: framing 1 -> 0 in both aspects (in 9:16, the glass occludes 2% at 3.92).
- 09: framing 1 -> 0. New in 9:16: June 20% past the establish's left edge at 2.25.
- 05, 06~learn-values, 11, 13 62.9-69.5, 10 69.9-74.2: nothing new.
- 13 0-7.9: in 9:16 June's face 95 deg from the lens walking (WALK_LOOK, now in the wide), plus 0.9/1.2 cm skin cracks from side probes.
- 10: twin-pose 45.05-46.22; in 9:16 Okafor's hand in his coat 2.3 cm (1.7) at 27.5, and the wide's pan strobing 3.9 px at 46.57.
- 14~warning: framing 2 -> 0.
- 06: framing 2 -> 0, June's head at the left edge at 12-13%.
- 01 35.5-40: other-in-single 2 -> 1. 01 15-20: framing 1 -> 0.
- 16 39-42.5: framing 1 -> 0 in both aspects.
- Whole film 16 at the final code (`qa4`), against 52f34db3: landscape framing 3 -> 1; 9:16 framing 2 -> 1, strobe 2 -> 1, jump 1 -> 0. The only new items are the window QA's above.
- The acting items went to pixar-acting.md's RESUME HERE (576022ad).

**The run-5 clips** (`out/review/7-camera-<what>-<film>-<from>-<to>-{before,after}.mp4`, 1280x720 with audio; before at 8e4aa2ee from out/wt-k2 :5190, after at this run's code from out/wt-kdev :5192; `<M>/keeper-r5/tools/clips.sh` renders them):
- overture-00-2-5: the title dissolves into the window as it comes up. Before, it blinked to black for two frames and a ghost title dissolved over the window.
- sit-16-5-13: June's turn, step and sit play in the wide, and her close starts once she's seated.
- sit-04-0-8: Felix's sit plays in the wide, and his close starts once he's down.
- glass-01-96-101: the insert's angle moves off the line, so the hand on the letter reads beside the glass, not in the water.
- jumpcut-11-22-27, jumpcut-13-63.5-69.5, jumpcut-05-13-25, jumpcut-06~learn-values-12.5-17.5 (the exchange in the wide): the one-frame camera "jumps" (cuts between near-identical framings) are gone; each is one held shot.
- high-14~warning-4.5-12: June's close at eye level with the clock and the plant behind. Before, it looked down over Felix's head, her bun cut and his head a blob at the bottom.
- high-06-0-8: Felix's close at the window, lower and in three-quarter with the city behind; June's head at the frame's edge instead of over its bottom third.
- single-01-36-40: Felix's "You quit?" single stays clear of June's head as she sits.
- eyeline-16-39.5-42: June's close framed a little higher, so her dip keeps her eyes in the band.
- jaw-11-33.2-37.6: Felix's fast jaw close on "SOFT-ware!" blurs instead of printing the lower teeth four times.

**At the freeze, re-read these films' pins** (finaldiff, judge every moved shot at full size, then readback/genapproved):
- The acting builders' list: 01, 03, 05, 08, 09, 11, 12, 13, 14, 15, 18, 19.
- Mine, run 5:
  - 04, 09, 16: MOVE_CUT moved a pinned close or OTS. It plays its old pin through `cut`; the read-back at F will log it at its new t0.
  - 05, 06~learn-values, 10, 11, 13: JUMP_CUT and MOVE_CUT skipped shots (06~learn-values's two-shot is now the wide). Their pins drop out at the read-back.
  - 01, 06, 14~warning, 16: the hand re-pins and lifts. Already in the read-backs, so check finaldiff moves only those shots.
  - 01's insert: searched, not pinned; it changes angle (a0146f13).
  - 00: the overture's veil; masters only.
- Check the retimed films (10, 11, 16) round-trip: their pins are in the released timing (`beforeRetime`).

**Open (mine), next in order:**
1. **The review's item 3, acting side.** The near-profile turns in 18 17.6-19.6, 18~enforce 12.5-15.5 and 14~warning 15-17 are the director's thinking glance ('away', director.ts actor(), 0.25-0.55 through lines over 4.2 s). Perform put the glance at a fixed side of the body. pixar-acting-r5e's AWAY_LENS swings it toward the lens: check it landed and judge 18 18.0 / 18~enforce 14.0 at full size.
2. **WALK_LOOK's hand-back at a free walk's end** (acting): 06 snapped 45 deg in a frame when its walk played in the wide. When acting fixes it, let MOVE_CUT wait for plain walks too: drop the `seat` condition in director.ts `moveEnd`. That gives 06 2.55, 08 2.55, and 03 23.86 / 14 12.79 as wides. Re-QA 06 0-9, 08 0-7, 03 22.8-26.6, 14 11.8-20.9.
3. **9:16 wides that pan with a sit lose the other's face at the edge** (16 7.79-7.96 Felix 18%, 09 2.25 June 20%, 14 16.72 Felix 18%) and strobe the whole image (10 46.57, 3.9 px). That's followAim in wides under the portrait lens. Options: hold the portrait wide's aim (no follow) during a sit when both people are in frame, or widen it.
4. 10's 9:16 wide pans with June's and Felix's sits at up to 36 deg/s (41.8-47.5; the wide now runs to 47.54). That's the wide's follow under the portrait lens; check it at full size.
5. The other pins with a 0.4 m rise (17, listed by `grep '"dy": 0.4' look-approved.ts`): checked at a mid-shot still each at 52f34db3+run 5 (`<M>/keeper-r5/dy.jpg`). None looms like 14~warning's or 06's did; 10's OTS of Felix over Okafor at the door (6.76, 11.3, 16.56, 29.39) keeps Okafor's head as a soft foreground at the left edge, as an OTS should.

## Run 4 (2026-10-19/20; history: the calm camera's design, still current)

**THE CALM CAMERA (run 4's second half; the user's verdict overrides the critic bar).** The user watched the run-3 renders: the camera was "super jittery and fidgety and jumps around a ton". Done (pushed):
- **ba76bc15** reaction cuts off (director.ts `REACT_ON`, `&toyreact=1` for look-dev): every film 01-20 has exactly the live 83b9c6ff's shot count (`tools/toycam/shots.mts`; 01 was 35 against 25).
- **a051744a** `CALM` (look.ts): closes, singles, OTS and two-shots rest-lock the followed head (`calmRest`), the other's head held at a 1.5 s average; STEADY/STEADY_TALK/STEADY_BIG no longer apply there. Whole films at 30 fps, landscape, live | run 3 | CALM: aim 01 0.96|3.5|0.55 deg/s, 14 0.76|2.26|0.46, 16 0.96|2.6|0.73, 19 0.36|2.28|0.45; still share 01 60|24|56%, 19 70|21|53%; wobble 01 0.08|0.28|0.02 deg.
- **fb65fc6c** the pins match retimed scenes through `beforeRetime` (show-editor's beat trims).
- How to measure: `<M>/pixar-keeper/calm/cammot.mts <base> <out.json> <film> land` (the camera every 1/30 s through `__toyQA.camAt`, ~1.5 min a film) and `calm/motion.py <json...>` (cuts, aim deg/s, still share, wobble), `calm/bykind.py <dir of motion.py> <json...>` (per shot kind). The live release serves from `R/out/wt-rel` (83b9c6ff) on :5189.
- The 01 36-60 clip, live | run 3 | CALM stacked: `<M>/pixar-keeper/calm/clip/`.
- CALM on more films (whole film, landscape, live | CALM; no in-shot jump anywhere, fastest pan ≤ 6.4 deg/s): aim 06 0.85|0.31, 10 0.65|0.36, 13 1.06|0.22, 01~why-quit 0.37|0.28, 14~warning 0.76|0.40 deg/s; wobble 06 0.05|0.02, 10 0.06|0.01, 13 0.17|0.01, the sides 0.03|0.004 and 0.07|0.01.
- Tried for the eye-line on a held bow: EYE_BAND reading the eyes' plain 1 s average when lower than the rest-locked ones (`<M>/pixar-keeper/calm/eyeband-follow.patch`): no change on 01/16 framing. Felix's bow at 16.4-19.5 is fast and deep (the posed eyes at 62-65% while a 1 s average sits at 52-53%), so any average holds the frame through it; only following the posed head would keep the eyes up, which is the jitter CALM removed. Leave it, or lift that close's base framing (its pin) at the next freeze.
- With acting's calm pass (f08ff798) at 34c03f91, live | CALM: aim 01 0.96|0.49, 14 0.76|0.48, 16 0.96|0.72, 19 0.36|0.44 deg/s; still share 01 60|62%, 14 62|65%, 16 73|65%, 19 70|62%; wobble 01 0.08|0.02, 14 0.11|0.04, 16 0.05|0.02, 19 0.03|0.01 deg.
- 16's sit close under CALM: a quicker rest smoothing doesn't help (`&toycalmrest=0.35,2.5,0.15`: the eye-line 64% at 8.25-8.5, 0.25: 63%, against 62% at 0.5) and quickens the fastest pan (16: 19 → 25-33 deg/s): kept 0.5.
- The user's review clips ("latest, all fixes together", both aspects): `<M>/pixar-keeper/calm/review.sh` renders them from out/wt-kdev (:5192) into `R/out/review/6-latest-*.mp4` (~15 min for all ten).
- Open: the held frame lets a big head move take the eyes low: 01's 13 s close of Felix bowing over the letter (16.4-19.5, 55-61%), 16's sit close (8.25-8.5, 62%). Levers: `CALM.rest.len` (smaller follows smaller moves), `.smooth` (the follow's easing), EYE_BAND's knee. Next if wanted: Pixar-style motivated moves (a slow push on a story beat) on top of the held frames; check 06, 10, 13 and the side films' motion with cammot.


**Where things are (run 4).**
- R = the clone at `~/code/iabied-musical`; never the Dropbox copy. Run 4's `<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/f357b1fc-1d35-416d-b848-fa0eda5fe374/scratchpad` (run 3's was wiped by a reboot).
- My trees: `R/out/wt-props` :5188 and `R/out/wt-k2` :5190, the two QA halves (finalqa5 checks them out at the commit it QAs); `R/out/wt-kdev` :5192, my dev and commit tree (made in run 4, on origin/main). `R/out/wt-rel` (83b9c6ff, the live release) has no server now. Don't touch out/wtshow, out/wtshow2, out/films-site or :5182/:5183 (the release's builds).
- Batch QA of a commit H: `<M>/pixar-keeper/batch.sh H [extra films]` (01/14 on :5188 and 16/19 on :5190 in parallel, ~25 min when the Mac is busy; then qadiff against the baseline and per-kind counts into `<M>/pixar-keeper/c/H-diff.txt`; `<M>/pixar-keeper/kinds.py <dir> <films>` prints the counts as below).

**The run-4 QA baseline at cf33357e** (the release freeze; 01/14/16/19, every kind, both aspects; `<M>/pixar-keeper/c/cf33357e`). Landscape run | portrait scan, informational kinds out. The builders measure "no new issues" against this:
- book-01: cloth-through 14, face-away 1, foreground 1, framing 2, other-in-single 2, self 1, strobe 3, twin-hands 1 | face-hidden 1, occluder 13, self 1, twin-hands 1
- book-14: cloth-through 6, foreground 1, penetration 3, skin-through 3 | foreground 2, framing 2, occluder 11, penetration 3, twin-hands 1
- book-16: cloth-through 5, face-hidden 1, framing 1, jump 1, occluder 1, other-in-single 1, penetration 7, twin-hands 1 | framing 1, occluder 7, penetration 7, twin-hands 1
- book-19: cloth-through 9, penetration 10, strobe 1, twin-hands 1 | occluder 16, penetration 10
- The items: 01 framing 16.75 (Felix 57%) and 24.0 (June 55%); 01 strobes June's right fingers 57.67 (5.1 px, portrait), 57.17, 39.77; 01 self 36.5 June's forearm into her pelvis 3.4 cm (the sit); 14 skin-through 20.1 and 24.0 (her cuff, seen only from behind) and 17.1; 14 portrait framing 4.75 and 14.0 (OTS eye-lines 50-51%); 16 framing 8.1-8.4 (the sit close, STEADY_BIG's catch-up, kept); 16 jump 6.87 (off screen); laptop grazes (1.0-1.1 cm) in 14/16/19; Felix's tee slivers (cloth-through) everywhere; 19 37.4 Felix's arm 1.3 cm into the phone. Nothing new against run 3's last QA (26ebbc61).

**Done in run 4 (pushed):**
- 041405f0 **EYE_BAND** (look.ts; my item (a), the close eye-line band): close/single/OTS cameras tilt down on a tanh knee only when the subject's steady eyes pass 53% landscape / 48.5% portrait, easing them toward 54.75% / 49.75%; under the knee nothing moves. The eyes are read at their front on the face's surface (`eyeFront`, where qa.ts reads the eye-line; `eyeWorld` is the eyeballs' centres, 2 cm higher on Felix's bowed head: 54% where the visible eyes sat at 57%). Framing on 01/14/16/19/06, both aspects: 01 2 → 1 (left: a 0.1 s nod at 16.72-16.82 in the held frame, posed 57.7% against the steady 53.8%), 14 portrait 2 → 1 (14.0 at 50.0%), 06's bowed close of Felix (25.2-27.1) 61-63% → 56%, 16's sit close unchanged (the camera's catch-up), no cam-jump. finaldiff against cf33357e: 01 land 5 shots and port 14, 14 port 10 (OTS), 16/19/06 none; A/B at full size a barely visible lift (`<M>/pixar-keeper/band/ab.jpg`). A camera move to expect at the next freeze. `&toyeyeband=0` off; `[toy-eyeband]` under `&toycamdebug` prints the steady and posed eye-lines.
- Critic r17's polish items sent with crops: the fist in the lip (01 58.4-59.8) to **pixar-body** (acting: CHIN_REST is body's). A side view (`&toycam=0.50,1.07,0.75,0.52,1.06,-0.02,22`) shows Felix's curled right index fingertip in his lips at 58.4-58.8; clear by 59.2. The QA's hand balls measure it 1.3 cm off the head's blended surface, so no toy-qa item shows it: judge it in that side view. The 06 tee collar spike (16.38-16.88, the window two-shot) to **pixar-body**.

**Builder commits QA'd in run 4** (`<M>/pixar-keeper/c/<hash>-diff.txt`):
- **ee80641e** (acting's 32334f2d PRE_SIT, June's sit takes her weight first; my 041405f0 and ee80641e), 01/14/16/19 both aspects: no new issues. Counts as the baseline but 01 framing 2 → 1 (EYE_BAND), 14 skin-through 3 → 2. Borderline, mine: 14 portrait wide 16.75 Felix's face 20% past the right edge as the wide pans with June's sit (just under the 12% threshold at cf33357e; `<M>/pixar-keeper/n14/cmp.jpg`: in both he leaves the frame there, the pinned wide can't hold both); 16 8.38 June's sit close 56 → 57% (portrait 51%), the camera's catch-up after her longer drop (STEADY_BIG; EYE_BAND reads the steady eyes, which lag a big move). June's other sits (10 42.5-50, 13 4.5-9.5) and Felix's (09 0-4.5, 15 10-14, 04 0-4) match cf33357e item for item (15's self 4.0 → 1.3 cm; 04's close after his sit at 2.5-2.83 is 59-60% eye-line, the same catch-up). Baselines for windows came from `R/out/wt-rel` checked out at cf33357e with vite on :5189 (put it back at 83b9c6ff at the wrap).
- **998c2d76** (acting's GREET_POSE, fires only in 19's dawn), 19 both aspects: no new issues (the glass in front of Felix in the portrait 59.5-60.25 2.1 → 2.8% of the frame).

**Open (mine):**
- (b) The QA can't see a hand at the lips (above: the lips, and the fist's curled fingers, sit outside the QA's solids by about a centimetre). A blended lower-face solid (sculpt-face.ts headExact below the eye sockets) was tried in qa.ts; see the log below for what it found.
- (c) The glass move, on hold (patch in `show-notes/pixar/patches/keeper-glass-move.patch`).

## Run 3's wrap (2026-10-19 ~14:00 UTC; history)

**Where things are.**
- **Repo**: R = the clone at `~/code/iabied-musical`. Never use the Dropbox copy.
- **My worktrees and vite servers**, left running (they cost no usage):
  - `R/out/wt-props` on :5188: the QA tree. `finalqa5.sh` checks it out at the commit it QAs, so commit anything there first.
  - `R/out/wt-k2` on :5190: a second QA and probe tree, made in run 3. Run the QA in two halves, one per server.
  - `R/out/wt-rel` on :5189: the release tree, at the live commit 83b9c6ff. I borrowed it for bisects; always put it back with `git -C R/out/wt-rel checkout -q -f --detach 83b9c6ff`.
- **If a server died**: `cd <tree> && nohup ./node_modules/.bin/vite --port <port> --strictPort --host 127.0.0.1 > ../logs/vite-<port>.log 2>&1 &`.
- **Scratch**: `<M>/pixar-keeper/`; run 3's `<M>` is in docs/progress/pixar.md. On another machine, regenerate what you need with the commands below.
- **Timing**: a full QA of one film, both aspects, takes 12-15 min on this Mac under the builders' load, or 5-7 when idle. `frames.ts` can hang if vite reloads under it: kill it and run again.

**The QA state at HEAD 26ebbc61** (2026-10-19; 01/14/16/19, every kind, both aspects; `<M>/pixar-keeper/c/26ebbc61` holds 01 and 14, `c/26ebbc61-b` holds 16 and 19). Per kind against the run-3 baseline 21f0db2d (`qadiff.py <M>/pixar-keeper/c/21f0db2d <new> <films>`), landscape | portrait:
- book-01:
  - cloth-through 5→14 (Felix's tee through his overshirt, 0.4-0.9 cm slivers as the speaker's torso turns, not visible at full size)
  - face-away 0→1 (36.3, 90°)
  - framing 0→4 (Felix's close eye-line at 57% at 16.75; 55% at 24.0, 61.4 and 63.0)
  - jump 1→0, self 3→1, skin-through 2→0
  - strobe 1→4 (June's right hand: 57.67 at 5.1 px, 57.17 at 3.3 px, 39.77 at 3.5 px)
  - other-in-single 1→2
  - | occluder 10→13, self 3→1
- book-14:
  - cloth-through 0→7 (slivers)
  - head-whip 1→0, strobe 1→0
  - jump 0→1 (15.77, June's elbow 4.1 cm)
  - penetration 1→3 (1 cm laptop grazes)
  - skin-through 1→3 (her cuff, seen only from probes behind her)
  - | framing 0→4 (OTS eye-lines at 50-51% at 4.75 and 14.0; Felix's face cut by the right edge of the wide at 16.9 and 17.9)
  - twin-hands 0→1 (14.4 side step)
- book-16:
  - cloth-through 0→5 (slivers), face-hidden 1→1 (45.5 the rub), framing 1→1 (the sit close, kept)
  - jump 0→1 (6.87 off screen)
  - penetration 2→7 (laptop grazes)
  - self 1→0
  - | penetration 2→7
- book-19:
  - cloth-through 1→9 (Felix's tee slivers; June's top in the cardigan's open front from side probes, informational)
  - face-hidden 1→0, jump 6→0 (the letter hold), skin-through 1→0, twin-pose 2→0
  - penetration 5→10 (laptop grazes)
  - strobe 0→1 (57.17 at 3.4 px)
  - | occluder 10→16, penetration 5→10
- Also at HEAD:
  - **06** (279f86e9): Felix's head-whips at 6.87-7.1 (21 rad/s, on screen) and 8.93-9.13 (off screen) are pre-existing. Felix's bowed close at 25.2-27.1 (eye-line 61-63%) is the pose. June's hand is 2.9 cm into her head at 23.2.
  - **12** (279f86e9): Felix's hand is 2.2 cm into the table at 1.38; the tongue is 1.5 mm through the chin at 13.8.
  - The fixer's release sweep (02, 10, 13, 15, 05, 09, 17, 18, 11, 03, …) is in pixar-fixer.md.

**Open, per owner.** All have been sent with crops.
- **pixar-acting**:
  - 01 57.67: June's right-hand strobe, 5.1 px (portrait), the worst polish item at HEAD. Also 57.17 (3.3-3.4 px, 01 and 19) and 39.77 (3.5 px).
  - 14 15.77: June's elbow steps 4.1 cm.
  - 14 16.9 and 17.9: Felix's face cut in the portrait wide (a listener pose or chin rest).
  - 19 61.4: Felix's face cut in the portrait wide.
  - 14 32.62: June's own hand covers 22% of her face.
  - 06 23.2: June's hand 2.9 cm into her head.
  - 16 45.5: face-hidden on the rub. e1262be0 puts it on an arc; check it.
  - Twin-pose 19 0-1.6 is gone at HEAD.
- **pixar-body**: Felix's tee-through-overshirt slivers in 01/16/19/14 (0.4-0.9 cm, informational).
- **pixar-fixer**: what's in pixar-fixer.md (06's whips, 10's accepted 9:16 cheat at 32.1).
- **Mine (keeper)**:
  - (a) **Landscape close eye-lines at the band's edge** now that the speaker's torso moves the head 2-5 cm: 01 at 16.75 (57%), 24.0, 61.4 and 63.0 (55%), and the 16 sit close (57%, kept). The levers:
    - STEADY_TALK's vertical follow (`d1y`, 1 cm now; `&toysteadytalk=0.4,0.03,0.07,0,0.005` to try);
    - or the closes' base eye-line a little higher.
    - Check with `toy-qa --kinds framing` on 01/14/16/19/06, both aspects.
  - (b) The QA can't see the 'mouth' pocket through the jaw's underside from below.
  - (c) **The glass move, on hold at body's request**: PROP_REST.glass → [0.36, T, 0.31] so CUP_REST's hand reaches it. It puts Felix's fingers 1-4 cm into the glass in 11 films until acting re-aims the pickup and put-down. The patch is `<M>/pixar-keeper/glass/glass-move.patch`; the props scan is `glass/scan.sh <port> <tag>`.

**How I worked in run 3.**
- **Batch QA** at origin/main's HEAD every 40-60 min: 01/14 on :5188, 16/19 on :5190.
  - `REPO=R WT=R/out/wt-props PORT=5188 TOYQA_OUT=<M>/pixar-keeper CROPS=8 bash R/tools/toyqa/finalqa5.sh <H> <M>/pixar-keeper/c/<H> book-01 book-14`, and `WT=R/out/wt-k2 PORT=5190 … c/<H>-b book-16 book-19`.
  - Then `qadiff.py` against the previous batch.
- **Bisect anything new** in out/wt-rel with toy-qa `--kinds <k> --jump land --from A --to B` at each commit. See `<M>/pixar-keeper/bis/t3.sh`, `t2.sh`, `t08.sh`: they check out wt-rel at a commit, run a window and print the worst. Put wt-rel back at 83b9c6ff afterwards.
- **Pops**: `<M>/pixar-keeper/pops/scan.sh <tree> <port> <out> <films…>` sweeps every film for jump, head-whip, snap and strobe in both aspects. It caught 13's and 18's head spins and 08's spin from run 2's d7b3eaee, all fixed now.

**The freeze tooling (checked on this machine, run 3).**
- `R/out/wt-rel` is at 83b9c6ff with vite on :5189. The second QA server is :5190 (`R/out/wt-k2`).
- `preflight.sh` passes. `readback.sh` of 13 at its release commit reproduces its plans and masters. `genapproved.py --check` reports no change (463 plans, 150 masters, 36 films).
- `finaldiff.sh` and `pinsweep.sh` both ran on 13 against itself with 0 moved (about 2 min a film).
- Expected camera moves at the freeze: STEADY_TALK (every close's and single's aim; 29f62b08, 8d4f616a), the earring re-pin of 01's portrait single (ca83092b), and the close-up light (2b5bf83a, a377b446).
- **The release recipe's first commands** ("The release recipe" below):
  1. `bash R/tools/toyqa/preflight.sh R/out/wt-props 5188`
  2. Then the full QA of the frozen commit F on every film, in two halves:
     - `REPO=R WT=R/out/wt-props PORT=5188 TOYQA_OUT=<out> CROPS=6 bash R/tools/toyqa/finalqa5.sh <F> <out>/c/<F> book-00 book-01 … book-10`
     - `WT=R/out/wt-k2 PORT=5190` with `<out>/c/<F>-b book-11 … book-20 book-09b <sides…>`
  3. Then `SHOTS=R/out/wt-props zsh R/tools/toycam/pinsweep.sh <out>/ps R/out/wt-rel 5189 http://127.0.0.1:5188`, and judge every moved shot at full size.

## Run 3's log (2026-10-19)

(the run's working notes, newest last within each part)


**Where things are (run 3):** the repo is the clone at `~/code/iabied-musical` (R), never the Dropbox copy. My QA worktree is `R/out/wt-props` with vite on :5188 (finalqa5 checks it out at the commit it QAs: commit or copy out anything uncommitted there first). The release worktree `R/out/wt-rel` sits at the live commit 83b9c6ff with vite on :5189 (I also borrow it as a second HEAD server for probes; put it back with `git -C R/out/wt-rel checkout -q -f --detach 83b9c6ff`). Scratch `<M>/pixar-keeper/` (run 3's `<M>` is in docs/progress/pixar.md). This Mac: a full QA of 01/14/16/19, both aspects, takes about 45 min on one job.

**Next jobs, in order:**
1. **Re-QA every builder commit** in batches at origin/main's HEAD (01/14/16/19 plus the scenes a commit touches), `qadiff.py <M>/pixar-keeper/c/21f0db2d <new> <films>` against the run-3 baseline below, new items to the owner with a crop; bisect only what's new.
2. **Critic r10's polish items still open:** none of mine (below: the snaps cleared, Okafor fine, the switch passes, the close light judged on 02/05/13/15/17/18).
3. **The freeze** ("The release recipe" below); the tooling is checked on this machine (below).

**The QA baseline at 21f0db2d** (run 3's; the code of d61c6ef9; 01/14/16/19, every kind, both aspects; `<M>/pixar-keeper/c/21f0db2d`). Landscape run | portrait scan, informational kinds out. The builders measure "no new issues" against this:
- book-01: cloth-through 5, foreground 1, jump 1 (off screen), other-in-single 1, self 3, skin-through 2, strobe 1, twin-hands 1 | occluder 10, self 3, twin-hands 1
- book-14: foreground 2, head-whip 1, penetration 1, skin-through 1, strobe 1 | foreground 1, occluder 8, penetration 1
- book-16: face-hidden 1, framing 1, penetration 2, self 1, twin-hands 1 | face-hidden 1, framing 1, occluder 7, penetration 2, self 1, twin-hands 1
- book-19: cloth-through 1, face-hidden 1 (Ada's eye rub, accepted), jump 6, penetration 5, skin-through 1, twin-hands 1, twin-pose 2 | occluder 10, penetration 5, twin-pose 2

Against a3d9f7ad's counts (by hand; that run was on the other Mac): gone, the 57.03 finger strobes (acting's f50e6bf5), 19's self and strobe, 16's cloth sliver, two of 19's cloth items. New, all minor: 01 59.6 (portrait) June's right hand 1.7 cm through her cardigan's front panel as it passes; 01 cloth slivers 0.2-0.7 cm (42-47, 95.6); 14 20.2 her left wrist 4.1 cm into the cuff, seen only from a probe behind her; 14 15.57 a head-whip of 0.8 deg inside one frame (9.0 rad/s, at the limit); occluder counts up (the glass and carton in front of Felix). Still open at the baseline: 01 96.0-96.3 and 19 60.7-62.2 June's hand 5.6 cm into her cardigan (19's fixed by acting's a7b469c5), 19 37.1 Felix's wrist pop with the letter.

**Done in run 3 (pushed):**
- **63d40130 checked at full size** (12 fps strips of 16 6.0-7.2, both aspects, and a 30 fps `[toy-close]` scan, `<M>/pixar-keeper/swing/`): the key crosses June's face over 6.43-6.70, at most 0.27 of the key's view x a frame (landscape; 0.22 portrait), no one-frame change; it reads as part of her head turn, not a light moving, so STEADY's window stays (no widening to STEADY_BIG's).
- **Critic r10's two possible snaps cleared** (QA and a 30 fps pose probe, `tools/toycast/posejump.mts --step 0.0333 --lim 0`): 16 30.92→31.00 is Felix's left hand retracting eased over 30.87-31.17 (peak 4.5 cm a frame); 14 0.68→0.77 is June's left hand eased 0.60-0.93 (peak 4.3 cm a frame). Neither has a jump or snap item.
- **Okafor's parity under the close light** (skinpar, 10's OTS/singles 3-28.5, both aspects): his lit cheek 0.399 with the close light, 0.415 without (-4%), hue 24.7 vs 24.1: the same person (his two-shot in the hall at 15.5 reads 0.31-0.34 either way, another light). His first OTS moment at 3.0 is the shot's most modelled (far/lit 0.56; 0.42 lit cheek by 5.0 as his head turns).
- **The close light across a lamp switch** (10's 42.62 `now wide` changed to `now close JUNE` in a scratch tree, 42.4-47.2 both aspects, 30 fps): the close light's part fades with the lamp's eased level (11.7 → 8.2 → 4.7 → 2.1 grey levels over the click's frames), no pop of its own. It found a pre-existing step instead, fixed in **e0d54769**: the skin's lamp light (the made-up key, fill and bounce) read the lamp prop, which turns off CORD.click (0.1 s) before the light goes, so in 10's shipped switch-off wide both faces went 15% darker three frames before the room (45.47-45.57). Now the look counts the lamp on until the set's eased level leaves 1. Only that window changes (10 45.47-45.57; 13's switch-on was keyed to the click already). In the test, a close on the back of June's head at the wall also showed the rim lighting the wall in front of her (the frame 22% brighter with the close light): no shipped close is framed like that, but a close whose subject faces a near wall would.
- **The close light at full size on 02, 05, 13, 15, 17, 18** (on/off pairs and skinpar, `<M>/pixar-keeper/closelight/`; 20 is one establish, no face shots): the modelling reads (a warm terminator, the hair parted from the wall); 02 Felix 1.08x June (1.13 off), 13 0.93x (1.02), 15 1.00x (1.18), 18 0.99x across Felix's single (one profile moment at 53.5 reads 0.29 on his shadow side). **05's Felix OTS at the counter (1.7-10.5) is 0.80-0.83x June** (0.84x without the close light: a pre-existing shortfall at that spot, which the close key's turn deepens; June's 05 closes 0.39 on, 0.45 off). Tried: keeping the deficit's share of the made-up key on EXPOSE's side (`CLOSE_LIGHT.key.deficit`, patch `<M>/pixar-keeper/def/deficit-proto.patch`): 05 Felix 0.90x, Okafor's 3.0 0.42, but 10's door close of Felix (35.5) went flat (far/lit 0.57 → 1.00) and Okafor lost his forehead's modelling: dropped. Tried: easing the direct cut by the lamp's share (`<M>/pixar-keeper/share/share-proto.patch`): it moved 01 15 and 16 8 (+15-22%) and not 18: dropped. Then **59527330** (the director's go): the freezer spot (`freezer-handle`, where Felix stands through 05) got an open and a shut gain like the front door's latch spot, `FREEZER_OPEN_GAIN` 0.98 open, 0.85 shut (the stove beside it, 14's kettle, keeps 0.85): 05's Felix 0.90x June (8 samples 2.5-41); a 2 fps pixel sweep of 05 moved only his shots with the freezer open (0.12-0.54 px mean, cameras held), finaldiff 01/14/16 0.00 px. (The spot gains combine as the max of those over 1 and then the min of those under 1, in the table's order: at the freezer the door spot's 1.87 is under the freezer's cap, so an open gain over 1 jumps to the door's 1.87: keep it at or under 1.)
- **The freeze tooling on this machine:** `R/out/wt-rel` at 83b9c6ff with vite on :5189; preflight all OK; readback.sh of 13 at its release commit 3aeb7edf reproduces its plans and masters exactly (shots.txt differs only by the `push` column the older director lacks), `genapproved.py --check` unchanged (463 plans, 150 masters, 36 films); finaldiff.sh 13 against itself 0/80 moved per aspect (2 min 20 s); pinsweep.sh 13 against itself 0/100 per aspect (2 min). Nothing re-pinned.

**Critic r11's items for me (done, pushed):**
- **29f62b08 STEADY_TALK**: the close/single camera was cancelling the talking head (STEADY σ 0.08 s on the posed head and eyes re-centred almost all of its travel: 01 39.8-42.1, the head 6 cm across, 1.3% of the frame's width). Now the camera follows a slow average (σ 0.4 s) and STEADY's quick follow only past a soft 3 → 7 cm dead zone: 01 4.9% (portrait 2.5 → 10.4%), 19 50.9-53.0 1.4 → 3.4% (2.5 → 7.4%); no new framing, cam-jump or cam-overspeed items on 01/14/16/19, both aspects (`<M>/pixar-keeper/talk/`; `talk/proj.py` projects the head on the frame from `&toycamsub`). It moves every close's and single's camera a little: expected at the freeze's finaldiff. Then **8d4f616a**: up and down it follows past 1 cm (d0y 0, d1y 0.01): held vertically, the head's and torso's accents carried Felix's eye-line to 55-57% in 01's close (13.38, 16.75; the band's edge is 55%); now no framing item it adds on 01/14/16/19/06, and 01's close keeps 4.4% (portrait 9.3%) of travel across.
- **0a65b69e BOX_PLANT**: the snake plant in June's box at the far side, leaning 0.3 rad away: its leaves no longer cover her mouth and chin at 01 3.1-3.5 (establish both aspects, the pack's walk), clear of Felix's face at 4.5-5.3 (`<M>/pixar-keeper/plant/`).
- **ca83092b** 01's portrait single of Felix (81.45) re-pinned ang -0.88 → -0.83: the door handle behind his ear (an earring, 83.38-83.71) now clear; the read-back's plan edited to match (`genapproved.py --check` unchanged).
- The kettle's readable still in the pack's free cam: 14 at 0.95 s (or 1.25), told to the director.
- **6957d9ad, the QA's own chair**: the penetration check skipped a person's own chair from the start of the walk to it to the end of getting up, so June's legs through her slid-out chair (01 36.95-37.20) never showed. Now the whole chair counts on the walk, and while sitting only the body, thighs and upper arms may meet it (the backrest's tips wrap to the elbows). Found and sent to acting: Felix's sit paths (04, 09 1.63-1.75; 10 47.6-48.0; 15 11.6-11.8; shins 5.8-7.4 cm), June's in 13 (6.25-6.5, 4.4 cm), hands 1.7-2.3 cm into seats (01 38.3, 09 2.75, 10 47.9/48.9, 13 7.4/52.3, 14 16.9, 15 12.75, 16 8.3). The baseline counts above gain one such hand item in 01, 14 and 16.

**Since b631fb53 (2026-10-19 early hours):**
- **A pop sweep of every night film** (jump, head-whip, snap, strobe; both aspects) at 1b1b8f6b, then bisects in out/wt-rel (`<M>/pixar-keeper/bis/t3.sh`, `t2.sh`, `t08.sh`: toy-qa `--kinds head-whip,snap --jump land` on a window at each commit): 14 14.53 June's 135° head turn → the fixer's fcd9fb13 (reverted in b7aa07a7); 13 0.5-5.2 June's head spin on the walk to the switch (3,600+ rad/s) → acting's fb2da77e (fixed in 2acacdc5); 18 51.1-51.5 Felix's spin → fcd9fb13 (gone with the revert); 17 34.30 Felix's wrist snap 18.5 px → body's 13d9bf54 (fixed in d2d99081); 01 97.83 Felix's finger snap → body's 951ff924 (fixed in 13d9bf54); **08 13.5-13.93 Felix's head spin (~1,200 rad/s), not in the live release, from run 2's acting d7b3eaee** (bisected over 221 commits; with acting: a release blocker for 08). Pre-existing and smaller: 06 Felix 6.87-7.1 (21 rad/s) and 8.93-9.13 (off screen); 10 33.77 Felix 13 rad/s and 32.13 (the fixer's accepted 9:16 cheat); 11 44.3 a 6 px phone/finger snap; 13 2.3-3.3 June 12-56 rad/s.
- **22e5d64b QA_TOL.head 0.008** (was a bare 0.012): a hand into its own cranium is reported past 1.8 cm; critic r15's 16 rub (Felix's fingers 1.6-1.9 cm into his forehead at 45.6, 45.9-46.0) shows now; Ada's accepted eye rub (1.7 cm) doesn't; 06 23.2 June's hand in her hair 2.9 cm (acting).
- **The glass move** (body's request, PROP_REST.glass → [0.36, T, 0.31] so CUP_REST's hand reaches it): tested, **not landed** (body asked to hold): with the glass in reach CUP_REST put Felix's left fingers 1-4 cm into it in 11 films (visible through the glass; 01 88.5 4.3 cm), though 04's run of his right arm into the table went away. The patch is `<M>/pixar-keeper/glass/glass-move.patch`; the props/contact scan is `glass/scan.sh <port> <tag>`.
- Critic r15: Felix's olive tee and navy overshirt in 06 and 12 are the dark kitchen's light, identical at the live release (`<M>/pixar-keeper/tee/cmp.jpg`). Critic r14's jeans block was the bake (gone at cb20f6fa, checked in the pack's free cam).
- QA batches since: 82e8b4e6, 759d3522 (01/14/16/19, both aspects): nothing new but 1 cm laptop grazes (the accepted class), a 3.0 px finger strobe at 01 57.67, slivers.

**The QA of HEAD b631fb53** (2026-10-19 ~01:00 UTC-7; 01/14/16/19, every kind, both aspects; `<M>/pixar-keeper/c/b631fb53` and `c/b631fb53-b`), against the run-3 baseline (21f0db2d → b631fb53), landscape | portrait:
- book-01: cloth-through 5→0, face-away 0→1 (36.3, 91°, walking), jump 1→2 (off screen), self 3→1, skin-through 2→1 (a 0.6 cm crack), snap 0→1 (97.83 Felix's left fingers 8.5 px: body's 951ff924, sent), strobe 1→0 | occluder 10→12, self 3→1
- book-14: face-hidden 0→1 (32.62 June's own hand, acting), head-whip 1→0, skin-through 1→2 (20.1 and 24.0, her cuff seen only from a probe behind her), strobe 1→0 | framing 0→2 (the OTS eye-lines at 50-51%, the poses), twin-hands 0→1 (14.4 the side step)
- book-16: face-hidden 1→0, jump 0→1 (6.87 off screen), self 1→0 | framing as before (the sit close, kept)
- book-19: jump 6→0 (the letter hold, dd62681f), skin-through 1→0 | framing 0→1 (61.4 Felix's face cut in the portrait wide, acting); the top in the cardigan's open front from side probes (cloth-through, informational, body agrees)
06 and 12 at 279f86e9 (no run-3 baseline): 06 Felix's head-whips at 6.87-7.10 (on screen, 16-21 rad/s) and 8.9-9.13 (off), his bowed close 25.2-27.1 at 61-63% eye-line (the pose), his hand 1.3 cm into the radiator; 12 Felix's hand 2.2 cm into the table at 1.38 (the fixer), the tongue 1.5 mm through the chin at 13.8 (face).

**Commits QA'd in run 3:** in batches at ca83092b, b6254712, 343476fe, 7d09ecad, 2150d6bf, b631fb53 (each against the one before; items to their owners as found; the 01 97.83 snap bisected to 951ff924 with `toy-qa --kinds snap,jump --jump land` at each commit in out/wt-rel). Earlier: a7f8a577 (acting's d4b77b52, a7b469c5, b1281dbc, a7f8a577; `<M>/pixar-keeper/c/a7f8a577`): no new issues (and f0370d81, the batch through acting's chair gap 1b799f62 and face's 098cc574: one new, 14 14.38-15.62 June's hands mirrored 1.2 s on the side step; 01 self 3 → 1, its jump and 14's head-whip gone). Cleared: 01 96.0-96.3 and 19 60.7-62.2 June's hand in her cardigan (the must-fixes), the strobes at 01 102.63 and 14 31.83, 01 59.6. New, trivial: 01 57.6 a 0.3 cm crack, 16 43.8 a 0.2 cm sliver, 14 14.00 June's eye-line at 50% in a portrait OTS (the band's edge), occluders +1.

## Run 2's second window (wrapped 2026-10-18 ~22:50 UTC)

**Next jobs, in order:**
1. **Set up** (any machine): "The release recipe" steps 0-1 (`tools/toyqa/preflight.sh`, the QA worktree `out/wt-props` and its vite on :5188). The QA and camera scripts find Node 22 and a numpy+Pillow Python themselves (`tools/toyqa/env.sh`, f02ce257).
2. **Check 63d40130 at full size** (the close key's side swings, not jumps): a 12 fps strip of 16 6.0-7.2 in both aspects (`render/render.ts --video book-16 --from 6.0 --to 7.2 …`, then `ffmpeg -vf "fps=12,scale=480:-1,tile=6x4"`); the key and the rim should cross her face over 6.40-6.77 with no one-frame change. The scans behind it are on this Mac only (`<M>/pixar-keeper/flip/`, `band2/`): before, the `[toy-close]` key's view x went -0.49 → +0.59 in one frame at 6.53-6.57; after, at most 0.22 a frame. If the swing reads as a light moving, widen it: average over STEADY_BIG's window (σ 0.22 s, in steadyHeads' second loop) instead of STEADY's (σ 0.08 s).
3. **The QA of HEAD** ("Not checked at the wrap" below: f50e6bf5, 3f25bac0 and the builders' wrap commits were never QA'd), then **re-QA every builder commit** (the scenes it touches plus 01/14/16/19), new items to the owner with a crop within the hour. Open items at the wrap are below.
3b. **The close light across a lamp switch, and Okafor's parity under it** (below: not done; the method is written out).
4. **The close-up light across the show** (`CLOSE_LIGHT` in look.ts): judge it at full size on the films not yet looked at (02, 05, 13, 15, 17, 18, 20, the sides), and read the next critic's appeal row. Levers: `direct`/`key.k` (keep the lit cheek: skinpar.mts + skinpar.py's far/lit column), `rim.i` and `&toycloserim=w,h,dist`, `PENDANT_SHADOW.close`.
5. **The QA gap still open:** the 'mouth' pocket through the jaw's underside from below (r6) isn't something the face pass sees.
6. **At the freeze:** "The release recipe" below. The pins round-trip (199b3f47): `genapproved.py --check` says unchanged.

**Done in run 2's second window (pushed):**
- 63d40130 **the close key's side swings instead of jumping** (the one non-cut light pop in the shipped films, a regression from run 2's close light: in 16's sitting close of June the key and the rim jumped to the other side of her face between 6.53 and 6.57). The side (look.ts lightCast, `closeSide`) is now the lamp's side of the lens averaged over the subject's posed eyes in the camera's STEADY window with its weights (`steadyEyes`, collected in steadyHeads): 16 swings across 6.40-6.77, at most 0.22 of the key's view x a frame in both aspects; a head that stays on one side keeps it whole (01's face shots: the key's world direction as before, within 0.05; none of 01's face shots has the lamp's line inside it). Tried and dropped first: the side once per shot from the Blocking's head at mid-shot (a new flip in 01 at 15.1, and 01's OTS June 5.3-9.2 keyed from the other side); a smoothstep across a band of the lamp's view x (it moved 01's closes, whose lamp sits at view x 0.03-0.15 all shot). A scan of every face shot of 01/14/16/19/10/02/12/06 at 4 fps (the `[toy-close]` line, `&toycamdebug`, now with `bulb x`) found the 16 flip and no other.
- a377b446 **the close-up rim lights the head, not the room** (critic r9's must-fix 3, the 14 kettle pack moment's pop at 1.70). The rim (`rimLight`) is a real RectAreaLight and three.js has no light linking: at 1.1 m with a 0.5 m panel it lit the table, the floor and the near wall in every face shot (a warm, unmotivated haze; under the pack's fixed free cam the frame brightened 25% at the cut to Felix's OTS, and with `&toyclose=0.5,0.45,0`, the rim off, not at all). Now `dist` 0.55, `w`/`h` 0.25: the same solid angle at the head, about a quarter of the spill. Face shots 1.4-5.4% darker overall, faces and the hair's rim as before (A/B at full size: 01 84, 106, 93.3 portrait; 14 2.5, 28; 16 8 portrait; 19 54 portrait; 10 10.4; `<M>/pixar-keeper/rim/`). Also: a forced or free camera (`&toycam`) keeps one light and aperture across the film's cuts (no close-up light, no face-shot pendant softness, the wide's aperture), so the gauntlet's free-cam moments are lit as wides. Not yet run: a finaldiff-style pixel sweep of whole films for this light change (only the eight shots above were judged).
- 62ee14ee **the white smear off the table edge** (critic r9's must-fix 2: 01 58.4 listens, 01 90.6, 16 24.0 wides): the lamp's caustic decal beside Felix's glass (set.ts glassLight) sat past the table's front edge, in the air, at the glass's rest spot. `CAUSTIC` keeps it on the flat of the top, squeezed and fainter where the room past the foot is short, gone where it doesn't fit (so, at the rest spot, gone). A/B at full size: only the smear's pixels changed.
- f02ce257 the freeze tools on any machine: `tools/toyqa/env.sh` (Node 22 from `NODE_BIN` or nvm's newest v22; `PY` the first python with numpy and Pillow; `toyqa_wt` links a worktree's node_modules and models), sourced by finalqa5, regsweep, finaldiff, readback and pinsweep (port 5188 by default); `tools/toyqa/preflight.sh [<worktree> <port>]` checks a machine (OK/FAIL lines). Tested on a bare PATH: preflight all OK, finaldiff 13 against itself 0/100 moved. (The director made render/show-release.sh, scene.sh and tools/gauntlet/pack.sh take Node the same way, 0afe038e.)
- 199b3f47 the pins round-trip: 14's establish re-pin (afddeb2e, a hand edit in look-approved.ts) is in `readback/book-14/masters.jsonl`, so a re-pin with genapproved.py no longer reverts it; released.json's `live` is 83b9c6ff for all 36 films (every film was re-released there 2026-10-12/13), so pinsweep.sh checks against what's live.

**The QA of a3d9f7ad** (01/14/16/19, both aspects; `<M>/pixar-keeper/c/a3d9f7ad`) against the 747b476a baseline: nothing new but minor finger strobes. skin-through 4/5/1/3 → 0/1/0/1 (acting's 300c07fd), cloth-through 19 5 → 3, strobe 16 1 → 0, 14's twins gone. Per kind (landscape run | portrait scan, informational kinds out):
- book-01: cloth-through 2, foreground 1, jump 1 (off screen), other-in-single 1, self 3, strobe 2, twin-hands 1 | occluder 7, self 3, twin-hands 1
- book-14: foreground 2, penetration 1, skin-through 1, strobe 1 | foreground 1, occluder 8, penetration 1
- book-16: cloth-through 1, face-hidden 1, framing 1, penetration 2, self 1, twin-hands 1 | face-hidden 1, framing 1, occluder 8, penetration 2, self 1, twin-hands 1
- book-19: cloth-through 3, face-hidden 1 (Ada's eye rub: accepted by the director, 2026-10-18), jump 6, penetration 5, self 1, skin-through 1, strobe 1, twin-hands 1, twin-pose 2 | occluder 8, penetration 5, self 1, twin-pose 2

**Not checked at the wrap:** the QA of HEAD after a3d9f7ad (acting's f50e6bf5, the lean-back hand over the table edge aimed at the 57.03 strobes; body's 3f25bac0, the thumb from the palm's side; my 62ee14ee, a377b446) was started twice and stopped for the critic's must-fixes and the wrap. Run it first: 01/14/16/19, both aspects, against the a3d9f7ad counts above (`tools/toyqa/qadiff.py <a3d9f7ad dir> <new dir> <films>`); `<M>/pixar-keeper/c/a3d9f7ad` is on this Mac only, so on another machine compare the counts by hand or run a3d9f7ad too.

**Open per owner at the wrap** (sent with crops):
- **pixar-acting:** June's right fingers strobe 3.2-3.7 px (portrait) as her hand drops off the table edge (01 57.03 and 102.63, 19 57.03; f50e6bf5 aimed at 57.03), and 14 31.83 3.4 px at the laptop; 19 61.7-62.2 her right hand 5.6 cm into her cardigan at the hip in the wide (4.6 at e35dfe79); 14 24.00 her left hand 2.5 cm (a crack); 19 61.0-63.6 Ada's hands hanging mirrored 2.6 s (twin-hands); 19 37.1 Felix's wrist pops 7.9 cm with the letter and the letter drops 2.6 cm at 37.5; twin-pose 19 0-1.6, 16-17.25; 19 50.62 June's hands through each other 1.1 cm.
- **pixar-body:** 19 18.8 June's top through her cardigan 7.4 cm (portrait; it reads as the top in the cardigan's opening, likely a crack); cloth slivers 0.7 cm (01, 19 60.6-62.1).
- **Critic r9's other polish items** (critic-r9.md): June's legs through the chair (01 36.95-37.20; acting or body), the sleeve through the kettle (14 0.77-1.35), the arm in the face (14 0.10-0.68), June's profile eye a grey lens in OTS (face).

**The close light across a lamp switch, and Okafor's and Ada's parity under it: not done** (queued twice, dropped for the critic's must-fixes). What's known: no shipped film has a close across a switch (10's switch-off is in a wide, 42.62-46.64, then an OTS on Felix and the close on June from 48.34, after the lamp's 0.8 s fade; 13's switch-on is in the establish). The test: in a scratch worktree, change 10's timing event `now wide` at 42.62 to `now close JUNE` (public/show/timing/book-10.json; vite reloads the page on the change, so wait ~25 s before rendering), render 42.4-47.2 at 1280x720 in both aspects, and look at 12 fps around the click (`set.lampNow` should take the close light down with the lamp's eased level, no pop). Ada is never the subject of a face shot (01-20), so the close light never lights her: her parity is the wide's (19 60.5-63.7, beside Felix's OTS at 57.3-60.5). Okafor is the subject of 10's OTS/singles at 1.7-29.4: check his lit cheek in them with and without `&toyclose=0` (skinpar.mts), so the close light keeps him the same person as in the two-shot at 14.9.

**Left running at the wrap:** nothing (my queue runner and the vite on :5188 are stopped; out/wt-props is detached at a377b446, clean but for untracked Dropbox conflicted copies and the node_modules/assets links).

## Run 2's first window (wrapped 2026-10-18 ~19:35 UTC)

**Per-kind counts at e35dfe79** (landscape run | portrait scan, informational kinds out):
- book-01: cloth-through 2, foreground 1, jump 1 (off screen), other-in-single 1, self 3, skin-through 2, strobe 1, twin-hands 1 | occluder 7, self 3, twin-hands 1
- book-14: foreground 2, jump 1 (off screen), penetration 1, skin-through 5 | foreground 1, occluder 8, penetration 1
- book-16: cloth-through 2, face-hidden 1, framing 1, jump 1 (off screen), penetration 2, self 1, twin-hands 1 | face-hidden 1, framing 1, occluder 8, penetration 2, self 1, twin-hands 1
- book-19: cloth-through 3, face-hidden 1 (Ada's eye rub), jump 8, penetration 5, self 1, skin-through 5, strobe 2, twin-hands 1, twin-pose 2 | occluder 8, penetration 5, self 1, twin-pose 2
- 14's June-hands-in-cardigan items at e35dfe79 (16.30, 9.80, 13.40) were cleared by acting's 300c07fd (a3d9f7ad: 14 skin-through 1, 24.00 only); the 622687c2 bisect is moot.

## Run 2's start (2026-10-18 17:15 UTC)

**The QA baseline at HEAD 747b476a** (the code of 8144f0fd; every kind, both aspects; landscape run | portrait scan, informational kinds out: cut-jump, overspeed, cam-overspeed). Every builder measures "no new issues" against this:
- book-01: cloth-through 2, foreground 1, jump 1 (off screen), other-in-single 1, self 3, skin-through 4, strobe 1, twin-hands 1 | occluder 8, self 3, twin-hands 1
- book-14: foreground 2, penetration 1, skin-through 5, twin-hands 1 | foreground 1, occluder 8, penetration 1, twin-hands 1, twin-pose 1. **head-whip 0 and jump 0** (8 and 4 at d4f17561: acting's 445bf0ba and the fixer's 26244a87 cleared every 14 head snap)
- book-16: cloth-through 1, face-hidden 1 (the rub), framing 1 (STEADY_BIG's catch-up, kept), penetration 2, self 1, skin-through 1, strobe 1 | face-hidden 1, framing 1, occluder 7, penetration 2, self 1, twin-hands 1
- book-19: cloth-through 5, jump 6, penetration 5, self 1, skin-through 3, strobe 2, twin-hands 1, twin-pose 2 | occluder 7, penetration 5, self 1, twin-pose 2

New at 747b476a against b10daa5b (my last run's final QA): June's hands through her cardigan (01 36.3, 39.7 portrait; 95.8-96.3 worse, 1.7 → 4.4 cm; 14 1.5, 9.2-9.4, 12.9, 14.4-14.6, 16.3): pixar-body's d088b69f (the sleeve's rib cuff) fixes most (their QA: 01 4 → 2, 14 5 → 2); June's right fingers strobe 3.0-3.4 px (01 57.07 portrait, 19 57.07 portrait and 62.80), minor, sent to acting. Gone since b10daa5b: 14's Felix arm through his overshirt (5.7 cm), 16 cloth-through 5 → 1, 16 skin-through 3 → 1, 19 skin-through 5 → 3.

**Bisected (run 2), sent to the owners:** the leftovers at 747b476a that pixar-body's d088b69f (June's rib cuff) doesn't fix all come from acting's d7b3eaee (the walk's look-back release), clean at b10daa5b: 01 95.8-96.3 June's right hand 4.4 cm into her cardigan front as it drops to her lap; 14 12.9-13.4 her left hand 3.8 cm into the hem at the stove; 01 57.07 her right fingers strobe 3.0 px (portrait). Method: `toy-qa.ts --kinds <k> --from A --to B --crops 2` at each commit of the range, in out/wt-props (a few minutes a commit for a 1-4 s window).

**Done in run 2 (pushed):**
- 44de0846 the close-up rim as a warm 0.5 m area light (`rimLight`), not a spot (the director: its gloss was a hard white line on June's hair, 19 54); and the lamp-level hook (`set.lampNow` in set.ts, read by look.ts `lightCast`), committed at the wrap.
- 2b5bf83a **the close-up light** (`CLOSE_LIGHT`, look.ts; critic r8's "face lighting"; rubric 1 and 10). In a close, single or OTS with the lamp on, the subject's skin takes `direct` 0.5 of the lamp's direct light, a camera-relative key on the skin (`setKey`, the EXPOSE channel) gives it back from the lamp's side of the lens (`lead` 0.5 rad past the face's own turn toward it, min 0.6, max 1.25, `pitch` 0.35, `k` 0.45 × the face's lamp level), a rim (since 2b5bf83a's follow-up: `rimLight`, a warm 0.5 x 0.5 m area light at luminance 35, 1.1 m behind the head, 0.5 rad off straight behind on the side away from the key; as a spot its clearcoat gloss drew a hard white line along June's hair that clipped, 19 54 portrait, the director) parts the hair from the wall, and catch1 follows the key. set.ts `PENDANT_SHADOW.close` 20 → 45: r8's split face (01 93.27 portrait, Felix bowed over the glass) was the hair's pendant shadow (gone with `&toyhide=hair` and `&toylight=pendant:0`; VSM's light-bleeding cut keeps an edge hard until the blur is wide). Skin parity (skinpar, 01/14/16/19 closes, both aspects; 747b476a → with the light): lit cheeks within ~10%, 01 Felix 0.89 → 0.94× June, 19 1.20 → 1.00×, hue 17.6-20.5 → 20.9-22.8; far/lit cheek 19 54 1.00 → 0.70, 01 106 0.91 → 0.78, 14 28 0.86 → 0.77, 16 0.8 → 0.7, 06 16.9 0.71 → 0.49. Tried: the key from the side the face turns to (01 15 went flat, 0.53 → 0.90: it fought the lamp); `k` 0.9 with `direct` 0.6 (cheeks +50%, pale); rim 40 (a hard white streak on June's hair) and 16-20 (still a streak). A/B: `&toyclose=0`, `&toyclose=direct,k,rim`, `&toyclosedir=lead,pitch`.
- ff8deb5c skinpar.py prints each face's far cheek over its lit cheek (the modelling).

## The release recipe (any machine; the director decides the freeze)

Nothing here needs this machine's scratch. `R` = the repo. Needs: Node 22 (nvm), a Python with numpy and Pillow, ffmpeg, Playwright's Chrome for Testing (render/browser.ts launches the 'chromium' channel, never the user's Chrome: `npx playwright-core install --no-shell chromium` once per machine; `tools/dev/cft.sh <tree>` after checking out a commit from before 2026-10-21). The QA and camera scripts source `tools/toyqa/env.sh`, which finds Node 22 (`NODE_BIN=<folder with node>`, else nvm's newest v22) and `PY` (the first of python3.11/3.12/3.13/3.10/python3 with numpy and PIL) and links a worktree's node_modules and assets/models; nothing in them names this Mac. One headless job at a time per vite server; run the jobs below one after another.
0. **The machine:** `bash R/tools/toyqa/preflight.sh` (node, tsx, PY, ffmpeg, Chrome; OK/FAIL a line), and after step 1 `bash R/tools/toyqa/preflight.sh R/out/wt-props 5188` (the worktree's links, its server, one tiny still through it). If Dropbox shares R with another Mac, it may have turned `tools/toyqa/finalqa5.sh`, `tools/toyqa/regsweep.sh` or `tools/toycam/finaldiff.sh` into "(… conflicted copy …)" files (the tracked file shows as deleted): `git -C R checkout -- <file>`; never commit the deletion.
1. **A QA worktree and its server.** `git -C R worktree add --detach R/out/wt-props <F>` (F = the frozen commit; the scripts link `R/node_modules` and `R/assets/models` into it themselves), then `cd R/out/wt-props && nohup ./node_modules/.bin/vite --port 5188 --strictPort --host 127.0.0.1 > /tmp/vite-5188.log 2>&1 &`. Never use the shared dev server (5178) while builders commit.
2. **The full QA, every film, both aspects:** `REPO=R WT=R/out/wt-props PORT=5188 TOYQA_OUT=<out> CROPS=6 R/tools/toyqa/finalqa5.sh <F> <out>/c/<F> book-00 book-01 … book-20 book-09b <sides…>` (it checks the worktree out at F; one line per film, `FILM book-NN: …`). About 5-7 min a film here for both aspects. New against the baseline: `python3 R/tools/toyqa/qadiff.py <base dir> <out>/c/<F> <films…>` (NEW/WORSE items with crops, then per-kind counts); the run-2 baseline is the counts above (747b476a). Accepted classes: `docs/progress/show-notes/toy-props.md`.
3. **The cameras against the release.** Every film is live at 83b9c6ff (re-released 2026-10-12/13; released.json 'live'). A second worktree there with its own vite: `git -C R worktree add --detach R/out/wt-rel 83b9c6ff`, vite on :5189 as in step 1. Then either `SHOTS=R/out/wt-props R/tools/toycam/finaldiff.sh <out>/fd http://127.0.0.1:5189 http://127.0.0.1:5188 01 02 …` (5 frames a shot, both aspects, small; `<out>/fd/log.txt` lists every shot whose final camera moved past 1.5 mm or 0.05°; SHOTS takes the shot lists from the frozen tree), or `R/tools/toycam/pinsweep.sh <out>/ps R/out/wt-rel 5189 http://127.0.0.1:5188` (the same for every film in released.json, at its live commit; resumes a stopped run). Judge every moved shot at full size (`render/frames.ts --video book-NN --at <t> --w 1920 --h 1080` and `--w 1080 --h 1920` from both servers). The close-up rim moved in a377b446 (nearer and smaller: face shots 1.4-5.4% darker overall, the room's warm haze gone), so expect small pixel moves (px mean) in every face shot with its camera held: that's the light, not the pin. A forced or free camera (`&toycam=…`, the gauntlet pack's free-cam moments) is lit as a wide since a377b446: no close-up light, no face-shot pendant softness, one aperture; show the close light with the shot's own camera. Intended moves since the release: 14's establish (afddeb2e), STEADY_BIG's big-move shots (01 36.18, 92.14-92.81; 16 6-9; 19 59.7-60.5), 19's close page-hand ease (5b1e0a23), RESUME_CUT (aa840743). A camera that holds while the pixels move is the cast or the set (or the close-up light, 2b5bf83a), not the pin.
4. **Re-pin the films whose moves you keep:** `R/tools/toycam/readback.sh <a worktree> <its port> <F> <film…>` (writes `tools/toycam/readback/book-NN/`) (with `retimed.json` since the b1a79a09 freeze: genapproved.py maps a retimed film's starts back to its released timing; check `genapproved.py` against the old tables entry by entry, the freeze's way: identical entries, only the shots that changed added or dropped), set each film's commit in `tools/toycam/released.json`, `python3 -I R/tools/toycam/genapproved.py` (rewrites look-approved.ts's tables), tsc, commit, then finaldiff again: nothing should move but what you meant. At 199b3f47 the tables round-trip (`genapproved.py --check`: unchanged; 14's hand re-pin is in its read-back), so a diff after a re-pin is only what the read-backs changed. Reading 14 back at F rewrites its masters.jsonl with what F's planner picks: check its establish is still the afddeb2e one (land [-1.741,1.5,0.39]→[1.15,1.05,-1.4] fov 40, port [-1.493,1.45,0.587]→[1.18,1.02,-0.84] fov 70) before committing.
5. **Render and release** (docs/progress/show.md › Release steps; docs/13-handoff.md's playbook): `bash render/show-release.sh worktree <F>` (a clean build in out/wtshow, served by the "show-release" preview on :5182), `bash render/queue.sh A <F> book-01:<rev> …` (each film's next unused revision in out/films-site; WORKERS=3), then `bash render/release.sh "<why>" book-01:<rev> …` (sets scene-films.ts, commits, deploys the films to Cloudflare `iabied-films` and then the site, makes the phone cuts out/scenes/<id>_<rev>_540p.mp4). Wrangler and Vercel must be signed in (`npx wrangler login`, `vercel login`): the user does that. (render/show-release.sh, render/scene.sh and tools/gauntlet/pack.sh take Node 22 the same way as env.sh since 0afe038e: `NODE_BIN`, else the newest nvm v22.x.)
6. **Timing on Bens-MacBook-Pro-5** (10 cores, shared with three builders): about 22 s of render per film second for both aspects with 3 workers: 01 (108.5 s) ≈ 41 min, an average film ≈ 16 min, all 37 (1539 s) ≈ 9.4 h + ~40 min HLS on one job. The 18-core Mac was about 6x faster.

## Run 1's end state (window 3 wrapped 2026-10-18 ~04:00 UTC)

**Left running on purpose (safe: renders cost no usage):** vite on :5188 (out/wt-props) and `<M>/pixar-keeper/q/runner.sh` with `12-cb10daa5b` (the full QA of b10daa5b, the last HEAD before the wrap, on 01/16/14/19 → `<M>/pixar-keeper/c/b10daa5b/`). Nothing else is queued. Read it first: `python3 tools/toyqa/qadiff.py <M>/pixar-keeper/c/d4f17561 <M>/pixar-keeper/c/b10daa5b book-01 book-14 book-16` (what's new since the last QA I read) and against `base,basenew` for 19. Kill both when done (`pkill -f runner.sh`; the vite on 5188 by its pid from `lsof -iTCP:5188`).

**Open QA items per owner at d4f17561** (the last HEAD I read; 01/14/16 full QA, both aspects; 02/10/12/19 from fd311f6b). The builders stopped with the run, so these are theirs to pick up:
- **pixar-acting:** 14 12.93 June's head snaps 37° in one frame on the turn to the table (head-whip 30.8 rad/s; also 14.80 and 16.0-16.03); 01 36.50-36.62 June's forearm 9.3 cm in her pelvis on the turn before the sit (hand 5.5 cm); 16 6.62 the same forearm 1.5 cm; 19 37.10 Felix's wrist pops 7.9 cm with the letter, the letter drops 2.6 cm at 37.50, his hand 1.8 cm into the table (also 02 14.5, 12 1.38); Felix's seated rest hand 4.5-5.1 cm into his thigh (16 55.2; 02 24.3-26.1, 55.9-58.0; 10 73.0-74.9; 19 9.0-9.7); 10 13.1-15.0 Felix's hand 5 cm into the right wall; strobes 16 31.80 June's wristR 3.4 px, 16 13.17-13.20 Felix's fingersL 5.8 px, 14 31.83 / 12 31.83 June's fingersR 4.0 px, 10 43.23 June's fingersR 4.3 px, 02 5.00 June's wristR 3.3 px; twin-pose 14 17.75-19.12 (port) and 10 43.38-45.25; 19 24.12 June's hands through each other 1.3 cm. (r6's 19 59.2 swivel is gone at HEAD.)
- **pixar-body:** 14 11.2-12.4 Felix's arm through his overshirt 5.7 cm (was 7.3); 19 18.9 June's top through her cardigan 6.4 cm (port); Felix's tee through his overshirt 0.6-1.0 cm on nearly every seated shot (14 13.1-14.0; 16 9.0-10.9, 13.0, 55.2; 02, 10, 12, 19); June's left fingertips 1.0-1.1 cm into the laptop wherever she types (the same idle times in every film: 26.38-32.12, 39.38, 0-3.5, 17.25-17.62; or acting's typing height); June's right hand through her cardigan 1.2-4.2 cm (01 96.2; 02 0.8-1.6, 11.0-13.7; 16 21.9; 19 56.0, 60.6-62.4); Okafor's left hand through his coat 1.9 cm (10 20.0).
- **pixar-face:** 12 13.8 Felix's tongue through the lips and chin 1.1-1.2 mm (fd311f6b); r6's mouth interior under Felix's jaw (19 still) is not something the QA sees (the 'mouth' pocket against the jaw's underside from below: a check to add). No lid-through, lip-cross or teeth items on 01/14/16 at d4f17561.
- **mine (keeper), not done:** a camera-relative rim/kicker for closes (the Pixar close-up light: a warm key with a clear terminator, a rim that separates the head) was never started; 01's skin parity is Felix 0.87× June (Felix's single at 84 reads 0.30); the QA can't see the 'mouth' pocket through the jaw's underside.

**Per-kind counts at d4f17561** (landscape run | portrait scan, informational kinds out; `qadiff base,basenew c/d4f17561`):
- book-01: cloth-through 2, foreground 1, jump 1 (off screen), other-in-single 1, self 3 (36.5), skin-through 1, twin-hands 1 | occluder 9, self 3, twin-hands 1
- book-14: cloth-through 1, foreground 2, head-whip 8, jump 4 (the 12.93-16.0 head snaps), penetration 1, skin-through 1, strobe 1, twin-hands 1 | foreground 1, occluder 8, penetration 1, twin-hands 1, twin-pose 1
- book-16: cloth-through 5, face-hidden 1 (the rub), framing 1 (June's eyes at 65% in the sit close 8.0-8.38, STEADY_BIG's catch-up: kept, the director's call), penetration 2, self 1, skin-through 3, strobe 3, twin-hands 1 | face-hidden 1, framing 1, occluder 6, penetration 2, self 1, twin-hands 1
- 02/10/12/19 at fd311f6b: in the head-QA lists above; finger-through 0 everywhere (the thumb items are gone).

**The release (after the run; the director decides the freeze):**
- Timing on this machine (`<M>/pixar-keeper/timing/result.txt`, measured under the builders' load): 12 s of 01 in 119 s at 1920x1080 and 144 s at 1080x1920, 3 workers: about 22 s of render per film second for both aspects. One film ≈ duration/12 × 263 s + ~1 min HLS (01, 108.5 s: ~41 min; the average 41.6 s film: ~16 min). **All 37 films (1539 s): ~9.4 h + ~40 min HLS ≈ 10 h on one 3-worker job**; less on an idle machine, or with two jobs at once.
- Recipe: render each film and aspect with render/render.ts (`--workers 3`, the film's audio, `--crf 18`) from an isolated worktree at the frozen commit, then the phone cuts and HLS as in docs/13-handoff.md's playbook (Cloudflare `iabied-films`, a versioned folder), then the catalog and deploy.
- **The pins need a finaldiff and a re-pin at the freeze:** `tools/toycam/finaldiff.sh <out> <A> <B> <films…>` with A = the live release (83b9c6ff: `out/wt-rel`, vite on :5189) and B = the frozen tree (:5188, its own worktree at the frozen commit; never the shared tree while builders commit), every moved shot judged at full size; re-pin with `tools/toycam/genapproved.py`. Known intended moves since the release: 14's establish (afddeb2e), STEADY_BIG's big-move shots (01 36.18, 92.14-92.81; 16 6-9; 19 59.7-60.5), the 19 close's page-hand ease (5b1e0a23), RESUME_CUT (aa840743).
- Then the full QA on all films, both aspects (`tools/toyqa/finalqa5.sh`, ~5 min a film per job), one line per film for the director.

**Done in window 3 (pushed):**
- ab4ee640: pixar-body's follow-through hook in look.ts (`followFor`, `&toyfollow=0` for A/B). 01 on/off at full size: the knot, loops and quiff lag a little; near rest 22-36 px differ (max 29/255). Pairs: `<M>/pixar-keeper/follow/pair_*.jpg`.
- 5b1e0a23: 19's portrait close whipped 6.5 cm in one frame at 7.77 s (the page-hand aim swapped hands as they passed in height, and the head-kept-whole limit stopped it dead: `snap camera` 3.1 px/sub-frame). Now `PAGE_HAND_SIGMA` 0.3 s (the hand weight averaged on STEADY's grid) and `PORTRAIT_HEAD_KNEE` 0.35 (a tanh knee into the limit): peak 1.2 cm a frame, eased. Before/after `<M>/pixar-keeper/pg/ab19.jpg`.
- Head QA sent (f1e486f6 01/14/16, fd311f6b 02/10/12/19 vs eae1c251): 9 items to pixar-acting, 6 to pixar-body, the tongue (12 13.8, 1.2 mm) to pixar-face, timing to main (about 22 s of render per film second for both aspects, 3 workers: 01 ≈ 41 min, all 37 ≈ 9.4 h + HLS).

- 9885c3e5: the gauntlet's four whole-body moments (01-june-enters, 01-june-sits, 14-june-kettle, 01-felix-listens) on free cameras near the shipped angles; pack.sh takes `x,y,z,tx,ty,tz,fov` in the cam column. r6's "June behind Felix's head" (01 1.68-1.93, 14 0.1-2.5) and the listens tangents were the set's `&toycam=wide`, never the films. Stills `<M>/pixar-keeper/mom/full/`.
- afddeb2e: **14's establish re-pinned** ~20° toward the window (the director's call): June's kettle hands read from her left, Felix in the right foreground. **Old** land [-0.9,1.5,1.3]→[1.1,1.05,-1.6] fov 40, port [-0.6,1.45,1.4]→[1.15,1.1,-1.5] fov 64; **new** land [-1.741,1.5,0.39]→[1.15,1.05,-1.4] fov 40, port [-1.493,1.45,0.587]→[1.18,1.02,-0.84] fov 70. finaldiff 14: only the establish moved (86-91 cm). Stills `<M>/pixar-keeper/est14/final/`.
- Findings: the hand-into-face check (qa.ts, below) finds the 16 rub hand 1.0-2.7 cm OUTSIDE the skull: r6's "grey slab on the temple" is the hand's hard VSM cast shadow, not a penetration. 01 92.02-92.27 "push-in" = a cut at 92.20 (OTS → single) mid-lean, the single's camera riding STEADY with the head (4.4 cm/frame).

- 19190e24: QA, the hand-into-own-face `self` check (FACE's jaw, chin, cheeks; `QA_TOL.face`) and `&qatol=k:v`. 01/14/16 at 8 fps: no false positives.
- d4f17561: look.ts `STEADY_BIG` {σ 0.22 s, r0 5 cm, r1 9 cm} (a big move of a single/close/OTS subject: the camera follows a slower symmetric average; 01 92.2 4.4 → 1.9 cm/frame). finaldiff (A = HEAD in out/wt-props on :5188, B = the tree): 01 moves only single 92.24, ots 36.18, ots 92.14, single 92.81; 16 only June's sit close 6.06-8.99; 19 only the OTS 59.72/60.47; 12 none (`<M>/pixar-keeper/fdbig3/log.txt`). (At r0 3 cm, and with A behind the builders' new commits, 16 showed 46/80 moved: always put A at the tree's HEAD.) Also set.ts `PENDANT_SHADOW` {base 6, close 20} via `faceShot()` (soft pendant shadows on close/single/OTS: the hair line down Felix's face, the rub slab; lit cheeks identical), and the table spot's `direct` 0.78 → 0.5.
- a4cc882c: set-kitchen.ts `SHELF_TRAIL` 4 of 9 leaves (the counter shelf's trailing plant came down onto a seated Felix's crown in the front cameras; 19 60.5-61.4).
- 921fde91: QA kind **head-whip** (`JUMP_TOL.headTurn` 9 rad/s; the face point round the head's centre, never across a cut). The 19 59.2 swivel is gone at HEAD (that window peaks at 4.2 rad/s); positive control with `&jumptol=headTurn:1`.
- 17368a08: `SKIN_DAWN.k` 0.8 → 1.2: pixar-face's 76097ac1 skin shading took June's dawn closes 0.44 → 0.39 (Felix in the sun 1.22× → 1.36×); at 1.2 ≈ 0.43, 1.2×. Skin parity at d4f17561 (`skinpar/d4f17561`): lamp-lit cheeks moved ≤4%; 01 Felix 0.87× June, 14 1.04×.
- 307ff0d0: `&toysteadybig=0` (A/B). 7b35f24f: look-toy.md › "pixar-keeper now" (constants, recipes).


**Done in window 2 (pushed):**
- 6f5c8175: skin parity at the chairs (`CHAIR_STAND_GAIN` 0.8).
- f6b1066e, 2e76513b: lip-cross calibrated (in mm), `lipview.mts`; 'mouth' as an inner piece.
- 540eb5a0: pins match on aspect + kind + subject + t0, with the index only a tiebreak (`approvedFor`). After REACT, 296 pins still hold that would have dropped.
- aa840743: a resumed part after a reaction cut (≤ 3 s cut-away) plays its first part's plan and master (`RESUME_CUT`, the A/B/A convention).
- 6c5d4213 and the ahpcheck fix: `tools/toycast/ahpcheck.mts` (approxHeadPure vs the posed head centre). At 0b8fd2fe it's in step: means 1-4 cm; runs past 6 cm only where June stands or walks and on Felix's glass grab, 01 92.5.
- Main's scripted closes (de46ba5a, 2b31f74f): the framing scan is clean in both aspects.
- The QA of the face rig 9c0baeaa on 01/14/16: no face items (sent).
- Window-2 baselines for 02, 05, 10, 12, 19 and 09~speed-limits (below).

**On a restart:**
1. My QA server: `lsof -iTCP:5188 -sTCP:LISTEN`; if it's gone, `cd out/wt-props && ./node_modules/.bin/vite --port 5188 --strictPort --host 127.0.0.1` (background). **Port 5188 is mine**; 5178 shared dev, 5191 pixar-face, 5207 pixar-body, 5211 pixar-acting, 5195/5197/5199 the director's packs.
2. The queue runner: `ps aux | grep runner.sh`; if it's gone, `<M>/pixar-keeper/q/runner.sh` (background). `q/qacommit.sh <prio> <commit> <films…>` enqueues a commit's full QA into `c/<commit>`; `<M>/pixar-keeper/waitev.sh [s]` blocks until a new commit on origin/main or a queue job's end.
3. QA each builder commit (the scenes it touches plus 01/14/16): `python3 tools/toyqa/qadiff.py <M>/pixar-keeper/base,<M>/pixar-keeper/basenew <M>/pixar-keeper/c/<commit> <films…>`; hands and grips to pixar-body, the face to pixar-face, poses and gestures to pixar-acting, one line to main.
4. The freeze: the camera finaldiff and re-pin (A = the live release 83b9c6ff: `out/wt-rel` free for it, vite on :5189; B = :5188 at the freeze), the full QA on all 36 films (about 5 min a film here, both aspects: ~3 h on one job; two at once once the builders stop).

## How I run things

- Scratch `<M>/pixar-keeper/` (`<M>` in the briefs). QA worktree `out/wt-props` (node_modules and assets/models are symlinks to the repo's), vite on :5188.
- **One headless job at a time** through a queue: `<M>/pixar-keeper/q/runner.sh` runs `q/pending/*.sh` in name order (logs in `q/done/`, `q/runner.log`). Enqueue by writing a script there; lower names run first. `q/mine.sh <commit>` (source it) puts the worktree at a commit with my working qa.ts and toy-qa.ts copied in (`MINE_LOOK=1`: look.ts too).
- The full QA of a commit: `PORT=5188 TOYQA_OUT=<M>/pixar-keeper tools/toyqa/finalqa5.sh <commit> <out> <films…>` (checks the worktree out at it; `EXTRA="--jump 0 --skin 0" NOPORT=1` for the 8 fps scan only; `NOCHECKOUT=1` for the tree as it stands; `CROPS=n`).
- New against the baseline: `python3 tools/toyqa/qadiff.py <base>[,<base2>] <new> <films…>` (NEW / WORSE items with crops; per-kind counts base → new; the first base speaks for its kinds, later ones add kinds it lacks).
- Pixel tools need PIL and numpy: `python3.11` (the default python3 has neither); finaldiff.sh and regsweep.sh use `${PY:-python3.11}`.

## Baseline (HEAD eae1c251): `<M>/pixar-keeper/base/` (every kind, both aspects) and `basenew/` (the new kinds, 8 fps scan, QA 82a3bebd)

Done: all nine full (01, 14, 16 in window 1; 02, 05, 10, 12, 19, 09~speed-limits on 2026-10-17 21:04-21:44, all at eae1c251), and the new kinds on all nine. The window-2 six (landscape run | portrait scan, informational kinds left out):
- book-02: penetration 2 (1.0 cm), cloth-through 1 (0.3 cm) | occluder 4, penetration 2
- book-05: skin-through 4 (2.8 cm) | occluder 7
- book-10: strobe 2 (3.5 px), other-in-single 1, foreground 1, occluder 1, skin-through 6 (5.3 cm) | foreground 2, occluder 1
- book-12: skin-through 1 (4.5 cm), penetration 1 (1.0 cm) | occluder 9, penetration 1
- book-19: penetration 2 (1.3 cm) | occluder 11, penetration 2
- book-09~speed-limits: none | occluder 2

The rest (window 1): Per-kind issue counts, landscape run | portrait scan, without the informational kinds (cut-jump, overspeed, cam-overspeed); they match the accepted lists at 83b9c6ff:

- book-01: other-in-single 2, foreground 1, self 3, jump 1 (off screen), skin-through 3, penetration 1 | occluder 6, self 3, penetration 1 (June's forearm in her pelvis 36.5 s, the box foreground, June in Felix's single, the cuffs 92-94 s, the off-screen toe step)
- book-14: foreground 2 (the stove shot), skin-through 3 (cuffs 13.2-13.4, 16.6 s) | foreground 1, occluder 6
- book-16: penetration 2 (the laptop graze 10.25, 25.5 s) | occluder 5, penetration 2
- New kinds at baseline (basenew, 8 fps scan): framing 0 everywhere but 10 (Felix's eye-line 55-56% in a landscape single, 29.6-31.3 s); twin-hands / twin-pose: 01 15/5 runs (53 s of 116 twinned), 02 8/4, 05 11/0, 10 8/2, 12 7/4, 14 4/1, 16 3/2, 19 10/6, 09~speed-limits 2/0 (the seated rest pose mirrored to the millimetre; sent to pixar-acting); finger-through 9 in 01 on the old three-finger hand (the thumb tucked in a fist: invisible in the blended mesh, so the old hand's count means nothing; the new hand's are real).

## Commits checked

- 00c36c00 (pixar-face, the face split, a pure move): 8 fps scan on 01/14/16, no new items.
- 0d547e65 (pixar-face, channel API) and 3fb74bb3 (pixar-body, five-finger hands): in job 19 (95d04d72), not yet read.

## The QA for the new cast (the Pixar pass): 82a3bebd, d6fec404, 945f3657

- Hands: `handSolids` from pixar-body's `handCapsules(bones, mirror)` (hands.ts: palm rods, every digit's 3 segments to the tip), each tagged by digit.
- **finger-through**: two digits of one hand through each other (TWIN.finger 6 mm; each segment's knuckle share TWIN.fingerRoot 35% left out).
- **framing** (FRAMING): a face with its eyes in the frame cut by an edge (12% of its points turned to the lens outside; the subject of a single/close/OTS, anyone in a two-shot or wide); the subject's eye-line out of its band in a single, close or OTS (portrait 18-50%, landscape 15-55% from the top); a single's crown cut.
- **twin-hands / twin-pose** (TWIN; reports for pixar-acting): an actor's hands mirroring each other (wrists 5 cm, elbows 6 cm, turn 0.45 rad), two actors in the same or mirrored pose (mean segment angle 0.2 rad), runs of 1 s or more (`--twinmin`).
- **The face pass** (FACE_QA, in the skin pass, faces 8% of the frame high or more): **teeth-through** (teethU/teethD/tongue with the 'face' mesh's front face 15 mm or less behind them: through the lips if its 'lip' code is ±1, else the chin or a cheek; the pocket ±2 behind them is the open mouth, fine), **lid-through** (an eyeball with a lid's front face 4 mm or less behind it), **lip-cross** (the 'face' mesh alone from straight in front of the mouth, orthographic: a column where the lower lip shows above the upper). Waiting on pixar-face's mesh names: 'face' (skin, lips, mouth pocket, morph targets, a 'lip' vertex attribute 1/-1 lips, ±2 pocket), 'teethU' (head), 'teethD' and 'tongue' (on a jaw group), 'browL'/'browR'; lids unchanged. 'face' counts as skin for skin-through. lid-through: no false positives on 01 at 36-44 and 88-96 s.
- **Skin parity**: `__toyQA.cheeks(t)` and `tools/toyqa/skinpar.mts` (stills plus each actor's cheeks on the frame) → `skinpar.py` (each lit cheek's median luminance and hue; per film, each actor's ratio to June). Close shots to use: 01 9.2-22.5 close Felix, 39.6-48.8 close June, 81.5-87.8 single Felix, 105.2-108.5 close June; 14 24.3-33.3 close June, 33.3-36.4 single Felix; 16 6.1-12.9 close June, 12.9-18.1 single Felix; 19 1.7-8.1 close Felix, 50.8-57.3 close June (Ada at 59+).
- To come: hair locks and hems through the body, chair or table, when pixar-body sends the mesh names (`hairLock*`, hem panels, skinned).

## Open

See RESUME HERE (the open items per owner, the release and the freeze). The Pixar close-up light (a warm key with a clear terminator, a camera-relative rim, catchlights; reference: Turning Red's trailer at 1:42, `<M>/pixar-keeper/ref/tr-102.jpg`, against ours at 01 22.75 s, `<M>/pixar-keeper/test/f2275/`) was never started: propose a before/after to the director first, since it changes every close.
