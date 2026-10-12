# show-score: the scene score, composed in code

**Builder:** `show-score` (briefed by the director). **Brief:** [docs/show-music.md](../../show-music.md) §2, the eight cues A-H. The user decided (2026-10-11) the score is written by us, in code, and rendered with real sample libraries, not made with Suno.

## State (2026-10-11)

- **Phase 1, the test: cue A `midnight-kitchen` under scene 02 "So Far" (A Fable). Done and accepted by the director; the user is listening.** Two levels went out: A (the brief: -24 LU under the lines) and B (+3 dB: -21 LU, the vamp's level). **B is the default** unless the user says otherwise. Test files: the session scratchpad `show-score/test/`.
- **Phase 2 (now): cue F `the-kettle`** (14 The Kettle; 16 Alarmist until the fight breaks), with a test mix of 14 from the 14 r1 film; then **cue C `small-hours`** (06; 13 after lamp-on; the end of 16; 18).
- **Held:** the `score:` front-matter key in tools/voice, until the user answers on the test. Then re-mixing every scene.

## The toolchain (outside the repo, never committed)

- `~/.local/share/iabied-score/`: `venv/` (numpy, scipy, soundfile, mido, pyloudnorm, matplotlib), `lib/` (the sample libraries), `bin/sfizz_render`.
- **sfizz_render is patched with a `--f32` flag** (the patch is `tools/score/sfizz-f32.patch`). The stock client writes 16-bit PCM only, too noisy for parts rendered 30-40 dB down. The patch adds the flag; with it, the WAV header says IEEE float, 32 bits, and each block's float buffer is written as is instead of through `drwav_f32_to_s16`. Without the flag it behaves as before. `tools/score/sampler.py` always passes `--f32`.
  - Source: `~/.local/share/iabied-score/src/sfizz` (github.com/sfztools/sfizz at f5c6e29), the original file kept as `clients/sfizz_render.cpp.orig`; `bin/sfizz_render` links to `src/sfizz/build/library/bin/sfizz_render`.
  - Rebuild after a fresh checkout: `cd ~/.local/share/iabied-score/src/sfizz && patch -p1 < <repo>/tools/score/sfizz-f32.patch && cd build && ninja sfizz_render` (just the client relinks, seconds).
- **sfizz `--use-eot` stops at the last event it plays**, not at the end-of-track's delay: `tools/score/sampler.py` writes an unused controller (CC 102) at the file's end so the ring-out renders.

## In the repo

| path | what |
|---|---|
| `show/score/<cue>.py` | the cue as a score: tempo, key, parts, a chord chart and melody strings per section, the mix, the forms |
| `tools/score/notation.py` | the notation (melody strings, chord charts, comping, bass lines, pedalling, bowed swells, brushes, clock) |
| `tools/score/theory.py` | pitch names, chord symbols, voicings |
| `tools/score/sfz/` | the SFZ mappings (`$LIB/...` sample paths) and `make_sfz.py`, which writes them with tunings measured from each sample |
| `tools/score/render.py` | a cue in a form -> stems, mix (wav, m4a), MIDI, events JSON; `--loop` folds the ring-out onto bar 1 |
| `tools/score/synth.py` | celesta (modal), brushes, the clock, the felt piano's key noises; all seeded |
| `tools/score/dsp.py` | filters, the shared room (synthetic IR), loudness (ffmpeg ebur128, as tools/voice), true peak |
| `tools/score/mixscene.py` | the cue under a scene's own buses (out/voice-mix), ducked, carved, handed to the vamp |
| `tools/score/qa.py` | every measurement, plus spectrogram and piano-roll PNGs |
| `tools/score/spot.py` | the spotting sheet: dialogue against the bar grid; `--fit` searches tempo and start |

Commands (repo root; `PY=~/.local/share/iabied-score/venv/bin/python`, renders with `nice -n 10`):

```bash
$PY -m tools.score.spot book-02 --bpm 82                      # what is said in every bar, and the pauses
$PY -m tools.score.render midnight-kitchen --form scene --out DIR
$PY -m tools.score.render midnight-kitchen --form loop --loop --out DIR
$PY -m tools.score.qa cue DIR
$PY -m tools.score.mixscene book-02 --cue DIR --out MIX [--gap-lu -15]
$PY -m tools.score.qa scene MIX --final FILM.mp4
```

## Decisions

- **Felt piano: Salamander Grand V3's 9 softest layers**, each voice through a velocity- and key-tracked low-pass, a 6 ms attack, its key-release and pedal noises, plus synthesized key thumps. Compared on the same music, loudness-matched, against the VSCO 2 and VCSL uprights with the same treatment. Salamander had the softest hammer transient (-1.9 dB onset brightness), the fullest low end and 9 layers; VCSL was darker but has 2 layers and a higher floor; VSCO was thin below 100 Hz with the hardest attack.
- **Celesta: modal synthesis** (bar modes 1, 2.76, 5.40, 8.93 over the fundamental, felt hammer). Compared on isolated notes A4-G6 against VCSL glockenspiel an octave down (`glock-low.sfz`): the modal one's attack is 5% inharmonic and -23.8 dB above 2 kHz, with all its energy in the fundamental after 150 ms; the glockenspiel's attack is 55% inharmonic, -3.5 dB above 2 kHz and smeared (34 ms rise), so every note would land in the speech band.
- **Bass lines are half notes or shorter:** pizzicato dies within a second, so a whole note leaves a hole (measured: an 8 dB dip under "They're selling something." until fixed).
- **Cue A at 82 BPM, not 84:** `spot --fit` found 82 puts bars 5, 13 and 17 (three of the four section changes) in 02's pauses with bar 1 at 0.00 s.
- **Level:** "24 LU under the dialogue, another ~6 dB under each line" is read as -24 LU under the lines and -18 LU in the pauses (`SCORE_GAP_LU`). The duck holds through gaps under 0.7 s, so it never pumps in quick back-and-forth. Measured at the spec, the score is 6-14 dB under 02's room tone in every band, so there is also a +3 dB mix (`--gap-lu -15`: -21 LU under the lines, the level of the existing vamp).
- The new mix is built from the scene's own buses; the rebuild of the live mix matches it to -113.6 dB, so the new film differs from the live one only by the score.

## Next step

Compose cue F `the-kettle` against 14's timing (`spot book-14`). The kettle starts to hiss at 34.98 s in 14: any accent there lands one frame after it (a `picture=` mark; the QA checks it in the decoded film). Then the 14 test mix from `out/scenes/book-14_1920x1080.mp4` once the 14 r1 film exists, then cue C. tools/voice integration waits for the user.
