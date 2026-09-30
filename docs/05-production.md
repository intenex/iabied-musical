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

1. Put the file in `songs/<NN-slug>/audio/` (keep the original; a WAV decode for analysis is gitignored).
2. Run the alignment pipeline (`tools/align/analyze.py`) and pass its QA gate. See [06-sync.md](06-sync.md) for the stages and the sync sheet review that every take must pass.
3. Read the report before trusting it. Suno rearranges freely. Take 1 of No. 03 had a 5-bar intro, 14-bar choruses with a 3-bar instrumental in the middle, no "It talks" in the final chorus, and a nine-bar chant in the final drop. When sections come out stretched or squeezed, rewrite the score to the real structure (section lengths, line positions, repeats) and re-run until every section is anchored or placed by a sensible bar count.
4. Copy `timing.json` to `public/timing/<id>.json`, encode the take to AAC at `public/audio/<id>.m4a`, and point the video's `audio.src` at it. The video then picks up the real beat grid and word times; kicks and snares come from onset detection. The renderer prefers `<id>.m4a` over the scratch track.
5. Re-review stills. Scenes should cut on aligned line times (`lineShots`, `c.linesIn`), and key treatments on the lyric text rather than on fixed bars or line indices, so they survive re-arrangement. Chorus pickups that start before the downbeat pull the chorus scene in early.

## Rendering and shipping a Cinema film

1. Build the render bundle from a clean checkout of the commit you're shipping, so HMR from ongoing work can't disturb it. A git worktree works well: `vite build --outDir out/dist-rc`, then `vite preview --outDir out/dist-rc --port 5180`.
2. Render both aspects, for example `npx tsx render/render.ts --video grown-3d --workers 2 --w 1920 --h 1080 --base http://127.0.0.1:5180 --crf 20 --maxrate 16M --audio public/audio/<id>.m4a --out out/<id>_final_1920x1080.mp4`, and the same with `--w 1080 --h 1920`. On an M-series Mac a 3:46 song takes 10–20 minutes per aspect.
3. Phone cuts under 30 MB (for messaging): `bash render/phone.sh out/<file>.mp4 <highlight_start> 45`.
4. **Streaming (free, full quality): Cloudflare Pages.** `bash render/hls.sh <landscape.mp4> <portrait.mp4> out/films-site/<id>/<release>` packages adaptive HLS into a versioned folder (segments are cached as immutable, so every new render needs a new `<release>` name, e.g. `r3-color-fix`) (1080p/720p/480p, 4 s fMP4 segments, all under Pages' 25 MiB per-file cap, with a `_headers` file for CORS and content types). Then `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main`. The streams live at `https://iabied-films.pages.dev/<id>/<release>/{landscape,portrait}/master.m3u8`. Keep earlier releases in `out/films-site` when redeploying if anything still points at them, because a Pages deploy replaces the whole site. Pages bandwidth is free and unlimited.
5. **Fallback cuts:** 1280×720 and 720×1280 H.264 at about 1.2 Mbps go in `public/films/` (gitignored; regenerate from the renders) and deploy with the site.
6. **Catalog:** `film: { landscape, portrait, fallback, score }` on the song. The theater streams the film (native HLS in Safari, hls.js elsewhere), picks the vertical cut when the frame is taller than wide, and falls back to the MP4s if the stream fails.

## Mixed media (next experiment)

The engine can composite real video-model footage as a layer, either treated with the CHERENKOV finish (cyanotype on paper, emissive on night) or used as rotoscope reference under the code animation. Worth testing on one song (e.g. No. 08's shoreline, No. 12's cosmic sequence) to see whether a mixed style beats pure code. Pure code keeps the site's live and responsive advantages, so video would be additive, not a replacement.
