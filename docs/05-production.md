# Production pipeline (per song)

```
1. Lyrics + Suno prompt ........ songs/NN-slug/lyrics.md
2. Generate in Suno (you) ...... pick the take; save a Persona when a voice is right
3. Drop audio .................. songs/NN-slug/audio/<take>.wav (or .mp3)
4. Analyze + align ............. python3 tools/align/analyze.py --song <id> --audio <file>
                                 → beat grid, downbeats, sections, per-word timings, envelopes
5. Score ....................... src/videos/<id>/score.ts (sections + lyric lines)
6. Scenes ...................... src/videos/<id>/*.ts, authored in bars/beats/lines
7. Preview ..................... /studio/?video=<id>  (scrub, 16:9 ↔ 9:16)
8. Review stills ............... render/frames.ts --sheet (every section, every shot)
9. Render ...................... render/render.ts → 16:9 master + 9:16 + 1:1 cuts
10. Ship ....................... the site plays the live version; MP4s go to socials
```

## Before a Suno take exists

`tools/synth` renders a timing-exact instrumental scratch track from the score (drums, bass, chords, a guide melody that "sings" the lyric rhythm), plus an `events.json` of every hit. That lets the video be built and reviewed with a real beat before the song exists. `npm run synth -- <id>`.

## When the Suno take lands

1. Put the file in `songs/<NN-slug>/audio/`.
2. Run the alignment pipeline. It separates vocals, tracks beats and downbeats, transcribes with Whisper, forced-aligns to the known lyrics, snaps sections, and writes `timing.json`.
3. Copy or link `timing.json` to `public/timing/<id>.json`. The video picks up the real beat grid and word times automatically; kicks and snares come from onset detection.
4. Re-review stills. Real songs drift from the scratch arrangement, so shots authored against section ids and line indices follow the audio, and only a few timing-sensitive moments need touch-ups.

## Mixed media (next experiment)

The engine can composite real video-model footage as a layer, either treated with the CHERENKOV finish (cyanotype on paper, emissive on night) or used as rotoscope reference under the code animation. Worth testing on one song (e.g. No. 08's shoreline, No. 12's cosmic sequence) to see whether a mixed style beats pure code. Pure code keeps the site's live and responsive advantages, so video would be additive, not a replacement.
