# wl-e (No. 19, builder E: ai + final + outro, the last panel on its frame): note

Brief: `docs/progress/19-where-theres-life-briefs.md` › Every builder, wl-e. Port 5255. Scratch renders: the session scratchpad `/wl-e/rN`.

## Done
- a3d69a90 `heroes/wl-frame.ts` (first cut, API in the header) + `heroes/wl-frame-art.ts` (the panel's design in cm): the slate frame, the trestles, the shelf and its tools, the linen with the self-drawing ink (groups race, it, thesis, caption), the parked needle and its gold tail, the pierce and pull states, anchors, framings and sunLine. `sections/e-time.ts` (word times for ai, final and outro, by text). `sections/e-standin.ts`: a stand-in east end until wl-hall lands. `sections/ai.ts`: first shot list (east → race → it → thesis → macro → label → needle).

- d49fe842: the frame now uses A's kit: a ClothSurface in the slate plane, Linen, and a StitchWork from `lastPlan()` in `heroes/wl-frame-plan.ts` (the kit's schema in cloth metres; ids are listed in its header). The state's progress values drive the kit's schedules. The sun seen through the cloth is an additive bloom film. The kit's gilt Needle (parked under a bite of linen, `work` at an edge, `pierce`/`pull`), the label stand, HALL_U/HALL_GLSL everywhere. ai.ts runs on the real Hall with D's WlLabel. e-standin.ts is gone.
- WARNING learned: never `git rm --cached` or stage anything in the shared index (a staged deletion got swept into another commit and broke HEAD). Path-limited commits only.

- b9ec21c3: the ai round. The IT was redrawn (a heaving mass, lidded eyes, the mask with its ties, arms with suckers, hatching, its name on a scroll). The designer's notes went in (copy.ts E_FRAME). The needle now sits right of the F. Both aspects were re-framed.
- 77d701de, 7184845b: final and outro, first pass (shot table in EDIT.md › E).
  - e-hanging.ts puts every exported panel into the final's hall.
  - e-card.ts is the end card: printed, propped on the shelf under the IF.
  - The IF couches letter by letter, outline then fill.
  - D's prayer passes `stitch.if = FRAME.ifSplit` (the whole gold I) from the hit at 239.26, and my final continues from it.
- 3d09d654: EDIT.md › E written.
- qa-fit passes in both aspects (71.7–86.9 and 240.1–291.5).

- Round 2 (the director's notes), 89edf935 … 57bd831c:
  - The climax is un-hazed: a disc-only bloom; the panel's private backlight; IF-metered; hall.air low.
  - The whisper is close, craning up so the sun clears the top stretcher (e-sun.ts draws the hot disc).
  - 9:16 IF shots use 'ifAlone'.
  - The end card's last frame shows the card, the IF and the whole thesis (16:9) / the card and the IF (9:16).
  - labelGrade is on the label and card shots.
- The full review sets are in `<scratch>/wl-e/R1`, `R1p` (26 times each) and `R2`, `R2p` (the director's 6 times).

- e98da216 (final state of this run): 9:16 polish (the race on the leading horseman riding into IT; voices; callbacks); the ai opening holds the whole frame in 9:16. qa-fit OK in both aspects for 71.7–86.9 and 240.1–291.5. Final review frames: `<scratch>/wl-e/FINAL` and `FINALp` (26 times each; sheet.png in each).

## Fast renders (the shared dev server reloads constantly, and the page sets up all 12 sections)
A scratch dev tree runs on port 5255 where only ai, final and outro set up; the other sections load `e-stub.ts`:
- `<scratch>/wl-e/dev` is a git worktree of HEAD with node_modules symlinked.
- `<scratch>/wl-e/sync.sh` copies my files in and patches video.ts. Run it after every edit; vite in that tree hot-reloads.
- Start the server: `cd <scratch>/wl-e/dev && npx vite --port 5255 --strictPort --host 127.0.0.1 &`
- Render: `npx tsx render/frames.ts --video life-3d --base http://127.0.0.1:5255 --at ... --out <scratch>/wl-e/rN`
- If the session changes, recreate it: `git worktree add --detach <dir> HEAD`, symlink node_modules, then rewrite sync.sh (it's simple).

## Agreed with others
- wl-a: HANGING 0.50 m tall with a 0.08 m border. HALL.frame is at (46.4, 0, 5.5) facing west, so local +z maps to world −x and local +x (the visitor's right) to SOUTH (+z). dawn(t), HALL_U and HALL_GLSL (hallIrr, hallIrrSoft, hallSpec, hallTrans, sunMask, hallAir). My dawn steps: final "Rise" (dur 7 s) and outro "And win." (dur 5 s).
- wl-d: the last panel's label uses `medium: LABEL_KIT.lastMedium`.
- wl-b: the racers are `rider()` / `figure({ role: 'racer', pose: 'ride', outlineOnly | ink })` (rider() isn't committed yet).

## Next
1. Still open, if time allows (rounds 1 and 2 are done):
   - The final's hall wide is weak: the hanging is a thin strip in shade. Try a lower angle along the wall on the sun patches, which land around x 10 and x 17 at the final's sun.
   - The voices truck still blurs.
   - The oak of the frame (grain, chamfers, worn wax).
   - The rise: a bigger glow, and the stitched sun lining up exactly.
   - The ai east shot in 9:16.
2. Score every rubric row; send the director the frame paths.
3. (Done) the final/outro shot plan, for reference:
   - 240.10 hall wide in full sun (the panels need the owners' plans via hall.addWork; check what each sections/*-panel.ts exports);
   - 244.92 the IF couched in time-lapse, needle 'work' at 'if';
   - 249.06 the 1952 needle holes (B's Panel 2, unpicked), then the inked race;
   - 252.50 a truck along the hanging, hands raised panel after panel;
   - 255.24 the upper border's callbacks lit in the sun;
   - 258.58 the thesis stitched letter by letter, IT still ink;
   - 262.72 "Rise": the camera on `frame.sunLine(dawn(t).sunDir, d)`, following the sun down as it rises, so the stitched sun stays on the real one; the bloom; the IF finished;
   - 272.40 "And win!": THE REST IS NOT STITCHED YET stitches on "win!", then the camera rises off the frame;
   - outro: the needle in the linen with its gold tail, the sun clearing the sill, and the end card (SHARED.endCard) ≥ 4.5 s to 291.57. Idea: a printed museum card on the label stand, or a typographic end title over the sky.
4. copy.ts E block and EDIT.md E block.

## Commands
```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video life-3d --at 72.1,72.9,74.2,76.2,77.9,81.0,82.0,84.2,86.6 --out <scratch>/wl-e/rN
npx tsx render/frames.ts --video life-3d --at ... --w 1080 --h 1920 --out <scratch>/wl-e/rN-p
```
