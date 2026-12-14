# Sweep 10: the director's log (newest first)

Brief: [brief.md](brief.md). The graphics pass, on the user's word of 2026-11-10: Fable 5.2 for graphics agents, 100% of every 5-hour window, until 100% weekly or the Fable weekly limit. Weekly resets 2026-11-15 07:00 UTC. Sweep 9's log: [../sweep9/README.md](../sweep9/README.md).

## 2026-12-12 20:15 UTC on, round 9, the director (RESUME HERE)

Rules: [round9.md](round9.md) (the user's two messages of 2026-12-12, the load rules, critics from sheets of main, no release renders until the round's last landing). The director's running notes: `out/review/mv10/critic9/DIRECTOR.md`.

- **18:26 UTC: the Mac restarted** (WindowServer stopped answering at 18:14 under two render lanes of three workers, dozens of leaked test browsers and two probes). It killed the release daemon, the after-queue script and every agent. The daemon was started again at 20:13 and **stopped at 20:25 on the user's word** ("you can just start rendering once you complete all the current hill climbing"). `out/queue/rolling.txt` still holds the 33 pending jobs of round 8 (14 English lines, then `ja zh-Hans` for all 19); jobs 530 (09 en) and 531 (18 en) were killed mid-render and must start afresh. Nothing is rendering a release.
- **The load gate** (`render/load.ts`, commits `c6d1f3171`, `d0ff626b3`, `652c55fb8`; rule in `CLAUDE.md`): a machine-wide cap on live test browsers (6 away, 3 with the user at the keyboard, 2 while other work loads the machine, 1 slowed while another app holds most of the GPU, 0 when the machine is saturated), a pause between frames for browsers over the cap, short checks ahead of long jobs, nice 10, orphaned browsers killed, and a four-minute limit on a page that stops answering. Test: `IABIED_LOAD_DIR=/tmp/iabied-load-test npx tsx tools/dev/load-gate-test.mts`. State: `npx tsx render/load.ts`.
- **No. 19's owed text gates:** the hang was never the film. Under a busy GPU a frame's command buffer is dropped and Chrome's GPU process waits on it for ever (the page's own timers stop too). The user's app Irodori alone holds 50 to 100% of the GPU. Through the gate, at main: `textfit` whole film, both aspects: 53 + 53 lines measured, 0 failing (20:49 UTC; `out/review/mv10/19/r8/owed/textfit-main.log`). `--fitted` whole film: one fitted block (the title wall), 0 off centre, 0 ink past its box (21:20 UTC, after two lost frames it retried by itself; `fitted-main.log` beside it). So the gates round 8 left owed for No. 19 pass. The ja and zh-Hans audits of No. 19 were not run apart: the language release jobs run them as their gate.
- **Sheets of main for the critics:** `tools/mvqa/filmsheets.mts` into `out/review/mv10/critic9/sheets/NN/` from a dev server at main (`out/wt-r19gates`, port 5619), lowest round 8 verdicts first.

### Round 9

**Wave 1 landed (2026-12-13 03:11-04:30 UTC, the Opus lander `r9-lander`).** Each landing used `out/queue/merge.sh` in `out/wt-director`, with tsc clean every time. No film numbers were passed, so it appended no lines; the queue was set by hand (below). The daemon was not started: `out/queue/rolling.stop` stays. The worktree's only untracked file, `node_modules`, is the symlink tsc needs, not a scratch file, so it stays.
- **`mv10-sync` at `5ea066a5a`** (the reviewed head `5a19e850a` plus two record commits) as **`f49d0d641`**. Word-timing fixes in 02 03 04 05 07 08 09 12 14 15 18, all languages and both aspects, plus the aligner's pinned ends. Ticket: `out/review/mv10/critic9/sync-review.md`.
- **`mv10-lang` at `06156a6f9`** as **`64c154616`**. ja and zh-Hans table strings: 18 ja+zh, 12 ja, 11 ja, 13 zh, 15 zh, 14 zh, 06 zh. No English change.
  - `film-strings --missing` afterwards finds 2 missing strings in ja and 6 in zh-Hans: 18 `{n} = FINE` (not drawn), 19 one, and zh 04 four `{s} THAT STEERS` templates. None comes from this wave, which changed no English string. Left for a language run.
  - The same command also rewrites four English lists (07, 14, 18, 19). They were reverted, not committed.
- **`mv9-16` at `b59f3e494`** (gated `d16b4c1c7`; `16-check.md` all land) as **`15a3cac41`**.
- **`mv9-17` at `6ac5c3ee4`** (gated `664bd01c5`; `17-check.md` all land; with round 8's default-off `ROW_FILM` in `ld-neon.ts`/`ld-ladder.ts`, on the director's word) as **`4deb8e23a`**.
- **Looks:** the English read-along looks were re-exported (`tools/i18n/looks.ts`, dev server 5442 in `out/wt-director`, through the gate as `LOAD_CLASS=bulk`) for 02 03 05 07 08 09 12 14 15 18 as **`28e6573e9`**.
  - The diff touches only those ten `public/lyrics/looks/*.json`.
  - Inside each file, only the moved word and line `t0`/`t1` changed, plus the per-frame look runs at those lines (No. 09's look list grew by 60 entries at the pinned final end, which renumbers its later indexes).
  - No. 04's looks wait for `mv9-04`. That branch conflicts with this one in `go-hard.json` timing; take `mv9-04`'s side, as `sync-review.md` says.
- **Checks on main:** `check-timing.ts` ok for all 19 songs.

**Queue (`out/queue/rolling.txt`; backup `rolling.txt.bak-r9w1`).**
- **The ranges file has one set per film per sha, with no language field.** To keep en and ja/zh-Hans apart:
  - Every pending English line is at `4deb8e23a`, with `ranges/NN-4deb8e23.txt`.
  - Every `ja zh-Hans` line is at `28e6573e9` (the film is identical: the looks are not a render input), with `ranges/NN-28e6573e.txt`.
  - **Trap:** the next `merge.sh` (`requeue.py`) copies each line's file to the new sha in file order, so the ja/zh-Hans file overwrites the English one. The English jobs then patch a superset. That is safe, only slower. To stay exact, move the English lines to a different sha from the ja lines again.
- **What each file holds:**
  - English: the unreleased round 8 ranges (`NN-7428b769.txt`; none for 04 05 07 16 17, released at round 8), unioned with this wave's ranges for all languages.
  - ja/zh-Hans: round 8 ranges, unioned with this wave's ranges, unioned with `mv10-lang`'s ranges for either language.
  - Wave 1 ranges carry half a second of margin; round 8 ranges are as they were.
  - No. 13 stays a whole-film render, with no `13-*` file.
- **Jobs 530 (09 en) and 531 (18 en)**, killed mid-render, are commented out and start afresh as lines 689 and 690. Their leftovers (`out/wt-rolling-530-en`, `-531-en`, `rolling.state/530-*`, `531-*`, partial `out/release/mv` folders) go when the queue next runs.
- Lines 670-688 are commented `# moved` and re-appended as 696-714, so English goes first.
- **38 pending lines:**
  - **19 English:** 543 08, 556 01, 557 11, 572 06, 588 03, 589 12, 590 19, 609 02, 610 15, 629 14, 649 13 (full), 669 10, 689 09, 690 18, 691 04, 692 05, 693 07, 694 16, 695 17.
  - **19 `ja zh-Hans`:** 696-714, for 03 12 13 17 10 16 04 05 07 09 18 08 01 11 06 19 02 15 14.
- **English ranges (`-4deb8e23`), new for these films** (01, 06, 10, 11, 19 keep round 8's ranges unchanged):
  - 04: 41.62-46.74
  - 05: 65.47-68.10
  - 07: 111.16-115.87, 134.21-139.49
  - 16: 29.60-32.70, 37.60-41.10, 189.20-191.90, 216.00-220.90
  - 17: 60.00-63.00, 112.30-114.70, 128.40-140.00, 192.50-203.50
  - 02: adds 152.00-176.77
  - 03: adds 47.38-54.30, 83.94-86.59, 92.88-101.10, 111.53-114.14, 118.54-125.50, 177.98-184.84
  - 08: adds 132.44-136.00, 203.71-242.50
  - 09: adds 46.66-52.01, 159.30-177.50
  - 12: nothing new (205.36-210.21 is inside 188.83-224.50)
  - 14: adds 85.40-88.03
  - 15: adds 221.26-227.61
  - 18: adds 68.19-73.11, 173.45-180.75
- **ja/zh-Hans (`-28e6573e`):** each film's round 8 set, plus the same additions, plus:
  - 04: 41.62-46.74, inside 37.90-48.60
  - 05: 65.47-68.10
  - 07: 110.45-115.87, 119.70-139.49
  - 16: the four ranges above
  - 17: 60.00-63.00, 112.30-114.70, 128.40-143.70
  - 06: 14.00-22.50
  - 11: 24.50-38.10
  - 12: 0.00-187.00
  - 14: 116.30-130.00
  - 15: 173.00-211.00
  - 18: 51.00-73.11, 103.00-147.90, 156.50-180.75

**Wave 2 landed (2026-12-13 06:06-06:15 UTC, `r9-lander`).** Same method as wave 1: `merge.sh`, tsc clean each time, no lines appended by it, daemon not started (`rolling.stop` stays).
- **`mv9-04` at `a193152a4`** (gated `0f9e480c9`; `04-check.md`: all land, `ghcave16` on the director's later `land` of the softened version) as **`64c6f15fe`**. No conflict (the branch already held main's timing). The new sung line 23 "That's the site where AI builders share their files, the place" (87.80-90.58) is in `public/lyrics/looks/go-hard.json` on main (55 lines, every line's times equal to the timing file's). Not re-exported.
- **`mv10-lang` at `a635c969e`** (`lang2-review.md`: No. 18's `{n}＝合法`, No. 04's zh-Hans keep fragments) as **`48eb3c806`**. No conflict with `mv9-04` in `zh-Hans/go-hard.json`.
- **`mv9-07` at `75e96ba58`** (gated `d902ff2ff`; `07-check.md` all land) as **`326526277`**. Its corrected ranges were used.
- **`mv9-18` at `e92bcbe3d`** (gated `17ac708ef`; `18-check.md` land; `sd-stadium.ts` by the director's exception) as **`fe6338b20`**. Its corrected ranges were used.
- **`mv9-05` at `36e8bfad7`** (`05-check.md` all land; curly apostrophes, ja and zh-Hans keys renamed) as **`19230ac73`**, landed last. Its corrected ranges were used: 8.4-10.5, 14.0-22.0, 36.5-47.6, 51.3-57.6, 69.2-70.4, 77.9-114.5, 119.9-124.1, 154.7-169.85, for every language and both aspects. Its 16:9-only, 9:16-only and ja-only ranges lie inside those.
- **Checks on main:** `check-timing` ok for all 19 songs (No. 04: 55 lines); `tools/i18n/check.ts ja zh-Hans`: 1198/1198 lines in each, after the last merge.
- **`film-strings --missing`** lists four changed English strings as missing in ja and zh-Hans: 04 `the test’s rules. It knows.` and `the site where AI builders share their files`, 07 `OLD TIMES' SAKE`, 18 `COLOUR SIDE`. No. 05's review counts 22 old straight spellings the same way.
  - These are the *old* strings. They come from stale scan records in `out/i18n/scan/`. They are in no copy.ts and no word list.
  - The new strings are keyed in both tables.
  - A `--scan --rescan` of 04, 05, 07 and 18 (a gated browser job) is owed. It should clear them. Not run.
- **Trailer shots touched** (the trailer is re-cut later):
  - 04 `e-log2` (115.2-122.1): English only, one glyph, ’ to '.
  - 18 `c-world` (174-208): COLOUR to COLOR.
  - 05 `e-cheat` (119.9 to about 126.9): its tail holds NOBODY TAUGHT IT THIS PART and the curly “all passed” note.
  - The tickets name no other trailer, hero or tile shot.

**Queue after wave 2.**
- The scheme is unchanged:
  - Every pending English line is at `19230ac73` with `ranges/NN-19230ac7.txt`.
  - Every `ja zh-Hans` line is at the commit that carries this entry, with `ranges/NN-<its sha8>.txt` (the same film; README only).
  - Each file is wave 1's file for that language (copies in `out/review/mv10/critic9/lander/w1ranges/`), unioned with wave 2's ranges for that language, with half a second of margin.
- **English-only ranges** (04's apostrophe 113.5-123.6; 07's 112.2-117.4; 18's 47.8-50.2, 103.97-107.6 except 103.97-105.07, 128.88-134.6, 157.6-165.5, 182.0-186.7, 189.4-190.7) are only in the `-19230ac7` files.
- 16:9-only ranges apply to both aspects, because the format has no aspect field. That is safe and a little slower.
- The `merge.sh` trap from wave 1 still applies: the next requeue gives English lines the ja/zh-Hans file.
- **38 pending lines, unchanged in number and order** (19 English 543-695, 19 `ja zh-Hans` 696-714).
- **New this wave:**
  - 05 en: 7.90-11.00, 13.50-22.50, 36.00-48.10, 50.80-58.10, 65.47-68.10, 68.70-70.90, 77.40-115.00, 119.40-124.60, 154.20-170.35
  - 05 ja/zh: 7.90-11.00, 13.50-22.50, 27.60-60.00, 65.47-68.10, 68.70-70.90, 77.40-115.00, 119.40-170.50
  - 04 en: 41.62-46.74, 82.80-91.60, 93.70-99.90, 113.00-124.10, 138.40-142.50, 155.70-159.60
  - 04 ja/zh: 37.90-48.60, 58.40-64.00, 82.80-91.60, 93.70-100.50, 104.50-124.10, 128.00-131.20, 133.00-137.00, 138.40-145.30, 147.00-159.70, 184.30-190.00
  - 07 en: 26.50-31.45, 66.50-94.40, 111.16-117.90, 134.21-139.49, 146.40-150.80
  - 07 ja/zh: round 8's set with 66.50-94.40 and 146.40-150.80 added (26.50-31.45 joins 19.70-31.45)
  - 18 en: 10.80-21.70, 41.90-50.70, 68.19-73.11, 103.47-108.10, 113.20-147.90, 156.60-166.00, 173.45-180.75, 181.50-187.20, 188.90-191.20
  - 18 ja/zh: 10.80-21.70, 41.90-48.50, 51.00-73.11, 83.50-87.70, 103.00-147.90, 156.50-180.75
- Every other film's files are wave 1's, unchanged.

**Wave 3a landed (2026-12-13 09:51-10:25 UTC, `r9-lander`).** Same method as before: `merge.sh`, tsc clean each time, fetch before every push (another machine pushes the June and Felix films; nothing under `src/show/` touched), no daemon (`rolling.stop` stays).
- **`mv9-15` at `1de85793a`** (`15-check.md` all land) as **`545e7784f`**. Ranges for every language (the union, as the ticket allows):
  - 9:16: 28.0-31.8, 51.7-55.1, 194.2-195.8
  - 16:9: 51.7-55.1
  - both aspects: 49.7-51.3, 53.0-55.0, 58.2-71.5, 100.6-103.3, 110.3-123.2, 116.6-119.95, 147.0-173.6, 195.9-207.0
  - No trailer, hero or tile shot.
- **`mv9-08` at `c07a3a961`** (`08-check.md` all land, with the director's line for `row`'s first lyric) as **`98a606b21`**. These are the ticket's corrected ranges:
  - 16:9: 52.2-54.8, 71.2-75.9, 81.4-86.4, 107.3-110.2, 175.5-181.4
  - 9:16: 52.2-54.8
  - English only: 123.3-128.7, 186.6-199.8, 199.7-207.1
  - `far` 91.3-157.5 is dropped (the ticket proves it).
  - No trailer shot touched.
- **`mv9-02` at `5e9c0af38`** (`02-check.md` all land; `heroes/cards-hand.ts` by the director's exception, off by default in the hero) as **`283a4dd31`**. Ranges:
  - both aspects, every language: 35.9-69.1, 125.4-173.85
  - English only: 100.4-102.8
- **Word lists:** the English lists of 02, 04, 05, 07, 08, 15 and 18 were rescanned, one film and one aspect per gated launch (`out/review/mv10/critic9/lander/rescan.sh`, all seven within their 15 minutes). The lists were then rebuilt from both aspects' scans, because a one-aspect `--scan` writes a one-aspect list. Committed as `cec8ce8be`.
  - `--missing` afterwards: ja and zh-Hans each lack only 15's `PLATE VII · THE FIGVRES` (`FIGLAB.plate`, never drawn) and 19's older one. The stale old spellings of wave 2 are gone.
- **Checks on main:** `check-timing` ok for all 19 songs; `check.ts ja zh-Hans`: 1198/1198 in each.

**Queue after wave 3a.**
- English lines are at `283a4dd31` (`NN-283a4dd3.txt`).
- `ja zh-Hans` lines are at the commit carrying this entry, which has the same film (only lists and README changed since).
- English-only ranges are in the English files only.
- 38 pending lines, as before.
- New ranges this wave:
  - 02 en: 1.00-12.46, 35.40-69.60, 71.35-78.20, 99.90-103.30, 112.70-113.90, 124.58-176.77, 178.12-192.50, 193.90-210.02
  - 02 ja/zh: the same without 99.90-103.30
  - 08 en: 13.10-16.10, 37.80-55.30, 66.50-92.00, 94.70-118.60, 122.80-129.20, 132.44-136.00, 143.50-150.00, 175.00-242.50
  - 08 ja/zh: 13.10-16.10, 37.80-55.30, 66.50-92.00, 94.70-118.60, 132.44-136.00, 143.50-150.00, 175.00-187.20, 203.71-242.50
  - 15 en: 17.50-86.50, 96.50-123.70, 126.70-131.50, 142.80-145.70, 146.50-207.50, 221.26-227.61
  - 15 ja/zh: the same with 146.50-211.00

**Wave 3b landed (2026-12-13 10:19-11:20 UTC, `r9-lander`).** Same method as before (`merge.sh`, tsc clean each time, fetch before every push, nothing under `src/show/` touched, no daemon).
- **`mv9-09` at `0bbde8994`** as **`8367b8bf3`**.
  - That sha is the reviewer's head `2a68d9502` plus the `qznobel` follow-up `114594f8a` (9:16 `br2.ts`) and its record. `09-check.md` marks all land, the follow-up included.
  - The ticket's corrected ranges were used:
    - every language: 9:16 62.7-63.8, 103.8-105.4, 138.6-144.3, 157.0-160.2, 170.9-172.9, 179.0-184.2; 16:9 65.2-66.8, 157.0-160.2, 179.0-184.2
    - English only: 121.5-142.0 (the newspaper's `panelist`)
  - Trailer `c-yes` (11.5) lies outside every range.
- **`mv9-01` at `e18f82fdd`** as **`3157ecd17`**, using the final section "Finished by r9v-01b".
  - English is the union of the 16:9 and 9:16 lists: 46.1-50.1, 58.3-66.0, 82.3-88.5, 96.3-138.3, 141.0-143.6, 148.8-151.7, 185.6-189.6, 199.9-204.0, 214.1-227.3.
  - **ja and zh-Hans are the whole film.** The new board labels change the flap drum's character set, so every board shot changes.
  - **Trailer step later:** `o-fall`, `b-out` and the homepage lights-out take are touched.
- **`mv9-11` at `e128d5c5d`** as **`b29ce6522`**. The new whispered line 73 changes the score, lyrics, anchors, timing and the ja/zh-Hans lyric files, by the director's exception.
  - On main, `public/timing/sable-mini.json`, `songs/11-sable-mini/timing.json` and `public/lyrics/looks/sable-mini.json` equal the branch's.
  - `check-anchor-ends.py`: all 19 songs within 1 ms; No. 11's line 73 end 209.880 is 0.0 ms off.
  - The ticket's final ranges were used:
    - en: 9.0-18.7, 36.9-41.1, 43.3-127.3, 136.0-191.0, 208.3-212.1
    - ja/zh-Hans: 9.0-14.2, 92.5-110.0, 137.3-138.4, 180.7-183.5, 204.8-212.1, and 9:16 148.4-150.8
  - **No. 11's clean cut needs its overlay (`public/lyrics/looks/sable-mini.json`) redeployed with the release.**
- **Word lists:** the English lists of 09, 11 and 01 were rescanned and rebuilt from both aspects as `90f682a49`.
  - No. 09's 16:9 scan is from 10:35 UTC (after its merge). The first try of 09's 9:16 and 01 ran out of their 15 minutes; the second run got the slot.
  - `--missing`: ja and zh-Hans lack only 15's `PLATE VII · THE FIGVRES` (never drawn) and 19's older one.
- **Checks on main:** `check-timing` ok for all 19 songs; `check.ts ja zh-Hans` 1199/1199 in each (No. 11: 74/74).

**Queue after wave 3b.**
- English lines are at `b29ce6522` (`NN-b29ce652.txt`).
- `ja zh-Hans` lines are at the commit carrying this entry. That commit has the same film; only the word lists and README changed since.
- 38 pending lines.
- **No. 01's `ja zh-Hans` line is a full render**, like No. 13: there is no `01-<sha8>.txt` at its sha.
  - **Trap, worse than the superset one:** the next `merge.sh` (`requeue.py`) copies the English line's `01-b29ce652.txt` to the new sha. That would turn No. 01's ja/zh-Hans job into a patch with English's ranges.
  - After any later merge, delete `out/queue/ranges/01-<newsha8>.txt` and give the English line its own sha again, or render No. 01 ja/zh-Hans in full by hand.
- New ranges this wave:
  - 09 en: 1.00-4.20, 15.50-21.50, 22.70-24.30, 25.50-33.50, 46.66-52.01, 60.00-73.10, 75.70-78.73, 78.97-90.80, 96.00-109.40, 110.20-144.80, 153.13-177.50, 178.50-184.70
  - 09 ja/zh: the same, except 110.20-122.20, 133.10-136.20 and 137.03-144.80 in place of 110.20-144.80
  - 01 en: 0.00-4.10, 17.81-22.84, 45.60-50.60, 57.70-66.50, 81.80-89.00, 95.80-162.90, 185.10-190.20, 197.20-205.60, 213.60-227.30
  - 01 ja/zh: full
  - 11 en: 5.40-19.20, 31.90-41.60, 42.80-127.80, 135.50-191.50, 207.80-212.10
  - 11 ja/zh: 5.40-14.70, 24.50-38.10, 42.80-60.10, 61.23-67.10, 69.50-81.10, 91.17-119.60, 120.80-126.10, 136.80-142.30, 147.90-154.10, 155.20-156.90, 160.70-162.20, 164.80-166.60, 167.90-174.90, 177.90-184.00, 204.30-212.10

**Wave 4 landed (2026-12-13 11:44-12:50 UTC, `r9-lander`).** Same method (`merge.sh`, tsc clean each time, fetch before every push, nothing under `src/show/`, no daemon).
- **`mv9-10` at `b19b517d8`** (`10-check.md` all land, with the reviewer's `linegone10`) as **`887689d14`**. These are the ticket's corrected ranges:
  - every language, both aspects: 14.5-48.5, 61.8-67.4, 72.8-74.9, 229.0-233.1
  - every language, 16:9: 158.7-162.0, 201.9-204.8
  - English only: 56.5-61.5, 82.0-109.7, 152.9-179.7, 202.4-225.4
  - **Trailer:** `r-chips` (16.75), `r-hours` (19.95), `r-tunnel` (37.3), the 9:16 tail of `r-sable` and `b-spiral` (212.4, en) lie inside these ranges. The reviewer found single frames equal to main, but the trailer step should take them from the new render.
- **`mv9-13` at `87296c609`** (the ticket's `4a3ccd1eb` plus `SHADOW_READ` in `sections/intro.ts`; `13-check.md` all land) as **`23bbe8972`**.
  - **No. 13 is a whole-film render in all three languages** (the director's decision).
  - The new count-in line changes the score, lyrics, anchors, timing and the ja/zh-Hans lyric files, by the director's exception.
  - On main, `public/timing/first-try.json` and `public/lyrics/looks/first-try.json` equal the branch's. The anchor-ends check passes for all 19 songs.
  - **No. 13's clean cut needs its overlay (`public/lyrics/looks/first-try.json`) redeployed with the release.**
- **`mv9-06` at `407ac571e`** (`06-check.md` all land; `heroes/cn-birds.ts` by the director's exception) as **`41e8bc349`**.
  - Every language: 16:9 108.9-114.8, 138.6-144.4, 166.4-169.0, 175.4-177.6; 9:16 90.42-93.8, 108.9-114.8, 138.6-144.4, 156.1-159.5, 166.4-169.0, 175.4-177.6.
  - No string changed; no trailer shot.
- **`mv9-14` at `af881bdda`** (`14-check.md` all land; `heroes/pc-room.ts` by the director's exception) as **`2a267f09d`**.
  - Every language, both aspects: 178.2-179.5, 190.8-200.9, 201.4-236.0.
  - No string changed; no trailer shot.
- **Word lists:** No. 13's English list was rescanned (both aspects) as `c344bbd9b`.
  - **No. 10's rescan is still owed:** two tries of 15 minutes each never got the render slot.
  - Its stale scan makes `--missing` list 8 old spellings for No. 10 in ja and zh-Hans (WEIGHTS for NUMBERS, straight apostrophes). The tables carry the new forms.
  - The run: `LOAD_CLASS=bulk nice -n 10 npx tsx tools/i18n/film-strings.mts --scan --rescan --aspects landscape --base <a dev server at main> sixteen-3d`, then `--aspects portrait`, then the build without flags (`film-strings.mts sixteen-3d`) so the list holds both aspects.
- **Checks on main:** `check-timing` ok for all 19 songs; `check.ts ja zh-Hans` 1200/1200 in each.

**Queue after wave 4.**
- English lines are at `2a267f09d` (`NN-2a267f09.txt`); `ja zh-Hans` lines are at the commit carrying this entry (same film).
- 38 pending lines.
- **Full renders, with no ranges file at their sha:** No. 13 en and ja/zh-Hans, and No. 01 ja/zh-Hans.
  - The trap stands: after any merge, delete the copied `01-<newsha8>.txt` and `13-<newsha8>.txt` if they appear for the sha of a full-render line.
- New ranges this wave:
  - 10 en: 11.50-53.50, 56.00-75.40, 81.20-110.20, 123.35-124.55, 135.50-138.50, 138.70-142.95, 148.80-180.20, 201.20-225.90, 228.50-233.60
  - 10 ja/zh: 11.50-53.50, 61.30-75.40, 81.20-87.50, 99.50-104.50, 123.35-124.55, 135.50-138.50, 138.70-142.95, 148.80-155.00, 158.20-164.50, 167.50-179.50, 201.20-207.50, 210.00-212.40, 218.50-225.50, 228.50-233.60
  - 06 en: 31.30-38.80, 72.70-101.40, 108.40-115.30, 138.10-169.50, 174.90-180.95, 185.50-188.20, 197.60-200.60, 204.00-231.40
  - 06 ja/zh: the same with 14.00-22.50
  - 14 en: 0.00-29.60, 85.40-88.03, 89.50-93.60, 96.30-101.50, 116.30-118.70, 124.50-129.80, 137.00-142.30, 166.00-168.80, 170.40-180.00, 190.30-236.50, 254.70-262.20
  - 14 ja/zh: the same with 116.30-130.00

**Wave 5 landed (2026-12-13 12:47-13:00 UTC, `r9-lander`).** Same method (`merge.sh`, tsc clean each time, fetch before every push, nothing under `src/show/`, no daemon).
- **`mv9-03` at `d7bcc732e`** (the Cinema video `grown-3d`, catalog `grown-not-crafted`, queue number 03 as in earlier rounds) as **`a9334c6d6`**.
  - `echohold` is landed OFF (`?echohold=1` opts in), so its range is dropped.
  - Ranges, every language:
    - 9:16: 97.1-106.7, 148.9-159.6, 222.9-225.45
    - both aspects: 26.6-40.7, 62.9-66.6, 134.0-139.2, 193.2-196.8, 100.5-106.7
  - No English-only range.
- **`mv9-12` at `404d3936b`** (`heroes/wd-print.ts`: a default-off option; No. 19 also imports the file and is proven unchanged) as **`e1bad778d`**. Ranges:
  - every language, both aspects: 202.3-203.7
  - English only: 70.3-75.1 (AIS to AIs)
  - ja and zh-Hans only: 210.2-228.0 (`wdcartfit`, the CJK night cartouche)
  - **Trailer:** `b-probes` (220.6) lies inside the ja/zh-Hans-only range; the English trailer is untouched (English 220.6 hashes the same as main).
- **Word lists:** the English lists of 10 (owed from wave 4), 03 and 12 were rescanned in both aspects as `c77b839dd`. `--missing` now lists only 15's never-drawn `PLATE VII` and 19's older string in each language. No word list is owed.
- **Checks on main:** `check-timing` ok for all 19 songs; `check.ts ja zh-Hans` 1200/1200.

**Queue after wave 5.**
- English lines are at `e1bad778d` (`NN-e1bad778.txt`); `ja zh-Hans` lines are at the commit carrying this entry (same film).
- 38 pending lines.
- Full renders still have no ranges file: No. 13 in every language, No. 01 ja/zh-Hans.
- New ranges this wave:
  - 03 en and ja/zh (the same): 0.00-2.63, 24.90-41.20, 47.38-54.30, 62.40-67.10, 83.94-86.59, 92.88-107.20, 111.53-114.14, 118.54-125.50, 133.50-139.70, 148.40-166.50, 177.98-184.84, 192.70-197.30, 222.30-225.95
  - 12 en: 16.50-44.50, 45.00-62.50, 69.80-75.60, 79.50-187.00, 188.83-224.50, 240.40-242.50, 258.00-297.50
  - 12 ja/zh: 0.00-187.00, 188.83-228.50, 240.40-242.50, 258.00-297.50

**Wave 6 landed (2026-12-13 13:19 UTC, `r9-lander`).**
- **`mv9-19` at `43a8fbacc`** (`19-check.md` all land; `wl-frame`, `wl-label`, `wl-light` changed off by default, only this film imports them) as **`87de14d13`**.
- Ranges, every language: 16:9 0-7.2, 7.2-11.0, 155.47-160.97, 239.26-240.10; 9:16 7.2-11.0, 34.96-38.32, 155.47-160.97, 239.26-240.10.
- No string changed, so there is no rescan; no trailer shot.
- Checks on main: `check-timing` ok for all 19 songs; `check.ts ja zh-Hans` 1200/1200.

**Round 9 closed for landing: all 19 films of round 9 are on main** (the table below is updated for waves 7-27). The daemon has not been started (`out/queue/rolling.stop` stays); nothing has rendered.

Queue:
- 38 pending lines: 19 English at `87de14d13`, then 19 `ja zh-Hans` at the commit carrying this entry (the same film).
- Each line patches the ranges below over its release on disk: unreleased round 8 ranges, every round 9 wave, half a second of margin on round 9.
- A full render has no ranges file at its sha.
- **Before any later merge:** `merge.sh` gives English lines the ja/zh-Hans file. It would also turn No. 01's ja/zh-Hans full render into a patch, through a copied `01-<sha8>.txt`. Delete that copy and give the two languages separate shas again.

| No. | English | ja and zh-Hans |
|---|---|---|
| 01 | 0.00-7.70, 17.81-22.84, 29.90-32.91, 45.60-50.60, 57.70-66.50, 81.80-89.00, 95.80-162.90, 185.10-190.20, 197.20-205.60, 213.60-227.30 | full render |
| 02 | 1.00-12.46, 35.40-69.60, 71.35-78.20, 99.90-103.30, 112.70-113.90, 124.58-176.77, 178.12-192.50, 193.90-210.02 | 1.00-12.46, 35.40-89.80, 99.95-101.60, 112.70-124.50, 124.58-176.77, 178.12-192.50, 193.90-210.02 |
| 03 | 0.00-2.63, 24.90-41.20, 47.38-54.30, 62.40-67.10, 83.94-86.59, 92.88-107.20, 111.53-114.14, 118.54-125.50, 133.50-139.70, 148.40-166.50, 177.98-184.84, 192.70-197.30, 222.30-225.95 | 0.00-10.18, 24.90-41.20, 47.38-54.70, 62.40-67.10, 82.15-86.59, 91.08-107.20, 111.53-114.14, 118.54-125.90, 133.50-139.70, 148.32-166.50, 171.40-173.20, 177.98-185.24, 192.70-197.30, 222.30-225.95 |
| 04 | 41.62-46.74, 82.80-91.60, 93.70-99.90, 113.00-124.10, 138.40-142.50, 155.70-159.60 | 37.90-48.60, 58.40-64.00, 82.80-100.50, 104.50-124.10, 128.00-131.20, 133.00-137.00, 138.40-145.30, 147.00-166.40, 184.30-190.00 |
| 05 | 7.90-11.00, 13.50-22.60, 36.00-48.10, 50.80-58.10, 65.47-68.10, 68.70-70.90, 77.40-115.00, 119.40-124.60, 154.20-170.35 | 7.90-11.00, 13.50-22.60, 27.60-115.00, 119.40-170.50 |
| 06 | 31.30-38.80, 72.70-101.40, 108.40-115.30, 138.10-169.50, 174.90-193.80, 197.60-200.60, 204.00-231.40 | 5.90-9.70, 14.00-22.50, 31.30-38.80, 72.70-101.40, 108.40-115.30, 138.10-174.70, 174.90-193.80, 197.60-200.60, 204.00-231.40 |
| 07 | 26.50-31.45, 66.50-94.40, 109.00-117.90, 127.80-139.49, 146.40-150.80 | 4.44-12.00, 19.70-31.45, 51.20-52.45, 58.40-63.60, 65.10-66.37, 66.50-94.40, 97.15-98.40, 103.20-104.42, 108.76-116.90, 119.70-139.64, 141.10-150.80, 157.60-163.40, 172.10-178.50, 180.95-182.22 |
| 08 | 13.10-16.10, 37.80-55.30, 66.50-92.00, 94.70-118.60, 122.80-129.20, 132.44-136.60, 143.50-150.00, 175.00-242.50 | 13.10-16.10, 37.80-55.30, 66.50-92.00, 94.70-118.60, 127.86-136.60, 142.50-158.00, 175.00-187.20, 193.66-242.50 |
| 09 | 1.00-4.20, 15.50-33.50, 46.66-52.01, 60.00-73.10, 75.70-78.73, 78.97-90.80, 96.00-109.40, 110.20-144.80, 153.13-177.50, 178.50-186.60 | 1.00-4.20, 15.50-191.50 |
| 10 | 11.50-53.50, 56.00-75.40, 81.20-110.20, 123.35-124.55, 135.50-142.95, 143.90-180.20, 201.20-225.90, 228.50-233.60, 237.40-249.10 | full render |
| 11 | 5.40-19.20, 31.90-41.60, 42.80-127.80, 135.50-191.50, 207.80-212.10 | 5.40-15.47, 24.50-38.10, 42.80-60.10, 61.23-67.10, 69.50-81.10, 91.17-119.60, 120.80-126.10, 136.80-142.30, 147.90-154.10, 155.20-156.90, 160.70-166.60, 167.90-174.90, 177.90-184.00, 204.30-212.10 |
| 12 | 16.50-44.50, 45.00-64.24, 69.80-75.60, 79.50-187.00, 188.83-224.50, 232.94-245.14, 258.00-297.50 | full render |
| 13 | full render | same as English |
| 14 | 0.00-29.60, 52.68-55.67, 85.40-88.03, 89.50-93.60, 96.30-101.50, 116.30-118.70, 124.50-129.80, 137.00-142.30, 164.10-168.80, 170.40-186.75, 190.30-236.50, 254.70-262.20 | 0.00-29.60, 30.41-35.39, 52.68-55.67, 81.60-130.00, 137.00-142.30, 144.80-264.40 |
| 15 | 17.50-86.50, 96.50-123.70, 126.70-131.50, 142.80-145.70, 146.50-207.50, 221.26-227.61 | 17.50-86.50, 96.50-123.70, 126.70-131.50, 142.80-145.70, 146.50-211.00, 217.16-227.61 |
| 16 | 29.60-32.70, 37.60-41.10, 189.20-196.17, 216.00-220.90 | 0.00-13.30, 13.88-18.78, 29.60-32.70, 35.10-47.03, 53.20-58.00, 71.70-74.50, 82.30-85.50, 104.16-108.93, 125.40-128.40, 131.50-140.32, 153.17-157.14, 164.12-170.21, 188.00-196.19, 201.18-234.37 |
| 17 | 60.00-63.00, 112.30-114.70, 128.40-140.00, 192.50-203.50 | 26.00-36.23, 37.05-45.64, 60.00-63.00, 69.60-75.80, 87.72-92.34, 111.94-117.07, 118.30-125.30, 128.40-207.21 |
| 18 | 10.80-21.70, 41.90-50.70, 68.19-73.11, 103.47-166.00, 173.45-180.75, 181.50-187.20, 188.90-191.20 | 10.80-21.70, 41.90-48.50, 51.00-73.26, 83.50-87.70, 103.00-180.75 |
| 19 | 0.00-11.50, 34.46-38.82, 41.30-45.12, 80.47-84.33, 131.70-135.62, 154.97-161.47, 217.48-226.70, 235.40-245.12, 280.25-291.57 | 0.00-45.12, 64.52-72.82, 80.47-84.33, 86.44-122.04, 131.70-163.54, 182.92-217.22, 217.48-245.12, 261.82-270.61, 271.50-277.64, 280.25-291.57 |

**Clean-cut overlays to redeploy with the release.** Each of these films' `public/lyrics/looks/*.json` or timing changed this round (`git diff --stat 7428b7699..HEAD -- public/lyrics public/timing`):
- 02, 03, 04, 05, 07, 08, 09, 12, 14, 15, 18: re-timed or re-exported looks
- 11 and 13: a new sung line, with their ja/zh-Hans lyric files
- 04: a new sung line, with its ja/zh-Hans lyric files

**Trailer shots touched this round** (trailer r13 cuts from main after the queue):
- 04 `e-log2`: English only, one glyph.
- 18 `c-world`: COLOUR to COLOR.
- 05 `e-cheat`.
- 01 `o-fall`, `b-out`, and the homepage lights-out take.
- 10 `r-chips`, `r-hours`, `r-tunnel`, `r-sable`'s 9:16 tail, and `b-spiral` (English). The reviewer's single frames equal main; take them from the new render.
- 12 `b-probes`: ja/zh-Hans only; the English trailer is untouched.
- Round 8's list, in that lander's entry below, still applies.

**Wave 7 landed (round 10: timing side effects; 2026-12-13, `r9-lander`).** Five small fixes. Each restores a picture event that round 9's word-timing corrections had moved, and keeps the corrected word times. Tickets: `out/review/mv10/critic10/NN-review.md`, all with `NN-check.md` all land.

| Film | Branch at | Merge on main | changed (both aspects, en + ja + zh-Hans) |
|---|---|---|---|
| 02 | `mv9-02` `4f9a705c1` | `91321b34b` | 173.85-176.2 |
| 07 | `mv9-07` `cf2630b80` | `6bbfc5331` | 109.5-116.4, 128.3-138.45 |
| 08 | `mv9-08` `7b532bcf9` (`sky` and `stump` off by default) | `56d183178` | 134.8-136.1 |
| 09 | `mv9-09` `1465d4d10` | `568945719` | 118.28-121.61, 166.03-172.96 |
| 15 | `mv9-15` `fb059f7a2` | `6af9ece69` | 223.9-227.6 |

- **Cause:** cuts, holds and props keyed to a word's END moved when `mv10-sync` corrected the ends. The audit is `critic10/sync-audit.md` and the picture check `critic10/sync-pix.md`. Nos. 03, 04, 05, 12, 14 and 18 are clean.
- **Rule from now on:** a timing correction is a picture change wherever a cut or prop reads a word's end. Before landing one, diff the film against its release round at every moved time.
- **Gates on main:** tsc clean on each merge; `check-timing` 19/19; anchor-ends within 1 ms for all 19; `check.ts ja zh-Hans` 1200/1200. No timing, score or string changed, so there is no rescan and no overlay change.
- **Trailer and homepage shots inside these ranges:**
  - trailer `c-globe` (No. 07 at 129.0)
  - the homepage hero's `king` (No. 08 at 133.85)
  - No. 07's programme tile (129.0-133.4)
  - Nothing else: No. 02 `c-fire` 116.7, No. 08 `v-shore`/`v-ship`, No. 09 `c-yes` 11.5 and hero `marquee` 160.35, No. 15's tile 211.0 all lie outside.
- **Queue:**
  - English lines are at `6af9ece69`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - These ranges were added with half a second of margin (No. 15 capped at the film's end 227.61) to each film's pending English and ja/zh-Hans files.
  - 38 pending lines. Full renders (no ranges file at their sha): No. 13 in every language, No. 01 ja/zh-Hans.
  - The closing table above is updated.

**Wave 8 landed (round 10: small fixes; 2026-12-13, `r9-lander`).** Five films. Each ticket `out/review/mv10/critic10/NN-review.md` opens READY TO LAND, and its `changed:` section is the authority for the ranges below.

| Film | Branch at | Merge on main | What it gained | changed |
|---|---|---|---|---|
| 01 | `mv9-01` `9e942cf3c` | `9c3b2b7e2` | 9:16 intro fix (row 1) and the night sign's fit in the dive (row 2); row 3, the 16:9 tag clear, is off by default (`&taglyric=1` turns it on) | 9:16 only, every language: 3.26-7.2, 104.0-104.7. 16:9: none |
| 04 | `mv9-04` `79443d4c5` | `1dc767c7f` | 9:16 attackers' counter label card; 16:9 ground under the lamp | every language: 9:16 87.84-90.6; 16:9 94.2-96.4 |
| 05 | `mv9-05` `0aebb7189` | `357b3e9f6` | TASTEBUDS respelled (four table keys moved, values unchanged); shot I's HUD fades in with the cut; English string list rescanned | en, both aspects: 20.62-21.94, 51.3-57.6, 69.28-70.35. ja and zh-Hans, both aspects: 69.28-69.73 only |
| 06 | `mv9-06` `e2b456c95` | `e3c98f22e` | shot B's slab without the ochre rosette | every language, both aspects: 108.9-114.8 |
| 10 | `mv9-10` `8e000782b` | `bd4744de0` | the FAKE EXITS UNTOUCHED tile and log row; the 16:9 "RESULTS, EXCELLENT." line clears his leg; the log and the bridge's sheets in Japanese and Chinese | the ticket's final lists, per language and aspect (en: A and B; ja and zh-Hans: B, C and the intro 0.0-10.7) |

- **Gates on main** (merged in `out/wt-director`, pushed only after every gate passed):
  - tsc clean after each merge;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms, for all 19;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the two known items, No. 15 `PLATE VII` (never drawn) and No. 19's older string. The side-effect rewrites of the en lists for 14 and 19 were reverted.
  - No timing, score or lyric file changed.
- **Trailer, hero and tile shots inside these ranges:**
  - trailer `r-sable` (No. 10, 13.0-14.2, inside 16:9 12.0-16.0) and `r-hours` (19.95-21.15, inside 19.0-23.0): take them from the new render.
  - the homepage hero's `tunnel` (No. 10, 38.0-41.4) touches 41.0-53.0 for its last 0.4 s only.
  - Nothing else from these five films is inside a range:
    - No. 01: `o-ice`, `o-chaos`, `o-warm`, `o-fall`, `v-tower` and `b-out`, and the hero's `ice`, `glider` and `lightsout`;
    - No. 04: `e-log1`, `e-log2`, `e-escape`, `b-queen` and `c-pawn`, and the hero's `door`;
    - No. 05: `e-news` and `e-cheat` (`ice1`-`ice4` are sung audio only);
    - No. 06: `c-nest` and `n-end`, and the hero's `milkyway`, `moon`, `planets`, `heart` and `bowl`;
    - No. 10: `r-chips`, `r-tunnel` and `b-spiral`, and the hero's `grid`;
    - the programme tiles for 01, 04, 05, 06 and 10.
- **Overlays to redeploy with the release:**
  - 05: its ja and zh-Hans tables changed;
  - 10: its ja and zh-Hans tables changed and gained the two FAKE EXITS strings.
  - Both films' English string lists were rebuilt.
- **Queue:**
  - English lines are at `bd4744de0`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - Every film's pending file was moved to these shas. Each of the five films then gained its language's ranges with half a second of margin.
  - For 04, 05 and 06 the new ranges already lay inside what was pending, so only the files' headers changed.
  - 01's English file and both of 10's files grew.
  - 38 pending lines. Full renders (no ranges file at their sha): No. 13 in every language, No. 01 ja/zh-Hans.
  - The closing table above is updated.
- **Still to come in wave 9:**
  - 02 (its second run);
  - 03 (the ja/zh-Hans title);
  - 13;
  - the ja/zh-Hans lyric-pins branch `mv10-cjkpins`.

**Wave 9 landed (round 10: 02's second run, 03's ja/zh title, the ja/zh lyric pins; 2026-12-13, `r9-lander`).** Three branches. Each ticket opens READY TO LAND and is the authority for the ranges below.

| What | Branch at | Merge on main | What it gained | changed |
|---|---|---|---|---|
| 02 `andyet-3d`, second run | `mv9-02` `b925e4928` | `642c9da51` | 16:9's end frame holds the AI's head, shoulders and chair back (`END_AIM`); the "?" cards' backs go matte while they turn, with no one-frame glint (`TIP_GLINT`). Ticket `critic10/02b-review.md` | every language: 16:9 201.3-209.81; both aspects 100.45-101.1 |
| 03 `grown-3d` | `mv9-03` `a7764d216` | `aeb7c7857` | the title and the training sheet in Japanese and Chinese. Ticket `critic10/03-review.md` | ja and zh-Hans only, both aspects: 0.0-9.68. en: none (byte-identical) |
| ja/zh lyric pins | `mv10-cjkpins` `76ae3478b` | `566e2cc4e` | `at` pins on 113 ja/zh-Hans lyric lines, so the highlight lands on the sung word. Ticket `critic10/pins-review.md`; record `cjk-pins.md` | ja and zh-Hans only: per film and language, in `out/review/mv10/cjkpins/ranges/<NN>-<lang>.txt` (31 files; the reviewer's recomputation covers all 113 lines). en: none |

- **Lesson 3:** a word-timing correction also moves every unpinned translated line on it. After any timing change, pin those lines or re-measure them with `out/review/mv10/critic10/cjksync/audit.mts`.
- **Lesson 4 (wave 12):** reading the code found three kinds of translation fault that sampled frames had missed: strings cut at a separator, lookups by English text, and glyph paths. The audits are `out/review/mv10/critic10/{split,glyph,lookup}-audit.md`.
- **Gates on main** (merged in `out/wt-director`, pushed only after every gate passed):
  - tsc clean after each merge;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms, for all 19;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units (zh-Hans was 3; the pins add 4, as the record says);
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. The side-effect rewrites of the en lists for 14 and 19 were reverted.
  - No English timing or lyric changed.
- **Overlays to redeploy with the release:**
  - the pins' lyric files: ja for 01 02 03 04 05 07 08 09 11 12 14 15 16 18 19, and zh-Hans for 02 03 04 05 06 07 08 09 11 12 14 15 16 17 18 19;
  - 03's ja and zh-Hans tables.
- **Trailer, hero and tiles:**
  - the pins' reviewer found no pinned range drawn with film lyrics;
  - 03's reviewer found none in 4-10 s;
  - No. 02's two ranges hit nothing: trailer `c-fire` is at 116.7-118.7, hero `candle` at 1.0-3.8, and the tile at 116.7-120.7.
- **Queue:**
  - English lines are at `566e2cc4e`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - Each `ja zh-Hans` line has one ranges file for both languages. It gained the union of the film's ja and zh-Hans pin files, with half a second of margin capped at the film's end.
  - 02 also gained its two ranges in every language. English 02 already covered them (99.90-103.30, 193.90-210.02), so only its header changed.
  - 03's ja/zh-Hans line gained 0.0-9.68.
  - English lines gained nothing from the pins.
  - The `ja zh-Hans` ranges changed for 16 films: 02-09, 11, 12 and 14-19.
  - 38 pending lines. Full renders (no ranges file at their sha): No. 13 in every language, No. 01 ja/zh-Hans (`01-ja.txt` is moot).
  - The closing table above is updated.
- **Still to come in wave 10:** 13 and 14.

**Wave 10 landed (round 10: 13 and 14; 2026-12-13, `r9-lander`).** Two films. Each ticket opens READY TO LAND and is the authority for the ranges below.

| Film | Branch at | Merge on main | What it gained | changed |
|---|---|---|---|---|
| 13 `try-3d` | `mv9-13` `14137eca1` | `b53d874a6` | the count-in lit on the sung word in Japanese and Chinese (`at` pins in this film's two lyric files, a director's exception); verse 1's first line whole on the cut; the 9:16 note clear of the counter's shadow. Ticket `critic10/13-review.md` | full render in every language, so no ranges file. For the record: en 16:9 10.633-10.85; en 9:16 7.05-10.60 and 10.633-10.85; ja both aspects 0.52-2.2 and 7.58-10.52 plus en's; zh-Hans those plus 39.10-42.61, 85.50-89.01 and 152.78-156.29 |
| 14 `pc-3d` | `mv9-14` `9c0f2db09` | `d2cfcf108` | the typed slips lit again; three 9:16 collisions cleared. Ticket `critic10/14-review.md` | every language: 16:9 194.5-200.45; 9:16 178.27-179.41 and 194.5-201.42 |

- **Gates on main** (merged in `out/wt-director`, pushed only after every gate passed):
  - tsc clean after each merge;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms, for all 19;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units, as in wave 9;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. The side-effect rewrites of the en lists for 14 and 19 were reverted.
  - No timing, score or string changed.
- **No. 13's owed items: all four ran on 2026-12-14** (closed at wave 26). The English word list was rescanned in both aspects and is byte-identical to `c344bbd9b`. `--missing` shows only the known 15 and 19 items. `film-audit` ja over the whole film: 0 failures. `film-audit` zh-Hans: 1, the hook's full-width "！" scrap, the known false alarm of 13.md Item 5. Logs are in `out/review/mv10/13/owed/`. (The original note follows.) **No. 13's owed items, not run:** both need a render page (a gated browser and a dev server on 5442 in `out/wt-director`).
  - The en strings rescan, one aspect per launch, then a rebuild from both aspects without a browser:
    - `LOAD_CLASS=bulk nice -n 10 npx tsx tools/i18n/film-strings.mts --scan --rescan --aspects landscape --base http://127.0.0.1:5442 try-3d`
    - the same with `--aspects portrait`
    - then `npx tsx tools/i18n/film-strings.mts try-3d`, and `--missing` should give 0.
  - The language gates: `LOAD_CLASS=bulk nice -n 10 npx tsx tools/i18n/film-audit.mts --lang ja --video try-3d --base http://127.0.0.1:5442`, and the same with `--lang zh-Hans`. These run over the changed ranges above and record 13's earlier ones: 6-11, 26-31, 46-57, 93-96.
- **Trailer, hero and tiles:**
  - No. 14's ranges hit nothing: trailer `c-hot` 173.5-175.5, `b-core` 180.2-181.2 and `b-race` from 243.4; hero `nixie` 93.75, `rods` 143.3 and `core` 180.0-183.4; tile 93.0-96.35.
  - No. 13, rendered whole, has nothing in 7.05-10.85: trailer `c-try` 146.25 and `c-qed` 133.4-197.87, hero `sphere` 132.75, tile 135.8-140.0.
- **Queue:**
  - English lines are at `d2cfcf108`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - No. 14's ranges, with half a second of margin and both aspects in one file, already lay inside its pending English and ja/zh-Hans files (170.40-180.00 and 190.30-236.50), so only the headers changed.
  - No. 13 has no ranges file at either sha.
  - 38 pending lines. Full renders: No. 13 in every language, No. 01 ja/zh-Hans.
  - The closing table above is unchanged in its rows.
- **Later, one line each:**
  - No. 14 9:16: the second slip's answer ink is still below the release's contrast (34.8 against 39.3 levels).
  - A frame-order (draw-order) purity sweep: 03 at 224.8, 05 at 22.04, 06 v3 B at 110, and 19's dust motes.
- **Still to come in wave 11:** 15 and 16 (builders running), then whatever the last five second looks ask for.

**Wave 11 landed (round 10: 15 second run, 16, 17; 2026-12-13, `r9-lander`).** Three films. Each ticket opens READY TO LAND and is the authority for the ranges below.

| Film | Branch at | Merge on main | What it gained | changed |
|---|---|---|---|---|
| 15 `gold-3d`, second run | `mv9-15` `302b6d14f` | `2757a58af` | the King's rule note whole in 9:16; the banner off Death's skull in 16:9; THE WINNER whole in 9:16. Ticket `critic10/15b-review.md` | every language: 16:9 60.7-65.2; 9:16 112.8-116.7 and 194.2-195.8 |
| 16 `alarm-3d` | `mv9-16` `2bd0c8610` | `10c3f2d1a` | the 9:16 gauge; "Imagine that!" gone on the cut; the ja/zh-Hans headline break. Ticket `critic10/16-review.md` | en, ja and zh-Hans: 9:16 192.13-195.67; both aspects 219.18-219.98. ja and zh-Hans only, both aspects: 135.74-139.82 |
| 17 `ladder-3d` | `mv9-17` `5682626f0` | `578290eee` | the blank plate filled in ja/zh-Hans (DANGER ABOVE); the 9:16 door lamp; the 9:16 slide. Ticket `critic10/17-review.md` | all languages, 9:16: 137.10-138.14 and 200.10-202.63. ja and zh-Hans only, both aspects: 118.82-124.80. 16:9 English: none |

- **Gates on main**, after each merge (merged in `out/wt-director`, pushed only after the third):
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its rewrites of the en lists for 14 and 19 (neither merged here) were reverted.
- **Overlays to redeploy with the release:** Nos. 16 and 17 changed their ja and zh-Hans table files.
- **Trailer, hero and tiles: no hit.**
  - No. 15 has no trailer or hero shot; its tile is at 211.0-215.2.
  - No. 16: `m-card` 7.44, `m-kill` 51.0 and `m-ten` 53.1; tile 204.9-207.45.
  - No. 17: `r-corp` 10.2, `r-rungs` 15.2, `r-pay` 104.0 and `b-pay` 105.0; tile 15.4-18.8.
- **Queue:**
  - English lines are at `578290eee`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - One file per line serves both aspects, so it holds the union, with half a second of margin capped at the film's end. The ja/zh-only rows went on the ja/zh line only.
  - Only No. 16 grew. Its English 189.20-191.90 became 189.20-196.17. Its ja/zh-Hans line gained 135.24-140.32 and 188.00-196.19.
  - No. 15's and No. 17's new ranges already lay inside their pending files, so only the headers changed.
  - 38 pending lines. Full renders: No. 13 in every language, No. 01 ja/zh-Hans.
  - The closing table above is updated.
- **Later, one line each:**
  - No. 15: the roads note under the rival's head in 9:16 (102.3-103.2). It needs the rival's walk retimed and more 9:16 light (M).
  - No. 15: in 9:16, THE WINNER loses its last letter as the rise starts, after about 195.0.
  - No. 15: the inkwell and quill (M).
  - No. 16: the first plate should stop at "but..." (2.6-7.4). It needs the kit or the score.
  - No. 16: lantern slides (M-L).
  - No. 17: the room figures keep even light (193.5-202.5), and the lamp cones (179.3-190.7).
  - No. 18: in 9:16, NOT / PEOPLE are thin (131.0-132.8). It needs a new cut and layout for the violet side.
  - No. 18: the SEC / ROW / SEAT stencil in ja/zh-Hans. It is in shared `sd-cards.ts` and needs a per-language glyph atlas.
  - No. 18: the zh-Hans first line's highlight trails by 0.4-0.5 s.
- **Correction to wave 9's report:** No. 15's ja/zh-Hans file ends at 227.61, the film's end, not at 228.25.

**Wave 12 landed (round 10: the ja/zh split fix and No. 18; 2026-12-13, `r9-lander`).** Two branches. Each ticket opens READY TO LAND and is the authority for the ranges below.

| What | Branch at | Merge on main | What it gained | changed |
|---|---|---|---|---|
| ja/zh split fix | `mv10-splitfix` `45f8c3a12` | `1bf615360` | two- and three-part props in Japanese and Chinese no longer have a blank part: table entries in eleven films, plus one code change in No. 13 (`try/sections/v2.ts`). English is untouched. Ticket `critic10/split-review.md`; record `split-fix.md` | ja/zh-Hans lines only, both aspects unless noted: 16 207.0-234.37; 17 137.22-153.18; 09 140.5-152.0; 18 135.0-157.59; 08 202.9-206.8; 13 the whole film; 01 ja 57.5-78.62, 121.4-138.38, 197.0-218.08; 04 zh-Hans 90-94; 05 zh-Hans 31.06-94.34, 126.94-169.79; 19 190.88-216.72; 06 9:16 6.4-9.2. 07: none |
| 18 `shut-3d` | `mv9-18` `6b595f828` | `764138b20` | the SHUT IT DOWN! reveal's letters in English 16:9; the bridge's first line on time; chorus 2's IT. Ticket `critic10/18-review.md` (its ranges, not the record's) | English: 16:9 104.0-125.7 and 140.7-157.59, 9:16 124.67-125.7. ja and zh-Hans, both aspects: 124.67-125.7 |

- **Gates on main**, after each merge (merged in `out/wt-director`, pushed only after the second):
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its rewrites of the en lists for 14 and 19 are the same stale side effect as every wave (neither film's English changed here) and were reverted.
- **Overlays to redeploy with the release:** every film whose ja or zh-Hans table changed here:
  - 01: ja;
  - 04 and 05: zh-Hans;
  - 06, 08, 09, 13, 16, 17, 18 and 19: both.
- **Trailer, hero and tiles.** The split fix's hits matter only for the ja and zh-Hans cuts:
  - No. 01, ja only: trailer `b-out` (62.6-64.6), and the hero's `lightsout` (126.37-129.67) and `glider` (78.55-80.35; it touches 78.62 for 0.07 s).
  - No. 13, ja and zh-Hans (the whole film): trailer `c-try` and `c-qed`, the hero's `sphere`, and the tile.
  - No. 06, ja and zh-Hans 9:16: the hero's `moon` (8.9-10.17) touches 9.2 for 0.3 s.
  - ja and zh-Hans tiles for No. 16 (204.9-207.45, touching 207.0) and No. 09 (139.0-143.1); No. 05's tile in zh-Hans only (147.2-150.5).
  - No. 18's English and ja/zh ranges hit no shot.
- **Queue:**
  - English lines are at `764138b20`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - One file per line serves both aspects and both languages, so ja-only, zh-only and 9:16-only rows all went on the film's ja/zh line, with half a second of margin capped at the film's end.
  - **No English line gained a split-fix range.** The only English file that changed is No. 18's: 103.47-147.90 and 156.60-166.00 merged into 103.47-166.00.
  - The ja/zh-Hans files of 04, 05, 06, 09, 16, 17, 18 and 19 grew; 08's new range was already inside.
  - 01 ja/zh-Hans and No. 13 stay full renders, with no ranges file.
  - 38 pending lines. The closing table above is updated.
- **Later, one line each:**
  - No. 08: five tags in the second bridge are sized from the character count (`br2-cards.ts:254`) and clip their ja/zh text (follow-up batch).
  - No. 18: the ja/zh chant letters are coarse, because the larger letter setter is Latin-only.
  - No. 18: a draw-order dependence in the sky at 157.69: a later frame on a page differs by up to 2/255 from a fresh page. Add it to the purity sweep with 03, 05, 06 and 19.
  - No. 01: the zh-Hans flap board's gap (the columns are in code, `chorus.ts:534`).

**Wave 13 landed (round 10: 03 second run, 12; 2026-12-13, `r9-lander`).** Two films. The tickets are the authority for the ranges below.

| Film | Branch at | Merge on main | What it gained | changed |
|---|---|---|---|---|
| 03 `grown-3d`, second run | `mv9-03` `2756c48e5` | `18eb51888` | pre 1's echo pairs gone on the cut (row 1); the 16:9 chat window in pre 2 (row 2); the 9:16 RECIPE rows on the chorus panel (row 4). Ticket `critic10/03b-review.md` | every language: 16:9 28.2-31.4 and 96.7-100.52; 9:16 28.2-31.4, 62.9-66.53, 134.0-139.2 and 193.2-196.8 |
| 12 `world-3d` | `mv9-12` `3b161b97b` | `b6afc0731` | the 9:16 verdict plate; the 16:9 wall-of-stars line on its own row; the 9:16 B2 camera standing back; the ja/zh-Hans tables (連続 no longer split). Ticket `critic10/12-review.md`. Its first line said HOLD on the ja works' sign; the **director's decision** at the ticket's end overrides that, so it landed as is with no revert | English: 9:16 207.41-211.8 and 233.44-244.64; 16:9 234.45-241.95. ja and zh-Hans: the whole film (the sign changes nearly every locked-view shot) |

- **Gates on main**, after each merge (merged in `out/wt-director`, pushed only after the second):
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. The usual stale rewrites of the en lists for 14 and 19 were reverted.
- **Overlays to redeploy with the release:** No. 12's ja and zh-Hans tables.
- **Trailer, hero and tiles:**
  - No. 03 hits nothing: trailer `m-neurons` 48.3-53.5, hero `creature` 126.45 and `smiley` 169.85, tile 125.0-128.0.
  - No. 12 English hits nothing.
  - No. 12 ja and zh-Hans (the whole film): trailer `b-probes` (220.6), the hero's `sunrise` (26.4), `burst` (66.2) and `probes` (218.6), and the tile (220.5-224.4). Take them from the new render.
- **Queue:**
  - English lines are at `b6afc0731`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - No. 03: its new ranges, with half a second of margin, already lay inside both pending files (English and ja/zh-Hans), so only the headers changed.
  - No. 12 English: gained 232.94-245.14; 206.91-212.30 was already inside 188.83-224.50.
  - **No. 12 ja/zh-Hans is now a full render, marked as No. 13's and No. 01's ja/zh-Hans lines are: no ranges file at its sha.**
  - No English line gained a ja/zh-only range.
  - 38 pending lines. Full renders: No. 13 in every language; No. 01 and No. 12 ja/zh-Hans.
  - The closing table above is updated.
- **Later, one line each:**
  - No. 03: the RECIPE cut (63.0 and 193.3; 133.9 by code) has the same echo fault, smaller: "We know how to make it" rises in over "(grown, not crafted)" for about 0.3 s. `chorus.ts`'s lyric hook could take `pre1.ts`'s `goneBy`/`arriveOnCut` pattern (`ECHO_PAIR`).
  - No. 03: the 9:16 sea's first half second (160.7-161.3) shows white type on a dark oval under the white sun. It needs a kit cross-fade between lyric themes inside a line (a shared edit).
  - No. 12: the push into the works (16:9 60.3-63.8): an empty gradient sky over a ruler-straight hill. It needs `wd-view.ts` (M).
  - No. 12: the ja end card still breaks 一発 / 勝負.
  - No. 12 (ja): CUSTOS still meets the frame's left edge as the camera pans.

**Wave 14 landed (round 10: the ja/zh face fix; 2026-12-13, `r9-lander`).** One branch: `mv10-face` at `a87e9ddec`, merged as `9df171a46`.
- **Ticket:** `critic10/face-review.md`. Its first line said HOLD on No. 13's ransom scraps; the **director's decision** at the ticket's end overrides that. It landed as is, so the serif scrap stays (a ransom note is cut from mixed faces).
- **What it gained:** ja/zh-Hans font aliases are mapped, so no face falls back to a sans by accident.
  - Two shared files, under a narrow exception the reviewer proved: `src/cinema/kit/i18n.ts` `mapFont` and `src/cinema/heroes/blocktype.ts` `loadTTF`.
  - Nos. 04, 05, 09 and 10's own files, and the ja/zh-Hans tables for 09 and 10 (No. 10's I2 banner page as a title page in ja/zh: `LOG.banner`, `BANNER_CJK`).
- **The merge:** the branch had last met main at wave 11, so I merged today's main. There were no conflicts. A key-by-key check of the four tables it touches (09 and 10, ja and zh-Hans) found no change lost from either side and no key changed by both, so No. 09's CO₂ entries and the split fix's medal entries both stand.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each (the lyric count is unchanged), with 4 and 7 short units;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19.
  - The scan's stale en rewrites for 14 and 19 were reverted. Its en rewrite for No. 10 is true (the branch added `LOG.banner` "A STORY." to `copy.ts`), so I kept it as commit `caa6f20cd`; the reviewer had reverted it.
- **Overlays to redeploy with the release:** the ja and zh-Hans tables of Nos. 09 and 10, and No. 10's English string list.
- **Trailer, hero and tiles, ja and zh-Hans versions only** (English is untouched):
  - No. 10 (the whole film): trailer `r-sable`, `r-chips`, `r-hours`, `r-tunnel` and `b-spiral`; the hero's `tunnel` and `grid`; the tile.
  - No. 04: trailer `c-pawn` (123.6-182.05).
  - No. 09: the hero's `marquee` (160.35) and the tile (139.0-143.1).
  - No. 05: the tile (147.2-150.5).
  - No. 13's shots are as listed at wave 12.
- **Queue:**
  - English lines are at `caa6f20cd`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - ja/zh-Hans lines only, with half a second of margin: 04 gained 147.0-166.4; 09 became 1.00-4.20, 15.50-21.50, 22.70-24.30 and 25.50-191.50; 05's ranges were already inside.
  - **No. 10 ja/zh-Hans is now a full render, marked as Nos. 01, 12 and 13 are: no ranges file at its sha.**
  - **No English line changed.**
  - 38 pending lines. Full renders: No. 13 in every language; Nos. 01, 10 and 12 ja/zh-Hans.
  - The closing table above is updated.
- **Later, one line each:**
  - No. 10: the ja/zh title page is left-aligned by design.
  - Hash proofs need a warm-up page first: a fresh browser's first page renders up to one grey level off, on main too.

**Wave 15 landed (round 10: No. 19; 2026-12-13, `r9-lander`).** One branch: `mv9-19` at `0e690d571`, merged as `f5e8ffa38`, with no conflicts. Ticket `critic10/19-review.md`; its ranges replace the builder's, which were short.
- **What it gained:**
  - The blocker in the Japanese and Chinese films is fixed: the sampler's close shots (218-233 s) were black, and the verse is now stitched in the language sung.
  - The 9:16 gold fill and the 16:9 tape.
  - Four `.ai` card headings in the tables: three ja, one zh-Hans.
- **The released Japanese film (and the zh-Hans one) keeps this blocker until the release renders run.**
- **changed:**
  - en: 16:9 217.98-226.2; 9:16 239.40-240.04.
  - ja: 16:9 16.5-44.62 and 217.98-236.4; 9:16 16.5-44.62, 86.94-121.54, 135.12-163.04, 217.98-236.4 and 239.40-240.04.
  - zh-Hans: 16:9 217.98-236.4; 9:16 16.5-44.62, 217.98-236.4 and 239.40-240.04.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19.
  - Its en rewrites for 14 and 19 are the same stale ones as every wave (No. 19's `copy.ts` did not change), so both were reverted.
- **Overlays to redeploy with the release:** No. 19's ja and zh-Hans tables.
- **Trailer, hero and tiles: no hit.** No. 19's only trailer shot, `c-rest`, starts at 274.75, and its tile is at 244.7-248.05. That holds in English and in the ja/zh versions.
- **Queue:**
  - English lines are at `f5e8ffa38`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - No. 19's English line gained only its own two ranges, with half a second of margin: 217.48-226.70 is new, and 238.90-240.54 was already inside 235.40-245.12. None of the ja/zh-only ranges went on it.
  - The ja/zh-Hans line took the union of both languages and both aspects: 16.00-45.12, 86.44-122.04, 134.62-163.54 and 217.48-245.12 are now in its list.
  - 38 pending lines. Full renders: No. 13 in every language; Nos. 01, 10 and 12 ja/zh-Hans.
  - The closing table above is updated.
- **Later, one line each:**
  - No. 19: a guard against the NaN camera when the sampler's box is empty (`prayer.ts`).
  - No. 19: the 9:16 treeline at 240.1-241.6 (`wl-hall`).
  - No. 19: the ja wall title's break at 8.5 (命あるか / ぎり).
  - No. 19: the public letter at 150.5 (公 loses its top strokes; く, 个 and 下 are thin).

**Wave 16 landed (round 10: the ja/zh lookup fix; 2026-12-13, `r9-lander`).** One branch: `mv10-lookup` at `0842c0927`, merged as `dfe08c53b`, with no conflicts. Ticket `critic10/lookup-review.md`; record `lookup-fix.md`.
- **What it gained:** six films' small ja/zh fixes:
  - lookups by English text in 03 (the bridge mask), 11 (the deck and money notes), 14 (the manual) and 16 (the intro cards);
  - tag widths in 08 (`br2-cards.ts`);
  - one label in 01.
  - One shared file, under a narrow exception the reviewer proved: `src/cinema/heroes/al-film.ts` gained an optional `caps` field that only No. 16 sets. No. 18 reads only a constant from that file, and its frames equal main.
- **changed (ja / zh-Hans only; English and No. 18: none; both aspects):**
  - 11: ja 46.5-48.8; zh-Hans 46.5-48.8 and 92.5-96.8.
  - 14: ja 83.8-117.2 and 147.3-263.9; zh-Hans none.
  - 16: 0-3.0 in both.
  - 03: 171.9-172.7 in both.
  - 08: 199.6-207.4 in both.
  - 01: 140.2-144.7 in both (already a full render).
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19.
  - Its en rewrites were reverted: 14 and 19 are the usual stale ones, and No. 11's (after the `kind: 'you'` field in `copy.ts`) only moved two entries, with no content change.
- **Overlays to redeploy with the release:** No. 01's ja and zh-Hans tables.
- **Trailer, hero and tiles, ja/zh versions:**
  - No. 14, **ja only**: trailer `c-hot` (173.5), `b-core` (180.2) and `b-race` (243.4); the hero's `nixie` (93.75) and `core` (180.0); the tile (93.0-96.35).
  - No. 03, ja and zh-Hans: the hero's `smiley` (169.85-172.25) runs 0.35 s into 171.9.
  - Nothing for 08, 11 or 16. No. 01 renders whole in ja/zh.
- **Queue:**
  - English lines are at `dfe08c53b`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - Each ja/zh line took the union of both languages, with half a second of margin.
  - 03 gained 171.40-173.20; 14 now has 81.60-130.00 and 146.80-264.40; 16 now starts at 0.00.
  - The ranges for 08 and 11 were already inside their files.
  - **No English line changed.**
  - 38 pending lines. Full renders: No. 13 in every language; Nos. 01, 10 and 12 ja/zh-Hans.
  - The closing table above is updated.
- **Later, one line each:**
  - No. 03: in zh-Hans the glitch blocks half of 友好 (友▮) on every third frame of 172.04-172.53. Minor: a later pass could block only rows of three or more characters.
  - No. 11: the zh table's 加密币 / 说客 / 外包 entries for the old `word` values are now unused (harmless; tidy later).
  - No. 18 at 45.0 is not a pure function of film time (65 dB between a fresh page and a page that has seen 130). Render it in order for the release, as the daemon does; add it to the purity sweep.

**Wave 17 landed (round 10: No. 10's ja/zh printer log; 2026-12-13, `r9-lander`).** One branch: `mv10-log10` at `09879f38d`, merged as `cc47f9ea4`, with no conflicts. Ticket `critic10/log10-review.md`; record `log10-fix.md`.
- **What it gained:** in the ja and zh-Hans films of No. 10, the printer log's cues and three sections now find their lines by an untranslated key. So the log prints each line at English's time, and three close shots that framed empty paper (138.6, 185.9, 217-220) now show their lines.
  - Files: No. 10's own sections, `copy.ts`, and `src/cinema/heroes/sh-log.ts`, which only No. 10 imports.
  - English is identical: the code, 147/147 print times and 14/14 frames.
- **changed:** ja and zh-Hans 136.9-144.4, and 179.5 to the film's end. English: none.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each, with 4 and 7 short units;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles:** nothing new. No. 10's ja/zh versions were listed whole at wave 14.
- **Queue:**
  - English lines are at `cc47f9ea4`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - No ranges changed, because these ranges lie inside the full render already queued for No. 10 ja/zh-Hans. That line stays a full render with no ranges file, and No. 10's English line is unchanged (9 ranges).
  - 38 pending lines.
- **Later, one line:** No. 10's outro tape still types its spoken lines in English in the ja and zh-Hans films, and shot O5's camera (`outro.ts:482`) aims by that English line's length. If those lines are ever translated, key the aim first.

**Wave 18 landed (round 11; 2026-12-13, `r9-lander`).** One branch: `mv9-10` at `0667ceeb0`, merged as `37b221625`, with no conflicts. Ticket `critic10/10c-review.md`.
- **What it gained:** No. 10's slab under Galvanic's box now falls off to dark round the box (`SLAB_POOL` in `sections/pre2.ts`; `&slab10=0` shows the before). One file, plus `EDIT.md` and the record.
- **changed:** every language, both aspects: 144.4-154.5 (pre 2, cut to cut).
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles: no hit,** in English or ja/zh. No. 10's shots sit at 13.0-39.3 and 212.4 in the trailer, at 38.0 and 59.0 in the hero, and at 37.15 for the tile.
- **Queue:**
  - English lines are at `37b221625`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - No. 10's English line merged the new 143.90-155.00 into 135.50-142.95 and 148.80-180.20, giving 135.50-142.95 and 143.90-180.20 (9 ranges).
  - No. 10's ja/zh-Hans line stays a full render with no ranges file.
  - 38 pending lines. The closing table above is updated.
- **Later, one line:** No. 10's 9:16 machine rows (70.0-72.9) need a layout change in the shared `sh-hall.ts` for the standby LEDs to read at that height.

**Wave 19 landed (round 11: frame-order purity in 05, 06, 19; 2026-12-13, `r9-lander`).** One branch: `mv10-pure` at `5eefd645e`, merged as `7b4662b54`, with no conflicts. Ticket `critic10/pure-review.md`; record `purity.md`.
- **What it gained:** each frame is now a function of film time alone, and only these films' own files changed (`heroes/wl-hall.ts` is No. 19's alone).
  - No. 05: the scan's labels are aimed after the shot sets the camera.
  - No. 06: verse 3's positions and dial no longer depend on the previous frame or on a page's first draw.
  - No. 19: the dust motes use this frame's camera.
- **changed (the director's decision, from the reviewer's in-order measurements; not the builder's `changed:` lines):** the released picture is unchanged except for a lag of a pixel or so.
  - No ranges for 06 or 19.
  - No. 05: 21.9-22.1 in every language. That covers the cut frame at 21.967, where main's labels are turned 4-5 px for one frame.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles: no hit.** No. 05's shots are `e-news` 115.47 and `e-cheat` 119.9 (`ice1`-`ice4` are sung audio only), and its tile is at 147.2.
- **Queue:**
  - English lines are at `7b4662b54`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - No. 05's English and ja/zh-Hans lines each took 21.40-22.60, which merged into 13.50-22.50 to give 13.50-22.60.
  - No other line changed. 38 pending lines. The closing table above is updated.
- **Later, one line each:**
  - The first No. 19 page in a browser draws the hall's linen and floor differently from later pages: 9:16 133.7 has 72.9k px over 2/255 (max 64), and 16:9 20.0 and 186.0 reach max 15-31. Its cause, and what it means for the release's chunk joins, are being investigated now (`r11-19cold`).
  - No. 06 verse 3 shot B keeps a remainder: 8 px, max 7/255, on the heap's stones. The cause was not found.
  - Sweep the other sixteen films for the same two patterns: a read before the shot poses the camera, and a first-render dependence.

**Wave 20 landed (round 11; 2026-12-13, `r9-lander`).** One branch: `mv9-12` at `22c141254`, merged as `746aa653b`, with no conflicts. Ticket `critic10/12c-review.md` (with a "Second run" section).
- **What it gained:** No. 12's push into the works is printed like the rest of the film: the far flank wiped in level streaks, one cloud bar, and the hill keyed with a foot fade (`&wdpushprint=0` shows the before).
  - Files: `heroes/wd-view.ts`, under a director-granted narrow exception (optional view params `pushPrint` and `pushBar`, off by default; only No. 12 draws it); `world/sections/v1-window.ts`, `v1.ts` and `v2.ts`; `EDIT.md`; the record.
- **changed:** 16:9 only, every language: 58.87-63.74.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles: no hit.** No. 12's shots are trailer `b-probes` at 220.6; the hero's `sunrise` at 26.4-30.4, `burst` at 66.2-69.4 and `probes` at 218.6; and the tile at 220.5.
- **Queue:**
  - English lines are at `746aa653b`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - No. 12's English line took 58.37-64.24, which joined 45.00-62.50 to give 45.00-64.24 (7 ranges).
  - No. 12's ja/zh-Hans line stays a full render with no ranges file.
  - 38 pending lines. The closing table above is updated.

**Wave 21 landed (round 11: ja/zh sizing; 2026-12-13, `r9-lander`).** One branch: `mv10-fit` at `bd7185c78`, merged as `3e946872b`, with no conflicts. Ticket `critic10/fit-review.md` (with a "Row 2, second run" section, which clears the No. 08 hold); record `fit-fix.md`.
- **What it gained:** Japanese and Simplified Chinese sizing fixes in six films. English is byte-identical in every film, and the hero files touched are single-film (`ps-stick.ts` No. 08, `cards-art.ts` No. 02).
  - 14: the typed sheet's lines no longer overtype (`typeWide`).
  - 08: the HOW WAS THAT ALLOWED? cards are one size in every chorus (`CARD_ASPECT`, `cardLen`, `final.ts` `signAt`).
  - 02 ja: the AND YET mark is less squeezed.
  - 12 ja 9:16 end card and 19 ja 9:16 title: they break between words.
  - 01 zh-Hans: the flap board's gaps.
- **changed (ja/zh-Hans lines only, both aspects; English: none):**
  - 14: 145.3-190.8.
  - 08: 75.0-91.5, 143.0-157.5 and 215.0-229.0.
  - 02: 68.0-89.3, 113.2-124.0 and 154.0-176.0.
  - 19: 0-16.73.
  - 01 and 12: already full renders.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Overlays to redeploy with the release:** the tables that changed are ja `the-world-doesnt-end-when-you-die` (No. 12) and ja `where-theres-life` (No. 19).
- **Trailer, hero and tiles, ja/zh versions only:**
  - No. 14: trailer `c-hot` (173.5) and `b-core` (180.2); the hero's `rods` (143.3-146.1, which touches 145.3) and `core` (180.0).
  - No. 02: trailer `c-fire` (116.7-118.7) and the tile (116.7-120.7).
  - Nothing for 08 or 19. Nos. 01 and 12 render whole in ja/zh.
- **Queue:**
  - English lines are at `3e946872b`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - With half a second of margin:
    - 02 now has 35.40-89.80 and 112.70-124.50;
    - 08 gained 142.50-158.00;
    - 14 now has 144.80-264.40;
    - 19 now starts 0.00-45.12.
  - **No English line changed.**
  - Nos. 01 and 12 ja/zh-Hans stay full renders. 38 pending lines. The closing table above is updated.
- **Later, one line each:**
  - No. 19 ja: the board headline breaks もう終わり / だ (`SHARED.title.lines[0]`, 8.5-9 s); a table re-phrase would fix it.
  - The audit's not-covered list was not done: fitted text at minimum size, and 3D plates with fixed widths.

**Wave 22 landed (round 11; 2026-12-13, `r9-lander`).** One branch: `mv9-09` at `d73023d7d`, merged as `b23c793cb`, with no conflicts. Ticket `critic10/09c-review.md`.
- **What it gained (No. 09, 9:16 only; 16:9 is byte-identical to main):**
  - The audience shot's black top third is now the hall (`E1_HOUSE` in `outro.ts`, `HOUSE_RIG` in `outro-house.ts`; `&qzaud=0` shows the before).
  - "Question three!" sits on the lectern's front, and "Ooooh!" on the dark beside her arm (`LINE9_P` in `v3.ts`; `&qzline9=0`).
- **changed:** 9:16, every language: 85.94-87.0, 106.24-107.0 and 184.1-186.1.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles: no hit,** in English or ja/zh. No. 09's shots are trailer `c-yes` at 11.5, the hero's `marquee` at 160.35-163.15, and the tile at 139.0-143.1.
- **Queue:**
  - English lines are at `b23c793cb`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - With half a second of margin, No. 09's English line took 85.44-87.50 and 105.74-107.50 (both inside existing ranges) and 183.60-186.60, which extended 178.50-184.70 to 178.50-186.60.
  - No. 09's ja/zh-Hans line already held all three inside 25.50-191.50, so only its header changed.
  - 38 pending lines. The closing table above is updated.
- **Later, one line each:**
  - No. 09 16:9 115.9-116.8: the line crosses the hostess's hand. It needs a kit hold across the B5 to B6 cut, or a restaged B5.
  - No. 09 16:9: the audience's light is even. A front-to-back falloff could not be had without doubling the light on the foreground camera.
  - No. 09: a frame-order dependence in main's own code at the bonus opening (about 106). A frame drawn out of order differs from the same frame drawn in film order (see the ticket). Fix it in a purity pass.

**Wave 23 landed (round 11: No. 19's first page; 2026-12-13, `r9-lander`).** One branch: `mv9-19` at `dab88b7ec`, merged as `d0d9b1e0f`, with no conflicts. Ticket `critic10/19cold-review.md`; record `coldpage.md`.
- **What it gained:**
  - The first page a browser draws and every later page now draw the same hall floor and linen. `heroes/wl-light.ts` `PAGE_KEY` puts a per-page comment at the head of the hall's shader text, so each page compiles its own programs (the file is No. 19's alone).
  - A new QA tool, `tools/mvqa/coldpage.mts`, which compares pages of one browser. A sweep of the other 18 films found none over 1/255.
- **When to run it:** run `tools/mvqa/coldpage.mts` on any new film, or after a change to a film's procedural shaders. Usage is in `docs/progress/mv/sweep10/coldpage.md`.
- **changed:** none, because the fixed picture is the first-page look that releases already show.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles:** none, since nothing changes.
- **Queue:**
  - Every line moved to the new shas with its ranges unchanged: English at `d0d9b1e0f`, `ja zh-Hans` at the commit carrying this entry.
  - 38 pending lines. The closing table is unchanged.
- **Later, one line each:**
  - No. 19's linen decal fragment shader (`wl-stitch.ts:1144`) does not include the keyed text itself. Its vertex shader does, so the program is still per page and the frames agree. Include it in the fragment shader too, next time that file is edited.
  - At the 4K pass, replace the `fract(sin(x)*43758.5)` hashes in No. 19's hall with an integer hash. That changes the picture, so do it only with a full render.

**Wave 24 landed (round 11; 2026-12-13, `r9-lander`).** One branch: `mv9-06` at `b646d1c7a`, merged as `dc65c6a12`, with no conflicts. Ticket `critic10/06c-review.md`.
- **What it gained:** No. 06's model town is drawn with relief: clapboard and eave shade, shingle courses and a ridge, varied windows, window light on the lawns, and leaf-cluster tree crowns (`TOWN11`; `?cntown11=0` shows the before). Only this film's files changed, and only shots D and E2 draw the town.
- **changed:** both aspects, every language: 180.42-186.06 and 187.66-193.3.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles:** I computed the spans with the trailer builder's own layout (`build2.Edit2('edit5.json').shots`).
  - Trailer `n-end` starts at 171.4 at 0.35x and runs 7.23 s of trailer time, so it ends at film time **173.93**: it does not reach 180.42.
  - Trailer `c-nest` is at 49.8-51.8.
  - **The hero's `heart` (183.77-185.97) is inside 180.42-186.06, in English and ja/zh.** Take it from the new render.
  - The other hero shots (`moon`, `bowl`, `planets`, `milkyway`) and the tile (49.7-54.0) are outside.
- **Corrections to earlier waves' shot lists**, found with the builder's layout. I had read `untilSrc` as a film time, but it is a time on the trailer's music spine.
  - Trailer `c-pawn` (No. 04) is film 123.6-125.6, so it is **not** a wave 14 hit.
  - `b-race` (No. 14) is 243.4-246.0, still a hit in wave 16 (ja).
  - `c-qed` (No. 13) is 133.4-135.23, still a hit (the whole film).
  - The spine-synced No. 01 shots `c-melt` (173.72-177.99), `c-board` (197.85-200.09), `c-earth` (200.09-201.95) and `n-call` (207.99-215.99) were missing from my lists. `c-board`, `c-earth` and `n-call` fall in wave 12's ja 197.0-218.08, but No. 01's ja/zh-Hans renders whole anyway. No English No. 01 range touches them.
- **Queue:**
  - English lines are at `dc65c6a12`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - With half a second of margin, both No. 06 lines took 179.92-186.56 and 187.16-193.80. These joined into 174.90-193.80 (English 7 ranges, ja/zh-Hans 9).
  - 38 pending lines. The closing table above is updated.
- **Later, one line each:**
  - No. 06: the cut into bridge D now steps 1.6-1.9 levels more than before, because the town is 1-2 levels darker.
  - No. 06 `EDIT.md` nits: "the shaders then being the old strings" is true only up to two whitespace-only lines, and "Round 8's `TOWN_RELIEF` (below)" is above, not below.
  - No. 06: main's own one-level shift at 188.5 and 192 under a different draw order belongs to the frame-order sweep (branch `mv11-order`).

**Wave 25 landed (round 11; 2026-12-13, `r9-lander`).** One branch: `mv9-14` at `fcfa48869`, merged as `7e5121560`, with no conflicts. Ticket `critic10/14c-review.md` (the sleeve's verdict: better, keep).
- **What it gained (No. 14; both heroes are this film's alone):**
  - The blast's smoke is lit from below, and the lid has a glowing lower edge (`BLAST11` in `heroes/pc-core.ts`; `&pcblast11=0` shows the before).
  - A soft warm rim on the operator's sleeve (`SLEEVE_RIM` in `heroes/pc-hand.ts`; `&pcsleeve=0`).
- **changed:** both aspects, every language: 53.18-55.17, 164.60-166.53, 179.41-186.25 and 232.44-236.0.
- **Gates on main:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `film-strings --missing --lang ja,zh-Hans`: only the known items in 15 and 19. Its stale en rewrites (11, 14, 19) were reverted.
- **Trailer, hero and tiles** (film times from the builder's layout), in English and ja/zh:
  - **trailer `b-core` (180.2-181.2) and the hero's `core` (180.0-183.4) are inside 179.41-186.25.** Take them from the new render.
  - Outside: trailer `c-hot` (173.5-175.57) and `b-race` (243.4-246.0); the hero's `nixie` (93.75) and `rods` (143.3); the tile (93.0-96.35).
- **Queue:**
  - English lines are at `7e5121560`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - With half a second of margin, No. 14's English line gained 52.68-55.67, 164.10-168.80 and 170.40-186.75; 231.94-236.50 was already inside. It now has 12 ranges.
  - No. 14's ja/zh-Hans line gained 52.68-55.67; the rest was already inside 144.80-264.40. It now has 6 ranges.
  - 38 pending lines. The closing table above is updated.
- **Later, one line each:**
  - No. 14 (still owed from round 10): the second typed slip's red answer in 9:16.
  - No. 14: the cut into D4 at 186.27 now steps up 26.9 levels (24.9 before).
  - No. 14: the opening hall (0-9.3, 16:9) stays the film's plainest frame.

**Shot hits from now on:** they are computed by `tools/trailer/hits.py` from the queue, with output in `out/review/mv10/critic9/shot-hits.md`. The per-wave notes above are superseded by it. The release needs a full r13 rebuild of the trailer, hero and tiles (`queue17-after.sh`): in English 27 trailer shots, 16 hero shots and 10 tiles are touched, and 11 more trailer shots in ja/zh.

**Wave 26 landed (round 11; 2026-12-14, `r9-lander`).**

| What | Branch at | Merge on main | What it gained | changed |
|---|---|---|---|---|
| 19 | `mv9-19` `eb3800de3` | `9a2fd854e` | v3's hall in low sun with lit beams (`&wlsun11=0`); the 9:16 treeline as one soft band (`&wltree11=0`); a sampler guard (no frame change). Ticket `critic10/19s-review.md` | every language: 16:9 132.20-135.12; 9:16 132.20-135.12 and 240.10-241.56 |
| hits tool | `mv11-hits` `14f9d5e5d` | `9d5a1142b` | `tools/trailer/hits.py` and a README row in `tools/trailer/` | none |

- **No. 09 precaution, from the frame-order sweep:** one unexplained 7 px strip at 26.73 in 16:9. The ja/zh-Hans line's 25.50-191.50 now starts at 15.50, swallowing 15.50-21.50 and 22.70-24.30.
  - **Not quite as written:** the English line had no 25.50-191.50 (its range there was 25.50-33.50). So I added 15.50-25.50 there, giving 15.50-33.50, which covers 26.73 the same way.
- **Later, one line each:**
  - No. 19: chorus 2's hall (183.7-190.3) is still in flat light; the sun was tried there and dropped. One `EDIT.md` line saying why is owed.
  - No. 19: the step out of v3's hall at 135.12 is 9.6 levels (7.3 before).
  - The frame-order sweep (branch `mv11-order`, record `docs/progress/mv/sweep10/orderdep.md` there) is NOT merged, because its No. 09 fix has no landing review. It found:
    - Nos. 03, 04 and 05 draw one object facing the previous frame's camera on a cut's first frame (`drop.ts:380`, `v3-pawn.ts:113`, `intro.ts:498`, `outro.ts:467`, `intro.ts:368` of each film's sections);
    - No. 12's `br.ts:196` raises the shared `camera.far`;
    - `cinema.ts:572` `shot()` keeps the previous frame's fov and aperture when a call omits them.
    - Films 15-19 and ja/zh were not swept. Unproven fixes for 04 and 12 are saved at `out/review/mv10/order/fix-04-12-unproven.patch`.

**Wave 27 landed (round 11; 2026-12-14, `r9-lander`).** `mv9-01` at `7c77155f7`, merged as `cd46c651c`, with no conflicts. Ticket `critic10/01c-review.md` (no row dropped).
- **What it gained (No. 01):**
  - a walnut counter under the ticket, and the stamp's contact shadow (`&ecounter=0`);
  - in 16:9, the table and floor held dimly through the glass's fall in choruses 1 and 2 (`&eplace=0`);
  - in 16:9, the JUST MAKE IT BIGGER tag fades clear of the sung line (`&taglyric=0`).
- **changed:** every language: 16:9 30.40-32.41, 46.14-49.98, 98.66-100.38 and 110.08-113.88; 9:16 30.40-32.41. Only the English line takes them, since No. 01's ja/zh-Hans line is a full render.
- **Gates for both waves, after the merges:**
  - tsc clean;
  - `check-timing` 19/19;
  - anchor-ends: 0 words moved and every end anchor within 1 ms;
  - `check.ts ja zh-Hans`: 1200/1200 each;
  - `--missing`: only the known items in 15 and 19. Its stale en rewrites were reverted.
- **Queue:**
  - English lines are at `cd46c651c`; `ja zh-Hans` lines are at the commit carrying this entry (the same film).
  - Ranges were added with half a second of margin, except No. 09's widening.
  - No. 01 English: gained 29.90-32.91; the rest was already covered.
  - No. 19 English: gained 131.70-135.62. No. 19 ja/zh-Hans: 131.70-163.54.
  - No. 09 English: 15.50-33.50. No. 09 ja/zh-Hans: 1.00-4.20 and 15.50-191.50.
  - 38 pending lines. Full renders: No. 13 in every language; Nos. 01, 10 and 12 ja/zh-Hans. The closing table above is updated.
- **Later, one line each:**
  - No. 01: the cut out of chorus 1's fall at 49.98 now steps +22.7 levels (+11.5 before).
  - No. 01: chorus 2's fall reads "same", slightly busier behind the glass at 111.0.
  - No. 01: the cube in black (173.8-177.5) still waits on the shared hero.

## 2026-12-12 10:23-15:05 UTC, round 8, the lander

**State at the lander's close (15:05 UTC).** Every round 8 ticket in `out/review/mv10/critic8/*-review.md` is on main (19 films and the kit; the last landing is wave 26, No. 15, `7428b7699`; the newest log commit is the one after it). The director wrote `out/queue/r8-last` at 14:59. **Not landed on purpose:** Nos. 06 and 17 hold inert, flag-off opt-ins on their branches (`mv9-06` at `089d93185`, see `06-check.md`; `17-check.md`): no ticket, do not land. No. 19's owed text gates (textfit and the whole-film `--fitted`) are **STILL OWED** (the director, 15:40 UTC): the director's Opus agent tried from 14:50 to 15:25 UTC and textfit (16:9, en, whole film) hung twice with nothing measured (20 minutes idle, then stopped by a 14-minute watchdog), as the lander's own two attempts had; `--fitted`, 9:16, ja and zh-Hans were not started. No failure was found and none is claimed; the record and the exact command are in `out/review/mv10/critic8/19-owed.md`. Run them first in the next session on a free machine; four stalls on this one film in a day are a reason to check whether textfit waits on something in `life-3d` itself and not only on load (probes and reviewers' frames of the film rendered normally all day). If a run shows a failing line, fix it on `mv9-19` and queue `19 <main> en` and `19 <main> ja zh-Hans` with a ranges file.

**Running:**
- The release daemon `tools/mvqa/rolling.sh` (pid in `out/queue/rolling.pid`, from 13:08, `GATE=warn LANES=1 WORKERS=2`). Every unstarted line is at `7428b7699` (or later if a line was moved again). English lines: 507 10 (running at `75c2c9a44`), 513 16, 520 04, 528 05, 529 07, 530 09, 531 18, 543 08, 556 01, 557 11, 572 06, 588 03, 589 12, 590 19, 609 02, 610 15, 629 14, 649 13 (a whole-film render, no ranges file), 669 10 (No. 10's last stretch, over 507's master); then 670-688 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18 08 01 11 06 19 02 15 14. Ranges: `out/queue/ranges/NN-7428b769.txt` (each film's union of every round 8 `changed:` line, both aspects, every language, half a second of margin). Line 498 (13 en, killed at 13:08 two minutes into its render) is marked done with a "superseded by line 649" note.
- `out/queue/r8-lanes2.sh` (log `out/queue/r8-lanes2.log`): after 16:00 UTC, once no dev server listens on 55NN, it stops the daemon and starts it again with `GATE=warn LANES=2 WORKERS=3` (running jobs carry on), then exits.
- `out/queue/queue17-after.sh` (tracked `tools/trailer/queue17-after.sh`; started 15:01, pid in `out/locks/queue17-after/pid`, log `out/queue/queue17-after.log`): waits for every rolling line (58 jobs open at 15:01), then trailer r13, hero r13 and the tiles from main (`queue17-trailer.sh`: every plate, hero window and tile re-rendered, r12 the baseline; `RELEASE=0` first, released only if that pass has no FAIL other than the hero's or a tile's own fallback), then `python3 tools/offline/review-kit.py`. Ends on a `done` or `FAIL` line.

**When the queue ends, check:** `bash tools/mvqa/rolling.sh status`; every `FAIL` and `note gate ... failed` line in `out/queue/rolling.log` from job 496 on (none up to job 502); the fault scan rows in each job's `release.log`; `tail out/queue/queue17-after.log out/queue/queue17-trailer.log` (trailer r13 must show the changed shots: 18 c-stadium, 07 c-globe, 16 m-card, 04 b-queen 9:16, 11 b-blue, 05 e-cheat, 13 c-try/c-qed, 01 o-chaos and o-ice; hero 02 candle, 13 sphere, 12 sunrise and probes, loop 19 l-dawn and 12 l-probes; tiles 05, 11, 12, 13). **Rollback after r13:** `TRAILER_REV = 'r12'`, `HERO_REV = 'r12'` in `src/site/home/media.ts` and a site deploy. Jobs deploy the site themselves (no `out/queue/site-defer`; job 502's log: "ok site deployed"). Leftovers of the killed job 498: `out/wt-rolling-498-en` and `out/release/mv/patch-f2f6acd8-j498` (remove both when the queue is idle). Translations made by builders this round were not read by a native speaker.


The Opus lander `r8-lander` lands round 8 on the director's tickets (`out/queue/r8-go`: a film lands only when `out/review/mv10/critic8/NN-review.md` starts `READY TO LAND at <sha>`; `HOLD:` means not). Phase 1 (08:08 UTC): the after-queue scripts for trailer r13, hero r13, tiles and the review kit, `tools/trailer/queue17-after.sh` and `queue17-trailer.sh` (`354c75001`; copies of queue 16's with r12 the baseline and rollback, `R8 = '027057c7f'`; copied to `out/queue/`, **not started**: it starts when `out/queue/r8-last` exists or at 15:45 UTC). Tooling: films site 15,009 files, ja 9,537, zh-Hans 9,481, clean 13,233 (cap 19,900; the jobs archive superseded revs themselves); 382 GiB free; no `site-defer`, so each job deploys the site.

**Wave 1 (10:16-10:19 UTC), landed with `out/queue/merge.sh`, tsc clean each time:**
- The lyric kit `mv9-kit` (gated `d70ebda52`, tip `8d78ec7c5` adds only `kit.md`) as `ee35ec852`: `noGap` (on in Nos. 12 and 13) and `arriveOnCut` (on in no film; option off = 0 frames differ).
- No. 03 (gated `31e408e70`, tip `d91e576ee` adds only the record) as `7edc3c639`. The check's two `fix:` rows (`nudgetag`, `chatclose`) were re-checked by the director at 10:05 (end of `03-check.md`): all five land.
- No. 13 at `364acb412` (gated `2904dd632`) as `9a3ca442d`.
- No. 12 at `97564b950` (gated `53d79a9b5`) as `3fa851bef`.

**Ranges** (union of every round 8 `changed:` line over aspects and languages; half a second of margin, a second for the kit's lyric frames): `out/queue/ranges/03-3fa851be.txt` (7 ranges, 35.6 s), `12-3fa851be.txt` (No. 12's own lines and the kit's noGap lines, 14 ranges, 84.6 s). **No. 13 renders in full** (no ranges file at `3fa851be`: the kit's noGap swaps and its own lines cover 112 s of 180 s in 33 ranges, and the kit record advises a whole render). Trap for a later landing of No. 13: if `merge.sh` moves its unstarted lines and a `13-<newsha8>.txt` exists, they would patch instead.

**Queue:** 496 `03 en`, 497 `12 en`, 498 `13 en` at `3fa851bef`. Daemon `GATE=warn LANES=1 WORKERS=2` from 10:22 (pid 4914; builders still hold dev servers on 55NN). Job 496 started at once.

**Word lists (10:28):** the English lists of Nos. 03, 13 and 12 rescanned (`film-strings --scan --rescan`, both aspects, a dev server on 5442 in `out/wt-director` with `assets/models` and `public/.cache` linked); `--missing` 0 in ja and zh-Hans; `2e395c6e8`.

**Wave 2 (10:31):** No. 17 at `0f9cb0af2` (gated `5e6a0edde`; `17-check.md` and the director's note: all land) as `cb63febd2`. Ranges `17-cb63febd.txt`: 26.00-31.30, 69.60-75.80 (9:16), 136.70-143.70, 146.40-207.21 (both). `merge.sh` moved lines 497-501 to `cb63febd2` (ranges files copied). To keep English first, the unstarted ja/zh-Hans lines 499-501 were commented `# moved 10:32` and re-appended: **502 `17 en`, 503-506 `03`, `12`, `13`, `17` `ja zh-Hans`**, all at `cb63febd2`.

**Wave 3 (10:34):** No. 10 at `671153c92` (code gated `3351cdb64`, the review's `LOG_CUT` else-fix; `10-check.md`: all land) as `af7c93068`. Ranges `10-af7c9306.txt` (17 ranges, 106 s): the review's widened block for all languages unioned with its ja-only status-tile ranges, half a second of margin. English list rescanned (the plain-word lock tags), ja and zh-Hans 0 missing, `7b3d18126`. Lines 503-506 commented `# moved 10:42` and re-appended: **507 `10 en`, 508-512 `03 12 13 17 10` `ja zh-Hans`, at `7b3d18126`** (ranges copied to `*-7b3d1812.txt`). Lines 497, 498, 502 were moved by `merge.sh` to `af7c93068`.

**Wave 4 (11:00):** No. 16 at `9da42e447` (gated `9d3d5c6c6`; no check file, all its picture work by a Fable builder) as `5bb16064c`. Ranges `16-5bb16064.txt` (9 ranges, 43 s): the review's merged set, ja-only 16:9 125.9-127.9 included, half a second of margin, a second on the CAL punchline (36.1-41.7, the kit's place hold). English list rescanned (`SHARED.premise.card`'s VERY, the estimates' who), 0 missing, `48d80d9af`. Lines 508-512 commented `# moved 11:05` and re-appended: **513 `16 en`, 514-519 `03 12 13 17 10 16` `ja zh-Hans` at `48d80d9af`** (ranges copied). Trailer note from the review: `m-card` (alarm 7.44) now carries VERY and its words light in time with the film's own sound (`&althesis=0` gives the old lighting; the trailer has no per-shot flags, so r13 takes the film's); `m-ten` ends where the estimates slide starts to push in (53.76).

**Wave 5 (11:10):** No. 04 at `5674eb917` (gated `09c6679e2`: no src since `ce1ab9bc2`; the director's one timing edit, "do" ends 62.14 in `public/timing/go-hard.json` and `songs/04-go-hard/timing.json`; `anchors.json` stores starts only, so a re-run of the aligner puts 62.40 back) as `1b32d9bcf`. Ranges `04-1b32d9bc.txt` (10 ranges, 67 s): the review's merged set over aspects and languages, half a second, a second on 59.4-63.0. No English string changed (zh-Hans 并不难， only), so no rescan. **Read-along looks** re-exported (`tools/i18n/looks.ts`, 5442) for Nos. 04, 03, 12, 13, 10, 16 and 17: `560800f1e`. Lines 514-519 commented `# moved` and re-appended: **520 `04 en`, 521-527 `03 12 13 17 10 16 04` `ja zh-Hans` at `560800f1e`**. Job 496 (03 en): the 16:9 patch's drift check grew the patch by 208.47-208.67 (outside the ranges; the patcher handles it).

**Wave 6 (11:24-11:26):** No. 05 at `550fb2942` (gated `aeefcbbab`) as `a76e3a8bb`; No. 07 at `65f115509` (gated `859331d4d`) as `5bd2c5c36`; No. 09 at `f11ab549e` (gated `624fd2238`) as `27b007e61`; No. 18 at `972ab09ae` (gated `ce6dfc9a7`) as `10b80d531`. Every check file ends with the director's "all land" (05's drape and mini, 07's street, orrery and placements, 18's reveal after its fix). Ranges at `10b80d53` (copied to `a34853a0`): 05 27.60-60.00, 68.70-70.90, 77.50-95.00, 126.40-170.50 (96 s; the review dropped 170-177.93 after a byte-identical probe); 07 15 ranges, 67 s (its FINAL lines, both aspects); 09 16 ranges, 93 s (the merged set plus the lyric layer's kitdiff spans with a second); 18 11.30-21.20, 104.50-107.00, 113.70-119.40, 124.10-139.70, 145.10-147.40, 157.10-165.30 (44 s). No. 09's English list rescanned (NO MAGIC WANDS, SEALED CASE, "whether it wants to: songs 6–7"), 0 missing; looks re-exported for 05, 07, 09, 18: `a34853a0c`. **Queue: 528-531 `05 07 09 18 en`, then 532-542 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18, at `a34853a0c`** (521-527 commented `# moved`). Trailer and tiles: No. 05's tile (147.2) changed; trailer shots changed: No. 18 `c-stadium` (en, 15.5-19.3), No. 07 `c-globe` (129.0), No. 16 `m-card`, No. 04 `b-queen` (9:16, 186.0); No. 09 `c-yes` and No. 05 `e-cheat` (119.9, ends before 126.4) are outside their ranges. Trailer r13 cuts from main's code, so it takes them all.

**Wave 7 (11:54):** No. 08 at `4b8f2cda7` (gated `d516463d2`; check: `chart`, `crisp`, `dink` land) as `4415230db`. Ranges `08-4415230d.txt`: 13.10-16.10, 37.80-55.30, 66.50-92.00, 94.70-118.60, 143.50-150.00, 181.20-187.20, 204.50-242.50 (120 s). English list rescanned (FRIDGE, OBSIDIAN), 0 missing; looks re-exported: `3cb0b847b`. **Queue: 543 `08 en`, 544-555 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18 08, at `3cb0b847b`.** Job 496 (03 en) released grown-not-crafted r15 at 11:58 (catalog `c6f4aee3a`).

**Wave 8 (12:00):** No. 01 at `3d745041e` (gated `cbc131ded`, the fourth stretch's `ch2white` included) as `d516b56f0`; No. 11 at `5c7cecff9` (gated `2a7ab827a`; its branch had merged `mv9-kit`) as `f49657acd`. Ranges at `f49657ac` (copied to `a7e7b1a5`): 01 11 ranges, 56 s (from 0.00: the opening now starts from black, so frame 0 is near-black: a still for a poster or the review kit wants 1.5-2.0 s); 11 19 ranges, 101 s (change 37's eight hand-overs with a second). No. 11's English list rescanned (`INTRO.caption`, the Earth's card), 0 missing; looks for 01 and 11: `a7e7b1a58`. **Queue: 556 `01 en`, 557 `11 en`, 558-571 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18 08 01 11, at `a7e7b1a58`.** Job 497 (12 en) started 12:01 at `f49657acd`. No. 11's tile (70.5-74.3) and trailer `b-blue` (150.8) changed. Not yet reviewed at 12:10: Nos. 02, 06, 14, 15, 19.

**Wave 9 (12:10):** No. 06 at `a5e0c514d` (gated `b06ed0b69`, the third stretch accepted by the director) as `4796b4051`. Ranges `06-4796b405.txt`: 31.30-38.80, 72.70-101.40, 108.40-115.30, 138.10-166.90, 174.90-180.95, 185.50-188.20, 197.60-200.60, 204.00-231.40 (111 s). No string, no lyric change. **Queue: 572 `06 en`, 573-587 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18 08 01 11 06, at `4796b4051`.**

**Second landings and No. 19 (12:18-12:31).** My review waiter compared first lines only against its own snapshot, so tickets whose sha changed between two snapshots were missed for up to an hour (03's since about 11:20); the director flagged them at 12:21. From then the waiter checks every ticket's sha against `origin/main`.
- No. 17 again at `baa1d79e6` (the fourth stretch: `V2.chipsWhy`, `SCI_STAND`, `LAMPS_IN_VIEW`; gated `74c1653bc`) as `bba126af8`.
- No. 03 again at `a2f98a87d` (gated `8868cf36a`: the lamp's first light 0.0-2.13, 9:16 chat framing 97.0-100.6) as `faf2fe0a3`; No. 05 again at `4583d7397` (the aside's room, 119.9-126.98; trailer `e-cheat` 119.9 is inside it) as `47b7e21cc`; No. 12 again at `273c83316` (Fig. 4/5 labels, the doubling chart, Fig. 7's wings) as `f26ff23a2`; No. 13 again at `a970b5d78` (the desk pencil, the forged wrench and its stamp `FT_GAP.wrenchStamp`) as `26338ecbd`; No. 19 at `7ae4147a9` (gated `0f59e6854`) as `055fed7dc`.
- **Ranges:** where a film's lines had not started, one job takes both landings: `17-*.txt` = 26.00-31.30, 69.60-75.80, 118.30-125.30, 136.70-143.70, 146.40-207.21; `05` adds 119.40-126.98 (merged into 119.40-170.50); `03` and `12` are the first landing's ranges plus the second's (03 adds 0.00-2.63; 12 adds 94.2-95.4, 115.7-156.8, 137.6-139.0 and 161.2-162.4 with half a second). No. 13 stays a full render (no ranges file). No. 19: 0.00-11.50, 41.30-45.12, 235.40-240.63, 280.25-291.57. Nos. 03 and 12's English masters were already in release (496 done, 497 running), so they get new English lines with the union ranges (the first landing's frames re-render once more: a few minutes of render, no harm).
- Word lists: Nos. 13 and 17 rescanned, 0 missing: `4b95a0322`. No. 19's owed gates (textfit and the whole film `--fitted`) run on 5442 from 12:29, logs `out/review/mv10/critic8/19-lander/`.
- **Queue at `4b95a0322`:** 588 `03 en`, 589 `12 en`, 590 `19 en`, then 591-605 and 608 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18 08 01 11 06 19 (606 and 607 duplicated 591 and 592 and are commented `# duplicate`). Unstarted English lines 498-572 sit at `055fed7dc`.

**Wave 11 (12:30-12:46):** No. 02 at `7e13d25f7` (gated `60b2a3e02`; `heroes/godtable.ts` gained two optional parameters, off by default: the director's named exception, only No. 02 and a lab use it) as `1181a108b`; No. 15 at `26e2b898f` (gated `bf48f4132`) as `a76635efb`. Ranges: 02 1.00-12.46, 40.70-44.90, 50.70-55.30, 61.56-65.98, 71.35-78.20, 112.70-113.90, 124.58-126.75, 140.00-150.20, 152.00-174.40, 184.50-192.50, 193.90-210.02 (92 s); 15 17.50-86.50, 96.50-123.70, 126.70-130.10, 173.00-202.50 (129 s). English lists of 02 (HARD CALL, EASY CALL) and 15 ("82 makes lead. 79 makes gold.") rescanned, 0 missing; looks for 02, 15, 19: `d23812f61`. **Queue: 609 `02 en`, 610 `15 en`, 611-628 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18 08 01 11 06 19 02 15 at `d23812f61`** (591-608 commented `# moved`). The hero loop's `candle` shot (and-yet 1.0-5.0) changed (`firstlight`).

**Wave 12 (12:45-12:47):** No. 04 again at `6ee3b9a2f` (gated `ead55284d`: `ghgone`, the map's last line gone by the cut, and `ghcrane`) as `24dc0b2e6`; its unstarted lines take the union: `04-225f37c3.txt` adds 98.00-100.50 (a second, the kit's `goneBy`) and 147.00-159.70 already held 153.3-155.4. No. 13 a third time at `cbaac4ef9` (`&walnut=0`: the desk's walnut, every frame of the film) as `225f37c3f`: its jobs were full renders already (no ranges file at any sha). No. 04's looks re-exported, `fc75fd877` (no line moved: the looks file is the site's, not a render input). Lines 498, 520, 613, 617 for Nos. 13 and 04 sit at `225f37c3f`. No. 13's walnut changes trailer `c-try` (146.25) and `c-qed` (133.4), the hero's `sphere` (132.75) and No. 13's tile.

**Wave 13 (12:51):** No. 14 at `3802a80d4` (gated `a943061d8`; `desk13` lands on the review's look at 9:16) as `c6ff0512d`. Ranges `14-c6ff0512.txt`: 0.00-29.60, 89.50-93.60, 96.30-101.50, 116.30-118.70, 127.30-129.80, 166.00-168.80, 170.40-177.90 (the tapes with a second), 193.00-198.90, 254.70-262.20 (67 s). No string; looks re-exported, `0091840dc`. **Queue: 629 `14 en`, 630-648 `ja zh-Hans` for 03 12 13 17 10 16 04 05 07 09 18 08 01 11 06 19 02 15 14, at `c6ff0512d`** (611-628 commented `# moved`). Every film has now landed at least once.

**Wave 14 (12:57):** the lyric kit again at `23ec6838c` (gated `ac13887e1`: `echoWholeByFirst`, on in No. 09's final; `repeatSamePlace`, on in no film; option off = 0 frames differ in Nos. 09, 11, 18, 01, 03, 08) as `f2f6acd8f`. No. 09's unstarted lines (530, 639) take the union: `09-f2f6acd8.txt` widens 153.80-156.07 to 153.13-158.17 (164.00-171.10 already held 166.03-166.33). Looks for No. 09: `18e4e58e0`.

**Wave 15 (13:07):** No. 13 a fourth time at `0e9346169` (gated `fdaff92d2`: the rewind on the set, F3 152.70-156.20, both aspects) as `12a7dd17f`. Its English full render (line 498, at `f2f6acd8f`) had started at 13:04, so **649 `13 en` is a second full render at `12a7dd17f`** (not a patch: a `13-<sha8>.txt` would also turn No. 13's ja/zh-Hans line, which needs the whole film for the walnut, into a patch). 650-668 `ja zh-Hans` for every film at `12a7dd17f` (630-648 commented `# moved`). Job 498 was then killed two minutes into its render (`rolling.sh kill`, the only running job) and marked done with a note in `rolling.state/498-en.done` ("superseded by line 649"); the daemon was restarted at 13:08 (`GATE=warn LANES=1 WORKERS=2`, pid 33298) and took line 502 (17 en). Left behind by the kill: `out/wt-rolling-498-en` and `out/release/mv/patch-f2f6acd8-j498` (remove both when the queue is idle).

**Wave 16 (13:11):** No. 13 a fifth time at `319ba7b62` (gated `189d39f90`: 16:9 F3 framed wider so the taped key's NO REWIND legend is whole; 9:16 unchanged) as `d16fc175a`; No. 18 a second time at `d19f852e3` (gated `7e21708b9`: `sdqpitch`, the quarter's pitch in a soft night glow, 140.30-146.87 both aspects; `sdwho1`, WHO? and US in two tiers, 16:9 42.4-48.0; its review's textfit: 56 lines, 0 failing) as `6ee8fd6d2`. No new strings in either. Line 649 (13 en, full render) had not started, so it moved to `6ee8fd6d2` with the rest; 18's ranges are both landings' union, `ranges/18-6ee8fd6d.txt`: 10.80-21.70, 41.90-48.50, 104.00-107.50, 113.20-119.90, 123.60-147.90, 156.60-165.80 (61 s). Every unstarted line is now at `6ee8fd6d2`.

**Wave 17 (13:18):** No. 19 a second time at `93148c745` (gated `ce23a6807`: `wlsun`, the last shot lit as the same morning, 286.3-291.57 both aspects, no strings) as `dfbe38bf6`. Its range is inside the first landing's (280.25-291.57), so `ranges/19-dfbe38bf.txt` is unchanged; lines 590 (en) and 665 (ja zh-Hans) had not started and moved with every other unstarted line to `dfbe38bf6`.

**Wave 18 (13:28):** No. 15 a second time at `926588625` (gated `69c1b79ee`: `leafblur`, the leaf turns' shutter, 51.6-52.7 and 54.9-55.9 both aspects; the flash open item closed, every 9:16 step under 6) as `5f210e7be`. Inside the first landing's 17.50-86.50, so its ranges file is unchanged; every unstarted line moved to `5f210e7be`. No new strings in this stretch.

**Wave 19 (13:33):** No. 02 a second time at `bdbfc3031` (gated `9a209ec71`: `chiplens` 16:9 133.6-136.25; `bagshade` both aspects 178.62-184.09; no strings changed) as `75c2c9a44`. `ranges/02-75c2c9a4.txt` adds 133.10-136.75 and 178.12-184.59 (joined to 178.12-192.50): 12 ranges, 102 s. Lines 609 (en) and 666 (ja zh-Hans) unstarted, moved with the rest to `75c2c9a44`.

**Wave 20 (14:05):** No. 01 a sixth-stretch landing at `2600788e8` (gated `424e5ce33`: `MOL_ROW_BAND`, `&rowband=0`, a soft dark band in the molecule swarm under the read-along row, shot B 18.31-22.34 both aspects; no strings) as `6c13cb3bd`. `ranges/01-6c13cb3b.txt` adds 17.81-22.84 (12 ranges). Lines 556 (en) and 662 (ja zh-Hans) unstarted, moved with the rest. **Trailer:** `o-chaos` (19.2-21.6) is inside shot B and `o-ice` (17.2-18.88) crosses the cut at 18.31: trailer r13 must pick them up from this landing (it renders after the queue, so it does).

**Wave 21 (14:12):** No. 11 a second time at `a15fefe21` (gated `a09039d25`: `mngriplilac`, the hand holding the phone takes the orb's lilac; 16:9 51.3-52.8, 110.6-112.4; 9:16 50.8-52.8, 109.9-112.4; no words) as `31f42b2e3`; No. 12 a third time at `ea7be4c98` (`wdshedprint` gated `ebe658492`, the sheds as flat inks, 94.8-104.0; `wdsealine` `034b78d6c`, dark level lines on the sea in every sea shot; `5d17553b8`, the ja chart note's line break, ja table only) as `c333be624`. Ranges at `c333be62`: 11 adds 50.30-53.30 and 109.40-112.90 (18 ranges, 105 s); 12 is every landing's union, 16.50-44.50, 45.00-62.50, 79.50-187.00, 188.83-224.50, 240.40-242.50, 258.00-297.50 (230 s of 303). Lines 557/663 (11) and 589/651 (12) unstarted, moved with the rest. **Hero and tiles:** 12's hero `sunrise` (26.4-31.1, the sea), hero `probes`, loop `l-probes`, trailer `b-probes` and its tile (220.5-224.4) all changed; queue 17 re-renders every plate, hero window and tile from main, so they are picked up.

**Wave 22 (14:24):** No. 14 a second time at `026f8788b` (gated `ccf189701`: `MANUAL_CPU`, the v2 manual's FIG. 3 and FIG. 7 pages on CPU canvases so their words cannot ship blank; 125.0-127.9 and 137.5-141.8 both aspects; no strings; no trailer or hero shot) as `e9ba00928`. `ranges/14-e9ba0092.txt` adds 124.50-128.40 and 137.00-142.30. Lines 629 (en) and 668 (ja zh-Hans) unstarted, moved with the rest.

**Wave 23 (14:31):** No. 09 a second time at `f8917fb30` (gated `3e7e569e9`: `qzdoor`, the tree wide's blown door as a toned warm sky, B8 119.8-121.7 both aspects; no words; no trailer, hero or tile shot inside) as `e049747eb`. `ranges/09-e049747e.txt`: 110.20-120.30 widened to 110.20-122.20. Lines 530 (en) and 659 (ja zh-Hans) unstarted, moved with the rest.

**Wave 24 (14:32):** No. 13 a sixth time at `fe21dedce` (gated `ecbb50d30` + the reviewer's one-line gate `fe21dedce`: `rewindpaper`, the rewind pages as warm paper under the lamp, 152.70-156.20 both aspects; no strings) as `429beebf6`; No. 19 a third time at `9892a49d7` (gated `6e45e6060`: `wllect`, the lectern as oak, a CPU grain canvas; 16:9 0-7.2, 80.97-83.83, 240.10-244.62, 286.3-291.57; 9:16 80.97-83.83, 240.10-241.56; no strings) as `46f2eaed1`. No. 13 stays a whole-film render (lines 649 en, 652 ja zh-Hans; no ranges file). `ranges/19-46f2eaed.txt`: 0.00-11.50, 41.30-45.12, 80.47-84.33, 235.40-245.12, 280.25-291.57 (40 s). **Loop:** 19's `l-dawn` (1.0-4.2) is inside 16:9 0-7.2 (a few pixels of the far board); queue 17 re-cuts the hero loop from main anyway.

**Wave 25 (14:35):** No. 10 a second time at `eb37837ce` (gated `1213fdf94`: `floor10`, the control room's floor takes the desk lamp's pool, O2 229.0-233.1 both aspects; no strings; no trailer, hero, loop or tile shot inside) as `f9c4810ba`. Its English line 507 had started at 13:55 (at `75c2c9a44`), so **669 `10 en` is new** at `f9c4810ba` (a patch over 507's master with the union ranges); `ranges/10-f9c4810b.txt` adds 228.50-233.60. 670-688 `ja zh-Hans` for every film at `f9c4810ba` (650-668 commented `# moved`).

**Wave 26 (15:00):** No. 15 a third time at `019b9982d` (gated `0abd125c7`: `leafpure`, the leaf's cap reads the candle after `poseLight`, so a frame alone equals the frame in a run; `leafspp`, up to 32 sub-frames in the turns; every capped turn: 51.6-52.7, 54.9-55.9, 78.4-81.5, 128.3-131.0, 143.3-145.2, 147.3-149.2, both aspects; fitted check 353 blocks, 0 off; no strings; no trailer, hero or tile shot inside) as `7428b7699`. `ranges/15-7428b769.txt`: 17.50-86.50, 96.50-123.70, 126.70-131.50, 142.80-145.70, 146.80-149.70, 173.00-202.50 (136 s). Lines 610 (en) and 687 (ja zh-Hans) unstarted, moved with the rest. No. 06's last stretch: nothing to land (not gated in time; inert, flag off, on mv9-06 at `089d93185`, not merged).

## 2026-12-12 06:10 UTC, round 8 (landing: see the entry above)

The user reopened the pass: every music video as perfect as possible, the whole Fable week (7% used at the start, all models 20%; the week ends 2026-12-12 16:00 UTC) on the highest-leverage work only. Rules and plan: [round8.md](round8.md). From 06:10 UTC: 19 read-only Fable critics on the released masters (`out/review/mv10/critic8/NN.md`), then one Fable builder per film from its critic's "The run" (branches `mv9-NN`, records `NN.md` under a "Round 8" heading), second runs with what is left, and an Opus lander. Nothing of round 8 is merged until a lander's entry appears above this one. If the session died: land each record's `Gated head:` newer than main with `out/queue/merge.sh`, queue lines after 495.

## 2026-12-11 06:30 UTC, the pass is closed (reopened: see the entry above)

Sweep 10 is finished: nothing is running and nothing is queued. The user's word of 2026-12-09 stands (finish round 7 and what needs polish, no round 8, no need to spend the week).

**Live:** every film's rounds 6 and 7 in en, ja and zh-Hans (the queue's 495 lines all ended; the two `.failed` jobs, 444-ja No. 15 and 448-ja No. 11, were both released by later lines 459/479 and 460/483; No. 15 en's job 492 failed once on a render and the daemon's retry released it). Trailer r12, hero r12 and 19 tiles at r12, cut from the films as released at `027057c7f` (`4eea75bf6`; record: [../../trailer.md](../../trailer.md)). The site is deployed from `4eea75bf6`. The review kit (`~/Desktop/IABIED Review`) was refreshed at 06:07 UTC: 19 songs, 111 files.

**Stopped on purpose:** the release daemon (`rolling.sh`), `siteflush.sh` and the after-queue script. `out/queue/site-defer` is removed, so a release job deploys the site itself again. To release again: `GATE=warn LANES=2 WORKERS=3 bash tools/mvqa/rolling.sh start` after appending lines to `out/queue/rolling.txt` (never delete a line).

**Fixed while closing:**
- `tools/trailer/build2.py` (`027057c7f`): the voice-isolation cache key named the Dropbox root, so r12's first try failed 12 passes (`module 'build' has no attribute 'DROP'`).
- `tools/mvqa/siteflush.sh` (`2a7e50145`): `jobs_open` counted the queue's `#` comment lines as jobs without an end file, so the deployer never saw the queue as finished, never exited and never removed `site-defer`. That is how the site stayed behind main from 2026-11-27 until this session started `siteflush.sh` by hand.
- `tools/dev/retire-dropbox.sh` (`004f75efd`): it matched its own text and treated the Dropbox app's reads as a blocker.

**The Dropbox copy is retired** (2026-12-11 06:15 UTC, `retire-dropbox.sh --go`, READY): `out/films-site`, the three archives, `assets/models`, `ref/book`, `ref/styles`, every `songs/*/work/stems` and `.env.local` are real folders in `~/code/iabied-musical` now; files only the old copy had are in `out/dropbox-leftovers` (31 GB, mostly October finals; the user's call to keep or delete). Deleting `~/Dropbox/code/iabied-musical` is the user's step. The archives are no longer in Dropbox, so they have no cloud copy.

**Storage:** 98 superseded masters (43.9 GB; list `out/queue/r7-hygiene-removed-masters.txt`) removed from `out/release/mv`, keeping each film, aspect and language's newest (`masters.py` resolves all 114). The trailer release removed r11's plates, shots and masters (43 GB). The checkout is 597 GB with the moved archives; 470 GB free.

**Open, none of it running:**
1. The release log's two `note gate` lines for No. 18 (ja `ろ！`, zh-Hans `它！` past a card picture's canvas, `heroes/sd-cards-picture.ts:252`, 9:16): the user's call.
2. Trailer r12's English 9:16 master is two frames short at 138.70 s (in [../../trailer.md](../../trailer.md)); not visible.
3. Items 2 to 6 of the entry below (render determinism, Nos. 17 and 16's next lifts, the kit's two holds, unread translations, No. 04's "do").
4. Nos. 01, 03, 06, 07, 09 were not touched in rounds 6 and 7.

## 2026-12-09 21:55 UTC, round 7, the lander (closed: see the entry above)

The Opus lander `r7-lander` landed round 7 with `out/queue/merge.sh` (no film numbers, so it appended no lines; tsc clean on each merge) and queued it by hand. This is the last builder round of the pass: the user's word after the reset is in `round7.md` (no round 8).

**Landed** (each tip adds only its record over the gated head, checked with `git diff --stat`): the lyric kit `mv9-kit` (gated `a522357ad`, tip `d264fe51b`) as `9d2318838`; No. 17 (gated `c4ddd55f0`, tip `3ee003a0c`) as `a331f5ccc`; No. 16 (gated `c08d676aa`, tip `d50e28809`) as `78c7521fe`. `round7.md`'s correction and the user's word: `304059842`. No builder added an on-screen string, so no word list was rescanned.

**Round 7's ranges** (half a second of margin, a second for the kit's lyric frames): No. 15 30.67-32.93, 76.63-78.77, 164.13-166.30 (the kit; the 9:16 double print, and 31.67-31.93 in both aspects); No. 08 6.70-10.47 (the kit's `I2_SCRIM`, both aspects); No. 17 31.07-38.45, 47.30-50.65, 87.39-100.24, 103.40-106.75 (`HOOK_FOOT`, 9:16 frames only change) and 118.20-122.00 (`SCI_MIRROR`, both); No. 16 27.30-30.80, 48.40-58.10, 97.50-104.30 (the slides, 9:16), 34.90-38.80 (the SAFE read-along, 16:9), 120.90-123.30 (the glance, both). Nos. 13 and 17's kit frames measured unchanged by the kit builder; every other film is untouched.

**The queue, per film and language** (two shas on purpose: a ranges file is shared by every language at its sha):
- **Round 7 only, at `304059842`** (masters already at round 6: English jobs 463, 464, 465, 471 done; No. 17's ja and zh-Hans full renders, job 477, done; No. 16 ja, job 478, running round 6): lines 490 `17 en`, 491 `16 en`, 492 `15 en`, 493 `08 en`, 494 `17 ja zh-Hans`, 495 `16 ja`. Ranges `out/queue/ranges/{15,08,17,16}-30405984.txt`.
- **Round 6 and 7 in one job, at `78c7521fe`** (round 6 not started, so no second render): line 479 `15 ja zh-Hans` (`15-78c7521f.txt`: round 6's file, its first range widened to 30.67-35.60; round 6's ranges already held round 7's other frames), line 485 `08 ja zh-Hans` (`08-78c7521f.txt`: round 6's plus 6.70-10.47), and No. 16 zh-Hans: line 478 was `16 d71347b9 ja zh-Hans` with ja running and zh-Hans not started, so zh-Hans came off line 478 (now `ja` only) and went to the new line 489 `16 78c7521fe zh-Hans` with `16-78c7521f.txt` (round 6's 16.md lines unioned with round 7's). No other job is at that sha for No. 16.
- **Untouched by round 7:** lines 480-488 for 14, 13, 12, 11, 10, 05, 04, 02 were moved by `merge.sh` to `78c7521fe` with round 6's ranges copied (byte-identical to the `d71347b9` files). Nos. 17 and 18's ja/zh-Hans full renders (477, 476) had started before the merges, so the full-render trap did not arise.
- No job started while the lander worked (21:52-21:56): running throughout were 476 zh-Hans (No. 18, full, releasing) and 478 ja (No. 16, round 6).
- **For a later lander:** `merge.sh` moves every unstarted line to its new sha and copies that line's old ranges file; lines 489-495 now share shas with differently ranged jobs, so a merge before they start would mix them. Land nothing more until the queue is empty, or move these lines by hand.

**Jobs left at 21:56:** 2 running (476 zh-Hans, 478 ja) and 28 pending (lines 479-495), about 14 hours at round 6's pace. Daemon pid 58938 (`GATE=warn LANES=2 WORKERS=3`); the after-queue script (pid 60118, `out/queue/queue16-after.sh`, ends after 72 h, at 2026-12-12 08:33 UTC) reads `rolling.txt` on every look, so it waits for lines 489-495 too and then cuts trailer r12, hero and tiles from round 7's films. Trailer shots round 7 touched (9:16 only): No. 17 `r-pay` 104.0 and `b-pay` 105.0, No. 16 `m-kill` 51.0 and `m-ten` 53.1.

**The release log's No. 18 notes** (`note gate shut-it-down failed, released anyway`): ja, `ろ！` ink past a card picture's 456x432 canvas (`heroes/sd-cards-picture.ts:252`, 9:16); zh-Hans, `它！` the same. Both are the known item, left as the user's call; nothing new.

**Open:**
1. After the queue: read every `FAIL` and `note gate` line in `out/queue/rolling.log` from job 461 on and fix failed jobs; check trailer r12 (`tail out/queue/queue16-after.log out/queue/queue16-trailer.log`); then `bash tools/dev/retire-dropbox.sh` (dry run) and `--go` when idle.
2. Shared render determinism: stays open (not visible to a viewer; it would need a full render of every film).
3. No. 17: the lit windows' falloff, the NOTICE's sheen, the scientist's stand (no frame or standoffs), the 9:16 'darkrow' signs (100.7-103.9).
4. No. 16: the hands, the slides' brass carrier, the cartoon's 16:9 rails.
5. The kit: No. 13's 23.10-23.37 needs a change to every film with `clearFirst` hand-offs; No. 17's 9:16 68.57-68.63 stays held.
6. Round 6's open items 3 (builder-written translations unread by a native speaker) and 4 (No. 04's "do" at 62.10-62.40) stand.

## 2026-12-09 19:25 UTC, round 7 (landed: see the entry above)

The user lifted the 95% cap to 100% of the week ("for whatever you need including more fixes I'm going to reset once you hit it"). Rules and plan: `round7.md`. Three Fable builders from 19:25 UTC: `r7-17` (No. 17's 9:16 hooks, branch `mv9-17`), `r7-16` (No. 16's lantern slides on a phone, `mv9-16`), `r7-kit` (the lyric kit's `wholeByFirst` and `holdToCut` refinements with No. 15's double print, `mv9-kit`). Nothing of round 7 is merged until a lander's entry appears above this one. If the session died: read `17.md`, `16.md` and `kit.md` for a `Gated head:` newer than main and land it with `out/queue/merge.sh` (the kit first), queue lines after 488. Round 6's releases (lines 461-488) and its after-queue script are still running; the entry below is their state.

## 2026-12-09 08:50 UTC, round 6, the lander (superseded)

The Opus lander (from 08:18 UTC) landed round 6 with `out/queue/merge.sh` (tsc clean on each merge and on main after the last), queued every landed film and started the after-queue script.

**Landed** (branch tip merged; each tip adds only its record over the gated head): the lyric kit `mv9-kit` (gated `f4aab370b`, options off by default) as `01557f66c`; No. 19 `23afb04a3` as `695327f55`; No. 17 `f71c3c533` as `1e6d9d1b6`; No. 16 `66516fe81` as `a4f15a48b`; No. 15 `cf998982c` as `58d8b425b`; No. 14 `7513bef21` as `af6d2ba26`; No. 13 `34d80e555` as `a7315d4be`; No. 12 `d99b72d3f` as `56f11c9eb`; No. 11 `971355e6b` as `dbd46d59b`; No. 10 `72ba0ee28` as `d7e4befee`; No. 08 `2a4642f28` as `4dee7e5f4`; No. 04 `800d75d42` as `82264ef75`; No. 02 `36539757a` as `46f4748c0`; No. 18 (second run `r6-18b`) `a414102d0` as `9fb0f805d`; No. 05 (second run `r6-05b`) `7bcec07b7` (branch tip `f423d002e`) as `ab4f88027`. No merge conflicted; nothing was skipped.

**Word lists:** the English lists of Nos. 10, 12 and 17 rescanned (`film-strings --scan --rescan`, both aspects; `--missing` 0 in ja and zh-Hans), `56e60c640`. No. 05's list rescanned after its new string (`BRIDGE.ladder.what`), `d71347b92`; the first scan in `out/wt-dir2` drew "model missing" errors because that tree lacked the `assets/models` link, so it was rescanned with the link in place. No. 18 added no string.

**Ranges** (`out/queue/ranges/NN-<sha8>.txt`, each the union of the record's round 6 `changed:` lines over all aspects and languages, half a second of margin, a second for the kit options' frames because ja and zh-Hans swap lines at their own times): 19, 16, 15, 14 (the record's "safest" list), 13, 12, 11, 10, 08, 05 (both builders' lines), 04, 02 and 18 (English only: 88.2-92.2 and 132.84-137.4 in 16:9, 127.2-129.4 and 132.84-137.4 in 9:16, from the coordinator's note of `r6-18b`'s run). No. 05's second run also fixed choruses drawn black when a render seeks in from 28.2-29.2 s (in-order renders were right), so its patches are safer than before. **Full renders:** No. 17 (changed 0-193.5) and No. 18 in ja and zh-Hans (every Japanese and Chinese card picture changed: those two lines sit at a sha with no No. 18 ranges file). No. 02: its record says the move to CPU 2D canvases changes no shot (a mean of 0.03 levels on text edges), so it patches only 35.6-41.3 and 52.4-54.1; the seams against the old GPU-canvas master are that 0.03 level difference.

**Queue** (`out/queue/rolling.txt`): lines 461-474 in English (461 19, 462 18 at `56e60c640`; 463-473 17, 16, 15, 14, 13, 12, 11, 10, 08, 04, 02 at `ab4f88027`, moved there by `merge.sh` when No. 05 landed; 474 05 at `ab4f88027`, after 02 because No. 05 landed last), then lines 475-488 `ja zh-Hans` for 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 08, 05, 04, 02 at `d71347b92` (ranges copied there; no 17 or 18 file at that sha, so both render in full in ja and zh-Hans). Daemon `GATE=warn LANES=2 WORKERS=3`, started 08:32 (pid 58938); jobs 461 (19 en) and 462 (18 en) started at once. Check: `bash tools/mvqa/rolling.sh status`; `grep -E "FAIL|note gate" out/queue/rolling.log`.

**After the queue:** `out/queue/queue16-after.sh` (tracked `tools/trailer/queue16-after.sh` and `queue16-trailer.sh`, `fb4a8cafa`; started 08:33 with `out/mv7dir/detach.sh`, pid in `out/locks/queue16-after/pid`, log `out/queue/queue16-after.log`) waits until no job is pending or running in any language, notes `.failed` lines, then trailer r12, hero r12 and the tiles (`out/queue/queue16-trailer.sh`, queue 15's with r11 as baseline and rollback, seeded with r11's window moves; `RELEASE=0` first, released only if clean but for the hero's and tiles' own fallbacks; the sable-mini tile window is already fixed in `previews.json`), then `python3 tools/offline/review-kit.py`. It ends on `done`, `FAIL` or after 72 h. Check: `tail out/queue/queue16-after.log out/queue/queue16-trailer.log`. Rollback after r12: `TRAILER_REV = 'r11'`, `HERO_REV = 'r11'` in `src/site/home/media.ts` and a site deploy. Not test-run.

**Open:**
1. **Shared render determinism** (found by No. 02's builder): the glyph atlas follows font load order (the fix belongs in `kit/text3d.ts`); Chrome's GPU 2D canvas differs per page load (`--disable-accelerated-2d-canvas` belongs in the renderer's `launch()`); relaunch the browser on a page retry. A next-round job: every film would then need a full render.
2. **Lyric kit refinements:** `holdToCut` should not hold a line whose place is the same on both sides of a cut; `wholeByFirst` should wait while an older line is strong on the same scroll. No. 15 in 9:16 at 77.63-77.87 and 165.20-165.40 prints two lines over each other (the builder's trade). No. 08's `scrim` opt-in is not applied.
3. **Translations written by builders, unread by a native speaker:** Nos. 05, 10, 12, 17, and No. 02's mask label; No. 18's Chinese thesis weight; No. 18's Japanese thesis has one word order on the stand (誰かが / どこかで / 造れば) and another on the plate (どこかで 誰かが 造れば).
4. **Pictures left:** No. 17's 9:16 hooks (the cameras need re-centring); No. 16's 9:16 lantern slides; No. 04's timing ("do" at 62.10-62.40 over the chorus's "Call"). Nos. 01, 03, 06, 07 and 09 were not touched this round.
5. **The release log:** every `FAIL` and `note gate` line of `out/queue/rolling.log` from line 461 on needs reading when the queue ends. No. 18's textfit did not finish for its builder (stopped after 26 minutes): read its jobs' gate lines.
6. **After the releases:** "After round 6: retire the Dropbox copy" in `round6.md` (the user approved it; not started).

## 2026-12-09 04:54 UTC, round 6 (superseded)

Rules and plan: `round6.md`. The user asked on 2026-12-08 to keep going until the week's usage is spent (all models 62% and Fable 2% at the start; the week ends 2026-12-12 16:00 UTC). Rounds 4 and 5 are released in all three languages; trailer, hero and tiles are at r11. Running from the start: Fable builders for Nos. 19, 18, 17, 16, 15, 14, 13 and the lyric kit (branches `mv9-NN`, `mv9-kit`), and the Opus agent `r6-hygiene` (the failed ja jobs 444 and 448, No. 04's green fault, the sable-mini tile, storage). Nothing of round 6 is merged until the lander's entry appears above this one. If the session died: read each record's RESUME HERE for a `Gated head` newer than main, and land with `out/queue/merge.sh`.

**r6-hygiene (Opus, 2026-12-09 04:57-06:45 UTC).** (1) Jobs 444 (15 ja, 16:9) and 448 (11 ja, 9:16) failed on the splice's timestamp check, not on the masters: `render.ts` joins its workers' segments with a plain concat, which leaves a 10- or 20-tick step at each seam, and two seams inside one rendered piece added up to 20 ticks, past the check's 16, where the piece met the old master again. `patchfilm.py` now remuxes every rendered piece onto the master's 512-tick grid with `setts` (`3f2aff4cd`; packets and decoded frames unchanged), so the next queue can't hit it. Requeued from that commit as lines 459 (`15 ja`) and 460 (`11 ja`), ranges copied to `15-3f2aff4c.txt` and `11-3f2aff4c.txt`, daemon with `LANES=1`: 459 released lead-into-gold ja r4 at 06:40 (both splices clean, no faults, both masters answer 200); 460 released sable-mini ja r4 at 08:06 (the 9:16 piece that broke job 448 had the same seam steps, at packets 347 and 694, and was regridded; no faults; both masters answer 200). The daemon was stopped after it (queue empty). (2) No. 04's `147.667-147.733 green` is the chess computer's CRT powering on pure green with the room's lights (frames before, at and after, both aspects, all languages; the fault pass's re-render kept it), and No. 03's `199.233 flick` (ja 9:16) is the peak of a designed light swell that sits on the same frames in every language and aspect: both are in `faults-designed.tsv` (`4c609d09e`), and a rescan of the masters reports no sure rows. No. 14 zh-Hans (job 445) did end released (prompt-critical r4, second pass); the first pass's render log was overwritten by the second, so its cause is unknown. `patchrelease.sh` now keeps a failed full render's log as `logs/NN-WxH.fail-HHMMSS.log`. (3) The sable-mini tile: `previews.py` renders dur + 0.6 s, so 76.8 s + 4.0 s crossed the cut at 80.367 s. `previews.json` now says 70.5 s for 3.8 s, inside the shot 70.167-76.133 s with no cut in any language (`c7d36ff51`), and the note is in `docs/progress/trailer.md`, so r12 makes this tile. (4) Storage: 64 GiB free at the start. Removed 120 superseded masters (122 with the two below) from `out/release/mv` (48.5 GiB; every film, language and aspect keeps its newest master by `masters.py`, and nothing else in those folders was removed; the list is in `out/queue/r6-hygiene-removed-masters.txt`), job 444's intermediates, the finished worktrees `wt-rolling-444-ja`, `wt-rolling-448-ja` and `wt-r5-i18n` (clean, at commits on main), and `out/queue/queue11/stale` (1.1 GB, r8's set-aside plates). `out` went from 257 GB to 205 GB and free space to 115 GiB. Later it read 282 GiB, from something outside this work. Kept: `out/trailer/{plates,shots}` and the `trailer11-*` masters (r12's baseline, which the trailer queue clears itself), `out/trailer/site/r2` and `r4` (not fully in the Dropbox archive), `out/i18n` (the language sites and clean masters are inputs), `out/review`, `out/scenes`, `wt-rolling-commit` (the daemon's and siteflush's tree), and every archive. Outside the project and untouched, the largest folders are CoreSimulator devices (279 GB), `~/Library/Containers` (298 GB), `~/.android/avd` (116 GB) and `~/.codex` (107 GB); nothing shows how much of the drop since 2026-11-25 they hold. After 460, the superseded 11 ja and 15 ja bases went too (122 masters in all). Free space read 537 GiB at 08:10, and most of that came from outside this work. **Left:** nothing from r6-hygiene. The cause of job 445's first render failure is unknown (its log is lost; the next one will be kept).

**Director's state at 2026-12-09 06:50 UTC (all models 78%, Fable 34%).** Wave 1 has reported; nothing of round 6 is merged yet. Gated heads (each branch also carries its record commit): No. 19 `23afb04a3`, No. 18 `c221239e9`, No. 17 `f395a9cc6`, No. 16 `c5a7bf8f5`, No. 15 `c444a457c`, No. 14 `7513bef21`, No. 13 `af1c4ad71`, the lyric kit `f4aab370b` (branch `mv9-kit`, options off by default: `holdToCut`, `wholeByFirst`, `echoHoldsSwap`, `scrim`, and the pen fix; opt-in lines and ranges in `kit.md` on that branch). Running: wave 2 (Nos. 12, 11, 10, 08, 05, 04, 02), a second run on No. 17 (`r6-17b`: the kit's `holdToCut`, the black intro close shots, the 9:16 hooks), `r6-kitopt` (the kit options on in Nos. 13 and 15, on their branches), and `r6-hygiene`. Next: second runs on Nos. 16 and 18 as slots free, then the Opus lander (land `mv9-kit` first, then each film's newest `Gated head` from its record; No. 08's `scrim` opt-in is left for a later run).

**Director's state at 2026-12-09 07:47 UTC (all models about 87%; the user's cap is 95%).** Nothing of round 6 is merged yet. Newest gated heads, which replace the list below: No. 19 `23afb04a3`; No. 18 `c221239e9` (second run `r6-18b` running); No. 17 `f71c3c533` (second run done: the kit merged, `holdToCut` on, `pinHudPen` removed, the intro's S4 lit, the far hooks); No. 16 `c5a7bf8f5` (`r6-16b` running); No. 15 `cf998982c` (kit merged, `wholeByFirst` on; in 9:16 at 77.63-77.87 and 165.20-165.40 two lines print over each other, a trade the agent kept); No. 14 `7513bef21`; No. 13 `34d80e555` (kit merged, `echoHoldsSwap` and `holdToCut` on in CHORUS); No. 12 `d99b72d3f`; No. 11 `971355e6b`; No. 10 `482124913` (`r6-10b` running); No. 08 `2a4642f28`; No. 05 `4c319c10e` (`r6-05b` running); No. 04 `800d75d42`; No. 02 running (`r6-02`); the kit `f4aab370b`. Each record's `Gated head:` and `changed:` lines are the truth. For the lander: land `mv9-kit` first; rescan the English word lists of Nos. 05, 10, 12 and 17 (new strings, with ja and zh-Hans written by the builders and unread by a native speaker); No. 04's green at 147.667-147.733 is the chess computer's screen (designed, into `faults-designed.tsv` if `r6-hygiene` has not put it there); Nos. 01, 03, 06, 07, 09 were not touched this round.

## 2026-11-26 02:55 UTC, round 5: the lander (superseded)

**State at 02:55 UTC 2026-11-26.** The director's model budget ran out; the Opus lander `r5-lander` closed these jobs:

- **No. 17, every frame a pure function of film time** (agent `r5-17-determinism`, record `docs/progress/mv/sweep10/17.md`): gated `ceb302f79`, branch head `2b5675fe0` (the record), merged as `a41eb0ede` with `out/queue/merge.sh`. The only render-to-render difference was the lyric backer's rim (4-6 px, at most 10 levels), because the kit's `tubeWord` leaves `lineCap`/`lineJoin` round on the HUD context; `pinHudPen` (in `src/cinema/heroes/ld-night.ts`) fixes it. `changed:` adds no range. The lander's own check: tsc clean; 95.667 s and 143.3 s at 480x270 from two page loads (two servers, opposite order) have the same md5. The drift check's 3,806-frame patch in job 420 ja was the old ja master's error sections, not randomness (see below).
- **Fault pass, empty list** (`debcc5dca`): `faultscan.py --ranges` printed one empty line when no row was sure, so `faultfix.sh` saw a list and called `patchfilm.py` with none (job 420 ja: `FAIL no ranges`). Now a master with no sure fault logs `ok no faults`.
- **No. 17's designed moments** (`9da9143f1`): the sign strikes at 71.933-71.967, 95.667, 143.300-143.367 and 188.933-189.067 s are in `tools/mvqa/faults-designed.tsv`, the flick-cell row now says the flicker is a hash of id and film time; the 82.3-83.53 and the strike ranges were removed from `out/queue/faults/ladder-in-the-dark-en-*.txt` (both files are empty now).
- **Error lines the fault scan missed** (`dad513fd8`): No. 17's ja master of 2026-11-22 carried "section hook2: Array buffer allocation failed" (and v1, v2, hook3) in red over frozen sections from about 54 to 208 s, and `faultscan.py` had called it clean. The drift check of a patch job samples every 4 s outside its ranges against the old master, so it catches an old master's error section, but not one in a full render or inside a newly rendered range. `tools/mvqa/errscan.py` samples the line's band (`#FF3B2F` at 60,80, `src/cinema/song.ts`) every 2 s; `faultfix.sh` now adds its rows (type `error`, sure) to every release's scan, so the fault re-render takes them. A scan of every newest master (114) with it (`out/review/mv10/faults/errscan/`) found **no master with the line**. The first pass flagged eight masters, all designed red in the picture (No. 03's chatbot tag in all six, No. 09's ON AIR sign, No. 10's red panel behind GALVANIC NIGHT). The filters added for them (`c49d755e9`, `9cdeff8c6`, `886aefdae`) measure how much of the box the red fills on the band's left part and require the red to start at the left edge; the known error frames still score 0.18-0.22 against a limit of 0.35.
- **Queue:** lines 421 (19 en) and 422 (18 en) released; every unstarted line moved to `a41eb0ede`, ranges files copied. Line 423 (17 en) was held by the director's note `rolling.state/423-en.done`; the lander moved it to `a41eb0ede` by hand and deleted the note in one command (02:47); it started at once with `17-a41eb0ed.txt` (= `17-44129d8b.txt`). `merge.sh` was called without `17` so it appended no duplicate line. Line 442 (17 ja zh-Hans) is at `a41eb0ede`.
- **After the queue:** `out/queue/queue15-after.sh` (tracked `tools/trailer/queue15-after.sh`, started 02:32, log `out/queue/queue15-after.log`): waits for an empty queue in every language, notes `.failed` lines, then trailer r11 + hero + tiles (`out/queue/queue15-trailer.sh`, `RELEASE=0` first, released only if that pass is clean but for the hero's and tiles' own fallbacks), then the review kit; exits on `done`, `FAIL` or after 72 h. Rollback after r11: `TRAILER_REV = 'r10'`, `HERO_REV = 'r10'` and a site deploy.

**Open:** items 2-6 of round 4's list below; item 1 is closed (No. 17's neon was never random).


## 2026-11-26, round 5, language text (r5-i18n)

The 13 failing language gates of the last releases (`rolling.log`, "released anyway (GATE=warn)"; reports `out/i18n/audit/<lang>/<video>/report.json`), each named and sorted. Reruns of the gate on the branch (`--cheap`, both aspects) are in `out/i18n/audit-r5/`.

| Film | Lang | The failing item | Fixed or left | Why |
|---|---|---|---|---|
| 18 shut-it-down | ja | 16:9 thesis (v1 ≈32-34 s): が, 造, れ, ば inked 4-7 px past the card picture's top and bottom (`a-pics.ts › stuntPlan`); plus ろ！ past a card's canvas (`heroes/sd-cards-picture.ts:252`) | thesis fixed; ろ！ left | the thesis was sized by a capital H; a CJK line now moves or shrinks only when its ink would leave the picture. ろ！ is handoff item 8 (the user's call) |
| 18 shut-it-down | zh-Hans | the same thesis: 造, 出, 它; plus 它！ (`sd-cards-picture.ts:252`) | thesis fixed; 它！ left | as ja |
| 13 first-try | zh-Hans | ！ past its canvas by ~31 px (`heroes/ft-chorus.ts:1054`) | left | handoff item 8 (the user's call) |
| 11 sable-mini | ja, zh-Hans | five strings "with no translation" (PACKET TIMING, {n}% OF THE BIG RUN ({n}), normal training variance, loss, * side effect: cures Alzheimer’s) | fixed (list) | stale English list: those strings left the film in round 4 and their replacements are translated; rescanned (`film-strings --scan --rescan`), `--missing` 0, gate passes |
| 10 sixteen-hours | ja, zh-Hans | two strings "with no translation" (IT COULD HAVE SOLVED IT…, GPUs ON LINE {n}) | already fixed on main | round 4's 884624719 rescanned the list; the gate passes |
| 05 ice-cream | ja, zh-Hans | "re" / "retu" left in English (aside 123) | left | false alarm: the code panel caught mid-typing; code stays English on purpose (item 8) |
| 04 go-hard | ja, zh-Hans | the source line "src: OpenAI & Hugging Face statement, Jul 2026" in English (v1 56) | left | item 8: whether a source line stays English is the user's call |
| 02 and-yet | ja, zh-Hans | 大きさ / 設計, 大小 / 构造 cross a drawn border by 7-8 px (`andyet/sections/v2-paper.ts:149`) | left | item 8 (the user's call)  Closed later: the full rerun passes, the labels no longer cross |

No. 02's round 4 shots: the English list rescanned (THE HUMAN-GODS now seen drawn, outro 186 s), `--missing` 0 in both languages. The mask label (人間の神々, 人类之神) sits whole inside its tag with room to spare in both aspects (quarter-size frames at 186.5 in 16:9 and 188 in 9:16); the wording still wants a native reader. The gate's full rerun of No. 02 on the branch finished and passes in ja and zh-Hans with nothing reported (`out/i18n/audit-r5/<lang>/andyet-3d/report.json`: 0 fails, 0 overflow, 0 missing; 5 and 3 warnings, notes only): the v2-paper labels no longer cross their border, so that item is closed.

Checked on screen: No. 18's thesis at 33.2 and 33.9 s in 16:9 (誰かが / どこかで / 造れば and 若有人 / 不论在哪 / 造出它 whole, no stroke cut at the picture's edges) and at 33.2 in 9:16 (unchanged: 9:16 letters the thesis in seat space). Seen in passing: zh-Hans 哪 in the thesis's middle band reads as a solid blob at card resolution (too many strokes for the seats); not a gate item, left.

Landed as aa0c0a20c (merge.sh with no film numbers: it appends an `en` line per number, and no English output changed). requeue moved the unstarted ja/zh-Hans lines 441 (18), 448 (11), 457 (02) and 449 (10) to aa0c0a20c; No. 18 has no ranges file (renders in full), and Nos. 02 and 11 changed only translator lists, which the films don't draw, so no ranges were added. No. 18's ja and zh-Hans gates will still list the known ろ！ / 它！ item.

No rewording: no ja or zh-Hans string changed. Left for the user: the item 8 list (ろ！/它！, first-try ！, go-hard's source line; and-yet's labels are closed, see above), and a native reader for No. 02's mask label.

## 2026-11-25 21:30 UTC, round 4

**State at 01:25 UTC 2026-11-26 (the lander):** all 15 builders' heads (and the second heads of 05, 10, 14, 17, 18) merged; with the director's 01, 04, 12, 19 every film's round 4 is on main `44129d8b6`; none held. Queued lines 421-458: every film en (19 to 01), then ja and zh-Hans, patches from `out/queue/ranges/NN-44129d8b.txt`, full renders for 14, 18, 19; the daemon is up with two lanes (pid 36899). Job 420 (No. 17 en and ja) is released. Check with `bash tools/mvqa/rolling.sh status` and the `FAIL` / `note gate` lines of `out/queue/rolling.log`; then trailer r11, the tiles and the review kit, never beside the queue.

The user, 2026-11-25: keep hill climbing, "as flawless and perfect and triple AAA film quality in every single way", the whole Fable week on the highest-value work. Rules: [round4.md](round4.md). The week (all models and Fable) resets 2026-11-28 16:00 UTC.

**Usage:** 21:20 UTC all models 43%, Fable 7%. After 16 of the 19 critics (21:40): all models 56%, Fable 31%. At 22:55, with eleven builders an hour in: 67% and 52%. At 23:25, four builders landed: 73% and 64%. A builder run (150-175 tool calls, about 370k tokens) costs about 3.2% of the Fable week, so the week holds one run for each of the 19 films and no second runs. So a critic costs about 1.4% of the Fable week, and 1% of Fable still costs about 0.54% of all models: the all-models bucket has room for the Fable week only if Opus work stays small.

**State found:** round 3 live in en, ja and zh-Hans for all 19 (queue 192 done, 0 failed); the daemon down; trailer r10 packaged, not released (released by this session at 21:33: `out/queue/queue14-trailer.log`); 78 GB free disk (186 superseded masters and the old `fallback/` and `prev-films/` copies removed: 97 GB; the newest master of every film, language and aspect kept).

**What the critics found** (`out/review/mv10/critic4/NN.md`; each starts with a regression check of round 3's fixes):

| No. | verdict /10 | runs | the change that would lift it most |
|---|---|---|---|
| 01 | 7 | 2 | the last shot: the Earth's lights as points through the push, hold on the lit night side |
| 02 | 6.5 | 2 | the floating faces as carved masks of one material, a lit room for the 25 s last shot |
| 03 | 8 | 1 | the actor's stage (166.0-169.7) in the film's contour-line material |
| 04 | 6.5 | 2 | a 9:16 read-along pass that puts every line on dark; the chorus echo set apart |
| 05 | 6 | 2 | grade the white cone close-ups down to the aisle's exposure |
| 06 | 7 | 1 | light the bridge's Earth side (175-193) as the photographed miniature the hill is |
| 07 | 7 | 1 | light the billionaire's library from its own window |
| 08 | 6.5 | 2 | the forge as a lit room, 92-116, whole in 9:16 |
| 09 | 7 | 1 | the hostess's first close-up (16.3-18.6) in her own set, the rule card whole in 9:16 |
| 10 | 6.5 | 2 | "but I won't" as a refusal you can see in all three choruses |
| 11 | 7 | 2 | 9:16: every lyric and label off the phone's bezel, the Jobs header and the slip |
| 12 | 7 | 1 | chorus 1's aerial (94.9-103.9) printed with the main sheet's ink work |
| 13 | 7 | 1 | the lyric card's hand-offs round the chorus; the lamp on low through 103.9-110.3 |
| 14 | 7 | 2 | the cutaway model up close as a real museum miniature |
| 15 | 7 | 1 | every page turn a real one (no black page at 18.2-18.5, the shade easing off) |
| 16 | 6 | 1 | re-render the faulted spans; then the white veil off the crooner in the finale |
| 17 | 4 | 2 | **stop-ship:** verse 1 shipped frozen under a red error line (en and ja) |
| 18 | 6 | 2 | the crowd as people from the stands' distance |
| 19 | 7 | 1 | re-render the faulted frames; the unclaimed rows 7-12 |

**A new class of defect: faults in the released masters that no gate caught.** No. 17 en and ja: verse 1 (57.47-68.67, both aspects) is a frozen picture under "section v1: Array buffer allocation failed" (the page ran out of memory mid-render and drew its error card). No. 16 en: the picture freezes at 23.30-25.93 and 178.87-180.50 (16:9), black frames at 95.30 (9:16). No. 19 en: two black frames at 279.23 (16:9), green blocks at 180.40 (9:16), single-frame exposure flicks. Three answers, all running:
- **Hotfix:** job 419, `17 e8273fb7 en ja` with `out/queue/ranges/17-e8273fb7.txt` = `57.0-69.0`, daemon up with `GATE=warn LANES=1 WORKERS=2`. Look at 58, 62 and 67 s in both aspects of the new masters before trusting it.
- **`r4-faults` (Opus):** `tools/mvqa/faultscan.py` (black, flick, green, frozen), a scan of all 114 newest masters into `out/review/mv10/faults/README.md`, per-master fault lists that the next patch job re-renders, and the scan as a step of every release.
- **`r4-strict` (Opus, worktree `out/wt-r4-strict`):** a section error at any time fails a strict render and retries on a fresh page, so an error card can never ship; a real missing material patch too.
- Builder 17's first item is the cause: `NeonSign.build` through `Figure.bend` allocating per frame.

**Builders (Fable, names `mv10r4-NN`, about 150-170 tool calls, the critic's list in order, then its lift):** started 21:25-21:50: 07, 12, 10, 14, 05, 19, 01, 04, 16, 18, 17; 23:10-23:30, as the first four landed: 08, 02, 11, 15, 13, 09, 06, 03 (the last four with about 130 tool calls). The Mac ran at load 200-500 with 13-15 builders: a patch render took 4.5 s a frame. Films with "2 runs": the first builder takes the defect list; when it reports, send it the lift by message at once (its cache is warm) unless its context is spent, then start a fresh one from its record.

**Language text gates that failed in round 3's releases, given to the film's builder:** 10 zh-Hans (two drawn strings without a translation), 05 ja/zh (an English string, aside 123), 04 ja/zh (the source line at v1 56), 02 ja/zh (two words cross a drawn border in `v2-paper.ts:149`).

**From 23:30 the Opus lander `r4-lander` merges, logs under "Round 4, landed" below, queues each film once (en first, then ja and zh-Hans) and restarts the daemon with two lanes.** Landed by the director before that: No. 17's memory fix `2f405a241` -> `913339d95` (the page held 12.4 GB of array buffers at load, Chrome's limit is about 12.65 GB; now 164 MB, frames identical), No. 01 -> `7a3acec85`, No. 12 -> `88fdb5370`, No. 19 -> `14d12378a`, No. 04 -> `71015f323` (with the lyric kit's `parens` opt-in, off by default). On main too: `r4-strict` (`00733dbc2`, `3cb9e302c`: a section error or a missing patch fails a strict render, with three retries on a fresh browser), `r4-faults`' scanner and pipeline step (`77f82bf09`, `3bcdede34`), and `deploy-staged.py` sized from wrangler's own upload time (`2c0feb191`: under load it had shrunk to one file a stage and held the deploy lock for 90 minutes). The first hotfix of No. 17 (job 419, the old code) fixed 63-68 s but still shows the error line at 58 s in English; job 420 (`17 <main> en ja`, ranges 56.5-69.0, from the memory fix) is the real one.

**If this session stops:** each record's RESUME HERE and `Gated head` line say where a builder stopped. An Opus session merges every gated head newer than main (`bash out/queue/merge.sh <sha> "<msg>" NN`), waits for `r4-faults` and `r4-strict` to be on main, then queues every film `NN <main> en` first and `ja zh-Hans` after (`GATE=warn LANES=2 WORKERS=3 bash tools/mvqa/rolling.sh start`), then trailer r11, tiles, `python3 tools/offline/review-kit.py`.

### Round 4, landed

The lander `r4-lander` (Opus). Each line: time UTC, No., gated head -> main, the changes (from the record), what was not run, what was looked at. Gates as the record states; nothing re-run by the lander beyond `merge.sh`'s tsc.
- 23:35 No. 05: `0e69432d7` -> `1c3ff9fe1` (merged through `merge.sh`; a later push in `out/wt-director` rebased the merge into linear commits, the files equal the branch's). The frost slogan's letters as frost and clear of the shelf lights (`&frostfill=0`, `&frostplace=0`), a clean frosted door for the last slogan (`&endfrost=0`), the tags, 9:16's glitch-word framing. Not run: a release render. Looked at: `r5/slogan_0043.400_16x9_top-before.jpg`, better (letters off the light bars). A second builder (`mv10r4-05b`) is on the branch.
- 23:36 No. 14: `2b0ebd3d7` (record `9e62e862b`) -> `11499cb91`. Nine defect fixes behind `&fix11=0`: the hall's tubes strike 3 s sooner, the WORSE stamp clear, the gauge's numeral, the capped flash, the curse cards' words held to the cut, RODS IN turns on "eight", 9:16's chart and slips. Not run: a release render. Looked at: `pair-r4-0001.000-169.jpg`, better (the opening no longer near-black).
- 23:38 No. 10: `55df547d2` -> `d7472bb41`. The critic's defects: the plug shot's hold, the first sung line, "That I don't need" low and clear of the glyph light-writing, the printer and card shots; the two zh/ja strings. Not run: a release render. Looked at: `r4-need-l-before-91.4-after-91.4.jpg`, better (the line off the glyphs). A second builder (`mv10r4-10b`) is on the branch.
- 23:40 No. 07: `c499d6872` (record `393219750`) -> `95b1cd551`. The library lit from its own window (a gobo'd warm spot, `WINDOW_KEY`), the coda's young man off the door, the tally's first close-up held 22 frames, 9:16's WON'T IT... inked on the letter's paper. Not run: a release render. Looked at: `r4/v-pair-t-lib.jpg`, better (a window pool on the floor, the figure grounded).
- 23:40 No. 16: `5f2ce8c3e` (record `0c01ae92f`) -> `a84dbcbbd`. The crooner lit, not fogged, in the final (face halation 0.25), the cloth's weave; the released master's freezes and black frames are render faults (12.3-12.8, 23.0-26.2, 95.0-96.8, 178.5-180.8 are in `changed:` to re-render). Not run: a release render. Looked at: `r4-veil-0178.900-169-before-after.jpg`, a little clearer, the face calm.
- 23:44 No. 18: `76a7cbd5b` (record `96f4c8ea9`) -> `dfa2f2b73`. 9:16's DIES!, the quarter's grid, the strobe at 57.2, the finish banner (16:9 reads SMARTER alone; the director looked at the pair and accepted it), the robot line's word gaps and the disputes' flip, 9:16's echo aerials, 16:9's chorus 2 echo. Not run: a release render. Looked at: nothing more (the director's pair). A second builder (`mv10r4-18b`) is on the branch.
- 23:44 No. 17: `11d067ef9` (record `787ee52c0`) -> `feae97c44`. The 9:16 opening's lamp, hook 2's first card (16:9), hook 2's lights-return shot (9:16), the 'race' card (16:9); the stop-ship memory fix was already on main. The release must still re-render 56.5-69.0 unless job 420 fixed it. Not run: a release render. Looked at: `r4/i2/pair-2-5.png`, fine (the lamp lit, nothing else moved). A second builder (`mv10r4-17b`) is on the branch.
- 00:11 No. 06: `5f5747f81` (record `09978441b`) -> `efa7e68df`. The bridge's Earth side (175-193) lit as the photographed miniature, the bridge's cut and first line's place, the opening's star and sky, the aisle's light and read-along, v1 D's first frames, the birds part, the roof chillers' shadows (`TOWN_KEY.roof`). Not run: a release render. Looked at: `r4/full-town-crop.jpg` (after), a lit miniature town, the line readable.
- 00:22 No. 05 (second builder): `66edcf683` (record `28a259d25`) -> `3340dc089`. The cone tower's close-ups graded down to the aisle's exposure (a5a3a48fc), the last shot holds 176.3-177.93. `merge.sh` stopped on conflicts in `05.md`, `ch-v23.ts`, `chorus.ts`: only because the first head had landed as rebased copies; main's versions were byte-identical to the first head `0e69432d7`, so the branch's versions were taken (verified equal to `28a259d25`), tsc clean, pushed by hand. Not run: a release render. Looked at: `coldcone_0032.300_9x16_left-before.jpg`, much better (the cone no longer blown white).
- 00:22 No. 10 (second builder): `91a3c9cb7` (record `9daabfffe`) -> `38cc4beaf`. "but I won't" as a refusal you can see, the same picture in all three choruses (ch1 91.7-99.7, ch2 168.5-174.85, the final 211.8-217.95). Not run: a release render. Looked at: `r4b-refuse-ch1-p-96.100-before-after.jpg`, better (the Q.E.D. sign framed and held off, the line readable).
- 00:24 No. 13: `b5d34eb9b` (record `53836be07`) -> `658adc5e4`. The chorus's card goes with its shot (the cut into each verse waits for it), 9:16's odds and search keep a lit room with the lamp on low (103.9-110.6), 16:9's v2 last three shots keep a clean place for the card (74.5-81.3). No independent gater ran. Not run: a release render. Looked at: `v2card-79.000-before-after.jpg`, better (the card on clean paper, no tear over it).
- 00:30 No. 09: `74e12b51e` (record `e8f26e830`; last code `142ccae07`) -> `d93160a29`. The hostess's first close-up (16.0-21.0) in her own set before a gold curtain with the rule card whole in 9:16, the third card (86.5-90.4), the aside (16:9), 9:16's band, far shot and 61.4-63.6. Not run: a release render. Looked at: `09-r4-close-017.200-916-before-after.jpg`, better (a lit set instead of black, the face calm).
- 00:31 No. 02: `aa4bab0ea` (record `65705314b`) -> `112f626f2`. The human masks carved (154.04-173.85), the read-along off the figures, the sum's lower row on the wide only, the critic's defects. The builder stopped at its budget: the ja and zh-Hans text audits are unfinished (the release's language gate warns). Not run: a release render. Looked at: `r4-pair-156.4.jpg`, better (the line above the figure, not across its chest).
- 00:31 No. 03: `d6218768c` (record `8bd8f2b92`) -> `b33e3e792`. Rows 1-6 and 7a: the actor's stage (166-170) in the film's contour-line material, the tags (en ja zh-Hans), 9:16's tower keep-out and the groove line's pool, 16:9's face shade pool under "every number". Not run: a release render. Looked at: `r4/stage/pair-w.jpg`, better (the actor drawn in contour lines like the rest).
- 00:33 No. 17 (second builder): `e59260785` (record `2f4f72b6d`) -> `f51042eda`. AAA gaps 1-3: one night across the film (960c02a50), the six lit rooms behind wet glass (`WINDOW_LOOK`), the closing NOTICE's own lamp (`NOTICE_LAMP`); gaps 4 and 5 not started. Not run: a release render. Looked at: `r4b/a2/pair-w-0199.000.png`, better (rain beads on the panes, the rooms unchanged).
- 00:34 No. 14 (second builder): `738a08887` (record `3e8826005`) -> `57e8e409e`. The cutaway model up close as a museum miniature (machined graphite cut face, 1cdfbe136), 9:16's counter tubes out of the dial's close frames (109.6-116.5, 253.3-257.5; `&line11=0`). Not run: a release render. Looked at: `pair-r4m-0130.000-169.jpg`, a little richer (warm sparks, finer surface), the lyric card unchanged.
- 00:36 No. 18 (second builder): `fe14254e8` (record `c86da6408`) -> `a6be0ea93`. The crowd from the stands' distance reads as people (`FAR_FOLK`, `&sdfar=0`): sculpted far fans in place of cards, in the aerials. Not run: a release render. Looked at: `r4b-crowd-59.5-before.png` / `-after.png` at 480 px each: no change visible at that size, nothing worse (the builder's 1:1 crops carry the difference).
- 00:41 No. 08: `1a9182412` (record `06c3b1adb`) -> `a6548e427`. Items 1-6 and critic rows 7 and 10: the forge as a lit room (86.3-118.3, whole in 9:16), the opening (0-8.7), 9:16's frame foot darkened under the read-along. Not run: a release render. Looked at: `out/wt-mv9-08/out/review/mv10/08/r4/room_pair169_0099.000.jpg` (the builder kept its pairs in its worktree), better (the room lit warm, the back wall and floor read).
- 00:42 No. 15: `39b2e47ef` (record `2c2ef2cf9`) -> `3688e62b0`. Items 1-3: every page turn's shade (no black page), the town's shadows, seven read-along cards placed off the printed type. Not run: ja/zh text audits (no string changed), a release render. Looked at: `r4-ribbons-before-16.jpg` over `r4-ribbons-after-16.jpg` at 960 px: the cards moved off the type, nothing worse.
- 00:44 No. 11: `ede642e29` (record `737b71158`) -> `7e0397aea`. Changes 17-24: 9:16's seats (every lyric off the slip and the bezel), the pocket's cloth, typing on the suggestion strip, the dropped letter, the cut to "Hi.", the 16:9 cure line, the orb's kick, the sent message's slide. Not run: a release render. Looked at: `r5/pair-seat-155.000s-9x16.jpg`, better (the line on dark beside the slip, not across it).

**Every film's round 4 is on main; no head was held.** Open for the next pass (the director, 2026-11-26 00:45):
1. No. 17's neon flickers at random in each render: its frames are not deterministic. The two No. 17 English fault lists dated 23:43 UTC came from job 420's own scan and include those flickers (`FAIL ... faults left after a re-render` in `out/queue/rolling.log`).
2. No. 02 at 59.5 s differs by 1/255 in 2 pixels on one page load in three.
3. No. 10's "Q.E.D." sign has no plain-English gloss.
4. No. 13's echo "(First try!)" and No. 15's see-through ribbon need a lyric-kit change.
5. The ja and zh-Hans label for No. 02's masks ("人間の神々", "人类之神") has not been read by a native speaker.
6. Most builders did not run text audits, collide or clips: the release log's gate notes (`note gate ... failed`, `FAIL`) are the list.

## 2026-11-21 04:10 UTC, round 3

**State at 14:50 UTC (the lander's wrap):** main `38fa84bc5` and later. Every film's round 3 work is merged: 01, 02, 04-19 with second passes (third on 14, 16, 18, 19; a graphics pass on 02; 3b on 03); no gated head is waiting, no merge was held, no builder port is up. **English is live on the films site for all 19** at the round's last heads (daemon jobs 374-392, 07:29-14:46, none failed, no gate notes): 01 easy-call r15, 02 and-yet r18, 03 grown-not-crafted r13, 04 go-hard r11, 05 ice-cream r15, 06 correct-nest r14, 07 hopes-and-copes r15, 08 point-a-stick r16, 09 could-a-superintelligence-do-that r13, 10 sixteen-hours r15, 11 sable-mini r15, 12 the-world-doesnt-end-when-you-die r15, 13 first-try r16, 14 prompt-critical r15, 15 lead-into-gold r14, 16 i-dont-want-to-be-alarmist r15, 17 ladder-in-the-dark r15, 18 shut-it-down r15, 19 where-theres-life r15. The catalog for each is on main; the site was last deployed at 13:39 from `7c0fe9043` (through No. 07/08), so 06, 05, 04, 03, 02, 01 reach the site on `siteflush.sh`'s next deploy (at most every 3 h; it keeps running while the ja/zh jobs do). **Queued now (daemon up, `GATE=warn LANES=2`):** ja and zh-Hans of 17, 16, 12, 09, 08, 01 (lines 393-398, at `4eb4527a0`, which predates some later merges of 16, 09, 08, 01: re-queue those six at the newest main if their language text must match the English). Every other film's ja/zh is still at its older rev: queue `NN <main> ja zh-Hans` lines when wanted. **What each record says is left:** the `RESUME HERE` / "Next" block of `NN.md` (01: c8, c9, c5, c12 then the critic's AAA list; 02: a warm key on the cast human; 04: "Left, ranked"; 06: "Next (ranked)"; 07: AAA gap 2, the library; 08: AAA 2, the codex pieces' falloff from the fire; 09: final G's aside over the logo, the hostess's first close-up; 17: "Next (a fresh builder starts here)"; the others' RESUME HERE). Offline review kit refreshed at the wrap. Storage at the wrap: 80 superseded English masters (35.2 GB in 40 `out/release/mv/patch-*` folders that nothing in git names; the newest master of every film and aspect kept, and every folder a record cites kept) and 340 uncited critic3 scratch frames (69 MB) removed; `out` 291 GB to 258 GB, free disk 208 to 241 GiB.

**15:00 UTC (the closing operator):** `siteflush.sh` stopped by `out/queue/siteflush.stop` at 14:52 and restarted (`bash tools/mvqa/siteflush.sh start`, new pid 5049, the deploy lock kept) so its deploy came forward: **the site is live from `2ac317639` at 14:56**, every catalog rev of the 19 films is in the live bundle (the same set as main's `src/content/catalog.ts`), and all 38 English masters on iabied-films answer 200. **Queued:** ja and zh-Hans of every film: 17 (running), 16, 12, 09, 08, 01 at `258b0675` (lines 393-398), then 19, 18, 15, 14, 13, 11, 10, 07, 06, 05, 04, 03, 02 at `2ac317639` (lines 399-411; the daemon counts 136 lines). The caps: each language is its own Pages project at 9,457 files (cap 19,900), so 19 jobs of about 474 files fit even before the jobs archive superseded revs (`filmroom.py --lang`); the English site, 14,768, is untouched by them.

The user, 04:00 UTC: use the whole Fable allotment before the plan resets (2026-11-21 16:00 UTC), on the highest-value work, every music video "as flawless and as triple AAA high quality as possible", later films first, tokens used efficiently. The round's rules: [round3.md](round3.md).

**Usage:** the plan is Ultra now: no 5-hour window, only the week. At 04:02 UTC: all models 24%, Fable 0%. At 04:10, six minutes after 20 agents started: all models 27%, Fable 7%. So the Fable week lasts about two hours with 20 agents, not twelve: spend it on design only, and give gating, merging and releases to Opus agents.

**State found at 04:02:** main `8ebb733e0` (code as `09d43e597` plus release commits). Round 2's window E never merged: branches ahead of main were 01 (4 commits), 04 (8), 06 (2), 09 (1), 11 (4), 14 (4), 16 (7), 17 (4), 18 (10), 19 (3), `mv10-look` (3), some with uncommitted edits in their worktrees. The release daemon was down since a reboot (queue: 104 lines, 134 done, 0 failed; 18 zh-Hans was mid-job; ja/zh of 16, 17, 08, 01, 09, 12 unstarted, all at `09d43e597`). The render browser's cache (`~/Library/Caches/ms-playwright`) was gone; a builder reinstalled it at 04:09 with the repo's documented step (`npx playwright-core install --no-shell chromium`).

**Running since 04:06 UTC, all Fable 5.2:**
- Builders `mv10r3-NN` for 19, 18, 17, 16, 15, 14, 13, 12, 11, 10: land the branch, then lifts from the record, about 150 tool calls each. Each prompt names the land job and the first lifts.
- The look lead `mv10r3-look`: land its 3 commits, then `kit/env.ts` (a per-film environment for reflections), the hollow out-of-focus tubes, a coating on `addGlass`, halation and grain judged.
- Critics `crit3-NN` for 19 to 11 (read-only, the newest English masters, both aspects): `out/review/mv10/critic3/NN.md`, two lists (defects, the AAA gap).

**Next, as slots free:** a critic for 10; Opus landers for the branch work on 01, 04, 06, 09; second Fable builders on the later films from each critic's list; first lifts this round for 09 to 01 as the Fable week allows.

**Releases:** the daemon stays down while ten builders share the GPU. When the builders thin out: move every merged film's `en` line ahead of the ja/zh block, then `GATE=warn LANES=2 WORKERS=3 bash tools/mvqa/rolling.sh start` and `bash tools/mvqa/watch-queue.sh` in the background. Renders cost no usage and run on after the Fable week ends.

**If this session stops (the Fable week ends and a Fable director cannot switch model):** an Opus session reads each branch's record (`git show origin/mv9-NN:docs/progress/mv/sweep10/NN.md`, the `Gated head` line), merges every gated head newer than main with `bash out/queue/merge.sh <sha> "<msg>" NN`, looks at one pair per head in `out/review/mv10/NN/`, starts the daemon as above, then trailer r10, tiles, `python3 tools/offline/review-kit.py`.

### Round 3, landed

All 19 critics reported by 05:12 UTC (`out/review/mv10/critic3/NN.md`, frames beside each). Fable at 05:19: 55% (all models 52%). The director looked at one or two pairs per head before each merge.

- 04:49, No. 12 `12ddf73a8` -> main `24e1523be`: the lithograph plate and the atlas as photographed sheets (`?wdplate=0`, `?wdatlas=0`), hand-wiped bokashi (`?wdbok=0`), critic defects 1 to 4 (the 9:16 atlas lyric on the table, the white flash at 81.4 as a dissolve, the smoke's wisp, the name-tag caption with "Smarter"). changed 0-64, 75-271, 295-303.2. Not run: `--live` textfit, ja/zh frames of the moved 9:16 row, collide. Second builder `mv10r3-12b`: the factory set, verse 2 and the coda, defects 5-10.
- 05:04, No. 10 `83c2bbce8` -> main `9cdce9c11`: the hall at night (`&hall10=0`), the locks reframed, the readout in focus as its tag lands, the dial clear of the plate. changed all. Trailer: `r-chips`, `r-hours`, `r-tunnel`, `hours` changed. Left: the engineers and the control room's light, hands, critic rows b, e, f (the 16-word caption under a second at 150.8, the 0.3% readout covered at 241.2, the horn vanishing at 123.73).
- 05:11, No. 18 `60c68ce57` -> main `9bbd5a7d2`: the wides' key and falloff with the crowd under the scoreboard at 27 and 23 of 255 (`&sdwide=0`), fans as people (`&sdfolk=0`; the director looked at 145.5 and kept them), the first close-up without comb edges (`&sdclose=0`, about 4x dearer on 13.1-16.5). changed all. Second builder `mv10r3-18b`: the card messages that don't read, held cards, the finale's light, haze.
- 05:12, No. 17 `7e014c2a3` -> main `6c41fd8bf`: the wet roof (`&roofwet=0`), critic defects 1, 2, 3, 5 (the 9:16 hook cameras keep the climber, v1's last card off his legs, the scientist lit before the cut, Rich! strikes once). Second builder `mv10r3-17b`: the tubes (`out/review/mv10/17/tube-look-patch.py`, never applied), the ring reveal, defects 4, 6, 7.
- 05:15, No. 15 `982e37019` -> main `8413de919`: cut card with thickness (`?card=0`), critic defects 1 to 5, the zh-Hans principles card. changed all. Second builder `mv10r3-15b`: the Great Ring map, the book in black, light through leaves.
- 05:16, No. 19 `75f181958` -> main `0e02b7198`: the linen's relief (`&wllinen=0`), critic defects 1 to 4 (no white disc on the gold IF, the farm's exit, the 9:16 band, colour kept in far figures; #4 partial in 9:16). Trailer: `c-rest`. Second builder `mv10r3-19b`: the needle macro, the verse closes' raking light, defects 4 (9:16), 5, 6.
- 05:18, No. 11 `941aec99a` -> main `e65669f14`: the pocket fill, the lap shot's bed (`?mnlap=0`), the late banner (`?mnlate=0`), an overcast sky behind the towers (`?mncity=0`), the cure shot grounded (`?mncure=0`). The builder saw only the critic's first pass. Second builder `mv10r3-11b`: the critic's final top five ("I made it", the 0.6 s card, the thumb's touch, "877 phones tapped", the echo "mini").
- 05:23, No. 16 `e40f89048` -> main `256078da9`: real shadows as the default with none on a face (`?alshadow=0`), the official's and the millionaire's faces lit (`?alface=0`), critic defects 1, 2, 3, 4, 6, 7 (a content edit: the hand-wash holds, the newspaper insert is out, `PAGE.show`). The director's note: the lit office wall at 120.5-124.3 ends in hard edges. Second builder `mv10r3-16b`: the finale fire, the Titanic at night, the wall, defect 5, cloth.
- 05:24, No. 14 `365ee1616` -> main `2a0d284a8`: the grounding steered per shot, label plates as engraved metal with real screws (`&plate10=0`), the film curve on the nixie closes, critic rows 1 and 5. Trailer: 243.4. Open: qa-contact at 53.74. Second builder `mv10r3-14b`: the white-out caption at 79.6, the elbowless arm at 234, the clipped nixie digits, the explosion, the wides' light.
- Lander (Opus, from 05:35, main `e37cdca46` with 13 and the kit's `echoWithLead` merged by the director): merges a head when its builder's port closes or it has sat 45 minutes; one pair looked at per head at 960 px.
- 05:43, No. 04 `905ee5579` (gated `f5ceb0b1c` + record) -> main `3c13b982a`: round 2's look, the critic's defects (HARD's echoes, the break opens on the macro, the 9:16 map after BILLIONS, the vault lyric at x 0.46), the promotion's bloom capped (`PROMO_BLOOM_CAP`), the book card 0.65 s sooner, the bridge's gold line swing (`MID_DETOUR_X`). Trailer: `in 186.0`. Looked at: the vault pair (16:9).
- 05:44, No. 06 `04345319b` (gated `0531aebff` + record) -> main `8c7299efa`: the star field landed, critic defects 1-5, 7, 8 (the opening seen from its first second, no blink at the v1 match cut 37.77, the outro one eased push 229-234 `AB_PUSH`, ch3's clicks soft). Looked at: the opening pair (9:16).
- 05:48, No. 12 `ab49d0162` (second builder `mv10r3-12b`, gated `92760f24e` + record) -> main `e605978d4`: the works as a print seen close (`?wdworks=0`), the mind and the coda as sheets (`?wdmind=0`, `?wdcoda=0`), the key block's impression on wide key lines (`?wdkey=0`), critic defects 5, 7, 8. Looked at: the end card pair at 297.2 (16:9).
- 05:48, No. 03 `be8998a93` (gated `9a80e8e99` + record) -> main `7cc353bc1`: the fresh critic's defects (drop3's repeats take the row in place, the reveal's rim, the intro crane at shot B's lens, lyric shade pools in v2 and the bridge mask, the outro lamp out on the last strike, NOT lit in the tunnel, NUMBERS VISIBLE, READ BY A HUMAN, the readouts' shadow). Looked at: the IT TALKS pair at 42.4 (9:16).
- 05:49, No. 02 `2021f1077` (gated `95b7f35e7` + record) -> main `91922e56d`: critic3 defects 1-5 and 8 (each 'Said the ...-god' tag under its own taunt via the kit's `echoWithLead`, the slam3 insert framed higher in 16:9). Looked at: the 300 FT card pair at 63.2 (9:16).
- 05:57, No. 05 `f087fe819` (gated `58708d878` + record) -> main `bdcbfccf4`: critic defects 1-6 and 9 (the frost slogan whole in every chorus, the bear fat's contact shadow, the 16:9 read-along clear of the ch3 plaque's punchline, the dive's glossy aisle floor, the chorus slate on a dark card, the tiger's close-up eyes with a round black pupil), 7 in part, 8 open; the shared look tried and left off. Looked at: the tiger eyes pair at 61.6 (16:9).
- 06:00, No. 07 `2fdb948d8` (gated `5dd52d3cc`; after it only the record and EDIT.md) -> main `cf5c0df59`: the critic's defects (the team walks on at a steady pace and halts `TEAM_HALT`, v4 C's 16:9 read-along on the apron, the button chord's glow over 0.4 s `BUTTON_VEIL`, the verdict presses fall over several frames `D_SLAM`), the collide run owed since round 1. Looked at: the HUMANITY shelf pair at 91.9 (9:16).
- 05:59: No. 06's builder came back (port 5506 up, a new gated head `57818f3ea`: the unsung words read before they light, `NEEDLE_BURN`); its `en` line is held (`# held 05:59`) until the port closes, then that head merges.
- 06:01, No. 09 `87c991eed` (the record names the branch tip as gated: the fixes in `38af6fce2`, the newsprint band's second pass after it) -> main `cc47cf941`: critic defects 1-9 and 13 (the S12 caption off the hostess's face in 16:9, her key light, the band under 'Far too hard for any computer' stronger and taller). Looked at: the newspaper pair at 135.8 (16:9).
- 06:08, No. 08 `b0421f32a` (gated `8d0a26564` + record) -> main `e2aaaf143`: nine critic fixes (9:16 lyrics off faces and bodies in br1, pre P9, ch2 B and final C; chorus 1's first line lands on 'stick'; the smith's frosted hand reads as a hand) and the forge's hearth as the key; a pull-back trial reverted. Looked at: the forge crop (16:9).
- 06:31, No. 11 `22720ad0e` (second builder `mv10r3-11b`, gated `b2327037f` + record) -> main `eb3afac14`: the critic's top five ('I made it' with its own place, size and hold; the file card readable; the pill says '877 people tapped this'; the echo '(mini)' stays under SABLE-MINI via `echoWithLead`; the typing thumb touches the glass) and the cure shot keyed by the orb's lilac light. Looked at: the cure pair at 154.5 (16:9).
- 06:33, No. 18 `8313d9e47` (second builder `mv10r3-18b`, gated `4a186b3db` + record) -> main `1b956b0f4`: the card messages read (`2ec206439`), the finale from above as a night stadium (`NIGHT_BOWL`, `&sdnight=0`) and the hold's unevenness. Looked at: the night bowl at 181 (16:9).
- 06:37, No. 10 `94a51ea1d` (second builder `mv10r3-10b`, gated `0253fdf3a` + record) -> main `650248387`: the 'if I get loose' caption holds, the timer hand's real skin and buttoned cuff, the guard's horn swings (123.73), the engineers lit, the streams along the racks drawn as light. Looked at: the engineers/printer pair at 46.6 (9:16).
- 06:38, No. 01 `169945669` (gated `1935141e3` + record) -> main `47e983652`: the critic's defects (pre2's route tags fade over the sea's title block, dark ink on pale 9:16 skies in pre1 and v2, the ja gauge's singular YEAR, ch3's entry whiteout at a third, the 9:16 line after the fall waits, the when shot frames DESTINATION and STATUS after the whip). Looked at: the board pair at 57.6 (9:16).
- 06:44, No. 13 `42294dd15` (second builder, gated `0d4a90031` + record) -> main `ed5b60014`: fixes 7-11 (v2's space shot as the bridge's woodcut, 9:16's CRASH shot frames the page alone, the TRIES close holds 0.6 s, S8's 16:9 framings keep the card, HIJACKED pressed by the wooden stamp) and lift 5, the tape deck's keys as moulded cream plastic. Looked at: the deck keys pair at 41.0 (16:9).
- 06:45, No. 14 `60578b97c` (second builder `mv10r3-14b`, gated `8f1faddff`; after it the record and EDIT.md) -> main `ec00d081e`: the line stays on the engraved label through the blink white, the nixie pushes rest with all five tubes in frame, the drop as an event in a room (BOOM in build.ts), the hall wide's balance. Looked at: the BOOM pair at 183.6 (16:9).
- 06:47, No. 06 `537426a32` (second builder, gated `80da93622` + record; unmerged heads since 05:59, so merged at 45 minutes with its port still up) -> main `70dda945b`: the unsung words read before they light (`NEEDLE_BURN`), the oval at 198.4 (`G_SKY`), the two climbs part to their own sides (`PART_OPEN`), the birds on the ledge each stand their own way (`FLOCK_VARY`), v2's gas giant lit from one side with a terminator (`GIANT_LOOK`). Looked at: the gas giant pair (16:9).
- 06:48, No. 04 `26dd7b272` (second pass, gated `86d002607` + record; unmerged heads since 06:04, port still up) -> main `2a9b5d36d`: the chorus board's squares as lacquered padauk and ebony veneer, a stitched leather border with gilt letters (`ghrail=0`), the vault as brushed steel plate with seams and bolts, a 9:16 band under the read-along over the pawn crowd. Looked at: the vault sheet (9:16). Its `en` line is held (`# held 06:48`) while the builder runs.
- 06:51, No. 16 `9c9462cf5` (second builder `mv10r3-16b`; the record gates `4a65b7419`, the commit carrying it) -> main `532b829e9`: the finale's fire as rows of tongues and its light, the Titanic at night with a ship under its lights, the office wall's lamp pool (the hard edges at 120.5-124.3), critic #5 (the 9:16 outro card off the crooner), ch1's one calm push on the tiny type. Looked at: the wall pair at 122.8 (9:16).
- 06:55, No. 19 `8f30f0d65` (second builder `mv10r3-19b`, gated `83579e795` + record) -> main `f73d057d2`: the needle macro as real embroidery (`MACRO_LOOK`), the verse closes' raking lamps, the critic's rows 4-6 (the 9:16 band; the stitched people keep their dye). Looked at: the 'Live well' pair at 196.0 (16:9).
- 06:57, No. 17 `6cbf9e2e7` (second builder `mv10r3-17b`, gated `ecf6fef0e` + record) -> main `8f50bd62c`: lift 3, a lit tube as a lens sees it and the light on its backing (`TUBE_LOOK`), the ring's reveal lights its own air, critic 3's defects 6 and 7. Looked at: the ring reveal strip (16:9).
- 07:06, No. 15 `0016d616d` (second builder `mv10r3-15b`, gated `8112ba5dc` + record) -> main `186ee4900`: the book has a room and the Great Ring is lit as the page it is (`ROOM`), standing folds let light through (`CARD_THRU`, `?thru=0`), the critic's small defects (the engineer's stamp as wide as its print); the flash meter's worst is 2.0 a second. Looked at: the keynote pair at 134.0 (9:16).
- 07:06, No. 04 `e828c73b7` (gated `412948dd7` + record; the builder's port closed) -> main `2aa708a67`: the AI AGENTS plate folds shut before the push cuts it (16:9). Looked at: the plate strip (16:9). Its `en` line is released at `2aa708a67`; No. 06's was released at `8f50bd62c` when its port closed at 06:57.
- 07:09, No. 09 `42be385cd` (second builder, gated `2d9988b40` + record) -> main `df673e0b5`: the punchline's sheeted prizes lit as the stage's secret, the bell jar's lights-down as one spot, small 9:16 asides moved into the dark (the wink, the sign-off). Looked at: the aside pair at 175.0 (9:16).
- 07:14, No. 05 `55f4ebeb1` (second builder, gated `3675fd42f` + record) -> main `47e6374a7`: the frost on the freezer door glass as real frost (`ICE` in `ic-aisle.ts`, fern crystals), the letters' contrast measured. Looked at: the ice pair at 87.7 (9:16).
- 07:15, No. 07 `5c58580f5` (second builder, gated `eb84c496a` + record) -> main `400adcb38`: chorus C's rack to the glass (`RACK_C_AP`), intro E's 'The hopes!' over the dark desk (`HOPES_P`), the patter's NO printed on the letters (`NO_ON_LETTERS`), v3 B's board whole in 9:16 (`BOARD_X_P`), v4 A's orrery arrives in focus (`A_LOW_FOCUS`). Looked at: the orrery pair at 68.4 (9:16).
- 07:17, No. 08 `0cf0703e5` (second builder, gated `9bf585e60` + record) -> main `ba6cc8f1a`: 'A stick!' in the sky in 9:16 too (`&r3laughv=0`), ch1's pre-roll, critic rows 10-12 (the temple folds flat instead of vanishing `&r3temple=0`, the banner), br2 F's chatbot card inside the 9:16 frame. Looked at: the temple pair (16:9).
- 07:19, No. 02 `79a030ab8` (second builder, gated `f016905a6` + record) -> main `e74e05d98`: critic defects 2/9, 3, 6, 11-14 (the outro's human masks warm as they peer in, a graduated shade under 16:9's Moon lyric, the Steer line high on the bare map paper, the smallpox footnote types with its line and holds, 16:9's tiger wide holds the whole mask). Looked at: the tiger pair at 36.3 (16:9).
- 07:24, No. 01 `80e3b43c8` (second builder, gated `9cfd41d63` + record) -> main `3c7493308`: the board's light (`BOARD_KEY`, `&boardkey=0`; key 1.25 to 0.52, the hall's halo and washers dimmed) and the mechanism in the flap close-ups (`FLAP_MECH`, `&flapmech=0`). Looked at: the flap close-up at 45.2 (16:9).
- 07:27, No. 18 `db705ecf9` (third builder, gated `6a2f64dc5` + record) -> main `4bcb275d9`: the 9:16 bridge's jobs shot holds one half at a time (`HALVES_P`, `&sdhalf=0`), the words stay whole under the uneven hold (`HELD.dy`, `HELD.pitch`), the bicker's reply reads (NO, YOU / ARE! in two-card strips, ja and zh too). Looked at: the bicker sheet (9:16, three languages).
- 07:29, No. 17: record only (round 3's gate finished) -> main `4eb4527a0`.
- 07:29: **the release daemon started** (`GATE=warn LANES=2 WORKERS=3`, pid in `out/queue/rolling.pid`), with `site-defer` and `siteflush.sh` (pid 67742) so a site deploy carries several jobs; films site 14,864 files (the jobs archive superseded revs as they go). Queue: every unstarted line commented `# moved 07:29` and re-appended, English first 19 to 01 at `4eb4527a0`, then ja/zh-Hans of 17, 16, 12, 09, 08, 01; 18 zh-Hans (line 348, from `09d43e59`) resumed in place. Held for builders still up: 19, 16, 14 (`# held 07:29`). The Mac's sleep assertions are held (PreventSystemSleep 1).
- 08:11, No. 19 `b1f94b55b` (third builder, gated `464991242` + record) -> main `0c2846f2a`: the picture lamps throw a pool down the cloth before sunrise (`ROW_POOL` in wl-light), no holes where laid fills nearly meet (`LAID_MEND` in wl-stitch). Looked at: the pool pair at 243.0 (16:9, in the builder's worktree). Its `en` line released in place (line 374) at `0c2846f2a`.
- 08:45, No. 14 `b4f4fd20d` (third builder, gated `591f218bd` + record) -> main `e40a999fc`: v2's opening wide as a night room from its first frame (`ROOM_WIDE`, `&wide10=0`), the curse lamps pool their warm light on the panel (`ROOM_WIDE.spill`); a D4 try not kept. Looked at: the reactor pair at 119.0 (16:9, in the builder's worktree). Its `en` line released in place (line 379).
- 08:56, No. 16 `f7157be30` (third builder, gated `4341b5418` + record and EDIT.md) -> main `a360f9f06`: the cloth (wool, satin and the dinner shirt read as cloth, `PEOPLE_CLOTH`, `?alcloth=0`; folds on the arms' piece only, none breaks a sleeve's outline). Looked at: the crooner pair at 197.0 (16:9). Its `en` line released in place (line 377). Every builder's port is now closed; no line is held.
- 08:57-09:44: the daemon released No. 18 en (`shut-it-down` r15) and No. 17 en (`ladder-in-the-dark` r15); no gate notes, no FAIL.
- 10:03, No. 02 `7e1fc8530` (a graphics builder from 09:40, gated `a34221018` + record; its `en` line was held 09:46-10:03) -> main `1e5d250a2`: the human piece as cast metal of the gods' set (`CAST` in pieces-human.ts, `?cast=0`), the moon mist stands behind the tiger too (`MIST.tiger`, 35.6-37.16, `?tmist=0`). Looked at: the board and cast-human frames (16:9). Its `en` line released in place (line 391).
- 10:17, No. 03 `083adf88e` (round 3b builder, 08:55-10:16; the record gates the commit carrying it) -> main `258b06759`: the code hangs on a slab of the film's smoked glass (`CODE_GLASS`, `?codeglass=0`), the typewriter's 'Stop.' page in macro (`STOP_MACRO`, `?stopmacro=0`); textfit 190/0. Looked at: the code-card clip strip (16:9). Its `en` line (390) was unstarted and moved to `258b06759`.

### Round 3, held

- No. 06's `en` line (`# held 05:59` in `rolling.txt`): its builder was still up, and at 06:47 the director asked to hold it until `r3-patchfix` reports on `patch cn-room not found` / `patch cn-glass not found` (the brass room and glass dome may be silently off since the shared look batch). If no word by 08:15 UTC the daemon starts without it. 06:57: `r3-patchfix` reported a false alarm (the warning comes from the text audit's dry-run compile on an empty shader, `tools/mvqa/textaudit-page.ts` compileUniforms; render pages of main `70dda945b` were clean at 40 times), so the hold for the audit is lifted; the line stays held only while No. 06's builder runs.
- (Done 07:29.) The daemon: the director asked not to start it before 07:30, and to wait for `r3-patchfix`'s sha (merged first, so the `en` lines sit at a main with the fix) or 08:15 UTC. With the all-clear at 06:57 it starts at 07:30 (or earlier only if no builder of 10-19 is up and it is past 07:30).

**Still on their first run at 05:25:** No. 13 (Fable), the look lead (Fable, `kit/env.ts`), and Opus builders with their critics' defect lists on 01 (plus its lacquer), 02, 03, 04 (plus round 2's eight commits), 05, 06 (plus the star field), 07, 08, 09; an Opus kit builder (`mv9-kit`: an opt-in `echoWithLead` so No. 02's "said the tiger-god" tags and No. 11's echo "mini" sit with their own lines). Wanted next on Fable if the week allows: 13b, 10b.

**Kit wishes from builders (not started):** No. 15: the scroll opaque on the cut frame, drop the wipe hairline, end-of-line moves in the kit. No. 14: the empty lyric strip after a cut (53.2). No. 11: textfit against the soft scrim (the 112.3 row).

**Releases are held** so each film renders once: its `en` line sits at the end of `out/queue/rolling.txt` and moves to each new merge. Start the daemon when the second builders have landed.

## 2026-11-11 03:30 UTC, round 2 on a second account

The user switched accounts at about 03:10 UTC ("Great limits have been hit please continue"), so the Fable budget is back. **Usage at 03:25 UTC:** 5-hour window 3% (resets 08:10 UTC), weekly all models 0%, weekly Fable 1% (both reset 2026-11-15 07:00 UTC). At 03:32, six minutes after ten builders started: window 22%, weekly 3%, Fable 6%.

**Round 1 is on main for every film except 09, 12 and 15** (and 02's second commit, which failed its gate). Agents from the old account are not reachable: every builder starts fresh from its record with the prompt pattern at the foot of this file, plus "round 2; lift 1 is on main; `git merge origin/mv9-base` first; follow Late starters; one named lift".

**Window A, started 03:26 UTC, all on Fable 5.2** (names `mv10b-NN`; each has one lift it can gate in about 25 minutes, pushes as it verifies, and keeps RESUME HERE true):
- `mv10b-look`: the ambient occlusion faults (out-of-focus pieces near the lens, slits between fingers), then a bloom cap, halation and grain judged, a coating on `addGlass`.
- `mv10b-12` (first sweep 10 builder): the print as a real woodblock print on paper, film-wide.
- `mv10b-15` (first sweep 10 builder): the pop-up book as real card under a lamp.
- `mv10b-09`: finish and gate the marquee bulbs (`&qzbulb=0`), then the stage floor.
- `mv10b-02`: fix the tip's two faults (the glint pop near 100.6, the bloom at 140), gate it, then the redwood's grove.
- `mv10b-05`: `dofFill` on the macros, the outro cone's light 170-178, the shared look where clearly better.
- `mv10b-04`: the shared look section by section, the vault's walls, then the pieces up close.
- `mv10b-06`: the rest of the brass step (environment reflections, engraved scale, patina), then the stars.
- `mv10b-18`: the wides (falloff across the stand, laps darker than heads, lamp halos in the sky, the lap cards' speckle).
- `mv10b-11`: the cyan specks at 0-1.9 s, the real skin (`skin: true`), the hand's light, `dofFill` on the pocket drop.

**Window B (from the 08:10 UTC reset):** second lifts for 01, 03, 07, 08, 10, 13, 14, 16, 17, 19 from their records' RESUME HERE; then third passes on the weakest films. A window with ten builders lasts about 30 minutes, so a week holds about four Fable windows per account.

**When the Fable week is used up again:** Opus only gates, merges and releases (gate gaps on merged lifts: ja/zh text audits, collide, lyric contrast), then trailer r10 (`tools/trailer/edit5.json`: No. 10's five shots, No. 12, No. 02's `c-fire`, any 01/08/17 shots), tiles, the review kit, the ja/zh strings in 15, 18, 10, 11.

**The director's part:** look at one pair per gated head at small size, `merge.sh <sha> "<msg>" NN`, move the film's `en` line ahead of the ja/zh block, log it under "Landed (round 2)" here. Queue at 03:30: No. 16 en r14 live, No. 10 en rendering, then 17, 08, 01 en, then ja/zh for 17 films. Backstop `iabied-mv9-backstop-w1` armed for 08:22 UTC.
- **23:20 UTC, window E open (reset 23:10 UTC; the usage meter can't be read from this session: "no current sign-in", so the limit notice is the only signal).** Fresh builders from the records instead of resumes (names `mv10c-NN`, Fable 5.2, one lift each, small contexts): 18 (the crowd under the scoreboard), 06 (the star field, then brass with `capLight`), 16 (shadows: no shadow across a face in a close), 11 (the pocket fill), 04, 14, 17, 19 (gate the commits ahead of main). Next as they report: 01, 09, 15, 05, the look lead, then next lifts for 02, 03, 13, 10, 07, 08, 12. Backstop 04:28 UTC; waiter 04:11:30 UTC.
- **18:25 UTC, window D hit its limit about ten minutes after it opened.** All 20 resumed agents (contexts of 100-160k tokens, cold cache) were cut off before any reported; nothing new was gated. Some pushed small steps first (04 `dc5804f57`, look `bcfdbd9a6`, base merges). **Lesson: don't resume big-context agents after a reset: start fresh builders from the records, about eight at a time.** Releases: No. 10 en went live (r14, 19:51 UTC). No. 19 ja rendered twice (jobs 316 and 336, r2 and r3): the queue move at 18:15 re-appended a line the daemon had already started. **The move must skip any line the log shows as started.**
- **18:15 UTC, window D open** (reset 18:10 UTC; usage at 18:13: window 7%, weekly 1%, weekly Fable 2%: the week's counters are near zero again). Resumed by message, all Fable 5.2: look, 04, 14, 17, 19, 11, 18, 05, 16, 01, 06, 15, 09 (cut off mid-lift), then next lifts for 02, 03, 13, 10, 07, 08, 12. Backstop 23:22 UTC, waiter 23:11:30 UTC.
- **18:15 UTC, No. 10** `2f7a21aa8` (tip `76b37759e`) -> main `09d43e597`: the lens fill film-wide (`FILM_LOOK.dofFill: 1`, `&fill10=0`): the light trails behind the plate camera (224-229) are soft bands, no longer eight thin copies; the timer hand grounded (`HAND_LOOK = { aoAngle: 0.4 }`, `&hand10=0`, 19.5-22.6); changed all; trailer shots `r-hours` and `hours` change; not run: rendered text audit, ja/zh, collide; left: the black hall behind the tripod (`filmToe: 0.5` helped in a probe), the other hands at full size.
- **13:48 UTC, window C at its limit (RESUME HERE at the 18:10 UTC reset).** Still at work or cut off: look (No. 09's `ao` reach on macros, then No. 01's navy lacquer), 04, 14, 10, 17, 19, 11, 18 (the crowd fix), 05, 16, 01, 06, 15, 09. Finished: 02, 03, 13. At the reset: resume each by message; tell 06 (brass, `aniso` 0.2-0.3 with cap 1.2) and 02 (big type) about `capLight` (not sent yet); 03 and 13 owe their ungated checks (9:16 clip, textaudit, collide, ja/zh).
- **13:48 UTC, No. 13** `2b687e303` -> main `1b23a816c`: v3's rules wides keep the lamp's warm paper under the AI's glow (`RULES_LIGHT` in `sections/v3.ts`, `&v3warm=0`); changed 110.3-117.3; builder-gated; not run: textfit, textaudit, collide, ja/zh; left: `filmToe` and `aoWidth` on the verses, pressed stamps, the choruses' black desk.
- **13:48 UTC, No. 03** `3f27b033a` -> main `1945120b9`: the "not crafted" plaque is thick smoked glass, etched letters, edges that catch the light (`PLAQUE` in `sections/chorus-grown.ts`, `?plaque=0`); changed 44.78-48.33, 59.82-62.90, 116.04-119.49, 130.97-134.05, 175.50-178.93, 190.24-193.20; not run: a 9:16 clip, textaudit, collide; the film curve tried on the chorus and not kept; left: wet strands, the write shot and theatre.
- **13:48 UTC, No. 02** `2c04165e9` (tip `c53f0ed61`) -> main `66c006762`: the redwood alone in black stands against a moonlit mist bank (37.16-38.47; `MIST` in `sections/v1.ts`, `heroes/ay-moonmist.ts`, `?mist=0`); left: the same mist at 62.06-65.48, the tiger and scorpion close-ups; wish: a kit helper giving a section the lyric block's screen rows.
- **13:40 UTC, look** `0d9312c99` (tip `2e9151724`) -> main `63238ae52`: `capLight(material, cap)`, a bloom cap for one material (1.2 for polished metal mirroring a hot light); nothing calls it yet.
- 04:15 UTC, No. 05 `3595c23dc` -> main `ca078e4e6`: real lens blur behind the macros (`FILM_LOOK = { dofFill: 1 }` in `look.ts`, laid by every section's setup), the outro cone lit as golden waffle (`CONE_LIGHT` in `sections/outro.ts`, 171.49-175.85); changed all; gate: tsc, textfit 132 measured 0 failing, blank scan clean, flash meter same, two clips watched; not run: `--fitted`, ja/zh audits, collide, campath, 9:16 clips. The shared look was judged twice and left off (`ao` draws each scoop's curl seam dark, `film` burns the cones). Left: music box enamel, freezer glass, soften the scoop seam then retry `ao: 0.5`. Wishes: `ao` should skip narrow designed creases; `film` needs a toe lift for warm mid-darks.
- 04:15 UTC: window A hit 100%. Cut off before a merge: `mv10b-look` (`aoBounce`), `mv10b-12` (3 commits, not gated), `mv10b-09` (lift 1 gated at `0ba57d7d7` but for the text audit), `mv10b-02` (the look fix gated, the grove light started), `mv10b-04` (nothing pushed), `mv10b-18` (the wides' level tuned), `mv10b-11` (real skin on, the hand's light started).
- 08:15 UTC, **window B started** (usage at 08:13: window 2%, resets 13:10 UTC; weekly 14%; Fable 28%). Resumed by message, same agents: look, 12, 09, 02, 04, 18, 11. New Fable builders for second lifts: `mv10b-01`, `mv10b-03`, `mv10b-07`, `mv10b-08`, `mv10b-14`, `mv10b-16`. Next as slots free: 10, 13, 17, 19. Releases since 04:15: No. 10 r13, No. 13 r14, No. 19 r14, No. 17 r14 (en); the queue holds 08, 01, 15, 06, 05 en, then ja/zh for 17 films. Backstop re-armed for 13:22 UTC.
- 08:40 UTC, look `f6ba3c44b` (tip `cd4702d22`) -> main `ab5d54564`: `aoAngle` (the slope a neighbour must rise above before it occludes; default 0.3 inside `ao`, `aoAngle: 0` is the old behaviour): no dark streaks on a hand in focus (the director looked at No. 10's hand at 20.9). The grounding job is closed. `aoBounce` was tried and dropped. Films: No. 10 can drop `HAND_LOOK`; No. 02 its per-shot `ao: 0` at 72.5, 80.2, 107.5; No. 11's hand should try `ao` again; No. 05's scoop seams may already be thinner. Gate: the default path identical at three probes; films with `ao` on look the same at four frames; not run: 9:16 pairs, a clip, timed cost. Next for the lead: No. 05's seam, the `film` toe lift, the bloom cap.
- 08:50 UTC, No. 11 `9157bf3e3` (tip `2c46ddfc0`) -> main `8e30a621a`: the opening's cyan dashes gone (`PHONE_LOOK.band.glint` 1.2 -> 0.15; cyan in 0 of 60 frames), real skin on the hand (nail, cuticle, joint folds); changed 0-204; gate: tsc, textfit 142 measured with 1 failing (the lap shot's row at 112.3, there since round 1), fitted clean, flash and blank clean on both clips; not run: ja/zh audits, collide (it analysed 0 frames), cost. Left: the hand's light (parked as `out/mv10-11/step3-hand-light.patch`), `dofFill` on the pocket drop, the lap shot; try `ao` on the hand again now `aoAngle` is in.
- 08:50 UTC, No. 02 `1f0ad377c` -> main `0a1f3b0bf`: the film curve off in verse 2 and the bridge (`GRADE.film = 0` in `v2.ts`, `bridge.ts`); the glint at 100.57 and the lyric band at 140 are main's picture; changed 0-89, 98-124, 154-210; gate: flash meter same as main (2 jumps, both main's), blank 0, textfit 118/0, fitted 39/0; not run: 9:16 at 100 and 140, text audits, collide. Left: the grove light behind the redwood (in flight), grounding at 24.5, 72.5, 80.2, 107.5.
- 08:50 UTC, No. 09 `0ba57d7d7` (tip `36068beda`) -> main `8498a3f95` (its first sweep 10 lift): the marquee bulbs as hot filament in warm glass, a warm pool on each mount following the chase, tired bulbs waver at 0.3 Hz instead of an 11 Hz blink (`BULB_LOOK` in `heroes/qz-rig.ts`, `&qzbulb=0`); changed all; clear in mid shots, little in wides; gate: tsc, pairs in both aspects, the chase clip (0 transitions, 0 jumps), cost 1.12x, lyric bands unchanged, textfit 0 failing, the text audit identical; not run: ja/zh audits, fitted, collide, blank scan. Left: the shared look (a dark band by V1's cable, lyric band 15% darker: needs the key named), the house floor, haze, velvet sheen. Its ja/zh line was added to the queue.
- 08:58 UTC, No. 12 `58a380fdf` (tip `c0d01fb19`) -> main `aeebc1d56` (its first sweep 10 lift): every print shot reads as a sheet photographed under the bench lamp: paper relief, unprinted flecks (eased on dark inks), the baren's rub, a lamp falloff shared by the margin; fixed to the sheet, no time term (`PHOTO` in `heroes/wd-print.ts`, `?wdphoto=0`); changed 0-131, 170-258, 284-303; gate: tsc, textfit 82/0, fitted 238/0, live ja/zh/en 615/0, lyric slip pixels identical, blank and flash on two clips, no boil, cost 1.0-1.2x; not run: textaudit, 9:16 clips, clips watched (sampled as stills), collide (0 solids). Left: hand-wiped bokashi, the key block's impression, deckle and shadow at the sheet's edge, the margin seam on the blank sheet (0-9 s). Its ja/zh line was added to the queue. Trailer: shot `b-probes` changes again.
- 09:10 UTC, No. 11 step 2 `bbb9a855c` (tip `d114b728c`) -> main `ff17d03c0`: the hand is lit by its room: the screen is its key (lilac on the skin facing the glass), the streetlight a warm rim with a reach, a lower fill, a soft shoulder on the skin's clip; only the hand's pixels change (`GRIP.light` in `heroes/mn-hand.ts`, `?mnhandlight=0`); changed 18-48, 60-66, 76-84, 96-104, 118-126, 150-200; gate: tsc, textfit 142 with the old lap-shot row at 112.3 still failing, fitted 630 clean, flash 0 and blank 0 on the typing clip; not run: ja/zh audits, collide, cost pair, the day shots, 9:16 past 46.75. Left: `dofFill` on the pocket drop, the lap shot.
- 09:20 UTC, look `bf823cbc0` -> main `6e6c1616a`: `aoWidth` (opt-in; creases narrower than that share of the reach draw no line, the wide shading stays; `cin.filmLook = { ao: 0.5, aoWidth: 0.3 }`, per shot `cin.grade.aoWidth`; default 0 = frames identical). The lead's finding: with `aoAngle` No. 05's scoop seam is already a faint trace, so No. 05 can take `ao` now. Next from the lead: `filmToe`, then the bloom cap (`bloomCap` per shot works on No. 02 at 140).
- 09:20 UTC, No. 07 `7c6dd2a19` (tip `bdbe66746`) -> main `5655f07f9`: the blotter is leather (pebbled grain in relief, a polished middle, raised corner pieces, a worn gilt border; `BLOTTER` in `heroes/hc-office.ts`, `?blotter=0`); changed 5.3-20.3, 32.0-41.3, 52.0-55.0, 66.0-68.5, 79.0-116.0, 137.0-167.7 (from the shot table); gate: pairs in both aspects, lyric bands no lighter, blank and flash clean on 98-100, no boil; not run: collide (owed since round 1), text audits, ja/zh frames, a 9:16 clip, cost. Left: `dofFill` in `OFFICE_LOOK`, paper relief and deckle, the coda candle as a point light, wax rims, brass, oiled wood.
- 09:20 UTC, No. 08 `7bce0504a` (tip `68faa153d`) -> main `448c11d50`: the film's own shared look in every section (`FILM_LOOK` in `songs/stick/look.ts`: `ao 0.4`, `aoRadius 0.07`, warm `aoTint`, `contact 0.6`, `film 0.6`, `filmContrast 1.2`; `&look10=0`): the house recipe haloed the tally flags and `film: 1` burned the firelit sand; changed all; gate (the builder's own): tsc, textfit 128/0, fitted 0, lyric contrast not lower, the 36-38 clip clean, cost 1.02x; not run: ja/zh audits, collide, other clips. **Skim the forge (96-134) and the chess board (140-160) in the release.** Left: fire key falloff, ground under Br2's cards, forge rim, embers.
- 09:20 UTC, No. 01: nothing changed. Its second lift (the lacquer mirrors the hall, `?lacquer=1`, `LACQUER_LOOK` in `heroes/ec-lacquer.ts`) is parked off by default on `mv9-01` `3eb15bebe`: at full size the rail went flat navy (the hall's blue rim light colours any bent lacquer face) and a mirrored bulb sat above the lyric. Not merged. Left: the lacquer with the record's fixes, the `film` curve per section, the mind at 166-173.
- 09:28 UTC, look `2381e25ef` -> main `4d021487d`: `filmToe` (opt-in, 0..1; below mid grey the curve's contrast eases toward 1; `cin.filmLook = { film: 0.5, filmToe: 0.6 }`, per shot `cin.grade.filmToe`; default 0 = frames identical). The lead's measure on No. 05's cone at 76.0: most of the burnt look is saturation the curve adds above mid grey, so No. 05's line is `{ film: 0.5, filmContrast: 1.15, filmToe: 0.6 }` (plus `ao: 0.5, aoWidth: 0.3`). Untried on dark sets (No. 04, No. 02's grove). Next from the lead: the bloom cap.
- 09:28 UTC, No. 16: nothing changed (`mv9-16` `74650701f`, not merged). Finding: No. 16 never switched the renderer's shadow maps on, so no `castShadow` light in it throws a shadow. Its second lift (the lab's light with real shadows, `LAB_LIGHT` in `sections/v1-lab.ts`, `&alshadow=1`) is parked: better on the lab wide at 23.5 and the parlour wide at 42, worse at 35 (a shadow over the middle photographer's face) and 47.3 (the hat brim over his eyes). Left: fix those two shots, shadow maps film-wide through `video.ts`, gate.
- 09:28 UTC, No. 18 reported gated `a5862f96d` (tip `dc2a909d2`): the wides' key from the scoreboard end with a falloff along the stands, lamp halos, the crowd shaded at distance. **Held for the director's look:** the crowd under the scoreboard at 7-11 s went from about 30 to about 8 of 255 and the closes are about 10% dimmer (pairs `out/review/mv10/18/r2-8.000-*`, `r2-22.000-*`).
- 09:28 UTC: window B at 95%. Still running when this was written: look (bloom cap), 02 (grove light), 04, 14, 03, 10, 13, 17, 19, 11 (pocket drop). At the 13:10 UTC reset: resume each by message, then start No. 05 on the lead's line above, No. 16 on its two shots, No. 01 on its lacquer fixes, No. 06, No. 15, No. 09 (the shared look per shot with `aoAngle`/`aoWidth`).
- 13:15 UTC: window C started (resets 18:10 UTC; weekly 28%, Fable week 55%). Releases since 09:30: No. 02 r16 en, No. 09 r12 en; No. 12 en rendering. Resumed by message: look, 02, 04, 14, 03, 10, 13, 17, 19, 11, 18 (18 with the crowd fix). Resumed for a next lift: 05 (the lead's line), 16 (its two shadow shots), 01 (lacquer or the `film` curve), 06, 15, 09 (the shared look per shot). Backstop 18:22 UTC.
- 13:20 UTC, look `14eaf978b` -> main `45ace6007`: `bloomCap` (opt-in; a pixel hotter than the cap feeds the bloom as if it were the cap, the picture untouched; `cin.grade.bloomCap = 1.6` on a shot or in `cin.filmLook`; 1.5-2 for hot type and bright cards, 3 and up only catches lamps and glints). Try: No. 02 at 140 (the bridge's type), No. 05's macro glints, any shot where type blooms into the lyric row. Not done: a 9:16 pair. In hand: per material `capLight`, then No. 09's and No. 01's notes.

**Landed (round 2):**
- 04:05 UTC, look `5716386e9` -> main `6cd19a452`: grounding holds near the lens (`aoNear`, part of `ao` and `contact` now; `aoNear: 0` is the old behaviour). A piece or a hand in front of the focus plane no longer goes black (No. 02 at 24.5 and 80.2; the director looked at the three-column pair). Not fixed: a hand in focus keeps dark lines between fingers (the lead is trying an opt-in `aoBounce`). Films with `ao` on and foreground pieces get it on their next render: 04, 05, 07, 13, 14, 15, 16; No. 02 can drop its per-shot switch-offs at 24.5 and 80.2.
- 04:06 UTC, No. 15 `4ca37ba93` (tip `af2043dd8`) -> main `d2ad7de2c`: the pop-up book grounded on every shot (`GROUND_LOOK` in `gd-book.ts`, `?ground=0`); changed all. Gate: tsc, textfit 0 failing, fitted 0 off, flash and blank on one clip, contrast not lower at three scrolls, cost 1.04x; not run: ja/zh audits, textaudit, collide. A modest, clean lift (the director looked at 141.4). Left, ranked: pale core and edge light on cut card, litho grain and ink sheen, light through standing leaves, the gutter and page curl. `15 en` runs ahead of the ja/zh block (lines 159-175 commented `# moved 04:07`).
- 04:08 UTC, No. 06 `b12ad5ca9` (tip `53447ae1f`) -> main `1e0e04237`: the compass's scale as an engraved gilt-brass chapter ring (the clear part; the director looked at the 82 crop), a window and warm bounce in the metal, brushed against polished faces, patina (`ROOM_LOOK` in `cn-compass.ts`, `?cnroom=0`); changed 36-54, 67-78.7, 79.2-100.6, 115-120, 132-166.4, 204.5-229. Gate: tsc, a clip 82-84 clean, lyric boxes within +0.28 luma; not run: language audits, collide, pairs past 150. The shared look was tried and not kept (`film:1` shows nothing; `ao` blackens the small flock at 44). Left: star field depth, grounding on the macros only, nests and heaps. Wish: a per-material bloom cap. `06 en` runs ahead of the ja/zh block.
- **Usage at 04:03 UTC:** window 79%, weekly 11%, weekly Fable 21% (37 minutes, ten builders).

## 2026-11-11 01:15 UTC, backstop director on Opus (window 8)

**Usage at 01:12 UTC:** window 8 0% (resets 06:10 UTC), weekly all models 92%, weekly Fable 100% (resets 2026-11-15 07:00 UTC). So: no new graphics design; Opus only gates, lands and releases.
- **Merged:** No. 17's gated head `9fa5c4aeb` (row 9, the ring's letters from "lab", 137.6-139.6) -> main `fad4df594`. Its `en` line was moved ahead of the ja/zh block (lines 125-139 commented `# moved 01:13`, re-appended after `17 en`).
- **Queue:** the rolling daemon is alive (07 en released 01:12, 03 en rendering at 01:13); siteflush is alive.
- **Gating (Opus agent `mv10-gater2`):** 08 `ef295b688` (card look), 01 `1ef84dcf0` (flaps as real objects), 17's tip `a98dcdbf6` (rain as the lens sees it), in that order; it records gated heads on the branches and does not merge. The director merges each gated head with `merge.sh <sha> "<msg>" NN` and moves its `en` line ahead of ja/zh.
- **Landed 01:44 UTC** (gated by `mv10-gater2`: tsc, textfit 0 failing, blank 0, flash at or under 1.5/s, no boil or pop; collide and ja/zh textaudit not run):
  - No. 08 `7f3190c36` -> `b5da58d81`: the card look (`CARD_LOOK`, `&card=0`); changed 0-92, 134-242. Known: a faint light band on the glued flags at 36.5 (`CARD_LOOK.rim` lowers it).
  - No. 01 `38d82636a` -> `7eeb473bb`: the flaps as real objects (`ec-flapreal.ts`, `?flapreal=0`); changed 0-16, 42-78, 106-138, 182-227. The director looked at the 45.2 pair: deeper gaps, navy ink, a lit hinge pin; a clear lift.
  - No. 17 `10e864786` -> `fdaba06a5`: the rain as a lens sees it (`RAIN_LOOK`, `&rainlens=0`); changed all.
  - Queue: `17 en`, `08 en`, `01 en` run ahead of the ja/zh block (lines 141-156 commented `# moved 01:45`); ja/zh lines for 17, 08, 01 added at the end. Trailer shots from 01/08/17 not checked (trailer r10 is owed for No. 10 anyway).
- **Nothing gateable is left.** The rest needs Fable design (resets 2026-11-15 07:00 UTC): 09's bulbs, 02's tip (failed its gate), 12, 15, and the second passes in each record's RESUME HERE. The queue renders without a session.
- **Not touched (need Fable design):** 09 (bulbs in progress), 02's tip (failed gate), 12, 15.

## 2026-11-10 21:00 UTC, the Fable week is used up

**Usage at 20:56 UTC:** window 7 78%, weekly all models 91%, weekly Fable 100%. Weekly resets 2026-11-15 07:00 UTC. Window 6 (15:02-15:58) went to 100% in 55 minutes with up to 16 agents; window 7's Fable work ran 20:03-20:53. A full window was about 13% of the week and about 26% of the Fable week.

**The director session cannot switch its own model** (`set_session_model` is refused), so after the Fable limit it stops; landing runs on Opus agents (the lander and `mv10-gater`). The user can pick Opus in the model menu to continue in that session.

**Merged in window 6 (all pushed; queued):**
- No. 18 `482e5499c`: cards as coated, bowed stock with a sheen band, a warm key and cool fill per stand (collide not run).
- No. 05 `8c0d68625`: the baked waffle cone. Left: the outro cone light at 170-178 is near black; tubs, glass, enamel.
- No. 04 `05fde04f9`: the choruses in a low key with long shadows, lacquered pieces, contact shadows, the shared look. Left: wood grain, felt, the look in other sections; 9:16 textaudit has 2 HIGH at 22.75-23.88 that predate the pass.
- No. 06 `7111855ed`: the brass instrument's glass dome (`?cnglass=0`). Left: engraved scale, patina, the look recipe.

**Released since then (English):** 11, 14, 05, 02, 06, 07; No. 16 ja and zh-Hans; No. 17 ja was deploying at 20:55. 14 en and 11 en rendered `a1b03664b` and 07 en rendered `7111855ed`, so none of them has its window 6/7 lift yet.

**Landing (Opus, 21:00 on):** see "Landed" below, updated as each merge goes in.

**Built but not gated, on branches** (`mv10-gater` works through 16, 10, 13, 19, 02's tip):
- 16 `58e3b92da`: the parlour's arc as a pool of light (`ROOM_LIGHT` in `b-parlour.ts`, `?allight=0`); tsc, textfit 0 failing, pairs rendered; changed 41.69-71.15, 86.87-116.43.
- 10 `c1b7d2d14`: the shared look film-wide (`FILM_LOOK` in `look.ts`, off on the I7 hand, `&look10=0`); tsc, textfit, six 16:9 pairs clearly better; all five trailer shots change.
- 13 tip `af4473726`, lift at `15c96be15`: the lamp as a key with soft shadows (`heroes/ft-page.ts`), grounding and film curve on lamp-lit shots (`&lamp=0`); tsc and five 16:9 pairs only.
- 19 `9ea07ca26`: thread lustre (`THREAD_LOOK` in `wl-stitch.ts`, `?wlthread=0`); boil unchecked, the hull's ridges are about 3 px apart.
- 02 tip `81f27a994`: the film curve film-wide, grounding on the pale map 98-113. Open: the flash meter on 97.6-101.6 reads 4 jumps against the master's 2; the bridge type at 140 blooms more.
- 17 `a98dcdbf6`: rain streaks, work in progress.
- 01 `1ef84dcf0`: flaps as real objects under one side key (`heroes/ec-flapreal.ts`), not gated.
- 08 `ef295b688`: cut edges that catch the fire, tsc clean, not gated.
- 09 `98776b143`: marquee bulbs, in progress.
- Nos. 12 and 15 had no sweep 10 builder.

**Shared wishes reported:** ambient occlusion blackens out-of-focus pieces near the lens and draws dark slits between fingers (No. 02 at 24.5, 72.5, 80.2, 107.5; No. 10's hand); `collide.mts` should fail when it analyses 0 frames; `render.ts` needs `--audio` for `hopes-3d`; a coating option on `addGlass`; a per-material bloom cap; a measured cost for grounding in `look.md`.

**Records:** each film's own RESUME HERE is `docs/progress/mv/sweep10/NN.md` on branch `mv9-NN` (worktree `out/wt-mv9-NN`); `look.md` on `mv10-look`, `hand.md` on `mv10-hand`.

**Next:** when a session resumes on Opus, gate and merge what is built, nothing new. When Fable budget returns (2026-11-15 07:00 UTC, or another account), resume the film builders from their records, nearest to a gate first.

### Landed

Merged on Opus, 21:01-21:05 UTC (each by `out/queue/merge.sh`, tsc clean, pushed; one before/after pair looked at per film):
- `mv10-look` `438e9c522` -> main `25ad72d99`: the lens fill, opt-in `grade.dofFill` (`cin.filmLook = { dofFill: 1 }`); defaults identical.
- `mv10-hand` `aa922eec6` -> main `d2861d99a`: the real skin as an opt-in (`skin: true` on `RealHand.make/create`); defaults identical.
- No. 14 `a646beb4e` -> `c2bd96c5e`: orange-peel paint and slotted screws (190-204). Pair at 196: calm, the note legible.
- No. 07 `ed3f27f44` -> `c242eb6bf`: grounding and the film curve film-wide, the tighter lamp pool, the cool rim. Pairs at 16.5 and 110: calm, lyric unchanged. Collide not run (no geometry moved).
- No. 03 `754397461` -> `4fb6e184e`: the deep's beams capped, 6 ray-march steps. Looked at the 6-step clip `out/review/mv10/03/clip/burst.mp4` (four consecutive frames and a six-frame strip): calm, no boil. Still not run: 9:16 clips, ja/zh textaudit.
- No. 11 `9b0eebcef` -> `86accde36`: the phone as a product shot. The cyan dashes on the phone's bottom-right corner at 0-1.9 s (16:9) were looked at full size at 0.4 s: a few specks on a moving, out-of-focus edge; a viewer won't notice them at normal size. Fix them in a later pass (`PHONE_LOOK`, `heroes/mn-phone.ts`).
- No. 02 `0832fe144` -> `8f612b229`: the base merge and its record only (pixel-identical). The tip `81f27a994` is with the gater.
- No. 16 `cd88cc02e` (gated by `mv10-gater`) -> `1467a148a`: the parlour's arc as a pool of light (41.69-71.15, 86.87-116.43). Pair at 65.5: calm, lyric legible.
- No. 10 `03102066b` (gated by `mv10-gater`) -> `f1e2b94af`: the shared look film-wide (`FILM_LOOK`). Pairs at 187.5, 3.4, 104.5, 246.6: a clear, calm lift. **Trailer r10 owed:** all five of No. 10's trailer shots change (r-sable 13.0, r-chips 16.75, r-hours 19.95, r-tunnel 37.3, hours 104.0).

- No. 13 `1ea45e146` (gated by `mv10-gater`) -> `4954a3f8c` (21:28): the lamp as a key with soft shadows, grounding and the film curve on lamp-lit shots (changed: all; certainly 0-35.7, 56.6-82.2, 96.9-118, 141.9-144.2). Pairs at 62 and 113.5: calm, lyrics legible. Not run: textaudit, collide, ja/zh, measured lyric contrast. Its `en` line was moved ahead of the ja/zh block (English now 18, 04, 14, 07, 03, 11, 16, 10, 13).

- No. 19 `7b453fe39` (gated by `mv10-gater`) -> `00b3bb053` (21:58): thread lustre (`THREAD_LOOK`); changed every stitched shot, subtle at full frame, no added shimmer measured. Pair at 52.48: calm, the stitch reads. Not run: textaudit, ja/zh, 9:16 clips, measured lyric contrast.
- **No. 02's tip `81f27a994` FAILED its gate and stays on `mv9-02`** (record `ddf54603a`): the film curve adds a one-frame card-glint pop near 100.6 that is not a cut, and the bridge's bloom at 140 reaches the lyric row. Its gated head on main is `0832fe144`.
- **Final English order:** 18, 04, 14, 07, 03, 11, 16, 10, 13, 19; then ja and zh-Hans of 19, 10, 13, 15, 11, 02, 03, 04, 05, 06, 07, 14, 18, 16. `mv10-gater`'s list is closed.

**Queue after the merges (`out/queue/rolling.txt`, one lane, 17 zh-Hans running at 21:05):** English first: 18, 04, 14, 07, 03, 11, 16, 10; then ja and zh-Hans of 19, 10, 13, 15, 11 (lines 77-81 moved to the end), then ja and zh-Hans of 02, 03, 04, 05, 06, 07, 14, 18, 16. The duplicate `05 en` and `06 en` lines (84, 86) are commented: those films' English already rendered `7111855ed`. A later merge's `en` line lands after the ja/zh block: move it ahead (comment it as `# moved …` and re-append the ja/zh lines after it).

## 2026-11-10 10:22 UTC, window 5 at about 80% (RESUME HERE at the 15:00 UTC reset)

**Burn:** the twelve resumed at 10:02; the window was at 49% by 10:13 and 74% by 10:20 (about 4% a minute). Weekly 54% -> 64%, Fable 28% -> 46% so far; a full window is about 14% of the week and 24% of the Fable week. After this window: about 68% weekly, 52% Fable. Two more Fable windows fit (6 and 7); Fable ends with window 7, leaving about 5% of the week for landing on Opus.

**Merged this window (all queued; an unstarted queue line renders the newest main):**
- `mv10-look` batch 1 (`7f76f4405`, code `20a7f08f8`): opt-in grounding (ambient occlusion and contact shadows, reach follows the focus distance) and a filmic tone curve. Recipe: `cin.filmLook = { ao: 0.7, contact: 0.6, film: 1 }` once per film, or `cin.grade.ao = …` per shot; try with `&lookdev=ao:0.7,contact:0.6,film:1`. Mesh films take grounding; shader-only films (easy, grown, world, life) take `film` only. Its soft lights, keyed bloom, halation and grain are in the code but not judged: not for builders until batch 2. Record: `look.md`. Owed by the look lead: 9:16 pairs, a third film, the shimmer clip, timed cost; the re-hash of defaults on `20a7f08f8` was 3 of 5 when it reported (the director read the diff: two unset reaches inside the grounding pass only).
- No. 02 `75f7ec6d1` (`eab081324`): `tapCurve` rises from the running height, the intro hand's finger-led taps. `kit/hand-motion.ts` now belongs to `mv10-hand`.
- No. 11 `413ac5e3f` (`6f8aab2b4`): the void behind the phone is a lit, out-of-focus bedroom. Next: the phone's band, glass edge and camera bump; the hand's screen key; the lap shot's void.
- No. 07 `1c963318a` (`ecf84e375`): sweep 9 rows 4, 5, 7, 8, the ja pen fit, desk light step 1 (small). Next: stronger pool and cool rim, paper relief, leather, wax, brass. Flash meter and collide not yet run on the light.
- No. 14 `fcacab104` (`5b2a30e5d`): the lamps light the panel round them; the OFF thumb. Next: the spill at 38-46 and 150-164 unviewed, painted steel, engraved plates, glass.
- No. 06 `022844ce0` (`6a78ee2cc`): sweep 9's clarity notes, the brass's first look pass (modest). Next: the glass dome, the engraved scale, patina.
- References finished on main (`d95ba94f7`): five shared sections and a short list for all 19 films (film references mostly unopened; the file says so).
- Tooling: `deploy-staged.py`'s chunk ceiling heals (`1373fa332`); uploads were at about 6 MB a minute.

**Merged after this entry was first written (10:22-10:26):**
- No. 05 `35bb7d563` (`f52ee2438`): the scoop's skin (`SCOOP_LOOK` in `heroes/ic-scoop.ts`: spade drag lines, torn crumb, a frosty body, a melt film). Its branch has since gained the baked waffle cone (`a01bfd34e`, not reported gated).
- No. 02 `99bb06ea6` (`a1b03664b`): the board and the wood ring in black lacquer that mirrors the room (`heroes/ay-lacquer.ts`, `godtable.ts`; a planar mirror per sub-frame). Every shot that sees the board changes; the trailer's shot `c-fire` (116.7) sees it. Its base merge (`6fc139ca6`, local) is not gated.

**The window stood at 95% at 10:24** (weekly 67%, Fable 52%), so these were not sent and are window 6's first messages:
- **No. 18** reported a partial gate on `fe170318b` (build `5b9767595`): coated, bowed card stock with a sheen band in the closes (the director looked at 13.5: a clear lift, reads as glossy stock), a warm key and cool fill per stand. Passed tsc, textfit (660, 0 failing), blank, flash, stunt contrast, ja/zh 9:16 at 22.0 and 56.0. Its `textaudit --no-render` hadn't reported. **Merge it when that's clean** (`merge.sh fe170318b "<msg>" 18`, or its newer gated head). Next for it: the evenly lit wides and the crowd.
- **The grounding recipe has not gone to 03 (shader-only: `film` only), 06, 11 or 18.** 02, 04, 05, 07, 14 have it.
- The look lead's record now says the default hashes are identical on `20a7f08f8` and has the 9:16 pair (`16bebbfe2`, on its branch, not merged: merge it with batch 2). Batch 2's first item is the depth of field's ghost copies of out-of-focus objects (seen in No. 05's tubs at 32.3 and No. 11's pocket drop), then a per-film environment with light cards, an opt-in glass option, a per-material bloom cap, then halation and grain.
- `mv10-hand` pushed work in progress (`a6f2e78c3`: the real skin as an opt-in shader: nails, folds, palm lines, relief, scatter). Not gated.
- Branch tips not reported gated: 03 `a96c3aee9` (the deep's beams capped), 04 `01f3d9fa2`, 06 `c471ea2ed` (the glass dome in flight), 07 `aeb7e154e`, 11 `444d441bf`, 14 `790ca0211` (the spill checked at 38-46, 88-91, 150-164: nothing toned).

**Queue at 10:26 (done; one lane):** 16 en deploying (slow line), then 17 en, 19 en, then sweep 10's English: 11, 14, 05, 02, 06, 07, then ja and zh-Hans of 16, 17, 19, 10, 13, 15, 11. `merge.sh` appends a film's `en` line at the very end: when the film already has an unstarted `en` line, comment the new one (line 82 was a second `02 en`); otherwise move it ahead of the ja/zh block.

**Window 6 (15:00 UTC), in order:** resume by SendMessage whoever was cut off mid-step with visible work near a gate (their records' RESUME HERE say; ask each for its state first if unsure); tell every film builder to merge `origin/mv9-base` and switch grounding on where it has meshes; merge gated heads; then start the untouched films with what budget is left, worst gaps first: 17, 16, 10, 09, 01, 13, 19, 08, 12, 15 (prompt pattern below, plus "use the look recipe in `look.md` and the film's lines in `references.md`"). Twelve agents drain a window in about 25 minutes, so give each one job it can gate in that time.
**Queue order:** sweep 10's English lines run ahead of sweep 9's ja and zh-Hans lines (done at 10:24), so the user sees the graphics pass first. Keep it that way after each merge.

## 2026-11-10 06:02 UTC, window 4 at 77%

**Burn on Fable:** 12 agents took the window from 21% to 77% in 18 minutes (about 3% a minute), weekly all models 43% -> 51%, weekly Fable 5% -> 20%. So one full window is about 14% of the week and about 27% of the Fable week, and lasts about 35 minutes with 12 agents. **About three more windows of Fable remain this week** (windows 5, 6, 7: 10:00, 15:00, 20:00 UTC Nov 10), and the all-models week runs out at about the same time. Spend them on depth, not breadth.

**Plan:**
- **Window 5 (10:00 UTC):** resume the same twelve by SendMessage to their names (`mv10-refs`, `mv10-look`, `mv10-hand`, `mv10-02 03 04 05 06 07 11 14 18`): they are young and hold what they learned; a fresh start would pay to learn it again. Tell each: get to a gated head with a clear, visible lift this window, record first. The look lead's first batch merges the moment it's gated (`out/queue/merge.sh mv10-look "<msg>"`, no film numbers: defaults leave frames identical), then each film's gated head with its number, so its release queues.
- **Window 6 (15:00 UTC):** the films not yet touched, worst gaps first, with the shared look options and references ready: 17, 16, 10, 09, 01, 13, 19, 08, 12, 15. One builder each, prompt pattern below.
- **Window 7 (20:00 UTC):** second passes where the pairs show the most left, then land everything: merges, the queue (it renders without a session), trailer r10 if shots changed, the review kit, the handoff. Keep about 3% of the week for that.
- If "Weekly · Fable" runs out first: no new graphics design; Opus agents only gate, land and release.

**State at 06:00:** the in-flight sweep 9 work has been landed on its branches by builders 05, 07, 11, 14 (pushed; not yet reported gated, not merged). 03 and 04 merged the base. References on main so far: the renderer note, shared light, shared materials. `mv10-look` and `mv10-hand` haven't pushed yet. Builder 05 dropped once on a network error and was resumed. Releases: 18 done in three languages; 12 ja packaging; then 12 zh-Hans, 16/17/19 en, their ja/zh, then ja/zh of 10, 13, 15, 11.

## 2026-11-10 05:45 UTC, window 4 (resets 10:00 UTC; weekly 41%, Fable 0%)

**Sweep 9 state carried in.** Merged and releasing in full (the kit changed every film's frames): kit, Nos. 10, 11, 12, 13, 15, 18, and now 16 (`1f6fe436a`), 17 at its gated head (`4da110f29`; its tip `631b4b215` has an ungated `bridge.ts` change, left on the branch) and 19 (`b2f37f4d2`). Window 3's Opus builders were cut off at 100% and are not resumed (reloading their contexts costs too much); sweep 10's builders land their uncommitted work first (Part C step 1): worktrees 02, 03, 04, 05, 06, 07, 11, 14 have uncommitted edits; 09 and 17 have unmerged commits; 08 was never started.

**Releases.** The daemon now runs one lane (`GATE=warn LANES=1 WORKERS=3`) so builders' test renders stay quick. English first: 16, 17, 19 en, then their ja and zh-Hans, then ja and zh-Hans of 10, 13, 15, 11 (lines 49-52 of `rolling.txt` were moved to the end; the queue counts lines, so they're commented, not deleted). An unstarted line always renders the newest main (`requeue.py` in `merge.sh`).

**The director's look at all 19 films:** contact sheets in `out/review/mv10/sheets/`; the classes and a per-film table are in the brief.

**Running (all `model: "fable"`):** the reference researcher (`mv10-refs`), the look lead (`mv10-look`), the hands builder (`mv10-hand`), film builders `mv10-NN` for 02, 03, 04, 05, 06, 07, 11, 14, 18. Next as budget allows: 09, 16, 17, 19, then 01, 08, 10, 12, 13, 15.

**If this session is gone:** each record's RESUME HERE says where its builder stopped. Start a fresh builder with the prompt pattern below; don't resume old agents by message.

> You are sweep 10's graphics builder for No. NN <title> (video id X, folder `src/cinema/songs/<folder>`, heroes `src/cinema/heroes/<pfx>-*.ts`), branch `mv9-NN`, worktree `out/wt-mv9-NN`, port 55NN. Work in `~/code/iabied-musical` (never use git in `~/Dropbox/code/iabied-musical`). Read `docs/progress/mv/sweep10/brief.md` in full and follow Part C, starting with step 1.
