# No. 19 · wl-d (bridge + prayer; the museum labels, the borders): working note

Brief: `docs/progress/19-where-theres-life-briefs.md` › Every builder and wl-d. Scratch: `<scratchpad>/wl-d/`. Port 5254 for snapshot runs (`npx vite build --outDir <scratch>/wl-d/dist --emptyOutDir`, then `npx vite preview --outDir <scratch>/wl-d/dist --port 5254 --strictPort --host 127.0.0.1`, then frames with `--base http://127.0.0.1:5254`). A full-film load takes about 2–3 min; a frame takes about 8–10 s on the loaded machine.

## Done (all committed and pushed)
- `heroes/wl-label.ts`: museum labels and the title board, lit by the hall's analytic light (HALL_GLSL) and matched to WL.label. Meter label shots with `hallGrade(cin, t, { meter: { p: lab.face(), n: lab.normal() } })`.
- `heroes/wl-border.ts`: the borders as stitch plans (bars, generic beasts, specials, callbacks, the gilt dawn thread, a 'blank' span), and `BORDER_PANEL` per panel. B builds p1/p2's bands from it; A will wire `hall.borders()` (p7's borders are inside my own Panel 7 plan: tell A to skip p7, or drop mine).
- `sections/d-time.ts`: all word times; the key change's hit is the first band onset after the spoken "nothing." (239.26).
- `sections/bridge-panel.ts`: Panel 7's plan (speak/vote, LIVE WELL in gold, bathe, read, tennis, teach, sing, pub and darts, homework / kitchen dance / old man and cat, the borders with the sheep). INK_UNDER is off because the kit's ink decals produce NaN on this plan (reported to wl-a; repro `--q '&wlonly=ink'`).
- `sections/bridge.ts`: shots B0–B5 (see EDIT.md › D), stitching scheduled on the words, the needle at the working edge, metered.
- `sections/prayer-sampler.ts` / `prayer-frame.ts` / `prayer.ts`: the sampler on the south wall, the verse stitched as sung, the time-lapse of years (sun patches through the east window, the fade stand-in on iCol, dust on the glass), the house, the label, then E's needle (pierce on "not", taut on 239.26).
- `sections/d-label-shot.ts`: Panel 7's label (Lewis), the camera shared across the bridge→prayer cut.
- EDIT.md › D: shot tables, APIs, recipes.

## Next
1. Review round 1 at full size (frames in `<scratch>/wl-d/r3`), then 9:16 (`--w 1080 --h 1920`).
2. Switch the sampler's fade to `w.fade(k)` when wl-a lands it (prayer-frame.ts › fade()).
3. Turn INK_UNDER back on when the kit's ink NaN is fixed.
4. B's props (pillar box, ballot box, tub, net, dartboard, table) when they land: swap my stand-ins in bridge-panel.ts.
5. qa-fit for 190.8–240.1 in both aspects.
