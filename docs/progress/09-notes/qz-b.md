# qz-b (builder B) resume note: No. 09 v1, and the shared puppets and podium

State at the second usage-limit wrap-up (2026-10-02). Everything below is committed and pushed. Last v1 commits: 2a642b2 (round 5, the full both-aspect round), d9c4bf9 (the lectern contact fix).

## Done (commits, newest first)
- **e2ee0a1 v1 round 3:**
  - S1 tilts up from her lectern with the card.
  - The LED macro looks into the lens (clear additive epoxy, slimmer bezel).
  - Portrait framings for S2 and S12.
  - Supers fade in on their words (a NaN fade had shown them early).
  - Contact probes in v1 (`Puppet.cardBox()`, `Podium.topBox()`, `Lectern.topBox()`).
  - **The EDIT.md B block is complete:** shot table, both shared heroes' APIs, recipes, commands, known issue.
- **93d1c2d v1 first full pass in Studio Nine:** 14 shots chosen by `sub.frameT` (the cut rule). The exhibit (`v1-exhibit.ts`), the LED macro (`v1-led.ts`), the oscilloscope (`v1-scope.ts`), supers and labels (`v1-hud.ts`), builder E's FloorRow (plaque 1 lands on "known"), and the follow spot on the singer. The tweed reads at a medium shot; the stand-in stage is removed.
- **71a8265, ef8d4af: the puppets, director-APPROVED (appeal round 2 and the notes after it):**
  - Hostess: the onion beehive with finer, denser grooves; sculpted, painted lips proud of the face; a heart-shaped face; the cat-eye wing; a crisp bow tie on him.
  - The skeptic rebuilt square-jawed with a tight mouth; his hair as skull shells; brows on his forehead.
  - Arms are their own skinned pieces (no hip webbing).
  - The hand's forearm stub follows the forearm; crossed arms sit high.
  - `pose.cardFace`: a held-up card turns its face to the audience.
  - Exact SDF culling (`Tagged.seal()`, about 60× faster). Teeth are never flat ellipsoids.
- **Earlier:** 342f098 (API first pass), 1aa2a81 (sculpted puppets), a000a04 (appeal pass 1).
- **Director's puppet notes 1–7: all done.** Notes 6–7 (appeal references, framing) are applied in v1: medium and bust shots, no extreme face close-ups.

## v1 state
- All 14 shots work in both aspects. qa-fit passes in 16:9 and 9:16 (0 overflows).
- **Latest full-size review frames (round 3):**
  - 16:9: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/qz-b/r3/` (18 frames plus `quiz-3d_sheet.jpg`)
  - 9:16: `…/qz-b/r3/p/`
- Round 4 fixes (macro, portrait S2 and S12, S1 tilt) were checked on single frames in `…/qz-b/r4/`.
- **Contact QA:** a background run over 32–55 had produced no output when the session ended, so re-run it:
  ```bash
  npx tsx render/qa-contact.ts --video quiz-3d --from 32 --to 55
  ```
  The dev server's hot reloads from other builders interrupt long runs, so retry if needed.

## Director's round-4 notes on v1 (from his early look at r3, 16:9): ALL APPLIED in 33c1aef
Verify at full size in both aspects (frames `…/qz-b/r4c/`). The S1/S5b/S11 lyric band moved to the lower left; the S12 caption fades in right after the slam.
1. **32.5–33.0:** flip the WOULD IT? panel back to its FRONT for v1 (`board: { would: 0 }`, not 1). The headline must have landed by "one" (it lands at `T.one - 0.3` with stagger 0.022 now; verify).
2. **Text over text.** Give every lyric a clean dark band, with a per-shot `LYRIC_PLACE` constant as A did in ch1.ts:
   - 43.5 and 45.2: the skeptic's lyric runs across his podium nameplate.
   - 46.5: lyrics sit inside the red ✕.
   - 49.4: the lyric runs across the scope's knob labels.
   - 51.6: the lyric runs into the NO lamp.
3. **38.5–39.4:** push in so the speaker and its tiny LED read beyond camera 2 (THE CAMERA SEES ONLY THE LIGHT).
4. **54.4:** plaque 1 is cut off on the left and dark. Frame it whole and lit as it lands on "known!", then the caption.
5. **The bow tie** still reads as a red-and-white blob in close shots (43.5, 51.6). Check the collar points' white against it; maybe simplify the collar points and darken the tie's knot so the butterfly reads.

## Exactly what's left (in this order)
**Step 1 is DONE:** the full round in both aspects, round 5, fixes in 2a642b2.
- The lectern's cards lie face down.
- The scope's readout stays dark until "humans".
- Per-shot lyric bands.
- Portrait S2 / S3 / S10 framings.
- Frames: `…/qz-b/r5/` (16:9), `…/qz-b/r5/p/` (9:16), and checks in `…/qz-b/r5b/`.

**Step 2 is IN PROGRESS:** the contact QA, in short windows.
- Long runs hang; use 6 s windows. The script is `scratchpad/qa.sh`, which runs windows 32–38, 38–44, 44–50 and 50–55. Or run one window directly:
  ```bash
  npx tsx render/qa-contact.ts --video quiz-3d --from 32 --to 38 --fps 12
  ```
- In zsh, don't pass a window as one quoted word (`set -- $w` doesn't split).
- The first test (32–32.5) found her glove 2–3 cm inside the lectern top in the rest and take poses. Fixed in d9c4bf9 (rest card closer to her waist; the take comes down from above). Re-run 32–38 to confirm, then the other three windows.
- Fix any remaining hits (allowed: L.thumb and L.index on the card).

**Step 3: score the rubric** (every row, including Lyrics, Clarity and Style) at full size in both aspects. Then report to the director for full-size review with the frame paths.
- Provisional notes from r5: S8 scope Style 4, S12 plaque Clarity 4, S6 skeptic Idea 4.
- The faces are calm by design: the comedy rides on poses and brows.

## Next, in order (detail)
1. **Re-run round 4** in both aspects (the review frame list is in EDIT.md › B › Re-render). Check:
   - **S1:** the take is visible; the headline lands on "one".
   - **S3:** the macro reads (chip in its cup, wire, lens).
   - **S4:** the viewfinder is in frame, and the lyrics don't collide with it.
   - **S12:** her face is under the super (move the super, or reframe).
2. **Contact QA** over 32–55. Fix any hits:
   - the 'take' reach into the lectern top;
   - the card pinch (allowed: L.thumb, L.index);
   - his scoff and point near the podium top.
3. **12 fps strips** of S6/S7 (the scoff, NO lamp, buzz and flinch) and S11–S12 (the reveal, wink and plaque slam) for motion and lip-sync.
4. **Score every rubric row** (including Style) at full size in both aspects. Then report to the director for full-size review, with the frame paths.
5. **Polish ideas:**
   - S2: a slow turntable turn (keep `turn` small; the cached exhibit points assume turn 0, so recompute them from `ex.anchor()` after the studio update, or keep turn 0).
   - S8: a faint phosphor afterglow of the previous sweep position.
   - S9a: a coiled cable from the tripod phone to the scope.
   - Meshing time: the skeptic's hair is now 5.7 s of work (`CELL.hairS` 1.1 mm, plus vnoise grooves). Try 1.3 mm if setup time matters.

## Files (all mine)
- **Heroes:** `src/cinema/heroes/qz-puppets.ts` (API), `qz-puppets-parts.ts`, `qz-puppets-sculpt.ts`, `qz-puppets-mesh.ts`, `qz-puppets-mat.ts`, `qz-puppets-worker.ts`, `qz-podium.ts`.
- **Sections:** `src/cinema/songs/quiz/sections/v1.ts`, `v1-time.ts`, `v1-exhibit.ts`, `v1-led.ts`, `v1-scope.ts`, `v1-hud.ts`, `v1-props.ts`, `v1-dev.ts`.
- **Copy:** `copy.ts`, B block: PUPPETS, PODIUM, V1.
- **Edit map:** EDIT.md B block.

## Known issues
- **Builder A's TvCam hood** (`qz-house.ts`) is a solid box over the viewfinder. v1 hangs its own viewfinder face on it (WORKAROUND); the director logged it for after release.
- **Shared tree:** uncommitted edits are live for every builder. Keep the tree compiling and rendering between edits.
- **Puppet `look`:** never pass `cin.camera`; pass the shot's computed camera position.
