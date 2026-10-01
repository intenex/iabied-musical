# Read-along lyrics (required in every video)

Every sung line is on screen, word-synced, so viewers can read along. This is not optional and not a subtitle track: it's part of the design and holds to the same quality bar as the rest of the frame.

## What the shared layer does (`src/cinema/kit/lyrics.ts`)

The song runtime draws it automatically after each section's HUD, from the aligned word times in `timing.json`.

- **Arrival:** a line arrives about 0.4 s before its first word, behind a thin light sweep, with every word dimly visible so the viewer can read ahead.
- **The fill:** each word fills with a hot karaoke sweep over its sung duration (word `t0` → `t1`). There is a light blade at the sweep edge, a pop, and a chromatic split that converges on the onset. Sparks fly off the fill edge, and the lit part blooms through the HDR overlay (`cin.glow`), so the text glows like light in the scene.
- **The cursor:** a Cherenkov bar glides under the word being sung.
- **Exit:** lines leave with a rise and blur. When the singer runs one line into the next, the newest line takes the anchor and the outgoing one eases up out of its way, across section changes too, so read order stays top-to-bottom. A line never starts its exit before its last word ends. Never move a line's `place` to dodge an overlap.
- **Backing vocals:** shown as a smaller echo (serif by default; a section can set `backFont`, e.g. `'mono'` when the machine voice echoes itself). An echo leaves 0.7 s after its last word, and hands over to the next line of any voice across a section change. Only the song's very last line holds longer (2.2 s).
- **Voice defaults:**
  - Chorus and drop lines: extruded Big Shoulders caps.
  - Verses, pre-choruses, bridge and outro: Fraunces italic.
  - Machine voice (whisper or robot): red or blue Martian Mono.
- **Unsung lines:** optional lines the take never sang (`detected === false`) are skipped.

## What each section does: `lyrics(ctx, t) → LyricLook`

Style the layer for the shot at time `t`:
- `place`: `'low'` (default), `'high'`, `'mid'` or a 0..1 fraction of the frame height. `x` and `align` set the horizontal position.
- `theme`: `'night' | 'blue' | 'red' | 'paper'` (use `paper` for dark text on light sets).
- `font`, `scale`, `width`.
- `pulse`: kick-driven glow.
- `mode: 'quiet'`: only when the shot's own hero type already shows the same words legibly at that moment. The line is still shown, just smaller and calmer.

Rules:
1. **Never hide a sung line.** The viewer must be able to read every word as it's sung.
2. **Keep the lyric zone clear.** Move a section's own HUD text (readouts, typed transcripts, labels) away from where the lyrics sit, or move the lyrics.
3. **Legibility first, then flash.** Keep it readable at phone size in 9:16. Use `paper` on light sets, and pick placements where the background behind the text is calm.
4. **Integrate.** Choose placement per shot so the words belong to the composition (e.g. high when the hero is low, beside the hero in wide shots, centred in black moments). Tie `pulse` to the kick in high-energy sections. Sections may add their own in-scene lyric treatments (3D type, words in the world) on top, but the read-along line stays.
5. **Sync is sacred.** The layer uses aligned word times. If a word looks early or late, fix the timing (see [06-sync.md](06-sync.md)), never the visuals.
