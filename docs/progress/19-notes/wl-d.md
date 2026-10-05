# No. 19 · wl-d (bridge + prayer; the museum labels, the borders): working note

Brief: `docs/progress/19-where-theres-life-briefs.md` › Every builder and wl-d. Scratch: `<scratchpad>/wl-d/`. Port 5254 for snapshot runs (`npx vite build --outDir <scratch>/wl-d/dist --emptyOutDir`, then `npx vite preview --outDir <scratch>/wl-d/dist --port 5254 --strictPort --host 127.0.0.1`, then frames with `--base http://127.0.0.1:5254`). A full-film load takes about 2–3 min; a frame takes about 8–10 s on the loaded machine.

## Done (all committed and pushed)
- `heroes/wl-label.ts`: museum labels and the title board, lit by the hall's analytic light (HALL_GLSL) and matched to WL.label. Meter label shots with `hallGrade(cin, t, { meter: { p: lab.face(), n: lab.normal() } })`.
- `heroes/wl-border.ts`: the borders as stitch plans (bars, generic beasts, specials, callbacks, the gilt dawn thread, a 'blank' span), and `BORDER_PANEL` per panel (p4 dogLion at 3.95 for A, p7 sheep at 5.0). B builds p1/p2's bands from it; A's `hall.addBorders` skips p7 (its borders are in my Panel 7 plan).
- `sections/d-time.ts`: all word times; the key change's hit is the first band onset after the spoken "nothing." (239.26).
- `sections/bridge-panel.ts`: Panel 7's plan (speak/vote, LIVE WELL in gold, bathe, read, tennis, teach, sing, pub and darts, homework / kitchen dance / old man and cat, the borders with the sheep). The ink underdrawing is on (INK_UNDER).
- `sections/bridge.ts`: shots B0–B5 (see EDIT.md › D), stitching scheduled on the words, the needle at the working edge, metered.
- `sections/prayer-sampler.ts` / `prayer-frame.ts` / `prayer.ts`: the sampler on the south wall, the verse stitched as sung, the time-lapse of years (sun patches through the east window, the kit's w.fade, dust on the glass), the house, the label, then E's needle (pierce on "not", taut on 239.26).
- `sections/d-label-shot.ts`: Panel 7's label (Lewis), the camera shared across the bridge→prayer cut.
- EDIT.md › D: shot tables, APIs, recipes.

## Rounds so far (full size, both aspects)
- r3: NaN/black frames traced to the kit (inside-out threads, ink quads metres wide), fixed by wl-a; E's frame NaN fixed by wl-e.
- r4: the 16:9 frames now hold the whole hanging with a wall strip for the lyric; captions are stitched with their words.
- r5–r7: labels through the inverse-AgX LUT; the time-lapse light tamed; the needle macro aimed at ifStart, with the pull-back reveal on the hit.
- r8–r9: the pull back along the wall from the east; the prayer opens from across the hall (the sampler between its windows), then the glide in; the sun-fade ends at 0.55; the sheep sit in the shade at x 5.0.

- final: qa-fit OK in both aspects (190.9–240.0); final review frames in `<scratch>/wl-d/final` and `final-p`; motion strips in `<scratch>/wl-d/motion`; the vignette camera now stands 0.2 m off square-on (side/).

- director round 2 (9:16): one vignette per frame with its caption wrapped narrow or split in halves (speak, pub, finds), the speak vignette reordered to the caption's order; 9:16 labels printed narrower and read a block group at a time; the gold I whole on the hit (FRAME.ifSplit). Commit 7c4f7eea; qa-fit OK both aspects; frames `<scratch>/wl-d/n3p` (9:16) and `n3` (16:9).

- label ink: wl-e found the labels' ink printing mid-grey; the cause was the stock's bloom (it sat at twice the lime-wash's brightness). Fixed in wl-label (stock matched to the wall; `labelGrade(cin)` after hallGrade in reading shots). hallWarm at the end of both setups; hall.lod after the shot; the sampler's work.autoDetail (40cfc1db).

## Next (if resumed)
1. Act on the director's round-2 notes.
2. (settled) the gold I at the hit: stitch.if → FRAME.ifSplit, shared with wl-e's final.
3. B's props (pillar box, ballot box, tub, net, dartboard, table), if they land: swap my stand-ins in bridge-panel.ts (optional; mine read fine).
4. Ideas: give the gold LIVE WELL more glint in the sun; the 9:16 vignettes could frame tighter if captions are allowed to wrap.
