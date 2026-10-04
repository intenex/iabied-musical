# gd-b (builder B: ch1 + death1 + ch2 + death2; the crucible, Death) — working note

Resume: read this, my EDIT.md block (`## B · CHORUSES + DEATH (builder B)`), and `git log -- src/cinema/heroes/gd-crucible.ts src/cinema/heroes/gd-death.ts src/cinema/heroes/gd-b-*.ts src/cinema/songs/gold/sections/ch1.ts src/cinema/songs/gold/sections/death1.ts src/cinema/songs/gold/sections/ch2.ts src/cinema/songs/gold/sections/death2.ts src/cinema/songs/gold/sections/b-*.ts`.

## Done
- b045b69 / ef08e04: `heroes/gd-crucible.ts` (dial + twin, PROTONS slip, furnace printed from an offscreen 3D engraving) and `heroes/gd-death.ts` on gd-book. API in the file headers and EDIT.md › B. Helpers: `heroes/gd-b-paper.ts` (alpha ink → book ink, cut parts, animated layers, offscreen engraver), `heroes/gd-b-art.ts` (canvas burin/hatch/wash/arcText/traceOutline).
- 9602032: ch1 + death1 first pass; Death + procession as woodcut cut-outs (`heroes/gd-b-woodcut.ts`); flip({ rest }), nucleus: false (gd-e's asks).
- 19e5020 / f10054d / 8726343: ch2 (the map, `b-road.ts`) + death2 (night woodcut, `b-dance.ts`); ch1/death1 round 2; EDIT.md › B shot table + recipes; qa-fit clean for my text in both aspects (gd-a's town plate labels overrun the other page's canvas: reported).

## Section switch times (video.ts sectionAt)
ch1 45.64–58.95 (hold-back to "still!" end) · death1 58.95–71.44 · ch2 97.22–110.55 · death2 110.55–123.10.
Downbeats: ch1 45.64 47.26 48.87 50.49 52.10 53.71 55.33 56.94 · death1 58.55 60.16 61.78 63.39 65.00 66.61 68.22 69.83 · ch2 97.22 98.83 100.44 102.06 103.67 105.29 106.90 108.52 · death2 110.14 111.75 113.37 114.99 116.61 118.23 119.86 121.48.

## Plan
- CH1 spreads: `rivals` (gd-a's town plate if exported, rival alchemists rising on folds, gd-c 'alchemist' 0–3, the Ch. 12 note) → turn ≈51.7 → `dream` (an emblem: a hand from the clouds pours a cornucopia over the town; flaps lift on "feed" (hungry fed) and "cure" (the sick sit up); the note "Today: AI will cure every disease") → turn ≈55.1 → `pack` (the brother, satchel, beside the crucible rig; the dial creeps CLOSE! → past it on "first"/"still").
- DEATH1: turn from `pack` at the section start → `dance` (a woodcut plate: THE DAUNCE OF DEATH; Death with laurel and hourglass leads alchemist racers along a slot into one grave under a signpost to the King's prize; one racer goes in on each "Death"); 65.56 the left page's recipe-book flap (RECEIPTS FOR GOLD: blank leaves, "hope"); the note "No recipe. Only hope."; 68.80 back to the woodcut, the line longer.
- CH2: `road` (a route map: roads from every town to the capital, the brother's figure on a pull-tab, rivals on the other roads; a cloud-bordered vision flap for "feed the hungry"; the dial creeping to SO CLOSE on the facing page).
- DEATH2: `dance2` (night woodcut across the spread: the chain dance now carries the whole town: washing-woman and baby, the sister, neighbours); 117.10 the dial at SO CLOSE beside PROTONS 82 ("Hope moved the dial. Nothing moved the 82."); 120.31 the last of the town into the grave.

- f030b1e / (ch1 crane) / d2c883e: rounds 3–5 against gd-a's new light (inverse-square candle, deeper grade): props moved off the hot spot, per-page exposure, slower crane + short shutter, emblem cloud/hand inside the medallion, notebook/dial notes framed and clear of the read-along in both aspects. Final review frames: scratchpad gd-b/final-16x9 and final-9x16 (29 times each, sheets).

## Next (if more time)
- ch2: the map could carry more medium-native detail (a sea with ships or a sea monster, a compass rose flourish, more hand-colour in the towns); the walkers on the map are small in 16:9 M1.
- death1/death2: the woodcut's sky and ground hatching could take a little woodgrain/printing irregularity (uneven inking) for even more 'real woodcut'.
- ch1: the dream shot's left page is empty in 16:9 apart from the note; a hand-coloured border of flowers or a printed verse could fill it.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video gold-3d --at <t,…> --out /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/c5056e79-2b39-4f91-9430-ef05daebb54a/scratchpad/gd-b/rN [--w 1080 --h 1920]`
- Snapshot (port 5202): `npx vite build --outDir <scratch>/gd-b/dist --emptyOutDir`, then `npx vite preview --outDir <scratch>/gd-b/dist --port 5202 --strictPort --host 127.0.0.1 &`, then `--base http://127.0.0.1:5202`.
- Commit copy.ts: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/gold/copy.ts "// ============================================================== B · CHORUSES + DEATH (builder B)" "\n// =+ C · " <files>`; EDIT.md: start "## B · CHORUSES + DEATH (builder B)", end "\n## ".
