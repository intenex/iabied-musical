# tools/synth: offline scratch-track synthesizer

Pure TypeScript DSP (no audio npm deps). It renders an instrumental scratch mix of a
song straight from its `Score` so the video can be timed and previewed before the real
(Suno) recording exists. Timing is sample-exact to the score's `TimeMap`.

```sh
npm run synth -- grown-not-crafted            # = npx tsx tools/synth/render.ts grown-not-crafted
npx tsx tools/synth/render.ts grown-not-crafted --buses --spec=/tmp/spec.png
```

Flags: `--buses` prints per-bus and per-return RMS by section (mix debugging),
`--spec[=<png>]` writes an ffmpeg `showspectrumpic` (default `out/synth/<id>.spectrogram.png`),
`--no-m4a` skips the AAC encode, `--out=<dir>` changes the output folder.
Rendering 210 s takes about 15 s on an M1 Max. Output is deterministic: every random
choice comes from seeded PRNGs, so re-renders are bit-identical.

## Outputs (`public/audio/`)

| file | notes |
|---|---|
| `<id>.scratch.wav` | 48 kHz 16-bit stereo (TPDF dither), gitignored |
| `<id>.scratch.m4a` | AAC 192 kbps. Uses ffmpeg's `aac_at` (Apple AudioToolbox) when available. ffmpeg's native `aac` overshoots ~3 dB on this material, so it is only the fallback. Decodes sample-aligned with the WAV |
| `<id>.events.json` | what the video reacts to (below) |

### events.json

All times are in seconds from the start of the file.

- `bpm`, `beatsPerBar`, `key`, `sampleRate`, `duration`
- `sections[]`: `{id, kind, label, bar, bars, energy, t0, t1}`
- time arrays: `kick`, `snare` (snares plus claps), `clap`, `hat`, `openHat`, `crash`, `tom`,
  `typewriter` (humanized keystrokes), `ding`, `chirp`, `impact`, `robot`
- `bass[] {t, midi, dur}`, `chord[] {t, symbol, notes}` (changes only), `arp[] {t, midi}`, `bell[] {t, midi}`
- `lead[] {t, midi, dur, word, voice: 'lead'|'backing', line}`: guide-melody notes, one per lyric word
- `chop[] {t, midi, dur, word}`: vocal-chop stabs, including 1/16 re-triggers
- `breath[] {t, dur, word, voice: 'spoken'|'whisper'}`: unpitched words
- segments: `riser[] {t0,t1}`, `reverse[] {t0,t1}` (reverse-cymbal swells), `fill[] {t0,t1,kind}`,
  `stutter[] {t0,t1,kind:'repeat'|'tapestop', slice?}`
- `env: {fps: 60, rms[], low[], mid[], high[]}`: per-frame RMS of the final mix. Bands are
  <150 Hz, 150-2500 Hz and >2500 Hz, each normalized to its 99.5th percentile and clamped to 0..1.
  Frame `i` covers `[i/60, (i+1)/60)`.

Glitch edits (beat-repeat, tape-stop) are applied to the rendered audio, and every event list is
remapped through them. Hits inside a beat-repeat are replicated at each slice, and hits inside
a tape-stop move to where the slowing tape actually plays them (or are dropped if it never gets
there). The events therefore describe exactly what is audible.

## Layout

```
render.ts            CLI: arrange -> bus inserts -> edits -> returns -> master -> files + checks
core/
  engine.ts          buses, sends, scratch buffers, seeded rng/noise, event log
  osc.ts env.ts      PolyBLEP saw/pulse, sine/tri; ADSR + decay envelopes
  filters.ts         RBJ biquads, Simper SVF (cheap modulation), one-poles
  saturation.ts      tanh drive, soft/knee clip, fold, bitcrusher
  dynamics.ts        compressor (optional key), trigger sidechain ducking, true-peak look-ahead limiter
  reverb.ts delay.ts Freeverb, ping-pong delay
  edits.ts           beat-repeat / tape-stop + event remapping
  master.ts          HPF -> glue comp -> knee clip -> TP limiter, drive solved to a LUFS target
  analysis.ts        BS.1770 loudness, range stats, 60 fps band envelopes
  theory.ts melody.ts chord parsing/voice-leading; guide melody from lyrics (expandLine)
  inserts.ts wav.ts  bus insert factories; 16-bit WAV writer
instruments/         drums+typewriter, bass (808/saw/reese/sub), synths (supersaw/pluck/FM bell),
                     voice (lead phrase, formant chops, breath, robot buzz), fx (riser/impact/chirps)
songs/<id>.ts        per-song arrangement (a SongDef)
```

## Adding a song

Create `songs/<id>.ts` that default-exports a `SongDef` (`core/song.ts`):
`{ id, score, duration?, arrange(e), returns: {verb, big, delay}, master? }`.
Inside `arrange`, walk `score.sections`, render notes with the instruments into `e.bus(...)`,
push matching entries into `e.ev.*`, queue glitch edits in `e.edits`, and attach bus inserts
(ducking, EQ). `buildGuide(score, e.map, ...)` gives one pitched note per lyric word for a
guide melody. Then run `npx tsx tools/synth/render.ts <id>`.
