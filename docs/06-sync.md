# Lyric sync: how every take gets frame-accurate timing

Every lyric-driven visual keys off word start times in `songs/<id>/timing.json`. If a time is wrong, the animation lands before or after the voice. This doc explains how those times are produced and checked, and the rule that keeps them honest: **no sung line ships on a guessed time.**

## What went wrong on take 1 of No. 03

In verse 1 the video ran about 2.3 s ahead of the voice. The cause was structural:

- The aligner only ran forced alignment inside regions anchored by Whisper.
- On the verse's fast, processed delivery, Whisper transcribed nonsense, so the verse had no anchors.
- All eight lines therefore fell back to the score grid, and the grid put the verse's first line on the section's downbeat. The singer actually comes in 1.2 bars later.

The report flagged these lines (`g` = grid, confidence 0.00), but nothing stopped them from shipping.

A second failure hid in the drops. Suno's chopped, vocoded chants ("We don't know what we made" nine times) can't be recognised by either model: token probabilities were near zero. Those lines were guesses too, off by up to 0.4 s.

The render and encode chain adds no offset. Cross-correlating every encoded file against the analysed WAV gives 0.0 ms. So all of the drift came from alignment.

## The pipeline (tools/align/analyze.py)

The stages run in order, and each one only fills what the earlier stages could not:

| stage | evidence | tag | good for |
|---|---|---|---|
| 1. Beat grid + downbeats | drums | | the bar/beat warp the score is mapped through |
| 2. Whisper ASR + text alignment | recognised words | `A` | anchoring sections and blocks |
| 3. CTC forced alignment (MMS_FA), windowed on ASR anchors | the known lyric vs the vocal stem | `C` | ~20 ms word starts wherever ASR anchored |
| 4. **Gap-fill forced alignment** | the known lyric, no ASR needed | `F` | every run of lines ASR missed, aligned jointly between the nearest located neighbours, each line within ±3 bars of its score position |
| 5. **Repeat templates** | audio of a clearly sung twin (same words; same voice preferred) | `T` | chops, chants, post-choruses, backing repeats. Normalised cross-correlation of the stem's log-mel + chroma finds each repeat to ~10 ms, a DP keeps repeats in order, and word offsets transfer from the twin |
| 6. **Onset fit** | vocal onsets (spectral flux + rises out of silence, vocal band only) | `O` | single weak lines (a sampled "m", a mumbled count) |
| 7. Untangle | | `i` | a stretched line may not run into the next one |
| 7b. **Manual anchors** | word starts read off the sync sheet by eye (`songs/<dir>/anchors.json`) | `M` | the rare line neither model can hear (dense gang vocals, a slow choir line). Each anchor must sit on visible syllable energy and agree with Whisper's and the forced aligner's low-confidence guesses; write the reason in its `why` |
| 8. Grid | none | `g` | last resort, flagged as having no evidence |

An optional line (chop, backing, robot) that nothing can find is written with `detected: false`, and the videos treat it as unsung. A sung lead line with no evidence prints a `!!` warning at the end of the run: fix the score (the take probably sings something different) and re-run. If the text is right and the models still can't hear it, zoom the sync sheet (`--from/--to` in seconds, `--bars 1`), check the onset strength and RMS of the vocal stem, and anchor the words in `anchors.json` (null keeps a model's time for that word; `nth` picks a repeated line).

**Pinning an end.** The aligner recomputes every word's end on each run (`finish_word_ends`: where the stem's energy decays, never past the next word or the next same-voice line). A held last note that the energy rule cuts short, or a line end moved by hand, is lost on the next run unless it is pinned: give the line's row in `anchors.json` an `"end"` (the last word's `t1`, in seconds, read off the stem; the line's `t1` follows), with every word `null` if no start moves, and the evidence in `why`:

```json
{"section": "ch3", "text": "AND YET!", "words": [null, null], "end": 175.52, "why": "melisma on YET to 175.40, /t/ 175.44-175.50"}
```

`apply_anchor_ends` (in `analyze.py`) sets it after `finish_word_ends`, clamped to the next same-voice line's start - 0.01 (it logs a clamp). To check that every pinned end comes back without running a model: `OMP_NUM_THREADS=2 nice -n 10 ~/.venvs/iabied-align/bin/python tools/align/check-anchor-ends.py <id> [...]` (resets every end, recomputes it on the cached stem, applies the anchors, and wants each `"end"` within 1 ms of `timing.json`; `--lines 36,41` also prints what a re-run gives other line ends).

## The QA gate (do this for every take)

1. `python3 tools/align/analyze.py --song <id> --audio songs/<dir>/audio/<take>.wav --asr-prompt`
2. Read the sections table. Every section should be ANCHORED, or placed by a bar count that makes sense. If one is stretched or squeezed, Suno rearranged the song: rewrite the score to match the take and re-run.
3. Read the lines table. Lead lines must be `C`, `F`, `T` or `O`. Any `g` on a sung line is a failure.
4. **Open `songs/<dir>/work/syncsheet.png`.** This is the vocal stem's spectrogram with every word tick, coloured by method, one row per 4 bars. Each tick must sit on the left edge of its syllable's energy. Skim every row. This is where you catch alignment that is confident but wrong (like a line stretched over the next one); tables can't show that.
5. Zoom into doubtful stretches: `python3 tools/align/syncsheet.py --song <id> --from 56 --to 61 --bars 2 --out /tmp/x.png`.
6. Copy `timing.json` to `public/timing/<id>.json` and render stills at the start of each section to confirm the visuals land on the voice.

## Rules for scenes

- Cut and hit on aligned **word or line times** (`lineShots`, `wt(line, i)`, `c.linesIn`), never on bar numbers, for anything tied to the voice. Bars are for things tied to the beat.
- Skip lines with `detected === false`.
- A cut may lead its line by up to 80 ms (`lineShots` uses 0.08 s). The eye tolerates visuals slightly early much better than late.
