# Sync audit, sweep 8

Branch `mv8-sync`. The user caught a number popping late in No. 03; its builder found the aligner had timed "fourteen" on its second syllable and that 30 lines of that film were off. This pass did the same for the other 18 films (03 is on `mv8-03`). Nothing but `songs/*/anchors.json`, both timing copies, `tools/align/onset-audit.py` and these records changed. Line counts, sections, beats, env and word text are untouched (checked against `origin/mv8-base`). Word ends follow the rules of No. 03's patch.

**362 lines changed, 547 word starts, in 18 films.** Per film: the changed ranges to re-render, each line, the hits to check: `NN.md`.

## The detector, on No. 03's answer key

`tools/align/onset-audit.py` (six tests, none of them the aligner: rise, spectral turn and pitch step at the tick; the voice out of quiet; an orphan attack between two ticks; a whole-line shift; repeat spacing; repeat cross-correlation). Scored against No. 03's corrected anchors (30 lines changed, 29 by more than 60 ms):

| evidence | flagged | found | false alarms | recall | precision |
|---|---|---|---|---|---|
| strength 1 or more (used to choose what to read) | 50 | 28 of 30 | 22 | 93% | 56% |
| strength 2 or more | 39 | 26 | 13 | 87% | 67% |
| strength 4 or more | 21 | 18 | 3 | 60% | 86% |

Missed: "(m)" (0.05 s) and "And" (0.17 s). It finds "fourteen" exactly, 14.66 to 14.31. The tests only choose what gets read: a flag was never applied unread, and many are false (a rise that is the last word's tail; a twin between two deliveries of one lyric).

Two lists added during the pass caught about half of the corrections, and aren't in those numbers: `--hiss` (words ticked on the vowel after their /s sh f th ch j/, measured on the high band) and `--repeats` (a repeat's word off its group's spacing; takes repeat one vocal at a fixed offset).

## What was wrong

1. **Words opening on a fricative, ticked on the vowel:** by far the most common, usually 0.09-0.25 s late: every Sable-mini, Sixteen, smart, Smart, steer, stick, safe, same, slow, Speed (up to 0.41 s on a long /sp/). The rule from the brief: a word starts at the left edge of its first consonant. A hiss that is shared with the word before ("It's safe") goes to the boundary, or stays.
2. **Templates:** a whole repeat off by 0.07-0.28 s (No. 09's ch2, 0.11 s; 17's hook 2, 0.08 s; 08's final, 0.15 s; 14's Gone, 0.28 s).
3. **A word on the wrong syllable or the wrong note:** 19's "already" (0.66 s), 18's "then" (0.38 s), 02's "with no rocket" (0.26 s), 14's "again" (0.35 s) and "one after another" (0.32 s), 01's "If anyone" in all eight title lines (up to 0.3 s), 04's "it" in silence (0.30 s).
4. **A word opening on a vowel, ticked on its later consonant:** every "Ice" in No. 05 (0.17 s): the /s/ is what shows.
5. **Held notes' onset fits:** 09's Ooooh (0.32 s).
6. **Old anchors with too large a Whisper bias:** 02's chorus 1 assumed +0.2 s; it is about +0.1 s.
7. **Noise taken for a word:** 14's final "Ten" sat on a pitchless blob a full second before the note.

Old anchors otherwise hold: No. 13 and No. 18 were nearly clean (18's chants are read correctly, against a false alarm).

## By film

| No. | song | lines changed | largest errors | lines with a keyed hit moved > 0.1 s |
|---|---|---|---|---|
| [01](01.md) | easy-call | 24 of 77 | "anyone" +0.30 s at 124.20; "If" +0.26 s at 126.10; "easy" +0.26 s at 192.38 | 13 |
| [02](02.md) | and-yet | 22 of 58 | "with" -0.26 s at 122.40; "Smallpox-god" -0.23 s at 51.50; "(And" -0.20 s at 80.84 | 10 |
| [04](04.md) | go-hard | 11 of 54 | "it" +0.30 s at 81.84; "(hard)" +0.28 s at 181.22; "went" -0.14 s at 31.47 | 6 |
| [05](05.md) | ice-cream | 24 of 62 | "(Ice" -0.29 s at 79.50; "(Ice" -0.24 s at 32.47; "ice" -0.20 s at 165.08 | 20 |
| [06](06.md) | correct-nest | 32 of 52 | "seven" -0.18 s at 110.76; "same" -0.15 s at 135.96; "same" -0.15 s at 74.76 | 16 |
| [07](07.md) | hopes-and-copes | 12 of 48 | "superintelligent" -0.30 s at 6.50; "favorite" -0.19 s at 143.33; "same" -0.17 s at 105.12 | 11 |
| [08](08.md) | point-a-stick | 28 of 64 | "stick" -0.25 s at 207.65; "stick" -0.18 s at 61.10; "Show" -0.18 s at 58.32 | 20 |
| [09](09.md) | could-a-superintelligence-do-that | 23 of 71 | "Ooooh!" -0.32 s at 104.62; "sunlight!" -0.22 s at 113.92; "Ooooh!" -0.22 s at 72.86 | 17 |
| [10](10.md) | sixteen-hours | 24 of 64 | "smart" -0.26 s at 218.58; "smart" -0.26 s at 175.30; "Learned" +0.26 s at 84.52 | 12 |
| [11](11.md) | sable-mini | 24 of 73 | "AIs" -0.25 s at 123.84; "know)" -0.22 s at 46.98; "for" -0.20 s at 133.90 | 9 |
| [12](12.md) | the-world-doesnt-end-when-you-die | 20 of 41 | "it" -0.30 s at 247.38; "sun's," -0.22 s at 152.80; "cells," -0.21 s at 126.98 | 14 |
| [13](13.md) | first-try | 11 of 56 | "so" -0.14 s at 35.10; "SHOULD" -0.13 s at 145.24; "side" -0.12 s at 159.74 | 6 |
| [14](14.md) | prompt-critical | 32 of 93 | "Ten" +1.04 s at 235.72; "Speed?" -0.41 s at 200.94; "again," -0.35 s at 49.72 | 26 |
| [15](15.md) | lead-into-gold | 15 of 62 | "I" -0.23 s at 174.58; "smashers," -0.20 s at 201.34; "I" -0.19 s at 97.76 | 12 |
| [16](16.md) | i-dont-want-to-be-alarmist | 16 of 64 | "I" -0.28 s at 101.80; "salary" -0.16 s at 153.06; "sick," -0.15 s at 160.96 | 10 |
| [17](17.md) | ladder-in-the-dark | 12 of 57 | "Still" -0.14 s at 140.46; "somebody" -0.14 s at 126.42; "thousand" -0.12 s at 122.48 | 7 |
| [18](18.md) | shut-it-down | 10 of 56 | "then" +0.38 s at 41.16; "then" +0.18 s at 95.34; "same" -0.13 s at 79.54 | 7 |
| [19](19.md) | where-theres-life | 22 of 53 | "already" -0.66 s at 251.28; "same" -0.22 s at 160.22; "shamed" -0.19 s at 222.30 | 20 |

"Keyed" means the film's `wordT`-style helpers quote that word: a text match, section files first, so a row can over-report. Check the shots in `NN.md` that were cut on a word (the "line start moved" column).

## For the release

- Re-render each film's changed ranges (`NN.md`). Hits keyed to words move by themselves. Fallback seconds in `*-time.ts` still hold the old times; they only apply if a word goes missing.
- The English read-along's times changed, so re-export the looks: `tools/i18n/looks.ts` (`public/lyrics/looks/`), then `npx tsx tools/i18n/check.ts`. ja and zh lines take their times from `timing.json` at run time.
- A re-run of the aligner with these anchors gives the same starts (every anchor matches its timing word; checked), though `finish_word_ends` may give slightly different ends.

## How it was checked

- `npx tsx tools/align/check-timing.ts` passes on all 18. Both timing copies are byte-identical. Every word has t1 > t0 and starts in order; the only overlaps are 0.01 s ones the aligner already had, in lines not touched.
- Stems: the Dropbox demucs stems of `take1.wav`; `take1.m4a` (the film's audio) cross-correlates against the WAV at 0.0 ms in all 19.
- Read as zoomed spectrograms with pitch, ticks and the beat grid (`--sheet`), Whisper's stamps as a second opinion. About 20-30 lines per film were read this way; the /s/ corrections are measured on the high band, most of them not read one by one.
- Not heard: this pass had no ears. One clip was rendered as a spot check: No. 05, 30.6-33.2 s at 720p (`out/review/mv8/sync-05-ice.mp4`, with sound): frame by frame, ICE lights at 31.27 and the second at 32.27, CREAM at 31.70 and 32.70, on the new times. The film's builders and the director should watch their changed hits with sound.

## Doubts left

- 14's final "Ten" (236.76): the cross-correlation and the hook's rhythm say so; Whisper says 235.8. Worth a listen.
- 01's "If anyone" (the same rhythm applied to all eight): Whisper puts it earlier, into the held "dies". The dip and the pitch line decided it. Worth a listen.
- 05's "Ice" on the vowel moves the title's hits 0.17 s earlier. Right by the rule; check that it reads.
