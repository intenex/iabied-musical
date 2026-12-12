# The lyric kit (`src/cinema/kit/lyrics.ts`), sweep 10

Film builders may not edit the kit, so their records hold wishes ("Shared wishes" in `NN.md`). This record is the kit builder's: what each wish turned out to be in the picture, what the kit now offers, and the exact line a film adds to turn an option on. Branch `mv9-kit`, worktree `out/wt-mv9-kit`, dev server `bash tools/dev/filmtree.sh mv9-kit 5520`.

## RESUME HERE

- **Round 7 (2026-12-09) is done: four items, each gated, committed and pushed on `mv9-kit`.** (1) `wholeByFirst` waits for an older line carried into the new place, 7c8ee4939: No. 15 changes at three moments. (2) `holdToCut` leaves a rise that runs through a cut in place, 7f9d7556d: no frame changes in any film. (3) No. 08's pale pad under "Fifteen-nineteen." turned down (`I2_SCRIM` 0.3, the kit's `scrim`), 961f2937f: No. 08 changes at 7.70-9.47. (4) No. 15 in 9:16: the scroll moves to the top once "...twenty percent?!" has been sung, not on the cut inside its last word, a522357ad: 9:16 changes at 165.13-165.30 (the range item 1 listed as 165.20-165.30), 16:9 does not.
- **For the lander:** the `Gated head:` line and the per-film `changed:` lines are just below. No. 08's change is a lyric-look change (`scrim` on one shot's look): treat its looks as for any look change (the site's live lyrics read the exported looks).
- **Verified:** see each item's lines in "Round 7 log". **Not verified:** a release render of the changed ranges; flashmeter on them; an independent gater; textfit (not run: no line's wrap, place or word timing changes; the dumps' ink boxes are the same outside the listed frames).
- **Evidence kept** in `out/review/mv10/kit/r7/` (5 MB): the strips, the md5 lists, and the dumps gzipped (`dump/base`: the round's start, cb53d8a79; `dump/i2`: after items 1 and 2; `dump/i4`: No. 15 after item 4, the one to compare No. 15 with; `dump/i2flag`: No. 13 with `&holdtocut=1`; `dump/s08`). To compare two again: `gunzip dump/base/*.gz dump/i2/*.gz`, then `bash tools/mvqa/kitdiff.sh diff <dir> <dir>`. The frames (PNG) and item 1's own dumps (identical to `i2`, 0 frames differ) were removed.
- **Exact next command** (after any kit edit, from this worktree; start the dev server first with `bash tools/dev/filmtree.sh mv9-kit 5520`; 2 to 4 minutes a dump while the release lanes run): `bash tools/mvqa/kitdiff.sh dump 5520 out/review/mv10/kit/r7/dump/<name> gold-3d try-3d ladder-3d && bash tools/mvqa/kitdiff.sh diff out/review/mv10/kit/r7/dump/i2 out/review/mv10/kit/r7/dump/<name>`
- **Next, ranked:** "Not done, and what is left, ranked" at the end (round 7's four come first).

## Round 8: gated head and changed ranges

Gated head: 78b7eabcf (kit option `noGap`, e19228641; No. 12 turns it on, 78b7eabcf). Gates: `npx tsc --noEmit -p .` clean; with the option off, Nos. 12 and 13 dumped in en, both aspects, against the round's start (7ebc448a4): 0 frames differ in all four. With it on, No. 12 dumped in en, ja and zh-Hans and both aspects (6 dumps, 9097 frames each). Bare-slip frames (a slip up, no line over 0.15): before 4 in each dump (103.83, 196.60, 201.07, 204.43), after 0; two lead lines on one slip: 0 before and after. Looked at: 196.567-196.633 in both aspects, before and after (`out/review/mv10/kit/r8/f12b`, `f12a`). No release render, no flashmeter, no independent gater.

### No. 12 (`world-3d`), `noGap` on `DAY` and `NIGHT_PRINT` (`src/cinema/songs/world/look.ts`), against 7ebc448a4
Every range is one slip swap: the hand-off moves by under half a frame and the slip's ease to the new line's width starts with it (a few px).
changed: 16:9, en and zh-Hans: 94.40-94.67, 96.57-96.67, 101.93-102.17, 103.80-103.87, 161.80-162.03, 163.90-164.00, 169.07-169.30, 171.07-171.17, 189.83-190.07, 192.40-192.50, 196.53-196.67, 201.00-201.27, 204.37-204.50, 209.83-210.07
changed: 16:9, ja: 94.40-94.67, 96.57-96.80, 101.93-102.17, 103.80-103.87, 161.80-162.03, 163.90-164.13, 169.07-169.30, 171.07-171.17, 189.83-189.93, 192.40-192.50, 196.53-196.77, 201.00-201.27, 204.37-204.63, 209.83-210.07
changed: 9:16, en: 94.40-94.67, 96.57-96.67, 101.93-102.17, 103.80-103.87, 161.80-162.03, 163.90-164.00, 169.07-169.30, 171.07-171.17, 189.83-190.07, 192.40-192.63, 196.53-196.77, 201.00-201.13, 204.37-204.50, 209.83-210.07
changed: 9:16, ja: 94.40-94.67, 96.57-96.67, 101.93-102.17, 103.80-104.00, 161.80-162.03, 163.90-164.00, 169.07-169.30, 171.07-171.30, 189.83-190.07, 192.40-192.60, 196.53-196.67, 201.00-201.27, 204.37-204.50, 209.83-210.07
changed: 9:16, zh-Hans: 94.40-94.67, 96.57-96.67, 101.93-102.17, 103.80-103.87, 161.80-162.03, 163.90-164.00, 169.07-169.30, 171.07-171.17, 189.83-190.07, 192.40-192.50, 196.53-196.77, 201.00-201.27, 204.37-204.50, 209.83-210.07

## Round 7: gated head and changed ranges

Gated head: a522357ad (items 1, 2, 3 and 4). Gates, after each kit item: `npx tsc --noEmit -p .` clean; the lyric layer of Nos. 13, 15 and 17 dumped in en, ja and zh-Hans and both aspects (18 dumps) and of Nos. 14 and 19 in en (4 dumps), old kit against new; five 1920x1080 frames of Nos. 14 and 19 md5-identical to the round's start. Item 3: `tsc` clean; frame md5 before and after at the range's two ends, both aspects. No independent gater has run; no textfit run. Item 4: `tsc` clean; No. 15 dumped again in en, ja and zh-Hans and both aspects, against item 2's dumps and against the round's start; three 16:9 frames md5-identical before and after.

### No. 08 (`stick-3d`), from `I2_SCRIM` (item 3; a film edit, no kit change)
changed: 16:9 and 9:16, en, ja and zh-Hans (the same frames in each): 7.70-9.47

### No. 15 (`gold-3d`), from `wholeByFirst` in `BOOK` (item 1) and the 9:16 scroll edit in `rocket.ts` (item 4); measured against the round's start, cb53d8a79
changed: 16:9, en, ja and zh-Hans (the same frames in each): 31.67-31.93
changed: 9:16, en, ja and zh-Hans (the same frames in each): 31.67-31.93, 77.63-77.77, 165.13-165.30

### No. 13 (`try-3d`)
changed: none, measured after item 1 and again after item 2 (en, ja, zh-Hans; both aspects; 5400 frames each, 0 differ)

### No. 17 (`ladder-3d`)
changed: none, measured after item 1 and again after item 2 (en, ja, zh-Hans; both aspects; 6217 frames each, 0 differ)

(Item 2 adds no frame to No. 15: 0 of 6829 differ in each of its six dumps. Item 4 widens 9:16's last range from 165.20-165.30 to 165.13-165.30 and changes no 16:9 frame.)

## Opt-in lines for film files (not applied here)

| film | file and place | add | what changes (English times, s) |
|---|---|---|---|
| No. 17 | `src/cinema/songs/ladder/look.ts`, in `export const CLIMB: LyricLook = {`, after `frameRoom: FRAME_ROOM,` | `holdToCut: true,` | 16:9 (57 frames): 56.43-56.50, 65.40-65.47, 68.57-68.63, 71.83-71.87, 75.17-75.23, 84.17-84.23, 87.63-87.70, 90.87-90.93, 103.83-103.87, 106.17-106.23, 112.73-112.80, 118.73-118.80, 121.33-121.37, 124.73-124.77, 137.03-137.07, 140.23-140.30, 143.03-143.07, 146.80-146.87, 156.33-156.40, 162.57-162.63, 171.60-171.67; 9:16 (40 frames): 56.43-56.50, 68.57-68.63, 71.83-71.87, 75.17-75.23, 84.17-84.23, 87.63-87.70, 112.73-112.80, 121.33-121.37, 124.73-124.77, 137.03-137.07, 143.00-143.07, 146.80-146.87, 159.47-159.53, 162.57-162.63, 171.63-171.67 |
| No. 13 | `src/cinema/songs/try/look.ts`, `CHORUS` (on since round 6); `VERSE`, `VERSE_DARK`, `SPACE` (off) | `holdToCut: true,` | `CHORUS`: both aspects 56.50-56.57, 96.87-96.93 (released in round 6). The other three looks: nothing since round 7 (the kit no longer holds 23.10-23.17; measured with `&holdtocut=1`), so they stay off |
| No. 13 | `src/cinema/songs/try/look.ts`, in `export const CHORUS: LyricLook = {` | `echoHoldsSwap: true,` | 16:9: 38.43-39.03, 47.80-48.20, 84.83-85.47, 94.17-94.60, 152.13-152.73 (85 frames); 9:16: 38.43-39.17, 47.80-48.20, 84.83-85.60, 94.17-94.60, 152.13-152.87 (97 frames) |
| No. 15 | `src/cinema/songs/gold/look.ts`, in `export const BOOK: LyricLook = {`, after `clearFirst: true,` | `wholeByFirst: true,` | 16:9 (123 frames): 33.13-33.37, 34.03-34.27, 45.67-45.87, 58.97-59.17, 77.80-78.03, 80.73-80.93, 97.23-97.47, 110.47-110.67, 151.93-152.13, 155.10-155.30, 159.03-159.23, 163.70-163.90, 165.33-165.53, 186.83-187.03, 190.00-190.20, 192.30-192.50, 213.87-214.07; 9:16 (116 frames): 33.13-33.37, 34.03-34.27, 45.67-45.87, 58.97-59.17, 77.63-77.87, 80.73-80.93, 97.23-97.47, 110.47-110.67, 155.10-155.30, 159.03-159.23, 163.70-163.90, 165.20-165.40, 167.70-167.90, 186.83-187.03, 190.00-190.20, 213.87-214.07 |
| No. 08 | `src/cinema/songs/stick/sections/intro.ts`, `I2_SCRIM` at the top, used in `lyrics()` for shot `I2` | APPLIED in round 7 (961f2937f): `scrim: I2_SCRIM` (0.3), both aspects | 7.70-9.47, both aspects, the three languages |
| No. 08 | `src/cinema/songs/stick/look.ts`, in `VOICES` and `VOICES_ON_PAPER` | `holdToCut: true,` | not walked (the walk was cut for time): run `kitflag.sh 5520 holdtocut stick-3d`; its record names 43.97 |

Any other film: run `kitflag.sh` with the flag first; the ranges it prints are the film's `changed:` lines.

## Round 7 log (2026-12-09)

Strips and frames: `out/review/mv10/kit/r7/` (each strip is eight frames, left to right then down, a frame apart). Dumps: `out/review/mv10/kit/r7/dump/`. Tools: `tools/mvqa/kitdiff.sh` (new), `tools/mvqa/lyricswaps.mts --dump full` (new: the kit's whole per-frame record as JSON).

### 1. `wholeByFirst` waits for an older line carried into the new place, 7c8ee4939

- **In the picture first** (No. 15, 9:16, 540x960, and the dump): real, and in three places, not two. `g15-77-before.jpg` (77.600-77.833): from the cut at 77.63 "Stop every alchemist from trying, you included, tonight!" and "The elders never agree on a thing! And think of the cost!" lie on one scroll, both strong, for five frames. `g15-165-before-top.jpg` (165.133-165.367): "Ten or twenty percent?!" jumps from the foot to the top on the cut at 165.20 and "Only crazy people say it's more!" stands over it for four frames. And in BOTH aspects at 31.67-31.77 (`g15-31-before-169.jpg`, 31.633-31.900): "And if you fail?" is printed over the second row of "I'm close! I'm so close! I can feel it in my bones!", then stands alone on that line's two-row scroll for a frame. Round 6's list did not have this one: `wholeByFirst` does not change it, the overprint is older than the option.
- **Why:** all three are the same hand-off. The look moves the scroll on a cut that falls just before the older line's last word ends (77.62 against 77.67; 165.18 against 165.21; 31.65), so the kit takes the older line for one sung across the move and carries it into the new place for its last frames (its last word's end + 0.1 s). The newer line is held to the same move (`PLACE_HOLD`), and a held line skips `clearFirst`'s wait, because the older line is taken to have stayed behind. The two voices' scrolls are different panels, so the hand-off is in place (`crossIn`: the older line does not rise). In 16:9 at 77.6 and 165.2 the scroll moves by less than `PLACE_HOLD.tol` or not at all, the newer line is not held, and it waits: that is why 16:9 was clean there.
- **The fix** (in the option's own block, so only a look with `wholeByFirst` changes): a held line whose hand-off is in place (`crossIn`) waits until the line before it has gone (`goneAt`: that line's window as `active` times it, from the two lines' windows, never from what is on screen at t), then comes in whole, or over the time it has left before its first word. `leaveOf` is `holdOf`'s leave, moved into a function of its own so `goneAt` uses the same rule (no frame changes from the move: every dump outside the ranges is identical).
- **After, looked at:** `g15-77-after.jpg`: the black scroll holds, fades with its words at 77.70-77.77, the red scroll is whole at 77.80 (now the same as 16:9). `g15-165-after-top.jpg`: "Ten or twenty percent?!" alone at the top, fading 165.20-165.30, "Only crazy people say it's more!" whole at 165.33. `g15-31-after-169.jpg` and `g15-31-after-916.jpg`: the red scroll fades alone 31.67-31.73, nothing at 31.77, "And if you fail?" fades in on its own scroll at 31.80-31.93 and is whole by "And" (31.94). Each is clearly better than its before.
- **Every language and aspect, by the dump:** the frames that differ are the same in en, ja and zh-Hans (the three share line times; only the words differ). A count of frames in which two lines' ink boxes overlap with both over 0.25 strong (`over.py` in the session's scratchpad: a few lines of Python over the dump): before, 9:16 9 frames (31.70-31.73, 77.63-77.73, 165.20-165.27) and 16:9 2 frames (31.70-31.73) in each language; after, none in any of the six.
- **Films without the option:** Nos. 13 and 17 dumped in three languages and both aspects, Nos. 14 and 19 (both `clearFirst` films, No. 19 with the same kind of hand-off between two looks' panels) in en and both aspects: 0 frames differ in all 22 dumps. md5 of the 1920x1080 PNG before and after: No. 14 `pc-3d` 92.900, 116.900; No. 19 `life-3d` 160.800, 162.867, 194.633: all five identical (`id-before.md5`, `id-after1.md5`).
- **Left as it is, the film's own choice:** at 165.20-165.30 in 9:16 the older line still jumps from the foot to the top for its last four frames (as it did before round 6: the cut to the note shot falls 0.03 s before "percent?!" ends). The film can keep it at the foot: in `src/cinema/songs/gold/sections/rocket.ts`, `lyrics()`, the 9:16 note-shot line, `t >= T.crazy - RCUT.crazy` becomes `t >= Math.max(T.crazy - RCUT.crazy, T.percent2End + AFTER_LINE)`. Then the older line fades at the foot through the cut (one frame of it, about 30 % strong, on the note shot) and the newer one is whole at the top at 165.23, three frames sooner. Done as item 4 (a522357ad); the newer line still arrives at 165.33, not sooner (it comes 0.12 s before its first word).

### 2. `holdToCut` leaves a rise that runs through a cut in place, 7f9d7556d

- **In the picture first** (No. 13, 16:9, the dump with `&holdtocut=1` on the old kit, `dump/p23holdtocut.txt` against `dump/p23.txt`): as its record says. Without the hold the verse slip's words go 853, 824, 785, 755, then 733 on the cut frame (23.20), 718, 709; held, they stay at 853 to 23.167 and are at 733 on the cut frame, the slip 117 px taller in that one frame. The newer line ("Before, the AI's small...") is not there yet: it waits for the old one (the look is `clearFirst`) and arrives at 23.40.
- **The rule, and why it is narrower than "the same place on both sides".** The first version let the rise run whenever the next section's look put the newer line in the place the older one sits in. Measured, that also changed No. 17: 56.43-56.50 (both aspects), 87.63-87.70 (16:9), 68.57-68.63 and 112.73-112.80 (9:16). Read in the dump and looked at, none of those was better:
  - 87.63 and 112.73: the older line is fading and is gone on the cut. Its panel shifted up and grew (217 to 319 px) while it faded: there is no move on the other side of the cut for it to join.
  - 56.43: the gold chant hands over to the white rap, two different panels. With the frame-room rule the older words went up 11 px and came back down 12 px in the three frames before the cut.
  - 68.57-68.63 in 9:16 (`s17-68-916-held.jpg`, `s17-68-916-free.jpg`, 68.500-68.733): white rap to white rap in the same place, the older line still up after the cut. Free, the backer lifts and grows an empty row under the words in the last three frames of the tower shot; held, it stands still and is in its new shape on the cut frame, as the boss's shot and the boss's line arrive. The held one is the calmer: the jump is part of the cut. That is the same hand-off No. 17's builder fixed with the option in round 6 (seen then in 16:9).
  - What differs in No. 13 is that nothing arrives on the cut: the newer line waits, so held, the slip jumps and stands with an empty row for six frames.
- **So the rise is left alone only when all three hold:** the older line is still up after the cut (`goneAt` > the newer line's arrival + 0.1 s); the look it is sung in now and the look the newer line arrives in, each its own section's and each on screen at its time, give the two lines one ground in one place (`sameAnchor` on the older line's and the newer line's own styling: place, x, theme, font, scale); and the newer line's look is `clearFirst`. Everything else is held as in round 6. To let stacked hand-overs rise too (No. 17's 68.57 in 9:16), drop the `clearFirst` test in `sameAcrossCut`.
- **A runtime change it needed:** one call knows only its own section's look, so `look.at` takes a second argument, `look.at(t, section)`: that section's look then, and whether it is on screen. `src/cinema/song.ts` and the site's live lyrics (`src/i18n/overlay.ts`) answer it; without the argument both behave as before.
- **Measured:** 0 frames differ from item 1's dumps in all 22 (Nos. 13, 15, 17 in en, ja, zh-Hans and both aspects; Nos. 14, 19 in en and both aspects). The five identity frames of Nos. 14 and 19 are md5-identical (`id-after2.md5`).
- **Could No. 13's `VERSE` take the option now? Yes, and it would change nothing.** No. 13 in en, both aspects, with `&holdtocut=1` (the option on `VERSE`, `VERSE_DARK` and `SPACE` as well as `CHORUS`) against the film as it is: 0 of 5400 frames differ in each. On the old kit the same flag changed 23.10-23.17, the one range those looks added. Not switched on: there is nothing for it to do there. `src/cinema/songs/try/EDIT.md` says so.

### 3. No. 08's pale pad under "Fifteen-nineteen.": `I2_SCRIM` 0.3, 961f2937f

- **In the picture first** (8.600; `s08-scrim-916.jpg`: the pad at 1, 0.5, then 0.3, 0; `s08-scrim-169.jpg`: 1, 0.3, 0 from the top): at 1 the dark italic sits in a white oval on the firelit sand, in 16:9 as much as in 9:16 (the critic's row 9 named 9:16 only). At 0 it reads on the sand itself, the unsung word a little muted; at 0.3 the oval is gone as a shape and the unsung word keeps a faint lift. 0.3 is clearly better than 1 in both aspects, so it is on in both.
- **The edit:** `src/cinema/songs/stick/sections/intro.ts`: `I2_SCRIM = 0.3` among the tweakables, `scrim: I2_SCRIM` on the `I2` look; its row in `EDIT.md` ("intro I2"). No kit change.
- **Measured:** the paper ground under that line is drawn 7.700-9.467 (54 frames) in en, ja and zh-Hans and both aspects (the dump, `dump/s08`). Frame md5 before against after (540x960 and 960x540, `s08-frames.md5`): 7.667 and 9.500 identical, 7.700, 8.600 and 9.467 differ, in both aspects; the edited 8.600 is md5-identical to the `&lyricscrim=0.3` frame that was looked at.
- **Not looked at:** ja and zh-Hans as pictures (the same look and times; only the words differ).

### 4. No. 15, 9:16: the scroll moves once "...twenty percent?!" has been sung, a522357ad

- **In the picture first** (9:16, en, 165.133-165.367, a frame apart: `g15-165b-before-a.jpg`, `-before-b.jpg`, `g15-165b-after-a.jpg`, `-after-b.jpg`). Before: the line is whole at the foot to 165.167; on the fool's-cap cut (165.200) it stands at the top, whole, and fades there over four frames (1.00, 0.77, 0.43, 0.10); the next line is whole at the top at 165.333. A finished line showing up in a new place for four frames. After: it fades where it was sung (0.96 at 165.133, 0.63, then 0.30 at the foot on the cut's first frame, a faint band over the table's third row for that one frame), nothing for three frames, and the next line whole at the top at 165.333 as before. One fade in one place through the cut; nothing is drawn in two places. Clearly better.
- **The edit** (the one line named in item 1): `src/cinema/songs/gold/sections/rocket.ts`, `lyrics()`, the 9:16 note shots: the place changes at `Math.max(T.crazy - RCUT.crazy, T.percent2End + AFTER_LINE)`, the film's own rule for a scroll that moves when a line ends (`look.ts`, `AFTER_LINE`). The cut falls 0.03 s before the line's last word ends. Its recipe row is in the film's `EDIT.md`.
- **Why two frames before the cut change:** the kit lets a line go by its look's change (`PLACE_HOLD`), with its 0.1 s fade ending there, as at this film's other place changes. So the fade now starts at 165.13.
- **Measured** (the dump, 6829 frames each): against item 2's dumps, 9:16 differs at 165.13-165.30 (6 frames) in en, ja and zh-Hans alike; 16:9 differs nowhere in any of the three. Against the round's start: 9:16 31.67-31.93, 77.63-77.77, 165.13-165.30; 16:9 31.67-31.93. Frame md5 (`g15-165b-frames.md5`): 16:9 at 165.200, 165.233, 165.267 identical before and after; 9:16 differs at 165.133-165.300 and is identical at 165.333 and 165.367.
- **Not looked at:** ja and zh-Hans as pictures (measured only).

## Round 6 log (2026-12-09)

Pairs and md5 lists: `out/review/mv10/kit/r6/` (`s17-pair124.jpg`, `s17-pair68.jpg`: top row off, then on; `g15-pair77.jpg`: top off, bottom on; `e13-pair.jpg`: off 38.800, then on 38.800, 38.967, 39.067; `scrim-pair.jpg`: as it is, then `?lyricscrim=0`; `idset-base.md5`, `idset-head.md5`, `pen-before.md5`, `pen-after.md5`). Probes were 960x540 or 540x960; the identity sets 1920x1080 and 1080x1920.

### 1. A line whose successor belongs to the next section: `holdToCut` (opt-in), e308e9c28

- **In the picture first** (No. 17, 16:9, 30 fps, 960x540): real. At 124.733 and 124.767 the plate with "IS IT TWO-FIFTY-SEVEN THOUSAND AI CHIPS? / NOBODY CAN DO THAT SUM" lifts and grows a row; the cut to the loop is at 124.80. The same at 68.567-68.633 before the cut to the boss.
- **Why:** an older line starts rising 0.1 s (`STACK_LEAD`) before its successor's window opens, so the successor's words never cross it. Across a section change that window opens at the successor's first word minus 0.12 s, which is the cut (`sectionAt`'s own lead), so the rise's first three frames fall on the old shot.
- **"The word being sung is drawn unsung" is not the hand-off.** "SUM" (sung 124.68-124.91) is lit at 124.700, dim at 124.733 and 124.767, lit at 124.800 with the option on too: that is the neon tube's strike (`TUBE.stutter`: on, 0.12, 0.9, 0.25, on over 0.14 s), which every word of No. 17 does. The line's exit fade does not start before 124.93. Left as it is: it is the film's look.
- **The option:** `LyricLook.holdToCut`. The lead-in does not count while the call's look (place, x, theme, font, scale, and whether its section is the one on screen) is not yet the one the newer line arrives in. The older line keeps its place and its panel its size to the last frame of its shot; from the cut on, every frame is as before.
- **Proof it changes nothing when off:** the same 8 frames before and after, md5 of the 1920x1080 PNG: No. 02 `andyet-3d` 56.800, 113.167; No. 14 `pc-3d` 92.900, 116.900; No. 19 `life-3d` 162.867, 190.833; No. 13 `try-3d` 23.133, 56.433 (each one is inside a lead-in before a section cut, the code path the option touches). All identical.
- **It also holds a fading line that makes room for a line arriving somewhere else.** Walking all of No. 17 (`kitflag.sh`, the kit's own per-frame dump, no GL) found 15 more ranges inside sections, where the look moves the lyric at a shot change: at 65.40-65.47 "Each step up, a smarter..." fades out at the top while its backer lifts 24 px and grows from 133 to 187 px for a line that arrives at the foot (929); with the option it fades where it is. This is No. 13's second wish ("no rise when the newer line's anchor is elsewhere") and No. 08's (`stacksOn` and the held window).
- **Proof of what it changes when on** (`?holdtocut=1`): No. 17, 85 frames round every section hand-off at 960x540 and 540x960, md5 on against off: only 56.433-56.500, 68.567-68.633, 87.633-87.700, 112.733-112.800, 124.733, 124.767, 137.033, 137.067 differ, the same in both aspects; 124.800, 124.833 and 68.667 (the first frames after the cuts) are identical. Looked at: 124.700-124.833 and 68.600-68.667 in 16:9, on and off.

### 2. No. 15's see-through scroll: `wholeByFirst` (opt-in)

- **In the picture first** (16:9, 77.767-77.867, and the kit's own per-frame dump): real. "Stop every alchemist..." (ink scroll) fades out at 77.70-77.77; "The elders never agree..." (red scroll) is then 4 %, 17 %, 31 %, 44 %, 57 %, 71 %, 84 %, 97 % strong at 77.80-78.03 while "The" is sung (77.70-77.89) and "elders" starts.
- **Why:** it is not the cut. The two lines are on different looks' panels, so the newer one waits for the older to go (`clearFirst`'s hand-off from a panel to another look) and arrives 0.09 s after its own first word began; then its ground takes the usual 0.25 s to fade in.
- **The option:** `LyricLook.wholeByFirst`. A line with less than 0.25 s left before its first word fades in over the time left, ground and words together, no rise; with under two frames left, or none, it is whole on its first frame. Lines on time, panel swaps and in-place repeats are untouched.
- **Proof it changes nothing when off:** the 8-frame set of item 1 on this head: identical (No. 02's 113.167 on its second render: see "A frame that is not a pure function of time" below).
- **Proof of what it changes when on** (`?wholebyfirst=1`): the dump at 77.60-78.10: the older scroll's fade is as before (0.90, 0.57, 0.23 at 77.70-77.77) and the red scroll is 1.00 from 77.80. Looked at 16:9 77.767, 77.800, 77.867 off and on (`g15-pair77`): off, no scroll at 77.800 and a ghost at 77.867; on, the scroll whole with "The" lit at 77.800. All of No. 15 walked in both aspects: the ranges in the table, each one a late line's first 0.2 s. Not looked at as pictures: the other 16 ranges, and 9:16.

### 3. The HUD pen: a bug fix that changes no frame, 3d4ae0a15

- `tubeWord` set `lineJoin` and `lineCap` to round on the HUD and on the glow layer before its `save()`, so both stayed round for the page's life; `neonBacker`'s rim was stroked with whatever was set. Now the tube sets its pen inside its own `save()` (on both contexts), and the neon backer and the enamel plate set theirs (`rimPen`): round on the HUD, butt and miter on a fading panel's own layer, which is what each had in a running render with No. 17's `pinHudPen`.
- **The needle is not a leak:** `needleWord`'s `c.lineCap = 'round'` (No. 19) comes after an inner `restore()` but inside the function's outer `save()`/`restore()`. Nothing to fix.
- **Proof No. 17 is unchanged with the workaround in place:** 13 frames, md5 before against after: 1920x1080 in the page order 60.000, 12.000 (enamel plate), 8.600 (the plate fading in, on its layer), 121.100 (the backer fading in, on its layer), 124.767, 124.800, 120.000, 181.000; again as 120.000, 60.000, 8.600 (another page order); 1080x1920 60.000, 121.100. All identical.
- **Proof the pin can go:** with `pinHudPen(cin)` commented out for the probe (never committed), 60.000, 12.000, 121.100 and, in another page, 120.000 then 60.000 are md5-identical to the pinned frames. So the kit's own strokes no longer need it. Before No. 17 removes it: its own HUD strokes (`sections/e-verdict.ts` and `sections/e-rooms.ts` have one `stroke()` each) must set their own cap and join if they relied on the pin; compare a frame of each with and without it.
- Other films never call `tubeWord`, `neonBacker` or `enamelPlate`; the 8-frame set above is identical on the final head as well.

### 4. No. 13's echo under the next line: `echoHoldsSwap` (opt-in), e0cec166e

- **In the picture first** (16:9, 38.800, and the dump at 38.2-39.4): real. "IT'S GOTTA WORK ON THE FIRST TRY!" is swapped out at 38.63-38.70 and "NO SECOND SHOT, NO DO-OVERS, NO REWIND!" stands over "First try!" from 38.73, while "(First try!)" is sung until 39.25.
- **The option** is the wish as No. 13's record wrote it: in `plan()`, the swap starts no earlier than the older lead's own echo's last word start + `REPEAT_HOLD`, capped at the newer line's first word minus `SWAP.min * 2`; the two fades shrink as in any close swap.
- **Proof when on** (`?echoholdsswap=1`): the dump: the older line holds to 38.90, fades at 38.93-38.97, the newer is 0.80 at 39.03 and whole at 39.07, before "No" (39.10); the panel's width eases at 38.73-38.90 as it did at 38.43-38.60. Looked at 38.800 off and on, 38.967 and 39.067 on (`e13-pair`): the echoed line over its echo, then the new line whole after the cut at 39.03, the echo's last word still under it to 39.25 (it is still being sung). The second swap (48.0 to 48.08) read in the dump only. Not looked at as pictures: 84.8-85.5, 94.2-94.6, 152.1-152.7, and 9:16.
- **Proof when off:** the 8-frame set on the head (below).

### 5. The soft scrim's strength: `scrim` (opt-in), f4aab370b

- Nos. 01 and 08 asked for a switch for the pale pad under dark ink (`scrim: 0..1`, `pad: 0`). `LyricLook.scrim` multiplies the soft scrim's strength (default 1; unset, the product is by 1, the same number). Panels are not affected. `?lyricscrim=0.4` sets it for every look that sets none.
- **Proof when off:** the 8-frame set on this head (two of its renders): all identical to the base.
- **Proof when on** (`?lyricscrim=0`): No. 08, 9:16, 8.600 at 540x960 as it is and with the flag (`scrim-pair`): the pale oval under "Fifteen-nineteen." is gone and the dark italic sits on the sand. It reads, with less contrast than on the pad, so a part (0.3 to 0.5) may serve better than 0: the film's call. The line that turns it on: `src/cinema/songs/stick/sections/intro.ts`, `lyrics()`, the `I2` return: `{ ...VOICES_ON_PAPER, place: P ? 0.82 : 0.86, ...(P ? { scrim: 0 } : {}) }`.

### A frame that is not a pure function of time (No. 02, 113.167, found by the identity set; not the kit's)

The same frame, `andyet-3d` 113.167 at 1920x1080, came out in two versions over nine renders: version A (md5 `bce797c8e5...`) seven times, version B (`3d879f0554...`) twice. B differs from A in five single pixels by one level each, at (1069,876), (1105,887), (569,977), (1299,984), (1391,987). The other seven frames of the set never varied.

| kit state | renders | A | B |
|---|---|---|---|
| the base (`origin/mv9-base`), three renders (one just after the kit file was swapped in) | 3 | 3 | 0 |
| + `holdToCut` | 1 | 1 | 0 |
| + the pen fix and `wholeByFirst` | 2 | 1 | 1 |
| + `echoHoldsSwap` | 1 | 0 | 1 |
| the gated head (+ `scrim`), one just after the edit and one in the set | 2 | 2 | 0 |

One kit state gave both versions, No. 02 sets none of the new options, and with them off the kit computes the same numbers as before (read line by line), so this reads as run-to-run noise in that frame under load. It is not proven: B was only ever seen on the later kit states (2 of 5 against 0 of 4). **To settle it:** render that frame ten times on `origin/main` (`npx tsx render/frames.ts --video andyet-3d --base <url> --at 56.800,113.167 --w 1920 --h 1080 --out <dir> --q '&r=1'`, md5 each); one B there clears the kit. Not visible either way (five pixels, one level).

## Not done, and what is left, ranked

From round 7 (the older list follows, numbered as it was):

- **A. No. 15, 9:16, 165.20-165.30: DONE** as round 7's item 4 (a522357ad).
- **B. A stacked hand-over across a cut that keeps the place** (No. 17, 9:16, 68.57-68.63) stays held. Looked at both ways (`s17-68-916-held.jpg`, `s17-68-916-free.jpg`); the held one was kept as the calmer. The director's call: one test to drop in `sameAcrossCut`.
- **C. A rise for a line that is not coming yet** (No. 13, 23.10-23.37, both aspects, as before round 6): the verse slip lifts and grows an empty row for the next section's line, which waits for the slip to go and then arrives at the foot. The call that draws the older line does not know the other call's `clearFirst` wait. With `look.at(t, section)` it could: no rise when the newer line's look makes it wait until the older one has gone. It would change frames in every `clearFirst` film, so it wants a full re-render. Looked at again at the round's end and left: it is not a small edit. Two calls draw the two lines (one per section), and both must change together: the older line's call must not rise and must leave as in a one-section `clearFirst` hand-off (lyrics.ts, the `only(arr[i]) && only(n)` test in the window code), and the newer line's call must stop waiting `CLEAR_FIRST` for a rise that no longer happens. Every film whose sections hand over between `clearFirst` panels would change, so all 19 want measuring in the three languages.
- **D. `wholeByFirst` for a held line in a stacked hand-over** (the older line rises instead of leaving in place): whole on arrival, it could stand over the older line for a frame or two while that one starts to rise. No film has the case (No. 15's dumps show no overprinted frame in any language or aspect); not built.

1. **Nos. 04 and 09, a line handed across a section change** (04: 147.62-147.89, the outgoing line stays its last word's end + 0.25 s and `goneBy` cannot shorten it; 09 D11: the next line's read-ahead across a rail, 26.2, 80.1, 157.3). Both want the same thing: a look option for how long a handed line stays (`handed()`: today `end + 0.25`, at least). Not started.
2. **No. 09 D10**, a chorus line that blurs out and the same words fade in at the same place (23.3, 77.3, 154.4): `repeatInPlace` exists for this; the film has not tried it (its builder's call, not the kit's).
3. **No. 15's wish 2**, the hairline at a word's wipe front on blue ink (132-143). Not looked at.
4. **No. 15's wish 3**, `AFTER_LINE` and `moveAt` living in the kit (a change of place on a line's last instant; a swap planned across a move). The film's workarounds hold; low value.
5. **No. 19**, a woven-tape ground for its two spoken lines (236.4-240.1, 280.8-283.7): a new ground, a builder run of its own.
6. **No. 11**, the scrim centred on an outgoing line's room at 112.3: judged not visible by its own builder.
7. **`holdToCut` as the kit's default.** Every film walked so far shows the rise before a cut (Nos. 13 and 17 here; Nos. 08 and 13's records). Turning it on for all would change those frames in all 19 films at once, so it stays opt-in until a full re-render.
8. **`wholeByFirst` for a backing echo** (it covers lead lines only).

Round 6 gated head (landed in round 6, on `origin/mv9-base`): f4aab370b (kit code and docs; this record is the commit after it). Gates: `npx tsc --noEmit -p .` clean before each commit; the 8-frame set identical to the base on this head; No. 17's 13 frames identical across the pen fix. No independent gater has run.

Round 6, changed (landed): nothing until a film turns an option on (all four options are off by default; the pen fix changes no frame). Once on, the English ranges are in "Opt-in lines for film files" above; ja and zh-Hans have the same shots at their own line times.
