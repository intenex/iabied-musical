# tools/align: audio analysis + lyric alignment

Turns a real take of a scored song (a Suno WAV/MP3 with sung vocals) into
`songs/<dir>/timing.json`. The code-rendered video can then follow the real
performance: the exact beat grid, downbeats, where each score section really
starts, per-word start/end times for the known lyrics, 60 fps energy envelopes
and drum hits.

```
score.ts ──export-lyrics.ts──► work/lyrics.json (expected words, nominal times)
                                        │
take.wav ─┬─► demucs htdemucs ─► vocals / no_vocals stems (cached)
          │                         │
          ├─► beat grid (librosa DP at the score's BPM, half/double folded,
          │   robust piecewise-linear fit, snapped to transient attacks)
          │                         │
          │           Whisper large-v3-turbo word timestamps (vocal stem)
          │                         │
          │           Needleman-Wunsch: ASR words ↔ lyric words  → anchors
          │                         │
          │           wav2vec2 CTC (MMS_FA) forced alignment in silence-delimited
          │           blocks, each word confined to its ASR anchor ± 0.3 s
          │                         │
          │           combine + interpolate → downbeat phase → section mapping
          │           → score-beat warp → unheard lines placed on the grid
          │                         │
          └─► envelopes (rms/low/mid/high/vocal @60fps) + kick/snare onsets
                                    │
                        songs/<dir>/timing.json  ──►  applyTiming(score, timing)
```

## Setup

- Python 3 with `torch`, `torchaudio`, `transformers`, `librosa`, `numpy`,
  `scipy`, `soundfile`, `matplotlib`. Here that's the venv `~/.venvs/iabied-align`
  (Python 3.12; kept outside Dropbox so 1.3 GB of packages don't sync). Rebuild it with:
  `python3.12 -m venv ~/.venvs/iabied-align && ~/.venvs/iabied-align/bin/pip install torch torchaudio transformers librosa numpy scipy soundfile matplotlib "demucs>=4.1" accelerate`.
  (Until 2026-10-02 it was `/Users/intenex/miniconda3/bin/python3`, since removed.)
- `pip install demucs` (4.1+; it no longer pins torchaudio).
- `ffmpeg` on `PATH`, or set `FFMPEG=/path/to/ffmpeg`.
- Node + `npx tsx` for the lyric export.
- Models download on first use (about 3 GB, cached): `openai/whisper-large-v3-turbo`
  (HF hub, 1.6 GB), torchaudio `MMS_FA` (1.2 GB, `~/.cache/torch/hub`), `htdemucs`
  (HF hub, small).

Everything runs on Apple-silicon MPS where it works (demucs, Whisper, wav2vec2)
and falls back to CPU on failure. `--device cpu` forces CPU.

## Usage

```bash
# 1. (optional: analyze.py does this itself when lyrics.json is missing or older than score.ts)
npx tsx tools/align/export-lyrics.ts grown-not-crafted

# 2. analyse the take
python3 tools/align/analyze.py --song grown-not-crafted --audio songs/03-grown-not-crafted/audio/take.wav

# 3. sanity-check the result against the score (through applyTiming)
npx tsx tools/align/check-timing.ts grown-not-crafted
```

`<songId>` is the folder under `src/videos/`. The song folder resolves to
`songs/<songId>` if it exists, otherwise to the numbered `songs/NN-<songId>`
(so `grown-not-crafted` → `songs/03-grown-not-crafted`). Work files (stems, ASR
cache, `lyrics.json`, `report.txt`, test renders) live in `songs/<dir>/work/`,
which is gitignored.

| flag | default | |
|---|---|---|
| `--out PATH` | `songs/<dir>/timing.json` | output file |
| `--no-separate` | off | skip demucs, run ASR/CTC on the full mix (worse on dense mixes; snare detection degrades) |
| `--stems vocals.wav` | | use an existing vocal stem (e.g. Suno's own stem export) instead of demucs |
| `--asr-model ID` | `openai/whisper-large-v3-turbo` | any HF Whisper checkpoint (`openai/whisper-large-v3` is slower but can be better on singing) |
| `--asr-prompt` | off | prime Whisper with the lyric vocabulary (can help intelligibility; can also make it hallucinate lyrics into silence) |
| `--no-ctc` | off | ASR anchors only (roughly 4x worse starts, see below) |
| `--bpm N` | estimated | force the tempo (when Suno's tempo is far from the score and the estimate folds wrong) |
| `--downbeat-phase N` | estimated | force which beat of the grid (0..3) is "1" |
| `--device` | `auto` | `mps` / `cpu` / `cuda` |
| `--no-cache` | off | re-run Whisper even if `work/asr-<hash>.json` exists |

Runtime on the M1 Max for a 3.5-minute song: about 2 min cold (demucs 25 s,
Whisper 55 to 90 s, beats 12 s, CTC 6 s, features 10 s), about 50 s when the
stems and ASR are cached.

## Output: `timing.json`

```jsonc
{
  "version": 1, "songId": "grown-not-crafted",
  "source": { "audio": "songs/…/take.wav", "hash": "…", "analyzedAt": "…", "separation": "htdemucs",
              "asrModel": "openai/whisper-large-v3-turbo", "ctcModel": "MMS_FA" },
  "duration": 212.85, "bpm": 128.002, "scoreBpm": 128, "beatsPerBar": 4, "downbeatPhase": 0,
  "beatTimes": [0.352, 0.821, …],        // every beat of the recording
  "downbeatTimes": [0.352, 2.227, …],
  "scoreBeatTimes": [0.352, 0.821, …],   // real time of SCORE beat 0..bars*4 (the warp a TimeMap needs)
  "sections": [{ "id": "v1", "t0": 15.35, "t1": 30.35, "bars": 8, "scoreBars": 8, "anchored": true, "how": "…" }],
  "lines": [{ "index": 2, "section": "v1", "text": "Turn the letters into numbers", "voice": "lead",
              "t0": 15.37, "t1": 17.05, "detected": true, "confidence": 1.0,
              "words": [{ "text": "Turn", "t0": 15.37, "t1": 15.56, "confidence": 1.0, "method": "ctc" }, …] }],
  "env": { "fps": 60, "rms": […], "low": […], "mid": […], "high": […], "vocal": […] },   // 0..1 per frame
  "onsets": { "kick": [ … ], "snare": [ … ] },
  "stats": { … }
}
```

`lines[].index` is the index into `score.lines`, so there is one entry per score
line, including backing vocals and chops. `method` says how each word was found:

- `ctc`: wav2vec2 forced alignment that agrees with Whisper. This is the precise one.
- `asr`: Whisper only (bias-corrected).
- `interp`: syllable-weighted between located neighbours in the same line.
- `grid`: the line wasn't heard. It's placed at its score position through the
  warp, shifted by the offset of the nearest located line in the section.
  Treat `grid` words with `confidence` 0 as guesses.

The `env` bands are 20 to 150 Hz, 150 Hz to 2 kHz and 2 to 16 kHz. Each is
log-energy normalised to 0..1 per song (5th to 99.5th percentile). `vocal` is
the RMS of the vocal stem (without separation, it's a 300 Hz to 3.4 kHz band of
the mix).

## Using it in code

```ts
import { applyTiming, envAt, sinceOnset } from '../score/timing.ts';
import timing from '../../songs/03-grown-not-crafted/timing.json';

const { map, lines, sections, stale } = applyTiming(score, timing as SongTiming);
map.barToTime(24);          // where score bar 24 (chorus) really is
lines[21].words[3].t0;      // "it," in "We didn't build it, we grew it", in seconds
envAt(timing, 'low', t);    // 0..1 bass energy at t
sinceOnset(timing, 'kick', t) < 0.05;  // kick flash
```

`map` is built from `scoreBeatTimes`, so scene code written in score bars and
beats lands on the real bars even when Suno changed a section's length. Aligned
words also get `beat`/`beats` recomputed through the map. `stale` lists score
lines whose text no longer matches the analysis (you edited the lyrics after
analysing): re-run the aligner. `applyTiming(score, timing, { minConfidence: 0.3 })`
makes low-confidence words fall back to their musical position.

## How the pieces work (and why)

- **Beats.** Suno takes are quantised, so a regular grid is right. The DP
  tracker's beats get integer indices from their spacing (dropped or doubled
  beats can't shift the count). Then a Huber-robust piecewise-linear
  `time(beat)` with a curvature penalty follows slow drift and ignores jitter.
  Finally the whole grid is shifted onto the steepest energy rises
  (spectral-flux peaks run about 20 ms late).
- **Downbeat phase.** For each of the 4 phases it combines chroma change,
  low-band onsets and loudness change at the beat (audio z-scores) with votes
  from where aligned lyric lines start (lines are authored at bar starts). Both
  are printed in the report.
- **Text alignment.** Global Needleman-Wunsch over normalised words (numbers to
  words, spelled letters joined). Similarity is character edit distance plus a
  phonetic key. It supports 1:2 and 2:1 merges ("sail boat" vs "sailboat").
  Backing, chop and robot lines are cheap to skip. Short isolated matches and
  non-monotonic matches are dropped. Whisper timestamps that collapse onto one
  instant, or that stretch back to the previous word ("glued" long words), are
  marked unreliable.
- **CTC.** Unconstrained forced alignment on sung vocals derails across whole
  phrases. On the synthetic test it had a 350 ms p90 and multi-second failures.
  So a first unconstrained pass only measures Whisper's timing bias (about
  +0.1 s). The second pass is our own CTC Viterbi (`ctc.py`) over
  silence-delimited blocks of lines, with a garbage state between lines and
  every ASR-anchored word confined to its anchor ± 0.3 s. A CTC start is
  trusted when it falls inside the ASR word's span and didn't hit its window
  edge. Otherwise the candidates are arbitrated by a syllable-rate prediction
  from trusted neighbours.
- **Sections.** Every located line votes for its section's start (its score bar
  counted back to the section start), using a weighted median snapped to a
  downbeat and a monotonic LIS. Unanchored sections share the leftover bars
  between anchored neighbours. The anchored section keeps its score length;
  Suno mostly stretches or trims instrumental parts. Then they're nudged
  (±2 bars max) to a strong energy/timbre change. The score-beat warp uses the
  located lines as knots, maps beats 1:1 and holds surplus beats at the end of
  a section.
- **Outlier lines.** A located line whose offset from the warp differs from its
  section's typical offset by more than max(1 s, 2 beats) is re-placed from the
  grid (a wrong anchor dragged it).

## Testing without a real take

`make_synthetic.py` renders every lyric word separately with macOS `say`. Each
word is trimmed, pitch-shifted to a melody note, time-stretched to about 90% of
its nominal length, humanised ±25 ms and placed on a timeline with light reverb
over a synthesised drum/bass/pad arrangement that follows the score sections.
It writes the exact ground truth (`truth.json`: words, beats, downbeats,
sections, kick/snare times). `evaluate.py` compares a timing file to it.

```bash
python3 tools/align/make_synthetic.py --song grown-not-crafted --variant basic         # 128 BPM, score structure
python3 tools/align/make_synthetic.py --song grown-not-crafted --variant restructured  # 125.5 BPM, 6-bar intro, 12-bar drop2, drop1 chops unsung
python3 tools/align/make_synthetic.py --song grown-not-crafted --variant sung          # lead = macOS singing voice "Good News", 4x time-compressed
T=songs/03-grown-not-crafted/work/test/basic
python3 tools/align/analyze.py --song grown-not-crafted --audio $T/mix.wav --out $T/timing.json
python3 tools/align/evaluate.py --truth $T/truth.json --timing $T/timing.json
```

Results (absolute error of word starts vs ground truth over all sung words,
backing/chops included; the lead-line p90 is in brackets):

| variant | median | p90 | p95 | beats | sections | downbeats |
|---|---|---|---|---|---|---|
| basic | 21 ms | 94 ms (73) | 139 ms | 3 ms | 3 ms | 100% |
| basic `--asr-prompt` | 20 ms | 84 ms (70) | 128 ms | 3 ms | 3 ms | 100% |
| restructured (WAV or MP3) | 22 ms | 86 ms (82) | 137 ms | 2 ms | 2 ms | 100% |
| basic `--no-separate` | 19 ms | 94 ms (94) | 126 ms | 3 ms | 3 ms | 100% |
| basic `--no-ctc` | 80 ms | 223 ms (210) | 258 ms | 3 ms | 3 ms | 100% |
| sung (stress test) | 48 ms | 452 ms (463) | 487 ms | 2 ms | 2 ms | 100% |
| sung `--asr-prompt` | 38 ms | 447 ms (457) | 489 ms | 2 ms | 2 ms | 100% |

Drum onsets with the instrumental stem, ±30 ms: kick about 77% precision / 88%
recall, snare about 88% / 99%. Without separation, snare precision drops to
about 36%.

The synthetic vocals are TTS, so they're easier than real singing. The `sung`
variant (a singing TTS voice squeezed 4x, barely intelligible) is the
pessimistic bound. Whisper anchors only 119 of 438 words there. Beats and
sections stay exact, and the median is still under 50 ms, but about 45% of
words are grid-placed and the p90 is about half a second. See "Known failure
modes".

## Known failure modes and what to do

- **Low intelligibility (the real risk).** Whisper can't recognise mumbled,
  heavily processed or stacked vocals. Few anchors then means CTC gets
  unconstrained and lines fall back to `grid`. Check the report's
  `words located from audio` count and the `!` lines. Remedies, in order:
  1. Try `--asr-prompt`. It helped on every synthetic test.
  2. Try `--asr-model openai/whisper-large-v3`.
  3. Export Suno's own vocal stem and pass `--stems`.
  4. Pick a take with clearer diction; the song README already says to pick
     for diction.
- **Lyrics differ from the score** (Suno skips, repeats or ad-libs; the Final
  Chorus in the Suno sheet drops "It talks" and adds "(We don't know what we
  made)"). Unsung score words become `interp`/`grid`, and extra sung words are
  ignored. For real fidelity, edit `score.ts` to match what the take sings and
  re-run (lines are matched by index, and `applyTiming` reports `stale` lines).
- **Tempo far from the score** (Suno ignores BPM requests sometimes). The
  estimate is folded ×½/×2 towards the score BPM and a warning is printed. If
  it folded wrong (e.g. 96 vs 128), pass `--bpm`.
- **Downbeat phase wrong** (strong off-beat accents, lines starting on
  pickups). The report prints audio and lyric evidence per phase; override
  with `--downbeat-phase`. Section starts snap to downbeats, so a wrong phase
  shifts sections by a beat.
- **Structure changes.** Sections without located lyrics are placed by bar
  counting and an energy nudge. A repeated chorus that isn't in the score, or
  an extra instrumental section, is absorbed into its neighbours: the warp
  holds the section's last score beat over the surplus. Check the sections
  table (`real N bars vs score M` notes). Add the section to the score if Suno
  really added one.
- **Tempo changes / rubato.** The grid follows gradual drift. Abrupt tempo
  changes or free-time passages aren't modelled; the report's
  `median |tracker-grid|` grows. Half-time feels are fine (same tempo).
- **Backing vocals, chops, whispers, robot voices** are often not recognised
  and overlap the lead. They're optional in the alignment and usually come out
  as `grid` or `interp` with low confidence.
- **Word end times** come from the CTC span extended to where the vocal energy
  decays, capped at the next word. They're good for highlighting, but less
  precise than starts (about 35 ms median on the synthetic tests).
- **Whisper on MPS** is slow with batching, so segments are decoded one at a
  time with a token cap. Cold ASR takes 1 to 2 min. The first run also
  downloads models.
- **Drum onsets** are heuristics (band flux plus attack refinement). The
  kick-click vs snare decision needs the instrumental stem. On `--no-separate`
  the snare list is noisy.

## When the real Suno take arrives

1. Put it in `songs/03-grown-not-crafted/audio/` (WAV preferred; MP3 works).
2. If you changed the lyrics to match the take, save `score.ts`. The analyzer
   re-exports `lyrics.json` when `score.ts` is newer.
3. Run `python3 tools/align/analyze.py --song grown-not-crafted --audio songs/03-grown-not-crafted/audio/<take>.wav`.
4. Read the report:
   - tempo vs score;
   - downbeat evidence;
   - the sections table (all key sections `ANCHORED`?);
   - the per-line list (`!` = not heard; method string C/A/i/g per word);
   - the unmatched words.
5. Fix what's needed with `--bpm`, `--downbeat-phase` or a lyric edit, and re-run
   (stems and ASR are cached, so a re-run takes about 50 s).
6. Run `npx tsx tools/align/check-timing.ts grown-not-crafted`, then render.
   Scenes pick up `timing.json` through `applyTiming`.
