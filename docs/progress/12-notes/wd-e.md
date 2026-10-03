# wd-e (builder E) · No. 12 bd + outro (the aliens' star atlas; View 7; the Coda; the end card)

Spans on screen (video.ts): bd 228.14–259.03, outro 259.03–303.2. First sung words 228.26 (bd), 259.64 (outro).

## What I found in the take
- **The outro is not silent after "longer".** There's a 0.3 s breath, then the full band and a wordless choir crash in at **270.13** (the swell, a downbeat: the snares after it land every 2 beats at 68 BPM). It holds loud until **≈295.1** (the drop), then the piano decays to silence by ≈300. `bd-time.ts` finds both from the loudness envelope (`clock.audio.env`). The Coda rides the swell.
- **The breakdown is full**, with strings and bass, through ≈252. It goes quiet from 252 to 270: "been … at all", then the whispered outro.
- **wd-d's br hand-off** (their message): br ends on a woodblock night print with every star machine blue (#3D7BFF); unclaimed stars are washi. I asked wd-d to tilt up so the sky fills the frame by ≈228.0. bd opens on the atlas's sky filling the frame: a match on sky.

## Done (round 1 of the outro; bd not started)
- `sections/bd-time.ts`: word times for bd and outro, keyed by line and word text; the swell and the drop come from the envelope.
- `copy.ts` › `E_BD` (every word of the atlas, written but not yet drawn), `E_OUTRO`.
- `sections/outro.ts`:
  - O1/O2: View 7, all black (night frame). One swallow is printed back in colour on "world": keyline, then colour. It sings, then the black takes it on "longer" (`inkBirds`). A slow push toward it. heat is 0 so its colours aren't bleached.
  - O3: the Coda (`outro-coda.ts`). O4: the colophon (`outro-colophon.ts`).
- `sections/outro-coda.ts`: No. 01's watershed (`heroes/terrain.ts`, built lazily in `prepare()`, ≈1.3 s), engraved in light.
  - On the swell: looking straight down, ONE road lights from its source to the sea, with the tag THE STORY YOU JUST HEARD.
  - +2 bars: every road lights and the camera cranes down to an oblique view.
  - +4 bars: the sea flares, tag THE ENDING.
  - +5 bars: the light drains back up to the sources, and a spark is left at the story's source (NOT YET BEGUN).
  - SHARED.coda is engraved line by line at the top. It fades at the drop.
- `sections/outro-colophon.ts`: the end card, the series' colophon (okuzuke) on washi on the bench. It shows the series, END OF THE SERIES, SHARED.endCard, the seal, and in the margin the publisher's mark and the edition.

## Outro polish list (from round 1 frames, 16:9 only so far)
1. Coda oblique view (≈281–294): the latest camera (`CAM.low` along 0.88 / side 20 / h 34) is OK at 281 and 286. At 293 the drain is murky, and NOT YET BEGUN projects to the top-left corner with no visible spark. Choose a framing where the story's source is in frame, low (try a larger `side`, or aim between the source and the sea), and make the drain read clearly.
2. ≈277.6: the all-roads ignition mid-crane looks like a field of specks (rivulets). Rivulet head glow is already lowered to 0.15. Check again; consider revealing rivulets after the rivers.
3. Straight light streaks appeared when the camera was low among the ridges (ribbon vertices behind the camera). Keep the camera high, or clip.
4. Check 9:16 for everything: the Coda's type box, the tags, the colophon.
5. The engraving's cutting glow was made smaller; check it.
6. The bird: check its look full size after the heat fix. Maybe push closer.

## Next (bd, the big build): plan
`sections/bd.ts` + `bd-atlas.ts`.
- **The object:** an open folio celestial atlas, lit by one warm lamp. The double-page plate is a deep-blue aquatint night (WD.atlasNight) with the stars and constellation figures left in the paper, the figures hand-washed in colour.
  - Draw the plate in Canvas2D at about 6144×4096. Do paper fibre and aquatint grain in the shader.
  - Stars are instanced starburst SDFs on the curved page surface, so each can flare machine blue and go out.
- **Labels:** title cartouche COELUM ALTERUM / TAB. XII. Their AI is the constellation CUSTOS (a lantern on a crook, gold wash).
- **The wall:** blue-black ink spreading from Earth's direction (procedural, with a noisy boundary). HIC FUERUNT STELLAE is reversed out of the ink.
- **The treaty:** LINEA PACIS along the boundary (a dotted line with a rose outline-colour band), plus two seals: theirs vermilion with the lantern, ours blue with a ring.
- **Inside the ink:** a tiny ⊕ TERRA at the heart of the wall, and ghost young worlds.
- **The end:** the book closes on "never been … at all".
- **Shots:** B1 228.1 (open on their sky, pull back; CUSTOS washes in on "AI right") · B2 235.0 (the wall spreads on "wall", stars flare blue and go out on "eaten stars", treaty line on "night") · B3 242.0 (push to TERRA) · B4 245.3 (young worlds) · B5 251.4 (pull back, the book closes) → black by 259.
- Lyrics: NIGHT. Captions: wd-print `slip()`. Words are already in `E_BD`.
- Then the EDIT.md › E block, qa-fit in both aspects, and 3 review rounds per section.

## Exact next step (resume)
1. Fix outro polish item 1, then render:
   `npx tsx render/frames.ts --video world-3d --at 265,270.4,273,277.6,281,286,290,293,298 --out <scratch>/wd-e/o5 --sheet`
   Run it again with `--w 1080 --h 1920`.
2. Build bd (plan above).
