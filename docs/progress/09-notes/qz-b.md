# qz-b (builder B) resume note: No. 09 v1, and the shared puppets and podium

State after the RESUME steps 1–4 (2026-10-02). Everything below is committed and pushed. **v1 is done and waiting for the director's full-size review.** Last v1 commits: ad83177 (9:16 lyric/label fixes), c56cf95 (EDIT.md), d1d9390 (lectern look), e1ea723 (contact fixes).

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

## v1 state (current)
- All 14 shots work in both aspects. qa-fit passes in 16:9 and 9:16 (0 overflows, after ad83177).
- **Contact QA is clean** at 12 fps in all four windows (32–38, 38–44, 44–50, 50–55); the lectern fix holds (her glove clears the lectern top by 2.5 mm at 32.1–32.5). Fixes in e1ea723: the lectern top slopes toward her; her rest/take arms re-posed; the card slides forward while it turns; his hands rest flat on the podium, and his left palm is pinned in the world while he leans.
- **The lectern** (d1d9390): black leatherette top with gold side edges only, black cap on the column (the sloped gold front edge had mirrored the rig's bulbs as a blown bar).
- **9:16 fixes** (ad83177): "Question one!" sits in the dark beside her (S1), off the lectern's yellow front; the macro's title is a header over the light (its leader crossed the lens label).
- **Final review frames:**
  - 16:9: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/qz-b/r7/` (18 frames + `quiz-3d_sheet.jpg`)
  - 9:16: `…/qz-b/r7/p/`, with S1 and S3 re-rendered after ad83177 in `…/qz-b/r8p/` (32.3, 32.5, 33.0, 33.6, 36.7, 37.2)
- **EDIT.md B block** is complete (shot table, both shared heroes' APIs, recipes, windowed contact QA commands). copy.ts B block holds every on-screen word in v1 (checked: no literals in the section files).

## Rubric (full size, both aspects, r7/r8p)
| shot | Form | Light | Depth | Camera | Type | Sync | Idea | Lyrics | Clarity | Style |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 hostess, card 1 | 4 | 4 | 4 | 4 | 4 | 5 | 4 | 4 | 4 | 4 |
| S2 exhibit under the bell jar | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 5 | 4 |
| S3 LED macro | 4 | 5 | 5 | 4 | 4 | 4 | 4 | 5 | 4 | 4 |
| S4 camera 2 viewfinder | 4 | 4 | 5 | 4 | 4 | 4 | 5 | 4 | 4 | 4 |
| S5a lock screen | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 5 | 4 |
| S5b/S6/S10 skeptic | 4 | 4 | 4 | 4 | 4 | 5 | 4 | 4 | 4 | 4 |
| S7 verdict ✕ | 4 | 4 | 4 | 4 | 4 | 5 | 4 | 4 | 4 | 4 |
| S8/S9b scope | 4 | 4 | 4 | 4 | 5 | 5 | 5 | 4 | 5 | 4 |
| S9a researchers' phone | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| S11 hostess reveal | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| S12 plaque 1 | 5 | 5 | 4 | 4 | 5 | 5 | 5 | 5 | 5 | 4 |
- The faces are calm by design: the comedy rides on poses and brows.

## If the director sends notes
Apply them in v1 (or the shared heroes), re-render the touched times in both aspects, qa-fit, contact QA for any arm change, commit, push, update this note.

## Polish ideas (not required)
- S2: a slow turntable turn (keep `turn` small; the cached exhibit points assume turn 0, so recompute them from `ex.anchor()` after the studio update, or keep turn 0).
- S8: a faint phosphor afterglow of the previous sweep position.
- S9a: a coiled cable from the tripod phone to the scope.
- Meshing time: the skeptic's hair is 5.9 s of work (`CELL.hairS` 1.1 mm, plus vnoise grooves). Try 1.3 mm if setup time matters.

## Files (all mine)
- **Heroes:** `src/cinema/heroes/qz-puppets.ts` (API), `qz-puppets-parts.ts`, `qz-puppets-sculpt.ts`, `qz-puppets-mesh.ts`, `qz-puppets-mat.ts`, `qz-puppets-worker.ts`, `qz-podium.ts`.
- **Sections:** `src/cinema/songs/quiz/sections/v1.ts`, `v1-time.ts`, `v1-exhibit.ts`, `v1-led.ts`, `v1-scope.ts`, `v1-hud.ts`, `v1-props.ts`, `v1-dev.ts`.
- **Copy:** `copy.ts`, B block: PUPPETS, PODIUM, V1.
- **Edit map:** EDIT.md B block.

## Known issues
- **Builder A's TvCam hood** (`qz-house.ts`) is a solid box over the viewfinder. v1 hangs its own viewfinder face on it (WORKAROUND); the director logged it for after release.
- **Shared tree:** uncommitted edits are live for every builder. Keep the tree compiling and rendering between edits.
- **Puppet `look`:** never pass `cin.camera`; pass the shot's computed camera position.
