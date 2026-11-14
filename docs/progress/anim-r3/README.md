# anim-r3: the director's log

June and Felix rebuilt toward the user's reference film. The shared brief every agent reads is [brief.md](brief.md).
Each builder's state is in its own note here (`face.md`, `eyes.md`, `hair.md`, `skin.md`, `cloth.md`, `body.md`,
`hands.md`, `light.md`, `set.md`, `acting.md`, `lips.md`, `qa.md`), each opening with RESUME HERE.

## RESUME HERE (2026-11-14 ~06:40 UTC, wave 3 running to 07:25, the final render armed for 07:30)

**The ask (the user, 2026-11-13 ~19:35 PST):** the June and Felix animations are "very poor quality in terms of how well
the characters in particular are animated"; hill-climb them across all the films to the level of the attached reference
(`ref/anim-ref/scene01-ref.mp4`, a Pixar-grade version of scene 01), spending the Fable week before it resets at
2026-11-14 16:00 UTC, "wisely and efficiently on the highest value items": the characters first, the lip-sync second, the
environment third.

**What this round did.** The gap was the characters themselves, not only their motion: ours were vinyl toys (a head a
third of the body, helmet hair, bar brows, a slot mouth, no neck); the reference is stylised humans. In about 2.5 hours
of parallel builders the cast's surfaces were rebuilt on the same skeleton, then the acting and the lip-sync refitted:

| area | what is on `anim-r3` | note |
|---|---|---|
| proportions, garments' forms | heads 0.78 / 0.80 with the eye level held, real necks, sloped wider shoulders, hands 1.16 / 1.09; June's cardigan and scoop tee, Felix's shirt with collar, placket, pocket, yoke | body.md |
| heads and faces | `HEAD2`: human skulls, eyes as an almond cut in the face's own skin, noses, lips with a bow, ears; June through four director reviews (narrower, a soft heart, taller eyes) | face.md |
| eyes, lids, brows | new `eyes.ts`: iris behind a cornea, limbal ring, key catchlight, shaded whites; brows shaded as hair; June's lashes | eyes.md |
| hair | new `hair.ts` + `hair-groom.ts`: about 23k strands for June (knot, fringe), 15k for Felix, 10k stubble hairs; `&toyhair=shell` restores the helmets | hair.md |
| skin, lips, mouth inside | diffusion with a warm terminator, painted zones, rose lips, teeth and tongue | skin.md |
| cloth | new `cloth.ts`: stockinette cardigan with ribbed bands, chambray with stitching and buttons, jersey tees, twill, denim | cloth.md |
| hands | an anatomical hand per character with nails; table, glass, mug and point presets | hands.md |
| light and lens | a shaped close-up key, cool fill and rim, a film curve, wider apertures with filled blur, closes re-framed on longer lenses for the smaller heads; `&toyr3=0` restores the old look | light.md |
| set | wood-grain table, June's corrugated box with a succulent, notebook and pens, the letter, clear glass, mugs, small city lights for bokeh | set.md |
| acting | `EXPRESS`: an attitude per line and per reaction (face, head, shoulders, lean) for speaker and listener; lids capped; `&toyoff=animr3` turns the round's acting off | acting.md |
| lip-sync | speech shapes refitted to the new lips (teeth show, a boxed jaw, soft rounds, lit teeth in small openings), "AI", the even mouth; `&toyoff=lipsr3` = before | lips.md |
| integration check | two read-only sweeps (stills of all 37 films), the interaction QA of 01, 14, 16, 19, a programmatic camera sweep | qa.md |
| Ada and Okafor | the human head, proportions, strand hair and skin for both (wave 3) | cast.md |

**Where the work is:**
- Branch `anim-r3` (from origin/main 987579aa + `anim-r2` merged). **Nothing is on main, nothing is released, nothing is
  deployed.** The live book films are still release 2 (lips-r2 + anim-r1), the toy look.
- The director's tree: `out/wt-anim-r3` (dev server :5440, launched as `anim-r3` from `~/Dropbox/code/.claude/launch.json`).
  Review stills: `bash out/r3/director/review.sh [tag]` → `out/r3/director/<sha>-<tag>/` (01, 16, 19, sheets, pairs
  against the reference). Unattended film renders: `bash out/r3/director/snapshot.sh <commit> <tag> <films…>` →
  `out/review/anim-r3/<tag>/` (1280x720 with sound; costs no model usage).
- `out/review/anim-r3/before/`: 01, 16, 19 at the round's start (e19c840e) for before/after.
- The reference: `ref/anim-ref/` (gitignored).

**What is NOT done (ranked at 07:20 UTC, after wave 3; the next round starts here):**
1. **June is nearer the reference but not there.** Her eyes are 0.26 of the face's width against the reference's 0.31
   (wider put the far corner on the outline: it needs a wider face at the eyes; face.md "face3"). A thin outline still
   shows round a half-lowered lid (01 9:16 at 60). In dim scenes closed lids show their lash line as pale slits (10 at
   66, 15 at 42): nobody fixed that. Her knot is cut by the frame in bowed closes (light.md "light3" has the cause).
2. **Felix:** dark bags under the eyes when he looks down (10 at 14 and 30; halved, not gone); a heavy jaw in profile
   (18 at 3); the letter lies on open palms, not gripped (acting3 was on it at the wrap: see acting.md).
3. **Ada and Okafor were rebuilt in the last 45 minutes** (cast.md) and judged on a few stills only: no close-up of Ada
   exists to judge her eyes; Okafor's nose tip shows a paler disc in his singles; five 2-5 mm items at his collar.
4. **No full QA.** Two read-only sweeps looked at stills every 4 s of all 37 films (qa.md, "qa2" for the second) and the
   cameras were swept programmatically (0 outside the room, 0 in a solid, 0 blocked, both aspects:
   `tools/toycam/roomsweep.mts`). The interaction QA (`render/toy-qa.ts`) ran on 01, 14, 16, 19 and 10 only; the 9:16
   half never ran; nobody watched whole films in motion except scene 01. The pinned cameras were not re-pinned.
5. **Acting left** (acting.md, "acting3" for the last state): seated rests beyond palms on the table, the box's weight,
   the phone in 02, June's hand 1 cm into the laptop, the sit as one move, Felix's point, June's one-sided grimace from
   the expression layer (03 at 22, 07 at 26, 16 at 26 and 42), Felix's standing pose (hips forward, arms off the body).
6. **Lip-sync left** (lips.md): the mouth's lead matches the studio labels (ours 56-68 ms against 77-94 ms), so it was
   left; a per-word onset measure flags 607 of 2,097 words beyond two frames but is still noisy; "Don't use" holds one
   pucker for 12 frames; Felix's open "oh" (16 at 30.6). A pair clip with sound at both lead settings for the user's ear:
   `out/review/anim-r3/lips-lead/`.
7. **Hair left** (hair.md "hair3"): no hair shadow on the forehead; the last hairline, stubble, fringe and knot changes
   were not checked from behind, in 9:16, or for crawl in a clip, and their frame cost was not measured.
8. **Light, lens, set left** (light.md, set.md): faces flat in wides, skin parity never measured, the whole look's frame
   cost never measured (renders ran at about 6 fps at 720p with 4 workers on a loaded machine); door, coats, cabinets,
   walls, floor untouched.
9. **Release** (the user's call; not started): `docs/progress/show-notes/pixar/pixar-release.md` and `pixar-keeper.md`:
   freeze, the full QA against live, finaldiff and re-pin, 1080p renders of all 37 films in both aspects,
   `render/release.sh`, phone cuts. Every earlier release of the book films waited for the user's word.

**If you are a new session picking this up:** agents from this session can't be reached. Read brief.md and the notes,
`git log origin/anim-r3`, run `review.sh`, look at the pairs at full size against the reference, and start a fresh
builder per area from its note. One worktree and port per builder (brief.md › Your workspace). The integration check
(qa.md's method: contact sheets of other films, read every sheet) found most of this round's real defects: run it after
every wave.

**Lessons from this round (for the next director):**
- A dozen parallel builders on strict file ownership, all landing on one branch by rebase, integrated cleanly: no merge
  conflicts in 150+ commits. New systems went in new files (`eyes.ts`, `hair.ts`, `cloth.ts`) with small marked hooks.
- Builders judged their own area on scene 01 and missed what only shows in integration (the lid shells' "goggles", white
  glowing eyes, a sneer from lip-sync meeting teeth). A read-only checker over other films caught them in 15 minutes.
- Appeal went wrong three times in the same way (eyes too big and pale, then sleepy, then glowing): one property pushed
  without looking at the whole face. The director's side-by-side with the reference after every wave is what steered it.
- Usage: eleven builders burned about 0.6% of the Fable week a minute; each builder used 400-730k tokens over 35-115
  minutes.

## Log

- **03:35 UTC** The Dropbox checkout turned out to be a stale October copy; the work is in `~/code/iabied-musical`.
  `anim-r3` cut from origin/main with `anim-r2` merged (clean).
- **03:50** brief.md; wave 1 launched: face, eyes, hair, skin, cloth, body, hands, light, set, acting; lips at 03:58.
- **04:04** body's proportions landed first (fc86df7f). Usage 15%: the budget is about 2.5 h, not 12; every builder told;
  set cut to its first step.
- **04:13-04:31** eyes shader, strand hair, light and grade, skin, cloth, set's table and props, hands, the first human
  heads (67265a57), re-framing, EXPRESS. Director review 1: Felix reads; June scary (staring grey eyes, a muzzle, a jagged
  fringe), skin orange.
- **04:48** review 2: brown eyes in lids, lighter skin; June wide and flat, sleepy lids, no catchlight.
- **05:09** review 3: June narrower, catchlights, one hair tone; the whites glow, lips too dark. r3-qa launched.
- **05:20** r3-qa: lid shells read as goggles in every film (the must-fix), scribble strands, the cardigan's halo, a
  sneer, new pass-throughs. Routed; r3-hair2 for June's strands.
- **05:34** review 4: goggles largely gone, soft small knit, no scribbles.
- **05:45-06:00** wave 1 builders finished one by one (set, light, hair, hands, cloth, face, skin, acting, eyes, lips,
  body). Second builders for what was left: face2 (June's appeal), acting2 (the letter, the box, rests, grips), light2
  (rim on noses, Felix's medium, the knot's headroom, bokeh), lips2 (the mouth in motion against the voice).
- **06:17-06:31** face2 (June taller eyes, a softer heart, the lid crease), acting2 (the letter in both hands, the box
  at the waist), light2 (rim off noses, Felix's medium at eye level, the knot's headroom, city discs) and lips2 (sh/ch,
  diphthongs, lower teeth; the mouth leads the voice 2-3 frames by design) finished. An interim scene 01 at 7bc93842
  (`out/review/anim-r3/r3-c/`) and a stacked before/after of 36-86 s went to the user's phone.
- **06:35** Usage at 78% of the Fable week with 9.5 h to the reset, so **wave 3** (to 07:25 UTC): face3 (June's eye
  width, lips' tone, jaw line, Felix's cheekbones), cast (Ada and Okafor to parity: `cast.md`), qa2 (the films nobody
  swept: appended to qa.md), acting3 (seated rests, curled letter fingers, the box's weight, phone and laptop, the sit,
  the point), lips3 (words that start early, the lead measured against the studio labels), hair3 (Felix's stubble,
  June's fringe and knot, a hair shadow on the skin), set2 (window and city bokeh, tiles, fridge, door and coats).
- **The final render is armed**: `out/r3/director/final-render.sh` (pid in `final-render.pid`) waits for
  `out/r3/director/GO` or 07:30 UTC, then renders all 37 films at `origin/anim-r3` at 1280x720 with sound into
  `out/review/anim-r3/final/` (two lanes, ports 5472/5473; `index.html` at the end; log `out/r3/director/final-render.log`).
  It costs no model usage and runs whether or not a session is alive. Re-run a film: `bash out/r3/director/snapshot.sh
  <commit> final <film>`.

- **06:43** qa2 found the camera BEHIND A WALL in book-18 (three Felix shots, 11 s) and 18~enforce: this round's
  step-back rule. light3 fixed the rule (a moved camera stays 0.25 m inside the room with a clear line to the head, else
  a smaller step or the plan's own camera) and swept all 37 films in both aspects: 4 violations before, 0 after.
- **07:12** wave 3 landed: cast (Okafor and Ada rebuilt), face3 (eyes to 0.26, lips, jaw line, the lid's edge
  occlusion, Felix's bags halved, a softer frown), hair3 (hairlines, stubble as 34k fine hairs, fringe, knot), set2 (city
  bokeh discs, tiles, fridge, rail), lips3 (June's black "oo"; the lead measured and left), light3 (also: no half heads at
  the frame's side). Usage 93% of the Fable week at 07:18. acting3 and light3's last sweep were still running.
- **07:30** the armed final render starts from `origin/anim-r3`.
- **07:19** every wave-3 builder had landed; the final render started early from cc6a238d (`out/review/anim-r3/final/`).
  Scene 01 at that commit and a stacked before/after of 36-86 s went to the user's phone.
- **07:40** usage 94%. Two last fixers to 08:10 UTC: eyes2 (the pale lash slits on closed lids in dim scenes, the
  half-lowered lid's outline, Felix's under-eye bags: `eyes.md` "eyes2") and acting4 (Felix gripping the letter, June
  holding the box from under its base: `acting.md` "acting4"). **Their commits are after the final render's commit and
  were not reviewed by the director.** A second unattended render is armed (`out/r3/director/final2-render.sh`: after
  the first finishes, from the branch tip, into `out/review/anim-r3/final2/`; it does nothing if the tip is still
  cc6a238d). So: `final/` is the state the director looked at; `final2/` adds the last two fixers' work, unreviewed.
  Compare 01 at 12-22 (the letter), 10 at 66 and 15 at 42 (closed lids in dim light) between the two before trusting it.
- **08:03** eyes2 landed the dark lash line on closed lids (`EYE_SLIT`) and part of Felix's under-eye (`UNDER_EYE.lift`;
  the dark line under it remains; June's half-lowered lid outline was not attempted); acting4 landed Felix gripping the
  letter by its edges (`lettergrip`). The director looked at six stills at 89334417 (01 at 12, 17, 41; 10 at 30, 66; 15
  at 42): no regression; closed lids in dim light still read a little pale above the lash line.
- **08:35** acting5 landed Felix reading the letter near his chest with the elbows in (`letterchest`) and June's hands
  under the box while she walks in only (`boxunder`: standing, the far hand sat 7 cm inside the box, so it needs the box
  moved). **Not looked at by the director.** Open from it: one hand-float sample in book-00 at 9.88; 17 and 19 unscanned.
  Usage 97% of the Fable week: the round ends here. `final2/` renders from this tip after `final/` finishes.
