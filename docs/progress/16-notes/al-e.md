# al-e (builder E): final + outro — working note

Resume: read this, my EDIT.md block (`## E · FINAL + OUTRO`), and `git log -- src/cinema/songs/alarm/sections/e-*.ts src/cinema/songs/alarm/sections/final.ts src/cinema/songs/alarm/sections/outro.ts`.

## Done
- v0 (31526c4): the whole final and outro, built on A's house, B's fire and gauges, C's crooner and quartet (all live mode). Files: `sections/final.ts`, `outro.ts`, `e-stage.ts` (the shared live world), `e-cam.ts` (one shot list for both), `e-time.ts`, `e-easel.ts`, `e-curtain.ts` + `e-curtain-art.ts` (the painted fire curtain), `e-bill.ts` (pasted bills: the notice, the snipe, the end card), `e-screen.ts` (the burned screen), `e-embers.ts`, `e-art.ts` (canvas toolkit). Copy block `E_FINAL`, `E_CURTAIN`, `E_END`.
- Rounds 1–5 (look-dev): camera keys stop by default (an auto tangent overshot the holds); haze per shot; exposure, bloom and halation down; the row is now five low gauges at the footlights plus his barometer on a tall stand at his left hand (the knob was out of reach); the burned screen's hole frames his head in F0; the end bill covers the notice.

- Rounds 9–19: al-b's sheet fire (one field per curtain) on the tabs + scorch, plus the valance and a low wall of flame on the stage floor (sheets); the flare on his first "I"; the sculpted cast (C); A's house v1 (boxes, courtyard walls; the quartet on `house.at.boxR`); his hand grips and turns the ALARM knob with no interpenetration (qa-contact clean, 177.2–180.4); craquelure as a real crazing network; the ETHYL pump redrawn; the kettle ad on two lines; portrait reframes; qa-fit clean in both aspects (173.9–234.3).

- Rounds 20–22: the easel's cards hold their ink in the firelight (per-shot exposure and glow), the easel's legs frame the card; the icebox's cold breath streams as curls to the South Pole and stops on the ban. qa-fit clean (both aspects), qa-contact clean (the knob). Final review frames: scratchpad `al-e/final-16x9/` and `al-e/final-9x16/` (28 times each, sheets included).

## Next
- Director's notes. Possible polish: in 9:16 the easel (its tiny card) peeks in under the steamer during the glide (≈222); the widest frame's bow is tiny (by design); performance 0.4–1.0 s per frame (a section's first frame ~3 s warm-up).

## How I render (stable snapshot, immune to other builders' half-saved files)
```bash
S=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/c5056e79-2b39-4f91-9430-ef05daebb54a/scratchpad/al-e   # (this session's scratchpad)
$S/sync.sh main     # worktree $S/wt at main + my working files, vite build to $S/dist, preview on :5215
npx tsx render/frames.ts --video alarm-3d --base http://127.0.0.1:5215 --at 175.0,179.1 --out $S/rN --sheet
```
(sync.sh: `git -C $S/wt checkout -f --detach main`, copy `sections/e-*.ts final.ts outro.ts copy.ts`, `npx vite build --outDir $S/dist`, `npx vite preview --port 5215`.) A new session recreates it: `git worktree add --detach <scratch>/wt main && ln -s $PWD/node_modules <scratch>/wt/node_modules`.
