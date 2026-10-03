# mn-e · builder E notes (No. 11 final + outro)

Last updated 2026-10-03 after the resume, round 3. Commits since the resume: c4a4243 (outro wired, F1 rebuilt, close lens, B's exports), 313f39e (portrait framings, chat brightness), f35f7b7 (EDIT.md E block), ad0c5c3 (end card 9:16, O0 lyric).

## State
- **Final** (`final.ts` + `final-city.ts`, `final-screens.ts`, `final-lens.ts`, `final-time.ts`):
  - F1: a crane from low across the sheets to over the phone, in its own pool of light (`SPILL`).
  - F2: the city with fewer windows lit.
  - F3: the orb gets B's JUST A TOOL badge on "tool".
  - F4: the chorus chip, close (normal lens, `phoneShot`).
  - F5: every window taps at once on "tools". B's ✓ coins and the tally pill read "You and 7,214,000,000 others chose this". Then the city goes quiet.
- **Outro** (`outro.ts` + `outro-screens.ts`, `outro-day.ts`, `outro-endcard.ts`, `outro-time.ts`):
  - O0: the city carried on.
  - O1: the lock screen at 2:14 PM read in turn: the LOG banner, the 365 count, Health, the appointment where the orb is the doctor, Join.
  - O3: "I'm sorry." / "You have cancer.", settling on **No suggestions**.
  - O4: the dots that never send, then the dim.
  - O5: face down with the light leaking.
  - O6: the end card from ≈204.9.
- **QA:** qa-fit passes in both aspects (166–212). qa-contact has no checks to run: A's hand IK keeps the lift at or above 0 by construction and never calls contactCheck. Visually the Join tap and the strip hover touch nothing.
- **EDIT.md:** the E block is written (shot table, constants, recipes, commands).

## Rubric (self, round 3; 16:9 / 9:16)
| section | Form | Light | Depth | Camera | Type | Sync | Idea | Lyrics | Clarity | Style |
|---|---|---|---|---|---|---|---|---|---|---|
| final | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| outro | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 5/5 | 4/4 | 5/5 | 4/4 |

Caveat in a shared hero:
- The hand's fingers read as soft blobs at close range. mn-a is fixing it; don't work around it here.
- (Fixed: the single-frame streak over the city at 180.07 / 180.40 was a bloomed sliver of windows, capped by mn-b in 2cb032c; verified clean.)

## Next
1. F2: tried a track along one facade (rooms big); it read as empty boxes in black, worse than the rooftop drift, so it was reverted. Keep the rooftop drift unless B's interiors gain more in close-up.
2. F1: the sheets read as smooth velvet. Ask mn-a (via the director) whether the room's sheets could keep their folds near the phone in the 'sheets' pose.
3. Re-check after A's hand fix: F3, F4 and O1–O4.
4. One more full-size pass in both aspects at the brief's review times.

## Resume commands
```bash
cd /Users/intenex/Dropbox/code/iabied-musical
SP=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/mn-e
npx tsx render/frames.ts --video mini-3d --at 166.5,167.5,168.2,169.4,171.0,172.5,174.4,175.0,175.8,177.0,178.0,179.5,181.0,182.5 --out $SP/rN --sheet
npx tsx render/frames.ts --video mini-3d --at 183.8,185.5,187.6,189.0,190.5,191.8,192.8,193.8,195.5,197.2,198.5,200.5,203.0,206.0,209.0,211.5 --out $SP/rNo --sheet
# add --w 1080 --h 1920 for portrait
npx tsx render/qa-fit.ts --video mini-3d --from 166 --to 212        # and --w 1080 --h 1920 (rerun if a hot reload kills it)
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "E · FINAL + OUTRO (builder E)" "\Z" <my files>
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/EDIT.md "## E · FINAL + OUTRO (builder E)" "\n## "
```
