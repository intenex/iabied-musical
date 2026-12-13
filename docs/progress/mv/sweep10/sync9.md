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

## RESUME HERE

Done: all rows applied, gated and pushed on `mv10-sync`. Next (lander): merge `mv10-sync`, add the `changed:` ranges above to each film's pending render line (en, ja, zh-Hans), re-export the looks for 02 03 04 05 09 12 14. Open for a later look, with ears: No. 10 "solve" x3 and No. 01 "see" x4 (+0.10-0.12 s on their /s/, at the bar, left).
