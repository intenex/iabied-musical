# No. 02 "And Yet" r2 polish + reusable "pixel-perfect" systems: live backlog

**Status: RELEASED r3 (2026-10-06 01:45); r2 released 2026-10-05 21:05.** Nos. 01, 05 and 08 r2 are rendering (see below). Earlier: active again (2026-10-05). The user asked for this on 2026-10-02 (after No. 08 shipped), expecting it to span sessions: "we won't finish this up, we will likely work on the next video first so just make sure this is well documented for whatever future session comes back to this."

The goal is to take No. 02 from "really good" to 10/10, and to fix the *class* of each bug with a reusable system so every film benefits. The user said: "everything is really good we just want the quality to be 10/10 and we're almost there just turn up the notch a few more gears."

**This supersedes the old redo plan** in `docs/storyboard-02.md`, which called for real animal models and was paused. The user now says the gods' pieces are fine as they are ("we don't necessarily need to replace with real models"). Only the specific items below change.

## Resume here (latest: 2026-10-06 01:45, r3 RELEASED)
- **2026-10-06 03:30: No. 01 Easy Call r2 RELEASED** (HLS `easy-call/r2`, wrangler 1eaaab6e, catalog 9d30362e, Vercel from a clean worktree; the live page plays r2; phone cuts sent; its chunk folders removed). Nos. 05 and 08 are still rendering in the queue; package each the same way.
- **2026-10-06 05:15: No. 05 Ice Cream r2 RELEASED** (HLS `ice-cream/r2`, wrangler da72e581, catalog 67178383, Vercel from a clean worktree; the live page plays r2; phone cuts sent; its chunk folders removed). No. 08 is rendering (landscape joined, portrait under way); then `bash out/pkg-film.sh stick-3d point-a-stick r2 59.5` and the same release steps.
- **2026-10-06 05:50: No. 08 Point a Stick r2 RELEASED** (HLS `point-a-stick/r2`, wrangler 62dd29c1, catalog f0a55d8c, Vercel from a clean worktree; the live page plays r2; phone cuts sent). The 01/05/08 round is done: the render chain finished, the `out/wt-rel` worktree and the :5188 preview are gone, and every chunk folder is removed. **Next:** the user's notes on Nos. 01, 05 and 08 (and whether to take No. 05's model credits off its end card).
**r3 is released and verified live.** Finals rendered from `out/wt02` at 569d358f with `--q '&spp=3'` (209.8 s; spot-checked at the slam and the run). HLS in `out/films-site/and-yet/r3`; wrangler deploy 0f29decb (both playlists 200; r1/r2 stay live). Catalog 45006ff8 (r2 → r3). Vercel from a clean worktree at 45006ff8 (READY, aliased; the live page plays `and-yet/r3`, checked in the browser). 540p phone cuts sent. `out/wt02`, `out/wtsite` and the r3 chunk folders are removed. **Next:** Nos. 01, 05 and 08 r2 are rendering in the queue (`out/render-010508-r2.log`, worktree `out/wt-rel` at 98d81d34 on :5188); package each with `bash out/pkg-film.sh <id> <slug> r2 <highlight>`, then wrangler, catalog r1 → r2, Vercel, phone cuts. The user will send notes on 01/05/08 after.

**r3 (the user's notes of 2026-10-05 evening, after watching r2):** (1) the dates on the track tiles ran past their engraved borders, (2) slam 1 bumped the redwood card up through the stamped card above it, and the stamp looked too fast and never quite touched (its red mark showed beside the die), (3) on "walked on the moon" the redwood card flipped through the bacteria card lying on it. All three are fixed: c6827294 (tile labels: `fit3d`, godtable `LABEL_BOX`) and c9f7d62a (ch-one/ch-two/ch-rig: `dieOn`, `inkAt`/`INK_AFTER`, `BAC_INK`/`SCORP_INK`/`INK_UV` clear of the wax seal, slower `SLAM`/`SLAM1`/`ECHO`, `PILE_JOLT`, `MOON_SLIDE`). qa-contact and qa-fit are OK.
- **2026-10-05 ≈23:40 update:** the all-films text-fit sweep (`out/qa-fit-sweep/<id>.log`) also flagged No. 02's seat nameplates (3D text near the plate ends) and the balance tag's "≈ 8 kg" (the g's descender crossed the frame): fixed in 569d358f, so the r3 render was restarted from `out/wt02` at **569d358f** (the line below is otherwise current). Nos. 01/05/08 text fixes are in 98d81d34; their r2 renders are queued behind No. 02's: `out/render-010508-r2.sh` (log `out/render-010508-r2.log`; worktree `out/wt-rel` at 98d81d34 on :5188; generic `out/render-film.sh` and `out/pkg-film.sh <id> <slug> <rev> <highlight>`; highlights: easy 42.0, ice-cream 29.0, point-a-stick 59.5). The other films' flags (grown, gold, shut, quiz, gohard, mini, world, pc) went to a background fixer (commits land on main; those films ship with their next re-release).
- **Render:** `out/wt02` at c9f7d62a, served by `vite preview` on :5186; `bash out/render-andyet-r3.sh > out/render-andyet-r3.log` (chunks in `out/andyet-r3-chunks-*`, resumable), then `bash out/pkg-andyet-r3.sh` (HLS into `out/films-site/and-yet/r3`), wrangler, catalog r2 → r3, Vercel, phone cuts to the user. Same steps as the r2 release below.
- **Then (the user's go-ahead):** re-release Nos. 01, 05 and 08. First fix what the all-films text-fit sweep finds in them, so each renders once: `bash out/qa-fit-sweep/run.sh` writes `out/qa-fit-sweep/<id>.log` per film. qa-fit now also flags canvas text crossing a drawn border and 3D type running off its plate (f4ba4692, `kit/audit3d.ts`). The user will send notes on 01/05/08 after that.

## Previous: 2026-10-05 21:05, RELEASED r2
**No. 02 r2 is released and verified live.** Both finals were rendered from `out/wt02` at 09455d6e with `--q '&spp=3'` (209.8 s; the r1 finals are in `out/r1-finals-andyet/`). The HLS is in `out/films-site/and-yet/r2`. Wrangler deploy c57b4833: all 330 playlists and segments return 200, and r1 stays live. Catalog f0ceb0cb (r1 → r2). Vercel from a clean worktree at f0ceb0cb (READY, aliased; the live bundle main-DVLjYXpd.js plays `and-yet/r2` at 1080p, checked in the browser after a reload). The 540p phone cuts were sent. The worktrees are removed.

**What's next on this backlog:** re-release Nos. 01, 05 and 08 for the text-fit sweep fixes (see the table below). Their cut-frame blends are already fixed in code; render with `--q '&spp=3'`. For No. 01, check 58.267 first (the lyric sits on the board's EASY CALL / No. 01 text).

**Disk:** the drive filled to 100% during this release; deleting this session's build outputs freed about 18 GB. Large leftovers from earlier sessions are still in `out/`: `life-chunks-*` (1.1 GB), `r1-finals*` (1.9 GB), `andyet-chunks-*` (0.8 GB), plus a dead session's scratchpad worktree at `/private/tmp/claude-501/.../c5056e79-.../scratchpad/wl-c/wt`. Check `df -h /` before any big render.

- **2026-10-05 16:15:** a new session (fresh account: 5-hour window 1%, week 0%, the week resets 2026-10-12 03:00 PDT) relaunched ay3-masks, ay3-human, ay3-motion and ay3-wheel from their notes, with the same prompt as below plus a line about their uncommitted work. The last session was cut off at ≈15:19 with builder work uncommitted in the tree: masks (ay-masks.ts, table-masks.ts, godtable.ts), human (pieces-human.ts, v2-river.ts), wheel (v2-hand.ts, ay-wheel.ts, v2.ts `handState.keys`, which the director approved). Each builder was told to keep that work and commit it first. If this session is cut off too, an independent session should check `git status` for the same kind of leftover work and tell its owner, by file, to keep it. ay3-ai is signed off. Scratchpad for this session's renders: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/ay3-*`.

All 19 films are released, so And Yet r2 is now the active job (the user, 2026-10-05: "get ready for fixing And Yet as per the original notes and go until 100% all usage used up and make sure another independent session can pick up where you left off to finish that").

- **2026-10-05 ≈14:00:** the five builders were relaunched from their notes as background agents named ay3-masks, ay3-human, ay3-motion, ay3-wheel and ay3-ai.
  - Prompt: "You are resuming builder ay3-X … your exact brief is under '## ay3-X' in 02-and-yet-r2-briefs.md … read your notes file … then read the director's updates", with the updates text below.
  - The weekly limit (resets 2026-10-10 09:00 PDT) is expected to cut them off. Each one commits after every step and keeps its notes file's "next step" exact.

**Director's to-do before the r2 release** (kept current):
- ~~v2 shot 3 (96.5): the lyric over the human~~ done (d49a3abd, `RIVER_LYRIC_X`).
- The whole-film survey (16:9, 70 frames, 2026-10-05 16:40) found stepped defocus in the intro peer orbit (22.5–31.5) and the bridge transition at 136.5. The release render's `--q '&spp=3'` fixes both (checked). Re-check the 9:16 survey in the whole-film pass.
- Minor, optional: the end card (205.5) sits over the AI figure's head; the "hand" widow at 106.5.
- Already applied: ay3-human's EDIT.md rows (511dc822). Still to come: the EDIT.md rows from ay3-masks (lines 55 and 79 + the 3D masks), ay3-wheel (shot 8) and ay3-motion (intro, pre, ch3).

**Status 2026-10-05 19:10:** four builders are signed off (ai, human, wheel, motion); ay3-masks is on three last fixes (the human masks blown out in ch3 and the outro, the smallpox crack's "teeth", lifting whale and scorpion at 154.8). The director's whole-film survey is done in both aspects (70 frames each). Fixed by the director: ch1 tail defocus (`TAIL_SAMPLES`), the `?spp=` release multiplier, cut frames on `sub.frameT` (v2, outro), the v2 river lyric, the ch3 swap's 9:16 framing and lyric overlap. QA: `qa-contact` OK (682 frames, ay3-motion), `qa-fit` OK in both aspects (0 overflows). **Next:** when ay3-masks reports, check its frames, then release r2 (see Release scripts below).

**2026-10-05 20:35: both finals rendered** (`out/andyet-3d_final_{1920x1080,1080x1920}.mp4`, 209.8 s, checked at 12–13 times each); packaging (`out/pkg-andyet-r2.sh`, log `out/pkg-andyet-r2.log`) is running. **RELEASE r2 IN PROGRESS (2026-10-05 19:45):** all five builders are signed off. The release worktree `out/wt02` is at 09455d6e (node_modules, public/.cache and assets/models linked), built to `out/dist-rc02` and served by `vite preview` on :5186 (log `out/rc02-preview.log`). Running: `bash out/render-andyet-chunks.sh` (log `out/render-andyet.log`; chunks in `out/andyet-chunks-{1920x1080,1080x1920}/`; rerun skips finished chunks; restart the :5186 preview first if it died). The r1 finals were moved to `out/r1-finals-andyet/`. **Remaining:** check the finals (frames at 14.3, 52.8, 88.3, 109.5, 155.2, 192 in both aspects); `bash out/pkg-andyet-r2.sh`; `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main` (never --force); check every r2 playlist and segment returns 200; catalog `and-yet/r1` → `r2` in `src/content/catalog.ts`; Vercel from a clean worktree (`docs/13-handoff.md`, default PATH); verify live; send the two 540p cuts; mark RELEASED r2 here, in the handoff row and in PIPELINE.md; remove the worktrees. Then re-release Nos. 01, 05 and 08 for the sweep fixes.

**An independent session resumes like this:**
1. Read this file, the five notes files in `docs/progress/02-and-yet-r2-notes/`, and `git log --oneline -60`.
2. Run `npx tsc --noEmit -p .` with Node 22.
3. Relaunch each unfinished builder as a background agent with the same name and this prompt: "You are resuming builder ay3-X on the No. 02 'And Yet' r2 polish (repo /Users/intenex/Dropbox/code/iabied-musical). Your exact brief is the fenced text under '## ay3-X' in docs/progress/02-and-yet-r2-briefs.md: read it in full and follow it. You are resuming this job: first read your notes file docs/progress/02-and-yet-r2-notes/<x>.md, your row in the Builders table of docs/progress/02-and-yet-r2.md, and `git log -- <your files>`." Then add the director's updates:
   - use your own session's scratchpad;
   - path-limited commits only, never reset, stash or rebase, push after each commit;
   - Node 22, and snapshot builds on ports 5261–5265;
   - SendMessage to "main".
4. Direct: review each builder's frames at full size in both aspects against `docs/img/bar/` and the user's screenshots in `docs/img/feedback/02-and-yet/`, and send numbered round-2 notes.
5. When all five are signed off, finish the release:
   - a whole-film director pass in both aspects;
   - `qa-fit` and `qa-contact`;
   - release **r2** with chunked renders, as Nos. 17–19 did: copy `out/render-life-chunks.sh` to `render-andyet-chunks.sh` and set the id `andyet-3d`, the audio's TOTAL frames, a worktree `out/wt02` with node_modules and `public/.cache` linked, and `assets/models` symlinked (And Yet uses real models; see `docs/models.md`);
   - `phone.sh` and `hls.sh` into `out/films-site/and-yet/r2`, then wrangler, catalog r1→r2, a clean-worktree Vercel deploy, and verify live.
6. Then re-release Nos. 01, 05 and 08 to pick up the sweep fixes (see the table below). Their cut-frame blends are fixed too (fx-frameT, 2026-10-05: 71c795d6 easy, 4ceabde7 icecream, 40ff8d12 stick); render their releases with `--q '&spp=3'`. Known for No. 01: at 58.267 the lyric sits on the board's EASY CALL / No. 01 text at the bottom of frame (check before release).

## Earlier handoff (2026-10-02, the session ended at the usage limit)
**Done** (all committed and pushed):
- **The reusable text-fit system** (item 2): `kit/fit.ts`, `render/qa-fit.ts`, the `?qafit=1` audit, and the checklist rules. And Yet's card faces, rows and backs use it.
- **The `callout()` safe area** in `hud.ts`, for every film.
- **Read-along:** a backing echo now yields to the next lead line (item 11).
- **Items 4 and 8.**
- **The cross-film text sweep** (table below), with its fixes in code.

**In progress** (five builders, all stopped cleanly at the usage limit, with code compiling and pushed): items 1, 3/9, 5/6, 7 and 10.
- Each builder's state is in its row of the Builders table below. Full detail is in `docs/progress/02-and-yet-r2-notes/<name>.md`.
- **Live in the film by default:** the modern human, the AI's no-hands moves, the new wheel, and the WIP ch3 deal.
- **Behind a flag:** the 3D masks (`?masks3d=1`).

**To resume:**
1. Read the notes files and run `git log --oneline -40`.
2. Run `npx tsc --noEmit -p .`.
3. Relaunch only the unfinished builders, with their row in the Builders table below plus "resume from your notes file". The exact original briefs are in [02-and-yet-r2-briefs.md](02-and-yet-r2-briefs.md).
4. When all are done, re-release No. 02 as **r2**.
5. Re-release Nos. 01, 05 and 08 to pick up the sweep fixes (each per its EDIT.md › Release), batched with any other fixes for those films.

Film: `src/cinema/songs/andyet/` (video id `andyet-3d`, edit map `EDIT.md`). Heroes: `src/cinema/heroes/godtable.ts`, `cards*.ts`, `pieces*.ts`, `lightplayer.ts`. The user's screenshots, one per item: `docs/img/feedback/02-and-yet/`.

## The ten items (the user's words, then the plan)

| # | Screenshot | The user said | Plan | Reusable system? | Status |
|---|---|---|---|---|---|
| 1 | `01-god-avatars.webp` | "these god avatars are way more sleek and accurate looking right now they look really simplistic and we want them kind of like the shoggoth level of sophisticated" | Rebuild the six god masks at the `heroes/shoggoth.ts` level: raymarched SDF sculpture with real material, rim light and subsurface, each god's identity carried in its form (tiger stripes and fangs, redwood bark and rings, scorpion carapace and stinger, whale baleen and flukes, bacteria flagella and membrane, smallpox capsid) | A mask-sculpt kit on the `pieces-sculpt.ts` SDF primitives | open |
| 2 | `04-card-text-overflow-and-seal.webp` | "the letters and words don't fit correctly on the cards this is a very common mistake made throughout many videos so we want to find a systematic way to check this, account for it, and fix it" | **(a)** Kit helper `fitText()`: measures, wraps and shrinks text to a box with padding. Every card, label and plate uses it. **(b)** It records every overflow in a registry the render harness prints, so overflow shows up as a QA failure. **(c)** Fix And Yet's cards with it, then sweep the other films | **Yes**: `src/cinema/kit/fit.ts`, plus a check in the quality-bar checklist and the builder brief | **system done** (b08d4ac: `kit/fit.ts`, `render/qa-fit.ts`, `?qafit=1` audit; docs rules f2d29af). **And Yet's card faces fixed** (fee0916: `cards-art.ts` `fitText` goes through the kit with a 7% margin). Rows, backs, cascade, forecasts and inventory now size through the kit too (`fitWidth`/`fitPair`). Still to do: sweep the other films (`ic-studio.ts` / `ic-tag.ts` `fitFont`, `gh-dictionary`, `ic-mink`, `hc-art`, and every film's plates) |
| 3 | `02-ape-hand-moves-ape.webp`, `03-hand-knocks-table.webp` | "The hand knocking the table and the hand moving the ape right now is really robotic and not really natural feeling we want it to look a lot more natural in the movement" | **(a)** A natural-motion kit: anticipation, overshoot and settle, follow-through, arcs, per-finger delay and secondary motion, all as pure functions of time. **(b)** Re-key the knock (lift, accelerate, contact squash, a small recoil, fingers trailing) and the reach (arc path, wrist leads, fingers open before the grip and close in sequence, a lift with weight) | **Yes**: `kit/anim.ts` gains `reach()`, `knock()` and spring helpers | open |
| 4 | `04-card-text-overflow-and-seal.webp` | "the moving of the Brains: None card on top of the Touch the Sky 300ft card here the stamp of the redwood god goes on top of the Brains: None card though it should be below simple fix" | Layer the seal with its own card: render order and depth follow the card's stack index, so a later card covers the earlier card's seal | Partly: a stacking rule in `cards.ts` (a seal inherits its card's stack order) | **done** f700543 (`STACK_STEP` in `pre-pile.ts`) |
| 5 | `05-evolved-human-brain.webp` | "the pieces of each god are actually fine ... I think the main thing is the fully evolved human ideally looks more like a modern day human" | Re-sculpt the human piece as a modern person (proportions, hair, clothes silhouette: trousers, shirt, shoes), keeping the heirloom-piece material | The modern human sculpt is reused by items 5 and 6 | open |
| 6 | `06-human-vs-beaver.webp` | "when we're comparing the human to the beaver it should be a lot more modern human looking" | Use item 5's modern human in v2's beaver comparison | — | open |
| 7 | `07-steering-hand.webp` | "The hand and the steering wheel could be a lot more sophisticated looking too" | A detailed wheel (leather-wrapped rim with stitching, a turned brass hub, spokes with chamfers) and a better hand (anatomical knuckles, nails, skin shading instead of contour stripes, a real grip wrapping the rim) | Shares item 3's hand rig | open |
| 8 | `08-seven-fingers.webp` | "The six finger hand actually has 7 fingers fix that" | Draw a thumb plus five fingers, six digits in all. Add a comment so it isn't "fixed" back | — | **done** 8737e51 |
| 9 | `09-hand-through-card.webp` | "the hand goes through the card ... please make sure slip ups like this don't happen happens every time the hand deals a card" | **(a)** A contact rule: a card in hand is parented to a grip frame between thumb and fingers, and the fingers' SDF stays outside the card's slab. **(b)** A QA probe that samples hand-vs-card distance on every frame of a deal and fails if they intersect | **Yes**: `kit/contact.ts` (grip frames and an intersection check) | open |
| 10 | `10-ai-player-move.webp` | "Every time the AI god moves with its hand it's really weird looking and unnatural maybe think of a different way to represent the AI player or the hand movements at least" | Rethink how the AI player acts on the board. Options: (a) the AI doesn't use a hand at all, and pieces move themselves along ruled lattice paths (it doesn't need hands, which echoes No. 08); (b) a lattice hand built with item 3's natural-motion kit; (c) light that "pours" onto the board. Recommend (a) | Uses item 3 if a hand stays | open |

## Found while fixing (not in the user's list)
| # | What | Where | Status |
|---|---|---|---|
| 11 | In the pre-chorus the previous backing line ("Said the scorpion-god") stays on screen under the redwood-god's line until its own echo arrives, so the wrong god is named for a beat (62.5 s) | read-along backing windows: `kit/lyrics.ts` `windowOf` (a backing line should leave when the NEXT LEAD line starts), or the pre section's look | **done** (`kit/lyrics.ts` `yieldBack`: a backing echo overlapping the next lead line leaves 0.2 s after its last word; applies to every film) |
| 13 | Every cut frame averaged two shots (a one-frame dissolve) because sections chose the shot from the sub-frame time `sub.t` | all sections | **fixed** in pre (ay3-motion, bc6d171d), v2 (d49a3abd), outro (this commit); intro, v1 and ch-one/two/three assigned to ay3-motion; bridge already used `sub.frameT`. Rule for every film: pick shots on `sub.frameT`, move on `sub.t` (docs/07-cinema.md already says so) |
| 12 | Deep defocus with 8 lens samples shows as separate copies of the background (stepped candles and cards behind the human at 88.3, already in r1) | ch1 tail: `chorus.ts` `samples` → `TAIL_SAMPLES` 32 | **fixed** 6e4dfbfc. In the whole-film pass, check every shallow-focus shot for the same stepping; fix it with a section `samples` window or a smaller aperture |

## Text-fit sweep of the other films (`render/qa-fit.ts --step 3`, 16:9, 2026-10-02)
No. 04 Go Hard, No. 06 Correct Nest and No. 07 Hopes and Copes are clean. The flagged items below need a look. Some may be deliberate tiling (texture atlases whose edge digits wrap), so check each in its shot before fixing. Find the text in each film's `copy.ts`, then fix the layout with `kit/fit.ts`.

| film | text (canvas) | first seen | likely |
|---|---|---|---|
| 01 easy-3d | "SOONER" (900×560) | setup | **fixed in code** (`v2-paper.ts`, fitWidth). Live after No. 01's next release |
| 01 easy-3d | numbers "1", "12", "19", "33", "66" (2400×1600), "O" (3630×462) | setup | probably edge digits of an atlas or ring texture: check |
| 03 grown-3d | weight values "-0.570" … (2048×2048, at x −9 / 2057) | setup | the weights-grid texture's edge columns: check whether the grid tiles; else inset |
| 03 grown-3d | "open 0.84 · gaze: camera" (HUD) | 138 s | a HUD readout clipped at the bottom edge. Probably fixed by the `callout()` safe area if it's a callout; recheck after re-rendering |
| 05 icecream-3d | "(MADE-UP LAB)" (1024×279) | setup | **fixed in code** (`ic-mink.ts` badge, fitWidth). Live after No. 05's next release |
| 05 icecream-3d | "IMAGINARY" (1024×1024, x −760) | setup | **intended**: the sticker liner's repeating pattern (`aside-sticker.ts`) |
| 08 stick-3d | "HOT", "ROOM" (182×588, the thermometer card) | setup | **fixed in code** (`ps-forge.ts`, fitWidth). Live after No. 08's next release |
| 08 stick-3d | "WHAT A SMITH KNOWS" (500×620, the rule sheet) | setup | **fixed in code** (`ps-forge.ts`). Live after No. 08's next release |
| 08 stick-3d | "ALREADY AIMED HERE" (HUD) | 150 s | **fixed for every film**: `hud.ts` `callout()` now keeps its label inside a safe area (`CALLOUT_SAFE`). Live after each film's next release |

Fixing a released film means re-releasing it as a new `rN` (see its EDIT.md › Release). Batch the fixes per film.

## Where the code is (mapped 2026-10-02)
1. **God masks:**
   - `songs/andyet/sections/table-masks.ts`: `MaskDef`s (2D outline SDF + `relief(x,y)` height field + pattern + `jawW`), and `buildMaskGeometry` (a height-field bas-relief about 2 m wide, not a full 3D head).
   - Shader: `heroes/godtable.ts` `maskMaterial` (engraving, gilt, lacquer, procedural eyes, jaw hinge in the vertex shader).
   - `GodTable.makeMask`, and `poseMask` (lean, peer, recoil, laugh, shake, turn), driven from `intro.ts` `maskPoses`.
   - **To reach the shoggoth level:** true 3D sculpted heads (SDF raymarch or a marching-cubes mesh via `heroes/ay-bridge-mc.ts`), not bas-relief.
2. **Card text:**
   - `heroes/cards-art.ts`: `fitText` (now via the kit), `spaced` (shrinks to width), and `drawRows` / `BACKS.moon|cascade|hand|forecasts|inventory` / `drawMark` (fixed sizes).
   - `heroes/cards.ts` `labelTexture`.
3. **Hands:**
   - `heroes/cards-hand.ts` `Hand` (a raymarched SDF hand; `handRig`, `HAND_POSES`, `mixPose`, `tip(i)`).
   - Intro motion: `intro.ts` `handAt` / `placeHand`. These are piecewise analytic `seg()` ramps between lyric words (constants `HAND_IN`, `RELEASE`, `APE_DROP`, `TAP_LIFT`, `WITHDRAW` …). The tap is a quadratic drop plus a damped sine.
   - That is why the motion feels robotic: each move is one eased ramp, with no anticipation, arcs, overlap or follow-through.
4. **Seal:** the seal stands 0.025 card units proud. `cards.ts` `slapMotion` applies its 12 cm `skid` unscaled (its doc says card units), which is why the pre-chorus cards overlap at all.
5. **Human:** there is no human model. It's `Piece('ape')` with `evolve: 1` (`heroes/pieces.ts` `apeSculpt` / `buildApe`; evolve only rescales the ape's bones), so the "human" keeps a chimp body. The brain glow is `uBrainAmt`. The ch1 push is in `ch-one.ts`.
6. **Human vs beaver:** `v2-river.ts` creates `new Piece('ape', {base:false})` with `evolve: 1`; `v2-power.ts` does the same.
7. **Steering wheel:** `v2-hand.ts` shot 8 (107.12–110.42).
   - Hand: `handSDF`, meshed once and skinned to 16 bones.
   - Wheel: three primitives (a torus, box spokes, a cylinder hub).
8. **Six fingers:** `bridge-hands.ts` `badHand` (fixed).
9. **Hand through card:**
   - `ch-three.ts` `humanSlap` moves the hand on its own path, while the card moves via `slapMotion`; nothing attaches them.
   - Existing attach patterns to copy: `pre.ts` (hand from `card.center()`), `bridge.ts` s1 (piece pinned to `lp.grip('R')`), `ch-rig.ts` (hand parented to `gripAnchor`).
10. **AI player:**
    - `heroes/lightplayer.ts` `LightPlayer.arm()`: two-bone IK that stretches up to 4× its length when the target is out of reach. That stretch is the weird look.
    - Callers: `outro.ts` `armAt`, `bridge.ts` s1, `ch-three.ts`. The "lattice cube" is the AI piece, `pieces.ts` `aiLattice` / `buildAI`.

## Builders (launched 2026-10-02)
Each builder keeps a committed notes file in `docs/progress/02-and-yet-r2-notes/` (what's done, what's next, files, constants). If the session ends, read those notes plus `git log`, then relaunch a builder with the same job and the line "resume from your notes file".

| agent | items | owns | notes file |
|---|---|---|---|
| ay3-masks | 1 god masks · **SIGNED OFF 2026-10-05 19:30** (b578313 … fbec432: seven sculpted 3D heads as one set of carved, lacquered, gilded, worn temple masks, live by default; relief code deleted; EDIT.md lines in 8d77f0a1) | `table-masks.ts`, the mask parts of `godtable.ts`, new `heroes/ay-masks.ts` | `masks.md`. **Stopped at 04f1bcf:**<br>• Done: all seven masks are true 3D SDF heads (`MASK3D` in `table-masks.ts`, material plus a `?maskdev=` look-dev hook in `ay-masks.ts`).<br>• Behind `?masks3d=1`: the film still shows the old relief masks by default.<br>• Not yet reviewed in the film.<br>• Next: check the t=8 lineup fixes; polish tiger, redwood, bacteria and human; three film rounds in both aspects with `--q '&masks3d=1'`; then flip `MASKS_3D` on, delete the relief code and update EDIT.md lines 55 and 79.<br>• Keep `MASK3D` exported (`godtable.ts` imports it) |
| ay3-human | 5, 6 modern human · **SIGNED OFF 2026-10-05 17:30** (e17acf66, daad64af, aa556e73, 940e517c: open-neck shirt with a real collar, porcelain-painted face, hair that reads first with the thought-light at the crown, sturdier neck and jaw, clean folds; EDIT.md rows applied in 511dc822) | new `heroes/pieces-human.ts` (or the ape/human parts of `pieces.ts`); the human lines in `ch-one.ts`, `v2-river.ts`, `v2-power.ts` | `human.md`. **Stopped at 8ef2174:**<br>• Done: a modern human piece (`pieces-human.ts`) hooked into `Piece('ape')`. At evolve 0.72–0.97 the ape becomes the human under a climbing seam of light, so every evolve:1 shot shows a modern person. **This is LIVE in the film by default.**<br>• Next: review the round-4 renders (the swap at 77.2–77.62 and the face at 88.3, the weakest shot); a portrait pass; the other evolve:1 shots; EDIT.md |
| ay3-motion | 3, 9 + kits · **SIGNED OFF 2026-10-05 18:40** (7c2cd07d, 7ab86cfb, 86c502de, bc6d171d, 560affe4, ccf05d14, 1e23d8ad: the intro hand re-keyed with weight, arcs and follow-through on smooth dark skin; pre's porcelain god hands deal by the edge; the PILE matches ch1; the v1 crown tap; frameT shot selection in intro, v1, pre and the choruses; qa-contact OK over every window, 682 frames; docs in 07-cinema and 08-quality-bar; EDIT.md rows in 8d77f0a1) | new `kit/motion.ts`, `kit/contact.ts`, `render/qa-contact.ts`; `cards-hand.ts`; the motion parts of `cards.ts`; the hand/card parts of `intro.ts`, `pre.ts`, `ch-three.ts`, `ch-rig.ts`, `ch-one.ts`, `ch-two.ts` | `motion.md`. **Stopped at 0002523, about half done:**<br>• **Kits built:** `kit/motion.ts` (springs, min-jerk, curves, `reach`, `knock`, `place`, `stagger`, follow-through); `kit/contact.ts` (grip frames, `releaseFlight`, the probe behind `?qacontact=1`); `render/qa-contact.ts` (works).<br>• **Built in the heroes:** `cards-hand.ts` (thumb IK, a `hold` pose, `Hand.spheres()`); `cards.ts` `dealMotion`.<br>• **ch3 deal (WIP, live):** goes through `dealMotion`, but the probe still finds up to 25 mm of hand-in-card during the carry and the arm passing through the pieces.<br>• **Not started:** the intro re-key, the pre god hands, probes for intro and ch1/ch2, the `docs/07-cinema.md` section, EDIT.md rows.<br>• **Director answers for the next session:** (a) YES, edit `pre-pile.ts` to remove the 12 cm jump at the pre→ch1 cut, keeping `STACK_STEP`; (b) YES, keep the "bubble"/"bet" taps visible (they were planned); (c) YES, the v1 head-tap on "now" (`v1.ts`) may use `knock` |
| ay3-wheel | 7 wheel + hand · **SIGNED OFF 2026-10-05 18:00** (83064564, a083ef58, 7f7aea64: the anatomical hand grips the new wheel for real, oxford cuff and sleeve, three camera beats, a wind-up/turn/overshoot/settle with a grip squeeze and forearm follow-through; 9:16 reframed; EDIT.md rows in 57dba276; final check pending: the shared ay-hand defaults unchanged for Nos. 14 and 16) | `v2-hand.ts`, `v2-sdf.ts`, new `heroes/ay-wheel.ts` / `ay-hand.ts` | `wheel.md`. **Stopped at b6b18bb:**<br>• Done: new wheel built and in shot 8 (7af2ee3).<br>• Not wired in: new anatomical hand `ay-hand.ts` and its mesher `ay-sdfmesh.ts` compile but aren't in the shot, so the old striped hand still grips. `TUBE` is temporarily 0.047.<br>• Next: wire the hand in (plus cuff and sleeve), fix the wheel's stitch, leather, brass and lacquer, then a natural turn with `kit/motion.ts`.<br>• Needs: a `handState` hook in `v2.ts` |
| ay3-ai | 10 AI player · **SIGNED OFF 2026-10-05** (1620b461, a6aabab9, 195625e7: the bag tap is on near squares, the brackets are cleaned up, the move light and tethers are tamed, and bridge S1 in 9:16 is reframed; one nit handed to ay3-motion: start the stamp's tethers 0.35 s before `sp.t0` in ch-three.ts) | `lightplayer.ts`; the AI parts of `outro.ts` and `bridge.ts`; `pieces.ts` `aiLattice`/`buildAI`; new `heroes/ay-aimove.ts` | `ai.md`. **Stopped at c8bb176:**<br>• Done, live in the film: the AI acts only through ruled light, with no hand (`ay-aimove.ts`: selection brackets, four tethers from its brain, the route drawn before each move, then up-across-down). This covers bridge S1 (the piece builds up layer by layer) and the outro's move, its "few more moves" plan, and the strike on "bag".<br>• Next: review the round-6 frames in portrait plus the peer shot at 188; 12 fps strips; bridge S1 in portrait; tether weight at phone size; EDIT.md rows.<br>• **Cross-file step DONE** (bd83f7c): ch3's great stamp hangs from four tethers, and the arm's stretch default is now 1 (it never stretches). Checked at 165.5–171.3 in 16:9 only; still check it in 9:16 |

When all five are signed off: run a whole-film director pass in both aspects, `qa-fit` and `qa-contact`, then release **r2** (see Order of work, step 5).

## Order of work (for whoever picks this up)

1. **Quick fixes:** item 8 (finger count) and item 4 (seal layering).
2. **The text-fit system (item 2):** `kit/fit.ts` plus a QA hook. Apply it to And Yet first, then sweep the other films' cards and plates (Nos. 01, 03–08), and add the rule to `docs/08-quality-bar.md`'s checklist and `docs/14-builder-brief.md`.
3. **The contact system (item 9).** Then **the natural-motion kit (item 3)**, and use both in the hands that knock, reach and deal.
4. **The bigger sculpts:** god masks (item 1), modern human (items 5 and 6), steering wheel and hand (item 7), the AI player (item 10).

Items 1, 5–7 and 10 suit parallel builders, briefed with `docs/14-builder-brief.md`, owning the heroes above.

5. **Re-release** as `out/films-site/and-yet/r2` per `src/cinema/songs/andyet/EDIT.md`. And Yet uses the real models listed in `docs/models.md`, so symlink `assets/models` into the worktree.

## Release scripts (copies of the gitignored `out/` files)
Set up the worktree first: `git worktree add --detach out/wt02 <signed-off commit>`, then `ln -s ../../node_modules out/wt02/node_modules`, link `public/.cache` (`ln -s ../../../public/.cache out/wt02/public/.cache`) and `assets/models` (`rm -rf out/wt02/assets/models && ln -s ../../../assets/models out/wt02/assets/models`), `cd out/wt02 && npx vite build --outDir ../dist-rc02 && npx vite preview --outDir ../dist-rc02 --port 5186 --strictPort --host 127.0.0.1` (or the Browser pane). Then `bash out/render-andyet-chunks.sh > out/render-andyet.log 2>&1` and `bash out/pkg-andyet-r2.sh`.

`out/render-andyet-chunks.sh`:
```bash
#!/usr/bin/env bash
# No. 02 And Yet r2 release renders in resumable chunks (both aspects); a crash redoes only its chunk; rerun skips finished chunks.
# Needs: worktree out/wt02 at the signed-off commit (node_modules, public/.cache and assets/models linked), served by `npx vite preview` on :5186.
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
R=/Users/intenex/Dropbox/code/iabied-musical
cd $R/out/wt02
F=600; TOTAL=${TOTAL:-6294}  # r1 had 6294 frames (209.8 s); render.ts clamps --to to the page duration anyway
for asp in 1920x1080 1080x1920; do
  W=${asp%x*}; H=${asp#*x}
  C=$R/out/andyet-chunks-$asp; mkdir -p $C
  N=$(( (TOTAL + F - 1) / F ))
  for i in $(seq 0 $((N-1))); do
    o=$C/chunk$(printf '%02d' $i).mp4
    [ -s $o ] && continue
    a=$(python3 -c "print(f'{$i*$F/30:.6f}')"); b=$(python3 -c "print(f'{min(($i+1)*$F,$TOTAL)/30:.6f}')")
    for try in 1 2 3 4 5; do
      curl -s -o /dev/null http://127.0.0.1:5186/ || { echo "rc02 preview down"; exit 2; }
      npx tsx render/render.ts --video andyet-3d --workers 2 --w $W --h $H --base http://127.0.0.1:5186 --crf 20 --maxrate 16M --q '&spp=3' --audio /nonexistent --from $a --to $b --out $o.tmp.mp4 && mv $o.tmp.mp4 $o && break
      echo "$asp chunk $i try $try failed"; rm -f $o.tmp.mp4; sleep 5
    done
    [ -s $o ] || { echo "$asp CHUNK $i FAILED"; exit 1; }
    echo "$asp chunk $i ok"
  done
  ls $C/chunk*.mp4 | sed "s/^/file '/; s/\$/'/" > $C/list.txt
  ffmpeg -nostdin -y -loglevel error -f concat -safe 0 -i $C/list.txt -i $R/public/audio/and-yet.m4a -map 0:v -map 1:a -c:a aac -b:a 256k -shortest -c:v copy -movflags +faststart $R/out/andyet-3d_final_$asp.mp4
  echo "$asp joined: $(ffprobe -v error -show_entries format=duration -of csv=p=0 $R/out/andyet-3d_final_$asp.mp4)"
done
echo ANDYET-RENDERED
```

`out/pkg-andyet-r2.sh`:
```bash
#!/usr/bin/env bash
# No. 02 And Yet r2 packaging: phone cuts (highlight from 68.8, the AND YET stamp), HLS into out/films-site/and-yet/r2, 720p fallbacks.
set -euo pipefail
cd /Users/intenex/Dropbox/code/iabied-musical
bash render/phone.sh out/andyet-3d_final_1920x1080.mp4 68.8 44
bash render/phone.sh out/andyet-3d_final_1080x1920.mp4 68.8 44
bash render/hls.sh out/andyet-3d_final_1920x1080.mp4 out/andyet-3d_final_1080x1920.mp4 out/films-site/and-yet/r2
P=$(mktemp -d)
ffmpeg -nostdin -v error -y -i out/andyet-3d_final_1920x1080.mp4 -vf "scale=1280:720" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -pass 1 -passlogfile $P/l -an -f mp4 /dev/null
ffmpeg -nostdin -v error -y -i out/andyet-3d_final_1920x1080.mp4 -vf "scale=1280:720" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -maxrate 2500k -bufsize 5000k -pass 2 -passlogfile $P/l -c:a aac -b:a 128k -movflags +faststart public/films/and-yet-720p.mp4
ffmpeg -nostdin -v error -y -i out/andyet-3d_final_1080x1920.mp4 -vf "scale=720:1280" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -pass 1 -passlogfile $P/p -an -f mp4 /dev/null
ffmpeg -nostdin -v error -y -i out/andyet-3d_final_1080x1920.mp4 -vf "scale=720:1280" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -maxrate 2500k -bufsize 5000k -pass 2 -passlogfile $P/p -c:a aac -b:a 128k -movflags +faststart public/films/and-yet-720x1280.mp4
ls -la out/andyet-3d_final_* public/films/and-yet-* ; ls out/films-site/and-yet/r2
echo ANDYET-PACKAGED
```

## Log
- 2026-10-02: backlog written and screenshots saved. Code mapped. Items 4 and 8 done. The item 2 system is built and And Yet's card faces are fixed. Item 11 found.
