# mn-b · builder B note (No. 11 "Sable-Mini": pre1 + ch1 + ch2, the chorus kit, the crowd of phones)

Written at WRAP UP, 2026-10-03, about 07:00 PDT. Resume after the 08:20 reset.

## Done (committed and pushed)
- **`src/cinema/heroes/mn-chorus.ts`** (faafaf6): the shared chorus kit. The API is in the file header.
  - `Crowd`: a city at 2 AM. Instanced apartment blocks (a 9×9 grid, 36 m pitch). Every window is an interior-mapped room: walls, ceiling, a bed, a sleeper's head and shoulder, the phone's lilac/coral light pooled on the ceiling and a hot point where the screen is. Curtains, sheers and blinds; brick courses, slab ledges, panel seams; ground-floor shutters and lobbies; sodium street pools and lamp bokeh; a sky dome with a far skyline; haze.
  - `lit`, `breath`, `taps` (green ✓ ripples, mirrored on the CPU by `tapTime`), `windows()`, `windowFrame()`, `view()`.
  - `chorusTimes` / `chorusState` / `chorusChip`.
- **ch1 + ch2** (026430f): one shared choreography, `sections/ch1-hook.ts` (`hookSection(cfg)`). ch1.ts and ch2.ts pass their cfg; times come from ch1-time.ts / ch2-time.ts (`hookTimes`).
  - Shots: ORB → POCKET → CITY → CITY2 → TOOL → CHIP → RIPPLE → ONE → DRIFT (ch1 only). The table is in ch1-hook.ts's header.
  - Props: ch1-pocket.ts (the denim pocket shader), ch1-badge.ts (the JUST A TOOL enamel badge, 3D), ch1-bubbles.ts (the bubble at window after window).
- **copy.ts block B**: PRE1 (chat lines, suggestion chips, the deck of old messages, the file card, captions), CHORUS_KIT, CH1, CH2.

## Session 2 (after the 08:20 reset)
- **Exports landed for mn-e** (5984786): `toolBadge` (2D) / `ToolBadge` (3D), `drawTally`, `drawTapMarks` in mn-chorus.ts. mn-e uses them.
- **pre1 built** (da2693d): P1 the chat (the chip already offers your answer; it ghosts in on each "(I know)"; the thumb taps the second), P2 the deck of your old writing springing out of the glass, P3 the file on YOU, which shrinks into a wall of everyone's files on "are". Both aspects reviewed.
- **EDIT.md block B** written: shot tables, API, recipes, commands.
- **ch1/ch2 rounds 2–3**:
  - the orb as A's glass ball lens over the phone (backdropPhone);
  - the pocket lit so the denim reads;
  - the badge reads;
  - the thumb waits clear;
  - CHIP shows the whole screen, with the read-along beside it in 16:9;
  - CITY2 / DRIFT use an edge tower (pickFacade), and DRIFT's bubbles are legible;
  - one ✓ mark per building;
  - ch2 has lit0 0.45.
- **Crowd streak fix** (2cb032c): facade colour capped at 1.6, which fixed mn-e's single-frame dotted streak.
- qa-fit pre1+ch1 16:9: 0 overflows.

## Round 4 (done)
- Crowd: night light on the walls and a glowing horizon. CITY now runs across the rooftops with the towers against the sky.
- ch2 CHIP opens close on RESOURCES and the news, then tilts to the chip.
- qa-fit: 0 overflows for pre1+ch1 and ch2, in both aspects.

## Self-scores (16:9 / 9:16), round 4
| section | Form | Light | Depth | Camera | Type | Sync | Idea | Lyrics | Clarity | Style |
|---|---|---|---|---|---|---|---|---|---|---|
| pre1 | 4/4 | 4/4 | 4/4 | 3.5/3.5 | 4/4 | 4.5/4.5 | 4.5/4.5 | 4/4 | 4.5/4.5 | 4/4 |
| ch1 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4.5/4.5 | 4.5/4.5 | 4/4 | 4.5/4.5 | 4/4 |
| ch2 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 | 4.5/4.5 | 4.5/4 | 4/4 | 4.5/4.5 | 4/4 |
Form is limited by A's hand: the fingers read as soft blobs up close, and A is fixing that.

## Next (round 5)
- Score every shot at full size against docs/img/bar and ref/styles. Weakest so far:
  - CITY's first reveal (sparse and dark);
  - ch2 CHIP (the phone is small, so RESOURCES is hard to read);
  - the ONE shot (plain).
- Make sure ch2's ripple reads; the green arrives late in the shot.
- Make sure pre1 P2's cards are still crisp after A's hand changes.

## Resume commands
```bash
cd /Users/intenex/Dropbox/code/iabied-musical
git log --oneline -- src/cinema/heroes/mn-chorus.ts src/cinema/songs/mini/sections/ch1* src/cinema/songs/mini/sections/ch2* src/cinema/songs/mini/sections/pre1*
SP=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/mn-b
# ch1 review times
npx tsx render/frames.ts --video mini-3d --at 51.4,52.6,53.2,54.4,56.0,57.5,59.4,60.3,61.8,63.0,64.5,66.0,68.0,70.0,72.0,74.2,76.0,78.0,80.0 --out $SP/r2 --sheet
# ch2 / pre1
npx tsx render/frames.ts --video mini-3d --at 111.0,112.5,113.8,115.5,117.5,118.9,119.8,121.4,122.5,124.0,125.5,126.8 --out $SP/r2c2 --sheet
npx tsx render/frames.ts --video mini-3d --at 43.6,44.8,45.5,46.9,47.5,48.2,49.0,50.2 --out $SP/r2p --sheet
# crowd close-up debug (ch1's old test camera was removed; use the shots)
npx tsx render/qa-fit.ts --video mini-3d --from 43.2 --to 80.8
npx tsx render/qa-fit.ts --video mini-3d --from 110.6 --to 127.6 --w 1080 --h 1920
# commit only my paths; copy.ts block via:
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "// ============================================================== B · PRE1" "\n// =+ C · " <files>
```
The tree's `npx tsc` may fail in other builders' untracked work in progress. Check my files against HEAD in a worktree, the way I did here (`git worktree add --detach <scratch>/wt HEAD`, copy my files in, then run `npx tsc --noEmit -p .` there).
