# ft-e resume note (No. 13, br + final) — stopped for WRAP UP, 2026-10-03

## Done (all committed and pushed; last 14c9f74, EDIT.md › E in 78c578e)
- **br** (125.6–144.3), a trailer printed as a white-line woodcut in space, with a paper print margin (`printMargin`):
  - `sections/br.ts`: the shots S1 PROBE, S2 GAUGE, S3 LOCK, S4 GROWN, S5 ALCH and S6 FLOOD. Also the cameras (`CAM`, `S5_KEYS`), grade, HUD calls and lyric places.
  - `br-world.ts`: the sets `SET`/`LOCK`.
    - The probe and its cut LINE HOME cord, with Earth.
    - The reactor gauge, whose needle thinks and then chooses.
    - The padlock cutaway: rule tags, PICKED stamps, and the shackle springing on "locksmith".
    - The grown tangle.
    - The alchemist and his reactor (the trefoil among the alchemists' signs), the banderoles ANNO MC and PRIMO CONATU, and both counters rising in on "first try".
  - `br-wood.ts`: the woodcut material and sky.
  - `br-art.ts`: banderoles, the dial, the signs, `roughen`.
  - `br-hud.ts`: the curses card, caption, slates, the UNDERSTOOD readout, the print margin.
  - `br-flood.ts`: the red flood on A's page.
- **final** (144.3–180):
  - `sections/final.ts`: the shots.
    - P: the poster.
    - F1: the scan under the glass.
    - F2: the toner zine and the hook.
    - F3: REWIND, the film's pages plus the tape NO REWIND.
    - F4: the crossing (opens wide, cranes down behind the AI, through THE GAP's post on "other", RETRIES 0 on "side").
    - F5: the counter and the hook.
    - F6: NOBODY across the poster copy.
    - F7: the scat (left counter spins out and stops).
    - F8: the last stamp on the pad.
    - END: the end card.
  - `final-poster.ts`: `LAYOUT` per aspect.
  - `final-set.ts`: B's `ChorusSet` plus `FPLACE`, the rewind pages, the AI light, the post, the stamps and the pad counters.
  - `final-end.ts`: the slips.
- Words are in the copy.ts E block (`BR`, `FINAL`). Times come from `e-time.ts` and B's `chorusTimes(ctx, 'final')`.
- qa-fit for 125.6–180 is clean in both aspects for my files. The only overflows reported are a 1036×728 setup canvas with "0/50/100", which is C's v2 meter, not mine.

## Next (polish, in order)
1. Re-check the round 3 changes at full size in both aspects:
   - lock pull-back at 131.9 (banderole now above the shackle);
   - F4 wide opening at 156.8 (the AI should sit mid-frame above the lyric);
   - END angle at 177.5.
   Portrait frames from the last run are in scratchpad `ft-e/p2`, not yet viewed.
2. Poster: make TRY bigger and the loud-hailer more visible (it's at the wedge's lower edge). The portrait note slip sits close to TRY.
3. br S1: the probe's blue glow. Check the hatch faces the camera now that rotation.x is −0.22. The tag is still partly behind the cord.
4. br S5: the alchemist's face and beard barely read. Consider a brighter face (`lift`) and a whiter beard.
5. Woodcut character: the lines are still regular. More chisel variation, or cross-cuts in the deepest shade.
6. END: the left pad counter's top is blown out by the lamp. Lower its steel `envMapIntensity` or move the lamp.
7. Score every rubric row per section in both aspects for the final report. The director's notes, if any, come first.

## Commands
```
SP=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/ft-e
npx tsx render/frames.ts --video try-3d --at 126.4,127.2,128.0,129.4,131.0,132.6,134.2,135.9,137.5,139.5,141.5,143.5 --out $SP/rN --sheet      # add --w 1080 --h 1920
npx tsx render/frames.ts --video try-3d --at 144.5,145.3,146.2,147.2,148.5,149.7,151.0,152.3,153.0,154.8,156.5,158.3,160.6,162.2,163.8,165.5,167.5,169.5,170.5,172.5,175.0,177.5,179.5 --out $SP/fN --sheet
npx tsx render/qa-fit.ts --video try-3d --from 125.6 --to 180      # and --w 1080 --h 1920
npx tsc --noEmit -p .
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/EDIT.md "## E · BR + FINAL (builder E)" "\n## "
git push origin main
```
