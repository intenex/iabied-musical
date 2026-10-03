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

## Not done yet
- **pre1.ts**: still the placeholder. The plan (storyboard › PRE1):
  - P1 (43.24 → 45.2): the chat. Sable's bubble `PRE1.chat.need`; the keyboard already offers `needChip` before you type; on "(I know)" the chip glows (`knows` hint).
  - P1b (45.2 → 46.9): `want`, and the thumb taps `wantChip` on the 2nd "(I know)"; your bubble appears with a read receipt.
  - P2 (46.9 → 48.6): `PRE1.deck`, 3D cards riffling off the glass past the camera, with the caption `trained`.
  - P3 (48.6 → 51.1): the contact card (silhouette, `file.lines` typing on "file" / "who" / "you"), the caption `everyone`, then a pull back to a wall of thousands of cards.
  - A's API: `MnPhone`, `chatThread`, `suggest`, `keyboard({suggestions, offer, press, check})`, `caption`, `card`.
- **EDIT.md block B**: write the shot table (ORB … DRIFT with the constants at the top of ch1-hook.ts), the mn-chorus API summary and the recipes.
- **mn-e's request**: export these from mn-chorus.ts so the final matches:
  - `toolBadge(c2d, x, y, r, k)`, the badge drawn into any 2D canvas, k = snap-on. Move the canvas drawing out of ch1-badge.ts into the hero, and move the 3D `Badge` there too as `ToolBadge`.
  - `drawTally(cin, text, k)`, the HUD tally chip now inline in ch1-hook.ts's hud().
  - Also the ✓ marks (`drawTapMarks`).
  - Then tell mn-e (and the director) the names.

## Round-1 review of ch1 (frames: scratchpad mn-b/r1, sheet), what to fix next
1. **POCKET**: the denim is far too dark to read as jeans. Only the twill glow through the weave and the hem show. Fixes:
   - raise the ambient/rim on the denim (cool window key plus a warm low bounce);
   - frame wider so the waistband, rivet and scoop all read;
   - the phone's top should stand proud of the scoop and glow.
2. **ORB**: it reads as a big pale disc. Put something behind the glass (the room's window bokeh, or the city): turn the camera so the window is behind it, or add a soft light card. Push the iridescence with A's orb params (glow, spin).
3. **TOOL**: the badge sits too far up-right and too big. Bring `BADGE.dir` inward (about 0.25, 0.22) and set `size` about 0.22. Check portrait.
4. **CHIP** and **ONE**: A's hand and thumb cover the screen and bloom hot.
   - In CHIP, frame lower and wider (CHIP_CAM fill and aimY) so the field, the chip and the thumb's tip all read; keep the thumb resting at the right edge until the tap.
   - In ONE, pass `thumb: { x: 360, y: 820, lift: 9 }` or similar so it rests off the chat, and frame the bubble closer.
   - Tell mn-a if the hand's screen-lit glow is too hot.
5. **CITY / CITY2**: too sparse and dark; the windows need more presence.
   - Raise `CITY_LIT0`, the window glow (`uGlow`) and the facade's moonlight rim.
   - CITY2's camera should show whole lit facades: more windows, bigger.
   - Consider rooftop clutter (tanks, cores) and a few taller towers for a skyline silhouette.
6. **RIPPLE**: works (green wave + tally). Enlarge the tally (it renders small) and make sure the ✓ marks show; check them in hud().
7. **DRIFT**: the bubbles didn't show at 72/75 s. Debug `driftWins` (windows facing the camera path), the bubble size and the `t0`s. The camera dolly should run closer to one facade.
8. Then: portrait pass (`--w 1080 --h 1920`), qa-fit, and three full-size rounds per shot against docs/img/bar and ref/styles.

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
