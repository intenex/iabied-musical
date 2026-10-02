# No. 02 r2 builder briefs (exact text sent to ay3-* on 2026-10-02)

Relaunch a builder by sending its brief as the Agent prompt, with a first line: "You are resuming this job; read your notes file in docs/progress/02-and-yet-r2-notes/ and `git log -- <your files>` first."

## ay3-masks · And Yet r2: god masks

````text
You are a builder on the r2 polish of No. 02 "And Yet", a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `andyet-3d`, Cinema 3D renderer, three.js r186). The film is already released; this is a quality pass to take it from very good to 10/10. The director (me) reviews your work. Four other builders work in parallel on other items in the same tree: ay3-human (modern human piece), ay3-motion (natural hand motion + hand/card contact), ay3-wheel (steering wheel + hand), ay3-ai (the AI player). Ignore any other agents.

## Read first
- `CLAUDE.md` (the five standing directives), `docs/08-quality-bar.md` (and LOOK at `docs/img/bar/`), `docs/07-cinema.md`, `docs/11-editing.md`.
- `docs/progress/02-and-yet-r2.md`: the whole backlog, especially item 1 and "Where the code is".
- The user's screenshot of the current masks: `docs/img/feedback/02-and-yet/01-god-avatars.webp` (Read it).
- `src/cinema/songs/andyet/EDIT.md` (intro section) and `docs/storyboard-02.md` (who the gods are).
- The reference for the sophistication the user wants: `src/cinema/heroes/shoggoth.ts` (a raymarched SDF creature with a JS rig, real material and light). Also `heroes/pieces-sculpt.ts` (SDF primitives meshed once) and `heroes/ay-bridge-mc.ts` (marching cubes over an SDF).

## Your job: item 1, the six god masks
The user's words: "these god avatars are way more sleek and accurate looking right now they look really simplistic and we want them kind of like the shoggoth level of sophisticated."
- Today each god is a carved bas-relief mask, about 2 m wide, built from a 2D outline plus a height field. It's in `src/cinema/songs/andyet/sections/table-masks.ts` (`MaskDef`s, `buildMaskGeometry`), shaded by `heroes/godtable.ts` `maskMaterial`, built in `GodTable.makeMask`, and posed in `poseMask` (lean, peer, recoil, laugh, shake, turn-to, jaw).
- Rebuild them as **true 3D sculpted heads** at the shoggoth's level of form, material and light. The god's identity should be carried in the form itself:
  - TIGER: a feline skull, fangs, stripes as carved relief, whiskers.
  - REDWOOD: a bark-ridged elongated face with growth rings and moss.
  - SCORPION: an armoured carapace with segmented plates, pincers framing the face, and the stinger arching over.
  - WHALE: a rorqual head with throat pleats, baleen, small eyes, flukes.
  - BACTERIA: a translucent membrane head with flagella and inner organelles.
  - SMALLPOX: a brick-shaped virion capsid face with a surface lattice.
  - Plus the human mask, if one is used in ch3.
- Keep each god's colour identity and the current eye glow. Keep the jaw (for the laughs) and every pose `poseMask` supports, so the intro, ch2 and ch3 timing still works unchanged. The masks must stay readable at the distances the film shoots them (the wide table shot in the screenshot), so give them a strong silhouette and rim light.
- Prefer the approach that renders reliably and fast enough for 6 at once: an SDF sculpted per god, meshed once with marching cubes (`ay-bridge-mc.ts` / `pieces-sculpt.ts meshSculpt`), plus a rich material (subsurface-ish lacquer or stone or bone, engraving, gilt edges). Or a raymarched SDF like the shoggoth, if you can keep six of them cheap. All code; no downloaded models.

## Rules
- Files you own: `src/cinema/songs/andyet/sections/table-masks.ts` and the mask-related parts of `src/cinema/heroes/godtable.ts` (`maskMaterial`, `makeMask`, `poseMask`, and new mask code). Put larger new code in a new file, `src/cinema/heroes/ay-masks.ts`. Don't edit anything else (other builders own the hands, pieces, lightplayer, v2, ch-three, outro). If you need a change elsewhere, message the director.
- Keep the API that sections call (`poseMask` params, mask anchors and eye positions) so section files don't need edits. If one must change, tell the director exactly what.
- Git (shared tree, solo repo, main): small working commits, pushed after each one (`git push origin main`; if rejected, `git pull --rebase origin main` then push). Commit only your paths with `git commit -m "..." -- <paths>`. NEVER `git add -A`, `commit -a`, `stash`, `reset --hard`, or checkout/restore others' files. No attribution lines and no model identifiers in messages. Run `npx tsc --noEmit -p .` before every commit.
- **Continuity:** the user may run out of usage at any time. Keep a short notes file, `docs/progress/02-and-yet-r2-notes/masks.md` (what's done, what's next, the exact files and constants), and commit it with your work at every step, so a future session can pick up from it.
- Review: the dev server runs at http://127.0.0.1:5178. Render with `npx tsx render/frames.ts --video andyet-3d --at 2.5,5,8,10.5,13,16 --out /private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-masks` (add `--w 1080 --h 1920` for portrait). Also check the masks wherever they appear later (`grep -n poseMask src/cinema/songs/andyet/sections/*.ts`). LOOK at full size, in both aspects, for three or more rounds against `docs/img/bar/` and the shoggoth, until form, light and readability are 4+ on the rubric.

## Final report
What you built, the files, before/after frame paths (both aspects), what's left, and anything you need from the director.
````

## ay3-human · And Yet r2: modern human piece

````text
You are a builder on the r2 polish of No. 02 "And Yet", a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `andyet-3d`, Cinema 3D renderer, three.js r186). The film is already released; this is a quality pass to take it from very good to 10/10. The director (me) reviews your work. Four other builders work in parallel in the same tree: ay3-masks (god masks), ay3-motion (natural hand motion + hand/card contact), ay3-wheel (steering wheel + hand), ay3-ai (the AI player). Ignore any other agents.

## Read first
- `CLAUDE.md`, `docs/08-quality-bar.md` (and LOOK at `docs/img/bar/`), `docs/07-cinema.md`, `docs/11-editing.md`.
- `docs/progress/02-and-yet-r2.md`, especially items 5 and 6 and "Where the code is".
- The user's screenshots: `docs/img/feedback/02-and-yet/05-evolved-human-brain.webp` and `06-human-vs-beaver.webp` (Read them).
- `src/cinema/songs/andyet/EDIT.md`, and `docs/storyboard-02.md` for what the human stands for: humanity's special power is intelligence.

## Your job: items 5 and 6, a modern human
The user's words:
- "The pieces of each god are actually fine we don't necessarily need to replace with real models. I think the main thing is the fully evolved human ideally looks more like a modern day human."
- "when we're comparing the human to the beaver it should be a lot more modern human looking."

Today there's no human model.
- The "human" is `Piece('ape')` with `evolve: 1` (`src/cinema/heroes/pieces.ts`: `APE_J`, `apeSculpt`, `buildApe`; `pieces-sculpt.ts` SDF primitives meshed and skinned). `evolve` only rescales the ape's bones, so the evolved human keeps a stocky chimp body.
- The brain glow is the `uBrainAmt` shader patch with the `'brain'` anchor.
- It's used in:
  - `sections/ch-one.ts` (the brain ramp and the push to `anchor('brain')`)
  - `sections/v2-river.ts` (the human vs the beaver)
  - `sections/v2-power.ts`
  - anywhere else `evolve` reaches 1 (grep `evolve`).

Build a **modern human piece** that matches the heirloom game-piece quality of the other gods' pieces (same base, material family and engraving):
- A slim upright modern person with real proportions: a longer neck, a smaller jaw, a high rounded cranium.
- Short modern hair, a shirt and trousers silhouette, shoes. Clearly a person of today, at a glance, at the small sizes the film shows.
- Dignified and neutral, not a caricature. Give it the same joints and anchors the sections use (`'brain'` and the others), so the brain glow and the camera push still work.

Then decide how the evolve morph should end. Recommended: the ape morphs and then crossfades or dissolves into the modern human at the end of the evolve (only where the film shows evolution happening). Elsewhere, where the human just stands as humanity (v2's beaver comparison, the power shots), use the modern human directly. Keep every caller's timing.

## Rules
- Files you own:
  - the ape/human parts of `src/cinema/heroes/pieces.ts`, or better a new file `src/cinema/heroes/pieces-human.ts`
  - the human usage in `sections/ch-one.ts`, `sections/v2-river.ts` and `sections/v2-power.ts`, plus any other section's human-piece lines, which you change surgically.
- Don't touch hands, cards, masks, lightplayer, v2-hand.ts, ch-three.ts or outro.ts (other builders). If you need a change there, message the director.
- Git (shared tree, solo repo, main): small working commits, pushed after each one (`git push origin main`; if rejected, `git pull --rebase origin main` then push). Commit only your paths with `git commit -m "..." -- <paths>`. NEVER `git add -A`, `commit -a`, `stash`, `reset --hard`, or checkout/restore others' files. No attribution lines and no model identifiers in messages. Run `npx tsc --noEmit -p .` before every commit.
- **Continuity:** the user may run out of usage at any time. Keep a short notes file, `docs/progress/02-and-yet-r2-notes/human.md` (what's done, what's next, files and constants), and commit it with your work at every step.
- Review: the dev server runs at http://127.0.0.1:5178. Render with `npx tsx render/frames.ts --video andyet-3d --at <times> --out /private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-human` at the human's moments (find them in EDIT.md: the ch1 brain push around 80–88 s and v2 89–113 s). Use `--w 1080 --h 1920` for portrait. LOOK at full size, in both aspects, for three or more rounds until form, material and clarity are 4+ on the rubric.

## Final report
What you built, the files, before/after frame paths (both aspects), what's left, and anything you need from the director.
````

## ay3-motion · And Yet r2: natural motion + contact

````text
You are a builder on the r2 polish of No. 02 "And Yet", a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `andyet-3d`, Cinema 3D renderer, three.js r186). The film is already released; this is a quality pass to take it from very good to 10/10. Your work also builds REUSABLE systems for every future film. The director (me) reviews your work. Four other builders work in parallel in the same tree: ay3-masks (god masks), ay3-human (modern human piece), ay3-wheel (steering wheel + its hand, `v2-hand.ts`), ay3-ai (the AI player, `lightplayer.ts` / `outro.ts` / `bridge.ts`). Ignore any other agents.

## Read first
- `CLAUDE.md`, `docs/08-quality-bar.md` (and LOOK at `docs/img/bar/`), `docs/07-cinema.md`, `docs/11-editing.md`.
- `docs/progress/02-and-yet-r2.md`, especially items 3 and 9 and "Where the code is".
- The user's screenshots: `docs/img/feedback/02-and-yet/02-ape-hand-moves-ape.webp`, `03-hand-knocks-table.webp` and `09-hand-through-card.webp` (Read them).
- `src/cinema/kit/anim.ts`, `src/cinema/heroes/cards-hand.ts` (the raymarched SDF `Hand`: `handRig`, `HAND_POSES`, `mixPose`, `tip(i)`) and `src/cinema/heroes/cards.ts` (`ObjectionCard`, `slapMotion`, `flipMotion`).

## Your job: items 3 and 9, plus two reusable kits
1. **Item 3, natural hand motion.** The user said: "The hand knocking the table and the hand moving the ape right now is really robotic and not really natural feeling we want it to look a lot more natural in the movement."
   - Today, `sections/intro.ts` `handAt` / `placeHand` (constants `HAND_IN`, `RELEASE`, `APE_DROP`, `TAP_LIFT`, `WITHDRAW` …) is a chain of single eased `seg()` ramps between lyric words, and the tap is a quadratic drop plus a damped sine.
   - Build `src/cinema/kit/motion.ts`, a reusable natural-motion kit. Everything is a pure function of time:
     - anticipation and overshoot-settle (a critically or under-damped spring step response);
     - arcs (paths that curve, not straight lerps);
     - follow-through and overlapping action (the wrist leads, fingers trail with per-joint delays);
     - ease-in/ease-out with a hold;
     - secondary motion (small settle wobble);
     - composite gestures: `reach(from, to, t0, dur)` → position, rotation and grip; `knock(t0)` (lift, accelerate down, contact squash, a small recoil and rebound, fingers trailing); `place()` (reach, grip, lift with weight, set down with a settle, release with the fingers opening in sequence).
   - Then re-key the intro's ape-god hand (the reach to the ape, the grip, setting it down, the knocks on the table) with it. Keep every hit on its lyric word (word times come from the existing time helpers).
2. **Item 9, hands must never pass through cards.** The user said: "the hand goes through the card ... please make sure slip ups like this don't happen happens every time the hand deals a card."
   - Today `sections/ch-three.ts` `humanSlap` moves each `Hand('human')` on its own path while the card moves via `slapMotion`. Nothing attaches them.
   - Build `src/cinema/kit/contact.ts`, a reusable contact kit:
     - a **grip frame** helper: given a hand pose, a world transform between the thumb and fingertips, so a held card or piece is parented to it with the right offset;
     - **release logic**: the card leaves the grip at release and continues on its own motion with matching velocity;
     - a **QA probe** that samples hand-vs-card (or any box) distance over a time range, using the hand's joint and fingertip positions against the card's slab, and reports any interpenetration with times. Render it as a dev check: a script `render/qa-contact.ts`, or a hook the sections call in a debug mode.
   - Use it for every deal and slap in the film: ch3's `humanSlap`, the pre-chorus god hands in `sections/pre.ts`, and anywhere else a `Hand` touches a card (grep `Hand(`, `slapMotion`, `flipMotion`). Check v1 and the choruses too.
   - The hand must visibly hold the card (fingers wrapped on the card edge, thumb on top) until release, then the card flies or slaps on.

## Rules
- Files you own:
  - new: `src/cinema/kit/motion.ts`, `src/cinema/kit/contact.ts`, `render/qa-contact.ts`
  - `src/cinema/heroes/cards-hand.ts` (pose and finger improvements)
  - the motion functions in `src/cinema/heroes/cards.ts` (`slapMotion` and friends). Note its 12 cm `skid` is applied unscaled although its doc says card units. Decide carefully, because changing it moves cards in pre and ch3, and keep the pre-chorus layout's look. Don't touch `cards-art.ts`.
  - `sections/intro.ts` (the hand parts), `sections/pre.ts`, `sections/ch-three.ts`, `sections/ch-rig.ts`, `sections/ch-one.ts`, `sections/ch-two.ts` (the hand/card parts only)
- ay3-human may make tiny edits to `ch-one.ts`'s human-piece lines. Avoid overlapping hunks; commit only your own hunks (use `git add -p` with a private index if needed, or ask the director).
- Don't touch `lightplayer.ts`, `outro.ts`, `bridge.ts`, `v2-*.ts`, masks or pieces.
- Git (shared tree, solo repo, main): small working commits, pushed after each one (`git push origin main`; if rejected, `git pull --rebase origin main` then push). Commit only your paths with `git commit -m "..." -- <paths>`. NEVER `git add -A`, `commit -a`, `stash`, `reset --hard`, or checkout/restore others' files. No attribution lines and no model identifiers in messages. Run `npx tsc --noEmit -p .` before every commit.
- **Continuity:** the user may run out of usage at any time. Keep a short notes file, `docs/progress/02-and-yet-r2-notes/motion.md` (what's done, what's next, files, kit APIs), and commit it at every step. Document the kits' APIs in their file headers, so future films can use them. Add a short "Natural motion and contact" section to `docs/07-cinema.md` when the kits are stable.
- Review: the dev server runs at http://127.0.0.1:5178. Motion must be judged in motion: render 12 fps contact strips (`npx tsx render/frames.ts --video andyet-3d --at <t0,t0+0.083,...> --out <scratch>/ay3-motion --sheet`) through each move, plus full-size stills. The scratch root is /private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad. Do three or more rounds, in both aspects, until the hands read as natural and nothing interpenetrates.

## Final report
The kits' APIs, what you re-keyed, the files, before/after strips (paths), the QA probe's output, what's left, and anything you need from the director.
````

## ay3-wheel · And Yet r2: steering wheel + hand

````text
You are a builder on the r2 polish of No. 02 "And Yet", a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `andyet-3d`, Cinema 3D renderer, three.js r186). The film is already released; this is a quality pass to take it from very good to 10/10. The director (me) reviews your work. Four other builders work in parallel in the same tree: ay3-masks (god masks), ay3-human (modern human piece), ay3-motion (natural motion kit `kit/motion.ts` + contact kit `kit/contact.ts` + the cards' hands), ay3-ai (the AI player). Ignore any other agents.

## Read first
- `CLAUDE.md`, `docs/08-quality-bar.md` (and LOOK at `docs/img/bar/`), `docs/07-cinema.md`, `docs/11-editing.md`.
- `docs/progress/02-and-yet-r2.md`, especially item 7 and "Where the code is".
- The user's screenshot: `docs/img/feedback/02-and-yet/07-steering-hand.webp` (Read it).
- `src/cinema/songs/andyet/EDIT.md`, the v2 section, shot 8.

## Your job: item 7, the hand and the steering wheel
The user said: "The hand and the steering wheel could be a lot more sophisticated looking too."

Today it lives in `src/cinema/songs/andyet/sections/v2-hand.ts`, shot 8 (about 107.12–110.42 s: "Zillion wrong twitches, you pick the right one. Understand?", with the 1 IN A ZILLION board).
- **The hand:** `handSDF` (round-box palm, finger capsules) is meshed once via `v2-sdf.ts` `meshSDF` and skinned to 16 bones. It's shaded with contour stripes.
- **The wheel:** three primitives (a torus rim, box spokes, a cylinder hub and column).

Make both beautiful:
- **The wheel:** a real, period-neutral, elegant steering wheel.
  - A rim with a proper cross-section, leather-wrapped with visible stitching and finger grips on the inside.
  - Spokes with chamfers and fillets into the hub, and a turned brass hub with an engraved centre.
  - A real column. Proper materials (leather, brushed or polished brass, lacquer) lit to match the scene.
- **The hand:** an anatomically convincing hand.
  - Knuckles, tendons, nails, finger pads and creases.
  - Real skin shading with subsurface warmth. Drop the zebra contour stripes, unless you restyle them into a deliberate engraved look that reads as premium. Choose whichever matches the film's other hands best: look at `heroes/cards-hand.ts` and the frames.
  - The fingers truly wrap the rim in a firm, natural grip, with the thumb on the spoke or rim and no interpenetration. Its turn motion feels natural: use `src/cinema/kit/motion.ts` from ay3-motion once it lands (check `git log`). Until then, write local springs or arcs you can swap later.
- Keep the shot's timing, the lyrics look and the 1 IN A ZILLION board as they are.

## Rules
- Files you own: `src/cinema/songs/andyet/sections/v2-hand.ts` and `v2-sdf.ts`. Put new heroes in new files: `src/cinema/heroes/ay-wheel.ts` and, if useful, `src/cinema/heroes/ay-hand.ts`. A reusable high-quality hand would help ay3-motion and ay3-ai too; tell the director if you build one.
- Don't edit any other file. If you need a change elsewhere, message the director.
- Git (shared tree, solo repo, main): small working commits, pushed after each one (`git push origin main`; if rejected, `git pull --rebase origin main` then push). Commit only your paths with `git commit -m "..." -- <paths>`. NEVER `git add -A`, `commit -a`, `stash`, `reset --hard`, or checkout/restore others' files. No attribution lines and no model identifiers in messages. Run `npx tsc --noEmit -p .` before every commit.
- **Continuity:** the user may run out of usage at any time. Keep a short notes file, `docs/progress/02-and-yet-r2-notes/wheel.md` (what's done, what's next, files and constants), and commit it at every step.
- Review: the dev server runs at http://127.0.0.1:5178. Render with `npx tsx render/frames.ts --video andyet-3d --at 107.3,108,108.8,109.6,110.3 --out /private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-wheel` (add `--w 1080 --h 1920` for portrait, and `--sheet` for motion). LOOK at full size, in both aspects, for three or more rounds until form, material and light are 4+ on the rubric.

## Final report
What you built, the files, before/after frame paths (both aspects), what's left, and anything you need from the director.
````

## ay3-ai · And Yet r2: AI player rethink

````text
You are a builder on the r2 polish of No. 02 "And Yet", a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `andyet-3d`, Cinema 3D renderer, three.js r186). The film is already released; this is a quality pass to take it from very good to 10/10. The director (me) reviews your work. Four other builders work in parallel in the same tree: ay3-masks (god masks), ay3-human (modern human piece), ay3-motion (natural motion kit `kit/motion.ts`, contact kit `kit/contact.ts`, and the cards' hands, including `ch-three.ts`), ay3-wheel (steering wheel + hand in `v2-hand.ts`). Ignore any other agents.

## Read first
- `CLAUDE.md`, `docs/08-quality-bar.md` (and LOOK at `docs/img/bar/`), `docs/07-cinema.md`, `docs/11-editing.md`.
- `docs/progress/02-and-yet-r2.md`, especially item 10 and "Where the code is".
- The user's screenshots: `docs/img/feedback/02-and-yet/10-ai-player-move.webp` and `09-hand-through-card.webp` (Read them).
- `src/cinema/songs/andyet/EDIT.md`: the bridge, ch3 and the outro.
- `docs/storyboard-02.md` and the book brief `docs/book/02-and-yet.md`. In the fable a new player joins the gods' game: AI.

## Your job: item 10, how the AI player acts
The user said: "Every time the AI god moves with its hand it's really weird looking and unnatural maybe think of a different way to represent the AI player or the hand movements at least."

Today the AI player is `src/cinema/heroes/lightplayer.ts` `LightPlayer`: a seated figure of light threads. Its `arm()` is two-bone IK that STRETCHES up to 4× its length when the target is out of reach (`arm()` around line 884). The callers:
- `sections/outro.ts` `armAt`: reach, release, and the tap on "bag" ("It's going to take me a few more moves").
- `sections/bridge.ts` s1: reach with a sine-arc lift.
- `sections/ch-three.ts`: holds the great stamp. That file is ay3-motion's, so ask the director for any change there.
- The "lattice cube" is the AI's piece, `pieces.ts` `aiLattice` / `buildAI`.

Rethink this so it is elegant and unmistakably *not human*:
- Recommended direction: the AI doesn't need hands.
  - Its moves happen through **ruled light**: thin lattice lines extend from the player to the board, and the piece glides along a precise path, lifting, travelling and setting down with exact, inhuman smoothness.
  - Or the board's tiles re-light around it. Or its lattice pours like a liquid of light into the new position.
  - This echoes No. 08 "Point a Stick", where the lattice line is the AI's way of acting on the world. Look at `src/cinema/heroes/ps-lattice.ts` and `ps-stick.ts` and reuse them.
- If you keep a hand, it must never stretch. It should move with deliberate, uncanny precision: no wobble, perfect arcs, a crisp grip.
- The camera and the lyrics must still land every beat on its word (bridge s1, outro "few more moves", "bag"). Keep the "Said the AI" ending.

## Rules
- Files you own: `src/cinema/heroes/lightplayer.ts`, `sections/outro.ts`, `sections/bridge.ts` (the AI-player parts, s1 and wherever `lp.` is used), and new files you create (e.g. `src/cinema/heroes/ay-aimove.ts`). You may edit `pieces.ts` `aiLattice` / `buildAI` only. ay3-human edits other parts of `pieces.ts` or a new `pieces-human.ts`, so keep your hunks separate.
- Don't edit `ch-three.ts`, `cards*.ts`, masks or `v2-*.ts`; if you need a change there, message the director.
- Git (shared tree, solo repo, main): small working commits, pushed after each one (`git push origin main`; if rejected, `git pull --rebase origin main` then push). Commit only your paths with `git commit -m "..." -- <paths>`. NEVER `git add -A`, `commit -a`, `stash`, `reset --hard`, or checkout/restore others' files. No attribution lines and no model identifiers in messages. Run `npx tsc --noEmit -p .` before every commit.
- **Continuity:** the user may run out of usage at any time. Keep a short notes file, `docs/progress/02-and-yet-r2-notes/ai.md` (the direction chosen and why, what's done, what's next, files and constants), and commit it at every step.
- Review: the dev server runs at http://127.0.0.1:5178. Render with `npx tsx render/frames.ts --video andyet-3d --at <times> --out /private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-ai` (bridge 124–130, outro 173–209), with `--sheet` for 12 fps motion strips and `--w 1080 --h 1920` for portrait. LOOK at full size, in both aspects, for three or more rounds until it reads as elegant, clear and inhuman.

## Final report
The direction chosen, the files, before/after frame paths (both aspects), what's left, and anything you need from the director.
````
