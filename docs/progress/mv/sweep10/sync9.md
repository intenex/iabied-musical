# Round 9 word-timing fixes (branch `mv10-sync`)

From the read-only audit `out/review/mv10/critic9/sync.md` (2026-12-12). Every row below was re-read on the film's own demucs vocal stem (`songs/NN-*/work/stems/<hash>/vocals.wav`, the one the audit names in `sync/NN.json`), CPU only: low band (80-1200 Hz) and high band (>4 kHz) energy in dB at 10-30 ms steps, with pyin pitch (helper: a 25-line librosa print, not committed). Nothing ran on the GPU.

Files changed: `public/timing/<id>.json` and `songs/NN-*/timing.json` (byte-identical, checked) for Nos. 02, 03, 04, 05, 09, 12, 14; `songs/NN-*/anchors.json` for every **start** moved (Nos. 03, 09, 12, 14), so a re-run of the aligner gives the same starts (`apply_anchors` puts them back as `M`). Ends are not stored anywhere but the timing files; on a re-run `finish_word_ends` caps a line's last word at the next same-voice line's start - 0.01 s, so it cannot put the old, too-late ends back either (all the ends below are lead -> lead). `npx tsx tools/align/check-timing.ts <id>` passes for all seven.

Stills: `out/review/mv10/critic9/sync/fix/` (`NN-before/`, `NN-after/`, and side-by-side `*-pair-*.jpg`, before left, after right, 960x540).

**For the lander:** the English read-along looks hold these times (`public/lyrics/looks/<id>.json`): re-export them with `tools/i18n/looks.ts` for the seven films (as in round 8's wave 5). The ja and zh-Hans read-alongs take their times from the same timing file at run time, so every `changed:` range below applies to en, ja and zh-Hans, both aspects.

## No. 03 grown-not-crafted (the release blocker)

The chorus melody is the same in all three choruses (ch3 an octave up): "No" D#, /b/ dip, "bo" F, /d/ burst (high band up, no pitch), "-dy" G# sliding up to C#, then a 15-20 dB dip with no hiss (the /n/), then "knows" held on C5 falling to A#, its /z/ hiss, the /h/ of "how", "how" on D/D#, a dip ("the") on F, a dip (/n/ of "numbers") on A#. The aligner had "knows" on "-dy" in every chorus, and in ch3 also put "how" on the held note of "knows".

| line | word | old t0-t1 | new t0-t1 | evidence |
|---|---|---|---|---|
| 74 ch3 | Nobody | 178.98-179.61 | 178.98-179.89 | end follows "knows" |
| 74 ch3 | knows | 179.62-179.95 | **179.90**-180.97 | /d/ burst 179.47 starts "-dy" (G#4); the /n/ dip starts 179.90 (low band -4 -> -13 dB, high -37), C5 from 179.98 |
| 74 ch3 | how | 179.96-180.97 | **180.98**-181.26 | "knows" vowel ends 180.83, /z/ hiss 180.87-180.97, /h/ 180.98-181.07, voice 181.08 (ch1: /z//h/ 50.31-50.46, drawn 50.38) |
| 74 ch3 | the | 180.98-181.39 | **181.27**-181.49 | its dip 181.27 (low -8, high -37), F4 from 181.33 (ch1: dip 50.70, F4 50.73) |
| 74 ch3 | numbers | 181.40-182.41 | **181.50**-182.41 | /n/ dip 181.51, A#4 181.60 (ch1: dip 50.94, A#4 50.97) |
| 24 ch1 | knows | 48.90-50.27 | **49.30**-50.27 (Nobody ends 49.29) | /d/ 48.84-48.87 then "-dy" G#3 48.88; /n/ dip 49.30-49.37 (low -4 -> -23 dB, high -40), C5 49.38 |
| 52 ch2 | knows | 120.16-121.47 | **120.55**-121.47 (Nobody ends 120.54) | /d/ 120.07-120.10, "-dy" G#4 120.09; /n/ dip 120.55-120.58 (low -8 -> -15 dB), C5 from 120.59 |
| 36 v2 | baby (end) | t1 85.34 | t1 84.94 | "Grow" 84.96; legato, no gap: one voice, end before the next start |
| 41 v2 | comprehend (end) | t1 94.323 | t1 93.88 | "And" 93.90 (A#3 continues: legato) |
| 47 pre2 | then... (end) | t1 112.888 | t1 112.53 | A#4 held to 112.52, dip 112.54, "It" 112.66 |

Stills (`03-pair-*.jpg`): 49.10 (voice on "-dy"): before "Nobody knows", after "Nobody"; 120.35: same; **180.40 (voice holding "knows"): before "Nobody knows how", after "Nobody knows"**; 181.40: "how the" both, "the" now arriving on its dip. The ch1/ch2 "knows" rows are mine, not the audit's (it took ch1/ch2 as the reference); same evidence, same melody, all three now agree. "knows" and "numbers" are keyed hits in `sections/chorus.ts` (`find('nobody knows')`, `w(nb, 1)`, `w(nb, 4)`): they move with the words, as they should. Ends (`03e-pair-*.jpg`): 85.10/85.40 and 94.00/94.35 look the same before and after (the cut and the single-line look hand over by themselves); harmless.

changed: 47.88-53.80, 84.44-86.09, 93.38-95.07, 112.03-113.64, 119.04-125.00, 178.48-184.34 (both aspects; en, ja, zh-Hans)

## No. 04 go-hard

| line | word | old t1 | new t1 | evidence |
|---|---|---|---|---|
| 8 v1 | exam (end) | 42.999 | 42.62 | G#3 of "-am" runs to 42.64, drop 42.66, "Twelve" 42.64 |
| 9 v1 | can" (end) | 45.493 | 45.25 | voice decays by 45.26, the /s/ of "Sealed" hisses from 45.27 |

Stills (`04-pair-0042.800.jpg`, `04-pair-0043.100.jpg`): before, at 42.80 "exam" is still lit (underlined) beside "Twelve", two lit words at once; after, the "exam" line is already fading as "Twelve" lights, and is gone by 43.10. Better; this is what decided the rest of the class.

changed: 42.12-43.75, 44.75-46.24 (both aspects; en, ja, zh-Hans)

## No. 09 could-a-superintelligence-do-that

| line | word | old | new | evidence |
|---|---|---|---|---|
| 47 bonus | sun! | 120.00-120.36 | **119.81**-120.36 | "on" ends 119.76; /s/ out of silence: high band -43 -> -37 dB at 119.81, -22 by 119.88, low band -36 to -40 throughout |
| 17 v1 | secret, | 47.88-48.30 | **47.75**-48.30 ("the" ends 47.74) | "the" voiced 47.68-47.74; /s/ hiss 47.76-47.92 (high band -17 dB, low -25 -> -42), vowel 47.94: 130 ms late |
| 36 v3 | three! (end) | t1 87.29 | t1 87.04 | C4 runs to 87.04, "What's" 87.06 |

Stills: `09-pair-sun.jpg` 119.90 (voice hissing /s/): before "on" underlined, after "sun!" (and its keyed prop is up); `09-pair-secret.jpg` 47.82: before "the", after "secret,".

changed: 47.16-51.51, 86.54-88.04, 119.31-120.86 (both aspects; en, ja, zh-Hans)

## No. 12 the-world-doesnt-end-when-you-die

| line | word | old | new | evidence |
|---|---|---|---|---|
| 30 br | sun | 206.12-206.78 | **205.97**-206.78 ("the" ends 205.96) | "the" F#3 205.90-205.95; /s/ hiss from 205.97 (high -23 -> -20 dB) to 206.16, vowel 206.18: 150 ms late |

Still `12-pair-sun.jpg` 206.05: before "THE" lit, after "SUN".

changed: 205.36-210.21 (both aspects; en, ja, zh-Hans)

## No. 14 prompt-critical

| line | word | old | new | evidence |
|---|---|---|---|---|
| 24 def | stop. | 86.70-87.03 | **86.59**-87.03 ("won't" ends 86.58) | /t/ of "won't" releases 86.57-86.58 straight into the /s/ (high -38 -> -28 dB at 86.59, -21 by 86.61), vowel 86.82 |

Still `14-pair-stop.jpg` 86.64: before "WON'T" lit, after "STOP.".

changed: 85.90-87.53 (both aspects; en, ja, zh-Hans)

## No. 02 and-yet

| line | word | old t1 | new t1 | evidence |
|---|---|---|---|---|
| 49 bridge | long. (end) | 154.42 | 154.14 | "Now" 154.16 (same lead; voice continuous, so by the one-voice rule) |

changed: 153.64-155.17 (both aspects; en, ja, zh-Hans)

## No. 05 ice-cream

| line | word | old t1 | new t1 | evidence |
|---|---|---|---|---|
| 20 v2 | we (end) | 66.847 | 66.47 | C4 ends 66.47, the /f/ of "Found" from 66.48 |

changed: 65.97-67.60 (both aspects; en, ja, zh-Hans)

## Left, and why

- **/s/ rows at or under about 120 ms** (the brief's bar): No. 10 "solve" x3 (read: +100 / +120 / +110 ms; at the bar, not over it), No. 01 "see" (+120 ms, read; the hiss is clear but not over the bar) and its repeats (scan only), No. 14 line 59 "stop!" (+110), No. 18 "sign" (+80), No. 13 "side" (-90, early), No. 03 "smaller)/said/same" (+100, scan), and every low scan row (06, 08, 11, 15, 16, 17). A future pass could move 10's "solve" and 01's "see" together; I was not sure enough that a viewer sees 0.1 s.
- **End rows marked low** (two voices that may really overlap, or a small linger): 01 choir/lead (poison, forest, barley, know), 02 old and the chorus call-and-response, 03 years (+166), 04 Gone./metal (+193), 05 echo lines, 08 too/do?, 09 out? (lead -> duet). Not touched.
- **03 outro "Nobody knows" (lines 89/90)**: one held note, no break to read (as the audit said).

## Gates

- `check-timing.ts`: ok for 02, 03, 04, 05, 09, 12, 14; both timing copies byte-identical.
- `tools/mvqa/textfit.mts --aspect landscape,portrait`, whole film, per changed film: 0 failing in all seven (grown-3d 190 measured, quiz-3d 150, pc-3d 180, world-3d 82, gohard-3d 108, andyet-3d 118, icecream-3d 132). Unmeasured, none of them a line I touched: quiz-3d 84.33 "Would it?"; pc-3d 163.6/164.17 "Climbing.", 200.73 "Speed?". (The tool's id for No. 03 is `grown-3d`; `grown-not-crafted` throws.)
- The sync sheet (`syncsheet.py`) was not redrawn: the band prints above are the same evidence, read at 10 ms.

## changed: (seconds, both aspects; en, ja and zh-Hans all use these times)

- 02: 153.64-155.17
- 03: 47.88-53.80, 84.44-86.09, 93.38-95.07, 112.03-113.64, 119.04-125.00, 178.48-184.34
- 04: 42.12-43.75, 44.75-46.24
- 05: 65.97-67.60
- 09: 47.16-51.51, 86.54-88.04, 119.31-120.86
- 12: 205.36-210.21
- 14: 85.90-87.53

Each range runs from the earliest old or new start of a touched word minus 0.5 s to the line's end plus 0.5 s (start moves, which carry keyed hits), or from the new end minus 0.5 s to the old line's leaving time (old end + 0.25) plus 0.5 s (end moves, covering the next line's hand-over). Also re-export the English read-along looks for these seven films (`tools/i18n/looks.ts`).

Gated head: 2aab895ba (timing at this commit; the record's own follow-up commit only fills in this sha)

## Second pass: held notes, and the two open spots (2026-12-13)

From `out/review/mv10/critic9/heard.md` (an audit that compared every take's vocal stem with the read-along). It marks eleven rows **TAIL** in bold (the brief said thirteen; there are eleven, all below): a held last word that goes dark while the singer still holds it, because a line leaves 0.7 s after its last word's `t1` (`windowOf` in `kit/lyrics.ts`). Every end below was measured again on the film's own stem (the `vocals.wav` that `report.txt` names), CPU only: low band 80-1200 Hz and high band > 4 kHz in dB, pyin pitch, at 20-100 ms steps (helper `bands.py`, not committed). Where my reading differs from the audit's proposal, mine is the one used, and the row says why.

Files: `public/timing/<id>.json` and `songs/NN-*/timing.json` (byte-identical) for Nos. 02, 07, 08, 09, 15, 18: the last word's `t1` and the line's `t1`, nothing else. **Anchors:** `apply_anchors` only places word starts, and `finish_word_ends` recomputes every end on a re-run, so no file the aligner reads can hold an end today. Each changed line has an entry in its `songs/NN-*/anchors.json` with every word `null` (so the aligner changes nothing) and an `"end"` field with the new time and the evidence; after a re-run, put these ends back by hand (or teach `apply_anchors` to read `"end"`: a few lines in a shared tool, not mine to change).

| film | line | word | old t1 | new t1 | stem evidence |
|---|---|---|---|---|---|
| 02 | 54 ch3 | AND YET! (YET!) | 166.66 | **175.52** | the melisma on "YET" runs unbroken to 175.40, the /t/ releases 175.44-175.50, low band -2 -> -12 dB by 175.56; robot line 55 at 175.84 (audit 175.3) |
| 09 | 62 final | try | 160.30 | **162.30** | G4 held 160.10-162.05, decays to 162.30, silence from 162.35 |
| 09 | 66 final (backing) | why!) | 168.58 | **171.05** | after the /k/ of "ask" (168.55-168.60), F4 held 168.65-171.05; the lead's "And" enters on A#3 at 171.10 (line 67, 171.14) |
| 07 | 32 patter | neighborhood! | 112.16 | **114.62** | neigh D5, bor C5, hood A#4, then a held C4 tail; -13 dB at 114.60, -28 at 114.70; choir "Won't" 114.78 (audit 114.4) |
| 07 | 37 interlude | toil. | 135.21 | **138.24** | F5 held unbroken from 134.90, swelling from 136.2, to 138.24; dip 138.25-138.30, then the choir's "We" (line 38, 138.32) on D#5. The audit said 137.4 (where the transcript stops); the stem has no break before 138.25 |
| 08 | 32 v2b | stage | 133.44 | **134.75** | D#5 held 133.45-134.35, the /dZ/ hiss 134.65-134.75, -24 dB by 134.75 |
| 08 | 51 br2 | see | 204.712 | **206.87** | D#5 held 204.45-206.86 (pyin 0.4-0.98), then an unpitched floor to the choir's "Point" at 207.16. The audit said 206.1 (the transcript's end); the note runs 0.77 s longer |
| 18 | 19 chorus1 | breathe | 69.194 | **71.86** | G3 held 69.30-71.80, low band 1.9 -> -8.5 dB at 71.90 |
| 18 | 35 chorus2 | breathe | 121.034 | **124.66** | G3, A#3 then a C5/C4 melisma to 124.65, -12 dB at 124.70 |
| 18 | 50 chorus3 | breathe | 174.454 | **179.05** | G4, then the A#5/G5 melisma to 179.00, -8.7 dB at 179.10, -20 at 179.20 |
| 15 | 61 outro (last line) | they. | 222.256 | **225.85** | A#4 held unbroken 221.8-225.85 and swelling; -0.4 dB at 225.90, -7.6 at 226.00. The last line keeps its 2.2 s hold, so it now stays to the film's end (227.61) |

Not touched: the audit's weak TAIL rows (03 "talk"/"made", 07 line 7 "you!", 10, 12, 13, 15 line 11, 18 lines 12/28/36, 19 "win!"), which it marks low or low-med and which may be stacked backing; they were not in this brief. No. 09 line 66: "why!)" starts at 168.52, on the /s/-/k/ of "ask" (its vowel is at 168.65, 0.13 s later); start left as it is (just over the 0.12 s bar, and a start move shifts keyed hits), noted for a later pass.

**On screen** (stills at 960x540 and 540x960 from this tree's dev server, through the gate: `out/review/mv10/critic9/sync/fix2/<video>-L|P/`, tiled in `fix2/*.jpg`): at each old end + 0.2 s the held word is lit in both aspects (02 at 166.86 and 170.0; 09 160.5, 168.78, 171.0; 07 112.36, 135.41, 138.17; 08 133.64, 204.91; 18 69.39, 121.23, 174.65, 179.2; 15 222.46, 225.5, 227.0). At each hand-over (02 175.69, 09 163.2, 07 114.63/114.85/138.36/138.46, 08 134.83/207.01, 18 72.17/124.73) the old line is fading or gone as the next one arrives; nothing sits on another line's plate. 07's toil line is gone at the cut to the cabinet (138.3). **Nothing had to be shortened.**

### The two spots the audit could not decide

**No. 11 sable-mini, 208.56-209.76: yes, a whispered "I'm here for you." is there.** The music stops at about 208.5 (mix -11.6 dB to 208.5, -42 dB after 210.5); the stem is silent (-83 dB) before 208.8, then carries an unpitched, breathy phrase from 208.85 to about 209.95 (stem RMS -35.5 dB; mix -29.3 dB at that moment, so it is the loudest thing a listener hears there). It is about 7.5 dB quieter than the first whisper, line 72 at 197.0-198.9 (stem -28.0 dB), but it sits in near silence. A CPU transcription of just 206.5-211.5 (whisper-large-v3-turbo, `device="cpu"`, 2 threads) hears "I'm here for you." in the stem and, separately, in the mix: here 209.10, for 209.28-209.30, you 209.52-209.98. **Recommendation: add it** as a second whisper line at the end of `outro`, the same text and voice as line 72 ("I'm here for you.", `whisper`), word starts I'm 208.88, here 209.10, for 209.29, you. 209.52 (t1 209.95); let the aligner confirm. It falls over the end card (from about 204.9), so the builder decides how the card carries it.

**No. 13 first-try, 6.8-10.4: yes, a second count-in is sung.** After the "ba-da-da" scat (to 6.84), the stem has a voiced "One" at 6.92-7.16, a quieter stretch with a /t/ burst at 7.60 ("Two"), voice 7.68-8.12, a /t/ at 8.20, the /f/ of "four" at 8.60, then "four" held 8.68-10.52 rising G#5 -> B5. It is as loud as the sung lines around it: stem RMS -29.1 dB (peak -21.1) against -25.7 for line 0's count and -26.7 for the first verse line; in the mix -21.3 dB against -24.1 and -25.3. A CPU transcription hears "One, two, one, two, three, four!" in the stem (7.06, 7.42, 7.94, 8.22, 8.46, 8.66-9.68) and "1, 2, 1, 2, 3, 4" in the mix (7.16-8.96). **Recommendation: add it** as a choir line in `intro` after line 0, text "One! Two! One, two, three, four!" (line 0's text and voice), word starts about 6.92, 7.60, 7.94, 8.20, 8.42, 8.60, last word held to 10.52 (the middle words from the transcript, so let the aligner place them). The film already draws a slip over this moment ("THE ONLY SECOND TRY IN THIS SONG"); the builder should make the read-along and that slip agree.

Neither was added to a score here (that shifts line numbers; a builder's job in the film's worktree).

### Gates (second pass)

- `check-timing.ts`: ok for and-yet, could-a-superintelligence-do-that, hopes-and-copes, point-a-stick, shut-it-down, lead-into-gold; both timing copies byte-identical.
- `tools/mvqa/textfit.mts --aspect landscape,portrait`, whole film, one at a time through the gate: 0 failing in all six (andyet-3d 118 measured, quiz-3d 150, hopes-3d 96, stick-3d 128, shut-3d 660, gold-3d 124). Unmeasured: quiz-3d 84.33 "Would it?" in both aspects, as in the first pass (not a line I touched).

### changed: (second pass; seconds, both aspects; en, ja and zh-Hans all use these times)

- 02: 166.16-176.27
- 07: 111.66-115.37, 134.71-138.99
- 08: 132.94-135.50, 204.21-207.62
- 09: 159.80-163.50, 168.08-172.25
- 15: 221.76-227.61 (to the film's end)
- 18: 68.69-72.61, 120.53-125.41, 173.95-180.25

Each runs from the old end minus 0.5 s to the line's new leaving time (`windowOf`: the new end + 0.7, no later than the next same-kind line's start - 0.3, no earlier than the end + 0.25; the song's last line + 2.2) plus 0.5 s. Also re-export the English read-along looks for 02, 07, 08, 09, 15, 18 (`tools/i18n/looks.ts`).

Gated head (second pass): dd6ded1ab (timing at this commit; the record's own follow-up commit only adds this section)

## Ends are pinned (2026-12-13)

`tools/align/analyze.py` now reads `"end"` in `anchors.json`: `apply_anchor_ends` (called right after `finish_word_ends`) sets the line's last word's `t1` (so the line's `t1`), clamped to the next same-voice line's start - 0.01. `docs/06-sync.md` says how to pin an end (commit b1d935ec1).

**Proof, no model run** (`tools/align/check-anchor-ends.py`, CPU, `nice -n 10`, `OMP_NUM_THREADS=2`): for each song it rebuilds the aligner's lines from `timing.json`, runs `apply_anchors` (0 starts moved in every song), throws every end away, recomputes them with `finish_word_ends` on the cached stem `report.txt` names, then applies the `"end"` anchors. All 14 pinned ends come back at 0.0 ms: 02 l54; 03 l47; 04 l9; 05 l20; 07 l32, l37; 08 l32, l51; 09 l62, l66; 15 l61; 18 l19, l35, l50. Without the anchors the second-pass ends fall back 1.3-4.6 s (e.g. 18 l50 179.05 -> 174.45). (A cached re-run of `analyze.py` itself is not possible without a model: the CTC emissions are not cached.)

**First-pass line ends** (only the next-line rule held them): a re-run gives 03 "baby" +10 ms, "comprehend" +10, 02 "long." +10, 04 "exam" +10, 09 "three!" +10 (all left), but 03 "then..." **+120 ms**, 04 "can\"" **+60 ms** and 05 "we" +40 ms (at the bar): those three now carry an `"end"` (commit 464cdbba1). The second pass's `why` notes no longer say to put ends back by hand. `check-timing.ts` ok for all 19 songs; no timing file changed.

## RESUME HERE

Done: first pass (gated 2aab895ba) and second pass (gated dd6ded1ab), all pushed on `mv10-sync`. Next (lander): merge `mv10-sync`, add both passes' `changed:` ranges to each film's pending render line (en, ja, zh-Hans), re-export the looks for 02 03 04 05 07 08 09 12 14 15 18. For builders: No. 11's second whisper and No. 13's second count-in (above, with word times) want a score line each, in the film's worktree. Open for a later look, with ears: No. 10 "solve" x3, No. 01 "see" x4, No. 09 "why!)" start (+0.10-0.13 s, at the bar, left). Hand-set ends are pinned (`"end"` in `anchors.json`, read by the aligner since b1d935ec1).

## Landing review (r9-sync landing reviewer, 2026-12-13)

READY TO LAND (ticket: `out/review/mv10/critic9/sync-review.md`, untracked). `origin/main` 97cf93d7b was already in the branch, so there was nothing to merge. Every moved time between main and the branch (both timing files, 47 word or line times in 11 films) is named above and lies inside the film's `changed:` ranges. Thirteen of the moved words were measured again on the stems, and all 13 are within 80 ms and better than before. `check-anchor-ends.py` gives 14 of 14 pinned ends at 0.0 ms with no start moved, and `check-timing` passes for all 19 songs. Text fit passes for grown-3d (190 measured, 0 failing) and shut-3d (660, 0). Lander: when `mv9-04` merges, its two No. 04 timing files conflict with this branch. Take `mv9-04`'s side: it holds the same exam and can ends plus the new line. No. 04's looks come from `mv9-04`.
